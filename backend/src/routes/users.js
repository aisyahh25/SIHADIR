import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { ROLES } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';
import { cleanText } from '../utils/sanitize.js';

const roleEnum = z.enum(['admin', 'petugas', 'wali_kelas', 'guru_bk', 'kepsek']);

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120).transform(cleanText),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter').max(128),
  role: roleEnum,
  is_active: z.boolean().optional().default(true)
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(120).transform(cleanText),
  username: z
    .string()
    .trim()
    .min(3, 'Username minimal 3 karakter')
    .max(60)
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username hanya boleh huruf, angka, titik, underscore, atau strip'),
  password: z.string().min(6, 'Kata sandi minimal 6 karakter').max(128).optional().or(z.literal('')),
  role: roleEnum,
  is_active: z.boolean().optional()
});

const statusSchema = z.object({
  is_active: z.boolean()
});

export function createUsersRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate, authorize(ROLES.ADMIN));

  router.get('/', async (req, res, next) => {
    try {
      const { search = '', role = '' } = req.query;
      const conditions = [];
      const params = [];

      if (search.trim()) {
        conditions.push('(name LIKE ? OR username LIKE ?)');
        const q = `%${search.trim()}%`;
        params.push(q, q);
      }
      if (role && ['admin', 'petugas', 'wali_kelas', 'guru_bk', 'kepsek'].includes(role)) {
        conditions.push('role = ?');
        params.push(role);
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const [rows] = await db.query(
        `SELECT id, name, username, role, is_active, created_at, updated_at
         FROM users ${where}
         ORDER BY created_at DESC, id DESC`,
        params
      );

      return res.json({
        success: true,
        data: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', validate(createUserSchema), async (req, res, next) => {
    try {
      const { name, username, password, role, is_active } = req.validatedBody;
      const hashed = await bcrypt.hash(password, 10);

      const [result] = await db.query(
        `INSERT INTO users (name, username, password, role, is_active)
         VALUES (?, ?, ?, ?, ?)`,
        [name, username, hashed, role, is_active]
      );

      const newId = result.insertId;
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'CREATE',
        tableName: 'users',
        recordId: newId,
        newValues: { name, username, role, is_active }
      });

      return res.status(201).json({
        success: true,
        message: 'Akun pengguna berhasil dibuat.',
        data: { id: newId, name, username, role, is_active }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/:id', validate(updateUserSchema), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).json({ success: false, message: 'ID akun tidak valid.' });
      }

      const [existingRows] = await db.query(
        'SELECT id, name, username, role, is_active FROM users WHERE id = ? LIMIT 1',
        [id]
      );
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan.' });
      }
      const existing = existingRows[0];

      const { name, username, password, role, is_active } = req.validatedBody;
      const nextActive = is_active !== undefined ? is_active : Boolean(existing.is_active);

      if (id === req.user.id && !nextActive) {
        return res.status(400).json({
          success: false,
          message: 'Anda tidak dapat menonaktifkan akun Anda sendiri.'
        });
      }

      if (password) {
        const hashed = await bcrypt.hash(password, 10);
        await db.query(
          'UPDATE users SET name = ?, username = ?, password = ?, role = ?, is_active = ? WHERE id = ?',
          [name, username, hashed, role, nextActive, id]
        );
      } else {
        await db.query(
          'UPDATE users SET name = ?, username = ?, role = ?, is_active = ? WHERE id = ?',
          [name, username, role, nextActive, id]
        );
      }

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'UPDATE',
        tableName: 'users',
        recordId: id,
        oldValues: {
          name: existing.name,
          username: existing.username,
          role: existing.role,
          is_active: Boolean(existing.is_active)
        },
        newValues: {
          name,
          username,
          role,
          is_active: nextActive,
          password_changed: Boolean(password)
        }
      });

      return res.json({
        success: true,
        message: 'Akun pengguna berhasil diperbarui.',
        data: { id, name, username, role, is_active: nextActive }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/:id/status', validate(statusSchema), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (id === req.user.id && !req.validatedBody.is_active) {
        return res.status(400).json({
          success: false,
          message: 'Anda tidak dapat menonaktifkan akun yang sedang digunakan.'
        });
      }

      const [existingRows] = await db.query(
        'SELECT id, username, is_active FROM users WHERE id = ? LIMIT 1',
        [id]
      );
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan.' });
      }

      await db.query('UPDATE users SET is_active = ? WHERE id = ?', [
        req.validatedBody.is_active,
        id
      ]);

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'UPDATE_STATUS',
        tableName: 'users',
        recordId: id,
        oldValues: { is_active: Boolean(existingRows[0].is_active) },
        newValues: { is_active: req.validatedBody.is_active }
      });

      return res.json({
        success: true,
        message: `Akun berhasil ${req.validatedBody.is_active ? 'diaktifkan' : 'dinonaktifkan'}.`
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      if (id === req.user.id) {
        return res.status(400).json({
          success: false,
          message: 'Anda tidak dapat menghapus akun yang sedang digunakan.'
        });
      }

      const [existingRows] = await db.query(
        'SELECT id, name, username, role FROM users WHERE id = ? LIMIT 1',
        [id]
      );
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Akun pengguna tidak ditemukan.' });
      }

      await db.query('DELETE FROM users WHERE id = ?', [id]);
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'DELETE',
        tableName: 'users',
        recordId: id,
        oldValues: existingRows[0]
      });

      return res.json({
        success: true,
        message: 'Akun pengguna berhasil dihapus.'
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
