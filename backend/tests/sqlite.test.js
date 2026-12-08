import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { createSqlitePool } from '../src/config/sqlite.js';
import { createApp } from '../src/app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCHEMA_PATH = path.join(__dirname, '../src/db/migrations/001_initial_schema.sqlite.sql');

let db;
let app;
let adminToken;
let petugasToken;
let waliToken;
let kepsekToken;

test.before(async () => {
  db = createSqlitePool(':memory:');
  const sql = await fs.readFile(SCHEMA_PATH, 'utf8');
  await db.exec(sql);

  const hash = await bcrypt.hash('password123', 4);
  await db.query(
    `INSERT INTO users (name, username, password, role, is_active) VALUES
     ('Admin TU', 'admin', ?, 'admin', 1),
     ('Petugas', 'petugas', ?, 'petugas', 1),
     ('Wali 1A', 'walikelas1a', ?, 'wali_kelas', 1),
     ('Guru BK', 'gurubk', ?, 'guru_bk', 1),
     ('Kepsek', 'kepsek', ?, 'kepsek', 1)`,
    [hash, hash, hash, hash, hash]
  );

  await db.query(
    `INSERT INTO teachers (nip, full_name, user_id, is_active) VALUES ('198501', 'Wali 1A', 3, 1)`
  );
  await db.query(
    `INSERT INTO classes (class_name, grade_level, homeroom_teacher_id) VALUES ('1A', 1, 1), ('2A', 2, NULL)`
  );
  await db.query(
    `INSERT INTO schedules (class_id, day_of_week, start_time, late_threshold) VALUES (NULL, 'senin', '07:00:00', '07:15:00')`
  );

  app = createApp(db);

  const login = async (username) => {
    const res = await request(app).post('/api/auth/login').send({ username, password: 'password123' });
    assert.equal(res.status, 200);
    return res.body.data.token;
  };

  adminToken = await login('admin');
  petugasToken = await login('petugas');
  waliToken = await login('walikelas1a');
  kepsekToken = await login('kepsek');
});

test('SQLite real queries: dashboard summary, schedules, classes, teachers, students, barcodes', async () => {
  const dash = await request(app)
    .get('/api/dashboard/summary')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(dash.status, 200);
  assert.equal(dash.body.data.stats.classes, 2);

  const schedules = await request(app)
    .get('/api/schedules')
    .set('Authorization', `Bearer ${petugasToken}`);
  assert.equal(schedules.status, 200);
  assert.equal(schedules.body.data.length, 1);

  const createStudent1 = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nis: '1001', full_name: 'Siswa 1A', class_id: 1, parent_phone: '0812' });
  assert.equal(createStudent1.status, 201);
  assert.equal(createStudent1.body.data.barcode_code, 'SISWA-1001');

  const createStudent2 = await request(app)
    .post('/api/students')
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ nis: '1002', full_name: 'Siswa 2A', class_id: 2, parent_phone: '0813' });
  assert.equal(createStudent2.status, 201);

  const waliStudents = await request(app)
    .get('/api/students')
    .set('Authorization', `Bearer ${waliToken}`);
  assert.equal(waliStudents.status, 200);
  assert.equal(waliStudents.body.data.length, 1);
  assert.equal(waliStudents.body.data[0].nis, '1001');

  const verifyBarcode = await request(app)
    .get('/api/barcodes/verify/SISWA-1001')
    .set('Authorization', `Bearer ${petugasToken}`);
  assert.equal(verifyBarcode.status, 200);
  assert.equal(verifyBarcode.body.data.owner_name, 'Siswa 1A');

  const kepsekWrite = await request(app)
    .post('/api/teachers')
    .set('Authorization', `Bearer ${kepsekToken}`)
    .send({ nip: '9999', full_name: 'Guru Baru' });
  assert.equal(kepsekWrite.status, 403);
});
