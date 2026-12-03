// Section catalog, orientation, CSV import and code-basis tests (#2, #4, #7, #8, #9).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject, defaultLibrary, applyCodeBasis, normalizeProject } from '../js/state.js';
import { resolveLayout } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';
import { codeCheck } from '../js/codecheck.js';
import { defaultSections, weightPerFt, sectionModulus, screenable, oriented, isOrientable } from '../js/data/sections.js';
import { sectionsToCSV, planSectionImport, applySectionImport } from '../js/data/sectionsCSV.js';

const secs = Object.fromEntries(defaultSections().map((s) => [s.key, s]));
const run = (p, lib) => { const m = buildModel(p, lib, resolveLayout(p)); return { m, e: estimate(p, lib, m), cc: codeCheck(p, lib, m) }; };
const check = (cc, re) => cc.find((c) => re.test(c.title));

// ---------------------------------------------------------------- #7 / #8 catalog
test('new catalog sizes match published AISC / ASME weights (lb/ft)', () => {
  const EXPECTED = {
    'HSS4x4x1/4': 12.21, 'HSS4x4x1/8': 6.46, 'HSS3x3x1/8': 4.75, 'HSS2.5x2.5x1/8': 3.90,
    'HSS3x2x3/16': 5.59, 'HSS4x2x1/4': 8.81, 'HSS4x3x1/4': 10.51,
    'P1STD': 1.68, 'P1.25XS': 3.00, 'P1.5XS': 3.63, 'P2XS': 5.02, 'P2.5STD': 5.79,
    'L2x2x1/4': 3.19, 'L2x2x3/16': 2.44, 'L1.5x1.5x3/16': 1.80, 'L1x1x1/8': 0.80,
    'SQ1': 3.40, 'RD1': 2.67,
  };
  for (const [k, want] of Object.entries(EXPECTED)) {
    const got = weightPerFt(secs[k]);
    assert.ok(Math.abs(got - want) / want < 0.03, `${k}: ${got.toFixed(3)} vs ${want}`);
  }
});

test('1x1 tube is offered in 16 / 14 / 11 ga, including for posts and gate frames', () => {
  const ones = Object.values(secs).filter((s) => s.shape === 'rect' && s.a === 1 && s.b === 1);
  assert.deepEqual(ones.map((s) => s.t).sort(), [0.065, 0.083, 0.12]);
  assert.ok(ones.some((s) => s.uses.includes('post')));
  assert.ok(ones.some((s) => s.uses.includes('frame')));
});

test('section keys are unique and every section has a family', () => {
  const all = defaultSections();
  assert.equal(new Set(all.map((s) => s.key)).size, all.length);
  for (const s of all) assert.ok(s.family, s.key);
});

test('nominal pipe size is distinct from actual OD', () => {
  assert.equal(secs['P1.5STD'].a, 1.9);
  assert.equal(secs['P1.5STD'].family, 'pipe');
  assert.equal(secs['T1.5x065'].a, 1.5);
  assert.equal(secs['T1.5x065'].family, 'rtube');
});

test('angles are not screened unless a verified Sx is entered', () => {
  const L = secs['L2x2x1/4'];
  assert.equal(screenable(L), false);
  assert.equal(screenable({ ...L, Sx: 0.35 }), true);
  assert.equal(sectionModulus({ ...L, Sx: 0.35 }), 0.35);
});

// ---------------------------------------------------------------- #8 orientation
test('rotating a rectangular post swaps face and depth in geometry and screening, not the BOM', () => {
  const lib = defaultLibrary();
  const p = newProject(lib, 'deck');
  p.system.post = 'HSS3x2x3/16';
  const a = run(p, lib);
  p.system.orient.post = 'rot';
  const b = run(p, lib);
  const pa = a.m.members.find((m) => m.role === 'post'), pb = b.m.members.find((m) => m.role === 'post');
  assert.equal(pa.w, 2); assert.equal(pa.d, 3);
  assert.equal(pb.w, 3); assert.equal(pb.d, 2);
  const ra = parseInt(check(a.cc, /^Post bending/).title.match(/\d+/)[0]), rb = parseInt(check(b.cc, /^Post bending/).title.match(/\d+/)[0]);
  assert.ok(rb > ra, `weak axis out of plane should screen worse (${ra}% → ${rb}%)`);
  assert.deepEqual(Object.keys(a.m.bom.linear).sort(), Object.keys(b.m.bom.linear).sort());
  // same stick, same lb/ft — only the clear bay length shifts with the post face width
  assert.ok(Math.abs(a.e.total - b.e.total) / a.e.total < 0.02, 'orientation barely moves the price');
});

test('square and round sections are not orientable', () => {
  assert.equal(isOrientable(secs['HSS2x2x1/8']), false);
  assert.equal(isOrientable(secs['P1.5STD']), false);
  assert.equal(isOrientable(secs['FB1/4x1.5']), true);
  assert.equal(oriented(secs['HSS2x2x1/8'], 'rot'), secs['HSS2x2x1/8']);
});

test('old projects without an orient block still load and draw', () => {
  const lib = defaultLibrary();
  const p = newProject(lib, 'stoop'); delete p.system.orient;
  const q = normalizeProject(JSON.parse(JSON.stringify(p)), lib);
  assert.equal(q.system.orient.post, 'std');
  assert.ok(run(q, lib).e.total > 0);
});

// ---------------------------------------------------------------- #4 screening
test('an angle top rail reports "not evaluated" instead of a pass', () => {
  const lib = defaultLibrary();
  const p = newProject(lib, 'deck'); p.system.top = 'L2x2x1/4';
  const c = check(run(p, lib).cc, /^Top rail bending/);
  assert.equal(c.level, 'info');
  assert.match(c.title, /not evaluated/);
});

test('post screen states the conservative free-cantilever assumption', () => {
  const lib = defaultLibrary();
  const c = check(run(newProject(lib, 'deck'), lib).cc, /^Post bending/);
  assert.match(c.detail, /free cantilever/);
});

// ---------------------------------------------------------------- #2 code basis
test('new IRC project defaults to the 34" stair guard minimum', () => {
  const p = newProject(defaultLibrary(), 'stoop');
  assert.equal(p.system.stairGuardHeight, 34);
  assert.equal(p.system.guardHeight, 36);
});

test('switching code basis follows defaults but keeps user overrides', () => {
  const p = newProject(defaultLibrary(), 'stoop');
  applyCodeBasis(p, 'IBC2021', 'IRC2021');
  assert.equal(p.system.guardHeight, 42); assert.equal(p.system.stairGuardHeight, 42);
  applyCodeBasis(p, 'IRC2021', 'IBC2021');
  assert.equal(p.system.guardHeight, 36); assert.equal(p.system.stairGuardHeight, 34);
  p.system.stairGuardHeight = 38; // user override
  applyCodeBasis(p, 'IBC2021', 'IRC2021');
  assert.equal(p.system.stairGuardHeight, 42, 'raised to the IBC minimum');
  p.system.guardHeight = 44; // override above IBC
  applyCodeBasis(p, 'IRC2021', 'IBC2021');
  assert.equal(p.system.guardHeight, 44, 'override kept');
});

// ---------------------------------------------------------------- #9 CSV import
const HEAD = 'key,name,family,shape,a,b,t,uses,stockFt,costPerFt,wtPerFt,Sx,source';

test('export → import round trip is a no-op', () => {
  const lib = defaultLibrary();
  const plan = planSectionImport(lib.sections, sectionsToCSV(lib.sections));
  assert.equal(plan.headerError, null);
  assert.deepEqual(plan.errors, []);
  assert.ok(plan.rows.every((r) => r.action === 'unchanged'), plan.rows.filter((r) => r.action !== 'unchanged').map((r) => `${r.key}: ${r.changes}`).join('; '));
});

test('round trip of custom and verified values preserves ids and values', () => {
  const lib = defaultLibrary();
  const csv = `${HEAD}\nSHOP_1x1x18,1 x 1 x 18ga tube,mtube,rect,1,1,0.049,picket;hbar,20,1.85,0.62,,Shop rack sheet`;
  const first = applySectionImport(lib.sections, planSectionImport(lib.sections, csv)).sections;
  const again = planSectionImport(first, sectionsToCSV(first));
  assert.ok(again.rows.every((r) => r.action === 'unchanged'));
  const s = first.find((x) => x.key === 'SHOP_1x1x18');
  assert.equal(s.t, 0.049); assert.equal(s.wtPerFt, 0.62); assert.equal(s.costPerFt, 1.85); assert.deepEqual(s.uses, ['picket', 'hbar']);
});

test('importing a size, using it in a bid, changes geometry and price', () => {
  const lib = defaultLibrary();
  const csv = `${HEAD}\nSHOP_1x1x1/8,1 x 1 x 1/8 tube,mtube,rect,1,1,0.125,picket;hbar;rail,24,,,,`;
  lib.sections = applySectionImport(lib.sections, planSectionImport(lib.sections, csv)).sections;
  const p = newProject(lib, 'stoop');
  const before = run(p, lib);
  p.system.infill = 'SHOP_1x1x1/8';
  const after = run(p, lib);
  assert.ok(after.m.bom.linear['SHOP_1x1x1/8'], 'priced under its own key');
  assert.equal(after.m.members.find((m) => m.role === 'picket' || m.role === 'infill')?.w ?? 1, 1);
  assert.notEqual(Math.round(after.e.total), Math.round(before.e.total));
});

test('invalid rows are reported and nothing else is touched', () => {
  const lib = defaultLibrary();
  const csv = [HEAD,
    'BAD1,Too thick,mtube,rect,1,1,0.6,post,24,,,,',
    'BAD2,No wall,mtube,rect,1,1,,post,24,,,,',
    'BAD3,Bad use,mtube,rect,1,1,0.065,ladder,24,,,,',
    'BAD4,Bad shape,mtube,hexagon,1,1,0.065,post,24,,,,',
    'BAD5,Metric?,bar,flat,40,6,,hbar,20,,,,',
    'OK1,Good one,bar,flat,1.25,0.25,,picket,20,,,,'].join('\n');
  const plan = planSectionImport(lib.sections, csv);
  assert.deepEqual([...new Set(plan.errors.map((e) => e.key))].sort(), ['BAD1', 'BAD2', 'BAD3', 'BAD4', 'BAD5']);
  assert.equal(plan.rows.length, 1);
  const r = applySectionImport(lib.sections, plan);
  assert.equal(r.sections.length, lib.sections.length + 1);
  assert.equal(r.rejected, 5);
});

test('duplicates in a file are rejected; existing custom rows update; built-in geometry is locked', () => {
  const lib = defaultLibrary();
  const add = `${HEAD}\nC1,Custom one,mtube,rect,1,1,0.065,picket,24,,,,\nC1,Custom one again,mtube,rect,1,1,0.083,picket,24,,,,`;
  const p1 = planSectionImport(lib.sections, add);
  assert.equal(p1.rows.length, 1); assert.match(p1.errors[0].msg, /duplicate/);
  const lib2 = applySectionImport(lib.sections, p1).sections;
  const upd = planSectionImport(lib2, `${HEAD}\nC1,Custom one,mtube,rect,1,1,0.083,picket,24,,,,`);
  assert.equal(upd.rows[0].action, 'update'); assert.deepEqual(upd.rows[0].changes, ['t']);
  const builtin = planSectionImport(lib2, `${HEAD}\nHSS2x2x1/8,HSS 2 x 2 x 1/8,tube,rect,2,2,0.25,post;rail,24,,,,`);
  assert.equal(builtin.rows.length, 0); assert.match(builtin.errors[0].msg, /built-in/);
  const price = planSectionImport(lib2, `${HEAD}\nHSS2x2x1/8,HSS 2 x 2 x 1/8,tube,rect,2,2,0.125,post;rail,24,4.25,3.02,,Mill sheet`);
  assert.equal(price.rows[0].action, 'update');
  assert.deepEqual(price.rows[0].changes.sort(), ['costPerFt', 'source', 'wtPerFt']);
});

test('header problems are caught before any row is read', () => {
  assert.match(planSectionImport([], 'foo,bar\n1,2').headerError, /Missing column/);
  assert.match(planSectionImport([], '').headerError, /empty/);
});

test('a bid keeps working after its custom section is removed from the library', () => {
  const lib = defaultLibrary();
  lib.sections = applySectionImport(lib.sections, planSectionImport(lib.sections, `${HEAD}\nC9,Shop post,mtube,rect,2,2,0.12,post,24,,,,`)).sections;
  const p = newProject(lib, 'deck'); p.system.post = 'C9';
  assert.ok(run(p, lib).m.bom.linear.C9);
  lib.sections = lib.sections.filter((s) => s.key !== 'C9');
  const { m, cc } = run(p, lib);
  assert.ok(m.missing.some((x) => x.key === 'C9'));
  assert.ok(cc.some((c) => /missing from the library/.test(c.title)));
});
