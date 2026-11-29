// Shops that ARE their owner animal (2026-11-29). A box with ears and a small face did not read on the map; real animal buildings
// (Big Duck, Lucy the Elephant, Dog Bark Park Inn, a dachshund warehouse) make the whole mass the animal, and a character shop
// (Sanrio Gift Gate) frames its door with the character. Cute = round shapes and a few big features; the function lives in the body.
//   body: the shop is a sitting round animal; the door in its belly, an awning over it, round windows down the side.
//   head: a short shop storey wearing a giant head as its upper floor and roof; paws hang over the awning.
//   hug:  an ordinary small shop held from behind by a giant animal: its chin on the roof, its arms round the front corners.
// The face and ears look at the camera (the corner between the front and the side): straight on the front, the map saw them edge on.
// Voxels: x right, y up, z toward the street (+z front, +x the side the map shows). About 33 × 31 voxels on the ground.
import { animalOf } from './animals.js';

// Q: fine voxels per design unit. The builders below speak design units (about 33 across); round masses are cut from fine voxels
// (2026-11-29 "복셀 해상도를 올려서": at Q 1 the eyes were two or three voxels and smeared on the map).
function grid(Q = 1) {
  const m = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  const putF = (X, Y, Z, c) => { if (c) m.set(key(X, Y, Z), [X, Y, Z, c]); else m.delete(key(X, Y, Z)); };
  const hasF = (X, Y, Z) => m.has(key(X, Y, Z));
  // one design voxel = a Q×Q×Q block
  const put = (x, y, z, c) => { const X = Math.round(x) * Q, Y = Math.round(y) * Q, Z = Math.round(z) * Q; for (let a = 0; a < Q; a++) for (let b = 0; b < Q; b++) for (let d = 0; d < Q; d++) putF(X + a, Y + b, Z + d, c); };
  const ball = (cx, cy, cz, rx, ry, rz, c) => {
    for (let X = Math.floor((cx - rx) * Q); X <= Math.ceil((cx + rx) * Q); X++) for (let Y = Math.floor((cy - ry) * Q); Y <= Math.ceil((cy + ry) * Q); Y++) for (let Z = Math.floor((cz - rz) * Q); Z <= Math.ceil((cz + rz) * Q); Z++) {
      const x = (X + .5) / Q, y = (Y + .5) / Q, z = (Z + .5) / Q;
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1) putF(X, Y, Z, typeof c === 'function' ? c(x - .5, y - .5, z - .5) : c); } };
  const box = (x0, y0, z0, x1, y1, z1, c) => { for (let X = x0 * Q; X < (x1 + 1) * Q; X++) for (let Y = y0 * Q; Y < (y1 + 1) * Q; Y++) for (let Z = z0 * Q; Z < (z1 + 1) * Q; Z++) putF(X, Y, Z, typeof c === 'function' ? c(X / Q, Y / Q, Z / Q) : c); };
  const has = (x, y, z) => hasF(Math.round(x) * Q + (Q >> 1), Math.round(y) * Q + (Q >> 1), Math.round(z) * Q + (Q >> 1));
  const front = (x, y) => { for (let z = 60; z > -30; z--) if (has(x, y, z)) return z; return null; };
  const side = (y, z) => { for (let x = 60; x > -30; x--) if (has(x, y, z)) return x; return null; };
  const face = (x, y, c, out = 0) => { const z = front(x, y); if (z !== null) put(x, y, z + out, c); };
  const sideFace = (y, z, c, out = 0) => { const x = side(y, z); if (x !== null) put(x + out, y, z, c); };
  // toward the camera: u along the screen's right from a centre (cx, cz), d toward the camera
  let C = [0, 0]; const R = Math.SQRT1_2;
  const centre = (cx, cz) => { C = [cx, cz]; };
  const at = (u, d = 0) => [C[0] + u * R + d * R, C[1] - u * R + d * R];
  /** The surface point toward the camera at (u, y), in design units, or null. */
  const hit = (u, y) => { let x = C[0] + u * R + 40 * R, z = C[1] - u * R + 40 * R;
    for (let i = 0; i < 400; i++) { if (hasF(Math.floor(x * Q), Math.floor(y * Q), Math.floor(z * Q))) return [x, y, z]; x -= R / Q / 2; z -= R / Q / 2; } return null; };
  /** A round lump on the surface toward the camera: rx across, ry up, sunk `lift` (negative) or raised out of the surface. */
  const dot = (u, y, rx, ry, c, lift = 0) => { const p = hit(u, y); if (p) ball(p[0] + lift * R, p[1], p[2] + lift * R, rx, ry, rx, c); };
  // only the voxels that can be seen (one face open to the air): a fine solid animal is mostly inside, and the renderer pays per voxel
  const list = () => { const out = []; for (const q of m.values()) { const [X, Y, Z] = q; if (!hasF(X + 1, Y, Z) || !hasF(X - 1, Y, Z) || !hasF(X, Y + 1, Z) || !hasF(X, Y - 1, Z) || !hasF(X, Y, Z + 1) || !hasF(X, Y, Z - 1)) out.push(q); } return out; };
  return { put, ball, box, has, front, side, face, sideFace, centre, at, hit, dot, Q, list };
}
const shade = (hex, k) => { const n = parseInt(String(hex).slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))).toString(16).padStart(2, '0'); return '#' + f(n >> 16) + f(n >> 8 & 255) + f(n & 255); };
const INK = '#1f1a1c', WHITE = '#ffffff', BLUSH = '#ff9fb2', WOODL = '#c98a4e', DOOR = '#5a3b28', GLASS = '#9fd6f0', STONE = '#c9c2b6';
const towardCam = (x, z, cx, cz) => ((x + .5 - cx) + (z + .5 - cz)) * Math.SQRT1_2;   // how far a voxel lies toward the camera
const lookOf = (key) => { const a = animalOf(key) ?? animalOf('cat'); return { ...a, faceC: a.face ?? a.belly, inner: a.inner ?? shade(a.body, .8), ex: new Set(a.extra ?? []) }; };
/** The body colour at a point, with the coat's pattern: calico patches in big soft blocks, siamese points on the ears' and the face's edges. */
const coat = (a, x, y, z) => { if (a.pattern === 'calico') { let q = (Math.floor(x / 5) * 73856093) ^ (Math.floor(y / 5) * 19349663) ^ (Math.floor(z / 5) * 83492791); q = Math.imul(q ^ (q >>> 13), 1274126177); const n = (q >>> 0) % 6; return n < 2 ? '#f0a050' : n === 2 ? '#3a3238' : a.body; }
  if (a.pattern === 'spots') { let q = (Math.floor(x / 3) * 73856093) ^ (Math.floor(y / 3) * 19349663) ^ (Math.floor(z / 3) * 83492791); q = Math.imul(q ^ (q >>> 13), 1274126177); return (q >>> 0) % 5 === 0 ? '#2a2630' : a.body; }
  return a.body; };

function ears(v, a, cx, y0, cz, s, spread) {
  v.centre(cx, cz);
  const h = Math.round(7 * s), w = 3.6 * s;
  for (const k of [-1, 1]) {
    const [ex, ez] = v.at(k * spread, 0);
    if (a.ears === 'point') for (let i = 0; i <= h; i++) { const r = w * (1 - i / (h + 1)); v.ball(ex + k * i * .2, y0 + i, ez - k * i * .2, Math.max(.6, r), .6, Math.max(.6, r), (x, y, z) => (towardCam(x, z, ex, ez) > r * .2 && i < h * .75 && r > 1.4) ? a.inner : a.body); }
    else if (a.ears === 'flop') v.ball(ex + k * 2 * s, y0 - 2 * s, ez - k * 2 * s, 2.6 * s, 4.6 * s, 2.6 * s, a.inner);
    else if (a.ears === 'round') { v.ball(ex, y0 + 1, ez, 3.4 * s, 3.4 * s, 2.2 * s, a.body); const [ix, iz] = v.at(k * spread, 1.2); v.ball(ix, y0 + 1, iz, 1.9 * s, 1.9 * s, 1.2, a.inner); }
    else if (a.ears === 'long') { v.ball(ex, y0 + 5 * s, ez, 1.9 * s, 6.5 * s, 1.6 * s, a.body); const [ix, iz] = v.at(k * spread, .9); v.ball(ix, y0 + 5 * s, iz, 1, 5 * s, 1, a.inner); }
    else if (a.ears === 'tiny') v.ball(ex, y0, ez, 1.7 * s, 1.7 * s, 1.7 * s, a.body);
  }
  if (a.ex.has('eyestop')) for (const k of [-1, 1]) {   // a frog's eyes ARE the top of its head
    const [ex, ez] = v.at(k * spread * .9, 2); v.ball(ex, y0 + 1, ez, 4.2 * s, 4.2 * s, 4.2 * s, a.body);
    const [wx, wz] = v.at(k * spread * .9, 2 + 3.4 * s); v.ball(wx, y0 + 1.6, wz, 2.9 * s, 2.9 * s, 2.9 * s, WHITE);
    const [px, pz] = v.at(k * spread * .9, 2 + 5.2 * s); v.ball(px, y0 + 1.6, pz, 1.5 * s, 1.9 * s, 1.5 * s, INK);
  }
  if (a.ex.has('spikes')) for (let i = 0; i < 6; i++) { const [sx, sz] = v.at(0, -2 - i * 2.2); v.ball(sx, y0 - i * 1.2, sz, 1.3, 2.4, 1.3, '#ff9a3e'); }
  if (a.ex.has('yuzu')) { v.ball(cx, y0 + 2, cz, 2.6, 2.6, 2.6, '#ffb52e'); v.put(cx, y0 + 5, cz, '#4f8f46'); }
  if (a.ex.has('tuft')) v.ball(cx, y0 + 1, cz, 1.4, 2.4, 1.4, a.body);
}
/** A big cute face toward the camera round (cx, cy, cz): glossy eyes with two sparkles, blush, nose or beak, ω mouth — round lumps on the surface. */
function faceOn(v, a, cx, cy, cz, s, eyeGap = 6) {
  v.centre(cx, cz); const frog = a.ex.has('eyestop');
  if (!frog) for (const k of [-1, 1]) {
    const u0 = k * eyeGap * s;
    if (a.ex.has('mask')) v.dot(u0, cy - .3 * s, 2.7 * s, 3.2 * s, '#2a2a30', -.6);
    v.dot(u0, cy, 1.9 * s, 2.5 * s, a.eye ?? INK, -.2);
    v.dot(u0 - .75 * s, cy + 1 * s, .7 * s, .7 * s, WHITE, .9); v.dot(u0 + .7 * s, cy - 1.1 * s, .4 * s, .4 * s, WHITE, .9);
    if (!a.ex.has('mask')) v.dot(u0 + k * 2.9 * s, cy - 3.3 * s, 1.6 * s, .8 * s, BLUSH, -.35);
  }
  const ny = cy - (frog ? 1 : 2.2) * s;
  if (a.snout === 'beak') { v.dot(0, ny - .3, 2.4 * s, 1.1 * s, a.nose, .8); return; }
  if (frog) { for (let t = -1; t <= 1.001; t += .1) v.dot(t * 6 * s, ny + (t * t - 1) * 1.6 * s, .45 * s, .45 * s, INK, .1); for (const k of [-1, 1]) v.dot(k * 7.5 * s, ny + 1.5 * s, 1.6 * s, .8 * s, BLUSH, -.3); return; }
  if (a.snout === 'muzzle' || a.snout === 'wide') v.dot(0, ny - 1.3 * s, 3.4 * s, 2.4 * s, a.belly, -.9);
  if (a.nose) v.dot(0, ny, 1.1 * s, .75 * s, a.nose, .5);
  for (const k of [-1, 1]) for (let t = 0; t <= 1.001; t += .25) v.dot(k * (.2 + t * 1.8) * s, ny - 1.6 * s + Math.sin(t * Math.PI) * -.6 * s, .32 * s, .32 * s, INK, .3);   // ω
  if (a.ex.has('whiskers')) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) v.dot(k * (4.2 + i * .6) * s, ny - .8 * s + (i % 2) * .4, .25 * s, .25 * s, INK, .3);
}
function tail(v, a, x, y, z, s) {
  const t = a.tail;
  if (t === 'thin' || t === 'curl') for (let i = 0; i < 12; i++) { const ang = i / 11 * Math.PI * (t === 'curl' ? 1.6 : 1); v.ball(x + Math.sin(ang) * 3 * s, y + i * .9 * s, z - Math.cos(ang) * 2, 1.2 * s, 1.2 * s, 1.2 * s, a.body); }
  else if (t === 'fluffy' || t === 'big') v.ball(x, y + 4 * s, z - 1, 3 * s, 6 * s, 3 * s, a.body);
  else if (t === 'puff') v.ball(x, y, z, 2.2 * s, 2.2 * s, 2.2 * s, a.belly);
  else if (t === 'cone') for (let i = 0; i < 9; i++) v.ball(x + i * .9, y - i * .5, z - i * .6, 3 - i * .3, 3 - i * .3, 3 - i * .3, a.body);
  else if (t === 'flat') v.ball(x, y, z - 2, 2.6 * s, 1, 3.6 * s, shade(a.body, .85));
  if (a.ex.has('shell')) v.ball(x - 13, y + 10, z + 4, 12, 7, 11, (xx, yy, zz) => ((xx + yy + zz) % 5 === 0 || (xx * 3 + zz) % 7 === 0) ? '#a8cf78' : '#5e8a3e');
  if (a.ex.has('tentacles')) for (const [tx, tz] of [[x - 22, z + 18], [x - 4, z + 18], [x, z + 6]]) for (let j = 0; j < 8; j++) v.ball(tx + Math.sin(j) * .8, 1 + j * .2, tz, 1.8 - j * .1, 1.2, 1.8 - j * .1, a.body);
  if (a.ex.has('wool')) for (const [wx, wy, wz] of [[x - 20, y + 16, z + 6], [x - 6, y + 18, z + 6], [x - 14, y + 20, z], [x - 22, y + 8, z + 12]]) v.ball(wx, wy, wz, 3.6, 3.6, 3.6, a.belly);
}
// ---- the business: door, awning, a sign board on the side (its picture is stamped by the renderer) ----
function door(v, cx, y0, w = 3, h = 7, out = 1) {
  for (let x = cx - w; x <= cx + w; x++) for (let y = y0; y <= y0 + h; y++) { const arch = y > y0 + h - 2 && Math.abs(x - cx) > w - 1; if (!arch) v.face(x, y, Math.abs(x - cx) === w || y === y0 + h ? WOODL : DOOR, out); }
  v.face(cx + w - 1, y0 + 3, '#ffd23a', out + 1);
}
function awning(v, cx, y, w, z, cols, depth = 3) { for (let x = cx - w; x <= cx + w; x++) for (let d = 0; d < depth; d++) v.put(x, y - Math.floor(d / 2), z + d, cols[((x - cx + 40) >> 1) % 2]); }
function board(v, x, y, z, bg) { v.box(x, y - 3, z - 3, x, y + 3, z + 3, bg); v.box(x, y - 4, z - 4, x, y - 4, z + 4, WOODL); v.box(x, y + 4, z - 4, x, y + 4, z + 4, WOODL); return { x: x + .5, y: y + .5, z: z + .5 }; }
function slab(v, x0, z0, x1, z1) { v.box(x0, 0, z0, x1, 0, z1, STONE); }

/** opts: { wall, accent, signBg } from the spec, Q fine voxels per design unit. Returns { vox (fine voxels), Q, sign (design units: the side board's centre), size (design units) }. */
export function animalShop(kind, ownerKey, { wall = '#f4ead8', accent = '#e2432f', signBg = '#2b5797', Q = 2 } = {}) {
  const a = lookOf(ownerKey), v = grid(Q), aw = [accent, '#fff8ea'];
  let sign;
  slab(v, 0, 0, 32, 30);
  if (kind === 'body') {
    const cx = 16, cz = 14;
    const across = (x, z) => Math.abs(((x + .5 - cx) - (z + .5 - cz)) * Math.SQRT1_2);
    v.ball(cx, 13, cz, 15, 13, 13, (x, y, z) => towardCam(x, z, cx, cz) > 7 && y < 15 && across(x, z) < 8 ? a.belly
      : a.face && towardCam(x, z, cx, cz) > 6 && y >= 13 && y < 23 && across(x, z) < 11 ? a.faceC : coat(a, x, y, z));
    ears(v, a, cx, 23, cz - 1, 1.1, 8);
    faceOn(v, a, cx, 19, cz, 1.05);
    door(v, cx - 2, 1, 3, 8); awning(v, cx - 2, 11, 5, v.front(cx - 2, 11) + 1, aw);
    for (const k of [-1, 1]) v.ball(cx - 2 + k * 7, 2.5, cz + 11, 2.6, 2.2, 2.4, a.belly);
    for (const zz of [6, 13]) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) if (dy * dy + dz * dz <= 5) v.sideFace(12 + dy, zz + dz, dy * dy + dz * dz >= 4 ? WOODL : GLASS, 1);
    tail(v, a, cx + 13, 6, cz - 9, 1.1);
    sign = board(v, cx + 16, 9, cz + 9, signBg);
  } else if (kind === 'head') {
    const cx = 16, cz = 13;
    v.box(5, 1, 4, 27, 10, 24, wall); v.box(5, 1, 25, 27, 1, 25, STONE);
    for (let x = 7; x <= 25; x++) for (let y = 3; y <= 8; y++) if (Math.abs(x - cx) > 4) v.put(x, y, 25, (x === 7 || x === 25 || y === 3 || y === 8 || x === cx - 5 || x === cx + 5) ? WOODL : GLASS);
    for (let z = 7; z <= 21; z++) for (let y = 3; y <= 8; y++) if ((z - 7) % 7 !== 0) v.put(28, y, z, (y === 3 || y === 8) ? WOODL : GLASS);   // side windows
    door(v, cx, 1, 3, 7); awning(v, cx, 10, 12, 25, aw);
    v.ball(cx, 21, cz, 16, 11.5, 13, (x, y, z) => (towardCam(x, z, cx, cz) > (a.face ? 5 : 8) && y < (a.face ? 25 : 21)) ? a.faceC : coat(a, x, y, z));
    ears(v, a, cx, 30, cz - 1, 1.1, 9);
    faceOn(v, a, cx, 22, cz, 1.1, 6.5);
    for (const k of [-1, 1]) v.ball(cx + k * 10, 12, 27, 2.6, 1.8, 2.4, a.body);
    tail(v, a, cx + 14, 12, cz - 9, 1);
    sign = board(v, 29, 6, 15, signBg);
  } else {   // hug
    const cx = 16;
    v.ball(cx, 14, 6, 14, 15, 9, (x, y, z) => coat(a, x, y, z));
    v.ball(cx, 28, 9, 12, 10, 10, (x, y, z) => (towardCam(x, z, cx, 9) > (a.face ? 4 : 6) && y < (a.face ? 32 : 28)) ? a.faceC : coat(a, x, y, z));
    ears(v, a, cx, 36, 8, 1, 7.5);
    v.box(6, 1, 10, 26, 16, 26, wall); v.box(5, 17, 9, 27, 18, 27, shade(accent, .8));
    for (let x = 8; x <= 24; x++) for (let y = 4; y <= 9; y++) if (Math.abs(x - cx) > 4) v.put(x, y, 26, (y === 4 || y === 9 || x === 8 || x === 24) ? WOODL : GLASS);
    door(v, cx, 1, 3, 7); awning(v, cx, 11, 10, 27, aw);
    faceOn(v, a, cx, 29, 9, 1);
    for (const k of [-1, 1]) { const px = k < 0 ? 4 : 28; v.ball(px, 13, 20, 2.4, 6, 2.4, a.body); v.ball(px, 18, 27, 2.6, 2.2, 2.6, a.body); v.ball(px - k * 1.2, 19, 25, 2.4, 2.4, 2.4, a.body); }
    tail(v, a, cx + 13, 10, 0, 1);
    sign = board(v, 27, 12, 20, signBg);
  }
  const vox = v.list().map(([x, y, z, c]) => [x, y + Q, z, c]);   // in fine voxels, lifted one design unit off the ground
  let top = 0; for (const q of vox) if (q[1] > top) top = q[1];
  return { vox, Q, sign: { ...sign, y: sign.y + 1 }, size: [33, (top + 1) / Q, 31] };
}
/** The engine's looks: the old ones (2026-11-28) map onto these, so every built shop changes without being built again. */
export const SHOP_LOOK = { body: 'body', head: 'head', hug: 'hug', face: 'body', ears: 'head', peek: 'hug', cling: 'hug' };
