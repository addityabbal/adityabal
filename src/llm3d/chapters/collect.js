import { THREE, range, clamp, rnd, COLOURS } from '../lib.js';
const WORDS = 'The intern reads page after page and slowly picks up how people write about cooking , football , law , love and code .'.split(' ');
export default {
  id: 'training', name: 'Collect and filter', part: 'Training 1 of 4',
  beats: [
    { title: 'First, a huge library', text: 'Where did the intern’s habits come from? Before their first day, they read an enormous library. Pages pour in from websites, books and code, and a sieve throws out spam, copies and junk.',
      deep: '<p>Teams remove duplicates, low-quality pages, unsafe content and personal data. They want a lot of text, of good quality, on many subjects. What gets in or left out shapes what the model knows and which biases it picks up.</p>' },
    { title: 'Then one long ribbon', text: 'The pages that pass are cut into tokens and joined into one long ribbon. For today’s large models, that ribbon is trillions of tokens long.',
      deep: '<p>Meta says Llama 3 was trained on more than 15 trillion tokens. Reading that aloud at a normal pace, without a break, would take well over 100,000 years.</p>' },
  ],
  build(K) {
    const g = new THREE.Group(), n = 64, pg = K.cells(n, null, new THREE.BoxGeometry(.62, .82, .03), (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 168; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 168); x.fillStyle = '#8b8b92'; x.fillRect(16, 18, 60, 10); for (let i = 0; i < 9; i++) x.fillRect(16, 44 + i * 12, i % 4 === 3 ? 56 : 96, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: .8 }); })()), sieve = K.prop('sieve'), intern = K.person(), good = new THREE.Color('#f4f0e6'), junk = new THREE.Color('#e0604c'); g.add(pg, sieve, intern.g);
    const kind = range(n).map(i => rnd(i + 3) < .38), books = range(9).map(i => { const b = K.prop('book'); b.traverse(m => { if (m.name.startsWith('book_cover')) { m.material = m.material.clone(); m.material.color.set(COLOURS[i % 8]); } }); g.add(b); return b; }), chips = WORDS.map((w, i) => { const c = K.chip(w, COLOURS[(i * 3) % 8], { size: .46, height: .85, minW: .6 }); g.add(c.g); return c; }); range(n).forEach(i => pg.tint(i, kind[i] ? junk : good)); let tall = false; const total = chips.reduce((a, c) => a + c.w + .14, 0);
    const lab = [K.label('Junk bounces off', { size: .32, color: '#ff9c8c', bg: '#1d1d1f', face: true }), K.label('Good pages pass', { size: .32, color: '#f4f0e6', bg: '#1d1d1f', face: true })]; g.add(...lab);
    return { root: g,
      pose(b, view) { tall = view.aspect < 1.7; const B = Math.max(b, 0), cam = tall ? [[0, 3.3, 6.4, 8], [0, 2.6, 6.4, 6]][B] : [[-.4, 3.3, 11.6, 7.2], [0, 2.1, 12.5, 5.2]][B];
        return { rain: B ? 0 : 1, sv: B ? 0 : 1, rib: B, ix: tall ? B ? 0 : -2.1 : B ? 0 : -4.8, iy: 0, iz: tall ? B ? -1.5 : 1.7 : B ? -1.6 : .5, is: tall ? B ? 1.3 : .85 : 1.35, il: B ? 0 : .5, in: B ? .25 : -.2, ia: 0, camx: cam[0], camy: cam[1], camw: cam[2], camh: cam[3], yaw: B ? -.12 : .12, pit: B ? .14 : .16 }; },
      time(b, name) { if (b === 1 && name === 'rib') return [.6, 1.2]; },
      draw(V, t, { calm }) {
        intern.set(V, 'i', t, calm); const T = calm ? 3 : t; sieve.visible = V.sv > .01; sieve.position.set(tall ? .3 : .8, 3 + (1 - V.sv) * 7, 0); sieve.scale.setScalar(tall ? .82 : 1); sieve.rotation.set(calm ? 0 : Math.sin(T * 5) * .02, 0, calm ? 0 : Math.sin(T * 6) * .035); const sx = sieve.position.x, sc = tall ? .82 : 1; pg.visible = V.rain > .01;
        if (pg.visible) { range(n).forEach(i => { const u = (T * .16 + rnd(i)) % 1, x0 = sx + (rnd(i + 50) - .5) * 2.4 * sc, z0 = (rnd(i + 90) - .5) * 1.8 * sc, hit = .45; let x = x0, y, z = z0, s = .9; if (u < hit) y = 7.6 - (7.6 - 3.1) * (u / hit) ** 1.4; else { const v = (u - hit) / (1 - hit); if (kind[i]) { const d = i % 2 ? 1 : -1; x = x0 + d * v * (tall ? 2.6 : 4.2); y = 3.1 + v * 4.4 - v * v * 7.4; s = .9 * clamp(5 - v * 5); z += v * 1.2; } else { y = 3.1 - 3 * clamp(v * 1.5) ** 1.3; s = .9 * clamp(6 - v * 6); } } pg.put(i, x, Math.max(.06, y), z, s * V.rain, s * V.rain, s, rnd(i) * 6 + T * (kind[i] && u > hit ? 5 : .8), rnd(i + 7) * 6, T * .5 + i); }); pg.done(); }
        books.forEach((b, i) => { b.visible = V.sv > .01; b.scale.setScalar(.85 * V.sv + .001); b.position.set(tall ? 1.7 + (i % 3) * .28 : 4 + i * .24, 0, tall ? -1.6 : -.9); b.rotation.y = Math.PI / 2 - .2; b.scale.y *= .85 + rnd(i) * .3; if (tall && i > 2) b.visible = false; }); lab[0].set(V.sv); lab[0].position.set(tall ? 1.35 : 3.9, tall ? 4.4 : 4.7, 2.2); lab[1].set(V.sv); lab[1].position.set(sx, tall ? 1 : .55, 2.8);
        let x = -(T * .9) % total; const reach = tall ? 4.4 : 9; chips.forEach((c, i) => { let p = x + c.w / 2; x += c.w + .14; p = ((p + total * 2 + reach) % total) - reach; const v = clamp(V.rib) * clamp((reach - Math.abs(p)) / 1.6); c.set(v); c.g.position.set(p, 1 + Math.sin(p * .7 + 1) * .22, Math.cos(p * .45) * 1.1); c.g.rotation.y = Math.sin(p * .45) * .35; });
      } };
  },
};
