// filename: web/js/geometry.js
// The fabrication line: paths + system choices -> 3D members, a bill of
// materials, labor drivers, and the numbers the code check needs.
// Everything is in inches, plan coordinates [x, y, z] (z = elevation).

import { legPoints } from './templates.js';
import { BASE_PLATES, isRound, STYLE_DEFAULTS, oriented } from './data/sections.js';
import { LOOKS } from './data/looks.js';
import { lookBay } from './ornament.js';

const RAD = Math.PI / 180;

export function surfaceAt(ctx, x, y) {
  let best = null;
  for (const c of ctx) {
    if (!c.support) continue;
    if (x < c.x0 - 0.01 || x > c.x1 + 0.01 || y < c.y0 - 0.01 || y > c.y1 + 0.01) continue;
    let z = c.z1;
    if (c.type === 'ramp') {
      const t = c.axis === 'x' ? (x - c.x0) / (c.x1 - c.x0) : (y - c.y0) / (c.y1 - c.y0);
      z = c.za + (c.zb - c.za) * Math.min(1, Math.max(0, t));
    }
    best = best == null ? z : Math.max(best, z);
  }
  return best;
}

export function buildModel(project, lib, layout) {
  const sys = project.system;
  const secMap = Object.fromEntries(lib.sections.map((s) => [s.key, s]));
  const S = (k) => (k && k !== 'none' ? secMap[k] || null : null);
  // A bid can point at a size that was later deleted or renamed in the library.
  // Never drop it silently: fall back to the style's default size and report it.
  const missing = [];
  const need = (k, role, fallback) => {
    if (!k || k === 'none') return null;
    if (secMap[k]) return secMap[k];
    const fb = S(fallback);
    missing.push({ role, key: k, used: fb ? fb.name : null });
    return fb;
  };
  const style = sys.style;
  const frameless = style === 'frameless';
  const dflt = STYLE_DEFAULTS[style] || STYLE_DEFAULTS.picket;
  // Orientation per role: 'rot' turns a rectangular / flat / angle / channel member 90° about
  // its own axis (face and out-of-plane depth swap). Geometry, plan and screening follow it;
  // the BOM key, weight and price do not change.
  const ori = sys.orient || {};
  const O = (sec, role) => oriented(sec, ori[role]);
  const post = frameless ? null : O(need(sys.post, 'Post', dflt.post), 'post');
  const top = frameless ? null : O(need(sys.top, 'Top rail', dflt.top), 'top');
  const bottom = ['picket', 'ornamental', 'mesh', 'horizontal'].includes(style) ? O(need(sys.bottom, 'Bottom rail', dflt.bottom), 'bottom') : null;
  const infill = O(['picket', 'ornamental', 'horizontal', 'cable'].includes(style) ? need(sys.infill, 'Infill', dflt.infill) : S(sys.infill), 'infill');
  const hrSec = need(sys.handrail.section, 'Handrail', 'P1.5STD') || S('P1.5STD');
  const gateFrame = O((project.gates || []).length ? need(sys.gateFrame, 'Gate frame', 'MT1.5x1.5x11') : S(sys.gateFrame), 'gateFrame');
  const plate = BASE_PLATES.find((p) => p.key === sys.plate) || BASE_PLATES[2];
  // Optional cap rail sitting on the top rail (look book: cap over a picket channel).
  const capSec = frameless ? null : S(sys.cap);
  // A look-book design drives the infill of picket / ornamental bays (js/ornament.js).
  const look = sys.look && LOOKS[sys.look] && ['picket', 'ornamental'].includes(style) ? LOOKS[sys.look] : null;
  const postW = post ? post.a : 0, postD = post ? post.b : 0;
  const postAbove = sys.postTops === 'above';
  const ctx = layout.context || [];
  const code = project.code;

  const out = {
    members: [], panels: [], tori: [],
    posts: [], gates: [], legs: [], dims: [], warnings: [],
    bom: { linear: {}, plates: {}, parts: {} },
    counts: { posts: 0, gates: 0, pickets: 0, bays: 0, corners: 0, transitions: 0, wallEnds: 0, postBrackets: 0, wallBrackets: 0, glassPanels: 0, cableRuns: 0, castings: 0, railEnds: 0, orn: {} },
    lf: { level: 0, stair: 0, ramp: 0, rail: 0, wallRail: 0, handrail: 0 },
    context: ctx,
  };
  const addLin = (sec, inches, role) => {
    if (!sec || !(inches > 0)) return;
    const r = out.bom.linear[sec.key] || (out.bom.linear[sec.key] = { inches: 0, roles: new Set() });
    r.inches += inches; r.roles.add(role);
  };
  const addPart = (role, q) => { if (q > 0) out.bom.parts[role] = (out.bom.parts[role] || 0) + q; };
  const tag = (path, leg) => ({ path: path.id, leg });

  // member helpers -------------------------------------------------------
  const horiz = (role, sec, a, b, t, mat = 'metal') => { if (sec) out.members.push({ role, g: isRound(sec) ? 'cyl' : 'box', mat, a, b, w: sec.b, d: sec.a, tag: t }); };
  const vert = (role, sec, x, y, z0, z1, dir, t, mat = 'metal', w, d) => {
    if (!sec && !w) return;
    out.members.push({ role, g: sec && isRound(sec) ? 'cyl' : 'box', mat, a: [x, y, z0], b: [x, y, z1], side: dir, w: w ?? sec.a, d: d ?? sec.b, tag: t });
  };

  const paths = layout.paths || [];
  const gatesBy = {};
  for (const g of project.gates || []) (gatesBy[`${g.pathId}:${g.leg}`] ||= []).push(g);

  for (const P of paths) {
    const pts = legPoints(P);
    const last = P.legs.length - 1;
    let prevTopAtEnd = null; // post top from the previous leg at the shared corner
    const hrRun = []; // handrail runs for end / elbow counting: arrays of leg idx

    P.legs.forEach((L, i) => {
      const A = pts[i];
      const hd = L.heading * RAD, dir = [Math.cos(hd), Math.sin(hd)];
      const walk = L.walk ?? P.walk ?? 1;
      const nW = [-Math.sin(hd) * walk, Math.cos(hd) * walk];
      const slope = L.len ? (L.rise || 0) / L.len : 0;
      const k = Math.hypot(1, slope); // slope length factor
      const slopeLen = L.len * k;
      const line = (s) => A[2] + slope * s;
      const P3 = (s, dz = 0, off = 0) => [A[0] + dir[0] * s + nW[0] * off, A[1] + dir[1] * s + nW[1] * off, line(s) + dz];
      const t = tag(P, i);

      // ---------------- wall-mounted handrail (no posts) ----------------
      if (P.mount === 'wall') {
        const od = hrSec.a, zc = sys.handrail.height - od / 2;
        horiz('handrail', hrSec, P3(0, zc), P3(L.len, zc), t);
        addLin(hrSec, slopeLen, 'handrail');
        const nb = Math.max(2, Math.ceil(slopeLen / (sys.handrail.bracketSpacing || 48)) + 1);
        for (let b = 0; b < nb; b++) {
          const s = 3 + (L.len - 6) * b / (nb - 1);
          const p = P3(s, zc - od / 2 - 1.5);
          const q = [p[0] - nW[0] * 3, p[1] - nW[1] * 3, p[2]];
          out.members.push({ role: 'bracket', g: 'box', mat: 'metal', a: q, b: p, w: 0.4, d: 0.75, tag: t });
        }
        addPart('wallBracket', nb); out.counts.wallBrackets += nb;
        if (i === 0) { addPart(sys.handrail.ends === 'cap' ? 'railEndCap' : 'railReturn', 1); }
        if (i === last) { addPart(sys.handrail.ends === 'cap' ? 'railEndCap' : 'railReturn', 1); }
        if (i > 0) addPart('railElbow', 1);
        out.lf.wallRail += slopeLen; out.lf.handrail += slopeLen;
        out.legs.push({ path: P, idx: i, kind: L.kind, len: L.len, slopeLen, slope, wallRail: true, hr: { height: sys.handrail.height, sec: hrSec }, risers: L.risers, drop: L.drop, guard: false, A, B: pts[i + 1], walk });
        addDim(out, P, i, A, pts[i + 1], L, nW);
        return;
      }

      const guardLeg = P.guard !== false && L.guard !== false;
      const H = guardLeg ? (L.kind === 'level' ? sys.guardHeight : sys.stairGuardHeight) : sys.handrail.height;
      const topSec = guardLeg ? top : hrSec;
      const cap = guardLeg && topSec ? capSec : null, capH = cap ? cap.a : 0;
      const topDrop = topSec ? topSec.a + capH : 0;
      const roll = guardLeg && look?.roll && topSec ? look.roll : 0; // rolled (arched) top rail, rise per bay

      // ---------------- frameless glass in base shoe ----------------
      if (frameless && guardLeg) {
        const s0 = 0, s1 = L.len;
        horiz('shoe', { key: 'SHOE', a: 4.25, b: 2.75, shape: 'rect' }, P3(s0, 2.125), P3(s1, 2.125), t, 'shoe');
        const panelsN = Math.max(1, Math.ceil(slopeLen / 48));
        const step = (s1 - s0) / panelsN;
        for (let p = 0; p < panelsN; p++) {
          const a0 = s0 + p * step + 0.25, a1 = s0 + (p + 1) * step - 0.25;
          const zb = 3.5, zt = H - 1.75;
          out.panels.push({ mat: 'glass', th: 0.5, pts: [P3(a0, zb), P3(a1, zb), P3(a1, zt), P3(a0, zt)], tag: t });
          addPart('glassPanel', ((a1 - a0) * (zt - zb)) / 144);
          out.counts.glassPanels++;
        }
        horiz('cap', { key: 'CAP', a: 1.66, b: 1.66, shape: 'round' }, P3(s0, H - 0.83), P3(s1, H - 0.83), t, 'metal');
        addPart('glassShoe', slopeLen / 12); addPart('glassCap', slopeLen / 12);
        addPart('anchor', Math.ceil(slopeLen / 12));
        tallyLF(out, L, slopeLen, true);
        maybeHandrail(i, (s) => s, 0, L.len, [], H);
        out.legs.push({ path: P, idx: i, kind: L.kind, len: L.len, slopeLen, slope, H, maxBay: 0, maxGap: 0.5, bottomOpen: 3.5, guard: true, drop: L.drop, risers: L.risers, hr: hrInfo(i, H, null), A, B: pts[i + 1], walk, frameless: true });
        addDim(out, P, i, A, pts[i + 1], L, nW);
        return;
      }

      // ---------------- stations (posts, walls, gates) ----------------
      const startType = i > 0 ? 'post' : (P.startTerm === 'wall' ? 'wall' : P.startTerm === 'free' ? 'free' : 'post');
      const endType = i < last ? 'junction' : (P.endTerm === 'wall' ? 'wall' : P.endTerm === 'free' ? 'free' : 'post');
      const fixed = [{ s: 0, type: startType }];
      const gates = (gatesBy[`${P.id}:${i}`] || []).filter(() => L.kind === 'level' && guardLeg).sort((a, b) => a.offset - b.offset);
      const gateSpans = [];
      for (const g of gates) {
        const half = g.width / 2, gap = 0.5;
        const minC = half + gap + postW * 1.5, maxC = L.len - half - gap - postW * 1.5;
        if (maxC < minC) { out.warnings.push(`Gate on ${P.name} leg ${i + 1} does not fit — leg is too short.`); continue; }
        const c = Math.min(maxC, Math.max(minC, g.offset));
        const a = c - half - gap - postW / 2, b = c + half + gap + postW / 2;
        if (gateSpans.some((q) => a < q.b + postW && b > q.a - postW)) { out.warnings.push(`Gates overlap on ${P.name} leg ${i + 1}.`); continue; }
        fixed.push({ s: a, type: 'post', gate: true }, { s: b, type: 'post', gate: true });
        gateSpans.push({ a, b, c, g });
      }
      fixed.push({ s: L.len, type: endType });
      fixed.sort((a, b) => a.s - b.s);

      const maxSp = sys.postSpacing;
      const stations = [fixed[0]];
      for (let f = 1; f < fixed.length; f++) {
        const a = fixed[f - 1], b = fixed[f];
        const isGate = gateSpans.some((q) => Math.abs(q.a - a.s) < 0.01 && Math.abs(q.b - b.s) < 0.01);
        if (!isGate) {
          const span = (b.s - a.s) * k;
          const nSub = Math.max(1, Math.ceil(span / maxSp - 1e-6));
          for (let j = 1; j < nSub; j++) stations.push({ s: a.s + (b.s - a.s) * j / nSub, type: 'post' });
        }
        stations.push(b);
      }

      // post tops: rail line + H, minus the rail sitting on top (or plus a cap above)
      const postTop = (s) => line(s) + H + (postAbove && guardLeg ? 3 : -topDrop);

      // ---------------- posts ----------------
      for (const st of stations) {
        const isPost = st.type === 'post';
        if (!isPost || !post) continue;
        if (st.s === 0 && i > 0) { // shared corner post — take the higher of the two legs
          const zt = Math.max(postTop(0), prevTopAtEnd ?? -1e9);
          emitPost(P3(0), zt, st, true);
          continue;
        }
        emitPost(P3(st.s), postTop(st.s), st, false);
      }
      prevTopAtEnd = postTop(L.len);

      function emitPost(p, zt, st, corner) {
        let zb, surf = surfaceAt(ctx, p[0], p[1]);
        const m = sys.mounting;
        if (m === 'side-fascia') {
          const q = [p[0] + nW[0] * (Math.abs(postD) + 4), p[1] + nW[1] * (Math.abs(postD) + 4)];
          surf = surfaceAt(ctx, q[0], q[1]);
        }
        if (surf == null) surf = p[2];
        if (m === 'top-plate') {
          zb = surf + plate.t;
          vert('plate', null, p[0], p[1], surf, surf + plate.t, dir, t, 'metal', plate.w, plate.l);
          out.bom.plates[plate.key] = (out.bom.plates[plate.key] || 0) + 1;
          addPart('anchor', plate.anchors);
        } else if (m === 'side-fascia') {
          zb = surf - 10;
          const fp = BASE_PLATES.find((q) => q.key === sys.fasciaPlate) || BASE_PLATES[5];
          const off = postD / 2 + fp.t / 2;
          vert('plate', null, p[0] + nW[0] * off, p[1] + nW[1] * off, surf - 9.5, surf - 9.5 + fp.l, dir, t, 'metal', fp.w, fp.t);
          out.bom.plates[fp.key] = (out.bom.plates[fp.key] || 0) + 1;
          addPart('anchor', fp.anchors);
        } else if (m === 'core-drilled') { zb = surf - 4; addPart('groutCore', 1); }
        else { zb = surf - 6; }
        vert('post', post, p[0], p[1], zb, zt, dir, t);
        addLin(post, zt - zb, 'post');
        out.counts.posts++;
        if (corner) out.counts.corners++;
        if (postAbove && guardLeg) {
          if (style === 'ornamental' && sys.orn.finials) { addPart('ornFinial', 1); out.members.push({ role: 'finial', g: 'cyl', mat: 'metal', a: [p[0], p[1], zt], b: [p[0], p[1], zt + 3], w: postW * 0.9, d: postW * 0.9, tag: t }); out.counts.castings++; }
          else { addPart('postCap', 1); out.members.push({ role: 'cap', g: 'box', mat: 'metal', a: [p[0], p[1], zt], b: [p[0], p[1], zt + 0.25], side: dir, w: postW + 0.25, d: postD + 0.25, tag: t }); }
        }
        out.posts.push({ x: p[0], y: p[1], zb, zt, gate: !!st.gate, corner, path: P.id, leg: i, s: st.s, dir });
      }

      // ---------------- top rail ----------------
      const face = (st) => (st.type === 'wall' ? 0.25 : st.type === 'free' ? 0 : postW / 2);
      const topZc = H - capH - (topSec ? topSec.a / 2 : 0);
      const topRun = (a, b) => {
        horiz('top', topSec, P3(a, topZc), P3(b, topZc), t); addLin(topSec, (b - a) * k, 'top');
        if (cap) { horiz('cap', cap, P3(a, H - capH / 2), P3(b, H - capH / 2), t); addLin(cap, (b - a) * k, 'cap'); }
      };
      // rolled top: each bay arches up between post centres by `roll` (segmental arc)
      const arcZ = (s, a, b) => {
        if (!roll || b - a < 1) return 0;
        const hw = (b - a) / 2, R = (hw * hw + roll * roll) / (2 * roll), u = s - (a + b) / 2;
        return Math.max(0, Math.sqrt(Math.max(0, R * R - u * u)) - (R - roll));
      };
      const rolledRun = (a, b, sa, sb, sec, zc, role) => {
        const pts = Array.from({ length: 25 }, (_, j) => { const s = a + (b - a) * j / 24; return P3(s, zc + arcZ(s, sa, sb)); });
        let len = 0;
        for (let j = 1; j < pts.length; j++) { horiz(role, sec, pts[j - 1], pts[j], t); len += Math.hypot(pts[j][0] - pts[j - 1][0], pts[j][1] - pts[j - 1][1], pts[j][2] - pts[j - 1][2]); }
        addLin(sec, len, role); out.counts.orn.rolled = (out.counts.orn.rolled || 0) + 1;
      };
      if (topSec && roll) {
        for (let j = 0; j < stations.length - 1; j++) {
          const a = stations[j], b = stations[j + 1];
          if (gateSpans.some((q) => Math.abs(q.a - a.s) < 0.01)) continue;
          const s0 = a.s - (j === 0 && a.type === 'post' && i === 0 ? postW / 2 : 0), s1 = b.s + (j === stations.length - 2 && b.type === 'post' ? postW / 2 : 0);
          rolledRun(s0, s1, a.s, b.s, topSec, topZc, 'top');
          if (cap) rolledRun(s0, s1, a.s, b.s, cap, H - capH / 2, 'cap');
        }
      } else if (topSec) {
        if (postAbove && guardLeg) {
          for (let j = 0; j < stations.length - 1; j++) {
            const a = stations[j], b = stations[j + 1];
            if (gateSpans.some((q) => Math.abs(q.a - a.s) < 0.01)) continue;
            const s0 = a.s + face(a), s1 = b.s - face(b);
            topRun(s0, s1);
          }
        } else {
          // continuous over posts, broken at gates
          let s0 = 0;
          const ends = [...gateSpans.map((q) => [q.a, q.b]), [L.len, null]];
          for (const [ga, gb] of ends) {
            let a = s0, b = ga;
            const ext0 = a === 0 && startType === 'post' && i === 0 ? postW / 2 : 0;
            const ext1 = (b === L.len && endType === 'post') ? postW / 2 : (gb != null ? postW / 2 : 0);
            a -= ext0; b += ext1;
            if (s0 > 0) a -= postW / 2;
            topRun(a, b);
            if (gb == null) break;
            s0 = gb;
          }
        }
      }

      // ---------------- bays: bottom rail + infill ----------------
      let maxBay = 0, maxGap = 0, bottomOpen = 0, cablesHere = 0;
      const useBottom = guardLeg ? bottom : null;
      const zLo0 = useBottom ? sys.bottomGap + useBottom.a : (style === 'picket' || style === 'ornamental' || style === 'mesh' ? sys.bottomGap : 0);
      const zHi0 = H - topDrop;
      for (let j = 0; j < stations.length - 1; j++) {
        const a = stations[j], b = stations[j + 1];
        maxBay = Math.max(maxBay, (b.s - a.s) * k);
        const gs = gateSpans.find((q) => Math.abs(q.a - a.s) < 0.01 && Math.abs(q.b - b.s) < 0.01);
        if (gs) { emitGate(gs, a, b); continue; }
        if (!guardLeg) continue;
        out.counts.bays++;
        const c0 = a.s + face(a), c1 = b.s - face(b), Wc = c1 - c0;
        if (Wc <= 0) continue;
        if (useBottom) { horiz('bottom', useBottom, P3(c0, sys.bottomGap + useBottom.a / 2), P3(c1, sys.bottomGap + useBottom.a / 2), t); addLin(useBottom, Wc * k, 'bottom'); }
        const fill = look ? lookFill(c0, c1, a.s, b.s) : bayInfill(style, c0, c1, Wc, zLo0, zHi0);
        maxGap = Math.max(maxGap, fill.gap); bottomOpen = Math.max(bottomOpen, fill.bottomOpen);
        cablesHere = Math.max(cablesHere, fill.cables || 0);
      }
      if (style === 'cable' && guardLeg && cablesHere) {
        const spanLen = (stations[stations.length - 1].s - stations[0].s) * k;
        addPart('cable', (spanLen / 12) * cablesHere * 1.1);
        addPart('cableEnd', cablesHere);
        out.counts.cableRuns += cablesHere;
      }

      function lookFill(c0, c1, sa, sb) {
        const B = {
          c0, c1, zLo: zLo0, zTop: (s) => zHi0 + arcZ(s, sa, sb),
          pic: infill || S('SQ1/2'), gap: sys.gap, S, bottom: useBottom, P3, dir, tag: t, k,
          sphere: L.kind === 'level' ? 4 : 4.375,
          push: (m) => out.members.push(m), addLin, addPart,
          orn: (kind, q) => { out.counts.orn[kind] = (out.counts.orn[kind] || 0) + q; },
          cast: (q) => { out.counts.castings += q; },
        };
        const r = lookBay(sys.look, look, B);
        out.counts.pickets += r.pickets;
        if (r.castInserts) out.castInserts = true;
        return { gap: r.gap, bottomOpen: useBottom ? sys.bottomGap : zLo0 };
      }

      function bayInfill(st, c0, c1, Wc, zLo, zHi) {
        const res = { gap: 0, bottomOpen: zLo };
        if (st === 'picket' || st === 'ornamental') {
          if (!infill) return res;
          const pw = infill.a, g = sys.gap;
          const n = Math.max(0, Math.ceil((Wc - g) / (pw + g) - 1e-9));
          const act = (Wc - n * pw) / (n + 1);
          res.gap = act; res.bottomOpen = useBottom ? sys.bottomGap : zLo;
          for (let q = 0; q < n; q++) {
            const s = c0 + act * (q + 1) + pw * q + pw / 2;
            const p = P3(s);
            vert('picket', infill, p[0], p[1], line(s) + zLo, line(s) + zHi, dir, t);
            addLin(infill, zHi - zLo, 'picket');
            if (st === 'ornamental') {
              if (sys.orn.collars) {
                for (const zz of [zLo + 2.5, zHi - 2.5]) out.members.push({ role: 'collar', g: 'box', mat: 'metal', a: [p[0], p[1], line(s) + zz - 0.6], b: [p[0], p[1], line(s) + zz + 0.6], side: dir, w: pw + 0.45, d: infill.b + 0.45, tag: t });
                addPart('ornCollar', 2); out.counts.castings += 2;
              }
              const N = +sys.orn.basketEvery;
              if (N > 0 && q % N === Math.floor(N / 2)) {
                const zm = line(s) + (zLo + zHi) / 2;
                out.members.push({ role: 'basket', g: 'cyl', mat: 'metal', a: [p[0], p[1], zm - 2.75], b: [p[0], p[1], zm + 2.75], w: pw * 4, d: pw * 4, tag: t, basket: true });
                addPart('ornBasket', 1); out.counts.castings++;
              }
            }
          }
          out.counts.pickets += n;
          if (st === 'ornamental' && +sys.orn.scrolls > 0) {
            const ns = +sys.orn.scrolls;
            for (let q = 0; q < ns; q++) {
              const s = c0 + Wc * (q + 0.5) / ns;
              out.tori.push({ c: P3(s, zHi - 4.5), r: Math.min(3, Wc / ns / 3), tube: 0.25, dir, tag: t });
            }
            addPart('ornScroll', ns); out.counts.castings += ns;
          }
        } else if (st === 'horizontal' || st === 'cable') {
          const isCable = st === 'cable';
          const sec = infill;
          if (!sec) return res;
          const bh = sec.a, g = isCable ? sys.cableSpacing : sys.gap;
          const Hc = zHi - zLo;
          const m = Math.max(0, Math.ceil((Hc - g) / (bh + g) - 1e-9));
          const act = (Hc - m * bh) / (m + 1);
          res.gap = act; res.bottomOpen = useBottom ? sys.bottomGap : zLo + act; res.cables = isCable ? m : 0;
          for (let q = 0; q < m; q++) {
            const zc = zLo + act * (q + 1) + bh * q + bh / 2;
            horiz(isCable ? 'cable' : 'hbar', sec, P3(c0, zc), P3(c1, zc), t, isCable ? 'cable' : 'metal');
            if (!isCable) addLin(sec, Wc * k, 'hbar');
          }
        } else if (st === 'glass') {
          const zb = zLo + 2, zt = zHi - 1;
          out.panels.push({ mat: 'glass', th: 0.5, pts: [P3(c0 + 1, zb), P3(c1 - 1, zb), P3(c1 - 1, zt), P3(c0 + 1, zt)], tag: t });
          addPart('glassPanel', ((Wc - 2) * (zt - zb)) / 144); addPart('glassClamp', 4);
          out.counts.glassPanels++;
          // clamps
          for (const sc of [c0 + 0.6, c1 - 0.6]) for (const zz of [zb + 4, zt - 4]) out.members.push({ role: 'clamp', g: 'box', mat: 'metal', a: P3(sc, zz - 1), b: P3(sc, zz + 1), side: dir, w: 1.2, d: 1.4, tag: t });
          res.gap = 1; res.bottomOpen = zb;
        } else if (st === 'mesh') {
          out.panels.push({ mat: 'mesh', th: 0.12, pts: [P3(c0, zLo), P3(c1, zLo), P3(c1, zHi), P3(c0, zHi)], tag: t });
          addPart('meshPanel', (Wc * (zHi - zLo)) / 144);
          res.gap = 0.5; res.bottomOpen = useBottom ? sys.bottomGap : zLo;
        }
        return res;
      }

      function emitGate(gs, a, b) {
        const g = gs.g;
        const fr = gateFrame || S('MT1.5x1.5x11');
        const c0 = a.s + postW / 2 + 0.5, c1 = b.s - postW / 2 - 0.5, Wc = c1 - c0;
        const zb = 2, zt = H - 0.5;
        const fw = fr.a;
        // frame
        for (const s of [c0 + fw / 2, c1 - fw / 2]) { const p = P3(s); vert('gate', fr, p[0], p[1], line(s) + zb, line(s) + zt, dir, t); addLin(fr, zt - zb, 'gate'); }
        for (const z of [zb + fw / 2, zt - fw / 2]) { horiz('gate', fr, P3(c0, z), P3(c1, z), t); addLin(fr, Wc, 'gate'); }
        // infill inside the frame
        const inner0 = c0 + fw, inner1 = c1 - fw, innerW = inner1 - inner0;
        const gStyle = ['picket', 'ornamental', 'horizontal', 'mesh'].includes(style) ? style : 'picket';
        const saveInfill = infill;
        const gInf = gStyle === 'picket' || gStyle === 'ornamental' ? (saveInfill && ['picket'].some((u) => saveInfill.uses?.includes(u)) ? saveInfill : S('SQ1/2')) : saveInfill;
        if (gStyle === 'horizontal' && gInf) {
          const Hc = (zt - fw) - (zb + fw), m = Math.max(0, Math.ceil((Hc - sys.gap) / (gInf.a + sys.gap) - 1e-9)), act = (Hc - m * gInf.a) / (m + 1);
          for (let q = 0; q < m; q++) { const z = zb + fw + act * (q + 1) + gInf.a * q + gInf.a / 2; horiz('gate', gInf, P3(inner0, z), P3(inner1, z), t); addLin(gInf, innerW, 'gate'); }
        } else if (gStyle === 'mesh') {
          out.panels.push({ mat: 'mesh', th: 0.12, pts: [P3(inner0, zb + fw), P3(inner1, zb + fw), P3(inner1, zt - fw), P3(inner0, zt - fw)], tag: t });
          addPart('meshPanel', innerW * (zt - zb - 2 * fw) / 144);
        } else if (gInf) {
          const pw = gInf.a, gp = sys.gap, n = Math.max(0, Math.ceil((innerW - gp) / (pw + gp) - 1e-9)), act = (innerW - n * pw) / (n + 1);
          for (let q = 0; q < n; q++) { const s = inner0 + act * (q + 1) + pw * q + pw / 2; const p = P3(s); vert('gate', gInf, p[0], p[1], line(s) + zb + fw, line(s) + zt - fw, dir, t); addLin(gInf, zt - zb - 2 * fw, 'gate'); }
          out.counts.pickets += n;
        }
        addPart('gateHinge', 1); addPart('gateLatch', 1); if (g.dropRod) addPart('gateDropRod', 1);
        out.counts.gates++;
        const hingeS = g.hinge === 'end' ? c1 : c0, latchS = g.hinge === 'end' ? c0 : c1;
        out.gates.push({ id: g.id, path: P.id, leg: i, hinge: P3(hingeS), latch: P3(latchS), width: Wc, swing: g.swing, nW, dir, selfClosing: !!g.selfClosing });
      }

      // ---------------- handrail on guard posts ----------------
      const postSs = stations.filter((st) => st.type === 'post' || st.type === 'junction').map((st) => st.s);
      const hrS0 = startType === 'wall' ? 0 : (postSs[0] ?? 0), hrS1 = endType === 'wall' ? L.len : (postSs[postSs.length - 1] ?? L.len);
      out._hrOnLeg = false;
      if (guardLeg) maybeHandrail(i, line, hrS0, hrS1, stations.filter((st) => st.type === 'post' && !st.gate), H);
      else hrRun.push(null);

      // wall terminations
      if (startType === 'wall') wallEnd(P3(0), [topSec, useBottom].filter(Boolean).length + (out._hrOnLeg ? 1 : 0));
      if (endType === 'wall') wallEnd(P3(L.len), [topSec, useBottom].filter(Boolean).length + (out._hrOnLeg ? 1 : 0));
      function wallEnd(p, n) { addPart('wallFlange', n); addPart('anchor', n * 2); out.counts.wallEnds += n; }

      // rail end caps at free post ends (continuous rail sitting on posts)
      if (topSec && !postAbove) {
        if (i === 0 && startType === 'post') { addPart('railEndCap', 1); out.counts.railEnds++; }
        if (i === last && endType === 'post') { addPart('railEndCap', 1); out.counts.railEnds++; }
      }
      // corners / slope changes
      if (i > 0) {
        const prev = P.legs[i - 1];
        const dh = Math.abs(((L.heading - prev.heading + 540) % 360) - 180);
        const ds = Math.abs(slope - (prev.len ? (prev.rise || 0) / prev.len : 0));
        if (dh > 1) { /* plan corner (post counted above) */ } else if (ds > 0.01) out.counts.transitions++;
        if (ds > 0.01 && topSec && !postAbove) addPart('railElbow', 1);
      }

      tallyLF(out, L, slopeLen, guardLeg);
      out.legs.push({ path: P, idx: i, kind: L.kind, len: L.len, slopeLen, slope, H, maxBay, maxGap, bottomOpen, guard: guardLeg, drop: L.drop, risers: L.risers, hr: hrInfo(i, H, topSec), A, B: pts[i + 1], walk, topSec });
      addDim(out, P, i, A, pts[i + 1], L, nW);

      // ---- handrail helper (closure over this leg) ----
      function maybeHandrail(li, lineFn, s0, s1, postStations, Hleg) {
        out._hrOnLeg = false;
        const mode = sys.handrail.mode;
        const want = mode === 'all' || (mode === 'stairs' && L.kind !== 'level');
        if (!want || !hrSec) { hrRun.push(null); return; }
        out._hrOnLeg = true;
        const od = hrSec.a, off = postD / 2 + 1.5 + od / 2;
        const zc = sys.handrail.height - od / 2;
        horiz('handrail', hrSec, P3(s0, zc, off), P3(s1, zc, off), t);
        addLin(hrSec, (s1 - s0) * k, 'handrail');
        out.lf.handrail += (s1 - s0) * k;
        for (const st of postStations) {
          const p = P3(st.s, zc - od / 2 - 1.25, postD / 2);
          const q = P3(st.s, zc - od / 2 - 1.25, off);
          out.members.push({ role: 'bracket', g: 'box', mat: 'metal', a: p, b: q, w: 0.4, d: 0.75, tag: t });
        }
        const nb = frameless ? Math.max(2, Math.ceil(slopeLen / 48) + 1) : postStations.length;
        addPart('postBracket', nb); out.counts.postBrackets += nb;
        hrRun.push(li);
        void lineFn; void Hleg;
      }
    });

    // handrail runs: count end fittings and elbows for consecutive handrail legs
    let runOpen = false;
    hrRun.forEach((li, j) => {
      if (li == null) { if (runOpen) { addPart(sys.handrail.ends === 'cap' ? 'railEndCap' : 'railReturn', 1); runOpen = false; } return; }
      if (!runOpen) { addPart(sys.handrail.ends === 'cap' ? 'railEndCap' : 'railReturn', 1); runOpen = true; }
      else addPart('railElbow', 1);
      if (j === hrRun.length - 1) addPart(sys.handrail.ends === 'cap' ? 'railEndCap' : 'railReturn', 1);
    });
  }
  delete out._hrOnLeg;
  out.missing = missing;
  out.sections = { post, top, bottom, infill, handrail: hrSec };
  for (const m of missing) out.warnings.push(`${m.role} size "${m.key}" is not in the library — ${m.used ? `using ${m.used}` : 'not priced'}.`);

  function hrInfo(i, H, topSec) {
    const sep = sys.handrail.mode === 'all' || sys.handrail.mode === 'stairs';
    return { separate: sep && !!hrSec, height: sys.handrail.height, sec: hrSec, topGraspable: topSec && isRound(topSec) && topSec.a >= 1.25 && topSec.a <= 2.0, topHeight: H, code };
  }
  return out;
}

function tallyLF(out, L, slopeLen, guard) {
  if (!guard) { out.lf.rail += slopeLen; return; }
  if (L.kind === 'stair') out.lf.stair += slopeLen; else if (L.kind === 'ramp') out.lf.ramp += slopeLen; else out.lf.level += slopeLen;
}

function addDim(out, P, i, A, B, L, nW) {
  const off = 14;
  const mid = [(A[0] + B[0]) / 2 - nW[0] * off, (A[1] + B[1]) / 2 - nW[1] * off, (A[2] + B[2]) / 2];
  out.dims.push({ path: P.id, leg: i, a: A, b: B, mid, len: L.len, kind: L.kind, risers: L.risers, nW });
}
