# How it works

**English** · [Español](COMO-FUNCIONA.md)

One idea holds the whole project together: **the voice is the clock**. Nothing is placed in seconds by hand. Every animation, caption, camera move and sound effect hangs off a moment in the voice ("when it says *a tiny metal ball*"), so re-recording the voice moves everything with it.

```mermaid
flowchart LR
    G[guion.txt<br/>script] --> V[voice.wav<br/>your voice or TTS]
    V --> P[palabras.py<br/>Whisper + script]
    G --> P
    P --> W[words.json<br/>every word with its time]
    W --> C[cues.py<br/>named moments]
    C --> T[tiempos.json]
    T --> E[Scene .tsx<br/>3D, camera, captions]
    T --> S[sonido.py<br/>effects + music]
    V --> S
    S --> M[mix.wav<br/>-14 LUFS]
    E --> R{revisar.mjs<br/>reviewer}
    M --> R
    W --> R
    R -- failures --> E
    R -- clean --> O[Render<br/>1080×1920 · 60 fps]
```

## 1. From voice to moments

`palabras.py` runs Whisper on the voice to get a start and end time for every word. If you also have the script, it lines up both word lists (`difflib`) and keeps the script's spelling with Whisper's timing. That way "nineteen thirty-eight" stays in letters, names come out right, and you can copy cue phrases straight from the script.

`cues.py` searches those words for each phrase in your `CUES` dictionary and writes `tiempos.json`: for each moment, when the phrase starts, when it ends, and when each of its words starts. It stops if a phrase is missing or if the moments are out of order, because that almost always means it matched the wrong sentence.

## 2. The scene

A scene is a Remotion composition: a React component that gets called once per frame. It reads `t = frame / 60` and asks `tiempos.json` where it is (`S('bolita')`). Helpers such as `ramp`, `win`, `resorte` and `vuelta` turn "time since that moment" into a position, a turn or a scale.

The 3D runs on three.js through `@remotion/three`. Each frame is drawn on its own, with no state carried over, so any frame renders the same on any machine. That is what lets the reviewer and the renderer jump straight to frame 4,000.

## 3. The ink look

Everything comes from `Malla` in `kit/malla.tsx`. Each object is drawn in three layers:

| Layer | How |
|---|---|
| **Fill** | Flat color in three tones (lit, half, shadow) from a custom shader, not realistic lighting. Optional grain stuck to the surface. |
| **Outline** | The same mesh, slightly inflated and drawn from the inside (`BackSide`). Its thickness is set in screen pixels, so the outline looks the same near or far. |
| **Ink lines on edges** | Folds, joints and borders, not only the silhouette, drawn as thick screen-space lines (`LineSegments2`). |
| **Shadow** | The same mesh flattened onto the floor along the light direction, in solid navy blue with a crisp edge. A stencil keeps two overlapping shadows from doubling up. |

An optional hand-drawn wobble moves fill, outline, edges and shadow together in screen space, in steps rather than every frame. Floors (wood, notebook, tile, concrete, asphalt, sand) are textures painted on a canvas in code, with grain, stains and ink seams.

## 4. Objects built from parts

`kit/piezas.tsx` treats an object the way a factory does. Each part has named points: a place on its surface and the direction that face points. `Unir` lines up a child's point against a parent's point, face to face, with an optional gap (`separa`) and turn (`giro`). A screw being driven is just `separa` shrinking while `giro` grows. Children live inside their parent's group, so when the parent moves, everything attached moves with it.

Parts carry their name, whether they rest on something (`apoyo`), whether they're loose (`suelta`) and what they're allowed to pass through (`atraviesa`). The reviewer uses all of that.

## 5. Sound

Every sound is synthesized with numpy in `kit/sintes.py`, so there are no audio samples. It covers notes locked to D major, thuds, whooshes, clicks, glass pings, ticks and rolling. `sonido.py` lays effects on the same moments as the animation. It writes a soft music bed of pad, keys and bass from a four-chord loop you choose. The music sits 18 LU under the voice and ducks a further 6 dB while someone is speaking. Then it measures loudness to the BS.1770 standard and limits true peaks, landing on -14 LUFS. Whatever rings past the last frame is folded back onto the start, so the short loops without a bump.

## 6. The reviewer

`revisar.mjs` checks a short **without rendering it**. It bundles the scene with esbuild and swaps Remotion and the 3D canvas for stand-ins. Every 0.1 s it walks the React tree and projects each object through the scene's own camera. From that it measures:

- objects cut by the frame edge, too small, or under the app buttons
- shots with no complete object, or more than 2 s with nothing moving
- sentences where nothing new happens on screen
- captions that light up out of sync with the voice, or vanish before anyone could read them
- numbers on screen that the voice doesn't say
- parts that pass through each other or float in the air
- loudness, true peak and length of the mix

FALLO means it must be fixed. AVISO means look at it and decide. All tolerances are named constants at the top of the file.
