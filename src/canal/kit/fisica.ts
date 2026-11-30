// Movimiento que sale de una ley física y no de una curva puesta a mano (2026-11-15).
// Todo se lee con t: cualquier fotograma se calcula sin los anteriores.
// Prueba:  npx tsx src/canal/kit/fisica.ts

/** resorte con amortiguamiento crítico: de 0 a 1 desde el instante a; acelera, llega y se asienta sin pasarse ni rebotar.
 *  d = lo que tarda en llegar (al 99 %). Sustituye a las curvas de entrada y salida en lo que sube, llega o gira. */
export const resorte = (t: number, a: number, d = 0.6) => {
  const x = Math.max(0, t - a) * (6.64 / d);
  return 1 - (1 + x) * Math.exp(-x);
};

export type Caida = { y: (t: number) => number; golpes: number[]; fin: number };
/** cae desde la altura h en el instante a y rebota hasta pararse. rebote = fracción de la velocidad que conserva
 *  en cada golpe; g = gravedad en unidades de la escena por s². golpes = cuándo toca el piso (para el sonido y el polvo). */
export const caida = (a: number, h: number, rebote = 0.35, g = 30): Caida => {
  const tramos: [number, number][] = []; // [cuándo despega, con qué velocidad hacia arriba]
  const golpes: number[] = [];
  let t = a + Math.sqrt((2 * h) / g), v = Math.sqrt(2 * g * h) * rebote;
  golpes.push(t);
  while (v * v / (2 * g) > 0.004 * Math.max(h, 0.1) && golpes.length < 12) {
    tramos.push([t, v]);
    t += (2 * v) / g;
    golpes.push(t);
    v *= rebote;
  }
  const y = (x: number) => {
    if (x <= a) return h;
    if (x < golpes[0]) return h - (g * (x - a) ** 2) / 2;
    for (const [t0, v0] of tramos) {
      const u = x - t0;
      if (u < (2 * v0) / g) return v0 * u - (g * u * u) / 2;
    }
    return 0;
  };
  return { y, golpes, fin: t };
};

/** brinco de un punto a otro: tiro parabólico; la altura sale de lo que dura el vuelo (g·d²/8). k = 0..1 del camino */
export const brinco = (t: number, a: number, d: number, g = 30) => {
  const u = Math.min(1, Math.max(0, (t - a) / d)), x = u * d;
  return { k: u, y: (g * x * (d - x)) / 2 };
};

if (typeof process !== 'undefined' && /kit[\\/]fisica\.ts$/.test(process.argv?.[1] ?? '')) {
  const ok = (c: boolean, m: string) => { if (!c) throw new Error('fisica: ' + m); };
  let ant = 0;
  for (let t = 0; t <= 2; t += 0.01) {
    const r = resorte(t, 0.5, 0.6);
    ok(r >= ant - 1e-12 && r <= 1, 'el resorte se pasa o retrocede');
    ant = r;
  }
  ok(resorte(0.5, 0.5) === 0 && Math.abs(resorte(1.1, 0.5, 0.6) - 0.99) < 0.003, 'el resorte no llega en su tiempo');
  const c = caida(1, 2, 0.4, 30);
  ok(c.y(0.5) === 2 && c.y(c.fin + 1) === 0, 'la caída no empieza arriba o no acaba en el piso');
  let picos: number[] = [], sube = false, prev = c.y(1);
  for (let t = 1; t <= c.fin + 0.1; t += 0.001) {
    const y = c.y(t);
    ok(y >= -1e-9, 'se mete en el piso');
    ok(Math.abs(y - prev) < 0.02, 'da un salto en ' + t.toFixed(3));
    if (sube && y < prev) picos.push(prev);
    sube = y > prev;
    prev = y;
  }
  ok(picos.length >= 2 && picos.every((p, i) => !i || p < picos[i - 1]), 'los rebotes no van a menos');
  ok(Math.abs(picos[0] - 2 * 0.4 * 0.4) < 0.01, 'el primer rebote no sube lo que debe');
  ok(Math.abs(brinco(0.25, 0, 0.5).y - (30 * 0.25) / 8) < 1e-9 && brinco(0.5, 0, 0.5).y === 0, 'el brinco no cumple g·d²/8');
  console.log(`fisica: bien (caída con ${c.golpes.length} golpes, rebotes ${picos.map((p) => p.toFixed(2)).join(' > ')})`);
}
