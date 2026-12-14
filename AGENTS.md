# AGENTS.md

RailFlow: a residential railing designer/estimator. A dependency-free ES-module web app at
the repo root plus an optional single-binary Go server that adds shared bids and a shared
library over the LAN. There is **no build step, no bundler, no framework, no dependencies**.

## Commands

```bash
npm test                     # node --test test/*.test.mjs — Node 18+, 19 tests, ~200ms
npm run serve                # python3 serve.py  (127.0.0.1:8090, this machine only)
./run.sh                     # builds+runs the Go server if Go exists, else serve.py
RAILFLOW_STATIC=1 ./run.sh   # force the Python static server
go build -o railflow .       # then: ./railflow [-addr :9000] [-data D:\RailFlowData] [-dev]
```

- `railflow -dev` serves `index.html`, `css/`, `js/`, `vendor/`, `fonts/` from disk. A plain
  `railflow` build serves the **embedded** copy — edited JS will not appear until you rebuild.
- There is no linter, formatter, CI workflow, or Go test anywhere in the repo. Don't add them
  unsolicited; `go build` and `npm test` are the only gates.
- Port 8090 auto-advances to the next free port only when `-addr`/`--port` was left at the
  default. `serve.py` binds `127.0.0.1` unless `--host 0.0.0.0`.

## Pipeline (the whole app in one line)

```
project ─▶ resolveLayout ─▶ buildModel ─▶ estimate ─▶ total / perLF
  state.js   templates.js    geometry.js   estimate.js
                                 └──────▶ codecheck.js ─▶ checks
                                 └──────▶ viewer3d.js / plan2d.js ─▶ pictures
```

| Function | Signature | Returns |
|---|---|---|
| `resolveLayout` | `(project)` | `{ paths, context, info, extents }` |
| `buildModel` | `(project, lib, layout)` | `{ members, panels, tori, posts, gates, legs, dims, warnings, bom, counts, lf, context }` |
| `estimate` | `(project, lib, model)` | `{ stock, plates, parts, weight, area, finish, labor, other, sums, total, totalLF, guardLF, perLF, hours, placeholders }` |
| `codeCheck` | `(project, lib, model)` | `[{ level, title, detail, group }]`, `checkSummary()` → `{ fail, warn }` |
| `compareStyles` | `(project, lib, layoutFn)` | per-style price rows (re-runs the whole chain) |

`js/main.js:25 recompute()` is the canonical call order; it runs inside a
`requestAnimationFrame`-coalesced `schedule()` and triggers autosave (900 ms debounce).
`app` is exposed as `window.railflow` for console poking.

**These five modules must stay DOM-free** — `test/*.test.mjs` imports them directly in Node.
That means no `document`, `window`, `localStorage`, or three.js in `state.js`, `templates.js`,
`geometry.js`, `estimate.js`, `codecheck.js`, `util.js`, or `js/data/*`.

## Units and coordinates (easy to get subtly wrong)

- **Inches everywhere.** Every stored length, width and height is inches (fractions allowed).
  Feet-inch parsing/formatting happens only at the UI boundary via `parseLen`/`ftIn`/`inch`.
- Plan coordinates are `[x, y, z]` with **z = elevation**. Y runs out from the house, X along it.
- `viewer3d.js` converts plan `[x,y,z]` → world `(x, z, y)` (`js/viewer3d.js:11`). Don't
  "fix" the ordering inside geometry code; it is intentional.
- Section convention (`js/data/sections.js`): **`a` = the face you see in elevation**
  (in-plane width for verticals, height for rails), **`b` = out-of-plane depth**, which is
  what bending checks use because guard loads push out of plane.
- Weights and section moduli are **computed from geometry** (nominal-wall method), pinned to
  published AISC/ASME values within 6% in `test/sections.test.mjs`.

## State, undo, and the UI contract

- One store: `createStore(project, lib)`. `store.set('system.post', key)` takes dotted paths,
  `store.mutate(fn)` is always exactly one undo step, `store.replace(p)` clears history.
- `set()` **coalesces** edits within 600 ms into one undo step (typing, sliders); depth 120.
- Every change does `emit` → `schedule()` → recompute → render. Never mutate the project
  object directly from UI code; go through `set`/`mutate` or the views won't update.
- Form fields are declarative HTML strings carrying `data-bind="dotted.path"` +
  `data-kind`. One delegated binder (`bindForm` in `js/ui/forms.js`) handles all of it, so
  re-rendering `innerHTML` never loses handlers — but `useProject(p)` (module-global) must be
  called before emitting any field HTML, or every field renders empty.
- `js/storage.js` gives the server and browser modes the same async API. Server mode is
  detected with a relative `fetch('api/health')` — relative on purpose, the app assumes it is
  served at the site root.
- Anything interpolated into HTML must go through `esc()` (`js/util.js`).

## Wiring checklists (things that break silently if half-done)

**New layout template** — one entry in `TEMPLATES` (`js/templates.js`): `gen(params, system)`,
`defaults`, `questions`. `newProject` reads `defaults`; the fuzz and regression tests iterate
`TEMPLATES` on their own (excluding `custom`), so a new template is covered automatically and
must pass the code check on its defaults.

**New infill style** — three places plus rates: `STYLES` (`js/state.js`), `STYLE_DEFAULTS`
(`js/data/sections.js`, also drives `compareStyles`), `rates.production.fabPerLF`
(`js/data/rates.js`). A style missing from `STYLE_DEFAULTS` is skipped by `compareStyles` and
gets no member defaults.

**New purchased-part role** — `ROLES` in `js/data/catalog.js` (its `label` and `unit` flow
straight into the estimate table and CSV), and if the choice depends on substrate or gate
features, a branch in `resolvePart` (`js/estimate.js:11`; it already special-cases `anchor`,
self-closing `gateHinge`, pool `gateLatch`).

**New wizard question** — `STEPS` + an `r_<stepId>()` renderer in `js/ui/wizard.js`, built
from the `f*` helpers in `js/ui/forms.js` (clamping lives in their `min`/`max`/`data-min`).
Cross-field consequences belong in `Wizard.onCommit`, and multi-field edits (add gate, add
run, apply style) in `Wizard.onAction` via `store.mutate`.

## Gotchas

- **FlowCore is synced in, not edited here.** `vendor/flowcore/` (util, dialogs, form kit,
  UI glyphs) and `tools/flowcore/` (both servers) are copies from FlowCore's `sync.sh`.
  `js/util.js`, `js/ui/dialogs.js` and `js/ui/forms.js` are one-line shims onto them, and
  `icon()` in `js/ui/icons.js` is re-exported from FlowCore's glyphs. Fix shared code in
  FlowCore and re-sync; `test/flowcore.test.mjs` checks the copy against its manifest.
- **Only the app's own files are served.** Three separate allowlists must agree: `roots` in
  `serve.py`, `Roots` in `main.go`, and the `//go:embed` directive. A new top-level asset
  directory needs all three edits, otherwise it 404s from the static server and is absent
  from the built binary. `tools/` is deliberately in none of them.
- `index.html` carries an **import map** pinning `three` and `three/addons/` to
  `vendor/three/`. Import Three only through those bare specifiers.
- Opening `index.html` from `file://` cannot work (module + import-map restrictions). Always
  serve it.
- Source headers still say `// filename: web/js/...` — stale. The app lives at the repo root.
- A project may reference a section key that was deleted or renamed in the library. That must
  degrade, not throw: `buildModel`'s `need()` falls back to the style default, records a
  `model.warnings` entry, and `codecheck` adds a `group: 'Library'` **fail**. Pinned by
  `test/regression.test.mjs`.
- `test/estimate.test.mjs` pins the default stoop total to a 4k–8k band, and
  `test/fuzz.test.mjs` runs 1500 random questionnaires on a fixed LCG seed (7) so failures
  reproduce. Changing defaults or rates is expected to move these numbers.
- `data/` is live user data (bids, `library.json`, `deleted/` tombstones), gitignored. Never
  commit it, and don't hand-edit JSON while a server is running — writes are atomic with a
  single `.bak`.
- Deletes are never hard: projects move to `data/deleted/<id>-<unix>.json`.
- The version lives in `js/version.js`, `package.json` and `const version` in `main.go`
  (the one `/api/health` reports); `test/version.test.mjs` keeps them equal.
- The server has no authentication, by design — it is for a trusted shop LAN. `-addr
  127.0.0.1:8090` confines it to one machine.

## Style

2-space indent, single quotes, semicolons, ESM only, no dependencies, no build step. HTML is
built as template-literal strings; CSS lives in `css/app.css` with CSS custom properties per
theme (`data-theme` on `<html>`). Comments carry a `// filename: ...` header plus a one-line
"why"; plumbing detail goes in comments, not in the UI. User-facing copy is plain shop
language (stoop, picket, cut list) — keep it that way.

## Testing approach

`node:test` + `assert/strict`, no mocks, no fixtures on disk. Every test builds a real project
with `newProject(defaultLibrary(), '<template>')` and drives the real pipeline. Extend
`test/regression.test.mjs` for bugs found in review; keep the fuzz seed fixed.

## Domain limits to respect (do not quietly "fix")

`codecheck.js` is **screening, not engineering** — anchorage, substrate, welds, glass and
connections are deliberately unchecked. Purchased-part prices ship as placeholders with blank
part numbers. Layouts are straight-line only (no curves, spiral stairs, winders).
