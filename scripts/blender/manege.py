"""Les pièces des manèges de la fête, là où l'enfant joue : l'auto tamponneuse et sa barrière, le
trampoline, les chaises volantes, les miroirs du palais des glaces."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from atelier import *  # noqa: E402,F403

MODELES = {}
QUART = math.pi / 2


def couleurs():
    return dict(
        creme=peinture('creme', 0xFFF3DC, 0xE3C9A4, 0xFFFDF4, force=0.35),
        rouge=peinture('rouge', 0xF0584E, 0xB8363C, 0xFF8D74, force=0.45),
        bleu=peinture('bleu', 0x3E8EDB, 0x2A5FAE, 0x7CC3F5, force=0.45),
        or_=peinture('or', 0xF8C545, 0xCB8A22, 0xFFE795, force=0.5),
        metal=peinture('metal', 0xAEB6C4, 0x7C8496, 0xE4EAF2, force=0.4),
        gomme=peinture('gomme', 0x45405A, 0x2C2840, 0x6D6886, force=0.5),
        ampoule=peinture('ampoule', 0xFFF2B8, 0xFFDF7A, 0xFFFBE4, force=0.2, bords=0),
        bois=peinture('bois', 0xA8693C, 0x6E3F25, 0xD49A5E, 'bois', 0.8, axe=0),
    )


MODELES['auto-tamponneuse'] = lambda: auto()


def auto():
    neuf(31)
    c = couleurs()
    # Cuite presque blanche : le jeu lui donne sa couleur.
    laque = peinture('laque', 0xF1F1F1, 0xB4B0BC, 0xFFFFFF, force=0.35, bords=0.5)
    sombre = peinture('sombre', 0x4B3A4E, force=0.4, bords=0)
    siege = peinture('siege', 0x7A4A3A, 0x55302A, 0xA66A50, force=0.5)
    o = []
    o.append(anneau(c['gomme'], 1.0, 0.17, (0, 0, 0.27), cotes=36, petits=10, taille=(0.78, 1.08, 1)))
    o.append(anneau(c['metal'], 1.0, 0.045, (0, 0, 0.44), cotes=36, petits=6, taille=(0.74, 1.03, 1)))
    o.append(tournage(laque, [(0, 0.12), (0.93, 0.14), (1.0, 0.28), (0.98, 0.46), (0.88, 0.62), (0.7, 0.7), (0.0, 0.71)], cotes=32, taille=(0.74, 1.03, 1)))
    # Le capot, bombé, et sa bande claire ; les ailes au-dessus des phares.
    o.append(boule(laque, 1, (0, -0.52, 0.6), taille=(0.5, 0.47, 0.3), cotes=22))
    o.append(boule(c['creme'], 1, (0, -0.525, 0.606), taille=(0.13, 0.475, 0.302), cotes=16))
    for x in (-1, 1):
        o.append(boule(laque, 1, (x * 0.42, -0.62, 0.52), taille=(0.2, 0.32, 0.2), cotes=14))
        o.append(boule(c['ampoule'], 0.105, (x * 0.42, -0.9, 0.53), taille=(1, 0.6, 1), cotes=12))
        o.append(anneau(c['metal'], 0.11, 0.025, (x * 0.42, -0.88, 0.53), (QUART, 0, 0), cotes=14, petits=5))
    # L'habitacle, son siège et son dossier rond.
    o.append(boule(sombre, 1, (0, 0.17, 0.68), taille=(0.47, 0.5, 0.09), cotes=18))
    o.append(boite(siege, (0.72, 0.44, 0.16), (0, 0.36, 0.74), arrondi=0.07, segments=3))
    o.append(boite(laque, (0.98, 0.24, 0.78), (0, 0.73, 0.88), (-0.14, 0, 0), arrondi=0.11, segments=4))
    o.append(boite(siege, (0.76, 0.12, 0.52), (0, 0.61, 0.95), (-0.14, 0, 0), arrondi=0.055, segments=3))
    o.append(plaque(c['or_'], etoile_contour(0.2, 0.5), 0.06, (0, 0.9, 0.9), (-0.14, 0, 0), arrondi=0.015, segments=1))
    # Le volant.
    o.append(tube(c['metal'], 0.032, 0.42, (0, -0.2, 0.83), (0.75, 0, 0), cotes=8))
    o.append(anneau(c['rouge'], 0.18, 0.034, (0, -0.06, 0.98), (0.75, 0, 0), cotes=18, petits=7))
    # La perche et son fanion.
    o.append(tube(c['metal'], 0.028, 1.7, (0, 0.86, 1.55), cotes=8))
    o.append(boule(c['or_'], 0.075, (0, 0.86, 2.42), cotes=12))
    o.append(plaque(laque, [(0, 0.17), (0.52, 0.0), (0, -0.17)], 0.03, (0.02, 0.86, 2.18), arrondi=0.008, segments=1))
    finir('auto-tamponneuse', {'auto': (o, (0, 0, 0))}, texture=1024, teintes=('laque',), rugosite=0.45)


MODELES['barriere-autos'] = lambda: barriere()


def barriere():
    neuf(37)
    c = couleurs()
    toile = peinture('toile', 0xF1F1F1, 0xB9B4C0, 0xFFFFFF, force=0.35, bords=0.4)
    m = [boite(c['bois'], (2.0, 0.3, 0.34), (0, 0.05, 0.17), arrondi=0.03),
         boite(toile, (1.97, 0.36, 0.34), (0, -0.06, 0.52), arrondi=0.15, segments=4),
         boite(c['creme'], (2.0, 0.34, 0.1), (0, 0.04, 0.78), arrondi=0.04)]
    m += [boule(c['or_'], 0.045, (x, -0.245, 0.52), taille=(1, 0.5, 1), cotes=8) for x in (-0.6, 0, 0.6)]
    p = [boite(c['creme'], (0.44, 0.44, 0.2), (0, 0, 0.1), arrondi=0.04),
         tube(c['rouge'], 0.13, 3.0, (0, 0, 1.6), r2=0.1, cotes=14),
         anneau(c['or_'], 0.13, 0.035, (0, 0, 0.32), cotes=14, petits=6),
         anneau(c['or_'], 0.11, 0.03, (0, 0, 2.9), cotes=14, petits=6),
         tube(c['or_'], 0.2, 0.08, (0, 0, 3.12), r2=0.26, cotes=14),
         boule(c['ampoule'], 0.24, (0, 0, 3.36), cotes=16),
         tube(c['rouge'], 0.28, 0.2, (0, 0, 3.62), r2=0.04, cotes=14),
         boule(c['or_'], 0.06, (0, 0, 3.75), cotes=10)]
    finir('barriere-autos', {'module': (m, (0, 0, 0)), 'poteau': (p, (0, 0, 0))}, texture=512, teintes=('toile',))


MODELES['trampoline-jeu'] = lambda: trampoline()


def trampoline():
    neuf(41)
    c = couleurs()
    noir = peinture('toile', 0x3B4270, 0x272C52, 0x5B66A0, force=0.5, bords=0)
    cadre = []
    cadre.append(anneau(c['metal'], 2.25, 0.07, (0, 0, 0.95), cotes=40, petits=7))
    cadre.append(anneau(c['metal'], 2.0, 0.05, (0, 0, 0.07), cotes=32, petits=6))
    for i in range(8):
        a = i / 8 * math.tau + 0.2
        p = (math.cos(a), math.sin(a))
        cadre.append(tuyau(c['metal'], [(p[0] * 2.0, p[1] * 2.0, 0.05), (p[0] * 2.24, p[1] * 2.24, 0.95)], 0.055, cotes=8))
    # Le bourrelet : des quartiers de deux couleurs, bombés.
    n = 12
    for i in range(n):
        a0, a1 = i / n * math.tau, (i + 1) / n * math.tau - 0.015
        pts, faces, k = [], [], 5
        prof = [(1.86, 0.955), (1.9, 1.035), (2.08, 1.07), (2.28, 1.045), (2.36, 0.95)]
        for q in range(5):
            a = a0 + (a1 - a0) * q / 4
            pts += [(r * math.cos(a), r * math.sin(a), z) for r, z in prof]
        for q in range(4):
            faces += [(q * k + j, (q + 1) * k + j, (q + 1) * k + j + 1, q * k + j + 1) for j in range(k - 1)]
            faces.append((q * k + 4, (q + 1) * k + 4, (q + 1) * k, q * k))
        faces += [tuple(range(k)), tuple(range(4 * k + k - 1, 4 * k - 1, -1))]
        cadre.append(maillage(c['rouge'] if i % 2 else c['creme'], pts, faces))
        a = (a0 + a1) / 2
        cadre.append(plaque(c['or_'], etoile_contour(0.12, 0.5), 0.03, (2.09 * math.cos(a), 2.09 * math.sin(a), 1.075), (-QUART, 0, a + QUART), arrondi=0))
    # L'échelle, devant.
    for x in (-0.3, 0.3):
        cadre.append(tuyau(c['bleu'], [(x, -2.75, 0.03), (x, -2.36, 1.0)], 0.045, cotes=8))
    for z in (0.28, 0.56, 0.84):
        cadre.append(boite(c['bois'], (0.66, 0.2, 0.06), (0, -2.75 + z * 0.4, z), arrondi=0.02))
    # Des cercles serrés : dans le jeu, la toile se creuse quand on retombe dessus.
    toile = [tournage(noir, [(1.9 * k / 9, 0.965) for k in range(10)], cotes=40), plaque(c['or_'], etoile_contour(0.62, 0.5), 0.02, (0, 0, 0.99), (-QUART, 0, 0), arrondi=0)]
    toile.append(anneau(c['creme'], 1.5, 0.03, (0, 0, 0.97), cotes=36, petits=4, taille=(1, 1, 0.5)))
    finir('trampoline-jeu', {'cadre': (cadre, (0, 0, 0)), 'toile': (toile, (0, 0, 0.955))}, texture=1024)


MODELES['chaises-jeu'] = lambda: chaises()


def chaises():
    neuf(43)
    c = couleurs()
    base = []
    base.append(tournage(c['bois'], [(0, 0.0), (4.3, 0.0), (4.3, 0.22), (3.9, 0.24), (3.9, 0.46), (0, 0.46)], cotes=36))
    base.append(anneau(c['or_'], 4.28, 0.05, (0, 0, 0.23), cotes=36, petits=5))
    base.append(tournage(c['creme'], [(0, 0.46), (1.25, 0.46), (1.3, 0.62), (1.05, 0.8), (0.95, 2.4), (1.12, 2.62), (0.7, 2.85), (0.5, 3.3), (0.42, 9.6), (0.75, 9.95), (0, 10.0)], cotes=20))
    for z, r in ((0.7, 1.24), (2.62, 1.14), (3.05, 0.64), (6.2, 0.47), (9.5, 0.46)):
        base.append(anneau(c['or_'], r, 0.07, (0, 0, z), cotes=20, petits=6))
    for i in range(8):
        a = i / 8 * math.tau
        base.append(boite(c['rouge'] if i % 2 else c['bleu'], (0.5, 0.1, 1.2), (0.99 * math.cos(a), 0.99 * math.sin(a), 1.6), (0, 0, a + QUART), arrondi=0.05))
        base.append(plaque(c['or_'], etoile_contour(0.18, 0.5), 0.05, (1.07 * math.cos(a), 1.07 * math.sin(a), 1.7), (0, 0, a + QUART), arrondi=0))
    # La couronne : un chapiteau rayé, ses festons, ses ampoules, et une flèche.
    tour = []
    n = 16
    for i in range(n):
        a0, a1 = i / n * math.tau, (i + 1) / n * math.tau
        am = (a0 + a1) / 2
        m = c['rouge'] if i % 2 else c['creme']
        prof = [(0.35, 12.5), (2.2, 11.75), (4.4, 11.15), (6.1, 10.85)]
        pts = [(r * math.cos(a), r * math.sin(a), z) for a in (a0, a1) for r, z in prof]
        dessous = [(r * math.cos(a), r * math.sin(a), 10.55 + (6.1 - r) * 0.02) for a in (a0, a1) for r, _ in (prof[0], prof[3])]
        faces = [(j, j + 4, j + 5, j + 1) for j in range(3)] + [(8, 9, 11, 10), (3, 7, 11, 9), (0, 8, 10, 4), (0, 1, 2, 3, 9, 8), (4, 10, 11, 7, 6, 5)]
        tour.append(maillage(m, pts + dessous, faces, lisse=False))
        x, y = 6.12 * math.cos(am), 6.12 * math.sin(am)
        demi = 6.1 * math.sin(math.pi / n)
        feston = [(-demi, 0.3), (demi, 0.3), (demi, -0.12), (demi * 0.6, -0.42), (0, -0.55), (-demi * 0.6, -0.42), (-demi, -0.12)]
        tour.append(plaque(c['bleu'] if i % 2 else c['or_'], feston, 0.09, (x, y, 10.62), (0, 0, am + QUART), arrondi=0.02, segments=1))
        tour.append(boule(c['ampoule'], 0.13, (6.16 * math.cos(a0), 6.16 * math.sin(a0), 10.98), cotes=8))
        tour.append(boule(c['ampoule'], 0.1, (3.2 * math.cos(a0), 3.2 * math.sin(a0), 11.52), cotes=8))
    tour.append(tube(c['or_'], 0.42, 0.5, (0, 0, 12.6), r2=0.26, cotes=14))
    tour.append(boule(c['rouge'], 0.36, (0, 0, 13.05), cotes=14))
    tour.append(plaque(c['or_'], etoile_contour(0.55, 0.5), 0.14, (0, 0, 13.8), arrondi=0.03, segments=1))
    # La nacelle, son dossier, sa barre et ses quatre attaches.
    s = [boite(c['rouge'], (0.82, 0.62, 0.1), (0, 0, 0), arrondi=0.045, segments=3),
         boite(c['rouge'], (0.82, 0.1, 0.62), (0, 0.31, 0.3), (-0.12, 0, 0), arrondi=0.045, segments=3),
         plaque(c['or_'], etoile_contour(0.16, 0.5), 0.04, (0, 0.39, 0.34), (-0.12, 0, 0), arrondi=0),
         tuyau(c['or_'], [(-0.44, 0.3, 0.3), (-0.46, -0.1, 0.32), (-0.42, -0.36, 0.3), (0, -0.42, 0.3), (0.42, -0.36, 0.3), (0.46, -0.1, 0.32), (0.44, 0.3, 0.3)], 0.028, cotes=8)]
    for x in (-0.42, 0.42):
        s.append(tuyau(c['metal'], [(x, 0.28, 0.02), (x, 0.0, 1.35)], 0.018, cotes=4))
        s.append(tuyau(c['metal'], [(x, -0.28, 0.02), (x, 0.0, 1.35)], 0.018, cotes=4))
    s.append(tuyau(c['metal'], [(-0.44, 0, 1.36), (0.44, 0, 1.36)], 0.04, cotes=8))
    finir('chaises-jeu', {'base': (base, (0, 0, 0)), 'couronne': (tour, (0, 0, 0)), 'nacelle': (s, (0, 0, 0))}, texture=1024, sol=False)


MODELES['glaces-jeu'] = lambda: glaces()


def glaces():
    neuf(47)
    c = couleurs()
    violet = peinture('violet', 0x8E7BE0, 0x5F4FB4, 0xC0B2FA, force=0.45)
    p = [boite(violet, (1.86, 0.13, 0.17), (0, 0, 0.085), arrondi=0.04),
         boite(violet, (1.86, 0.13, 0.12), (0, 0, 1.36), arrondi=0.04),
         boule(c['or_'], 0.09, (0, 0, 1.46), cotes=10)]
    p += [boite(violet, (0.1, 0.12, 1.3), (x, 0, 0.72), arrondi=0.035) for x in (-0.88, 0.88)]
    t = [tube(violet, 0.15, 0.2, (0, 0, 0.1), cotes=14, arrondi=0.03),
         tube(c['creme'], 0.095, 1.4, (0, 0, 0.8), cotes=12),
         tube(c['or_'], 0.14, 0.08, (0, 0, 1.5), cotes=14, arrondi=0.02),
         boule(c['ampoule'], 0.13, (0, 0, 1.65), cotes=12)]
    v = [boite(peinture('verre', 0xDDF2FF, force=0.2, bords=0), (1.72, 0.03, 1.2), (0, 0, 0.75), arrondi=0)]
    finir('glaces-jeu', {'panneau': (p, (0, 0, 0)), 'poteau': (t, (0, 0, 0)), 'verre': (v, (0, 0, 0))}, texture=512, teintes=('verre',))


MODELES[sys.argv[sys.argv.index('--') + 1]]()
