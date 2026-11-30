// Plantilla mínima (la misma de docs/PIPELINE.md): copia esta carpeta para empezar un short nuevo.
// Minimal template (same as docs/PIPELINE.md): copy this folder to start a new short.
import React from 'react';
import { useCurrentFrame } from 'remotion';
import TJ from './tiempos.json';
import { FPS, tiempos } from '../kit/base';
import { Escenario, Pieza, meneo, vuelta } from '../kit/acabado';
import type { Tramo } from '../kit/acabado';
import { hacerCamara } from '../kit/mundo';
import type { Toma } from '../kit/mundo';
import { torno } from '../kit/malla';

const { S, DUR, FRAMES } = tiempos(TJ);      // S('bolita') = second when "a tiny metal ball" starts
export { FRAMES };

// camera shot: look-at x, y, z, distance, yaw and pitch in degrees
const CERCA: Toma = [0, 0.5, 0, 4, 20, 15];
const LEJOS: Toma = [0, 1, 0, 9, 30, 25];
const CAM = hacerCamara(CERCA, [[S('bolita') - 0.4, 1.0, LEJOS]], DUR + 2, 0, true);
const PISO: Tramo[] = [{ tipo: 'madera', x0: -100, x1: 100 }];

export const MiCorto: React.FC<{ mudo?: boolean }> = ({ mudo }) => {
  const t = useCurrentFrame() / FPS;
  const v = vuelta(t, S('bolita'));          // lift and spin when the voice talks about it
  return (
    <Escenario t={t} slug="plantilla" mudo={mudo} cam={CAM} tramos={PISO}>
      {() => (
        <group position={[0, v.y, 0]} rotation={[0, v.r + meneo(t), 0]}>
          <Pieza geo={torno([[0, 0], [0.3, 0], [0.3, 2], [0, 2]])} col="#E8E4DA" />
        </group>
      )}
    </Escenario>
  );
};
