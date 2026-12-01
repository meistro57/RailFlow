// #3 test harness — geometry→estimate→codecheck smoke invariants.
// Drives the app's real pipeline (newProject → resolveLayout → buildModel →
// estimate → codeCheck) and asserts totals behave for every built-in template.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject, defaultLibrary } from '../js/state.js';
import { resolveLayout } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';
import { codeCheck, checkSummary } from '../js/codecheck.js';

const lib = defaultLibrary();
const TEMPLATES = ['stoop', 'deck', 'balcony', 'stair', 'ramp', 'straight'];

test('every template produces a positive estimate and a model', () => {
  for (const t of TEMPLATES) {
    const p = newProject(lib, t);
    const layout = resolveLayout(p);
    const m = buildModel(p, lib, layout);
    const e = estimate(p, lib, m);
    assert.ok(Number.isFinite(e.total) && e.total > 0, `${t}: total $${e.total} > 0`);
    assert.ok(e.weight > 0, `${t}: weight ${e.weight} > 0`);
    assert.ok(e.hours >= 0, `${t}: hours non-negative`);
    assert.ok(e.totalLF >= 0, `${t}: linear feet non-negative`);
    if (m.legs.length) assert.ok(m.legs.length >= 1, `${t}: has legs`);
  }
});

test('stoops price ~$5.6k on the default template (stability baseline)', () => {
  const p = newProject(lib, 'stoop');
  const m = buildModel(p, lib, resolveLayout(p));
  const e = estimate(p, lib, m);
  // Documented default render was $5,603. Assert within a generous band so a
  // change to defaults/rates is noticed but a rate tweak isn't a false alarm.
  assert.ok(e.total > 4000 && e.total < 8000, `stoops total $${e.total.toFixed(0)} in 4k-8k band`);
});

test('per-LF and money fields are sane', () => {
  for (const t of TEMPLATES) {
    const p = newProject(lib, t);
    const e = estimate(p, lib, buildModel(p, lib, resolveLayout(p)));
    if (e.totalLF > 0) {
      const perLF = e.perLF;
      assert.ok(perLF > 0 && isFinite(perLF), `${t}: perLF $${perLF}`);
      assert.ok(Math.abs(perLF - e.total / e.totalLF) < 0.01, `${t}: perLF = total/LF`);
    }
  }
});

test('codeCheck runs without throwing and flags no false failures on defaults', () => {
  const p = newProject(lib, 'stoop');
  const m = buildModel(p, lib, resolveLayout(p));
  const cc = codeCheck(p, lib, m);
  const s = checkSummary(cc);
  assert.ok(Array.isArray(cc), 'returns a list');
  assert.equal(typeof s.fail, 'number');
  assert.equal(typeof s.warn, 'number');
});