// Small voxel props on the map in the diorama look (2026-11-29 "발전소도 복셀로"): the power plant's lamp board, the water tank and
// the boats, built from voxels and rendered like the buildings (render.js renderVoxels diorama: the short's light, a soft shadow,
// smoothed edges). Each look is rendered once and kept: a board with so many lamps lit, a tank at a water level, a boat with so
// many guests aboard. Drawn at the map's scale from a picture twice as fine (as mapview draws the buildings).
import { renderVoxels } from '../v2/render.js';

const HI = 2, VPT = 8;   // eight voxels to a tile (the lamp board: ten, finer)
const cache = new Map();
function cached(key, make, vpt = VPT) {
  let c = cache.get(key);
  if (c) { cache.delete(key); cache.set(key, c); return c; }
  try { c = renderVoxels(make(), { k: 40 / Math.SQRT2 / vpt * HI, unit: 1 / vpt, diorama: true }); } catch { return null; }
  cache.set(key, c); if (cache.size > 80) cache.delete(cache.keys().next().value); return c;
}
/** Draw a prop picture with its ground origin at map point (x, y). */
function put(g, pic, x, y) { if (!pic) return; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(pic, x - pic.anchor.x / HI, y - pic.anchor.y / HI, pic.width / HI, pic.height / HI); }
/** The height in map pixels of n voxels standing up (for marks drawn over a prop). */
export const voxH = (n, vpt = VPT) => n * 40 / Math.SQRT2 / vpt * Math.cos(Math.PI / 6);

// ---------- the power plant: a lamp board under a little roof, one bulb per unit of power, lit = power left ----------
// one-voxel bulbs two apart, up to eight a row, at ten voxels to a tile: a board of forty is under two tiles wide and one tall
export const BOARD = { per: (cap) => Math.min(8, Math.max(2, Math.ceil(Math.sqrt(cap * 1.6)))), lift: 4, vpt: 10 };
function boardVox(cap, lit, dimFrom) {
  const per = BOARD.per(cap), rows = Math.ceil(cap / per), BW = per * 2 + 1, BH = rows * 2 + 1, x0 = -Math.floor(BW / 2), x1 = x0 + BW - 1, lift = BOARD.lift, v = [];
  for (const px of [x0 + 1, x1 - 1]) for (let y = 0; y < lift; y++) v.push([px, y, 0, '#9a6a40']);   // two posts
  for (let x = x0; x <= x1; x++) for (let y = lift; y < lift + BH; y++) { const edge = x === x0 || x === x1 || y === lift || y === lift + BH - 1; v.push([x, y, 0, edge ? '#a8703e' : '#d9a066']); }
  for (let x = x0 - 1; x <= x1 + 1; x++) for (let z = -1; z <= 1; z++) v.push([x, lift + BH, z, z === 1 ? '#e05a48' : '#c94a3a']);   // a little red roof
  for (let i = 0; i < cap; i++) { const r = Math.floor(i / per), c = i % per, bx = x0 + 1 + c * 2, by = lift + BH - 2 - r * 2, on = i < lit, dim = on && i >= dimFrom;
    v.push(on && !dim ? [bx, by, 1, '#ffd84a', true] : [bx, by, 1, !on ? '#5a3a22' : '#c9a46a']); }   // a lit bulb glows (its own colour in any light)
  return v;
}
/** The lamp board at map point (x, y): cap lamps, `lit` of them lit, those from dimFrom on shown dim (about to be used). */
export function drawBoard(g, x, y, cap, lit, dimFrom = Infinity) {
  const d = Math.min(dimFrom, lit); put(g, cached(`board:${cap}:${lit}:${d}`, () => boardVox(cap, lit, d), BOARD.vpt), x, y);
}
/** Map pixels from the ground to the top of the board's roof. */
export const boardTop = (cap) => voxH(BOARD.lift + Math.ceil(cap / BOARD.per(cap)) * 2 + 2, BOARD.vpt);

// ---------- the water tank: a wooden barrel with two hoops and a glass strip in front, its water the water left ----------
function tankVox(level) {   // level: 0–8 voxels of water
  const v = [], H = 9;
  for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) { const r = Math.hypot(x + .5, z + .5); if (r > 3.9) continue;
    for (let y = 0; y < H; y++) { const shell = r > 2.6; if (!shell && y < H - 1) continue;
      const glass = z === 3 && (x === -1 || x === 0) && y >= 1 && y < H - 1;
      v.push([x, y, z, glass ? (y - 1 < level ? '#5fb6e0' : '#2f5a7a') : y === H - 1 && !shell ? '#e8b880' : y === 2 || y === 6 ? '#7a5238' : (x + z) & 1 ? '#c98a4e' : '#b97f4a']); } }
  return v;
}
export function drawTank(g, x, y, f) { const level = Math.max(0, Math.min(7, Math.round(f * 7))); put(g, cached(`tank:${level}`, () => tankVox(level)), x, y); }
export const tankTop = () => voxH(9);

// ---------- boats: a hull, a mast and a sail; guests aboard while coming in ----------
const GUEST = ['#e2432f', '#3d9ee0', '#ffc94a', '#4fbf7a', '#a07ad0', '#ff9a62', '#ff8fa3'];
function boatVox(n, big) {
  const v = [], L = big ? 10 : 6, Wd = big ? 3 : 2;
  for (let x = -L; x <= L; x++) for (let z = -Wd; z <= Wd; z++) { const taper = Math.abs(x) > L - 2 ? Math.abs(x) - (L - 2) : 0; if (Math.abs(z) > Wd - taper) continue;
    v.push([x, 0, z, '#8a5634']); v.push([x, 1, z, Math.abs(z) === Wd - taper || Math.abs(x) >= L - 1 ? (big ? '#e2432f' : '#c98a4e') : '#d9a066']); }
  const masts = big ? [-4, 4] : [0];
  for (const mx of masts) { const H = big ? 16 : 13; for (let y = 2; y < 2 + H; y++) v.push([mx, y, 0, '#6b4026']);
    for (let y = 5; y < 2 + H - 1; y++) { const w = Math.round((y - 4) * (big ? .5 : .55)); for (let dx = 1; dx <= w; dx++) v.push([mx + dx, y, 0, '#f6f2e8']); }   // a triangle sail beside the mast
    v.push([mx, 2 + H, 0, '#e2432f'], [mx + 1, 2 + H, 0, '#e2432f'], [mx + 2, 2 + H, 0, '#e2432f']); }
  if (big) for (let k = 0; k <= 8; k++) { const x = -4 + k, y = 16 - Math.round(Math.sin(k / 8 * Math.PI) * 2); v.push([x, y, 1, GUEST[k % GUEST.length]]); }   // bunting between the masts
  for (let k = 0; k < n; k++) { const row = Math.floor(k / (big ? 7 : 5)), col = k % (big ? 7 : 5), x = -L + 3 + col * 2 + (big ? 0 : 0), z = big ? (row ? -1 : 1) : 1, c = GUEST[k % GUEST.length];
    if (masts.includes(x)) continue; v.push([x, 2, z, c], [x, 3, z, '#f5cfa4']); }   // guests: a shirt and a head
  return v;
}
export function drawBoatVox(g, x, y, n, big = false) { const m = Math.min(big ? 14 : 5, n | 0); put(g, cached(`boat:${big ? 1 : 0}:${m}`, () => boatVox(m, big)), x, y); }
