// Room 64 Deathmatch — free-for-all, first to 30. Player + 7 bots, a bolt-action sniper and a pistol.
// Movement, accuracy and damage follow the classic tactical-shooter rules: ground friction and acceleration
// (so counter-strafing matters), shots are only accurate when you are still, headshots multiply damage.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, colliders } from './core.js';
import * as nav from './nav.js';
import { sfx, audioInit, setListener } from './audio.js';

const PI = Math.PI;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const angDiff = (a, b) => { let d = (a - b) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; return d; };
const approach = (v, t, s) => (v < t ? Math.min(t, v + s) : Math.max(t, v - s));
const $ = (id) => document.getElementById(id);

export const SCORE_LIMIT = 30;
const EYE = 1.64, EYE_CROUCH = 1.16, PR = 0.27, BOT_EYE = 1.64, RESPAWN = 3;
const FOV = 68, SCOPE_FOV = [FOV, 26, 9];
const TAN0 = Math.tan(FOV * PI / 360);

const WPN = {
  sniper: { key: 'sniper', name: 'AWP', dmg: 115, mag: 5, reload: 3.4, cycle: 1.45, draw: 1.0, speed: 3.81, scopedSpeed: 1.9,
    spreadScoped: 0.0004, spreadUnscoped: 0.05, moveSpread: 0.11, jumpSpread: 0.3, fireInacc: 0, recover: 0.3, punch: 0.05, range: 0.99, tracer: 0xfff3d0 },
  knife: { key: 'knife', name: 'KNIFE', melee: true, mag: 0, reload: 0, cycle: 0.42, stabCycle: 1.0, draw: 0.5, speed: 4.76, recover: 0.3, punch: 0, fireInacc: 0, moveSpread: 0, jumpSpread: 0, spreadStand: 0, spreadCrouch: 0 },
  pistol: { key: 'pistol', name: 'USP', dmg: 35, mag: 12, reload: 2.2, cycle: 0.14, draw: 0.7, speed: 4.57,
    spreadStand: 0.0045, spreadCrouch: 0.003, moveSpread: 0.042, jumpSpread: 0.14, fireInacc: 0.012, recover: 0.32, punch: 0.019, range: 0.9, tracer: 0xffe08a },
};
const ZONE = { head: 4, chest: 1, stomach: 1.25, legs: 0.75 };
const DIFF = {
  easy: { react: 0.75, err: 0.075, head: 0.08, scope: 0.75, turn: 7 },
  normal: { react: 0.48, err: 0.046, head: 0.22, scope: 0.5, turn: 9.5 },
  hard: { react: 0.3, err: 0.027, head: 0.45, scope: 0.34, turn: 13 },
};
const BOTS = [
  ['Bellhop', { hue: 0.0, sat: 0.62, lit: 0.34, cap: true, skin: 0, hair: 0 }], ['Concierge', { hue: 0.6, sat: 0.45, lit: 0.2, skin: 3, hair: 2 }],
  ['Valet', { hue: 0.36, sat: 0.45, lit: 0.27, skin: 1, hair: 3 }], ['Night Clerk', { hue: 0.76, sat: 0.35, lit: 0.3, skin: 2, hair: 0 }],
  ['Lifeguard', { hue: 0.07, sat: 0.75, lit: 0.5, skin: 1, hair: 4 }], ['Sommelier', { hue: 0.93, sat: 0.5, lit: 0.2, skin: 3, hair: 5 }],
  ['Doorman', { hue: 0.5, sat: 0.5, lit: 0.25, cap: true, skin: 4, hair: 3 }],
];
const SPAWNS = [[18.2, 6.9], [8, 7.05], [4.2, 3.2], [1.0, 11.4], [5.7, 6.6], [7.6, 1.2], [13.0, 2.5], [18.3, 1.2], [19.8, 0.3], [9, 12.2], [13.3, 12.0],
  [-3, 2], [-7.5, 13.5], [5, 15], [12, 14.9], [19.5, 11.5], [-4.3, 9.8], [13.6, 9.0], [-8.2, 5.5], [-0.9, 15.2]];

export function createGame({ camera, canvas, solids, hasBVH }) {
  let now = 0, state = 'menu', diff = DIFF.normal, diffKey = 'normal';
  let sens = +(localStorage.getItem('r64sens') || 1);
  const actors = [];
  const fx = new THREE.Group(); fx.userData.noMerge = true; scene.add(fx);
  const bodies = new THREE.Group(); bodies.userData.noMerge = true; scene.add(bodies);

  // ================================================================= actors
  function makeActor(name, isPlayer) {
    return { name, isPlayer, x: 0, z: 0, y: 0, vx: 0, vz: 0, vy: 0, yaw: 0, pitch: 0, crouch: 0, onGround: true, health: 100, alive: false, kills: 0, deaths: 0,
      wpn: 'pistol', last: 'sniper', ammo: { sniper: 5, pistol: 12, knife: Infinity }, swing: 0, swingT: 9, fell: false, cycleT: 0, reloadT: 0, drawT: 0, fireInacc: 0, scoped: 0, scopeT: 0, rezoom: 0,
      protT: 0, respawnT: 0, deadT: 0, lastHitBy: null, lastHitT: -9, lastShotT: -9, loudT: -9, punchP: 0, punchY: 0, body: null };
  }
  const me = makeActor('You', true);
  actors.push(me);
  const eyeY = (a) => a.y + (a.isPlayer ? EYE + (EYE_CROUCH - EYE) * a.crouch : BOT_EYE);
  const speedOf = (a) => Math.hypot(a.vx, a.vz);

  // ================================================================= ray casting
  const ray = new THREE.Raycaster(); ray.firstHitOnly = true;
  const vO = new THREE.Vector3(), vD = new THREE.Vector3(), vT = new THREE.Vector3();
  function rayActor(o, d, a) {            // returns {t, zone} or null; body = upright cylinder, head = sphere
    const h = a.isPlayer ? 1 - 0.28 * a.crouch : 1;
    const ox = o.x - a.x, oz = o.z - a.z, r = 0.215;
    let best = null;
    const A = d.x * d.x + d.z * d.z;
    if (A > 1e-9) {
      const B = 2 * (ox * d.x + oz * d.z), C = ox * ox + oz * oz - r * r, disc = B * B - 4 * A * C;
      if (disc > 0) {
        const sq = Math.sqrt(disc), t0 = (-B - sq) / (2 * A), t1 = (-B + sq) / (2 * A);
        if (t1 > 0) {
          let t = Math.max(t0, 0); const y0 = a.y, y1 = a.y + 1.52 * h; let y = o.y + d.y * t;
          if (y > y1 && d.y < 0) { t = (y1 - o.y) / d.y; y = y1; if (t > t1) t = -1; }
          else if (y > y1 || y < y0) t = -1;
          if (t >= 0) { const rel = (y - a.y) / h; best = { t, zone: rel < 0.86 ? 'legs' : rel < 1.13 ? 'stomach' : 'chest' }; }
        }
      }
    }
    const hx = ox, hy = o.y - (a.y + 1.665 * h), hz = oz, hr = 0.13;
    const b = hx * d.x + hy * d.y + hz * d.z, c = hx * hx + hy * hy + hz * hz - hr * hr, disc = b * b - c;
    if (disc > 0) { const t = -b - Math.sqrt(disc); if (t > 0 && (!best || t < best.t)) best = { t, zone: 'head' }; }
    return best;
  }
  function trace(o, d, shooter, far = 160) {
    const res = { t: far, actor: null, zone: null, point: null, normal: null };
    ray.set(o, d); ray.far = far;
    const hits = ray.intersectObjects(solids, false);
    if (hits.length) {
      const h = hits[0]; res.t = h.distance; res.point = h.point.clone();
      res.normal = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
      if (res.normal.dot(d) > 0) res.normal.negate();
    }
    for (const a of actors) {
      if (a === shooter || !a.alive) continue;
      const r = rayActor(o, d, a);
      if (r && r.t < res.t) { res.t = r.t; res.actor = a; res.zone = r.zone; res.point = new THREE.Vector3().copy(o).addScaledVector(d, r.t); res.normal = null; }
    }
    return res;
  }
  function los(ax, ay, az, bx, by, bz) {
    if (!hasBVH) return nav.lineWalk(ax, az, bx, bz);
    vO.set(ax, ay, az); vD.set(bx - ax, by - ay, bz - az); const d = vD.length(); if (d < 0.3) return true;
    vD.multiplyScalar(1 / d); ray.set(vO, vD); ray.far = d - 0.1;
    return ray.intersectObjects(solids, false).length === 0;
  }
  const dirFrom = (yaw, pitch, out) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));

  // ================================================================= effects (pooled)
  const tracerGeo = new THREE.BoxGeometry(1, 1, 1);
  const tracers = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); m.visible = false; m.frustumCulled = false; fx.add(m); return { m, t: 0, life: 0.08 }; });
  let tracerI = 0;
  const canvasTex = (n, draw) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const holeTex = canvasTex(64, (g, n) => {
    const gr = g.createRadialGradient(n / 2, n / 2, 2, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.28, 'rgba(12,10,8,0.95)'); gr.addColorStop(0.5, 'rgba(40,36,30,0.5)'); gr.addColorStop(1, 'rgba(60,56,50,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(20,18,16,0.5)'; g.lineWidth = 1;
    for (let i = 0; i < 7; i++) { const a = Math.random() * 6.3; g.beginPath(); g.moveTo(n / 2 + Math.cos(a) * 8, n / 2 + Math.sin(a) * 8); g.lineTo(n / 2 + Math.cos(a) * rnd(16, 28), n / 2 + Math.sin(a) * rnd(16, 28)); g.stroke(); }
  });
  const softTex = canvasTex(64, (g, n) => { const gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, n, n); });
  const flashTex = canvasTex(64, (g, n) => {
    g.translate(n / 2, n / 2);
    for (let i = 0; i < 8; i++) { g.rotate(PI / 4 + rnd(-0.2, 0.2)); const gr = g.createLinearGradient(0, 0, n / 2, 0); gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(1, 'rgba(255,170,60,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(0, -5); g.lineTo(n / 2 * rnd(0.6, 1), 0); g.lineTo(0, 5); g.fill(); }
  });
  const holeGeo = new THREE.PlaneGeometry(0.075, 0.075);
  const holeMat = new THREE.MeshBasicMaterial({ map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const holes = Array.from({ length: 90 }, () => { const m = new THREE.Mesh(holeGeo, holeMat); m.visible = false; m.renderOrder = 4; fx.add(m); return m; });
  let holeI = 0;
  const puffs = Array.from({ length: 22 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; fx.add(s); return { s, t: 0, life: 0.3, grow: 1, vy: 0 }; });
  let puffI = 0;
  const flashes = Array.from({ length: 4 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); s.visible = false; fx.add(s); return { s, t: 0 }; });
  let flashI = 0;
  const lights = [0, 1].map(() => { const l = new THREE.PointLight(0xffc878, 0, 9, 1.8); scene.add(l); return l; });
  let lightI = 0;
  const blobMat = new THREE.MeshBasicMaterial({ map: softTex, color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false });
  const blobGeo = new THREE.PlaneGeometry(0.95, 0.95); blobGeo.rotateX(-PI / 2);

  function tracer(a, b, color, life) {
    const t = tracers[tracerI++ % tracers.length], len = a.distanceTo(b); if (len < 0.6) return;
    t.m.position.copy(a).add(b).multiplyScalar(0.5); t.m.lookAt(b); t.m.scale.set(0.011, 0.011, len);
    t.m.material.color.set(color); t.m.material.opacity = 0.7; t.m.visible = true; t.t = 0; t.life = life;
  }
  function puff(p, color, size, life, vy = 0.3) {
    const q = puffs[puffI++ % puffs.length]; q.s.position.copy(p); q.s.material.color.set(color); q.s.material.opacity = 0.75; q.s.scale.setScalar(size); q.s.visible = true; q.t = 0; q.life = life; q.grow = size * 3; q.vy = vy;
  }
  function hole(p, n) { const m = holes[holeI++ % holes.length]; m.position.copy(p).addScaledVector(n, 0.006); m.lookAt(vT.copy(p).add(n)); m.rotateZ(Math.random() * 6.3); m.visible = true; }
  function muzzle(p, big) {
    const f = flashes[flashI++ % flashes.length]; f.s.position.copy(p); f.s.scale.setScalar(big ? 0.75 : 0.42); f.s.material.opacity = 1; f.s.material.rotation = Math.random() * 6.3; f.s.visible = true; f.t = 0;
    const l = lights[lightI++ % lights.length]; l.position.copy(p); l.intensity = big ? 14 : 8;
  }
  function updateFx(dt) {
    for (const t of tracers) if (t.m.visible) { t.t += dt; t.m.material.opacity = 0.7 * (1 - t.t / t.life); if (t.t >= t.life) t.m.visible = false; }
    for (const q of puffs) if (q.s.visible) { q.t += dt; const k = q.t / q.life; q.s.material.opacity = 0.75 * (1 - k); q.s.scale.addScalar(q.grow * dt); q.s.position.y += q.vy * dt; if (k >= 1) q.s.visible = false; }
    for (const f of flashes) if (f.s.visible) { f.t += dt; f.s.material.opacity = 1 - f.t / 0.05; if (f.t >= 0.05) f.s.visible = false; }
    for (const l of lights) if (l.intensity > 0) l.intensity = Math.max(0, l.intensity - dt * 220);
  }

  // ================================================================= third-person bodies
  const stdm = (o) => { const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = 0.35; return m; };
  const gunM = stdm({ color: 0x15161a, roughness: 0.42, metalness: 0.7 }), shoeM = stdm({ color: 0x14110e, roughness: 0.45 }), oliveM = stdm({ color: 0x4a5430, roughness: 0.6 }),
    whiteM = stdm({ color: 0xf1eee6, roughness: 0.85 }), goldM = stdm({ color: 0xd6b05a, roughness: 0.3, metalness: 0.9 }), eyeM = stdm({ color: 0xf4f1ea, roughness: 0.4 }), pupilM = stdm({ color: 0x1a120c, roughness: 0.3 }), lipM = stdm({ color: 0x8a4a40, roughness: 0.7 });
  const SKIN = [0xe2b393, 0xc8906c, 0x8f5c3e, 0xf0c9aa, 0x6f4731], HAIR = [0x1b1410, 0x3b2515, 0x70502a, 0x0d0d0d, 0xa98445, 0x55504a];
  const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
  const bx = (parent, w, h, d, x, y, z, mat, r = 0) => mesh(parent, r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)) : new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const ball = (parent, r, x, y, z, mat, sx = 1, sy = 1, sz = 1) => { const m = mesh(parent, new THREE.SphereGeometry(r, 14, 10), mat, x, y, z); m.scale.set(sx, sy, sz); return m; };
  // tapered round limb from a to b, with rounded joints
  function tcap(parent, ax, ay, az, bx_, by_, bz_, r0, mat, r1 = r0, seg = 10) {
    const d = new THREE.Vector3(bx_ - ax, by_ - ay, bz_ - az), len = d.length();
    const m = mesh(parent, new THREE.CylinderGeometry(r1, r0, len, seg, 1, true), mat, (ax + bx_) / 2, (ay + by_) / 2, (az + bz_) / 2);
    m.quaternion.setFromUnitVectors(Y, d.normalize());
    ball(parent, r0, ax, ay, az, mat); ball(parent, r1, bx_, by_, bz_, mat);
    return m;
  }
  function limb(parent, ax, ay, az, bx_, by_, bz_, t, mat) {             // square-section strut
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat), d = new THREE.Vector3(bx_ - ax, by_ - ay, bz_ - az), len = d.length();
    m.position.set((ax + bx_) / 2, (ay + by_) / 2, (az + bz_) / 2); m.quaternion.setFromUnitVectors(Z, d.normalize()); m.scale.set(t, t, len);
    m.receiveShadow = true; parent.add(m); return m;
  }
  const cz = (parent, r0, r1, len, x, y, z, mat, seg = 14) => { const m = mesh(parent, new THREE.CylinderGeometry(r0, r1, len, seg), mat, x, y, z); m.rotation.x = PI / 2; return m; };
  // collapse a rigid group's meshes into one mesh per material (keeps draw calls low)
  function bake(group) {
    const by = new Map();
    for (const c of [...group.children]) {
      if (!c.isMesh) continue;
      c.updateMatrix();
      const g = c.geometry.index ? c.geometry.toNonIndexed() : c.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      g.applyMatrix4(c.matrix);
      if (!by.has(c.material)) by.set(c.material, []);
      by.get(c.material).push(g); group.remove(c);
    }
    for (const [mat, list] of by) { const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.receiveShadow = true; group.add(m); }
    return group;
  }
  // the rifle: olive thumbhole stock, heavy black barrel with muzzle brake, large scope, box magazine. Barrel along −z, origin at the grip.
  function buildRifle(g, M) {
    bx(g, 0.05, 0.062, 0.52, 0, 0.0, -0.2, M.olive, 0.012);                                   // chassis / fore-end
    bx(g, 0.044, 0.02, 0.5, 0, -0.036, -0.2, M.olive, 0.008);
    const grip = bx(g, 0.04, 0.105, 0.05, 0, -0.065, 0.1, M.olive, 0.012); grip.rotation.x = 0.3;
    bx(g, 0.046, 0.05, 0.32, 0, 0.012, 0.25, M.olive, 0.014);                                 // comb above the thumbhole
    bx(g, 0.04, 0.03, 0.2, 0, 0.048, 0.25, M.olive, 0.012);                                   // cheek piece
    const low = limb(g, 0, -0.105, 0.14, 0, -0.085, 0.4, 0.038, M.olive); low.scale.x = 0.042;  // lower strut
    bx(g, 0.046, 0.15, 0.045, 0, -0.035, 0.405, M.olive, 0.012);                              // butt
    bx(g, 0.05, 0.158, 0.02, 0, -0.035, 0.436, M.black, 0.006);                               // butt pad
    for (const z of [-0.4, -0.25, -0.1, 0.03, 0.2, 0.33]) for (const s of [-1, 1]) { const b = mesh(g, new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 8), M.black, s * 0.0255, 0.004, z); b.rotation.z = PI / 2; }
    cz(g, 0.021, 0.021, 0.3, 0, 0.042, -0.03, M.black, 14);                                   // receiver
    cz(g, 0.017, 0.019, 0.05, 0, 0.042, 0.14, M.black, 12);                                   // bolt shroud
    cz(g, 0.0135, 0.0155, 0.62, 0, 0.042, -0.49, M.black, 12);                                // barrel
    cz(g, 0.019, 0.019, 0.075, 0, 0.042, -0.83, M.black, 12);                                 // muzzle brake
    for (const z of [-0.81, -0.835, -0.86]) bx(g, 0.04, 0.008, 0.012, 0, 0.042, z, M.dark);
    bx(g, 0.02, 0.012, 0.26, 0, 0.068, -0.03, M.black);                                       // scope rail
    for (const z of [-0.11, 0.05]) bx(g, 0.03, 0.05, 0.024, 0, 0.092, z, M.black, 0.006);     // rings
    cz(g, 0.0185, 0.0185, 0.36, 0, 0.108, -0.03, M.black, 16);                                // scope tube
    cz(g, 0.034, 0.02, 0.07, 0, 0.108, -0.2, M.black, 18); cz(g, 0.034, 0.034, 0.06, 0, 0.108, -0.26, M.black, 18);   // objective bell
    cz(g, 0.027, 0.02, 0.04, 0, 0.108, 0.13, M.black, 16); cz(g, 0.027, 0.027, 0.05, 0, 0.108, 0.17, M.black, 16);    // eyepiece
    cz(g, 0.031, 0.031, 0.004, 0, 0.108, -0.291, M.lens, 18); cz(g, 0.024, 0.024, 0.004, 0, 0.108, 0.196, M.lens, 16);
    bx(g, 0.034, 0.034, 0.04, 0, 0.108, -0.03, M.black, 0.006);                               // turret block
    mesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12), M.black, 0, 0.138, -0.03);
    const tr = mesh(g, new THREE.CylinderGeometry(0.012, 0.012, 0.026, 12), M.black, 0.03, 0.108, -0.03); tr.rotation.z = PI / 2;
    bx(g, 0.03, 0.075, 0.07, 0, -0.07, -0.045, M.black, 0.006);                               // magazine
    bx(g, 0.008, 0.006, 0.07, 0, -0.058, 0.045, M.black); bx(g, 0.008, 0.032, 0.006, 0, -0.045, 0.012, M.black);
    bx(g, 0.012, 0.03, 0.012, 0, -0.06, -0.43, M.black);                                      // bipod stud
  }
  function buildBolt(g, M) { limb(g, 0.018, 0, 0, 0.058, -0.03, 0.01, 0.011, M.black); ball(g, 0.014, 0.062, -0.034, 0.011, M.black); }

  function makeBody(cfg) {
    const g = new THREE.Group(); g.rotation.order = 'YXZ';
    const jacket = stdm({ color: new THREE.Color().setHSL(cfg.hue, cfg.sat, cfg.lit), roughness: 0.82 }), trouser = stdm({ color: new THREE.Color().setHSL(cfg.hue, 0.25, 0.1), roughness: 0.85 });
    const skin = stdm({ color: SKIN[cfg.skin], roughness: 0.68 }), hair = stdm({ color: HAIR[cfg.hair], roughness: 0.9 });
    // legs: hip → thigh → knee → shin + shoe
    const legs = [-1, 1].map((s) => {
      const hip = new THREE.Group(); hip.position.set(s * 0.095, 0.95, 0);
      tcap(hip, 0, 0, 0, 0, -0.43, 0, 0.09, trouser, 0.066);
      const knee = new THREE.Group(); knee.position.set(0, -0.43, 0);
      tcap(knee, 0, 0, 0, 0, -0.41, 0.01, 0.066, trouser, 0.05);
      bx(knee, 0.1, 0.085, 0.27, 0, -0.475, -0.05, shoeM, 0.035); bx(knee, 0.104, 0.02, 0.275, 0, -0.51, -0.05, shoeM, 0.008);
      bake(hip); bake(knee); hip.add(knee); g.add(hip);
      return { hip, knee };
    });
    const up = new THREE.Group(); up.position.set(0, 0.98, 0); g.add(up);
    ball(up, 0.13, 0, -0.03, 0, trouser, 1.42, 0.95, 0.92);                                   // hips
    const torso = mesh(up, new THREE.LatheGeometry([[0.001, -0.02], [0.15, -0.02], [0.155, 0.06], [0.172, 0.2], [0.193, 0.32], [0.198, 0.4], [0.17, 0.475], [0.1, 0.525], [0.058, 0.55], [0.001, 0.55]].map(([r, y]) => new THREE.Vector2(r, y)), 18), jacket);
    torso.scale.z = 0.64;
    for (const s of [-1, 1]) ball(up, 0.078, s * 0.19, 0.445, 0, jacket, 1, 0.9, 0.95);       // shoulders
    const belt = mesh(up, new THREE.CylinderGeometry(0.157, 0.155, 0.04, 18), shoeM, 0, 0.0, 0); belt.scale.z = 0.65;
    ball(up, 0.014, 0, 0.0, -0.101, goldM);
    for (const y of [0.12, 0.21, 0.3]) ball(up, 0.011, 0, y, -0.116 - (y - 0.12) * 0.03, goldM);
    ball(up, 0.07, 0, 0.5, -0.03, whiteM, 1, 0.5, 0.85);                                      // shirt collar
    mesh(up, new THREE.CylinderGeometry(0.047, 0.052, 0.1, 12), skin, 0, 0.575, 0);
    const hy = 0.69;                                                                          // head
    ball(up, 0.105, 0, hy, 0, skin, 0.9, 1.1, 1.0); ball(up, 0.082, 0, hy - 0.05, -0.016, skin, 0.94, 0.92, 1.0);
    for (const s of [-1, 1]) {
      ball(up, 0.022, s * 0.093, hy - 0.008, 0.012, skin, 0.5, 1, 0.8);
      ball(up, 0.014, s * 0.036, hy + 0.016, -0.088, eyeM, 1, 0.75, 0.6); ball(up, 0.0075, s * 0.036, hy + 0.016, -0.097, pupilM);
      bx(up, 0.04, 0.008, 0.012, s * 0.036, hy + 0.04, -0.094, hair);
    }
    ball(up, 0.016, 0, hy - 0.012, -0.104, skin, 0.85, 1.3, 1.0);
    bx(up, 0.042, 0.007, 0.01, 0, hy - 0.058, -0.088, lipM);
    if (cfg.hair >= 0) { const h = mesh(up, new THREE.SphereGeometry(0.11, 16, 10, 0, PI * 2, 0, PI * 0.53), hair, 0, hy + 0.012, 0.014); h.scale.set(0.93, 1.1, 1.04); ball(up, 0.09, 0, hy - 0.01, 0.04, hair, 0.95, 1.0, 0.9); }
    if (cfg.cap) { mesh(up, new THREE.CylinderGeometry(0.088, 0.09, 0.065, 18), jacket, 0, hy + 0.125, 0.005); mesh(up, new THREE.CylinderGeometry(0.0905, 0.0905, 0.014, 18), goldM, 0, hy + 0.1, 0.005); }
    bake(up);
    // arms + weapon swing together about the shoulders (raised to aim, lowered while moving about)
    const arms = new THREE.Group(); arms.position.set(0, 0.44, 0); up.add(arms);
    const arm = (grp, sx, ex, ey, ez, wx, wy, wz) => { tcap(grp, sx, 0, 0, ex, ey, ez, 0.056, jacket, 0.048); tcap(grp, ex, ey, ez, wx, wy, wz, 0.048, jacket, 0.04); ball(grp, 0.043, wx, wy + 0.004, wz - 0.03, skin, 0.85, 0.9, 1.25); };
    arm(arms, 0.2, 0.25, -0.2, -0.16, 0.085, -0.045, -0.4); bake(arms);
    const lRifle = new THREE.Group(); arm(lRifle, -0.2, -0.22, -0.23, -0.26, 0.04, -0.085, -0.66); bake(lRifle); arms.add(lRifle);
    const lPistol = new THREE.Group(); arm(lPistol, -0.2, -0.24, -0.2, -0.2, 0.04, -0.06, -0.42); bake(lPistol); arms.add(lPistol);
    const pistol = new THREE.Group(); pistol.position.set(0.065, 0.0, -0.47);
    bx(pistol, 0.03, 0.036, 0.2, 0, 0.03, -0.05, gunM, 0.006); bx(pistol, 0.028, 0.02, 0.17, 0, 0.004, -0.05, gunM); const pg = bx(pistol, 0.03, 0.1, 0.046, 0, -0.045, 0.03, gunM, 0.008); pg.rotation.x = 0.2;
    cz(pistol, 0.016, 0.016, 0.17, 0, 0.03, -0.235, gunM, 12);
    bake(pistol); arms.add(pistol);
    const rifle = new THREE.Group(); rifle.position.set(0.075, 0.02, -0.47);
    buildRifle(rifle, { olive: oliveM, black: gunM, dark: shoeM, lens: pupilM }); const bolt = new THREE.Group(); bolt.position.set(0, 0.042, 0.1); buildBolt(bolt, { black: gunM }); bake(bolt); rifle.add(bolt);
    bake(rifle); arms.add(rifle);
    const blob = new THREE.Mesh(blobGeo, blobMat); blob.position.y = 0.012; blob.renderOrder = 3; fx.add(blob);
    bodies.add(g);
    return { g, legs, up, arms, pistol, rifle, lRifle, lPistol, blob, phase: Math.random() * 6, ready: 0 };
  }
  function poseBody(b, dt) {
    const o = b.body, sp = speedOf(b);
    o.g.position.set(b.x, b.y, b.z);
    o.blob.position.set(b.x, 0.012, b.z); o.blob.visible = o.g.visible;
    const rf = b.wpn === 'sniper';
    o.pistol.visible = o.lPistol.visible = !rf; o.rifle.visible = o.lRifle.visible = rf;
    if (b.alive) {
      o.phase += sp * dt * 3.3;
      const amt = Math.min(1, sp / 3.2);
      [0, PI].forEach((off, i) => {
        const ph = o.phase + off;
        o.legs[i].hip.rotation.x = Math.sin(ph) * 0.62 * amt;
        o.legs[i].knee.rotation.x = -(Math.max(0, Math.cos(ph)) * 1.05 * amt + 0.04);
      });
      o.ready = approach(o.ready, b.target ? 1 : 0, dt * 6);                 // weapon up when engaging
      o.g.rotation.set(-0.06 * amt, b.yaw, 0);
      o.up.rotation.set(b.pitch * 0.8, Math.sin(o.phase) * 0.07 * amt, 0);
      o.arms.rotation.x = -(1 - o.ready) * (rf ? 0.42 : 0.5) + Math.sin(o.phase * 2) * 0.015 * amt;
      o.g.position.y = b.y + Math.abs(Math.sin(o.phase)) * 0.03 * amt - 0.01 * amt;
    } else {
      const k = Math.min(1, b.deadT / 0.4), e = 1 - (1 - k) * (1 - k);
      o.g.rotation.set(e * (PI / 2 - 0.05), b.yaw, e * 0.12); o.g.position.y = e * 0.13;
      o.up.rotation.set(-e * 0.1, 0, 0); o.arms.rotation.x = -e * 0.9;
      o.legs[0].hip.rotation.x = -e * 0.3; o.legs[1].hip.rotation.x = e * 0.1; o.legs[0].knee.rotation.x = -e * 0.5; o.legs[1].knee.rotation.x = -e * 0.15;
    }
  }

  // ---- rigged bodies: men in dark suits and sunglasses (loaded at run time; the simple bodies above remain as the fallback)
  const MODEL_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r170/examples/models/gltf/readyplayer.me.glb';      // man in a three-piece suit
  const ANIM_URL = 'https://cdn.jsdelivr.net/gh/mrdoob/three.js@r160/examples/models/gltf/Soldier.glb';              // source of the idle / run clips
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion();
  const pA = new THREE.Vector3(), pB = new THREE.Vector3(), pC = new THREE.Vector3(), pD = new THREE.Vector3(), pE = new THREE.Vector3(), pF = new THREE.Vector3(), UPV = new THREE.Vector3(0, 1, 0);
  function turnBone(bone, q) {                                   // apply a world-space rotation to a bone
    bone.getWorldQuaternion(qB).premultiply(q); bone.parent.getWorldQuaternion(qC).invert();
    bone.quaternion.copy(qC.multiply(qB)); bone.updateMatrixWorld(true);
  }
  function aimBone(bone, child, dir) {                           // swing a bone so that its child lies along dir
    bone.getWorldPosition(pA); child.getWorldPosition(pB).sub(pA).normalize();
    turnBone(bone, qA.setFromUnitVectors(pB, pC.copy(dir).normalize()));
  }
  function rollHand(hand, mid, idx, pk, want) {                  // twist the hand about its own length so index-over-pinky points along `want`
    hand.getWorldPosition(pA); const dir = mid.getWorldPosition(pB).sub(pA).normalize();
    const cur = idx.getWorldPosition(pD).sub(pk.getWorldPosition(pE)); cur.addScaledVector(dir, -cur.dot(dir)).normalize();
    const des = pE.copy(want).addScaledVector(dir, -want.dot(dir)).normalize();
    const ang = Math.atan2(pF.crossVectors(cur, des).dot(dir), cur.dot(des));
    turnBone(hand, qA.setFromAxisAngle(dir, ang));
  }
  function reach(upper, lower, hand, target, pole) {             // two-bone IK
    upper.getWorldPosition(pD); lower.getWorldPosition(pE); hand.getWorldPosition(pF);
    const l1 = pD.distanceTo(pE), l2 = pE.distanceTo(pF);
    const n = pE.copy(target).sub(pD); const d = clamp(n.length(), 0.05, (l1 + l2) * 0.995); n.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const p = pF.copy(pole).addScaledVector(n, -pole.dot(n)).normalize();
    const elbow = new THREE.Vector3().copy(pD).addScaledVector(n, a).addScaledVector(p, h), tip = new THREE.Vector3().copy(pD).addScaledVector(n, d);
    aimBone(upper, lower, pC.copy(elbow).sub(pD)); 
    lower.getWorldPosition(pD); aimBone(lower, hand, pC.copy(tip).sub(pD));
  }
  const GRIP = { pistol: { r: [0.012, -0.03, 0.115], l: [-0.045, -0.04, 0.1] }, sniper: { r: [0.02, -0.07, 0.19], l: [-0.03, -0.085, -0.1] } };
  async function loadAgents() {
    const [{ GLTFLoader }, SU] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/utils/SkeletonUtils.js')]);
    const L = new GLTFLoader(), [gltf, anim] = await Promise.all([L.loadAsync(MODEL_URL), L.loadAsync(ANIM_URL)]), src = gltf.scene;
    const bone = (root, n) => { let r = null; const want = n.toLowerCase().replace(/[^a-z0-9]/g, ''); root.traverse((o) => { if (r || !o.isBone) return; const k = o.name.replace(/[^a-z0-9]/gi, '').toLowerCase(); if (k === want || k === 'mixamorig' + want) r = o; }); return r; };
    src.updateMatrixWorld(true); anim.scene.updateMatrixWorld(true);
    // --- the run / idle clips come from another rig: rename the tracks and carry the hips into this skeleton's space
    const sh = bone(anim.scene, 'Hips'), rh = bone(src, 'Hips');
    const M = new THREE.Matrix4().copy(rh.parent.matrixWorld).invert().multiply(sh.parent.matrixWorld), Mq = new THREE.Quaternion(); M.decompose(pA, Mq, pB);
    const ratio = rh.position.y / pA.copy(sh.position).applyMatrix4(M).y, tv = new THREE.Vector3(), tq = new THREE.Quaternion();
    const convert = (clip) => {
      const tracks = [];
      for (const t of clip.tracks) {
        const i = t.name.lastIndexOf('.'), bn = t.name.slice(0, i).replace(/^mixamorig:?/, ''), prop = t.name.slice(i + 1);
        if (prop === 'quaternion') { const k = t.clone(); k.name = bn + '.quaternion'; if (bn === 'Hips') for (let j = 0; j < k.values.length; j += 4) tq.fromArray(k.values, j).premultiply(Mq).toArray(k.values, j); tracks.push(k); }
        else if (prop === 'position' && bn === 'Hips') { const k = t.clone(); k.name = 'Hips.position'; for (let j = 0; j < k.values.length; j += 3) { tv.fromArray(k.values, j).applyMatrix4(M).multiplyScalar(ratio); tv.x = 0; tv.z = 0; tv.toArray(k.values, j); } tracks.push(k); }
      }
      return new THREE.AnimationClip(clip.name, clip.duration, tracks);
    };
    const clip = (n) => convert(anim.animations.find((c) => c.name.toLowerCase() === n) || anim.animations[0]), idleClip = clip('idle'), runClip = clip('run');
    const top = bone(src, 'HeadTop_End') || bone(src, 'Head');
    const s = 1.79 / (top.getWorldPosition(pA).y * (top.name.includes('Top') ? 1 : 1.11));
    // finger curl: a fixed bend for every phalanx, worked out once on the rest pose
    const curl = {};
    for (const S of ['Right', 'Left']) {
      const hand = bone(src, S + 'Hand'), mid = bone(src, S + 'HandMiddle1'), idx = bone(src, S + 'HandIndex1'), pk = bone(src, S + 'HandPinky1');
      if (!hand || !mid || !idx || !pk) continue;
      const dir = mid.getWorldPosition(new THREE.Vector3()).sub(hand.getWorldPosition(pA)).normalize(), side = idx.getWorldPosition(new THREE.Vector3()).sub(pk.getWorldPosition(pA)).normalize();
      const palm = new THREE.Vector3().crossVectors(dir, side); if (S === 'Right') palm.negate();      // points out of the palm
      const sign = pB.copy(dir).applyAxisAngle(side, 0.5).dot(palm) > 0 ? 1 : -1;
      for (const F of ['Index', 'Middle', 'Ring', 'Pinky']) for (let j = 1; j <= 3; j++) {
        const pb = bone(src, S + 'Hand' + F + j); if (!pb) continue;
        const ax = pC.copy(side).applyQuaternion(pb.parent.getWorldQuaternion(qA).invert()).normalize();
        curl[pb.name] = new THREE.Quaternion().setFromAxisAngle(ax, sign * [0.85, 1.15, 0.7][j - 1]);
      }
    }
    // --- sunglasses, fixed to the head bone (built once; every copy of the model inherits them)
    const head = bone(src, 'Head'), le = bone(src, 'LeftEye'), re = bone(src, 'RightEye'), toe = bone(src, 'LeftToeBase'), foot = bone(src, 'LeftFoot');
    if (head && le && re) {
      const F = toe.getWorldPosition(new THREE.Vector3()).sub(foot.getWorldPosition(pA)).setY(0).normalize(), X = new THREE.Vector3().crossVectors(UPV, F);
      const a = le.getWorldPosition(new THREE.Vector3()), b = re.getWorldPosition(new THREE.Vector3()), d = a.distanceTo(b), mid = a.add(b).multiplyScalar(0.5).addScaledVector(F, 0.0235).addScaledVector(UPV, 0.001);
      const gl = new THREE.Group(), lensM = stdm({ color: 0x050506, roughness: 0.06, metalness: 0.7 }), frameM = stdm({ color: 0x0b0b0c, roughness: 0.35, metalness: 0.2 }); lensM.envMapIntensity = 1.4;
      for (const sx of [-1, 1]) {
        const l = bx(gl, 0.056, 0.042, 0.004, sx * (d / 2 + 0.003), -0.004, -0.003, lensM, 0.0019); l.rotation.y = sx * 0.2; l.receiveShadow = false;
        bx(gl, 0.006, 0.02, 0.022, sx * (d / 2 + 0.034), 0.007, -0.017, frameM, 0.002);                          // hinge block, hides the eye from the side
        const t = bx(gl, 0.004, 0.009, 0.1, sx * (d / 2 + 0.0395), 0.01, -0.072, frameM); t.rotation.y = -sx * 0.085;
      }
      for (const sx of [-1, 1]) { const r = bx(gl, 0.06, 0.008, 0.007, sx * (d / 2 + 0.003), 0.017, -0.0025, frameM, 0.002); r.rotation.y = sx * 0.2; }
      bx(gl, 0.018, 0.007, 0.006, 0, 0.008, 0.003, frameM);
      const W = new THREE.Matrix4().makeBasis(X, UPV, F).setPosition(mid);
      new THREE.Matrix4().copy(head.matrixWorld).invert().multiply(W).decompose(gl.position, gl.quaternion, gl.scale);
      head.add(gl);
    }
    // --- short hair: a shell grown off the scalp, trimmed to a hairline in the shader
    let hairMats = [];
    const hm = src.getObjectByName('Wolf3D_Head');
    if (hm && le && re) {
      const g = hm.geometry.clone(); g.morphAttributes = {};
      const P = g.attributes.position, N = g.attributes.normal, inv = new THREE.Matrix4().copy(hm.matrixWorld).invert();
      const eye = le.getWorldPosition(new THREE.Vector3()).add(re.getWorldPosition(pA)).multiplyScalar(0.5).applyMatrix4(inv);
      for (let i = 0; i < P.count; i++) { const o = clamp((P.getY(i) - eye.y + 0.02) * 0.16, 0.002, 0.0125); P.setXYZ(i, P.getX(i) + N.getX(i) * o, P.getY(i) + N.getY(i) * o, P.getZ(i) + N.getZ(i) * o); }
      hairMats = [0x17110d, 0x2e1d12, 0x5b3f22, 0x6d6964].map((c) => {
        const m = stdm({ color: c, roughness: 0.72 });
        m.onBeforeCompile = (sh) => {
          sh.uniforms.uEye = { value: eye };
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind; uniform vec3 uEye;')
            .replace('#include <map_fragment>', `#include <map_fragment>
              { vec3 h = vBind - uEye; float b = clamp(-h.z / 0.15, 0.0, 1.0);            // 0 at the brow … 1 at the back of the skull
                float line = mix(0.06, 0.012, smoothstep(0.12, 0.5, b)); line = mix(line, -0.055, smoothstep(0.72, 0.95, b));
                float strand = fract(sin(floor(h.x * 1100.0 + sin(h.z * 60.0) * 3.0) * 91.7) * 4375.85) * 0.6 + fract(sin(dot(floor(h * vec3(700.0, 180.0, 180.0)), vec3(1.3, 7.1, 3.7))) * 4375.85) * 0.4;
                float rn = fract(sin(dot(floor(vBind * 1400.0), vec3(12.99, 78.23, 37.72))) * 43758.55);
                if (rn + 0.01 > 1.02 * smoothstep(line - 0.004, line + 0.014, h.y) || (h.z > 0.02 && h.y < 0.05)) discard;
                diffuseColor.rgb *= 0.78 + 0.4 * strand; }`);
        };
        return m;
      });
      const hair = new THREE.SkinnedMesh(g, hairMats[0]); hair.name = 'AgentHair'; hair.position.copy(hm.position); hair.quaternion.copy(hm.quaternion); hair.scale.copy(hm.scale);
      hm.parent.add(hair); hair.bind(hm.skeleton, hm.bindMatrix);
    }
    // --- dye the outfit: everything that isn't white shirt becomes dark suit cloth
    const dye = (tex, base, keepWhite) => {
      const img = tex.image, n = Math.min(1024, img.width || 1024), cv = document.createElement('canvas'); cv.width = cv.height = n;
      const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
      const im = g.getImageData(0, 0, n, n), p = im.data;
      for (let i = 0; i < p.length; i += 4) {
        const r = p[i], gg = p[i + 1], b = p[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx ? (mx - mn) / mx : 0, l = (0.3 * r + 0.59 * gg + 0.11 * b) / 255;
        const w = keepWhite ? clamp((0.2 - sat) / 0.07, 0, 1) * clamp((l - 0.2) / 0.12, 0, 1) : 0;      // how much this texel is shirt
        const k = 0.5 + l * 0.85, sh = 255 * (0.55 + 0.42 * l);
        p[i] = base[0] * k * (1 - w) + sh * w; p[i + 1] = base[1] * k * (1 - w) + sh * w; p[i + 2] = base[2] * k * (1 - w) + sh * 0.985 * w;
      }
      g.putImageData(im, 0, 0);
      const t = new THREE.CanvasTexture(cv); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.anisotropy = 4; return t;
    };
    const part = {}; src.traverse((c) => { if (c.isMesh) part[c.name] = c.material; });
    const mk = (m, f) => { const c = m.clone(); c.envMapIntensity = 0.3; f(c); return c; };
    const SUITS = [[24, 24, 27], [58, 60, 66], [24, 31, 58]], TONES = [0xffffff, 0xd9b99c, 0xa87a5c, 0xf2ddd0];
    const mats = { top: [], bottom: [], shoe: null, skin: [], body: [], hat: null, beard: null };
    for (const c of SUITS) {
      if (part.Wolf3D_Outfit_Top) mats.top.push(mk(part.Wolf3D_Outfit_Top, (m) => { if (m.map) m.map = dye(m.map, c, true); m.roughness = Math.max(m.roughness, 0.7); m.metalness = 0; }));
      if (part.Wolf3D_Outfit_Bottom) mats.bottom.push(mk(part.Wolf3D_Outfit_Bottom, (m) => { if (m.map) m.map = dye(m.map, c, false); m.roughness = Math.max(m.roughness, 0.7); m.metalness = 0; }));
    }
    if (part.Wolf3D_Outfit_Footwear) mats.shoe = mk(part.Wolf3D_Outfit_Footwear, (m) => { if (m.map) m.map = dye(m.map, [16, 15, 15], false); m.roughness = 0.35; m.metalness = 0; });
    if (part.Wolf3D_Headwear) mats.hat = mk(part.Wolf3D_Headwear, (m) => { if (m.map) m.map = dye(m.map, [22, 21, 22], false); m.metalness = 0; });
    if (part.Wolf3D_Beard) mats.beard = mk(part.Wolf3D_Beard, (m) => { m.color.set(0x3a2c24); });
    for (const t of TONES) { if (part.Wolf3D_Head) mats.skin.push(mk(part.Wolf3D_Head, (m) => m.color.set(t))); if (part.Wolf3D_Body) mats.body.push(mk(part.Wolf3D_Body, (m) => {
      m.color.set(t);
      m.onBeforeCompile = (sh) => {                                  // legs are always under trousers: drop them so skin can't poke through at the knee
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBind = position;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBind;').replace('#include <map_fragment>', '#include <map_fragment>\nif (abs(vBind.x) < 0.3 && vBind.y < 1.0) discard;');
      };
    })); }
    // which way does the animated model face?
    let rotY = 0;
    { const mx = new THREE.AnimationMixer(src); mx.clipAction(idleClip).play(); mx.update(0); src.updateMatrixWorld(true);
      const f = toe.getWorldPosition(pA).sub(foot.getWorldPosition(pB)); rotY = PI - Math.atan2(f.x, f.z); mx.stopAllAction(); mx.uncacheRoot(src); src.updateMatrixWorld(true); }
    const LOOK = [{ suit: 0, tone: 0, hair: 1 }, { suit: 1, tone: 1, hair: 0, beard: true }, { suit: 0, tone: 2, hair: -1 }, { suit: 2, tone: 3, hair: 2 },
      { suit: 0, tone: 0, hair: -1, beard: true, hat: true }, { suit: 1, tone: 3, hair: 3 }, { suit: 2, tone: 2, hair: 0 }];
    let i = 0;
    for (const b of actors) {
      if (!b.body) continue;
      const o = b.body, m = SU.clone(src), look = LOOK[i++ % LOOK.length];
      m.scale.multiplyScalar(s); m.rotation.y += rotY;
      m.traverse((c) => {
        if (!c.isMesh) return;
        c.frustumCulled = false;
        if (c.name === 'Wolf3D_Outfit_Top' && mats.top.length) c.material = mats.top[look.suit];
        else if (c.name === 'Wolf3D_Outfit_Bottom' && mats.bottom.length) c.material = mats.bottom[look.suit];
        else if (c.name === 'Wolf3D_Outfit_Footwear' && mats.shoe) c.material = mats.shoe;
        else if (c.name === 'Wolf3D_Head' && mats.skin.length) c.material = mats.skin[look.tone];
        else if (c.name === 'Wolf3D_Body' && mats.body.length) c.material = mats.body[look.tone];
        else if (c.name === 'Wolf3D_Headwear') { c.visible = !!look.hat; if (mats.hat) c.material = mats.hat; }
        else if (c.name === 'AgentHair') { c.visible = !look.hat && look.hair >= 0; if (look.hair >= 0) c.material = hairMats[look.hair]; }
        else if (c.name === 'Wolf3D_Beard') { c.visible = !!look.beard; if (mats.beard) c.material = mats.beard; }
      });
      o.g.add(m); o.up.visible = false; for (const l of o.legs) l.hip.visible = false;
      const holder = new THREE.Group(); holder.position.set(0, 1.38, 0); o.g.add(holder); holder.add(o.pistol, o.rifle);
      o.pistol.position.set(0.02, 0.06, -0.4); o.rifle.position.set(0.12, 0.0, -0.4); o.rifle.scale.setScalar(0.9);
      const mixer = new THREE.AnimationMixer(m), idle = mixer.clipAction(idleClip), run = mixer.clipAction(runClip);
      idle.play(); run.play(); run.setEffectiveWeight(0); run.time = Math.random();
      const B = {}; for (const n of ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightHandMiddle1', 'LeftHandMiddle1', 'RightHandIndex1', 'RightHandPinky1', 'LeftHandIndex1', 'LeftHandPinky1']) B[n] = bone(m, n);
      const fingers = []; m.traverse((c) => { if (c.isBone && curl[c.name]) fingers.push([c, curl[c.name]]); });
      o.sk = { m, mixer, idle, run, holder, B, fingers, w: 0 };
    }
  }
  const vAx = new THREE.Vector3(), vFw = new THREE.Vector3(), vTg = new THREE.Vector3(), vPo = new THREE.Vector3(), qT = new THREE.Quaternion();
  function poseSoldier(b, dt) {
    const o = b.body, k = o.sk, B = k.B, sp = speedOf(b), rf = b.wpn === 'sniper';
    o.g.position.set(b.x, b.y, b.z);
    o.blob.position.set(b.x, 0.012, b.z); o.blob.visible = o.g.visible;
    o.pistol.visible = !rf; o.rifle.visible = rf;
    if (!o.g.visible) return;
    if (!b.alive) {
      const q = Math.min(1, b.deadT / 0.42), e = 1 - (1 - q) * (1 - q);
      o.g.rotation.set(e * (PI / 2 - 0.04), b.yaw, e * 0.1); o.g.position.y = e * 0.16;
      k.holder.visible = b.deadT < 0.15; k.mixer.update(0); return;
    }
    k.holder.visible = true;
    o.g.rotation.set(0, b.yaw, 0);
    k.w = approach(k.w, sp > 0.5 ? 1 : 0, dt * 7);
    k.run.setEffectiveWeight(k.w); k.idle.setEffectiveWeight(1 - k.w); k.run.timeScale = clamp(sp / 3.4, 0.7, 1.4);
    k.mixer.update(dt);
    for (const [fb, fq] of k.fingers) fb.quaternion.premultiply(fq);
    o.ready = approach(o.ready, b.target ? 1 : 0, dt * 6);
    const low = (1 - o.ready) * (rf ? 0.5 : 0.62);
    k.holder.rotation.x = b.pitch * 0.9 - low; k.holder.position.y = 1.4 - (1 - o.ready) * 0.06;
    o.g.updateMatrixWorld(true);
    // blade the torso toward the weapon and lean with the aim; keep the head looking where the gun points
    const tw = rf ? 0.5 : 0.12;
    vAx.set(Math.cos(b.yaw), 0, -Math.sin(b.yaw));
    if (B.Spine1) { turnBone(B.Spine1, qT.setFromAxisAngle(UPV, -tw)); turnBone(B.Spine1, qT.setFromAxisAngle(vAx, b.pitch * 0.5)); }
    if (B.Neck) { turnBone(B.Neck, qT.setFromAxisAngle(UPV, tw * 0.85)); turnBone(B.Neck, qT.setFromAxisAngle(vAx, b.pitch * 0.3 - low * 0.1)); }
    const w = rf ? o.rifle : o.pistol, G = GRIP[rf ? 'sniper' : 'pistol'];
    vFw.set(0, 0, -1).transformDirection(k.holder.matrixWorld);
    if (B.RightArm && B.RightHand) {
      w.localToWorld(vTg.set(G.r[0], G.r[1], G.r[2])); vPo.set(0.5, -1, 0.35).applyAxisAngle(UPV, b.yaw);
      reach(B.RightArm, B.RightForeArm, B.RightHand, vTg, vPo);
      if (B.RightHandMiddle1) { aimBone(B.RightHand, B.RightHandMiddle1, vPo.copy(vFw).addScaledVector(UPV, 0.2)); if (B.RightHandIndex1 && B.RightHandPinky1) rollHand(B.RightHand, B.RightHandMiddle1, B.RightHandIndex1, B.RightHandPinky1, UPV); }
    }
    if (B.LeftArm && B.LeftHand) {
      w.localToWorld(vTg.set(G.l[0], G.l[1], G.l[2])); vPo.set(-0.7, -1, 0.1).applyAxisAngle(UPV, b.yaw);
      reach(B.LeftArm, B.LeftForeArm, B.LeftHand, vTg, vPo);
      if (B.LeftHandMiddle1) { aimBone(B.LeftHand, B.LeftHandMiddle1, vPo.copy(vFw).addScaledVector(vAx, rf ? 0.35 : 0.3).addScaledVector(UPV, 0.2)); if (B.LeftHandIndex1 && B.LeftHandPinky1) rollHand(B.LeftHand, B.LeftHandMiddle1, B.LeftHandIndex1, B.LeftHandPinky1, rf ? vPo.copy(vAx).negate().addScaledVector(UPV, 0.5) : UPV); }
    }
  }

  // ================================================================= first-person view models
  const vmScene = new THREE.Scene(), vmCam = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.01, 10);
  vmScene.environment = scene.environment;
  const vmHemi = new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.2), vmSun = new THREE.DirectionalLight(0xfff2dc, 1.8);
  vmSun.position.set(-1.2, 2, 1.4); vmScene.add(vmHemi, vmSun);
  const vmM = (o) => { const m = new THREE.MeshStandardMaterial(o); m.envMapIntensity = 0.5; return m; };
  const steel = vmM({ color: 0x1c1d21, roughness: 0.32, metalness: 0.85 }), poly = vmM({ color: 0x121214, roughness: 0.7 }), wood = vmM({ color: 0x6a3d1c, roughness: 0.42 }),
    woodDk = vmM({ color: 0x4a2a14, roughness: 0.5 }), olive = vmM({ color: 0x4a5430, roughness: 0.58 }), skin = vmM({ color: 0xd9a888, roughness: 0.8 }), sleeve = vmM({ color: 0x202128, roughness: 0.9 }), lens = vmM({ color: 0x0a1626, roughness: 0.08, metalness: 0.9 });
  const grain = canvasTex(128, (g, n) => { const d = g.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = 150 + Math.random() * 105; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0); });
  grain.colorSpace = THREE.NoColorSpace; grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(3, 3);
  for (const m of [olive, poly]) { m.roughnessMap = grain; m.bumpMap = grain; m.bumpScale = 0.6; }
  olive.roughness = 0.85; poly.roughness = 0.95;
  const cloth = canvasTex(64, (g, n) => { g.fillStyle = '#1d1e22'; g.fillRect(0, 0, n, n); for (let y = 0; y < n; y += 2) for (let x = 0; x < n; x += 2) { const v = (x + y) % 8 < 4 ? 40 : 26; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.fillRect(x, y, 2, 2); } });
  cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping; cloth.repeat.set(7, 12);
  const suppM = vmM({ color: 0x101113, roughness: 0.5, metalness: 0.6 }), bladeM = vmM({ color: 0xb9bec4, roughness: 0.22, metalness: 0.95 });
  const gloveM = vmM({ color: 0x1b1c1e, roughness: 0.9, bumpMap: grain, bumpScale: 0.8 }), padM = vmM({ color: 0x2c2d30, roughness: 0.6 }), cuffM = vmM({ color: 0xe9e7e1, roughness: 0.95, bumpMap: grain, bumpScale: 1 });
  sleeve.map = cloth; sleeve.color.set(0xffffff); sleeve.bumpMap = grain; sleeve.bumpScale = 0.8;
  // a gloved hand: fingers run along `finger`, the back of the hand faces `back`; mirror = -1 for a left hand
  function glove(parent, x, y, z, finger, back, mirror = 1, curl = 1) {
    const h = new THREE.Group(), zA = new THREE.Vector3(...finger).normalize().negate(), yA = new THREE.Vector3(...back);
    yA.addScaledVector(zA, -yA.dot(zA)).normalize(); const xA = new THREE.Vector3().crossVectors(yA, zA);
    h.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xA, yA, zA)); h.position.set(x, y, z);
    const s = new THREE.Group(); s.scale.set(mirror * 0.9, 0.9, 0.9); h.add(s);
    bx(s, 0.088, 0.034, 0.1, 0, 0, 0, gloveM, 0.014);
    bx(s, 0.074, 0.012, 0.05, 0, 0.019, -0.012, padM, 0.005);                                 // knuckle plate
    for (let i = 0; i < 4; i++) {
      const fx = 0.033 - i * 0.022, len = [0.042, 0.047, 0.044, 0.035][i];
      let py = -0.002, pz = -0.048, a = 0.2;
      for (let j = 0; j < 3; j++) {
        a += curl * [0.6, 0.95, 0.7][j]; const l = len * [1, 0.7, 0.6][j], ny = py - Math.sin(a) * l, nz = pz - Math.cos(a) * l;
        tcap(s, fx, py, pz, fx, ny, nz, 0.0102 - j * 0.0008, j === 2 ? padM : gloveM, 0.0095 - j * 0.0008, 8); py = ny; pz = nz;
      }
    }
    tcap(s, -0.04, -0.006, 0.03, -0.06, -0.02, -0.012, 0.0135, gloveM, 0.012, 8); tcap(s, -0.06, -0.02, -0.012, -0.058, -0.034, -0.046, 0.012, padM, 0.0105, 8);   // thumb
cz(s, 0.039, 0.041, 0.05, 0, 0, 0.075, cuffM, 16).scale.z = 0.84; cz(s, 0.045, 0.047, 0.06, 0, 0, 0.118, sleeve, 16).scale.z = 0.88;   // shirt cuff inside a jacket sleeve
    bx(s, 0.05, 0.004, 0.022, 0, 0.034, 0.075, padM, 0.0015);                                  // strap
    parent.add(h); return h;
  }
  const vmFlash = () => { const g = new THREE.Group(); for (const rz of [0, PI / 2]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.rotation.y = PI / 2; m.rotation.x = rz; g.add(m); } const f = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), new THREE.MeshBasicMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(f); g.visible = false; return g; };
  const vm = {};
  {
    const g = new THREE.Group();                                         // suppressed pistol — barrel along −z, grip at the origin
    bx(g, 0.032, 0.04, 0.2, 0, 0.05, -0.028, steel, 0.004);              // slab-sided slide
    bx(g, 0.026, 0.008, 0.2, 0, 0.071, -0.028, steel, 0.003);            // slide top
    for (let i = 0; i < 7; i++) bx(g, 0.0335, 0.03, 0.0035, 0, 0.049, 0.03 + i * 0.0075, poly);          // rear serrations
    bx(g, 0.0325, 0.014, 0.046, 0.0005, 0.06, -0.03, poly);              // ejection port
    bx(g, 0.03, 0.026, 0.19, 0, 0.02, -0.03, poly, 0.004);               // polymer frame
    bx(g, 0.024, 0.012, 0.07, 0, 0.004, -0.09, poly, 0.003);             // accessory rail
    const grip = bx(g, 0.031, 0.118, 0.052, 0, -0.042, 0.048, poly, 0.008); grip.rotation.x = 0.2;
    bx(g, 0.033, 0.02, 0.014, 0, -0.096, 0.07, poly, 0.004);             // magazine floor plate
    bx(g, 0.008, 0.006, 0.058, 0, -0.02, -0.012, poly); bx(g, 0.008, 0.032, 0.006, 0, -0.005, -0.042, poly);   // trigger guard
    bx(g, 0.004, 0.02, 0.008, 0, -0.004, -0.004, steel);                 // trigger
    bx(g, 0.012, 0.016, 0.016, 0, 0.072, 0.066, steel, 0.002);           // hammer
    bx(g, 0.005, 0.013, 0.008, 0, 0.08, -0.118, steel); bx(g, 0.022, 0.013, 0.007, 0, 0.08, 0.058, steel);     // raised sights (to clear the suppressor)
    cz(g, 0.0085, 0.0085, 0.05, 0, 0.052, -0.15, steel, 12);             // threaded barrel
    cz(g, 0.0125, 0.0125, 0.012, 0, 0.052, -0.176, steel, 14);           // thread collar
    cz(g, 0.0178, 0.0178, 0.19, 0, 0.052, -0.276, suppM, 18);            // suppressor
    cz(g, 0.0182, 0.0182, 0.006, 0, 0.052, -0.2, steel, 18); cz(g, 0.0182, 0.0182, 0.006, 0, 0.052, -0.35, steel, 18);
    cz(g, 0.006, 0.006, 0.002, 0, 0.052, -0.372, poly, 10);              // bore
    glove(g, 0.033, -0.05, 0.08, [0, 0.12, -1], [1, 0.1, 0], 1, 1.05);                          // right hand round the grip
    tcap(g, 0.045, -0.085, 0.2, 0.11, -0.21, 0.6, 0.043, sleeve, 0.056);
    glove(g, -0.04, -0.062, 0.07, [0.25, 0.1, -1], [-1, -0.15, 0.1], -1, 1.0);                  // left hand cupping it
    tcap(g, -0.07, -0.1, 0.18, -0.28, -0.24, 0.5, 0.043, sleeve, 0.056);
    const fl = vmFlash(); fl.position.set(0, 0.052, -0.4); fl.scale.setScalar(0.5); g.add(fl);
    g.position.set(0.15, -0.15, -0.47); vmScene.add(g);
    vm.pistol = { g, fl, base: g.position.clone(), kickZ: 0.05, kickR: 0.2 };
  }
  {
    const g = new THREE.Group();                                         // combat knife — blade along −z, handle toward the camera
    const sh = new THREE.Shape(); sh.moveTo(0, 0.015); sh.lineTo(0.118, 0.015); sh.quadraticCurveTo(0.15, 0.012, 0.178, -0.003); sh.quadraticCurveTo(0.15, -0.015, 0.125, -0.017); sh.lineTo(0, -0.017); sh.closePath();
    const bg = new THREE.ExtrudeGeometry(sh, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.004, bevelSegments: 1, curveSegments: 8 });
    bg.translate(0, 0, -0.0013); bg.rotateY(PI / 2);
    const blade = new THREE.Mesh(bg, bladeM); blade.position.z = -0.016; g.add(blade);
    bx(g, 0.0052, 0.004, 0.1, 0, 0.007, -0.075, poly);                   // fuller
    bx(g, 0.014, 0.062, 0.012, 0, 0, -0.008, steel, 0.003);              // cross-guard
    cz(g, 0.0135, 0.0125, 0.105, 0, 0, 0.05, poly, 12).scale.x = 0.82;   // handle
    for (let i = 0; i < 5; i++) cz(g, 0.0148, 0.0148, 0.006, 0, 0, 0.015 + i * 0.018, gloveM, 12).scale.x = 0.82;
    cz(g, 0.014, 0.012, 0.014, 0, 0, 0.11, steel, 12).scale.x = 0.82;    // pommel
    glove(g, 0.03, 0.024, 0.066, [0, -0.78, -0.62], [1, 0.1, 0], 1, 1.1);    // fist round the handle, thumb toward the guard
    tcap(g, 0.034, 0.105, 0.135, 0.13, 0.27, 0.58, 0.043, sleeve, 0.056);
    g.rotation.order = 'YXZ';
    g.position.set(0.15, -0.15, -0.4); vmScene.add(g);
    vm.knife = { g, fl: new THREE.Group(), base: g.position.clone(), kickZ: 0, kickR: 0 };
  }
  {
    const g = new THREE.Group();                                         // the sniper rifle — olive thumbhole stock, big scope
    buildRifle(g, { olive, black: steel, dark: poly, lens });
    const bolt = new THREE.Group(); bolt.position.set(0, 0.042, 0.1); buildBolt(bolt, { black: steel }); g.add(bolt);
    glove(g, 0.032, -0.078, 0.14, [0, 0.3, -1], [1, 0.1, 0.05], 1, 1.05);                      // trigger hand through the thumbhole
    tcap(g, 0.045, -0.13, 0.25, 0.14, -0.27, 0.66, 0.043, sleeve, 0.058);
    glove(g, -0.012, -0.072, -0.25, [1, 0.25, 0], [0, -1, 0], -1, 1.0);                         // support hand under the fore-end
    tcap(g, -0.11, -0.085, -0.22, -0.34, -0.28, 0.3, 0.043, sleeve, 0.058);
    const fl = vmFlash(); fl.position.set(0, 0.042, -0.93); fl.scale.setScalar(1.7); g.add(fl);
    g.scale.setScalar(0.8); g.rotation.order = 'YXZ';
    g.position.set(0.17, -0.2, -0.68); vmScene.add(g);
    vm.sniper = { g, fl, bolt, boltZ: 0.1, base: g.position.clone(), kickZ: 0.1, kickR: 0.11 };
  }
  let vmKick = 0, vmBob = 0, swayX = 0, swayY = 0, landDip = 0, vmFlashT = 0;
  function updateViewmodel(dt) {
    const a = me, w = WPN[a.wpn], sp = speedOf(a), mf = a.onGround ? Math.min(1, sp / 4.5) : 0;
    vmBob += sp * dt * 2.3; vmKick = Math.max(0, vmKick - dt * (a.wpn === 'sniper' ? 3.2 : 9)); landDip = Math.max(0, landDip - dt * 5);
    swayX += (0 - swayX) * Math.min(1, dt * 9); swayY += (0 - swayY) * Math.min(1, dt * 9); vmFlashT -= dt;
    a.swingT += dt;
    for (const k of ['pistol', 'sniper', 'knife']) {
      const v = vm[k]; v.g.visible = a.alive && a.wpn === k && !(a.scoped > 0 && camera.fov < 50); if (!v.g.visible) continue;
      const p = v.g.position.copy(v.base), r = v.g.rotation; r.set(0, 0, 0);
      p.x += Math.sin(vmBob) * 0.006 * mf - swayX * 0.5; p.y += -Math.abs(Math.cos(vmBob)) * 0.007 * mf + swayY * 0.5 - landDip * 0.03 - a.crouch * 0.012;
      r.y = -swayX * 1.2 + (k === 'sniper' ? 0.06 : 0.13); r.x = swayY * 1.2 + (k === 'sniper' ? 0.02 : 0.045);
      if (k === 'knife') {
        r.y += 0.62; r.x += 0.95; r.z -= 0.12;                                   // blade up and canted inward
        if (a.swing === 1 && a.swingT < 0.34) { const q = a.swingT / 0.34, e = Math.sin(PI * q); r.y += 1.25 * e - 0.5 * (1 - q) * Math.sin(PI * Math.min(1, q * 3)); p.x -= 0.2 * e; p.y += 0.035 * e; r.z -= 0.9 * e; p.z -= 0.08 * e; }
        else if (a.swing === 2 && a.swingT < 0.6) { const q = a.swingT / 0.6, e = q < 0.25 ? q / 0.25 : 1 - (q - 0.25) / 0.75, f = e * e * (3 - 2 * e); p.z -= 0.24 * f; p.x -= 0.09 * f; p.y += 0.07 * f; r.x -= 0.5 * f; r.y -= 0.3 * f; }
      }
      p.z += vmKick * v.kickZ; r.x += vmKick * v.kickR; p.y += vmKick * 0.012;
      if (a.drawT > 0) { const d = a.drawT / (w.draw * 0.65), e = d * d; p.y -= e * 0.3; r.x -= e * 1.0; r.z += e * 0.3; }
      if (a.reloadT > 0) { const q = 1 - a.reloadT / w.reload, d = Math.sin(PI * Math.min(1, q * 1.02)) ** 0.6; p.y -= d * 0.2; r.z += d * 0.55; r.x += d * 0.35; p.x -= d * 0.03; }
      if (k === 'sniper') {
        const c = a.cycleT > 0 ? 1 - a.cycleT / w.cycle : 1, d = c > 0.18 && c < 0.86 ? Math.sin(PI * (c - 0.18) / 0.68) : 0;
        r.z += d * 0.2; p.y -= d * 0.025; p.x -= d * 0.015; v.bolt.position.z = v.boltZ + d * 0.07; v.bolt.rotation.z = d * 0.9;
      }
      v.fl.visible = vmFlashT > 0; if (v.fl.visible) v.fl.rotation.z = Math.random() * 6.3;
    }
  }

  // ================================================================= HUD
  const el = { hp: $('hp'), ammo: $('ammo'), wname: $('wname'), scYou: $('sc-you'), scLead: $('sc-lead'), scLeadName: $('sc-lead-name'), feed: $('feed'), cross: $('cross'), scope: $('scope'), vign: $('vign'), dmgdir: $('dmgdir'),
    death: $('death'), deathTxt: $('death-txt'), deathT: $('death-t'), board: $('board'), overlay: $('overlay'), menu: $('menu'), end: $('end'), endTitle: $('end-title'), endBoard: $('end-board'), hit: $('hitmark'), target: $('target'), msg: $('msg'),
    slot1: $('slot1'), slot2: $('slot2'), slot3: $('slot3'), res: document.querySelector('#ammobox .res'), hpbox: $('hpbox'), start: $('start'), again: $('again'), sens: $('sens'), place: $('sc-place') };
  const hud = { hp: -1, ammo: '', w: '', you: -1, lead: '', vign: 0, dirT: 0, dirAng: 0, hitT: 0, msgT: 0, boardOn: false, targetT: 0 };
  const ranked = () => [...actors].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  function boardHTML() {
    return '<table><tr><th>#</th><th>Player</th><th>Kills</th><th>Deaths</th></tr>' + ranked().map((a, i) => `<tr class="${a.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${a.name}</td><td>${a.kills}</td><td>${a.deaths}</td></tr>`).join('') + '</table>';
  }
  function feed(killer, victim, wk, hs) {
    const d = document.createElement('div');
    d.innerHTML = `<b class="${killer.isPlayer ? 'me' : ''}">${killer.name}</b><i>${WPN[wk].name}${hs ? ' · HEADSHOT' : ''}</i><b class="${victim.isPlayer ? 'me' : ''}">${victim.name}</b>`;
    if (killer.isPlayer || victim.isPlayer) d.className = 'mine';
    el.feed.prepend(d); while (el.feed.children.length > 5) el.feed.lastChild.remove();
    setTimeout(() => d.remove(), 6000);
  }
  function message(t, cls = '') { el.msg.textContent = t; el.msg.className = cls; hud.msgT = 2.2; }
  function updateHUD(dt) {
    const a = me, w = WPN[a.wpn];
    if (hud.hp !== a.health) { hud.hp = a.health; el.hp.textContent = Math.max(0, Math.ceil(a.health)); el.hpbox.classList.toggle('low', a.health <= 30); }
    const am = w.melee ? '—' : a.reloadT > 0 ? '··' : String(a.ammo[a.wpn]);
    if (hud.ammo !== am) { hud.ammo = am; el.ammo.textContent = am; }
    if (hud.w !== a.wpn) { hud.w = a.wpn; if (el.res) el.res.style.display = w.melee ? 'none' : ''; el.wname.textContent = w.name; el.slot1.classList.toggle('on', a.wpn === 'sniper'); el.slot2.classList.toggle('on', a.wpn === 'pistol'); if (el.slot3) el.slot3.classList.toggle('on', a.wpn === 'knife'); }
    const r = ranked(), other = r.find((x) => !x.isPlayer), key = other.name + other.kills + '|' + a.kills;
    if (hud.lead !== key) {
      hud.lead = key; el.scYou.textContent = a.kills; el.scLead.textContent = other.kills; el.scLeadName.textContent = other.name.toUpperCase();
      const pl = r.indexOf(a) + 1; el.place.textContent = pl + (['st', 'nd', 'rd'][pl - 1] || 'th') + ' of ' + actors.length;
    }
    el.cross.style.display = a.alive && a.wpn !== 'sniper' ? '' : 'none';
    el.scope.style.display = a.alive && a.scoped > 0 && camera.fov < 50 ? '' : 'none';
    if (hud.vign > 0) { hud.vign = Math.max(0, hud.vign - dt * 1.6); el.vign.style.opacity = hud.vign; }
    if (hud.dirT > 0) { hud.dirT -= dt; el.dmgdir.style.opacity = Math.max(0, hud.dirT); el.dmgdir.style.transform = `translate(-50%,-50%) rotate(${hud.dirAng}rad)`; }
    if (hud.hitT > 0) { hud.hitT -= dt; el.hit.style.opacity = Math.max(0, hud.hitT * 7); }
    if (hud.msgT > 0) { hud.msgT -= dt; el.msg.style.opacity = Math.min(1, hud.msgT * 2); }
    // name of whoever is under the crosshair
    hud.targetT -= dt;
    if (hud.targetT <= 0) {
      hud.targetT = 0.12; let name = '';
      if (a.alive) { vO.copy(camera.position); dirFrom(a.yaw, a.pitch, vD); const h = trace(vO, vD, a, 60); if (h.actor) name = h.actor.name; }
      if (el.target.textContent !== name) el.target.textContent = name;
    }
    const wantBoard = !!keys.Tab;
    if (wantBoard !== hud.boardOn) { hud.boardOn = wantBoard; el.board.style.display = wantBoard ? '' : 'none'; }
    if (wantBoard) el.board.innerHTML = '<h3>FREE-FOR-ALL · FIRST TO ' + SCORE_LIMIT + '</h3>' + boardHTML();
  }

  // ================================================================= combat
  function inaccuracy(a) {
    const w = WPN[a.wpn], sp = speedOf(a);
    let v = a.wpn === 'sniper' ? (a.scoped > 0 && a.scopeT > 0.12 ? w.spreadScoped : w.spreadUnscoped) : (a.crouch > 0.5 ? w.spreadCrouch : w.spreadStand);
    v += w.moveSpread * Math.sqrt(clamp((sp / w.speed - 0.34) / 0.66, 0, 1));
    if (!a.onGround) v += w.jumpSpread;
    return v + a.fireInacc;
  }
  const up = new THREE.Vector3(0, 1, 0), vR = new THREE.Vector3(), vU = new THREE.Vector3(), vM = new THREE.Vector3(), vE = new THREE.Vector3();
  function fire(a, yaw, pitch) {
    const w = WPN[a.wpn], inacc = inaccuracy(a);
    vE.set(a.x, eyeY(a), a.z);
    dirFrom(yaw, pitch, vD); vR.crossVectors(vD, up).normalize(); vU.crossVectors(vR, vD);
    const rr = inacc * Math.sqrt(Math.random()), ph = Math.random() * 6.283;
    const dir = new THREE.Vector3().copy(vD).addScaledVector(vR, Math.cos(ph) * rr).addScaledVector(vU, Math.sin(ph) * rr).normalize();
    const h = trace(vE, dir, a);
    const end = h.point || new THREE.Vector3().copy(vE).addScaledVector(dir, 160);
    // muzzle position for the tracer / flash
    if (a.isPlayer) vM.copy(vE).addScaledVector(vD, 0.55).addScaledVector(vR, a.scoped ? 0 : 0.1).addScaledVector(vU, -0.1);
    else vM.set(a.x, a.y + 1.44, a.z).addScaledVector(vD, a.wpn === 'sniper' ? 1.3 : 0.8);
    tracer(vM, end, w.tracer, a.wpn === 'sniper' ? 0.14 : 0.07);
    if (a.isPlayer) { vmFlashT = 0.045; vmKick = 1; const l = lights[lightI++ % lights.length]; l.position.copy(vM); l.intensity = a.wpn === 'sniper' ? 12 : 7; sfx.shot(a.wpn, null); }
    else { muzzle(vM, a.wpn === 'sniper'); sfx.shot(a.wpn, [vM.x, vM.y, vM.z]); }
    if (h.actor) {
      let dmg = w.dmg * ZONE[h.zone] * Math.pow(w.range, h.t / 12.7);
      if (!a.isPlayer && !h.actor.isPlayer) dmg *= 0.45;      // bots wear each other down slowly, so the match isn't over before you get going
      puff(end, 0x9a1414, 0.12, 0.28, 0.1);
      hurt(h.actor, a, dmg, h.zone, a.wpn, end);
    } else if (h.point) {
      hole(h.point, h.normal); puff(vT.copy(h.point).addScaledVector(h.normal, 0.03), 0xcfc8ba, 0.09, 0.32);
      if (h.t < 30) sfx.impact([h.point.x, h.point.y, h.point.z]);
    }
    a.ammo[a.wpn]--; a.cycleT = w.cycle; a.fireInacc += w.fireInacc; a.lastShotT = now; a.loudT = now; a.protT = 0;
    if (a.wpn === 'sniper') { a.rezoom = a.scoped; a.scoped = 0; if (a.isPlayer && a.ammo.sniper > 0) sfx.bolt(); }
    if (a.isPlayer) { a.punchP += w.punch; a.punchY += gauss() * w.punch * 0.3; }
    // gunfire draws attention
    for (const b of actors) if (!b.isPlayer && b !== a && b.alive && !b.target) { const d = Math.hypot(b.x - a.x, b.z - a.z); if (d < 18 && Math.random() < 0.55) b.investigate = { x: a.x, z: a.z, t: now }; }
  }
  function melee(a, heavy) {                    // knife: quick slash, or a slow stab that kills from behind
    const w = WPN.knife, range = heavy ? 1.45 : 1.75;
    a.cycleT = heavy ? w.stabCycle : w.cycle; a.swing = heavy ? 2 : 1; a.swingT = 0; a.protT = 0;
    sfx.swing();
    vE.set(a.x, eyeY(a), a.z);
    let best = null;
    for (const off of [0, -0.13, 0.13, -0.26, 0.26]) { dirFrom(a.yaw + off, a.pitch, vD); const h = trace(vE, vD, a, range); if (h.actor) { best = h; break; } if (!best && h.point) best = h; }
    if (!best) return;
    if (best.actor) {
      const v = best.actor, behind = Math.sin(v.yaw) * Math.sin(a.yaw) + Math.cos(v.yaw) * Math.cos(a.yaw) > 0.475;
      puff(best.point, 0x9a1414, 0.14, 0.3, 0.1); sfx.stab();
      hurt(v, a, heavy ? (behind ? 180 : 65) : (behind ? 90 : 40), 'chest', 'knife', best.point);
    } else { sfx.clank(); if (best.normal) { hole(best.point, best.normal); puff(vT.copy(best.point).addScaledVector(best.normal, 0.03), 0xcfc8ba, 0.07, 0.25); } }
  }
  function fallDeath(a) {                       // dropped past the death barrier below the terrace
    a.alive = false; a.health = 0; a.deaths++; a.respawnT = RESPAWN; a.deadT = 0; a.scoped = 0; a.rezoom = 0; a.vx = a.vz = a.vy = 0;
    const d = document.createElement('div'); d.className = 'mine'; d.innerHTML = '<b class="me">You</b><i>FELL OFF THE BALCONY</i>';
    el.feed.prepend(d); while (el.feed.children.length > 5) el.feed.lastChild.remove(); setTimeout(() => d.remove(), 6000);
    sfx.die(); el.death.style.display = ''; el.deathTxt.textContent = 'You fell to your death';
  }
  function hurt(v, attacker, dmg, zone, wk, point) {
    if (!v.alive || v.protT > 0 || state !== 'play') return;
    v.health -= dmg; v.lastHitBy = attacker; v.lastHitT = now;
    const hs = zone === 'head';
    if (attacker.isPlayer) { hs ? sfx.dink() : sfx.hitmark(); hud.hitT = 0.16; el.hit.className = v.health <= 0 ? 'kill' : ''; }
    if (v.isPlayer) {
      sfx.hurt(); hud.vign = Math.min(1, 0.35 + dmg / 90);
      const ddx = attacker.x - v.x, ddz = attacker.z - v.z, sy = Math.sin(v.yaw), cy = Math.cos(v.yaw);
      hud.dirT = 1.2; hud.dirAng = Math.atan2(ddx * cy - ddz * sy, -ddx * sy - ddz * cy);
      v.punchP += 0.012; v.punchY += gauss() * 0.01;
    } else if (point) sfx.flesh([point.x, point.y, point.z]);
    if (v.health <= 0) kill(v, attacker, wk, hs);
  }
  function kill(v, k, wk, hs) {
    v.alive = false; v.health = 0; v.deaths++; v.respawnT = RESPAWN; v.deadT = 0; v.scoped = 0; v.rezoom = 0; v.target = null; v.vx = v.vz = 0;
    k.kills++; feed(k, v, wk, hs);
    if (k.isPlayer) { sfx.kill(); message(`You killed ${v.name}` + (hs ? ' — headshot' : ''), 'good'); }
    if (v.isPlayer) { sfx.die(); el.death.style.display = ''; el.deathTxt.textContent = `Killed by ${k.name}`; el.death.dataset.w = WPN[wk].name; }
    if (k.kills >= SCORE_LIMIT) endMatch(k);
  }
  const spawns = [];
  function pickSpawn(a) {
    const scored = spawns.map((s) => { let m = 1e9; for (const o of actors) if (o !== a && o.alive) m = Math.min(m, Math.hypot(o.x - s[0], o.z - s[1])); return [m, s]; }).sort((p, q) => q[0] - p[0]);
    return scored[(Math.random() * Math.min(4, scored.length)) | 0][1];
  }
  function respawn(a) {
    const s = pickSpawn(a);
    Object.assign(a, { x: s[0], z: s[1], y: 0, vx: 0, vz: 0, vy: 0, onGround: true, health: 100, alive: true, crouch: 0, cycleT: 0, reloadT: 0, fireInacc: 0, scoped: 0, rezoom: 0, protT: 1.2, punchP: 0, punchY: 0, pitch: 0, lastHitBy: null, fell: false, swing: 0 });
    a.ammo.sniper = WPN.sniper.mag; a.ammo.pistol = WPN.pistol.mag;
    // face down the longest open sight-line
    let far = -1;
    for (let k = 0; k < 16; k++) { const y = k / 16 * 2 * PI; vE.set(a.x, 1.5, a.z); dirFrom(y, 0, vD); const d = Math.min(trace(vE, vD, a, 25).t, 14) + Math.random(); if (d > far) { far = d; a.yaw = y; } }
    if (a.isPlayer) { a.drawT = WPN[a.wpn].draw * 0.65; el.death.style.display = 'none'; sfx.draw(); }
    else { a.wpn = a.pref; a.drawT = 0.5; a.path = null; a.target = null; a.investigate = null; a.lastSeen = null; a.seeT = 0; a.stuckT = 0; a.sx = a.x; a.sz = a.z; }
  }

  // ================================================================= player
  const keys = Object.create(null);
  let trigger2 = false, mantling = false;
  let trigger = false, triggerEdge = false, jumpBuf = 0, stepT = 0, locked = false, fallback = false;
  function resolve(p) {
    for (let it = 0; it < 3; it++) for (const c of colliders) {
      if (c.low && p.y >= c.low) continue;                                   // already above a waist-high wall
      const dx = c.x2 - c.x1, dz = c.z2 - c.z1, l2 = dx * dx + dz * dz;
      let t = l2 ? ((p.x - c.x1) * dx + (p.z - c.z1) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      let ex = p.x - (c.x1 + dx * t), ez = p.z - (c.z1 + dz * t);
      const d = Math.hypot(ex, ez), R = c.r + PR;
      if (d < R) {
        if (c.low && !p.onGround && p.y > 0.22 && p.vx * ex + p.vz * ez < -0.15 * d) { p.vy = Math.max(p.vy, 3.6); mantling = true; }   // jumped at it: climb over
        if (d < 1e-6) { ex = 1; ez = 0; } const k = (R - d) / (d || 1); p.x += ex * k; p.z += ez * k; }
    }
  }
  const lowWalls = colliders.filter((c) => c.low), LEDGE = 1.08;
  function floorAt(a) {                         // top of the parapet, the building's floor, or nothing at all beyond it
    if (a.fell) return -1e9;
    if (a.y > 0.98) for (const c of lowWalls) {
      const dx = c.x2 - c.x1, dz = c.z2 - c.z1, t = clamp(((a.x - c.x1) * dx + (a.z - c.z1) * dz) / (dx * dx + dz * dz), 0, 1);
      if (Math.hypot(a.x - c.x1 - dx * t, a.z - c.z1 - dz * t) < c.r + 0.1) return LEDGE;
    }
    return nav.onPlatform(a.x, a.z) ? 0 : -1e9;
  }
  function switchTo(a, k) {
    if (a.wpn === k || !a.alive) return;
    a.last = a.wpn; a.wpn = k; a.drawT = WPN[k].draw * 0.65; a.reloadT = 0; a.cycleT = 0; a.scoped = 0; a.rezoom = 0; a.fireInacc = 0;
    if (a.isPlayer) sfx.draw();
  }
  function startReload(a) {
    const w = WPN[a.wpn]; if (a.reloadT > 0 || a.ammo[a.wpn] >= w.mag || a.drawT > 0) return;
    a.reloadT = w.reload; a.scoped = 0; a.rezoom = 0; if (a.isPlayer) sfx.reload(a.wpn);
  }
  function tickWeapon(a, dt) {
    const w = WPN[a.wpn];
    if (a.drawT > 0) a.drawT -= dt;
    if (a.reloadT > 0) { a.reloadT -= dt; if (a.reloadT <= 0) a.ammo[a.wpn] = w.mag; }
    if (a.cycleT > 0) {
      a.cycleT -= dt;
      if (a.cycleT <= 0) { if (a.ammo[a.wpn] <= 0) startReload(a); else if (a.rezoom && a.wpn === 'sniper') { a.scoped = a.rezoom; a.scopeT = 0; } a.rezoom = 0; }
    }
    a.fireInacc *= Math.exp(-dt / w.recover);
    if (a.scoped) a.scopeT += dt;
    if (a.protT > 0) a.protT -= dt;
  }
  const ready = (a) => a.drawT <= 0 && a.reloadT <= 0 && a.cycleT <= 0;
  function scopeToggle() {
    const a = me; if (!a.alive || a.wpn !== 'sniper' || a.reloadT > 0 || a.drawT > 0) return;
    if (a.cycleT > 0) { a.rezoom = (a.rezoom + 1) % 3; return; }
    a.scoped = (a.scoped + 1) % 3; a.scopeT = a.scoped === 1 ? 0 : a.scopeT; sfx.zoom();
  }
  function updatePlayer(dt) {
    const a = me;
    if (!a.alive) {
      a.respawnT -= dt; a.deadT += dt;
      el.deathT.textContent = 'Respawning in ' + Math.max(0, a.respawnT).toFixed(1);
      if (a.respawnT <= 0) respawn(a);
      return;
    }
    const w = WPN[a.wpn];
    a.crouch = approach(a.crouch, keys.KeyC || keys.ControlLeft ? 1 : 0, dt * 7);
    const f = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (fallback) { if (keys.ArrowLeft) a.yaw += dt * 2.2; if (keys.ArrowRight) a.yaw -= dt * 2.2; }
    const sy = Math.sin(a.yaw), cy = Math.cos(a.yaw);
    let wx = -sy * f + cy * s, wz = -cy * f - sy * s; const wl = Math.hypot(wx, wz); if (wl > 0) { wx /= wl; wz /= wl; }
    let max = a.wpn === 'sniper' && a.scoped ? w.scopedSpeed : w.speed;
    const walking = keys.ShiftLeft || keys.ShiftRight;
    if (a.crouch > 0.5) max *= 0.34; else if (walking) max *= 0.52;
    if (!wl) max = 0;
    if (a.onGround) {
      const sp = speedOf(a);
      if (sp > 0) { const drop = Math.max(sp, 1.9) * 5.2 * dt, k = Math.max(sp - drop, 0) / sp; a.vx *= k; a.vz *= k; }
      if (max > 0) { const add = max - (a.vx * wx + a.vz * wz); if (add > 0) { const acc = Math.min(5.5 * dt * max, add); a.vx += wx * acc; a.vz += wz * acc; } }
      if (jumpBuf > 0) { a.vy = 4.7; a.onGround = false; jumpBuf = 0; sfx.jump(); a.loudT = now; }
    } else {
      if (max > 0) { const add = Math.min(max, 0.57) - (a.vx * wx + a.vz * wz); if (add > 0) { const acc = Math.min(12 * dt * max, add); a.vx += wx * acc; a.vz += wz * acc; } }
      a.vy -= 15.24 * dt;
    }
    jumpBuf -= dt;
    const x0 = a.x, z0 = a.z, n = Math.max(1, Math.ceil(speedOf(a) * dt / 0.08));
    mantling = false;
    for (let i = 0; i < n; i++) { a.x += a.vx * dt / n; a.z += a.vz * dt / n; if (!a.fell) resolve(a); }
    if (!mantling) { a.vx = (a.x - x0) / dt; a.vz = (a.z - z0) / dt; }
    const fy = floorAt(a);
    if (a.onGround && a.y > fy + 0.01) a.onGround = false;
    a.y += a.vy * dt;
    if (a.y <= fy && a.vy <= 0) { if (!a.onGround) { landDip = 1; sfx.land(); a.loudT = now; } a.y = fy; a.vy = 0; a.onGround = true; }
    else if (a.y < -0.5 && !a.fell) { a.fell = true; sfx.wind(); }
    if (a.y < -13) { fallDeath(a); triggerEdge = false; return; }
    // footsteps: running is loud (bots hear it), shift-walking and crouching are silent
    const sp = speedOf(a);
    if (a.onGround && sp > w.speed * 0.6) { stepT -= dt; if (stepT <= 0) { stepT = 0.31; sfx.step(null, 0.7); a.loudT = now; } } else stepT = Math.min(stepT, 0.1);
    tickWeapon(a, dt);
    if (w.melee) { if (ready(a)) { if (trigger) melee(a, false); else if (trigger2) melee(a, true); } }
    else if ((triggerEdge || (trigger && a.wpn === 'sniper')) && ready(a)) {
      if (a.ammo[a.wpn] <= 0) { if (triggerEdge) sfx.click(); startReload(a); }
      else fire(a, a.yaw + a.punchY, a.pitch + a.punchP);
    }
    triggerEdge = false;
    const dec = Math.exp(-dt * 8); a.punchP *= dec; a.punchY *= dec;
  }
  function updateCamera(dt) {
    const a = me;
    const want = a.alive ? SCOPE_FOV[a.scoped] : FOV;
    if (Math.abs(camera.fov - want) > 0.05) { camera.fov += (want - camera.fov) * Math.min(1, dt * 22); camera.updateProjectionMatrix(); }
    if (a.alive) {
      camera.position.set(a.x, eyeY(a) - landDip * 0.05, a.z);
      camera.rotation.set(clamp(a.pitch + a.punchP, -1.55, 1.55), a.yaw + a.punchY, 0);
    } else {
      const k = Math.min(1, a.deadT / 0.45), e = 1 - (1 - k) * (1 - k);
      if (a.fell) { camera.position.set(a.x, a.y + EYE, a.z); camera.rotation.set(a.pitch, a.yaw, 0); }
      else { camera.position.set(a.x, EYE + (0.32 - EYE) * e, a.z); camera.rotation.set(a.pitch * (1 - e) + 0.25 * e, a.yaw, 0.9 * e); }
    }
    dirFrom(a.yaw, a.pitch, vD); setListener(camera.position.x, camera.position.y, camera.position.z, vD.x, vD.y, vD.z);
  }

  // ================================================================= bots
  function makeBot(name, hue, i) {
    const b = makeActor(name, false);
    Object.assign(b, { pref: i % 2 ? 'pistol' : 'sniper', path: null, pi: 0, target: null, seeT: 0, react: 0.5, errYaw: 0, errPitch: 0, errT: 0, scanT: Math.random() * 0.2, strafe: 1, strafeT: 0, holdT: 0,
      lastSeen: null, investigate: null, stuckT: 0, sx: 0, sz: 0, stepT: Math.random() * 0.3, aimHead: false, wantYaw: 0 });
    b.wpn = b.pref; b.body = makeBody(hue); b.body.g.visible = false;
    actors.push(b); return b;
  }
  function pickTarget(b) {
    let best = null, bs = 1e9;
    const fx_ = -Math.sin(b.yaw), fz_ = -Math.cos(b.yaw), ey = b.y + BOT_EYE;
    for (const a of actors) {
      if (a === b || !a.alive) continue;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz); if (d > 45) continue;
      const facing = (fx_ * dx + fz_ * dz) / (d || 1);
      const aware = facing > 0.3 || d < 2.4 || (a === b.lastHitBy && now - b.lastHitT < 3) || (now - a.lastShotT < 0.7 && d < 17) || (a.isPlayer && now - a.loudT < 0.4 && d < 6.5) || a === b.target;
      if (!aware) continue;
      const score = d * (a === b.target ? 0.6 : 1);
      if (score < bs && (los(b.x, ey, b.z, a.x, eyeY(a) - 0.05, a.z) || los(b.x, ey, b.z, a.x, a.y + 0.95, a.z))) { best = a; bs = score; }
    }
    return best;
  }
  function botMove(b, dx, dz, speed, dt) {              // returns false when blocked
    const l = Math.hypot(dx, dz); if (l < 1e-5 || speed <= 0) { b.vx = approach(b.vx, 0, dt * 22); b.vz = approach(b.vz, 0, dt * 22); return true; }
    const tx = dx / l * speed, tz = dz / l * speed;
    b.vx = approach(b.vx, tx, dt * 24); b.vz = approach(b.vz, tz, dt * 24);
    const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
    if (nav.walkable(nx, nz)) { b.x = nx; b.z = nz; return true; }
    if (nav.walkable(nx, b.z)) { b.x = nx; b.vz = 0; return true; }
    if (nav.walkable(b.x, nz)) { b.z = nz; b.vx = 0; return true; }
    b.vx = b.vz = 0; return false;
  }
  function updateBot(b, dt) {
    if (!b.alive) { b.deadT += dt; b.respawnT -= dt; if (b.respawnT <= 0) { respawn(b); b.body.g.visible = true; } return; }
    if (b.frozen) { b.vx = b.vz = 0; return; }                // debug: hold a pose
    if (!nav.walkable(b.x, b.z)) { const p = nav.nearest(b.x, b.z); b.x = p[0]; b.z = p[1]; b.path = null; }
    const w = WPN[b.wpn];
    tickWeapon(b, dt);
    b.scanT -= dt;
    if (b.scanT <= 0) {
      b.scanT = rnd(0.09, 0.16);
      const t = pickTarget(b);
      if (t !== b.target) { b.target = t; b.seeT = 0; b.errT = 0; b.react = diff.react * rnd(0.7, 1.35) * (t && !t.isPlayer ? 1.5 : 1); b.aimHead = Math.random() < diff.head; b.holdT = 0; }
    }
    const t = b.target;
    if (t && t.alive) {
      const dx = t.x - b.x, dz = t.z - b.z, dist = Math.hypot(dx, dz);
      b.seeT += dt; b.lastSeen = { x: t.x, z: t.z, t: now }; b.path = null;
      if (b.wpn === 'sniper' && dist < 3.6 && ready(b)) switchTo(b, 'pistol');
      else if (b.wpn === 'pistol' && b.pref === 'sniper' && dist > 10 && b.seeT < 0.2 && ready(b)) switchTo(b, 'sniper');
      if (b.ammo[b.wpn] <= 0 && b.reloadT <= 0 && b.cycleT <= 0) { if (b.ammo[b.wpn === 'sniper' ? 'pistol' : 'sniper'] > 0 && dist < 12) switchTo(b, b.wpn === 'sniper' ? 'pistol' : 'sniper'); else startReload(b); }
      // aim
      b.errT -= dt;
      if (b.errT <= 0) {
        b.errT = rnd(0.22, 0.5);
        const m = diff.err * (0.45 + 1.3 * clamp(1 - b.seeT / 1.3, 0, 1)) * (1 + speedOf(t) / 5) * (1 + speedOf(b) / 6);
        b.errYaw = gauss() * m; b.errPitch = gauss() * m * 0.55;
      }
      const th = t.isPlayer ? 1 - 0.28 * t.crouch : 1, ty = t.y + (b.aimHead ? 1.66 : 1.25) * th;
      const wantYaw = Math.atan2(-dx, -dz) + b.errYaw, wantPitch = Math.atan2(ty - (b.y + BOT_EYE), dist) + b.errPitch;
      const k = Math.min(1, dt * diff.turn), dy = angDiff(wantYaw, b.yaw), dp = wantPitch - b.pitch;
      b.yaw += dy * k; b.pitch += dp * k;
      // footwork
      let moving = false;
      if (b.wpn === 'sniper') {
        const cycling = b.cycleT > 0.25;
        if (cycling) { moving = true; if (!botMove(b, -dz * b.strafe, dx * b.strafe, w.speed, dt)) b.strafe *= -1; }
        else { botMove(b, 0, 0, 0, dt); b.holdT += dt; if (!b.scoped && speedOf(b) < 0.3 && ready(b)) { b.scoped = 1; b.scopeT = 0; } }
        if (moving) { b.scoped = 0; b.holdT = 0; }
      } else {
        b.strafeT -= dt;
        if (b.strafeT <= 0) { b.strafeT = rnd(0.35, 0.95); b.strafe = b.strafe === 0 ? (Math.random() < 0.5 ? -1 : 1) : (Math.random() < 0.45 ? 0 : -b.strafe || 1); }
        if (b.strafe !== 0) {
          const push = dist > 7 ? 0.6 : dist < 2.5 ? -0.5 : 0;
          if (!botMove(b, -dz * b.strafe + dx * push, dx * b.strafe + dz * push, w.speed * 0.9, dt)) b.strafe *= -1;
        } else botMove(b, 0, 0, 0, dt);
      }
      // trigger
      if (b.seeT > b.react && ready(b) && b.ammo[b.wpn] > 0 && Math.abs(dy) < 0.07 && Math.abs(dp) < 0.07 && state === 'play') {
        if (b.wpn === 'sniper') { if (b.scoped && b.scopeT > diff.scope && speedOf(b) < 0.4) { fire(b, b.yaw, b.pitch); b.strafe = Math.random() < 0.5 ? -1 : 1; } }
        else if (speedOf(b) < 2.2 || dist < 5 || Math.random() < 0.02) { fire(b, b.yaw, b.pitch); b.cycleT = w.cycle + rnd(0.1, 0.36) * (dist > 9 ? 1.5 : 1); }
      }
    } else {
      b.target = null; b.seeT = 0; b.scoped = 0;
      if (b.ammo[b.wpn] < WPN[b.wpn].mag * 0.5) startReload(b);
      if (b.wpn !== b.pref && ready(b) && Math.random() < dt * 0.6) switchTo(b, b.pref);
      // where to go: last place an enemy was seen, a gunshot, or just roam
      if (!b.path || b.pi >= b.path.length) {
        let g = null;
        if (b.lastSeen && now - b.lastSeen.t < 5) { g = [b.lastSeen.x, b.lastSeen.z]; b.lastSeen = null; }
        else if (b.investigate && now - b.investigate.t < 6) { g = [b.investigate.x + rnd(-1, 1), b.investigate.z + rnd(-1, 1)]; b.investigate = null; }
        else { for (let i = 0; i < 4; i++) { g = nav.randomPoint(); if (Math.hypot(g[0] - b.x, g[1] - b.z) > 7) break; } }
        b.path = nav.path(b.x, b.z, g[0], g[1]); b.pi = 1;
        if (!b.path) { const p = nav.nearest(b.x, b.z); b.x = p[0]; b.z = p[1]; }
      } else if (b.investigate && now - b.investigate.t < 0.2) b.path = null;       // fresh gunfire: re-route
      if (b.path && b.pi < b.path.length) {
        const [px, pz] = b.path[b.pi], dx = px - b.x, dz = pz - b.z, d = Math.hypot(dx, dz);
        if (d < 0.22) b.pi++;
        else {
          if (!botMove(b, dx, dz, w.speed, dt)) b.path = null;
          const k = Math.min(1, dt * 7); b.yaw += angDiff(Math.atan2(-dx, -dz), b.yaw) * k; b.pitch += (0 - b.pitch) * k;
        }
      }
      b.stuckT += dt;
      if (b.stuckT > 1.2) { if (Math.hypot(b.x - b.sx, b.z - b.sz) < 0.25) b.path = null; b.sx = b.x; b.sz = b.z; b.stuckT = 0; }
    }
    const sp = speedOf(b);
    if (sp > 2.6) { b.stepT -= dt; if (b.stepT <= 0) { b.stepT = 0.31; const d = Math.hypot(b.x - me.x, b.z - me.z); if (d < 13) sfx.step([b.x, 0.1, b.z], 1); } }
  }

  // ================================================================= match flow
  function startMatch() {
    nowStart();
    for (const a of actors) { a.kills = 0; a.deaths = 0; a.alive = false; a.target = null; }
    me.wpn = 'sniper'; me.last = 'pistol';
    respawn(me); me.x = spawns[0][0]; me.z = spawns[0][1]; me.yaw = PI / 2;
    for (const a of actors) if (!a.isPlayer) { respawn(a); a.body.g.visible = true; }
    el.feed.innerHTML = ''; hud.lead = ''; hud.you = -1;
    message('Free-for-all — first to ' + SCORE_LIMIT, 'good');
    state = 'play';
  }
  function nowStart() { el.end.style.display = 'none'; el.menu.style.display = ''; el.overlay.classList.add('hide'); el.death.style.display = 'none'; }
  function endMatch(winner) {
    state = 'over'; trigger = trigger2 = false;
    el.endTitle.textContent = winner.isPlayer ? 'VICTORY' : `${winner.name.toUpperCase()} WINS`;
    el.endTitle.className = winner.isPlayer ? 'win' : 'loss';
    el.endBoard.innerHTML = boardHTML();
    winner.isPlayer ? sfx.win() : sfx.lose();
    setTimeout(() => { el.menu.style.display = 'none'; el.end.style.display = ''; el.overlay.classList.remove('hide'); el.death.style.display = 'none'; if (document.pointerLockElement) document.exitPointerLock(); }, 1400);
  }
  function pause() { if (state !== 'play') return; state = 'paused'; el.start.textContent = 'Resume'; el.menu.style.display = ''; el.end.style.display = 'none'; el.overlay.classList.remove('hide'); for (const k in keys) keys[k] = false; trigger = trigger2 = false; }
  function go() {                         // called once the mouse is captured (or capture failed and we fall back)
    if (state === 'menu' || state === 'over') startMatch();
    else if (state === 'paused') { state = 'play'; el.overlay.classList.add('hide'); }
  }
  function enterFallback() { if (locked || state === 'play') return; fallback = true; document.body.classList.add('nolock'); go(); }
  function requestStart() {
    audioInit();
    if (fallback) { go(); return; }
    try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => enterFallback()); } catch (e) { enterFallback(); }
    setTimeout(() => { if (!locked) enterFallback(); }, 450);
  }
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (locked) { fallback = false; document.body.classList.remove('nolock'); go(); } else if (!fallback) pause();
  });
  document.addEventListener('pointerlockerror', enterFallback);
  addEventListener('unhandledrejection', (e) => { if (e.reason && /pointer ?lock/i.test(String(e.reason.message || e.reason))) { e.preventDefault(); enterFallback(); } });
  el.start.addEventListener('click', requestStart);
  el.again.addEventListener('click', requestStart);
  for (const b of document.querySelectorAll('[data-diff]')) b.addEventListener('click', () => { diffKey = b.dataset.diff; diff = DIFF[diffKey]; for (const o of document.querySelectorAll('[data-diff]')) o.classList.toggle('on', o === b); });
  if (el.sens) { el.sens.value = sens; el.sens.addEventListener('input', () => { sens = +el.sens.value; localStorage.setItem('r64sens', sens); }); }

  document.addEventListener('mousemove', (e) => {
    if (state !== 'play' || !(locked || fallback) || !me.alive) return;
    const s = 0.0021 * sens * Math.tan(camera.fov * PI / 360) / TAN0;
    me.yaw -= e.movementX * s; me.pitch = clamp(me.pitch - e.movementY * s, -1.5, 1.5);
    swayX = clamp(swayX + e.movementX * 0.00004, -0.02, 0.02); swayY = clamp(swayY + e.movementY * 0.00004, -0.02, 0.02);
  });
  canvas.addEventListener('mousedown', (e) => {
    if (state !== 'play') return;
    if (fallback && !locked) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* stay in fallback */ } }
    if (e.button === 0) { trigger = true; triggerEdge = true; } else if (e.button === 2) { trigger2 = true; scopeToggle(); }
    e.preventDefault();
  });
  addEventListener('mouseup', (e) => { if (e.button === 0) trigger = false; else if (e.button === 2) trigger2 = false; });
  addEventListener('contextmenu', (e) => e.preventDefault());
  let wheelT = 0;
  const ORDER = ['sniper', 'pistol', 'knife'];
  addEventListener('wheel', (e) => { if (state === 'play' && me.alive && performance.now() - wheelT > 300) { wheelT = performance.now(); switchTo(me, ORDER[(ORDER.indexOf(me.wpn) + (e.deltaY > 0 ? 1 : 2)) % 3]); } }, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.code === 'Tab') e.preventDefault();
    if (state === 'play' && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    if (e.repeat) return;
    keys[e.code] = true;
    if (state !== 'play') { if (e.code === 'Enter' && state !== 'play') requestStart(); return; }
    if (e.code === 'Digit1') switchTo(me, 'sniper');
    else if (e.code === 'Digit2') switchTo(me, 'pistol');
    else if (e.code === 'Digit3') switchTo(me, 'knife');
    else if (e.code === 'KeyQ') switchTo(me, me.last);
    else if (e.code === 'KeyR') startReload(me);
    else if (e.code === 'Space') jumpBuf = 0.12;
    else if (e.code === 'KeyF' || e.code === 'KeyV') scopeToggle();
    else if ((e.code === 'Escape' || e.code === 'KeyP') && fallback) pause();
  });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; trigger = trigger2 = false; });

  // ================================================================= set-up
  nav.buildNav(18.05, 6.9);
  for (const s of SPAWNS) { const p = nav.nearest(s[0], s[1]); if (Math.hypot(p[0] - s[0], p[1] - s[1]) < 1.2) spawns.push(p); }
  BOTS.forEach(([n, h], i) => makeBot(n, h, i));
  loadAgents().catch((e) => console.warn('character model unavailable — using simple bodies', e));
  me.x = 18.05; me.z = 6.9; me.yaw = PI / 2; me.alive = true; me.wpn = 'sniper';
  camera.position.set(me.x, EYE, me.z); camera.rotation.set(0, me.yaw, 0);

  function update(dt) {
    if (state === 'play') {
      now += dt;
      updatePlayer(dt);
      for (const a of actors) if (!a.isPlayer) updateBot(a, dt);
    } else if (state === 'over') { for (const a of actors) { a.vx = a.vz = 0; if (!a.alive) a.deadT += dt; } }
    for (const a of actors) if (a.body) (a.body.sk ? poseSoldier : poseBody)(a, state === 'play' || state === 'over' ? dt : 0);
    updateFx(dt);
    if (state !== 'menu') { updateCamera(dt); updateViewmodel(dt); updateHUD(dt); }
    else { vm.pistol.g.visible = false; vm.sniper.g.visible = false; }
  }
  function resize() { vmCam.aspect = innerWidth / innerHeight; vmCam.updateProjectionMatrix(); }
  function setLight(k) { vmHemi.intensity = 0.25 + 0.95 * k; vmSun.intensity = 0.2 + 1.6 * k; }
  return { update, resize, setLight, vmScene, vmCam, fx, me, actors, nav, get state() { return state; }, debug: { trace, los, hurt, kill, respawn, fire, spawns, startMatch, endMatch } };
}
