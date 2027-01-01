import { IDS } from '../data.js';
import { lang } from '../lang.js';
import { THREE, lerp, clamp } from '../lib.js';
const merge = rows => `<ol class="merge">${rows.map(r => `<li>${r.split('|').map(p => p.startsWith('*') ? `<span class="new">${p.slice(1)}</span>` : `<span>${p}</span>`).join('')}</li>`).join('')}</ol>`;
export default {
  id: 'tokens', name: 'Tokens', part: 'Step 2 of 8',
  beats: [
    { title: 'A sentence goes in', text: 'You read this as one thought. The intern can’t. Before they can work with it, the text has to be cut into fragments they already know.',
      deep: '<p>To a computer, text starts out as bytes. This sentence is 29 characters long and takes 29 bytes. Feeding in single bytes would work, but it would make every input several times longer.</p>' },
    { title: 'It becomes eight tokens', text: 'Each fragment is called a token. Common words stay whole. Look closely and you’ll see a small dot: the space before a word is part of its token.',
      deep: '<p>Tokenizers start with 256 byte values and keep merging pairs that appear together often. This is byte-pair encoding. Here is how “&nbsp;learn” is put together, with · for the space:</p>' + merge(['·|l|e|a|r|n', '·|*le|a|r|n', '·|le|*ar|n', '*·le|ar|n', '·le|*arn', '*·learn']) },
    { title: '“LLM” splits in two', text: 'The intern has a fragment for “L” and one for “LM”, but none for “LLM”. It wasn’t common enough when the list was made, so it takes two tokens.',
      deep: merge(['·|L|L|M', '*·L|L|M', '·L|*LM']) + '<p>No entry joins these two, so merging stops. Other models have other lists. GPT-2 cuts the same letters as “&nbsp;LL” and “M”.</p>' },
    { title: 'Every token has a number', text: 'The intern’s list has 128,256 fragments, and each one has a fixed place in it. “\u00a0learn” is always number 4048, wherever it appears.',
      deep: '<p>An ID is only a position in the list. 4375 isn’t more than 40 in any useful sense. Capitals and spaces count, so “want” and “&nbsp;want” are different entries with different IDs.</p>' },
    { title: 'Only the numbers go on', text: 'From here the model never sees your letters. That’s why “how many r’s are in strawberry?” is a hard question for it: the word arrives as numbers, with no letters to count.',
      deep: '<p>The model also gets one hidden token before your text, number 128000, which marks the start. So nine numbers go in, and next each one is swapped for a long list of values.</p>' },
  ],
  build(K, S) {
    const { L, T, N } = K, tk = T.slice(0, N), g = new THREE.Group(), all = tk.map((_, i) => i);
    const bars = ['bar_all', 'bar_0', 'bar_1', 'bar_2'].map(k => { const m = new THREE.Mesh(K.geo(k), K.glass('#30333b')); m.castShadow = true; g.add(m); return m; });
    const blocks = tk.map((_, i) => { const b = K.token(i); b.num = K.number(IDS[i]); b.g.add(b.num.g); b.pale = b.base.clone().lerp(K.white, .62); b.hover = 0; g.add(b.g); return b; });
    let k = 0; blocks.forEach((b, i) => { for (const l of b.letters) l.k = 0; let q = 0; for (const c of tk[i]) { if (c !== ' ') b.letters[q++].k = k; k++; } }); const chars = k;
    // before the cut the letters sit at normal text spacing; each token owns a slot of that text
    const slots = rows => { const out = []; for (const ids of rows) { const adv = i => [...tk[i]].reduce((s, c) => s + L.advance[c], 0), w = ids.reduce((s, i) => s + adv(i), 0) + 2 * L.pad; let x = -w / 2;
      ids.forEach((i, j) => { const l = j ? 0 : L.pad, e = j === ids.length - 1 ? L.pad : 0, sw = adv(i) + l + e; out[i] = { c: x + sw / 2, w: sw, shift: l - sw / 2 - (L.pad - L.widths[i] / 2), row: w }; x += sw; }); } return out; };
    const SLOTS = { row: slots([all]), rows: slots(L.rows) };
    const cuts = tk.slice(1).map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(.035, L.height * 1.16, L.depth * 1.12), new THREE.MeshBasicMaterial({ color: '#bfe0ff', transparent: true })); g.add(m); return m; });
    const intern = K.person(); g.add(intern.g); let mode = 'row';
    return { root: g, picks: blocks.map(b => b.body), pickable: b => b > 0,
      tip: i => [tk[i].trim(), lang === 'mr' ? ` हे ${N} पैकी ${i + 1} क्रमांकाचे टोकन आहे, ID ${IDS[i]}.` + (tk[i][0] === ' ' ? ' त्यात आधीची मोकळी जागाही आहे.' : i ? ' त्यात मोकळी जागा नाही: ते आधीच्या टोकनला जोडून येते.' : '') : ` is token ${i + 1} of ${N}, ID ${IDS[i]}.` + (tk[i][0] === ' ' ? ' It includes the space before it.' : i ? ' It has no space: it continues the token before it.' : '')], anchor: i => { const v = blocks[i].g.position.clone(); v.y -= L.height / 2 + .1; return v; },
      pose(b, { aspect }) {
        mode = aspect > 2.1 ? 'row' : 'rows'; const p = {}, split = b >= 1, gap = split ? .3 : 0, rows = mode === 'row' ? [all] : L.rows, pitch = b === 3 && rows.length > 1 ? 2.1 : 1.62, lift = .42 + L.height / 2, wide = [];
        rows.forEach((ids, r) => { const w = ids.reduce((s, i) => s + L.widths[i], 0) + gap * (ids.length - 1); let x = -w / 2; wide.push(w); const y = lift + (rows.length - 1 - r) * pitch;
          ids.forEach((i, j) => { p['x' + i] = x + L.widths[i] / 2; p['y' + i] = y; p['cx' + i] = j ? x - gap / 2 : -99; p['cy' + i] = y; x += L.widths[i] + gap; }); p['by' + (rows.length > 1 ? r + 1 : 0)] = y; });
        if (!split) SLOTS[mode].forEach((s, i) => { p['x' + i] = s.c; if (p['cx' + i] > -90) p['cx' + i] = s.c - s.w / 2; });
        all.forEach(i => p['sx' + i] = split ? 1 : SLOTS[mode][i].w / L.widths[i]); p.tight = split ? 0 : 1;
        const W = split ? Math.max(...wide) : Math.max(...SLOTS[mode].map(s => s.row)), top = lift + (rows.length - 1) * pitch + L.height / 2 + (b === 3 ? .75 : 0);
        all.forEach(i => { const near = b !== 2 || i === 5 || i === 6; p['dim' + i] = near ? 1 : .13; p['op' + i] = split ? 1 : 0; p['let' + i] = b === 4 ? 0 : 1; p['nop' + i] = b >= 3 ? 1 : 0; p['ny' + i] = b === 3 ? L.height / 2 + .4 : b === 4 ? 0 : L.height / 2 - .2; p['nz' + i] = b === 4 ? L.depth / 2 : 0; p['cut' + i] = 0; });
        p.typed = b < 0 ? 0 : 1; p.bar = split ? 0 : 1;
        const onTop = mode !== 'row' && aspect < 1.25, s = onTop ? .8 : mode === 'row' ? 1.12 : 1.5, side = onTop ? 0 : s * 1.25;
        p.ix = onTop ? -.2 : -W / 2 - side * .62; p.iy = onTop ? top + .02 : 0; p.is = s; let cx = -side * .62, cy, w = W + side * 1.3 + 1.5, h;
        if (onTop) { h = top + 2.5 * s + .5; cy = (h - .2) / 2; w = W + .5; } else { h = Math.max(top, 2.5 * s) + .8; cy = (h - .6) / 2; }
        if (b === 2) { cx = (p.x5 + p.x6) / 2; w = mode === 'row' ? 7.2 : 5; h = 2.9; cy = p.y5; }
        return Object.assign(p, { camx: cx, camy: cy, camw: w, camh: h, yaw: [0, .1, -.2, .08, -.1][Math.max(0, b)], pit: b === 2 ? .12 : .17, il: b === 2 ? .75 : onTop ? 0 : .55, in: onTop ? .3 : .02, ia: 0 });
      },
      time(b, name, i, V) {
        const cutting = b === 1 && V.bar > .5; if (name === 'typed') return b === 0 ? [.5, 1.6, 'line'] : null;
        if (cutting) { if (/^(x|y|sx|cx|cy|tight)$/.test(name)) return [1.6, .9]; if (name === 'op' || name === 'bar') return [1.4, .25]; if (/^(cam|yaw|pit|i)/.test(name)) return [1.5, 1.3]; }
        if (b === 3 && /^n/.test(name)) return [.5 + i * .16, .7, name === 'ny' ? 'back' : 0];
        if (b === 4 && name === 'let') return [.3 + i * .05, .6]; if (b === 4 && /^n/.test(name)) return [.9 + i * .09, .8];
      },
      extra(b, to, p, V) {
        if (b === 1 && V.bar > .5) for (let i = 1; i < N; i++) to('cut' + i, [1, .25 + i * .13, .22], [0, 1.6, .4]);
        if (b === 2) for (const [i, s] of [[5, 1], [6, -1]]) { const x = p['x' + i], d = s * .15; to('x' + i, [x, 0, .5], [x + d, 1.1, .45], [x - d * .5, 1.75, .25], [x, 2, .5]); }
        if (b === 0) to('ia', [1, .3, .6], [0, 2.3, .7]); if (b === 3) to('ia', [.45, .3, .6], [0, 2.4, .7]);
      },
      draw(V, t, { calm, pick }) {
        bars.forEach((m, r) => { m.visible = (mode === 'row') === (r === 0) && V.bar > .01; m.material.opacity = V.bar; m.position.y = V['by' + r] ?? 0; const s = SLOTS[mode][mode === 'row' ? 0 : L.rows[Math.max(0, r - 1)][0]].row; m.scale.x = s / (r ? L.rows[r - 1] : all).reduce((a, i) => a + L.widths[i], 0); });
        blocks.forEach((b, i) => { b.hover += ((pick === i ? 1 : 0) - b.hover) * .2; const dim = V['dim' + i], op = V['op' + i], lit = V['let' + i], shift = SLOTS[mode][i].shift * V.tight;
          b.set(1, dim, 1); b.g.position.set(V['x' + i], V['y' + i] + (op > .5 && !calm ? Math.sin(t * 1.3 + i * .7) * .025 : 0), b.hover * .28);
          b.body.scale.x = V['sx' + i]; b.body.visible = op > .01; b.body.material.opacity = op; b.body.castShadow = op > .5;
          b.letters.forEach(({ m, k, x }) => { const c = clamp(V.typed * (chars + 6) - k, 0, 6) / 6, o = c * lit; m.position.x = x + shift; m.visible = o > .01; m.material.opacity = o * (.25 + .75 * dim); m.position.z = L.depth / 2 + (1 - c) * .9 - (1 - lit) * .12; });
          if (b.dot) { b.dot.visible = op * lit > .01; b.dot.material.opacity = op * lit * dim * .8; }
          b.num.set(V['nop' + i]); b.num.g.position.set(0, V['ny' + i], V['nz' + i]); b.num.g.scale.setScalar(.54); b.num.m.color.copy(b.pale).lerp(K.white, clamp(V['nz' + i] / (L.depth / 2))); b.num.m.emissive.copy(b.num.m.color); });
        cuts.forEach((m, j) => { const i = j + 1, c = V['cut' + i]; m.visible = V['cx' + i] > -90 && c > .01; m.scale.y = Math.max(c, .001); m.material.opacity = c; m.position.set(V['cx' + i], V['cy' + i], 0); });
        intern.set(V, 'i', t, calm);
      } };
  },
};
