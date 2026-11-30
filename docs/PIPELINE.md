# Making a short, step by step

**English** · [Español](PIPELINE.es.md)

Run every command from the project folder. `<slug>` is the short's folder name (`pluma`, `disquete`...). Each short lives in two places:

```
src/canal/<slug>/   Scene.tsx, cues.py, sonido.py, words.json, tiempos.json, revisar.json (optional)
public/<slug>/      voice.wav, mix.wav, guion.txt   (not committed: they are your audio)
```

The fastest way to start is to copy an example: `plantilla` for the bare minimum, `banco` for a silent piece built from joined parts, `pluma` for a full short.

## 1. Script

The format that works best is **build the object**: start from the dumbest version of a thing and add one part at a time, each one solving a problem the previous version had. "If you put ink in a straw, you've got a pen. But the ink runs out the tip..." and so on until the small detail nobody notices (the hole in the pen cap).

A second format is **the myth**: a common belief ("the CD killed the floppy") and the real story behind it.

Rules that keep people watching:

- Open on the object, in second person. No greeting, no "today we'll see".
- One idea per sentence. Short sentences.
- Every part gets a name when it appears ("that's the ballpoint tip"). Names become captions.
- Dates and numbers go on screen, pinned to the object they belong to.
- Close by looping back to the opening, so the end flows into the start when the short repeats.
- 60 to 120 seconds.

Save the plain text as `public/<slug>/guion.txt`.

## 2. Voice

Any voice works: your own recording, a TTS, a cloned voice you have the rights to. Export a mono or stereo WAV to `public/<slug>/voice.wav`.

Then get the timing of each word:

```bash
python src/canal/kit/palabras.py <slug> en     # language code, default "es"
```

This writes `src/canal/<slug>/words.json` (`w` word, `s` start, `e` end, `p` punctuation). If `public/<slug>/guion.txt` exists, the words are spelled as in your script (numbers in letters, names right) with Whisper's timing, so you can copy cue phrases straight from the script. Without a script, words are spelled the way Whisper heard them (sometimes as digits, like "1938"), and your cue phrases must match that.

Optional voice tools:

| Script | Use |
|---|---|
| `kit/pausas.py` | `SLUG=<slug> python src/canal/kit/pausas.py 0.55` puts an even pause at the end of each sentence and shifts `words.json` to match. Only cuts where there is real silence. |
| `kit/empalme.py` | Replaces a sentence in a long take with the same sentence from a retake, cutting at the silences. |
| `kit/pegar_fijo.py` | The same with fixed times, for when `empalme.py` picks the wrong silence. |
| `kit/oir.py` | Transcribes the voice around a cue, to check a word. |

**No voice yet?** Run `python src/canal/<slug>/cues.py --falso`: it spreads `guion.txt` at 3.75 words per second so you can animate and pull frames before recording.

## 3. Cues

`src/canal/<slug>/cues.py` holds a dictionary of moments. Each moment is a phrase the voice says:

```python
CUES = {
    'gancho': 'if you put ink',
    'bolita': 'a tiny metal ball',
    'n_punta': 'that is the ballpoint tip',
    'tapa2': ('the cap', 2),      # the second time "the cap" is said
}
```

```bash
python src/canal/<slug>/cues.py
```

It writes `tiempos.json`, and stops if a phrase isn't in the voice or the moments are out of order. From here on, the scene and the sound use moment names, never seconds: if you re-record the voice, run `palabras.py` and `cues.py` again and everything moves with it.

## 4. Scene

A scene is a React component. The skeleton:

```tsx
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
    <Escenario t={t} slug="mi-corto" mudo={mudo} cam={CAM} tramos={PISO}>
      {() => (
        <group position={[0, v.y, 0]} rotation={[0, v.r + meneo(t), 0]}>
          <Pieza geo={torno([[0, 0], [0.3, 0], [0.3, 2], [0, 2]])} col="#E8E4DA" />
        </group>
      )}
    </Escenario>
  );
};
```

This exact file is in `src/canal/plantilla/` (composition `Plantilla`). Register yours in `src/Root.tsx` and open `npm run studio`. Run `node revisar.mjs plantilla` to see the reviewer at work: the template is too simple on purpose, and it reports a shot where nothing moves and a sentence with nothing new on screen.

**Building objects from parts.** For anything with screws, lids or hinges, use `piezas.tsx`. Each part (`Def`) has a mesh, a color and named points. `Unir` puts a point of the child on a point of the parent, face against face:

```tsx
<Parte def={TABLA} nombre="tabla" pos={[0, 1, 0]}>
  <Unir en={TABLA.puntos.agujero} con={TORNILLO.puntos.asiento} separa={falta} giro={vueltas}>
    <Parte def={TORNILLO} nombre="tornillo" atraviesa={['pata']} />
  </Unir>
</Parte>
```

The child follows the parent, so you never place it by hand. Give each part a unique `nombre`: the reviewer uses it to find parts that pass through each other or float. Wrap the background (walls, a door, a table) in `<Decorado>` so the reviewer doesn't treat it as the subject.

**Style rules:**

- Objects never stand still. When the voice talks about one, it lifts, spins once and does its own gesture (a lid opens, an LED blinks).
- Put each object in its natural place: a blender on a kitchen counter, a tire in a garage, a pen on a desk. You can switch floors along the way (`tramos` by x) and change place with a camera move.
- Model at real size and with real parts. Detail comes from ink lines and drawn textures, not from more boxes.
- Captions: a few key words, not the whole sentence. Numbers stick to the object.
- Keep important things away from the bottom 420 px and the right edge: that's where the apps put their buttons.

## 5. Sound

`src/canal/<slug>/sonido.py` places effects on the same moments and mixes everything:

```python
from sonido import Corto, M, serie, silbido
k = Corto(__file__, "<slug>", grados=(0, 5, 3, 4))   # four-chord loop in D major
S, W, fx = k.S, k.W, k.fx
k.piezas({"bolita": S("bolita"), "tapa": S("tapa")}, chicas=("bolita",))  # each new part lands with a click or a thud
fx(S("se_cae") + 0.2, M.golpe(), -16)                 # time, sound, level in dB
k.mezclar()
```

```bash
python src/canal/<slug>/sonido.py
```

It writes `public/<slug>/mix.wav` at -14 LUFS, with the music ducking under the voice and the tail folded onto the start so the loop is seamless. Every sound (`golpe`, `whoosh`, `clic`, `toc`, `tic`, `cristal`, `rodillo`...) is synthesized in `kit/sintes.py`.

## 6. Review

```bash
node revisar.mjs <slug>              # everything
node revisar.mjs <slug> --piezas     # only parts passing through each other or floating
node revisar.mjs <slug> --medidas    # raw numbers
```

It walks the scene every 0.1 s without rendering. FALLO is a failure and must be fixed. AVISO is a warning, so look at it and decide. Add `src/canal/<slug>/revisar.json` to tell it which object each moment is about:

```json
{ "sujetos": { "bolita": ["Pluma"], "tapa": ["Tapa"] }, "nombres": { "Pluma": "the pen" } }
```

The tolerances are at the top of `revisar.mjs` (`MARGEN`, `UI_ABAJO`, `SINC`...). The app-button zones are estimates, so adjust them if you measure your own.

To check frames by eye: `python src/canal/kit/hoja.py <Composition> <slug> bolita tapa+0.5` makes a contact sheet at those moments.

## 7. Render

```bash
npx remotion render <Composition> out/<slug>.mp4 --gl=angle --props='{"mudo":false}'
```
