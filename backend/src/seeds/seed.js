import sharp from 'sharp';
import { closeDatabase, initDatabase } from '../config/database.js';
import { updateConfig, getConfig } from '../models/config.model.js';
import { listPuzzles, createPuzzle, maxPosition } from '../models/puzzle.model.js';
import { createImageAsset } from '../services/image.service.js';
import { createId } from '../utils/crypto.js';
import {
  auroraLogo,
  auroraPromoBanner,
  constellationArt,
  goldenNightArt,
  secretGardenArt,
} from './demoArt.js';

async function rasterize(svg, width, height) {
  return sharp(Buffer.from(svg, 'utf8'))
    .resize(width, height)
    .png()
    .toBuffer();
}

async function seed() {
  await initDatabase();

  const existing = await listPuzzles();
  if (existing.length > 0) {
    console.log('[seed] La base ya tiene obras configuradas. No se modificó nada.');
    console.log('[seed] Para regenerar la demo, borra data/museo.sqlite y uploads/*.webp (o la carpeta uploads) y ejecuta npm run seed.');
    return;
  }

  console.log('[seed] Generando imágenes de demostración y convirtiéndolas a WebP...');

  const logoPng = await rasterize(auroraLogo(), 512, 512);
  const logo = await createImageAsset(logoPng, 'image/png', 'logo');

  const promoPng = await rasterize(auroraPromoBanner(), 1080, 620);
  const promo = await createImageAsset(promoPng, 'image/png', 'promo');

  const puzzleSpecs = [
    { title: 'La noche dorada', cols: 3, rows: 3, svg: goldenNightArt() },
    { title: 'El jardín secreto', cols: 4, rows: 4, svg: secretGardenArt() },
    { title: 'Constelación de salón', cols: 5, rows: 5, svg: constellationArt() },
  ];

  let position = await maxPosition();
  const createdPuzzles = [];

  for (const spec of puzzleSpecs) {
    const sourcePng = await rasterize(spec.svg, 1200, 1200);
    const asset = await createImageAsset(sourcePng, 'image/png', 'puzzle');
    const now = new Date().toISOString();
    position += 1;
    const row = await createPuzzle({
      id: createId(),
      title: spec.title,
      imageUrl: asset.url,
      imageKey: asset.key,
      width: asset.width,
      height: asset.height,
      sizeBytes: asset.sizeBytes,
      cols: spec.cols,
      rows: spec.rows,
      pieceCount: spec.cols * spec.rows,
      position,
      createdAt: now,
      updatedAt: now,
    });
    createdPuzzles.push(row);
    console.log(`[seed] Obra "${spec.title}" → ${row.image_url} (${spec.cols * spec.rows} piezas, ${asset.sizeBytes} bytes)`);
  }

  const promoLinks = [
    {
      id: 'reservas',
      label: 'Reserva tu escapada',
      description: 'Tarifa especial para invitados de la noche del museo.',
      url: 'https://example.com/aurora/reservas',
    },
    {
      id: 'spa',
      label: 'Spa & bienestar',
      description: 'Circuito de aguas y masajes con 15% de descuento esta noche.',
      url: 'https://example.com/aurora/spa',
    },
    {
      id: 'restaurante',
      label: 'Cena de autor',
      description: 'Menú de temporada en el restaurante del hotel.',
      url: 'https://example.com/aurora/restaurante',
    },
    {
      id: 'wifi',
      label: 'Wi-Fi para invitados',
      description: 'Conéctate a la red del salón y comparte tu obra.',
      url: 'https://example.com/aurora/wifi',
    },
    {
      id: 'instagram',
      label: 'Síguenos en Instagram',
      description: 'Etiqueta tu foto con #NocheDelMuseoAurora.',
      url: 'https://example.com/aurora/instagram',
    },
  ];

  const current = await getConfig();
  await updateConfig({
    eventName: 'La Noche del Museo',
    eventSubtitle: 'Gran Hotel Aurora · Salón de las Columnas',
    logoUrl: logo.url,
    logoKey: logo.key,
    promoTitle: 'Tu noche continúa en el Aurora',
    promoText:
      'Gracias por ser parte de esta velada. Reserva una escapada, relájate en el spa o celebra con una cena de autor. Muestra tu pantalla de ganador en recepción para acceder a los beneficios del evento.',
    promoBannerUrl: promo.url,
    promoBannerKey: promo.key,
    promoLinks: JSON.stringify(promoLinks),
    targetPuzzles: current?.target_puzzles && current.target_puzzles > 0 ? 2 : 2,
  });

  console.log('[seed] Configuración lista: 3 obras, meta de 2 rompecabezas para ganar.');
  console.log(`[seed] Logo WebP: ${logo.url} (${logo.width}x${logo.height}, ${logo.sizeBytes} bytes)`);
  console.log(`[seed] Banner WebP: ${promo.url} (${promo.width}x${promo.height}, ${promo.sizeBytes} bytes)`);
  console.log('[seed] Seed completado.');
}

seed()
  .catch((error) => {
    console.error('[seed] Error:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDatabase().catch(() => {});
  });
