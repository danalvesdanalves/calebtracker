// Weapon models. Barrels point along −z with the origin at the pistol grip. Side profiles are drawn in (forward, up) and
// extruded with rounded edges; round parts are turned on a lathe. M = { paint, metal, poly, rubber, lens, blade, brass, hole }.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const PI = Math.PI;
const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; g.add(m); return m; };
const box = (g, w, h, d, x, y, z, mat, r = 0) => add(g, r ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
function smooth(shape, pts, closed = true) { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p[0], p[1], 0)), closed, 'centripetal'), q = c.getPoints(pts.length * 5); shape.setFromPoints(q.map((p) => new THREE.Vector2(p.x, p.y))); return shape; }
function profile(g, pts, width, bevel, mat, { holes = [], round = false, x = 0, y = 0, z = 0 } = {}) {       // pts in (forward, up)
  const s = new THREE.Shape(); if (round) smooth(s, pts); else { s.moveTo(pts[0][0], pts[0][1]); for (const p of pts.slice(1)) p.length === 4 ? s.quadraticCurveTo(p[0], p[1], p[2], p[3]) : s.lineTo(p[0], p[1]); s.closePath(); }
  for (const h of holes) s.holes.push(smooth(new THREE.Path(), h));
  const d = width - bevel * 2, geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelOffset: -bevel * 0.8, bevelSegments: 3, curveSegments: 8 });
  geo.translate(0, 0, -d / 2); geo.rotateY(PI / 2); return add(g, toCreasedNormals(geo, 0.72), mat, x, y, z);
}
// turned part: rows of [radius, z]; repeat a row for a hard edge
function lathe(g, rows, y, mat, seg = 24, x = 0) { const geo = new THREE.LatheGeometry(rows.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-5), z)), seg); geo.rotateX(PI / 2); return add(g, geo, mat, x, y, 0); }
const hard = (rows) => rows.flatMap((r, i) => (i && i < rows.length - 1 ? [r, r] : [r]));
function fluted(g, r, z0, z1, y, mat, n = 6) {
  const seg = 48, geo = new THREE.CylinderGeometry(r, r, z1 - z0, seg, 1, true), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 - 0.2 * Math.pow(Math.max(0, Math.cos(a * n)), 2.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  geo.computeVertexNormals(); geo.rotateX(PI / 2); add(g, geo, mat, 0, y, (z0 + z1) / 2);
}
const screw = (g, s, w, y, z, M, r = 0.0042) => { const m = add(g, new THREE.CylinderGeometry(r, r, 0.003, 14), M.metal, s * w, y, z); m.rotation.z = PI / 2; const h = add(g, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.0034, 6), M.hole, s * w, y, z); h.rotation.z = PI / 2; };

export function buildRifle(g, M) {
  // stock: one moulded shell with a thumbhole
  profile(g, [[0.455, 0.02], [0.462, 0.012], [0.462, -0.012], [0.445, -0.034, 0.41, -0.038], [0.1, -0.046], [0.094, -0.056], [-0.006, -0.056], [-0.012, -0.038], [-0.066, -0.036], [-0.082, -0.042, -0.09, -0.062], [-0.112, -0.128], [-0.12, -0.137, -0.13, -0.137], [-0.158, -0.134],
    [-0.17, -0.13, -0.172, -0.118], [-0.178, -0.098, -0.205, -0.098], [-0.38, -0.114], [-0.424, -0.116], [-0.428, 0.04], [-0.41, 0.046], [-0.2, 0.044], [-0.165, 0.042, -0.15, 0.028], [-0.135, 0.018, -0.11, 0.02]], 0.05, 0.009, M.paint,
  { holes: [[[-0.122, -0.012], [-0.14, -0.05], [-0.165, -0.074], [-0.215, -0.074], [-0.262, -0.064], [-0.275, -0.04], [-0.25, -0.018], [-0.19, -0.004], [-0.145, -0.001]]] });
  profile(g, [[-0.215, 0.042], [-0.22, 0.058, -0.24, 0.06], [-0.375, 0.06], [-0.392, 0.058, -0.395, 0.042]], 0.04, 0.008, M.paint);                                   // cheek piece
  profile(g, [[-0.424, 0.046], [-0.446, 0.04], [-0.45, -0.04], [-0.444, -0.118], [-0.424, -0.122]], 0.05, 0.006, M.rubber);                                       // recoil pad
  for (const z of [0.418, 0.4235]) box(g, 0.0492, 0.158, 0.0016, 0, -0.036, z, M.hole);
  for (const s of [-1, 1]) {
    for (const z of [-0.41, -0.3, -0.13, 0.02, 0.33]) screw(g, s, 0.0252, z > 0.2 ? 0.02 : -0.004, z, M);
    for (let i = 0; i < 4; i++) box(g, 0.0015, 0.007, 0.034, s * 0.0249, 0.002, -0.385 + i * 0.052 + (i > 1 ? 0.03 : 0), M.hole, 0.0007);                        // vents
    box(g, 0.0012, 0.0014, 0.44, s * 0.0249, -0.02, -0.2, M.hole);                                                                                                  // moulding seam
  }
  // action, rail, barrel
  lathe(g, hard([[0, -0.185], [0.0205, -0.185], [0.0215, -0.17], [0.0215, 0.118], [0.0195, 0.125], [0.0195, 0.158], [0.012, 0.168], [0, 0.168]]), 0.042, M.metal, 28);
  box(g, 0.012, 0.018, 0.085, 0.0155, 0.049, -0.03, M.hole, 0.002); box(g, 0.0125, 0.006, 0.078, 0.0125, 0.0465, -0.028, M.blade, 0.002);                              // ejection port with the bolt body showing
  box(g, 0.019, 0.007, 0.27, 0, 0.0645, -0.035, M.metal, 0.0015); for (let i = 0; i < 18; i++) box(g, 0.021, 0.0045, 0.0085, 0, 0.0695, -0.162 + i * 0.0148, M.metal, 0.0008);
  lathe(g, hard([[0.0175, -0.33], [0.0175, -0.185]]), 0.042, M.metal, 24); lathe(g, [[0.0136, -0.36], [0.0145, -0.35], [0.0175, -0.33]], 0.042, M.metal, 24);
  fluted(g, 0.0137, -0.68, -0.36, 0.042, M.metal); lathe(g, hard([[0.0125, -0.80], [0.0132, -0.68]]), 0.042, M.metal, 24);
  lathe(g, hard([[0, -0.884], [0.0065, -0.884], [0.017, -0.884], [0.0195, -0.879], [0.0195, -0.806], [0.0155, -0.799], [0.0125, -0.799]]), 0.042, M.metal, 24);
  for (const z of [-0.866, -0.847, -0.828]) { box(g, 0.0405, 0.012, 0.0095, 0, 0.042, z, M.hole, 0.002); }
  { const b = add(g, new THREE.CylinderGeometry(0.0062, 0.0062, 0.001, 14), M.hole, 0, 0.042, -0.8845); b.rotation.x = PI / 2; }
  // scope
  const sy = 0.111;
  lathe(g, hard([[0.0315, -0.318], [0.0345, -0.316], [0.0345, -0.262], [0.0325, -0.258]]), sy, M.metal, 32); lathe(g, [[0.0325, -0.258], [0.0315, -0.235], [0.0265, -0.205], [0.0195, -0.178], [0.0175, -0.16], [0.0175, 0.06], [0.0185, 0.08], [0.024, 0.1], [0.0262, 0.112]], sy, M.metal, 32);
  lathe(g, hard([[0.0262, 0.112], [0.0275, 0.114], [0.0275, 0.15], [0.0262, 0.153], [0.0262, 0.186], [0.0275, 0.19], [0.0275, 0.204], [0.0235, 0.207]]), sy, M.metal, 32);
  for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI, k = box(g, 0.0022, 0.0022, 0.03, Math.cos(a) * 0.0277, sy + Math.sin(a) * 0.0277, 0.132, M.metal); k.rotation.z = a; }
  lathe(g, [[0, -0.3085], [0.0316, -0.3085]], sy, M.lens, 28).rotation.y = 0; { const f = add(g, new THREE.CircleGeometry(0.0318, 28), M.lens, 0, sy, -0.309); f.rotation.y = PI; add(g, new THREE.CircleGeometry(0.0245, 28), M.lens, 0, sy, 0.2); }
  box(g, 0.038, 0.038, 0.044, 0, sy, -0.028, M.metal, 0.009);
  const turret = (x, y, rz) => { for (const [r, h, o] of [[0.0115, 0.01, 0.022], [0.0145, 0.018, 0.035]]) { const m = add(g, new THREE.CylinderGeometry(r, r, h, 24), M.metal, x * o, sy + y * o, -0.028); m.rotation.z = rz; } for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI, o = 0.035, c = Math.cos(a) * 0.0146, s = Math.sin(a) * 0.0146; box(g, x ? 0.014 : 0.0016, x ? 0.0016 : 0.014, 0.0016, x ? x * o : c, sy + (x ? c : y * o), -0.028 + s, M.metal); } };
  turret(0, 1, 0); turret(1, 0, PI / 2);
  for (const z of [-0.12, 0.045]) { box(g, 0.034, 0.02, 0.022, 0, 0.081, z, M.metal, 0.003); lathe(g, hard([[0.0225, z - 0.011], [0.0225, z + 0.011]]), sy, M.metal, 24); for (const s of [-1, 1]) { box(g, 0.009, 0.01, 0.022, s * 0.0235, sy, z, M.metal, 0.002); screw(g, s, 0.018, 0.079, z, M, 0.0055); } }
  // trigger and guard, sling studs
  profile(g, [[-0.002, -0.034], [-0.006, -0.07, -0.02, -0.072], [-0.062, -0.07], [-0.076, -0.066, -0.084, -0.05], [-0.08, -0.036]], 0.012, 0.0025, M.metal, { holes: [[[-0.01, -0.038], [-0.014, -0.06], [-0.024, -0.066], [-0.058, -0.064], [-0.07, -0.056], [-0.074, -0.038]]] });
  profile(g, [[-0.034, -0.034], [-0.036, -0.05, -0.028, -0.06], [-0.033, -0.061], [-0.044, -0.05, -0.043, -0.034]], 0.007, 0.0015, M.metal);
  for (const z of [-0.43, 0.36]) box(g, 0.008, 0.016, 0.01, 0, z < 0 ? -0.044 : -0.119, z, M.metal, 0.002);
}
export function buildRifleMag(g, M) {
  profile(g, [[0.088, -0.04], [0.088, -0.108], [0.006, -0.114], [0.0, -0.04]], 0.03, 0.003, M.metal);
  for (const s of [-1, 1]) for (const x of [0.022, 0.044, 0.066]) box(g, 0.002, 0.05, 0.007, s * 0.0148, -0.08, -x, M.metal, 0.0009);
  box(g, 0.033, 0.007, 0.09, 0, -0.113, -0.046, M.poly, 0.002); { const r = add(g, new THREE.CylinderGeometry(0.0055, 0.0055, 0.05, 10), M.brass, 0, -0.04, -0.045); r.rotation.x = PI / 2; }
}
export function buildBolt(g, M) {           // origin on the bore axis at the root of the handle
  const c = new THREE.CatmullRomCurve3([[0.012, 0, 0], [0.03, -0.006, 0.002], [0.045, -0.02, 0.008], [0.056, -0.038, 0.012]].map((p) => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(c, 14, 0.0052, 10), M.blade); add(g, new THREE.SphereGeometry(0.0115, 18, 14), M.metal, 0.058, -0.043, 0.013).scale.set(1, 1.15, 1);
}
export function buildPistol(g, M, suppressor = true) {
  // slide: chamfered bar
  const s = new THREE.Shape(); [[-0.0155, 0.031], [-0.0155, 0.062], [-0.0105, 0.0725], [0.0105, 0.0725], [0.0155, 0.062], [0.0155, 0.031]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p)));
  const sg = new THREE.ExtrudeGeometry(s, { depth: 0.196, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2 }); add(g, toCreasedNormals(sg, 0.72), M.metal, 0, 0, -0.126);
  for (let i = 0; i < 8; i++) for (const k of [-1, 1]) { const m = box(g, 0.0014, 0.026, 0.0024, k * 0.0156, 0.047, 0.026 + i * 0.0054, M.hole); m.rotation.x = 0.16; }
  for (let i = 0; i < 5; i++) for (const k of [-1, 1]) { const m = box(g, 0.0014, 0.022, 0.0024, k * 0.0156, 0.047, -0.112 + i * 0.0054, M.hole); m.rotation.x = 0.16; }
  box(g, 0.013, 0.0135, 0.05, 0.0098, 0.0665, -0.03, M.hole, 0.002); box(g, 0.0128, 0.0125, 0.046, 0.0092, 0.0664, -0.03, M.blade, 0.003);                         // chamber in the ejection port
  // frame, trigger guard and raked grip
  profile(g, [[0.12, 0.031], [0.122, 0.014], [0.116, 0.008], [0.058, 0.006], [0.054, -0.016], [0.05, -0.027, 0.038, -0.028], [0.002, -0.027], [-0.01, -0.026, -0.014, -0.016], [-0.02, -0.03], [-0.026, -0.05, -0.024, -0.062], [-0.036, -0.1], [-0.087, -0.1], [-0.084, -0.07, -0.075, -0.05], [-0.068, -0.03, -0.068, -0.01], [-0.082, 0.008, -0.08, 0.022], [-0.07, 0.031]], 0.029, 0.005, M.poly,
    { holes: [[[0.045, 0.003], [0.046, -0.014], [0.036, -0.021], [0.006, -0.02], [-0.004, -0.01], [-0.004, 0.003]]] });
  for (const k of [-1, 1]) { profile(g, [[-0.024, -0.03], [-0.036, -0.09], [-0.078, -0.09], [-0.064, -0.03]], 0.003, 0.001, M.rubber, { x: k * 0.0142 }); box(g, 0.003, 0.006, 0.03, k * 0.0148, 0.026, 0.02, M.metal, 0.001); box(g, 0.0025, 0.007, 0.007, k * 0.0148, -0.012, 0.024, M.metal, 0.001); }
  for (let i = 0; i < 4; i++) box(g, 0.022, 0.003, 0.006, 0, 0.0075, -0.108 + i * 0.012, M.hole);                                                                 // accessory rail
  profile(g, [[0.02, 0.005], [0.022, -0.008, 0.028, -0.016], [0.022, -0.017], [0.013, -0.01, 0.01, 0.005]], 0.006, 0.0012, M.metal);                              // trigger
  profile(g, [[-0.062, 0.05], [-0.07, 0.068], [-0.079, 0.074], [-0.084, 0.068], [-0.076, 0.045]], 0.007, 0.0015, M.metal);                                         // hammer
  box(g, 0.004, 0.012, 0.006, 0, 0.0785, -0.116, M.metal, 0.0008); for (const k of [-1, 1]) box(g, 0.0085, 0.012, 0.008, k * 0.0068, 0.0785, 0.058, M.metal, 0.0008);
  for (const [x, z] of [[0, -0.1125], [-0.0068, 0.0625], [0.0068, 0.0625]]) box(g, 0.0024, 0.0024, 0.0006, x, 0.0805, z, M.brass);
  if (!suppressor) return;
  lathe(g, hard([[0.0098, -0.182], [0.0098, -0.125]]), 0.052, M.metal, 18);
  lathe(g, hard([[0, -0.374], [0.006, -0.374], [0.0155, -0.374], [0.0178, -0.37], [0.0178, -0.355], [0.0168, -0.353], [0.0168, -0.35], [0.0178, -0.348], [0.0178, -0.212], [0.0168, -0.21], [0.0168, -0.207], [0.0178, -0.205], [0.0178, -0.186], [0.0145, -0.18], [0.0085, -0.18]]), 0.052, M.metal, 28);
  { const b = add(g, new THREE.CylinderGeometry(0.0058, 0.0058, 0.001, 14), M.hole, 0, 0.052, -0.3745); b.rotation.x = PI / 2; }
}
export function buildPistolMag(g, M) { profile(g, [[-0.027, -0.03], [-0.038, -0.098], [-0.08, -0.098], [-0.066, -0.03]], 0.021, 0.002, M.metal); profile(g, [[-0.032, -0.099], [-0.031, -0.109], [-0.091, -0.109], [-0.089, -0.099]], 0.03, 0.003, M.poly); }
export function buildKnife(g, M) {
  // blade: clip point with a ground bevel, fuller and dark spine
  profile(g, [[0.0, 0.014], [0.112, 0.015], [0.15, 0.011, 0.182, -0.004], [0.158, -0.008, 0.13, -0.0085], [0.0, -0.0085]], 0.0052, 0.0011, M.metal);
  profile(g, [[0.012, -0.0075], [0.13, -0.0075], [0.16, -0.007, 0.182, -0.004], [0.155, -0.0165, 0.125, -0.0185], [0.022, -0.0185], [0.014, -0.0165, 0.012, -0.0075]], 0.0034, 0.0012, M.blade);
  profile(g, [[0.018, 0.007], [0.1, 0.007], [0.106, 0.004], [0.1, 0.001], [0.018, 0.001]], 0.0056, 0.0006, M.hole);
  for (let i = 0; i < 6; i++) box(g, 0.0054, 0.004, 0.0022, 0, 0.0145, -0.006 - i * 0.0052, M.hole);                                                              // jimping
  profile(g, [[0.004, 0.03], [0.006, 0.03], [0.007, 0.0], [0.004, -0.032], [-0.004, -0.033], [-0.006, 0.0], [-0.005, 0.03]], 0.02, 0.003, M.metal);                // guard
  profile(g, [[-0.004, 0.0145], [-0.03, 0.0155, -0.05, 0.0135], [-0.085, 0.012, -0.112, 0.016], [-0.12, 0.0, -0.114, -0.02], [-0.095, -0.0135, -0.085, -0.014], [-0.07, -0.019, -0.052, -0.0145], [-0.035, -0.02, -0.022, -0.0145], [-0.012, -0.017, -0.004, -0.0155]], 0.024, 0.007, M.rubber);
  for (const z of [0.022, 0.058, 0.096]) for (const s of [-1, 1]) screw(g, s, 0.0118, 0, z, M, 0.0036);
  profile(g, [[-0.112, 0.015], [-0.124, 0.012], [-0.126, -0.016], [-0.113, -0.019]], 0.021, 0.003, M.metal);
}
