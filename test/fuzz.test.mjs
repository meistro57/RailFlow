// filename: test/fuzz.test.mjs
// Property test: 1,500 random questionnaires across every template, style, look-book design,
// mounting, material, code basis and handrail mode (plus random gates).
// Every run must price to finite numbers with no inverted posts and no throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TEMPLATES, resolveLayout } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';
import { codeCheck } from '../js/codecheck.js';
import { defaultLibrary, newProject, applyStyle, applyLook, STYLES } from '../js/state.js';
import { LOOK_KEYS } from '../js/data/looks.js';

const RUNS = 1500;
const lib = defaultLibrary();
let seed = 7; // fixed seed: failures are reproducible
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const pick = (a) => a[Math.floor(rnd() * a.length)];

test(`${RUNS} random questionnaires price cleanly`, () => {
  const problems = [];
  for (let i = 0; i < RUNS; i++) {
    const t = pick(Object.keys(TEMPLATES).filter((k) => k !== 'custom'));
    const p = newProject(lib, t);
    applyStyle(p.system, pick(Object.keys(STYLES)));
    if (rnd() > 0.6) applyLook(p.system, pick(LOOK_KEYS));
    p.system.mounting = pick(['top-plate', 'side-fascia', 'core-drilled', 'embedded']);
    p.system.handrail.mode = pick(['none', 'stairs', 'all']);
    p.system.postTops = pick(['under', 'above']);
    p.system.material = pick(['steel', 'stainless', 'aluminum']);
    p.code.basis = pick(['IRC2021', 'IBC2021']);
    const prm = { ...TEMPLATES[t].defaults };
    for (const q of TEMPLATES[t].questions) {
      if (q.type === 'len' || q.type === 'int') { const v = q.min + rnd() * (Math.min(q.max, q.min + 400) - q.min); prm[q.key] = q.type === 'int' ? Math.round(v) : Math.round(v * 8) / 8; }
      else if (q.type === 'seg') prm[q.key] = pick(q.options)[0];
      else if (q.type === 'toggle') prm[q.key] = rnd() > 0.3;
    }
    p.layout.params[t] = prm;
    const tag = `run ${i}: ${t}/${p.system.style}${p.system.look ? `:${p.system.look}` : ''}/${p.system.mounting}`;
    try {
      const L = resolveLayout(p);
      const lv = buildModel(p, lib, L).legs.filter((l) => l.kind === 'level' && l.guard && !l.wallRail);
      if (lv.length && rnd() > 0.5) { const g = pick(lv); p.gates.push({ id: 'g', pathId: g.path.id, leg: g.idx, offset: rnd() * g.len, width: 30 + rnd() * 30, hinge: 'start', swing: 'in', selfClosing: rnd() > 0.5 }); }
      const m = buildModel(p, lib, L);
      const e = estimate(p, lib, m);
      codeCheck(p, lib, m);
      const nums = [e.total, e.weight, e.area, e.labor.fabHrs, e.labor.installHrs, ...m.members.flatMap((x) => [...x.a, ...x.b, x.w, x.d]), ...m.panels.flatMap((x) => x.pts.flat())];
      if (nums.some((v) => !Number.isFinite(v))) problems.push(`${tag}: non-finite number`);
      if (e.total < 0) problems.push(`${tag}: negative total`);
      if (m.members.some((x) => x.role === 'post' && x.b[2] < x.a[2])) problems.push(`${tag}: inverted post`);
    } catch (err) { problems.push(`${tag}: threw ${err.message}`); }
  }
  assert.deepEqual(problems.slice(0, 10), [], `${problems.length} of ${RUNS} runs had problems`);
});
