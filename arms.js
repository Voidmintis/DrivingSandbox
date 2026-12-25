// arms.js - picking a target, locking on, and missiles. A missile is a real thing in the world: it has a weight and a shape, it leaves the
// rail at the speed of the aircraft, steers with a limited turn, leaves smoke, and whatever it hits is bent, broken and thrown by the same rules as any crash.
import * as THREE from 'three';
import { PLACE, ORIGIN, WATER, PROPS, groundY, soft, isBridge } from './sim.js';
import { flame, ARMS } from './ships.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rnd = (a, b) => a + Math.random() * (b - a), STEP = 1 / 60;
const _u = new V3(), _a = new V3(), _b = new V3(), _c = new V3(), _q = new THREE.Quaternion(), Z = new V3(0, 0, 1);
const TYPES = {
  mshort: { L: 2.9, r: 0.066, kg: 86, go: 430, push: 260, burn: 2.4, turn: 2.7, bang: 0.85, drop: 0, name: 'Missile' },
  mlong: { L: 3.6, r: 0.089, kg: 152, go: 520, push: 240, burn: 3.2, turn: 2.3, bang: 1.1, drop: 0.22, name: 'Missile' },
  mfat: { L: 1.63, r: 0.089, kg: 47, go: 400, push: 190, burn: 2.6, turn: 2.0, bang: 1.0, drop: 0, name: 'Missile' },
};
const SIZE = { muscle: [0.7, 2.4], truck: [1.4, 3], devel: [0.6, 2.5], ssc: [1.3, 8], belaz: [3.6, 9], plane: [5.8, 30], cl: [14, 60], shuttle: [5, 16], f16: [2, 6], apache: [2, 6] };

// one long ribbon of smoke per missile. Every point remembers when it was made: it widens, drifts and fades from then on
const smokeMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { now: { value: 0 }, wide: { value: 1 } },
  vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    attribute vec3 dir; attribute vec3 k; uniform float now, wide; varying vec3 v; void main() {
    float a = max(0.0, now - k.y), w = wide * (0.16 + 0.62 * sqrt(a)); vec3 c = position + vec3(0.35 * a, 0.22 * a, 0.12 * a) + 0.16 * w * vec3(sin(k.z * 0.7), cos(k.z * 0.9), sin(k.z * 0.53 + 2.0)); vec4 mv = modelViewMatrix * vec4(c, 1.0); vec3 t = normalize(mat3(modelViewMatrix) * dir), s = normalize(cross(t, normalize(mv.xyz)) + vec3(0.0001)); mv.xyz += s * k.x * w; v = vec3(k.x, a, k.z); gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 v; float h(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
    void main() {
    #include <logdepthbuf_fragment>
    float e = 1.0 - v.x * v.x, q = n(vec2(v.z * 0.55, v.x * 1.6 + v.y * 0.25)) * 0.6 + n(vec2(v.z * 1.7, v.x * 3.4 - v.y * 0.4)) * 0.4, a = pow(e, 1.3) * smoothstep(0.12, 0.75, q + 0.28 * e) * (1.0 - smoothstep(2.2, 6.5, v.y)) * min(1.0, 0.45 + v.y * 5.0) * 0.9; if (a < 0.004) discard; float s = 0.72 + 0.26 * q - 0.12 * v.x; gl_FragColor = vec4(vec3(s, s, s * 1.02), a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
class Trail {
  constructor(scene, at, wide, low) {
    this.scene = scene; this.gap = low ? 7 : 3.5; this.n = 0; this.N = low ? 110 : 260; this.at = at.clone(); this.last = new V3(1e9, 0, 0); this.far = 0; const g = (this.g = new THREE.BufferGeometry()), N = this.N * 2; for (const k of ['position', 'dir', 'k']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage)); const I = []; for (let i = 0; i < this.N - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); g.setDrawRange(0, 0);
    this.m = new THREE.Mesh(g, smokeMat()); this.m.material.uniforms.wide.value = wide; this.m.position.copy(at); this.m.frustumCulled = false; this.m.renderOrder = 4; scene.add(this.m); this.end = 0;
  }
  add(p, now, force) {
    const l = _a.copy(p).sub(this.m.position), d = l.distanceTo(this.last); if (this.n >= this.N) return; const fresh = d >= this.gap || !this.n; const i = fresh ? this.n++ : this.n - 1, A = this.g.attributes; if (fresh && this.n > 1) { this.far += d; } const t = this.n > 1 ? _b.copy(l).sub(fresh ? this.last : _c.fromArray(A.position.array, Math.max(0, i - 1) * 6)).normalize() : _b.set(0, 0, 1);
    for (const s of [0, 1]) { const o = (i * 2 + s) * 3; l.toArray(A.position.array, o); t.toArray(A.dir.array, o); A.k.array[o] = s ? 1 : -1; A.k.array[o + 1] = now; A.k.array[o + 2] = this.far; } if (i === 1) for (const s of [0, 1]) t.toArray(A.dir.array, s * 3); if (fresh) this.last.copy(l); for (const k in A) A[k].needsUpdate = true; this.g.setDrawRange(0, Math.max(0, this.n - 1) * 6); this.end = now + 6.6;
  }
  drop() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
export class Arms {
  constructor(env) { this.env = env; this.fly = []; this.target = null; this.k = 0; this.locked = false; this.out = 0; this.cool = 0; this.note = null; this.t = 0; this.spots = []; this.list = []; this.trails = []; this.build(); }
  /* ---------- what can be a target ---------- */
  key(o) { return o.key || o.kind; }
  center(o, out = _a) {      // the middle of it, in the numbers used right now
    const at = o.frozen && o.at, b = o.sim ? o.sim.body : o.body, p = at ? { x: at.x - ORIGIN.x, y: at.y, z: at.z - ORIGIN.z } : b.translation(); out.set(p.x, p.y, p.z); if (o.sim) { const u = _q.copy(b.rotation()); _u.set(0, (SIZE[o.kind] || [1])[0], 0).applyQuaternion(u); out.add(_u); } return out;
  }
  radius(o) { const s = o.sim && SIZE[o.kind]; if (s) return s[1]; const P = PROPS[o.key]; return P ? clamp(P.size ? Math.hypot(...P.size) / 2 : Math.max(P.r || 0.4, (P.h || 0) / 2), 0.35, 12) : 0.8; }
  name(o) { return o.sim ? o.sim.spec.name : PROPS[o.key]?.label || 'Object'; }
  ok(o) { const E = this.env; if (!o || o.gone || o === E.player() || o.held || o.falling || o.strap || !!o.moon !== PLACE.moon && o.moon !== undefined) return false; if (o.sim) return !o.sim.space && !o.sim.launch?.t || (o.sim.launch && o.sim.launch.t < -100); return !!PROPS[o.key]?.cat && o.key !== 'pin'; }
  everything() { const E = this.env; return E.vehicles().concat(E.ships(), E.props()).filter((o) => this.ok(o)); }
  find(cone) {      // the ones in front, nearest to where you are pointing first
    const s = this.env.player(), S = s.sim.spec.arms, f = this.look(), p = s.root.position, out = []; for (const o of this.everything()) { const vis = (o.root || o.mesh).visible; if (!vis) continue; const c = this.center(o, _b), d = c.sub(p).length(); if (d > S.range || d < 6) continue; const a = c.divideScalar(d).angleTo(f); if (a > cone) continue; out.push({ o, d, a, score: a + d / S.range * 0.35 }); } return out.sort((x, y) => x.score - y.score);
  }
  look() { const f = this.env.player().sim.forward(); return new V3(f.x, f.y, f.z); }
  cycle() {      // the next one. Going past the last one starts again
    const S = this.env.player().sim.spec.arms, L = this.find(S.cone + (this.env.player().seat ? 0.5 : 0.25)); if (!L.length) { this.env.say('Nothing in front of you to target', 1.8); return this.drop(); } this.seen = this.seen || new Set(); let n = L.find((q) => !this.seen.has(q.o) && q.o !== this.target); if (!n) { this.seen.clear(); n = L.find((q) => q.o !== this.target) || L[0]; } this.pick(n.o);
  }
  pick(o) { if (!this.ok(o)) return; this.seen = this.seen || new Set(); this.seen.add(o); if (o !== this.target) { this.k = 0; this.locked = false; } this.target = o; this.out = 0; this.note = null; this.env.sfx.click(); }
  click(x, y, cam) {      // the thing under the pointer, if it can be a target
    const S = this.env.player().sim.spec.arms; let best = null, bd = 1e9; for (const o of this.everything()) { if (!(o.root || o.mesh).visible) continue; const c = this.center(o, _a), d = c.distanceTo(this.env.player().root.position); if (d > S.range || d < 5) continue; if (_b.copy(c).applyMatrix4(cam.matrixWorldInverse).z > 0) continue; const r = clamp(this.radius(o) / d / Math.tan(cam.fov * Math.PI / 360), 0.04, 0.5), q = c.project(cam), e = Math.hypot((q.x - x) * innerWidth / innerHeight, q.y - y); if (e < r + 0.03 && e < bd) { bd = e; best = o; } } if (best) this.pick(best); return !!best;
  }
  drop(why, bad) { if (this.target && why) { this.note = { text: why, t: 2.2, p: this.center(this.target, new V3()).clone(), bad }; } this.target = null; this.k = 0; this.locked = false; }
  sees(o) {      // is a hill in the way?
    const a = this.env.player().root.position, b = this.center(o, _b), n = 14; for (let i = 1; i < n; i++) { const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = a.y + 1.6 + (b.y - a.y - 1.6) * k; if (groundY(x, z) > y + 0.6) return false; } return true;
  }
  /* ---------- locking on ---------- */
  aim() {
    const E = this.env, s = E.player(), o = this.target, S = s.sim.spec.arms, gunner = !!s.seat; if (!o) return; if (!this.ok(o)) return this.drop(o.hitBy === 'us' ? 'Target destroyed' : 'Target lost', o.hitBy !== 'us'), E.say(o.hitBy === 'us' ? 'Target destroyed' : 'Target lost', 2);
    const c = this.center(o, _a), v = _b.copy(c).sub(s.root.position), d = v.length(); if (d > S.range * 1.15 || !(o.root || o.mesh).visible) { this.drop('Target lost', true); return E.say('Target lost · too far away', 2); }
    const a = v.divideScalar(d).angleTo(this.look()); this.dist = d; this.ang = a; if ((this.eyeT = (this.eyeT || 0) - STEP) < 0) { this.eyeT = 0.25; this.clear = this.sees(o); } const good = a < (S.cone + (gunner ? 0.55 : 0)) && this.clear, was = this.locked;
    this.k = clamp(this.k + (good ? STEP / (S.lock * (gunner ? 0.5 : 1)) : -STEP / 0.6), 0, 1); if (this.k >= 1) this.locked = true; if (this.k <= 0) this.locked = false; this.why = good ? '' : !this.clear ? 'Behind a hill' : 'Turn towards it';
    if (this.locked && !was) E.sfx.lock?.(); if (!this.locked && was) E.say('Lock lost · ' + (this.why || 'hold it in front of you').toLowerCase(), 1.8); if (!this.locked && good && (this.beepT = (this.beepT || 0) - STEP) < 0) { this.beepT = 0.26 - 0.16 * this.k; E.sfx.seek?.(this.k); }
    const l = _b.copy(c).sub(s.root.position).applyQuaternion(_q.copy(s.root.quaternion).invert()); s.aim = [Math.atan2(l.x, l.z), Math.atan2(l.y - 1.2, Math.hypot(l.x, l.z))];
  }
  /* ---------- launching ---------- */
  fire() {
    const E = this.env, s = E.player(), S = s.sim; if (!S.spec.arms || this.cool > 0) return; if (S.wrecked) return E.say('Not any more', 1.5); const m = s.take(); if (!m) { E.sfx.click(); return E.say(this.wait > 0 ? `No missiles left · new ones in ${Math.ceil(this.wait)} s` : 'No missiles left', 2); }
    const T = TYPES[m.name], f = new V3(0, 0, 1).applyQuaternion(m.q), v0 = S.vel, v = new V3(v0.x, v0.y, v0.z), g = new THREE.Group(), body = ARMS[m.name].clone(true); body.position.set(0, 0, 0); body.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } }); g.add(body); const fl = flame(T.r * 0.9, T.r * 2.2, 2.4, 0xfff0c8, 0xff7a20); fl.position.z = -T.L / 2; g.add(fl); g.position.copy(m.p); g.quaternion.copy(m.q); E.scene.add(g);
    if (T.drop) v.addScaledVector(new V3(0, -1, 0).applyQuaternion(m.q), 5.5).addScaledVector(new V3(1, 0, 0).applyQuaternion(m.q), m.side * 1.5); else v.addScaledVector(f, 26);
    const R = E.R, b = E.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(m.p.x, m.p.y, m.p.z).setRotation(m.q).setLinvel(v.x, v.y, v.z).setGravityScale(0).setCcdEnabled(true).setCanSleep(false)), c = E.world.createCollider(R.ColliderDesc.capsule(T.L / 2 - T.r * 2, T.r * 1.2).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }).setMass(T.kg).setFriction(0.3).setCollisionGroups(0x0010ffff), b); c.setEnabled(false); b.setAdditionalMass(T.kg, true);
    const M = { T, body: b, c, mesh: g, fl, v, from: s, target: this.locked && this.ok(this.target) ? this.target : null, t: 0, lit: false, top: Math.max(v.length() + 60, 0) + T.go, prev: m.p.clone(), cur: m.p.clone(), q: new THREE.Quaternion().copy(m.q), q0: new THREE.Quaternion().copy(m.q), near: 1e9 }; this.fly.push(M); this.cool = 0.32; E.sfx.launch?.(1); E.shake(0.14); if (!T.drop) this.light(M);
    if (!M.target) E.say(this.target ? 'Not locked · flying straight' : 'No target · flying straight', 1.6); if (!s.left) { this.wait = 20; E.say(M.target ? 'Last missile away · new ones in 20 s' : 'That was the last one · new ones in 20 s', 3); }
    // the far end has to be awake when it gets there
    if (M.target) this.wake(M.target);
  }
  light(M) { M.lit = true; const p = M.cur; for (let i = 0; i < (this.env.low ? 5 : 14); i++) { _a.set(rnd(-1, 1), rnd(-1, 1), rnd(-9, -3)).applyQuaternion(M.q); this.env.W.puff(p.x, p.y, p.z, M.from.sim.vel.x * 0.5 + _a.x, M.from.sim.vel.y * 0.5 + _a.y, M.from.sim.vel.z * 0.5 + _a.z, 1.3, 0.35, 2.4, 0.9, 0.9, 0.92, 0.5, -0.2, 0.8); } }
  wake(o, secs = 6) { const c = this.center(o, _c); this.spot(c.x + ORIGIN.x, c.z + ORIGIN.z, secs); }
  spot(x, z, secs) { const s = this.spots.find((q) => Math.hypot(q.x - x, q.z - z) < 25); if (s) { s.x = x; s.z = z; s.t = Math.max(s.t, secs); } else this.spots.push({ x, z, t: secs }); this.env.warm(x, z, secs + 1); }
  hot(x, z) { return this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < 95); }
  /* ---------- every step ---------- */
  step() {
    const E = this.env, s = E.player(), armed = !!s?.sim.spec.arms && !E.foot(); this.t += STEP; this.cool = Math.max(0, this.cool - STEP); for (let i = this.spots.length - 1; i >= 0; i--) { const q = this.spots[i]; q.t -= STEP; if (q.t <= 0) this.spots.splice(i, 1); else if (Math.floor(this.t * 4) !== Math.floor((this.t - STEP) * 4)) E.warm(q.x, q.z, q.t + 1); }
    if (this.wait > 0 && armed && !s.left) { this.wait -= STEP; if (this.wait <= 0) { s.reload(); E.sfx.beeps(); E.say('Missiles ready', 2); } }
    if (armed) this.aim(); else if (this.target) this.drop(); if (s?.aim && !this.target) s.aim = [0, 0];
    for (let i = this.fly.length - 1; i >= 0; i--) if (this.guide(this.fly[i])) this.fly.splice(i, 1);
  }
  guide(M) {
    const E = this.env, T = M.T, p = M.cur; M.t += STEP; if (M.t > 22) { this.end(M); E.W.blast(p.x, p.y, p.z, 0.25); return true; } if (!M.lit && M.t > T.drop) this.light(M); if (M.t > 0.4 && !M.c.isEnabled()) M.c.setEnabled(true);
    const sp = M.v.length(), burn = M.lit && M.t < T.burn + T.drop; let v2 = sp; if (burn) v2 = Math.min(M.top, sp + T.push * STEP); else if (M.lit) v2 = Math.max(120, sp - (4 + sp * sp * 9e-5) * STEP); else M.v.y -= (PLACE.moon ? 1.62 : 9.81) * STEP;
    const dir = M.lit ? _a.copy(M.v).normalize() : _a.set(0, 0, 1).applyQuaternion(M.q); let hitAt = null;
    if (M.target && !this.ok(M.target)) M.target = null;
    if (M.target && M.lit) {
      const o = M.target, c = this.center(o, _b), r = this.radius(o), d = c.distanceTo(p); if (d < 2600 || M.t % 0.5 < STEP) this.wake(o, 5); const ob = o.sim ? o.sim.body : o.body, ov = o.frozen ? { x: 0, y: 0, z: 0 } : ob.linvel(), tg = Math.min(4, d / Math.max(v2, 60)); const want = _c.set(c.x + ov.x * tg - p.x, c.y + ov.y * tg - p.y, c.z + ov.z * tg - p.z).normalize();
      const low = d > 160 ? groundY(p.x + dir.x * 90, p.z + dir.z * 90) + 9 - p.y : 0; if (low > 0) { want.y = Math.max(want.y, 0.12 + low * 0.02); want.normalize(); }      // lift over the ground on the way there
      const ang = dir.angleTo(want), most = T.turn * STEP * Math.min(1, M.t * 1.6 + 0.2); if (ang > 1e-4) { _q.setFromUnitVectors(dir, want); const k = Math.min(1, most / ang); dir.applyQuaternion(new THREE.Quaternion().slerp(_q, k)); }
      if (d < r + v2 * STEP * 1.6) { hitAt = { o, p: c.clone().addScaledVector(dir, -Math.min(r * 0.75, d)) }; const inv = d || 1, ray = new E.R.Ray({ x: p.x, y: p.y, z: p.z }, { x: (c.x - p.x) / inv, y: (c.y - p.y) / inv, z: (c.z - p.z) / inv }), h = E.world.castRay(ray, d + r, true, undefined, undefined, undefined, undefined, (k) => k.parent()?.handle === ob.handle); if (h) hitAt.p.set(p.x + ray.dir.x * h.timeOfImpact, p.y + ray.dir.y * h.timeOfImpact, p.z + ray.dir.z * h.timeOfImpact); }
      else { if (d > M.near + 25 && d < 220) M.miss = (M.miss || 0) + 1; M.near = Math.min(M.near, d); }
    }
    if (M.lit) M.v.copy(dir).multiplyScalar(v2);
    // anything in the way before the next step?
    if (!hitAt) { const L = M.v.length() * STEP + T.L / 2, n = _b.copy(M.v).normalize(), h = E.world.castRay(new E.R.Ray({ x: p.x, y: p.y, z: p.z }, { x: n.x, y: n.y, z: n.z }), L, true, undefined, undefined, undefined, M.body, (k) => { const b = k.parent(); return !(M.t < 0.6 && b && b.handle === M.from.sim.body.handle) && !(b && this.fly.some((m) => m.body.handle === b.handle)); }); if (h) { const b = h.collider.parent(); hitAt = { p: new V3(p.x + n.x * h.timeOfImpact, p.y + n.y * h.timeOfImpact, p.z + n.z * h.timeOfImpact), o: b && E.vehicles().concat(E.ships(), E.props()).find((o) => (o.sim ? o.sim.body : o.body).handle === b.handle) }; } }
    if (!hitAt) { const x = p.x + M.v.x * STEP, y = p.y + M.v.y * STEP, z = p.z + M.v.z * STEP, g = groundY(x, z), w = PLACE.moon ? -1e9 : WATER; if (y < Math.max(g, w) + 0.1) hitAt = { p: new V3(x, Math.max(g, w), z), wet: w > g }; }
    if (hitAt) { const dirv = M.v.clone().normalize(); this.end(M); this.burst(hitAt, dirv, T, M); return true; }
    if (M.lit) { _q.setFromUnitVectors(Z, _b.copy(M.v).normalize()); M.q.slerp(_q, Math.min(1, STEP * 14)); } const n = M.v.length(), k = n > 390 ? 390 / n : 1; M.body.setLinvel({ x: M.v.x * k, y: M.v.y * k, z: M.v.z * k }, true); M.body.setRotation(M.q, true); M.body.setAngvel({ x: 0, y: 0, z: 0 }, true); M.extra = 1 - k; return false;
  }
  after() {      // the physics library stops at 400 metres a second, so the rest is added here
    for (const M of this.fly) { M.prev.copy(M.cur); M.q0.copy(M.q); const p = M.body.translation(); if (M.extra > 0) M.body.setTranslation({ x: p.x + M.v.x * M.extra * STEP, y: p.y + M.v.y * M.extra * STEP, z: p.z + M.v.z * M.extra * STEP }, true); const q = M.body.translation(); M.cur.set(q.x, q.y, q.z); this.smoke(M); }
  }
  smoke(M) {
    if (!M.lit || M.t > M.T.burn + M.T.drop + 0.25) return; if (!M.tr) { M.tr = new Trail(this.env.scene, M.cur, M.T.bang * 1.05, this.env.low); this.trails.push(M.tr); } M.tr.add(_c.set(0, 0, -M.T.L / 2 - 0.4).applyQuaternion(M.q).add(M.cur).clone(), this.env.W.U.time.value);
  }
  pose(alpha, now) { for (let i = this.trails.length - 1; i >= 0; i--) { const t = this.trails[i]; t.m.material.uniforms.now.value = now; if (now > t.end) { t.drop(); this.trails.splice(i, 1); } } for (const M of this.fly) { M.mesh.position.lerpVectors(M.prev, M.cur, alpha); M.mesh.quaternion.slerpQuaternions(M.q0, M.q, alpha); M.fl.userData.set(M.lit && M.t < M.T.burn + M.T.drop ? 1.5 : 0, now); } }
  end(M) { this.env.world.removeRigidBody(M.body); this.env.scene.remove(M.mesh); M.mesh.traverse((o) => { if (o.isMesh && o.material.isShaderMaterial) { o.geometry.dispose(); o.material.dispose(); } }); M.done = true; }
  shift(dx, dz) { for (const t of this.trails) { t.m.position.x -= dx; t.m.position.z -= dz; } for (const M of this.fly) for (const v of [M.prev, M.cur, M.mesh.position]) { v.x -= dx; v.z -= dz; } if (this.note) { this.note.p.x -= dx; this.note.p.z -= dz; } }
  /* ---------- the bang ---------- */
  burst(H, dir, T, M) {
    const E = this.env, p = H.p, X = p.x + ORIGIN.x, Zz = p.z + ORIGIN.z, g = groundY(p.x, p.z), me = E.eye(), far = Math.hypot(p.x - me.x, p.y - me.y, p.z - me.z), loud = clamp(1 - far / 4500, 0, 1); this.spot(X, Zz, 14);
    if (H.wet) { E.W.splash(p.x, p.z, 9000, 60, dir.x * 8, dir.z * 8); E.sfx.boom(0.4 * loud); }
    else {
      // dig a small hole if there is earth right under it, and never through concrete floors or bridges
      const dig = p.y - g < 2.4 && (PLACE.moon || (g > WATER + 0.3 && !(Math.abs(X + 8) < 24 && isBridge(Zz)) && soft(X, Zz) > 0.6)); if (dig) { const R = rnd(2.1, 2.7) * T.bang; E.crater({ x: X, z: Zz, R, d: R * 0.36, a: Math.atan2(dir.x, dir.z), s: 1.12, fire: 0.9, wing: null }, M, { x: dir.x * 40, y: 0, z: dir.z * 40 }); } else { E.W.blast(p.x, p.y - 1.5, p.z, 0.75 * T.bang); E.sfx.boom((0.35 + 0.4 * T.bang) * loud); }
      for (let i = 0; i < (E.low ? 5 : 16); i++) E.W.puff(p.x + rnd(-1, 1), p.y + rnd(0, 1.5), p.z + rnd(-1, 1), rnd(-7, 7), rnd(1, 9), rnd(-7, 7), rnd(1.6, 3), 1.6, 7, 0.16, 0.155, 0.15, 0.5, -0.7, 1.2);
    }
    E.shake(clamp(1 - far / 260, 0, 1) * 0.8); if (E.on()) E.crash.sparks(p, { x: 0, y: 0, z: 0 }, 26, 2.2); if (H.o) this.hurt(H.o, p, dir, T.bang, true, M);
    for (const o of E.vehicles().concat(E.ships(), E.props())) { if (o === H.o || o.gone || o.held || o.strap || o.frozen || o.sim?.space || o.sim?.launch) continue; const c = this.center(o, _a), d = Math.max(0, c.distanceTo(p) - this.radius(o) * 0.8), R = 11 * T.bang; if (d > R) continue; this.hurt(o, p, c.clone().sub(p).add(_b.set(0, 0.5, 0)).normalize(), T.bang * (1 - d / R) * 0.6, false, M); }
  }
  hurt(o, p, dir, k, direct, M) {
    const E = this.env; const b = o.sim ? o.sim.body : o.body; if (M.from === E.player()) o.hitBy = 'us';
    if (o.sim) {
      const S = o.sim, m = S.spec.mass, big = m > 60000, q = _q.copy(b.rotation()).clone().invert(), t = b.translation(), l = new V3(p.x - t.x, p.y - t.y, p.z - t.z).applyQuaternion(q), n = dir.clone().applyQuaternion(q), s = (o.isShip ? (big ? 17 : 26) : o.kind === 'belaz' ? 26 : 24) * k; const sz = SIZE[o.kind] || [1, 3]; l.clampLength(0, sz[1] * 1.3);
      if (E.on()) { const D = E.damageOf(o); D.strike({ c: l, n, s, half: new V3(0.4, 0.35, 0.4), v0: new V3(dir.x, dir.y, dir.z).multiplyScalar(12) }); if (direct && !o.isShip && o.kind !== 'belaz') { D.strike({ c: l.clone().multiplyScalar(0.4), n, s: s * 0.55, half: new V3(0.6, 0.4, 0.8), v0: new V3(dir.x, 0.6, dir.z).multiplyScalar(10) }); D.engine = 1; } else if (!o.isShip) D.engine = Math.min(1, D.engine + 0.35 * k); D.total = Math.min(1, D.total + (o.isShip ? (big ? 0.1 : 0.7) : o.kind === 'belaz' ? 0.3 : 0.55) * k); D.tell(); if (!o.isShip && D.engine > 0.96 && !o.ai) S.engine = false; if (o.ai && D.engine > 0.6) S.dead = true; }
      if (o.isShip && !o.frozen) S.hurt(({ f16: 1.3, apache: 1.3, plane: 0.34, shuttle: 0.45, cl: 0.07 }[o.kind] || 0.3) * k, 12, Math.abs(S.v || 0), 0);
      if (!o.frozen) { const J = clamp(16000 / (m + 1200), 0.02, 7.5) * k, w = b.angvel(), lv = b.linvel(); b.setLinvel({ x: lv.x + dir.x * J * 0.8, y: lv.y + Math.max(0.55, dir.y) * J, z: lv.z + dir.z * J * 0.8 }, true); const r = 14 / (1 + m / 700) * k; b.setAngvel({ x: w.x + rnd(-1, 1) * r + dir.z * r, y: w.y + rnd(-1, 1) * r, z: w.z + rnd(-1, 1) * r - dir.x * r }, true); if (S.pre) S.pre = null; }
      if (direct && o === this.target && (S.wrecked || !o.isShip && o.kind !== 'belaz' || !big && o.kind !== 'belaz')) { this.drop('Target destroyed'); E.say('Target destroyed', 2); } else if (direct && M.from === E.player()) E.say(`Hit · ${this.name(o)}`, 1.8);
      return;
    }
    const m = b.mass(), P = PROPS[o.key]; if (direct && P && o.key !== 'potty' && (m < 420 || /crate|cardboard|pallet|barrier|cone|table|couch|sofa|barrel/.test(o.key)) && !P.fixed) {      // small and light: there is nothing left of it
      E.crash.debris(p, new V3(dir.x * 6, 4, dir.z * 6), null, E.low ? 24 : 60, 'x', E.colorOf(o), clamp(1 + this.radius(o), 1, 3)); const t = o === this.target; if (t) this.drop('Target destroyed'); E.say(t ? 'Target destroyed' : `Hit · ${this.name(o)}`, 2); return E.remove(o);
    }
    if (!o.frozen && !P?.fixed) { const J = clamp(9000 / (m + 500), 0.05, 15) * k, lv = b.linvel(), r = clamp(3000 / (m + 200), 0.1, 9) * k; b.setLinvel({ x: lv.x + dir.x * J, y: lv.y + Math.max(0.5, dir.y) * J, z: lv.z + dir.z * J }, true); b.setAngvel({ x: rnd(-r, r), y: rnd(-r, r), z: rnd(-r, r) }, true); }
    if (direct && E.on()) { E.crash.debris(p, new V3(0, 4, 0), null, 16, 'x', E.colorOf(o), 1.4); if (M.from === E.player()) E.say(`Hit · ${this.name(o)}`, 1.6); }
  }
  /* ---------- the marks on the screen ---------- */
  build() {
    const e = (this.el = document.createElement('div')); e.id = 'aim'; e.innerHTML = '<div class="nose"></div><div class="tg" hidden><svg viewBox="0 0 100 100" aria-hidden="true"><path class="br" d="M4 26V4h22M74 4h22v22M96 74v22H74M26 96H4V74"/><circle class="ring" cx="50" cy="50" r="45" pathLength="1"/><path class="dm" d="M50 24 76 50 50 76 24 50z"/></svg><div class="lb"><b></b><span></span></div></div><div class="ar" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l8 15H4z"/></svg></div>'; for (let i = 0; i < 10; i++) { const d = document.createElement('i'); d.className = 'c'; e.appendChild(d); }
    (document.getElementById('stage') || document.body).after(e); const Q = (s) => e.querySelector(s); this.ui = { nose: Q('.nose'), tg: Q('.tg'), svg: Q('.tg svg'), ring: Q('.ring'), b: Q('.lb b'), s: Q('.lb span'), ar: Q('.ar'), c: [...e.querySelectorAll('.c')] }; e.hidden = true;
  }
  far(d) { const ft = d * 3.281; return ft < 2600 ? Math.round(ft / 10) * 10 + ' ft' : (ft / 5280).toFixed(1) + ' mi'; }
  draw(cam, dt, on) {
    const U = this.ui, E = this.env, s = E.player(); if (this.el.hidden === on) this.el.hidden = !on; if (!on) { return; } const W = innerWidth, H = innerHeight, S = s.sim.spec.arms; cam.updateMatrixWorld();
    const put = (e, v) => { e.style.transform = `translate(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px)`; }, proj = (w) => { const q = _c.copy(w).project(cam), behind = _b.copy(w).applyMatrix4(cam.matrixWorldInverse).z > 0; return { x: (q.x * 0.5 + 0.5) * W, y: (0.5 - q.y * 0.5) * H, behind, in: !behind && Math.abs(q.x) < 0.96 && Math.abs(q.y) < 0.94 }; };
    // where the nose points
    { const n = proj(_a.copy(s.root.position).addScaledVector(this.look(), 900).add(_b.set(0, 2, 0))); U.nose.hidden = !n.in || s.sim.spec.heli && s.sim.onGround || s.sim.onGround; if (n.in) put(U.nose, n); }
    if ((this.scanT = (this.scanT || 0) - dt) < 0) { this.scanT = 0.3; this.list = this.find(S.cone + 0.35).slice(0, 10); const r = s.root.quaternion, inv = new THREE.Quaternion().copy(r).invert(), all = this.everything().filter((o) => (o.root || o.mesh).visible); let R = 2500; if (this.target) R = clamp(this.dist * 1.25, 800, S.range); s.scope = { range: R, lock: this.locked, name: this.target ? this.name(this.target) : '', dist: this.target ? this.far(this.dist || 0) : '', list: all.map((o) => { const l = this.center(o, _a).sub(s.root.position).applyQuaternion(inv); return [l.x, l.z, o === this.target]; }).filter((q) => q[1] > -400 && Math.hypot(q[0], q[1]) < R * 1.1).slice(0, 40) }; }
    let i = 0; for (const q of this.list) { if (q.o === this.target || !this.ok(q.o) || i >= 10) continue; const v = proj(this.center(q.o, _a)); if (!v.in) continue; const e = U.c[i++]; e.hidden = false; put(e, v); } for (; i < 10; i++) U.c[i].hidden = true;
    const o = this.target; if (!o) { U.ar.hidden = true; if (this.note && (this.note.t -= dt) > 0) { const v = proj(_a.copy(this.note.p)); U.tg.hidden = !v.in; U.tg.className = 'tg end' + (this.note.bad ? ' bad' : ''); put(U.tg, v); U.svg.style.width = U.svg.style.height = '54px'; U.svg.style.margin = '-27px'; U.b.textContent = this.note.text; U.s.textContent = ''; } else { U.tg.hidden = true; this.note = null; } return; }
    const c = this.center(o, _a), v = proj(c), size = clamp(this.radius(o) * 2.3 / Math.max(1, cam.getWorldPosition(_b).distanceTo(c)) / Math.tan(cam.fov * Math.PI / 360) * H / 2, 38, 210); U.tg.hidden = !v.in; U.ar.hidden = v.in;
    if (v.in) { put(U.tg, v); const z = size * (1 + (this.locked ? 0 : 0.35 * (1 - this.k))); U.svg.style.width = U.svg.style.height = z.toFixed(0) + 'px'; U.svg.style.margin = (-z / 2).toFixed(0) + 'px'; U.tg.className = 'tg' + (this.locked ? ' lock' : this.k > 0.02 ? ' seek' : ''); U.ring.style.strokeDashoffset = 1 - this.k; const t = this.name(o); if (U.b.textContent !== t) U.b.textContent = t; const u = (this.locked ? 'Locked' : this.why ? this.why : 'Locking') + ' · ' + this.far(this.dist || 0); if (U.s.textContent !== u) U.s.textContent = u; U.tg.style.setProperty('--h', z / 2 + 'px'); }
    else { let x = v.x - W / 2, y = v.y - H / 2; if (v.behind) { x = -x; y = Math.abs(y) + H * 0.3; } const a = Math.atan2(y, x), r = Math.min(W, H) * 0.36; U.ar.style.transform = `translate(${(W / 2 + Math.cos(a) * r).toFixed(0)}px, ${(H / 2 + Math.sin(a) * r).toFixed(0)}px) rotate(${(a + Math.PI / 2).toFixed(2)}rad)`; U.ar.className = 'ar' + (this.locked ? ' lock' : ''); }
  }
}
