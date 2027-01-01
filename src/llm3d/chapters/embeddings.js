import { EMBED, WORDS } from '../data.js';
import { THREE, range, clamp, lerp } from '../lib.js';
const HUES = { learning: '#ffb454', questions: '#62b0ff', animals: '#ff7d6b', cities: '#5fd39a', numbers: '#c3a6ff', colours: '#ff8fc7' };
export default {
  id: 'embeddings', name: 'Embeddings', part: 'Step 3 of 8',
  beats: [
    { title: 'A card for every token', text: 'A number like 4048 says nothing about meaning. So the intern uses it to find a drawer, and pulls out the card kept inside.',
      deep: '<p>The cabinet is a table with one row for each of the 128,256 tokens. An ID picks its row. The table was filled in during training and doesn’t change while you chat.</p>' },
    { title: 'Each card is a list of values', text: 'The card holds thousands of small values, learned from everything the intern has read. Orange is above zero and blue is below. Every token gets its own pattern.',
      deep: '<p>This list is called an embedding. In this model it has 3,072 values for each token. You’re looking at the first 16, taken from the model. No single value has a neat meaning. The pattern as a whole does.</p>' },
    { title: 'Similar words sit close together', text: 'If you treat the values as directions on a map, words used in similar ways end up near each other. Nobody drew this map. It came out of reading.',
      deep: '<p>These positions come from the model’s own values, squeezed from 3,072 directions to 3, so a lot is lost. They are also nudged apart to keep the labels readable. Measured in full, the closest entries to “&nbsp;learn” are its other forms, such as “&nbsp;learns” and “&nbsp;learning”. The Spanish “&nbsp;aprender” is close behind.</p>' },
    { title: 'Order counts too', text: '“Dog bites man” and “man bites dog” use the same cards. So the model also keeps track of each token’s place in the line, shown here as numbered rings.',
      deep: '<p>The ring is a simplified picture. Llama models don’t add a position to the card. They rotate the values by an amount that depends on position, inside the next step. The method is called RoPE.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), R = 16, toks = range(8).map(i => { const b = K.token(i); g.add(b.g); return b; }), cell = K.cells(8 * R, [.34, .34, .34]); g.add(cell);
    range(8 * R).forEach(k => cell.tint(k, K.heat(EMBED[k >> 4][k % R] / 1.7)));
    // the cabinet
    const cab = new THREE.Group(), layouts = { wide: [13, 8], tall: [6, 11] }, most = 104, front = K.cells(most, null, K.geo('drawer'), K.get('drawer').material.clone()), pull = K.cells(most, null, K.geo('drawer_pull'), K.get('drawer_pull').material.clone()), tint = new THREE.Color();
    const shell = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#4a2f1c', roughness: .6 })); shell.castShadow = shell.receiveShadow = true; cab.add(shell, front, pull);
    const open = new THREE.Group(), of = K.shadow(new THREE.Mesh(K.geo('drawer'), K.get('drawer').material)), op_ = new THREE.Mesh(K.geo('drawer_pull'), K.get('drawer_pull').material), tray = K.shadow(new THREE.Mesh(new THREE.BoxGeometry(.84, .06, 1.3), shell.material)); op_.position.copy(K.get('drawer_pull').position); tray.position.set(0, -.18, -.65); open.add(of, op_, tray); cab.add(open);
    const card = K.sheet('', { w: .8, h: 2.1 }), cl = K.label('4048', { size: .26, color: '#1d1d1f' }), cc = K.cells(R, [.09, .13, .05]); cc.castShadow = false; range(R).forEach(j => { cc.put(j, -.24 + (j % 4) * .16, .45 - (j >> 2) * .34, .06, 1); cc.tint(j, K.heat(EMBED[3][j] / 1.7)); }); cc.done(); cl.position.set(0, .82, .05); card.g.add(cl, cc); cab.add(card.g);
    const id = K.number(4048); g.add(cab, id.g); const intern = K.person(); g.add(intern.g); let tall = false, C = layouts.wide;
    function cabinet() { C = tall ? layouts.tall : layouts.wide; const [c, r] = C, sel = [Math.floor(c / 2) + (tall ? 0 : 1), Math.floor(r / 2)]; let k = 0; const at = (i, j) => [(i - (c - 1) / 2) * 1.0, .5 + j * .54];
      for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const [x, y] = at(i, j), hide = i === sel[0] && j === sel[1]; front.put(k, x, y, 0, hide ? 0 : 1); front.tint(k, tint.set('#fff').multiplyScalar(.82 + .18 * ((i * 7 + j * 3) % 5) / 4)); const q = K.get('drawer_pull').position; pull.put(k, x + q.x, y + q.y, q.z, hide ? 0 : 1); k++; }
      for (; k < most; k++) { front.put(k, 0, 0, 0, 0); pull.put(k, 0, 0, 0, 0); } front.done(); pull.done(); shell.scale.set(c + .3, r * .54 + .35, 1.5); shell.position.set(0, (r * .54 + .35) / 2 + .1, -.78); return at(...sel); }
    let spot = cabinet();
    // the word map
    const few = {}, chosen = WORDS.filter(([, q]) => (few[q] = (few[q] || 0) + 1) <= 5), spread = chosen.map(([w, q, a]) => ({ w, q, a: a.map((z, i) => Math.sign(z) * Math.abs(z) ** .6 * [2.9, 2.6, 1.3][i]) }));
    for (let n = 0; n < 400; n++) for (const p of spread) for (const o of spread) if (p !== o) { const dx = p.a[0] - o.a[0], dy = p.a[1] - o.a[1], wx = .1 + (p.w.length + o.w.length) * .1, wy = .62; if (Math.abs(dx) < wx && Math.abs(dy) < wy) { const k = Math.min(wx - Math.abs(dx), wy - Math.abs(dy)) * .1; if (wx - Math.abs(dx) < wy - Math.abs(dy)) p.a[0] += (Math.sign(dx) || 1) * k; else p.a[1] += (Math.sign(dy) || (p.w > o.w ? 1 : -1)) * k; } }
    const map = new THREE.Group(); g.add(map); const pts = spread.map(({ w, q, a }) => point(w, q, a)); function point(w, grp, a) { const l = K.label(w, { size: .34, color: HUES[grp], face: true, weight: w === 'learn' ? 700 : 500 }), d = new THREE.Mesh(new THREE.SphereGeometry(w === 'learn' ? .11 : .07, 16, 12), new THREE.MeshBasicMaterial({ color: HUES[grp], transparent: true, toneMapped: false })); d.position.set(...a); l.position.copy(d.position).add(new THREE.Vector3(0, .24, 0)); map.add(d, l); return { d, l }; }
    const rings = range(8).map(i => { const r = new THREE.Group(), m = new THREE.Mesh(new THREE.TorusGeometry(.42, .045, 12, 48), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb000', emissiveIntensity: .5, roughness: .35, transparent: true })), l = K.label(String(i + 1), { size: .42, color: '#ffe08a', face: true }); r.add(m, l); g.add(r); return { r, m, l }; });
    return { root: g,
      pose(b, view) {
        const was = tall; tall = view.aspect < 1.7; if (tall !== was || C !== (tall ? layouts.tall : layouts.wide)) spot = cabinet(); const B = Math.max(b, 0), p = {}, cols = B === 1 || B === 3, s = tall ? .56 : .6;
        range(8).forEach(i => { const only = B === 0 && i === 3; p['op' + i] = only || cols ? 1 : 0;
          if (cols) { p['x' + i] = tall ? -2.75 : (i - 3.5) * 1.68; p['y' + i] = tall ? .5 + (7 - i) * .92 : .62; p['z' + i] = 0; } else { p['x' + i] = tall ? .5 : -5.1; p['y' + i] = tall ? .85 : 1.1; p['z' + i] = tall ? 2 : 3.2; }
          p['s' + i] = cols ? s : .95; p['up' + i] = cols ? 1 : 0; p['r' + i] = B === 3 ? 1 : 0; });
        const start = b < 0; Object.assign(p, { cab: B === 0 ? 1 : 0, open: B === 0 && !start ? 1 : 0, card: B === 0 && !start ? 1 : 0, idop: 0, idx: spot[0], idy: spot[1], idz: .5, map: B === 2 ? 1 : 0, ix: B === 0 ? tall ? -1.9 : -6.9 : tall ? -20 : -8.1, iy: 0, iz: B === 0 ? tall ? 2 : 2.6 : 0, is: B === 2 || (tall && B) ? 0 : tall ? 1 : 1.35, il: .6, in: -.05, ia: 0 });
        const cam = tall ? [[0, 3, 7.2, 7.9], [0, 4, 8, 8.2], [0, 3.3, 7, 7.9], [0, 4, 8, 8.2]][B] : [[-.9, 2.5, 15.4, 5.8], [-.8, 3.6, 16.2, 7.9], [0, 3.3, 9, 6.6], [-.8, 3.6, 16.2, 7.9]][B];
        return Object.assign(p, { camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: [.1, -.12, 0, .12][B], pit: [.1, .12, .1, .16][B] });
      },
      time(b, name, i) { if (b === 0) { if (name === 'open') return [2.1, .8]; if (name === 'card') return [2.8, 1, 'back']; } if (b === 1 && name === 'up') return [.6 + i * .12, 1]; if (b === 3 && name === 'r') return [.5 + i * .12, .8]; if (b === 2 && name === 'map') return [.5, 1.2]; },
      extra(b, to, p) { if (b === 0) { to('idop', [1, .3, .4], [1, 1.9, .1], [0, 2.1, .3]); to('idx', [p.x3, 0, .01], [p.idx, 1.1, .9]); to('idy', [p.y3 + 1.1, 0, .01], [p.idy, 1.1, .9]); to('idz', [3.2, 0, .01], [.5, 1.1, .9]); } if (b === 2) to('yaw', [-.2, 0, .01], [.2, .2, 14, 'soft']); },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); toks.forEach((b, i) => { b.set(V['op' + i]); b.g.position.set(V['x' + i], V['y' + i], V['z' + i]); b.g.scale.setScalar(V['s' + i]); });
        let any = 0; range(8).forEach(i => { const u = V['up' + i]; any += u; range(R).forEach(j => { const v = clamp(u * 1.9 - j * .055), x = tall ? V['x' + i] + 1.15 + j * .31 : V['x' + i], y = tall ? V['y' + i] : 1.35 + j * .385; cell.put(i * R + j, x, y, 0, v * (tall ? .8 : 1)); }); }); cell.visible = any > .01; cell.done();
        cab.visible = V.cab > .01; cab.position.y = (V.cab - 1) * 7; open.position.set(spot[0], spot[1], V.open * 1.05); card.set(V.card > .02 ? 1 : 0); cl.visible = cc.visible = card.g.visible; card.g.position.set(spot[0], spot[1] + V.card * 1.6 - .9, .5);
        id.set(V.idop); id.g.position.set(V.idx, V.idy, V.idz); id.g.scale.setScalar(.6);
        map.visible = V.map > .01; map.position.y = 3.3; map.scale.setScalar(tall ? .85 : 1); pts.forEach(({ d, l }) => { d.material.opacity = V.map; l.set(V.map); });
        rings.forEach(({ r, m, l }, i) => { const v = V['r' + i]; r.visible = v > .01; m.material.opacity = v; l.set(v); if (tall) { r.position.set(V['x' + i] + 6.25, V['y' + i], .1); m.rotation.x = 0; m.scale.setScalar(.72); l.position.set(0, 0, .1); } else { r.position.set(V['x' + i], lerp(1.5, 7.55, v), 0); m.rotation.x = Math.PI / 2; m.scale.setScalar(1); l.position.set(0, .48, 0); } });
      } };
  },
};
