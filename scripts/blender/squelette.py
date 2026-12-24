"""Donne un squelette et des gestes à un modèle qui n'en a pas (les animaux de Tripo).

Repère du modèle, dans Blender : l'avant vers +X, la gauche vers +Y, le haut vers +Z. Un « os » est
un segment avec un rayon : il emporte les points proches de lui, de moins en moins vers le bord.
Un geste est une fonction du temps (0 à 1) qui rend, pour chaque os, une rotation en degrés (autour
des axes du modèle) et, au besoin, un déplacement."""

import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = os.path.join(RACINE, 'node_modules', '.cache', 'modeles')
IPS = 24


def doux(a, b, x):
    """0 avant a, 1 après b, en douceur (a peut être plus grand que b)."""
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def onde(t, tours=1, dephasage=0.0):
    return math.sin((t * tours + dephasage) * math.tau)


def bosse(t, debut, fin):
    """0, puis 1 au milieu, puis 0 : un petit geste entre deux instants."""
    return math.sin((t - debut) / (fin - debut) * math.pi) ** 2 if debut < t < fin else 0.0


def _distance(p, a, b):
    ab = b - a
    k = max(0.0, min(1.0, (p - a).dot(ab) / max(1e-9, ab.length_squared)))
    return (p - (a + ab * k)).length


class Bete:
    def __init__(self, ident):
        self.ident = ident
        bpy.ops.wm.read_factory_settings(use_empty=True)
        # L'original de Tripo, gardé à part : refaire le squelette ne part jamais d'un modèle déjà animé.
        source = os.path.join(os.path.dirname(__file__), 'sources', f'{ident}.glb')
        bpy.ops.import_scene.gltf(filepath=source)
        self.maille = next(o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith('Ico'))
        m = self.maille
        monde = m.matrix_world.copy()
        m.parent = None
        m.data.transform(monde)
        m.matrix_world = Matrix.Identity(4)
        for o in list(bpy.data.objects):
            if o != m:
                bpy.data.objects.remove(o)
        m.name = m.data.name = ident
        self.os = []

    def poser_os(self, nom, parent, tete, queue, rayon=0.0, ou=None):
        """rayon 0 : l'os n'emporte rien par sa distance. ou(p) : 0 à 1, là où il a le droit d'agir."""
        self.os.append((nom, parent, Vector(tete), Vector(queue), rayon, ou))

    def ajouter_aile(self, nom, contour, epaisseur, uv_de):
        """Une aile dépliée (cachée tant que son os est tout petit), de la couleur du point uv_de."""
        me = self.maille.data
        uv = me.uv_layers.active.data
        proche = min(me.loops, key=lambda l: (me.vertices[l.vertex_index].co - Vector(uv_de)).length_squared)
        coin = tuple(uv[proche.index].uv)
        k = len(contour)
        c = sum((Vector(p) for p in contour), Vector()) / k
        pts = [Vector(p) for p in contour] + [c + Vector((0, 0, epaisseur)), c - Vector((0, 0, epaisseur))]
        faces = [(i, (i + 1) % k, k) for i in range(k)] + [((i + 1) % k, i, k + 1) for i in range(k)]
        am = bpy.data.meshes.new(nom)
        am.from_pydata(pts, [], faces)
        am.validate()
        o = bpy.data.objects.new(nom, am)
        bpy.context.collection.objects.link(o)
        am.materials.append(me.materials[0])
        couche = am.uv_layers.new(name=me.uv_layers.active.name)
        for d in couche.data:
            d.uv = coin
        g = o.vertex_groups.new(name=nom)
        g.add(list(range(len(pts))), 1.0, 'REPLACE')
        return o

    @classmethod
    def de(cls, ident, maille):
        """Une bête modelée ici (tortue.py), pas importée : chaque pièce porte déjà le nom de son os."""
        b = cls.__new__(cls)
        b.ident, b.maille, b.os = ident, maille, []
        maille.name = maille.data.name = ident
        return b

    def lier(self, ailes=(), pieces=False):
        """pieces : les points ont déjà leurs os (voir « de ») ; sinon, ils les trouvent par la distance."""
        ad = bpy.data.armatures.new(f'os-{self.ident}')
        a = self.arm = bpy.data.objects.new(f'os-{self.ident}', ad)
        bpy.context.collection.objects.link(a)
        bpy.context.view_layer.objects.active = a
        bpy.ops.object.select_all(action='DESELECT')
        a.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT')
        for nom, parent, t, q, _, _ in self.os:
            e = ad.edit_bones.new(nom)
            e.head, e.tail = t, q
            if parent:
                e.parent = ad.edit_bones[parent]
        bpy.ops.object.mode_set(mode='OBJECT')
        m = self.maille
        groupes = {} if pieces else {nom: m.vertex_groups.new(name=nom) for nom, *_ in self.os}
        base = self.os[0][0]
        for v in () if pieces else m.data.vertices:
            parts = {}
            for nom, _, t, q, r, ou in self.os[1:]:
                if not r:
                    continue
                w = doux(r, r * 0.45, _distance(v.co, t, q))
                if w and ou:
                    w *= ou(v.co)
                if w > 0.004:
                    parts[nom] = w
            # Quatre os au plus par point ; ce qui reste suit le premier os, le corps.
            parts = dict(sorted(parts.items(), key=lambda x: -x[1])[:3])
            s = sum(parts.values())
            if s > 1:
                parts = {n: w / s for n, w in parts.items()}
            elif s < 1:
                parts[base] = 1 - s
            for n, w in parts.items():
                groupes[n].add([v.index], w, 'REPLACE')
        if ailes:
            bpy.ops.object.select_all(action='DESELECT')
            for o in ailes:
                o.select_set(True)
            m.select_set(True)
            bpy.context.view_layer.objects.active = m
            bpy.ops.object.join()
        m.parent = a
        md = m.modifiers.new('os', 'ARMATURE')
        md.object = a
        for p in a.pose.bones:
            p.rotation_mode = 'QUATERNION'

    def geste(self, nom, duree, pose):
        """pose(t) rend { os : (rx, ry, rz) } ou { os : ((rx, ry, rz), (dx, dy, dz), taille) }."""
        a = self.arm
        a.animation_data_create()
        action = bpy.data.actions.new(nom)
        a.animation_data.action = action
        n = max(2, round(duree * IPS))
        avant = {}
        for i in range(n + 1):
            p = pose(i / n)
            for b in a.pose.bones:
                r = p.get(b.name, (0, 0, 0))
                rot, bouge, taille = (r, (0, 0, 0), 1) if not hasattr(r[0], '__len__') else (*r, *((0, 0, 0), 1)[len(r) - 1:])
                repos = b.bone.matrix_local.to_3x3()
                q = (repos.inverted() @ Euler([math.radians(x) for x in rot], 'XYZ').to_matrix() @ repos).to_quaternion()
                if b.name in avant and avant[b.name].dot(q) < 0:
                    q = -q
                avant[b.name] = q
                b.rotation_quaternion = q
                b.location = repos.inverted() @ Vector(bouge)
                b.scale = (taille,) * 3
                b.keyframe_insert('rotation_quaternion', frame=i)
                b.keyframe_insert('location', frame=i)
                b.keyframe_insert('scale', frame=i)
        action.use_fake_user = True
        self.gestes = getattr(self, 'gestes', []) + [action]

    def exporter(self, image='AUTO'):
        a = self.arm
        os.makedirs(SORTIE, exist_ok=True)
        bpy.context.scene.render.fps = IPS
        bpy.ops.object.select_all(action='DESELECT')
        a.select_set(True)
        self.maille.select_set(True)
        bpy.context.view_layer.objects.active = a
        bpy.ops.export_scene.gltf(filepath=os.path.join(SORTIE, f'{self.ident}.brut.glb'), export_format='GLB', use_selection=True, export_image_format=image, export_image_quality=88, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_optimize_animation_size=True, export_influence_nb=4)
        t = sum(len(p.vertices) - 2 for p in self.maille.data.polygons)
        print(f'MODELE {self.ident} : {t} triangles, {len(self.os)} os, gestes {", ".join(x.name for x in self.gestes)}')
        if '--planche' in sys.argv:
            self.planche()

    def planche(self, images=6):
        """Chaque geste en six images : pour le vérifier avant de l'essayer dans le jeu."""
        sc = bpy.context.scene
        cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
        sc.collection.objects.link(cam)
        sc.camera = cam
        cam.data.type = 'ORTHO'
        cam.data.ortho_scale = 1.9
        cam.location = (7, -10, 4.2)
        cam.rotation_euler = (-cam.location).to_track_quat('-Z', 'Y').to_euler()
        s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN'))
        s.data.energy = 3.2
        s.rotation_euler = (0.8, 0.2, 0.6)
        sc.collection.objects.link(s)
        sc.world = bpy.data.worlds.new('w')
        sc.world.use_nodes = True
        sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.75, 0.8, 0.88, 1)
        sc.render.engine = 'BLENDER_EEVEE'
        sc.view_settings.view_transform = 'Standard'
        sc.render.resolution_x = sc.render.resolution_y = 230
        sc.eevee.taa_render_samples = 8
        for g in self.gestes:
            self.arm.animation_data.action = g
            fin = g.frame_range[1]
            for i in range(images):
                sc.frame_set(round(fin * i / images))
                sc.render.filepath = os.path.join(SORTIE, 'planches', f'{self.ident}-{g.name}-{i}.png')
                bpy.ops.render.render(write_still=True)
