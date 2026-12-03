# Private shop data

RailFlow is public. A shop's numbers are not. The repo ships **structure and templates**. Each shop's real data is **imported** on its own machines and saved outside git.

## Where it lives

| Running RailFlow as | Saved in | In git? |
|---|---|---|
| Static page or GitHub Pages | this browser's local storage | no |
| Go shop server (`railflow`) | `data/library.json` next to the server | no (`/data/` is ignored) |

Keep source files in `private/` inside your clone, or anywhere outside it. Everything in `private/` except its README is git-ignored. So are `*.private.json`, `*shop-pack*.json`, price books, shapes databases, `.blend` files and handoff bundles. See `.gitignore`.

## What you can import

Use **File › Settings & branding › Private shop data › Import a file…**. RailFlow detects the format and shows a preview before anything changes. An import never deletes anything.

1. **Shop pack** (`"railflow": "shop-pack"`). This covers company details, logo, report look, rate overrides, sections and parts. Start from [`templates/shop-pack.example.json`](../templates/shop-pack.example.json).
   - Every block is optional. Values you leave out keep their current settings.
   - Keys starting with `_` are treated as comments.
2. **Steel shapes database.** This is an array of rows: `{ id, fam, mat, desig, grade, size1, size2, thick, plf, std, src, nps?, sched?, cat? }`.
   - Supported families are `sqtube`, `recttube`, `pipe`, `rdtube`, `flat`, `sqbar`, `round` and `angle`. Beams and channels are skipped.
   - You choose the materials, shapes and largest size to import.
   - The supplier's `plf` becomes a **verified** weight. The stock length comes from `std`: 24 ft for tube, 21 ft for pipe and DOM, 20 ft for bar.
   - Large imports can be added *hidden*. To pick the sizes you stock, use Libraries › Sections, filter or search, then click **Show all matching**.
   - Example rows: [`templates/steel-db.example.json`](../templates/steel-db.example.json).
3. **RailFlow library backup.** This is the same as Libraries › Backup.

**Export** in that tab saves your shop as one pack, `<shop>-shop-pack.private.json`. It covers company details, logo, report settings, changed rates, custom and imported sections, and priced parts. Use it to move to another machine. The file name keeps it out of git.

## Pricing method knobs (Settings › Pricing method)

- **$/lb by material**, plus optional **carbon-steel $/lb by shape family**:
  - tubing & pipe
  - HR angle, flat & bar
  - DOM

  This matches how supplier counter sheets price steel. Leave a family blank to use the steel rate.
- **Sales tax on material only.** Labor is not taxed.
- **Bid markups.** For example, material at cost × 1.30 is a 30% material markup. Set labor overhead to 0% when the shop rate is already a sell rate.
- **Galvanizing**: `max(minimum, weight × billing factor × rate)`. Duplex has its own line in Libraries › Finishes.
- **Customer price format**: one lump sum, or subtotal, sales tax and total. Proposals never show line prices or labor unless "Show breakdown" is ticked when printing.

## Branding (Settings › Company & branding)

- Company name, address, phone, email, website and license number.
- Logo: PNG, JPG, WebP or SVG. Raster logos are downscaled and saved with your settings.
- Report accent color, proposal title, signature line and footer/terms text.
