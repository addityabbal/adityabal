"""The ground around the viewer: a dark valley, rings of hills with mist between them,
and a small temple on the eastern ridge, where the rising sign comes up.

North is +Y and east is +X. In the finished picture north is in the middle and east is to its right.
"""
import math
import bpy
import numpy as np
from mathutils import Vector, noise


def material(name, colour, rough=0.95, glow=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value, b.inputs["Roughness"].default_value = (*colour, 1), rough
    if glow:
        b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = (*colour, 1), glow
    return m


def height(x, y):
    r, a = math.hypot(x, y), math.atan2(y, x)
    p = Vector((x, y, 0))
    ground = noise.fractal(p * 0.03, 0.9, 2.1, 6) * 0.7
    # Low nearby hills, then a high far range. Both stay under about 9 degrees so the sky is open.
    near = math.exp(-((r - 95) / 30) ** 2) * (6 + 9 * noise.noise(Vector((math.cos(a) * 2.1, math.sin(a) * 2.1, 3))))
    far = 1 / (1 + math.exp(-(r - 330) / 38))
    ridge = noise.ridged_multi_fractal(p * 0.0062, 0.95, 2.1, 7, 1.0, 2.0)
    return ground * min(1, r / 6) + near + near * 0.4 * noise.fractal(p * 0.07, 0.8, 2.1, 6) + far * (6 + 21 * ridge)


def terrain(mat):
    rings, spokes = 330, 1500
    verts, faces = [], []
    for i in range(rings):
        r = 0.8 * (620 / 0.8) ** (i / (rings - 1))
        for j in range(spokes):
            a = 2 * math.pi * j / spokes
            x, y = r * math.cos(a), r * math.sin(a)
            verts.append((x, y, height(x, y)))
    for i in range(rings - 1):
        for j in range(spokes):
            k = (j + 1) % spokes
            faces.append((i * spokes + j, (i + 1) * spokes + j, (i + 1) * spokes + k, i * spokes + k))
    faces.append(tuple(range(spokes)))
    me = bpy.data.meshes.new("terrain")
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", np.ones(len(faces), bool))
    me.materials.append(mat)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("terrain", me))


def turned(profile, x, y, z, mat, sides=16):
    """A solid of revolution from (radius, height) pairs."""
    verts = [(x + r * math.cos(2 * math.pi * s / sides), y + r * math.sin(2 * math.pi * s / sides), z + h) for r, h in profile for s in range(sides)]
    faces = [(i * sides + s, i * sides + (s + 1) % sides, (i + 1) * sides + (s + 1) % sides, (i + 1) * sides + s) for i in range(len(profile) - 1) for s in range(sides)]
    me = bpy.data.meshes.new("turned")
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new("turned", me))


def temple(stone, lamp):
    a = math.radians(9)  # A little north of due east.
    x, y = 84 * math.cos(a), 84 * math.sin(a)
    z = height(x, y) - 0.4
    tower = [(0.0, 0), (1.9, 0), (1.9, 1.5)]
    for i in range(15):  # The curved, ribbed spire.
        t = i / 14
        r = 1.75 * (1 - t ** 1.9) ** 0.75 + 0.34
        tower += [(r, 1.6 + t * 5.0), (r * 0.94, 1.6 + t * 5.0 + 0.2)]
    tower += [(0.62, 6.9), (0.62, 7.2), (0.2, 7.3), (0.28, 7.6), (0.05, 8.1), (0, 8.2)]
    turned(tower, x, y, z, stone)
    hx, hy = x - 0.6, y + 3.3
    turned([(0, 0), (2.1, 0), (2.1, 1.5), (2.3, 1.6), (1.6, 2.3), (0.9, 2.9), (0.2, 3.2), (0, 3.5)], hx, hy, z, stone, 8)
    for ox, oy in ((-2.15, 0.0), (-2.2, 3.0)):
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x + ox, y + oy, z + 0.75))
        bpy.context.object.scale = (0.3, 0.5, 0.9)
        bpy.context.object.data.materials.append(lamp)
        light = bpy.data.lights.new("lamp", "POINT")
        light.energy, light.color, light.shadow_soft_size = 160, (1, 0.55, 0.2), 0.3
        ob = bpy.data.objects.new("lamp", light)
        ob.location = (x + ox - 1.6, y + oy, z + 1.2)
        bpy.context.scene.collection.objects.link(ob)


def build(s):
    s.render.film_transparent = True
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 3
    # Only the strip around the horizon holds anything worth rendering.
    s.render.use_border = True
    s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = 0, 1, 0.28, 0.58
    ground = material("ground", (0.034, 0.038, 0.045))
    terrain(ground)
    temple(material("stone", (0.16, 0.14, 0.13)), material("flame", (1, 0.5, 0.16), glow=9))

    # Mist: fade each surface towards the night haze with distance.
    for m in bpy.data.materials:
        if m.name == "flame":
            continue
        t = m.node_tree
        out, surface = t.nodes["Material Output"], t.nodes["Principled BSDF"]
        cam, haze, mix = t.nodes.new("ShaderNodeCameraData"), t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeMixShader")
        curve = t.nodes.new("ShaderNodeMapRange")
        haze.inputs[0].default_value = (0.02, 0.031, 0.058, 1)
        curve.inputs["From Min"].default_value, curve.inputs["From Max"].default_value = 50, 480
        curve.inputs["To Min"].default_value, curve.inputs["To Max"].default_value = 0.0, 0.85
        t.links.new(cam.outputs["View Distance"], curve.inputs["Value"])
        t.links.new(curve.outputs[0], mix.inputs[0])
        t.links.new(surface.outputs[0], mix.inputs[1])
        t.links.new(haze.outputs[0], mix.inputs[2])
        t.links.new(mix.outputs[0], out.inputs[0])

    s.world.use_nodes = True
    s.world.node_tree.nodes["Background"].inputs[0].default_value = (0.1, 0.15, 0.3, 1)
    s.world.node_tree.nodes["Background"].inputs[1].default_value = 0.32
    moon = bpy.data.lights.new("moonlight", "SUN")
    moon.energy, moon.color, moon.angle = 1.6, (0.62, 0.74, 1), 0.02
    ob = bpy.data.objects.new("moonlight", moon)
    ob.rotation_euler = (math.radians(74), 0, math.radians(-60))
    s.collection.objects.link(ob)

    cam = bpy.data.cameras.new("cam")
    cam.type = "PANO"
    (cam if hasattr(cam, "panorama_type") else cam.cycles).panorama_type = "EQUIRECTANGULAR"
    ob = bpy.data.objects.new("cam", cam)
    ob.location, ob.rotation_euler = (0, 0, height(0, 0) + 2.2), (math.radians(90), 0, 0)
    s.collection.objects.link(ob)
    s.camera = ob
    return s
