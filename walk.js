// walk.js - getting out and walking. Outside you walk in the same physics as everything else. Inside an aircraft the rooms are a small physics world of their own,
// fixed to the aircraft, so the floor under your feet is rock steady even at 500 mph.
import * as THREE from 'three';
import { ORIGIN, WATER, PROPS, solidBoxes } from './sim.js';
import { bodyOf } from './cargo.js';
const V3 = THREE.Vector3, _v = new V3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), UP = new V3(0, 1, 0), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TALL = 1.8, EYE = 1.66, RAD = 0.27, HALF = 0.6;      // capsule: half its straight part

/* ---------- the rooms inside an aircraft ---------- */
export class Cabin {
  constructor(ship, R, rooms) {
    this.ship = ship; this.R = R; this.world = new R.World({ x: 0, y: 0, z: 0 }); this.doors = []; this.extra = []; this.rooms = rooms; const H = (this.H = ship.sim.spec.H); this.rampC = null; this.rampA = null;
    if (ship.kind === 'plane') this.plane(); else { for (const b of rooms.sol) b[0] === 'cyl' ? this.put(R.ColliderDesc.cylinder(b[4], b[5]).setTranslation(b[1], b[2], b[3])) : this.box(...b); for (const h of rooms.hull) this.put(R.ColliderDesc.convexHull(new Float32Array(h.flat()))); for (const d of rooms.doors) this.doors.push({ n: rooms.nodes[d.n], p: new V3(...d.p), ax: d.ax, k: 0, x: rooms.nodes[d.n].position.clone() }); }
    this.spawn = ship.kind === 'plane' ? { p: new V3(0, 5.34, 32.55), yaw: Math.PI } : { p: new V3(0, 15.62, 73.2), yaw: Math.PI }; this.seat = ship.kind === 'plane' ? new V3(0.3, 5.9, 33.4) : new V3(0.8, 16.4, 75.4);
    this.stop = this.box(0, H.floor + 3, H.back - 0.15, H.half + 0.4, 3.2, 0.1); this.world.step();
  }
  put(d) { return this.world.createCollider(d); }
  box(x, y, z, a, b, c) { return this.put(this.R.ColliderDesc.cuboid(Math.max(a, 0.01), Math.max(b, 0.01), Math.max(c, 0.01)).setTranslation(x, y, z)); }
  hull(p) { return this.put(this.R.ColliderDesc.convexHull(new Float32Array(p.flat()))); }
  plane() {
    const F = 4.15, D = 5.32, b = (...a) => this.box(...a); b(0, F - 0.1, 3.5, 2.5, 0.1, 20.6); for (const s of [1, -1]) { b(s * 2.62, 5.6, 3.5, 0.12, 1.5, 20.6); b(s * 1.6, 5.6, 24.12, 0.95, 1.5, 0.1); b(s * 0.72, 6, 25.2, 0.07, 2, 1.25); b(s * 1.5, 6.4, 26.4, 0.85, 1.2, 0.06); b(s * 2.38, 6.4, 28.7, 0.08, 1.2, 2.4); b(s * 1.42, 6.4, 31.0, 1.0, 1.2, 0.1); b(s * 1.95, 6.4, 32.6, 0.1, 1.2, 1.7); b(s * 1.45, 5.62, 34.2, 0.17, 0.25, 0.65); b(s * 0.58, 5.75, 33.72, 0.27, 0.45, 0.28); }
    b(0, 7.0, 3.5, 2.6, 0.1, 20.6); this.hull([-0.65, 0.65].flatMap((x) => [[x, F, 23.95], [x, D, 26.45], [x, F - 0.3, 23.95], [x, D - 0.3, 26.45]])); b(0, D - 0.1, 28.72, 2.4, 0.1, 2.32); b(0, D - 0.1, 33.1, 2.2, 0.1, 2.15); b(0, 7.6, 29, 2.4, 0.06, 2.6); b(0, 7.6, 33, 2, 0.06, 2); b(0, 7.45, 31, 0.5, 0.12, 0.1); b(0, 6, 35.0, 1.6, 0.8, 0.12); b(0, 5.5, 33.92, 0.24, 0.3, 1.02); b(-0.75, 5.75, 32.4, 0.24, 0.42, 0.24);
    b(1.76, 6.3, 28.9, 0.45, 1, 1.35); b(-1.76, 6.3, 28.8, 0.46, 1, 1.1); this.gate = b(0, D + 1, 31.0, 0.42, 1, 0.04);
  }
  // whatever is parked in the hold is solid to you too, and the ramp is there when it is down
  refresh(hold, air) {
    for (const c of this.extra) this.world.removeCollider(c, false); this.extra = []; const F = hold.frame(), qi = F.q.clone().invert(), H = this.H, C = this.R.ColliderDesc;
    for (const o of hold.on.map((x) => x).concat(hold.loose().filter((x) => hold.inside(hold.local(x, F))))) { const b = bodyOf(o), p = new V3().copy(o.strap ? o.strap.p : new V3().copy(b.translation()).sub(F.p).applyQuaternion(qi)), q = o.strap ? o.strap.q.clone() : qi.clone().multiply(_q.copy(b.rotation())), L = o.sim ? (o.bounds ? [[...o.bounds.getCenter(new V3()).toArray(), ...o.bounds.getSize(new V3()).multiplyScalar(0.5).toArray()]] : solidBoxes(o.kind)) : o.boxes || solidBoxes(o.key); for (const [x, y, z, a, c, d] of L) { _v.set(x, y, z).applyQuaternion(q).add(p); this.extra.push(this.put(C.cuboid(Math.max(a, 0.02), Math.max(c, 0.02), Math.max(d, 0.02)).setTranslation(_v.x, _v.y, _v.z).setRotation(q))); } }
    const r = this.ship.sim.ramp; if (r.pos > 0.9 && !air) { const a = r.a, L = H.len + H.toe, y = H.floor + Math.sin(a) * L, z = H.back - Math.cos(a) * L; this.extra.push(this.hull([-H.rw, H.rw].flatMap((x) => [[x, H.floor, H.back + 0.2], [x, H.floor - 0.4, H.back + 0.2], [x, y, z], [x, y - 0.4, z]]))); } this.stop.setEnabled(r.pos < 0.9 || air); this.world.step();
  }
  step(dt, me) {      // sliding doors open as you walk up
    if (this.gate) this.gate.setEnabled(!this.ship.door.open || this.ship.door.th < 0.9);
    for (const d of this.doors) { const near = me && d.p.distanceToSquared(me) < 5.8, was = d.k; d.k = clamp(d.k + (near ? 3.2 : -2.2) * dt, 0, 1); if (near && was === 0) d.said = true; const e = d.k * d.k * (3 - 2 * d.k) * 1.22; d.n.position.copy(d.x); d.n.position[d.ax === 'x' ? 'z' : 'x'] += e; }
  }
  inside(l) { const H = this.H; return l.y > H.floor - 0.7 && l.y < 25 && Math.abs(l.x) < H.half + 3 && l.z > H.back - 0.6 && l.z < 90; }
}

/* ---------- you ---------- */
export class Walker {
  // env: { scene, world, R, floor, keys, touch, isTouch, sfx, say, person }
  constructor(env) { this.env = env; this.on = false; this.cabin = null; this.p = new V3(); this.prev = new V3(); this.v = new V3(); this.yaw = 0; this.pitch = 0; this.vy = 0; this.view = 'first'; this.dist = 3.4; this.gait = 0; this.speed = 0; this.ground = true; this.k = 0; this.turn = 0; }
  dress(u) { this.fig = u.group; this.J = u.nodes; this.fig.visible = false; this.env.scene.add(this.fig); u.group.traverse((o) => { if (o.isMesh) o.frustumCulled = false; }); }
  ctl(world) { const c = world.createCharacterController(0.02); c.enableAutostep(0.38, 0.15, true); c.enableSnapToGround(0.35); c.setMaxSlopeClimbAngle(0.86); c.setMinSlopeSlideAngle(1.0); c.setApplyImpulsesToDynamicBodies(true); c.setCharacterMass(80); return c; }
  start(cabin, p, yaw) {
    this.stop(true); this.on = true; this.cabin = cabin; const w = cabin ? cabin.world : this.env.world, R = this.env.R; this.w = w; this.body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + HALF + RAD, p.z)); this.col = w.createCollider(R.ColliderDesc.capsule(HALF, RAD).setCollisionGroups(cabin ? 0xffffffff : 0x0080ffdf), this.body); this.cc = this.ctl(w); this.p.copy(p); this.prev.copy(p); this.yaw = yaw; this.pitch = 0; this.vy = 0; this.face = yaw; if (cabin) w.step();
  }
  stop(quiet) { if (!this.on) return; this.on = false; this.w.removeCharacterController(this.cc); this.w.removeRigidBody(this.body); if (this.fig) this.fig.visible = false; this.cabin?.step(1, null); if (!quiet) this.cabin = null; }
  // the same spot, seen from the other world
  cross(cabin) {
    const s = (cabin || this.cabin).ship, P = _v.copy(s.sim.pos).clone(), q = _q.copy(s.sim.rot).clone(), h = s.sim.heading(); let p, yaw; if (cabin) { p = this.p.clone().sub(P).applyQuaternion(q.clone().invert()); yaw = this.yaw - h; } else { p = this.p.clone().applyQuaternion(q).add(P); yaw = this.yaw + h; } const pit = this.pitch; this.start(cabin, p, yaw); this.pitch = pit;
  }
  worldPos(out = new V3(), up = 0) { out.copy(this.lp || this.p); out.y += up; if (this.cabin) { const r = this.cabin.ship.root; out.applyQuaternion(r.quaternion).add(r.position); } return out; }
  shift(dx, dz) { if (!this.on || this.cabin) return; for (const v of [this.p, this.prev]) { v.x -= dx; v.z -= dz; } if (this.lp) { this.lp.x -= dx; this.lp.z -= dz; } }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.35, 1.35); }
  jump() { if (this.ground && this.on) { this.vy = 4.3; this.ground = false; } }
  step(dt) {
    if (!this.on) return; const { keys: K, touch: T } = this.env, s = Math.sin(this.yaw), c = Math.cos(this.yaw); let f = (K.has('KeyW') || K.has('ArrowUp') ? 1 : 0) - (K.has('KeyS') || K.has('ArrowDown') ? 1 : 0) - (T.sy || 0), r = (K.has('KeyD') ? 1 : 0) - (K.has('KeyA') ? 1 : 0) + (T.sx || 0); this.yaw += ((K.has('ArrowLeft') ? 1 : 0) - (K.has('ArrowRight') ? 1 : 0)) * 2.2 * dt;
    const l = Math.max(1, Math.hypot(f, r)), run = K.has('ShiftLeft') || K.has('ShiftRight') || T.boost, sp = (run ? 7.2 : 3.4) / l; if (K.has('Space')) this.jump(); const tx = (s * f - c * r) * sp, tz = (c * f + s * r) * sp, e = 1 - Math.exp(-dt * (this.ground ? 13 : 3)); this.v.x += (tx - this.v.x) * e; this.v.z += (tz - this.v.z) * e;
    this.vy -= (this.cabin ? 11.5 : this.env.fall?.() ?? 11.5) * dt; const at = this.body.translation(), want = { x: this.v.x * dt, y: this.vy * dt, z: this.v.z * dt }; if (this.vy > 0) this.cc.disableSnapToGround(); else this.cc.enableSnapToGround(0.35); this.cc.computeColliderMovement(this.col, want, undefined, undefined, (k) => k.handle !== this.col.handle); const m = this.cc.computedMovement(); this.ground = this.cc.computedGrounded(); if (this.ground && this.vy < 0) this.vy = -0.6; if (this.vy > 0 && m.y < want.y * 0.5) this.vy = 0;
    this.prev.copy(this.p); let y = at.y + m.y; if (!this.cabin) { const g = this.env.floor(at.x + m.x, at.z + m.z) + HALF + RAD; if (y < g - 0.4) { y = g; this.vy = 0; this.ground = true; } } const n = { x: at.x + m.x, y, z: at.z + m.z }; this.body.setNextKinematicTranslation(n); if (this.cabin) this.body.setTranslation(n, true); this.p.set(n.x, n.y - HALF - RAD, n.z);
    this.speed = Math.hypot(m.x, m.z) / dt; if (this.speed > 0.4) { const a = Math.atan2(m.x, m.z), d = Math.atan2(Math.sin(a - this.face), Math.cos(a - this.face)); this.face += d * Math.min(1, dt * 9); } this.gait += this.speed * dt * (run ? 1.9 : 2.5); if (this.cabin) { this.cabin.step(dt, this.p); this.world2(dt); }
  }
  world2() { this.t = (this.t || 0) + 1; if (this.t % 2 === 0) this.w.step(); }
  pose(alpha, dt) {
    if (!this.on) return; this.lp = (this.lp || new V3()).lerpVectors(this.prev, this.p, this.cabin ? alpha : alpha); if (!this.fig) return; const F = this.fig, J = this.J, first = this.view === 'first'; F.visible = !first; if (first) return;
    this.worldPos(F.position); _q2.setFromAxisAngle(UP, this.face); if (this.cabin) F.quaternion.copy(this.cabin.ship.root.quaternion).multiply(_q2); else F.quaternion.copy(_q2);
    const k = (this.k += (Math.min(1, this.speed / 3) - this.k) * Math.min(1, dt * 9)), run = clamp((this.speed - 3.8) / 3, 0, 1), a = this.gait, A = (0.5 + 0.35 * run) * k; for (const [q, ph] of [['L', 0], ['R', Math.PI]]) { const w = Math.sin(a + ph); J['leg_' + q].rotation.x = -w * A; J['calf_' + q].rotation.x = Math.max(0.04, Math.cos(a + ph)) * (0.75 + 0.7 * run) * k; J['arm_' + q].rotation.x = w * A * 0.9; J['fore_' + q].rotation.x = -(0.16 + 0.2 * k + 0.95 * run); J['arm_' + q].rotation.z = (q === 'L' ? 1 : -1) * 0.05; } J.body.rotation.x = 0.06 * k + 0.14 * run; J.body.position.y = 0.95 + Math.abs(Math.cos(a)) * 0.035 * k; J.head.rotation.x = -this.pitch * 0.4; if (!this.ground) { J.leg_L.rotation.x = -0.5; J.calf_L.rotation.x = 0.8; }
  }
  camera(cam, dt) {      // first person: your eyes. Third person: over the shoulder, and never through a wall
    const bob = this.view === 'first' ? Math.abs(Math.sin(this.gait)) * 0.03 * Math.min(1, this.speed / 3) : 0, e = (this.lp || this.p).clone(); e.y += EYE + bob; const dir = new V3(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)); let at = e;
    if (this.view === 'third') { const back = dir.clone().multiplyScalar(-1), right = new V3(-Math.cos(this.yaw), 0, Math.sin(this.yaw)); e.addScaledVector(right, 0.35); const hit = this.w.castRay(new this.env.R.Ray(e, back), this.dist, true, undefined, undefined, undefined, this.body), d = hit ? Math.max(0.25, hit.timeOfImpact - 0.2) : this.dist; this.cd = Math.min(d, (this.cd ?? d) + dt * 6); at = e.clone().addScaledVector(back, this.cd); }
    const look = at.clone().add(dir), up = new V3(0, 1, 0); if (this.cabin) { const r = this.cabin.ship.root; at.applyQuaternion(r.quaternion).add(r.position); look.applyQuaternion(r.quaternion).add(r.position); up.applyQuaternion(r.quaternion); } else at.y = Math.max(at.y, this.env.floor(at.x, at.z) + 0.15);
    cam.position.copy(at); cam.up.copy(up); cam.lookAt(look);
  }
}
