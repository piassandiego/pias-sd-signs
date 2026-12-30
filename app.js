(function () {
'use strict';
var KEY = 'pias-sign-sheet-v2';          // current saved-signs key
var OLD_KEYS = ['pias-sign-sheet-v1'];     // earlier versions (read once for migration, never trusted)
var $ = function (s) { return document.querySelector(s); };
function on(sel, ev, fn) { var el = $(sel); if (el) el.addEventListener(ev, fn); }

/* ---------- on-page error message (so a failure is never silent) ---------- */
function showErr(msg) {
  try {
    var box = document.getElementById('initError');
    if (!box) {
      box = document.createElement('div'); box.id = 'initError';
      box.style.cssText = 'background:#fff3cd;border:1px solid #e0b100;color:#5c4400;padding:8px 12px;margin:8px 0;border-radius:8px;font:13px/1.35 system-ui,Arial,sans-serif';
      var app = document.getElementById('app') || document.body; app.insertBefore(box, app.firstChild);
    }
    box.innerHTML = '';
    var t = document.createElement('span'); t.textContent = 'Something went wrong (' + msg + '). '; box.appendChild(t);
    var a = document.createElement('a'); a.href = '#'; a.textContent = 'Reset saved signs and reload';
    a.onclick = function (e) { e.preventDefault(); resetSaved(); location.reload(); };
    box.appendChild(a);
  } catch (e) {}
}
function resetSaved() { try { [KEY].concat(OLD_KEYS).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {} }
window.addEventListener('error', function (e) { showErr(e && e.message ? e.message : 'script error'); });

/* ---------- page skeleton (built here so an older or cached index.html can never leave the page blank) ---------- */
function buildShell() {
  var app = document.getElementById('app');
  if (!app) { app = document.createElement('div'); app.id = 'app'; app.className = 'app'; document.body.insertBefore(app, document.body.firstChild); }
  app.className = 'app';
  app.innerHTML = "  <h1>Sign creator</h1>\n  <div class=\"grid\">\n    <section class=\"left\">\n      <div class=\"seg fmt\" id=\"fmtTabs\" role=\"tablist\" aria-label=\"Sign format\"></div>\n      <div class=\"seg\" id=\"slotTabs\" role=\"tablist\" aria-label=\"Which sign\"></div>\n      <div class=\"seg seg2\" id=\"modeTabs\" role=\"tablist\" aria-label=\"Sign type\"></div>\n      <div class=\"previewCard\" id=\"previewCard\"><div class=\"sheetHost\" id=\"sheetHost\"></div></div>\n      <div class=\"status\" id=\"status\" role=\"status\"></div>\n    </section>\n    <aside class=\"card form\">\n      <div id=\"slotForm\"></div>\n      <hr>\n      <label class=\"fl\">SHEETS\n        <input type=\"number\" id=\"sheets\" min=\"1\" max=\"50\" value=\"1\" inputmode=\"numeric\">\n      </label>\n      <label class=\"chk\"><input type=\"checkbox\" id=\"trim\" checked> <b>Thin cut line</b> <span class=\"dim\">(trim around each sign)</span></label>\n      <div class=\"btns\">\n        <button type=\"button\" class=\"primary\" id=\"printBtn\">Print</button>\n        <button type=\"button\" class=\"ghost\" id=\"clearBtn\">Clear</button>\n      </div>\n      <p class=\"hint\" id=\"hint\">Prints one 8.5 x 11 page per sheet: Sign 1 on the top half, Sign 2 on the bottom half. An empty sign is left blank.</p>\n      <a href=\"#\" class=\"link\" id=\"clearAll\">Clear all signs</a>\n      <br><a href=\"#\" class=\"link\" id=\"resetSaved\" style=\"font-weight:500\">Reset saved signs</a>\n    </aside>\n  </div>\n";
  if (!document.getElementById('printArea')) { var pa = document.createElement('div'); pa.id = 'printArea'; pa.setAttribute('aria-hidden', 'true'); document.body.appendChild(pa); }
  if (!document.getElementById('pageStyle')) { var ps = document.createElement('style'); ps.id = 'pageStyle'; ps.textContent = '@page{size:8.5in 11in;margin:0}'; document.head.appendChild(ps); }
}
buildShell();

/* ---------------- state ---------------- */
var CFG = Object.assign({ storeNumber: '705', footerLine: 'SAVE MORE BY TRADING IN YOUR USED GEAR', logoUrl: 'logo.png', logoWhiteUrl: 'logo-white.png' }, window.SIGN_CONFIG || {});
function blankSlot() {
  return { mode: 'item', type: 'USED', sku: '', brand: '', model: '', f1: '', f2: '', f3: '', price: '', was: '', wasOn: false,
           headline: 'SALE', name: '', from: '', to: '', deal: 'price', pct: '' };
}
var HEADLINES = ['SALE', 'CLEARANCE', 'HOT DEAL', 'NEW LOW PRICE', 'SPECIAL'];
function str(v, max) { return (typeof v === 'string' || typeof v === 'number') ? String(v).slice(0, max || 300) : ''; }
function cleanSlot(raw) {          // field-by-field validation, anything odd falls back to the default
  var d = blankSlot(), r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  ['sku', 'brand', 'model', 'f1', 'f2', 'f3', 'price', 'was', 'name', 'pct'].forEach(function (k) { d[k] = str(r[k]); });
  d.mode = r.mode === 'sale' ? 'sale' : 'item';
  d.type = r.type === 'NEW' ? 'NEW' : 'USED';
  d.headline = HEADLINES.indexOf(r.headline) >= 0 ? r.headline : 'SALE';
  d.wasOn = r.wasOn === true;
  d.deal = r.deal === 'percent' ? 'percent' : 'price';   // missing/old saved data stays on sale price
  ['from', 'to'].forEach(function (k) { d[k] = /^\d{4}-\d\d-\d\d$/.test(r[k]) ? r[k] : ''; });
  return d;
}
var FORMATS = { two: 2, four: 4 };   // two = Large sign (2 per sheet), four = 3x5 tag (4 per sheet)
function blankSet(n) { var s = []; for (var i = 0; i < n; i++) s.push(blankSlot()); return { slots: s, active: 0 }; }
function cleanSet(set, n, fallbackSlots) {
  var src = (set && Array.isArray(set.slots)) ? set.slots : (Array.isArray(fallbackSlots) ? fallbackSlots : []);
  var out = [];
  for (var i = 0; i < n; i++) out.push(cleanSlot(src[i]));
  var act = parseInt(set && set.active, 10);
  return { slots: out, active: (act >= 0 && act < n) ? act : 0 };
}
function cleanSheets(v) { var n = parseInt(v, 10); return (n >= 1 && n <= 50) ? n : 1; }
var state = { layout: 'two', sheets: 1, trim: true, sets: { two: blankSet(2), four: blankSet(4) } };
// state.slots / state.active always mean "the signs on the tab you are looking at"
Object.defineProperty(state, 'slots', { get: function () { return this.sets[this.layout].slots; }, set: function (v) { this.sets[this.layout].slots = v; }, enumerable: false });
Object.defineProperty(state, 'active', { get: function () { return this.sets[this.layout].active; }, set: function (v) { this.sets[this.layout].active = v; }, enumerable: false });
function nSlots() { return FORMATS[state.layout] || 2; }
function loadState(readSaved) {
  state.layout = 'two'; state.sheets = 1; state.trim = true; state.sets = { two: blankSet(2), four: blankSet(4) }; state.restored = false;
  if (!readSaved) return;
  var raw = null, saved = null, k;
  try { raw = localStorage.getItem(KEY); } catch (e) { return; }
  if (raw === null) { for (k = 0; k < OLD_KEYS.length && raw === null; k++) { try { raw = localStorage.getItem(OLD_KEYS[k]); } catch (e) {} } }
  if (raw === null) return;
  try { saved = JSON.parse(raw); } catch (e) { return; }
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return;
  try {
    var sets = (saved.sets && typeof saved.sets === 'object') ? saved.sets : null;
    var next;
    if (sets) {
      next = { two: cleanSet(sets.two, 2), four: cleanSet(sets.four, 4) };
    } else if (Array.isArray(saved.slots)) {      // older versions: one shared list of signs
      next = { two: cleanSet({ slots: saved.slots, active: 0 }, 2), four: cleanSet({ slots: saved.slots, active: 0 }, 4) };
    } else return;
    state.sets = next;
    state.layout = saved.layout === 'four' ? 'four' : 'two';
    state.sheets = cleanSheets(saved.sheets);
    state.trim = saved.trim !== false && saved.trim !== 'false';
    state.restored = true;
  } catch (e) { loadState(false); }
}
loadState(true);
function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

/* ---------------- helpers ---------------- */
function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
function up(s) { return String(s || '').trim().toUpperCase(); }
function num(s) { s = String(s || '').replace(/[$,\s]/g, ''); return /^\d+(\.\d{1,2})?$/.test(s) ? parseFloat(s) : null; }
function fmtPrice(s) {
  var raw = String(s || '').replace(/[$,\s]/g, '');
  var n = num(raw);
  if (n === null) return up(String(s || '').replace(/^\$\s*/, ''));
  return raw.indexOf('.') >= 0 ? n.toFixed(2) : String(n);
}
function wasShown(sl) { var p = num(sl.price), w = num(sl.was); return p !== null && w !== null && w > p; }
function isPercentSale(sl) { return sl.mode === 'sale' && sl.deal === 'percent'; }
function fmtPct(s) {
  var raw = String(s || '').replace(/[%\s]/g, '');
  if (!raw) return '';
  var n = num(raw);
  if (n === null) return '';
  return raw.indexOf('.') >= 0 ? String(n) : String(n);
}
function pctOffHtml(sl) { var p = fmtPct(sl.pct); return p ? esc(p) + '% OFF' : ''; }
function salePriceHtml(sl) { return isPercentSale(sl) ? pctOffHtml(sl) : priceHtml(sl); }
var MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function fmtDate(d) { var m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d || ''); return m ? MON[+m[2] - 1] + ' ' + (+m[3]) : ''; }
function dateLine(sl) {
  var a = fmtDate(sl.from), b = fmtDate(sl.to);
  if (a && b) return a + ' – ' + b;
  if (b) return 'ENDS ' + b;
  if (a) return 'STARTS ' + a;
  return '';
}
function isEmpty(sl) {
  if (sl.mode === 'sale') {
    if (isPercentSale(sl)) return !(sl.name.trim() || sl.pct.trim() || sl.sku.trim());
    return !(sl.name.trim() || sl.price.trim() || sl.sku.trim());
  }
  return !(sl.brand.trim() || sl.model.trim() || sl.f1.trim() || sl.f2.trim() || sl.f3.trim() || sl.price.trim() || sl.sku.trim());
}

/* ---------------- Code 128 (set B) ---------------- */
var C128 = ["212222","222122","222221","121223","121322","131222","122213","122312","132212","221213","221312","231212","112232","122132","122231","113222","123122","123221","223211","221132","221231","213212","223112","312131","311222","321122","321221","312212","322112","322211","212123","212321","232121","111323","131123","131321","112313","132113","132311","211313","231113","231311","112133","112331","132131","113123","113321","133121","313121","211331","231131","213113","213311","213131","311123","311321","331121","312113","312311","332111","314111","221411","431111","111224","111422","121124","121421","141122","141221","112214","112412","122114","122411","142112","142211","241211","221114","413111","241112","134111","111242","121142","121241","114212","124112","124211","411212","421112","421211","212141","214121","412121","111143","111341","131141","114113","114311","411113","411311","113141","114131","311141","411131","211412","211214","211232"];
var C128_STOP = '2331112';
function cleanSku(s) { return String(s || '').toUpperCase().replace(/[^\x20-\x7e]/g, '').trim(); }
function code128Widths(text) {
  var vals = [104], sum = 104, i;
  for (i = 0; i < text.length; i++) { var v = text.charCodeAt(i) - 32; vals.push(v); sum += v * (i + 1); }
  vals.push(sum % 103);
  var w = vals.map(function (v) { return C128[v]; }).join('') + C128_STOP;
  return w;
}
function barcodeSvg(sku) {
  var w = code128Widths(sku), x = 2, d = '', bar = true; // 2-module quiet margin
  for (var i = 0; i < w.length; i++) {
    var n = +w[i];
    if (bar) d += 'M' + x + ' 0h' + n + 'v1h-' + n + 'z';
    x += n; bar = !bar;
  }
  var total = x + 2;
  return '<svg viewBox="0 0 ' + total + ' 1" preserveAspectRatio="none" width="100%" height="100%" shape-rendering="crispEdges"><path d="' + d + '" fill="#000"/></svg>';
}

/* ---------------- logo (real logo file, set in config.js) ---------------- */
function logoHtml(white) {
  var u = white ? (CFG.logoWhiteUrl || CFG.logoUrl) : CFG.logoUrl;
  return '<img src="' + esc(u) + '" alt="Play It Again Sports" draggable="false" style="display:block;width:100%;height:100%;object-fit:contain;object-position:left center">';
}

/* ---------------- tag builders ---------------- */
function px(v) { return 'calc(var(--u) * ' + v + ')'; }
function box(cls, p, inner, fit) {
  var st = '';
  ['l:left', 't:top', 'w:width', 'h:height', 'r:right', 'b:bottom'].forEach(function (k) {
    var a = k.split(':'); if (p[a[0]] !== undefined) st += a[1] + ':' + px(p[a[0]]) + ';';
  });
  var a = '';
  if (fit) a = ' data-fit="' + fit.max + '" data-min="' + (fit.min || 2) + '" data-mode="' + (fit.wrap ? 'wrap' : 'one') + '"';
  return '<div class="b ' + cls + (fit && fit.wrap ? ' wrap' : '') + ' ' + (fit ? 'fit' : '') + '" style="' + st + '"' + a + '><span>' + inner + '</span></div>';
}
function boxPlain(cls, p, inner) { // non-text box (svg)
  var st = '';
  ['l:left', 't:top', 'w:width', 'h:height', 'r:right', 'b:bottom'].forEach(function (k) {
    var a = k.split(':'); if (p[a[0]] !== undefined) st += a[1] + ':' + px(p[a[0]]) + ';';
  });
  return '<div class="b ' + cls + '" style="' + st + 'display:block">' + inner + '</div>';
}
function priceHtml(sl) { var p = fmtPrice(sl.price); return p ? '$&#8201;' + esc(p) : ''; }

function barcodeBlock(sl) {
  var sku = cleanSku(sl.sku), h = '';
  if (sku) {
    h += boxPlain('', { l: 4.5, b: 9, w: 29, h: 6 }, barcodeSvg(sku));
    h += box('c', { l: 4.5, b: 6.4, w: 29, h: 2.2 }, esc(sku), { max: 1.9, min: 1 });
  }
  if (CFG.storeNumber) h += box('l', { l: 4.5, b: 3.4, w: 12, h: 2.2 }, esc(CFG.storeNumber), { max: 1.9, min: 1 });
  return h;
}
function footer() { return box('c', { l: 38, b: 3.4, w: 59, h: 2.8 }, esc(CFG.footerLine), { max: 2.4, min: 1.2 }); }

function itemTag(sl) {
  var h = '';
  h += boxPlain('', { l: 4.5, t: 3.6, w: 31, h: 12 }, logoHtml());
  h += box('c', { l: 39, t: 2.6, w: 58, h: 11.5 }, esc(up(sl.brand)), { max: 10.5, min: 3 });
  h += box('c', { l: 39, t: 13.4, w: 58, h: 6.4 }, esc(up(sl.model)), { max: 6.4, min: 2.5 });
  var feats = [sl.f1, sl.f2, sl.f3].map(up).filter(Boolean);
  if (feats.length) h += box('l', { l: 4.5, t: 21.5, w: 46, h: 7.5 }, 'FEATURES', { max: 6.2, min: 3 });
  feats.forEach(function (f, i) {
    h += '<div class="bul" style="top:' + px(30.2 + i * 5.4) + ';height:' + px(4.8) + ';width:' + px(i ? 34 : 51) + '"><i></i>' +
      '<div class="fit" data-fit="3.9" data-min="1.8" data-mode="one"><span>' + esc(f) + '</span></div></div>';
  });
  h += box('c', { l: 47, t: 22.8, w: 44, h: 10.4 }, esc(sl.type === 'NEW' ? 'NEW' : 'USED'), { max: 9.6, min: 4 });
  if (wasShown(sl)) h += box('r', { l: 50, t: 33.2, w: 47, h: 4.4 }, '<span class="strike">WAS $&#8201;' + esc(fmtPrice(sl.was)) + '</span>', { max: 3.4, min: 1.5 });
  h += box('r', { l: 38, t: 37.6, w: 59, h: 12.6 }, priceHtml(sl), { max: 15.5, min: 4 });
  h += barcodeBlock(sl) + footer();
  return h;
}
function saleTag(sl) {
  var h = '<div class="band"></div>';
  h += boxPlain('', { l: 4, t: 3.6, w: 25, h: 9.8 }, logoHtml(true));
  h += box('c', { l: 31, t: 1.2, w: 66, h: 16.6 }, esc(up(sl.headline) || 'SALE'), { max: 13.5, min: 5 }).replace('class="b ', 'class="b ' + 'whiteT ');
  h += box('c wrap', { l: 5, t: 21, w: 90, h: 14.4 }, esc(up(sl.name)), { max: 7.8, min: 2.8, wrap: true });
  if (!isPercentSale(sl) && wasShown(sl)) {
    var save = (num(sl.was) - num(sl.price)).toFixed(2).replace(/\.00$/, '');
    h += box('l', { l: 4.5, t: 36.2, w: 33, h: 5 }, '<span class="strike">WAS $&#8201;' + esc(fmtPrice(sl.was)) + '</span>', { max: 4.6, min: 1.8 });
    h += box('l red', { l: 4.5, t: 41.4, w: 33, h: 3.6 }, 'YOU SAVE $&#8201;' + esc(save), { max: 3.4, min: 1.6 });
  }
  h += box('r red', { l: 38, t: 35.8, w: 59, h: 13.4 }, salePriceHtml(sl), { max: 16.5, min: 4 });
  var d = dateLine(sl);
  if (d) h += box('r', { l: 38, t: 49.2, w: 59, h: 3.6 }, esc(d), { max: 3, min: 1.4 });
  h += barcodeBlock(sl) + footer();
  return h;
}

/* ---------------- portrait 3 x 5 tags (4 per sheet) : tag is 100 u wide x 166.67 u tall ---------------- */
function barcodeBlockP(sl) {
  var sku = cleanSku(sl.sku), h = '';
  if (sku) {
    h += boxPlain('', { l: 6, t: 143.5, w: 70, h: 7.5 }, barcodeSvg(sku));
    h += box('c', { l: 6, t: 151.4, w: 70, h: 3.2 }, esc(sku), { max: 2.9, min: 1.2 });
  }
  if (CFG.storeNumber) h += box('r', { l: 78, t: 143.5, w: 16, h: 3.6 }, esc(CFG.storeNumber), { max: 3.2, min: 1.2 });
  return h;
}
function footerP() { return box('c', { l: 6, t: 157.4, w: 88, h: 3.8 }, esc(CFG.footerLine), { max: 3.0, min: 1.2 }); }
function bulP(f, i, top) {
  return '<div class="bul" style="left:' + px(6) + ';width:' + px(88) + ';top:' + px(top) + ';height:' + px(7.8) + '"><i></i>' +
    '<div class="fit" data-fit="4.6" data-min="1.8" data-mode="wrap"><span>' + esc(f) + '</span></div></div>';
}
function itemTagP(sl) {
  var h = boxPlain('', { l: 6, t: 5, w: 88, h: 33.5 }, logoHtml());
  h += box('c', { l: 6, t: 41, w: 88, h: 15 }, esc(up(sl.brand)), { max: 13.5, min: 3, wrap: true });
  h += box('c', { l: 6, t: 56.5, w: 88, h: 9 }, esc(up(sl.model)), { max: 8.5, min: 2.5, wrap: true });
  h += box('c', { l: 6, t: 68, w: 88, h: 15 }, esc(sl.type === 'NEW' ? 'NEW' : 'USED'), { max: 15, min: 5 });
  var feats = [sl.f1, sl.f2, sl.f3].map(up).filter(Boolean);
  if (feats.length) h += box('l', { l: 6, t: 86, w: 88, h: 6.4 }, 'FEATURES', { max: 6.2, min: 3 });
  feats.forEach(function (f, i) { h += bulP(f, i, 93.6 + i * 8); });
  if (wasShown(sl)) h += box('c', { l: 6, t: 118.2, w: 88, h: 4.6 }, '<span class="strike">WAS $&#8201;' + esc(fmtPrice(sl.was)) + '</span>', { max: 4.4, min: 1.8 });
  h += box('c', { l: 4, t: 123.4, w: 92, h: 18 }, priceHtml(sl), { max: 20, min: 4 });
  return h + barcodeBlockP(sl) + footerP();
}
function saleTagP(sl) {
  var h = '<div class="band" style="height:' + px(46) + '"></div>';
  h += boxPlain('', { l: 6, t: 4.5, w: 52, h: 19.7 }, logoHtml(true));
  h += box('c', { l: 6, t: 26.5, w: 88, h: 17 }, esc(up(sl.headline) || 'SALE'), { max: 14, min: 5 }).replace('class="b ', 'class="b whiteT ');
  h += box('c wrap', { l: 6, t: 50, w: 88, h: 30 }, esc(up(sl.name)), { max: 11, min: 2.8, wrap: true });
  if (!isPercentSale(sl) && wasShown(sl)) {
    var save = (num(sl.was) - num(sl.price)).toFixed(2).replace(/\.00$/, '');
    h += box('c', { l: 6, t: 83.5, w: 88, h: 6.4 }, '<span class="strike">WAS $&#8201;' + esc(fmtPrice(sl.was)) + '</span>', { max: 6, min: 1.8 });
    h += box('c red', { l: 6, t: 91, w: 88, h: 5 }, 'YOU SAVE $&#8201;' + esc(save), { max: 4.6, min: 1.6 });
  }
  h += box('c red', { l: 4, t: 98, w: 92, h: 26 }, salePriceHtml(sl), { max: 22, min: 4 });
  var d = dateLine(sl);
  if (d) h += box('c', { l: 6, t: 127, w: 88, h: 5 }, esc(d), { max: 4.2, min: 1.4 });
  return h + barcodeBlockP(sl) + footerP();
}
function slotHtml(i) {
  var sl = state.slots[i], emp = isEmpty(sl);
  return '<div class="slot s' + (i + 1) + (emp ? ' empty' : '') + (state.active === i ? ' sel' : '') + '" data-slot="' + i + '" data-msg="Sign ' + (i + 1) + ' is empty – it will not print">' +
    '<div class="tag">' + (state.layout === 'four' ? (sl.mode === 'sale' ? saleTagP(sl) : itemTagP(sl)) : (sl.mode === 'sale' ? saleTag(sl) : itemTag(sl))) + '</div></div>';
}
function sheetHtml() {
  return '<div class="sheet' + (state.trim ? ' trim' : '') + '" data-layout="' + state.layout + '" data-size="large" id="sheet">' + (state.layout === 'four' ? slotHtml(0) + slotHtml(1) + slotHtml(2) + slotHtml(3) : slotHtml(0) + slotHtml(1)) + '</div>';
}

/* ---------------- fitting ---------------- */
function fitAll(root) {
  var tag = root.querySelector('.tag'); if (!tag) return;
  var u = tag.getBoundingClientRect().width / 100; if (!u) return;
  root.querySelectorAll('.tag').forEach(function (t) {
    t.querySelectorAll('[data-fit]').forEach(function (el) {
      var span = el.querySelector('span'), max = +el.dataset.fit, min = +el.dataset.min, wrap = el.dataset.mode === 'wrap';
      var s = max; span.style.fontSize = (s * u) + 'px';
      var guard = 80;
      while (guard-- > 0 && s > min) {
        var over = wrap ? span.offsetHeight > el.clientHeight + 0.5 : span.offsetWidth > el.clientWidth + 0.5;
        if (!over) break;
        s = Math.max(min, s * 0.95); span.style.fontSize = (s * u) + 'px';
      }
      span.style.fontSize = 'calc(var(--u) * ' + s.toFixed(3) + ')';
    });
  });
}

/* ---------------- preview ---------------- */
var host = $('#sheetHost');
function setPreviewScale() {
  var sheet = $('#sheet'); if (!sheet) return;
  var w = $('#previewCard').clientWidth - 28;
  var pxIn = Math.max(20, w / 8.5);
  sheet.style.setProperty('--in', pxIn + 'px');
  host.style.height = (11 * pxIn) + 'px';
}
function renderSheet() {
  host.className = 'sheetHost screenOnly';
  host.innerHTML = sheetHtml();
  setPreviewScale();
  fitAll(host);
  host.querySelectorAll('.slot').forEach(function (s) {
    s.addEventListener('click', function () { setActive(+s.dataset.slot); });
  });
  updateStatus();
}

/* ---------------- form ---------------- */
var ITEM_FIELDS = function (sl) {
  return '<label class="fl">SKU<input data-k="sku" value="' + esc(sl.sku) + '" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="e.g. S000206935"></label>' +
    '<label class="fl">TYPE<select data-k="type"><option' + (sl.type === 'USED' ? ' selected' : '') + '>USED</option><option' + (sl.type === 'NEW' ? ' selected' : '') + '>NEW</option></select></label>' +
    '<div class="row2"><label class="fl">BRAND<input data-k="brand" value="' + esc(sl.brand) + '" autocomplete="off"></label>' +
    '<label class="fl">MODEL<input data-k="model" value="' + esc(sl.model) + '" autocomplete="off"></label></div>' +
    '<label class="fl">FEATURE 1<input data-k="f1" value="' + esc(sl.f1) + '" autocomplete="off"></label>' +
    '<label class="fl">FEATURE 2<input data-k="f2" value="' + esc(sl.f2) + '" autocomplete="off"></label>' +
    '<label class="fl">FEATURE 3<input data-k="f3" value="' + esc(sl.f3) + '" autocomplete="off"></label>' +
    '<div class="row2"><div><label class="fl">PRICE ' + (sl.wasOn || sl.was ? '' : '<a data-act="addwas">+ Add was price</a>') +
    '<input data-k="price" value="' + esc(sl.price) + '" inputmode="decimal" autocomplete="off" placeholder="109.99"></label></div>' +
    '<div>' + (sl.wasOn || sl.was ? '<label class="fl">WAS PRICE <a data-act="rmwas">remove</a><input data-k="was" value="' + esc(sl.was) + '" inputmode="decimal" autocomplete="off"></label>' : '') + '</div></div>';
};
var SALE_FIELDS = function (sl) {
  var opts = ['SALE', 'CLEARANCE', 'HOT DEAL', 'NEW LOW PRICE', 'SPECIAL'].map(function (o) { return '<option' + (sl.headline === o ? ' selected' : '') + '>' + o + '</option>'; }).join('');
  var pct = isPercentSale(sl);
  var deal = '<div class="seg seg2 deal" role="tablist" aria-label="Sale price or percent off">' +
    '<button type="button" role="tab" data-deal="price" class="' + (pct ? '' : 'on') + '">Sale price</button>' +
    '<button type="button" role="tab" data-deal="percent" class="' + (pct ? 'on' : '') + '">Percent off</button></div>';
  var money = pct
    ? '<label class="fl">PERCENT OFF<input data-k="pct" value="' + esc(sl.pct) + '" inputmode="decimal" autocomplete="off" placeholder="25"></label>'
    : '<div class="row2"><label class="fl">SALE PRICE<input data-k="price" value="' + esc(sl.price) + '" inputmode="decimal" autocomplete="off" placeholder="89.99"></label>' +
      '<label class="fl">WAS PRICE<input data-k="was" value="' + esc(sl.was) + '" inputmode="decimal" autocomplete="off" placeholder="129.99"></label></div>';
  return '<label class="fl">HEADLINE<select data-k="headline">' + opts + '</select></label>' +
    '<label class="fl">PRODUCT NAME<input data-k="name" value="' + esc(sl.name) + '" autocomplete="off" placeholder="e.g. Used Youth Hockey Skates"></label>' +
    '<label class="fl">SKU (optional)<input data-k="sku" value="' + esc(sl.sku) + '" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>' +
    deal + money +
    '<div class="row2"><label class="fl">SALE STARTS<input type="date" data-k="from" value="' + esc(sl.from) + '"></label>' +
    '<label class="fl">SALE ENDS<input type="date" data-k="to" value="' + esc(sl.to) + '"></label></div>';
};
function renderTabs() {
  if ($('#fmtTabs')) applyLayoutUi();
  var st = $('#slotTabs'), mt = $('#modeTabs');
  st.innerHTML = (state.layout === 'four' ? [0, 1, 2, 3] : [0, 1]).map(function (i) {
    return '<button type="button" role="tab" data-slot="' + i + '" class="' + (state.active === i ? 'on' : '') + '">Sign ' + (i + 1) + (isEmpty(state.slots[i]) ? '' : '<span class="dot" title="has content"></span>') + '</button>';
  }).join('');
  var sl = state.slots[state.active];
  mt.innerHTML = ['item:Item sign', 'sale:Sale sign'].map(function (x) {
    var a = x.split(':');
    return '<button type="button" role="tab" data-mode="' + a[0] + '" class="' + (sl.mode === a[0] ? 'on' : '') + '">' + a[1] + '</button>';
  }).join('');
}
function renderForm() {
  var sl = state.slots[state.active];
  $('#slotForm').innerHTML = (sl.mode === 'sale' ? SALE_FIELDS(sl) : ITEM_FIELDS(sl));
  $('#clearBtn').textContent = 'Clear Sign ' + (state.active + 1);
  renderTabs();
}
function setActive(i) { state.active = i; save(); renderForm(); renderSheet(); }

/* ---------------- status ---------------- */
function allEmpty() { return state.slots.slice(0, nSlots()).every(isEmpty); }
function updateStatus() {
  var out = [];
  var sl = state.slots[state.active], n = state.active + 1;
  if (allEmpty()) {
    out.push('Fill in Sign 1 and, if you need them, the other signs. Type the SKU and the barcode is drawn for you. Check every line before printing.');
  } else {
    var msg = [];
    state.slots.slice(0, nSlots()).forEach(function (s, i) {
      var tag = 'Sign ' + (i + 1);
      if (isEmpty(s)) { msg.push(tag + ' is empty, so it will not print (its spot stays blank).'); return; }
      if (isPercentSale(s)) {
        if (!s.pct.trim()) msg.push('<span class="warn">' + tag + ' has no percent off.</span>');
        else if (!fmtPct(s.pct)) msg.push('<span class="warn">' + tag + ': percent off is not a plain number.</span>');
      } else {
        if (!fmtPrice(s.price)) msg.push('<span class="warn">' + tag + ' has no price.</span>');
        if (s.was.trim() && num(s.was) !== null && num(s.price) !== null && !wasShown(s)) msg.push(tag + ': no WAS line, the was price is not higher than the price.');
        if (s.price.trim() && num(s.price) === null) msg.push(tag + ': price is not a plain number, it prints as typed.');
      }
      if (s.sku.trim() && cleanSku(s.sku) !== s.sku.trim().toUpperCase()) msg.push(tag + ': odd characters were dropped from the SKU barcode.');
      if (s.mode === 'item' && !s.brand.trim() && !s.model.trim()) msg.push('<span class="warn">' + tag + ' has no brand or model.</span>');
      if (s.mode === 'sale' && !s.name.trim()) msg.push('<span class="warn">' + tag + ' has no product name.</span>');
    });
    msg.push('Check every line.' + (state.restored ? ' Your signs are saved on this device.' : ''));
    out = msg;
  }
  $('#status').innerHTML = out.join(' ');
}

/* ---------------- events ---------------- */
document.addEventListener('input', function (e) {
  var k = e.target.dataset && e.target.dataset.k; if (!k) return;
  state.slots[state.active][k] = e.target.value; save(); scheduleRender(true);
});
document.addEventListener('change', function (e) {
  var k = e.target.dataset && e.target.dataset.k; if (!k) return;
  state.slots[state.active][k] = e.target.value; save(); scheduleRender(true);
});
var raf = 0, wantTabs = false;
function scheduleRender(tabsToo) {
  wantTabs = wantTabs || tabsToo;
  if (raf) return;
  raf = requestAnimationFrame(function () { raf = 0; renderSheet(); if (wantTabs) { renderTabs(); wantTabs = false; } });
}
document.addEventListener('click', function (e) {
  var t = e.target.closest('[data-slot],[data-mode],[data-deal],[data-act]'); if (!t) return;
  if (t.closest('.slot')) return;
  if (t.dataset.mode) { state.slots[state.active].mode = t.dataset.mode; save(); renderForm(); renderSheet(); }
  else if (t.dataset.deal) {
    if (state.slots[state.active].mode !== 'sale') return;
    state.slots[state.active].deal = t.dataset.deal === 'percent' ? 'percent' : 'price';
    save(); renderForm(); renderSheet();
  }
  else if (t.dataset.slot !== undefined) setActive(+t.dataset.slot);
  else if (t.dataset.act === 'addwas') { state.slots[state.active].wasOn = true; save(); renderForm(); var w = document.querySelector('[data-k=was]'); if (w) w.focus(); }
  else if (t.dataset.act === 'rmwas') { var s = state.slots[state.active]; s.wasOn = false; s.was = ''; save(); renderForm(); renderSheet(); }
});
on('#sheets', 'input', function () { var v = parseInt(this.value, 10); if (v >= 1 && v <= 50) { state.sheets = v; save(); } });
function applyLayoutUi() {
  var four = state.layout === 'four';
  var hint = $('#hint'); if (hint) hint.textContent = four
    ? 'Prints one 8.5 x 11 page per sheet with four upright 3 x 5 in tags (Sign 1 and 2 on top, Sign 3 and 4 below). An empty sign is left blank.'
    : 'Prints one 8.5 x 11 page per sheet: Sign 1 on the top half, Sign 2 on the bottom half. An empty sign is left blank.';
  var ca = $('#clearAll'); if (ca) ca.textContent = four ? 'Clear all four 3x5 signs' : 'Clear both large signs';
  var ft = $('#fmtTabs'); if (ft) ft.innerHTML = [['two', 'Large sign', '2 per sheet'], ['four', '3x5 tag', '4 per sheet']].map(function (f) {
    var filled = state.sets[f[0]].slots.some(function (s) { return !isEmpty(s); });
    return '<button type="button" role="tab" data-fmt="' + f[0] + '" class="' + (state.layout === f[0] ? 'on' : '') + '"><b>' + f[1] + '</b><small>' + f[2] + (filled ? ' <span class="dot" title="has content"></span>' : '') + '</small></button>';
  }).join('');
}
function setFormat(f) {
  if (f === state.layout) return;
  state.layout = f; save(); applyLayoutUi(); renderForm(); renderSheet();
}
document.addEventListener('click', function (e) { var t = e.target.closest('[data-fmt]'); if (t) setFormat(t.dataset.fmt); });
on('#trim', 'change', function () { state.trim = this.checked; save(); renderSheet(); });
on('#clearBtn', 'click', function () { state.slots[state.active] = blankSlot(); save(); renderForm(); renderSheet(); });
on('#clearAll', 'click', function (e) {
  e.preventDefault();
  if (confirm(state.layout === 'four' ? 'Clear all four 3x5 signs?' : 'Clear both large signs?')) {
    state.slots = blankSet(nSlots()).slots; state.active = 0; save(); renderForm(); renderSheet();
  }
});
window.addEventListener('resize', function () { setPreviewScale(); });

/* ---------------- print ---------------- */
function doPrint() {
  if (allEmpty()) { alert('Nothing to print yet. Fill in Sign 1 first.'); return; }
  var pa = $('#printArea'); pa.innerHTML = '';
  var src = $('#sheet');
  for (var i = 0; i < state.sheets; i++) {
    var c = src.cloneNode(true);
    c.removeAttribute('id'); c.style.removeProperty('--in');
    c.querySelectorAll('.slot').forEach(function (s) {
      s.classList.remove('sel');
      if (s.classList.contains('empty')) { var tg = s.querySelector('.tag'); if (tg) tg.remove(); s.classList.remove('empty'); }
    });
    pa.appendChild(c);
  }
  document.body.classList.add('printing');
  var done = function () { pa.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  setTimeout(function () { window.print(); }, 50);
}
on('#printBtn', 'click', doPrint);

/* ---------------- start ---------------- */
on('#resetSaved', 'click', function (e) {
  e.preventDefault();
  if (confirm('Erase the saved signs on this device and start fresh?')) { resetSaved(); location.reload(); }
});
function startUi() {
  applyLayoutUi();
  var sh = $('#sheets'); if (sh) sh.value = state.sheets;
  var tr = $('#trim'); if (tr) tr.checked = state.trim;
  renderForm(); renderSheet();
}
try {
  startUi();
} catch (err) {
  // bad saved data (or anything else) must never leave a blank page: clear it and start from defaults
  try { resetSaved(); loadState(false); startUi(); showErr('saved signs were unreadable and were reset: ' + (err && err.message)); }
  catch (err2) { showErr((err2 && err2.message) || 'could not start'); }
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { try { renderSheet(); } catch (e) { showErr(e.message); } });
window.__pias = { state: state, code128Widths: code128Widths, fmtPrice: fmtPrice, fmtPct: fmtPct, renderSheet: renderSheet, renderForm: renderForm, KEY: KEY };
})();
