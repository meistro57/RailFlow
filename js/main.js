// filename: web/js/main.js
// Boot + the recompute loop: store -> layout -> model -> estimate -> views.

import { createStorage } from './storage.js';
import { defaultLibrary, newProject, normalizeProject, normalizeLibrary, createStore, FINISH_COLORS, STYLES } from './state.js';
import { resolveLayout, TEMPLATES, setLegLength } from './templates.js';
import { buildModel } from './geometry.js';
import { estimate, compareStyles, compareLooks } from './estimate.js';
import { codeCheck, checkSummary } from './codecheck.js';
import { Viewer3D } from './viewer3d.js';
import { PlanView } from './plan2d.js';
import { Wizard, STEPS } from './ui/wizard.js';
import { SummaryPanel } from './ui/summary.js';
import { openLibraries } from './ui/libraries.js';
import { openSettings } from './ui/settings.js';
import { openProposal } from './ui/proposal.js';
import { openDialog, toast, exportBox, pickFile, confirmBox, download } from './ui/dialogs.js';
import { icon } from './ui/icons.js';
import { VERSION } from './version.js';
import { money, ftIn, inch, debounce, esc, deepClone, uid, parseLen } from './util.js';

const $ = (id) => document.getElementById(id);
const app = { selection: null, refitNext: false, viewMode: '3d' };
window.railflow = app; // handy in the console

// --------------------------------------------------------------- recompute
function recompute({ refit = false } = {}) {
  const p = app.store.project, lib = app.store.lib;
  app.layout = resolveLayout(p);
  app.model = buildModel(p, lib, app.layout);
  app.est = estimate(p, lib, app.model);
  app.checks = codeCheck(p, lib, app.model);
  app._cmp = null; app._cmpLooks = null;
  const fc = FINISH_COLORS[p.system.color] || FINISH_COLORS.black;
  app.viewer.setFinish(fc.hex, fc.metal, fc.rough);
  const rf = refit || app.refitNext || !app.viewer.userMoved; app.refitNext = false;
  app.viewer.update(app.model, p, { refit: rf });
  app.plan.postW = lib.sections.find((s) => s.key === p.system.post)?.a || 2;
  app.plan.update(app.model, p, { refit: rf });
  if (app.selection && !app.model.legs.some((l) => l.path.id === app.selection.path && l.idx === app.selection.leg)) app.select(null);
  else showSel();
  app.summary.render();
  updateTopbar();
  app.wizard.afterModel();
}
app.compareRows = () => (app._cmp ||= compareStyles(app.store.project, app.store.lib, resolveLayout));
app.compareLooks = () => (app._cmpLooks ||= compareLooks(app.store.project, app.store.lib, resolveLayout));

let raf = 0, flags = {};
function schedule(what) {
  flags[what] = true;
  if (raf) return;
  raf = requestAnimationFrame(() => {
    raf = 0; const f = flags; flags = {};
    recompute({ refit: !!f.load });
    if (f.load || f.history || f.library) app.wizard.render();
    if (!f.library) autosave();
  });
}

function updateTopbar() {
  const p = app.store.project, e = app.est;
  $('tbTotal').textContent = money(e.total);
  $('tbPerLF').textContent = e.totalLF ? `${money(e.perLF)} / LF · ${e.totalLF.toFixed(1)} LF` : '— / LF';
  if (document.activeElement !== $('projName')) $('projName').value = p.meta.name;
  const cs = checkSummary(app.checks);
  const chip = $('codeChip'); chip.classList.toggle('fail', cs.fail > 0); chip.classList.toggle('warn', !cs.fail && cs.warn > 0);
  $('codeChipTxt').textContent = cs.fail ? `${cs.fail} code issue${cs.fail > 1 ? 's' : ''}` : cs.warn ? `${cs.warn} warning${cs.warn > 1 ? 's' : ''}` : 'Code OK';
  $('btnUndo').disabled = !app.store.canUndo(); $('btnRedo').disabled = !app.store.canRedo();
  document.title = `${p.meta.name} — RailFlow`;
}

// --------------------------------------------------------------- save / load
let saveSeq = 0;
const autosave = debounce(() => app.save(false), 900);
app.save = async (loud) => {
  const p = app.store.project, e = app.est, seq = ++saveSeq;
  $('saveState').textContent = 'Saving…';
  try {
    const ok = await app.storage.saveProject(p, { total: e.total, perLF: e.perLF, lf: e.totalLF, template: p.layout.template, style: p.system.style });
    app.storage.prefs.set('rf.last', p.id);
    if (seq === saveSeq) $('saveState').textContent = ok === false ? 'Not saved — browser storage blocked' : `Saved ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}${app.storage.mode === 'server' ? ' · shop server' : ''}`;
    if (loud) toast(ok === false ? 'Could not save — use File → Export bid' : 'Saved');
  } catch (err) { $('saveState').textContent = 'Save failed'; if (loud) toast(`Save failed: ${err.message}`); }
};
app.setLibrary = async (lib) => {
  app.store.setLib(normalizeLibrary(deepClone(lib)));
  try { await app.storage.saveLibrary(app.store.lib); } catch (err) { toast(`Library not saved: ${err.message}`); }
};
function loadProject(p, { step } = {}) {
  app.store.replace(normalizeProject(p, app.store.lib));
  app.selection = null;
  if (step != null) app.wizard.step = step;
}

// --------------------------------------------------------------- selection
app.select = (sel) => {
  app.selection = sel;
  app.viewer.setSelection(sel); app.plan.setSelection(sel);
  showSel();
  if (app.wizard && STEPS[app.wizard.step].id === 'dims' && app.store.project.layout.mode === 'custom') app.wizard.render();
};
function showSel() {
  const box = $('selInfo'), sel = app.selection;
  const L = sel && app.model?.legs.find((l) => l.path.id === sel.path && l.idx === sel.leg);
  if (!L) { box.hidden = true; return; }
  const posts = app.model.posts.filter((q) => q.path === sel.path && q.leg === sel.leg).length;
  const kind = L.wallRail ? 'wall handrail' : L.kind === 'level' ? (L.guard ? 'level guard' : 'post & rail') : `${L.kind}${L.guard ? ' guard' : ' rail'}`;
  box.hidden = false;
  box.innerHTML = `<b>${esc(L.path.name)} · leg ${L.idx + 1}</b> — ${kind}, ${ftIn(L.len)}${L.kind !== 'level' ? ` (${ftIn(L.slopeLen)} along slope)` : ''}${L.H ? ` · ${inch(L.H)} high` : ''}${posts ? ` · ${posts} post${posts > 1 ? 's' : ''}` : ''}${L.maxBay ? ` · bays ≤ ${ftIn(L.maxBay)}` : ''}
    <div style="margin-top:6px;display:flex;gap:6px"><button class="btn small" data-sel="edit">Edit dimensions</button>${L.kind === 'level' && L.guard && !L.wallRail ? '<button class="btn small" data-sel="gate">Add gate here</button>' : ''}<button class="btn small ghost" data-sel="clear">Clear</button></div>`;
}
$('selInfo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sel]'); if (!b) return;
  const sel = app.selection;
  if (b.dataset.sel === 'clear') app.select(null);
  if (b.dataset.sel === 'edit') app.wizard.go(STEPS.findIndex((s) => s.id === 'dims'));
  if (b.dataset.sel === 'gate') {
    const L = app.model.legs.find((l) => l.path.id === sel.path && l.idx === sel.leg);
    app.store.mutate((p) => p.gates.push({ id: uid('g'), pathId: sel.path, leg: sel.leg, offset: L.len / 2, width: 36, hinge: 'start', swing: 'in', selfClosing: true, poolLatch: false, dropRod: false }));
    app.wizard.go(STEPS.findIndex((s) => s.id === 'gates'));
  }
});

// --------------------------------------------------------------- dimensions
/** Double-click a dimension label in 3D or plan: type the size it should be. */
app.editDimension = (dm) => {
  const p = app.store.project, L = p.layout;
  const templated = !(L.mode === 'custom' || L.template === 'custom');
  const tplName = TEMPLATES[L.template]?.name || 'this template';
  const leg = app.model?.legs.find((l) => l.path.id === dm.path && l.idx === dm.leg);
  const cur = leg?.len ?? dm.len;
  const run = leg?.path?.name ? `${esc(leg.path.name)}, leg ${dm.leg + 1}` : 'this run';
  const api = openDialog({
    title: 'Edit dimension', narrow: true,
    body: `<p style="margin:0 0 10px">${run} — plan length${dm.kind !== 'level' ? ` of the ${esc(dm.kind)}` : ''}${dm.risers ? `, ${dm.risers} risers` : ''}.</p>
      <div class="q"><label for="dimLen">Length</label><div class="len" id="dimLenBox">
        <button type="button" data-step="-1" aria-label="Less">−</button>
        <input class="inp" id="dimLen" value="${esc(ftIn(cur))}" inputmode="decimal" autocomplete="off" spellcheck="false">
        <button type="button" data-step="1" aria-label="More">+</button></div>
        <div class="help">Feet-inches any way you like: 12'6, 12-6, 150". Arrow keys nudge by an inch.</div></div>
      ${templated ? `<div class="note">This bid is built from the <b>${esc(tplName)}</b> answers. Applying a size here switches it to the runs layout, keeping every other dimension as drawn. Size › Edit runs leg by leg shows the same numbers, and you can go back to the template any time.</div>` : ''}`,
    foot: `<button class="btn" data-no>Cancel</button><button class="btn primary" data-yes>Apply</button>`,
  });
  const inp = api.root.querySelector('#dimLen');
  const read = () => { const v = parseLen(inp.value); if (!isFinite(v) || v <= 0) { inp.classList.add('bad'); return null; } inp.classList.remove('bad'); return v; };
  const apply = () => {
    const v = read(); if (v == null) return;
    app.store.mutate((pr) => {
      if (templated) { pr.layout.custom = app.wizard.customFromCurrent(); pr.layout.mode = 'custom'; }
      setLegLength(pr, dm.path, dm.leg, v);
    });
    if (templated) app.wizard.render();
    app.select({ path: dm.path, leg: dm.leg });
    api.close();
    toast(`Dimension set to ${ftIn(v)}`);
  };
  api.root.querySelectorAll('[data-step]').forEach((b) => { b.onclick = () => { const v = read() ?? cur; inp.value = ftIn(Math.max(1, Math.round(v + (+b.dataset.step)))); inp.focus(); }; });
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const v = read() ?? cur; inp.value = ftIn(Math.max(1, Math.round(v + (e.key === 'ArrowUp' ? 1 : -1)))); } });
  api.root.querySelector('[data-no]').onclick = () => api.close();
  api.root.querySelector('[data-yes]').onclick = apply;
  inp.focus(); inp.select();
};

// --------------------------------------------------------------- exports
app.exportBOM = () => {
  const e = app.est, p = app.store.project, q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Type', 'Item', 'Maker', 'Part #', 'Qty', 'Unit', 'Net LF', 'Buy', 'Weight lb', 'Cost']];
  for (const l of e.stock) rows.push(['Stock', l.name, '', '', l.sticks || l.buyFt.toFixed(1), l.sticks ? `${l.stockFt}' sticks` : 'ft', l.netFt.toFixed(2), l.buyFt.toFixed(1), l.buyWeight.toFixed(1), l.cost.toFixed(2)]);
  for (const pl of e.plates) rows.push(['Plate', pl.name, '', '', pl.qty, 'ea', '', '', pl.weight.toFixed(1), pl.cost.toFixed(2)]);
  for (const pt of e.parts) rows.push(['Part', pt.part?.name || pt.label, pt.part?.mfr || '', pt.part?.partNo || '', pt.qty, pt.unit, '', '', '', pt.cost.toFixed(2)]);
  rows.push([], ['Labor', 'Shop fabrication', '', '', e.labor.fabHrs.toFixed(2), 'hr', '', '', '', e.labor.fabCost.toFixed(2)], ['Labor', 'Field install', '', '', e.labor.installHrs.toFixed(2), 'hr', '', '', '', e.labor.installCost.toFixed(2)], ['Labor', 'Shop drawings', '', '', e.labor.draftHrs.toFixed(2), 'hr', '', '', '', e.labor.draftCost.toFixed(2)], ['Labor', 'Field measure', '', '', e.labor.measureHrs.toFixed(2), 'hr', '', '', '', e.labor.measureCost.toFixed(2)]);
  rows.push([], ['Total', 'Sell price', '', '', '', '', e.totalLF.toFixed(1), '', e.weight.toFixed(0), e.total.toFixed(2)]);
  exportBox('Bill of materials (CSV)', `${slug(p.meta.name)}-bom.csv`, rows.map((r) => r.map(q).join(',')).join('\n'), 'text/csv');
};
const slug = (s) => String(s || 'railing').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'railing';
function exportProject() { const p = app.store.project; exportBox('Bid file (JSON)', `${slug(p.meta.name)}.railflow.json`, JSON.stringify(p, null, 1), 'application/json'); }
async function importProject() {
  const f = await pickFile('.json,application/json'); if (!f) return;
  try { const j = JSON.parse(f.text); if (!j.layout || !j.system) throw new Error('not a RailFlow bid'); j.id = j.id || uid('prj'); loadProject(j); toast(`Opened ${j.meta?.name || f.name}`); }
  catch (err) { toast(`Import failed: ${err.message}`); }
}
function snapshotPNG() {
  const url = app.viewer.snapshot(1800, 1100);
  const api = openDialog({ title: '3D image', body: `<img src="${url}" alt="3D view" style="width:100%;border-radius:8px;border:1px solid var(--line)"><p style="color:var(--ink-3);font-size:13px">Right-click the image to copy or save it if the download button is blocked.</p>`, foot: `<button class="btn primary" data-dl>${icon('down')}Download PNG</button>` });
  api.root.querySelector('[data-dl]').onclick = async () => { const b = await (await fetch(url)).blob(); download(`${slug(app.store.project.meta.name)}-3d.png`, b); };
}

async function openProjects() {
  const list = await app.storage.listProjects();
  const cur = app.store.project.id;
  const row = (x) => `<div class="projrow"><div><b>${esc(x.name || 'Untitled')}</b><span>${esc(x.client || '')}${x.client ? ' · ' : ''}${x.template ? esc(TEMPLATES[x.template]?.name || x.template) : ''}${x.style ? ` · ${esc(STYLES[x.style]?.name || x.style)}` : ''} · ${x.total != null ? money(x.total) : ''} · ${x.updatedAt ? new Date(x.updatedAt).toLocaleString() : ''}</span></div>
    ${x.id === cur ? '<span class="tag">open</span>' : `<button class="btn small" data-open="${esc(x.id)}">Open</button>`}<button class="x-btn" data-delp="${esc(x.id)}" title="Delete" aria-label="Delete bid">${icon('trash')}</button></div>`;
  const api = openDialog({
    title: 'Bids', narrow: false,
    body: `<p style="margin-top:0;color:var(--ink-2)">Saved in: <b>${esc(app.storage.label)}</b>${app.storage.mode === 'local' ? ' (run the RailFlow server to share bids across the shop)' : ''}.</p><div class="projlist">${list.map(row).join('') || '<div class="empty">No saved bids yet.</div>'}</div>`,
    foot: `<button class="btn" data-import>${icon('up')}Import bid JSON</button><button class="btn primary" data-new>${icon('plus')}New bid</button>`,
  });
  api.root.addEventListener('click', async (e) => {
    const o = e.target.closest('[data-open]');
    if (o) { const p = await app.storage.loadProject(o.dataset.open); if (p) { loadProject(p); api.close(); toast(`Opened ${p.meta.name}`); } else toast('Could not load that bid'); }
    const d = e.target.closest('[data-delp]');
    if (d && await confirmBox('Delete this bid? This cannot be undone.', { ok: 'Delete', danger: true })) { await app.storage.deleteProject(d.dataset.delp); if (d.dataset.delp === cur) newBid(); toast('Deleted'); openProjects(); }
    if (e.target.closest('[data-new]')) { api.close(); newBid(); }
    if (e.target.closest('[data-import]')) { api.close(); importProject(); }
  });
}
function newBid() { loadProject(newProject(app.store.lib), { step: 1 }); toast('New bid started'); }
function duplicateBid() { const p = deepClone(app.store.project); p.id = uid('prj'); p.meta.name = `${p.meta.name} (copy)`; p.createdAt = p.updatedAt = Date.now(); loadProject(p); toast('Duplicated'); }

// --------------------------------------------------------------- view controls
function setMode(m) {
  app.viewMode = m; app.storage.prefs.set('rf.view', m);
  $('views').classList.toggle('split', m === 'split');
  $('view3d').classList.toggle('hidden', m === 'plan');
  $('viewPlan').classList.toggle('hidden', m === '3d');
  document.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === m)));
  $('camPill').style.display = m === 'plan' ? 'none' : '';
  $('viewHint').textContent = m === 'plan' ? 'Drag to pan · scroll to zoom · double-click a dimension to size it · double-click empty space to fit' : 'Drag to orbit · right-drag to pan · scroll to zoom · click a rail to select · double-click a dimension to size it';
  requestAnimationFrame(() => { app.viewer.resize(); if (!app.viewer.userMoved) app.viewer.setCam('iso'); app.plan.fit(!app.plan.userMoved); app.plan.redraw(); });
}
document.querySelectorAll('[data-mode]').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
document.querySelectorAll('[data-cam]').forEach((b) => { b.onclick = () => { app.viewer.setCam(b.dataset.cam); app.viewer.userMoved = b.dataset.cam !== 'iso'; }; });
document.querySelectorAll('[data-show]').forEach((b) => {
  b.onclick = () => {
    const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on));
    app.viewer.setShow(b.dataset.show, on);
    if (b.dataset.show === 'dims') { app.plan.showDims = on; app.plan.redraw(); }
  };
});

// --------------------------------------------------------------- theme
let viewerTheme = null;
function isDark() {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
}
function applyTheme(pref) {
  app.themePref = pref; app.storage.prefs.set('rf.theme', pref);
  if (pref === 'auto') { if (viewerTheme) document.documentElement.dataset.theme = viewerTheme; else delete document.documentElement.dataset.theme; }
  else document.documentElement.dataset.theme = pref;
  app.viewer.setTheme(isDark());
}

// --------------------------------------------------------------- menus
const MENUS = () => [
  ['File', [
    ['New bid', 'file', 'newBid'], ['Open…', 'open', 'open', 'Ctrl+O'], ['Save now', 'save', 'save', 'Ctrl+S'], ['Duplicate bid', 'dup', 'dup'], '-',
    ['Import bid (JSON)…', 'up', 'import'], ['Export bid (JSON)', 'down', 'export'], ['Export BOM (CSV)', 'table', 'bom'], ['Save 3D image…', 'camera', 'png'], '-',
    ['Proposal…', 'print', 'proposal', 'Ctrl+P'], '-',
    ['Settings & branding…', 'wrench', 'set:brand'],
  ]],
  ['Edit', [
    ['Undo', 'x', 'undo', 'Ctrl+Z'], ['Redo', 'x', 'redo', 'Ctrl+Y'], '-',
    ['Edit runs leg by leg', 'wrench', 'toCustom'], ['Reset layout answers', 'x', 'resetParams'], ['Clear selection', 'x', 'clearSel', 'Esc'],
  ]],
  ['View', [
    ['3D', 'cube', 'm3d', '', () => app.viewMode === '3d'], ['Plan', 'table', 'mplan', '', () => app.viewMode === 'plan'], ['Split', 'table', 'msplit', '', () => app.viewMode === 'split'], '-',
    ['Fit to view', 'cube', 'fit'], '-',
    ['Theme: auto', 'sun', 'tauto', '', () => app.themePref === 'auto'], ['Theme: light', 'sun', 'tlight', '', () => app.themePref === 'light'], ['Theme: dark', 'sun', 'tdark', '', () => app.themePref === 'dark'], '-',
    ['Estimate panel', 'table', 'summary', '', () => !$('app').classList.contains('no-summary')],
  ]],
  ['Libraries', [
    ['Parts catalog & prices…', 'book', 'lib:parts'], ['Steel sections…', 'book', 'lib:sections'], ['Labor & rates…', 'wrench', 'lib:labor'], ['Finishes & markups…', 'wrench', 'lib:finish'], ['Backup / restore…', 'down', 'lib:data'], '-',
    ['Pricing method…', 'wrench', 'set:pricing'], ['Import private shop data…', 'up', 'set:data'],
  ]],
  ['Help', [['Quick start', 'help', 'help'], ['Keyboard shortcuts', 'help', 'keys'], ['About & limits', 'help', 'about']]],
];
function renderMenus() {
  const item = (it) => (it === '-' ? '<hr>' : `<button data-m="${it[2]}" ${it[4] ? `role="menuitemcheckbox" aria-checked="${it[4]()}"` : 'role="menuitem"'}>${icon(it[1])}<span>${it[0]}</span>${it[3] ? `<kbd>${it[3]}</kbd>` : ''}</button>`);
  const menus = MENUS();
  $('menus').innerHTML = menus.map(([n, items]) => `<div class="menu"><button aria-haspopup="true">${n}</button><div class="drop" role="menu">${items.map(item).join('')}</div></div>`).join('')
    + `<div class="menu compact"><button aria-haspopup="true" aria-label="Menu">☰</button><div class="drop" role="menu" style="max-height:70vh;overflow:auto">${menus.map(([n, items]) => `<div class="hd">${n}</div>${items.filter((i) => i !== '-').map(item).join('')}`).join('')}</div></div>`;
}
$('menus').addEventListener('click', (e) => {
  const head = e.target.closest('.menu > button');
  if (head) { const m = head.parentElement; const was = m.classList.contains('open'); closeMenus(); if (!was) m.classList.add('open'); e.stopPropagation(); return; }
  const it = e.target.closest('[data-m]'); if (it) { closeMenus(); runMenu(it.dataset.m); }
});
$('menus').addEventListener('mouseover', (e) => { const m = e.target.closest('.menu'); const open = $('menus').querySelector('.menu.open'); if (open && m && m !== open) { closeMenus(); m.classList.add('open'); } });
document.addEventListener('click', () => closeMenus());
function closeMenus() { $('menus').querySelectorAll('.menu.open').forEach((m) => m.classList.remove('open')); }

function runMenu(a) {
  const W = app.wizard;
  if (a.startsWith('lib:')) return app.openLibraries(a.slice(4));
  if (a.startsWith('set:')) return app.openSettings(a.slice(4));
  ({
    newBid, open: openProjects, save: () => app.save(true), dup: duplicateBid, import: importProject, export: exportProject, bom: app.exportBOM, png: snapshotPNG, proposal: app.openProposal,
    undo: () => app.store.undo(), redo: () => app.store.redo(), toCustom: () => { W.onAction('toCustom'); W.go(STEPS.findIndex((s) => s.id === 'dims')); }, resetParams: () => W.onAction('resetParams'), clearSel: () => app.select(null),
    m3d: () => setMode('3d'), mplan: () => setMode('plan'), msplit: () => setMode('split'), fit: () => { app.viewer.setCam('iso'); app.plan.userMoved = false; app.plan.fit(true); app.plan.redraw(); },
    tauto: () => applyTheme('auto'), tlight: () => applyTheme('light'), tdark: () => applyTheme('dark'),
    summary: () => { $('app').classList.toggle('no-summary'); requestAnimationFrame(() => app.viewer.resize()); },
    help: showHelp, keys: showKeys, about: showAbout,
  }[a] || (() => {}))();
  renderMenus();
}

function showHelp() {
  openDialog({ title: 'Quick start', narrow: true, body: `<ol style="padding-left:20px;margin:0;line-height:1.6">
    <li><b>Layout</b> — pick stoop, deck, balcony, stair, ramp, straight run, or draw a custom layout.</li>
    <li><b>Size</b> — answer the dimension questions. The 3D model and price update as you type.</li>
    <li><b>Style</b> — every card shows this exact layout's price in that style.</li>
    <li><b>Members / Mount / Hardware</b> — defaults are sensible; change what the job needs.</li>
    <li><b>Gates</b> — add on any level guard run, or click a run in 3D and choose “Add gate here”.</li>
    <li><b>Review</b> — set markups, then open the proposal and print it to PDF.</li></ol>
    <p>Load real prices once in <b>Libraries → Parts catalog</b> (CSV import works) and tune <b>Labor & rates</b> to your shop. Every bid after that uses them.</p>` });
}
function showKeys() {
  openDialog({ title: 'Keyboard shortcuts', narrow: true, body: `<table><tbody>${[['Ctrl+Z', 'Undo'], ['Ctrl+Y / Ctrl+Shift+Z', 'Redo'], ['Ctrl+S', 'Save'], ['Ctrl+O', 'Open bids'], ['Ctrl+P', 'Proposal'], ['Double-click a dimension', 'Type a new size in 3D or plan'], ['↑ / ↓ in a length box', 'Nudge 1"'], ['Enter', 'Commit a length'], ['Esc', 'Clear selection']].map(([k, d]) => `<tr><td><kbd>${k}</kbd></td><td>${d}</td></tr>`).join('')}</tbody></table>` });
}
{ const v = document.getElementById('appVersion'); if (v) { v.textContent = `v${VERSION}`; v.setAttribute('aria-label', `RailFlow version ${VERSION} — changelog`); } }
function showAbout() {
  openDialog({ title: 'About RailFlow Estimator', narrow: true, body: `<p style="margin-top:0"><b>Version ${VERSION}</b> · <a href="https://github.com/meistro57/RailFlow/blob/main/CHANGELOG.md" target="_blank" rel="noopener">What's new</a></p><p>Residential railing design and pricing. Runs entirely on your machine; no data leaves it.</p>
    <p><b>Limits.</b> Code checks are screening checks against the selected basis (IRC 2021 by default) — not an engineering design. Anchorage, substrate, welds, glass and connections are not checked. Confirm with the AHJ and an engineer where required.</p>
    <p><b>Prices.</b> Purchased-part prices ship as placeholders with blank part numbers. Manufacturer names describe each maker's general product families; verify every item against their current catalogs.</p>
    <p style="color:var(--ink-3);font-size:13px">Storage: ${esc(app.storage.label)} · Three.js r187 (MIT) · Barlow fonts (OFL)</p>` });
}

// --------------------------------------------------------------- boot
async function boot() {
  app.storage = await createStorage();
  const lib = normalizeLibrary(await app.storage.loadLibrary().catch(() => null) || defaultLibrary());
  const lastId = app.storage.prefs.get('rf.last');
  let project = lastId ? await app.storage.loadProject(lastId).catch(() => null) : null;
  project = project ? normalizeProject(project, lib) : newProject(lib);
  app.store = createStore(project, lib);
  viewerTheme = document.documentElement.dataset.theme || null;

  app.viewer = new Viewer3D($('view3d'), { onPick: (s) => app.select(s), onDimEdit: (dm) => app.editDimension(dm) });
  app.plan = new PlanView($('viewPlan'), { onPick: (s) => app.select(s), onDimEdit: (dm) => app.editDimension(dm) });
  app.wizard = new Wizard(app);
  app.summary = new SummaryPanel(app);
  app.openLibraries = (tab) => openLibraries(app, tab);
  app.openSettings = (tab) => openSettings(app, tab);
  app.openProposal = () => openProposal(app);
  app.onStep = (id) => { if (id === 'style' || id === 'review') void 0; };

  applyTheme(app.storage.prefs.get('rf.theme') || 'auto');
  new MutationObserver(() => { if (app.themePref === 'auto') { viewerTheme = document.documentElement.dataset.theme || null; app.viewer.setTheme(isDark()); } }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => app.viewer.setTheme(isDark()));
  renderMenus();

  app.store.on(schedule);
  $('projName').addEventListener('input', (e) => app.store.set('meta.name', e.target.value));
  $('btnUndo').onclick = () => app.store.undo();
  $('btnRedo').onclick = () => app.store.redo();
  $('btnProposal').onclick = () => app.openProposal();
  const drawer = (tab) => { if (tab) app.summary.tab = tab; app.summary.render(); if (matchMedia('(max-width: 1180px)').matches) $('app').classList.toggle('show-summary'); else $('app').classList.remove('no-summary'); };
  $('priceChip').onclick = () => drawer('breakdown');
  $('codeChip').onclick = () => drawer('code');

  document.addEventListener('keydown', (e) => {
    const mod = e.ctrlKey || e.metaKey, typing = e.target.matches('input, textarea, select');
    if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? app.store.redo() : app.store.undo(); }
    else if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); app.store.redo(); }
    else if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); app.save(true); }
    else if (mod && e.key.toLowerCase() === 'o') { e.preventDefault(); openProjects(); }
    else if (mod && e.key.toLowerCase() === 'p' && !$('dlg').open) { e.preventDefault(); app.openProposal(); }
    else if (e.key === 'Escape' && !$('dlg').open) { app.select(null); closeMenus(); $('app').classList.remove('show-summary'); }
  });

  setMode(app.storage.prefs.get('rf.view') || '3d');
  recompute({ refit: true });
  app.wizard.go(lastId && project.id === lastId ? 2 : 1);
  $('saveState').textContent = app.storage.mode === 'server' ? 'Shop server connected' : 'Saved in this browser';
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('beforeend', `<div style="position:fixed;inset:auto 16px 16px 16px;background:#c42b2b;color:#fff;padding:14px 16px;border-radius:10px;z-index:999;font:14px system-ui">RailFlow failed to start: ${esc(err.message)}</div>`);
});
