<p align="center">
  <img src="docs/railflow-banner.svg" alt="RailFlow — Design / Estimate / Fabricate" width="100%">
</p>

<p align="center">
  <img alt="Go" src="https://img.shields.io/badge/Go-1.22%2B-00ADD8?style=flat-square&amp;logo=go&amp;logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D-333333?style=flat-square&amp;logo=threedotjs">
  <img alt="Local first" src="https://img.shields.io/badge/Local-first-ef762d?style=flat-square">
  <img alt="Version" src="https://img.shields.io/badge/version-1.6.0-e0592a?style=flat-square">
  <img alt="Testing" src="https://img.shields.io/badge/tests-74%20%2B%201500--run%20fuzz-526d82?style=flat-square">
</p>

<p align="center"><strong>From the first measurement to the customer proposal.</strong></p>

# RailFlow Estimator

**Design residential railings in 3D and price them — built for estimators, not CAD jockeys.**

Answer a short questionnaire about the job (a stoop, deck, stair, ramp…), watch the railing build itself live in 3D, and walk away with a priced bill of materials, shop and field hours, a code screening, and a customer proposal you can print to PDF.

Runs entirely on your own machine or your shop's network. No cloud, no subscription, no data leaving the building.

<img width="2274" height="1698" alt="image" src="https://github.com/user-attachments/assets/18d3516f-2a5c-44ba-b9ad-56fb1d3df327" />


---

## What It Is

A locally hosted web app with three panes:

| Left | Center | Right |
|---|---|---|
| A 9-step questionnaire | Live 3D model, plan view, or both side by side | The running price, cut list, and code check |

Every answer rebuilds the model and the price instantly. Type a dimension, the stair grows, the picket count changes, the total moves.

It's a static web app — serve the folder and it runs, saving bids in your browser. Add the optional single-file Go server and every estimator on the LAN opens the same bids and the same price library from their browser.

## Why It Exists

Big-box deck designers are built to sell lumber, not to price a steel stoop rail with a self-closing gate. Real CAD is overkill for a residential bid and takes years to learn. The estimator in between needs something that:

- asks questions in plain shop language,
- shows the customer a picture that looks like the real thing,
- counts every post, picket, plate, and anchor the same way every time,
- and turns shop knowledge (rates, waste, markups) into a repeatable number.

## Features

**Layouts**
- Front stoop, deck, balcony / porch, stair flight, ramp, straight run (balcony edge or Juliet)
- Steps off the front (left / centered / right) or either side
- Stair flights with guard, wall handrail, or nothing on each side, plus a guard that can carry on along the upper landing
- Ramps at 1:12 – 1:20 with an automatic intermediate landing over 30 ft
- **Custom layout editor** — build any run leg by leg (level, stair, ramp; any direction), or convert a template and tweak it

**Styles** — every card shows *this exact layout's* price in that style
- Pickets · Horizontal bars · Cable · Glass between posts · Frameless glass in a base shoe · Mesh / perforated panels · Ornamental (collars, baskets, scrolls, finials)

**Look book** — 22 ready-made ornamental designs on the Style step, each card priced for the job's layout
- 01 Front fence · 02 Round arch · 03 Lancet arch · 04 Belly baluster · 05 Ring band · 06 Quatrefoil band · 07 Double band · 08 Racetrack loop · 09 Lozenge picket · 10 Cast fleur insert · 11 Knuckle picket · 12 Forged spindle · 13 Twisted picket · 14 Plain picket · 15 Modern horizontal · 16 Scroll frieze · 17 Belly arch · 18 Cast scroll panel · 19 Scroll baluster · 20 Basket twist · 21 Panel baluster · 22 Quatrefoil frieze
- One frame for all of them: HSS 2×2×3/16 posts at 5'-9", a 2-1/4" cap rail over a picket-channel top rail, a picket-channel bottom rail 3" clear. Heights scale to the job's guard height; stair bays are raked.
- A look draws its ornament in 3D and takes it off: rolled rings, rungs, arches, loops, lozenges, scrolls and quatrefoils as flat / round bar by the foot plus shop hours per piece; twists as hours; knuckles, spears, collars, baskets, cast inserts and forged balusters as parts.
- The opening check looks at the real infill, curves included, and needs a full 4" of height before it calls an opening too wide. Cast inserts count by their outline — confirm the casting's own openings with the maker. *Ring band* is drawn as designed and is flagged: above the spear tips its full bars are about 6-3/8" clear.

**Members**
- Square and rectangular HSS (1-1/2 to 4 in), mechanical tube in 16 / 14 / 11 ga (1×1 up to 2×2), NPS pipe Std and XS (1 to 2-1/2 in — nominal size and actual OD both shown), round tube by actual OD, square / round / flat bar, angle, picket channel, cable
- **Orientation** per member — turn any rectangular tube, flat bar, angle or channel 90° (face ↔ depth); the drawing, plan and bending screen follow it
- Weights and section moduli **calculated from the geometry** — they match AISC published weights within a few percent — or **verified** values you enter from a mill / supplier table. Angles (and anything else without a reliable modulus) are reported as *not evaluated* by the screen, never as a pass
- Posts under a continuous top rail, or above the rail with caps / finials
- Optional **cap rail** on the top rail (guard height is to the top of the cap; the screen checks the cap and rail together)
- Separate graspable handrail on stairs and ramps, everywhere, or not at all

**Mounting & finish**
- Surface plate, side / fascia, core-drilled and grouted, or cast-in
- Concrete, wood framing, or masonry anchors
- Carbon steel, stainless, aluminum
- Mill, primer, powder, hot-dip galvanize, duplex, #4 brushed, anodized — with a color for the 3D view and proposal

**Gates** — on any level guard run: clear width, position, hinge side, swing, self-closing hinges, pool-safety latch, drop rod

**Hardware** — parts are grouped by what they do (wall bracket, return, end cap, post cap, flange, anchor, cable fittings, glass shoe and clamps, castings, gate hardware). Pick a preferred maker and every line follows it; override any single line.
- R&B Wagner · Blumcraft (CRL) · King Architectural · Julius Blum · C.R. Laurence · Shop / generic

**Pricing**
- Stock bought in full sticks (or net + waste — your call)
- Plates by weight, purchased parts, finish by lb and / or sq ft with minimum charges
- Shop, field, drafting, and field-measure hours from your production rates
- Consumables, delivery, trips, permit and engineering allowances
- Material markup, labor overhead, contingency, profit, sales tax on material
- Alternates: the same layout priced in every style

**Code screening** — IRC 2021 (default), IBC 2021, or your own numbers
- Guard heights, guard required over 30", 4" sphere openings, 4-3/8" on stairs, bottom opening / 6" stair triangle
- Stair handrail requirement, handrail height and grip size
- Ramp slope
- Bending screening on posts, top rail, and handrail; cable post spacing

**Output**
- Proposal sheet: title block, 3D image, plan with dimensions, written scope, lump-sum price, optional breakdown and alternates, clarifications, signature lines → print to PDF
- BOM as CSV · bid file as JSON · 3D image as PNG

**Everyday stuff**
- Undo / redo, autosave, light and dark theme, works on a tablet or phone
- Feet-inch input any way you like it: `12'6`, `12-6`, `12' 6 1/2`, `150"`, `12.5'`

---

## Quick Start

There are two ways to run it. Both serve the app from the repo root and pick the next free port if 8090 is taken.

| | Shop server (Go) | Static (Python) |
|---|---|---|
| Needs | Go 1.22+ to build once | Python 3.7+ |
| Bids & library | Shared by everyone on the LAN, saved as JSON in `data/` | Saved in each browser |
| Start | `run.bat` / `./run.sh` with Go installed | `python serve.py` (or `run.bat` / `./run.sh` without Go) |

### Windows

```bat
run.bat
```

With Go installed it builds **`railflow.exe`** and starts it; without Go it falls back to `serve.py`. Open the address it prints — **http://localhost:8090**. Other machines use the **LAN** address it prints, e.g. `http://192.168.1.50:8090`.

`railflow.exe` is one self-contained file with the app embedded — copy it to the shop PC that should host the bids and double-click it there. (It isn't committed to the repo; build it with `go build -o railflow.exe .`)

> First run: Windows SmartScreen may warn about an unsigned program (**More info → Run anyway**), and the firewall may ask to allow network access — allow it on private networks if the rest of the shop should connect.

### WSL / Linux / Mac

```bash
./run.sh                          # Go installed: builds + runs the shop server
RAILFLOW_STATIC=1 ./run.sh        # force the static Python server
```

or directly:

```bash
go build -o railflow . && ./railflow      # shop server
python3 serve.py                          # static, this machine only (127.0.0.1)
python3 serve.py --host 0.0.0.0           # static, shared on the LAN
```

### Server options

```bash
railflow -addr :9000                 # pick the port (no auto-advance when you set it)
railflow -addr 127.0.0.1:8090        # this machine only, not the LAN
railflow -data D:\RailFlowData       # keep bids somewhere else (a backed-up drive, say)
railflow -dev                        # serve the app files from disk — edit JS without rebuilding
```

Both servers only serve the app's own files (`index.html`, `css/`, `js/`, `vendor/`, `fonts/`) — never `.git`, `data/` or the source around them.

> Opening `index.html` by double-clicking won't work — browsers block the app's modules from `file://`. Plain `python -m http.server` works too, but on some Windows machines it serves `.js` with the wrong type and the page stays blank; `serve.py` pins the types.

---

## Using It

### The nine steps

| # | Step | What you answer |
|---|---|---|
| 1 | **Project** | Job name, client, address, bid #, estimator, code basis |
| 2 | **Layout** | Which picture looks most like the job |
| 3 | **Size** | Dimensions and conditions — or edit runs leg by leg |
| 4 | **Style** | Infill style and its options (spacing, cable size, castings…) |
| 5 | **Members** | Guard heights, posts, post spacing, rails, handrail, gate frame |
| 6 | **Mount** | Material, how posts attach, plate size, substrate, finish and color |
| 7 | **Hardware** | Preferred maker, and any line you want to override |
| 8 | **Gates** | Add, place, and outfit gates |
| 9 | **Review** | Markups for this bid, alternates, proposal text |

Answers are kept per layout, so you can flip between *Stoop* and *Deck* without losing either.

### Working the 3D and plan views

- **3D:** drag to orbit, right-drag to pan, scroll to zoom. *Iso / Front / Side / Top* snap the camera.
- **Plan:** drag to pan, scroll to zoom, double-click to fit.
- **Click any rail** to select that run. You get its length, height, post count and bay size, plus **Edit dimensions** and **Add gate here**.
- **Site** toggles the house, slab, steps, and deck. **Dims** toggles dimension labels.
- The model stays framed while you change sizes until you orbit it yourself. Hit **Iso** to go back to auto-framing.

### Custom layouts

Step 3 → **Edit runs leg by leg** (or pick *Custom layout* in step 2).

- **X** runs left → right along the house, **Y** runs out from the house, **Elevation** is height above grade. Units are inches; type feet-inches anywhere.
- Each run has a start point, a type (*Guard*, *Post & rail*, *Wall handrail*), what each end does (*Post*, *Into wall*, *Free end*), and which side people walk on.
- Each leg is *Level*, *Stair*, or *Ramp*, with a plan length and a direction (→ Right, ↓ Out, ← Left, ↑ In, and the 45s). Stairs and ramps take a rise (**negative = going down**) and stairs a riser count.

### The estimate panel

- **Breakdown** — every dollar from stock steel to profit, with hours and rates
- **Materials** — cut list (net feet, sticks to buy, weight, cost), plates, purchased parts, counts
- **Code** — every check, grouped into geometry and structure; any failures also show as a banner on step 9

The chip in the top bar shows *Code OK*, warnings, or issues at a glance; the price chip shows total, $/LF, and LF.

### Keyboard

| Keys | Does |
|---|---|
| `Ctrl+Z` / `Ctrl+Y` (or `Ctrl+Shift+Z`) | Undo / redo |
| `Ctrl+S` | Save now |
| `Ctrl+O` | Open bids |
| `Ctrl+P` | Proposal |
| `↑` / `↓` in a length box | Nudge 1" |
| `Enter` | Commit a length |
| `Esc` | Clear the selection |

---

## Setting Up Your Prices (do this first)

> **Out of the box, every purchased-part price is a placeholder and every part number is blank.** They exist so the math runs end to end. Bidding on them would be guessing.

### 1. Load your supplier price sheets

**Libraries → Parts catalog → Import CSV.** Columns (header row required, order doesn't matter):

```csv
mfr,role,partNo,name,unit,price
R&B Wagner,wallBracket,XXXX,"Wall bracket, cast aluminum, 1-1/2"" pipe",ea,24.50
King Architectural,ornCollar,XXXX,"Cast collar for 1/2"" square",ea,1.95
C.R. Laurence,glassShoe,XXXX,"Dry-glaze base shoe, per ft",ft,98.00
```

- Rows with an **`id`** column matching an existing part update that part; rows without one are added.
- Rows with an unknown `role` are skipped and counted in the import message.
- **Export CSV** first to get every existing row with its `id` — edit the prices in Excel and import it back.

**Roles**

| Role | What it counts |
|---|---|
| `wallBracket` | Handrail brackets on a wall |
| `postBracket` | Handrail brackets on guard posts |
| `railReturn` / `railEndCap` | Handrail and rail ends |
| `railElbow` | Slope-change fittings |
| `postCap` | Post caps |
| `wallFlange` | Rail ends fastened to a wall |
| `fasciaBracket` | Side-mount brackets |
| `anchor` | One per hole |
| `groutCore` | One per core-drilled post |
| `cable` (ft) / `cableEnd` (set) | Cable and tensioner sets |
| `glassPanel` (sq ft) / `glassClamp` / `glassShoe` (ft) / `glassCap` (ft) | Glass systems |
| `meshPanel` (sq ft) | Mesh / perforated infill |
| `ornCollar` / `ornBasket` / `ornScroll` / `ornFinial` | Castings |
| `gateHinge` (pair) / `gateLatch` / `gateDropRod` | Gate hardware |

### 2. Tune labor and rates to your shop

**Libraries → Labor & rates.** Starting values:

| | Default |
|---|---|
| Shop / field / drafting rate | $85 / $95 / $75 per hr, crew of 2 |
| Steel / stainless / aluminum | $1.15 / $4.90 / $3.90 per lb, plate $1.05/lb, 10% waste |
| Fab hrs per LF | Pickets 0.55 · Horizontal 0.45 · Cable 0.35 · Glass 0.30 · Frameless 0.15 · Mesh 0.45 · Ornamental 0.85 |
| Stair / ramp multiplier | 1.6× / 1.25× |
| Per post / corner / gate | 0.35 / 0.5 / 3.5 hr shop |
| Install | 0.30 hr/LF + per post by mount type + 1.5 hr per gate |
| Drafting / field measure | 2 hr + 0.03 hr/LF / 2 hr |
| Look-book ornament, hr per piece | Ring 0.15 · rung 0.05 · arch 0.2 · belly bar 0.2 · loop 0.3 · lozenge 0.3 · twist 0.12 · short picket 0.05 · rolled quatrefoil 0.35 · frieze scroll 0.15 · rolled rail per bay 0.75 — on top of the per-LF rate |

**These are starting guesses.** The best calibration: run two or three past jobs through RailFlow and adjust until the totals land where your real bids did.

### 3. The rest

- **Libraries → Sections** — search and filter by profile, use or size; stock lengths, a $/ft override if you buy off a mill price sheet, verified lb/ft and S<sub>x</sub>, and your own sizes
  - **Import / Export CSV** — columns `key, name, family, shape, a, b, t, uses, stockFt, costPerFt, wtPerFt, Sx, source` (inches; `uses` separated by `;`; gauge walls as decimals, e.g. 11 ga = 0.120). Import shows a preview first: rows to add, rows to update (with the fields that change), and rejected rows with the reason. Nothing is ever deleted, and a built-in size's geometry can't be changed under its key — import it under a new key instead. Export → import is a no-op, so keys stay stable.
- **Libraries → Finishes, markups & company** — finish pricing and minimums, default markups for new bids, default clarifications, and your company name / address / phone / email for the proposal header
- **Libraries → Backup** — export or import the whole library as JSON

On the server, the library is shared by everyone. In browser-only mode it lives in that browser.

---

## How the Price Is Built

```
Stock steel      = sticks to buy × stock length × lb/ft × $/lb      (or $/ft override)
Plates           = plate weight × plate $/lb × (1 + waste)
Parts            = qty × unit price
Finish           = max(minimum, lb × $/lb + sq ft × $/sq ft)

Shop hours       = LF level × style rate
                 + LF stair × style rate × stair factor
                 + LF ramp  × style rate × ramp factor
                 + handrail LF, posts, corners, gates, brackets, castings
Field hours      = railing LF × install rate + posts (by mount) + gates + wall brackets + glass panels
Labor            = shop × shop rate + field × field rate + drafting × drafting rate + measure × field rate

Other            = shop hours × consumables $/hr + delivery + trips × mobilization + allowances

Subtotal         = material + finish + material markup + tax + labor + labor overhead + other
Total            = subtotal + contingency + profit
```

- *Material markup* applies to material + finish. *Tax* applies to raw material. *Overhead* applies to labor.
- *Contingency* is a % of the subtotal; *profit* is a % of subtotal + contingency.
- The project keeps its own markups (step 9). Library markups are only the defaults for new bids.

---

## Code Screening — what it is and isn't

**It is** a fast sanity pass against the selected basis:

| | IRC 2021 | IBC 2021 |
|---|---|---|
| Guard required above | 30" | 30" |
| Guard height (level / stairs) | 36" / 34" | 42" / 42" |
| Handrail height | 34" – 38" | 34" – 38" |
| Handrail required at | 4+ risers | 2+ risers |
| Max opening | 4" (4-3/8" on stairs) | 4" (4-3/8" on stairs) |
| Stair triangle | 6" | 6" |
| Ramp max slope | 1:12 (1:8 where 1:12 isn't feasible) | 1:12 |
| Guard load | 200 lb concentrated | 200 lb + 50 plf |

Bending screens use elastic section modulus against 0.6·Fy. Posts are checked as free cantilevers with the governing load at the top — 200 lb, or under IBC 50 plf × post spacing when that is larger — plus 10" of arm for side mount. That's deliberately conservative: the concentrated load can land right over any post, end or intermediate, and no load sharing through the top rail is counted. Top rail and handrail are checked at mid-span under the same loads. Sections without a reliable modulus (angles, custom shapes without a verified S<sub>x</sub>) are reported as not evaluated.

**It isn't** an engineering design. Anchorage, the substrate, welds, base plates, glass, and connections aren't checked. Many jurisdictions amend these codes — Chicago, for one, writes its own. **Custom** on step 1 lets you enter local numbers. The AHJ and, where required, an engineer have the final word.

---

## Data & Storage

**Server mode** (running `railflow` / `railflow.exe`):

```
data/
  library.json            shared parts, sections, rates, company info
  library.json.bak        previous version
  projects/<id>.json      one file per bid (+ one .bak of the previous save)
  deleted/                deleted bids land here, timestamped — nothing is hard-deleted
```

Back up the `data` folder and you've backed up everything.

**API** (all JSON):

| Method | Path | Does |
|---|---|---|
| `GET` | `/api/health` | `{"ok":true,"version":"1.0.0"}` — the app uses this to detect server mode |
| `GET` | `/api/projects` | List of bids with name, client, total, $/LF, template, style, updated |
| `GET` | `/api/projects/{id}` | One bid |
| `PUT` | `/api/projects/{id}` | Save `{ "project": {...}, "summary": {...} }` |
| `DELETE` | `/api/projects/{id}` | Move a bid to `data/deleted/` |
| `GET` / `PUT` | `/api/library` | Read / replace the shared library |

There's no login. Run it on a trusted shop network, or use `-addr 127.0.0.1:8090` to keep it on one machine.

**Browser mode** stores everything in that browser's local storage. Clearing browser data clears your bids — export anything you care about.

---

## Architecture

Think of it as a fabrication line. Each station takes the part from the last one and hands it on:

```
answers ──▶ templates.js ──▶ geometry.js ──▶ estimate.js ──▶ price
             (paths +          (posts, rails,    (stock, parts,
              site context)     infill, gates,    finish, labor,
                                BOM, labor        markups)
                                drivers)    ──▶ codecheck.js ──▶ checks
                                            ──▶ viewer3d.js / plan2d.js ──▶ pictures
```

Every station is a pure function — same answers in, same numbers out — so the engine can be called from a script or from SteelFlow MRP later without the UI.

```
railflow/
├── index.html               app shell + import map (Three.js vendored, works offline)
├── css/app.css
├── js/
│   ├── data/
│   │   ├── sections.js      section library, weight & S from geometry, plates, style defaults
│   │   ├── sectionsCSV.js   section CSV export, validated import with preview
│   │   ├── shopImport.js    shop packs + steel-shapes DB → library (preview, never deletes)
│   │   ├── catalog.js       parts by role, maker fallback, CSV import / export
│   │   ├── looks.js         the look book: 22 designs (members, spacing, spec, casting picks)
│   │   └── rates.js         labor, production, finishes, markups, code bases
│   ├── version.js           the app version (shown in the header; see CHANGELOG.md)
│   ├── templates.js         layout questions → rail paths + site context
│   ├── geometry.js          paths → members, BOM, labor drivers, code-check inputs
│   ├── ornament.js          one bay of a look: members, takeoff, largest opening
│   ├── estimate.js          BOM + rates → priced estimate; style alternates
│   ├── codecheck.js         screening checks
│   ├── viewer3d.js          Three.js: instanced members, picking, snapshots
│   ├── plan2d.js            SVG plan with dimension strings and gate swings
│   ├── state.js             project model, defaults, undo / redo
│   ├── storage.js           server API or browser storage, same interface
│   ├── util.js              shim → FlowCore: feet-inch parse / format, money, helpers
│   ├── main.js              boot + the recompute loop
│   └── ui/                  wizard, estimate panel, libraries, proposal, icons (dialogs + form kit are FlowCore shims)
├── vendor/three/            Three.js r187 (MIT)
├── vendor/flowcore/         FlowCore web part — shared with StairFlow / TrackFlow; synced, don't edit here
├── fonts/                   Barlow (OFL)
├── docs/                    README art, PRIVATE_DATA.md (importing shop data)
├── templates/               shop-pack and steel-DB examples (placeholder values only)
├── private/                 git-ignored — your shop's real data files
├── test/                    node:test suite (npm test)
├── main.go / go.mod         optional shop server config (the server is FlowCore's flowserver)
├── serve.py                 static server config (no Go needed; the server is FlowCore's flowserve.py)
├── tools/flowcore/          FlowCore servers — synced, never served, don't edit here
└── run.sh / run.bat         start whichever is available
```

Shared plumbing — feet-inch helpers, dialogs, the form kit, the UI glyphs and both servers — comes from [FlowCore](https://github.com/meistro57/FlowCore), the base under all the Flow apps. Fix those in FlowCore and run its `sync.sh` into this repo; `test/flowcore.test.mjs` fails if the synced copy is edited here.

No build step for the app. Edit a `.js` file and refresh — with `serve.py` or `railflow -dev`; a plain `railflow` build serves its embedded copy until you rebuild.

## Your shop's data stays private

The repo ships templates and importers, never a shop's prices. Company details, logo, report look and pricing method are set in **File › Settings & branding**. A supplier steel-shapes database or a complete *shop pack* is imported from the same place and saved in your browser or the shop server's `data/` folder, both outside git. See [docs/PRIVATE_DATA.md](docs/PRIVATE_DATA.md) and [templates/](templates/).

## Versioning

RailFlow uses semantic versioning. The version lives in `js/version.js` and shows in the header next to **Issues** (click it for the [changelog](CHANGELOG.md)) and in Help › About. `package.json` and the Go server's `version` must match — `test/version.test.mjs` fails if they drift. To release: bump all three, add a `CHANGELOG.md` entry, and tag `vX.Y.Z`.

## Tests

```bash
npm test          # or: node --test test/*.test.mjs   — Node 18+, nothing to install
```

| File | Covers |
|---|---|
| `test/sections.test.mjs` | Computed section weights vs published AISC values, density scaling, section modulus |
| `test/units.test.mjs` | Feet-inch parsing (every documented form) and formatting round trips |
| `test/estimate.test.mjs` | Every template prices to a positive, finite estimate; stoop baseline; $/LF math |
| `test/regression.test.mjs` | Code check clean on every template default; IBC 50 plf post load; deleted-section fallback; dash feet-inch forms; parts CSV import |
| `test/library.test.mjs` | New catalog weights vs AISC / ASME; 1×1 variants; orientation (geometry + screen, not BOM); angles not evaluated; code-basis switching keeps overrides; section CSV round trip, validation, duplicates, locked built-ins, bids surviving a deleted size |
| `test/looks.test.mjs` | All 22 looks on every template: finite prices and geometry, takeoff matches the drawing, casting picks, cap rail height and screening, opening check, old bids unchanged, no shop or client names in shipped files |
| `test/fuzz.test.mjs` | 1,500 random questionnaires (fixed seed) across every template, style, look, mount, material and code basis — no NaN, no inverted posts, no throws |

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Blank page opening `index.html` directly | Serve it: `python serve.py` or the Go server — `file://` blocks modules |
| Blank page with `python -m http.server` on Windows | Windows served `.js` as plain text — use `serve.py`, which pins the types |
| `address already in use` | Only happens when you set `-addr` / a busy port explicitly — pick another, e.g. `railflow -addr :9000` |
| Other PCs can't connect | Allow `railflow.exe` through Windows Firewall on private networks; use the LAN address it prints |
| Saves say "browser storage blocked" | Private / locked-down browser window — use the server, or export bids as JSON |
| Edited JS but nothing changed | You're running the embedded copy — use `-dev`, or `go build` again |
| Print does nothing in a hosted preview | Hosted previews block printing and downloads — run it locally; *Copy as text* works everywhere |
| 3D view is black or slow | Update graphics drivers or turn on hardware acceleration in the browser |

## Honest Limits

- Purchased-part **prices are placeholders and part numbers are blank** until you load supplier sheets. Maker names describe each company's general product families — check every item against their current catalog.
- **Production rates are starting points**, not your shop's numbers.
- **Code checks screen; they don't engineer.**
- Straight runs only — no curved rails, spiral stairs, or winders yet.
- One user at a time per bid: two people saving the same bid at once means the last save wins.

## Roadmap

- Push the BOM into **SteelFlow MRP** as a job
- **DXF export** of plan and elevations as a head start on shop drawings
- Drag runs and posts directly in the plan view
- Curved rails, spiral stairs, winders, switchback ramps
- Per-customer price books and revision history on bids
- A login and bid locking for bigger shops

## License

MIT — see [`LICENSE`](LICENSE). Bundled: Three.js (MIT, [`vendor/three/LICENSE`](vendor/three/LICENSE)) and the Barlow typeface (SIL Open Font License, [`fonts/OFL-LICENSE.txt`](fonts/OFL-LICENSE.txt)).
