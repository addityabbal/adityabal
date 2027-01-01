"""The intern and the supervisor, sculpted from distance fields (units: centimetres, face towards -Y)."""
import bpy, numpy as np, math
import openvdb
from mathutils import Matrix
S = .0245                                    # centimetres to scene units
HEAD_Z = 86.6                                # height of the eye line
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
                if tint is not None: C.append(tint[n] * (.72 + .38 * max(0, math.sin(a))))
        for j in range(len(p) - 1):
            for i in range(sides): a, b = k0 + j * sides + i, k0 + j * sides + (i + 1) % sides; F.append((a, b, b + sides, a + sides))
        F += [tuple(k0 + i for i in range(sides))[::-1], tuple(k0 + (len(p) - 1) * sides + i for i in range(sides))]; k0 += len(p) * sides
    return mesh(name, V, F, m, parent, origin, colour=np.array(C) if tint is not None else None)

# ---------- head ----------
EYE = (3.15, -6.75, 0.)                      # centre of an eyeball; z = 0 is the eye line
RE = 1.58
def lid(x, upper):                           # edge of the eyelids, seen from the front, x measured from the eye centre outwards
    u = np.clip((x + 1.62) / 3.3, 0, 1)
    w = lambda p, q: np.maximum(np.sin(np.pi * u ** p), 0) ** q
    return (.70 * w(.86, .8) + .10 + .18 * (u - .5)) if upper else (-.55 * w(1.12, .85) + .02 + .18 * (u - .5))
def mouth(x): return -6.74 + .105 * x * x - .08 * np.exp(-(x / .45) ** 2)
def head_field(age=0.):
    def f(P):
        x = np.abs(P[:, 0]); Q = P.copy(); Q[:, 0] = x; y, z = P[:, 1], P[:, 2]
        d = egg(P, (0, 1.3, 3.0), (7.35, 8.9, 8.5)); d = smin(d, egg(P, (0, -2.3, -2.6), (5.8, 6.3, 7.6)), 2.4)
        d = smin(d, egg(Q, (1.15, -3.1, -6.9), (3.15, 4.8, 3.4)), 2.2); d = smin(d, egg(P, (0, -7.0, -9.7), (1.5, 1.45, 1.25)), 1.7)
        d = smin(d, egg(Q, (3.9, -5.5, -3.1), (1.8, 1.7, 1.8)), 2.6)                                # cheekbones
        d = smin(d, cap(Q, (1.3, -8.0, 1.75), (4.1, -6.7, 2.0), .5, .3), 1.6)                      # brow
        d = smax(d, -egg(Q, (2.75, -9.5, .05), (1.9, 1.5, 1.15)), 1.3)                               # sockets
        n = cap(P, (0, -7.9, .9), (0, -9.75, -3.1), .42, .62); n = smin(n, ball(P, (0, -9.85, -3.4), .74), .7); n = smin(n, egg(Q, (.88, -8.95, -3.7), (.52, .8, .50)), .5); n = smin(n, cap(P, (0, -9.6, -3.95), (0, -8.3, -4.5), .32), .35)
        d = smin(d, n, .75); d = smax(d, -egg(Q, (.50, -9.3, -4.18), (.25, .46, .26)), .2)         # nose
        e = P - A(0, 0, 0); ex = x - EYE[0]; r = np.sqrt(ex ** 2 + (y - EYE[1]) ** 2 + z ** 2)
        d = smin(d, r - (RE + .34 - .10 * step(0, 1.6, -z)), .42 + .9 * step(0, 1.8, -z))                  # eyelids sit round the eyeball
        crease = np.abs(z - (lid(ex, True) + .42)) + 9 * (np.abs(ex) > 1.75); d = d + .13 * np.exp(-(crease / .10) ** 2) * (y < -6.5)
        hole = np.maximum(z - lid(ex, True), lid(ex, False) - z); hole = np.maximum(hole, np.abs(ex) - 1.66); hole = np.maximum(hole, y - EYE[1])
        d = smax(d, -hole, .12); d = np.maximum(d, -(r - (RE + .10)))
        mz = mouth(x)                                                                                # lips
        m = egg(P, (0, -7.0, -6.7), (2.9, 1.75, 2.1)); d = smin(d, m, 1.1)
        up = cap(Q, (.42, -8.55, -6.28), (2.05, -7.75, -6.42), .40, .13); lo = cap(Q, (0, -8.42, -7.28), (1.75, -7.8, -6.72), .56, .14)
        d = smin(d, up, .28); d = smin(d, lo, .30)
        d = d + .24 * np.exp(-((z - mz) / .11) ** 2) * (1 - step(2.1, 2.5, x)) * (y < -6); d = d + .12 * np.exp(-((x / .28) ** 2 + ((z + 5.35) / .6) ** 2)) * (y < -7)
        d = d + .12 * np.exp(-(((x - 2.55) / .35) ** 2 + ((z + 6.2) / .35) ** 2)) * (y < -5)
        if age: d = d + age * .16 * np.exp(-((z + 4.6 + 1.05 * (x - 1.5)) / .20) ** 2) * step(1.3, 1.8, x) * (1 - step(2.9, 3.4, x)) * (y < -6) + age * .05 * np.exp(-((np.abs(np.sin((z - 4.2) * 2.6)) / .25) ** 2)) * step(3.6, 4.2, z) * (1 - step(6.4, 7, z)) * (y < -5) * (1 - step(2.5, 4, x))
        q = Q - A(7.1, 1.2, -1.2); c, s = math.cos(.28), math.sin(.28); q = np.stack([q[:, 0] - .25 * q[:, 1], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c], 1)   # ears
        ear = egg(q, (0, 0, 0), (.62, 1.75, 2.9)); ear = smax(ear, -egg(q, (.62, -.15, .35), (.5, 1.1, 1.95)), .25); ear = smin(ear, ball(q, (.1, -1.0, -.35), .42), .3); d = smin(d, ear, .45)
        neck = cap(P, (0, 2.2, -7), (0, 2.6, -19.5), 4.15, 4.5); neck = smin(neck, cap(Q, (4.6, 2.0, -6.5), (.9, -1.9, -18.5), .55, .6), 1.3); return smin(d, neck, 1.3)
    return f
def skin_colour(base, lip, age=0.):
    base, lip = np.array(base), np.array(lip)
    def c(v):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2] - HEAD_Z; g = lambda a, b, r: np.exp(-((x - a) ** 2 + (z - b) ** 2) / r ** 2) * (y < -3)
        red = .55 * g(4.0, -3.4, 2.0) + .45 * g(0, -3.6, 1.1) + .25 * (np.exp(-((x - 7.4) / .8) ** 2) * (np.abs(z + 1) < 3.5)); dark = .12 * g(2.0, -1.0, .9) + .22 * g(3.1, .9, 1.3)
        out = base[None] * np.stack([1 + .10 * red, 1 - .20 * red, 1 - .22 * red], 1) * (1 - .45 * dark[:, None])
        mz = mouth(x); top = -6.02 - .10 * np.exp(-(x / .22) ** 2) + .02 * x - .17 * x * x * .9; bot = -7.88 + .30 * x * x
        L = step(-.10, .08, np.minimum(np.maximum(top, mz + .02) - z, z - np.minimum(bot, mz - .02))) * (1 - step(2.2, 2.45, x)) * (y < -6.5); out = out * (1 - L[:, None]) + lip * L[:, None]
        line = np.exp(-((z - mz) / .07) ** 2) * (1 - step(2.1, 2.4, x)) * (y < -6.5); out *= 1 - .65 * line[:, None]
        nos = np.exp(-(((x - .55) / .28) ** 2 + ((z + 4.3) / .25) ** 2)) * (y < -8.3); return np.clip(out * (1 - .6 * nos[:, None]), 0, 1)
    return c
def project(f, x, z, lift=0.):
    """Point on the front of the face at (x, z)."""
    x, z = np.atleast_1d(np.asarray(x, np.float32)), np.atleast_1d(np.asarray(z, np.float32)); y = np.full(len(x), -14, np.float32)
    for _ in range(60): y = y + .7 * np.maximum(f(np.stack([x, y, z], 1).astype(np.float32)), 0)
    return np.stack([x, y - lift, z], 1)
def eyeball(name, side, mats, parent, piv, iris):
    """A ball with the iris and pupil painted on fine rings, and a clear bulge over them."""
    n, v, c, f = 40, [], [], []; rings = np.radians([0, 5, 9.6, 10.6, 13.5, 18, 21.5, 24, 25.6, 28, 34, 45, 60, 80, 100])
    col = [(.004,) * 3] * 3 + [tuple(np.array(iris) * k) for k in (.35, 1.0, 1.25, .95)] + [tuple(np.array(iris) * .18), (.42, .38, .36), (.74, .71, .69), (.80, .77, .75), (.78, .73, .71), (.72, .62, .60), (.6, .45, .42), (.6, .4, .4)]
    yaw = math.radians(-2.5) * side
    for a, k in zip(rings, col):
        for i in range(n):
            b = 2 * math.pi * i / n; p = np.array([math.sin(a) * math.cos(b), -math.cos(a) - (.045 * max(0, 1 - (a / math.radians(24)) ** 2)), math.sin(a) * math.sin(b)]) * RE
            p = np.array([p[0] * math.cos(yaw) - p[1] * math.sin(yaw), p[0] * math.sin(yaw) + p[1] * math.cos(yaw), p[2]]); v.append(p + np.array([side * EYE[0], EYE[1], HEAD_Z])); c.append(np.array(k) * (1 + (.22 * math.sin(i * 2.7) if .2 < a < .38 else 0)))
    for j in range(len(rings) - 1):
        for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; f.append((a, a + n, b + n, b))
    return mesh(name, v, f, mats['eye'], parent, piv, colour=np.clip(np.array(c), 0, 1))
def head(M, parent, sfx_mats, LONG, age, iris):
    piv = (0, 2.0, PIVOT); g = link(bpy.data.objects.new('head', None), parent); g.location = [c * S for c in piv]
    f0 = head_field(age); f = lambda P: f0(P - A(0, 0, HEAD_Z)); col = skin_colour(M['skin_rgb'], M['lip_rgb'], age)
    sculpt('face', f, (-8.8, -11.6, HEAD_Z - 19), (8.8, 10.8, HEAD_Z + 12), .125, 26000, M['skin'], g, piv, col, lambda v: (v[:, 1] < -5) * np.maximum(np.exp(-((v[:, 0] / 2.9) ** 4 + ((v[:, 2] - HEAD_Z + 6.8) / 1.6) ** 4)), np.exp(-(((np.abs(v[:, 0]) - 3.2) / 2.1) ** 4 + ((v[:, 2] - HEAD_Z) / 1.2) ** 4))))
    up = A(0, 0, HEAD_Z)
    for s in (-1, 1):
        nm = 'R' if s < 0 else 'L'; eyeball('eye' + nm, s, M, g, piv, iris)
        # the lid that closes when they blink: a thin cap that turns about the eye
        e = np.array([s * EYE[0], EYE[1], HEAD_Z]); n, k = 24, 10; v = []
        for j in range(k + 1):
            for i in range(n + 1): b = math.pi * i / n; a = math.radians(-38 + 84 * j / k); p = np.array([math.cos(b), -math.sin(b) * math.cos(a + math.radians(90)), math.sin(b) * math.sin(a + math.radians(90))]); v.append(p * (RE + .055))
        q = [(j * (n + 1) + i, j * (n + 1) + i + 1, (j + 1) * (n + 1) + i + 1, (j + 1) * (n + 1) + i) for j in range(k) for i in range(n)]
        o = mesh('lid' + nm, v, q, M['skin'], g, colour=np.tile(np.array(M['skin_rgb']) * .86, (len(v), 1))); o.location = (e - np.array(piv)) * S
        # lashes and eyebrows
        xs = np.linspace(-1.45, 1.72, 18); z = lid(xs, True) + .02; rr = np.sqrt(np.maximum(.05, (RE + .33) ** 2 - xs ** 2 - z ** 2)); line = np.stack([s * (EYE[0] + xs), EYE[1] - rr - .02, z], 1) + up
        P, R = [line], [.085 * np.sin(np.pi * np.linspace(.12, .93, 18)) ** .6 + .015]
        for u in np.linspace(.18, .99, 17):
            i = u * 17; b = np.array([np.interp(i, range(18), line[:, c]) for c in range(3)]); L = .34 + .42 * u; d = np.array([s * (.9 * (u - .38)), -.75, .55]); P.append([b, b + d * L * .6 + np.array([0, 0, .02]), b + d * L + np.array([0, 0, .20 * L])]); R.append([.045, .032, .006])
        strands(f'lash{s}', P, R, M['lash'], g, piv, 5, 1)
        xs = np.linspace(-1.45, 1.72, 14); z = lid(xs, False) - .02; rr = np.sqrt(np.maximum(.05, (RE + .33) ** 2 - xs ** 2 - z ** 2)); strands(f'lashlow{s}', [np.stack([s * (EYE[0] + xs), EYE[1] - rr, z], 1) + up], [np.linspace(.008, .032, 14)], M['lash'], g, piv, 5, 1)
        P, R = [], []
        for i in range(120):
            u = (i % 30) / 29; w = (i // 30) / 3 - .5; x0 = 1.25 + 3.75 * u + .03 * (i // 30); thick = .62 * (1 - .8 * u ** 1.6); z0 = 2.38 + .55 * math.sin(min(1, u * 1.35) * math.pi * .5) - 1.9 * max(0, u - .58) ** 1.4 + w * thick
            lean = (1.0 - 1.35 * u - .5 * w); L = .62 - .18 * u; t = np.linspace(0, 1, 4); pts = project(f0, x0 + L * t * math.cos(lean * .9), z0 + L * t * math.sin(lean * .9) * (.9 - .5 * (w > 0)) - .05, .03); pts[:, 0] *= s; P.append(pts + up); R.append([.07, .09, .065, .01])
        strands(f'brow{s}', P, R, M['brow'], g, piv, 4, .6)
    hair(M, g, piv, f, LONG); return g, f

# ---------- hair ----------
def hair(M, g, piv, face, LONG):
    R = np.array([8.15, 9.75, 9.35]); C = np.array([0, 1.25, HEAD_Z + 2.55]); part = -1.5
    def path(side, a1, lift, n=15, wob=0., drop=0.):
        """From the parting, across the head along the shortest arc, then down. a1: 0 front, 180 back."""
        t = np.linspace(0, 1, n); k = np.clip((a1 - 54) / 126, 0, 1); fa = math.radians(63 - 112 * k ** .8); top = np.array([0, -math.sin(fa), math.cos(fa)])
        e = math.radians(97); a = math.radians(a1); end = np.array([math.sin(e) * math.sin(a), -math.sin(e) * math.cos(a), math.cos(e)]); w = math.acos(np.clip(top @ end, -1, 1)); u = np.clip(t / .5, 0, 1)
        d = (np.sin((1 - u) * w)[:, None] * top + np.sin(u * w)[:, None] * end) / math.sin(w); q = np.clip((t - .5) / .5, 0, 1); L = (LONG + drop) * (1 - .06 * abs(math.sin(a1 * 3)))
        r = 1 + lift * np.minimum(1, .3 + u * 2) + .05 * np.sin(u * math.pi) + (.10 * np.sin(q * math.pi * .8) - .15 * q ** 2.2)
        x = side * R[0] * d[:, 0] * r + part * (1 - u) ** 2; y = R[1] * d[:, 1] * r; z = R[2] * d[:, 2] * r - q * L
        x = x + side * wob * np.sin(q * 5.2 + a1) * q; y = y + wob * .8 * np.cos(q * 4.6 + a1 * 2) * q
        return np.stack([x, y, z], 1) + C
    P, W, T = [], [], []; base = np.array(M['hair_rgb'])
    for layer, (count, lift, w) in enumerate(((26, -.012, 1.5), (30, .018, 1.1), (30, .040, .6))):
        for side in (-1, 1):
            for i in range(count):
                a1 = 56 + 124 * (i + .5 * (layer % 2)) / (count - 1) + rng.normal(0, 1.2); p = path(side, a1, lift + rng.normal(0, .006), wob=.35 + .25 * layer, drop=rng.normal(0, .8) - (1.6 if layer == 2 else 0))
                t = np.linspace(0, 1, len(p)); P.append(p); W.append(w * rng.uniform(.85, 1.15) * np.minimum(1, .35 + t * 2.4) * (1 - .93 * np.clip((t - .62) / .38, 0, 1) ** 1.7)); T.append(base * rng.uniform(.72, 1.35))
    strands('hair', P, W, M['hair'], g, piv, 6, .42, tint=T, centre=(0, 1.25, HEAD_Z - 3))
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
    for px in (1,): d = d - .36 * (1 - step(-.35, .05, poly(ax, z + .12 * ax, [(4.4, 42.6), (9.4, 42.6), (9.4, 45.0), (4.4, 45.0)]))) * (y < -1)          # pocket flaps
    d = d - .26 * (1 - step(-.3, .05, poly(x, z - .12 * x, [(8.6 - 1.8, 59.2), (10.2, 59.2), (10.2, 60.1), (8.6 - 1.8, 60.1)]))) * front
    shell = np.maximum(d, -(torso(P, .0))); cut = np.maximum(np.where(z > 49.5, V_EDGE(z), np.maximum(0, (45.5 - z)) ** 1.5 * .16) - ax, 0)      # the opening
    open_ = np.where(z > 49.5, ax - V_EDGE(z), np.where(z < 45.5, ax - np.maximum(0, 45.5 - z) ** 1.5 * .14, 9.)); shell = np.where(front, smax(shell, -open_ * .9, .12), shell)
    shell = smax(shell, 36.0 - z, .5); return smax(shell, z - 72.6 - .10 * np.maximum(y, 0), .25)
def sleeve(pts, rs, bend, axis):
    a, w = np.array(pts[-1], float), np.array(pts[-1], float) - np.array(pts[-2], float); w /= np.linalg.norm(w)
    def f(P):
        d = chain(P, pts, rs, 1.6) + folds(P, bend, axis, .20, 1.9, 4.6) + folds(P, pts[0], axis, .07, 1.3, 7); u = (P - A(*a)) @ A(*w); d = d - .12 * np.exp(-((u + 1.0) / .18) ** 2) * 0
        d = smax(d, u, .22); inner = np.maximum(chain(P, pts, [r - .55 for r in rs], 1.6), -(u + 3)); return smax(d, -inner, .12)
    return f
def trousers(P):
    x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; Q = P.copy(); Q[:, 0] = x; d = np.maximum(torso(P, -.5), z - 48); d = np.maximum(d, 38 - z)
    leg = chain(Q, [(5.3, .2, 39), (5.3, -.2, 21), (5.4, .6, 3.4)], [6.0, 4.35, 3.95], 2.5); leg = leg - .20 * np.exp(-((x - 5.35) / .22) ** 2) * (y < 0) * (z < 34)
    leg = leg + .17 * np.sin(z * 1.25 + 1.2 * np.sin(x + y * .5)) * (np.exp(-((z - 21) / 4) ** 2) + 1.2 * np.exp(-((z - 6) / 2.6) ** 2)) + .12 * np.sin((z + x * 1.3) * 1.1) * np.exp(-((z - 36) / 3) ** 2); leg = np.maximum(leg, .55 - x)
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
        g = bpy.data.objects['head']; piv = np.array((0, 2.0, PIVOT)); P, R = [], []
        for s in (-1, 1):
            t = np.linspace(0, 2 * math.pi, 41); P.append(np.stack([s * 3.2 + 2.55 * np.cos(t), -9.9 + .10 * np.cos(t) ** 2 + .0 * t, HEAD_Z - .25 + 2.0 * np.sin(t)], 1)); R.append(np.full(41, .17))
            P.append([(s * 5.7, -9.8, HEAD_Z + .3), (s * 7.0, -7.5, HEAD_Z + .5), (s * 7.7, 0, HEAD_Z + .3), (s * 7.5, 2.6, HEAD_Z - .9)]); R.append([.17] * 4)
        P.append([(-.75, -9.95, HEAD_Z + .2), (0, -10.15, HEAD_Z + .45), (.75, -9.95, HEAD_Z + .2)]); R.append([.15] * 3); strands('glasses', P, R, M['ink'], g, piv, 8, 1, centre=(0, 30, HEAD_Z - 60))
    return root
