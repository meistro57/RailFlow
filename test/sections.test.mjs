// #3 test harness — section weight + section modulus vs published AISC values.
// Node:  node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultSections, weightPerFt, sectionModulus } from '../js/data/sections.js';

const secs = Object.fromEntries(defaultSections().map((s) => [s.key, s]));

// Published AISC / manufacturer nominal weights (lb/ft). Sources: AISC HSS,
// ASME pipe, standard solid bar + flat bar tables. Tolerances: nominal-wall
// method is expected within a few percent.
const EXPECTED = {
  'HSS2x2x1/8':   3.10,
  'HSS2x2x1/4':   5.41,
  'HSS3x3x3/16':  7.11,
  'P1.25STD':     2.27,
  'P1.5STD':      2.72,
  'P2STD':        3.65,   // ASME B36.10 2" sch40: 2.375 OD x .154
  'SQ1/2':        0.851,  // 0.5^2 x 3.4025
  'RD1/2':        0.668,  // pi/4 x 0.25 x 3.4025
  'FB1/4x1.5':    1.275,  // 1.5 x .25 x 3.4025
};
const TOL = 0.06; // 6%

test('computed section weights match published AISC values within tolerance', () => {
  for (const [key, want] of Object.entries(EXPECTED)) {
    const s = secs[key];
    assert.ok(s, `section ${key} exists`);
    const got = weightPerFt(s, 'steel');
    const err = Math.abs(got - want) / want;
    assert.ok(
      err <= TOL,
      `${key}: computed ${got.toFixed(3)} vs AISC ${want} (${(err * 100).toFixed(1)}% off)`
    );
  }
});

test('aluminum and stainless scale by material density', () => {
  const s = secs['HSS2x2x1/8'];
  const steel = weightPerFt(s, 'steel');
  assert.ok(Math.abs(weightPerFt(s, 'aluminum') - steel * 0.344) < 0.01, 'aluminum = steel x 0.344');
  assert.ok(Math.abs(weightPerFt(s, 'stainless') - steel * 1.02) < 0.01, 'stainless = steel x 1.02');
});

test('section modulus is positive and finite for all structural shapes', () => {
  for (const s of defaultSections()) {
    const S = sectionModulus(s);
    assert.ok(Number.isFinite(S), `${s.key} modulus finite`);
    assert.ok(S >= 0, `${s.key} modulus non-negative`);
  }
});

test('HSS 2x2x1/8 section modulus matches AISC ~0.55-0.58 in3', () => {
  const S = sectionModulus(secs['HSS2x2x1/8']);
  assert.ok(S > 0.5 && S < 0.65, `2x2x1/8 S = ${S.toFixed(4)} (expect ~0.55-0.65)`);
});