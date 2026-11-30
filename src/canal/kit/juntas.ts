import * as THREE from 'three';
import type { V3 } from './malla';

// La cuenta de las juntas de kit/piezas.tsx, aparte para poder probarla sola:  npx tsx src/canal/kit/juntas.ts

export type Punto = { pos: V3; dir: V3; ref?: V3 };

export const v = (a: V3) => new THREE.Vector3(...a);
// «arriba» en una cara cuando no se dice: +y, o +x si la cara mira hacia arriba o hacia abajo
const refDe = (p: Punto, d: THREE.Vector3) => {
  const r = p.ref ? v(p.ref) : Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  return r.addScaledVector(d, -r.dot(d)).normalize();
};
/** dónde queda el hijo (en el marco del padre) cuando su punto `con` se encima al punto `en` del padre */
export const junta = (en: Punto, con: Punto, { giro = 0, separa = 0, fuera = [0, 0, 0] as V3 } = {}) => {
  const dp = v(en.dir).normalize(), dh = v(con.dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(dh, dp.clone().negate());
  // el «arriba» del hijo se lleva al del padre girando sobre el eje del punto; `giro` (grados) se suma ahí
  const rh = refDe(con, dh).applyQuaternion(q), rp = refDe(en, dp);
  const ang = Math.atan2(new THREE.Vector3().crossVectors(rh, rp).dot(dp), rh.dot(rp)) + (giro * Math.PI) / 180;
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(dp, ang));
  const pos = v(en.pos).addScaledVector(dp, separa).add(v(fuera)).sub(v(con.pos).applyQuaternion(q));
  return { pos, q };
};


// comprobación de la cuenta de las juntas:  npx tsx src/canal/kit/juntas.ts
if (typeof process !== 'undefined' && /kit[\\/]juntas\.ts$/.test(process.argv?.[1] ?? '')) {
  const casos: [Punto, Punto, number][] = [
    [{ pos: [1, 2, 3], dir: [1, 0, 0] }, { pos: [0.2, -0.4, 0.1], dir: [0, 0, 1] }, 0],
    [{ pos: [0, 1, 0], dir: [0, 0, -1], ref: [1, 0, 0] }, { pos: [0.5, 0, 0], dir: [1, 0, 0] }, 35],
    [{ pos: [2, 0, 1], dir: [0.6, 0.8, 0] }, { pos: [0, 0.3, 0], dir: [0, -1, 0], ref: [0, 0, 1] }, -120],
    [{ pos: [0, 0, 0], dir: [0, 1, 0] }, { pos: [0, 1, 0], dir: [0, 1, 0] }, 90], // caras que ya miran igual: media vuelta
  ];
  for (const [en, con, giro] of casos) {
    const j = junta(en, con, { giro, separa: 0.7 }), dp = v(en.dir).normalize(), dh = v(con.dir).normalize();
    const cerca = (a: THREE.Vector3, b: THREE.Vector3, que: string) => { if (a.distanceTo(b) > 1e-6) throw new Error(`junta: ${que} (${a.toArray()} contra ${b.toArray()})`); };
    cerca(v(con.pos).applyQuaternion(j.q).add(j.pos), v(en.pos).addScaledVector(dp, 0.7), 'el punto del hijo no cae en el del padre');
    cerca(dh.clone().applyQuaternion(j.q), dp.clone().negate(), 'las caras no quedan una contra otra');
    cerca(refDe(con, dh).applyQuaternion(j.q), refDe(en, dp).applyAxisAngle(dp, (giro * Math.PI) / 180), 'el arriba del hijo no queda donde pide el giro');
  }
  console.log('juntas: 4 casos bien');
}
