// filename: web/js/ui/wizard.js
// The questionnaire: nine short steps that drive the model live.

import { TEMPLATES } from '../templates.js';
import { STYLES, FINISH_COLORS, applyStyle, applyLook, applyCodeBasis } from '../state.js';
import { LOOKS, LOOK_KEYS, lookSpec } from '../data/looks.js';
import { lookThumb } from './lookthumbs.js';
import { BASE_PLATES, weightPerFt, isRound, isOrientable, fitsMaterial } from '../data/sections.js';
import { MANUFACTURERS, ROLES } from '../data/catalog.js';
import { CODE_BASES } from '../data/rates.js';
import { resolvePart } from '../estimate.js';
import { fLen, fNum, fText, fArea, fSelect, fSeg, fToggle, fRange, cards, useProject, bindForm, lenc } from './forms.js';
import { templateThumb, styleThumb, icon } from './icons.js';
import { ftIn, inch, money, esc, uid, deepClone } from '../util.js';

export const STEPS = [
  { id: 'project', title: 'Project', h: 'Job info', p: 'Shows up on the proposal header. Everything here is optional.' },
  { id: 'layout', title: 'Layout', h: 'What are we railing?', p: 'Pick the closest match. Answers are kept for each layout, so you can flip between them.' },
  { id: 'dims', title: 'Size', h: 'Dimensions & conditions', p: 'Type feet-inches any way: 12\'6, 12-6, 150". Arrow keys nudge by an inch.' },
  { id: 'style', title: 'Style', h: 'Railing style', p: 'Prices on the cards are this exact layout in each style.' },
  { id: 'members', title: 'Members', h: 'Posts, rails & handrail', p: 'Sizes default from the style. The screening checks update as you change them.' },
  { id: 'mount', title: 'Mount', h: 'Mounting, material & finish', p: 'How it attaches and what it is made of.' },
  { id: 'hardware', title: 'Hardware', h: 'Fittings & purchased parts', p: 'Pick a preferred maker, then override any line.' },
  { id: 'gates', title: 'Gates', h: 'Gates', p: 'Add gates on any level guard run.' },
  { id: 'review', title: 'Review', h: 'Review & price', p: 'Markups for this bid, alternates, and the proposal.' },
];

const DIRS = [[0, '→ Right'], [45, '↘ Out-right'], [90, '↓ Out'], [135, '↙ Out-left'], [180, '← Left'], [225, '↖ In-left'], [270, '↑ In'], [315, '↗ In-right']];
const norm360 = (h) => ((Math.round(h * 100) / 100) % 360 + 360) % 360;

export class Wizard {
  constructor(app) {
    this.app = app; this.step = 0; this.pending = false;
    this.stepsEl = document.getElementById('steps');
    this.head = document.getElementById('stepHead');
    this.body = document.getElementById('stepBody');
    this.back = document.getElementById('btnBack');
    this.next = document.getElementById('btnNext');
    this.thumbs = {};
    this.stepsEl.innerHTML = STEPS.map((s, i) => `<button class="step-dot" role="tab" data-i="${i}" title="${s.title}" aria-label="Step ${i + 1}: ${s.title}">${i + 1}</button>`).join('');
    this.stepsEl.onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) this.go(+b.dataset.i); };
    this.back.onclick = () => this.go(this.step - 1);
    this.next.onclick = () => (this.step === STEPS.length - 1 ? app.openProposal() : this.go(this.step + 1));
    bindForm(this.body, app.store, { onCommit: (p, v, k) => this.onCommit(p, v, k), onAction: (a, arg, el) => this.onAction(a, arg, el) });
  }

  get p() { return this.app.store.project; }
  get sys() { return this.p.system; }
  get lib() { return this.app.store.lib; }

  go(i) {
    this.step = Math.max(0, Math.min(STEPS.length - 1, i));
    this.body.scrollTop = 0;
    this.render();
    this.app.onStep?.(STEPS[this.step].id);
  }

  render() {
    const s = STEPS[this.step];
    useProject(this.p);
    this.stepsEl.querySelectorAll('.step-dot').forEach((b, i) => { b.classList.toggle('on', i === this.step); b.classList.toggle('done', i < this.step); b.setAttribute('aria-selected', String(i === this.step)); });
    this.head.innerHTML = `<div class="kicker">Step ${this.step + 1} of ${STEPS.length}</div><h2>${s.h}</h2><p>${s.p}</p>`;
    const y = this.body.scrollTop;
    this._prevBasis = this.p.code.basis;
    this.body.innerHTML = this[`r_${s.id}`]();
    this.body.scrollTop = y;
    this.back.disabled = this.step === 0;
    this.next.textContent = this.step === STEPS.length - 1 ? 'Open proposal' : `Next: ${STEPS[this.step + 1].title}`;
    this.pending = false;
  }
  /** called by the app after the model has been recomputed */
  afterModel() { if (this.pending) this.render(); else this.refreshLive(); }
  refreshLive() {
    // light-touch updates that don't steal focus
    const info = this.body.querySelector('[data-live="info"]'); if (info) info.innerHTML = this.infoHTML();
    const scr = this.body.querySelector('[data-live="screen"]'); if (scr) scr.innerHTML = this.screenHTML();
  }

  // ---------------------------------------------------------------- commits
  onCommit(path, v, kind) {
    const p = this.p, sys = p.system;
    if (path === 'code.basis') {
      applyCodeBasis(p, v, this._prevBasis || 'IRC2021');
      this._prevBasis = v;
      if (v === 'CUSTOM' && !p.code.custom) p.code.custom = { ...CODE_BASES.IRC2021, name: 'Custom / local amendments' };
    }
    if (path === 'system.material') {
      if (v === 'stainless') { sys.finish = 'brushed'; sys.color = 'ss'; }
      else if (v === 'aluminum') { sys.finish = 'powder'; if (sys.color === 'galv' || sys.color === 'ss') sys.color = 'black'; }
      else if (['brushed', 'anodized'].includes(sys.finish)) { sys.finish = 'duplex'; sys.color = 'black'; }
    }
    if (path === 'system.finish') { if (v === 'galv') sys.color = 'galv'; if (v === 'brushed') sys.color = 'ss'; if (v === 'primer') sys.color = 'primer'; if (['powder', 'duplex'].includes(v) && ['galv', 'ss', 'primer'].includes(sys.color)) sys.color = 'black'; }
    if (path === 'system.fittingsMfr') sys.parts = {};
    { const role = { 'system.post': 'post', 'system.top': 'top', 'system.bottom': 'bottom', 'system.infill': 'infill', 'system.gateFrame': 'gateFrame' }[path];
      if (role) { sys.orient ||= {}; sys.orient[role] = 'std'; } }
    if (path === 'system.substrate') delete sys.parts.anchor;
    let m;
    if ((m = path.match(/^gates\.(\d+)\.where$/))) {
      const g = p.gates[+m[1]]; const [pid, leg] = String(v).split(':');
      g.pathId = pid; g.leg = +leg; delete g.where;
      const L = this.app.model.legs.find((l) => l.path.id === pid && l.idx === +leg); g.offset = L ? L.len / 2 : 48;
    }
    if ((m = path.match(/^layout\.custom\.paths\.(\d+)\.walk$/))) { for (const L of p.layout.custom.paths[+m[1]].legs) L.walk = +v; }
    if ((m = path.match(/^layout\.custom\.paths\.(\d+)\.legs\.(\d+)\.kind$/))) {
      const L = p.layout.custom.paths[+m[1]].legs[+m[2]];
      if (v === 'level') { L.rise = 0; L.risers = 0; }
      else if (!L.rise) { L.rise = v === 'stair' ? -Math.round(L.len * 7.25 / 11) : -Math.round(L.len / 12 * 10) / 10; L.risers = v === 'stair' ? Math.round(Math.abs(L.rise) / 7.25) + 1 : 0; }
    }
    if (path.startsWith('system.') || path.startsWith('code.') || path.startsWith('layout.') || path.startsWith('gates.')) this.app.store.emit('project');
    if (kind !== 'text' && kind !== 'range') this.pending = true;
  }

  // ---------------------------------------------------------------- actions
  onAction(a, arg) {
    const st = this.app.store;
    const run = (fn, refit = false) => { st.mutate(fn); this.pending = true; if (refit) this.app.refitNext = true; };
    switch (a) {
      case 'template': run((p) => {
        if (arg === 'custom') {
          if (!p.layout.custom?.paths?.length) p.layout.custom = this.customFromCurrent();
          p.layout.template = 'custom'; p.layout.mode = 'custom';
        } else { p.layout.template = arg; p.layout.mode = 'template'; p.layout.params[arg] = { ...TEMPLATES[arg].defaults, ...(p.layout.params[arg] || {}) }; }
      }, true); break;
      case 'style': run((p) => applyStyle(p.system, arg)); break;
      case 'look': run((p) => { if (arg) applyLook(p.system, arg); else p.system.look = ''; }); break;
      case 'toCustom': run((p) => { p.layout.custom = this.customFromCurrent(); p.layout.mode = 'custom'; }); break;
      case 'toTemplate': run((p) => { p.layout.mode = 'template'; if (p.layout.template === 'custom') p.layout.template = 'stoop'; }, true); break;
      case 'resetParams': run((p) => { p.layout.params[p.layout.template] = { ...TEMPLATES[p.layout.template].defaults }; }, true); break;
      case 'clearCtx': run((p) => { p.layout.custom.context = []; }); break;
      case 'addRun': run((p) => {
        const paths = p.layout.custom.paths; const xs = this.app.model.legs.flatMap((l) => [l.A[0], l.B[0]]);
        const x = xs.length ? Math.max(...xs) + 60 : 0;
        paths.push({ id: uid('r'), name: `Run ${paths.length + 1}`, start: [x, 0, 0], startTerm: 'post', endTerm: 'post', type: 'guard', walk: -1, legs: [{ kind: 'level', len: 96, heading: 0, rise: 0, walk: -1 }] });
      }, true); break;
      case 'dupRun': run((p) => { const src = p.layout.custom.paths[+arg]; const c = deepClone(src); c.id = uid('r'); c.name = `${src.name} copy`; c.start = [src.start[0], src.start[1] + 48, src.start[2]]; p.layout.custom.paths.splice(+arg + 1, 0, c); }); break;
      case 'delRun': run((p) => { const id = p.layout.custom.paths[+arg].id; p.layout.custom.paths.splice(+arg, 1); p.gates = p.gates.filter((g) => g.pathId !== id); }); break;
      case 'addLeg': run((p) => { const path = p.layout.custom.paths[+arg]; const last = path.legs[path.legs.length - 1]; path.legs.push({ kind: 'level', len: 48, heading: last ? last.heading : 0, rise: 0, walk: path.walk ?? -1 }); }); break;
      case 'delLeg': run((p) => { const [pi, li] = arg.split(':').map(Number); const path = p.layout.custom.paths[pi]; if (path.legs.length > 1) path.legs.splice(li, 1); p.gates = p.gates.filter((g) => !(g.pathId === path.id && g.leg === li)); }); break;
      case 'addGate': {
        const legs = this.gateLegs(); if (!legs.length) return;
        const L = legs.reduce((a, b) => (b.len > a.len ? b : a));
        run((p) => p.gates.push({ id: uid('g'), pathId: L.path.id, leg: L.idx, offset: L.len / 2, width: 36, hinge: 'start', swing: 'in', selfClosing: true, poolLatch: false, dropRod: false }));
        break;
      }
      case 'delGate': run((p) => p.gates.splice(+arg, 1)); break;
      case 'mount': run((p) => { p.system.mounting = arg; }, false); break;
      case 'resetParts': run((p) => { p.system.parts = {}; }); break;
      case 'libraries': this.app.openLibraries(arg); break;
      case 'proposal': this.app.openProposal(); break;
      case 'save': this.app.save(true); break;
      case 'exportBOM': this.app.exportBOM(); break;
      case 'goStep': this.go(+arg); break;
      case 'select': { const [pid, li] = arg.split(':'); this.app.select({ path: pid, leg: +li }); break; }
      default: break;
    }
  }

  customFromCurrent() {
    const L = this.app.layout;
    return {
      paths: deepClone(L.paths).map((p) => ({ ...p, type: p.mount === 'wall' ? 'wall' : p.guard === false ? 'rail' : 'guard', walk: p.walk ?? p.legs[0]?.walk ?? -1 })),
      context: deepClone(L.context),
    };
  }
  gateLegs() { return (this.app.model?.legs || []).filter((l) => l.kind === 'level' && l.guard && !l.wallRail && !l.frameless && l.len >= 40); }

  // ---------------------------------------------------------------- helpers
  secOptions(use, extra = []) {
    const mat = this.sys.material;
    // Only sizes that exist in the job's material (imported supplier sizes carry one);
    // a size already chosen stays listed so switching material never blanks a select.
    const sys = this.sys, picked = new Set([sys.post, sys.top, sys.cap, sys.bottom, sys.infill, sys.gateFrame, sys.handrail?.section]);
    const famOrder = ['tube', 'mtube', 'pipe', 'rtube', 'bar', 'angle', 'chan', 'cable'];
    const list = this.lib.sections.filter((s) => s.uses.includes(use) && ((fitsMaterial(s, mat) && !s.hidden) || picked.has(s.key)))
      .sort((x, y) => (famOrder.indexOf(x.family) - famOrder.indexOf(y.family)) || (Math.max(x.a, x.b) - Math.max(y.a, y.b)) || (Math.min(x.a, x.b) - Math.min(y.a, y.b)) || ((x.t || 0) - (y.t || 0)));
    return [...extra, ...list.map((s) => [s.key, `${s.name}  ·  ${weightPerFt(s, mat).toFixed(2)} lb/ft${fitsMaterial(s, mat) ? '' : ' — not stocked in this material'}`])];
  }
  /** Orientation toggle for a rectangular / flat / angle / channel member (#8). */
  orientSeg(role, key) {
    const sec = this.lib.sections.find((s) => s.key === key);
    if (!isOrientable(sec)) return '';
    const f = (v) => inch(v).replace(/"$/, '');
    return fSeg(`system.orient.${role}`, 'Orientation', [['std', `${f(sec.a)}" face × ${f(sec.b)}" deep`], ['rot', `${f(sec.b)}" face × ${f(sec.a)}" deep`]],
      { dflt: 'std', help: 'Face is what you see in elevation; depth is out of the railing plane. Drawing, plan and the bending screen follow it.' });
  }
  infoHTML() {
    const lines = this.app.layout?.info || [];
    const m = this.app.model;
    const extra = m ? [`${ftIn((m.lf.level + m.lf.stair + m.lf.ramp + m.lf.rail + m.lf.wallRail))} of railing`, `${m.counts.posts} posts${m.counts.gates ? `, ${m.counts.gates} gate${m.counts.gates > 1 ? 's' : ''}` : ''}`] : [];
    const warn = (m?.warnings || []).map((w) => `<li style="color:var(--fail)">${esc(w)}</li>`).join('');
    return `<ul>${[...lines, ...extra].map((l) => `<li>${esc(l)}</li>`).join('')}${warn}</ul>`;
  }
  screenHTML() {
    const list = (this.app.checks || []).filter((c) => c.group === 'Structure (screening)' && c.level !== 'info' || /handrail|guard height/i.test(c.title));
    return `<ul class="checks">${list.map((c) => `<li class="${c.level}"><i class="ic">${c.level === 'ok' ? '✓' : c.level === 'warn' ? '!' : c.level === 'fail' ? '×' : 'i'}</i><div><b>${esc(c.title)}</b><span>${esc(c.detail)}</span></div></li>`).join('')}</ul>`;
  }

  // ---------------------------------------------------------------- steps
  r_project() {
    const basis = this.p.code.basis;
    return `<div class="group"><h3>Proposal header</h3>
      ${fText('meta.name', 'Project name', { placeholder: 'Smith residence — front stoop' })}
      <div class="grid2">${fText('meta.client', 'Client')}${fText('meta.bidNo', 'Bid #')}</div>
      ${fText('meta.address', 'Site address')}
      <div class="grid2">${fText('meta.estimator', 'Estimator')}${fText('meta.date', 'Date')}</div></div>
    <div class="group"><h3>Code basis <span class="sub">for screening checks</span></h3>
      ${fSeg('code.basis', '', Object.entries(CODE_BASES).map(([k, b]) => [k, k === 'IRC2021' ? 'IRC 2021' : k === 'IBC2021' ? 'IBC 2021' : 'Custom']))}
      <div class="help" style="font-size:13px;color:var(--ink-3);margin-top:6px">${esc(CODE_BASES[basis]?.name || '')}. Many cities amend these — Chicago, for one, writes its own building code. The AHJ has the final word.</div>
      ${basis === 'CUSTOM' ? `<div class="grid2">${fLen('code.custom.guardHeight', 'Guard height', { min: 30, max: 48 })}${fLen('code.custom.stairGuardHeight', 'Stair guard height', { min: 30, max: 48 })}${fLen('code.custom.hrMin', 'Handrail min', { min: 28, max: 40 })}${fLen('code.custom.hrMax', 'Handrail max', { min: 30, max: 42 })}${fLen('code.custom.sphere', 'Max opening (sphere)', { min: 2, max: 9, step: 0.125 })}${fLen('code.custom.guardTrigger', 'Guard required above', { min: 0, max: 60 })}</div>` : ''}
    </div>
    <div class="group"><h3>Notes</h3>${fArea('meta.notes', 'Internal notes (not on the proposal)', { rows: 3 })}</div>`;
  }

  r_layout() {
    const cur = this.p.layout.mode === 'custom' ? 'custom' : this.p.layout.template;
    const items = Object.entries(TEMPLATES).map(([k, t]) => ({ v: k, title: t.name, blurb: t.blurb, thumb: this.thumbs[k] ||= templateThumb(k) }));
    return `<div class="cards" role="group">${items.map((it) => `<button type="button" class="card" data-act="template" data-arg="${it.v}" aria-pressed="${it.v === cur}"><div class="thumb">${it.thumb}</div><b>${esc(it.title)}</b><span>${esc(it.blurb)}</span></button>`).join('')}</div>
      <div class="info" data-live="info">${this.infoHTML()}</div>`;
  }

  r_dims() {
    const L = this.p.layout;
    if (L.mode === 'custom' || L.template === 'custom') return this.customEditor();
    const t = TEMPLATES[L.template]; const prm = { ...t.defaults, ...(L.params[L.template] || {}) };
    const base = `layout.params.${L.template}`;
    const q = t.questions.filter((x) => !x.show || x.show(prm)).map((x) => {
      const path = `${base}.${x.key}`;
      if (x.type === 'len') return fLen(path, x.label, { min: x.min, max: x.max, help: x.help, dflt: t.defaults[x.key] });
      if (x.type === 'int') return fNum(path, x.label, { min: x.min, max: x.max, int: true, step: 1, help: x.help, dflt: t.defaults[x.key] });
      if (x.type === 'seg') return fSeg(path, x.label, x.options, { num: x.num, help: x.help, dflt: t.defaults[x.key] });
      if (x.type === 'toggle') return fToggle(path, x.label, { help: x.help, dflt: t.defaults[x.key] });
      return '';
    });
    // group toggles visually
    const parts = []; let tg = [];
    for (const h of q) { if (h.startsWith('<div class="toggle"')) tg.push(h); else { if (tg.length) { parts.push(`<div class="group" style="padding-bottom:4px">${tg.join('')}</div>`); tg = []; } parts.push(h); } }
    if (tg.length) parts.push(`<div class="group" style="padding-bottom:4px">${tg.join('')}</div>`);
    return `<div class="note"><b>${esc(t.name)}</b> — ${esc(t.blurb)}. <a href="#" data-act="goStep" data-arg="1">Change layout</a></div>
      ${parts.join('')}
      <div class="info" data-live="info">${this.infoHTML()}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button class="btn small" data-act="toCustom">${icon('wrench')}Edit runs leg by leg</button>
        <button class="btn small ghost" data-act="resetParams">Reset to defaults</button>
      </div>`;
  }

  customEditor() {
    const c = this.p.layout.custom || { paths: [] }, sel = this.app.selection;
    const runs = c.paths.map((path, pi) => {
      const b = `layout.custom.paths.${pi}`;
      const legs = path.legs.map((L, li) => {
        const h = norm360(L.heading);
        const dirs = DIRS.some(([d]) => Math.abs(d - h) < 0.01) ? DIRS : [...DIRS, [h, `${h.toFixed(1)}°`]];
        const on = sel && sel.path === path.id && sel.leg === li;
        return `<div class="leg ${on ? 'sel' : ''}"><span class="n">${li + 1}</span>
          <select class="inp" data-bind="${b}.legs.${li}.kind" data-kind="select" aria-label="Leg type">${[['level', 'Level'], ['stair', 'Stair'], ['ramp', 'Ramp']].map(([k, l]) => `<option value="${k}" ${k === L.kind ? 'selected' : ''}>${l}</option>`).join('')}</select>
          ${lenc(`${b}.legs.${li}.len`, L.len, { label: 'Plan length' })}
          <select class="inp" data-bind="${b}.legs.${li}.heading" data-kind="select" data-numeric="1" aria-label="Direction">${dirs.map(([d, l]) => `<option value="${d}" ${Math.abs(d - h) < 0.01 ? 'selected' : ''}>${l}</option>`).join('')}</select>
          <button class="x" data-act="delLeg" data-arg="${pi}:${li}" title="Remove leg" aria-label="Remove leg">${icon('x')}</button>
          ${L.kind !== 'level' ? `<div class="leg-extra"><div><label style="font-size:12px;color:var(--ink-3)">Rise (− = going down)</label>${lenc(`${b}.legs.${li}.rise`, L.rise || 0, { label: 'Rise, negative going down' })}</div>${L.kind === 'stair' ? `<div><label style="font-size:12px;color:var(--ink-3)">Risers</label><input class="inp num" type="number" min="1" max="30" data-bind="${b}.legs.${li}.risers" data-kind="int" value="${L.risers || ''}" aria-label="Risers"></div>` : `<div><label style="font-size:12px;color:var(--ink-3)">Slope</label><div class="num" style="padding-top:8px">${L.len ? (Math.abs(L.rise || 0) / L.len * 100).toFixed(1) : 0}%</div></div>`}</div>` : ''}
        </div>`;
      }).join('');
      return `<div class="run ${sel && sel.path === path.id ? 'sel' : ''}">
        <div class="run-h"><input data-bind="${b}.name" data-kind="text" value="${esc(path.name)}" aria-label="Run name">
          <button class="btn small ghost" data-act="dupRun" data-arg="${pi}" title="Duplicate run">${icon('dup')}</button>
          <button class="btn small ghost danger" data-act="delRun" data-arg="${pi}" title="Delete run">${icon('trash')}</button></div>
        <div class="minirow"><div><label>Start X</label>${lenc(`${b}.start.0`, path.start[0])}</div><div><label>Start Y (from house)</label>${lenc(`${b}.start.1`, path.start[1])}</div><div><label>Elevation</label>${lenc(`${b}.start.2`, path.start[2])}</div></div>
        <div class="minirow">
          <div><label>Type</label><select class="inp" data-bind="${b}.type" data-kind="select">${[['guard', 'Guard'], ['rail', 'Post & rail'], ['wall', 'Wall handrail']].map(([k, l]) => `<option value="${k}" ${k === (path.type || 'guard') ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div><label>Start</label><select class="inp" data-bind="${b}.startTerm" data-kind="select">${[['post', 'Post'], ['wall', 'Into wall'], ['free', 'Free end']].map(([k, l]) => `<option value="${k}" ${k === path.startTerm ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div><label>End</label><select class="inp" data-bind="${b}.endTerm" data-kind="select">${[['post', 'Post'], ['wall', 'Into wall'], ['free', 'Free end']].map(([k, l]) => `<option value="${k}" ${k === path.endTerm ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        </div>
        <div class="minirow" style="grid-template-columns:minmax(0,1fr)"><div><label>Walking side (looking along the run)</label><select class="inp" data-bind="${b}.walk" data-kind="select" data-numeric="1"><option value="-1" ${(path.walk ?? -1) < 0 ? 'selected' : ''}>On my right</option><option value="1" ${(path.walk ?? -1) > 0 ? 'selected' : ''}>On my left</option></select></div></div>
        ${legs}
        <div class="run-f"><button class="btn small" data-act="addLeg" data-arg="${pi}">${icon('plus')}Add leg</button></div>
      </div>`;
    }).join('');
    return `<div class="note">Custom layout. X runs left → right along the house, Y runs out from the house, elevation is height above grade. Legs chain from the run's start point; directions: ↓ Out = away from the house.</div>
      <div class="runs">${runs || '<div class="empty">No runs yet.</div>'}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">
        <button class="btn small primary" data-act="addRun">${icon('plus')}Add run</button>
        <button class="btn small" data-act="toTemplate">Back to a template</button>
        ${c.context?.length ? '<button class="btn small ghost" data-act="clearCtx">Clear site context</button>' : ''}
      </div>
      <div class="info" data-live="info">${this.infoHTML()}</div>`;
  }

  r_style() {
    const cmp = this.app.compareRows();
    const price = (k) => { const r = cmp?.find((x) => x.style === k); return r ? money(r.total) : ''; };
    const sys = this.sys, st = sys.style;
    const look = sys.look && LOOKS[sys.look] && ['picket', 'ornamental', 'horizontal'].includes(st) ? LOOKS[sys.look] : null;
    let opts = '';
    if (look) {
      const S = (k) => this.lib.sections.find((x) => x.key === k);
      opts += `<div class="look-spec"><div class="lt">${lookThumb(sys.look)}</div><div><b>${String(look.no).padStart(2, '0')} ${esc(look.name)}</b>
        <table class="spec"><tbody>${lookSpec(look, sys, S).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table>
        ${look.note ? `<div class="help" style="color:var(--warn)">${esc(look.note)}</div>` : ''}
        <button class="btn small ghost" data-act="look" data-arg="">Clear the look (keep these members)</button></div></div>`;
    }
    if (st === 'picket' || st === 'ornamental') opts += fSelect('system.infill', 'Picket', this.secOptions('picket')) + this.orientSeg('infill', this.sys.infill) + fRange('system.gap', 'Max clear between pickets', { min: 2.5, max: 4.375, step: 0.0625, fmt: inch, fmtKey: 'inch', help: 'Code: under 4" on level runs. Pickets are spaced evenly in every bay.' });
    if (st === 'horizontal') opts += fSelect('system.infill', 'Horizontal bar', this.secOptions('hbar')) + this.orientSeg('infill', this.sys.infill) + fRange('system.gap', 'Max clear between bars', { min: 2.5, max: 4.375, step: 0.0625, fmt: inch, fmtKey: 'inch' });
    if (st === 'cable') opts += fSelect('system.infill', 'Cable', this.secOptions('cable')) + fRange('system.cableSpacing', 'Cable spacing (clear)', { min: 2.5, max: 3.5, step: 0.125, fmt: inch, fmtKey: 'inch', help: 'Tensioned cable deflects; most makers want ~3" or less.' });
    if (st === 'ornamental' && !look) opts += `<div class="group" style="padding-bottom:4px"><h3>Ornamental details</h3>${fToggle('system.orn.collars', 'Collars top & bottom of each picket')}${fToggle('system.orn.finials', 'Finials on posts', { help: 'Posts run above the top rail.' })}</div>
      ${fSeg('system.orn.basketEvery', 'Basket every', [[0, 'None'], [2, '2nd'], [3, '3rd'], [4, '4th']], { num: true })}
      ${fSeg('system.orn.scrolls', 'Scrolls per bay', [[0, 'None'], [2, 'Two'], [4, 'Four']], { num: true })}`;
    if (['picket', 'ornamental', 'mesh'].includes(st)) opts += fRange('system.bottomGap', 'Gap under bottom rail', { min: 1.5, max: 4, step: 0.125, fmt: inch, fmtKey: 'inch' });
    if (st === 'glass') opts += `<div class="info">1/2" panels clamped between posts, 2" off the deck, 1" gaps at posts. Glass type and clamps are picked in Hardware.</div>`;
    if (st === 'frameless') opts += `<div class="info">Frameless: continuous base shoe and cap rail, panels split at 4 ft max. No posts. Shoe and cap are priced per foot in Hardware.</div>`;
    if (st === 'mesh') opts += `<div class="info">Mesh or perforated panels set between posts and rails. Panel material is priced per sq ft in Hardware.</div>`;
    return cards('system.style', Object.entries(STYLES).map(([k, s]) => ({ v: k, title: s.name, blurb: s.blurb, thumb: styleThumb(k), price: price(k) })).map((x) => x), { cls: 'cards' }).replace(/data-v="([^"]+)"/g, 'data-act="style" data-arg="$1" data-v="$1"').replace('data-bind="system.style" data-kind="seg"', '')
      + `<div class="group"><h3>${esc(STYLES[st].name)} options</h3>${opts || '<div class="help">No extra options for this style.</div>'}</div>`
      + this.lookBook();
  }

  /** The look book: 22 ready-made designs. Prices fill in after the step draws. */
  lookBook() {
    const cur = this.sys.look;
    const cmp = this.app._cmpLooks;
    const price = (k) => { const r = cmp?.find((x) => x.look === k); return r ? money(r.total) : ''; };
    const cardsHTML = LOOK_KEYS.map((k) => { const L = LOOKS[k]; return `<button type="button" class="card" data-act="look" data-arg="${k}" aria-pressed="${cur === k}"><div class="thumb">${lookThumb(k)}</div><em class="price" data-look-price="${k}"${price(k) ? '' : ' hidden'}>${price(k)}</em><b>${String(L.no).padStart(2, '0')} ${esc(L.name)}</b><span>${esc(L.blurb)}</span></button>`; }).join('');
    if (!cmp) setTimeout(() => this.fillLookPrices(), 30);
    return `<details class="group lookbook" ${cur || ['ornamental', 'picket'].includes(this.sys.style) ? 'open' : ''}><summary><h3 style="display:inline">Look book <span class="sub">22 ready-made designs</span></h3></summary>
      <div class="help" style="margin:6px 0 0">A look sets the posts, rails, pickets and spacing, and adds its ornament to the drawing, the takeoff and the hours. Card prices are this layout in each look.</div>
      <div class="cards looks">${cardsHTML}</div></details>`;
  }
  fillLookPrices() {
    if (STEPS[this.step].id !== 'style' || !this.body.querySelector('[data-look-price]')) return;
    const rows = this.app.compareLooks();
    for (const r of rows) { const el = this.body.querySelector(`[data-look-price="${r.look}"]`); if (el) { el.textContent = money(r.total); el.hidden = false; } }
  }

  r_members() {
    const sys = this.sys, fr = sys.style === 'frameless';
    const C = CODE_BASES[this.p.code.basis] || CODE_BASES.IRC2021;
    const hr = sys.handrail;
    return `<div class="group"><h3>Heights <span class="sub">${esc(C.name.split(' (')[0])}</span></h3><div class="grid2">
        ${fLen('system.guardHeight', 'Guard height (level)', { min: 30, max: 48, help: `Min ${inch(C.guardHeight)}` })}
        ${fLen('system.stairGuardHeight', 'Guard height (stairs)', { min: 30, max: 48, help: `Min ${inch(C.stairGuardHeight)}, vertical from nosings` })}</div></div>
      ${fr ? '<div class="info">Frameless glass has no posts or top rail — sizes come from the shoe maker.</div>' : `
      <div class="group"><h3>Posts</h3>
        ${fSelect('system.post', 'Post section', this.secOptions('post'))}${this.orientSeg('post', sys.post)}
        ${fRange('system.postSpacing', 'Max post spacing', { min: 36, max: 84, step: 1, fmt: (v) => ftIn(+v), fmtKey: 'ftin', help: 'Posts are spaced evenly between corners, ends, and gates.' })}
        ${fSeg('system.postTops', 'Post tops', [['under', 'Under a continuous top rail'], ['above', 'Above the rail, capped']])}</div>
      <div class="group"><h3>Rails</h3>
        ${fSelect('system.top', 'Top rail', [...this.secOptions('rail'), ...this.secOptions('handrail').filter(([k]) => !this.lib.sections.find((s) => s.key === k)?.uses.includes('rail'))])}${this.orientSeg('top', sys.top)}
        ${fSelect('system.cap', 'Cap rail on the top rail', this.secOptions('cap', [['none', 'None']]), { help: 'A cap sits on the top rail; guard height is to the top of the cap.' })}
        ${['picket', 'ornamental', 'mesh', 'horizontal'].includes(sys.style) ? fSelect('system.bottom', 'Bottom rail', this.secOptions('rail', [['none', 'None']])) + this.orientSeg('bottom', sys.bottom) : ''}
        ${fSelect('system.gateFrame', 'Gate frame', this.secOptions('frame'))}${this.orientSeg('gateFrame', sys.gateFrame)}</div>`}
      <div class="group"><h3>Handrail</h3>
        ${fSeg('system.handrail.mode', 'Separate graspable handrail', [['none', 'None'], ['stairs', 'Stairs & ramps'], ['all', 'Everywhere']], { help: 'Wall handrails and post & rail runs always get one.' })}
        ${hr.mode !== 'none' || true ? `${fSelect('system.handrail.section', 'Handrail section', this.secOptions('handrail'))}
        <div class="grid2">${fLen('system.handrail.height', 'Height above nosings', { min: 30, max: 42, help: `${inch(C.hrMin)}–${inch(C.hrMax)}` })}${fLen('system.handrail.bracketSpacing', 'Wall bracket spacing', { min: 24, max: 72, step: 1 })}</div>
        ${fSeg('system.handrail.ends', 'Ends', [['return', 'Return to wall / post'], ['cap', 'End cap']])}` : ''}</div>
      <div class="group"><h3>Screening <span class="sub">not an engineering design</span></h3><div data-live="screen">${this.screenHTML()}</div></div>`;
  }

  r_mount() {
    const sys = this.sys, fin = this.lib.rates.finish;
    const allowed = { steel: ['none', 'primer', 'powder', 'galv', 'duplex'], stainless: ['brushed', 'none'], aluminum: ['powder', 'anodized', 'none'] }[sys.material] || Object.keys(fin);
    const mounts = [
      ['top-plate', 'Surface mount', 'Base plate + anchors on top'],
      ['side-fascia', 'Side mount', 'Plate on the slab or rim face'],
      ['core-drilled', 'Core-drilled', 'Set in cored holes, grouted'],
      ['embedded', 'Embedded', 'Cast in with new concrete'],
    ];
    const sw = Object.entries(FINISH_COLORS).map(([k, c]) => `<button type="button" data-v="${k}" aria-pressed="${sys.color === k}" title="${esc(c.name)}" style="display:flex;align-items:center;gap:8px;justify-content:flex-start"><i style="width:18px;height:18px;border-radius:50%;background:${c.hex};box-shadow:inset 0 0 0 1px rgb(0 0 0 / .25)"></i>${esc(c.name)}</button>`).join('');
    return `${fSeg('system.material', 'Material', [['steel', 'Carbon steel'], ['stainless', 'Stainless'], ['aluminum', 'Aluminum']])}
      <div class="cards">${mounts.map(([k, t, b]) => `<button type="button" class="card" data-act="mount" data-arg="${k}" aria-pressed="${sys.mounting === k}"><b>${t}</b><span>${b}</span></button>`).join('')}</div>
      ${sys.mounting === 'top-plate' ? fSelect('system.plate', 'Base plate', BASE_PLATES.filter((p) => p.anchors === 4).map((p) => [p.key, p.name])) : ''}
      ${sys.mounting === 'side-fascia' ? fSelect('system.fasciaPlate', 'Fascia plate', BASE_PLATES.filter((p) => p.anchors === 2).map((p) => [p.key, p.name])) : ''}
      ${fSeg('system.substrate', 'Anchoring into', [['concrete', 'Concrete'], ['wood', 'Wood framing'], ['masonry', 'Masonry']])}
      <div class="group"><h3>Finish</h3>
        ${fSelect('system.finish', 'Finish', allowed.map((k) => [k, fin[k]?.name || k]))}
        <div class="q"><div class="ql">Color (for the 3D view & proposal)</div><div class="seg" data-bind="system.color" data-kind="seg" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr))">${sw}</div></div>
      </div>`;
  }

  r_hardware() {
    const sys = this.sys, est = this.app.est, model = this.app.model;
    const roles = Object.keys(model?.bom.parts || {});
    const rows = roles.map((role) => {
      const line = est.parts.find((x) => x.role === role);
      const cur = resolvePart(this.p, this.lib, role, model);
      const opts = this.lib.catalog.filter((x) => x.role === role);
      return `<tr><td><b style="font-weight:600">${esc(ROLES[role]?.label || role)}</b><br><select class="inp" style="height:34px;font-size:14px;margin-top:4px" data-bind="system.parts.${role}" data-kind="select" aria-label="${esc(ROLES[role]?.label || role)}">${opts.map((o) => `<option value="${o.id}" ${cur && o.id === cur.id ? 'selected' : ''}>${esc(o.mfr)} — ${esc(o.name)} (${money(o.price, 2)}/${o.unit})</option>`).join('')}</select></td>
        <td class="n">${line ? `${line.qty} ${line.unit}` : ''}<br><b class="num">${line ? money(line.cost) : ''}</b>${line?.placeholder ? '<br><span class="tag ph">placeholder</span>' : ''}</td></tr>`;
    }).join('');
    return `${cards('system.fittingsMfr', MANUFACTURERS.map((m) => ({ v: m, title: m, blurb: { 'R&B Wagner': 'Fittings, brackets, flanges, cable & glass', 'Blumcraft (CRL)': 'Premium cast & stainless, glass rail', 'King Architectural': 'Ornamental castings, gate hardware', 'Julius Blum': 'Handrail mouldings, brackets, caps', 'C.R. Laurence': 'Glass shoe, clamps, stainless', 'Shop / generic': 'Shop-made and commodity parts' }[m] })), { cls: 'mfrs' })}
      <div class="banner" style="margin-top:12px">${icon('book')}<div>Part numbers are blank and prices are placeholders until you load your supplier sheets. <a href="#" data-act="libraries" data-arg="parts">Edit prices / import CSV</a></div></div>
      ${roles.length ? `<div class="tbl-wrap"><table><thead><tr><th>Part for this job</th><th class="n">Qty / cost</th></tr></thead><tbody>${rows}</tbody></table></div>
      <button class="btn small ghost" style="margin-top:8px" data-act="resetParts">Reset overrides to preferred maker</button>` : '<div class="empty">No purchased parts on this layout yet.</div>'}`;
  }

  r_gates() {
    const legs = this.gateLegs();
    const gates = this.p.gates;
    if (!legs.length) return `<div class="empty">Gates go on level guard runs at least 40" long. This layout has none${this.sys.style === 'frameless' ? ' (frameless glass has no posts to hang a gate)' : ''}.</div>`;
    const where = legs.map((l) => [`${l.path.id}:${l.idx}`, `${l.path.name} · leg ${l.idx + 1} (${ftIn(l.len)})`]);
    const list = gates.map((g, gi) => {
      const L = this.app.model.legs.find((l) => l.path.id === g.pathId && l.idx === g.leg);
      const valid = L && L.kind === 'level' && L.guard;
      const b = `gates.${gi}`;
      return `<div class="group"><h3>${icon('gate')} Gate ${gi + 1}${valid ? '' : ' <span class="tag ph">not on a level guard run</span>'}<span class="sub"><button class="btn small ghost danger" data-act="delGate" data-arg="${gi}">${icon('trash')}Remove</button></span></h3>
        <div class="q"><label>Where</label><select class="inp" data-bind="${b}.where" data-kind="select">${where.map(([k, l]) => `<option value="${k}" ${k === `${g.pathId}:${g.leg}` ? 'selected' : ''}>${esc(l)}</option>`).join('')}${valid ? '' : '<option selected disabled>Pick a run…</option>'}</select></div>
        ${valid ? fRange(`${b}.offset`, 'Center of gate from start of leg', { min: Math.ceil(g.width / 2 + 4), max: Math.floor(L.len - g.width / 2 - 4), step: 1, fmt: (v) => ftIn(+v), fmtKey: 'ftin' }) : ''}
        <div class="grid2">${fLen(`${b}.width`, 'Clear width', { min: 24, max: 72, step: 1 })}<div>${fSeg(`${b}.swing`, 'Swing', [['in', 'In'], ['out', 'Out']])}</div></div>
        ${fSeg(`${b}.hinge`, 'Hinge side', [['start', 'Toward leg start'], ['end', 'Toward leg end']])}
        ${fToggle(`${b}.selfClosing`, 'Self-closing hinges')}${fToggle(`${b}.poolLatch`, 'Pool-safety latch', { help: 'Picks the magnetic latch in Hardware.' })}${fToggle(`${b}.dropRod`, 'Drop rod / cane bolt')}
      </div>`;
    }).join('');
    return `${list || '<div class="empty">No gates on this job.</div>'}<button class="btn primary" style="margin-top:14px;width:100%" data-act="addGate">${icon('plus')}Add a gate</button>`;
  }

  r_review() {
    const e = this.app.est, m = this.app.model, cmp = this.app.compareRows() || [];
    const st = this.sys.style;
    const fails = (this.app.checks || []).filter((c) => c.level === 'fail');
    return `${fails.length ? `<div class="banner" style="background:light-dark(#fdecec,#2d1515)"><div><b>${fails.length} code issue${fails.length > 1 ? 's' : ''}</b> — ${fails.map((f) => esc(f.title)).join('; ')}. See the Code tab.</div></div>` : ''}
      <div class="group"><h3>This bid</h3><table><tbody>
        <tr><td>Railing</td><td class="n">${ftIn(e.totalLF * 12)}</td></tr>
        <tr><td>Posts / gates</td><td class="n">${m.counts.posts} / ${m.counts.gates}</td></tr>
        <tr><td>Steel weight</td><td class="n">${Math.round(e.weight).toLocaleString()} lb</td></tr>
        <tr><td>Shop / field hours</td><td class="n">${e.labor.fabHrs.toFixed(1)} / ${e.labor.installHrs.toFixed(1)}</td></tr>
        <tr><td><b>Sell price</b></td><td class="n"><b class="num" style="font-size:18px">${money(e.total)}</b></td></tr></tbody></table></div>
      <div class="group"><h3>Alternates <span class="sub">same layout</span></h3><table><thead><tr><th>Style</th><th class="n">Price</th><th class="n">$/LF</th><th></th></tr></thead><tbody>
        ${cmp.map((r) => `<tr${r.style === st ? ' style="background:var(--accent-soft)"' : ''}><td>${esc(STYLES[r.style].name)}</td><td class="n num">${money(r.total)}</td><td class="n num">${money(r.perLF)}</td><td class="n">${r.style === st ? '<span class="tag">current</span>' : `<button class="btn small ghost" data-act="style" data-arg="${r.style}">Use</button>`}</td></tr>`).join('')}
      </tbody></table></div>
      <div class="group"><h3>Markups for this bid</h3><div class="grid2">
        ${fNum('markup.materialPct', 'Material markup', { suffix: '%', min: 0, max: 200, step: 0.5 })}
        ${fNum('markup.overheadPct', 'Labor overhead', { suffix: '%', min: 0, max: 200, step: 0.5 })}
        ${fNum('markup.contingencyPct', 'Contingency', { suffix: '%', min: 0, max: 100, step: 0.5 })}
        ${fNum('markup.profitPct', 'Profit', { suffix: '%', min: 0, max: 100, step: 0.5 })}
        ${fNum('markup.taxOnMaterialPct', 'Sales tax on material', { suffix: '%', min: 0, max: 20, step: 0.025 })}
      </div><div class="help" style="font-size:13px;color:var(--ink-3)">Rates and production factors live in Libraries → Labor & rates.</div></div>
      <div class="group"><h3>Proposal text</h3>
        ${fArea('scopeNotes', 'Extra scope notes', { rows: 3, placeholder: 'e.g. Remove and dispose of existing wood railing.' })}
        ${fArea('clarifications', 'Clarifications & exclusions (one per line)', { rows: 6 })}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
        <button class="btn primary" data-act="proposal">${icon('file')}Open proposal</button>
        <button class="btn" data-act="save">${icon('save')}Save</button>
        <button class="btn" data-act="exportBOM">${icon('table')}Export BOM</button>
      </div>`;
  }
}
export { isRound };
