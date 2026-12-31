// Surface look shared by everything in the game: procedural material detail (grain, weave, pile, plaster, worn metal)
// and a baked volume of indirect light, so rooms fall off away from the windows instead of being lit evenly.
import * as THREE from 'three';

// ---------------------------------------------------------------- detail texture: R fine noise · G soft clouds · B weave · A long streaks
const detail = (() => {
  const n = 512, data = new Uint8Array(n * n * 4);
  const lattice = (cx, cy) => {
    const a = new Float32Array(cx * cy); for (let i = 0; i < a.length; i++) a[i] = Math.random();
    return (x, y) => {
      const fx = x / n * cx, fy = y / n * cy, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const v = (i, j) => a[((y0 + j) % cy) * cx + ((x0 + i) % cx)];
      return (v(0, 0) * (1 - sx) + v(1, 0) * sx) * (1 - sy) + (v(0, 1) * (1 - sx) + v(1, 1) * sx) * sy;
    };
  };
  const o4 = lattice(4, 4), o8 = lattice(8, 8), o16 = lattice(16, 16), o32 = lattice(32, 32), o64 = lattice(64, 64), o128 = lattice(128, 128);
  const s1 = lattice(4, 32), s2 = lattice(6, 96), s3 = lattice(10, 256);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    data[i] = (o128(x, y) * 0.45 + o64(x, y) * 0.3 + Math.random() * 0.25) * 255;
    data[i + 1] = (o4(x, y) * 0.42 + o8(x, y) * 0.3 + o16(x, y) * 0.18 + o32(x, y) * 0.1) * 255;
    const u = x / n * 32, v = y / n * 32, over = (Math.floor(u) + Math.floor(v)) % 2, a = over ? u % 1 : v % 1;
    data[i + 2] = (0.25 + 0.65 * Math.sin(Math.PI * a) + 0.1 * Math.random()) * 255;
    data[i + 3] = (s1(x, y) * 0.4 + s2(x, y) * 0.35 + s3(x, y) * 0.25) * 255;
  }
  const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();

// ---------------------------------------------------------------- baked indirect light
export const GRID = { min: [-10.2, 0.1, -2.3], size: [32.4, 2.6, 20.2], n: [108, 7, 67] };
const blank = new THREE.Data3DTexture(new Uint8Array([128, 128, 128, 0]), 1, 1, 1); blank.needsUpdate = true;
const U = {
  uDetail: { value: detail }, uGI: { value: blank }, uGIOn: { value: 0 },
  uGIMin: { value: new THREE.Vector3(...GRID.min) }, uGISize: { value: new THREE.Vector3(...GRID.size) },
  uGIDay: { value: new THREE.Vector3(1, 1, 1) }, uGILamp: { value: new THREE.Vector3(0, 0, 0) },
};
export const gi = { day: U.uGIDay.value, lamp: U.uGILamp.value, data: null };
export async function loadGI(url) {
  const r = await fetch(url); if (!r.ok) throw new Error('no baked light'); setGI(new Uint8Array(await r.arrayBuffer()));
}
export function setGI(raw) {                     // raw: sqrt(value / 4) as bytes, rgb = daylight, a = lamplight
  const [nx, ny, nz] = GRID.n; if (raw.length !== nx * ny * nz * 4) throw new Error('light volume has the wrong size');
  // the bake is a little noisy: average each cell with neighbours that see similar light (so nothing leaks through walls)
  const src = Uint8Array.from(raw), W = [1, nx, nx * ny]; raw = Uint8Array.from(raw);
  for (let pass = 0; pass < 3; pass++) { src.set(raw); for (let z = 1; z < nz - 1; z++) for (let y = 0; y < ny; y++) for (let x = 1; x < nx - 1; x++) { const i = (z * ny + y) * nx + x, a = src[i * 4 + 1]; let w = 2; const c = [0, 1, 2, 3].map((k) => src[i * 4 + k] * 2); for (let d = 0; d < 6; d++) { if (d === 2 && y === ny - 1 || d === 3 && y === 0) continue; const j = i + (d & 1 ? -1 : 1) * W[d >> 1], b = src[j * 4 + 1], q = Math.max(0, 1 - Math.abs(b - a) / (0.3 * Math.max(a, b) + 4)); w += q; for (let k = 0; k < 4; k++) c[k] += src[j * 4 + k] * q; } for (let k = 0; k < 4; k++) raw[i * 4 + k] = c[k] / w; } }
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 4) {
    const c = [0, 1, 2].map((k) => { const v = raw[i + k] / 255; return v * v * 4; }), l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2] + 1e-4;
    const m = Math.min(1.12, 0.14 + 1.3 * Math.pow(l / 0.42, 0.72));           // compress the huge real-world range into something playable
    for (let k = 0; k < 3; k++) out[i + k] = Math.min(255, Math.sqrt(Math.min(4, m * (0.45 + 0.55 * c[k] / l)) / 4) * 255);
    out[i + 3] = raw[i + 3];
  }
  const t = new THREE.Data3DTexture(out, nx, ny, nz); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  U.uGI.value = t; U.uGIOn.value = 1; gi.data = out;
}
// the same light, read on the CPU (for the gun in your hands): [r, g, b, lamp]
export function giAt(x, y, z) {
  const d = gi.data; if (!d) return [1, 1, 1, 0];
  const p = [x, y, z].map((v, k) => (v - GRID.min[k]) / GRID.size[k]); if (p.some((v) => v < 0 || v > 1)) return [1.1, 1.1, 1.1, 0];
  const c = p.map((v, k) => Math.min(GRID.n[k] - 1, Math.floor(v * GRID.n[k]))), i = ((c[2] * GRID.n[1] + c[1]) * GRID.n[0] + c[0]) * 4;
  return [0, 1, 2, 3].map((k) => { const v = d[i + k] / 255; return v * v * 4; });
}

// ---------------------------------------------------------------- shader patch
// kind: plaster | paint | wood | fabric | pile | metal | leather | plain | skin | cloth | gunmetal | gunpaint | gunpoly | clear = untouched (skin, cloth and guns are in object space, so they move with the thing)
const HEIGHT = {            // [height function of p (metres), amplitude in metres]
  plaster: ['texture2D(uDetail, p * 1.7).r * 0.7 + texture2D(uDetail, p * 0.5).g * 1.2', 0.0016],
  paint: ['texture2D(uDetail, p * 2.6).r * 0.6 + texture2D(uDetail, vec2(p.x * 0.7, p.y * 0.7)).a', 0.0005],
  wood: ['texture2D(uDetail, WOODUV(p)).a', 0.0007],
  fabric: ['texture2D(uDetail, p * 9.0).b + texture2D(uDetail, p * 1.4).g * 2.0', 0.0011],
  pile: ['texture2D(uDetail, p * 5.0).r + texture2D(uDetail, p * 1.1).g * 1.4', 0.0042],
  metal: ['texture2D(uDetail, p * 3.0).a * 0.6 + texture2D(uDetail, p * 1.3).g', 0.0003],
  leather: ['texture2D(uDetail, p * 7.0).r + texture2D(uDetail, p * 2.0).g', 0.0012],
  gunmetal: ['texture2D(uDetail, p * 9.0).r * 0.7 + texture2D(uDetail, p * vec2(3.0, 9.0)).a', 0.00012],
  gunpaint: ['texture2D(uDetail, p * 11.0).r + texture2D(uDetail, p * 4.0).g * 0.8', 0.00035],
  gunpoly: ['texture2D(uDetail, p * 13.0).r', 0.0004],
  cloth: ['texture2D(uDetail, p * 16.0).b + texture2D(uDetail, p * 1.6).g * 5.0', 0.0009],
};
const COLOUR = {
  plaster: 'diffuseColor.rgb *= 0.965 + 0.07 * cl + (fine - 0.5) * 0.06;',
  paint: 'diffuseColor.rgb *= 0.95 + 0.1 * cl;',
  wood: 'float wg = texture2D(uDetail, WOODUV(dP)).a, wr = texture2D(uDetail, WOODUV(dP) * vec2(0.6, 0.23) + 0.31).a; diffuseColor.rgb *= 0.42 + 1.02 * smoothstep(0.24, 0.78, wg * 0.55 + wr * 0.45); diffuseColor.rgb *= 0.86 + 0.28 * cl;',
  fabric: 'diffuseColor.rgb *= (0.84 + 0.24 * texture2D(uDetail, dP * 9.0).b) * (0.93 + 0.14 * cl);',
  pile: 'diffuseColor.rgb *= (0.74 + 0.5 * texture2D(uDetail, dP * 5.0).r) * (0.86 + 0.28 * cl);',
  metal: 'diffuseColor.rgb *= 0.86 + 0.24 * cl;',
  leather: 'diffuseColor.rgb *= 0.8 + 0.4 * cl;',
  plain: 'diffuseColor.rgb *= 1.0 + (fine - 0.5) * 0.1 + (cl - 0.5) * 0.2;',
  skin: 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))), diffuseColor.rgb, 0.66) * vec3(1.06, 1.0, 0.96) * (0.92 + 0.16 * fine);',
  cloth: 'diffuseColor.rgb *= (0.78 + 0.36 * texture2D(uDetail, dP * 16.0).b) * (0.84 + 0.32 * cl);',
  gunpoly: 'diffuseColor.rgb *= 0.8 + 0.4 * cl; diffuseColor.rgb += vec3(0.03) * edgeK;',
  gunmetal: `float scr = smoothstep(0.7, 0.86, texture2D(uDetail, dP * vec2(5.0, 1.6) + 0.13).a) * smoothstep(0.45, 0.7, texture2D(uDetail, dP * 3.1).g);
    wearK = clamp(edgeK * (0.35 + 1.3 * smoothstep(0.35, 0.65, texture2D(uDetail, dP * 7.0).g)) + scr * 0.35, 0.0, 1.0);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.75 + 0.5 * cl), vec3(0.30, 0.30, 0.31), wearK * 0.75);`,
  gunpaint: `float chip = smoothstep(0.60, 0.70, texture2D(uDetail, dP * 6.0 + 0.4).g) * 0.35;
    wearK = clamp(edgeK * smoothstep(0.38, 0.62, texture2D(uDetail, dP * 8.0).g) * 1.2 + chip * edgeK, 0.0, 1.0);
    diffuseColor.rgb *= 0.72 + 0.4 * cl + 0.22 * (fine - 0.5);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.235, 0.24, 0.17), wearK * 0.8);
    diffuseColor.rgb *= 1.0 - 0.35 * smoothstep(0.62, 0.8, texture2D(uDetail, dP * 2.2 + 0.7).g);`,
};
const ROUGH = {
  plaster: '', paint: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.35, 0.05, 1.0);', wood: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.45 + 0.05, 0.05, 1.0);',
  fabric: '', cloth: '', gunpoly: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.25, 0.2, 1.0);', pile: '', metal: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.45) * 0.5, 0.04, 1.0);', leather: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.4, 0.1, 1.0);', plain: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.3, 0.05, 1.0);', skin: '',
  gunmetal: 'roughnessFactor = clamp(mix(roughnessFactor + (cl - 0.5) * 0.4, 0.28, wearK), 0.12, 1.0);', gunpaint: 'roughnessFactor = clamp(roughnessFactor + (cl - 0.5) * 0.3 - wearK * 0.15, 0.2, 1.0);',
};
export function look(m, kind = 'plain', { gi: useGI = true } = {}) {
  if (!m || !m.isMeshStandardMaterial || m.userData.look) return m;
  m.userData.look = kind;
  const prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') ? prev.toString() : '', gun = kind.startsWith('gun'), obj = gun || kind === 'cloth' || kind === 'skin';
  m.customProgramCacheKey = () => 'look:' + kind + useGI + own;
  m.onBeforeCompile = (sh, r) => {
    if (own) prev.call(m, sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLP; varying vec3 vLN; varying vec3 vLO; varying vec3 vLM;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        { vec3 q = objectNormal;
        #ifdef USE_INSTANCING
          q = mat3(instanceMatrix) * q;
        #endif
        vLN = mat3(modelMatrix) * q; vLM = normal; }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 q = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          q = instanceMatrix * q;
        #endif
        vLP = (modelMatrix * q).xyz; vLO = position; }`);
    const H = HEIGHT[kind];
    let fs = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLP; varying vec3 vLN; varying vec3 vLO; varying vec3 vLM;
      uniform sampler2D uDetail; uniform highp sampler3D uGI; uniform float uGIOn; uniform vec3 uGIMin, uGISize, uGIDay, uGILamp;
      vec2 dP; float cl = 0.5; float fine = 0.5; float wearK = 0.0;
      #define WOODUV(p) (vec2((p).y * 0.55, (p).x * 1.5))
      ${H ? `float dH(vec2 p) { return ${H[0]}; }` : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 sN = ${obj ? 'vLM' : 'vLN'}, sP = ${obj ? 'vLO' : 'vLP'}, an = abs(sN);
          dP = an.x > an.y && an.x > an.z ? sP.zy : (an.y > an.z ? sP.zx : sP.xy);
          fine = texture2D(uDetail, dP * ${gun ? '14.0' : '2.3'}).r; cl = clamp((texture2D(uDetail, dP * ${gun ? '2.7' : '0.23'} + 0.37).g - 0.5) * 1.7 + 0.5, 0.0, 1.0);
          ${gun ? 'float edgeK = smoothstep(110.0, 330.0, length(fwidth(sN)) / (length(fwidth(sP)) + 1e-5));' : ''}
          ${COLOUR[kind] || ''} }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (ROUGH[kind] || ''));
    if (H) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float h0 = dH(dP); vec2 dh = vec2(dH(dP + dFdx(dP)) - h0, dH(dP + dFdy(dP)) - h0) * ${H[1].toFixed(6)};
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float dt = dot(sx, r1) * faceDirection;
          vec3 bent = normalize(abs(dt) * normal - sign(dt) * (dh.x * r1 + dh.y * r2)); if (abs(dt) > 1e-12) normal = bent; }`);
    if (useGI) fs = fs.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( RE_IndirectDiffuse )
        if (uGIOn > 0.5) {
          vec3 gp = (vLP + normalize(vLN) * 0.3 - uGIMin) / uGISize, ed = smoothstep(vec3(0.5), vec3(0.47), abs(vec3(gp.x, clamp(gp.y, 0.05, 0.95), gp.z) - 0.5));
          float inside = ed.x * ed.z * step(gp.y, 1.25) * step(-0.25, gp.y);
          vec4 g = texture(uGI, clamp(gp, 0.0, 1.0)); g = g * g * 4.0;
          vec3 k = mix(vec3(1.0), g.rgb, inside);${kind === 'skin' || kind === 'cloth' ? ' k = max(k * 1.15, vec3(0.8)); irradiance *= 1.35;' : ''}
          irradiance = irradiance * k * uGIDay + uGILamp * g.a * inside;
          iblIrradiance *= k * uGIDay;
          radiance *= mix(vec3(1.0), k, 0.75);
        }
        #endif`);
    sh.fragmentShader = fs;
  };
  m.needsUpdate = true;
  return m;
}
