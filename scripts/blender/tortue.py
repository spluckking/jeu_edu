"""La tortue de Rose et sa petite : le modèle, son squelette, ses gestes ; et ses affaires."""

import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from atelier import *  # noqa: E402,F403
from squelette import *  # noqa: E402,F403
import atelier  # noqa: E402
import bmesh  # noqa: E402

MODELES = {}


def dome(ecailles, joints, coeurs, rx, ry, rz, z0):
    """La carapace : une boule d'hexagones et de pentagones, dont chaque écaille ressort."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1)
    src = bpy.context.object
    b = bmesh.new()
    b.from_mesh(src.data)
    bpy.data.objects.remove(src)
    # Le dual de l'icosphère : une écaille autour de chaque point.
    pts = [f.calc_center_median().normalized() for f in b.faces]
    b.verts.ensure_lookup_table()
    b.faces.index_update()
    faces = []
    for v in b.verts:
        n = v.co.normalized()
        u = n.orthogonal().normalized()
        w = n.cross(u)
        tour = sorted((f.index for f in v.link_faces), key=lambda i: math.atan2((pts[i] - n).dot(w), (pts[i] - n).dot(u)))
        faces.append((n, tour))
    b.free()
    forme = lambda p, k: Vector((p.x * rx * k, p.y * ry * k, max(p.z, -0.12) * rz * k + z0))
    o = []
    fond_pts = [forme(p, 0.965) for p in pts]
    o.append(maillage(joints, fond_pts, [tuple(t) for n, t in faces if n.z > -0.35], nom='fond'))
    for n, tour in faces:
        if n.z < -0.1:
            continue
        bord = [pts[i] for i in tour]
        c = sum(bord, Vector()) / len(bord)
        anneaux = [(0.90, 0.95), (0.87, 1.02), (0.70, 1.055), (0.40, 1.075)]
        p, f = [], []
        k = len(bord)
        for dedans, haut in anneaux:
            p += [forme((c + (q - c) * dedans).normalized(), haut) for q in bord]
        p.append(forme(c.normalized(), 1.085))
        for a in range(len(anneaux) - 1):
            f += [(a * k + i, a * k + (i + 1) % k, (a + 1) * k + (i + 1) % k, (a + 1) * k + i) for i in range(k)]
        dernier = (len(anneaux) - 1) * k
        coeur = [(dernier + i, dernier + (i + 1) % k, len(p) - 1) for i in range(k)]
        e = maillage(ecailles, p, f + coeur, nom='ecaille')
        # Le milieu de l'écaille est plus clair.
        e.data.materials.append(coeurs)
        for q in e.data.polygons:
            if q.index >= len(f):
                q.material_index = 1
        o.append(e)
    return o


def de_los(objets, nom):
    """Ces pièces suivent cet os, d'un seul bloc."""
    for o in objets if isinstance(objets, list) else [objets]:
        g = o.vertex_groups.new(name=nom)
        g.add(range(len(o.data.vertices)), 1.0, 'REPLACE')
    return objets if isinstance(objets, list) else [objets]


MODELES['tortue'] = lambda: tortue()


def tortue():
    """Une tortue de terre, longue d'un mètre environ, l'avant vers -Y pendant le modelage."""
    neuf(3)
    peau = peinture('peau', 0x93B962, 0x66894A, 0xBFD98A, force=0.55, bords=0.15, taches=5)
    ventre = peinture('ventre', 0xF0DFA6, 0xD3B878, 0xFFF3CB, force=0.4)
    ecaille = peinture('ecaille', 0xB9793A, 0x8C5228, 0xDFA050, force=0.6, bords=0.3, taches=4)
    coeur = peinture('coeur', 0xE9B45E, 0xC98A3E, 0xF8D58A, force=0.5, bords=0.2, taches=4)
    joint = peinture('joint', 0x6B4226, 0x4C2D1B, 0x855536, force=0.5)
    rebord = peinture('rebord', 0xD79A4C, 0xA96C31, 0xF2C377, force=0.55, bords=0.4)
    ongle = peinture('ongle', 0xFFF1D2, force=0.3)
    blanc = peinture('blanc', 0xFFFFFF, 0xF2F0EA, 0xFFFFFF, force=0.1, bords=0)
    iris = peinture('iris', 0x3A2418, 0x2A1810, 0x5A3A26, force=0.4, bords=0)
    bouche = peinture('bouche', 0x5E3B2A, force=0.2, bords=0)
    joue = peinture('joue', 0xF2A98C, 0xE79478, 0xFFC4AA, force=0.4, bords=0)

    corps = dome(ecaille, joint, coeur, 0.36, 0.44, 0.40, 0.235)
    # Le rebord de la carapace : un bourrelet, et ses petites écailles tout autour.
    corps.append(anneau(rebord, 1, 0.105, (0, 0, 0.215), cotes=36, petits=8, taille=(0.375, 0.455, 0.42)))
    for i in range(22):
        a = (i + 0.5) / 22 * math.tau
        corps.append(boule(ecaille if i % 2 else rebord, 0.062, (math.cos(a) * 0.40, math.sin(a) * 0.485, 0.208), (0, 0, a), (0.62, 0.92, 0.5), cotes=8))
    corps.append(boule(ventre, 1, (0, 0, 0.19), taille=(0.355, 0.435, 0.095), cotes=20))
    de_los(corps, 'corps')

    # Le cou : il plie, du corps vers la tête.
    cou = tuyau(peau, [(0, -0.30, 0.215), (0, -0.40, 0.235), (0, -0.48, 0.28), (0, -0.545, 0.35), (0, -0.57, 0.40)], 0.088, cotes=12, nom='cou')
    gc, gm, gt = (cou.vertex_groups.new(name=n) for n in ('corps', 'cou', 'tete'))
    for v in cou.data.vertices:
        s = doux(-0.34, -0.42, v.co.y)
        t = doux(-0.50, -0.56, v.co.y)
        gc.add([v.index], 1 - s, 'REPLACE')
        gm.add([v.index], s * (1 - t), 'REPLACE')
        gt.add([v.index], s * t, 'REPLACE')

    ty, tz = -0.62, 0.475
    tete = [
        boule(peau, 0.172, (0, ty, tz), taille=(1.0, 1.02, 0.94), cotes=20),
        boule(peau, 0.118, (0, ty - 0.105, tz - 0.045), taille=(1.08, 0.95, 0.78), cotes=18),
        # Le sourire, d'une joue à l'autre.
        tuyau(bouche, [(sx * 0.108, ty - 0.150 + abs(sx) * 0.045, tz - 0.052 + abs(sx) ** 2 * 0.026) for sx in (-1, -0.66, -0.33, 0, 0.33, 0.66, 1)], 0.0075, cotes=6, nom='sourire'),
    ]
    for c in (-1, 1):
        tete.append(boule(joue, 0.034, (c * 0.128, ty - 0.092, tz - 0.035), (0, 0, c * 0.7), (0.9, 0.35, 0.72), cotes=12))
        tete.append(boule(bouche, 0.0085, (c * 0.026, ty - 0.212, tz - 0.018), cotes=8))
        tete.append(boule(blanc, 0.058, (c * 0.092, ty - 0.098, tz + 0.052), (0, 0, c * 0.5), (0.9, 0.72, 1.12), cotes=16))
        tete.append(boule(iris, 0.041, (c * 0.103, ty - 0.119, tz + 0.052), (0, 0, c * 0.5), (0.9, 0.7, 1.14), cotes=14))
        tete.append(boule(blanc, 0.013, (c * 0.103 - 0.012, ty - 0.150, tz + 0.074), cotes=8))
        tete.append(boule(blanc, 0.007, (c * 0.103 + 0.013, ty - 0.148, tz + 0.034), cotes=6))
    de_los(tete, 'tete')
    paupieres = []
    for c, nom in ((-1, 'paupiere-d'), (1, 'paupiere-g')):
        p = [boule(peau, 0.064, (c * 0.095, ty - 0.103, tz + 0.052), (0, 0, c * 0.5), (0.95, 0.80, 1.12), cotes=14)]
        # Le trait de l'œil fermé : un arc content.
        p.append(tuyau(bouche, [(c * 0.099 + dx * 0.95, ty - 0.158 + abs(dx) * 0.35 + c * dx * 0.42, tz + 0.050 - (dx / 0.05) ** 2 * 0.020) for dx in (-0.044, -0.022, 0, 0.022, 0.044)], 0.0065, cotes=6, nom='cil'))
        paupieres += de_los(p, nom)

    pattes = []
    for nom, x, y, cap in (('patte-ad', -0.27, -0.27, -0.45), ('patte-ag', 0.27, -0.27, 0.45), ('patte-rd', -0.27, 0.28, -2.5), ('patte-rg', 0.27, 0.28, 2.5)):
        c, s = math.cos(cap), math.sin(cap)
        ax, ay = x + s * 0.045, y - c * 0.045
        p = [
            boule(peau, 0.098, (x * 0.9, y * 0.9, 0.17), taille=(1.0, 1.0, 0.9), cotes=12),
            tube(peau, 0.088, 0.20, (x + s * 0.02, y - c * 0.02, 0.10), r2=0.092, cotes=12, arrondi=0.035, segments=2),
        ]
        for k in (-1, 0, 1):
            p.append(boule(ongle, 0.026, (ax + s * 0.052 + c * k * 0.045, ay - c * 0.052 + s * k * 0.045, 0.026), (0, 0, cap), (0.85, 1.15, 0.8), cotes=8))
        pattes += de_los(p, nom)
    queue = de_los([tuyau(peau, [(0, 0.40, 0.16), (0, 0.47, 0.145), (0, 0.53, 0.12), (0, 0.575, 0.115)], 0.042, cotes=8, pointu=True)], 'queue')

    # Chaque partie mobile est cuite à part : fermées, les paupières feraient de l'ombre sur l'œil, et
    # la carapace en ferait sur la peau qui dépasse quand une patte avance.
    groupes = {'tortue': (corps + [cou] + tete, (0, 0, 0)), 'paupieres': (paupieres, (0, 0, 0)), 'pattes': (pattes + queue, (0, 0, 0))}
    noeuds = finir('tortue', groupes, texture=1024, passes=32, sol=False, apercu=False)
    bpy.ops.object.select_all(action='DESELECT')
    for o in noeuds:
        o.select_set(True)
    bpy.context.view_layer.objects.active = noeuds[0]
    bpy.ops.object.join()

    # À présent l'avant est vers +X et la gauche vers +Y : (x, y) est devenu (-y, x).
    b = Bete.de('tortue', noeuds[0])
    v = lambda x, y, z: (-y, x, z)
    b.poser_os('corps', None, (0, 0, 0.20), (0.0, 0, 0.45))
    b.poser_os('cou', 'corps', v(0, -0.34, 0.22), v(0, -0.53, 0.33))
    b.poser_os('tete', 'cou', v(0, -0.545, 0.37), v(0, ty, tz + 0.2))
    for c, nom in ((-1, 'paupiere-d'), (1, 'paupiere-g')):
        b.poser_os(nom, 'tete', v(c * 0.085, ty - 0.075, tz + 0.052), v(c * 0.085, ty - 0.075, tz + 0.12))
    for nom, x, y in (('patte-ad', -0.26, -0.26), ('patte-ag', 0.26, -0.26), ('patte-rd', -0.26, 0.27), ('patte-rg', 0.26, 0.27)):
        b.poser_os(nom, 'corps', v(x, y, 0.20), v(x, y, 0.02))
    b.poser_os('queue', 'corps', v(0, 0.40, 0.16), v(0, 0.56, 0.12))
    b.lier(pieces=True)

    PATTES = ('patte-ad', 'patte-ag', 'patte-rd', 'patte-rg')

    def yeux(ferme):
        t = 0.05 + 0.95 * max(0.0, min(1.0, ferme))
        return {n: ((0, 0, 0), (0, 0, 0), t) for n in ('paupiere-d', 'paupiere-g')}

    def clin(t, *quand):
        return sum(bosse(t, a, a + 0.035) for a in quand)

    def attente(t):
        souffle = onde(t, 2)
        regard = 26 * doux(0.10, 0.17, t) * doux(0.36, 0.30, t) - 24 * doux(0.44, 0.52, t) * doux(0.72, 0.66, t)
        penche = 13 * bosse(t, 0.74, 0.96)
        return {
            'corps': ((souffle * 0.7, 0, 0), (0, 0, souffle * 0.004)),
            'cou': (0, souffle * 2.0, regard * 0.35),
            'tete': (penche, -4 * bosse(t, 0.1, 0.36) + souffle * 1.4, regard * 0.65),
            'queue': (0, 0, onde(t, 3) * 9),
            **yeux(clin(t, 0.06, 0.40, 0.445, 0.86)),
        }

    def marche(t):
        r = {'corps': ((onde(t, 1, 0.05) * 3.4, onde(t, 2) * 1.0, onde(t, 1) * 3.0), (0, 0, 0.012 + 0.012 * onde(t, 2))), 'cou': (0, onde(t, 2, 0.1) * 3.5, -onde(t, 1) * 2.4), 'tete': (-onde(t, 1, 0.05) * 2.6, -onde(t, 2, 0.1) * 3, 0), 'queue': (0, 0, onde(t, 1, 0.25) * 16), **yeux(0)}
        # En diagonale : devant à droite avec derrière à gauche.
        for nom, d in (('patte-ad', 0), ('patte-rg', 0.06), ('patte-ag', 0.5), ('patte-rd', 0.56)):
            leve = max(0.0, onde(t, 1, d + 0.25))
            r[nom] = ((0, -onde(t, 1, d) * 27, 0), (0, 0, leve * 0.05))
        return r

    def manger(t):
        pris = doux(0.0, 0.16, t) * doux(1.0, 0.86, t)
        coups = max(0.0, onde(t, 4)) * doux(0.14, 0.2, t) * doux(0.9, 0.82, t)
        return {'corps': (0, 4 * pris, 0), 'cou': (0, 48 * pris + coups * 5, 0), 'tete': (onde(t, 2) * 4 * pris, -14 * pris - coups * 17, 0), 'queue': (0, 0, onde(t, 3) * 14), **yeux(0.0 + bosse(t, 0.4, 0.62))}

    def contente(t):
        saute = abs(math.sin(t * 2 * math.tau))
        r = {'corps': ((onde(t, 2) * 7, -5, onde(t, 2, 0.25) * 5), (0, 0, saute * 0.05)), 'cou': (0, -16, 0), 'tete': (onde(t, 2) * 15, -4, 0), 'queue': (0, 0, onde(t, 6) * 26), **yeux(1)}
        for nom, d in (('patte-ad', 0), ('patte-rg', 0), ('patte-ag', 0.5), ('patte-rd', 0.5)):
            r[nom] = ((0, onde(t, 2, d) * 20, 0), (0, 0, max(0.0, onde(t, 2, d)) * 0.03))
        return r

    def rentree(t):
        """Tout au fond de sa carapace : la tête et les pattes rentrent, deux yeux dépassent à peine."""
        guette = bosse(t, 0.45, 0.85)
        tremble = onde(t, 9) * 0.5 * (1 - guette)
        r = {'corps': ((tremble, 0, 0), (0, 0, -0.085)), 'cou': ((0, 26, 0), (-0.20 + guette * 0.13, 0, 0.01), 0.72), 'tete': ((0, -30, guette * 12), (-0.09 + guette * 0.09, 0, -0.10 + guette * 0.03), 0.98), 'queue': ((0, 0, 0), (0.12, 0, 0.02), 0.5), **yeux(1 - 0.9 * guette)}
        for nom, sx in (('patte-ad', 1), ('patte-ag', 1), ('patte-rd', -1), ('patte-rg', -1)):
            sy = 1 if nom.endswith('d') else -1
            r[nom] = ((0, 0, 0), (-0.10 * sx, 0.08 * sy, 0.085), 0.7)
        return r

    def dormir(t):
        souffle = onde(t, 1)
        r = {'corps': ((0, 0, 0), (0, 0, -0.075 + souffle * 0.006)), 'cou': (0, 44, 6), 'tete': ((8, -34 + souffle * 1.5, 10), (0.02, 0, -0.02)), 'queue': (0, 0, 18), **yeux(1)}
        for nom, sx in (('patte-ad', 1), ('patte-ag', 1), ('patte-rd', -1), ('patte-rg', -1)):
            sy = -1 if nom.endswith('d') else 1
            r[nom] = ((0, -52 * sx, sy * sx * 16), (0.02 * sx, 0.02 * sy, 0.05), 0.95)
        return r

    def bain(t):
        r = {'corps': ((onde(t, 2) * 5, -7, 0), (0, 0, 0.01 * onde(t, 4))), 'cou': (0, -20, onde(t, 1) * 8), 'tete': (onde(t, 1, 0.2) * 9, -10, onde(t, 1) * 8), 'queue': (0, 0, onde(t, 4) * 24), **yeux(doux(0.1, 0.2, t) * doux(0.9, 0.8, t))}
        r['patte-ad'] = ((0, -30 + onde(t, 4) * 34, 0), (0, 0, 0.03))
        r['patte-ag'] = ((0, -30 - onde(t, 4) * 34, 0), (0, 0, 0.03))
        return r

    def pousser(t):
        """Un petit coup de tête dans la balle."""
        recul = bosse(t, 0.0, 0.5)
        coup = bosse(t, 0.34, 0.86)
        return {'corps': ((0, 5 * coup, 0), (-0.05 * recul + 0.09 * coup, 0, 0)), 'cou': ((0, 24 * coup - 18 * recul, 0), (-0.05 * recul + 0.05 * coup, 0, 0)), 'tete': (0, -8 * coup, 0), 'patte-rd': (0, 24 * coup, 0), 'patte-rg': (0, 24 * coup, 0), 'patte-ad': (0, 12 * recul, 0), 'patte-ag': (0, 12 * recul, 0), **yeux(coup)}

    def bailler(t):
        haut = doux(0.05, 0.35, t) * doux(0.95, 0.7, t)
        return {'corps': (0, -5 * haut, 0), 'cou': (0, -24 * haut, 0), 'tete': (onde(t, 1) * 5 * haut, -20 * haut, 0), 'queue': (0, -14 * haut, 0), **yeux(haut)}

    b.geste('attente', 6, attente)
    b.geste('marche', 1.1, marche)
    b.geste('manger', 2.2, manger)
    b.geste('contente', 1.6, contente)
    b.geste('rentree', 4, rentree)
    b.geste('dormir', 4, dormir)
    b.geste('bain', 2, bain)
    b.geste('pousser', 0.7, pousser)
    b.geste('bailler', 2, bailler)
    b.exporter('WEBP')


MODELES['tortue-objets'] = lambda: tortue_objets()


def tortue_objets():
    """L'enclos de la maison et ce qu'il y a dedans, les accessoires, le coffre et la boîte de Rose. Un
    nœud par objet ; les accessoires sont à leur place sur la tortue de ci-dessus."""
    neuf(5)
    bois = peinture('bois', 0xB27A48, 0x7A4C2B, 0xDDAA6C, 'bois', 0.75, axe=2)
    planche = peinture('planche', 0xC08A52, 0x845432, 0xE6B878, 'bois', 0.75, axe=0)
    long = peinture('long', 0x9A6238, 0x643C22, 0xCB8E55, 'bois', 0.8, axe=1)
    terre = peinture('terre', 0xB98E5F, 0x8E6741, 0xD6AF7E, 'pierre', 0.6, bords=0)
    herbe = peinture('herbe', 0x7DB255, 0x56893D, 0xA6CF74, force=0.6, taches=6, bords=0.2)
    paille = peinture('paille', 0xF0CF74, 0xCFA447, 0xFFE9A6, force=0.6, taches=8, bords=0.3)
    metal = peinture('metal', 0x9FB4C4, 0x6D8294, 0xD6E4EE, force=0.5, bords=0.6)
    eau = peinture('eau', 0x7FD0EC, 0x58B4DC, 0xC6F0FA, force=0.7, taches=4, bords=0)
    argile = peinture('argile', 0xE08A5A, 0xB5623B, 0xF7B488, force=0.5)
    laiton = peinture('laiton', 0xE8B84A, 0xB07F27, 0xFFE08A, force=0.5, bords=0.6)
    bleu = peinture('bleu', 0x4C8FC4, 0x2F6797, 0x86BDE6, force=0.5, bords=0.5)
    rouge = peinture('rouge', 0xE0483E, 0xAE2F30, 0xFF8168, force=0.45, bords=0.3)
    blanc = peinture('blanc', 0xFFF8EA, 0xE6D8C0, 0xFFFFFF, force=0.35, bords=0.1)
    jaune = peinture('jaune', 0xFFCB3D, 0xE59F1E, 0xFFE68C, force=0.5)
    vert = peinture('vert', 0x5FA548, 0x3F7C34, 0x93CE6C, force=0.5)
    gris = peinture('gris', 0xA9A6A0, 0x7E7A76, 0xCFCBC2, 'pierre', 0.6)
    g = {}

    # L'enclos : un sol, des rondins tout autour (plus bas devant, pour bien la voir).
    L, P = 3.0, 1.9
    o = [boite(terre, (L - 0.08, P - 0.08, 0.07), (0, 0, 0.035), arrondi=0.02, segments=1)]
    def brin(m, x, y, h, couche=0.0):
        a = hasard.uniform(0, math.tau)
        c, s, e = math.cos(a) * 0.012, math.sin(a) * 0.012, hasard.uniform(0.02, 0.05)
        dx, dy = math.cos(a + 1.5) * (e + couche), math.sin(a + 1.5) * (e + couche)
        return maillage(m, [(x - c, y - s, 0.06), (x + c, y + s, 0.06), (x + dx, y + dy, 0.07 + h)], [(0, 1, 2), (2, 1, 0)], recalculer=False, nom='brin')
    o.append(maillage(herbe, [(0.45 + math.cos(a) * 1.0 * k, -0.18 + math.sin(a) * 0.64 * k, 0.078) for a, k in ((i / 40 * math.tau, 0.92 + 0.045 * math.sin(i / 40 * math.tau * 3 + 0.6) + 0.03 * math.sin(i / 40 * math.tau * 7)) for i in range(40))], [tuple(range(40))], recalculer=False, nom='pelouse'))
    for _ in range(130):
        a, k = hasard.uniform(0, math.tau), math.sqrt(hasard.random())
        o.append(brin(herbe, 0.45 + math.cos(a) * 0.96 * k, -0.18 + math.sin(a) * 0.6 * k, hasard.uniform(0.05, 0.11)))
    for x, y, r in ((1.28, 0.62, 0.10), (1.14, 0.70, 0.065), (-0.30, -0.74, 0.07)):
        o.append(boule(gris, r, (x, y, 0.08), taille=(1.2, 1, 0.75), cotes=10))
    def rondins(depart, sens, longueur, h):
        n = round(longueur / 0.15)
        for i in range(n):
            k = (i + 0.5) / n * longueur
            z = h + hasard.uniform(-0.02, 0.025)
            o.append(tube(bois, 0.077, z, (depart[0] + sens[0] * k, depart[1] + sens[1] * k, z / 2), (0, 0, hasard.uniform(0, 6)), cotes=8, arrondi=0.018, segments=1))
    rondins((-L / 2, P / 2), (1, 0), L, 0.34)
    rondins((-L / 2, -P / 2), (1, 0), L, 0.17)
    for x in (-L / 2, L / 2):
        rondins((x, -P / 2 + 0.1), (0, 1), P - 0.2, 0.26)
    g['enclos'] = (o, (0, 0, 0))

    # La cabane : un demi-tonneau couché, plein de paille.
    o = []
    n = 9
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        o.append(boite(long, (0.185, 0.92, 0.05), (math.cos(a) * 0.50, 0, 0.05 + math.sin(a) * 0.60), (0, math.pi / 2 - a, 0), arrondi=0.018, segments=1, tordu=0.006))
    for y in (-0.36, 0.36):
        for i in range(12):
            a0, a1 = math.pi * i / 12, math.pi * (i + 1) / 12
            m = (a0 + a1) / 2
            o.append(boite(metal, (0.15, 0.06, 0.02), (math.cos(m) * 0.535, y, 0.05 + math.sin(m) * 0.635), (0, math.pi / 2 - m, 0), arrondi=0, segments=1))
    fond = [(math.cos(math.pi * i / 12) * 0.47, 0.05 + math.sin(math.pi * i / 12) * 0.57) for i in range(13)]
    o.append(plaque(planche, fond, 0.05, (0, 0.42, 0), arrondi=0))
    o.append(boule(paille, 1, (0, -0.02, 0.05), taille=(0.46, 0.52, 0.055), cotes=16))
    for _ in range(46):
        a, k = hasard.uniform(0, math.tau), math.sqrt(hasard.random())
        o.append(brin(paille, math.cos(a) * 0.46 * k, -0.08 + math.sin(a) * 0.56 * k, hasard.uniform(0.02, 0.06), hasard.uniform(0.04, 0.12)))
    g['cabane'] = (o, (0, 0, 0))

    # Un tas de paille, où dort la vieille tortue.
    clair = peinture('clair', 0xFFE9A8, 0xF2CE6C, 0xFFF6D2, force=0.3, bords=0)
    dore = peinture('dore', 0xE8BC55, 0xC99A3C, 0xF8D98A, force=0.3, bords=0)
    haut = lambda x, y: max(0.03, 0.27 * math.sqrt(max(0.0, 1 - (x * x + y * y) / 0.93)))
    o = [boule(paille, 1, (0, 0, 0.0), taille=(0.95, 0.95, 0.26), cotes=22)]
    for i in range(330):
        a, k = hasard.uniform(0, math.tau), math.sqrt(hasard.random())
        x, y = math.cos(a) * 1.0 * k, math.sin(a) * 1.0 * k
        b0, e, l = hasard.uniform(0, math.tau), hasard.uniform(0.16, 0.34), hasard.uniform(0.014, 0.024)
        c, d = math.cos(b0), math.sin(b0)
        z, z1 = haut(x, y) + 0.004, haut(x + c * e, y + d * e) + hasard.uniform(0.01, 0.07)
        o.append(maillage((clair, dore, paille)[i % 3], [(x - d * l, y + c * l, z), (x + d * l, y - c * l, z), (x + c * e, y + d * e, z1)], [(0, 1, 2), (2, 1, 0)], recalculer=False, nom='brin'))
    g['paille'] = (o, (0, 0, 0))

    # La bassine, son eau ; la gamelle ; le ballon ; la brosse ; un pissenlit.
    g['bassine'] = ([tournage(metal, [(0, 0.02), (0.44, 0.02), (0.50, 0.05), (0.53, 0.155), (0.555, 0.165), (0.555, 0.145), (0.515, 0.03), (0.44, 0.0), (0, 0.0)], cotes=28)], (0, 0, 0))
    g['eau'] = ([tube(eau, 0.515, 0.012, (0, 0, 0.118), cotes=28, arrondi=0)], (0, 0, 0))
    g['gamelle'] = ([tournage(argile, [(0, 0.025), (0.105, 0.03), (0.150, 0.085), (0.168, 0.088), (0.172, 0.072), (0.140, 0.0), (0, 0.0)], cotes=20)], (0, 0, 0))
    o = [boule(rouge, 0.115, cotes=20)]
    for v in ((0, 0, 1), (0, 0, -1), (1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)):
        d = Vector(v)
        rot = d.to_track_quat('-Y', 'Z').to_euler()
        o.append(plaque(blanc, etoile_contour(0.052, 0.5), 0.012, d * 0.112, rot, arrondi=0))
    g['ballon'] = (o, (0, 0, 0))
    o = [boule(bois, 1, (0, 0, 0.075), taille=(0.075, 0.15, 0.032), cotes=16), tube(blanc, 0.062, 0.055, (0, 0, 0.03), cotes=14, arrondi=0)]
    o[1].scale = (1, 2.0, 1)
    atelier._figer(o[1])
    g['brosse'] = (o, (0, 0, 0))
    o = [tuyau(vert, [(0, 0, 0), (0.004, 0, 0.06), (0, 0, 0.13)], 0.007, cotes=5, nom='tige')]
    for i in range(12):
        a = i / 12 * math.tau
        o.append(boite(jaune, (0.018, 0.048, 0.008), (math.cos(a) * 0.026, math.sin(a) * 0.026, 0.135 + 0.006 * (i % 2)), (0.35, 0, a - math.pi / 2), arrondi=0, segments=1))
    o.append(boule(jaune, 0.024, (0, 0, 0.14), taille=(1, 1, 0.6), cotes=8))
    for i in range(5):
        a = i / 5 * math.tau + 0.3
        c, s = math.cos(a), math.sin(a)
        o.append(maillage(vert, [(0, 0, 0.005), (c * 0.06 - s * 0.018, s * 0.06 + c * 0.018, 0.03), (c * 0.115, s * 0.115, 0.012), (c * 0.06 + s * 0.018, s * 0.06 - c * 0.018, 0.03)], [(0, 1, 2, 3), (3, 2, 1, 0)], recalculer=False, lisse=False, nom='dent'))
    g['pissenlit'] = (o, (0, 0, 0))

    # Les accessoires, posés sur sa tête (ty, tz) ou à son cou.
    ty, tz = -0.62, 0.475
    haut = (0, ty + 0.02, tz + 0.15)
    o = []
    for c in (-1, 1):
        o.append(boule(rouge, 0.062, (c * 0.072, ty + 0.02, tz + 0.185), (0, c * -0.35, 0), (1.25, 0.55, 0.85), cotes=12))
        o.append(boite(rouge, (0.045, 0.02, 0.085), (c * 0.036, ty + 0.045, tz + 0.145), (0.3, c * 0.45, 0), arrondi=0.008, segments=1))
    o.append(boule(rouge, 0.032, (0, ty + 0.01, tz + 0.182), cotes=10))
    g['noeud'] = (o, haut)
    chapeau = [tournage(paille, [(0, 0.125), (0.075, 0.118), (0.108, 0.085), (0.118, 0.02), (0.20, 0.004), (0.232, 0.012), (0.232, 0.0), (0.19, -0.008), (0.10, 0.0), (0, 0.0)], (0, ty + 0.03, tz + 0.115), (0.16, 0, 0), cotes=24), anneau(rouge, 0.117, 0.013, (0, ty + 0.025, tz + 0.145), (0.16, 0, 0), cotes=24, petits=6)]
    g['chapeau'] = (chapeau, haut)
    o = []
    for i in range(8):
        a = i / 8 * math.tau
        o.append(boule(blanc, 0.036, (0.118 + math.cos(a) * 0.044, ty + 0.0, tz + 0.135 + math.sin(a) * 0.044), (0, -a, 0), (1.05, 0.35, 0.6), cotes=8))
    o.append(boule(jaune, 0.027, (0.118, ty - 0.012, tz + 0.135), taille=(1, 0.6, 1), cotes=10))
    g['fleur'] = (o, haut)
    cou = (0, -0.455, 0.262)
    o = [anneau(bleu, 0.104, 0.034, cou, (0.62, 0, 0), cotes=22, petits=8), boite(bleu, (0.062, 0.026, 0.15), (0.055, -0.545, 0.175), (0.12, 0.12, 0), arrondi=0.012, segments=1)]
    for k in (-1, 0, 1):
        o.append(boite(blanc, (0.011, 0.012, 0.035), (0.046 + k * 0.02, -0.553, 0.088), (0.12, 0.12, 0), arrondi=0, segments=1))
    o.append(boite(blanc, (0.066, 0.03, 0.018), (0.052, -0.549, 0.13), (0.12, 0.12, 0), arrondi=0, segments=1))
    g['echarpe'] = (o, cou)
    o = [anneau(vert, 0.128, 0.013, (0, ty + 0.02, tz + 0.118), (0.12, 0, 0), cotes=24, petits=6)]
    for i in range(9):
        a = i / 9 * math.tau
        p = (math.cos(a) * 0.130, ty + 0.02 + math.sin(a) * 0.130, tz + 0.126 - math.sin(a) * -0.015)
        m = (rouge, jaune, blanc)[i % 3]
        o += [boule(m, 0.033, p, taille=(1, 1, 0.7), cotes=8), boule(blanc if m is jaune else jaune, 0.013, (p[0] * 1.12, ty + 0.02 + (p[1] - ty - 0.02) * 1.12, p[2] + 0.014), cotes=6)]
    g['couronne'] = (o, haut)

    # Le coffre de Rose, son couvercle (charnière derrière), et la petite boîte des énigmes.
    o = []
    for i in range(3):
        z = 0.09 + i * 0.145
        o.append(boite(planche, (0.98, 0.05, 0.14), (0, -0.275, z), arrondi=0.02, segments=1, tordu=0.005))
        o.append(boite(planche, (0.98, 0.05, 0.14), (0, 0.275, z), arrondi=0.02, segments=1, tordu=0.005))
        for x in (-0.465, 0.465):
            o.append(boite(long, (0.05, 0.52, 0.14), (x, 0, z), arrondi=0.02, segments=1, tordu=0.005))
    o.append(boite(planche, (0.92, 0.52, 0.04), (0, 0, 0.04), arrondi=0))
    o.append(boule(paille, 1, (0, 0, 0.26), taille=(0.42, 0.23, 0.05), cotes=12))
    for x in (-0.36, 0.36):
        o.append(boite(laiton, (0.075, 0.6, 0.45), (x, 0, 0.235), arrondi=0.012, segments=1))
    # Les bandes de laiton ne ferment pas l'intérieur : elles s'arrêtent aux planches.
    for b in o[-2:]:
        bpy.data.objects.remove(b)
    del o[-2:]
    for x in (-0.36, 0.36):
        for y in (-0.304, 0.304):
            o.append(boite(laiton, (0.075, 0.018, 0.44), (x, y, 0.235), arrondi=0.006, segments=1))
    g['coffre'] = (o, (0, 0, 0))
    o = []
    for i in range(6):
        a = math.pi * (i + 0.5) / 6
        o.append(boite(planche, (0.99, 0.165, 0.045), (0, -math.cos(a) * 0.27, 0.455 + math.sin(a) * 0.17), ((math.pi / 2 - a) * 0.72, 0, 0), arrondi=0.015, segments=1, tordu=0.004))
    for x in (-0.36, 0.36):
        for i in range(8):
            a = math.pi * (i + 0.5) / 8
            o.append(boite(laiton, (0.075, 0.125, 0.014), (x, -math.cos(a) * 0.30, 0.468 + math.sin(a) * 0.185), ((math.pi / 2 - a) * 0.72, 0, 0), arrondi=0, segments=1))
    for x in (-0.47, 0.47):
        demi = [(-math.cos(math.pi * i / 8) * 0.27, 0.45 + math.sin(math.pi * i / 8) * 0.165) for i in range(9)]
        o.append(plaque(long, demi, 0.04, (x, 0, 0), (0, 0, math.pi / 2), arrondi=0))
    o.append(boite(laiton, (0.42, 0.03, 0.10), (0, -0.315, 0.425), arrondi=0.015, segments=1))
    for i in range(6):
        o.append(boite(long, (0.05, 0.012, 0.062), (-0.155 + i * 0.062, -0.332, 0.425), arrondi=0.006, segments=1))
    g['couvercle'] = (o, (0, 0.29, 0.44))
    o = [boite(bleu, (0.34, 0.22, 0.16), (0, 0, 0.08), arrondi=0.03), boite(bleu, (0.36, 0.24, 0.06), (0, 0, 0.18), arrondi=0.025), plaque(blanc, [(x * 0.05, z * 0.05) for x, z in ((0, -1), (0.75, -0.2), (0.95, 0.35), (0.55, 0.75), (0, 0.4), (-0.55, 0.75), (-0.95, 0.35), (-0.75, -0.2))], 0.012, (0, -0.115, 0.075), arrondi=0), anneau(laiton, 0.035, 0.008, (0, 0, 0.215), (math.pi / 2, 0, 0), cotes=14, petits=6)]
    g['boite'] = (o, (0, 0, 0))
    noeuds = {o.name: o for o in finir('tortue-objets', g, texture=1024, passes=24, apercu=False)}
    for nom, objets in (('soin-manger', ('gamelle', 'pissenlit')), ('soin-bain', ('bassine', 'eau')), ('soin-brosse', ('brosse',)), ('soin-jeu', ('ballon',)), ('icone-pissenlit', ('pissenlit',)), *((f'tortue-{a}', (a,)) for a in ('noeud', 'chapeau', 'fleur', 'echarpe', 'couronne'))):
        vignette(nom, [noeuds[x] for x in objets])
    # Tout étalé, pour le regarder d'un coup d'œil.
    for nom, (x, y) in {'enclos': (0, 0), 'cabane': (0, 2.3), 'bassine': (0, 3.6), 'eau': (0, 3.6), 'paille': (0, 5.2), 'gamelle': (2.0, 3.4), 'pissenlit': (2.0, 2.9), 'ballon': (2.0, 2.5), 'brosse': (2.0, 2.1), 'boite': (2.0, 1.6), 'coffre': (2.0, 0.6), 'couvercle': (2.0, 0.6), 'noeud': (1.6, -0.4), 'chapeau': (1.6, -0.9), 'fleur': (1.6, -1.4), 'echarpe': (1.6, -1.9), 'couronne': (1.6, -2.4)}.items():
        noeuds[nom].location += Vector((x, y, 0))
    vignette('../paille', [noeuds['paille']], 700)
    vignette('../tortue-objets', list(noeuds.values()), taille=1500)


def vignette(nom, objets, taille=256):
    """Une petite image sur fond transparent, pour les boutons du jeu."""
    sc = bpy.context.scene
    caches = [o for o in bpy.data.objects if o.type == 'MESH' and o not in objets]
    for o in caches:
        o.hide_render = True
    pts = [o.matrix_world @ Vector(c) for o in objets for c in o.bound_box]
    centre = sum(pts, Vector()) / len(pts)
    cam = bpy.data.objects.new('cam-vignette', bpy.data.cameras.new('cam-vignette'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sens = Vector((0.82, -0.32, 0.62)).normalized()
    cam.location = centre + sens * 6
    cam.rotation_euler = (-sens).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.view_layer.update()
    inverse = cam.matrix_world.inverted()
    vus = [inverse @ p for p in pts]
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = 2.08 * max(max(abs(p.x), abs(p.y)) for p in vus)
    lampes = []
    for rot, force in (((0.7, 0.25, 1.1), 3.0), ((-0.4, 0.9, 0), 1.0)):
        s = bpy.data.objects.new('lampe', bpy.data.lights.new('lampe', 'SUN'))
        s.data.energy, s.rotation_euler = force, rot
        sc.collection.objects.link(s)
        lampes.append(s)
    sc.world.use_nodes = True
    sc.world.node_tree.nodes[0].inputs[0].default_value = (0.85, 0.88, 0.95, 1)
    sc.world.node_tree.nodes[0].inputs[1].default_value = 0.7
    sc.render.engine = 'BLENDER_EEVEE'
    sc.view_settings.view_transform = 'Standard'
    sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = taille
    sc.render.filepath = os.path.join(atelier.SORTIE, 'icones', f'{nom}.png')
    bpy.ops.render.render(write_still=True)
    sc.render.film_transparent = False
    for o in (cam, *lampes):
        bpy.data.objects.remove(o)
    for o in caches:
        o.hide_render = False


if __name__ == '__main__':
    for ident in [a for a in sys.argv[sys.argv.index('--') + 1:] if not a.startswith('--')]:
        MODELES[ident]()
