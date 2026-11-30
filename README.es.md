# ink3d-shorts

[English](README.md) · **Español**

Shorts verticales de divulgación en 3D (1080×1920, 60 fps) hechos solo con código. Cada objeto se modela en TypeScript con three.js, se dibuja con contorno de tinta y sombra azul sólida, se anima al ritmo de la voz, lleva música sintetizada y pasa por un revisor automático antes de renderizar un solo fotograma.

Sin Blender, sin metraje de banco, sin muestras de audio. Todo es código.

<p>
  <img src="docs/img/disquete.jpg" alt="Un disquete sobre un piso de madera con una regla de tinta que marca 1987" width="260">
  <img src="docs/img/candado.jpg" alt="Un candado laminado delante de un portón de madera" width="260">
  <img src="docs/img/banco.jpg" alt="Un banquito armado con tornillos y rondanas" width="260">
</p>

## Qué trae

| Pieza | Para qué sirve |
|---|---|
| `src/canal/kit/acabado.tsx` | El acabado: tipos de piso (madera, cuaderno, azulejo, cemento, asfalto, arena), pasada de tinta, sombra sólida, rótulos que entran palabra a palabra, cifras pegadas al objeto y movimientos cortos (`vuelta`, `salto`, `cae`, `meneo`). |
| `src/canal/kit/malla.tsx` | El componente de malla (`Malla`) con aristas de tinta y sombra, y ayudas de geometría: torno (`torno`), caja redondeada (`cajaR`), tubo (`tubo3`) y texturas dibujadas (`lienzo`). |
| `src/canal/kit/piezas.tsx` + `juntas.ts` | Armar objetos con piezas unidas por puntos con nombre (cara contra cara), como la ferretería de verdad: `tabla`, `tornillo`, `rondana`, `tuerca`. La pieza hija sigue a su padre. |
| `src/canal/kit/mundo.tsx` | Movimientos de cámara (`hacerCamara`): punto al que mira, distancia, giro y altura, con viaje a rapidez pareja opcional. |
| `src/canal/kit/fisica.ts` | Física sencilla: caída con rebotes (`caida`), resorte (`resorte`), brinco (`brinco`). |
| `src/canal/kit/efectos.tsx` | Flechas, estelas, aros, vapor, piezas que salen volando. |
| `revisar.mjs` | El revisor. Recorre la escena cada 0,1 s sin renderizar y avisa de objetos cortados por el borde, tomas vacías, piezas que se atraviesan o flotan, rótulos desfasados de la voz, texto debajo de los botones de YouTube y TikTok, volumen y duración. |
| `src/canal/kit/*.py` | El audio: tiempos de cada palabra, momentos, pausas parejas, empalme de frases, música y efectos sintetizados, mezcla a -14 LUFS. |

Ejemplos (en `src/canal/`): `plantilla` (la plantilla mínima de la guía), `banco` (un banco que se arma solo, mudo), `candadolam` (un candado laminado de 43 piezas, mudo), `disquete` y `pluma` (shorts completos con rótulos y tiempos; salen mudos hasta que les pongas voz). Los ejemplos están tal como se hicieron: `pluma` es anterior a algunas reglas del revisor, así que el revisor todavía le encuentra cosas que arreglar. Es un buen sitio para practicar.

## Arranque rápido

Hace falta Node 20 o más nuevo. Para el audio, Python 3.10 o más nuevo (`pip install -r requirements.txt`) y `ffmpeg` en el PATH.

```bash
npm install
npm run studio          # abre Remotion Studio con los ejemplos
npm test                # comprobaciones de juntas y cámara
npm run review banco    # el revisor sobre un ejemplo
npx remotion render Banco out/banco.mp4 --gl=angle
```

En Windows `--gl=angle` es lo seguro para WebGL; en Linux o macOS prueba `--gl=swangle` o quítalo.

## Cómo se hace un short

La guía completa, paso a paso, está en [docs/PIPELINE.es.md](docs/PIPELINE.es.md). En corto:

1. **Guion.** Un objeto, contado desde su parte más tonta hasta el detalle listo en el que nadie se fija.
2. **Voz.** Grábala tú o usa cualquier TTS. Guárdala en `public/<slug>/voice.wav`.
3. **Tiempos de las palabras.** `python src/canal/kit/palabras.py <slug>` escribe `words.json`.
4. **Momentos.** Un `cues.py` ata cada momento a una frase ("cuando la voz dice *el agujerito de la tapa*") y escribe `tiempos.json`. La animación y el sonido leen ese archivo, así que todo va con la voz.
5. **Escena.** Un `.tsx` arma los objetos, la cámara y los rótulos con esos momentos.
6. **Sonido.** Un `sonido.py` pone los efectos en los mismos momentos y mezcla música, voz y efectos.
7. **Revisión.** `node revisar.mjs <slug>` hasta que no quede ningún fallo.
8. **Render.**

## Para agentes de IA

[skill/SKILL.es.md](skill/SKILL.es.md) es un archivo de instrucciones listo para agentes de programación (Claude Code, Codex y otros). Copia la carpeta `skill` a la carpeta de skills de tu agente o pásale la ruta.

## Licencia

Código: [MIT](LICENSE).

El proyecto usa [Remotion](https://www.remotion.dev), que tiene su propia licencia: gratis para particulares, organizaciones sin ánimo de lucro y empresas de hasta 3 empleados (también para uso comercial); las empresas más grandes necesitan una licencia de pago. Lee [la licencia de Remotion](https://github.com/remotion-dev/remotion/blob/main/LICENSE.md) antes de usarlo en una empresa.

Las fuentes (Archivo Black, IBM Plex Mono) se cargan de Google Fonts con licencia SIL Open Font License.
