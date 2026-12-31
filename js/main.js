// Room 64 Deathmatch — renderer, light, time of day and the frame loop. Game rules live in game.js.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { scene, colliders, lamps, reflectors, tickers } from './core.js';
import { M } from './tex.js';
import { buildArchitecture, ROOMS } from './arch.js';
import { furnish } from './furn.js';
import { buildTerrace, buildWorld } from './outside.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { createGame } from './game.js';
import { look, loadGI, setGI, gi } from './look.js';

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

// ---------------------------------------------------------------- surface detail
const KIND = {
  plaster: ['wLiving', 'wDining', 'wKitchen', 'wEntry', 'wBed', 'wBath', 'wPlain', 'stucco', 'ceiling', 'ceilingLiv', 'deck', 'tracery', 'slate', 'hearth', 'herring', 'herringSide', 'char', 'ash', 'soil'],
  paint: ['trim', 'door', 'cabinet', 'enamel', 'porcelain', 'cream', 'celadon', 'pot', 'potDark', 'lino', 'kitEdge', 'black', 'frameBlack', 'plasticBlk', 'mat', 'tileBlue', 'tileGreen', 'tileKitLight', 'tileKitDark', 'borderBlue', 'borderGreen', 'hexBlue', 'hexGreen'],
  wood: ['cherry', 'cherryDk', 'mahog', 'walnut', 'walnutTop', 'trunk'],
  fabric: ['velvet', 'velvetDk', 'stripeDesk', 'stripeDine', 'stripeStool', 'drapeGold', 'drapeTaupe', 'linen', 'blanket', 'bedSkirt', 'towel', 'curtain', 'cushTan', 'cushCoral', 'cushMaroon', 'cushPink', 'cushBlue', 'awning', 'valance', 'shade', 'shadeWhite'],
  pile: ['fret', 'dineRug', 'carpet', 'floralRug'],
  metal: ['brass', 'gold', 'bronze', 'chrome', 'pewter', 'iron', 'frameSilver'],
  leather: ['leather', 'wicker'],
};
for (const k in KIND) for (const n of KIND[k]) look(M[n], k);
scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.isMeshStandardMaterial) look(m, m.transparent ? 'clear' : 'plain'); });

// ---------------------------------------------------------------- what bullets and sight-lines can hit
// Everything opaque is solid; glass, sheers, blinds and other see-through surfaces let shots pass.
let hasBVH = false;
try {
  const B = await import('three-mesh-bvh');
  THREE.BufferGeometry.prototype.computeBoundsTree = B.computeBoundsTree;
  THREE.BufferGeometry.prototype.disposeBoundsTree = B.disposeBoundsTree;
  THREE.Mesh.prototype.raycast = B.acceleratedRaycast;
  hasBVH = true;
} catch (e) { console.warn('BVH unavailable — using slower ray casts', e); }
const solids = [];
scene.updateMatrixWorld(true);
scene.traverse((o) => {
  if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
  const m = o.material;
  if (m.isShaderMaterial || m.isMeshBasicMaterial || m.alphaTest > 0 || (m.transparent && m.opacity < 0.6) || !o.geometry.attributes.position) return;
  if (hasBVH && !o.geometry.boundsTree) { try { o.geometry.computeBoundsTree(); } catch (e) { return; } }
  solids.push(o);
});

// Every point light is paid for by every pixel, so the 30-odd lamps in the suite share a small pool:
// the ones nearest the player are lit, and they fade as they swap. The count never changes, so shaders never recompile.
const POOL = 10;
for (const l of lamps) l.light.visible = false;
const pool = Array.from({ length: POOL }, () => { const L = new THREE.PointLight(0xffffff, 0, 6, 1.6); scene.add(L); return { L, lamp: null, k: 0 }; });
const lampPos = new Map(); scene.updateMatrixWorld(true);
for (const l of lamps) lampPos.set(l, l.light.getWorldPosition(new THREE.Vector3()));
const lampRoom = new Map(); for (const l of lamps) { const p = lampPos.get(l); lampRoom.set(l, roomAt(p.x, p.z)); }
function updateLamps(x, z, dt) {
  const here = roomAt(x, z);                              // lamps in the room you are standing in always win
  const want = lamps.filter((l) => l.light.intensity > 0).map((l) => { const p = lampPos.get(l); return [Math.hypot(p.x - x, p.z - z) - l.light.distance * 0.4 - (lampRoom.get(l) === here ? 20 : 0), l]; }).sort((a, b) => a[0] - b[0]).slice(0, POOL).map((e) => e[1]);
  const held = new Set(pool.map((s) => s.lamp));
  const queue = want.filter((l) => !held.has(l));
  for (const s of pool) {
    const keep = s.lamp && want.includes(s.lamp);
    s.k = Math.min(1, Math.max(0, s.k + (keep ? dt : -dt) * 5));
    if (!keep && s.k <= 0) { s.lamp = queue.shift() || null; if (s.lamp) { s.L.position.copy(lampPos.get(s.lamp)); s.L.color.copy(s.lamp.light.color); s.L.distance = s.lamp.light.distance; s.L.decay = s.lamp.light.decay; } }
    s.L.intensity = s.lamp ? s.lamp.light.intensity * s.k : 0;
  }
}

const BAKE = new URLSearchParams(location.search).has('bake');
if (!BAKE) loadGI('assets/light.bin').catch((e) => console.warn('baked light unavailable', e));

const game = createGame({ camera, canvas, solids, hasBVH });

// all materials, for scaling image-based light with the time of day
const envMats = new Set();
scene.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { if (m.userData.env === undefined) m.userData.env = m.envMapIntensity; envMats.add(m); } });

// ---------------------------------------------------------------- post: ground-truth ambient occlusion, then tone-map
let frameNo = 0;
let composer = null, gtao = null, aoOn = true, grade = null;
try {
  const rt = new THREE.WebGLRenderTarget(innerWidth * PXR, innerHeight * PXR, { samples: 2, type: THREE.HalfFloatType });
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
  // mirrors take turns: the hall floor on even frames, wall mirrors on odd ones
  reflectors.forEach((rf) => { const turn = rf.zones.includes('ENT') ? 0 : 1, orig = rf.mesh.onBeforeRender; let drawn = false; rf.mesh.onBeforeRender = function (r, sc, cam) { if (sc.overrideMaterial || (drawn && frameNo % 2 !== turn)) return; drawn = true; orig.call(this, r, sc, cam); }; });
  gtao.overrideVisibility = ((f) => () => { f(); game.fx.visible = false; })(gtao.overrideVisibility);
  gtao.restoreVisibility = ((f) => () => { game.fx.visible = true; f(); })(gtao.restoreVisibility);
  composer.addPass(gtao);
  const vmPass = new RenderPass(game.vmScene, game.vmCam);      // the weapon in your hands, drawn over the world
  vmPass.clear = false; vmPass.clearDepth = true;
  composer.addPass(vmPass);
  // bloom: bright parts only, blurred at a quarter of the resolution
  const bloomRT = [0, 1].map(() => new THREE.WebGLRenderTarget(320, 180, { type: THREE.HalfFloatType, depthBuffer: false }));
  const qv = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const pick = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() } }, vertexShader: qv, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
    void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++) { vec2 o = vec2(i < 2 ? -1.0 : 1.0, i == 0 || i == 2 ? -1.0 : 1.0); vec3 k = min(texture2D(t, vUv + o * px).rgb, vec3(12.0)); float l = max(k.r, max(k.g, k.b)); c += k * smoothstep(1.3, 3.2, l) / (1.0 + l * 0.12); } gl_FragColor = vec4(c * 0.25, 1.0); }` });
  const blur = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: qv, depthTest: false, depthWrite: false, fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227; c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316; c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.0703; gl_FragColor = vec4(c, 1.0); }` });
  const fsq = new FullScreenQuad(pick);
  class Bloom extends Pass {
    constructor() { super(); this.needsSwap = false; }
    setSize(w, h) { for (const r of bloomRT) r.setSize(Math.max(1, w >> 2), Math.max(1, h >> 2)); pick.uniforms.px.value.set(1 / w, 1 / h); }
    render(r, wb, rb) {
      const [a, b] = bloomRT, go = (m, src, dst) => { fsq.material = m; m.uniforms.t.value = src.texture; r.setRenderTarget(dst); fsq.render(r); };
      go(pick, rb, a); for (const k of [1, 2.4]) { blur.uniforms.d.value.set(k / a.width, 0); go(blur, a, b); blur.uniforms.d.value.set(0, k / a.height); go(blur, b, a); }
    }
  }
  composer.addPass(new Bloom());
  composer.addPass(new OutputPass());
  // final grade: a little less saturation, more contrast, soft vignette and film grain
  grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, tBloom: { value: null } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse, tBloom; uniform float uTime; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 e = 1.0 / vec2(textureSize(tDiffuse, 0));
        vec3 nb = (texture2D(tDiffuse, vUv + vec2(e.x, 0.0)).rgb + texture2D(tDiffuse, vUv - vec2(e.x, 0.0)).rgb + texture2D(tDiffuse, vUv + vec2(0.0, e.y)).rgb + texture2D(tDiffuse, vUv - vec2(0.0, e.y)).rgb) * 0.25;
        vec3 x = clamp(c.rgb + clamp((c.rgb - nb) * 0.45, -0.06, 0.06), 0.0, 1.0);
        vec3 gl = texture2D(tBloom, vUv).rgb * 0.16; gl = gl / (1.0 + gl); x = 1.0 - (1.0 - x) * (1.0 - gl);
        x = mix(vec3(dot(x, vec3(0.299, 0.587, 0.114))), x, 0.97);
        x = mix(x, x * x * (3.0 - 2.0 * x), 0.6);
        x *= vec3(1.015, 1.0, 0.97);
        vec2 q = vUv - 0.5; x *= 1.0 - dot(q, q) * 0.6;
        float n = fract(sin(dot(vUv * vec2(1280.0, 720.0) + fract(uTime) * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(x + (n - 0.5) * 0.02, c.a); }`,
  });
  grade.uniforms.tBloom.value = bloomRT[0].texture;
  composer.addPass(grade);
} catch (e) { console.warn('post-processing unavailable', e); composer = null; }

// ---------------------------------------------------------------- time of day
const C = (h) => new THREE.Color(h);
const TOD = [
  { name: 'Afternoon', sunDir: [-0.52, 0.74, -0.44], sun: [0xffeccb, 4.3], hemi: [0xdce8ff, 0xd2c4ac, 0.85], amb: 0.2, top: 0x1f68cc, hor: 0xc6dcf0, gnd: 0xb9b6ac, sunCol: 0xfff2d0, fog: [0xc4d6e6, 0.00075], exp: 1.02, env: 1.0, lamp: 0.75, shade: 0.8, sheer: 0.38, blinds: 0.14, awn: 0.5, stars: 0, city: 0, sky: 0xffffff, out: [0, 0] },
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
  game.setLight([1, 0.75, 0.3][i], d);
  gi.day.setScalar([1, 1, 1][i]); gi.lamp.set(1.0, 0.74, 0.45).multiplyScalar(lampsOn ? [0.9, 1.6, 2.6][i] : 0);
}
let lampsOn = true;
renderer.shadowMap.autoUpdate = false;
applyTOD(0);

// ---------------------------------------------------------------- keys that belong to the place rather than the match
const nearFire = () => Math.hypot(game.me.x - things.fire.pos[0], game.me.z - things.fire.pos[1]) < 2.6;
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyT') applyTOD((tod + 1) % TOD.length);
  if (e.code === 'KeyL') { lampsOn = !lampsOn; applyTOD(tod); }
  if (e.code === 'KeyO' && gtao) { aoOn = !aoOn; gtao.enabled = aoOn; }
  if (e.code === 'KeyE' && nearFire()) things.fire.toggle();
});
function roomAt(x, z) { for (const r of ROOMS) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return r; return null; }
const SEE = { LIV: ['LIVE', 'ENT'], DIN: ['LIVE'], KIT: ['ENT'], BR1: ['ENT'], ENT: ['ENT', 'LIVE'], VES: ['ENT', 'BR2'], BR2: ['BR2', 'ENT'], BA1: [], BA2: [], TER: ['LIVE'] };

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock();
let lastRoom = undefined, time = 0, govT = 0, govN = 0, quality = 0;
function tick() {
  if (BAKE && window.__bake && window.__bake.p < 1 && time > 0) { setTimeout(tick, 500); return; }      // leave the machine to the bake
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  game.update(dt);
  updateLamps(game.me.x, game.me.z, dt);

  const r = roomAt(game.me.x, game.me.z);
  if (r !== lastRoom) {
    lastRoom = r;
    const see = SEE[r ? r.id : 'TER'] || [];
    for (const rf of reflectors) rf.mesh.visible = rf.zones.some((z) => see.includes(z));
  }
  // adaptive quality: if the machine can't hold ~45 fps, drop resolution, then ambient occlusion, then mirrors
  // (only judged while the window has focus: browsers slow background pages down on purpose)
  if (document.hasFocus() && !document.hidden && game.state === 'play') { govT += dt; govN++; } else { govT = 0; govN = 0; }
  if (govT > 2.5) {
    const fps = govN / govT; govT = 0; govN = 0;
    if (fps < 42 && time > 6) {
      if (quality === 0) { quality = 1; renderer.setPixelRatio(1); if (composer) { composer.setPixelRatio(1); composer.setSize(innerWidth, innerHeight); } }
      else if (quality === 1 && gtao && aoOn) { quality = 2; aoOn = false; gtao.enabled = false; }
      else if (quality === 2) { quality = 3; for (const rf of reflectors) rf.zones = []; lastRoom = undefined; }
    }
  }
  if (grade) grade.uniforms.uTime.value = time;
  for (const f of tickers) f(time, dt);
  for (const c of world.cars) {
    const u = c.userData; u.u += u.sp * u.dir * dt; if (u.u > 800) u.u = -800; if (u.u < -800) u.u = 800;
    c.position.set(u.u * 0.9928 - u.lane * 0.1197, -29, 78 + u.u * 0.1197 + u.lane * 0.9928); c.rotation.y = -0.12;
  }
  frameNo++;
  if (composer) composer.render();
  else { renderer.autoClear = true; renderer.render(scene, camera); renderer.autoClear = false; renderer.clearDepth(); renderer.render(game.vmScene, game.vmCam); }
  requestAnimationFrame(tick);
}
tick();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (composer) composer.setSize(innerWidth, innerHeight);
  game.resize();
});
window.__chateau = { composer, gtao, scene, camera, renderer, THREE, applyTOD, things, colliders, M, step: () => { frameNo++; }, hemi, amb, sun, game, solids, hasBVH };
if (BAKE) { const { bakeLight } = await import('./bake.js'); window.__bake = { p: 0 }; bakeLight({ solids, lamps, sunDir: TOD[0].sunDir, M, onProgress: (p) => { window.__bake.p = p; } }).then((r) => { setGI(r.raw); window.__bake = { p: 1, ...r }; }, (e) => { window.__bake.err = String(e); }); }
