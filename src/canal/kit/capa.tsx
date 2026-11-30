import React from 'react';
import { Img, random, staticFile } from 'remotion';
import { loadFont as loadTitulo } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as loadMono } from '@remotion/google-fonts/IBMPlexMono';
import type { Cue } from './base';
import { cl, mix } from './base';
import { TINTA } from './malla';

// Lo plano que va encima del 3D en todos los vídeos: rótulos con letras revueltas, papel, viñeta y lluvia.

export const { fontFamily: F_TIT } = loadTitulo('normal', { weights: ['400'], subsets: ['latin'] });
export const { fontFamily: F_MONO } = loadMono('normal', { weights: ['500'], subsets: ['latin'] });
export const ROJO = '#E8471C';

// ---------------------------------------------------------------- rótulos

/** k: momento de tiempos.json; r: rojo (nombra el fallo); from: palabra del momento donde entra la primera */
export type Rot = { k: string; txt: string; r?: boolean; from?: number };
export const hacerRotulos = (ROT: Rot[], C: Record<string, Cue>, DUR: number) => {
  const L = ROT.map((r) => {
    if (!C[r.k]) throw new Error(`rótulo sin momento: ${r.k}`);
    const words = r.txt.split(' '), cw = C[r.k].w, off = r.from ?? Math.max(0, cw.length - words.length);
    return { ...r, words, ts: words.map((_, i) => cw[Math.min(cw.length - 1, off + i)]), out: 0 };
  });
  L.forEach((r, j) => {
    const sig = L[j + 1];
    r.out = Math.max(Math.min(C[r.k].e + 1.5, sig ? sig.ts[0] - 0.15 : DUR - 0.45), r.ts[r.ts.length - 1] + 0.6);
  });
  return L;
};
const LETRAS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const revolver = (w: string, seed: string) => w.replace(/[A-ZÁÉÍÓÚÑÜ]/g, (_, j: number) => LETRAS[Math.floor(random(`${seed}-${j}`) * 26)]);

/** blanco: 0..1, el rótulo pasa a blanco (plano azul marino, lluvia, noche) */
export const Rotulos: React.FC<{ lista: ReturnType<typeof hacerRotulos>; t: number; frame: number; blanco?: number }> = ({ lista, t, frame, blanco = 0 }) => {
  const r = lista.find((x) => t >= x.ts[0] - 0.05 && t < x.out + x.words.length * 0.045 + 0.2);
  if (!r) return null;
  const color = r.r ? ROJO : mix(TINTA, '#F4EEE6', blanco);
  return (
    <div style={{ position: 'absolute', top: 236, left: 60, right: 60, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 20, rowGap: 4, fontFamily: F_TIT, fontSize: 66, lineHeight: 1.08, letterSpacing: 0.5 }}>
      {r.words.map((w, i) => {
        const a = r.ts[i] - 0.04, fin = r.out + i * 0.045;
        const visible = t >= a && t < fin + 0.18;
        const revuelto = t < a + 0.18 || t >= fin;
        return (
          <span key={i} style={{ position: 'relative', whiteSpace: 'nowrap' }}>
            <span style={{ opacity: visible && !revuelto ? 1 : 0, color }}>{w}</span>
            {visible && revuelto && (
              <span style={{ position: 'absolute', left: 0, top: 0, color: mix('#8C93A8', '#C9D3EA', blanco), opacity: 0.8 }}>{revolver(w, `${r.k}${i}${Math.floor(frame / 4)}`)}</span>
            )}
          </span>
        );
      })}
    </div>
  );
};

/** ficha con una cifra pegada a un punto del mundo (x, y en pantalla: aPantalla de la cámara) */
export const Ficha: React.FC<{ x: number; y: number; txt: string; op: number; size?: number; col?: string }> = ({ x, y, txt, op, size = 44, col = TINTA }) =>
  op <= 0.01 ? null : (
    <div style={{ position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${0.85 + 0.15 * op})`, opacity: op, background: '#F4EEE6', border: `4px solid ${TINTA}`, borderRadius: size * 0.35, padding: `${size * 0.18}px ${size * 0.45}px`, fontFamily: F_MONO, fontSize: size, color: col, whiteSpace: 'nowrap', lineHeight: 1.1 }}>
      {txt}
    </div>
  );

// ---------------------------------------------------------------- acabado

/** papel de acuarela multiplicado sobre todo el cuadro (public/kit/papel.png, sale de papel.py) */
export const Papel: React.FC = () => <Img src={staticFile('kit/papel.png')} style={{ position: 'absolute', inset: 0, width: 1080, height: 1920, mixBlendMode: 'multiply' }} />;

export const Vineta: React.FC<{ k?: number }> = ({ k = 0.22 }) => (
  <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
    <defs>
      <radialGradient id="kitVineta" cx="50%" cy="48%" r="75%">
        <stop offset="0.6" stopColor={TINTA} stopOpacity={0} />
        <stop offset="1" stopColor={TINTA} stopOpacity={k} />
      </radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="url(#kitVineta)" />
  </svg>
);

/** lluvia fina en diagonal y la luz que baja (k: 0..1) */
export const Lluvia: React.FC<{ t: number; k: number }> = ({ t, k }) => {
  if (k <= 0.01) return null;
  return (
    <svg width={1080} height={1920} style={{ position: 'absolute', inset: 0 }}>
      <rect width={1080} height={1920} fill="#1B2346" opacity={0.32 * k} />
      {Array.from({ length: 140 }, (_, i) => {
        const v = 2600 + 900 * random(`lv${i}`), x0 = random(`lx${i}`) * 1500 - 200;
        const y = ((random(`ly${i}`) * 2300 + t * v) % 2300) - 200;
        const x = x0 - (y + 200) * 0.28;
        return <line key={i} x1={x} y1={y} x2={x - 18} y2={y + 64} stroke="#E6EEFF" strokeWidth={2.2} strokeLinecap="round" opacity={cl(k * 1.2) * (0.35 + 0.4 * random(`lo${i}`))} />;
      })}
    </svg>
  );
};
