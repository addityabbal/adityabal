"""Colours of the intern and the supervisor."""
import bpy
def mat(name, rgb, rough=.5, painted=False):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; m.diffuse_color = (*rgb, 1)
    if painted: c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; t.links.new(c.outputs['Color'], b.inputs['Base Color'])
    return m
def materials(who):
    boss = who == 'supervisor'; x = '2' if boss else ''; hair = (.46, .45, .50) if boss else (.060, .025, .015); cloth = (.26, .07, .085) if boss else (.045, .078, .16)
    return dict(skin_rgb=(.46, .235, .135) if boss else (.62, .335, .205), blush_rgb=(.66, .20, .14) if boss else (.78, .20, .15),
        skin=mat('skin' + x, (1, 1, 1), .62, True), hair=mat('hair' + x, hair, .50), brow=mat('brow' + x, tuple(c * .8 for c in hair), .6), lip=mat('lip' + x, (.20, .055, .04), .6), eye=mat('eye' + x, (.016, .009, .008), .22), glint=mat('glint' + x, (1, 1, 1), .3),
        blazer=mat('blazer' + x, cloth, .72), trousers=mat('trousers' + x, (.05, .05, .065) if boss else (.045, .070, .13), .75), shirt=mat('shirt' + x, (.84, .84, .86), .7), shoe=mat('shoe' + x, (.10, .045, .025), .4),
        ink=mat('ink' + x, (.03, .022, .022), .35), folder=mat('folder' + x, (.14, .25, .42) if boss else (.85, .50, .14), .65), paper=mat('paper' + x, (.93, .92, .88), .8))
LOOKS = dict(intern=dict(), supervisor=dict(bun=True, end=63., glasses=True))
