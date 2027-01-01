import { THREE, range, clamp } from '../lib.js';
export default {
  id: 'limits', name: 'Why it goes wrong', part: 'Step 8 of 8',
  beats: [
    { title: 'It can’t see the letters', text: 'How many r’s are in “strawberry”? The intern gets three numbered pieces, not ten letters. They have to rely on memory of the spelling, so a question a child can answer may trip them up.',
      deep: '<p>“strawberry” becomes “str”, “aw” and “berry” at the start of a line. With a space in front, it is one single token. Newer models often get this right by spelling the word out first, which turns letters into tokens they can look at.</p>' },
    { title: 'Likely isn’t the same as true', text: 'We asked for the capital of Velmoria, a country that doesn’t exist. The model wrote “El’goroth” without a pause. The intern wants to help, so they answer even when they are guessing.',
      deep: '<p>This is a hallucination, and this one is real output from Llama 3.2 3B. The prompt was “The capital of Velmoria is the city of”. Asked as a plain question, the same model leaned towards “I don’t know”, so wording matters.</p>' },
    { title: 'Give it the right page', text: 'Now we put a page in front of the intern that says the capital is Taren. The answer changes at once. What’s on the page beats a vague memory.',
      deep: '<p>With one line of context, “T” from “Taren” became the top choice at 91%. Knowledge in the parameters is like something you read a month ago. Knowledge in the context window is like the page in your hand. Looking up pages first is called retrieval-augmented generation, or RAG.</p>' },
    { title: 'Give it tools', text: 'Asked for 4817 × 926, the model started with “444”, which is wrong. A calculator gives 4,460,542. A good setup lets the intern use a calculator, search files and say when they don’t know.',
      deep: '<p>The model writes a request for a tool, ordinary software runs it, and the result is added to the text as new tokens. Tools, retrieval and clear instructions reduce mistakes. They don’t remove them, so check anything important.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), IDS = [496, 675, 15717], berry = [9, 10, 11].map((i, k) => { const b = K.token(i); b.num = K.number(IDS[k]); b.g.add(b.num.g); g.add(b.g); return b; }), intern = K.person(); g.add(intern.g);
    const ask = K.sheet('The capital of Velmoria is the city of', { w: 4.2, h: 1.3, size: .34, paper: '#2a2d35', color: '#f5f5f7' }), bad = K.chip('El’goroth', '#a63a2b', { size: .62, height: 1.1 }), good = K.chip('Taren', '#1c8748', { size: .62, height: 1.1 }), stamp = K.label('Made up', { size: .42, color: '#ff8d7d' }), sure = K.label('91% sure, and correct', { size: .36, color: '#7fe0a8' }), page = K.sheet('Velmoria is a small island country. Its capital is Taren.', { w: 3.2, h: 2.1, size: .30, head: 'Page from a file' }); g.add(ask.g, bad.g, good.g, stamp, sure, page.g);
    const kitT = new THREE.Group(), desk = K.prop('desk'), calc = K.prop('calculator'), files = K.prop('files'), scr = K.label('4,460,542', { size: .17, color: '#0c1f12' }), q = K.chip('4817 × 926', '#344054', { size: .5, height: .9 }), guess = K.chip('444…', '#a63a2b', { size: .5, height: .9 }), right = K.chip('4,460,542', '#1c8748', { size: .5, height: .9 }), l1 = K.label('Model’s guess', { size: .3, color: '#ff8d7d' }), l2 = K.label('Calculator', { size: .3, color: '#7fe0a8' }); scr.position.set(0, 1.2, .13); calc.add(scr); kitT.add(desk, calc, files); g.add(kitT, q.g, guess.g, right.g, l1, l2); let tall = false;
    return { root: g,
      pose(b, view) {
        tall = view.aspect < 1.7; const B = Math.max(b, 0), p = { num: B === 0 && b >= 0 ? 1 : 0, br: B === 0 ? 1 : 0, ask: B === 1 || B === 2 ? 1 : 0, bad: B === 1 && b >= 0 ? 1 : 0, good: B === 2 ? 1 : 0, page: B === 2 ? 1 : 0, tools: B === 3 ? 1 : 0, g1: B === 3 ? 1 : 0, g2: B === 3 ? 1 : 0, dr: B === 3 ? 1 : 0, ia: 0, il: [.6, .5, .5, .5][B], in: [0, -.05, .05, .1][B], iy: 0, iz: B === 3 ? -1.1 : .3 };
        Object.assign(p, tall ? { ix: [0, -1.6, -1.6, -.2][B], is: [1, 1.05, 1.05, 1.15][B], iy: B === 0 ? 1.76 : 0, il: B === 0 || B === 3 ? 0 : .5 } : { ix: [-4.3, -4.6, -4.8, -.4][B], is: [1.25, 1.35, 1.35, 1.35][B] });
        const cam = tall ? [[0, 2.2, 5.9, 5.4], [0, 2.7, 5.8, 6.4], [0, 3.6, 5.8, 8.2], [0, 2.9, 6, 7]] : [[-.9, 1.7, 9.8, 4.6], [-.9, 2, 11.4, 5], [-.6, 2.2, 12.8, 5.4], [0, 2.4, 11.5, 5.8]], c = cam[B];
        return Object.assign(p, { camx: c[0], camy: c[1], camw: c[2], camh: c[3], yaw: [.1, -.08, .06, -.1][B], pit: .1 });
      },
      time(b, name) { if (b === 0 && name === 'num') return [1.4, 1.2]; if (b === 1 && name === 'bad') return [1.3, .7, 'back']; if (b === 2) { if (name === 'page') return [.4, 1.2]; if (name === 'good') return [2, .7, 'back']; } if (b === 3) { if (name === 'g1') return [1.2, .6, 'back']; if (name === 'g2') return [2.6, .6, 'back']; if (name === 'dr') return [3, .9]; } },
      extra(b, to) { if (b === 1) to('ia', [.8, 1.2, .5], [0, 3, .6]); if (b === 3) to('ia', [.6, 2.4, .4], [0, 4, .6]); },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); let x = tall ? -2.4 : -2.4; berry.forEach((b, i) => { const s = tall ? .92 : 1.15; b.set(V.br, 1, 1 - V.num); b.num.set(V.br * V.num); b.num.g.position.z = K.L.depth / 2; b.num.g.scale.setScalar(.6); b.g.scale.setScalar(s); x += b.w * s / 2; b.g.position.set(x, 1.15 + (calm ? 0 : Math.sin(t * 1.3 + i) * .03), 0); x += b.w * s / 2 + .16; });
        const ax = tall ? 0 : -1, ay = tall ? 4.4 : 2.9; ask.set(clamp(V.ask)); ask.g.position.set(tall ? .1 : B2(V, -.2, -1.0), ay - (tall ? 0 : .1), -.1); const ex = tall ? 1 : B2(V, 3.6, 2.6), ey = tall ? 1.35 : 1.35;
        bad.set(clamp(V.bad)); bad.g.scale.setScalar(Math.max(.01, V.bad) * (tall ? .85 : 1)); bad.g.position.set(tall ? .95 : .9, tall ? 2.4 : 1.15, .4); stamp.set(clamp(V.bad * 2 - 1)); stamp.position.set(tall ? .95 : 3.4, tall ? 1.4 : 1.2, .5); stamp.rotation.z = tall ? 0 : .12;
        good.set(clamp(V.good)); good.g.scale.setScalar(Math.max(.01, V.good) * (tall ? .85 : 1)); good.g.position.set(tall ? .95 : -.6, tall ? 2.6 : 1.15, .4); sure.set(clamp(V.good * 2 - 1)); sure.position.set(tall ? .95 : -.6, tall ? 1.75 : .3, .5);
        page.set(clamp(V.page * 1.5)); page.g.position.set(tall ? .1 : 3.6, (tall ? 5.95 : 2.1) + (1 - V.page) * 3, tall ? .3 : .2); page.g.rotation.y = tall ? 0 : -.22; page.g.scale.setScalar(tall ? .92 : 1);
        const k = V.tools; kitT.visible = k > .01; kitT.position.y = (k - 1) * 6; desk.scale.setScalar(tall ? .95 : 1.15); desk.position.set(0, 0, .2); calc.position.set(tall ? 1.1 : 1.35, (tall ? .95 : 1.15) * 1.06, .35); calc.scale.setScalar(tall ? .9 : 1.05); calc.rotation.y = -.15; files.position.set(tall ? -2.2 : -4, 0, tall ? -1.2 : -.3); files.scale.setScalar(tall ? .9 : 1.35); files.rotation.y = .3; const dr = files.getObjectByName('files_drawer2'); if (dr) dr.position.z = V.dr * .55; scr.set(clamp(V.g2));
        const T = tall ? { q: [0, 5.75], a: [-1.35, 4.5], b: [1.25, 4.5], s: .8 } : { q: [3.95, 4], a: [3.95, 2.7], b: [3.95, 1.05], s: 1 }; [[q, k, T.q], [guess, V.g1, T.a], [right, V.g2, T.b]].forEach(([c, v, [cx, cy]]) => { v = clamp(v) * clamp(k); c.set(v); c.g.position.set(cx, cy, .3); c.g.scale.setScalar(Math.max(.01, v) * T.s); }); l1.set(clamp(V.g1) * k); l1.position.set(T.a[0], T.a[1] - .68 * T.s, .5); l2.set(clamp(V.g2) * k); l2.position.set(T.b[0], T.b[1] - .68 * T.s, .5);
      } };
  },
};
const B2 = (V, a, b) => a + (b - a) * clamp(V.page);
