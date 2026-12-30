# Sign creator – Play It Again Sports San Diego (Rancho Peñasquitos)

A one-page web tool for printing in-store product signs. No account, no server, no tracking: everything runs in the browser and is saved on that computer only.

Live page (once GitHub Pages is on): https://piassandiego.github.io/pias-sd-signs/

## How staff use it
1. Open the page on the store PC or a phone.
2. Pick the sign format with the two big tabs at the top:
   - **Large sign (2 per sheet):** Sign 1 and Sign 2, 8 x 5 in landscape, one on each half of the page.
   - **3x5 tag (4 per sheet):** Sign 1 to Sign 4, upright 3 x 5 in tags, 2 across and 2 down (Sign 1 and 2 on top, Sign 3 and 4 below), centered with about 1.25 in side margins and 0.5 in top/bottom. Sign 3 and 4 only exist on this tab.
   - The two tabs keep their own separate signs. Switching tabs never mixes or loses what you typed.
3. Pick the sign (**Sign 1**, **Sign 2**, and on the 3x5 tab **Sign 3**, **Sign 4**), then **Item sign** or **Sale sign** for that sign.
   - **Item sign:** SKU, USED/NEW, brand, model, up to 3 features, price. Tap **+ Add was price** for a crossed-out WAS line.
   - **Sale sign:** headline (SALE, CLEARANCE…), product name, optional start/end dates, optional SKU. For that sign only, pick **Sale price** (the default: sale price and was price) or **Percent off**. With Percent off, type a number such as `25` and the sign shows **25% OFF** where the price normally goes. No dollar prices print in that mode, even if prices were typed earlier. Switching the sign back to Item sign hides the percent.
4. The preview shows the whole letter page exactly as it will print. Type the SKU and the barcode (Code 128) is drawn for you. Tap a sign in the preview to edit it. Long text shrinks to fit.
5. Set **Sheets** (how many pages to print), then **Print**. Only the tab you are on is printed.
   - Printer: Letter paper, 8.5 x 11, margins **None**, scale **100%** (not "fit to page") so tags come out exactly 3 x 5 in.
   - An empty sign leaves its spot blank and nothing is printed there.
   - **Thin cut line** draws a hairline around each sign for trimming. On the 3x5 tab tags touch each other, so cut on the lines.
6. **Clear** empties the sign you are editing. The link under the buttons empties every sign on the current tab.

Everything (both tabs' signs, the tab you were on, sheets count, cut line) is remembered in the browser (localStorage), so a refresh does not lose it.

If the page ever looks odd or empty, use **Reset saved signs** (link under the buttons) to erase what this computer saved and start fresh. The page also repairs unreadable saved data by itself and shows a yellow message if something fails.

Check every line before printing. Look up from the POS is not part of this page: type the SKU, brand, model and price by hand.

## After updating the site
The page links its files with `?v=7`. When you change `app.js`, `style.css` or `config.js`, bump that number in `index.html` (all three) so browsers do not keep an older copy.

## Change store settings
Edit `config.js` on GitHub (pencil icon, Commit changes):
- `storeNumber` – the small number under the barcode (currently `705`, confirm it is right for this store).
- `footerLine` – the line at the bottom of each sign.
- `logoUrl` / `logoWhiteUrl` – the real logo files (`logo.png` black, `logo-white.png` for the red SALE band). To change the logo, upload new files with the same names.

## Files
`index.html`, `style.css`, `app.js`, `config.js`, `logo.png`, `logo-white.png`, `fonts/` (Montserrat, SIL Open Font License). Plain HTML/CSS/JS, no build step.

## Put it on GitHub Pages
Repo `piassandiego/pias-sd-signs` → upload these files to the root of the `main` branch → Settings → Pages → Deploy from a branch → `main` / root.
