"""Momentos de la pluma: python src/canal/pluma/cues.py [--falso]  (ver kit/cues.py)"""
import pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / 'kit'))
from cues import escribir

CUES = {
    # 1 el popote con tinta
    'gancho': 'si a un popote', 'tinta0': 'le metes tinta', 'ya_tienes': 'ya tienes una pluma',
    'escurre': 'la tinta escurre por la punta', 'dedos': 'te mancha los dedos',
    # 2 la punta de bola
    'bolita': 'una bolita de metal', 'alfiler': 'la cabeza de un alfiler', 'escribes': 'cuando escribes gira',
    'abajo': 'abajo se moja de tinta', 'papel': 'la deja en el papel', 'n_punta': 'esa es la punta de bola',
    'biro': 'laszlo biro la patento', 'ano38': 'treinta y ocho',
    # 3 tinta espesa y respiradero
    'aguada': 'la tinta aguada', 'alrededor': 'alrededor de la bolita', 'espesa': 'una tinta espesa', 'miel': 'como miel',
    'baja_gira': 'solo baja cuando la bola gira', 'atora': 'la tinta espesa se atora', 'vacio': 'queda un vacio',
    'jala': 'la jala para atras', 'hoyito': 'un hoyito en el cuerpo', 'aire': 'entra aire', 'empuja': 'empuja la tinta',
    'n_resp': 'ese es el respiradero',
    # 4 tapa, seis lados, clip
    'destapada': 'la dejas destapada', 'seca': 'la punta se seca', 'tapa': 'le haces una tapa',
    'rueda': 'se te rueda de la mesa', 'se_cae': 'y se cae', 'seis': 'le das seis lados',
    'transparente': 'la haces transparente', 'cuanta': 'cuanta tinta te queda',
    'sale': 'la tapa se sale', 'pierde': 'y se pierde', 'pestana': 'le pones una pestana', 'n_clip': 'ese es el clip',
    # 5 el agujerito de la tapa
    'ahora': 'ahora si tu pluma funciona', 'muerde': 'muerde la tapa', 'traga': 'se la traga',
    'garganta': 'atorada en la garganta', 'paso': 'el paso del aire', 'agujerito': 'el agujerito de la punta',
    'deja_pasar': 'deja pasar aire mientras', 'ano93': 'noventa y tres', 'norma': 'una norma pide',
    'ninos': 'que usan los ninos', 'grandes': 'tan grandes que no', 'n_agujero': 'ese es el agujero de seguridad',
    'por_eso': 'por eso esta ahi', 'un_hoyo': 'unas tapas tienen un hoyo', 'varios': 'otras tienen varios',
    'ninguno': 'no tienen ninguno', 'permiso': 'no es permiso para morderla', 'cuerpo': 'el del cuerpo',
    'no_baja': 'la tinta no baja',
}

escribir(CUES, __file__)
