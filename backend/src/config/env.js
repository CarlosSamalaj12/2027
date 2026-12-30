import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
export const backendRoot = path.resolve(currentDir, '../..');

dotenv.config({ path: path.resolve(backendRoot, '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';

function toPositiveNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function stripTrailingSlash(value) {
  return String(value || '').trim().replace(/\/+$/, '');
}

function buildDatabaseUrl() {
  const raw = (process.env.DATABASE_URL || 'file:./data/museo.sqlite').trim();
  if (!raw.startsWith('file:')) return raw;

  const filePart = raw.slice('file:'.length);
  const absolutePath = path.isAbsolute(filePart)
    ? filePart
    : path.resolve(backendRoot, filePart);

  return `file:${absolutePath.replace(/\\/g, '/')}`;
}

function buildUploadsDir() {
  const raw = process.env.UPLOADS_DIR || './uploads';
  return path.isAbsolute(raw) ? raw : path.resolve(backendRoot, raw);
}

const adminKey = (process.env.ADMIN_KEY || (isProduction ? '' : 'dev-admin-key')).trim();

if (isProduction && !adminKey) {
  throw new Error('ADMIN_KEY es obligatorio en producción.');
}

const storageDriver = (process.env.STORAGE_DRIVER || 'local').toLowerCase();

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  host: process.env.HOST || '0.0.0.0',
  port: toPositiveNumber(process.env.PORT, 4000),
  publicBaseUrl: stripTrailingSlash(process.env.PUBLIC_BASE_URL),
  frontendOrigins: (process.env.FRONTEND_ORIGINS || '')
    .split(',')
    .map((item) => stripTrailingSlash(item))
    .filter(Boolean),
  adminKey,
  databaseUrl: buildDatabaseUrl(),
  databaseAuthToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  uploadsDir: buildUploadsDir(),
  maxUploadBytes: Math.round(toPositiveNumber(process.env.MAX_UPLOAD_MB, 8) * 1024 * 1024),
  storageDriver,
  s3: Object.freeze({
    endpoint: stripTrailingSlash(process.env.S3_ENDPOINT) || undefined,
    region: process.env.S3_REGION || 'auto',
    bucket: process.env.S3_BUCKET || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
    publicBaseUrl: stripTrailingSlash(process.env.S3_PUBLIC_BASE_URL),
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true',
  }),
});
