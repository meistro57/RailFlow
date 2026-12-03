// filename: web/js/state.js
// Project model, defaults, undo/redo. The store is the one bin everything reads from.

import { TEMPLATES } from './templates.js';
import { STYLE_DEFAULTS } from './data/sections.js';
import { defaultSections } from './data/sections.js';
import { defaultCatalog } from './data/catalog.js';
import { defaultRates, CODE_BASES } from './data/rates.js';
import { LOOKS, LOOK_FRAME } from './data/looks.js';
import { uid, todayISO, deepClone, setPath, getPath } from './util.js';

export const FINISH_COLORS = {
  black:   { name: 'Black',            hex: '#1d1f22', metal: 0.35, rough: 0.55 },
  bronze:  { name: 'Dark bronze',      hex: '#3d3128', metal: 0.4,  rough: 0.5 },
  graphite:{ name: 'Graphite',         hex: '#4b5056', metal: 0.4,  rough: 0.5 },
  white:   { name: 'White',            hex: '#e9e8e3', metal: 0.1,  rough: 0.6 },
  galv:    { name: 'Galvanized',       hex: '#a5aaae', metal: 0.85, rough: 0.42 },
  ss:      { name: 'Stainless (#4)',   hex: '#c9cdd1', metal: 0.95, rough: 0.28 },
  primer:  { name: 'Red oxide primer', hex: '#7a3124', metal: 0.1,  rough: 0.75 },
};

export const STYLES = {
  picket:     { name: 'Pickets',           blurb: 'Vertical bars at 4" max clear' },
  horizontal: { name: 'Horizontal bars',   blurb: 'Modern horizontal infill' },
  cable:      { name: 'Cable',             blurb: 'Stainless cable, tensioned' },
  glass:      { name: 'Glass + posts',     blurb: 'Panels clamped between posts' },
  frameless:  { name: 'Frameless glass',   blurb: 'Base shoe, no posts' },
  mesh:       { name: 'Mesh panels',       blurb: 'Woven or perforated infill' },
  ornamental: { name: 'Ornamental',        blurb: 'Castings, baskets, scrolls' },
};

export function defaultLibrary() {
  return { version: 1, company: defaultCompany(), report: defaultReport(), sections: defaultSections(), catalog: defaultCatalog(), rates: defaultRates() };
}
export function defaultCompany() { return { name: '', address: '', phone: '', email: '', website: '', license: '', logo: '' }; }
/** Proposal / report look. priceFormat: 'lump' = one lump sum; 'tax' = subtotal, sales tax, total. */
export function defaultReport() {
  return { title: 'Railing proposal', accent: '#e0592a', footer: '', priceFormat: 'lump', showLogo: true, showRailFlowMark: true, signatureLabel: 'Accepted by (customer) / date' };
}

export function newProject(lib, template = 'stoop') {
  const t = TEMPLATES[template];
  const sd = STYLE_DEFAULTS.picket;
  return {
    version: 1,
    id: uid('prj'),
    createdAt: Date.now(), updatedAt: Date.now(),
    meta: { name: 'New railing bid', client: '', address: '', estimator: '', date: todayISO(), bidNo: '', notes: '' },
    code: { basis: 'IRC2021' },
    layout: { template, mode: 'template', params: { [template]: { ...t.defaults } }, custom: null },
    system: {
      style: 'picket', look: '', material: 'steel',
      guardHeight: CODE_BASES.IRC2021.guardHeight, stairGuardHeight: CODE_BASES.IRC2021.stairGuardHeight, bottomGap: 3.5,
      gap: sd.gap, cableSpacing: 3,
      post: sd.post, postSpacing: sd.spacing, top: sd.top, cap: 'none', bottom: sd.bottom, infill: sd.infill, postTops: 'under',
      orient: { post: 'std', top: 'std', bottom: 'std', infill: 'std', gateFrame: 'std' },
      orn: { collars: true, basketEvery: 3, scrolls: 2, finials: true },
      handrail: { mode: 'stairs', section: 'P1.5STD', height: 36, ends: 'return', bracketSpacing: 48 },
      gateFrame: 'MT1.5x1.5x11',
      mounting: 'top-plate', plate: 'PL5x5x1/2', fasciaPlate: 'PL4x10x1/2', substrate: 'concrete',
      finish: 'duplex', color: 'black',
      fittingsMfr: 'R&B Wagner', parts: {},
    },
    gates: [],
    markup: { ...lib.rates.markup },
    clarifications: lib.rates.clarifications,
    scopeNotes: '',
  };
}

/**
 * Switch a project's code basis (#2). Guard heights follow the new basis' defaults
 * unless the user overrode them (any value other than the old basis' default); an
 * override is kept, raised to the new minimum if it falls short.
 */
export function applyCodeBasis(p, newKey, oldKey = 'IRC2021') {
  const basisOf = (k) => (k === 'CUSTOM' ? { ...CODE_BASES.CUSTOM, ...(p.code?.custom || {}) } : CODE_BASES[k]);
  const b = basisOf(newKey), ob = basisOf(oldKey) || CODE_BASES.IRC2021;
  if (!b) return p;
  const sys = p.system;
  for (const k of ['guardHeight', 'stairGuardHeight']) {
    const overridden = Math.abs(sys[k] - ob[k]) > 0.01;
    sys[k] = overridden ? Math.max(sys[k], b[k]) : b[k];
  }
  return p;
}

/** Apply a style's recommended members (keeps layout, mounting, finish). */
export function applyStyle(sys, style) {
  const d = STYLE_DEFAULTS[style];
  sys.style = style;
  sys.look = '';
  sys.cap = 'none';
  if (!d) return;
  if (d.post !== 'none') sys.post = d.post;
  if (d.top !== 'none') sys.top = d.top;
  sys.bottom = d.bottom;
  if (!['GLASS', 'MESH'].includes(d.infill)) sys.infill = d.infill;
  sys.postSpacing = d.spacing;
  if (d.gap) sys.gap = d.gap;
  sys.postTops = style === 'ornamental' ? 'above' : 'under';
  if (style === 'cable') sys.cableSpacing = 3;
}

/**
 * Apply a look-book design: its base style, the shared frame (posts, cap over channel,
 * channel bottom rail, 5'-9" bays, 3" clear) and its pickets. Keeps layout, guard
 * heights, mounting, material and finish; sets the color to black.
 */
export function applyLook(sys, key) {
  const L = LOOKS[key];
  if (!L) { sys.look = ''; return; }
  applyStyle(sys, L.style);
  const F = LOOK_FRAME;
  Object.assign(sys, { look: key, post: F.post, top: F.top, cap: F.cap, bottom: F.bottom, infill: L.infill, gap: L.gap, postSpacing: F.spacing, bottomGap: F.bottomGap, postTops: 'under', color: 'black' });
  sys.orient = { ...(sys.orient || {}), post: 'std', top: 'std', bottom: 'std', infill: L.orient || 'std' };
}

/** Make sure older / imported projects have every field the UI expects. */
export function normalizeProject(p, lib) {
  const base = newProject(lib, p?.layout?.template || 'stoop');
  const merge = (a, b) => {
    for (const k of Object.keys(a)) {
      if (b[k] === undefined) b[k] = deepClone(a[k]);
      else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && b[k] && typeof b[k] === 'object') merge(a[k], b[k]);
    }
    return b;
  };
  return merge(base, p || {});
}

// ---------------- store with undo/redo ----------------
export function createStore(project, lib) {
  const listeners = new Set();
  const undo = [], redo = [];
  let lastPush = 0;
  const store = {
    project, lib,
    get(path) { return getPath(store.project, path); },
    /** set a project value; coalesces rapid edits (typing, sliders) into one undo step */
    set(path, value, { coalesce = true } = {}) {
      const now = Date.now();
      if (!coalesce || now - lastPush > 600) { undo.push(JSON.stringify(store.project)); if (undo.length > 120) undo.shift(); redo.length = 0; }
      lastPush = now;
      setPath(store.project, path, value);
      store.project.updatedAt = now;
      store.emit('project');
    },
    /** mutate with a function (one undo step) */
    mutate(fn, what = 'project') {
      undo.push(JSON.stringify(store.project)); if (undo.length > 120) undo.shift(); redo.length = 0; lastPush = 0;
      fn(store.project); store.project.updatedAt = Date.now();
      store.emit(what);
    },
    replace(p) { undo.length = 0; redo.length = 0; store.project = p; store.emit('load'); },
    canUndo: () => undo.length > 0, canRedo: () => redo.length > 0,
    undo() { if (!undo.length) return; redo.push(JSON.stringify(store.project)); store.project = JSON.parse(undo.pop()); lastPush = 0; store.emit('history'); },
    redo() { if (!redo.length) return; undo.push(JSON.stringify(store.project)); store.project = JSON.parse(redo.pop()); lastPush = 0; store.emit('history'); },
    setLib(lib2) { store.lib = lib2; store.emit('library'); },
    on(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    emit(what) { for (const fn of listeners) fn(what); },
  };
  return store;
}

/** Fill gaps in a saved / imported library from the current defaults (new sections, new rate keys). */
export function normalizeLibrary(lib) {
  const d = defaultLibrary();
  if (!lib || !Array.isArray(lib.sections) || !Array.isArray(lib.catalog) || !lib.rates) return d;
  const keys = new Set(lib.sections.map((s) => s.key));
  for (const s of d.sections) if (!keys.has(s.key)) lib.sections.push(s);
  const fill = (a, b) => { for (const k of Object.keys(a)) { if (b[k] === undefined) b[k] = deepClone(a[k]); else if (a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) && typeof b[k] === 'object') fill(a[k], b[k]); } };
  fill(d.rates, lib.rates);
  lib.company ||= {}; fill(d.company, lib.company);
  lib.report ||= {}; fill(d.report, lib.report);
  if (!lib.catalog.length) lib.catalog = d.catalog;
  return lib;
}
