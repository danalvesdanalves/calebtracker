// Interior furnishings, each modelled from the reference photos. Local +z = the piece's front.
import { Reflector } from 'three/addons/objects/Reflector.js';
import { THREE, scene, col, group, box, rbox, cyl, sph, rod, tplane, pleated, addLamp, reflectors, tickers } from './core.js';
import { M, T, std } from './tex.js';

const PI = Math.PI, rnd = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ small parts
// leaf / frond blade rising from the origin along +x and curling over
export function blade(width, length, e0, curl, segs = 8, taper = 0) {
  const pos = [], uv = [], idx = [];
  let x = 0, y = 0;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, w = width * (1 - taper * t) / 2;
    pos.push(x, y, -w, x, y, w); uv.push(0, t, 1, t);
    const th = e0 - curl * (t + 0.5 / segs);
    x += Math.cos(th) * length / segs; y += Math.sin(th) * length / segs;
    if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function frame(x, y, z, ry, w, h, artMat, frameMat = M.gold, fw = 0.05, matBorder = 0) {
  const g = group(scene, x, y, z, ry);
  box(g, w + 2 * fw, h + 2 * fw, 0.03, 0, 0, 0.015, frameMat, { cast: false });
  if (matBorder) box(g, w, h, 0.004, 0, 0, 0.031, M.mat, { cast: false });
  const a = tplane(g, w - 2 * matBorder, h - 2 * matBorder, artMat, { su: 1, sv: 1 });
  if (artMat.map && artMat.map.repeat.x !== 1) { a.geometry.attributes.uv.needsUpdate = true; }
  a.position.z = 0.034;
  return g;
}
function roses(parent, x, y, z, r = 0.13) {
  const g = group(parent, x, y, z);
  cyl(g, 0.075, 0.075, 0.12, 0, 0.06, 0, M.glassTop, 16, { cast: false });
  cyl(g, 0.068, 0.068, 0.1, 0, 0.055, 0, M.leafGreen, 12, { cast: false });
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, t = Math.sqrt(i / 26), rr = r * t;
    sph(g, 0.036, Math.cos(a) * rr, 0.13 + Math.sqrt(Math.max(0, r * r - rr * rr)) * 0.7, Math.sin(a) * rr, M.rose, { seg: 8, sy: 0.85 });
  }
  return g;
}
function phone(parent, x, y, z, ry = 0) {
  const g = group(parent, x, y, z, ry);
  rbox(g, 0.16, 0.05, 0.2, 0, 0.025, 0, M.plasticBlk, 0.015);
  rbox(g, 0.05, 0.035, 0.2, -0.05, 0.065, 0, M.plasticBlk, 0.015);
}

// ------------------------------------------------------------------ lamps
function shadeBox(g, y, s, h, mat = M.shade) {       // square shade, open top & bottom
  const m = new THREE.Mesh(new THREE.BoxGeometry(s, h, s), [mat, mat, null, null, mat, mat].map((q) => q || new THREE.MeshBasicMaterial({ visible: false })));
  m.position.y = y; g.add(m); return m;
}
function lampSquare(parent, x, y, z) {                // sofa-end lamps (DSC_9441, DSC_8049)
  const g = group(parent, x, y, z);
  box(g, 0.14, 0.03, 0.14, 0, 0.015, 0, M.brass);
  box(g, 0.055, 0.34, 0.055, 0, 0.2, 0, M.iron);
  box(g, 0.065, 0.02, 0.065, 0, 0.13, 0, M.brass); box(g, 0.065, 0.02, 0.065, 0, 0.3, 0, M.brass);
  cyl(g, 0.008, 0.008, 0.12, 0, 0.42, 0, M.brass, 6);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 4, 1, true), M.shade);
  sh.rotation.y = PI / 4; sh.position.y = 0.6; g.add(sh);
  addLamp(g, 0, 0.6, 0, 0xffd9a0, 1.6, 7);
  return g;
}
function lampPleated(parent, x, y, z) {               // crystal column + pleated cone (DSC_8052)
  const g = group(parent, x, y, z);
  box(g, 0.13, 0.035, 0.13, 0, 0.018, 0, M.crystal);
  box(g, 0.07, 0.2, 0.07, 0, 0.135, 0, M.crystal);
  cyl(g, 0.012, 0.012, 0.1, 0, 0.28, 0, M.chrome, 6);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.22, 0.25, 28, 1, true), M.shade);
  sh.position.y = 0.45; g.add(sh);
  cyl(g, 0.012, 0.012, 0.03, 0, 0.59, 0, M.brass, 6);
  addLamp(g, 0, 0.46, 0, 0xffd9a0, 1.2, 6);
  return g;
}
function lampCeladon(parent, x, y, z) {               // bedside (DSC_8043, DSC_8120)
  const g = group(parent, x, y, z);
  cyl(g, 0.075, 0.085, 0.03, 0, 0.015, 0, M.celadon, 16);
  sph(g, 0.075, 0, 0.11, 0, M.celadon, { sy: 1.25 });
  cyl(g, 0.045, 0.06, 0.07, 0, 0.215, 0, M.celadon, 14);
  cyl(g, 0.01, 0.01, 0.1, 0, 0.3, 0, M.brass, 6);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.2, 0.22, 28, 1, true), M.shadeWhite);
  sh.position.y = 0.44; g.add(sh);
  addLamp(g, 0, 0.45, 0, 0xffd29a, 1.3, 6);
  return g;
}
function lampCrystal(parent, x, y, z, light = true) { // vanity (DSC_8123)
  const g = group(parent, x, y, z);
  box(g, 0.12, 0.03, 0.12, 0, 0.015, 0, M.crystal);
  for (let i = 0; i < 3; i++) sph(g, 0.038, 0, 0.07 + i * 0.078, 0, M.crystal, { seg: 12 });
  cyl(g, 0.01, 0.01, 0.06, 0, 0.3, 0, M.chrome, 6);
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.2, 24, 1, true), M.shade);
  sh.position.y = 0.42; g.add(sh);
  if (light) addLamp(g, 0, 0.42, 0.1, 0xffd29a, 0.9, 5);
  return g;
}
function torchiere(x, z) {                             // pewter trumpet floor lamp (DSC_8050)
  const g = group(scene, x, 0, z);
  cyl(g, 0.15, 0.16, 0.025, 0, 0.0125, 0, M.pewter, 24);
  cyl(g, 0.012, 0.012, 1.62, 0, 0.83, 0, M.pewter, 8);
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.02, 0.3, 24, 1, true), M.pewter.clone());
  tr.material.side = THREE.DoubleSide; tr.position.y = 1.78; tr.castShadow = true; g.add(tr);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), M.bulb); glow.rotation.x = -PI / 2; glow.position.y = 1.9; g.add(glow);
  addLamp(g, 0, 2.1, 0, 0xffe2b8, 1.6, 7);
  col.circle(x, z, 0.12);
}
function deskLamp(parent, x, y, z, ry = 0) {           // white dome on brass swan arm (DSC_8050)
  const g = group(parent, x, y, z, ry);
  cyl(g, 0.11, 0.115, 0.02, 0, 0.01, 0, M.brass, 24);
  const pts = [[0.05, 0.02, 0], [0.12, 0.2, 0], [0.02, 0.36, 0], [-0.2, 0.36, 0], [-0.3, 0.3, 0]];
  for (let i = 0; i < pts.length - 1; i++) rod(g, ...pts[i], ...pts[i + 1], 0.009, M.brass, 6);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.15, 24, 10, 0, PI * 2, 0, PI / 2), M.cream.clone());
  dome.material.side = THREE.DoubleSide; dome.scale.y = 0.55; dome.position.set(-0.3, 0.25, 0); dome.castShadow = true; g.add(dome);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(0.13, 20), M.bulb); glow.rotation.x = PI / 2; glow.position.set(-0.3, 0.255, 0); g.add(glow);
  cyl(g, 0.012, 0.012, 0.05, -0.3, 0.35, 0, M.brass, 6);
  addLamp(g, -0.3, 0.2, 0, 0xffe2b8, 0.6, 3);
}
function sconceBrass(x, y, z, ry) {                    // twin brass candle sconce (DSC_8085)
  const g = group(scene, x, y, z, ry);
  box(g, 0.1, 0.2, 0.012, 0, 0, 0.006, M.bronze, { cast: false });
  box(g, 0.17, 0.03, 0.03, 0, 0, 0.035, M.brass, { cast: false });
  for (const [dx, h, y0] of [[-0.045, 0.37, -0.02], [0.045, 0.4, 0.07]]) {
    cyl(g, 0.019, 0.019, h, dx, y0, 0.05, M.brass, 12);
    const f = sph(g, 0.014, dx, y0 + h / 2 + 0.03, 0.05, M.bulb, { cast: false, sy: 2.2, seg: 8 });
    f.userData.noMerge = false;
  }
  addLamp(g, 0, 0.3, 0.16, 0xffc070, 0.55, 3.5);
}
function sconceDeco(x, y, z, ry) {                     // milk-glass deco sconce (DSC_8063)
  const g = group(scene, x, y, z, ry);
  box(g, 0.085, 0.12, 0.05, 0, 0, 0.025, M.enamel, { cast: false });
  const sh = cyl(g, 0.062, 0.062, 0.12, 0, 0.0, 0.11, M.opal, 16, { cast: false }); sh.rotation.z = PI / 2;
  sph(g, 0.062, 0, 0, 0.11, M.opal, { cast: false, sx: 0.98, sy: 1, sz: 1 });
}

// ------------------------------------------------------------------ seating
function buttons(g, n, w, y, z, tilt = 0) {
  for (let i = 0; i < n; i++) sph(g, 0.014, -w / 2 + w * (i + 0.5) / n, y, z, M.velvetDk, { cast: false, seg: 8, sz: 0.5 });
  void tilt;
}
function armchairBlue(x, z, ry) {                      // tufted blue velvet club chair (DSC_8052)
  const g = group(scene, x, 0, z, ry);
  for (const [lx, lz] of [[-0.38, -0.36], [0.38, -0.36], [-0.38, 0.34], [0.38, 0.34]]) cyl(g, 0.03, 0.022, 0.12, lx, 0.06, lz, M.cherryDk, 8);
  rbox(g, 0.96, 0.26, 0.9, 0, 0.25, 0, M.velvet, 0.08);
  box(g, 0.9, 0.012, 0.012, 0, 0.135, 0.45, M.brass, { cast: false });
  rbox(g, 0.62, 0.17, 0.66, 0, 0.43, 0.08, M.velvet, 0.07);
  for (const s of [-1, 1]) rbox(g, 0.2, 0.34, 0.86, s * 0.39, 0.5, 0.0, M.velvet, 0.09);
  const b = rbox(g, 0.84, 0.6, 0.24, 0, 0.72, -0.34, M.velvet, 0.1); b.rotation.x = -0.14;
  buttons(g, 4, 0.56, 0.86, -0.2); buttons(g, 3, 0.42, 0.7, -0.215);
  col.circle(x, z, 0.46);
}
function slipperChair(x, z, ry) {                      // armless tufted chairs flanking the table (DSC_8049)
  const g = group(scene, x, 0, z, ry);
  for (const [lx, lz] of [[-0.33, -0.38], [0.33, -0.38], [-0.33, 0.38], [0.33, 0.38]]) cyl(g, 0.03, 0.022, 0.12, lx, 0.06, lz, M.cherryDk, 8);
  rbox(g, 0.82, 0.3, 0.95, 0, 0.27, 0, M.velvet, 0.09);
  box(g, 0.76, 0.012, 0.012, 0, 0.135, 0.475, M.brass, { cast: false });
  const b = rbox(g, 0.82, 0.56, 0.22, 0, 0.66, -0.37, M.velvet, 0.1); b.rotation.x = -0.2;
  buttons(g, 4, 0.6, 0.78, -0.27); buttons(g, 3, 0.45, 0.62, -0.25);
  col.circle(x, z, 0.44);
}
function sectorGeo(r1, r2, a0, a1, hgt, bevel = 0.03) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r2, a0, a1, false); s.absarc(0, 0, r1, a1, a0, true); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: hgt - 2 * bevel, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 22 });
  g.translate(0, 0, bevel); g.rotateX(-PI / 2);          // shape +y → world −z, extrusion → +y
  return g;
}
function sofaCurved(cx, cz) {                          // crescent sofa facing the fireplace (DSC_8049, DSC_8419)
  // centre of curvature sits in front of the sofa, toward the fire
  const R = 2.72, g = group(scene, cx, 0, cz + 2.2);
  const span = 0.56, a0 = PI / 2 - span, a1 = PI / 2 + span;
  const add = (geo, y, mat = M.velvet) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(sectorGeo(1.74, R, a0, a1, 0.24, 0.04), 0.13);                           // base
  add(sectorGeo(1.7, 2.5, a0 + 0.07, a1 - 0.07, 0.17, 0.05), 0.33);            // seat cushion
  add(sectorGeo(2.42, R, a0, a1, 0.56, 0.06), 0.3);                            // back
  add(sectorGeo(1.74, R, a0, a0 + 0.075, 0.42, 0.05), 0.3);                    // arms
  add(sectorGeo(1.74, R, a1 - 0.075, a1, 0.42, 0.05), 0.3);
  add(sectorGeo(R - 0.012, R + 0.006, a0, a1, 0.014, 0.003), 0.14, M.brass);   // nailhead line
  for (let i = 0; i < 9; i++) {
    const a = a0 + 0.12 + (a1 - a0 - 0.24) * i / 8;
    sph(g, 0.016, Math.cos(a) * 2.415, 0.66, -Math.sin(a) * 2.415, M.velvetDk, { cast: false, seg: 8 });
    const la = a0 + 0.04 + (a1 - a0 - 0.08) * i / 8;
    if (i % 2 === 0) cyl(g, 0.035, 0.025, 0.13, Math.cos(la) * 2.2, 0.065, -Math.sin(la) * 2.2, M.cherryDk, 8);
  }
  for (let i = 0; i < 3; i++) {                           // seat seams
    const a = a0 + (a1 - a0) * (i + 1) / 4 * 0 + (a0 + 0.07 + (a1 - a0 - 0.14) * (i + 0.5) / 3);
    void a;
  }
  col.seg(cx - 1.05, cz + 0.1, cx + 1.05, cz + 0.1, 0.5);
  col.circle(cx - 1.25, cz + 0.42, 0.34); col.circle(cx + 1.25, cz + 0.42, 0.34);
}
function woodChair(x, z, ry, fabric, { arms = false, w = 0.5, backH = 0.96, splat = 'panel', wood = M.cherryDk } = {}) {
  const g = group(scene, x, 0, z, ry), wd = wood, d = 0.48;
  for (const s of [-1, 1]) {
    box(g, 0.042, 0.46, 0.042, s * (w / 2 - 0.03), 0.23, d / 2 - 0.03, wd);
    const bl = box(g, 0.042, backH, 0.042, s * (w / 2 - 0.03), backH / 2, -d / 2 + 0.03, wd); bl.rotation.x = -0.06;
    if (arms) {
      box(g, 0.045, 0.2, 0.045, s * (w / 2 - 0.02), 0.56, d / 2 - 0.06, wd);
      const a = rbox(g, 0.06, 0.04, d - 0.05, s * (w / 2 - 0.02), 0.67, 0, wd, 0.015); a.rotation.x = 0.04;
    }
  }
  box(g, w, 0.05, d, 0, 0.44, 0, wd);
  rbox(g, w - 0.04, 0.09, d - 0.04, 0, 0.495, 0, fabric, 0.035);
  if (splat === 'panel') {            // upholstered back panel (desk chairs, DSC_8051)
    box(g, w, 0.06, 0.04, 0, backH - 0.01, -d / 2 - 0.022, wd);
    const p = rbox(g, w - 0.09, backH - 0.58, 0.07, 0, 0.5 + (backH - 0.5) / 2 - 0.02, -d / 2 + 0.01, fabric, 0.025); p.rotation.x = -0.06;
  } else {                            // open splat back (dining chairs, DSC_8053)
    const top = rbox(g, w, 0.09, 0.035, 0, backH - 0.06, -d / 2 - 0.022, wd, 0.015); top.rotation.x = -0.06;
    box(g, w - 0.08, 0.04, 0.03, 0, 0.62, -d / 2 + 0.01, wd);
    for (const s of [-1, 1]) { const sl = box(g, 0.03, backH - 0.66, 0.02, s * 0.07, 0.62 + (backH - 0.68) / 2, -d / 2, wd); sl.rotation.z = s * 0.28; }
  }
  box(g, w - 0.08, 0.025, 0.025, 0, 0.16, 0.0, wd);
  col.circle(x, z, 0.27);
  return g;
}

// ------------------------------------------------------------------ tables
function keyFrame(g, w, d, h, y0 = 0) {                // brass Greek-key side frames (DSC_8052)
  const r = 0.011, m = M.brass, bar = (a, b) => rod(g, ...a, ...b, r, m, 6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) bar([sx * w / 2, y0, sz * d / 2], [sx * w / 2, y0 + h, sz * d / 2]);
  for (const y of [y0 + h, y0 + 0.03]) {
    for (const sz of [-1, 1]) bar([-w / 2, y, sz * d / 2], [w / 2, y, sz * d / 2]);
    for (const sx of [-1, 1]) bar([sx * w / 2, y, -d / 2], [sx * w / 2, y, d / 2]);
  }
  for (const sx of [-1, 1]) {                            // key motif on the two ends
    const x = sx * w / 2, a = d / 2, k = h * 0.3;
    const pts = [[x, y0 + h - k, -a], [x, y0 + h - k, a * 0.4], [x, y0 + k, a * 0.4], [x, y0 + k, -a * 0.4], [x, y0 + h - 2 * k + 0.02, -a * 0.4]];
    for (let i = 0; i < pts.length - 1; i++) bar(pts[i], pts[i + 1]);
  }
}
function sideTable(x, z, s = 0.55, h = 0.6) {
  const g = group(scene, x, 0, z);
  keyFrame(g, s, s, h);
  box(g, s - 0.01, 0.012, s - 0.01, 0, h + 0.006, 0, M.glassTop, { cast: false });
  col.circle(x, z, s / 2);
  return g;
}
function coffeeTable(x, z) {                           // brass + glass, two tiers (DSC_8419, DSC_8070)
  const g = group(scene, x, 0, z), w = 1.3, d = 0.7, h = 0.44;
  keyFrame(g, w, d, h);
  box(g, w - 0.01, 0.014, d - 0.01, 0, h + 0.007, 0, M.glassTop, { cast: false });
  box(g, w - 0.03, 0.01, d - 0.03, 0, 0.1, 0, M.glassDark, { cast: false });
  // champagne bucket, flutes, magazines (DSC_8070)
  cyl(g, 0.11, 0.09, 0.2, -0.3, h + 0.115, 0.02, M.chrome, 20);
  cyl(g, 0.035, 0.04, 0.18, -0.3, h + 0.27, 0.02, M.potDark, 10);
  cyl(g, 0.02, 0.035, 0.1, -0.3, h + 0.4, 0.02, M.gold, 10);
  for (const dx of [-0.05, 0.05]) { cyl(g, 0.03, 0.012, 0.11, dx, h + 0.16, -0.08, M.crystal, 10, { cast: false }); cyl(g, 0.004, 0.004, 0.09, dx, h + 0.06, -0.08, M.crystal, 6, { cast: false }); cyl(g, 0.03, 0.03, 0.004, dx, h + 0.016, -0.08, M.crystal, 10, { cast: false }); }
  for (let i = 0; i < 3; i++) { const b = box(g, 0.23, 0.012, 0.3, 0.36, h + 0.022 + i * 0.013, 0.05, [M.cushCoral, M.mat, M.cushBlue][i]); b.rotation.y = 0.2 + i * 0.15; }
  col.seg(x - 0.3, z, x + 0.3, z, 0.36);
}
function desk(x, z, ry) {                              // Hughes desk: cherry, black leather top, ring stretchers (DSC_8051, DSC_8071)
  const g = group(scene, x, 0, z, ry), wd = M.cherryDk;
  box(g, 1.78, 0.045, 0.88, 0, 0.752, 0, wd);
  box(g, 1.6, 0.006, 0.7, 0, 0.777, 0, M.leather, { cast: false });
  box(g, 1.62, 0.1, 0.74, 0, 0.68, 0, wd);
  for (const s of [-1, 1]) {
    box(g, 0.085, 0.6, 0.085, s * 0.74, 0.34, 0.28, wd); box(g, 0.085, 0.6, 0.085, s * 0.74, 0.34, -0.28, wd);
    box(g, 0.11, 0.07, 0.11, s * 0.74, 0.035, 0.28, wd); box(g, 0.11, 0.07, 0.11, s * 0.74, 0.035, -0.28, wd);
    box(g, 0.06, 0.05, 0.6, s * 0.74, 0.16, 0, wd);
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 8, 28), wd); t.rotation.x = PI / 2; t.position.set(s * 0.46, 0.16, 0); t.castShadow = true; g.add(t);
  }
  box(g, 0.95, 0.04, 0.05, 0, 0.16, 0, wd);
  // desk-top still life
  deskLamp(g, -0.62, 0.78, -0.2, 0.5);
  roses(g, 0.62, 0.78, -0.12, 0.14);
  phone(g, -0.6, 0.78, 0.2, 0.3);
  box(g, 0.46, 0.012, 0.3, 0.02, 0.786, 0.08, M.leather, { cast: false });           // open menu folder
  box(g, 0.2, 0.004, 0.27, -0.09, 0.794, 0.08, M.mat, { cast: false }); box(g, 0.2, 0.004, 0.27, 0.13, 0.794, 0.08, M.mat, { cast: false });
  cyl(g, 0.035, 0.012, 0.09, -0.3, 0.9, -0.05, M.crystal, 10, { cast: false }); cyl(g, 0.004, 0.004, 0.08, -0.3, 0.82, -0.05, M.crystal, 6, { cast: false }); cyl(g, 0.03, 0.03, 0.004, -0.3, 0.782, -0.05, M.crystal, 10, { cast: false });
  col.box(x, z, 1.78, 0.88, ry);
}
function tvConsole(x, z, ry) {                         // (DSC_8049)
  const g = group(scene, x, 0, z, ry);
  box(g, 0.95, 0.5, 0.45, 0, 0.29, 0, M.mahog); box(g, 0.99, 0.03, 0.48, 0, 0.555, 0, M.mahog);
  for (const s of [-1, 1]) box(g, 0.04, 0.08, 0.04, s * 0.42, 0.04, 0.17, M.mahog);
  box(g, 0.3, 0.02, 0.2, 0, 0.58, 0, M.plasticBlk); box(g, 0.05, 0.1, 0.04, 0, 0.63, 0, M.plasticBlk);
  box(g, 0.98, 0.58, 0.035, 0, 0.97, 0, M.plasticBlk);
  box(g, 0.94, 0.53, 0.004, 0, 0.975, 0.02, M.screen, { cast: false });
  col.box(x, z, 0.95, 0.5, ry);
}

// ------------------------------------------------------------------ decor
function frondSculpture(x, y, z, ry) {                 // brass palm-frond wall sculpture (DSC_9441)
  const g = group(scene, x, y, z, ry);
  box(g, 0.07, 0.2, 0.05, 0, 0, 0.03, M.brass);
  const spikes = [[-0.95, 0.42], [-0.8, 0.6], [-0.62, 0.5], [-0.45, 0.78], [-0.3, 0.58], [-0.17, 0.86], [-0.05, 0.66], [0.08, 0.9], [0.2, 0.62], [0.34, 0.8], [0.5, 0.54], [0.66, 0.7], [0.82, 0.48], [0.97, 0.56]];
  spikes.forEach(([a, L], i) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.026, L, 4), M.brass);
    c.scale.z = 0.3; c.position.set(Math.sin(a) * L / 2, Math.cos(a) * L / 2 + 0.05, 0.035 + (i % 3) * 0.012);
    c.rotation.z = -a; c.castShadow = true; g.add(c);
  });
}
function dracaena(x, z) {                              // tall plant in dark ribbed planter (DSC_8415)
  const g = group(scene, x, 0, z);
  cyl(g, 0.25, 0.2, 0.56, 0, 0.28, 0, M.potDark, 20);
  for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; box(g, 0.02, 0.5, 0.02, Math.cos(a) * 0.235, 0.29, Math.sin(a) * 0.235, M.potDark, { cast: false }); }
  cyl(g, 0.22, 0.22, 0.02, 0, 0.54, 0, M.soil, 16, { cast: false });
  for (const [sx, sz, hh] of [[0, 0, 1.75], [0.09, 0.05, 1.3], [-0.07, 0.08, 1.0]]) {
    rod(g, sx * 0.4, 0.54, sz * 0.4, sx, hh, sz, 0.018, M.trunk, 6);
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(blade(0.075, rnd(0.55, 0.85), rnd(0.25, 1.35), rnd(0.5, 1.3), 6), M.strap);
      m.position.set(sx, hh - rnd(0, 0.18), sz); m.rotation.y = i / 16 * PI * 2 + rnd(-0.2, 0.2); m.castShadow = true; g.add(m);
    }
  }
  col.circle(x, z, 0.28);
}
function wastebasket(x, z, mat = M.plasticBlk) {
  const g = group(scene, x, 0, z);
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.3, 18, 1, true), mat.clone()); m.material.side = THREE.DoubleSide; m.position.y = 0.15; m.castShadow = true; g.add(m);
  cyl(g, 0.11, 0.11, 0.01, 0, 0.005, 0, mat, 18);
}

// ------------------------------------------------------------------ fireplace dressing
function fireplaceDressing() {
  const cx = 3.4, zf = 12.7;
  // gilt mirror — a true mirror (DSC_9534)
  const mir = new Reflector(new THREE.PlaneGeometry(0.84, 0.84), { clipBias: 0.003, textureWidth: 512, textureHeight: 512, multisample: 0, color: 0xb8b8b8 });
  mir.rotation.y = PI; mir.position.set(cx, 1.78, zf - 0.035); mir.userData.noMerge = true; scene.add(mir);
  reflectors.push({ mesh: mir, zones: ['LIVE'] });
  const fg = group(scene, cx, 1.78, zf, PI);
  for (const [w, h, px, py] of [[0.98, 0.07, 0, 0.455], [0.98, 0.07, 0, -0.455], [0.07, 0.84, 0.455, 0], [0.07, 0.84, -0.455, 0]]) box(fg, w, h, 0.045, px, py, 0.022, M.gold);
  sconceBrass(cx - 0.98, 1.55, zf - 0.001, PI); sconceBrass(cx + 0.98, 1.55, zf - 0.001, PI);
  // lava-rock bed, grate, charred logs, pewter andirons (DSC_8126)
  const g = group(scene, cx, 0.014, zf + 0.2, PI);
  const bed = sph(g, 0.5, 0, 0, 0, M.ash, { sy: 0.06, sz: 0.5, cast: false });
  void bed;
  for (let i = 0; i < 5; i++) box(g, 0.012, 0.012, 0.3, -0.3 + i * 0.15, 0.1, 0, M.iron);
  box(g, 0.66, 0.012, 0.012, 0, 0.1, 0.14, M.iron); box(g, 0.66, 0.012, 0.012, 0, 0.1, -0.14, M.iron);
  for (const [lx, ly, lz, r, L, rz] of [[0, 0.16, 0.05, 0.065, 0.62, 0.05], [0.03, 0.17, -0.07, 0.055, 0.56, -0.08], [-0.04, 0.27, 0, 0.05, 0.5, 0.12]]) {
    const l = cyl(g, r, r * 0.9, L, lx, ly, lz, M.char, 9); l.rotation.z = PI / 2 + rz; l.rotation.y = rz;
  }
  for (const s of [-1, 1]) {
    const a = group(g, s * 0.46, 0, 0.17);
    rod(a, 0, 0.1, 0, -0.09, 0, 0.05, 0.012, M.pewter, 6); rod(a, 0, 0.1, 0, 0.09, 0, 0.05, 0.012, M.pewter, 6);
    cyl(a, 0.018, 0.022, 0.12, 0, 0.16, 0, M.pewter, 10);
    sph(a, 0.05, 0, 0.26, 0, M.pewter, { sy: 0.9, seg: 12 });
    cyl(a, 0.016, 0.022, 0.2, 0, 0.39, 0, M.pewter, 10);
    sph(a, 0.045, 0, 0.5, 0, M.pewter, { sy: 0.45, seg: 12 });
    cyl(a, 0.004, 0.02, 0.1, 0, 0.57, 0, M.pewter, 8);
    rod(a, 0, 0.1, 0, 0, 0.1, -0.32, 0.01, M.iron, 6);
  }
  // fire tools (DSC_9534, right of the opening)
  const tl = group(scene, cx + 0.92, 0, zf - 0.14);
  cyl(tl, 0.1, 0.11, 0.02, 0, 0.024, 0, M.iron, 16);
  cyl(tl, 0.01, 0.01, 0.62, 0, 0.33, 0, M.iron, 6);
  box(tl, 0.2, 0.015, 0.02, 0, 0.6, 0, M.brass);
  for (const dx of [-0.08, 0, 0.08]) { cyl(tl, 0.007, 0.007, 0.5, dx, 0.33, 0.02, M.iron, 6); cyl(tl, 0.012, 0.012, 0.09, dx, 0.62, 0.02, M.brass, 6); }
  col.circle(cx + 0.92, zf - 0.14, 0.1);

  // the fire itself (toggle with E) — as in the 2002 night photos
  const fire = group(scene, cx, 0.2, zf + 0.2);
  fire.userData.noMerge = true; fire.visible = false;
  const fm = new THREE.MeshBasicMaterial({ map: T.flame, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flames = [];
  for (let i = 0; i < 7; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.5), fm);
    f.position.set(-0.24 + i * 0.08 + rnd(-0.02, 0.02), 0.22, rnd(-0.06, 0.06)); f.userData = { ph: rnd(0, 6), sp: rnd(6, 11), noMerge: true };
    fire.add(f); flames.push(f);
  }
  const L = new THREE.PointLight(0xff8a30, 0, 9, 1.5); L.position.set(0, 0.35, -0.35); fire.add(L);
  let lit = false;
  tickers.push((t) => {
    if (!lit) return;
    for (const f of flames) { const s = 0.75 + 0.35 * Math.sin(t * f.userData.sp + f.userData.ph) + 0.12 * Math.sin(t * 23 + f.userData.ph); f.scale.set(0.8 + 0.2 * Math.sin(t * 9 + f.userData.ph), s, 1); f.position.y = 0.25 * s; }
    L.intensity = 3.2 + Math.sin(t * 11) * 0.5 + Math.sin(t * 27.3) * 0.35;
  });
  return { toggle() { lit = !lit; fire.visible = lit; if (!lit) L.intensity = 0; return lit; }, pos: [cx, zf - 0.6] };
}

// ------------------------------------------------------------------ chandeliers
function chandelierGold(x, y, z) {                     // gilt-leaf basket & crystal drops (DSC_8053, DSC_8090)
  const g = group(scene, x, y, z);
  cyl(g, 0.06, 0.03, 0.035, 0, -0.018, 0, M.gold, 16);
  rod(g, 0, -0.03, 0, 0, -0.3, 0, 0.006, M.gold, 6);
  for (const [ry, yy, rr] of [[0.19, -0.36, 0.007], [0.21, -0.5, 0.008], [0.12, -0.6, 0.006]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(ry, rr, 6, 28), M.gold); ring.rotation.x = PI / 2; ring.position.y = yy; g.add(ring);
  }
  const leaf = (a, r, yy, tilt, sz) => {
    const p = group(g, Math.cos(a) * r, yy, Math.sin(a) * r, -a + PI / 2);
    const lf = sph(p, sz, 0, 0, 0, M.gold, { sx: 0.62, sy: 1.9, sz: 0.16, seg: 8 }); lf.rotation.x = tilt;
  };
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * PI * 2;
    leaf(a, 0.2, -0.43, 0.12 + (i % 2) * 0.22, 0.036);                 // upright crown of leaves
    leaf(a + 0.2, 0.2, -0.53, PI - 0.5 + (i % 2) * 0.2, 0.03);          // drooping skirt
    for (const [rr, dy] of [[0.225, -0.6], [0.17, -0.68]]) {
      const dr = new THREE.Mesh(new THREE.OctahedronGeometry(0.019), M.crystal); dr.scale.y = 1.7;
      dr.position.set(Math.cos(a + rr) * rr, dy - (i % 3) * 0.035, Math.sin(a + rr) * rr); g.add(dr);
    }
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * PI * 2;
    const dr = new THREE.Mesh(new THREE.OctahedronGeometry(0.02), M.crystal); dr.scale.y = 1.9; dr.position.set(Math.cos(a) * 0.08, -0.74 - (i % 2) * 0.05, Math.sin(a) * 0.08); g.add(dr);
    rod(g, Math.cos(a) * 0.19, -0.36, Math.sin(a) * 0.19, 0, -0.3, 0, 0.003, M.gold, 4);
  }
  const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), M.crystal); fin.scale.y = 1.8; fin.position.y = -0.84; g.add(fin);
  for (let i = 0; i < 4; i++) sph(g, 0.022, Math.cos(i * PI / 2) * 0.09, -0.46, Math.sin(i * PI / 2) * 0.09, M.bulb, { cast: false, seg: 8 });
  addLamp(g, 0, -0.6, 0, 0xffd9a0, 2.2, 8, 'ceiling');
}
function chandelierHall(x, y, z) {                     // small bronze 5-arm (DSC_8048, DSC_8756)
  const g = group(scene, x, y, z);
  cyl(g, 0.06, 0.04, 0.03, 0, -0.015, 0, M.bronze, 14);
  rod(g, 0, -0.03, 0, 0, -0.3, 0, 0.007, M.bronze, 6);
  sph(g, 0.04, 0, -0.36, 0, M.bronze, { sy: 1.5, seg: 10 });
  cyl(g, 0.012, 0.03, 0.12, 0, -0.5, 0, M.bronze, 8);
  sph(g, 0.022, 0, -0.58, 0, M.bronze, { seg: 8 });
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * PI * 2, cx = Math.cos(a), cz = Math.sin(a);
    rod(g, 0, -0.48, 0, cx * 0.1, -0.55, cz * 0.1, 0.007, M.bronze, 6);
    rod(g, cx * 0.1, -0.55, cz * 0.1, cx * 0.19, -0.5, cz * 0.19, 0.007, M.bronze, 6);
    cyl(g, 0.028, 0.015, 0.015, cx * 0.19, -0.49, cz * 0.19, M.bronze, 10);
    cyl(g, 0.011, 0.011, 0.07, cx * 0.19, -0.45, cz * 0.19, M.cream, 8);
    sph(g, 0.011, cx * 0.19, -0.395, cz * 0.19, M.bulb, { cast: false, sy: 2, seg: 8 });
  }
  addLamp(g, 0, -0.5, 0, 0xffcf8a, 1.9, 7.5, 'ceiling');
}
function ceilingLight(x, y, z, intensity = 1.6) {      // small flush fixture
  const g = group(scene, x, y, z);
  cyl(g, 0.07, 0.05, 0.03, 0, -0.015, 0, M.chrome, 14);
  sph(g, 0.09, 0, -0.07, 0, M.opal, { cast: false, sy: 0.7, seg: 14 });
  addLamp(g, 0, -0.2, 0, 0xffe4bd, intensity, 6.5, 'ceiling');
}

// ------------------------------------------------------------------ dining
function diningSet(cx, cz) {
  // glass-topped walnut table on a trestle base (DSC_8053, DSC_8420)
  const g = group(scene, cx, 0, cz), w = 1.25, l = 1.7, wd = M.walnut;
  rbox(g, w, 0.045, l, 0, 0.735, 0, M.walnutTop, 0.012);
  box(g, w - 0.006, 0.012, l - 0.006, 0, 0.765, 0, M.tableGlass, { cast: false });
  box(g, w - 0.22, 0.07, l - 0.22, 0, 0.675, 0, wd);
  for (const s of [-1, 1]) {
    const a = box(g, 0.1, 0.66, 0.07, -0.17, 0.33, s * 0.44, wd); a.rotation.z = 0.2;
    const b = box(g, 0.1, 0.66, 0.07, 0.17, 0.33, s * 0.44, wd); b.rotation.z = -0.2;
    box(g, 0.74, 0.06, 0.11, 0, 0.03, s * 0.44, wd);
  }
  box(g, 0.07, 0.09, 0.88, 0, 0.2, 0, wd);
  col.box(cx, cz, w, l);
  const ch = { splat: 'open', w: 0.48, backH: 0.92, wood: wd };
  woodChair(cx - 0.02, cz - l / 2 - 0.2, 0.06, M.stripeDine, ch);
  woodChair(cx + 0.03, cz + l / 2 + 0.2, PI - 0.05, M.stripeDine, ch);
  woodChair(cx - w / 2 - 0.2, cz + 0.05, PI / 2 + 0.07, M.stripeDine, ch);
  woodChair(cx + w / 2 + 0.2, cz - 0.04, -PI / 2 - 0.04, M.stripeDine, ch);
}
function sideboard(x, z, ry) {                         // mid-century mahogany sideboard (DSC_8053)
  const g = group(scene, x, 0, z, ry), w = 1.2;
  box(g, w, 0.72, 0.45, 0, 0.5, 0, M.mahog); box(g, w + 0.03, 0.03, 0.47, 0, 0.875, 0, M.mahog);
  for (const s of [-1, 1]) { box(g, 0.05, 0.14, 0.05, s * 0.52, 0.07, 0.17, M.mahog); box(g, 0.05, 0.14, 0.05, s * 0.52, 0.07, -0.17, M.mahog); }
  for (const s of [-1, 1]) {
    box(g, 0.56, 0.16, 0.012, s * 0.295, 0.76, 0.228, M.cherry, { cast: false }); box(g, 0.14, 0.014, 0.02, s * 0.295, 0.76, 0.24, M.brass, { cast: false });
    box(g, 0.56, 0.48, 0.012, s * 0.295, 0.41, 0.228, M.cherry, { cast: false }); box(g, 0.014, 0.1, 0.02, s * 0.05, 0.45, 0.24, M.brass, { cast: false });
  }
  // orchid, brass mushroom lamp, small stereo (DSC_8053)
  cyl(g, 0.07, 0.055, 0.13, -0.05, 0.955, 0, M.pot, 14);
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(blade(0.06, 0.34, rnd(0.7, 1.3), rnd(0.2, 0.7), 5, 0.6), M.leafGreen); m.position.set(-0.05, 1.01, 0); m.rotation.y = i * 1.3; g.add(m); }
  for (const [dx, hh] of [[-0.02, 0.5], [0.03, 0.42]]) {
    rod(g, -0.05, 1.0, 0, -0.05 + dx * 2, 1.0 + hh, dx, 0.005, M.leafGreen, 5);
    for (let i = 0; i < 8; i++) sph(g, 0.03, -0.05 + dx * 2 * (0.5 + i / 16) + rnd(-0.03, 0.03), 1.0 + hh * (0.45 + i / 14), dx + rnd(-0.04, 0.04), M.orchid, { seg: 6, sz: 0.5 });
  }
  cyl(g, 0.07, 0.075, 0.015, -0.36, 0.9, 0.02, M.brass, 16); cyl(g, 0.008, 0.008, 0.2, -0.36, 1.0, 0.02, M.brass, 6);
  sph(g, 0.12, -0.36, 1.1, 0.02, M.brass, { sy: 0.4, seg: 16 });
  addLamp(g, -0.36, 1.02, 0.1, 0xffd29a, 0.5, 3);
  rbox(g, 0.22, 0.12, 0.18, 0.38, 0.95, 0.02, M.plasticBlk, 0.02); box(g, 0.2, 0.07, 0.2, 0.14, 0.925, 0.03, M.pewter);
  col.box(x, z, w, 0.47, ry);
}

// ------------------------------------------------------------------ kitchen (DSC_8055 – DSC_8063)
function kitchen() {
  const x0 = 11.23, zN = 0.12, cd = 0.63, top = 0.9;
  // base cabinets along the north wall, x 11.23 → 14.37, and an east return
  const base = (gx, gz, ry, len) => {
    const g = group(scene, gx, 0, gz, ry);                // local x along run, +z = front
    box(g, len, 0.1, cd - 0.08, len / 2, 0.05, -0.04, M.iron);
    box(g, len, top - 0.14, cd - 0.02, len / 2, 0.1 + (top - 0.14) / 2, -0.01, M.cabinet);
    const n = Math.round(len / 0.5), mw = len / n;
    for (let i = 0; i < n; i++) {
      const cxm = mw * (i + 0.5);
      box(g, mw - 0.05, 0.15, 0.014, cxm, 0.76, cd / 2 - 0.012, M.cabinet, { cast: false });
      box(g, mw - 0.05, 0.5, 0.014, cxm, 0.4, cd / 2 - 0.012, M.cabinet, { cast: false });
      box(g, mw - 0.11, 0.42, 0.006, cxm, 0.4, cd / 2 - 0.004, M.trim, { cast: false });
      sph(g, 0.014, cxm, 0.76, cd / 2 + 0.008, M.knobBlue, { cast: false, seg: 8 });
      sph(g, 0.014, cxm + (i % 2 ? -1 : 1) * (mw / 2 - 0.07), 0.6, cd / 2 + 0.008, M.knobBlue, { cast: false, seg: 8 });
    }
    return g;
  };
  const nLen = 3.14;
  base(x0, zN + cd / 2, 0, nLen);
  base(15.0 - cd / 2, zN + cd, -PI / 2, 1.25);
  col.seg(x0 + 0.3, zN + 0.3, 14.7, zN + 0.3, 0.33); col.seg(14.7, zN + 0.3, 14.7, 2.0, 0.33);
  // blue tile counter (dark) with light-blue bullnose edge; sink cut-out x 11.95→12.95
  const ctop = (xa, za, xb, zb) => { const p = tplane(scene, xb - xa, zb - za, M.tileKitDark, { ou: xa / 0.432, ov: -zb / 0.432 }); p.rotation.x = -PI / 2; p.position.set((xa + xb) / 2, top, (za + zb) / 2); };
  box(scene, 3.77, 0.04, cd, x0 + 3.77 / 2, top - 0.022, zN + cd / 2, M.cabinet, { cast: false });
  ctop(x0, zN, 11.95, zN + cd); ctop(12.95, zN, 15.0, zN + cd); ctop(11.95, zN, 12.95, zN + 0.1); ctop(11.95, zN + 0.56, 12.95, zN + cd);
  ctop(15.0 - cd, zN + cd, 15.0, zN + cd + 1.25);
  box(scene, 3.14, 0.045, 0.025, x0 + 1.57, top - 0.02, zN + cd + 0.012, M.kitEdge, { cast: false });
  box(scene, 0.025, 0.045, 1.25, 15.0 - cd - 0.012, top - 0.02, zN + cd + 0.625, M.kitEdge, { cast: false });
  // backsplash: three courses of lighter blue tile + cap (DSC_8056)
  const splash = (xa, za, xb, zb, ry) => { const L = Math.hypot(xb - xa, zb - za); const p = tplane(scene, L, 0.324, M.tileKitLight, { sv: 0.75 }); p.position.set((xa + xb) / 2, top + 0.162, (za + zb) / 2); p.rotation.y = ry; };
  splash(x0, zN + 0.004, 15.0, zN + 0.004, 0); splash(15.0 - 0.004, zN, 15.0 - 0.004, zN + cd + 1.25, -PI / 2); splash(x0 + 0.004, zN + cd, x0 + 0.004, zN, PI / 2);
  box(scene, 3.77, 0.025, 0.022, x0 + 1.885, top + 0.336, zN + 0.011, M.kitEdge, { cast: false });
  // white enamel sink + wall faucet
  { const g = group(scene, 12.45, top, zN + 0.33);
    box(g, 1.0, 0.012, 0.46, 0, 0.006, 0, M.enamel, { cast: false });
    box(g, 0.9, 0.16, 0.02, 0, -0.08, 0.2, M.enamel); box(g, 0.9, 0.16, 0.02, 0, -0.08, -0.2, M.enamel);
    box(g, 0.02, 0.16, 0.4, 0.45, -0.08, 0, M.enamel); box(g, 0.02, 0.16, 0.4, -0.45, -0.08, 0, M.enamel);
    box(g, 0.9, 0.02, 0.4, 0, -0.165, 0, M.enamel);
    box(g, 0.92, 0.012, 0.42, 0, 0.008, 0, std({ color: 0xe9eeee, roughness: 0.2 }), { cast: false }).position.y = -0.15;
    cyl(g, 0.02, 0.02, 0.005, 0, -0.152, 0, M.chrome, 10);
    box(g, 0.22, 0.035, 0.03, 0, 0.2, -0.3, M.chrome); rod(g, 0, 0.2, -0.29, 0, 0.17, -0.14, 0.012, M.chrome, 8);
    for (const s of [-1, 1]) { cyl(g, 0.02, 0.02, 0.04, s * 0.1, 0.23, -0.29, M.chrome, 8); box(g, 0.06, 0.012, 0.012, s * 0.1, 0.255, -0.29, M.chrome); }
  }
  // upper cabinets to the right of the window, and over the east return
  const upper = (gx, gz, ry, len) => { const g = group(scene, gx, 0, gz, ry); box(g, len, 0.95, 0.33, len / 2, 1.98, 0, M.cabinet);
    const n = Math.max(1, Math.round(len / 0.5)), mw = len / n;
    for (let i = 0; i < n; i++) { box(g, mw - 0.05, 0.88, 0.014, mw * (i + 0.5), 1.98, 0.17, M.cabinet, { cast: false }); box(g, mw - 0.12, 0.78, 0.006, mw * (i + 0.5), 1.98, 0.178, M.trim, { cast: false }); sph(g, 0.014, mw * (i + 0.5) - (mw / 2 - 0.07), 1.62, 0.19, M.knobBlue, { cast: false, seg: 8 }); } };
  upper(13.35, zN + 0.165, 0, 1.65); upper(15.0 - 0.165, zN + 0.33, -PI / 2, 1.55);
  // counter still life: bar tray, ice bucket, paper towel, snack basket (DSC_8056, DSC_8057)
  { const g = group(scene, 13.7, top, zN + 0.3);
    cyl(g, 0.17, 0.17, 0.012, 0, 0.008, 0, M.chrome, 24);
    cyl(g, 0.075, 0.065, 0.14, 0.02, 0.085, -0.03, M.chrome, 16); sph(g, 0.07, 0.02, 0.16, -0.03, M.chrome, { sy: 0.45, seg: 12 });
    for (const dx of [-0.08, 0.0]) cyl(g, 0.035, 0.03, 0.1, dx - 0.02, 0.065, 0.09, M.crystal, 10, { cast: false });
    box(g, 0.3, 0.03, 0.2, 0.5, 0.02, 0, M.bronze);
    const cols = [0x7a1a12, 0xc8a038, 0x2a3a1a, 0xb02020];
    cols.forEach((c, i) => { cyl(g, 0.03, 0.035, 0.19, 0.4 + i * 0.07, 0.13, (i % 2) * 0.05 - 0.02, std({ color: c, roughness: 0.15, env: 1 }), 10); cyl(g, 0.012, 0.012, 0.07, 0.4 + i * 0.07, 0.26, (i % 2) * 0.05 - 0.02, M.potDark, 6); });
    cyl(g, 0.06, 0.06, 0.25, -0.5, 0.14, 0.05, M.towel, 14); cyl(g, 0.008, 0.008, 0.3, -0.5, 0.15, 0.05, M.chrome, 6);
  }
  // Wedgewood range, west wall (DSC_8055, DSC_8062)
  { const g = group(scene, x0 + 0.36, 0, 3.6, PI / 2), w = 1.0, d = 0.66;
    for (const [lx, lz] of [[-0.46, -0.28], [0.46, -0.28], [-0.46, 0.28], [0.46, 0.28]]) box(g, 0.05, 0.08, 0.05, lx, 0.04, lz, M.enamel);
    rbox(g, w, 0.82, d, 0, 0.49, 0, M.enamel, 0.02);
    box(g, w + 0.01, 0.03, d + 0.01, 0, 0.905, 0, M.chrome);
    for (const s of [-1, 1]) { box(g, 0.3, 0.02, 0.5, s * 0.33, 0.922, 0, M.iron);
      for (const bz of [-0.13, 0.13]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 16), M.iron); t.rotation.x = PI / 2; t.position.set(s * 0.33, 0.94, bz); g.add(t); for (let k = 0; k < 4; k++) { const b = box(g, 0.15, 0.012, 0.012, s * 0.33, 0.94, bz, M.iron, { cast: false }); b.rotation.y = k * PI / 4; } } }
    box(g, 0.3, 0.022, 0.44, 0, 0.925, 0, M.pewter);
    rbox(g, w, 0.34, 0.07, 0, 1.09, -d / 2 + 0.035, M.enamel, 0.03); box(g, w - 0.08, 0.26, 0.01, 0, 1.08, -d / 2 + 0.075, M.enamel, { cast: false });
    box(g, w, 0.11, 0.02, 0, 0.83, d / 2 + 0.008, M.enamel);
    [-0.4, -0.3, -0.2, -0.04, 0.12, 0.22, 0.32].forEach((kx) => { const k = cyl(g, 0.024, 0.026, 0.03, kx, 0.835, d / 2 + 0.03, M.enamel, 12); k.rotation.x = PI / 2; box(g, 0.008, 0.045, 0.012, kx, 0.835, d / 2 + 0.048, M.enamel, { cast: false }); });
    const bd = tplane(g, 0.07, 0.07, M.badge, { su: 1, sv: 1 }); bd.position.set(0.43, 0.835, d / 2 + 0.02);
    for (const s of [-1, 1]) {
      box(g, 0.47, 0.36, 0.012, s * 0.25, 0.56, d / 2 + 0.006, M.enamel, { cast: false }); const h1 = rbox(g, 0.36, 0.03, 0.035, s * 0.25, 0.7, d / 2 + 0.035, M.chrome, 0.012); void h1;
      box(g, 0.47, 0.2, 0.012, s * 0.25, 0.25, d / 2 + 0.006, M.enamel, { cast: false }); rbox(g, 0.3, 0.028, 0.03, s * 0.25, 0.3, d / 2 + 0.032, M.chrome, 0.012);
    }
    // kettle
    sph(g, 0.085, 0.33, 0.99, 0.13, M.chrome, { sy: 0.7, seg: 16 }); cyl(g, 0.03, 0.03, 0.02, 0.33, 1.05, 0.13, M.chrome, 10);
    rod(g, 0.39, 1.0, 0.13, 0.46, 1.06, 0.13, 0.012, M.chrome, 6);
    const hd = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.007, 6, 14, PI), M.plasticBlk); hd.position.set(0.33, 1.05, 0.13); g.add(hd);
    col.box(x0 + 0.36, 3.6, 0.72, 1.0);
  }
  // rounded white refrigerator on the east wall
  { const g = group(scene, 15.0 - 0.36, 0, 2.5, -PI / 2);
    rbox(g, 0.74, 1.62, 0.68, 0, 0.83, 0, M.enamel, 0.07); box(g, 0.7, 0.01, 0.01, 0, 1.18, 0.342, M.pewter, { cast: false });
    rbox(g, 0.035, 0.26, 0.04, -0.28, 1.0, 0.36, M.chrome, 0.012);
    col.box(15.0 - 0.36, 2.5, 0.7, 0.76);
  }
  // deco sconces + schoolhouse pendant
  sconceDeco(11.6, 1.75, zN + 0.001, 0); sconceDeco(13.2, 1.75, zN + 0.001, 0); sconceDeco(x0 + 0.001, 1.9, 3.6, PI / 2);
  { const g = group(scene, 13.1, 2.8, 2.8);
    cyl(g, 0.06, 0.06, 0.02, 0, -0.01, 0, M.enamel, 16); cyl(g, 0.012, 0.012, 0.16, 0, -0.1, 0, M.enamel, 8);
    cyl(g, 0.06, 0.075, 0.05, 0, -0.2, 0, M.enamel, 16);
    sph(g, 0.15, 0, -0.31, 0, M.opal, { cast: false, sy: 0.7 }); cyl(g, 0.13, 0.15, 0.03, 0, -0.245, 0, M.opal, 20, { cast: false }); cyl(g, 0.06, 0.03, 0.04, 0, -0.43, 0, M.opal, 14, { cast: false });
    addLamp(g, 0, -0.4, 0, 0xfff0d2, 2.4, 8, 'ceiling');
  }
}

// ------------------------------------------------------------------ bedrooms
function bed(x, z, ry, w = 1.95, l = 2.08) {           // (DSC_8043, DSC_8044, DSC_8115)
  const g = group(scene, x, 0, z, ry);                 // headboard at −z
  box(g, w - 0.04, 0.34, l - 0.04, 0, 0.17, 0, M.bedSkirt);
  for (let i = 0; i < 9; i++) { box(g, 0.012, 0.32, 0.01, -w / 2 + 0.1 + i * (w - 0.2) / 8, 0.16, l / 2 - 0.015, M.blanket, { cast: false }); }
  rbox(g, w + 0.05, 0.44, l, 0, 0.51, 0.01, M.linen, 0.07);
  // charcoal wool throw across the foot
  rbox(g, w + 0.09, 0.05, 0.64, 0, 0.72, l / 2 - 0.56, M.blanket, 0.02);
  for (const s of [-1, 1]) rbox(g, 0.03, 0.3, 0.64, s * (w / 2 + 0.035), 0.58, l / 2 - 0.56, M.blanket, 0.012);
  // pillows: two euro shams standing, two sleeping pillows in front
  for (const s of [-1, 1]) {
    const p1 = rbox(g, 0.86, 0.5, 0.2, s * 0.46, 0.93, -l / 2 + 0.22, M.linen, 0.09); p1.rotation.x = -0.3;
    const p2 = rbox(g, 0.78, 0.4, 0.2, s * 0.45, 0.86, -l / 2 + 0.46, M.linen, 0.09); p2.rotation.x = -0.55;
  }
  // twin cherry headboards joined (DSC_8043)
  for (const s of [-1, 1]) {
    box(g, w / 2 - 0.02, 0.75, 0.05, s * w / 4, 0.82, -l / 2 - 0.03, M.cherry);
    box(g, w / 2 - 0.2, 0.34, 0.012, s * w / 4, 0.95, -l / 2 - 0.002, M.mahog, { cast: false });
    box(g, w / 2 - 0.02, 0.05, 0.07, s * w / 4, 1.2, -l / 2 - 0.03, M.cherry);
  }
  box(g, 0.14, 0.012, 0.09, 0.3, 0.745, -0.2, M.cushCoral, { cast: false });   // welcome card
  col.box(x, z, w, l, ry);
}
function nightstand(x, z, ry, withPhone = false) {     // cherry, one drawer, tapered legs (DSC_8043)
  const g = group(scene, x, 0, z, ry);
  box(g, 0.62, 0.035, 0.46, 0, 0.63, 0, M.cherry);
  box(g, 0.57, 0.14, 0.42, 0, 0.545, 0, M.cherry);
  box(g, 0.1, 0.025, 0.02, 0, 0.545, 0.215, M.brass, { cast: false });
  for (const [lx, lz] of [[-0.25, -0.17], [0.25, -0.17], [-0.25, 0.17], [0.25, 0.17]]) { const lg = cyl(g, 0.03, 0.017, 0.48, lx * 1.06, 0.24, lz * 1.08, M.cherry, 4); lg.rotation.y = PI / 4; }
  lampCeladon(g, -0.08, 0.648, -0.05);
  if (withPhone) phone(g, 0.17, 0.648, 0.08, -0.3); else rbox(g, 0.13, 0.07, 0.1, 0.17, 0.683, 0.08, M.plasticBlk, 0.02);
  col.circle(x, z, 0.3);
}
function vanity(x, z, ry) {                            // mirrored console, wall mirror, crystal lamps, striped stool (DSC_8045)
  const g = group(scene, x, 0, z, ry), w = 1.5, d = 0.46;
  box(g, w, 0.16, d, 0, 0.7, 0, M.cherry);
  box(g, w - 0.03, 0.006, d - 0.03, 0, 0.783, 0, M.mirror, { cast: false });
  for (const s of [-1, 1]) { box(g, 0.5, 0.11, 0.006, s * 0.42, 0.7, d / 2 + 0.003, M.mirror, { cast: false }); box(g, 0.1, 0.022, 0.02, s * 0.42, 0.7, d / 2 + 0.016, M.brass, { cast: false }); }
  for (const [lx, lz] of [[-0.7, -0.18], [0.7, -0.18], [-0.7, 0.18], [0.7, 0.18]]) { const lg = cyl(g, 0.04, 0.022, 0.62, lx, 0.31, lz, M.cherry, 4); lg.rotation.y = PI / 4; }
  lampCrystal(g, -0.55, 0.786, -0.02, true); lampCrystal(g, 0.55, 0.786, -0.02, false);
  sph(g, 0.06, 0.1, 0.83, 0.02, M.orchid, { sy: 0.7, seg: 12 });
  // frameless wall mirror with rosette screws
  const mir = new Reflector(new THREE.PlaneGeometry(1.5, 1.08), { clipBias: 0.003, textureWidth: 640, textureHeight: 448, multisample: 0, color: 0xb4b4b4 });
  mir.position.set(0, 1.62, -d / 2 - 0.02); mir.userData.noMerge = true; g.add(mir);
  reflectors.push({ mesh: mir, zones: ['BR2'] });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) cyl(g, 0.014, 0.014, 0.01, sx * 0.68, 1.62 + sy * 0.47, -d / 2 - 0.012, M.bronze, 8, { cast: false }).rotation.x = PI / 2;
  // stool
  const s = group(g, 0, 0, 0.42);
  rbox(s, 0.5, 0.13, 0.4, 0, 0.47, 0, M.stripeStool, 0.05);
  for (const [lx, lz] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]]) { const lg = cyl(s, 0.03, 0.018, 0.41, lx, 0.205, lz, M.cherry, 4); lg.rotation.y = PI / 4; }
  col.box(x, z, w, d + 0.1, ry);
}
function dresser(x, z, ry) {                           // mahogany chest with brass bar pulls + TV (DSC_8117)
  const g = group(scene, x, 0, z, ry), w = 0.96, h = 1.14, d = 0.5;
  box(g, w, h, d, 0, h / 2 + 0.02, 0, M.mahog);
  box(g, w + 0.05, 0.03, d + 0.03, 0, h + 0.035, 0, M.mahog); box(g, w + 0.03, 0.05, d + 0.02, 0, 0.025, 0, M.mahog);
  for (const s of [-1, 1]) for (const yy of [1.0, 0.84]) { box(g, 0.42, 0.14, 0.012, s * 0.225, yy, d / 2 + 0.004, M.cherry, { cast: false }); box(g, 0.12, 0.022, 0.02, s * 0.225, yy, d / 2 + 0.018, M.brass, { cast: false }); }
  for (const yy of [0.63, 0.4, 0.17]) { box(g, 0.88, 0.2, 0.012, 0, yy, d / 2 + 0.004, M.cherry, { cast: false }); box(g, 0.28, 0.022, 0.02, 0, yy, d / 2 + 0.018, M.brass, { cast: false }); }
  box(g, 0.34, 0.02, 0.22, 0, h + 0.06, 0, M.plasticBlk); box(g, 0.06, 0.08, 0.05, 0, h + 0.1, 0, M.plasticBlk);
  box(g, 0.96, 0.6, 0.04, 0, h + 0.45, 0, M.plasticBlk); box(g, 0.92, 0.54, 0.004, 0, h + 0.46, 0.022, M.screen, { cast: false });
  col.box(x, z, w, d, ry);
}
function windowDressing(xc, zFace, ry, w, drapeMat, { sheer = true, top = 2.62, stackL = 0.5, stackR = 0.5 } = {}) {
  // ry: direction the fabric faces (into the room). Drapes stacked each side, sheer across.
  const g = group(scene, xc, 0, zFace, ry);
  rod(g, -w / 2 - stackL, top, 0.08, w / 2 + stackR, top, 0.08, 0.012, M.bronze, 6);
  if (sheer) { const s = pleated(g, w + 0.1, top - 0.02, M.sheer, { amp: 0.02, pitch: 0.09, cast: false }); s.position.z = 0.05; s.renderOrder = 3; }
  if (stackL) { const d = pleated(g, stackL, top, drapeMat, { amp: 0.045, pitch: 0.12 }); d.position.set(-w / 2 - stackL / 2 + 0.05, top / 2, 0.11); }
  if (stackR) { const d = pleated(g, stackR, top, drapeMat, { amp: 0.045, pitch: 0.12 }); d.position.set(w / 2 + stackR / 2 - 0.05, top / 2, 0.11); }
  return g;
}

// ------------------------------------------------------------------ baths (DSC_8064, DSC_8103, DSC_8106, JLo 1998)
function crossHandle(g, x, y, z) {
  cyl(g, 0.022, 0.03, 0.035, x, y, z, M.chrome, 8);
  box(g, 0.075, 0.012, 0.014, x, y + 0.025, z, M.chrome, { cast: false }); box(g, 0.014, 0.012, 0.075, x, y + 0.025, z, M.chrome, { cast: false });
}
function pedestalSink(x, z, ry) {
  const g = group(scene, x, 0, z, ry);
  cyl(g, 0.085, 0.12, 0.68, 0, 0.34, -0.02, M.porcelain, 16);
  rbox(g, 0.58, 0.2, 0.48, 0, 0.78, 0, M.porcelain, 0.05);
  box(g, 0.58, 0.07, 0.04, 0, 0.9, -0.22, M.porcelain);
  const bowl = sph(g, 0.2, 0, 0.875, 0.035, std({ color: 0xdfe6e4, roughness: 0.15, env: 0.9 }), { cast: false, sy: 0.08, sz: 0.78 }); void bowl;
  cyl(g, 0.014, 0.014, 0.004, 0, 0.872, 0.03, M.chrome, 8);
  crossHandle(g, -0.12, 0.9, -0.16); crossHandle(g, 0.12, 0.9, -0.16);
  cyl(g, 0.018, 0.022, 0.07, 0, 0.915, -0.17, M.chrome, 8); rod(g, 0, 0.94, -0.17, 0, 0.92, -0.07, 0.011, M.chrome, 6);
  col.circle(x, z, 0.3);
}
function toilet(x, z, ry) {
  const g = group(scene, x, 0, z, ry);
  rbox(g, 0.5, 0.38, 0.2, 0, 0.6, -0.25, M.porcelain, 0.03); rbox(g, 0.53, 0.035, 0.23, 0, 0.805, -0.25, M.porcelain, 0.012);
  cyl(g, 0.012, 0.012, 0.06, -0.19, 0.7, -0.14, M.chrome, 6).rotation.x = PI / 2;
  cyl(g, 0.13, 0.11, 0.3, 0, 0.15, 0.02, M.porcelain, 16);
  sph(g, 0.2, 0, 0.3, 0.08, M.porcelain, { sy: 0.62, sz: 1.3 });
  const seat = cyl(g, 0.2, 0.2, 0.03, 0, 0.42, 0.08, M.porcelain, 22); seat.scale.z = 1.3;
  const lid = cyl(g, 0.195, 0.195, 0.02, 0, 0.445, 0.08, M.porcelain, 22); lid.scale.z = 1.28;
  col.circle(x, z, 0.3);
}
function tub(x, z, ry, len = 1.7, w = 0.77, h = 0.53) { // local x = length
  const g = group(scene, x, 0, z, ry);
  box(g, len, 0.06, w, 0, 0.14, 0, M.enamel);
  box(g, len, h, 0.07, 0, h / 2, w / 2 - 0.035, M.enamel); box(g, len, h, 0.07, 0, h / 2, -w / 2 + 0.035, M.enamel);
  box(g, 0.08, h, w, len / 2 - 0.04, h / 2, 0, M.enamel); box(g, 0.08, h, w, -len / 2 + 0.04, h / 2, 0, M.enamel);
  rbox(g, len + 0.01, 0.03, 0.09, 0, h, w / 2 - 0.035, M.enamel, 0.012);
  col.box(x, z, len, w, ry);
  return g;
}
function medCabinet(x, y, z, ry) {                      // white-framed mirror cabinet + deco light (DSC_8106)
  const g = group(scene, x, y, z, ry);
  box(g, 0.5, 0.66, 0.07, 0, 0, 0.035, M.enamel);
  box(g, 0.42, 0.58, 0.004, 0, 0, 0.073, M.mirror, { cast: false });
  sph(g, 0.012, -0.235, 0, 0.08, M.chrome, { cast: false, seg: 6 });
  box(g, 0.08, 0.14, 0.05, 0, 0.5, 0.025, M.enamel); box(g, 0.07, 0.11, 0.09, 0, 0.5, 0.09, M.opal, { cast: false });
  addLamp(g, 0, 0.45, 0.3, 0xfff1dc, 1.3, 5, 'ceiling');
}
function glassShelf(x, y, z, ry, w = 0.5) {
  const g = group(scene, x, y, z, ry);
  box(g, w, 0.008, 0.12, 0, 0, 0.07, M.glassTop, { cast: false });
  for (const s of [-1, 1]) { cyl(g, 0.018, 0.018, 0.02, s * (w / 2 - 0.06), -0.02, 0.01, M.chrome, 8).rotation.x = PI / 2; rod(g, s * (w / 2 - 0.06), -0.02, 0.01, s * (w / 2 - 0.06), -0.01, 0.1, 0.006, M.chrome, 5); }
}
function towelBar(x, y, z, ry, w = 0.55, n = 3) {
  const g = group(scene, x, y, z, ry);
  rod(g, -w / 2, 0, 0.06, w / 2, 0, 0.06, 0.009, M.chrome, 6);
  for (const s of [-1, 1]) rod(g, s * w / 2, 0, 0, s * w / 2, 0, 0.06, 0.009, M.chrome, 6);
  for (let i = 0; i < n; i++) { const tx = -w / 2 + w * (i + 0.5) / n; rbox(g, w / n - 0.03, 0.32 + (i % 2) * 0.05, 0.04, tx, -0.15 - (i % 2) * 0.025, 0.06, M.towel, 0.015); }
}
function showerSet(g0, rodA, rodB, y, curtainW, curtainAt, headPos, headDir) {
  rod(g0, ...rodA, ...rodB, 0.012, M.chrome, 8);
  const c = pleated(g0, curtainW, y - 0.12, M.curtain, { amp: 0.035, pitch: 0.07 });
  c.position.set(curtainAt[0], (y - 0.12) / 2 + 0.1, curtainAt[2]); c.rotation.y = curtainAt[3] || 0;
  const [hx, hy, hz] = headPos, [dx, dz] = headDir;
  rod(g0, hx, hy, hz, hx + dx * 0.14, hy - 0.05, hz + dz * 0.14, 0.01, M.chrome, 6);
  const hd = cyl(g0, 0.045, 0.02, 0.05, hx + dx * 0.16, hy - 0.07, hz + dz * 0.16, M.chrome, 12); hd.rotation.z = dx * 0.9; hd.rotation.x = -dz * 0.9;
  // "Standard" valve trio (DSC_8108)
  for (const k of [-1, 0, 1]) {
    const px = hx + (dz !== 0 ? k * 0.15 : 0) + dx * 0.012, pz = hz + (dx !== 0 ? k * 0.15 : 0) + dz * 0.012;
    const esc = cyl(g0, 0.045, 0.045, 0.012, px, 1.05, pz, M.porcelain, 14, { cast: false }); esc.rotation.z = dx ? PI / 2 : 0; esc.rotation.x = dz ? PI / 2 : 0;
    rod(g0, px, 1.05, pz, px + dx * 0.05, 1.05, pz + dz * 0.05, 0.012, M.chrome, 6);
    rod(g0, px + dx * 0.05 - dz * 0.035, 1.05, pz + dz * 0.05 - dx * 0.035, px + dx * 0.05 + dz * 0.035, 1.05, pz + dz * 0.05 + dx * 0.035, 0.007, M.chrome, 5);
    rod(g0, px + dx * 0.05, 1.015, pz + dz * 0.05, px + dx * 0.05, 1.085, pz + dz * 0.05, 0.007, M.chrome, 5);
  }
}
function soapDish(x, y, z, ry, mat) { const g = group(scene, x, y, z, ry); box(g, 0.13, 0.03, 0.07, 0, 0, 0.035, mat, { cast: false }); box(g, 0.13, 0.05, 0.012, 0, 0.02, 0.006, mat, { cast: false }); }

// ================================================================== placement
export function furnish() {
  const out = {};
  // -------------------------------------------------------------- LIVING ROOM
  // Hughes' desk at the north end, chairs either side (plan: upper-left; DSC_8086, DSC_8140)
  desk(1.95, 1.95, 0);
  woodChair(1.9, 1.2, 0, M.stripeDesk, { arms: true, w: 0.56, backH: 1.0 });
  woodChair(2.2, 2.82, PI - 0.25, M.stripeDesk, { arms: true, w: 0.56, backH: 1.0 });
  frame(1.95, 1.78, 0.121, 0, 0.72, 0.87, M.portrait, M.frameBlack, 0.022);          // portrait over the desk (DSC_8050)
  torchiere(0.62, 1.42);
  wastebasket(0.98, 2.35);
  // blue club chair + lamp table in the NE corner (plan: upper-right; DSC_8052)
  armchairBlue(5.55, 1.5, -PI / 4 - 0.15);
  { const t = sideTable(4.55, 0.78, 0.5, 0.58); lampPleated(t, 0, 0.592, 0); }
  // tall plant by the terrace doors (plan symbol; DSC_8415)
  dracaena(0.55, 5.38);
  // seating group facing the fireplace (DSC_8049, DSC_8419)
  sofaCurved(3.4, 9.0);
  coffeeTable(3.4, 10.42);
  slipperChair(1.72, 10.55, PI / 2 - 0.35); slipperChair(5.08, 10.55, -PI / 2 + 0.35);
  { const t = sideTable(1.45, 9.05); lampSquare(t, 0, 0.612, 0); }
  { const t = sideTable(5.35, 9.05); lampSquare(t, 0, 0.612, 0); }
  out.fire = fireplaceDressing();
  tvConsole(6.2, 12.25, -PI / 2 - 0.5);
  // SW corner: brass frond sculpture over a lamp table with roses (DSC_9441)
  frondSculpture(0.72, 1.28, 13.079, PI);
  { const t = sideTable(0.62, 12.62, 0.5, 0.6); lampSquare(t, -0.08, 0.612, 0.05); roses(t, 0.12, 0.612, -0.1, 0.1); }
  // pictures
  frame(6.769, 1.62, 10.6, -PI / 2, 0.58, 0.82, M.bwPhoto, M.frameBlack, 0.045);
  frame(6.769, 1.62, 1.55, -PI / 2, 0.42, 0.55, M.prints[1], M.gold, 0.03, 0.05);
  // drapes + sheers on the terrace glazing (DSC_8088, DSC_8415)
  windowDressing(0.125, 3.76, PI / 2, 2.87, M.drapeGold, { sheer: false, stackL: 0.55, stackR: 0.75 });
  { const s = pleated(scene, 1.5, 2.6, M.sheer, { amp: 0.02, pitch: 0.09, cast: false }); s.rotation.y = PI / 2; s.position.set(0.18, 1.3, 4.5); s.renderOrder = 3; }
  windowDressing(0.125, 6.6, PI / 2, 2.1, M.drapeGold, { stackL: 0.4, stackR: 0.4 });
  windowDressing(0.125, 8.65, PI / 2, 1.41, M.drapeGold, { stackL: 0.4, stackR: 0.55 });

  // -------------------------------------------------------------- DINING ROOM (DSC_8053, DSC_8420)
  diningSet(9.17, 3.05);
  chandelierGold(9.17, 2.8, 3.05);
  sideboard(10.2, 5.6, PI);
  frame(11.089, 1.62, 3.95, -PI / 2, 0.95, 1.05, M.artPurple, M.frameBlack, 0.05);
  woodChair(8.5, 0.5, 0, M.stripeDine, { splat: 'open', w: 0.48, backH: 0.92 });
  woodChair(7.3, 5.5, PI - 0.4, M.stripeDine, { splat: 'open', w: 0.48, backH: 0.92 });

  // -------------------------------------------------------------- KITCHEN
  kitchen();

  // -------------------------------------------------------------- ENTRY HALL (DSC_8048, DSC_8089, DSC_8756)
  chandelierHall(10.4, 2.68, 7.07); chandelierHall(16.4, 2.68, 6.87);
  [9.3, 9.95, 10.6].forEach((px, i) => frame(px, 1.62, 8.139, PI, 0.3, 0.42, M.prints[i], M.gold, 0.022, 0.04));
  // tall mirror panel near the front door (DSC_8048)
  { const g = group(scene, 17.45, 1.3, 8.089, PI); box(g, 1.3, 1.9, 0.012, 0, 0, 0.006, M.mirror, { cast: false }); for (const sx of [-1, 1]) for (const sy of [-1, 1]) cyl(g, 0.012, 0.012, 0.01, sx * 0.6, sy * 0.9, 0.014, M.bronze, 8, { cast: false }).rotation.x = PI / 2; }

  // -------------------------------------------------------------- BEDROOM 1 — headboard on the west wall (DSC_8115, DSC_8120, DSC_8122)
  bed(16.24, 2.55, PI / 2);
  nightstand(15.47, 1.2, PI / 2, true); nightstand(15.47, 3.9, PI / 2);
  frame(15.141, 1.78, 2.55, PI / 2, 0.4, 0.4, M.artTeal, M.frameSilver, 0.04);
  { const r = tplane(scene, 3.5, 2.75, M.floralRug, { su: 1, sv: 1 }); r.rotation.x = -PI / 2; r.rotation.z = PI / 2; r.position.set(16.75, 0.012, 2.55); }
  windowDressing(16.77, 0.125, 0, 1.4, M.drapeTaupe, { stackL: 0.45, stackR: 0.45, top: 2.55 });
  woodChair(18.05, 4.75, -PI / 2 - 0.6, M.stripeDesk, { arms: true, w: 0.56, backH: 0.98 });
  { const g = group(scene, 18.25, 0, 3.72); cyl(g, 0.3, 0.3, 0.03, 0, 0.62, 0, M.cherry, 24); cyl(g, 0.03, 0.03, 0.6, 0, 0.31, 0, M.cherry, 8); cyl(g, 0.18, 0.2, 0.03, 0, 0.015, 0, M.cherry, 16); roses(g, 0, 0.635, 0, 0.09); col.circle(18.25, 3.72, 0.3); }
  ceilingLight(16.9, 2.75, 2.8, 1.2);

  // -------------------------------------------------------------- BLUE BATH (DSC_8103 – DSC_8108, JLo 1998)
  {
    // tub on the east wall (plan), with a tiled partition at its north end
    tub(20.835, 0.8, PI / 2, 1.72, 0.77);
    box(scene, 0.77, 2.6, 0.1, 20.835, 1.3, -0.11, M.wBath);
    for (const [zz, ry] of [[-0.165, PI], [-0.055, 0]]) { const p = tplane(scene, 0.77, 1.4, M.tileBlue, { sv: 1.4 / 0.432 }); p.position.set(20.835, 0.7, zz); p.rotation.y = ry; }
    col.seg(20.5, -0.11, 21.2, -0.11, 0.06);
    showerSet(scene, [20.45, 1.98, -0.06], [20.45, 1.98, 1.66], 1.98, 0.75, [20.45, 0, 0.33, PI / 2], [20.835, 1.95, -0.05], [0, 1]);
    pedestalSink(19.95, -0.93, 0);
    medCabinet(19.95, 1.72, -1.219, 0);
    soapDish(19.62, 1.08, -1.2, 0, M.tileBlue); soapDish(20.28, 1.08, -1.2, 0, M.tileBlue);
    toilet(19.75, 1.3, PI);
    glassShelf(18.905, 1.55, -0.35, PI / 2, 0.5); towelBar(18.905, 1.2, -0.35, PI / 2, 0.55, 3);
    { const m = rbox(scene, 0.6, 0.025, 0.42, 19.7, 0.015, 0.2, M.towel, 0.01); void m; }
    wastebasket(19.3, -0.95, M.chrome);
    ceilingLight(19.9, 2.6, 0.4, 1.0);
  }

  // -------------------------------------------------------------- BEDROOM 2 — headboard on the north wall (DSC_8043 – DSC_8045, DSC_8117)
  bed(9.3, 9.42, 0);
  nightstand(7.95, 8.62, 0); nightstand(10.67, 8.62, 0, true);
  frame(6.911, 1.75, 9.5, PI / 2, 0.85, 0.55, M.artNight, M.frameBlack, 0.045);
  { const r = tplane(scene, 3.7, 2.9, M.floralRug, { su: 1, sv: 1 }); r.rotation.x = -PI / 2; r.position.set(9.3, 0.012, 9.95); }
  vanity(12.25, 11.05, -PI / 2);
  wastebasket(12.3, 12.05);
  dresser(8.25, 12.8, PI);
  windowDressing(11.33, 13.075, PI, 1.4, M.drapeTaupe, { stackL: 0.45, stackR: 0.45, top: 2.55 });
  woodChair(10.1, 12.45, PI + 0.5, M.stripeDesk, { arms: true, w: 0.56, backH: 0.98 });
  ceilingLight(9.6, 2.75, 11.3, 1.2);

  // -------------------------------------------------------------- GREEN BATH (DSC_8064 – DSC_8068)
  {
    tub(13.635, 12.69, 0, 1.95, 0.77);
    showerSet(scene, [12.66, 1.98, 12.3], [14.6, 1.98, 12.3], 1.98, 0.7, [14.22, 0, 12.3, 0], [12.67, 1.95, 12.7], [1, 0]);
    pedestalSink(14.3, 10.45, -PI / 2);
    medCabinet(14.569, 1.72, 10.45, -PI / 2);
    soapDish(14.55, 1.08, 10.05, -PI / 2, M.tileGreen);
    toilet(14.2, 11.45, -PI / 2);
    glassShelf(14.555, 1.6, 11.45, -PI / 2, 0.5);
    towelBar(12.665, 1.15, 11.3, PI / 2, 0.55, 3);
    rbox(scene, 0.45, 0.025, 0.65, 13.45, 0.015, 11.6, M.towel, 0.01);
    wastebasket(14.42, 10.95, M.chrome);
    ceilingLight(13.5, 2.6, 11.2, 1.0);
  }
  ceilingLight(13.6, 2.6, 9.0, 0.8);
  return out;
}
