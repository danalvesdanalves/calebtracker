// Walkable-space grid for the bots, derived from the same capsule colliders the player uses.
import { colliders } from './core.js';

const X0 = -10.2, Z0 = -2.2, S = 0.15, NX = 216, NZ = 134;   // covers x −10.2…22.2, z −2.2…17.9
export const BOT_R = 0.25;
const off = new Uint8Array(NX * NZ);        // 1 = beyond the edge of the building
const grid = new Uint8Array(NX * NZ);       // 0 blocked · 1 clear · 2 clear and reachable
const cells = [];
const queue = new Int32Array(NX * NZ), parent = new Int32Array(NX * NZ), stamp = new Uint32Array(NX * NZ);
let stampN = 0;
const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function clearAt(x, z, r) {
  for (const c of colliders) {
    const dx = c.x2 - c.x1, dz = c.z2 - c.z1, l2 = dx * dx + dz * dz;
    let t = l2 ? ((x - c.x1) * dx + (z - c.z1) * dz) / l2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - (c.x1 + dx * t), ez = z - (c.z1 + dz * t), R = c.r + r;
    if (ex * ex + ez * ez < R * R) return false;
  }
  return true;
}
const ci = (x) => Math.floor((x - X0) / S), cj = (z) => Math.floor((z - Z0) / S);
const px = (i) => X0 + (i + 0.5) * S, pz = (j) => Z0 + (j + 0.5) * S;
const stepOK = (i, j, di, dj, want) => {
  const a = i + di, b = j + dj;
  if (a < 0 || b < 0 || a >= NX || b >= NZ || grid[b * NX + a] < want) return false;
  return !(di && dj) || (grid[j * NX + a] >= want && grid[b * NX + i] >= want);   // no corner cutting
};

export function buildNav(seedX, seedZ) {
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) grid[j * NX + i] = clearAt(px(i), pz(j), BOT_R) ? 1 : 0;
  let head = 0, tail = 0;
  const s = cj(seedZ) * NX + ci(seedX);
  grid[s] = 2; queue[tail++] = s;
  while (head < tail) {
    const k = queue[head++], i = k % NX, j = (k / NX) | 0;
    cells.push(k);
    for (const [di, dj] of NB) if (stepOK(i, j, di, dj, 1)) { const n = (j + dj) * NX + i + di; if (grid[n] === 1) { grid[n] = 2; queue[tail++] = n; } }
  }
  // everything the open air can reach from the edge of the grid is "off the building"
  head = 0; tail = 0;
  const seed = (i, j) => { const k = j * NX + i; if (grid[k] === 1 && !off[k]) { off[k] = 1; queue[tail++] = k; } };
  for (let i = 0; i < NX; i++) { seed(i, 0); seed(i, NZ - 1); }
  for (let j = 0; j < NZ; j++) { seed(0, j); seed(NX - 1, j); }
  while (head < tail) {
    const k = queue[head++], i = k % NX, j = (k / NX) | 0;
    for (const [di, dj] of NB) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < NX && b < NZ) seed(a, b); }
  }
  return cells.length;
}
// is there floor under this point? (false beyond the terrace parapet)
export function onPlatform(x, z) {
  const i = ci(x), j = cj(z);
  return i >= 0 && j >= 0 && i < NX && j < NZ && !off[j * NX + i];
}
export function walkable(x, z) {
  const i = ci(x), j = cj(z);
  return i >= 0 && j >= 0 && i < NX && j < NZ && grid[j * NX + i] === 2;
}
export function lineWalk(ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.07));
  for (let k = 0; k <= n; k++) if (!walkable(ax + (bx - ax) * k / n, az + (bz - az) * k / n)) return false;
  return true;
}
export function nearest(x, z) {
  if (walkable(x, z)) return [x, z];
  const i0 = ci(x), j0 = cj(z);
  for (let r = 1; r < 60; r++) {
    let best = null, bd = 1e9;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= NX || j >= NZ || grid[j * NX + i] !== 2) continue;
      const d = (px(i) - x) ** 2 + (pz(j) - z) ** 2; if (d < bd) { bd = d; best = [px(i), pz(j)]; }
    }
    if (best) return best;
  }
  return [x, z];
}
export function randomPoint() { const k = cells[(Math.random() * cells.length) | 0]; return [px(k % NX), pz((k / NX) | 0)]; }

// breadth-first route over the grid, then pulled taut into a few straight legs
export function path(ax, az, bx, bz) {
  [ax, az] = nearest(ax, az); [bx, bz] = nearest(bx, bz);
  const a = cj(az) * NX + ci(ax), b = cj(bz) * NX + ci(bx);
  stampN++;
  let head = 0, tail = 0, found = a === b;
  queue[tail++] = a; stamp[a] = stampN; parent[a] = -1;
  while (head < tail && !found) {
    const k = queue[head++], i = k % NX, j = (k / NX) | 0;
    for (const [di, dj] of NB) {
      if (!stepOK(i, j, di, dj, 2)) continue;
      const n = (j + dj) * NX + i + di;
      if (stamp[n] === stampN) continue;
      stamp[n] = stampN; parent[n] = k; queue[tail++] = n;
      if (n === b) { found = true; break; }
    }
  }
  if (!found) return null;
  const raw = [];
  for (let k = b; k !== -1; k = parent[k]) raw.push([px(k % NX), pz((k / NX) | 0)]);
  raw.reverse(); raw[0] = [ax, az]; raw[raw.length - 1] = [bx, bz];
  const out = [raw[0]];
  let i = 0;
  while (i < raw.length - 1) {
    let j = Math.min(raw.length - 1, i + 70);
    while (j > i + 1 && !lineWalk(raw[i][0], raw[i][1], raw[j][0], raw[j][1])) j -= 2;
    if (j <= i) j = i + 1;
    out.push(raw[j]); i = j;
  }
  return out;
}
export function debugMap() {
  let s = '';
  for (let j = 0; j < NZ; j += 3) { for (let i = 0; i < NX; i += 2) s += grid[j * NX + i] === 2 ? '.' : grid[j * NX + i] === 1 ? 'o' : '#'; s += '\n'; }
  return s;
}
