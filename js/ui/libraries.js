// filename: web/js/ui/libraries.js
// Libraries dialog: sections, purchased-parts catalog (with CSV import/export),
// labor & production rates, finishes and default markups. Edits a working copy;
// nothing changes until Save.

import { openDialog, exportBox, pickFile, confirmBox, toast } from './dialogs.js';
import { MANUFACTURERS, ROLES, catalogToCSV, mergeCatalogCSV } from '../data/catalog.js';
import { weightPerFt, area } from '../data/sections.js';
import { defaultLibrary } from '../state.js';
import { STYLES } from '../state.js';
import { esc, getPath, setPath, deepClone, money, uid } from '../util.js';
import { icon } from './icons.js';

const TABS = [['parts', 'Parts catalog'], ['sections', 'Sections'], ['labor', 'Labor & rates'], ['finish', 'Finishes, markups & company'], ['data', 'Backup']];

export function openLibraries(app, tab = 'parts') {
  let work = deepClone(app.store.lib);
  let cur = tab; let dirty = false;
  const filt = { role: '', mfr: '', q: '' };
  const tabsHTML = () => `<div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button data-ltab="${k}" role="tab" aria-selected="${k === cur}">${l}</button>`).join('')}</div>`;
  const api = openDialog({
    title: 'Libraries', tabs: tabsHTML(),
    foot: `<span id="libDirty" style="margin-right:auto;color:var(--ink-3);align-self:center"></span><button class="btn" data-cancel>Close</button><button class="btn primary" data-save>${icon('save')}Save library</button>`,
  });
  const root = api.root;
  const markDirty = () => { dirty = true; root.querySelector('#libDirty').textContent = 'Unsaved changes'; };
  const n = (v, d = 2) => (v == null || v === '' ? '' : +(+v).toFixed(d));
  const inp = (path, v, t = 'num', w = '') => `<input class="inp ${t === 'num' || t === 'nnum' ? 'num' : ''}" data-lp="${path}" data-t="${t}" value="${esc(v ?? '')}" ${t === 'num' || t === 'nnum' ? 'inputmode="decimal"' : ''} style="${w}">`;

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
      return `<div class="banner">${icon('book')}<div>Weights are computed from the section geometry. Leave $/ft blank to price by weight × $/lb for the job's material; enter a $/ft to override (e.g. a mill price sheet).</div></div>
        <div class="tbl-wrap"><table class="lib-table"><thead><tr><th>Section</th><th>Uses</th><th class="n">lb/ft</th><th class="n">Stock ft</th><th class="n">$/ft override</th><th></th></tr></thead><tbody>
        ${work.sections.map((s, i) => `<tr><td>${esc(s.name)}${s.custom ? ' <span class="tag">custom</span>' : ''}</td><td style="color:var(--ink-3);font-size:13px">${esc(s.uses.join(', '))}</td><td class="n num">${weightPerFt(s).toFixed(2)}</td>
          <td class="n">${inp(`sections.${i}.stockFt`, s.stockFt, 'num', 'width:70px;text-align:right')}</td><td class="n">${inp(`sections.${i}.costPerFt`, s.costPerFt, 'nnum', 'width:90px;text-align:right')}</td>
          <td>${s.custom ? `<button class="x-btn" data-delsec="${i}" aria-label="Delete section">${icon('trash')}</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="group"><h3>Add a section</h3><div class="formgrid">
          <div class="q"><label>Name</label><input class="inp" id="ns_name" placeholder="HSS 2-1/2 x 1-1/2 x 3/16 (flat)"></div>
          <div class="q"><label>Shape</label><select class="inp" id="ns_shape"><option value="rect">Rect / square tube</option><option value="round">Round pipe / tube</option><option value="sqbar">Square bar</option><option value="rdbar">Round bar</option><option value="flat">Flat bar</option></select></div>
          <div class="q"><label>Face a (in) — width seen / height of rail</label><input class="inp num" id="ns_a" inputmode="decimal" placeholder="1.5"></div>
          <div class="q"><label>Depth b (in) — out of plane</label><input class="inp num" id="ns_b" inputmode="decimal" placeholder="2.5"></div>
          <div class="q"><label>Wall t (in, tubes)</label><input class="inp num" id="ns_t" inputmode="decimal" placeholder="0.1875"></div>
          <div class="q"><label>Use as</label><div style="display:flex;flex-wrap:wrap;gap:8px 14px;padding-top:6px">${['post', 'rail', 'picket', 'hbar', 'handrail', 'frame'].map((u) => `<label style="font-weight:500"><input type="checkbox" value="${u}" class="ns_use"> ${u}</label>`).join('')}</div></div>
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
      return `<div class="group"><h3>Finishes</h3><table class="lib-table"><thead><tr><th>Finish</th><th class="n">$/lb</th><th class="n">$/sq ft</th><th class="n">Minimum $</th></tr></thead><tbody>
        ${Object.entries(r.finish).map(([k, v]) => `<tr><td>${esc(v.name)}</td><td class="n">${inp(`rates.finish.${k}.perLb`, v.perLb, 'num', 'width:80px;text-align:right')}</td><td class="n">${inp(`rates.finish.${k}.perSqft`, v.perSqft, 'num', 'width:80px;text-align:right')}</td><td class="n">${inp(`rates.finish.${k}.minCharge`, v.minCharge, 'num', 'width:90px;text-align:right')}</td></tr>`).join('')}
        </tbody></table></div>
        <div class="group"><h3>Default markups <span class="sub">for new bids</span></h3><div class="formgrid">
          ${Object.entries({ materialPct: 'Material markup %', overheadPct: 'Labor overhead %', contingencyPct: 'Contingency %', profitPct: 'Profit %', taxOnMaterialPct: 'Sales tax on material %' }).map(([k, l]) => `<div class="q"><label>${l}</label>${inp(`rates.markup.${k}`, r.markup[k])}</div>`).join('')}</div>
          <div class="help" style="font-size:13px;color:var(--ink-3);margin-top:8px">The open bid keeps its own markups (Review step). <a href="#" data-do="applyMarkup">Apply these to the open bid</a></div></div>
        <div class="group"><h3>Company <span class="sub">proposal header</span></h3><div class="formgrid">
          ${[['name', 'Company name'], ['address', 'Address'], ['phone', 'Phone'], ['email', 'Email']].map(([k, l]) => `<div class="q"><label>${l}</label>${inp(`company.${k}`, (work.company || {})[k], 'text')}</div>`).join('')}</div></div>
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
    const ds = e.target.closest('[data-delsec]'); if (ds) { work.sections.splice(+ds.dataset.delsec, 1); markDirty(); draw(); return; }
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
      const shape = v('#ns_shape'), a = parseFloat(v('#ns_a')), b = parseFloat(v('#ns_b')) || a, tt = parseFloat(v('#ns_t')) || 0;
      const uses = [...root.querySelectorAll('.ns_use:checked')].map((x) => x.value);
      if (!v('#ns_name') || !(a > 0) || !uses.length || ((shape === 'rect' || shape === 'round') && !(tt > 0))) { toast('Name, dimensions, wall (for tubes), and at least one use are required'); return; }
      const s = { key: `C_${uid('s')}`, name: v('#ns_name'), shape, a, b: shape === 'round' || shape === 'rdbar' || shape === 'sqbar' ? a : b, t: tt, uses, family: shape === 'round' ? 'pipe' : shape === 'rect' ? 'tube' : 'bar', stockFt: shape === 'rect' || shape === 'round' ? 24 : 20, costPerFt: null, custom: true };
      if (!(area(s) > 0)) { toast('Those dimensions give zero area'); return; }
      work.sections.push(s); markDirty(); draw(); toast(`Added ${s.name}`);
    }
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
    const path = el.dataset.lp; if (!path) return;
    const t = el.dataset.t; let v = el.value;
    if (t === 'num') { v = parseFloat(String(v).replace(/[$,]/g, '')); if (!isFinite(v)) { el.classList.add('bad'); return; } }
    if (t === 'nnum') { v = String(v).trim() === '' ? null : parseFloat(String(v).replace(/[$,]/g, '')); if (v !== null && !isFinite(v)) { el.classList.add('bad'); return; } }
    if (t === 'bool') v = v === 'true';
    el.classList.remove('bad');
    setPath(work, path, v);
    const m = path.match(/^catalog\.(\d+)\.(role|price)$/);
    if (m) { const p = work.catalog[+m[1]]; if (m[2] === 'role') p.unit = ROLES[v].unit; p.placeholder = false; }
    markDirty();
    if (m && m[2] === 'role') draw();
  });
  root.addEventListener('input', (e) => { if (e.target.dataset.f === 'q') { filt.q = e.target.value; const pos = e.target.selectionStart; draw(); const q = root.querySelector('[data-f="q"]'); q.focus(); q.setSelectionRange(pos, pos); } });
  void money; void getPath; void n;
}
