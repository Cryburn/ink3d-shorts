import React, { useMemo } from 'react';
import * as THREE from 'three';
import { random } from 'remotion';
import { cl, D2R, ic, lerp, oc, ramp } from './base';
import { G, Malla, rgb } from './malla';
import type { V3 } from './malla';

// Lo que se mueve encima de las piezas: el desarme del principio, la caída cuando la voz nombra la pieza, flechas
// de fuerza, estelas punteadas, vapor y manchas de trama (calor) que laten.

export const LIMA = '#D4F23A';
export const AZUL = '#2A42FA';

// ---------------------------------------------------------------- piezas que salen volando y vuelven a caer

export type Vuelo = { p: V3; r: V3; vis: boolean };
/**
 * boom: cuándo sale volando (el desarme); arma: cuándo vuelve, cayendo desde 'desde' (por omisión, de arriba).
 * v: velocidad de salida (unidades por segundo), w: giro (grados por segundo). Sin boom (-1), está quieta hasta arma.
 */
export const vuela = (t: number, boom: number, arma: number, v: V3 = [0, 8, 0], w: V3 = [200, 90, 300], desde: V3 = [0, 5.6, 0], g = 16): Vuelo => {
  if (t < arma && boom >= 0 && t < boom) return { p: [0, 0, 0], r: [0, 0, 0], vis: true };
  if (t < arma) {
    if (boom < 0) return { p: [0, 0, 0], r: [0, 0, 0], vis: false };
    const a = t - boom;
    return { p: [v[0] * a, v[1] * a - g * a * a, v[2] * a], r: [w[0] * a * D2R, w[1] * a * D2R, w[2] * a * D2R], vis: a < 2.2 };
  }
  const a = (t - arma) / 0.36;
  if (a < 1) {
    const k = 1 - a * a;
    return { p: [desde[0] * k, desde[1] * k, desde[2] * k], r: [0, 0, 0], vis: true };
  }
  const rebote = 0.03 * Math.hypot(...desde) * Math.sin(Math.PI * cl((t - arma - 0.36) / 0.2));
  return { p: [0, rebote, 0], r: [0, 0, 0], vis: true };
};
/** pv: el punto de la pieza sobre el que gira */
export const Suelta: React.FC<{ v: Vuelo; pv?: V3; children: React.ReactNode }> = ({ v, pv = [0, 0, 0], children }) => {
  if (!v.vis) return null;
  return (
    <group position={[pv[0] + v.p[0], pv[1] + v.p[1], pv[2] + v.p[2]]} rotation={v.r}>
      <group position={[-pv[0], -pv[1], -pv[2]]}>{children}</group>
    </group>
  );
};
/** la pieza nueva entra en lima y a los 0,5 s pasa a su color; hl es el latido del "Ese es" */
export const llega = (t: number, arma: number, hl = 0) => (t < arma ? 0 : Math.max(1 - ramp(t, arma + 0.5, 0.6), hl));

// ---------------------------------------------------------------- flechas, estelas y puntos

const ARRIBA = new THREE.Vector3(0, 1, 0);
/** flecha de fuerza de 'de' a 'a'; k la hace crecer desde la cola */
export const Flecha: React.FC<{ de: V3; a: V3; col: string; r?: number; k?: number; op?: number }> = ({ de, a, col, r = 0.05, k = 1, op = 1 }) => {
  if (k <= 0.01 || op <= 0.01) return null;
  const d = new THREE.Vector3(a[0] - de[0], a[1] - de[1], a[2] - de[2]);
  const L = d.length() * k, punta = Math.min(L * 0.45, r * 5);
  const q = new THREE.Quaternion().setFromUnitVectors(ARRIBA, d.clone().normalize());
  return (
    <group position={de} quaternion={q}>
      <Malla geo={G.cil} col={col} op={op} borde={1.8} brilla={1} pos={[0, (L - punta) / 2, 0]} esc={[r, Math.max(0.001, L - punta), r]} />
      <Malla geo={G.cono} col={col} op={op} borde={1.8} brilla={1} pos={[0, L - punta / 2, 0]} esc={[r * 2.6, punta, r * 2.6]} />
    </group>
  );
};

const enCamino = (pts: V3[], u: number): V3 => {
  const n = pts.length - 1, x = cl(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i;
  return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f), lerp(pts[i][2], pts[i + 1][2], f)];
};
/** línea punteada por los puntos, dibujada de 0 a k (la trayectoria de lo que falla, o una medida) */
export const Estela: React.FC<{ pts: V3[]; k?: number; col?: string; r?: number; n?: number; op?: number }> = ({ pts, k = 1, col = '#FFFFFF', r = 0.05, n = 26, op = 1 }) => {
  if (k <= 0.01 || op <= 0.01) return null;
  const m = Math.max(1, Math.round(n * k));
  return (
    <>
      {Array.from({ length: m }, (_, i) => (
        <Malla key={i} geo={G.esfera} col={col} op={op} borde={1.4} brilla={1} pos={enCamino(pts, i / n)} esc={r} />
      ))}
    </>
  );
};
/** un círculo punteado (una marca de nivel dentro de un recipiente) */
export const Aro: React.FC<{ c: V3; radio: number; k?: number; col?: string; r?: number; n?: number }> = ({ c, radio, k = 1, col = '#FFFFFF', r = 0.04, n = 40 }) => (
  <Estela pts={Array.from({ length: 49 }, (_, i) => [c[0] + radio * Math.sin((i / 48) * 2 * Math.PI), c[1], c[2] + radio * Math.cos((i / 48) * 2 * Math.PI)] as V3)} k={k} col={col} r={r} n={n} />
);
/** punto lima que late donde hay que mirar */
export const Punto: React.FC<{ p: V3; t: number; k: number; r?: number }> = ({ p, t, k, r = 0.12 }) =>
  k <= 0.01 ? null : <Malla geo={G.esfera} col={LIMA} borde={2} brilla={1} pos={p} esc={r * k * (1 + 0.18 * Math.sin(t * 9))} />;

// ---------------------------------------------------------------- vapor y humo

export type Bocanada = { p: V3; r: number };
/**
 * un chorro de bocanadas que sale de 'de' hacia 'dir' entre a y b. cada: segundos entre bocanadas, vel: unidades por
 * segundo, vida: segundos que dura cada una, abre: lo que se ensancha.
 */
export const chorro = (t: number, a: number, b: number, de: V3, dir: V3, { cada = 0.12, vel = 2.5, vida = 0.9, r = 0.18, abre = 0.6, semilla = 'v' } = {}) => {
  const out: Bocanada[] = [];
  if (t < a) return out;
  const n = new THREE.Vector3(...dir).normalize();
  for (let i = 0; a + i * cada < b; i++) {
    const age = t - (a + i * cada);
    if (age < 0) break;
    if (age > vida) continue;
    const u = age / vida, jx = random(`${semilla}x${i}`) - 0.5, jz = random(`${semilla}z${i}`) - 0.5;
    const d = vel * age * (1 - 0.35 * u);
    out.push({
      p: [de[0] + n.x * d + jx * abre * u, de[1] + n.y * d + 0.6 * u * u, de[2] + n.z * d + jz * abre * u],
      r: r * (0.5 + 1.1 * oc(u)) * (1 - ic(u)) * (0.8 + 0.4 * random(`${semilla}r${i}`)),
    });
  }
  return out;
};
export const Vapor: React.FC<{ lista: Bocanada[]; col?: string }> = ({ lista, col = '#FFFFFF' }) => (
  <>
    {lista.map(({ p, r }, i) =>
      r < 0.01 ? null : (
        <group key={i} position={p}>
          <Malla geo={G.esfera} col={col} borde={1.8} pos={[-r * 0.5, -r * 0.2, 0]} esc={r * 0.8} />
          <Malla geo={G.esfera} col={col} borde={1.8} pos={[r * 0.5, 0, 0.05 * r]} esc={r * 0.7} />
          <Malla geo={G.esfera} col={col} borde={1.8} pos={[0, r * 0.45, -0.03 * r]} esc={r * 0.75} />
        </group>
      ),
    )}
  </>
);

// ---------------------------------------------------------------- trama de puntos (calor, frío, ondas)

const nuevaTrama = () =>
  new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, col: { value: new THREE.Color() } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float k; uniform vec3 col; varying vec2 vUv;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  vec2 g = mod(gl_FragCoord.xy, 12.0) - 6.0;
  float tam = 4.6 * (1.0 - smoothstep(0.1, 1.0, r));
  float m = 1.0 - smoothstep(tam - 0.8, tam + 0.4, length(g));
  if (m < 0.01) discard;
  gl_FragColor = vec4(col, m * k);
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
/**
 * mancha redonda de trama de puntos, de radio esc, que se aprieta al centro; k: 0..1.
 * mira: la posición de la cámara; con ella la mancha la mira de frente y se ve a través de lo que tenga delante
 */
export const Trama: React.FC<{ pos: V3; rot?: V3; esc: number; col: string; k: number; mira?: V3 }> = ({ pos, rot, esc, col, k, mira }) => {
  const mat = useMemo(nuevaTrama, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  if (k <= 0.01) return null;
  mat.uniforms.k.value = cl(k);
  mat.uniforms.col.value.setRGB(...rgb(col));
  mat.depthTest = !mira;
  o.position.set(...pos);
  if (mira) o.lookAt(...mira);
  else o.rotation.set(...(rot ?? [0, 0, 0]));
  return <mesh geometry={G.disco} material={mat} position={o.position} quaternion={o.quaternion} scale={[esc, esc, esc]} renderOrder={mira ? 9 : 4} />;
};
