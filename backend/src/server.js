import { env } from './config/env.js';
import { getPool } from './config/db.js';
import { createApp } from './app.js';

const db = getPool();
const app = createApp(db);

app.listen(env.port, () => {
  console.log(`SIHADIR API berjalan di http://localhost:${env.port}`);
});
