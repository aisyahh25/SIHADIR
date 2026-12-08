import { Router } from 'express';
import { ROLES } from '../middlewares/auth.js';

export function createDashboardRouter(db, { authenticate }) {
  const router = Router();
  router.use(authenticate);

  router.get('/summary', async (req, res, next) => {
    try {
      const [[studentsCount]] = await db.query(
        'SELECT COUNT(*) AS total, SUM(is_active = TRUE) AS active FROM students'
      );
      const [[teachersCount]] = await db.query(
        'SELECT COUNT(*) AS total, SUM(is_active = TRUE) AS active FROM teachers'
      );
      const [[classesCount]] = await db.query('SELECT COUNT(*) AS total FROM classes');
      const [[usersCount]] = await db.query(
        'SELECT COUNT(*) AS total, SUM(is_active = TRUE) AS active FROM users'
      );
      const [[barcodesCount]] = await db.query(
        "SELECT COUNT(*) AS total, SUM(status = 'active') AS active FROM barcodes"
      );
      const [[schedulesCount]] = await db.query('SELECT COUNT(*) AS total FROM schedules');

      let recentAudits = [];
      if (req.user.role === ROLES.ADMIN || req.user.role === ROLES.KEPSEK) {
        const [auditRows] = await db.query(
          `SELECT a.id, a.action, a.table_name, a.record_id, a.created_at,
                  u.name AS actor_name, u.role AS actor_role
           FROM audit_logs a
           LEFT JOIN users u ON u.id = a.user_id
           ORDER BY a.created_at DESC, a.id DESC
           LIMIT 10`
        );
        recentAudits = auditRows;
      }

      let homeroomClasses = [];
      if (req.user.role === ROLES.WALI_KELAS) {
        const [rows] = await db.query(
          `SELECT c.id, c.class_name, c.grade_level, COUNT(s.id) AS student_count
           FROM classes c
           INNER JOIN teachers t ON t.id = c.homeroom_teacher_id
           LEFT JOIN students s ON s.class_id = c.id AND s.is_active = TRUE
           WHERE t.user_id = ?
           GROUP BY c.id`,
          [req.user.id]
        );
        homeroomClasses = rows;
      }

      return res.json({
        success: true,
        data: {
          stats: {
            students: {
              total: Number(studentsCount.total || 0),
              active: Number(studentsCount.active || 0)
            },
            teachers: {
              total: Number(teachersCount.total || 0),
              active: Number(teachersCount.active || 0)
            },
            classes: Number(classesCount.total || 0),
            users: {
              total: Number(usersCount.total || 0),
              active: Number(usersCount.active || 0)
            },
            barcodes: {
              total: Number(barcodesCount.total || 0),
              active: Number(barcodesCount.active || 0)
            },
            schedules: Number(schedulesCount.total || 0)
          },
          homeroomClasses,
          recentAudits
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
