import { THREE, range, clamp } from '../lib.js';
export default {
  id: 'people', name: 'Learn from people', part: 'Training 3 of 4',
  beats: [
    { title: 'Study good examples', text: 'So far the intern can only continue text. To become a helpful assistant, they study thousands of examples written by people: a question on one side, an ideal answer on the other.',
      deep: '<p>This is supervised fine-tuning. The method is the same as before, guessing the next token, but on a much smaller and carefully chosen set of conversations. Companies also do this with their own support chats, contracts or medical notes.</p>' },
    { title: 'A supervisor picks the better answer', text: 'Next, the intern writes two answers. A supervisor says which one is better, and the intern learns what kind of behaviour is rewarded.',
      deep: '<p>In reinforcement learning from human feedback (RLHF), those choices train a second model to predict what people prefer. It then scores new answers, far more than people could rate by hand. One side effect is that models can learn to sound agreeable even when they shouldn’t.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), intern = K.person(), boss = K.person('supervisor'), ex = [['How do I reset my password?', 'Open Settings, choose Security, then Reset password.'], ['Summarise this report.', 'Sales grew 4%. Costs fell. Two risks remain.'], ['Is this contract fair?', 'I can explain each clause, but ask a lawyer before signing.']].map(([q, a]) => { const c = new THREE.Group(), s1 = K.sheet(q, { w: 2.5, h: 1.25, size: .25, head: 'Question', paper: '#cfe3ff' }), s2 = K.sheet(a, { w: 2.5, h: 1.95, size: .23, head: 'Ideal answer' }); s1.g.position.y = 1.7; c.add(s1.g, s2.g); g.add(c); return { c, set: o => { s1.set(o); s2.set(o); c.visible = o > .01; } }; });
    const ask = K.sheet('My report is late. What should I tell my manager?', { w: 5.1, h: .95, size: .27, paper: '#cfe3ff' }), A = K.sheet('Tell them today, say why, and give a new date.', { w: 2.45, h: 1.75, size: .25, head: 'Answer A' }), B_ = K.sheet('Just blame the computer.', { w: 2.45, h: 1.75, size: .25, head: 'Answer B' }), yes = K.label('Good job!', { size: .42, color: '#7fe0a8' }), no = K.label('Don’t say that', { size: .42, color: '#ff9c8c' }), glow = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.95, .04), new THREE.MeshBasicMaterial({ color: '#34c77b', transparent: true, toneMapped: false })); A.g.add(glow); glow.position.z = -.03; g.add(intern.g, boss.g, ask.g, A.g, B_.g, yes, no); let tall = false; const paper = new THREE.Color('#f1eee6'), dim = new THREE.Color('#6d6a66');
    return { root: g,
      pose(b, view) { tall = view.aspect < 1.7; const B = Math.max(b, 0), cam = tall ? [[0, 3.1, 5.9, 7], [0, 3.6, 5.9, 7.9]][B] : [[-.5, 2.3, 13.4, 5.4], [0, 2.4, 13.4, 5.6]][B];
        return { ex: b === 0 ? 1 : 0, ab: B, pk: B && b >= 1 ? 1 : 0, ix: tall ? B ? -1.6 : 0 : B ? -4.6 : -5.4, iy: 0, iz: tall ? 1 : .5, is: tall ? .95 : 1.35, il: tall && !B ? 0 : .5, in: .05, ia: 0, sx: tall ? 1.6 : 4.6, sy: 0, sz: tall ? 1 : .5, ss: B ? tall ? .95 : 1.35 : 0, sl: -.5, sn: .02, sa: 0, camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: B ? 0 : .1, pit: .08 }; },
      time(b, name) { if (b === 0 && name === 'ex') return [.3, 2.4, 'line']; if (b === 1 && name === 'ab') return [.4, 1.2]; if (b === 1 && name === 'pk') return [2.6, .8]; },
      extra(b, to) { if (b === 1) to('sa', [.75, 2.4, .5], [0, 4.6, .7]); },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); boss.set(V, 's', t, calm); ex.forEach((e, i) => { const v = clamp(V.ex * 2.2 - i * .5); e.set(v); if (tall) { e.c.scale.setScalar(.8); e.c.position.set([-1.25, 1.25, 0][i], [3.7, 3.7, 0][i] + (1 - v) * .8, i === 2 ? -3 : -.2); if (i === 2) e.c.visible = false; } else { e.c.position.set(-1.9 + i * 2.85, 1.3 + (1 - v) * .9, -.1 * i); e.c.rotation.y = -.06 * (i - 1); } });
        const o = clamp(V.ab), s = tall ? 1 : 1.08; ask.set(o); ask.g.position.set(0, tall ? 6.75 : 4.25, 0); [[A, -1], [B_, 1]].forEach(([c, d]) => { c.set(clamp(V.ab * 2 - (d > 0 ? 1 : .6))); c.g.position.set(d * (tall ? 1.4 : 1.55), (tall ? 5 : 2.35) + (d < 0 ? V.pk * .18 : -V.pk * .1), d < 0 ? V.pk * .35 : 0); c.g.scale.setScalar(s); });
        glow.material.opacity = clamp(V.pk); glow.visible = V.pk > .01; B_.mat.color.copy(paper).lerp(dim, clamp(V.pk)); yes.set(clamp(V.pk)); no.set(clamp(V.pk)); yes.position.set(tall ? -1.4 : -1.55, tall ? 3.55 : .95, .5); no.position.set(tall ? 1.4 : 1.55, tall ? 3.55 : .95, .5);
      } };
  },
};
