"""Momentos de un vídeo atados a frases de la voz: escribe tiempos.json (lo leen la animación y el sonido).

Cada vídeo trae su cues.py con el diccionario CUES y llama a escribir(CUES, __file__). Desde la carpeta del estudio:
    python src/canal/<slug>/cues.py [--falso]
--falso: sin voz todavía, reparte el guion a 3,75 palabras por segundo para poder montar y sacar fotogramas.
Cada momento es frase o (frase, n): la n-ésima vez que se dice. Una frase que no aparece para el script.
"""
import json, pathlib, re, sys, unicodedata


def norm(w):
    w = "".join(c for c in unicodedata.normalize("NFD", w.lower()) if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", w)


def escribir(CUES, archivo):
    D = pathlib.Path(archivo).parent
    if '--falso' in sys.argv:
        toks = " ".join((D / f'../../../public/{D.name}/guion.txt').read_text(encoding='utf-8').split()).split()
        words = [{'w': re.sub(r'[.,?!:;¿¡]', '', t), 's': round(i / 3.75, 3), 'e': round((i + 0.85) / 3.75, 3)} for i, t in enumerate(toks)]
    else:
        words = json.loads((D / 'words.json').read_text(encoding='utf-8'))
    # words.json lleva las palabras del guion (kit/palabras.py las saca de la voz): las frases van como en el guion, sin cifras
    seq = [norm(w['w']) for w in words]
    out, malos = {}, []
    for key, spec in CUES.items():
        frase, n = spec if isinstance(spec, tuple) else (spec, 1)
        f = [norm(x) for x in frase.split()]
        hits = [i for i in range(len(seq) - len(f) + 1) if seq[i:i + len(f)] == f]
        if len(hits) < n:
            malos.append(f"{key}: '{frase}' sale {len(hits)} veces")
            continue
        i = hits[n - 1]
        out[key] = {'s': words[i]['s'], 'e': words[i + len(f) - 1]['e'], 'w': [words[j]['s'] for j in range(i, i + len(f))]}
    if malos:
        sys.exit("frases que no están en la voz:\n" + "\n".join(malos))
    out['fin'] = {'s': words[-1]['e'], 'e': words[-1]['e'], 'w': []}
    # orden: cada momento debe ir después del anterior (si no, la frase elegida es otra)
    ks = list(CUES)
    fuera = [f"{a} > {b}" for a, b in zip(ks, ks[1:]) if out[a]['s'] > out[b]['s']]
    if fuera:
        sys.exit("momentos fuera de orden: " + ", ".join(fuera))
    (D / 'tiempos.json').write_text(json.dumps(out, ensure_ascii=False) + "\n", encoding='utf-8')
    print(f"{D.name}: {len(out)} momentos, fin {out['fin']['s']:.1f} s")
