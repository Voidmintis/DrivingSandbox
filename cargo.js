// cargo.js - what is on board the cargo 777. Parked with the ramp down, everything in the hold is loose and really there: drive it, push it, knock it over.
// The moment the plane moves (or the ramp shuts) it is strapped to the floor, exactly where it stands. Open the ramp in the air and it goes out of the back on parachutes.
import * as THREE from 'three';
import { groundY, WATER, PROPS } from './sim.js';
import { chute } from './ships.js';
const V = (o) => new THREE.Vector3(o.x, o.y, o.z), Q = (o) => new THREE.Quaternion(o.x, o.y, o.z, o.w);
export const bodyOf = (o) => (o.sim ? o.sim.body : o.body);
export const kgOf = (o) => (o.sim ? o.sim.spec.mass + (o.sim.cargoKg || 0) : o.kg ?? (o.key === 'tree') ? (o.kg ?? o.float.mass) : PROPS[o.key].mass);
export class Hold {
  constructor(ship, env) { this.ship = ship; this.env = env; this.H = ship.sim.spec.H; const H = this.H, big = H.half > 4; this.area = big ? [90, 90, 5.5, 45] : [32, 40, 3.5, 16]; this.on = []; this.chutes = []; this.scan = 0; this.kg = 0; this.next = 0; }
  frame() { const s = this.ship.sim; return { p: V(s.pos), q: Q(s.rot) }; }
  local(o, F = this.frame()) { const b = bodyOf(o), c = b.worldCom(); return V(c).sub(F.p).applyQuaternion(F.q.clone().invert()); }
  inside(l) { const HOLD = this.H; return Math.abs(l.x) < HOLD.half + 0.38 && l.y > HOLD.floor - 0.25 && l.y < HOLD.roof + 0.4 && l.z < HOLD.front + 0.4 && l.z > HOLD.back - HOLD.len && (l.z > HOLD.back || l.y > HOLD.floor + (HOLD.back - l.z) * Math.tan(this.ship.sim.ramp.a) - 0.6); }
  loose() { const { vehicles, props, player } = this.env; return vehicles.concat(props).filter((o) => (o !== player() || this.env.walking()) && !o.strap && !o.gone && !o.ai && !o.sim?.tied && !(o.key && PROPS[o.key].fixed) && !o.falling); }
  // anything standing on the plane, or on something that is
  resting(o, known) {
    const b = bodyOf(o), c = b.worldCom(), R = this.env.RAPIER, h = this.env.world.castRay(new R.Ray(c, { x: 0, y: -1, z: 0 }), 4, true, undefined, undefined, undefined, b); if (!h) return false;
    const p = h.collider.parent(); return !!p && (p.handle === this.ship.sim.body.handle || known.has(p.handle));
  }
  gather(which = 'all') {      // strap down whatever is on board
    const F = this.frame(), v = this.ship.sim.vel, all = this.loose().filter((o) => { const l = this.local(o, F); const A = this.area; return Math.abs(l.x) < A[0] && Math.abs(l.z) < A[1] && l.y > A[2] && l.y < A[3]; }), known = new Set(); let n = 0;
    const slow = (o) => { const w = bodyOf(o).linvel(); return Math.hypot(w.x - v.x, w.y - v.y, w.z - v.z) < 6; };
    for (const o of all) { const l = this.local(o, F); if (this.inside(l)) { known.add(bodyOf(o).handle); if (which !== 'top') { this.strap(o, false, F); n++; } } }
    if (which !== 'in') for (let k = 0; k < 4; k++) for (const o of all) if (!o.strap && !known.has(bodyOf(o).handle) && slow(o) && this.resting(o, known)) { known.add(bodyOf(o).handle); this.strap(o, true, F); n++; }
    return n;
  }
  strap(o, top, F = this.frame()) {
    const b = bodyOf(o), i = F.q.clone().invert(), h = b.translation(); if (o.frozen) return; o.strap = { hold: this, top, p: V(h).sub(F.p).applyQuaternion(i), q: i.multiply(Q(b.rotation())), v: 0 };
    b.setEnabled(false); if (o.sim) { o.sim.frozen = true; for (const t of [o.cargo.roof, o.cargo.box]) if (t) { t.sim.frozen = true; t.sim.body.setEnabled(false); } } this.on.push(o); this.count();
  }
  free(o, push = null) {      // let go: it keeps the speed of the plane
    const s = this.ship.sim, b = bodyOf(o), S = o.strap; if (!S) return; const F = this.frame(), p = S.p.clone().applyQuaternion(F.q), v = V(s.vel), w = V(s.body.angvel()), q = F.q.clone().multiply(S.q); v.add(w.clone().cross(p)); if (push) v.add(push.clone().applyQuaternion(F.q)); p.add(F.p); o.strap = null; this.on.splice(this.on.indexOf(o), 1);
    const put = (body, at) => { body.setEnabled(true); body.setTranslation(at, true); body.setRotation(q, true); body.setLinvel(v, true); body.setAngvel(w, true); }; put(b, p);
    if (o.sim) { o.sim.frozen = false; for (const t of [o.cargo.roof, o.cargo.box]) if (t) { t.sim.frozen = false; put(t.sim.body, V(t.sim.tied.at).applyQuaternion(q).add(p)); t.snap(); t.snap(); } } this.count();
  }
  freeAll(f = () => true) { for (const o of [...this.on]) if (f(o)) this.free(o); }
  forget(o) { const i = this.on.indexOf(o); if (i >= 0) { this.on.splice(i, 1); o.strap = null; this.count(); } this.chutes = this.chutes.filter((c) => c.o !== o || (this.env.scene.remove(c.mesh), false)); }
  count() { this.kg = this.on.reduce((a, o) => a + kgOf(o), 0); this.ship.sim.cargoKg = this.kg; }
  step(dt) {
    const HOLD = this.H, s = this.ship.sim, r = s.ramp; this.stepChutes(dt); if (s.frozen) return; if (s.wrecked) { if (this.on.length) { this.ship.sim.body.wakeUp(); this.freeAll(); } return; }      // a crash breaks the straps
    const v = Math.abs(s.v), moving = v > 0.8 || !s.onGround, open = r.pos > 0.55;
    this.scan -= dt;
    if (this.scan <= 0) {
      this.scan = 0.4; const F = this.frame(), aboard = open ? this.loose().filter((o) => this.inside(this.local(o, F))) : []; this.seen = aboard.length; this.seenKg = aboard.reduce((a, o) => a + kgOf(o), 0);
      if (moving && v < 45) this.gather(open && !s.onGround ? 'top' : 'all'); else if (!moving && !open) this.gather('in');
      if (!moving && v < 0.35) { if (open) this.freeAll((o) => !o.strap.top); this.freeAll((o) => o.strap.top); }
    }
    // air drop: one at a time, back along the floor, down the ramp and out
    if (!s.onGround && open && !s.wrecked && !s.space) {
      this.next -= dt; const list = this.on.filter((o) => !o.strap.top).sort((a, b) => a.strap.p.z - b.strap.p.z); if (this.next <= 0) { const o = list.find((q) => !q.strap.v); if (o) { o.strap.v = 1.5; this.next = 1.5; } }
      for (const o of list) if (o.strap.v) { const S = o.strap; S.v = Math.min(14, S.v + 6 * dt); S.p.z -= S.v * dt; if (S.p.z < HOLD.back) S.p.y -= S.v * dt * Math.tan(-r.a); if (S.p.z < HOLD.back - HOLD.len - 3) { this.free(o, new THREE.Vector3(0, -1, -S.v)); this.drop(o); this.env.say(this.on.some((q) => !q.strap.top) ? 'Cargo away!' : 'Cargo away! The hold is empty', 2); } }
    } else for (const o of this.on) o.strap.v = 0;
  }
  after() {      // strapped things sit exactly where they were put, whatever the plane does
    if (!this.on.length) return; const F = this.frame(), v = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const o of this.on) { const b = bodyOf(o); b.setTranslation(v.copy(o.strap.p).applyQuaternion(F.q).add(F.p), false); b.setRotation(q.copy(F.q).multiply(o.strap.q), false); }
  }
  drop(o) { const kg = kgOf(o), r = Math.min(9, 1.4 + Math.sqrt(kg) * 0.075), mesh = chute(r, r * 2.1); mesh.visible = false; this.env.scene.add(mesh); o.falling = true; this.chutes.push({ o, mesh, t: 0, kg, open: 0 }); this.env.sfx.thud(0.3); }
  stepChutes(dt) {
    for (let i = this.chutes.length - 1; i >= 0; i--) {
      const c = this.chutes[i], o = c.o, b = o.gone ? null : bodyOf(o); c.t += dt;
      if (!b) { this.env.scene.remove(c.mesh); this.chutes.splice(i, 1); continue; }
      const p = b.translation(), v = b.linvel(), g = Math.max(groundY(p.x, p.z), WATER), low = p.y - g; if (c.t > 0.7) c.open = Math.min(1, c.open + dt * 0.9);
      const k = 1 - Math.exp(-dt * 1.7 * c.open), fall = -8; b.setLinvel({ x: v.x * (1 - k * 0.7), y: v.y < fall ? v.y + (fall - v.y) * k : v.y, z: v.z * (1 - k * 0.7) }, true); const w = b.angvel(); b.setAngvel({ x: w.x * (1 - k), y: w.y * (1 - k), z: w.z * (1 - k) }, true);
      c.mesh.visible = c.open > 0.05; const up = new THREE.Vector3(-v.x * 0.05, 1, -v.z * 0.05).normalize(), com = b.worldCom(); c.mesh.position.set(com.x, com.y + 0.5, com.z); c.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), up); c.mesh.scale.set(c.open, c.open, 0.3 + 0.7 * c.open);
      const deep = !this.env.ground.has(p.x, p.z) && p.y < g + 1.2; if (deep) { b.setTranslation({ x: p.x, y: g + 1, z: p.z }, true); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); }
      if (deep || (low < 3.4 && c.t > 1 && v.y > -2.5) || c.t > 240) { o.falling = false; this.env.scene.remove(c.mesh); c.mesh.traverse((m) => m.geometry?.dispose()); this.chutes.splice(i, 1); }
    }
  }
  shift(dx, dz) { for (const c of this.chutes) { c.mesh.position.x -= dx; c.mesh.position.z -= dz; } }
}
