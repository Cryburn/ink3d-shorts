"""Momentos del disquete: python src/canal/disquete/cues.py [--falso]  (ver kit/cues.py)"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'kit'))
from cues import escribir

CUES = {
    # 1 gancho
    'gancho': 'el cd no mato al disquete', 'ganaba': 'le ganaba por mucho',
    # 2 el disco de luz
    'ano85': 'mil novecientos ochenta y cinco', 'disco_luz': 'un disco de luz', 'quinientos': 'mas de quinientos megas',
    'uno_coma': 'uno coma cuatro', 'trescientos': 'necesitabas mas de trescientos',
    # 3 el truco
    'truco': 'el disco tenia truco', 'fabrica': 'venia grabado de fabrica', 'no_guardar': 'no podias guardar nada', 'leerlo': 'solo leerlo',
    # 4 el disquete se borraba
    'cabia_menos': 'el disquete cabia menos', 'se_borraba': 'pero se borraba', 'vaciabas': 'lo vaciabas', 'volvias': 'lo volvias a usar',
    'persiana': 'debajo de la persiana', 'magnetico': 'plastico magnetico', 'casete': 'la cinta de un casete',
    'metias': 'lo metias', 'masticara': 'como si masticara', 'archivo': 'ahi estaba tu archivo',
    # 5 por eso aguantó
    'aguanto': 'por eso aguanto tanto', 'tareas': 'tus tareas', 'partidas': 'tus partidas', 'documento': 'tu primer documento',
    'en_casa': 'se grababan en casa', 'caros': 'caros y lentos',
    # 6 el llavero
    'no_saco': 'no lo saco el disco', 'llavero': 'lo saco el llavero', 'ano2000': 'en el ano dos mil', 'dedo': 'del tamano de tu dedo',
    'ocho': 'ocho megas', 'cinco': 'mas de cinco disquetes', 'tambien': 'tambien se borraba',
    'cajita': 'una cajita llena de disquetes', 'llaves': 'de las llaves',
    # 7 lo más raro
    'raro': 'no es lo mas raro', 'sony': 'sony siguio fabricando', 'ano2011': 'dos mil once',
    'boton': 'el boton de guardar', 'sigue': 'sigue siendo un disquete', 'pregunta': 'llegaste a guardar algo en uno',
}

escribir(CUES, __file__)
