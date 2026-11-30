import React from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useCurrentFrame } from 'remotion';
import TJ from './tiempos.json';
import { FPS, lerp, ramp, tiempos } from '../kit/base';
import { resorte } from '../kit/fisica';
import { torno, tubo3 } from '../kit/malla';
import type { V3 } from '../kit/malla';
import { hacerCamara } from '../kit/mundo';
import type { Toma } from '../kit/mundo';
import { Decorado, Parte, Unir } from '../kit/piezas';
import type { Def, Punto } from '../kit/piezas';
import { Escenario, Pieza, meneo } from '../kit/acabado';
import type { Tramo } from '../kit/acabado';

// Candado laminado de 40 mm, pieza por pieza (2026-11-15). Piloto mudo de «un objeto con mucho detalle».
// 1 = 1 cm. y = arriba, x = a lo ancho, z = hacia el frente.
// MEDIDAS DE CATÁLOGO (Master Lock n.º 3, ficha del fabricante): cuerpo de 40 mm de ancho; arco de 7 mm de grueso,
// 19 mm de luz de alto y 16 mm de luz de ancho; cilindro de 4 pernos.
// ESTIMADO (la ficha no lo da): alto del cuerpo 33 mm, fondo 22 mm, 20 láminas, y todo lo de dentro (bombín de 12 mm,
// pernos a 3,2 mm uno de otro, remaches). El cierre está simplificado: dos pestillos que la leva deja entrar al girar;
// el de verdad usa palancas con resorte. Antes de usarlo en un short, contrastar el interior con un despiece real.
// Revisión:  node revisar.mjs candadolam --piezas

const T = tiempos(TJ);
const { S, DUR, FRAMES } = T;
export { FPS, FRAMES };

// ---------------------------------------------------------------- medidas
const W = 4, FONDO = 2.2, NL = 20, GL = 0.165, ALTO = NL * GL;
const XA = 1.15, RA = 0.35; // ejes del arco (16 mm de luz + 7 de grueso = 23 entre ejes) y su radio
const LUZ = 1.9, R_ARCO = XA; // luz de alto; el arco de arriba es media vuelta entre los dos ejes
const RB = 0.6, ALTO_B = 1.75; // bombín
const YP = [0.42, 0.74, 1.06, 1.38]; // altura de cada perno
const CORTE = [0.16, 0.08, 0.2, 0.12]; // lo que queda de hoja en el valle donde descansa cada perno (menos = corte más hondo)
const L_PERNO = CORTE.map((e) => RB - e); // con la llave buena, todos acaban justo en el borde del bombín
const L_CONTRA = 0.22, Z_FONDO = -1.0;
const Y_PEST = 2.39, L_PEST = 0.62, X_PEST = 0.72, ENTRA = 0.25;
const SALTA = 1.45; // lo que sube el arco al abrir (la punta corta sale del cuerpo)
const L_LLAVE = 1.6, FUERA = 2.4;
const REM: [number, number][] = [[-1.6, 0.8], [1.6, 0.8], [-1.6, -0.8], [1.6, -0.8]];

// ---------------------------------------------------------------- geometría
// acabado: pocos colores y lejos unos de otros (acero claro, latón vivo, lo oscuro casi negro) sobre piso casi blanco
const ACERO = ['#E2E2E0', '#D0D0CE'], ARCO_C = '#F2F4F7', LATON = '#F4B21C', PERNO_C = '#FFD23A', CONTRA_C = '#59606E', MUELLE = '#2B303C', LLAVE_C = '#F7B81F';
const circ = (x: number, z: number, r: number) => new THREE.Path().absarc(x, -z, r, 0, Math.PI * 2, true);
const rect = (x0: number, x1: number, z0: number, z1: number) => new THREE.Path().setFromPoints([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(x, -z)));
/** una lámina: su contorno visto desde arriba y los huecos que le tocan a su altura */
const lamina = (n: number): Def => {
  const a = W / 2, b = FONDO / 2, r = 0.3, s = new THREE.Shape();
  s.moveTo(-a + r, -b).lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r).lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r).lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  for (const [x, z] of REM) s.holes.push(circ(x, z, 0.14));
  if (n <= 10) s.holes.push(circ(0, 0, RB + 0.06)); // el bombín
  if (n >= 1 && n <= 9) s.holes.push(rect(-0.17, 0.17, Z_FONDO, -0.74)); // el canal de los pernos
  if (n === 11) s.holes.push(circ(0, 0, 0.3)); // el eje de la leva
  if (n >= 12 && n <= 15) {
    // el canal de los pestillos, de un hueco del arco al otro
    const c = new THREE.Path();
    c.absarc(XA, 0, 0.42, -Math.PI / 2, Math.PI / 2, false).absarc(-XA, 0, 0.42, Math.PI / 2, (3 * Math.PI) / 2, false);
    s.holes.push(c);
  } else {
    if (n >= 3) s.holes.push(circ(-XA, 0, RA + 0.06)); // la pata larga del arco baja hasta aquí
    if (n >= 16) s.holes.push(circ(XA, 0, RA + 0.06)); // la corta, solo arriba
  }
  const geo = new THREE.ExtrudeGeometry(s, { depth: GL, bevelEnabled: false, curveSegments: 20 });
  geo.rotateX(-Math.PI / 2);
  const puntos: Record<string, Punto> = { abajo: { pos: [0, 0, 0], dir: [0, -1, 0] }, arriba: { pos: [0, GL, 0], dir: [0, 1, 0] } };
  if (n === 0) for (let i = 1; i < NL; i++) puntos['nivel' + i] = { pos: [0, i * GL, 0], dir: [0, 1, 0] };
  if (n === 0) puntos.boca = { pos: [0, 0, 0], dir: [0, 1, 0] };
  if (n === NL - 1) puntos.talon = { pos: [-XA, GL, 0], dir: [0, 1, 0] };
  return { nombre: 'lamina' + n, col: ACERO[n % 2], geo, puntos };
};
const LAM = Array.from({ length: NL }, (_, n) => lamina(n));
const cilY = (r: number, y0: number, y1: number, seg = 24) => new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(0, (y0 + y1) / 2, 0);
const REMACHE: Def = { nombre: 'remache', col: '#3B414E', puntos: {}, geo: mergeGeometries([cilY(0.12, 0, ALTO, 12), cilY(0.21, -0.05, 0, 12), cilY(0.21, ALTO, ALTO + 0.05, 12)]) };
// el arco: origen en el eje de la pata larga, a la altura de la tapa del cuerpo cuando está cerrado
const Y_ARCO = LUZ - (R_ARCO - RA), MUESCA = Y_PEST - ALTO;
const pata = (abajo: number) => torno([[0.001, abajo], [RA - 0.06, abajo], [RA, abajo + 0.06], [RA, MUESCA - 0.2], [0.22, MUESCA - 0.13], [0.22, MUESCA + 0.13], [RA, MUESCA + 0.2], [RA, Y_ARCO]], 20);
const ARCO: Def = {
  nombre: 'arco', col: ARCO_C, puntos: { talon: { pos: [0, 0, 0], dir: [0, -1, 0] } },
  geo: mergeGeometries([pata(0.9 - ALTO), pata(2.0 - ALTO).translate(2 * XA, 0, 0), new THREE.TorusGeometry(R_ARCO, RA, 14, 28, Math.PI).translate(XA, Y_ARCO, 0)]),
};
const helice = (r: number, vueltas: number, tubo: number) => tubo3(Array.from({ length: vueltas * 10 + 1 }, (_, i): V3 => [r * Math.cos((i / 10) * 2 * Math.PI), i / (vueltas * 10), r * Math.sin((i / 10) * 2 * Math.PI)]), tubo, 6) as THREE.BufferGeometry;
const RESORTE_ARCO: Def = { nombre: 'resorteArco', col: MUELLE, puntos: {}, geo: helice(0.24, 6, 0.04) };
const BOMBIN: Def = {
  nombre: 'bombin', col: LATON, geo: cilY(RB, 0, ALTO_B, 32),
  puntos: { base: { pos: [0, 0, 0], dir: [0, -1, 0] }, boca: { pos: [0, 0, 0], dir: [0, -1, 0] } },
};
const LEVA: Def = { nombre: 'leva', col: '#D5890F', puntos: {}, geo: mergeGeometries([cilY(0.2, ALTO_B, Y_PEST - 0.2, 16), new THREE.BoxGeometry(2 * (X_PEST - L_PEST / 2), 0.44, 0.18).translate(0, Y_PEST, 0)]) };
const PESTILLO: Def = { nombre: 'pestillo', col: '#EA3220', puntos: {}, geo: new THREE.BoxGeometry(L_PEST, 0.3, 0.3) };
// pernos y resortes van acostados hacia el fondo: de z = 0 a z = −1 (se estiran con su largo)
const haciaAtras = (g: THREE.BufferGeometry) => g.rotateX(-Math.PI / 2).translate(0, 0, -0.5);
const PERNO: Def = { nombre: 'perno', col: PERNO_C, puntos: {}, geo: haciaAtras(new THREE.CylinderGeometry(0.12, 0.12, 1, 14)) };
const CONTRA: Def = { nombre: 'contraperno', col: CONTRA_C, puntos: {}, geo: haciaAtras(new THREE.CylinderGeometry(0.12, 0.12, 1, 14)) };
const RESORTE_P: Def = { nombre: 'resortePerno', col: MUELLE, puntos: {}, geo: helice(0.09, 4, 0.022).rotateX(-Math.PI / 2) };
// el filo de la llave: cuánta hoja queda a cada altura. Cada perno descansa en un valle (su corte) y entre dos valles
// hay un pico; en la punta la hoja se retira del todo para poder entrar.
const PICO = 0.05;
const FILO: [number, number][] = [[0, 0.2], [YP[0] - 0.16, 0.2], ...YP.flatMap((y, i): [number, number][] => [[y, CORTE[i]], i < 3 ? [(y + YP[i + 1]) / 2, Math.max(CORTE[i], CORTE[i + 1]) + PICO] : [y + 0.1, CORTE[i] + PICO]]), [L_LLAVE, -0.25]];
const filo = (y: number) => {
  for (let i = 1; i < FILO.length; i++) if (y <= FILO[i][0]) return lerp(FILO[i - 1][1], FILO[i][1], (y - FILO[i - 1][0]) / (FILO[i][0] - FILO[i - 1][0]));
  return -1;
};
const LLAVE: Def = (() => {
  const hoja = new THREE.Shape([new THREE.Vector2(0.3, 0), ...FILO.map(([y, e]) => new THREE.Vector2(-e, y)), new THREE.Vector2(0.3, L_LLAVE)]);
  const cabeza = new THREE.Shape().absarc(0.02, -1.0, 0.85, 0, Math.PI * 2, false);
  cabeza.holes.push(new THREE.Path().absarc(0.02, -1.4, 0.17, 0, Math.PI * 2, true));
  const cuello = new THREE.Shape([[-0.28, -0.3], [0.32, -0.3], [0.32, 0], [-0.28, 0]].map(([z, y]) => new THREE.Vector2(z, y)));
  const de = (s: THREE.Shape) => new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.05).rotateY(-Math.PI / 2);
  return { nombre: 'llave', col: LLAVE_C, geo: mergeGeometries([de(hoja), de(cuello), de(cabeza)]), puntos: { hombro: { pos: [0, 0, 0], dir: [0, 1, 0] } } };
})();

// la cuenta del cierre, comprobada al cargar (falla aquí antes que verse mal en un render)
YP.forEach((y, i) => {
  const mal = (m: string) => { throw new Error(`candado, perno ${i}: ${m}`); };
  if (Math.abs(CORTE[i] + L_PERNO[i] - RB) > 1e-9) mal('con la llave no acaba en el borde del bombín');
  if (!(L_PERNO[i] < RB && L_PERNO[i] + L_CONTRA > RB)) mal('sin llave, su contraperno no cruza el borde: no cerraría');
  if (Math.abs(filo(y) - CORTE[i]) > 1e-9) mal('no descansa en su corte');
  if (!(filo(y - 0.08) > CORTE[i] && filo(y + 0.08) > CORTE[i])) mal('su corte no es un valle');
  for (let u = y; u <= L_LLAVE; u += 0.01) if (-Math.max(0, filo(u)) - L_PERNO[i] - L_CONTRA - Z_FONDO < 0) mal('al pasar la llave aplasta su resorte contra el fondo');
});

// ---------------------------------------------------------------- tiempos del armado (todo cae a su sitio con resorte)
const A = S('arma');
const T_LAM = (n: number) => (n <= 10 ? A + 0.5 + 0.09 * n : n <= 15 ? A + 2.8 + 0.09 * (n - 11) : A + 3.75 + 0.09 * (n - 16));
const T_BOMBIN = A + 1.7, T_PERNO = (i: number) => A + 2.05 + 0.13 * i, T_RES_ARCO = A + 2.5, T_LEVA = A + 3.0, T_PEST = A + 3.4, T_ARCO = A + 4.3;
const llega = (t: number, a: number, alto = 3, d = 0.45) => alto * (1 - resorte(t, a, d));

const TRAMOS: Tramo[] = [{ tipo: 'claro', x0: -110, x1: 110 }];

// ---------------------------------------------------------------- su sitio: el portón de madera que cierra, con su aldaba y la cadena en el piso
// (decorado: no entra en el revisor de piezas; todo quieto y detrás, para que mande el candado)
const Z_PORTON = -17, TABLON = 5.2;
const G_TABLON = new THREE.BoxGeometry(TABLON - 0.25, 90, 0.8).translate(0, 45, 0);
const G_TRAVES = new THREE.BoxGeometry(182, 2.4, 0.7).translate(0, 0, 0);
const G_PLACA = new THREE.BoxGeometry(3.6, 1.7, 0.18);
const G_ARGOLLA = new THREE.TorusGeometry(0.55, 0.14, 10, 20, Math.PI).rotateZ(-Math.PI / 2).rotateY(-Math.PI / 2);
const G_ESLABON = new THREE.TorusGeometry(0.42, 0.11, 8, 18).scale(1.45, 1, 1);
const MADERA = ['#E2C39A', '#D9B88C', '#E8CCA6']; // clara y apagada: el color fuerte es del candado
// la cadena: tirada al pie del portón, lejos del candado (detrás de él tapaba la llave en la toma de lado); un eslabón acostado y otro de canto
const CADENA = Array.from({ length: 24 }, (_, i) => {
  const u = i / 23, x = -7 + 15 * u, z = Z_PORTON + 1.6 + 3.2 * u + 1.0 * Math.sin(u * 7 + 1);
  const x1 = -7 + 15 * (u + 0.01), z1 = Z_PORTON + 1.6 + 3.2 * (u + 0.01) + 1.0 * Math.sin((u + 0.01) * 7 + 1);
  return { x, z, rumbo: -Math.atan2(z1 - z, x1 - x), canto: i % 2 === 1 };
});
const Porton: React.FC = () => (
  <Decorado>
    {Array.from({ length: 35 }, (_, i) => (
      <Pieza key={i} geo={G_TABLON} col={MADERA[(i * 7) % 3]} pos={[(i - 17) * TABLON, 0.3, Z_PORTON]} borde={3} aristas={1.2} />
    ))}
    {[9, 40].map((y) => <Pieza key={y} geo={G_TRAVES} col="#C39A66" pos={[0, y, Z_PORTON + 0.75]} borde={3} aristas={1.2} />)}
    <Pieza geo={G_PLACA} col="#C9CDD3" pos={[-7, 9, Z_PORTON + 1.2]} borde={2.6} aristas={1.1} />
    <Pieza geo={G_ARGOLLA} col="#C9CDD3" pos={[-7, 9, Z_PORTON + 1.25]} borde={2.6} aristas={1} />
    {CADENA.map((e, i) => (
      <group key={i} position={[e.x, e.canto ? 0.42 : 0.12, e.z]} rotation={[0, e.rumbo, 0]}>
        <Pieza geo={G_ESLABON} col="#8D949F" rot={[e.canto ? 0 : Math.PI / 2, 0, 0]} borde={2.4} aristas={0} />
      </group>
    ))}
  </Decorado>
);
const SUBE = 4.2;
const T_ARMA: Toma = [0, 2.3, 0, 23, 32, 24];
const T_ALTO: Toma = [0, SUBE + 2.6, 0, 25, 28, 16];
const T_DENTRO: Toma = [0.2, SUBE + 1.2, -0.2, 12, 72, 24];
const T_LLAVE: Toma = [0.2, SUBE + 0.3, -0.2, 16, 72, 24];
const T_ABRE: Toma = [0, SUBE + 3.0, 0, 24, 30, 16];
const CAM = hacerCamara(T_ARMA, [[S('vuelta') - 0.3, 1.2, T_ALTO], [S('dentro') - 0.1, 1.0, T_DENTRO], [S('llave') - 0.2, 0.8, T_LLAVE], [S('gira') - 0.5, 0.7, T_DENTRO], [S('abre') - 0.1, 1.1, T_ABRE]], DUR + 6, 0, true);

export const CandadoLam: React.FC<{ mudo?: boolean }> = () => {
  const t = useCurrentFrame() / FPS;
  const arriba = resorte(t, S('vuelta'), 0.9);
  const cristal = ramp(t, S('dentro'), 0.5) * (1 - ramp(t, S('abre') + 0.5, 0.6));
  // para ver dentro, las láminas de en medio se desvanecen del todo (veinte vidrios encimados no dejan ver nada);
  // la de abajo y la de arriba se quedan de vidrio para que se siga viendo dónde acaba el cuerpo
  // tinta con jerarquía: gruesa en la silueta de lo grande (arco, llave), fina entre láminas y en lo menudo
  const fantasma = cristal > 0.25 ? { op: Math.max(0, 1 - cristal * 1.6), borde: 0, aristas: 0 } : { op: 1, borde: 3.6, aristas: 1.1 };
  const opLam = lerp(1, 0.1, cristal);
  const mete = FUERA * (1 - ramp(t, S('llave'), 1.4));
  const hayLlave = t >= S('llave') - 0.05;
  const giro = resorte(t, S('gira'), 0.5);
  const salta = resorte(t, S('abre'), 0.3);
  const abre = resorte(t, S('abre') + 0.35, 0.7);
  // dónde queda la punta de cada perno: en reposo tapa el paso de la llave; con la llave, sigue su filo
  const punta = YP.map((y) => (hayLlave && y + mete <= L_LLAVE ? Math.min(0, -filo(y + mete)) : 0));
  const m = { borde: 3.4, aristas: 1.3 };
  return (
    <Escenario t={t} slug="candadolam" mudo cam={CAM} tramos={TRAMOS} tono={1.15} luzCamara tintaCol="#0A0A0E" sinBruma>
      {() => (
        <>
        <Porton />
        <group position={[0, SUBE * arriba, 0]} rotation={[0, resorte(t, S('vuelta') + 0.1, 1.3) * Math.PI * 2 + meneo(t) * 0.5, 0]}>
          <Parte def={LAM[0]} suelta={arriba > 0.01} vidrio doble op={opLam}>
            {LAM.slice(1).map((d, i) => {
              const n = i + 1;
              return t >= T_LAM(n) && (
                <Unir key={n} en={LAM[0].puntos['nivel' + n]} con={d.puntos.abajo} separa={llega(t, T_LAM(n))}>
                  <Parte def={d} {...(n === NL - 1 ? { vidrio: true, doble: true, op: opLam } : fantasma)}>
                    {n === NL - 1 && t >= T_ARCO && (
                      <Unir en={d.puntos.talon} con={ARCO.puntos.talon} separa={llega(t, T_ARCO, 3.5, 0.5) + SALTA * salta} giro={-38 * abre}>
                        <Parte def={ARCO} atraviesa={['*']} borde={7.5} aristas={1.4} />
                      </Unir>
                    )}
                  </Parte>
                </Unir>
              );
            })}
            {REM.map(([x, z], i) => {
              const a = A + 0.1 * i;
              return t >= a && <Parte key={'r' + i} def={REMACHE} nombre={'remache' + i} pos={[x, llega(t, a, 2.5), z]} atraviesa={['*']} {...m} {...(cristal > 0.25 ? { op: Math.max(0, 1 - cristal * 1.6), borde: 0, aristas: 0 } : {})} />;
            })}
            {t >= T_BOMBIN && (
              <Unir en={LAM[0].puntos.boca} con={BOMBIN.puntos.base} separa={llega(t, T_BOMBIN, 3.5)} giro={90 * giro}>
                <Parte def={BOMBIN} atraviesa={['*']} vidrio doble op={lerp(1, 0.2, cristal)} {...m}>
                  {YP.map((y, i) => t >= T_PERNO(i) && <Parte key={i} def={PERNO} nombre={'perno' + i} pos={[0, y + llega(t, T_PERNO(i)), punta[i]]} esc={[1, 1, L_PERNO[i]]} atraviesa={['*']} {...m} />)}
                  {t >= T_LEVA && <Parte def={LEVA} pos={[0, llega(t, T_LEVA), 0]} atraviesa={['*']} {...m} />}
                  {hayLlave && (
                    <Unir en={BOMBIN.puntos.boca} con={LLAVE.puntos.hombro} separa={mete}>
                      <Parte def={LLAVE} atraviesa={['*']} borde={6.5} aristas={1.4} />
                    </Unir>
                  )}
                </Parte>
              </Unir>
            )}
            {YP.map((y, i) => {
              if (t < T_PERNO(i)) return null;
              const z = punta[i] - L_PERNO[i], cae = llega(t, T_PERNO(i));
              return (
                <React.Fragment key={'c' + i}>
                  <Parte def={CONTRA} nombre={'contraperno' + i} pos={[0, y + cae, z]} esc={[1, 1, L_CONTRA]} atraviesa={['*']} {...m} />
                  <Parte def={RESORTE_P} nombre={'resortePerno' + i} pos={[0, y + cae, z - L_CONTRA]} esc={[1, 1, z - L_CONTRA - Z_FONDO]} atraviesa={['*']} borde={0} aristas={1.1} />
                </React.Fragment>
              );
            })}
            {t >= T_RES_ARCO && <Parte def={RESORTE_ARCO} pos={[-XA, 0.5 + llega(t, T_RES_ARCO), 0]} esc={[1, 0.4 + SALTA * salta, 1]} atraviesa={['*']} borde={0} aristas={1.3} />}
            {t >= T_PEST && [-1, 1].map((s) => <Parte key={'p' + s} def={PESTILLO} nombre={'pestillo' + (s < 0 ? 'Izq' : 'Der')} pos={[s * (X_PEST - ENTRA * giro), Y_PEST + llega(t, T_PEST), 0]} atraviesa={['*']} {...m} />)}
          </Parte>
        </group>
        </>
      )}
    </Escenario>
  );
};
