// models.js - unpacks the game's own models. They are made by the scripts in /models (Blender does the bevels and baked shading).
import * as THREE from 'three';
const bytes = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
export async function image(b64, type = 'image/jpeg') {
  const blob = new Blob([bytes(b64)], { type }); try { return await createImageBitmap(blob, { imageOrientation: 'none' }); } catch (_) { const i = new Image(); i.src = `data:${type};base64,` + b64; await i.decode(); return i; }
}
const C = (h) => new THREE.Color(h);
const NOISE = `float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float bare(vec4 d){ if (d.x < 0.004) return 0.0; vec3 q = d.yzw; float n = n3(q * 8.0) * 0.5 + n3(q * 26.0) * 0.28 + n3(vec3(q.x * 5.0, q.y * 85.0, q.z * 5.0)) * 0.22; return smoothstep(1.0 - d.x * 0.85, 1.14 - d.x * 0.85, n + d.x * 0.18); }`;
// paint that can be scraped down to primer and bare metal. dmg: how much, and where on the car it was
export function scuff(m) {
  m.customProgramCacheKey = () => 'scuff'; m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 dmg; varying vec4 vDmg;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvDmg = dmg;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vDmg;\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat bk = bare(vDmg); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.3 * min(1.0, vDmg.x)), mix(vec3(0.2, 0.205, 0.215), vec3(0.09, 0.075, 0.065), n3(vDmg.yzw * 14.0) * min(1.0, vDmg.x * 1.4)), bk * 0.9);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor + 0.25 * min(1.0, vDmg.x), 0.62, bk);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.55, bk);').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= 1.0 - max(bk, 0.5 * min(1.0, vDmg.x));\n#endif');
  }; return m;
}
function material(name, d, ao) {
  const o = { color: C(d.c), metalness: d.m, roughness: d.r }; if (ao) { o.aoMap = ao; o.aoMapIntensity = 1; }
  if (d.e !== undefined) { o.emissive = C(name === 'tail' ? 0xff2020 : name === 'head' ? 0xffffff : d.c); o.emissiveIntensity = d.e; }
  if (d.a !== undefined) { delete o.aoMap; delete o.aoMapIntensity; return Object.assign(new THREE.MeshPhysicalMaterial({ ...o, transparent: true, opacity: d.a, depthWrite: false, side: THREE.DoubleSide }), { name }); }
  const paint = /^paint/.test(name), m = paint ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.75 }) : new THREE.MeshStandardMaterial({ ...o, envMapIntensity: d.m > 0.6 ? 0.9 : 0.7 }); m.name = name; return paint ? scuff(m) : m;
}
// many small parts become one mesh: each corner remembers its own colour, metal, roughness and glow, so a whole vehicle draws in a few steps
export function fuse(parts) {
  const nv = parts.reduce((a, m) => a + m.geometry.attributes.position.count, 0), ni = parts.reduce((a, m) => a + m.geometry.index.count, 0), pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), uv = new Uint16Array(nv * 2), col = new Float32Array(nv * 3), pbr = new Uint8Array(nv * 4), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let v = 0, i = 0;
  for (const m of parts) {
    const g = m.geometry, c = g.attributes.position.count, M = m.material, glow = M.emissive.r + M.emissive.g + M.emissive.b > 0 ? Math.min(1, M.emissiveIntensity) : 0; pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 4); uv.set(g.attributes.uv.array, v * 2);
    for (let k = 0; k < c; k++) { col[(v + k) * 3] = M.color.r; col[(v + k) * 3 + 1] = M.color.g; col[(v + k) * 3 + 2] = M.color.b; pbr[(v + k) * 4] = M.metalness * 255; pbr[(v + k) * 4 + 1] = M.roughness * 255; pbr[(v + k) * 4 + 2] = glow * 255; } for (let k = 0; k < g.index.count; k++) idx[i + k] = g.index.array[k] + v; v += c; i += g.index.count;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}
export function fusedMaterial(aoMap) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, aoMap, envMapIntensity: 0.8 }); m.customProgramCacheKey = () => 'fused';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pbr; varying vec4 vPbr; varying vec3 vOb;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPbr = pbr; vOb = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPbr; varying vec3 vOb;\n' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\nfloat bk = bare(vec4(vPbr.w, vOb)); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.35 * vPbr.w), diffuseColor.rgb * 0.45 + vec3(0.05), bk);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPbr.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPbr.x;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vPbr.z;');
  }; return m;
}
// split glass into separate windows: triangles that touch belong together
function panes(g) {
  const P = g.attributes.position, I = g.index.array, id = new Map(), par = [], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, v = new Int32Array(P.count); for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => Math.round(x * 2000)).join(); if (!id.has(k)) { id.set(k, par.length); par.push(par.length); } v[i] = id.get(k); }
  for (let t = 0; t < I.length; t += 3) { const a = find(v[I[t]]); par[find(v[I[t + 1]])] = a; par[find(v[I[t + 2]])] = a; } const sets = new Map(); for (let t = 0; t < I.length; t += 3) { const r = find(v[I[t]]); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(I[t], I[t + 1], I[t + 2]); }
  return [...sets.values()].map((L) => { const map = new Map(), o = new THREE.BufferGeometry(), ix = L.map((i) => { if (!map.has(i)) map.set(i, map.size); return map.get(i); }); for (const k in g.attributes) { const a = g.attributes[k], arr = new a.array.constructor(map.size * a.itemSize); for (const [i, j] of map) for (let c = 0; c < a.itemSize; c++) arr[j * a.itemSize + c] = a.array[i * a.itemSize + c]; o.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize, a.normalized)); } o.setIndex(ix); return o; });
}
const ROLE = { paint: 'paint', head: 'head', tail: 'tail', glass: 'glass' };
// d: { nodes, mats, prims, bin, ao }. Gives back a group whose parts are named and pivot where they should
export async function unpack(d, over = {}) {
  let ao = null; if (d.ao) { ao = new THREE.Texture(await image(d.ao)); ao.flipY = false; ao.colorSpace = THREE.NoColorSpace; ao.anisotropy = 4; ao.needsUpdate = true; }
  const buf = bytes(d.bin).buffer, root = new THREE.Group(), nodes = {}, mats = {};
  for (const [k, n] of Object.entries(d.nodes)) { const g = (nodes[k] = k === 'root' ? root : new THREE.Group()); g.name = k === 'root' ? '' : k; g.position.set(...n.p); }
  for (const [k, n] of Object.entries(d.nodes)) if (k !== 'root') { const p = nodes[n.up || 'root']; p.add(nodes[k]); if (n.up) nodes[k].position.sub(new THREE.Vector3(...d.nodes[n.up].p)); }
  for (const p of d.prims) {
    const g = new THREE.BufferGeometry(), q = new Uint16Array(buf, p.at, p.nv * 4), pos = new Float32Array(p.nv * 3); let at = p.at + p.nv * 8;
    for (let i = 0; i < p.nv; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p.lo[k] + q[i * 4 + k] / 65535 * p.sz[k];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, at, p.nv * 4).slice(), 4, true)); at += p.nv * 4;
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(buf, at, p.nv * 2).slice(), 2, true)); at += p.nv * 4; g.setIndex(new THREE.BufferAttribute((p.w ? new Uint32Array(buf, at, p.ni) : new Uint16Array(buf, at, p.ni)).slice(), 1));
    const n = p.mat, m = (mats[n] = mats[n] || over[n] || material(n, d.mats[n], ao)), mesh = new THREE.Mesh(g, m); mesh.name = p.node + '_' + n; mesh.castShadow = !m.transparent; mesh.receiveShadow = true; if (ROLE[n]) mesh.userData.role = ROLE[n]; nodes[p.node].add(mesh);
  }
  for (const n of Object.values(nodes)) for (const m of n.children.filter((q) => q.isMesh && q.userData.role === 'glass')) { const L = panes(m.geometry); if (L.length < 2) continue; n.remove(m); L.forEach((g, i) => { const q = new THREE.Mesh(g, m.material); q.name = m.name + '_' + i; q.userData.role = 'glass'; n.add(q); }); }
  const one = fusedMaterial(ao);
  for (const [k, n] of Object.entries(nodes)) { const parts = n.children.filter((m) => m.isMesh && !m.material.transparent && !m.userData.role && !/^paint/.test(m.material.name)); if (!parts.length) continue; const m = new THREE.Mesh(fuse(parts), one); m.name = k + '_body'; m.castShadow = m.receiveShadow = true; for (const q of parts) { n.remove(q); q.geometry.dispose(); } n.add(m); }
  return { group: root, nodes, mats, one };
}
