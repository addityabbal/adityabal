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
    boss = who == 'supervisor'; x = '2' if boss else ''; hair = (.50, .49, .50) if boss else (.100, .043, .024); cloth = (.20, .050, .062) if boss else (.050, .070, .112)
    return dict(skin_rgb=(.50, .275, .17) if boss else (.66, .385, .25), lip_rgb=(.36, .13, .10) if boss else (.52, .19, .145), hair_rgb=hair,
        skin=mat('skin' + x, (1, 1, 1), .58, True), hair=mat('hair' + x, (1, 1, 1), .36, True), brow=mat('brow' + x, tuple(c * (.75 if boss else 1.1) for c in hair), .7), lash=mat('lash' + x, (.008, .006, .006), .5), eye=mat('eye' + x, (1, 1, 1), .10, True, 1), glint=mat('glint' + x, (1, 1, 1), .3),
        blazer=mat('blazer' + x, cloth, .78), trousers=mat('trousers' + x, tuple(c * .8 for c in cloth) if not boss else (.045, .045, .05), .8), shirt=mat('shirt' + x, (.80, .80, .82), .75), shoe=mat('shoe' + x, (.018, .013, .012), .28),
        ink=mat('ink' + x, (.012, .01, .012), .25), folder=mat('folder' + x, (.10, .14, .22) if boss else (.80, .52, .22), .7), paper=mat('paper' + x, (.93, .92, .88), .8))
LOOKS = dict(intern=dict(LONG=10.5, iris=(.105, .045, .022)), supervisor=dict(LONG=6.5, glasses=True, iris=(.08, .04, .025)))
