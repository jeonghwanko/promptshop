// Cat buildings (2026-11-29): every POPISLE shop is a voxel cat building, each breed's one signature trait turned into architecture
// (concepts reviewed in https://claude.ai/artifact/VdmsNWekegva4grcUr8Vr8). Shops up to five floors are one of nine breed buildings,
// chosen by what they sell; taller ones are cat towers that grow with their real floor count (the five-floor cap is lifted for them).
// The lab these came from: out/catlab2/catbld.js. Voxels: x right, y up, z toward the street; the faces look at the camera.

function grid() {
  const m = new Map(), key = (x, y, z) => `${x},${y},${z}`;
  const put = (x, y, z, c) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (y < 0) return; if (c) m.set(key(x, y, z), [x, y, z, c]); else m.delete(key(x, y, z)); };
  const ball = (cx, cy, cz, rx, ry, rz, c) => { for (let x = Math.floor(cx - rx); x <= cx + rx; x++) for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let z = Math.floor(cz - rz); z <= cz + rz; z++)
    if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 + ((z + .5 - cz) / rz) ** 2 <= 1) put(x, y, z, typeof c === 'function' ? c(x, y, z) : c); };
  const box = (x0, y0, z0, x1, y1, z1, c) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) put(x, y, z, typeof c === 'function' ? c(x, y, z) : c); };
  const cyl = (cx, y0, cz, r, h, c) => { for (let x = Math.floor(cx - r); x <= cx + r; x++) for (let z = Math.floor(cz - r); z <= cz + r; z++) if ((x + .5 - cx) ** 2 + (z + .5 - cz) ** 2 <= r * r) for (let y = y0; y < y0 + h; y++) put(x, y, z, typeof c === 'function' ? c(x, y, z) : c); };
  const cone = (cx, y0, cz, r, h, c, sq = 1) => { for (let i = 0; i < h; i++) { const rr = r * (1 - i / h); for (let x = Math.floor(cx - rr); x <= cx + rr; x++) for (let z = Math.floor(cz - rr * sq); z <= cz + rr * sq; z++) if (((x + .5 - cx) / rr) ** 2 + ((z + .5 - cz) / (rr * sq || 1)) ** 2 <= 1) put(x, y0 + i, z, typeof c === 'function' ? c(x, y0 + i, z, i) : c); } };
  const has = (x, y, z) => m.has(key(Math.round(x), Math.round(y), Math.round(z)));
  // toward the camera from a centre: u along the screen's right, d toward the camera
  let C = [0, 0]; const R = Math.SQRT1_2;
  const centre = (cx, cz) => { C = [cx, cz]; };
  const at = (u, d = 0) => [C[0] + u * R + d * R, C[1] - u * R + d * R];
  const hit = (u, y) => { let x = C[0] + u * R + 60 * R, z = C[1] - u * R + 60 * R; for (let i = 0; i < 300; i++) { if (has(x, y, z)) return [x, y, z]; x -= .5 * R; z -= .5 * R; } return null; };
  const dot = (u, y, rx, ry, c, lift = 0) => { const p = hit(u, y); if (p) ball(p[0] + lift * R, p[1], p[2] + lift * R, rx, ry, rx, c); };
  const front = (x, y) => { for (let z = 80; z > -20; z--) if (has(x, y, z)) return z; return null; };
  const side = (y, z) => { for (let x = 80; x > -20; x--) if (has(x, y, z)) return x; return null; };
  const paintFront = (x, y, c, out = 0) => { const z = front(x, y); if (z !== null) put(x, y, z + out, c); };
  const paintSide = (y, z, c, out = 0) => { const x = side(y, z); if (x !== null) put(x + out, y, z, c); };
  return { put, ball, box, cyl, cone, has, centre, at, hit, dot, front, side, paintFront, paintSide, list: () => [...m.values()] };
}
const INK = '#2a1f24', WHITE = '#ffffff', BLUSH = '#ff9fb2', WOOD = '#8a5a3c', WOODL = '#c98a4e', DOOR = '#6a4028', LIT = '#ffd77a', LITD = '#f0b44a', STONE = '#d8d0c2', GRASS = '#7cc35a', LEAF = '#4f9a46', LEAF2 = '#68b85a';
const hsh = (x, y, z) => { let q = (x * 73856093) ^ (y * 19349663) ^ (z * 83492791); q = Math.imul(q ^ (q >>> 13), 1274126177); return (q >>> 0) / 4294967296; };

// ---- shared pieces ----
function lot(v, w = 52, d = 48) { v.box(0, 0, 0, w, 0, d, (x, y, z) => (x + z) % 7 === 0 ? '#cfc6b6' : STONE); for (let z = d - 6; z <= d; z++) for (let x = 0; x <= w; x++) if (hsh(x, 0, z) < .15) v.put(x, 0, z, GRASS); }
function plant(v, x, z, h = 3) { v.box(x - 1, 1, z - 1, x + 1, 2, z + 1, '#b8643c'); v.ball(x, 3 + h * .4, z, 2.2, 1.6 + h * .2, 2.2, (xx, yy, zz) => hsh(xx, yy, zz) < .3 ? LEAF2 : LEAF); }
function lantern(v, x, y, z) { v.put(x, y, z, '#3a2a22'); v.box(x, y - 3, z, x, y - 1, z, '#ff9a3e'); v.put(x, y - 2, z, LIT); }
/** An arched door on the front surface at x (the wall found by marching from the street). */
function door(v, cx, w = 3, h = 8, y0 = 1) { for (let x = cx - w; x <= cx + w; x++) for (let y = y0; y <= y0 + h; y++) { if (y > y0 + h - 2 && Math.abs(x - cx) >= w) continue; v.paintFront(x, y, (Math.abs(x - cx) === w || y === y0 + h) ? WOODL : (y > y0 + h - 4 && Math.abs(x - cx) < w - 1 ? LIT : DOOR), 1); } v.paintFront(cx + w - 1, y0 + 4, '#ffd23a', 2); }
function awning(v, cx, y, z, w, a = '#e2432f', b2 = '#fff8ea', depth = 4) { for (let x = cx - w; x <= cx + w; x++) for (let d = 0; d < depth; d++) { v.put(x, y - (d >> 1), z + d, (((x - cx + 60) >> 1) % 2) ? b2 : a); if (d === depth - 1 && x % 2 === 0) v.put(x, y - (d >> 1) - 1, z + d, (((x - cx + 60) >> 1) % 2) ? b2 : a); } }
/** A lit window on the front wall (paint) */
function winF(v, cx, y, w = 2, h = 3, frame = WOODL) { for (let x = cx - w; x <= cx + w; x++) for (let yy = y; yy <= y + h; yy++) v.paintFront(x, yy, (Math.abs(x - cx) === w || yy === y || yy === y + h) ? frame : (yy === y + h - 1 ? LITD : LIT), 1); }
function winS(v, cz, y, w = 2, h = 3, frame = WOODL) { for (let z = cz - w; z <= cz + w; z++) for (let yy = y; yy <= y + h; yy++) v.paintSide(yy, z, (Math.abs(z - cz) === w || yy === y || yy === y + h) ? frame : (yy === y + h - 1 ? LITD : LIT), 1); }
function sign(v, x, y, z, bg) {   // a board on the side (+x); the game stamps the shop's own pictogram on it (SIGN.at)
  bg = SIGN.bg ?? bg;
  v.box(x, y - 4, z - 4, x, y + 4, z + 4, bg); v.box(x, y + 5, z - 5, x, y + 5, z + 5, WOODL); v.box(x, y - 5, z - 5, x, y - 5, z + 5, WOODL);
  SIGN.at = { x: x + 1, y: y + .5, z: z + .5 };
}
const SIGN = { bg: null, at: null };
const CUP = [[-2, 1], [-1, 1], [0, 1], [1, 1], [-2, 0], [-1, 0], [0, 0], [1, 0], [-2, -1], [-1, -1], [0, -1], [1, -1], [-1, -2], [0, -2], [2, 0], [2, 1], [-1, 3], [1, 3], [0, 2]];
const BREAD = [[-3, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 1], [3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-3, -1], [-2, -1], [-1, -1], [0, -1], [1, -1], [2, -1], [3, -1]];
const STAR = [[0, 3], [0, 2], [-1, 1], [0, 1], [1, 1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [-1, -1], [0, -1], [1, -1], [-2, -2], [2, -2], [-2, -3], [2, -3]];
/** A face toward the camera: big glossy eyes with two sparkles, blush, a small nose and an ω mouth. */
function face(v, cx, cy, cz, { gap = 7, er = 2.6, eh = 3.2, iris = null, flat = false, almond = false, mouth = 'w', blush = true, nose = '#ff7f98', full = false } = {}) {
  v.centre(cx, cz);
  for (const k of [-1, 1]) {
    const u = k * gap;
    // big dark eyes, the colour only as a glow in their lower half, one big sparkle and one small (no ring: a ring read as goggles)
    const ew = almond ? er * 1.25 : er, eh2 = almond ? eh * .7 : eh;
    if (full && iris) { v.dot(u, cy, ew, eh2, INK, -.6); v.dot(u, cy, ew * .82, eh2 * .85, iris, -.3); v.dot(u, cy - eh2 * .05, ew * .5, eh2 * .62, INK, .1); }   // a coloured eye with a big round pupil
    else { v.dot(u, cy, ew, eh2, INK, -.5);
    if (iris) v.dot(u, cy - eh2 * .45, ew * .62, eh2 * .32, iris, .15); }
    v.dot(u - ew * .32, cy + eh2 * .32, ew * .4, ew * .4, WHITE, .9); v.dot(u + ew * .35, cy - eh2 * .05, .6, .6, WHITE, .9);
    if (blush) v.dot(u + k * (er + 1.5), cy - eh - 1.2, 1.8, .9, BLUSH, -.4);
  }
  const ny = cy - (flat ? eh * .5 : eh + .5);
  if (mouth !== 'none') v.dot(0, ny, 1.1, .8, nose, .4);
  if (mouth === 'w') for (const k of [-1, 1]) { v.dot(k * .9, ny - 1.6, .55, .55, INK, .3); v.dot(k * 1.9, ny - 1.1, .55, .55, INK, .3); }
  if (mouth === 'frown') for (const k of [-1, 1]) { v.dot(k * 1, ny - 1.4, .55, .55, INK, .3); v.dot(k * 2, ny - 2, .55, .55, INK, .3); }
}
/** Two pointed ears standing on a head (centre cx, cz), spread along the screen, their flat side to the camera. */
function ears(v, cx, y0, cz, { spread = 9, r = 4.5, h = 9, c = '#f2a654', inner = '#f7a8b8', tuft = null, tip = null } = {}) {
  v.centre(cx, cz);
  for (const k of [-1, 1]) { const [ex, ez] = v.at(k * spread, -1);
    v.cone(ex, y0, ez, r, h, (x, y, z, i) => (tip && i > h * .55) ? tip : c, .55);
    const [ix, iz] = v.at(k * spread, .9); v.cone(ix, y0 + 1, iz, r * .55, Math.round(h * .7), inner, .3);
    if (tuft) { v.box(Math.round(ex), y0 + h, Math.round(ez), Math.round(ex), y0 + h + 3, Math.round(ez), tuft); v.put(ex + k, y0 + h + 3, ez, tuft); } }
}


// ================= round 2 (2026-11-29: the user picked F, G, H to refine) =================
/** A painted patch on the surface toward the camera: a soft blob of colour laid over what is there. */
function patch(v, cx, cz, u, y, r, ry, c) { v.centre(cx, cz); v.dot(u, y, r, ry, c, -r * .55); }

// ---- F2 · the beckoning cat: one paw raised high, the other hugging a gold koban that is the shop's sign ----
export function bobtail2() {
  const v = grid(); lot(v);
  const cx = 24, cz = 21, W = '#fffdf8', W2 = '#f3ece0', OR = '#f2a24e', BK = '#3a3238', RED = '#d8352a', GOLD = '#f2c94a', GOLD2 = '#c99a26';
  v.ball(cx, 12, cz, 15, 12.5, 14, (x, y, z) => y < 3 ? W2 : W);   // body, sitting
  v.ball(cx, 27, cz + 1, 13.5, 11, 12.5, W);   // a big head
  // calico in a few big patches: the crown and the back of the head, the flank — never near the eyes
  patch(v, cx, cz + 1, -4, 36, 5, 3, OR); v.ball(cx + 2, 33, cz - 8, 6, 5, 4, BK); v.ball(cx - 9, 31, cz - 6, 5, 5, 5, OR);
  patch(v, cx, cz, 11, 8, 6, 6, OR); v.ball(cx + 12, 14, cz - 7, 5, 6, 5, BK);
  ears(v, cx, 34, cz, { spread: 8.5, r: 4.6, h: 8, c: W, inner: '#f7a8b8', tip: OR });
  face(v, cx, 27, cz + 1, { gap: 5.8, er: 2.8, eh: 3.3, iris: '#c98a2e' });
  v.centre(cx, cz); for (let t = -11; t <= 11; t += .5) v.dot(t, 19.5 + Math.abs(t) * .06, 1.3, 1.3, RED, -.5);   // the red collar, toward the camera
  v.dot(0, 17.4, 2.4, 2.4, GOLD, .8);   // the bell
  // the raised paw: out beside the head on the camera's left, well clear of its outline, a pink pad toward the camera
  for (let i = 0; i <= 10; i++) { const [ax, az] = v.at(-12 - i * .55, 1.5); v.ball(ax, 15 + i * 2.1, az, 3, 1.4, 3, W); }
  const [px, pz] = v.at(-17.5, 1.5); v.ball(px, 38, pz, 4.2, 3.8, 4.2, W); const [qx, qz] = v.at(-17.5, 5.1); v.ball(qx, 37.5, qz, 2, 1.8, 1, '#f7a8b8');
  for (const k of [-1.8, 0, 1.8]) { const [tx, tz] = v.at(-17.5 + k, 5.4); v.ball(tx, 40.4, tz, .9, .8, .6, '#f7a8b8'); }
  // the koban held out toward the camera on the right: the shop's sign
  const [kx, kz] = v.at(7, 14); v.ball(kx, 10, kz, 5.5, 7, 1.6, (x, y, z) => (Math.abs(y - 10) % 4 === 0) ? GOLD2 : GOLD);
  for (const k of [-1, 1]) { const [hx, hz] = v.at(7 + k * 4.6, 13); v.ball(hx, 10, hz, 2.4, 2.4, 2.4, W); }
  v.ball(cx + 14, 5, cz - 9, 4.2, 4.2, 4.2, OR);   // pom-pom tail
  door(v, cx - 4, 3, 7); awning(v, cx - 4, 10, (v.front(cx - 4, 10) ?? 38) + 1, 5, RED, GOLD);
  sign(v, 41, 11, 33, RED, STAR); lantern(v, 9, 15, 41); lantern(v, 40, 15, 42); plant(v, 6, 45); plant(v, 46, 45);
  return v.list();
}
// ---- G2 · the tuxedo bistro: a white V blaze so the yellow eyes read, lapels as the roofline, a big bow tie ----
export function tuxedo2() {
  const v = grid(); lot(v);
  const cx = 25, cz = 20, BK = '#2c2830', BK2 = '#3a3540', WH = '#fbfbf7', RED = '#d8352a', GOLD = '#d9aa3a';
  v.box(10, 1, 7, 40, 19, 33, (x, y, z) => (z >= 32 && Math.abs(x - cx) < 8 - (y > 13 ? (y - 13) : 0)) ? WH : BK);   // jacket; the shirt narrows into a V
  for (let y = 19; y <= 23; y++) { const w = 15 - (y - 19) * 2; v.box(cx - w, y, 9, cx + w, y, 33, (x) => Math.abs(x - cx) > w - 3 ? BK2 : BK); }   // lapels stepping up into the roofline
  v.ball(cx, 31, cz + 2, 14.5, 11, 13, BK);   // head
  v.centre(cx, cz + 2); v.dot(0, 27, 6.5, 5.5, WH, -2.6); v.dot(0, 32, 2.2, 5, WH, -1.6);   // the white muzzle and the blaze up between the eyes
  ears(v, cx, 37, cz, { spread: 9.5, r: 5, h: 10, c: BK, inner: '#f2a0b0' });
  face(v, cx, 31.5, cz + 2, { gap: 6.8, er: 3.1, eh: 3.4, iris: '#f2d23a', blush: false });
  v.centre(cx, cz + 2); for (const k of [-1, 1]) v.dot(k * 6.8, 31.5, 3.9, 4.2, '#f2d23a', -1.1);   // a yellow rim behind each eye: they glow on black
  face(v, cx, 31.5, cz + 2, { gap: 6.8, er: 3.1, eh: 3.4, iris: null, blush: false, mouth: 'none' });
  for (const k of [-1, 1]) v.ball(cx + k * 4.5, 16, 35.5, 4, 3, 1.6, RED); v.ball(cx, 16, 36.5, 1.8, 1.8, 1.8, '#a82a22');   // bow tie
  for (let y = 6; y <= 12; y += 3) v.put(cx, y, 34, BK);   // buttons
  door(v, cx, 3, 6); winF(v, 15, 6, 2, 6, GOLD); winF(v, 35, 6, 2, 6, GOLD); winS(v, 13, 6, 2, 5, GOLD); winS(v, 24, 6, 2, 5, GOLD);
  for (let y = 1; y <= 26; y++) v.ball(44 + Math.sin(y / 4) * 1.6, y, 11, 1.9, .6, 1.9, BK); v.ball(44, 27, 11, 2.2, 2, 2.2, WH);   // tail with a white tip
  awning(v, cx, 21, 35, 0, RED, WH, 0);
  sign(v, 41, 12, 29, GOLD, CUP); lantern(v, 12, 19, 35); lantern(v, 38, 19, 35); plant(v, 6, 44); plant(v, 46, 44);
  return v.list();
}
// ---- H2 · the munchkin tram: a big head at the front, short legs in white socks, a row of lit windows, the tail up ----
export function munchkin2() {
  const v = grid(); lot(v, 58, 46);
  const OR = '#f4a85a', OR2 = '#d9783a', BE = '#fff2dc';
  for (const [lx, lz] of [[22, 31], [22, 13], [46, 31], [46, 13]]) { v.box(lx - 2, 1, lz - 2, lx + 2, 6, lz + 2, OR); v.box(lx - 2, 1, lz - 2, lx + 2, 2, lz + 3, BE); }   // stubby legs, white socks
  v.ball(36, 13, 22, 19, 7.5, 11, (x, y, z) => (y > 15 && (x % 6 < 2)) ? OR2 : (y < 10 ? BE : OR));   // the long body, a pale belly
  v.ball(15, 19, 27, 12.5, 11, 11.5, (x, y, z) => (y > 25 && ((x + 40) % 5 < 2)) ? OR2 : OR);   // a big head out in front
  v.centre(15, 27); v.dot(0, 15, 5.5, 3.6, BE, -1.6);   // a pale muzzle
  ears(v, 15, 27, 26, { spread: 7.5, r: 4.2, h: 8, c: OR, inner: '#f7a8b8' });
  face(v, 15, 19.5, 27, { gap: 4.9, er: 2.6, eh: 3.1, iris: '#5cae4a' });
  for (const k of [-1, 1]) { const [px, pz] = v.at(k * 6, 9.5); v.ball(px, 3, pz, 2.6, 2.2, 2.6, BE); }   // front paws under the chin
  for (let z = 14; z <= 30; z += 5) winS(v, z, 12, 1, 3, OR2);
  for (let x = 30; x <= 48; x += 6) winF(v, x, 11, 1, 3, OR2);
  door(v, 38, 2, 6, 7); awning(v, 38, 15, (v.front(38, 15) ?? 34) + 1, 4, '#3d9ee0');
  for (let y = 12; y <= 30; y++) v.ball(55 - (y - 12) * .12, y, 17, 1.9, .6, 1.9, (y % 4 < 2) ? OR : OR2); v.ball(53, 31, 17, 2.2, 2, 2.2, OR2);   // the tail, up
  sign(v, 56, 9, 30, '#3d9ee0', BREAD); plant(v, 4, 42); lantern(v, 30, 9, 35); lantern(v, 46, 9, 35);
  return v.list();
}

// ================= round 3 (2026-11-29 "같은 방식으로 품종 더"): six more breeds, one trait each turned into architecture =================
// ---- I · Norwegian Forest: a climbing cat of the woods — a treehouse café, the tree growing from its back, a white mane ----
export function norwegian() {
  const v = grid(); lot(v);
  const cx = 24, cz = 23, BR = '#9a7c62', BR2 = '#5e4a3a', MANE = '#f6efe4', BARK = '#6b4a30';
  v.cyl(cx - 4, 1, cz - 8, 4, 40, (x, y, z) => (y % 5 === 0 || (x + z) % 4 === 0) ? '#5a3c26' : BARK);   // the trunk behind
  for (const [dx, dy, dz, r] of [[-4, 42, -8, 11], [-12, 38, -6, 7], [4, 39, -12, 8], [-6, 46, -14, 7], [3, 45, -4, 6]]) v.ball(cx + dx, dy, cz + dz, r, r * .75, r, (x, y, z) => hsh(x, y, z) < .25 ? LEAF2 : LEAF);
  v.box(cx - 14, 30, cz - 16, cx + 4, 30, cz - 2, WOODL); v.box(cx - 13, 31, cz - 15, cx - 5, 36, cz - 9, '#c98a4e'); v.box(cx - 14, 37, cz - 16, cx - 4, 37, cz - 8, '#d8352a');   // a little cabin up the tree
  v.ball(cx, 12, cz, 15, 12, 13, (x, y, z) => ((x + 40) % 6 < 2 && y > 14) ? BR2 : BR);   // the body
  v.ball(cx + 1, 25, cz + 2, 12, 10, 11, (x, y, z) => ((x + 40) % 6 < 2 && y > 29) ? BR2 : BR);   // the head
  for (let i = 0; i < 14; i++) { const a = -1.2 + i * .19; v.ball(cx + 1 + Math.sin(a) * 11, 17 + Math.cos(i) * 1.4, cz + 2 + Math.cos(a) * 10, 3.4, 3.4, 3.4, MANE); }   // the white mane round the neck
  ears(v, cx + 1, 31, cz + 1, { spread: 8, r: 4.2, h: 9, c: BR, inner: '#f2c8b0', tuft: '#3a2a20' });
  face(v, cx + 1, 25, cz + 2, { gap: 5.2, er: 2.6, eh: 3, iris: '#7ab84a' });
  door(v, cx - 2, 3, 7); awning(v, cx - 2, 10, (v.front(cx - 2, 10) ?? 38) + 1, 5, '#3d7a4a', '#f6efe4');
  for (let y = 2; y <= 29; y += 2) v.box(cx + 9, y, cz - 12, cx + 11, y, cz - 12, WOODL);   // a ladder up to the cabin
  v.ball(cx + 14, 8, cz - 6, 4, 9, 4, (x, y, z) => (Math.floor(y / 3) % 2) ? BR : BR2);   // a bushy tail
  sign(v, 41, 10, 32, '#3d7a4a', CUP); lantern(v, 9, 14, 40); plant(v, 6, 45); plant(v, 46, 44);
  return v.list();
}
// ---- J · Abyssinian: big ears and a statue's poise — a desert temple gift shop with the cat seated on top, gold collar ----
export function abyssinian() {
  const v = grid(); lot(v);
  const cx = 25, cz = 22, SAND = '#e8cf98', SAND2 = '#d4b478', RUD = '#c8783e', RUD2 = '#9a5228', GOLD = '#f2c94a', LAPIS = '#2f5aa8';
  for (let s = 0; s < 3; s++) v.box(6 + s * 3, 1 + s * 4, 6 + s * 3, 44 - s * 3, 4 + s * 4, 40 - s * 3, (x, y, z) => y === 4 + s * 4 ? SAND2 : SAND);   // three stepped tiers
  for (const x of [13, 21, 29, 37]) v.box(x - 1, 1, 41, x + 1, 11, 42, (xx, y) => y % 4 === 0 ? SAND2 : '#f4e2b8');   // columns along the front
  v.box(11, 12, 40, 39, 12, 43, SAND2);
  v.ball(cx, 20, cz, 7.5, 8, 7, (x, y, z) => ((x + y + z) % 3 === 0) ? RUD2 : RUD);   // a slim upright body, ticked coat
  for (const k of [-1, 1]) { const [lx, lz] = [cx + k * 3, cz + 6]; v.box(Math.round(lx) - 1, 13, Math.round(lz), Math.round(lx) + 1, 20, Math.round(lz) + 1, RUD); }   // front legs, upright
  v.ball(cx, 31, cz + 1, 8, 7, 7.5, (x, y, z) => ((x + y + z) % 3 === 0) ? RUD2 : RUD);   // the head
  ears(v, cx, 35, cz, { spread: 6, r: 4.6, h: 12, c: RUD, inner: '#f2b48a' });   // very big ears
  face(v, cx, 31, cz + 1, { gap: 3.8, er: 2.1, eh: 2.8, iris: '#7ab84a', blush: false, full: true });
  v.centre(cx, cz); for (let t = -6; t <= 6; t += .5) v.dot(t, 25.5, 1, 1, GOLD, -.3); v.dot(0, 24, 1.8, 1.8, LAPIS, .3);   // gold collar, a lapis drop
  for (let y = 12; y <= 22; y++) v.ball(cx + 7, y, cz - 7 + (y - 12) * .2, 1.4, .6, 1.4, RUD);   // the tail, up behind
  door(v, cx, 3, 8);
  sign(v, 45, 8, 30, LAPIS, STAR); lantern(v, 9, 11, 43); lantern(v, 41, 11, 43); v.ball(4, 3, 45, 2, 3, 2, '#5c9a3a'); v.ball(47, 3, 45, 2, 3, 2, '#5c9a3a');
  return v.list();
}
// ---- K · British Shorthair: the round chubby face IS the bakery; the fat cheeks are round windows, small ears, copper eyes ----
export function british() {
  const v = grid(); lot(v);
  const cx = 25, cz = 22, BL = '#8e98a8', BL2 = '#7a8496', MUZ = '#b4bcc8';
  v.cyl(cx, 1, cz, 15, 3, '#c9a77a');   // a bread-crust base
  v.ball(cx, 17, cz, 19, 15, 17, BL);   // one big round head
  v.centre(cx, cz);
  for (const k of [-1, 1]) { const [bx, bz] = v.at(k * 12, 6); v.ball(bx, 12, bz, 8, 7, 7, BL); }   // the fat cheeks
  v.dot(0, 13, 6.5, 4.4, MUZ, -2);   // the muzzle
  ears(v, cx, 29, cz - 2, { spread: 10, r: 4.4, h: 7, c: BL2, inner: '#c9a9b4' });   // small low ears
  face(v, cx, 19, cz, { gap: 7, er: 3.8, eh: 3.8, iris: '#e8902e', full: true });
  for (const k of [-1, 1]) { const [wx, wz] = v.at(k * 15, 7); v.ball(wx, 11, wz, 3.4, 3.4, 3.4, WOODL); const [gx, gz] = v.at(k * 15, 8.6); v.ball(gx, 11, gz, 2.4, 2.4, 2.4, LIT); }   // round windows in the cheeks
  door(v, cx, 3, 6, 2); awning(v, cx, 9, (v.front(cx, 9) ?? 38) + 1, 5, '#e8902e', '#fff8ea');
  v.ball(cx + 15, 5, cz - 11, 3.4, 3.4, 6, BL2);   // a thick tail curled at the back
  sign(v, 43, 15, 30, '#e8902e', BREAD); plant(v, 6, 44); plant(v, 45, 45); lantern(v, 12, 10, 40);
  return v.list();
}
// ---- L · Ragdoll: goes limp when held — a guesthouse with a sleepy ragdoll draped over its roof, head and paws hanging down the front ----
export function ragdoll() {
  const v = grid(); lot(v);
  const cx = 25, cz = 20, CR = '#f8f2e8', PT = '#8a7464', WALL = '#f2d6c8', ROOF = '#7a96c8';
  v.box(9, 1, 8, 41, 18, 34, (x, y, z) => y === 18 ? ROOF : WALL);   // a two-storey guesthouse
  for (const x of [15, 25, 35]) { winF(v, x, 4, 2, 4); winF(v, x, 11, 2, 4); } winS(v, 14, 5); winS(v, 26, 5); winS(v, 14, 12); winS(v, 26, 12);
  v.ball(cx - 2, 23, cz - 2, 17, 5.5, 12, (x, y, z) => (y > 25 && (x + z) % 7 < 2) ? '#ece2d4' : CR);   // the cat lying flat over the roof, fluffy
  v.ball(cx, 21, cz + 14, 9, 7.5, 6, CR);   // the head hanging over the front edge
  v.centre(cx, cz + 14); v.dot(0, 21, 4.8, 3.4, PT, -1.8);   // the soft mask
  ears(v, cx, 25, cz + 12, { spread: 6, r: 3.4, h: 6, c: PT, inner: '#d8b8a8' });
  // eyes half shut: sleepy lines
  v.centre(cx, cz + 14); for (const k of [-1, 1]) for (let t = -1.8; t <= 1.8; t += .4) v.dot(k * 4.2 + t, 22 - Math.abs(t) * .35, .55, .55, INK, .6);
  v.dot(0, 19.4, 1, .7, '#ff7f98', .5); for (const k of [-1, 1]) v.dot(k * 5.6, 19.5, 1.5, .8, BLUSH, -.2);
  for (const k of [-1, 1]) { const px = cx + k * 7.5; v.ball(px, 16, 36, 2.6, 4, 2.4, CR); v.ball(px, 12.6, 36.4, 2.6, 2, 2.6, '#ffffff'); }   // front paws dangling down the wall
  for (let y = 4; y <= 20; y++) v.ball(42, y, 14 + Math.sin(y / 4) * 1.5, 2.6, .7, 2.6, PT);   // the fluffy tail hanging down the side
  for (let i = 0; i < 3; i++) v.put(cx + 9 + i * 2, 30 + i * 2, cz + 10, '#7a96c8');   // z z z
  door(v, cx, 3, 7); awning(v, cx, 10, 35, 6, ROOF, '#fff8ea');
  sign(v, 42, 9, 30, ROOF, STAR); plant(v, 6, 44); plant(v, 46, 44); lantern(v, 12, 10, 36);
  return v.list();
}
// ---- M · Russian Blue: silver-blue coat, green eyes, the faint smile — an onion-dome boutique whose dome is the cat's head ----
export function russian() {
  const v = grid(); lot(v);
  const cx = 25, cz = 22, BL = '#8d9cb4', BL2 = '#a9b6ca', GOLD = '#f2c94a', WALL = '#f2f0ea';
  v.cyl(cx, 1, cz, 12, 14, (x, y, z) => (y === 14) ? GOLD : (y < 3 ? '#c9c2b6' : WALL));   // the drum
  for (const a of [0, 1, 2, 3, 4, 5, 6, 7]) { const x = cx + Math.cos(a / 8 * Math.PI * 2) * 12, z = cz + Math.sin(a / 8 * Math.PI * 2) * 12; v.box(Math.round(x), 2, Math.round(z), Math.round(x), 13, Math.round(z), '#d8dce4'); }   // pilasters
  for (let y = 15; y <= 34; y++) { const t = (y - 15) / 19, r = 14 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (1 - t * .3) + 1; v.cyl(cx, y, cz, Math.max(1, r), 1, (x, yy, z) => ((x + z + yy) % 9 === 0) ? BL2 : BL); }   // the onion dome = the head
  for (let y = 35; y <= 40; y++) v.put(cx, y, cz, GOLD); v.ball(cx, 41, cz, 1.4, 1.4, 1.4, GOLD);   // spire
  ears(v, cx, 26, cz - 1, { spread: 9, r: 4, h: 8, c: BL, inner: '#c9a9b4' });
  face(v, cx, 23, cz, { gap: 5.8, er: 2.8, eh: 3.2, iris: '#5cc070', mouth: 'w', full: true });
  winF(v, cx - 7, 5, 2, 5, GOLD); winF(v, cx + 7, 5, 2, 5, GOLD); winS(v, cz, 5, 2, 5, GOLD);
  door(v, cx, 3, 8, 2);
  for (let y = 2; y <= 18; y++) v.ball(cx + 15, y, cz - 8 + Math.sin(y / 5) * 1.5, 1.8, .6, 1.8, BL);   // tail
  sign(v, 41, 10, 30, '#3d7a8a', STAR); lantern(v, 12, 14, 36); lantern(v, 38, 14, 36); plant(v, 6, 44); plant(v, 46, 44);
  return v.list();
}
// ---- N · Turkish Van: the cat that loves water — a bathhouse: a big white cat soaking chest-deep in a round tub, colour only on head and tail ----
export function turkishvan() {
  const v = grid(); lot(v);
  const cx = 25, cz = 22, WH = '#fffdf8', AU = '#e0884a', AU2 = '#c06a32', TUB = '#c98a4e', WATER = '#6ec8e8', WATER2 = '#a8e4f4';
  v.cyl(cx, 1, cz, 19, 11, (x, y, z) => (y % 3 === 0) ? '#a8703e' : TUB);   // the wooden tub
  v.cyl(cx, 1, cz, 18, 11, null); v.cyl(cx, 1, cz, 18, 10, (x, y, z) => (hsh(x, y, z) < .2 ? WATER2 : WATER));   // the water inside
  v.ball(cx, 14, cz - 2, 12, 9, 10, WH);   // the chest out of the water
  v.ball(cx, 25, cz, 11, 9, 10, (x, y, z) => (y > 27 && Math.abs(((x - cx) - (z - cz)) * Math.SQRT1_2) > 3.5) ? AU : WH);   // head, auburn on each side of a white blaze
  ears(v, cx, 30, cz - 1, { spread: 7.5, r: 4, h: 8, c: AU, inner: '#f7a8b8' });
  face(v, cx, 24.5, cz, { gap: 5, er: 2.8, eh: 3.2, iris: '#e8b84a', full: true });
  v.ball(cx - 3, 34, cz - 2, 6, 2, 4, '#f08aa0'); v.ball(cx - 3, 36, cz - 2, 4.5, 1.6, 3, '#f8b4c4');   // a folded towel on its head
  for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; v.ball(cx + Math.cos(a) * 16, 11, cz + Math.sin(a) * 16, 1.8, .8, 1.8, WATER2); }   // bubbles at the rim
  for (let i = 0; i < 14; i++) v.ball(cx + 18 - i * .2, 11 + i * 1.3, cz - 10 + Math.sin(i / 2) * 1.2, 1.8, .8, 1.8, (Math.floor(i / 2) % 2) ? AU : AU2);   // ringed auburn tail out of the water
  for (const [dx, dz] of [[-10, -12], [8, -14]]) for (let i = 0; i < 4; i++) v.ball(cx + dx + i * .5, 32 + i * 2.6, cz + dz, 1.4 + i * .4, 1.2, 1.4 + i * .4, '#f4f8fa');   // steam
  door(v, cx - 4, 3, 7); v.box(cx - 8, 1, 40, cx, 1, 42, WOODL);   // a door through the tub and a step
  sign(v, 45, 9, 30, '#3d9ee0', STAR); lantern(v, 8, 12, 40); plant(v, 46, 44);
  return v.list();
}

// ================= round 4 (2026-11-29 "고층 빌딩 표현도 R&D"): tall buildings as cats, each built from a floor count =================
const FL = 5;   // voxels per floor
/** A small loaf cat (about 9 voxels long) sitting at (x, y, z), facing the camera; for the cats that live in the towers. */
/** A round hole painted flat on the front wall (+z) round (cx, cy): a rim, then the inside. */
function holeF(v, cx, cy, r, rim, inside) { for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) { const d = dx * dx + dy * dy; if (d <= r * r) v.paintFront(cx + dx, cy + dy, d > (r - 1) * (r - 1) ? rim : inside, 1); } }
function miniCat(v, x, y, z, body = '#f2a654', { face: fc = null, eyes = INK, sleep = false } = {}) {
  v.ball(x, y + 2.5, z, 4, 3, 3.5, body); v.ball(x + 1.5, y + 5.2, z + 1.5, 3, 2.6, 2.8, body);
  v.centre(x + 1.5, z + 1.5);
  for (const k of [-1, 1]) { const [ex, ez] = v.at(k * 1.8, -.4); v.box(Math.round(ex), y + 7, Math.round(ez), Math.round(ex), y + 8, Math.round(ez), body); }
  if (fc) v.dot(0, y + 4.6, 1.6, 1.2, fc, -.6);
  for (const k of [-1, 1]) { if (sleep) v.dot(k * 1.1, y + 5.4, .6, .3, INK, .3); else { v.dot(k * 1.1, y + 5.5, .55, .7, eyes, .3); } }
  v.dot(0, y + 4.6, .4, .3, '#ff7f98', .4);
  for (let i = 0; i < 5; i++) v.ball(x - 3.5 - i * .3, y + 1 + i * .2, z - 2 + i * .5, .8, .8, .8, body);   // tail
}

// ================= round 5 (2026-11-29 "P, S, T 방향으로 다듬어줘") =================
// ---- P2 · the long cat: a bigger head, a bell-collar viewing deck, framed belly windows, the tail a real spiral stair with kittens climbing ----
export function longcat2(floors = 12) {
  const v = grid(); lot(v, 46, 46);
  const H = floors * FL, cx = 23, cz = 21, OR = '#f4a85a', OR2 = '#d9783a', BE = '#fff2dc', RED = '#d8352a', GOLD = '#f2c94a';
  v.cyl(cx, 1, cz, 10.5, H, (x, y, z) => { const t = ((x + .5 - cx) + (z + .5 - cz)) * Math.SQRT1_2; if (t > 5.5) return BE; return (y % 9 < 3) ? OR2 : OR; });   // body, bold tabby rings, a pale belly
  v.centre(cx, cz);
  for (let f = 1; f < floors; f++) { const y = 1 + f * FL; for (const u of [-3.4, 3.4]) { v.dot(u, y + 1.5, 1.9, 1.8, OR2, -.5); v.dot(u, y + 1.5, 1.3, 1.2, LIT, .1); } }   // framed windows down the belly
  v.cyl(cx, H - 1, cz, 12.5, 2, RED); const [bx, bz] = v.at(0, 13); v.ball(bx, H - 2.5, bz, 2.6, 2.6, 2.6, GOLD);   // the collar = a viewing deck, its bell
  for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; v.box(Math.round(cx + Math.cos(t) * 12.5), H + 1, Math.round(cz + Math.sin(t) * 12.5), Math.round(cx + Math.cos(t) * 12.5), H + 2, Math.round(cz + Math.sin(t) * 12.5), '#fff8ea'); }   // its railing
  v.ball(cx, H + 10, cz, 14.5, 11, 13.5, (x, y, z) => (y > H + 15 && (x + 40) % 5 < 2) ? OR2 : OR);   // a big head
  v.centre(cx, cz); v.dot(0, H + 6, 6, 3.8, BE, -1.8);   // pale muzzle
  ears(v, cx, H + 17, cz - 1, { spread: 9, r: 5, h: 9, c: OR, inner: '#f7a8b8' });
  face(v, cx, H + 10, cz, { gap: 6.2, er: 3, eh: 3.4, iris: '#5cae4a', full: true });
  for (const k of [-1, 1]) { const [px, pz] = v.at(k * 5, 8); v.ball(px, 2, pz, 3, 2.2, 3, BE); }   // front paws by the door
  // the tail: a spiral stair round the body — treads in tabby, a white rail, kittens on the way up
  const N = floors * 7;
  for (let i = 0; i < N; i++) { const a = i / 9, y = 1 + i * (H - 4) / N, x = cx + Math.cos(a) * 14, z = cz + Math.sin(a) * 14;
    v.ball(x, y, z, 2.4, .8, 2.4, (Math.floor(i / 3) % 2) ? OR : OR2); v.put(x + Math.cos(a) * 2.4, y + 2, z + Math.sin(a) * 2.4, '#fff8ea');
    if (i % 23 === 11) miniCat(v, x - 2, Math.round(y) + 1, z, ['#2e2a32', '#9aa0a8', '#fbf6ec'][(i / 23 | 0) % 3]); }
  door(v, cx, 3, 7); awning(v, cx, 11, (v.front(cx, 11) ?? 34) + 1, 5, RED, '#fff8ea');
  sign(v, 38, 12, 34, RED, STAR); plant(v, 5, 42); plant(v, 42, 42); lantern(v, 10, 12, 38);
  return v.list();
}
// ---- S2 · the climbing cat: a tuxedo (white mittens and muzzle so paws and face read), clutching the antenna, tail curled; warm offices ----
export function climber2(floors = 12) {
  const v = grid(); lot(v, 46, 46);
  const H = floors * FL, cx = 23, cz = 22, GL = '#8fc8e8', GL2 = '#6aa8d0', MUL = '#eef2f6', BK = '#2e2a32', WH = '#fbfbf7';
  v.box(cx - 10, 1, cz - 10, cx + 10, H, cz + 10, (x, y, z) => (y % FL === 0) ? MUL : ((x + z) % 4 === 0 ? MUL : (hsh(x >> 2, y / FL | 0, z >> 2) < .22 ? LIT : ((y % FL) > 2 ? GL : GL2))));   // glass, some offices lit
  v.box(cx - 11, H + 1, cz - 11, cx + 11, H + 2, cz + 11, '#c9ced6');
  for (let y = H + 3; y <= H + 22; y++) v.put(cx + 6, y, cz - 6, '#9aa2ae'); v.ball(cx + 6, H + 23, cz - 6, 1.2, 1.2, 1.2, '#e2432f');   // the antenna, a red light
  v.ball(cx - 2, H + 9, cz - 3, 12.5, 9.5, 10.5, BK);   // head and shoulders over the top
  v.centre(cx - 2, cz - 3); v.dot(0, H + 6, 5.6, 3.6, WH, -1.6); v.dot(0, H + 11, 1.6, 4, WH, -1.2);   // white muzzle and blaze
  ears(v, cx - 2, H + 16, cz - 4, { spread: 8.5, r: 4.8, h: 9, c: BK, inner: '#f2a0b0' });
  face(v, cx - 2, H + 9.5, cz - 3, { gap: 5.6, er: 3, eh: 3.4, iris: '#f2d23a', full: true, blush: false });
  for (const k of [-1, 1]) { const px = cx + k * 7, pz = cz + 11; for (let i = 0; i < 5; i++) v.ball(px, H + 2 - i * 1.6, pz + .5, 2.7, .9, 2.5, BK); v.ball(px, H - 6.5, pz + 1.2, 3, 2.4, 2.6, WH); }   // arms down the glass, white mittens
  for (let i = 0; i < 6; i++) v.ball(cx + 4 + i * .2, H + 6 + i * 2.4, cz - 4, 2.2, 1.4, 2.2, i > 3 ? WH : BK);   // one paw up the antenna
  for (let y = H - 2, i = 0; y >= Math.max(4, H - 40); y--, i++) v.ball(cx + 11.6, y, cz - 4 + Math.sin(i / 5) * 2.2, 1.9, .6, 1.9, BK);
  v.ball(cx + 12.5, Math.max(4, H - 40) - 1, cz + 1, 2.2, 2.2, 2.2, WH);   // the tail down the side, a white curl at its tip
  door(v, cx, 3, 7); awning(v, cx, 11, cz + 11, 6, '#2e2a32', WH);
  sign(v, 34, 11, 30, BK, STAR); plant(v, 5, 42); plant(v, 42, 42); lantern(v, 12, 13, 34);
  return v.list();
}
// ---- T2 · the cat-ear skyscraper: gentle round lantern eyes with crescent pupils, gold whiskers, pink in the ears, gold fins under the crown, a grand arch ----
export function decocat2(floors = 12) {
  const v = grid(); lot(v, 46, 46);
  const H = floors * FL, cx = 23, cz = 22, ST = '#eee4ce', ST2 = '#cdb88e', GOLD = '#dcae3c', NAVY = '#2b3a5a';
  const tiers = [[1, Math.round(H * .48), 11], [Math.round(H * .48), Math.round(H * .74), 9], [Math.round(H * .74), H, 7.5]];
  for (const [y0, y1, r] of tiers) v.box(cx - r, y0, cz - r, cx + r, y1, cz + r, (x, y, z) => (y === y1) ? GOLD : ((Math.abs(x - cx) % 3 === 0 || Math.abs(z - cz) % 3 === 0) && y % FL !== 0 ? ST2 : ST));
  for (const [y0, y1, r] of tiers) for (let y = y0 + 2; y < y1 - 1; y += FL) for (const d of [-3, 0, 3]) { v.box(cx + d, y, Math.round(cz + r) + 1, cx + d, y + 2, Math.round(cz + r) + 1, (y + d) % 3 ? LIT : '#5a7aa0'); v.box(Math.round(cx + r) + 1, y, cz + d, Math.round(cx + r) + 1, y + 2, cz + d, (y + d + 1) % 3 ? LIT : '#5a7aa0'); }   // windows on both visible faces
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; v.cone(Math.round(cx + Math.cos(a) * 8), H + 1, Math.round(cz + Math.sin(a) * 8), 1.6, 5, GOLD); }   // gold fins round the crown's foot
  v.ball(cx, H + 11, cz, 13, 10.5, 13, ST);   // the stone cat head, bigger than the top tier so it reads as a head
  v.centre(cx, cz);
  for (const k of [-1, 1]) { v.dot(k * 5.6, H + 12, 4, 4, GOLD, -1); v.dot(k * 5.6, H + 12, 3.2, 3.2, LIT, -.6); v.dot(k * 5.6 + .6, H + 12, 1.1, 2.4, NAVY, .5); v.dot(k * 5.6 - 1.3, H + 13.4, .8, .8, WHITE, 1); }   // round lantern eyes, navy crescent pupils
  v.dot(0, H + 8.4, 1.5, 1.1, '#f08aa0', .5); for (const k of [-1, 1]) { v.dot(k * 1.2, H + 6.8, .6, .6, NAVY, .5); v.dot(k * 2.3, H + 7.3, .6, .6, NAVY, .5); }   // nose and ω
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) v.dot(k * (7.6 + i * 1.4), H + 8.6 - i * .35, .6, .6, GOLD, .7);   // gold whiskers
  for (const k of [-1, 1]) { const [ex, ez] = v.at(k * 7.6, -1); v.cone(ex, H + 17, ez, 4.2, 16, (x, y, z, i) => i > 11 ? GOLD : ST, .6); const [ix, iz] = v.at(k * 7.6, 1); v.cone(ix, H + 18, iz, 2.4, 10, '#f2b0bc', .3); }   // ear spires, pink inside
  for (let dx = -5; dx <= 5; dx++) for (let y = 1; y <= 12; y++) { const r = Math.hypot(dx, Math.max(0, y - 7)); if (r <= 5.5) v.put(cx + dx, y, cz + 12, r > 4.4 ? GOLD : (y > 8 ? LIT : NAVY)); }   // a grand arched entrance
  sign(v, 36, 12, 30, NAVY, STAR); plant(v, 5, 42); plant(v, 42, 42); lantern(v, 15, 14, 36); lantern(v, 31, 14, 36);
  return v.list();
}

// ---- which building a shop gets ----
const SHORT = { sauna: turkishvan, swimming_pool: turkishvan, hotel: ragdoll, motel: ragdoll, guesthouse: ragdoll, bakery: british, cafe: norwegian,
  restaurant: tuxedo2, bar: tuxedo2, pojangmacha: tuxedo2, boutique: russian, florist: russian, pharmacy: russian, museum: abyssinian, gallery: abyssinian, library: abyssinian,
  convenience_store: bobtail2, supermarket: bobtail2, market_hall: bobtail2, kiosk: bobtail2, fast_food: munchkin2 };
const SHORT_ALL = [bobtail2, tuxedo2, munchkin2, norwegian, abyssinian, british, ragdoll, russian, turkishvan];
const TALL = { pc_bang: climber2, sangga: climber2, hospital: climber2, apartment: climber2, hotel: decocat2, museum: decocat2, cinema: decocat2, theater: decocat2, concert_hall: decocat2, clock_tower: decocat2 };
const hashStr = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
export const TALL_FROM = 6, MAX_FLOORS = 40;
// public and civic places and homes stay ordinary buildings (a player's line can also ask for "plain")
const CIVIC = new Set(['town_hall', 'police', 'fire_station', 'post_office', 'library', 'kindergarten', 'school', 'university', 'clinic', 'hospital', 'train_station', 'bus_terminal', 'gas_station',
  'parking_garage', 'factory', 'warehouse', 'barn', 'house', 'hanok_house', 'apartment', 'villa', 'church', 'temple', 'mosque', 'stadium', 'lighthouse', 'windmill', 'castle']);
/** Is this shop drawn as a cat building? Every player's shop that is not "plain", and every seeded (owner-less) shop that is not a civic place (2026-11-29). */
export const isCatBuilding = (spec) => spec.look !== 'plain' && (!!spec.owner || !CIVIC.has(spec.type));
/** spec (normalized) → { vox, sign (voxel point of the side board, or null), bounds: [[x0, y0, z0], [x1, y1, z1]] }. */
export function catBuilding(spec) {
  const levels = Math.max(1, Math.min(MAX_FLOORS, spec.levels ?? 1)), seed = hashStr((spec.name ?? '') + spec.type + (spec.owner ?? ''));
  SIGN.bg = spec.sign?.bg ?? null; SIGN.at = null;
  const vox = levels >= TALL_FROM ? (TALL[spec.type] ?? [longcat2, climber2, decocat2][seed % 3])(levels) : (SHORT[spec.type] ?? SHORT_ALL[seed % SHORT_ALL.length])();
  // only the voxels that can be seen: a solid cat is mostly inside, and the renderer pays per voxel
  const has = new Set(vox.map(([x, y, z]) => `${x},${y},${z}`)), out = [];
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const q of vox) { const [x, y, z] = q; lo = [Math.min(lo[0], x), Math.min(lo[1], y), Math.min(lo[2], z)]; hi = [Math.max(hi[0], x), Math.max(hi[1], y), Math.max(hi[2], z)];
    if (!has.has(`${x + 1},${y},${z}`) || !has.has(`${x - 1},${y},${z}`) || !has.has(`${x},${y + 1},${z}`) || !has.has(`${x},${y - 1},${z}`) || !has.has(`${x},${y},${z + 1}`) || !has.has(`${x},${y},${z - 1}`)) out.push(q); }
  return { vox: out, sign: SIGN.at, bounds: [lo, hi] };
}
