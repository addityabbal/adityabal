// The 3D view: stars, ground, planets and the zodiac strip that folds into the kundli.
// It knows nothing about dates or meanings. It is given positions and draws them.
import * as THREE from "three";
import { starFrame, type Body, type Frame, type Kundli, type Planet, type Vec3 } from "../astro/sky.ts";
import { cellAt, CELLS, signSpot, slots } from "./layout.ts";
import * as S from "./shaders.ts";

export type Mode = "sky" | "kundli";
export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Hooks {
  onPlanet(name: Planet): void;
  onHouse(index: number): void;
  onReady(): void;
  onOffScreen(planets: OffScreen): void;
  labels: { planet(name: Planet): string; short(name: Planet, retrograde: boolean): string; sign(sign: number): string; house(index: number): string; rising: string; risingShort: string; compass: Record<"N" | "E" | "S" | "W", string> };
}

const ASSETS = "/kundli-3d/";
/** radius is half the drawn width at distance 60. Distances differ so close pairs overlap in the right order. */
const LOOK: Record<Planet, { radius: number; at: number; plain: number; rim: number; bump: number; tilt: number }> = {
  Moon: { radius: 2.9, at: 42, plain: 0x9a968f, rim: 0x000000, bump: 0.5, tilt: 0.05 },
  Mercury: { radius: 1.6, at: 48, plain: 0x7d6f60, rim: 0x000000, bump: 0.6, tilt: 0 },
  Venus: { radius: 2.2, at: 52, plain: 0xd9bd8a, rim: 0xffe2ae, bump: 0.6, tilt: 0.05 },
  Sun: { radius: 3.3, at: 57, plain: 0xff8a2b, rim: 0, bump: 0, tilt: 0.1 },
  Mars: { radius: 1.9, at: 62, plain: 0xb85e34, rim: 0xe8946a, bump: 0.7, tilt: 0.44 },
  Jupiter: { radius: 3.1, at: 69, plain: 0xb98f6c, rim: 0xc9a98a, bump: 0.6, tilt: 0.06 },
  Saturn: { radius: 2.4, at: 76, plain: 0xd3b888, rim: 0xe0c896, bump: 0.4, tilt: 0.42 },
  Rahu: { radius: 2.2, at: 45, plain: 0, rim: 0, bump: 0, tilt: 0 },
  Ketu: { radius: 1.9, at: 45, plain: 0, rim: 0, bump: 0, tilt: 0 },
};
/** Half width of the card for things drawn as cards, in planet radii. */
const CARD: Partial<Record<Planet, number>> = { Rahu: 2.4, Ketu: 2.6 };
const ORIGIN = new THREE.Vector3();
const BELT = 60, HALF_LAT = 8, FLAT = 40, RAD = Math.PI / 180;

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };
const turnTo = (a: number, b: number) => ((b - a + 540) % 360) - 180;
const vec = (v: Vec3) => new THREE.Vector3(...v);

export type OffScreen = Record<"left" | "right" | "up" | "down", Planet[]>;
export interface Scene {
  setChart(k: Kundli): void;
  setBodies(bodies: Body[], instant?: boolean): void;
  setMode(mode: Mode): void;
  select(what: { planet?: Planet | null; house?: number | null }): void;
  setInsets(i: Insets): void;
  /** Turns to the nearest planet out of view that way, or by most of a screen when there is none. */
  turn(way: keyof OffScreen): void;
}

export function createScene(canvas: HTMLCanvasElement, layer: HTMLElement, hooks: Hooks): Scene {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 2 : 1.75));
  renderer.sortObjects = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 2500);
  const time = { value: 0 };

  // ── Pictures ──────────────────────────────────────────────────────────────
  const loader = new THREE.TextureLoader();
  const blank = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); blank.needsUpdate = true;
  let waiting = 0;
  function picture(file: string, use: (t: THREE.Texture) => void, colour = true, mips = true) {
    waiting++;
    const done = () => { if (--waiting === 0) hooks.onReady(); };
    loader.load(ASSETS + file, (t) => {
      if (colour) t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      if (mips) t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); else { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
      use(t); done();
    }, undefined, done);
  }
  const material = (o: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o });

  // ── Milky Way, stars and ground ───────────────────────────────────────────
  const dome = new THREE.SphereGeometry(1, 48, 32);
  const milky = material({ vertexShader: S.domeVertex, fragmentShader: S.milkyFragment, side: THREE.BackSide, depthTest: false, transparent: false, uniforms: { uMap: { value: blank }, uGalaxy: { value: new THREE.Matrix3() }, uDim: { value: 1 }, uReady: { value: 0 } } });
  const ground = material({ vertexShader: S.domeVertex, fragmentShader: S.groundFragment, side: THREE.BackSide, depthTest: false, uniforms: { uMap: { value: blank }, uFade: { value: 0 }, uReady: { value: 0 } } });
  const starMat = material({ vertexShader: S.starVertex, fragmentShader: S.starFragment, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uScale: { value: 1 }, uDim: { value: 1 }, uTwinkle: { value: calm ? 0 : 1 } } });
  const starGeo = new THREE.BufferGeometry(), stars = new THREE.Points(starGeo, starMat);
  const sky = new THREE.Mesh(dome, milky), land = new THREE.Mesh(dome, ground);
  sky.renderOrder = -10; stars.renderOrder = -9; land.renderOrder = 20;
  for (const o of [sky, stars, land]) { o.frustumCulled = false; scene.add(o); }
  picture(small ? "milky-way-2k.webp" : "milky-way.webp", (t) => { milky.uniforms.uMap!.value = t; milky.uniforms.uReady!.value = 1; }, true, false);
  picture(small ? "landscape-2k.webp" : "landscape.webp", (t) => { ground.uniforms.uMap!.value = t; ground.uniforms.uReady!.value = 1; }, true, false);
  let starRows: number[][] = [];
  fetch(ASSETS + "stars.json").then((r) => r.json()).then((rows) => { starRows = rows as number[][]; placeStars(); }).catch(() => { /* the planets still show */ });

  // ── The zodiac's own directions, turned to the horizon of the chart ───────
  let axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)] as const, hasGround = false, first = 0;
  const direction = (lon: number, lat: number, out = new THREE.Vector3()) => {
    const c = Math.cos(lat * RAD);
    return out.set(0, 0, 0).addScaledVector(axes[0], c * Math.cos(lon * RAD)).addScaledVector(axes[1], c * Math.sin(lon * RAD)).addScaledVector(axes[2], Math.sin(lat * RAD));
  };
  const toZodiac = starFrame(), galaxyAxis = (ra: number, dec: number) => { const { lon, lat } = toZodiac(ra, dec); return direction(lon, lat); };
  function placeStars() {
    const pos = new Float32Array(starRows.length * 3), mag = new Float32Array(starRows.length), tint = new Float32Array(starRows.length * 3), d = new THREE.Vector3(), c = new THREE.Color();
    starRows.forEach(([lon, lat, m, bv], i) => {
      direction(lon!, lat!, d).toArray(pos, i * 3); mag[i] = m!;
      const warm = clamp((bv! + 0.2) / 1.8, 0, 1); // Blue-white to orange.
      c.setRGB(0.72 + 0.28 * warm, 0.84 - 0.06 * warm, 1 - 0.45 * warm).toArray(tint, i * 3);
    });
    starGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); starGeo.setAttribute("aMag", new THREE.BufferAttribute(mag, 1)); starGeo.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
  }

  // ── The zodiac strip ──────────────────────────────────────────────────────
  const beltGeo = new THREE.BufferGeometry(), beltMat = material({ vertexShader: S.beltVertex, fragmentShader: S.beltFragment, side: THREE.DoubleSide, uniforms: { uFold: { value: 0 }, uSize: { value: FLAT }, uRight: { value: new THREE.Vector3(1, 0, 0) }, uUp: { value: new THREE.Vector3(0, 1, 0) }, uSelected: { value: -9 }, uHover: { value: -9 }, uLagna: { value: 0 } } });
  const belt = new THREE.Mesh(beltGeo, beltMat);
  belt.frustumCulled = false; belt.renderOrder = -5; scene.add(belt);
  const NU = 24, NV = 6;
  {
    const flat: number[] = [], uv: number[] = [], house: number[] = [], index: number[] = [];
    for (let h = 0; h < 12; h++) {
      const [a, b, c, d] = CELLS[h]!, base = uv.length / 2;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const u = i / NU, v = j / NV;
        for (const k of [0, 1] as const) flat.push((a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v);
        uv.push(u, v); house.push(h);
        if (i < NU && j < NV) { const n = base + j * (NU + 1) + i; index.push(n, n + 1, n + NU + 2, n, n + NU + 2, n + NU + 1); }
      }
    }
    beltGeo.setAttribute("aFlat", new THREE.Float32BufferAttribute(flat, 2)); beltGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); beltGeo.setAttribute("aHouse", new THREE.Float32BufferAttribute(house, 1)); beltGeo.setIndex(index);
  }
  function placeBelt() {
    const pos: number[] = [], d = new THREE.Vector3();
    for (let h = 0; h < 12; h++) for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { direction(((first + h) % 12) * 30 + (i / NU) * 30, -HALF_LAT + (j / NV) * 2 * HALF_LAT, d).multiplyScalar(BELT * 1.5); pos.push(d.x, d.y, d.z); }
    beltGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  }

  // ── Planets ───────────────────────────────────────────────────────────────
  interface Globe { name: Planet; group: THREE.Group; ball: THREE.Object3D; mat: THREE.ShaderMaterial; glow?: THREE.ShaderMaterial; ring?: THREE.ShaderMaterial; lon: number; lat: number; goal: Body | null; slot: THREE.Vector3; slotGoal: THREE.Vector3; radius: number; sharp: boolean; label: HTMLButtonElement; at: THREE.Vector2; seen: boolean }
  const sphere = new THREE.SphereGeometry(1, 72, 48), card = new THREE.PlaneGeometry(2, 2), globes: Globe[] = [];
  for (const [name, look] of Object.entries(LOOK) as [Planet, (typeof LOOK)[Planet]][]) {
    const group = new THREE.Group(), file = name.toLowerCase();
    let ball: THREE.Object3D, mat: THREE.ShaderMaterial, glow: THREE.ShaderMaterial | undefined, ring: THREE.ShaderMaterial | undefined;
    if (CARD[name]) {
      mat = material({ vertexShader: S.cardVertex, fragmentShader: name === "Rahu" ? S.rahuFragment : S.ketuFragment, uniforms: { uTime: time, uGrow: { value: 1 } } });
      ball = new THREE.Mesh(card, mat); ball.frustumCulled = false;
    } else {
      mat = new THREE.ShaderMaterial({ vertexShader: S.planetVertex, fragmentShader: name === "Sun" ? S.sunFragment : S.planetFragment, uniforms: { uTime: time, uMap: { value: blank }, uNormal: { value: blank }, uBump: { value: 0 }, uAmbient: { value: name === "Moon" ? 0.05 : 0.07 }, uReady: { value: 0 }, uLight: { value: new THREE.Vector3(0, 0, 1) }, uRim: { value: new THREE.Color(look.rim) }, uPlain: { value: new THREE.Color(look.plain) } } });
      ball = new THREE.Mesh(sphere, mat);
      const tipped = new THREE.Group(); tipped.rotation.set(look.tilt * 0.6, 0, look.tilt); tipped.add(ball); group.add(tipped);
      picture(`${file}-1k.webp`, (t) => { mat.uniforms.uMap!.value = t; mat.uniforms.uReady!.value = 1; });
      if (look.bump) picture(`${file}-normal.webp`, (t) => { mat.uniforms.uNormal!.value = t; mat.uniforms.uBump!.value = look.bump; }, false);
      if (name === "Sun") {
        glow = material({ vertexShader: S.cardVertex, fragmentShader: S.glowFragment, blending: THREE.AdditiveBlending, uniforms: { uTime: time, uGrow: { value: 1 } } });
        const g = new THREE.Mesh(card, glow); g.frustumCulled = false; g.renderOrder = -1; group.add(g);
      }
      if (name === "Saturn") {
        ring = material({ vertexShader: S.ringVertex, fragmentShader: S.ringFragment, side: THREE.DoubleSide, uniforms: { uMap: { value: blank }, uLight: mat.uniforms.uLight!, uCentre: { value: new THREE.Vector3() }, uRadius: { value: 1 }, uReady: { value: 0 } } });
        const r = new THREE.Mesh(new THREE.RingGeometry(1.24, 2.27, 128, 1), ring); r.rotation.x = -Math.PI / 2; tipped.add(r);
        picture("saturn-rings.webp", (t) => { t.wrapS = THREE.ClampToEdgeWrapping; ring!.uniforms.uMap!.value = t; ring!.uniforms.uReady!.value = 1; });
      }
    }
    if (!ball.parent) group.add(ball);
    scene.add(group);
    const label = document.createElement("button");
    label.type = "button"; label.className = "k3-planet"; label.dataset.cta = "kundli3d.planet";
    label.addEventListener("click", () => hooks.onPlanet(name));
    layer.append(label);
    globes.push({ name, group, ball, mat, glow, ring, lon: 0, lat: 0, goal: null, slot: new THREE.Vector3(), slotGoal: new THREE.Vector3(), radius: 1, sharp: false, label, at: new THREE.Vector2(), seen: false });
  }
  const globe = (name: Planet) => globes.find((g) => g.name === name)!;
  /** Swaps in the full-size surface the first time a planet is visited. */
  function sharpen(g: Globe) {
    if (g.sharp || CARD[g.name]) return;
    g.sharp = true;
    picture(`${g.name.toLowerCase()}.webp`, (t) => { g.mat.uniforms.uMap!.value = t; });
  }

  // ── Text drawn over the picture ───────────────────────────────────────────
  const tag = (cls: string) => { const s = document.createElement("span"); s.className = cls; s.setAttribute("aria-hidden", "true"); layer.append(s); return s; };
  const signTags = Array.from({ length: 12 }, () => tag("k3-sign")), numberTags = Array.from({ length: 12 }, () => tag("k3-number"));
  const risingTag = tag("k3-rising"), compassTags = (["N", "E", "S", "W"] as const).map((k) => { const e = tag("k3-compass"); e.textContent = hooks.labels.compass[k]; return e; });
  const compassAt = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]].map(([x, y, z]) => new THREE.Vector3(x, y! - 0.055, z));
  risingTag.textContent = hooks.labels.rising;

  // ── Camera ────────────────────────────────────────────────────────────────
  // Three resting places: standing on the ground, beside a planet, and in front of the flat chart.
  // fold and visit run from 0 to 1 and blend between them.
  let mode: Mode = "sky", yaw = 0, pitch = 0.3, spinYaw = 0, spinPitch = 0, fov = 60, foldClock = 0, visitClock = 0, tiltX = 0, tiltY = 0, zoom = 1, orbitYaw = 0, orbitPitch = 0, houseOn: number | null = null;
  let glideX = 0, glideY = 0, underground = false, thin = 0, offScreen = "", nextUp: OffScreen = { left: [], right: [], up: [], down: [] };
  let goingTo: Globe | null = null, visiting: Globe | null = null, insets: Insets = { top: 0, right: 0, bottom: 0, left: 0 }, held = false, lagnaLon: number | null = null;
  const shift = new THREE.Vector2(), right = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), fwd = new THREE.Vector3(), size = { w: 1, h: 1 };
  const look = (y: number, p: number, out = new THREE.Vector3()) => out.set(Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
  const facing = (dir: THREE.Vector3, upward = new THREE.Vector3(0, 1, 0)) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, upward));
  const flatForward = () => look(yaw, 0);

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    size.w = w; size.h = h;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    starMat.uniforms.uScale!.value = renderer.getPixelRatio() * (small ? 0.95 : 1.1);
  }
  new ResizeObserver(resize).observe(canvas); resize();

  /** Faces the part of the sky, above the hills, that holds the most planets. */
  function bestView() {
    if (!hasGround) { const d = direction(globe("Moon").lon, 0); yaw = Math.atan2(d.x, -d.z); pitch = 0; return; }
    let best = -1;
    const half = Math.atan(Math.tan((fov / 2) * RAD) * camera.aspect) * 0.8, dirs = globes.map((g) => ({ g, d: direction(g.lon, g.lat) }));
    for (let a = 0; a < 360; a += 5) {
      let score = 0;
      for (const { g, d } of dirs) { const off = Math.abs(turnTo(a, Math.atan2(d.x, -d.z) / RAD)) * RAD, alt = Math.asin(d.y) / RAD; if (alt > 2 && alt < 45 && off < half) score += (g.name === "Moon" || g.name === "Sun" ? 1.6 : 1) * (1 - 0.4 * (off / half)); }
      if (score > best) { best = score; yaw = a * RAD; }
    }
    // Puts the horizon just above the controls.
    pitch = Math.atan((0.94 - (2 * insets.bottom) / size.h) * Math.tan((fov * (camera.aspect < 0.8 ? 1.12 : 1) / 2) * RAD));
  }

  // ── Dragging, tapping and zooming ─────────────────────────────────────────
  const fingers = new Map<number, { x: number; y: number }>();
  let travelled = 0, pinch = 0;
  const limitPitch = () => { pitch = clamp(pitch, -1.45, 1.45); orbitPitch = clamp(orbitPitch, -1.2, 1.2); };
  function nudge(dx: number, dy: number) {
    const k = (camera.fov * RAD) / size.h;
    if (mode === "kundli") { tiltY = clamp(tiltY + dx * 0.004, -0.5, 0.5); tiltX = clamp(tiltX + dy * 0.004, -0.4, 0.4); }
    else if (visiting) { orbitYaw -= dx * 0.007; orbitPitch += dy * 0.007; }
    else { yaw -= dx * k; pitch += dy * k; }
    limitPitch();
  }
  function scale(by: number) { if (mode === "kundli") return; if (visiting) zoom = clamp(zoom * by, 0.62, 2.4); else fov = clamp(fov * by, 28, 85); }
  canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 1) travelled = 0; else pinch = 0; held = true; spinYaw = spinPitch = glideX = glideY = 0; });
  canvas.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) { if (e.pointerType === "mouse") hover(e.offsetX, e.offsetY); return; }
    const dx = e.clientX - f.x, dy = e.clientY - f.y;
    f.x = e.clientX; f.y = e.clientY; travelled += Math.hypot(dx, dy);
    if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a!.x - b!.x, a!.y - b!.y); if (pinch) scale(pinch / d); pinch = d; travelled = 99; return; }
    nudge(dx, dy);
    const k = (camera.fov * RAD) / size.h; spinYaw = -dx * k; spinPitch = dy * k;
  });
  const lift = (e: PointerEvent) => {
    if (!fingers.delete(e.pointerId)) return;
    held = fingers.size > 0; pinch = 0;
    if (e.type === "pointerup" && travelled < 7 && !held) { spinYaw = spinPitch = 0; tap(e.offsetX, e.offsetY); }
  };
  canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
  canvas.addEventListener("pointerleave", () => { beltMat.uniforms.uHover!.value = -9; });
  canvas.addEventListener("wheel", (e) => { if (mode === "kundli") return; e.preventDefault(); scale(Math.exp(clamp(e.deltaY, -80, 80) * 0.0016)); }, { passive: false });
  canvas.addEventListener("keydown", (e) => {
    const step = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (step && (mode === "sky" || step[0])) { e.preventDefault(); nudge(step[0]!, step[1]!); }
    if (e.key === "+" || e.key === "=") scale(0.9);
    if (e.key === "-") scale(1.1);
  });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function houseUnder(x: number, y: number): number | null {
    ray.setFromCamera(ndc.set((x / size.w) * 2 - 1, 1 - (y / size.h) * 2), camera);
    const { origin, direction: d } = ray.ray;
    if (mode === "kundli") {
      const t = -origin.dot(fwd) / d.dot(fwd), p = origin.clone().addScaledVector(d, t);
      return cellAt(p.dot(right) / FLAT, p.dot(up) / FLAT);
    }
    if (visiting) return null;
    const lat = Math.asin(clamp(d.dot(axes[2]), -1, 1)) / RAD, lon = Math.atan2(d.dot(axes[1]), d.dot(axes[0])) / RAD;
    return Math.abs(lat) > HALF_LAT ? null : (Math.floor(((lon + 360) % 360) / 30) - first + 12) % 12;
  }
  function planetUnder(x: number, y: number): Globe | null {
    let best: Globe | null = null, near = Infinity;
    for (const g of globes) { if (!g.seen) continue; const px = (g.radius / camera.position.distanceTo(g.group.position)) * (size.h / 2 / Math.tan((camera.fov / 2) * RAD)), d = Math.hypot(g.at.x - x, g.at.y - y); if (d < Math.max(px * 1.15, 20) && d - px < near) { near = d - px; best = g; } }
    return best;
  }
  function tap(x: number, y: number) {
    const g = planetUnder(x, y);
    if (g) return hooks.onPlanet(g.name);
    const h = houseUnder(x, y);
    if (h !== null) hooks.onHouse(h);
  }
  function hover(x: number, y: number) {
    const g = planetUnder(x, y), h = g ? null : houseUnder(x, y);
    beltMat.uniforms.uHover!.value = h ?? -9; canvas.style.cursor = g || h !== null ? "pointer" : "grab";
  }

  // ── Each frame ────────────────────────────────────────────────────────────
  const tmp = new THREE.Vector3(), tmpDir = new THREE.Vector3(), away = new THREE.Vector3(), camAt = new THREE.Vector3(), sunDir = new THREE.Vector3(), stand = new THREE.Quaternion(), turner = new THREE.Matrix4(), beauty = new THREE.Vector3(), spot = new THREE.Vector3();
  const project = (p: THREE.Vector3) => { tmp.copy(p).project(camera); return { x: ((tmp.x + 1) / 2) * size.w, y: ((1 - tmp.y) / 2) * size.h, ok: tmp.z < 1 && tmp.z > -1 }; };
  const put = (e: HTMLElement, x: number, y: number, opacity: number) => { e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; e.style.opacity = opacity.toFixed(2); e.style.visibility = opacity < 0.03 ? "hidden" : "visible"; };
  const ringPoint = (house: number, lat: number) => direction(((first + house) % 12) * 30 + 15, lat).multiplyScalar(BELT * 1.5);
  const flatPoint = (x: number, y: number) => new THREE.Vector3().addScaledVector(right, x * FLAT).addScaledVector(up, y * FLAT);

  function frame(dt: number) {
    if (!calm) time.value += dt;
    thin += ((underground ? 1 : 0) - thin) * (calm ? 1 : 1 - Math.exp(-dt * 4)); // So a planet below the horizon can be seen.
    const step = (v: number, on: boolean, seconds: number) => clamp(v + (on ? 1 : -1) * (calm ? 1 : dt / seconds), 0, 1);
    foldClock = step(foldClock, mode === "kundli", 2.6);
    visitClock = step(visitClock, !!visiting && goingTo === visiting, 1.7);
    if (visitClock === 0 && goingTo !== visiting) { visiting = goingTo; orbitYaw = orbitPitch = 0; zoom = 1; }
    if (glideX || glideY) {
      const part = calm ? 1 : 1 - Math.exp(-dt * 5);
      yaw += glideX * part; pitch += glideY * part; glideX *= 1 - part; glideY *= 1 - part; limitPitch();
      if (Math.abs(glideX) + Math.abs(glideY) < 0.0005) glideX = glideY = 0;
    }
    if (!held) { yaw += spinYaw; pitch += spinPitch; const slow = Math.exp(-dt * 5); spinYaw *= slow; spinPitch *= slow; tiltX *= Math.exp(-dt * 3); tiltY *= Math.exp(-dt * 3); limitPitch(); }
    else { spinYaw *= Math.exp(-dt * 12); spinPitch *= Math.exp(-dt * 12); }

    // The chart faces whichever way the visitor was looking.
    look(yaw, 0, fwd); right.set(Math.cos(yaw), 0, Math.sin(yaw));
    (beltMat.uniforms.uRight!.value as THREE.Vector3).copy(right);
    const pull = ease(foldClock * 1.5), visit = ease(visitClock);
    beltMat.uniforms.uFold!.value = foldClock;

    // Planets.
    const follow = calm ? 1 : 1 - Math.exp(-dt * 11);
    direction(globe("Sun").lon, 0, sunDir);
    for (const g of globes) {
      if (!g.goal) continue;
      g.lon = (g.lon + turnTo(g.lon, g.goal.lon) * follow + 360) % 360; g.lat += (g.goal.lat - g.lat) * follow;
      g.slot.lerp(g.slotGoal, follow);
      const spec = LOOK[g.name], house = (g.goal.sign - first + 12) % 12, f = ease(foldClock * 1.45 - house * 0.0375);
      direction(g.lon, g.lat, g.group.position).multiplyScalar(spec.at);
      spot.copy(right).multiplyScalar(g.slot.x * FLAT).addScaledVector(up, g.slot.y * FLAT + 1.2 * g.slot.z).addScaledVector(fwd, -2.2);
      // Turn each planet's face to the viewer, so nobody arrives over a pole.
      stand.setFromRotationMatrix(turner.lookAt(ORIGIN, g.group.position, up));
      g.group.quaternion.copy(stand).slerp(stand.setFromRotationMatrix(turner.lookAt(ORIGIN, fwd, up)), f);
      g.group.position.lerp(spot, f);
      g.radius = THREE.MathUtils.lerp(spec.radius * (spec.at / 60), (CARD[g.name] ? 1.45 : g.name === "Saturn" ? 1.35 : 1.75) * g.slot.z, f);
      if (CARD[g.name]) g.mat.uniforms.uGrow!.value = g.radius * CARD[g.name]!;
      else {
        g.group.scale.setScalar(g.radius);
        if (!calm) g.ball.rotation.y += dt * (g.name === "Jupiter" || g.name === "Saturn" ? 0.09 : 0.045);
        // The Moon is lit from the Sun's true direction, so its phase is right. Others get a flattering light.
        beauty.copy(camera.position).sub(g.group.position).normalize().addScaledVector(up, 0.55).addScaledVector(right, -0.75).normalize();
        const l = g.mat.uniforms.uLight!.value as THREE.Vector3;
        if (g.name === "Moon") l.copy(sunDir).lerp(beauty, f).normalize(); else l.copy(beauty);
      }
      if (g.glow) g.glow.uniforms.uGrow!.value = g.radius * THREE.MathUtils.lerp(4.6, 2.6, f);
      if (g.ring) { (g.ring.uniforms.uCentre!.value as THREE.Vector3).copy(g.group.position); g.ring.uniforms.uRadius!.value = g.radius; }
    }

    // Camera: blend the three resting places.
    const wide = camera.aspect < 0.8 ? 1.12 : 1, base = THREE.MathUtils.lerp(fov * wide, 42, Math.max(pull, visit));
    camera.fov = base;
    const free = { w: Math.max(120, size.w - insets.left - insets.right), h: Math.max(120, size.h - insets.top - insets.bottom) };
    const tan = Math.tan(21 * RAD), reach = Math.min(free.w, free.h) / size.h;
    camAt.set(0, 0, 0); const q = facing(look(yaw, pitch));
    if (visiting && visit > 0) {
      const p = visiting.group.position, r = visiting.radius * (visiting.name === "Saturn" ? 1.75 : CARD[visiting.name] ? 1.7 : 1);
      away.copy(p).normalize().negate();
      const side = new THREE.Vector3().crossVectors(up, away).normalize();
      away.applyAxisAngle(side, -orbitPitch).applyAxisAngle(up, orbitYaw);
      const there = p.clone().addScaledVector(away, (r / (tan * reach * 0.62)) * zoom);
      camAt.lerp(there, visit); q.slerp(facing(p.clone().sub(there)), ease(visitClock * 1.6));
    }
    if (pull > 0) {
      const back = fwd.clone().negate().applyAxisAngle(up, -tiltY).applyAxisAngle(right, -tiltX), there = back.multiplyScalar((FLAT * 1.04) / (tan * reach));
      camAt.lerp(there, pull); q.slerp(facing(there.clone().negate()), pull);
    }
    camera.position.copy(camAt); camera.quaternion.copy(q);
    // Centre the chart, or the planet, in the space the panels leave free.
    const centre = Math.max(pull, visit);
    shift.set(((insets.right - insets.left) / 2) * centre, ((insets.bottom - insets.top) / 2) * centre);
    camera.setViewOffset(size.w, size.h, shift.x, shift.y, size.w, size.h);
    camera.updateMatrixWorld();

    milky.uniforms.uDim!.value = THREE.MathUtils.lerp(1, 0.3, pull) * (1 - 0.35 * visit);
    starMat.uniforms.uDim!.value = THREE.MathUtils.lerp(1, 0.45, pull);
    const below = visiting && visiting.group.position.y < 6 ? 1 : 0.6; // The ground also thins out when flying up.
    ground.uniforms.uFade!.value = hasGround ? clamp(1 - foldClock * 4, 0, 1) * (1 - 0.7 * Math.max(thin, clamp((-pitch - 0.1) * 4, 0, 1))) * (1 - Math.min(1, visit * 2.5) * below) : 0;
    if (visiting && visit > 0.4) ground.uniforms.uFade!.value = 0;
    land.visible = ground.uniforms.uFade!.value > 0;
    beltMat.uniforms.uSelected!.value = houseOn ?? -9;
    renderer.render(scene, camera);
    write(visit);
  }

  /** Says which planets are out of view and which way to turn for them, nearest first. */
  function tellOffScreen(rows: { g: Globe; p: { x: number; y: number; ok: boolean } }[]) {
    const out: OffScreen = { left: [], right: [], up: [], down: [] }, halfWidth = Math.atan(Math.tan((camera.fov / 2) * RAD) * camera.aspect) / RAD, far = new Map<Planet, number>();
    for (const { g, p } of rows) {
      if (p.ok && p.x > 0 && p.x < size.w && p.y > insets.top && p.y < size.h - insets.bottom) continue;
      const d = tmpDir.copy(g.group.position).normalize(), side = turnTo(yaw / RAD, Math.atan2(d.x, -d.z) / RAD), rise = Math.asin(d.y) / RAD - pitch / RAD;
      const way = Math.abs(side) > halfWidth ? (side < 0 ? "left" : "right") : rise > 0 ? "up" : "down";
      far.set(g.name, way === "left" || way === "right" ? Math.abs(side) : Math.abs(rise)); out[way].push(g.name);
    }
    for (const names of Object.values(out)) names.sort((a, b) => far.get(a)! - far.get(b)!);
    nextUp = out;
    const now = JSON.stringify(out);
    if (now !== offScreen) { offScreen = now; hooks.onOffScreen(out); }
  }

  let flatText = "";
  /** Moves the text to match the picture. */
  function write(visit: number) {
    const taken: { x: number; y: number; w: number; h: number }[] = [], k = size.h / 2 / Math.tan((camera.fov / 2) * RAD), inKundli = foldClock > 0.93, moving = foldClock > 0.02 && !inKundli;
    // Words in the kundli shrink with it, so they never crowd a small chart. A chart unit is FLAT long.
    const side = (2 * FLAT * k) / camera.position.length(), flat = clamp(side * 0.04, 8, 12);
    if (inKundli) { const px = `${flat.toFixed(1)}px`; if (px !== flatText) { flatText = px; layer.style.setProperty("--flat", px); } }
    const skyText = (1 - clamp(foldClock * 8, 0, 1)) * (1 - clamp(visit * 3, 0, 1));
    const rows = globes.map((g) => { const p = project(g.group.position); g.at.set(p.x, p.y); g.seen = p.ok && p.x > -60 && p.y > -60 && p.x < size.w + 60 && p.y < size.h + 60; return { g, p, r: (g.radius / camera.position.distanceTo(g.group.position)) * k }; }).sort((a, b) => a.p.y - b.p.y);
    for (const { g, p, r } of rows) {
      const show = g.seen && !moving && (inKundli || (visit < 0.3 && p.y < size.h - insets.bottom));
      const text = inKundli ? hooks.labels.short(g.name, !!g.goal?.retrograde) : hooks.labels.planet(g.name);
      if (g.label.textContent !== text) g.label.textContent = text;
      g.label.classList.toggle("is-low", !inKundli && hasGround && g.group.position.y < 0);
      g.label.classList.toggle("is-flat", inKundli);
      let y = p.y + r * (g.name === "Rahu" ? 1.25 : 1) + (inKundli ? flat * 0.75 : 16);
      const w = text.length * 7.6 + 14;
      if (show && !inKundli) for (let turn = 0; turn < 6; turn++) { const hit = taken.find((o) => Math.abs(o.x - p.x) < (o.w + w) / 2 && Math.abs(o.y - y) < (o.h + 20) / 2); if (!hit) break; y = hit.y + 21; }
      const drawn = show && (inKundli || y < size.h - insets.bottom + 6);
      if (drawn) taken.push({ x: p.x, y, w, h: 20 });
      put(g.label, p.x, y, drawn ? 1 : 0);
    }
    if (!inKundli && !moving && visit < 0.05) tellOffScreen(rows);
    const clear = (y: number) => y > insets.top - 10 && y < size.h - insets.bottom + 10; // Not behind the controls.
    for (let h = 0; h < 12; h++) {
      const s = project(ringPoint(h, HALF_LAT + 3)), hit = taken.some((o) => Math.abs(o.x - s.x) < o.w / 2 + 40 && Math.abs(o.y - s.y) < 26);
      put(signTags[h]!, s.x, s.y, s.ok && clear(s.y) && !hit ? skyText : 0);
      const [x, y] = signSpot(h), n = project(flatPoint(x, y));
      put(numberTags[h]!, n.x, n.y, inKundli ? 1 : 0);
    }
    const rise = lagnaLon === null ? null : inKundli ? project(flatPoint(0, 0.88)) : project(direction(lagnaLon, 0).multiplyScalar(BELT * 1.5));
    const riseText = inKundli && side < 360 ? hooks.labels.risingShort : hooks.labels.rising;
    if (risingTag.textContent !== riseText) risingTag.textContent = riseText;
    risingTag.classList.toggle("is-flat", inKundli);
    if (rise) put(risingTag, rise.x, rise.y, inKundli ? 1 : rise.ok && clear(rise.y) && !taken.some((o) => Math.abs(o.x - rise.x) < o.w / 2 + 34 && Math.abs(o.y - rise.y) < 22) ? skyText : 0); else put(risingTag, 0, 0, 0);
    compassAt.forEach((d, i) => { const c = project(tmpDir.copy(d).multiplyScalar(100)); put(compassTags[i]!, c.x, c.y, hasGround && c.ok && clear(c.y) ? skyText : 0); });
  }
  let last = performance.now();
  renderer.setAnimationLoop((now) => { if (document.hidden) { last = now; return; } const dt = Math.min(0.05, (now - last) / 1000); last = now; frame(dt); });

  function setBodies(bodies: Body[], instant = false) {
    const byHouse = new Map<number, Body[]>();
    for (const b of bodies) { const h = (b.sign - first + 12) % 12; byHouse.set(h, [...(byHouse.get(h) ?? []), b]); }
    for (const [h, list] of byHouse) slots(h, list.length).forEach((s, i) => globe(list[i]!.name).slotGoal.set(s.x, s.y, s.size));
    for (const b of bodies) { const g = globe(b.name); if (!g.goal || instant) { g.lon = b.lon; g.lat = b.lat; g.slot.copy(g.slotGoal); } g.goal = b; }
  }
  function visitPlanet(name: Planet | null) {
    const g = name ? globe(name) : null;
    goingTo = g;
    if (g) { sharpen(g); if (visitClock === 0) { visiting = g; orbitYaw = orbitPitch = 0; zoom = 1; } spinYaw = spinPitch = 0; }
  }

  return {
    setChart(k) {
      const f: Frame | null = k.frame;
      axes = f ? [vec(f[0]), vec(f[1]), vec(f[2])] : [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)];
      hasGround = !!f; first = k.first; lagnaLon = k.lagna?.lon ?? null;
      beltMat.uniforms.uLagna!.value = k.lagna ? 1 : 0;
      const centre = galaxyAxis(266.405, -28.936), pole = galaxyAxis(192.859, 27.128), side = pole.clone().cross(centre).normalize();
      // vector * matrix in the shader reads the columns as the galaxy's own axes.
      (milky.uniforms.uGalaxy!.value as THREE.Matrix3).set(centre.x, side.x, pole.x, centre.y, side.y, pole.y, centre.z, side.z, pole.z);
      placeStars(); placeBelt(); setBodies(k.natal, true);
      for (let h = 0; h < 12; h++) { const sign = (first + h) % 12; signTags[h]!.replaceChildren(hooks.labels.sign(sign)); if (k.lagna) { const s = document.createElement("small"); s.textContent = hooks.labels.house(h); signTags[h]!.append(s); } numberTags[h]!.textContent = String(sign + 1); }
      goingTo = null; houseOn = null; underground = false; bestView();
    },
    setBodies,
    setMode(m) { mode = m; if (m === "kundli") goingTo = null; spinYaw = spinPitch = glideX = glideY = 0; },
    turn(way) {
      const tall = camera.fov * RAD, wide = 2 * Math.atan(Math.tan(tall / 2) * camera.aspect), name = nextUp[way][0];
      spinYaw = spinPitch = 0; underground = false;
      if (!name) { glideX = way === "left" ? -wide * 0.7 : way === "right" ? wide * 0.7 : 0; glideY = way === "up" ? tall * 0.4 : way === "down" ? -tall * 0.4 : 0; return; }
      const d = globe(name).group.position.clone().normalize(), side = turnTo(yaw / RAD, Math.atan2(d.x, -d.z) / RAD) * RAD;
      underground = hasGround && d.y < 0.17; // The hills stand about ten degrees above the horizon.
      // Aims a little low, so the planet lands in the middle of the space between the controls.
      glideX = side; glideY = clamp(Math.asin(d.y) - ((insets.bottom - insets.top) / 2 / size.h) * tall, -1.45, 1.45) - pitch;
    },
    select({ planet, house }) { if (planet !== undefined) visitPlanet(mode === "sky" ? planet : null); if (house !== undefined) houseOn = house; },
    setInsets(i) { insets = i; },
  };
}
