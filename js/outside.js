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
      float hash(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vDir);
        float t = pow(clamp(d.y, 0.0, 1.0), 0.55);
        vec3 c = mix(horizon, top, t);
        c = mix(c, ground, smoothstep(0.0, -0.08, d.y));
        float s = max(dot(d, normalize(sunDir)), 0.0);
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

  // low-rise Hollywood: instanced boxes
  const facade = ctex(256, 256, (g, w) => {
    g.fillStyle = '#f2efe8'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},0.04)`; g.fillRect(Math.random() * w, Math.random() * w, 3, 3); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
      const x = i * w / 6 + 9, y = j * w / 4 + 16;
      g.fillStyle = Math.random() < 0.2 ? '#8fa4b4' : '#56636e'; g.fillRect(x, y, 24, 30);
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x, y, 24, 3);
      g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(x - 2, y + 30, 28, 3);
    }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, w, 5);
  }, [1, 1]);
  const roofT = ctex(128, 128, (g, w) => {
    g.fillStyle = '#d9d6cf'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '60,60,60' : '255,255,255'},0.07)`; g.fillRect(Math.random() * w, Math.random() * w, 5, 5); }
    g.strokeStyle = 'rgba(90,90,90,0.5)'; g.lineWidth = 5; g.strokeRect(3, 3, w - 6, w - 6);
    g.fillStyle = '#9a9a98'; g.fillRect(30, 34, 22, 16); g.fillRect(78, 70, 16, 22); g.fillStyle = '#b8b8b4'; g.fillRect(70, 26, 10, 10);
  }, [1, 1]);
  const sideM = std({ map: facade, roughness: 0.9, env: 0.2 }), roofM = std({ map: roofT, roughness: 0.95, env: 0.2 });
  W.buildingMat = sideM;
  const N = 1100, bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [sideM, sideM, roofM, roofM, sideM, sideM], N);
  const tallM = sideM.clone(); tallM.map = facade.clone(); tallM.map.repeat.set(1.5, 5); tallM.map.needsUpdate = true;
  const bt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), [tallM, tallM, roofM, roofM, tallM, tallM], N);
  let nLow = 0, nTall = 0;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  const lightPos = [], lightCol = [];
  for (let i = 0; i < N; i++) {
    let x, z;
    do { x = rnd(-950, 950); z = rnd(-220, 1100); } while (Math.hypot(x - 6, z - 8) < 55 || (z < -60 && Math.random() < 0.8));
    const far = Math.hypot(x, z);
    const tall = Math.random() < 0.05 + (far > 500 ? 0.06 : 0);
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

  // tree canopy + skinny fan palms
  const lumpy = (seg, rings, amp) => {            // soft, irregular canopy blob
    const geo = new THREE.SphereGeometry(1, seg, rings), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      const f = 1 + amp * (Math.sin(x * 4.1 + y * 2.3) * Math.sin(z * 3.7 - y * 1.9) + 0.6 * Math.sin(x * 7.3 - z * 6.1 + y * 5.2));
      p.setXYZ(k, x * f, y * f * (y < 0 ? 0.55 : 1), z * f);
    }
    geo.computeVertexNormals(); return geo;
  };
  const leafT = ctex(128, 128, (g, w) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 700; i++) { const v = 150 + Math.random() * 105 | 0; g.fillStyle = `rgba(${v},${v},${v},0.5)`; g.beginPath(); g.arc(Math.random() * w, Math.random() * w, 2 + Math.random() * 5, 0, 6.3); g.fill(); }
  }, [1, 1]);
  leafT.repeat.set(3, 2);
  const NT = 900, tm = new THREE.InstancedMesh(lumpy(14, 10, 0.16), std({ color: 0xffffff, map: leafT, roughness: 1, env: 0.1 }), NT);
  for (let i = 0; i < NT; i++) {
    let x, z; const near = i < 380;
    if (near) { const a = rnd(0, PI * 2), r = rnd(24, 150); x = 6 + Math.cos(a) * r * 1.3; z = 8 + Math.sin(a) * r; } else { x = rnd(-900, 900); z = rnd(-200, 1000); }
    if (x > -12 && x < 24 && z > -5 && z < 20) { x += 60; }
    const s = rnd(3.5, 8.5);
    m4.compose(new THREE.Vector3(x, GY + s * 0.8, z), q.identity(), new THREE.Vector3(s * rnd(0.9, 1.3), s, s * rnd(0.9, 1.3))); tm.setMatrixAt(i, m4);
    c.setHSL(rnd(0.24, 0.36), rnd(0.3, 0.5), rnd(0.16, 0.3)); tm.setColorAt(i, c);
  }
  tm.userData.noMerge = true; tm.frustumCulled = false; scene.add(tm);
  const NP = 90, trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.4, 1, 6), std({ color: 0x6a5a48, roughness: 1 }), NP),
    crown = new THREE.InstancedMesh(lumpy(10, 6, 0.3), std({ color: 0x3f5a2a, map: leafT, roughness: 1 }), NP);
  for (let i = 0; i < NP; i++) {
    const a = rnd(0, PI * 2), r = rnd(40, 420), x = 6 + Math.cos(a) * r, z = 60 + Math.sin(a) * r * 0.8, h = rnd(17, 27);
    m4.compose(new THREE.Vector3(x, GY + h / 2, z), q.identity(), new THREE.Vector3(1, h, 1)); trunk.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, GY + h, z), q.identity(), new THREE.Vector3(2.8, 1.5, 2.8)); crown.setMatrixAt(i, m4);
  }
  for (const o of [trunk, crown]) { o.userData.noMerge = true; o.frustumCulled = false; scene.add(o); }

  // Sunset Boulevard below, with traffic and a couple of billboards (DSC_8799, Gene N19)
  {
    const road = ctex(64, 256, (g, w, h) => { g.fillStyle = '#3a3a3c'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8c060'; g.fillRect(w / 2 - 1.5, 0, 1, h); g.fillRect(w / 2 + 0.5, 0, 1, h); g.fillStyle = '#ddd'; for (let y = 0; y < h; y += 32) { g.fillRect(w * 0.25, y, 1, 16); g.fillRect(w * 0.75, y, 1, 16); } }, [1, 1]);
    road.repeat.set(1, 60);
    const r = new THREE.Mesh(new THREE.PlaneGeometry(24, 1900), std({ map: road, roughness: 0.8 })); r.rotation.x = -PI / 2; r.rotation.z = PI / 2 - 0.12; r.position.set(0, GY + 0.3, 78); r.userData.noMerge = true; scene.add(r);
    W.cars = [];
    const carGeo = new THREE.BoxGeometry(4.4, 1.4, 1.9);
    for (let i = 0; i < 46; i++) {
      const dir = i % 2 ? 1 : -1;
      const cm = std({ color: new THREE.Color().setHSL(Math.random(), rnd(0, 0.6), rnd(0.2, 0.8)), roughness: 0.4, emissive: dir > 0 ? 0xff2010 : 0xfff0c0, emissiveIntensity: 0 });
      const car = new THREE.Mesh(carGeo, cm); car.userData = { noMerge: true, dir, lane: (dir > 0 ? 3 : -3) + (i % 4 < 2 ? 0 : dir * 4.2), u: rnd(-700, 700), sp: rnd(9, 15) };
      car.rotation.y = 0.12; scene.add(car); W.cars.push(car);
    }
    const bb = (x, z, hue, ry) => { const g = group(scene, x, GY, z, ry); cyl(g, 0.5, 0.5, 26, 0, 13, 0, std({ color: 0x555555, roughness: 0.6 }), 8, { cast: false }); const pm = std({ color: new THREE.Color().setHSL(hue, 0.7, 0.5), roughness: 0.6, emissive: new THREE.Color().setHSL(hue, 0.7, 0.5), emissiveIntensity: 0.15 }); box(g, 16, 7, 0.5, 0, 28, 0, pm, { cast: false }); g.userData.noMerge = true; g.traverse((o) => { o.userData.noMerge = true; }); return pm; };
    W.billboards = [bb(-48, 62, 0.92, 0.5), bb(70, 96, 0.55, -0.4), bb(-150, 110, 0.12, 0.2)];
  }

  // Hollywood Hills behind the hotel — chaparral slopes dotted with houses
  const hillTex = ctex(512, 512, (g, w) => {
    g.fillStyle = '#7d7a55'; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w, y = Math.random() * w, r = 3 + Math.random() * 13;
      g.fillStyle = `hsla(${70 + Math.random() * 50},${22 + Math.random() * 20}%,${16 + Math.random() * 20}%,${0.35 + Math.random() * 0.4})`;
      g.beginPath(); g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, 6.3); g.fill();
    }
    for (let i = 0; i < 26; i++) {             // winding canyon roads
      g.strokeStyle = 'rgba(190,178,150,0.45)'; g.lineWidth = 1.5; g.beginPath();
      let x = Math.random() * w, y = Math.random() * w; g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 120; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 520; i++) {            // houses
      const x = Math.random() * w, y = Math.random() * w, ww = 2 + Math.random() * 4;
      g.fillStyle = ['#efe9dc', '#e6d8c0', '#d8c9b4', '#f4f1ea', '#c9a68a'][i % 5]; g.fillRect(x, y, ww, 1.5 + Math.random() * 2);
      g.fillStyle = 'rgba(150,80,60,0.8)'; g.fillRect(x, y - 1, ww, 1);
    }
  }, [1, 1]);
  hillTex.repeat.set(5, 2);
  W.hillMat = std({ map: hillTex, roughness: 1, env: 0.1 });
  for (const [x, z, rx, ry, rz] of [[-420, -560, 420, 230, 300], [80, -640, 520, 280, 330], [560, -520, 420, 210, 280], [-120, -380, 260, 130, 190], [330, -360, 240, 120, 170], [-760, -300, 300, 150, 260], [860, -260, 300, 140, 250]]) {
    const geo = new THREE.SphereGeometry(1, 48, 20, 0, PI * 2, 0, PI / 2), p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) {        // break up the dome into ridges and canyons
      const a = Math.atan2(p.getZ(k), p.getX(k)), yy = p.getY(k);
      const f = 1 + (Math.sin(a * 5 + x) * 0.07 + Math.sin(a * 11 + z) * 0.045 + Math.sin(a * 23) * 0.02) * (1 - yy * 0.6);
      p.setXYZ(k, p.getX(k) * f, yy * (1 + Math.sin(a * 3 + x * 0.01) * 0.12), p.getZ(k) * f);
    }
    geo.computeVertexNormals();
    const hm = new THREE.Mesh(geo, W.hillMat); hm.scale.set(rx, ry, rz); hm.position.set(x, GY, z); hm.userData.noMerge = true; scene.add(hm);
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
  W.buildingMat = bm.material; W.treeMat = tm.material;
  return W;
}
