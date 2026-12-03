# Changelog

All notable changes to RailFlow. Versions follow [semantic versioning](https://semver.org/):
**patch** = fixes, **minor** = new features that keep saved bids and libraries loading,
**major** = anything that changes a saved bid's price or breaks a saved file.
The version shows in the app header next to **Issues**.

Every change adds a line under **[Unreleased]** (Added / Changed / Fixed). At release, that heading becomes the new version and date.

## [Unreleased]

### Changed
- **Libraries › Sections** shows sizes in shop notation: fractions and gauges (`1-1/2 × 1-1/2 × 3/16`, `16 ga`, `1.900 OD × .145`) instead of decimals, with short profile names. It is sorted by family and then size.

### Added
- Sections filters for **source** (built-in / imported steel DB / custom), **shown vs hidden**, and **material**. Search also matches grade and gauge (`16ga`, `A500`).
- A note counting imported steel-DB sizes and how many are in the size pickers, with a one-click "list the imported sizes".

### Fixed
- Imported steel-DB sizes showed as editable custom rows. They are now read-only verified rows, tagged `imported` and still deletable.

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
