// world.js - what the endless world looks like: ground, road, water, sky, the globe and splashes. The shapes come from sim.js.
import * as THREE from 'three';
import { PLACE, ORIGIN, WATER, ROAD, RUNWAY, PAD, PAD2, PAD3, STRIP2, HPAD, TILE, RES, STRIP, R_EARTH, WAVES, groundYw, roadY, tileHeights, isBridge, bumpsIn, toLatLon, hash, vnoise, setOcean, clearHeights, forest, clearGround, setLand, region, baseYw, craterD, craters, scar, crTouch, FINE, between, tileN } from './sim.js';
import { N, C, update as climate } from './climate.js';
import * as Nature from './nature.js';
export { N, C, Nature };
import { frame, setFrame, EDGE, MOON_DIR } from './fly.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const touch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(pointer: fine)').matches);
const roadYw = (z) => roadY(z - ORIGIN.z);
const R_KM = R_EARTH / 1000, R_MOON = 1737.4, FAR_KM = 384400;
const HORIZON = new THREE.Color(0.5, 0.72, 0.98), ZENITH = new THREE.Color(0.055, 0.22, 0.72), FAIR = [HORIZON.clone(), ZENITH.clone()], GREY = [new THREE.Color(0.4, 0.45, 0.52), new THREE.Color(0.24, 0.285, 0.35)], DARK = [new THREE.Color(0.17, 0.2, 0.25), new THREE.Color(0.055, 0.068, 0.095)];
export const U = { time: { value: 0 }, detail: { value: 1 }, high: { value: 0 }, moon: { value: 0 }, fade: { value: 1 }, sun: { value: new THREE.Vector3(-0.46, 0.82, -0.32).normalize() }, phase: { value: WAVES.map(() => 0) }, rip: { value: [...Array(8)].map(() => new THREE.Vector4(0, 0, -99, 0)) } };
const SUN_HOME = U.sun.value.clone();

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h); return c; }
function tex(c, repeat = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/* ---------- textures drawn by code ---------- */
function grassTexture() {      // thousands of little blades, light over dark, that tile without a seam
  const S = 1024;
  return tex(canvas(S, S, (g) => {
    g.fillStyle = '#33481d'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + Math.random() * 60},${50 + Math.random() * 50},${20 + Math.random() * 20},0.25)`; const x = Math.random() * S, y = Math.random() * S, r = 6 + Math.random() * 26; for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox + r < 0 || x + ox - r > S || y + oy + r < 0 || y + oy - r > S) continue; g.beginPath(); g.arc(x + ox, y + oy, r, 0, 7); g.fill(); } }
    const n = 26000; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const k = i / n, x = Math.random() * S, y = Math.random() * S, a = Math.random() * 6.28, l = 9 + Math.random() * 20, dry = Math.random() < 0.09, b = 0.55 + 0.6 * k + Math.random() * 0.25;
      g.strokeStyle = dry ? `rgb(${150 * b},${138 * b},${74 * b})` : `rgb(${(70 + Math.random() * 32) * b},${(112 + Math.random() * 26) * b},${(34 + Math.random() * 20) * b})`; g.lineWidth = 1 + Math.random() * 1.7;
      const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l, bx = Math.cos(a + 1.57) * l * 0.2, by = Math.sin(a + 1.57) * l * 0.2;
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (x + ox < -32 || x + ox > S + 32 || y + oy < -32 || y + oy > S + 32) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo((x + x2) / 2 + bx + ox, (y + y2) / 2 + by + oy, x2 + ox, y2 + oy); g.stroke(); }
    }
  }));
}
function sandTexture() {
  return tex(canvas(512, 512, (g, w, h) => {
    const im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const rip = 7 * Math.sin((y + 9 * Math.sin(x / w * 12.566)) / h * 6.283 * 14), n = (Math.random() - 0.5) * 34, i = (y * w + x) * 4; d[i] = 214 + rip + n; d[i + 1] = 190 + rip + n; d[i + 2] = 142 + rip + n * 0.9; d[i + 3] = 255; }
    g.putImageData(im, 0, 0);
  }));
}

/* ---------- ground ---------- */
let LAND = null;
function readPixels(img, w, h) { return canvas(w, h, (g) => g.drawImage(img, 0, 0, w, h)).getContext('2d').getImageData(0, 0, w, h).data; }
const _c = [0, 0, 0];
function landColour(x, z) {      // the Earth map's own colour for this place (0-255)
  if (!LAND) { _c[0] = 94; _c[1] = 122; _c[2] = 70; return _c; }
  const { w, h, d } = LAND, g = toLatLon(x, z), u = (g.lon + 180) / 360 * w - 0.5, v = Math.min(h - 1.001, Math.max(0, (90 - g.lat) / 180 * h - 0.5));
  const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, a = ((iu % w) + w) % w, b = (a + 1) % w;
  for (let k = 0; k < 3; k++) { const p = (iv * w + a) * 4 + k, q = (iv * w + b) * 4 + k, W = w * 4; _c[k] = (d[p] * (1 - fu) + d[q] * fu) * (1 - fv) + (d[p + W] * (1 - fu) + d[q + W] * fu) * fv; }
  return _c;
}
const dryness = (c) => Math.min(1, Math.max(0, (c[0] - c[1] - 2) / 26)), iciness = (c) => ss(150, 200, Math.min(c[0], c[1], c[2]));

const groundMat = new THREE.MeshStandardMaterial({ roughness: 0.96, metalness: 0, envMapIntensity: 0.35 });
let grassTex, sandTex;
function setupGround() {
  grassTex = grassTexture(); sandTex = sandTexture();
  groundMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uGrass: { value: grassTex }, uSand: { value: sandTex }, uDetail: U.detail, uHigh: U.high, uFade: U.fade, uMoon: U.moon, uAut: N.autumn, uSnow: N.snow, uSpr: N.spring, uWet: N.wet });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aEarth; attribute vec4 aMix; attribute vec4 aScar; varying vec2 vScar; varying vec4 vEarth4; varying vec4 vMix; varying vec2 vG;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vEarth4 = aEarth; vMix = aMix; vScar = aScar.xy; vG = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uGrass, uSand; uniform float uDetail, uHigh, uFade, uMoon, uAut, uSnow, uSpr, uWet; varying vec4 vEarth4; varying vec4 vMix; varying vec2 vG; varying vec2 vScar;`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      if (uFade < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;`)
      .replace('#include <map_fragment>', `
      vec3 gA = texture2D(uGrass, vG / 4.0).rgb, gB = texture2D(uGrass, vG.yx / 20.0 + 0.37).rgb, gC = texture2D(uGrass, vG / 100.0).rgb;
      vec3 vEarth = vEarth4.rgb; float wood = vEarth4.a; vec3 avg = vec3(0.075, 0.150, 0.026);
      float near = uDetail * (1.0 - smoothstep(60.0, 260.0, vViewPosition.z));
      vec3 grass = mix(mix(gC, gB, 0.6) * 0.55 + avg * 0.45, gA, near * 0.8);
      grass *= 0.72 + vMix.w * 0.62; grass.r *= 0.85 + vMix.w * 0.4;
      vec3 litter = mix(vec3(0.12, 0.085, 0.04), vec3(0.34, 0.15, 0.03), smoothstep(0.1, 0.26, gA.g) * uAut) * (0.6 + 3.0 * gB.g); float under = wood * (0.45 + 0.4 * uAut); grass = mix(grass * mix(1.0, 0.8, wood), litter, under * mix(0.55, 1.0, near));
      grass = mix(grass, grass * vec3(1.15, 1.3, 0.9), uSpr * 0.6); grass = mix(grass, dot(grass, vec3(0.3, 0.6, 0.1)) * vec3(1.75, 1.3, 0.5), uAut * 0.6);
      vec3 sandy = texture2D(uSand, vG / 5.0).rgb * mix(1.0, 0.92 + 0.16 * vMix.w, 1.0);
      vec3 dry = mix(sandy, vEarth * 1.5, 0.45) * (0.8 + 0.35 * vMix.w);
      vec3 col = mix(grass, dry, vMix.y); col = mix(col, vec3(0.86, 0.9, 0.95), vMix.z);
      col = mix(col, vEarth * vec3(0.8, 1.0, 0.62), uHigh * (1.0 - vMix.z)); col = mix(col, col * vec3(1.5, 1.0, 0.55), uHigh * uAut * wood * 0.6);
      col = mix(col, sandy, smoothstep(0.35, 0.65, vMix.x + (gB.g - 0.15) * 0.8));
      col *= 1.0 - 0.32 * uWet * (1.0 - uHigh); float sn = smoothstep(0.0, 0.4, uSnow * 1.45 - (1.0 - vMix.w) * 0.4 - (0.3 - gA.g) * 0.7 * near) * (1.0 - vMix.y * 0.8) * (1.0 - 0.7 * smoothstep(0.5, 1.0, vMix.x)); col = mix(col, vec3(0.74, 0.79, 0.87) * (0.9 + 0.5 * (gA.g - 0.14) * near), sn);
      float sc = 0.0; if (vScar.x + vScar.y > 0.004) {      // fresh soil thrown out of a crater, and scorch marks
        float g1 = texture2D(uGrass, vG.yx / 2.3).g / 0.15, g2 = texture2D(uGrass, vG / 9.0 + 0.21).g / 0.15, g3 = gB.g / 0.15, gr = mix(1.0, g1, near) * 0.5; sc = smoothstep(0.3, 0.62, vScar.x + (g3 - 1.0) * 0.22 + (g1 - 1.0) * 0.1 * near);
        vec3 soil = mix(vec3(0.118, 0.077, 0.044), dry * 0.75, vMix.y * 0.85) * (0.2 + 0.42 * mix(1.0, g1, near) + 0.26 * g2 + 0.2 * g3) * (1.0 - 0.3 * uWet); col = mix(col, soil, sc); col = mix(col, vec3(0.016, 0.014, 0.013) * (0.6 + 1.0 * gr), clamp(vScar.y * (0.75 + 0.9 * (gB.g - 0.1)), 0.0, 0.92)); }
      vec3 dust = vec3(0.17, 0.168, 0.165) * (0.62 + 0.8 * vMix.w) * (0.45 + dot(texture2D(uSand, vG.yx / 4.0).rgb, vec3(0.55)) * mix(0.6, 1.0, near)) * (0.6 + dot(texture2D(uSand, vG / 50.0).rgb, vec3(0.45)));
      dust *= 1.0 + 0.75 * sc; dust *= 1.0 - 0.6 * vScar.y; diffuseColor.rgb = mix(col, dust, uMoon);`);
  };
}
// a hole in the tarmac: the road, the runway and the round pad are flat sheets on the ground, so the part over a crater is simply left out, with a ragged edge
const HOLES = touch ? 6 : 12, uHn = { value: 0 }, uHa = { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }, uHb = { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) }; let holeNo = 0;
export function holes(m) {
  const was = m.onBeforeCompile, id = 'hole' + holeNo++; m.customProgramCacheKey = () => id; m.onBeforeCompile = (s, r) => {
    was.call(m, s, r); Object.assign(s.uniforms, { uHn, uHa, uHb }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHw;').replace('#include <project_vertex>', '#include <project_vertex>\n vHw = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform int uHn; uniform vec4 uHa[${HOLES}], uHb[${HOLES}]; varying vec3 vHw;`).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      for (int i = 0; i < ${HOLES}; i++) { if (i >= uHn) break; vec4 a = uHa[i], b = uHb[i]; vec2 d = vHw.xz - a.xy; if (max(abs(d.x), abs(d.y)) > a.z * b.y * 1.3) continue; float sa = sin(b.x), ca = cos(b.x), u = (d.x * sa + d.y * ca) / b.y, w = d.x * ca - d.y * sa, q = atan(u, w), t = length(vec2(u, w)) / (a.z * (1.0 + 0.07 * sin(2.0 * q + b.z) + 0.055 * sin(3.0 * q + b.w) + 0.04 * sin(5.0 * q + a.w)));
        vec2 g = floor(vHw.xz * 2.2 + 0.5); float jag = fract(sin(dot(g - floor(a.xy * 2.2), vec2(12.99, 78.2))) * 43758.5); if (t < 0.99 + 0.04 * jag) discard; }`);
  }; return m;
}
function setHoles() { let n = 0; if (!PLACE.moon) for (let i = CRn.length - 1; i >= 0 && n < HOLES; i--) { const c = CRn[i]; uHa.value[n].set(c.x - ORIGIN.x, c.z - ORIGIN.z, c.R, c.p[2]); uHb.value[n++].set(c.a, c.s, c.p[0], c.p[1]); } uHn.value = n; }
let CRn = [];
// a new crater, or one that has been filled in: draw every square it touches again, right now
export function dent(c) {
  CRn = PLACE.moon ? [] : craters().filter((q) => (q.x + q.R * 2 > ROAD.right && q.x - q.R * 2 < ROAD.left) || (Math.abs(q.x - RUNWAY.x) < RUNWAY.half + q.R * 2) || Math.abs(q.x - STRIP2.x) < STRIP2.half + q.R * 2 || Math.hypot(q.x - HPAD.x, q.z - HPAD.z) < HPAD.r + q.R * 2 || Math.hypot(q.x - PAD3.x, q.z - PAD3.z) < 200 + q.R * 2);
  for (const [k, nd] of nodes) { const z = TILE * 2 ** nd.L; if (nd.L > 6 || c.x + c.reach < nd.x0 || c.x - c.reach > nd.x0 + z || c.z + c.reach < nd.z0 || c.z - c.reach > nd.z0 + z) continue; if (frameNo - nd.used > 2 && !drawn.has(nd)) { freeNode(nd); nodes.delete(k); continue; } const q = buildNode(nd.L, Math.round(nd.x0 / z), Math.round(nd.z0 / z)); q.mesh.visible = false; freeNode(nd); nodes.set(k, q); drawn.delete(nd); }
  if (!PLACE.moon && c.x + c.reach > ROAD.right && c.x - c.reach < ROAD.left) for (const [i, q] of strips) if (c.z + c.reach > i * STRIP && c.z - c.reach < (i + 1) * STRIP) { freeStrip(q); const n = buildStrip(i); strips.set(i, n); roadGroup.add(n.g); }
  tuftAt.x = 1e9; Nature.forget();
}
// earth and stones thrown out in a cone, a wall of dust, and nothing but falling stones where there is no air
export function ejecta(x, y, z, R, vx, vz, fire) {
  const mo = PLACE.moon, g = mo ? 1.62 : 9.8, n = Math.min(touch ? 170 : 620, 60 + R * 60), c = mo ? [0.4, 0.395, 0.385] : [0.12, 0.08, 0.045], sp = Math.hypot(vx, vz) || 1, lean = Math.min(0.75, sp / 160);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, el = 0.7 + Math.random() * 0.55, v = Math.sqrt(g * R * (0.7 + 5.5 * Math.random() ** 2.2)), r = R * (0.25 + 0.6 * Math.random()), k = 0.6 + 0.8 * Math.random(), h = Math.cos(el) * v; puff(x + Math.cos(a) * r, y + 0.3, z + Math.sin(a) * r, Math.cos(a) * h + vx / sp * h * lean, Math.sin(el) * v, Math.sin(a) * h + vz / sp * h * lean, 2.2 * Math.sin(el) * v / g + 0.4, (0.1 + 0.05 * Math.sqrt(R)) * (0.6 + 2 * Math.random() ** 3), 0.1, c[0] * k, c[1] * k, c[2] * k, 1, g, mo ? 0 : 0.12, y - 1.5); }
  if (mo) return; const m = Math.min(touch ? 26 : 80, 14 + R * 5); for (let i = 0; i < m; i++) { const a = Math.random() * 6.283, o = Math.random(), s = 2 + Math.sqrt(R) * 3.6 * o; puff(x + Math.cos(a) * R * o, y + R * 0.25 * Math.random(), z + Math.sin(a) * R * o, Math.cos(a) * s + vx * 0.08, (1 - o) * Math.sqrt(R) * 4.5 + 1, Math.sin(a) * s + vz * 0.08, 5 + 5 * Math.random() + Math.sqrt(R), R * 0.45 + 0.6, R * 1.5 + 3, ...(fire && i % 3 === 0 ? [0.1, 0.09, 0.085] : [0.3, 0.235, 0.16]), 0.42, -0.25, 0.7); }
}
const nodes = new Map(), drawn = new Set(); let queue = [], groundGroup, frameNo = 0;
const SEG = touch ? 25 : 40, SPLIT = touch ? 1.05 : 1.35, TOP = 10;
const _sc = [0, 0];
function buildNode(L, ix, iz) {
  const size = TILE * 2 ** L; let n = L === 0 ? TILE / RES : SEG, s = size / n; const x0 = ix * size, z0 = iz * size, w = n + 3, H = new Float32Array(w * w), hit = craters().length > 0 && L < 7 && crTouch(x0, z0, size);
  const tile = L === 0 && !hit ? tileHeights(ix, iz) : null;
  for (let i = -1; i <= n + 1; i++) for (let j = -1; j <= n + 1; j++) H[(i + 1) * w + j + 1] = tile && i >= 0 && j >= 0 && i <= n && j <= n ? tile[i * (n + 1) + j] : baseYw(x0 + i * s, z0 + j * s, L === 0 ? 0 : s);
  let N = (n + 1) * (n + 1), sk = 4 * n, tot = N + sk, pos = new Float32Array(tot * 3), nor = new Int8Array(tot * 4), ear = new Uint8Array(tot * 4), mix = new Uint8Array(tot * 4), dep = new Float32Array(N), sca = null; const idx = [];
  let mn = 1e9, mx = -1e9, k = 0; const c = [0, 0, 0]; const corners = []; for (const [a, b] of [[0, 0], [size, 0], [0, size], [size, size]]) corners.push(landColour(x0 + a, z0 + b).slice());
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++, k++) {
    const q = (i + 1) * w + j + 1, h = H[q], x = x0 + i * s, z = z0 + j * s; mn = Math.min(mn, h); mx = Math.max(mx, h);
    pos[k * 3] = i * s; pos[k * 3 + 1] = h; pos[k * 3 + 2] = j * s; dep[k] = WATER - h;
    let nx = (H[q - w] - H[q + w]) / (2 * s), nz = (H[q - 1] - H[q + 1]) / (2 * s); const l = 127 / Math.sqrt(nx * nx + 1 + nz * nz); nor[k * 4] = nx * l; nor[k * 4 + 1] = l; nor[k * 4 + 2] = nz * l;
    if (L > 6) { const e = landColour(x, z); c[0] = e[0]; c[1] = e[1]; c[2] = e[2]; } else { const u = i / n, v = j / n; for (let m = 0; m < 3; m++) c[m] = (corners[0][m] * (1 - u) + corners[1][m] * u) * (1 - v) + (corners[2][m] * (1 - u) + corners[3][m] * u) * v; }
    const G = PLACE.moon ? { wet: 0 } : region(x, z); for (let m = 0; m < 3; m++) ear[k * 4 + m] = 255 * Math.pow(c[m] / 255, 2.2); ear[k * 4 + 3] = PLACE.moon || c[0] - c[1] > 14 || h < WATER + 1.5 || clearGround(x, z, 8) ? 0 : 255 * Math.max(forest(x, z), 0.75 * G.wet);
    mix[k * 4] = 255 * (1 - ss(WATER + 0.7, WATER + 1.7, h)) * (1 - 0.85 * G.wet); mix[k * 4 + 1] = 255 * dryness(c); mix[k * 4 + 2] = 255 * iciness(c);
    mix[k * 4 + 3] = 255 * (0.6 * vnoise(x / 90, z / 90, 8) + 0.4 * vnoise(x / 21, z / 21, 9));
  }
  if (hit) {      // measure again on a finer grid, on top of the same old ground
    const f = L > 3 ? 1 : FINE, n1 = n * f, s1 = s / f, w1 = n1 + 3, N1 = (n1 + 1) * (n1 + 1), H1 = new Float32Array(w1 * w1), P1 = new Float32Array((N1 + 4 * n1) * 3), R1 = new Int8Array((N1 + 4 * n1) * 4), E1 = new Uint8Array((N1 + 4 * n1) * 4), M1 = new Uint8Array((N1 + 4 * n1) * 4), D1 = new Float32Array(N1); sca = new Uint8Array((N1 + 4 * n1) * 4); mn = 1e9; mx = -1e9;
    for (let i = -1; i <= n1 + 1; i++) for (let j = -1; j <= n1 + 1; j++) H1[(i + 1) * w1 + j + 1] = between(H, w, i / f + 1, j / f + 1) + craterD(x0 + i * s1, z0 + j * s1);
    for (let i = 0, k = 0; i <= n1; i++) for (let j = 0; j <= n1; j++, k++) {
      const q = (i + 1) * w1 + j + 1, h = H1[q]; mn = Math.min(mn, h); mx = Math.max(mx, h); P1[k * 3] = i * s1; P1[k * 3 + 1] = h; P1[k * 3 + 2] = j * s1; D1[k] = WATER - h; const nx = (H1[q - w1] - H1[q + w1]) / (2 * s1), nz = (H1[q - 1] - H1[q + 1]) / (2 * s1), l = 127 / Math.sqrt(nx * nx + 1 + nz * nz); R1[k * 4] = nx * l; R1[k * 4 + 1] = l; R1[k * 4 + 2] = nz * l;
      const u = Math.min(n - 1, Math.floor(i / f)), v = Math.min(n - 1, Math.floor(j / f)), a = i / f - u, b = j / f - v, c0 = (u * (n + 1) + v) * 4, c1 = c0 + (n + 1) * 4; for (let m = 0; m < 4; m++) { E1[k * 4 + m] = (ear[c0 + m] * (1 - b) + ear[c0 + 4 + m] * b) * (1 - a) + (ear[c1 + m] * (1 - b) + ear[c1 + 4 + m] * b) * a; M1[k * 4 + m] = (mix[c0 + m] * (1 - b) + mix[c0 + 4 + m] * b) * (1 - a) + (mix[c1 + m] * (1 - b) + mix[c1 + 4 + m] * b) * a; }
      scar(x0 + i * s1, z0 + j * s1, _sc); sca[k * 4] = 255 * _sc[0]; sca[k * 4 + 1] = 255 * _sc[1];
    }
    n = n1; s = s1; N = N1; sk = 4 * n; tot = N + sk; pos = P1; nor = R1; ear = E1; mix = M1; dep = D1;
  }
  const at = (i, j) => i * (n + 1) + j; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = a + 1, d = at(i + 1, j), e = d + 1; idx.push(a, b, d, b, e, d); }
  // a skirt hanging from the edge hides the hairline gaps between big and small squares
  const ring = []; for (let i = 0; i < n; i++) ring.push(at(i, 0)); for (let j = 0; j < n; j++) ring.push(at(n, j)); for (let i = n; i > 0; i--) ring.push(at(i, n)); for (let j = n; j > 0; j--) ring.push(at(0, j));
  const drop = 0.6 + s * 0.16; ring.forEach((a, r) => { const b = N + r; for (let m = 0; m < 3; m++) pos[b * 3 + m] = pos[a * 3 + m]; pos[b * 3 + 1] -= drop; for (let m = 0; m < 4; m++) { nor[b * 4 + m] = nor[a * 4 + m]; ear[b * 4 + m] = ear[a * 4 + m]; mix[b * 4 + m] = mix[a * 4 + m]; if (sca) sca[b * 4 + m] = sca[a * 4 + m]; } });
  ring.forEach((a, r) => { const a2 = ring[(r + 1) % sk], b = N + r, b2 = N + (r + 1) % sk; idx.push(a, a2, b, a2, b2, b); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aEarth', new THREE.BufferAttribute(ear, 4, true)); g.setAttribute('aMix', new THREE.BufferAttribute(mix, 4, true)); g.setIndex(idx); if (sca) g.setAttribute('aScar', new THREE.BufferAttribute(sca, 4, true));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, (mn + mx) / 2, size / 2), Math.hypot(size * 0.708, (mx - mn) / 2 + drop));
  const mesh = new THREE.Mesh(g, groundMat); mesh.receiveShadow = L < 2; mesh.visible = false; groundGroup.add(mesh);
  let water = null;
  if (mn < WATER + 0.2 && !PLACE.moon) {
    const wi = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = at(i, j), b = a + 1, d = at(i + 1, j), e = d + 1; if (Math.max(dep[a], dep[b], dep[d], dep[e]) > -0.25) wi.push(a, b, d, b, e, d); }
    if (wi.length) {
      const wp = new Float32Array(N * 3); for (let i = 0; i < N; i++) { wp[i * 3] = pos[i * 3]; wp[i * 3 + 1] = WATER; wp[i * 3 + 2] = pos[i * 3 + 2]; }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3)); wg.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); wg.setIndex(wi); wg.boundingSphere = new THREE.Sphere(new THREE.Vector3(size / 2, WATER, size / 2), size * 0.72);
      water = new THREE.Mesh(wg, waterMat); water.visible = false; water.renderOrder = 1; groundGroup.add(water);
    }
  }
  return { L, x0, z0, mesh, water, used: frameNo };
}
function freeNode(nd) { groundGroup.remove(nd.mesh); nd.mesh.geometry.dispose(); if (nd.water) { groundGroup.remove(nd.water); nd.water.geometry.dispose(); } }
const cam = { x: 0, y: 0, z: 0 };
function visit(L, ix, iz, far) {      // draws this square, or its four smaller ones once they are all ready
  const size = TILE * 2 ** L, cx = Math.max(Math.abs(cam.x - (ix + 0.5) * size) - size / 2, 0), cz = Math.max(Math.abs(cam.z - (iz + 0.5) * size) - size / 2, 0), d = Math.hypot(cx, cz, cam.y);
  if (Math.hypot(cx, cz) > far) return true;
  const key = L + '/' + ix + '/' + iz, nd = nodes.get(key);
  if (L > 0 && d < size * SPLIT * 0.5) {
    const mark = drawn.size, had = [...drawn]; let ok = true;
    for (let k = 0; k < 4; k++) if (!visit(L - 1, ix * 2 + (k & 1), iz * 2 + (k >> 1), far)) ok = false;
    if (ok || !nd) { if (nd) nd.used = frameNo; else if (!ok) queue.push([d - size, L, ix, iz, key]); return ok; }
    if (drawn.size !== mark) { drawn.clear(); for (const q of had) drawn.add(q); }
  }
  if (!nd) { queue.push([d - size * 0.2, L, ix, iz, key]); return false; }
  nd.used = frameNo; drawn.add(nd); return true;
}
function updateGround(far, budgetMs) {
  frameNo++; drawn.clear(); queue = [];
  const S = TILE * 2 ** TOP, f = (v) => Math.floor(v / S);
  for (let i = f(cam.x - far); i <= f(cam.x + far); i++) for (let j = f(cam.z - far); j <= f(cam.z + far); j++) visit(TOP, i, j, far);
  for (const nd of nodes.values()) nd.mesh.visible = false, nd.water && (nd.water.visible = false);
  for (const nd of drawn) { nd.mesh.visible = true; nd.mesh.position.set(nd.x0 - ORIGIN.x, 0, nd.z0 - ORIGIN.z); if (nd.water) { nd.water.visible = true; nd.water.position.copy(nd.mesh.position); } }
  if (queue.length) { queue.sort((a, b) => a[0] - b[0]); const t = performance.now(); for (const [, L, ix, iz, key] of queue) { if (!nodes.has(key)) nodes.set(key, buildNode(L, ix, iz)); if (performance.now() - t > budgetMs) break; } }
  if (frameNo % 40 === 0) for (const [k, nd] of nodes) if (frameNo - nd.used > 150) { freeNode(nd); nodes.delete(k); }
  return queue.length;
}

/* ---------- water ---------- */
const waveSum = `float waves(vec2 p, out vec2 g) { float y = 0.0; g = vec2(0.0); ${WAVES.map(([a, b, , h], i) => `{ float q = ${a.toFixed(4)} * p.x + ${b.toFixed(4)} * p.y + uPhase[${i}]; y += ${h.toFixed(4)} * sin(q); g += ${h.toFixed(4)} * cos(q) * vec2(${a.toFixed(4)}, ${b.toFixed(4)}); }`).join(' ')} return y; }
  float rings(vec2 p, out vec2 g) { float y = 0.0; g = vec2(0.0); for (int i = 0; i < 8; i++) { float t = uTime - uRip[i].z; if (t < 0.0 || t > 9.0 || uRip[i].w <= 0.0) continue; vec2 d = p - uRip[i].xy; float r = length(d) + 0.01, f = 2.2 + uRip[i].w * 1.3, e = r - t * f, L = 1.4 + uRip[i].w * 0.7, a = uRip[i].w * 0.22 * exp(-t * 0.55) * exp(-e * e / (L * L * 7.0)); y += a * cos(e * 6.283 / L); g += -a * 6.283 / L * sin(e * 6.283 / L) * d / r; } return y; }`;
const waterMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uSky: { value: HORIZON }, uZen: { value: ZENITH } }]),
  vertexShader: `#include <common>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    attribute float aDepth; varying float vD; varying vec3 vP; uniform float uPhase[${WAVES.length}]; uniform float uTime; uniform vec4 uRip[8]; ${waveSum}
    void main() { vD = aDepth; vec4 w = modelMatrix * vec4(position, 1.0); float far = 1.0 - smoothstep(150.0, 420.0, distance(w.xyz, cameraPosition)); vec2 g; w.y += (waves(w.xz, g) * smoothstep(-0.2, 1.2, aDepth) + rings(w.xz, g)) * far; vP = w.xyz;
      vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <logdepthbuf_vertex>
      #include <fog_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    varying float vD; varying vec3 vP; uniform float uPhase[${WAVES.length}], uTime, uHigh, uFade; uniform vec4 uRip[8]; uniform vec3 uSun, uSky, uZen; ${waveSum}
    float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
    void main() {
      #include <logdepthbuf_fragment>
      if (uFade < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > uFade) discard;
      if (vD < -0.2) discard;
      vec3 V = normalize(cameraPosition - vP); float dist = length(cameraPosition - vP), nr = 1.0 / (1.0 + dist * 0.012);
      vec2 g, r; waves(vP.xz, g); rings(vP.xz, r);
      vec2 q = vP.xz * 0.9, s = vec2(uTime * 0.35, uTime * 0.22); float e = 0.25; vec2 fine = vec2(n2(q + s + vec2(e, 0)) - n2(q + s - vec2(e, 0)), n2(q + s + vec2(0, e)) - n2(q + s - vec2(0, e))) + 0.6 * vec2(n2(q * 2.3 - s * 1.7 + vec2(e, 0)) - n2(q * 2.3 - s * 1.7 - vec2(e, 0)), n2(q * 2.3 - s * 1.7 + vec2(0, e)) - n2(q * 2.3 - s * 1.7 - vec2(0, e)));
      vec3 N = normalize(vec3(-(g.x * 1.6 + fine.x * 0.22) * nr - r.x, 1.0, -(g.y * 1.6 + fine.y * 0.22) * nr - r.y));
      float fr = 0.02 + 0.98 * pow(1.0 - max(dot(N, V), 0.0), 5.0); vec3 R = reflect(-V, N); R.y = abs(R.y);
      vec3 sky = mix(uSky, uZen, smoothstep(0.0, 0.6, R.y));
      float d = max(vD, 0.0); vec3 deep = vec3(0.004, 0.055, 0.115), shal = vec3(0.05, 0.27, 0.27); vec3 body = mix(shal, deep, 1.0 - exp(-d * 0.42)) * (0.75 + 0.35 * uSun.y);
      vec3 c = mix(body, sky, min(fr, 0.85)); c += vec3(1.0, 0.93, 0.8) * pow(max(dot(R, uSun), 0.0), 260.0) * 5.0 * nr;
      float f1 = n2(vP.xz * 1.7 + s * 2.0) * 0.6 + n2(vP.xz * 4.1 - s * 3.0) * 0.4, shore = smoothstep(0.55, 0.0, vD + 0.18 * sin(uTime * 0.9 + n2(vP.xz * 0.2) * 9.0)); float foam = shore * smoothstep(0.38, 0.62, f1 + shore * 0.25) * (1.0 - smoothstep(120.0, 400.0, dist)) + 0.8 * smoothstep(0.55, 1.6, length(r)) * smoothstep(0.42, 0.72, f1);
      c = mix(c, vec3(0.9, 0.95, 0.97), clamp(foam, 0.0, 0.9)); c = mix(c, vec3(0.006, 0.085, 0.24), uHigh * 0.85);
      float a = mix(0.42, 0.97, 1.0 - exp(-d * 0.75)); a = max(a, fr); a = max(a, foam); a = max(a, uHigh); a *= smoothstep(-0.2, 0.06, vD);
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
Object.assign(waterMat.uniforms, { uTime: U.time, uPhase: U.phase, uRip: U.rip, uSun: U.sun, uHigh: U.high, uFade: U.fade });
// the built-in materials mix the fog in before the final colour step, so do it the same way here
waterMat.fragmentShader = waterMat.fragmentShader.replace(/#include <tonemapping_fragment>\s+#include <colorspace_fragment>\s+#include <fog_fragment>/, '#include <tonemapping_fragment>\n#include <colorspace_fragment>\n#include <fog_fragment>');
let ripNo = 0; const rips = [...Array(8)].map(() => ({ x: 0, z: 0 }));
export function ripple(x, z, strength) { const i = ripNo++ % 8; rips[i].x = x + ORIGIN.x; rips[i].z = z + ORIGIN.z; U.rip.value[i].z = U.time.value; U.rip.value[i].w = strength; }

/* ---------- road, runway, launch pad ---------- */
const strips = new Map(); let roadGroup, roadMat, concrete, steel, boardMat;
const bridgeBits = [];
function roadTexture() {
  const W = 1024, H = 512, w = ROAD.left - ROAD.right, px = W / w, pz = H / 24, X = (x) => (x - ROAD.right) * px;
  return tex(canvas(W, H, (g) => {
    g.fillStyle = '#3b3e43'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#8c8d88'; g.fillRect(X(ROAD.fast + ROAD.fastHalf), 0, X(-ROAD.halfW) - X(ROAD.fast + ROAD.fastHalf), H);      // the strip between the two roads
    g.fillStyle = '#2f3237'; g.fillRect(X(ROAD.fast - ROAD.fastHalf), 0, 2 * ROAD.fastHalf * px, H);
    for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.13)'; g.fillRect(Math.random() * W, Math.random() * H, 1.6, 1.6); }
    for (const l of [-9.3, -5.7, -2.1, 2.1, 5.7, 9.3, ROAD.fast]) for (const o of l === ROAD.fast ? [-1.6, 1.6] : [-0.85, 0.85]) { const q = g.createLinearGradient(X(l + o - 0.5), 0, X(l + o + 0.5), 0); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.5, 'rgba(0,0,0,0.16)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X(l + o - 0.5), 0, px, H); }
    const line = (x, c, m, a = 0, b = 24, every = 24) => { g.fillStyle = c; for (let z = a; z < 24; z += every) g.fillRect(X(x) - m * px / 2, z * pz, m * px, (b - a) * pz); };
    line(-0.15, '#e8b93c', 0.12); line(0.15, '#e8b93c', 0.12);
    for (const s of [-1, 1]) { line(s * 3.9, '#e9ecf0', 0.13, 0, 3, 12); line(s * 7.5, '#e9ecf0', 0.13, 0, 3, 12); line(s * 11.1, '#e9ecf0', 0.18); }
    for (const s of [-1, 1]) line(ROAD.fast + s * (ROAD.fastHalf - 0.45), '#29c4ff', 0.3);
    g.fillStyle = '#29c4ff'; for (const z of [20]) { g.beginPath(); const c = X(ROAD.fast), a = z * pz, k = -pz; g.moveTo(c - 1.5 * px, a); g.lineTo(c, a + 4 * k); g.lineTo(c + 1.5 * px, a); g.lineTo(c + 1.5 * px, a + 1.4 * k); g.lineTo(c, a + 5.4 * k); g.lineTo(c - 1.5 * px, a + 1.4 * k); g.fill(); }
  }));
}
function boxes(list) {      // many boxes in one mesh: [x, y, z, width, height, depth]
  const pos = [], nor = [], idx = [], b = new THREE.BoxGeometry(1, 1, 1), p = b.attributes.position, n = b.attributes.normal, I = b.index.array;
  for (const [x, y, z, a, h, c] of list) { const o = pos.length / 3; for (let i = 0; i < p.count; i++) { pos.push(x + p.getX(i) * a, y + p.getY(i) * h, z + p.getZ(i) * c); nor.push(n.getX(i), n.getY(i), n.getZ(i)); } for (const i of I) idx.push(o + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
let bumpTex;
function buildStrip(i) {
  const g = new THREE.Group(), z0 = i * STRIP, n = 20, pos = [], uv = [], nor = [], idx = [];
  for (let j = 0; j <= n; j++) { const z = j * STRIP / n, y = roadYw(z0 + z), sl = (roadYw(z0 + z + 1) - roadYw(z0 + z - 1)) / 2; for (const [x, u] of [[ROAD.right, 0], [ROAD.left, 1]]) { pos.push(x, y + 0.012, z); uv.push(u, (z + (z0 % 24 + 24) % 24) / 24); nor.push(0, 1, -sl); } if (j < n) { const a = j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, roadMat); m.receiveShadow = true; g.add(m);
  const deck = [], rail = [], w = ROAD.left - ROAD.right, mid = (ROAD.left + ROAD.right) / 2;
  for (let z = 0; z < STRIP; z += 20) if (isBridge(z0 + z + 10)) {
    const y = (roadYw(z0 + z) + roadYw(z0 + z + 20)) / 2; deck.push([mid, y - 0.62, z + 10, w + 0.5, 1.1, 20.02]);
    for (const x of [ROAD.right + 6, mid, ROAD.left - 6]) deck.push([x, y - 11, z + 10, 1.7, 20, 1.7]); deck.push([mid, y - 1.7, z + 10, w - 4, 1.2, 2.2]);
    for (const x of [ROAD.left - 0.15, ROAD.right + 0.15]) { rail.push([x, y + 0.98, z + 10, 0.16, 0.14, 20.02], [x, y + 0.55, z + 10, 0.1, 0.1, 20.02]); for (let q = 1; q < 20; q += 3) rail.push([x, y + 0.5, z + q, 0.12, 1.0, 0.12]); }
  }
  if (deck.length) { const d = new THREE.Mesh(boxes(deck), concrete); d.castShadow = d.receiveShadow = true; g.add(d, new THREE.Mesh(boxes(rail), steel)); }
  for (const b of bumpsIn(z0, z0 + STRIP)) { const len = b.x1 - b.x0, t = bumpTex.clone(); t.repeat.set(len / 1.2, 1); t.needsUpdate = true; const c = new THREE.Mesh(new THREE.CapsuleGeometry(b.r, len, 4, 12), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); c.rotation.z = Math.PI / 2; c.position.set((b.x0 + b.x1) / 2, roadYw(b.z) - (b.r - b.h), b.z - z0); c.receiveShadow = true; g.add(c); }
  // a distance board every 100 m on both sides
  const posts = [];
  for (let q = 0; q < STRIP; q += 100) {
    const at = z0 + q; if (at === 0) continue; const km = at / 1000, y = roadYw(at);
    const t = tex(canvas(256, 128, (c) => { c.fillStyle = at % 1000 === 0 ? '#ff4fc3' : '#ffd34d'; c.fillRect(0, 0, 256, 128); c.fillStyle = '#0d0f14'; c.font = 'bold 72px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(Math.abs(at) >= 1000 ? (Math.abs(km) >= 100 ? km.toFixed(0) : km.toFixed(1)) + ' km' : at + ' m', 128, 68, 240); }), false);
    const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
    for (const x of [ROAD.left + 1.3, ROAD.right - 1.3]) { for (const f of [0, Math.PI]) { const b = new THREE.Mesh(boardGeo, mat); b.position.set(x, y + 1.7, q + (f ? 0.02 : -0.02)); b.rotation.y = f + Math.PI; g.add(b); } posts.push([x, y + 0.5, q, 0.12, 1.3, 0.12]); }
  }
  if (posts.length) g.add(new THREE.Mesh(boxes(posts), steel));
  return { g, i };
}
const boardGeo = new THREE.PlaneGeometry(2.4, 1.2);
function freeStrip(s) { roadGroup.remove(s.g); s.g.traverse((o) => { if (o.isMesh) { if (o.geometry !== boardGeo) o.geometry.dispose(); if (![roadMat, concrete, steel].includes(o.material)) { o.material.map?.dispose(); o.material.dispose(); } } }); }
function updateRoad(far) {
  const show = Math.abs(cam.x) < far + 100 && cam.y < 4000, reach = Math.min(far, touch ? 1800 : 3200); let built = 0;
  if (show) { const c = Math.floor(cam.z / STRIP), n = Math.ceil(reach / STRIP); for (let k = 0; k <= n && built < 2; k++) for (const i of k ? [c + k, c - k] : [c]) if (!strips.has(i)) { const s = buildStrip(i); strips.set(i, s); roadGroup.add(s.g); built++; } }
  for (const [i, s] of strips) { s.g.position.set(-ORIGIN.x, 0, i * STRIP - ORIGIN.z); s.g.visible = show; if (Math.abs((i + 0.5) * STRIP - cam.z) > reach + 800 || !show) { freeStrip(s); strips.delete(i); } }
}
export const site = {};      // things that stand still in the world: { obj, x, y, z }
const statics = [];
export function addStatic(obj, x, y, z, reach = 9000, entry = false) { const s = { obj, x, y, z, reach }; statics.push(s); groundGroup.parent.add(obj); return entry ? s : obj; }
export const waterTop = (x, z) => (groundYw(x + ORIGIN.x, z + ORIGIN.z) < WATER ? WATER + 0.2 : -1e9);
export function shift(dx, dz) { for (const p of pl) { p.x -= dx; p.z -= dz; } }
function buildAirfield() {
  const L = RUNWAY.z1 - RUNWAY.z0, W = RUNWAY.half * 2, t = tex(canvas(512, 1024, (g, w, h) => {
    g.fillStyle = '#4a4d52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    g.fillStyle = '#eef0f2'; g.fillRect(w / 2 - 4, 0, 8, h / 2); g.fillRect(14, 0, 8, h); g.fillRect(w - 22, 0, 8, h);
  }));
  t.repeat.set(1, L / 60);
  const g = new THREE.Group(), run = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 })); run.rotation.x = -Math.PI / 2; run.position.set(0, 0.03, L / 2); run.receiveShadow = true; holes(run.material); g.add(run);
  const paint = new THREE.MeshStandardMaterial({ color: 0xf2f4f6, roughness: 0.8 }), bars = [];
  for (const [z, d] of [[14, 1], [L - 14, -1]]) { for (let i = -5; i <= 5; i++) if (i) bars.push([i * 4.6, 0.045, z + d * 15, 2, 0.02, 30]); for (const x of [-9, 9]) bars.push([x, 0.045, z + d * 320, 7, 0.02, 45]); }
  holes(paint); const pm = new THREE.Mesh(boxes(bars), paint); g.add(pm);
  for (const [z, r, s] of [[70, Math.PI, '36'], [L - 70, 0, '18']]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(16, 20), new THREE.MeshBasicMaterial({ transparent: true, map: tex(canvas(256, 320, (c) => { c.fillStyle = '#f2f4f6'; c.font = 'bold 250px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 128, 170, 240); }), false) })); holes(n.material); n.rotation.set(-Math.PI / 2, 0, r); n.position.set(0, 0.05, z); g.add(n); }
  const lamps = []; for (let z = 0; z <= L; z += 60) for (const x of [-W / 2 - 1.5, W / 2 + 1.5]) lamps.push([x, 0.25, z, 0.3, 0.5, 0.3]); g.add(new THREE.Mesh(boxes(lamps), new THREE.MeshStandardMaterial({ color: 0xfff4cf, emissive: 0xffe7a0, emissiveIntensity: 1.5 })));
  addStatic(g, RUNWAY.x, 0, RUNWAY.z0, 12000);
  { // the fighter's own strip, and a pad with a big H for the helicopter
    const S = STRIP2, L2 = S.z1 - S.z0, m = new THREE.MeshStandardMaterial({ map: tex(canvas(256, 1024, (g, w, h) => { g.fillStyle = '#4f5257'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.12)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.fillStyle = '#e9c22c'; g.fillRect(w / 2 - 2, 0, 5, h * 0.55); g.fillStyle = '#eef0f2'; g.fillRect(6, 0, 4, h); g.fillRect(w - 10, 0, 4, h); })), roughness: 0.92 }); m.map.repeat.set(1, L2 / 40); holes(m);
    const q = new THREE.Mesh(new THREE.PlaneGeometry(S.half * 2, L2), m); q.rotation.x = -Math.PI / 2; q.position.set(0, 0.03, L2 / 2); q.receiveShadow = true; const G = new THREE.Group(); G.add(q); addStatic(G, S.x, 0, S.z0, 9000);
    const pm = new THREE.MeshStandardMaterial({ map: tex(canvas(1024, 1024, (g, w) => { g.fillStyle = '#6d7177'; g.fillRect(0, 0, w, w); for (let i = 0; i < 9000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; g.fillRect(Math.random() * w, Math.random() * w, 3, 3); } g.strokeStyle = '#f2f4f6'; g.lineWidth = 26; g.beginPath(); g.arc(w / 2, w / 2, w * 0.44, 0, 7); g.stroke(); g.fillStyle = '#f2f4f6'; g.fillRect(352, 300, 70, 424); g.fillRect(602, 300, 70, 424); g.fillRect(352, 478, 320, 68); }), false), roughness: 0.92 }); holes(pm); const d = new THREE.Mesh(new THREE.CircleGeometry(HPAD.r, 48), pm); d.rotation.set(-Math.PI / 2, 0, Math.PI); d.position.y = 0.04; d.receiveShadow = true; const G2 = new THREE.Group(); G2.add(d); const lamps2 = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; lamps2.push([Math.cos(a) * (HPAD.r + 0.7), 0.12, Math.sin(a) * (HPAD.r + 0.7), 0.28, 0.24, 0.28]); } G2.add(new THREE.Mesh(boxes(lamps2), new THREE.MeshStandardMaterial({ color: 0x9dffc4, emissive: 0x4dff9a, emissiveIntensity: 1.6 }))); addStatic(G2, HPAD.x, 0, HPAD.z, 5000);
  }
  // launch pads
  for (const [P, r] of [[PAD, 70], [PAD2, 34]]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 1, 0.3, 48), concrete); c.receiveShadow = true; addStatic(c, P.x, 0.12, P.z); }
  const tower = new THREE.Group(), red = new THREE.MeshStandardMaterial({ color: 0x9c3a2c, roughness: 0.6, metalness: 0.3 }), T = [], X = 0;
  for (const a of [-4, 4]) for (const b of [-4, 4]) T.push([a, 35, b, 0.7, 70, 0.7]);
  for (let y = 3; y <= 69; y += 6) { T.push([0, y, -4, 8, 0.35, 0.35], [0, y, 4, 8, 0.35, 0.35], [-4, y, 0, 0.35, 0.35, 8], [4, y, 0, 0.35, 0.35, 8], [0, y, 0, 7, 0.15, 7]); }
  T.push([0, 78, 0, 0.5, 18, 0.5]); const tm = new THREE.Mesh(boxes(T), red); tm.castShadow = true; tower.add(tm);
  addStatic(tower, PAD.x + 3, 0, PAD.z + 24);
  const mount = new THREE.Mesh(boxes([[0, 1.6, -9, 26, 3.2, 5], [0, 1.6, 9, 26, 3.2, 5], [-11, 1.6, 0, 4, 3.2, 14], [11, 1.6, 0, 4, 3.2, 14]]), steel); mount.castShadow = mount.receiveShadow = true; addStatic(mount, PAD.x + 4, 0, PAD.z);
}

/* ---------- grass blades you can see up close ---------- */
let tufts, tuftAt = { x: 1e9, z: 1e9 }; const TN = touch ? 1600 : 6000;
function tileY(x, z) { const ix = Math.floor(x / TILE), iz = Math.floor(z / TILE), h = tileHeights(ix, iz), n = tileN(h), u = (x - ix * TILE) / TILE * n, v = (z - iz * TILE) / TILE * n, i = Math.min(n - 1, Math.floor(u)), j = Math.min(n - 1, Math.floor(v)), a = u - i, b = v - j, k = i * (n + 1) + j; return a + b < 1 ? h[k] + (h[k + n + 1] - h[k]) * a + (h[k + 1] - h[k]) * b : h[k + n + 2] + (h[k + 1] - h[k + n + 2]) * (1 - a) + (h[k + n + 1] - h[k + n + 2]) * (1 - b); }
function buildTufts() {
  const pos = [], nor = [], col = []; let s = 5; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 13; i++) { const a = rnd() * 6.28, r = rnd() * 0.24, x = Math.cos(a * 3) * r, z = Math.sin(a * 3) * r, h = 0.09 + rnd() * 0.17, w = 0.006 + rnd() * 0.006, lx = Math.cos(a) * h * 0.35, lz = Math.sin(a) * h * 0.35, px = -Math.sin(a) * w, pz = Math.cos(a) * w, b = 0.75 + rnd() * 0.5;
    const A = [x - px, -0.03, z - pz], B = [x + px, -0.03, z + pz], C = [x + lx * 0.4 - px * 0.7, h * 0.6, z + lz * 0.4 - pz * 0.7], E = [x + lx * 0.4 + px * 0.7, h * 0.6, z + lz * 0.4 + pz * 0.7], T = [x + lx, h, z + lz];
    for (const [p, y] of [[A, 0.35], [B, 0.35], [C, 0.85], [B, 0.35], [E, 0.85], [C, 0.85], [C, 0.85], [E, 0.85], [T, 1.25]]) { pos.push(...p); nor.push(0, 1, 0); col.push(0.105 * y * b, 0.215 * y * b, 0.035 * y * b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, envMapIntensity: 0.35 });
  m.onBeforeCompile = (q) => { Object.assign(q.uniforms, { uTime: U.time, uAut: N.autumn, uSnow: N.snow, uWind: N.wind }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime, uSnow, uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n transformed.y *= 1.0 - 0.45 * uSnow; transformed.x += position.y * position.y * (0.8 + 1.8 * uWind) * sin(uTime * 1.9 + instanceMatrix[3].x * 0.7 + instanceMatrix[3].z * 0.5);\n#endif'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAut, uSnow;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)) * vec3(1.9, 1.35, 0.5), uAut * 0.65); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.62), uSnow * 0.75);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;'); };
  tufts = new THREE.InstancedMesh(g, m, TN); tufts.frustumCulled = false; tufts.count = 0; tufts.receiveShadow = true; tufts.visible = false;
  // wild flowers: a stem and five petals
  const p2 = [], c2 = [], tri = (a, b, c, k) => { for (const v of [a, b, c]) { p2.push(...v); c2.push(...k); } }; tri([-0.006, 0, 0], [0.006, 0, 0], [0, 0.3, 0], [0.06, 0.14, 0.03]); tri([0, 0, -0.006], [0, 0, 0.006], [0, 0.3, 0], [0.06, 0.14, 0.03]);
  for (let i = 0; i < 6; i++) { const a = i * 1.047, b = a + 0.52, d = a - 0.52, f = (q, l, y) => [Math.cos(q) * l, y, Math.sin(q) * l]; tri([0, 0.3, 0], f(d, 0.04, 0.312), f(a, 0.075, 0.325), [1, 1, 1]); tri([0, 0.3, 0], f(a, 0.075, 0.325), f(b, 0.04, 0.312), [0.85, 0.85, 0.85]); tri([0, 0.318, 0], f(a, 0.018, 0.318), f(a + 1.047, 0.018, 0.318), [0.9, 0.55, 0.05]); }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(p2.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g2.setAttribute('color', new THREE.Float32BufferAttribute(c2, 3));
  flowers = new THREE.InstancedMesh(g2, m, FN); flowers.frustumCulled = false; flowers.count = 0; flowers.setColorAt(0, new THREE.Color(1, 1, 1)); flowers.visible = false; tufts.add(flowers);
}
let flowers; const FN = touch ? 350 : 1400, PETALS = [[0.9, 0.16, 0.3], [0.95, 0.75, 0.08], [0.55, 0.3, 0.85], [0.95, 0.93, 0.9], [0.95, 0.4, 0.62], [0.2, 0.35, 0.9]].map((c) => new THREE.Color(...c));
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
function updateTufts(agl, speed) {
  const on = agl < 45 && speed < 55; tufts.visible = on && tufts.count > 0; if (!on) { tuftAt.x = 1e9; return; }
  if (Math.hypot(cam.x - tuftAt.x, cam.z - tuftAt.z) > 5) {
    tuftAt = { x: cam.x, z: cam.z, ox: ORIGIN.x, oz: ORIGIN.z }; const st = touch ? 1.15 : 0.82, R = Math.sqrt(TN * st * st / 3.3), c0 = Math.floor(cam.x / st), d0 = Math.floor(cam.z / st), r = Math.ceil(R / st), c = landColour(cam.x, cam.z), bare = dryness(c) + iciness(c), cr = craters().length > 0; let n = 0, fn = 0;
    for (let i = c0 - r; i <= c0 + r && n < TN; i++) for (let j = d0 - r; j <= d0 + r && n < TN; j++) {
      if (hash(i, j, 32) < bare) continue; const x = (i + hash(i, j, 30)) * st, z = (j + hash(i, j, 31)) * st, D = Math.hypot(x - cam.x, z - cam.z); if (D > R) continue;
      if (x < ROAD.left + 0.8 && x > ROAD.right - 0.8) continue; if (Math.abs(x - RUNWAY.x) < RUNWAY.half + 2 && z > RUNWAY.z0 - 2 && z < RUNWAY.z1 + 2) continue; if (Math.hypot(x - PAD.x, z - PAD.z) < 72 || Math.hypot(x - PAD2.x, z - PAD2.z) < 36) continue; if (paved(x, z)) continue; if (Math.abs(x - 17.8) < 4.2 && Math.abs(z + 3) < 4.2) continue; if (cr) { scar(x, z, _sc); if (_sc[0] > 0.2 + 0.5 * hash(i, j, 35)) continue; }
      const h = tileY(x, z); if (h < WATER + 1.55 && (h < WATER + 0.12 || region(x, z).wet < 0.4)) continue; const k = (0.7 + 0.8 * hash(i, j, 33)) * (1 - ss(R * 0.72, R, D) * 0.9);
      if (fn < FN && N.bloom.value > 0.05) { const pt = vnoise(x / 17, z / 17, 95); if (hash(i, j, 96) < (pt - 0.55) * 1.5 * N.bloom.value) { const f = (0.7 + 0.7 * hash(i, j, 97)) * (1 - ss(R * 0.72, R, D)); _m.compose(_p.set(x - ORIGIN.x + 0.3 * hash(i, j, 98), h - 0.02, z - ORIGIN.z), _q.setFromAxisAngle(_y, hash(i, j, 34) * 6.28), _s.set(f, f, f)); flowers.setMatrixAt(fn, _m); flowers.setColorAt(fn++, PETALS[Math.floor(vnoise(x / 31, z / 31, 99) * 5 + hash(i, j, 97) * 1.4) % 6]); } }
      _m.compose(_p.set(x - ORIGIN.x, h, z - ORIGIN.z), _q.setFromAxisAngle(_y, hash(i, j, 34) * 6.28), _s.set(k * 1.25, k, k * 1.25)); tufts.setMatrixAt(n++, _m);
    }
    flowers.count = fn; flowers.visible = fn > 0; flowers.instanceMatrix.needsUpdate = true; flowers.instanceColor.needsUpdate = true;
    tufts.count = n; tufts.instanceMatrix.needsUpdate = true; tufts.position.set(0, 0, 0);
  }
  tufts.position.set((tuftAt.ox || 0) - ORIGIN.x, 0, (tuftAt.oz || 0) - ORIGIN.z);
}

/* ---------- splashes, dust, smoke and fire ---------- */
const PN = touch ? 900 : 2600; let pts, pl, pi = 0;
function buildParticles() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); g.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(PN * 4), 4)); g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(PN), 1));
  pts = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: innerHeight } },
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec4 aCol; attribute float aSize; varying vec4 vC; uniform float uH; void main() { vC = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(700.0, aSize * uH * projectionMatrix[1][1] * 0.5 / max(0.1, -mv.z)); if (aCol.a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec4 vC; void main() {
      #include <logdepthbuf_fragment>
      vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard; gl_FragColor = vec4(vC.rgb * (1.05 - 0.25 * (p.y * 0.5 + 0.5)), vC.a * (1.0 - r) * (1.0 + 0.6 * r));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }));
  pts.frustumCulled = false; pts.renderOrder = 5; pl = [...Array(PN)].map(() => ({ t: 1, T: 0 }));
}
// one puff: where, how fast, how long it lives, size now and later, colour, how much it falls, how much air slows it
export function puff(x, y, z, vx, vy, vz, T, s0, s1, r, g, b, a = 0.8, fall = 0, slow = 0.5, floor = -1e9) { const p = pl[pi++ % PN]; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.t = 0; p.T = T; p.s0 = s0; p.s1 = s1; p.r = r; p.g = g; p.b = b; p.a = a; p.fall = fall; p.slow = slow; p.floor = floor; }
function updateParticles(dt) {
  const P = pts.geometry.attributes.position.array, C = pts.geometry.attributes.aCol.array, S = pts.geometry.attributes.aSize.array; let any = false;
  for (let i = 0; i < PN; i++) { const p = pl[i]; if (p.t >= p.T) { C[i * 4 + 3] = 0; continue; } any = true; p.t += dt; const k = Math.min(1, p.t / p.T), e = Math.exp(-p.slow * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) p.t = p.T; P[i * 3] = p.x; P[i * 3 + 1] = p.y; P[i * 3 + 2] = p.z; const hot = p.r > 1.05 ? k : 0;      // flames cool from yellow to dark red as they rise
    C[i * 4] = p.r * (1 - hot * 0.75); C[i * 4 + 1] = p.g * (1 - hot * 0.95); C[i * 4 + 2] = p.b * (1 - hot); C[i * 4 + 3] = p.a * (1 - k * k) * Math.min(1, p.t * 14 + 0.3); S[i] = p.s0 + (p.s1 - p.s0) * Math.sqrt(k); }
  pts.visible = any; if (any) for (const a of ['position', 'aCol', 'aSize']) pts.geometry.attributes[a].needsUpdate = true;
}
const rr = (a) => (Math.random() * 2 - 1) * a;
// a splash as big as the hit: heavier and faster things throw more water, higher
export function splash(x, z, mass, v, vx = 0, vz = 0) {
  const E = Math.sqrt(mass) * v, up = Math.min(48, 1.6 + 0.62 * Math.pow(E, 0.42)), n = Math.min(touch ? 160 : 520, 14 + E * 0.02 + up * 5), wide = Math.min(16, 0.25 + Math.pow(mass, 0.3) * 0.16), size = Math.min(6, 0.12 + up * 0.075);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, o = Math.random(), c = i % 3 === 0; puff(x + Math.cos(a) * wide * o, WATER + 0.1, z + Math.sin(a) * wide * o, Math.cos(a) * up * 0.38 * (0.4 + o) + vx * 0.25, up * (0.35 + 0.65 * Math.random()) * (1.15 - 0.55 * o), Math.sin(a) * up * 0.38 * (0.4 + o) + vz * 0.25, 0.7 + up * 0.17, size * (c ? 2 : 0.8), size * (c ? 4.2 : 1.1), 0.78, 0.88, 0.94, c ? 0.35 : 0.75, 9.8, 0.25, WATER - 0.3); }
  ripple(x, z, Math.min(7, 0.35 + up * 0.13)); return up;
}
export function spray(x, z, mass, v, vx, vz) { const s = Math.min(2.2, Math.pow(mass, 0.2) * 0.13); for (let i = 0; i < (touch ? 1 : 3); i++) puff(x + rr(1.5), WATER + 0.1, z + rr(1.5), vx * 0.3 + rr(v * 0.12), 1 + Math.random() * v * 0.14, vz * 0.3 + rr(v * 0.12), 1.1, s, s * 3, 0.8, 0.89, 0.94, 0.5, 9.8, 0.5, WATER - 0.2); if (Math.random() < 0.05) ripple(x, z, Math.min(2.5, 0.3 + v * 0.05)); }
// concrete and tarmac that is not a road: the yard of the crushing works and the CL-1201 pad (map position)
export const paved = (x, z) => (Math.abs(x - STRIP2.x) < STRIP2.half + 0.5 && z > STRIP2.z0 - 0.5 && z < STRIP2.z1 + 0.5) || Math.hypot(x - HPAD.x, z - HPAD.z) < HPAD.r + 0.4 || Math.hypot(x - PAD3.x, z - PAD3.z) < 197 || (x > 11.7 && ((x < 53 && Math.abs(z - 88) < 17.4) || (x > 48.6 && x < 131.4 && Math.abs(z - 88) < 61.4)));
export function dirt(x, y, z, mass, v, vx = 0, vz = 0) {      // hitting grass: clods of turf and a cloud of dust
  if (paved(x + ORIGIN.x, z + ORIGIN.z)) { for (let i = 0; i < 6; i++) puff(x + Math.random() * 2 - 1, y + 0.2, z + Math.random() * 2 - 1, Math.random() * 3 - 1.5, 0.8, Math.random() * 3 - 1.5, 1.2, 0.5, 2.4, 0.6, 0.59, 0.57, 0.25, -0.1, 1.5); return; }
  const up = Math.min(38, 1.5 + 0.4 * Math.pow(Math.sqrt(mass) * v, 0.42)), n = Math.min(touch ? 110 : 340, 20 + up * 9);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, o = Math.random(), g = Math.random() < 0.35, d = i % 4 === 0; puff(x + rr(2), y + 0.2, z + rr(2), Math.cos(a) * up * 0.5 * o + vx * 0.3, d ? up * 0.25 * Math.random() : up * (0.3 + 0.7 * Math.random()), Math.sin(a) * up * 0.5 * o + vz * 0.3, d ? 3.5 : 0.8 + up * 0.13, d ? 1.4 + up * 0.1 : 0.12 + 0.02 * up * Math.random(), d ? 5 + up * 0.35 : 0.1, ...(PLACE.moon ? [0.34, 0.335, 0.33] : d ? [0.3, 0.24, 0.16] : g ? [0.09, 0.2, 0.04] : [0.13, 0.085, 0.045]), d ? 0.4 : 1, d ? 0.4 : 9.8, d ? 1.1 : 0.2, d ? -1e9 : y - 0.5); }
}
export function blast(x, y, z, k) { for (let i = 0; i < (touch ? 70 : 260) * k; i++) { const f = Math.random() < 0.5, a = Math.random() * 6.283, s = (4 + Math.random() * 20) * k; puff(x + rr(4 * k), y + 1 + Math.random() * 3, z + rr(4 * k), Math.cos(a) * s, Math.random() * s * 0.9, Math.sin(a) * s, f ? 0.9 + Math.random() : 3 + Math.random() * 3, (0.8 + Math.random() * 2) * k, (f ? 5 : 16) * k, ...(f ? [1.5 + Math.random() * 0.5, 0.35 + Math.random() * 0.4, 0.03] : [0.09, 0.085, 0.08]), f ? 0.9 : 0.6, f ? -3 : -2, 1.4); } }

/* ---------- sky, stars, Sun, Moon and the Earth itself ---------- */
export function skyEnv() {      // what shiny paint reflects: blue sky above, grass below
  const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { uH: { value: HORIZON }, uZ: { value: ZENITH }, uS: { value: SUN_HOME } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uH, uZ, uS; varying vec3 d; void main(){ vec3 D = normalize(d); vec3 c = D.y > 0.0 ? mix(uH * 1.1, uZ * 1.3, smoothstep(0.0, 0.7, D.y)) : mix(uH * 0.55, vec3(0.13, 0.17, 0.07), smoothstep(0.0, -0.18, D.y)); c += vec3(1.0, 0.95, 0.85) * (smoothstep(0.965, 0.985, dot(D, uS)) * 14.0 + smoothstep(0.7, 1.0, dot(D, uS)) * 0.5); gl_FragColor = vec4(c, 1.0); }' }))); return s;
}
export const space = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(70, 1, 0.5, 2e6) };
let earth, glow, dome, stars, sunSpot, moon; const sunE = new THREE.Vector3(), moonE = new THREE.Vector3(), toE = (l, out) => out.set(frame.w[0] * l.x + frame.u[0] * l.y + frame.n[0] * l.z, frame.w[1] * l.x + frame.u[1] * l.y + frame.n[1] * l.z, frame.w[2] * l.x + frame.u[2] * l.y + frame.n[2] * l.z), toL = (e, out) => out.set(frame.w[0] * e.x + frame.w[1] * e.y + frame.w[2] * e.z, frame.u[0] * e.x + frame.u[1] * e.y + frame.u[2] * e.z, frame.n[0] * e.x + frame.n[1] * e.y + frame.n[2] * e.z);
const TM = `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
function buildSky() {
  const S = space.scene, off = { depthTest: false, depthWrite: false };
  const sp = [], sc = []; for (let i = 0; i < 3200; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(9e5); sp.push(v.x, v.y, v.z); const b = Math.pow(Math.random(), 3) * 1.6 + 0.18, t = Math.random(); sc.push(b * (0.85 + 0.25 * t), b * 0.95, b * (1.15 - 0.3 * t)); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.7, sizeAttenuation: false, vertexColors: true, transparent: true, fog: false, ...off })); stars.frustumCulled = false; stars.renderOrder = 0;
  sunSpot = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, ...off, vertexShader: 'varying vec2 u; void main(){ u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 u; void main(){ float r = length(u); if (r > 1.0) discard; float d = smoothstep(0.062, 0.05, r) * 14.0, h = pow(max(0.0, 1.0 - r), 5.0) * 1.3; gl_FragColor = vec4(vec3(1.0, 0.95, 0.85) * (d + h), 1.0); ${TM} }` })); sunSpot.renderOrder = 1; sunSpot.scale.setScalar(1.6e5);
  moon = null;
  const vs = 'varying vec3 vN, vW; varying vec2 u; void main(){ u = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
  // both globes are solid. They sit in the "transparent" list only so that they are drawn after the stars and cover them
  moon = new THREE.Mesh(new THREE.SphereGeometry(R_MOON, 256, 128), new THREE.ShaderMaterial({ ...off, transparent: true, blending: THREE.NoBlending, uniforms: { map: { value: null }, uSun: U.sun, uDay: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D map; uniform vec3 uSun; uniform float uDay; varying vec3 vN, vW; varying vec2 u; void main(){ float l = max(smoothstep(-0.04, 0.55, dot(normalize(vN), uSun)), uDay * 0.8); gl_FragColor = vec4(texture2D(map, u).rgb * (0.02 + 1.05 * l), 1.0); ${TM} }` })); moon.renderOrder = 2; moon.frustumCulled = false; moon.matrixAutoUpdate = false;
  earth = new THREE.Mesh(new THREE.SphereGeometry(R_KM, 256, 128), new THREE.ShaderMaterial({ ...off, transparent: true, blending: THREE.NoBlending, uniforms: { map: { value: null }, uSun: U.sun, uDay: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform sampler2D map; uniform vec3 uSun; uniform float uDay; varying vec3 vN, vW; varying vec2 u; void main(){ vec3 N = normalize(vN), V = normalize(-vW), c = texture2D(map, u).rgb; float d = dot(N, uSun), l = max(smoothstep(-0.12, 0.35, d), uDay); float sea = smoothstep(0.02, 0.12, c.b - c.r) * (1.0 - smoothstep(0.35, 0.6, c.r)); c *= 0.16 + 0.82 * l; c = mix(vec3(dot(c, vec3(0.3, 0.6, 0.1))), c, 1.12); c += sea * vec3(1.0, 0.9, 0.7) * pow(max(dot(reflect(-V, N), uSun), 0.0), 40.0) * 0.55; float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0); c = mix(c, vec3(0.34, 0.6, 1.0) * (0.03 + l), rim * 0.55); gl_FragColor = vec4(c, 1.0); ${TM} }` })); earth.renderOrder = 3; earth.frustumCulled = false; earth.matrixAutoUpdate = false;
  glow = new THREE.Mesh(new THREE.SphereGeometry(R_KM + 170, 128, 64), new THREE.ShaderMaterial({ ...off, transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, uniforms: { uSun: U.sun, uA: { value: 0 }, uC: { value: new THREE.Vector3() } }, vertexShader: vs, fragmentShader: `uniform vec3 uSun, uC; uniform float uA; varying vec3 vN, vW; void main(){ vec3 d = normalize(vW); float b = dot(uC, d); vec3 p = d * b - uC; float h = length(p) - ${R_KM.toFixed(1)}; if (b < 0.0) discard; float k = h > 0.0 ? exp(-h / 26.0) : exp(h / 9.0); k *= 1.0 - smoothstep(110.0, 165.0, h); float l = smoothstep(-0.25, 0.3, dot(normalize(p), uSun)); gl_FragColor = vec4(mix(vec3(0.2, 0.5, 1.0), vec3(0.75, 0.9, 1.0), k) * k * l * uA, 1.0); ${TM} }` })); glow.renderOrder = 4; glow.frustumCulled = false;
  dome = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 32), new THREE.ShaderMaterial({ ...off, transparent: true, side: THREE.BackSide, uniforms: { uSun: U.sun, uH: { value: HORIZON }, uZ: { value: ZENITH }, uAlt: { value: 0 }, uDip: { value: 0 }, uCover: N.cover, uGloom: N.gloom, uFlash: N.flash, uDrift: { value: new THREE.Vector2() } }, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform vec3 uSun, uH, uZ; uniform float uAlt, uDip, uCover, uGloom, uFlash; uniform vec2 uDrift; varying vec3 d; float h2(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); } float fbm(vec2 p) { float a = 0.5, v = 0.0; for (int i = 0; i < 5; i++) { v += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return v; } void main(){ vec3 D = normalize(d); float x = D.y + uDip, air = exp(-uAlt / 15000.0), thin = 1.0 - air; vec3 c = mix(uH, uZ * mix(1.0, 0.45, thin), smoothstep(0.0, mix(0.55, 0.22, thin), x)); c += vec3(1.0, 0.8, 0.55) * pow(max(dot(D, uSun), 0.0), 24.0) * 0.22 * air * (1.0 - uGloom); if (D.y > 0.0) { vec2 p = D.xz / (D.y + 0.14) * 1.5 + uDrift; float f = fbm(p + 0.7 * fbm(p * 0.6)), cl = smoothstep(0.86 - 0.62 * uCover, 1.12 - 0.5 * uCover, f + 0.12) * smoothstep(0.0, 0.13, D.y) * air; vec3 cc = mix(vec3(0.95, 0.97, 1.0), mix(uH, uZ, 0.35) * (0.75 + 0.7 * f), smoothstep(0.1, 0.7, uGloom)); c = mix(c, cc, cl * 0.92); } c += vec3(0.55, 0.6, 0.85) * uFlash * air * (0.35 + 0.5 * n2(D.xz * 3.0)); float up = clamp(air * 1.25 - smoothstep(0.0, 0.5, x) * thin * 0.75, 0.0, 1.0), rim = exp(-max(x, 0.0) * 22.0) * exp(-uAlt / 60000.0); float a = x > 0.0 ? max(up, rim) : mix(rim, exp(-uAlt / 9000.0), 1.0 - exp(x * 12.0)); gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); ${TM} }` })); dome.renderOrder = 5; dome.frustumCulled = false;
  S.add(stars, sunSpot, moon, earth, glow, dome); space.cam.matrixAutoUpdate = true;
  setFrame(38.5, -91); toE(SUN_HOME, sunE); toE(new THREE.Vector3(0.35, 0.12, 0.93).normalize(), moonE); MOON_DIR.splice(0, 3, moonE.x, moonE.y, moonE.z);
}
export async function loadEarth(D) {
  const im = async (b, type) => { const i = new Image(); i.src = `data:${type};base64,` + b; await i.decode(); return i; };
  const [map, mo, oc, la] = await Promise.all([im(D.map, 'image/jpeg'), im(D.moon, 'image/jpeg'), im(D.ocean, 'image/png'), im(D.land, 'image/png')]);
  const o4 = readPixels(oc, oc.width, oc.height), o = new Uint8Array(oc.width * oc.height); for (let i = 0; i < o.length; i++) o[i] = o4[i * 4];
  setOcean(oc.width, oc.height, o); LAND = { w: la.width, h: la.height, d: readPixels(la, la.width, la.height) }; setLand(landColour); clearHeights(); Nature.forget(); for (const [k, n] of nodes) { freeNode(n); nodes.delete(k); }
  for (const [mesh, i] of [[earth, map], [moon, mo]]) { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping; t.needsUpdate = true; mesh.material.uniforms.map.value = t; }
}

/* ---------- wet and snowy road ---------- */
function roadWeather(q) {
  Object.assign(q.uniforms, { uWet: N.wet, uSnow: N.snow, uTime: U.time, uSkyC: { value: HORIZON } }); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRd;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vRd = position;');
  q.fragmentShader = q.fragmentShader.replace('#include <common>', `#include <common>
    uniform float uWet, uSnow, uTime; uniform vec3 uSkyC; varying vec3 vRd; float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); } float n21(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`)
    .replace('#include <map_fragment>', `#include <map_fragment>
    float pud = n21(vRd.xz * vec2(0.55, 0.13)) * 0.65 + n21(vRd.xz * 0.9) * 0.35, pool = smoothstep(0.62 - 0.16 * uWet, 0.72 - 0.12 * uWet, pud) * uWet; diffuseColor.rgb *= 1.0 - 0.42 * uWet - 0.12 * pool;
    float x = vRd.x, lane = abs(abs(x) < 13.0 ? fract((abs(x) - 0.3) / 3.6) - 0.5 : 0.5), track = smoothstep(0.32, 0.18, abs(lane - 0.24)) * step(abs(x), 13.0); float sno = smoothstep(0.35, 0.75, uSnow * 1.2 - track * 0.75 + (n21(vRd.xz * vec2(1.3, 0.35)) - 0.5) * 0.7) * uSnow; if (x < -16.5) sno *= 0.55; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.77, 0.85), sno * 0.82);`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(mix(roughnessFactor, 0.55, uWet), 0.3, pool); roughnessFactor = mix(roughnessFactor, 0.95, sno);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n { float g = 1.0 - max(dot(normalize(vNormal), normalize(vViewPosition)), 0.0); totalEmissiveRadiance += uSkyC * uWet * (1.0 - sno) * (0.03 + 0.75 * pow(g, 4.0)) * (0.35 + 0.65 * pool); }');
}
/* ---------- putting it together ---------- */
export function init(scene) {
  setupGround(); groundGroup = new THREE.Group(); scene.add(groundGroup); roadGroup = new THREE.Group(); scene.add(roadGroup);
  const rt = roadTexture(); rt.wrapS = THREE.ClampToEdgeWrapping; roadMat = new THREE.MeshStandardMaterial({ map: rt, roughness: 0.9, envMapIntensity: 0.4 }); roadMat.onBeforeCompile = roadWeather; holes(roadMat); concrete = new THREE.MeshStandardMaterial({ color: 0x9a9c9b, roughness: 0.92, envMapIntensity: 0.4 }); steel = new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.5, metalness: 0.5 });
  bumpTex = tex(canvas(128, 16, (g) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#15171c' : '#f2c230'; g.fillRect(i * 16, 0, 16, 16); } }));
  scene.fog = new THREE.Fog(HORIZON.clone(), 300, 6000); buildAirfield(); buildTufts(); scene.add(tufts); buildParticles(); scene.add(pts); buildSky(); Nature.init(scene, touch);
}
// call after the world under you has changed between Earth and Moon
export function changePlace() { U.moon.value = PLACE.moon ? 1 : 0; clearHeights(); for (const [k, n] of nodes) { freeNode(n); nodes.delete(k); } for (const [k, q] of strips) { freeStrip(q); strips.delete(k); } for (const p of pl) p.t = p.T; tuftAt.x = 1e9; Nature.forget(); CRn = []; if (craters().length) dent({ x: 1e12, z: 1e12, reach: 0 }); }
// where the two globes are in the sky, for clicking on them: centre in km from you, and radius
export const globes = { earth: { at: new THREE.Vector3(), r: R_KM }, moon: { at: new THREE.Vector3(), r: R_MOON } };
const MOONDUST = new THREE.Color(0.13, 0.129, 0.127);
function setGlobe(mesh, g, R, k) {      // far away they are drawn bigger than life, so you can find them; up close they are true size
  const d = g.at.length(), s = 1 + k * ss(60000, 300000, d), f = frame; g.r = R * s; mesh.matrix.set(f.w[0] * s, f.w[1] * s, f.w[2] * s, g.at.x, f.u[0] * s, f.u[1] * s, f.u[2] * s, g.at.y, f.n[0] * s, f.n[1] * s, f.n[2] * s, g.at.z, 0, 0, 0, 1); mesh.matrixWorldNeedsUpdate = true;
}
const _w = new THREE.Vector3(), _e = new THREE.Vector3(), sea = new THREE.Color(0.02, 0.13, 0.17); let gaps = 0;
// camera: the real one. extra: how much higher you really are than the camera's y (only in space). speed: m/s
export function update(scene, camera, dt, opt) { setHoles(); return update2(scene, camera, dt, opt); }
function update2(scene, camera, dt, { inSpace = false, extra = 0, speed = 0, agl = 0, budget = 5, first = false } = {}) {
  U.time.value += dt; camera.getWorldPosition(_w); cam.x = _w.x + ORIGIN.x; cam.z = _w.z + ORIGIN.z; cam.y = Math.max(0, _w.y + extra);
  const alt = Math.max(0, _w.y + extra); WAVES.forEach(([a, b, w], i) => { U.phase.value[i] = (a * ORIGIN.x + b * ORIGIN.z + w * U.time.value) % (Math.PI * 2); });
  rips.forEach((r, i) => { U.rip.value[i].x = r.x - ORIGIN.x; U.rip.value[i].y = r.z - ORIGIN.z; });
  // the season and the weather for this place; above the clouds the sky is always clear
  { const g = inSpace ? { lat: 40 } : toLatLon(cam.x, cam.z), dry = inSpace || PLACE.moon ? 0 : dryness(landColour(cam.x, cam.z)); climate(dt, g.lat, dry, inSpace || PLACE.moon ? 0 : 1 - ss(1300, 2600, alt)); const G = N.gloom.value, a = Math.min(1, G / 0.75), b = Math.max(0, (G - 0.75) * 4); [HORIZON, ZENITH].forEach((h, i) => h.copy(FAIR[i]).lerp(GREY[i], a).lerp(DARK[i], b * 0.7)); dome.material.uniforms.uDrift.value.set((N.drift.value[0] - cam.x) * 0.00012, (N.drift.value[1] - cam.z) * 0.00012); }
  // how much ground detail this height deserves
  const far = (6200 + alt * 11) * (touch ? 0.6 : 1), show = !inSpace && alt < EDGE + 200;
  U.detail.value = 1 - ss(230, 380, alt); U.high.value = ss(1500, 14000, alt); U.fade.value = 1 - ss(24000, EDGE, alt);
  groundGroup.visible = roadGroup.visible = show; if (show) { gaps = updateGround(Math.min(far, 330000), budget); if (!PLACE.moon) { updateRoad(far); updateTufts(agl, speed); } else tufts.visible = false; } else { tufts.visible = false; gaps = 0; if (nodes.size) { for (const [k, n] of nodes) { freeNode(n); nodes.delete(k); } for (const [k, s] of strips) { freeStrip(s); strips.delete(k); } } }
  for (const s of statics) { s.obj.visible = show && !PLACE.moon && Math.hypot(s.x - cam.x, s.z - cam.z) < s.reach + alt * 4; if (s.obj.visible) s.obj.position.set(s.x - ORIGIN.x, s.y, s.z - ORIGIN.z); }
  updateParticles(dt); pts.material.uniforms.uH.value = innerHeight * Math.min(devicePixelRatio, touch ? 1.5 : 2);
  const under = show && _w.y < WATER + 0.05 && groundYw(cam.x, cam.z) < WATER - 0.1 && _w.y > groundYw(cam.x, cam.z) - 1;
  const f = scene.fog; if (inSpace) { f.near = 1e8; f.far = 2e8; } else if (under) { f.color.copy(sea); f.near = 0; f.far = 22; } else { f.color.copy(PLACE.moon ? MOONDUST : HORIZON); const haze = PLACE.moon ? 0 : C.fall * (1 - ss(1300, 2600, alt)) * 0.66; f.near = far * 0.12 * (1 - haze); f.far = far * 0.97 * (1 - haze); }
  // the sky follows your place on the globe
  if (!inSpace) { const g = toLatLon(cam.x, cam.z); setFrame(g.lat, g.lon); }
  const mo = PLACE.moon; toL(sunE, _e); U.sun.value.copy(SUN_HOME).lerp(_e, ss(EDGE, 130000, alt)).normalize(); const km = alt / 1000, H = (mo ? R_MOON : R_KM) + km, day = 1 - ss(EDGE, 200000, alt);
  const here = mo ? globes.moon : globes.earth, there = mo ? globes.earth : globes.moon; here.at.set(0, -H, 0); toL(moonE, _e); there.at.copy(_e).multiplyScalar(mo ? -FAR_KM : FAR_KM).add(here.at);
  setGlobe(earth, globes.earth, R_KM, 1.2); setGlobe(moon, globes.moon, R_MOON, 3); earth.renderOrder = mo ? 2 : 3; moon.renderOrder = mo ? 3 : 2; earth.visible = mo || alt > 2500; moon.visible = true; earth.material.uniforms.uDay.value = mo ? 0 : day; moon.material.uniforms.uDay.value = mo ? day : 0;
  glow.position.set(0, -H, 0); glow.material.uniforms.uC.value.set(0, -H, 0); glow.visible = !mo && alt > 30000 && alt < 9e7; glow.material.uniforms.uA.value = ss(50000, 200000, alt) * (1 - ss(4e7, 9e7, alt));
  dome.material.uniforms.uAlt.value = alt; dome.material.uniforms.uDip.value = Math.sqrt(Math.max(0, 1 - (R_KM / H) ** 2)); dome.visible = !mo && alt < 400000;
  const fr = frame; stars.material.opacity = mo ? 1 : ss(14000, 60000, alt); stars.visible = mo || alt > 14000; stars.quaternion.setFromRotationMatrix(_m.set(fr.w[0], fr.w[1], fr.w[2], 0, fr.u[0], fr.u[1], fr.u[2], 0, fr.n[0], fr.n[1], fr.n[2], 0, 0, 0, 0, 1)); sunSpot.position.copy(U.sun.value).multiplyScalar(5e5); sunSpot.lookAt(0, 0, 0); sunSpot.visible = true;
  const hit = Nature.update(dt, camera, cam, { show, moon: mo, alt, under, first, light: 1 - 0.45 * N.gloom.value, touch, budget: dt === 0 ? 30 : 4 });
  space.cam.fov = camera.fov; space.cam.aspect = camera.aspect; space.cam.updateProjectionMatrix(); camera.getWorldQuaternion(space.cam.quaternion); space.scene.background = under ? sea : null;
  for (const o of [earth, dome, glow, moon, sunSpot, stars]) if (under) o.visible = false;
  return { gaps, far, alt, hit };
}
export function render(renderer, scene, camera) { renderer.autoClear = false; renderer.clear(); renderer.render(space.scene, space.cam); renderer.clearDepth(); renderer.render(scene, camera); }
export function warm(scene, camera, tries = 60) { for (let i = 0; i < tries; i++) if (!update(scene, camera, 0, { budget: 40 }).gaps) break; for (let i = 0; i < 20; i++) updateRoad(4000); }
export const stats = () => ({ nodes: nodes.size, drawn: drawn.size, strips: strips.size, gaps });
