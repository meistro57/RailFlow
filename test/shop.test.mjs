// Settings, pricing method and private-data import (shop packs, steel shapes DB).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newProject, defaultLibrary, normalizeLibrary } from '../js/state.js';
import { resolveLayout } from '../js/templates.js';
import { buildModel } from '../js/geometry.js';
import { estimate } from '../js/estimate.js';
import { weightPerFt, fitsMaterial, rateKey } from '../js/data/sections.js';
import { detectImport, steelRowToSection, steelDbToRecords, planSteelDb, applyShopPack, libraryToShopPack, baseDiff, resetToBase, isImportedSection } from '../js/data/shopImport.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const EX_PACK = json('templates/shop-pack.example.json');
const EX_DB = json('templates/steel-db.example.json');
const price = (p, lib) => { const m = buildModel(p, lib, resolveLayout(p)); return estimate(p, lib, m); };

test('detects shop packs, steel databases and library backups', () => {
  assert.equal(detectImport(EX_PACK), 'shop-pack');
  assert.equal(detectImport(EX_DB), 'steel-db');
  assert.equal(detectImport(defaultLibrary()), 'library');
  assert.equal(detectImport({ hello: 1 }), null);
  assert.equal(detectImport([]), null);
});

test('steel DB rows convert with verified weight, material, grade and stock length', () => {
  const tube = steelRowToSection(EX_DB[0]).section;
  assert.equal(tube.shape, 'rect'); assert.equal(tube.family, 'mtube'); assert.equal(tube.wtPerFt, 1.0);
  assert.equal(tube.mat, 'steel'); assert.equal(tube.grade, 'A513'); assert.equal(tube.stockFt, 24);
  assert.ok(tube.uses.includes('picket'));
  const hss = steelRowToSection(EX_DB[1]).section;
  assert.equal(hss.family, 'tube'); assert.equal(hss.a, 2); assert.equal(hss.b, 3, 'rect tube on edge: deep side out of plane');
  const pipe = steelRowToSection(EX_DB[2]).section;
  assert.equal(pipe.family, 'pipe'); assert.equal(pipe.stockFt, 21); assert.ok(pipe.uses.includes('handrail'));
  const flat = steelRowToSection(EX_DB[3]).section;
  assert.equal(flat.a, 1.5); assert.equal(flat.b, 0.25);
  assert.match(steelRowToSection(EX_DB[5]).skip, /beam/);
});

test('steel DB filters: material, family, size, duplicates', () => {
  const rows = [...EX_DB, { ...EX_DB[0], id: 99 }, { ...EX_DB[0], id: 100, mat: 'ALUMINUM' }, { ...EX_DB[1], id: 101, size1: 6, size2: 4 }];
  const r = steelDbToRecords(rows);
  assert.equal(r.records.length, 5);
  assert.equal(r.skipped['duplicate size (kept the first)'], 1);
  assert.equal(r.skipped['material not selected (aluminum)'], 1);
  assert.equal(r.skipped['larger than 4"'], 1);
  assert.equal(steelDbToRecords(rows, { mats: ['steel', 'aluminum'] }).records.length, 6);
  assert.equal(steelDbToRecords(rows, { fams: ['pipe'] }).records.length, 1);
});

test('steel DB import plans cleanly and re-import is a no-op', () => {
  const lib = defaultLibrary();
  const plan = planSteelDb(lib.sections, EX_DB);
  assert.deepEqual(plan.errors, []);
  assert.equal(plan.rows.filter((r) => r.action === 'add').length, 5);
  const { lib: lib2 } = applyShopPack(lib, { railflow: 'shop-pack', steelDb: EX_DB });
  assert.ok(planSteelDb(lib2.sections, EX_DB).rows.every((r) => r.action === 'unchanged'));
});

test('verified weight of a stainless / aluminum-only size is not re-scaled', () => {
  const s = { ...steelRowToSection({ ...EX_DB[0], mat: 'ALUMINUM', plf: 0.36 }).section };
  assert.equal(s.mat, 'aluminum');
  assert.ok(Math.abs(weightPerFt(s, 'aluminum') - 0.36) < 1e-9);
  assert.ok(fitsMaterial(s, 'aluminum')); assert.ok(!fitsMaterial(s, 'steel'));
  assert.ok(fitsMaterial({ key: 'x' }, 'steel'), 'untagged sizes fit any material');
});

test('shop pack merges company, report, rates, sections and parts — and deletes nothing', () => {
  const lib = defaultLibrary(), n0 = lib.sections.length, c0 = lib.catalog.length;
  const { lib: out, summary } = applyShopPack(lib, EX_PACK);
  assert.equal(out.company.name, 'Example Iron Works');
  assert.equal(out.report.priceFormat, 'tax');
  assert.equal(out.rates.labor.shopRate, 95);
  assert.equal(out.rates.labor.fieldRate, lib.rates.labor.fieldRate, 'unlisted rates untouched');
  assert.equal(out.rates.material.perLbByFamily.anglebar, 1.3);
  assert.equal(out.rates.finish.galv.weightFactor, 1.06);
  assert.equal(out.sections.length, n0 + 1); assert.equal(out.catalog.length, c0 + 1);
  assert.ok(summary.rates.includes('labor.shopRate'));
  assert.ok(!('_note' in out.rates), 'underscore keys are comments');
  assert.equal(lib.company.name, '', 'input library not mutated');
});

test('per-family steel $/lb prices tube and bar separately; blank falls back', () => {
  const lib = defaultLibrary();
  const p = newProject(lib, 'stoop');
  const base = price(p, lib);
  lib.rates.material.perLbByFamily = { tube: 3, anglebar: null, dom: null };
  const e = price(p, lib);
  for (const l of e.stock) {
    const sec = lib.sections.find((s) => s.key === l.key);
    assert.equal(l.perLb, rateKey(sec) === 'tube' ? 3 : lib.rates.material.perLb.steel, l.key);
  }
  assert.ok(e.total > base.total);
  p.system.material = 'aluminum';
  assert.ok(price(p, lib).stock.every((l) => l.perLb === lib.rates.material.perLb.aluminum), 'family rates are carbon steel only');
});

test('galvanizing billing weight factor and minimum', () => {
  const lib = defaultLibrary();
  const p = newProject(lib, 'deck'); p.system.finish = 'galv';
  lib.rates.finish.galv = { ...lib.rates.finish.galv, perLb: 1, weightFactor: 1, minCharge: 0 };
  const a = price(p, lib);
  lib.rates.finish.galv.weightFactor = 1.06;
  const b = price(p, lib);
  assert.ok(Math.abs(b.finish.cost - a.finish.cost * 1.06) < 0.01);
  lib.rates.finish.galv.minCharge = 1e6;
  assert.equal(price(p, lib).finish.cost, 1e6);
});

test('old libraries gain report + branding fields; saved company kept', () => {
  const old = defaultLibrary(); delete old.report; old.company = { name: 'Kept' };
  delete old.rates.material.perLbByFamily;
  const lib = normalizeLibrary(old);
  assert.equal(lib.company.name, 'Kept'); assert.equal(lib.company.logo, '');
  assert.equal(lib.report.priceFormat, 'lump');
  assert.deepEqual(lib.rates.material.perLbByFamily, { tube: null, anglebar: null, dom: null });
});

test('shop pack export round-trips through import', () => {
  const lib = applyShopPack(defaultLibrary(), EX_PACK).lib;
  const pack = JSON.parse(JSON.stringify(libraryToShopPack(lib, defaultLibrary())));
  assert.equal(detectImport(pack), 'shop-pack');
  const again = applyShopPack(defaultLibrary(), pack).lib;
  assert.deepEqual(again.company, lib.company);
  assert.deepEqual(again.rates, lib.rates);
  assert.deepEqual(again.sections.map((s) => s.key).sort(), lib.sections.map((s) => s.key).sort());
});

// ---------------------------------------------------------------- reset to base (#17)
const importedLib = () => {
  const base = defaultLibrary();
  const lib = applyShopPack(base, { railflow: 'shop-pack', name: 'Shop', company: { name: 'Shop' }, rates: { labor: { shopRate: 90 } }, steelDb: EX_DB }).lib;
  lib.sections.push({ ...lib.sections[0], key: 'C_mine', name: '1 x 1 x 11ga tube (mine)', custom: true });
  lib.catalog.push({ id: 'mine1', role: 'wallBracket', mfr: 'Shop / generic', name: 'My bracket', partNo: '', unit: 'ea', price: 9 });
  lib.sections.find((s) => s.key === 'MT1x1x16').wtPerFt = 9;
  return { base, lib };
};

test('baseDiff counts imported sizes, hand-added rows and moved rate values', () => {
  const { base, lib } = importedLib();
  const d = baseDiff(lib, base);
  assert.equal(d.imported, 5);
  assert.equal(d.custom, 1);
  assert.equal(d.extraParts, 1);
  assert.equal(d.editedSections, 1);
  assert.ok(d.ratePaths.includes('labor.shopRate'));
  assert.deepEqual(baseDiff(base, base), { imported: 0, custom: 0, editedSections: 0, extraParts: 0, editedParts: 0, ratePaths: [] });
});

test('removing imported sizes keeps the ones added by hand, the parts and the rates', () => {
  const { base, lib } = importedLib();
  const r = resetToBase(lib, base, 'imports');
  assert.equal(r.removed.sections, 5);
  assert.equal(r.lib.sections.filter(isImportedSection).length, 0);
  assert.ok(r.lib.sections.some((s) => s.key === 'C_mine'), 'hand-added size kept');
  assert.equal(r.lib.catalog.length, lib.catalog.length, 'parts untouched');
  assert.equal(r.lib.rates.labor.shopRate, 90, 'rates untouched');
  assert.equal(r.lib.company.name, 'Shop', 'company untouched');
  assert.equal(lib.sections.filter(isImportedSection).length, 5, 'input library not mutated');
  assert.equal(baseDiff(r.lib, base).imported, 0);
});

test('clearing imported shop data puts company and branding back too', () => {
  const { base, lib } = importedLib();
  assert.equal(lib.company.name, 'Shop', 'the shop pack set a company');
  const r = resetToBase(lib, base, 'everything');
  assert.deepEqual(r.lib.company, base.company);
  assert.deepEqual(r.lib.report, base.report);
  assert.deepEqual(r.lib.sections.map((s) => s.key), base.sections.map((s) => s.key));
  assert.deepEqual(r.lib.catalog.map((p) => p.id), base.catalog.map((p) => p.id));
  assert.equal(r.lib.rates.labor.shopRate, base.rates.labor.shopRate);
});

test('factory reset puts sections, parts and rates back and keeps company + branding', () => {
  const { base, lib } = importedLib();
  const r = resetToBase(lib, base, 'all');
  assert.equal(r.removed.sections, 6); // 5 from the steel DB + 1 hand-added
  assert.equal(r.removed.parts, 1);
  assert.deepEqual(r.lib.sections.map((s) => s.key), base.sections.map((s) => s.key));
  assert.deepEqual(r.lib.catalog.map((p) => p.id), base.catalog.map((p) => p.id));
  assert.equal(r.lib.rates.labor.shopRate, base.rates.labor.shopRate);
  assert.equal(r.lib.sections.find((s) => s.key === 'MT1x1x16').wtPerFt, undefined, 'edited weight back to factory');
  assert.equal(r.lib.company.name, 'Shop');
  assert.deepEqual(r.lib.report, lib.report);
});
