// La cámara pareja de kit/mundo.tsx, medida:  npx tsx src/canal/kit/camara.prueba.ts
// En un viaje largo que además se acerca, lo que cruza la pantalla debe ir a la misma rapidez de principio a fin.
import { io } from './base';
import { hacerCamara } from './mundo';

const mide = (pareja: boolean) => {
  const cam = hacerCamara([0, 1, 0, 17, 30, 18], [[1, 2, [6, 1.9, 0, 4, 24, 32]]], 20, 0, pareja);
  let mn = 1e9, mx = 0;
  const n = 400;
  for (let i = 20; i < n - 20; i++) {
    const a = cam.en(1 + (2 * i) / n), b = cam.en(1 + (2 * (i + 1)) / n);
    const v = Math.hypot(b.tg[0] - a.tg[0], b.tg[2] - a.tg[2]) / ((a.dist + b.dist) / 2) / (io((i + 1) / n) - io(i / n));
    mn = Math.min(mn, v);
    mx = Math.max(mx, v);
  }
  const fin = cam.en(3.5);
  if (Math.abs(fin.dist - 4) > 1e-6 || Math.abs(fin.tg[0] - 6) > 1e-6) throw new Error('camara: no llega a la toma pedida');
  return mx / mn;
};
const antes = mide(false), ahora = mide(true);
if (ahora > 1.25) throw new Error(`camara: el viaje parejo no es parejo (${ahora.toFixed(2)})`);
if (antes < 2) throw new Error('camara: la prueba ya no distingue un viaje del otro');
console.log(`camara: bien (rapidez mayor entre menor: ${antes.toFixed(2)} sin pareja, ${ahora.toFixed(2)} con ella)`);
