// filename: web/js/templates.js
// Layout templates: plain-language questions -> rail PATHS + site CONTEXT.
//
// Plan coordinates (inches): x = to the right (facing the house), y = from the
// house toward the street (house face is y = 0), z = elevation above grade.
// A path is a chain of legs; each leg is level, stair or ramp.

const hyp = (dx, dy) => Math.hypot(dx, dy);
const DEG = 180 / Math.PI;

export function mountInset(sys) {
  return { 'top-plate': 3, 'core-drilled': 3.5, embedded: 3.5, 'side-fascia': -1.75 }[sys.mounting] ?? 3;
}

const box = (x0, y0, x1, y1, z0, z1, mat, support = true) => ({ type: 'box', x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z0, z1, mat, support });
const rampSolid = (x0, y0, x1, y1, za, zb, axis = 'y') => ({ type: 'ramp', x0, y0, x1, y1, za, zb, axis, mat: 'concrete', support: true });

/** Build paths from a polyline. Disabled segments split the path; zero-length ones are skipped. */
function polyPaths(baseId, name, pts, segs, startTerm, endTerm, interior, extra = {}) {
  const out = []; let cur = null;
  const flush = () => { if (cur && cur.legs.length) out.push(cur); cur = null; };
  for (let i = 0; i < segs.length; i++) {
    const a = pts[i], b = pts[i + 1], s = segs[i];
    const len = hyp(b[0] - a[0], b[1] - a[1]);
    if (len < 1) continue;
    if (!s.on) { flush(); continue; }
    if (!cur) cur = { id: `${baseId}${out.length ? out.length + 1 : ''}`, name: `${name}${out.length ? ` (${out.length + 1})` : ''}`, start: [...a], startTerm: i === 0 ? startTerm : 'post', endTerm: 'post', guard: true, mount: 'post', legs: [], ...extra };
    const heading = Math.atan2(b[1] - a[1], b[0] - a[0]) * DEG;
    cur.legs.push({ kind: s.kind, len, heading, rise: b[2] - a[2], drop: s.drop ?? 0, risers: s.risers || 0, guard: s.guard ?? true, walk: walkSign(a, heading, s.inside || interior) });
    const lastOn = segs.slice(i + 1).every((q, k) => !q.on || hyp(pts[i + 2 + k][0] - pts[i + 1 + k][0], pts[i + 2 + k][1] - pts[i + 1 + k][1]) < 1);
    if (lastOn) cur.endTerm = endTerm;
  }
  flush();
  out.forEach((p) => { p.walk = p.legs[0]?.walk ?? 1; });
  return out;
}

/** +1 when the walking side is the left normal (-sin h, cos h) of a leg starting at a. */
export function walkSign(a, headingDeg, [ix, iy]) {
  const h = headingDeg / DEG;
  const d = -Math.sin(h) * (ix - a[0]) + Math.cos(h) * (iy - a[1]);
  return d >= 0 ? 1 : -1;
}

// ---------------------------------------------------------------------------
// Platform: stoop, deck, porch, balcony — a raised rectangle against the house
// with optional stairs on the front or either side.
// ---------------------------------------------------------------------------
function platform(p, sys) {
  const W = +p.width, D = +p.depth, h = +p.height;
  const e = mountInset(sys);
  const wood = p.surface === 'wood';
  const ctx = [], paths = [];
  const hasStairs = p.stairSide !== 'none' && h > 0.5;
  const r = hasStairs ? Math.max(1, Math.ceil(h / p.riserMax - 1e-9)) : 0;
  const R = r ? h / r : 0, n = Math.max(0, r - 1), T = +p.treadD, run = n * T;
  const y0 = p.endAtWall ? 0 : 4;
  const startTerm = p.endAtWall ? 'wall' : 'post';
  const stairType = p.stairRailType === 'handrail' ? { guard: false } : {};
  const railL = ['both', 'left'].includes(p.railStairs), railR = ['both', 'right'].includes(p.railStairs);
  const zb = run > 0 ? R + 3 * R / T : h; // stair rail end point, 3" back from bottom nosing
  const g = { L: !!p.guardLeft, F: !!p.guardFront, R: !!p.guardRight };
  const deckIn = [W / 2, D / 2];
  let stairIn = deckIn;
  const stairSeg = (on) => ({ kind: 'stair', on: on && run > 0, drop: h, risers: r, inside: stairIn, ...stairType });
  const lvl = (on) => ({ kind: 'level', on, drop: h, inside: deckIn });

  // platform body
  if (wood) {
    ctx.push(box(0, 0, W, D, h - 1.25, h, 'deck'));
    ctx.push(box(0, 0, W, D, Math.max(0, h - 10.5), h - 1.25, 'wood', false));
    const cols = Math.max(2, Math.ceil(W / 96) + 1);
    for (let i = 0; i < cols; i++) { const x = 6 + (W - 12) * i / (cols - 1); ctx.push(box(x - 2.75, D - 14, x + 2.75, D - 8.5, 0, Math.max(0, h - 10.5), 'wood', false)); }
  } else if (h > 48) { // elevated concrete: slab on columns, not a solid block
    ctx.push(box(0, 0, W, D, h - 8, h, 'concrete'));
    for (const x of W > 30 ? [8, W - 8] : [W / 2]) ctx.push(box(x - 6, D - 16, x + 6, D - 4, 0, h - 8, 'concrete', false));
  } else ctx.push(box(0, 0, W, D, 0, h, 'concrete'));

  let xmin = 0, xmax = W, ymax = D;
  const steps = (fn) => { for (let k = 1; k <= n; k++) fn(k); };
  const tread = (x0, y0_, x1, y1, z) => {
    if (wood) { ctx.push(box(x0, y0_, x1, y1, z - 1.25, z, 'deck')); ctx.push(box(x0, y0_, x1, y1, Math.max(0, z - R), z - 1.25, 'wood', false)); }
    else ctx.push(box(x0, y0_, x1, y1, 0, z, 'concrete'));
  };

  if (hasStairs && p.stairSide === 'front') {
    const sw = Math.min(+p.stairWidth, W);
    const x0 = p.stairPos === 'left' ? 0 : p.stairPos === 'right' ? W - sw : (W - sw) / 2;
    stairIn = [x0 + sw / 2, D + run / 2];
    steps((k) => tread(x0, D + (k - 1) * T, x0 + sw, D + k * T, h - k * R));
    ymax = D + run;
    paths.push(...polyPaths('L', 'Left run', [[e, y0, h], [e, D - e, h], [x0 + e, D - e, h], [x0 + e, D + run - 3, zb]],
      [lvl(g.L), lvl(g.F && x0 > 2 * Math.abs(e)), stairSeg(railL)], startTerm, 'post', deckIn));
    paths.push(...polyPaths('R', 'Right run', [[W - e, y0, h], [W - e, D - e, h], [x0 + sw - e, D - e, h], [x0 + sw - e, D + run - 3, zb]],
      [lvl(g.R), lvl(g.F && W - x0 - sw > 2 * Math.abs(e)), stairSeg(railR)], startTerm, 'post', deckIn));
  } else if (hasStairs && (p.stairSide === 'left' || p.stairSide === 'right')) {
    const sw = Math.min(+p.stairWidth, D);
    const ys = p.stairPos === 'middle' ? (D - sw) / 2 : D - sw;
    const left = p.stairSide === 'left';
    const sx = left ? -1 : 1, xe = left ? 0 : W;
    stairIn = [xe + sx * run / 2, ys + sw / 2];
    steps((k) => { const xa = xe + sx * (k - 1) * T, xb = xe + sx * k * T; tread(Math.min(xa, xb), ys, Math.max(xa, xb), ys + sw, h - k * R); });
    if (left) xmin = -run; else xmax = W + run;
    const xFar = xe + sx * (run - 3);
    const near = left ? e : W - e, far = left ? W - e : e;
    // outer rail: from the house down the far side, across the front, then down the stair's front edge
    paths.push(...polyPaths('F', 'Front run', [[far, y0, h], [far, D - e, h], [near, D - e, h], [near, ys + sw - e, h], [xFar, ys + sw - e, zb]],
      [lvl(left ? g.R : g.L), lvl(g.F), lvl((left ? g.L : g.R)), stairSeg(railL || railR)], startTerm, 'post', deckIn));
    // inner rail: from the house along the near side to the back edge of the stair
    paths.push(...polyPaths('S', 'Stair inside', [[near, y0, h], [near, ys + e, h], [xFar, ys + e, zb]],
      [lvl(left ? g.L : g.R), stairSeg(p.railStairs === 'both')], startTerm, 'post', deckIn));
  } else {
    paths.push(...polyPaths('P', 'Perimeter', [[e, y0, h], [e, D - e, h], [W - e, D - e, h], [W - e, y0, h]],
      [lvl(g.L), lvl(g.F), lvl(g.R)], startTerm, startTerm, deckIn));
  }

  // house wall
  ctx.push(box(xmin - 48, -10, xmax + 48, 0, 0, Math.max(h + 108, 132), 'wall', false));
  const info = hasStairs
    ? [`${r} risers @ ${R.toFixed(2)}"`, `${n} treads @ ${T}"`, `Stair run ${(run / 12).toFixed(1)} ft`]
    : ['No stairs'];
  if (h > 30) info.push('Over 30" — guards required on open sides');
  return { paths, context: ctx, info, extents: { xmin: xmin - 12, xmax: xmax + 12, ymin: -10, ymax: ymax + 12 } };
}

// ---------------------------------------------------------------------------
// Straight stair flight (interior or exterior), ascending away from the viewer.
// ---------------------------------------------------------------------------
function stairFlight(p, sys) {
  const r = Math.max(2, Math.round(+p.risers)), R = +p.riserH, T = +p.treadD, w = +p.width;
  const h = r * R, n = r - 1, run = n * T, e = mountInset(sys);
  const wood = p.surface === 'wood';
  const ctx = [], paths = [];
  for (let k = 1; k <= n; k++) {
    const ya = run - k * T, yb = run - (k - 1) * T, z = k * R;
    if (wood) { ctx.push(box(0, ya, w, yb, z - 1.25, z, 'deck')); ctx.push(box(0, ya, w, yb, z - R, z - 1.25, 'wood', false)); }
    else ctx.push(box(0, ya, w, yb, 0, z, 'concrete'));
  }
  // top landing: its edge lines up with each open (guard) side so a guard can carry on along it
  const landD = Math.max(36, +p.topReturn + 24);
  const lx0 = p.left === 'guard' ? 0 : -24, lx1 = p.right === 'guard' ? w : w + 24;
  ctx.push(wood ? box(lx0, -landD, lx1, 0, h - 1.25, h, 'deck') : box(lx0, -landD, lx1, 0, 0, h, 'concrete'));
  if (wood) ctx.push(box(lx0, -landD, lx1, 0, h - 12, h - 1.25, 'wood', false));
  const z3 = R + 3 * R / T;
  const inter = [w / 2, run / 2];
  const side = (which, xg, xw) => {
    const mode = p[which];
    if (mode === 'guard') {
      const pts = [[xg, run - 3, z3], [xg, -Math.abs(e), h], [xg, -Math.abs(e) - +p.topReturn, h]];
      paths.push(...polyPaths(which === 'left' ? 'L' : 'R', which === 'left' ? 'Left guard' : 'Right guard', pts,
        [{ kind: 'stair', on: true, drop: h, risers: r, inside: inter }, { kind: 'level', on: +p.topReturn > 0, drop: h, inside: [w / 2, -landD / 2] }], 'post', 'post', inter));
    } else if (mode === 'wall') {
      ctx.push({ ...box(xw - (which === 'left' ? 6 : 0), -landD, xw + (which === 'left' ? 0 : 6), run + 12, 0, h + 48, 'wall', false), ghost: true });
      const xr = which === 'left' ? xw + 3 : xw - 3;
      paths.push(...polyPaths(which === 'left' ? 'WL' : 'WR', which === 'left' ? 'Left wall rail' : 'Right wall rail',
        [[xr, run - 1, R + R / T], [xr, 0, h]], [{ kind: 'stair', on: true, drop: 0, risers: r }], 'free', 'free', inter, { guard: false, mount: 'wall' }));
    }
  };
  side('left', e, 0); side('right', w - e, w);
  const info = [`Total rise ${(h / 12).toFixed(2)} ft (${h.toFixed(1)}")`, `${n} treads, run ${(run / 12).toFixed(1)} ft`, `Slope ${(Math.atan(R / T) * DEG).toFixed(1)}°`];
  return { paths, context: ctx, info, extents: { xmin: -36, xmax: w + 36, ymin: -landD - 12, ymax: run + 24 } };
}

// ---------------------------------------------------------------------------
// Ramp: top landing at the house, one or two runs down to grade.
// ---------------------------------------------------------------------------
function ramp(p, sys) {
  const H = +p.rise, S = +p.slope, W = +p.width, TL = +p.topLanding, e = mountInset(sys);
  const total = H * S;
  const split = p.midLanding === 'auto' ? total > 360 : p.midLanding === 'yes';
  const runs = split ? [total / 2, total / 2] : [total];
  const ctx = [], ptsL = [], ptsR = [], segs = [];
  const y0 = p.endAtWall ? 0 : 4;
  ctx.push(box(0, 0, W, TL, 0, H, 'concrete'));
  let y = TL, z = H;
  ptsL.push([e, y0, H], [e, TL, H]); ptsR.push([W - e, y0, H], [W - e, TL, H]);
  segs.push({ kind: 'level', on: true, drop: H });
  runs.forEach((rl, i) => {
    const dz = H / runs.length;
    const last = i === runs.length - 1;
    const yEnd = y + rl - (last ? 3 : 0);
    const zEnd = z - dz * ((yEnd - y) / rl);
    ctx.push(rampSolid(0, y, W, y + rl, z, z - dz));
    ptsL.push([e, yEnd, zEnd]); ptsR.push([W - e, yEnd, zEnd]);
    segs.push({ kind: 'ramp', on: true, drop: z });
    y += rl; z -= dz;
    if (!last) {
      ctx.push(box(0, y, W, y + 60, 0, z, 'concrete'));
      ptsL.push([e, y + 60, z]); ptsR.push([W - e, y + 60, z]);
      segs.push({ kind: 'level', on: true, drop: z });
      y += 60;
    }
  });
  const extra = p.railType === 'handrail' ? { guard: false } : {};
  const sg = segs.map((s) => ({ ...s, ...extra }));
  const paths = [];
  const term = p.endAtWall ? 'wall' : 'post';
  if (p.sides !== 'right') paths.push(...polyPaths('L', 'Left rail', ptsL, sg, term, 'post', [W / 2, TL / 2], extra));
  if (p.sides !== 'left') paths.push(...polyPaths('R', 'Right rail', ptsR, sg, term, 'post', [W / 2, TL / 2], extra));
  ctx.push(box(-60, -10, W + 60, 0, 0, Math.max(H + 108, 132), 'wall', false));
  const pct = 100 / S;
  const info = [`Run ${(total / 12).toFixed(1)} ft at 1:${S} (${pct.toFixed(1)}%)`, split ? 'Intermediate 5 ft landing added' : 'Single run', `Overall length ${(y / 12).toFixed(1)} ft`];
  return { paths, context: ctx, info, extents: { xmin: -24, xmax: W + 24, ymin: -10, ymax: y + 24 } };
}

// ---------------------------------------------------------------------------
// Straight run: a guard along one edge (balcony edge, Juliet, landing edge).
// ---------------------------------------------------------------------------
function straight(p, sys) {
  const L = +p.length, H = +p.height, e = mountInset(sys);
  const ctx = [];
  if (H > 0) ctx.push(box(0, -48, L, 0, Math.max(0, H - 8), H, 'concrete'));
  if (p.startTerm === 'wall') ctx.push(box(-8, -60, 0, 12, 0, H + 108, 'wall', false));
  if (p.endTerm === 'wall') ctx.push(box(L, -60, L + 8, 12, 0, H + 108, 'wall', false));
  const x0 = p.startTerm === 'wall' ? 0 : Math.abs(e) + 1, x1 = p.endTerm === 'wall' ? L : L - Math.abs(e) - 1;
  const paths = polyPaths('A', 'Run A', [[x0, -e, H], [x1, -e, H]], [{ kind: 'level', on: true, drop: H }], p.startTerm, p.endTerm, [L / 2, -24]);
  return { paths, context: ctx, info: [`${(L / 12).toFixed(2)} ft run`, H > 30 ? 'Over 30" — guard required' : 'Under 30" above grade'], extents: { xmin: -24, xmax: L + 24, ymin: -60, ymax: 24 } };
}

// ---------------------------------------------------------------------------
// Template registry: defaults + the questions the wizard asks.
// q types: len (feet-inch), num, int, select, seg (segmented), toggle
// ---------------------------------------------------------------------------
const STAIR_Q = [
  { key: 'stairSide', label: 'Where do the steps come off?', type: 'seg', options: [['front', 'Front'], ['left', 'Left side'], ['right', 'Right side'], ['none', 'No steps']] },
  { key: 'stairPos', label: 'Steps position on the front', type: 'seg', options: [['left', 'Left'], ['center', 'Centered'], ['right', 'Right']], show: (p) => p.stairSide === 'front' },
  { key: 'stairPos', label: 'Steps position on the side', type: 'seg', options: [['front', 'At front corner'], ['middle', 'Middle']], show: (p) => p.stairSide === 'left' || p.stairSide === 'right' },
  { key: 'stairWidth', label: 'Step width', type: 'len', min: 24, max: 240, show: (p) => p.stairSide !== 'none' },
  { key: 'riserMax', label: 'Max riser height', type: 'len', min: 4, max: 8.25, help: 'Risers are split evenly to the platform height. IRC max 7-3/4".', show: (p) => p.stairSide !== 'none' },
  { key: 'treadD', label: 'Tread depth', type: 'len', min: 9, max: 18, help: 'IRC min 10".', show: (p) => p.stairSide !== 'none' },
  { key: 'railStairs', label: 'Rails on the steps', type: 'seg', options: [['both', 'Both sides'], ['left', 'Left'], ['right', 'Right'], ['none', 'None']], help: 'Left / right as seen from the street, facing the house.', show: (p) => p.stairSide !== 'none' },
  { key: 'stairRailType', label: 'Stair rail type', type: 'seg', options: [['guard', 'Full guard with infill'], ['handrail', 'Post & handrail only']], show: (p) => p.stairSide !== 'none' && p.railStairs !== 'none' },
];
const GUARD_Q = [
  { key: 'guardLeft', label: 'Railing on left side', type: 'toggle' },
  { key: 'guardFront', label: 'Railing across the front', type: 'toggle' },
  { key: 'guardRight', label: 'Railing on right side', type: 'toggle' },
  { key: 'endAtWall', label: 'Rails die into the house wall', type: 'toggle', help: 'Off = a post at the house end instead of a wall flange.' },
];

export const TEMPLATES = {
  stoop: {
    name: 'Front stoop', blurb: 'Concrete landing with steps', gen: platform,
    defaults: { width: 72, depth: 54, height: 29, surface: 'concrete', stairSide: 'front', stairPos: 'center', stairWidth: 48, riserMax: 7.5, treadD: 11, railStairs: 'both', stairRailType: 'guard', guardLeft: true, guardFront: true, guardRight: true, endAtWall: true },
    questions: [
      { key: 'width', label: 'Landing width (along the house)', type: 'len', min: 24, max: 600 },
      { key: 'depth', label: 'Landing depth (out from the house)', type: 'len', min: 24, max: 600 },
      { key: 'height', label: 'Landing height above grade', type: 'len', min: 0, max: 240 },
      { key: 'surface', label: 'Construction', type: 'seg', options: [['concrete', 'Concrete'], ['wood', 'Wood / composite']] },
      ...STAIR_Q, ...GUARD_Q,
    ],
  },
  deck: {
    name: 'Deck', blurb: 'Raised deck with stairs to grade', gen: platform,
    defaults: { width: 192, depth: 144, height: 60, surface: 'wood', stairSide: 'front', stairPos: 'right', stairWidth: 48, riserMax: 7.75, treadD: 10.5, railStairs: 'both', stairRailType: 'guard', guardLeft: true, guardFront: true, guardRight: true, endAtWall: true },
    questions: [
      { key: 'width', label: 'Deck width (along the house)', type: 'len', min: 48, max: 1200 },
      { key: 'depth', label: 'Deck depth', type: 'len', min: 36, max: 960 },
      { key: 'height', label: 'Deck height above grade', type: 'len', min: 0, max: 240 },
      { key: 'surface', label: 'Construction', type: 'seg', options: [['wood', 'Wood / composite'], ['concrete', 'Concrete']] },
      ...STAIR_Q, ...GUARD_Q,
    ],
  },
  balcony: {
    name: 'Balcony / porch', blurb: 'Elevated platform, no stairs', gen: platform,
    defaults: { width: 144, depth: 60, height: 120, surface: 'concrete', stairSide: 'none', stairPos: 'center', stairWidth: 42, riserMax: 7.75, treadD: 10.5, railStairs: 'both', stairRailType: 'guard', guardLeft: true, guardFront: true, guardRight: true, endAtWall: true },
    questions: [
      { key: 'width', label: 'Width (along the house)', type: 'len', min: 24, max: 1200 },
      { key: 'depth', label: 'Depth', type: 'len', min: 12, max: 600 },
      { key: 'height', label: 'Floor height above grade', type: 'len', min: 0, max: 480 },
      { key: 'surface', label: 'Construction', type: 'seg', options: [['concrete', 'Concrete'], ['wood', 'Wood / composite']] },
      ...GUARD_Q,
    ],
  },
  stair: {
    name: 'Stair flight', blurb: 'Straight run, interior or exterior', gen: stairFlight,
    defaults: { risers: 13, riserH: 7.375, treadD: 10.5, width: 42, left: 'guard', right: 'wall', topReturn: 36, surface: 'wood' },
    questions: [
      { key: 'risers', label: 'Number of risers', type: 'int', min: 2, max: 24 },
      { key: 'riserH', label: 'Riser height', type: 'len', min: 4, max: 8.25, help: 'IRC max 7-3/4".' },
      { key: 'treadD', label: 'Tread depth', type: 'len', min: 9, max: 18 },
      { key: 'width', label: 'Stair width', type: 'len', min: 30, max: 120 },
      { key: 'surface', label: 'Construction', type: 'seg', options: [['wood', 'Wood'], ['concrete', 'Concrete']] },
      { key: 'left', label: 'Left side (walking up)', type: 'seg', options: [['guard', 'Open — guard'], ['wall', 'Wall — handrail'], ['none', 'Nothing']] },
      { key: 'right', label: 'Right side (walking up)', type: 'seg', options: [['guard', 'Open — guard'], ['wall', 'Wall — handrail'], ['none', 'Nothing']] },
      { key: 'topReturn', label: 'Guard continues past the top', type: 'len', min: 0, max: 480, help: 'Level guard along the upper floor edge. 0 = stops at the top step.' },
    ],
  },
  ramp: {
    name: 'Ramp', blurb: 'Accessible ramp with landing', gen: ramp,
    defaults: { rise: 24, slope: 12, width: 48, topLanding: 60, midLanding: 'auto', sides: 'both', railType: 'guard', endAtWall: true },
    questions: [
      { key: 'rise', label: 'Total rise', type: 'len', min: 2, max: 120 },
      { key: 'slope', label: 'Slope', type: 'seg', options: [[12, '1:12'], [14, '1:14'], [16, '1:16'], [20, '1:20']], num: true },
      { key: 'width', label: 'Clear width', type: 'len', min: 36, max: 120 },
      { key: 'topLanding', label: 'Top landing depth', type: 'len', min: 36, max: 120 },
      { key: 'midLanding', label: 'Intermediate landing', type: 'seg', options: [['auto', 'Auto (over 30 ft)'], ['yes', 'Yes'], ['no', 'No']] },
      { key: 'sides', label: 'Rails on', type: 'seg', options: [['both', 'Both sides'], ['left', 'Left'], ['right', 'Right']] },
      { key: 'railType', label: 'Rail type', type: 'seg', options: [['guard', 'Full guard with infill'], ['handrail', 'Post & handrail only']] },
      { key: 'endAtWall', label: 'Rails die into the house wall', type: 'toggle' },
    ],
  },
  straight: {
    name: 'Straight run', blurb: 'Single run, balcony edge or Juliet', gen: straight,
    defaults: { length: 144, height: 36, startTerm: 'post', endTerm: 'post' },
    questions: [
      { key: 'length', label: 'Overall length', type: 'len', min: 12, max: 1200 },
      { key: 'height', label: 'Walking surface above grade', type: 'len', min: 0, max: 480 },
      { key: 'startTerm', label: 'Left end', type: 'seg', options: [['post', 'Post'], ['wall', 'Into wall']] },
      { key: 'endTerm', label: 'Right end', type: 'seg', options: [['post', 'Post'], ['wall', 'Into wall']] },
    ],
  },
  custom: { name: 'Custom layout', blurb: 'Draw your own runs leg by leg', gen: null, defaults: {}, questions: [] },
};

/** Resolve the project layout into paths + context (template or custom). */
export function resolveLayout(project) {
  const L = project.layout;
  if (L.mode === 'custom' || L.template === 'custom') {
    const c = L.custom || { paths: [], context: [] };
    const paths = (c.paths || []).map((p) => ({ ...p }));
    return { paths, context: c.context || [], info: ['Custom layout'], extents: null };
  }
  const t = TEMPLATES[L.template] || TEMPLATES.stoop;
  const params = { ...t.defaults, ...(L.params[L.template] || {}) };
  return t.gen(params, project.system);
}

/** End point of each leg for a path (plan + z). */
export function legPoints(path) {
  const pts = [[...path.start]];
  for (const g of path.legs) {
    const a = pts[pts.length - 1], h = g.heading / DEG;
    pts.push([a[0] + Math.cos(h) * g.len, a[1] + Math.sin(h) * g.len, a[2] + (g.rise || 0)]);
  }
  return pts;
}

/**
 * Point one leg of the runs layout at a new plan length (inches). Legs after it move
 * with the run. Returns false when the path or leg isn't there, so a stale dimension
 * label can't write into the wrong leg.
 */
export function setLegLength(project, pathId, legIndex, inches) {
  const path = (project?.layout?.custom?.paths || []).find((p) => p.id === pathId);
  const leg = path?.legs?.[legIndex];
  if (!leg || !(inches > 0)) return false;
  leg.len = inches;
  return true;
}
