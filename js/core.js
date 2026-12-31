// Shared scene, collision registry and primitive helpers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const scene = new THREE.Scene();
export const colliders = [];     // capsules: {x1,z1,x2,z2,r}
export const lamps = [];         // {light, base, kind}
export const reflectors = [];    // {mesh, zones:[...]}
export const tickers = [];       // per-frame callbacks (t, dt)

export const col = {
  seg(x1, z1, x2, z2, r = 0.07) { const c = { x1, z1, x2, z2, r }; colliders.push(c); return c; },
  circle(x, z, r) { colliders.push({ x1: x, z1: z, x2: x, z2: z, r }); },
  // oriented box footprint -> capsule along its long axis
  box(cx, cz, w, d, ry = 0) {
    const long = Math.max(w, d), short = Math.min(w, d), r = short / 2;
    const half = Math.max(0, long / 2 - r);
    let ax = w >= d ? 1 : 0, az = w >= d ? 0 : 1;
    const c = Math.cos(ry), s = Math.sin(ry);
    const wx = ax * c + az * s, wz = -ax * s + az * c;
    colliders.push({ x1: cx - wx * half, z1: cz - wz * half, x2: cx + wx * half, z2: cz + wz * half, r });
  },
};

export function group(parent, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = ry;
  (parent || scene).add(g);
  return g;
}
function fin(m, parent, x, y, z, cast, recv) {
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
  (parent || scene).add(m);
  return m;
}
export function box(parent, w, h, d, x, y, z, mat, { cast = true, recv = true } = {}) {
  return fin(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), parent, x, y, z, cast, recv);
}
export function rbox(parent, w, h, d, x, y, z, mat, r = 0.05, { cast = true, recv = true } = {}) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001);
  return fin(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat), parent, x, y, z, cast, recv);
}
export function cyl(parent, rt, rb, h, x, y, z, mat, seg = 20, { cast = true, recv = true, open = false } = {}) {
  return fin(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), mat), parent, x, y, z, cast, recv);
}
export function sph(parent, r, x, y, z, mat, { cast = true, sx = 1, sy = 1, sz = 1, seg = 16 } = {}) {
  const m = fin(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.75 | 0)), mat), parent, x, y, z, cast, true);
  m.scale.set(sx, sy, sz);
  return m;
}
// cylinder between two points (local to parent)
export function rod(parent, ax, ay, az, bx, by, bz, r, mat, seg = 8) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const len = a.distanceTo(b);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true; m.receiveShadow = true;
  (parent || scene).add(m);
  return m;
}
// plane with UVs in world-metres so tiled textures keep their true scale
export function tplane(parent, w, h, mat, { su, sv, ou = 0, ov = 0, cast = false, recv = true } = {}) {
  const geo = new THREE.PlaneGeometry(w, h);
  const size = (mat.map && mat.map.userData.size) || [1, 1];
  const ku = su ?? w / size[0], kv = sv ?? h / size[1];
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * ku + ou, uv.getY(i) * kv + ov);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = recv;
  (parent || scene).add(m);
  return m;
}
// horizontal floor patch, UVs locked to world coordinates
export function floor(x0, z0, x1, z1, mat, y = 0) {
  const w = x1 - x0, d = z1 - z0;
  const size = (mat.map && mat.map.userData.size) || [1, 1];
  const m = tplane(scene, w, d, mat, { ou: x0 / size[0], ov: -z1 / size[1] });
  m.rotation.x = -Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  return m;
}
export function ceiling(x0, z0, x1, z1, y, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat);
  m.rotation.x = Math.PI / 2;
  m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  scene.add(m);
  return m;
}
// pleated fabric panel (drapes, sheers, shower curtain) — real corrugation, hangs from y=h
export function pleated(parent, w, h, mat, { amp = 0.035, pitch = 0.11, cast = true } = {}) {
  const segs = Math.max(8, Math.round(w / pitch * 4));
  const geo = new THREE.PlaneGeometry(w, h, segs, 1);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  const size = (mat.map && mat.map.userData.size) || [1, 1];
  const fullness = 1.6;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    p.setZ(i, Math.sin(x / pitch * Math.PI * 2) * amp);
    uv.setXY(i, uv.getX(i) * w * fullness / size[0], uv.getY(i) * h / size[1]);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = cast; m.receiveShadow = true;
  m.position.y = h / 2;
  (parent || scene).add(m);
  return m;
}
export function addLamp(parent, x, y, z, color, intensity, dist, kind = 'lamp') {
  const L = new THREE.PointLight(color, intensity, dist, 1.6);
  L.position.set(x, y, z);
  (parent || scene).add(L);
  lamps.push({ light: L, base: intensity, kind });
  return L;
}
export { THREE };
