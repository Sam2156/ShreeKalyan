import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import mongoSanitize from 'express-mongo-sanitize';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isProd } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/security.js';
import authRoutes from './routes/auth.routes.js';
import platformRoutes from './routes/platform.routes.js';
import usersRoutes from './routes/users.routes.js';
import membersRoutes from './routes/members.routes.js';
import billsRoutes from './routes/bills.routes.js';
import expensesRoutes from './routes/expenses.routes.js';
import societyRoutes from './routes/society.routes.js';
import reportsRoutes from './routes/reports.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  app.set('trust proxy', 1); // behind Render/Railway/Nginx
  app.disable('x-powered-by');

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://lh3.googleusercontent.com'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  }));

  // Same-origin in production (the API also serves the website). In dev, the Vite proxy makes it same-origin too.
  app.use(cors({ origin: env.APP_URL, credentials: true }));
  // Only the expense route (bill upload) may send a larger body.
  const smallJson = express.json({ limit: '100kb' });
  const uploadJson = express.json({ limit: '5mb' });
  app.use((req, res, next) => (req.method === 'POST' && req.path === '/api/expenses' ? uploadJson : smallJson)(req, res, next));
  app.use(cookieParser());
  app.use(mongoSanitize()); // strips $ and . operators (NoSQL injection)
  if (env.NODE_ENV !== 'test') app.use(morgan(isProd ? 'combined' : 'dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  app.use('/api', apiLimiter);
  app.use('/api/auth', authRoutes);
  app.use('/api/platform', platformRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/members', membersRoutes);
  app.use('/api/bills', billsRoutes);
  app.use('/api/expenses', expensesRoutes);
  app.use('/api/society', societyRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use('/api', notFoundHandler);

  // Serve the built React site in production.
  const dist = path.resolve(__dirname, '../../frontend/dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
