import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { initDatabase } from './config/database.js';
import apiRoutes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { getLocalUploadsDir } from './services/storage.service.js';
import { ApiError } from './utils/ApiError.js';
import { asyncHandler } from './utils/asyncHandler.js';

const app = express();

app.disable('x-powered-by');
if (env.isProduction) app.set('trust proxy', 1);

function originAllowed(origin) {
  if (!origin) return true; // curl, apps nativas, mismos orígenes sin cabecera Origin
  if (!env.isProduction) return true; // En desarrollo local permite pruebas desde cualquier dispositivo/red
  if (env.frontendOrigins.includes('*') || env.frontendOrigins.includes(origin)) return true;
  return false;
}

app.use(
  cors({
    origin(origin, callback) {
      if (originAllowed(origin)) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, 'CORS_NOT_ALLOWED', 'Origen no permitido por CORS.'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-admin-key'],
    maxAge: 86400,
  }),
);

app.use(express.json({ limit: '256kb' }));

// Solo se sirven archivos .webp con caché inmutable. El original subido nunca se guarda.
app.use('/uploads', (req, res, next) => {
  if (!/\.webp$/i.test(req.path)) {
    res.status(404).json({
      ok: false,
      error: { code: 'NOT_FOUND', message: 'Solo se sirven imágenes WebP.' },
    });
    return;
  }
  next();
});
app.use(
  '/uploads',
  express.static(getLocalUploadsDir(), {
    index: false,
    fallthrough: true,
    etag: true,
    lastModified: false,
    immutable: true,
    maxAge: '365d',
    setHeaders(res) {
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  }),
);

app.use(
  '/api',
  asyncHandler(async (req, res, next) => {
    await initDatabase();
    res.setHeader('Cache-Control', 'no-store');
    next();
  }),
);

app.use('/api', apiRoutes);

app.get('/', (req, res) => {
  res.json({
    ok: true,
    data: {
      service: 'museo-puzzle-backend',
      health: '/api/health',
      websocket: '/ws',
    },
  });
});

app.use((req, res, next) => {
  notFoundHandler(req, res, next);
});

app.use(errorHandler);

export default app;
