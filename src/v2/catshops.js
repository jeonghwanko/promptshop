// Cat shops (2026-11-29): every shop on POPISLE is a cat, and no two cats alike — fifteen coats and breeds.
// Smooth shapes, not voxels: on the map a fine voxel cat still read as broken (stepped edges, speckled shading); a round mesh with
// its coat painted on as a texture stays clean at every zoom. The face looks at the camera (between the front and the side).
//   body: the shop is a round sitting cat, the door in its belly, an awning over it, round windows down its side.
//   head: a one-storey shop wearing a giant cat head as its upper floor and roof; paws over the awning.
//   hug:  a small shop held from behind by a giant cat: its chin on the roof, its arms round the front corners.
// Built for a lot 1 unit wide; the caller scales it to the lot. Front +z (the street), side +x; the camera looks from (+x, +z).
import * as THREE from 'three';
import { mat, glow, tex, shade } from './materials.js';

// ---- breeds: coat colours and the shapes that tell them apart ----
//   pattern: tabby | mackerel | calico | tuxedo | bicolor | points | spots | none; ears: point | fold | tuft | big; fluff: a ruff and a big tail; flat: a short flat face
export const CAT_BREEDS = {
  cheese:   { ko: '치즈 태비', en: 'orange tabby', body: '#f2a654', mark: '#d9783a', belly: '#fff2dc', eye: '#1f1a1c', pattern: 'tabby' },
  mackerel: { ko: '고등어 태비', en: 'grey tabby', body: '#a3a8b0', mark: '#5e6470', belly: '#f6f6f3', eye: '#1f1a1c', pattern: 'mackerel' },
  calico:   { ko: '삼색이', en: 'calico', body: '#fbf6ec', mark: '#f0a050', mark2: '#3a3238', belly: '#ffffff', eye: '#1f1a1c', pattern: 'calico' },
  tuxedo:   { ko: '턱시도', en: 'tuxedo', body: '#2e2a32', belly: '#ffffff', eye: '#f2c94a', pattern: 'tuxedo', inner: '#f2a0b0' },
  white:    { ko: '흰 고양이', en: 'white cat', body: '#fbfbf7', belly: '#ffffff', eye: '#4a8fd8', pattern: 'none' },
  black:    { ko: '까만 고양이', en: 'black cat', body: '#2a2630', belly: '#3a3440', eye: '#f2c94a', pattern: 'none', inner: '#8a6a78' },
  siamese:  { ko: '샴', en: 'siamese', body: '#f3e6cf', mark: '#5a4034', belly: '#fbf3e4', eye: '#4a8fd8', pattern: 'points' },
  russian:  { ko: '러시안블루', en: 'russian blue', body: '#8d9cb0', belly: '#a3b0c2', eye: '#5cc070', pattern: 'none', inner: '#c9a9b4' },
  fold:     { ko: '스코티시폴드', en: 'scottish fold', body: '#efe2c8', mark: '#d8c09a', belly: '#fbf5e8', eye: '#c98a2e', pattern: 'tabby', ears: 'fold' },
  persian:  { ko: '페르시안', en: 'persian', body: '#fdf8f0', belly: '#ffffff', eye: '#e08a3a', pattern: 'none', fluff: true, flat: true },
  mainecoon:{ ko: '메인쿤', en: 'maine coon', body: '#8a6a4a', mark: '#4a3424', belly: '#efe4d4', eye: '#d0a030', pattern: 'tabby', ears: 'tuft', fluff: true },
  sphynx:   { ko: '스핑크스', en: 'sphynx', body: '#f2c8bc', belly: '#f6d6cc', eye: '#7ac08a', pattern: 'none', ears: 'big', inner: '#e8a0a0' },
  bengal:   { ko: '벵갈', en: 'bengal', body: '#e8b860', mark: '#6a4424', belly: '#fbecc8', eye: '#5cae4a', pattern: 'spots' },
  ragdoll:  { ko: '랙돌', en: 'ragdoll', body: '#f6efe4', mark: '#8a7464', belly: '#ffffff', eye: '#3a7fd8', pattern: 'points', fluff: true },
  british:  { ko: '브리티시쇼트헤어', en: 'british shorthair', body: '#9aa2ae', belly: '#aab2be', eye: '#e8902e', pattern: 'none', flat: true },
};
export const CAT_BREED_IDS = Object.keys(CAT_BREEDS);
const hash = (s) => { let h = 2166136261; for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619); return h >>> 0; };
/** A breed for a shop: the same shop is always the same cat, and one owner's shops differ. */
export const breedFor = (seed) => CAT_BREED_IDS[hash(seed) % CAT_BREED_IDS.length];

// ---- the coat, painted on an equirectangular texture (three's sphere: u .25 = front +z, .375 = toward the camera, .5 = +x side) ----
const coatCache = new Map();
function coatTex(id, faceBelly = true) {
  const k = id + ':' + faceBelly; if (coatCache.has(k)) return coatCache.get(k);
  const b = CAT_BREEDS[id], W = 256, H = 128, rnd = (() => { let s = hash(id); return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) >>> 0) / 4294967296); })();
  const t = tex(W, H, (g) => {
    g.fillStyle = b.body; g.fillRect(0, 0, W, H);
    const ell = (u, v, ru, rv, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(u * W, v * H, ru * W, rv * H, 0, 0, Math.PI * 2); g.fill(); };
    if (b.pattern === 'tabby' || b.pattern === 'mackerel') { g.strokeStyle = b.mark; g.lineCap = 'round';
      for (let i = 0; i < 18; i++) { const u = i / 18; if (Math.abs(u - .375) < .1) { g.lineWidth = 3; g.beginPath(); g.moveTo(u * W, 2); g.lineTo(u * W, H * .14); g.stroke(); continue; } g.lineWidth = b.pattern === 'mackerel' ? 3.5 : 5;
        g.beginPath(); g.moveTo(u * W, 4); g.quadraticCurveTo(u * W + 6, H * .3, u * W - 2, H * (.5 + rnd() * .1)); g.stroke(); } }
    const clearFace = (u, v, du = 0) => Math.abs(u - .375) < .13 + du && v > .22;
    if (b.pattern === 'calico') for (let i = 0, n = 0; i < 40 && n < 7; i++) { const u = rnd(), v = .1 + rnd() * .6, ru = .05 + rnd() * .05; if (clearFace(u, v, ru)) continue; n++; ell(u, v, ru, .1 + rnd() * .1, n % 3 ? b.mark : b.mark2); }
    if (b.pattern === 'spots') for (let i = 0; i < 60; i++) { const u = rnd(), v = .12 + rnd() * .62; if (clearFace(u, v)) continue; ell(u, v, .012 + rnd() * .01, .03 + rnd() * .02, b.mark); }
    if (b.pattern === 'tuxedo') ell(.36, .78, .13, .3, b.belly);
    if (faceBelly && b.pattern !== 'tuxedo') ell(.33, .8, .11, .24, b.belly);   // a pale belly toward the street and the camera
  });
  coatCache.set(k, t); return t;
}
const coatMat = (id, faceBelly) => mat(0xffffff, { map: coatTex(id, faceBelly) });

/** A point on an ellipsoid (centre c, radii r) in direction (yaw from +z toward +x, pitch up), and its outward normal. */
function onShell(c, r, yaw, pitch) {
  const d = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const k = 1 / Math.sqrt((d.x / r.x) ** 2 + (d.y / r.y) ** 2 + (d.z / r.z) ** 2), p = d.clone().multiplyScalar(k).add(c);
  const n = new THREE.Vector3((p.x - c.x) / r.x ** 2, (p.y - c.y) / r.y ** 2, (p.z - c.z) / r.z ** 2).normalize();
  return { p, n };
}
const CAM = Math.PI / 4;   // the camera's yaw: the face looks this way

/** opts: { wall, accent, signBg }. Returns { group, sign: { x, y, z } (the side board's centre), top } in lot-1 units. */
export function catShop(kind, breedId, { wall = '#f4ead8', accent = '#e2432f', signBg = '#2b5797' } = {}) {
  const b = CAT_BREEDS[breedId] ?? CAT_BREEDS.cheese, g = new THREE.Group();
  const add = (o) => { o.traverse?.(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); g.add(o); return o; };
  const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return add(o); };
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); return add(o); };
  const ink = glow('#1f1a1c'), white = glow('#ffffff'), blush = mat('#ff9fb2'), inner = mat(b.inner ?? '#f7a8b8');
  const bodyM = mat(b.body), pointM = mat(b.pattern === 'points' ? b.mark : b.body), bellyM = mat(b.belly);
  const awn = tex(32, 8, (gg) => { for (let i = 0; i < 8; i++) { gg.fillStyle = i % 2 ? '#fff8ea' : accent; gg.fillRect(i * 4, 0, 4, 8); } });
  box(1, .03, .94, mat('#c9c2b6'), 0, 0, 0);   // the lot's stone

  // a sticker on a shell: a flattened ball lying along the surface normal
  const onFace = (c, r, yaw, pitch, rad, sy, m, lift = 0) => { const { p, n } = onShell(c, r, yaw, pitch); const o = new THREE.Mesh(new THREE.SphereGeometry(rad, 18, 12), m);
    o.position.copy(p).addScaledVector(n, lift); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); o.scale.set(1, sy, .35); return add(o); };
  function face(c, r, p0 = .1) {   // eyes, sparkles, blush, nose, mouth on a head (centre c, radii r), looking at the camera; p0: how high on the shell
    const big = b.flat ? 1.15 : 1, ey = p0 - (b.flat ? .08 : 0), gap = .19;
    if (b.pattern === 'points') onFace(c, r, CAM, ey - .14, r.x * .22, .75, pointM, -.004);   // the dark muzzle
    for (const k of [-1, 1]) {
      onFace(c, r, CAM + k * gap, ey, r.x * .12 * big, 1.25, ink, .004);
      if (b.eye !== '#1f1a1c') onFace(c, r, CAM + k * gap, ey - .005, r.x * .1 * big, 1.2, glow(b.eye), .012);   // a coloured iris round the pupil
      onFace(c, r, CAM + k * gap, ey, r.x * .055 * big, 1.3, ink, .02);
      onFace(c, r, CAM + k * gap - .03, ey + .07, r.x * .035, 1, white, .03); onFace(c, r, CAM + k * gap + .025, ey - .05, r.x * .02, 1, white, .03);
      onFace(c, r, CAM + k * (gap + .1), ey - .16, r.x * .08, .55, blush, .002);
    }
    onFace(c, r, CAM, ey - .13, r.x * .04, .7, mat('#ff7f98'), .01);   // nose
    for (const k of [-1, 1]) { const { p, n } = onShell(c, r, CAM + k * .045, ey - .2); const m = new THREE.Mesh(new THREE.TorusGeometry(r.x * .045, r.x * .011, 6, 10, Math.PI), ink);
      m.position.copy(p).addScaledVector(n, .005); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); m.rotateZ(Math.PI); add(m); }   // ω
    for (const k of [-1, 1]) for (let i = 0; i < 2; i++) { const { p, n } = onShell(c, r, CAM + k * .3, ey - .14 - i * .05); const w = new THREE.Mesh(new THREE.BoxGeometry(r.x * .28, .006, .006), ink);
      w.position.copy(p).addScaledVector(n, .01); w.lookAt(p.clone().add(n)); w.rotateY(Math.PI / 2); w.rotateZ(k * (i ? -.15 : .1)); add(w); }   // whiskers
  }
  function ears(c, r) {   // standing up from the top of the head, their flat side to the camera, splayed a little outward on screen
    for (const k of [-1, 1]) {
      const { p } = onShell(c, r, CAM + k * .9, 1.0), e = new THREE.Group(); e.position.copy(p).add(new THREE.Vector3(0, -r.y * .12, 0));
      const s = r.x * (b.ears === 'big' ? .46 : .36), h = s * (b.ears === 'big' ? 2.3 : 1.9);
      if (b.ears === 'fold') { const f = new THREE.Mesh(new THREE.SphereGeometry(s * .75, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), pointM); f.scale.set(1, .5, .7); f.position.y = s * .1; f.rotation.x = .55; e.add(f); }
      else { const o = new THREE.Mesh(new THREE.ConeGeometry(s, h, 20), pointM); o.position.y = h * .45; o.scale.z = .45; e.add(o);
        const i = new THREE.Mesh(new THREE.ConeGeometry(s * .62, h * .7, 16), inner); i.position.set(0, h * .38, s * .2); i.scale.z = .3; e.add(i);
        if (b.ears === 'tuft') { const t = new THREE.Mesh(new THREE.ConeGeometry(s * .14, h * .55, 6), mat(b.mark)); t.position.y = h * 1.1; e.add(t); } }
      e.rotation.set(0, CAM, -k * .3); add(e);
    }
  }
  function tail(x, y, z, sz = 1) {
    const pts = [[0, 0, 0], [.08, .14, -.04], [.04, .3, -.06], [-.05, .4, -.02]].map(([a, bb, cc]) => new THREE.Vector3(x + a * sz, y + bb * sz, z + cc * sz));
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, (b.fluff ? .055 : .032) * sz, 10), b.pattern === 'points' ? pointM : bodyM); add(m);
    ball((b.fluff ? .055 : .034) * sz, b.pattern === 'points' ? pointM : bodyM, pts[3].x, pts[3].y, pts[3].z);
  }
  function door(x, z, w, h) {   // an arched door facing the street (+z) at (x, z)
    box(w + .03, h + .02, .02, mat('#c98a4e'), x, .03, z); box(w, h, .03, mat('#5a3b28'), x, .03, z + .004);
    const a = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, .03, 16, 1, false, 0, Math.PI), mat('#5a3b28')); a.rotation.set(Math.PI / 2, 0, Math.PI / 2); a.position.set(x, .03 + h, z + .004); add(a);
    ball(.012, glow('#ffd23a'), x + w * .3, .03 + h * .45, z + .025);
  }
  function awning(x, y, z, w) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, .14), mat(0xffffff, { map: awn, side: THREE.DoubleSide })); p.rotation.x = -.9; p.position.set(x, y, z); add(p); }
  function board(x, y, z) {   // the sign hanging from the side (+x); its picture is stamped by the renderer
    box(.02, .2, .2, mat(signBg), x, y - .1, z); box(.025, .015, .22, mat('#c98a4e'), x, y + .1, z); box(.025, .015, .22, mat('#c98a4e'), x, y - .115, z);
    return { x: x + .012, y, z };
  }
  function windowsRound(c, r, ys) { for (const [yaw, pitch] of ys) { onFace(c, r, yaw, pitch, .06, 1, mat('#c98a4e'), .002); onFace(c, r, yaw, pitch, .045, 1, mat('#9fd6f0'), .006); } }

  let sign, top;
  if (kind === 'head') {
    box(.84, .34, .78, mat(wall), 0, .03, -.02);
    for (const k of [-1, 1]) { box(.22, .16, .02, mat('#9fd6f0'), k * .25, .12, .375); box(.24, .18, .012, mat('#c98a4e'), k * .25, .11, .371); }
    for (const z of [-.22, .12]) box(.02, .16, .2, mat('#9fd6f0'), .425, .12, z);
    door(0, .372, .14, .22); awning(0, .37, .44, .76);
    const c = new THREE.Vector3(0, .62, -.02), r = new THREE.Vector3(.5, .36, .44);
    const head = ball(1, coatMat(breedId, false), c.x, c.y, c.z, r.x, r.y, r.z); head.rotation.y = 0;
    if (b.fluff) ball(1, bodyM, c.x, c.y - .2, c.z, r.x * 1.02, .14, r.z * 1.02);
    ears(c, r); face(c, r);
    for (const k of [-1, 1]) ball(.075, bodyM, k * .28, .4, .4, 1, .7, 1.1);
    tail(.42, .37, -.3, 1.2);
    sign = board(.45, .26, .22); top = c.y + r.y + .25;
  } else if (kind === 'hug') {
    const bc = new THREE.Vector3(0, .42, -.22);
    ball(1, coatMat(breedId, false), bc.x, bc.y, bc.z, .46, .44, .3);
    box(.66, .5, .56, mat(wall), 0, .03, .1); box(.72, .04, .62, mat(shade(accent, .8)), 0, .53, .1);
    for (const k of [-1, 1]) box(.16, .14, .02, mat('#9fd6f0'), k * .2, .18, .385);
    door(0, .385, .14, .22); awning(0, .32, .44, .6);
    const c = new THREE.Vector3(0, .84, -.06), r = new THREE.Vector3(.34, .28, .3);
    ball(1, coatMat(breedId, false), c.x, c.y, c.z, r.x, r.y, r.z); if (b.fluff) ball(1, bodyM, c.x, c.y - .18, c.z, .36, .1, .32);
    ears(c, r); face(c, r);
    for (const k of [-1, 1]) { const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.065, .38, 6, 12), bodyM); arm.position.set(k * .36, .5, .05); arm.rotation.x = Math.PI / 2 - .35; add(arm); ball(.08, bellyM, k * .35, .56, .36, 1, .8, 1); }
    tail(.4, .3, -.36, 1.2);
    sign = board(.34, .32, .25); top = c.y + r.y + .2;
  } else {   // body
    const c = new THREE.Vector3(0, .44, -.02), r = new THREE.Vector3(.48, .42, .44);
    ball(1, coatMat(breedId, true), c.x, c.y, c.z, r.x, r.y, r.z);
    if (b.fluff) ball(1, bodyM, c.x, c.y - .05, c.z, r.x * 1.03, .12, r.z * 1.03);
    ears(c, r); face(c, r, .42);
    door(-.02, .43, .15, .2); awning(-.02, .29, .5, .3);
    for (const k of [-1, 1]) ball(.08, bellyM, -.02 + k * .2, .06, .4, 1, .7, 1.1);
    windowsRound(c, r, [[Math.PI / 2 + .25, .05], [Math.PI / 2 + .8, .05]]);
    tail(.36, .12, -.32, 1.3);
    sign = board(.5, .36, .12); top = c.y + r.y + .2;
  }
  return { group: g, sign, top };
}
