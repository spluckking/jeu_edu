"""Les animaux de la ville : leur squelette, et ce qu'ils savent faire."""

import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from squelette import *  # noqa: E402,F403

MODELES = {}


def lapin():
    b = Bete('lapin')
    # Son corps part de biais derrière lui : en bondissant, il se remet dans l'axe et sa tête suit.
    tete = lambda p: doux(-0.13, -0.02, p.z)
    b.poser_os('corps', None, (-0.10, 0.12, -0.28), (-0.10, 0.12, -0.1))
    b.poser_os('poitrail', 'corps', (0.0, -0.02, -0.25), (0.10, -0.17, -0.18), 0.26)
    b.poser_os('tete', 'poitrail', (0.10, -0.18, -0.08), (0.12, -0.18, 0.12), 0.42, tete)
    b.poser_os('oreille-d', 'tete', (0.06, -0.27, 0.15), (0.02, -0.36, 0.48), 0.13, lambda p: doux(0.12, 0.24, p.z) * doux(-0.14, -0.2, p.y))
    b.poser_os('oreille-g', 'tete', (0.10, -0.05, 0.15), (0.12, 0.09, 0.44), 0.13, lambda p: doux(0.12, 0.24, p.z) * doux(-0.16, -0.1, p.y))
    b.poser_os('patte-ad', 'poitrail', (0.0, -0.22, -0.26), (0.05, -0.25, -0.48), 0.125, lambda p: doux(-0.22, -0.34, p.z))
    b.poser_os('patte-ag', 'poitrail', (0.13, -0.10, -0.26), (0.18, -0.12, -0.48), 0.125, lambda p: doux(-0.22, -0.34, p.z))
    b.poser_os('patte-rd', 'corps', (-0.20, 0.05, -0.28), (-0.20, 0.04, -0.48), 0.16, lambda p: doux(-0.24, -0.38, p.z))
    b.poser_os('patte-rg', 'corps', (-0.05, 0.19, -0.28), (-0.04, 0.17, -0.48), 0.16, lambda p: doux(-0.24, -0.38, p.z))
    b.poser_os('queue', 'corps', (-0.16, 0.24, -0.22), (-0.22, 0.34, -0.2), 0.13)
    b.lier()

    def attente(t):
        souffle = onde(t, 6) * 0.004
        coup = bosse(t, 0.3, 0.37) + bosse(t, 0.38, 0.44)
        regard = doux(0.1, 0.16, t) * doux(0.52, 0.46, t) * 22 - doux(0.62, 0.68, t) * doux(0.95, 0.88, t) * 16
        nez = onde(t, 26) * 1.1 * doux(0.5, 0.55, t) * doux(0.9, 0.85, t)
        return {'poitrail': ((0, 0, 0), (0, 0, souffle)), 'tete': (onde(t) * 2, nez + onde(t, 6) * 0.8, regard), 'oreille-d': (-coup * 26, onde(t, 2) * 3, 0), 'oreille-g': (onde(t, 2, 0.3) * 4 + bosse(t, 0.7, 0.78) * 22, 0, 0), 'queue': (0, 0, bosse(t, 0.5, 0.6) * onde(t, 20) * 16)}

    def bond(t):
        # L'axe de son corps est à 56 degrés de son regard ; les pattes balancent dans cet axe.
        c, s = math.cos(math.radians(-56)), math.sin(math.radians(-56))
        travers = lambda a: (-s * a, c * a, 0)
        elan = math.sin(t * math.pi)
        # Il pousse derrière (0 à 0,3), s'étire en l'air, puis se reçoit devant (0,7 à 1).
        derriere = 62 * bosse(t, 0.02, 0.62) - 34 * bosse(t, 0.6, 1.0)
        devant = -58 * bosse(t, 0.12, 0.8) + 24 * bosse(t, 0.76, 1.0)
        tangage = -20 * math.cos(t * math.pi) * elan ** 0.5
        tx, ty, _ = travers(tangage)
        o = 34 * elan
        return {'corps': ((tx, ty, 0), (0, 0, -0.05 * bosse(t, 0.0, 0.16) - 0.05 * bosse(t, 0.86, 1.0))), 'poitrail': travers(-10 * elan), 'tete': (-tx * 0.7, -ty * 0.7 + 5 * elan, 0), 'oreille-d': travers(-o), 'oreille-g': travers(-o * 0.9), 'patte-ad': travers(devant), 'patte-ag': travers(devant * 0.85), 'patte-rd': travers(derriere), 'patte-rg': travers(derriere * 0.9), 'queue': travers(18 * elan)}

    b.geste('attente', 4, attente)
    b.geste('bond', 1, bond)
    b.exporter()


MODELES['lapin'] = lapin


def ecureuil():
    b = Bete('ecureuil')
    tete = lambda p: doux(-0.12, -0.02, p.z) * doux(0.14, 0.02, p.y - max(0, p.x) * 0.3)
    # Sa queue part derrière, à sa gauche ; elle se détache du dos selon une ligne oblique.
    queue = lambda p: doux(0.05, 0.16, p.y - p.x * 0.75 - 0.02)
    b.poser_os('corps', None, (0.10, -0.16, -0.42), (0.10, -0.16, -0.2))
    b.poser_os('buste', 'corps', (0.10, -0.16, -0.2), (0.12, -0.17, -0.06), 0.27, lambda p: doux(-0.34, -0.18, p.z) * (1 - queue(p)))
    b.poser_os('tete', 'buste', (0.10, -0.17, -0.05), (0.12, -0.19, 0.2), 0.46, tete)
    b.poser_os('oreille-d', 'tete', (0.05, -0.33, 0.24), (0.07, -0.41, 0.46), 0.11, lambda p: doux(0.2, 0.3, p.z) * doux(-0.2, -0.28, p.y))
    b.poser_os('oreille-g', 'tete', (0.14, -0.10, 0.28), (0.15, -0.09, 0.48), 0.11, lambda p: doux(0.24, 0.33, p.z) * doux(-0.24, -0.17, p.y) * doux(0.05, -0.02, p.y))
    b.poser_os('bras', 'buste', (0.12, -0.2, -0.13), (0.3, -0.26, -0.2), 0.19, lambda p: doux(0.12, 0.22, p.x) * doux(-0.32, -0.26, p.z) * doux(-0.03, -0.08, p.z))
    b.poser_os('patte-d', 'corps', (0.05, -0.32, -0.36), (0.24, -0.32, -0.48), 0.13, lambda p: doux(-0.3, -0.4, p.z) * doux(-0.2, -0.26, p.y))
    b.poser_os('patte-g', 'corps', (0.12, -0.04, -0.36), (0.26, -0.08, -0.48), 0.13, lambda p: doux(-0.3, -0.4, p.z) * doux(-0.16, -0.1, p.y) * doux(0.05, 0.12, p.x))
    b.poser_os('queue-1', 'corps', (-0.06, 0.06, -0.4), (-0.13, 0.14, -0.12), 0.34, queue)
    b.poser_os('queue-2', 'queue-1', (-0.13, 0.14, -0.12), (-0.18, 0.2, 0.18), 0.32, queue)
    b.poser_os('queue-3', 'queue-2', (-0.18, 0.2, 0.18), (-0.2, 0.38, 0.32), 0.3, lambda p: queue(p) * doux(0.02, 0.24, p.z))
    b.lier()

    def attente(t):
        vague = lambda d: onde(t, 2, d) * 5 + bosse(t, 0.44, 0.52) * 13 - bosse(t, 0.52, 0.6) * 9
        grignote = doux(0.62, 0.68, t) * doux(0.96, 0.9, t)
        croque = onde(t, 24) * grignote
        regard = doux(0.08, 0.13, t) * doux(0.3, 0.25, t) * 24 - doux(0.32, 0.37, t) * doux(0.56, 0.5, t) * 24
        return {'buste': ((0, onde(t, 3) * 1.4 + grignote * 4, 0), (0, 0, onde(t, 3) * 0.003)), 'tete': (onde(t, 1) * 2, grignote * 9 + croque * 2.4, regard), 'bras': (0, -grignote * 17 + croque * 3, 0), 'oreille-d': (-bosse(t, 0.2, 0.26) * 22, 0, 0), 'oreille-g': (bosse(t, 0.4, 0.46) * 22, 0, 0), 'queue-1': (vague(0) * 0.5, vague(0) * 0.3, 0), 'queue-2': (vague(-0.1) * 0.8, 0, 0), 'queue-3': (vague(-0.2) * 1.3, 0, 0)}

    def bond(t):
        elan = math.sin(t * math.pi)
        pousse = bosse(t, 0.0, 0.5)
        recoit = bosse(t, 0.62, 1.0)
        return {'corps': ((0, 26 * elan + 6 * pousse, 0), (0, 0, -0.03 * bosse(t, 0.86, 1))), 'buste': (0, 10 * elan, 0), 'tete': (0, -30 * elan, 0), 'bras': (0, -20 * elan + 12 * recoit, 0), 'patte-d': (0, 24 * pousse - 18 * recoit, 0), 'patte-g': (0, 24 * pousse - 18 * recoit, 0), 'queue-1': (0, 22 * elan - 14 * recoit, 0), 'queue-2': (0, 16 * pousse - 18 * recoit, 0), 'queue-3': (0, 24 * pousse - 24 * recoit, 0), 'oreille-d': (0, -16 * elan, 0), 'oreille-g': (0, -16 * elan, 0)}

    b.geste('attente', 5, attente)
    b.geste('bond', 1, bond)
    b.exporter()


MODELES['ecureuil'] = ecureuil


def rouge_gorge():
    b = Bete('rouge-gorge')
    b.poser_os('corps', None, (0.08, 0, -0.34), (0.08, 0, 0))
    b.poser_os('tete', 'corps', (0.14, 0, 0.14), (0.2, 0, 0.42), 0.46, lambda p: doux(0.1, 0.3, p.z))
    b.poser_os('queue', 'corps', (-0.28, 0, -0.2), (-0.46, 0, -0.42), 0.2, lambda p: doux(-0.22, -0.34, p.x))
    b.poser_os('pattes', 'corps', (0.06, 0, -0.33), (0.1, 0, -0.48), 0.3, lambda p: doux(-0.31, -0.36, p.z) * doux(-0.14, -0.02, p.x))
    for cote, y in (('d', -1), ('g', 1)):
        b.poser_os(f'aile-{cote}', 'corps', (0.12, y * 0.24, 0.08), (-0.1, y * 0.6, 0.08))
        b.poser_os(f'bout-{cote}', f'aile-{cote}', (0.0, y * 0.62, 0.08), (-0.14, y * 0.95, 0.08))
    ailes = []
    for cote, y in (('d', -1), ('g', 1)):
        # Le bras de l'aile, puis ses grandes plumes, en éventail.
        ailes.append(b.ajouter_aile(f'aile-{cote}', [(0.2, y * 0.22, 0.08), (0.18, y * 0.48, 0.09), (0.12, y * 0.68, 0.09), (-0.2, y * 0.66, 0.06), (-0.17, y * 0.56, 0.06), (-0.24, y * 0.5, 0.06), (-0.2, y * 0.4, 0.06), (-0.26, y * 0.3, 0.06), (-0.16, y * 0.22, 0.07)], 0.035, (-0.1, y * 0.33, -0.02)))
        ailes.append(b.ajouter_aile(f'bout-{cote}', [(0.12, y * 0.64, 0.09), (0.08, y * 0.84, 0.085), (-0.02, y * 1.04, 0.075), (-0.07, y * 0.94, 0.075), (-0.15, y * 0.96, 0.07), (-0.15, y * 0.84, 0.07), (-0.23, y * 0.82, 0.065), (-0.19, y * 0.72, 0.065), (-0.24, y * 0.63, 0.06)], 0.02, (-0.3, y * 0.24, -0.2)))
    b.lier(ailes)
    cachees = {n: ((0, 0, 0), (0, 0, 0), 0.02) for n in ('aile-d', 'aile-g')}

    def attente(t):
        # Un oiseau ne tourne pas la tête en douceur : il la pose d'un coup, ici puis là.
        cap = 34 * doux(0.12, 0.145, t) * doux(0.34, 0.315, t) - 38 * doux(0.4, 0.425, t) * doux(0.66, 0.635, t) + 16 * doux(0.74, 0.765, t) * doux(0.95, 0.925, t)
        roule = 14 * doux(0.2, 0.22, t) * doux(0.34, 0.315, t) - 12 * doux(0.5, 0.52, t) * doux(0.66, 0.635, t)
        return {'corps': ((0, onde(t, 4) * 1.2, 0), (0, 0, onde(t, 4) * 0.005)), 'tete': (roule, 0, cap), 'queue': (0, (bosse(t, 0.34, 0.4) + bosse(t, 0.4, 0.46) + bosse(t, 0.8, 0.86)) * 26, 0), **cachees}

    def picore(t):
        coups = sum(bosse(t, a, a + 0.2) for a in (0.08, 0.32, 0.56))
        penche = 34 * doux(0.0, 0.14, t) * doux(1.0, 0.84, t) + 26 * coups
        return {'corps': (0, penche, 0), 'pattes': (0, -penche, 0), 'tete': (0, 12 * coups, 0), 'queue': (0, 10 * coups, 0), **cachees}

    def vol(t):
        # Trois battements par boucle ; le bout de l'aile suit avec un temps de retard.
        bat, suit = onde(t, 3), onde(t, 3, -0.16)
        r = {'corps': ((0, 24, 0), (0, 0, -bat * 0.045)), 'tete': (0, -20, 0), 'queue': (0, -26 + bat * 6, 0), 'pattes': (0, 62, 0)}
        for cote, y in (('d', -1), ('g', 1)):
            r[f'aile-{cote}'] = ((y * (12 + bat * 52), 0, 0), (0, 0, 0), 1)
            r[f'bout-{cote}'] = (y * suit * 34, 0, 0)
        return r

    b.geste('attente', 5, attente)
    b.geste('picore', 1.3, picore)
    b.geste('vol', 0.5, vol)
    b.exporter()


MODELES['rouge-gorge'] = rouge_gorge


def canard():
    b = Bete('canard')
    tete = lambda p: doux(-0.06, 0.06, p.z)
    b.poser_os('corps', None, (-0.05, 0.0, -0.3), (-0.05, 0.0, -0.1))
    b.poser_os('cou', 'corps', (0.03, -0.09, -0.04), (0.03, -0.09, 0.06), 0.3, tete)
    b.poser_os('tete', 'cou', (0.03, -0.09, 0.06), (0.05, -0.09, 0.3), 0.62, lambda p: doux(0.0, 0.1, p.z))
    b.poser_os('queue', 'corps', (-0.28, 0.13, -0.16), (-0.46, 0.22, -0.06), 0.18, lambda p: doux(-0.26, -0.36, p.x) * doux(-0.02, 0.08, p.y))
    b.poser_os('aile-d', 'corps', (0.0, -0.36, -0.18), (-0.42, -0.2, -0.16), 0.2, lambda p: doux(-0.12, -0.26, p.y + p.x * 0.35) * doux(0.02, -0.1, p.x))
    b.poser_os('aile-g', 'corps', (0.02, 0.32, -0.16), (-0.12, 0.42, -0.1), 0.16, lambda p: doux(0.24, 0.32, p.y))
    b.lier()

    def nage(t):
        # À chaque coup de patte, la tête avance un peu et la queue frétille.
        coup = onde(t, 2)
        fretille = onde(t, 16) * bosse(t, 0.62, 0.86) * 16
        return {'corps': ((coup * 2.4, onde(t, 2, 0.25) * 1.6, 0), (0, 0, 0)), 'cou': ((0, 0, 0), (0.018 * onde(t, 4), 0, 0.008 * onde(t, 4, 0.2))), 'tete': (-coup * 2, onde(t, 4, 0.1) * 2.2, onde(t, 1) * 12), 'queue': (0, 0, fretille + coup * 5)}

    def toilette(t):
        # Il se lisse les plumes du dos, puis s'ébroue.
        va = doux(0.0, 0.14, t) * doux(0.66, 0.54, t)
        lisse = onde(t, 16) * va
        secoue = bosse(t, 0.66, 0.96)
        vite = onde(t, 26) * secoue
        return {'corps': ((vite * 5, -8 * secoue, 0), (0, 0, 0.03 * secoue)), 'cou': (0, -10 * va - 6 * secoue, -36 * va), 'tete': (vite * 9 - 10 * va, 16 * va + lisse * 4 - 8 * secoue, -74 * va), 'aile-d': (-16 * va - (20 + vite * 18) * secoue, 0, 0), 'aile-g': ((20 - vite * 18) * secoue, 0, 0), 'queue': (0, 0, vite * 28)}

    b.geste('nage', 4, nage)
    b.geste('toilette', 5, toilette)
    b.exporter()


MODELES['canard'] = canard


def chat():
    b = Bete('chat')
    b.poser_os('corps', None, (-0.08, 0, -0.42), (-0.08, 0, -0.2))
    b.poser_os('buste', 'corps', (-0.02, 0.02, -0.2), (0.04, 0.02, 0.0), 0.36, lambda p: doux(-0.34, -0.12, p.z))
    b.poser_os('tete', 'buste', (0.03, 0.02, 0.02), (0.08, 0.03, 0.26), 0.6, lambda p: doux(-0.03, 0.08, p.z))
    b.poser_os('oreille-d', 'tete', (0.1, -0.15, 0.32), (0.14, -0.2, 0.48), 0.13, lambda p: doux(0.29, 0.38, p.z) * doux(-0.05, -0.1, p.y))
    b.poser_os('oreille-g', 'tete', (0.1, 0.2, 0.32), (0.14, 0.25, 0.48), 0.13, lambda p: doux(0.29, 0.38, p.z) * doux(0.1, 0.15, p.y))
    sol = lambda p: doux(-0.33, -0.39, p.z) * doux(-0.13, -0.2, p.y - max(0, p.x - 0.12) * 0.6)
    b.poser_os('queue-1', 'corps', (-0.24, -0.16, -0.44), (-0.08, -0.27, -0.44), 0.13, sol)
    b.poser_os('queue-2', 'queue-1', (-0.08, -0.27, -0.44), (0.12, -0.27, -0.44), 0.13, sol)
    b.poser_os('queue-3', 'queue-2', (0.12, -0.27, -0.44), (0.29, -0.14, -0.44), 0.13, sol)
    b.lier()

    def bout(t, n, a):
        return {'queue-2': (0, -a * 5 * max(0, onde(t, n)), onde(t, n) * a * -4), 'queue-3': (0, -a * 26 * max(0, onde(t, n, -0.12)), onde(t, n, -0.12) * a * -14)}

    def attente(t):
        souffle = onde(t, 3)
        cap = 20 * doux(0.14, 0.2, t) * doux(0.42, 0.36, t) - 16 * doux(0.5, 0.56, t) * doux(0.8, 0.74, t)
        return {'corps': (0, 0, 0), 'buste': ((0, souffle * 0.7, 0), (0, 0, souffle * 0.004)), 'tete': (6 * doux(0.55, 0.6, t) * doux(0.8, 0.74, t), souffle * 0.8, cap), 'oreille-d': (-26 * (bosse(t, 0.24, 0.27) + bosse(t, 0.27, 0.3)), 0, 0), 'oreille-g': (26 * bosse(t, 0.6, 0.64), 0, 0), **bout(t, 3, 1)}

    def calin(t):
        # La tête se frotte d'un côté puis de l'autre, le bout de la queue se lève.
        va = doux(0.0, 0.12, t) * doux(1.0, 0.86, t)
        frotte = onde(t, 2) * va
        return {'corps': (frotte * 3, 0, 0), 'buste': ((frotte * 5, -6 * va, 0), (0, 0, 0.012 * va)), 'tete': (frotte * 20, -14 * va, frotte * 14), 'oreille-d': (-14 * va, 0, 0), 'oreille-g': (14 * va, 0, 0), 'queue-1': (0, -4 * va, 0), 'queue-2': (0, -14 * va, 0), 'queue-3': (0, -34 * va + onde(t, 4) * 8 * va, 0)}

    b.geste('attente', 6, attente)
    b.geste('calin', 2.6, calin)
    b.exporter()


MODELES['chat'] = chat

if __name__ == '__main__':
    for x in sys.argv[sys.argv.index('--') + 1:]:
        if x in MODELES:
            MODELES[x]()
