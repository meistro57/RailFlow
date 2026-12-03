// filename: web/js/data/looks.js
// The look book: 22 ready-made railing designs. A look sets the members (posts, rails,
// pickets, spacing) and adds its ornament, which js/ornament.js draws and takes off bay by bay.
//
// All 22 share one frame:
//   posts   HSS 2 x 2 x 3/16 at 5'-9" max
//   top     cap rail 2-1/4" over a 1-1/2 x 1/2 x 1/8 picket channel
//   bottom  1-1/2 x 1/2 x 1/8 picket channel, 3" clear of the walking surface
// Heights inside a bay are drawn for a 42" guard and scaled to the job's guard height.
// Castings are priced from the parts catalog (placeholders until you load prices); rolled,
// bent and twisted pieces are bar stock plus shop hours (Libraries › Labor & rates).

export const LOOK_FRAME = { post: 'HSS2x2x3/16', top: 'CH1.5x.5x1/8', cap: 'CAP2.25', bottom: 'CH1.5x.5x1/8', spacing: 69, bottomGap: 3 };

// style   base infill style (sets the shop hours per LF)
// infill  main picket / bar; gap = clear between them (o.c. minus the bar)
// orient  'rot' = the infill bar turned on edge (belly bars: 1/2" face, 1" deep, bent out of plane)
// parts   which catalog part to default to for a role (matched against the part name)
// spec    what shows under the look and on the proposal
export const LOOKS = {
  frontFence: {
    no: 1, name: 'Front fence', style: 'ornamental', infill: 'SQ5/8', gap: 3.75,
    blurb: 'Rings and rungs in alternating spaces',
    spec: [['Pickets', '5/8" square @ 4-3/8" o.c.'], ['Rings', 'Rolled 1/4 x 1/2 flat, every other space, with a low rung'], ['Rungs', '1/4 x 1/2 flat under the cap in the spaces between']],
  },
  roundArch: {
    no: 2, name: 'Round arch', style: 'ornamental', infill: 'SQ5/8', gap: 3.875,
    blurb: 'An arch in every space, two cast knuckles',
    parts: { ornKnuckle: /cast knuckle/i },
    spec: [['Pickets', '5/8" square @ 4-1/2" o.c.'], ['Arches', '1/2" round bar, bent, one per space, crown at the top rail; end pickets run to the rail'], ['Knuckles', 'Cast, two per picket']],
  },
  lancetArch: {
    no: 3, name: 'Lancet arch', style: 'ornamental', infill: 'SQ5/8', gap: 3.875,
    blurb: 'Tall pointed arches, ring knuckles',
    parts: { ornKnuckle: /ring knuckle/i },
    spec: [['Pickets', '5/8" square @ 4-1/2" o.c.'], ['Arches', '1/2" round bar, bent lancet; end pickets run to the rail'], ['Knuckles', 'Stacked-ring cast, two per picket']],
  },
  bellyBaluster: {
    no: 4, name: 'Belly baluster', style: 'ornamental', infill: 'FB1/2x1', orient: 'rot', gap: 3.875,
    blurb: 'Flat bars bowed out in the lower half',
    spec: [['Bars', '1/2 x 1 flat on edge @ 4-3/8" o.c., bent'], ['Belly', 'About 6" out from the rail line, in the lower half']],
  },
  ringBand: {
    no: 5, name: 'Ring band', style: 'ornamental', infill: 'SQ5/8', gap: 6.375,
    blurb: 'Ring band over raised spear pickets',
    spec: [['Full bars', '5/8" square @ 7" o.c., basket twist low'], ['Spear pickets', '1/2" square with cast spear, tips raised toward mid-bay'], ['Rings', 'Rolled 1/4 x 1/2 flat, one per space'], ['Rails', 'Picket-channel sub-rail and mid-rail']],
    note: 'Above the spear tips the full bars are about 6-3/8" clear. That is over the 4" sphere for a guard — the code check will flag it.',
  },
  quatrefoilBand: {
    no: 6, name: 'Quatrefoil band', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Cast quatrefoils under the cap',
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Quatrefoils', 'Cast, one on each picket'], ['Collars', 'Cast, two per picket']],
  },
  doubleBand: {
    no: 7, name: 'Double band', style: 'ornamental', infill: 'SQ1/2', gap: 3.875, roll: 5,
    blurb: 'Arched bays, bands of short pickets',
    spec: [['Arch', 'Cap and channel rolled, 5" rise in each bay'], ['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Bands', 'Short 1/2" square pickets, double density, under the cap and over the bottom rail'], ['Sub-rails', 'Picket channel, the top one rolled to match']],
  },
  racetrackLoop: {
    no: 8, name: 'Racetrack loop', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Long flat-bar loops on alternate bars',
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c., to the cap'], ['Loops', '1/4 x 1/2 flat, 2-3/4" wide, every other bar, on short stems'], ['Sub-rail', 'Picket channel 3" below the cap']],
  },
  lozenge: {
    no: 9, name: 'Lozenge picket', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Alternate pickets split into a lozenge',
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Lozenges', '1/4 x 1/2 flat, about 3" wide, alternate pickets']],
  },
  fleurInsert: {
    no: 10, name: 'Cast fleur insert', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'One cast fleur insert per bay',
    parts: { ornPanel: /fleur/i },
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Insert', 'Cast fleur insert, about 10" x 28", one per bay; its spine runs on to the top rail and the pickets either side resume above it']],
  },
  knucklePicket: {
    no: 11, name: 'Knuckle picket', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'One forged knuckle each, staggered',
    parts: { ornKnuckle: /forged/i },
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Knuckles', 'Forged, one per picket, staggered high and low']],
  },
  forgedSpindle: {
    no: 12, name: 'Forged spindle', style: 'ornamental', infill: 'SQ5/8', gap: 3.875,
    blurb: 'Forged spindles alternating with pickets',
    parts: { ornBaluster: /spindle/i },
    spec: [['Pickets', '5/8" square @ 4-1/2" o.c.'], ['Spindles', 'Forged, every other position']],
  },
  twistedPicket: {
    no: 13, name: 'Twisted picket', style: 'ornamental', infill: 'SQ5/8', gap: 3.875,
    blurb: 'A 20" twist in alternate pickets',
    spec: [['Pickets', '5/8" square @ 4-1/2" o.c.'], ['Twists', 'About 20" long, alternate pickets']],
  },
  plainPicket: {
    no: 14, name: 'Plain picket', style: 'picket', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Square pickets under a cap rail',
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.']],
  },
  modernHorizontal: {
    no: 15, name: 'Modern horizontal', style: 'horizontal', infill: 'RD1/2', gap: 3.875,
    blurb: 'Horizontal round bars, no pickets',
    spec: [['Bars', '1/2" round @ 4-3/8" o.c., horizontal']],
  },
  scrollFrieze: {
    no: 16, name: 'Scroll frieze', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Running scroll band, forged knuckles',
    parts: { ornKnuckle: /forged/i },
    spec: [['Frieze', '1/4 x 1/2 flat running scroll, about 4" deep'], ['Sub-rail', 'Picket channel 4" below the cap'], ['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Knuckles', 'Forged, two per picket']],
  },
  bellyArch: {
    no: 17, name: 'Belly arch', style: 'ornamental', infill: 'FB1/2x1', orient: 'rot', gap: 4.0,
    blurb: 'Belly bars under an arch band',
    parts: { ornKnuckle: /cast knuckle/i },
    spec: [['Bars', '1/2 x 1 flat on edge @ 4-1/2" o.c., bent belly'], ['Arches', '1/2" round bar, one per space'], ['Knuckles', 'Cast, one per bar']],
  },
  scrollPanel: {
    no: 18, name: 'Cast scroll panel', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Two stacked scroll panels per bay',
    parts: { ornPanel: /scroll panel/i },
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Panels', 'Cast scroll panel, about 8" x 11-1/2", two per bay on a centre bar, short pickets over the top panel']],
  },
  scrollBaluster: {
    no: 19, name: 'Scroll baluster', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Forged S-scroll every third position',
    parts: { ornBaluster: /s-scroll/i },
    spec: [['Pickets', '1/2" square @ 4-3/8" o.c.'], ['Balusters', 'Forged S-scroll, about 6" x 26", every third position']],
  },
  basketTwist: {
    no: 20, name: 'Basket twist', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Basket balusters and double twists',
    spec: [['Balusters', '1/2" square twisted, basket and collars at mid-height, alternating'], ['Pickets', '1/2" square with a double twist'], ['Spacing', '4-3/8" o.c.']],
  },
  panelBaluster: {
    no: 21, name: 'Panel baluster', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'One panel baluster per bay',
    parts: { ornBaluster: /panel baluster/i },
    spec: [['Feature', 'Panel baluster, panel about 8-1/2" x 14", one per bay'], ['Pickets', '1/2" square with a double twist @ 4-3/8" o.c.']],
  },
  quatrefoilFrieze: {
    no: 22, name: 'Quatrefoil frieze', style: 'ornamental', infill: 'SQ1/2', gap: 3.875,
    blurb: 'Rolled quatrefoils, lobes touching',
    spec: [['Quatrefoils', 'Rolled 1/4 x 1/2 flat, about 8-1/2" across, touching'], ['Pickets', '1/2" square @ 4-3/8" o.c., every other one through a quatrefoil centre'], ['Sub-rail', 'Picket channel under the band']],
  },
};

export const LOOK_KEYS = Object.keys(LOOKS);

/** Spec rows for a look as built on this bid: the bid's frame members, then the look's own rows. */
export function lookSpec(look, sys, S) {
  const n = (k) => S(k)?.name || k;
  const lc = (t) => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  const cap = sys.cap && sys.cap !== 'none' ? S(sys.cap) : null;
  const rows = [['Posts', n(sys.post)], ['Top rail', cap ? `${cap.name} over ${lc(n(sys.top))}` : n(sys.top)]];
  if (sys.bottom && sys.bottom !== 'none') rows.push(['Bottom rail', `${n(sys.bottom)}, ${sys.bottomGap}" clear`]);
  return [...rows, ...look.spec];
}
