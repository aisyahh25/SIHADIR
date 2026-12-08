import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env.js';
import { ROLE_REDIRECTS } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';
import { recordAuditLog } from '../utils/audit.js';

const loginSchema = z.object({
  username: z.string().trim().min(1, 'Username wajib diisi').max(60),
  password: z.string().min(1, 'Kata sandi wajib diisi').max(128)
});

export function createAuthRouter(db, { authenticate }) {
  const router = Router();

  async function buildUserProfile(userRow) {
    const [teacherRows] = await db.query(
      'SELECT id, nip, full_name FROM teachers WHERE user_id = ? LIMIT 1',
      [userRow.id]
    );
    const teacher = teacherRows[0] || null;
    let homeroomClasses = [];
    if (teacher) {
      const [classRows] = await db.query(
        'SELECT id, class_name, grade_level FROM classes WHERE homeroom_teacher_id = ? ORDER BY grade_level, class_name',
        [teacher.id]
      );
      homeroomClasses = classRows;
    }

    return {
      id: userRow.id,
      name: userRow.name,
      username: userRow.username,
      role: userRow.role,
      is_active: Boolean(userRow.is_active),
      teacher,
      homeroomClasses,
      redirectTo: ROLE_REDIRECTS[userRow.role] || '/'
    };
  }

  router.post('/login', validate(loginSchema), async (req, res, next) => {
    try {
      const { username, password } = req.validatedBody;
      const [rows] = await db.query(
        'SELECT id, name, username, password, role, is_active FROM users WHERE username = ? LIMIT 1',
        [username]
      );

      if (!rows.length) {
        return res.status(401).json({
          success: false,
          message: 'Username atau kata sandi salah.'
        });
      }

      const user = rows[0];
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Akun Anda berstatus nonaktif. Silakan hubungi Admin/TU.'
        });
      }

      const passwordValid = await bcrypt.compare(password, user.password);
      if (!passwordValid) {
        return res.status(401).json({
          success: false,
          message: 'Username atau kata sandi salah.'
        });
      }

      const token = jwt.sign(
        { sub: user.id, username: user.username, role: user.role },
        env.jwtSecret,
        { expiresIn: env.jwtExpiresIn }
      );

      await recordAuditLog(db, {
        userId: user.id,
        action: 'LOGIN',
        tableName: 'users',
        recordId: user.id,
        newValues: { username: user.username, role: user.role }
      });

      const profile = await buildUserProfile(user);
      return res.json({
        success: true,
        message: 'Login berhasil.',
        data: {
          token,
          user: profile,
          redirectTo: profile.redirectTo
        }
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', authenticate, async (req, res, next) => {
    try {
      await recordAuditLog(db, {
        userId: req.user.id,
        action: 'LOGOUT',
        tableName: 'users',
        recordId: req.user.id
      });
      return res.json({
        success: true,
        message: 'Logout berhasil.'
      });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', authenticate, async (req, res, next) => {
    try {
      const profile = await buildUserProfile(req.user);
      return res.json({
        success: true,
        data: profile
      });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
