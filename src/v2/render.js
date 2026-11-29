// Render a v2 building to a canvas at a fixed pixel scale (one tile = 40 px wide); the canvas grows with the building.
import * as THREE from 'three';
import { buildExterior } from './exterior.js';
import { buildSection } from './interior.js';
import { normalize } from './spec.js';
import { iconPixels } from './icons.js';
import { setTexel } from './materials.js';

const PPU = 40 / Math.SQRT2;

// ---------- the crisp look (borrowed from hybrid-voxel-sprite's T3 renderer): cel bands, contact shading and 1px outlines ----------
// Off by setCrisp(false) or opt.crisp === false, for comparing.
let CRISP = true;
export const setCrisp = (on) => { CRISP = !!on; };
let gradient = null;
function celRamp() {   // light bands, sampled with NEAREST so the steps stay hard
  if (gradient) return gradient;
  const steps = [150, 196, 232, 255], d = new Uint8Array(steps.flatMap(v => [v, v, v, 255]));   // four bands, kept bright so lit and shaded faces still read apart
  gradient = new THREE.DataTexture(d, steps.length, 1, THREE.RGBAFormat); gradient.minFilter = gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true;
  return gradient;
}
function toCel(root) {
  root.traverse(o => { if (!o.isMesh || !o.material?.isMeshLambertMaterial) return; const m = o.material;
    o.material = new THREE.MeshToonMaterial({ color: m.color, map: m.map, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, emissive: m.emissive, gradientMap: celRamp() }); });
}
/**
 * Post-process on the pixel grid, from a normal pass and a depth pass:
 * - a dark 1px outline outside the silhouette (tinted from the pixel it borders),
 * - inner lines where depth jumps (the nearer side darkens) and softer lines at sharp creases,
 * - contact shading: pixels with nearer neighbours around them (inside corners) darken a little.
 * soft: only the outline and big depth jumps (parts in front of others): a round character stays clean, not striped.
 */
function crispen(color, normal, depth, W, H, soft = false, lw = 1) {   // lw: line width in pixels (the render's resolution factor), so lines keep their weight
  const c = color.getContext('2d'), img = c.getImageData(0, 0, W, H), px = img.data;
  const n = normal.getContext('2d').getImageData(0, 0, W, H).data, d = depth.getContext('2d').getImageData(0, 0, W, H).data;
  const solid = (i) => n[i * 4 + 3] > 0, dep = (i) => 1 - d[i * 4] / 255,   /* depth pass writes 1 - z: near is bright */ nv = (i) => [n[i * 4] / 127.5 - 1, n[i * 4 + 1] / 127.5 - 1, n[i * 4 + 2] / 127.5 - 1];
  const src = new Uint8ClampedArray(px), dark = (i, k) => { px[i * 4] = src[i * 4] * k; px[i * 4 + 1] = src[i * 4 + 1] * k; px[i * 4 + 2] = src[i * 4 + 2] * k; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    if (!solid(i)) {   // outside: an outline pixel if it touches the building
      let j = -1; for (let r = 1; r <= lw && j < 0; r++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx * r, yy = y + dy * r; if (xx >= 0 && yy >= 0 && xx < W && yy < H && solid(yy * W + xx)) { j = yy * W + xx; break; } }
      if (j >= 0) { px[i * 4] = src[j * 4] * .42 + 8; px[i * 4 + 1] = src[j * 4 + 1] * .46 + 26; px[i * 4 + 2] = src[j * 4 + 2] * .5 + 62; px[i * 4 + 3] = 255; }   // a coloured outline: the colour it borders, darkened toward deep blue (never black)
      continue;
    }
    const di = dep(i), ni = nv(i); let k = 1, front = 0;
    if (!soft && y > 0 && (!solid(i - W) || dep(i - W) - di < -.02)) {   // rim light: a top edge facing the sun catches a warm line
      px[i * 4] = Math.min(255, src[i * 4] * 1.12 + 40); px[i * 4 + 1] = Math.min(255, src[i * 4 + 1] * 1.1 + 32); px[i * 4 + 2] = Math.min(255, src[i * 4 + 2] * 1.04 + 14); continue; }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let r = 1; r <= lw; r++) {
      const xx = x + dx * r, yy = y + dy * r; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const j = yy * W + xx; if (!solid(j)) continue;
      if (dep(j) - di > (soft ? .12 : .02)) k = Math.min(k, .74);                // I am in front of a jump: an inner outline
      if (soft || r > 1) continue;                                               // creases stay one pixel: fine detail inside a part
      const nj = nv(j); if (ni[0] * nj[0] + ni[1] * nj[1] + ni[2] * nj[2] < .5) k = Math.min(k, .9);   // a crease
    }
    if (soft) { if (k < 1) dark(i, k); continue; }
    // an inside corner: I sit behind the line through two opposite neighbours (a flat slanted wall stays on that line)
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (const r of [lw, 2 * lw, 3 * lw]) {
      const ax = x + dx * r, ay = y + dy * r, bx = x - dx * r, by = y - dy * r; if (ax < 0 || ay < 0 || bx < 0 || by < 0 || ax >= W || bx >= W || ay >= H || by >= H) continue;
      const a = ay * W + ax, b = by * W + bx; if (solid(a) && solid(b) && di - (dep(a) + dep(b)) / 2 > .006) front++; }
    k *= 1 - Math.min(.1, front * .03);                                           // inside corners and under eaves
    if (k < 1) dark(i, k);
  }
  c.putImageData(img, 0, 0);
}

export function renderBuilding(input, opt = {}) { return renderView(input, 'ext', opt).canvas; }

// ---------- the shared camera and render pipeline (buildings, cut-aways and voxel buttons all go through it) ----------
/** The fixed isometric camera: looking down 30°, turned 45°. */
function isoCamera(dist, far, yaw = Math.PI / 4, pitch = Math.PI / 6) {   // (other angles only for characters off the map)
  const dir = new THREE.Vector3(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, far);
  cam.position.copy(dir).multiplyScalar(dist); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  return { cam, right: new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up: new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1) };
}
const corners = (box) => { const out = []; for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) out.push(new THREE.Vector3(cx, cy, cz)); return out; };
/** Frame a box on whole pixels (ppu pixels per world unit) with a margin in pixels on each side; returns the canvas size. */
function frameBox({ cam, right, up }, box, ppu, pad) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of corners(box)) { const sx = p.dot(right), sy = p.dot(up); x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
  const L = Math.floor((x0 - pad.l / ppu) * ppu) / ppu, R = Math.ceil((x1 + pad.r / ppu) * ppu) / ppu, B = Math.floor((y0 - pad.b / ppu) * ppu) / ppu, T = Math.ceil((y1 + pad.t / ppu) * ppu) / ppu;
  Object.assign(cam, { left: L, right: R, bottom: B, top: T }); cam.updateProjectionMatrix();
  return { W: Math.round((R - L) * ppu), H: Math.round((T - B) * ppu) };
}
/**
 * Render the scene to a W×H canvas; with crisp, add the outline and corner shading from a normal and a depth pass.
 * skip(mesh): meshes left out of those passes (the ground, see-through ghosts).
 */
function shoot(scene, cam, box, W, H, { crisp, shadows = false, skip = () => false, soft = false, lw = 1, smooth = false }) {
  // smooth (the diorama look): smoothed edges and soft shadows, as in the short's village (out/diorama)
  const renderer = new THREE.WebGLRenderer({ antialias: smooth, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.setClearColor(0x000000, 0);
  if (shadows) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = smooth ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap; }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.render(scene, cam);
  const out = document.createElement('canvas'); out.width = W; out.height = H; out.getContext('2d').drawImage(renderer.domElement, 0, 0);
  if (crisp) {
    const hidden = []; scene.traverse(o => { if (o.isMesh && skip(o)) { hidden.push(o); o.visible = false; } });
    const pass = (material, near, far) => { scene.overrideMaterial = material; if (near !== undefined) { cam.near = near; cam.far = far; cam.updateProjectionMatrix(); }
      renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam); const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(renderer.domElement, 0, 0); return cv; };
    renderer.shadowMap.enabled = false; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    const nCan = pass(new THREE.MeshNormalMaterial());
    // a tight near/far around the subject gives the 8-bit depth enough steps
    let dn = Infinity, df = -Infinity; const camDir = new THREE.Vector3(); cam.getWorldDirection(camDir);
    for (const p of corners(box)) { const dd = p.sub(cam.position).dot(camDir); dn = Math.min(dn, dd); df = Math.max(df, dd); }
    const dCan = pass(new THREE.MeshDepthMaterial(), Math.max(.1, dn - 1), df + 1);
    scene.overrideMaterial = null; for (const o of hidden) o.visible = true;
    crispen(out, nCan, dCan, W, H, soft, lw);
  }
  renderer.dispose(); renderer.forceContextLoss?.();
  return out;
}
/** The warm sun (with or without shadows) and the sky light every render uses. */
function addLights(scene, shadows, mapSize = 2048, diorama = false) {
  const sun = new THREE.DirectionalLight(diorama ? 0xfff1d8 : 0xfff4dc, diorama ? 2.1 : 1.75); sun.position.set(-1.0, 3.4, 0.3).multiplyScalar(30);   // high sun: short shadows (a tall building's long shadow read as an overlay)
  if (shadows) { sun.castShadow = true; sun.shadow.mapSize.set(mapSize, mapSize); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 120 }); sun.shadow.bias = diorama ? -0.0004 : -0.0015; if (diorama) sun.shadow.radius = 3; }
  scene.add(sun, diorama ? new THREE.HemisphereLight(0xcdf2ff, 0xf5e2b8, 1.9) : new THREE.HemisphereLight(0xb8ecff, 0xe6d7a8, 2.25));   // a sky-blue fill: shaded sides turn cool and clear, not dark
}

/**
 * Render the exterior ('ext') or the stacked cross-section ('section'). Returns { canvas, labels: [{x, y, text, count}] } in canvas pixels.
 * opt.res: pixels per map pixel (1 = the map's 40 px tile; 2 draws the same picture with twice the detail, lines kept as thick). The result carries res.
 * opt.look: how a cut-away is drawn (see buildSection).
 * opt.diorama: the map's look since 2026-11-29 — the short's light, soft shadows, smoothed edges and no drawn outline.
 */
export function renderView(input, view = 'ext', opt = {}) {
  const spec = input.style_ ? input : normalize(input);   // normalized specs carry style_
  const res = opt.res === .5 ? .5 : Math.max(1, Math.round(opt.res ?? 1));   // .5: half the pixels, shown at twice the size (the map's chunky pixels)
  const scene = new THREE.Scene(), iso = isoCamera(100, 400), cam = iso.cam;
  addLights(scene, true, res > 1 ? 4096 : 2048, !!opt.diorama);   // finer pixels need a finer shadow map, or the shadows go blocky
  let labels = [], fixtures = [], plan = null, signSpot = null;
  if (view === 'section') { const sec = buildSection(spec, { owned: opt.owned, floor: opt.floor, look: opt.look }); scene.add(sec.group); labels = sec.labels; fixtures = sec.fixtures; plan = sec.plan; } else { setTexel(res < 1 ? 2.4 : 1); const root = buildExterior(spec); setTexel(1); scene.add(root); signSpot = root.userData.sign ?? null; }
  const crisp = opt.crisp ?? (opt.diorama ? false : CRISP);
  if (crisp && opt.cel) toCel(scene);   // cel bands dull the walls here, so they are off unless asked for
  const box = new THREE.Box3().setFromObject(scene), { W, H } = frameBox(iso, box, PPU * res, view === 'section' ? { l: 8 * res, r: 18 * res, b: 12 * res, t: 8 * res } : { l: 10 * res, r: 56 * res, b: 26 * res, t: 10 * res });
  // a building keeps room on the right and below for its shadow; a cut-away (a low floor plate) needs little, and every pixel saved is a bigger room on a phone
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: opt.diorama ? 0.26 : 0.36, color: 0x173f78 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  // one upper floor alone: the shadow falls under that floor, not on the ground far below it
  if (view === 'section' && plan?.floors?.length > 1 && opt.floor !== undefined) ground.position.y = (plan.floors[Math.max(0, Math.min(plan.floors.length - 1, opt.floor))].y || .14) - .14;
  const out = shoot(scene, cam, box, W, H, { crisp, smooth: !!opt.diorama, lw: Math.max(1, Math.round(res)), shadows: true, skip: (o) => o === ground || (o.material?.transparent && o.material.opacity < .6) });   // outlines on solid parts only
  out.dataset.levels = spec.levels;
  const v = new THREE.Vector3(), project = (x, y, z) => { v.set(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
  const [ax, ay] = project(0, 0, 0), anchor = { x: ax, y: ay };   // where the ground origin lands in the canvas
  const px = labels.map(l => { const [x, y] = project(l.pos.x, l.pos.y, l.pos.z); return { x, y, text: l.text, count: l.count }; });
  let sign = null; if (signSpot) { const [sx, sy] = project(signSpot.x, signSpot.y, signSpot.z); sign = { ...signSpot, sx, sy }; }
  if (sign && res >= 1) stampSign(out, sign, 1, res * (sign.scale ?? 1));   // scale: a smaller board than the usual 1.33-unit one (a cat building's)   // a half-size render is stamped by its caller after doubling (mapview chunky)
  return { canvas: out, labels: px, anchor, fixtures, plan, project, res, sign };
}

/**
 * Render a small voxel model the way buildings are rendered (same camera angle, light, outline and corner shading).
 * voxels: [[x, y, z, '#rrggbb'], ...] with y up; k: screen pixels per voxel unit. Returns a canvas.
 */
/** bounds: [[x0, y0, z0], [x1, y1, z1]] to frame several pictures alike (an animation's frames); else the voxels' own box. */
export function renderVoxels(voxels, { k = 3, crisp = true, bounds = null, yaw, pitch, character = false, diorama = false, unit = 1 } = {}) {
  // character: a figure off the map (the guide): its own angle, a light from the front and a clean outline
  // diorama: a prop on the map (2026-11-29) — the buildings' diorama light, a soft shadow on the ground, smoothed edges, no outline;
  // the canvas carries .anchor, where the ground origin lands. unit: world units per voxel (k stays pixels per voxel)
  if (diorama) return renderProp(voxels, k, unit);
  const scene = new THREE.Scene(), iso = isoCamera(300, 1000, yaw, pitch);
  if (character) { const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-.6, 1.2, 1.4).multiplyScalar(30); scene.add(key, new THREE.HemisphereLight(0xffffff, 0xa9b8c8, 1.9)); } else addLights(scene, false);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), voxels.length);
  const m = new THREE.Matrix4(), col = new THREE.Color(), box = new THREE.Box3();
  voxels.forEach(([x, y, z, c], i) => { m.makeTranslation(x + .5, y + .5, z + .5); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(c)); box.expandByPoint(new THREE.Vector3(x, y, z)); box.expandByPoint(new THREE.Vector3(x + 1, y + 1, z + 1)); });
  if (bounds) { box.makeEmpty(); box.expandByPoint(new THREE.Vector3(...bounds[0])); box.expandByPoint(new THREE.Vector3(bounds[1][0] + 1, bounds[1][1] + 1, bounds[1][2] + 1)); }
  scene.add(mesh);
  const { W, H } = frameBox(iso, box, k, { l: 2, r: 2, b: 2, t: 2 });
  return shoot(scene, iso.cam, box, W, H, { crisp, soft: character });
}

function renderProp(voxels, k, unit) {
  const scene = new THREE.Scene(), iso = isoCamera(300, 1000);
  addLights(scene, true, 2048, true);
  // a voxel [x, y, z, colour, true] glows: its own colour whatever the light (a lit bulb)
  const m = new THREE.Matrix4(), col = new THREE.Color(), box = new THREE.Box3(), geo = new THREE.BoxGeometry(unit, unit, unit);
  for (const glow of [false, true]) { const list = voxels.filter(v => !!v[4] === glow); if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(geo, glow ? new THREE.MeshBasicMaterial() : new THREE.MeshLambertMaterial(), list.length);
    list.forEach(([x, y, z, c], i) => { m.makeTranslation((x + .5) * unit, (y + .5) * unit, (z + .5) * unit); mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(c));
      box.expandByPoint(new THREE.Vector3(x * unit, y * unit, z * unit)); box.expandByPoint(new THREE.Vector3((x + 1) * unit, (y + 1) * unit, (z + 1) * unit)); });
    mesh.castShadow = true; mesh.receiveShadow = !glow; scene.add(mesh); }
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.26, color: 0x173f78 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const ppu = k / unit, { W, H } = frameBox(iso, box, ppu, { l: 4, r: Math.round(ppu * 1.2) + 4, b: Math.round(ppu * .6) + 4, t: 4 });   // room right and below for the shadow
  const out = shoot(scene, iso.cam, box, W, H, { crisp: false, smooth: true, shadows: true });
  const v = new THREE.Vector3(0, 0, 0).project(iso.cam); out.anchor = { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
  return out;
}

/**
 * Stamp a sign's picture onto a rendered building in crisp pixels: the 16×16 pictogram, k canvas pixels per picture pixel, sheared 2:1
 * the way the wall it hangs on runs (front: down to the right, side: up to the right). sign: from renderView, its sx, sy at scale `at`
 * (a half-size render doubled: at = 2).
 */
export function stampSign(canvas, sign, at = 1, k = 1) {
  const ic = iconPixels(sign.icon, sign.fg, sign.bg), g = canvas.getContext('2d'), dir = sign.face === 'side' ? -1 : 1;
  g.imageSmoothingEnabled = false;
  const x0 = Math.round(sign.sx * at - 8 * k), y0 = Math.round(sign.sy * at - 8 * k - dir * 4 * k);
  for (let i = 0; i < 16; i++) g.drawImage(ic, i, 0, 1, 16, x0 + i * k, y0 + dir * Math.floor(i / 2) * k, k, 16 * k);
}
