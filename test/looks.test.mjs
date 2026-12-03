// filename: test/looks.test.mjs
// The look book (js/data/looks.js + js/ornament.js): every design builds, prices and
// screens on every template, takes off what it draws, and stays generic.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { newProject, defaultLibrary, applyLook, applyStyle, normalizeProject } from '../js/state.js';
import { resolveLayout } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate, compareLooks, resolvePart } from '../js/estimate.js';
import { codeCheck } from '../js/codecheck.js';
import { LOOKS, LOOK_KEYS } from '../js/data/looks.js';
import { largestOpening } from '../js/ornament.js';

const lib = defaultLibrary();
const TEMPLATES = ['stoop', 'deck', 'balcony', 'stair', 'ramp', 'straight'];
const run = (p) => { const m = buildModel(p, lib, resolveLayout(p)); return { m, e: estimate(p, lib, m), cc: codeCheck(p, lib, m) }; };
const ibc42 = (t) => { const p = newProject(lib, t); p.code.basis = 'IBC2021'; p.system.guardHeight = 42; p.system.stairGuardHeight = 42; return p; };

test('there are 22 looks, numbered 1-22, each with a name, blurb and spec', () => {
  assert.equal(LOOK_KEYS.length, 22);
  assert.deepEqual(LOOK_KEYS.map((k) => LOOKS[k].no), Array.from({ length: 22 }, (_, i) => i + 1));
  for (const k of LOOK_KEYS) { const L = LOOKS[k]; assert.ok(L.name && L.blurb && L.spec.length, k); assert.ok(lib.sections.some((s) => s.key === L.infill), `${k}: infill ${L.infill} is a library section`); }
});

test('every look prices to finite numbers with no throws on every template', () => {
  for (const t of TEMPLATES) for (const k of LOOK_KEYS) {
    const p = ibc42(t); applyLook(p.system, k);
    const { m, e } = run(p);
    assert.ok(Number.isFinite(e.total) && e.total > 0, `${t}/${k}: total ${e.total}`);
    const nums = m.members.flatMap((x) => [...x.a, ...x.b, x.w, x.d]);
    assert.ok(nums.every(Number.isFinite), `${t}/${k}: finite geometry`);
    assert.ok(m.legs.filter((l) => l.guard).every((l) => Number.isFinite(l.maxGap)), `${t}/${k}: finite opening`);
  }
});

test('a look takes off what it draws', () => {
  const expect = {
    frontFence: { stock: ['FB1/4x1/2'], orn: ['ring', 'rung'] },
    roundArch: { stock: ['RD1/2'], parts: ['ornKnuckle'], orn: ['arch'] },
    ringBand: { stock: ['FB1/4x1/2', 'SQ1/2'], parts: ['ornSpear', 'ornBasket'], orn: ['ring'] },
    quatrefoilBand: { parts: ['ornQuatrefoil', 'ornCollar'] },
    doubleBand: { orn: ['rolled', 'shortPicket'] },
    racetrackLoop: { stock: ['FB1/4x1/2'], orn: ['loop'] },
    fleurInsert: { parts: ['ornPanel'] },
    forgedSpindle: { parts: ['ornBaluster'] },
    twistedPicket: { orn: ['twist'] },
    scrollFrieze: { stock: ['FB1/4x1/2'], parts: ['ornKnuckle'], orn: ['scroll'] },
    bellyBaluster: { stock: ['FB1/2x1'], orn: ['belly'] },
    quatrefoilFrieze: { stock: ['FB1/4x1/2'], orn: ['quatrefoil'] },
  };
  for (const [k, x] of Object.entries(expect)) {
    const p = ibc42('balcony'); applyLook(p.system, k);
    const { m, e } = run(p);
    for (const key of x.stock || []) assert.ok(m.bom.linear[key]?.inches > 0, `${k}: ${key} in the stock list`);
    for (const role of x.parts || []) assert.ok(m.bom.parts[role] > 0, `${k}: ${role} in the parts list`);
    for (const kind of x.orn || []) assert.ok(m.counts.orn[kind] > 0, `${k}: ${kind} counted for shop hours`);
    assert.ok(m.bom.linear['CAP2.25']?.inches > 0, `${k}: cap rail taken off`);
    assert.ok(e.labor.fab.ornaments >= 0);
  }
});

test('ornament hours come from Labor & rates and move the price', () => {
  const p = ibc42('balcony'); applyLook(p.system, 'frontFence');
  const a = run(p).e;
  const lib2 = defaultLibrary(); lib2.rates.production.fabOrn.ring *= 4;
  const b = estimate(p, lib2, buildModel(p, lib2, resolveLayout(p)));
  assert.ok(b.labor.fab.ornaments > a.labor.fab.ornaments && b.total > a.total);
});

test('the look picks the right casting (cast vs ring vs forged knuckle, fleur vs scroll panel)', () => {
  const pick = (k, role) => { const p = ibc42('balcony'); applyLook(p.system, k); return resolvePart(p, lib, role).name; };
  assert.match(pick('roundArch', 'ornKnuckle'), /cast knuckle/i);
  assert.match(pick('lancetArch', 'ornKnuckle'), /ring knuckle/i);
  assert.match(pick('knucklePicket', 'ornKnuckle'), /forged/i);
  assert.match(pick('fleurInsert', 'ornPanel'), /fleur/i);
  assert.match(pick('scrollPanel', 'ornPanel'), /scroll panel/i);
  assert.match(pick('scrollBaluster', 'ornBaluster'), /s-scroll/i);
});

test('cap rail: guard height is to the top of the cap and the top rail sits under it', () => {
  const p = ibc42('balcony'); applyLook(p.system, 'plainPicket');
  const { m } = run(p);
  const cap = m.members.filter((x) => x.role === 'cap'), top = m.members.filter((x) => x.role === 'top');
  assert.ok(cap.length && top.length);
  const L = m.legs.find((l) => l.kind === 'level' && l.guard);
  const capTop = Math.max(...cap.map((x) => x.a[2] + x.d / 2)) - L.A[2];
  assert.ok(Math.abs(capTop - 42) < 0.01, `cap top at ${capTop}`);
  assert.ok(Math.max(...top.map((x) => x.a[2])) < Math.min(...cap.map((x) => x.a[2])), 'top rail under the cap');
});

test('cap rail is screened with the top rail it is welded to', () => {
  const p = ibc42('balcony'); applyLook(p.system, 'plainPicket');
  const withCap = run(p).cc.find((c) => /Top rail bending/.test(c.title));
  p.system.cap = 'none';
  const bare = run(p).cc.find((c) => /Top rail bending/.test(c.title));
  const pc = (c) => +c.title.match(/(\d+)%/)[1];
  assert.ok(pc(withCap) < pc(bare), `cap helps: ${withCap.title} vs ${bare.title}`);
  assert.equal(withCap.level, 'ok');
});

test('openings: plain pickets report their clear gap; the ring band upper zone is flagged', () => {
  const p = ibc42('balcony'); applyLook(p.system, 'plainPicket');
  const plain = Math.max(...run(p).m.legs.filter((l) => l.guard).map((l) => l.maxGap));
  assert.ok(plain > 3.5 && plain < 4, `plain ${plain}`);
  applyLook(p.system, 'ringBand');
  const { cc } = run(p);
  assert.ok(cc.some((c) => c.level === 'fail' && /opening too wide/i.test(c.title)), 'ring band upper zone is over 4"');
  for (const k of LOOK_KEYS.filter((x) => x !== 'ringBand')) {
    applyLook(p.system, k);
    const f = run(p).cc.find((c) => /opening too wide/i.test(c.title));
    assert.ok(!f, `${k}: ${f?.detail}`);
  }
});

test('largest opening needs a full sphere of height, and castings block by their outline', () => {
  // two bars 6" apart with a rung every 3": wide but never 4" tall
  const prim = [[0, 0, 0, 40, 0.25], [6.5, 0, 6.5, 40, 0.25], ...Array.from({ length: 13 }, (_, i) => [0, 3 * i + 1, 6.5, 3 * i + 1, 0.125])];
  assert.ok(largestOpening(prim, 0, 6.5, 0, 40, 4) < 4);
  assert.ok(largestOpening(prim.slice(0, 2), 0, 6.5, 0, 40, 4) > 5.9);
  assert.ok(largestOpening(prim.slice(0, 2), 0, 6.5, 0, 40, 4, [[1, 5.5, 0, 40]]) < 1);
});

test('picking a base style clears the look; a look survives member edits', () => {
  const p = ibc42('deck'); applyLook(p.system, 'roundArch');
  assert.equal(p.system.style, 'ornamental'); assert.equal(p.system.cap, 'CAP2.25');
  p.system.post = 'HSS2.5x2.5x3/16';
  assert.equal(run(p).m.members.filter((x) => x.role === 'orn').length > 0, true);
  applyStyle(p.system, 'cable');
  assert.equal(p.system.look, ''); assert.equal(p.system.cap, 'none');
});

test('old bids without look / cap load and price as before', () => {
  const p = newProject(lib, 'stoop');
  const before = run(p).e.total;
  const old = JSON.parse(JSON.stringify(p)); delete old.system.look; delete old.system.cap;
  const q = normalizeProject(old, lib);
  assert.equal(q.system.look, ''); assert.equal(q.system.cap, 'none');
  assert.ok(Math.abs(run(q).e.total - before) < 0.005);
});

test('compareLooks prices the open bid exactly for its own look', () => {
  const p = ibc42('balcony'); applyLook(p.system, 'lozenge');
  const rows = compareLooks(p, lib, resolveLayout);
  assert.equal(rows.length, 22);
  assert.ok(Math.abs(rows.find((r) => r.look === 'lozenge').total - run(p).e.total) < 0.005);
});

test('no shop or client names in the shipped files', () => {
  const files = [];
  const walk = (d) => { for (const f of readdirSync(d)) { const q = join(d, f); if (statSync(q).isDirectory()) { if (!['vendor', 'fonts', 'node_modules', '.git', 'private'].includes(f)) walk(q); } else if (/\.(js|mjs|json|md|html|css|go|svg)$/.test(f)) files.push(q); } };
  walk(new URL('..', import.meta.url).pathname);
  const needle = new RegExp(['\\bad' + 'ams\\b', 'imagin' + 'ation dev'].join('|'), 'i'); // built so this file doesn't match itself
  const bad = files.filter((f) => needle.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});
