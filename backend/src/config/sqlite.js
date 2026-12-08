import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

function normalizeParam(value) {
  if (value === undefined) return null;
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export function createSqlitePool(dbPath) {
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  async function query(sql, params = []) {
    const trimmed = sql.trim();
    const normalized = params.map(normalizeParam);
    const upper = trimmed.toUpperCase();
    const isSelect =
      upper.startsWith('SELECT') ||
      upper.startsWith('PRAGMA') ||
      upper.startsWith('WITH');

    const stmt = db.prepare(trimmed);
    if (isSelect) {
      const rows = stmt.all(...normalized);
      return [rows];
    }

    const info = stmt.run(...normalized);
    return [
      {
        insertId: Number(info.lastInsertRowid || 0),
        affectedRows: Number(info.changes || 0)
      }
    ];
  }

  async function exec(sql) {
    db.exec(sql);
  }

  async function getConnection() {
    return {
      query,
      exec,
      async beginTransaction() {
        db.exec('BEGIN IMMEDIATE;');
      },
      async commit() {
        db.exec('COMMIT;');
      },
      async rollback() {
        db.exec('ROLLBACK;');
      },
      release() {}
    };
  }

  return { query, exec, getConnection, raw: db };
}
