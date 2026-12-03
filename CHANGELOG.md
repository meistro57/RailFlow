# Changelog

All notable changes to RailFlow. Versions follow [semantic versioning](https://semver.org/):
**patch** = fixes, **minor** = new features that keep saved bids and libraries loading,
**major** = anything that changes a saved bid's price or breaks a saved file.
The version shows in the app header next to **Issues**.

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
