"""Stores normals and colours of chosen models in one byte per value, which three.js reads directly (KHR_mesh_quantization)."""
import json, struct, numpy as np
def shrink(path, roots):
    raw = open(path, 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; g = json.loads(raw[20:20 + n]); blob = raw[28 + n:]; nodes = g['nodes']
    todo, meshes = [i for i, q in enumerate(nodes) if q.get('name') in roots], set()
    while todo:
        q = nodes[todo.pop()]; todo += q.get('children', [])
        if 'mesh' in q: meshes.add(q['mesh'])
    small = {}
    for m in meshes:
        for p in g['meshes'][m]['primitives']:
            for k, a in p['attributes'].items():
                if k == 'NORMAL' or k.startswith('COLOR'): small[a] = k
    out, views = bytearray(), []
    for i, a in enumerate(g['accessors']):
        v = g['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); wide = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]; kind = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
        d = np.frombuffer(blob, kind, a['count'] * wide, o).reshape(-1, wide); nv = {k: v[k] for k in ('target',) if k in v}
        if i in small:
            f = d.astype(float) / (1 if kind == '<f4' else np.iinfo(d.dtype).max)
            if small[i] == 'NORMAL': d = np.c_[np.round(f * 127), np.zeros(len(f))].astype('i1'); a['componentType'] = 5120
            else: d = np.round(np.clip(np.c_[f[:, :3], np.ones(len(f))], 0, 1) ** 1 * 255).astype('u1'); a['componentType'] = 5121; a['type'] = 'VEC4'
            a['normalized'] = True; nv['byteStride'] = 4; a.pop('min', 0); a.pop('max', 0)
        out += b'\0' * (-len(out) % 4); nv.update(buffer=0, byteOffset=len(out), byteLength=d.nbytes); out += d.tobytes(); views.append(nv); a['bufferView'] = i; a.pop('byteOffset', 0)
    assert not g.get('images'); g['bufferViews'] = views; out += b'\0' * (-len(out) % 4); g['buffers'] = [{'byteLength': len(out)}]
    for k in ('extensionsUsed', 'extensionsRequired'): g[k] = sorted(set(g.get(k, [])) | {'KHR_mesh_quantization'})
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + out)
