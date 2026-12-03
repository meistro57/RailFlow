// filename: web/js/codecheck.js
// Screening checks against the selected code basis. This is an estimator's
// sanity pass, NOT an engineering design: anchorage, substrate, glass and
// connection design are not checked. Always confirm with the AHJ / engineer.

import { CODE_BASES } from './data/rates.js';
import { sectionModulus, yieldKsi, isRound, screenable } from './data/sections.js';
import { inch } from './util.js';

export function codeBasis(project) {
  const b = CODE_BASES[project.code.basis] || CODE_BASES.IRC2021;
  return project.code.basis === 'CUSTOM' ? { ...b, ...(project.code.custom || {}) } : b;
}

export function codeCheck(project, lib, model) {
  const C = codeBasis(project), sys = project.system;
  const secMap = Object.fromEntries(lib.sections.map((s) => [s.key, s]));
  const out = [];
  const add = (level, title, detail = '', group = 'Geometry') => out.push({ level, title, detail, group });
  const legs = model.legs;
  if (!legs.length) { add('info', 'No railing runs yet', 'Pick a layout to start.'); return out; }

  // ---- guard heights / openings ----
  let worstH = null, worstGap = null, worstBot = null, missingGuard = [];
  for (const L of legs) {
    if (L.wallRail) continue;
    const name = `${L.path.name}, leg ${L.idx + 1}`;
    const needsGuard = L.drop > C.guardTrigger;
    if (!L.guard) { if (needsGuard) missingGuard.push(name); continue; }
    const req = L.kind === 'level' ? C.guardHeight : C.stairGuardHeight;
    if (L.H < req - 0.01) worstH = { name, have: L.H, req };
    const sphere = L.kind === 'level' ? C.sphere : C.stairSphere;
    if (L.maxGap > sphere + 0.001 && (!worstGap || L.maxGap - sphere > worstGap.over)) worstGap = { name, gap: L.maxGap, sphere, over: L.maxGap - sphere };
    const botLimit = L.kind === 'level' ? C.sphere : C.triangle;
    if (L.bottomOpen > botLimit + 0.001) worstBot = { name, open: L.bottomOpen, lim: botLimit };
  }
  if (missingGuard.length) add('fail', 'Open side over 30" needs a guard', `${missingGuard.join('; ')} is post & handrail only. Switch the stair rail type to full guard.`);
  if (worstH) add('fail', `Guard height below ${inch(worstH.req)}`, `${worstH.name}: ${inch(worstH.have)} measured to top of rail.`);
  else add('ok', 'Guard heights', `Level ${inch(sys.guardHeight)} (min ${inch(C.guardHeight)}), stairs ${inch(sys.stairGuardHeight)} (min ${inch(C.stairGuardHeight)}).`);
  if (worstGap) add('fail', 'Infill opening too wide', `${worstGap.name}: ${inch(worstGap.gap)} clear vs ${inch(worstGap.sphere)} sphere.`);
  else if (sys.style !== 'frameless') add('ok', 'Infill openings', `Max clear ${inch(Math.max(...legs.filter((l) => l.guard).map((l) => l.maxGap || 0), 0))}.`);
  if (model.castInserts) add('info', 'Openings inside castings', 'Cast inserts and balusters are screened by their outline. Confirm with the maker that the openings inside each casting pass the sphere.');
  if (worstBot) add('fail', 'Opening under the bottom rail too big', `${worstBot.name}: ${inch(worstBot.open)} vs ${inch(worstBot.lim)} limit.`);

  // ---- handrails on stairs ----
  const stairLegs = legs.filter((l) => l.kind === 'stair' && (l.risers || 0) >= C.hrRisers);
  if (stairLegs.length) {
    const graspable = stairLegs.filter((l) => l.wallRail || l.hr?.separate || (!l.guard) || (l.hr?.topGraspable && l.H >= C.hrMin && l.H <= C.hrMax));
    if (!graspable.length) add('fail', 'Stairs need a graspable handrail', `${stairLegs[0].risers} risers. Add a handrail (Members step) or use a 1-1/4"–2" round top rail at ${inch(C.hrMin)}–${inch(C.hrMax)}.`);
    else add('ok', 'Stair handrail provided', `${graspable.length} of ${stairLegs.length} stair run(s) have a graspable rail.`);
    const hrH = sys.handrail.height;
    if ((sys.handrail.mode !== 'none' || legs.some((l) => l.wallRail || !l.guard)) && (hrH < C.hrMin || hrH > C.hrMax)) add('fail', 'Handrail height out of range', `${inch(hrH)} — must be ${inch(C.hrMin)} to ${inch(C.hrMax)} above nosings.`);
    const hr = secMap[sys.handrail.section];
    if (hr && (sys.handrail.mode !== 'none' || legs.some((l) => l.wallRail || !l.guard))) {
      if (isRound(hr) && (hr.a < C.hrGripMin || hr.a > C.hrGripMax)) add('warn', 'Handrail grip size', `${hr.name}: ${hr.a}" OD; Type I circular is ${C.hrGripMin}"–${C.hrGripMax}".`, 'Geometry');
      if (!isRound(hr)) add('warn', 'Non-circular handrail', 'Check perimeter 4"–6-1/4" and cross-section ≤ 2-1/4".', 'Geometry');
    }
  }

  // ---- ramps ----
  for (const L of legs.filter((l) => l.kind === 'ramp')) {
    const s = Math.abs(L.slope);
    if (s > C.rampAbsMax + 1e-4) add('fail', 'Ramp too steep', `${(s * 100).toFixed(1)}% exceeds ${(C.rampAbsMax * 100).toFixed(1)}%.`);
    else if (s > C.rampMaxSlope + 1e-4) add('warn', 'Ramp steeper than 1:12', `${(s * 100).toFixed(1)}% — only allowed where 1:12 is not feasible.`);
  }

  // ---- library references ----
  for (const m of model.missing || []) {
    add('fail', `${m.role} size missing from the library`, `"${m.key}" was deleted or renamed. ${m.used ? `Priced and drawn as ${m.used} until you pick a size in Members.` : 'It is not being priced — pick a size in Members.'}`, 'Library');
  }

  // ---- structural screening ----
  // Loads: IRC 2021 Table R301.5 / IBC 2021 1607.9 — 200 lb concentrated load in any
  // direction at any point along the top; IBC adds 50 plf along the top.
  const P = C.concentratedLb, wPlf = C.uniformPlf || 0, w = wPlf / 12; // w in lb/in
  const post = model.sections?.post || secMap[sys.post], top = model.sections?.top || secMap[sys.top];
  const mat = sys.material;
  const spacing = Math.max(0, ...legs.map((l) => l.maxBay || 0)); // widest post spacing, in
  const ratio = (M, sec) => { if (!screenable(sec)) return null; const S = sectionModulus(sec); if (!(S > 0)) return null; return (M / S) / (0.6 * yieldKsi(sec, mat) * 1000); };
  const verdict = (r) => (r == null ? 'info' : r <= 0.9 ? 'ok' : r <= 1.0 ? 'warn' : 'fail');
  // A section the screen can't evaluate (angles, custom shapes without a verified Sx) is
  // reported as NOT EVALUATED — never as a pass.
  const pct = (r) => (r != null ? Math.round(r * 100) + '%' : '— not evaluated');
  const ne = (r, sec) => (r == null ? ` Not evaluated: no reliable section modulus for ${sec.name}; size it from the maker's tables or enter a verified Sx in Libraries › Sections.` : '');
  if (sys.style !== 'frameless' && post) {
    // Each post is screened as a cantilever from its base with the governing top
    // load at the top: max(200 lb, 50 plf x post spacing under IBC). The 200 lb
    // can land directly over any post, so this is the usual guard-post check, not
    // an over-conservative one. A continuous top rail can share some load with the
    // neighbouring posts; we ignore that on purpose. Base plate, anchors and the
    // substrate are not checked. Screening only — confirm with the AHJ / engineer.
    const Hmax = Math.max(...legs.filter((l) => l.guard && !l.wallRail).map((l) => l.H), sys.handrail.height);
    const arm = Hmax + (sys.mounting === 'side-fascia' ? 10 : 0);
    const Ppost = Math.max(P, wPlf * spacing / 12);
    const r = ratio(Ppost * arm, post);
    add(verdict(r), `Post bending ${pct(r)}`, `${post.name}${post.rotated ? ' (rotated)' : ''} as a free cantilever ${inch(arm)} long under ${Math.round(Ppost)} lb at the top${Ppost > P ? ` (${wPlf} plf × ${inch(spacing)} spacing)` : ''}, 0.6·Fy allowable. Conservative: every post, end or intermediate, is checked for the full load with no help from the top rail — the load can land right over any post.${ne(r, post)}`, 'Structure (screening)');
  }
  if (top && sys.style !== 'frameless') {
    if (spacing > 0) {
      const M = Math.max(P * spacing / 4, w * spacing * spacing / 8);
      // A cap rail welded on top bends with the top rail: add their moments of inertia
      // (I = S x depth / 2) about the same vertical axis.
      const cap = sys.cap && sys.cap !== 'none' ? secMap[sys.cap] : null;
      const both = cap && screenable(cap) && screenable(top);
      const sec = both ? (() => { const I = sectionModulus(top) * top.b / 2 + sectionModulus(cap) * cap.b / 2; return { ...top, name: `${top.name} + ${cap.name}`, Sx: I / (Math.max(top.b, cap.b) / 2) }; })() : top;
      const r = ratio(M, sec);
      add(verdict(r), `Top rail bending ${pct(r)}`, `${sec.name}${top.rotated ? ' (rotated)' : ''} simply supported over ${inch(spacing)} between posts${both ? ', cap welded to the rail and bending with it' : ''}.${ne(r, sec)}`, 'Structure (screening)');
    }
  }
  const hr = model.sections?.handrail || secMap[sys.handrail.section];
  if (hr && (sys.handrail.mode !== 'none' || legs.some((l) => l.wallRail))) {
    const span = Math.max(sys.handrail.bracketSpacing || 48, ...legs.filter((l) => l.hr?.separate && l.kind !== 'level').map((l) => l.maxBay || 0));
    const r = ratio(Math.max(P * span / 4, w * span * span / 8), hr);
    add(verdict(r), `Handrail bending ${pct(r)}`, `${hr.name} spanning ${inch(span)} between brackets.${ne(r, hr)}`, 'Structure (screening)');
  }
  if (sys.style === 'cable') {
    const span = Math.max(...legs.map((l) => l.maxBay || 0));
    if (span > 48.5) add('warn', 'Cable post spacing over 4 ft', `${inch(span)} between posts — most cable systems need ≤ 4'-0" or intermediate spacers to hold the 4" sphere.`, 'Structure (screening)');
    add('info', 'Cable end posts', 'End and corner posts take the full cable tension; size them from the cable maker\'s tables.', 'Structure (screening)');
  }
  if (sys.style === 'glass' || sys.style === 'frameless') add('info', 'Glass', 'Safety glazing required. Size glass and shoe from the maker\'s engineering tables.', 'Structure (screening)');
  if (sys.style === 'horizontal') add('info', 'Horizontal infill is climbable', 'The IRC does not prohibit it, but some local codes and HOAs do.', 'Geometry');
  add('info', 'Not checked', 'Anchorage, substrate, welds, and base plates are not checked. Basis: ' + C.name + '. Confirm with the AHJ.', 'Structure (screening)');
  return out;
}

export function checkSummary(list) {
  return { fail: list.filter((c) => c.level === 'fail').length, warn: list.filter((c) => c.level === 'warn').length };
}
