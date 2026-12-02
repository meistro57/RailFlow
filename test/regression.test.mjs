// filename: test/regression.test.mjs
// Regression tests for bugs found in review (PR: restore server + review fixes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { newProject, defaultLibrary } from '../js/state.js';
import { resolveLayout, TEMPLATES } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';
import { codeCheck, checkSummary } from '../js/codecheck.js';
import { parseLen } from '../js/util.js';
import { defaultCatalog, catalogToCSV, mergeCatalogCSV } from '../js/data/catalog.js';

const lib = defaultLibrary();
const run = (p) => { const m = buildModel(p, lib, resolveLayout(p)); return { m, e: estimate(p, lib, m), cc: codeCheck(p, lib, m) }; };

test('every template passes the code check on its defaults', () => {
  for (const t of Object.keys(TEMPLATES).filter((k) => k !== 'custom')) {
    const { cc } = run(newProject(lib, t));
    const fails = cc.filter((c) => c.level === 'fail').map((c) => c.title);
    assert.deepEqual(fails, [], `${t} defaults should not fail`);
  }
});

test('IBC post check includes 50 plf x post spacing when it beats 200 lb', () => {
  const p = newProject(lib, 'deck');
  p.code.basis = 'IBC2021'; p.system.guardHeight = 42; p.system.stairGuardHeight = 42;
  p.system.postSpacing = 72; // 6 ft bays -> 300 lb > 200 lb
  const { cc, m } = run(p);
  const spacing = Math.max(...m.legs.map((l) => l.maxBay || 0));
  const post = cc.find((c) => c.title.startsWith('Post bending'));
  assert.ok(spacing > 48, 'bays wider than 4 ft');
  assert.match(post.detail, new RegExp(`under ${Math.round(50 * spacing / 12)} lb`), post.detail);
  // IRC has no uniform load: stays at 200 lb
  const irc = run(newProject(lib, 'deck')).cc.find((c) => c.title.startsWith('Post bending'));
  assert.match(irc.detail, /under 200 lb/);
});

test('a bid pointing at a deleted section is flagged, not silently dropped', () => {
  const p = newProject(lib, 'deck');
  const before = run(p);
  p.system.post = 'C_deleted_custom_section';
  const after = run(p);
  assert.equal(after.m.counts.posts, before.m.counts.posts, 'posts still drawn and counted');
  assert.ok(Math.abs(after.e.total - before.e.total) < 0.01, 'priced with the style default post');
  assert.ok(after.m.warnings.some((w) => w.includes('C_deleted_custom_section')), 'warning in the model');
  const miss = after.cc.find((c) => c.group === 'Library');
  assert.equal(miss?.level, 'fail', 'code check fails loudly');
  assert.ok(checkSummary(after.cc).fail >= 1);
});

test('parseLen handles the dash feet-inch forms used on shop drawings', () => {
  const cases = { '12-6': 150, '12-6"': 150, '12-6 1/2': 150.5, '12-6-1/2': 150.5, '12-6-1/2"': 150.5, '6-1/2': 6.5, '6-1/2"': 6.5, "12'-6-1/2\"": 150.5, '-2-6': -30 };
  for (const [s, want] of Object.entries(cases)) assert.equal(parseLen(s), want, s);
});

test('parts CSV import keeps inch marks and round-trips the catalog', () => {
  const csv = 'mfr,role,partNo,name,unit,price\n'
    + 'R&B Wagner,wallBracket,X1,"Wall bracket, 1-1/2"" pipe",ea,24.50\n'
    + 'Shop / generic,anchor,,Loose 1/2" anchor,ea,$2.10\n'
    + 'Nobody,notARole,,x,ea,1\n';
  const r = mergeCatalogCSV(defaultCatalog(), csv);
  assert.deepEqual([r.added, r.updated, r.skipped], [2, 0, 1]);
  const names = r.catalog.slice(-2).map((p) => [p.name, p.price]);
  assert.deepEqual(names, [['Wall bracket, 1-1/2" pipe', 24.5], ['Loose 1/2" anchor', 2.1]]);
  const cat = defaultCatalog();
  const back = mergeCatalogCSV(cat, catalogToCSV(cat));
  assert.deepEqual([back.added, back.updated, back.skipped], [0, cat.length, 0]);
  assert.deepEqual(back.catalog.map((p) => [p.id, p.name, p.price]), cat.map((p) => [p.id, p.name, p.price]));
});
