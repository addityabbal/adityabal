"""The intern and the supervisor, sculpted from distance fields (units: centimetres, face towards -Y)."""
import bpy, numpy as np, math
import openvdb
from mathutils import Matrix
S = .0254                                    # centimetres to scene units
HZ = 74.                                     # middle of the head
PIVOT = 57.                                  # where the head turns
rng = np.random.default_rng(4)
A = lambda *v: np.array(v, np.float32)
# ---------- distance field helpers ----------
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ball(P, c, r): return np.linalg.norm(P - A(*c), axis=1) - r
def egg(P, c, r):
    q = P - A(*c); r = A(*r); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def cap(P, a, b, ra, rb=None):
    a, b = A(*a), A(*b); rb = ra if rb is None else rb; d = b - a; t = np.clip((P - a) @ d / (d @ d), 0, 1); return np.linalg.norm(P - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)
def chain(P, pts, rs, k):
    d = cap(P, pts[0], pts[1], rs[0], rs[1])
    for i in range(1, len(pts) - 1): d = smin(d, cap(P, pts[i], pts[i + 1], rs[i], rs[i + 1]), k)
    return d
def rbox(P, c, h, r): q = np.abs(P - A(*c)) - (A(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def poly(x, z, pts):
    """Signed distance to a flat outline, negative inside."""
    p = np.array(pts, np.float32); d = np.full(len(x), 1e9, np.float32); ins = np.zeros(len(x), bool); n = len(p)
    for i in range(n):
        a, b = p[i], p[i - 1]; e = b - a; wx, wz = x - a[0], z - a[1]; t = np.clip((wx * e[0] + wz * e[1]) / (e @ e), 0, 1)
        d = np.minimum(d, (wx - e[0] * t) ** 2 + (wz - e[1] * t) ** 2)
        if a[1] != b[1]: ins ^= ((a[1] > z) != (b[1] > z)) & (x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0])
    return np.sqrt(d) * np.where(ins, -1, 1)
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def curve(xs, ys):
    """Smooth curve through points, without overshoot."""
    xs, ys = np.array(xs, float), np.array(ys, float); h = np.diff(xs); s = np.diff(ys) / h; m = np.r_[s[0], np.where(s[:-1] * s[1:] > 0, 2 * s[:-1] * s[1:] / np.where(s[:-1] + s[1:] == 0, 1, s[:-1] + s[1:]), 0), s[-1]]
    def f(x):
        x = np.clip(x, xs[0], xs[-1]); i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1); t = (x - xs[i]) / h[i]
        return ((2 * t ** 3 - 3 * t ** 2 + 1) * ys[i] + (t ** 3 - 2 * t ** 2 + t) * h[i] * m[i] + (3 * t ** 2 - 2 * t ** 3) * ys[i + 1] + (t ** 3 - t ** 2) * h[i] * m[i + 1]).astype(np.float32)
    return f
def grad(f, P, e=.06):
    g = np.stack([f(P + A(*(e * (i == j) for j in range(3)))) - f(P - A(*(e * (i == j) for j in range(3)))) for i in range(3)], 1); return g / np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-6)

# ---------- meshes ----------
def link(o, parent): bpy.context.scene.collection.objects.link(o); o.parent = parent; return o
def mesh(name, v, f, m, parent, origin=(0, 0, 0), normals=None, colour=None):
    me = bpy.data.meshes.new(name); me.from_pydata(((np.asarray(v) - np.array(origin)) * S).tolist(), [], [list(map(int, q)) for q in f]); me.update(); me.materials.append(m)
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    if colour is not None:
        c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.c_[colour, np.ones(len(colour))].astype(np.float32).ravel()); me.color_attributes.active_color = c
    if normals is not None: me.normals_split_custom_set_from_vertices(normals.tolist())
    return link(bpy.data.objects.new(name, me), parent)
def sculpt(name, f, lo, hi, vox, tris, m, parent, origin=(0, 0, 0), colour=None, keep=None):
    """Turn a distance field into a mesh, thin it out, then take exact normals from the field."""
    ax = [np.arange(a, b, vox, np.float32) for a, b in zip(lo, hi)]; out = np.empty([len(a) for a in ax], np.float32); Y, Z = np.meshgrid(ax[1], ax[2], indexing='ij')
    for i in range(0, len(ax[0]), 8):
        xs = ax[0][i:i + 8]; P = np.stack([np.repeat(xs, Y.size), np.tile(Y.ravel(), len(xs)), np.tile(Z.ravel(), len(xs))], 1); out[i:i + 8] = f(P).reshape(len(xs), *Y.shape)
    g = openvdb.FloatGrid(3 * vox); g.copyFromArray(np.clip(out, -3 * vox, 3 * vox)); v, t, q = g.convertToPolygons(0.0, 0.0)
    v = v * vox + A(*lo); faces = [x[::-1] for x in q.tolist()] + [x[::-1] for x in t.tolist()]
    me = bpy.data.meshes.new('tmp'); me.from_pydata(v.tolist(), [], faces); me.update(); o = link(bpy.data.objects.new('tmp', me), None)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / (2 * len(q) + len(t)))
    if keep:
        w = 1 - np.clip(keep(v), 0, 1); vg = o.vertex_groups.new(name='w'); d.vertex_group = 'w'
        for lv in np.unique(np.round(w, 1)): vg.add(np.nonzero(np.round(w, 1) == lv)[0].tolist(), float(lv), 'REPLACE')
    if True:
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh()
    v = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); faces = [list(p.vertices) for p in e.polygons]; bpy.data.objects.remove(o)
    n = grad(f, v); a, b, c = (v[[q[i] for q in faces]] for i in range(3))
    if (np.einsum('ij,ij->i', np.cross(b - a, c - a), n[[q[0] for q in faces]])).mean() < 0: faces = [q[::-1] for q in faces]
    return mesh(name, v, faces, m, parent, origin, n, colour(v) if colour else None)
def strands(name, paths, radii, m, parent, origin, sides=6, flat=.45, out=None, tint=None, centre=(0, 0, 0)):
    """Tapered locks that follow paths; flattened against the head, with one ridge along each."""
    V, F, C, k0 = [], [], [], 0
    for n, (p, r) in enumerate(zip(paths, radii)):
        p = np.asarray(p, float); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); o = p - np.array(centre); o -= (o * t).sum(1, keepdims=True) * t; o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-6); s = np.cross(t, o)
        for j in range(len(p)):
            for i in range(sides):
                a = 2 * math.pi * i / sides; V.append(p[j] + r[j] * (math.cos(a) * s[j] + flat * math.sin(a) * o[j]))
                if tint is not None: C.append(tint[n] * (.85 + .15 * max(0, math.sin(a))))
        for j in range(len(p) - 1):
            for i in range(sides): a, b = k0 + j * sides + i, k0 + j * sides + (i + 1) % sides; F.append((a + sides, b + sides, b, a))
        F += [tuple(k0 + i for i in range(sides)), tuple(k0 + (len(p) - 1) * sides + i for i in range(sides))[::-1]]; k0 += len(p) * sides
    return mesh(name, V, F, m, parent, origin, colour=np.array(C) if tint is not None else None)

def project(f, x, z, lift=0.):
    """Point on the front of the face at (x, z)."""
    x, z = np.atleast_1d(np.asarray(x, np.float32)), np.atleast_1d(np.asarray(z, np.float32)); y = np.full(len(x), -30, np.float32)
    for _ in range(140): y = y + .7 * np.maximum(f(np.stack([x, y, z], 1).astype(np.float32)), 0)
    return np.stack([x, y - lift, z], 1)
def box(name, c, size, rot, m, parent, bevel=.15):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = [q * S for q in size]; bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel * S; b.segments = 2
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.materials.clear(); me.materials.append(m); o.location = [q * S for q in c]; o.rotation_euler = rot; o.parent = parent; return o


# ---------- a small, round, friendly character ----------
def face(P):
    Q = P.copy(); Q[:, 0] = np.sqrt(Q[:, 0] ** 2 + 9); d = egg(P, (0, 0, HZ + .5), (16.5, 15.8, 16.2)); d = smin(d, egg(Q, (6.2, -4.0, HZ - 6.0), (8.7, 9.4, 8.4)), 7.)      # soft full cheeks
    d = smin(d, egg(P, (0, -15.7, HZ - 4.6), (1.25, 1.1, .95)), 1.1); return smin(d, cap(P, (0, .5, HZ - 12), (0, .5, 47), 4.6, 4.8), 2.)
def face_colour(skin, blush):
    def c(v):
        x, z = np.abs(v[:, 0]), v[:, 2] - HZ; k = .55 * np.exp(-((x - 11.2) / 3.3) ** 2 - ((z + 6.3) / 2.3) ** 2) * (v[:, 1] < 0); n = .22 * np.exp(-(x / 1.5) ** 2 - ((z + 4.5) / 1.2) ** 2) * (v[:, 1] < -14); k = (k + n)[:, None]
        return np.array(skin) * (1 - k) + np.array(blush) * k
    return c
def hair(bun, end):
    """One solid, smooth shape: a fringe swept from a side parting, with a few soft grooves."""
    def f(P):
        x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); d = egg(P, (0, 1.2, HZ + 1.4), (19.2, 18.7, 18.9))
        a = np.arctan2(x + 4.5 * step(HZ + 2, HZ + 16, z), -(y + 1.0)); lock = np.abs(np.sin(a * 5.5 + .5))
        side = rbox(P, (0, 3.2, (HZ + 2 + end) / 2), (18.3, 14.4, (HZ + 2 - end) / 2), 11.5) + 1.4 * step(end + 9, end, z); d = smin(d, side, 5.)
        d = d + .50 * np.exp(-(lock / .30) ** 2) * step(HZ + 19.5, HZ + 12, z); d = smax(d, end + 2.6 * np.exp(-(lock / .30) ** 2) - z, 1.8)
        zb = np.where(x < -4.5, HZ + 10.6 - .035 * (x + 4.5) ** 2 - .32 * (-4.5 - x), HZ + 10.6 - .012 * (x + 4.5) ** 2 - .14 * (x + 4.5)) ; zb = zb + .9 * np.exp(-((x + 4.5) / 1.3) ** 2)
        hole = np.sqrt((x / 14.5) ** 2 + ((z - HZ + 4) / 20.) ** 2); hole = (hole - 1) * 14.5; hole = smax(smax(hole, z - zb, 1.5), y - 1.5, 2.); d = smax(d, -hole, 1.5)
        d = np.maximum(d, -(face(P) + .5)) if not bun else d
        if bun: d = smin(d, egg(P, (0, 5.5, HZ + 23), (7.2, 7., 6.2)) + .38 * np.exp(-(np.sin((z - HZ) * .62 + x * .22) / .42) ** 2), .8)
        return d
    return f
TA = curve([20, 24, 32, 40, 46, 50, 53, 56], [13.4, 13.3, 12.1, 11.3, 11.0, 9.4, 6.6, 4.6]); TB = curve([20, 24, 32, 40, 46, 50, 53, 56], [10.6, 10.6, 10.0, 9.2, 8.6, 7.6, 6.2, 5.0])
def torso(P, g=0.): z = P[:, 2]; a, b = TA(z) + g, TB(z) + g; k = np.sqrt((P[:, 0] / a) ** 2 + (P[:, 1] / b) ** 2); return (k - 1) * np.minimum(a, b) * .9
def jacket(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); d = torso(P, .7); front = y < 0
    lap = poly(ax, z, [(.2, 31.5), (5.4, 41.2), (7.4, 45.5), (6.6, 51.5), (4.6, 53.5), (3.9, 48)]); d = d - .6 * (1 - step(-1.3, .4, lap)) * front; d = d - .30 * step(-.1, .5, x + .4) * (z < 32) * front
    v = np.interp(z, [31.5, 48, 55], [.1, 4.2, 5.4]); cut = np.where(z > 31.5, ax - v, np.where(z < 27, ax - .09 * (27 - z) ** 1.7, 9.)); d = np.where(front, smax(d, -cut, .5), d)
    d = smax(d, -torso(P, -.6), .3); d = smax(d, 20.5 - z, 1.2); return smax(d, z - 53.6, .8)
def trousers(P):
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); d = smax(torso(P, -1.), np.abs(P[:, 2] - 25) - 4, 1.5); leg = cap(Q, (6.0, 0, 24), (6.2, 0, 6.5), 5.9, 5.0); leg = np.maximum(leg, .35 - Q[:, 0]); return smax(smin(d, leg, 1.5), 3.6 - P[:, 2], .9)
def shoe(P, s): d = egg(P, (s * 6.4, -2.4, 2.6), (5.1, 7.8, 4.0)); return smax(d, .1 - P[:, 2], .9)
def arm(pts, rs):
    w = np.array(pts[-1], float) - np.array(pts[-2], float); w /= np.linalg.norm(w); a = A(*pts[-1]); return lambda P: smax(chain(P, pts, rs, 4.), (P - a) @ A(*w), .8)
def ring(pts, r):
    w = np.array(pts[-1], float) - np.array(pts[-2], float); w /= np.linalg.norm(w); a = np.array(pts[-1], float); return lambda P: smax(cap(P, a - w * 3, a + w * 3, r), np.abs((P - A(*(a + w * .3))) @ A(*w)) - .95, .5)
def shirt(P): return smax(smax(torso(P, .05), 29 - P[:, 2], .3), P[:, 2] - 54.3, .5)
def collar(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; r = np.sqrt(x ** 2 + (y - .3) ** 2); t = (56.2 - z); d = np.abs(r - (5.5 + .42 * np.maximum(t, 0))) - .55; low = 51.9 - 2.9 * np.exp(-((x - 3.4) / 2.2) ** 2) * (y < 0)
    d = smax(d * .9, z - 56.1, .5); d = smax(d, low - z, .5); return smax(d, np.where(y < 0, .25 + .42 * np.maximum(t, 0) - x, -9), .4)

def person(M, bun=False, end=57.5, glasses=False):
    root = link(bpy.data.objects.new('intern', None), None); skin = lambda v: np.tile(np.array(M['skin_rgb']), (len(v), 1)); piv = (0, .5, PIVOT)
    g = link(bpy.data.objects.new('head', None), root); g.location = [c * S for c in piv]
    sculpt('face', face, (-20, -19, 46), (20, 19, 94), .42, 9000, M['skin'], g, piv, face_colour(M['skin_rgb'], M['blush_rgb']), lambda v: .6 * (v[:, 1] < -6))
    sculpt('hair', hair(bun, end), (-23, -21, end - 3), (23, 23, HZ + (32 if bun else 23)), .30, 26000, M['hair'], g, piv)
    for s in (-1, 1):
        # a plain dark oval with one highlight; it squashes to a line when they blink
        c = project(face, [s * 6.7], [HZ - 1.6])[0]; n = grad(face, c[None].astype(np.float32))[0]; e = None
        bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=1); o = bpy.context.object; o.name = 'eyeR' if s < 0 else 'eyeL'; yaw = math.atan2(n[0], -n[1])
        o.data.transform(Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Diagonal((1.62 * S, .62 * S, 2.25 * S, 1))); o.data.materials.append(M['eye']); o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.parent = g; o.location = (c - np.array(piv)) * S
        for k, (dx, dz, r) in enumerate(((-.50, .85, .50), (.50, -.85, .24))):
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=1); q = bpy.context.object; q.name = f'glint{s}{k}'; y = -.62 * math.sqrt(1 - (dx / 1.62) ** 2 - (dz / 2.25) ** 2); p = Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Translation((dx * S, y * S, dz * S)) @ Matrix.Diagonal((r * S, .10 * S, r * S, 1))
            q.data.transform(p); q.data.materials.append(M['glint']); q.data.polygons.foreach_set('use_smooth', [True] * len(q.data.polygons)); q.parent = o
        u = np.linspace(0, 1, 12); pts = project(face, 4.9 + 3.9 * u, HZ + 4.5 + .75 * np.sin(math.pi * (.2 + .62 * u)) - .35 * u, .05); pts[:, 0] *= s; strands(f'brow{s}', [pts], [.42 * np.sin(math.pi * (.14 + .72 * u)) ** .5], M['brow'], g, piv, 10, .7)
    u = np.linspace(-1, 1, 18); strands('smile', [project(face, 2.5 * u, HZ - 8.0 + 1.05 * u ** 2, .0)], [.30 * (1 - np.abs(u) ** 6 * .55)], M['lip'], g, piv, 10, .8)
    sculpt('torso', jacket, (-16, -13, 19), (16, 13, 55), .3, 11000, M['blazer'], root, keep=lambda v: .7 * (v[:, 1] < 0)); sculpt('shirt', shirt, (-13, -12, 28), (13, 12, 56), .5, 2000, M['shirt'], root)
    sculpt('collar', collar, (-10, -10, 47), (10, 10, 57), .22, 4000, M['shirt'], root); sculpt('trousers', trousers, (-16, -12, 3), (16, 12, 30), .45, 4000, M['trousers'], root)
    for s in (-1, 1): sculpt(f'shoe{s}', lambda P, s=s: shoe(P, s), (s * 6.4 - 6, -11.5, -.5), (s * 6.4 + 6, 6.5, 7.5), .3, 1800, M['shoe'], root)
    fo = box('folder', (-.6, -12.2, 39.5), (15.5, 1.5, 19), (math.radians(-5), 0, math.radians(3)), M['folder'], root, .55); box('paper', (0, .1, .9), (14.2, .8, 19), (0, 0, 0), M['paper'], fo, .2); box('tab', (-4.2, -.05, 9.9), (5, .9, 1.8), (0, 0, 0), M['folder'], fo, .35)
    pts = [(10.4, .3, 46.2), (16.2, -3.6, 36.2), (8.6, -14.6, 35.4)]; sculpt('armHold', arm(pts, [4.5, 4.4, 3.9]), (4, -20, 28), (23, 7, 53), .32, 3500, M['blazer'], root); sculpt('cuffHold', ring(pts, 3.75), (1, -23, 28), (17, -7, 43), .3, 1200, M['shirt'], root)
    def holding(P): d = egg(P, (4.4, -17.0, 36.0), (4.6, 3.1, 3.7)); d = smin(d, cap(P, (8.6, -14.6, 35.4), (5, -16.8, 36), 2.9), 1.5); return smin(d, cap(P, (4.6, -16.9, 38.0), (2.9, -17.0, 41.0), 1.5, 1.35), 1.2)
    sculpt('handHold', holding, (-2, -22, 29), (13, -9, 45), .3, 2200, M['skin'], root, colour=skin)
    sh = (-10.4, .3, 46.2); ar = link(bpy.data.objects.new('armFree', None), root); ar.location = [c * S for c in sh]; pts = [sh, (-15.6, .3, 36.4), (-17.0, -1.6, 28.4)]
    sculpt('armFreeMesh', arm(pts, [4.5, 4.4, 3.9]), (-23, -8, 24), (-4, 7, 53), .32, 3500, M['blazer'], ar, sh); sculpt('cuffFree', ring(pts, 3.75), (-24, -8, 21), (-10, 6, 35), .3, 1200, M['shirt'], ar, sh)
    def free(P): d = egg(P, (-17.5, -2.2, 23.9), (3.4, 3.9, 4.5)); d = smin(d, cap(P, (-17.0, -1.6, 28.4), (-17.4, -2, 25), 2.9), 1.5); return smin(d, cap(P, (-16.4, -4.6, 25.2), (-15.4, -6.6, 22.8), 1.5, 1.35), 1.2)
    sculpt('handFree', free, (-23, -10, 17), (-11, 4, 32), .3, 2200, M['skin'], ar, sh, skin)
    if glasses:
        P, R = [], []; t = np.linspace(0, 2 * math.pi, 41)
        for s in (-1, 1):
            c = project(face, [s * 6.7], [HZ - 1.6])[0]; P.append(np.stack([c[0] + 4.3 * np.cos(t), c[1] - 1.5 + .22 * (s * np.cos(t) * 4.3) + .03 * (4.3 * np.cos(t)) ** 2, c[2] + 4.3 * np.sin(t)], 1)); R.append(np.full(41, .36)); P.append([(s * 11.0, c[1] - .1, HZ - .8), (s * 15.5, -8, HZ), (s * 17.8, 0, HZ)]); R.append([.34] * 3)
        y = project(face, [0], [HZ - 1.6])[0, 1]; P.append([(-2.45, y - 1.3, HZ - 1.0), (0, y - 1.6, HZ - .5), (2.45, y - 1.3, HZ - 1.0)]); R.append([.32] * 3); strands('glasses', P, R, M['ink'], g, piv, 10, 1, centre=(0, 40, HZ - 90))
    return root
