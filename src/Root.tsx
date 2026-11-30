import React from 'react';
import { Composition } from 'remotion';
import { Banco, FRAMES as BANCO_FRAMES } from './canal/banco/Banco';
import { CandadoLam, FRAMES as CANDADOLAM_FRAMES } from './canal/candadolam/CandadoLam';
import { Disquete, FRAMES as DISQUETE_FRAMES } from './canal/disquete/Disquete';
import { PlumaCorto, FRAMES as PLUMA_FRAMES } from './canal/pluma/Pluma';
import { MiCorto, FRAMES as PLANTILLA_FRAMES } from './canal/plantilla/Plantilla';

// Los ejemplos con voz salen mudos por defecto: pon tu voz en public/<slug>/voice.wav, saca la mezcla y cambia mudo a false.
const V = { fps: 60, width: 1080, height: 1920 } as const;

export const Root: React.FC = () => (
  <>
    <Composition id="Banco" component={Banco} durationInFrames={BANCO_FRAMES} {...V} defaultProps={{ sinPareja: false }} />
    <Composition id="CandadoLam" component={CandadoLam} durationInFrames={CANDADOLAM_FRAMES} {...V} />
    <Composition id="Disquete" component={Disquete} durationInFrames={DISQUETE_FRAMES} {...V} defaultProps={{ mudo: true }} />
    <Composition id="Pluma" component={PlumaCorto} durationInFrames={PLUMA_FRAMES} {...V} defaultProps={{ mudo: true }} />
    <Composition id="Plantilla" component={MiCorto} durationInFrames={PLANTILLA_FRAMES} {...V} defaultProps={{ mudo: true }} />
  </>
);
