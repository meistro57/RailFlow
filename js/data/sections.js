// filename: web/js/data/sections.js
// Steel section library for residential railings.
// Weights and section moduli are COMPUTED from geometry (AISC-style nominal-wall
// method, corner radius 2t outside / t inside), so they stay honest when you add sizes.
//
// Orientation convention for every section:
//   a = face dimension you see in elevation
//       (in-plane width for vertical members, vertical height for horizontal members)
//   b = depth perpendicular to the railing plane (out-of-plane)
// Bending checks use b as the depth because guard loads push out-of-plane.

export const STEEL_LB_PER_IN3 = 0.2836;

export const MATERIALS = {
  steel:     { key: 'steel',     name: 'Carbon steel (A500 / A53 / A36)', density: 1.0,   fy: { tube: 46, pipe: 35, bar: 36 } },
  stainless: { key: 'stainless', name: 'Stainless 304',                   density: 1.02,  fy: { tube: 30, pipe: 30, bar: 30 } },
  aluminum:  { key: 'aluminum',  name: 'Aluminum 6063-T52',               density: 0.344, fy: { tube: 16, pipe: 16, bar: 16 } },
};

const F = (n) => n; // readability helper for fractions in the table below

// shape: rect | round | sqbar | rdbar | flat | chan | angle | cable
// family: tube (structural HSS) | mtube (mechanical / ornamental tube, gauge wall)
//         | pipe (NPS — nominal size, actual OD in the name) | rtube (round tube, actual OD)
//         | bar | angle | chan | cable
// Optional per-section overrides (user or CSV supplied, carbon-steel basis):
//   wtPerFt — verified lb/ft from a mill / supplier table (scaled by density for other materials)
//   Sx      — verified elastic section modulus for out-of-plane bending, in^3
//   mat     — 'steel' | 'stainless' | 'aluminum' when the size only exists in that material
//             (imported supplier data); wtPerFt is then that material's weight
//   rate    — pricing key override ('tube' | 'anglebar' | 'dom'); default from family
function rect(key, name, a, b, t, uses, family = 'tube') { return { key, name, shape: 'rect', a, b, t, uses, family }; }
function round(key, name, od, t, uses, family = 'pipe') { return { key, name, shape: 'round', a: od, b: od, t, uses, family }; }
function sqbar(key, name, s, uses) { return { key, name, shape: 'sqbar', a: s, b: s, t: 0, uses, family: 'bar' }; }
function rdbar(key, name, d, uses) { return { key, name, shape: 'rdbar', a: d, b: d, t: 0, uses, family: 'bar' }; }
function flat(key, name, a, b, uses) { return { key, name, shape: 'flat', a, b, t: 0, uses, family: 'bar' }; }
function chan(key, name, a, b, t, uses) { return { key, name, shape: 'chan', a, b, t, uses, family: 'chan' }; }
function angle(key, name, a, b, t, uses) { return { key, name, shape: 'angle', a, b, t, uses, family: 'angle' }; }
function cable(key, name, d) { return { key, name, shape: 'cable', a: d, b: d, t: 0, uses: ['cable'], family: 'cable', purchased: true }; }

// stock: standard mill length in feet
const RAW = [
  // ---- Square HSS (A500) ----
  rect('HSS1.5x1.5x1/8',  'HSS 1-1/2 x 1-1/2 x 1/8',  1.5, 1.5, F(0.125), ['post', 'rail', 'frame']),
  rect('HSS1.5x1.5x3/16', 'HSS 1-1/2 x 1-1/2 x 3/16', 1.5, 1.5, F(0.1875), ['post', 'rail']),
  rect('HSS2x2x1/8',      'HSS 2 x 2 x 1/8',          2,   2,   F(0.125), ['post', 'rail']),
  rect('HSS2x2x3/16',     'HSS 2 x 2 x 3/16',         2,   2,   F(0.1875), ['post', 'rail']),
  rect('HSS2x2x1/4',      'HSS 2 x 2 x 1/4',          2,   2,   F(0.25), ['post']),
  rect('HSS2.5x2.5x3/16', 'HSS 2-1/2 x 2-1/2 x 3/16', 2.5, 2.5, F(0.1875), ['post']),
  rect('HSS2.5x2.5x1/4',  'HSS 2-1/2 x 2-1/2 x 1/4',  2.5, 2.5, F(0.25), ['post']),
  rect('HSS3x3x3/16',     'HSS 3 x 3 x 3/16',         3,   3,   F(0.1875), ['post']),
  rect('HSS3x3x1/4',      'HSS 3 x 3 x 1/4',          3,   3,   F(0.25), ['post']),
  rect('HSS2.5x2.5x1/8',  'HSS 2-1/2 x 2-1/2 x 1/8',  2.5, 2.5, F(0.125), ['post', 'rail', 'frame']),
  rect('HSS3x3x1/8',      'HSS 3 x 3 x 1/8',          3,   3,   F(0.125), ['post']),
  rect('HSS4x4x1/8',      'HSS 4 x 4 x 1/8',          4,   4,   F(0.125), ['post']),
  rect('HSS4x4x3/16',     'HSS 4 x 4 x 3/16',         4,   4,   F(0.1875), ['post']),
  rect('HSS4x4x1/4',      'HSS 4 x 4 x 1/4',          4,   4,   F(0.25), ['post']),
  // ---- Rectangular HSS on edge (posts: a = in-plane face, b = out-of-plane depth) ----
  rect('HSS3x2x3/16',     'HSS 3 x 2 x 3/16',         2,   3,   F(0.1875), ['post']),
  rect('HSS3x2x1/4',      'HSS 3 x 2 x 1/4',          2,   3,   F(0.25), ['post']),
  rect('HSS4x2x3/16',     'HSS 4 x 2 x 3/16',         2,   4,   F(0.1875), ['post']),
  rect('HSS4x2x1/4',      'HSS 4 x 2 x 1/4',          2,   4,   F(0.25), ['post']),
  rect('HSS4x3x1/4',      'HSS 4 x 3 x 1/4',          3,   4,   F(0.25), ['post']),
  // ---- Rectangular HSS laid flat (rails) ----
  rect('HSS2x1x1/8F',     'HSS 2 x 1 x 1/8 (flat)',       1,   2, F(0.125), ['rail', 'frame']),
  rect('HSS2x1x3/16F',    'HSS 2 x 1 x 3/16 (flat)',      1,   2, F(0.1875), ['rail']),
  rect('HSS3x1x1/8F',     'HSS 3 x 1 x 1/8 (flat)',       1,   3, F(0.125), ['rail']),
  rect('HSS3x1.5x3/16F',  'HSS 3 x 1-1/2 x 3/16 (flat)',  1.5, 3, F(0.1875), ['rail']),
  rect('HSS3x2x3/16F',    'HSS 3 x 2 x 3/16 (flat)',      2,   3, F(0.1875), ['rail']),
  rect('HSS2x1.5x1/8F',   'HSS 2 x 1-1/2 x 1/8 (flat)',   1.5, 2, F(0.125), ['rail', 'frame']),
  rect('HSS3x1.5x1/8F',   'HSS 3 x 1-1/2 x 1/8 (flat)',   1.5, 3, F(0.125), ['rail']),
  rect('HSS3x2x1/8F',     'HSS 3 x 2 x 1/8 (flat)',       2,   3, F(0.125), ['rail']),
  rect('HSS4x2x1/8F',     'HSS 4 x 2 x 1/8 (flat)',       2,   4, F(0.125), ['rail']),
  rect('HSS4x2x3/16F',    'HSS 4 x 2 x 3/16 (flat)',      2,   4, F(0.1875), ['rail']),
  // ---- Mechanical / ornamental tube (gauge) ----
  rect('MT0.75x0.75x16',  '3/4 x 3/4 x 16ga tube',     0.75, 0.75, 0.065, ['picket', 'hbar'], 'mtube'),
  rect('MT1x1x16',        '1 x 1 x 16ga tube',         1,    1,    0.065, ['picket', 'hbar', 'rail'], 'mtube'),
  rect('MT1x1x14',        '1 x 1 x 14ga tube',         1,    1,    0.083, ['rail', 'hbar', 'frame'], 'mtube'),
  rect('MT1.25x1.25x14',  '1-1/4 x 1-1/4 x 14ga tube', 1.25, 1.25, 0.083, ['rail', 'frame'], 'mtube'),
  rect('MT1.5x1.5x11',    '1-1/2 x 1-1/2 x 11ga tube', 1.5,  1.5,  0.120, ['post', 'rail', 'frame'], 'mtube'),
  rect('MT2x2x11',        '2 x 2 x 11ga tube',         2,    2,    0.120, ['post', 'rail'], 'mtube'),
  rect('MT2x1x14F',       '2 x 1 x 14ga tube (flat)',  1,    2,    0.083, ['rail'], 'mtube'),
  // gauge walls: 16ga = .065, 14ga = .083, 11ga = .120 (decimal shown in the CSV / Libraries table)
  rect('MT1x1x11',        '1 x 1 x 11ga tube',         1,    1,    0.120, ['post', 'rail', 'hbar', 'frame'], 'mtube'),
  rect('MT1.25x1.25x16',  '1-1/4 x 1-1/4 x 16ga tube', 1.25, 1.25, 0.065, ['picket', 'rail', 'frame'], 'mtube'),
  rect('MT1.25x1.25x11',  '1-1/4 x 1-1/4 x 11ga tube', 1.25, 1.25, 0.120, ['post', 'rail', 'frame'], 'mtube'),
  rect('MT1.5x1.5x16',    '1-1/2 x 1-1/2 x 16ga tube', 1.5,  1.5,  0.065, ['rail', 'frame'], 'mtube'),
  rect('MT1.5x1.5x14',    '1-1/2 x 1-1/2 x 14ga tube', 1.5,  1.5,  0.083, ['post', 'rail', 'frame'], 'mtube'),
  rect('MT2x2x14',        '2 x 2 x 14ga tube',         2,    2,    0.083, ['post', 'rail', 'frame'], 'mtube'),
  rect('MT2x1x16F',       '2 x 1 x 16ga tube (flat)',  1,    2,    0.065, ['rail', 'frame'], 'mtube'),
  rect('MT2x1x11F',       '2 x 1 x 11ga tube (flat)',  1,    2,    0.120, ['rail', 'frame'], 'mtube'),
  // ---- Round: pipe & tube ----
  round('P1.25STD',  'Pipe 1-1/4" Std (1.660 OD)', 1.660, 0.140, ['handrail', 'rail', 'post']),
  round('P1.5STD',   'Pipe 1-1/2" Std (1.900 OD)', 1.900, 0.145, ['handrail', 'rail', 'post']),
  round('P2STD',     'Pipe 2" Std (2.375 OD)',     2.375, 0.154, ['post', 'rail']),
  round('P1STD',     'Pipe 1" Std (1.315 OD)',     1.315, 0.133, ['rail', 'hbar']),
  round('P1.25XS',   'Pipe 1-1/4" XS (1.660 OD)',  1.660, 0.191, ['handrail', 'rail', 'post']),
  round('P1.5XS',    'Pipe 1-1/2" XS (1.900 OD)',  1.900, 0.200, ['handrail', 'rail', 'post']),
  round('P2XS',      'Pipe 2" XS (2.375 OD)',      2.375, 0.218, ['post']),
  round('P2.5STD',   'Pipe 2-1/2" Std (2.875 OD)', 2.875, 0.203, ['post']),
  round('T1.5x065',  'Tube 1-1/2" OD x .065',      1.5,   0.065, ['handrail', 'rail'], 'rtube'),
  round('T2x065',    'Tube 2" OD x .065',          2.0,   0.065, ['handrail', 'rail', 'post'], 'rtube'),
  round('T1.25x065', 'Tube 1-1/4" OD x .065',      1.25,  0.065, ['handrail', 'hbar'], 'rtube'),
  round('T1.5x120',  'Tube 1-1/2" OD x .120',      1.5,   0.120, ['handrail', 'rail', 'post'], 'rtube'),
  round('T1.66x065', 'Tube 1.66" OD x .065',       1.66,  0.065, ['handrail', 'rail'], 'rtube'),
  round('T1.9x065',  'Tube 1.90" OD x .065',       1.9,   0.065, ['handrail', 'rail'], 'rtube'),
  // ---- Solid bar ----
  sqbar('SQ1/2', '1/2" square bar', 0.5,   ['picket', 'hbar']),
  sqbar('SQ5/8', '5/8" square bar', 0.625, ['picket', 'hbar']),
  sqbar('SQ3/4', '3/4" square bar', 0.75,  ['picket', 'hbar']),
  rdbar('RD1/2', '1/2" round bar',  0.5,   ['picket', 'hbar', 'orn']),
  rdbar('RD5/8', '5/8" round bar',  0.625, ['picket', 'hbar']),
  rdbar('RD3/4', '3/4" round bar',  0.75,  ['picket', 'hbar']),
  sqbar('SQ1',   '1" square bar',   1,     ['picket', 'hbar', 'post']),
  rdbar('RD1',   '1" round bar',    1,     ['picket', 'hbar', 'post']),
  flat('FB1/4x1',    'Flat bar 1/4 x 1',      1,   0.25,  ['picket', 'hbar']),
  flat('FB3/16x1.5', 'Flat bar 3/16 x 1-1/2', 1.5, 0.1875, ['picket', 'hbar', 'frame']),
  flat('FB3/8x2',    'Flat bar 3/8 x 2',      2,   0.375, ['post', 'hbar']),
  flat('FB1/4x2.5',  'Flat bar 1/4 x 2-1/2',  2.5, 0.25,  ['hbar', 'frame']),
  flat('FB1/4x1.5',  'Flat bar 1/4 x 1-1/2',  1.5, 0.25,  ['picket', 'hbar', 'frame']),
  flat('FB3/8x1.5',  'Flat bar 3/8 x 1-1/2',  1.5, 0.375, ['picket', 'hbar', 'post']),
  flat('FB1/2x1.5',  'Flat bar 1/2 x 1-1/2',  1.5, 0.5,   ['picket', 'post']),
  flat('FB1/2x2',    'Flat bar 1/2 x 2',      2,   0.5,   ['post']),
  flat('FB1/4x2',    'Flat bar 1/4 x 2',      2,   0.25,  ['hbar', 'frame']),
  flat('FB1/4x3CAP', 'Flat bar 1/4 x 3 (cap, flat)', 0.25, 3, ['rail']),
  flat('FB3/8x3CAP', 'Flat bar 3/8 x 3 (cap, flat)', 0.375, 3, ['rail']),
  chan('CH1.5x.5x1/8', 'Picket channel 1-1/2 x 1/2 x 1/8', 0.5, 1.5, 0.125, ['rail']),
  // ---- Ornamental stock: rolled / bent pieces (rings, rungs, loops, scrolls) and cap rail ----
  flat('FB1/4x1/2',  'Flat bar 1/4 x 1/2',     0.5, 0.25,  ['hbar', 'orn']),
  flat('FB1/2x1',    'Flat bar 1/2 x 1',       1,   0.5,   ['picket', 'orn']),
  // Formed steel cap rail that sits on a picket-channel top rail. Weight is an estimate from a
  // 1/8" formed profile — enter the supplier's lb/ft (or $/ft) in Libraries › Sections.
  chan('CAP2.25', 'Cap rail 2-1/4" wide (formed)', 1.0, 2.25, 0.125, ['cap']),
  // ---- Angle (a = vertical / in-plane leg, b = out-of-plane leg). Bends about a
  // non-principal axis, so the bending screen reports angles as not evaluated. ----
  angle('L1x1x1/8',      'Angle 1 x 1 x 1/8',             1,   1,   0.125,  ['rail', 'frame']),
  angle('L1.5x1.5x1/8',  'Angle 1-1/2 x 1-1/2 x 1/8',     1.5, 1.5, 0.125,  ['rail', 'frame']),
  angle('L1.5x1.5x3/16', 'Angle 1-1/2 x 1-1/2 x 3/16',    1.5, 1.5, 0.1875, ['rail', 'frame']),
  angle('L2x2x3/16',     'Angle 2 x 2 x 3/16',            2,   2,   0.1875, ['rail', 'frame']),
  angle('L2x2x1/4',      'Angle 2 x 2 x 1/4',             2,   2,   0.25,   ['rail', 'frame', 'post']),
  // ---- Cable (priced from the parts catalog per foot) ----
  cable('CBL1/8',  '1/8" 1x19 stainless cable', 0.125),
  cable('CBL3/16', '3/16" 1x19 stainless cable', 0.1875),
];

// ---------- geometry ----------
export function area(s) {
  switch (s.shape) {
    case 'rect': { const t = s.t; return 2 * t * (s.a + s.b - 2 * t) - (4 - Math.PI) * 3 * t * t; }
    case 'round': return Math.PI * (s.a - s.t) * s.t;
    case 'sqbar': return s.a * s.a;
    case 'rdbar': return Math.PI * s.a * s.a / 4;
    case 'flat': return s.a * s.b;
    case 'chan': return s.b * s.t + 2 * (s.a - s.t) * s.t;
    case 'angle': return s.t * (s.a + s.b - s.t);
    case 'cable': return Math.PI * s.a * s.a / 4 * 0.75;
    default: return 0;
  }
}
/** outside perimeter (in) -> paint / powder area */
export function perimeter(s) {
  if (s.shape === 'round' || s.shape === 'rdbar' || s.shape === 'cable') return Math.PI * s.a;
  return 2 * (s.a + s.b);
}
/** elastic section modulus about the axis resisting OUT-OF-PLANE load (depth = b), in^3 */
export function sectionModulus(s) {
  if (s.Sx != null && s.Sx !== '' && +s.Sx > 0) return +s.Sx; // verified value wins
  return computedModulus(s);
}
/** true when the bending screen can trust this section's modulus */
export function screenable(s) {
  if (s.Sx != null && s.Sx !== '' && +s.Sx > 0) return true;
  return ['rect', 'round', 'sqbar', 'rdbar', 'flat', 'chan'].includes(s.shape);
}
export function computedModulus(s) {
  const a = s.a, b = s.b, t = s.t;
  switch (s.shape) {
    case 'rect': return (a * b ** 3 - (a - 2 * t) * (b - 2 * t) ** 3) / (6 * b);
    case 'round': { const d = s.a - 2 * s.t; return Math.PI * (s.a ** 4 - d ** 4) / (32 * s.a); }
    case 'sqbar': case 'flat': return a * b * b / 6;
    case 'rdbar': return Math.PI * s.a ** 3 / 32;
    case 'chan': { // web horizontal (width b, thick t), two flanges hanging down (height a)
      const I = t * b ** 3 / 12 + 2 * ((a - t) * t ** 3 / 12 + (a - t) * t * (b / 2 - t / 2) ** 2);
      return I / (b / 2);
    }
    case 'angle': return 0; // unsymmetric — not screened unless a verified Sx is supplied
    default: return 0;
  }
}
/** lb per foot in carbon steel */
export function steelWeightPerFt(s) { return area(s) * 12 * STEEL_LB_PER_IN3; }
/** lb per foot for a given material key */
export function weightPerFt(s, materialKey = 'steel') {
  if (s.shape === 'cable') return 0.04 * (s.a / 0.125) ** 2;
  const dens = (k) => MATERIALS[k]?.density ?? 1;
  const steel = isVerified(s, 'wtPerFt') ? +s.wtPerFt / dens(s.mat || 'steel') : steelWeightPerFt(s);
  return steel * dens(materialKey);
}
/** Can this section be used in a job of the given material? (untagged sections: any) */
export function fitsMaterial(s, materialKey) { return !s?.mat || s.mat === materialKey; }
/** Pricing key for per-family $/lb: tube & pipe vs hot-rolled angle & bar (supplier sheets price them apart). */
export function rateKey(s) {
  if (s?.rate) return s.rate;
  return ['bar', 'angle', 'chan'].includes(s?.family) ? 'anglebar' : 'tube';
}
/** is a verified (supplier / mill table) value present for this property? */
export function isVerified(s, prop = 'wtPerFt') { return s[prop] != null && s[prop] !== '' && +s[prop] > 0; }
/** sections whose face and depth can be swapped (rotated 90° about the member axis) */
export function isOrientable(s) { return !!s && ['rect', 'flat', 'chan', 'angle'].includes(s.shape) && Math.abs(s.a - s.b) > 1e-6; }
/** the section as placed: rotated swaps a (face) and b (out-of-plane depth). Keeps the key. */
export function oriented(s, orient) {
  if (!s || orient !== 'rot' || !isOrientable(s)) return s;
  return { ...s, a: s.b, b: s.a, rotated: true, Sx: null };
}
export function yieldKsi(s, materialKey = 'steel') {
  const m = MATERIALS[materialKey] || MATERIALS.steel;
  const fam = s.family === 'pipe' ? 'pipe' : (['bar', 'angle', 'chan'].includes(s.family) ? 'bar' : 'tube');
  return m.fy[fam];
}
export function isRound(s) { return s.shape === 'round' || s.shape === 'rdbar' || s.shape === 'cable'; }

/** Build the default section library (plain objects, JSON-safe, user-editable). */
export function defaultSections() {
  return RAW.map((s) => ({
    ...s,
    stockFt: s.family === 'cable' ? 0 : (['bar', 'angle', 'chan'].includes(s.family) ? 20 : 24),
    costPerFt: null, // null = price by weight x $/lb for the chosen material
  }));
}

export function sectionLabel(s, materialKey) {
  return `${s.name} · ${weightPerFt(s, materialKey).toFixed(2)} lb/ft`;
}

// Recommended member sets per infill style (keys into the section library).
export const STYLE_DEFAULTS = {
  picket:     { post: 'HSS2x2x1/8',   top: 'HSS2x1x1/8F',  bottom: 'MT1x1x14',    infill: 'SQ1/2',     spacing: 60, gap: 3.875 },
  horizontal: { post: 'HSS2x2x3/16',  top: 'HSS2x1x1/8F',  bottom: 'none',        infill: 'FB1/4x1.5', spacing: 60, gap: 3.875 },
  cable:      { post: 'HSS2x2x1/4',   top: 'HSS2x1x3/16F', bottom: 'none',        infill: 'CBL1/8',    spacing: 48, gap: 3.0 },
  glass:      { post: 'HSS2x2x3/16',  top: 'P1.5STD',      bottom: 'none',        infill: 'GLASS',     spacing: 54, gap: 0 },
  frameless:  { post: 'none',         top: 'none',         bottom: 'none',        infill: 'GLASS',     spacing: 48, gap: 0 },
  mesh:       { post: 'HSS2x2x1/8',   top: 'HSS2x1x1/8F',  bottom: 'MT1x1x14',    infill: 'MESH',      spacing: 60, gap: 0 },
  ornamental: { post: 'HSS2x2x1/8',   top: 'MT1.5x1.5x11', bottom: 'CH1.5x.5x1/8', infill: 'SQ1/2',    spacing: 60, gap: 3.875 },
};

export const BASE_PLATES = [
  { key: 'PL4x4x3/8', name: '4 x 4 x 3/8 plate, (4) holes', w: 4, l: 4, t: 0.375, anchors: 4 },
  { key: 'PL5x5x3/8', name: '5 x 5 x 3/8 plate, (4) holes', w: 5, l: 5, t: 0.375, anchors: 4 },
  { key: 'PL5x5x1/2', name: '5 x 5 x 1/2 plate, (4) holes', w: 5, l: 5, t: 0.5, anchors: 4 },
  { key: 'PL6x6x1/2', name: '6 x 6 x 1/2 plate, (4) holes', w: 6, l: 6, t: 0.5, anchors: 4 },
  { key: 'PL4x8x3/8', name: '4 x 8 x 3/8 fascia plate, (2) holes', w: 4, l: 8, t: 0.375, anchors: 2 },
  { key: 'PL4x10x1/2', name: '4 x 10 x 1/2 fascia plate, (2) holes', w: 4, l: 10, t: 0.5, anchors: 2 },
];
export function plateWeight(p) { return p.w * p.l * p.t * STEEL_LB_PER_IN3; }
