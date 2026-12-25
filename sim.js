// sim.js - the physics side of the Muscle Car Test Drive: ground, road, bumps, vehicles, props and AI drivers.
// No three.js in here: it runs the same in the browser and in node (for testing).
// World axes: +Z = down the road, +Y = up, +X = left when you face +Z. Metres, kilograms, seconds.

// The world has no edge. Everything near you is kept close to 0,0,0 so the numbers stay exact, and ORIGIN remembers
// where that really is. The flat world is laid over the Earth map: +Z is north, -X is east, 111 km to a degree.
export const PLACE = { moon: false };           // which world is under you
export const ORIGIN = { x: 0, z: 0 };
export const HOME = { lat: 38.5, lon: -91 };
export const R_EARTH = 6371000, M_PER_DEG = Math.PI * R_EARTH / 180;
export const WATER = -6;                       // every river, lake and sea is at this height
export const ROAD = { halfW: 12.6, laneW: 3.6, median: 0.3, fast: -23.5, fastHalf: 6.5, left: 13.8, right: -31 };
// right-hand traffic: going +Z you keep to the right, which is -X. The fast lane is on its own, further right.
export const LANES = { fwd: [-2.1, -5.7, -9.3], back: [2.1, 5.7, 9.3] };
export const roadX = () => -ORIGIN.x;          // where the middle of the road is right now

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mixn = (a, b, t) => a + (b - a) * t;

/* ---------- noise: the same numbers every time, everywhere ---------- */
export function hash(ix, iz, k = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(k | 0, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, z, k = 0) {
  const ix = Math.floor(x), iz = Math.floor(z); let fx = x - ix, fz = z - iz;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = hash(ix, iz, k), b = hash(ix + 1, iz, k), c = hash(ix, iz + 1, k), d = hash(ix + 1, iz + 1, k);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/* ---------- where in the world ---------- */
export function toLatLon(x, z) { return { lat: clamp(HOME.lat + z / M_PER_DEG, -90, 90), lon: HOME.lon - x / M_PER_DEG }; }
export function fromLatLon(lat, lon) { let d = lon - HOME.lon; d -= 360 * Math.round(d / 360); return { x: -d * M_PER_DEG, z: (lat - HOME.lat) * M_PER_DEG }; }
let OCEAN = null;
export function setOcean(w, h, data) { OCEAN = { w, h, data }; }
function oceanD(x, z) {                          // metres to the coast: below zero is sea
  if (!OCEAN) return 1e6;
  const { w, h, data } = OCEAN, g = toLatLon(x, z);
  const u = (g.lon + 180) / 360 * w - 0.5, v = clamp((90 - g.lat) / 180 * h - 0.5, 0, h - 1.001);
  const iu = Math.floor(u), iv = Math.floor(v), fu = u - iu, fv = v - iv, u0 = ((iu % w) + w) % w, u1 = (u0 + 1) % w;
  const m = mixn(mixn(data[iv * w + u0], data[iv * w + u1], fu), mixn(data[(iv + 1) * w + u0], data[(iv + 1) * w + u1], fu), fv) / 255;
  if (m < 0.02) return 1e6; if (m > 0.98) return -1e5;
  return (0.5 - m) * 39000 + (vnoise(x / 2600, z / 2600, 5) - 0.5) * 2600 + (vnoise(x / 520, z / 520, 6) - 0.5) * 420;
}

/* ---------- rivers, lakes and ponds: metres to the water's edge, below zero is in the water ---------- */
const riverZ = (n) => (n >= 0 ? 4700 + n * 2600 : -1900 + (n + 1) * 2600) + (hash(n, 7) - 0.5) * 900;
function riverD(x, z) {
  const n0 = z >= 1400 ? Math.max(0, Math.round((z - 4700) / 2600)) : Math.min(-1, Math.round((z + 1900) / 2600) - 1);
  let best = 1e6;
  for (let n = n0 - 1; n <= n0 + 1; n++) {
    const zr = riverZ(n); if (Math.abs(z - zr) > 420) continue;
    const p = hash(n, 11) * 6.28, q = hash(n, 12) * 6.28;
    const zc = zr + 130 * Math.sin(x / 430 + p) + 45 * Math.sin(x / 150 + q), sl = 0.302 * Math.cos(x / 430 + p) + 0.3 * Math.cos(x / 150 + q);
    best = Math.min(best, Math.abs(z - zc) / Math.sqrt(1 + sl * sl) - (24 + 9 * Math.sin(x / 310 + p)));
  }
  return best;
}
const PLACED = [[300, 270, 130], [82, -92, 15]];       // a lake and a pond right by the start
const clearOf = (x, z, r) => (x > 60 + r || x < -80 - r) && (x > 70 + r || x < -2050 - r || z < -750 - r || z > 3950 + r);
function pool(x, z, cell, k, chance, r0, r1) {
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
  if (hash(cx, cz, k) > chance) return 1e6;
  const R = r0 + (r1 - r0) * hash(cx, cz, k + 1), room = cell / 2 - R * 1.25 - (r1 > 60 ? 90 : 40);
  const mx = (cx + 0.5) * cell + (hash(cx, cz, k + 2) * 2 - 1) * Math.max(0, room), mz = (cz + 0.5) * cell + (hash(cx, cz, k + 3) * 2 - 1) * Math.max(0, room);
  if (!clearOf(mx, mz, R * 1.25 + (r1 > 60 ? 90 : 40))) return 1e6;
  return blob(x, z, mx, mz, R, k + cx * 3 + cz);
}
function blob(x, z, mx, mz, R, s) {
  const dx = x - mx, dz = z - mz, d = Math.sqrt(dx * dx + dz * dz); if (d > R * 1.3 + 110) return 1e6;
  const a = Math.atan2(dz, dx); return d - R * (1 + 0.14 * Math.sin(a * 2 + s) + 0.08 * Math.sin(a * 3 + s * 2.1) + 0.04 * Math.sin(a * 7 + s));
}

/* ---------- ground height ---------- */
// the road: long, low swells, gentle enough to take at 760 mph; flat round the start
const roadYw = (z) => ss(60, 1900, Math.abs(z)) * (3.0 * Math.sin(z / 760) + 0.9 * Math.sin(z / 330 + 0.7));
export const roadY = (z) => roadYw(z + ORIGIN.z);
export const RUNWAY = { x: -260, half: 30, z0: -200, z1: 3500 };
export const PAD = { x: -700, z: 520, r: 110 };
export const PAD2 = { x: -930, z: 330, r: 45 };
export const PAD3 = { x: -1650, z: 700, r: 235 };      // room for a 340 m wing
export const STRIP2 = { x: -214, half: 12, z0: -200, z1: 1300 };      // a strip of its own for the fighter
export const HPAD = { x: -306, z: -160, r: 13 };                     // and a round pad for the helicopter
export const HALL = { x0: 40, x1: 140, z0: 22, z1: 154 };      // the crusher works and its yard
function flat(x, z) {                            // 0 on the runway and the launch pads, 1 well away from them
  if (x > -60) { const hx = Math.max(HALL.x0 - 26 - x, x - HALL.x1, 0), hz = Math.max(HALL.z0 - z, z - HALL.z1, 0); return hx > 45 || hz > 45 ? 1 : ss(0, 45, Math.hypot(hx, hz)); }
  if (x > -90 || x < -2100 || z < -700 || z > 4100) return 1;
  const dx = Math.max(Math.abs(x - RUNWAY.x) - 62, 0), dz = Math.max(RUNWAY.z0 - 60 - z, z - RUNWAY.z1 - 60, 0);
  const a = Math.hypot(dx, dz), b = Math.hypot(x - PAD.x, z - PAD.z) - PAD.r, c = Math.hypot(x - PAD2.x, z - PAD2.z) - PAD2.r, d = Math.hypot(x - PAD3.x, z - PAD3.z) - PAD3.r;
  return ss(0, 130, Math.min(a, b, c, d));
}
const beach = (d) => WATER + (d < 0 ? Math.max(-13, d * 0.13) : Math.min(1.3, d * 0.11));
const carve = (h, d, B) => { if (d > B) return h; const n = d < 4 ? beach(d) : mixn(beach(d), h, ss(4, B, d)); return d < 0 || h < WATER ? Math.min(h, n) : n; };
// x, z in world metres; s is how far apart the samples are, so far-off ground skips the small bumps
function crater(x, z, cell, k, chance, r0, r1) {      // a bowl with a raised rim
  const cx = Math.floor(x / cell), cz = Math.floor(z / cell); if (hash(cx, cz, k) > chance) return 0;
  const q = hash(cx, cz, k + 1), R = r0 + (r1 - r0) * q * q, room = cell / 2 - R * 1.6, dx = x - (cx + 0.5) * cell - (hash(cx, cz, k + 2) * 2 - 1) * room, dz = z - (cz + 0.5) * cell - (hash(cx, cz, k + 3) * 2 - 1) * room, t = Math.sqrt(dx * dx + dz * dz) / R;
  if (t > 1.6) return 0; const d = Math.min(R * 0.24, 15); return t < 1 ? d * (t * t * 1.25 - 1) : d * 0.25 * (1 - ss(1, 1.6, t));
}
function moonYw(x, z, s) {
  let h = 16 + vnoise(x / 900, z / 900, 50) * 20 + vnoise(x / 210, z / 210, 51) * 4; if (s < 5) h += (vnoise(x / 11, z / 11, 52) - 0.5) * 0.4;
  if (s < 400) h += crater(x, z, 1300, 60, 0.85, 80, 390); if (s < 60) h += crater(x, z, 300, 70, 0.85, 14, 88); if (s < 10) h += crater(x, z, 64, 80, 0.75, 3, 15);
  return h;
}
/* ---------- craters: where something heavy hit the ground hard ---------- */
// c: { x, z: middle (map), R: radius of the rim, d: depth, a: which way it was going, s: how stretched, p: three numbers for the ragged edge, wing: a long shallow scar, reach }
const CR = { earth: [], moon: [] }; export let FINE = 4; export const setFine = (n) => { FINE = n; };
export const craters = () => (PLACE.moon ? CR.moon : CR.earth), craterLists = CR;
// concrete that does not give way: the crushing works, the crane base and the launch pads. 0 there, 1 a few metres away
export function soft(x, z) {
  if (PLACE.moon) return 1; const a = Math.hypot(Math.max(12 - x, x - 142, 0), Math.max(21 - z, z - 155, 0)), b = Math.hypot(Math.max(Math.abs(x - 17.8) - 4.6, 0), Math.max(Math.abs(z + 3) - 4.6, 0)), c = Math.hypot(x - PAD.x, z - PAD.z) - 72, e = Math.hypot(x - PAD2.x, z - PAD2.z) - 36;
  return ss(0, 7, Math.min(a, b, c, e));
}
const inCrater = (c, x, z) => {      // 1 at the rim, 0 in the middle. Oblique hits make a longer hole, and no rim is a perfect circle
  const dx = x - c.x, dz = z - c.z, u = (dx * c.sa + dz * c.ca) / c.s, w = dx * c.ca - dz * c.sa, r = Math.hypot(u, w), q = r > 1e-6 ? Math.atan2(u, w) : 0; c.q = q;
  return r / (c.R * (1 + 0.07 * Math.sin(2 * q + c.p[0]) + 0.055 * Math.sin(3 * q + c.p[1]) + 0.04 * Math.sin(5 * q + c.p[2])));
};
// tarmac and concrete sheets break round the hole and stay flat further out
const tar = (x, z) => !PLACE.moon && ((x < ROAD.left && x > ROAD.right) || (Math.abs(x - RUNWAY.x) < RUNWAY.half && z > RUNWAY.z0 && z < RUNWAY.z1) || (Math.abs(x - STRIP2.x) < STRIP2.half && z > STRIP2.z0 && z < STRIP2.z1) || Math.hypot(x - HPAD.x, z - HPAD.z) < HPAD.r || Math.hypot(x - PAD3.x, z - PAD3.z) < 196);
export function craterD(x, z) {
  const L = craters(); let dig = 0, rim = 0, T = null;
  for (const c of L) {
    if (Math.abs(x - c.x) > c.reach || Math.abs(z - c.z) > c.reach) continue; T = T ?? tar(x, z); const t = inCrater(c, x, z), hr = c.d * 0.2; if (T && t > 1.5) continue; const flat = T ? 1 - ss(1.15, 1.5, t) : 1;
    if (t < 1) { const h = (c.d + hr) * Math.pow(t, 2.3) - c.d; if (h < dig) dig = h; if (h > rim) rim = h; } else if (t < 3) rim = Math.max(rim, flat * hr * (1 / (t * t * t) - 0.037) / 0.963);
    if (c.R > 2.4 && t < 2.4) { const k = c.d * 0.11 * (vnoise(x / (c.R * 0.17), z / (c.R * 0.17), 201) - 0.5) * ss(0.15, 0.7, t) * (1 - ss(1.5, 2.4, t)) * flat; if (t < 1) dig += k; else rim += k; }
    if (c.wing && !T) { const dx = x - c.x, dz = z - c.z, l = Math.abs(dx * c.wing.x + dz * c.wing.z) / c.wing.len, w = Math.abs(dx * c.wing.z - dz * c.wing.x) / (c.wing.w * (1.15 - 0.6 * l)); if (l < 1 && w < 1.7) { const e = 1 - ss(0.75, 1, l); if (w < 1) dig = Math.min(dig, -c.wing.d * (1 - w * w) * e * (1 - 0.45 * l)); else rim = Math.max(rim, c.wing.d * 0.22 * e * Math.sin((w - 1) / 0.7 * Math.PI)); } }
  }
  return dig || rim ? (dig + rim) * soft(x, z) : 0;
}
// how much fresh soil lies here, and how burnt it is (0-1 each)
export function scar(x, z, out) {
  out[0] = out[1] = 0; for (const c of craters()) {
    if (Math.abs(x - c.x) > c.reach || Math.abs(z - c.z) > c.reach) continue; const t = inCrater(c, x, z), q = c.q, ray = 0.5 + 0.28 * Math.sin(q * 7 + c.p[0] * 3) + 0.22 * Math.sin(q * 13 + c.p[1] * 5), a = t < 1.12 || (t < 1.55 && tar(x, z)) ? 1 : Math.max(0, 1 - (t - 1.12) / (0.5 + 1.75 * ray)); out[0] = Math.max(out[0], a); out[1] = Math.max(out[1], c.fire * (1 - ss(0.25, 1.5 + 0.8 * ray, t)));
    if (c.wing) { const dx = x - c.x, dz = z - c.z, l = Math.abs(dx * c.wing.x + dz * c.wing.z) / c.wing.len, w = Math.abs(dx * c.wing.z - dz * c.wing.x) / (c.wing.w * (1.15 - 0.6 * l)); if (l < 1.03 && w < 2) { const e = (1 - ss(0.9, 1.03, l)) * (1 - ss(1, 2, w)); out[0] = Math.max(out[0], e); out[1] = Math.max(out[1], e * c.fire * 0.6); } }
  } const k = soft(x, z); out[0] *= k; return out;
}
export const crTouch = (x0, z0, w, l = w, k = 1) => craters().some((c) => c.x + c.reach * k > x0 && c.x - c.reach * k < x0 + w && c.z + c.reach * k > z0 && c.z - c.reach * k < z0 + l);
export function addCrater(c) { c.sa = Math.sin(c.a); c.ca = Math.cos(c.a); c.p = c.p || [Math.random() * 6.283, Math.random() * 6.283, Math.random() * 6.283]; c.reach = Math.max(3.3 * c.R * c.s * 1.17, c.wing ? c.wing.len * 1.05 : 0); craters().push(c); return c; }

// what kind of country this is: 0-1 for bumpy, flat and wet. They fade into each other over a few hundred metres
export function region(x, z) {
  const a = vnoise(x / 1500 + 0.37, z / 1500 + 0.81, 120), b = vnoise(x / 1250 + 0.6, z / 1250 + 0.2, 121), bump = ss(0.55, 0.7, a);
  return { bump, flat: 1 - ss(0.32, 0.46, a), wet: ss(0.6, 0.72, b) * (1 - bump) };
}
export const groundYw = (x, z, s = 0) => (craters().length ? baseYw(x, z, s) + craterD(x, z) : baseYw(x, z, s));
export function baseYw(x, z, s = 0) {
  if (PLACE.moon) return moonYw(x, z, s);
  const G = region(x, z), calm = 1 - 0.82 * G.flat;
  let h = (vnoise(x / 460, z / 460, 1) * 8 + vnoise(x / 130, z / 130, 2) * 3 - 5.2) * calm - 0.9 * G.flat;
  if (G.bump > 0 && s < 60) h += G.bump * (vnoise(x / 74, z / 74, 122) * 13 + (s < 14 ? vnoise(x / 25, z / 25, 123) * 4.6 : 2.3) - 5.2);
  if (s < 5) h += (vnoise(x / 13, z / 13, 3) - 0.5) * 0.9 * (0.35 + 0.65 * calm + 0.5 * G.bump) + 0.1 * Math.sin(x / 1.9 + 0.4) * Math.sin(z / 2.1);
  if (h < WATER + 2.4) h = WATER + 2.4;
  if (G.wet > 0) h = mixn(h, WATER + 0.3 + (s < 25 ? (vnoise(x / 41, z / 41, 124) - 0.5) * 5.2 + (vnoise(x / 15, z / 15, 125) - 0.5) * 1.5 : 0), G.wet);      // marsh: pools and soggy banks everywhere
  const dr = riverD(x, z), doc = oceanD(x, z);
  h = carve(h, dr, 75);
  if (s < 100) h = carve(h, pool(x, z, 1000, 20, 0.6, 60, 170), 85);      // seen from very high up, small water would only be specks
  if (s < 18) h = carve(h, pool(x, z, 340, 40, 0.13, 9, 28), 36);
  if (Math.abs(x) < 700 && Math.abs(z) < 700) for (const [px, pz, r] of PLACED) h = carve(h, blob(x, z, px, pz, r, r), r > 40 ? 85 : 34);
  h = carve(h, doc, 1500);
  const f = flat(x, z); if (f < 1) h *= f;
  const dR = x > ROAD.left ? x - ROAD.left : x < ROAD.right ? ROAD.right - x : 0;
  if (dR < 100 + s) {
    const bridge = ss(44, 12, Math.min(dr, doc)), base = roadYw(z) - 0.05 - s * 0.004;
    h = mixn(mixn(base, Math.min(h, base), bridge), h, ss(5 + s, 90 + s, dR));
  }
  return h;
}
export const groundY = (x, z) => groundYw(x + ORIGIN.x, z + ORIGIN.z);
export const isBridge = (z) => { for (const x of [-31, -8, 14]) if (Math.min(riverD(x, z), oceanD(x, z)) < 44) return true; return false; };
export const surfaceY = (x, z) => { if (PLACE.moon) return groundY(x, z); const wx = x + ORIGIN.x; const g = groundY(x, z); return wx <= ROAD.left && wx >= ROAD.right ? Math.max(g, roadY(z) + (CR.earth.length ? craterD(wx, z + ORIGIN.z) : 0)) : g; };

/* ---------- moving water ---------- */
export const WAVES = [[0.092, 0.031, 0.62, 0.11], [-0.047, 0.121, 0.83, 0.085], [0.21, 0.17, 1.45, 0.04], [-0.33, 0.12, 1.9, 0.025], [0.12, -0.41, 2.1, 0.02]];   // kx, kz, speed, height
export function waterYw(x, z, t) { let y = WATER; for (const [a, b, w, h] of WAVES) y += h * Math.sin(a * x + b * z + w * t); return y; }
export const waterY = (x, z, t) => waterYw(x + ORIGIN.x, z + ORIGIN.z, t);

/* ---------- ground you can drive on: 100 m tiles, made as you get near and dropped behind you ---------- */
export const TILE = 100, RES = 2, STRIP = 200;
const heights = new Map(), raws = new Map();
function rawTile(ix, iz) {      // the ground as it was before anything hit it
  const k = ix + ',' + iz; let h = raws.get(k); if (h) return h; const n = TILE / RES; h = new Float32Array((n + 1) * (n + 1));
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) h[i * (n + 1) + j] = baseYw(ix * TILE + i * RES, iz * TILE + j * RES);
  raws.set(k, h); if (raws.size > 500) raws.delete(raws.keys().next().value); return h;
}
// a height between the corners of a grid with w points a side, on the same two triangles that are drawn
export const between = (h, w, u, v) => { const i = Math.min(w - 2, Math.floor(u)), j = Math.min(w - 2, Math.floor(v)), a = u - i, b = v - j, k = i * w + j; return a + b < 1 ? h[k] + (h[k + w] - h[k]) * a + (h[k + 1] - h[k]) * b : h[k + w + 1] + (h[k + 1] - h[k + w + 1]) * (1 - a) + (h[k + w] - h[k + w + 1]) * (1 - b); };
export const tileN = (h) => Math.round(Math.sqrt(h.length)) - 1;
export function tileHeights(ix, iz) {            // column (x) major, rows along z, the way Rapier wants them. Squares with a crater in them are measured more finely
  const k = ix + ',' + iz; let h = heights.get(k); if (h) return h; h = rawTile(ix, iz);
  if (crTouch(ix * TILE, iz * TILE, TILE)) { const n0 = TILE / RES, n = n0 * FINE, r = h; h = new Float32Array((n + 1) * (n + 1)); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) h[i * (n + 1) + j] = between(r, n0 + 1, i / FINE, j / FINE) + craterD(ix * TILE + i * TILE / n, iz * TILE + j * TILE / n); }
  heights.set(k, h); if (heights.size > 500) heights.delete(heights.keys().next().value);
  return h;
}
export function clearHeights() { heights.clear(); raws.clear(); plants.clear(); }
// speed bumps across the six lanes every 500 m, and a rough stretch in every 5 km. None in the fast lane.
export function bumpsIn(z0, z1) {
  const out = [], W = ROAD.halfW;
  for (let k = Math.ceil((z0 - 250) / 500); 250 + k * 500 < z1; k++) if (!isBridge(250 + k * 500)) out.push({ z: 250 + k * 500, x0: -W, x1: W, h: 0.12, r: 0.35 });
  for (let i = Math.ceil(z0 / 7); i * 7 < z1; i++) {
    const z = i * 7, m = ((z % 5000) + 5000) % 5000; if (m < 900 || m > 1060) continue;
    const x0 = -W + hash(i, 1, 9) * 8, x1 = Math.min(W, x0 + 6 + hash(i, 2, 9) * 14);
    out.push({ z, x0, x1, h: 0.06 + hash(i, 3, 9) * 0.16, r: 0.3 + hash(i, 4, 9) * 0.15 });
  }
  return CR.earth.length ? out.filter((b) => !CR.earth.some((c) => Math.abs(b.z - c.z) < c.R * c.s * 1.5 && c.x + c.R * c.s * 1.5 > b.x0 && c.x - c.R * c.s * 1.5 < b.x1)) : out;
}
/* ---------- what grows where ---------- */
// the Earth map decides: palms near the equator, pines in the north, cactus in the desert, oak, birch and maple between
let landAt = () => [94, 122, 70]; export function setLand(fn) { landAt = fn; plants.clear(); }
export const forest = (x, z) => ss(0.565, 0.625, vnoise(x / 430, z / 430, 90) * 0.72 + vnoise(x / 170, z / 170, 91) * 0.28);      // woods come in patches with open land between
// no plants on or beside the roads, runway, launch pads and crane; m is how much room to leave
export function clearGround(x, z, m) {
  if (x < ROAD.left + 2 + m && x > ROAD.right - 2 - m) return true;
  if (Math.abs(x - RUNWAY.x) < RUNWAY.half + 4 + m * 5 && z > RUNWAY.z0 - 20 - m * 70 && z < RUNWAY.z1 + 20 + m * 70) return true;
  if ((Math.abs(x - STRIP2.x) < STRIP2.half + 2 + m && z > STRIP2.z0 - 4 - m && z < STRIP2.z1 + 4 + m) || Math.hypot(x - HPAD.x, z - HPAD.z) < HPAD.r + 2 + m) return true;
  if (Math.hypot(x - PAD.x, z - PAD.z) < 72 + m * 9 || Math.hypot(x - PAD2.x, z - PAD2.z) < 36 + m * 4) return true;
  if (Math.hypot(x - PAD3.x, z - PAD3.z) < 196 + m * 3) return true; if (x > 13 - m && x < HALL.x1 + m && z > HALL.z0 - m && z < HALL.z1 + m) return true;
  return Math.abs(x - 24) < 5 + m * 5 && Math.abs(z) < 5 + m * 6;
}
export const KINDS = ['oak', 'birch', 'maple', 'pine', 'palm', 'cactus', 'bush', 'rock', 'reed', 'log'];
const gone = new Set(), plants = new Map(); export const clearPlants = () => plants.clear(), hasPlants = (ix, iz) => plants.has(ix + ',' + iz);
export function plantsIn(ix, iz) {               // every plant in one 100 m square: [kind, x, y, z, size, turn, luck]
  const key = ix + ',' + iz; let out = plants.get(key); if (out) return out; out = [];
  const x0 = ix * TILE, z0 = iz * TILE, c = landAt(x0 + 50, z0 + 50), g = toLatLon(x0, z0), lat = Math.abs(g.lat), dry = clamp((c[0] - c[1] - 2) / 26, 0, 1), ice = ss(150, 200, Math.min(c[0], c[1], c[2]));
  if (ice < 0.5) {
    const put = (k, x, z, s, i, j, sink, lo = WATER + (k === 1 || k === 6 ? 0.7 : 1.7), hi = 1e9) => { const y = groundYw(x, z, 4.9); if (y < lo || y > hi || gone.has(k + ',' + Math.round(x * 10) + ',' + Math.round(z * 10))) return; out.push([k, x, y - sink * s, z, s, hash(i, j, 63) * 6.283, hash(i, j, 64)]); };
    const north = ss(46, 58, lat), hot = 1 - ss(17, 27, lat), st = 11.2;
    for (let i = Math.ceil(x0 / st); i * st < x0 + TILE; i++) for (let j = Math.ceil(z0 / st); j * st < z0 + TILE; j++) {
      const x = i * st + (hash(i, j, 60) - 0.5) * 9, z = j * st + (hash(i, j, 61) - 0.5) * 9, f = forest(x, z), p = (0.004 + 0.74 * f) * (1 - dry * 0.93), h = hash(i, j, 62), q = hash(i, j, 65);
      if (clearGround(x, z, 8)) continue;
      if (h < p) { const mixd = vnoise(x / 260, z / 260, 92), k = hot > q ? (hash(i, j, 66) < 0.72 ? 4 : 0) : north > q || mixd * 0.7 + q * 0.3 > 0.62 ? 3 : q < 0.42 ? 0 : q < 0.72 ? 1 : 2; put(k, x, z, 0.75 + 0.75 * hash(i, j, 67) + 0.25 * f, i, j, 0.15); }
      else if (dry > 0.35 && h < 0.04 * dry) put(5, x, z, 0.7 + 0.8 * q, i, j, 0.1);
      else if (h > 1 - 0.018 - 0.03 * dry) put(7, x, z, 0.35 + 1.5 * q * q * q, i, j, 0.25);
      else if (h > 0.955 - 0.02 * f && f > 0.35 && dry < 0.3 && q < 0.35) put(9, x, z, 0.8 + 0.5 * q, i, j, 0);
    }
    const sb = 9.1; for (let i = Math.ceil(x0 / sb); i * sb < x0 + TILE; i++) for (let j = Math.ceil(z0 / sb); j * sb < z0 + TILE; j++) {
      const x = i * sb + (hash(i, j, 70) - 0.5) * 8, z = j * sb + (hash(i, j, 71) - 0.5) * 8, h = hash(i, j, 72); if (clearGround(x, z, 1.6)) continue;
      const patch = ss(0.5, 0.72, vnoise(x / 60, z / 60, 93)); if (h < (0.012 + 0.34 * patch + 0.16 * forest(x, z)) * (1 - dry * 0.7)) put(6, x, z, 0.6 + 0.8 * hash(i, j, 73), i, j, 0.05);
      else if (h > 0.45) put(8, x, z, 0.8 + 0.6 * hash(i, j, 74), i, j, 0.1, WATER - 0.35, WATER + 0.55);
    }
  }
  plants.set(key, out); if (plants.size > 4000) plants.delete(plants.keys().next().value); return out;
}
// how a tree stands up to a crash: height, weight of a size-1 tree, and how well its roots hold (joules to tear it out)
export const TREES = { 0: [6.8, 1300, 1], 1: [8.2, 480, 1], 2: [6.7, 850, 1], 3: [9.6, 1000, 1], 4: [7.2, 700, 0.85], 5: [3.3, 480, 0.3] };
export const rootHold = (k, s) => 330e3 * TREES[k][2] * Math.pow(TRUNK[k][0] * s / 0.3, 3);
export function remeasure(c) { for (let i = Math.floor((c.x - c.reach) / TILE); i <= Math.floor((c.x + c.reach) / TILE); i++) for (let j = Math.floor((c.z - c.reach) / TILE); j <= Math.floor((c.z + c.reach) / TILE); j++) { const k = i + ',' + j; heights.delete(k); plants.delete(k); } }
export function pullUp(p) { p.dead = true; gone.add(p[0] + ',' + Math.round(p[1] * 10) + ',' + Math.round(p[3] * 10)); }
export const TRUNK = { 0: [0.3, 2.4], 1: [0.17, 3.4], 2: [0.24, 2.4], 3: [0.25, 3.6], 4: [0.2, 3.4], 5: [0.3, 1.6] };      // radius, half height

export const LAND = 0x0008ffff, RAMP = 0x0002fff7;
const BUMPS = new Set();
export class Ground {
  constructor(world, R) { this.world = world; this.R = R; this.tiles = new Map(); this.strips = new Map(); this.hot = new Map(); this.now = 0; }
  // keep a patch of solid ground somewhere else for a while: something is about to happen there
  warm(wx, wz, until) { const f = (v) => Math.floor(v / TILE); for (const [a, b] of [[0, 0], [38, 38], [-38, 38], [38, -38], [-38, -38]]) { const i = f(wx + a), j = f(wz + b); this.addTile(i, j); this.hot.set(i + ',' + j, until); } if (!PLACE.moon && wx < ROAD.left + 20 && wx > ROAD.right - 20) { const i = Math.floor(wz / STRIP); this.addStrip(i); this.hot.set(i, until); } }
  isHot(k) { const t = this.hot.get(k); if (t === undefined) return false; if (t > this.now) return true; this.hot.delete(k); return false; }
  addTile(ix, iz) {
    const k = ix + ',' + iz; if (this.tiles.has(k)) return;
    const hs = tileHeights(ix, iz), n = tileN(hs), c = this.world.createCollider(this.R.ColliderDesc.heightfield(n, n, hs, { x: TILE, y: 1, z: TILE }, this.R.HeightFieldFlags?.FIX_INTERNAL_EDGES)
      .setTranslation((ix + 0.5) * TILE - ORIGIN.x, 0, (iz + 0.5) * TILE - ORIGIN.z).setFriction(1.0).setCollisionGroups(LAND));
    const cs = [c], trees = []; if (!PLACE.moon) for (const p of plantsIn(ix, iz)) { if (p.dead) continue; const [t, x, y, z, s] = p;      // trunks and big rocks are solid; bushes, reeds and logs are not
      const T = TRUNK[t], d = T ? this.R.ColliderDesc.cylinder(T[1] * s, T[0] * s) : t === 7 && s > 0.75 ? this.R.ColliderDesc.ball(0.75 * s) : null;
      if (d) cs.push(this.world.createCollider(d.setTranslation(x - ORIGIN.x, T ? y + T[1] * s : y + 0.2 * s, z - ORIGIN.z).setFriction(0.5).setRestitution(0.3))); if (d) trees.push({ p, c: cs[cs.length - 1], rock: !T });
    }
    this.tiles.set(k, { ix, iz, cs, trees }); this.fresh = true;
  }
  // Is something about to hit a tree hard enough to tear it out? If so the tree comes loose and the crash costs what the roots could hold.
  // If not, the tree stays put and the vehicle hits a solid trunk.
  knock(body, boxes, mass, dt, out) {
    const v = body.linvel(), sp = Math.hypot(v.x, v.y, v.z); const big = !!boxes.big; if (sp < (big ? 0.35 : 2.2)) return; const p = body.translation(), q = body.rotation(), w = body.angvel(), wx = p.x + ORIGIN.x, wz = p.z + ORIGIN.z;
    if (!boxes.reach) { boxes.reach = Math.max(...boxes.map((b) => Math.hypot(Math.abs(b[0]) + b[3], Math.abs(b[2]) + b[5]))); boxes.long = 2 * Math.max(...boxes.map((b) => Math.abs(b[2]) + b[5])); } const R = boxes.reach + 1.5 + sp * dt, inv = { x: -q.x, y: -q.y, z: -q.z, w: q.w };
    if (boxes.reach < 6 && wx < ROAD.left - 2 && wx > ROAD.right + 2) return;
    for (let i = Math.floor((wx - R) / TILE); i <= Math.floor((wx + R) / TILE); i++) for (let j = Math.floor((wz - R) / TILE); j <= Math.floor((wz + R) / TILE); j++) {
      const tl = this.tiles.get(i + ',' + j); if (!tl) continue;
      for (let n = tl.trees.length - 1; n >= 0; n--) {
        const T = tl.trees[n], [k, tx, ty, tz, s] = T.p, dx = tx - wx, dz = tz - wz; if (dx * dx + dz * dz > R * R || (T.rock && !big)) continue; if (T.rock) { const l = rot(inv, { x: dx, y: 0, z: dz }), b = boxes[0]; if (Math.abs(l.x - b[0]) > b[3] + 0.3 || Math.abs(l.z - b[2]) > b[5] + 0.3) continue; this.world.removeCollider(T.c, false); tl.cs.splice(tl.cs.indexOf(T.c), 1); tl.trees.splice(n, 1); pullUp(T.p); out.push({ p: T.p, rock: true }); continue; } const r = TRUNK[k][0] * s, H = TREES[k][0] * s; let hit = null;
        for (const y of [0.5, 1.3, 2.4, 4, 5.8, 7.6]) { if (y > H * 0.9 || hit) break; const l = rot(inv, { x: dx, y: ty + y - p.y, z: dz }), m = r + 0.12 + sp * dt * 1.15; for (const b of boxes) { const ax = Math.abs(l.x - b[0]) - b[3], ay = Math.abs(l.y - b[1]) - b[4], az = Math.abs(l.z - b[2]) - b[5]; if (ax < m && az < m && ay < 0.35) { const side = ax > az; hit = { y, n: rot(q, side ? { x: Math.sign(l.x - b[0]), y: 0, z: 0 } : { x: 0, y: 0, z: Math.sign(l.z - b[2]) }), off: side ? l.z : l.x }; break; } } }
        if (!hit) continue; const h = Math.hypot(hit.n.x, hit.n.z) || 1, nx = hit.n.x / h, nz = hit.n.z / h, ry = ty + hit.y - p.y, vx = v.x + w.y * dz - w.z * ry, vz = v.z + w.x * ry - w.y * dx, vn = vx * nx + vz * nz; if (vn < (big ? 0.3 : 1.5)) continue;
        const me = mass / (1 + 8 * hit.off * hit.off / (boxes.long * boxes.long)), need = rootHold(k, s) / Math.max(1, hit.y / 1.3), E = 0.5 * me * vn * vn; if (E < need && !big) continue;
        const J = me * (vn - Math.sqrt(Math.max(0, vn * vn - 2 * need / me))); body.applyImpulseAtPoint({ x: -nx * J, y: 0, z: -nz * J }, { x: tx - ORIGIN.x, y: p.y + Math.min(ry, 1.5), z: tz - ORIGIN.z }, true);
        this.world.removeCollider(T.c, false); tl.cs.splice(tl.cs.indexOf(T.c), 1); tl.trees.splice(n, 1); pullUp(T.p); out.push({ p: T.p, nx, nz, vn, y: hit.y, dv: J / mass }); if (out.length >= 5) return;
      }
    }
  }
  // take away everything that grows inside a turned rectangle (local x, z): something big has just been put down there
  clearArea(x, z, yaw, w, l) {
    const S = Math.sin(yaw), C = Math.cos(yaw), X = x + ORIGIN.x, Z = z + ORIGIN.z; let n = 0;
    if (PLACE.moon) return 0; const R = Math.hypot(w, l) + 3, f = (v) => Math.floor(v / TILE), inside = (p) => { const dx = p[1] - X, dz = p[3] - Z; return Math.abs(dx * C - dz * S) < w + 1.5 && Math.abs(dx * S + dz * C) < l + 1.5; };
    for (let i = f(X - R); i <= f(X + R); i++) for (let j = f(Z - R); j <= f(Z + R); j++) { const t = this.tiles.get(i + ',' + j); if (t) for (let k = t.trees.length - 1; k >= 0; k--) { const T = t.trees[k]; if (!inside(T.p)) continue; this.world.removeCollider(T.c, false); t.cs.splice(t.cs.indexOf(T.c), 1); t.trees.splice(k, 1); } for (const p of [...plantsIn(i, j)]) if (!p.dead && inside(p)) { pullUp(p); n++; } } return n;
  }
  // the ground has changed around this crater (or it has been filled in): measure it again
  dent(c) {
    for (const [k, t] of [...this.tiles]) { const x = t.ix * TILE, z = t.iz * TILE; if (c.x + c.reach < x || c.x - c.reach > x + TILE || c.z + c.reach < z || c.z - c.reach > z + TILE) continue; this.drop(t.cs); this.tiles.delete(k); this.addTile(t.ix, t.iz); }
    if (!PLACE.moon && c.x + c.reach > ROAD.right && c.x - c.reach < ROAD.left) for (const [i, cs] of [...this.strips]) if (c.z + c.reach > i * STRIP && c.z - c.reach < (i + 1) * STRIP) { this.drop(cs); this.strips.delete(i); this.addStrip(i); }
  }
  // the loose tree: a heavy trunk with a light springy crown
  looseTree(e) {
    const [k, x, y, z, s] = e.p, R = this.R, H = TREES[k][0] * s, r = TRUNK[k][0] * s, m = TREES[k][1] * s * s * s, b = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x - ORIGIN.x, y + 0.2, z - ORIGIN.z).setLinearDamping(0.08).setAngularDamping(0.5));
    this.world.createCollider(R.ColliderDesc.cylinder(H * 0.42, r * 0.85).setTranslation(0, H * 0.42, 0).setMass(m * 0.86).setFriction(0.75).setRestitution(0.05), b);
    if (k < 4) this.world.createCollider(R.ColliderDesc.ball(H * 0.13).setTranslation(0, H * 0.72, 0).setMass(m * 0.14).setFriction(0.9).setRestitution(0.1), b);
    // a slow, heavy shove tips it over forwards; a fast hit knocks the bottom away
    const t = Math.min(1, e.vn / 14), kick = Math.min(9, e.vn * 0.32), tip = 0.55 * (1 - t) + (e.y > 2 ? 0.7 : 0); b.setLinvel({ x: e.nx * kick, y: 0.6 + kick * 0.12, z: e.nz * kick }, true); b.setAngvel({ x: e.nz * (tip - 0.35 * t), y: (hash(Math.round(x * 7), Math.round(z * 7), 9) - 0.5) * 0.8, z: -e.nx * (tip - 0.35 * t) }, true); return b;
  }
  addStrip(i) {
    if (this.strips.has(i)) return;
    const R = this.R, W = this.world, z0 = i * STRIP, w = ROAD.left - ROAD.right, mid = (ROAD.left + ROAD.right) / 2, hit = crTouch(ROAD.right, z0, w, STRIP), n = hit ? 400 : 20, m = hit ? 90 : 1, h = new Float32Array((n + 1) * (m + 1)), cs = [];
    for (let j = 0; j <= n; j++) { const z = z0 + j * STRIP / n, q = hit ? 20 * j / n : j, a = Math.floor(q), y = hit ? roadYw(z0 + a * 10) + (roadYw(z0 + (a + 1) * 10) - roadYw(z0 + a * 10)) * (q - a) : roadYw(z); for (let i = 0; i <= m; i++) h[i * (n + 1) + j] = y + (hit ? craterD(ROAD.right + i * w / m, z) : 0); }
    const put = (d, x, y, z) => { const c = W.createCollider(d.setTranslation(x - ORIGIN.x, y, z - ORIGIN.z).setFriction(1.0)); cs.push(c); return c; };
    put(R.ColliderDesc.heightfield(n, m, h, { x: w, y: 1, z: STRIP }, R.HeightFieldFlags?.FIX_INTERNAL_EDGES).setCollisionGroups(LAND), mid, 0, z0 + STRIP / 2);
    const qz = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };   // the bump lies across the road
    for (const b of bumpsIn(z0, z0 + STRIP)) BUMPS.add(put(R.ColliderDesc.capsule((b.x1 - b.x0) / 2, b.r).setRotation(qz).setCollisionGroups(0x0002ffff), (b.x0 + b.x1) / 2, roadYw(b.z) - (b.r - b.h), b.z).handle);
    for (let z = z0; z < z0 + STRIP; z += 20) if (isBridge(z + 10)) for (const x of [ROAD.left - 0.15, ROAD.right + 0.15]) {      // bridge rails
      const y0 = roadYw(z), y1 = roadYw(z + 20), a = Math.atan2(y1 - y0, 20);
      put(R.ColliderDesc.cuboid(0.15, 0.55, 10.05).setRotation({ x: -Math.sin(a / 2), y: 0, z: 0, w: Math.cos(a / 2) }), x, (y0 + y1) / 2 + 0.5, z + 10);
    }
    this.strips.set(i, cs); this.fresh = true;
  }
  drop(cs) { for (const c of cs) { BUMPS.delete(c.handle); this.world.removeCollider(c, false); } }
  // x, z: where you are (local). vx, vz: how fast. low: are you near the ground at all
  update(x, z, vx = 0, vz = 0, low = true, budget = 2) {
    const wx = x + ORIGIN.x, wz = z + ORIGIN.z, R = 170, f = (v) => Math.floor(v / TILE);
    if (low) {
      for (const t of [0, 0.35, 0.7]) for (const [a, b] of [[0, 0], [22, 22], [-22, 22], [22, -22], [-22, -22]]) this.addTile(f(wx + vx * t + a), f(wz + vz * t + b));      // under you and where you are going: always
      const px = wx + vx * 0.4, pz = wz + vz * 0.4, want = [];
      for (let i = f(px - R); i <= f(px + R); i++) for (let j = f(pz - R); j <= f(pz + R); j++) if (!this.tiles.has(i + ',' + j)) want.push([Math.hypot((i + 0.5) * TILE - px, (j + 0.5) * TILE - pz), i, j]);
      want.sort((a, b) => a[0] - b[0]); for (const [, i, j] of want.slice(0, budget)) this.addTile(i, j);
    }
    const near = low && !PLACE.moon && Math.abs(wx) < 1300;
    if (near) for (let i = Math.floor((wz - 700) / STRIP); i <= Math.floor((wz + 700 + Math.abs(vz)) / STRIP); i++) this.addStrip(i);
    for (const [k, t] of this.tiles) if (!(this.hot.size && this.isHot(k)) && (!low || Math.abs((t.ix + 0.5) * TILE - wx) > 420 || Math.abs((t.iz + 0.5) * TILE - wz) > 420 + Math.abs(vz))) { this.drop(t.cs); this.tiles.delete(k); }
    for (const [i, cs] of this.strips) if (!(this.hot.size && this.isHot(i)) && (!near || Math.abs((i + 0.5) * STRIP - wz) > 1300 + Math.abs(vz))) { this.drop(cs); this.strips.delete(i); }
  }
  reset() { for (const t of this.tiles.values()) this.drop(t.cs); for (const cs of this.strips.values()) this.drop(cs); this.tiles.clear(); this.strips.clear(); this.hot.clear(); }
  has(x, z) { const wx = x + ORIGIN.x, wz = z + ORIGIN.z; return this.tiles.has(Math.floor(wx / TILE) + ',' + Math.floor(wz / TILE)) || (wx < ROAD.left && wx > ROAD.right && this.strips.has(Math.floor(wz / STRIP))); }
}
// move the whole physics world so that ORIGIN becomes x, z
export function setOrigin(world, x, z) {
  const dx = x - ORIGIN.x, dz = z - ORIGIN.z; ORIGIN.x = x; ORIGIN.z = z; if (!dx && !dz) return { dx, dz };
  const mv = (o) => { const p = o.translation(); o.setTranslation({ x: p.x - dx, y: p.y, z: p.z - dz }, false); };
  world.forEachRigidBody((b) => mv(b)); world.forEachCollider((c) => { if (!c.parent()) mv(c); });
  return { dx, dz };
}

export function rot(q, v) {      // rotate a vector by a quaternion
  const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x);
  return { x: v.x + q.w * tx + q.y * tz - q.z * ty, y: v.y + q.w * ty + q.z * tx - q.x * tz, z: v.z + q.w * tz + q.x * ty - q.y * tx };
}

/* ---------- vehicles ---------- */
const mph = (v) => v / 2.237;
// body origin = the model's origin, on the ground under the middle of the car
export const SPECS = {
  muscle: {
    name: 'Muscle car', mass: 1500, com: [0, 0.5, 0.05], tilt: 0.6, most: 12,
    boxes: [[0, 0.62, 0.08, 0.95, 0.36, 2.3], [0, 1.15, -0.2, 0.72, 0.2, 0.85]],
    wheels: [[0.795, 0.30, 1.399, 1], [-0.795, 0.30, 1.399, 1], [0.795, 0.30, -1.143, 0], [-0.795, 0.30, -1.143, 0]],
    radius: 0.30, rest: 0.22, stiffness: 46, compression: 3.4, relaxation: 3.9, travel: 0.2,
    friction: 1.35, side: 1.0, drive: 'rear',
    engineForce: 6900, power: 200000, topSpeed: mph(110), reverseForce: 4200, reverseMax: 8,
    brake: 52, handbrake: 40, coast: 4, maxSteer: 0.6, steerSpeedFall: 16,
    gears: [13.5, 23, 34, 51], idleRpm: 800, redline: 6300, pitch: 1.0,
  },
  truck: {
    name: 'Box truck', mass: 5900, com: [0, 1.12, -0.1], tilt: 0.92, most: 5.2,
    // a hollow cargo box (floor, roof, walls; the back is closed only while the doors are shut), the cab, the chassis rails
    boxes: [[0, 0.98, -0.9, 1.09, 0.1, 2.05], [0, 2.78, -0.9, 1.09, 0.06, 2.05], [1.05, 1.88, -0.9, 0.04, 0.9, 2.05], [-1.05, 1.88, -0.9, 0.04, 0.9, 2.05],
      [0, 1.88, 1.12, 1.09, 0.9, 0.04], [0, 1.88, -2.92, 1.09, 0.9, 0.03, 'door'],
      [0, 1.45, 2.05, 1.1, 0.95, 0.9], [0, 0.72, 0, 0.55, 0.22, 2.9]],
    cargo: { x: 0, y: 1.1, z: -0.9, hx: 0.95, hz: 1.9 },
    wheels: [[0.945, 0.356, 1.79, 1], [-0.945, 0.356, 1.79, 1], [0.881, 0.356, -1.555, 0], [-0.881, 0.356, -1.555, 0]],
    radius: 0.356, rest: 0.26, stiffness: 52, compression: 3.6, relaxation: 4.2, travel: 0.22,
    friction: 1.15, side: 1.0, drive: 'rear',
    engineForce: 22000, power: 350000, topSpeed: mph(78), reverseForce: 12000, reverseMax: 6,
    brake: 175, handbrake: 130, coast: 14, maxSteer: 0.62, steerSpeedFall: 12,
    gears: [6, 10, 15, 21, 28, 36], idleRpm: 650, redline: 3000, pitch: 0.78,
    bed: [0, 1],          // boxes other cars' wheels can stand on: the cargo floor and the roof
    roofY: 2.84, floorY: 1.08,
  },
  // Devel Sixteen, using the maker's claims: 5,007 hp, 3,757 lb-ft, 0-60 in 1.8 s, 348 mph; about 5,071 lb
  devel: {
    name: 'Devel Sixteen', mass: 2300, lb: 5071, hp: 5007, torque: 3757, com: [0, 0.34, -0.1], tilt: 0.8,
    boxes: [[0, 0.45, 0.02, 1.08, 0.26, 2.35], [0, 0.9, -0.15, 0.62, 0.27, 1.05]],
    wheels: [[0.89, 0.356, 1.44, 1], [-0.89, 0.356, 1.44, 1], [0.955, 0.375, -1.85, 0], [-0.955, 0.375, -1.85, 0]],
    radius: 0.366, radii: [0.356, 0.356, 0.375, 0.375], rest: 0.18, stiffness: 170, compression: 8, relaxation: 9, travel: 0.14,
    friction: 3.4, side: 1.0, drive: 'rear', ccd: true, noBump: true, mount: 0.93,
    engineForce: 34500, power: 3734000 * 0.92, topSpeed: mph(366), reverseForce: 9000, reverseMax: 12,
    drag: 0.905, down: 1.15e-3,      // drag is what caps it at 348 mph; downforce keeps it on the road over the hills
    brake: 150, handbrake: 80, coast: 5, maxSteer: 0.55, steerSpeedFall: 11,
    gears: [28, 45, 63, 82, 101, 120, 139, 160], idleRpm: 900, redline: 7000, pitch: 1.18,
  },
};

// BELAZ 75710: 360 t empty, 450 t on the back, 4,664 hp, 64 km/h. Two axles with four tyres each; the pairs work as one wide wheel here.
SPECS.belaz = {
  name: 'BELAZ 75710', mass: 360000, lb: 794000, hp: 4664, com: [0, 2.7, -0.4], tilt: 0.7, most: 2.4, giant: true,
  boxes: [[0, 2.6, 0.3, 1.2, 0.7, 7.5], [0, 3.25, 7.75, 4.5, 1.35, 0.75], [0, 4.45, 5.7, 4.75, 0.17, 2.7], [3.05, 5.9, 5.95, 1.25, 1.3, 1.45], [-3.0, 5.6, 5.5, 1.35, 1.0, 1.15], [2.55, 2.55, 0, 0.7, 0.7, 1.35], [-2.55, 2.55, 0, 0.7, 0.7, 1.35]],
  wheels: [[3.06, 2.01, 4, 1], [-3.06, 2.01, 4, 1], [3.06, 2.01, -4, 0], [-3.06, 2.01, -4, 0]],
  radius: 2.01, rest: 0.7, stiffness: 24, compression: 2.6, relaxation: 3.2, travel: 0.6, mount: 0.6,
  friction: 1.25, side: 1.0, drive: 'all', engineForce: 1150000, power: 3478000 * 0.86, topSpeed: 64 / 3.6 * 1.03, reverseForce: 900000, reverseMax: 4.5,
  brake: 9500, handbrake: 9000, coast: 500, maxSteer: 0.64, steerSpeedFall: 9, gears: [30], idleRpm: 700, redline: 1900, pitch: 0.55,
  tyre: { r: 1.95, w: 1.55, z: 1.98 },
  bed: { at: [0, 3.62, -6.75], max: 0.82, up: 11, down: 8.5, kg: 450000 },
};
SPECS.belaz.knock = Object.assign([[0, 3.4, -0.7, 4.9, 3.3, 10]], { big: true });
const mirrorX = (p) => [...p.map(([x, y, z]) => [x, y, z]), ...p.map(([x, y, z]) => [-x, y, z])];
export const ROCK = (() => { const g = (1 + Math.sqrt(5)) / 2, v = []; for (const a of [-1, 1]) for (const b of [-g, g]) v.push([0, a, b], [a, b, 0], [b, 0, a]); return v.map((p, i) => { const k = 0.62 / Math.hypot(...p) * (0.82 + 0.3 * hash(i, 5, 3)); return [p[0] * k * 1.12, p[1] * k * 0.92, p[2] * k]; }); })();
// ThrustSSC: 10.6 t, two afterburning Rolls-Royce Speys, 223 kN of push, 763 mph. It is slow off the line (the intakes were
// made for high speed), steers with its back wheels, and needs a parachute to stop.
SPECS.ssc = {
  name: 'ThrustSSC', mass: 10600, lb: 23370, hp: 102000, com: [0, 0.85, -1.4], tilt: 0.5, most: 4.5, jet: 223000, chute: 0.45,
  boxes: [[0, 1.05, 0, 0.6, 0.5, 8.1], [1.2, 1.1, 1.2, 0.62, 0.62, 4.6], [-1.2, 1.1, 1.2, 0.62, 0.62, 4.6], [0, 2.6, -7.0, 0.1, 1.0, 0.8], [0, 3.55, -7.4, 1.5, 0.07, 0.55]],
  wheels: [[1.42, 0.43, 2.6, 0], [-1.42, 0.43, 2.6, 0], [0.24, 0.43, -5.4, 1], [-0.24, 0.43, -6.5, 1]],
  radius: 0.43, rest: 0.2, stiffness: 90, compression: 6, relaxation: 7, travel: 0.16,
  friction: 1.6, side: 1.0, drive: 'rear', ccd: true, noBump: true, mount: 0.8, rearSteer: true,
  engineForce: 0, power: 0, topSpeed: 400, reverseForce: 9000, reverseMax: 4,
  drag: 1.905, down: 1.2e-5, brake: 120, handbrake: 60, coast: 6, maxSteer: 0.2, steerSpeedFall: 48,
  gears: [400], idleRpm: 3000, redline: 12000, pitch: 1.6,
};

// a moving BELAZ does not bounce off small cars, it goes over them (crush.js). Standing still, it is as solid as anything else
export const GIANT_GO = 0x0041fffe, GIANT_STILL = 0x0041ffff, TYRE_GO = 0x00010040, TYRE_STILL = 0x0001fff5;
export const BEDS = new Set();      // colliders wheels may roll on besides the ground: truck floors and roofs
export class Vehicle {
  constructor(world, R, kind, pos, heading = 0, opts = {}) {
    const S = (this.spec = SPECS[kind]); this.kind = kind; this.world = world; this.R = R;
    const q = { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) };
    const body = (this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setRotation(q)
      .setCanSleep(false).setLinearDamping(S.drag ? 0 : 0.02).setAngularDamping(0.3).setCcdEnabled(!!S.ccd)));
    body.userData = { sim: this };
    this.doorColliders = [];
    this.bed = new Set(); this.shell = [];
    S.boxes.forEach(([x, y, z, hx, hy, hz, tag], bi) => {
      const c = world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setDensity(0).setFriction(0.12).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.18), body);
      this.shell.push(c); if (tag === 'door') this.doorColliders.push(c);
      c.setCollisionGroups(S.giant ? GIANT_GO : S.noBump ? 0x0001fffd : 0x0001ffff);      // so low it would snag on every speed bump
      if (S.bed?.includes?.(bi)) BEDS.add(c.handle), this.bed.add(c.handle);
    });
    // mass, a low centre of mass and box-like inertia
    const L = 2 * Math.max(...S.boxes.map((b) => Math.abs(b[2]) + b[5])), W = 2 * Math.max(...S.boxes.map((b) => b[3])), H = 2 * Math.max(...S.boxes.map((b) => b[1] + b[4])) / 2;
    const I = { x: S.mass / 12 * (H * H + L * L), y: S.mass / 12 * (W * W + L * L), z: S.mass / 12 * (W * W + H * H) * 1.25 };
    body.setAdditionalMassProperties(S.mass, { x: S.com[0], y: S.com[1], z: S.com[2] }, I, { x: 0, y: 0, z: 0, w: 1 }, true);
    const vc = (this.vc = world.createVehicleController(body));
    vc.indexUpAxis = 1; vc.setIndexForwardAxis = 2;
    S.wheels.forEach(([x, y, z], i) => {
      vc.addWheel({ x, y: y + S.rest * (S.mount || 0.62), z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, S.rest, S.radii ? S.radii[i] : S.radius);
    });
    for (let i = 0; i < S.wheels.length; i++) {
      vc.setWheelSuspensionStiffness(i, S.stiffness); vc.setWheelSuspensionCompression(i, S.compression);
      vc.setWheelSuspensionRelaxation(i, S.relaxation); vc.setWheelMaxSuspensionTravel(i, S.travel);
      vc.setWheelFrictionSlip(i, S.friction); vc.setWheelSideFrictionStiffness(i, S.side);
      vc.setWheelMaxSuspensionForce(i, S.mass * 9.81 * 3);
    }
    if (S.giant) this.buildGiant();
    this.input = { gas: 0, brake: 0, steer: 0, handbrake: false };   // steer: -1 right .. +1 left
    this.steer = 0; this.reverse = false; this.engine = !!opts.engine; this.gear = 1; this.rpm = 0; this.v = 0;
    this.ai = null; this.flipT = 0; this.tied = null;
    this.wheelHits = S.giant ? (c) => { const b = c.parent(); return !b || b.isFixed() || (b.isDynamic() && BEDS.has(c.handle) && b.mass() > 1.5e5) || (b.isKinematic() && c.collisionGroups() >>> 16 === 0x20 ? this.pads?.has(c.handle) : b.isKinematic()); } : (c) => { if (S.noBump && Math.abs(this.v) > 40 && BUMPS.has(c.handle)) return false; const b = c.parent(); return !b || b.isFixed() || (b.isKinematic() && (c.collisionGroups() >>> 16) !== 0x20) || (BEDS.has(c.handle) && b.handle !== body.handle); };
  }
  /* ---------- the BELAZ: real tyres and a bed that tips ---------- */
  buildGiant() {
    const { world, R, body, spec: S } = this, C = R.ColliderDesc, T = S.tyre, [, py, pz] = S.bed.at, side = Math.SQRT1_2;
    this.tyres = S.wheels.map(([x, y, z]) => world.createCollider(C.cylinder(T.w, T.r).setRotation({ x: 0, y: 0, z: side, w: side }).setTranslation(x, y, z).setDensity(0).setFriction(0.2).setFrictionCombineRule(R.CoefficientCombineRule.Min).setCollisionGroups(TYRE_GO), body));
    const hull = (p, bed) => { const c = world.createCollider(C.convexHull(new Float32Array(p.flatMap(([x, y, z]) => [x, y - py, z - pz]))).setTranslation(0, py, pz).setDensity(0).setFriction(0.42).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.02).setCollisionGroups(0x0040ffff), body); if (bed) { BEDS.add(c.handle); this.bed.add(c.handle); } return c; };
    this.dump = { a: 0, up: false, cols: [hull(mirrorX([[4.4, 3.9, 2.75], [4.4, 4.15, 2.75], [4.4, 4.2, -6.05], [4.4, 4.44, -6.0]]), true), hull(mirrorX([[4.4, 4.2, -6.05], [4.4, 4.44, -6.0], [4.4, 5.62, -11.3], [4.4, 5.87, -11.25]]), true), ...[1, -1].map((s) => hull([4.28, 4.75].flatMap((x) => [[s * x, 4, 2.7], [s * x, 7.2, 3.3], [s * x, 7.5, -10.4], [s * x, 5.75, -11.3], [s * x, 4.25, -6.05]]))), hull(mirrorX([[4.6, 4, 2.55], [4.6, 4, 2.85], [4.6, 7.5, 3.45], [4.6, 7.5, 3.15]])), hull(mirrorX([[4.85, 7.35, 3.1], [4.85, 7.6, 3.1], [4.85, 7.95, 9.3], [4.85, 8.2, 9.3]]))] };
    this.solidNow = false;
  }
  setSolid(on) { if (this.solidNow === on) return; this.solidNow = on; for (const c of this.shell) c.setCollisionGroups(on ? GIANT_STILL : GIANT_GO); for (const c of this.tyres) c.setCollisionGroups(on ? TYRE_STILL : TYRE_GO); }
  hubY(i) { const S = this.spec, l = this.vc.wheelSuspensionLength(i); return S.wheels[i][1] + S.rest * S.mount - (l ?? S.rest * S.mount); }
  stepGiant(dt) {
    const S = this.spec, D = this.dump, B = S.bed, to = D.up ? B.max : 0, d = to - D.a; for (let i = 0; i < 4; i++) { const [x, , z] = S.wheels[i]; this.tyres[i].setTranslationWrtParent({ x, y: this.hubY(i), z }); this.tyres[i].setEnabled(!(this.lost && this.lost[i]) && !this.squashed); }
    if (Math.abs(d) < 1e-4) return; const soft = Math.min(1, 0.25 + Math.min(Math.abs(d), Math.abs(D.a - (D.from ?? 0))) * 6), v = B.max / (D.up ? B.up : B.down) * 1.15 * soft; D.a += clamp(d, -v * dt, v * dt);
    const q = { x: -Math.sin(D.a / 2), y: 0, z: 0, w: Math.cos(D.a / 2) }; for (const c of D.cols) c.setRotationWrtParent(q);
  }
  tip() { const D = this.dump; D.up = !D.up; D.from = D.a; return D.up; }
  // strap this car onto a truck: a rigid joint, with the two no longer pushing on each other
  tieTo(truck, at) {
    const q0 = { x: 0, y: 0, z: 0, w: 1 }, t = truck.body.translation(), q = truck.body.rotation();
    const rx = rot(q, at); this.body.setTranslation({ x: t.x + rx.x, y: t.y + rx.y, z: t.z + rx.z }, true); this.body.setRotation(q, true);
    this.body.setLinvel(truck.body.linvel(), true); this.body.setAngvel(truck.body.angvel(), true);
    const j = this.world.createImpulseJoint(this.R.JointData.fixed(at, q0, { x: 0, y: 0, z: 0 }, q0), truck.body, this.body, true);
    j.setContactsEnabled(false); truck.cargoKg = (truck.cargoKg || 0) + this.spec.mass; this.tied = { joint: j, truck, at }; this.engine = false;
  }
  untie() { if (this.tied) { this.tied.truck.cargoKg -= this.spec.mass; this.world.removeImpulseJoint(this.tied.joint, true); this.tied = null; } }
  get pos() { return this.body.translation(); }
  get rot() { return this.body.rotation(); }
  forward() { const q = this.rot; return { x: 2 * (q.x * q.z + q.w * q.y), y: 2 * (q.y * q.z - q.w * q.x), z: 1 - 2 * (q.x * q.x + q.y * q.y) }; }
  up() { const q = this.rot; return { x: 2 * (q.x * q.y - q.w * q.z), y: 1 - 2 * (q.x * q.x + q.z * q.z), z: 2 * (q.y * q.z + q.w * q.x) }; }
  heading() { const f = this.forward(); return Math.atan2(f.x, f.z); }
  speed() { const v = this.body.linvel(), f = this.forward(); return v.x * f.x + v.y * f.y + v.z * f.z; }
  setGrip(k, now) { if (!now && Math.abs((this.gripNow ?? 1) - k) < 0.01) return; this.gripNow = k; for (let i = 0; i < 4; i++) this.vc.setWheelFrictionSlip(i, this.spec.friction * k * (this.wk ? this.wk[i] : 1)); }
  // crash damage: a bent wheel grips badly and pulls to one side; a lost one lets that corner drop onto the road
  hurtWheel(i, grip, pull) { this.wk = this.wk || [1, 1, 1, 1]; this.pulls = this.pulls || [0, 0, 0, 0]; this.wk[i] = Math.min(this.wk[i], grip); this.pulls[i] = pull; this.setGrip(this.gripNow ?? 1, true); }
  loseWheel(i) { this.lost = this.lost || [0, 0, 0, 0]; this.lost[i] = 1; this.hurtWheel(i, 0, 0); const vc = this.vc; vc.setWheelRadius(i, 0.02); vc.setWheelSuspensionRestLength(i, 0.02); vc.setWheelMaxSuspensionTravel(i, 0.02); vc.setWheelSuspensionStiffness(i, 0); for (const c of this.shell) c.setFriction(0.3); }
  fix() {
    const S = this.spec, vc = this.vc; for (let i = 0; i < 4; i++) { const [x, y, z] = S.wheels[i]; vc.setWheelRadius(i, S.radii ? S.radii[i] : S.radius); vc.setWheelSuspensionRestLength(i, S.rest); vc.setWheelMaxSuspensionTravel(i, S.travel); vc.setWheelSuspensionStiffness(i, S.stiffness); vc.setWheelChassisConnectionPointCs(i, { x, y: y + S.rest * (S.mount || 0.62), z }); }
    this.lost = this.wk = this.pulls = null; this.pw = 1; this.dead = false; this.jetsLost = this.jetSide = 0; this.over = undefined; for (const c of this.shell) c.setFriction(0.12); this.setGrip(this.gripNow ?? 1, true);
  }
  step(dt) {
    const S = this.spec, vc = this.vc; let inp = this.input;
    if (this.frozen) { this.v = 0; return; }
    if (this.tied) { this.v = 0; this.steer = 0; this.rpm = 0; this.gasNow = 0; this.brakeNow = false; return; }
    const v = (this.v = this.speed()), sp = Math.abs(v);
    // gas while rolling backwards brakes first; brake while stopped backs up
    if (sp < 0.4) { if (inp.brake > 0.5 && inp.gas < 0.1) this.reverse = true; else if (inp.gas > 0.1) this.reverse = false; }
    const pedal = this.engine ? (this.reverse ? inp.brake : inp.gas) : 0;
    const brk = this.reverse ? inp.gas : inp.brake;
    let F = 0;
    if (pedal > 0) {
      if (this.reverse) F = sp < S.reverseMax ? -S.reverseForce * pedal : 0;
      else F = (this.pw ?? 1) * Math.min(S.engineForce, S.power / Math.max(sp, 1)) * pedal * clamp((S.topSpeed - sp) / (0.04 * S.topSpeed), 0, 1);
    }
    if (S.jet) {      // jets push the body, not the wheels
      if (!this.reverse) F = 0;
      this.n1 = (this.n1 || 0) + clamp((this.engine ? (this.reverse ? 0.12 : 0.12 + 0.88 * pedal) : 0) - (this.n1 || 0), -0.7 * dt, 0.55 * dt);
      const push = this.engine && !this.reverse ? Math.max(0, this.n1 - 0.14) / 0.86 * S.jet * (0.1 + 0.9 * ss(18, 150, sp)) * (this.pw ?? 1) * (1 - 0.5 * (this.jetsLost || 0)) : 0, d = this.forward(); if (this.jetSide && push) { const U = this.up(), T = this.jetSide * push * 0.35 * dt; this.body.applyTorqueImpulse({ x: U.x * T, y: U.y * T, z: U.z * T }, true); }
      this.body.applyImpulse({ x: d.x * push * dt, y: d.y * push * dt, z: d.z * push * dt }, true);
      this.chute = inp.handbrake && sp > 25 ? Math.min(1, (this.chute || 0) + dt * 1.6) : Math.max(0, (this.chute || 0) - dt * 2);
      if (this.chute > 0) { const lv = this.body.linvel(), k = S.chute * this.chute * sp * dt; this.body.applyImpulse({ x: -lv.x * k, y: 0, z: -lv.z * k }, true); }
    }
    const driven = S.drive === 'rear' ? [2, 3] : [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) vc.setWheelEngineForce(i, driven.includes(i) && !(this.lost && this.lost[i]) ? F / driven.length : 0);
    let b = (S.jet && sp > 90 ? 0 : brk * S.brake) + (pedal > 0 ? 0 : S.coast);      // the jet car's wheel brakes only work below 200 mph
    if (S.jet && sp > 90) inp = { ...inp, handbrake: false };
    for (let i = 0; i < 4; i++) vc.setWheelBrake(i, b + (i >= 2 && inp.handbrake ? S.handbrake : 0));
    // steering: less lock at speed, eases back to centre
    let lim = S.maxSteer / (1 + Math.pow(sp / S.steerSpeedFall, 2)); if (S.most && sp > 5) lim = Math.min(lim, S.most * (this.cargoKg ? 0.55 : 1) * Math.abs(S.wheels[0][2] - S.wheels[2][2]) / (sp * sp));
    const pull = this.pulls ? (this.pulls[0] + this.pulls[1] + this.pulls[2] + this.pulls[3]) * Math.min(1, sp / 6) + (this.lost ? (this.lost[0] - this.lost[1]) * 0.07 * Math.min(1, sp / 6) : 0) : 0, target = clamp(clamp(inp.steer, -1, 1) * lim + pull * Math.min(1, lim * 6), -S.maxSteer, S.maxSteer), rate = inp.steer ? 1.9 : 3.0;
    this.steer += clamp(target - this.steer, -rate * dt, rate * dt);
    if (S.rearSteer) { vc.setWheelSteering(2, -this.steer); vc.setWheelSteering(3, -this.steer); } else { vc.setWheelSteering(0, this.steer); vc.setWheelSteering(1, this.steer); }
    const b4 = this.body.linvel(), dn = -b4.y;
    vc.updateVehicle(dt, undefined, undefined, this.wheelHits);   // wheels ride on the ground, bumps, ramps and truck beds; crashes are body against body
    const f = this.forward(), w = this.body.angvel(), U = this.up(), grounded = [0, 1, 2, 3].filter((i) => vc.wheelIsInContact(i)).length;
    if (S.giant) this.stepGiant(dt);
    // coming down hard on the wheels
    if (grounded) { if ((this.airT || 0) > 0.3 && dn > 9.5) this.thump = { v: (dn - 9.5) * 2.3, on: [0, 1, 2, 3].filter((i) => vc.wheelIsInContact(i)) }; this.airT = 0; } else this.airT = (this.airT || 0) + dt;
    // the tyres push sideways down at the road, but the weight sits higher up: that is what leans a car, and tips it if it is too much
    if (grounded) {
      const af = this.body.linvel(), sx = U.y * f.z - U.z * f.y, sy = U.z * f.x - U.x * f.z, sz = U.x * f.y - U.y * f.x, side = ((af.x - b4.x) * sx + (af.y - b4.y) * sy + (af.z - b4.z) * sz) * S.mass, hc = S.com[1] * S.tilt * 0.9, K = side * hc;
      this.body.applyTorqueImpulse({ x: f.x * K, y: f.y * K, z: f.z * K }, true);
    }
    // on its side or roof it slides on bare metal instead of wheels
    const over = U.y < 0.55; if (over !== this.over) { this.over = over; for (const c of this.shell) c.setFriction(over ? 0.36 : this.lost ? 0.3 : 0.12); this.body.setAngularDamping(over ? 0.9 : 0.3); }
    const rollRate = w.x * f.x + w.y * f.y + w.z * f.z;
    if (this.cargoKg) {      // carrying cars makes a truck very top-heavy: help it stay upright
      const u = this.up(), rx = u.y * f.z - u.z * f.y, ry = u.z * f.x - u.x * f.z, rz = u.x * f.y - u.y * f.x, T = clamp(ry, -0.5, 0.5) * (S.mass + this.cargoKg) * 9.81 * 2.2 * dt;
      if (Math.abs(ry) < 0.8) this.body.applyTorqueImpulse({ x: -f.x * T, y: -f.y * T, z: -f.z * T }, true);
    }
    const k = (S.mass + (this.cargoKg || 0) * 3) * (grounded > 1 ? 0.55 : 0.05) * dt;
    this.body.applyTorqueImpulse({ x: -f.x * rollRate * k, y: -f.y * rollRate * k, z: -f.z * rollRate * k }, true);
    if (S.drag) {      // air: drag against the motion, downforce onto the road
      const lv = this.body.linvel(), s2 = lv.x * lv.x + lv.y * lv.y + lv.z * lv.z, s1 = Math.sqrt(s2), u = this.up();
      const g = [0, 1, 2, 3].some((i) => vc.wheelIsInContact(i)) ? S.down * S.mass * v * v : 0;
      this.body.applyImpulse({ x: (-lv.x * s1 * S.drag - u.x * g) * dt, y: (-lv.y * s1 * S.drag - u.y * g) * dt, z: (-lv.z * s1 * S.drag - u.z * g) * dt }, true);
    }
    // gearbox + rpm, for the sound and the HUD
    if (this.reverse) this.gear = 1;
    else {
      const g = S.gears, r = sp / g[this.gear - 1];
      if (r > 0.93 && this.gear < g.length) this.gear++;
      else if (this.gear > 1 && sp / g[this.gear - 2] < 0.55) this.gear--;
    }
    const rpmT = this.engine ? Math.max(S.idleRpm, sp / S.gears[this.gear - 1] * S.redline * 0.95 * (this.reverse ? 2.2 : 1)) + (pedal && sp < 2 ? S.idleRpm * 1.1 : 0) : 0;
    this.rpm += (Math.min(rpmT, S.redline) - this.rpm) * Math.min(1, dt * (rpmT > this.rpm ? 9 : 5));
    this.gasNow = pedal; this.brakeNow = brk > 0 || inp.handbrake;
    const u = this.up(); this.flipT = u.y < 0.35 ? this.flipT + dt : 0;
  }
  place(pos, heading, speed = 0, turn = null) {
    const q = turn || { x: 0, y: Math.sin(heading / 2), z: 0, w: Math.cos(heading / 2) };
    this.body.setTranslation(pos, true); this.body.setRotation(q, true);
    this.body.setLinvel({ x: Math.sin(heading) * speed, y: 0, z: Math.cos(heading) * speed }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0; this.reverse = false;
  }
  setCargoOpen(open) { for (const c of this.doorColliders) c.setEnabled(!open); }
  remove() { this.untie(); for (const h of this.bed) BEDS.delete(h); for (const p of this.padBodies || []) this.world.removeRigidBody(p); this.world.removeVehicleController(this.vc); this.world.removeRigidBody(this.body); }
}

/* ---------- AI drivers: keep a lane, keep a gap, stay near the player ---------- */
export class AIDriver {
  constructor(veh, lane, dir, cruise) { this.veh = veh; this.lane = lane; this.dir = dir; this.cruise = cruise; veh.ai = this; veh.engine = true; }
  laneX() { return (this.dir > 0 ? LANES.fwd : LANES.back)[this.lane] + roadX(); }
  think(others) {
    const v = this.veh, p = v.pos, S = v.spec, inp = v.input; if (v.dead) { inp.gas = 0; inp.brake = 0; inp.steer = 0; inp.handbrake = true; return; }      // too broken to go on
    const sp = v.speed() * this.dir >= 0 ? Math.abs(v.speed()) : -Math.abs(v.speed());
    // pure pursuit to a point down the lane
    const look = Math.max(9, Math.abs(sp) * 1.1);
    const tx = this.laneX(), tz = p.z + this.dir * look;
    const h = v.heading();
    const dx = tx - p.x, dz = tz - p.z;
    const ang = Math.atan2(dx, dz) - h;
    const a = Math.atan2(Math.sin(ang), Math.cos(ang));
    const wb = Math.abs(S.wheels[0][2] - S.wheels[2][2]);
    const steerAng = Math.atan2(2 * wb * Math.sin(a), look);
    inp.steer = clamp(steerAng / S.maxSteer, -1, 1);
    // gap to whatever is ahead in my lane (cars, the player, anything)
    let gap = Infinity;
    for (const o of others) {
      if (o === v) continue;
      const q = o.pos; const ahead = (q.z - p.z) * this.dir;
      if (ahead > 2 && ahead < 60 && Math.abs(q.x - p.x) < 2.6) gap = Math.min(gap, ahead);
    }
    const len = S === SPECS.truck ? 7 : 5.5;
    let want = this.cruise;
    if (gap < Infinity) want = Math.min(want, Math.max(0, (gap - len - 4) * 0.55));
    const err = want - sp;
    inp.gas = err > 0.3 ? clamp(err * 0.35, 0.15, 1) : 0;
    inp.brake = err < -1.5 ? clamp(-err * 0.15, 0.1, 1) : 0;
    if (sp < -0.3) { inp.gas = 0.6; inp.brake = 0; v.reverse = false; }   // never drive backwards
    inp.handbrake = false;
  }
}

/* ---------- props you can spawn ---------- */
// shape: box, ball, cyl, cone, wedge, or parts (several boxes: middle x, y, z and half sizes). cat and about are for the inventory
export const PROPS = {
  part: { label: 'Broken part', shape: 'box', size: [1, 0.5, 1], mass: 20, lb: 44, restitution: 0.1, friction: 0.6 },
  tree: { label: 'Fallen tree', shape: 'cyl', r: 0.3, h: 7, mass: 900, lb: 2000, restitution: 0.05, friction: 0.75 },
  cardboard: { label: 'Cardboard box', cat: 'cargo', about: 'Light and easy to knock around. Stack them up and drive through.', shape: 'box', size: [0.6, 0.6, 0.6], mass: 4.5, lb: 10, restitution: 0.15, friction: 0.7 },
  crate: { label: 'Wood crate', cat: 'cargo', about: 'A solid shipping crate with braced sides.', shape: 'box', size: [1.0, 1.0, 1.0], mass: 59, lb: 130, restitution: 0.1, friction: 0.7 },
  steel: { label: 'Steel crate', cat: 'cargo', about: 'A riveted steel box. It takes a real hit to move it.', shape: 'box', size: [1.2, 1.2, 1.2], mass: 816, lb: 1800, restitution: 0.05, friction: 0.6 },
  pallet: { label: 'Wood pallet', cat: 'cargo', about: 'Put cargo on it, or use it as a tiny speed bump.', shape: 'box', size: [1.2, 0.145, 1.0], mass: 20, lb: 44, restitution: 0.1, friction: 0.8 },
  barrel: { label: 'Full oil barrel', cat: 'cargo', about: 'Rolls well once it is on its side.', shape: 'cyl', r: 0.29, h: 0.88, mass: 200, lb: 440, restitution: 0.15, friction: 0.5 },
  container: { label: 'Shipping container', cat: 'cargo', about: 'A 20-foot steel container. It fits in the cargo 777 with a few inches to spare.', shape: 'box', size: [2.44, 2.59, 6.06], mass: 2300, lb: 5070, restitution: 0.02, friction: 0.6 },
  gold: { label: 'Gold stack', cat: 'cargo', about: 'Solid gold, 31,000 lb of it. Good luck pushing that.', shape: 'box', size: [0.9, 0.9, 0.9], mass: 14075, lb: 31000, restitution: 0.01, friction: 0.7 },   // solid gold, 19,300 kg per cubic metre
  goldbar: { label: 'Gold bar', cat: 'cargo', about: 'Small, shiny and surprisingly heavy.', shape: 'box', size: [0.09, 0.045, 0.26], mass: 12.4, lb: 27, restitution: 0.05, friction: 0.6 },
  boulder: { label: 'Boulder', cat: 'cargo', about: 'Three tons of mine rock. Load up the BELAZ.', shape: 'hull', pts: ROCK, size: [1.28, 1.05, 1.16], mass: 2700, lb: 6000, restitution: 0.02, friction: 0.75, fill: 0.55 },
  cone: { label: 'Traffic cone', cat: 'road', about: 'Set up a course and weave through it.', shape: 'cone', r: 0.2, h: 0.7, mass: 3.2, lb: 7, restitution: 0.2, friction: 0.8 },
  drum: { label: 'Road work drum', cat: 'road', about: 'The big orange barrel from every highway job.', shape: 'cyl', r: 0.3, h: 1.0, mass: 16, lb: 35, restitution: 0.2, friction: 0.7 },
  barrier: { label: 'Concrete barrier', cat: 'road', about: 'A highway divider. The sloped foot turns wheels back to the road.', shape: 'parts', size: [3, 0.81, 0.61], parts: [[0, -0.32, 0, 1.5, 0.085, 0.29], [0, 0.08, 0, 1.5, 0.325, 0.12]], fill: 0.45, mass: 1900, lb: 4200, restitution: 0.02, friction: 0.85 },
  stopsign: { label: 'Stop sign', cat: 'road', about: 'Full stop, or full speed. Your call.', shape: 'parts', size: [0.72, 2.4, 0.56], parts: [[0, -1.17, 0, 0.26, 0.03, 0.26, 22], [0, -0.2, 0, 0.032, 0.97, 0.032], [0, 0.8, 0.02, 0.34, 0.34, 0.03]], fill: 0.05, mass: 26, lb: 57, restitution: 0.1, friction: 0.7 },
  block: { label: 'Concrete block', cat: 'road', about: 'Two tons of concrete. The block usually wins.', shape: 'box', size: [1.6, 0.8, 0.8], mass: 1814, lb: 4000, restitution: 0.02, friction: 0.9 },
  tire: { label: 'Tire', cat: 'road', about: 'Bouncy. Pile them up for a soft wall.', shape: 'cyl', r: 0.34, h: 0.22, mass: 11, lb: 25, restitution: 0.55, friction: 0.9 },
  ramp: { label: 'Jump ramp', cat: 'ramps', about: 'Bolted to the ground, 5 feet high. Take it straight.', shape: 'wedge', size: [4, 1.5, 7], mass: 5000, lb: 0, restitution: 0, friction: 1, fixed: true },
  bigramp: { label: 'Mega ramp', cat: 'ramps', about: 'Bolted down, 16 feet high and 72 feet long. For big air.', shape: 'wedge', size: [8, 5, 22], mass: 50000, lb: 0, restitution: 0, friction: 1, fixed: true },
  beach: { label: 'Beach ball', cat: 'fun', about: 'Weighs almost nothing and floats.', shape: 'ball', r: 0.4, mass: 0.4, lb: 1, restitution: 0.85, friction: 0.4 },
  soccer: { label: 'Soccer ball', cat: 'fun', about: 'Kick it with a bumper.', shape: 'ball', r: 0.11, mass: 0.43, lb: 1, restitution: 0.75, friction: 0.6 },
  bowling: { label: 'Bowling ball', cat: 'fun', about: 'Three finger holes and 16 pounds.', shape: 'ball', r: 0.11, mass: 7, lb: 16, restitution: 0.2, friction: 0.4 },
  pin: { label: 'Giant bowling pin', cat: 'fun', about: 'One big pin.', shape: 'cyl', r: 0.17, h: 1.1, mass: 9, lb: 20, restitution: 0.35, friction: 0.5 },
  giant: { label: 'Giant ball', cat: 'fun', about: 'Eight feet across. Push it around with the truck.', shape: 'ball', r: 1.2, mass: 300, lb: 660, restitution: 0.5, friction: 0.6 },
  wrecking: { label: 'Wrecking ball', cat: 'fun', about: 'Lift it with the crane, then let go.', shape: 'ball', r: 0.5, mass: 4100, lb: 9000, restitution: 0.05, friction: 0.6 },
  anvil: { label: 'Anvil', cat: 'fun', about: 'Always falls the way you expect it to.', shape: 'parts', size: [0.75, 0.5, 0.3], parts: [[0, -0.16, 0, 0.17, 0.09, 0.14], [0, 0, 0, 0.1, 0.1, 0.08], [0.02, 0.15, 0, 0.28, 0.1, 0.1]], fill: 0.1, mass: 45, lb: 100, restitution: 0.02, friction: 0.7 },
  couch: { label: 'Couch', cat: 'home', about: 'Comfy, with one pink pillow.', shape: 'parts', size: [2.1, 0.85, 0.94], parts: [[0, -0.2, 0.02, 1.05, 0.18, 0.44], [0, 0.18, -0.36, 1.05, 0.24, 0.13], [0.97, 0.06, 0.02, 0.1, 0.13, 0.44], [-0.97, 0.06, 0.02, 0.1, 0.13, 0.44]], fill: 0.4, mass: 45, lb: 100, restitution: 0.2, friction: 0.9 },
  fridge: { label: 'Fridge', cat: 'home', about: 'Tall and easy to tip over.', shape: 'box', size: [0.8, 1.8, 0.75], mass: 90, lb: 200, restitution: 0.05, friction: 0.6 },
  vending: { label: 'Vending machine', cat: 'home', about: 'Full of snacks. Nothing free, sorry.', shape: 'box', size: [1.0, 1.85, 0.87], mass: 360, lb: 795, restitution: 0.03, friction: 0.6 },
  piano: { label: 'Grand piano', cat: 'home', about: 'Strings, keys, pedals and a very bad day if you drop it.', shape: 'parts', size: [1.5, 1.0, 2.05], parts: [[0, 0.28, 0.3, 0.75, 0.17, 0.62], [-0.2, 0.28, -0.55, 0.5, 0.17, 0.42], [-0.62, -0.2, 0.68, 0.06, 0.3, 0.06], [0.62, -0.2, 0.68, 0.06, 0.3, 0.06], [-0.3, -0.2, -0.75, 0.06, 0.3, 0.06]], fill: 0.35, mass: 480, lb: 1060, restitution: 0.02, friction: 0.5 },
  table: { label: 'Picnic table', cat: 'home', about: 'Seats six, or stops one car.', shape: 'parts', size: [1.8, 0.75, 1.63], parts: [[0, 0.355, 0, 0.9, 0.02, 0.37], [0, 0.065, 0.69, 0.9, 0.02, 0.13], [0, 0.065, -0.69, 0.9, 0.02, 0.13], [-0.6, -0.02, 0, 0.05, 0.355, 0.6], [0.6, -0.02, 0, 0.05, 0.355, 0.6]], fill: 0.15, mass: 62, lb: 137, restitution: 0.08, friction: 0.75 },
  dumpster: { label: 'Dumpster', cat: 'home', about: 'Open at the top, so you can really put things in it.', shape: 'parts', size: [2.12, 1.4, 1.75], parts: [[0, -0.52, 0, 1.0, 0.04, 0.75], [0, -0.03, 0.8, 1.0, 0.54, 0.04], [0, 0.0, -0.81, 1.0, 0.6, 0.04], [0.97, 0.0, 0, 0.04, 0.56, 0.8], [-0.97, 0.0, 0, 0.04, 0.56, 0.8], [0.8, -0.63, 0, 0.05, 0.07, 0.6], [-0.8, -0.63, 0, 0.05, 0.07, 0.6]], fill: 0.35, mass: 420, lb: 926, restitution: 0.02, friction: 0.55 },
  potty: { label: 'Porta potty', cat: 'home', about: 'Locked. Someone is in there.', shape: 'box', size: [1.1, 2.3, 1.1], mass: 90, lb: 200, restitution: 0.1, friction: 0.6 },
  hay: { label: 'Hay bale', cat: 'home', about: 'Soft enough to land on.', shape: 'box', size: [1.1, 0.5, 0.55], mass: 27, lb: 60, restitution: 0.1, friction: 0.95 },
  log: { label: 'Log', cat: 'home', about: 'Rolls downhill. Mind the truck.', shape: 'cyl', r: 0.24, h: 2.8, along: 'x', mass: 330, lb: 730, restitution: 0.05, friction: 0.8 },
};
// how far the middle of a prop sits above what it stands on
export const propLift = (P) => (P.shape === 'box' || P.shape === 'parts' || P.shape === 'hull' ? P.size[1] / 2 : P.shape === 'ball' ? P.r : P.shape === 'wedge' ? -0.06 : P.along ? P.r : P.h / 2);
export const propSize = (P) => P.size || (P.shape === 'ball' ? [2 * P.r, 2 * P.r, 2 * P.r] : P.along ? [P.h, 2 * P.r, 2 * P.r] : [2 * P.r, P.h, 2 * P.r]);
export function wedgePoints([w, h, l]) { return new Float32Array([-w / 2, 0, -l / 2, w / 2, 0, -l / 2, -w / 2, 0, l / 2, w / 2, 0, l / 2, -w / 2, h, l / 2, w / 2, h, l / 2]); }
// every solid piece as boxes [x, y, z, half sizes], measured from the body's own middle: used to see what fits where
export function solidBoxes(key) {
  const S = SPECS[key]; if (S) return S.boxes.map((b) => b.slice(0, 6)).concat(S.wheels.map(([x, y, z], i) => { const r = S.radii ? S.radii[i] : S.radius; return [x, r, z, 0.12, r, r * 0.8]; }));
  const P = PROPS[key], d = propSize(P); return P.parts ? P.parts.map((b) => b.slice(0, 6)) : [[0, P.shape === 'wedge' ? d[1] / 2 : 0, 0, d[0] / 2, d[1] / 2, d[2] / 2]];
}
export function spawnProp(world, R, key, pos, q = { x: 0, y: 0, z: 0, w: 1 }) {
  const P = PROPS[key], bd = (P.fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(pos.x, pos.y, pos.z).setRotation(q).setLinearDamping(0.05).setAngularDamping(P.shape === 'box' || P.parts ? 0.2 : 0.45).setCcdEnabled(P.mass < 14);
  const body = world.createRigidBody(bd), C = R.ColliderDesc, put = (d, m) => world.createCollider(d.setMass(m).setRestitution(P.restitution).setFriction(P.friction).setCollisionGroups(P.fixed ? 0xffffffff : 0xffbfffff), body);
  const put0 = (d) => world.createCollider(d.setMass(P.mass).setRestitution(P.restitution).setFriction(P.friction).setCollisionGroups(P.fixed ? 0xffffffff : 0xffbfffff), body); if (P.pts) { put0(C.convexHull(new Float32Array(P.pts.flat()))); return body; }
  if (P.parts) { const V = P.parts.reduce((a, b) => a + b[3] * b[4] * b[5], 0); for (const [x, y, z, a, b, c] of P.parts) put(C.cuboid(a, b, c).setTranslation(x, y, z), P.mass * a * b * c / V); return body; }
  const d = P.shape === 'box' ? C.cuboid(P.size[0] / 2, P.size[1] / 2, P.size[2] / 2) : P.shape === 'ball' ? C.ball(P.r) : P.shape === 'cyl' ? C.cylinder(P.h / 2, P.r) : P.shape === 'cone' ? C.cone(P.h / 2, P.r) : C.convexHull(wedgePoints(P.size));
  if (P.along) d.setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }); put(d, P.mass); return body;
}

/* ---------- tower crane ---------- */
// Numbers from real cranes: lifts 18 t at most and 300 tonne-metres (so less the further out it is), hoists 104 m/min with a
// light load down to about 15 m/min with a very heavy one, trolley 58.6 m/min, turns 0.61 rpm. Weighs about 53.5 t plus counterweights.
export const CRANE = { max: 18000, moment: 300000, slew: 0.61 * Math.PI * 2 / 60, trolley: 58.6 / 60, rMin: 4.5, rMax: 27.5, homeR: 24.8, homeH: 36.4, grabH: 15, homeA: Math.PI };
export const hoistSpeed = (kg) => (kg <= 2500 ? 104 : kg <= 5000 ? 52 : kg <= 10000 ? 25 : 15) / 60;
export class Crane {
  constructor(world, R, x, z, baseY) {
    Object.assign(this, { world, R, x, z, baseY, a: CRANE.homeA, r: CRANE.homeR, h: CRANE.homeH, va: 0, vr: 0, vh: 0, sx: 0, sz: 0, svx: 0, svz: 0, fast: 1, load: null, target: null, phase: 'manual', say: () => {} });
    const box = (hx, hy, hz, y) => world.createCollider(R.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, baseY + y, z));
    box(1.5, 17.5, 1.5, 17.5); box(2.9, 0.5, 2.9, 0.45);
    this.px = this.tx(); this.pz = this.tz(); this.pvx = 0; this.pvz = 0;
  }
  tx() { return this.x + Math.cos(this.a) * this.r; }
  tz() { return this.z - Math.sin(this.a) * this.r; }
  hook() { return { x: this.tx() + this.sx, y: this.baseY + this.h, z: this.tz() + this.sz }; }
  clearance() { const p = this.hook(); return p.y - Math.max(groundY(p.x, p.z), this.baseY - 2); }
  limitAt(r) { return Math.min(CRANE.max, CRANE.moment / Math.max(r, 1)); }
  // o: { body, mass(), points: [local corner points to hang it by], label, onGrab, height: how far its top is above the body origin }
  grab(o) {
    const p = o.body.translation(), r = Math.hypot(p.x - this.x, p.z - this.z);
    if (r > CRANE.rMax || r < CRANE.rMin) { this.say(r > CRANE.rMax ? 'Too far away for the crane' : 'Too close to the tower'); return false; }
    if (o.mass() > this.limitAt(r)) { this.say(`Too heavy: ${Math.round(o.mass() * 2.2046).toLocaleString()} lb, and the limit this far out is ${Math.round(this.limitAt(r) * 2.2046).toLocaleString()} lb`); return false; }
    this.target = o; this.phase = 'goto'; return true;
  }
  cancel() { this.target = null; this.phase = 'manual'; }
  drop() { this.cancel(); if (!this.load) return null; const o = this.load; this.load = null; if (o.alive()) { o.body.setAngularDamping(o.damp); o.body.wakeUp(); } return o; }
  _to(key, vkey, target, vmax, acc, dt) {      // move one axis there with a smooth start and stop
    const d = target - this[key], want = clamp(Math.sign(d) * Math.sqrt(2 * acc * Math.abs(d)), -vmax, vmax);
    this[vkey] += clamp(want - this[vkey], -acc * dt * 1.5, acc * dt * 1.5);
    if (Math.abs(d) < 0.004 && Math.abs(this[vkey]) < 0.05) { this[key] = target; this[vkey] = 0; } else this[key] += this[vkey] * dt;
    return Math.abs(d);
  }
  _run(key, vkey, dir, vmax, acc, lo, hi, dt) {
    this[vkey] += clamp(dir * vmax - this[vkey], -acc * dt, acc * dt); this[key] += this[vkey] * dt;
    if (this[key] < lo) { this[key] = lo; this[vkey] = 0; } if (this[key] > hi) { this[key] = hi; this[vkey] = 0; }
  }
  step(dt, inp) {
    const f = this.fast, kg = this.load ? this.load.mass() : 0;
    const VH = hoistSpeed(kg) * f, VA = CRANE.slew * f, VR = CRANE.trolley * f, AH = 0.8 * f, AA = 0.025 * f, AR = 0.5 * f;
    if (this.load && !this.load.alive()) this.load = null;
    if (this.target && !this.target.alive()) this.cancel();
    const manual = inp && (inp.hoist || inp.slew || inp.trolley);
    if (manual && this.phase !== 'manual') this.cancel();
    const near = (a) => { let d = a - this.a; d = Math.atan2(Math.sin(d), Math.cos(d)); return this.a + d; };
    if (this.phase === 'goto' || this.phase === 'lower') {
      const o = this.target, p = o.body.translation(), dx = p.x - this.x, dz = p.z - this.z, r = Math.hypot(dx, dz);
      if (r > CRANE.rMax + 1 || r < CRANE.rMin - 1) { this.cancel(); this.say('It moved out of reach'); }
      else {
        const top = o.top(), hang = top + o.sling, ea = this._to('a', 'va', near(Math.atan2(-dz, dx)), VA, AA, dt) * r, er = this._to('r', 'vr', clamp(r, CRANE.rMin, CRANE.rMax), VR, AR, dt);
        const off = Math.hypot(this.tx() + this.sx - p.x, this.tz() + this.sz - p.z);
        if (this.phase === 'goto' && ea < 0.4 && er < 0.4) this.phase = 'lower';
        const wantY = this.phase === 'lower' ? hang : Math.max(hang + 3, this.baseY + this.h);
        const eh = this._to('h', 'vh', clamp(wantY - this.baseY, 0.3, CRANE.homeH), hoistSpeed(0) * f, AH, dt);
        if (this.phase === 'lower' && eh < 0.12 && off < 0.6) this._attach(o);
      }
    } else if (this.phase === 'lift') {
      this._to('h', 'vh', CRANE.homeH, VH, AH, dt);
      const safeR = Math.min(CRANE.homeR, CRANE.moment / Math.max(kg, 1));
      if (this.clearance() > 14 || this.h > CRANE.homeH - 1) {
        const ea = this._to('a', 'va', near(CRANE.homeA), VA, AA, dt), er = this._to('r', 'vr', safeR, VR, AR, dt);
        if (ea < 0.01 && er < 0.05 && this.h > CRANE.homeH - 0.05) { this.phase = 'manual'; this.say('Back home · lower it, or drop it'); }
      } else { this.va *= 0.95; this.vr *= 0.95; this.a += this.va * dt; this.r += this.vr * dt; }
    } else {
      const i = inp || { hoist: 0, slew: 0, trolley: 0 };
      this._run('h', 'vh', i.hoist, VH, AH * 1.5, 0.6, CRANE.homeH, dt);
      this._run('a', 'va', i.slew, VA, AA * 1.5, -1e9, 1e9, dt);
      this._run('r', 'vr', i.trolley, VR, AR * 1.5, CRANE.rMin, Math.min(CRANE.rMax, kg ? CRANE.moment / kg : 1e9), dt);
    }
    // the hook swings a little when the trolley speeds up or slows down
    const x = this.tx(), z = this.tz(), vx = (x - this.px) / dt, vz = (z - this.pz) / dt, len = Math.max(2, 40 - this.h), w2 = 9.81 / len;
    const ax = clamp((vx - this.pvx) / dt, -4, 4), az = clamp((vz - this.pvz) / dt, -4, 4);
    this.svx += (-w2 * this.sx - 0.55 * this.svx - ax) * dt; this.svz += (-w2 * this.sz - 0.55 * this.svz - az) * dt;
    this.sx += this.svx * dt; this.sz += this.svz * dt; this.px = x; this.pz = z; this.pvx = vx; this.pvz = vz;
    if (this.load) this._pull(dt, vx + this.svx, this.vh, vz + this.svz);
  }
  _attach(o) {
    this.target = null; this.load = o; this.phase = 'lift';
    if (o.onGrab) o.onGrab();
    o.damp = o.body.angularDamping(); o.body.setAngularDamping(1.6);
    const h = this.hook(), t = o.body.translation(), q = o.body.rotation();
    let L = 0; for (const c of o.points) { const a = rot(q, c); L = Math.max(L, Math.hypot(t.x + a.x - h.x, t.y + a.y - h.y, t.z + a.z - h.z)); }
    o.L = o.points.map(() => L);
    this.say(`Got it: ${o.label}, ${Math.round(o.mass() * 2.2046).toLocaleString()} lb`);
  }
  _pull(dt, hx, hy, hz) {      // four slings: each only ever pulls
    const o = this.load, b = o.body, m = o.mass() / o.points.length, h = this.hook(), t = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel();
    const c0 = b.worldCom();
    o.points.forEach((c, i) => {
      const a = rot(q, c), A = { x: t.x + a.x, y: t.y + a.y, z: t.z + a.z }, dx = h.x - A.x, dy = h.y - A.y, dz = h.z - A.z, d = Math.hypot(dx, dy, dz) || 1;
      if (d <= o.L[i]) return;
      const rx = A.x - c0.x, ry = A.y - c0.y, rz = A.z - c0.z;
      const px = v.x + w.y * rz - w.z * ry, py = v.y + w.z * rx - w.x * rz, pz = v.z + w.x * ry - w.y * rx;
      const rel = ((hx - px) * dx + (hy - py) * dy + (hz - pz) * dz) / d;
      const F = Math.max(0, m * (260 * Math.min(d - o.L[i], 0.6) + 20 * rel)) * dt;
      b.applyImpulseAtPoint({ x: dx / d * F, y: dy / d * F, z: dz / d * F }, A, true);
    });
  }
}
