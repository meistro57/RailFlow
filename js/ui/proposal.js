// filename: web/js/ui/proposal.js
// Customer proposal: title block, 3D view, plan, scope, price, clarifications, signatures.

import { openDialog, copyText, toast } from './dialogs.js';
import { STYLES, FINISH_COLORS } from '../state.js';
import { TEMPLATES } from '../templates.js';
import { MATERIALS, BASE_PLATES } from '../data/sections.js';
import { LOOKS } from '../data/looks.js';
import { resolvePart } from '../estimate.js';
import { ftIn, inch, money, esc } from '../util.js';
import { icon } from './icons.js';

export function scopeLines(app) {
  const p = app.store.project, lib = app.store.lib, m = app.model, sys = p.system;
  const S = (k) => lib.sections.find((s) => s.key === k);
  const post = S(sys.post), top = S(sys.top), bottom = S(sys.bottom), inf = S(sys.infill), hr = S(sys.handrail.section);
  const cap = sys.cap && sys.cap !== 'none' ? S(sys.cap) : null;
  const look = sys.look ? LOOKS[sys.look] : null;
  const tname = p.layout.mode === 'custom' ? 'the locations shown' : `the ${TEMPLATES[p.layout.template]?.name.toLowerCase()}`;
  const matWord = { steel: 'steel', stainless: 'stainless steel', aluminum: 'aluminum' }[sys.material];
  const lf = m.lf, out = [];
  const fi = (v) => ftIn(Math.round(v));
  const noun = { picket: 'picket', horizontal: 'horizontal bar', cable: 'cable', glass: 'glass panel', frameless: 'frameless glass', mesh: 'mesh panel', ornamental: 'ornamental picket' }[sys.style];
  const bits = [lf.level && `${fi(lf.level)} level guard`, lf.stair && `${fi(lf.stair)} stair guard`, lf.ramp && `${fi(lf.ramp)} ramp guard`, lf.rail && `${fi(lf.rail)} post & handrail`, lf.wallRail && `${fi(lf.wallRail)} wall-mounted handrail`].filter(Boolean);
  out.push(`Furnish and install ${fi(lf.level + lf.stair + lf.ramp + lf.rail + lf.wallRail)} of ${matWord} ${noun} railing at ${tname} (${bits.join(', ')}).`);
  if (sys.style !== 'frameless' && post) {
    const plate = BASE_PLATES.find((x) => x.key === (sys.mounting === 'side-fascia' ? sys.fasciaPlate : sys.plate));
    const anchor = resolvePart(p, lib, 'anchor', m);
    const pl = plate ? `${plate.w}" x ${plate.l}" x ${inch(plate.t).replace('"', '')}"` : '';
    const anc = anchor ? `(${plate?.anchors || 4}) ${anchor.name.replace(/, galv$/, '')} anchors each` : 'anchors';
    const mt = { 'top-plate': `surface mounted on ${pl} base plates, ${anc}`, 'side-fascia': `side mounted on ${pl} fascia plates, ${anc}`, 'core-drilled': 'set in core-drilled holes with non-shrink grout', embedded: 'cast in place' }[sys.mounting];
    out.push(`${post.name} posts at ${ftIn(sys.postSpacing)} max on center, ${mt}.`);
    const lc = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
    out.push(`Top rail ${cap ? `${cap.name} over ${lc(top?.name || '—')}` : top?.name || '—'}${bottom && ['picket', 'ornamental', 'mesh', 'horizontal'].includes(sys.style) ? `; bottom rail ${bottom.name}` : ''}.`);
  }
  const fill = {
    picket: () => `${inf?.name} pickets, ${inch(sys.gap)} max clear.`,
    ornamental: () => `${inf?.name} pickets, ${inch(sys.gap)} max clear${sys.orn.collars ? ', collars top and bottom' : ''}${+sys.orn.basketEvery ? `, basket every ${sys.orn.basketEvery}${['', '', 'nd', 'rd', 'th'][+sys.orn.basketEvery]} picket` : ''}${+sys.orn.scrolls ? `, ${sys.orn.scrolls} scrolls per bay` : ''}${sys.orn.finials && sys.postTops === 'above' ? ', finials on posts' : ''}.`,
    horizontal: () => `${inf?.name} horizontal infill, ${inch(sys.gap)} max clear.`,
    cable: () => `${inf?.name} at ${inch(sys.cableSpacing)} clear with tensioners and end fittings.`,
    glass: () => `${resolvePart(p, lib, 'glassPanel', m)?.name || 'Tempered glass'} panels with stainless clamps.`,
    frameless: () => `${resolvePart(p, lib, 'glassPanel', m)?.name || 'Tempered glass'} in ${resolvePart(p, lib, 'glassShoe', m)?.name.toLowerCase() || 'base shoe'} with ${resolvePart(p, lib, 'glassCap', m)?.name.toLowerCase() || 'cap rail'}.`,
    mesh: () => `${resolvePart(p, lib, 'meshPanel', m)?.name || 'Mesh'} infill panels.`,
  }[sys.style];
  out.push(look ? `Infill: "${look.name}" design — ${look.spec.map(([k, v]) => `${k.toLowerCase()}: ${v}`).join('; ')}.` : `Infill: ${fill()}`);
  out.push(`Guards ${inch(sys.guardHeight)} high${lf.stair ? `, ${inch(sys.stairGuardHeight)} on stairs measured from nosings` : ''}.`);
  if (sys.handrail.mode !== 'none' && (lf.handrail || lf.wallRail) && hr) out.push(`${hr.name} graspable handrail at ${inch(sys.handrail.height)} above nosings${sys.handrail.mode === 'all' ? ' on all runs' : ' at stairs and ramps'}${lf.wallRail ? ', including wall-mounted handrail on brackets' : ''}.`);
  if (m.counts.gates) {
    const g = p.gates.filter((q) => m.gates.some((x) => x.id === q.id));
    const hinge = resolvePart(p, lib, 'gateHinge', m), latch = resolvePart(p, lib, 'gateLatch', m);
    out.push(`(${g.length}) gate${g.length > 1 ? 's' : ''}, ${g.map((q) => inch(q.width)).join(' / ')} clear, matching infill, with ${hinge?.name.toLowerCase() || 'hinges'} and ${latch?.name.toLowerCase() || 'latch'}${g.some((q) => q.dropRod) ? ' and drop rod' : ''}.`);
  }
  out.push(`Finish: ${lib.rates.finish[sys.finish]?.name || sys.finish}, ${FINISH_COLORS[sys.color]?.name.toLowerCase() || sys.color}.`);
  if (p.scopeNotes?.trim()) out.push(...p.scopeNotes.trim().split('\n').filter(Boolean));
  return out;
}

export function openProposal(app) {
  const opts = { breakdown: false, alternates: false, view: true, plan: true };
  const snap = app.viewer.snapshot(1400, 860);
  const plan = app.plan.exportSVG(430, 300);
  const api = openDialog({
    title: 'Proposal',
    body: '<div id="propWrap"></div>',
    foot: `<label style="display:flex;align-items:center;gap:6px;margin-right:auto;flex-wrap:wrap">
        <input type="checkbox" data-o="view" checked> 3D view <input type="checkbox" data-o="plan" checked style="margin-left:10px"> Plan
        <input type="checkbox" data-o="breakdown" style="margin-left:10px"> Price breakdown <input type="checkbox" data-o="alternates" style="margin-left:10px"> Alternates</label>
      <button class="btn" data-copy>${icon('dup')}Copy as text</button><button class="btn primary" data-print>${icon('print')}Print / PDF</button>`,
  });
  const draw = () => { api.root.querySelector('#propWrap').innerHTML = sheetHTML(app, opts, snap, plan); };
  draw();
  api.root.querySelectorAll('[data-o]').forEach((c) => { c.onchange = () => { opts[c.dataset.o] = c.checked; draw(); }; });
  api.root.querySelector('[data-print]').onclick = () => {
    const pr = document.getElementById('printRoot'); pr.innerHTML = sheetHTML(app, opts, snap, plan);
    try { window.print(); } catch { /* sandboxed */ }
    setTimeout(() => toast('If no print dialog opened, run RailFlow locally — hosted previews block printing.'), 600);
  };
  api.root.querySelector('[data-copy]').onclick = () => copyText(textVersion(app, opts));
}

function sheetHTML(app, o, snap, plan) {
  const p = app.store.project, e = app.est, lib = app.store.lib, c = lib.company || {}, rep = lib.report || {};
  const accent = /^#[0-9a-f]{3,8}$/i.test(rep.accent || '') ? rep.accent : '#e0592a';
  const lines = scopeLines(app);
  const alts = o.alternates ? (app.compareRows() || []).filter((r) => r.style !== p.system.style) : [];
  const s = e.sums;
  const brk = [['Materials & purchased parts', s.materialRaw + s.materialMarkup + s.tax], ['Finish', s.finishCost], ['Fabrication, drawings & installation', s.laborCost + s.overhead + s.other], ['Contingency & profit', s.contingency + s.profit]];
  const clar = (p.clarifications || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const mark = rep.showLogo !== false && c.logo ? `<img class="logo" src="${esc(c.logo)}" alt="${esc(c.name || 'Company')} logo">`
    : rep.showRailFlowMark !== false ? '<svg viewBox="0 0 32 32" width="34" height="34"><rect width="32" height="32" rx="7" fill="#1b1e22"/><path d="M6 24V9M26 24V9M5 9h22M6 20h20M11 9v11M16 9v11M21 9v11" stroke="#e0592a" stroke-width="2.4" stroke-linecap="round"/></svg>' : '';
  // Customer-facing price: one lump sum, or subtotal / sales tax / total. Sales tax is the
  // material tax already in the estimate; it is never folded into a line item here.
  const tax = s.tax || 0;
  const priceBlock = rep.priceFormat === 'tax'
    ? `<table class="pricebox"><tbody><tr><td>Subtotal</td><td class="n num">${money(e.total - tax)}</td></tr><tr><td>Sales tax (material)</td><td class="n num">${money(tax)}</td></tr></tbody></table><div class="grand"><span>Total, furnished & installed</span><span>${money(e.total)}</span></div>`
    : `<div class="grand"><span>Lump sum, furnished & installed</span><span>${money(e.total)}</span></div>`;
  return `<div class="sheet" style="--rep-accent:${accent}">
    <div class="tb">
      <div class="brandcell">${mark}
        <div><b style="font:700 15px var(--font-c)">${esc(c.name || 'Your company')}</b><small>${esc([c.address, c.phone, c.email, c.website].filter(Boolean).join(' · ') || 'Set company info in File → Settings & branding')}${c.license ? ` · Lic. ${esc(c.license)}` : ''}</small></div></div>
      <div><small>Project / client</small><b>${esc(p.meta.name)}</b><br>${esc(p.meta.client || '')}${p.meta.address ? `<br>${esc(p.meta.address)}` : ''}</div>
      <div><small>Bid # · date · estimator</small>${esc(p.meta.bidNo || '—')}<br>${esc(p.meta.date || '')}<br>${esc(p.meta.estimator || '')}</div>
    </div>
    <h1>${esc(rep.title || 'Railing proposal')}</h1>
    ${(o.view || o.plan) ? `<div class="figs" style="margin-top:12px;${o.view && o.plan ? '' : 'grid-template-columns:1fr'}">${o.view ? `<img src="${snap}" alt="3D view of the proposed railing">` : ''}${o.plan ? plan : ''}</div>` : ''}
    <h3>Scope of work</h3><ul style="margin:0;padding-left:18px">${lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <h3>Price</h3>
    ${o.breakdown ? `<table><tbody>${brk.map(([l, v]) => `<tr><td>${l}</td><td class="n num">${money(v)}</td></tr>`).join('')}</tbody></table>` : ''}
    ${priceBlock}
    ${alts.length ? `<h3>Alternates (same layout)</h3><table><tbody>${alts.map((r) => `<tr><td>${esc(STYLES[r.style].name)} in lieu of ${esc(STYLES[p.system.style].name.toLowerCase())}</td><td class="n num">${money(r.total)}</td><td class="n num">${r.total >= e.total ? 'add ' : 'deduct '}${money(Math.abs(r.total - e.total))}</td></tr>`).join('')}</tbody></table>` : ''}
    <h3>Clarifications & exclusions</h3><ul style="margin:0;padding-left:18px">${clar.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    <div class="sig"><div>${esc(rep.signatureLabel || 'Accepted by (customer) / date')}</div><div>${esc(c.name || 'Contractor')} / date</div></div>
    ${rep.footer ? `<div class="foot">${esc(rep.footer).replace(/\n/g, '<br>')}</div>` : ''}
  </div>`;
}

function textVersion(app, o) {
  const p = app.store.project, e = app.est, rep = app.store.lib.report || {}, tax = e.sums.tax || 0;
  const alts = o.alternates ? (app.compareRows() || []).filter((r) => r.style !== p.system.style) : [];
  return [
    `${(rep.title || 'Railing proposal').toUpperCase()} — ${p.meta.name}`, [p.meta.client, p.meta.address].filter(Boolean).join(', '), `Bid ${p.meta.bidNo || '—'} · ${p.meta.date}`, '',
    'SCOPE', ...scopeLines(app).map((l) => `- ${l}`), '',
    ...(rep.priceFormat === 'tax' ? [`SUBTOTAL: ${money(e.total - tax)}`, `SALES TAX (material): ${money(tax)}`, `TOTAL: ${money(e.total)} furnished & installed`] : [`PRICE: ${money(e.total)} lump sum, furnished & installed`]),
    ...(alts.length ? ['', 'ALTERNATES', ...alts.map((r) => `- ${STYLES[r.style].name}: ${money(r.total)}`)] : []), '',
    'CLARIFICATIONS', ...(p.clarifications || '').split('\n').filter(Boolean).map((l) => `- ${l.trim()}`),
    ...(rep.footer ? ['', rep.footer] : []),
  ].join('\n');
}
