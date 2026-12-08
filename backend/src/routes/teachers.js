import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';
import { cleanText } from '../utils/sanitize.js';

const teacherSchema = z.object({
  nip: z
    .string()
    .trim()
    .min(4, 'NIP/NUPTK minimal 4 karakter')
    .max(40)
    .regex(/^[a-zA-Z0-9-]+$/, 'NIP/NUPTK hanya boleh huruf, angka, dan tanda hubung'),
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120).transform(cleanText),
  user_id: z.number().int().positive().nullable().optional().default(null),
  is_active: z.boolean().optional().default(true)
});

export function createTeachersRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get('/', authorize(ROLES.ADMIN, ROLES.KEPSEK), async (req, res, next) => {
    try {
      const { search = '', active = '' } = req.query;
      const conditions = [];
      const params = [];

      if (search.trim()) {
        conditions.push('(t.full_name LIKE ? OR t.nip LIKE ?)');
        const q = `%${search.trim()}%`;
        params.push(q, q);
      }
      if (active === 'true' || active === 'false') {
        conditions.push('t.is_active = ?');
        params.push(active === 'true');
      }

      const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const [rows] = await db.query(
        `SELECT t.id, t.nip, t.full_name, t.user_id, t.is_active, t.created_at, t.updated_at,
                u.username AS account_username, u.role AS account_role,
                b.id AS barcode_id, b.code AS barcode_code, b.status AS barcode_status
         FROM teachers t
         LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN barcodes b ON b.owner_type = 'teacher' AND b.owner_id = t.id AND b.status = 'active'
         ${where}
         ORDER BY t.full_name ASC`,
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

  router.get('/:id', authorize(ROLES.ADMIN, ROLES.KEPSEK), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [rows] = await db.query(
        `SELECT t.id, t.nip, t.full_name, t.user_id, t.is_active, t.created_at, t.updated_at,
                u.username AS account_username, u.role AS account_role,
                b.id AS barcode_id, b.code AS barcode_code, b.status AS barcode_status
         FROM teachers t
         LEFT JOIN users u ON u.id = t.user_id
         LEFT JOIN barcodes b ON b.owner_type = 'teacher' AND b.owner_id = t.id AND b.status = 'active'
         WHERE t.id = ? LIMIT 1`,
        [id]
      );
      if (!rows.length) {
        return res.status(404).json({ success: false, message: 'Data guru tidak ditemukan.' });
      }
      return res.json({
        success: true,
        data: { ...rows[0], is_active: Boolean(rows[0].is_active) }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', authorize(ROLES.ADMIN), validate(teacherSchema), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const { nip, full_name, user_id, is_active } = req.validatedBody;

      const [result] = await conn.query(
        'INSERT INTO teachers (nip, full_name, user_id, is_active) VALUES (?, ?, ?, ?)',
        [nip, full_name, user_id, is_active]
      );
      const teacherId = result.insertId;
      const barcodeCode = `GURU-${nip}`;

      await conn.query(
        `INSERT INTO barcodes (code, owner_type, owner_id, status)
         VALUES (?, 'teacher', ?, 'active')`,
        [barcodeCode, teacherId]
      );

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'CREATE',
        tableName: 'teachers',
        recordId: teacherId,
        newValues: { nip, full_name, user_id, is_active, barcode_code: barcodeCode }
      });

      await conn.commit();
      return res.status(201).json({
        success: true,
        message: 'Data guru dan barcode unik berhasil ditambahkan.',
        data: { id: teacherId, nip, full_name, user_id, is_active, barcode_code: barcodeCode }
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  });

  router.put('/:id', authorize(ROLES.ADMIN), validate(teacherSchema), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const id = Number(req.params.id);
      const [existingRows] = await conn.query('SELECT * FROM teachers WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Data guru tidak ditemukan.' });
      }
      const existing = existingRows[0];
      const { nip, full_name, user_id, is_active } = req.validatedBody;

      await conn.query(
        'UPDATE teachers SET nip = ?, full_name = ?, user_id = ?, is_active = ? WHERE id = ?',
        [nip, full_name, user_id, is_active, id]
      );

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'UPDATE',
        tableName: 'teachers',
        recordId: id,
        oldValues: {
          nip: existing.nip,
          full_name: existing.full_name,
          user_id: existing.user_id,
          is_active: Boolean(existing.is_active)
        },
        newValues: { nip, full_name, user_id, is_active }
      });

      await conn.commit();
      return res.json({
        success: true,
        message: 'Data guru berhasil diperbarui.',
        data: { id, nip, full_name, user_id, is_active }
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  });

  router.delete('/:id', authorize(ROLES.ADMIN), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const id = Number(req.params.id);
      const [existingRows] = await conn.query('SELECT * FROM teachers WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Data guru tidak ditemukan.' });
      }

      await conn.query("DELETE FROM barcodes WHERE owner_type = 'teacher' AND owner_id = ?", [id]);
      await conn.query('DELETE FROM teachers WHERE id = ?', [id]);

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'DELETE',
        tableName: 'teachers',
        recordId: id,
        oldValues: existingRows[0]
      });

      await conn.commit();
      return res.json({
        success: true,
        message: 'Data guru berhasil dihapus.'
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  });

  return router;
}
