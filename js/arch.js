// Architecture of Penthouse 64, laid out from PH64.pdf at 0.024 m per plan pixel.
//   X = plan-right, Z = plan-down, origin = living room NW corner, 1 unit = 1 m.
import { Reflector } from 'three/addons/objects/Reflector.js';
import { THREE, scene, col, group, box, cyl, sph, tplane, floor, ceiling, reflectors } from './core.js';
import { M } from './tex.js';

export const WH = 3.1;                       // structural wall height
export const ROOMS = [
  { name: 'Living Room', x0: 0, z0: 0, x1: 6.84, z1: 13.2, id: 'LIV' },
  { name: 'Dining Room', x0: 6.84, z0: 0, x1: 11.16, z1: 5.93, id: 'DIN' },
  { name: 'Kitchen', x0: 11.16, z0: 0, x1: 15.07, z1: 5.93, id: 'KIT' },
  { name: 'Bedroom', x0: 15.07, z0: 0, x1: 18.77, z1: 5.52, id: 'BR1' },
  { name: 'Bath', x0: 18.77, z0: -1.34, x1: 21.34, z1: 1.73, id: 'BA1' },
  { name: 'Entry', x0: 6.84, z0: 5.52, x1: 18.94, z1: 8.21, id: 'ENT' },
  { name: 'Bedroom', x0: 6.84, z0: 8.21, x1: 12.58, z1: 13.2, id: 'BR2' },
  { name: 'Bath', x0: 12.58, z0: 9.84, x1: 14.69, z1: 13.2, id: 'BA2' },
  { name: 'Entry', x0: 12.58, z0: 8.21, x1: 14.69, z1: 9.84, id: 'VES' },
  { name: 'Terrace', x0: -9.6, z0: -1.4, x1: 0, z1: 17, id: 'TER' },
  { name: 'Terrace', x0: 0, z0: 13.2, x1: 21.2, z1: 17, id: 'TER' },
  { name: 'Terrace', x0: 14.69, z0: 8.21, x1: 21.2, z1: 13.2, id: 'TER' },
];

// wall finishes: material + whether the side carries baseboard / crown, and its ceiling height
const F = {
  ext: { mat: M.stucco, base: false, crown: false, ceil: WH },
  liv: { mat: M.wLiving, base: true, crown: true, ceil: 2.8 },
  din: { mat: M.wDining, base: true, crown: true, ceil: 2.8 },
  kit: { mat: M.wKitchen, base: true, crown: false, ceil: 2.8 },
  ent: { mat: M.wEntry, base: true, crown: true, ceil: 2.68 },
  bed: { mat: M.wBed, base: true, crown: true, ceil: 2.75 },
  bath: { mat: M.wBath, base: false, crown: false, ceil: 2.6 },
  plain: { mat: M.wPlain, base: false, crown: false, ceil: 2.7 },
};
const EXT_T = 0.24, INT_T = 0.14, DOOR_H = 2.05;

// ---------------------------------------------------------------- doors
export function doorLeaf(w, h = DOOR_H - 0.01, knob = M.chrome) {
  const g = new THREE.Group();
  box(g, w, h, 0.04, w / 2, h / 2, 0, M.door);
  const cw = (w - 0.3) / 2;
  const rows = [[0.2, 0.62], [0.95, 0.6], [1.68, 0.24]];
  for (const sg of [1, -1]) {
    for (const [y0, ph] of rows) for (let c = 0; c < 2; c++) {
      const px = 0.1 + cw / 2 + c * (cw + 0.1);
      box(g, cw, ph, 0.006, px, y0 + ph / 2, sg * 0.022, M.trim, { cast: false });
      box(g, cw - 0.05, ph - 0.05, 0.004, px, y0 + ph / 2, sg * 0.026, M.door, { cast: false });
    }
    sph(g, 0.028, w - 0.065, 1.0, sg * 0.055, knob, { cast: false });
    box(g, 0.035, 0.16, 0.008, w - 0.065, 0.98, sg * 0.024, knob, { cast: false });
  }
  return g;
}
function frenchLeaf(w, h = DOOR_H - 0.01) {
  const g = new THREE.Group();
  const st = 0.09;
  box(g, st, h, 0.04, st / 2, h / 2, 0, M.door); box(g, st, h, 0.04, w - st / 2, h / 2, 0, M.door);
  box(g, w, 0.11, 0.04, w / 2, h - 0.055, 0, M.door); box(g, w, 0.2, 0.04, w / 2, 0.1, 0, M.door);
  for (let i = 1; i < 3; i++) box(g, 0.022, h - 0.3, 0.03, st + (w - 2 * st) * i / 3, h / 2 + 0.05, 0, M.door, { cast: false });
  for (let j = 1; j < 5; j++) box(g, w - 2 * st, 0.022, 0.03, w / 2, 0.2 + (h - 0.31) * j / 5, 0, M.door, { cast: false });
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * st, h - 0.31), M.glass);
  gl.position.set(w / 2, 0.2 + (h - 0.31) / 2, 0); g.add(gl);
  for (const sg of [1, -1]) sph(g, 0.026, w - 0.045, 1.0, sg * 0.05, M.chrome, { cast: false });
  return g;
}

// ---------------------------------------------------------------- wall builder
// Local frame of every wall: +x runs p1→p2, +z is the RIGHT side of travel.
// (travel east → right = south; south → west; west → north; north → east)
export function wall(x1, z1, x2, z2, o = {}) {
  const { L = F.ext, R = F.ext, t = INT_T, open = [], h = WH } = o;
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const g = group(scene, x1, 0, z1, Math.atan2(-dz, dx));
  const W = (s) => [x1 + ux * s, z1 + uz * s];
  const mats = [M.trim, M.trim, M.trim, M.trim, R.mat, L.mat];
  const sides = [[R, 1], [L, -1]];

  const solid = (a, b, y0, y1) => {
    if (b - a < 0.005 || y1 - y0 < 0.005) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(b - a, y1 - y0, t), mats);
    m.position.set((a + b) / 2, (y0 + y1) / 2, 0); m.castShadow = m.receiveShadow = true; g.add(m);
    for (const [sd, sg] of sides) {
      if (sd.base && y0 === 0 && y1 > 0.3) {
        box(g, b - a, 0.17, 0.022, (a + b) / 2, 0.085, sg * (t / 2 + 0.011), M.trim, { cast: false });
        box(g, b - a, 0.022, 0.03, (a + b) / 2, 0.011, sg * (t / 2 + 0.015), M.trim, { cast: false });
      }
      if (sd.crown && y1 === h) {
        box(g, b - a, 0.07, 0.035, (a + b) / 2, sd.ceil - 0.035, sg * (t / 2 + 0.0175), M.trim, { cast: false });
        box(g, b - a, 0.035, 0.07, (a + b) / 2, sd.ceil - 0.0175, sg * (t / 2 + 0.035), M.trim, { cast: false });
      }
    }
    if (y0 < 1.0 && y1 > 0.45) { const A = W(a), B = W(b); col.seg(A[0], A[1], B[0], B[1], t / 2); }
  };

  const casing = (s, e, y0, y1, sg, stool) => {     // picture-frame trim on one side
    const zc = sg * (t / 2 + 0.011), cw = 0.085;
    box(g, cw, y1 - y0 + (stool ? 0 : 0), 0.022, s - cw / 2, (y0 + y1) / 2, zc, M.trim, { cast: false });
    box(g, cw, y1 - y0, 0.022, e + cw / 2, (y0 + y1) / 2, zc, M.trim, { cast: false });
    box(g, e - s + 2 * cw, cw, 0.026, (s + e) / 2, y1 + cw / 2, zc, M.trim, { cast: false });
    if (stool) {
      box(g, e - s + 2 * cw + 0.06, 0.035, 0.07, (s + e) / 2, y0 - 0.0175, sg * (t / 2 + 0.035), M.trim, { cast: false });
      box(g, e - s + 2 * cw, 0.07, 0.02, (s + e) / 2, y0 - 0.07, zc, M.trim, { cast: false });
    }
  };

  let cur = 0;
  for (const op of [...open].sort((a, b) => a.s - b.s)) {
    const { s, e, kind = 'door' } = op;
    const sill = op.sill ?? 0, head = op.head ?? (kind === 'cased' ? 2.4 : DOOR_H);
    solid(cur, s, 0, h);
    solid(s, e, 0, sill);
    solid(s, e, head, h);
    cur = e;
    const w = e - s, xc = (s + e) / 2, hh = head - sill, yc = (sill + head) / 2;
    const isg = op.int === 'L' ? -1 : 1;                       // interior side sign

    if (kind === 'door' || kind === 'cased') {
      for (const [sd, sg] of sides) if (sd !== F.ext) casing(s, e, 0, head, sg, false);
      if (op.leaf) {
        const lf = op.leaf, french = lf.french;
        const mk = (ww) => french ? frenchLeaf(ww) : doorLeaf(ww);
        const hang = (at, ww) => {
          const piv = group(g, at === 's' ? s + 0.01 : e - 0.01, 0, (lf.side === 'L' ? -1 : 1) * (t / 2 - 0.02));
          const leaf = mk(ww);
          const toR = lf.side !== 'L';
          if (at === 's') piv.rotation.y = toR ? -lf.ang : lf.ang;
          else { leaf.scale.x = -1; piv.rotation.y = toR ? lf.ang : -lf.ang; }
          piv.add(leaf);
        };
        if (lf.double) { hang('s', w / 2 - 0.01); hang('e', w / 2 - 0.01); } else hang(lf.at || 's', w - 0.02);
      }
    } else if (kind === 'window') {
      const sgs = op.int ? [isg] : [1, -1];
      for (const [sd, sg] of sides) if (sd !== F.ext) casing(s, e, sill, head, sg, true);
      // sash + glass
      const fr = 0.045;
      box(g, fr, hh, 0.05, s + fr / 2, yc, 0, M.trim); box(g, fr, hh, 0.05, e - fr / 2, yc, 0, M.trim);
      box(g, w, fr, 0.05, xc, head - fr / 2, 0, M.trim); box(g, w, fr, 0.05, xc, sill + fr / 2, 0, M.trim);
      box(g, w, 0.035, 0.04, xc, yc, 0, M.trim, { cast: false });
      if (op.mullion) box(g, 0.035, hh, 0.04, xc, yc, 0, M.trim, { cast: false });
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * fr, hh - 2 * fr), M.glass);
      gl.position.set(xc, yc, 0); g.add(gl);
      if (op.blinds !== false) {
        const zb = isg * (t / 2 - 0.045);
        const b = tplane(g, w - 0.03, hh - 0.05, M.blinds, { su: 1, sv: (hh - 0.05) / 0.05, cast: true });
        b.position.set(xc, yc - 0.02, zb);
        box(g, w - 0.02, 0.045, 0.05, xc, head - 0.025, zb, M.trim, { cast: false });
        box(g, w - 0.02, 0.025, 0.045, xc, sill + 0.03, zb, M.trim, { cast: false });
      }
      void sgs;
    } else if (kind === 'slider') {
      // sliding glass doors to the terrace (DSC_8095): white frames, two panels
      const fr = 0.05, pw = w / 2;
      box(g, w, 0.06, 0.12, xc, head - 0.03, 0, M.trim);
      box(g, fr, head, 0.12, s + fr / 2, head / 2, 0, M.trim); box(g, fr, head, 0.12, e - fr / 2, head / 2, 0, M.trim);
      box(g, w, 0.02, 0.14, xc, 0.01, 0, M.pewter, { cast: false });
      const panel = (x0, zo) => {
        const p = group(g, x0, 0, zo);
        const ph = head - 0.08;
        box(p, fr, ph, 0.035, fr / 2, ph / 2 + 0.02, 0, M.trim); box(p, fr, ph, 0.035, pw - fr / 2, ph / 2 + 0.02, 0, M.trim);
        box(p, pw, fr, 0.035, pw / 2, ph - fr / 2 + 0.02, 0, M.trim); box(p, pw, 0.08, 0.035, pw / 2, 0.06, 0, M.trim);
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(pw - 2 * fr, ph - 0.13), M.glass);
        gl.position.set(pw / 2, ph / 2 + 0.04, 0); p.add(gl);
        box(p, 0.02, 0.22, 0.05, pw - fr / 2, 1.05, 0, M.pewter, { cast: false });
      };
      if (op.openHalf === 'a') { panel(s + pw, -0.03); panel(s + pw - 0.04, 0.03); const A = W(s + pw), B = W(e); col.seg(A[0], A[1], B[0], B[1], 0.06); }
      else if (op.openHalf === 'b') { panel(s, -0.03); panel(s + 0.04, 0.03); const A = W(s), B = W(s + pw); col.seg(A[0], A[1], B[0], B[1], 0.06); }
      else { panel(s, -0.03); panel(s + pw, 0.03); const A = W(s), B = W(e); col.seg(A[0], A[1], B[0], B[1], 0.06); }
    }
  }
  solid(cur, len, 0, h);
  return g;
}

// fill the notch left at an outside L-corner of two walls
function corner(x, z, qx, qz, mat = M.stucco, t = EXT_T) {
  const s = t / 2 + 0.002;
  box(scene, s, WH, s, x + qx * s / 2, WH / 2, z + qz * s / 2, mat);
}

// a closed door set into a wall face (closets, pantry, front door)
export function closedDoor(x, z, ry, w = 0.8, knob = M.chrome) {
  const g = group(scene, x, 0, z, ry);                 // local +z = out of the wall
  const leaf = doorLeaf(w, DOOR_H - 0.01, knob); leaf.position.set(-w / 2, 0, 0.0); g.add(leaf);
  const cw = 0.085;
  box(g, cw, DOOR_H, 0.03, -w / 2 - cw / 2, DOOR_H / 2, 0.012, M.trim, { cast: false });
  box(g, cw, DOOR_H, 0.03, w / 2 + cw / 2, DOOR_H / 2, 0.012, M.trim, { cast: false });
  box(g, w + 2 * cw, cw, 0.034, 0, DOOR_H + cw / 2, 0.012, M.trim, { cast: false });
  return g;
}

// tiled wainscot on the RIGHT side of travel p1→p2 (blue / green baths)
export function wainscot(x1, z1, x2, z2, off, tileM, borderM, gaps = []) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const g = group(scene, x1, 0, z1, Math.atan2(-dz, dx));
  const run = (a, b) => {
    if (b - a < 0.02) return;
    const w = b - a, xc = (a + b) / 2, z = off + 0.012;
    const lo = tplane(g, w, 1.188, tileM, { ou: a / 0.432, sv: 11 / 4 }); lo.position.set(xc, 0.594, z);
    const bo = tplane(g, w, 0.085, borderM, { ou: a / 0.2, sv: 1 }); bo.position.set(xc, 1.188 + 0.0425, z);
    const up = tplane(g, w, 0.108, tileM, { ou: a / 0.432, sv: 0.25 }); up.position.set(xc, 1.273 + 0.054, z);
    box(g, w, 0.03, 0.03, xc, 1.396, off + 0.015, tileM, { cast: false });
  };
  let c = 0;
  for (const [s, e] of [...gaps].sort((a, b) => a[0] - b[0])) { run(c, s); c = e; }
  run(c, len);
}

export function buildArchitecture() {
  // ============================================================ floors
  floor(0, 0, 6.84, 13.2, M.wood);                                 // living — espresso hardwood
  floor(0.62, 0.95, 5.85, 11.75, M.fret, 0.012);                   // gold fret rug (DSC_8415)
  floor(6.84, 0, 11.16, 5.93, M.wood);                             // dining — hardwood
  floor(7.7, 1.45, 10.65, 4.65, M.dineRug, 0.012);                  // grey rug under table (DSC_8053)
  floor(11.16, 0, 15.07, 5.93, M.lino);                            // kitchen — cream lino
  floor(15.07, 0, 18.94, 5.52, M.carpet);                          // bedroom 1 — tan carpet
  floor(18.6, -1.5, 21.34, 1.73, M.hexBlue);                       // blue bath — hex tile
  floor(18.77, 1.73, 21.34, 3.12, M.carpet);
  floor(6.84, 8.21, 12.58, 13.2, M.carpet);                        // bedroom 2
  floor(12.58, 9.84, 14.69, 13.2, M.hexGreen);                     // green bath
  floor(14.69, 8.21, 16.03, 10.66, M.carpet);

  // entry hall: mirror-polished diagonal checker inside a black border (DSC_8048, DSC_8089)
  {
    const sh = new THREE.Shape();
    [[6.84, 5.93], [15.07, 5.93], [15.07, 5.52], [18.94, 5.52], [18.94, 8.21], [6.84, 8.21]]
      .forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
    const mir = new Reflector(new THREE.ShapeGeometry(sh), { clipBias: 0.003, textureWidth: 768, textureHeight: 768, multisample: 0, color: 0x9a9a9a });
    mir.rotation.x = -Math.PI / 2; mir.position.y = 0.0006; mir.userData.noMerge = true;
    scene.add(mir);
    const under = new THREE.Mesh(new THREE.ShapeGeometry(sh), M.black); under.rotation.x = -Math.PI / 2; under.position.y = -0.004; scene.add(under);
    reflectors.push({ mesh: mir, zones: ['ENT'] });
    const blk = M.black.clone(); blk.transparent = true; blk.opacity = 0.84; blk.depthWrite = false;
    M.blackGloss = blk;
    const strips = [[6.84, 5.93, 15.29, 6.22], [15.07, 5.52, 15.29, 5.93], [15.29, 5.52, 18.94, 5.81],
      [6.84, 7.92, 18.94, 8.21], [6.84, 6.22, 7.1, 7.92], [18.65, 5.81, 18.94, 7.92]];
    for (const [a, b, c, d] of strips) floor(a, b, c, d, blk, 0.003).renderOrder = 2;
    floor(7.1, 6.22, 15.29, 7.92, M.checker, 0.003).renderOrder = 2;
    floor(15.29, 5.81, 18.65, 7.92, M.checker, 0.003).renderOrder = 2;
    // vestibule continues the checker (seen past the bedroom door in DSC_8043)
    floor(12.58, 8.21, 14.69, 9.84, M.cream, 0.0005);
    floor(12.58, 8.21, 14.69, 9.84, M.checker, 0.003).renderOrder = 2;
  }

  // ============================================================ ceilings
  ceiling(0, 0, 6.84, 13.2, 3.05, M.ceilingLiv);
  ceiling(6.84, 0, 11.16, 5.93, 2.8, M.ceiling);
  ceiling(11.16, 0, 15.07, 5.93, 2.8, M.ceiling);
  ceiling(6.84, 5.93, 15.07, 8.21, 2.68, M.ceiling);
  ceiling(15.07, 5.52, 18.94, 8.21, 2.68, M.ceiling);
  ceiling(15.07, 0, 18.77, 5.52, 2.75, M.ceiling);
  ceiling(18.77, -1.34, 21.34, 1.73, 2.6, M.ceiling);
  ceiling(6.84, 8.21, 12.58, 13.2, 2.75, M.ceiling);
  ceiling(12.58, 8.21, 14.69, 9.84, 2.6, M.ceiling);
  ceiling(12.58, 9.84, 14.69, 13.2, 2.6, M.ceiling);
  // structural slab (keeps the sun out)
  for (const [a, b, c, d] of [[-0.15, -0.15, 19.1, 8.35], [-0.15, 8.2, 14.85, 13.35], [14.6, 8.2, 16.15, 10.8], [18.7, -1.5, 21.5, 3.25]])
    box(scene, c - a, 0.2, d - b, (a + c) / 2, WH + 0.1, (b + d) / 2, M.stucco);

  // living-room tray ceiling: perimeter soffit with rounded inner corners (DSC_8415, DSC_8140)
  {
    const x0 = 0.12, x1 = 6.77, z0 = 0.12, z1 = 13.08, ins = 0.75, r = 1.1;
    const sh = new THREE.Shape();
    sh.moveTo(x0, -z0); sh.lineTo(x1, -z0); sh.lineTo(x1, -z1); sh.lineTo(x0, -z1); sh.closePath();
    const a = x0 + ins, b = x1 - ins, c = z0 + ins, d = z1 - ins;
    const hole = new THREE.Path();
    hole.moveTo(a + r, -c); hole.lineTo(b - r, -c); hole.quadraticCurveTo(b, -c, b, -c - r);
    hole.lineTo(b, -d + r); hole.quadraticCurveTo(b, -d, b - r, -d);
    hole.lineTo(a + r, -d); hole.quadraticCurveTo(a, -d, a, -d + r);
    hole.lineTo(a, -c - r); hole.quadraticCurveTo(a, -c, a + r, -c);
    sh.holes.push(hole);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.25, bevelEnabled: false, curveSegments: 10 }), M.ceilingLiv);
    m.rotation.x = -Math.PI / 2; m.position.y = 2.8;
    scene.add(m);
    // stepped cove moulding inside the tray
    const sh2 = new THREE.Shape();
    const k = 0.06;
    sh2.moveTo(a - k, -c + k); sh2.lineTo(b + k, -c + k); sh2.lineTo(b + k, -d - k); sh2.lineTo(a - k, -d - k); sh2.closePath();
    const h2 = new THREE.Path(), a2 = a + k, b2 = b - k, c2 = c + k, d2 = d - k, r2 = r - k;
    h2.moveTo(a2 + r2, -c2); h2.lineTo(b2 - r2, -c2); h2.quadraticCurveTo(b2, -c2, b2, -c2 - r2);
    h2.lineTo(b2, -d2 + r2); h2.quadraticCurveTo(b2, -d2, b2 - r2, -d2);
    h2.lineTo(a2 + r2, -d2); h2.quadraticCurveTo(a2, -d2, a2, -d2 + r2);
    h2.lineTo(a2, -c2 - r2); h2.quadraticCurveTo(a2, -c2, a2 + r2, -c2);
    sh2.holes.push(h2);
    const m2 = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 0.06, bevelEnabled: false, curveSegments: 10 }), M.trim);
    m2.rotation.x = -Math.PI / 2; m2.position.y = 2.775; scene.add(m2);
  }

  // ============================================================ walls
  const win = (s, e, sill, head, int, extra = {}) => ({ s, e, sill, head, kind: 'window', int, ...extra });

  // --- north facade (travel east, interior on the right)
  wall(0, 0, 6.84, 0, { L: F.ext, R: F.liv, t: EXT_T, open: [win(2.9, 4.05, 0.85, 2.3, 'R')] });
  wall(6.84, 0, 11.16, 0, { L: F.ext, R: F.din, t: EXT_T, open: [win(1.55, 2.75, 0.85, 2.3, 'R')] });
  wall(11.16, 0, 15.07, 0, { L: F.ext, R: F.kit, t: EXT_T, open: [win(0.72, 1.9, 1.16, 2.25, 'R')] });
  wall(15.07, 0, 18.77, 0, { L: F.ext, R: F.bed, t: EXT_T, open: [win(1.0, 2.4, 0.72, 2.32, 'R', { blinds: false, mullion: true })] });
  // blue bath: stub, chamfer with window, north, east
  wall(18.77, 0, 18.77, -0.73, { L: F.ext, R: F.bath, t: EXT_T });
  wall(18.77, -0.73, 19.37, -1.34, { L: F.ext, R: F.bath, t: EXT_T, open: [win(0.16, 0.7, 1.46, 2.25, 'R')] });
  wall(19.37, -1.34, 21.34, -1.34, { L: F.ext, R: F.bath, t: EXT_T });
  wall(21.34, -1.34, 21.34, 3.12, { L: F.ext, R: F.bath, t: EXT_T });
  wall(21.34, 3.12, 18.77, 3.12, { L: F.ext, R: F.plain, t: EXT_T });
  wall(18.77, 3.12, 18.77, 5.52, { L: F.ext, R: F.bed, t: EXT_T });
  wall(18.77, 1.73, 21.34, 1.73, { L: F.bath, R: F.plain });
  // bedroom 1 | bath + closet (travel south: right = bedroom)
  wall(18.77, 0, 18.77, 1.73, { L: F.bath, R: F.bed, open: [{ s: 0.55, e: 1.35, leaf: { at: 'e', side: 'R', ang: 1.62 } }] });
  wall(18.77, 1.73, 18.77, 3.12, { L: F.plain, R: F.bed });
  closedDoor(18.77 - 0.071, 2.45, -Math.PI / 2, 0.8);

  // --- west facade: glass to the terrace (travel north, interior on the right). s = 13.2 − z
  wall(0, 13.2, 0, 0, {
    L: F.ext, R: F.liv, t: EXT_T, open: [
      { s: 3.84, e: 5.25, kind: 'slider', head: 2.3, openHalf: 'a' },        // bay C  z 7.95–9.36, south leaf open (second way onto the terrace)
      { s: 5.55, e: 7.65, kind: 'slider', head: 2.3 },                       // bay B  z 5.55–7.65
      { s: 8.0, e: 10.87, kind: 'slider', head: 2.3, openHalf: 'b' },        // bay A  z 2.33–5.2, north leaf open
    ],
  });
  // --- south facade (travel west)
  wall(14.69, 13.2, 12.58, 13.2, { L: F.ext, R: F.bath, t: EXT_T, open: [win(0.7, 1.4, 1.5, 2.25, 'R')] });
  wall(12.58, 13.2, 6.84, 13.2, { L: F.ext, R: F.bed, t: EXT_T, open: [win(0.55, 1.95, 0.72, 2.32, 'R', { blinds: false, mullion: true })] });
  wall(6.84, 13.2, 0, 13.2, { L: F.ext, R: F.liv, t: EXT_T, open: [win(1.3, 1.95, 0.8, 2.3, 'R'), win(4.89, 5.54, 0.8, 2.3, 'R')] });
  // --- green bath / closet 2 outer walls
  wall(14.69, 13.2, 14.69, 10.66, { L: F.bath, R: F.ext, t: EXT_T });
  wall(14.69, 10.66, 16.03, 10.66, { L: F.plain, R: F.ext, t: EXT_T });
  wall(16.03, 10.66, 16.03, 8.21, { L: F.plain, R: F.ext, t: EXT_T });
  wall(14.69, 10.66, 14.69, 9.84, { L: F.bath, R: F.plain, t: EXT_T });
  wall(14.69, 9.84, 14.69, 8.21, { L: F.plain, R: F.plain });
  closedDoor(14.69 - 0.071, 9.1, -Math.PI / 2, 0.75);

  // --- entry hall envelope
  wall(18.94, 5.52, 18.94, 8.21, { L: F.plain, R: F.ent, t: EXT_T });                              // front-door wall
  wall(18.94, 8.21, 16.03, 8.21, { L: F.ext, R: F.ent, t: EXT_T });
  wall(16.03, 8.21, 14.69, 8.21, { L: F.plain, R: F.ent });
  wall(14.69, 8.21, 12.58, 8.21, { L: F.plain, R: F.ent, open: [{ s: 0.3, e: 1.25, kind: 'cased', head: DOOR_H }] });
  wall(12.58, 8.21, 6.84, 8.21, { L: F.bed, R: F.ent });
  wall(6.84, 5.93, 11.16, 5.93, { L: F.din, R: F.ent });
  wall(11.16, 5.93, 15.07, 5.93, { L: F.kit, R: F.ent, open: [{ s: 2.36, e: 3.26, leaf: { at: 'e', side: 'L', ang: 1.75 } }] });
  wall(15.07, 5.52, 18.94, 5.52, { L: F.bed, R: F.ent, open: [{ s: 0.62, e: 1.52, leaf: { at: 's', side: 'L', ang: 1.66 } }] });
  wall(15.07, 0, 15.07, 5.52, { L: F.bed, R: F.kit });
  wall(15.07, 5.52, 15.07, 5.93, { L: F.ent, R: F.kit });

  // --- living room east wall (travel south: right = living)
  wall(6.84, 0, 6.84, 5.93, { L: F.din, R: F.liv, open: [{ s: 2.57, e: 4.37, leaf: { double: true, french: true, side: 'L', ang: 1.72 } }] });
  wall(6.84, 5.93, 6.84, 8.21, { L: F.ent, R: F.liv, open: [{ s: 0.2, e: 2.08, kind: 'cased', head: 2.42 }] });
  wall(6.84, 8.21, 6.84, 13.2, { L: F.bed, R: F.liv });

  // --- dining | kitchen, pantry block
  wall(11.16, 0, 11.16, 5.93, { L: F.kit, R: F.din, open: [{ s: 1.5, e: 2.38, leaf: { at: 's', side: 'L', ang: 1.7 } }] });
  wall(11.16, 4.61, 13.3, 4.61, { L: F.kit, R: F.plain });
  wall(13.3, 4.61, 13.3, 5.93, { L: F.kit, R: F.plain });
  corner(13.3, 4.61, 1, -1, M.wKitchen, INT_T);
  closedDoor(13.3 + 0.071, 5.27, Math.PI / 2, 0.7);

  // --- bedroom 2 | vestibule | green bath
  wall(12.58, 8.21, 12.58, 9.84, { L: F.plain, R: F.bed, open: [{ s: 0.45, e: 1.3, leaf: { at: 'e', side: 'R', ang: 1.7 } }] });
  wall(12.58, 9.84, 12.58, 13.2, { L: F.bath, R: F.bed });
  wall(12.58, 9.84, 14.69, 9.84, { L: F.plain, R: F.bath, open: [{ s: 0.22, e: 1.0, leaf: { at: 's', side: 'R', ang: 1.62 } }] });

  // outside corners
  corner(0, 0, -1, -1); corner(0, 13.2, -1, 1); corner(14.69, 13.2, 1, 1); corner(16.03, 10.66, 1, 1);
  corner(21.34, -1.34, 1, -1); corner(21.34, 3.12, 1, 1); corner(18.94, 8.21, 1, 1); corner(18.94, 5.52, 1, -1);

  // ============================================================ living room: curved north corners (DSC_8052, DSC_8086)
  {
    const r = 1.05, hgt = 2.8;
    const inward = (rr, h) => (th0) => {            // quarter cylinder whose faces point at its axis
      const g = new THREE.CylinderGeometry(rr, rr, h, 24, 1, true, th0, Math.PI / 2);
      const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
      const n = g.attributes.normal.array; for (let k = 0; k < n.length; k++) n[k] = -n[k];
      return g;
    };
    const mk = (cx, cz, th0) => {
      const m = new THREE.Mesh(inward(r, hgt)(th0), M.wLiving); m.position.set(cx, hgt / 2, cz); m.receiveShadow = true; scene.add(m);
      const b = new THREE.Mesh(inward(r - 0.02, 0.17)(th0), M.trim); b.position.set(cx, 0.085, cz); scene.add(b);
      const c = new THREE.Mesh(inward(r - 0.035, 0.07)(th0), M.trim); c.position.set(cx, hgt - 0.035, cz); scene.add(c);
      for (let i = 0; i < 5; i++) {
        const a0 = th0 + i / 5 * Math.PI / 2, a1 = th0 + (i + 1) / 5 * Math.PI / 2;
        col.seg(cx + Math.sin(a0) * r, cz + Math.cos(a0) * r, cx + Math.sin(a1) * r, cz + Math.cos(a1) * r, 0.04);
      }
    };
    mk(0.12 + r, 0.12 + r, Math.PI);          // NW
    mk(6.77 - r, 0.12 + r, Math.PI / 2);      // NE
  }

  // ============================================================ fireplace (DSC_9534, DSC_8049, DSC_8126)
  {
    const cx = 3.4, zf = 12.7, zb = 13.08, bw = 2.4, ow = 1.3, oh = 0.9, d = zb - zf;
    const pier = (bw - ow) / 2;
    const mats = M.wLiving;
    box(scene, pier, WH, d, cx - ow / 2 - pier / 2, WH / 2, (zf + zb) / 2, mats);
    box(scene, pier, WH, d, cx + ow / 2 + pier / 2, WH / 2, (zf + zb) / 2, mats);
    box(scene, ow, WH - oh, d, cx, oh + (WH - oh) / 2, (zf + zb) / 2, mats);
    // baseboard + crown wrap on the breast
    for (const sx of [-1, 1]) {
      box(scene, pier + 0.022, 0.17, 0.022, cx + sx * (ow / 2 + pier / 2 + 0.011), 0.085, zf - 0.011, M.trim, { cast: false });
      box(scene, 0.022, 0.17, d, cx + sx * (bw / 2 + 0.011), 0.085, (zf + zb) / 2, M.trim, { cast: false });
      box(scene, 0.035, 0.07, d, cx + sx * (bw / 2 + 0.0175), 2.765, (zf + zb) / 2, M.trim, { cast: false });
    }
    box(scene, bw + 0.07, 0.07, 0.035, cx, 2.765, zf - 0.0175, M.trim, { cast: false });
    col.seg(cx - bw / 2 + d / 2, zf + d / 2, cx + bw / 2 - d / 2, zf + d / 2, d / 2);
    // firebox: herringbone back, splayed sides, sooty roof
    const back = tplane(scene, ow - 0.3, oh, M.herring, { su: 1, sv: 1 });
    back.position.set(cx, oh / 2, zb - 0.02); back.rotation.y = Math.PI;
    for (const sx of [-1, 1]) {
      const sw = Math.hypot(0.15, d - 0.02);
      const sd = tplane(scene, sw, oh, M.herringSide, {});
      sd.position.set(cx + sx * (ow / 2 - 0.075), oh / 2, zf + (d - 0.02) / 2);
      sd.rotation.y = sx > 0 ? -Math.PI / 2 - Math.atan2(0.15, d - 0.02) : Math.PI / 2 + Math.atan2(0.15, d - 0.02);
    }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(ow, d), M.char); top.rotation.x = Math.PI / 2; top.position.set(cx, oh - 0.001, (zf + zb) / 2); scene.add(top);
    // hearth pavers, flush with the floor
    floor(cx - ow / 2, zf, cx + ow / 2, zb, M.hearth, 0.014);
    floor(cx - 1.0, zf - 0.55, cx + 1.0, zf, M.hearth, 0.014);
    // exterior chimney stack
    box(scene, 2.0, 7.2, 0.7, cx, 3.6, 13.2 + 0.35 + 0.1, M.stucco);
    col.seg(cx - 0.7, 13.65, cx + 0.7, 13.65, 0.4);
  }

  // ============================================================ bath tile
  // blue bath (travel clockwise so the tile faces the room)
  wainscot(18.84, 1.66, 18.84, 0, 0, M.tileBlue, M.borderBlue, [[0.31, 1.11]]);
  wainscot(18.89, 0, 18.89, -0.66, 0, M.tileBlue, M.borderBlue);
  wainscot(18.86, -0.66, 19.42, -1.22, 0, M.tileBlue, M.borderBlue);
  wainscot(19.42, -1.22, 21.22, -1.22, 0, M.tileBlue, M.borderBlue);
  wainscot(21.22, -1.22, 21.22, 1.66, 0, M.tileBlue, M.borderBlue);
  wainscot(21.22, 1.66, 18.84, 1.66, 0, M.tileBlue, M.borderBlue);
  // green bath
  wainscot(12.65, 9.91, 14.62, 9.91, 0, M.tileGreen, M.borderGreen, [[0.15, 0.93]]);
  wainscot(14.57, 9.91, 14.57, 13.08, 0, M.tileGreen, M.borderGreen);
  wainscot(14.57, 13.08, 12.65, 13.08, 0, M.tileGreen, M.borderGreen);
  wainscot(12.65, 13.08, 12.65, 9.91, 0, M.tileGreen, M.borderGreen);

  // ============================================================ front door (inside face, DSC_8089)
  {
    const g = closedDoor(18.94 - 0.121, 7.05, -Math.PI / 2, 0.92, M.brass);
    const n = tplane(g, 0.16, 0.2, M.notice, { su: 1, sv: 1 }); n.position.set(0, 1.5, 0.03);
    box(g, 0.18, 0.22, 0.012, 0, 1.5, 0.022, M.frameBlack, { cast: false });
    cyl(g, 0.035, 0.035, 0.02, 0.36, 1.18, 0.03, M.brass, 12, { cast: false }).rotation.x = Math.PI / 2;
    cyl(g, 0.075, 0.075, 0.03, 0, 2.3, 0.02, M.cream, 20, { cast: false }).rotation.x = Math.PI / 2;      // door chime
    box(g, 0.34, 0.07, 0.05, 0, 2.12, 0.03, M.bronze, { cast: false });                                  // closer
  }
}
