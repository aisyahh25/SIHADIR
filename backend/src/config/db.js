import mysql from 'mysql2/promise';
import { env } from './env.js';
import { createSqlitePool } from './sqlite.js';

let pool;

export function getPool() {
  if (!pool) {
    if (env.dbClient === 'mysql') {
      pool = mysql.createPool({
        host: env.db.host,
        port: env.db.port,
        user: env.db.user,
        password: env.db.password,
        database: env.db.database,
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        timezone: '+07:00'
      });
    } else {
      pool = createSqlitePool(env.sqlitePath);
    }
  }
  return pool;
}

export async function createServerConnection() {
  return mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true
  });
}
