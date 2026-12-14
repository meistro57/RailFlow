# Changelog

All notable changes to RailFlow. Versions follow [semantic versioning](https://semver.org/):
**patch** = fixes, **minor** = new features that keep saved bids and libraries loading,
**major** = anything that changes a saved bid's price or breaks a saved file.
The version shows in the app header next to **Issues**.

Every change adds a line under **[Unreleased]** (Added / Changed / Fixed). At release, that heading becomes the new version and date.

## [Unreleased]

### Changed
- RailFlow now runs on **FlowCore 0.1.0**, the shared base for the Flow apps (RailFlow, StairFlow, TrackFlow, RadiiFlow). The feet-inch helpers, dialogs, form kit, UI icons, `serve.py` and the Go shop server come from `vendor/flowcore/` and `tools/flowcore/`, so a fix there reaches every app. Nothing changes for estimators: same screens, same prices, same saved bids, same ports.

## [1.6.0] — 2026-12-03

### Added
- **Clear imported shop data** in Settings › Private shop data (#18): one button puts the company details, logo, report wording, rates, parts and sizes back to the factory library, for when a shop pack or a pile of imports has to come out in one go. The narrower options stay — remove just the imported sizes, or reset sections, parts and rates and keep your branding.

## [1.5.0] — 2026-12-03

### Changed
- **Libraries › Sections** shows sizes in shop notation: fractions and gauges (`1-1/2 × 1-1/2 × 3/16`, `16 ga`, `1.900 OD × .145`) instead of decimals, with short profile names. It is sorted by family and then size.

### Added
- Sections filters for **source** (built-in / imported steel DB / custom), **shown vs hidden**, and **material**. Search also matches grade and gauge (`16ga`, `A500`).
- A note counting imported steel-DB sizes and how many are in the size pickers, with a one-click "list the imported sizes".
- A contributor guide (`AGENTS.md`) for whoever picks the code up next: the project → layout → model → estimate pipeline, the inches and coordinate rules, and the checklist for adding a layout, infill style, purchased part or wizard question.
- **Reset to base** in Settings › Private shop data (#17). Remove the sizes a steel database brought in, keeping the ones you added by hand, your parts and your rates — or put sections, parts and rates back to the factory rows. Company details, logo and report wording stay either way.
- **Double-click a dimension** in the 3D model or the plan to type the size it should be (#15). The run keeps its direction, the legs after it move along with it, and the price follows. On a template layout the bid switches to the runs layout so the number stays exactly as typed; you can go back to the template answers in Size.

### Fixed
- Imported steel-DB sizes showed as editable custom rows. They are now read-only verified rows, tagged `imported` and still deletable.

## [1.4.0] — 2026-12-03

### Added
- **Look book** on the Style step: 22 ready-made ornamental designs (front fence, round and lancet arch, belly baluster, ring band, quatrefoil band, double band, racetrack loop, lozenge, cast fleur insert, knuckle, forged spindle, twisted, plain, modern horizontal, scroll frieze, belly arch, cast scroll panel, scroll baluster, basket twist, panel baluster, quatrefoil frieze). Each card has a bay elevation and this layout's price.
  - A look sets the frame (HSS 2×2×3/16 posts at 5'-9", cap rail over a picket channel, channel bottom rail 3" clear), the pickets and their spacing, and adds its ornament bay by bay in 3D, raked on stairs.
  - Takeoff: rolled and bent pieces as 1/4 × 1/2 flat or 1/2" round bar by the foot plus shop hours per piece (Libraries › Labor & rates › Look-book ornament); castings as parts, with the right kind picked per look (cast / ring / forged knuckle, fleur insert vs scroll panel, spindle / S-scroll / panel baluster).
  - New parts roles with placeholder prices: knuckle, spear point, quatrefoil, cast insert / scroll panel, feature baluster.
- **Cap rail** on the top rail (Members step). Guard height is measured to the top of the cap. The top-rail screen checks the cap and rail together, welded.
- Sections: flat bar 1/4 × 1/2 and 1/2 × 1, formed cap rail 2-1/4" (estimated weight — enter the supplier's), and `cap` / `orn` uses.

### Changed
- **Opening check for looks** measures the real infill — bars, curves, rails and castings (by outline) — and only calls an opening too wide when it stays that wide for a full sphere of height. A note reminds you to confirm openings inside castings with the maker.
- The Review step's alternates price the current style as built (it used to reset members to the style defaults).

### Fixed
- Horizontal bars with a bottom rail reported the wrong opening under the rail (bar spacing plus rail height instead of the gap under the rail).

## [1.3.0] — 2026-12-03

### Added
- **Settings & branding** (File › Settings & branding):
  - company name, address, phone, email, website and license number;
  - **logo upload**, downscaled and saved locally;
  - report accent color, proposal title, signature line and footer/terms;
  - customer price shown as a **lump sum** or as **subtotal / sales tax / total**.
- **Private shop data import** with a preview:
  - **shop packs** (`templates/shop-pack.example.json`);
  - **steel shapes databases** (`fam / mat / desig / grade / size1 / size2 / thick / plf / std` rows). Railing-size rows become sections with the supplier's verified lb/ft, grade, material and stock length;
  - library backups.

  Shop packs can also be exported. Nothing is ever deleted on import. See `docs/PRIVATE_DATA.md`.
- **Pricing method**: optional carbon-steel $/lb by shape family (tube & pipe, HR angle & bar, DOM) and a galvanizing billing-weight factor (e.g. 1.06×). A Settings tab gathers the shop's rates, tax, markups and galvanizing in one place.
- Sections can carry a **material** (size pickers only offer sizes stocked in the job's material) and a **hidden** flag. Libraries › Sections adds show/hide checkboxes and "show / hide all matching".
- Size pickers are sorted by profile family, then by size.
- `private/` folder and `.gitignore` rules that keep shop data, price books, shape databases, shop packs and handoff bundles out of git.

## [1.2.0] — 2026-12-03

### Added
- **Versioning.** One app version (`js/version.js`), shown in the header and the About dialog, kept in step with `package.json` and the Go server by a test.
- **Section catalog (#7, #8).** 1×1 mechanical tube in 16 / 14 / 11 ga (11 ga for posts and gate frames); 1-1/4, 1-1/2 and 2×2 gauge tube; HSS 2-1/2, 3, 4 square (1/8–1/4) and 3×2 / 4×2 / 4×3 on edge; more flat HSS rails; NPS pipe Std and XS 1"–2-1/2" (nominal size and actual OD); round tube by actual OD; 1" square / round bar; more flat bar; angles.
- **Member orientation (#8).** Rotate any rectangular tube, flat bar, angle or channel 90° per role; 3D, plan and the bending screen follow it.
- **Sections library (#9).** Filter by profile and use, size search, inline editing of custom sizes, verified lb/ft and Sx, CSV export and validated CSV import with a preview. Imports never delete and can't change a built-in size's geometry.

### Changed
- **Bending screen (#4).** States the conservative free-cantilever post model; sections without a reliable modulus (angles, custom shapes without a verified Sx) report *not evaluated* instead of a pass.

### Fixed
- **Code basis switch (#2).** Guard heights follow the new basis' defaults unless overridden; switching back to IRC no longer leaves stair guards at 36".

## [1.1.0]

- Shop server (`main.go`) with shared library and bid storage, test suite and 1,500-run fuzz harness, GitHub Issues link in the header.
