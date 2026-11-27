# CheckStock: notes for coding agents

Static site (vanilla JS, no build step, no npm install) that compares Shopee stock and prices
against the shop's main stock. Published by GitHub Pages from `master` (repo root):
https://dash49.github.io/checkstock-web/

## Layout

- `index.html`: page skeleton and script load order (plain `<script>` tags, not modules; order matters)
- `js/config.js`: all rules and constants (`qtyDivisor`, `priceTolerance`, `version`, tags, groups)
- `js/adapters/`: file converters (Shopee .xlsx, Stock Online.xlsx, PDF stock report R01.102)
- `js/core/reconcile.js`: comparison engine, no DOM
- `js/core/store.js`: state, filters, sorting
- `js/ui/`: one file per UI part (`feedback.js` = the "แจ้งปัญหา / ขอแก้ไข" form)
- `tools/selftest.js`: rule tests, `node tools/selftest.js`, must print `ALL PASS`
- `docs/data-contract.md`: field spec for each data source
- `docs/feedback-log.md`: record of every report the auto-fix task has handled

## Business rules (do not change unless a request explicitly asks)

- Quantity: "ควรจะเป็น" = floor(main stock / 3). Match when it equals the Shopee stock.
- Price: main price = column "ระดับ 3" (ราคาขาย สินเชื่อ Credit 30 วัน) in Stock Online.xlsx.
  Difference below 1 baht = match, 1.00 or more = mismatch. Compare in satang.
- Product names are shown side by side only. Never compared or flagged.
- Duplicate SKU in Stock Online.xlsx: keep the row with the newest "วันที่อัปเดตราคาทุน",
  then newest "วันที่ตรวจสอบ", then the last row in the file.
- Groups: `audit` (Shopee rows with SKU, the only group counted in KPIs and the status bar),
  `noSku` (Shopee rows without SKU = ยกเลิกขาย / ยังไม่วางขาย), `notListed` (main stock rows not on Shopee).
- Stock Online.xlsx blocks differ in width (EL-ไฟฟ้า has 2 extra columns). Always find columns by
  header text in row 7, never by fixed offset.

## Working rules

- UI text is Thai. Keep the existing look (`assets/css/tokens.css`), no new frameworks, no build tools.
- No new third-party scripts, CDNs, trackers or network calls. The only external scripts allowed are the
  SheetJS and pdf.js CDN lines already in `index.html`.
- The repo is public. Never commit real shop data (see `.gitignore`), tokens or secrets.
- Bump `CS.config.version` (format `YYYY-MM-DD.N`) in every change that ships, and set the same value in
  every `?v=` on the local `.js`/`.css` links in `index.html` (GitHub Pages lets browsers cache files for
  10 minutes; the query string forces fresh files). The self-test fails if they differ.
- Update `README.md` / `docs/data-contract.md` when behaviour they describe changes.
- Before every push: `node tools/selftest.js` prints `ALL PASS`. Add a test for any rule you add or change.
- Commit messages: Thai or English, say what changed and why. Use `Fixes #N` to close a reported issue.
