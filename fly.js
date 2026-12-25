// fly.js - flying, orbit and floating. No three.js in here either: it runs the same in node for testing.
import { PLACE, ORIGIN, WATER, R_EARTH, rot, toLatLon, groundY, surfaceY, waterY, PAD, PROPS, BEDS, RAMP } from './sim.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const G = 9.81;
export const EDGE = 27432;                 // 90,000 ft: above this you are looking at the globe, below it at real ground

/* ---------- the round Earth: a little compass that slides over the globe ---------- */
// w, u, n: which way local X (west), Y (up) and Z (north) point on the globe
export const frame = { w: [0, 0, -1], u: [-1, 0, 0], n: [0, 1, 0] };
const D = Math.PI / 180;
export function setFrame(lat, lon) {
  const p = (lon + 180) * D, a = lat * D, cp = Math.cos(p), sp = Math.sin(p), ca = Math.cos(a), sa = Math.sin(a);
  frame.u = [-cp * ca, sa, sp * ca]; frame.n = [cp * sa, ca, -sp * sa]; frame.w = [-sp, 0, -cp];
}
export function moveFrame(dx, dz) {        // slide along the globe by metres in local X and Z
  const d = Math.hypot(dx, dz); if (d < 1e-9) return;
  const a = d / (PLACE.moon ? 1737400 : R_EARTH), c = Math.cos(a), s = Math.sin(a), ex = dx / d, ez = dz / d, { w, u, n } = frame;
  const t = [0, 1, 2].map((i) => w[i] * ex + n[i] * ez), k = [0, 1, 2].map((i) => -w[i] * ez + n[i] * ex);      // ahead, and sideways
  const u2 = u.map((v, i) => v * c + t[i] * s), t2 = t.map((v, i) => v * c - u[i] * s);
  frame.u = u2; frame.w = t2.map((v, i) => v * ex - k[i] * ez); frame.n = t2.map((v, i) => v * ez + k[i] * ex);
  const L = Math.hypot(...frame.u); for (const q of ['w', 'u', 'n']) frame[q] = frame[q].map((v) => v / L);
}
export function frameLatLon() { const u = frame.u; return { lat: Math.asin(clamp(u[1], -1, 1)) / D, lon: ((Math.atan2(u[2], -u[0]) / D - 180 + 540) % 360) - 180 }; }
export function frameHeading() {            // how far local Z has turned from true north, towards west
  const { lat, lon } = frameLatLon(), p = (lon + 180) * D, a = lat * D, N = [Math.cos(p) * Math.sin(a), Math.cos(a), -Math.sin(p) * Math.sin(a)], W = [-Math.sin(p), 0, -Math.cos(p)];
  const dot = (q, r) => q[0] * r[0] + q[1] * r[1] + q[2] * r[2]; return Math.atan2(dot(frame.n, W), dot(frame.n, N));
}

export const MOON_DIR = [0, 0, 1];         // which way the Moon is from the Earth
const GAP = 376292000;                     // metres of space between the two surfaces
/* ---------- things that fly ---------- */
// 777-300: 73.9 m long, 945 km/h flat out, 13,100 m ceiling. Space Shuttle: 37 m long, about 100 t to land, 3 main engines.
export const FLY = {
  plane: { name: 'Cargo 777', kind: 'plane', mass: 240000, lb: 529000, com: [0, 4.4, 2.2], stall: 66, top: 250, push: 3.6, ceiling: 13100, pitch: 0.36, roll: 0.75, bank: 0.95, turn: 1.7,
    hold: true, boxes: [[0, 5.9, 8, 2.7, 2.7, 28], [0, 7.8, -27, 2, 1, 9], [6.2, 4.6, 3, 3.5, 0.5, 7], [-6.2, 4.6, 3, 3.5, 0.5, 7], [14, 5.5, -0.6, 4.3, 0.35, 4], [-14, 5.5, -0.6, 4.3, 0.35, 4], [24, 6.6, -5, 6, 0.3, 3], [-24, 6.6, -5, 6, 0.3, 3], [0, 13.2, -31.5, 0.3, 4.6, 4], [9.7, 2.9, 8.4, 1.6, 1.6, 3.6], [-9.7, 2.9, 8.4, 1.6, 1.6, 3.6]],
    wheels: [[0.3, 0.515, 31.88], [-0.3, 0.515, 31.88], [5.06, 0.62, 0.01], [-5.06, 0.62, 0.01]], radii: [0.515, 0.515, 0.612, 0.612], rest: 0.6, stiffness: 26, span: 30, len: 36, belly: 3.2, floatVol: 700 },
  // Lockheed CL-1201 (1969 study): 341 m span, 171 m long, 5,375 t, Mach 0.8, four cruise engines and 182 lift engines
  cl: { name: 'Lockheed CL-1201', kind: 'cl', mass: 5375000, lb: 11850000, com: [0, 12.5, -10], stall: 92, top: 272, push: 2.4, ceiling: 12200, pitch: 0.13, roll: 0.2, bank: 0.55, turn: 1.7, vtol: true, go: 104,
    hold: true, boxes: [[0, 14, 0, 9.5, 9.5, 84], [30, 17, 5, 22, 3, 26], [-30, 17, 5, 22, 3, 26], [85, 19, -45, 40, 2, 20], [-85, 19, -45, 40, 2, 20]],
    wheels: [[1.25, 1.2, 64.2], [-1.25, 1.2, 64.2], [16, 1.2, -22], [-16, 1.2, -22]], radii: [1.2, 1.2, 1.2, 1.2], rest: 1.2, stiffness: 30, span: 170, len: 85, belly: 4.6, floatVol: 24000 },
  shuttle: { name: 'Space Shuttle', kind: 'shuttle', mass: 100000, lb: 220000, com: [0, 4.4, -2.6], stall: 78, top: 330, push: 9, ceiling: Infinity, pitch: 0.5, roll: 1.1, bank: 1.05, turn: 2.0,
    boxes: [[0, 5.6, 0.6, 2.5, 2.6, 17.6], [6.2, 3.3, -7, 4.6, 0.35, 5], [-6.2, 3.3, -7, 4.6, 0.35, 5], [0, 12.4, -14.6, 0.3, 3.4, 2.4]],
    wheels: [[0.25, 0.44, 14.99], [-0.25, 0.44, 14.99], [3.49, 0.592, -4.73], [-3.49, 0.592, -4.73]], radii: [0.43, 0.43, 0.575, 0.575], rest: 0.5, stiffness: 30, span: 12, len: 18, belly: 2.9, floatVol: 420 },
};
// F-16: 15 m long, 26,500 lb, 29,000 lb of thrust with the afterburner. It rolls and pulls far harder than anything else here
FLY.f16 = { name: 'F-16 Fighting Falcon', kind: 'f16', jet: true, mass: 12000, lb: 26500, com: [0, 1.7, -1.0], stall: 56, top: 270, push: 3.7, ceiling: 15240, pitch: 1.3, roll: 3.6, bank: 1.36, turn: 80,
  boxes: [[0, 1.95, 0.4, 0.72, 0.6, 5.4], [2.85, 2.17, -1.6, 1.85, 0.09, 1.35], [-2.85, 2.17, -1.6, 1.85, 0.09, 1.35], [0, 3.75, -5.4, 0.07, 1.1, 0.95], [2.05, 2.03, -5.7, 0.85, 0.05, 0.85], [-2.05, 2.03, -5.7, 0.85, 0.05, 0.85], [0, 1.3, 0.2, 0.62, 0.38, 2.5], [0, 2.0, 6.5, 0.2, 0.2, 0.9], [0, 2.0, -6.3, 0.5, 0.5, 0.9]], names: [null, 'wing_L', 'wing_R', 'fin', 'stab_L', 'stab_R', null, null, 'nozzle'],
  wheels: [[0.06, 0.235, 2.05], [-0.06, 0.235, 2.05], [1.13, 0.335, -1.55], [-1.13, 0.335, -1.55]], radii: [0.235, 0.235, 0.335, 0.335], rest: 0.3, mount: 0.8, stiffness: 40, stiffs: [12.5, 12.5, 69, 69], span: 4.8, len: 7.5, belly: 0.9, tall: 2.6, floatVol: 24, fh: 1.8, arms: { n: 6, range: 12000, cone: 0.62, lock: 1.1, order: [0, 1, 2, 3, 4, 5] } };
// AH-64: 17,650 lb, 48 ft rotor, about 180 mph flat out. Heavy and steady: let go of everything and it hangs there
FLY.apache = { name: 'AH-64 Apache', kind: 'apache', heli: true, mass: 8000, lb: 17650, com: [0, 1.75, 0.15], stall: 20, top: 80, push: 3, ceiling: 6400, climb: 11, sink: 9, yaw: 1.15, pitch: 0.4, roll: 0.4, bank: 0.4, turn: 1,
  boxes: [[0, 1.55, 1.9, 0.6, 0.62, 3.1], [0, 2.5, -0.1, 1.25, 0.45, 1.8], [0, 1.9, -5.6, 0.26, 0.34, 3.2], [0, 2.95, -8.7, 0.1, 1.2, 0.6], [1.75, 1.7, 0.35, 0.9, 0.08, 0.5], [-1.75, 1.7, 0.35, 0.9, 0.08, 0.5], [1.85, 1.2, 0.25, 0.65, 0.28, 0.7], [-1.85, 1.2, 0.25, 0.65, 0.28, 0.7], [0, 2.4, 2.2, 0.42, 0.5, 1.4]], names: [null, null, null, 'fin', 'wing_L', 'wing_R', 'wing_L', 'wing_R', null],
  wheels: [[1.02, 0.36, 1.42], [-1.02, 0.36, 1.42], [0.08, 0.19, -8.9], [-0.08, 0.19, -8.9]], radii: [0.36, 0.36, 0.19, 0.19], rest: 0.3, mount: 0.8, stiffness: 40, stiffs: [71, 71, 10.2, 10.2], span: 5, len: 9, belly: 0.9, tall: 3, floatVol: 15, fh: 1.8, disc: [0, 3.72, 0.3, 7.1], arms: { n: 16, range: 8000, cone: 0.9, lock: 1.3, order: [0, 8, 1, 9, 4, 12, 5, 13, 2, 10, 3, 11, 6, 14, 7, 15] } };
export const SMALL = (k) => k === 'f16' || k === 'apache';
/* ---------- the cargo 777 is hollow: floor, walls, roof, a tail you can drive under, and a ramp ---------- */
export const HOLD = { floor: 4.15, roof: 6.9, half: 2.42, back: -17, front: 24, len: 13.75, toe: 4.4, shut: Math.atan2(6.93 - 4.15, 13.55), rw: 2.28, tw: 2.12, thick: 0.13, tail: 13.75, near: 34 };
export const HOLD2 = { floor: 6.4, roof: 15.3, half: 6.7, back: -56, front: -0.4, len: 23.4, toe: 3.5, shut: 0.363, rw: 6.2, tw: 6.0, thick: 0.25, tail: 23.4, near: 95 };
// the cargo version of the CL-1201: one hall from the ramp to the cockpit wall, with a second deck over the lift engines at the front
export const HOLD3 = { ...HOLD2, roof: 22.4, half: 7.4, front: 65.5, deck: 13, deckAt: 38.2 };
FLY.plane.H = HOLD; FLY.cl.H = HOLD2; FLY.clc = { ...FLY.cl, name: 'Lockheed CL-1201 Cargo', H: HOLD3 };
const WING2 = [[8, 37, -38.5, 16.4, 4.6], [45, -4, -50.5, 17.4, 2.6], [105, -46, -70, 19.9, 1.3], [170, -76, -80.6, 23, 0.2]];
function buildHold2(sim, world, R) {
  const C = R.ColliderDesc, B = sim.body, put = (d, bed, shell) => { const c = world.createCollider(d.setDensity(0).setFriction(bed ? 0.85 : 0.35).setRestitution(0.02).setCollisionGroups(0x0041ffff), B); if (bed) BEDS.add(c.handle); if (shell) sim.shell.add(c.handle); return c; }, K = (sim.cols = {}), own = (n, ...c) => (K[n] = (K[n] || []).concat(c)), box = (x, y, z, a, b, c, bed, shell) => put(C.cuboid(a, b, c).setTranslation(x, y, z), bed, shell), hull = (p, bed, shell) => put(C.convexHull(new Float32Array(p.flat())), bed, shell), soft = (x, y, z, a, b, c, r) => put(C.roundCuboid(a - r, b - r, c - r, r).setTranslation(x, y, z), false, true), H = sim.spec.H, hall = H === HOLD3;
  sim.shell = new Set(); if (hall) {
    box(0, 5.6, -9, 8, 0.8, 47.2, true); box(0, 5.6, 52, 8, 0.9, 14, false, true); box(0, 9.76, 52.1, 8.3, 3.24, 13.9, true); hull([14, 38.2].flatMap((z) => [0.2, 7.4].flatMap((x) => [[x, z < 20 ? 6.4 : 13, z], [x, 5.9, z]])), true); hull([[0.2, 6.4, 14], [0.2, 7.2, 14], [0.2, 13, 38.2], [0.2, 13.8, 38.2]].flatMap(([x, y, z]) => [[x, y, z], [x + 0.16, y, z]]), false);
    for (const s of [1, -1]) { box(s * 8.45, 14, 5, 1.05, 8.6, 61, false, true); box(s * 6.98, 10.85, -56.1, 0.45, 4.45, 0.12, false, true); } box(0, 23.4, 5, 8, 1, 61, true, true).setCollisionGroups(0x0041ffbf); box(0, 18.9, -56.1, 7.4, 3.5, 0.12, false, true); box(0, 17.7, 66.2, 7.4, 4.7, 0.3, false, true);
    box(-3.6, 13.25, 38.3, 3.8, 0.4, 0.12); box(0, 14.3, 63.2, 1.6, 1.3, 2.7); box(-6, 9, 34.6, 1.25, 2.6, 3.05); box(-3.3, 7.7, 34.6, 1.25, 1.3, 3.05); box(-6.4, 13.9, 62.5, 0.5, 0.9, 2.1); soft(0, 14, 75.2, 6.6, 7.4, 8.4, 2.5); soft(0, 13.6, 82, 3.2, 3.2, 5, 1.5);
  } else { box(0, 5.6, -28, 8, 0.8, 28, true); box(0, 19.8, 0, 9.3, 4.45, 56, true, true).setCollisionGroups(0x0041ffbf);      // the BELAZ clears the roof by a hand's width as it tips over the top of the ramp, so it never catches here
   box(0, 10, 28.4, 9.3, 5.4, 28, false, true); soft(0, 14, 68, 7.4, 8, 14, 3); soft(0, 13.6, 81, 3.2, 3.2, 6, 1.5); box(-5, H.floor + 2.6, -7.2, 1.25, 2.6, 3.05); box(3.2, H.floor + 4.5, -5.9, 2, 4.5, 4.9); }
  for (const s of [1, -1]) {
    const k = s > 0 ? 'L' : 'R'; box(s * 8.15, 11, -28, 1.4, 4.7, 28, false, true); hull([[6.6, 6.4, -56], [9.4, 6.4, -56], [6.6, 15.4, -56], [9.4, 15.4, -56], [6.6, 15.4, -76], [7.2, 15.4, -76]].map(([x, y, z]) => [s * x, y, z]), false, true);
    for (let i = 0; i < 3; i++) own(i === 2 ? 'tip_' + k : 'wing_' + k, hull([WING2[i], WING2[i + 1]].flatMap(([x, a, b, y, t]) => [[s * x, y + t, a - (a - b) * 0.3], [s * x, y - t * 0.7, a - (a - b) * 0.3], [s * x, y, a], [s * x, y + 0.05, b]]), true, true));
    for (const [n, x] of s > 0 ? [[0, 30], [1, 15.6]] : [[2, -15.6], [3, -30]]) own('eng_' + n, soft(x, 24.4, -51, 4.4, 4.4, 10.5, 2)); own('bank_' + k, box(s * 12.8, 10.4, 56, 3.7, 1.9, 17.2, false, true));
  }
  hull([[9.2, 15.5, -56], [9.2, 24, -56], [2.4, 18, -82], [2.4, 21.6, -82], [6.4, 15.5, -75]].flatMap(([x, y, z]) => [[x, y, z], [-x, y, z]]), true, true).setCollisionGroups(0x0041ffbf); own('fin', hull([[1.3, 22, -50], [1.3, 22, -79], [0.3, 46, -76], [0.3, 46, -84]].flatMap(([x, y, z]) => [[x, y, z], [-x, y, z]]), false, true));
  const D = (a, b, c) => C.cuboid(a, b, c).setCollisionGroups(RAMP); sim.ramp = { open: false, pos: 0, a: H.shut, toe: Math.PI, lift: 0, c: put(D(H.rw, H.thick, H.len / 2), true), t: put(D(H.tw, 0.05, H.toe / 2), true) }; for (const c of [sim.ramp.c, sim.ramp.t]) c.setCollisionGroups(RAMP); sim.poseRamp();
}
function buildHold(sim, world, R) {
  const C = R.ColliderDesc, B = sim.body, put = (d, bed, shell) => { const c = world.createCollider(d.setDensity(0).setFriction(bed ? 0.85 : 0.35).setRestitution(0.02), B); if (bed) BEDS.add(c.handle); if (shell) sim.shell.add(c.handle); c.setCollisionGroups(0x0041ffff); return c; };
  const K = (sim.cols = {}), own = (n, ...c) => (K[n] = (K[n] || []).concat(c)), box = (x, y, z, a, b, c, bed, shell) => put(C.cuboid(a, b, c).setTranslation(x, y, z), bed, shell), hull = (p, bed, shell) => put(C.convexHull(new Float32Array(p.flat())), bed, shell), soft = (x, y, z, a, b, c, r) => put(C.roundCuboid(a - r, b - r, c - r, r).setTranslation(x, y, z), false, true);
  sim.shell = new Set(); const H = HOLD;
  box(0, 3.75, 3.5, 2.75, 0.4, 20.5, true); box(0, 3.0, 3, 1.9, 0.35, 13);
  for (const s of [1, -1]) {
    box(s * 2.76, 5.55, 3.5, 0.34, 1.4, 20.5, false, true);
    const sd = s > 0 ? 'L' : 'R'; own('tail', hull([[2.32, 3.9, -17], [2.95, 3.9, -17], [2.32, 6.95, -17], [2.95, 6.95, -17], [2.32, 6.95, -30.6], [2.6, 6.95, -30.6]].map(([x, y, z]) => [s * x, y, z]), false, true));
    for (const [nm, w] of [['wing_', [[2.9, 4.3, 11.4, -4, 0.7], [9.7, 5, 7.3, -3.4, 0.45]]], ['wing_', [[9.7, 5, 7.3, -3.4, 0.45], [19.6, 6.1, 0.9, -5.7, 0.28]]], ['tip_', [[19.8, 6.1, 0.8, -5.7, 0.28], [30.2, 7.4, -6.6, -8.6, 0.1]]], ['stab_', [[0.8, 7.8, -27.8, -34.4, 0.25], [10.6, 8.6, -34.6, -36.9, 0.1]]]]) own(nm + sd, hull(w.flatMap(([x, y, a, b, t]) => [[s * x, y + t, a - (a - b) * 0.25], [s * x, y - t, a - (a - b) * 0.25], [s * x, y, a], [s * x, y + 0.05, b]]), true, true));
    own('engine_' + sd, soft(s * 9.7, 2.9, 8.4, 1.8, 1.8, 3.8, 0.9));
  }
  hull([-17, 24].flatMap((z) => [[2.42, 6.9], [3.0, 7.0], [2.35, 8.0], [1.45, 8.72], [0.8, 9.02]].flatMap(([x, y]) => [[x, y, z], [-x, y, z]])), true, true);
  own('tail', hull([[2.6, 6.92, -17.2], [1.2, 8.95, -17.2], [2.35, 6.92, -30.6], [1.0, 8.6, -30.6]].flatMap(([x, y, z]) => [[x, y, z], [-x, y, z]]), true, true), soft(0, 7.65, -33.4, 1.3, 0.75, 3, 0.4)); own('fin', box(0, 13.2, -31.8, 0.28, 4.6, 3.4, false, true)); soft(0, 5.75, 29.3, 2.55, 2.6, 5.3, 1.2); soft(0, 5.4, 35.2, 1.2, 1.1, 1.4, 0.6);
  const D = (a, b, c) => C.cuboid(a, b, c).setCollisionGroups(RAMP);
  sim.ramp = { open: false, pos: 0, a: H.shut, toe: Math.PI, lift: 0, c: put(D(2.28, 0.13, H.len / 2), true), t: put(D(2.12, 0.05, H.toe / 2), true) }; sim.poseRamp();
}
const quatOf = (f, u) => {                  // the turn that points +Z along f and +Y along u
  const X = { x: u.y * f.z - u.z * f.y, y: u.z * f.x - u.x * f.z, z: u.x * f.y - u.y * f.x }, l = Math.hypot(X.x, X.y, X.z) || 1; X.x /= l; X.y /= l; X.z /= l;
  const Y = { x: f.y * X.z - f.z * X.y, y: f.z * X.x - f.x * X.z, z: f.x * X.y - f.y * X.x };
  const a = X.x, b = Y.x, c = f.x, d = X.y, e = Y.y, g = f.y, h = X.z, i = Y.z, k = f.z, t = a + e + k; let q;
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); q = { w: 0.25 / s, x: (i - g) * s, y: (c - h) * s, z: (d - b) * s }; }
  else if (a > e && a > k) { const s = 2 * Math.sqrt(1 + a - e - k); q = { w: (i - g) / s, x: 0.25 * s, y: (b + d) / s, z: (c + h) / s }; }
  else if (e > k) { const s = 2 * Math.sqrt(1 + e - a - k); q = { w: (c - h) / s, x: (b + d) / s, y: 0.25 * s, z: (g + i) / s }; }
  else { const s = 2 * Math.sqrt(1 + k - a - e); q = { w: (d - b) / s, x: (c + h) / s, y: (g + i) / s, z: 0.25 * s }; }
  return q;
};
const qmul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
function curve(pts, t) {                    // smooth line through [time, value] points that never overshoots
  if (t <= pts[0][0]) return pts[0][1]; const n = pts.length; if (t >= pts[n - 1][0]) return pts[n - 1][1];
  let i = 0; while (pts[i + 1][0] < t) i++;
  const sl = (k) => (pts[k + 1][1] - pts[k][1]) / (pts[k + 1][0] - pts[k][0]), m = (k) => { if (k === 0) return sl(0); if (k === n - 1) return sl(n - 2); const a = sl(k - 1), b = sl(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
  const h = pts[i + 1][0] - pts[i][0], u = (t - pts[i][0]) / h, u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * pts[i][1] + (u3 - 2 * u2 + u) * h * m(i) + (3 * u2 - 2 * u3) * pts[i + 1][1] + (u3 - u2) * h * m(i + 1);
}
// The real ride takes about 8 and a half minutes. This one keeps the same order of events in 64 seconds.
export const LAUNCH = {
  srb: 30, tank: 50, end: 64,
  alt: [[0, 0], [6, 120], [12, 1500], [20, 12000], [30, 45700], [40, 82000], [50, 113000], [64, 320000]],
  nose: [[0, 90], [7, 90], [12, 78], [20, 62], [30, 44], [40, 24], [50, 9], [64, 4]],
  mph: [[0, 0], [6, 100], [12, 760], [20, 1800], [30, 3500], [40, 9000], [50, 17500], [64, 17500]],
  east: [[0, 0], [7, 0], [12, 90], [20, 3500], [30, 40000], [40, 150000], [50, 420000], [64, 1500000]],
};
export class Flyer {
  constructor(world, R, kind, pos, heading = 0, type = kind) {
    const S = (this.spec = FLY[type]); this.kind = kind; this.world = world; this.R = R;
    const body = (this.body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setCanSleep(false).setGravityScale(0).setLinearDamping(0).setAngularDamping(0.4).setCcdEnabled(true)));
    body.userData = { sim: this };
    this.cols = {}; if (S.kind === 'cl') buildHold2(this, world, R); else if (S.hold) buildHold(this, world, R); else S.boxes.forEach(([x, y, z, a, b, c], bi) => { const q = world.createCollider((Math.min(a, b, c) > 1 ? R.ColliderDesc.roundCuboid(a - 0.9, b - 0.9, c - 0.9, 0.9) : R.ColliderDesc.cuboid(a, b, c)).setTranslation(x, y, z).setDensity(0).setFriction(0.4).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.08).setCollisionGroups(0x0041ffff), body); const nm = (S.names || [null, 'wing_L', 'wing_R', 'fin'])[bi]; if (nm) (this.cols[nm] = this.cols[nm] || []).push(q); });
    if (S.disc) this.cols.rotor = [world.createCollider(R.ColliderDesc.cylinder(0.07, S.disc[3]).setTranslation(S.disc[0], S.disc[1], S.disc[2]).setDensity(0).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0.1).setCollisionGroups(0x0041ffff), body)]; this.fix();
    const m = S.mass / 12, L = S.len * 2, W = S.span * 1.2, H = S.tall || 7;
    body.setAdditionalMassProperties(S.mass, { x: S.com[0], y: S.com[1], z: S.com[2] }, { x: m * (H * H + L * L), y: m * (W * W + L * L), z: m * (W * W + H * H) }, { x: 0, y: 0, z: 0, w: 1 }, true);
    const vc = (this.vc = world.createVehicleController(body)); vc.indexUpAxis = 1; vc.setIndexForwardAxis = 2;
    S.wheels.forEach(([x, y, z], i) => {
      vc.addWheel({ x, y: y + S.rest * (S.mount || 0.6), z }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, S.rest, S.radii[i]);
      vc.setWheelSuspensionStiffness(i, S.stiffs ? S.stiffs[i] : S.stiffness); vc.setWheelSuspensionCompression(i, 5); vc.setWheelSuspensionRelaxation(i, 6); vc.setWheelMaxSuspensionTravel(i, S.rest);
      vc.setWheelFrictionSlip(i, 1.1); vc.setWheelSideFrictionStiffness(i, 0.8); vc.setWheelMaxSuspensionForce(i, S.mass * G * 3);
    });
    this.wheelHits = (c) => { const b = c.parent(); return !b || b.isFixed(); }; this.cargoKg = 0;
    this.input = { mx: 0, my: 0, roll: 0, up: 0, thr: 0, brake: false, boost: false, back: false, vt: 0 };
    this.throttle = 0; this.n1 = 0; this.engine = false; this.gearDown = true; this.gearPos = 1; this.v = 0; this.steer = 0; this.boost = 0; this.space = false; this.alt = pos.y; this.heat = 0;
    this.wrecked = false; this.onGround = true; this.launch = null; this.events = []; this.stall = false; this.vy = 0; this.g = 1; this.tied = null; this.t = 0; this.soak = 0; this.pre = null; this.damage = 0; this.hover = !!S.vtol; this.lift = 0; this.bankPos = 0; this.fwd = 0; this.level = null; this.rpm = 0; this.tp = this.tr = this.yv = 0; this.hh = this.spot = null; this.load = 1; this.agl = 0; this.airT = 0;
    if (S.heli) this.wheelHits = (c) => c.parent()?.handle !== body.handle;      // it may land on anything: a roof, a truck, another aircraft
    this.setYaw(heading);
  }
  // the ramp hangs from the back edge of the floor. a: how far it points up (shut) or down (open). The toe folds out flat at the end
  poseRamp() {
    const r = this.ramp, H = this.spec.H, half = (q) => ({ x: Math.sin(q / 2), y: 0, z: 0, w: Math.cos(q / 2) }), at = (a, y, z) => ({ y: y * Math.cos(a) - z * Math.sin(a), z: y * Math.sin(a) + z * Math.cos(a) });
    const m = at(r.a, -H.thick, -H.len / 2), e = at(r.a, 0, -H.len), t = at(r.a + r.toe, -0.05, -H.toe / 2);
    r.c.setTranslationWrtParent({ x: 0, y: H.floor + m.y, z: H.back + m.z }); r.c.setRotationWrtParent(half(r.a));
    r.t.setTranslationWrtParent({ x: 0, y: H.floor + e.y + t.y, z: H.back + e.z + t.z }); r.t.setRotationWrtParent(half(r.a + r.toe)); r.t.setEnabled(r.toe < 0.6);
  }
  // what is missing after a crash: 0 is fine, 1 is gone
  fix() { this.broken = { wingL: 0, wingR: 0, engL: 0, engR: 0, stab: 0, fin: 0, tail: 0, ssme: 0, rotor: 0, trotor: 0 }; const S = this.spec, vc = this.vc; if (vc) for (let i = 0; i < 4; i++) { vc.setWheelRadius(i, S.radii[i]); vc.setWheelSuspensionRestLength(i, S.rest); vc.setWheelMaxSuspensionTravel(i, S.rest); vc.setWheelSuspensionStiffness(i, S.stiffs ? S.stiffs[i] : S.stiffness); } this.noGear = false; }
  loseGear(i) { const vc = this.vc; vc.setWheelRadius(i, 0.02); vc.setWheelSuspensionRestLength(i, 0.02); vc.setWheelMaxSuspensionTravel(i, 0.02); vc.setWheelSuspensionStiffness(i, 0); }
  toggleRamp() { if (!this.ramp || this.wrecked) return false; this.ramp.open = !this.ramp.open; return true; }
  stepRamp(dt) {
    const r = this.ramp, H = this.spec.H; if (!r) return; const was = r.pos; r.pos = clamp(r.pos + (r.open ? 1 : -1) * dt / 6.5, 0, 1); if (r.pos === 0 && was === 0) return;
    // how far down is the ground? aim the tip of the toe right at it; in the air it just hangs a little below level
    let down = H === HOLD ? 0.14 : 0.2; if (this.onGround && !this.wrecked) { const q = this.rot, p = this.pos, h = rot(q, { x: 0, y: H.floor, z: H.back }), L = H.len + H.toe, d = rot(q, { x: 0, y: -Math.sin(r.down ?? 0.23), z: -Math.cos(r.down ?? 0.23) }), g = surfaceY(p.x + h.x + d.x * L, p.z + h.z + d.z * L) + 0.03, f = Math.asin(clamp(this.forward().y, -1, 1)); down = clamp(Math.asin(clamp((p.y + h.y - g) / L, -0.5, 0.6)) - f, -0.1, 0.42); }
    r.down = (r.down ?? down) + (down - (r.down ?? down)) * Math.min(1, dt * 3);
    const e = ss(0, 0.78, r.pos), t = ss(0.45, 1, r.pos); r.a = H.shut + (-r.down - H.shut) * e; r.toe = Math.PI * 0.985 * (1 - t); this.poseRamp();
    if (r.pos === 1 && was < 1) this.events.push({ type: 'ramp', open: true }); if (r.pos === 0) this.events.push({ type: 'ramp', open: false });
  }
  setYaw(h) { this.body.setRotation({ x: 0, y: Math.sin(h / 2), z: 0, w: Math.cos(h / 2) }, true); }
  get vel() { return this.space || this.launch ? { x: 0, y: 0, z: 0 } : this.over || this.body.linvel(); }
  get pos() { return this.body.translation(); }
  get rot() { return this.body.rotation(); }
  forward() { return rot(this.rot, { x: 0, y: 0, z: 1 }); }
  up() { return rot(this.rot, { x: 0, y: 1, z: 0 }); }
  heading() { const f = this.forward(); return Math.atan2(f.x, f.z); }
  speed() { return this.v; }
  height() { return this.space ? this.alt : this.pos.y; }                       // above the flat world's zero
  mph() {                                                                       // what the speedo says: near space it blends into orbital speed
    if (this.trip) return 17300 + 7500 * Math.sin(Math.PI * Math.min(1, this.trip.t / this.trip.T));
    if (this.launch && this.launch.t > 0) return curve(LAUNCH.mph, this.launch.t);
    return Math.abs(this.v) * 2.237 * (this.space ? 3 + 23 * ss(EDGE, 125000, this.alt) : 1);
  }
  place(p, h = 0, v = 0) { this.body.setTranslation(p, true); this.setYaw(h); this.body.setLinvel({ x: Math.sin(h) * v, y: 0, z: Math.cos(h) * v }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.v = v; this.steer = 0; this.over = null; this.wrecked = false; this.damage = 0; this.body.setAngularDamping(0.4); this.space = false; this.launch = null; this.trip = null; this.heat = 0; this.pre = null; this.level = null; this.fwd = 0; this.tp = this.tr = this.yv = 0; this.hh = this.spot = null; this.airT = 0; if (this.spec.vtol) { this.hover = false; this.lift = this.bankPos = 0; } }
  toggleGear() { if (this.spec.heli || this.launch || this.trip || (this.onGround && this.gearDown)) return false; this.gearDown = !this.gearDown; return true; }
  // stand it on the launch pad, nose up, with the top of the shuttle facing east
  toPad() {
    this.trip = null; this.boost = 0; this.onGround = true; this.launch = { t: -1e9, srb: false, tank: false, x0: PAD.x, z0: PAD.z }; this.over = null; this.damage = 0; this.gearDown = false; this.gearPos = 0; this.throttle = 0; this.n1 = 0; this.space = false; this.wrecked = false; this.engine = false; this.soak = 0;
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.stepLaunch(0);
  }
  ignite() { if (this.launch && this.launch.t < -100) { this.launch.t = -10; this.engine = true; return true; } return false; }
  stepLaunch(dt) {
    const L = this.launch, t0 = L.t; if (L.t > -100) L.t += dt; const t = Math.max(0, L.t);
    if (t0 < -6 && L.t >= -6) this.events.push({ type: 'ignite' }); if (t0 < 0 && L.t >= 0) this.events.push({ type: 'liftoff' });
    if (L.t > -100 && L.t < 0.01) { const s = Math.ceil(-L.t); if (s !== L.said) { L.said = s; if (s > 0) this.events.push({ type: 'count', n: s }); } }
    if (!L.srb && t >= LAUNCH.srb) { L.srb = true; this.events.push({ type: 'srb' }); } if (!L.tank && t >= LAUNCH.tank) { L.tank = true; this.events.push({ type: 'tank' }); }
    this.n1 = L.t > -6 ? Math.min(1, this.n1 + dt * 0.5) : 0; this.throttle = this.n1; this.engine = L.t > -6; this.vy = L.t > 0 ? (curve(LAUNCH.alt, t + 0.1) - curve(LAUNCH.alt, t)) * 10 : 0;
    const h = curve(LAUNCH.alt, t), a = curve(LAUNCH.nose, t) * D, e = curve(LAUNCH.east, t), de = e - (L.e || 0); L.e = e;
    // east is local -X. The shuttle flies upside down under its tank, then rolls the right way up once the tank is gone.
    const f = { x: -Math.cos(a), y: Math.sin(a), z: 0 }, u = { x: -Math.sin(a), y: -Math.cos(a), z: 0 }, r = Math.PI * ss(LAUNCH.tank + 1.5, LAUNCH.end - 2, t);
    const cr = Math.cos(r), sr = Math.sin(r); this.body.setRotation(quatOf(f, { x: u.x * cr, y: u.y * cr, z: sr }), true);
    if (t > 0) this.onGround = false; this.v = t > 0 ? 300 : 0; this.alt = h + 26; this.g = L.t > 0 ? 1 + 2 * ss(2, 25, t) : 1;
    if (!this.space) {
      const wx = L.x0 - e; this.body.setTranslation({ x: wx - ORIGIN.x, y: this.alt, z: L.z0 - ORIGIN.z }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      if (this.alt > EDGE) this.enterSpace();
    } else { moveFrame(-de, 0); }
    if (t >= LAUNCH.end) { this.launch = null; this.v = 300; this.throttle = 0.5; this.events.push({ type: 'orbit' }); }
  }
  // fly to the Moon, or home again: three days squeezed into a few seconds
  startTrip() { if (!this.space || this.launch || this.trip || this.wrecked) return false; this.trip = { t: 0, T: 13, a0: clamp(this.alt, 60000, 4.2e7), from: this.alt, end: PLACE.moon ? 1200000 : 700000, flip: false }; this.gearDown = false; this.engine = true; return true; }
  turnTo(f, k) {      // swing the nose towards f by the shortest way
    const c = this.forward(), d = clamp(c.x * f.x + c.y * f.y + c.z * f.z, -1, 1), g = Math.acos(d); if (g < 1e-4) return; let x = c.y * f.z - c.z * f.y, y = c.z * f.x - c.x * f.z, z = c.x * f.y - c.y * f.x, l = Math.hypot(x, y, z);
    if (l < 1e-4) { const u = this.up(); x = u.y * c.z - u.z * c.y; y = u.z * c.x - u.x * c.z; z = u.x * c.y - u.y * c.x; l = Math.hypot(x, y, z); }
    const h = g * k / 2, s = Math.sin(h) / l, q = qmul({ x: x * s, y: y * s, z: z * s, w: Math.cos(h) }, this.rot), n = Math.hypot(q.x, q.y, q.z, q.w); this.body.setRotation({ x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n }, true);
  }
  stepTrip(dt) {
    const L = this.trip; L.t += dt; const p = clamp(L.t / L.T, 0, 1), e = p * p * (3 - 2 * p), go = Math.log(L.a0 / (GAP - L.a0)), to = Math.log((GAP - L.end) / L.end), a = GAP / (1 + Math.exp(-(go + (to - go) * e)));
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true); this.gearPos = clamp(this.gearPos - dt / 2.6, 0, 1); this.heat = 0;
    if (!L.flip) {      // slide round until the other world is straight up
      const s = PLACE.moon ? -1 : 1, dot = (q) => s * (q[0] * MOON_DIR[0] + q[1] * MOON_DIR[1] + q[2] * MOON_DIR[2]), x = dot(frame.w), y = dot(frame.u), z = dot(frame.n), h = Math.hypot(x, z), g = Math.atan2(h, y) * (a > GAP / 2 ? 1 : 1 - Math.exp(-dt * 2.2 * Math.min(1, L.t)));
      if (h > 1e-9) { const R = PLACE.moon ? 1737400 : R_EARTH; moveFrame(x / h * g * R, z / h * g * R); }
      if (a > GAP / 2) {      // halfway: from here "down" is the world you are going to. Turn everything over together, so nothing seems to move
        L.flip = true; PLACE.moon = !PLACE.moon; frame.u = frame.u.map((v) => -v); frame.n = frame.n.map((v) => -v); this.body.setRotation(qmul({ x: 1, y: 0, z: 0, w: 0 }, this.rot), true); this.events.push({ type: 'flip' });
      }
    }
    const old = this.alt; this.alt = L.flip ? GAP - a : a + (L.from - L.a0) * (1 - p); this.vy = (this.alt - old) / dt;
    if (p > 0.74 && !L.level) { const u = this.up(), h = Math.hypot(u.x, u.z) || 1; L.level = { x: u.x / h * 0.866, y: -0.5, z: u.z / h * 0.866 }; }
    this.turnTo(L.level || { x: 0, y: L.flip ? -1 : 1, z: 0 }, 1 - Math.exp(-dt * (L.level ? 2.2 : 1.7) * Math.min(1, L.t)));
    const burn = p < 0.4 || p > 0.8 ? 1 : 0; this.n1 += clamp((burn ? 1 : 0.25) - this.n1, -dt, dt); this.throttle = burn ? 1 : 0.2; this.boost += clamp((p < 0.4 ? 1 : 0) - this.boost, -dt, dt); this.v = 300;
    if (p >= 1) { this.trip = null; this.throttle = 0.12; this.boost = 0; this.events.push({ type: 'arrive' }); }
  }
  enterSpace() {
    const p = this.pos, g = toLatLon(p.x + ORIGIN.x, p.z + ORIGIN.z); setFrame(g.lat, g.lon); this.alt = p.y; this.space = true; this.onGround = false; this.v = Math.max(100, this.v / 3);
    this.body.setTranslation({ x: p.x, y: 6000, z: p.z }, true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.events.push({ type: 'space' });
  }
  leaveSpace() {
    const g = frameLatLon(), a = frameHeading(), q = qmul({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }, this.rot);
    this.body.setRotation(q, true); this.space = false; this.v *= 3; this.events.push({ type: 'air', lat: g.lat, lon: g.lon, turn: a });
    const f = this.forward(), p = this.pos; this.body.setTranslation({ x: p.x, y: EDGE - 5, z: p.z }, true); this.over = { x: f.x * this.v, y: f.y * this.v, z: f.z * this.v };
  }
  step(dt, time = 0) {
    this.t += dt; this.pre = null; if (this.frozen) return; this.stepRamp(dt);
    const S = this.spec, I = this.input, b = this.body;
    if (this.launch) return this.stepLaunch(dt);
    if (this.trip) return this.stepTrip(dt);
    if (S.heli) return this.stepHeli(dt);
    if (this.wrecked) this.level = null; if (this.hover && !this.wrecked) return this.stepHover(dt); if (this.level && !this.onGround && !this.space) return this.stepLevel(dt);
    if (this.wait) { if (Math.abs(I.up) < 0.1) this.wait = false; I.up = 0; if (I.stick) I.my = 0; }      // still pushing forward from the hover? That is not nose down until you let go
    if (S.vtol) {      // VTOL is off, but if it is too slow for the wings the lift engines slide out and carry it, so it cannot just drop
      if (I.vt > 0 && !this.wrecked) { this.toHover(); return this.stepHover(dt); }
      const down = this.gearPos > 0.9 && Math.abs(this.v) < 8 && this.throttle < 0.1 && this.pos.y - Math.max(PLACE.moon ? -1e4 : WATER, surfaceY(this.pos.x, this.pos.z)) < 3.5; this.help = this.engine && !this.wrecked && !this.onGround && !down && this.v < S.stall * (this.help ? 1.3 : 1.2); this.bankPos = clamp(this.bankPos + (this.help ? dt / 5 : this.lift > 0.05 ? 0 : -dt / 5), 0, 1); this.lift = clamp(this.lift + (this.help && this.bankPos > 0.85 ? dt * 0.35 : this.help ? 0 : -dt * 0.25), 0, 1);
    }
    const moon = PLACE.moon, GR = moon ? 1.62 : G, stall = S.stall * (moon ? 0.42 : 1);
    if (I.thr && !this.wrecked) { this.throttle = clamp(this.throttle + I.thr * dt * (S.jet ? 0.8 : 0.45), 0, 1); if (I.thr > 0) this.engine = true; } if (S.jet && I.boost && !this.wrecked) this.engine = true; if ((S.vtol || S.jet) && I.boost && this.engine && !this.wrecked && (this.throttle > 0.05 || S.jet)) this.throttle = clamp(this.throttle + dt * (S.jet ? 1.1 : 0.45), 0, 1);      // the afterburner wants full power
    this.gearPos = clamp(this.gearPos + (this.gearDown ? 1 : -1) * dt / 2.6, 0, 1);
    const want = this.engine && !this.wrecked ? 0.2 + 0.8 * this.throttle : 0; this.n1 += clamp(want - this.n1, -dt * (S.jet ? 0.9 : 0.45), dt * (S.jet ? 0.85 : 0.4));
    this.boost += clamp((I.boost && this.engine && !this.wrecked && this.throttle > 0.05 ? 1 : 0) - this.boost, -dt * 1.6, dt * 1.6);
    const f = this.forward(), u = this.up(), h = this.height(), lv = this.over || b.linvel(), p = this.pos; this.over = null;
    const air = this.space ? 0 : S.kind !== 'shuttle' ? Math.exp(-Math.max(0, h - 9000) / 9000) * (1 - ss(S.ceiling, S.ceiling + 1500, h)) : 1;
    // engines against drag: full throttle settles at top speed, and the afterburner at 2.5 times that
    const thr = Math.max(0, (this.n1 - 0.2) / 0.8), burn = 1 + 5.25 * this.boost;
    let V = this.space ? this.v : Math.hypot(lv.x, lv.y, lv.z);
    const top = S.top * (S.kind === 'shuttle' && !this.space ? 1 + 2.2 * ss(5000, 26000, h) : 1);
    const drag = S.push * (V / top) ** 2 * (1 + 0.9 * this.gearPos + (this.ramp ? this.ramp.pos * 0.5 : 0) + (I.brake && !this.onGround ? 2.2 : 0)) * (this.space ? 0.6 + 0.4 : 1) + (moon && !this.space && !this.onGround && I.brake && V > 25 ? 1.6 : 0) + (S.jet && !this.space && !this.onGround && V > 30 ? 0.9 * this.gearPos + (I.brake ? 4 : 0) : 0);
    const contact = !this.space && this.gearPos > 0.9 ? [0, 1, 2, 3].map((i) => this.vc.wheelIsInContact(i)) : [], wheels = contact.some(Boolean), mains = contact[2] || contact[3];
    const pitch = Math.asin(clamp(f.y, -1, 1));
    if (this.space) {
      V = Math.max(0, V + (S.push * thr * burn - drag) * dt); this.v = V;
      const up = this.alt - EDGE, sv = 3 + Math.min(up, 14000) / 900 + Math.max(0, up - 14000) / 2600, sh = Math.min(5000, 1 + (this.alt - EDGE) / 750) * (moon ? 0.4 : 1), a0 = this.alt;
      this.alt = Math.min(4.2e7, this.alt + f.y * V * sv * dt); moveFrame(f.x * V * sh * dt, f.z * V * sh * dt); this.vy = (this.alt - a0) / dt; this.g = 0;
      this.heat += ((!moon && f.y < -0.05 && this.alt < 130000 ? ss(130000, 90000, this.alt) * ss(30000, 50000, this.alt) : 0) - this.heat) * dt * 1.5;
      if (this.alt < EDGE) return this.leaveSpace();
    } else {
      this.heat *= 1 - dt;
      if (h > EDGE) return this.enterSpace();
      let lift = clamp((V / stall) ** 2, 0, 1); if (S.kind !== 'shuttle') lift *= Math.max(air, 0.25); lift = Math.max(lift, this.lift || 0);
      if (wheels) lift *= clamp(0.35 + pitch / 0.12 * 0.65, 0, 1);
      const X = this.broken; if (S.jet && !wheels) lift *= 1 - 0.36 * this.gearPos * (1 - ss(0.1, 0.4, this.throttle));      // wheels out and power off: it settles towards the runway by itself
      lift *= Math.max(0, 1 - (X.wingL + X.wingR) * 0.5); if (this.wrecked) lift = 0; const belly = !wheels && h + S.belly * u.y - Math.max(PLACE.moon ? -1e4 : WATER, surfaceY(p.x, p.z)) < 1.4; if (belly) lift *= clamp(0.25 + pitch / 0.12 * 0.75, 0, 1); this.belly = belly;
      // up here a plane would float on for miles after the first touch, so the spoilers come up by themselves and hold it down
      if (moon) { if (wheels && (this.throttle < 0.15 || I.brake)) this.spoil = 4; else this.spoil = this.throttle > 0.3 && !I.brake ? 0 : Math.max(0, (this.spoil || 0) - dt); if (this.spoil > 0) lift *= 0.15; } else this.spoil = 0;
      const vh = V > 1 ? { x: lv.x / V, y: lv.y / V, z: lv.z / V } : f, dot = vh.x * f.x + vh.y * f.y + vh.z * f.z;
      const T = S.push * thr * burn * air * S.mass / (S.mass + (this.cargoKg || 0)) * (1 - 0.45 * ss(0.45, 1, this.damage)) * (this.wrecked ? 0.5 : 1) * Math.max(0, S.kind !== 'shuttle' ? 1 - (X.engL + X.engR) / 2 : 1 - X.ssme / 3), gy = -GR * (S.kind === 'shuttle' ? 1 - 0.6 * ss(15000, EDGE, h) : 1);
      // gravity pulls; the wing cancels the part of it across the path, so climbing costs speed and diving gives it back
      let ax = f.x * T - vh.x * drag, ay = f.y * T - vh.y * drag + gy, az = f.z * T - vh.z * drag; const gp = gy * vh.y;
      ay -= (gy - gp * vh.y) * lift; ax += gp * vh.x * lift; az += gp * vh.z * lift;
      // the wing and tail swing the path round to where the nose points
      const k = (this.wrecked ? 0.1 : S.jet ? 3.6 : 1.7) * lift * (wheels && !mains ? 0.3 : 1);
      if (dot > 0.1) { ax += (f.x * dot - vh.x) * V * k; ay += (f.y * dot - vh.y) * V * k * (wheels ? clamp(pitch / 0.08, 0, 1) : 1); az += (f.z * dot - vh.z) * V * k; }
      const float = S.vtol && !wheels && !this.wrecked ? (this.lift || 0) * (1 - clamp((V / stall) ** 2, 0, 1)) : 0; if (float > 0.01) { ay += (clamp(f.y * V, -12, 12) - lv.y) * 1.2 * float; ax -= (lv.x - f.x * dot * V) * 0.6 * float; az -= (lv.z - f.z * dot * V) * 0.6 * float; }      // standing on the lift engines: no sinking, no sliding
      const nv = { x: lv.x + ax * dt, y: lv.y + ay * dt, z: lv.z + az * dt }, ns = Math.hypot(nv.x, nv.y, nv.z), cap = ns > 390 ? 390 / ns : 1;
      if (cap < 1) this.over = nv;      // the physics library stops at 400 m/s, so the rest is added by hand in after()
      b.setLinvel({ x: nv.x * cap, y: nv.y * cap, z: nv.z * cap }, true);
      this.v = dot < 0 ? -V : V; this.vy = lv.y; this.g = V > 20 ? lift : 1; this.stall = !wheels && !this.wrecked && !(this.lift > 0.6) && V < stall * 0.88 && h - groundY(p.x, p.z) > 30;
    }
    // steering: the mouse sets how far to lean, leaning turns you, and mouse up or down moves the nose
    if (!this.wrecked) {
      const w = b.angvel(), auth = this.space ? 1 : (this.belly ? 0.25 : 1) * Math.max(clamp((V / (stall * 0.75)) ** 2, 0, 1), S.vtol && !this.onGround ? (this.lift || 0) * 0.45 : 0), hl = Math.hypot(f.x, f.z) || 1, R = { x: -f.z / hl, y: 0, z: f.x / hl };      // R: level, to the right of the nose
      const X = this.broken, fly = clamp(V / stall, 0, 1.3), right = rot(this.rot, { x: -1, y: 0, z: 0 }), bank = Math.atan2(-right.y, u.y);      // how far the right wing is down
      let tx, ty, tz, kk = 4;
      const py = clamp(I.my + I.up, -1, 1);
      let pr = py * S.pitch * auth * Math.max(0.05, 1 - 0.55 * X.stab - 0.4 * X.tail) - (X.tail ? 0.3 : 0) * fly; if ((pitch > 1.35 && pr > 0) || (pitch < -1.35 && pr < 0)) pr = 0;
      if (S.vtol && this.lift > 0.5 && this.throttle > 0.4 && pitch < 0.01 && pr < 0) pr = -pitch * 0.6;      // speeding up on the lift engines: a mouse left low on the screen must not dive it into the ground
      if (!wheels && S.jet) this.steerJet(dt, { V, stall, auth, f, u, right, bank, pitch, hl, py, w, fly });
      else if (!wheels) {
        // a slow plane cannot hang on its nose: ease it down before it stalls
        const most = this.space ? 1.4 : 0.16 + 1.25 * ss(stall * 0.95, stall * 1.9, V); if (pitch > most && !(this.lift > 0.6 && pitch < 0.2)) pr = Math.min(pr, -(pitch - most) * 1.2);
        const rr = (I.roll ? I.roll * S.roll * 1.6 : clamp((I.mx * S.bank - bank) * 1.9, -S.roll, S.roll)) * (1 - 0.6 * Math.max(X.wingL, X.wingR)) - (X.wingL - X.wingR) * 2.4 * fly;      // the side with no wing drops
        const cu = clamp(V, 40, 400), yaw = -Math.sin(clamp(bank, -1.5, 1.5)) * G * S.turn / cu * (this.space ? 1.4 : 1) + (X.engL - X.engR) * this.n1 * 0.13 + X.fin * 0.24 * Math.sin(this.t * 1.5) * fly;
        if (this.stall) pr -= 0.22 * (1 - (V / stall) ** 2);
        tx = R.x * pr + f.x * rr * auth; ty = yaw * auth + f.y * rr * auth; tz = R.z * pr + f.z * rr * auth; kk = 4.5 * auth;
        const q = 1 - Math.exp(-kk * dt); b.setAngvel({ x: w.x + (tx - w.x) * q, y: w.y + (ty - w.y) * q, z: w.z + (tz - w.z) * q }, true);
      } else if (V > stall * 0.88) {      // rolling fast: mouse up lifts the nose off the runway
        const lim = pitch > 0.15 ? Math.min(0, pr) : pr, q = 1 - Math.exp(-3 * dt), now = w.x * R.x + w.z * R.z;
        if (py > 0.08 || pitch > 0.02) { const d = ((py > 0.08 ? lim : -0.06) - now) * q; b.setAngvel({ x: w.x + R.x * d, y: w.y, z: w.z + R.z * d }, true); }
      }
    }
    // landing gear on the ground
    if (!this.space && this.gearPos > 0.9) {
      const vc = this.vc, st = clamp(I.mx + (I.roll || 0), -1, 1) * 0.9 / (1 + (V / 11) ** 2);
      this.steer += clamp(-st - this.steer, -dt * 0.8, dt * 0.8); vc.setWheelSteering(0, this.steer); vc.setWheelSteering(1, this.steer);
      const stop = I.brake || (!this.engine && V < 3) || (S.vtol && this.throttle < 0.03), back = I.back && V < 4 && !this.wrecked;
      for (let i = 0; i < 4; i++) { vc.setWheelBrake(i, back ? 0 : (stop ? S.mass * (S.jet ? 0.042 : 0.0125) : S.mass * 0.0002) * (i > 1 ? 1 : 0.15)); vc.setWheelEngineForce(i, back && this.v > -3 ? -S.mass * 0.35 : 0); }
      vc.updateVehicle(dt, undefined, undefined, this.wheelHits);
    }
    const now = !this.space && this.gearPos > 0.9 && [0, 1, 2, 3].some((i) => this.vc.wheelIsInContact(i));
    if (now && !this.onGround) this.events.push({ type: 'touch', vy: lv.y, v: V }); this.onGround = now;
    const q = b.linvel(); this.pre = { x: q.x, y: q.y, z: q.z };
  }
  /* ---------- a fighter: it rolls right round, loops, and pulls as many g as the speed allows ---------- */
  steerJet(dt, o) {
    const { V, stall, auth, f, right, bank, pitch, hl, py, w, fly } = o, S = this.spec, I = this.input, X = this.broken, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const v = Math.max(V, 30), most = Math.min(S.pitch, 12 * G / v, 0.2 + 1.1 * (V / stall) ** 2 * G / v) * Math.max(0.1, 1 - 0.5 * X.stab - 0.3 * X.tail);
    let q = py * most * (py < 0 ? 0.6 : 1); const flat = ss(0.12, 0.45, hl), slow = 0.16 + 1.25 * ss(stall * 0.95, stall * 1.9, V); if (V < stall * 1.9 && pitch > slow && !this.space) q = Math.min(q, -(pitch - slow) * 1.2); if (this.stall) q -= 0.3 * (1 - (V / stall) ** 2);
    // the keys roll it round and round. The mouse leans it over to a set angle and it turns that way by itself
    const off = Math.abs(wrap(clamp(I.mx, -1, 1) * S.bank - bank)), over = Math.abs(py) > 0.25 && off > 1.5 ? 1 : 0; this.loop = clamp((this.loop || 0) + (over ? dt * 8 : -dt * 1.6), 0, 1);      // going over the top of a loop: do not roll upright half way round
    const rr = (I.roll ? I.roll * S.roll * 1.1 : clamp(wrap(clamp(I.mx, -1, 1) * S.bank - bank) * 3.4, -S.roll, S.roll) * flat * (1 - this.loop)) * (1 - 0.7 * Math.max(X.wingL, X.wingR)) - (X.wingL - X.wingR) * 3.2 * fly;
    const turn = -Math.sin(bank) * Math.min(1.0, S.turn / v) * flat * (I.roll ? 0.25 : 1) * (1 - this.loop) + X.fin * 0.3 * Math.sin(this.t * 1.9) * fly, e = 1 - Math.exp(-9 * auth * dt);
    const tx = right.x * q + f.x * rr, ty = right.y * q + f.y * rr + turn, tz = right.z * q + f.z * rr; this.body.setAngvel({ x: w.x + (tx * auth - w.x) * e, y: w.y + (ty * auth - w.y) * e, z: w.z + (tz * auth - w.z) * e }, true);
    const pull = (q + Math.abs(turn * Math.sin(bank))) * V / G * 0.75 + Math.cos(bank) * Math.cos(pitch); this.load += (pull - this.load) * Math.min(1, dt * 6); this.load = clamp(this.load, -4, 9.4);      // g on the pilot, for the display
  }
  /* ---------- a helicopter: the rotor holds it up, leaning it makes it go, and with your hands off it stops and hangs there ---------- */
  clearance() {      // how far the wheels are above whatever is underneath, roofs included
    const p = this.pos, w = PLACE.moon ? -1e4 : WATER, g = p.y - Math.max(w, surfaceY(p.x, p.z)), r = this.world.castRay(new this.R.Ray({ x: p.x, y: p.y + 0.8, z: p.z }, { x: 0, y: -1, z: 0 }), 80, true, undefined, undefined, undefined, this.body); return r ? Math.min(g, r.timeOfImpact - 0.8) : g;
  }
  stepHeli(dt) {
    const S = this.spec, I = this.input, b = this.body, X = this.broken, p = this.pos, lv = b.linvel(), w = b.angvel(), GR = PLACE.moon ? 1.62 : G, ok = !this.wrecked && !X.rotor, auto = !!this.level; this.over = null; if (I.thr > 0 && !this.wrecked) this.engine = true;
    this.rpm = clamp(this.rpm + clamp((this.engine && ok ? 1 : 0) - this.rpm, -dt * (ok ? (this.airT > 0.5 && this.rpm < 0.4 ? 0 : 0.09) : 0.3), dt * 0.22), 0, 1); this.n1 = this.rpm; this.boost += clamp((I.boost && this.rpm > 0.8 ? 0.35 : 0) - this.boost, -dt, dt);
    const contact = [0, 1, 2, 3].some((i) => this.vc.wheelIsInContact(i)), live = ok && this.rpm > 0.86, thr = auto ? 0 : I.thr, sit = contact && !(thr > 0 && live), agl = (this.agl = this.clearance());
    // up and down
    let vT; if (thr > 0) { vT = S.climb * (1 - ss(S.ceiling - 400, S.ceiling, p.y)); this.hh = null; } else if (thr < 0) { vT = -clamp(agl * 0.55, 0.8, S.sink); this.hh = null; } else { if (this.hh === null) this.hh = p.y + clamp(lv.y * 0.95, -8, 11); vT = clamp((this.hh - p.y) * 1.3, -4, 4); } if (sit) this.hh = null;
    const most = GR * 1.75 * this.rpm * this.rpm * clamp(1 - 0.3 * (X.engL + X.engR), 0, 1); let up = sit ? 0 : ok ? clamp(GR + clamp((vT - lv.y) * 2.4, -6, 5), 0, live ? most : most * 0.45) : 0; { const glide = -clamp(agl * 0.5, 4.6, 8); if (ok && !live && !contact && this.rpm > 0.2 && lv.y < glide) up = Math.max(up, GR + (glide - lv.y) * 1.8); }      // the engine is off but the falling air keeps the rotor turning: it comes down hard, not like a stone
    this.throttle += (clamp(sit ? 0 : up / (GR * 1.75), 0, 1) - this.throttle) * Math.min(1, dt * 5);
    // lean: forwards and sideways. No keys: lean back against the drift until it stops, then stay over that spot
    const h = this.heading(), f = { x: Math.sin(h), z: Math.cos(h) }, l = { x: Math.cos(h), z: -Math.sin(h) }, vf = lv.x * f.x + lv.z * f.z, vl = lv.x * l.x + lv.z * l.z, go = auto || sit ? 0 : -clamp(I.up, -1, 1), side = auto || sit ? 0 : clamp(I.roll, -1, 1), fast = ss(16, 40, vf), sp = Math.hypot(vf, vl), tilt = I.boost ? 0.5 : 0.31;
    if (go || side || sit || sp > 1.5) this.spot = null; else if (!this.spot) this.spot = { x: p.x + ORIGIN.x + lv.x * 0.6, z: p.z + ORIGIN.z + lv.z * 0.6 };
    let wf = 0, wl = 0; if (this.spot) { const ex = this.spot.x - ORIGIN.x - p.x, ez = this.spot.z - ORIGIN.z - p.z; wf = clamp((ex * f.x + ez * f.z) * 0.7, -1.5, 1.5); wl = clamp((ex * l.x + ez * l.z) * 0.7, -1.5, 1.5); }
    const yT = X.trotor ? 3.4 * this.rpm : auto || sit ? 0 : -clamp(I.mx, -1, 1) * S.yaw / (1 + Math.max(0, vf - 15) / 45) - side * fast * 0.42; this.yv += clamp(yT - this.yv, -1.9 * dt, 1.9 * dt);
    let pT = go ? go * tilt : clamp((wf - vf) * 0.14, -0.36, 0.36), rT = side * 0.3 * (1 - fast) + clamp(-this.yv * vf / G, -0.62, 0.62) * (vf > 6 ? 1 : 0) + (side && fast < 0.5 ? 0 : clamp((vl - wl) * 0.13, -0.3, 0.3)); if (sit || !ok) pT = rT = 0;
    this.tp += clamp((pT - this.tp) * 3.4, -0.7, 0.7) * dt; this.tr += clamp((rT - this.tr) * 3.6, -0.75, 0.75) * dt;
    if (sit) {      // on the ground: just stand there
      const k = Math.exp(-dt * 2); b.setLinvel({ x: lv.x * k, y: lv.y - GR * dt, z: lv.z * k }, true); b.setAngvel({ x: w.x * 0.97, y: w.y * 0.9, z: w.z * 0.97 }, true);
    } else {
      const force = ok ? up / GR : 0, af = GR * Math.tan(this.tp) * Math.min(1.2, force) - vf * (0.01 + 6.6e-4 * Math.abs(vf)), al = -GR * Math.tan(this.tr) * Math.min(1.2, force) - vl * (0.03 + 2.6e-3 * Math.abs(vl)); let vy = lv.y + (up - GR) * dt; if (!ok) vy = Math.max(vy, -75);
      b.setLinvel({ x: lv.x + (f.x * af + l.x * al) * dt, y: vy, z: lv.z + (f.z * af + l.z * al) * dt }, true);
      if (ok) { b.setAngvel({ x: w.x * 0.8, y: this.yv, z: w.z * 0.8 }, true); this.flatten(dt, 5.5, -this.tp + 0.0035 * Math.sin(this.t * 1.1), this.tr + 0.004 * Math.sin(this.t * 0.83)); }
    }
    const vc = this.vc; for (let i = 0; i < 4; i++) { vc.setWheelBrake(i, S.mass * 0.03); vc.setWheelEngineForce(i, 0); } vc.updateVehicle(dt, undefined, undefined, this.wheelHits);
    const now = [0, 1, 2, 3].some((i) => vc.wheelIsInContact(i)); if (now && !this.onGround && this.airT > 0.8) this.events.push({ type: 'touch', vy: lv.y, v: 20 }); if (!now && this.onGround && vT > 0 && this.airT === 0) this.events.push({ type: 'up' }); this.airT = now ? 0 : this.airT + dt; this.onGround = now;
    if (sit && thr < 0 && this.engine) { this.offT = (this.offT || 0) + dt; if (this.offT > 1.4) { this.offT = 0; this.engine = false; this.events.push({ type: 'off' }); } } else this.offT = 0;
    this.v = Math.abs(vf) > Math.abs(vl) ? vf : Math.abs(vl); this.vy = lv.y; this.g = 1; this.stall = false; this.belly = !now && agl < 1.2 && Math.hypot(lv.x, lv.y, lv.z) < 3 && !(ok && live && this.airT < 2 && thr > 0); this.gearPos = 1; this.gearDown = true; this.pre = { ...b.linvel() };
  }
  /* ---------- level: hold still (or keep flying straight) so you can leave the cockpit ---------- */
  setLevel(on) {
    if (!on) { this.level = null; return true; } if (this.spec.heli) { if (this.wrecked || this.onGround || this.broken.rotor || this.broken.trotor) return false; this.level = { h: this.pos.y, v: 0, t: 0 }; this.hh = null; return true; } if (this.wrecked || this.space || this.launch || this.trip || (this.broken.wingL + this.broken.wingR) > 0.9) return false; const S0 = this.spec;
    const p = this.pos, g = Math.max(PLACE.moon ? -1e4 : WATER, surfaceY(p.x, p.z)); this.level = { h: Math.max(p.y + clamp(this.vy * 1.6, -60, 60), g + (this.onGround ? 0 : this.hover ? 6 : 160)), ground: this.onGround, t: 0, v: this.hover && Math.abs(this.v) < 3 ? 0 : Math.max(this.v, this.hover ? -14 : S0.stall * (S0.vtol ? 0.4 : 1.1)) }; this.engine = this.engine || !this.onGround; return true;
  }
  get steady() { const u = this.up(); return this.onGround ? Math.abs(this.v) < 0.5 : !!this.level && u.y > 0.985 && Math.abs(this.vy) < 1.2; }
  flatten(dt, k, pitch = 0, roll = 0) {      // ease the body towards level at the same heading
    const h = this.heading(), f = { x: Math.sin(h) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(h) * Math.cos(pitch) }, s = { x: Math.cos(h), z: -Math.sin(h) }, u = { x: -Math.sin(h) * Math.sin(pitch) - s.x * Math.sin(roll), y: Math.cos(pitch), z: -Math.cos(h) * Math.sin(pitch) - s.z * Math.sin(roll) }, a = quatOf(f, u), b = this.rot, e = 1 - Math.exp(-dt * k), sg = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, q = { x: b.x + (a.x * sg - b.x) * e, y: b.y + (a.y * sg - b.y) * e, z: b.z + (a.z * sg - b.z) * e, w: b.w + (a.w * sg - b.w) * e }, n = Math.hypot(q.x, q.y, q.z, q.w) || 1; this.body.setRotation({ x: q.x / n, y: q.y / n, z: q.z / n, w: q.w / n }, true);
  }
  stepLevel(dt) {      // an autopilot: same height, same heading, same speed
    const L = this.level, S = this.spec, b = this.body, lv = this.over || b.linvel(), p = this.pos; this.over = null; L.t += dt; const V = Math.hypot(lv.x, lv.z), v = V + clamp(L.v - V, -8 * dt, 8 * dt), g = Math.max(PLACE.moon ? -1e4 : WATER, surfaceY(p.x, p.z)); L.h = Math.max(L.h, g + 160); const h = this.heading(), dir = V > 5 ? Math.atan2(lv.x, lv.z) : h, d = Math.atan2(Math.sin(h - dir), Math.cos(h - dir)), a = dir + d * Math.min(1, dt * 1.5), vy = lv.y + clamp(clamp((L.h - p.y) * 0.3, -14, 14) - lv.y, -7 * dt, 7 * dt);
    this.setVel(Math.sin(a) * v, vy, Math.cos(a) * v); b.setAngvel({ x: 0, y: 0, z: 0 }, true); this.flatten(dt, 1.1, S.vtol ? 0 : 0.03); if (S.vtol) { const help = v < S.stall * 1.2; this.help = help; this.bankPos = clamp(this.bankPos + (help ? dt / 5 : this.lift > 0.05 ? 0 : -dt / 5), 0, 1); this.lift = clamp(this.lift + (help ? (this.bankPos > 0.85 ? dt * 0.35 : 0) : -dt * 0.25), 0, 1); } this.throttle += clamp(Math.min(1, (v / S.top) ** 2) - this.throttle, -dt * 0.3, dt * 0.3); this.n1 += clamp(0.2 + 0.8 * this.throttle - this.n1, -dt * 0.4, dt * 0.4); this.boost += clamp((v > S.top * 1.04 ? 1 : 0) - this.boost, -dt, dt); this.gearPos = clamp(this.gearPos + (this.gearDown ? 1 : -1) * dt / 2.6, 0, 1); this.v = v; this.vy = vy; this.g = 1; this.stall = false; this.onGround = false; this.belly = false; this.pre = { ...b.linvel() };
  }
  // the physics library stops at 400 m/s, so anything faster is added by hand in after()
  setVel(x, y, z) { const n = Math.hypot(x, y, z), c = n > 390 ? 390 / n : 1; if (c < 1) this.over = { x, y, z }; this.body.setLinvel({ x: x * c, y: y * c, z: z * c }, true); }
  /* ---------- VTOL: standing on 182 lift engines ---------- */
  stepHover(dt) {
    const S = this.spec, I = this.input, b = this.body, lv = this.over || b.linvel(), p = this.pos, X = this.broken, L = this.level; this.over = null; const running = this.engine && !this.wrecked; if ((I.thr > 0 || I.vt > 0) && !this.wrecked) this.engine = true; if (I.thr && !L && !this.wrecked) this.throttle = clamp(this.throttle + I.thr * dt * 0.45, 0, 1);
    this.bankPos = clamp(this.bankPos + (running ? 1 : -1) * dt / 5, 0, 1); this.lift += clamp((running && this.bankPos > 0.85 ? 1 : 0) - this.lift, -dt * 0.35, dt * 0.3); if (I.boost && !L && running && this.fwd > -1 && !this.onGround) this.throttle = clamp(this.throttle + dt * 0.45, 0, 1); this.gearPos = clamp(this.gearPos + (this.gearDown ? 1 : -1) * dt / 3, 0, 1);
    const contact = this.gearPos > 0.9 && [0, 1, 2, 3].some((i) => this.vc.wheelIsInContact(i)), g = PLACE.moon ? 1.62 : G, ok = clamp(1 - 0.42 * (X.wingL + X.wingR), 0, 1), wing = G * 1.15 * ok * clamp(((this.v / S.stall) ** 2 - 0.5) * 2, 0, 1), most = Math.max(1.24 * G * this.lift * ok, wing), ground = Math.max(PLACE.moon ? -1e4 : WATER, surfaceY(p.x, p.z)), low = p.y - ground, auto = !!L && !L.ground;
    if (I.vt < 0 && low < 110 && Math.abs(this.v) < 60 && !this.gearDown && !auto) { this.gearDown = true; this.events.push({ type: 'gear' }); }      // coming down to land: wheels out by themselves
    // up and down: hold V or F. Let go and it holds that height
    let vyT = auto ? clamp((L.h - p.y) * 0.25, -8, 8) : I.vt * (I.vt < 0 ? clamp(low * 0.3, 1.1, 15) : 15); const sit = contact && !(I.vt > 0) && !auto; const push = sit ? 0 : clamp(g + (vyT - lv.y) * 1.3, 0, most); let vy = lv.y + (push - g) * dt; if (vy < -60) vy = -60;
    // forward and sideways, turning on the spot
    const h = this.heading(), f = { x: Math.sin(h), z: Math.cos(h) }, s = { x: Math.cos(h), z: -Math.sin(h) }, vf = lv.x * f.x + lv.z * f.z, vs = lv.x * s.x + lv.z * s.z, go = auto || contact ? 0 : -clamp(I.up, -1, 1), fast = this.lift > 0.7;
    // the four cruise engines push it along, even with VTOL on. No throttle: it brakes itself to a stop
    this.boost += clamp((auto ? L.v > S.top * 1.04 : I.boost && running && this.throttle > 0.05) ? 1 - this.boost : -this.boost, -dt * 1.6, dt * 1.6);
    if (auto) this.fwd += clamp(L.v - this.fwd, -8 * dt, 8 * dt);
    else if (contact) this.fwd = 0;
    else { const thrust = S.push * Math.max(0, (this.n1 - 0.2) / 0.8) * (1 + 5.25 * this.boost) * Math.max(0, 1 - (X.engL + X.engR) / 2), wind = S.push * (this.fwd / S.top) ** 2 * Math.sign(this.fwd) * (1 + 0.9 * this.gearPos), hold = this.lift < 0.95 && this.fwd > S.stall * 0.98 && this.fwd < S.stall * 1.3; if (!hold || thrust > wind) this.fwd += (thrust - wind) * dt; if (go) { if (this.fwd < 45 || go < 0) this.fwd = Math.max(-14, this.fwd + go * 4.2 * dt); } else if ((this.throttle < 0.03 || I.brake) && !hold) this.fwd -= clamp(this.fwd, -(I.brake ? 7 : 2.6) * dt, (I.brake ? 7 : 2.6) * dt); }
    const side = auto || contact ? 0 : -I.roll * 9, cut = contact ? 0 : 1, nf = vf + clamp(this.fwd - vf, -18 * dt, 18 * dt) * cut, ns = vs + clamp(side - vs, -4 * dt, 4 * dt) * cut, damp = contact ? Math.exp(-dt * 1.5) : 1;
    this.setVel((f.x * nf + s.x * ns) * damp, vy, (f.z * nf + s.z * ns) * damp); const w = b.angvel(), yaw = contact || auto || !fast ? 0 : -I.mx * 0.17 / (1 + Math.abs(nf) / 160); this.yawV = (this.yawV || 0) + clamp(yaw - (this.yawV || 0), -0.12 * dt, 0.12 * dt); if (!contact) { b.setAngvel({ x: 0, y: this.yawV, z: 0 }, true); this.flatten(dt, 1.2, clamp((vf - nf) / Math.max(dt, 1e-3) * -0.004 * -1, -0.05, 0.05) + (go > 0 ? -0.02 : 0), clamp(-this.yawV * 0.35 + ns * 0.004, -0.08, 0.08)); } else b.setAngvel({ x: w.x * 0.98, y: w.y * 0.9, z: w.z * 0.98 }, true);
    if (auto) this.throttle += clamp(Math.min(1, (L.v / S.top) ** 2) - this.throttle, -dt * 0.3, dt * 0.3); this.n1 += clamp((running ? 0.2 + 0.8 * this.throttle : 0) - this.n1, -dt * 0.45, dt * 0.4); this.v = nf; this.vy = vy; this.g = 1; this.stall = false; this.belly = false;
    if (auto && L.v === 0 && Math.abs(nf) < 0.05 && Math.abs(L.h - p.y) < 0.03 && Math.abs(vy) < 0.05) { b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
    if (this.gearPos > 0.9) { const vc = this.vc; for (let i = 0; i < 4; i++) { vc.setWheelBrake(i, S.mass * 0.02); vc.setWheelEngineForce(i, 0); } vc.updateVehicle(dt, undefined, undefined, this.wheelHits); }
    const now = this.gearPos > 0.9 && [0, 1, 2, 3].some((i) => this.vc.wheelIsInContact(i)); if (now && !this.onGround) this.events.push({ type: 'touch', vy: lv.y, v: 20 }); if (!now && this.onGround && vy > 0.2) this.events.push({ type: 'lifted' }); this.onGround = now; this.pre = { ...b.linvel() };
    this.sat = (now || (this.gearPos > 0.9 && low < 2.5 && Math.abs(vy) < 0.8)) && !(I.vt > 0) && !auto ? (this.sat || 0) + dt : Math.max(0, (this.sat || 0) - dt); if (this.sat > 2.5 && this.lift > 0.9) { this.hover = false; this.events.push({ type: 'landed' }); }      // down and still: shut the lift engines
  }
  vtolOff() { if (!this.hover || this.wrecked) return false; this.hover = false; this.level = null; this.wait = true; this.events.push({ type: 'cruise', ground: this.onGround }); return true; }
  toHover() { if (!this.spec.vtol || this.wrecked) return false; if (this.hover) return false; this.hover = true; this.sat = 0; this.level = null; this.engine = true; this.fwd = this.v; this.events.push({ type: 'hover' }); return true; }
  // after the world has moved: did we hit something hard?
  after() {
    if (this.space || this.launch || this.frozen) { this.over = null; return; }
    if (!this.pre) return;
    const v = this.body.linvel(), p = this.pre, d = Math.hypot(v.x - p.x, v.y - p.y, v.z - p.z); this.pre = null;
    if (this.over) { if (d > 4) this.over = null; else { const o = this.over, k = 1 - 390 / Math.hypot(o.x, o.y, o.z), q = this.pos, dt = 1 / 60; this.body.setTranslation({ x: q.x + o.x * k * dt, y: q.y + o.y * k * dt, z: q.z + o.z * k * dt }, true); } }
    // a scrape is only a scrape. Bigger knocks add up, and only a really hard hit (or too many) finishes the plane
    const x = d - (this.onGround ? 7 : 3.5); if (x > 0) this.hurt(x / 14, d, Math.hypot(p.x, p.y, p.z), p.y); else if (d > 1.2) this.events.push({ type: 'scrape', hit: d });
    if (this.wrecked) { const u = this.body.linvel(), w = this.body.angvel(), most = Math.max(1, -p.y * 0.3), g = Math.hypot(w.x, w.y, w.z); if (d > 3 && u.y > most) this.body.setLinvel({ x: u.x, y: most, z: u.z }, true); if (g > 1.6) this.body.setAngvel({ x: w.x / g * 1.6, y: w.y / g * 1.6, z: w.z / g * 1.6 }, true); }
  }
  hurt(k, hit = 0, V = this.v, vy = 0) { if (this.wrecked) return; this.damage += k; if (this.damage >= 1) this.crash(hit, V); else this.events.push({ type: 'knock', hit, k, vy }); }
  // the engines die and wind down, but nothing stops the plane except the ground it slides over
  crash(hit, V, water) { this.wrecked = true; this.damage = 1; this.over = null; this.body.setAngularDamping(0.7); this.throttle = 0; this.engine = false; this.boost = 0; this.events.push({ type: water ? 'ditch' : 'crash', hit, v: V }); }
  remove() { this.world.removeVehicleController(this.vc); this.world.removeRigidBody(this.body); }
}

/* ---------- floating and sinking ---------- */
// points: where it is held up. vol: cubic metres of water it can push aside. h: how tall each point's share is
export function floatSpec(kind, S) {
  if (FLY[kind]) { const a = S.span * 0.55, l = S.len * 0.72; return { mass: S.mass, vol: S.floatVol, h: S.fh || 5, leak: 0, pts: [[0, S.belly, l], [0, S.belly + 0.6, -l], [a, S.belly + 0.9, -4], [-a, S.belly + 0.9, -4], [0, S.belly, 0]], drag: 0.9 }; }
  if (PROPS[kind]) {
    const P = PROPS[kind], s = P.size, vol = P.fill || P.shape === 'wedge' ? s[0] * s[1] * s[2] * (P.fill || 0.5) : P.shape === 'box' ? s[0] * s[1] * s[2] : P.shape === 'ball' ? 4.19 * P.r ** 3 : P.shape === 'cone' ? 1.05 * P.r ** 2 * P.h : 3.14 * P.r ** 2 * P.h;
    if (P.shape === 'ball') return { mass: P.mass, vol, h: 2 * P.r, pts: [[0, -P.r, 0]], drag: 1.2 };
    const x = (s ? s[0] / 2 : P.r) * 0.8, y = (s ? s[1] : P.h) / 2, z = (s ? s[2] / 2 : P.r) * 0.8; return { mass: P.mass, vol, h: 2 * y, pts: [[x, -y, z], [-x, -y, z], [x, -y, -z], [-x, -y, -z]], drag: 1.2 };
  }
  const L = Math.max(...S.boxes.map((b) => Math.abs(b[2]) + b[5])) * 0.8, W = Math.max(...S.boxes.map((b) => b[3])) * 0.85;      // cars float for a little while, then fill up
  return { mass: S.mass, vol: S.mass / 1000 * 1.7, h: 1.1, leak: 16, pts: [[W, 0.3, L], [-W, 0.3, L], [W, 0.3, -L], [-W, 0.3, -L]], drag: 1.0 };
}
export function floatStep(body, F, st, t, dt) {
  const p = body.translation(); if (p.y > WATER + 14) { st.wet = 0; return null; }
  const q = body.rotation(), lv = body.linvel(), av = body.angvel(), c = body.worldCom(), n = F.pts.length; let wet = 0, hitY = 0;
  st.full = st.full || 0; const fill = F.leak ? 1 - 0.62 * clamp(st.full / F.leak, 0, 1) : 1;
  for (const a of F.pts) {
    const r = rot(q, { x: a[0], y: a[1], z: a[2] }), x = p.x + r.x, y = p.y + r.y, z = p.z + r.z, top = waterY(x, z, t); if (y >= top || groundY(x, z) > WATER - 0.05) continue;
    const k = clamp((top - y) / F.h, 0, 1), rx = x - c.x, ry = y - c.y, rz = z - c.z; wet += k / n;
    const v = { x: lv.x + av.y * rz - av.z * ry, y: lv.y + av.z * rx - av.x * rz, z: lv.z + av.x * ry - av.y * rx }, sp = Math.hypot(v.x, v.y, v.z); hitY = Math.min(hitY, v.y);
    const up = 1000 * G * F.vol * fill / n * k, m = F.mass / n, d = Math.min(0.5 / dt, F.drag * (0.7 + 0.16 * sp)) * k * m, dy = Math.min(0.5 / dt, 2.2 + 0.2 * sp) * k * m;
    body.applyImpulseAtPoint({ x: -v.x * d * dt, y: (up - v.y * dy) * dt, z: -v.z * d * dt }, { x, y, z }, true);
  }
  if (wet > 0) st.full += dt;
  const sp = Math.hypot(lv.x, lv.y, lv.z), was = st.wet || 0; st.wet = wet; let ev = null;
  if (wet > 0 && was === 0 && (st.dry === undefined || st.dry > 0.35) && sp > 0.8) ev = { type: 'splash', x: p.x, z: p.z, mass: F.mass, v: sp, vy: hitY, vx: lv.x, vz: lv.z };
  else if (wet > 0.05 && sp > 5) ev = { type: 'spray', x: p.x, z: p.z, mass: F.mass, v: sp, vx: lv.x, vz: lv.z };
  st.dry = wet > 0 ? 0 : (st.dry || 0) + dt;
  return ev;
}
export { surfaceY };
