# Sign creator – Play It Again Sports San Diego (Rancho Peñasquitos)

A one-page web tool for printing in-store product signs. No account, no server, no tracking: everything runs in the browser and is saved on that computer only.

Live page (once GitHub Pages is on): https://piassandiego.github.io/pias-sd-signs/

## How staff use it
1. Open the page on the store PC or a phone.
1b. Choose the **Sheet layout** (right side):
   - **2 per sheet (large):** Sign 1 and Sign 2, one on each half of the page.
   - **4 per sheet (3x5 vertical):** Sign 1–4, four upright 3 x 5 in signs, 2 across and 2 down (Sign 1 and 2 on top, 3 and 4 below), centered with about 1.25 in side margins and 0.5 in top/bottom.
2. Pick **Sign 1**, **Sign 2** (and **Sign 3**, **Sign 4** in 4-up) at the top. Each is its own sign and goes in its own spot on the sheet. Switching layout keeps what you typed.
3. Pick **Item sign** or **Sale sign** for that sign.
   - **Item sign:** SKU, USED/NEW, brand, model, up to 3 features, price. Tap **+ Add was price** for a crossed-out WAS line.
   - **Sale sign:** headline (SALE, CLEARANCE…), product name, sale price, was price, optional start/end dates, optional SKU.
4. The preview shows the whole letter page exactly as it will print. Type the SKU and the barcode (Code 128) is drawn for you. Tap a sign in the preview to edit it.
5. Set **Sheets** (how many pages to print) and **Sign size**, then **Print**.
   - Printer: Letter paper, 8.5 x 11, margins **None**, scale **100%** (not "fit to page").
   - 2-up: Sign 1 prints on the top half, Sign 2 on the bottom half. 4-up: each tag is exactly 3 x 5 in. If a sign is empty its spot is left blank and nothing is printed there.
   - **Thin cut line** draws a hairline around each sign for trimming (in 4-up it runs along every tag edge, so cut on the lines).
   - Sign size (2-up only): *Half sheet* (8 x 5 in, big) or *3 x 5 tag* (5 x 3 in actual size, centered in each half).
6. **Clear** empties the sign you are editing. **Clear both signs** empties the sheet.

All signs, the layout, the sheets count, the size and the cut-line choice are remembered in the browser (localStorage), so a refresh does not lose them.

Check every line before printing. Look up from the POS is not part of this page: type the SKU, brand, model and price by hand.

## Change store settings
Edit `config.js` on GitHub (pencil icon, Commit changes):
- `storeNumber` – the small number under the barcode (currently `705`, confirm it is right for this store).
- `footerLine` – the line at the bottom of each sign.
- `logoUrl` / `logoWhiteUrl` – the real logo files (`logo.png` black, `logo-white.png` for the red SALE band). To change the logo, upload new files with the same names.

## Files
`index.html`, `style.css`, `app.js`, `config.js`, `logo.png`, `logo-white.png`, `fonts/` (Montserrat, SIL Open Font License). Plain HTML/CSS/JS, no build step.

## Put it on GitHub Pages
Repo `piassandiego/pias-sd-signs` → upload these files to the root of the `main` branch → Settings → Pages → Deploy from a branch → `main` / root.
