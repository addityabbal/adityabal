// The page: menu, text panel, timeline and drawing loop. Each step lives in its own file in chapters/.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadKit, clamp } from './lib.js';
import { lang, use, tr, nameOf, partOf, beatOf } from './lang.js';
import { narrator } from './narrate.js';
import intro from './chapters/intro.js';
import tokens from './chapters/tokens.js';
import embeddings from './chapters/embeddings.js';
import attention from './chapters/attention.js';
import layers from './chapters/layers.js';
import probabilities from './chapters/probabilities.js';
import sampling from './chapters/sampling.js';
import limits from './chapters/limits.js';
import collect from './chapters/collect.js';
import guessing from './chapters/guessing.js';
import people from './chapters/people.js';
import ship from './chapters/ship.js';
const CH = [intro, tokens, embeddings, attention, layers, probabilities, sampling, limits, collect, guessing, people, ship];

const $ = s => document.querySelector(s), calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const dots = $('#dots'), tip = $('#tip'), stage = $('#stage'), menu = $('#menu'), veil = $('#veil');
let ch = 0, beat = 0, enter = () => {}, play = () => {}, snap = () => {}, current = () => null, rebuild = async () => {};
use(new URLSearchParams(location.search).get('lang'));

// ---------------------------------------------------------------- text and controls
const list = (from, to) => CH.slice(from, to).map((c, i) => `<li><button data-c="${from + i}" data-cta="llm3d.menu_${c.id}">${nameOf(c)}</button></li>`).join('');
const say = (sel, text) => { const e = $(sel); e.textContent = tr(e.dataset.en ??= text ?? e.textContent); };
// page text outside the scenes
function controls() {
  $('#llm3d').lang = lang; $('#main-steps').innerHTML = list(0, 8); $('#training-steps').innerHTML = list(8, 12); delete dots.dataset.c;
  ['header strong', '#menu p:nth-of-type(1)', '#menu p:nth-of-type(2)', '#back', '#replay', '#deep summary', '#hint'].forEach(s => say('#llm3d ' + s));
  stage.setAttribute('aria-label', tr('3D scene. The text next to it describes it.')); $('#llm3d nav').setAttribute('aria-label', tr('Scenes'));
  $('#listen').hidden = lang === 'mr';   // the recording is in English only
  const b = $('#lang'); b.textContent = lang === 'mr' ? 'English' : 'मराठी'; b.lang = lang === 'mr' ? 'en' : 'mr';
}
function show() {
  const c = CH[ch], b = beatOf(c, beat), last = beat === c.beats.length - 1;
  $('#where').innerHTML = `<span>${partOf(c).replace(/(Training \d)( of \d)/, '$1<i>$2</i>')}: </span>${nameOf(c)}`; $('#copy h1').textContent = b.title; $('#copy p').textContent = b.text; $('#deep div').innerHTML = b.deep;
  if (dots.dataset.c !== String(ch)) { dots.dataset.c = ch; dots.innerHTML = c.beats.map((q, i) => `<li><button data-cta="llm3d.scene" aria-label="${tr('Scene')} ${i + 1}: ${beatOf(c, i).title}"></button></li>`).join(''); }
  dots.querySelectorAll('button').forEach((d, i) => i === beat ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'));
  menu.querySelectorAll('button[data-c]').forEach(m => +m.dataset.c === ch ? m.setAttribute('aria-current', 'step') : m.removeAttribute('aria-current'));
  $('#back').disabled = !ch && !beat; $('#next').textContent = tr(last && ch === CH.length - 1 ? 'Start again' : 'Next'); if (last && ch < CH.length - 1) $('#next').innerHTML = `${tr('Next')}<span>: ${nameOf(CH[ch + 1])}</span>`; $('#next').classList.toggle('long', last);
  $('#ctl').replaceChildren(...[current()?.ctl?.(beat)].filter(Boolean)); document.title = `${nameOf(c)} | ${tr('How an LLM works')}`;
}
function go(c, b, push = true) {
  if (c < 0) return; if (c >= CH.length) { c = 0; b = 0; } if (b === 'last') b = CH[c].beats.length - 1; const moved = c !== ch; if (!moved && b === beat) return;
  ch = c; beat = b; if (moved && push) try { history.replaceState(null, '', location.pathname + location.search + '#' + CH[c].id); } catch { /* the frame may not allow it */ }
  if (moved) enter(); else { show(); play(beat); } voice.scene(); if (scrollY > 0) scrollTo({ top: 0, behavior: calmQuery.matches ? 'auto' : 'smooth' });
}
// reads the scenes aloud and moves on by itself
const voice = narrator({ button: $('#listen'), credit: $('#credit'), scene: () => `${CH[ch].id}-${beat}`, last: () => ch === CH.length - 1 && beat === CH[ch].beats.length - 1, next: () => forward() });
const forward = () => beat < CH[ch].beats.length - 1 ? go(ch, beat + 1) : go(ch + 1, 0), backward = () => beat ? go(ch, beat - 1) : go(ch - 1, 'last');
$('#next').onclick = forward; $('#back').onclick = backward; $('#replay').onclick = () => { snap(beat - 1); play(beat); voice.scene(); };
dots.onclick = e => { const i = [...dots.querySelectorAll('button')].indexOf(e.target); if (i >= 0) go(ch, i); };
// the language is kept in the address, so a link opens in the same language
$('#lang').onclick = async () => {
  use(lang === 'mr' ? 'en' : 'mr'); const u = new URL(location.href); lang === 'mr' ? u.searchParams.set('lang', 'mr') : u.searchParams.delete('lang');
  try { history.replaceState(null, '', u.pathname + u.search + u.hash); } catch { /* the frame may not allow it */ }
  voice.stop(); toggle(false); controls(); show(); await rebuild();
};
const toggle = open => { menu.hidden = !open; $('#where').setAttribute('aria-expanded', open); };
$('#where').onclick = () => { toggle(menu.hidden); if (!menu.hidden) menu.querySelector('[aria-current]')?.focus(); };
menu.onclick = e => { const b = e.target.closest('[data-c]'); if (b) { toggle(false); $('#where').focus(); go(+b.dataset.c, 0); } };
addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu,#where')) toggle(false); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { toggle(false); $('#where').focus(); } if (e.target.closest('summary,input,#menu') || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'ArrowRight') forward(); if (e.key === 'ArrowLeft') backward(); });
const route = () => { const i = CH.findIndex(c => '#' + c.id === location.hash); if (i >= 0) go(i, 0, false); }; addEventListener('hashchange', route);
{ const i = CH.findIndex(c => '#' + c.id === location.hash); if (i > 0) ch = i; }
if (matchMedia('(min-width:801px)').matches) $('#deep').open = true;
enter = show; controls(); show(); say('#status', 'Loading the 3D models…');

// ---------------------------------------------------------------- 3D
try { await start(); $('#status').textContent = ''; }
catch (err) { console.error(err); $('#hint').hidden = true; $('#status').textContent = tr('The 3D view can’t run in this browser. The explanation below still works.'); }

async function start() {
  const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true }), el = renderer.domElement;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const words = () => lang === 'mr' ? document.fonts.load('600 40px "Noto Sans Devanagari Variable"', 'म').catch(() => {}) : null; await words();
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#000'); const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .42;
  const camera = new THREE.PerspectiveCamera(26, 1, .1, 200), key = new THREE.DirectionalLight('#fff', 2.4); key.position.set(-5, 11, 9); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -13, right: 13, top: 10, bottom: -7, near: 1, far: 44 }); key.shadow.radius = 5; key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  const rim = new THREE.DirectionalLight('#9cc4ff', 1.3); rim.position.set(7, 6, -9); scene.add(key, rim);
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, 256, 256);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), new THREE.MeshStandardMaterial({ color: '#24262c', roughness: .85, envMapIntensity: .25, alphaMap: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; f.renderOrder = -1; scene.add(f); }
  const faces = [], K = await loadKit(faces), made = {}, S = { setSel, nudge };
  current = () => made[ch];
  const chapter = () => { if (!made[ch]) { made[ch] = CH[ch].build(K, S); scene.add(made[ch].root); } for (const k in made) made[k].root.visible = +k === ch; return made[ch]; };

  // every value has a queue of moves
  const V = {}, Q = {}; let now = 0, view = { aspect: 2, w: 1, h: 1 };
  const EASE = { out: t => 1 - (1 - t) ** 3.2, io: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, back: t => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2, line: t => t, soft: t => t * t * (3 - 2 * t) };
  const tick = () => { for (const k in Q) { const q = Q[k]; while (q.length && now >= q[0].at) { const s = q[0]; s.from ??= V[k]; const t = Math.min(1, (now - s.at) / s.dur); V[k] = s.from + (s.to - s.from) * s.e(t); if (t < 1) break; q.shift(); } if (!q.length) delete Q[k]; } };
  const clear = o => { for (const k in o) delete o[k]; }, move = (to, delay = 0, dur = .9, e) => ({ at: now + delay, dur, to, e: EASE[e || 'io'] });
  const turn = { x: 0, y: 0, tx: 0, ty: 0 }; let beatAt = 0, live = { c: -1, b: 0 };     // what is on screen; during a fade this is still the old step
  snap = b => { live = { c: ch, b: beat }; clear(Q); Object.assign(V, chapter().pose(b, view)); beatAt = now; };
  play = b => { live = { c: ch, b: beat }; turn.tx = turn.ty = 0; hide(); if (calmQuery.matches) { snap(b); beatAt = now - 60; return; } const c = chapter(), p = c.pose(b, view); clear(Q); beatAt = now;
    for (const k in p) { const [, name, i] = k.match(/^(.*?)(\d*)$/); Q[k] = [move(p[k], ...(c.time?.(b, name, +i, V) || []))]; V[k] ??= p[k]; }
    c.extra?.(b, (k, ...moves) => Q[k] = moves.map(m => move(...m)), p, V); };
  function nudge(o, dur = .5) { for (const k in o) Q[k] = [move(o[k], 0, calmQuery.matches ? .001 : dur)]; }
  function setSel(i) { const c = chapter(); c.setSel(i); show(); const p = c.pose(beat, view); nudge(p, .7); }
  // labels are drawn when a step is built, so a new language means building again
  rebuild = async () => {
    await words(); hide(); faces.length = 0;
    for (const k in made) { const r = made[k].root; scene.remove(r); r.traverse(o => { if (!o.isMesh) return; for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } }); delete made[k]; }
    clear(V); snap(beat); beatAt = now - 60; show();
  };
  let fading = 0;
  enter = () => { const id = ++fading; hide(); const swap = () => { if (id !== fading) return; clear(V); clear(Q); turn.x = turn.y = 0; snap(beat - 1); show(); play(beat); veil.classList.remove('on'); }; if (calmQuery.matches) return swap(); veil.classList.add('on'); setTimeout(swap, 260); };

  // drag to look, tap or hover for details
  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(); let pick = -1, held = null;
  const hide = () => { pick = -1; tip.hidden = true; };
  const hit = e => { const c = made[ch]; if (live.c !== ch || !c?.picks || !c.pickable(beat)) return -1; const r = el.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pt, camera); return ray.intersectObjects(c.picks)[0]?.object.userData.i ?? -1; };
  function choose(i, tapped) { const c = made[ch]; if (c?.choose) { el.style.cursor = i >= 0 ? 'pointer' : ''; if (tapped && i >= 0) c.choose(i); return; } if (i === pick) return; if (i < 0 || !c?.tip) return hide(); pick = i; const [a, rest] = c.tip(i), b = document.createElement('b'); b.textContent = a; tip.replaceChildren(b, rest); tip.hidden = false; }
  el.addEventListener('pointerdown', e => { held = { x: e.clientX, y: e.clientY, yaw: turn.tx, pit: turn.ty, moved: false }; if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (held) { const dx = e.clientX - held.x, dy = e.clientY - held.y; if (Math.hypot(dx, dy) > 6) { held.moved = true; hide(); } if (held.moved) { turn.tx = clamp(held.yaw - dx * .005, -1, 1); if (e.pointerType === 'mouse') turn.ty = clamp(held.pit + dy * .004, -.15, .7); } } else if (e.pointerType === 'mouse') choose(hit(e)); });
  el.addEventListener('pointerup', e => { if (held && !held.moved) { const i = hit(e); i === pick && e.pointerType !== 'mouse' ? hide() : choose(i, true); } held = null; });
  el.addEventListener('pointercancel', () => held = null); el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !held) hide(); });

  const at = new THREE.Vector3();
  function draw(t) {
    const calm = calmQuery.matches, c = made[live.c]; if (!c) return; turn.x += (turn.tx - turn.x) * (calm ? 1 : .14); turn.y += (turn.ty - turn.y) * (calm ? 1 : .14);
    c.draw(V, t, { calm, pick, since: now - beatAt, beat: live.b, view });
    const half = Math.tan(camera.fov * Math.PI / 360), d = Math.max(V.camh / 2 / half, V.camw / 2 / (half * camera.aspect)) + .5, yaw = V.yaw + turn.x, pit = Math.min(1.3, V.pit + turn.y);
    at.set(V.camx, V.camy, 0); camera.position.set(at.x + d * Math.sin(yaw) * Math.cos(pit), at.y + d * Math.sin(pit), d * Math.cos(yaw) * Math.cos(pit)); camera.lookAt(at);
    for (const f of faces) f.quaternion.copy(camera.quaternion);
    renderer.render(scene, camera);
    if (pick >= 0) { const v = c.anchor(pick).project(camera), w = stage.clientWidth, h = stage.clientHeight; tip.style.transform = `translate(${clamp((v.x + 1) / 2 * w - tip.offsetWidth / 2, 12, w - tip.offsetWidth - 12)}px,${clamp((1 - v.y) / 2 * h + 8, 8, h - tip.offsetHeight - 6)}px)`; }
  }
  function fit() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === view.w && h === view.h)) return; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); view = { aspect: w / h, w, h }; if (ready) { snap(beat); beatAt = now - 60; } }
  let ready = false, last = 0, seen = true; fit(); ready = true; clear(V); snap(beat - 1); show(); const sizer = new ResizeObserver(fit); sizer.observe(stage);
  const watcher = new IntersectionObserver(e => seen = e[0].isIntersecting); watcher.observe(stage); requestAnimationFrame(() => play(beat));
  renderer.setAnimationLoop(ms => { const dt = Math.min(.05, (ms - last) / 1000); last = ms; if (!seen) return; now += dt; tick(); draw(now); });
}
