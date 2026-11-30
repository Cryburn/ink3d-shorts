import React, { useEffect, useMemo, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { loadFont as loadTitulo } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as loadMono } from '@remotion/google-fonts/IBMPlexMono';
import { azul, cl, lerp, oc, ramp, tiempos, win } from './base';
import { G, LUZ_CAM, Malla, ONDA, SEMILLA, TINTA, TINTA_VIVA, TONO, lienzo, sinGrano } from './malla';
import type { MP, V3 } from './malla';
import { FOV, hacerCamara } from './mundo';

// Kit de acabado de los shorts (formato "construir el objeto"), sacado del ejemplo del disquete:
// piso liso con grano y juntas de tinta, onda fija de trazo solo sobre el 3D, sombra sólida azul pizarra,
// rótulos de palabras clave que entran palabra a palabra y cifras pegadas al objeto.
// Regla de estilo: puede haber varios fondos según el contexto (tramos de piso por x; se cambia viajando con la cámara).

export const TIT = loadTitulo('normal', { weights: ['400'], subsets: ['latin'] });
export const MONO = loadMono('normal', { weights: ['500'], subsets: ['latin'] });
export const SOM = '#3C4D87';
export const NEGRO = '#0E1222';
export const ROJO_T = '#C93A1C';
export const LIMA = '#D8F03C';

// ---- gráficos planos encima del 3D (historia y ánimo del momento; ver MANUAL-SHORTS, 2026-11-16)
/** tinte de pantalla completa: va en `encima`, antes de los rótulos (multiply oscurece y tiñe sin tapar el 3D) */
export const capa = (col: string, op: number, modo: React.CSSProperties['mixBlendMode'] = 'multiply') =>
  op > 0.005 ? <div style={{ position: 'absolute', inset: 0, background: col, opacity: op, mixBlendMode: modo }} /> : null;
/** aparición con rebote de un gráfico (k de 0 a 1) */
export const pop = (k: number): React.CSSProperties => ({ opacity: cl(k * 1.5), transform: `scale(${0.6 + 0.4 * oc(cl(k))})` });
/** la fuente de un dato, en letra de máquina chica y centrada (se le pone top) */
export const fuente: React.CSSProperties = { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: MONO.fontFamily, fontSize: 30, color: NEGRO, lineHeight: 1.35 };
const B = 3.4, A = 2.0;
type T = ReturnType<typeof tiempos>;
type Cam = ReturnType<typeof hacerCamara>;

/** malla con el acabado de estos vídeos: contorno grueso, aristas de tinta y sombra sólida en el piso */
export const Pieza: React.FC<MP> = (p) => <Malla borde={B} aristas={A} sombra={0} sombraCol={SOM} sombraOp={1} {...p} />;

// ---------------------------------------------------------------- movimiento (los objetos nunca se quedan quietos)
/** vuelta de presentación: se levanta y gira entera */
export const vuelta = (t: number, a: number, d = 1.2) => ({ y: Math.sin(Math.PI * cl((t - a) / d)) * 0.38, r: ramp(t, a, d) * Math.PI * 2 });
export const salto = (t: number, a: number, d = 0.45, h = 0.28) => Math.sin(Math.PI * cl((t - a) / d)) * h;
/** pieza que cae y encaja en su sitio cuando la voz la nombra */
export const cae = (t: number, a: number, alto = 1.2) => ({ y: lerp(alto, 0, ramp(t, a, 0.4, oc)), s: 0.7 + 0.3 * ramp(t, a, 0.4, oc), on: t >= a });
export const meneo = (t: number, i = 0) => 0.06 * Math.sin(t * 1.3 + i * 2);
export const tiembla = (t: number, a: number, b: number, amp = 0.05, f = 42) => win(t, a, b, 0.08, 0.2) * amp * Math.sin(t * f);
/** el fallo tiñe la pieza de azul cobalto liso */
export const falla = (c: string, k: number) => azul(c, 0.9 * k);

// ---------------------------------------------------------------- pisos
export type Suelo = 'madera' | 'cuaderno' | 'azulejo' | 'cemento' | 'asfalto' | 'arena' | 'claro';
/** liso: solo el color, sin dibujo (para escenas en centímetros, donde la cámara se acerca tanto que el dibujo se pixela) */
export type Tramo = { tipo: Suelo; x0: number; x1: number; liso?: boolean };
const azar = (sem: number) => {
  let s = sem;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
// grano y manchas como el piso medido del piloto; cada suelo pone encima su dibujo de tinta
const base = (c: CanvasRenderingContext2D, tonos: string[], az: () => number, motas = 70000) => {
  const n = tonos.length;
  tonos.forEach((col, i) => {
    c.fillStyle = col;
    c.fillRect(0, (i * 1024) / n, 1024, 1024 / n);
  });
  for (let k = 0; k < 60; k++) {
    const x = az() * 1024, y = az() * 1024, r = 60 + az() * 160;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, az() < 0.5 ? 'rgba(110,90,70,0.05)' : 'rgba(255,255,255,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  for (let k = 0; k < motas; k++) {
    c.fillStyle = az() < 0.55 ? 'rgba(90,75,60,0.2)' : 'rgba(255,255,255,0.5)';
    c.fillRect(az() * 1024, az() * 1024, 1 + az() * 0.6, 1 + az() * 0.6);
  }
};
const SUELOS: Record<Suelo, { col: string; rep: [number, number]; pinta: (c: CanvasRenderingContext2D) => void }> = {
  madera: {
    col: '#EDD8AF', rep: [26, 60],
    pinta: (c) => {
      base(c, ['#FFFBF3', '#F8F1E4', '#FCF6EC', '#F6EEDF'], azar(11));
      c.fillStyle = 'rgba(38,30,26,0.85)';
      for (let i = 0; i < 4; i++) {
        c.fillRect(0, i * 256, 1024, 2);
        c.fillRect((i * 346 + 180) % 1024, i * 256, 2, 256);
      }
    },
  },
  cuaderno: {
    col: '#F4F1E8', rep: [40, 40],
    pinta: (c) => {
      base(c, ['#FFFFFF'], azar(5), 30000);
      c.fillStyle = 'rgba(90,130,200,0.55)';
      for (let y = 40; y < 1024; y += 64) c.fillRect(0, y, 1024, 3);
      c.fillStyle = 'rgba(200,70,60,0.6)';
      c.fillRect(150, 0, 3, 1024);
    },
  },
  azulejo: {
    col: '#E6E1D6', rep: [60, 60],
    pinta: (c) => {
      base(c, ['#FFFFFF', '#FBFAF6'], azar(7), 25000);
      c.fillStyle = 'rgba(38,30,26,0.8)';
      for (let i = 0; i < 4; i++) {
        c.fillRect(0, i * 256, 1024, 3);
        c.fillRect(i * 256, 0, 3, 1024);
      }
    },
  },
  cemento: {
    col: '#D9D5CC', rep: [24, 24],
    pinta: (c) => {
      const az = azar(3);
      base(c, ['#F7F5F0', '#F2F0EA'], az, 110000);
      c.strokeStyle = 'rgba(38,30,26,0.55)';
      c.lineWidth = 2;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        let x = az() * 1024, y = az() * 1024;
        c.moveTo(x, y);
        for (let j = 0; j < 6; j++) c.lineTo((x += (az() - 0.5) * 120), (y += 30 + az() * 50));
        c.stroke();
      }
      c.fillStyle = 'rgba(38,30,26,0.8)';
      c.fillRect(0, 0, 1024, 3);
    },
  },
  asfalto: {
    col: '#9A9CA3', rep: [30, 30],
    pinta: (c) => {
      base(c, ['#E9E9EC', '#E2E3E7'], azar(9), 160000);
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.fillRect(0, 470, 1024, 22);
    },
  },
  // casi blanco, con grano y alguna junta fina: el objeto y su sombra resaltan (2026-11-15)
  claro: {
    col: '#F1EFEA', rep: [18, 18],
    pinta: (c) => {
      base(c, ['#FFFFFF', '#FBFAF7'], azar(17), 60000);
      c.fillStyle = 'rgba(38,30,26,0.45)';
      c.fillRect(0, 0, 1024, 2);
      c.fillRect(0, 0, 2, 1024);
    },
  },
  arena: {
    col: '#EFD9A6', rep: [30, 30],
    pinta: (c) => {
      const az = azar(13);
      base(c, ['#FFF9EC', '#FBF2DE'], az, 140000);
      c.strokeStyle = 'rgba(150,110,60,0.25)';
      c.lineWidth = 2;
      for (let y = 30; y < 1024; y += 70) {
        c.beginPath();
        for (let x = 0; x <= 1024; x += 32) c.lineTo(x, y + 10 * Math.sin(x / 90 + y));
        c.stroke();
      }
    },
  },
};
const Pisos: React.FC<{ tramos: Tramo[] }> = ({ tramos }) => {
  const tipos = [...new Set(tramos.map((r) => r.tipo))].join();
  const tx = useMemo(() => Object.fromEntries(tipos.split(',').map((k) => [k, lienzo(1024, 1024, SUELOS[k as Suelo].pinta)])), [tipos]);
  return (
    <>
      {tramos.map((r, i) => {
        const w = r.x1 - r.x0, s = SUELOS[r.tipo];
        return <Malla key={i} geo={G.caja} col={s.col} mapa={r.liso ? sinGrano() : tx[r.tipo]} rep={[(s.rep[0] * w) / 600, s.rep[1]]} pos={[(r.x0 + r.x1) / 2, -0.05, 0]} esc={[w, 0.1, 600]} />;
      })}
    </>
  );
};

// ---------------------------------------------------------------- lo plano de encima
const borde = (px: number): React.CSSProperties => ({ WebkitTextStroke: `${px}px #FFFFFF`, paintOrder: 'stroke fill' });

/** rótulo de palabras clave; rojo: el fallo; lima: el nombre que se acaba de aprender */
export type Rot = { k: string; txt: string; rojo?: boolean; lima?: boolean };
export const Rotulos: React.FC<{ t: number; rot: Rot[]; T: T }> = ({ t, rot, T }) => {
  const { S, E, W, C, DUR } = T;
  const i = rot.findIndex((r, j) => t >= S(r.k) - 0.05 && (j === rot.length - 1 || t < S(rot[j + 1].k) - 0.1));
  if (i < 0) return null;
  const r = rot[i];
  const fin = Math.min(i === rot.length - 1 ? DUR : S(rot[i + 1].k) - 0.1, E(r.k) + 1.5); // que no se quede encima de la frase siguiente
  if (t > fin) return null;
  const sale = 1 - ramp(t, fin - 0.2, 0.2);
  const n = C[r.k].w.length, palabras = r.txt.split(' ');
  const off = Math.max(0, n - palabras.length); // el rótulo suele ser el final de la frase del momento
  return (
    <div style={{ position: 'absolute', top: 232, left: 70, right: 70, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22, rowGap: 6, fontFamily: TIT.fontFamily, fontSize: 92, lineHeight: 1.06, opacity: sale, ...borde(12) }}>
      {palabras.map((w, j) => {
        const p = ramp(t, W(r.k, Math.min(off + j, n - 1)), 0.16, oc);
        const tinta = r.rojo ? ROJO_T : NEGRO;
        return (
          <span key={j} style={{ color: p > 0.5 ? tinta : '#8A90A0', transform: `translateY(${(1 - p) * 10}px)`, background: r.lima && p > 0.5 ? `linear-gradient(transparent 58%, ${LIMA} 58%, ${LIMA} 92%, transparent 92%)` : undefined }}>
            {w}
          </span>
        );
      })}
    </div>
  );
};

/** cifra pegada a un punto del objeto, visible entre dos momentos */
export type Cifra = { a: string; b: string; txt: (t: number) => string; p: V3 | ((t: number) => V3); rojo?: boolean };
export const Cifras: React.FC<{ t: number; lista: Cifra[]; cam: Cam; T: T }> = ({ t, lista, cam, T }) => (
  <>
    {lista.map((c, i) => {
      const k = win(t, T.S(c.a), T.S(c.b) - 0.1, 0.25, 0.25);
      if (k < 0.01) return null;
      const [x, y] = cam.aPantalla(t, typeof c.p === 'function' ? c.p(t) : c.p);
      return (
        <div key={i} style={{ position: 'absolute', left: cl(x, 170, 910), top: cl(y, 520, 1640), transform: `translate(-50%, -100%) scale(${0.7 + 0.3 * k})`, opacity: k, fontFamily: TIT.fontFamily, fontSize: 64, color: c.rojo ? ROJO_T : NEGRO, whiteSpace: 'nowrap', ...borde(10) }}>
          {c.txt(t)}
        </div>
      );
    })}
  </>
);

/** año grande abajo a la izquierda (sello de la fecha que cuenta la voz) */
export const Ano: React.FC<{ txt: string; k: number }> = ({ txt, k }) =>
  !txt || k < 0.01 ? null : (
    <div style={{ position: 'absolute', left: 64, top: 1720, fontFamily: TIT.fontFamily, fontSize: 132, color: NEGRO, opacity: k, transform: `scale(${1 + 0.25 * (1 - k)})`, transformOrigin: 'left bottom', ...borde(14) }}>{txt}</div>
  );

// ---------------------------------------------------------------- el cuadro
/** fondo, filtro de trazo, 3D con su piso, banda de niebla en el horizonte y lo que vaya encima */
/** tono: cuánto se oscurecen las caras en sombra (1 = lo de siempre). luzCamara: la luz gira con la cámara (ver LUZ_CAM). */
export const Escenario: React.FC<{ t: number; slug: string; mudo?: boolean; cam: Cam; tramos: Tramo[]; encima?: React.ReactNode; tono?: number; luzCamara?: boolean; tintaCol?: string; sinBruma?: boolean; children: (listo: boolean) => React.ReactNode }> = ({
  t, slug, mudo, cam, tramos, encima, tono = 1, luzCamara = false, tintaCol = TINTA, sinBruma = false, children,
}) => {
  ONDA.value = 0;
  SEMILLA.value = 0;
  TONO.value = tono;
  LUZ_CAM.value = luzCamara ? 1 : 0;
  TINTA_VIVA.v = tintaCol;
  useEffect(() => () => void ((TONO.value = 0), (LUZ_CAM.value = 0), (TINTA_VIVA.v = TINTA)), []);
  const [listo, setListo] = useState(false);
  const [espera] = useState(() => delayRender(`letras de ${slug}`));
  useEffect(() => {
    Promise.all([TIT.waitUntilDone(), MONO.waitUntilDone()]).then(() => setListo(true));
  }, []);
  useEffect(() => {
    if (listo) continueRender(espera);
  }, [listo, espera]);
  const hy = cam.aPantalla(t, [cam.en(t).tg[0], 0, -280])[1];
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(to bottom, #DDE6EE 0%, #EEF1F0 38%, #F6F3EC 60%)' }}>
      {!mudo && <Audio src={staticFile(`${slug}/mix.wav`)} />}
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        <filter id="trazo" x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves={1} seed={4} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={9} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <AbsoluteFill style={{ filter: 'url(#trazo)' }}>
        {listo && (
          <ThreeCanvas width={1080} height={1920} linear flat camera={{ fov: FOV, near: 0.05, far: 900 }} gl={{ antialias: true, stencil: true }} style={{ position: 'absolute', inset: 0 }}>
            <ambientLight intensity={1} />
            <cam.Camara t={t} />
            <Pisos tramos={tramos} />
            {children(listo)}
          </ThreeCanvas>
        )}
      </AbsoluteFill>
      {/* la bruma tapa la raya del horizonte; con un fondo que ya lo tapa (una pared), sobra */}
      {!sinBruma && <div style={{ position: 'absolute', left: 0, right: 0, top: hy - 150, height: 330, background: 'linear-gradient(to bottom, rgba(246,243,236,0) 0%, rgba(246,243,236,0.96) 45%, rgba(246,243,236,0.9) 55%, rgba(246,243,236,0) 100%)' }} />}
      {encima}
    </AbsoluteFill>
  );
};
