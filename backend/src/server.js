import http from 'node:http';
import app from './app.js';
import { env } from './config/env.js';
import { closeDatabase, initDatabase } from './config/database.js';
import { attachRealtime } from './services/realtime.service.js';

// Vercel y otros entornos serverless importan `app` directamente.
export default app;

const isServerless = Boolean(process.env.VERCEL);

if (!isServerless) {
  await initDatabase();

  const server = http.createServer(app);
  const realtime = attachRealtime(server);

  server.listen(env.port, env.host, () => {
    console.log(`[museo] API lista en http://localhost:${env.port}`);
    console.log(`[museo] WebSocket en ws://localhost:${env.port}/ws`);
    console.log(`[museo] Almacenamiento de imágenes: ${env.storageDriver}`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[museo] Cerrando por ${signal}...`);
    realtime.close();
    server.close(async () => {
      await closeDatabase().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}
