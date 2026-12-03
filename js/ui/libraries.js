// filename: web/js/ui/libraries.js
// Libraries dialog: sections, purchased-parts catalog (with CSV import/export),
// labor & production rates, finishes and default markups. Edits a working copy;
// nothing changes until Save.

import { openDialog, exportBox, pickFile, confirmBox, toast } from './dialogs.js';
import { MANUFACTURERS, ROLES, catalogToCSV, mergeCatalogCSV } from '../data/catalog.js';
import { weightPerFt, area, sectionModulus, screenable, isVerified } from '../data/sections.js';
import { FAMILIES, USES, SHAPES, sectionsToCSV, planSectionImport, applySectionImport, validateSection } from '../data/sectionsCSV.js';
import { defaultLibrary } from '../state.js';
import { STYLES } from '../state.js';
import { esc, getPath, setPath, deepClone, money, uid } from '../util.js';
import { icon } from './icons.js';

// ---- section display: shop notation, not decimals ----
const SHORT = { tube: 'HSS', mtube: 'Mech tube', pipe: 'Pipe', rtube: 'Round tube', bar: 'Bar', angle: 'Angle', chan: 'Channel', cable: 'Cable' };
const GAUGE = { 0.028: 22, 0.035: 20, 0.049: 18, 0.065: 16, 0.072: 15, 0.083: 14, 0.095: 13, 0.109: 12, 0.12: 11, 0.134: 10 };
/** 1.5 -> 1-1/2, 0.1875 -> 3/16; anything not on a 1/64 falls back to .065 style */
export function frac(v) {
  if (!(v > 0)) return '';
  const n64 = Math.round(v * 64);
  if (Math.abs(n64 - v * 64) > 0.02) return v.toFixed(3).replace(/^0\./, '.');
  const whole = Math.floor(n64 / 64); let n = n64 - whole * 64, d = 64;
  while (n && n % 2 === 0) { n /= 2; d /= 2; }
  return n ? (whole ? `${whole}-${n}/${d}` : `${n}/${d}`) : String(whole);
}
/** wall: gauge where it is one (16 ga), else a fraction or decimal */
export function wall(t) {
  const g = Object.entries(GAUGE).find(([k]) => Math.abs(+k - t) < 0.0015);
  if (g && Math.abs(t * 64 - Math.round(t * 64)) > 0.02) return `${g[1]} ga`;
  return frac(t);
}
export function sectionDims(s) {
  switch (s.shape) {
    case 'round': return `${s.family === 'pipe' ? (+s.a).toFixed(3).replace(/^0/, '') : frac(s.a)} OD × ${wall(s.t)}`;
    case 'sqbar': return `${frac(s.a)} sq`;
    case 'rdbar': return `${frac(s.a)} dia`;
    case 'flat': return `${frac(Math.min(s.a, s.b))} × ${frac(Math.max(s.a, s.b))}`;
    case 'cable': return `${frac(s.a)} dia`;
    default: return `${frac(s.a)} × ${frac(s.b)} × ${wall(s.t)}`;
  }
}
const FAM_ORDER = ['tube', 'mtube', 'pipe', 'rtube', 'bar', 'angle', 'chan', 'cable'];
const bySize = (x, y) => (FAM_ORDER.indexOf(x.family) - FAM_ORDER.indexOf(y.family)) || (Math.max(x.a, x.b) - Math.max(y.a, y.b)) || (Math.min(x.a, x.b) - Math.min(y.a, y.b)) || ((x.t || 0) - (y.t || 0));
const srcOf = (s) => (String(s.key).startsWith('DB_') ? 'imported' : s.custom ? 'custom' : 'builtin');

const ORN_LABELS = { ring: 'Rolled ring', rung: 'Rung', arch: 'Bent arch (pair of legs)', belly: 'Belly bar, bent', loop: 'Racetrack loop', lozenge: 'Lozenge', twist: 'Twisted section', shortPicket: 'Short picket', quatrefoil: 'Rolled quatrefoil', scroll: 'Frieze scroll', rolled: 'Rolled rail (per bay)' };
const TABS = [['parts', 'Parts catalog'], ['sections', 'Sections'], ['labor', 'Labor & rates'], ['finish', 'Finishes & markups'], ['data', 'Backup']];

export function openLibraries(app, tab = 'parts') {
  let work = deepClone(app.store.lib);
  let cur = tab; let dirty = false;
  const filt = { role: '', mfr: '', q: '' };
  const sfilt = { family: '', use: '', q: '', src: '', vis: '', mat: '' };
  let secPlan = null; // pending section CSV import (preview)
  const tabsHTML = () => `<div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button data-ltab="${k}" role="tab" aria-selected="${k === cur}">${l}</button>`).join('')}</div>`;
  const api = openDialog({
    title: 'Libraries', tabs: tabsHTML(),
    foot: `<span id="libDirty" style="margin-right:auto;color:var(--ink-3);align-self:center"></span><button class="btn" data-cancel>Close</button><button class="btn primary" data-save>${icon('save')}Save library</button>`,
  });
  const root = api.root;
  const markDirty = () => { dirty = true; root.querySelector('#libDirty').textContent = 'Unsaved changes'; };
  const n = (v, d = 2) => (v == null || v === '' ? '' : +(+v).toFixed(d));
  const isN = (t) => t === 'num' || t === 'nnum' || t === 'pos';
  const inp = (path, v, t = 'num', w = '') => `<input class="inp ${isN(t) ? 'num' : ''}" data-lp="${path}" data-t="${t}" value="${esc(v ?? '')}" ${isN(t) ? 'inputmode="decimal"' : ''} style="${w}">`;

  /** sections matching the Sections-tab filters (q already lower-cased, spaces removed) */
  const matchSections = (q) => work.sections.filter((s) => (s.shape !== 'cable' || sfilt.family === 'cable')
    && (!sfilt.family || s.family === sfilt.family || (sfilt.family === 'rtube' && s.shape === 'round' && s.family === 'tube'))
    && (!sfilt.use || (s.uses || []).includes(sfilt.use))
    && (!sfilt.src || srcOf(s) === sfilt.src)
    && (!sfilt.vis || (sfilt.vis === 'hidden') === !!s.hidden)
    && (!sfilt.mat || (s.mat || 'steel') === sfilt.mat)
    && (!q || `${s.key}|${s.name}|${s.grade || ''}|${sectionDims(s)}|${s.a}|${s.b}|${s.t}|${s.source || ''}`.toLowerCase().replace(/×/g, 'x').replace(/\s+/g, '').includes(q)));
  const R = {
    parts() {
      const list = work.catalog.filter((p) => (!filt.role || p.role === filt.role) && (!filt.mfr || p.mfr === filt.mfr) && (!filt.q || `${p.name} ${p.partNo} ${p.mfr}`.toLowerCase().includes(filt.q.toLowerCase())));
      return `<div class="banner">${icon('book')}<div>Prices ship as placeholders and part numbers blank. Type over them, or import a CSV with columns <b>mfr, role, partNo, name, unit, price</b> (an <b>id</b> column updates existing rows). Roles: ${Object.keys(ROLES).join(', ')}.</div></div>
        <div class="lib-tools">
          <select class="inp" data-f="role"><option value="">All roles</option>${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${filt.role === k ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select>
          <select class="inp" data-f="mfr"><option value="">All makers</option>${MANUFACTURERS.map((m) => `<option ${filt.mfr === m ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select>
          <input class="inp" data-f="q" placeholder="Search" value="${esc(filt.q)}" style="width:180px">
          <span style="flex:1"></span>
          <button class="btn small" data-do="importCSV">${icon('up')}Import CSV</button>
          <button class="btn small" data-do="exportCSV">${icon('down')}Export CSV</button>
          <button class="btn small primary" data-do="addPart">${icon('plus')}Add part</button>
        </div>
        <div class="tbl-wrap"><table class="lib-table"><thead><tr><th>Role</th><th>Maker</th><th>Part #</th><th>Description</th><th>Unit</th><th class="n">Price</th><th></th></tr></thead><tbody>
        ${list.map((p) => { const i = work.catalog.indexOf(p); return `<tr>
          <td><select class="inp" data-lp="catalog.${i}.role" data-t="text">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}" ${k === p.role ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}</select></td>
          <td><select class="inp" data-lp="catalog.${i}.mfr" data-t="text">${MANUFACTURERS.map((m) => `<option ${m === p.mfr ? 'selected' : ''}>${esc(m)}</option>`).join('')}</select></td>
          <td>${inp(`catalog.${i}.partNo`, p.partNo, 'text', 'width:110px')}</td>
          <td>${inp(`catalog.${i}.name`, p.name, 'text', 'min-width:220px')}</td>
          <td><span class="tag">${esc(p.unit)}</span></td>
          <td class="n">${inp(`catalog.${i}.price`, p.price, 'num', 'width:90px;text-align:right')}${p.placeholder ? '<br><span class="tag ph">placeholder</span>' : ''}</td>
          <td><button class="x-btn" data-del="${esc(p.id)}" title="Delete" aria-label="Delete part">${icon('trash')}</button></td></tr>`; }).join('')}
        </tbody></table></div>
        <p style="color:var(--ink-3);font-size:13px">${list.length} of ${work.catalog.length} parts shown.</p>`;
    },
    sections() {
      const fx = (v) => (v == null || v === '' ? '' : +(+v).toFixed(4));
      const usedBy = new Set(Object.values(app.store.project.system || {}).filter((v) => typeof v === 'string').concat(app.store.project.system?.handrail?.section || []));
      if (secPlan) {
        const P = secPlan, cnt = (a) => P.rows.filter((r) => r.action === a).length;
        const label = { add: 'Add', update: 'Update', unchanged: 'No change' };
        return `<div class="banner">${icon('book')}<div><b>Import preview.</b> ${cnt('add')} to add, ${cnt('update')} to update, ${cnt('unchanged')} unchanged${P.errors.length ? `, <b style="color:var(--fail)">${P.errors.length} row${P.errors.length > 1 ? 's' : ''} rejected</b>` : ''}. Nothing is deleted. Rejected rows are skipped; fix them in the file and import again.</div></div>
          ${P.errors.length ? `<div class="group"><h3>Rejected rows</h3><table class="lib-table"><thead><tr><th>Line</th><th>Key</th><th>Problem</th></tr></thead><tbody>${P.errors.map((e) => `<tr><td class="num">${e.line}</td><td>${esc(e.key)}</td><td style="color:var(--fail)">${esc(e.msg)}</td></tr>`).join('')}</tbody></table></div>` : ''}
          <div class="tbl-wrap"><table class="lib-table"><thead><tr><th>Line</th><th></th><th>Key</th><th>Section</th><th>Changes / notes</th></tr></thead><tbody>
          ${P.rows.filter((r) => r.action !== 'unchanged').map((r) => `<tr><td class="num">${r.line}</td><td><span class="tag">${label[r.action]}</span></td><td>${esc(r.key)}</td><td>${esc(r.section.name)}</td><td style="font-size:13px">${esc(r.changes.join(', '))}${r.warnings.length ? `<div style="color:var(--warn)">${r.warnings.map(esc).join('<br>')}</div>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" style="color:var(--ink-3)">Every valid row matches the library already.</td></tr>'}
          </tbody></table></div>
          <div style="display:flex;gap:8px;margin-top:12px"><button class="btn primary" data-do="applySecImport" ${cnt('add') + cnt('update') ? '' : 'disabled'}>Apply ${cnt('add') + cnt('update')} change${cnt('add') + cnt('update') === 1 ? '' : 's'}</button><button class="btn" data-do="cancelSecImport">Cancel</button></div>`;
      }
      const q = sfilt.q.toLowerCase().replace(/\s+/g, ''); // so 1x1 finds 1 x 1
      const list = matchSections(q).sort(bySize);
      const nImp = work.sections.filter((s) => srcOf(s) === 'imported').length, nImpShown = work.sections.filter((s) => srcOf(s) === 'imported' && !s.hidden).length;
      const dims = sectionDims;
      return `<div class="banner">${icon('book')}<div>Weights and section moduli are <b>computed</b> from the dimensions unless you enter a <b>verified</b> lb/ft or S<sub>x</sub> from a mill or supplier table. Leave $/ft blank to price by weight × $/lb. Built-in sizes keep their geometry; add your own or import a CSV (columns <b>${esc(['key', 'name', 'family', 'shape', 'a', 'b', 't', 'uses', 'stockFt', 'costPerFt', 'wtPerFt', 'Sx', 'source'].join(', '))}</b>; uses separated by <b>;</b>).</div></div>
        <div class="lib-tools">
          <select class="inp" data-sf="family"><option value="">All profiles</option>${Object.entries(FAMILIES).filter(([k]) => k !== 'cable').map(([k, l]) => `<option value="${k}" ${sfilt.family === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
          <select class="inp" data-sf="use"><option value="">All uses</option>${USES.map((u) => `<option ${sfilt.use === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
          <select class="inp" data-sf="src"><option value="">All sources</option>${[['builtin', 'Built-in'], ['imported', `Imported steel DB (${nImp})`], ['custom', 'Custom']].map(([k, l]) => `<option value="${k}" ${sfilt.src === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <select class="inp" data-sf="vis"><option value="">Shown & hidden</option><option value="shown" ${sfilt.vis === 'shown' ? 'selected' : ''}>Shown in pickers</option><option value="hidden" ${sfilt.vis === 'hidden' ? 'selected' : ''}>Hidden</option></select>
          <select class="inp" data-sf="mat"><option value="">Any material</option>${['steel', 'stainless', 'aluminum'].map((m) => `<option value="${m}" ${sfilt.mat === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
          <input class="inp" data-sf="q" placeholder="Search, e.g. 1x1, 16ga, A500" value="${esc(sfilt.q)}" style="width:200px">
          <span style="flex:1"></span>
          <button class="btn small" data-do="importSecCSV">${icon('up')}Import CSV</button>
          <button class="btn small" data-do="exportSecCSV">${icon('down')}Export CSV</button>
        </div>
        ${nImp ? `<div class="note" style="margin:0 0 10px">${nImp} sizes imported from a steel database, ${nImpShown} shown in the size pickers. ${nImpShown < nImp ? '<a href="#" data-do="viewImported">List the imported sizes</a>, search the ones you stock, then <b>Show all matching</b>.' : ''}</div>` : ''}
        <div class="tbl-wrap"><table class="lib-table sec-table"><thead><tr><th title="Offered in the size pickers">Show</th><th>Section</th><th>Profile</th><th>a × b × t (in)</th><th>Uses</th><th class="n">lb/ft</th><th class="n">Verified lb/ft</th><th class="n">S<sub>x</sub> in³</th><th class="n">Stock ft</th><th class="n">$/ft override</th><th></th></tr></thead><tbody>
        ${list.slice(0, 400).map((s) => { const i = work.sections.indexOf(s); const src = srcOf(s), ed = src === 'custom'; return `<tr>
          <td><input type="checkbox" data-lp="sections.${i}.hidden" data-t="notbool" ${s.hidden ? '' : 'checked'} aria-label="Show ${esc(s.name)} in pickers"></td>
          <td>${ed ? inp(`sections.${i}.name`, s.name, 'text', 'min-width:200px') : esc(s.name)}${src !== 'builtin' ? ` <span class="tag">${src}</span>` : ''}${usedBy.has(s.key) ? ' <span class="tag">in this bid</span>' : ''}${s.source ? `<div style="font-size:12px;color:var(--ink-3)">${esc(s.source)}</div>` : ''}</td>
          <td style="font-size:13px;white-space:nowrap" title="${esc(FAMILIES[s.family] || s.family)}">${esc(SHORT[s.family] || s.family)}${s.mat ? `<div style="font-size:12px;color:var(--ink-3)">${esc(s.mat)}${s.grade ? ` · ${esc(s.grade)}` : ''}</div>` : ''}</td>
          <td class="num" style="white-space:nowrap">${ed && s.shape !== 'cable' ? `${inp(`sections.${i}.a`, s.a, 'pos', 'width:58px')}${['round', 'sqbar', 'rdbar'].includes(s.shape) ? '' : ` × ${inp(`sections.${i}.b`, s.b, 'pos', 'width:58px')}`}${['rect', 'round', 'chan', 'angle'].includes(s.shape) ? ` × ${inp(`sections.${i}.t`, s.t, 'pos', 'width:62px')}` : ''}` : esc(dims(s))}</td>
          <td style="color:var(--ink-3);font-size:12.5px;max-width:150px">${esc((s.uses || []).join(' · '))}</td>
          <td class="n num">${weightPerFt(s).toFixed(2)} <span class="tag">${isVerified(s, 'wtPerFt') ? 'verified' : 'calc'}</span></td>
          <td class="n">${s.shape === 'cable' ? '' : inp(`sections.${i}.wtPerFt`, s.wtPerFt, 'nnum', 'width:70px;text-align:right')}</td>
          <td class="n">${s.shape === 'cable' ? '' : `${inp(`sections.${i}.Sx`, s.Sx, 'nnum', 'width:70px;text-align:right')}<div style="font-size:12px;color:var(--ink-3)">${screenable(s) ? `calc ${sectionModulus({ ...s, Sx: null }).toFixed(3)}` : 'not screened'}</div>`}</td>
          <td class="n">${inp(`sections.${i}.stockFt`, s.stockFt, 'num', 'width:60px;text-align:right')}</td><td class="n">${inp(`sections.${i}.costPerFt`, s.costPerFt, 'nnum', 'width:80px;text-align:right')}</td>
          <td>${s.custom ? `<button class="x-btn" data-delsec="${esc(s.key)}" aria-label="Delete section">${icon('trash')}</button>` : ''}</td></tr>`; }).join('')}
        </tbody></table></div>
        <p style="color:var(--ink-3);font-size:13px">${list.length} of ${work.sections.length} sections match${list.length > 400 ? ' (first 400 listed — narrow the filter)' : ''}. ${work.sections.filter((x) => x.hidden).length} hidden from the pickers. <a href="#" data-do="showAll">Show all ${list.length} matching</a> · <a href="#" data-do="hideAll">Hide all ${list.length} matching</a>. Rotating a member (face ↔ depth) is done per bid in the Members step.</p>
        <div class="group"><h3>Add a section</h3><div class="formgrid">
          <div class="q"><label>Name</label><input class="inp" id="ns_name" placeholder="1 x 1 x 11ga tube"></div>
          <div class="q"><label>Shape</label><select class="inp" id="ns_shape">${[['rect', 'Rect / square tube'], ['round', 'Round pipe / tube'], ['sqbar', 'Square bar'], ['rdbar', 'Round bar'], ['flat', 'Flat bar'], ['angle', 'Angle'], ['chan', 'Channel']].filter(([k]) => SHAPES.includes(k)).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
          <div class="q"><label>Profile family</label><select class="inp" id="ns_family"><option value="">Auto from shape</option>${Object.entries(FAMILIES).filter(([k]) => k !== 'cable').map(([k, l]) => `<option value="${k}">${esc(l)}</option>`).join('')}</select></div>
          <div class="q"><label>Face a (in) — width seen / height of rail / OD</label><input class="inp num" id="ns_a" inputmode="decimal" placeholder="1"></div>
          <div class="q"><label>Depth b (in) — out of plane</label><input class="inp num" id="ns_b" inputmode="decimal" placeholder="1"></div>
          <div class="q"><label>Wall / thickness t (in) — decimal, e.g. 11ga = 0.120</label><input class="inp num" id="ns_t" inputmode="decimal" placeholder="0.120"></div>
          <div class="q"><label>Verified lb/ft (optional)</label><input class="inp num" id="ns_wt" inputmode="decimal" placeholder="from the supplier table"></div>
          <div class="q"><label>Verified S<sub>x</sub> in³ (optional)</label><input class="inp num" id="ns_sx" inputmode="decimal" placeholder="out-of-plane"></div>
          <div class="q"><label>Use as</label><div style="display:flex;flex-wrap:wrap;gap:8px 14px;padding-top:6px">${USES.map((u) => `<label style="font-weight:500"><input type="checkbox" value="${u}" class="ns_use"> ${u}</label>`).join('')}</div></div>
        </div><button class="btn small primary" style="margin-top:12px" data-do="addSection">${icon('plus')}Add section</button></div>`;
    },
    labor() {
      const r = work.rates, pr = r.production;
      const f = (label, path, v, suffix = '') => `<div class="q"><label>${label}${suffix ? `<span class="val">${suffix}</span>` : ''}</label>${inp(path, v)}</div>`;
      return `<div class="group"><h3>Labor rates</h3><div class="formgrid">
          ${f('Shop rate', 'rates.labor.shopRate', r.labor.shopRate, '$/hr')}${f('Field rate', 'rates.labor.fieldRate', r.labor.fieldRate, '$/hr')}${f('Drafting rate', 'rates.labor.draftRate', r.labor.draftRate, '$/hr')}${f('Install crew size', 'rates.labor.crewSize', r.labor.crewSize, 'people')}</div></div>
        <div class="group"><h3>Material</h3><div class="formgrid">
          ${f('Carbon steel', 'rates.material.perLb.steel', r.material.perLb.steel, '$/lb')}${f('Stainless', 'rates.material.perLb.stainless', r.material.perLb.stainless, '$/lb')}${f('Aluminum', 'rates.material.perLb.aluminum', r.material.perLb.aluminum, '$/lb')}${f('Plate (steel)', 'rates.material.platePerLb', r.material.platePerLb, '$/lb')}${f('Waste', 'rates.material.wastePct', r.material.wastePct, '%')}
          <div class="q"><label>Buy full stock lengths</label><select class="inp" data-lp="rates.material.buyFullSticks" data-t="bool"><option value="true" ${r.material.buyFullSticks ? 'selected' : ''}>Yes — price whole sticks</option><option value="false" ${!r.material.buyFullSticks ? 'selected' : ''}>No — price net + waste</option></select></div></div></div>
        <div class="group"><h3>Shop fabrication <span class="sub">hours</span></h3><div class="formgrid">
          ${Object.keys(pr.fabPerLF).map((k) => f(`${STYLES[k]?.name || k}`, `rates.production.fabPerLF.${k}`, pr.fabPerLF[k], 'hr / LF')).join('')}
          ${f('Stair multiplier', 'rates.production.stairFactor', pr.stairFactor, '×')}${f('Ramp multiplier', 'rates.production.rampFactor', pr.rampFactor, '×')}
          ${f('Per post', 'rates.production.fabPerPost', pr.fabPerPost)}${f('Per corner / junction', 'rates.production.fabPerCorner', pr.fabPerCorner)}${f('Per gate', 'rates.production.fabPerGate', pr.fabPerGate)}
          ${f('Handrail per LF', 'rates.production.fabHandrailPerLF', pr.fabHandrailPerLF)}${f('Per bracket', 'rates.production.fabPerBracket', pr.fabPerBracket)}${f('Per casting', 'rates.production.fabPerCasting', pr.fabPerCasting)}</div></div>
        <div class="group"><h3>Look-book ornament <span class="sub">hours per piece, on top of the per-LF rate</span></h3><div class="formgrid">
          ${Object.entries(ORN_LABELS).map(([k, l]) => f(l, `rates.production.fabOrn.${k}`, pr.fabOrn?.[k] ?? 0, 'hr')).join('')}</div></div>
        <div class="group"><h3>Field install <span class="sub">hours</span></h3><div class="formgrid">
          ${f('Per LF of railing', 'rates.production.installPerLF', pr.installPerLF)}
          ${Object.keys(pr.installPerPost).map((k) => f(`Per post — ${k}`, `rates.production.installPerPost.${k}`, pr.installPerPost[k])).join('')}
          ${f('Per gate', 'rates.production.installPerGate', pr.installPerGate)}${f('Per wall bracket', 'rates.production.installPerBracket', pr.installPerBracket)}${f('Per glass panel', 'rates.production.installPerGlassPanel', pr.installPerGlassPanel)}</div></div>
        <div class="group"><h3>Drafting, measure & other</h3><div class="formgrid">
          ${f('Drafting base', 'rates.production.draftingBase', pr.draftingBase, 'hr')}${f('Drafting per LF', 'rates.production.draftingPerLF', pr.draftingPerLF, 'hr')}${f('Field measure', 'rates.production.fieldMeasure', pr.fieldMeasure, 'hr')}
          ${f('Shop consumables', 'rates.other.shopConsumablesPerHr', r.other.shopConsumablesPerHr, '$ / shop hr')}${f('Delivery', 'rates.other.delivery', r.other.delivery, '$')}${f('Mobilization per trip', 'rates.other.mobilizationPerTrip', r.other.mobilizationPerTrip, '$')}${f('Trips', 'rates.other.trips', r.other.trips)}
          ${f('Permit allowance', 'rates.other.permitAllowance', r.other.permitAllowance, '$')}${f('Engineering allowance', 'rates.other.engineeringAllowance', r.other.engineeringAllowance, '$')}</div></div>`;
    },
    finish() {
      const r = work.rates;
      return `<div class="group"><h3>Finishes</h3><table class="lib-table"><thead><tr><th>Finish</th><th class="n">$/lb</th><th class="n">Weight ×</th><th class="n">$/sq ft</th><th class="n">Minimum $</th></tr></thead><tbody>
        ${Object.entries(r.finish).map(([k, v]) => `<tr><td>${esc(v.name)}</td><td class="n">${inp(`rates.finish.${k}.perLb`, v.perLb, 'num', 'width:80px;text-align:right')}</td><td class="n">${inp(`rates.finish.${k}.weightFactor`, v.weightFactor ?? 1, 'num', 'width:64px;text-align:right')}</td><td class="n">${inp(`rates.finish.${k}.perSqft`, v.perSqft, 'num', 'width:80px;text-align:right')}</td><td class="n">${inp(`rates.finish.${k}.minCharge`, v.minCharge, 'num', 'width:90px;text-align:right')}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="group"><h3>Default markups <span class="sub">for new bids</span></h3><div class="formgrid">
          ${Object.entries({ materialPct: 'Material markup %', overheadPct: 'Labor overhead %', contingencyPct: 'Contingency %', profitPct: 'Profit %', taxOnMaterialPct: 'Sales tax on material %' }).map(([k, l]) => `<div class="q"><label>${l}</label>${inp(`rates.markup.${k}`, r.markup[k])}</div>`).join('')}</div>
          <div class="help" style="font-size:13px;color:var(--ink-3);margin-top:8px">The open bid keeps its own markups (Review step). <a href="#" data-do="applyMarkup">Apply these to the open bid</a></div></div>
        <div class="group"><h3>Company & branding</h3><p style="margin:0">Company details, logo, colors and report wording are in <a href="#" data-do="openSettings">Settings &amp; branding</a>.</p></div>
        <div class="group"><h3>Default clarifications & exclusions</h3><textarea class="inp" rows="7" data-lp="rates.clarifications" data-t="text">${esc(r.clarifications)}</textarea></div>`;
    },
    data() {
      return `<p style="margin-top:0">The library is shared by every bid${app.storage.mode === 'server' ? ' on the shop server' : ' in this browser'}. Back it up or move it to another machine as JSON.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" data-do="exportLib">${icon('down')}Export library JSON</button>
          <button class="btn" data-do="importLib">${icon('up')}Import library JSON</button>
          <button class="btn danger" data-do="resetLib">Reset everything to defaults</button></div>
        <p style="color:var(--ink-3);font-size:13px;margin-top:16px">${work.catalog.length} parts · ${work.sections.length} sections · storage: ${esc(app.storage.label)}</p>`;
    },
  };


  const draw = () => {
    root.querySelector('.tabs').outerHTML = tabsHTML();
    api.setBody(R[cur]());
  };
  draw();

  root.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-ltab]'); if (t) { cur = t.dataset.ltab; draw(); return; }
    if (e.target.closest('[data-cancel]')) {
      if (dirty && !(await confirmBox('Discard unsaved library changes?', { ok: 'Discard', danger: true }))) return;
      api.close(); return;
    }
    if (e.target.closest('[data-save]')) { await app.setLibrary(work); dirty = false; root.querySelector('#libDirty').textContent = 'Saved'; toast('Library saved'); return; }
    const del = e.target.closest('[data-del]'); if (del) { work.catalog = work.catalog.filter((p) => p.id !== del.dataset.del); markDirty(); draw(); return; }
    const ds = e.target.closest('[data-delsec]'); if (ds) {
      const k = ds.dataset.delsec, sys = app.store.project.system || {};
      const inBid = [sys.post, sys.top, sys.bottom, sys.infill, sys.gateFrame, sys.handrail?.section].includes(k);
      if (inBid && !window.confirm('This size is used in the open bid. Delete it anyway? The bid will fall back to the style default and flag it in the code check.')) return;
      work.sections = work.sections.filter((s) => s.key !== k); markDirty(); draw(); return;
    }
    const d = e.target.closest('[data-do]'); if (!d) return;
    e.preventDefault();
    const act = d.dataset.do;
    if (act === 'addPart') { const role = filt.role || 'wallBracket'; work.catalog.unshift({ id: uid('u'), role, mfr: filt.mfr || 'Shop / generic', name: 'New part', partNo: '', unit: ROLES[role].unit, price: 0, placeholder: false }); markDirty(); draw(); }
    if (act === 'exportCSV') exportBox('Parts catalog CSV', 'railflow-parts.csv', catalogToCSV(work.catalog), 'text/csv');
    if (act === 'importCSV') {
      const f = await pickFile('.csv,text/csv'); if (!f) return;
      const r = mergeCatalogCSV(work.catalog, f.text); work.catalog = r.catalog; markDirty(); draw();
      toast(`Imported: ${r.added} added, ${r.updated} updated${r.skipped ? `, ${r.skipped} skipped (unknown role)` : ''}`, 4000);
    }
    if (act === 'addSection') {
      const v = (id) => root.querySelector(id).value.trim();
      const uses = [...root.querySelectorAll('.ns_use:checked')].map((x) => x.value);
      const r = validateSection({ key: `C_${uid('s')}`.replace(/[^A-Za-z0-9_]/g, ''), name: v('#ns_name'), shape: v('#ns_shape'), family: v('#ns_family'), a: v('#ns_a'), b: v('#ns_b'), t: v('#ns_t'), uses, wtPerFt: v('#ns_wt'), Sx: v('#ns_sx') });
      if (r.errors.length) { toast(r.errors[0], 4500); return; }
      if (work.sections.some((s) => s.name.trim().toLowerCase() === r.section.name.toLowerCase())) { toast('A section with that name already exists'); return; }
      work.sections.push({ ...r.section, custom: true }); markDirty(); draw(); toast(`Added ${r.section.name}${r.warnings.length ? ' — ' + r.warnings[0] : ''}`, r.warnings.length ? 5000 : 2600);
    }
    if (act === 'viewImported') { Object.assign(sfilt, { src: 'imported', vis: '', q: '' }); draw(); return; }
    if (act === 'showAll' || act === 'hideAll') {
      const hit = matchSections(sfilt.q.toLowerCase().replace(/\s+/g, ''));
      for (const s of hit) s.hidden = act === 'hideAll';
      markDirty(); draw(); return;
    }
    if (act === 'exportSecCSV') exportBox('Sections CSV', 'railflow-sections.csv', sectionsToCSV(work.sections), 'text/csv');
    if (act === 'importSecCSV') {
      const f = await pickFile('.csv,text/csv'); if (!f) return;
      const plan = planSectionImport(work.sections, f.text);
      if (plan.headerError) { toast(`Import failed: ${plan.headerError}`, 5000); return; }
      secPlan = plan; cur = 'sections'; draw();
    }
    if (act === 'cancelSecImport') { secPlan = null; draw(); }
    if (act === 'applySecImport' && secPlan) {
      const r = applySectionImport(work.sections, secPlan); work.sections = r.sections; secPlan = null; markDirty(); draw();
      toast(`Sections: ${r.added} added, ${r.updated} updated${r.rejected ? `, ${r.rejected} rejected` : ''}. Save library to keep them.`, 4500);
    }
    if (act === 'openSettings') { if (dirty && !window.confirm('Leave Libraries without saving?')) return; app.openSettings('brand'); return; }
    if (act === 'applyMarkup') { app.store.mutate((p) => { p.markup = { ...work.rates.markup }; }); toast('Markups applied to this bid'); }
    if (act === 'exportLib') exportBox('Library JSON', 'railflow-library.json', JSON.stringify(work, null, 1), 'application/json');
    if (act === 'importLib') {
      const f = await pickFile('.json,application/json'); if (!f) return;
      try { const j = JSON.parse(f.text); if (!j.sections || !j.catalog || !j.rates) throw new Error('not a RailFlow library'); work = j; markDirty(); draw(); toast('Library loaded — Save to keep it'); }
      catch (err) { toast(`Import failed: ${err.message}`); }
    }
    if (act === 'resetLib') { if (await confirmBox('Reset sections, parts, rates and finishes to the factory defaults?', { ok: 'Reset', danger: true })) { work = defaultLibrary(); markDirty(); draw(); } }
  });
  root.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.f) { filt[el.dataset.f] = el.value; draw(); return; }
    if (el.dataset.sf && el.dataset.sf !== 'q') { sfilt[el.dataset.sf] = el.value; draw(); return; }
    const path = el.dataset.lp; if (!path) return;
    const t = el.dataset.t; let v = el.value;
    if (t === 'num') { v = parseFloat(String(v).replace(/[$,]/g, '')); if (!isFinite(v)) { el.classList.add('bad'); return; } }
    if (t === 'nnum') { v = String(v).trim() === '' ? null : parseFloat(String(v).replace(/[$,]/g, '')); if (v !== null && !isFinite(v)) { el.classList.add('bad'); return; } }
    if (t === 'pos') { v = parseFloat(String(v).replace(/[$,]/g, '')); if (!(v > 0)) { el.classList.add('bad'); return; } }
    if (t === 'bool') v = v === 'true';
    if (t === 'notbool') v = !el.checked;
    const sm = path.match(/^sections\.(\d+)\.(a|b|t|wtPerFt|Sx|name)$/);
    if (sm) { // re-validate the whole section before accepting a geometry / property edit
      const sec = work.sections[+sm[1]], trial = validateSection({ ...sec, [sm[2]]: v });
      if (trial.errors.length) { el.classList.add('bad'); toast(trial.errors[0], 4000); return; }
      if (['round', 'sqbar', 'rdbar'].includes(sec.shape) && sm[2] === 'a') sec.b = v;
    }
    el.classList.remove('bad');
    setPath(work, path, v);
    const m = path.match(/^catalog\.(\d+)\.(role|price)$/);
    if (m) { const p = work.catalog[+m[1]]; if (m[2] === 'role') p.unit = ROLES[v].unit; p.placeholder = false; }
    markDirty();
    if (m && m[2] === 'role') draw();
  });
  root.addEventListener('input', (e) => { if (e.target.dataset.sf === 'q') { sfilt.q = e.target.value; const pos = e.target.selectionStart; draw(); const q = root.querySelector('[data-sf="q"]'); q.focus(); q.setSelectionRange(pos, pos); return; } if (e.target.dataset.f === 'q') { filt.q = e.target.value; const pos = e.target.selectionStart; draw(); const q = root.querySelector('[data-f="q"]'); q.focus(); q.setSelectionRange(pos, pos); } });
  void money; void getPath; void n; void area;
}
