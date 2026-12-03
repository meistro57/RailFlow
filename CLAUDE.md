# RailFlow: working rules

- **Changelog:** every change that ships adds an entry to `CHANGELOG.md` under `## [Unreleased]`, in the Added / Changed / Fixed groups. Write it in plain shop language and reference issue numbers.
- **Releasing:**
  - Rename `[Unreleased]` to `[X.Y.Z] — YYYY-MM-DD` and start a fresh `[Unreleased]`.
  - Bump `js/version.js`, `package.json` and `main.go`. `test/version.test.mjs` enforces that they match.
  - Update the README version badge.
- **Tests:** run `npm test` (Node 18+, no installs). Add tests for any estimating, geometry or import logic.
- **No shop data in git:** real prices, supplier databases, shop packs, logos and handoff bundles stay in `private/` or outside the repo (see `.gitignore` and `docs/PRIVATE_DATA.md`). Templates use made-up values only.
- **Units:** dimensions shown to users are imperial feet-inches with fractions, not decimals.
