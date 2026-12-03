// filename: web/js/data/shopImport.js
// Private shop data in, without it ever living in the repo.
//
// Two inputs are recognised (pure functions — no DOM — so they're tested):
//
//  1. A RailFlow SHOP PACK — { "railflow": "shop-pack", ... } — company + branding,
//     report settings, rate overrides, sections and parts. See templates/shop-pack.example.json.
//  2. A STEEL SHAPES DATABASE — an array of rows shaped like
//       { id, fam, mat, desig, grade, size1, size2, thick, plf, std, src, nps, sched, cat }
//     (the export format of a shop's internal quote tool). Railing-sized rows are converted
//     into RailFlow sections with the supplier's lb/ft as a verified weight.
//
// Imports land in the shop library — browser storage, or data/library.json on the shop
// server — both outside git. Nothing here ships any shop's numbers.

import { area, steelWeightPerFt } from './sections.js';
import { planSectionRecords } from './sectionsCSV.js';

// ---------------------------------------------------------------- detection
export function detectImport(json) {
  if (json && !Array.isArray(json) && json.railflow === 'shop-pack') return 'shop-pack';
  if (Array.isArray(json) && json.length && json.every((r) => r && typeof r === 'object' && 'fam' in r && 'plf' in r && ('size1' in r || 'desig' in r))) return 'steel-db';
  if (json && !Array.isArray(json) && Array.isArray(json.sections) && json.rates && Array.isArray(json.catalog)) return 'library';
  return null;
}

// ---------------------------------------------------------------- steel database
const MAT = { STEEL: 'steel', STAINLESS: 'stainless', ALUMINUM: 'aluminum', ALUMINIUM: 'aluminum' };
/** shape families in the DB that RailFlow can draw (beams and channels have no railing use / no flange width) */
export const DB_FAMILIES = {
  sqtube: 'Square tube', recttube: 'Rect tube', pipe: 'Pipe', rdtube: 'Round tube',
  flat: 'Flat bar', sqbar: 'Square bar', round: 'Round bar', angle: 'Angle',
};
export const DB_DEFAULTS = { mats: ['steel'], fams: Object.keys(DB_FAMILIES), maxIn: 4, dedupe: true };
// preferred stock length (ft) per RailFlow family when the row lists several
const PREFERRED_STOCK = { tube: 24, mtube: 24, pipe: 21, rtube: 20, bar: 20, angle: 20 };

const n = (v) => (v == null || v === '' ? null : Number(v));
const r4 = (v) => Math.round(v * 10000) / 10000;

function pickStock(std, family, isDom) {
  const list = String(std ?? '').split(/[,\s]+/).map(Number).filter((x) => x > 0);
  if (!list.length) return PREFERRED_STOCK[family] ?? 20;
  const want = isDom ? 21 : PREFERRED_STOCK[family];
  return list.includes(want) ? want : list[0];
}

function usesFor(shape, family, a, b, t) {
  const big = Math.max(a, b), small = Math.min(a, b), u = new Set();
  if (shape === 'rect') {
    if (big <= 1.25) { u.add('picket'); u.add('hbar'); }
    if (big >= 0.75 && big <= 4) u.add('rail');
    if (big >= 1 && big <= 2.5) u.add('frame');
    if (small >= 1.5 || (big >= 1.5 && t >= 0.12)) u.add('post');
  } else if (shape === 'round') {
    if (a <= 1.05) { u.add('picket'); u.add('hbar'); }
    if (a >= 1.25 && a <= 2.0) u.add('handrail');
    if (a >= 1.0 && a <= 2.5) u.add('rail');
    if (a >= 1.66) u.add('post');
  } else if (shape === 'sqbar' || shape === 'rdbar') {
    if (a <= 1) { u.add('picket'); u.add('hbar'); }
    if (a >= 0.75) u.add('post');
  } else if (shape === 'flat') { // a = width (face), b = thickness
    if (a <= 3 && b <= 0.5) { u.add('picket'); u.add('hbar'); u.add('frame'); }
    if (a >= 1.5 && b >= 0.375) u.add('post');
    if (a >= 2) u.add('rail');
  } else if (shape === 'angle') {
    if (big <= 3) { u.add('rail'); u.add('frame'); }
  }
  void family;
  return [...u];
}

/** One DB row → a section record (or { skip: reason }). */
export function steelRowToSection(row) {
  const fam = String(row.fam || '').toLowerCase();
  const mat = MAT[String(row.mat || '').toUpperCase()];
  if (!DB_FAMILIES[fam]) return { skip: `family ${row.fam || '?'} not used for railings` };
  if (!mat) return { skip: `material ${row.mat || '?'}` };
  const s1 = n(row.size1), s2 = n(row.size2), t = n(row.thick), plf = n(row.plf);
  if (!(s1 > 0)) return { skip: 'no size' };
  const desig = String(row.desig || '').trim();
  const grade = row.grade ? String(row.grade) : null;
  const isDom = /\bDOM\b/i.test(desig);
  let rec;
  switch (fam) {
    case 'sqtube': rec = { shape: 'rect', a: s1, b: s1, t, family: grade && /^A500/i.test(grade) ? 'tube' : 'mtube' }; break;
    case 'recttube': rec = { shape: 'rect', a: Math.min(s1, s2 || s1), b: Math.max(s1, s2 || s1), t, family: grade && /^A500/i.test(grade) ? 'tube' : 'mtube' }; break;
    case 'pipe': rec = { shape: 'round', a: s1, b: s1, t, family: /^PIPE/i.test(row.cat || desig) ? 'pipe' : 'rtube' }; break;
    case 'rdtube': rec = { shape: 'round', a: s1, b: s1, t, family: 'rtube' }; break;
    case 'flat': rec = { shape: 'flat', a: s1, b: t, t: 0, family: 'bar' }; break;
    case 'sqbar': rec = { shape: 'sqbar', a: s1, b: s1, t: 0, family: 'bar' }; break;
    case 'round': rec = { shape: 'rdbar', a: s1, b: s1, t: 0, family: 'bar' }; break;
    case 'angle': rec = { shape: 'angle', a: s1, b: s2 || s1, t, family: 'angle' }; break;
    default: return { skip: 'unsupported' };
  }
  if (['rect', 'round', 'angle'].includes(rec.shape) && !(rec.t > 0)) return { skip: 'no wall thickness' };
  if (rec.shape === 'flat' && !(rec.b > 0)) return { skip: 'no thickness' };
  const uses = usesFor(rec.shape, rec.family, rec.a, rec.b, rec.t || 0);
  if (!uses.length) return { skip: 'no railing use at this size' };
  const pipeName = fam === 'pipe' && row.nps && row.sched ? ` (${r4(rec.a)} OD)` : '';
  const out = {
    key: `DB_${row.id ?? desig.replace(/[^A-Za-z0-9./-]+/g, '_')}`,
    name: `${desig}${pipeName}${grade ? ` · ${grade}` : ''}${mat !== 'steel' ? ` · ${mat}` : ''}`,
    ...rec, a: r4(rec.a), b: r4(rec.b), t: r4(rec.t || 0), uses,
    stockFt: pickStock(row.std, rec.family, isDom),
    costPerFt: null, wtPerFt: plf > 0 ? plf : null, Sx: null,
    source: [row.src, row.cat].filter(Boolean).join(' · '),
    mat, grade, rate: isDom ? 'dom' : null,
  };
  if (!(area(out) > 0)) return { skip: 'zero area' };
  return { section: out };
}

/**
 * Convert a DB export to section records with filters.
 *   opts: { mats: ['steel'], fams: [...], maxIn: 4, dedupe: true }
 * Returns { records, skipped: { reason: count }, total }.
 */
export function steelDbToRecords(rows, opts = {}) {
  const o = { ...DB_DEFAULTS, ...opts };
  const skipped = {}, records = [], seen = new Set();
  const skip = (why) => { skipped[why] = (skipped[why] || 0) + 1; };
  for (const row of rows || []) {
    const r = steelRowToSection(row);
    if (r.skip) { skip(r.skip); continue; }
    const s = r.section;
    if (!o.mats.includes(s.mat)) { skip(`material not selected (${s.mat})`); continue; }
    if (!o.fams.includes(String(row.fam).toLowerCase())) { skip(`family not selected (${row.fam})`); continue; }
    const big = s.shape === 'flat' ? s.a : Math.max(s.a, s.b);
    if (o.maxIn && big > o.maxIn + 1e-6) { skip(`larger than ${o.maxIn}"`); continue; }
    if (o.dedupe) {
      const sig = [s.mat, s.shape, s.family === 'pipe' ? 'pipe' : s.shape === 'round' ? 'rt' : s.family, s.a, s.b, s.t, s.rate || ''].join('|');
      if (seen.has(sig)) { skip('duplicate size (kept the first)'); continue; }
      seen.add(sig);
    }
    records.push({ line: row.id ?? records.length + 1, ...s, uses: s.uses.join(';') });
  }
  return { records, skipped, total: (rows || []).length };
}

/** Plan a DB import against the library (same preview shape as a CSV import). */
export function planSteelDb(sections, rows, opts) {
  const conv = steelDbToRecords(rows, opts);
  const plan = planSectionRecords(sections, conv.records);
  return { ...plan, skipped: conv.skipped, total: conv.total, converted: conv.records.length };
}

// ---------------------------------------------------------------- shop pack
const PACK_RATE_PATHS = ['labor', 'material', 'production', 'finish', 'other', 'markup'];
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

function deepMerge(into, from, changes, prefix) {
  for (const [k, v] of Object.entries(from || {})) {
    if (k.startsWith('_')) continue; // comments in the template
    const path = prefix ? `${prefix}.${k}` : k;
    if (isObj(v) && isObj(into[k])) deepMerge(into[k], v, changes, path);
    else if (isObj(v) && into[k] === undefined) { into[k] = JSON.parse(JSON.stringify(v)); changes.push(path); }
    else if (JSON.stringify(into[k]) !== JSON.stringify(v)) { into[k] = Array.isArray(v) ? [...v] : v; changes.push(path); }
  }
}

/**
 * Preview + apply a shop pack. Returns { lib, summary } where lib is a NEW library object.
 * summary: { company: [...fields], report: [...], rates: [...paths], sections: plan, catalog: {added, updated}, notes: [] }
 * Unknown top-level keys are ignored; nothing is deleted.
 */
export function applyShopPack(lib, pack, { steelDbOpts } = {}) {
  const out = JSON.parse(JSON.stringify(lib));
  const summary = { name: pack.name || 'Shop pack', company: [], report: [], rates: [], sections: null, catalog: { added: 0, updated: 0 }, notes: [] };
  if (isObj(pack.company)) { out.company ||= {}; deepMerge(out.company, pack.company, summary.company, ''); }
  if (isObj(pack.report)) { out.report ||= {}; deepMerge(out.report, pack.report, summary.report, ''); }
  if (isObj(pack.rates)) {
    for (const k of Object.keys(pack.rates)) {
      if (k.startsWith('_')) continue;
      if (!PACK_RATE_PATHS.includes(k) && k !== 'clarifications') { summary.notes.push(`rates.${k} ignored (unknown)`); continue; }
      if (k === 'clarifications') { if (out.rates.clarifications !== pack.rates.clarifications) { out.rates.clarifications = String(pack.rates.clarifications); summary.rates.push('clarifications'); } continue; }
      deepMerge(out.rates[k], pack.rates[k], summary.rates, k);
    }
  }
  let records = [];
  if (Array.isArray(pack.sections)) records = pack.sections.map((s, i) => ({ line: `sections[${i}]`, ...s, uses: Array.isArray(s.uses) ? s.uses.join(';') : s.uses }));
  if (Array.isArray(pack.steelDb)) records = records.concat(steelDbToRecords(pack.steelDb, { ...(pack.steelDbOptions || {}), ...(steelDbOpts || {}) }).records);
  if (records.length) {
    const plan = planSectionRecords(out.sections, records);
    summary.sections = plan;
    const byKey = new Map(out.sections.map((s, i) => [s.key, i]));
    for (const row of plan.rows) {
      if (row.action === 'add') out.sections.push({ ...row.section, uses: [...row.section.uses] });
      else if (row.action === 'update') { const s = out.sections[byKey.get(row.key)]; for (const k of row.changes) s[k] = Array.isArray(row.section[k]) ? [...row.section[k]] : row.section[k]; }
    }
  }
  if (Array.isArray(pack.catalog)) {
    for (const p of pack.catalog) {
      if (!p || !p.role) continue;
      const hit = p.id && out.catalog.find((q) => q.id === p.id);
      if (hit) { Object.assign(hit, p, { placeholder: false }); summary.catalog.updated++; }
      else { out.catalog.push({ id: p.id || `pk${out.catalog.length.toString(36)}`, mfr: 'Shop / generic', unit: 'ea', price: 0, partNo: '', ...p, placeholder: false }); summary.catalog.added++; }
    }
  }
  return { lib: out, summary };
}

// ---------------------------------------------------------------- reset to base
/** A size that came in from a steel shapes database (keys are minted as DB_<id>). */
export const isImportedSection = (s) => String(s?.key || '').startsWith('DB_');

/** Paths where `a` differs from `b` (used to count rate values an import moved). */
function diffPaths(a, b, prefix = '', out = []) {
  for (const k of Object.keys(a || {})) {
    const path = prefix ? `${prefix}.${k}` : k;
    const x = a[k], y = b?.[k];
    if (isObj(x) && isObj(y)) diffPaths(x, y, path, out);
    else if (JSON.stringify(x) !== JSON.stringify(y)) out.push(path);
  }
  for (const k of Object.keys(b || {})) if (!(k in (a || {}))) out.push(prefix ? `${prefix}.${k}` : k);
  return out;
}

/**
 * Compare the shop library with the factory base: what an import added, what was edited
 * on top of a factory row, and which rate values moved. Drives the reset preview.
 */
export function baseDiff(lib, base) {
  const byKey = new Map(base.sections.map((s) => [s.key, s]));
  const byId = new Map(base.catalog.map((p) => [p.id, p]));
  const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  return {
    imported: lib.sections.filter(isImportedSection).length,
    custom: lib.sections.filter((s) => !isImportedSection(s) && !byKey.has(s.key)).length,
    editedSections: lib.sections.filter((s) => { const b = byKey.get(s.key); return b && !same(s, b); }).length,
    extraParts: lib.catalog.filter((p) => !byId.has(p.id)).length,
    editedParts: lib.catalog.filter((p) => { const b = byId.get(p.id); return b && !same(p, b); }).length,
    ratePaths: diffPaths(lib.rates, base.rates),
  };
}

/**
 * Reset imported private data back to the built-in base. Returns a NEW library:
 *   'imports'    — drop steel-database sizes only; custom sizes, parts and rates stay.
 *   'all'        — sections, purchased parts and rates go back to the factory rows.
 *   'everything' — also company details, logo and report wording (a shop pack sets those).
 */
export function resetToBase(lib, base, mode = 'all') {
  const before = baseDiff(lib, base);
  const out = JSON.parse(JSON.stringify(lib));
  if (mode === 'imports') {
    out.sections = out.sections.filter((s) => !isImportedSection(s));
    return { lib: out, before, removed: { sections: before.imported, parts: 0 } };
  }
  out.sections = JSON.parse(JSON.stringify(base.sections));
  out.catalog = JSON.parse(JSON.stringify(base.catalog));
  out.rates = JSON.parse(JSON.stringify(base.rates));
  if (mode === 'everything') { out.company = JSON.parse(JSON.stringify(base.company)); out.report = JSON.parse(JSON.stringify(base.report)); }
  return { lib: out, before, removed: { sections: before.imported + before.custom, parts: before.extraParts } };
}

/** Export the shop-specific parts of a library as a pack (to move to another machine / back up). */
export function libraryToShopPack(lib, defaults, { includeSections = true } = {}) {
  const diff = (a, b) => { // keys of a that differ from b
    if (!isObj(a)) return JSON.stringify(a) === JSON.stringify(b) ? undefined : a;
    const o = {}; for (const k of Object.keys(a)) { const d = diff(a[k], b?.[k]); if (d !== undefined) o[k] = d; }
    return Object.keys(o).length ? o : undefined;
  };
  const builtIn = new Set(defaults.sections.map((s) => s.key));
  return {
    railflow: 'shop-pack', version: 1, name: `${lib.company?.name || 'Shop'} pack`, exportedAt: new Date().toISOString(),
    company: lib.company, report: lib.report,
    rates: diff(lib.rates, defaults.rates) || {},
    sections: includeSections ? lib.sections.filter((s) => s.custom || !builtIn.has(s.key)) : undefined,
    catalog: lib.catalog.filter((p) => !p.placeholder),
  };
}

export { steelWeightPerFt };
