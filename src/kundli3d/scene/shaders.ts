// All drawing code that runs on the graphics chip.
const NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 17.; a *= .5; } return s; }`;

export const planetVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vN; varying vec3 vEast; varying vec3 vPos;
void main(){
  vUv = uv;
  mat3 m = mat3(modelMatrix);
  vN = normalize(m * normal);
  vEast = m * vec3(normal.z, 0., -normal.x);
  vec4 w = modelMatrix * vec4(position, 1.);
  vPos = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const planetFragment = /* glsl */ `
uniform sampler2D uMap, uNormal; uniform float uBump, uAmbient, uReady; uniform vec3 uLight, uRim, uPlain;
varying vec2 vUv; varying vec3 vN; varying vec3 vEast; varying vec3 vPos;
void main(){
  vec3 n = normalize(vN), view = normalize(cameraPosition - vPos), bumped = n;
  float e = length(vEast);
  if (uBump > 0. && e > .02) {
    float b = uBump * smoothstep(.05, .45, e); // The picture pinches at the poles.
    vec3 east = vEast / e, north = cross(n, east), t = texture2D(uNormal, vUv).xyz * 2. - 1.;
    bumped = normalize(east * t.x * b + north * t.y * b + n * t.z);
  }
  float lit = smoothstep(-.12, 1., dot(bumped, uLight)) * 1.25;
  float edge = pow(1. - max(dot(n, view), 0.), 3.);
  vec3 c = mix(uPlain, texture2D(uMap, vUv).rgb, uReady);
  c = c * (uAmbient + lit) + uRim * edge * (.12 + lit);
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

export const sunFragment = /* glsl */ `
uniform sampler2D uMap; uniform float uTime, uReady; uniform vec3 uPlain;
varying vec2 vUv; varying vec3 vN; varying vec3 vEast; varying vec3 vPos;
void main(){
  float facing = max(dot(normalize(vN), normalize(cameraPosition - vPos)), 0.);
  vec2 drift = vec2(sin(vUv.y * 40. + uTime * .3), cos(vUv.x * 50. + uTime * .25)) * .0022;
  vec3 a = texture2D(uMap, vUv + drift).rgb, b = texture2D(uMap, vec2(vUv.x + .37, 1. - vUv.y) - drift).rgb;
  vec3 c = mix(uPlain, mix(a, b, .5 + .5 * sin(uTime * .12)), uReady) * 1.35;
  c = mix(c * vec3(1., .55, .3), c, smoothstep(0., .55, facing)) + vec3(1., .5, .15) * pow(1. - facing, 3.) * .7;
  gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}`;

/** A flat card that always faces the camera. uGrow is its half width. */
export const cardVertex = /* glsl */ `
uniform float uGrow; varying vec2 vP;
void main(){ vP = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy * uGrow; gl_Position = projectionMatrix * c; }`;

export const glowFragment = /* glsl */ `
uniform float uTime; varying vec2 vP; ${NOISE}
void main(){
  float r = length(vP), a = atan(vP.y, vP.x);
  float rays = .75 + .5 * fbm(vec2(cos(a), sin(a)) * 2.6 + uTime * .05);
  float g = pow(max(1. - r, 0.), 2.6) * rays;
  gl_FragColor = vec4(vec3(1., .56, .2) * g * 1.1, g);
  #include <colorspace_fragment>
}`;

/** Rahu: a black disc with a burning ring. */
export const rahuFragment = /* glsl */ `
uniform float uTime; varying vec2 vP; ${NOISE}
void main(){
  float r = length(vP) * 2.4, a = atan(vP.y, vP.x);
  vec2 d = vec2(cos(a), sin(a));
  float flame = fbm(d * 3.2 + vec2(0., -uTime * .16) + r * 1.4) * .75 + fbm(d * 8. - uTime * .22 + r * 2.) * .4;
  float reach = 1. + .95 * flame * flame * (1. + .45 * d.y);
  float body = 1. - smoothstep(.985, 1.005, r);
  float ring = exp(-pow((r - 1.02) / .035, 2.)) * (1.2 + .8 * d.x);
  float fire = smoothstep(reach, .98, r) * step(.985, r) * flame * 1.7;
  vec3 c = vec3(1., .9, .72) * ring + mix(vec3(.75, .09, .02), vec3(1., .55, .16), clamp(fire * 1.1, 0., 1.)) * fire;
  c += vec3(.5, .1, .04) * exp(-(r - 1.) * 3.) * step(1., r) * .35 * max(0., 1. - r / 2.4);
  float alpha = clamp(body + max(c.r, c.g), 0., 1.) * (1. - smoothstep(2.1, 2.4, r));
  gl_FragColor = vec4(c / max(alpha, .001) * step(.001, alpha), alpha);
  #include <colorspace_fragment>
}`;

/** Ketu: a smoky ember with a tail. */
export const ketuFragment = /* glsl */ `
uniform float uTime; varying vec2 vP; ${NOISE}
void main(){
  vec2 p = vP * 2.6 - vec2(-.5, -.4);
  vec2 q = vec2(p.x * .8 + p.y * .6, -p.x * .6 + p.y * .8); // along the tail, across it
  float along = max(q.x, 0.);
  float sway = (fbm(vec2(q.x * 1.1 - uTime * .22, 3.)) - .5) * along * .9;
  float wide = .5 + along * .34, body = exp(-pow((q.y - sway) / wide, 2.) * 2.2) * smoothstep(-.75, .1, q.x) * smoothstep(3.1, .3, q.x);
  float smoke = fbm(vec2(q.x * 1.6 - uTime * .34, q.y * 2.4) + fbm(q * 2.2 - uTime * .1) * 1.3);
  float tail = body * smoothstep(.28, .8, smoke) * 1.25;
  float r = length(p), core = 1. - smoothstep(.42, .56, r + (smoke - .5) * .16);
  float cracks = pow(1. - abs(fbm(p * 5.5 + 4.) * 2. - 1.), 7.);
  float hot = exp(-r * 2.6);
  vec3 ember = mix(vec3(.05, .032, .04), vec3(1., .33, .07), cracks) * (1. - r * .75) + vec3(.8, .22, .05) * smoothstep(.3, .55, r) * .5;
  vec3 c = mix(mix(vec3(.2, .19, .26), vec3(.9, .27, .07), clamp(hot * 2.4, 0., 1.)), ember, core);
  float alpha = clamp(core + tail * .8 + hot * .3 * (1. - core), 0., 1.) * (1. - smoothstep(.86, 1., length(vP)));
  gl_FragColor = vec4(c, alpha);
  #include <colorspace_fragment>
}`;

export const ringVertex = /* glsl */ `
varying vec3 vLocal; varying vec3 vPos;
void main(){ vLocal = position; vec4 w = modelMatrix * vec4(position, 1.); vPos = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
export const ringFragment = /* glsl */ `
uniform sampler2D uMap; uniform vec3 uLight, uCentre; uniform float uRadius, uReady; varying vec3 vLocal; varying vec3 vPos;
void main(){
  vec4 t = texture2D(uMap, vec2((length(vLocal.xy) - 1.24) / 1.03, .5));
  vec3 rel = vPos - uCentre; float d = dot(rel, uLight);
  float shade = d < 0. ? smoothstep(.92, 1.06, length(rel - uLight * d) / uRadius) : 1.;
  gl_FragColor = vec4(t.rgb * (.12 + .95 * shade), t.a * uReady);
  #include <colorspace_fragment>
}`;

export const domeVertex = /* glsl */ `
varying vec3 vDir;
void main(){ vDir = position; gl_Position = projectionMatrix * viewMatrix * vec4(position * 900. + cameraPosition, 1.); }`;
export const milkyFragment = /* glsl */ `
uniform sampler2D uMap; uniform mat3 uGalaxy; uniform float uDim, uReady; varying vec3 vDir;
void main(){
  vec3 g = normalize(vDir) * uGalaxy;
  vec2 at = vec2(atan(g.y, g.x) / 6.2831853 + .5, asin(clamp(g.z, -1., 1.)) / 3.14159265 + .5);
  gl_FragColor = vec4(texture2D(uMap, at).rgb * uDim * uReady + vec3(.0012, .0017, .004), 1.);
  #include <colorspace_fragment>
}`;
export const groundFragment = /* glsl */ `
uniform sampler2D uMap; uniform float uFade, uReady; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir);
  vec4 t = texture2D(uMap, vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5));
  vec3 c = t.rgb * mix(1., .28, smoothstep(.02, -.5, d.y));
  gl_FragColor = vec4(c, t.a * mix(1., .9, smoothstep(-.05, -.3, d.y)) * uFade * uReady);
  #include <colorspace_fragment>
}`;

export const starVertex = /* glsl */ `
attribute float aMag; attribute vec3 aTint; uniform float uTime, uScale, uDim, uTwinkle; varying vec3 vTint; varying float vA;
void main(){
  float power = pow(10., -.13 * aMag);
  float tw = 1. + uTwinkle * .22 * sin(uTime * (1.3 + fract(aMag * 7.3) * 2.) + position.x * 90.);
  vTint = aTint; vA = clamp(.3 + power * 1.3, 0., 1.) * uDim * tw;
  gl_Position = projectionMatrix * viewMatrix * vec4(position * 850. + cameraPosition, 1.);
  gl_PointSize = (1.7 + 5.6 * power) * uScale;
}`;
export const starFragment = /* glsl */ `
varying vec3 vTint; varying float vA;
void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 4.5) * vA * (1. - smoothstep(.8, 1., r)); gl_FragColor = vec4(vTint, a); }`;

/** The zodiac strip, whose twelve signs fold into the twelve houses of the kundli. */
export const beltVertex = /* glsl */ `
attribute vec2 aFlat; attribute float aHouse; uniform float uFold, uSize; uniform vec3 uRight, uUp; varying vec2 vUv; varying float vHouse, vF;
float ease(float t){ t = clamp(t, 0., 1.); return t * t * t * (t * (t * 6. - 15.) + 10.); }
void main(){
  vF = ease(uFold * 1.45 - aHouse * .0375);
  vUv = uv; vHouse = aHouse;
  vec3 flatAt = (uRight * aFlat.x + uUp * aFlat.y) * uSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(mix(position, flatAt, vF), 1.);
}`;
export const beltFragment = /* glsl */ `
uniform float uSelected, uHover, uLagna, uFold; varying vec2 vUv; varying float vHouse, vF;
void main(){
  vec2 near = min(vUv, 1. - vUv), w = fwidth(vUv);
  float line = 1. - smoothstep(.6, 1.7, min(near.x / max(w.x, 1e-5), near.y / max(w.y, 1e-5)));
  float house = floor(vHouse + .5), on = 1. - step(.5, abs(house - uSelected)), over = 1. - step(.5, abs(house - uHover));
  float first = uLagna * (1. - step(.5, house));
  vec3 ivory = vec3(.86, .82, .7), blue = vec3(.02, .3, 1.);
  float fill = mix(.035 + .035 * mod(house, 2.), .03, vF) + on * .16 + over * .05 + first * .05;
  vec3 c = mix(mix(ivory, blue, max(on, first * .8)) * .9, vec3(.008, .012, .026), vF * (1. - .55 * on) * (1. - .16 * first));
  float a = mix(fill, .78, vF);
  c = mix(c, ivory, line); a = max(a, line * mix(.42, .85, vF));
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;
