// filename: web/js/data/rates.js
// Labor, production, finish and markup defaults. Every number here is a starting
// point for a residential misc-metals shop. Tune them in Libraries > Labor & rates;
// your tuned set is saved and reused on every project.

export function defaultRates() {
  return {
    labor: { shopRate: 85, fieldRate: 95, draftRate: 75, crewSize: 2 },
    material: {
      perLb: { steel: 1.15, stainless: 4.9, aluminum: 3.9 },
      // Optional carbon-steel $/lb by shape family, the way supplier counter sheets
      // price them. Blank (null) = use the steel $/lb above for everything.
      perLbByFamily: { tube: null, anglebar: null, dom: null },
      platePerLb: 1.05,
      wastePct: 10,
      buyFullSticks: true,
    },
    production: {
      // shop hours per lineal foot of guard, by infill style
      fabPerLF: { picket: 0.55, horizontal: 0.45, cable: 0.35, glass: 0.3, frameless: 0.15, mesh: 0.45, ornamental: 0.85 },
      stairFactor: 1.6,   // multiplier on fab hrs for raked (stair) runs
      rampFactor: 1.25,
      fabPerPost: 0.35,
      fabPerCorner: 0.5,
      fabPerGate: 3.5,
      fabHandrailPerLF: 0.2,
      fabPerBracket: 0.1,
      fabPerCasting: 0.08, // collars, baskets, scrolls, knuckles, spears, panels — welded on
      // Look-book ornament work made in the shop from bar stock, hours per piece.
      // Added on top of the per-LF rate above.
      fabOrn: { ring: 0.15, rung: 0.05, arch: 0.2, belly: 0.2, loop: 0.3, lozenge: 0.3, twist: 0.12, shortPicket: 0.05, quatrefoil: 0.35, scroll: 0.15, rolled: 0.75 },
      installPerLF: 0.3,
      installPerPost: { 'top-plate': 0.35, 'side-fascia': 0.45, 'core-drilled': 0.6, embedded: 0.25 },
      installPerGate: 1.5,
      installPerBracket: 0.25,
      installPerGlassPanel: 0.5,
      draftingBase: 2,
      draftingPerLF: 0.03,
      fieldMeasure: 2,
    },
    // finish $ = max(minCharge, weight x weightFactor x perLb + area x perSqft).
    // weightFactor lets a galvanizer's billing weight (e.g. 1.06 x black weight) be modelled.
    finish: {
      none:          { name: 'Mill / bare',                perLb: 0,    perSqft: 0,    minCharge: 0, weightFactor: 1 },
      primer:        { name: 'Shop primer',                perLb: 0,    perSqft: 0.65, minCharge: 0, weightFactor: 1 },
      powder:        { name: 'Powder coat',                perLb: 0,    perSqft: 3.25, minCharge: 150, weightFactor: 1 },
      galv:          { name: 'Hot-dip galvanize',          perLb: 0.55, perSqft: 0,    minCharge: 250, weightFactor: 1 },
      duplex:        { name: 'Galvanize + powder (duplex)', perLb: 0.55, perSqft: 3.75, minCharge: 400, weightFactor: 1 },
      brushed:       { name: '#4 brushed (stainless)',     perLb: 0,    perSqft: 2.5,  minCharge: 0, weightFactor: 1 },
      anodized:      { name: 'Clear anodized (aluminum)',  perLb: 0,    perSqft: 2.1,  minCharge: 200, weightFactor: 1 },
    },
    other: { shopConsumablesPerHr: 6, delivery: 150, mobilizationPerTrip: 125, trips: 2, permitAllowance: 0, engineeringAllowance: 0 },
    markup: { materialPct: 15, overheadPct: 20, contingencyPct: 5, profitPct: 12, taxOnMaterialPct: 0 },
    clarifications: [
      'Price based on dimensions shown; final dimensions field verified before fabrication.',
      'Excludes permits, stamped engineering, and concrete or deck repair unless listed above.',
      'Excludes removal and disposal of existing railings unless listed above.',
      'Substrate (concrete, framing, blocking) by others, adequate for railing anchorage.',
      'Price valid for 30 days.',
    ].join('\n'),
  };
}

// Code bases used for screening checks. IRC values are the 2021 IRC defaults;
// IBC values cover commercial / multifamily common areas. Always confirm with the AHJ.
export const CODE_BASES = {
  IRC2021: {
    name: 'IRC 2021 (one- & two-family)',
    guardHeight: 36, stairGuardHeight: 34, guardTrigger: 30,
    hrMin: 34, hrMax: 38, hrRisers: 4,
    sphere: 4, stairSphere: 4.375, triangle: 6,
    rampMaxSlope: 1 / 12, rampAbsMax: 1 / 8,
    concentratedLb: 200, uniformPlf: 0,
    hrGripMin: 1.25, hrGripMax: 2.0, hrWallClear: 1.5,
  },
  IBC2021: {
    name: 'IBC 2021 (commercial / multifamily)',
    guardHeight: 42, stairGuardHeight: 42, guardTrigger: 30,
    hrMin: 34, hrMax: 38, hrRisers: 2,
    sphere: 4, stairSphere: 4.375, triangle: 6,
    rampMaxSlope: 1 / 12, rampAbsMax: 1 / 12,
    concentratedLb: 200, uniformPlf: 50,
    hrGripMin: 1.25, hrGripMax: 2.0, hrWallClear: 1.5,
  },
  CUSTOM: {
    name: 'Custom / local amendments',
    guardHeight: 36, stairGuardHeight: 34, guardTrigger: 30,
    hrMin: 34, hrMax: 38, hrRisers: 4,
    sphere: 4, stairSphere: 4.375, triangle: 6,
    rampMaxSlope: 1 / 12, rampAbsMax: 1 / 8,
    concentratedLb: 200, uniformPlf: 0,
    hrGripMin: 1.25, hrGripMax: 2.0, hrWallClear: 1.5,
  },
};
