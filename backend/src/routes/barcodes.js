import { Router } from 'express';
import crypto from 'node:crypto';
import { ROLES } from '../middlewares/auth.js';
import { recordAuditLog } from '../utils/audit.js';

export function createBarcodesRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(ROLES.ADMIN, ROLES.KEPSEK, ROLES.WALI_KELAS, ROLES.PETUGAS),
    async (req, res, next) => {
      try {
        const { owner_type = '', status = '', class_id = '', search = '' } = req.query;
        const conditions = [];
        const params = [];

        if (owner_type === 'student' || owner_type === 'teacher') {
          conditions.push('b.owner_type = ?');
          params.push(owner_type);
        }
        if (status === 'active' || status === 'revoked') {
          conditions.push('b.status = ?');
          params.push(status);
        }
        if (class_id && Number.isInteger(Number(class_id))) {
          conditions.push("b.owner_type = 'student' AND s.class_id = ?");
          params.push(Number(class_id));
        }
        if (search.trim()) {
          conditions.push('(b.code LIKE ? OR s.full_name LIKE ? OR t.full_name LIKE ?)');
          const q = `%${search.trim()}%`;
          params.push(q, q, q);
        }

        if (req.user.role === ROLES.WALI_KELAS) {
          const [homeroomRows] = await db.query(
            `SELECT c.id FROM classes c
             INNER JOIN teachers tc ON tc.id = c.homeroom_teacher_id
             WHERE tc.user_id = ?`,
            [req.user.id]
          );
          const ids = homeroomRows.map((r) => r.id);
          if (!ids.length) return res.json({ success: true, data: [] });
          conditions.push(`b.owner_type = 'student' AND s.class_id IN (${ids.map(() => '?').join(', ')})`);
          params.push(...ids);
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const [rows] = await db.query(
          `SELECT b.id, b.code, b.owner_type, b.owner_id, b.status, b.created_at, b.updated_at,
                  COALESCE(s.full_name, t.full_name) AS owner_name,
                  COALESCE(s.nis, t.nip) AS owner_identifier,
                  c.id AS class_id, c.class_name
           FROM barcodes b
           LEFT JOIN students s ON b.owner_type = 'student' AND b.owner_id = s.id
           LEFT JOIN classes c ON s.class_id = c.id
           LEFT JOIN teachers t ON b.owner_type = 'teacher' AND b.owner_id = t.id
           ${where}
           ORDER BY b.created_at DESC, b.id DESC`,
          params
        );

        return res.json({ success: true, data: rows });
      } catch (err) {
        return next(err);
      }
    }
  );

  router.get('/print-class/:classId', authorize(ROLES.ADMIN), async (req, res, next) => {
    try {
      const classId = Number(req.params.classId);
      const [classRows] = await db.query(
        `SELECT c.id, c.class_name, c.grade_level, t.full_name AS homeroom_teacher_name
         FROM classes c
         LEFT JOIN teachers t ON t.id = c.homeroom_teacher_id
         WHERE c.id = ? LIMIT 1`,
        [classId]
      );
      if (!classRows.length) {
        return res.status(404).json({ success: false, message: 'Kelas tidak ditemukan.' });
      }

      const [cards] = await db.query(
        `SELECT s.id AS student_id, s.nis, s.full_name, c.class_name, b.id AS barcode_id, b.code
         FROM students s
         INNER JOIN classes c ON c.id = s.class_id
         INNER JOIN barcodes b ON b.owner_type = 'student' AND b.owner_id = s.id AND b.status = 'active'
         WHERE s.class_id = ? AND s.is_active = TRUE
         ORDER BY s.full_name ASC`,
        [classId]
      );

      return res.json({
        success: true,
        data: {
          classInfo: classRows[0],
          cards
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/verify/:code', authorize(ROLES.ADMIN, ROLES.PETUGAS), async (req, res, next) => {
    try {
      const code = String(req.params.code || '').trim();
      const [rows] = await db.query(
        `SELECT b.id, b.code, b.owner_type, b.owner_id, b.status,
                COALESCE(s.full_name, t.full_name) AS owner_name,
                COALESCE(s.nis, t.nip) AS owner_identifier,
                c.class_name,
                COALESCE(s.is_active, t.is_active) AS owner_active
         FROM barcodes b
         LEFT JOIN students s ON b.owner_type = 'student' AND b.owner_id = s.id
         LEFT JOIN classes c ON s.class_id = c.id
         LEFT JOIN teachers t ON b.owner_type = 'teacher' AND b.owner_id = t.id
         WHERE b.code = ? LIMIT 1`,
        [code]
      );

      if (!rows.length) {
        return res.status(404).json({
          success: false,
          message: 'Barcode tidak terdaftar dalam sistem SIHADIR.'
        });
      }

      const item = rows[0];
      if (item.status !== 'active' || !item.owner_active) {
        return res.status(400).json({
          success: false,
          message: 'Barcode tidak aktif atau telah dicabut.',
          data: item
        });
      }

      return res.json({
        success: true,
        message: 'Barcode valid dan aktif.',
        data: item
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/revoke', authorize(ROLES.ADMIN), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [rows] = await db.query('SELECT * FROM barcodes WHERE id = ? LIMIT 1', [id]);
      if (!rows.length) {
        return res.status(404).json({ success: false, message: 'Barcode tidak ditemukan.' });
      }

      await db.query("UPDATE barcodes SET status = 'revoked' WHERE id = ?", [id]);
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'REVOKE',
        tableName: 'barcodes',
        recordId: id,
        oldValues: { status: rows[0].status },
        newValues: { status: 'revoked' }
      });

      return res.json({ success: true, message: 'Barcode berhasil dinonaktifkan (revoked).' });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/regenerate', authorize(ROLES.ADMIN), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const id = Number(req.params.id);
      const [rows] = await conn.query('SELECT * FROM barcodes WHERE id = ? LIMIT 1', [id]);
      if (!rows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Barcode tidak ditemukan.' });
      }

      const current = rows[0];
      const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      let baseIdentifier = String(current.owner_id);

      if (current.owner_type === 'student') {
        const [sRows] = await conn.query('SELECT nis FROM students WHERE id = ? LIMIT 1', [current.owner_id]);
        if (sRows.length) baseIdentifier = sRows[0].nis;
      } else {
        const [tRows] = await conn.query('SELECT nip FROM teachers WHERE id = ? LIMIT 1', [current.owner_id]);
        if (tRows.length) baseIdentifier = tRows[0].nip;
      }

      const prefix = current.owner_type === 'student' ? 'SISWA' : 'GURU';
      const newCode = `${prefix}-${baseIdentifier}-${suffix}`;

      await conn.query("UPDATE barcodes SET status = 'revoked' WHERE owner_type = ? AND owner_id = ?", [
        current.owner_type,
        current.owner_id
      ]);

      const [insRes] = await conn.query(
        `INSERT INTO barcodes (code, owner_type, owner_id, status)
         VALUES (?, ?, ?, 'active')`,
        [newCode, current.owner_type, current.owner_id]
      );

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'REGENERATE',
        tableName: 'barcodes',
        recordId: insRes.insertId,
        oldValues: { old_code: current.code },
        newValues: { new_code: newCode }
      });

      await conn.commit();
      return res.status(201).json({
        success: true,
        message: 'Barcode baru berhasil dibuat dan yang lama dicabut.',
        data: { id: insRes.insertId, code: newCode, status: 'active' }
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
