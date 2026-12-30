import fs from 'node:fs/promises';
import path from 'node:path';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const KEY_PATTERN = /^(puzzles|branding|promo|memory)\/[a-zA-Z0-9._-]+\.webp$/;
let s3Client = null;

function assertValidKey(key) {
  if (typeof key !== 'string' || !KEY_PATTERN.test(key) || key.includes('..')) {
    throw new ApiError(500, 'INVALID_STORAGE_KEY', 'La clave de almacenamiento de la imagen no es válida.');
  }
}

function getS3Client() {
  const { endpoint, region, bucket, accessKeyId, secretAccessKey, publicBaseUrl } = env.s3;
  if (!bucket || !accessKeyId || !secretAccessKey || !publicBaseUrl) {
    throw new ApiError(
      500,
      'STORAGE_NOT_CONFIGURED',
      'Faltan variables S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY o S3_PUBLIC_BASE_URL.',
    );
  }

  if (!s3Client) {
    s3Client = new S3Client({
      region,
      endpoint,
      forcePathStyle: env.s3.forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    });
  }
  return s3Client;
}

export function getLocalUploadsDir() {
  return env.uploadsDir;
}

/**
 * Guarda exclusivamente objetos .webp. En local usa backend/uploads; en producción S3/R2.
 */
export async function saveObject(key, buffer) {
  assertValidKey(key);

  if (env.storageDriver === 's3') {
    const { bucket } = env.s3;
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: buffer,
        ContentType: 'image/webp',
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return;
  }

  if (env.storageDriver !== 'local') {
    throw new ApiError(500, 'STORAGE_NOT_CONFIGURED', 'STORAGE_DRIVER debe ser "local" o "s3".');
  }

  const root = env.uploadsDir;
  const target = path.resolve(root, key);
  if (!target.startsWith(path.resolve(root) + path.sep)) {
    throw new ApiError(500, 'INVALID_STORAGE_KEY', 'Ruta de almacenamiento no permitida.');
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer, { flag: 'wx' });
}

export async function deleteObject(key) {
  if (!key) return;
  assertValidKey(key);

  if (env.storageDriver === 's3') {
    const { bucket } = env.s3;
    try {
      await getS3Client().send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    } catch (error) {
      console.warn('[storage] No se pudo borrar el objeto anterior en S3:', error.message);
    }
    return;
  }

  const target = path.resolve(env.uploadsDir, key);
  if (!target.startsWith(path.resolve(env.uploadsDir) + path.sep)) return;
  try {
    await fs.unlink(target);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.warn('[storage] No se pudo borrar el archivo anterior:', error.message);
    }
  }
}

export function resolvePublicUrl(key) {
  assertValidKey(key);
  if (env.storageDriver === 's3') {
    return `${env.s3.publicBaseUrl}/${key}`;
  }
  const base = env.publicBaseUrl || '';
  return `${base}/uploads/${key}`;
}
