import { Router } from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import { z } from 'zod';
import { ROLES } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';
import { cleanText, hasSuspiciousMarkup } from '../utils/sanitize.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const studentSchema = z.object({
  nis: z
    .string()
    .trim()
    .min(4, 'NIS/NISN minimal 4 karakter')
    .max(40)
    .regex(/^[a-zA-Z0-9-]+$/, 'NIS/NISN hanya boleh huruf, angka, dan tanda hubung'),
  full_name: z.string().trim().min(2, 'Nama lengkap minimal 2 karakter').max(120).transform(cleanText),
  class_id: z.number().int().positive('Kelas wajib dipilih'),
  parent_phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .nullable()
    .transform((v) => (v ? cleanText(v) : null)),
  is_active: z.boolean().optional().default(true)
});

async function getHomeroomClassIds(db, userId) {
  const [rows] = await db.query(
    `SELECT c.id
     FROM classes c
     INNER JOIN teachers t ON t.id = c.homeroom_teacher_id
     WHERE t.user_id = ?`,
    [userId]
  );
  return rows.map((r) => r.id);
}

export function createStudentsRouter(db, { authenticate, authorize }) {
  const router = Router();
  router.use(authenticate);

  router.get(
    '/',
    authorize(ROLES.ADMIN, ROLES.WALI_KELAS, ROLES.GURU_BK, ROLES.KEPSEK),
    async (req, res, next) => {
      try {
        const { search = '', class_id = '', active = '' } = req.query;
        const conditions = [];
        const params = [];

        if (req.user.role === ROLES.WALI_KELAS) {
          const homeroomIds = await getHomeroomClassIds(db, req.user.id);
          if (!homeroomIds.length) {
            return res.json({ success: true, data: [] });
          }
          conditions.push(`s.class_id IN (${homeroomIds.map(() => '?').join(', ')})`);
          params.push(...homeroomIds);
        }

        if (search.trim()) {
          conditions.push('(s.full_name LIKE ? OR s.nis LIKE ?)');
          const q = `%${search.trim()}%`;
          params.push(q, q);
        }

        if (class_id && Number.isInteger(Number(class_id))) {
          conditions.push('s.class_id = ?');
          params.push(Number(class_id));
        }

        if (active === 'true' || active === 'false') {
          conditions.push('s.is_active = ?');
          params.push(active === 'true');
        }

        const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
        const [rows] = await db.query(
          `SELECT s.id, s.nis, s.full_name, s.class_id, s.parent_phone, s.is_active,
                  s.created_at, s.updated_at,
                  c.class_name, c.grade_level,
                  b.id AS barcode_id, b.code AS barcode_code, b.status AS barcode_status
           FROM students s
           INNER JOIN classes c ON c.id = s.class_id
           LEFT JOIN barcodes b ON b.owner_type = 'student' AND b.owner_id = s.id AND b.status = 'active'
           ${where}
           ORDER BY c.grade_level ASC, c.class_name ASC, s.full_name ASC`,
          params
        );

        return res.json({
          success: true,
          data: rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  router.get(
    '/:id',
    authorize(ROLES.ADMIN, ROLES.WALI_KELAS, ROLES.GURU_BK, ROLES.KEPSEK),
    async (req, res, next) => {
      try {
        const id = Number(req.params.id);
        const [rows] = await db.query(
          `SELECT s.id, s.nis, s.full_name, s.class_id, s.parent_phone, s.is_active,
                  s.created_at, s.updated_at,
                  c.class_name, c.grade_level,
                  b.id AS barcode_id, b.code AS barcode_code, b.status AS barcode_status
           FROM students s
           INNER JOIN classes c ON c.id = s.class_id
           LEFT JOIN barcodes b ON b.owner_type = 'student' AND b.owner_id = s.id AND b.status = 'active'
           WHERE s.id = ? LIMIT 1`,
          [id]
        );
        if (!rows.length) {
          return res.status(404).json({ success: false, message: 'Data siswa tidak ditemukan.' });
        }

        const student = rows[0];
        if (req.user.role === ROLES.WALI_KELAS) {
          const homeroomIds = await getHomeroomClassIds(db, req.user.id);
          if (!homeroomIds.includes(student.class_id)) {
            return res.status(403).json({
              success: false,
              message: 'Anda hanya dapat melihat siswa di kelas yang Anda ampu.'
            });
          }
        }

        return res.json({
          success: true,
          data: { ...student, is_active: Boolean(student.is_active) }
        });
      } catch (err) {
        return next(err);
      }
    }
  );

  router.post('/', authorize(ROLES.ADMIN), validate(studentSchema), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const { nis, full_name, class_id, parent_phone, is_active } = req.validatedBody;

      const [result] = await conn.query(
        'INSERT INTO students (nis, full_name, class_id, parent_phone, is_active) VALUES (?, ?, ?, ?, ?)',
        [nis, full_name, class_id, parent_phone, is_active]
      );
      const studentId = result.insertId;
      const barcodeCode = `SISWA-${nis}`;

      await conn.query(
        `INSERT INTO barcodes (code, owner_type, owner_id, status)
         VALUES (?, 'student', ?, 'active')`,
        [barcodeCode, studentId]
      );

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'CREATE',
        tableName: 'students',
        recordId: studentId,
        newValues: { nis, full_name, class_id, parent_phone, is_active, barcode_code: barcodeCode }
      });

      await conn.commit();
      return res.status(201).json({
        success: true,
        message: 'Data siswa dan barcode unik berhasil ditambahkan.',
        data: {
          id: studentId,
          nis,
          full_name,
          class_id,
          parent_phone,
          is_active,
          barcode_code: barcodeCode
        }
      });
    } catch (err) {
      await conn.rollback();
      return next(err);
    } finally {
      conn.release();
    }
  });

  router.post(
    '/import',
    authorize(ROLES.ADMIN),
    upload.single('file'),
    async (req, res, next) => {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: 'Silakan pilih file Excel (.xlsx/.xls) atau CSV untuk diimpor.'
        });
      }

      const conn = await db.getConnection();
      try {
        const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) {
          return res.status(400).json({ success: false, message: 'File tidak memiliki data sheet.' });
        }

        const rawRows = XLSX.utils.sheet_to_json(workbook.Sheets[firstSheet], { defval: '' });
        if (!rawRows.length) {
          return res.status(400).json({ success: false, message: 'Baris data pada file kosong.' });
        }

        const [classRows] = await conn.query('SELECT id, class_name FROM classes');
        const classMap = new Map(classRows.map((c) => [c.class_name.toUpperCase(), c.id]));

        await conn.beginTransaction();

        let inserted = 0;
        let skipped = 0;
        const errors = [];

        for (let idx = 0; idx < rawRows.length; idx += 1) {
          const row = rawRows[idx];
          const rowNum = idx + 2;

          const normalized = {};
          for (const [k, v] of Object.entries(row)) {
            normalized[String(k).trim().toLowerCase()] = String(v).trim();
          }

          const nis = normalized.nis || normalized.nisn || '';
          const fullName = cleanText(
            normalized.full_name || normalized['nama lengkap'] || normalized.nama || ''
          );
          const classKey = (normalized.class_name || normalized.kelas || '').toUpperCase();
          const parentPhone = cleanText(
            normalized.parent_phone || normalized['no hp ortu'] || normalized.no_hp_ortu || ''
          );

          if (hasSuspiciousMarkup(nis) || hasSuspiciousMarkup(fullName) || hasSuspiciousMarkup(parentPhone)) {
            errors.push(`Baris ${rowNum}: Terdeteksi karakter berbahaya.`);
            skipped += 1;
            continue;
          }

          if (!nis || !fullName || !classKey) {
            errors.push(`Baris ${rowNum}: Kolom NIS, Nama Lengkap, dan Kelas wajib diisi.`);
            skipped += 1;
            continue;
          }

          const classId = classMap.get(classKey);
          if (!classId) {
            errors.push(`Baris ${rowNum}: Kelas "${classKey}" tidak terdaftar di Data Kelas.`);
            skipped += 1;
            continue;
          }

          const [existing] = await conn.query('SELECT id FROM students WHERE nis = ? LIMIT 1', [nis]);
          if (existing.length) {
            errors.push(`Baris ${rowNum}: NIS "${nis}" sudah terdaftar.`);
            skipped += 1;
            continue;
          }

          const [insRes] = await conn.query(
            'INSERT INTO students (nis, full_name, class_id, parent_phone, is_active) VALUES (?, ?, ?, ?, TRUE)',
            [nis, fullName, classId, parentPhone || null]
          );
          const studentId = insRes.insertId;
          const barcodeCode = `SISWA-${nis}`;

          await conn.query(
            `INSERT INTO barcodes (code, owner_type, owner_id, status)
             VALUES (?, 'student', ?, 'active')`,
            [barcodeCode, studentId]
          );
          inserted += 1;
        }

        await recordAuditLog(conn, {
          userId: req.user.id,
          action: 'IMPORT',
          tableName: 'students',
          newValues: { total_rows: rawRows.length, inserted, skipped }
        });

        await conn.commit();
        return res.json({
          success: true,
          message: `Import selesai: ${inserted} siswa berhasil ditambahkan, ${skipped} dilewati.`,
          data: { total: rawRows.length, inserted, skipped, errors }
        });
      } catch (err) {
        await conn.rollback();
        return next(err);
      } finally {
        conn.release();
      }
    }
  );

  router.put('/:id', authorize(ROLES.ADMIN), validate(studentSchema), async (req, res, next) => {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const id = Number(req.params.id);
      const [existingRows] = await conn.query('SELECT * FROM students WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Data siswa tidak ditemukan.' });
      }
      const existing = existingRows[0];
      const { nis, full_name, class_id, parent_phone, is_active } = req.validatedBody;

      await conn.query(
        'UPDATE students SET nis = ?, full_name = ?, class_id = ?, parent_phone = ?, is_active = ? WHERE id = ?',
        [nis, full_name, class_id, parent_phone, is_active, id]
      );

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'UPDATE',
        tableName: 'students',
        recordId: id,
        oldValues: {
          nis: existing.nis,
          full_name: existing.full_name,
          class_id: existing.class_id,
          parent_phone: existing.parent_phone,
          is_active: Boolean(existing.is_active)
        },
        newValues: { nis, full_name, class_id, parent_phone, is_active }
      });

      await conn.commit();
      return res.json({
        success: true,
        message: 'Data siswa berhasil diperbarui.',
        data: { id, nis, full_name, class_id, parent_phone, is_active }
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
      const [existingRows] = await conn.query('SELECT * FROM students WHERE id = ? LIMIT 1', [id]);
      if (!existingRows.length) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Data siswa tidak ditemukan.' });
      }

      await conn.query("DELETE FROM barcodes WHERE owner_type = 'student' AND owner_id = ?", [id]);
      await conn.query('DELETE FROM students WHERE id = ?', [id]);

      await recordAuditLog(conn, {
        userId: req.user.id,
        action: 'DELETE',
        tableName: 'students',
        recordId: id,
        oldValues: existingRows[0]
      });

      await conn.commit();
      return res.json({
        success: true,
        message: 'Data siswa berhasil dihapus.'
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
