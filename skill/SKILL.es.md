---
name: ink3d-shorts
description: Hacer o editar shorts verticales de divulgación en 3D con el kit ink3d-shorts (Remotion + three.js, objetos modelados en código, contorno de tinta, sonido sintetizado, revisor automático). Usar cuando se pida un short sobre un objeto, una escena nueva, arreglar lo que marca el revisor o renderizar.
---

# ink3d-shorts

[English](SKILL.md)

Estás en un proyecto ink3d-shorts. Lee `docs/PIPELINE.es.md` una vez antes del primer cambio: ahí están los comandos y dónde va cada archivo.

## Orden de trabajo

1. **Guion** → `public/<slug>/guion.txt`. Fórmula: construir el objeto desde su versión más tonta, una parte por cada problema, y cerrar en el detalle chico en el que nadie se fija. Se abre con el objeto en segunda persona. Cada parte se nombra al aparecer. De 60 a 120 s. El cierre vuelve a la primera frase.
2. **Voz** → `public/<slug>/voice.wav`, la pone el usuario. No generes ni clones una voz salvo que el usuario lo pida y tenga los derechos. Sin voz, usa `python src/canal/<slug>/cues.py --falso`.
3. **Tiempos de las palabras** → `python src/canal/kit/palabras.py <slug> <idioma>`. Enséñale al usuario las palabras que Whisper pudo oír mal.
4. **Momentos** → `src/canal/<slug>/cues.py` (copia el de `pluma`). Cada momento es una frase que dice la voz. Córrelo y arregla las frases que no encuentre.
5. **Escena** → `src/canal/<slug>/<Nombre>.tsx` (parte de `plantilla` o de `banco`). Regístrala en `src/Root.tsx` con `fps 60, 1080×1920` y `defaultProps={{ mudo: true }}` hasta que haya mezcla.
6. **Sonido** → `src/canal/<slug>/sonido.py` (copia el de `pluma`) y córrelo.
7. **Revisión** → `node revisar.mjs <slug>` hasta que no quede ninguna línea FALLO. Lee cada AVISO: arréglalo o explícale al usuario por qué se queda.
8. **Render** solo cuando lo pida el usuario: `npx remotion render <Nombre> out/<slug>.mp4 --gl=angle --props='{"mudo":false}'`.

## Reglas de las escenas

- Todo se mide con `S('momento')`, `E('momento')` y `W('momento', i)` de `tiempos(TJ)`. Nunca segundos a mano.
- Los objetos nunca se quedan quietos. Cuando la voz habla de uno, se levanta, da una vuelta (`vuelta`) y hace su gesto propio.
- Cada objeto en su sitio natural (cocina, taller, escritorio). El piso cambia con `tramos` y se viaja entre sitios con la cámara.
- Modelos a tamaño real y con piezas reales. Para la ferretería, `Parte`, `Unir` y puntos con nombre de `kit/piezas.tsx`; cada pieza con su `nombre` único. El fondo, envuelto en `<Decorado>`.
- El detalle sale de la tinta y de texturas dibujadas (`lienzo`), no de más cajas.
- Rótulos: solo palabras clave. Las cifras, pegadas a su objeto con `Cifras`.
- El protagonista, fuera de los 420 px de abajo y de la columna de botones de la derecha.
- No cambies los valores por defecto del kit para arreglar una escena. Lo que cambia el acabado va como opción que se activa, para que las escenas viejas no cambien.

## Comprobar el trabajo

- `npm run typecheck` después de cada cambio en una escena.
- `npm test` después de tocar `kit/juntas.ts` o `kit/mundo.tsx`.
- `python src/canal/kit/hoja.py <Nombre> <slug> <momento> ...` y mirar la hoja antes de decir que una toma funciona.
- Nunca aflojes una tolerancia del revisor para que pase una escena. Si una comprobación está mal, dilo y que decida el usuario.

## Mapa del kit

| Archivo | Lo principal |
|---|---|
| `kit/base.ts` | `tiempos`, `FPS`, curvas (`io`, `oc`, `ic`), `ramp`, `win`, `lerp`, colores (`mix`, `azul`, `rojo`, `lima`) |
| `kit/acabado.tsx` | `Escenario`, `Pieza`, `Rotulos`, `Cifras`, `Ano`, `vuelta`, `salto`, `cae`, `meneo`, `tiembla`, `Tramo`/`Suelo` |
| `kit/malla.tsx` | `Malla`, `torno`, `cajaR`, `tubo3`, `lienzo`, `G` (geometrías básicas) |
| `kit/piezas.tsx` | `Parte`, `Unir`, `Decorado`, `tabla`, `tornillo`, `rondana`, `tuerca`, `provisional` |
| `kit/mundo.tsx` | `hacerCamara`, `Toma`, `FOV`, `Cielo`, `Nubes`, `Pasto` |
| `kit/fisica.ts` | `caida`, `resorte`, `brinco` |
| `kit/efectos.tsx` | `Flecha`, `Estela`, `Aro`, `Punto`, `Vapor`, `chorro`, `vuela`, `Suelta` |
| `kit/sonido.py` | `Corto` (`S`, `W`, `fx`, `piezas`, `nombres`, `estallido`, `mezclar`), `serie`, `silbido`, `zumbido` |
| `kit/sintes.py` | sonidos sintetizados: `golpe`, `whoosh`, `clic`, `toc`, `tic`, `cristal`, `rodillo`, `ticks`, `tecla`, `marca` |
