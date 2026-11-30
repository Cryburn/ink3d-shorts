# Cómo se hace un short, paso a paso

[English](PIPELINE.md) · **Español**

Todos los comandos se corren desde la carpeta del proyecto. `<slug>` es el nombre de la carpeta del short (`pluma`, `disquete`...). Cada short vive en dos sitios:

```
src/canal/<slug>/   Escena.tsx, cues.py, sonido.py, words.json, tiempos.json, revisar.json (opcional)
public/<slug>/      voice.wav, mix.wav, guion.txt   (no se suben: son tu audio)
```

Lo más rápido para empezar es copiar un ejemplo: `plantilla` para lo mínimo, `banco` para una pieza muda con piezas unidas, `pluma` para un short completo.

## 1. Guion

La fórmula que mejor funciona es **construir el objeto**: se empieza por la versión más tonta de la cosa y se le agrega una parte cada vez, y cada parte resuelve un problema de la versión anterior. "Si a un popote le metes tinta, ya tienes una pluma. Pero la tinta escurre por la punta..." y así hasta el detalle chico en el que nadie se fija (el agujerito de la tapa).

La segunda fórmula es **el mito**: algo que todo el mundo cree ("el CD mató al disquete") y la historia de verdad.

Reglas para que no se vayan:

- Se abre con el objeto, en segunda persona. Sin saludo ni "hoy vamos a ver".
- Una idea por frase. Frases cortas.
- Cada parte se nombra cuando aparece ("esa es la punta de bola"). Los nombres pasan a rótulo.
- Fechas y cifras van en pantalla, pegadas al objeto al que pertenecen.
- El cierre vuelve al principio, para que el final enganche con el inicio cuando el short se repite.
- De 60 a 120 segundos.

Guarda el texto tal cual en `public/<slug>/guion.txt`.

## 2. Voz

Vale cualquier voz: grabada por ti, un TTS o una voz clonada sobre la que tengas derechos. Exporta un WAV a `public/<slug>/voice.wav`.

Luego saca los tiempos de cada palabra:

```bash
python src/canal/kit/palabras.py <slug> es     # código de idioma, por defecto "es"
```

Esto escribe `src/canal/<slug>/words.json` (`w` palabra, `s` inicio, `e` final, `p` puntuación). Si existe `public/<slug>/guion.txt`, las palabras salen escritas como en tu guion (cifras en letra, nombres bien puestos) con los tiempos de Whisper, así que las frases de los momentos se copian tal cual del guion. Sin guion, salen como las oyó Whisper (a veces en cifras, como "1938"), y las frases de los momentos tienen que ir igual.

Herramientas de voz opcionales:

| Script | Para qué |
|---|---|
| `kit/pausas.py` | `SLUG=<slug> python src/canal/kit/pausas.py 0.55` deja una pausa pareja al final de cada frase y corre `words.json` a la par. Solo corta donde hay silencio de verdad. |
| `kit/empalme.py` | Cambia una frase de la toma larga por la misma frase de otra toma, cortando en los silencios. |
| `kit/pegar_fijo.py` | Lo mismo con tiempos fijos, para cuando `empalme.py` se equivoca de silencio. |
| `kit/oir.py` | Transcribe la voz alrededor de un momento, para comprobar una palabra. |

**¿Aún sin voz?** Corre `python src/canal/<slug>/cues.py --falso`: reparte `guion.txt` a 3,75 palabras por segundo para poder animar y sacar fotogramas antes de grabar.

## 3. Momentos

`src/canal/<slug>/cues.py` tiene un diccionario de momentos. Cada momento es una frase que dice la voz:

```python
CUES = {
    'gancho': 'si a un popote',
    'bolita': 'una bolita de metal',
    'n_punta': 'esa es la punta de bola',
    'tapa2': ('la tapa', 2),      # la segunda vez que dice "la tapa"
}
```

```bash
python src/canal/<slug>/cues.py
```

Escribe `tiempos.json` y se para si una frase no está en la voz o si los momentos van fuera de orden. De aquí en adelante la escena y el sonido usan nombres de momento, nunca segundos: si regrabas la voz, vuelves a correr `palabras.py` y `cues.py` y todo se mueve con ella.

## 4. Escena

Una escena es un componente de React. La plantilla mínima está en `src/canal/plantilla/Plantilla.tsx` (composición `Plantilla`); es la misma que trae la [guía en inglés](PIPELINE.md#4-scene). Lo importante:

- `const { S, DUR, FRAMES } = tiempos(TJ)`: `S('bolita')` es el segundo en que la voz empieza a decir "una bolita de metal".
- Una toma de cámara (`Toma`) son seis números: a dónde mira (x, y, z), a qué distancia, y desde qué giro y altura en grados. `hacerCamara(tomaInicial, [[inicio, duración, tomaNueva], ...], duraciónTotal, vivo, pareja)` arma los movimientos.
- `Escenario` pone el fondo, el piso (`tramos`), la tinta, la sombra y el audio (si no está `mudo`).
- `Pieza` es una malla con el acabado; `vuelta`, `salto`, `cae` y `meneo` son movimientos listos.

Regístrala en `src/Root.tsx` y abre `npm run studio`. Corre `node revisar.mjs plantilla` para ver el revisor trabajando: la plantilla es demasiado simple a propósito, y el revisor avisa de una toma en la que nada se mueve y de una frase sin nada nuevo en pantalla.

**Objetos hechos de piezas.** Para todo lo que tenga tornillos, tapas o bisagras, usa `piezas.tsx`. Cada pieza (`Def`) tiene malla, color y puntos con nombre. `Unir` pone un punto de la hija sobre un punto del padre, cara contra cara:

```tsx
<Parte def={TABLA} nombre="tabla" pos={[0, 1, 0]}>
  <Unir en={TABLA.puntos.agujero} con={TORNILLO.puntos.asiento} separa={falta} giro={vueltas}>
    <Parte def={TORNILLO} nombre="tornillo" atraviesa={['pata']} />
  </Unir>
</Parte>
```

La hija sigue al padre, así que nunca se coloca a mano. Dale a cada pieza un `nombre` único: el revisor lo usa para encontrar piezas que se atraviesan o flotan. Envuelve el fondo (paredes, un portón, una mesa) en `<Decorado>` para que el revisor no lo tome por el protagonista.

**Reglas de estilo:**

- Los objetos nunca se quedan quietos. Cuando la voz habla de uno, se levanta, da una vuelta entera y hace su gesto propio (se abre una tapa, parpadea un LED).
- Cada objeto en su sitio natural: una licuadora en la encimera de una cocina, una llanta en un taller, una pluma en un escritorio. Se puede cambiar de piso por el camino (`tramos` por x) y de sitio con un movimiento de cámara.
- Modelos a tamaño real y con sus piezas de verdad. El detalle sale de la tinta y de texturas dibujadas, no de meter más cajas.
- Rótulos: pocas palabras clave, no la frase entera. Las cifras, pegadas al objeto.
- Lo importante, lejos de los 420 px de abajo y del borde derecho: ahí ponen sus botones las apps.

## 5. Sonido

`src/canal/<slug>/sonido.py` pone los efectos en los mismos momentos y lo mezcla todo:

```python
from sonido import Corto, M, serie, silbido
k = Corto(__file__, "<slug>", grados=(0, 5, 3, 4))   # vuelta de cuatro acordes en Re mayor
S, W, fx = k.S, k.W, k.fx
k.piezas({"bolita": S("bolita"), "tapa": S("tapa")}, chicas=("bolita",))  # cada pieza nueva cae con clic o con golpe
fx(S("se_cae") + 0.2, M.golpe(), -16)                 # tiempo, sonido, nivel en dB
k.mezclar()
```

```bash
python src/canal/<slug>/sonido.py
```

Escribe `public/<slug>/mix.wav` a -14 LUFS, con la música que se aparta cuando habla la voz y la cola doblada sobre el principio para que la vuelta no se note. Todos los sonidos (`golpe`, `whoosh`, `clic`, `toc`, `tic`, `cristal`, `rodillo`...) se sintetizan en `kit/sintes.py`.

## 6. Revisión

```bash
node revisar.mjs <slug>              # todo
node revisar.mjs <slug> --piezas     # solo piezas que se atraviesan o flotan
node revisar.mjs <slug> --medidas    # los números en crudo
```

Recorre la escena cada 0,1 s sin renderizar. FALLO hay que arreglarlo; AVISO hay que mirarlo y decidir. Con `src/canal/<slug>/revisar.json` le dices de qué objeto habla cada momento:

```json
{ "sujetos": { "bolita": ["Pluma"], "tapa": ["Tapa"] }, "nombres": { "Pluma": "la pluma" } }
```

Las tolerancias están arriba de `revisar.mjs` (`MARGEN`, `UI_ABAJO`, `SINC`...). Las zonas de los botones de las apps son aproximadas: ajústalas si mides las tuyas.

Para mirar fotogramas a ojo: `python src/canal/kit/hoja.py <Composición> <slug> bolita tapa+0.5` hace una hoja de contactos con esos momentos en `out/fotos`.

## 7. Render

```bash
npx remotion render <Composición> out/<slug>.mp4 --gl=angle --props='{"mudo":false}'
```
