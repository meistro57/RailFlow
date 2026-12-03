// filename: web/js/data/catalog.js
// Purchased-parts catalog, grouped by ROLE so the geometry engine can ask
// "how many wall brackets?" and the hardware step picks WHICH wall bracket.
//
// IMPORTANT: part numbers are left blank and every price is a PLACEHOLDER so the
// estimate runs end to end. Load real numbers from your supplier price sheets
// (Libraries > Parts > Import CSV). Product families reflect what each maker is
// known for; verify every item against the current catalog before bidding.

export const MANUFACTURERS = [
  'R&B Wagner',
  'Blumcraft (CRL)',
  'King Architectural',
  'Julius Blum',
  'C.R. Laurence',
  'Shop / generic',
];

// role -> how the engine counts it + label shown in the Hardware step
export const ROLES = {
  wallBracket:   { label: 'Handrail wall bracket',          unit: 'ea' },
  postBracket:   { label: 'Handrail bracket on guard post',  unit: 'ea' },
  railReturn:    { label: 'Handrail wall return / end',      unit: 'ea' },
  railEndCap:    { label: 'Rail end cap',                    unit: 'ea' },
  railElbow:     { label: 'Slope-change fitting / elbow',    unit: 'ea' },
  postCap:       { label: 'Post cap',                        unit: 'ea' },
  wallFlange:    { label: 'Rail-to-wall flange / plate',     unit: 'ea' },
  fasciaBracket: { label: 'Side-mount fascia bracket',       unit: 'ea' },
  anchor:        { label: 'Anchor (per hole)',               unit: 'ea' },
  groutCore:     { label: 'Grout per core-drilled post',     unit: 'ea' },
  cable:         { label: 'Cable infill',                    unit: 'ft' },
  cableEnd:      { label: 'Cable tensioner + end fitting set', unit: 'set' },
  glassPanel:    { label: 'Glass infill',                    unit: 'sqft' },
  glassClamp:    { label: 'Glass clamp',                     unit: 'ea' },
  glassShoe:     { label: 'Glass base shoe',                 unit: 'ft' },
  glassCap:      { label: 'Glass cap rail',                  unit: 'ft' },
  meshPanel:     { label: 'Mesh / perforated infill',        unit: 'sqft' },
  ornCollar:     { label: 'Picket collar (casting)',         unit: 'ea' },
  ornBasket:     { label: 'Picket basket / knuckle',         unit: 'ea' },
  ornScroll:     { label: 'Scroll',                          unit: 'ea' },
  ornFinial:     { label: 'Post finial',                     unit: 'ea' },
  ornKnuckle:    { label: 'Picket knuckle (cast / forged)',  unit: 'ea' },
  ornSpear:      { label: 'Spear point (casting)',           unit: 'ea' },
  ornQuatrefoil: { label: 'Quatrefoil (casting)',            unit: 'ea' },
  ornPanel:      { label: 'Cast insert / scroll panel',      unit: 'ea' },
  ornBaluster:   { label: 'Feature baluster (spindle, S-scroll, panel)', unit: 'ea' },
  gateHinge:     { label: 'Gate hinges (pair)',              unit: 'pr' },
  gateLatch:     { label: 'Gate latch',                      unit: 'ea' },
  gateDropRod:   { label: 'Gate drop rod / cane bolt',       unit: 'ea' },
};

let n = 0;
const P = (role, mfr, name, price, extra = {}) => ({ id: `p${String(++n).padStart(3, '0')}`, role, mfr, name, partNo: '', unit: ROLES[role].unit, price, placeholder: true, ...extra });

const RAW = [
  // Handrail wall brackets
  P('wallBracket', 'R&B Wagner',         'Wall bracket, cast, for 1-1/2" pipe', 22),
  P('wallBracket', 'Blumcraft (CRL)',    'Wall bracket, cast, satin stainless', 58),
  P('wallBracket', 'Julius Blum',        'Wall bracket, steel, 3" projection', 19),
  P('wallBracket', 'King Architectural', 'Wall bracket, steel, for 1-1/2" rail', 11),
  P('wallBracket', 'C.R. Laurence',      'Wall bracket, stainless, for 1-1/2" tube', 34),
  P('wallBracket', 'Shop / generic',     'Shop bracket: saddle + bent flat bar', 6),
  // Post-mounted handrail brackets
  P('postBracket', 'R&B Wagner',         'Post-mount handrail bracket', 18),
  P('postBracket', 'Blumcraft (CRL)',    'Post-mount bracket, stainless', 44),
  P('postBracket', 'Julius Blum',        'Post bracket, steel', 16),
  P('postBracket', 'King Architectural', 'Post-mount bracket, steel', 9),
  P('postBracket', 'Shop / generic',     'Shop bracket: saddle + standoff', 5),
  // Returns / ends
  P('railReturn', 'R&B Wagner',          'Wall return fitting, 90°', 14),
  P('railReturn', 'Blumcraft (CRL)',     'Wall return, stainless', 39),
  P('railReturn', 'Julius Blum',         'Wall return fitting', 15),
  P('railReturn', 'King Architectural',  'Handrail return / end', 8),
  P('railReturn', 'Shop / generic',      'Shop-bent return', 3),
  P('railEndCap', 'R&B Wagner',          'Flush end cap', 5),
  P('railEndCap', 'Blumcraft (CRL)',     'End cap, stainless', 16),
  P('railEndCap', 'Julius Blum',         'Flush end cap', 6),
  P('railEndCap', 'King Architectural',  'End cap', 3),
  P('railEndCap', 'Shop / generic',      'Weld-on plate cap', 1.5),
  P('railElbow', 'R&B Wagner',           'Adjustable elbow fitting', 16),
  P('railElbow', 'Blumcraft (CRL)',      'Adjustable fitting, stainless', 42),
  P('railElbow', 'Julius Blum',          'Adjustable fitting', 18),
  P('railElbow', 'King Architectural',   'Rail bend / gooseneck', 7),
  P('railElbow', 'Shop / generic',       'Shop miter (labor only)', 0),
  // Posts
  P('postCap', 'R&B Wagner',             'Post cap, flat, 2" square', 4.5),
  P('postCap', 'Julius Blum',            'Post cap, pyramid', 6),
  P('postCap', 'King Architectural',     'Post cap, ball / pyramid, 2"', 4),
  P('postCap', 'Blumcraft (CRL)',        'Post cap, stainless', 14),
  P('postCap', 'Shop / generic',         'Weld-on 1/8" plate cap', 1.5),
  P('wallFlange', 'R&B Wagner',          'Wall flange', 16),
  P('wallFlange', 'Julius Blum',         'Wall flange', 14),
  P('wallFlange', 'King Architectural',  'Wall plate, steel', 6),
  P('wallFlange', 'Blumcraft (CRL)',     'Wall flange, stainless', 32),
  P('wallFlange', 'Shop / generic',      'Shop 1/4" wall plate', 3),
  P('fasciaBracket', 'R&B Wagner',       'Fascia mount bracket', 38),
  P('fasciaBracket', 'C.R. Laurence',    'Fascia mount bracket, stainless', 45),
  P('fasciaBracket', 'King Architectural', 'Side-mount bracket, steel', 18),
  P('fasciaBracket', 'Shop / generic',   'Shop fascia plate (see plate size)', 0),
  // Anchorage
  P('anchor', 'Shop / generic',          '3/8" x 3-3/4" wedge anchor, galv', 1.6),
  P('anchor', 'Shop / generic',          '1/2" x 4-1/4" wedge anchor, galv', 2.4),
  P('anchor', 'Shop / generic',          '1/2" epoxy anchor (rod + adhesive)', 6),
  P('anchor', 'Shop / generic',          '3/8" x 4" lag + washer (wood)', 1.2),
  P('anchor', 'Shop / generic',          '1/2" through-bolt + backer (wood)', 4.5),
  P('groutCore', 'Shop / generic',       'Non-shrink grout / hydraulic cement', 4),
  // Cable
  P('cable', 'R&B Wagner',               '1/8" 1x19 316 cable', 1.1),
  P('cable', 'C.R. Laurence',            '1/8" 1x19 316 cable', 1.2),
  P('cable', 'Shop / generic',           '1/8" 1x19 316 cable', 0.95),
  P('cableEnd', 'R&B Wagner',            'Tensioner + swage fitting set', 38),
  P('cableEnd', 'C.R. Laurence',         'Tensioner + fitting set', 42),
  P('cableEnd', 'Shop / generic',        'Tensioner + fitting set', 28),
  // Glass
  P('glassPanel', 'C.R. Laurence',       '1/2" tempered clear', 32),
  P('glassPanel', 'Blumcraft (CRL)',     '9/16" laminated tempered', 48),
  P('glassPanel', 'Shop / generic',      '1/2" tempered (by glazier)', 30),
  P('glassClamp', 'C.R. Laurence',       'Square glass clamp, stainless', 28),
  P('glassClamp', 'R&B Wagner',          'Glass clamp, stainless', 24),
  P('glassClamp', 'Blumcraft (CRL)',     'Glass clamp, stainless', 36),
  P('glassShoe', 'C.R. Laurence',        'Aluminum base shoe, dry-glaze', 95),
  P('glassShoe', 'R&B Wagner',           'Dry-glaze base shoe', 90),
  P('glassShoe', 'Blumcraft (CRL)',      'Base shoe system', 110),
  P('glassCap', 'C.R. Laurence',         'Slotted cap rail, 1-1/2" stainless', 28),
  P('glassCap', 'Blumcraft (CRL)',       'Cap rail, stainless', 36),
  P('glassCap', 'R&B Wagner',            'Slotted cap rail', 26),
  // Mesh
  P('meshPanel', 'Shop / generic',       'Woven stainless mesh infill', 14),
  P('meshPanel', 'Shop / generic',       '11ga perforated steel panel', 9),
  // Ornamental
  P('ornCollar', 'King Architectural',   'Cast collar for 1/2" square', 1.85),
  P('ornCollar', 'Julius Blum',          'Picket collar', 3.2),
  P('ornCollar', 'R&B Wagner',           'Picket collar', 2.6),
  P('ornBasket', 'King Architectural',   'Basket / knuckle, 1/2" square', 7.5),
  P('ornBasket', 'R&B Wagner',           'Forged basket', 9),
  P('ornScroll', 'King Architectural',   'C-scroll, 1/2" x 6"', 6),
  P('ornScroll', 'R&B Wagner',           'Forged scroll', 8),
  P('ornFinial', 'King Architectural',   'Post finial / ball top', 5),
  P('ornFinial', 'Julius Blum',          'Urn finial', 14),
  // Look-book castings. A look can ask for a kind by name (cast / ring / forged knuckle, fleur
  // insert vs scroll panel, ...); see js/data/looks.js.
  P('ornKnuckle', 'King Architectural',  'Cast knuckle, for 1/2" or 5/8" square', 2.4),
  P('ornKnuckle', 'King Architectural',  'Ring knuckle (stacked rings), cast', 3.1),
  P('ornKnuckle', 'R&B Wagner',          'Forged knuckle', 4.5),
  P('ornKnuckle', 'Shop / generic',      'Forged knuckle, shop', 3.5),
  P('ornSpear', 'King Architectural',    'Cast spear point, 1/2" square', 2.2),
  P('ornSpear', 'R&B Wagner',            'Spear point', 3),
  P('ornQuatrefoil', 'King Architectural', 'Cast quatrefoil for 1/2" square', 4.5),
  P('ornPanel', 'King Architectural',    'Cast fleur insert, about 10" x 28"', 48),
  P('ornPanel', 'King Architectural',    'Cast scroll panel, about 8" x 11-1/2"', 18),
  P('ornBaluster', 'King Architectural', 'Forged spindle baluster, 5/8" square', 14),
  P('ornBaluster', 'King Architectural', 'Forged S-scroll baluster, about 6" x 26"', 16),
  P('ornBaluster', 'King Architectural', 'Panel baluster, about 8-1/2" x 14" panel', 32),
  // Gates
  P('gateHinge', 'King Architectural',   'Weld-on barrel hinges, 5/8" (pair)', 9),
  P('gateHinge', 'R&B Wagner',           'Gate hinges (pair)', 28),
  P('gateHinge', 'Shop / generic',       'Self-closing spring hinges (pair)', 65, { selfClosing: true }),
  P('gateHinge', 'Shop / generic',       'Bullet hinges (pair)', 6),
  P('gateLatch', 'King Architectural',   'Gravity latch', 9),
  P('gateLatch', 'R&B Wagner',           'Gate latch', 32),
  P('gateLatch', 'Shop / generic',       'Magnetic pool-safety latch, top pull', 95),
  P('gateDropRod', 'King Architectural', 'Cane bolt / drop rod', 14),
  P('gateDropRod', 'Shop / generic',     'Drop rod, shop made', 6),
];

export function defaultCatalog() { return RAW.map((p) => ({ ...p })); }

/** Pick the default part for a role from the preferred maker, falling back sensibly. */
export function pickPart(catalog, role, mfr) {
  const list = catalog.filter((p) => p.role === role);
  return list.find((p) => p.mfr === mfr) || list.find((p) => p.mfr === 'Shop / generic') || list[0] || null;
}

// ---- CSV import / export (mfr, role, partNo, name, unit, price) ----
const CSV_COLS = ['id', 'mfr', 'role', 'partNo', 'name', 'unit', 'price'];
function esc(v) { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }
export function catalogToCSV(catalog) {
  return [CSV_COLS.join(','), ...catalog.map((p) => CSV_COLS.map((c) => esc(p[c])).join(','))].join('\n');
}
export function parseCSV(text) {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c;
    } else if (c === '"' && cell === '') q = true; // a quote only opens a quoted field at its start
    else if (c === '"') cell += c;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}
/** Merge CSV rows into the catalog: rows with a known id update it, others are added. */
export function mergeCatalogCSV(catalog, text) {
  const rows = parseCSV(text);
  if (!rows.length) return { catalog, added: 0, updated: 0, skipped: 0 };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (k) => head.indexOf(k.toLowerCase());
  const out = catalog.map((p) => ({ ...p }));
  let added = 0, updated = 0, skipped = 0;
  for (const r of rows.slice(1)) {
    const get = (k) => (idx(k) >= 0 ? (r[idx(k)] ?? '').trim() : '');
    const role = get('role');
    if (!ROLES[role]) { skipped++; continue; }
    const rec = { mfr: get('mfr') || 'Shop / generic', role, partNo: get('partNo'), name: get('name') || ROLES[role].label, unit: get('unit') || ROLES[role].unit, price: parseFloat(get('price').replace(/[$,]/g, '')) || 0, placeholder: false };
    const id = get('id');
    const hit = id && out.find((p) => p.id === id);
    if (hit) { Object.assign(hit, rec); updated++; } else { out.push({ id: `u${Date.now().toString(36)}${(added++).toString(36)}`, ...rec }); }
  }
  return { catalog: out, added, updated, skipped };
}
