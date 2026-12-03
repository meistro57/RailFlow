// filename: test/dims.test.mjs
// Editing a dimension from the model or plan view (#15): one leg gets a new plan
// length, the run after it moves, and a stale label can't write into the wrong leg.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject, defaultLibrary } from '../js/state.js';
import { resolveLayout, setLegLength } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';

const lib = defaultLibrary();
const run = (p) => { const layout = resolveLayout(p); const m = buildModel(p, lib, layout); return { m, e: estimate(p, lib, m) }; };
const runPath = (legs) => ({ id: 'r1', name: 'Run 1', start: [0, 0, 0], startTerm: 'post', endTerm: 'post', guard: true, type: 'guard', walk: -1, legs });
const custom = (legs) => {
  const p = newProject(lib, 'straight');
  p.layout.mode = 'custom';
  p.layout.custom = { paths: [runPath(legs)], context: [] };
  return p;
};

test('a dimension edit sets the leg length and the model follows it', () => {
  const p = custom([{ kind: 'level', len: 96, heading: 0, rise: 0, walk: -1 }]);
  const before = run(p);
  assert.equal(before.m.dims.length, 1);
  assert.equal(before.m.dims[0].len, 96);
  assert.equal(setLegLength(p, 'r1', 0, 120), true);
  const after = run(p);
  assert.equal(after.m.dims[0].len, 120);
  assert.ok(after.m.lf.level > before.m.lf.level, 'more railing to buy');
  assert.ok(after.e.total > before.e.total, 'and more to pay for');
});

test('legs after the edited one move with the run', () => {
  const p = custom([
    { kind: 'level', len: 60, heading: 0, rise: 0, walk: -1 },
    { kind: 'level', len: 60, heading: 90, rise: 0, walk: -1 },
  ]);
  const before = run(p).m.dims.map((d) => d.mid);
  setLegLength(p, 'r1', 0, 96);
  const after = run(p).m.dims;
  assert.equal(after[0].len, 96);
  assert.equal(after[1].len, 60, 'the second leg keeps its own size');
  assert.ok(after[1].mid[0] - before[1][0] > 30, 'it starts where the first leg now ends');
});

test('a stale or impossible dimension edit changes nothing', () => {
  const p = custom([{ kind: 'level', len: 96, heading: 0, rise: 0, walk: -1 }]);
  assert.equal(setLegLength(p, 'gone', 0, 120), false, 'unknown run');
  assert.equal(setLegLength(p, 'r1', 4, 120), false, 'no such leg');
  assert.equal(setLegLength(p, 'r1', 0, 0), false, 'zero length');
  assert.equal(setLegLength(p, 'r1', 0, -12), false, 'negative length');
  assert.equal(p.layout.custom.paths[0].legs[0].len, 96);
});

test('a template layout is edited by switching it to the runs layout first', () => {
  const p = newProject(lib, 'straight');
  const tplDims = run(p).m.dims.length;
  assert.ok(tplDims > 0);
  p.layout.custom = JSON.parse(JSON.stringify({ paths: [{ ...runPath([{ kind: 'level', len: 120, heading: 0, rise: 0, walk: -1 }]), start: [2, -3, 0] }], context: [] }));
  p.layout.mode = 'custom';
  assert.equal(resolveLayout(p).paths[0].legs[0].len, 120, 'the runs layout drives the model');
  assert.equal(setLegLength(p, 'r1', 0, 144), true);
  assert.equal(run(p).m.dims[0].len, 144);
});
