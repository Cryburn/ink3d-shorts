# ink3d-shorts

**English** · [Español](README.es.md)

Vertical 3D explainer shorts (1080×1920, 60 fps) made entirely in code. Every object is modeled in TypeScript with three.js, drawn with an ink outline and a flat blue shadow, animated against the timing of a voice-over, scored with synthesized music, and checked by an automatic reviewer before you render a single frame.

No Blender, no stock footage, no audio samples. Just code.

## Demo

<p>
  <img src="docs/media/disquete.gif" alt="Animated: a CD and a floppy disk on a wooden floor with an ink timeline and captions" width="200">
  <img src="docs/media/pluma.gif" alt="Animated: a ballpoint pen being built part by part over notebook paper" width="200">
  <img src="docs/media/candado.gif" alt="Animated: a laminated padlock assembling itself in front of a wooden gate, then a key turns" width="200">
  <img src="docs/media/banco.gif" alt="Animated: a small bench assembled with bolts and washers that then spins" width="200">
</p>

These are silent previews at reduced size. Clips as video (540×960, 60 fps): [disquete.mp4](docs/media/disquete.mp4) · [pluma.mp4](docs/media/pluma.mp4) · [candado.mp4](docs/media/candado.mp4) · [banco.mp4](docs/media/banco.mp4)

**Key ideas**

- **The voice is the clock.** Every animation, caption and sound hangs off a phrase in the voice-over, never off hand-typed seconds. Re-record the voice and everything follows.
- **Objects are built, not imported.** Models are written in code at real size, from real parts joined by named points (a screw sits in a hole, a washer under its head).
- **A reviewer catches mistakes before you render.** It walks the scene frame by frame without drawing it, and flags cut-off objects, dead shots, captions out of sync, floating parts and wrong loudness.
- **Zero external assets.** Floors and paper are painted in code, and music and sound effects are synthesized with numpy.

How it all fits together: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md).

## What's inside

| Piece | What it does |
|---|---|
| `src/canal/kit/acabado.tsx` | The look: floor types (wood, notebook, tile, concrete, asphalt, sand), ink pass, solid shadow, captions that appear word by word, numbers pinned to objects, and small motion helpers (`vuelta`, `salto`, `cae`, `meneo`). |
| `src/canal/kit/malla.tsx` | The mesh component (`Malla`) with ink edges and shadow, plus geometry helpers: lathe (`torno`), rounded box (`cajaR`), tube (`tubo3`) and canvas textures (`lienzo`). |
| `src/canal/kit/piezas.tsx` + `juntas.ts` | Assemble objects from parts joined by named points (face against face), like real hardware: `tabla`, `tornillo`, `rondana`, `tuerca`. A child part follows its parent. |
| `src/canal/kit/mundo.tsx` | Camera moves (`hacerCamara`): look-at point, distance, yaw and pitch, with optional even-speed travel. |
| `src/canal/kit/fisica.ts` | Simple physics: drop with bounces (`caida`), spring (`resorte`), hop (`brinco`). |
| `src/canal/kit/efectos.tsx` | Arrows, trails, rings, steam puffs, flying parts. |
| `revisar.mjs` | The reviewer. Walks the scene every 0.1 s without rendering and reports objects cut by the frame edge, empty shots, parts that pass through each other or float, captions out of sync with the voice, text under the YouTube/TikTok buttons, loudness and length. |
| `src/canal/kit/*.py` | Audio side: word timings from the voice, cue points, even pauses, phrase splicing, synthesized music and sound effects, mix at -14 LUFS. |

Examples (in `src/canal/`): `plantilla` (the minimal template from the guide), `banco` (a bench that builds itself, silent), `candadolam` (a 43-part laminated padlock, silent), `disquete` and `pluma` (full shorts with captions and timings; they render silent until you add a voice). The examples are kept as they were made: `pluma` predates some of the reviewer's rules, so the reviewer still finds things to fix in it. That's a good place to practice.

## Quick start

Requirements: Node 20+, and for the audio tools Python 3.10+ (`pip install -r requirements.txt`) and `ffmpeg` on your PATH.

```bash
npm install
npm run studio          # opens Remotion Studio with the examples
npm test                # joint and camera self-checks
npm run review banco    # the reviewer on one example
npx remotion render Banco out/banco.mp4 --gl=angle
```

On Windows `--gl=angle` is the safe choice for WebGL; on Linux/macOS you can try `--gl=swangle` or leave it out.

## How a short is made

The full step-by-step guide is in [docs/PIPELINE.md](docs/PIPELINE.md). In short:

1. **Script.** One object, told from its silliest part to the clever detail nobody notices.
2. **Voice.** Record yourself or use any TTS. Save it as `public/<slug>/voice.wav`.
3. **Word timings.** `python src/canal/kit/palabras.py <slug>` writes `words.json`.
4. **Cues.** A `cues.py` maps moments to phrases ("when the voice says *the hole in the cap*") and writes `tiempos.json`. Animation and sound both read it, so everything stays in sync with the voice.
5. **Scene.** A `.tsx` file builds the objects, camera moves and captions from those cues.
6. **Sound.** A `sonido.py` places effects on the same cues and mixes music, voice and effects.
7. **Review.** `node revisar.mjs <slug>` until it reports no failures.
8. **Render.**

## For AI agents

[skill/SKILL.md](skill/SKILL.md) is a ready-to-use instruction file for coding agents (Claude Code, Codex, etc.). Copy the `skill` folder into your agent's skills directory, or point the agent at it.

## A note on language

The code, comments and helper names are in Spanish (`pieza`, `tornillo`, `cámara`). The docs explain every name you need. Pull requests that add English aliases are welcome.

## License

Code: [MIT](LICENSE).

This project is built on [Remotion](https://www.remotion.dev), which has its own license: free for individuals, non-profits and companies of up to 3 employees (commercial use included); larger for-profit companies need a company license. Read [Remotion's license](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) before using it in a company.

Fonts (Archivo Black, IBM Plex Mono) load from Google Fonts under the SIL Open Font License.
