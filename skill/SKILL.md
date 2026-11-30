---
name: ink3d-shorts
description: Make or edit vertical 3D explainer shorts with the ink3d-shorts kit (Remotion + three.js, objects modeled in code, ink outline, synthesized sound, automatic reviewer). Use when asked to create a short about an object, add a scene, fix what the reviewer reports, or render one.
---

# ink3d-shorts

[Español](SKILL.es.md)

You are working in an ink3d-shorts project. Read `docs/PIPELINE.md` once before your first change; it is the source of truth for commands and file layout.

## Order of work

1. **Script** → `public/<slug>/guion.txt`. Format: build the object from its dumbest version, one part per problem, ending on the small detail nobody notices. Open on the object in second person. Name each part as it appears. 60 to 120 s. Close by looping back to the opening line.
2. **Voice** → `public/<slug>/voice.wav`, provided by the user. Never generate or clone a voice unless the user asks and owns the rights. Without a voice, use `python src/canal/<slug>/cues.py --falso`.
3. **Word timings** → `python src/canal/kit/palabras.py <slug> <lang>`. Show the user any word Whisper may have misheard.
4. **Cues** → `src/canal/<slug>/cues.py` (copy from `pluma`). Every moment is a phrase the voice says. Run it and fix any phrase it can't find.
5. **Scene** → `src/canal/<slug>/<Name>.tsx` (start from `plantilla` or `banco`). Register it in `src/Root.tsx` with `fps 60, 1080×1920` and `defaultProps={{ mudo: true }}` until there is a mix.
6. **Sound** → `src/canal/<slug>/sonido.py` (copy from `pluma`), then run it.
7. **Review** → `node revisar.mjs <slug>` until there are zero FALLO lines. Read every AVISO and either fix it or tell the user why it stays.
8. **Render** only when the user asks: `npx remotion render <Name> out/<slug>.mp4 --gl=angle --props='{"mudo":false}'`.

## Rules for scenes

- Time everything with `S('moment')`, `E('moment')` and `W('moment', i)` from `tiempos(TJ)`. Never hardcode seconds.
- Objects never stand still. When the voice talks about one, it lifts, spins (`vuelta`) and does its own gesture.
- Each object sits in its natural place (kitchen, garage, desk). Change floors with `tramos` and move between places with the camera.
- Model at real size from real parts. For hardware, use `Parte`, `Unir` and named points from `kit/piezas.tsx`; give every part a unique `nombre`. Wrap backgrounds in `<Decorado>`.
- Add detail with ink lines and canvas textures (`lienzo`), not with extra boxes.
- Captions: key words only. Numbers pinned to their object with `Cifras`.
- Keep the subject out of the bottom 420 px and the right-hand button column.
- Don't change kit defaults to fix one scene. Kit options that change the look are opt-in props, so older scenes stay the same.

## Checking your work

- `npm run typecheck` after every scene change.
- `npm test` after touching `kit/juntas.ts` or `kit/mundo.tsx`.
- `python src/canal/kit/hoja.py <Name> <slug> <moment> ...` and look at the contact sheet before saying a shot works.
- Never loosen a reviewer tolerance to make a scene pass. If a check is wrong, say so and let the user decide.

## Kit map

| File | Main exports |
|---|---|
| `kit/base.ts` | `tiempos`, `FPS`, easing (`io`, `oc`, `ic`), `ramp`, `win`, `lerp`, colors (`mix`, `azul`, `rojo`, `lima`) |
| `kit/acabado.tsx` | `Escenario`, `Pieza`, `Rotulos`, `Cifras`, `Ano`, `vuelta`, `salto`, `cae`, `meneo`, `tiembla`, `Tramo`/`Suelo` |
| `kit/malla.tsx` | `Malla`, `torno`, `cajaR`, `tubo3`, `lienzo`, `G` (basic geometries) |
| `kit/piezas.tsx` | `Parte`, `Unir`, `Decorado`, `tabla`, `tornillo`, `rondana`, `tuerca`, `provisional` |
| `kit/mundo.tsx` | `hacerCamara`, `Toma`, `FOV`, `Cielo`, `Nubes`, `Pasto` |
| `kit/fisica.ts` | `caida`, `resorte`, `brinco` |
| `kit/efectos.tsx` | `Flecha`, `Estela`, `Aro`, `Punto`, `Vapor`, `chorro`, `vuela`, `Suelta` |
| `kit/sonido.py` | `Corto` (`S`, `W`, `fx`, `piezas`, `nombres`, `estallido`, `mezclar`), `serie`, `silbido`, `zumbido` |
| `kit/sintes.py` | synthesized sounds: `golpe`, `whoosh`, `clic`, `toc`, `tic`, `cristal`, `rodillo`, `ticks`, `tecla`, `marca` |
