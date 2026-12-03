// filename: web/js/estimate.js
// BOM + rates -> priced estimate. Pure functions; no DOM.

import { weightPerFt, perimeter, BASE_PLATES, plateWeight, MATERIALS, STYLE_DEFAULTS, rateKey } from './data/sections.js';
import { pickPart, ROLES } from './data/catalog.js';
import { buildModel } from './geometry.js';
import { applyStyle, applyLook } from './state.js';
import { deepClone } from './util.js';
import { LOOKS, LOOK_KEYS } from './data/looks.js';

/** Which catalog part fills each role for this project (override > preferred maker > generic). */
export function resolvePart(project, lib, role, model) {
  const sys = project.system;
  const id = sys.parts?.[role];
  if (id) { const p = lib.catalog.find((q) => q.id === id); if (p) return p; }
  const list = lib.catalog.filter((p) => p.role === role);
  if (role === 'anchor') {
    const wood = sys.substrate === 'wood';
    return list.find((p) => (wood ? /lag/i.test(p.name) : /3\/8" x 3-3\/4" wedge/i.test(p.name))) || list[0] || null;
  }
  if (role === 'gateHinge' && (project.gates || []).some((g) => g.selfClosing)) {
    return list.find((p) => p.selfClosing) || pickPart(lib.catalog, role, sys.fittingsMfr);
  }
  if (role === 'gateLatch' && (project.gates || []).some((g) => g.poolLatch)) {
    return list.find((p) => /pool/i.test(p.name)) || pickPart(lib.catalog, role, sys.fittingsMfr);
  }
  const hint = LOOKS[sys.look]?.parts?.[role];
  if (hint) {
    const hits = list.filter((p) => hint.test(p.name));
    if (hits.length) return hits.find((p) => p.mfr === sys.fittingsMfr) || hits[0];
  }
  void model;
  return pickPart(lib.catalog, role, sys.fittingsMfr);
}

export function estimate(project, lib, model) {
  const sys = project.system, R = lib.rates, mk = project.markup || R.markup;
  const mat = sys.material, perLb = R.material.perLb[mat] ?? R.material.perLb.steel;
  const secMap = Object.fromEntries(lib.sections.map((s) => [s.key, s]));
  const waste = (R.material.wastePct || 0) / 100;

  // ---- stock material ----
  const stock = [];
  for (const [key, rec] of Object.entries(model.bom.linear)) {
    const sec = secMap[key]; if (!sec) continue;
    const netFt = rec.inches / 12, wantFt = netFt * (1 + waste);
    const sticks = sec.stockFt ? Math.ceil(wantFt / sec.stockFt - 1e-9) : 0;
    const buyFt = R.material.buyFullSticks && sticks ? sticks * sec.stockFt : wantFt;
    const wpf = weightPerFt(sec, mat);
    const fam = mat === 'steel' ? +(R.material.perLbByFamily || {})[rateKey(sec)] : 0;
    const rate = fam > 0 ? fam : perLb;
    const cost = sec.costPerFt != null && sec.costPerFt !== '' ? buyFt * +sec.costPerFt : buyFt * wpf * rate;
    stock.push({ perLb: rate, key, name: sec.name, roles: [...rec.roles], netFt, buyFt, sticks, stockFt: sec.stockFt, wpf, netWeight: netFt * wpf, buyWeight: buyFt * wpf, cost, area: netFt * perimeter(sec) / 12 });
  }
  stock.sort((a, b) => b.cost - a.cost);

  // ---- plates ----
  const plates = [];
  const dens = MATERIALS[mat]?.density ?? 1;
  const platePerLb = mat === 'steel' ? R.material.platePerLb : perLb;
  for (const [key, qty] of Object.entries(model.bom.plates)) {
    const p = BASE_PLATES.find((q) => q.key === key); if (!p) continue;
    const wt = plateWeight(p) * dens * qty;
    plates.push({ key, name: p.name, qty, weight: wt, cost: wt * platePerLb * (1 + waste), area: (2 * p.w * p.l) / 144 * qty });
  }

  // ---- purchased parts ----
  const parts = [];
  for (const [role, rawQty] of Object.entries(model.bom.parts)) {
    const part = resolvePart(project, lib, role, model);
    const unit = ROLES[role]?.unit || 'ea';
    const qty = ['ft', 'sqft'].includes(unit) ? Math.ceil(rawQty * 10) / 10 : Math.ceil(rawQty - 1e-9);
    parts.push({ role, label: ROLES[role]?.label || role, unit, qty, part, price: part ? +part.price : 0, cost: part ? qty * +part.price : 0, placeholder: part ? !!part.placeholder : true, missing: !part });
  }
  parts.sort((a, b) => b.cost - a.cost);

  // ---- weight / area / finish ----
  const weight = stock.reduce((s, l) => s + l.netWeight, 0) + plates.reduce((s, p) => s + p.weight, 0);
  const area = stock.filter((l) => !l.roles.includes('cable')).reduce((s, l) => s + l.area, 0) + plates.reduce((s, p) => s + p.area, 0);
  const fin = R.finish[sys.finish] || R.finish.none;
  const finishRaw = weight * (fin.weightFactor || 1) * (fin.perLb || 0) + area * (fin.perSqft || 0);
  const finishCost = finishRaw > 0 ? Math.max(fin.minCharge || 0, finishRaw) : 0;

  // ---- labor ----
  const pr = R.production, c = model.counts, lf = model.lf;
  const ft = (inches) => inches / 12;
  const fabRate = pr.fabPerLF[sys.style] ?? 0.5;
  const fab = {
    level: ft(lf.level) * fabRate,
    stair: ft(lf.stair) * fabRate * pr.stairFactor,
    ramp: ft(lf.ramp) * fabRate * pr.rampFactor,
    rail: ft(lf.rail) * pr.fabHandrailPerLF * 1.5,
    handrail: ft(lf.handrail) * pr.fabHandrailPerLF,
    posts: c.posts * pr.fabPerPost,
    corners: c.corners * pr.fabPerCorner,
    gates: c.gates * pr.fabPerGate,
    brackets: (c.postBrackets + c.wallBrackets) * pr.fabPerBracket,
    castings: c.castings * pr.fabPerCasting,
    ornaments: Object.entries(c.orn || {}).reduce((h, [kind, q]) => h + q * (+(pr.fabOrn || {})[kind] || 0), 0),
  };
  const fabHrs = Object.values(fab).reduce((a, b) => a + b, 0);
  const guardLF = ft(lf.level + lf.stair + lf.ramp);
  const inst = {
    runs: (guardLF + ft(lf.rail)) * pr.installPerLF,
    wallRail: ft(lf.wallRail) * pr.installPerLF * 0.6,
    posts: c.posts * (pr.installPerPost[sys.mounting] ?? 0.4),
    gates: c.gates * pr.installPerGate,
    brackets: c.wallBrackets * pr.installPerBracket,
    glass: c.glassPanels * pr.installPerGlassPanel,
  };
  const installHrs = Object.values(inst).reduce((a, b) => a + b, 0);
  const totalLF = guardLF + ft(lf.rail) + ft(lf.wallRail);
  const draftHrs = totalLF > 0 ? pr.draftingBase + totalLF * pr.draftingPerLF : 0;
  const measureHrs = totalLF > 0 ? pr.fieldMeasure : 0;
  const L = R.labor;
  const labor = {
    fabHrs, installHrs, draftHrs, measureHrs, fab, inst,
    fabCost: fabHrs * L.shopRate, installCost: installHrs * L.fieldRate, draftCost: draftHrs * L.draftRate, measureCost: measureHrs * L.fieldRate,
  };
  labor.cost = labor.fabCost + labor.installCost + labor.draftCost + labor.measureCost;
  labor.crewDays = installHrs / Math.max(1, L.crewSize) / 8;

  const o = R.other;
  const other = {
    consumables: fabHrs * o.shopConsumablesPerHr,
    delivery: totalLF > 0 ? +o.delivery : 0,
    mobilization: totalLF > 0 ? o.mobilizationPerTrip * o.trips : 0,
    permit: +o.permitAllowance || 0,
    engineering: +o.engineeringAllowance || 0,
  };
  other.total = Object.values(other).reduce((a, b) => a + b, 0);

  // ---- roll-up ----
  const stockCost = stock.reduce((s, l) => s + l.cost, 0);
  const plateCost = plates.reduce((s, p) => s + p.cost, 0);
  const partsCost = parts.reduce((s, p) => s + p.cost, 0);
  const materialRaw = stockCost + plateCost + partsCost;
  const materialMarkup = (materialRaw + finishCost) * (mk.materialPct / 100);
  const tax = materialRaw * (mk.taxOnMaterialPct / 100);
  const overhead = labor.cost * (mk.overheadPct / 100);
  const subtotal = materialRaw + finishCost + materialMarkup + tax + labor.cost + overhead + other.total;
  const contingency = subtotal * (mk.contingencyPct / 100);
  const profit = (subtotal + contingency) * (mk.profitPct / 100);
  const total = subtotal + contingency + profit;

  const placeholders = parts.filter((p) => p.placeholder && p.qty > 0).length;
  return {
    stock, plates, parts, weight, area, finish: { name: fin.name, cost: finishCost },
    labor, other,
    sums: { stockCost, plateCost, partsCost, materialRaw, finishCost, materialMarkup, tax, laborCost: labor.cost, overhead, other: other.total, subtotal, contingency, profit },
    total, totalLF, guardLF, perLF: totalLF ? total / totalLF : 0,
    hours: fabHrs + installHrs + draftHrs + measureHrs,
    placeholders,
  };
}

/** Same layout, every infill style: quick "what if" pricing table. */
export function compareStyles(project, lib, layoutFn) {
  const rows = [];
  for (const style of Object.keys(STYLE_DEFAULTS)) {
    const p = deepClone(project);
    if (style !== project.system.style) applyStyle(p.system, style); // the current style prices as built
    if (style === 'glass' || style === 'frameless') { p.system.finish = p.system.material === 'steel' ? p.system.finish : 'brushed'; }
    const layout = layoutFn(p);
    const m = buildModel(p, lib, layout);
    const e = estimate(p, lib, m);
    rows.push({ style, total: e.total, perLF: e.perLF, hours: e.hours, weight: e.weight });
  }
  return rows;
}

/** Same layout in every look-book design (js/data/looks.js). */
export function compareLooks(project, lib, layoutFn) {
  return LOOK_KEYS.map((key) => {
    const p = deepClone(project);
    if (p.system.look !== key) applyLook(p.system, key);
    const e = estimate(p, lib, buildModel(p, lib, layoutFn(p)));
    return { look: key, total: e.total, perLF: e.perLF };
  });
}
