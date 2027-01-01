import { THREE, range, clamp, rnd } from '../lib.js';
export const OPTIONS = [['new line', '#3f7fd6'], ['and', '#c9711a'], ['full stop', '#2a9a63'], ['comma', '#a24fc4'], ['all others', '#4b5563']];
const P = [.2905, .1481, .1366, .1109]; P.push(1 - P.reduce((a, b) => a + b));
export default {
  id: 'probabilities', name: 'Probabilities', part: 'Step 6 of 8',
  beats: [
    { title: 'A score for every token', text: 'At the top of the machine, the notes for the last word turn into a score for each of the 128,256 fragments. Almost all of them stay close to zero.',
      deep: '<p>Each bar is one possible next token. There’s only room for a couple of thousand here, so the small bars are illustrative and the four tall ones are real. The last token’s values are compared with every entry in the list to get these scores.</p>' },
    { title: 'The front-runners', text: 'After “I want to learn how LLM works”, starting a new line is the favourite. The word “and” comes next. The intern doesn’t know the answer. They have a feeling for what usually follows.',
      deep: '<p>A function called softmax turns raw scores into probabilities that add up to 100%. The gap matters more than the order: 29% for the favourite means the model picks something else about seven times in ten.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), n = 56 * 36, f = K.cells(n, null, new THREE.BoxGeometry(.15, 1, .15).translate(0, .5, 0)); g.add(f); let tall = false;
    const hot = range(4).map(i => { const c = new THREE.Color(OPTIONS[i][1]), m = new THREE.Mesh(new THREE.BoxGeometry(.3, 1, .3).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35, roughness: .35 })), l = K.label(OPTIONS[i][0], { size: .42, face: true }); m.castShadow = true; g.add(m, l); return { m, l }; });
    const grey = new THREE.Color('#3b4350'), blue = new THREE.Color('#5f7ea8'), c = new THREE.Color(); range(n).forEach(i => f.tint(i, c.copy(grey).lerp(blue, rnd(i) ** 2)));
    const bars = P.map((p, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1, .8).translate(0, .5, 0), K.glass(OPTIONS[i][1])), a = K.label(OPTIONS[i][0], { size: .33 }), b = K.label('0%', { size: .56 }); m.castShadow = true; g.add(m, a, b); return { m, a, b }; }), intern = K.person(); g.add(intern.g);
    return { root: g,
      pose(b, view) { tall = view.aspect < 1.7; const B = Math.max(b, 0), cam = B ? tall ? [0, 2.1, 8.2, 6.6] : [-1, 2.2, 12.6, 5.6] : tall ? [0, 1.6, 9.8, 8] : [0, 1.5, 12.4, 6.8];
        return { field: b === 0 ? 1 : 0, big: B, ix: -5.6, iy: 0, iz: .3, is: B && !tall ? 1.35 : 0, il: .55, in: -.05, ia: 0, camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: B ? -.1 : .38, pit: B ? .1 : .48 }; },
      time(b, name) { if (name === 'field') return b === 0 ? [.4, 2.6, 'soft'] : [0, .6]; if (name === 'big' && b === 1) return [.5, 1.6]; },
      draw(V, t, { calm }) {
        const [c, r, s] = tall ? [36, 56, .2] : [56, 36, .22], spots = tall ? [[9, 44], [25, 33], [12, 18], [27, 9]] : [[12, 27], [34, 23], [21, 10], [45, 12]]; f.visible = V.field > .01;
        if (f.visible) { range(n).forEach(i => { const x = i % c, z = Math.floor(i / c), d = Math.hypot(x - c / 2, z - r / 2) / c, h = (.03 + rnd(i + 5) ** 6 * .28) * clamp(V.field * 2 - d) * (calm ? 1 : 1 + .25 * Math.sin(t * 2 + rnd(i) * 9)); const near = spots.some(([a, b]) => Math.abs(a - x) < 1 && Math.abs(b - z) < 1); f.put(i, (x - c / 2) * s, 0, (z - r / 2) * s, near ? 0 : 1, h, 1); }); f.done(); }
        hot.forEach(({ m, l }, i) => { const [x, z] = spots[i], h = P[i] * 11 * clamp(V.field * 1.8 - .5 - i * .1); m.visible = f.visible; m.position.set((x - c / 2) * s, 0, (z - r / 2) * s); m.scale.y = Math.max(h, .01); l.set(V.field > .95 ? 1 : clamp(V.field * 5 - 4)); l.position.set(m.position.x, h + .5, m.position.z); });
        bars.forEach(({ m, a, b }, i) => { const v = clamp(V.big * 1.6 - i * .15), h = P[i] * 11 * v; m.visible = v > .01; m.position.set((i - 2) * 1.52, .5, 0); m.scale.y = Math.max(h, .01); a.set(v); a.position.set((i - 2) * 1.52, .22, .45); b.write(Math.round(P[i] * 100 * v) + '%'); b.set(v); b.position.set((i - 2) * 1.52, h + .88, 0); }); intern.set(V, 'i', t, calm);
      } };
  },
};
