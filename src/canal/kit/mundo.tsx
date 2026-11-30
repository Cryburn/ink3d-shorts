import React, { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { AbsoluteFill, Audio, staticFile } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { cl, D2R, io, lerp, mix } from './base';
import { G, Malla, NOCHE, lienzo, rgb } from './malla';
import type { V3 } from './malla';
import { Lluvia, Papel, Rotulos, Vineta, hacerRotulos } from './capa';

// El mundo de los vídeos nuevos: cámara que gira alrededor de la pieza, cielo, nubes, pasto podado y el plano azul
// marino que se funde encima para explicar. Y el cuadro entero (Corto): 3D, rótulos, lluvia, papel y sonido.

export const FOV = 30;

// ---------------------------------------------------------------- cámara

/** a dónde mira (x, y, z), a qué distancia, y desde qué giro y altura en grados */
export type Toma = [number, number, number, number, number, number];
// Viaje parejo (2026-11-15): la distancia se mezcla en logaritmo y el avance se reparte según lo cerca que va la
// cámara, así lo que cruza la pantalla lo hace a la misma rapidez de principio a fin (sin el tirón de cuando se
// acerca de golpe al llegar). u = cuánto del camino lleva cuando ha pasado la fracción p del viaje.
const N_PAREJO = 24;
const parejo = (d0: number, d1: number, hondo: number) => {
  const A = (u: number) => Math.exp(lerp(Math.log(d0), Math.log(d1), u)) * (1 + hondo * Math.sin(Math.PI * u));
  const ac = [0];
  for (let i = 0; i < N_PAREJO; i++) ac.push(ac[i] + 1 / A((i + 0.5) / N_PAREJO));
  const u = (p: number) => {
    const m = p * ac[N_PAREJO];
    let i = 0;
    while (i < N_PAREJO - 1 && ac[i + 1] < m) i++;
    return (i + (m - ac[i]) / (ac[i + 1] - ac[i])) / N_PAREJO;
  };
  return { A, u };
};
/** vivo: cuánto respira la cámara parada (0 = quieta del todo). pareja: viajes a rapidez pareja en pantalla y zoom logarítmico (los shorts
 *  hechos antes del 2026-11-15 van sin ella y no cambian). */
export const hacerCamara = (F0: Toma, MOVS: [number, number, Toma][], DUR: number, vivo = 1, pareja = false) => {
  // un movimiento no empieza hasta que acaba el anterior
  for (let i = 1; i < MOVS.length; i++) MOVS[i][0] = Math.max(MOVS[i][0], MOVS[i - 1][0] + MOVS[i - 1][1]);
  const en = (t: number) => {
    let c = F0;
    for (const [a, d, to] of MOVS) {
      if (t < a) break;
      const p = io(cl((t - a) / d));
      if (p >= 1) {
        c = to;
        continue;
      }
      // en los viajes largos la cámara se abre a medio camino y vuelve a cerrar
      const hondo = cl(Math.hypot(to[0] - c[0], to[1] - c[1], to[2] - c[2]) / Math.min(c[3], to[3]) * 0.35, 0, 0.6);
      if (pareja) {
        const v = parejo(c[3], to[3], hondo), u = v.u(p);
        const n = c.map((x, i) => lerp(x, to[i], u)) as Toma;
        n[3] = v.A(u);
        c = n;
        continue;
      }
      const n = c.map((v, i) => lerp(v, to[i], p)) as Toma;
      n[3] *= 1 + hondo * Math.sin(Math.PI * p);
      c = n;
    }
    const vive = vivo * cl(t - 1) * (1 - cl((t - DUR + 2.2) / 1.6));
    const giro = (c[4] + vive * 4 * Math.sin(t * 0.21)) * D2R, alto = (c[5] + vive * 1.5 * Math.sin(t * 0.17 + 1)) * D2R;
    const dist = c[3] * (1 + vive * 0.012 * Math.sin(t * 0.23));
    // la pieza queda un poco por debajo del centro: arriba van los rótulos
    const tg: V3 = [c[0] + vive * 0.004 * dist * Math.sin(t * 0.37), c[1] + 0.03 * dist, c[2]];
    const pos: V3 = [tg[0] + dist * Math.sin(giro) * Math.cos(alto), tg[1] + dist * Math.sin(alto), tg[2] + dist * Math.cos(giro) * Math.cos(alto)];
    return { tg, pos, dist };
  };
  const CAM = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 900);
  /** dónde cae en pantalla un punto del mundo (para lo plano que va pegado a él) */
  const aPantalla = (t: number, p: V3): [number, number] => {
    const c = en(t);
    CAM.position.set(...c.pos);
    CAM.lookAt(...c.tg);
    CAM.updateMatrixWorld();
    const v = new THREE.Vector3(...p).project(CAM);
    return [(v.x + 1) * 540, (1 - v.y) * 960];
  };
  const Camara: React.FC<{ t: number }> = ({ t }) => {
    const camera = useThree((st) => st.camera);
    useLayoutEffect(() => {
      const c = en(t);
      camera.position.set(...c.pos);
      camera.lookAt(...c.tg);
      camera.updateMatrixWorld();
    }, [camera, t]);
    return null;
  };
  return { en, aPantalla, Camara };
};

// ---------------------------------------------------------------- cielo, nubes y pasto

const G_CIELO = new THREE.SphereGeometry(420, 32, 16);
/** oscuro: 0..1, baja la luz (lluvia, noche) */
export const Cielo: React.FC<{ oscuro?: number }> = ({ oscuro = 0 }) => {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { alto: { value: new THREE.Color() }, bajo: { value: new THREE.Color() } },
        vertexShader: `varying vec3 vW; void main() { vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
        fragmentShader: `uniform vec3 alto; uniform vec3 bajo; varying vec3 vW; void main() { gl_FragColor = vec4(mix(bajo, alto, clamp((vW.y + 10.0) / 90.0, 0.0, 1.0)), 1.0); }`,
        side: THREE.BackSide, depthWrite: false,
      }),
    [],
  );
  mat.uniforms.alto.value.setRGB(...rgb(mix('#2F72D6', '#28345E', oscuro)));
  mat.uniforms.bajo.value.setRGB(...rgb(mix('#CFE6F6', '#7A86A6', oscuro)));
  return <mesh geometry={G_CIELO} material={mat} renderOrder={-10} />;
};

const NUBES: [number, number, number, number][] = [[-15, 27, -42, 3], [2, 31, -58, 2.6], [15, 26, -44, 3.2], [28, 30, -62, 3], [-28, 23, -52, 2.8], [8, 22.5, -32, 2], [-40, 26, 10, 3], [42, 24, 0, 3.4], [0, 28, 55, 3], [-30, 30, 45, 2.6], [35, 29, 40, 2.8]];
const BOLAS: [number, number, number, number][] = [[-1.1, 0, 0, 0.9], [0, 0.3, 0, 1.2], [1.1, 0.05, 0, 0.85], [-0.4, -0.35, 0.4, 0.9], [0.5, -0.35, 0.3, 0.9]];
/** y0: altura del pasto, para subir o bajar las nubes con la escena */
export const Nubes: React.FC<{ t: number; y0?: number; col?: string }> = ({ t, y0 = 0, col = '#FFFFFF' }) => (
  <>
    {NUBES.map(([x, y, z, k], i) => (
      <group key={i} position={[x + 0.3 * Math.sin(t * 0.05 + i), y + y0, z]} scale={k}>
        {BOLAS.map(([bx, by, bz, br], j) => (
          <Malla key={j} geo={G.esfera} col={col} borde={1.2} pos={[bx, by, bz]} esc={[br, br * 0.8, br]} />
        ))}
      </group>
    ))}
  </>
);

// franjas de podado en dos verdes con motas, casi blancas: se multiplican por el color del pasto
const usePasto = () =>
  useMemo(
    () =>
      lienzo(256, 256, (c) => {
        c.fillStyle = '#FFFFFF';
        c.fillRect(0, 0, 256, 256);
        c.fillStyle = '#DCE6D4';
        c.fillRect(0, 128, 256, 128);
        for (let i = 0; i < 900; i++) {
          const x = (i * 97.13) % 256, y = (i * 57.71 + (i % 7) * 31) % 256;
          c.fillStyle = i % 3 ? 'rgba(40,80,20,0.10)' : 'rgba(255,255,255,0.22)';
          c.fillRect(x, y, 2, 3);
        }
      }),
    [],
  );
export const Pasto: React.FC<{ y?: number; col?: string }> = ({ y = 0, col = '#62B347' }) => {
  const tx = usePasto();
  return <Malla geo={G.caja} col={col} mapa={tx} rep={[40, 40]} pos={[0, y - 0.05, 0]} esc={[600, 0.1, 600]} />;
};

// ---------------------------------------------------------------- plano azul marino

// azul marino transparente con trama de puntos; se pone detrás de la pieza que se explica, de cara a la cámara
const G_VELO = new THREE.PlaneGeometry(1, 1);
const nuevoVelo = () =>
  new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, col: { value: new THREE.Color(...rgb('#13254F')) }, pt: { value: new THREE.Color(...rgb('#2A4C8E')) } },
    vertexShader: `void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float k; uniform vec3 col; uniform vec3 pt;
void main() {
  vec2 g = mod(gl_FragCoord.xy, 16.0) - 8.0;
  float m = 1.0 - smoothstep(2.0, 3.2, length(g));
  gl_FragColor = vec4(mix(col, pt, m * 0.8), k * 0.88);
}`,
    transparent: true, depthWrite: false,
  });
/** k: 0..1; detras: cuánto más allá del punto que mira la cámara se pone (lo que queda delante no se tiñe) */
export const Velo: React.FC<{ k: number; c: { tg: V3; pos: V3; dist: number }; detras?: number }> = ({ k, c, detras = 2 }) => {
  const mat = useMemo(nuevoVelo, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  if (k <= 0.005) return null;
  mat.uniforms.k.value = k;
  const tg = new THREE.Vector3(...c.tg), cam = new THREE.Vector3(...c.pos);
  const d = c.dist + detras;
  o.position.copy(cam).addScaledVector(tg.clone().sub(cam).normalize(), d);
  o.lookAt(cam);
  const alto = 2.4 * d * Math.tan((FOV / 2) * D2R);
  return <mesh geometry={G_VELO} material={mat} position={o.position} quaternion={o.quaternion} scale={[alto, alto, 1]} renderOrder={5} />;
};

// ---------------------------------------------------------------- el cuadro entero

export const Corto: React.FC<{
  t: number; frame: number; rotulos: ReturnType<typeof hacerRotulos>; audio?: string;
  /** rótulo en blanco (plano azul, lluvia, noche) */ blanco?: number; lluvia?: number;
  /** 0..1: apaga todas las mallas menos las que brillan (el cielo se oscurece aparte, con Cielo oscuro) */ noche?: number;
  encima?: React.ReactNode; children: React.ReactNode;
}> = ({ t, frame, rotulos, audio, blanco = 0, lluvia = 0, noche = 0, encima, children }) => {
  NOCHE.value = noche;
  return (
  <AbsoluteFill style={{ backgroundColor: '#CFE6F6' }}>
    <ThreeCanvas width={1080} height={1920} linear flat camera={{ fov: FOV, near: 0.05, far: 900 }} gl={{ antialias: true, stencil: true }} style={{ position: 'absolute', inset: 0 }}>
      <ambientLight intensity={1} />
      {children}
    </ThreeCanvas>
    {encima}
    <Lluvia t={t} k={lluvia} />
    <Vineta />
    <Rotulos lista={rotulos} t={t} frame={frame} blanco={Math.max(blanco, cl(lluvia * 1.5), cl(noche * 1.5))} />
    <Papel />
    {audio && <Audio src={staticFile(audio)} />}
  </AbsoluteFill>
  );
};
