// Comprobador de shorts con números, sin renderizar nada:  node revisar.mjs <short> [--escena otra.tsx] [--medidas]
// Carga la escena tal cual (src/canal/<short>/<Short>.tsx) con esbuild, cambiando solo Remotion y el lienzo 3D por
// dobles, recorre el árbol de React cada PASO segundos y proyecta cada pieza con la cámara de la propia escena.
// Piezas (kit/piezas.tsx): avisa de las partes que se atraviesan y de las que flotan;  --piezas  enseña solo eso.
// Decorado (kit/piezas.tsx, <Decorado>): el fondo (pared, portón, mesa) va envuelto en él; a lo de dentro no se le pide ir
// entero en cuadro, no cuenta como objeto de la toma y no entra en el revisor de piezas. Al final dice cuántos grupos hay.
// Opcional por short: src/canal/<short>/revisar.json  { "sujetos": { momento: [componente, ...] }, "nombres": {...}, "ignorar": [...] }
import { build } from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ---------------------------------------------------------------- perillas
const AN = 1080, AL = 1920, PASO = 0.1;
const MARGEN = 40;            // px que debe quedar entre el objeto del que se habla y el borde
const MIN_LADO = 110;         // px: por debajo, el objeto del que se habla queda demasiado chico
const LUFS = -14, LUFS_TOL = 1, PICO_MAX = -1, DUR_MIN = 60;
// zonas que tapan YouTube Shorts y TikTok. APROXIMADAS (cada app y cada teléfono cambia): ajustar aquí si se miden.
const UI_ABAJO = 420;         // px desde abajo: título, canal, descripción
const UI_SEGURO = 250;        // px desde abajo que tapa cualquier app: ahí es FALLO; en el resto de la zona, AVISO
const UI_DER = 150, UI_DER_Y0 = 860; // columna de botones: px desde la derecha, de esta altura hacia abajo
const QUIETO = 30;            // px/s: por debajo de esto no se mueve nada (el meneo de fondo no cuenta)
const QUIETO_MAX = 2;         // s seguidos que se toleran sin movimiento
const MOVIDO = 90;            // px/s: movimiento que sí cuenta como "pasa algo" para un momento de la voz
const LEER_BASE = 0.5, LEER_PALABRA = 0.25; // s mínimos de un rótulo: base + por palabra
const CIFRA_MIN = 1.0;        // s mínimos de una cifra en pantalla
const SINC = 0.45;            // s de desfase tolerado entre que la voz dice una palabra y el rótulo la enciende
const CAM_RETRASO = 0.1;      // s de retraso tolerado en un movimiento de cámara
const SIN_ROTULO = 8;         // s seguidos sin rótulo que se avisan
// ponytail: el ancho del texto se estima por tipo de letra (no hay navegador). Calibrado para Archivo Black;
// si un choque de textos sale falso o se escapa, tocar ANCHO_LETRA o medir con un fotograma.
const ANCHO_LETRA = 1.04; // medido contra un fotograma del disquete (2026-11-14)
const IGNORAR = ['Nubes', 'Cielo', 'Pasto'];
// piezas (kit/piezas.tsx)
const PISO = 0;               // altura del piso
const PENETRA = 0.1;          // se atraviesan si una se mete en la otra más de esta fracción del lado más corto de la menor
const PENETRA_S = 0.3;        // s seguidos para que cuente
const HUECO = 0.02;           // por debajo de esta distancia, dos partes (o una parte y el piso) se tocan
const FLOTA_S = 1.5;          // s seguidos en el aire sin tocar nada (la vuelta de presentación dura menos)

// ---------------------------------------------------------------- entrada
const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const corto = args.find((a) => !a.startsWith('--') && args[args.indexOf(a) - 1] !== '--escena');
if (!corto) {
  console.error('uso: node revisar.mjs <short> [--escena otra.tsx] [--medidas]');
  process.exit(2);
}
const dir = path.join(RAIZ, 'src/canal', corto);
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const cfg = fs.existsSync(path.join(dir, 'revisar.json')) ? leer(path.join(dir, 'revisar.json')) : {};
const escena = path.join(dir, cfg.escena ?? fs.readdirSync(dir).find((f) => /^[A-Z].*\.tsx$/.test(f)));
const alt = args.includes('--escena') ? path.resolve(args[args.indexOf('--escena') + 1]) : null;
const fuente = fs.readFileSync(alt ?? escena, 'utf8');
const TJ = leer(path.join(dir, 'tiempos.json'));
const VOZ = leer(path.join(dir, 'words.json'));
const DUR = TJ.fin.s + 0.5;
const nom = (e) => cfg.nombres?.[e] ?? e;
const DECORADOS = new Set();
const ignorar = new Set([...IGNORAR, ...(cfg.ignorar ?? [])]);

// ---------------------------------------------------------------- cargar la escena con dobles
const DOBLES = {
  remotion: `const nada = () => null, paso = (p) => p.children ?? null;
    module.exports = { ...require('remotion/no-react'), useCurrentFrame: () => globalThis.__rev.frame, AbsoluteFill: paso, Sequence: paso, Series: paso,
      Audio: nada, Img: nada, Video: nada, OffthreadVideo: nada, staticFile: (s) => s, delayRender: () => 0, continueRender: () => {},
      useVideoConfig: () => ({ fps: 60, width: ${AN}, height: ${AL}, durationInFrames: 1 }) };`,
  '@remotion/three': `const ThreeCanvas = (p) => p.children; ThreeCanvas.__lienzo3d = true; module.exports = { ThreeCanvas };`,
  '@react-three/fiber': `module.exports = { useThree: (s) => { const st = { camera: globalThis.__rev.camara, size: { width: ${AN}, height: ${AL} } }; return s ? s(st) : st; }, useFrame: () => {} };`,
  fuentes: `module.exports = { loadFont: () => ({ fontFamily: 'f', waitUntilDone: () => Promise.resolve() }) };`,
};
const igual = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
const dobles = {
  name: 'dobles',
  setup(b) {
    b.onResolve({ filter: /^(remotion|@remotion\/three|@react-three\/fiber)$/ }, (a) => ({ path: a.path, namespace: 'doble' }));
    b.onResolve({ filter: /^@remotion\/google-fonts\// }, () => ({ path: 'fuentes', namespace: 'doble' }));
    b.onLoad({ filter: /.*/, namespace: 'doble' }, (a) => ({ contents: DOBLES[a.path], loader: 'js', resolveDir: RAIZ }));
    // la escena entra tal cual (o la copia de --escena); solo se apunta qué pidió cada movimiento de cámara antes de que hacerCamara lo retrase
    b.onLoad({ filter: /\.tsx$/ }, (a) => (igual(a.path, escena) ? { contents: fuente.replace(/=\s*hacerCamara\(/g, '= globalThis.__rev.hc(hacerCamara, '), loader: 'tsx', resolveDir: dir } : null));
  },
};
const salida = path.join(os.tmpdir(), `revisar-${corto}-${process.pid}.mjs`);
await build({
  stdin: { contents: `import * as M from ${JSON.stringify(escena.replace(/\\/g, '/'))}; import React from 'react'; import * as THREE from 'three'; export { M, React, THREE };`, resolveDir: RAIZ, loader: 'js' },
  bundle: true, format: 'esm', platform: 'node', outfile: salida, plugins: [dobles], logLevel: 'error',
  define: { 'process.env.NODE_ENV': '"production"' }, banner: { js: `import { createRequire as __cr } from 'node:module'; const require = __cr(${JSON.stringify(pathToFileURL(path.join(RAIZ, 'x.js')).href)});` },
});
const nulo = new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : nulo), apply: () => nulo, set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => nulo, style: {} }) };
const camaras = [];
globalThis.__rev = {
  frame: 0, camara: null,
  hc: (f, f0, movs, ...r) => {
    const pedido = movs.map((m) => m[0]);
    const cam = f(f0, movs, ...r);
    camaras.push({ pedido, movs });
    return cam;
  },
};
const { M, React, THREE } = await import(pathToFileURL(salida).href);
fs.rmSync(salida, { force: true });
const FPS = M.FPS ?? 60;
const Comp = Object.values(M).find((v) => typeof v === 'function' && /^[A-Z]/.test(v.name));
__rev.camara = new THREE.PerspectiveCamera(50, AN / AL, 0.05, 900);

// hooks de mentira: lo justo para llamar a los componentes como funciones.
// ponytail: el estado se guarda por componente, no por instancia; vale mientras solo el componente raíz tenga estado.
const ids = new WeakMap();
let nid = 0, actual = null, ih = 0;
const idDe = (o) => ((typeof o === 'object' && o !== null) || typeof o === 'function' ? ids.get(o) ?? (ids.set(o, ++nid), nid) : typeof o + String(o));
const memo = new Map(), estado = new Map();
const hueco = () => idDe(actual) + ':' + ih++;
const useState = (v) => {
  const k = hueco();
  if (!estado.has(k)) estado.set(k, typeof v === 'function' ? v() : v);
  return [estado.get(k), (n) => estado.set(k, typeof n === 'function' ? n(estado.get(k)) : n)];
};
const efecto = (f) => void (ih++, f());
React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.H = {
  useState, useEffect: efecto, useLayoutEffect: efecto, useInsertionEffect: efecto,
  useMemo: (f, deps) => {
    const k = hueco() + ':' + (deps ? deps.map(idDe).join(',') : ++nid);
    if (!memo.has(k)) memo.set(k, f());
    return memo.get(k);
  },
  useCallback: (f) => (ih++, f),
  useRef: (v) => useState(() => ({ current: v }))[0],
  useReducer: (r, v) => useState(v),
  useContext: (c) => c._currentValue,
  useId: () => 'id',
};
const llamar = (tipo, props) => {
  const [a, i] = [actual, ih];
  actual = tipo;
  ih = 0;
  try {
    return tipo(props);
  } finally {
    actual = a;
    ih = i;
  }
};

// ---------------------------------------------------------------- texto: cuánto ocupa
const anchoTxt = (s, f) =>
  [...String(s)].reduce((a, c) => a + (c === ' ' ? 0.28 : /[mwMW]/.test(c) ? 0.92 : /[ilj.,;:!¡'|]/.test(c) ? 0.34 : /[tfr]/.test(c) ? 0.46 : /[A-ZÁÉÍÓÚÑ]/.test(c) ? 0.74 : /\d/.test(c) ? 0.66 : 0.63), 0) * f * ANCHO_LETRA;
const cajaTexto = (st, palabras, f) => {
  const borde = parseFloat(st.WebkitTextStroke) / 2 || 0;
  let x, y, w, h;
  if (typeof st.left === 'number' && typeof st.right === 'number') {
    // renglón centrado que parte en varias líneas (los rótulos)
    const W = AN - st.left - st.right, hueco = st.columnGap ?? anchoTxt(' ', f);
    let lineas = 1, linea = 0, mayor = 0;
    for (const p of palabras) {
      const a = anchoTxt(p.w, f);
      if (linea && linea + hueco + a > W) (lineas++, (linea = 0));
      linea += (linea ? hueco : 0) + a;
      mayor = Math.max(mayor, linea);
    }
    w = Math.min(mayor, W);
    h = lineas * f * (st.lineHeight ?? 1.2) + (lineas - 1) * (st.rowGap ?? 0);
    x = st.left + (W - w) / 2;
    y = st.top ?? 0;
  } else if (typeof st.left === 'number' && typeof st.top === 'number') {
    w = anchoTxt(palabras.map((p) => p.w).join(' '), f);
    h = f * (st.lineHeight ?? 1.2);
    const tr = st.transform ?? '', esc = +(tr.match(/scale\(([\d.]+)\)/)?.[1] ?? 1);
    const m = tr.match(/translate\((-?[\d.]+)%,\s*(-?[\d.]+)%\)/);
    x = st.left + (m ? (+m[1] / 100) * w : 0) + (w * (1 - esc)) / 2;
    y = st.top + (m ? (+m[2] / 100) * h : 0) + (h * (1 - esc)) / 2;
    w *= esc;
    h *= esc;
  } else return null;
  return [x - borde, y - borde, x + w + borde, y + h + borde];
};

// ---------------------------------------------------------------- recorrer un fotograma
const repetidas = new Set();
const muestras = new WeakMap();
const puntosDe = (geo) => {
  if (!muestras.has(geo)) {
    const p = geo.attributes.position, salto = Math.max(1, Math.floor(p.count / 48)), out = [];
    for (let i = 0; i < p.count; i += salto) out.push(new THREE.Vector3().fromBufferAttribute(p, i));
    muestras.set(geo, out);
  }
  return muestras.get(geo);
};
const nodo = (padre, pos, rot, esc, quat) => {
  const o = new THREE.Object3D();
  if (quat) o.quaternion.copy(quat);
  if (pos) o.position.set(...pos);
  if (rot) o.rotation.set(...rot);
  if (esc !== undefined) typeof esc === 'number' ? o.scale.setScalar(esc) : o.scale.set(...esc);
  padre.add(o);
  return o;
};
const textoDe = (el, out = []) => {
  if (el == null || typeof el === 'boolean') return out;
  if (Array.isArray(el)) el.forEach((e) => textoDe(e, out));
  else if (typeof el !== 'object') out.push(String(el));
  else if (typeof el.type === 'function') textoDe(llamar(el.type, el.props), out);
  else if (el.props?.style?.position !== 'absolute') textoDe(el.props?.children, out);
  return out;
};
const fotograma = (t) => {
  __rev.frame = Math.round(t * FPS);
  const raiz = new THREE.Object3D(), objetos = [], capas = [], partes = [];
  const andar = (el, c, ruta) => {
    if (el == null || typeof el === 'boolean' || typeof el !== 'object') return;
    if (Array.isArray(el)) return el.forEach((e, i) => andar(e, c, ruta + '.' + i));
    let { type, props } = el;
    if (type?.$$typeof) type = type.type ?? type.render;
    if (typeof type === 'function') {
      if (c.en3d && /^Malla\d*$/.test(type.name)) {
        if (props.geo && (c.objeto || c.parte)) {
          const n = nodo(c.padre, props.pos, props.rot, props.esc);
          if (c.objeto) c.objeto.hojas.push([n, puntosDe(props.geo)]);
          if (c.parte && (props.op ?? 1) > 0.05) c.parte.cajas.push([n, props.geo]);
        }
        return;
      }
      if (type.__lienzo3d) {
        __rev.camara.fov = props.camera?.fov ?? 50;
        __rev.camara.updateProjectionMatrix();
        return andar(props.children, { ...c, en3d: true, padre: raiz }, ruta);
      }
      if (c.objeto && !c.objeto.etiqueta) c.objeto.etiqueta = type.name;
      return andar(llamar(type, props), { ...c, comp: type.name || c.comp }, ruta);
    }
    if (typeof type !== 'string') return andar(props?.children, c, ruta); // fragmentos
    if (c.en3d) {
      if (type === 'group') {
        const o = nodo(c.padre, props.position, props.rotation, props.scale, props.quaternion);
        const objeto = c.objeto ?? { etiqueta: null, comp: c.comp, hojas: [] };
        if (!c.objeto) objetos.push(objeto);
        const u = props.userData ?? {};
        // decorado (fondo: pared, portón, mesa): no es un objeto del vídeo; no se le pide ir entero en cuadro ni cuenta
        // como objeto en la toma. Lo que cuelga de él tampoco entra en el revisor de piezas. Se avisa cuánto hay.
        if (u.decorado) return void DECORADOS.add(ruta);
        let { parte, enJunta } = c;
        if (u.junta) enJunta = true;
        if (u.pieza) {
          parte = { nombre: u.pieza, padre: c.parte ?? null, unida: !!c.enJunta, apoyo: !!u.apoyo, suelta: !!u.suelta, atraviesa: u.atraviesa ?? [], cajas: [] };
          partes.push(parte);
          enJunta = false;
        }
        andar(props.children, { ...c, padre: o, objeto, parte, enJunta }, ruta);
      } else if (type === 'mesh' && props.geometry && c.objeto) c.objeto.hojas.push([nodo(c.padre, props.position, props.rotation, props.scale), puntosDe(props.geometry)]);
      return;
    }
    const st = props.style ?? {}, op = c.op * (st.opacity ?? 1), f = st.fontSize ?? c.f;
    if (st.position === 'absolute') {
      const hijos = [props.children].flat(Infinity).filter((h) => h != null && typeof h !== 'boolean');
      const palabras = hijos.map((h) => ({ w: textoDe(h).join(''), op: h?.props?.style?.opacity ?? 1 })).filter((p) => p.w.trim());
      if (palabras.length) {
        const caja = op > 0.05 && cajaTexto(st, palabras, f);
        if (caja) {
          const tipo = /r[oó]tul/i.test(c.comp) ? 'rotulo' : /translate\(-50%/.test(st.transform ?? '') ? 'cifra' : 'fijo';
          const txt = palabras.map((p) => p.w).join(' ');
          capas.push({ tipo, id: tipo === 'cifra' ? 'cifra' + ruta : tipo + ' "' + txt + '"', txt, palabras, caja, op });
        }
        return;
      }
    }
    andar(props.children, { ...c, op, f }, ruta);
  };
  andar(React.createElement(Comp, { mudo: true }), { en3d: false, comp: '', op: 1, f: 16 }, '');
  raiz.updateMatrixWorld(true);
  const cam = __rev.camara;
  cam.updateMatrixWorld();
  cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const objs = new Map(), v = new THREE.Vector3();
  for (const o of objetos) {
    const e = o.etiqueta ?? o.comp;
    if (ignorar.has(e)) continue;
    const pts = objs.get(e) ?? objs.set(e, []).get(e);
    for (const [n, locales] of o.hojas)
      for (const l of locales) {
        v.copy(l).applyMatrix4(n.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
        if (v.z > -0.05) pts.push(null); // detrás de la cámara
        else (v.applyMatrix4(cam.projectionMatrix), pts.push([(v.x + 1) * AN / 2, (1 - v.y) * AL / 2]));
      }
  }
  const res = new Map();
  for (const [e, pts] of objs) {
    if (!pts.length) continue;
    let dentro = 0, margen = 0, ui = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of pts) {
      if (!p || p[0] < 0 || p[0] > AN || p[1] < 0 || p[1] > AL) continue;
      dentro++;
      if (p[0] >= MARGEN && p[0] <= AN - MARGEN && p[1] >= MARGEN && p[1] <= AL - MARGEN) margen++;
      if (enUI(p[0], p[1])) ui++;
      x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]);
    }
    res.set(e, { pts, dentro: dentro / pts.length, margen: margen / pts.length, ui: ui / pts.length, caja: dentro ? [x0, y0, x1, y1] : null, lado: dentro ? Math.max(x1 - x0, y1 - y0) : 0 });
  }
  const vistos = new Set();
  for (const p of partes) vistos.has(p.nombre) ? repetidas.add(p.nombre) : vistos.add(p.nombre);
  return { t, objs: res, capas, partes: new Map(partes.map((p) => [p.nombre, { ...p, cajas: p.cajas.map(([n, g]) => cajaMundo(n, g)) }])), cam: cam.position.toArray().concat(cam.quaternion.toArray()) };
};
// caja orientada de una malla en el mundo: centro, tres ejes y medio lado por eje
// ponytail: cada malla se revisa por su caja, no por su forma; un cilindro o una pieza en L pueden dar un choque falso
// en una esquina vacía. Si estorba, pasar a separar por las caras reales de la malla.
function cajaMundo(n, geo) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox, m = n.matrixWorld.elements, h = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const ejes = [0, 4, 8].map((i) => new THREE.Vector3(m[i], m[i + 1], m[i + 2]));
  const medio = ejes.map((e, i) => e.length() * h.getComponent(i));
  ejes.forEach((e) => e.normalize());
  return { c: b.getCenter(new THREE.Vector3()).applyMatrix4(n.matrixWorld), ejes, medio };
}
/** separación entre dos cajas: positiva = hueco entre ellas (al menos), negativa = cuánto se mete una en la otra */
function separa(A, B) {
  const d = B.c.clone().sub(A.c), L = [...A.ejes, ...B.ejes];
  for (const a of A.ejes) for (const b of B.ejes) { const x = new THREE.Vector3().crossVectors(a, b); if (x.lengthSq() > 1e-6) L.push(x.normalize()); }
  const radio = (C, l) => C.ejes.reduce((s, e, i) => s + Math.abs(e.dot(l)) * C.medio[i], 0);
  return Math.max(...L.map((l) => Math.abs(d.dot(l)) - radio(A, l) - radio(B, l)));
}
const sepPartes = (a, b) => Math.min(...a.cajas.flatMap((x) => b.cajas.map((y) => separa(x, y))));
const bajo = (C) => C.c.y - C.ejes.reduce((s, e, i) => s + Math.abs(e.y) * C.medio[i], 0);
function enUI(x, y) {
  return y > AL - UI_ABAJO || (x > AN - UI_DER && y > UI_DER_Y0);
}
const UI = [[0, AL - UI_ABAJO, AN, AL], [AN - UI_DER, UI_DER_Y0, AN, AL]];
const area = (c) => Math.max(0, c[2] - c[0]) * Math.max(0, c[3] - c[1]);
const cruce = (a, b) => area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);

fotograma(0); // primera pasada: deja que "las letras están listas" se resuelva
await new Promise((r) => setTimeout(r, 20));
const F = [];
for (let i = 0; i * PASO <= DUR + 1e-9; i++) F.push(fotograma(+(i * PASO).toFixed(3)));
// velocidad: lo más rápido que se mueve en pantalla un punto de un objeto (px/s); Infinity si aparece o desaparece algo
const vel = (i, e) => {
  if (!i) return 0;
  const a = F[i - 1].objs.get(e)?.pts, b = F[i].objs.get(e)?.pts;
  if (!a && !b) return 0;
  if (!a || !b || a.length !== b.length) return F[i].objs.get(e)?.dentro || F[i - 1].objs.get(e)?.dentro ? Infinity : 0;
  let m = 0;
  const en = (p) => p && p[0] >= 0 && p[0] <= AN && p[1] >= 0 && p[1] <= AL;
  for (let j = 0; j < a.length; j++) if (en(a[j]) && en(b[j])) m = Math.max(m, Math.hypot(a[j][0] - b[j][0], a[j][1] - b[j][1]));
  return m / PASO;
};
const etiquetas = [...new Set(F.flatMap((f) => [...f.objs.keys()]))];
F.forEach((f, i) => {
  f.vel = Math.max(0, ...etiquetas.map((e) => vel(i, e)));
  f.camMov = i > 0 && f.cam.some((x, j) => Math.abs(x - F[i - 1].cam[j]) > 1e-4);
});

// ---------------------------------------------------------------- informe
const hallazgos = [];
const s1 = (x) => x.toFixed(1);
const anota = (sev, regla, quien, a, b, msg) => hallazgos.push({ sev, regla, quien, a, b, msg });
/** tramos seguidos en los que se cumple algo, de al menos `min` segundos */
const tramos = (pred, min = 0) => {
  const out = [];
  let a = -1, extra = null;
  F.forEach((f, i) => {
    const r = pred(f, i);
    if (r && a < 0) (a = i), (extra = r);
    if ((!r || i === F.length - 1) && a >= 0) {
      const b = r ? i : i - 1;
      if (F[b].t - F[a].t >= min - 1e-9) out.push([F[a].t, F[b].t, extra]);
      a = -1;
    }
  });
  return out;
};
const entre = (a, b) => {
  const r = F.filter((f) => f.t >= a - 1e-9 && f.t <= b + 1e-9);
  return r.length ? r : [F[Math.min(F.length - 1, Math.round(a / PASO))]];
};
const momentos = Object.entries(TJ).filter(([k]) => k !== 'fin').sort((x, y) => x[1].s - y[1].s);
const momentoEn = (t) => momentos.findLast(([, c]) => c.s <= t + 0.05)?.[0] ?? momentos[0][0];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ,. ]/g, '');
const U = 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'.split(' ');
const D = ', , , treinta cuarenta cincuenta sesenta setenta ochenta noventa'.split(' ').map((x) => x.replace(',', ''));
const Cn = ', ciento doscientos trescientos cuatrocientos quinientos seiscientos setecientos ochocientos novecientos'.split(' ').map((x) => x.replace(',', ''));
const numero = (n) => {
  if (n < 30) return [U[n]];
  if (n < 100) return [D[Math.floor(n / 10)], ...(n % 10 ? ['y', U[n % 10]] : [])];
  if (n === 100) return ['cien'];
  if (n < 1000) return [Cn[Math.floor(n / 100)], ...(n % 100 ? numero(n % 100) : [])];
  return [...(n >= 2000 ? numero(Math.floor(n / 1000)) : []), 'mil', ...(n % 1000 ? numero(n % 1000) : [])];
};
/** palabras de un texto como las diría la voz: sin acentos y con los números en letra */
const dichas = (txt) =>
  norm(txt).split(/\s+/).flatMap((w) => {
    const m = w.match(/^(\d+)(?:[.,](\d+))?[.,]?$/);
    if (m) return [...numero(+m[1]), ...(m[2] ? ['coma', ...numero(+m[2])] : [])];
    return [w.replace(/[.,]/g, '')];
  }).filter(Boolean);
const voz = VOZ.flatMap((w) => dichas(w.w).map((p) => ({ p, s: w.s })));
const fraseDe = (c) => VOZ.filter((w) => w.s >= c.s - 0.01 && w.s < Math.max(c.e, c.s + 0.02) + 0.01 && w.e <= c.e + 0.01).map((w) => w.w).join(' ');

// 1) sonido y duración
{
  const mix = path.join(RAIZ, 'public', corto, 'mix.wav');
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', mix, '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], { encoding: 'utf8' });
  const j = r.stderr?.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0];
  if (!j) anota('FALLO', 'sonido', '', 0, 0, `no se pudo medir ${mix}`);
  else {
    const { input_i, input_tp } = JSON.parse(j), d = r.stderr.match(/Duration: (\d+):(\d+):([\d.]+)/), dur = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : NaN;
    console.log(`${corto}: ${s1(DUR)} s de vídeo, mezcla ${input_i} LUFS, pico ${input_tp} dBTP, audio ${s1(dur)} s, ${F.length} muestras${alt ? '  [escena: ' + alt + ']' : ''}`);
    if (Math.abs(input_i - LUFS) > LUFS_TOL) anota('FALLO', 'sonido', '', 0, 0, `la mezcla está a ${input_i} LUFS (debe rondar ${LUFS})`);
    if (+input_tp > PICO_MAX) anota('FALLO', 'sonido', '', 0, 0, `pico de ${input_tp} dBTP (debe quedar por debajo de ${PICO_MAX})`);
    if (dur > DUR + 0.25) anota('FALLO', 'sonido', '', DUR, dur, `el audio dura ${s1(dur)} s y el vídeo ${s1(DUR)}: se corta el final`);
    if (dur < DUR - 1.5) anota('AVISO', 'sonido', '', dur, DUR, `el vídeo sigue ${s1(DUR - dur)} s después de acabar el audio`);
  }
  if (DUR < DUR_MIN) anota('FALLO', 'duración', '', 0, DUR, `dura ${s1(DUR)} s (mínimo ${DUR_MIN})`);
  const fin = Math.max(...VOZ.map((w) => w.e));
  if (fin > DUR) anota('FALLO', 'duración', '', DUR, fin, `la voz acaba en ${s1(fin)} s, después del vídeo`);
}

// 2) el objeto del que se habla: dentro del cuadro con margen y no demasiado chico
for (const [k, c] of momentos) {
  for (const e of cfg.sujetos?.[k] ?? []) {
    const fs_ = entre(c.s, c.e), mal = [];
    let viaja = 0;
    for (const f of fs_) {
      const o = f.objs.get(e);
      if (f.camMov && !(o?.margen >= 0.97)) viaja++;
      if (!o) mal.push('no está en escena');
      else if (o.dentro < 0.03) mal.push('está fuera de cuadro');
      else if (o.margen < 0.97) mal.push(`cortado por el borde o pegado a él (${Math.round(o.dentro * 100)} % dentro)`);
      else if (o.lado < MIN_LADO) mal.push(`queda muy chico (${Math.round(o.lado)} px)`);
    }
    if (mal.length > fs_.length / 2) anota('FALLO', 'sujeto', k + e, c.s, c.e, `"${fraseDe(c)}": ${nom(e)} ${viaja > mal.length / 2 ? 'aún no está entero en cuadro: la cámara va de camino durante la frase' : mal[Math.floor(mal.length / 2)]}`);
  }
}
if (!cfg.sujetos) anota('AVISO', 'sujeto', '', 0, 0, `no hay src/canal/${corto}/revisar.json con "sujetos": no se comprueba el objeto del que habla cada frase (objetos vistos: ${etiquetas.join(', ')})`);
// 3) toma vacía y objetos cortados por el borde (sin necesidad de decirle de qué se habla)
const entero = (o) => o.dentro >= 0.9 && o.lado >= MIN_LADO;
for (const [a, b] of tramos((f) => ![...f.objs.values()].some(entero), 0.8)) anota('FALLO', 'toma vacía', '', a, b, `ningún objeto entero en cuadro (momento "${momentoEn(a)}")`);
if (![...F[0].objs.values()].some(entero)) anota('AVISO', 'primer fotograma', '', 0, 0, 'el primer fotograma no tiene ningún objeto: es lo que se ve antes de darle a reproducir');
for (const e of etiquetas)
  for (const [a, b, o] of tramos((f) => ((o) => o && o.dentro > 0.12 && o.dentro < 0.88 && o)(f.objs.get(e)), 1))
    anota('FALLO', 'borde', e, a, b, `${nom(e)} cortado por el borde del cuadro (${Math.round(o.dentro * 100)} % dentro)`);

// 4) choques: rótulo y textos fijos (el año) contra cifras y objetos; textos cortados; zonas que tapan las apps
const ids_ = [...new Set(F.flatMap((f) => f.capas.map((c) => c.id)))];
const capa = (f, id) => f.capas.find((c) => c.id === id);
for (const id of ids_) {
  const tipo = id.match(/^[a-z]+/)[0], ultima = F.findLast((f) => capa(f, id)), quien = tipo === 'cifra' ? `cifra "${capa(ultima, id).txt}"` : id;
  if (tipo !== 'cifra') {
    for (const otra of ids_.filter((x) => x.startsWith('cifra')))
      for (const [a, b] of tramos((f) => capa(f, id) && capa(f, otra) && cruce(capa(f, id).caja, capa(f, otra).caja) > 0.03 * area(capa(f, otra).caja), 0.4))
        anota('FALLO', 'choque', id + otra, a, b, `la cifra "${capa(F.findLast((f) => f.t <= b && capa(f, otra)), otra).txt}" se monta con ${tipo === 'rotulo' ? 'el rótulo' : 'el texto fijo'} ${id.replace(/^\w+ /, '')}`);
    for (const e of etiquetas)
      for (const [a, b] of tramos((f) => capa(f, id) && f.objs.get(e)?.caja && cruce(capa(f, id).caja, f.objs.get(e).caja) > 0.15 * area(capa(f, id).caja), 0.5))
        anota('FALLO', 'choque', tipo + e, a, b, `${nom(e)} se mete en la zona del ${tipo === 'rotulo' ? 'rótulo' : 'texto fijo'} ${id.replace(/^\w+ /, '')}`);
  }
  for (const [a, b] of tramos((f) => ((c) => c && (c.caja[0] < -8 || c.caja[2] > AN + 8 || c.caja[1] < -8 || c.caja[3] > AL + 8))(capa(f, id)), 0.3))
    anota('FALLO', 'texto cortado', id, a, b, `${quien} se sale del cuadro`);
  for (const [a, b] of tramos((f) => ((c) => c && UI.some((z) => cruce(c.caja, z) > 0.2 * area(c.caja)))(capa(f, id)), 0.3))
    anota(tipo === 'fijo' || F.some((f) => f.t >= a && f.t <= b && capa(f, id)?.caja[3] > AL - UI_SEGURO) ? 'FALLO' : 'AVISO', 'zona tapada', tipo === 'fijo' ? 'fijo' : id, a, b, `${tipo === 'fijo' ? 'el texto fijo de abajo (el año)' : quien} cae donde Shorts y TikTok ponen sus botones y el título${tipo === 'fijo' ? '' : ' (zona aproximada)'}`);
}
for (const e of etiquetas)
  for (const [a, b] of tramos((f) => f.objs.get(e)?.ui > 0.35, 1)) anota('AVISO', 'zona tapada', e, a, b, `${nom(e)} queda en buena parte debajo de los botones de Shorts y TikTok (zona aproximada)`);

// 5) rótulos y cifras: tiempo para leerlos, y que digan lo que dice la voz cuando la voz lo dice
const oida = (p, a, b) => voz.filter((w) => w.p === p && w.s >= a && w.s <= b);
for (const id of ids_) {
  const tipo = id.match(/^[a-z]+/)[0];
  const vis = F.filter((f) => capa(f, id)?.op > 0.5);
  if (!vis.length) continue;
  const a = vis[0].t, b = vis.at(-1).t, c = capa(vis.at(-1), id), n = c.palabras.length;
  if (tipo === 'rotulo') {
    const min = LEER_BASE + LEER_PALABRA * n;
    if (b - a < min) anota('FALLO', 'lectura', id, a, b, `el rótulo "${c.txt}" dura ${s1(b - a)} s (${n} palabras piden ${s1(min)})`);
    const lleno = vis.find((f) => capa(f, id).palabras.every((p) => p.op > 0.9));
    if (!lleno || b - lleno.t < 0.5) anota('FALLO', 'lectura', id + 'b', a, b, `el rótulo "${c.txt}" se va ${lleno ? s1(b - lleno.t) + ' s después de' : 'antes de'} encender su última palabra`);
    const faltan = [], tarde = [];
    c.palabras.forEach((p, j) => {
      const enc = vis.find((f) => capa(f, id).palabras[j]?.op > 0.9)?.t;
      dichas(p.w).slice(0, 1).forEach((d) => {
        const o = oida(d, a - 1.2, b + 0.3);
        if (!dichas(p.w).every((q) => oida(q, a - 1.2, b + 0.3).length)) return faltan.push(p.w);
        const dt = enc === undefined ? Infinity : Math.min(...o.map((w) => enc - w.s).sort((x, y) => Math.abs(x) - Math.abs(y)).slice(0, 1));
        if (Math.abs(dt) > SINC) tarde.push(`"${p.w}" ${s1(Math.abs(dt))} s ${dt > 0 ? 'tarde' : 'antes'}`);
      });
    });
    if (faltan.length) anota('FALLO', 'texto y voz', id, a, b, `el rótulo "${c.txt}" pone ${faltan.map((w) => `"${w}"`).join(', ')} y la voz no lo dice en ese momento`);
    if (tarde.length) anota('FALLO', 'sincronía', id, a, b, `rótulo "${c.txt}": se enciende ${tarde.join(', ')} respecto a la voz`);
  } else {
    if (tipo === 'cifra' && b - a < CIFRA_MIN) anota('FALLO', 'lectura', id, a, b, `la cifra "${c.txt}" solo se ve ${s1(b - a)} s`);
    const nums = c.txt.match(/\d+(?:[.,]\d+)?/g) ?? [];
    for (const num of nums) {
      const no = dichas(num).filter((q) => !oida(q, a - 1.5, b + 0.8).length);
      if (no.length) anota('AVISO', 'texto y voz', id, a, b, `en pantalla pone "${c.txt}" y la voz no dice ese número así en ese tramo (falta "${no.join(' ')}")`);
    }
  }
}
const conRotulo = (f) => f.capas.some((c) => c.tipo === 'rotulo');
if (F.some(conRotulo)) for (const [a, b] of tramos((f) => !conRotulo(f), SIN_ROTULO)) anota('AVISO', 'sin rótulo', '', a, b, `${s1(b - a)} s seguidos sin rótulo`);

const cero = VOZ.filter((w) => w.e - w.s < 0.03);
if (cero.length) anota('AVISO', 'tiempos de la voz', '', cero[0].s, cero[0].s, `palabras de la voz sin duración (el alineado las amontonó; lo que se enciende con ellas va a destiempo): ${cero.map((w) => `${w.w} (${s1(w.s)} s)`).join(', ')}`);

// 6) cámara: movimientos que hacerCamara empuja porque el anterior no ha terminado, y paradas de nada
for (const { pedido, movs } of camaras)
  movs.forEach((m, i) => {
    const ret = m[0] - pedido[i];
    if (ret > CAM_RETRASO) anota('FALLO', 'cámara', 'ret' + i, pedido[i], m[0], `el movimiento de cámara ${i + 1} se pidió en ${pedido[i].toFixed(2)} s y arranca en ${m[0].toFixed(2)} (${ret.toFixed(2)} s tarde: el anterior no había terminado; momento "${momentoEn(pedido[i])}")`);
    else if (i && m[0] - (movs[i - 1][0] + movs[i - 1][1]) < 0.4) anota('AVISO', 'cámara', 'par' + i, m[0], m[0], `la cámara llega y vuelve a salir en ${(m[0] - movs[i - 1][0] - movs[i - 1][1]).toFixed(2)} s (movimientos ${i} y ${i + 1})`);
  });

// 7) nada se mueve (regla del canal: los objetos nunca se quedan quietos)
for (const [a, b] of tramos((f, i) => i > 0 && f.vel < QUIETO, QUIETO_MAX)) anota('FALLO', 'quieto', '', a, b, `nada se mueve en pantalla (menos de ${QUIETO} px/s)`);

// 8) momentos de la voz sin nada que les corresponda
const nuevas = (f, ant) => f.capas.some((c) => !capa(ant, c.id));
for (const [k, c] of momentos) {
  const fs_ = entre(c.s - 0.3, c.e + 0.3), i0 = F.indexOf(fs_[0]);
  const pasa = fs_.some((f, j) => f.camMov || (f.vel > MOVIDO) || (i0 + j > 0 && nuevas(f, F[i0 + j - 1])));
  if (!pasa) anota('FALLO', 'voz sin imagen', k, c.s, c.e, `la voz dice "${fraseDe(c)}" y en pantalla no cambia nada`);
}
const sinUso = momentos.map(([k]) => k).filter((k) => !new RegExp(`['"\`]${k}['"\`]`).test(fuente));
if (sinUso.length) anota('AVISO', 'voz sin imagen', 'sinuso', TJ[sinUso[0]].s, TJ[sinUso[0]].s, `momentos de tiempos.json que la escena no usa: ${sinUso.map((k) => `${k} (${s1(TJ[k].s)} s)`).join(', ')}`);

// 9) piezas: las que se atraviesan y las que flotan
{
  const nombres = [...new Set(F.flatMap((f) => [...f.partes.keys()]))];
  const P = (f, n) => ((p) => (p && p.cajas.length ? p : null))(f.partes.get(n));
  const juntas = (a, b) => (a.padre?.nombre === b.nombre && a.unida) || (b.padre?.nombre === a.nombre && b.unida);
  // atraviesa admite un nombre entero o un principio con asterisco ("lamina*"; "*" = con todo)
  const deja = (a, b) => a.atraviesa.some((n) => (n.endsWith('*') ? b.nombre.startsWith(n.slice(0, -1)) : n === b.nombre));
  const permitido = (a, b) => deja(a, b) || deja(b, a);
  const lado = (p) => Math.min(...p.cajas.flatMap((c) => c.medio)) * 2;
  nombres.forEach((na, i) => nombres.slice(i + 1).forEach((nb) => {
    for (const [a, b, hondo] of tramos((f) => {
      const x = P(f, na), y = P(f, nb);
      if (!x || !y || juntas(x, y) || permitido(x, y)) return false;
      const s = -sepPartes(x, y);
      return s > Math.max(0.004, PENETRA * Math.min(lado(x), lado(y))) && s;
    }, PENETRA_S)) anota('FALLO', 'atraviesa', na + nb, a, b, `${na} y ${nb} se atraviesan (${hondo.toFixed(2)} de hondo); si es a propósito, atraviesa={['${nb}']} en ${na}`);
  }));
  for (const n of nombres)
    for (const [a, b] of tramos((f) => {
      const x = P(f, n);
      if (!x || x.unida || x.apoyo || x.suelta) return false;
      if (Math.min(...x.cajas.map(bajo)) - PISO <= HUECO) return false;
      // lo que cuelga de ella no la sostiene: un armado entero en el aire también flota
      const cuelga = (y) => { for (let q = y.padre; q; q = q.padre) if (q.nombre === x.nombre) return true; return false; };
      return ![...f.partes.values()].some((y) => y !== x && !cuelga(y) && y.cajas.length && sepPartes(x, y) <= HUECO);
    }, FLOTA_S)) anota('FALLO', 'flota', n, a, b, `${n} flota: no toca el piso ni otra pieza y no está unida a ninguna (unirla a un punto, o marcarla suelta si va por el aire a propósito)`);
  for (const n of repetidas) anota('FALLO', 'atraviesa', 'rep' + n, 0, 0, `hay dos partes que se llaman "${n}": la revisión solo ve una (darle a cada una su nombre=)`);
  if (nombres.length) console.log(`piezas: ${nombres.length} (${nombres.join(', ')})`);
}

// ---------------------------------------------------------------- salida: una línea por fallo, con todos sus tramos
if (args.includes('--medidas')) {
  console.log('t\tvel px/s\tobjetos (dentro %, lado px)\tcapas');
  for (const f of F) console.log([f.t, f.vel === Infinity ? 'cambio' : Math.round(f.vel), [...f.objs].map(([e, o]) => `${e} ${Math.round(o.dentro * 100)}% ${Math.round(o.lado)}`).join(', '), f.capas.map((c) => `${c.id}[${c.caja.map(Math.round)}]`).join(' ')].join('\t'));
}
const grupos = new Map();
for (const h of hallazgos) {
  const k = h.sev + h.regla + h.quien + h.msg, g = grupos.get(k);
  if (g) g.tr.push([h.a, h.b]);
  else grupos.set(k, { ...h, tr: [[h.a, h.b]] });
}
const lineas = [...grupos.values()].filter((g) => !args.includes('--piezas') || ['atraviesa', 'flota'].includes(g.regla)).sort((x, y) => (x.sev < y.sev ? 1 : x.sev > y.sev ? -1 : x.tr[0][0] - y.tr[0][0]));
for (const g of lineas) {
  const tr = g.tr.map(([a, b]) => (b - a < 0.05 ? s1(a) : `${s1(a)}-${s1(b)}`)).join(', ');
  console.log(`${g.sev}  ${tr} s  [${g.regla}] ${g.msg}`);
}
const nF = lineas.filter((g) => g.sev === 'FALLO').length;
if (DECORADOS.size) console.log(`decorado sin revisar su encuadre: ${DECORADOS.size} grupo(s)`);
console.log(`${nF} fallos, ${lineas.length - nF} avisos`);
process.exit(nF ? 1 : 0);
