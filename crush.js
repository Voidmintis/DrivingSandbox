// crush.js - slow, heavy force: presses, rollers, shredders and very big tyres. A crash (damage.js) is one quick blow; this is metal that has nowhere to go.
// A "tool" is a flat or curved face moving through the world. Whatever is in its way is pushed ahead of it, point by point, and the solid shape shrinks to match.
import * as THREE from 'three';
import { PROPS, propSize, solidBoxes } from './sim.js';
import { refine, normals, noise3 } from './damage.js';
const V3 = THREE.Vector3, M4 = THREE.Matrix4, _a = new V3(), _b = new V3(), _m = new M4(), _m2 = new M4(), _q = new THREE.Quaternion(), _one = new V3(1, 1, 1);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a);

/* ---------- metal, ready to be pressed: cut fine, with every corner known in the body's own space ---------- */
function ready(o, inv, L, most, own) {
  const u = o.userData; if (u.sq && u.sq.g === o.geometry) return u.sq; if (!u.geo0) { u.geo0 = o.geometry; own.push(o); }
  const g0 = o.geometry, M = new M4().multiplyMatrices(inv, o.matrixWorld), e = M.elements, att = {};
  for (const k in g0.attributes) { let a = g0.attributes[k]; if (a.isInterleavedBufferAttribute) { const t = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) t[i * a.itemSize + j] = a[['getX', 'getY', 'getZ', 'getW'][j]](i); a = new THREE.BufferAttribute(t, a.itemSize); } att[k] = { arr: a.array, size: a.itemSize, norm: a.normalized }; }
  const n0 = att.position.arr.length / 3, src = att.position.arr, P = new Float32Array(n0 * 3); for (let i = 0; i < n0 * 3; i += 3) { const x = src[i], y = src[i + 1], z = src[i + 2]; P[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; } att.P = { arr: P, size: 3 };
  if (u.role === 'paint' && !att.dmg) { const d = new Float32Array(n0 * 4); for (let i = 0; i < n0; i++) { d[i * 4 + 1] = P[i * 3]; d[i * 4 + 2] = P[i * 3 + 1]; d[i * 4 + 3] = P[i * 3 + 2]; } att.dmg = { arr: d, size: 4 }; }
  let ix = g0.index ? g0.index.array : Uint32Array.from({ length: n0 }, (_, i) => i); const L2 = L * L; ix = refine(att, ix, (x, y, z, l2) => l2 > L2, most);
  const cnt = att.P.arr.length / 3, g = new THREE.BufferGeometry(); for (const k in att) if (k !== 'P') { if (g0.attributes[k] && att[k].arr === g0.attributes[k].array) att[k].arr = att[k].arr.slice(); g.setAttribute(k, new THREE.BufferAttribute(att[k].arr, att[k].size, !!att[k].norm)); }
  g.setIndex(new THREE.BufferAttribute(cnt > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); if (o.geometry !== u.geo0) o.geometry.dispose(); o.geometry = g;
  return (u.sq = { g, o, P: att.P.arr, I: M.clone().invert().elements, n: cnt, index: g.index.array, moved: new Uint8Array(cnt), nor: att.normal });
}
// push every corner that is past the face back to it. A: body -> tool space (y points at the face). lim(x, z): how high metal may still reach there
export function squash(list, A, lim, push, o = {}) {
  const e = A.elements, B = _m2.copy(A).invert().elements, floor = o.floor ?? 0.012, band = o.band ?? 0.35, wild = o.wild ?? 0.3, seed = o.seed || 0, hot = Math.min(0.5, 0.05 + push * 1.5); let any = 0;
  for (const s of list) {
    const P = s.P, pos = s.g.attributes.position.array, D = s.g.attributes.dmg?.array, W = s.g.attributes.pbr?.array, I = s.I, mv = s.moved; let hit = 0; mv.fill(0);
    for (let i = 0, j = 0; i < s.n; i++, j += 3) {
      const x = P[j], y = P[j + 1], z = P[j + 2]; let tx = e[0] * x + e[4] * y + e[8] * z + e[12], ty = e[1] * x + e[5] * y + e[9] * z + e[13], tz = e[2] * x + e[6] * y + e[10] * z + e[14]; const L = lim(tx, tz); if (L === Infinity) continue;
      let t = ty > L ? L : ty; if (push > 0) { const d = L - t; if (d < band * 3) t -= push * Math.exp(-d / band) * (0.8 + 0.5 * noise3(x * 3 + seed, y * 3, z * 3)); } if (t > L - 0.004) t = L - 0.004 - Math.abs(noise3(x * 7, z * 7, seed)) * Math.min(0.05, L * 0.12); if (t < floor) t = Math.max(floor, Math.min(ty, floor + 0.01)); const d = ty - t; if (d < 0.0008) continue;
      const w = Math.min(d, 0.2) * wild; tx += w * noise3(x * 1.9 + seed, y * 1.9, z * 1.9) * 1.5 + tx * Math.min(d, 0.1) * 0.05; tz += w * noise3(z * 1.9, x * 1.9 + seed, y * 1.9 + 4) * 1.5; ty = t;
      const X = (P[j] = B[0] * tx + B[4] * ty + B[8] * tz + B[12]), Y = (P[j + 1] = B[1] * tx + B[5] * ty + B[9] * tz + B[13]), Z = (P[j + 2] = B[2] * tx + B[6] * ty + B[10] * tz + B[14]);
      pos[j] = I[0] * X + I[4] * Y + I[8] * Z + I[12]; pos[j + 1] = I[1] * X + I[5] * Y + I[9] * Z + I[13]; pos[j + 2] = I[2] * X + I[6] * Y + I[10] * Z + I[14]; mv[i] = 1; hit++; const k = Math.min(0.3, d * 2) * (0.4 + hot); if (D) D[i * 4] = Math.min(0.85, D[i * 4] + k * 0.35); if (W) W[i * 4 + 3] = Math.min(190, W[i * 4 + 3] + k * 70);
    }
    if (!hit) continue; any += hit; const a = s.g.attributes; a.position.needsUpdate = true; if (a.dmg) a.dmg.needsUpdate = true; if (a.pbr) a.pbr.needsUpdate = true; const n = normals(pos, s.index, { arr: a.normal.array, size: a.normal.itemSize, norm: a.normal.normalized }, mv, s.n); a.normal.array.set(n.arr); a.normal.needsUpdate = true; s.g.computeBoundingSphere(); s.g.computeBoundingBox();
  }
  return any;
}
// the solid shape becomes a handful of blocks, each as tall as the metal really is there
function cells(H, list, world, R, body, nx, nz, mass, groups) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of list) for (let j = 0; j < s.P.length; j += 3) for (let k = 0; k < 3; k++) { const v = s.P[j + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  if (hi[0] < lo[0]) return null; const N = nx * nz, y0 = new Float32Array(N).fill(1e9), y1 = new Float32Array(N).fill(-1e9), sx = (hi[0] - lo[0]) / nx || 1e-6, sz = (hi[2] - lo[2]) / nz || 1e-6;
  for (const s of list) for (let j = 0; j < s.P.length; j += 3) { const i = Math.min(nx - 1, ((s.P[j] - lo[0]) / sx) | 0) + nx * Math.min(nz - 1, ((s.P[j + 2] - lo[2]) / sz) | 0), y = s.P[j + 1]; if (y < y0[i]) y0[i] = y; if (y > y1[i]) y1[i] = y; }
  if (!H.cells) { H.cells = []; for (let i = 0; i < N; i++) { const c = world.createCollider(R.ColliderDesc.cuboid(0.1, 0.1, 0.1).setFriction(0.7).setRestitution(0.02).setCollisionGroups(groups), body); if (mass) c.setMass(mass / N); else c.setDensity(0); H.cells.push(c); } }
  for (let i = 0; i < N; i++) { const c = H.cells[i], on = y1[i] > y0[i]; c.setEnabled(on); if (!on) continue; const h = Math.max(0.025, (y1[i] - y0[i]) / 2 - 0.012); c.setHalfExtents({ x: Math.max(0.02, sx / 2), y: h, z: Math.max(0.02, sz / 2) }); c.setTranslationWrtParent({ x: lo[0] + sx * ((i % nx) + 0.5), y: (y0[i] + y1[i]) / 2, z: lo[2] + sz * (Math.floor(i / nx) + 0.5) }); }
  return new THREE.Box3(new V3(...lo), new V3(...hi));
}
const corners = (b, M, out) => { out.makeEmpty(); for (let k = 0; k < 8; k++) out.expandByPoint(_a.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).applyMatrix4(M)); return out; };
const poseOf = (body, out) => { const p = body.translation(), q = body.rotation(); return out.compose(_b.set(p.x, p.y, p.z), _q.set(q.x, q.y, q.z, q.w), _one); };

/* ---------- what things are made of ---------- */
// flat: bends and stays in one piece. burst: breaks up. rock: only the big machines can beat it
const wood = [0x8f6f45, 5], conc = [0x9a9b98, 7], STUFF = { crate: ['burst', wood], pallet: ['burst', wood], table: ['burst', wood], log: ['burst', [0x6b4b2c, 4]], tree: ['burst', [0x6b4b2c, 5]], piano: ['burst', [0x17181c, 7]], couch: ['flat'], block: ['burst', conc], barrier: ['burst', conc], boulder: ['rock', [0x5d5a57, 5]], cone: ['flat'], drum: ['flat'], stopsign: ['flat'], tire: ['flat', null, 0.12], cardboard: ['flat'], hay: ['flat', null, 0.14], beach: ['pop'], soccer: ['pop'], bowling: ['rock', [0x1b2a55, 4]], pin: ['burst', [0xeceae4, 4]], giant: ['pop'], wrecking: ['rock', [0x33363b, 0]], anvil: ['rock', [0x33363b, 0]], gold: ['rock', null, 0.12], goldbar: ['rock', null, 0.03] };
const TOUGH = { gold: 1, goldbar: 1, wrecking: 1, anvil: 1 };

export class Crush {
  // env: { world, R, damageOf, crash, removeProp, PROP_TPL, player, say }
  constructor(env) { this.env = env; this.mats = new Map(); this.seed = 0; }
  boundsOf(o) {      // in the body's own space
    if (o.bounds) return o.bounds; const b = new THREE.Box3(); if (o.sim) { o.root.updateMatrixWorld(true); const D = this.env.damageOf(o); D.inv.copy(o.root.matrixWorld).invert(); b.copy(D.full || (D.full = D.boxOf(o.root))); if (o.kind !== 'belaz') b.min.y = 0; }
    else for (const [x, y, z, a, c, d] of o.boxes || solidBoxes(o.key)) { b.expandByPoint(_a.set(x - a, y - c, z - d)); b.expandByPoint(_a.set(x + a, y + c, z + d)); } return (o.bounds = b);
  }
  // T: { M: world -> tool space, lim(x, z), low: lowest the face reaches, box: tool space box it can touch, push: how far it came since last time, strong, id }
  // returns how much is left between the face and the floor (0..1), or null if it is not touching
  touch(o, T) { const A = _m.multiplyMatrices(T.M, poseOf(o.sim ? o.sim.body : o.body, new M4())), b = corners(this.boundsOf(o), A, this.tb || (this.tb = new THREE.Box3())); return b.intersectsBox(T.box) && b.max.y > T.low + 0.004 ? { A: A.clone(), top: b.max.y, b: b.clone() } : null; }
  press(o, T, dt) {
    let h = this.touch(o, T); if (!h) return null;
    if (T.side) { const gap = h.b.min.y - 0.06, over = h.b.max.y - T.low; if (gap > 0.01 && over > 0) { const d = Math.min(gap, over + 0.01), b = o.sim ? o.sim.body : o.body, p = b.translation(), y = _a.setFromMatrixColumn(_m2.copy(T.M).invert(), 1); b.setTranslation({ x: p.x - y.x * d, y: p.y, z: p.z - y.z * d }, true); if (d >= over) return { left: 1, o }; h = this.touch(o, T); if (!h) return { left: 1, o }; } }      // there is still room: it slides, it does not crumple
    return o.sim ? this.vehicle(o, T, h, dt) : this.thing(o, T, h, dt); }
  vehicle(c, T, h, dt) {
    c.squeeze = 0.4; const { env } = this, D = env.damageOf(c), S = c.sim, belaz = c.kind === 'belaz', A = h.A; if (c.sim.tied) c.sim.untie?.(); D.pushed = (D.pushed || 0) + T.push; D.pt = (D.pt ?? 1) + dt; const full = D.tall || (D.tall = Math.max(0.5, D.full.max.y)), at = (b, L = {}) => { const t = corners(b, A, new THREE.Box3()); L.top = t.max.y; L.h = Math.max(0.05, t.max.y - t.min.y); t.getCenter(_a); L.lim = Math.min(T.lim(_a.x, _a.z), T.lim(_a.x, t.min.z), T.lim(_a.x, t.max.z)); L.k = L.lim === Infinity ? 0 : (L.top - L.lim) / L.h; return L; };
    // parts let go as the squeeze reaches them: wheels pop off, panels tear away or stay and go flat with the rest
    let shed = 0; for (const p of D.parts) { if (p.gone || shed > 1) continue; const q = at(p.kind === 'wheel' || !D.sq ? p.box : p.box, this.t1 || (this.t1 = {})); if (q.k <= 0.02) continue; if (p.kind === 'lamp') { if (q.k > 0.1) D.breakLamp(p, {}); continue; }
      if (p.at === undefined) p.at = p.kind === 'wheel' ? rnd(0.16, 0.42) : Math.random() < 0.62 ? rnd(0.15, 0.8) : 9; if (q.k > p.at) { D.detach(p, { s: rnd(3, 8), out: true }); shed++; } }
    for (const p of D.panes) { if (p.state > 1) continue; const q = at(p.box, this.t1 || (this.t1 = {})); if (q.k > 0.14) D.shatter(p, {}); else if (q.k > 0.015 && !p.state) D.crack(p, p.c); }
    if (!D.hid) D.hid = []; D.root.traverse((n) => { if (n.visible && /^(Steering_Wheel|steering|steeringwheel|ssc_wheel|fan|jet)/.test(n.name) && !n.isMesh) { n.getWorldPosition(_a).applyMatrix4(D.inv.copy(D.root.matrixWorld).invert()).applyMatrix4(A); if (_a.y > T.lim(_a.x, _a.z) - 0.1) { n.visible = false; D.hid.push(n); } } });
    if (D.pushed < 0.012 && D.pt < 0.09 && !T.now) return { left: 1, o: c }; const push = Math.min(0.25, D.pushed); D.pushed = 0; D.pt = 0;
    D.root.updateMatrixWorld(true); D.inv.copy(D.root.matrixWorld).invert(); D.sq = D.meshes().map((m) => ready(m, D.inv, D.C.L * (env.low ? 1.9 : 1.15), env.low ? 22000 : 52000, D.own));
    const moved = squash(D.sq, A, T.lim, push, { seed: (this.seed += 0.13), floor: T.floor, band: T.band ?? (belaz ? 1.1 : 0.4), wild: T.wild ?? 0.3 }); if (!moved) return { left: 1, o: c };
    if (!D.cells) { for (const k of S.shell) k.setEnabled(false); if (S.dump) { S.squashed = true; for (const k of S.dump.cols) k.setEnabled(false); } } const b = cells(D, D.sq, env.world, env.R, S.body, belaz ? 3 : 2, belaz ? 9 : 7, 0, 0x0001ffff); if (b) c.bounds = b; const mid = b.getCenter(new V3()), now = corners(b, A, new THREE.Box3()), left = clamp((now.max.y - now.min.y) / full, 0, 1);
    // what that did to it
    D.total = Math.max(D.total, Math.min(1, (1 - left) * 1.25)); if (D.C.engine) { const L = T.lim(..._a.set(...D.C.engine).applyMatrix4(A).toArray().filter((_, i) => i !== 1)); if (L < _a.y + 0.15) D.engine = Math.min(1, D.engine + push * 2.4); } if (left < 0.55) D.engine = 1; if (left < 0.75) c.ruined = true;
    const w = D.world(mid), k = Math.min(1, 0.25 + push * 4); env.crash.crunch(k, w, c); if (Math.random() < 0.5) env.crash.sparks(_b.set(w.x + rnd(-1.5, 1.5), w.y, w.z + rnd(-1.5, 1.5)), D.velocity(), 3 + 8 * k, 0.7); if (Math.random() < 0.3) env.crash.debris(w, D.velocity(), null, 2 + Math.round(4 * k), 'car', D.paint(), belaz ? 2.5 : 1); D.tell(); return { left, o: c };
  }
  thing(o, T, h, dt) {
    const { env } = this, P = PROPS[o.key], [how, look, thick] = STUFF[o.key] || ['flat'], b = o.body; if (P.fixed) return null; o.pushed = (o.pushed || 0) + T.push; o.pt = (o.pt ?? 1) + dt; const size = propSize(o.size ? { size: o.size } : P), tall = o.tall0 || (o.tall0 = Math.max(0.02, h.b.max.y - h.b.min.y)), L = T.lim(...(() => { h.b.getCenter(_a); return [clamp(_a.x, T.box.min.x + 0.01, T.box.max.x - 0.01), clamp(_a.z, T.box.min.z + 0.01, T.box.max.z - 0.01)]; })()); if (L === Infinity) return null; const room = L - Math.max(0, h.b.min.y), k = room / tall;
    if (how === 'rock' && !T.strong) return { left: 1, o, rigid: true }; if (TOUGH[o.key] && !T.strong) return { left: 1, o, rigid: true };
    if (how === 'pop') { if (k < 0.6) { const c = b.translation(); env.pop?.(c); env.crash.debris(c, { x: 0, y: 0, z: 0 }, null, 14, 'x', new THREE.Color(o.key === 'soccer' ? 0xf0f0f0 : 0xff4fc3), 1); env.removeProp(o); } return { left: k, o }; }
    if ((how === 'burst' || (how === 'rock' && look && look[1])) && k < (how === 'rock' ? 0.8 : 0.72)) { this.burst(o, look, size, P.mass); return { left: 0, o }; }
    if (how === 'burst') return { left: k, o }; if (room < (thick || 0) * 0.6 && how === 'rock') return { left: 0, o, rigid: true };
    if (o.pushed < 0.01 && o.pt < 0.07 && !T.now) return { left: k, o }; const push = Math.min(0.2, o.pushed); o.pushed = 0; o.pt = 0; const long = Math.max(...size), low = thick ? Math.min(thick, 0.4 * tall) : 0; if (low && L < low) return { left: low / tall, o, rigid: true };
    o.mesh.updateMatrixWorld(true); const inv = _m2.copy(o.mesh.matrixWorld).invert().clone(), list = []; o.own = o.own || []; o.mesh.traverse((m) => { if (m.isMesh && !m.userData.fx && !m.material.isShaderMaterial) list.push(ready(m, inv, clamp(long / 9, 0.05, 0.5), 9000, o.own)); });
    const moved = squash(list, h.A, T.lim, push, { seed: (this.seed += 0.13), band: long * 0.12, wild: 0.22, floor: T.floor }); if (!moved) return { left: k, o };
    if (!o.cells) { const old = []; for (let i = 0; i < b.numColliders(); i++) old.push(b.collider(i)); const nx = size[0] > 1.2 ? 2 : 1, nz = size[2] > 1.2 ? Math.min(4, Math.ceil(size[2] / 1.5)) : 1; o.grid = [nx, nz]; for (const c of old) env.world.removeCollider(c, false); o.fresh = null; }
    const bb = cells(o, list, env.world, env.R, b, ...o.grid, o.kg ?? P.mass, 0x0010ffff | 0x00010000); if (bb) { o.bounds = bb; const s = bb.getSize(new V3()), c = bb.getCenter(new V3()); o.size = s.toArray(); o.boxes = [[c.x, c.y, c.z, s.x / 2, s.y / 2, s.z / 2]]; o.flat = true; } b.wakeUp(); const w = b.translation(); if (how !== 'rock' && o.key !== 'cardboard' && o.key !== 'hay') { env.crash.crunch(Math.min(0.7, 0.15 + (o.kg ?? P.mass) / 1500), w, o); if (Math.random() < 0.3 && !/couch|cone|tire/.test(o.key)) env.crash.sparks(w, { x: 0, y: 0, z: 0 }, 4, 0.6); } return { left: k, o };
  }
  chunkMat(c) { let m = this.mats.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }); this.mats.set(c, m); } return m; }
  burst(o, [color, n], size, kg, away = 1) {      // breaks into real pieces, with dust and splinters
    const { env } = this, p = new V3().copy(o.body.translation()), q = new THREE.Quaternion().copy(o.body.rotation()), long = size.indexOf(Math.max(...size)); if (env.low) n = Math.min(n, 3);
    for (let i = 0; i < n; i++) { const s = size.map((v, j) => Math.max(0.05, v * (j === long ? 0.9 / Math.max(2, n / 2) : rnd(0.3, 0.5)))), g = new THREE.BoxGeometry(...s, 2, 2, 2), P = g.attributes.position; for (let j = 0; j < P.count; j++) { const x = P.getX(j), y = P.getY(j), z = P.getZ(j), m = 0.86 + 0.28 * noise3(x * 5 + i * 9, y * 5, z * 5); P.setXYZ(j, x * m, y * m, z * m); } g.computeVertexNormals(); const G = new THREE.Group(), me = new THREE.Mesh(g, this.chunkMat(color)); me.castShadow = me.receiveShadow = true; G.add(me); const at = new V3(...size.map((v) => rnd(-0.36, 0.36) * v)).applyQuaternion(q), pts = []; for (let j = 0; j < P.count; j++) pts.push(new V3().fromBufferAttribute(P, j)); const v = at.clone().multiplyScalar(2.2 * away); v.y = rnd(0, 1); env.crash.part({ mesh: G, pts, size: new V3(...s), kg: Math.max(1, kg / n), at: at.add(p), q: q.clone(), v, w: new V3(rnd(-3, 3), rnd(-3, 3), rnd(-3, 3)), wheel: 0, label: 'Broken piece' }); }
    env.crash.debris(p, { x: 0, y: 0, z: 0 }, null, 18, 'x', new THREE.Color(color), 1.2); env.dust?.(p, kg); env.crash.crunch(0.5, p, o); env.removeProp(o);
  }
  // tear pieces off: everything past the face is gone. Returns how much of it is left
  eat(c, T, h) {
    c.squeeze = 0.4;
    const D = this.env.damageOf(c), A = h.A.elements; D.root.updateMatrixWorld(true); D.inv.copy(D.root.matrixWorld).invert(); D.sq = D.meshes().map((m) => ready(m, D.inv, D.C.L * (this.env.low ? 2 : 1.3), this.env.low ? 20000 : 46000, D.own)); let all = 0, left = 0;
    for (const s of D.sq) { const I = s.index, P = s.P; let ch = false; s.all = s.all || I.length / 3; all += s.all; for (let t = 0; t < I.length; t += 3) { if (I[t] === I[t + 1]) continue; const j = I[t] * 3, x = P[j], y = P[j + 1], z = P[j + 2], tx = A[0] * x + A[4] * y + A[8] * z + A[12], ty = A[1] * x + A[5] * y + A[9] * z + A[13], tz = A[2] * x + A[6] * y + A[10] * z + A[14]; if (ty > T.lim(tx, tz) + (T.rough ?? 0.16) * noise3(tx * 2.4, tz * 2.4, ty)) { I[t + 1] = I[t + 2] = I[t]; ch = true; } else left++; } if (ch) s.g.index.needsUpdate = true; }
    if (!left) return 0; const keep = D.sq.map((s) => { const Q = [], I = s.index; for (let t = 0; t < I.length; t += 9) if (I[t] !== I[t + 1]) { const j = I[t] * 3; Q.push(s.P[j], s.P[j + 1], s.P[j + 2]); } return { P: Q }; }).filter((s) => s.P.length); if (!D.cells) for (const k of c.sim.shell) k.setEnabled(false); const b = keep.length && cells(D, keep, this.env.world, this.env.R, c.sim.body, 2, 7, 0, 0x0001ffff); if (b) c.bounds = b; c.ruined = true; D.engine = 1; D.total = Math.min(1, 1 - left / all + 0.2); return left / all;
  }
  static clean(D, world) { if (D.sim.dump) { D.sim.squashed = false; for (const k of D.sim.dump.cols) k.setEnabled(true); } if (D.cells) { for (const c of D.cells) world.removeCollider(c, false); D.cells = null; } D.sq = null; D.v.bounds = null; D.v.ruined = false; for (const n of D.hid || []) n.visible = true; D.hid = null; for (const p of D.parts) p.at = undefined; }
}

/* ---------- 360 tonnes on eight tyres ---------- */
// Small cars and objects do not stop it. Each tyre presses whatever is under its curve, and the truck rides up over what is left.
export class Giant {
  constructor(car, crush, env) {
    this.c = car; this.crush = crush; this.env = env; const { world, R } = env, T = car.sim.spec.tyre; this.pads = car.sim.spec.wheels.map(() => { const b = world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -400, 0)), c = world.createCollider(R.ColliderDesc.cuboid(T.w, 0.2, 1.2).setCollisionGroups(0x00200000), b); return { b, c, h: 0 }; });
    car.sim.pads = new Set(this.pads.map((p) => p.c.handle)); car.sim.padBodies = this.pads.map((p) => p.b); this.quiet = 1; this.M = new M4();
  }
  step(dt) {
    const S = this.c.sim, spec = S.spec, T = spec.tyre, body = S.body; if (S.frozen || this.c.held || S.tied) return; const { world, R, floor } = this.env, p = body.translation(), q = _q.set(...['x', 'y', 'z', 'w'].map((k) => body.rotation()[k])).clone(), v = Math.abs(S.v), up = new V3(0, 1, 0).applyQuaternion(q); this.quiet += dt;
    if (up.y < 0.6) { S.setSolid(true); return; } const reach = 15, inv = q.clone().invert(), near = this.env.things().filter((o) => { if (o === this.c || o.frozen || o.strap || o.held || o.isShip || o.falling || o.kind === 'belaz' || (o.key && PROPS[o.key].fixed)) return false; const t = (o.sim ? o.sim.body : o.body).translation(); if (Math.abs(t.x - p.x) > reach || Math.abs(t.z - p.z) > reach) return false; _a.set(t.x - p.x, t.y - p.y, t.z - p.z).applyQuaternion(inv); o.gl = _a.clone(); return !(_a.y > 3.4 || (_a.y > 3.0 && _a.z < 3)); });
    const f = new V3(0, 0, 1).applyQuaternion(q).setY(0).normalize(), side = new V3(0, 1, 0).cross(f), move = v > 0.25; let hot = false;
    const tool = (at, g, lim, box, now) => ({ M: new M4().makeBasis(side, new V3(0, 1, 0), f).setPosition(at.x, g, at.z).invert(), lim, low: 0.02, push: 0, box, floor: 0.012, wild: 0.2, now });
    // the big steel bumper: tall things are folded under it as it rolls on
    if (move && S.v > 0) { const at = _b.set(0, 0, 8.6).applyQuaternion(q).add(p).clone(), g = floor(at.x, at.z), t = tool(at, g, (x, z) => (Math.abs(x) < 4.7 && z > -4.4 && z < 1.6 ? 1.16 + Math.max(0, z - 0.1) * 3 : Infinity), new THREE.Box3(new V3(-4.7, 1.16, -4.4), new V3(4.7, 40, 1.4)), v > 6); for (const o of near) { if (o.gone || !o.sim) continue; if (this.crush.press(o, t, dt)) { hot = true; this.shove(o, f, 0.55, dt); } } }
    spec.wheels.forEach(([x, , z], i) => {
      const pad = this.pads[i]; if (S.lost && S.lost[i]) return this.drop(pad); const at = new V3(x, S.hubY(i), z).applyQuaternion(q).add(p), g = floor(at.x, at.z), hub = at.y - g, r = spec.radius; let rise = 0;
      if (near.length) {
        const sink = pad.h * 0.3 + 0.015, lim = (a, b) => (Math.abs(a) < T.w && Math.abs(b) < T.z ? Math.max(0.22, hub - sink - Math.sqrt(r * r - b * b)) : Infinity), t = tool(at, g, lim, new THREE.Box3(new V3(-T.w, 0.2, -T.z), new V3(T.w, hub + 0.6, T.z)), v > 5); let any = false;
        for (const o of near) { if (o.gone) continue; const h = this.crush.touch(o, t); if (!h) continue; any = hot = true; const res = move || o.ruined ? this.crush.press(o, t, dt) : { left: 1 }; if (res && !o.gone) this.shove(o, f, 0.35, dt, true); }
        // what is under the tyre now? The highest point the round tyre can rest on lifts it
        if (any || pad.h > 0.01) for (const a of [-0.8, 0.8]) for (const b of [-1.5, -1, -0.5, 0, 0.5, 1, 1.5]) { const o = new V3().copy(side).multiplyScalar(a).addScaledVector(f, b).add(at), hit = world.castRay(new R.Ray({ x: o.x, y: g + 1.5, z: o.z }, { x: 0, y: -1, z: 0 }), 1.6, true, undefined, undefined, undefined, body, (c) => { const k = c.parent(); return !!k && k.isDynamic(); }); if (hit) rise = Math.max(rise, 1.5 - hit.timeOfImpact - (r - Math.sqrt(r * r - b * b))); }
      }
      rise = Math.min(rise, 1.25); pad.h += clamp(rise - pad.h, -3.5 * dt, 3.5 * dt); if (pad.h < 0.015) this.drop(pad); else { pad.b.setTranslation({ x: at.x, y: g + pad.h - 0.2, z: at.z }, true); pad.b.setRotation({ x: 0, y: Math.sin(S.heading() / 2), z: 0, w: Math.cos(S.heading() / 2) }, true); pad.on = true; }
    });
    if (hot) { this.quiet = 0; if (v > 1) this.env.crash.felt(Math.min(4, 1 + v * 0.3)); } S.setSolid(!move && this.quiet > 0.6);
  }
  drop(pad) { pad.h = 0; if (pad.on) { pad.on = false; pad.b.setTranslation({ x: 0, y: -400, z: 0 }, true); } }
  shove(o, f, k, dt, pin) {      // caught under 90 tonnes: it hardly slides at all
    const b = o.sim ? o.sim.body : o.body, u = b.linvel(), w = b.angvel(), v = this.c.sim.v * (pin ? 0.06 : 0.28), e = 1 - Math.exp(-dt * (pin ? 16 : 7)); b.setLinvel({ x: u.x + (f.x * v - u.x) * e, y: Math.min(u.y, 0.2) - (pin ? 0.3 : 0), z: u.z + (f.z * v - u.z) * e }, true); b.setAngvel({ x: w.x * (1 - e), y: w.y * (1 - e), z: w.z * (1 - e) }, true);
  }
}
