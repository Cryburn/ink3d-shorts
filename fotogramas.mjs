// Fotogramas sueltos de una composición, a out/fotos:  COMP=Pluma node fotogramas.mjs 1 120 260 ...
// Frames of a composition, to out/fotos.
import { bundle } from '@remotion/bundler';
import { renderStill, selectComposition } from '@remotion/renderer';
import path from 'node:path';
import fs from 'node:fs';

const frames = process.argv.slice(2).map(Number);
const id = process.env.COMP;
if (!id || !frames.length) {
  console.error('uso: COMP=<Composición> node fotogramas.mjs <fotograma> [...]');
  process.exit(1);
}
const donde = path.resolve('out/fotos');
fs.mkdirSync(donde, { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.ts'), enableCaching: false });
try {
  const composition = await selectComposition({ serveUrl, id });
  for (const frame of frames) {
    const output = `${donde}/${id.toLowerCase()}-${String(frame).padStart(4, '0')}.jpg`;
    await renderStill({ serveUrl, composition, frame, output, imageFormat: 'jpeg', jpegQuality: 85, scale: 0.5, chromiumOptions: { gl: 'angle' } });
    console.log('ok', frame);
  }
} finally {
  fs.rmSync(serveUrl, { recursive: true, force: true }); // cada bundle copia public/ entero: se borra al acabar
}
console.log('en', donde);
