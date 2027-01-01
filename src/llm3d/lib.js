// Shared building blocks: loads the Blender models and makes tokens, labels, people, the tower and value cells.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tr } from './lang.js';
export { THREE, RoundedBoxGeometry };
export const COLOURS = ['#c2452d', '#b06a0c', '#737f12', '#1c8748', '#0c838d', '#2f6fdb', '#6a52db', '#b83a8c', '#667085', '#b3364a', '#8a5a2b', '#a03a5a'];
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = n => Array.from({ length: n }, (_, i) => i);
export const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };   // repeatable "random"

export async function loadKit(faces) {
  const { scene: kit } = await new GLTFLoader().loadAsync('/llm-3d/models.glb');
  await document.fonts.load('600 40px "Inter Variable"').catch(() => {});
  const get = name => kit.getObjectByName(name), geo = name => get(name).geometry;
  const L = JSON.parse(get('layout').userData.json), T = [...L.tokens, ...L.extra], N = L.tokens.length;
  const glyph = c => geo('glyph_' + c.charCodeAt(0)); glyph('I').computeBoundingBox(); const cap = glyph('I').boundingBox.max.y;
  const shadow = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
  const glass = colour => new THREE.MeshPhysicalMaterial({ color: colour, roughness: .28, clearcoat: 1, clearcoatRoughness: .12, transparent: true });
  const ink = (glow = .35) => new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff', emissiveIntensity: glow, roughness: .4, transparent: true });
  const dark = new THREE.Color('#0b0c0f'), white = new THREE.Color('#fff');

  // a token block with raised 3D letters; set() takes opacity, how lit it is, and how visible the letters are
  let count = 0;
  function token(i) {
    const t = T[i], g = new THREE.Group(), body = new THREE.Mesh(geo('block_' + i), glass(COLOURS[i])); body.castShadow = body.receiveShadow = true; body.userData.i = i; g.add(body);
    const letters = []; let x = -L.widths[i] / 2 + L.pad;
    for (const c of t) { if (c !== ' ') { const m = new THREE.Mesh(glyph(c), ink()); m.position.set(x, -cap / 2, L.depth / 2); g.add(m); letters.push({ m, x, k: count }); } x += L.advance[c]; count++; }
    const dot = t[0] === ' ' && new THREE.Mesh(new THREE.SphereGeometry(.04, 16, 12), ink());
    if (dot) { dot.position.set(-L.widths[i] / 2 + L.pad + L.advance[' '] * .32, 0, L.depth / 2 + .01); g.add(dot); }
    const base = new THREE.Color(COLOURS[i]);
    const set = (op = 1, dim = 1, lit = 1) => {
      g.visible = op > .01; body.material.opacity = op; body.material.color.copy(dark).lerp(base, dim); body.castShadow = op > .5;
      for (const { m } of letters) { m.visible = op * lit > .01; m.material.opacity = op * lit * (.25 + .75 * dim); m.material.emissiveIntensity = .35 * dim; }
      if (dot) { dot.visible = op * lit > .01; dot.material.opacity = op * lit * dim * .8; }
    };
    return { g, body, letters, dot, base, set, w: L.widths[i], i };
  }
  // a number in 3D digits
  function number(value, material = ink(.45)) {
    const g = new THREE.Group(), s = String(value), w = L.advance['0'];
    [...s].forEach((d, j) => { const m = new THREE.Mesh(glyph(d), material); m.position.set((j - s.length / 2) * w, -cap / 2, 0); g.add(m); });
    return { g, m: material, set: op => { g.visible = op > .01; material.opacity = op; } };
  }
  // flat text drawn on a canvas; .write() changes it
  function label(text, { size = .4, color = '#f5f5f7', weight = 600, align = 'center', face = false, bg = null, width = 0 } = {}) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })); let last = null;
    m.write = raw => {
      const text = tr(raw);
      if (text === last) return m; last = text; const px = 72, font = `${weight} ${px}px "Inter Variable", Inter, "Noto Sans Devanagari Variable", system-ui, sans-serif`; c.font = font;
      let lines = String(text).split('\n');
      if (width) { const max = width / size * px; lines = lines.flatMap(l => { const out = ['']; for (const w of l.split(' ')) { const t = out.at(-1) ? out.at(-1) + ' ' + w : w; if (c.measureText(t).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = t; } return out; }); }
      const pad = bg ? px * .55 : px * .12, lh = px * 1.28, w = Math.ceil(Math.max(...lines.map(l => c.measureText(l).width)) + pad * 2), h = Math.ceil(lines.length * lh + pad * 1.1);
      cv.width = w; cv.height = h; if (bg) { c.fillStyle = bg; c.beginPath(); c.roundRect(0, 0, w, h, px * .4); c.fill(); }
      c.font = font; c.fillStyle = color; c.textBaseline = 'middle'; c.textAlign = align; const x = align === 'left' ? pad : align === 'right' ? w - pad : w / 2;
      lines.forEach((l, i) => c.fillText(l, x, h / 2 + (i - (lines.length - 1) / 2) * lh));
      tex.dispose(); tex.needsUpdate = true; const s = size / px; m.w = w * s; m.h = h * s; m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(m.w, m.h);
      if (align === 'left') m.geometry.translate(m.w / 2, 0, 0); if (align === 'right') m.geometry.translate(-m.w / 2, 0, 0); return m;
    };
    m.set = op => { m.visible = op > .01; m.material.opacity = op; }; m.renderOrder = 5; if (face) faces.push(m); return m.write(text);
  }
  // a plain block with flat text, for words that have no 3D letters
  function chip(text, colour, { size = .5, height = 1, minW = 0 } = {}) {
    const g = new THREE.Group(), l = label(text, { size }), w = Math.max(minW, l.w + .35), body = new THREE.Mesh(new RoundedBoxGeometry(w, height, .4, 4, .08), glass(colour)), base = new THREE.Color(colour);
    body.castShadow = body.receiveShadow = true; l.position.z = .215; g.add(body, l);
    return { g, w, body, label: l, set: (op = 1, dim = 1) => { g.visible = op > .01; body.material.opacity = op; body.castShadow = op > .5; body.material.color.copy(dark).lerp(base, dim); l.set(op * (.25 + .75 * dim)); } };
  }
  // the sentence as one bar of normal text (one bar per line)
  function bar(lines, colour = '#30333b') {
    const g = new THREE.Group(), mat = glass(colour), im = ink(), chars = [];
    const wide = lines.map(s => [...s].reduce((a, c) => a + L.advance[c], 0) + 2 * L.pad);
    lines.forEach((s, r) => { const y = ((lines.length - 1) / 2 - r) * 1.5, b = new THREE.Mesh(new RoundedBoxGeometry(wide[r], L.height, L.depth, 5, .1), mat); b.position.y = y; b.castShadow = b.receiveShadow = true; g.add(b);
      let x = -wide[r] / 2 + L.pad; for (const c of s) { if (c !== ' ') { const m = new THREE.Mesh(glyph(c), im); m.position.set(x, y - cap / 2, L.depth / 2); g.add(m); chars.push(m); } x += L.advance[c]; } });
    return { g, w: Math.max(...wide), h: lines.length * 1.5 - .2, set: (op, typed = 1) => { g.visible = op > .01; mat.opacity = im.opacity = op; chars.forEach((m, i) => m.visible = i < typed * chars.length); } };
  }
  // The people are drawn like hand-painted animation: two soft tones and a thin ink line.
  const tones = new THREE.DataTexture(new Uint8Array(range(64).map(i => { const t = clamp((i / 63 - .52) / .10); return 255 * (.16 + .84 * t * t * (3 - 2 * t)); })), 64, 1, THREE.RedFormat); tones.minFilter = tones.magFilter = THREE.LinearFilter; tones.needsUpdate = true;
  const line = new THREE.MeshBasicMaterial({ color: '#1d1210', side: THREE.BackSide }), painted = new Map();
  line.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = position + normal * .0046;'); };
  const paint = m => { if (!painted.has(m)) { const flat = /^(eye|glint|lash)/.test(m.name), q = flat ? new THREE.MeshBasicMaterial({ color: m.color, vertexColors: m.vertexColors, side: THREE.DoubleSide }) : new THREE.MeshToonMaterial({ color: m.color, vertexColors: m.vertexColors, gradientMap: tones, side: m.side });
    if (!flat) q.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.40, .37, .42);'); }; painted.set(m, q); } return painted.get(m); };
  const draw = g => { const all = []; g.traverse(o => { if (o.isMesh) all.push(o); }); for (const o of all) { const ink = !/^(eye|glint|lid|lash|brow|glasses|haircap|button|shirt|chest|paper|tab)/.test(o.name); o.material = paint(o.material); o.receiveShadow = false; if (ink) { const l = new THREE.Mesh(o.geometry, line); l.castShadow = l.receiveShadow = false; o.add(l); } } return g; };
  // the intern or the supervisor; pose keys: x y z s(cale) l(ook) n(od) a(rm)
  function person(which = 'intern') {
    const sfx = which === 'intern' ? '' : '_s', g = draw(shadow(get(which).clone(true))), f = n => g.getObjectByName(n + sfx), head = f('head'), arm = f('armFree'), lids = [f('lidL'), f('lidR')], off = sfx ? 1.7 : 0;
    return { g, set(V, p, t, calm) {
      const v = k => V[p + k] ?? 0, move = calm ? 0 : 1, s = V[p + 's'] ?? 1; g.visible = s > .02; g.position.set(v('x'), v('y'), v('z')); g.scale.setScalar(Math.max(.001, s)); g.rotation.y = v('l') * .45; t += off;
      head.rotation.set(v('n') + .06 + Math.sin(t * .9) * .02 * move, v('l') * .6 + Math.sin(t * .6) * .05 * move, Math.sin(t * .75) * .025 * move);
      arm.rotation.set(-v('a') * .3, 0, -v('a') * (2.3 + Math.sin(t * 9) * .18 * move)); const b = move ? Math.max(0, 1 - Math.abs(t % 4.1 - .1) / .1) : 0; lids.forEach(e => { e.visible = b > 0; e.rotation.x = b * 1.42; e.scale.setScalar(1.03); });
    } };
  }
  // many small rounded boxes, coloured one by one: warm for positive, cool for negative
  const warm = new THREE.Color('#ff7a3c'), cool = new THREE.Color('#2f8cff'), none = new THREE.Color('#23262e'), tmp = new THREE.Color();
  const heat = v => tmp.copy(none).lerp(v > 0 ? warm : cool, clamp(Math.abs(v)) ** .7);
  function cells(n, size = [.34, .34, .34], geometry = new RoundedBoxGeometry(...size, 2, Math.min(...size) * .16), material = new THREE.MeshStandardMaterial({ roughness: .4 })) {
    const m = new THREE.InstancedMesh(geometry, material, n), o = new THREE.Object3D(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, none);
    m.put = (i, x, y, z, s = 1, sy = s, sz = s, rx = 0, ry = 0, rz = 0) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.scale.set(Math.max(s, 1e-4), Math.max(sy, 1e-4), Math.max(sz, 1e-4)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); };
    m.tint = (i, c) => m.setColorAt(i, c); m.done = () => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }; return m;
  }
  // the machine: 28 storeys with light strips
  const FLOORS = 28, PITCH = .36, on = new THREE.Color('#4db4ff'), offc = new THREE.Color('#10151d');
  function tower() {
    const g = new THREE.Group(), base = shadow(get('tower_base').clone()); base.position.y = .25; g.add(base);
    const plates = cells(FLOORS, null, geo('floor_plate'), get('floor_plate').material.clone()), strips = cells(FLOORS, null, geo('floor_strip'), new THREE.MeshBasicMaterial({ toneMapped: false })); strips.castShadow = false; g.add(plates, strips);
    const y = i => .72 + i * PITCH, w = new THREE.Color('#fff'); range(FLOORS).forEach(i => { plates.put(i, 0, y(i), 0); plates.tint(i, w); strips.put(i, 0, y(i), 0); }); plates.done();
    return { g, y, top: y(FLOORS - 1) + .1, light(f) { for (let i = 0; i < FLOORS; i++) strips.tint(i, tmp.copy(offc).lerp(on, clamp(f(i)))); strips.done(); } };
  }
  // a glowing tube along a curve; .grow(0..1) draws it on
  function tube(points, radius, colour, segments = 40) {
    const geom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), segments, radius, 8), n = geom.index.count, m = new THREE.Mesh(geom, new THREE.MeshBasicMaterial({ color: colour, transparent: true, toneMapped: false }));
    m.grow = (v, op = 1) => { m.visible = v > .01 && op > .01; m.material.opacity = op; geom.setDrawRange(0, Math.floor(n / 48 * clamp(v)) * 48); }; return m;
  }
  // a sheet of paper with text on it
  function sheet(text, { w = 2.6, h = 1.7, size = .24, paper = '#f1eee6', color = '#1d1d1f', head = '' } = {}) {
    const g = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: paper, roughness: .8, transparent: true }), b = new THREE.Mesh(new RoundedBoxGeometry(w, h, .06, 2, .025), mat); b.castShadow = b.receiveShadow = true; g.add(b);
    const l = label(text, { size, color, weight: 500, align: 'left', width: w - .4 }); l.position.set(-w / 2 + .18, head ? -.14 : 0, .04); g.add(l); let t = null; if (head) { t = label(head, { size: size * .95, color: '#5a5a60', align: 'left' }); t.position.set(-w / 2 + .18, h / 2 - .24, .04); g.add(t); }
    return { g, mat, body: b, w, h, set: op => { g.visible = op > .01; mat.opacity = op; l.set(op); t?.set(op); } };
  }
  const prop = name => shadow(get(name).clone(true));
  return { kit, get, geo, L, T, N, cap, glyph, glass, ink, token, number, label, chip, bar, person, heat, cells, tower, tube, sheet, prop, shadow, white, dark, FLOORS };
}
