import { GUESSES, STATES, ATTENTION } from '../data.js';
import { tr } from '../lang.js';
import { THREE, range, clamp, COLOURS } from '../lib.js';
const say = ([t, p]) => `${t === '⏎' ? tr('new line') : '“' + t.trim() + '”'}  ${p < .0005 ? '<0.1' : p < .01 ? (p * 100).toFixed(1) : Math.round(p * 100)}%`;
export default {
  id: 'layers', name: 'Layers', part: 'Step 5 of 8',
  beats: [
    { title: 'Then do it 28 times', text: 'One look isn’t enough. Picture 28 interns in a line, each improving the notes of the one before. The notes climb from floor to floor and change a little each time.',
      deep: '<p>The coloured cells are samples of the real values for our eight tokens on each floor. Every floor adds its changes on top of what came in, so nothing is thrown away. That running total is called the residual stream.</p>' },
    { title: 'Watch a guess take shape', slider: true, text: 'Stop at any floor and ask what the next word might be. Low down, the machine only echoes “works”. Around floor 19 it leans towards “internals”. Near the top it settles.',
      deep: '<p>This peek is called a logit lens. We take the unfinished notes and read them as if they were final. The model never does this itself, and early readings are rough, so treat them as hints.</p>' },
    { title: 'Inside one floor', text: 'Each floor has two rooms. In the first, the words share information through attention. In the second, each word is worked on alone, using what the intern remembers.',
      deep: '<p>The second room is a feed-forward network. In most models it holds more of the parameters than attention does, and much of the model’s factual recall seems to depend on it.</p>' },
  ],
  build(K, S) {
    const g = new THREE.Group(), tw = K.tower(), F = 28, cell = K.cells(F * 24, [.34, .13, .10]), intern = K.person(), st = { f: 19 }; g.add(tw.g, intern.g); tw.g.add(cell);
    range(F * 24).forEach(k => { const f = Math.floor(k / 24), i = Math.floor(k % 24 / 3), j = k % 3; cell.tint(k, K.heat(STATES[f][i][j] / 1.6)); });
    const board = new THREE.Group(), bg = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 2.25), new THREE.MeshBasicMaterial({ color: '#1d1d1f', transparent: true })), h = K.label('Floor 1', { size: .36, align: 'left', color: '#8fcaff' }), rows = range(3).map(i => K.label('-', { size: i ? .3 : .4, align: 'left', color: i ? '#a1a1a6' : '#f5f5f7' })); h.position.set(-1.75, .78, .02); rows.forEach((l, i) => l.position.set(-1.75, .22 - i * .46, .02)); board.add(bg, h, ...rows); g.add(board);
    // one floor taken apart
    const room = new THREE.Group(), slabs = [0, 1].map(i => { const m = K.shadow(new THREE.Mesh(K.geo('floor_plate'), K.get('floor_plate').material.clone())), s = new THREE.Mesh(K.geo('floor_strip'), new THREE.MeshBasicMaterial({ color: i ? '#ffb454' : '#4db4ff', toneMapped: false })), q = new THREE.Group(); q.add(m, s); q.scale.set(1.5, 1.3, 1); q.position.y = .5 + i * 2.7; room.add(q); return q; });
    const X = i => (i - 3.5) * .88, pipes = range(8).map(i => { const c = new THREE.Color(COLOURS[i]).lerp(K.white, .15), m = K.tube([[X(i), .1, .4], [X(i), 3, .4], [X(i), 6.1, .4]], .075, c); room.add(m); return m; });
    const links = []; for (let a = 1; a < 8; a++) for (let f = 0; f < a; f++) if (ATTENTION[a][f] > .09) { const n = 12, m = K.tube(range(n + 1).map(q => { const u = q / n; return [X(f) + (X(a) - X(f)) * u, 1.55 + Math.sin(u * Math.PI) * (.25 + (a - f) * .14), .55]; }), .012 + ATTENTION[a][f] * .16, new THREE.Color(COLOURS[f]).lerp(K.white, .3)); room.add(m); links.push(m); }
    const gears = range(8).map(i => { const m = new THREE.Mesh(K.geo('dial_knob'), new THREE.MeshStandardMaterial({ color: COLOURS[i], roughness: .35 })); m.position.set(X(i), 4.45, .55); m.castShadow = true; room.add(m); return m; });
    const names = ['Attention: words share information', 'Feed-forward: each word on its own'].map((t, i) => { const l = K.label(t, { size: .32, bg: '#1d1d1f', color: i ? '#ffcf8f' : '#8fcaff' }); l.position.set(0, .42 + i * 2.7, 2.15); room.add(l); return l; }); g.add(room); let tall = false;
    const inst = { root: g,
      ctl(b) { if (b !== 1) return null; const d = document.createElement('label'); d.className = 'slide'; d.innerHTML = `<span>${tr('Floor')} <output>${st.f}</output></span><input id="floor" type="range" min="1" max="28" step="1" value="${st.f}">`; d.querySelector('input').oninput = e => { st.f = +e.target.value; d.querySelector('output').textContent = st.f; S.nudge({ f: st.f }, .35); S.nudge(inst.follow(), .5); }; return d; },
      follow: () => ({ by: clamp(tw.y(st.f - 1) * .62, 1.3, 5.9) }),
      pose(b, view) {
        tall = view.aspect < 1.7; const B = Math.max(b, 0), side = tall ? .3 : 0, cam = tall ? [[0, 3.6, 5.6, 8], [.7, 3.6, 7.2, 8], [0, 3.1, 9.6, 7.2]][B] : [[.2, 3.6, 10, 7.8], [1.2, 3.6, 11, 7.8], [0, 3.1, 11, 7]][B];
        return { twx: B === 0 ? tall ? .5 : 1 : tall ? -1.2 : -1.6, tw: B < 2 ? 1 : 0, f: b < 0 ? 0 : B === 0 ? 28 : st.f, room: B === 2 ? 1 : 0, board: B === 1 ? 1 : 0, bx: tall ? 2.35 : 2.9, ...inst.follow(), ix: tall ? -2 : -2.8, iy: 0, iz: .8, is: B === 0 ? tall ? .9 : 1.25 : 0, il: .6, in: -.22, ia: 0, camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: [-.22, -.12, .16][B], pit: [.06, .06, .13][B] };
      },
      time(b, name) { if (b === 0 && name === 'f') return [.5, 5, 'line']; if (b === 1 && name === 'f') return [.4, 1.2]; if (b === 2 && name === 'room') return [.4, 2.4, 'line']; },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); tw.g.visible = V.tw > .01; tw.g.position.set(V.twx, (V.tw - 1) * 9, 0); tw.g.scale.setScalar(.62); const f = V.f, one = V.board > .5;
        tw.light(i => one ? (Math.round(f) - 1 === i ? 1 : i < f ? .22 : 0) : Math.exp(-((f - 1 - i) ** 2) / 3) + (i < f ? .28 : 0));
        range(F * 24).forEach(k => { const l = Math.floor(k / 24), i = Math.floor(k % 24 / 3), j = k % 3; cell.put(k, (i - 3.5) * .6 + (j - 1) * .17, tw.y(l) + .02, 1.55, clamp(f - l) * .42, clamp(f - l) * .95, .6); }); cell.done();
        const n = clamp(Math.round(f), 1, 28); h.write(tr('Floor') + ' ' + n); rows.forEach((l, i) => { l.write(say(GUESSES[n - 1][i])); l.set(V.board); }); h.set(V.board); bg.material.opacity = V.board * .94; board.visible = V.board > .01; board.position.set(V.bx, V.by, tall ? 1.9 : 1); board.scale.setScalar(tall ? .8 : 1);
        room.visible = V.room > .01; const r = V.room; slabs.forEach((s, i) => s.position.y = .95 + i * 2.7 - (1 - clamp(r * 3)) * 4); pipes.forEach(m => m.grow(clamp(r * 1.6 - .3))); links.forEach((m, i) => m.grow(clamp(r * 2.4 - .9 - i * .02))); gears.forEach((m, i) => { const s = clamp(r * 4 - 2.6 - i * .08); m.visible = s > .01; m.scale.setScalar(Math.max(.01, s) * .95); m.rotation.z = calm ? i : t * (.5 + i * .07) * (i % 2 ? 1 : -1); }); names.forEach(l => l.set(clamp(r * 3 - .8)));
      } };
    return inst;
  },
};
