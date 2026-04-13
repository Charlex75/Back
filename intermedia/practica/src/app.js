// Express app — server startup is handled in index.js

import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';

import userRoutes from './routes/user.routes.js';
import { notFound, errorHandler } from './middleware/error.middleware.js';

const app = express();

// ── Seguridad ──────────────────────────────────────────────────────────────
app.use(helmet());

app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 100,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: true,
      message: 'Demasiadas peticiones, intenta más tarde',
      code: 'RATE_LIMIT',
    },
  })
);

app.use(mongoSanitize());

// ── Body parsing ───────────────────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Archivos estáticos (logos subidos) ─────────────────────────────────────
app.use('/uploads', express.static('uploads'));

// ── Health check ───────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ── Rutas API ──────────────────────────────────────────────────────────────
app.use('/api/user', userRoutes);

// ── Manejo de errores (siempre al final) ───────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export default app;
