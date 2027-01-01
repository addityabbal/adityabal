import { THREE, clamp } from '../lib.js';
export default {
  id: 'intro', name: 'Meet the intern', part: 'Step 1 of 8',
  beats: [
    { title: 'Meet the intern', text: 'Imagine an intern who has read millions of documents. They don’t understand the world the way you do, but they remember how people write. Give them some words and they will continue them.',
      deep: '<p>A large language model, or LLM, is a program that has learned patterns from a huge amount of text. The intern stands for the whole model. Over eight short steps you’ll follow one sentence through it.</p>' },
    { title: 'You type some words', text: 'This is the machine the intern works in. It has 28 floors, and every word you type travels through all of them.',
      deep: '<p>The machine shown here is a real, small model: Llama 3.2 3B. It is about 3 billion fixed numbers arranged in 28 layers. The numbers you’ll see come from running this exact sentence through it. Larger models follow the same plan with more of everything.</p>' },
    { title: 'It adds one piece at a time', text: 'All that work produces one small piece of text. The piece is added to the sentence, and the whole run starts again for the next one.',
      deep: '<p>Tokens go in, and a probability for every possible next token comes out. That single operation, repeated, writes emails, code and poems.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), intern = K.person(), tw = K.tower(), one = K.bar(['I want to learn how LLM works']), three = K.bar(['I want to', 'learn how', 'LLM works']), out = K.token(8); g.add(intern.g, tw.g, one.g, three.g, out.g); let tall = false;
    return { root: g,
      pose(b, view) {
        tall = view.aspect < 1.7; const B = Math.max(b, 0), p = tall ? { ix: [-.1, -1.95, -1.9][B], iz: B ? .8 : 1.6, is: B ? 1 : 1.35, twx: B ? 1.55 : .6, twz: B ? 0 : -3.4, tws: .56 } : { ix: [-1.9, -6.3, -4.2][B], iz: B ? .6 : 1.5, is: B ? 1.2 : 1.35, twx: B ? 4.6 : 2.2, twz: -1, tws: .56 };
        const cam = tall ? [[0, 1.75, 4.2, 4.2], [0, 3.1, 7.4, 6.9], [0, 3.6, 7.4, 8]][B] : [[-.2, 1.85, 6, 4.4], [-.4, 3, 15.6, 6.9], [.3, 3.6, 11, 8.1]][B];
        return Object.assign(p, { camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: [.12, -.06, .14][B], pit: .09, il: B ? .7 : 0, in: B === 2 ? -.12 : 0, ia: 0,
          typed: b >= 1 ? 1 : 0, bop: b === 1 ? 1 : 0, bx: tall ? b === 2 ? 1.55 : -1.75 : b === 2 ? 4.6 : -1.9, by: b === 2 ? 1 : tall ? 4.6 : 1.3, bz: b === 2 ? 1 : 1.2, bs: b === 2 ? .12 : tall ? .62 : .64, light: b >= 1 ? 1 : 0, run: b === 2 ? 1 : 0, oop: b === 2 ? 1 : 0, oy: b === 2 ? 1 : 0 });
      },
      time(b, name) { if (b === 1) { if (name === 'typed') return [.7, 1.7, 'line']; if (name === 'bop') return [.4, .4]; if (name === 'light') return [2, 1.8, 'line']; }
        if (b === 2) { if (/^b[xyzs]$/.test(name)) return [.2, 1]; if (name === 'bop') return [.95, .3]; if (name === 'run') return [1.2, 1.8, 'line']; if (/^o/.test(name)) return [2.8, .7, 'back']; if (name === 'il') return [0, 1]; } },
      extra(b, to) { if (b === 0) to('ia', [1, .5, .6], [0, 3, .8]); if (b === 2) to('ia', [.5, 2.8, .5], [0, 4.4, .7]); },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); tw.g.position.set(V.twx, 0, V.twz); tw.g.scale.setScalar(V.tws);
        tw.light(i => { const lit = clamp(V.light * 30 - i), wave = Math.exp(-((V.run * 34 - 3 - i) ** 2) / 5); return .28 * lit + (V.run > 0 && V.run < 1 ? wave : 0) + (V.run >= 1 ? .25 + (calm ? 0 : .2 * Math.sin(t * 2 - i * .35)) : 0); });
        const b = tall ? three : one; (tall ? one : three).set(0); b.set(V.bop, V.typed); b.g.position.set(V.bx, V.by, V.bz); b.g.scale.setScalar(V.bs);
        out.set(clamp(V.oop)); out.g.scale.setScalar(.75); out.g.position.set(V.twx, tw.top * V.tws + .1 + V.oy * .6 + (calm ? 0 : Math.sin(t * 1.4) * .05), V.twz + .6);
      } };
  },
};
