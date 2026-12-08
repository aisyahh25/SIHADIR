import test from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createApp } from '../src/app.js';

function createInMemoryDb(passwordHash) {
  const state = {
    users: [
      { id: 1, name: 'Admin TU', username: 'admin', password: passwordHash, role: 'admin', is_active: 1 },
      { id: 2, name: 'Petugas', username: 'petugas', password: passwordHash, role: 'petugas', is_active: 1 },
      { id: 3, name: 'Wali 1A', username: 'walikelas1a', password: passwordHash, role: 'wali_kelas', is_active: 1 },
      { id: 4, name: 'Guru BK', username: 'gurubk', password: passwordHash, role: 'guru_bk', is_active: 1 },
      { id: 5, name: 'Kepsek', username: 'kepsek', password: passwordHash, role: 'kepsek', is_active: 1 },
      { id: 6, name: 'Nonaktif', username: 'nonaktif', password: passwordHash, role: 'petugas', is_active: 0 }
    ],
    teachers: [{ id: 1, nip: '198501122010012001', full_name: 'Wali 1A', user_id: 3, is_active: 1 }],
    classes: [
      { id: 1, class_name: '1A', grade_level: 1, homeroom_teacher_id: 1 },
      { id: 2, class_name: '2A', grade_level: 2, homeroom_teacher_id: null }
    ],
    students: [
      { id: 1, nis: '20260101', full_name: 'Andi', class_id: 1, parent_phone: '0812', is_active: 1 },
      { id: 2, nis: '20260201', full_name: 'Budi', class_id: 2, parent_phone: '0813', is_active: 1 }
    ],
    schedules: [{ id: 1, class_id: null, day_of_week: 'senin', start_time: '07:00:00', late_threshold: '07:15:00' }],
    barcodes: [
      { id: 1, code: 'SISWA-20260101', owner_type: 'student', owner_id: 1, status: 'active' },
      { id: 2, code: 'SISWA-20260201', owner_type: 'student', owner_id: 2, status: 'active' }
    ],
    audit_logs: []
  };

  async function query(sql, params = []) {
    const q = sql.replace(/\s+/g, ' ').trim();

    if (q === 'SELECT 1 AS ok') return [[{ ok: 1 }]];
    if (q.startsWith('INSERT INTO audit_logs')) {
      state.audit_logs.push({ id: state.audit_logs.length + 1, params });
      return [{ insertId: state.audit_logs.length }];
    }
    if (q.includes('FROM users WHERE username = ?')) {
      return [state.users.filter((u) => u.username === params[0])];
    }
    if (q.includes('FROM users WHERE id = ?')) {
      return [state.users.filter((u) => u.id === Number(params[0]))];
    }
    if (q.includes('FROM users') && q.includes('ORDER BY created_at')) {
      return [state.users];
    }
    if (q.startsWith('INSERT INTO users')) {
      const [name, username, password, role, is_active] = params;
      if (state.users.some((u) => u.username === username)) {
        const err = new Error('Duplicate');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const id = state.users.length + 1;
      state.users.push({ id, name, username, password, role, is_active: is_active ? 1 : 0 });
      return [{ insertId: id }];
    }
    if (q.includes('FROM teachers WHERE user_id = ?')) {
      return [state.teachers.filter((t) => t.user_id === Number(params[0]))];
    }
    if (q.includes('FROM classes WHERE homeroom_teacher_id = ?')) {
      return [state.classes.filter((c) => c.homeroom_teacher_id === Number(params[0]))];
    }
    if (q.includes('FROM classes c INNER JOIN teachers t ON t.id = c.homeroom_teacher_id WHERE t.user_id = ?')) {
      const teacher = state.teachers.find((t) => t.user_id === Number(params[0]));
      return [teacher ? state.classes.filter((c) => c.homeroom_teacher_id === teacher.id) : []];
    }
    if (q.includes('FROM students s INNER JOIN classes c')) {
      let rows = state.students.map((s) => {
        const c = state.classes.find((cl) => cl.id === s.class_id);
        const b = state.barcodes.find(
          (bc) => bc.owner_type === 'student' && bc.owner_id === s.id && bc.status === 'active'
        );
        return {
          ...s,
          class_name: c?.class_name,
          grade_level: c?.grade_level,
          barcode_id: b?.id || null,
          barcode_code: b?.code || null,
          barcode_status: b?.status || null
        };
      });
      if (q.includes('s.class_id IN')) {
        rows = rows.filter((r) => params.includes(r.class_id));
      }
      return [rows];
    }
    if (q.startsWith('INSERT INTO students')) {
      const [nis, full_name, class_id, parent_phone, is_active] = params;
      const id = state.students.length + 1;
      state.students.push({ id, nis, full_name, class_id, parent_phone, is_active: is_active ? 1 : 0 });
      return [{ insertId: id }];
    }
    if (q.startsWith('INSERT INTO barcodes')) {
      const owner_type = q.includes("'student'") ? 'student' : q.includes("'teacher'") ? 'teacher' : params[1];
      const [code, owner_id] = params.length === 2 ? params : [params[0], params[2]];
      const id = state.barcodes.length + 1;
      state.barcodes.push({ id, code, owner_type, owner_id, status: 'active' });
      return [{ insertId: id }];
    }
    if (q.includes('FROM barcodes b') && q.includes('WHERE b.code = ?')) {
      const b = state.barcodes.find((x) => x.code === params[0]);
      if (!b) return [[]];
      const owner =
        b.owner_type === 'student'
          ? state.students.find((s) => s.id === b.owner_id)
          : state.teachers.find((t) => t.id === b.owner_id);
      const cls =
        b.owner_type === 'student' ? state.classes.find((c) => c.id === owner?.class_id) : null;
      return [
        [
          {
            ...b,
            owner_name: owner?.full_name,
            owner_identifier: owner?.nis || owner?.nip,
            class_name: cls?.class_name || null,
            owner_active: owner?.is_active ?? 1
          }
        ]
      ];
    }

    return [[]];
  }

  return {
    state,
    query,
    async getConnection() {
      return {
        query,
        async beginTransaction() {},
        async commit() {},
        async rollback() {},
        release() {}
      };
    }
  };
}

let app;
let db;
const tokens = {};

test.before(async () => {
  const hash = await bcrypt.hash('password123', 4);
  db = createInMemoryDb(hash);
  app = createApp(db);

  for (const username of ['admin', 'petugas', 'walikelas1a', 'gurubk', 'kepsek']) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username, password: 'password123' });
    assert.equal(res.status, 200);
    tokens[username] = res.body.data.token;
  }
});

test('Health check returns healthy', async () => {
  const res = await request(app).get('/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
});

test('Login redirects 5 roles properly and blocks inactive or wrong password', async () => {
  const expectations = [
    ['admin', '/admin/dashboard'],
    ['petugas', '/petugas/dashboard'],
    ['walikelas1a', '/wali-kelas/dashboard'],
    ['gurubk', '/guru-bk/dashboard'],
    ['kepsek', '/kepsek/dashboard']
  ];

  for (const [username, expectedRedirect] of expectations) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username, password: 'password123' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.redirectTo, expectedRedirect);
  }

  const badPass = await request(app)
    .post('/api/auth/login')
    .send({ username: 'admin', password: 'salah' });
  assert.equal(badPass.status, 401);

  const inactive = await request(app)
    .post('/api/auth/login')
    .send({ username: 'nonaktif', password: 'password123' });
  assert.equal(inactive.status, 403);
});

test('RBAC blocks unauthenticated and non-admin access to admin endpoints', async () => {
  const unauth = await request(app).get('/api/users');
  assert.equal(unauth.status, 401);

  for (const nonAdmin of ['petugas', 'walikelas1a', 'gurubk', 'kepsek']) {
    const resUsers = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${tokens[nonAdmin]}`);
    assert.equal(resUsers.status, 403, `${nonAdmin} should not access /api/users`);

    const resCreateStudent = await request(app)
      .post('/api/students')
      .set('Authorization', `Bearer ${tokens[nonAdmin]}`)
      .send({ nis: '99999', full_name: 'Test', class_id: 1 });
    assert.equal(resCreateStudent.status, 403, `${nonAdmin} should not create student`);
  }
});

test('Admin can create student and auto-generate barcode, XSS input is rejected', async () => {
  const xssRes = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${tokens.admin}`)
    .send({ nis: '20269999', full_name: '<script>alert(1)</script>', class_id: 1 });
  assert.equal(xssRes.status, 400);

  const createRes = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${tokens.admin}`)
    .send({ nis: '20260199', full_name: 'Siti Rahma', class_id: 1, parent_phone: '08123456' });
  assert.equal(createRes.status, 201);
  assert.equal(createRes.body.data.barcode_code, 'SISWA-20260199');

  const verifyRes = await request(app)
    .get('/api/barcodes/verify/SISWA-20260199')
    .set('Authorization', `Bearer ${tokens.petugas}`);
  assert.equal(verifyRes.status, 200);
  assert.equal(verifyRes.body.data.owner_name, 'Siti Rahma');
});

test('Wali Kelas only sees students in their assigned class', async () => {
  const res = await request(app)
    .get('/api/students')
    .set('Authorization', `Bearer ${tokens.walikelas1a}`);
  assert.equal(res.status, 200);
  assert.ok(res.body.data.length >= 1);
  assert.ok(res.body.data.every((s) => s.class_id === 1));
});
