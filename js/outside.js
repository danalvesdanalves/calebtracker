// Terrace, awning, parapet, wicker furniture, roofline and the view over Hollywood.
import { THREE, scene, col, group, box, rbox, cyl, sph, rod, tplane, addLamp } from './core.js';
import { M, T, std, ctex } from './tex.js';
import { blade } from './furn.js';

const PI = Math.PI, rnd = (a, b) => a + Math.random() * (b - a);

// ------------------------------------------------------------------ parapet with pierced gothic panels (DSC_8094, DSC_9192)
function parapet(x1, z1, x2, z2) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const g = group(scene, x1, 0, z1, Math.atan2(-dz, dx));
  const T_ = 0.26;
  box(g, len, 0.2, T_, len / 2, 0.1, 0, M.stucco);
  box(g, len, 0.1, T_, len / 2, 0.95, 0, M.stucco);
  box(g, len + 0.05, 0.08, T_ + 0.12, len / 2, 1.04, 0, M.stucco);
  const n = len > 3.2 ? Math.max(1, Math.floor(len / 3.3)) : 0, pw = 1.6;
  let cur = 0;
  for (let i = 0; i < n; i++) {
    const pc = len * (i + 0.5) / n;
    const a = pc - pw / 2;
    if (a - cur > 0.01) box(g, a - cur, 0.7, T_, (cur + a) / 2, 0.55, 0, M.stucco);
    for (const zz of [-0.1, 0.1]) { const p = tplane(g, pw, 0.7, M.tracery, { su: 1, sv: 1, cast: true }); p.position.set(pc, 0.55, zz); }
    cur = pc + pw / 2;
  }
  if (len - cur > 0.01) box(g, len - cur, 0.7, T_, (cur + len) / 2, 0.55, 0, M.stucco);
  col.seg(x1, z1, x2, z2, 0.17).low = 1.0;          // waist-high: can be vaulted
}

// ------------------------------------------------------------------ plants
export function palm(x, z, s = 1) {                    // pygmy date palm in a glazed pot (DSC_8094)
  const g = group(scene, x, 0, z);
  const prof = [[0.001, 0], [0.2, 0], [0.3, 0.14], [0.335, 0.3], [0.29, 0.46], [0.31, 0.52], [0.27, 0.52], [0.25, 0.46]].map(([r, y]) => new THREE.Vector2(r * s, y * s));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(prof, 22), M.pot); pot.castShadow = pot.receiveShadow = true; g.add(pot);
  cyl(g, 0.255 * s, 0.255 * s, 0.01, 0, 0.47 * s, 0, M.soil, 16, { cast: false });
  const th = 0.42 * s + rnd(0, 0.25);
  cyl(g, 0.075 * s, 0.1 * s, th, 0, 0.47 * s + th / 2, 0, M.trunk, 9);
  const top = 0.47 * s + th;
  for (let i = 0; i < 20; i++) {
    const L = rnd(1.15, 1.65) * s, e0 = i < 6 ? rnd(1.0, 1.4) : rnd(0.35, 1.0);
    const m = new THREE.Mesh(blade(0.48 * s, L, e0, rnd(1.2, 2.1), 9), M.frond);
    m.position.y = top - 0.04; m.rotation.y = i * 2.4 + rnd(-0.2, 0.2); m.castShadow = true; g.add(m);
  }
  col.circle(x, z, 0.33 * s);
}

// ------------------------------------------------------------------ wicker furniture (DSC_8094, DSC_8095)
function wickerSeat(x, z, ry, w, pillows) {
  const g = group(scene, x, 0, z, ry), d = 0.86;
  for (const [lx, lz] of [[-w / 2 + 0.07, -d / 2 + 0.07], [w / 2 - 0.07, -d / 2 + 0.07], [-w / 2 + 0.07, d / 2 - 0.07], [w / 2 - 0.07, d / 2 - 0.07]]) cyl(g, 0.035, 0.03, 0.1, lx, 0.05, lz, M.wicker, 8);
  rbox(g, w, 0.26, d, 0, 0.23, 0, M.wicker, 0.05);
  const bk = rbox(g, w, 0.52, 0.17, 0, 0.6, -d / 2 + 0.1, M.wicker, 0.08); bk.rotation.x = -0.1;
  for (const s of [-1, 1]) rbox(g, 0.17, 0.3, d, s * (w / 2 - 0.085), 0.5, 0, M.wicker, 0.075);
  rbox(g, w - 0.36, 0.14, d - 0.2, 0, 0.42, 0.06, M.cushTan, 0.05);
  const nb = Math.max(1, Math.round((w - 0.36) / 0.62));
  for (let i = 0; i < nb; i++) {
    const cx = -(w - 0.36) / 2 + (w - 0.36) * (i + 0.5) / nb;
    const b = rbox(g, (w - 0.36) / nb - 0.02, 0.38, 0.14, cx, 0.66, -d / 2 + 0.24, M.cushTan, 0.06); b.rotation.x = -0.14;
    if (pillows) { const p = rbox(g, 0.4, 0.3, 0.13, cx, 0.64, -d / 2 + 0.4, M.cushCoral, 0.06); p.rotation.x = -0.3; p.rotation.z = rnd(-0.1, 0.1); }
  }
  col.box(x, z, w, d, ry);
}
function wickerTable(x, z, w, d, h) {
  const g = group(scene, x, 0, z);
  rbox(g, w, h - 0.02, d, 0, (h - 0.02) / 2 + 0.01, 0, M.wicker, 0.04);
  box(g, w - 0.03, 0.012, d - 0.03, 0, h, 0, M.glassTop, { cast: false });
  col.box(x, z, w, d);
}
function lounger(x, z, ry) {                           // wicker chaise, maroon cushion, pink head pillow (DSC_8095)
  const g = group(scene, x, 0, z, ry), w = 0.74, l = 1.95;   // +z = foot
  for (const [lx, lz] of [[-0.3, -0.85], [0.3, -0.85], [-0.3, 0.85], [0.3, 0.85]]) cyl(g, 0.03, 0.03, 0.22, lx, 0.11, lz, M.wicker, 8);
  for (const s of [-1, 1]) { const wh = cyl(g, 0.07, 0.07, 0.03, s * 0.36, 0.07, -0.82, M.iron, 14); wh.rotation.z = PI / 2; }
  rbox(g, w, 0.1, l, 0, 0.26, 0, M.wicker, 0.04);
  for (const s of [-1, 1]) rbox(g, 0.07, 0.2, 0.75, s * (w / 2 - 0.035), 0.4, -0.1, M.wicker, 0.03);
  rbox(g, w - 0.1, 0.11, 1.22, 0, 0.365, 0.33, M.cushMaroon, 0.045);
  for (let i = 0; i < 3; i++) box(g, w - 0.12, 0.004, 0.008, 0, 0.422, -0.1 + i * 0.36, M.char, { cast: false });
  const bk = group(g, 0, 0.3, -0.28); bk.rotation.x = -0.72;
  rbox(bk, w - 0.02, 0.07, 0.8, 0, 0, -0.4, M.wicker, 0.03);
  rbox(bk, w - 0.1, 0.11, 0.78, 0, 0.08, -0.4, M.cushMaroon, 0.045);
  rbox(bk, 0.42, 0.1, 0.24, 0, 0.17, -0.62, M.cushPink, 0.045);
  col.box(x, z, w, l, ry);
}
function diningChairWicker(x, z, ry) {
  const g = group(scene, x, 0, z, ry);
  for (const [lx, lz] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.22], [0.22, 0.22]]) cyl(g, 0.025, 0.02, 0.4, lx, 0.2, lz, M.wicker, 8);
  rbox(g, 0.56, 0.08, 0.54, 0, 0.42, 0, M.wicker, 0.03);
  const bk = rbox(g, 0.56, 0.5, 0.07, 0, 0.7, -0.25, M.wicker, 0.035); bk.rotation.x = -0.1;
  for (const s of [-1, 1]) rbox(g, 0.06, 0.2, 0.5, s * 0.25, 0.56, 0, M.wicker, 0.025);
  rbox(g, 0.46, 0.09, 0.46, 0, 0.49, 0.02, M.cushBlue, 0.04);
  const p = rbox(g, 0.3, 0.2, 0.09, 0, 0.66, -0.17, M.cushCoral, 0.04); p.rotation.x = -0.2;
  col.circle(x, z, 0.3);
}
function lantern(x, y, z, ry) {                        // bronze torch sconce with flame glass (DSC_8943)
  const g = group(scene, x, y, z, ry);
  box(g, 0.13, 0.3, 0.03, 0, 0, 0.015, M.bronze); box(g, 0.05, 0.05, 0.13, 0, 0.02, 0.08, M.bronze);
  cyl(g, 0.055, 0.03, 0.07, 0, 0.09, 0.14, M.bronze, 12);
  sph(g, 0.055, 0, 0.19, 0.14, M.opal, { cast: false, sy: 1.5, seg: 10 });
  addLamp(g, 0, 0.2, 0.3, 0xffb870, 0.0, 6, 'lantern');
}

function hipRoof(x0, z0, x1, z1, y, h) {
  const w = x1 - x0, d = z1 - z0, ins = Math.min(w, d) / 2, alongX = w >= d;
  const A = alongX ? [x0 + ins, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z0 + ins];
  const B = alongX ? [x1 - ins, y + h, (z0 + z1) / 2] : [(x0 + x1) / 2, y + h, z1 - ins];
  const c = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]];
  const tris = alongX
    ? [[c[0], c[1], B, 'x'], [c[0], B, A, 'x'], [c[2], c[3], A, 'x'], [c[2], A, B, 'x'], [c[1], c[2], B, 'z'], [c[3], c[0], A, 'z']]
    : [[c[1], c[2], B, 'z'], [c[1], B, A, 'z'], [c[3], c[0], A, 'z'], [c[3], A, B, 'z'], [c[0], c[1], A, 'x'], [c[2], c[3], B, 'x']];
  const pos = [], uv = [];
  for (const [p, q, r, ax] of tris) for (const v of [p, q, r]) { pos.push(...v); uv.push((ax === 'x' ? v[0] : v[2]) / 1.6, (v[1] - y) / 1.1); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  const mat = M.slate.clone(); mat.side = THREE.DoubleSide;
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.userData.noMerge = true; scene.add(m);
  return m;
}

export function buildTerrace() {
  // ---------------------------------------------------------------- deck (outline traced from PH64.pdf)
  const outline = [[-9.55, 5.33], [-6.26, 5.33], [-6.26, 0.1], [-5.47, -1.34], [-2.11, -1.34], [-1.39, 0], [0.1, 0], [0.1, 13.1], [14.6, 13.1],
    [14.6, 10.56], [15.95, 10.56], [15.95, 8.3], [21.1, 8.3], [21.1, 15.0], [14.81, 15.0], [13.92, 16.56], [9.77, 16.56], [8.88, 15.0], [4.49, 15.0], [4.49, 16.9], [-9.55, 16.9]];
  const sh = new THREE.Shape();
  outline.forEach(([x, z], i) => i ? sh.lineTo(x, -z) : sh.moveTo(x, -z));
  const geo = new THREE.ShapeGeometry(sh);
  const uv = geo.attributes.uv, p = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 2.2, p.getY(i) / 2.2);
  const deck = new THREE.Mesh(geo, M.deck); deck.rotation.x = -PI / 2; deck.position.y = -0.004; deck.receiveShadow = true; scene.add(deck);

  [[-9.55, 5.33, -6.26, 5.33], [-6.26, 5.33, -6.26, 0.1], [-6.26, 0.1, -5.47, -1.34], [-5.47, -1.34, -2.11, -1.34], [-2.11, -1.34, -1.39, 0], [-1.39, 0, -0.1, 0],
    [-9.55, 16.9, -9.55, 5.33], [4.49, 16.9, -9.55, 16.9], [4.49, 15.0, 4.49, 16.9], [8.88, 15.0, 4.49, 15.0], [9.77, 16.56, 8.88, 15.0], [13.92, 16.56, 9.77, 16.56],
    [14.81, 15.0, 13.92, 16.56], [21.1, 15.0, 14.81, 15.0]].forEach((s) => parapet(...s));
  // the rest of the hotel closes the east end
  box(scene, 0.4, 5, 6.9, 21.3, 2.5, 11.6, M.stucco); col.seg(21.15, 8.2, 21.15, 15.0, 0.1);
  box(scene, 2.5, 5, 0.4, 20.1, 2.5, 8.21, M.stucco); col.seg(18.94, 8.3, 21.2, 8.3, 0.12);

  // the hotel itself, dropping away below the terrace
  box(scene, 31.4, 34, 18.8, 5.9, -17.03, 7.8, M.stucco, { cast: false });

  // ---------------------------------------------------------------- striped awning along the west facade (DSC_8094, DSC_8409, DSC_8414)
  {
    const zA = 1.6, zB = 12.4, xW = -0.13, xO = -5.3, yW = 2.84, yO = 2.24;
    const g = new THREE.BufferGeometry();
    const sl = Math.hypot(xW - xO, yW - yO);
    g.setAttribute('position', new THREE.Float32BufferAttribute([xW, yW, zA, xW, yW, zB, xO, yO, zB, xO, yO, zA], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([zA / 0.62, sl / 0.62, zB / 0.62, sl / 0.62, zB / 0.62, 0, zA / 0.62, 0], 2));
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals();
    const aw = new THREE.Mesh(g, M.awning); aw.castShadow = true; aw.receiveShadow = true; scene.add(aw);
    const val = tplane(scene, zB - zA, 0.32, M.valance, { ou: zA / 0.62, sv: 1 }); val.rotation.y = -PI / 2; val.position.set(xO - 0.005, yO - 0.15, (zA + zB) / 2);
    for (const zz of [zA, zB]) { const sv = tplane(scene, sl, 0.32, M.valance, { sv: 1 }); sv.position.set((xW + xO) / 2, (yW + yO) / 2 - 0.15, zz); sv.rotation.z = -Math.atan2(yW - yO, xW - xO); }
    const posts = [1.7, 5.25, 8.8, 12.3];
    for (const zz of posts) {
      cyl(scene, 0.028, 0.028, yO + 0.02, xO, (yO + 0.02) / 2, zz, M.bronze, 10);
      cyl(scene, 0.07, 0.09, 0.03, xO, 0.015, zz, M.bronze, 12);
      cyl(scene, 0.012, 0.012, 0.3, xO, yO + 0.17, zz, M.bronze, 6); sph(scene, 0.035, xO, yO + 0.26, zz, M.bronze, { seg: 8 });
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.2, 8), M.bronze); sp.position.set(xO, yO + 0.42, zz); scene.add(sp);
      rod(scene, xW, yW - 0.03, zz, xO, yO - 0.02, zz, 0.018, M.bronze, 6);
      col.circle(xO, zz, 0.05);
    }
    rod(scene, xO, yO - 0.02, zA, xO, yO - 0.02, zB, 0.018, M.bronze, 6);
    rod(scene, -2.7, 2.52, zA, -2.7, 2.52, zB, 0.014, M.bronze, 6);
    // café string lights under the canvas (DSC_8937, DSC_8940)
    for (const xx of [-1.2, -2.7, -4.3]) {
      const yy = yW + (yO - yW) * ((xW - xx) / (xW - xO)) - 0.1;
      rod(scene, xx, yy, zA + 0.1, xx, yy, zB - 0.1, 0.004, M.iron, 4);
      for (let zz = zA + 0.3; zz < zB - 0.2; zz += 0.5) sph(scene, 0.022, xx, yy - 0.04, zz, M.bulb, { cast: false, seg: 8 });
    }
    addLamp(scene, -2.7, 2.2, 4.2, 0xffc47a, 0.0, 9, 'string'); addLamp(scene, -2.7, 2.2, 9.6, 0xffc47a, 0.0, 9, 'string');
    for (const zz of [1.9, 5.38, 7.8, 10.6]) lantern(-0.125, 2.3, zz, -PI / 2);
  }

  // ---------------------------------------------------------------- furniture, per the plan
  // NW bay: sofa against the parapet, coffee table, two club chairs (DSC_8094)
  wickerSeat(-3.75, -0.6, 0, 2.3, true);
  wickerTable(-3.75, 1.0, 1.15, 0.72, 0.4);
  wickerSeat(-5.35, 1.05, PI / 2, 0.88, true);
  wickerSeat(-2.15, 1.05, -PI / 2, 0.88, true);
  palm(-5.62, -0.3, 0.95); palm(-1.55, 0.55, 0.95);
  // four chaises in a row along the glass doors (plan; DSC_8095)
  [4.1, 5.46, 6.82, 8.18].forEach((zz) => lounger(-1.84, zz, -PI / 2));
  wickerTable(-1.25, 4.78, 0.46, 0.46, 0.44); wickerTable(-1.25, 7.5, 0.46, 0.46, 0.44);
  // round glass dining table for four (plan lower-left; DSC_8095, DSC_8409)
  {
    const cx = -4.32, cz = 11.45, g = group(scene, cx, 0, cz);
    cyl(g, 0.66, 0.66, 0.014, 0, 0.745, 0, M.glassTop, 36, { cast: false });
    cyl(g, 0.3, 0.36, 0.72, 0, 0.37, 0, M.wicker, 20);
    col.circle(cx, cz, 0.62);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; diningChairWicker(cx + Math.sin(a) * 1.0, cz + Math.cos(a) * 1.0, a + PI); }
    // white roses on the table (DSC_9192)
    const v = group(g, 0, 0.752, 0); cyl(v, 0.07, 0.07, 0.11, 0, 0.055, 0, M.glassTop, 14, { cast: false });
    for (let i = 0; i < 22; i++) { const a = i * 2.4, t = Math.sqrt(i / 22) * 0.12; sph(v, 0.034, Math.cos(a) * t, 0.12 + Math.sqrt(Math.max(0, 0.0144 - t * t)) * 0.7, Math.sin(a) * t, M.rose, { seg: 8 }); }
  }
  palm(-1.6, 12.75, 0.92); palm(-8.85, 16.2, 1.1); palm(-6.5, 16.25, 1.0);
  palm(-8.9, 6.0, 1.0); palm(3.8, 16.2, 0.95); palm(11.85, 15.95, 1.0); palm(20.4, 14.35, 1.05); palm(17.7, 10.4, 0.9);
  // south terrace: a quiet bench pair
  wickerSeat(7.0, 14.2, PI, 1.6, true); wickerTable(7.0, 13.65, 0.5, 0.36, 0.4);

  // ---------------------------------------------------------------- roofline: steep slate + corner turret (DSC_8941)
  hipRoof(-0.5, -0.5, 15.1, 13.7, 3.3, 4.4);
  hipRoof(14.6, -0.5, 19.45, 8.7, 3.3, 3.0);
  box(scene, 2.3, 5.2, 2.3, 20.1, 5.9, 0.3, M.stucco);
  { const cap = new THREE.Mesh(new THREE.ConeGeometry(1.9, 3.0, 4), M.slate); cap.rotation.y = PI / 4; cap.position.set(20.1, 10.0, 0.3); cap.castShadow = true; scene.add(cap); }
  box(scene, 15.7, 0.12, 0.3, 7.3, 3.26, -0.4, M.trim, { cast: false }); box(scene, 0.3, 0.12, 14.2, -0.4, 3.26, 6.6, M.trim, { cast: false }); box(scene, 15.7, 0.12, 0.3, 7.3, 3.26, 13.6, M.trim, { cast: false });
}

// ====================================================================== sky + city
export function buildWorld() {
  const W = {};
  // sky dome with sun glow
  W.skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(0x3f86d8) }, horizon: { value: new THREE.Color(0xdfe6ea) }, ground: { value: new THREE.Color(0xb9b6ac) },
      sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color(0xfff2d0) }, stars: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top, horizon, ground, sunDir, sunCol; uniform float stars; varying vec3 vDir;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.07 + 7.3; a *= 0.5; } return s; }
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float t = pow(clamp(d.y, 0.0, 1.0), 0.55);
        vec3 c = mix(horizon, top, t);
        c = mix(c, ground, smoothstep(0.0, -0.08, d.y));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        if (d.y > 0.015) {                       // thin high cloud and a few soft cumulus
          vec2 q2 = d.xz / (d.y + 0.12); float wisp = smoothstep(0.42, 0.95, fbm(q2 * vec2(0.55, 1.7) + 3.1)), cum = smoothstep(0.56, 0.78, fbm(q2 * 1.15 + 11.0));
          float shade = fbm(q2 * 1.15 + 11.25); vec3 lit = mix(horizon * 1.06, sunCol, 0.25 * step(0.01, sunCol.r)) * (1.12 - 0.35 * shade);
          c = mix(c, lit, clamp(wisp * 0.35 + cum * 0.8, 0.0, 1.0) * smoothstep(0.015, 0.16, d.y));
        }
        c += sunCol * (pow(s, 900.0) * 3.0 + pow(s, 24.0) * 0.28 + pow(s, 4.0) * 0.10);
        vec3 q = floor(d * 220.0);
        c += stars * step(0.9975, hash(q)) * smoothstep(0.02, 0.3, d.y) * vec3(0.9, 0.95, 1.0);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 32, 20), W.skyMat); sky.userData.noMerge = true; sky.frustumCulled = false; scene.add(sky);

  const GY = -30;       // street level below the penthouse
  // city floor: block pattern
  const blocks = ctex(512, 512, (g, w) => {
    g.fillStyle = '#6f6d66'; g.fillRect(0, 0, w, w);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const x = i * 128 + 8, y = j * 128 + 8;
      g.fillStyle = ['#8f8a7c', '#7d8a6a', '#9a9486', '#84806f'][(i * 3 + j) % 4]; g.fillRect(x, y, 112, 112);
      for (let k = 0; k < 14; k++) { g.fillStyle = `hsl(${rnd(25, 60)},${rnd(5, 25)}%,${rnd(55, 85)}%)`; g.fillRect(x + rnd(4, 92), y + rnd(4, 92), rnd(8, 20), rnd(8, 20)); }
      for (let k = 0; k < 10; k++) { g.fillStyle = `hsl(${rnd(85, 130)},${rnd(25, 45)}%,${rnd(22, 36)}%)`; g.beginPath(); g.arc(x + rnd(6, 106), y + rnd(6, 106), rnd(4, 9), 0, 6.3); g.fill(); }
    }
  }, [1, 1]);
  blocks.repeat.set(14, 14);
  W.groundMat = std({ map: blocks, roughness: 1, env: 0.1 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), W.groundMat); ground.rotation.x = -PI / 2; ground.position.y = GY; ground.userData.noMerge = true; scene.add(ground);

  // Hollywood: instanced blocks with proper façades — reveals, sills, balconies, cornices, stains — and cluttered roofs
  const speck = (g, w, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '30,24,18' : '255,250,240'},${a})`; g.fillRect(Math.random() * w, Math.random() * w, rnd(1, 5), rnd(1, 5)); } };
  const facadeOf = (cols, rows, style) => ctex(512, 512, (g, w) => {
    g.fillStyle = '#efeae0'; g.fillRect(0, 0, w, w); speck(g, w, 2600, 0.045);
    const cw = w / cols, rh = w / rows;
    for (let i = 0; i < 26; i++) { const x = Math.random() * w, gr = g.createLinearGradient(0, 0, 0, w * 0.6); gr.addColorStop(0, 'rgba(70,58,44,0.13)'); gr.addColorStop(1, 'rgba(70,58,44,0)'); g.fillStyle = gr; g.fillRect(x, 0, rnd(3, 14), w * 0.6); }
    for (let r = 0; r < rows; r++) {
      if (style === 'band') { g.fillStyle = 'rgba(40,34,28,0.22)'; g.fillRect(0, r * rh + rh * 0.9, w, 3); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, r * rh + rh * 0.9 - 3, w, 3); }
      for (let c = 0; c < cols; c++) {
        const ww = cw * (style === 'band' ? 0.74 : 0.5), hh = rh * (style === 'band' ? 0.56 : 0.6), x = c * cw + (cw - ww) / 2, y = r * rh + rh * 0.18, lit = Math.random();
        g.fillStyle = 'rgba(30,24,18,0.35)'; g.fillRect(x - 3, y - 3, ww + 6, hh + 5);
        const gr = g.createLinearGradient(x, y, x + ww * 0.4, y + hh); gr.addColorStop(0, lit < 0.3 ? '#8ea4b6' : '#33404c'); gr.addColorStop(1, lit < 0.3 ? '#52667a' : '#1c242c'); g.fillStyle = gr; g.fillRect(x, y, ww, hh);
        if (Math.random() < 0.45) { g.fillStyle = `rgba(226,216,196,${rnd(0.45, 0.85)})`; g.fillRect(x, y, ww, hh * rnd(0.2, 0.75)); }          // blinds, half drawn
        g.fillStyle = 'rgba(12,12,14,0.5)'; g.fillRect(x, y, ww, 4); g.fillRect(x, y, 3, hh);                                                    // reveal shadow
        g.strokeStyle = 'rgba(236,232,224,0.85)'; g.lineWidth = 2; g.strokeRect(x, y, ww, hh); g.beginPath(); g.moveTo(x + ww / 2, y); g.lineTo(x + ww / 2, y + hh); g.stroke();
        g.fillStyle = 'rgba(255,252,244,0.9)'; g.fillRect(x - 5, y + hh, ww + 10, 4); g.fillStyle = 'rgba(30,24,18,0.28)'; g.fillRect(x - 5, y + hh + 4, ww + 10, 4);
        if (style === 'flat' && (c + r) % 3 === 0) { g.fillStyle = 'rgba(28,24,20,0.3)'; g.fillRect(x - 9, y + hh * 0.55, ww + 18, hh * 0.5 + 6); g.fillStyle = 'rgba(40,40,44,0.75)'; for (let q = 0; q <= 9; q++) g.fillRect(x - 9 + q * (ww + 18) / 9, y + hh * 0.55, 1.5, hh * 0.45); g.fillRect(x - 9, y + hh * 0.55, ww + 18, 2.5); }   // little balcony
      }
    }
    g.fillStyle = 'rgba(255,253,246,0.95)'; g.fillRect(0, 0, w, 9); g.fillStyle = 'rgba(30,24,18,0.4)'; g.fillRect(0, 9, w, 5);
  }, [1, 1]);
  const roofT = ctex(256, 256, (g, w) => {
    g.fillStyle = '#c4beb3'; g.fillRect(0, 0, w, w); speck(g, w, 1800, 0.08);
    for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(60,54,46,${rnd(0.05, 0.16)})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * w, rnd(14, 44), rnd(8, 26), Math.random() * 3, 0, 6.3); g.fill(); }
    g.strokeStyle = 'rgba(90,84,76,0.35)'; g.lineWidth = 1; for (let x = 0; x < w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, w); g.stroke(); }
    g.strokeStyle = 'rgba(238,234,226,1)'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, w - 12); g.strokeStyle = 'rgba(50,44,38,0.5)'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, w - 28);
    for (let i = 0; i < 7; i++) { const x = rnd(30, w - 60), y = rnd(30, w - 60), a = rnd(10, 28), b = rnd(10, 24); g.fillStyle = 'rgba(30,26,22,0.4)'; g.fillRect(x + 5, y + 5, a, b); g.fillStyle = ['#a9aaa8', '#8c8f90', '#d6d3cb'][i % 3]; g.fillRect(x, y, a, b); g.fillStyle = 'rgba(30,30,32,0.5)'; g.beginPath(); g.arc(x + a / 2, y + b / 2, Math.min(a, b) * 0.3, 0, 6.3); g.fill(); }
  }, [1, 1]);
  const facade = facadeOf(5, 3, 'flat');
  const sideM = std({ map: facade, roughness: 0.9, env: 0.2 }), roofM = std({ map: roofT, roughness: 0.95, env: 0.2 });
  W.buildingMat = sideM;
  const N = 1100, bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [sideM, sideM, roofM, roofM, sideM, sideM], N);
  const tallM = sideM.clone(); tallM.map = facadeOf(6, 6, 'band'); tallM.map.repeat.set(1, 2);
  const bt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [tallM, tallM, roofM, roofM, tallM, tallM], N);
  let nLow = 0, nTall = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  const lightPos = [], lightCol = [];
  for (let i = 0; i < N; i++) {
    let x, z;
    do { x = rnd(-950, 950); z = rnd(-220, 1100); } while (Math.hypot(x - 6, z - 8) < 55 || (z < -60 && Math.random() < 0.8));
    const far = Math.hypot(x, z);
    const tall = far > 230 && Math.random() < 0.05 + (far > 500 ? 0.06 : 0);
    const w = rnd(10, 30), d = rnd(10, 30), h = tall ? rnd(22, 70) : rnd(4, 13);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (Math.random() < 0.5 ? 0 : PI / 2) + rnd(-0.04, 0.04));
    m4.compose(new THREE.Vector3(x, GY + h / 2, z), q, new THREE.Vector3(w, h, d));
    const tgt = tall ? bt : bm, ti = tall ? nTall++ : nLow++; tgt.setMatrixAt(ti, m4);
    c.setHSL(rnd(0.06, 0.13), rnd(0.05, 0.3), rnd(0.62, 0.9)); if (Math.random() < 0.12) c.setHSL(rnd(0.0, 0.05), 0.35, 0.6);
    tgt.setColorAt(ti, c);
    const nl = tall ? 14 : 3;
    for (let k = 0; k < nl; k++) { lightPos.push(x + rnd(-w, w) / 2, GY + rnd(1.5, h), z + rnd(-d, d) / 2); const cc = Math.random(); lightCol.push(1, cc < 0.7 ? 0.82 : 0.95, cc < 0.7 ? 0.55 : 0.9); }
  }
  bm.count = nLow; bt.count = nTall;
  for (const o of [bm, bt]) { o.userData.noMerge = true; o.frustumCulled = false; scene.add(o); }

  // trees: crowns made of leaf cards round a dark core, so they break up at the edges instead of reading as balls
  const leafT = ctex(256, 256, (g, w) => {
    g.clearRect(0, 0, w, w);
    for (let i = 0; i < 620; i++) { const a = Math.random() * 6.3, r = Math.sqrt(Math.random()) * w * 0.45, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r * 0.92, v = 120 + (1 - y / w) * 110 + rnd(-30, 25) | 0; g.save(); g.translate(x, y); g.rotate(Math.random() * 6.3); g.fillStyle = `rgb(${v * 0.96 | 0},${v},${v * 0.82 | 0})`; g.beginPath(); g.ellipse(0, 0, rnd(6, 13), rnd(2.5, 5), 0, 0, 6.3); g.fill(); g.restore(); }
  }, [1, 1]);
  const cards = (n, size, spread, flat) => {
    const P = [], NR = [], UV = [], v = new THREE.Vector3(), e = new THREE.Euler(), qq = new THREE.Quaternion(), c0 = new THREE.Vector3(), nn = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const y = 1 - (i + 0.5) / n * 1.5, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996, k = spread * rnd(0.75, 1.08); c0.set(Math.cos(a) * r * k, y * k * flat, Math.sin(a) * r * k); nn.copy(c0).setY(c0.y + 0.25).normalize();
      qq.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nn).multiply(new THREE.Quaternion().setFromEuler(e.set(rnd(-0.5, 0.5), rnd(-0.5, 0.5), Math.random() * 6.3))); const z = size * rnd(0.8, 1.25);
      for (const [x, yy] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(x * z, yy * z, 0).applyQuaternion(qq).add(c0); P.push(v.x, v.y, v.z); NR.push(nn.x, nn.y, nn.z); UV.push(x / 2 + 0.5, yy / 2 + 0.5); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return geo;
  };
  const NT = 900, NEAR = 380, leafM = std({ color: 0xffffff, map: leafT, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, env: 0.1 }), coreM = std({ color: 0x20301a, roughness: 1, env: 0.05 });
  const tm = new THREE.InstancedMesh(cards(46, 0.42, 0.78, 0.8), leafM, NEAR), tf = new THREE.InstancedMesh(cards(16, 0.62, 0.62, 0.8), leafM, NT - NEAR), core = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.68, 1), coreM, NT);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.08, 1, 6), std({ color: 0x4e4032, roughness: 1 }), NEAR);
  for (let i = 0; i < NT; i++) {
    let x, z; const near = i < NEAR;
    if (near) { const a = rnd(0, PI * 2), r = rnd(24, 150); x = 6 + Math.cos(a) * r * 1.3; z = 8 + Math.sin(a) * r; } else { x = rnd(-900, 900); z = rnd(-200, 1000); }
    if (x > -12 && x < 24 && z > -5 && z < 20) { x += 60; }
    const s = rnd(3.5, 8.5); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.3);
    m4.compose(new THREE.Vector3(x, GY + s * 1.05, z), q, new THREE.Vector3(s * rnd(0.9, 1.3), s, s * rnd(0.9, 1.3))); (near ? tm : tf).setMatrixAt(near ? i : i - NEAR, m4); core.setMatrixAt(i, m4);
    c.setHSL(rnd(0.2, 0.33), rnd(0.28, 0.5), rnd(0.2, 0.36)); (near ? tm : tf).setColorAt(near ? i : i - NEAR, c);
    if (near) { m4.compose(new THREE.Vector3(x, GY + s * 0.3, z), q, new THREE.Vector3(s, s * 0.7, s)); stem.setMatrixAt(i, m4); }
  }
  // Washington palms: ringed trunk, a skirt of dead thatch and a burst of fan leaves
  const fanT = ctex(256, 256, (g, w) => { g.clearRect(0, 0, w, w); g.translate(w / 2, w * 0.98); for (let i = 0; i < 27; i++) { const a = -1.25 + i / 26 * 2.5, l = w * (0.9 - Math.abs(a) * 0.18), v = 150 + (i % 2) * 50 + rnd(-15, 15) | 0; g.save(); g.rotate(a); g.fillStyle = `rgb(${v * 0.9 | 0},${v},${v * 0.7 | 0})`; g.beginPath(); g.moveTo(-3, -w * 0.14); g.lineTo(0, -l); g.lineTo(3, -w * 0.14); g.lineTo(7, -l * 0.55); g.lineTo(-7, -l * 0.55); g.fill(); g.restore(); } g.fillStyle = 'rgb(140,150,90)'; g.fillRect(-2.5, -w * 0.36, 5, w * 0.36); }, [1, 1]);
  const crownGeo = (n, lo, hi, size) => { const P = [], NR = [], UV = [], v = new THREE.Vector3(), qq = new THREE.Quaternion(), nn = new THREE.Vector3(); for (let i = 0; i < n; i++) { qq.setFromEuler(new THREE.Euler(rnd(lo, hi), i * 2.39996, 0, 'YXZ')); const z = size * rnd(0.8, 1.15); nn.set(0, 0.6, 0.8).applyQuaternion(qq).setY(0.7).normalize(); for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 0], [0.5, 1], [-0.5, 1]]) { v.set(x * z * 0.95, y * z, -Math.pow(y, 2) * z * 0.12).applyQuaternion(qq); P.push(v.x, v.y, v.z); NR.push(nn.x, nn.y, nn.z); UV.push(x + 0.5, y); } } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(NR, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); return geo; };
  const NP = 90, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.42, 1, 8), std({ color: 0x7a6a56, roughness: 1 }), NP),
    crown = new THREE.InstancedMesh(crownGeo(34, 0.05, 1.95, 3.7), std({ color: 0x9dba62, map: fanT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.9 }), NP), skirt = new THREE.InstancedMesh(crownGeo(14, 2.4, 2.95, 1.9), std({ color: 0x9a7d52, map: fanT, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 }), NP);
  for (let i = 0; i < NP; i++) {
    const a = rnd(0, PI * 2), r = rnd(40, 420), x = 6 + Math.cos(a) * r, z = 60 + Math.sin(a) * r * 0.8, h = rnd(17, 27);
    m4.compose(new THREE.Vector3(x, GY + h / 2, z), q.identity(), new THREE.Vector3(1, h, 1)); trunk.setMatrixAt(i, m4);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.3); m4.compose(new THREE.Vector3(x, GY + h, z), q, new THREE.Vector3(1, 1, 1)); crown.setMatrixAt(i, m4); skirt.setMatrixAt(i, m4);
  }
  for (const o of [tm, tf, core, stem, trunk, crown, skirt]) { o.userData.noMerge = true; o.frustumCulled = false; scene.add(o); }

  // Sunset Boulevard below, with traffic and a couple of billboards (DSC_8799, Gene N19)
  {
    const road = ctex(64, 256, (g, w, h) => { g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8c060'; g.fillRect(w / 2 - 1.5, 0, 1, h); g.fillRect(w / 2 + 0.5, 0, 1, h); g.fillStyle = '#ddd'; for (let y = 0; y < h; y += 32) { g.fillRect(w * 0.25, y, 1, 16); g.fillRect(w * 0.75, y, 1, 16); } }, [1, 1]);
    road.repeat.set(1, 60);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(24, 1900), std({ map: road, roughness: 0.8 })); r.rotation.x = -PI / 2; r.rotation.z = PI / 2 - 0.12; r.position.set(0, GY + 0.3, 78); r.userData.noMerge = true; scene.add(r);
    W.cars = [];
    const carGeo = (() => { const sh = new THREE.Shape(); [[-2.2, -0.45], [2.2, -0.45], [2.25, 0.05], [1.3, 0.2], [0.7, 0.72], [-0.9, 0.74], [-1.6, 0.25], [-2.2, 0.2]].forEach((p, i) => (i ? sh.lineTo(...p) : sh.moveTo(...p))); const g = new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.1, bevelSegments: 1 }); g.translate(0, 0, -0.85); return g; })();
    for (let i = 0; i < 46; i++) {
      const dir = i % 2 ? 1 : -1;
      const cm = std({ color: new THREE.Color().setHSL(Math.random(), rnd(0, 0.6), rnd(0.2, 0.8)), roughness: 0.4, emissive: dir > 0 ? 0xff2010 : 0xfff0c0, emissiveIntensity: 0 });
      const car = new THREE.Mesh(carGeo, cm); car.userData = { noMerge: true, dir, lane: (dir > 0 ? 3 : -3) + (i % 4 < 2 ? 0 : dir * 4.2), u: rnd(-700, 700), sp: rnd(9, 15) };
      car.rotation.y = 0.12; scene.add(car); W.cars.push(car);
    }
    const bb = (x, z, hue, ry) => { const g = group(scene, x, GY, z, ry); cyl(g, 0.5, 0.5, 26, 0, 13, 0, std({ color: 0x555555, roughness: 0.6 }), 8, { cast: false }); const art = ctex(512, 224, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${hue * 360},62%,24%)`); gr.addColorStop(1, `hsl(${hue * 360 + 40},70%,58%)`); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,240,214,0.9)'; g.beginPath(); g.arc(w * 0.74, h * 0.46, h * 0.3, 0, 6.3); g.fill(); g.fillStyle = `hsl(${hue * 360 + 10},50%,14%)`; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * 0.8 - Math.abs(Math.sin(x * 0.02 + hue * 9)) * 44); g.lineTo(w, h); g.fill(); g.fillStyle = '#fff8ea'; g.font = 'bold 58px Georgia, serif'; g.fillText(['MIDNIGHT', 'THE CANYON', 'PALM & VINE'][Math.floor(hue * 9) % 3], 24, 84); g.font = '22px Georgia, serif'; g.fillText('ONLY ON SUNSET', 27, 120); g.strokeStyle = '#e9e6de'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); }, [1, 1]);
      const pm = std({ map: art, roughness: 0.6, emissive: 0xffffff, emissiveMap: art, emissiveIntensity: 0.15 }); box(g, 16, 7, 0.5, 0, 28, 0, pm, { cast: false }); g.userData.noMerge = true; g.traverse((o) => { o.userData.noMerge = true; }); return pm; };
    W.billboards = [bb(-48, 62, 0.92, 0.5), bb(70, 96, 0.55, -0.4), bb(-150, 110, 0.12, 0.2)];
  }

  // Hollywood Hills behind the hotel: an eroded height field with chaparral, canyon roads and houses on the benches
  {
    const H = (() => { const t = new Float32Array(65536); for (let i = 0; i < t.length; i++) t[i] = Math.random(); const v = (x, y) => t[((y & 255) << 8) | (x & 255)]; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (v(i, j) * (1 - a) + v(i + 1, j) * a) * (1 - b) + (v(i, j + 1) * (1 - a) + v(i + 1, j + 1) * a) * b; }; })();
    const height = (x, z) => {
      const d = -z - 95 - (H(x * 0.006 + 9, 4) - 0.5) * 90; if (d <= 0) return -3; let r = 0, a = 1, f = 0.0052, w = 1;
      for (let o = 0; o < 5; o++) { const q = H(x * f + o * 17, z * f + o * 5) * 2 - 1; let n = 1 - Math.sqrt(q * q + 0.02); n *= w; w = clampH(n * 1.5); r += n * a; f *= 2.05; a *= 0.4; }
      const t = Math.min(1, d / 430), rise = t * t * (3 - 2 * t); return rise * (62 + 74 * r) * (0.75 + 0.5 * H(x * 0.0021 + 3, 8)) - Math.max(0, d - 480) * 0.35;
    };
    const clampH = (v) => Math.max(0, Math.min(1, v));
    const geo = new THREE.PlaneGeometry(3000, 900, 250, 90); geo.rotateX(-PI / 2); geo.translate(60, 0, -540);
    const P = geo.attributes.position, col = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) P.setY(k, height(P.getX(k), P.getZ(k)));
    geo.computeVertexNormals(); const N3 = geo.attributes.normal, dry = new THREE.Color(0xa08c5e), brush = new THREE.Color(0x4d5a33), rock = new THREE.Color(0x8d7a5e), kk = new THREE.Color();
    for (let k = 0; k < P.count; k++) { const x = P.getX(k), z = P.getZ(k), n = H(x * 0.03, z * 0.03) * 0.6 + H(x * 0.11, z * 0.11) * 0.4; kk.copy(brush).lerp(dry, clampH((n - 0.38) * 2.6)); kk.lerp(rock, clampH((0.8 - N3.getY(k)) * 1.8)); col.set([kk.r, kk.g, kk.b], k * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, P.getX(k) / 58, P.getZ(k) / 58);
    const scrub = ctex(1024, 1024, (g, w) => {
      g.fillStyle = '#cfc8b4'; g.fillRect(0, 0, w, w); const at = (x, y, r, f) => { for (const ox of [0, w, -w]) for (const oy of [0, w, -w]) if (x + ox > -30 && x + ox < w + 30 && y + oy > -30 && y + oy < w + 30) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * 0.85, 0, 0, 6.3); f(); } };
      for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${120 + Math.random() * 60 | 0},${116 + Math.random() * 50 | 0},86,0.16)`; at(Math.random() * w, Math.random() * w, rnd(10, 28), () => g.fill()); }
      for (let i = 0; i < 5200; i++) { const x = Math.random() * w, y = Math.random() * w, r = 1.5 + Math.random() * Math.random() * 9, v = 104 + Math.random() * 62 | 0; g.fillStyle = 'rgba(50,46,34,0.28)'; at(x + r * 0.35, y + r * 0.35, r, () => g.fill()); g.fillStyle = `rgba(${v},${v + 10},${v * 0.78 | 0},0.8)`; at(x, y, r, () => g.fill()); g.fillStyle = `rgba(${v + 34},${v + 40},${v * 0.95 | 0},0.5)`; at(x - r * 0.25, y - r * 0.3, r * 0.5, () => g.fill()); }
    }, [1, 1]);
    W.hillMat = std({ map: scrub, vertexColors: true, roughness: 1, env: 0.1 }); W.hillMat.color.setScalar(1.5);
    const hill = new THREE.Mesh(geo, W.hillMat); hill.position.y = GY; hill.userData.noMerge = true; hill.frustumCulled = false; scene.add(hill);
    const villa = sideM.clone(); villa.map = facadeOf(4, 1, 'flat'); const NH = 260, hm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [villa, villa, roofM, roofM, villa, villa], NH), HT = 700, ht = new THREE.InstancedMesh(cards(12, 0.62, 0.62, 0.8), leafM, HT);
    for (let i = 0; i < NH; i++) { let x, z, t = 0, a; do { x = rnd(-900, 1000); z = rnd(-620, -110); a = Math.abs(height(x + 9, z) - height(x - 9, z)) + Math.abs(height(x, z + 9) - height(x, z - 9)); } while (a > 11 && t++ < 12); const w = rnd(9, 20), h = rnd(4, 8); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd(-0.6, 0.6)); m4.compose(new THREE.Vector3(x, GY + height(x, z) + h / 2 - 1, z), q, new THREE.Vector3(w, h, rnd(8, 14))); hm.setMatrixAt(i, m4); c.setHSL(rnd(0.05, 0.12), rnd(0.1, 0.42), rnd(0.5, 0.86)); hm.setColorAt(i, c); lightPos.push(x, GY + height(x, z) + 3, z + 7); lightCol.push(1, 0.82, 0.55); }
    for (let i = 0; i < HT; i++) { const x = rnd(-900, 1000), z = rnd(-640, -100), s = rnd(3, 6.5); q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.3); m4.compose(new THREE.Vector3(x, GY + height(x, z) + s * 0.4, z), q, new THREE.Vector3(s, s, s)); ht.setMatrixAt(i, m4); c.setHSL(rnd(0.2, 0.3), rnd(0.25, 0.42), rnd(0.18, 0.3)); ht.setColorAt(i, c); }
    for (const o of [hm, ht]) { o.userData.noMerge = true; o.frustumCulled = false; scene.add(o); }
  }

  // far skyline band: downtown to the south-east, Century City to the south-west (DSC_8409, DSC_8414)
  const skyline = ctex(4096, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cluster = (cx, n, spread, maxH) => { for (let i = 0; i < n; i++) { const x = cx + (Math.random() + Math.random() - 1) * spread, hh = maxH * (0.35 + 0.65 * Math.random()) * (1 - Math.abs(x - cx) / spread * 0.6), bw = rnd(8, 20); g.fillStyle = `rgba(${150 + rnd(-12, 12)},${165 + rnd(-10, 10)},${188 + rnd(-10, 10)},0.92)`; g.fillRect(x, h - 14 - hh, bw, hh + 14); } };
    g.fillStyle = 'rgba(165,178,196,0.9)'; g.fillRect(0, h - 16, w, 16);
    for (let x = 0; x < w; x += 6) { g.fillStyle = `rgba(${158 + rnd(-10, 10)},${172 + rnd(-8, 8)},${192 + rnd(-8, 8)},0.9)`; g.fillRect(x, h - 16 - rnd(0, 10), 6, 12); }
    cluster(w * 0.62, 40, 170, 84);   // downtown
    cluster(w * 0.9, 16, 80, 50);     // Century City
    cluster(w * 0.76, 10, 120, 26);   // Wilshire corridor
  }, [1, 1]);
  skyline.wrapS = THREE.RepeatWrapping; skyline.wrapT = THREE.ClampToEdgeWrapping;
  W.skylineMat = new THREE.MeshBasicMaterial({ map: skyline, transparent: true, depthWrite: false, fog: false, side: THREE.BackSide });
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1900, 1900, 150, 96, 1, true), W.skylineMat); ring.position.y = GY + 60; ring.userData.noMerge = true; ring.frustumCulled = false; scene.add(ring);

  // night: a carpet of lights across the basin (Gene N19, DSC_8799)
  for (let i = 0; i < 5000; i++) { const x = rnd(-1500, 1500), z = rnd(-150, 1700); lightPos.push(x, GY + rnd(1, 9), z); const cc = Math.random(); lightCol.push(1, cc < 0.75 ? 0.78 : 0.95, cc < 0.75 ? 0.45 : 0.85); }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lightPos, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lightCol, 3));
  W.cityLights = new THREE.Points(lg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  W.cityLights.userData.noMerge = true; W.cityLights.frustumCulled = false; W.cityLights.visible = false; scene.add(W.cityLights);
  W.treeMat = leafM;
  return W;
}
