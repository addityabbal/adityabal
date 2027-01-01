import { THREE, clamp } from '../lib.js';
export default {
  id: 'ship', name: 'Freeze and ship', part: 'Training 4 of 4',
  beats: [
    { title: 'Lock the dials', text: 'Training stops. The dials are locked and the machine is sealed. Everything the intern learned is now fixed.',
      deep: '<p>A released model is two things: a small program that runs the layers, and a very large file of parameters. Training again to add knowledge is slow and costly, so models have a cut-off date and don’t know later events by themselves.</p>' },
    { title: 'The intern starts work', text: 'Now the intern meets you. They don’t learn from your chat. They read what’s on the page in front of them, and write one piece at a time. You’ve seen every step of how.',
      deep: '<p>Using the fixed model is called inference. The parameters don’t change while you chat, though some companies use chats to train later versions. When a product seems to remember you, it is usually putting saved notes back into the text the model reads.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), tw = K.tower(), dome = K.prop('dome'), lock = K.prop('lock'), intern = K.person(), shackle = lock.getObjectByName('lock_shackle'), y0 = shackle.position.y; dome.traverse(m => { if (m.isMesh) { m.material = new THREE.MeshPhysicalMaterial({ color: '#a9d4ff', transparent: true, opacity: .16, roughness: .05, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }); m.castShadow = m.receiveShadow = false; } });
    const you = K.chip('Hello! Can you help me?', '#0a5fb4', { size: .46, height: .9 }), me = K.chip('Of course.', '#344054', { size: .46, height: .9 }), name = K.label('You', { size: .28, color: '#a1a1a6' }); g.add(tw.g, dome, lock, intern.g, you.g, me.g, name); let tall = false;
    return { root: g,
      pose(b, view) { tall = view.aspect < 1.7; const B = Math.max(b, 0), cam = tall ? [[0, 3.6, 6, 8], [0, 3.4, 6.2, 7.8]][B] : [[0, 3.6, 11, 8], [0, 3.2, 13, 7]][B];
        return { twx: B ? tall ? 1.3 : 3.6 : tall ? .3 : .6, twz: B ? -1.2 : 0, tws: B ? .5 : .56, dm: b < 0 ? 0 : 1, sh: b < 0 ? 0 : 1, lk: B ? 0 : 1, chat: B, ix: tall ? B ? -1.5 : -2.1 : B ? -3.2 : -4, iy: 0, iz: 1.2, is: tall ? B ? 1.25 : .85 : B ? 1.7 : 1.3, il: B ? .1 : .6, in: B ? .02 : -.12, ia: 0, camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: [.12, -.08][B], pit: .09 }; },
      time(b, name) { if (b === 0) { if (name === 'dm') return [.6, 1.7]; if (name === 'sh') return [2.6, .35]; } if (b === 1 && name === 'chat') return [1.2, 2.6, 'line']; },
      extra(b, to) { if (b === 1) to('ia', [1, .6, .5], [0, 3, .8]); },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); tw.g.position.set(V.twx, 0, V.twz); tw.g.scale.setScalar(V.tws); const work = V.chat; tw.light(i => V.sh > .5 ? .22 + (work > .3 && !calm ? .8 * Math.exp(-(((t * 14) % 44 - 6 - i) ** 2) / 5) : .1) : .45 + (calm ? 0 : .3 * Math.sin(t * 6 + i * 1.7)));
        const s = V.tws / .56; dome.position.set(V.twx, .02 + (1 - V.dm) * 8, V.twz); dome.scale.set(2.05 * s, 4.25 * s, 2.05 * s); dome.visible = V.dm > .02; lock.visible = V.lk > .02; lock.scale.setScalar(Math.max(.01, V.lk) * (tall ? 1.1 : 1.3)); lock.position.set(V.twx, .35, V.twz + 2.4); shackle.position.y = y0 + (1 - V.sh) * .22;
        const a = clamp(V.chat * 3), b = clamp(V.chat * 3 - 1.7), S = tall ? .72 : .95; you.set(a); you.g.position.set(tall ? .3 : .3, tall ? 6.1 : 5.2, .8); you.g.scale.setScalar(S); name.set(a); name.position.set(tall ? -1.4 : -2, tall ? 6.75 : 6, .8); me.set(b); me.g.position.set(tall ? -.9 : -.9, tall ? 4.6 : 3.95, .9); me.g.scale.setScalar(S);
      } };
  },
};
