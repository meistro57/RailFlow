// filename: web/js/data/sectionsCSV.js
// Section library CSV export / import (#9). Pure functions — no DOM — so the import
// rules are covered by tests. Import is two-step: planSectionImport() validates and
// previews, applySectionImport() merges. Nothing is ever deleted by an import, and a
// built-in section's geometry can't be changed under its existing key (that would
// silently change every bid that uses it).

import { parseCSV } from './catalog.js';
import { area, steelWeightPerFt } from './sections.js';

export const SECTION_CSV_COLS = ['key', 'name', 'family', 'shape', 'a', 'b', 't', 'uses', 'stockFt', 'costPerFt', 'wtPerFt', 'Sx', 'source', 'mat', 'grade', 'rate'];
export const MATS = ['steel', 'stainless', 'aluminum'];
export const RATE_KEYS = ['tube', 'anglebar', 'dom'];
export const SHAPES = ['rect', 'round', 'sqbar', 'rdbar', 'flat', 'chan', 'angle'];
export const FAMILIES = {
  tube: 'Structural HSS (square / rect)',
  mtube: 'Mechanical / ornamental tube',
  pipe: 'Pipe (NPS)',
  rtube: 'Round tube (actual OD)',
  bar: 'Solid / flat bar',
  angle: 'Angle',
  chan: 'Channel',
  cable: 'Cable',
};
export const USES = ['post', 'rail', 'picket', 'hbar', 'handrail', 'frame', 'cap', 'orn'];
const DEFAULT_FAMILY = { rect: 'mtube', round: 'rtube', sqbar: 'bar', rdbar: 'bar', flat: 'bar', chan: 'chan', angle: 'angle' };
const GEOM = ['shape', 'a', 'b', 't'];
const EDITABLE = ['name', 'family', 'uses', 'stockFt', 'costPerFt', 'wtPerFt', 'Sx', 'source', 'mat', 'grade', 'rate'];

function cell(v) {
  const s = Array.isArray(v) ? v.join(';') : String(v ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Every section (built-in and custom) with every column, so export → import is a no-op. */
export function sectionsToCSV(sections) {
  const rows = sections.filter((s) => s.shape !== 'cable');
  return [SECTION_CSV_COLS.join(','), ...rows.map((s) => SECTION_CSV_COLS.map((c) => cell(s[c])).join(','))].join('\n');
}

const num = (v) => { const s = String(v ?? '').trim().replace(/[$,]/g, ''); if (s === '') return null; const n = Number(s); return Number.isFinite(n) ? n : NaN; };
const slug = (s) => 'C_' + String(s).toUpperCase().replace(/[^A-Z0-9./]+/g, '').slice(0, 32);
const same = (x, y) => (x == null || x === '' ? null : x) === (y == null || y === '' ? null : y)
  || (typeof x === 'number' && typeof y === 'number' && Math.abs(x - y) < 1e-9)
  || (Array.isArray(x) && Array.isArray(y) && x.join(';') === y.join(';'));

/** Validate one record; returns { section, errors[], warnings[] }. */
export function validateSection(r) {
  const errors = [], warnings = [];
  const shape = String(r.shape || '').trim().toLowerCase();
  if (!SHAPES.includes(shape)) errors.push(`shape "${r.shape}" — use one of ${SHAPES.join(', ')}`);
  const name = String(r.name || '').trim();
  if (!name) errors.push('name is required');
  const a = num(r.a); let b = num(r.b); let t = num(r.t);
  if (!(a > 0)) errors.push('a must be a positive number (inches)');
  if (['round', 'sqbar', 'rdbar'].includes(shape)) b = a;
  else if (b == null) b = a;
  if (!(b > 0)) errors.push('b must be a positive number (inches)');
  const walled = ['rect', 'round', 'chan', 'angle'].includes(shape);
  if (!walled) t = 0;
  else if (!(t > 0)) errors.push(`t (wall / thickness) is required for ${shape}`);
  else if (a > 0 && b > 0) {
    if ((shape === 'rect' || shape === 'round') && t >= Math.min(a, b) / 2) errors.push(`wall ${t}" is too thick for a ${a}" x ${b}" section`);
    if ((shape === 'angle' || shape === 'chan') && t >= Math.min(a, b)) errors.push(`thickness ${t}" is not less than the leg`);
  }
  if (a > 24 || b > 24) errors.push('dimensions over 24" — check units (inches expected)');
  const uses = String(Array.isArray(r.uses) ? r.uses.join(';') : r.uses || '').split(/[;|\s]+/).map((u) => u.trim().toLowerCase()).filter(Boolean);
  const badUse = uses.filter((u) => !USES.includes(u));
  if (badUse.length) errors.push(`unknown use "${badUse.join(', ')}" — use ${USES.join(', ')}`);
  if (!uses.length) errors.push('at least one use is required');
  let family = String(r.family || '').trim().toLowerCase() || DEFAULT_FAMILY[shape];
  if (shape && !FAMILIES[family]) errors.push(`family "${r.family}" — use one of ${Object.keys(FAMILIES).join(', ')}`);
  const stockFt = num(r.stockFt), costPerFt = num(r.costPerFt), wtPerFt = num(r.wtPerFt), Sx = num(r.Sx);
  if (stockFt != null && !(stockFt >= 0 && stockFt <= 60)) errors.push('stockFt must be 0–60');
  if (costPerFt != null && !(costPerFt >= 0)) errors.push('costPerFt must be blank or ≥ 0');
  if (wtPerFt != null && !(wtPerFt > 0)) errors.push('wtPerFt must be blank or > 0');
  if (Sx != null && !(Sx > 0)) errors.push('Sx must be blank or > 0');
  const mat = String(r.mat || '').trim().toLowerCase(), rate = String(r.rate || '').trim().toLowerCase();
  if (mat && !MATS.includes(mat)) errors.push(`mat "${r.mat}" — use ${MATS.join(', ')} or leave blank`);
  if (rate && !RATE_KEYS.includes(rate)) errors.push(`rate "${r.rate}" — use ${RATE_KEYS.join(', ')} or leave blank`);
  const section = {
    key: String(r.key || '').trim() || slug(name), name, shape, a, b, t, uses, family,
    stockFt: stockFt ?? (['bar', 'angle', 'chan'].includes(family) ? 20 : 24),
    costPerFt: costPerFt ?? null, wtPerFt: wtPerFt ?? null, Sx: Sx ?? null,
    source: String(r.source || '').trim(),
    mat: mat || null, grade: String(r.grade || '').trim() || null, rate: rate || null,
  };
  // only honoured when a size is added (never flips an existing size's visibility)
  if (r.hidden === true || r.hidden === 'true') section.hidden = true;
  if (!/^[A-Za-z0-9_.\/\-x]+$/.test(section.key)) errors.push(`key "${section.key}" — letters, digits and . / - _ only`);
  if (!errors.length) {
    if (!(area(section) > 0)) errors.push('dimensions give zero area');
    else if (wtPerFt != null) {
      const dens = { steel: 1, stainless: 1.02, aluminum: 0.344 }[section.mat || 'steel'];
      const calc = steelWeightPerFt(section) * dens, off = Math.abs(wtPerFt - calc) / calc;
      if (off > 0.2) warnings.push(`verified ${wtPerFt} lb/ft is ${Math.round(off * 100)}% off the ${calc.toFixed(2)} lb/ft computed from the dimensions — check the row`);
    }
  }
  return { section, errors, warnings };
}

/**
 * Preview an import against the current library. Returns
 *   { rows: [{ line, action: 'add'|'update'|'unchanged', key, section, changes[], warnings[] }],
 *     errors: [{ line, key, msg }], headerError }
 * Rows with errors are reported and left out; the rest can be applied.
 */
export function planSectionImport(sections, text) {
  const table = parseCSV(String(text || '').replace(/^﻿/, ''));
  const out = { rows: [], errors: [], headerError: null };
  if (!table.length) { out.headerError = 'The file is empty.'; return out; }
  const head = table[0].map((h) => h.trim().toLowerCase());
  const col = (k) => head.indexOf(k.toLowerCase());
  for (const need of ['name', 'shape', 'a', 'uses']) if (col(need) < 0) { out.headerError = `Missing column "${need}". Expected: ${SECTION_CSV_COLS.join(', ')}.`; return out; }
  const records = table.slice(1).map((r, i) => ({ line: i + 2, ...Object.fromEntries(SECTION_CSV_COLS.map((k) => [k, col(k) >= 0 ? r[col(k)] ?? '' : ''])) }));
  return planSectionRecords(sections, records);
}

/**
 * Preview any list of section records (CSV rows, a shop pack, converted supplier data)
 * against the library. Each record may carry `line` (shown in errors); same result shape
 * as planSectionImport.
 */
export function planSectionRecords(sections, records) {
  const out = { rows: [], errors: [], headerError: null };
  const byKey = new Map(sections.map((s) => [s.key, s]));
  const seen = new Set();
  records.forEach((rec, i) => {
    const line = rec.line ?? i + 1;
    const { section, errors, warnings } = validateSection(rec);
    if (seen.has(section.key)) errors.push(`duplicate key "${section.key}" earlier in this file`);
    const cur = byKey.get(section.key);
    if (cur && !cur.custom && !errors.length) {
      const moved = GEOM.filter((k) => !same(cur[k], section[k]));
      if (moved.length) errors.push(`"${section.key}" is a built-in size; its ${moved.join('/')} can't change. Import it under a new key instead.`);
    }
    if (errors.length) { for (const msg of errors) out.errors.push({ line, key: section.key, msg }); return; }
    seen.add(section.key);
    if (!cur) { out.rows.push({ line, action: 'add', key: section.key, section: { ...section, custom: true }, changes: [], warnings }); return; }
    const fields = cur.custom ? [...GEOM, ...EDITABLE] : EDITABLE;
    const changes = fields.filter((k) => !same(cur[k], section[k]));
    if (changes.some((k) => GEOM.includes(k))) warnings.push('geometry changes — bids using this size will re-draw and re-price');
    out.rows.push({ line, action: changes.length ? 'update' : 'unchanged', key: section.key, section, changes, warnings });
  });
  return out;
}

/** Merge a plan into a copy of the sections. Adds and updates only — never deletes. */
export function applySectionImport(sections, plan) {
  const out = sections.map((s) => ({ ...s }));
  const idx = new Map(out.map((s, i) => [s.key, i]));
  let added = 0, updated = 0;
  for (const row of plan.rows) {
    if (row.action === 'add') { out.push({ ...row.section }); added++; }
    else if (row.action === 'update') {
      const s = out[idx.get(row.key)];
      for (const k of row.changes) s[k] = Array.isArray(row.section[k]) ? [...row.section[k]] : row.section[k];
      updated++;
    }
  }
  return { sections: out, added, updated, unchanged: plan.rows.filter((r) => r.action === 'unchanged').length, rejected: plan.errors.length };
}
