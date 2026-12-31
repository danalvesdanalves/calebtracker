// Procedural textures + material palette, matched to the Room 64 reference photos.
import * as THREE from 'three';

export const allMats = [];
function reg(m, env) {
  m.envMapIntensity = env;
  m.userData.env = env;
  allMats.push(m);
  return m;
}
export function std(o = {}) {
  const env = o.env ?? 0.45; delete o.env;
  return reg(new THREE.MeshStandardMaterial(o), env);
}
export function phys(o = {}) {
  const env = o.env ?? 0.45; delete o.env;
  return reg(new THREE.MeshPhysicalMaterial(o), env);
}

// canvas texture; size = [metres per repeat in u, in v]
export function ctex(w, h, draw, size = [1, 1], { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.size = size;
  return t;
}
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
function speckle(g, w, h, n, cols, a = 0.1, s = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[i % cols.length];
    g.globalAlpha = a * Math.random();
    g.fillRect(Math.random() * w, Math.random() * h, s * Math.random() + 0.6, s * Math.random() + 0.6);
  }
  g.globalAlpha = 1;
}

export const T = {};

// ---------------------------------------------------------------- floors
// Dark espresso hardwood planks (DSC_8415, DSC_8049)
T.wood = ctex(512, 1024, (g, w, h) => {
  const pw = 64;
  for (let i = 0; i < w / pw; i++) {
    let y = -rnd(400);
    while (y < h) {
      const L = rnd(300, 800);
      g.fillStyle = `hsl(${rnd(16, 24)},${rnd(36, 48)}%,${rnd(13, 20)}%)`;
      g.fillRect(i * pw, y, pw, L);
      g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = 0.7;
      for (let k = 0; k < 6; k++) {
        const gx = i * pw + rnd(pw);
        g.beginPath(); g.moveTo(gx, y); g.lineTo(gx + rnd(-5, 5), y + L); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(i * pw, y + L - 1.5, pw, 1.5);
      y += L;
    }
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(i * pw, 0, 1.3, h);
  }
}, [0.72, 2.88]);

// Gold fret / nested-square carpet (DSC_8052, DSC_8086, DSC_8419)
T.fret = ctex(256, 256, (g, w) => {
  g.fillStyle = '#b8a473'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 6000, ['#a08c5c', '#cdbb8c', '#8f7b4c'], 0.3, 2);
  const c = 64;
  const sq = (x, y, s, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.strokeRect(x - s / 2, y - s / 2, s, s); };
  for (let j = -1; j <= 4; j++) for (let i = -1; i <= 4; i++) {
    const x = i * c + c / 2, y = j * c + c / 2;
    sq(x, y, 50, '#8c7846', 3.5);
    sq(x, y, 32, '#d3c294', 3);
    sq(x, y, 15, '#8c7846', 3);
    sq(x + c / 2, y + c / 2, 20, '#998552', 2.5);
  }
  speckle(g, w, w, 4000, ['#000', '#fff'], 0.07, 1.5);
}, [0.44, 0.44]);

// Entry hall: diagonal black & white checker, high gloss (DSC_8048, DSC_8089)
// alpha lets the mirrored floor underneath show through (stronger on black)
T.checker = ctex(256, 256, (g, w) => {
  g.clearRect(0, 0, w, w);
  g.fillStyle = 'rgba(242,239,230,0.9)'; g.fillRect(0, 0, w, w);
  g.save();
  g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w, w / 2); g.lineTo(w / 2, w); g.lineTo(0, w / 2); g.closePath(); g.clip();
  g.clearRect(0, 0, w, w);
  g.fillStyle = 'rgba(14,14,15,0.82)'; g.fillRect(0, 0, w, w);
  g.restore();
  g.globalCompositeOperation = 'source-atop';
  g.strokeStyle = 'rgba(120,120,120,0.10)'; g.lineWidth = 1;
  for (let i = 0; i < 14; i++) {
    g.beginPath(); g.moveTo(rnd(w), rnd(w)); g.bezierCurveTo(rnd(w), rnd(w), rnd(w), rnd(w), rnd(w), rnd(w)); g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
}, [0.431, 0.431]);

// Dining rug — grey quilted scale pattern (DSC_8053)
T.dineRug = ctex(128, 128, (g, w) => {
  g.fillStyle = '#7b7f8a'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 2500, ['#646874', '#939aa6'], 0.3, 2);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) for (const [ox, oy] of [[0, 0], [32, 32]]) {
    const x = i * 64 + ox + 32, y = j * 64 + oy + 32;
    for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) {
      g.beginPath(); g.moveTo(x + dx, y + dy - 30); g.lineTo(x + dx + 30, y + dy); g.lineTo(x + dx, y + dy + 30); g.lineTo(x + dx - 30, y + dy); g.closePath();
      const gr = g.createRadialGradient(x + dx, y + dy, 2, x + dx, y + dy, 30);
      gr.addColorStop(0, 'rgba(150,156,168,0.55)'); gr.addColorStop(1, 'rgba(84,88,100,0.5)');
      g.fillStyle = gr; g.fill();
      g.strokeStyle = 'rgba(176,182,192,0.8)'; g.lineWidth = 2; g.stroke();
    }
  }
}, [0.3, 0.3]);

// Bedroom wall-to-wall carpet — warm gold-tan plush (DSC_8043, DSC_8122)
T.carpet = ctex(256, 256, (g, w) => {
  g.fillStyle = '#b3945c'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 14000, ['#9a7c48', '#c8ab72', '#a88a52', '#d2b77e'], 0.35, 2.2);
}, [0.9, 0.9]);

// Bedroom area rug with rose-garland border (DSC_8043, DSC_8115)
T.floralRug = ctex(1024, 768, (g, w, h) => {
  g.fillStyle = '#c2a46a'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 20000, ['#a88a52', '#d2b77e'], 0.3, 2.5);
  const b = 92;
  g.fillStyle = '#e6dcc0';
  g.fillRect(0, 0, w, b); g.fillRect(0, h - b, w, b); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h);
  g.strokeStyle = '#8f7a4a'; g.lineWidth = 3;
  g.strokeRect(6, 6, w - 12, h - 12); g.strokeRect(b, b, w - 2 * b, h - 2 * b);
  const garland = (x0, y0, x1, y1) => {
    const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 46);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      const px = -(y1 - y0), py = x1 - x0, pl = Math.hypot(px, py), wob = Math.sin(i * 1.6) * 16;
      const cx = x + px / pl * wob, cy = y + py / pl * wob;
      g.fillStyle = '#6f7d48';
      for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(cx + rnd(-16, 16), cy + rnd(-16, 16), 9, 4, rnd(6.3), 0, 6.3); g.fill(); }
      g.fillStyle = i % 2 ? '#b0626a' : '#c98a7e';
      g.beginPath(); g.arc(cx, cy, 8, 0, 6.3); g.fill();
      g.fillStyle = '#7d3f48'; g.beginPath(); g.arc(cx, cy, 3, 0, 6.3); g.fill();
    }
  };
  const m = b / 2;
  garland(m, m, w - m, m); garland(m, h - m, w - m, h - m); garland(m, m, m, h - m); garland(w - m, m, w - m, h - m);
}, [1, 1]);

// Kitchen floor — cream speckled linoleum (DSC_8055)
T.lino = ctex(256, 256, (g, w) => {
  g.fillStyle = '#ded2a4'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 9000, ['#b9a874', '#f1ead0', '#a8935e', '#ffffff'], 0.5, 2.5);
}, [0.8, 0.8]);

// Terrace deck — smooth warm-grey concrete (DSC_8094)
T.deck = ctex(256, 256, (g, w) => {
  g.fillStyle = '#a69d92'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 9000, ['#8e867c', '#b9b1a6', '#978f84'], 0.3, 4);
}, [2.2, 2.2]);

// ---------------------------------------------------------------- tile
function tile(col, grout, n = 4, vary = 4) {
  return ctex(64 * n, 64 * n, (g, w) => {
    g.fillStyle = grout; g.fillRect(0, 0, w, w);
    const c = new THREE.Color(col), hsl = {}; c.getHSL(hsl);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      g.fillStyle = `hsl(${hsl.h * 360 + rnd(-1.5, 1.5)},${hsl.s * 100}%,${hsl.l * 100 + rnd(-vary, vary) * 0.5}%)`;
      g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
      const gr = g.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64);
      gr.addColorStop(0, 'rgba(255,255,255,.14)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.08)');
      g.fillStyle = gr; g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61);
    }
  }, [0.108 * n, 0.108 * n]);
}
T.tileBlue = tile('#4f9fd4', '#e6eef0');       // upper bath walls (DSC_8103, JLo 1998)
T.tileGreen = tile('#7cc296', '#e4ece4');      // lower bath walls (DSC_8064)
T.tileKitLight = tile('#69b0df', '#eef3f4');   // kitchen backsplash (DSC_8056)
T.tileKitDark = tile('#2468c2', '#d6e2ee');    // kitchen counter (DSC_8057)

// Blue bath border frieze (DSC_8104): cream band, blue wave scroll, tan rosettes
T.borderBlue = ctex(256, 96, (g, w, h) => {
  g.fillStyle = '#101216'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c9a9a0'; g.fillRect(0, 9, w, 5); g.fillRect(0, h - 14, w, 5);
  g.fillStyle = '#f0e2bf'; g.fillRect(0, 16, w, h - 32);
  for (let k = 0; k < 2; k++) {
    const x = k * 128;
    g.strokeStyle = '#7fb0d4'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 6, 70); g.bezierCurveTo(x + 20, 76, x + 38, 30, x + 64, 30); g.bezierCurveTo(x + 96, 30, x + 100, 72, x + 134, 70); g.stroke();
    g.strokeStyle = '#3c5670'; g.lineWidth = 1.5;
    g.beginPath(); g.moveTo(x - 6, 75); g.bezierCurveTo(x + 22, 81, x + 40, 35, x + 64, 35); g.stroke();
    g.fillStyle = '#e8cf9a'; g.strokeStyle = '#2a2a2a'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x + 64, 52, 13, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + 64, 52, 5, 0, 6.3); g.fill();
    const tulip = (tx, ty, col, up) => { g.fillStyle = col; g.beginPath(); g.moveTo(tx, ty + (up ? -9 : 9)); g.lineTo(tx + 8, ty + (up ? 6 : -6)); g.lineTo(tx - 8, ty + (up ? 6 : -6)); g.closePath(); g.fill(); };
    tulip(x + 22, 30, '#e3c48a', true); tulip(x + 106, 30, '#34589a', true);
    tulip(x + 20, 70, '#34589a', false); tulip(x + 110, 72, '#e3c48a', false);
  }
  g.fillStyle = '#e6eef0'; g.fillRect(0, 0, 2, h);
}, [0.2, 0.085]);

// Green bath border frieze (DSC_8065): pink vine + 5-petal flowers on cream
T.borderGreen = ctex(256, 96, (g, w, h) => {
  g.fillStyle = '#101216'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#86c49a'; g.fillRect(0, 10, w, 7); g.fillRect(0, h - 17, w, 7);
  g.fillStyle = '#f1e4cc'; g.fillRect(0, 18, w, h - 36);
  for (let k = 0; k < 2; k++) {
    const x = k * 128;
    g.strokeStyle = '#d58d80'; g.lineWidth = 8; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x - 6, 62); g.bezierCurveTo(x + 24, 72, x + 44, 26, x + 76, 34); g.bezierCurveTo(x + 104, 40, x + 108, 66, x + 134, 62); g.stroke();
    g.fillStyle = '#b9d79a'; g.strokeStyle = '#5a7a44'; g.lineWidth = 1;
    g.beginPath(); g.ellipse(x + 100, 30, 13, 7, -0.5, 0, 6.3); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(x + 30, 68, 13, 6, 0.4, 0, 6.3); g.fill(); g.stroke();
    g.fillStyle = '#d98a80'; g.strokeStyle = '#7d3f38'; g.lineWidth = 1.2;
    for (let p = 0; p < 5; p++) { const a = p / 5 * 6.283; g.beginPath(); g.arc(x + 60 + Math.cos(a) * 9, 50 + Math.sin(a) * 9, 7.5, 0, 6.3); g.fill(); g.stroke(); }
    g.fillStyle = '#f6efe0'; g.beginPath(); g.arc(x + 60, 50, 5, 0, 6.3); g.fill();
    g.fillStyle = '#222'; g.beginPath(); g.arc(x + 60, 50, 2, 0, 6.3); g.fill();
  }
  g.fillStyle = '#e4ece4'; g.fillRect(0, 0, 2, h);
}, [0.2, 0.085]);

// Small hex floor tile; accents every third hex (DSC_8103 blue/tan, DSC_8064 two greens)
function hex(base, accent, grout) {
  const r = 24, n = 3, m = 9;
  const W = 3 * r * n, H = Math.round(Math.sqrt(3) * r * m);
  return ctex(W, H, (g) => {
    g.fillStyle = grout; g.fillRect(0, 0, W, H);
    g.scale(1, H / (Math.sqrt(3) * r * m));
    const hh = Math.sqrt(3) * r;
    for (let col = -1; col <= 2 * n; col++) for (let row = -1; row <= m; row++) {
      const x = col * 1.5 * r, y = row * hh + (col & 1 ? hh / 2 : 0);
      const cc = ((col % 6) + 6) % 6, rr = ((row % 3) + 3) % 3;
      const acc = (cc % 3 === 0) && (rr === (cc === 3 ? 1 : 0));
      g.fillStyle = acc ? accent : base;
      g.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; g.lineTo(x + Math.cos(a) * (r - 1.6), y + Math.sin(a) * (r - 1.6)); }
      g.closePath(); g.fill();
    }
  }, [9 * 0.029, 9 * Math.sqrt(3) * 0.029]);
}
T.hexBlue = hex('#3f7fb6', '#d9b77a', '#c9d3d8');
T.hexGreen = hex('#3f8f62', '#9fd2ae', '#cfd9d0');

// ---------------------------------------------------------------- fabric
function stripes(cols, widths, size) {
  const tot = widths.reduce((a, b) => a + b, 0);
  return ctex(256, 64, (g, w, h) => {
    let x = 0;
    for (let i = 0; i < cols.length; i++) { const ww = widths[i] / tot * w; g.fillStyle = cols[i]; g.fillRect(x, 0, ww + 0.5, h); x += ww; }
    speckle(g, w, h, 1500, ['#000', '#fff'], 0.08, 1.5);
  }, [size, size]);
}
// desk chairs: sage / cream / gold stripe (DSC_8051, DSC_8140)
T.stripeDesk = stripes(['#e6dcb8', '#7d9670', '#e6dcb8', '#c8a850', '#5f7a58', '#c8a850', '#e6dcb8', '#7d9670', '#a8b58e'], [5, 3, 2, 2, 1, 2, 2, 3, 4], 0.16);
// dining chairs: yellow / cream awning stripe (DSC_8053)
T.stripeDine = stripes(['#dcae48', '#f4ecd2', '#e6c468', '#f4ecd2', '#dcae48', '#f4ecd2'], [2, 1, 1, 1, 2, 2], 0.075);
T.stripeDine.repeat.set(3, 1);
// vanity stool: multicolour stripe (DSC_8045)
T.stripeStool = stripes(['#a83228', '#e08a2a', '#243a6a', '#d8b03a', '#2a7a78', '#7a2a3a', '#e6d9b0', '#4a2a1a'], [3, 2, 3, 1, 2, 3, 1, 2], 0.14);

// Living-room drapes: pale gold with lozenge + starburst motif (DSC_8088)
T.drapeGold = ctex(256, 512, (g, w, h) => {
  g.fillStyle = '#dcc892'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 4) { g.fillStyle = `rgba(160,130,60,${rnd(0.03, 0.1)})`; g.fillRect(x, 0, 2, h); }
  const loz = (cx, cy, col) => {
    g.fillStyle = col; g.strokeStyle = '#f1e6c2'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(cx, cy - 78); g.lineTo(cx + 24, cy - 52); g.lineTo(cx + 24, cy + 52); g.lineTo(cx, cy + 78); g.lineTo(cx - 24, cy + 52); g.lineTo(cx - 24, cy - 52); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#f3ead0';
    g.beginPath(); g.moveTo(cx - 9, cy + 30); g.quadraticCurveTo(cx - 14, cy - 5, cx - 6, cy - 34); g.quadraticCurveTo(cx - 2, cy - 8, cx, cy - 40);
    g.quadraticCurveTo(cx + 3, cy - 8, cx + 7, cy - 30); g.quadraticCurveTo(cx + 13, cy, cx + 9, cy + 30); g.closePath(); g.fill();
  };
  const star = (cx, cy) => {
    g.strokeStyle = '#7a5a2c'; g.lineWidth = 3; g.lineCap = 'round';
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 4, cy + Math.sin(a) * 4); g.quadraticCurveTo(cx + Math.cos(a + 0.4) * 11, cy + Math.sin(a + 0.4) * 11, cx + Math.cos(a) * 17, cy + Math.sin(a) * 17); g.stroke(); }
  };
  loz(64, 128, '#c79a58'); loz(64, 384, '#cdb062'); loz(192, 0, '#b5aa84'); loz(192, 512, '#b5aa84'); loz(192, 256, '#c79a58');
  star(64, 256); star(64, 0); star(64, 512); star(192, 128); star(192, 384);
}, [0.42, 0.84]);

// Bedroom drapes: taupe with pale scroll circles (DSC_8115, DSC_8122)
T.drapeTaupe = ctex(128, 128, (g, w) => {
  g.fillStyle = '#857a5e'; g.fillRect(0, 0, w, w);
  g.strokeStyle = '#b3a887'; g.lineWidth = 3;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const x = i * 64 + 32, y = j * 64 + 32;
    g.beginPath(); g.arc(x, y, 22, 0, 6.3); g.stroke();
    g.beginPath(); g.arc(x - 4, y + 3, 12, 0.5, 5.2); g.stroke();
    g.beginPath(); g.arc(x - 6, y + 4, 4, 0, 6.3); g.stroke();
  }
}, [0.3, 0.3]);

// Venetian blinds: opaque slat + open gap; alpha-tested so the sun stripes through
T.blinds = ctex(8, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h * 0.66);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.75, '#e9e9e4'); gr.addColorStop(1, '#b9b9b2');
  g.fillStyle = gr; g.fillRect(0, 0, w, h * 0.66);
}, [1, 0.05]);
T.blinds.magFilter = THREE.LinearFilter;

// Awning canvas: tan / dark-brown stripes with cream pinstripe (DSC_8094, DSC_8409)
T.awning = ctex(184, 32, (g, w, h) => {
  const seq = [['#c2a06a', 40], ['#efe6cf', 6], ['#4a3526', 40], ['#efe6cf', 6]];
  let x = 0;
  for (let k = 0; k < 2; k++) for (const [c, ww] of seq) { g.fillStyle = c; g.fillRect(x, 0, ww, h); x += ww; }
  speckle(g, w, h, 600, ['#000', '#fff'], 0.08, 2);
}, [0.62, 0.62]);
T.valance = ctex(184, 64, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const seq = [['#c2a06a', 40], ['#efe6cf', 6], ['#4a3526', 40], ['#efe6cf', 6]];
  let x = 0;
  for (let k = 0; k < 2; k++) for (const [c, ww] of seq) { g.fillStyle = c; g.fillRect(x, 0, ww, h); x += ww; }
  g.globalCompositeOperation = 'destination-out';
  for (let s = 0; s < 4; s++) { g.beginPath(); g.moveTo(s * 46, h); g.quadraticCurveTo(s * 46 + 23, h - 34, s * 46 + 46, h); g.closePath(); g.fill(); }
  g.globalCompositeOperation = 'source-over';
}, [0.62, 0.32]);

// Wicker weave (terrace furniture)
T.wicker = ctex(64, 64, (g, w) => {
  g.fillStyle = '#231710'; g.fillRect(0, 0, w, w);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const hz = (i + j) % 2 === 0;
    g.fillStyle = hz ? '#4b3526' : '#3a281c';
    if (hz) g.fillRect(i * 8 - 2, j * 8 + 1, 12, 6); else g.fillRect(i * 8 + 1, j * 8 - 2, 6, 12);
    g.fillStyle = 'rgba(255,220,180,.10)';
    if (hz) g.fillRect(i * 8 - 2, j * 8 + 1, 12, 2); else g.fillRect(i * 8 + 1, j * 8 - 2, 2, 12);
  }
}, [0.12, 0.12]);

// ---------------------------------------------------------------- masonry
T.stucco = ctex(256, 256, (g, w) => {
  g.fillStyle = '#f1ede3'; g.fillRect(0, 0, w, w);
  speckle(g, w, w, 9000, ['#d9d4c6', '#ffffff', '#e4dfd2'], 0.4, 3.5);
}, [1.6, 1.6]);

// Fireplace: herringbone firebrick with soot plume (DSC_8126, DSC_9534)
T.herring = ctex(512, 512, (g, w) => {
  g.fillStyle = '#6e2f1c'; g.fillRect(0, 0, w, w);
  g.save(); g.translate(w / 2, w / 2); g.rotate(Math.PI / 4); g.translate(-w, -w);
  const bl = 72, bw = 24;
  for (let j = -2; j < 40; j++) for (let i = -2; i < 40; i++) {
    const x = i * bw + j * bw, y = j * bl - i * bw + (i * bl) * 0; // herringbone lattice
    g.fillStyle = `hsl(${rnd(12, 20)},${rnd(55, 68)}%,${rnd(36, 47)}%)`;
    const X = (i - j) * bw + j * (bl), Y = (i + j) * bw;
    g.fillRect(X + 1.5, Y + 1.5, bl - 3, bw - 3);
    g.fillStyle = `hsl(${rnd(12, 20)},${rnd(55, 68)}%,${rnd(36, 47)}%)`;
    g.fillRect(X + bl + 1.5, Y - bl + bw + 1.5, bw - 3, bl - 3);
  }
  g.restore();
  const s = g.createRadialGradient(w / 2, w * 0.42, 30, w / 2, w * 0.45, w * 0.55);
  s.addColorStop(0, 'rgba(6,5,5,.97)'); s.addColorStop(0.45, 'rgba(8,6,5,.9)'); s.addColorStop(1, 'rgba(10,8,6,0)');
  g.fillStyle = s; g.fillRect(0, 0, w, w * 0.8);
}, [1.3, 0.95]);
T.herringSide = ctex(256, 256, (g, w) => {
  g.fillStyle = '#6e2f1c'; g.fillRect(0, 0, w, w);
  g.save(); g.translate(w / 2, w / 2); g.rotate(Math.PI / 4); g.translate(-w, -w);
  const bl = 72, bw = 24;
  for (let j = -2; j < 24; j++) for (let i = -2; i < 24; i++) {
    const X = (i - j) * bw + j * bl, Y = (i + j) * bw;
    g.fillStyle = `hsl(${rnd(12, 20)},${rnd(55, 68)}%,${rnd(38, 50)}%)`; g.fillRect(X + 1.5, Y + 1.5, bl - 3, bw - 3);
    g.fillStyle = `hsl(${rnd(12, 20)},${rnd(55, 68)}%,${rnd(38, 50)}%)`; g.fillRect(X + bl + 1.5, Y - bl + bw + 1.5, bw - 3, bl - 3);
  }
  g.restore();
  const s = g.createLinearGradient(0, 0, 0, w); s.addColorStop(0, 'rgba(8,6,5,.75)'); s.addColorStop(0.6, 'rgba(8,6,5,0)');
  g.fillStyle = s; g.fillRect(0, 0, w, w);
}, [0.65, 0.65]);
// Hearth pavers — square quarry brick (DSC_8126)
T.hearth = ctex(256, 256, (g, w) => {
  g.fillStyle = '#5a2a1c'; g.fillRect(0, 0, w, w);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    g.fillStyle = `hsl(${rnd(12, 18)},${rnd(48, 60)}%,${rnd(30, 38)}%)`;
    g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
  }
  speckle(g, w, w, 2500, ['#000', '#c87a5a'], 0.12, 3);
}, [0.6, 0.6]);

// Slate roof — grey-green scalloped courses (DSC_8941)
T.slate = ctex(256, 256, (g, w) => {
  g.fillStyle = '#4a4c50'; g.fillRect(0, 0, w, w);
  for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) {
    const x = i * 32 + (j % 2 ? 16 : 0), y = j * 32;
    g.fillStyle = `hsl(${rnd(200, 250)},${rnd(3, 9)}%,${rnd(27, 40)}%)`;
    g.fillRect(x + 1, y + 1, 30, 31);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + 1, y + 29, 30, 3);
  }
}, [1.6, 1.6]);

// Parapet tracery — interlaced gothic arches cut out of white stucco (DSC_8094, DSC_9192)
T.tracery = ctex(512, 256, (g, w, h) => {
  g.fillStyle = '#f1ede3'; g.fillRect(0, 0, w, h);
  speckle(g, w, h, 4000, ['#d9d4c6', '#ffffff'], 0.4, 3);
  g.globalCompositeOperation = 'destination-out';
  const arch = (cx, bw) => {       // pointed-arch opening
    g.beginPath();
    g.moveTo(cx - bw, h - 26); g.lineTo(cx - bw, 120);
    g.quadraticCurveTo(cx - bw, 50, cx, 22);
    g.quadraticCurveTo(cx + bw, 50, cx + bw, 120);
    g.lineTo(cx + bw, h - 26); g.closePath(); g.fill();
  };
  for (let i = 0; i < 4; i++) arch(64 + i * 128, 44);
  g.globalCompositeOperation = 'source-over';
  // interlacing bands drawn back on top
  g.strokeStyle = '#f1ede3'; g.lineWidth = 15; g.lineCap = 'butt';
  for (let i = -1; i < 5; i++) {
    const x = i * 128;
    g.beginPath(); g.moveTo(x, h - 26); g.quadraticCurveTo(x + 6, 110, x + 64, 60); g.quadraticCurveTo(x + 122, 110, x + 128, h - 26); g.stroke();
    g.beginPath(); g.arc(x + 64, 150, 30, 0, 6.3); g.stroke();
  }
  g.strokeStyle = 'rgba(160,150,130,.35)'; g.lineWidth = 2;
  for (let i = -1; i < 5; i++) { const x = i * 128; g.beginPath(); g.arc(x + 64, 150, 37, 0, 6.3); g.stroke(); }
}, [1.6, 0.7]);

// ---------------------------------------------------------------- foliage (alpha)
T.frond = ctex(128, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  g.strokeStyle = '#5c7a32'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(w / 2, h); g.lineTo(w / 2, 6); g.stroke();
  for (let y = h - 30; y > 10; y -= 9) {
    const t = 1 - y / h, len = (0.25 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.15))) * 60;
    for (const s of [-1, 1]) {
      g.strokeStyle = `hsl(${rnd(88, 108)},${rnd(42, 55)}%,${rnd(24, 36)}%)`; g.lineWidth = rnd(3, 4.5);
      g.beginPath(); g.moveTo(w / 2, y); g.quadraticCurveTo(w / 2 + s * len * 0.6, y - 16, w / 2 + s * len, y - 10 + rnd(-6, 6)); g.stroke();
    }
  }
}, [1, 1]);
T.frond.wrapS = T.frond.wrapT = THREE.ClampToEdgeWrapping;
// strap leaf for the indoor dracaena
T.strap = ctex(64, 512, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, 0);
  gr.addColorStop(0, '#2f5a22'); gr.addColorStop(0.5, '#6f9a3e'); gr.addColorStop(1, '#2f5a22');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(w / 2 - 9, h); g.quadraticCurveTo(-4, h * 0.45, w / 2, 0); g.quadraticCurveTo(w + 4, h * 0.45, w / 2 + 9, h); g.closePath(); g.fill();
}, [1, 1]);
T.strap.wrapS = T.strap.wrapT = THREE.ClampToEdgeWrapping;

// ---------------------------------------------------------------- art
// Dining-room canvas: violet-blue abstract with a pale chandelier-like bloom (DSC_8053)
T.artPurple = ctex(256, 280, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#5a5a9c'); gr.addColorStop(0.5, '#9aa6d6'); gr.addColorStop(1, '#6a64a8');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${rnd(150, 235)},${rnd(160, 235)},${rnd(215, 255)},${rnd(0.08, 0.28)})`; g.beginPath(); g.ellipse(rnd(w), rnd(h), rnd(10, 60), rnd(6, 30), rnd(3), 0, 6.3); g.fill(); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(245,245,255,${rnd(0.2, 0.8)})`; const a = rnd(6.3), r = rnd(50) * rnd(); g.fillRect(w * 0.48 + Math.cos(a) * r, h * 0.55 + Math.sin(a) * r * 1.3, rnd(1, 4), rnd(1, 5)); }
}, [1, 1]);
// Bedroom art: small violet / teal abstract (DSC_8120)
T.artTeal = ctex(128, 128, (g, w) => {
  g.fillStyle = '#4a2a78'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 26; i++) { g.strokeStyle = `hsla(${rnd(170, 290)},70%,${rnd(40, 70)}%,.7)`; g.lineWidth = rnd(3, 12); g.beginPath(); g.moveTo(rnd(w), rnd(w)); g.quadraticCurveTo(rnd(w), rnd(w), rnd(w), rnd(w)); g.stroke(); }
}, [1, 1]);
// Bedroom night-city photo in dark frame (DSC_8044)
T.artNight = ctex(256, 160, (g, w, h) => {
  g.fillStyle = '#0c1024'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = `hsla(${rnd(170, 300)},90%,${rnd(50, 80)}%,${rnd(0.3, 1)})`; g.fillRect(rnd(w), h * 0.3 + rnd(h * 0.6), rnd(1, 5), rnd(1, 3)); }
  g.fillStyle = 'rgba(80,200,230,.5)'; g.fillRect(w * 0.55, h * 0.25, w * 0.3, 5);
}, [1, 1]);
// Hall prints: cream sheets with a small colour figure sketch (DSC_8089, DSC_8935)
T.prints = [0, 1, 2].map((k) => ctex(128, 170, (g, w, h) => {
  g.fillStyle = '#f3ecd8'; g.fillRect(0, 0, w, h);
  const hue = [200, 350, 190][k];
  g.strokeStyle = `hsl(${hue},55%,45%)`; g.lineWidth = 3; g.lineCap = 'round';
  g.beginPath(); g.moveTo(w * 0.5, h * 0.25); g.quadraticCurveTo(w * (0.35 + 0.1 * k), h * 0.5, w * 0.5, h * 0.78); g.stroke();
  g.beginPath(); g.moveTo(w * 0.5, h * 0.4); g.quadraticCurveTo(w * 0.7, h * 0.45, w * 0.62, h * 0.62); g.stroke();
  g.fillStyle = `hsl(${hue + 20},60%,55%)`; g.beginPath(); g.arc(w * 0.5, h * 0.22, 8, 0, 6.3); g.fill();
  g.fillStyle = `hsla(${hue},60%,60%,.4)`; g.beginPath(); g.ellipse(w * 0.5, h * 0.6, 18, 26, 0, 0, 6.3); g.fill();
}, [1, 1]));
T.notice = ctex(64, 80, (g, w, h) => {
  g.fillStyle = '#f4f0e2'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#555'; for (let y = 12; y < h - 8; y += 6) g.fillRect(8, y, w - 16 - rnd(14), 1.5);
}, [1, 1]);
T.badge = ctex(64, 64, (g, w, h) => {
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#b02030'; g.fillRect(6, 6, 24, 22); g.fillRect(34, 36, 24, 22);
  g.fillStyle = '#9aa0b0'; g.fillRect(34, 6, 24, 22); g.fillRect(6, 36, 24, 22);
  g.fillStyle = '#eef'; g.fillRect(4, 27, 56, 10);
}, [1, 1]);

// Flame sprite
T.flame = ctex(64, 128, (g, w, h) => {
  g.clearRect(0, 0, w, h);
  const gr = g.createRadialGradient(w / 2, h * 0.78, 2, w / 2, h * 0.6, h * 0.6);
  gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.25, 'rgba(255,190,70,.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,.55)'); gr.addColorStop(1, 'rgba(255,40,0,0)');
  g.fillStyle = gr;
  g.beginPath(); g.moveTo(w / 2, 2); g.bezierCurveTo(w * 0.95, h * 0.45, w * 0.95, h * 0.9, w / 2, h); g.bezierCurveTo(w * 0.05, h * 0.9, w * 0.05, h * 0.45, w / 2, 2); g.fill();
}, [1, 1]);
T.flame.wrapS = T.flame.wrapT = THREE.ClampToEdgeWrapping;

// Reference-photo crops (framed pictures that actually hang in the room)
function photoCrop(url, u0, v0, u1, v1) {
  const t = new THREE.TextureLoader().load(url);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.offset.set(u0, v0); t.repeat.set(u1 - u0, v1 - v0);
  return t;
}
T.portrait = photoCrop('assets/pic_portrait.jpg', 0, 0, 1, 1);  // framed portrait over the desk (DSC_8050)
T.bwPhoto = photoCrop('assets/pic_bwphoto.jpg', 0, 0, 1, 1);    // framed photo on the east wall (DSC_9107)

// ---------------------------------------------------------------- materials
export const M = {};
const wallMat = (c) => std({ color: c, roughness: 0.94, env: 0.3 });
M.wLiving = wallMat(0xb7c0cc);   // pale grey-blue (DSC_8086, DSC_8140)
M.wDining = wallMat(0xeee5cb);   // warm cream (DSC_8053)
M.wKitchen = wallMat(0xf2dea2);  // butter yellow (DSC_8055)
M.wEntry = wallMat(0xefe3bf);    // corridor cream-yellow (DSC_8089)
M.wBed = wallMat(0xeee3c4);      // bedroom cream (DSC_8044)
M.wBath = wallMat(0xf4f5f3);     // white above tile
M.wPlain = wallMat(0xeeeeea);
M.stucco = std({ map: T.stucco, roughness: 1, env: 0.2 });
M.ceiling = std({ color: 0xfaf8f1, roughness: 1, env: 0.5 });
M.ceilingLiv = std({ color: 0xf1f3f5, roughness: 1, env: 0.5 });
M.trim = std({ color: 0xf5f4ef, roughness: 0.55, env: 0.35 });
M.door = std({ color: 0xf2f1ea, roughness: 0.5, env: 0.35 });

M.wood = std({ map: T.wood, roughness: 0.32, env: 0.7 });
M.fret = std({ map: T.fret, roughness: 1, env: 0.15 });
M.checker = std({ map: T.checker, roughness: 0.12, transparent: true, depthWrite: false, env: 0.6 });
M.black = std({ color: 0x0c0c0d, roughness: 0.15, env: 0.9 });
M.dineRug = std({ map: T.dineRug, roughness: 1, env: 0.15 });
M.carpet = std({ map: T.carpet, roughness: 1, env: 0.15 });
M.floralRug = std({ map: T.floralRug, roughness: 1, env: 0.15 });
M.lino = std({ map: T.lino, roughness: 0.35, env: 0.6 });
M.deck = std({ map: T.deck, roughness: 0.9, env: 0.3 });

const tileMat = (t) => std({ map: t, roughness: 0.14, env: 0.9 });
M.tileBlue = tileMat(T.tileBlue); M.tileGreen = tileMat(T.tileGreen);
M.tileKitLight = tileMat(T.tileKitLight); M.tileKitDark = tileMat(T.tileKitDark);
M.borderBlue = tileMat(T.borderBlue); M.borderGreen = tileMat(T.borderGreen);
M.hexBlue = std({ map: T.hexBlue, roughness: 0.3, env: 0.6 });
M.hexGreen = std({ map: T.hexGreen, roughness: 0.3, env: 0.6 });
M.kitEdge = std({ color: 0x7fc6e8, roughness: 0.15, env: 0.9 });

// upholstery — electric-blue velvet with sheen (DSC_8049, DSC_8052)
T.velvet = ctex(256, 256, (g, w) => {              // crushed-velvet mottling
  g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, w, w);
  for (let i = 0; i < 260; i++) {
    const x = rnd(w), y = rnd(w), r = rnd(10, 46), up = Math.random() < 0.5;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, up ? 'rgba(255,255,255,0.20)' : 'rgba(40,40,60,0.20)'); gr.addColorStop(1, 'rgba(128,128,128,0)');
    g.fillStyle = gr;
    for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) { g.setTransform(1, 0, 0, 1, dx, dy); g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  speckle(g, w, w, 9000, ['#fff', '#000'], 0.06, 1.2);
}, [0.5, 0.5]);
T.velvet.repeat.set(2, 2);
M.velvet = phys({ map: T.velvet, color: 0x2f6fc4, roughness: 0.75, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color(0x8fc0ff), env: 0.3 });
M.velvetDk = phys({ map: T.velvet, color: 0x2459a2, roughness: 0.8, sheen: 1, sheenRoughness: 0.4, sheenColor: new THREE.Color(0x6fa8ee), env: 0.3 });
M.stripeDesk = std({ map: T.stripeDesk, roughness: 0.9, env: 0.2 });
M.stripeDine = std({ map: T.stripeDine, roughness: 0.9, env: 0.2 });
M.stripeStool = std({ map: T.stripeStool, roughness: 0.9, env: 0.2 });
M.drapeGold = std({ map: T.drapeGold, roughness: 0.85, side: THREE.DoubleSide, env: 0.2 });
M.drapeTaupe = std({ map: T.drapeTaupe, roughness: 0.9, side: THREE.DoubleSide, env: 0.2 });
M.sheer = std({ color: 0xffffff, roughness: 1, transparent: true, opacity: 0.5, side: THREE.DoubleSide, emissive: 0xfff4dc, emissiveIntensity: 0.35, depthWrite: false, env: 0.1 });
M.blinds = std({ map: T.blinds, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.12, env: 0.2 });
M.linen = std({ color: 0xf7f5ef, roughness: 0.95, env: 0.2 });
M.blanket = std({ color: 0x5e5e63, roughness: 1, env: 0.15 });
M.bedSkirt = std({ color: 0x7a756e, roughness: 1, env: 0.15 });
M.towel = std({ color: 0xfafafa, roughness: 1, env: 0.2 });
M.curtain = std({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, env: 0.2 });

// wood + metal
M.cherry = std({ color: 0x7a3418, roughness: 0.38, env: 0.6 });         // nightstands, headboards (DSC_8043)
M.cherryDk = std({ color: 0x4a2012, roughness: 0.4, env: 0.6 });        // desk, dining (DSC_8051)
M.mahog = std({ color: 0x8a4a22, roughness: 0.35, env: 0.6 });          // dresser, sideboard (DSC_8117)
M.leather = std({ color: 0x141416, roughness: 0.6, env: 0.4 });
M.brass = std({ color: 0xd4a84a, roughness: 0.22, metalness: 1, env: 1.3 });
M.gold = std({ color: 0xe0b450, roughness: 0.3, metalness: 1, env: 1.3 });
M.bronze = std({ color: 0x4a3524, roughness: 0.45, metalness: 0.8, env: 1.0 });
M.chrome = std({ color: 0xe8e8ec, roughness: 0.08, metalness: 1, env: 1.5 });
M.pewter = std({ color: 0xb8b8b4, roughness: 0.3, metalness: 1, env: 1.2 });
M.iron = std({ color: 0x1b1b1c, roughness: 0.6, metalness: 0.6, env: 0.6 });
M.char = std({ color: 0x151210, roughness: 1, env: 0.1 });
M.ash = std({ color: 0x2a211d, roughness: 1, env: 0.1 });
M.enamel = std({ color: 0xf6f6f2, roughness: 0.18, env: 0.9 });          // Wedgewood stove, sinks, tubs
M.porcelain = std({ color: 0xfbfbf9, roughness: 0.1, env: 1.0 });
M.cabinet = std({ color: 0xf3f2ea, roughness: 0.4, env: 0.5 });
M.knobBlue = std({ color: 0x4aa6d8, roughness: 0.2, env: 0.9 });
M.plasticBlk = std({ color: 0x101012, roughness: 0.35, env: 0.6 });
M.screen = std({ color: 0x050608, roughness: 0.05, env: 1.4 });
M.glass = std({ color: 0xd8ecf2, roughness: 0.03, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, env: 1.6 });
M.glassTop = std({ color: 0xbfd8dc, roughness: 0.03, transparent: true, opacity: 0.22, depthWrite: false, env: 0.55 });
M.glassDark = std({ color: 0x1a1512, roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.55, depthWrite: false, env: 2.0 });
M.crystal = std({ color: 0xffffff, roughness: 0.02, transparent: true, opacity: 0.55, depthWrite: false, env: 2.5 });
M.mirror = std({ color: 0xffffff, roughness: 0.02, metalness: 1, env: 1.6 });
M.celadon = std({ color: 0xa9b8a0, roughness: 0.25, env: 0.8 });
M.shade = std({ color: 0xfff3d6, roughness: 0.9, emissive: 0xffc878, emissiveIntensity: 0.85, side: THREE.DoubleSide, env: 0.1 });
M.shadeWhite = std({ color: 0xffffff, roughness: 0.9, emissive: 0xffe2b0, emissiveIntensity: 0.7, side: THREE.DoubleSide, env: 0.1 });
M.opal = std({ color: 0xffffff, roughness: 0.4, emissive: 0xfff0d0, emissiveIntensity: 1.0, env: 0.3 });
M.bulb = std({ color: 0xfff0c0, emissive: 0xffb050, emissiveIntensity: 3.5, roughness: 0.4, env: 0 });
M.cream = std({ color: 0xf1ead6, roughness: 0.6, env: 0.3 });

// outdoor
M.awning = std({ map: T.awning, roughness: 0.95, side: THREE.DoubleSide, env: 0.15, emissive: 0xffe2b0, emissiveMap: T.awning, emissiveIntensity: 0.5 });
M.valance = std({ map: T.valance, roughness: 0.95, side: THREE.DoubleSide, alphaTest: 0.5, env: 0.15, emissive: 0xffe2b0, emissiveMap: T.valance, emissiveIntensity: 0.5 });
M.wicker = std({ map: T.wicker, roughness: 0.75, env: 0.35 });
M.cushTan = std({ color: 0xc2a678, roughness: 1, env: 0.15 });
M.cushCoral = std({ color: 0xe0765a, roughness: 1, env: 0.15 });
M.cushMaroon = std({ color: 0x5a2c22, roughness: 1, env: 0.15 });
M.cushPink = std({ color: 0xd98a86, roughness: 1, env: 0.15 });
M.cushBlue = std({ color: 0x24449a, roughness: 1, env: 0.15 });
M.pot = std({ color: 0x5a3a1c, roughness: 0.18, env: 1.0 });
M.potDark = std({ color: 0x1c1c1e, roughness: 0.3, env: 0.8 });
M.soil = std({ color: 0x2a2018, roughness: 1, env: 0.1 });
M.trunk = std({ color: 0x5a4630, roughness: 1, env: 0.1 });
M.frond = std({ map: T.frond, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8, env: 0.2 });
M.strap = std({ map: T.strap, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, env: 0.3 });
M.leafGreen = std({ color: 0x4f7a34, roughness: 0.7, side: THREE.DoubleSide, env: 0.2 });
M.slate = std({ map: T.slate, roughness: 0.8, env: 0.3 });
M.tracery = std({ map: T.tracery, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1, env: 0.2 });
M.herring = std({ map: T.herring, roughness: 1, env: 0.05 });
M.herringSide = std({ map: T.herringSide, roughness: 1, env: 0.05 });
M.hearth = std({ map: T.hearth, roughness: 0.9, env: 0.15 });
M.rose = std({ color: 0xfbf8ea, roughness: 0.8, env: 0.2 });
M.orchid = std({ color: 0xe8862a, roughness: 0.7, env: 0.2 });

// art
const art = (t) => std({ map: t, roughness: 0.5, env: 0.3 });
M.portrait = art(T.portrait); M.bwPhoto = art(T.bwPhoto);
M.artPurple = art(T.artPurple); M.artTeal = art(T.artTeal); M.artNight = art(T.artNight);
M.prints = T.prints.map(art); M.notice = art(T.notice); M.badge = art(T.badge);
M.walnut = std({ color: 0x6e3719, roughness: 0.32, env: 0.6 });
M.walnutTop = phys({ color: 0x643218, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.0 });
M.tableGlass = std({ color: 0xa8c4bc, roughness: 0.04, transparent: true, opacity: 0.14, depthWrite: false, env: 0.5 });
M.frameBlack = std({ color: 0x15120f, roughness: 0.4, env: 0.5 });
M.frameSilver = std({ color: 0xc9c9c9, roughness: 0.3, metalness: 0.9, env: 1.0 });
M.mat = std({ color: 0xf2eee2, roughness: 0.9, env: 0.2 });
