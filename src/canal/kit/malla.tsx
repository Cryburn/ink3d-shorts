import React, { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { cl, hex } from './base';

// La malla de dibujo animado del canal: color plano en tres tonos, contorno de tinta, rayas de tinta en las aristas
// (pliegues, juntas y bordes, no solo la silueta) y sombra dura azul marino proyectada al piso.
// Opcional: vidrio (rayos X con borde de tinta) para enseñar lo de dentro.

export type V3 = [number, number, number];
export const TINTA = '#141A33';
/** color de la tinta de las mallas en el vídeo en curso; lo cambia Escenario (tintaCol). Por omisión, TINTA: lo de siempre */
export const TINTA_VIVA = { v: TINTA };
export const SOMBRA = '#2E3A8C';
export const rgb = (c: string) => hex(c).map((v) => v / 255) as V3;
/** 0 de día, 1 de noche: lo comparten todas las mallas y lo pone Corto en cada fotograma */
export const NOCHE = { value: 0 };
/** acabado pintado (0 = el de siempre): caras en sombra más oscuras y grano pegado a la superficie */
export const TONO = { value: 0 };
/** 1 = la luz gira con la cámara (2026-11-15): de las caras que se ven, la de arriba sale clara, un lado medio y el
 *  otro oscuro, se mire desde donde se mire. 0 = la luz fija de siempre (dos lados vistos pueden salir del mismo tono) */
export const LUZ_CAM = { value: 0 };
/** temblor de dibujo a mano: ONDA es cuántos píxeles se mueve el trazo y SEMILLA cambia a saltos (no cada fotograma) */
export const ONDA = { value: 0 };
export const SEMILLA = { value: 0 };

// el mismo temblor para relleno, contorno, aristas y sombra: se mueve en pantalla, así no depende de la distancia
const ONDULA = `
uniform float onda;
uniform float semilla;
vec3 ondula(vec3 mv, vec3 p) {
  if (onda <= 0.0) return mv;
  vec3 q = floor(p * 2.7) + semilla;
  float a = fract(sin(dot(q, vec3(12.99, 78.23, 37.71))) * 43758.5453);
  float b = fract(sin(dot(q, vec3(39.35, 11.13, 83.17))) * 24634.6345);
  mv.xy += (vec2(a, b) - 0.5) * onda * 0.00075 * (-mv.z);
  return mv;
}`;
const U_ONDA = () => ({ onda: ONDA, semilla: SEMILLA });

const VS = ONDULA + `
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
varying vec2 vUv;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vW = w.xyz;
  vL = position;
  vUv = uv;
  vN = normalize(mat3(modelMatrix) * normal);
  vec4 mv = viewMatrix * w;
  mv.xyz = ondula(mv.xyz, position);
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
uniform vec3 col;
uniform vec3 ink;
uniform float op;
uniform float tinta;
uniform float vidrio;
uniform float usaMapa;
uniform sampler2D mapa;
uniform vec2 rep;
uniform float noche;
uniform float brilla;
uniform float tono;
uniform float luzCam;
varying vec3 vN;
varying vec3 vW;
varying vec3 vL;
varying vec2 vUv;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(cameraPosition - vW);
  float d = dot(n, normalize(vec3(0.35, 0.8, 0.6)));
  vec3 base = col;
  if (usaMapa > 0.5) base *= texture2D(mapa, vUv * rep).rgb;
  vec3 sombra = base * mix(vec3(0.76, 0.81, 0.95), vec3(0.58, 0.62, 0.8), tono);
  vec3 c = d > 0.3 ? base : (d > -0.1 ? mix(base, sombra, 0.5) : sombra);
  if (luzCam > 0.5) {
    float dc = dot(normalize(mat3(viewMatrix) * n), vec3(-0.3, 0.7, 0.65));
    c = dc > 0.4 ? base : (dc > 0.0 ? mix(base, sombra, 0.42) : sombra);
  }
  float rim = 1.0 - abs(dot(n, v));
  c = mix(c, ink, smoothstep(0.6, 0.92, rim) * tinta);
  float a = op;
  if (vidrio > 0.5) {
    a = mix(0.12 + 0.82 * smoothstep(0.3, 0.97, rim), 1.0, op);
    c = mix(c, ink, smoothstep(0.55, 0.97, rim) * 0.75 * (1.0 - op));
  }
  // grano pegado al objeto (viaja con él); se apaga donde una celda baja de un píxel, para que no centellee,
  // y no va en lo que lleva textura (el piso ya trae su grano)
  vec3 q = vL * 220.0;
  float gr = fract(sin(dot(floor(q), vec3(12.99, 78.23, 37.71))) * 43758.5453);
  float fw = max(max(fwidth(q.x), fwidth(q.y)), fwidth(q.z));
  c *= 1.0 + (gr - 0.5) * 0.1 * tono * (1.0 - usaMapa) * (1.0 - smoothstep(0.35, 0.8, fw));
  c *= mix(vec3(1.0), vec3(0.24, 0.28, 0.5), noche * (1.0 - brilla));
  gl_FragColor = vec4(c, a);
}`;
const nuevoMat = (vidrio: boolean, doble: boolean) =>
  new THREE.ShaderMaterial({
    uniforms: {
      col: { value: new THREE.Color() }, ink: { value: new THREE.Color(...rgb(TINTA)) }, op: { value: 1 }, tinta: { value: 0 },
      vidrio: { value: vidrio ? 1 : 0 }, usaMapa: { value: 0 }, mapa: { value: null }, rep: { value: new THREE.Vector2(1, 1) },
      noche: NOCHE, tono: TONO, luzCam: LUZ_CAM, brilla: { value: 0 }, ...U_ONDA(),
    },
    vertexShader: VS, fragmentShader: FS, side: vidrio || doble ? THREE.DoubleSide : THREE.FrontSide,
    // la cara se va un pelo hacia atrás para que las rayas de las aristas queden encima
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
  });
// contorno: la malla por dentro y un poco inflada, del mismo grosor en pantalla a cualquier distancia (borde = px)
const nuevoCasco = () =>
  new THREE.ShaderMaterial({
    uniforms: { w: { value: 0 }, a: { value: 1 }, ink: { value: new THREE.Color(...rgb(TINTA)) }, ...U_ONDA() },
    vertexShader: ONDULA + `uniform float w;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  mv.xyz += normalize(normalMatrix * normal) * w * 0.00028 * (-mv.z);
  mv.xyz = ondula(mv.xyz, position);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform vec3 ink; uniform float a; void main() { gl_FragColor = vec4(ink, a); }`,
    side: THREE.BackSide,
  });
// sombra: la misma malla aplastada contra el piso (y = suelo) a lo largo de la luz, azul marino y con borde nítido.
// El stencil hace que dos sombras encimadas no se oscurezcan el doble (el lienzo necesita gl.stencil).
const LUZ = new THREE.Vector3(0.42, 1, 0.3).normalize();
const nuevaSombra = () =>
  new THREE.ShaderMaterial({
    uniforms: { L: { value: LUZ }, y0: { value: 0 }, col: { value: new THREE.Color(...rgb(SOMBRA)) }, a: { value: 0.62 }, ...U_ONDA() },
    vertexShader: ONDULA + `uniform vec3 L; uniform float y0;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  w.xyz -= L * (max(w.y - y0, 0.0) / L.y);
  w.y = y0;
  vec4 mv = viewMatrix * w;
  mv.xyz = ondula(mv.xyz, position);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform vec3 col; uniform float a; void main() { gl_FragColor = vec4(col, a); }`,
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
  });

const CASCOS = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const casco = (g: THREE.BufferGeometry) => {
  let c = CASCOS.get(g);
  if (!c) {
    const s = g.clone();
    s.deleteAttribute('normal');
    if (s.getAttribute('uv')) s.deleteAttribute('uv');
    c = mergeVertices(s, 1e-4);
    c.computeVertexNormals();
    CASCOS.set(g, c);
  }
  return c;
};
// geometría que cambia cada fotograma: se libera la anterior (son miles de fotogramas en la misma página)
export const useGeo = (make: () => THREE.BufferGeometry | null, deps: unknown[]) => {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const g = useMemo(make, deps);
  useEffect(() => () => g?.dispose(), [g]);
  return g;
};

export type MP = {
  geo: THREE.BufferGeometry | null; col: string; op?: number; tinta?: number; vidrio?: boolean; borde?: number;
  pos?: V3; rot?: V3; esc?: V3 | number; orden?: number; mapa?: THREE.Texture | null; rep?: [number, number];
  /** grosor en px de las rayas de las aristas (por omisión, 0,8 del borde) */
  aristas?: number;
  /** altura del piso donde cae su sombra; sin ella, no tiene sombra */
  sombra?: number;
  /** las dos caras (una pieza cortada por la mitad enseña su interior) */
  doble?: boolean;
  /** 0..1: no se apaga de noche (lo que alumbra o refleja, y las marcas que explican) */
  brilla?: number;
  /** color y opacidad de la sombra (por omisión, el azul marino de siempre al 0,62) */
  sombraCol?: string;
  sombraOp?: number;
};
export const Malla: React.FC<MP> = ({ geo, col, op = 1, tinta = 0, vidrio = false, borde = 0, pos, rot, esc, orden = 0, mapa = null, rep, aristas, sombra, doble = false, brilla = 0, sombraCol = SOMBRA, sombraOp = 0.62 }) => {
  const mat = useMemo(() => nuevoMat(vidrio, doble), [vidrio, doble]);
  const cmat = useMemo(nuevoCasco, []);
  const smat = useMemo(() => (sombra === undefined ? null : nuevaSombra()), [sombra === undefined]);
  const ancho = aristas ?? borde * 0.8;
  const lineas = useMemo(() => {
    if (!geo || ancho <= 0) return null;
    const lg = new LineSegmentsGeometry().fromEdgesGeometry(new THREE.EdgesGeometry(geo, 32));
    const lm = new LineMaterial({ color: new THREE.Color(...rgb(TINTA)), linewidth: 1, worldUnits: false });
    lm.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U_ONDA());
      const a = 'vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );';
      const b = 'vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );';
      if (!sh.vertexShader.includes(a) || !sh.vertexShader.includes(b)) throw new Error('las aristas no llevan temblor: cambió LineMaterial');
      sh.vertexShader = ONDULA + sh.vertexShader
        .replace(a, a + ' start.xyz = ondula(start.xyz, instanceStart);')
        .replace(b, b + ' end.xyz = ondula(end.xyz, instanceEnd);');
    };
    lm.resolution.set(1080, 1920);
    return new LineSegments2(lg, lm);
  }, [geo, ancho > 0]);
  useEffect(() => () => { mat.dispose(); cmat.dispose(); smat?.dispose(); }, [mat, cmat, smat]);
  useEffect(() => () => { lineas?.geometry.dispose(); (lineas?.material as LineMaterial | undefined)?.dispose(); }, [lineas]);
  const u = mat.uniforms;
  const ink = rgb(TINTA_VIVA.v);
  u.ink.value.setRGB(...ink);
  cmat.uniforms.ink.value.setRGB(...ink);
  u.col.value.setRGB(...rgb(col));
  u.op.value = op;
  u.tinta.value = tinta;
  u.usaMapa.value = mapa ? 1 : 0;
  u.mapa.value = mapa;
  if (rep) u.rep.value.set(rep[0], rep[1]);
  u.brilla.value = brilla;
  const transp = op < 0.999;
  if (mat.transparent !== transp) {
    mat.transparent = transp;
    mat.depthWrite = !transp;
    mat.needsUpdate = true;
  }
  const ca = vidrio ? cl((op - 0.85) / 0.15) : 1;
  cmat.uniforms.w.value = borde;
  cmat.uniforms.a.value = ca;
  cmat.transparent = ca < 0.999;
  if (lineas) {
    const lm = lineas.material as LineMaterial;
    lm.color.setRGB(...ink);
    lm.linewidth = ancho;
    // en el vidrio las aristas se quedan, más tenues: dibujan la pieza aunque sea transparente
    const la = vidrio ? Math.max(0.55, ca) : ca;
    lm.opacity = la;
    lm.transparent = la < 0.999;
    lineas.renderOrder = orden + 0.5;
  }
  if (smat) {
    smat.uniforms.y0.value = sombra;
    smat.uniforms.col.value.setRGB(...rgb(sombraCol));
    smat.uniforms.a.value = sombraOp * cl(vidrio ? 0.6 + op : op * 1.5) * (1 - 0.8 * NOCHE.value);
  }
  if (!geo) return null;
  return (
    <group position={pos} rotation={rot} scale={esc}>
      <mesh geometry={geo} material={mat} renderOrder={orden} />
      {borde > 0 && ca > 0.01 && <mesh geometry={casco(geo)} material={cmat} renderOrder={orden - 0.5} />}
      {lineas && <primitive object={lineas} />}
      {smat && <mesh geometry={geo} material={smat} renderOrder={-1} />}
    </group>
  );
};

// ---------------------------------------------------------------- geometría y texturas

export const torno = (pts: [number, number][], seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
export const cajaR = (w: number, h: number, d: number, r: number) => {
  const a = w / 2 - r, b = h / 2 - r, q = Math.min(r, a, b);
  const s = new THREE.Shape();
  s.moveTo(-a + q, -b);
  s.lineTo(a - q, -b);
  s.quadraticCurveTo(a, -b, a, -b + q);
  s.lineTo(a, b - q);
  s.quadraticCurveTo(a, b, a - q, b);
  s.lineTo(-a + q, b);
  s.quadraticCurveTo(-a, b, -a, b - q);
  s.lineTo(-a, -b + q);
  s.quadraticCurveTo(-a, -b, -a + q, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 4, curveSegments: 6 });
  g.translate(0, 0, -(d - 2 * r) / 2);
  return g;
};
// un tubo por puntos 3D (cables, cadenas, mangueras)
export const tubo3 = (pts: V3[], r: number, radial = 10) => {
  if (pts.length < 2) return null;
  const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  return new THREE.TubeGeometry(curva, Math.min(300, Math.max(8, pts.length * 3)), r, radial, false);
};
export const lienzo = (w: number, h: number, pinta: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  pinta(cv.getContext('2d') as CanvasRenderingContext2D);
  const tx = new THREE.CanvasTexture(cv);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.anisotropy = 8;
  return tx;
};
/** textura blanca: deja el color tal cual y quita el grano (que se mide por objeto y en un piso o una pared de
 *  metros, en escenas en centímetros, sale en cuadros grandes). Se pasa como mapa. */
let blanco: THREE.Texture | null = null;
export const sinGrano = () => (blanco ??= lienzo(2, 2, (c) => ((c.fillStyle = '#FFFFFF'), c.fillRect(0, 0, 2, 2))));
export const G = {
  esfera: new THREE.SphereGeometry(1, 20, 14),
  caja: new THREE.BoxGeometry(1, 1, 1),
  cil: new THREE.CylinderGeometry(1, 1, 1, 24),
  cono: new THREE.ConeGeometry(1, 1, 16),
  disco: new THREE.CircleGeometry(1, 32),
  aro: new THREE.TorusGeometry(1, 0.1, 10, 48),
};
