// Drawing the town's walkers on the map in the diorama look (2026-11-29): a little rounded figure with a soft shadow, a bubble with
// what they want, a crown on a VIP. The map is drawn at the screen's resolution, so these are smooth shapes, not pixel blocks.
// The simulation that moves them is townsim.js; this file only reads them.
import { NEEDS } from './townsim.js';

// ---------- drawing ----------
const SHIRTS = ['#ef5a4a', '#3d9ee0', '#ffc94a', '#4fbf7a', '#a07ad0', '#ff9a62', '#fff8ea', '#3f5f84'];   // the island palette's accents: no near-black
const HAIR = ['#6b4630', '#3f5f84', '#e0aa48', '#8a5a3c', '#c8544a', '#4f3a5c'];
const ICON = {
  food: (g, x, y) => { g.fillRect(x, y + 3, 7, 1); g.fillRect(x + 1, y + 4, 5, 2); g.fillRect(x + 2, y, 1, 3); g.fillRect(x + 4, y, 1, 3); },
  cafe: (g, x, y) => { g.fillRect(x + 1, y + 1, 4, 5); g.fillRect(x + 5, y + 2, 1, 2); g.fillRect(x, y + 6, 6, 1); },
  shop: (g, x, y) => { g.fillRect(x + 1, y + 2, 5, 5); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 4, y, 1, 2); g.fillRect(x + 2, y, 3, 1); },
  fun: (g, x, y) => { g.fillRect(x + 3, y, 1, 7); g.fillRect(x, y + 3, 7, 1); g.fillRect(x + 1, y + 1, 5, 5); },
  rest: (g, x, y) => { g.fillRect(x, y + 3, 7, 2); g.fillRect(x, y + 1, 1, 5); g.fillRect(x + 6, y + 4, 1, 2); g.fillRect(x + 1, y + 2, 2, 1); },
};
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(v * k))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const dot = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
export function drawPerson(g, pr, p) {
  const [x, y] = pr.P(p.x + (p.dir === 'z' ? p.side : 0), p.z + (p.dir === 'x' ? p.side : 0));
  const walk = !(p.wait > 0 || p.inQueue), ph = p.t * 10, bob = walk ? Math.abs(Math.sin(ph)) * 1.1 : 0, step = walk ? Math.sin(ph) : 0;
  const shirt = SHIRTS[p.shirt], hair = HAIR[(p.shirt * 3 + 1) % HAIR.length];
  g.fillStyle = 'rgba(40,110,90,.22)'; g.beginPath(); g.ellipse(x + 1, y + .4, 3.8, 1.5, 0, 0, 7); g.fill();   // a soft shadow, a little away from the sun
  g.fillStyle = '#4a6a90'; rr(g, x - 2.3, y - 3.8 - Math.max(0, step) * .8, 1.9, 3.8, .95); rr(g, x + .4, y - 3.8 - Math.max(0, -step) * .8, 1.9, 3.8, .95);   // legs, one lifted at a time
  const by = y - 3.2 - bob;
  g.fillStyle = shade(shirt, .8); rr(g, x - 3, by - 5.6, 6, 6, 2.4);   // body: the shaded side, then the lit front
  g.fillStyle = shirt; rr(g, x - 3, by - 5.6, 5, 5.4, 2.3);
  g.fillStyle = 'rgba(255,255,255,.28)'; rr(g, x - 2.4, by - 5.1, 2.4, 1.8, .9);
  g.fillStyle = shade(shirt, .85); dot(g, x - 3.1, by - 3 + step * .5, 1); dot(g, x + 3.1, by - 3 - step * .5, 1);   // hands swinging
  const hy = by - 8.2;
  g.fillStyle = '#f5cfa4'; dot(g, x, hy, 2.7);   // head
  g.fillStyle = hair; g.beginPath(); g.arc(x, hy - .2, 2.85, Math.PI * 1.02, Math.PI * 1.98); g.quadraticCurveTo(x + 1, hy - .6, x - 2.8, hy); g.fill();   // hair over the top
  g.fillStyle = 'rgba(255,255,255,.35)'; dot(g, x - 1, hy - 1.6, .7);
  if (p.vip) { g.fillStyle = '#ffd23a'; g.beginPath(); g.moveTo(x - 2.4, hy - 2.6); g.lineTo(x - 2.4, hy - 5); g.lineTo(x - 1.2, hy - 3.8); g.lineTo(x, hy - 5.4); g.lineTo(x + 1.2, hy - 3.8); g.lineTo(x + 2.4, hy - 5); g.lineTo(x + 2.4, hy - 2.6); g.closePath(); g.fill(); }
  if (p.need && !p.inQueue) {           // speech bubble with what they want
    const bx = Math.round(x - 5.5), bt = Math.round(by - 23);
    g.fillStyle = 'rgba(40,80,110,.18)'; rr(g, bx + .6, bt + .8, 11, 10, 3.5);
    g.fillStyle = '#ffffff'; rr(g, bx, bt, 11, 10, 3.5); g.beginPath(); g.moveTo(bx + 4, bt + 9.5); g.lineTo(bx + 7, bt + 9.5); g.lineTo(bx + 5, bt + 12.5); g.fill();
    g.fillStyle = NEEDS[p.need].color; ICON[p.need](g, bx + 2, bt + 2);
  } else if (p.mood === 2 && p.wait <= 0) { g.fillStyle = '#8b9a9c'; dot(g, x - 4.5, by - 14, 1); dot(g, x, by - 14.6, 1); dot(g, x + 4.5, by - 14, 1); }
}
export function drawNeedIcon(g, need, x, y) { g.fillStyle = NEEDS[need].color; ICON[need](g, x, y); }
