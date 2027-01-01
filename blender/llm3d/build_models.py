"""Builds every model used in the explainer, saves the .blend and exports models.glb.
Run:  blender --background --python build_models.py"""
import bpy, bmesh, json, math, os
from math import sin, cos, pi, radians
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'public', 'llm-3d', 'models.glb')
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

TOKENS = ['I', ' want', ' to', ' learn', ' how', ' L', 'LM', ' works']
ROWS = [[0, 1, 2], [3, 4], [5, 6, 7]]          # how the bar breaks on a phone
EXTRA = [' and', 'str', 'aw', 'berry']                  # blocks 8 to 11, used in later steps
PAD, HEIGHT, DEPTH = 0.17, 1.30, 0.46

# ---------- materials ----------
def mat(name, rgb, rough=0.5, metal=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*rgb, 1); return m
M = dict(block=mat('block', (.5, .5, .55), .25), letter=mat('letter', (.95, .95, .97), .35),
         skin=mat('skin', (.72, .42, .26), .55), hair=mat('hair', (.045, .022, .016), .42), blazer=mat('blazer', (.075, .085, .11), .7),
         lapel=mat('lapel', (.12, .135, .17), .65), shirt=mat('shirt', (.82, .82, .84), .7), ink=mat('ink', (.012, .01, .012), .25),
         white=mat('white', (1, 1, 1), .3), lip=mat('lip', (.36, .09, .07), .5), folder=mat('folder', (.78, .55, .28), .7), paper=mat('paper', (.93, .92, .88), .8))

def link(o, parent=None):
    scene.collection.objects.link(o)
    if parent: o.parent = parent
    return o
def finish(o, m, parent=None, smooth=True):
    o.data.materials.clear(); o.data.materials.append(m)
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
    if parent: o.parent = parent
    return o
def from_pydata(name, v, f, m, parent=None):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    return finish(link(bpy.data.objects.new(name, me)), m, parent)
def bake(o):
    """Apply modifiers and convert curves/text to a plain mesh."""
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); n = bpy.data.objects.new(o.name + '_m', me)
    n.matrix_world = o.matrix_world.copy(); link(n); name = o.name
    bpy.data.objects.remove(o); n.name = name; return n

# ---------- letters and digits ----------
font = bpy.data.fonts.load(os.path.join(bpy.utils.resource_path('LOCAL'), 'datafiles', 'fonts', 'Inter.woff2'))
def text(body, name='t', depth=0.035):
    c = bpy.data.curves.new(name, 'FONT'); c.body = body; c.font = font; c.size = 1; c.offset = 0.012
    c.extrude = depth; c.bevel_depth = 0.008; c.bevel_resolution = 1; c.resolution_u = 5
    return link(bpy.data.objects.new(name, c))
def width(s):
    o = text(s); bpy.context.view_layer.update(); w = o.dimensions.x; bpy.data.objects.remove(o); return w
edge = width('||')
adv = {ch: width(f'|{ch}|') - edge for ch in sorted(set(''.join(TOKENS + EXTRA)) | set('0123456789'))}
for ch in adv:
    if ch == ' ': continue
    o = bake(text(ch, f'glyph_{ord(ch)}'))
    o.data.transform(__import__('mathutils').Matrix.Rotation(pi / 2, 4, 'X'))   # stand up, face the viewer
    finish(o, M['letter'], smooth=False)

# ---------- blocks and bars ----------
def slab(name, w, bevel=0.10):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = (w, DEPTH, HEIGHT)
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 5; b.harden_normals = True
    finish(o, M['block']); return bake(o)
widths = [sum(adv[c] for c in t) + 2 * PAD for t in TOKENS + EXTRA]
for i, w in enumerate(widths): slab(f'block_{i}', w)
slab('bar_all', sum(widths[:len(TOKENS)]))
for r, ids in enumerate(ROWS): slab(f'bar_{r}', sum(widths[i] for i in ids))

# ---------- the intern ----------
def sphere(name, loc, scale, m, parent, seg=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=1); o = bpy.context.object; o.name = name
    o.data.transform(__import__('mathutils').Matrix.Diagonal((*scale, 1))); o.location = loc; return finish(o, m, parent)
def tube(name, pts, radii, m, parent):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = 1; c.bevel_resolution = 4; c.resolution_u = 8; c.use_fill_caps = True
    s = c.splines.new('NURBS'); s.points.add(len(pts) - 1); s.use_endpoint_u = True; s.order_u = 3
    for p, q, r in zip(s.points, pts, radii): p.co = (*q, 1); p.radius = r
    o = bake(link(bpy.data.objects.new(name, c))); return finish(o, m, parent)
def character(M, LONG, glasses=False):
    root = link(bpy.data.objects.new('intern', None))
    PROFILE = [(.66, .30), (.74, .315), (.95, .262), (1.08, .27), (1.25, .315), (1.36, .30), (1.44, .19), (1.48, .10)]
    def rad(z):
        for (a, r), (b, s) in zip(PROFILE, PROFILE[1:]):
            if a <= z <= b: t = (z - a) / (b - a); t = t * t * (3 - 2 * t); return r + (s - r) * t
        return PROFILE[0][1] if z < PROFILE[0][0] else PROFILE[-1][1]
    def surf(z, a, lift=0): r = rad(z) + lift; return (r * sin(a), -r * .72 * cos(a), z)      # a = 0 faces the viewer
    N, R = 36, 40
    v = [surf(.66 + (1.48 - .66) * j / R, 2 * pi * i / N) for j in range(R + 1) for i in range(N)]
    f = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(R) for i in range(N)]
    v.append((0, 0, .66)); f += [(len(v) - 1, (i + 1) % N, i) for i in range(N)]
    from_pydata('torso', v, f, M['blazer'], root)
    def patch(name, left, right, z0, z1, lift, m, n=16, k=8):
        """A piece of cloth laid on the torso between two edge angles, given as functions of height 0..1."""
        v = [surf(z0 + (z1 - z0) * j / n, left(j / n) + (right(j / n) - left(j / n)) * i / k, lift) for j in range(n + 1) for i in range(k + 1)]
        f = [(j * (k + 1) + i, j * (k + 1) + i + 1, (j + 1) * (k + 1) + i + 1, (j + 1) * (k + 1) + i) for j in range(n) for i in range(k)]
        return from_pydata(name, v, f, m, root)
    patch('shirt', lambda t: -.02 - .62 * t, lambda t: .02 + .62 * t, .98, 1.45, .006, M['shirt'])
    for s in (-1, 1):
        a, b = (lambda t, s=s: s * (.02 + .60 * t)), (lambda t, s=s: s * (.06 + .60 * t + .55 * sin(pi * min(1, t * 1.05)) ** 1.0 * .55))
        patch(f'lapel{s}', a if s > 0 else b, b if s > 0 else a, .97, 1.45, .014, M['lapel'])
    sphere('button', surf(.90, 0, .008), (.018, .010, .018), M['ink'], root, 12)
    for s in (-1, 1):
        tube(f'leg{s}', [(s * .135, 0, .74), (s * .14, 0, .40), (s * .14, 0, .07)], [.145, .118, .098], M['blazer'], root)
        sphere(f'shoe{s}', (s * .145, -.055, .06), (.095, .165, .065), M['ink'], root, 20)
    tube('neck', [(0, 0, 1.40), (0, 0, 1.62)], [.085, .085], M['skin'], root)
    # arm that holds the folder
    tube('armHold', [(.27, .0, 1.33), (.42, .02, 1.08), (.37, -.16, .93), (.12, -.30, .99)], [.092, .085, .076, .066], M['blazer'], root)
    sphere('handHold', (.07, -.325, 1.0), (.066, .056, .066), M['skin'], root, 20)
    bpy.ops.mesh.primitive_cube_add(size=1); fo = bpy.context.object; fo.name = 'folder'; fo.scale = (.40, .035, .50); bpy.ops.object.transform_apply(scale=True)
    fo.modifiers.new('b', 'BEVEL').width = .012; fo = finish(bake(fo), M['folder'], root, False); fo.location = (.12, -.255, 1.03); fo.rotation_euler = (radians(-10), 0, radians(-7))
    bpy.ops.mesh.primitive_cube_add(size=1); pa = bpy.context.object; pa.name = 'paper'; pa.scale = (.36, .02, .50); bpy.ops.object.transform_apply(scale=True)
    finish(pa, M['paper'], fo, False); pa.location = (0, .002, .025)
    # free arm, pivots at the shoulder so the browser can move it
    arm = link(bpy.data.objects.new('armFree', None), root); arm.location = (-.27, 0, 1.33)
    tube('armFreeMesh', [(0, 0, 0), (-.10, .01, -.20), (-.13, -.03, -.40), (-.12, -.08, -.55)], [.092, .085, .076, .064], M['blazer'], arm)
    sphere('handFree', (-.12, -.09, -.60), (.062, .058, .072), M['skin'], arm, 20)
    # head, pivots at the neck
    head = link(bpy.data.objects.new('head', None), root); head.location = (0, 0, 1.56); C = .40
    sphere('face', (0, 0, C), (.40, .375, .42), M['skin'], head, 40)
    for s in (-1, 1): sphere(f'ear{s}', (s * .385, .02, C - .03), (.05, .06, .085), M['skin'], head, 16)
    def hair():
        n, k, v, f = 34, 44, [], []
        for j in range(n + 1):
            t = j / n
            gap = 0 if t < .27 else radians(66) * min(1, (t - .27) / .17) ** .55
            if t < .55: ph = t / .55 * radians(98); r, z = .455 * sin(ph), .47 * cos(ph)
            else: q = (t - .55) / .45; r = .455 * sin(radians(98)) + .055 * sin(q * pi * .75) - .05 * q * q; z = .47 * cos(radians(98)) - q * LONG
            for i in range(k + 1):
                a = gap + (2 * pi - 2 * gap) * i / k
                side = 1 + .035 * sin(a * 9 + t * 3) * min(1, t * 1.6)          # soft locks
                v.append((r * side * sin(a), -r * side * cos(a) * .97 + .015, C + .01 + z))
        for j in range(n):
            for i in range(k):
                p = j * (k + 1) + i; f.append((p, p + k + 1, p + k + 2, p + 1))
        me = bpy.data.meshes.new('hair'); me.from_pydata(v, [], f); b = bmesh.new(); b.from_mesh(me)
        bmesh.ops.remove_doubles(b, verts=b.verts, dist=.0005); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
        o = link(bpy.data.objects.new('hair', me)); s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = .055; s.offset = 0
        s = o.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = 1
        return finish(bake(o), M['hair'], head)
    hair()
    def on_face(x, z, lift=0):
        return (x, -(.375 + lift) * math.sqrt(max(0, 1 - (x / .40) ** 2 - (z / .42) ** 2)), C + z)
    for s in (-1, 1):
        sphere('eyeR' if s < 0 else 'eyeL', on_face(s * .145, -.02, -.004), (.046, .022, .070), M['ink'], head, 20)
        sphere(f'glint{s}', on_face(s * .145 + .016, .012, .022), (.013, .007, .017), M['white'], head, 10)
        tube(f'brow{s}', [on_face(s * .085, .118, .006), on_face(s * .15, .150, .006), on_face(s * .215, .120, .006)], [.011, .015, .008], M['hair'], head)
    sphere('nose', on_face(0, -.095, .006), (.024, .022, .021), M['skin'], head, 14)
    tube('smile', [on_face(-.080, -.170, .004), on_face(-.04, -.212, .004), on_face(.04, -.212, .004), on_face(.080, -.170, .004)], [.007, .012, .012, .007], M['lip'], head)
    if glasses:
        for s in (-1, 1):
            bpy.ops.mesh.primitive_torus_add(major_radius=.092, minor_radius=.010, major_segments=32, minor_segments=8, rotation=(pi / 2, 0, 0)); g = bpy.context.object; g.name = f'lens{s}'
            x, y, zz = on_face(s * .145, -.02, .045); g.location = (x, y, zz); finish(g, M['ink'], head)
        tube('bridge', [on_face(-.055, -.01, .05), on_face(0, .005, .055), on_face(.055, -.01, .05)], [.009, .009, .009], M['ink'], head)

# the supervisor is built first and renamed, so the intern keeps the plain names
before = set(bpy.data.objects)
character(dict(M, skin=mat('skin2', (.50, .27, .15), .55), hair=mat('hair2', (.30, .30, .32), .5), blazer=mat('blazer2', (.16, .045, .06), .7), lapel=mat('lapel2', (.22, .065, .085), .65), folder=mat('board', (.10, .14, .22), .6)), .06, True)
for o in set(bpy.data.objects) - before: o.name = ('supervisor' if o.name.startswith('intern') else o.name.split('.')[0] + '_s')
character(M, .50)

# ---------- props ----------
P = dict(steel=mat('steel', (.55, .58, .63), .32, .9), plate=mat('plate', (.035, .042, .06), .4, .2), glow=mat('glow', (.16, .60, 1), .4), dark=mat('dark', (.045, .05, .065), .5), cream=mat('cream', (.80, .78, .72), .6),
         wood=mat('wood', (.30, .16, .08), .55), key=mat('key', (.70, .72, .76), .45), orange=mat('orange', (.85, .28, .06), .45), green=mat('green', (.35, .62, .42), .4), brass=mat('brass', (.75, .50, .16), .3, .9), glass=mat('domeglass', (.7, .85, 1), .05))
def group(name): return link(bpy.data.objects.new(name, None))
def box(name, size, loc, m, parent=None, bevel=.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = size; bpy.ops.object.transform_apply(scale=True)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.harden_normals = True
    o = finish(bake(o), m, parent); o.location = loc; o.rotation_euler = rot; return o
def cyl(name, r, h, loc, m, parent=None, bevel=.02, rot=(0, 0, 0), seg=40):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=seg); o = bpy.context.object; o.name = name
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.harden_normals = True
    o = finish(bake(o), m, parent); o.location = loc; o.rotation_euler = rot; return o
def join(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); objs[0].name = name; return objs[0]
# tower: one storey, its light strip, the base and the hopper on top
box('floor_plate', (5.2, 3.0, .20), (0, 0, 0), P['plate'], bevel=.07)
join('floor_strip', [box('s1', (4.9, .05, .10), (0, -1.50, 0), P['glow'], bevel=0), box('s2', (.05, 2.7, .10), (2.60, 0, 0), P['glow'], bevel=0), box('s3', (.05, 2.7, .10), (-2.60, 0, 0), P['glow'], bevel=0)])
box('tower_base', (6.0, 3.8, .5), (0, 0, 0), P['dark'], bevel=.12)
# index drawer
d = [box('d', (.92, .10, .46), (0, 0, 0), P['cream'], bevel=.035), box('d2', (.34, .05, .12), (0, -.06, .06), P['steel'], bevel=.01)]
o = d[0]; d[1].parent = o; o.name = 'drawer'; d[1].name = 'drawer_pull'
# dial
cyl('dial_base', .46, .08, (0, 0, 0), P['dark']).data.transform(__import__('mathutils').Matrix.Rotation(pi / 2, 4, 'X'))
k = cyl('dial_knob', .33, .24, (0, 0, 0), P['key'], bevel=.05, seg=28); k.data.transform(__import__('mathutils').Matrix.Rotation(pi / 2, 4, 'X'))
m_ = box('dial_mark', (.05, .03, .22), (0, 0, 0), P['orange'], bevel=.01); m_.data.transform(__import__('mathutils').Matrix.Translation((0, -.13, .19)))
# sieve
g = group('sieve')
bpy.ops.mesh.primitive_torus_add(major_radius=1.9, minor_radius=.10, major_segments=72, minor_segments=14); finish(bpy.context.object, P['brass'], g).name = 'sieve_ring'
w_ = []
for i in range(-8, 9):
    q = i * .21; h = math.sqrt(max(0, 1.86 ** 2 - q * q))
    if h > .1: w_ += [cyl('w', .014, 2 * h, (q, 0, 0), P['steel'], bevel=0, rot=(pi / 2, 0, 0), seg=6), cyl('w', .014, 2 * h, (0, q, 0), P['steel'], bevel=0, rot=(0, pi / 2, 0), seg=6)]
join('sieve_mesh', w_).parent = g
# calculator
g = group('calculator'); box('calc_body', (1.0, .20, 1.45), (0, 0, .725), P['dark'], g, .06); box('calc_screen', (.80, .03, .28), (0, -.10, 1.20), P['green'], g, .02)
join('calc_keys', [box('k', (.17, .06, .15), (-.30 + .20 * i, -.11, .20 + .20 * j), P['key'], bevel=.02) for i in range(3) for j in range(4)]).parent = g
join('calc_ops', [box('k', (.17, .06, .15), (.30, -.11, .20 + .20 * j), P['orange'], bevel=.02) for j in range(4)]).parent = g
# filing cabinet with one open drawer
g = group('files'); box('files_body', (1.1, 1.0, 1.9), (0, 0, .95), P['steel'], g, .05)
for j in range(3):
    f_ = group(f'files_drawer{j}'); f_.parent = g; box('ff', (.98, .06, .54), (0, -.52, .36 + .59 * j), P['key'], f_, .03); box('fp', (.32, .07, .06), (0, -.57, .42 + .59 * j), P['dark'], f_, .02)
    if j == 2:
        box('ft', (.90, .80, .06), (0, -.10, 1.32), P['steel'], f_, 0)
        for n_ in range(5): box('fs', (.80, .025, .42), (0, -.40 + .15 * n_, 1.58), P['cream'] if n_ % 2 else M['folder'], f_, 0, (radians(-8), 0, 0))
# desk
g = group('desk'); box('desk_top', (4.6, 1.5, .12), (0, 0, 1.0), P['wood'], g, .04)
for x_ in (-2.1, 2.1): box('desk_leg', (.12, 1.3, .96), (x_, 0, .48), P['dark'], g, .02)
# glass dome, padlock, book
N_, v, f = 56, [], []
prof = [(1, 0), (1, .5), (1, 1.0)] + [(cos(t * pi / 24), 1 + .55 * sin(t * pi / 24)) for t in range(1, 13)]
for (rr, zz) in prof: v += [(max(rr, .001) * cos(2 * pi * i / N_), max(rr, .001) * sin(2 * pi * i / N_), zz) for i in range(N_)]
for j in range(len(prof) - 1): f += [(j * N_ + i, j * N_ + (i + 1) % N_, (j + 1) * N_ + (i + 1) % N_, (j + 1) * N_ + i) for i in range(N_)]
from_pydata('dome', v, f, P['glass'])
g = group('lock'); box('lock_body', (.9, .34, .74), (0, 0, .37), P['brass'], g, .10); cyl('lock_hole', .085, .05, (0, -.165, .42), P['dark'], g, .005, (pi / 2, 0, 0)); box('lock_slot', (.06, .05, .18), (0, -.165, .30), P['dark'], g, 0)
tube('lock_shackle', [(-.27, 0, .0), (-.27, 0, .34), (-.27, 0, .62), (0, 0, .76), (.27, 0, .62), (.27, 0, .34), (.27, 0, .0)], [.07] * 7, P['steel'], g).location = (0, 0, .70)
g = group('book'); box('book_cover', (.70, .16, .95), (0, 0, .475), P['orange'], g, .02); box('book_pages', (.66, .12, .90), (.03, 0, .475), P['cream'], g, 0)

# ---------- numbers the browser needs ----------
info = link(bpy.data.objects.new('layout', None))
info['json'] = json.dumps(dict(tokens=TOKENS, extra=EXTRA, rows=ROWS, widths=[round(w, 4) for w in widths], advance={k: round(w, 4) for k, w in adv.items()}, pad=PAD, height=HEIGHT, depth=DEPTH))
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, 'llm-explainer.blend'))
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_yup=True, export_apply=False, export_animations=False, export_texcoords=False)
print('EXPORTED', os.path.getsize(OUT), info['json'])

# ---------- quick look (not saved) ----------
for o in list(scene.objects):
    o.hide_render = True
for n_ in ('intern', 'supervisor', 'sieve', 'calculator', 'files', 'desk', 'lock', 'book', 'dial_base', 'drawer', 'tower_base', 'floor_plate', 'floor_strip', 'dome'):
    o = bpy.data.objects[n_]
    for c_ in [o, *o.children_recursive]: c_.hide_render = False
for n_, p_ in dict(intern=(-2.6, 0, 0), supervisor=(-1.2, 0, 0), sieve=(-3, 3, 3.2), calculator=(.1, 0, 0), files=(1.7, 0, 0), lock=(3, 0, 0), book=(4, 0, 0), dial_base=(1.2, 1, 3), drawer=(2.6, 1, 3), desk=(1, 3.5, 2.2), tower_base=(-1, -.3, -1.2), floor_plate=(3.4, 1, 4.1), floor_strip=(3.4, 1, 4.1), dome=(4.6, 1, 1.9)).items(): bpy.data.objects[n_].location = p_
cam = link(bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))); cam.location = (.7, -14, 2.4); cam.rotation_euler = (radians(86), 0, 0); cam.data.lens = 50; scene.camera = cam
for l, e, s in (((-3, -4, 5), 500, 3), ((4, -2, 3), 160, 2), ((0, 4, 4), 400, 2)):
    d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = s; o = link(bpy.data.objects.new('l', d)); o.location = l
    o.rotation_euler = (__import__('mathutils').Vector((0, 0, 1.2)) - o.location).to_track_quat('-Z', 'Y').to_euler()
scene.world = bpy.data.worlds.new('w'); scene.world.color = (.05, .05, .06)
scene.render.engine = 'CYCLES'; scene.cycles.samples = 12; scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1000, 640
scene.render.filepath = os.path.join(os.environ.get('TEMP', HERE), 'look.png'); bpy.ops.render.render(write_still=True)
