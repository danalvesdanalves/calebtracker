// Offline light bake (development only — open the page with ?bake). Traces daylight and lamplight around the suite and
// returns the light volume that is shipped as assets/light.bin.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { GRID } from './look.js';
const chan = new MessageChannel(), waiting = []; chan.port1.onmessage = () => waiting.shift()();
const breathe = () => new Promise((r) => { waiting.push(r); chan.port2.postMessage(0); });      // timers are throttled in background tabs, messages are not

export async function bakeLight({ solids, lamps, sunDir, M, rays = 160, bounces = 3, onProgress = () => {} }) {
  const [nx, ny, nz] = GRID.n, N = nx * ny * nz, cell = GRID.size.map((s, i) => s / GRID.n[i]);
  // one big triangle soup, with the average colour of every material
  const avg = (m) => {
    const c = m.color.clone(), img = m.map && m.map.image;
    if (img && img.width) { const cv = document.createElement('canvas'); cv.width = cv.height = 8; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, 8, 8); const p = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < 256; i += 4) { r += p[i]; gg += p[i + 1]; b += p[i + 2]; } const t = new THREE.Color(r / 16320, gg / 16320, b / 16320).convertSRGBToLinear(); c.multiply(t); }
    return c;
  };
  const pos = [], mid = [], cols = [];
  for (const o of solids) {
    const k = cols.length, a = avg(o.material); cols.push([a.r * 0.9, a.g * 0.9, a.b * 0.9, o.material === M.awning ? 1 : 0]);
    const p = o.geometry.attributes.position, ix = o.geometry.index, v = new THREE.Vector3(), n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z); mid.push(k); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const bvh = new MeshBVH(geo), ray = new THREE.Ray(), ray2 = new THREE.Ray(), S = new THREE.Vector3(...sunDir).normalize();
  const G = new Float32Array(N * 4), bad = new Uint8Array(N);
  const H = N * rays, hIdx = new Int32Array(H).fill(-1), hMat = new Uint16Array(H), hSun = new Float32Array(H), hLamp = new Float32Array(H), sky = new Float32Array(N * 3);
  const idx = (x, y, z) => { const i = Math.floor((x - GRID.min[0]) / cell[0]), j = Math.min(ny - 1, Math.max(0, Math.floor((y - GRID.min[1]) / cell[1]))), k = Math.floor((z - GRID.min[2]) / cell[2]); return i < 0 || k < 0 || i >= nx || k >= nz ? -2 : (k * ny + j) * nx + i; };
  const L = lamps.map((l) => { const p = l.light.getWorldPosition(new THREE.Vector3()); return { p, r: l.light.distance, i: l.base }; });
  const n = new THREE.Vector3(), q = new THREE.Vector3();
  let t = performance.now();
  for (let c = 0; c < N; c++) {
    const i = c % nx, j = Math.floor(c / nx) % ny, k = Math.floor(c / nx / ny); let back = 0;
    const ox = GRID.min[0] + (i + 0.5) * cell[0], oy = GRID.min[1] + (j + 0.5) * cell[1], oz = GRID.min[2] + (k + 0.5) * cell[2], rot = Math.random() * 6.283;
    for (let r = 0; r < rays; r++) {
      const y = 1 - 2 * (r + 0.5) / rays, s = Math.sqrt(1 - y * y), a = r * 2.39996 + rot, h = c * rays + r;
      ray.origin.set(ox, oy, oz); ray.direction.set(Math.cos(a) * s, y, Math.sin(a) * s);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!hit || hit.distance > 60) { const up = Math.max(0, y); if (y > 0) { sky[c * 3] += 0.92 - 0.35 * up; sky[c * 3 + 1] += 0.97 - 0.22 * up; sky[c * 3 + 2] += 1.05; } else { sky[c * 3] += 0.34; sky[c * 3 + 1] += 0.33; sky[c * 3 + 2] += 0.28; } continue; }
      n.copy(hit.face.normal); if (n.dot(ray.direction) > 0) { back++; n.negate(); }
      hMat[h] = mid[hit.face.a]; q.copy(hit.point).addScaledVector(n, 0.02);
      hIdx[h] = idx(q.x + n.x * 0.2, q.y + n.y * 0.2, q.z + n.z * 0.2);
      const nl = n.dot(S); if (nl > 0) { ray2.origin.copy(q); ray2.direction.copy(S); if (!bvh.raycastFirst(ray2, THREE.DoubleSide)) hSun[h] = nl * 4; }
      const near = L.filter((l) => l.p.distanceTo(q) < l.r); if (near.length) { const l = near[(Math.random() * near.length) | 0]; ray2.origin.copy(q); ray2.direction.copy(l.p).sub(q); const d = ray2.direction.length(); ray2.direction.multiplyScalar(1 / d); const cs = n.dot(ray2.direction); if (cs > 0) { const b = bvh.raycastFirst(ray2, THREE.DoubleSide); if (!b || b.distance > d - 0.2) hLamp[h] = near.length * l.i * cs / Math.max(0.25, d * d); } }
    }
    bad[c] = back > rays * 0.35 ? 1 : 0;
    if (performance.now() - t > 250) { onProgress(c / N); await breathe(); t = performance.now(); }
  }
  const nb = [1, -1, nx, -nx, nx * ny, -nx * ny];
  const heal = () => {                              // cells inside walls and furniture borrow the light next to them
    const b = Uint8Array.from(bad);
    for (let pass = 0; pass < 6; pass++) { const fix = []; for (let c = 0; c < N; c++) if (b[c]) { let w = 0; const s = [0, 0, 0, 0]; for (const d of nb) { const e = c + d; if (e >= 0 && e < N && !b[e]) { w++; for (let k = 0; k < 4; k++) s[k] += G[e * 4 + k]; } } if (w) fix.push([c, s.map((v) => v / w)]); } for (const [c, s] of fix) { b[c] = 0; for (let k = 0; k < 4; k++) G[c * 4 + k] = s[k]; } }
  };
  for (let b = 0; b <= bounces; b++) {
    const next = new Float32Array(N * 4);
    for (let c = 0; c < N; c++) {
      let R = sky[c * 3], Gg = sky[c * 3 + 1], B = sky[c * 3 + 2], A = 0;
      for (let r = 0, h = c * rays; r < rays; r++, h++) {
        const e = hIdx[h]; if (e === -1) continue;
        const m = cols[hMat[h]], g = e >= 0 ? e * 4 : -1, gr = g >= 0 ? G[g] : 0.5, gg = g >= 0 ? G[g + 1] : 0.5, gb = g >= 0 ? G[g + 2] : 0.5, ga = g >= 0 ? G[g + 3] : 0;
        R += m[0] * (gr + hSun[h]) + m[3] * 0.62; Gg += m[1] * (gg + hSun[h]) + m[3] * 0.5; B += m[2] * (gb + hSun[h]) + m[3] * 0.33;
        A += (m[0] + m[1] + m[2]) / 3 * (ga + hLamp[h] * 0.32);
      }
      next[c * 4] = R / rays; next[c * 4 + 1] = Gg / rays; next[c * 4 + 2] = B / rays; next[c * 4 + 3] = A / rays;
    }
    G.set(next); heal(); await breathe();
  }
  const raw = new Uint8Array(N * 4), st = [0, 0, 0, 0]; let ok = 0;
  for (let i = 0; i < N * 4; i++) raw[i] = Math.min(255, Math.sqrt(Math.min(4, G[i]) / 4) * 255);
  for (let c = 0; c < N; c++) if (!bad[c]) { ok++; for (let k = 0; k < 4; k++) st[k] += G[c * 4 + k]; }
  return { raw, tris: pos.length / 9, bad: N - ok, mean: st.map((v) => +(v / ok).toFixed(3)) };
}
