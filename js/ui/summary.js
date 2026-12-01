// filename: web/js/ui/summary.js
// Right-hand estimate panel: the number, where it comes from, the cut list, the code check.

import { money, num, esc, ftIn } from '../util.js';

const COLORS = { material: '#2b6cb0', finish: '#7aa7d8', labor: '#e0592a', other: '#9aa2ac', markup: 'var(--ink)' };

export class SummaryPanel {
  constructor(app) {
    this.app = app; this.el = document.getElementById('summary'); this.tab = 'breakdown';
    this.el.addEventListener('click', (e) => {
      const t = e.target.closest('[data-tab]'); if (t) { this.tab = t.dataset.tab; this.render(); return; }
      const a = e.target.closest('[data-act]'); if (a) this.app.wizard.onAction(a.dataset.act, a.dataset.arg, a);
    });
  }
  render() {
    const e = this.app.est, checks = this.app.checks || [];
    if (!e) return;
    const s = e.sums;
    const markup = s.materialMarkup + s.tax + s.overhead + s.contingency + s.profit;
    const parts = [['material', 'Material', s.materialRaw], ['finish', 'Finish', s.finishCost], ['labor', 'Labor', s.laborCost], ['other', 'Delivery & other', s.other], ['markup', 'Markup, OH & profit', markup]];
    const tot = parts.reduce((a, p) => a + p[2], 0) || 1;
    const fails = checks.filter((c) => c.level === 'fail').length;
    this.el.innerHTML = `
      <div class="sum-top">
        <div class="lbl">Estimated sell price</div>
        <div class="total">${money(e.total)}</div>
        <div class="kpis">
          <div class="kpi"><b>${e.totalLF ? money(e.perLF) : '—'}</b><span>per LF</span></div>
          <div class="kpi"><b>${num(e.totalLF, 1)}</b><span>lineal ft</span></div>
          <div class="kpi"><b>${num(e.hours, 1)}</b><span>hours</span></div>
        </div>
        <div class="stack" aria-hidden="true">${parts.map(([k, , v]) => `<i style="width:${(v / tot * 100).toFixed(2)}%;background:${COLORS[k]}"></i>`).join('')}</div>
        <div class="legend">${parts.map(([k, l, v]) => `<span><i class="sw" style="background:${COLORS[k]}"></i>${l}</span><span class="n">${money(v)}</span>`).join('')}</div>
        ${e.placeholders ? `<div class="banner" style="margin:12px 0 0">${e.placeholders} purchased part${e.placeholders > 1 ? 's use' : ' uses'} placeholder pricing. <a href="#" data-act="libraries" data-arg="parts">Load real prices</a></div>` : ''}
      </div>
      <div class="tabs" role="tablist">
        <button data-tab="breakdown" role="tab" aria-selected="${this.tab === 'breakdown'}">Breakdown</button>
        <button data-tab="materials" role="tab" aria-selected="${this.tab === 'materials'}">Materials</button>
        <button data-tab="code" role="tab" aria-selected="${this.tab === 'code'}">Code${fails ? `<span class="cnt">${fails}</span>` : ''}</button>
      </div>
      <div class="sum-body">${this[`t_${this.tab}`](e, checks)}</div>`;
  }

  t_breakdown(e) {
    const L = e.labor, s = e.sums, R = this.app.store.lib.rates, mk = this.app.store.project.markup;
    const row = (l, v, sub = '') => `<tr><td>${l}${sub ? `<br><span style="color:var(--ink-3);font-size:12.5px">${sub}</span>` : ''}</td><td class="n num">${money(v)}</td></tr>`;
    return `<table><tbody>
      <tr class="sub"><td colspan="2"><h4 style="margin:10px 0 0">Material</h4></td></tr>
      ${row('Stock steel', s.stockCost, `${Math.round(e.stock.reduce((a, l) => a + l.buyWeight, 0))} lb bought, ${R.material.wastePct}% waste`)}
      ${s.plateCost ? row('Plates', s.plateCost) : ''}
      ${row('Purchased parts', s.partsCost)}
      ${row(`Finish — ${esc(e.finish.name)}`, s.finishCost, `${Math.round(e.weight)} lb · ${Math.round(e.area)} sq ft`)}
      <tr class="sub"><td colspan="2"><h4 style="margin:10px 0 0">Labor</h4></td></tr>
      ${row('Shop fabrication', L.fabCost, `${L.fabHrs.toFixed(1)} hr @ ${money(R.labor.shopRate)}`)}
      ${row('Field install', L.installCost, `${L.installHrs.toFixed(1)} hr @ ${money(R.labor.fieldRate)} · ~${Math.max(0.5, Math.ceil(L.crewDays * 2) / 2)} crew-day`)}
      ${row('Shop drawings', L.draftCost, `${L.draftHrs.toFixed(1)} hr`)}
      ${row('Field measure', L.measureCost, `${L.measureHrs.toFixed(1)} hr`)}
      <tr class="sub"><td colspan="2"><h4 style="margin:10px 0 0">Other</h4></td></tr>
      ${row('Shop consumables', e.other.consumables)}
      ${row('Delivery & trips', e.other.delivery + e.other.mobilization)}
      ${e.other.permit ? row('Permit allowance', e.other.permit) : ''}${e.other.engineering ? row('Engineering allowance', e.other.engineering) : ''}
      <tr class="sub"><td colspan="2"><h4 style="margin:10px 0 0">Markups</h4></td></tr>
      ${row(`Material markup ${mk.materialPct}%`, s.materialMarkup)}
      ${s.tax ? row(`Sales tax ${mk.taxOnMaterialPct}%`, s.tax) : ''}
      ${row(`Labor overhead ${mk.overheadPct}%`, s.overhead)}
      ${row(`Contingency ${mk.contingencyPct}%`, s.contingency)}
      ${row(`Profit ${mk.profitPct}%`, s.profit)}
      </tbody><tfoot><tr><td>Total</td><td class="n num">${money(e.total)}</td></tr></tfoot></table>`;
  }

  t_materials(e) {
    const m = this.app.model;
    return `<h4>Stock <span>${e.stock.reduce((a, l) => a + l.sticks, 0)} sticks</span></h4>
      <table><thead><tr><th>Section</th><th class="n">Net</th><th class="n">Buy</th><th class="n">$</th></tr></thead><tbody>
      ${e.stock.map((l) => `<tr><td>${esc(l.name)}<br><span style="color:var(--ink-3);font-size:12.5px">${esc(l.roles.join(', '))}</span></td><td class="n num">${num(l.netFt, 1)}′</td><td class="n num">${l.sticks ? `${l.sticks}×${l.stockFt}′` : `${num(l.buyFt, 1)}′`}</td><td class="n num">${money(l.cost)}</td></tr>`).join('')}
      ${e.plates.map((p) => `<tr><td>${esc(p.name)}</td><td class="n num">${p.qty} ea</td><td class="n num">${num(p.weight, 1)} lb</td><td class="n num">${money(p.cost)}</td></tr>`).join('')}
      </tbody></table>
      <h4>Purchased parts</h4>
      <table><tbody>${e.parts.map((p) => `<tr><td>${esc(p.part ? p.part.name : p.label)}<br><span style="color:var(--ink-3);font-size:12.5px">${esc(p.part?.mfr || '')}${p.placeholder ? ' · <span class="tag ph">placeholder</span>' : ''}</span></td><td class="n num">${p.qty} ${p.unit}</td><td class="n num">${money(p.cost)}</td></tr>`).join('') || '<tr><td>None</td></tr>'}</tbody></table>
      <h4>Counts</h4>
      <table><tbody>
        <tr><td>Posts</td><td class="n num">${m.counts.posts}</td></tr>
        <tr><td>Pickets</td><td class="n num">${m.counts.pickets}</td></tr>
        <tr><td>Corners & junctions</td><td class="n num">${m.counts.corners}</td></tr>
        <tr><td>Level / stair / ramp guard</td><td class="n num">${ftIn(m.lf.level)} / ${ftIn(m.lf.stair)} / ${ftIn(m.lf.ramp)}</td></tr>
        <tr><td>Handrail</td><td class="n num">${ftIn(m.lf.handrail + m.lf.rail)}</td></tr>
      </tbody></table>
      <button class="btn small" style="margin-top:12px" data-act="exportBOM">Export BOM (CSV)</button>`;
  }

  t_code(e, checks) {
    let grp = '';
    return `<ul class="checks">${checks.map((c) => {
      const head = c.group !== grp ? `<li class="grp">${esc(c.group)}</li>` : ''; grp = c.group;
      return `${head}<li class="${c.level}"><i class="ic">${c.level === 'ok' ? '✓' : c.level === 'warn' ? '!' : c.level === 'fail' ? '×' : 'i'}</i><div><b>${esc(c.title)}</b><span>${esc(c.detail)}</span></div></li>`;
    }).join('')}</ul>`;
  }
}
