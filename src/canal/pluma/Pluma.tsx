import React from 'react';
import * as THREE from 'three';
import { useCurrentFrame } from 'remotion';
import TJ from './tiempos.json';
import { FPS, lerp, oc, ramp, rojo, tiempos, win } from '../kit/base';
import { G, Malla, TINTA, torno } from '../kit/malla';
import type { V3 } from '../kit/malla';
import { hacerCamara } from '../kit/mundo';
import type { Toma } from '../kit/mundo';
import { Ano, Cifras, Escenario, LIMA, Pieza, Rotulos, cae, falla, meneo, vuelta } from '../kit/acabado';
import type { Cifra, Rot, Tramo } from '../kit/acabado';

// "El agujerito de la tapa de tu pluma" (2026-11-14). Fórmula A: construir el objeto desde lo más tonto,
// un fallo y un arreglo cada vez, y el detalle del título al final con un consejo.
// La pluma va de pie con la punta abajo (llena mejor el vertical); su origen es la bolita, así se inclina para escribir.

const T = tiempos(TJ);
const { S, DUR, FRAMES } = T;
export { FPS, FRAMES };

const Y0 = 0.62, L = 4.35, X_PAPEL = 4.6, X_GAR = -6.6;
// un solo piso de madera: las juntas cerca de la cámara se veían como una franja en diagonal; el cuaderno va encima como hoja
const TRAMOS: Tramo[] = [{ tipo: 'madera', x0: -60, x1: 60 }];

// ---------------------------------------------------------------- cámara
const T_PEN: Toma = [0, 2.5, 0, 11, 16, 10];
const T_PUNTA: Toma = [0, 0.75, 0, 4.4, 22, 12];
const T_PAPEL: Toma = [X_PAPEL + 0.75, 0.7, 0, 7.2, 8, 17];
const T_HOYO: Toma = [0, 3.15, 0, 4.6, 14, 10];
const T_RUEDA: Toma = [0.4, 1.2, -2.2, 13, 28, 14];
const T_GAR: Toma = [X_GAR, 1.9, 0, 8.4, 12, 9];
const T_GCAP: Toma = [X_GAR, 2.3, 0, 4.4, 12, 13];
const T_CAPS: Toma = [X_GAR + 0.2, 1.1, 0, 13.5, 0, 22];
const CAM = hacerCamara(
  T_PEN,
  [
    [S('bolita') - 0.3, 1.0, T_PUNTA],
    [S('escribes') - 0.2, 1.2, T_PAPEL],
    [S('aguada') - 0.6, 1.2, T_PUNTA],
    [S('atora') - 0.4, 1.0, T_PEN],
    [S('hoyito') - 0.3, 1.0, T_HOYO],
    [S('destapada') - 0.4, 1.0, T_PEN],
    [S('rueda') - 0.3, 0.9, T_RUEDA],
    [S('seis') - 0.3, 0.9, T_PEN],
    [S('muerde') + 0.1, 1.4, T_GAR],
    [S('agujerito') - 0.4, 1.0, T_GCAP],
    [S('ano93') - 0.3, 1.0, T_GAR],
    [S('un_hoyo') - 0.5, 1.1, T_CAPS],
    [S('permiso') - 0.4, 1.4, T_PEN],
    [S('cuerpo') - 0.3, 1.0, T_HOYO],
  ],
  DUR + 6,
  0,
);

// ---------------------------------------------------------------- geometría (origen en la bolita, eje hacia arriba)
const cil = (r: number, y0: number, y1: number, seg = 32, abierto = true) => {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, seg, 1, abierto);
  g.translate(0, (y0 + y1) / 2, 0);
  return g;
};
const G_REDONDO = cil(0.2, 0.38, L);
const G_HEX = cil(0.215, 0.38, L, 6);
const G_CONO = torno([[0.03, 0.02], [0.12, 0.34], [0.2, 0.38]], 32);
const G_TINTA = cil(0.07, 0, 1, 16, false);
const G_BOLA = new THREE.SphereGeometry(0.06, 20, 14);
const G_TAPON = cil(0.17, L - 0.05, L + 0.16, 32, false);
const G_CAP = torno([[0.001, -0.17], [0.21, -0.17], [0.27, -0.1], [0.27, 1.45], [0.245, 1.45]], 40);
const G_CAP_GORDA = torno([[0.001, -0.17], [0.4, -0.17], [0.46, -0.1], [0.46, 1.45], [0.43, 1.45]], 40);
const G_CLIP = new THREE.BoxGeometry(0.09, 1.25, 0.05);
const G_HOYO = new THREE.CircleGeometry(0.045, 20);
const G_GARGANTA = torno([[0.5, 0], [0.46, 1.2], [0.4, 2.0], [0.46, 2.8], [0.52, 3.8]], 48);

const CUERPO = '#F3F1EA', CAPC = '#D9573A', LATON = '#C9A24A', NEGRA = '#1A1E2C';

// ---------------------------------------------------------------- la pluma
type Pose = { x: number; y: number; rz: number; tumba: number; rueda: number; s: number; ry: number };
const pose = (t: number): Pose => {
  const ida = ramp(t, S('escribes') - 0.3, 0.9) - ramp(t, S('aguada') - 0.6, 0.9);
  const escribe = win(t, S('escribes') + 0.5, S('n_punta') - 0.1, 0.35, 0.35);
  const avance = ramp(t, S('abajo') - 0.2, S('n_punta') - S('abajo'), (u) => u);
  const tumba = ramp(t, S('rueda'), 0.45, oc) * (1 - ramp(t, S('seis') - 0.2, 0.01));
  const rueda = Math.max(0, t - S('rueda') - 0.4) * 2.6 * (t < S('seis') ? 1 : 0);
  const fuera = ramp(t, S('se_cae') + 0.2, 0.4) * (t < S('seis') - 0.2 ? 1 : 0);
  const regresa = cae(t, S('seis') - 0.2);
  const vs = [vuelta(t, S('n_punta') - 0.1), vuelta(t, S('n_resp') - 0.1), vuelta(t, S('n_clip') - 0.1), vuelta(t, S('n_agujero') + 2.0)];
  return {
    x: lerp(0, X_PAPEL, ida) + 1.5 * avance * (t < S('aguada') ? 1 : 0),
    y: lerp(Y0 + 0.04 * Math.sin(t * 1.7), 0.06, escribe) + vs.reduce((a, v) => a + v.y, 0) + (t >= S('seis') - 0.2 ? regresa.y : 0) + lerp(0, 0.2 - Y0, tumba),
    rz: 0.42 * escribe,
    tumba,
    rueda,
    s: (1 - fuera) * (t >= S('seis') - 0.2 ? regresa.s : 1),
    ry: meneo(t) + vs.reduce((a, v) => a + v.r, 0),
  };
};

const Pluma: React.FC<{ t: number; conTapa: number }> = ({ t, conTapa }) => {
  const hex = t >= S('seis') - 0.2;
  const transp = ramp(t, S('transparente'), 0.4);
  const k = (a: string, b: string) => win(t, S(a), S(b), 0.15, 0.3);
  const mal = Math.max(k('escurre', 'bolita'), k('aguada', 'espesa'), k('atora', 'hoyito'), k('seca', 'tapa'), k('rueda', 'seis'));
  const llena = ramp(t, S('tinta0'), 1.0, oc);
  const espesa = ramp(t, S('espesa'), 0.4);
  const baja = 0.12 * ramp(t, S('empuja'), 1.0) + 0.1 * ramp(t, S('no_baja'), 1.0);
  const atorada = k('atora', 'hoyito') * 0.03 * Math.sin(t * 38);
  const punta = cae(t, S('bolita'), 0.6);
  const giraBola = t * (ramp(t, S('escribes'), 0.3) - ramp(t, S('n_punta'), 0.3) + ramp(t, S('baja_gira'), 0.3) * (t < S('atora') ? 1 : 0)) * 14;
  const seca = k('seca', 'tapa');
  const hoyo = ramp(t, S('hoyito'), 0.3, oc);
  const marcaHoyo = win(t, S('hoyito'), S('n_resp') + 1.2, 0.2, 0.4) + win(t, S('cuerpo'), S('no_baja') + 1.5, 0.2, 0.4);
  const tapon = cae(t, S('tapa'), 0.8);
  const cuerpo = falla(CUERPO, mal);
  return (
    <>
      {/* el popote, luego el cuerpo de seis lados y transparente */}
      <Pieza geo={hex ? G_HEX : G_REDONDO} col={cuerpo} vidrio op={lerp(0.62, 0.32, transp)} doble />
      {/* la tinta: aguada al principio, espesa como miel después */}
      {llena > 0.01 && (
        <group position={[atorada, 0.42 + baja * 3.4, 0]} scale={[1 + 0.25 * espesa, (L - 0.62) * llena * (1 - baja), 1 + 0.25 * espesa]}>
          <Malla geo={G_TINTA} col={lerp(0, 1, espesa) > 0.5 ? NEGRA : '#3A4366'} op={lerp(0.75, 1, espesa)} borde={0} aristas={1.2} />
        </group>
      )}
      {/* la punta de latón con su bolita que gira (la raya deja ver el giro) */}
      {punta.on && (
        <group position={[0, punta.y, 0]} scale={punta.s}>
          <Pieza geo={G_CONO} col={falla(LATON, mal)} />
          <group rotation={[0, 0, -giraBola]}>
            <Malla geo={G_BOLA} col={seca > 0.5 ? '#9FA4AE' : '#D8DCE2'} borde={1.6} aristas={1.0} />
            <Malla geo={G.aro} col={TINTA} rot={[Math.PI / 2, 0, 0]} esc={[0.061, 0.061, 0.2]} borde={0} aristas={0} />
          </group>
        </group>
      )}
      {/* el respiradero */}
      {hoyo > 0.01 && (
        <group position={[0, 2.6, 0.214]} scale={hoyo}>
          <Malla geo={G_HOYO} col={TINTA} />
          {marcaHoyo > 0.01 && <Malla geo={G.aro} col={LIMA} esc={[0.11 * (1 + 0.15 * Math.sin(t * 8)), 0.11 * (1 + 0.15 * Math.sin(t * 8)), 0.4]} borde={1.4} op={marcaHoyo} />}
        </group>
      )}
      {tapon.on && <Pieza geo={G_TAPON} col={CAPC} pos={[0, tapon.y, 0]} />}
      {conTapa > 0.01 && <Tapa t={t} pos={[0, lerp(-1.6, 0, conTapa), 0]} />}
    </>
  );
};

const Tapa: React.FC<{ t: number; pos?: V3; rot?: V3; esc?: number; gorda?: boolean; hoyos?: number }> = ({ t, pos, rot, esc = 1, gorda, hoyos }) => {
  const clip = t >= S('pestana') ? ramp(t, S('pestana'), 0.35, oc) : 0;
  const n = hoyos ?? (t >= S('agujerito') ? 1 : 0);
  const hoyoAp = hoyos !== undefined ? 1 : ramp(t, S('agujerito'), 0.35, oc);
  const pierde = win(t, S('sale'), S('pestana'), 0.15, 0.3);
  return (
    <group position={pos} rotation={rot} scale={esc}>
      <Pieza geo={gorda ? G_CAP_GORDA : G_CAP} col={falla(CAPC, pierde)} />
      {!gorda && clip > 0.01 && <Pieza geo={G_CLIP} col={falla(CAPC, pierde)} pos={[0, 0.55, 0.3 * clip]} esc={[1, clip, 1]} />}
      {Array.from({ length: n }, (_, i) => {
        const a = (i / Math.max(1, n)) * Math.PI * 2, rr = n > 1 ? 0.11 : 0;
        return <Malla key={i} geo={G_HOYO} col={TINTA} pos={[rr * Math.cos(a), -0.175, rr * Math.sin(a)]} rot={[Math.PI / 2, 0, 0]} esc={hoyoAp} />;
      })}
    </group>
  );
};

// gotas de tinta que escurren por la punta y la mancha que dejan en el piso
const Gotas: React.FC<{ t: number; a: number; b: number; x: number }> = ({ t, a, b, x }) => {
  if (t < a || t > b + 0.6) return null;
  const fin = 1 - ramp(t, b, 0.5);
  return (
    <>
      {[0, 1, 2, 3].map((i) => {
        const u = (t - a - i * 0.45) / 0.55;
        if (u < 0) return null;
        const yy = u < 1 ? lerp(Y0 - 0.05, 0.03, u * u) : 0.01;
        return u < 1 ? (
          <Malla key={i} geo={G.esfera} col="#3A4366" pos={[x + 0.03 * i, yy, 0.05 * i]} esc={[0.06, 0.085, 0.06]} borde={1.2} op={fin} />
        ) : (
          <Malla key={i} geo={G.disco} col="#3A4366" pos={[x + 0.03 * i + 0.04 * i, 0.012, 0.06 * i]} rot={[-Math.PI / 2, 0, 0]} esc={0.12 + 0.03 * i} op={fin * 0.9} />
        );
      })}
    </>
  );
};

// aire que entra por un hoyo (puntitos blancos que viajan)
const Aire: React.FC<{ t: number; a: number; b: number; de: V3; a_: V3; n?: number }> = ({ t, a, b, de, a_, n = 6 }) => {
  const k = win(t, a, b, 0.2, 0.3);
  if (k < 0.01) return null;
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const u = ((t - a) * 1.1 + i / n) % 1;
        const p = de.map((v, j) => lerp(v, a_[j], u)) as V3;
        return <Malla key={i} geo={G.esfera} col="#FFFFFF" pos={p} esc={0.05 * k} borde={1.2} />;
      })}
    </>
  );
};

// la garganta: tubo rosa donde se atora la tapa; el aire sube y la tapa lo corta hasta que tiene su hoyito
const Garganta: React.FC<{ t: number }> = ({ t }) => {
  const k = ramp(t, S('muerde') + 0.4, 0.5, oc) * (1 - ramp(t, S('un_hoyo') - 0.4, 0.4));
  if (k < 0.01) return null;
  const roja = win(t, S('paso'), S('deja_pasar') + 0.3, 0.3, 0.4);
  const tapada = t >= S('garganta') && t < S('deja_pasar');
  const pasa = t >= S('deja_pasar');
  const yTapa = 2.0;
  return (
    <group position={[X_GAR, 0, 0]} scale={[k, 1, k]}>
      <Pieza geo={G_GARGANTA} col={rojo('#EFB2A6', roja * 0.8)} vidrio op={0.42} doble />
      {Array.from({ length: 16 }, (_, i) => {
        let y = (t * 1.5 + (i / 16) * 3.8) % 3.8;
        let r = 0.2;
        if (tapada && y > yTapa - 0.35) y = yTapa - 0.35 - (i % 4) * 0.12;
        if (pasa && Math.abs(y - yTapa) < 0.5) r = 0.01;
        if (t < S('garganta')) r = 0.2;
        return <Malla key={i} geo={G.esfera} col="#FFFFFF" pos={[r * Math.sin(i * 2.1), y, r * Math.cos(i * 1.7)]} esc={0.05} borde={1.2} />;
      })}
    </group>
  );
};

// ---------------------------------------------------------------- escena
const Escena: React.FC<{ t: number }> = ({ t }) => {
  const p = pose(t);
  // la tapa: llega con "tapa"; se sale y se pierde; vuelve con clip; la muerden y se va a la garganta; vuelve al final
  const conTapa = t < S('tapa') ? 0 : t < S('sale') ? ramp(t, S('tapa'), 0.5, oc) : t < S('pestana') ? 1 - ramp(t, S('sale'), 0.25) : t < S('muerde') ? ramp(t, S('pestana') - 0.2, 0.5, oc) : t < S('permiso') ? 0 : ramp(t, S('permiso'), 0.5, oc);
  // tapa perdida: sale volando de lado
  const pierde = t >= S('sale') && t < S('pestana') ? ramp(t, S('sale'), 1.0, oc) : -1;
  // tapa mordida: viaja a la garganta, se voltea (hoyo arriba) y se atora
  const viaje = ramp(t, S('muerde') + 0.1, 1.3);
  const enGar = t >= S('muerde') && t < S('un_hoyo') - 0.2;
  const tapaGar: V3 = [lerp(0, X_GAR, viaje), lerp(Y0 + 0.4, 2.0, viaje) + Math.sin(Math.PI * viaje) * 1.6, 0];
  const linea = t >= S('abajo') - 0.2 && t < S('aguada') ? Math.max(0, p.x - X_PAPEL) : 0;
  return (
    <>
      <group position={[p.x, p.y, -p.rueda]} rotation={[-p.rueda / 0.2, 0, 0]} scale={p.s}>
        <group rotation={[0, p.ry, p.rz - (Math.PI / 2) * p.tumba]}>
          <Pluma t={t} conTapa={conTapa} />
        </group>
      </group>
      {pierde >= 0 && <Tapa t={t} pos={[lerp(0, 3.5, pierde), Y0 + Math.sin(Math.PI * pierde) * 1.4, lerp(0, -3, pierde)]} rot={[pierde * 5, 0, pierde * 3]} esc={1 - pierde * 0.6} />}
      {enGar && <Tapa t={t} pos={tapaGar} rot={[Math.PI * viaje, 0, 0]} esc={lerp(1, 1.45, viaje)} />}
      <Garganta t={t} />
      {/* la hoja de cuaderno donde escribe */}
      <Malla geo={G.caja} col="#FBFAF4" pos={[X_PAPEL + 0.9, 0.002, 0.2]} esc={[3.2, 0.004, 2.4]} borde={1.2} />
      {[-0.7, -0.35, 0, 0.35, 0.7, 1.05].map((z, i) => <Malla key={i} geo={G.caja} col="#7FA3DD" pos={[X_PAPEL + 0.9, 0.0045, z]} esc={[3.2, 0.001, 0.012]} borde={0} aristas={0} />)}
      <Malla geo={G.caja} col="#D9573A" pos={[X_PAPEL - 0.4, 0.0045, 0.2]} esc={[0.012, 0.001, 2.4]} borde={0} aristas={0} />
      {linea > 0.01 && <Malla geo={G.caja} col={TINTA} pos={[X_PAPEL + linea / 2, 0.008, 0.02]} esc={[linea, 0.004, 0.045]} />}
      <Gotas t={t} a={S('escurre') + 0.2} b={S('bolita')} x={0} />
      <Gotas t={t} a={S('alrededor') - 0.2} b={S('espesa') + 0.4} x={0.04} />
      <Aire t={t} a={S('aire') - 0.1} b={S('n_resp') + 0.4} de={[0.15, Y0 + 3.1, 1.6]} a_={[0, Y0 + 2.6, 0.2]} />
      {/* las tres tapas: un hoyo, varios, ninguno (la gorda no cabe en una garganta) */}
      {[
        { k: 'un_hoyo', x: -1.15, h: 1, gorda: false },
        { k: 'varios', x: 0, h: 3, gorda: false },
        { k: 'ninguno', x: 1.25, h: 0, gorda: true },
      ].map((c, i) => {
        const a = cae(t, S(c.k), 1.0);
        const v = vuelta(t, S(c.k) + 0.3, 1.0);
        const fuera = ramp(t, S('permiso') - 0.5, 0.4);
        if (!a.on || fuera >= 1) return null;
        return <Tapa key={i} t={t} hoyos={c.h} gorda={c.gorda} pos={[X_GAR + c.x, 1.45 * 1.5 + a.y + v.y, 0]} rot={[Math.PI, v.r + 0.3, 0]} esc={1.5 * a.s * (1 - fuera)} />;
      })}
    </>
  );
};

// ---------------------------------------------------------------- lo plano
const ROT: Rot[] = [
  { k: 'tinta0', txt: 'le metes tinta' },
  { k: 'ya_tienes', txt: 'ya tienes una pluma' },
  { k: 'escurre', txt: 'la tinta escurre', rojo: true },
  { k: 'bolita', txt: 'una bolita de metal' },
  { k: 'n_punta', txt: 'la punta de bola', lima: true },
  { k: 'aguada', txt: 'la tinta aguada', rojo: true },
  { k: 'espesa', txt: 'tinta espesa' },
  { k: 'miel', txt: 'como miel' },
  { k: 'atora', txt: 'se atora', rojo: true },
  { k: 'vacio', txt: 'un vacío', rojo: true },
  { k: 'n_resp', txt: 'el respiradero', lima: true },
  { k: 'seca', txt: 'la punta se seca', rojo: true },
  { k: 'tapa', txt: 'una tapa' },
  { k: 'rueda', txt: 'se te rueda', rojo: true },
  { k: 'seis', txt: 'seis lados' },
  { k: 'transparente', txt: 'transparente' },
  { k: 'pierde', txt: 'y se pierde', rojo: true },
  { k: 'n_clip', txt: 'el clip', lima: true },
  { k: 'traga', txt: 'se la traga', rojo: true },
  { k: 'paso', txt: 'el paso del aire', rojo: true },
  { k: 'agujerito', txt: 'el agujerito' },
  { k: 'deja_pasar', txt: 'deja pasar aire' },
  { k: 'norma', txt: 'una norma' },
  { k: 'n_agujero', txt: 'el agujero de seguridad', lima: true },
  { k: 'un_hoyo', txt: 'un hoyo' },
  { k: 'varios', txt: 'varios' },
  { k: 'ninguno', txt: 'ninguno' },
  { k: 'permiso', txt: 'no es permiso para morderla' },
  { k: 'no_baja', txt: 'la tinta no baja' },
];
const CIFRAS: Cifra[] = [
  { a: 'alfiler', b: 'escribes', txt: () => '1 mm', p: [0.5, 0.35, 0.2] },
  { a: 'ninguno', b: 'permiso', txt: () => 'no cabe', p: [X_GAR + 1.25, 3.0, 0] },
];
const anoEn = (t: number): [string, number] =>
  t >= S('ano38') - 0.1 && t < S('aguada') - 0.3 ? ['1938', ramp(t, S('ano38') - 0.1, 0.3, oc)] : t >= S('ano93') - 0.1 && t < S('n_agujero') + 1.5 ? ['1993', ramp(t, S('ano93') - 0.1, 0.3, oc)] : ['', 0];

export const PlumaCorto: React.FC<{ mudo?: boolean }> = ({ mudo }) => {
  const frame = useCurrentFrame(), t = frame / FPS;
  const [ano, k] = anoEn(t);
  return (
    <Escenario
      t={t}
      slug="pluma"
      mudo={mudo}
      cam={CAM}
      tramos={TRAMOS}
      encima={
        <>
          <Cifras t={t} lista={CIFRAS} cam={CAM} T={T} />
          <Ano txt={ano} k={k} />
          <Rotulos t={t} rot={ROT} T={T} />
        </>
      }
    >
      {() => <Escena t={t} />}
    </Escenario>
  );
};
