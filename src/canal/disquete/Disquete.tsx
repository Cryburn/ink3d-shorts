import React, { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { loadFont as loadTitulo } from '@remotion/google-fonts/ArchivoBlack';
import { loadFont as loadMono } from '@remotion/google-fonts/IBMPlexMono';
import TJ from './tiempos.json';
import { cl, FPS, lerp, oc, ramp, rojo, tiempos, win } from '../kit/base';
import { G, Malla, ONDA, SEMILLA, TINTA, TONO, cajaR, lienzo, torno } from '../kit/malla';
import type { V3 } from '../kit/malla';
import { FOV, hacerCamara } from '../kit/mundo';
import type { Toma } from '../kit/mundo';

// "El CD no mató al disquete" (2026-11-14). Fórmula B (el mito):
// piso liso con grano y juntas de tinta, tinta gruesa con onda fija, sombra sólida azul pizarra, cámara quieta al parar.
// Regla de estilo: los objetos nunca se quedan quietos; cuando la voz habla de uno, se levanta, gira y hace lo suyo.
// Los tiempos salen de la voz: python src/canal/disquete/cues.py (o --falso sin voz).

const { S, E, W, C, DUR, FRAMES } = tiempos(TJ);
export { FPS, FRAMES };
const TIT = loadTitulo('normal', { weights: ['400'], subsets: ['latin'] });
const MONO = loadMono('normal', { weights: ['500'], subsets: ['latin'] });

// ---------------------------------------------------------------- dónde está cada cosa
const X_CD = 0, X_DQ = 3.2, X_USB = 6.4, X_FIN = 9.6;
const ANOS: [number, string][] = [[X_CD, '1985'], [X_DQ, '1987'], [X_USB, '2000'], [X_FIN, '2011']];

const T_DOS: Toma = [1.45, 0.9, 0, 16, 0, 10];
const T_CD: Toma = [X_CD, 0.72, 0, 6.6, 18, 12];
const T_DQ: Toma = [X_DQ, 0.7, 0, 6.4, -14, 12];
const T_TORRE: Toma = [1.7, 1.5, -0.6, 11, 10, 9];
const T_USB: Toma = [X_USB, 0.72, 0, 6.6, 16, 12];
const T_FILA: Toma = [4.4, 0.7, 0, 32, -40, 14];
const T_FIN: Toma = [X_FIN, 0.62, 0, 5.4, 0, 8];
const CAM = hacerCamara(
  T_DOS,
  [
    [S('disco_luz') - 0.3, 1.0, T_CD],
    [S('uno_coma') - 0.4, 0.9, T_DOS],
    [S('trescientos') - 0.2, 1.0, T_TORRE],
    [S('truco') - 0.3, 1.2, T_CD],
    [S('cabia_menos') - 0.4, 1.2, T_DQ],
    [S('en_casa') - 0.3, 1.1, T_DOS],
    [S('no_saco') - 0.1, 1.3, T_USB],
    [S('raro') - 0.3, 1.6, T_FILA],
    [S('boton') - 0.6, 1.4, T_FIN],
  ],
  DUR + 6,
  0, // quieta del todo cuando está parada
);

const METAL = '#CBCED3', OSC = '#3A4055', SOM = '#3C4D87';
const B = 3.4, A = 2.0;

// ---------------------------------------------------------------- piso y regla (igual que el piloto v5)
const usePiso = () =>
  useMemo(
    () =>
      lienzo(1024, 1024, (c) => {
        for (let i = 0; i < 4; i++) {
          c.fillStyle = ['#FFFBF3', '#F8F1E4', '#FCF6EC', '#F6EEDF'][i];
          c.fillRect(0, i * 256, 1024, 256);
        }
        let s = 11;
        const az = () => ((s = (s * 16807) % 2147483647) / 2147483647);
        for (let k = 0; k < 60; k++) {
          const x = az() * 1024, y = az() * 1024, r = 60 + az() * 160;
          const g = c.createRadialGradient(x, y, 0, x, y, r);
          g.addColorStop(0, az() < 0.5 ? 'rgba(150,110,60,0.05)' : 'rgba(255,255,255,0.12)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          c.fillStyle = g;
          c.fillRect(x - r, y - r, 2 * r, 2 * r);
        }
        for (let k = 0; k < 70000; k++) {
          c.fillStyle = az() < 0.55 ? 'rgba(120,90,50,0.2)' : 'rgba(255,255,255,0.5)';
          c.fillRect(az() * 1024, az() * 1024, 1 + az() * 0.6, 1 + az() * 0.6);
        }
        c.fillStyle = 'rgba(38,30,26,0.85)';
        for (let i = 0; i < 4; i++) {
          c.fillRect(0, i * 256, 1024, 2);
          c.fillRect((i * 346 + 180) % 1024, i * 256, 2, 256);
        }
      }),
    [],
  );

const R_X0 = -2, R_W = 14, R_D = 0.7;
const G_REGLA = new THREE.PlaneGeometry(R_W, R_D);
const useRegla = (listo: boolean) =>
  useMemo(() => {
    if (!listo) return null;
    const tx = lienzo(2240, 112, (c) => {
      const px = (x: number) => ((x - R_X0) / R_W) * 2240;
      c.fillStyle = TINTA;
      c.fillRect(0, 16, 2240, 5);
      for (let i = 0; i <= 70; i++) c.fillRect(px(R_X0 + i * 0.2) - 1, 18, i % 5 ? 3 : 4, i % 5 ? 13 : 22);
      c.font = `500 50px ${MONO.fontFamily}`;
      c.textAlign = 'center';
      for (const [x, a] of ANOS) {
        c.fillRect(px(x) - 3, 18, 6, 30);
        c.fillText(a, px(x), 98);
      }
    });
    tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping;
    return tx;
  }, [listo]);

// ---------------------------------------------------------------- caras dibujadas (el detalle es tinta y dibujo, no más cajas)
const useCaratula = () =>
  useMemo(
    () =>
      lienzo(256, 256, (c) => {
        // la carátula de la caja: un dibujo sencillo de atardecer con dos renglones de título
        const g = c.createLinearGradient(0, 0, 0, 256);
        g.addColorStop(0, '#F3B28A');
        g.addColorStop(1, '#F7E1B5');
        c.fillStyle = g;
        c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#F6D36B';
        c.beginPath();
        c.arc(128, 150, 46, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#6C7FA8';
        c.beginPath();
        c.moveTo(0, 256);
        c.lineTo(0, 170);
        c.lineTo(70, 130);
        c.lineTo(130, 185);
        c.lineTo(190, 140);
        c.lineTo(256, 175);
        c.lineTo(256, 256);
        c.fill();
        c.strokeStyle = TINTA;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = TINTA;
        c.fillRect(24, 26, 150, 14);
        c.fillRect(24, 50, 96, 9);
        c.lineWidth = 4;
        c.strokeRect(2, 2, 252, 252);
      }),
    [],
  );
const useEtiqueta = () =>
  useMemo(
    () =>
      lienzo(256, 164, (c) => {
        // etiqueta impresa del disquete: franja de arriba, renglones tenues y la marca HD en la esquina
        c.fillStyle = '#F6F1E4';
        c.fillRect(0, 0, 256, 164);
        c.fillStyle = 'rgba(120,130,160,0.35)';
        for (let y = 62; y < 160; y += 24) c.fillRect(14, y, 228, 2);
        c.fillStyle = TINTA;
        c.font = 'bold 22px sans-serif';
        c.fillText('HD', 210, 150);
        c.lineWidth = 3;
        c.strokeStyle = TINTA;
        c.strokeRect(1.5, 1.5, 253, 161);
      }),
    [],
  );
const useEtiqUsb = () =>
  useMemo(
    () =>
      lienzo(128, 96, (c) => {
        c.fillStyle = '#F2EDE2';
        c.fillRect(0, 0, 128, 96);
        c.fillStyle = TINTA;
        c.font = 'bold 34px sans-serif';
        c.textAlign = 'center';
        c.fillText('8 MB', 64, 60);
        c.lineWidth = 3;
        c.strokeRect(1.5, 1.5, 125, 93);
      }),
    [],
  );

// ---------------------------------------------------------------- geometría
const arandela = (r0: number, r1: number, h: number) => {
  const g = torno([[r0, -h / 2], [r1, -h / 2], [r1, h / 2], [r0, h / 2], [r0, -h / 2]], 64);
  g.rotateX(Math.PI / 2);
  return g;
};
const G_CD = arandela(0.075, 0.6, 0.024), G_CD_ARO = arandela(0.11, 0.2, 0.03), G_CD_CARA = arandela(0.23, 0.575, 0.03);
const G_SURCOS = [0.31, 0.39, 0.47, 0.53].map((r) => arandela(r, r + 0.007, 0.034));
const G_CD_CANTO = arandela(0.585, 0.6, 0.03), G_CD_HUB = arandela(0.078, 0.112, 0.036);
const G_CAJA_CD = cajaR(1.3, 1.26, 0.1, 0.03), G_BISAGRA = cajaR(0.1, 1.2, 0.11, 0.03);
const G_DQ = cajaR(0.9, 0.94, 0.07, 0.025), G_USB = cajaR(0.34, 0.74, 0.15, 0.05), G_TAPA = cajaR(0.36, 0.2, 0.17, 0.04);
const G_HUB_DQ = arandela(0.06, 0.15, 0.02), G_MAG = arandela(0.03, 0.4, 0.004);
const G_SOPORTE = cajaR(0.5, 0.1, 0.26, 0.03);

type PP = { g: THREE.BufferGeometry; col: string; pos?: V3; rot?: V3; esc?: V3; b?: number; mapa?: THREE.Texture | null };
const Pieza: React.FC<PP> = ({ g, col, pos, rot, esc, b = B, mapa }) => (
  <Malla geo={g} col={col} pos={pos} rot={rot} esc={esc} borde={b} aristas={A} sombra={0} sombraCol={SOM} sombraOp={1} mapa={mapa} />
);

const vuelta = (t: number, a: number, d = 1.2) => ({ y: Math.sin(Math.PI * cl((t - a) / d)) * 0.38, r: ramp(t, a, d) * Math.PI * 2 });
const salto = (t: number, a: number, d = 0.45, h = 0.28) => Math.sin(Math.PI * cl((t - a) / d)) * h;

// ---------------------------------------------------------------- el disco de luz
type Tx = { caratula: THREE.Texture; etiqueta: THREE.Texture; etiqUsb: THREE.Texture };
const Disco: React.FC<{ t: number; tx: Tx }> = ({ t, tx }) => {
  // con "disco de luz" sale de la caja y el reflejo gira; con "fábrica" se pone rojo (el problema); "solo leerlo": gira otra vez
  const sale = ramp(t, S('disco_luz') + 0.6, 0.4, oc) - ramp(t, S('truco') - 0.2, 0.4);
  const gira = (a: number, b: number) => 5 * Math.max(0, Math.min(t, b) - a);
  const brillo = gira(S('disco_luz') + 0.6, S('truco')) + gira(S('leerlo'), S('cabia_menos')) + 0.5 * gira(S('en_casa'), S('no_saco'));
  const malo = win(t, S('fabrica'), S('leerlo') + 0.8, 0.3, 0.5);
  const col = (c: string) => rojo(c, malo * 0.85);
  return (
    <>
      <group position={[0.1, -0.02, -0.26]} rotation={[0, -0.22, 0]}>
        <Pieza g={G_CAJA_CD} col={col('#D7DCE4')} />
        <Pieza g={G_BISAGRA} col={col('#AEB6C4')} pos={[-0.69, 0, 0]} b={0} />
        <Pieza g={G.caja} col="#FFFFFF" mapa={tx.caratula} pos={[0.06, 0, 0.055]} esc={[1.08, 1.06, 0.015]} b={0} />
      </group>
      <group position={[0.45 * sale, 0, 0.1 * sale]}>
        <Pieza g={G_CD} col={col('#DADDE2')} />
        <Pieza g={G_CD_CARA} col={col('#9DB7BC')} b={0} />
        <Pieza g={G_CD_CANTO} col={col('#E6EBEF')} b={0} />
        <Pieza g={G_CD_ARO} col="#F2F3F5" b={0} />
        <Pieza g={G_CD_HUB} col="#C6CCD4" b={0} />
        {G_SURCOS.map((g, i) => (
          <Malla key={i} geo={g} col={col('#6C8A90')} />
        ))}
        {/* reflejo: una cuña blanca y dos de color tornasol que giran con el disco */}
        <group rotation={[0, 0, -brillo]}>
          <Malla geo={G.caja} col="#F4F9FA" pos={[-0.28, 0.28, 0.019]} rot={[0, 0, -0.785]} esc={[0.07, 0.26, 0.004]} />
          <Malla geo={G.caja} col="#F6D8E6" pos={[-0.38, 0.14, 0.019]} rot={[0, 0, -0.785]} esc={[0.04, 0.18, 0.004]} />
          <Malla geo={G.caja} col="#D4F0EC" pos={[0.3, -0.3, 0.019]} rot={[0, 0, -0.785]} esc={[0.05, 0.22, 0.004]} />
        </group>
      </group>
      <Pieza g={G_SOPORTE} col="#C8CEDA" pos={[0, -0.6, 0.02]} />
    </>
  );
};

// ---------------------------------------------------------------- el disquete
const Renglones: React.FC<{ v: (i: number) => number; col: string; z: number }> = ({ v, col, z }) => (
  <>
    {[-0.12, -0.24, -0.36].map((y, i) => {
      const w = (0.58 - i * 0.08) * v(i);
      return w > 0.01 && <Malla key={i} geo={G.caja} col={col} pos={[-(0.58 - i * 0.08 - w) / 2, y, z]} esc={[w, 0.014, 0.004]} />;
    })}
  </>
);
const DisqueteObj: React.FC<{ t: number; tx: Tx }> = ({ t, tx }) => {
  // se borra y se vuelve a escribir; la persiana se abre y enseña el disco magnético; al "archivo" se escribe de nuevo
  const borra = (i: number) => 1 - ramp(t, S('se_borraba') + 0.3 + i * 0.25, 0.25);
  const escribe = (i: number) => ramp(t, S('volvias') + i * 0.2, 0.3, oc);
  const escribe2 = (i: number) => ramp(t, S('archivo') + i * 0.25, 0.3, oc);
  const v = (i: number) => (t < S('volvias') ? borra(i) : t < S('persiana') ? escribe(i) : t < S('archivo') ? 1 - ramp(t, S('metias'), 0.3) : escribe2(i));
  const abre = win(t, S('persiana') + 0.1, S('archivo'), 0.35, 0.3);
  const giraMag = Math.max(0, t - S('magnetico')) * 6 * abre;
  // cada cosa que guardabas pinta la franja de un color
  const franja = t > S('documento') ? '#C94A3A' : t > S('partidas') ? '#4E9A5C' : t > S('tareas') ? '#3E63C9' : '#D9573A';
  return (
    <>
      <Pieza g={G_DQ} col="#65738F" />
      <Pieza g={G.caja} col="#59667F" pos={[-0.42, 0.44, 0]} rot={[0, 0, 0.78]} esc={[0.12, 0.12, 0.075]} b={0} />
      <Malla geo={G.caja} col="#54607A" pos={[0, 0, 0.036]} esc={[0.9, 0.012, 0.004]} />
      {/* disco magnético de dentro: se ve por la ventana cuando la persiana se corre */}
      <group position={[-0.08, 0.3, 0.038]} rotation={[0, 0, giraMag]}>
        {abre > 0.02 && <Malla geo={G_MAG} col="#6B5240" esc={[0.36, 0.36, 1]} aristas={1.2} />}
      </group>
      <group position={[0.24 * abre, 0, 0]}>
        <Pieza g={G.caja} col={METAL} pos={[0.05, 0.3, 0]} esc={[0.5, 0.33, 0.085]} />
        <Pieza g={G.caja} col="#B6BBC2" pos={[-0.14, 0.3, 0.046]} esc={[0.1, 0.3, 0.006]} b={0} />
        <Pieza g={G.caja} col={OSC} pos={[0.16, 0.3, 0]} esc={[0.12, 0.26, 0.1]} b={0} />
      </group>
      <Malla geo={G.caja} col="#FFFFFF" mapa={tx.etiqueta} pos={[0, -0.2, 0.028]} esc={[0.72, 0.46, 0.02]} aristas={A} />
      <Malla geo={G.caja} col={franja} pos={[0, 0.0, 0.042]} esc={[0.72, 0.07, 0.004]} />
      <Renglones v={v} col="#2F46A8" z={0.042} />
      <Pieza g={G_HUB_DQ} col="#9299A6" pos={[0, -0.05, -0.036]} rot={[Math.PI / 2, 0, 0]} b={0} />
      <Malla geo={G.cono} col="#E4E7EC" pos={[0.3, 0.45, 0.038]} rot={[Math.PI / 2, 0, 0]} esc={[0.05, 0.1, 0.05]} borde={1.4} />
      {/* protección contra escritura (con su pestaña) y el agujero de alta densidad */}
      <Pieza g={G.caja} col={OSC} pos={[-0.37, -0.4, 0]} esc={[0.07, 0.07, 0.08]} b={0} />
      <Malla geo={G.caja} col={METAL} pos={[-0.37, -0.385, 0.041]} esc={[0.06, 0.03, 0.004]} />
      <Pieza g={G.caja} col={OSC} pos={[0.37, -0.4, 0]} esc={[0.07, 0.07, 0.08]} b={0} />
      <Pieza g={G_SOPORTE} col="#C8CEDA" pos={[0, -0.52, 0.06]} />
    </>
  );
};
// disquete sencillo para la torre y para los cinco del llavero
const DisqueteChico: React.FC<{ franja?: string }> = ({ franja = '#D9573A' }) => (
  <>
    <Malla geo={G_DQ} col="#65738F" borde={1.6} aristas={1.2} sombra={0} sombraCol={SOM} sombraOp={1} />
    <Malla geo={G.caja} col={METAL} pos={[0.05, 0.3, 0]} esc={[0.5, 0.33, 0.08]} aristas={1.2} />
    <Malla geo={G.caja} col="#F6F1E4" pos={[0, -0.2, 0.036]} esc={[0.72, 0.46, 0.006]} aristas={1.2} />
    <Malla geo={G.caja} col={franja} pos={[0, 0.0, 0.04]} esc={[0.72, 0.07, 0.004]} />
  </>
);

// ---------------------------------------------------------------- el llavero
const Llavero: React.FC<{ t: number; tx: Tx }> = ({ t, tx }) => {
  const luz = win(t, S('tambien'), S('cajita'), 0.01, 0.01) > 0.5 && Math.floor(t * 8) % 2 === 0;
  return (
    <>
      <Pieza g={G_USB} col="#D9573A" pos={[0, -0.12, 0]} />
      <Malla geo={G.caja} col="#A83D27" pos={[0, -0.12, 0.076]} esc={[0.34, 0.008, 0.004]} />
      {[-0.3, -0.36, -0.42].map((y, i) => (
        <Pieza key={i} g={G.caja} col="#C04A2E" pos={[0, y, 0]} esc={[0.345, 0.025, 0.155]} b={0} />
      ))}
      <Pieza g={G_TAPA} col="#B8432B" pos={[0, 0.16, 0]} b={0} />
      <Malla geo={G.caja} col="#8F3420" pos={[0, 0.06, 0]} esc={[0.355, 0.012, 0.16]} />
      <Pieza g={G.caja} col={METAL} pos={[0, 0.42, 0]} esc={[0.24, 0.3, 0.09]} />
      <Pieza g={G.caja} col="#2B3043" pos={[0, 0.48, 0]} esc={[0.19, 0.22, 0.05]} b={0} />
      <Pieza g={G.caja} col="#E7D08A" pos={[0, 0.46, 0.012]} esc={[0.15, 0.14, 0.028]} b={0} />
      {[-0.045, 0.045].map((x, i) => (
        <Malla key={i} geo={G.caja} col="#C9B377" pos={[x, 0.46, 0.028]} esc={[0.025, 0.13, 0.006]} />
      ))}
      <Pieza g={G.caja} col={OSC} pos={[-0.055, 0.55, 0]} esc={[0.05, 0.04, 0.095]} b={0} />
      <Pieza g={G.caja} col={OSC} pos={[0.055, 0.55, 0]} esc={[0.05, 0.04, 0.095]} b={0} />
      <Pieza g={G.caja} col={luz ? '#7CE86B' : '#F6F1E4'} pos={[0, -0.03, 0.078]} esc={[0.05, 0.1, 0.01]} b={0} />
      <Malla geo={G.caja} col="#FFFFFF" mapa={tx.etiqUsb} pos={[0, -0.18, 0.078]} esc={[0.22, 0.16, 0.008]} aristas={A} />
      <Malla geo={G.aro} col={METAL} pos={[0, -0.56, 0]} esc={[0.085, 0.085, 0.085]} borde={1.4} sombra={0} sombraCol={SOM} sombraOp={1} />
      <Pieza g={G_SOPORTE} col="#C8CEDA" pos={[0, -0.62, 0.02]} esc={[0.8, 1, 0.8]} />
    </>
  );
};

// ---------------------------------------------------------------- dónde y cómo se mueve cada uno
const ALTO_CD = 1.24, ALTO_DQ = 1.1, ALTO_USB = 1.42;
const cae = (t: number, a: number) => ({ y: lerp(1.4, 0, ramp(t, a, 0.45, oc)), s: 0.6 + 0.4 * cl(ramp(t, a, 0.55, oc) * 1.4), on: t >= a });
const meneo = (t: number, i: number) => 0.07 * Math.sin(t * 1.3 + i * 2);

const Escena: React.FC<{ t: number; tx: Tx }> = ({ t, tx }) => {
  // gancho: el CD cae y "le gana": crece; el disquete se encoge un poco
  const gana = win(t, S('ganaba'), S('ano85') + 0.2, 0.3, 0.4);
  // CD
  const cd = cae(t, 0.25);
  const vCD = vuelta(t, S('disco_luz') - 0.1);
  const lento = vuelta(t, S('en_casa') + 0.2, 3.2);
  const no = win(t, S('no_guardar'), S('leerlo'), 0.1, 0.2) * 0.22 * Math.sin((t - S('no_guardar')) * 16);
  // disquete: viaja a 2011 con saltos y al final mira a la cámara
  const dq = cae(t, 0.7);
  const vDQ = vuelta(t, S('cabia_menos') - 0.1);
  const hop = (k: string) => salto(t, S(k) - 0.05, 0.42, 0.3);
  const mastica = win(t, S('masticara'), S('archivo'), 0.05, 0.1) * 0.06 * Math.abs(Math.sin((t - S('masticara')) * 18));
  const mete = win(t, S('metias'), S('masticara') + 0.2, 0.2, 0.3);
  const viaje = ramp(t, S('sony') + 0.1, S('ano2011') - S('sony') + 0.2, (x) => x);
  const saltitos = viaje > 0 && viaje < 1 ? Math.abs(Math.sin(viaje * Math.PI * 4)) * 0.45 : 0;
  const frente = ramp(t, S('boton') - 0.4, 0.8);
  const xDQ = lerp(X_DQ, X_FIN, viaje);
  // llavero: cae con "el llavero", gira con el año, se balancea colgado con "las llaves"
  const usb = cae(t, S('no_saco') + 0.9);
  const vUSB = vuelta(t, S('ano2000'));
  const colgado = win(t, S('llaves') - 0.3, S('raro') + 0.4, 0.3, 0.4) * 0.35 * Math.sin((t - S('llaves')) * 5) * Math.exp(-Math.max(0, t - S('llaves')) * 0.6);
  // torre de disquetes: crece con "trescientos" y se cae con "truco"
  const torre = ramp(t, S('trescientos'), 1.6, (x) => x);
  const derrumbe = ramp(t, S('truco') - 0.2, 0.7, (x) => x * x);
  const nTorre = Math.floor(torre * 40);
  // los cinco del llavero
  const cinco = win(t, S('cinco'), S('tambien') + 0.2, 0.15, 0.3);
  const caja = win(t, S('cajita'), S('llaves') + 0.3, 0.2, 0.3);
  const minis = Math.max(cinco, caja);
  const salen = (i: number) => (t < S('tambien') + 0.2 ? cl((t - S('cinco') - i * 0.12) / 0.25) : cl((t - S('cajita') - i * 0.1) / 0.25));
  return (
    <>
      {cd.on && (
        <group position={[X_CD, ALTO_CD / 2 + 0.03 + cd.y + vCD.y + lento.y * 0.4, 0]} rotation={[-0.1, 0.35 + vCD.r + lento.r + meneo(t, 0) + no, 0]} scale={cd.s * (1 + 0.22 * gana)}>
          <Disco t={t} tx={tx} />
        </group>
      )}
      {dq.on && (
        <group
          position={[xDQ, ALTO_DQ / 2 + 0.03 + dq.y + vDQ.y + hop('tareas') + hop('partidas') + hop('documento') + saltitos - mastica, -0.25 * mete]}
          rotation={[-0.1 + 0.25 * mete, lerp(-0.25 + vDQ.r + meneo(t, 1), 0, frente), 0]}
          scale={dq.s * (1 - 0.12 * gana) * (1 + 0.1 * frente)}
        >
          <DisqueteObj t={t} tx={tx} />
        </group>
      )}
      {usb.on && (
        <group position={[X_USB, ALTO_USB / 2 + 0.03 + usb.y + vUSB.y + Math.abs(colgado) * 0.4, 0]} rotation={[-0.1, 0.3 + vUSB.r + meneo(t, 2), colgado]} scale={usb.s}>
          <Llavero t={t} tx={tx} />
        </group>
      )}
      {nTorre > 0 && derrumbe < 1 &&
        Array.from({ length: nTorre }, (_, i) => {
          const fall = derrumbe * (1 + i * 0.05);
          return (
            <group key={i} position={[1.6 + fall * (i % 2 ? 1 : -1) * i * 0.06, 0.04 + i * 0.075 - fall * i * 0.07, -0.9]} rotation={[-Math.PI / 2, 0, (i * 0.37) % 0.3 + fall * i * 0.1]}>
              <DisqueteChico franja={['#D9573A', '#3E63C9', '#4E9A5C', '#E2B33C'][i % 4]} />
            </group>
          );
        })}
      {minis > 0.01 &&
        [0, 1, 2, 3, 4].map((i) => {
          const p = salen(i) * minis;
          return p > 0.01 && (
            <group key={i} position={[X_USB - 1.3 + i * 0.65, 0.3 * p + salto(t, S('cinco') + i * 0.12, 0.35, 0.2), -1.1]} rotation={[-0.1, 0.4, 0]} scale={0.55 * p}>
              <DisqueteChico franja={['#D9573A', '#3E63C9', '#4E9A5C', '#E2B33C', '#9B5DC4'][i]} />
            </group>
          );
        })}
    </>
  );
};

// ---------------------------------------------------------------- lo plano de encima
const borde = (px: number): React.CSSProperties => ({ WebkitTextStroke: `${px}px #FFFFFF`, paintOrder: 'stroke fill' });

// rótulos: solo las palabras clave; cada palabra entra cuando la voz la dice
const ROT: { k: string; txt: string; rojo?: boolean }[] = [
  { k: 'gancho', txt: 'el cd no mató al disquete' },
  { k: 'quinientos', txt: 'más de quinientos megas' },
  { k: 'trescientos', txt: 'más de trescientos' },
  { k: 'fabrica', txt: 'grabado de fábrica', rojo: true },
  { k: 'leerlo', txt: 'solo leerlo', rojo: true },
  { k: 'se_borraba', txt: 'pero se borraba' },
  { k: 'magnetico', txt: 'plástico magnético' },
  { k: 'masticara', txt: 'como si masticara' },
  { k: 'aguanto', txt: 'por eso aguantó tanto' },
  { k: 'caros', txt: 'caros y lentos', rojo: true },
  { k: 'no_saco', txt: 'no lo sacó el disco' },
  { k: 'llavero', txt: 'lo sacó el llavero' },
  { k: 'dedo', txt: 'del tamaño de tu dedo' },
  { k: 'llaves', txt: 'de las llaves' },
  { k: 'raro', txt: 'no es lo más raro' },
  { k: 'ano2011', txt: 'hasta el 2011' },
  { k: 'sigue', txt: 'sigue siendo un disquete' },
  { k: 'pregunta', txt: '¿llegaste a guardar algo en uno?' },
];
const Rotulo: React.FC<{ t: number }> = ({ t }) => {
  const i = ROT.findIndex((r, j) => t >= S(r.k) - 0.05 && (j === ROT.length - 1 || t < S(ROT[j + 1].k) - 0.1));
  if (i < 0) return null;
  const r = ROT[i];
  const fin = Math.min(i === ROT.length - 1 ? DUR : S(ROT[i + 1].k) - 0.1, E(r.k) + 2.6);
  if (t > fin) return null;
  const sale = 1 - ramp(t, fin - 0.2, 0.2);
  const n = C[r.k].w.length;
  return (
    <div style={{ position: 'absolute', top: 232, left: 70, right: 70, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: 22, fontFamily: TIT.fontFamily, fontSize: 92, lineHeight: 1.06, opacity: sale, ...borde(12) }}>
      {r.txt.split(' ').map((w, j) => {
        const p = ramp(t, W(r.k, Math.min(j, n - 1)), 0.16, oc);
        const tinta = r.rojo ? '#C93A1C' : '#0E1222';
        return (
          <span key={j} style={{ color: p > 0.5 ? tinta : '#9AA0B0', opacity: 0.45 + 0.55 * p, transform: `translateY(${(1 - p) * 10}px)` }}>{w}</span>
        );
      })}
    </div>
  );
};

// la cifra pegada al objeto del que se habla, y el año grande abajo
type Cifra = { a: string; b: string; txt: (t: number) => string; p: V3 };
const CIFRAS: Cifra[] = [
  { a: 'quinientos', b: 'uno_coma', txt: (t) => `${Math.round(500 * ramp(t, S('quinientos'), 1.0, oc))} MB`, p: [X_CD + 0.7, 1.45, 0.3] },
  { a: 'uno_coma', b: 'trescientos', txt: () => '1,44 MB', p: [X_DQ + 0.6, 1.3, 0.3] },
  { a: 'trescientos', b: 'truco', txt: (t) => `${Math.round(300 * ramp(t, S('trescientos'), 1.6, (x) => x))}`, p: [2.7, 2.0, -0.9] },
  { a: 'ocho', b: 'cinco', txt: () => '8 MB', p: [X_USB + 0.5, 1.6, 0.3] },
  { a: 'cinco', b: 'tambien', txt: () => '× 5', p: [X_USB, 1.25, -1.1] },
];
const ANO_EN = (t: number) => (t < S('ano85') ? '' : t < S('cabia_menos') ? '1985' : t < S('en_casa') ? '1987' : t < S('no_saco') ? '' : t < S('raro') ? '2000' : t >= S('ano2011') ? '2011' : '');

const Encima: React.FC<{ t: number }> = ({ t }) => {
  const hy = CAM.aPantalla(t, [CAM.en(t).tg[0], 0, -280])[1];
  const ano = ANO_EN(t);
  return (
    <>
      <div style={{ position: 'absolute', left: 0, right: 0, top: hy - 150, height: 330, background: 'linear-gradient(to bottom, rgba(246,243,236,0) 0%, rgba(246,243,236,0.96) 45%, rgba(246,243,236,0.9) 55%, rgba(246,243,236,0) 100%)' }} />
      {CIFRAS.map((c, i) => {
        const k = win(t, S(c.a), S(c.b) - 0.1, 0.25, 0.25);
        if (k < 0.01) return null;
        const [x, y] = CAM.aPantalla(t, c.p);
        return (
          <div key={i} style={{ position: 'absolute', left: cl(x, 160, 860), top: y, transform: `translate(-50%, -100%) scale(${0.7 + 0.3 * k})`, opacity: k, fontFamily: TIT.fontFamily, fontSize: 64, color: '#0E1222', whiteSpace: 'nowrap', ...borde(10) }}>
            {c.txt(t)}
          </div>
        );
      })}
      {ano && <div style={{ position: 'absolute', left: 64, top: 1720, fontFamily: TIT.fontFamily, fontSize: 132, color: '#0E1222', ...borde(14) }}>{ano}</div>}
      <Rotulo t={t} />
    </>
  );
};

// ---------------------------------------------------------------- el cuadro
export const Disquete: React.FC<{ mudo?: boolean }> = ({ mudo }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  ONDA.value = 0;
  SEMILLA.value = 0;
  TONO.value = 1;
  useEffect(() => () => void (TONO.value = 0), []);
  const [listo, setListo] = useState(false);
  const [espera] = useState(() => delayRender('letras del disquete'));
  useEffect(() => {
    Promise.all([TIT.waitUntilDone(), MONO.waitUntilDone()]).then(() => setListo(true));
  }, []);
  useEffect(() => {
    if (listo) continueRender(espera);
  }, [listo, espera]);
  const piso = usePiso(), regla = useRegla(listo);
  const tx: Tx = { caratula: useCaratula(), etiqueta: useEtiqueta(), etiqUsb: useEtiqUsb() };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(to bottom, #DDE6EE 0%, #EEF1F0 38%, #F6F3EC 60%)' }}>
      {!mudo && <Audio src={staticFile('disquete/mix.wav')} />}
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
            <CAM.Camara t={t} />
            <Malla geo={G.caja} col="#EDD8AF" mapa={piso} rep={[26, 60]} pos={[0, -0.05, 0]} esc={[600, 0.1, 600]} />
            {regla && (
              <mesh geometry={G_REGLA} position={[R_X0 + R_W / 2, 0.012, 0.85]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={-2}>
                <meshBasicMaterial map={regla} transparent depthWrite={false} toneMapped={false} />
              </mesh>
            )}
            <Escena t={t} tx={tx} />
          </ThreeCanvas>
        )}
      </AbsoluteFill>
      <Encima t={t} />
    </AbsoluteFill>
  );
};
