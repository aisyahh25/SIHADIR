import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { createAuthMiddleware } from './middlewares/auth.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { createAuthRouter } from './routes/auth.js';
import { createUsersRouter } from './routes/users.js';
import { createTeachersRouter } from './routes/teachers.js';
import { createClassesRouter } from './routes/classes.js';
import { createStudentsRouter } from './routes/students.js';
import { createSchedulesRouter } from './routes/schedules.js';
import { createBarcodesRouter } from './routes/barcodes.js';
import { createDashboardRouter } from './routes/dashboard.js';

export function createApp(db) {
  const app = express();
  const authMiddleware = createAuthMiddleware(db);

  app.use(helmet());
  app.use(
    cors({
      origin: env.corsOrigin,
      credentials: true
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await db.query('SELECT 1 AS ok');
      return res.json({ success: true, status: 'healthy', service: 'SIHADIR API' });
    } catch (err) {
      return res.status(503).json({
        success: false,
        status: 'degraded',
        message: 'Database belum terhubung: ' + err.message
      });
    }
  });

  app.use('/api/auth', createAuthRouter(db, authMiddleware));
  app.use('/api/users', createUsersRouter(db, authMiddleware));
  app.use('/api/teachers', createTeachersRouter(db, authMiddleware));
  app.use('/api/classes', createClassesRouter(db, authMiddleware));
  app.use('/api/students', createStudentsRouter(db, authMiddleware));
  app.use('/api/schedules', createSchedulesRouter(db, authMiddleware));
  app.use('/api/barcodes', createBarcodesRouter(db, authMiddleware));
  app.use('/api/dashboard', createDashboardRouter(db, authMiddleware));

  app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Endpoint API tidak ditemukan.' });
  });

  app.use(errorHandler);
  return app;
}
