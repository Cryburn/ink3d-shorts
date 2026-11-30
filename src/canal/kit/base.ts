// Lo que comparten todos los vídeos de "Construiste un X": tiempo, color y geometría plana.
// Cada vídeo trae su tiempos.json (sale de su cues.py) y lo convierte con tiempos().

export const FPS = 60;
export type Cue = { s: number; e: number; w: number[] };
export const tiempos = (TJ: unknown) => {
  const C = TJ as Record<string, Cue>;
  const S = (k: string) => {
    if (!C[k]) throw new Error(`falta el momento ${k} en tiempos.json`);
    return C[k].s;
  };
  const E = (k: string) => C[k].e;
  const W = (k: string, i: number) => {
    const w = C[k].w;
    return w[i < 0 ? w.length + i : Math.min(i, w.length - 1)];
  };
  const DUR = C.fin.s + 0.5;
  return { C, S, E, W, DUR, FRAMES: Math.ceil(DUR * FPS) };
};

export const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const io = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const oc = (x: number) => 1 - Math.pow(1 - x, 3);
export const ic = (x: number) => x * x * x;
export const ramp = (t: number, a: number, d: number, f = io) => f(cl((t - a) / d));
// 0 fuera de [a, b], 1 dentro, con entrada y salida suaves
export const win = (t: number, a: number, b: number, fi = 0.25, fo = 0.3) => Math.min(ramp(t, a, fi, oc), 1 - ramp(t, b - fo, fo));
export const pulso = (t: number, a: number) => win(t, a - 0.05, a + 1.9, 0.15, 0.4);
export const track = (t: number, keys: [number, number][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t < keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      return lerp(v0, keys[i][1], io((t - t0) / (keys[i][0] - t0)));
    }
  }
  return keys[keys.length - 1][1];
};
export const enOrden = (nombre: string, keys: [number, number][]) => {
  keys.forEach((k, i) => {
    if (i && k[0] < keys[i - 1][0]) throw new Error(`${nombre}: la clave ${i} va antes que la anterior`);
  });
  return keys;
};

// ---------------------------------------------------------------- color

export const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const A = hex(a), B = hex(b);
  return '#' + A.map((v, i) => Math.round(lerp(v, B[i], k)).toString(16).padStart(2, '0')).join('');
};
export const lum = (c: string) => {
  const [r, g, b] = hex(c);
  return (0.3 * r + 0.59 * g + 0.11 * b) / 255;
};
// lo que falla se tiñe de cobalto liso; el término nuevo, de lima
export const azul = (c: string, k: number) => (k <= 0.001 ? c : mix(c, mix('#1626A8', '#6378FF', lum(c)), k));
export const lima = (c: string, k: number) => (k <= 0.001 ? c : mix(c, mix('#86A012', '#E4FF5E', lum(c)), k));
export const rojo = (c: string, k: number) => (k <= 0.001 ? c : mix(c, mix('#B82E0C', '#FF7A45', lum(c)), k));

// ---------------------------------------------------------------- geometría (unidades del mundo: 8 por cm)

export type P = [number, number];
export const D2R = Math.PI / 180;
export const seg = (a: P, b: P, n = 10): P[] => Array.from({ length: n + 1 }, (_, i) => [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)] as P);
export const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 24): P[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = lerp(a0, a1, i / n);
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P;
  });
export const join = (...ss: P[][]) => ss.reduce<P[]>((acc, s) => acc.concat(acc.length ? s.slice(1) : s), []);
export const lens = (pts: P[]) => {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return L;
};
export const at = (pts: P[], L: number[], d: number): P => {
  if (d <= 0) return pts[0];
  if (d >= L[L.length - 1]) return pts[pts.length - 1];
  let i = 1;
  while (L[i] < d) i++;
  const k = (d - L[i - 1]) / (L[i] - L[i - 1] || 1);
  return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)];
};
export const resample = (pts: P[], n: number): P[] => {
  const L = lens(pts), tot = L[L.length - 1];
  return Array.from({ length: n + 1 }, (_, i) => at(pts, L, (tot * i) / n));
};
export const sub = (pts: P[], a: number, b: number): P[] => {
  const L = lens(pts), tot = L[L.length - 1], da = a * tot, db = b * tot;
  if (db <= da) return [];
  const out: P[] = [at(pts, L, da)];
  for (let i = 0; i < pts.length; i++) if (L[i] > da && L[i] < db) out.push(pts[i]);
  out.push(at(pts, L, db));
  return out;
};
export const dd = (pts: P[]) => (pts.length < 2 ? '' : 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('L'));
export const rev = (pts: P[]) => [...pts].reverse();
