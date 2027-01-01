import { ATTENTION, HEADS } from '../data.js';
import { tr } from '../lang.js';
import { THREE, range, clamp, COLOURS } from '../lib.js';
const pct = v => Math.round(v * 100) + '%';
export default {
  id: 'attention', name: 'Attention', part: 'Step 4 of 8',
  beats: [
    { title: '“works” looks back', sel: 7, text: 'Before writing the next word, the intern glances back over the page and decides which words matter. For “works”, the strongest link is to the thing that works: the “LM” of LLM.',
      deep: '<p>Each token sends out a query and offers a key. When a query and a key match well, the link is strong, and more of that token’s information flows across. Thicker beams mean stronger links.</p>' },
    { title: 'Every token does this', sel: 6, choose: true, text: 'Pick any word to see where it looks. The first word can only look at itself, because nothing comes before it.',
      deep: '<p>These percentages are averages over all 28 floors and 24 parallel looks per floor. They leave out the hidden start marker, which takes most of the raw attention. Attention shows where information flows. It isn’t a full explanation of the model’s choice.</p>' },
    { title: 'No looking ahead', sel: 3, text: 'When “learn” was processed, it could see only the words up to that point. Later words are blocked. The intern writes from left to right, so they never get to peek.',
      deep: '<p>This is called causal masking, and it’s what makes a GPT-style model a decoder. Some older models, such as BERT, read in both directions. They are good at understanding text but aren’t built to write it.</p>' },
    { title: 'Many looks at once', sel: 7, text: 'The intern doesn’t look back just once. On each floor, 24 looks happen side by side, and each one has learned to notice something different.',
      deep: '<p>Each row is one attention head on floor 9, and each bar shows how much “works” takes from that word. The two tallest bars are heads that put about 95% on “LM”. Others spread out or look at nearby words. Nobody assigned these roles.</p>' },
  ],
  build(K, S) {
    const g = new THREE.Group(), { L, N } = K, toks = range(N).map(i => { const b = K.token(i); g.add(b.g); return b; }), pc = range(N).map(() => { const l = K.label('0%', { size: .42 }); g.add(l); return l; }), st = {};
    const place = tall => range(N).map(i => { if (tall) return { x: -1.1, y: .55 + (7 - i) * 1.02, s: .7 }; const W = L.widths.slice(0, N).reduce((a, w) => a + w, 0) + .3 * 7; let x = -W / 2; for (let k = 0; k < i; k++) x += L.widths[k] + .3; return { x: x + L.widths[i] / 2, y: 1.55, s: 1 }; });
    const arcs = { false: [], true: [] }, holders = {}; for (const tall of [false, true]) { const P = place(tall), h = holders[tall] = new THREE.Group(); g.add(h);
      for (let a = 1; a < N; a++) for (let f = 0; f < a; f++) { const A = P[a], F = P[f], w = ATTENTION[a][f], d = tall ? Math.abs(A.y - F.y) : Math.abs(A.x - F.x), n = 14, pts = range(n + 1).map(q => { const u = q / n, up = Math.sin(u * Math.PI) ** .8; if (tall) { const x0 = A.x + L.widths[a] * .35 + .1, x1 = F.x + L.widths[f] * .35 + .1; return [x0 + (x1 - x0) * u + up * (.4 + d * .33), A.y + (F.y - A.y) * u, .1]; } return [A.x + (F.x - A.x) * u, A.y + L.height / 2 + .05 + up * (.5 + d * .27), 0]; });
        const m = K.tube(pts, .018 + w * .42, new THREE.Color(COLOURS[f]).lerp(K.white, .25)); h.add(m); arcs[tall].push({ m, a, f }); } }
    const wall = new THREE.Group(), pane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, side: THREE.DoubleSide, depthWrite: false })), wl = K.label('Not visible from here', { size: .36, color: '#ff9c90' }); wall.add(pane, wl); g.add(wall);
    // heads: 24 rows of 8 bars
    const hb = K.cells(24 * N, null, new THREE.BoxGeometry(.7, 1, .2).translate(0, .5, 0)), hl = range(N).map(i => { const l = K.label(K.T[i].trim(), { size: .36, face: true, color: '#' + new THREE.Color(COLOURS[i]).lerp(K.white, .45).getHexString() }); g.add(l); return l; }), hn = K.label('Head 19: 96% on “LM”', { size: .36, bg: '#2c2c2e', face: true }); g.add(hb, hn); range(24 * N).forEach(k => hb.tint(k, new THREE.Color(COLOURS[k % N]).lerp(K.white, .08)));
    const intern = K.person(); g.add(intern.g); let tall = false, sel = 7;
    const inst = { root: g, picks: toks.map(b => b.body), pickable: b => b === 1, choose: i => S.setSel(i), sel: b => b === 1 ? st.sel ?? 6 : [7, 6, 3, 7][Math.max(0, b)],
      ctl(b) { if (b !== 1) return null; const d = document.createElement('div'); d.className = 'chips'; d.setAttribute('role', 'group'); d.setAttribute('aria-label', tr('Choose a token')); range(N).forEach(i => { const q = document.createElement('button'); q.textContent = K.T[i].trim(); q.setAttribute('aria-pressed', i === inst.sel(1)); q.onclick = () => S.setSel(i); d.append(q); }); return d; },
      setSel(i) { st.sel = i; },
      pose(b, view) {
        tall = view.aspect < 1.7; const B = Math.max(b, 0), p = {}, P = place(tall), heads = B === 3; sel = inst.sel(B);
        range(N).forEach(i => { p['x' + i] = P[i].x; p['y' + i] = P[i].y; p['s' + i] = P[i].s; p['op' + i] = heads ? 0 : 1; p['dim' + i] = i <= sel ? 1 : .12; p['pc' + i] = !heads && i <= sel && b >= 0 ? 1 : 0; p['a' + i] = !heads && i === sel && b >= 0 ? 1 : 0; });
        const wx = tall ? P[3].y - .51 : P[3].x + L.widths[3] / 2 + .15; Object.assign(p, { wall: B === 2 ? 1 : 0, wx, heads: heads ? 1 : 0, ix: tall ? 9 : -9.1, iy: 0, iz: 0, is: tall || heads ? 0 : 1.2, il: .6, in: 0, ia: 0 });
        const cam = heads ? tall ? [.3, 1.1, 12.4, 9.8] : [0, 1.3, 13, 6.6] : tall ? [.1, 4.1, 7.9, 8.8] : [-.9, 3.2, 18.6, 6.7];
        return Object.assign(p, { camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: heads ? .42 : [0, .06, -.06][B], pit: heads ? .5 : .1 });
      },
      time(b, name, i) { if (name === 'a') return b === 0 ? [.7, 1.8] : [.1, 1]; if (name === 'pc') return b === 0 ? [1.2 + (7 - i) * .13, .5] : [.4, .5]; if (b === 3 && name === 'heads') return [.6, 1.6]; if (b === 2 && name === 'wall') return [.7, .8]; },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); toks.forEach((b, i) => { b.set(V['op' + i], V['dim' + i]); b.g.position.set(V['x' + i], V['y' + i], 0); b.g.scale.setScalar(V['s' + i]); const l = pc[i]; l.write(pct(ATTENTION[sel][i])); l.set(i <= sel ? V['pc' + i] : 0); if (tall) l.position.set(-3.1, V['y' + i], .2); else l.position.set(V['x' + i], .42, .3); });
        for (const q of [false, true]) { holders[q].visible = q === tall; if (q === tall) for (const { m, a } of arcs[q]) m.grow(V['a' + a], .92); }
        wall.visible = V.wall > .01; pane.material.opacity = .16 * V.wall; wl.set(V.wall); if (tall) { pane.scale.set(6.2, 4.05, 1); pane.position.set(.75, V.wx - 2.03, .5); wl.position.set(1.65, V.wx - 1.6, .6); } else { const w = V.x7 - V.wx + L.widths[7] / 2 + .2; pane.scale.set(w, 2.6, 1); pane.position.set(V.wx + w / 2, 1.9, .5); wl.position.set(V.wx + w / 2, 2.75, .6); }
        hb.visible = V.heads > .01; hl.forEach((l, i) => { l.set(V.heads); l.position.set((i - 3.5) * 1.05, .05, 4.45); }); hn.set(clamp(V.heads * 3 - 2)); hn.position.set(2.5 * 1.05, HEADS[18][6] * 2.8 + .45, -18 * .33 + 3.6);
        if (hb.visible) { HEADS.forEach((h, r) => h.forEach((v, c) => hb.put(r * N + c, (c - 3.5) * 1.05, 0, 3.6 - r * .33, 1, (.03 + v * 2.8) * clamp(V.heads * 2 - r / 24), 1))); hb.done(); }
      } };
    return inst;
  },
};
