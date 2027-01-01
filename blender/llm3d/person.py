"""The intern and the supervisor, sculpted from distance fields (units: centimetres, face towards -Y)."""
import bpy, numpy as np, math
import openvdb
from mathutils import Matrix
S = .0234                                    # centimetres to scene units
HEAD_Z = 84.9                                # height of the eye line
PIVOT = 74.5                                 # where the head turns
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

# ---------- head ----------
# A face in the spirit of hand-drawn animation: plain soft shapes, warm eyes, a small nose and a thin smile. Shading and ink lines are added in the browser.
BIG = 1.30                                   # the head is drawn larger than life
EYE = (2.95, -5.35, -.5)                      # centre of an eyeball; z = 0 is the middle of the face
RE, LID = 2.45, .24                          # eyeball, thickness of the eyelids
def lid(x, upper):                           # edge of the eyelids, seen from the front, x measured from the eye centre outwards
    u = np.clip((x + 1.95) / 3.95, 0, 1); w = lambda p, q: np.maximum(np.sin(np.pi * u ** p), 0) ** q
    return 1.40 * w(.90, .60) + .10 * (u - .5) if upper else -1.20 * w(1.0, .62) + .10 * (u - .5)
def mouth(x): return -6.5 + .19 * x * x - .012 * x ** 4
def head_field(age=0.):
    def f(P):
        x = np.abs(P[:, 0]); Q = P.copy(); Q[:, 0] = x; y, z = P[:, 1], P[:, 2]
        d = egg(P, (0, 1.3, 3.0), (7.5, 8.9, 8.5)); d = smin(d, egg(P, (0, -1.7, -2.4), (6.3, 6.7, 6.9)), 2.4)
        d = smin(d, egg(Q, (2.7, -4.4, -3.5), (2.7, 2.8, 2.5)), 2.8); d = smin(d, egg(P, (0, -5.6, -8.0), (2.1, 1.9, 1.5)), 2.6)     # cheeks, chin
        ex, ez = x - EYE[0], z - EYE[2]; r = np.sqrt(ex ** 2 + (y - EYE[1]) ** 2 + ez ** 2); d = smin(d, r - (RE + LID), 1.1)          # eyelids
        hole = np.maximum(np.maximum(ez - lid(ex, True), lid(ex, False) - ez), np.maximum(np.abs(ex - .02) - 1.97, y - EYE[1])); d = smax(d, -hole, .16); d = np.maximum(d, -(r - (RE + .11)))
        n = cap(P, (0, -7.6, -1.6), (0, -8.7, -3.3), .22, .42); n = smin(n, egg(P, (0, -8.75, -3.45), (.62, .60, .50)), .5); d = smin(d, n, 1.0)
        mz = mouth(x); d = smin(d, egg(P, (0, -6.3, -6.5), (2.6, 1.65, 1.7)), 1.6); d = smin(d, cap(Q, (0, -7.72, -7.05), (1.0, -7.45, -6.85), .34, .16), .5)
        d = d + .20 * np.exp(-((z - mz) / .13) ** 2) * (1 - step(1.9, 2.4, x)) * (y < -5)      # smile
        q = Q - A(7.1, 1.2, -1.2); c, s = math.cos(.28), math.sin(.28); q = np.stack([q[:, 0] - .25 * q[:, 1], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c], 1)   # ears
        ear = egg(q, (0, 0, 0), (.7, 1.6, 2.3)); ear = smax(ear, -egg(q, (.7, -.15, .2), (.5, 1.0, 1.5)), .3); d = smin(d, ear, .5)
        neck = cap(P, (0, 2.2, -6), (0, 2.3, -16), 3.25, 3.35); return smin(d, neck, 1.4)
    return f
def skin_colour(base, lip, age=0.):
    base, lip = np.array(base), np.array(lip)
    def c(v):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2] - HEAD_Z; g = lambda a, b, r: np.exp(-((x - a) ** 2 + (z - b) ** 2) / r ** 2) * (y < -2)
        red = .95 * g(4.3, -4.0, 1.5) + .25 * g(0, -3.5, .7); out = base[None] * np.stack([1 + .06 * red, 1 - .24 * red, 1 - .22 * red], 1); mz = mouth(x)
        L = step(-.14, .12, np.minimum(mz + .34 - .10 * x - z, z - (mz - .80 + .20 * x))) * (1 - step(1.1, 1.7, x)) * (y < -5); out = out * (1 - .35 * L[:, None]) + .35 * lip * L[:, None]
        out = out * (1 - np.array([.20, .30, .28]) * (step(8.9, 9.6, -z) * (y > -6.2))[:, None]); line = np.exp(-((z - mz) / .11) ** 2) * (1 - step(1.95, 2.35, x)) * (y < -5); return np.clip(out * (1 - .88 * line[:, None]), 0, 1)
    return c
def project(f, x, z, lift=0.):
    """Point on the front of the face at (x, z)."""
    x, z = np.atleast_1d(np.asarray(x, np.float32)), np.atleast_1d(np.asarray(z, np.float32)); y = np.full(len(x), -14, np.float32)
    for _ in range(60): y = y + .7 * np.maximum(f(np.stack([x, y, z], 1).astype(np.float32)), 0)
    return np.stack([x, y - lift, z], 1)
def eyeball(name, side, mats, parent, piv, iris):
    """A ball with the iris and pupil painted on fine rings."""
    n, v, c, f = 48, [], [], []; rings = np.radians([0, 8, 17, 18, 22, 27, 31, 34, 35.5, 39, 50, 65, 80, 100]); I = np.array(iris)
    col = [(.004,) * 3] * 3 + [tuple(I * k) for k in (.45, .75, 1.05, 1.25)] + [tuple(I * .22), tuple(I * .22)] + [(.86, .85, .84)] * 2 + [(.84, .82, .81), (.80, .76, .74), (.7, .6, .58)]; yaw = math.radians(3) * side
    for a, k in zip(rings, col):
        for i in range(n):
            b = 2 * math.pi * i / n; p = np.array([math.sin(a) * math.cos(b), -math.cos(a), math.sin(a) * math.sin(b)]) * RE
            p = np.array([p[0] * math.cos(yaw) - p[1] * math.sin(yaw), p[0] * math.sin(yaw) + p[1] * math.cos(yaw), p[2]]); v.append(p + np.array([side * EYE[0], EYE[1], HEAD_Z + EYE[2]])); warm = 1 + (.35 * max(0, -math.sin(b)) if .3 < a < .56 else 0); c.append(np.array(k) * warm)
    for j in range(len(rings) - 1):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; f.append((a, a + n, b + n, b))
    return mesh(name, v, f, mats['eye'], parent, piv, colour=np.clip(np.array(c), 0, 1))
def head(M, parent, sfx_mats, LONG, age, iris):
    piv = (0, 2.0, PIVOT); g = link(bpy.data.objects.new('head', None), parent); g.location = [c * S for c in piv]; g.scale = (BIG,) * 3
    f0 = head_field(age); f = lambda P: f0(P - A(0, 0, HEAD_Z)); col = skin_colour(M['skin_rgb'], M['lip_rgb'], age)
    sculpt('face', f, (-8.8, -11.6, HEAD_Z - 16), (8.8, 10.8, HEAD_Z + 12), .125, 24000, M['skin'], g, piv, col, lambda v: (v[:, 1] < -4) * np.maximum(np.exp(-((v[:, 0] / 2.9) ** 4 + ((v[:, 2] - HEAD_Z + 6.4) / 1.3) ** 4)), np.exp(-(((np.abs(v[:, 0]) - 3.1) / 2.4) ** 4 + ((v[:, 2] - HEAD_Z - EYE[2]) / 2.0) ** 4))))
    up = A(0, 0, HEAD_Z)
    for s in (-1, 1):
        nm = 'R' if s < 0 else 'L'; eyeball('eye' + nm, s, M, g, piv, iris); ec = np.array([s * EYE[0], EYE[1], HEAD_Z + EYE[2]])
        # painted highlights, one large and one small, on the same side of both eyes
        for k, (dx, dz, r) in enumerate(((-.50, .62, .34), (.52, -.50, .15))):
            p = np.array([dx, -math.sqrt(RE ** 2 - dx * dx - dz * dz), dz]); w = p / RE; t1 = np.cross(w, (0, 0, 1)); t1 /= np.linalg.norm(t1); t2 = np.cross(w, t1); v = [ec + p * 1.022] + [ec + (p + r * (math.cos(a) * t1 + math.sin(a) * t2)) / np.linalg.norm(p + r * (math.cos(a) * t1 + math.sin(a) * t2)) * RE * 1.008 for a in np.linspace(0, 2 * math.pi, 20, False)]
            mesh(f'glint{s}{k}', v, [(0, 1 + (i + 1) % 20, 1 + i) for i in range(20)], M['glint'], g, piv)
        # the lid that closes when they blink: a thin cap that turns about the eye
        n, k = 24, 10; v = []
        for j in range(k + 1):
            for i in range(n + 1): b = math.pi * i / n; a = math.radians(-38 + 84 * j / k); p = np.array([math.cos(b), -math.sin(b) * math.cos(a + math.radians(90)), math.sin(b) * math.sin(a + math.radians(90))]); v.append(p * (RE + .07))
        q = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]
        o = mesh('lid' + nm, v, q, M['skin'], g, colour=np.repeat(np.array([[.03, .018, .015]] + [list(np.array(M['skin_rgb']) * .97)] * k), n + 1, 0)); o.location = (ec - np.array(piv)) * S
        # one soft lash line with a small flick, and one smooth eyebrow
        xs = np.linspace(-1.85, 2.0, 26); z = lid(xs, True) + .12; line = project(f0, EYE[0] + xs, EYE[2] + z, .03); line[:, 0] *= s; u = np.linspace(0, 1, 26); e = line[-1]
        line = np.concatenate([line, [e + np.array([s * .22, .02, .16]), e + np.array([s * .42, .08, .36])]]); strands(f'lash{s}', [line + up], [np.r_[.03 + .165 * np.sin(np.pi * np.clip(u * .62 + .02, 0, 1)) ** 1.2, .075, .012]], M['lash'], g, piv, 8, .8)
        u = np.linspace(0, 1, 16); pts = project(f0, 1.55 + 3.9 * u, 3.05 + .55 * np.sin(math.pi * (.25 + .6 * u)) - .60 * u ** 2, .05); pts[:, 0] *= s; strands(f'brow{s}', [pts + up], [.34 * (np.sin(np.pi * np.clip(.10 + u * .88, 0, 1)) ** .6) * (1 - .45 * u) + .02], M['brow'], g, piv, 10, .55)
    hair(M, g, piv, f, LONG); return g, f

# ---------- hair ----------
def hair(M, g, piv, face, LONG):
    R = np.array([8.15, 9.75, 9.35]); C = np.array([0, 1.25, HEAD_Z + 2.55]); part = -1.5
    def path(side, a1, lift, n=20, wob=0., drop=0.):
        """From the parting, across the head along the shortest arc, then down. a1: 0 front, 180 back."""
        t = np.linspace(0, 1, n); k = np.clip((a1 - 54) / 126, 0, 1); fa = math.radians(63 - 112 * k ** .8); top = np.array([0, -math.sin(fa), math.cos(fa)])
        e = math.radians(97); a = math.radians(a1); end = np.array([math.sin(e) * math.sin(a), -math.sin(e) * math.cos(a), math.cos(e)]); w = math.acos(np.clip(top @ end, -1, 1)); u = np.clip(t / .5, 0, 1)
        d = (np.sin((1 - u) * w)[:, None] * top + np.sin(u * w)[:, None] * end) / math.sin(w); q = np.clip((t - .5) / .5, 0, 1); L = (LONG + drop) * (1 - .06 * abs(math.sin(a1 * 3)))
        r = 1 + lift * np.minimum(1, .3 + u * 2) + .05 * np.sin(u * math.pi) + (.10 * np.sin(q * math.pi * .8) - .15 * q ** 2.2)
        x = side * R[0] * d[:, 0] * r + part * (1 - u) ** 2; y = R[1] * d[:, 1] * r; z = R[2] * d[:, 2] * r - q * L
        x = x + side * wob * np.sin(q * 5.2 + a1) * q; y = y + wob * .8 * np.cos(q * 4.6 + a1 * 2) * q
        p = np.stack([x, y, z], 1)
        for _ in range(7): p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4      # no hard bends
        return p + C
    P, W, T = [], [], []; base = np.array(M['hair_rgb'])
    for layer, (count, lift, w) in enumerate(((17, -.005, 2.3), (15, .028, 1.9), (9, .050, 1.1))):
        for side in (-1, 1):
            for i in range(count):
                a1 = 61 + 119 * (i + .5 * (layer % 2)) / (count - 1) + rng.normal(0, 1.2); p = path(side, a1, lift + rng.normal(0, .006), wob=.5 + .35 * layer, drop=rng.normal(0, .8) - (1.6 if layer == 2 else 0))
                t = np.linspace(0, 1, len(p)); P.append(p); W.append(w * rng.uniform(.85, 1.15) * np.minimum(1, .35 + t * 2.4) * (1 - .93 * np.clip((t - .66) / .34, 0, 1) ** 2.4)); T.append(base * rng.uniform(.90, 1.10))
    strands('hair', P, W, M['hair'], g, piv, 8, .40, tint=T, centre=(0, 1.25, HEAD_Z - 3))
    # a close cap underneath, so no scalp shows between the locks
    def capf(Q):
        q = Q - A(*C); d = egg(q, (0, 0, 0), R * .985); x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]
        front = (z - (4.1 - .05 * x ** 2)); d = np.maximum(d, np.where(y < 0, np.minimum(-front, 99) * .7 - 0, -9)); d = np.maximum(d, np.where(y >= 0, -(z + 9 + LONG * .25), -9)); d = np.maximum(d, np.where(y < 0, -(y + 99), -9)); return d
    sculpt('haircap', capf, C - R - 1, C + R + 1, .2, 2500, M['hair'], g, piv, lambda v: np.tile(base * .55, (len(v), 1)))

# ---------- hands ----------
def hand_field(wrist, along, palm, curl, spread=.05, side=1, size=.80):
    """along: where the fingers point; palm: where the palm faces."""
    a = np.array(along, float); a /= np.linalg.norm(a); n = np.array(palm, float); n -= (n @ a) * a; n /= np.linalg.norm(n); w = np.cross(a, n) * side; B = np.stack([w, n, a]).astype(np.float32); o = A(*wrist)
    F = []
    for i, (x, L, r) in enumerate(((-2.55, 6.3, .78), (-.85, 7.2, .82), (.85, 6.7, .78), (2.45, 5.2, .68))):
        p = np.array([x, 0, 8.2 - .35 * abs(i - 1.2)]); th = .12; pts, rs = [np.array([x * .8, 0, 4.5]), p], [r * 1.05, r * 1.08]
        for l, k, rr in ((.44, .8, .97), (.31, 1.1, .90), (.25, .7, .76)): th += curl * k; p = p + L * l * np.array([math.sin((i - 1.4) * spread), math.sin(th), math.cos(th)]); pts.append(p); rs.append(r * rr)
        F.append((pts, rs))
    def f(P):
        q = (P - o) @ B.T / size; d = rbox(q, (0, .05, 4.7), (3.35, 1.15, 4.1), 1.1); d = smin(d, cap(q, (0, 0, -.6), (0, 0, 2.5), 1.95, 2.35), 1.2); fingers = None
        for pts, rs in F: c = chain(q, pts, rs, .15); fingers = c if fingers is None else smin(fingers, c, .12)
        d = smin(d, fingers, .45); th = chain(q, [(-2.2, .5, 2.2), (-4.1, 1.3, 5.0), (-4.5, 1.9, 7.3), (-4.2, 2.3, 9.2)], [1.35, 1.05, .92, .72], .35); return smin(d, th, .7) * size
    return f

# ---------- clothes ----------
ZS = [33, 37, 42, 46, 50.5, 55, 59, 63, 66, 68.5, 70.5, 72.5, 75]
TA = curve(ZS, [12.1, 12.0, 11.5, 10.1, 9.2, 10.0, 11.3, 12.6, 13.0, 11.5, 8.0, 5.8, 4.9]); TB = curve(ZS, [8.3, 8.3, 8.0, 7.1, 6.6, 7.1, 7.9, 7.7, 7.0, 6.3, 5.7, 5.3, 5.0])
def torso(P, grow=0.):
    z = P[:, 2]; a, b = TA(z) + grow, TB(z) + grow; y = P[:, 1] - 1.2 * step(58, 74, z); k = np.sqrt((P[:, 0] / a) ** 2 + (y / b) ** 2); d = (k - 1) * np.minimum(a, b) * .86
    Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); return smin(d, egg(Q, (4.5, -4.2, 59.5), (4.3 + grow, 4.1 + grow, 4.4 + grow)), 2.2)
def folds(P, c, axis, amp, freq, reach):
    """Soft creases in a sleeve, strongest at the bend."""
    q = P - A(*c); u = q @ (A(*axis) / np.linalg.norm(axis)); s = np.arctan2(q[:, 1], q[:, 0]); return amp * np.sin(u * freq + 1.3 * np.sin(s + .6) + .5 * np.sin(2.3 * s)) * np.exp(-(u / reach) ** 2)
V_EDGE = lambda z: np.interp(z, [49.5, 58, 66, 73], [.1, 2.5, 4.5, 5.0])
LAPEL = [(.1, 49.8), (4.6, 57.2), (7.3, 62.6), (8.3, 65.3), (6.2, 65.6), (8.1, 67.6), (7.2, 70.4), (5.6, 73.5), (4.6, 73.5), (4.5, 66), (2.5, 58)]
def blazer(P):
    x, y, z = P[:, 0], P[:, 1], P[:, 2]; ax = np.abs(x); d = torso(P, .55); front = y < 0
    d = d - .10 * np.sin(ax * .9 - (z - 49.5) * .9) * np.exp(-((z - 49.5) / 4) ** 2 - (ax / 7) ** 2) * front                                   # pull at the button
    L = poly(ax, z, LAPEL); d = d - .50 * (1 - step(-.40, .06, L)) * front; d = d + .10 * np.exp(-((L - .22) / .16) ** 2) * front
    d = d - .22 * step(-.05, .15, x + .6) * (z < 50.5) * front                                                                          # one front laps over the other
    shell = np.maximum(d, -(torso(P, .0))); cut = np.maximum(np.where(z > 49.5, V_EDGE(z), np.maximum(0, (45.5 - z)) ** 1.5 * .16) - ax, 0)      # the opening
    open_ = np.where(z > 49.5, ax - V_EDGE(z), np.where(z < 45.5, ax - np.maximum(0, 45.5 - z) ** 1.5 * .14, 9.)); shell = np.where(front, smax(shell, -open_ * .9, .12), shell)
    shell = smax(shell, 36.0 - z, .5); return smax(shell, z - 72.6 - .10 * np.maximum(y, 0), .25)
def sleeve(pts, rs, bend, axis):
    a, w = np.array(pts[-1], float), np.array(pts[-1], float) - np.array(pts[-2], float); w /= np.linalg.norm(w)
    def f(P):
        d = chain(P, pts, rs, 1.6) + folds(P, bend, axis, .15, 1.5, 4.6) + folds(P, pts[0], axis, .07, 1.3, 7); u = (P - A(*a)) @ A(*w); d = d - .12 * np.exp(-((u + 1.0) / .18) ** 2) * 0
        d = smax(d, u, .22); inner = np.maximum(chain(P, pts, [r - .55 for r in rs], 1.6), -(u + 3)); return smax(d, -inner, .12)
    return f
def trousers(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; Q = P.copy(); Q[:, 0] = x; d = np.maximum(torso(P, -.5), z - 48); d = np.maximum(d, 38 - z)
    leg = chain(Q, [(5.3, .2, 39), (5.3, -.2, 21), (5.4, .6, 3.4)], [6.0, 4.35, 3.95], 2.5); leg = leg - .20 * np.exp(-((x - 5.35) / .22) ** 2) * (y < 0) * (z < 34)
    leg = leg + .07 * np.sin(z * 1.25 + 1.2 * np.sin(x + y * .5)) * (np.exp(-((z - 21) / 4) ** 2) + 1.2 * np.exp(-((z - 6) / 2.6) ** 2)) + .04 * np.sin((z + x * 1.3) * 1.1) * np.exp(-((z - 36) / 3) ** 2); leg = np.maximum(leg, .55 - x)
    return smax(smin(d, leg, 1.2), 2.9 + .12 * (y + 3) - z, .2)
def shoe(P, s):
    q = P - A(s * 5.5, 0, 0); q[:, 0] -= -s * .0 + s * .10 * -q[:, 1]; y, z = q[:, 1], q[:, 2]; w = curve([-10.6, -9, -5, -1, 3, 5], [1.6, 2.6, 3.15, 2.5, 2.45, 1.9])(y)
    out = np.maximum(np.abs(q[:, 0]) - w, np.maximum(-10.4 - y, y - 4.6)); sole = smax(out - .12, np.abs(z - .55) - .5, .25); sole = np.maximum(sole, -np.maximum(np.abs(y - .2) - 1.3, z - .45))
    top = curve([-10.6, -8, -4, 0, 4.6], [1.9, 2.7, 4.1, 5.2, 5.0])(y); k = (np.abs(q[:, 0]) / w) ** 2.4 + (np.maximum(z, 0) / top) ** 2.2; upper = (k ** (1 / 2.3) - 1) * 2.1; upper = np.maximum(upper, .8 - z); upper = smax(upper, np.maximum(-10.3 - y, y - 4.4), .9)
    upper = upper - .14 * (1 - step(-.2, 0, np.abs(y + 3.9 + .05 * q[:, 0] ** 2) - .75)) * (z > 1.2); upper = smax(upper, -egg(q, (0, .9, 5.8), (2.1, 3.5, 2.2)), .2); return np.minimum(sole, upper)
def shirt(P):
    d = torso(P, .12); d = d - .14 * (1 - step(-.1, .05, np.abs(P[:, 0]) - .75)) * (P[:, 1] < 0) - .05 * np.sin(P[:, 0] * 1.3 + P[:, 2] * .7) * (P[:, 1] < 0); d = np.maximum(d, -torso(P, -1.1)); d = np.maximum(d, 48 - P[:, 2]); d = smax(d, -np.maximum(np.maximum(np.abs(P[:, 0]) - (P[:, 2] - 65.0) * .40, P[:, 1] - .5), 65 - P[:, 2]), .2); return smax(d, P[:, 2] - 73.2, .2)
def collar(M, parent):
    for s in (-1, 1):
        n, k, v = 28, 6, []; A0 = np.linspace(7, 180, n + 1)
        for a in A0:
            r = math.radians(a); point = math.exp(-((a - 24) / 20) ** 2); drop = 2.5 + 3.0 * point
            for j in range(k + 1):
                t = j / k; rad = 4.95 + .25 * math.sin(t * math.pi) + t * (1.15 + .9 * point); zz = 73.6 + 1.5 * (a / 180) - .5 * math.exp(-(a / 25) ** 2) + .35 * math.sin(min(1, t * 2.2) * math.pi) - t * drop
                v.append((s * rad * math.sin(r + .10 * t * point), 2.1 - rad * 1.02 * math.cos(r) - .35 * t, zz))
        f = [(i * (k + 1) + j, i * (k + 1) + j + 1, (i + 1) * (k + 1) + j + 1, (i + 1) * (k + 1) + j) for i in range(n) for j in range(k)]; o = mesh(f'collar{s}', v, f if s > 0 else [q[::-1] for q in f], M['shirt'], parent)
        m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = .28 * S; m.offset = -1; m = o.modifiers.new('b', 'BEVEL'); m.width = .07 * S; m.segments = 2; m.limit_method = 'ANGLE'; me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me

def box(name, c, size, rot, m, parent, bevel=.15):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = name; o.scale = [q * S for q in size]; bpy.ops.object.transform_apply(scale=True); b = o.modifiers.new('b', 'BEVEL'); b.width = bevel * S; b.segments = 2
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; me.materials.clear(); me.materials.append(m); o.location = [q * S for q in c]; o.rotation_euler = rot; o.parent = parent; return o

def person(M, LONG, glasses=False, age=0., iris=(.16, .065, .025)):
    root = link(bpy.data.objects.new('intern', None), None); skin = lambda v: np.tile(np.array(M['skin_rgb']), (len(v), 1))
    head(M, root, None, LONG, age, iris)
    sculpt('torso', blazer, (-14.5, -11.5, 35), (14.5, 10.5, 75), .18, 15000, M['blazer'], root, keep=lambda v: (v[:, 1] < 0) * np.exp(-(poly(np.abs(v[:, 0]), v[:, 2], LAPEL) / .6) ** 2) + .8 * (v[:, 2] < 37.2))
    sculpt('shirt', shirt, (-7, -10.5, 47.5), (7, 9, 74), .25, 3000, M['shirt'], root); collar(M, root)
    sculpt('chest', lambda P: smax(smax(torso(P, -.35), P[:, 2] - 72.5, .5), 60 - P[:, 2], .3), (-8, -9, 59), (8, 8, 74), .3, 900, M['skin'], root, colour=skin)
    sculpt('trousers', trousers, (-13, -10, 1.5), (13, 10, 48.5), .30, 6500, M['trousers'], root)
    for s in (-1, 1): sculpt(f'shoe{s}', lambda P, s=s: shoe(P.copy(), s), (s * 5.5 - 5, -11.5, -.2), (s * 5.5 + 5, 5.5, 6), .16, 2200, M['shoe'], root)
    for z in (49.6, 46.6): y = project(lambda P: blazer(P), [.35], [z])[0, 1]; o = box('button', (.35, y - .06, z), (1.15, .3, 1.15), (0, 0, 0), M['ink'], root, .3)
    # the arm that holds the folder, and the folder
    fo = box('folder', (1.6, -10.1, 57.0), (15.5, .9, 20), (math.radians(-5), math.radians(-5), math.radians(4)), M['folder'], root, .2); pa = box('paper', (0, .05, .6), (14.6, .55, 20), (0, 0, 0), M['paper'], fo, .05); ta = box('tab', (-4.6, -.05, 10.4), (4.4, .5, 1.4), (0, 0, 0), M['folder'], fo, .12)
    pts = [(11.3, 1.0, 64.6), (14.4, 1.6, 51.4), (8.6, -12.6, 52.8)]; sculpt('armHold', sleeve(pts, [3.7, 3.2, 2.6], (14.4, 1.6, 51.4), (-.3, -.6, .7)), (4, -17, 46), (20, 7, 71), .2, 5000, M['blazer'], root)
    d = np.array(pts[2]) - np.array(pts[1]); d /= np.linalg.norm(d); w = np.array(pts[2]) - d * 1.0
    cuff = lambda P, a=np.array(pts[2]), d=d: np.maximum(np.maximum(cap(P, a - d * 3, a + d * .8, 2.5), (P - A(*a)) @ A(*d) - .75), -cap(P, a - d * 4, a + d * 4, 2.1)); sculpt('cuffHold', cuff, (3, -19, 47), (14, -5, 58), .15, 700, M['shirt'], root)
    sculpt('handHold', hand_field(w, (-.97, .10, .24), (.1, 1, .05), .05, .09, -1), (-10, -19, 46), (11, -7, 64), .13, 5000, M['skin'], root, colour=skin)
    # the free arm turns at the shoulder
    sh = (-11.3, 1.0, 64.6); arm = link(bpy.data.objects.new('armFree', None), root); arm.location = [c * S for c in sh]
    pts = [sh, (-14.2, 1.9, 51.6), (-14.6, -1.0, 40.2)]; sculpt('armFreeMesh', sleeve(pts, [3.7, 3.15, 2.55], pts[1], (0, -.1, -1)), (-20, -6, 38), (-7.5, 7, 71), .2, 5000, M['blazer'], arm, sh)
    d = np.array(pts[2]) - np.array(pts[1]); d /= np.linalg.norm(d); w = np.array(pts[2]) - d * 1.0
    cuff = lambda P, a=np.array(pts[2]), d=d: np.maximum(np.maximum(cap(P, a - d * 3, a + d * .8, 2.45), (P - A(*a)) @ A(*d) - .75), -cap(P, a - d * 4, a + d * 4, 2.05)); sculpt('cuffFree', cuff, (-20, -6, 36), (-11, 5, 44), .15, 700, M['shirt'], arm, sh)
    sculpt('handFree', hand_field(w, (.03, -.2, -1), (1, -.1, 0), .24, .04, 1), (-21, -10, 24), (-8, 5, 43), .13, 5000, M['skin'], arm, sh, skin)
    if glasses:
        g = bpy.data.objects['head']; piv = np.array((0, 2.0, PIVOT)); P, R = [], []; zz = HEAD_Z + EYE[2]
        for s in (-1, 1):
            t = np.linspace(0, 2 * math.pi, 49); P.append(np.stack([s * 3.15 + 2.62 * np.cos(t), -8.75 + .55 * np.maximum(0, np.cos(t) * 1.0) ** 2, zz - .1 + 2.35 * np.sin(t)], 1)); R.append(np.full(49, .17))
            P.append([(s * 5.75, -8.2, zz + .3), (s * 7.2, -6.2, zz + .5), (s * 7.9, 0, zz + .3), (s * 7.6, 2.6, zz - .7)]); R.append([.16] * 4)
        P.append([(-.56, -8.7, zz + .3), (0, -8.95, zz + .5), (.56, -8.7, zz + .3)]); R.append([.15] * 3); strands('glasses', P, R, M['ink'], g, piv, 8, 1, centre=(0, 30, HEAD_Z - 60))
    return root
