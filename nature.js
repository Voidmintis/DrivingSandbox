// nature.js - trees, bushes, flowers, rocks and birds, and the clouds, rain, snow and lightning over them
import * as THREE from 'three';
import { ORIGIN, WATER, TILE, KINDS, plantsIn, hasPlants, hash, groundYw, surfaceY } from './sim.js';
import { N, C } from './climate.js';
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647), rr = (a, b) => a + (b - a) * rnd();

/* ---------- one sheet of painted leaves, needles, fronds and bark ---------- */
function atlas() {
  const c = canvas(1024, 1024, (g) => {
    const cell = (x, y, fn) => { g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, 512, 512); g.clip(); fn(); g.restore(); }, grey = (v) => { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; };
    cell(0, 0, () => {      // a clump of leaves, dark ones first
      for (let i = 0; i < 1500; i++) { const a = rnd() * 6.283, r = 228 * Math.pow(rnd(), 0.62) * (0.82 + 0.18 * Math.sin(a * 5 + 1)), x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, k = i / 1500, l = rr(9, 17), b = rnd() * 6.283; g.save(); g.translate(x, y); g.rotate(b); g.fillStyle = grey(95 + 130 * k + rr(-22, 22)); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
    });
    cell(512, 0, () => {    // a pine bough: stem along the bottom to top middle, needles both sides
      g.strokeStyle = grey(90); g.lineWidth = 9; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 30); g.stroke(); g.lineCap = 'round';
      for (let p = 0; p < 3; p++) for (let i = 0; i < 26; i++) { const y = 500 - i * 18, L = (232 - i * 6.4) * (0.75 + 0.25 * p / 2); for (const s of [-1, 1]) { const ex = 256 + s * L, ey = y - L * 0.42 + rr(-8, 8); for (let n = 0; n < 15; n++) { const t = n / 15, bx = 256 + (ex - 256) * t, by = y + (ey - y) * t; g.strokeStyle = grey(85 + 55 * p + 45 * rnd()); g.lineWidth = rr(3, 5.5); for (const q of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + s * rr(8, 18), by + q * rr(12, 24) - 9); g.stroke(); } } } }
    });
    cell(0, 512, () => {    // a palm frond, base at the bottom
      g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const y = 500 - i * 10.4, L = 215 * Math.sin(Math.min(1, (i + 5) / 23) * 1.57) * (1 - Math.pow(i / 48, 3)); for (const s of [-1, 1]) { g.strokeStyle = grey(120 + 80 * rnd()); g.lineWidth = 4.6; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + s * L * 0.6, y - 30, 256 + s * L, y - 14 + rr(-8, 8)); g.stroke(); } } g.strokeStyle = grey(205); g.lineWidth = 9; g.beginPath(); g.moveTo(256, 512); g.lineTo(256, 14); g.stroke();
    });
    cell(512, 512, () => {  // bark above, plain below
      g.fillStyle = grey(200); g.fillRect(0, 0, 512, 512); for (let i = 0; i < 900; i++) { g.fillStyle = grey(rr(95, 225)); g.globalAlpha = 0.45; g.fillRect(rnd() * 512, rnd() * 250 - 20, rr(3, 9), rr(20, 90)); } g.globalAlpha = 1; g.fillStyle = grey(215); g.fillRect(0, 262, 512, 250);
    });
  });
  // leaves keep their colour right up to the cut-out edge, so there is no dark outline
  const g = c.getContext('2d'), im = g.getImageData(0, 0, 1024, 1024), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { const v = 135; const a = d[i + 3] / 255; d[i] = d[i + 1] = d[i + 2] = d[i] * a + v * (1 - a); } g.putImageData(im, 0, 0);
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), 1024, 1024, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; return t;      // row 0 is the top of the drawing
}
const CELL = { leaf: [0, 0], pine: [0.5, 0], frond: [0, 0.5] };

/* ---------- building the shapes ---------- */
// aLeaf: x = what it is (0 wood or stone, 1 leaf that falls, 2 evergreen, 3 flowering bush, 4 birch wood), y = its own luck, z = 1 for snow-catching
class Shape {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.l = []; this.i = []; }
  v(p, n, u, c, l) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.c.push(...c); this.l.push(...l); return this.p.length / 3 - 1; }
  card(cx, cy, cz, w, h, rx, ry, rz, cell, col, kind, mid, up = 0.25) {      // a flat picture; its light comes from which side of the tree it is on, which looks round and soft
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), [U, V] = CELL[cell], luck = rnd(), o = this.p.length / 3, n = new THREE.Vector3(cx - mid[0], (cy - mid[1]) * 0.9 + up, cz - mid[2]).normalize();
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) { const e = new THREE.Vector3(a * w, b * h, 0).applyQuaternion(q); this.v([cx + e.x, cy + e.y, cz + e.z], [n.x, n.y, n.z], [U + (a + 0.5) * 0.496 + 0.002, V + (0.5 - b) * 0.496 + 0.002], col, [kind, luck, 1]); } this.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  tube(pts, sides, col, kind = 0, bark = true) {      // pts: [x, y, z, radius]
    const o = this.p.length / 3; pts.forEach(([x, y, z, r], k) => { for (let s = 0; s <= sides; s++) { const a = s / sides * 6.283; this.v([x + Math.cos(a) * r, y, z + Math.sin(a) * r], [Math.cos(a), 0.1, Math.sin(a)], bark ? [0.5 + s / sides * 0.45, 0.51 + (k % 2) * 0.22] : [0.75, 0.88], col, [kind, 0.5, 0.4]); } });
    for (let k = 0; k < pts.length - 1; k++) for (let s = 0; s < sides; s++) { const a = o + k * (sides + 1) + s, b = a + sides + 1; this.i.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  geo() { const g = new THREE.InstancedBufferGeometry(); const f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('uv', this.u, 2); f('color', this.c, 3); f('aLeaf', this.l, 3); g.setIndex(this.i); return g; }
}
const W1 = [0.2, 0.15, 0.105], W2 = [0.62, 0.61, 0.57], G1 = [1, 1, 1];
function crown(S, n, size, mid, rx, ry, kind, cell = 'leaf', low = -0.75) {
  for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * (1 - low), r = Math.sqrt(1 - y * y), a = i * 2.39996 + rr(-0.3, 0.3), k = rr(0.62, 1), dark = 0.62 + 0.38 * ss(-0.8, 0.8, y) * (0.6 + 0.4 * k); S.card(mid[0] + Math.cos(a) * r * rx * k, mid[1] + y * ry * k, mid[2] + Math.sin(a) * r * rx * k, size * rr(0.85, 1.2), size * rr(0.85, 1.2), rr(-0.9, 0.5), 1.571 - a + rr(-0.6, 0.6), rnd() * 6.283, cell, G1.map((v) => v * dark), kind, mid); }
}
const make = {
  oak(S, far) { const m = [0, 4.7, 0]; S.tube([[0, -0.4, 0, 0.42], [0, 0.4, 0, 0.27], [0.05, 2.4, 0, 0.2], [0, 4.4, 0, 0.1]], far ? 4 : 8, W1); if (!far) for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3, h = 2.0 + i * 0.33; S.tube([[0, h, 0, 0.1], [Math.cos(a) * 0.9, h + 0.9, Math.sin(a) * 0.9, 0.065], [Math.cos(a) * 1.9, h + 1.7, Math.sin(a) * 1.9, 0.02]], 5, W1); } crown(S, far ? 9 : 46, far ? 3.7 : 1.95, m, 2.5, 2.05, 1); if (!far) crown(S, 12, 2.2, m, 1.1, 1.0, 1); },
  birch(S, far) { const m = [0, 5.5, 0]; S.tube([[0, -0.4, 0, 0.2], [0.05, 2.5, 0, 0.14], [0, 5, 0.05, 0.09], [0, 7.6, 0, 0.03]], far ? 4 : 7, W2, 4); if (!far) for (let i = 0; i < 8; i++) { const a = i * 2.4, h = 2.8 + i * 0.5; S.tube([[0, h, 0, 0.045], [Math.cos(a) * 1.1, h + 0.75, Math.sin(a) * 1.1, 0.012]], 4, W2, 4); } crown(S, far ? 8 : 40, far ? 2.7 : 1.4, m, 1.45, 2.7, 1); },
  maple(S, far) { const m = [0, 4.3, 0]; S.tube([[0, -0.4, 0, 0.32], [0, 0.5, 0, 0.2], [0, 2.2, 0, 0.16], [0, 4.4, 0, 0.07]], far ? 4 : 7, W1); if (!far) for (let i = 0; i < 6; i++) { const a = i * 1.3, h = 1.8 + i * 0.3; S.tube([[0, h, 0, 0.08], [Math.cos(a) * 1.5, h + 1.4, Math.sin(a) * 1.5, 0.02]], 5, W1); } crown(S, far ? 9 : 48, far ? 3.2 : 1.6, m, 2.0, 2.3, 1.4); },
  pine(S, far) { S.tube([[0, -0.4, 0, 0.32], [0, 3, 0, 0.2], [0, 9.6, 0, 0.02]], far ? 4 : 7, W1); const T = far ? 3 : 11; for (let t = 0; t < T; t++) { const k = t / (T - 1), y = 1.5 + 7.4 * k, L = 2.7 * (1 - k) + 0.55, n = far ? 4 : Math.round(8 - 3 * k); for (let i = 0; i < n; i++) { const a = (i + (t % 2) * 0.5) / n * 6.283 + rr(-0.15, 0.15), l = L * rr(0.88, 1.1), dr = 0.32 + 0.12 * (1 - k); S.card(Math.cos(a) * l * 0.48, y - l * dr * 0.45, Math.sin(a) * l * 0.48, l * (far ? 1.7 : 1.0), l * 1.05, 1.571 + dr, 1.571 - a, 0, 'pine', G1.map((v) => v * (0.72 + 0.28 * k)), 2, [0, y - 0.6, 0], 0.5); } } for (const r of [0, 1.571]) S.card(0, 9.3, 0, 0.7, 1.6, 0, r, 0, 'pine', G1, 2, [0, 8.5, 0]); },
  palm(S, far) { const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([1.1 * t * t, -0.3 + 7 * t, 0, 0.23 - 0.09 * t]); } S.tube(P, far ? 4 : 7, [0.3, 0.235, 0.16]); const n = far ? 7 : 13; for (let i = 0; i < n; i++) { const a = i / n * 6.283, d = i % 2 ? 0.25 : -0.12, c = Math.cos(a), s = Math.sin(a); S.card(1.1 + c * 0.95, 6.75 - d * 0.7, s * 0.95, 1.15, 2.0, 1.571 + d - 0.1, 1.571 - a, 0, 'frond', G1, 2, [1.1, 5.9, 0]); S.card(1.1 + c * 2.3, 6.45 - d * 2.6, s * 2.3, 0.95, 1.5, 1.571 + d + 0.65, 1.571 - a, 0, 'frond', G1, 2, [1.1, 5.9, 0]); } if (!far) for (let i = 0; i < 4; i++) S.tube([[1.1 + Math.cos(i * 1.6) * 0.2, 6.35, Math.sin(i * 1.6) * 0.2, 0.02], [1.1 + Math.cos(i * 1.6) * 0.22, 6.45, Math.sin(i * 1.6) * 0.22, 0.12], [1.1 + Math.cos(i * 1.6) * 0.2, 6.6, Math.sin(i * 1.6) * 0.2, 0.02]], 6, [0.14, 0.08, 0.04], 0, false); },
  cactus(S, far) { const c = [0.13, 0.25, 0.1], n = far ? 5 : 10; S.tube([[0, -0.3, 0, 0.26], [0, 2.9, 0, 0.27], [0, 3.15, 0, 0.2], [0, 3.28, 0, 0.02]], n, c, 0, false); for (const [s, h, t] of [[1, 1.3, 1.1], [-1, 1.7, 0.85]]) S.tube([[s * 0.15, h, 0, 0.13], [s * 0.6, h + 0.1, 0, 0.17], [s * 0.72, h + 0.35, 0, 0.18], [s * 0.72, h + t, 0, 0.17], [s * 0.72, h + t + 0.14, 0, 0.02]], n, c, 0, false); },
  bush(S, far) { crown(S, far ? 6 : 17, far ? 1.25 : 0.85, [0, 0.42, 0], 0.7, 0.5, 3, 'leaf', -0.35); },
  rock(S, far) { const g = new THREE.IcosahedronGeometry(1, far ? 0 : 2), p = g.attributes.position, o = S.p.length / 3; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).normalize(), k = 0.82 + 0.13 * Math.sin(v.x * 3.1 + v.y * 2.3) + 0.1 * Math.sin(v.z * 4.7 + v.x * 1.9) + 0.045 * Math.sin(v.y * 9 + v.z * 7); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.68, v.z * 0.88); } g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const q = 0.27 + 0.05 * Math.sin(p.getX(i) * 7 + p.getZ(i) * 5); S.v([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)], [0.55 + 0.4 * Math.abs(p.getX(i)) * 0.9, 0.52 + 0.2 * Math.abs(p.getZ(i))], [q, q * 0.98, q * 0.94], [0, 0.5, 1]); S.i.push(o + i); } },
  reed(S) { for (let i = 0; i < 16; i++) { const a = rnd() * 6.283, r = rnd() * 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r, h = rr(0.9, 1.7), l = rr(0.05, 0.35), b = rnd() * 6.283, w = 0.018, o = S.p.length / 3, g = [0.17, 0.25, 0.07].map((v) => v * rr(0.7, 1.2)); for (const [k, y] of [[1, 0], [0.8, 0.55], [0.1, 1]]) for (const s of [-1, 1]) S.v([x + Math.cos(b) * l * y * y - Math.sin(b) * w * k * s, y * h, z + Math.sin(b) * l * y * y + Math.cos(b) * w * k * s], [0, 1, 0], [0.75, 0.88], g, [0, 0.5, 0.3]); S.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4); if (i % 4 === 0) S.tube([[x, h - 0.1, z, 0.008], [x, h, z, 0.03], [x, h + 0.2, z, 0.03], [x, h + 0.23, z, 0.005]], 5, [0.13, 0.07, 0.03], 0, false); } },
  log(S, far) { const g = new Shape(); g.tube([[0, -1.7, 0, 0.24], [0, 0, 0, 0.23], [0, 1.6, 0, 0.19], [0, 1.62, 0, 0.001]], far ? 5 : 9, W1); g.tube([[0.1, 0.5, 0, 0.07], [0.5, 0.9, 0.1, 0.03]], 5, W1); const o = S.p.length / 3; for (let i = 0; i < g.p.length; i += 3) S.v([g.p[i + 1], g.p[i] + 0.19, g.p[i + 2]], [g.n[i + 1], g.n[i], g.n[i + 2]], [g.u[i / 3 * 2], g.u[i / 3 * 2 + 1]], [g.c[i], g.c[i + 1], g.c[i + 2]], [0, 0.5, 1]); for (let i = 0; i < g.i.length; i += 3) S.i.push(o + g.i[i], o + g.i[i + 2], o + g.i[i + 1]); },
};

/* ---------- the material they all share: wind, seasons and snow ---------- */
const V0 = `attribute vec3 aLeaf; attribute vec4 iPos; attribute vec2 iRot; uniform float uT, uWind, uFarR, uNearR, uAut, uSnow, uSpr, uBare; uniform vec2 uCam; varying vec3 vTint; varying float vSnow;`;
const VP = `float ca = cos(iRot.x), sa = sin(iRot.x); float wd = distance(iPos.xz, uCam), grow = 1.0 - smoothstep(uFarR * 0.82, uFarR, wd);
  vec3 lp = transformed; float fall = step(0.5, aLeaf.x) * step(aLeaf.x, 1.5), gone = fall * step(1.0 - uBare * 1.02, fract(aLeaf.y * 7.31 + iRot.y)); lp = mix(lp, vec3(0.0, 2.5, 0.0), gone);
  transformed = vec3(ca * lp.x + sa * lp.z, lp.y, ca * lp.z - sa * lp.x) * iPos.w * grow; float bend = uWind * min(lp.y * lp.y * 0.0022, 0.12); vec2 ph = iPos.xz * 0.05;
  transformed.x += bend * (1.2 + sin(uT * 1.7 + ph.x + ph.y)); transformed.z += bend * 0.7 * sin(uT * 1.3 + ph.x * 1.7); float lf = step(0.5, aLeaf.x) * step(aLeaf.x, 3.5); transformed += lf * uWind * 0.045 * vec3(sin(uT * 4.3 + aLeaf.y * 40.0), sin(uT * 5.1 + aLeaf.y * 60.0), cos(uT * 3.7 + aLeaf.y * 50.0));
  transformed += iPos.xyz;`;
const uT = { value: 0 }, uCam = { value: new THREE.Vector2() };
function plantMat(map, far, near) {
  const u = { uT, uWind: N.wind, uFarR: far, uNearR: near, uAut: N.autumn, uSnow: N.snow, uSpr: N.spring, uBare: N.bare, uCam };
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.42, roughness: 0.88, envMapIntensity: 0.4 });
  m.onBeforeCompile = (q) => {
    Object.assign(q.uniforms, u);
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\n' + V0).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n { float c = cos(iRot.x), s = sin(iRot.x); objectNormal = vec3(c * objectNormal.x + s * objectNormal.z, objectNormal.y, c * objectNormal.z - s * objectNormal.x); }').replace('#include <begin_vertex>', `#include <begin_vertex>
      { float r = iRot.y, k = aLeaf.x; vec3 t = vec3(1.0);
        if (k > 0.5 && k < 1.5) { vec3 su = mix(vec3(0.085, 0.19, 0.03), vec3(0.15, 0.25, 0.045), r); vec3 au = r < 0.33 ? vec3(0.62, 0.36, 0.03) : r < 0.66 ? vec3(0.58, 0.17, 0.02) : vec3(0.42, 0.05, 0.02); if (k > 1.2 && r > 0.3) au = vec3(0.55, 0.05, 0.02); au *= 0.8 + 0.5 * fract(aLeaf.y * 3.7);
          vec3 sp = mix(vec3(0.19, 0.36, 0.06), vec3(0.24, 0.4, 0.08), r); if (k > 1.2 && r > 0.25) sp = mix(vec3(0.85, 0.42, 0.55), vec3(0.95, 0.78, 0.82), fract(r * 5.0)); float turn = clamp(uAut * 1.6 - fract(r * 9.0 + aLeaf.y * 0.4) * 0.6, 0.0, 1.0); t = mix(mix(su, sp, uSpr), au, turn); }
        else if (k > 1.5 && k < 2.5) t = mix(vec3(0.045, 0.115, 0.04), vec3(0.075, 0.15, 0.045), r);
        else if (k > 2.5 && k < 3.5) { t = mix(vec3(0.07, 0.165, 0.03), vec3(0.13, 0.22, 0.05), r); float fl = step(0.55, r) * step(0.72, aLeaf.y) * (1.0 - uSnow) * (1.0 - uAut); vec3 fc = r < 0.7 ? vec3(0.85, 0.2, 0.4) : r < 0.85 ? vec3(0.95, 0.85, 0.8) : vec3(0.5, 0.25, 0.8); t = mix(t, vec3(0.32, 0.17, 0.04), uAut * 0.7 * step(r, 0.6)); t = mix(t, fc, fl * (0.8 + 0.2 * uSpr)); }
        if (k > 0.5 && k < 3.5) t *= k > 2.5 ? 1.9 : 2.5; vTint = t; vSnow = uSnow * aLeaf.z; }
      ` + VP);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTint; varying float vSnow;')
      .replace('#include <map_fragment>', `vec2 tx = vMapUv * 1024.0; float mip = max(0.0, 0.5 * log2(max(dot(dFdx(tx), dFdx(tx)), dot(dFdy(tx), dFdy(tx))))); vec4 pic = texture2D(map, vMapUv); pic.a *= 1.0 + mip * 0.28; diffuseColor *= pic;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vTint;')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal; { float up = dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.92), vSnow * smoothstep(0.05, 0.6, up) * 0.9); }');
  };
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.42, side: THREE.DoubleSide });
  d.onBeforeCompile = (q) => { Object.assign(q.uniforms, u); q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\n' + V0).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VP); };
  return [m, d];
}

/* ---------- filling the land around you ---------- */
// how far each kind is drawn, and how close it turns into its detailed self (metres)
const REACH = (touch) => (touch ? { tree: 520, near: 75, bush: 190, small: 100 } : { tree: 1350, near: 150, bush: 420, small: 190 });
let veg = [], R, group, last = { x: 1e9, z: 1e9 }, waitN = 0; const reachU = {}, tilesAt = { wait: 0 };
export function init(scene, touch) {
  group = new THREE.Group(); scene.add(group); R = REACH(touch); const map = atlas(), cls = (k) => (k < 6 ? 'tree' : k === 6 ? 'bush' : 'small'); for (const k of ['tree', 'near', 'bush', 'small']) reachU[k] = { value: R[k] };
  const mats = Object.fromEntries(['tree', 'bush', 'small'].map((k) => [k, plantMat(map, reachU[k], reachU.near)]));
  KINDS.forEach((name, k) => { const mk = (far) => { const S = new Shape(); sd = 11 + k * 97 + (far ? 1 : 0); make[name](S, far); const g = S.geo(), cap = far ? (k < 6 ? (touch ? 2600 : 12000) : k === 6 ? (touch ? 1800 : 6000) : 1500) : (k === 6 ? 1500 : 700), a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iPos', a); g.setAttribute('iRot', b); g.instanceCount = 0; const M = mats[cls(k)], m = new THREE.Mesh(g, M[0]); m.customDepthMaterial = M[1]; m.frustumCulled = false; m.castShadow = !far; m.receiveShadow = !far; m.visible = false; group.add(m); return { g, a, b, cap, n: 0, m }; };
    veg.push({ near: mk(false), far: mk(true), r: R[cls(k)], rn: k < 6 ? R.near : k === 6 ? R.near * 0.55 : R.near * 0.6 }); });
  buildFlock(); buildSky(scene, touch);
}
// one tree on its own, so it can fall over
export function lone(p) {
  const v = veg[p[0]].near, g = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color', 'aLeaf']) g.setAttribute(k, v.g.attributes[k]); g.setIndex(v.g.index);
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(new Float32Array([0, 0, 0, p[4]]), 4)); g.setAttribute('iRot', new THREE.InstancedBufferAttribute(new Float32Array([p[5], p[6]]), 2)); g.instanceCount = 1;
  const m = new THREE.Mesh(g, v.m.material); m.customDepthMaterial = v.m.customDepthMaterial; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; return m;
}
export function forget() { last.x = 1e9; }
function fill(cam, budget) {
  // gather squares from the middle outwards; ones not worked out yet wait for a later frame
  const T = Math.ceil(R.tree / TILE), cx = Math.floor(cam.x / TILE), cz = Math.floor(cam.z / TILE), thin = R.tree * 0.55; let late = 0, spent = 0; for (const v of veg) v.near.n = v.far.n = 0;
  for (const [i, j] of rings(T)) {
    const dx = (cx + i + 0.5) * TILE - cam.x, dz = (cz + j + 0.5) * TILE - cam.z, d = Math.hypot(dx, dz); if (d > R.tree + 71) continue; if (!hasPlants(cx + i, cz + j)) { if (spent > budget) { late++; continue; } const t = performance.now(); plantsIn(cx + i, cz + j); spent += performance.now() - t; }
    const small = d < R.bush + 71;
    for (const p of plantsIn(cx + i, cz + j)) { if (p.dead) continue; const k = p[0]; if (k > 5 && !small) continue; const v = veg[k], D = Math.hypot(p[1] - cam.x, p[3] - cam.z); if (D > v.r || (D > thin && k < 6 && p[6] > 0.6)) continue; const s = D < v.rn && v.near.n < v.near.cap ? v.near : v.far; if (s.n >= s.cap) continue; const o = s.n * 4, A = s.a.array, B = s.b.array; A[o] = p[1] - last.x; A[o + 1] = p[2]; A[o + 2] = p[3] - last.z; A[o + 3] = p[4]; B[s.n * 2] = p[5]; B[s.n * 2 + 1] = p[6]; s.n++; }
  }
  for (const v of veg) for (const s of [v.near, v.far]) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) { for (const [a, k] of [[s.a, 4], [s.b, 2]]) { a.clearUpdateRanges(); a.addUpdateRange(0, s.n * k); a.needsUpdate = true; } } }
  return late;
}
let ringT = -1, ringL; function rings(T) { if (ringT !== T) { ringT = T; ringL = []; for (let i = -T; i <= T; i++) for (let j = -T; j <= T; j++) ringL.push([i, j]); ringL.sort((a, b) => Math.hypot(...a) - Math.hypot(...b)); } return ringL; }

/* ---------- a flock of birds ---------- */
let birds, bird = [], flock = { x: 1e9, z: 0, y: 40, a: 0 }; const BN = 22;
function buildFlock() {
  const g = new THREE.InstancedBufferGeometry(), p = [0, 0, 0.35, 0.07, 0, -0.1, -0.07, 0, -0.1, 0, 0, 0.2, 0, 0, -0.12, 0.75, 0, -0.08, 0, 0, 0.2, -0.75, 0, -0.08, 0, 0, -0.12, 0, 0, -0.1, 0.1, 0, -0.38, -0.1, 0, -0.38]; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(BN * 4), 4)); g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(BN), 1)); g.instanceCount = BN;
  const m = new THREE.MeshBasicMaterial({ color: 0x15171b, side: THREE.DoubleSide }); m.onBeforeCompile = (q) => { q.uniforms.uT = uT; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 iB; attribute float iF; uniform float uT;').replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.y += abs(position.x) * 0.75 * sin(uT * 9.0 * (0.85 + 0.3 * iF) + iF * 20.0) * step(0.0, sin(uT * 0.7 + iF * 9.0) + 0.75); { float c = cos(iB.w), s = sin(iB.w); transformed.xz = vec2(c * transformed.x + s * transformed.z, c * transformed.z - s * transformed.x); } transformed += iB.xyz;'); };
  birds = new THREE.Mesh(g, m); birds.frustumCulled = false; group.add(birds); for (let i = 0; i < BN; i++) bird.push({ o: [rr(-14, 14), rr(-4, 4), rr(-14, 14)], f: rnd() });
}
function flyBirds(dt, cam, show) {
  birds.visible = show; if (!show) return; if (Math.hypot(flock.x - cam.x, flock.z - cam.z) > 420) { const a = Math.random() * 6.283; flock.x = cam.x + Math.sin(a) * 300; flock.z = cam.z + Math.cos(a) * 300; flock.a = a + 3.14 + rr(-0.5, 0.5); flock.y = 26 + Math.random() * 34; }
  flock.a += Math.sin(uT.value * 0.21) * dt * 0.22; flock.x += Math.sin(flock.a) * 11 * dt; flock.z += Math.cos(flock.a) * 11 * dt; const g = Math.max(WATER, groundYw(flock.x, flock.z, 40)), B = birds.geometry.attributes.iB, F = birds.geometry.attributes.iF, t = uT.value;
  bird.forEach((b, i) => { const k = b.f * 6.283; B.setXYZW(i, flock.x - ORIGIN.x + b.o[0] + 3 * Math.sin(t * 0.5 + k), g + flock.y + b.o[1] + 1.5 * Math.sin(t * 0.8 + k * 2), flock.z - ORIGIN.z + b.o[2] + 3 * Math.cos(t * 0.43 + k), flock.a + 0.25 * Math.sin(t * 0.5 + k)); F.setX(i, b.f); }); B.needsUpdate = F.needsUpdate = true;
}

/* ---------- clouds you can fly through ---------- */
let puffs, PC, clouds = [], cloudT = 9, rain, snow, bolt, boltT = 9; const CELLC = 1150, cu = { uLit: { value: new THREE.Color() }, uDim: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uA: { value: 1 }, uFlash: N.flash, uFar: { value: 7000 }, uBase: { value: new THREE.Vector3() } };
export function cloudTexture() {      // soft and lumpy, brighter where it bulges
  const S = 256, n = new Float32Array(S * S), lat = []; for (let o = 0; o < 5; o++) { const m = 4 << o, a = new Float32Array((m + 1) * (m + 1)); for (let i = 0; i < a.length; i++) a[i] = rnd(); lat.push([m, a]); }
  let amp = 1; for (const [m, a] of lat) { for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * m, v = y / S * m, i = u | 0, j = v | 0, f = ss(0, 1, u - i), h = ss(0, 1, v - j), k = j * (m + 1) + i; n[y * S + x] += amp * ((a[k] * (1 - f) + a[k + 1] * f) * (1 - h) + (a[k + m + 1] * (1 - f) + a[k + m + 2] * f) * h); } amp *= 0.55; }
  const d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * 2 - 1, v = y / S * 2 - 1, r = Math.sqrt(u * u + v * v), q = n[y * S + x] / 2.1, a = Math.max(0, Math.min(1, (1.02 - r) * 2.3 - (1 - q) * 1.5 + 0.28)) * ss(1, 0.72, r), i = (y * S + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255 * Math.min(1, 0.35 + q * 0.85); d[i + 3] = 255 * a * a * (3 - 2 * a); }
  const t = new THREE.DataTexture(d, S, S); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const LD = { v0: '#include <logdepthbuf_pars_vertex>', v1: '#include <logdepthbuf_vertex>', f0: '#include <logdepthbuf_pars_fragment>', f1: '#include <logdepthbuf_fragment>', end: '#include <tonemapping_fragment>\n#include <colorspace_fragment>' };
function buildSky(scene, touch) {
  PC = touch ? 420 : 1500; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]);
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(PC * 4), 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(PC * 4), 4)); g.instanceCount = 0;
  puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...cu, map: { value: cloudTexture() } },
    vertexShader: `#include <common>
      ${LD.v0}
      attribute vec4 iP, iS; varying vec2 vU; varying float vA, vS, vK; uniform float uFar; uniform vec3 uSun, uBase; void main() { float c = cos(iS.y), s = sin(iS.y); vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * iP.w; vec4 mv = viewMatrix * vec4(iP.xyz + uBase, 1.0); float d = length(mv.xyz); mv.xy += q; vU = uv0(); vK = q.y / iP.w; vS = iS.x; vA = iS.z * smoothstep(iP.w * 0.12, iP.w * 0.75, d) * (1.0 - smoothstep(uFar * 0.6, uFar, d)); gl_Position = projectionMatrix * mv; if (vA < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      ${LD.v1}
      }`.replace('uv0()', 'position.xy + 0.5'),
    fragmentShader: `#include <common>
      ${LD.f0}
      uniform sampler2D map; uniform vec3 uLit, uDim; uniform float uA, uFlash; varying vec2 vU; varying float vA, vS, vK; void main() {
      ${LD.f1}
      vec4 t = texture2D(map, vU); float a = t.a * vA * uA; if (a < 0.004) discard; float l = clamp(vS + vK * 0.45 + (t.r - 0.7) * 0.7, 0.0, 1.0); gl_FragColor = vec4(mix(uDim, uLit, l) + vec3(0.7, 0.75, 1.0) * uFlash * (0.3 + 0.5 * t.r), a);
      ${LD.end}
      }` })); puffs.frustumCulled = false; puffs.renderOrder = 3; scene.add(puffs);
  // rain and snow live in a box that travels with you and wraps round
  const drops = (n, B, streak) => { const s = [], e = []; for (let i = 0; i < n; i++) { const a = [rnd(), rnd(), rnd()]; s.push(...a); e.push(0); if (streak) { s.push(...a); e.push(1); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(s, 3)); q.setAttribute('aE', new THREE.Float32BufferAttribute(e, 1));
    const u = { uB: { value: B }, uOff: { value: new THREE.Vector3() }, uV: { value: new THREE.Vector3() }, uK: { value: 0 }, uMin: { value: 0 }, uT, uPx: { value: 1 }, uL: { value: 1 } };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `#include <common>
      ${LD.v0}
      attribute float aE; uniform vec3 uB, uOff, uV; uniform float uK, uMin, uT, uPx; varying float vA; void main() { vec3 p = position * uB + uOff; ${streak ? '' : 'p.xz += 0.6 * vec2(sin(uT * 1.3 + position.x * 90.0), cos(uT * 1.1 + position.z * 70.0));'} p = mod(p, uB) - uB * 0.5; float d = length(p); vA = (1.0 - smoothstep(uB.x * 0.3, uB.x * 0.5, length(p.xz))) * smoothstep(uMin, uMin + 0.6, d) * step(fract(position.x * 91.7 + position.y * 37.3), uK); p += uV * aE; vec4 mv = viewMatrix * vec4(p + cameraPosition, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = clamp(uPx * 0.05 * (0.6 + position.y) / max(0.3, -mv.z), 1.0, 26.0); if (vA < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vA *= 1.0 - 0.75 * aE;
      ${LD.v1}
      }`, fragmentShader: `#include <common>
      ${LD.f0}
      uniform float uL; varying float vA; void main() {
      ${LD.f1}
      ${streak ? 'gl_FragColor = vec4(vec3(0.62, 0.7, 0.8) * uL, vA * 0.42);' : 'float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard; gl_FragColor = vec4(vec3(0.92, 0.95, 1.0) * uL, vA * (1.0 - r * r) * 0.9);'}
      ${LD.end}
      }` });
    const o = streak ? new THREE.LineSegments(q, m) : new THREE.Points(q, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; scene.add(o); return o; };
  rain = drops(touch ? 2200 : 7500, new THREE.Vector3(36, 26, 36), true); snow = drops(touch ? 1800 : 6500, new THREE.Vector3(40, 26, 40), false);
  bolt = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uK: { value: 0 } }, vertexShader: `#include <common>
    ${LD.v0}
    attribute vec2 aW; varying vec2 vW; void main() { vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    ${LD.v1}
    }`, fragmentShader: `#include <common>
    ${LD.f0}
    uniform float uK; varying vec2 vW; void main() {
    ${LD.f1}
    float e = 1.0 - abs(vW.x); gl_FragColor = vec4((vec3(0.35, 0.45, 1.0) * e * e * 1.2 + vec3(1.0) * smoothstep(0.6, 0.85, e) * 5.0) * uK * vW.y, 1.0);
    ${LD.end}
    }` })); bolt.frustumCulled = false; bolt.visible = false; bolt.renderOrder = 4; scene.add(bolt);
}
function strike(cam) {      // a jagged path from cloud to ground, with forks
  const a = C.aim ?? Math.random() * 6.283, d = 350 + Math.random() * 2300, x = cam.x + Math.sin(a) * d, z = cam.z + Math.cos(a) * d, y0 = Math.max(WATER, groundYw(x, z)), top = 850, pos = [], w = [], idx = [], sx = Math.cos(a), sz = -Math.sin(a), wide = 1.6 + d * 0.0032;
  const path = (px, py, off, end, k, depth) => { let X = px, o = off, y = py; const n = Math.max(5, Math.round((py - end) / 34)), base = pos.length / 3; for (let i = 0; i <= n; i++) { const f = i / n; y = py + (end - py) * f; if (i) o += rr(-1, 1) * 26 * (depth ? 1.2 : 1 - f * 0.4) + (depth ? k * 11 : -o * 0.09 * f); const ww = wide * (depth ? 0.45 * (1 - f * 0.8) : 1), L = depth ? 0.6 * (1 - f) + 0.1 : 1; for (const s of [-1, 1]) { pos.push(sx * (o + s * ww), y - y0, sz * (o + s * ww)); w.push(s, L); } if (i) { const q = base + i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } if (depth < 2 && i > 1 && i < n - 2 && Math.random() < (depth ? 0.12 : 0.2)) forks.push([y, o, y - rr(90, 260), Math.random() < 0.5 ? -1 : 1, depth + 1]); } };
  const forks = []; path(0, top, rr(-90, 90), y0, 0, 0); while (forks.length && pos.length < 9000) { const [y, o, e, k, q] = forks.shift(); path(0, y, o, Math.max(y0 + 20, e), k, q); }
  bolt.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 2)); g.setIndex(idx); bolt.geometry = g; bolt.userData.at = { x, y: y0, z }; boltT = 0; N.flash.value = 1 - 0.55 * Math.min(1, d / 2600); return { x: x - ORIGIN.x, y: y0, z: z - ORIGIN.z, d };
}
function drawClouds(cam, dt, alt, camera) {
  if ((cloudT += dt) > 0.3) {      // choose the clouds near you and sort them, far ones first
    cloudT = 0; const [dx, dz] = N.drift.value, wx = cam.x - dx, wz = cam.z - dz, far = cu.uFar.value, r = Math.ceil(far / CELLC), ci = Math.floor(wx / CELLC), cj = Math.floor(wz / CELLC), cov = C.cover; clouds.length = 0;
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      const h = hash(i, j, 100), on = ss(h - 0.06, h + 0.08, cov * 0.98); if (on < 0.02) continue; const bx = (i + 0.2 + 0.6 * hash(i, j, 101)) * CELLC, bz = (j + 0.2 + 0.6 * hash(i, j, 102)) * CELLC, by = 780 + 420 * hash(i, j, 103) * (1 - 0.6 * C.storm), big = (0.7 + 0.8 * hash(i, j, 104)) * (1 + 0.35 * cov), D = Math.hypot(bx - wx, bz - wz); if (D > far) continue; const n = Math.round((touchy() ? 7 : 13) * big * (D > far * 0.55 ? 0.65 : 1));
      for (let k = 0; k < n; k++) { const a = hash(i + k * 7, j, 105) * 6.283, q = Math.sqrt(hash(i, j + k * 5, 106)), up = hash(i + k, j - k, 107) * (1 - q * 0.75), s = (330 - 130 * q) * big * (0.75 + 0.5 * hash(i - k, j + k, 108)); clouds.push([bx + dx + Math.cos(a) * q * 430 * big, by + up * 330 * big * (1 + C.storm * 0.8) + s * 0.18, bz + dz + Math.sin(a) * q * 300 * big, s, 0.24 + 0.72 * up + 0.08 * q, (k * 2.4 + h * 6) % 6.283, on * 0.8]); }
    }
    for (const c of clouds) c.d = (c[0] - cam.x) ** 2 + (c[1] - cam.y) ** 2 + (c[2] - cam.z) ** 2; clouds.sort((a, b) => b.d - a.d); if (clouds.length > PC) clouds.splice(0, clouds.length - PC);
    const P = puffs.geometry.attributes.iP, S = puffs.geometry.attributes.iS; clouds.forEach((c, i) => { P.setXYZW(i, c[0] - cam.x, c[1], c[2] - cam.z, c[3]); S.setXYZW(i, c[4], c[5], c[6], 0); }); P.needsUpdate = S.needsUpdate = true; puffs.geometry.instanceCount = clouds.length; puffs.userData.at = { x: cam.x, z: cam.z };
  }
}
let isT = false; const touchy = () => isT;

const _d = new THREE.Vector3(), eye = new THREE.Vector3(); let eyeAt = null, birdOn = true;
// cam: world place of the camera. returns a lightning strike when one happens
export function update(dt, camera, cam, o) {      // o: { show, moon, alt, sun, first, light, touch }
  uT.value += dt; isT = o.touch; const on = o.show && !o.moon; group.visible = on; let hit = null; camera.getWorldPosition(eye);
  if (on) {
    const high = o.alt > 3800; if (!high) { const moved = Math.hypot(cam.x - last.x, cam.z - last.z); if (moved > 28 || tilesAt.wait) { last.x = cam.x; last.z = cam.z; tilesAt.wait = fill(cam, o.budget ?? 5); } group.children.forEach((m) => { if (m !== birds) m.position.set(last.x - ORIGIN.x, 0, last.z - ORIGIN.z); }); uCam.value.set(cam.x - last.x, cam.z - last.z); } for (const v of veg) for (const s of [v.near, v.far]) s.m.visible = !high && s.n > 0;
    flyBirds(dt, cam, o.alt < 400 && C.fall < 0.3);
  }
  const sky = on && o.alt < 20000; puffs.visible = sky; if (sky) { cu.uFar.value = o.touch ? 5200 : 8500; drawClouds(cam, dt, o.alt, camera); const a = puffs.userData.at; puffs.position.set(0, 0, 0); shiftPuffs(a); cu.uA.value = 1 - ss(12000, 20000, o.alt); const L = o.light, g = N.gloom.value; cu.uLit.value.setRGB(1.15 * L, 1.15 * L, 1.18 * L).multiplyScalar(1 - 0.77 * g); cu.uDim.value.setRGB(0.5, 0.56, 0.68).multiplyScalar(L * (1 - 0.57 * g)); }
  // how fast the air moves past you, so rain slants when you drive
  if (!eyeAt) eyeAt = { x: cam.x, y: cam.y, z: cam.z }; const vx = dt > 0 ? (cam.x - eyeAt.x) / dt : 0, vy = dt > 0 ? (cam.y - eyeAt.y) / dt : 0, vz = dt > 0 ? (cam.z - eyeAt.z) / dt : 0; eyeAt = { x: cam.x, y: cam.y, z: cam.z };
  const below = on && o.alt < 1000 ? 1 - ss(700, 1000, o.alt) : 0, W = C.windV;
  for (const [obj, k, fall, w] of [[rain, C.rain * below, 11, 4], [snow, C.snowing * below, 1.7, 2.4]]) {
    obj.visible = k > 0.02 && !o.under; if (!obj.visible) continue; const u = obj.material.uniforms, B = u.uB.value, f = obj.userData.f || (obj.userData.f = { x: 0, y: 0, z: 0 }); f.x += w * W * dt; f.y -= fall * dt; f.z += w * 0.45 * W * dt; const md = (a, b) => ((a % b) + b) % b; u.uOff.value.set(md(f.x - cam.x, B.x), md(f.y - cam.y, B.y), md(f.z - cam.z, B.z)); u.uK.value = k; u.uMin.value = o.first ? 2.3 : 0.4; u.uPx.value = innerHeight * Math.min(devicePixelRatio, 2) * 1.2; u.uL.value = 0.45 + 0.7 * o.light;
    _d.set(w * W - vx, -fall - vy, w * 0.45 * W - vz).multiplyScalar(-0.04); if (_d.length() > 2.6) _d.setLength(2.6); u.uV.value.copy(_d);
  }
  if (on && below > 0 && C.storm > 0.55) { C.bolt -= dt; if (C.bolt <= 0) { C.bolt = 5 + Math.random() * 9; hit = strike(cam); } }
  boltT += dt; const bk = boltT < 0.45 ? (boltT < 0.12 ? 1 : Math.exp(-(boltT - 0.12) * 9)) : 0; bolt.visible = on && bk > 0.02; if (bolt.visible) { const a = bolt.userData.at; bolt.position.set(a.x - ORIGIN.x, a.y, a.z - ORIGIN.z); bolt.material.uniforms.uK.value = bk; }
  return hit;
}
function shiftPuffs(a) { puffs.material.uniforms.uBase.value.set(a.x - ORIGIN.x, 0, a.z - ORIGIN.z); }
// slower machines get a shorter view of the trees and fewer clouds
export function lighten() { if (R.tree < 330) return false; for (const k of ['tree', 'near', 'bush', 'small']) { R[k] *= 0.72; reachU[k].value = R[k]; } veg.forEach((v, k) => { v.r *= 0.72; v.rn *= 0.72; }); PC = Math.round(PC * 0.7); last.x = 1e9; return true; }
export const stats = () => veg.map((v, i) => [KINDS[i], v.near.n, v.far.n].join(':')).join(' ') + ' puffs:' + clouds.length + ' wait:' + tilesAt.wait;
