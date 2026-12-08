import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const ROLES = {
  ADMIN: 'admin',
  PETUGAS: 'petugas',
  WALI_KELAS: 'wali_kelas',
  GURU_BK: 'guru_bk',
  KEPSEK: 'kepsek'
};

export const ROLE_REDIRECTS = {
  admin: '/admin/dashboard',
  petugas: '/petugas/dashboard',
  wali_kelas: '/wali-kelas/dashboard',
  guru_bk: '/guru-bk/dashboard',
  kepsek: '/kepsek/dashboard'
};

export function createAuthMiddleware(db) {
  async function authenticate(req, res, next) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Akses ditolak. Silakan login terlebih dahulu.'
      });
    }

    try {
      const payload = jwt.verify(token, env.jwtSecret);
      const [rows] = await db.query(
        'SELECT id, name, username, role, is_active FROM users WHERE id = ? LIMIT 1',
        [payload.sub]
      );

      if (!rows.length) {
        return res.status(401).json({
          success: false,
          message: 'Sesi tidak valid. Pengguna tidak ditemukan.'
        });
      }

      const user = rows[0];
      if (!user.is_active) {
        return res.status(403).json({
          success: false,
          message: 'Akun Anda sedang dinonaktifkan. Hubungi Admin/TU.'
        });
      }

      req.user = {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
        is_active: Boolean(user.is_active)
      };

      return next();
    } catch {
      return res.status(401).json({
        success: false,
        message: 'Token tidak valid atau telah kedaluwarsa.'
      });
    }
  }

  function authorize(...allowedRoles) {
    return (req, res, next) => {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'Autentikasi diperlukan.'
        });
      }

      if (!allowedRoles.includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: 'Anda tidak memiliki hak akses untuk fitur ini.'
        });
      }

      return next();
    };
  }

  return { authenticate, authorize };
}
