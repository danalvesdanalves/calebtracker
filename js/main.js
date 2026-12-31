// Room 64 — first-person walkthrough. Renderer, light, time of day, movement.
import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { scene, colliders, lamps, reflectors, tickers } from './core.js';
import { M } from './tex.js';
import { buildArchitecture, ROOMS } from './arch.js';
import { furnish } from './furn.js';
import { buildTerrace, buildWorld } from './outside.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const PXR = Math.min(devicePixelRatio, 1.5);
renderer.setPixelRatio(PXR);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.06, 6000);
camera.rotation.order = 'YXZ';

// image-based fill light so metals, glass and gloss floors have something to reflect
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
scene.fog = new THREE.FogExp2(0xd5dde4, 0.0007);

const hemi = new THREE.HemisphereLight(0xcfe0ff, 0xb8a888, 0.75);
const amb = new THREE.AmbientLight(0xffffff, 0.3);
scene.add(hemi, amb);
const sun = new THREE.DirectionalLight(0xfff1d6, 3.2);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 140 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.035;
sun.target.position.set(6, 0, 7.5);
scene.add(sun, sun.target);

// ---------------------------------------------------------------- build
buildArchitecture();
const things = furnish();
buildTerrace();
const world = buildWorld();

// ---------------------------------------------------------------- merge static meshes (thousands of small parts → one draw per material)
(function mergeStatic() {
  try {
    scene.updateMatrixWorld(true);
    const buckets = new Map();
    const skip = (o) => { for (let p = o; p; p = p.parent) if (p.userData.noMerge) return true; return false; };
    scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || skip(o)) return;
      const a = o.geometry.attributes;
      if (!a.position || !a.normal || !a.uv) return;
      const key = o.material.uuid + '|' + (o.castShadow ? 1 : 0) + (o.receiveShadow ? 1 : 0) + '|' + o.renderOrder;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(o);
    });
    for (const list of buckets.values()) {
      if (list.length < 2) continue;
      const geos = list.map((m) => {
        const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
        g.morphAttributes = {};
        g.applyMatrix4(m.matrixWorld);
        if (m.matrixWorld.determinant() < 0) {
          for (const k of ['position', 'normal', 'uv']) {
            const at = g.attributes[k], n = at.itemSize, arr = at.array;
            for (let i = 0; i < at.count; i += 3) for (let c = 0; c < n; c++) { const t = arr[(i + 1) * n + c]; arr[(i + 1) * n + c] = arr[(i + 2) * n + c]; arr[(i + 2) * n + c] = t; }
          }
        }
        return g;
      });
      const merged = mergeGeometries(geos, false);
      if (!merged) continue;
      const mm = new THREE.Mesh(merged, list[0].material);
      mm.castShadow = list[0].castShadow; mm.receiveShadow = list[0].receiveShadow; mm.renderOrder = list[0].renderOrder;
      mm.userData.noMerge = true;
      scene.add(mm);
      for (const m of list) { m.parent.remove(m); m.geometry.dispose(); }
      for (const g of geos) g.dispose();
    }
  } catch (e) { console.warn('merge skipped', e); }
})();

// all materials, for scaling image-based light with the time of day
const envMats = new Set();
scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { if (m.userData.env === undefined) m.userData.env = m.envMapIntensity; envMats.add(m); } });

// ---------------------------------------------------------------- post: ground-truth ambient occlusion, then tone-map
let composer = null, gtao = null, aoOn = true;
try {
  const rt = new THREE.WebGLRenderTarget(innerWidth * PXR, innerHeight * PXR, { samples: 4, type: THREE.HalfFloatType });
  composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(PXR); composer.setSize(innerWidth, innerHeight);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.updateGtaoMaterial({ radius: 0.42, distanceExponent: 1.4, thickness: 1.3, scale: 1.2, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.95;
  // see-through surfaces must not occlude: hide them while the AO depth/normal buffer is drawn
  const aoHide = [];
  scene.traverse((o) => { if ((o.isMesh || o.isPoints) && o.material && !Array.isArray(o.material) && ((o.material.transparent && o.material.depthWrite === false) || o.material.alphaTest > 0 || o.material.isShaderMaterial || o.material.isMeshBasicMaterial)) aoHide.push(o); });
  const ov = gtao.overrideVisibility.bind(gtao), rv = gtao.restoreVisibility.bind(gtao);
  gtao.overrideVisibility = () => { ov(); for (const o of aoHide) { o.userData._v = o.visible; o.visible = false; } };
  gtao.restoreVisibility = () => { for (const o of aoHide) o.visible = o.userData._v; rv(); };
  for (const rf of reflectors) { const orig = rf.mesh.onBeforeRender; rf.mesh.onBeforeRender = function (r, sc, cam) { if (sc.overrideMaterial) return; orig.call(this, r, sc, cam); }; }
  composer.addPass(gtao);
  composer.addPass(new OutputPass());
} catch (e) { console.warn('post-processing unavailable', e); composer = null; }

// ---------------------------------------------------------------- time of day
const C = (h) => new THREE.Color(h);
const TOD = [
  { name: 'Afternoon', sunDir: [-0.52, 0.74, -0.44], sun: [0xfff1d6, 3.3], hemi: [0xe6edff, 0xd6cbb8, 0.8], amb: 0.2, top: 0x2f7fe0, hor: 0xd9e6f0, gnd: 0xb9b6ac, sunCol: 0xfff2d0, fog: [0xd5dde4, 0.0007], exp: 1.08, env: 1.0, lamp: 0.75, shade: 0.8, sheer: 0.38, blinds: 0.14, awn: 0.5, stars: 0, city: 0, sky: 0xffffff, out: [0, 0] },
  { name: 'Golden Hour', sunDir: [-0.93, 0.17, 0.32], sun: [0xff9d4a, 3.4], hemi: [0xc4cdf0, 0xd0a878, 0.5], amb: 0.2, top: 0x4a66b0, hor: 0xffc38a, gnd: 0x8a7868, sunCol: 0xffb060, fog: [0xe9b88e, 0.0009], exp: 1.05, env: 0.55, lamp: 1.0, shade: 1.0, sheer: 0.3, blinds: 0.1, awn: 0.3, stars: 0, city: 0.35, sky: 0xffc9a4, out: [0.5, 0.6] },
  { name: 'Night', sunDir: [0.3, 0.8, 0.5], sun: [0x8ea6d8, 0.22], hemi: [0x32405e, 0x1c1612, 0.16], amb: 0.03, top: 0x04060e, hor: 0x1b2440, gnd: 0x0c0d12, sunCol: 0x000000, fog: [0x0b0e18, 0.0009], exp: 1.12, env: 0.1, lamp: 1.3, shade: 1.25, sheer: 0.02, blinds: 0.0, awn: 0, stars: 1, city: 1, sky: 0x2a3550, out: [1, 1] },
];
let tod = 0;
function applyTOD(i) {
  tod = i; const t = TOD[i];
  const d = new THREE.Vector3(...t.sunDir).normalize();
  sun.position.copy(sun.target.position).addScaledVector(d, 70);
  sun.color.set(t.sun[0]); sun.intensity = t.sun[1];
  hemi.color.set(t.hemi[0]); hemi.groundColor.set(t.hemi[1]); hemi.intensity = t.hemi[2]; amb.intensity = t.amb;
  const u = world.skyMat.uniforms;
  u.top.value = C(t.top); u.horizon.value = C(t.hor); u.ground.value = C(t.gnd); u.sunCol.value = C(t.sunCol); u.sunDir.value.copy(d); u.stars.value = t.stars;
  scene.fog.color.set(t.fog[0]); scene.fog.density = t.fog[1];
  renderer.toneMappingExposure = t.exp;
  for (const m of envMats) m.envMapIntensity = m.userData.env * t.env;
  for (const l of lamps) {
    if (l.kind === 'string') l.light.intensity = 2.4 * t.out[0];
    else if (l.kind === 'lantern') l.light.intensity = 1.3 * t.out[1];
    else l.light.intensity = lampsOn ? l.base * t.lamp : 0;
  }
  M.shade.emissiveIntensity = lampsOn ? 0.85 * t.shade : 0.02; M.shadeWhite.emissiveIntensity = lampsOn ? 0.7 * t.shade : 0.02;
  M.opal.emissiveIntensity = lampsOn ? 1.0 * t.shade : 0.03; M.bulb.emissiveIntensity = lampsOn ? 3.5 : 0.1;
  M.sheer.emissiveIntensity = t.sheer; M.sheer.emissive.set(i === 1 ? 0xffc890 : 0xfff4dc);
  M.blinds.emissiveIntensity = t.blinds;
  M.awning.emissiveIntensity = t.awn; M.valance.emissiveIntensity = t.awn;
  world.cityLights.visible = t.city > 0; world.cityLights.material.opacity = t.city;
  world.skylineMat.color.set(t.sky);
  for (const b of world.billboards) b.emissiveIntensity = 0.15 + t.city * 1.6;
  for (const c of world.cars) c.material.emissiveIntensity = t.city * 2.2;
  renderer.shadowMap.needsUpdate = true;
  document.getElementById('tod').textContent = t.name;
}
let lampsOn = true;
renderer.shadowMap.autoUpdate = false;
applyTOD(0);

// ---------------------------------------------------------------- player
const controls = new PointerLockControls(camera, document.body);
const player = { x: 18.05, z: 6.9, eye: 1.64 };
camera.position.set(player.x, player.eye, player.z);
camera.rotation.set(0, Math.PI / 2, 0);            // looking down the hall toward the living room

const overlay = document.getElementById('overlay'), hint = document.getElementById('hint'), roomTag = document.getElementById('room-tag');
// Pointer lock where the browser allows it; otherwise fall back to click-and-drag look.
let dragMode = false, dragging = false, locked = false;
function enterDragMode() { if (locked || dragMode) return; dragMode = true; overlay.classList.add('hide'); document.body.classList.add('drag'); }
document.getElementById('start').addEventListener('click', () => {
  try { controls.lock(); } catch (e) { enterDragMode(); }
  setTimeout(() => { if (!locked) enterDragMode(); }, 350);
});
document.addEventListener('pointerlockerror', enterDragMode);
addEventListener('unhandledrejection', (e) => { if (e.reason && /pointer lock/i.test(String(e.reason.message || e.reason))) { e.preventDefault(); enterDragMode(); } });
controls.addEventListener('lock', () => { locked = true; dragMode = false; document.body.classList.remove('drag'); overlay.classList.add('hide'); });
controls.addEventListener('unlock', () => { locked = false; overlay.classList.remove('hide'); });
canvas.addEventListener('mousedown', () => { if (dragMode) dragging = true; });
addEventListener('mouseup', () => { dragging = false; });
addEventListener('mousemove', (e) => {
  if (!dragMode || !dragging) return;
  camera.rotation.y -= e.movementX * 0.0032;
  camera.rotation.x = Math.max(-1.45, Math.min(1.45, camera.rotation.x - e.movementY * 0.0032));
});

const keys = Object.create(null);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys[e.code] = true;
  if (e.code === 'KeyT') applyTOD((tod + 1) % TOD.length);
  if (e.code === 'KeyL') { lampsOn = !lampsOn; applyTOD(tod); }
  if (e.code === 'KeyO' && gtao) { aoOn = !aoOn; gtao.enabled = aoOn; }
  if (e.code === 'Escape' && dragMode) { dragMode = false; document.body.classList.remove('drag'); overlay.classList.remove('hide'); }
  if (e.code === 'KeyE' && nearFire()) { things.fire.toggle(); }
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const nearFire = () => Math.hypot(player.x - things.fire.pos[0], player.z - things.fire.pos[1]) < 2.6;

const PR = 0.27;
function resolve(p) {
  for (let it = 0; it < 3; it++) for (const c of colliders) {
    const dx = c.x2 - c.x1, dz = c.z2 - c.z1, l2 = dx * dx + dz * dz;
    let t = l2 ? ((p.x - c.x1) * dx + (p.z - c.z1) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    let ex = p.x - (c.x1 + dx * t), ez = p.z - (c.z1 + dz * t);
    const d = Math.hypot(ex, ez), R = c.r + PR;
    if (d < R) { if (d < 1e-6) { ex = 1; ez = 0; } const k = (R - d) / (d || 1); p.x += ex * k; p.z += ez * k; }
  }
}
function roomAt(x, z) { for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r; return null; }
const SEE = { LIV: ['LIVE', 'ENT'], DIN: ['LIVE'], KIT: ['ENT'], BR1: ['ENT'], ENT: ['ENT', 'LIVE'], VES: ['ENT', 'BR2'], BR2: ['BR2', 'ENT'], BA1: [], BA2: [], TER: ['LIVE'] };

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
const fwd = new THREE.Vector3(), rgt = new THREE.Vector3(), vel = new THREE.Vector3();
let bob = 0, lastRoom = undefined, time = 0, govT = 0, govN = 0, quality = 0;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  const run = keys.ShiftLeft || keys.ShiftRight, speed = run ? 4.4 : 2.1;
  camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); rgt.set(-fwd.z, 0, fwd.x);
  vel.set(0, 0, 0);
  if (keys.KeyQ) camera.rotation.y += dt * 1.8;
  if (keys.KeyR) camera.rotation.y -= dt * 1.8;
  if (keys.KeyW || keys.ArrowUp) vel.add(fwd);
  if (keys.KeyS || keys.ArrowDown) vel.sub(fwd);
  if (keys.KeyD || keys.ArrowRight) vel.add(rgt);
  if (keys.KeyA || keys.ArrowLeft) vel.sub(rgt);
  const moving = vel.lengthSq() > 0;
  if (moving) {
    vel.normalize().multiplyScalar(speed * dt);
    const steps = Math.ceil(vel.length() / 0.1);
    for (let i = 0; i < steps; i++) { player.x += vel.x / steps; player.z += vel.z / steps; resolve(player); }
    bob += dt * (run ? 13 : 8.5);
  }
  const by = moving ? Math.sin(bob) * (run ? 0.035 : 0.022) : 0;
  camera.position.set(player.x, player.eye + by, player.z);

  const r = roomAt(player.x, player.z);
  if (r !== lastRoom) {
    lastRoom = r; roomTag.textContent = r ? r.name : '';
    const see = SEE[r ? r.id : 'TER'] || [];
    for (const rf of reflectors) rf.mesh.visible = rf.zones.some((z) => see.includes(z));
  }
  hint.textContent = nearFire() ? 'E — light / douse the fire' : '';

  // adaptive quality: if the machine can't hold ~40 fps, drop resolution, then ambient occlusion
  govT += dt; govN++;
  if (govT > 2.5) {
    const fps = govN / govT; govT = 0; govN = 0;
    if (fps < 38 && time > 4) {
      if (quality === 0) { quality = 1; renderer.setPixelRatio(1); if (composer) { composer.setPixelRatio(1); composer.setSize(innerWidth, innerHeight); } }
      else if (quality === 1 && gtao && aoOn) { quality = 2; aoOn = false; gtao.enabled = false; }
      else if (quality === 2) { quality = 3; for (const rf of reflectors) rf.zones = []; lastRoom = undefined; }
    }
  }
  for (const f of tickers) f(time, dt);
  for (const c of world.cars) {
    const u = c.userData; u.u += u.sp * u.dir * dt; if (u.u > 800) u.u = -800; if (u.u < -800) u.u = 800;
    c.position.set(u.u * 0.9928 - u.lane * 0.1197, -29, 78 + u.u * 0.1197 + u.lane * 0.9928); c.rotation.y = -0.12;
  }
  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(tick);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
});
window.__chateau = { composer, gtao, scene, camera, player, renderer, controls, THREE, applyTOD, things, colliders, M, hemi, amb, sun };
