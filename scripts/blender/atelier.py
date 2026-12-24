"""L'atelier Blender de MiniVille : des formes arrondies, une peinture « faite main » et ses ombres,
cuites ensemble dans une seule petite texture, puis un GLB léger dans public/modeles/.

Chaque modèle a son script (tableau.py, manege.py…), lancé sans ouvrir la fenêtre de Blender :

    node scripts/blender/faire.mjs ID…

On construit le devant vers -Y (la vue de face de Blender), en mètres, le pied à z = 0. À l'export,
le devant passe vers +X, comme les modèles de Tripo : « poser » les traite tous pareil.
"""

import math
import os
import random
import sys
import time

import bpy
from mathutils import Matrix, Vector

RACINE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SORTIE = os.environ.get('MINIVILLE_SORTIE') or os.path.join(RACINE, 'node_modules', '.cache', 'modeles')
hasard = random.Random(7)


def neuf(graine=7):
    """Une scène vide, et un hasard qui donne toujours le même modèle."""
    hasard.seed(graine)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.world = bpy.data.worlds.new('monde')


# --- La peinture ----------------------------------------------------------------------------------

def _lineaire(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rvb(hexa):
    return tuple(_lineaire(((hexa >> d) & 255) / 255) for d in (16, 8, 0)) + (1.0,)


def peinture(nom, couleur, sombre=None, clair=None, grain='doux', force=0.5, bords=0.35, taches=3.0, axe=2):
    """Une matière peinte : la couleur varie par grandes touches, les creux sont plus sombres et plus
    chauds, les arêtes plus claires. grain : doux, bois (veines le long de l'axe), pierre."""
    m = bpy.data.materials.get(nom)
    if m:
        return m
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links
    n.clear()

    def melange(a, b, f, mode='MIX'):
        x = n.new('ShaderNodeMix')
        x.data_type = 'RGBA'
        x.blend_type = mode
        x.clamp_factor = True
        entrees = [e for e in x.inputs if e.enabled]
        for e, v in zip(entrees, (f, a, b)):
            if hasattr(v, 'links'):
                l.new(v, e)
            else:
                e.default_value = v
        return next(s for s in x.outputs if s.enabled)

    def rampe(entree, a, b):
        r = n.new('ShaderNodeMapRange')
        r.interpolation_type = 'SMOOTHSTEP'
        l.new(entree, r.inputs['Value'])
        r.inputs['From Min'].default_value, r.inputs['From Max'].default_value = a, b
        return r.outputs['Result']

    base = rvb(couleur)
    s = rvb(sombre) if sombre is not None else tuple(c * 0.52 for c in base[:3]) + (1,)
    c = rvb(clair) if clair is not None else tuple(min(1, x * 1.35 + 0.03) for x in base[:3]) + (1,)
    # Dans le repère de chaque objet : chaque planche, chaque pierre a son propre dessin.
    coord = n.new('ShaderNodeTexCoord')
    info = n.new('ShaderNodeObjectInfo')
    place = n.new('ShaderNodeMapping')
    l.new(coord.outputs['Object'], place.inputs['Vector'])
    decale = n.new('ShaderNodeCombineXYZ')
    fois = n.new('ShaderNodeMath')
    fois.operation = 'MULTIPLY'
    fois.inputs[1].default_value = 40
    l.new(info.outputs['Random'], fois.inputs[0])
    for e in decale.inputs:
        l.new(fois.outputs[0], e)
    l.new(decale.outputs[0], place.inputs['Location'])
    if grain == 'bois':
        e = [9.0, 9.0, 9.0]
        e[axe] = 0.7
        place.inputs['Scale'].default_value = e

    def bruit(echelle, detail):
        t = n.new('ShaderNodeTexNoise')
        l.new(place.outputs[0], t.inputs['Vector'])
        t.inputs['Scale'].default_value = echelle
        t.inputs['Detail'].default_value = detail
        return t.outputs[0]

    grand = bruit(taches if grain != 'bois' else 1.1, 2)
    fin = bruit({'bois': 3.2, 'pierre': 14}.get(grain, 9), 4)
    teinte = melange(s, base, rampe(grand, 0.22, 0.5))
    teinte = melange(teinte, c, rampe(grand, 0.52, 0.85))
    teinte = melange(base, teinte, force)
    fonce = melange(teinte, s, rampe(fin, 0.56, 0.78))
    teinte = melange(teinte, fonce, force * (0.9 if grain != 'doux' else 0.35))
    # Un objet un peu plus clair ou plus sombre que son voisin.
    ton = n.new('ShaderNodeMapRange')
    l.new(info.outputs['Random'], ton.inputs['Value'])
    ecart = 0.0 if grain == 'doux' else 0.16
    ton.inputs['To Min'].default_value, ton.inputs['To Max'].default_value = 1 - ecart, 1 + ecart
    teinte = melange(teinte, ton.outputs['Result'], 1.0, 'MULTIPLY')
    # Les arêtes usées, plus claires : là où la normale arrondie s'écarte de la vraie.
    if bords:
        rond = n.new('ShaderNodeBevel')
        rond.samples = 6
        rond.inputs['Radius'].default_value = 0.035
        geo = n.new('ShaderNodeNewGeometry')
        pt = n.new('ShaderNodeVectorMath')
        pt.operation = 'DOT_PRODUCT'
        l.new(rond.outputs[0], pt.inputs[0])
        l.new(geo.outputs['Normal'], pt.inputs[1])
        inv = n.new('ShaderNodeMath')
        inv.operation = 'SUBTRACT'
        inv.inputs[0].default_value = 1
        l.new(pt.outputs['Value'], inv.inputs[1])
        doux = n.new('ShaderNodeMath')
        doux.operation = 'MULTIPLY'
        doux.inputs[1].default_value = bords
        l.new(rampe(inv.outputs[0], 0.01, 0.14), doux.inputs[0])
        teinte = melange(teinte, c, doux.outputs[0])
    # Les creux : l'ombre que l'objet se fait à lui-même, un peu chaude.
    ao = n.new('ShaderNodeAmbientOcclusion')
    ao.samples = 12
    ao.inputs['Distance'].default_value = 0.45
    creux = melange((0.30, 0.22, 0.24, 1), (1, 1, 1, 1), rampe(ao.outputs['AO'], 0.12, 0.92))
    teinte = melange(teinte, creux, 1.0, 'MULTIPLY')
    em = n.new('ShaderNodeEmission')
    l.new(teinte, em.inputs[0])
    fin_ = n.new('ShaderNodeOutputMaterial')
    l.new(em.outputs[0], fin_.inputs[0])
    return m


# --- Les formes -----------------------------------------------------------------------------------

def _objet(nom, mat, pos, rot, arrondi, segments, lisse=True):
    o = bpy.context.object
    o.name = nom
    o.location = pos
    o.rotation_euler = rot
    if mat:
        o.data.materials.append(mat)
    if arrondi:
        b = o.modifiers.new('bord', 'BEVEL')
        b.width, b.segments, b.limit_method, b.angle_limit = arrondi, segments, 'ANGLE', math.radians(35)
        b.harden_normals = False
    if lisse:
        bpy.ops.object.shade_smooth()
    return o


def _figer(o):
    """Applique les modificateurs et la taille (le motif de la peinture est en mètres)."""
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for md in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)
    return o


def boite(mat, taille, pos=(0, 0, 0), rot=(0, 0, 0), arrondi=0.03, segments=2, tordu=0.0, nom='boite'):
    """Une boîte aux arêtes rondes. tordu : ses coins bougent un peu, comme taillée à la main."""
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = _objet(nom, mat, pos, rot, 0, 0)
    o.scale = taille
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if tordu:
        for v in o.data.vertices:
            v.co += Vector([hasard.uniform(-tordu, tordu) for _ in range(3)])
    if arrondi:
        b = o.modifiers.new('bord', 'BEVEL')
        b.width, b.segments = min(arrondi, min(taille) * 0.45), segments
    return _figer(o)


def tube(mat, r, h, pos=(0, 0, 0), rot=(0, 0, 0), r2=None, cotes=16, arrondi=0.02, segments=2, nom='tube'):
    """Un cylindre (ou un cône tronqué : r2 en haut), centré sur pos."""
    bpy.ops.mesh.primitive_cone_add(vertices=cotes, radius1=r, radius2=r if r2 is None else r2, depth=h)
    return _figer(_objet(nom, mat, pos, rot, arrondi, segments))


def boule(mat, r, pos=(0, 0, 0), rot=(0, 0, 0), taille=(1, 1, 1), cotes=16, nom='boule'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=cotes, ring_count=max(6, cotes // 2), radius=r)
    o = _objet(nom, mat, pos, rot, 0, 0)
    o.scale = taille
    return _figer(o)


def anneau(mat, r, epaisseur, pos=(0, 0, 0), rot=(0, 0, 0), cotes=28, petits=8, taille=(1, 1, 1), nom='anneau'):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=epaisseur, major_segments=cotes, minor_segments=petits)
    o = _objet(nom, mat, pos, rot, 0, 0)
    o.scale = taille
    return _figer(o)


def maillage(mat, points, faces, pos=(0, 0, 0), rot=(0, 0, 0), arrondi=0.0, segments=2, lisse=True, recalculer=True, nom='maillage'):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(points, [], faces)
    me.validate()
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    if recalculer:
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')
    return _figer(_objet(nom, mat, pos, rot, arrondi, segments, lisse))


def plaque(mat, contour, epaisseur, pos=(0, 0, 0), rot=(0, 0, 0), arrondi=0.02, segments=2, nom='plaque'):
    """Un contour (x, z) vu de face, épais le long de y."""
    k = len(contour)
    e = epaisseur / 2
    pts = [(x, -e, z) for x, z in contour] + [(x, e, z) for x, z in contour]
    faces = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))]
    faces += [(i, (i + 1) % k, (i + 1) % k + k, i + k) for i in range(k)]
    return maillage(mat, pts, faces, pos, rot, arrondi, segments, nom=nom)


def tournage(mat, profil, pos=(0, 0, 0), rot=(0, 0, 0), cotes=32, taille=(1, 1, 1), nom='tournage'):
    """Un profil (rayon, hauteur) qui tourne autour de z."""
    pts, faces = [], []
    k = len(profil)
    for i in range(cotes):
        a = i / cotes * math.tau
        pts += [(r * math.cos(a) * taille[0], r * math.sin(a) * taille[1], z * taille[2]) for r, z in profil]
    for i in range(cotes):
        j = (i + 1) % cotes
        faces += [(i * k + q, j * k + q, j * k + q + 1, i * k + q + 1) for q in range(k - 1)]
    o = maillage(mat, pts, faces, pos, rot, nom=nom)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=0.0005)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def tuyau(mat, points, r, cotes=8, ferme=False, pointu=False, nom='tuyau'):
    """Un tube souple qui passe par ces points."""
    c = bpy.data.curves.new(nom, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.resolution_u = '3D', r, max(1, cotes // 4), 4
    c.use_fill_caps = True
    s = c.splines.new('NURBS' if len(points) > 3 else 'POLY')
    s.points.add(len(points) - 1)
    for i, p in enumerate(points):
        s.points[i].co = (*p, 1)
        s.points[i].radius = 1 - 0.85 * i / (len(points) - 1) if pointu else 1
    s.use_endpoint_u, s.use_cyclic_u, s.order_u = True, ferme, min(4, len(points))
    o = bpy.data.objects.new(nom, c)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target='MESH')
    return _figer(_objet(nom, mat, (0, 0, 0), (0, 0, 0), 0, 0))


def feuille(mat, r, pos, rot, nom='feuille'):
    """Une feuille de lierre, un peu bombée, vue de face."""
    bord = [(0, -1), (0.75, -0.55), (0.95, 0.2), (0.35, 0.3), (0, 1.1), (-0.35, 0.3), (-0.95, 0.2), (-0.75, -0.55)]
    pts = [(0, -0.28 * r, 0)] + [(x * r, 0, z * r) for x, z in bord]
    return maillage(mat, pts, [(0, 1 + i, 1 + (i + 1) % 8) for i in range(8)], pos, rot, recalculer=False, nom=nom)


def etoile_contour(r, creux=0.5, branches=5):
    return [((r if i % 2 == 0 else r * creux) * math.sin(i * math.pi / branches), (r if i % 2 == 0 else r * creux) * math.cos(i * math.pi / branches)) for i in range(branches * 2)]


def joindre(objets, nom, pivot=(0, 0, 0)):
    """Ces formes n'en font plus qu'une ; pivot : le point autour duquel elle tournera dans le jeu."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objets:
        # La peinture suit l'objet : son repère et sa part de hasard se perdent en joignant.
        o.select_set(True)
    bpy.context.view_layer.objects.active = objets[0]
    if len(objets) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    o.data.transform(Matrix.Translation(-Vector(pivot)))
    o.location = pivot
    o.name = o.data.name = nom
    return o


# --- La cuisson et l'export -----------------------------------------------------------------------

def _moteur(passes):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = passes
    sc.cycles.use_denoising = False
    try:
        pr = bpy.context.preferences.addons['cycles'].preferences
        pr.compute_device_type = 'CUDA'
        pr.get_devices()
        for d in pr.devices:
            d.use = d.type == 'CUDA'
        sc.cycles.device = 'GPU'
    except Exception:
        sc.cycles.device = 'CPU'


RAPIDE = '--rapide' in sys.argv


def finir(ident, groupes, texture=512, passes=24, teintes=(), rugosite=0.85, sol=True, ecart=0.006, apercu=True):
    """groupes : { nom du nœud : ([objets], pivot) }. Peint le tout dans une seule texture et
    l'exporte. teintes : les peintures (par leur nom) que le jeu recolore ; elles sont cuites en clair."""
    depart = time.time()
    if RAPIDE:
        texture, passes = texture // 2, 4
    tous = [o for objets, _ in groupes.values() for o in objets]
    # Le temps de la cuisson, chaque groupe est à l'écart : une pièce mobile ne doit pas laisser son
    # ombre peinte sur ce qu'elle cache au départ.
    ecarts = [(o, i * 20) for i, (objets, _) in enumerate(groupes.values()) for o in objets]
    for o, d in ecarts:
        o.location.y += d
    if sol:
        # Le sol assombrit le pied des objets ; il n'est pas exporté.
        bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -0.002))
        bpy.context.object.name = 'sol'
    # Chaque forme est dépliée, puis toutes sont rangées ensemble dans la même texture.
    bpy.ops.object.select_all(action='DESELECT')
    for o in tous:
        if not o.data.uv_layers:
            # Le même nom que celui des formes de Blender : sinon, une fois joints, ils se perdent.
            o.data.uv_layers.new(name='UVMap')
        o.select_set(True)
    bpy.context.view_layer.objects.active = tous[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=ecart, area_weight=0.2)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=ecart)
    bpy.ops.object.mode_set(mode='OBJECT')
    print(f'TEMPS rangement {time.time() - depart:.0f} s')
    image = bpy.data.images.new(ident, texture, texture, alpha=False)
    mats = {m for o in tous for m in o.data.materials}
    for m in mats:
        t = m.node_tree.nodes.new('ShaderNodeTexImage')
        t.image = image
        m.node_tree.nodes.active = t
    _moteur(passes)
    bpy.ops.object.bake(type='EMIT', margin=6, use_clear=True)
    print(f'TEMPS cuisson {time.time() - depart:.0f} s')
    for o, d in ecarts:
        o.location.y -= d
    # La matière du jeu : la texture cuite, et rien d'autre.
    finales = {}

    def finale(m):
        nom = m.name if m.name in teintes else 'peint'
        if nom not in finales:
            f = bpy.data.materials.new(f'{ident}-{nom}')
            f.use_nodes = True
            n = f.node_tree.nodes
            p = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
            t = n.new('ShaderNodeTexImage')
            t.image = image
            f.node_tree.links.new(t.outputs[0], p.inputs['Base Color'])
            p.inputs['Roughness'].default_value = rugosite
            p.inputs['Metallic'].default_value = 0
            f.use_backface_culling = True
            finales[nom] = f
        return finales[nom]

    for o in tous:
        for i, m in enumerate(o.data.materials):
            o.data.materials[i] = finale(m)
    noeuds = [joindre(objets, nom, pivot) for nom, (objets, pivot) in groupes.items()]
    # Le devant passe de -Y à +X, comme les modèles de Tripo.
    quart = Matrix.Rotation(math.pi / 2, 4, 'Z')
    for o in noeuds:
        o.data.transform(quart)
        o.location = quart @ o.location
        while len(o.data.materials) > 1 and len(set(o.data.materials)) == 1:
            o.data.materials.pop()
    image.pack()
    if sol:
        bpy.data.objects.remove(bpy.data.objects['sol'])
    triangles = sum(len(p.vertices) - 2 for o in noeuds for p in o.data.polygons)
    os.makedirs(SORTIE, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in noeuds:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(SORTIE, f'{ident}.brut.glb'), export_format='GLB', use_selection=True, export_image_format='WEBP', export_image_quality=88, export_animations=False, export_apply=True)
    print(f'MODELE {ident} : {triangles} triangles, {len(noeuds)} nœuds')
    if apercu:
        photo(ident)
    return noeuds


def photo(ident, cap=35, plongee=24, taille=900):
    """Une image du résultat, pour le regarder avant de l'essayer dans le jeu."""
    sc = bpy.context.scene
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box]
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    centre, rayon = (mn + mx) / 2, (mx - mn).length / 2
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    a, b = math.radians(cap), math.radians(plongee)
    sens = Vector((math.cos(a) * math.cos(b), -math.sin(a) * math.cos(b), math.sin(b)))
    cam.location = centre + sens * rayon * 3.6
    cam.rotation_euler = (-sens).to_track_quat('-Z', 'Y').to_euler()
    cam.data.angle = math.radians(34)
    for rot, force in (((0.7, 0.25, 0.9), 3.2), ((-0.5, -0.4, 0), 0.8)):
        s = bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN'))
        s.data.energy = force
        s.data.angle = 0.15
        s.rotation_euler = rot
        sc.collection.objects.link(s)
    bpy.ops.mesh.primitive_plane_add(size=rayon * 30, location=(centre.x, centre.y, mn.z - 0.001))
    g = bpy.data.materials.new('sol-photo')
    g.use_nodes = True
    g.node_tree.nodes[0].inputs['Base Color'].default_value = (0.62, 0.7, 0.78, 1)
    bpy.context.object.data.materials.append(g)
    sc.world.use_nodes = True
    sc.world.node_tree.nodes[0].inputs[0].default_value = (0.75, 0.83, 0.95, 1)
    sc.world.node_tree.nodes[0].inputs[1].default_value = 0.6
    sc.render.engine = 'BLENDER_EEVEE'
    sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = taille
    sc.render.filepath = os.path.join(SORTIE, f'{ident}.png')
    bpy.ops.render.render(write_still=True)
