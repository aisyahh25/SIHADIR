import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { getPool } from '../config/db.js';
import { env } from '../config/env.js';

export async function runSeeder() {
  const pool = getPool();
  const conn = await pool.getConnection();
  const isSqlite = env.dbClient !== 'mysql';

  try {
    await conn.beginTransaction();

    const defaultPasswordHash = await bcrypt.hash('password123', 10);

    const seedUsers = [
      { name: 'Admin Tata Usaha', username: 'admin', role: 'admin' },
      { name: 'Petugas Piket Harian', username: 'petugas', role: 'petugas' },
      { name: 'Siti Aminah, S.Pd', username: 'walikelas1a', role: 'wali_kelas' },
      { name: 'Budi Santoso, S.Pd', username: 'walikelas6a', role: 'wali_kelas' },
      { name: 'Rina Marlina, S.Pd', username: 'gurubk', role: 'guru_bk' },
      { name: 'Drs. H. Ahmad Fauzi', username: 'kepsek', role: 'kepsek' }
    ];

    const userIds = {};
    for (const u of seedUsers) {
      if (isSqlite) {
        await conn.query(
          `INSERT INTO users (name, username, password, role, is_active)
           VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(username) DO UPDATE SET name = excluded.name, role = excluded.role, is_active = 1`,
          [u.name, u.username, defaultPasswordHash, u.role]
        );
      } else {
        await conn.query(
          `INSERT INTO users (name, username, password, role, is_active)
           VALUES (?, ?, ?, ?, TRUE)
           ON DUPLICATE KEY UPDATE name = VALUES(name), role = VALUES(role), is_active = TRUE`,
          [u.name, u.username, defaultPasswordHash, u.role]
        );
      }
      const [rows] = await conn.query('SELECT id FROM users WHERE username = ?', [u.username]);
      userIds[u.username] = rows[0].id;
    }

    const seedTeachers = [
      { nip: '198501122010012001', full_name: 'Siti Aminah, S.Pd', username: 'walikelas1a' },
      { nip: '198207152009021003', full_name: 'Budi Santoso, S.Pd', username: 'walikelas6a' },
      { nip: '198903202015032002', full_name: 'Rina Marlina, S.Pd', username: 'gurubk' },
      { nip: '197504102000031001', full_name: 'Drs. H. Ahmad Fauzi', username: 'kepsek' }
    ];

    const teacherIds = {};
    for (const t of seedTeachers) {
      const uid = userIds[t.username] || null;
      if (isSqlite) {
        await conn.query(
          `INSERT INTO teachers (nip, full_name, user_id, is_active)
           VALUES (?, ?, ?, 1)
           ON CONFLICT(nip) DO UPDATE SET full_name = excluded.full_name, user_id = excluded.user_id, is_active = 1`,
          [t.nip, t.full_name, uid]
        );
      } else {
        await conn.query(
          `INSERT INTO teachers (nip, full_name, user_id, is_active)
           VALUES (?, ?, ?, TRUE)
           ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), user_id = VALUES(user_id), is_active = TRUE`,
          [t.nip, t.full_name, uid]
        );
      }
      const [rows] = await conn.query('SELECT id FROM teachers WHERE nip = ?', [t.nip]);
      const tid = rows[0].id;
      teacherIds[t.nip] = tid;

      const code = `GURU-${t.nip}`;
      if (isSqlite) {
        await conn.query(
          `INSERT OR IGNORE INTO barcodes (code, owner_type, owner_id, status)
           VALUES (?, 'teacher', ?, 'active')`,
          [code, tid]
        );
      } else {
        await conn.query(
          `INSERT IGNORE INTO barcodes (code, owner_type, owner_id, status)
           VALUES (?, 'teacher', ?, 'active')`,
          [code, tid]
        );
      }
    }

    const seedClasses = [
      { class_name: '1A', grade_level: 1, homeroom_nip: '198501122010012001' },
      { class_name: '2A', grade_level: 2, homeroom_nip: null },
      { class_name: '3A', grade_level: 3, homeroom_nip: null },
      { class_name: '4A', grade_level: 4, homeroom_nip: null },
      { class_name: '5A', grade_level: 5, homeroom_nip: null },
      { class_name: '6A', grade_level: 6, homeroom_nip: '198207152009021003' }
    ];

    const classIds = {};
    for (const c of seedClasses) {
      const homeroomId = c.homeroom_nip ? teacherIds[c.homeroom_nip] : null;
      if (isSqlite) {
        await conn.query(
          `INSERT INTO classes (class_name, grade_level, homeroom_teacher_id)
           VALUES (?, ?, ?)
           ON CONFLICT(class_name) DO UPDATE SET grade_level = excluded.grade_level, homeroom_teacher_id = excluded.homeroom_teacher_id`,
          [c.class_name, c.grade_level, homeroomId]
        );
      } else {
        await conn.query(
          `INSERT INTO classes (class_name, grade_level, homeroom_teacher_id)
           VALUES (?, ?, ?)
           ON DUPLICATE KEY UPDATE grade_level = VALUES(grade_level), homeroom_teacher_id = VALUES(homeroom_teacher_id)`,
          [c.class_name, c.grade_level, homeroomId]
        );
      }
      const [rows] = await conn.query('SELECT id FROM classes WHERE class_name = ?', [c.class_name]);
      classIds[c.class_name] = rows[0].id;
    }

    const seedStudents = [
      { nis: '20260101', full_name: 'Andi Pratama', class_name: '1A', parent_phone: '081234567001' },
      { nis: '20260102', full_name: 'Dewi Lestari', class_name: '1A', parent_phone: '081234567002' },
      { nis: '20260103', full_name: 'Fajar Ramadhan', class_name: '1A', parent_phone: '081234567003' },
      { nis: '20260201', full_name: 'Nadia Putri', class_name: '2A', parent_phone: '081234567004' },
      { nis: '20260601', full_name: 'Rizky Maulana', class_name: '6A', parent_phone: '081234567005' },
      { nis: '20260602', full_name: 'Zahra Aulia', class_name: '6A', parent_phone: '081234567006' }
    ];

    for (const s of seedStudents) {
      const cid = classIds[s.class_name];
      if (isSqlite) {
        await conn.query(
          `INSERT INTO students (nis, full_name, class_id, parent_phone, is_active)
           VALUES (?, ?, ?, ?, 1)
           ON CONFLICT(nis) DO UPDATE SET full_name = excluded.full_name, class_id = excluded.class_id, parent_phone = excluded.parent_phone, is_active = 1`,
          [s.nis, s.full_name, cid, s.parent_phone]
        );
      } else {
        await conn.query(
          `INSERT INTO students (nis, full_name, class_id, parent_phone, is_active)
           VALUES (?, ?, ?, ?, TRUE)
           ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), class_id = VALUES(class_id), parent_phone = VALUES(parent_phone), is_active = TRUE`,
          [s.nis, s.full_name, cid, s.parent_phone]
        );
      }
      const [rows] = await conn.query('SELECT id FROM students WHERE nis = ?', [s.nis]);
      const sid = rows[0].id;

      const code = `SISWA-${s.nis}`;
      if (isSqlite) {
        await conn.query(
          `INSERT OR IGNORE INTO barcodes (code, owner_type, owner_id, status)
           VALUES (?, 'student', ?, 'active')`,
          [code, sid]
        );
      } else {
        await conn.query(
          `INSERT IGNORE INTO barcodes (code, owner_type, owner_id, status)
           VALUES (?, 'student', ?, 'active')`,
          [code, sid]
        );
      }
    }

    const [existingSchedules] = await conn.query('SELECT COUNT(*) AS total FROM schedules');
    if (Number(existingSchedules[0].total) === 0) {
      const defaultDays = ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
      for (const day of defaultDays) {
        const start = '07:00:00';
        const late = day === 'jumat' ? '07:10:00' : '07:15:00';
        await conn.query(
          'INSERT INTO schedules (class_id, day_of_week, start_time, late_threshold) VALUES (NULL, ?, ?, ?)',
          [day, start, late]
        );
      }
    }

    await conn.commit();
    console.log(
      `Seeder SIHADIR (${env.dbClient}) berhasil dijalankan (5 role akun, guru, kelas, siswa, barcode, dan jadwal).`
    );
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeeder()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Gagal menjalankan seeder:', err.message);
      process.exit(1);
    });
}
