// filename: web/js/ui/icons.js
// Inline SVG: UI icons, isometric template thumbnails (drawn from the real
// template generators, so they always match), and style elevation previews.

import { TEMPLATES } from '../templates.js';
import { legPoints } from '../templates.js';

const P = {
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>',
  open: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H3z"/><path d="M3 10h18l-2 9H5z"/>',
  save: '<path d="M5 3h11l3 3v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
  dup: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>',
  up: '<path d="M12 21V9M7 14l5-5 5 5M5 3h14"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  book: '<path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z"/>',
  wrench: '<path d="M14.7 6.3a4 4 0 0 0 5 5L13 18l-3 3-4-4 3-3 6.7-6.7"/><path d="M6 14l4 4"/>',
  cube: '<path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18M3 15h18M9 4v16"/>',
  gate: '<path d="M4 20V5M20 20V5M7 7h10v11H7zM10 7v11M14 7v11"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
};
export const icon = (n, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

// ---------- isometric template thumbnails ----------
const C30 = Math.cos(Math.PI / 6), S30 = 0.5;
const iso = (x, y, z) => [(x - y) * C30, (x + y) * S30 - z];
const FACE = { concrete: ['#e4e2de', '#cfccc6', '#bdb9b2'], deck: ['#c9a27c', '#a9825e', '#94704f'], wood: ['#9b7756', '#80603f', '#6e5236'] };

export function templateThumb(key, sys = { mounting: 'top-plate' }) {
  const t = TEMPLATES[key];
  if (!t?.gen) {
    return `<svg viewBox="0 0 160 90"><g fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".75"><path d="M22 66 60 44l38 14 40-26"/><circle cx="22" cy="66" r="3.5" fill="currentColor"/><circle cx="60" cy="44" r="3.5" fill="currentColor"/><circle cx="98" cy="58" r="3.5" fill="currentColor"/><circle cx="138" cy="32" r="3.5" fill="currentColor"/></g><path d="M112 70l20-20 6 6-20 20h-6z" fill="#e0592a" opacity=".9"/></svg>`;
  }
  const r = t.gen({ ...t.defaults }, sys);
  const polys = [];
  const boxes = r.context.filter((c) => c.mat !== 'wall' && c.type === 'box' && c.support !== false || (c.type === 'box' && c.mat === 'wood' && c.z1 - c.z0 > 20));
  boxes.sort((a, b) => (a.x0 + a.x1 + a.y0 + a.y1) / 2 + a.z0 * 0.01 - ((b.x0 + b.x1 + b.y0 + b.y1) / 2 + b.z0 * 0.01));
  const all = [];
  for (const c of boxes) {
    const f = FACE[c.mat] || FACE.concrete;
    const p = (x, y, z) => iso(x, y, z).map((v) => v.toFixed(1)).join(',');
    all.push(`<polygon points="${p(c.x0, c.y1, c.z1)} ${p(c.x1, c.y1, c.z1)} ${p(c.x1, c.y1, c.z0)} ${p(c.x0, c.y1, c.z0)}" fill="${f[1]}"/>`);
    all.push(`<polygon points="${p(c.x1, c.y0, c.z1)} ${p(c.x1, c.y1, c.z1)} ${p(c.x1, c.y1, c.z0)} ${p(c.x1, c.y0, c.z0)}" fill="${f[2]}"/>`);
    all.push(`<polygon points="${p(c.x0, c.y0, c.z1)} ${p(c.x1, c.y0, c.z1)} ${p(c.x1, c.y1, c.z1)} ${p(c.x0, c.y1, c.z1)}" fill="${f[0]}"/>`);
  }
  for (const c of r.context.filter((q) => q.type === 'ramp')) {
    const p = (x, y, z) => iso(x, y, z).map((v) => v.toFixed(1)).join(',');
    all.push(`<polygon points="${p(c.x0, c.y0, c.za)} ${p(c.x1, c.y0, c.za)} ${p(c.x1, c.y1, c.zb)} ${p(c.x0, c.y1, c.zb)}" fill="${FACE.concrete[0]}"/>`);
    all.push(`<polygon points="${p(c.x1, c.y0, c.za)} ${p(c.x1, c.y1, c.zb)} ${p(c.x1, c.y1, 0)} ${p(c.x1, c.y0, 0)}" fill="${FACE.concrete[2]}"/>`);
  }
  // rails
  const rails = [];
  for (const path of r.paths) {
    const pts = legPoints(path);
    const H = path.mount === 'wall' ? 36 : 38;
    const d = pts.map((q, i) => `${i ? 'L' : 'M'}${iso(q[0], q[1], q[2] + H).map((v) => v.toFixed(1)).join(' ')}`).join('');
    rails.push(`<path d="${d}" fill="none" stroke="#1d1f22" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`);
    if (path.mount !== 'wall') for (const q of pts) { const a = iso(q[0], q[1], q[2]), b = iso(q[0], q[1], q[2] + H); rails.push(`<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}" stroke="#1d1f22" stroke-width="4"/>`); }
  }
  polys.push(...all, ...rails);
  // fit viewBox
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (x, y, z) => { const [a, b] = iso(x, y, z); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); };
  for (const c of r.context.filter((q) => q.mat !== 'wall')) { grow(c.x0, c.y0, c.z1 ?? c.za); grow(c.x1, c.y1, 0); grow(c.x0, c.y1, 0); grow(c.x1, c.y0, c.z1 ?? c.za); }
  for (const path of r.paths) for (const q of legPoints(path)) { grow(q[0], q[1], q[2] + 40); grow(q[0], q[1], q[2]); }
  const pad = 14, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2;
  return `<svg viewBox="${(x0 - pad).toFixed(0)} ${(y0 - pad).toFixed(0)} ${w.toFixed(0)} ${h.toFixed(0)}" preserveAspectRatio="xMidYMid meet">${polys.join('')}</svg>`;
}

// ---------- style elevation previews ----------
export function styleThumb(style) {
  const ink = 'currentColor';
  const post = (x) => `<rect x="${x}" y="14" width="7" height="66" fill="${ink}"/>`;
  let fill = '';
  const top = `<rect x="14" y="12" width="132" height="6" fill="${ink}"/>`;
  const bot = `<rect x="20" y="66" width="120" height="4" fill="${ink}"/>`;
  switch (style) {
    case 'picket': fill = top + bot + Array.from({ length: 14 }, (_, i) => `<rect x="${27 + i * 8.2}" y="18" width="2.4" height="48" fill="${ink}"/>`).join(''); break;
    case 'horizontal': fill = top + Array.from({ length: 6 }, (_, i) => `<rect x="20" y="${26 + i * 8.5}" width="120" height="3" fill="${ink}"/>`).join(''); break;
    case 'cable': fill = top + Array.from({ length: 11 }, (_, i) => `<line x1="20" x2="140" y1="${23 + i * 5}" y2="${23 + i * 5}" stroke="${ink}" stroke-width="1"/>`).join(''); break;
    case 'glass': fill = `<rect x="10" y="10" width="140" height="7" rx="3.5" fill="${ink}"/><rect x="24" y="20" width="112" height="54" fill="#8cc7d2" opacity=".45" stroke="#6aa9b5"/>` + [26, 128].map((x) => [26, 64].map((y) => `<rect x="${x}" y="${y}" width="6" height="5" fill="${ink}"/>`).join('')).join(''); break;
    case 'frameless': return `<svg viewBox="0 0 160 90"><rect x="8" y="12" width="144" height="5" rx="2.5" fill="${ink}"/><rect x="10" y="17" width="68" height="56" fill="#8cc7d2" opacity=".5" stroke="#6aa9b5"/><rect x="82" y="17" width="68" height="56" fill="#8cc7d2" opacity=".5" stroke="#6aa9b5"/><rect x="6" y="72" width="148" height="9" fill="#9aa0a6"/></svg>`;
    case 'mesh': fill = top + bot + `<rect x="20" y="18" width="120" height="48" fill="url(#mesh)" />`; break;
    case 'ornamental': fill = `<rect x="14" y="12" width="132" height="5" fill="${ink}"/>` + bot + Array.from({ length: 12 }, (_, i) => { const x = 28 + i * 9.6; return `<rect x="${x}" y="17" width="2.4" height="49" fill="${ink}"/><rect x="${x - 1}" y="22" width="4.4" height="2" fill="${ink}"/><rect x="${x - 1}" y="59" width="4.4" height="2" fill="${ink}"/>${i % 3 === 1 ? `<ellipse cx="${x + 1.2}" cy="42" rx="3.6" ry="6" fill="none" stroke="${ink}" stroke-width="1.6"/>` : ''}`; }).join('') + `<circle cx="16.5" cy="9" r="3.6" fill="${ink}"/><circle cx="143.5" cy="9" r="3.6" fill="${ink}"/>`; break;
    default: fill = top;
  }
  return `<svg viewBox="0 0 160 90"><defs><pattern id="mesh" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0L5 5M5 0L0 5" stroke="${ink}" stroke-width=".6" opacity=".7"/></pattern></defs>${post(13)}${post(140)}${fill}<rect x="0" y="80" width="160" height="3" fill="${ink}" opacity=".2"/></svg>`;
}
