// The ground of the archipelago in the diorama look of the short's cat village (2026-11-29, out/diorama): one map pixel to one,
// every pixel classified from a smoothed land field: a pale sea that deepens away from the coast in a smooth blend, coasts cut
// smooth instead of stepping by tile, a warm cliff under the front edges with soft foam at its foot, a sandy rim, flat bright
// grass, pale paving for roads and plots, wooden bridges and piers, and round trees. (Before: chunky dithered pixels.)
// Waves are not painted in: they come back as a list for drawWaves(), which moves them every frame.
import { slotAt, dockOf, bridgeTiles } from './isles.js';

const K = 1;                                   // map pixels per ground pixel
const CLIFF = 20;                              // cliff height in ground pixels
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  deep: hex('#7fd3f2'), mid: hex('#8fdcf4'), shal: hex('#a6e8f7'), shore: hex('#c4f2f9'), foam: hex('#f4fcff'),
  grass: hex('#9ee08a'), grass2: hex('#96da82'), wild: hex('#b3e3a0'), rim: hex('#b8ee9e'),
  sand: hex('#f6e2a8'), sand2: hex('#f6e2a8'), wet: hex('#ecd394'),
  road: hex('#efe9de'), roadE: hex('#dcd3c3'), pave: hex('#f4efe6'), pave2: hex('#ece5d8'),
  wood: hex('#d9a066'), wood2: hex('#bf8550'), rail: hex('#9a6a40'), post: hex('#8a5c38'), woodShade: hex('#6cc0de'),
  soil: hex('#e8b27a'), soil2: hex('#dda26a'), rock: hex('#d49860'), rock2: hex('#c98c56'), cliffD: hex('#f6e2a8'),
};
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** The sea's colour at a distance from land (tiles): a smooth blend shore → shallow → open → deep, no bands. */
function seaBlend(dd) { const st = [[.3, C.shore], [1.3, C.shal], [2.8, C.mid], [4.6, C.deep]];
  if (dd <= st[0][0]) return C.shore; for (let i = 1; i < st.length; i++) if (dd < st[i][0]) return mixC(st[i - 1][1], st[i][1], (dd - st[i - 1][0]) / (st[i][0] - st[i - 1][0])); return C.deep; }
const SEA = Array.from({ length: 257 }, (_, k) => seaBlend(k / 256 * 5));   // looked up per pixel, not blended
const seaAt = (dd) => SEA[Math.max(0, Math.min(256, Math.round(dd / 5 * 256)))];
const last = { sig: '', canvas: null };
const GREENS = [['#5aae4a', '#8fd65e'], ['#4fa04a', '#7ccb5a'], ['#3f9a62', '#6cc485'], ['#73b048', '#a2d65a']];

function hash(x, z) { let h = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; }
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash(xi, zi), b = hash(xi + 1, zi), c = hash(xi, zi + 1), d = hash(xi + 1, zi + 1);
  return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz;
}

/**
 * Paint the whole map's ground. world: from makeIsles; taken: Set of 'x,z' plot tiles; avoid: Set of 'x,z' tiles that stay clear of trees
 * (power and water). Returns a canvas the size of the map, with .waves for drawWaves().
 */
export function paintGround(world, pr, { taken = new Set(), avoid = new Set() } = {}) {
  const W = world.w, D = world.d, HW = Math.ceil(pr.width / K), HH = Math.ceil(pr.height / K);
  // ---------- tile grids ----------
  const slot = new Int8Array(W * D), woodG = new Uint8Array(W * D), takenG = new Uint8Array(W * D);
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { slot[z * W + x] = slotAt(x, z); if (world.isBridge(x, z)) woodG[z * W + x] = 1; }
  const inW = (x, z) => x >= 0 && z >= 0 && x < W && z < D, at = (x, z) => (inW(x, z) ? slot[z * W + x] : 0);
  const setWood = ([x, z]) => { if (inW(x, z)) woodG[z * W + x] = 1; };
  for (const s of world.joined) dockOf(s).pier.forEach(setWood);
  for (const [id, h] of world.bridges) { if (h.a && h.b) continue; const [a, b] = id.split('-').map(Number), t = bridgeTiles(a, b), half = Math.ceil(t.length / 2);
    (h.a ? t.slice(0, half) : h.b ? t.slice(t.length - half) : []).forEach(setWood); }
  for (const k of taken) { const [x, z] = k.split(',').map(Number); if (inW(x, z)) takenG[z * W + x] = 1; }
  // the map asks again every few seconds: when nothing the ground shows has changed, the last picture is reused
  let h = 2166136261; const mix = (v) => { h = Math.imul(h ^ v, 16777619); };
  for (let k = 0; k < W * D; k++) { mix(slot[k]); mix(woodG[k] | takenG[k] << 1); }
  for (const s2 of [...world.joined].sort()) mix(s2); for (const k of [...avoid].sort()) for (let q = 0; q < k.length; q++) mix(k.charCodeAt(q));
  const sig = [h, W, D, pr.width, pr.height].join(':'); if (last.sig === sig) return last.canvas;
  const dist = new Float32Array(W * D);   // distance to land in tiles, up to 6
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) { if (slot[z * W + x]) continue; let r = 6;
    for (let dz = -6; dz <= 6; dz++) for (let dx = -6; dx <= 6; dx++) if (at(x + dx, z + dz)) r = Math.min(r, Math.hypot(dx, dz) * .85 + .15);
    dist[z * W + x] = r; }
  const bil = (f, u, v) => { const x0 = Math.floor(u - .5), z0 = Math.floor(v - .5), tx = u - .5 - x0, tz = v - .5 - z0;
    return f(x0, z0) * (1 - tx) * (1 - tz) + f(x0 + 1, z0) * tx * (1 - tz) + f(x0, z0 + 1) * (1 - tx) * tz + f(x0 + 1, z0 + 1) * tx * tz; };
  const landF = (x, z) => (at(x, z) ? 1 : 0), distF = (x, z) => (inW(x, z) ? dist[z * W + x] : 6);
  const slotNear = (u, v) => { const x = Math.floor(u), z = Math.floor(v); let s = at(x, z); for (let r = 1; !s && r <= 1; r++) for (let dz = -r; dz <= r && !s; dz++) for (let dx = -r; dx <= r && !s; dx++) s = at(x + dx, z + dz); return s; };

  // ---------- pixels ----------
  const c2 = document.createElement('canvas'); c2.width = HW; c2.height = HH; const g2 = c2.getContext('2d');
  const img = g2.createImageData(HW, HH), d = img.data, kind = new Uint8Array(HW * HH), lv = new Float32Array(HW * HH), dv = new Float32Array(HW * HH);
  const put = (i, col) => { d[i * 4] = col[0]; d[i * 4 + 1] = col[1]; d[i * 4 + 2] = col[2]; d[i * 4 + 3] = 255; };
  const WATER = 0, LAND = 1, CL = 2, FOAM = 3, WOOD = 4;
  // open sea far from any land or plank is one flat colour: no field to work out there (a pixel per map pixel is four times the work it was)
  const nearLand = new Uint8Array(W * D); for (let k = 0; k < W * D; k++) nearLand[k] = slot[k] || woodG[k] || dist[k] < 5.5 ? 1 : 0;
  const far = new Uint8Array(HW * HH), box = [HW, HH, 0, 0];   // box: the part that is not open sea (edges are smoothed only there)
  const uv = (sx, sy) => { const a = (sx - pr.ox) / 20, b2 = (sy - pr.oy) / 10; UV[0] = (a + b2) / 2; UV[1] = (b2 - a) / 2; return UV; }, UV = [0, 0];   // pr.inv without a new array per pixel
  // the two smooth fields (land, distance to land) are worked out every other pixel and blended between: they change slowly
  const CW = (HW >> 1) + 2, CH = (HH >> 1) + 2, lc = new Float32Array(CW * CH), dc = new Float32Array(CW * CH);
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) { const [u, v] = uv(cx * 2 * K + K / 2, cy * 2 * K + K / 2), tx = Math.floor(u), tz = Math.floor(v), j = cy * CW + cx;
    if (!inW(tx, tz) || !nearLand[tz * W + tx]) { lc[j] = 0; dc[j] = 6; continue; }
    lc[j] = bil(landF, u, v) + (vnoise(u * 1.7, v * 1.7) - .5) * .32; dc[j] = bil(distF, u, v) + (vnoise(u * .9 + 40, v * .9) - .5) * .7; }
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
    const A = (x * K + K / 2 - pr.ox) / 20, B = (y * K + K / 2 - pr.oy) / 10, u = (A + B) / 2, v = (B - A) / 2, i = y * HW + x;   // pr.inv, inline (seven million pixels)
    const tx = Math.floor(u), tz = Math.floor(v);
    if (tx < 0 || tz < 0 || tx >= W || tz >= D || !nearLand[tz * W + tx]) { far[i] = 1; lv[i] = 0; dv[i] = 6; continue; }
    if (x < box[0]) box[0] = x; if (x > box[2]) box[2] = x; if (y < box[1]) box[1] = y; if (y > box[3]) box[3] = y;
    const cx = x >> 1, cy = y >> 1, fx = (x & 1) / 2, fy = (y & 1) / 2, j = cy * CW + cx;
    lv[i] = (lc[j] * (1 - fx) + lc[j + 1] * fx) * (1 - fy) + (lc[j + CW] * (1 - fx) + lc[j + CW + 1] * fx) * fy;
    dv[i] = (dc[j] * (1 - fx) + dc[j + 1] * fx) * (1 - fy) + (dc[j + CW] * (1 - fx) + dc[j + CW + 1] * fx) * fy;
  }
  for (let y = 0; y < HH; y++) for (let x = 0; x < HW; x++) {
    const i = y * HW + x, l = lv[i];   // no dither: flat colours
    if (far[i]) { put(i, C.deep); continue; }
    const A = (x * K + K / 2 - pr.ox) / 20, B = (y * K + K / 2 - pr.oy) / 10, u = (A + B) / 2, v = (B - A) / 2, tx = Math.floor(u), tz = Math.floor(v), ti = inW(tx, tz) ? tz * W + tx : -1;
    if (l <= .5 && ti >= 0 && woodG[ti]) {   // planks across the walk, a dark seam every quarter tile
      // a walk along x or z: planks across it, a rail along each side
      const alongX = world.isRoad(tx - 1, tz) || world.isRoad(tx + 1, tz) || (woodG[ti - 1] && woodG[ti + 1]) || (inW(tx - 1, tz) && woodG[ti - 1] && !(inW(tx, tz - 1) && woodG[ti - W]));
      const along = alongX ? u : v, side = alongX ? v - tz : u - tx, f = (along * 4) % 1;
      put(i, side < .12 || side > .88 ? C.rail : side < .2 || side > .8 ? C.wood2 : f < .18 ? C.wood2 : C.wood); kind[i] = WOOD; continue;
    }
    if (l > .5) {
      const s = slotNear(u, v), joined = world.joined.has(s);
      if (l < .74) put(i, l < .56 ? C.wet : C.sand);
      else if (joined && ti >= 0 && world.isRoad(tx, tz)) { const fx = u - tx, fz = v - tz; put(i, fx < .08 || fx > .92 || fz < .08 || fz > .92 ? C.roadE : C.road); }
      else if (ti >= 0 && takenG[ti]) put(i, ((Math.floor(u * 2) + Math.floor(v * 2)) & 1) ? C.pave2 : C.pave);
      else put(i, !joined ? C.wild : vnoise(u * 1.1, v * 1.1) > .7 ? C.grass2 : C.grass);
      if (y < HH - 3 && (lv[i + HW] <= .5 || lv[i + HW * 3] <= .5)) put(i, l < .74 ? C.sand : C.rim);   // the lit lip of the front edge
      kind[i] = LAND; continue;
    }
    put(i, seaAt(dv[i]));
  }
  // cliffs hang under every front edge: a dark lip, soil, rock, a ragged foot, then broken foam where they meet the sea
  for (let x = 0; x < HW; x++) {
    let q = -1;   // ground pixels since the last land pixel in this column (-1: none above)
    const hcol = CLIFF - 3 + Math.round(vnoise(x * .06, 3) * 6);
    for (let y = 0; y < HH; y++) { const i = y * HW + x;
      if (kind[i] === LAND) { q = 0; continue; }
      if (q < 0 || kind[i] === WOOD) { q = -1; continue; }
      if (q < hcol) { const t = q / hcol;
        put(i, q < 2 ? C.cliffD : mixC(C.soil, C.rock2, t)); kind[i] = CL; }   // the sandy rim, then the warm cliff darkening to its foot
      else if (q < hcol + 4 + Math.round(vnoise(x * .08, 11) * 3)) { put(i, C.foam); kind[i] = FOAM; }   // soft foam where it meets the sea
      else if (q < hcol + 9) { put(i, mixC(C.foam, seaAt(dv[i]), (q - hcol - 3) / 6)); }
      else { q = -1; continue; }
      q++;
    }
  }
  for (let y = 1; y < HH - 2; y++) for (let x = 0; x < HW; x++) { const i = y * HW + x; if (kind[i] !== WATER) continue;
    if (kind[i + HW] === LAND || kind[i + HW * 2] === LAND) put(i, C.foam); else if (y < HH - 4 && (kind[i + HW * 3] === LAND || kind[i + HW * 4] === LAND)) put(i, mixC(C.foam, seaAt(dv[i]), .5));   // foam along the back edges
    else if (kind[i - HW] === WOOD || kind[i - HW * 2] === WOOD) { put(i, C.woodShade); if (x % 24 < 3 && kind[i - HW] === WOOD) for (let q = 0; q < 8 && y + q < HH; q++) { const j = i + q * HW; if (kind[j] === WATER) put(j, q < 6 ? C.post : C.foam); } } }   // a bridge's shadow on the water, and its posts every few planks
  smoothEdges(d, HW, HH, box, far);
  g2.putImageData(img, 0, 0);

  // ---------- trees and bushes on the free land of joined islands ----------
  const P = (x, z) => { const [a, b2] = pr.P(x, z); return [a / K, b2 / K]; };
  const near = (x, z) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].some(([a, b2]) => inW(x + a, z + b2) && takenG[(z + b2) * W + x + a]);
  const docks = new Set(); for (const s of world.joined) { const dk = dockOf(s); docks.add(dk.road.join(',')); }
  for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const s = slot[z * W + x]; if (!s || !world.joined.has(s) || world.isRoad(x, z) || takenG[z * W + x] || avoid.has(x + ',' + z) || docks.has(x + ',' + z)) continue;
    if (!at(x + 1, z) || !at(x - 1, z) || !at(x, z + 1) || !at(x, z - 1)) continue;   // not on the beach
    const r = hash(x * 7 + 3, z * 13 + 1), [px, py] = P(x + .5, z + .5), j = (k) => (hash(x + k, z * 3 + k) - .5);
    if (near(x, z) && r < .5) bush(g2, px + j(1) * 10, py, 6 + hash(x, z + 9) * 2.8, '#6fcf6a', '#8fe07e', r < .18 ? '#ff9fc4' : r < .3 ? '#ffe27a' : null);
    else if (!near(x, z) && r < .3) tree(g2, px + j(2) * 12, py + j(3) * 4, (k) => hash(x * 31 + k, z * 17 + k));
  }

  // ---------- waves: short arcs on open water, on a jittered grid (drawn and moved by drawWaves) ----------
  const waves = [];
  for (let gy = 0; gy < HH; gy += 48) for (let gx = 0; gx < HW; gx += 80) {
    const x = gx + Math.floor(hash(gx, gy) * 68), y = gy + Math.floor(hash(gy, gx) * 36);
    if (x >= HW - 12 || y >= HH - 4 || kind[y * HW + x] !== WATER || dv[y * HW + x] < 2.6) continue;
    waves.push(x * K, y * K, hash(x, y));
  }

  const c = document.createElement('canvas'); c.width = pr.width; c.height = pr.height; const g = c.getContext('2d');
  g.drawImage(c2, 0, 0, HW * K, HH * K);
  c.waves = new Float32Array(waves);
  last.sig = sig; last.canvas = c;
  return c;
}

/** Soften the steps where two colours meet (coast, cliff, foam, road edges): each pixel on a colour change takes the mean of its
 *  3×3 neighbourhood. Zoomed in, a one-pixel step of the map grew into a visible stair; this reads as a smooth edge (2026-11-29). */
function smoothEdges(d, W, H, [x0, y0, x1, y1], far) {
  const src = new Uint8ClampedArray(d), diff = (i, j) => src[i] !== src[j] || src[i + 1] !== src[j + 1] || src[i + 2] !== src[j + 2];
  for (let y = Math.max(1, y0 - 40); y < Math.min(H - 1, y1 + 40); y++) for (let x = Math.max(1, x0 - 2); x < Math.min(W - 1, x1 + 2); x++) { if (far[y * W + x]) continue; const i = (y * W + x) * 4;   // (40 rows below: the cliffs and their foam)
    if (!diff(i, i + 4) && !diff(i, i - 4) && !diff(i, i + W * 4) && !diff(i, i - W * 4)) continue;
    for (let c = 0; c < 3; c++) { let t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) t += src[i + (dy * W + dx) * 4 + c]; d[i + c] = t / 9; } }
}
function bush(g, x, y, r, c1, c2, c3) {   // a round shrub: a shadow side, the body, a lit top, a few flowers
  g.fillStyle = 'rgba(40,110,70,.22)'; g.beginPath(); g.ellipse(x + r * .35, y + r * .45, r * 1.05, r * .5, 0, 0, 7); g.fill();
  g.fillStyle = '#5cbf5a'; g.beginPath(); g.ellipse(x, y, r, r * .85, 0, 0, 7); g.fill();
  g.fillStyle = c1; g.beginPath(); g.ellipse(x - r * .12, y - r * .12, r * .85, r * .7, 0, 0, 7); g.fill();
  g.fillStyle = c2; g.beginPath(); g.ellipse(x - r * .35, y - r * .35, r * .45, r * .35, 0, 0, 7); g.fill();
  if (c3) { g.fillStyle = c3; for (const [dx, dy] of [[-r * .4, 0], [r * .35, -r * .2], [0, r * .35]]) { g.beginPath(); g.arc(x + dx, y + dy, Math.max(1, r * .16), 0, 7); g.fill(); } }
}
/** A round tree as in the short's village: a short trunk and three balls of leaves in three greens, with a soft shadow. */
function tree(g, x, y, rnd) {
  const s = (.8 + rnd(3) * .5) * 1.15, [c1, c2, c3] = [['#6fcf6a', '#8fe07e', '#5cbf5a'], ['#62c46a', '#86da82', '#4fb25a'], ['#7ad46a', '#9be887', '#64c25a']][Math.floor(rnd(2) * 3)];
  g.fillStyle = 'rgba(40,110,70,.22)'; g.beginPath(); g.ellipse(x + 5 * s, y + 1, 10 * s, 4 * s, 0, 0, 7); g.fill();
  g.fillStyle = '#a8703e'; g.fillRect(x - 1.2 * s, y - 9 * s, 2.4 * s, 9 * s);
  for (const [dx, dy, r, c] of [[0, -14, 8, c1], [-4, -12, 5.5, c3], [3.5, -17, 5.5, c2]]) { g.fillStyle = c; g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.arc(x + 1.5 * s, y - 18 * s, 2.4 * s, 0, 7); g.fill();
}

/** The waves, moved: each arc drifts a ground pixel side to side and shows for part of its own cycle (t in seconds).
 *  view: [x0, y0, x1, y1] in map pixels; only the waves on screen are drawn (they cost a frame's time over the whole map). */
export function drawWaves(g, waves, t, view = null) {   // soft white ripples on the pale sea
  if (!waves?.length) return;
  const [vx0, vy0, vx1, vy1] = view ?? [-Infinity, -Infinity, Infinity, Infinity];
  g.save(); g.lineCap = 'round'; g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath();
  for (let i = 0; i < waves.length; i += 3) { const s = waves[i + 2];
    if (waves[i] < vx0 - 24 || waves[i] > vx1 || waves[i + 1] < vy0 - 8 || waves[i + 1] > vy1) continue;
    if (Math.sin(t * .55 + s * 40) < -.25) continue;
    const x = waves[i] + Math.sin(t * .9 + s * 6.28) * 3, y = waves[i + 1];
    g.moveTo(x, y + 2); g.quadraticCurveTo(x + 6, y - 2, x + 12, y + 2); }
  g.stroke(); g.restore();
}
