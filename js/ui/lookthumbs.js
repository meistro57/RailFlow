// filename: web/js/ui/lookthumbs.js
// Card thumbnails for the look book: one bay elevation drawn from the same generator the
// 3D view and the takeoff use (js/ornament.js), so the picture always matches the price.

import { LOOKS } from '../data/looks.js';
import { lookBay } from '../ornament.js';
import { defaultSections, oriented } from '../data/sections.js';

const cache = new Map();
const H = 42, BAY = 69, POST = 2, CAP = 1, CH = 0.5, BOT = 3;

export function lookThumb(key) {
  if (cache.has(key)) return cache.get(key);
  const look = LOOKS[key];
  if (!look) return '';
  const secs = Object.fromEntries(defaultSections().map((s) => [s.key, s]));
  const S = (k) => secs[k];
  const roll = look.roll || 0;
  const arc = (s) => {
    if (!roll) return 0;
    const hw = BAY / 2, R = (hw * hw + roll * roll) / (2 * roll), u = s - BAY / 2;
    return Math.max(0, Math.sqrt(Math.max(0, R * R - u * u)) - (R - roll));
  };
  const zTop0 = H - CAP - CH, zLo = BOT + CH;
  const members = [];
  const c0 = POST / 2, c1 = BAY - POST / 2;
  if (look.style === 'horizontal') {
    const bar = S(look.infill), g = look.gap, Hc = zTop0 - zLo;
    const m = Math.max(0, Math.ceil((Hc - g) / (bar.a + g) - 1e-9)), act = (Hc - m * bar.a) / (m + 1);
    for (let q = 0; q < m; q++) { const z = zLo + act * (q + 1) + bar.a * q + bar.a / 2; members.push({ a: [c0, 0, z], b: [c1, 0, z], w: bar.b, d: bar.a }); }
  } else {
    lookBay(key, look, {
      c0, c1, zLo, zTop: (s) => zTop0 + arc(s), pic: oriented(S(look.infill), look.orient), gap: look.gap, S, bottom: S('CH1.5x.5x1/8'),
      P3: (s, z, off = 0) => [s, off, z], dir: [1, 0], tag: null, k: 1, noAudit: true,
      push: (m) => members.push(m), addLin() {}, addPart() {}, orn() {}, cast() {},
    });
  }
  // fit the bay (plus a little post) into the 160 x 90 card thumb
  const x0 = -3, x1 = BAY + 3, zMax = H + roll + 1;
  const k = Math.min(152 / (x1 - x0), 82 / zMax);
  const ox = (160 - (x1 - x0) * k) / 2, X = (x) => ox + (x - x0) * k, Z = (z) => 86 - z * k;
  const f = (v) => v.toFixed(2);
  const out = [];
  const rect = (xa, xb, za, zb) => out.push(`<rect x="${f(X(xa))}" y="${f(Z(zb))}" width="${f(Math.max(0.5, (xb - xa) * k))}" height="${f(Math.max(0.5, (zb - za) * k))}"/>`);
  for (const px of [0, BAY]) rect(px - POST / 2, px + POST / 2, 0, zTop0);
  rect(c0, c1, BOT, BOT + CH);
  if (roll) {
    const pts = Array.from({ length: 33 }, (_, j) => { const s = -POST / 2 + (BAY + POST) * j / 32; return [s, zTop0 + arc(s)]; });
    out.push(`<path d="M${pts.map(([s, z]) => `${f(X(s))},${f(Z(z + CH / 2))}`).join(' L')}" fill="none" stroke="currentColor" stroke-width="${f(CH * k)}"/>`);
    out.push(`<path d="M${pts.map(([s, z]) => `${f(X(s))},${f(Z(z + CH + CAP / 2))}`).join(' L')}" fill="none" stroke="currentColor" stroke-width="${f(CAP * k)}"/>`);
  } else {
    rect(-POST / 2, BAY + POST / 2, zTop0, zTop0 + CH);
    rect(-POST / 2 - 0.125, BAY + POST / 2 + 0.125, zTop0 + CH, H);
  }
  const lines = [], ticks = [];
  let twistN = 0;
  for (const m of members) {
    const [ax, , az] = m.a, [bx, , bz] = m.b;
    const len = Math.hypot(bx - ax, bz - az); if (len < 1e-6) continue;
    const ip = m.ip ?? m.d;
    if (Math.abs(bz - az) / len > 0.999) {
      rect(ax - ip / 2, ax + ip / 2, Math.min(az, bz), Math.max(az, bz));
      if (m.role === 'twist' && (twistN++ % 3 === 0)) ticks.push(`<line x1="${f(X(ax - ip / 2))}" y1="${f(Z(az + 0.2))}" x2="${f(X(ax + ip / 2))}" y2="${f(Z(bz - 0.2))}"/>`);
    } else lines.push(`<line x1="${f(X(ax))}" y1="${f(Z(az))}" x2="${f(X(bx))}" y2="${f(Z(bz))}" stroke-width="${f(Math.max(0.55, ip * k))}"/>`);
  }
  const svg = `<svg viewBox="0 0 160 90" aria-hidden="true"><g fill="currentColor">${out.join('')}</g><g stroke="currentColor" stroke-linecap="round" fill="none">${lines.join('')}</g><g stroke="#fff" stroke-width=".5" opacity=".85">${ticks.join('')}</g><rect x="0" y="86" width="160" height="3" fill="currentColor" opacity=".2"/></svg>`;
  cache.set(key, svg);
  return svg;
}
