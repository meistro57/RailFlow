// filename: web/js/codecheck.js
// Screening checks against the selected code basis. This is an estimator's
// sanity pass, NOT an engineering design: anchorage, substrate, glass and
// connection design are not checked. Always confirm with the AHJ / engineer.

import { CODE_BASES } from './data/rates.js';
import { sectionModulus, yieldKsi, isRound } from './data/sections.js';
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

  // ---- structural screening ----
  const P = C.concentratedLb, w = C.uniformPlf / 12;
  const post = secMap[sys.post], top = secMap[sys.top];
  const mat = sys.material;
  const ratio = (M, sec) => { const S = sectionModulus(sec); if (!(S > 0)) return null; return (M / S) / (0.6 * yieldKsi(sec, mat) * 1000); };
  const verdict = (r) => (r == null ? 'info' : r <= 0.9 ? 'ok' : r <= 1.0 ? 'warn' : 'fail');
  if (sys.style !== 'frameless' && post) {
    // Screening model (deliberately conservative, see below): each post is
    // treated as a FREE CANTILEVER carrying the full 200 lb concentrated load
    // at the top with lever arm = post height. This is a correct upper bound
    // for END/CORNER posts (which do take the rail reaction); for INTERMEDIATE
    // posts in a continuous top-rail run it is pessimistic, because the rail
    // distributes load into adjacent bays and restrains the post. It will not
    // under-size, but may flag runs that a shared design would carry — a fabric
    // usually sizes end posts from the rail reactions, not P x full height.
    // This is a screening pass, not engineering design; review with the AHJ.
    const Hmax = Math.max(...legs.filter((l) => l.guard && !l.wallRail).map((l) => l.H), sys.handrail.height);
    const arm = Hmax + (sys.mounting === 'side-fascia' ? 10 : 0);
    const r = ratio(P * arm, post);
    add(verdict(r), `Post bending ${r != null ? Math.round(r * 100) + '%' : ''}`, `${post.name} cantilevered ${inch(arm)} under ${P} lb at the top (0.6·Fy allowable).`, 'Structure (screening)');
  }
  if (top && sys.style !== 'frameless') {
    const span = Math.max(...legs.map((l) => l.maxBay || 0));
    if (span > 0) {
      const M = Math.max(P * span / 4, w * span * span / 8);
      const r = ratio(M, top);
      add(verdict(r), `Top rail bending ${r != null ? Math.round(r * 100) + '%' : ''}`, `${top.name} spanning ${inch(span)} between posts.`, 'Structure (screening)');
    }
  }
  const hr = secMap[sys.handrail.section];
  if (hr && (sys.handrail.mode !== 'none' || legs.some((l) => l.wallRail))) {
    const span = Math.max(sys.handrail.bracketSpacing || 48, ...legs.filter((l) => l.hr?.separate && l.kind !== 'level').map((l) => l.maxBay || 0));
    const r = ratio(P * span / 4, hr);
    add(verdict(r), `Handrail bending ${r != null ? Math.round(r * 100) + '%' : ''}`, `${hr.name} spanning ${inch(span)} between brackets.`, 'Structure (screening)');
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
