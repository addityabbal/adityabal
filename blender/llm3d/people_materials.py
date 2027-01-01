"""Colours of the intern and the supervisor."""
import bpy
def mat(name, rgb, rough=.5, painted=False, coat=0., sheen=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = next(n for n in t.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; m.diffuse_color = (*rgb, 1)
    if painted: c = t.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; t.links.new(c.outputs['Color'], b.inputs['Base Color'])
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04
    if sheen: b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = .5
    return m
def materials(who):
    boss = who == 'supervisor'; x = '2' if boss else ''; hair = (.34, .34, .36) if boss else (.050, .024, .015); cloth = (.13, .034, .048) if boss else (.050, .058, .078)
    return dict(skin_rgb=(.42, .215, .125) if boss else (.57, .30, .18), lip_rgb=(.30, .10, .08) if boss else (.47, .13, .11), hair_rgb=hair,
        skin=mat('skin' + x, (1, 1, 1), .48, True), hair=mat('hair' + x, (1, 1, 1), .36, True), brow=mat('brow' + x, tuple(c * .7 for c in hair), .6), lash=mat('lash' + x, (.008, .006, .006), .5), eye=mat('eye' + x, (1, 1, 1), .12, True, 1),
        blazer=mat('blazer' + x, cloth, .78), trousers=mat('trousers' + x, tuple(c * .8 for c in cloth) if not boss else (.045, .045, .05), .8), shirt=mat('shirt' + x, (.80, .80, .82), .75), shoe=mat('shoe' + x, (.018, .013, .012), .28),
        ink=mat('ink' + x, (.012, .01, .012), .25), folder=mat('folder' + x, (.10, .14, .22) if boss else (.70, .45, .20), .7), paper=mat('paper' + x, (.93, .92, .88), .8))
LOOKS = dict(intern=dict(LONG=15.5), supervisor=dict(LONG=9.0, glasses=True, age=1., iris=(.07, .035, .02)))
