"""Les objets de la place : le tableau des mots et le mur des mots."""

import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from atelier import *  # noqa: E402,F403
from atelier import feuille as feuille_de_lierre  # noqa: E402

MODELES = {}


def crayon(corps, couleur_pointe, x, h):
    """Un poteau en forme de crayon de couleur : la mine, le bois taillé, le fût à six pans."""
    bois = peinture('bois-taille', 0xE8C08A, grain='bois', force=0.5)
    metal = peinture('virole', 0xC9B27A, force=0.4)
    return [
        tube(corps, 0.15, h, (x, 0, h / 2), cotes=6, arrondi=0.02),
        tube(metal, 0.165, 0.16, (x, 0, 0.42), cotes=12, arrondi=0.02),
        tube(bois, 0.148, 0.26, (x, 0, h + 0.13), r2=0.055, cotes=12, arrondi=0.008, segments=1),
        tube(couleur_pointe, 0.055, 0.12, (x, 0, h + 0.31), r2=0.008, cotes=10, arrondi=0),
    ]


def feuille(papier, encre, x, z, l, h, tourne, lignes, y=-0.135):
    """Une feuille épinglée, avec ses lignes d'écriture (pas de vrai texte : tout se lit au tableau)."""
    r = []
    c, s = math.cos(tourne), math.sin(tourne)
    r.append(boite(papier, (l, 0.018, h), (x, y, z), (0, tourne, 0), arrondi=0.006, segments=1))
    for i, part in enumerate(lignes):
        dz = h * 0.27 - i * h * 0.21
        dx = -l * 0.4 + l * 0.8 * part / 2
        r.append(boite(encre, (l * 0.8 * part, 0.012, 0.035), (x + dx * c + dz * s, y - 0.012, z - dx * s + dz * c), (0, tourne, 0), arrondi=0.005, segments=1))
    return r


MODELES['tableau-mots'] = lambda: tableau_mots()


def tableau_mots():
    neuf(11)
    bois = peinture('bois', 0xA8693C, 0x6E3F25, 0xD49A5E, 'bois', 0.8, axe=0)
    cadre = peinture('cadre', 0x8A4F2B, 0x57301C, 0xBE7C47, 'bois', 0.75, axe=0)
    montant = peinture('montant', 0x8A4F2B, 0x57301C, 0xBE7C47, 'bois', 0.75, axe=2)
    tuile = peinture('tuile', 0xE0604C, 0xA93C35, 0xF58C6B, 'pierre', 0.5)
    papier = peinture('papier', 0xFFF4DA, 0xE8D3AC, 0xFFFDF2, force=0.4, bords=0.1)
    rose, bleu, vert = (peinture(n, c, force=0.35, bords=0.1) for n, c in (('papier-rose', 0xFFD3D6), ('papier-bleu', 0xCFE8FA), ('papier-vert', 0xDDF0C4)))
    encre = peinture('encre', 0x5B4A66, force=0.3, bords=0)
    rouge = peinture('crayon-rouge', 0xEB5545, 0xB93634, 0xFF8A70, force=0.45)
    bleuc = peinture('crayon-bleu', 0x3F8FD6, 0x2A62A5, 0x78BEF2, force=0.45)
    jaune = peinture('laiton', 0xF7C23F, 0xC98A20, 0xFFE489, force=0.5)
    o = []
    o += crayon(rouge, rouge, -1.42, 2.55)
    o += crayon(bleuc, bleuc, 1.42, 2.55)
    # Le panneau : cinq planches, un peu inégales, dans un cadre.
    for i in range(5):
        o.append(boite(bois, (2.62 + hasard.uniform(-0.03, 0.03), 0.12, 0.33), (hasard.uniform(-0.02, 0.02), 0, 0.98 + i * 0.335), (0, hasard.uniform(-0.008, 0.008), 0), arrondi=0.03, tordu=0.008))
    for z in (0.76, 2.52):
        o.append(boite(cadre, (2.86, 0.2, 0.15), (0, -0.01, z), arrondi=0.04, tordu=0.01))
    for x in (-1.3, 1.3):
        o.append(boite(montant, (0.15, 0.22, 1.8), (x, -0.01, 1.64), arrondi=0.04, tordu=0.01))
        for z in (0.76, 2.52):
            o.append(boule(jaune, 0.045, (x, -0.125, z), cotes=10, taille=(1, 0.6, 1)))
    # La grande feuille de la semaine, et des petits mots de couleur autour.
    o += feuille(papier, encre, -0.36, 1.66, 1.15, 1.32, 0.02, (0.9, 0.62, 0.8, 0.5))
    o += feuille(rose, encre, 0.72, 2.05, 0.66, 0.46, -0.07, (0.85, 0.55))
    o += feuille(bleu, encre, 0.77, 1.5, 0.62, 0.42, 0.06, (0.6, 0.85))
    o += feuille(vert, encre, 0.66, 1.05, 0.58, 0.36, -0.03, (0.8,))
    for x, z, m in ((-0.36, 2.27, rouge), (0.72, 2.24, bleuc), (0.77, 1.67, jaune), (0.66, 1.18, rouge)):
        o.append(boule(m, 0.05, (x, -0.17, z), cotes=10))
    # Le petit toit : deux pans de tuiles rondes, et son faîtage.
    for pan in (-1, 1):
        for rang in range(3):
            y = pan * (0.12 + rang * 0.17)
            z = 3.02 - rang * 0.115
            for k in range(9):
                dx = -1.44 + k * 0.36 + (rang % 2) * 0.12 - 0.06
                o.append(boite(tuile, (0.355, 0.24, 0.055), (dx, y, z + hasard.uniform(-0.012, 0.012)), (pan * -0.6 + hasard.uniform(-0.04, 0.04), 0, hasard.uniform(-0.03, 0.03)), arrondi=0.025, tordu=0.008, segments=1))
        o.append(boite(cadre, (3.1, 0.62, 0.03), (0, pan * 0.27, 2.86), (pan * -0.6, 0, 0), arrondi=0))
    o.append(tube(cadre, 0.085, 3.3, (0, 0, 3.12), (0, math.pi / 2, 0), cotes=10, arrondi=0.03))
    for x in (-1.0, 1.0):
        o.append(boite(cadre, (0.12, 0.66, 0.1), (x, 0, 2.7), arrondi=0.03))
    # Une ardoise accrochée au cadre, et sa craie.
    o.append(boite(cadre, (0.62, 0.05, 0.42), (-0.4, -0.16, 0.52), (0.06, 0.03, 0), arrondi=0.03))
    o.append(boite(peinture('ardoise', 0x3E4F57, force=0.5), (0.5, 0.05, 0.31), (-0.4, -0.172, 0.52), (0.06, 0.03, 0), arrondi=0.01, segments=1))
    for i, dx in enumerate((-0.13, 0.0, 0.13)):
        o.append(anneau(papier, 0.045, 0.012, (-0.4 + dx, -0.205, 0.53), (math.pi / 2, 0, 0), cotes=12, petits=4))
    finir('tableau-mots', {'tableau': (o, (0, 0, 0))}, texture=1024)


MODELES['mur-des-mots'] = lambda: mur_des_mots()

#: Les places du mur, de gauche à droite et de haut en bas : autant que de mots gravés, au plus.
PLACES = [(x, z) for z in (1.62, 1.16, 0.70) for x in (-1.75, -1.05, -0.35, 0.35, 1.05, 1.75)]


def mur_des_mots():
    neuf(23)
    pierre = peinture('pierre', 0xCFC4B4, 0x9A8D86, 0xEFE8DA, 'pierre', 0.75)
    claire = peinture('claire', 0xE2D8C6, 0xB5A694, 0xFBF5E8, 'pierre', 0.6)
    joint = peinture('joint', 0x9C8C7E, force=0.5, bords=0)
    fond = peinture('niche', 0xB9A892, 0x8C7B6C, 0xCFC0A8, 'pierre', 0.5, bords=0)
    vertf = peinture('lierre', 0x5E9A45, 0x3C6E35, 0x93C45C, force=0.8)
    tige = peinture('tige', 0x7A5638, force=0.5)
    laiton = peinture('laiton', 0xF7C23F, 0xC98A20, 0xFFE489, force=0.5)
    o = [boite(joint, (4.56, 0.46, 1.9), (0, 0, 0.98), arrondi=0.02)]
    # Les niches des plaques, et des pierres inégales tout autour, devant comme derrière.
    for x, z in PLACES:
        o.append(boite(claire, (0.63, 0.12, 0.39), (x, -0.235, z), arrondi=0.035, tordu=0.01, segments=1))
        o.append(boite(fond, (0.5, 0.05, 0.26), (x, -0.285, z), arrondi=0.02, segments=1))
    for z in (0.3, 0.93, 1.39, 1.86):
        h = 0.36 if z == 0.3 else 0.075
        x = -2.3
        while x < 2.25:
            l = min(hasard.uniform(0.42, 0.74), 2.3 - x)
            if l < 0.2:
                break
            o.append(boite(pierre, (l - 0.03, 0.58, h), (x + l / 2, hasard.uniform(-0.012, 0.012), z), arrondi=0.045, tordu=0.015, segments=2 if h > 0.2 else 1))
            x += l
    for i in range(4):
        x = -2.3 + (0.3 if i % 2 else 0)
        while x < 2.25:
            l = min(hasard.uniform(0.5, 0.8), 2.3 - x)
            if l < 0.2:
                break
            o.append(boite(pierre, (l - 0.03, 0.14, 0.41), (x + l / 2, 0.235, 0.68 + i * 0.44 if i < 3 else 0.68), arrondi=0.04, tordu=0.015, segments=1))
            x += l
    # Deux piliers et leur boule, et les pierres du dessus.
    for cote in (-1, 1):
        for k in range(4):
            o.append(boite(claire, (0.56, 0.74, 0.52), (cote * 2.5, 0, 0.26 + k * 0.53), (0, 0, hasard.uniform(-0.03, 0.03)), arrondi=0.05, tordu=0.012))
        o.append(boite(claire, (0.72, 0.9, 0.14), (cote * 2.5, 0, 2.17), arrondi=0.045, tordu=0.008))
        o.append(boule(claire, 0.25, (cote * 2.5, 0, 2.45), cotes=18))
    x = -2.2
    while x < 2.15:
        l = min(hasard.uniform(0.6, 0.85), 2.2 - x)
        o.append(boite(claire, (l - 0.025, 0.72, 0.17), (x + l / 2, 0, 2.03 + hasard.uniform(-0.008, 0.008)), arrondi=0.05, tordu=0.01))
        x += l
    # Un livre ouvert en pierre dorée au milieu du faîte.
    for cote in (-1, 1):
        o.append(boite(laiton, (0.5, 0.07, 0.42), (cote * 0.235, -0.02, 2.38), (0.0, 0, cote * -0.22), arrondi=0.03))
        o.append(boite(peinture('pages', 0xFFF6DF, force=0.3), (0.44, 0.07, 0.36), (cote * 0.235, -0.06, 2.4), (0.0, 0, cote * -0.22), arrondi=0.025))
    o.append(boite(claire, (1.1, 0.4, 0.1), (0, 0, 2.15), arrondi=0.03))
    # Le lierre grimpe sur un coin.
    chemins = [[(2.2, -0.42, 0.02), (2.05, -0.36, 0.5), (2.28, -0.42, 1.1), (2.1, -0.4, 1.7), (1.8, -0.42, 2.16), (1.3, -0.4, 2.2)],
               [(2.35, -0.42, 0.02), (2.62, -0.44, 0.6), (2.45, -0.44, 1.2), (2.7, -0.46, 1.8)],
               [(-2.4, -0.42, 0.02), (-2.65, -0.44, 0.4), (-2.5, -0.44, 0.9)]]
    for c in chemins:
        o.append(tuyau(tige, c, 0.022, cotes=4, pointu=True))
        for i in range(len(c) - 1):
            for k in range(4):
                t = k / 4 + hasard.uniform(0, 0.2)
                p = [c[i][q] + (c[i + 1][q] - c[i][q]) * t for q in range(3)]
                r = hasard.uniform(0.075, 0.12)
                o.append(feuille_de_lierre(vertf, r * 1.15, (p[0] + hasard.uniform(-0.11, 0.11), p[1] - 0.03 + hasard.uniform(-0.03, 0.01), p[2] + hasard.uniform(-0.06, 0.06)), (hasard.uniform(-0.5, 0.2), hasard.uniform(-1.2, 1.2), hasard.uniform(-0.5, 0.5))))
    groupes = {'mur': (o, (0, 0, 0))}
    # Une seule plaque : le jeu en pose une par mot gravé.
    encre = peinture('grave', 0x9A6A18, force=0.2, bords=0)
    x, z = PLACES[0]
    p = [boite(laiton, (0.53, 0.05, 0.29), (x, -0.315, z), arrondi=0.03)]
    p += [boite(encre, (l, 0.012, 0.03), (x + d, -0.342, z + dz), arrondi=0.004, segments=1) for l, d, dz in ((0.34, 0, 0.045), (0.24, -0.03, -0.04))]
    p += [boule(laiton, 0.022, (x + sx * 0.215, -0.345, z + sz * 0.1), cotes=8) for sx in (-1, 1) for sz in (-1, 1)]
    groupes['plaque'] = (p, (x, 0, z))
    finir('mur-des-mots', groupes, texture=1024)


MODELES[sys.argv[sys.argv.index('--') + 1]]()
