import React from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { MP, V3 } from './malla';
import { Pieza } from './acabado';
import { junta } from './juntas';
import type { Punto } from './juntas';

export { junta };
export type { Punto };

// Piezas que se arman por puntos de unión.
// Una pieza (Def) es su malla, su color y sus puntos con nombre. Un punto es un lugar de la pieza y la dirección
// hacia afuera de esa cara. Unir dos piezas = encimar un punto de cada una, cara contra cara:
//
//   <Parte def={TABLA} nombre="tabla" pos={[0, 1, 0]}>
//     <Unir en={TABLA.puntos.agujero} con={TORNILLO.puntos.asiento} separa={falta} giro={vueltas}>
//       <Parte def={TORNILLO} nombre="tornillo" atraviesa={['pata']} />
//     </Unir>
//   </Parte>
//
// El hijo cuelga del padre (si el padre se mueve, se lo lleva) y no se pone con coordenadas a mano.
// `node revisar.mjs <short>` avisa de las partes que se atraviesan y de las que flotan (lee nombre, apoyo, suelta y atraviesa).
// Ejes del kit: y = arriba. Las medidas son las de la escena (no hay unidad fija).

export type Def = { nombre: string; geo: THREE.BufferGeometry; col: string; puntos: Record<string, Punto> };

type UnirP = { en: Punto; con: Punto; giro?: number; separa?: number; fuera?: V3; children?: React.ReactNode };
/** separa: cuánto le falta para llegar (a lo largo del eje del punto); giro: grados sobre ese eje; fuera: desvío en el marco del padre */
/** fondo del vídeo (pared, portón, mesa): el revisor no le pide ir entero en cuadro ni lo cuenta como objeto.
 *  Solo para lo que de verdad es fondo: lo que va dentro deja de revisarse. */
export const Decorado: React.FC<{ children: React.ReactNode }> = ({ children }) => <group userData={{ decorado: true }}>{children}</group>;

export const Unir: React.FC<UnirP> = ({ en, con, giro, separa, fuera, children }) => {
  const j = junta(en, con, { giro, separa, fuera });
  return <group position={j.pos} quaternion={j.q} userData={{ junta: true }}>{children}</group>;
};

type ParteP = Partial<MP> & {
  def: Def; nombre?: string; children?: React.ReactNode;
  /** se apoya en el piso o es el piso: no cuenta como flotante */
  apoyo?: boolean;
  /** va por el aire a propósito (cae, vuela, levita) */
  suelta?: boolean;
  /** nombres de partes que toca o atraviesa a propósito (el tornillo, la tabla donde entra) */
  atraviesa?: string[];
};
export const Parte: React.FC<ParteP> = ({ def, nombre, apoyo, suelta, atraviesa, pos, rot, esc, children, ...malla }) => (
  <group position={pos} rotation={rot} scale={esc} userData={{ pieza: nombre ?? def.nombre, apoyo, suelta, atraviesa }}>
    <Pieza geo={def.geo} col={def.col} {...malla} />
    {children}
  </group>
);

// ---------------------------------------------------------------- catálogo
const ARR: V3 = [0, 1, 0], ABA: V3 = [0, -1, 0];
/** tabla o bloque centrado; trae `arriba` y `abajo`, y los puntos de más que se le pidan */
export const tabla = (nombre: string, w: number, h: number, d: number, col: string, puntos: Record<string, Punto> = {}): Def => ({
  nombre, col, geo: new THREE.BoxGeometry(w, h, d),
  puntos: { arriba: { pos: [0, h / 2, 0], dir: ARR }, abajo: { pos: [0, -h / 2, 0], dir: ABA }, ...puntos },
});
/** caja del tamaño del objeto mientras llega su modelo (apoyada en el piso: origen en el centro de su base) */
export const provisional = (nombre: string, w: number, h: number, d: number, col = '#C9CCD6'): Def => {
  const geo = new THREE.BoxGeometry(w, h, d);
  geo.translate(0, h / 2, 0);
  return { nombre, col, geo, puntos: { base: { pos: [0, 0, 0], dir: ABA }, arriba: { pos: [0, h, 0], dir: ARR } } };
};
/** tornillo de cabeza hexagonal: origen debajo de la cabeza (`asiento`), la caña hacia −y */
export const tornillo = (largo: number, r = 0.05, cabeza = 0.11, alto = 0.07, col = '#B9BEC8'): Def => {
  const c = new THREE.CylinderGeometry(cabeza, cabeza, alto, 6), k = new THREE.CylinderGeometry(r, r, largo, 12);
  c.translate(0, alto / 2, 0);
  k.translate(0, -largo / 2, 0);
  return { nombre: 'tornillo', col, geo: mergeGeometries([c, k]), puntos: { asiento: { pos: [0, 0, 0], dir: ABA }, cabeza: { pos: [0, alto, 0], dir: ARR }, punta: { pos: [0, -largo, 0], dir: ABA } } };
};
// anillo acostado: de y = 0 a y = grueso, con su hueco
const anillo = (nombre: string, r: number, hueco: number, grueso: number, lados: number, col: string): Def => {
  const s = new THREE.Shape();
  for (let i = 0; i <= lados; i++) {
    const a = (i / lados) * Math.PI * 2;
    s[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a));
  }
  s.holes.push(new THREE.Path().absarc(0, 0, hueco, 0, Math.PI * 2, true));
  const geo = new THREE.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false, curveSegments: 16 });
  geo.rotateX(-Math.PI / 2);
  return { nombre, col, geo, puntos: { abajo: { pos: [0, 0, 0], dir: ABA }, arriba: { pos: [0, grueso, 0], dir: ARR } } };
};
export const rondana = (r = 0.14, hueco = 0.055, grueso = 0.025, col = '#D5D9E0') => anillo('rondana', r, hueco, grueso, 28, col);
export const tuerca = (r = 0.12, hueco = 0.05, grueso = 0.09, col = '#AEB4BF') => anillo('tuerca', r, hueco, grueso, 6, col);
