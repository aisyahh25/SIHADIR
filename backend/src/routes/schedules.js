import { Router } from 'express';
import { z } from 'zod';
import { ROLES } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';

const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

const scheduleSchema = z
  .object({
    class_id: z.number().int().positive().nullable().optional().default(null),
    day_of_week: z.enum(['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu']),
    start_time: z.string().regex(timeRegex, 'Format jam masuk harus HH:MM atau HH:MM:SS'),
    late_threshold: z.string().regex(timeRegex, 'Format batas keterlambatan harus HH:MM atau HH:MM:SS')
  })
  .refine((data) => data.late_threshold >= data.start_time, {
    message: 'Batas keterlambatan tidak boleh lebih awal dari jam masuk',
    path: ['late_threshold']
  });

export function createSchedulesRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get('/', async (req, res, next) => {
    try {
      const [rows] = await db.query(
        `SELECT sc.id, sc.class_id, sc.day_of_week, sc.start_time, sc.late_threshold,
                sc.created_at, sc.updated_at,
                c.class_name
         FROM schedules sc
         LEFT JOIN classes c ON c.id = sc.class_id
         ORDER BY CASE sc.day_of_week
                    WHEN 'senin' THEN 1
                    WHEN 'selasa' THEN 2
                    WHEN 'rabu' THEN 3
                    WHEN 'kamis' THEN 4
                    WHEN 'jumat' THEN 5
                    WHEN 'sabtu' THEN 6
                    ELSE 7
                  END,
                  sc.class_id IS NOT NULL, c.class_name ASC`
      );
      return res.json({ success: true, data: rows });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/', authorize(ROLES.ADMIN), validate(scheduleSchema), async (req, res, next) => {
    try {
      const { class_id, day_of_week, start_time, late_threshold } = req.validatedBody;
      const [result] = await db.query(
        'INSERT INTO schedules (class_id, day_of_week, start_time, late_threshold) VALUES (?, ?, ?, ?)',
        [class_id, day_of_week, start_time, late_threshold]
      );
      const id = result.insertId;

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'CREATE',
        tableName: 'schedules',
        recordId: id,
        newValues: { class_id, day_of_week, start_time, late_threshold }
      });

      return res.status(201).json({
        success: true,
        message: 'Jadwal operasional berhasil ditambahkan.',
        data: { id, class_id, day_of_week, start_time, late_threshold }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.put('/:id', authorize(ROLES.ADMIN), validate(scheduleSchema), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [existingRows] = await db.query('SELECT * FROM schedules WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
      }
      const existing = existingRows[0];
      const { class_id, day_of_week, start_time, late_threshold } = req.validatedBody;

      await db.query(
        'UPDATE schedules SET class_id = ?, day_of_week = ?, start_time = ?, late_threshold = ? WHERE id = ?',
        [class_id, day_of_week, start_time, late_threshold, id]
      );

      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'UPDATE',
        tableName: 'schedules',
        recordId: id,
        oldValues: {
          class_id: existing.class_id,
          day_of_week: existing.day_of_week,
          start_time: existing.start_time,
          late_threshold: existing.late_threshold
        },
        newValues: { class_id, day_of_week, start_time, late_threshold }
      });

      return res.json({
        success: true,
        message: 'Jadwal operasional berhasil diperbarui.',
        data: { id, class_id, day_of_week, start_time, late_threshold }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', authorize(ROLES.ADMIN), async (req, res, next) => {
    try {
      const id = Number(req.params.id);
      const [existingRows] = await db.query('SELECT * FROM schedules WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        return res.status(404).json({ success: false, message: 'Jadwal tidak ditemukan.' });
      }

      await db.query('DELETE FROM schedules WHERE id = ?', [id]);
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'DELETE',
        tableName: 'schedules',
        recordId: id,
        oldValues: existingRows[0]
      });

      return res.json({
        success: true,
        message: 'Jadwal operasional berhasil dihapus.'
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
