# Cómo funciona por dentro

[English](HOW-IT-WORKS.md) · **Español**

Una sola idea sostiene todo el proyecto: **la voz es el reloj**. Nada se pone en segundos a mano. Cada animación, rótulo, movimiento de cámara y efecto de sonido cuelga de un momento de la voz ("cuando dice *una bolita de metal*"), así que si regrabas la voz, todo se mueve con ella.

```mermaid
flowchart LR
    G[guion.txt<br/>guion] --> V[voice.wav<br/>tu voz o un TTS]
    V --> P[palabras.py<br/>Whisper + guion]
    G --> P
    P --> W[words.json<br/>cada palabra con su tiempo]
    W --> C[cues.py<br/>momentos con nombre]
    C --> T[tiempos.json]
    T --> E[Escena .tsx<br/>3D, cámara, rótulos]
    T --> S[sonido.py<br/>efectos + música]
    V --> S
    S --> M[mix.wav<br/>-14 LUFS]
    E --> R{revisar.mjs<br/>revisor}
    M --> R
    W --> R
    R -- fallos --> E
    R -- limpio --> O[Render<br/>1080×1920 · 60 fps]
```

## 1. De la voz a los momentos

`palabras.py` pasa la voz por Whisper y saca cuándo empieza y acaba cada palabra. Si además tienes el guion, empareja las dos listas de palabras (`difflib`) y se queda con la escritura del guion y los tiempos de Whisper. Así "treinta y ocho" sigue en letra, los nombres salen bien escritos y las frases de los momentos se copian tal cual del guion.

`cues.py` busca en esas palabras cada frase de tu diccionario `CUES` y escribe `tiempos.json`: para cada momento, cuándo empieza la frase, cuándo acaba y cuándo empieza cada una de sus palabras. Se para si falta una frase o si los momentos van fuera de orden, porque casi siempre significa que encontró la frase equivocada.

## 2. La escena

Una escena es una composición de Remotion: un componente de React que se llama una vez por fotograma. Lee `t = fotograma / 60` y le pregunta a `tiempos.json` dónde está (`S('bolita')`). Ayudas como `ramp`, `win`, `resorte` y `vuelta` convierten "el tiempo desde ese momento" en una posición, un giro o un tamaño.

El 3D corre en three.js a través de `@remotion/three`. Cada fotograma se dibuja por su cuenta, sin arrastrar nada del anterior, así que cualquier fotograma sale igual en cualquier máquina. Eso es lo que deja al revisor y al render saltar directo al fotograma 4.000.

## 3. El acabado de tinta

Todo sale de `Malla`, en `kit/malla.tsx`. Cada objeto se dibuja por capas:

| Capa | Cómo |
|---|---|
| **Relleno** | Color plano en tres tonos (luz, medio, sombra) con un shader propio, no con luz realista. Grano opcional pegado a la superficie. |
| **Contorno** | La misma malla, un poco inflada y dibujada por dentro (`BackSide`). Su grosor va en píxeles de pantalla, así que el contorno se ve igual de cerca que de lejos. |
| **Tinta en las aristas** | Pliegues, juntas y bordes, no solo la silueta, dibujados como líneas gruesas en pantalla (`LineSegments2`). |
| **Sombra** | La misma malla aplastada contra el piso en la dirección de la luz, en azul marino sólido y con borde nítido. Un stencil evita que dos sombras encimadas se oscurezcan el doble. |

Un temblor opcional de dibujo a mano mueve juntos relleno, contorno, aristas y sombra en la pantalla, a saltos y no en cada fotograma. Los pisos (madera, cuaderno, azulejo, cemento, asfalto, arena) son texturas pintadas en un lienzo por código, con grano, manchas y juntas de tinta.

## 4. Objetos hechos de piezas

`kit/piezas.tsx` trata un objeto como lo haría una fábrica. Cada pieza tiene puntos con nombre: un lugar de su superficie y hacia dónde mira esa cara. `Unir` encara un punto de la hija con un punto del padre, cara contra cara, con una distancia (`separa`) y un giro (`giro`) opcionales. Un tornillo que entra es solo `separa` que baja mientras `giro` sube. Las hijas viven dentro del grupo del padre, así que cuando el padre se mueve, todo lo que lleva pegado se mueve con él.

Cada pieza lleva su nombre, si se apoya en algo (`apoyo`), si va suelta (`suelta`) y qué puede atravesar (`atraviesa`). El revisor usa todo eso.

## 5. El sonido

Todos los sonidos se sintetizan con numpy en `kit/sintes.py`, así que no hay muestras de audio. Incluye notas atadas a Re mayor, golpes, whooshes, clics, cristal, tics y rodar. `sonido.py` pone los efectos en los mismos momentos que la animación. Debajo va una música suave de colchón, teclas y bajo, con una vuelta de cuatro acordes que eliges tú. La música va 18 LU por debajo de la voz y se aparta otros 6 dB mientras alguien habla. Después mide el volumen con la norma BS.1770 y limita los picos reales hasta dejarlo en -14 LUFS. Lo que suena después del último fotograma se dobla sobre el principio, para que el short dé la vuelta sin salto.

## 6. El revisor

`revisar.mjs` revisa un short **sin renderizarlo**. Empaqueta la escena con esbuild y cambia Remotion y el lienzo 3D por dobles. Cada 0,1 s recorre el árbol de React y proyecta cada objeto con la propia cámara de la escena. Con eso mide:

- objetos cortados por el borde, demasiado chicos o debajo de los botones de las apps
- tomas sin ningún objeto entero, o más de 2 s sin que nada se mueva
- frases en las que no pasa nada nuevo en pantalla
- rótulos que se encienden desfasados de la voz, o que se van antes de poder leerlos
- cifras en pantalla que la voz no dice
- piezas que se atraviesan o que flotan en el aire
- volumen, pico real y duración de la mezcla

FALLO hay que arreglarlo. AVISO hay que mirarlo y decidir. Todas las tolerancias son constantes con nombre arriba del archivo.
