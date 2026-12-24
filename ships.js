// ships.js - the models that fly or go supersonic: the 777, the Space Shuttle with its tank and boosters, ThrustSSC and the rocket
import * as THREE from 'three';
import { unpack } from './models.js';
import { Flyer, FLY } from './fly.js';
const M = (o) => new THREE.MeshStandardMaterial(o), D2 = THREE.DoubleSide;
export const loadScript = (src) => new Promise((ok, no) => { const e = document.createElement('script'); e.src = src; e.onload = ok; e.onerror = no; document.head.appendChild(e); });
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0x0b0d12, roughness: 0.04, transparent: true, opacity: 0.3, depthWrite: false, side: D2 });

/* ---------- flames ---------- */
const flameMat = (a, b) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: D2, uniforms: { k: { value: 0 }, t: { value: 0 }, s: { value: 1 }, A: { value: new THREE.Color(a) }, B: { value: new THREE.Color(b) } },
  vertexShader: `#include <common>
    #include <logdepthbuf_pars_vertex>
    varying float v; varying float f; uniform float t, s; void main(){ v = -position.z; vec3 p = position; p.xy *= 1.0 + 0.12 * sin(v * 14.0 - t * 40.0) * v; p.z *= s; vec4 q = vec4(p, 1.0); vec3 nn = vec3(position.xy, 0.0);
    #ifdef USE_INSTANCING
    q = instanceMatrix * q; nn = mat3(instanceMatrix) * nn;
    #endif
    vec4 mv = modelViewMatrix * q; vec3 n = normalize(normalMatrix * nn); f = abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv;
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: `#include <common>
    #include <logdepthbuf_pars_fragment>
    varying float v; varying float f; uniform float k, t; uniform vec3 A, B; void main(){
    #include <logdepthbuf_fragment>
    float d = 0.75 + 0.35 * sin(v * 26.0 - t * 30.0); vec3 c = mix(A, B, smoothstep(0.0, 0.7, v)) * d; gl_FragColor = vec4(c * k * pow(1.0 - v, 1.8) * f * f * 1.5, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }` });
function flame(r0, r1, len, a = 0x9fc8ff, b = 0xff7a28) {      // points back along -Z from its position
  const g = new THREE.CylinderGeometry(r0, r1, 1, 20, 8, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.5);
  const m = new THREE.Mesh(g, flameMat(a, b)); m.scale.z = len; m.visible = false; m.renderOrder = 4; m.frustumCulled = false;
  m.userData.set = (k, t) => { m.visible = k > 0.02; m.material.uniforms.k.value = Math.min(1.6, k); m.material.uniforms.t.value = t; m.scale.z = len * (0.35 + 0.65 * Math.min(1.3, k)) * (0.94 + 0.1 * Math.random()); };
  return m;
}

/* ---------- screens in the cockpits ---------- */
function screenTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (draw) draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { c, g, t }; }
// a map with a route on it, and a page of engine dials: painted once, shown on the spare screens
const mapPage = (g, w, h) => { g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1d5c46'; g.lineWidth = 2; for (const r of [0.22, 0.42, 0.62]) { g.beginPath(); g.arc(w / 2, h * 0.78, h * r, Math.PI, 0); g.stroke(); } g.strokeStyle = '#ff4fc3'; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h * 0.78); g.lineTo(w * 0.5, h * 0.5); g.lineTo(w * 0.68, h * 0.26); g.lineTo(w * 0.6, h * 0.08); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w / 2, h * 0.7); g.lineTo(w / 2 + 9, h * 0.84); g.lineTo(w / 2 - 9, h * 0.84); g.fill(); g.fillStyle = '#4dc3ff'; g.font = `bold ${h * 0.09}px Arial`; g.fillText('RWY 36', w * 0.05, h * 0.13); for (const [x, y] of [[0.3, 0.35], [0.75, 0.55], [0.2, 0.6]]) { g.fillRect(w * x, h * y, 5, 5); } };
const enginePage = (g, w, h) => { g.fillStyle = '#05080c'; g.fillRect(0, 0, w, h); g.lineWidth = 5; for (const [x, y, k, t] of [[0.27, 0.3, 0.7, 'N1'], [0.73, 0.3, 0.7, 'N1'], [0.27, 0.72, 0.45, 'EGT'], [0.73, 0.72, 0.45, 'EGT']]) { g.strokeStyle = '#2b333d'; g.beginPath(); g.arc(w * x, h * y, h * 0.15, 2.4, 6.9); g.stroke(); g.strokeStyle = '#4dff88'; g.beginPath(); g.arc(w * x, h * y, h * 0.15, 2.4, 2.4 + 4.5 * k); g.stroke(); g.fillStyle = '#dfe6ee'; g.font = `bold ${h * 0.085}px Arial`; g.textAlign = 'center'; g.fillText(t, w * x, h * y + h * 0.03); } };
let spare = null;
export function addScreens(group, list) {      // list: [x, y, z, width, height, tilt, page]
  spare = spare || [mapPage, enginePage].map((p) => new THREE.MeshBasicMaterial({ map: screenTex(256, 200, p).t, toneMapped: false }));
  for (const [x, y, z, w, h, rx, page] of list) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), spare[page]); m.position.set(x, y, z); m.rotation.set(rx, Math.PI, 0, 'YXZ'); group.add(m); }
}
function decal(text, w, h, color = '#1b2430', font = 'italic 900') { const { t } = screenTex(1024, Math.round(1024 * h / w), (g, W, H) => { g.fillStyle = color; let px = H * 0.82; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${font} ${px}px Arial, sans-serif`; px *= Math.min(1, W * 0.96 / g.measureText(text).width); g.font = `${font} ${px}px Arial, sans-serif`; g.fillText(text, W / 2, H * 0.53); }); return new THREE.Mesh(new THREE.PlaneGeometry(w, h), M({ map: t, transparent: true, roughness: 0.5, depthWrite: false })); }

/* ---------- cargo 777 ---------- */
export const TPL = {};
const WHEELS = { plane: (i) => (i < 3 ? 0.515 : 0.62), shuttle: (k) => (/^n/.test(k) ? 0.43 : 0.575) };
// fix something to a part, so it goes along when the part comes off
function hang(root, name, o) { const n = root.getObjectByName(name); root.updateMatrixWorld(true); if (n) n.attach(o); }
export async function buildPlane() {
  await loadScript('plane-data.js'); const { group: g, mats } = await unpack(window.PLANE_DATA); window.PLANE_DATA = null; mats.glass.opacity = 0.5;
  g.traverse((o) => { if (/^wheel_\d+$/.test(o.name)) o.userData.r = WHEELS.plane(+o.name.split('_')[1]); });
  for (const s of [1, -1]) { const d = decal('JTD AIR CARGO', 15, 1.25); d.position.set(s * 3.02, 7.05, 14); d.rotation.set(0, s * Math.PI / 2, 0); d.rotation.order = 'YXZ'; d.rotation.x = -0.36; d.renderOrder = 1; const q = d.geometry.attributes.position; g.add(d); const e = decal('JTD', 3.4, 1.7, '#ffffff'); e.position.set(s * 0.5, 15.1, -34.0); e.rotation.y = s * Math.PI / 2; e.renderOrder = 1; g.add(e); hang(g, 'fin', e); }
  addScreens(g, [[0.98, 6.04, 34.931, 0.3, 0.24, 0.122, 0], [0, 6.04, 34.931, 0.3, 0.24, 0.122, 1], [-0.98, 6.04, 34.931, 0.3, 0.24, 0.122, 0]]); const c = decal('', 0.1, 0.1);
  const spareOne = g.clone(true); TPL.plane = { copy: () => spareOne.clone(true), group: g, glass: mats.glass, mats, head: new THREE.Vector3(0.58, 6.86, 33.86), panels: [[0.58, 6.04, 34.931, 0.3, 0.24, 0.122], [-0.58, 6.04, 34.931, 0.3, 0.24, 0.122]] };
}

/* ---------- Lockheed CL-1201 ---------- */
export async function buildCL() {
  await loadScript('cl1201-data.js'); const d = window.CL1201_DATA; window.CL1201_DATA = null; const { group: g, mats, nodes } = await unpack(d); g.updateMatrixWorld(true);
  const mark = (text, w, h, x, y, z, ry, rx = 0, color = '#1b2430') => { const m = decal(text, w, h, color, 'bold'); m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ'); m.renderOrder = 1; return m; };
  for (const s of [1, -1]) { g.add(mark('U.S. AIR FORCE', 21, 2.0, s * 9.64, 19.55, 14, s * Math.PI / 2, -0.12)); nodes.fin.attach(mark('CL-1201', 7.5, 1.7, s * 1.52, 28.4, -66, s * Math.PI / 2)); const w = mark('USAF', 26, 8.5, s * -62, 20.75, -26, Math.PI, -Math.PI / 2); if (s > 0) nodes.wing_R.attach(w); else w.geometry.dispose(); }
  // 182 small jets: two wings and two banks, each drawn in one go
  const cone = new THREE.CylinderGeometry(0.95, 1.5, 1, 12, 5, true); cone.rotateX(Math.PI / 2); cone.translate(0, 0, -0.5); const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), M4 = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 13), sets = [];
  for (const [n, L] of [['wing_L', d.lift.map(([x, , b, z]) => [x, b - 0.25, z])], ['wing_R', d.lift.map(([x, , b, z]) => [-x, b - 0.25, z])], ['bank_L', d.bank.filter((b) => b[0] > 0).map(([, x, z]) => [x, 8.3, z])], ['bank_R', d.bank.filter((b) => b[0] < 0).map(([, x, z]) => [x, 8.3, z])]]) { const m = new THREE.InstancedMesh(cone, flameMat(0x33456e, 0x6a3312), L.length); L.forEach((p, i) => m.setMatrixAt(i, M4.compose(_vp.set(...p), q, S))); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.name = 'lift_' + n; m.userData.fx = true; nodes[n].attach(m); sets.push(m.name); }
  const spareCl = g.clone(true);
  TPL.cl = { copy: () => cargoShell(spareCl.clone(true)), group: g, glass: { opacity: 1 }, mats, head: new THREE.Vector3(1.25, 17.42, 75.75), panels: [[1.45, 16.64, 77.27, 0.5, 0.3, 0.367], [-1.45, 16.64, 77.27, 0.5, 0.3, 0.367]], lifts: sets };
}
// the cargo version from outside: the same aircraft, with the inner walls of the smaller hold taken out and its name on the side
function cargoShell(g) {
  const o = g.getObjectByName('root_body') || g.children.find((c) => c.isMesh && /body/.test(c.name)); if (o) {
    const q = o.geometry.clone(), P = q.attributes.position, I = q.index.array, keep = []; for (let i = 0; i < I.length; i += 3) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const a = I[i + k]; x = Math.max(x, Math.abs(P.getX(a))); y += P.getY(a) / 3; z += P.getZ(a) / 3; } if (x < 7.6 && y > 6.35 && y < 19.4 && z > -56.05 && z < 0.3) continue; keep.push(I[i], I[i + 1], I[i + 2]); } q.setIndex(keep); o.geometry = q; }
  for (const s of [1, -1]) { const m = decal('CARGO', 11, 2.6, '#1f3f86', 'bold'); m.position.set(s * 9.66, 12.6, -44); m.rotation.set(0, s * Math.PI / 2, 0, 'YXZ'); m.renderOrder = 1; g.add(m); } return g;
}
export async function buildRooms(cargo) { await loadScript(cargo ? 'clcargo-data.js' : 'clin-data.js'); const d = cargo ? window.CLCARGO_DATA : window.CLIN_DATA; window.CLIN_DATA = window.CLCARGO_DATA = null; const u = await unpack(d); return { group: u.group, nodes: u.nodes, sol: d.sol, hull: d.hull, doors: d.doors }; }
export async function buildPerson() { await loadScript('person-data.js'); const u = await unpack(window.PERSON_DATA); window.PERSON_DATA = null; return u; }
const _vp = new THREE.Vector3();

/* ---------- Space Shuttle ---------- */
export async function buildShuttle() {
  await loadScript('shuttle-data.js'); const S = window.SHUTTLE_DATA; window.SHUTTLE_DATA = null;
  const { group: g, mats } = await unpack(S.ship); mats.glass.opacity = 0.45; g.traverse((o) => { if (/^wheel_/.test(o.name)) o.userData.r = WHEELS.shuttle(o.name.slice(6)); });
  for (const s of [1, -1]) { const d = decal('TEST DRIVE', 6.4, 0.75); d.position.set(s * 2.735, 5.35, 1.5); d.rotation.y = s * Math.PI / 2; d.renderOrder = 1; g.add(d); }
  const L = []; [-1.22, -0.88, -0.54, -0.18, 0.18, 0.88, 1.22].forEach((x, i) => { L.push([x, 7.08, 12.972, 0.235, 0.16, 0.314, i % 2]); L.push([x, 6.84, 13.069, 0.235, 0.16, 0.314, (i + 1) % 2]); }); L.push([0.54, 6.84, 13.069, 0.235, 0.16, 0.314, 1]); addScreens(g, L);
  TPL.shuttle = { group: g, glass: mats.glass, mats, head: new THREE.Vector3(0.62, 7.66, 11.95), panels: [[0.54, 7.08, 12.972, 0.235, 0.16, 0.314]] };
  // the rocket on the second pad
  const r = (await unpack(S.rocket)).group, f = flame(1.1, 2.6, 34, 0xfff0c0, 0xff6a10); f.rotation.x = -Math.PI / 2; f.position.y = 0.9; r.add(f); r.userData.flame = f; TPL.rocket = r;
}
function buildStack() {      // the orange tank (46.9 m x 8.4 m) and two white boosters (45.5 m x 3.7 m), under the shuttle's belly
  const s = { tank: new THREE.Group(), srb: [new THREE.Group(), new THREE.Group()] };
  const lathe = (pts, mat, seg = 40) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
  const foam = document.createElement('canvas'); foam.width = foam.height = 256; const c = foam.getContext('2d'); c.fillStyle = '#b4622a'; c.fillRect(0, 0, 256, 256); for (let i = 0; i < 5000; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(255,190,120,0.09)' : 'rgba(80,30,0,0.09)'; c.fillRect(Math.random() * 256, Math.random() * 256, 5, 3); } const ft = new THREE.CanvasTexture(foam); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(4, 6);
  const orange = M({ map: ft, roughness: 0.9 }), white = M({ color: 0xe9ebee, roughness: 0.55 }), grey = M({ color: 0x4a4e55, roughness: 0.5, metalness: 0.4 });
  const nose = []; for (let i = 0; i <= 12; i++) { const a = i / 12; nose.push([4.2 * Math.cos(a * Math.PI / 2) ** 0.75, 14 + 15 * a]); }
  s.tank.add(lathe([[0, -18], [2.4, -17.6], [3.7, -16.4], [4.2, -14.6], [4.2, 14], ...nose, [0, 29.1]], orange)); s.tank.position.set(0, -2.1, 0);
  for (const [i, x] of [[0, 6.25], [1, -6.25]]) { const b = s.srb[i]; b.add(lathe([[0, -19.6], [2.5, -21.6], [2.2, -19], [1.86, -17.5], [1.86, 18.2], [1.3, 20.6], [0.5, 22.6], [0, 23.4]], white)); for (const z of [-14, -6, 2, 10, 17]) { const q = lathe([[1.87, z - 0.25], [1.92, z - 0.2], [1.92, z + 0.2], [1.87, z + 0.25]], grey); b.add(q); } b.position.set(x, -2.1, 0); const f = flame(1.7, 4.0, 52, 0xffe2a8, 0xff5a10); f.position.z = -21.5; b.add(f); b.userData.flame = f; }
  return s;
}

/* ---------- ThrustSSC: 16.5 m long, 3.7 m wide ---------- */
export async function buildSSC(carTPL) {
  await loadScript('ssc-data.js'); const { group: g, mats } = await unpack(window.SSC_DATA); window.SSC_DATA = null; mats.glass.opacity = 0.4;
  for (const s of [1, -1]) { const f = flame(0.42, 0.62, 9, 0x9fc0ff, 0xff7a30); f.name = 'jet' + (s > 0 ? 'L' : 'R'); f.position.set(s * 1.14, 1.27, -3.9); g.add(f); hang(g, s > 0 ? 'engine_L' : 'engine_R', f); const d = decal('THRUST SSC', 4.2, 0.52, '#ffffff'); d.position.set(s * 1.882, 1.3, 0.5); d.rotation.y = s * Math.PI / 2; d.renderOrder = 1; g.add(d); hang(g, s > 0 ? 'engine_L' : 'engine_R', d); }
  // the parachute that stops it
  const ch = chute(1.9, 13); ch.name = 'chute'; ch.position.set(0, 1.5, -8.3); ch.visible = false; g.add(ch);
  carTPL.ssc = { group: g, glass: mats.glass, mats, swNode: 'ssc_wheel', swAxis: new THREE.Vector3(0, Math.sin(0.244), -Math.cos(0.244)), swCenter: new THREE.Vector3(0, 1.42, 1.28), lock: 1.4, head: new THREE.Vector3(0, 1.84, 0.42), wheelNames: { FL: 'ssc_FL', FR: 'ssc_FR', RL: 'ssc_RL', RR: 'ssc_RR' } };
}
let clothT = null;
export function chute(r, len) {      // a striped canopy on lines, trailing along -Z
  const g = new THREE.Group(); clothT = clothT || (() => { const { c, g: x } = screenTex(256, 8, (q) => { for (let i = 0; i < 16; i++) { q.fillStyle = i % 2 ? '#f4f4f4' : '#ff4fc3'; q.fillRect(i * 16, 0, 16, 8); } }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const dm = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 10, 0, 6.283, 0, 1.45), M({ map: clothT, side: D2, roughness: 0.8 })); dm.rotation.x = -Math.PI / 2; dm.position.z = -len; dm.castShadow = true; g.add(dm);
  const lp = []; for (let i = 0; i < 12; i++) lp.push(0, 0, 0, Math.cos(i / 12 * 6.283) * r * 0.99, Math.sin(i / 12 * 6.283) * r * 0.99, -len); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xdddddd }))); return g;
}
export function poseSSC(car, dt, t) {
  const p = car.sscParts || (car.sscParts = Object.fromEntries(['fanL', 'fanR', 'jetL', 'jetR', 'chute'].map((n) => [n, car.root.getObjectByName(n)]))), s = car.sim, n1 = s.n1 || 0;
  if (!p.own) { p.own = true; for (const k of ['jetL', 'jetR']) { const f = flame(0.42, 0.62, 9, 0x9fc0ff, 0xff7a30); f.position.copy(p[k].position); const up = p[k].parent; up.remove(p[k]); up.add(f); p[k] = f; } }
  p.fanL.rotation.z = p.fanR.rotation.z = (p.a = ((p.a || 0) + dt * n1 * 60) % 6.283); const k = s.engine && !s.reverse ? Math.max(0, (n1 - 0.45) / 0.55) : 0; p.jetL.userData.set(k * 1.3, t); p.jetR.userData.set(k * 1.3, t);
  const c = s.chute || 0; p.chute.visible = c > 0.03; if (p.chute.visible) { p.chute.scale.set(0.25 + 0.75 * c, 0.25 + 0.75 * c, Math.max(0.1, c)); p.chute.rotation.set(Math.sin(t * 9) * 0.02, Math.sin(t * 7) * 0.02, 0); }
}

/* ---------- one plane or shuttle in the world ---------- */
const _q1 = new THREE.Quaternion(), _X = new THREE.Vector3(1, 0, 0);
export class Ship {
  constructor(kind, scene, world, RAPIER, pos, heading, another) {
    this.kind = kind; this.isShip = true; this.T = TPL[kind]; this.version = kind === 'cl' ? (another ? 'cargo' : 'crew') : null; this.sim = new Flyer(world, RAPIER, kind, pos, heading, this.version === 'cargo' ? 'clc' : kind); this.root = another ? this.T.copy() : this.T.group; scene.add(this.root); this.scene = scene;
    this.cargo = { roof: null, box: null }; this.doors = []; this.mats = {}; this.spin = 0; this.lightsOn = false; this.trip = 0;
    this.prevP = new THREE.Vector3(); this.prevQ = new THREE.Quaternion(); this.curP = new THREE.Vector3(); this.curQ = new THREE.Quaternion(); this.root.rotation.order = 'YXZ';
    const G = (n) => this.root.getObjectByName(n); this.n = Object.fromEntries(['gear_n_h', 'gear_l_h', 'gear_r_h', 'gear_m_h', 'door_n_h', 'door_m_h', 'yoke', 'yoke2', 'ramp', 'toe', 'fan_l', 'fan_r', 'cdoor'].map((k) => [k, G(k)])); this.wheels = []; this.root.traverse((o) => { if (/^wheel_\w+$/.test(o.name) && o.userData.r) this.wheels.push(o); }); this.gearY = {}; for (const k in this.n) if (this.n[k]) this.gearY[k] = this.n[k].position.y;
    this.jets = []; this.door = this.n.cdoor && { n: this.n.cdoor, open: false, th: 0 };
    if (kind === 'plane') for (const x of [9.72, -9.72]) { const f = flame(0.62, 1.5, 26); f.position.set(x, 2.9, 4.5); this.root.add(f); hang(this.root, x > 0 ? 'engine_L' : 'engine_R', f); this.jets.push(f); }
    else if (kind === 'cl') { [30, 15.6, -15.6, -30].forEach((x, i) => { const f = flame(2.3, 3.4, 46); f.position.set(x, 24.4, -63); this.root.add(f); hang(this.root, 'eng_' + i, f); this.jets.push(f); const a = flame(2.9, 5.2, 105, 0x7ea8ff, 0xff6a1c), c = flame(1.5, 0.5, 60, 0xe8f2ff, 0x8fb4ff); this.burners = this.burners || []; for (const o of [a, c]) { o.position.set(x, 24.4, -62.6); this.root.add(o); hang(this.root, 'eng_' + i, o); this.burners.push(o); } }); this.lifts = this.T.lifts.map(G); this.banks = [G('bank_L'), G('bank_R')]; this.bx = this.banks.map((b) => b.position.x); this.gears = ['gear_n', 'gear_l1', 'gear_l2', 'gear_l3', 'gear_r1', 'gear_r2', 'gear_r3'].map(G); this.gy = this.gears.map((g) => g.position.y); this.cfans = [0, 1, 2, 3].map((i) => G('cfan_' + i)); this.root.traverse((o) => { if (/^clw_/.test(o.name)) { o.userData.r = 1.2; this.wheels.push(o); } }); this.stack = null; }
    else { let ei = 0; for (const [x, y] of [[0, 7.6], [1.42, 5.25], [-1.42, 5.25]]) { const f = flame(1.0, 1.6, 24, 0xbfd8ff, 0x6fa0ff); f.position.set(x, y, -18.8); this.root.add(f); hang(this.root, 'ssme_' + ei++, f); this.jets.push(f); } this.stack = null; }
    { const S = screenTex(512, 400), mat = new THREE.MeshBasicMaterial({ map: S.t, toneMapped: false }); for (const [x, y, z, w, h, rx] of this.T.panels) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx, Math.PI, 0, 'YXZ'); this.root.add(m); } this.panel = S; }
    this.snap(); this.snap();
  }
  setStack(on) {
    if (on && !this.stack) { this.stack = buildStack(); this.root.add(this.stack.tank, ...this.stack.srb); }
    if (!on && this.stack) { this.root.remove(this.stack.tank, ...this.stack.srb); this.stack = null; }
  }
  drop(what) {      // let go of the boosters or the tank: they drift away on their own
    if (!this.stack) return []; const out = [], list = what === 'srb' ? this.stack.srb : [this.stack.tank];
    list.forEach((o, i) => { this.scene.attach(o); o.userData.flame?.userData.set(0, 0); out.push({ obj: o, side: what === 'srb' ? (i ? -1 : 1) : 0, t: 0 }); }); if (what === 'srb') this.stack.srb = []; else this.stack = null; return out;
  }
  snap() { this.prevP.copy(this.curP); this.prevQ.copy(this.curQ); const p = this.sim.pos, q = this.sim.rot; this.curP.set(p.x, p.y, p.z); this.curQ.set(q.x, q.y, q.z, q.w); }
  pose(alpha, dt, t) {
    this.root.position.lerpVectors(this.prevP, this.curP, alpha); this.root.quaternion.slerpQuaternions(this.prevQ, this.curQ, alpha);
    const s = this.sim, g = s.gearPos, a = 1 - g, N = this.n; this.spin += s.v * dt * (s.onGround ? 1 : 0.1);
    for (const w of this.wheels) w.quaternion.setFromAxisAngle(_X, this.spin / w.userData.r);
    const k = a * a * (3 - 2 * a);
    if (this.door) { const d = this.door; d.th += THREE.MathUtils.clamp((d.open ? 1.62 : 0) - d.th, -dt * 2.6, dt * 2.6); d.n.rotation.y = d.th; }
    if (this.kind === 'cl') this.poseCL(k, dt, t);
    else if (this.kind === 'plane') { N.gear_n_h.rotation.x = -k * 1.75; N.gear_n_h.rotation.y = s.onGround ? s.steer : 0; N.gear_l_h.rotation.z = -k * 1.5; N.gear_r_h.rotation.z = k * 1.5; N.gear_l_h.position.y = this.gearY.gear_l_h + k * 0.7; N.gear_r_h.position.y = this.gearY.gear_r_h + k * 0.7; N.gear_n_h.position.y = this.gearY.gear_n_h + k * 0.7; for (const q of ['gear_n_h', 'gear_l_h', 'gear_r_h']) N[q].visible = g > 0.01 && !this.damage?.gone(q); N.yoke.rotation.z = N.yoke2.rotation.z = -s.input.mx * 0.9; const f = (this.fa = ((this.fa || 0) + dt * (4 + s.n1 * 46) * (s.n1 > 0.01 ? 1 : 0)) % 6.283); N.fan_l.rotation.z = N.fan_r.rotation.z = f; N.ramp.rotation.x = s.ramp.a; N.toe.rotation.x = s.ramp.toe; N.toe.visible = s.ramp.pos > 0.02; }
    else { N.gear_n_h.rotation.x = -k * 1.6; N.gear_m_h.rotation.x = -k * 1.5; for (const q of ['gear_n_h', 'gear_m_h']) { N[q].visible = g > 0.02 && !this.damage?.gone(q); N[q].position.y = this.gearY[q] + k * 0.5; } for (const q of ['door_n_h', 'door_m_h']) { const o = Math.min(1, g * 2.5); N[q].visible = g > 0.01; N[q].scale.y = Math.max(0.03, o); } N.yoke.rotation.z = -s.input.mx * 0.35; N.yoke.rotation.x = s.input.my * 0.3; }
    const L = s.launch, burn = L ? (L.t > -6 ? 1 : 0) : s.engine ? Math.max(0, s.n1 - 0.2) / 0.8 : 0;
    this.jets.forEach((f) => f.userData.set(this.kind === 'cl' ? (s.engine ? Math.max(0, (s.n1 - 0.4) * 0.8) : 0) : this.kind === 'plane' ? s.boost * 1.3 : burn * (0.55 + 0.7 * s.boost) * (L && L.t < 0 ? Math.min(1, (L.t + 6) / 3) : 1), t));
    if (this.burners) this.burners.forEach((f) => f.userData.set(s.boost * (0.95 + 0.12 * Math.sin(t * 47 + f.position.x)), t));
    if (this.stack) for (const b of this.stack.srb) b.userData.flame.userData.set(L && L.t > 0 ? 1.4 : 0, t);
    this.damage?.pose(dt);
    if (this.panel && (this.pt = (this.pt || 0) + dt) > 0.12) { this.pt = 0; this.drawPanel(); }
  }
  // banks slide out, 182 jets light up, wheels go up, fans turn
  poseCL(k, dt, t) {
    const s = this.sim, b = s.bankPos, e = b * b * (3 - 2 * b), W = s.lift; this.banks.forEach((n, i) => (n.position.x = this.bx[i] - (1 - e) * 7.55 * (i ? -1 : 1))); const lit = W > 0.03 ? (0.35 + 0.85 * W) * (0.93 + 0.07 * Math.sin(t * 31)) : 0;
    this.lifts.forEach((m, i) => { const on = lit * (i > 1 ? (e > 0.8 ? 1 : 0) : 1); m.visible = on > 0.02; const u = m.material.uniforms; u.k.value = on; u.t.value = t + i; u.s.value = 0.35 + 0.75 * W + 0.05 * Math.random(); });
    this.gears.forEach((g, i) => { g.position.y = this.gy[i] + k * 4.2; g.visible = k < 0.72; g.scale.y = 1 - k * 0.45; }); this.fa = ((this.fa || 0) + dt * (s.n1 * 22)) % 6.283; for (const f of this.cfans) f.rotation.z = this.fa; const N = this.n; N.ramp.rotation.x = s.ramp.a; N.toe.rotation.x = s.ramp.toe; N.toe.visible = s.ramp.pos > 0.02;
  }
  drawPanel() {
    const { c, g, t } = this.panel, s = this.sim, f = s.forward(), u = s.up(), W = c.width, H = c.height, pitch = Math.asin(THREE.MathUtils.clamp(f.y, -1, 1)); g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H);
    const right = { x: -f.z, z: f.x }, bank = Math.atan2(u.x * right.x + u.z * right.z, u.y); g.save(); g.beginPath(); g.rect(116, 40, 280, 270); g.clip(); g.translate(256, 175); g.rotate(-bank); g.translate(0, pitch * 330); g.fillStyle = '#2f8fe0'; g.fillRect(-400, -800, 800, 800); g.fillStyle = '#8a5a2b'; g.fillRect(-400, 0, 800, 800); g.fillStyle = '#fff'; g.fillRect(-400, -2, 800, 4); for (let i = -6; i <= 6; i++) if (i) g.fillRect(-36, -i * 58 - 1, 72, 3); g.restore();
    g.fillStyle = '#ffd34d'; g.fillRect(170, 172, 48, 7); g.fillRect(294, 172, 48, 7); g.fillRect(251, 170, 10, 10); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#11161d'; g.fillRect(4, 146, 106, 58); g.fillRect(402, 146, 106, 58); g.fillStyle = '#fff'; g.font = 'bold 38px Arial'; g.fillText(Math.round(s.mph()), 57, 177); g.font = 'bold 30px Arial'; g.fillText(Math.round(s.height() * 3.281).toLocaleString(), 455, 177);
    g.fillStyle = '#4dff88'; g.font = 'bold 22px Arial'; g.fillText('MPH', 57, 126); g.fillText('FEET', 455, 126); g.fillText('POWER ' + Math.round(s.n1 * 100) + '%', 130, 352); g.fillStyle = s.gearPos > 0.95 ? '#4dff88' : s.gearPos < 0.05 ? '#8b93a3' : '#ffd34d'; g.fillText(s.gearPos > 0.95 ? 'GEAR DOWN' : s.gearPos < 0.05 ? 'GEAR UP' : 'GEAR MOVING', 376, 352); t.needsUpdate = true;
  }
  toggleCargo() {}
}

/* ---------- jet, rocket and wind sound, made from noise ---------- */
export function makeJets(ctx, out) {
  const nb = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = nb.getChannelData(0); let b0 = 0, b1 = 0, b2 = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.1; }
  for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[d.length - 4000 + i] * (1 - k); }
  const bus = ctx.createGain(); bus.gain.value = 0; const muf = ctx.createBiquadFilter(); muf.type = 'lowpass'; muf.frequency.value = 18000; bus.connect(muf); muf.connect(out);
  const band = (type, f, q, rate) => { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; s.loopEnd = nb.duration - 4000 / ctx.sampleRate; s.playbackRate.value = rate; const F = ctx.createBiquadFilter(); F.type = type; F.frequency.value = f; F.Q.value = q; const g = ctx.createGain(); g.gain.value = 0; s.connect(F); F.connect(g); g.connect(bus); s.start(0, Math.random() * 2); return { s, F, g }; };
  const rumble = band('lowpass', 140, 0.7, 0.55), roar = band('bandpass', 420, 0.6, 1), hiss = band('highpass', 1800, 0.5, 1.5), wind = band('bandpass', 700, 0.4, 1.2);
  const tones = [1, 1.51, 2.02].map((m, i) => { const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; const g = ctx.createGain(); g.gain.value = 0; o.connect(g); g.connect(bus); o.start(); return { o, g, m }; });
  const crackle = ctx.createWaveShaper(); const cu = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cu[i] = Math.tanh(x * 5); } crackle.curve = cu; const cg = ctx.createGain(); cg.gain.value = 0; const cs = band('lowpass', 260, 0.9, 0.8); cs.g.disconnect(); cs.g.connect(crackle); crackle.connect(cg); cg.connect(bus);
  return { bus, set(o) {      // n1: engine speed 0-1, boost, speed m/s, rocket 0-1, inside, vol, air: is there any air to carry it
    const t = ctx.currentTime, S = (p, v, k = 0.08) => p.setTargetAtTime(v, t, k), { n1, boost, v, rocket, inside, vol, air } = o, p = n1 * n1;
    S(bus.gain, vol, 0.1); S(muf.frequency, inside ? 1100 : 300 + 17000 * air, 0.12);
    S(rumble.g.gain, 0.5 * p + 0.5 * boost + 1.2 * rocket); S(rumble.F.frequency, 90 + 110 * n1 + 60 * boost); S(roar.g.gain, 0.65 * p + 0.55 * boost + 0.6 * rocket); S(roar.F.frequency, 240 + 520 * n1 + 200 * boost); S(hiss.g.gain, 0.12 * n1 + 0.16 * p + 0.12 * boost);
    const w = Math.min(1, v / 260) * air; S(wind.g.gain, 0.5 * w * w); S(wind.F.frequency, 350 + 900 * w);
    const f = 260 + 2300 * n1; tones.forEach((q, i) => { S(q.o.frequency, f * q.m, 0.05); S(q.g.gain, (n1 > 0.02 ? 1 : 0) * [0.03, 0.018, 0.01][i] * (0.4 + n1) * (1 - rocket)); });
    S(cs.g.gain, 1.5 * Math.max(rocket, boost * 0.5)); S(cg.gain, 0.16 * rocket + 0.05 * boost);
  } };
}
