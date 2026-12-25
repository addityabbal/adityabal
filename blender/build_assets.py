"""Rebuilds every picture used by the 3D kundli.

    blender --background --python blender/build_assets.py              all of them
    blender --background --python blender/build_assets.py -- moon mars  only these

It also runs with the bpy package: python blender/build_assets.py moon
"""
import math, os, sys, time
import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "public", "kundli-3d")
SURFACES = ["sun", "moon", "mars", "mercury", "jupiter", "venus", "saturn"]
RELIEF = {"sun": 0, "moon": 9, "mars": 8, "mercury": 9, "jupiter": 5, "venus": 4, "saturn": 3}
ALL = SURFACES + ["milky-way", "saturn-rings", "landscape"]


def reset(width, height, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device, s.cycles.samples, s.cycles.use_denoising = "CPU", samples, False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = width, height, 100
    s.render.image_settings.file_format, s.render.image_settings.color_depth = "OPEN_EXR", "32"
    s.view_settings.view_transform = "Standard"
    s.world = bpy.data.worlds.new("World")
    return s


def render(scene):
    """Renders and returns linear pixels as [row from the top, column, RGBA]."""
    path = os.path.join(bpy.app.tempdir, "render.exr")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(path)
    w, h = img.size
    px = np.empty(w * h * 4, np.float32)
    img.pixels.foreach_get(px)
    bpy.data.images.remove(img)
    return px.reshape(h, w, 4)[::-1]


def srgb(x):
    x = np.clip(x, 0, 1)
    return np.where(x <= 0.0031308, x * 12.92, 1.055 * x ** (1 / 2.4) - 0.055)


def halve(px):
    return (px[::2, ::2] + px[1::2, ::2] + px[::2, 1::2] + px[1::2, 1::2]) / 4


def save(name, px, quality, alpha=False):
    """Writes display-ready pixels to a WebP file with Blender's own encoder."""
    h, w = px.shape[:2]
    if px.shape[2] == 3:
        px = np.concatenate([px, np.ones((h, w, 1), px.dtype)], 2)
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.colorspace_settings.name, img.alpha_mode = "Non-Color", "CHANNEL_PACKED"
    img.pixels.foreach_set(px[::-1].astype(np.float32).ravel())
    s = bpy.data.scenes.new("save")
    s.view_settings.view_transform = "Raw"
    f = s.render.image_settings
    f.file_format, f.color_mode, f.quality = "WEBP", "RGBA" if alpha else "RGB", quality
    path = os.path.join(OUT, name + ".webp")
    img.save_render(path, scene=s)
    bpy.data.scenes.remove(s)
    bpy.data.images.remove(img)
    print(f"  {name}.webp {w}x{h} {os.path.getsize(path) // 1024} KB")


def painted(which, width, samples):
    """Renders one branch of planets.osl on a flat plane. Returns colour and height."""
    s = reset(width, width // 2, samples)
    s.cycles.shading_system = True
    bpy.ops.mesh.primitive_plane_add(size=2)
    plane = bpy.context.object
    plane.scale = (1.01, 0.5, 1)  # A little overlap, so the left and right edges join cleanly.
    bpy.ops.object.transform_apply(scale=True)
    mat = bpy.data.materials.new("paint")
    mat.use_nodes = True
    t = mat.node_tree
    t.nodes.clear()
    osl, emit, out = (t.nodes.new(n) for n in ("ShaderNodeScript", "ShaderNodeEmission", "ShaderNodeOutputMaterial"))
    osl.mode, osl.filepath = "EXTERNAL", os.path.join(HERE, "planets.osl")
    try:
        import oslquery  # noqa: F401  Blender ships this and fills in the sockets itself.
        osl.update()
    except ImportError:  # The bpy package leaves it out, so add the sockets by hand.
        osl.inputs.new("NodeSocketInt", "which")
        osl.outputs.new("NodeSocketColor", "Col")
        osl.outputs.new("NodeSocketFloat", "Height")
    osl.inputs["which"].default_value = which
    t.links.new(emit.outputs[0], out.inputs[0])
    plane.data.materials.append(mat)
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", 2
    ob = bpy.data.objects.new("cam", cam)
    ob.location.z = 1
    s.collection.objects.link(ob)
    s.camera = ob
    result = []
    for socket in ("Col", "Height"):
        t.links.new(osl.outputs[socket], emit.inputs[0])
        result.append(render(s)[:, :, :3])
        if which == 7:
            break
    return result


def surface(name):
    colour, height = painted(SURFACES.index(name), 2048, 6)
    shown = srgb(colour)
    save(name, shown, 86)
    save(name + "-1k", halve(shown), 84)
    if not RELIEF[name]:
        return
    z = halve(height)[:, :, 0]
    h, w = z.shape
    lat = (0.5 - (np.arange(h) + 0.5) / h) * math.pi
    east = (np.roll(z, -1, 1) - np.roll(z, 1, 1)) / 2 * (w / (2 * math.pi)) / np.maximum(np.cos(lat), 0.08)[:, None]
    north = -np.gradient(z, axis=0) * (h / math.pi)
    k = RELIEF[name] / 20
    n = np.stack([-east * k, -north * k, np.ones_like(z)], 2)
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    save(name + "-normal", n * 0.5 + 0.5, 84)


def milky_way():
    px = srgb(painted(7, 4096, 4)[0])
    save("milky-way", px, 88)
    save("milky-way-2k", halve(px), 88)


def rings():
    """Saturn's rings from the inner edge (left) to the outer edge (right)."""
    rng = np.random.default_rng(6)
    n = 1024
    x = np.linspace(1.24, 2.27, n)  # Distance from the centre in Saturn radii.
    grain = sum(np.interp(x, np.linspace(1.24, 2.27, k), rng.random(k)) * a for k, a in ((40, .4), (130, .35), (420, .25)))
    solid = np.interp(x, [1.24, 1.5, 1.53, 1.66, 1.93, 1.95, 1.955, 2.02, 2.03, 2.2, 2.265, 2.27], [.06, .2, .72, .95, .97, .9, .04, .07, .72, .66, .6, 0])
    solid[(x > 2.208) & (x < 2.218)] = 0.03
    a = np.clip(solid * (0.62 + 0.55 * grain), 0, 1)
    tone = 0.5 + 0.42 * grain * np.interp(x, [1.24, 1.55, 1.9, 2.27], [.6, 1, 1.1, .85])
    px = np.stack([tone, tone * .87, tone * .7, a], 1)[None].repeat(16, 0)
    save("saturn-rings", np.clip(px, 0, 1), 95, alpha=True)


def landscape():
    import landscape as scene_file
    s = scene_file.build(reset(4096, 2048, 48))
    px = render(s).copy()
    last = np.nonzero(px[:, 0, 3])[0].max() - 1
    px[last:] = px[last].mean(0)  # Plain ground below the rendered strip.
    a = px[:, :, 3:4]
    px[:, :, :3] = srgb(np.where(a > 0, px[:, :, :3] / np.maximum(a, 1e-4), 0))
    save("landscape", px, 93, alpha=True)
    save("landscape-2k", halve(px), 93, alpha=True)


if __name__ == "__main__":
    sys.path.insert(0, HERE)
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [a for a in sys.argv[1:] if a in ALL]
    os.makedirs(OUT, exist_ok=True)
    for name in args or ALL:
        start = time.time()
        print(name)
        {"milky-way": milky_way, "saturn-rings": rings, "landscape": landscape}.get(name, lambda: surface(name))()
        print(f"  took {time.time() - start:.0f} s")
