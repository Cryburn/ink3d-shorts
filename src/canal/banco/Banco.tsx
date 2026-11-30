import React from 'react';
import { useCurrentFrame } from 'remotion';
import TJ from './tiempos.json';
import { FPS, tiempos } from '../kit/base';
import { caida, resorte } from '../kit/fisica';
import type { V3 } from '../kit/malla';
import { hacerCamara } from '../kit/mundo';
import type { Toma } from '../kit/mundo';
import { Parte, Unir, provisional, rondana, tabla, tornillo } from '../kit/piezas';
import type { Punto } from '../kit/piezas';
import { Escenario, meneo } from '../kit/acabado';
import type { Tramo } from '../kit/acabado';

// Piloto de las piezas unidas por puntos (2026-11-15), mudo, 10 s: un banco que se arma solo.
// Árbol: pata1 (en el piso) → asiento (baja a su punta) → patas 2 a 4 (llegan a sus puntos de abajo) y, en cada
// esquina de arriba, rondana → tornillo (entra girando). Al lado, una caja provisional: el objeto que aún no tiene modelo.
// Se revisa con:  node revisar.mjs banco --piezas

const T = tiempos(TJ);
const { S, DUR, FRAMES } = T;
export { FPS, FRAMES };

const MADERA = '#E2B77C', MADERA2 = '#D3A268';
const W = 3, H = 0.25, D = 1.6, ALTO = 1.8, G = 0.3;
const ESQ: [number, number][] = [[-1.2, 0.55], [1.2, 0.55], [-1.2, -0.55], [1.2, -0.55]];
const puntos: Record<string, Punto> = {};
ESQ.forEach(([x, z], i) => {
  puntos['bajo' + i] = { pos: [x, -H / 2, z], dir: [0, -1, 0] };
  puntos['ag' + i] = { pos: [x, H / 2, z], dir: [0, 1, 0] };
});
const ASIENTO = tabla('asiento', W, H, D, MADERA, puntos);
const PATA = tabla('pata', G, ALTO, G, MADERA2);
const RONDANA = rondana();
const TORNILLO = tornillo(0.7);
const CAJA = provisional('martillo (caja)', 1, 1.4, 1);

const TRAMOS: Tramo[] = [{ tipo: 'madera', x0: -60, x1: 60 }];
const T_TODO: Toma = [-0.5, 1.0, 0, 17, 30, 18];
const T_CAJA: Toma = [-3.4, 1.0, -0.4, 6.5, 18, 14];
const T_ARRIBA: Toma = [0, 1.9, 0, 7.5, 24, 32];
// empieza cerca de la caja y viaja hasta el banco: ahí se nota el viaje parejo (sinPareja lo apaga para comparar)
const MOVS = (): [number, number, Toma][] => [[S('asiento') - 0.7, 1.3, T_TODO], [S('tornillos') - 0.4, 0.9, T_ARRIBA], [S('vuelta') - 0.5, 0.9, T_TODO]];
const CAM = hacerCamara(T_CAJA, MOVS(), DUR + 6, 0, true);
const CAM_VIEJA = hacerCamara(T_CAJA, MOVS(), DUR + 6, 0);
// la caja cae y rebota sola (g = 30 en medidas de esta escena: se ajusta en cada una); lo que llega, lo que entra y lo que
// se levanta va con resorte. El giro de los tornillos sigue a su avance.
const CAE = caida(0.2, 3.2);

export const Banco: React.FC<{ mudo?: boolean; sinPareja?: boolean }> = ({ sinPareja }) => {
  const t = useCurrentFrame() / FPS;
  const sube = resorte(t, S('vuelta'), 0.5) - resorte(t, S('vuelta') + 1.1, 0.5);
  const v = { y: 0.45 * sube, r: resorte(t, S('vuelta') + 0.15, 1.2) * Math.PI * 2 };
  const baja = 2.5 * (1 - resorte(t, S('asiento'), 0.6));
  return (
    <Escenario t={t} slug="banco" mudo cam={sinPareja ? CAM_VIEJA : CAM} tramos={TRAMOS}>
      {() => (
        <>
          <group position={[0, v.y, 0]} rotation={[0, v.r + meneo(t), 0]}>
            <Parte def={PATA} nombre="pata0" suelta={sube > 0.02} pos={[ESQ[0][0], ALTO / 2, ESQ[0][1]]}>
              {t >= S('asiento') && (
                <Unir en={PATA.puntos.arriba} con={ASIENTO.puntos.bajo0} separa={baja}>
                  <Parte def={ASIENTO}>
                    {[1, 2, 3].map((i) => {
                      const a = S('patas') + 0.3 * (i - 1);
                      const fuera: V3 = [0, 0, Math.sign(ESQ[i][1]) * 3 * (1 - resorte(t, a, 0.55))];
                      return t >= a && (
                        <Unir key={'p' + i} en={ASIENTO.puntos['bajo' + i]} con={PATA.puntos.arriba} fuera={fuera}>
                          <Parte def={PATA} nombre={'pata' + i} />
                        </Unir>
                      );
                    })}
                    {ESQ.map((_, i) => {
                      const a = S('tornillos') + 0.25 * i, k = resorte(t, a + 0.25, 0.8);
                      return t >= a && (
                        <Unir key={'t' + i} en={ASIENTO.puntos['ag' + i]} con={RONDANA.puntos.abajo} separa={0.8 * (1 - resorte(t, a, 0.3))}>
                          <Parte def={RONDANA} nombre={'rondana' + i} sombra={undefined}>
                            <Unir en={RONDANA.puntos.arriba} con={TORNILLO.puntos.asiento} separa={1.3 * (1 - k)} giro={900 * (1 - k)}>
                              <Parte def={TORNILLO} nombre={'tornillo' + i} atraviesa={['asiento', 'pata' + i]} />
                            </Unir>
                          </Parte>
                        </Unir>
                      );
                    })}
                  </Parte>
                </Unir>
              )}
            </Parte>
          </group>
          <Parte def={CAJA} pos={[-3.4, CAE.y(t), -0.4]} />
        </>
      )}
    </Escenario>
  );
};
