/**
 * Cookbook dashboard back end.
 * Lives inside the "Cookbook" Google Sheet (Extensions > Apps Script).
 * Script properties needed: COOKBOOK_PASSWORD (set by the owner; never in code).
 * Deploy as a web app: Execute as "Me", access "Anyone".
 */
var TABS = { recipes: 'Recipes', ingredients: 'Ingredients', steps: 'Steps', costs: 'Costs', conversions: 'Conversions', names: 'Names', translations: 'Translations' };
var RECIPE_FIELDS = ['Dish', 'On the menu', 'Source', 'Cook / author', 'Region', 'Minutes', 'Course', 'Technique',
  'In-service finish', 'Diet', 'Contains (allergens)', 'Pork / alcohol', 'House notes', 'Yield', 'Yield unit', 'Yield basis'];
var TOKEN_DAYS = 30;

function doGet() { return out_({ ok: true, service: 'cookbook' }); }

function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad_request' }); }
  try {
    if (req.action === 'login') return out_(login_(String(req.password || '')));
    if (!tokenOk_(req.token)) return out_({ ok: false, error: 'auth' });
    if (req.action === 'load') return out_({ ok: true, data: loadAll_() });
    var lock = LockService.getScriptLock();
    lock.waitLock(25000);
    try {
      if (req.action === 'saveRecipe') { var id = saveRecipe_(req.recipe || {}); SpreadsheetApp.flush(); return out_({ ok: true, id: id, data: loadAll_() }); }
      if (req.action === 'deleteRecipe') { deleteRecipe_(String(req.id || '')); SpreadsheetApp.flush(); return out_({ ok: true, data: loadAll_() }); }
      if (req.action === 'saveCost') { saveCost_(req.cost || {}); SpreadsheetApp.flush(); return out_({ ok: true, data: loadAll_() }); }
    } finally { lock.releaseLock(); }
    return out_({ ok: false, error: 'unknown_action' });
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function out_(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(key) { var s = ss_().getSheetByName(TABS[key]); if (!s) throw new Error('Missing tab: ' + TABS[key]); return s; }

/* ---------- sign-in ---------- */
function login_(password) {
  var props = PropertiesService.getScriptProperties();
  var real = props.getProperty('COOKBOOK_PASSWORD');
  if (!real) return { ok: false, error: 'no_password_set' };
  var cache = CacheService.getScriptCache();
  var fails = Number(cache.get('fails') || 0);
  if (fails >= 10) return { ok: false, error: 'locked' };
  if (password !== real) { cache.put('fails', String(fails + 1), 600); return { ok: false, error: 'wrong_password' }; }
  cache.remove('fails');
  var exp = Date.now() + TOKEN_DAYS * 86400000;
  return { ok: true, token: exp + '.' + sign_(String(exp)), expires: exp };
}
function secret_() {
  var props = PropertiesService.getScriptProperties();
  var s = props.getProperty('TOKEN_SECRET');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('TOKEN_SECRET', s); }
  // Changing the password signs everyone out, because the password is part of the signing key.
  return s + '|' + (props.getProperty('COOKBOOK_PASSWORD') || '');
}
function sign_(text) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(text, secret_())); }
function tokenOk_(token) {
  if (!token || typeof token !== 'string') return false;
  var i = token.indexOf('.'); if (i < 1) return false;
  var exp = token.slice(0, i), sig = token.slice(i + 1);
  if (!/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  return sig === sign_(exp);
}

/* ---------- reading ---------- */
function values_(key) {
  var sh = sheet_(key), rng = sh.getDataRange(), v = rng.getValues();
  for (var r = 0; r < v.length; r++) for (var c = 0; c < v[r].length; c++) {
    var x = v[r][c];
    if (x instanceof Date) v[r][c] = Utilities.formatDate(x, 'UTC', 'yyyy-MM-dd');
  }
  return v;
}
// A tab the dashboard can live without: an empty list if it is not in the sheet.
function optional_(key) { return ss_().getSheetByName(TABS[key]) ? values_(key) : []; }
function loadAll_() {
  var rec = values_('recipes');
  var linkCol = rec[0].indexOf('Source link');
  if (linkCol >= 0 && rec.length > 1) {
    var rich = sheet_('recipes').getRange(2, linkCol + 1, rec.length - 1, 1).getRichTextValues();
    for (var i = 0; i < rich.length; i++) { var u = rich[i][0] && rich[i][0].getLinkUrl(); if (u) rec[i + 1][linkCol] = u; }
  }
  return { recipes: rec, ingredients: values_('ingredients'), steps: values_('steps'), costs: values_('costs'),
    conversions: values_('conversions'), names: values_('names'), translations: optional_('translations'), sheetUrl: ss_().getUrl(), loadedAt: new Date().toISOString() };
}

/* ---------- writing ---------- */
function lastRowInColA_(sh) {
  var n = sh.getLastRow(); if (n < 1) return 0;
  var col = sh.getRange(1, 1, n, 1).getValues();
  for (var r = n - 1; r >= 0; r--) if (String(col[r][0]).trim() !== '') return r + 1;
  return 0;
}
function rowsWithId_(sh, id) {
  var n = lastRowInColA_(sh), hits = []; if (n < 2) return hits;
  var col = sh.getRange(2, 1, n - 1, 1).getValues();
  for (var r = 0; r < col.length; r++) if (String(col[r][0]) === id) hits.push(r + 2);
  return hits;
}
function deleteRows_(sh, rows) { for (var i = rows.length - 1; i >= 0; i--) sh.deleteRow(rows[i]); }
function appendBlock_(sh, block) {
  if (!block.length) return;
  var start = lastRowInColA_(sh) + 1, need = start + block.length - 1;
  if (need > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), need - sh.getMaxRows() + 50);
  sh.getRange(start, 1, block.length, block[0].length).setValues(block);
}
function slug_(text) {
  return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
}
function num_(x) { if (x === '' || x === null || x === undefined) return ''; var n = Number(x); return isNaN(n) ? '' : n; }

function saveRecipe_(rcp) {
  var f = rcp.fields || {};
  var dish = String(f['Dish'] || '').trim();
  if (!dish) throw new Error('A recipe needs a name.');
  var sh = sheet_('recipes');
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var id = String(rcp.id || ''), row;
  if (id) {
    var hit = rowsWithId_(sh, id);
    if (!hit.length) throw new Error('That recipe is no longer in the sheet. Reload and try again.');
    row = hit[0];
  } else {
    var base = 'hm-' + slug_(dish), n = 1; id = base;
    while (rowsWithId_(sh, id).length) { n++; id = base + '-' + n; }
    row = lastRowInColA_(sh) + 1;
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    sh.getRange(row, 1).setValue(id);
  }
  RECIPE_FIELDS.forEach(function (name) {
    var c = head.indexOf(name); if (c < 0 || !(name in f)) return;
    var v = (name === 'Yield' || name === 'Minutes') ? num_(f[name]) : String(f[name] == null ? '' : f[name]).trim();
    sh.getRange(row, c + 1).setValue(v);
  });
  var ing = sheet_('ingredients'); deleteRows_(ing, rowsWithId_(ing, id));
  var lines = (rcp.ingredients || []).filter(function (x) { return String(x.name || '').trim() !== ''; });
  appendBlock_(ing, lines.map(function (x, i) {
    return [id, dish, i + 1, String(x.name).trim(), num_(x.qty), String(x.unit || '').trim(), String(x.note || '').trim()];
  }));
  var st = sheet_('steps'); deleteRows_(st, rowsWithId_(st, id));
  var steps = (rcp.steps || []).filter(function (x) { return String(x.text || '').trim() !== '' || String(x.title || '').trim() !== ''; });
  appendBlock_(st, steps.map(function (x, i) { return [id, dish, i + 1, String(x.title || '').trim(), String(x.text || '').trim()]; }));
  return id;
}
function deleteRecipe_(id) {
  if (!id) throw new Error('No recipe chosen.');
  ['recipes', 'ingredients', 'steps'].forEach(function (k) { var sh = sheet_(k); deleteRows_(sh, rowsWithId_(sh, id)); });
}
function saveCost_(c) {
  var item = String(c.item || '').trim();
  if (!item) throw new Error('A cost row needs an ingredient name.');
  var unit = String(c.unit || '').trim();
  if (['kg', 'L', 'each', ''].indexOf(unit) < 0) throw new Error('Buy unit must be kg, L or each.');
  var sh = sheet_('costs'), n = lastRowInColA_(sh), row = 0;
  if (n >= 2) {
    var col = sh.getRange(2, 1, n - 1, 1).getValues();
    for (var r = 0; r < col.length; r++) if (String(col[r][0]).trim().toLowerCase() === item.toLowerCase()) { row = r + 2; break; }
  }
  if (!row) {
    row = n + 1;
    if (row > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
    sh.getRange(row, 1).setValue(item);
  }
  sh.getRange(row, 2, 1, 5).setValues([[unit, num_(c.cost), String(c.supplier || '').trim(), String(c.date || '').trim(), String(c.notes || '').trim()]]);
}
