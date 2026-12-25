// damage.js - what a crash does. Nothing in here is an animation: every hit is measured (where, which way, how hard), the metal around it is
// really bent, and parts that take more than they can stand come off and become objects of their own.
import * as THREE from 'three';
import { vnoise } from './sim.js';
const V3 = THREE.Vector3, _a = new V3(), _b = new V3(), _c = new V3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), UP = new V3(0, 1, 0);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ---------- how each vehicle is put together ---------- */
// parts: [name, kind, kilograms, how hard a knock it stands (metres per second), extra]
// kinds: bolt (snaps off), hang (one end drops first), hood / trunk / door (pops open first), lamp, wheel, big (aircraft pieces)
// soft: metres of bend per m/s. most: deepest crush front-back, sideways, top. L: how finely the metal bends. keep: the driver's space, which bends least
const CFG = {
  muscle: { soft: 0.034, most: [0.72, 0.34, 0.26], r: 0.5, L: 0.14, engine: [0, 0.6, 1.5], glass: 1, keep: [0.36, 0.95, -0.1, 0.75], parts: [
    ['frontBumper002', 'hang', 14, 5.5], ['rearBumper001', 'hang', 14, 5.5], ['hood', 'hood', 22, 9], ['trunk', 'trunk', 16, 9], ['door_L', 'door', 30, 10, 0], ['door_R', 'door', 30, 10, 1], ['side_view_mirror_Left', 'bolt', 1.2, 3], ['side_view_mirror_Right', 'bolt', 1.2, 3], ['frontGrillTrim', 'bolt', 3, 5], ['skirt001', 'bolt', 6, 13], ['exhaust', 'hang', 9, 17],
    ['heafLights_Left', 'lamp', 1, 3.5, 'L'], ['heafLights_Right', 'lamp', 1, 3.5, 'R'], ['wheel_FL', 'wheel', 22, 19, 0], ['wheel_FR', 'wheel', 22, 19, 1], ['wheel_RL', 'wheel', 24, 20, 2], ['wheel_RR', 'wheel', 24, 20, 3]] },
  truck: { soft: 0.03, most: [0.62, 0.42, 0.42], r: 0.65, L: 0.2, engine: [0, 0.8, 2.2], glass: 1.1, keep: [0.54, 1.6, 1.7, 0.8], parts: [
    ['bumper_F', 'hang', 32, 5], ['bumper_R', 'hang', 24, 5], ['grille', 'bolt', 6, 5], ['deflector', 'bolt', 18, 6.5], ['mirror_L', 'bolt', 3, 2.6], ['mirror_R', 'bolt', 3, 2.6], ['tank', 'bolt', 60, 8], ['door_L', 'bolt', 34, 9.5], ['door_R', 'bolt', 34, 9.5], ['cargo_Left', 'door', 55, 8.5, 0], ['cargo_Right', 'door', 55, 8.5, 1],
    ['lamp_L', 'lamp', 1.5, 3.4, 'L'], ['lamp_R', 'lamp', 1.5, 3.4, 'R'], ['wheel_FL', 'wheel', 45, 21, 0], ['wheel_FR', 'wheel', 45, 21, 1], ['wheel_RL', 'wheel', 60, 23, 2], ['wheel_RR', 'wheel', 60, 23, 3]] },
  devel: { soft: 0.033, most: [0.7, 0.32, 0.2], r: 0.48, L: 0.13, engine: [0, 0.6, -1.7], glass: 1.15, keep: [0.33, 0.85, -0.1, 0.72], parts: [
    ['bumper_F', 'hang', 11, 5], ['bumper_R', 'bolt', 9, 5.5], ['hood', 'hood', 12, 8.5], ['trunk', 'trunk', 14, 9], ['wing', 'bolt', 13, 7], ['mirror_L', 'bolt', 1, 2.8], ['mirror_R', 'bolt', 1, 2.8], ['door_L', 'door', 24, 10, 0], ['door_R', 'door', 24, 10, 1],
    ['lamp_L', 'lamp', 1, 3.4, 'L'], ['lamp_R', 'lamp', 1, 3.4, 'R'], ['wheel_FL', 'wheel', 20, 19, 0], ['wheel_FR', 'wheel', 20, 19, 1], ['wheel_RL', 'wheel', 25, 20, 2], ['wheel_RR', 'wheel', 25, 20, 3]] },
  ssc: { soft: 0.045, most: [1.6, 0.5, 0.35], r: 0.8, L: 0.26, engine: [0, 1.2, -2], glass: 1.4, keep: [0, 1.5, 0.6, 0.9], parts: [
    ['nose', 'bolt', 60, 6], ['engine_L', 'big', 1850, 15, { box: 1, side: 1 }], ['engine_R', 'big', 1850, 15, { box: 2, side: -1 }], ['tailplane', 'big', 90, 9, { box: 4 }], ['fin', 'big', 170, 13, { box: 3 }],
    ['ssc_FL', 'wheel', 160, 21, 0], ['ssc_FR', 'wheel', 160, 21, 1], ['ssc_RL', 'wheel', 120, 21, 2], ['ssc_RR', 'wheel', 120, 21, 3]] },
  belaz: { soft: 0.012, most: [1.2, 0.7, 0.5], r: 1.5, L: 0.5, engine: [0, 3.6, 6.2], glass: 1.6, keep: [3.05, 5.9, 5.9, 1.2], parts: [
    ['bumper_F', 'hang', 2600, 14], ['grille', 'bolt', 700, 11], ['ladder_L', 'bolt', 260, 7], ['ladder_R', 'bolt', 260, 7], ['mirror_L', 'bolt', 14, 4], ['mirror_R', 'bolt', 14, 4], ['door_L', 'bolt', 90, 9], ['lamp_L', 'lamp', 20, 6, 'L'], ['lamp_R', 'lamp', 20, 6, 'R'],
    ['wheel_FL', 'wheel', 14000, 30, 0], ['wheel_FR', 'wheel', 14000, 30, 1], ['wheel_RL', 'wheel', 14000, 30, 2], ['wheel_RR', 'wheel', 14000, 30, 3]] },
  // aircraft: thin skin that crumples wide, long wings that snap, engines on pins that are meant to shear
  plane: { soft: 0.2, most: [4.2, 1.5, 1.4], r: 2.8, L: 0.75, engine: null, glass: 2, air: true, keep: [0, 6.4, 33.4, 2.4], parts: [
    ['tip_L', 'big', 1500, 7, { wing: 'L', by: 0.3 }], ['tip_R', 'big', 1500, 7, { wing: 'R', by: 0.3 }], ['engine_L', 'big', 9000, 7.5, { eng: 'L' }], ['engine_R', 'big', 9000, 7.5, { eng: 'R' }], ['wing_L', 'big', 9500, 15, { wing: 'L', by: 1 }], ['wing_R', 'big', 9500, 15, { wing: 'R', by: 1 }],
    ['stab_L', 'big', 900, 8.5, { stab: 1 }], ['stab_R', 'big', 900, 8.5, { stab: 1 }], ['fin', 'big', 1300, 10, { fin: 1 }], ['tail', 'big', 7000, 19, { tail: 1 }], ['gear_n_h', 'big', 900, 9, { gear: [0, 1] }], ['gear_l_h', 'big', 3200, 11, { gear: [2] }], ['gear_r_h', 'big', 3200, 11, { gear: [3] }]] },
  f16: { soft: 0.07, most: [1.9, 0.6, 0.5], r: 1.0, L: 0.3, engine: null, glass: 1.5, air: true, keep: [0, 2.4, 2.8, 1.0], parts: [
    ['wing_L', 'big', 640, 12, { wing: 'L', by: 1 }], ['wing_R', 'big', 640, 12, { wing: 'R', by: 1 }], ['stab_L', 'big', 120, 8, { stab: 1 }], ['stab_R', 'big', 120, 8, { stab: 1 }], ['fin', 'big', 260, 10, { fin: 1 }], ['nozzle', 'big', 310, 13, { eng: 'L' }], ['canopy', 'big', 90, 9, {}],
    ['gear_n_h', 'big', 80, 9, { gear: [0, 1] }], ['gear_l_h', 'big', 130, 11, { gear: [2] }], ['gear_r_h', 'big', 130, 11, { gear: [3] }]] },
  apache: { soft: 0.065, most: [1.5, 0.6, 0.6], r: 1.0, L: 0.3, engine: null, glass: 1.5, air: true, keep: [0, 2.0, 2.4, 1.3], parts: [
    ['rotor', 'big', 620, 7.5, { rotor: 1 }], ['trotor', 'big', 70, 7, { trotor: 1 }], ['fin', 'big', 210, 11, { fin: 1 }], ['stab', 'big', 60, 8, {}], ['wing_L', 'big', 260, 11, {}], ['wing_R', 'big', 260, 11, {}], ['eng_L', 'big', 340, 12, { eng: 'L' }], ['eng_R', 'big', 340, 12, { eng: 'R' }], ['cdoor_f', 'big', 24, 8, {}], ['cdoor_r', 'big', 24, 8, {}],
    ['gear_l_h', 'big', 90, 12, { gear: [0] }], ['gear_r_h', 'big', 90, 12, { gear: [1] }], ['gear_t_h', 'big', 40, 12, { gear: [2, 3] }]] },
  cl: { soft: 0.4, most: [9, 4, 4], r: 7, L: 2.4, engine: null, glass: 3, air: true, keep: [0, 17, 74, 6], parts: [
    ['eng_0', 'big', 45000, 8, { eng: 'L' }], ['eng_1', 'big', 45000, 8, { eng: 'L' }], ['eng_2', 'big', 45000, 8, { eng: 'R' }], ['eng_3', 'big', 45000, 8, { eng: 'R' }], ['bank_L', 'big', 60000, 10, {}], ['bank_R', 'big', 60000, 10, {}], ['wing_L', 'big', 420000, 17, { wing: 'L', by: 1 }], ['wing_R', 'big', 420000, 17, { wing: 'R', by: 1 }], ['fin', 'big', 30000, 11, { fin: 1 }],
    ['gear_n', 'big', 9000, 12, { gear: [0, 1] }], ['gear_l1', 'big', 12000, 12, {}], ['gear_l2', 'big', 12000, 12, {}], ['gear_r1', 'big', 12000, 12, {}], ['gear_r2', 'big', 12000, 12, {}], ['gear_l3', 'big', 14000, 12, { gear: [2] }], ['gear_r3', 'big', 14000, 12, { gear: [3] }]] },
  shuttle: { soft: 0.14, most: [2.6, 1.1, 1.0], r: 1.9, L: 0.55, engine: null, glass: 2.4, air: true, keep: [0, 7.3, 11.8, 2.2], parts: [
    ['wing_L', 'big', 6000, 12, { wing: 'L', by: 1 }], ['wing_R', 'big', 6000, 12, { wing: 'R', by: 1 }], ['fin', 'big', 1800, 10, { fin: 1 }], ['flap', 'big', 700, 8, { stab: 1 }], ['pod_L', 'big', 2200, 13, {}], ['pod_R', 'big', 2200, 13, {}], ['ssme_0', 'big', 3100, 11, { ssme: 1 }], ['ssme_1', 'big', 3100, 11, { ssme: 1 }], ['ssme_2', 'big', 3100, 11, { ssme: 1 }],
    ['gear_n_h', 'big', 500, 9, { gear: [0, 1] }], ['gear_m_h', 'big', 1800, 11, { gear: [2, 3] }]] },
};
const MOVES = /^(Steering_Wheel|steering|ssc_wheel|yoke|yoke2|stick\w*|throttle|coll_\w|pedal_\w+|msl_\d+|rotor|trotor|chute|jet[LR])$|^steeringwheel/, NAME = { frontBumper002: 'front bumper', rearBumper001: 'rear bumper', bumper_F: 'front bumper', bumper_R: 'rear bumper', hood: 'hood', trunk: 'rear cover', wing: 'wing', engine_L: 'left engine', engine_R: 'right engine', wing_L: 'left wing', wing_R: 'right wing', tip_L: 'left wing tip', tip_R: 'right wing tip', tail: 'tail', fin: 'tail fin', nose: 'nose', gear_n_h: 'nose gear', gear_l_h: 'left gear', gear_r_h: 'right gear', gear_m_h: 'main gear', eng_0: 'left engine', eng_1: 'left engine', eng_2: 'right engine', eng_3: 'right engine', bank_L: 'left lift bank', bank_R: 'right lift bank', ladder_L: 'ladder', ladder_R: 'ladder', stab_L: 'tailplane', stab_R: 'tailplane', tailplane: 'tailplane', deflector: 'roof fairing', tank: 'fuel tank', grille: 'grille', flap: 'body flap', rotor: 'rotor', trotor: 'tail rotor', nozzle: 'engine nozzle', canopy: 'canopy', cdoor_f: 'front window', cdoor_r: 'rear window', eng_L: 'left engine', eng_R: 'right engine', stab: 'tailplane', gear_t_h: 'tail wheel' };

/* ---------- bending: triangles near the hit are cut smaller, then pushed in ---------- */
// An edge is split only because of its own two ends, so neighbours always agree and no cracks open up
export function refine(att, index, want, most) {
  for (let pass = 0; pass < 7; pass++) {
    const P = att.P.arr, n = P.length / 3; if (n > most) break; const map = new Map(), pairs = [], out = [];
    const mid = (a, b) => { const i = a * 3, j = b * 3, dx = P[i] - P[j], dy = P[i + 1] - P[j + 1], dz = P[i + 2] - P[j + 2]; if (!want((P[i] + P[j]) / 2, (P[i + 1] + P[j + 1]) / 2, (P[i + 2] + P[j + 2]) / 2, dx * dx + dy * dy + dz * dz)) return -1; const k = a < b ? a * 1048576 + b : b * 1048576 + a; let v = map.get(k); if (v === undefined) { v = n + pairs.length / 2; map.set(k, v); pairs.push(a, b); } return v; };
    for (let t = 0; t < index.length; t += 3) {
      const a = index[t], b = index[t + 1], c = index[t + 2], x = mid(a, b), y = mid(b, c), z = mid(c, a);
      if (x < 0 && y < 0 && z < 0) out.push(a, b, c);
      else if (x >= 0 && y >= 0 && z >= 0) out.push(a, x, z, x, b, y, z, y, c, x, y, z);
      else if (x >= 0 && y >= 0) out.push(x, b, y, a, x, y, a, y, c); else if (y >= 0 && z >= 0) out.push(y, c, z, b, y, z, b, z, a); else if (z >= 0 && x >= 0) out.push(z, a, x, c, z, x, c, x, b);
      else if (x >= 0) out.push(a, x, c, x, b, c); else if (y >= 0) out.push(b, y, a, y, c, a); else out.push(c, z, b, z, a, b);
    }
    if (!pairs.length) break; const m = pairs.length / 2;
    for (const k in att) { const A = att[k], s = A.size, q = new A.arr.constructor((n + m) * s); q.set(A.arr); for (let i = 0; i < m; i++) { const a = pairs[i * 2] * s, b = pairs[i * 2 + 1] * s, o = (n + i) * s; for (let j = 0; j < s; j++) q[o + j] = (A.arr[a + j] + A.arr[b + j]) / 2; } A.arr = q; }
    index = out;
  }
  return index;
}
export const noise3 = (x, y, z) => vnoise(x + z * 0.71, y - z * 0.53, 7) + vnoise(z + x * 0.37, y * 0.8 + x * 0.61, 8) - 1;

export class Damage {
  constructor(v, env) {
    this.v = v; this.env = env; this.C = CFG[v.kind]; this.root = v.root; this.sim = v.sim; this.total = 0; this.engine = 0; this.hit = null; this.crush = {}; this.lamps = {}; this.own = []; this.cracks = []; this.smoke = 0; this.shakeW = [0, 0, 0, 0]; this.bend = [null, null, null, null]; this.t = 0; this.build();
  }
  /* ---------- what is on it ---------- */
  build() {
    const R = this.root; R.updateMatrixWorld(true); this.inv = R.matrixWorld.clone().invert(); const v = this.v, get = (n) => (n === 'trunk' && v.trunk ? v.trunk.pivot : v.kind === 'muscle' && /^door_[LR]$/.test(n) ? v.doors[n === 'door_L' ? 0 : 1].pivot : v.kind !== 'ssc' && /^wheel_[FR][LR]$/.test(n) && v.wheels?.[0]?.n ? v.wheels[['FL', 'FR', 'RL', 'RR'].indexOf(n.slice(6))].n : R.getObjectByName(n));
    this.parts = []; for (const [id, kind, kg, hp, x] of this.C.parts) { const n = get(id); if (!n) continue; const p = { id, kind, kg, hp, x, n, dmg: 0, gone: false, loose: false, th: 0, w: 0, t: 0 }; p.box = this.boxOf(n); p.c = p.box.getCenter(new V3()); p.home = { p: n.position.clone(), q: n.quaternion.clone() }; this.parts.push(p); }
    // windows, one by one
    this.panes = []; R.traverse((o) => { if (o.isMesh && o.userData.role === 'glass') { const b = this.boxOf(o); this.panes.push({ o, c: b.getCenter(new V3()), box: b, dmg: 0, state: 0 }); } });
  }
  boxOf(n) { const b = new THREE.Box3(), t = new THREE.Box3(); n.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.fx || o.isInstancedMesh) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); t.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(this.inv, o.matrixWorld)); b.union(t); }); return b; }
  gone(id) { return this.parts.some((p) => p.id === id && p.gone); }
  /* ---------- feeling a hit ---------- */
  // called each step with the sudden change of speed that contacts caused (not springs, engines or gravity)
  feel(dv, dw, v0, dt) {
    const S = this.sim.spec, len = this.C.air ? 0.35 : 1; if (dv.length() + dw.length() * len < (this.C.air ? 0.16 : 0.34)) return; const h = this.hit || (this.hit = { t: 0, dv: new V3(), dw: new V3(), pts: [], w: 0, v0: v0.clone(), soft: 0 });
    h.dv.add(dv); h.dw.add(dw); h.quiet = 0; this.contacts(h, dv.length() + 0.1);
  }
  contacts(h, weight) {      // where are we touching? points in the vehicle's own space
    const { world } = this.env, B = this.sim.body, p = B.translation(), q = _q.copy(B.rotation()).invert();
    for (let i = 0; i < B.numColliders() && h.pts.length < 60; i++) { const c = B.collider(i); if (!c.isEnabled()) continue; let land = false; const had = h.pts.length; world.contactPairsWith(c, (o) => world.contactPair(c, o, (m, flip) => {
      const k = m.numSolverContacts(); for (let j = 0; j < k && h.pts.length < 60; j++) { const s = m.solverContactPoint(j); if (!s) continue; const l = new V3(s.x - p.x, s.y - p.y, s.z - p.z).applyQuaternion(q); h.pts.push({ l, w: weight }); }
      const ob = o.parent(); if (ob && ob.isDynamic() && ob.mass() < S_LIGHT * B.mass()) h.soft++; else h.hard = true; h.metal = h.metal || !!ob; if (!ob || !ob.isDynamic()) land = true; }));
      if (land && h.pts.length === had) this.corners(h, c, p, q, weight); }
  }
  // rolling ground often gives no exact point, so take the corners of this shape that are down at ground level
  corners(h, c, p, q, weight) {
    const e = c.halfExtents?.(), t = c.translation(), r = _r.copy(c.rotation()), all = [], put = (x, y, z) => { const v = new V3(x, y, z).applyQuaternion(r); v.x += t.x; v.y += t.y; v.z += t.z; all.push([v.y - this.env.floor(v.x, v.z), v]); };
    if (e) for (let k = 0; k < 8; k++) put(k & 1 ? e.x : -e.x, k & 2 ? e.y : -e.y, k & 4 ? e.z : -e.z); else { const P = c.vertices?.(); if (P) for (let i = 0; i < P.length; i += 3) put(P[i], P[i + 1], P[i + 2]); else { const R = c.radius?.() || 0, H = c.halfHeight?.() || 0; for (const k of [-1, 1]) { put(0, k * H, 0); all[all.length - 1][0] -= R; all[all.length - 1][1].y -= R; } } } if (!all.length) return;
    all.sort((a, b) => a[0] - b[0]); const tol = this.C.air ? 0.6 : 0.16; if (all[0][0] > tol * 3) return; for (const [d, v] of all.slice(0, 4)) if (d < all[0][0] + tol) h.pts.push({ l: new V3(v.x - p.x, v.y - p.y, v.z - p.z).applyQuaternion(q), w: weight }); h.hard = true;
  }
  step(dt) {
    this.t += dt; const h = this.hit; if (!h) return; h.t += dt; h.quiet = (h.quiet || 0) + dt; if (h.quiet < 0.034 && h.t < 0.13) return; this.hit = null;
    // one crash, all added up: the point, the push, and how hard the metal there was stopped
    const q = _q.copy(this.sim.body.rotation()).invert(), dv = h.dv.clone().applyQuaternion(q), dw = h.dw.clone().applyQuaternion(q), com = new V3(...this.sim.spec.com), box = new THREE.Box3(); let c = new V3(), w = 0;
    for (const k of h.pts) { c.addScaledVector(k.l, k.w); w += k.w; box.expandByPoint(k.l); }
    const n = dv.clone(); if (n.length() < 0.05 && !w) return; if (w) c.multiplyScalar(1 / w); else { const b = this.full || (this.full = this.boxOf(this.root)); n.normalize(); const e = b.getSize(new V3()).multiplyScalar(-0.5); b.getCenter(c).add(_a.set(e.x * clamp(n.x * 1.6, -1, 1), e.y * clamp(n.y * 1.6, -1, 1), e.z * clamp(n.z * 1.6, -1, 1))); box.setFromCenterAndSize(c, new V3(0.4, 0.3, 0.4)); }
    const at = dv.clone().add(dw.clone().cross(c.clone().sub(com))); let s = Math.max(dv.length(), Math.min(at.length(), dv.length() * 2.4 + 1.5)); if (at.length() > dv.length()) n.lerp(at, 0.5); n.normalize();
    if (this.C.air) { const far = Math.max(0, Math.abs(c.x) - 6) / 12; s = Math.max(s, Math.min(at.length(), dv.length() * 5 + 3)) + Math.min(1, far) * Math.min(12, Math.abs(h.v0.length()) * 0.09); }      // a wing tip that catches the ground at speed is wrenched off
    // landing on the belly or scraping along: that is wear, not a crash, unless it is hard
    const under = n.y > 0.75; this.strike({ c, n, s: under ? s * (this.C.air ? 0.8 : 0.62) : s, half: box.getSize(new V3()).multiplyScalar(0.5).min(new V3(4, 3, 4)), mid: box.getCenter(new V3()), v0: h.v0, metal: h.metal, under });
  }
  /* ---------- one hit ---------- */
  strike(H) {
    const { C, env } = this, { c, n, s, v0 } = H; if (!env.on() || s < (C.air ? 0.5 : 0.9)) return; const mid = H.mid || c, half = H.half || new V3(0.1, 0.1, 0.1), fx = this.world(c), vel = this.velocity();
    // sparks where metal met something hard
    if (s > 1) env.sparks(fx, vel, Math.min(60, 4 + s * 4) * (H.metal ? 1.3 : 0.7), Math.min(1.6, 0.5 + s * 0.08)); env.crunch(Math.min(1, s / 13), fx, this.v);
    const k = Math.max(0, s - (C.air ? 0.7 : 1.1)), ax = Math.abs(n.z) > 0.62 ? 2 : Math.abs(n.y) > 0.72 ? 1 : 0, face = 'xyz'[ax] + (n.getComponent(ax) > 0 ? '-' : '+'), most = C.most[ax === 2 ? 0 : ax === 0 ? 1 : 2], used = this.crush[face] || 0;
    const depth = Math.min(C.soft * k * (ax === 2 ? 1 : ax === 0 ? 0.8 : 0.55), Math.max(0, most - used) * 0.9), R = C.r * (0.55 + 0.35 * Math.min(2.2, s / 5)) + depth * 0.7; this.total = Math.min(1, this.total + k / (C.air ? 40 : 34));
    if (depth > 0.004) this.dent(mid, half, n, depth, R, s); this.crush[face] = used + depth; if (depth > 0.03 && !C.air) this.crushBoxes(ax, n.getComponent(ax) > 0 ? -1 : 1, depth, c);
    const near = (b) => b.distanceToPoint(c) < 1e-3 ? 0 : Math.max(0, boxGap(b, mid, half)), reach = R * (C.air ? 1.5 : 0.95) + (s > 9 ? R * 0.22 : 0);
    // the parts near the hit take most of it. A really big one shakes everything
    for (const p of this.parts) { if (p.gone) continue; const f = Math.exp(-((near(p.box) / reach) ** 2)) + (s > 10 ? (s - 10) * 0.012 : 0), g = s * f * rnd(0.85, 1.15); if (g < p.hp * 0.12) continue; this.wear(p, g, H, R); }
    for (const p of this.panes) { if (p.state > 1 || !shown(p.o, this.root)) continue; const f = Math.exp(-((near(p.box) / (reach * 1.1)) ** 2)) + (s > 9 ? 0.12 : 0); p.dmg += s * f / C.glass; if (p.dmg > 7.5) this.shatter(p, H); else if (p.dmg > 2.6 && !p.state) this.crack(p, c); }
    if (C.engine) { const f = Math.exp(-((Math.max(0, _a.set(...C.engine).distanceTo(c) - 0.8) / (R * 1.3)) ** 2)); this.engine = Math.min(1, this.engine + Math.max(0, s * f - 3.5) / 24); }
    // bits of trim, plastic and metal
    if (s > 2.6) env.debris(fx, vel, v0, Math.min(46, Math.round((s - 2) * 3.2)), C.air ? 'air' : 'car', this.paint(), Math.min(1.6, 0.5 + s * 0.07) * (C.air ? 2.6 : 1));
    this.tell(); if (this.v === env.player()) env.felt(s, this);
  }
  wear(p, g, H, R) {
    const was = p.dmg / p.hp; p.dmg += g; const now = p.dmg / p.hp;
    if (p.kind === 'lamp') { if (now >= 1) this.breakLamp(p, H); return; }
    if (p.kind === 'wheel') { if (now > 0.42 && now < 1) this.bendWheel(p, now, H); else if (now >= 1) this.detach(p, H); return; }
    if (now >= 1) return this.detach(p, H);
    if (now > 0.5 && was <= 0.5 && !p.loose) {      // hanging on by one bolt
      if (p.kind === 'hang') { p.loose = true; p.side = H.c.x > 0 ? 1 : -1; p.drop = rnd(0.12, 0.24); } else if (p.kind === 'hood' || p.kind === 'trunk') { p.loose = true; p.w = 1.5 + g * 0.25; } else if (p.kind === 'door') { p.loose = true; const d = this.v.doors[p.x]; if (d) { d.open = true; d.loose = p; p.w = 1; if (this.v.kind === 'truck') this.sim.setCargoOpen(true); } }
    }
  }
  /* ---------- bend the metal ---------- */
  meshes() {
    const out = [], R = this.root, skip = new Set(this.parts.filter((p) => p.gone || p.kind === 'wheel' || /^gear/.test(p.id)).map((p) => p.n));
    const go = (o) => { if (!o.visible || o.userData.skip || skip.has(o) || MOVES.test(o.name) || /^(fan|cfan|clw|wheel|ssc_[FR][LR])/.test(o.name) || o.isLight || o.userData.fx || o.userData.click?.label?.startsWith?.('Fly')) return; if (o.isMesh && !o.material.isShaderMaterial && !o.material.isMeshBasicMaterial && o.geometry.index) out.push(o); for (const c of o.children) go(c); }; go(R); return out;
  }
  dent(mid, half, n, depth, R, s) {
    const C = this.C, lam = depth * 1.35 + C.L * 1.1, L2 = C.L * C.L, K = C.keep, u = _b.set(n.y, n.z, n.x).cross(n).normalize().clone(), w = u.clone().cross(n), x0 = mid.x - half.x, x1 = mid.x + half.x, y0 = mid.y - half.y, y1 = mid.y + half.y, z0 = mid.z - half.z, z1 = mid.z + half.z, deep = depth * 3 + R, fr = 1.1 / C.L / 4, fold1 = 1.15 / C.L, seed = (this.seed = (this.seed || Math.random() * 90) + 13.7);
    const gap = (x, y, z) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1), Math.max(z0 - z, 0, z - z1)), want = (x, y, z, l2) => l2 > L2 && gap(x, y, z) < R + Math.sqrt(l2) * 0.62;
    this.root.updateMatrixWorld(true); this.inv.copy(this.root.matrixWorld).invert(); const reach = new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1)).expandByScalar(R + deep * 0.4), most = this.env.low ? 26000 : 60000;
    for (const o of this.meshes()) {
      if (!this.boxOf(o).intersectsBox(reach)) continue; const M = new THREE.Matrix4().multiplyMatrices(this.inv, o.matrixWorld), I = M.clone().invert(), e = M.elements, f = I.elements, paint = o.userData.role === 'paint';
      if (!o.userData.geo0) { o.userData.geo0 = o.geometry; this.own.push(o); }
      const g0 = o.geometry, att = {}; for (const k in g0.attributes) { let a = g0.attributes[k]; if (a.isInterleavedBufferAttribute) { const t = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) t[i * a.itemSize + j] = a[['getX', 'getY', 'getZ', 'getW'][j]](i); a = new THREE.BufferAttribute(t, a.itemSize); } att[k] = { arr: a.array, size: a.itemSize, norm: a.normalized }; }
      const N0 = att.position.arr.length / 3, src = att.position.arr, P = new Float32Array(N0 * 3); for (let i = 0; i < N0 * 3; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } att.P = { arr: P, size: 3 };
      if (paint && !att.dmg) { const d = new Float32Array(N0 * 4); for (let i = 0; i < N0; i++) { d[i * 4 + 1] = P[i * 3]; d[i * 4 + 2] = P[i * 3 + 1]; d[i * 4 + 3] = P[i * 3 + 2]; } att.dmg = { arr: d, size: 4 }; }
      const index = refine(att, g0.index.array, want, most), Q = att.P.arr, pos = att.position.arr === g0.attributes.position.array ? att.position.arr.slice() : att.position.arr, cnt = Q.length / 3, moved = new Uint8Array(cnt), D = att.dmg?.arr, B = att.pbr && (att.pbr.arr === g0.attributes.pbr?.array ? (att.pbr.arr = att.pbr.arr.slice()) : att.pbr.arr); let any = false;
      for (let i = 0, j = 0; i < cnt; i++, j += 3) {
        const x = Q[j], y = Q[j + 1], z = Q[j + 2], cx = clamp(x, x0, x1), cy = clamp(y, y0, y1), cz = clamp(z, z0, z1), dx = x - cx, dy = y - cy, dz = z - cz, t = dx * n.x + dy * n.y + dz * n.z, l2 = dx * dx + dy * dy + dz * dz - t * t; if (l2 >= R * R || t > deep) continue;
        const g = 1 - l2 / (R * R), nz = noise3(x * fr * 1.7 + seed, y * fr * 1.7, z * fr * 1.7), nz2 = noise3(x * fr * 3.6, y * fr * 3.6 + seed, z * fr * 3.6), fold = Math.sin(t * fold1 + nz * 2.6 + x * 1.3 + seed); let a = depth * g * Math.sqrt(g) * Math.exp(-Math.max(0, t) / lam) * (1 + 0.34 * nz + 0.12 * nz2);
        a *= 0.2 + 0.8 * ss(K[3] * 0.55, K[3] * 1.25, Math.hypot(x - K[0], y - K[1], z - K[2])); if (a < 0.0012) continue; const bu = a * (0.2 * fold + 0.16 * nz2), bw = a * (0.16 * noise3(z * fr * 2.6 + 5, x * fr * 2.6, y * fr * 2.6 + seed) + 0.08 * fold);      // folds run across the push, like a pressed can
        const X = x + n.x * a + u.x * bu + w.x * bw, Y = y + n.y * a + u.y * bu + w.y * bw, Z = z + n.z * a + u.z * bu + w.z * bw; pos[j] = f[0] * X + f[4] * Y + f[8] * Z + f[12]; pos[j + 1] = f[1] * X + f[5] * Y + f[9] * Z + f[13]; pos[j + 2] = f[2] * X + f[6] * Y + f[10] * Z + f[14]; moved[i] = 1; any = true;
        const scr = clamp(g * (0.13 + s * 0.026) * Math.exp(-Math.max(0, t) / (lam * 1.1)), 0, 0.8); if (D) D[i * 4] = Math.min(1, D[i * 4] + scr); if (B) B[i * 4 + 3] = Math.min(255, B[i * 4 + 3] + scr * 255);
      }
      if (!any) continue; const g = new THREE.BufferGeometry(); att.position.arr = pos; delete att.P; const nor = normals(pos, index, att.normal, moved, cnt); att.normal = nor;
      for (const k in att) g.setAttribute(k, new THREE.BufferAttribute(att[k].arr, att[k].size, !!att[k].norm)); g.setIndex(new THREE.BufferAttribute(cnt > 65535 ? new Uint32Array(index) : new Uint16Array(index), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); if (o.geometry !== o.userData.geo0) o.geometry.dispose(); o.geometry = g;
    }
    // whatever is bolted on near the hit moves with the metal: wheels are pushed back and knocked out of line
    if (!C.air) for (const p of this.parts) if (p.kind === 'wheel' && !p.gone) { const l = gap(p.c.x, p.c.y, p.c.z); if (l < R) { const a = depth * (1 - l / R) * 0.55; this.moveWheel(p.x, n.x * a, n.y * a * 0.4, n.z * a); } }
  }
  crushBoxes(ax, sg, depth, c) {      // the solid shape shrinks with the metal, so other things can get into the dent
    const S = this.sim, sh = S.shell; if (!Array.isArray(sh)) return; if (!this.boxes) this.boxes = S.spec.boxes.map((b) => b.slice(0, 6)); 
    this.boxes.forEach((b, i) => { const o = S.spec.boxes[i], f = b[ax] + sg * b[3 + ax]; if (Math.abs(f - c.getComponent(ax)) > 0.55) return; for (const k of [0, 1, 2]) if (k !== ax && Math.abs(c.getComponent(k) - b[k]) > b[3 + k] + 0.25) return; const d = Math.min(depth * 0.62, b[3 + ax] - o[3 + ax] * 0.62); if (d <= 0.004) return; b[3 + ax] -= d / 2; b[ax] -= sg * d / 2; sh[i].setHalfExtents({ x: b[3], y: b[4], z: b[5] }); sh[i].setTranslationWrtParent({ x: b[0], y: b[1], z: b[2] }); });
  }
  /* ---------- wheels ---------- */
  moveWheel(i, x, y, z) { const w = this.v.wheels[i], S = this.sim.spec; w.off = (w.off || new V3()).add(_a.set(x, y, z)); w.off.clampLength(0, 0.3); const o = S.wheels[i]; this.sim.vc.setWheelChassisConnectionPointCs(i, { x: o[0] + w.off.x, y: o[1] + S.rest * (S.mount || 0.62) + w.off.y, z: o[2] + w.off.z }); }
  bendWheel(p, k, H) { const i = p.x, s = Math.sign(p.c.x) || 1, b = this.bend[i] || { cam: 0, toe: rnd(-1, 1) }; b.cam = Math.max(b.cam, 0.05 + 0.32 * ss(0.4, 1, k)); b.wob = 0.02 + 0.09 * ss(0.5, 1, k); b.s = s; this.bend[i] = b; this.sim.hurtWheel(i, 1 - 0.45 * ss(0.4, 1, k), b.toe * 0.1 * k * (i < 2 ? 1 : 0.5)); }
  hardLanding(i, v) { const p = this.parts.find((q) => q.kind === 'wheel' && q.x === i && !q.gone); if (!p) return; this.wear(p, v, { c: p.c.clone(), n: new V3(0, 1, 0), s: v, v0: this.velocity() }); this.tell(); }
  gearLanding(v) {      // an aircraft dropped onto its wheels: legs are strong, but not that strong
    if (v < 6.5 || !this.env.on()) return; for (const p of this.parts) if (/^gear/.test(p.id) && !p.gone) this.wear(p, (v - 6) * 1.7 * rnd(0.85, 1.15), { c: p.c.clone(), n: UP.clone(), s: v * 0.7, v0: this.velocity() }); this.total = Math.min(1, this.total + (v - 6) * 0.03); this.env.felt(v * 0.8, this); this.tell();
  }
  /* ---------- glass and lamps ---------- */
  crack(p, c) {      // a web of cracks spreading from where it was hit
    p.state = 1; const o = p.o, g = o.geometry, M = _m.multiplyMatrices(this.inv, o.matrixWorld).clone(), P = g.attributes.position, size = p.box.getSize(new V3()), flat = size.x < size.y && size.x < size.z ? [2, 1] : size.y < size.z && size.y < size.x ? [0, 2] : [0, 1], at = p.box.clampPoint(c, new V3()), span = Math.max(size.x, size.y, size.z) * 1.05, uv = new Float32Array(P.count * 2);
    for (let i = 0; i < P.count; i++) { _a.fromBufferAttribute(P, i).applyMatrix4(M); uv[i * 2] = 0.5 + (_a.getComponent(flat[0]) - at.getComponent(flat[0])) / span; uv[i * 2 + 1] = 0.5 + (_a.getComponent(flat[1]) - at.getComponent(flat[1])) / span; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', P); q.setAttribute('normal', g.attributes.normal); if (g.index) q.setIndex(g.index); q.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const m = new THREE.Mesh(q, crackMat()); m.userData.fx = true; m.renderOrder = 3; o.add(m); this.cracks.push(m); p.web = m; this.env.tinkle(0.35, this.world(p.c));
  }
  shatter(p, H) { p.state = 2; p.o.visible = false; const s = p.box.getSize(new V3()); this.env.shards(p.box, this.root, this.velocity(), H?.v0, Math.min(90, 14 + (s.x * s.y + s.y * s.z + s.x * s.z) * (this.C.air ? 14 : 46)), this.C.air ? 1.8 : 1); this.env.tinkle(1, this.world(p.c)); }
  breakLamp(p, H) { p.gone = true; p.n.traverse((o) => { if (o.isMesh && (o.userData.role === 'head' || p.n.name.startsWith('lamp'))) o.visible = false; }); if (this.v.kind === 'muscle') p.n.visible = false; this.lamps[p.x] = true; this.env.shards(p.box, this.root, this.velocity(), H.v0, 14, 0.7); this.env.tinkle(0.6, this.world(p.c)); this.env.lampOut(this.v); }
  /* ---------- a part lets go ---------- */
  world(l) { return new V3().copy(l).applyQuaternion(_q.copy(this.sim.body.rotation())).add(this.sim.body.translation()); }
  velocity() { const v = this.sim.isLaunch ? { x: 0, y: 0, z: 0 } : this.sim.body.linvel(); return new V3(v.x, v.y, v.z); }
  paint() { const m = this.v.mats?.paint; return m ? m.color : new THREE.Color(0xe8eaee); }
  detach(p, H = {}) {
    if (p.gone) return; p.gone = true; p.loose = false; const { env } = this, R = this.root; R.updateMatrixWorld(true); this.inv.copy(R.matrixWorld).invert(); const box = this.boxOf(p.n); if (box.isEmpty()) return; const mid = box.getCenter(new V3()), g = new THREE.Group(), T = new THREE.Matrix4().makeTranslation(-mid.x, -mid.y, -mid.z), pts = [];
    p.n.traverse((o) => { if (!o.isMesh || !shown(o, R) || o.material.isShaderMaterial || (o.userData.fx && !o.material.map)) return; const m = new THREE.Mesh(o.geometry, o.material); _m.multiplyMatrices(this.inv, o.matrixWorld).premultiply(T); _m.decompose(m.position, m.quaternion, m.scale); m.castShadow = o.castShadow; m.receiveShadow = true; m.renderOrder = o.renderOrder; g.add(m); const P = o.geometry.attributes.position, step = Math.max(1, Math.floor(P.count / 160)); for (let i = 0; i < P.count; i += step) pts.push(new V3().fromBufferAttribute(P, i).applyMatrix4(_m)); });
    p.n.visible = false; const v = this.velocity(), wv = this.sim.body.angvel(), at = this.world(mid), arm = at.clone().sub(this.sim.body.translation()), q = _q.copy(this.sim.body.rotation()).clone(); v.add(_a.set(wv.x, wv.y, wv.z).cross(arm));
    // it keeps going the way it was going before the crash, so parts fly forward off a car that has stopped
    if (H.v0) v.lerp(H.v0, rnd(0.3, 0.75)); const s = H.s || 2, kick = Math.min(5, 0.5 + s * 0.16) * (this.C.air ? 1.3 : 1), out = mid.clone().sub(_b.set(...this.sim.spec.com)).normalize().applyQuaternion(q); v.addScaledVector(out, kick * rnd(0.5, 1.2)); v.y += rnd(0.4, 1.2) * kick * 0.7;
    const tw = Math.min(7, 0.8 + s * 0.4) / (this.C.air ? 3.5 : 1), size = box.getSize(new V3()); env.part({ mesh: g, pts, size, kg: p.kg, at, q, v, w: new V3(rnd(-tw, tw), rnd(-tw, tw), rnd(-tw, tw)), wheel: p.kind === 'wheel' ? size.y / 2 : 0, label: (NAME[p.id] || p.id.replace(/_.*/, '').replace('side', 'mirror')).replace(/^./, (c) => c.toUpperCase()), from: this.v });
    for (const o of this.parts) if (!o.gone && isUnder(o.n, p.n)) { o.gone = true; this.lose(o); } this.lose(p); env.sparks(at, v, 8, 0.8); if (this.C.air && p.kg > 1000) env.puffs(at, v, 10); env.crunch(Math.min(1, 0.25 + p.kg / 2000), at, this.v);
    if (this.v === env.player() && NAME[p.id] && (p.kind === 'big' || s > 5)) env.say(`${NAME[p.id].replace(/^./, (c) => c.toUpperCase())} torn off`);
  }
  lose(p) {      // what being without it means
    const S = this.sim, x = p.x || {}; if (p.kind === 'wheel') { S.loseWheel(p.x); this.bend[p.x] = null; } if (p.kind === 'door' && this.v.kind === 'truck') S.setCargoOpen(true); if (x.box !== undefined && Array.isArray(S.shell)) S.shell[x.box].setEnabled(false); if (this.v.kind === 'ssc' && /^engine/.test(p.id)) S.jetsLost = (S.jetsLost || 0) + 1, S.jetSide = (S.jetSide || 0) + x.side;
    if (this.C.air) { const B = S.broken; if (x.wing) B['wing' + x.wing] = Math.max(B['wing' + x.wing], x.by); if (x.eng) B['eng' + x.eng] = this.v.kind === 'cl' ? Math.min(1, B['eng' + x.eng] + 0.5) : 1; if (x.stab) B.stab += 0.5; if (x.fin) B.fin = 1; if (x.tail) { B.tail = 1; B.fin = 1; B.stab = 1; } if (x.ssme) B.ssme += 1; if (x.rotor && !B.rotor) { B.rotor = 1; if (!S.onGround) S.crash(6, Math.abs(S.v || 0)); } if (x.trotor) B.trotor = 1; if (x.gear) for (const i of x.gear) S.loseGear(i); for (const c of S.cols?.[p.id] || []) c.setEnabled(false); if (p.id === 'tail' && this.v.kind === 'plane') env_ramp(S); if ((x.tail || (x.wing && x.by === 1)) && !S.wrecked) { S.crash(6, Math.abs(S.v || 0)); } }
  }
  /* ---------- every frame: loose things swing, bent wheels wobble ---------- */
  pose(dt) {
    if (!this.total) return; const S = this.sim, v = Math.abs(S.v || 0), lv = this.velocity(), acc = this.lastV ? lv.clone().sub(this.lastV).divideScalar(Math.max(dt, 0.008)) : new V3(); this.lastV = lv; const q = _q.copy(this.root.quaternion).invert(), al = acc.applyQuaternion(q).clampLength(0, 40), shakeN = Math.min(1, v / 25);
    for (const p of this.parts) {
      if (p.gone || !p.loose) continue; p.t += dt; const n = p.n;
      if (p.kind === 'hang') { p.th += (p.drop - p.th) * Math.min(1, dt * 7); const a = p.side * (p.th + Math.sin(this.t * 23) * 0.012 * shakeN), px = (p.side > 0 ? p.box.min.x : p.box.max.x); _q.setFromAxisAngle(_a.set(0, 0, 1), -a); n.quaternion.copy(_q).multiply(p.home.q); _b.set(px, p.c.y, p.c.z); n.position.copy(p.home.p).sub(_b).applyQuaternion(_q).add(_b); if (v > 4 && Math.random() < dt * 30) this.env.sparks(this.world(_c.set(p.side > 0 ? p.box.max.x : p.box.min.x, 0.06, p.c.z)), lv, 2, 0.5); p.wearT = (p.wearT || 0) + v * dt; if (p.wearT > 170) this.detach(p, { s: 1.5 }); }
      else if (p.kind === 'hood' || p.kind === 'trunk') {      // hinged at the windshield end: bounces over bumps, and the wind can throw it open
        const hood = p.kind === 'hood', max = hood ? 1.15 : 1.2, wind = hood ? Math.max(0, (S.v || 0) - 13) * 0.35 : Math.max(0, -(S.v || 0) - 8) * 0.3; p.w += (-(5.5 * Math.cos(p.th)) + al.y * 0.35 + (hood ? -al.z : al.z) * 0.12 + wind * wind * (p.th > 0.05 ? 1.6 : 0.8)) * dt; p.w *= Math.exp(-dt * 0.9); p.th += p.w * dt; const lo = 0.07; if (p.th < lo) { p.th = lo; p.w = Math.abs(p.w) * 0.35; } if (p.th > max) { p.th = max; p.w = -Math.abs(p.w) * 0.3; if (wind > 2.4) { this.detach(p, { s: 3 }); continue; } }
        if (this.v.trunk && p.id === 'trunk') { this.v.trunk.pivot.rotation.x = p.th; continue; } const sg = hood ? -1 : 1, z = hood ? p.box.min.z : p.box.max.z; _q.setFromAxisAngle(_a.set(1, 0, 0), sg * p.th); n.quaternion.copy(_q).multiply(p.home.q); _b.set(0, p.box.max.y - 0.04, z); n.position.copy(p.home.p).sub(_b).applyQuaternion(_q).add(_b);
      } else if (p.kind === 'door') { const d = this.v.doors[p.x], max = d.axis === 'up' ? d.max * 0.55 : d.max * 0.8; p.w += ((d.axis === 'up' ? -3 : 0) + (-al.z * 0.32 - al.x * d.sign * 0.25) - Math.min(9, (v / 9) ** 2) * (d.theta > 0.1 && d.axis !== 'up' ? 1 : 0)) * dt; p.w *= Math.exp(-dt * 1.1); d.theta += p.w * dt; if (d.theta < 0.06) { d.theta = 0.06; p.w = Math.abs(p.w) * 0.4; } if (d.theta > max) { d.theta = max; p.w = -Math.abs(p.w) * 0.35; } }
      if (v > 42 && p.t > 1.2 && Math.random() < dt * 0.7) this.detach(p, { s: 2.5 });
    }
    if (!this.C.air) for (let i = 0; i < 4; i++) { const w = this.v.wheels[i], b = this.bend[i]; if (w.off) w.n.position.add(w.off); if (b) { _q.setFromAxisAngle(_a.set(0, 0, 1), b.s * (b.cam + Math.sin(w.spin) * b.wob)); w.n.quaternion.premultiply(_q); w.n.position.y -= b.cam * 0.05; } }
  }
  tell() { this.env.show(this.v); }
  health() { if (this.v.ruined) return 0; return Math.round(100 * (1 - Math.min(1, this.total * 0.75 + this.parts.filter((p) => p.gone).length / Math.max(8, this.parts.length) * 0.5))); }
  /* ---------- good as new ---------- */
  repair() {
    this.env.unpress?.(this); for (const o of this.own) delete o.userData.sq;
    for (const o of this.own) { if (o.geometry !== o.userData.geo0) o.geometry.dispose(); o.geometry = o.userData.geo0; delete o.userData.geo0; } this.own = [];
    for (const p of this.parts) { p.n.visible = true; p.n.traverse((o) => { if (p.kind === 'lamp') o.visible = true; }); if (p.kind !== 'wheel' && p.kind !== 'door' && p.id !== 'trunk') { p.n.position.copy(p.home.p); p.n.quaternion.copy(p.home.q); } Object.assign(p, { dmg: 0, gone: false, loose: false, th: 0, w: 0, t: 0, wearT: 0 }); } for (const d of this.v.doors || []) if (d.loose) { d.loose = null; d.open = false; }
    for (const p of this.panes) { p.dmg = 0; p.state = 0; p.o.visible = true; if (p.web) { p.o.remove(p.web); p.web.geometry.dispose(); p.web = null; } } this.cracks = [];
    if (this.boxes) { this.sim.spec.boxes.forEach((b, i) => { this.sim.shell[i].setHalfExtents({ x: b[3], y: b[4], z: b[5] }); this.sim.shell[i].setTranslationWrtParent({ x: b[0], y: b[1], z: b[2] }); }); this.boxes = null; } if (Array.isArray(this.sim.shell)) for (const c of this.sim.shell) c.setEnabled(true); for (const k in this.sim.cols || {}) for (const c of this.sim.cols[k]) c.setEnabled(true);
    if (this.v.wheels) for (const w of this.v.wheels) if (w.off) w.off = null; this.sim.fix?.(); if (this.v.kind === 'truck') this.sim.setCargoOpen(this.v.doors.some((d) => d.open)); this.bend = [null, null, null, null]; this.crush = {}; this.lamps = {}; this.total = this.engine = 0; this.hit = null; this.env.lampOut(this.v); this.tell();
  }
}
const S_LIGHT = 0.05, isUnder = (o, a) => { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; }, shown = (o, R) => { for (let p = o; p && p !== R; p = p.parent) if (!p.visible) return false; return true; }, env_ramp = (S) => { if (S.ramp) S.ramp.open = true; };
function boxGap(b, mid, half) { return Math.hypot(Math.max(b.min.x - mid.x - half.x, 0, mid.x - half.x - b.max.x), Math.max(b.min.y - mid.y - half.y, 0, mid.y - half.y - b.max.y), Math.max(b.min.z - mid.z - half.z, 0, mid.z - half.z - b.max.z)); }
// fresh normals where the metal moved: mostly smooth, with some of each facet's own direction so creases catch the light
export function normals(pos, index, old, moved, cnt) {
  const acc = new Float32Array(cnt * 3), hit = new Uint8Array(cnt); for (let t = 0; t < index.length; t += 3) { const a = index[t], b = index[t + 1], c = index[t + 2]; if (!(moved[a] | moved[b] | moved[c])) continue; const i = a * 3, j = b * 3, k = c * 3, ux = pos[j] - pos[i], uy = pos[j + 1] - pos[i + 1], uz = pos[j + 2] - pos[i + 2], vx = pos[k] - pos[i], vy = pos[k + 1] - pos[i + 1], vz = pos[k + 2] - pos[i + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [i, j, k]) { acc[q] += x; acc[q + 1] += y; acc[q + 2] += z; } hit[a] = hit[b] = hit[c] = 1; }
  const s = old.size, k = old.norm ? 127 : 1, arr = old.arr.slice(); for (let i = 0; i < cnt; i++) if (hit[i] && moved[i]) { const j = i * 3, l = Math.hypot(acc[j], acc[j + 1], acc[j + 2]); if (l > 1e-12) { arr[i * s] = acc[j] / l * k; arr[i * s + 1] = acc[j + 1] / l * k; arr[i * s + 2] = acc[j + 2] / l * k; } } return { arr, size: s, norm: old.norm };
}
let crackM = null;
function crackMat() {
  if (crackM) return crackM; const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineCap = 'round'; const N = 17, ang = [...Array(N).keys()].map((i) => (i + rnd(-0.3, 0.3)) / N * 6.283), R = (a, r) => [256 + Math.cos(a) * r, 256 + Math.sin(a) * r];
  for (const a of ang) { g.lineWidth = rnd(0.8, 2); g.globalAlpha = rnd(0.6, 1); g.beginPath(); g.moveTo(256, 256); let q = a; for (let r = 14; r < 370; r += rnd(16, 40)) { q += rnd(-0.07, 0.07); g.lineTo(...R(q, r)); if (Math.random() < 0.22) { g.moveTo(...R(q, r)); g.lineTo(...R(q + rnd(-0.3, 0.3), r + rnd(20, 60))); g.moveTo(...R(q, r)); } } g.stroke(); }
  for (const r0 of [13, 26, 44, 70, 104, 150]) for (let i = 0; i < N; i++) { if (Math.random() < 0.2 + r0 / 400) continue; g.lineWidth = rnd(0.6, 1.5); g.globalAlpha = rnd(0.45, 0.9); g.beginPath(); g.moveTo(...R(ang[i], r0 * rnd(0.92, 1.08))); g.lineTo(...R(ang[(i + 1) % N], r0 * rnd(0.92, 1.08))); g.stroke(); }
  const f = g.createRadialGradient(256, 256, 0, 256, 256, 60); f.addColorStop(0, 'rgba(255,255,255,.85)'); f.addColorStop(0.3, 'rgba(255,255,255,.35)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(190, 190, 132, 132);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return (crackM = new THREE.MeshStandardMaterial({ map: t, color: 0xe4edf5, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
}

/* ---------- small pieces: hundreds of them, drawn in one go, bouncing on the real ground ---------- */
export class Bits {
  constructor(scene, floor, low) {
    this.floor = floor; this.n = low ? 220 : 620; this.k = 0; this.b = Array.from({ length: this.n }, () => ({ t: 1e9, life: 0 })); const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.5, 0.05, -0.2, 0.05, 0, 0.5, -0.5, 0, -0.35, 0.05, 0, 0.5, -0.25, 0.22, 0.1], 3)); tri.computeVertexNormals();
    this.m = new THREE.InstancedMesh(tri, new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.35, side: THREE.DoubleSide }), this.n); this.m.frustumCulled = false; this.m.castShadow = false; this.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.m.setColorAt(0, new THREE.Color(1, 1, 1)); for (let i = 0; i < this.n; i++) this.m.setMatrixAt(i, _m.makeScale(0, 0, 0)); scene.add(this.m); this.live = 0;
  }
  add(p, v, size, color, life = 14, bounce = 0.35) { const i = this.k++ % this.n, b = this.b[i]; Object.assign(b, { p: p.clone(), v: v.clone(), q: new THREE.Quaternion().random(), ax: new V3().randomDirection(), w: rnd(-18, 18), s: size, t: 0, life: life * rnd(0.7, 1.2), bounce, rest: false }); this.m.setColorAt(i, color); if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; this.live = Math.max(this.live, 1); }
  update(dt) {
    if (!this.live) return; let live = 0; const S = new V3(); for (let i = 0; i < this.n; i++) {
      const b = this.b[i]; if (b.t > b.life) { if (b.t < 1e8) { this.m.setMatrixAt(i, _m.makeScale(0, 0, 0)); b.t = 1e9; } continue; } live++; b.t += dt;
      if (!b.rest) { b.v.y -= (this.g || 9.81) * dt; b.p.addScaledVector(b.v, dt); const f = this.floor(b.p.x, b.p.z) + 0.012; if (b.p.y < f) { b.p.y = f; if (Math.abs(b.v.y) < 0.7) { b.v.y = 0; b.v.multiplyScalar(Math.exp(-dt * 9)); b.w *= Math.exp(-dt * 9); if (b.v.lengthSq() < 0.02) b.rest = true; } else { b.v.y *= -b.bounce; b.v.x *= 0.62; b.v.z *= 0.62; b.w *= 0.7; } } b.q.premultiply(_q.setFromAxisAngle(b.ax, b.w * dt)); }
      const k = b.s * (b.t > b.life - 1 ? Math.max(0, b.life - b.t) : 1); this.m.setMatrixAt(i, _m.compose(b.p, b.q, S.set(k, k, k)));
    } this.live = live; this.m.instanceMatrix.needsUpdate = true;
  }
  shift(dx, dz) { for (const b of this.b) if (b.t < 1e8) { b.p.x -= dx; b.p.z -= dz; } }
}
