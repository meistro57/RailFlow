// filename: web/js/ornament.js
// One bay of look-book infill (js/data/looks.js): members for the 3D view, a takeoff (bar
// stock, castings, shop pieces) and the largest opening for the code check.
//
// Coordinates are local to the bay: s = distance along the run, z = height above the rail
// line at s (so a stair bay is sheared, the way a raked guard is built). Heights are drawn
// for a 42" guard — infill from 3-1/2" to 40-1/2" — and scaled to the job's infill height.
//
// Stock pieces (pickets, rings, rungs, arches, loops, scrolls, rolled rails) go to the
// bill as linear feet of their section plus shop hours per piece. Castings (knuckles,
// spears, collars, baskets, panels, balusters) go to the parts list; they are drawn but
// add no bar stock.

import { isRound } from './data/sections.js';

const ZB0 = 3.5, ZT0 = 40.5, H0 = ZT0 - ZB0; // reference bay
const TAU = Math.PI * 2, DEG = Math.PI / 180;

// ---------------------------------------------------------------- 2D curve helpers
export const spiralCW = (xc, zc, R, a0, sweep, shrink = 0.6, n = 30) =>
  Array.from({ length: n + 1 }, (_, k) => [xc + R * (1 - shrink * k / n) * Math.cos(a0 - sweep * k / n), zc + R * (1 - shrink * k / n) * Math.sin(a0 - sweep * k / n)]);
export const spiralCCW = (xc, zc, R, a0, sweep, shrink = 0.6, n = 30) =>
  Array.from({ length: n + 1 }, (_, k) => [xc + R * (1 - shrink * k / n) * Math.cos(a0 + sweep * k / n), zc + R * (1 - shrink * k / n) * Math.sin(a0 + sweep * k / n)]);
const cr = (p0, p1, p2, p3, u) => 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3);
/** Catmull-Rom through P (n points per span) */
function crPath(P, n = 6) {
  const Q = [P[0], ...P, P[P.length - 1]], out = [];
  for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < n; k++) { const u = k / n; out.push([0, 1].map((j) => cr(Q[i - 1][j], Q[i][j], Q[i + 1][j], Q[i + 2][j], u))); }
  out.push(Q[Q.length - 2]);
  return out;
}
// Belly bar: offset out of the rail plane (negative = away from the walking side) by height fraction.
const BELLY = [[0, 0], [0.06, -1.6], [0.18, -4.6], [0.3, -6.0], [0.42, -5.4], [0.55, -3.4], [0.68, -1.3], [0.8, -0.1], [0.9, 0.25], [1, 0]];
export function bellyOffset(t) {
  const P = [BELLY[0], ...BELLY, BELLY[BELLY.length - 1]];
  for (let i = 1; i < P.length - 2; i++) {
    if (t <= P[i + 1][0] || i === P.length - 3) {
      const t0 = P[i][0], t1 = P[i + 1][0], u = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
      return cr(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1], u);
    }
  }
  return 0;
}
const circle = (cx, cz, R, n = 28) => Array.from({ length: n }, (_, t) => [cx + R * Math.cos(t * TAU / n), cz + R * Math.sin(t * TAU / n)]);

// Largest-opening results are cached by bay shape: every bay of a run is usually the same.
const AUDIT = new Map();

/**
 * Build one bay. B carries the bay and the model hooks:
 *   c0, c1      clear span between post faces (s)
 *   zLo         top of the bottom rail;  zTop(s) underside of the top rail
 *   pic, gap    main picket section and clear gap;  S(key) section lookup
 *   P3(s,z,off) local -> plan point;  dir, tag, k (slope factor)
 *   push(member), addLin(sec, inches, role), addPart(role, qty), orn(kind, qty), cast(qty)
 * Returns { gap, pickets } — gap is the largest clear opening a 4" sphere could pass through.
 */
export function lookBay(key, look, B) {
  const { c0, c1, zLo } = B;
  const Wc = c1 - c0, T = (s) => B.zTop(s);
  const T0 = Math.min(T(c0), T(c1));
  const Hc = T0 - zLo, sc = Hc / H0;
  const zAt = (abs) => zLo + (abs - ZB0) * sc; // reference height -> this bay
  const pic = B.pic, pw = pic.a;
  const flat = B.S('FB1/4x1/2'), rd = B.S('RD1/2') || pic, sq12 = B.S('SQ1/2') || pic, ch = B.S('CH1.5x.5x1/8') || B.bottom;
  const prim = [];
  // Cast inserts and balusters are screened by their outline: the openings inside a casting
  // are the maker's to certify (the code check says so).
  const solids = [];
  const block = (s0, s1, z0, z1) => solids.push([s0, s1, z0, z1]);
  const dir = B.dir;

  // ---- primitives ----
  function seg(role, s0, z0, s1, z1, ip, op, o = {}) {
    const a = B.P3(s0, z0, o.off0 || 0), b = B.P3(s1, z1, o.off1 || 0);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (!(len > 1e-6)) return 0;
    // The viewer sizes a box by w along cross(axis, up) (or along `side` for a plumb member)
    // and by d across that. Work out which of those lies in the railing plane.
    const vertical = Math.abs(b[2] - a[2]) / len > 0.999;
    const hx = b[1] - a[1], hy = a[0] - b[0], hl = Math.hypot(hx, hy);
    const wInPlane = vertical || (hl > 1e-9 && Math.abs(hx * dir[0] + hy * dir[1]) / hl > 0.7);
    B.push({ role, g: o.round ? 'cyl' : 'box', mat: 'metal', a, b, side: o.side || dir, w: wInPlane ? ip : op, d: wInPlane ? op : ip, ip, tag: B.tag });
    prim.push([s0, z0, s1, z1, ip / 2]);
    return len;
  }
  function path(role, pts, ip, op, o = {}) {
    let L = 0;
    const n = pts.length, last = o.closed ? n : n - 1;
    for (let i = 0; i < last; i++) { const p = pts[i], q = pts[(i + 1) % n]; L += seg(role, p[0], p[1], q[0], q[1], ip, op, { ...o, off0: p[2] || 0, off1: q[2] || 0 }); }
    return L;
  }
  /** shop piece from bar stock */
  function piece(sec, pts, kind, closed = false, role = 'orn') {
    if (!sec) return 0;
    const L = path(role, pts, Math.min(sec.a, sec.b), Math.max(sec.a, sec.b), { closed, round: isRound(sec) });
    B.addLin(sec, L, 'orn');
    if (kind) B.orn(kind, 1);
    return L;
  }
  /** cast / forged part outline (drawn only) */
  const cpath = (pts, r = 0.22) => path('casting', pts, 2 * r, 2 * r, { round: true });
  function picket(s, z0, z1, sec = pic) {
    if (!sec || z1 - z0 < 0.05) return;
    seg('picket', s, z0, s, z1, sec.a, sec.b, { round: isRound(sec) });
    B.addLin(sec, z1 - z0, 'picket');
  }
  function lathe(s, prof, role = 'casting') {
    for (let i = 0; i < prof.length - 1; i++) {
      const [z0, r0] = prof[i], [z1, r1] = prof[i + 1];
      if (z1 - z0 < 1e-4) continue;
      const d = Math.max(0.1, r0 + r1);
      B.push({ role, g: 'cyl', mat: 'metal', a: B.P3(s, z0), b: B.P3(s, z1), side: dir, w: d, d, tag: B.tag });
      prim.push([s, z0, s, z1, d / 2]);
    }
  }
  const box = (role, s, z0, z1, w) => seg(role, s, z0, s, z1, w, w);
  function twist(s, z0, z1, turns = 3, sec = pic) {
    if (z1 - z0 < 0.1) return;
    const n = Math.max(6, Math.round(turns * 8));
    for (let i = 0; i < n; i++) {
      const ang = TAU * turns * (i + 0.5) / n + Math.PI / 4;
      const side = [dir[0] * Math.cos(ang) - dir[1] * Math.sin(ang), dir[0] * Math.sin(ang) + dir[1] * Math.cos(ang)];
      seg('twist', s, z0 + (z1 - z0) * i / n, s, z0 + (z1 - z0) * (i + 1) / n, sec.a, sec.b, { side });
    }
    B.addLin(sec, z1 - z0, 'picket');
    B.orn('twist', 1);
  }
  const cast = (role, q = 1) => { B.addPart(role, q); B.cast(q); };
  function knuckle(s, z, sz, h) { lathe(s, [[z - h / 2, 0.32], [z - h / 4, sz / 2], [z, sz / 2 * 1.08], [z + h / 4, sz / 2], [z + h / 2, 0.32]]); cast('ornKnuckle'); }
  function basket(s, zc, L = 4.5, R = 0.95) { lathe(s, Array.from({ length: 13 }, (_, k) => [zc - L / 2 + L * k / 12, 0.32 + (R - 0.32) * Math.sin(Math.PI * k / 12) ** 0.8])); cast('ornBasket'); }
  function spear(s, zt) { lathe(s, [[zt - 3.0, 0.28], [zt - 2.4, 0.5], [zt - 1.7, 0.62], [zt - 1.2, 0.32], [zt, 0.02]]); cast('ornSpear'); }
  function collar(s, z0, z1, w) { box('casting', s, z0, z1, w); cast('ornCollar'); }
  const ball = (s, z, r) => lathe(s, [[z - r, 0.05], [z - r * 0.7, r * 0.7], [z, r], [z + r * 0.7, r * 0.7], [z + r, 0.05]]);
  function rail(zc) { if (!ch) return; seg('subrail', c0, zc, c1, zc, ch.a, ch.b); B.addLin(ch, Wc * B.k, 'rail'); }

  // ---- picket stations: RailFlow's even spacing (equal clear in every space, ends included) ----
  const g = B.gap;
  const n = Math.max(0, Math.ceil((Wc - g) / (pw + g) - 1e-9));
  const act = (Wc - n * pw) / (n + 1);
  const p = Array.from({ length: n }, (_, q) => c0 + act * (q + 1) + pw * q + pw / 2);
  const pitch = act + pw;
  const full = (x, sec = pic) => picket(x, zLo, T(x), sec);
  const dtwist = (x) => { picket(x, zLo, zAt(14)); twist(x, zAt(14), zAt(19), 1.5); picket(x, zAt(19), zAt(23)); twist(x, zAt(23), zAt(28), 1.5); picket(x, zAt(28), T(x)); };
  // Arches span between pickets; the end pickets carry on to the top rail so the space at each
  // post stays closed above the picket tops.
  const endsToTop = (z) => { if (p.length) for (const x of new Set([p[0], p[p.length - 1]])) picket(x, z, T(x)); };
  function arches(zs, Rf) {
    for (let i = 0; i < p.length - 1; i++) {
      const x0 = p[i], x1 = p[i + 1], hw = (x1 - x0) / 2, R = Rf * hw, ZT = T((x0 + x1) / 2);
      let arcH = Math.sqrt(R * R - (R - hw) ** 2);
      const zc = Math.max(zs, ZT - arcH); arcH = ZT - zc;
      const thEnd = Math.asin(Math.min(1, Math.max(0, arcH / R)));
      for (const [xa, side] of [[x0, 1], [x1, -1]]) {
        const pts = [[xa, zs]];
        for (let k = 0; k <= 18; k++) { const th = k / 18 * thEnd; pts.push([xa + side * (R - R * Math.cos(th)), zc + R * Math.sin(th)]); }
        piece(rd, pts, null);
      }
      B.orn('arch', 1);
    }
  }

  switch (key) {
    case 'frontFence': {
      for (const x of p) full(x);
      const zr = zLo + 0.74 * Hc;
      for (let i = 0; i < p.length - 1; i++) {
        const x0 = p[i] + pw / 2, x1 = p[i + 1] - pw / 2, cx = (p[i] + p[i + 1]) / 2;
        if (i % 2 === 0) {
          piece(flat, circle(cx, zr, (x1 - x0) / 2 - 0.2), 'ring', true);
          piece(flat, [[x0, zLo + 2.625], [x1, zLo + 2.625]], 'rung');
        } else piece(flat, [[x0, T(cx) - 3.125], [x1, T(cx) - 3.125]], 'rung');
      }
      break;
    }
    case 'roundArch': {
      const KU = T0 - 6.5, KL = zLo + 6.0;
      for (const x of p) { picket(x, zLo, KU + 1.0); knuckle(x, KU, 1.4, 2.2); knuckle(x, KL, 1.2, 1.8); }
      arches(KU + 1.1, 1.35); endsToTop(KU + 1.0);
      break;
    }
    case 'lancetArch': {
      const KU = zLo + 23.5 * sc, KL = zLo + 3.0;
      for (const x of p) { picket(x, zLo, KU + 1.0); knuckle(x, KU, 1.6, 2.6); knuckle(x, KL, 1.3, 2.0); }
      arches(KU + 1.3, 4.0); endsToTop(KU + 1.0);
      break;
    }
    case 'bellyBaluster':
    case 'bellyArch': {
      const arch = key === 'bellyArch', KU = T0 - 6.5, f = arch ? 0.85 : 1;
      for (const x of p) {
        const zt = arch ? KU + 1.0 : T(x);
        const pts = Array.from({ length: 41 }, (_, j) => [x, zLo + j / 40 * (zt - zLo), bellyOffset(j / 40) * f]);
        const L = path('picket', pts, pic.a, pic.b, { round: isRound(pic) });
        B.addLin(pic, L, 'picket'); B.orn('belly', 1);
        if (arch) knuckle(x, KU, 1.4, 2.2);
      }
      if (arch) { arches(KU + 1.1, 1.35); endsToTop(KU + 1.0); }
      break;
    }
    case 'ringBand': {
      const band = 6.75;
      rail(T0 - band - 0.25); rail(zAt(15.25));
      for (const x of p) { full(x); basket(x, zAt(9.0)); }
      const zr = T0 - band / 2 - 0.25, R = Math.min(band, pitch - 0.9) / 2 - 0.1;
      const edges = [c0, ...p, c1], mid = (c0 + c1) / 2;
      for (let i = 0; i < edges.length - 1; i++) {
        const x0 = edges[i], x1 = edges[i + 1];
        if (x1 - x0 < 2 * R + 0.4) continue;
        const cx = (x0 + x1) / 2, u = (cx - mid) / (Wc / 2);
        piece(flat, circle(cx, zr, R), 'ring', true);
        const zt = Math.min(zAt(24 + 6 * (1 - u * u)), T0 - band - 1.5);
        picket(cx, zLo, zt - 2.6, sq12); spear(cx, zt);
      }
      break;
    }
    case 'quatrefoilBand': {
      const zq0 = T0 - 7.2, zq1 = T0 - 1.4, zc = (zq0 + zq1) / 2, hx = 2.2, hz = (zq1 - zq0) / 2;
      for (const x of p) {
        picket(x, zLo, zq0); picket(x, zq1, T(x));
        collar(x, zq0 - 1.4, zq0, 1.4); collar(x, zq1, zq1 + 1.3, 1.4);
        cpath(Array.from({ length: 73 }, (_, k) => { const th = TAU * k / 72, r = 0.62 + 0.38 * Math.abs(Math.cos(2 * th)) ** 0.6; return [x + hx * r * Math.cos(th), zc + hz * r * Math.sin(th)]; }));
        cast('ornQuatrefoil');
      }
      break;
    }
    case 'doubleBand': {
      // top rail and cap are rolled by the frame (look.roll); the top sub-rail follows them
      if (ch) {
        const pts = Array.from({ length: 41 }, (_, j) => { const s = c0 + Wc * j / 40; return [s, T(s) - 4.25]; });
        const L = path('subrail', pts, ch.a, ch.b);
        B.addLin(ch, L, 'rail'); B.orn('rolled', 1);
      }
      rail(zLo + 4.25);
      for (const x of p) full(x);
      for (let i = 0; i < p.length - 1; i++) {
        const x = (p[i] + p[i + 1]) / 2;
        picket(x, T(x) - 4.0, T(x)); picket(x, zLo, zLo + 4.0);
        B.orn('shortPicket', 2);
      }
      break;
    }
    case 'racetrackLoop': {
      const zsub = T0 - 3.0;
      rail(zsub - 0.25);
      p.forEach((x, i) => {
        if (i % 2 === 0) { full(x); return; }
        const z0 = zLo + 4.5, z1 = zsub - 4.0, r = 1.375;
        picket(x, zLo, z0); picket(x, z1, T(x));
        const pts = [];
        for (let k = 0; k <= 12; k++) { const th = Math.PI + k / 12 * Math.PI; pts.push([x + r * Math.cos(th), z0 + r + r * Math.sin(th)]); }
        for (let k = 0; k <= 12; k++) { const th = k / 12 * Math.PI; pts.push([x + r * Math.cos(th), z1 - r + r * Math.sin(th)]); }
        piece(flat, pts, 'loop', true);
      });
      break;
    }
    case 'lozenge': {
      const z0 = zLo + 6.0, z1 = T0 - 4.0, w = 1.5, tp = 3.5;
      p.forEach((x, i) => {
        if (i % 2 === 0) { full(x); return; }
        picket(x, zLo, z0); picket(x, z1, T(x));
        for (const sg of [-1, 1]) piece(flat, [[x, z0], [x + sg * w, z0 + tp], [x + sg * w, z1 - tp], [x, z1]], null);
        B.orn('lozenge', 1);
      });
      break;
    }
    case 'fleurInsert': {
      if (p.length < 3) { p.forEach((x) => full(x)); break; }
      const mid = Math.floor(p.length / 2), h = Math.min(28, Hc - 1.5);
      p.forEach((x, i) => { if (Math.abs(i - mid) > 1) full(x); });
      fleur(p[mid], zLo + 0.5, h, 10);
      picket(p[mid], zLo + 0.5 + h, T(p[mid]));
      // the two pickets beside the insert resume above it, so no opening over the insert tops 4"
      for (const j of [mid - 1, mid + 1]) picket(p[j], zLo + 0.5 + 0.8 * h, T(p[j]));
      cast('ornPanel');
      break;
    }
    case 'knucklePicket':
      p.forEach((x, i) => { full(x); knuckle(x, zAt(i % 2 === 0 ? 24.0 : 17.0), 1.2, 2.2); });
      break;
    case 'forgedSpindle':
      p.forEach((x, i) => {
        if (i % 2 === 0) { full(x); return; }
        lathe(x, [[zLo, 0.3], [zAt(14.0), 0.3], [zAt(14.6), 0.55], [zAt(15.2), 0.3], [zAt(17.5), 0.42], [zAt(20.5), 0.85], [zAt(22.5), 0.95], [zAt(24.5), 0.85], [zAt(27.0), 0.42], [zAt(29.0), 0.3], [zAt(29.6), 0.55], [zAt(30.2), 0.3], [T(x), 0.3]]);
        cast('ornBaluster');
      });
      break;
    case 'twistedPicket':
      p.forEach((x, i) => {
        if (i % 2 === 0) { full(x); return; }
        picket(x, zLo, zAt(12)); twist(x, zAt(12), zAt(32), 3); picket(x, zAt(32), T(x));
      });
      break;
    case 'scrollFrieze': {
      const zb = T0 - 4.0, R = 1.45, zc = zb + 0.35 + R, L = pitch;
      rail(zb - 0.25);
      for (let x0 = c0 + 0.3; x0 + 0.62 * L + R < c1 - 0.2; x0 += L) {
        const xc = x0 + 0.62 * L, pts = [[x0, zb + 0.35]];
        for (let k = 1; k <= 8; k++) { const t = k / 8; pts.push([x0 + (xc - x0) * t, zb + 0.35 + 2 * R * Math.sin(t * Math.PI / 2)]); }
        pts.push(...spiralCW(xc, zc, R, Math.PI / 2, 1.7 * Math.PI, 0.62, 26).slice(1));
        piece(flat, pts, 'scroll');
      }
      for (const x of p) { picket(x, zLo, zb - 0.5); knuckle(x, zb - 9.0, 1.15, 2.4); knuckle(x, zLo + 7.5, 1.15, 2.4); }
      break;
    }
    case 'scrollPanel': {
      const mid = (c0 + c1) / 2, off = 5.75, ph = Math.min(11.5, (Hc - 5) / 2), pwd = 8.0;
      const z1 = zLo + 2.0, z2 = z1 + ph + 3.0, oc = pitch;
      picket(mid, zLo, z1 + 0.12 * ph); picket(mid, z1 + 0.86 * ph, z2 + 0.12 * ph); picket(mid, z2 + 0.86 * ph, T(mid));
      for (const [sg, end] of [[1, c1], [-1, c0]]) {
        const span = Math.abs(end - mid) - off; if (span <= 0.5) continue;
        const nn = Math.max(1, Math.ceil(span / oc - 0.5)), st = span / (nn + 0.5);
        for (let k = 0; k <= nn; k++) { const x = mid + sg * (off + k * st); if (Math.abs(end - x) > pw) full(x); }
      }
      for (const z0 of [z1, z2]) { castPanel(mid, z0, ph, pwd); cast('ornPanel'); }
      // short pickets halfway out, from the top panel to the rail, so the space over the panels stays under 4"
      for (const sg of [-1, 1]) picket(mid + sg * off / 2, z2 + 0.97 * ph, T(mid + sg * off / 2));
      break;
    }
    case 'scrollBaluster':
      p.forEach((x, i) => {
        if (i % 3 !== 1) { full(x); return; }
        const h = Math.min(26, Hc - 2), z0 = zLo + (Hc - h) / 2;
        picket(x, zLo, z0, rd); picket(x, z0 + h, T(x), rd);
        sBaluster(x, z0, h, 6.0); cast('ornBaluster');
      });
      break;
    case 'basketTwist': {
      const zm = (zLo + T0) / 2;
      p.forEach((x, i) => {
        if (i % 2 === 1) { dtwist(x); return; }
        picket(x, zLo, zLo + 4); twist(x, zLo + 4, zm - 3.4, 4);
        collar(x, zm - 3.4, zm - 2.6, 0.9); basket(x, zm, 5.2, 0.85); collar(x, zm + 2.6, zm + 3.4, 0.9);
        twist(x, zm + 3.4, T0 - 4, 4); picket(x, T0 - 4, T(x));
      });
      break;
    }
    case 'panelBaluster': {
      const mid = Math.floor(p.length / 2), h = Math.min(14, Hc - 8), z0 = zLo + (Hc - h) / 2;
      p.forEach((x, i) => {
        if (i === mid) {
          picket(x, zLo, zLo + 3); twist(x, zLo + 3, z0 + 0.1 * h, 3); picket(x, z0 + 0.1 * h, z0 + 0.9 * h);
          twist(x, z0 + 0.9 * h, T0 - 3, 3); picket(x, T0 - 3, T(x));
          panelBalusterShape(x, z0, h); cast('ornBaluster');
        } else if (Math.abs(i - mid) === 1) { picket(x, zLo, z0 + 0.36 * h); picket(x, z0 + 0.64 * h, T(x)); }
        else dtwist(x);
      });
      break;
    }
    case 'quatrefoilFrieze': {
      const D = 2 * pitch - 0.15, R = 0.25 * D, o = D / 2 - R, zc = T0 - D / 2 - 0.1;
      rail(T0 - D - 0.45);
      const tp = (o + Math.sqrt(2 * R * R - o * o)) / 2, half = Math.atan2(tp, tp - o);
      p.forEach((x, i) => {
        full(x);
        if (i % 2 !== 1 || x + D / 2 > c1 + 0.2 || x - D / 2 < c0 - 0.2) return;
        const pts = [];
        for (const a of [0, 90, 180, 270]) {
          const A = a * DEG, cx = x + o * Math.cos(A), cz = zc + o * Math.sin(A);
          for (let t = 0; t <= 18; t++) { const th = A - half + 2 * half * t / 18; pts.push([cx + R * Math.cos(th), cz + R * Math.sin(th)]); }
        }
        piece(flat, pts, 'quatrefoil', true);
      });
      break;
    }
    default: // plainPicket and anything unknown: plain pickets
      p.forEach((x) => full(x));
  }

  // ---- cast shapes (outlines for the 3D view; priced as one part each) ----
  function mirror(cx, z0, paths) { for (const sg of [-1, 1]) for (const pts of paths) cpath(pts.map(([x, z]) => [cx + sg * x, z0 + z])); }
  function fleur(cx, z0, h, w) {
    block(cx - w / 2, cx + w / 2, z0, z0 + h);
    const zc1 = 0.37 * h, zc2 = 0.84 * h;
    cpath([[cx, z0], [cx, z0 + h]], 0.3);
    box('casting', cx, z0 + zc1 - 0.6, z0 + zc1 + 0.6, 1.6);
    box('casting', cx, z0 + zc2 - 0.55, z0 + zc2 + 0.55, 1.5);
    const stem = Array.from({ length: 25 }, (_, k) => [0.45 + 0.75 * Math.sin(Math.PI * k / 24) ** 1.2, zc1 + 0.5 + (zc2 - zc1 - 1.0) * k / 24]);
    mirror(cx, z0, [
      [[0.45, zc1 - 0.5], ...spiralCW(0.25 * w, 0.19 * h, 0.24 * w, 112 * DEG, 1.75 * Math.PI, 0.55, 36)],
      stem,
      [stem[6], [0.22 * w, 0.56 * h], ...spiralCW(0.36 * w, 0.52 * h, 0.13 * w, 140 * DEG, 1.6 * Math.PI, 0.5, 24)],
      [stem[13], [0.2 * w, 0.68 * h], ...spiralCW(0.3 * w, 0.655 * h, 0.09 * w, 140 * DEG, 1.6 * Math.PI, 0.5, 20)],
      [[0.4, zc2 + 0.6], [0.7, zc2 + 1.6], [1.1, zc2 + 2.5], ...spiralCW(1.6, zc2 + 2.4, 0.45, 170 * DEG, Math.PI, 0.3, 8)],
    ]);
  }
  function castPanel(cx, z0, h, w) {
    block(cx - w / 2, cx + w / 2, z0, z0 + h);
    const body = [[0.08 * w, 0.86 * h], [0.2 * w, 0.8 * h], [0.42 * w, 0.74 * h], [0.47 * w, 0.6 * h], [0.48 * w, 0.4 * h], [0.42 * w, 0.24 * h], [0.22 * w, 0.16 * h], [0.08 * w, 0.12 * h]];
    mirror(cx, z0, [
      body,
      [[0.08 * w, 0.86 * h], [0.12 * w, 0.95 * h], ...spiralCW(0.3 * w, 0.92 * h, 0.17 * w, 160 * DEG, 1.45 * Math.PI, 0.55, 20)],
      [[0.47 * w, 0.55 * h], ...spiralCCW(0.3 * w, 0.5 * h, 0.14 * w, 20 * DEG, 1.5 * Math.PI, 0.55, 18)],
      [[0.15 * w, 0.14 * h], ...spiralCCW(0.3 * w, 0.06 * h, 0.1 * w, 150 * DEG, 1.4 * Math.PI, 0.5, 14)],
    ]);
    cpath([[cx - 0.1 * w, z0 + 0.12 * h], [cx + 0.1 * w, z0 + 0.12 * h]]);
    cpath([[cx - 0.1 * w, z0 + 0.86 * h], [cx + 0.1 * w, z0 + 0.86 * h]]);
  }
  function sBaluster(cx, z0, h, w) {
    block(cx - w / 2, cx + w / 2, z0, z0 + h);
    const P = (pts) => cpath(pts.map(([x, z]) => [cx + x, z0 + z]));
    P(Array.from({ length: 61 }, (_, k) => [-0.5 * w * Math.sin(TAU * k / 60), h * k / 60]));
    const zc = 0.85 * h;
    const parts = [
      [[0, h], ...spiralCCW(-0.2 * w, zc, 0.29 * w, 75 * DEG, 1.75 * Math.PI, 0.62, 34).map(([x, z]) => [x, zc + (z - zc) * 1.7])],
      [[-0.27 * w, 0.72 * h], ...spiralCW(-0.12 * w, 0.64 * h, 0.15 * w, 150 * DEG, 1.5 * Math.PI, 0.55, 18)],
      [[0, 0.5 * h], ...spiralCW(-0.28 * w, 0.55 * h, 0.14 * w, -20 * DEG, 1.5 * Math.PI, 0.55, 18)],
    ];
    for (const pts of parts) { P(pts); P(pts.map(([x, z]) => [-x, h - z])); } // same part turned 180°
    for (const [bx, bz, r] of [[-0.27 * w, 0.72 * h, 0.42], [0.27 * w, 0.28 * h, 0.42], [0, h / 2, 0.5], [0, 0, 0.6], [0, h, 0.6]]) ball(cx + bx, z0 + bz, r);
  }
  function panelBalusterShape(cx, z0, h) {
    block(cx - 4.25, cx + 4.25, z0 + 0.12 * h, z0 + 0.88 * h);
    const f = 3.2;
    const frame = crPath([[0.35, 0.88 * h], [1.7, 0.865 * h], [2.8, 0.8 * h], [f, 0.67 * h], [f + 0.05, 0.5 * h], [f - 0.25, 0.35 * h], [2.2, 0.24 * h], [1.2, 0.19 * h], [0.4, 0.15 * h]]);
    mirror(cx, z0, [
      frame,
      [[0.35, 0.9 * h], [0.7, 0.95 * h], ...spiralCW(1.45, 0.955 * h, 0.8, 170 * DEG, 1.5 * Math.PI, 0.55, 18)],
      [[0.4, 0.12 * h], [0.8, 0.07 * h], ...spiralCCW(1.45, 0.07 * h, 0.75, 190 * DEG, 1.5 * Math.PI, 0.55, 18)],
      [[f + 0.05, 0.53 * h], ...spiralCCW(f + 0.85, 0.53 * h + 0.45, 0.8, 200 * DEG, 1.45 * Math.PI, 0.55, 18)],
      [[f + 0.05, 0.47 * h], ...spiralCW(f + 0.85, 0.47 * h - 0.45, 0.8, 160 * DEG, 1.45 * Math.PI, 0.55, 18)],
    ]);
    for (const sg of [-1, 1]) box('casting', cx + sg * (f + 0.05), z0 + 0.46 * h, z0 + 0.54 * h, 0.8);
    for (const [zz, hw, hh] of [[0.885, 0.6, 0.5], [0.65, 0.45, 0.35], [0.35, 0.45, 0.35], [0.135, 0.6, 0.5]]) box('casting', cx, z0 + zz * h - hh, z0 + zz * h + hh, 2 * hw);
    lathe(cx, Array.from({ length: 13 }, (_, k) => [z0 + 0.5 * h - 0.13 * h + 0.26 * h * k / 12, 0.32 + (0.9 - 0.32) * Math.sin(Math.PI * k / 12) ** 0.8]));
  }

  let gap = act;
  if (!B.noAudit) {
    const ck = `${key}|${Wc.toFixed(2)}|${Hc.toFixed(2)}|${(T((c0 + c1) / 2) - T0).toFixed(2)}|${pw}|${g.toFixed(4)}`;
    if (!AUDIT.has(ck)) { if (AUDIT.size > 400) AUDIT.clear(); AUDIT.set(ck, largestOpening(prim, c0, c1, zLo, Math.min(T0, T((c0 + c1) / 2)), B.sphere || 4, solids)); }
    gap = AUDIT.get(ck);
  }
  return { gap, pickets: p.length, castInserts: solids.length };
}

/**
 * Largest opening in a bay, screening style: at every 1/2" of height take the widest clear
 * span between members (bars, curves, castings, rails), then keep only openings that stay
 * that wide for a full sphere diameter of height. Curves are taken where they cross each height.
 */
export function largestOpening(prim, c0, c1, zLo, zTop, D = 4, solids = []) {
  const step = 0.5, gs = [];
  for (let z = zLo + 0.25; z < zTop - 0.2; z += step) {
    const iv = [];
    for (const [s0, z0, s1, z1, hw] of prim) {
      const lo = Math.min(z0, z1), hi = Math.max(z0, z1), tol = Math.max(hw, step / 2); // thin bars can't slip between samples
      if (hi - lo < 1e-6) { if (Math.abs(z - z0) <= tol) iv.push([Math.min(s0, s1) - hw, Math.max(s0, s1) + hw]); continue; }
      if (z < lo - tol || z > hi + tol) continue;
      const zz = Math.min(hi, Math.max(lo, z)), s = s0 + (zz - z0) / (z1 - z0) * (s1 - s0);
      const ds = Math.abs(s1 - s0), hwS = Math.min(hw * Math.hypot(ds, hi - lo) / (hi - lo), ds / 2 + hw);
      iv.push([s - hwS, s + hwS]);
    }
    for (const [s0, s1, z0, z1] of solids) if (z >= z0 && z <= z1) iv.push([s0, s1]);
    iv.sort((a, b) => a[0] - b[0]);
    let cur = c0, g = 0;
    for (const [a, b] of iv) { if (b <= cur) continue; if (a > cur) g = Math.max(g, Math.min(a, c1) - cur); cur = Math.max(cur, b); if (cur >= c1) break; }
    if (cur < c1) g = Math.max(g, c1 - cur);
    gs.push(g);
  }
  if (!gs.length) return 0;
  const w = Math.max(1, Math.round(D / step));
  if (gs.length <= w) return Math.min(...gs);
  let best = 0;
  for (let i = 0; i + w <= gs.length; i++) { let m = Infinity; for (let j = i; j < i + w; j++) m = Math.min(m, gs[j]); best = Math.max(best, m); }
  return best;
}
