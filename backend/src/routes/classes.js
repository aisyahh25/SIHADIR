import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';
import { cleanText } from '../utils/sanitize.js';

const classSchema = z.object({
  class_name: z.string().trim().min(1, 'Nama kelas wajib diisi').max(30).transform(cleanText),
  grade_level: z.number().int().min(1, 'Tingkat minimal 1').max(6, 'Tingkat maksimal 6'),
  homeroom_teacher_id: z.number().int().positive().nullable().optional().default(null)
});

export function createClassesRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const [rows] = await db.query(
        `SELECT c.id, c.class_name, c.grade_level, c.homeroom_teacher_id,
                t.full_name AS homeroom_teacher_name, t.nip AS homeroom_teacher_nip,
                COUNT(s.id) AS student_count,
                c.created_at, c.updated_at
         FROM classes c
         LEFT JOIN teachers t ON t.id = c.homeroom_teacher_id
         LEFT JOIN students s ON s.class_id = c.id AND s.is_active = TRUE
         GROUP BY c.id
         ORDER BY c.grade_level ASC, c.class_name ASC`
      );
      return res.json({ success: true, data: rows });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', authorize(ROLES.ADMIN), validate(classSchema), async (req, res, next) => {
    try {
      const { class_name, grade_level, homeroom_teacher_id } = req.validatedBody;
      const [result] = await db.query(
        'INSERT INTO classes (class_name, grade_level, homeroom_teacher_id) VALUES (?, ?, ?)',
        [class_name, grade_level, homeroom_teacher_id]
      );
      const id = result.insertId;

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'CREATE',
        tableName: 'classes',
        recordId: id,
        newValues: { class_name, grade_level, homeroom_teacher_id }
      });

      return res.status(201).json({
        success: true,
        message: 'Data kelas berhasil ditambahkan.',
        data: { id, class_name, grade_level, homeroom_teacher_id }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/:id', authorize(ROLES.ADMIN), validate(classSchema), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [existingRows] = await db.query('SELECT * FROM classes WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Data kelas tidak ditemukan.' });
      }
      const existing = existingRows[0];
      const { class_name, grade_level, homeroom_teacher_id } = req.validatedBody;

      await db.query(
        'UPDATE classes SET class_name = ?, grade_level = ?, homeroom_teacher_id = ? WHERE id = ?',
        [class_name, grade_level, homeroom_teacher_id, id]
      );

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'UPDATE',
        tableName: 'classes',
        recordId: id,
        oldValues: {
          class_name: existing.class_name,
          grade_level: existing.grade_level,
          homeroom_teacher_id: existing.homeroom_teacher_id
        },
        newValues: { class_name, grade_level, homeroom_teacher_id }
      });

      return res.json({
        success: true,
        message: 'Data kelas berhasil diperbarui.',
        data: { id, class_name, grade_level, homeroom_teacher_id }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', authorize(ROLES.ADMIN), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [existingRows] = await db.query('SELECT * FROM classes WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Data kelas tidak ditemukan.' });
      }

      await db.query('DELETE FROM classes WHERE id = ?', [id]);
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'DELETE',
        tableName: 'classes',
        recordId: id,
        oldValues: existingRows[0]
      });

      return res.json({
        success: true,
        message: 'Data kelas berhasil dihapus.'
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
