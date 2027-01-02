(function () {
  'use strict';
  var API = String(window.COOKBOOK_API || '').trim();
  var app = document.getElementById('app');
  var S = { token: '', data: null, recipes: [], ingBy: {}, stepBy: {}, costs: [], settings: { gp: [0.7, 0.8, 0.9], iva: 0 }, filter: { q: '', menu: false, course: '', diet: '', source: '', section: '' }, alias: {}, words: {} };
  try { S.token = localStorage.getItem('cb_token') || ''; } catch (e) { S.token = ''; }

  /* ---------- language ---------- */
  var LANG = 'en';
  try { LANG = localStorage.getItem('cb_lang') === 'pt' ? 'pt' : 'en'; } catch (e) { LANG = 'en'; }
  var PT = window.COOKBOOK_PT || {};
  var TX = { exact: {}, lower: {} };
  function loc() { return LANG === 'pt' ? 'pt-PT' : 'en-GB'; }
  // Interface text: English is the key, lang.js holds the Portuguese.
  function L(s) { return LANG === 'pt' && Object.prototype.hasOwnProperty.call(PT, s) ? PT[s] : s; }
  function F(s) { var a = arguments; return L(s).replace(/\{(\d)\}/g, function (m, i) { return a[Number(i) + 1]; }); }
  // Sheet text: looked up on the Translations tab, as written if there is no entry.
  function entry(text) { var k = String(text).trim(); return TX.exact[k] || TX.lower[k.toLowerCase()] || null; }
  function tr(v, lang) {
    if (v == null || v === '') return '';
    var e = entry(v), l = lang || LANG;
    return e && e[l] ? e[l] : String(v);
  }
  function trTags(v) {
    if (v == null || v === '') return '';
    if (entry(v)) return tr(v);
    return String(v).split(/([;,()?])/).map(function (part) {
      if (/^[;,()?]$/.test(part) || !part.trim()) return part;
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(part);
      return m[1] + tr(m[2]) + m[3];
    }).join('');
  }
  function glossary(rows) {
    TX = { exact: {}, lower: {} };
    (rows || []).slice(1).forEach(function (r) {
      var k = String(r[0] == null ? '' : r[0]).trim(); if (!k) return;
      var e = { en: String(r[1] == null ? '' : r[1]).trim(), pt: String(r[2] == null ? '' : r[2]).trim() };
      if (!TX.exact[k]) TX.exact[k] = e;
      if (!TX.lower[k.toLowerCase()]) TX.lower[k.toLowerCase()] = e;
    });
  }
  function setLang(l) {
    LANG = l === 'pt' ? 'pt' : 'en';
    try { localStorage.setItem('cb_lang', LANG); } catch (e) {}
    document.documentElement.lang = loc();
    if (S.data) shape(S.data);
    render();
  }
  function langButton() {
    return h('button', { class: 'link lang', type: 'button', lang: LANG === 'pt' ? 'en' : 'pt', onclick: function () { setLang(LANG === 'pt' ? 'en' : 'pt'); } }, LANG === 'pt' ? 'English' : 'Português');
  }
  function costsMissing(v) {
    var m = /^Costs missing: (\d+) of (\d+) quantified lines$/.exec(String(v || ''));
    return m ? F('Costs missing: {0} of {1} quantified lines', m[1], m[2]) : String(v || L('Costs missing'));
  }
  function plain(n, dp) { return String(Number(n.toFixed(dp))); }
  document.documentElement.lang = loc();

  /* ---------- small helpers ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag), i, k;
    attrs = attrs || {};
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] == null || attrs[k] === false) continue;
      if (k === 'class') el.className = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else if (k === 'value') el.value = attrs[k];
      else if (k === 'checked') el.checked = !!attrs[k];
      else el.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    }
    for (i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (x) { add(el, x); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  // On a touch keyboard the search key puts the keyboard away: the list has filtered as you typed.
  function hideKeys(e) { if (e.key === 'Enter' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) e.target.blur(); }
  // A "saved" line clears itself after a few seconds, unless something newer has replaced it.
  function fade(el, text) { setTimeout(function () { if (el.textContent === text) el.textContent = ''; }, 4000); }
  function num(x) { if (x === '' || x == null) return null; var n = Number(x); return isNaN(n) ? null : n; }
  function fmt(n, dp) {
    if (n == null) return '';
    var d = dp == null ? (Math.abs(n) >= 100 ? 0 : Math.abs(n) >= 10 ? 1 : 2) : dp;
    return Number(n.toFixed(d)).toLocaleString(loc(), { maximumFractionDigits: d });
  }
  function eur(n) { return n == null ? '' : '€' + n.toLocaleString(loc(), { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function pct(n) { return Math.round(n * 100) + '%'; }
  // Search ignores case and accents: "acucar" finds "Açúcar".
  function fold(s) { s = String(s == null ? '' : s).toLowerCase(); return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s; }
  /* The seven sections of the book, each with its drawing. Drinks, desserts, sides and starters go by course;
     vegetables, fish and meats by what is on the plate. A recipe page shows the first one it fits. */
  var SECTIONS = [
    { key: 'canapes', label: 'Canapés & snacks', test: function (r) { return /\b(Antipasto|Snack)\b/.test(r['Course']); } },
    { key: 'sides', label: 'Sides', test: function (r) { return /\bContorno\b/.test(r['Course']); } },
    { key: 'vegetables', label: 'Vegetables', test: function (r) { return /\b(vegetarian|vegan)\b/.test(r['Diet']); } },
    { key: 'fish', label: 'Fish', test: function (r) { return /\bpescatarian\b/.test(r['Diet']); } },
    { key: 'meats', label: 'Meats', test: function (r) { return /\bmeat\b/.test(r['Diet']); } },
    { key: 'desserts', label: 'Desserts', test: function (r) { return /\bDolce\b/.test(r['Course']); } },
    { key: 'cocktails', label: 'Cocktails', test: function (r) { return /\bBevanda\b/.test(r['Course']); } }
  ];
  function sectionOf(r) {
    var order = ['cocktails', 'desserts', 'sides', 'canapes', 'meats', 'fish', 'vegetables'], i, j;
    for (i = 0; i < order.length; i++) for (j = 0; j < SECTIONS.length; j++) if (SECTIONS[j].key === order[i] && SECTIONS[j].test(r)) return SECTIONS[j];
    return null;
  }
  function sectionArt(sec, cls) { return h('img', { class: cls, src: 'img/sec-' + sec.key + '.png', alt: '' }); }
  /* A tag cell holds several tags, separated by ; or , and a tag may carry a remark in brackets:
     "gluten, sulphites (wine, vinegar), celery? (broth)". tagParts() splits outside the brackets and
     gives each tag as its standard name (tag) plus the remark as written (rest). */
  function tagParts(v) {
    var out = [], depth = 0, cur = '', str = String(v == null ? '' : v), i, ch;
    for (i = 0; i <= str.length; i++) {
      ch = str.charAt(i);
      if (ch === '(') depth++; else if (ch === ')') depth = Math.max(0, depth - 1);
      if (i === str.length || ((ch === ';' || ch === ',') && !depth)) {
        var m = /^\s*([^(?]*?)\s*(\?.*|\(.*)?\s*$/.exec(cur);
        if (m && m[1]) out.push({ tag: m[1], rest: (m[2] || '').trim() });
        cur = '';
      } else cur += ch;
    }
    return out;
  }
  function tagsOf(v) { return tagParts(v).map(function (t) { return t.tag; }); }
  // The standard tags for each field. Tags already used in the sheet are offered as well, so nothing is lost.
  var VOCAB = {
    'Course': { sep: '; ', tags: ['Snack', 'Antipasto', 'Primo', 'Secondo', 'Contorno', 'Dolce', 'Base', 'Bevanda'] },
    'Technique': { sep: '; ', tags: ['assembled', 'baked', 'braise/stew', 'chilled set', 'confit', 'deep-fried', 'fresh dough', 'griddled', 'grilled/toasted', 'hot drink', 'pan-fried', 'pasta: boil and toss', 'poached', 'risotto', 'salad/raw', 'sliced cold', 'soup/broth', 'soup/one-pot', 'stovetop confection'] },
    'In-service finish': { sep: '; ', tags: ['stovetop', 'oven', 'fryer', 'grill', 'room temp', 'chilled'] },
    'Diet': { sep: '; ', tags: ['vegan', 'vegetarian', 'pescatarian', 'meat', 'gluten-free'] },
    // the 14 allergens of EU Regulation 1169/2011, in the sheet's own words
    'Contains (allergens)': { sep: ', ', tags: ['gluten', 'crustaceans', 'egg', 'fish', 'peanuts', 'soy', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupin', 'molluscs'] },
    'Pork / alcohol': { sep: ', ', tags: ['pork', 'alcohol'] }
  };
  function uniq(list) { var seen = {}, out = []; list.forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x); } }); return out.sort(function (a, b) { return a.localeCompare(b, loc()); }); }
  // One entry per name whatever its capitals ("Salt" and "salt" are one ingredient); the capitalised spelling wins.
  function uniqNames(list) {
    var seen = {};
    list.forEach(function (x) { if (!x) return; var k = x.toLowerCase(); if (!seen[k] || (x.charAt(0) !== x.charAt(0).toLowerCase() && seen[k].charAt(0) === seen[k].charAt(0).toLowerCase())) seen[k] = x; });
    return Object.keys(seen).map(function (k) { return seen[k]; }).sort(function (a, b) { return a.localeCompare(b, loc()); });
  }
  function table(rows) {
    if (!rows || !rows.length) return [];
    var head = rows[0].map(function (x) { return String(x); });
    return rows.slice(1).map(function (r) { var o = {}; head.forEach(function (k, i) { if (k) o[k] = r[i]; }); return o; });
  }
  var ERR = {
    wrong_password: 'That password is not right.', locked: 'Too many wrong tries. Wait ten minutes and try again.',
    no_password_set: 'No password is set yet. Add COOKBOOK_PASSWORD to the script properties.', auth: 'Your sign-in has expired. Sign in again.',
    bad_request: 'The cookbook could not read that request.', unknown_action: 'The cookbook script is out of date. Paste the latest Code.gs and redeploy.'
  };
  function call(action, payload) {
    var body = { action: action, token: S.token };
    for (var k in payload || {}) body[k] = payload[k];
    return fetch(API, { method: 'POST', body: JSON.stringify(body) }).then(function (r) {
      if (!r.ok) throw new Error(L('The cookbook script answered with an error') + ' (' + r.status + ').');
      return r.json();
    }).then(function (j) {
      if (!j.ok) { if (j.error === 'auth') signOut(true); throw new Error(L(ERR[j.error] || j.error || 'Something went wrong.')); }
      return j;
    });
  }
  function signOut(silent) { S.token = ''; S.data = null; try { localStorage.removeItem('cb_token'); } catch (e) {} if (!silent) render(); else viewLogin(L(ERR.auth)); }

  /* ---------- data ---------- */
  function shape(data) {
    S.data = data;
    glossary(data.translations);
    S.recipes = table(data.recipes).filter(function (r) { return String(r['Recipe ID'] || '') !== ''; });
    S.gpKeys = (data.recipes[0] || []).map(String).filter(function (k) { return k.indexOf('Price at ') === 0; });
    S.ingBy = {}; S.stepBy = {};
    // Names tab: a name as someone wrote it, the one ingredient it is, and the note that goes with it.
    // synonyms.js adds the general vocabulary. Both feed the search; both tidy what is typed in the editor.
    S.alias = {}; S.words = {};
    function word(name, w) { var k = fold(name); if (w) S.words[k] = (S.words[k] ? S.words[k] + ' ' : '') + fold(w); }
    (data.names || []).slice(1).forEach(function (r) {
      var a = String(r[0] || '').trim(), c = String(r[1] || '').trim();
      if (!a || !c) return;
      S.alias[fold(a)] = { name: c, note: String(r[2] || '').trim() }; word(c, a);
    });
    var SYN = window.COOKBOOK_SYN || {}, FAM = window.COOKBOOK_FAM || {};
    Object.keys(SYN).forEach(function (c) {
      SYN[c].split('|').forEach(function (a) { word(c, a); if (!S.alias[fold(a)] && !SYN[a]) S.alias[fold(a)] = { name: c, note: '' }; });
    });
    Object.keys(FAM).forEach(function (w) { FAM[w].split('|').forEach(function (c) { word(c, w); }); });
    table(data.ingredients).forEach(function (r) { var id = r['Recipe ID']; if (!id) return; (S.ingBy[id] = S.ingBy[id] || []).push(r); });
    table(data.steps).forEach(function (r) { var id = r['Recipe ID']; if (!id) return; (S.stepBy[id] = S.stepBy[id] || []).push(r); });
    Object.keys(S.ingBy).forEach(function (id) { S.ingBy[id].sort(function (a, b) { return (num(a['Order']) || 0) - (num(b['Order']) || 0); }); });
    Object.keys(S.stepBy).forEach(function (id) { S.stepBy[id].sort(function (a, b) { return (num(a['Step']) || 0) - (num(b['Step']) || 0); }); });
    var head = (data.costs[0] || []).map(String), iSet = head.indexOf('Setting'), iVal = head.indexOf('Value');
    var gp = [], iva = 0;
    S.costs = [];
    data.costs.slice(1).forEach(function (r) {
      if (String(r[0] || '').trim() !== '') S.costs.push({ item: String(r[0]), unit: String(r[1] || ''), cost: num(r[2]), supplier: String(r[3] || ''), date: String(r[4] || ''), notes: String(r[5] || ''), lines: num(r[6]) || 0 });
      if (iSet >= 0) {
        var name = String(r[iSet] || ''), v = num(r[iVal]);
        if (name.indexOf('GP target') === 0 && v != null) gp.push(v);
        if (name.indexOf('IVA') === 0 && v != null) iva = v;
      }
    });
    S.settings = { gp: gp.length ? gp : [0.7, 0.8, 0.9], iva: iva };
    S.recipes.forEach(function (r) {
      var ing = (S.ingBy[r['Recipe ID']] || []).map(function (x) { return [x['Ingredient'], tr(x['Ingredient'], 'en'), tr(x['Ingredient'], 'pt'), S.words[fold(x['Ingredient'])] || '', x['Note']].join(' '); }).join(' ');
      var both = ['Dish', 'Region'].map(function (k) { return tr(r[k], 'en') + ' ' + tr(r[k], 'pt'); }).join(' ');
      var tags = ['Course', 'Technique', 'Diet', 'Contains (allergens)'].map(function (k) { return trTags(r[k]); }).join(' ');
      r._name = tr(r['Dish']);
      r._sec = sectionOf(r);
      r._hay = [r['Dish'], r['Cook / author'], r['Source'], r['Region'], r['Course'], r['Technique'], r['Diet'], r['Contains (allergens)'], ing, both, tags].join(' '); r._hay = fold(r._hay);
      r._cost = typeof r['Recipe cost (€)'] === 'number' ? r['Recipe cost (€)'] : null;
      r._per = num(r['Cost per portion / piece (€)']);
    });
  }
  function recipe(id) { for (var i = 0; i < S.recipes.length; i++) if (S.recipes[i]['Recipe ID'] === id) return S.recipes[i]; return null; }

  /* ---------- frame ---------- */
  function frame(current, content) {
    var bar = h('header', { class: 'bar' },
      h('a', { class: 'name', href: '#/' }, 'Cookbook'),
      h('a', { href: '#/', 'aria-current': current === 'recipes' ? 'page' : null }, L('Recipes')),
      h('a', { href: '#/costs', 'aria-current': current === 'costs' ? 'page' : null }, L('Ingredient costs')),
      h('a', { href: '#/new' }, L('Add a recipe')),
      S.data && S.data.sheetUrl ? h('a', { href: S.data.sheetUrl, target: '_blank', rel: 'noopener' }, L('Open the sheet')) : null,
      langButton(),
      h('button', { class: 'link', type: 'button', onclick: function () { signOut(); } }, L('Sign out')));
    app.replaceChildren(bar, h('main', {}, content));
    window.scrollTo(0, 0);
  }
  function busy(on) { app.classList.toggle('busy', !!on); }

  /* ---------- sign in ---------- */
  function viewSetup() {
    app.replaceChildren(h('main', { class: 'setup' }, h('h1', {}, 'Cookbook'),
      h('p', {}, 'The site is live, but it is not connected to the Cookbook sheet yet.'),
      h('ol', {},
        h('li', {}, 'Open the Cookbook Google Sheet, then Extensions, Apps Script. Paste in apps-script/Code.gs from the repository.'),
        h('li', {}, 'In Project settings, add a script property named COOKBOOK_PASSWORD with the password you want.'),
        h('li', {}, 'Deploy as a web app: execute as you, access for anyone. Copy the URL ending in /exec.'),
        h('li', {}, 'Put that URL in config.js in the repository and commit.'))));
  }
  function viewLogin(message) {
    var pw = h('input', { type: 'password', autocomplete: 'current-password', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': L('Password') });
    var msg = h('p', { class: 'msg warn', role: 'alert' }, message || '');
    var btn = h('button', { class: 'btn primary', type: 'submit' }, L('Sign in'));
    var form = h('form', { class: 'login', onsubmit: function (e) {
      e.preventDefault(); btn.disabled = true; msg.textContent = '';
      call('login', { password: pw.value }).then(function (j) {
        S.token = j.token; try { localStorage.setItem('cb_token', j.token); } catch (e2) {}
        return load();
      }).catch(function (err) { msg.textContent = err.message; btn.disabled = false; pw.select(); });
    } }, h('img', { class: 'cover', src: 'img/cover.png', alt: '', width: 720, height: 661 }), h('h1', {}, 'Cookbook'), h('p', { class: 'sub' }, L('Recipes, scaling and costs for the kitchen.')), pw, btn, msg, h('p', { class: 'sub' }, langButton()));
    app.replaceChildren(form); pw.focus();
  }
  // A recipe that is not there: the empty plate, then the way back.
  function lost() {
    frame('recipes', [h('div', { class: 'lost' }, h('img', { src: 'img/plate.png', alt: '', width: 720, height: 451 }), h('h1', {}, L('That recipe is not in the cookbook')), h('p', { class: 'back' }, h('a', { href: '#/' }, L('Back to all recipes'))))]);
  }
  // "Grated Pecorino" is Pecorino Romano with the note "grated": keep the ingredient list to ingredients.
  function tidy(line) {
    var a = S.alias[fold(String(line.name).trim())];
    if (!a) return line;
    line.name = a.name;
    if (a.note && fold(line.note).indexOf(fold(a.note)) < 0) line.note = line.note ? line.note + '; ' + a.note : a.note;
    return line;
  }
  function load() {
    app.replaceChildren(h('p', { class: 'wait' }, L('Opening the cookbook…')));
    return call('load').then(function (j) { shape(j.data); render(); });
  }

  function one(r) { return tr(String(r['Yield unit'] || 'portion').replace(/s$/, '')); }

  /* ---------- recipe list ---------- */
  function viewList() {
    var f = S.filter;
    var list = h('ul', { class: 'ledger' }), count = h('p', { class: 'count' });
    function opt(sel, values, label, cur) {
      sel.appendChild(h('option', { value: '' }, label));
      values.forEach(function (v) { var o = h('option', { value: v }, trTags(v)); if (v === cur) o.selected = true; sel.appendChild(o); });
      return sel;
    }
    var q = h('input', { type: 'search', enterkeyhint: 'search', autocorrect: 'off', spellcheck: 'false', placeholder: L('Search dishes, cooks, ingredients, tags'), value: f.q, 'aria-label': L('Search recipes'), oninput: function () { f.q = q.value; fill(); }, onkeydown: hideKeys });
    var menu = h('input', { type: 'checkbox', checked: f.menu, onchange: function () { f.menu = menu.checked; fill(); } });
    var course = opt(h('select', { 'aria-label': L('Course'), onchange: function () { f.course = course.value; fill(); } }), uniq([].concat.apply([], S.recipes.map(function (r) { return tagsOf(r['Course']); }))), L('Any course'), f.course);
    var diet = opt(h('select', { 'aria-label': L('Diet'), onchange: function () { f.diet = diet.value; fill(); } }), uniq([].concat.apply([], S.recipes.map(function (r) { return tagsOf(r['Diet']); }))), L('Any diet'), f.diet);
    var source = opt(h('select', { 'aria-label': L('Source'), onchange: function () { f.source = source.value; fill(); } }), uniq(S.recipes.map(function (r) { return String(r['Source'] || ''); })), L('Any source'), f.source);
    var tiles = h('div', { class: 'sections', role: 'group', 'aria-label': L('Sections') }, SECTIONS.map(function (x) {
      return h('button', { class: 'tile', type: 'button', 'data-key': x.key, 'aria-pressed': 'false', onclick: function () { f.section = f.section === x.key ? '' : x.key; fill(); } }, sectionArt(x, ''), h('span', {}, L(x.label)));
    }));
    function fill() {
      var words = fold(f.q).split(/\s+/).filter(Boolean), sec = null;
      SECTIONS.forEach(function (x) { if (x.key === f.section) sec = x; });
      [].forEach.call(tiles.children, function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-key') === f.section ? 'true' : 'false'); });
      var rows = S.recipes.filter(function (r) {
        if (f.menu && String(r['On the menu']).toLowerCase() !== 'yes') return false;
        if (sec && !sec.test(r)) return false;
        if (f.course && tagsOf(r['Course']).indexOf(f.course) < 0) return false;
        if (f.diet && tagsOf(r['Diet']).indexOf(f.diet) < 0) return false;
        if (f.source && String(r['Source']) !== f.source) return false;
        return words.every(function (w) { return r._hay.indexOf(w) >= 0; });
      }).sort(function (a, b) { return String(a._name).localeCompare(String(b._name), loc()); });
      count.textContent = F('{0} of {1} recipes', rows.length, S.recipes.length);
      list.replaceChildren.apply(list, rows.map(function (r) {
        var missing = num(r['Lines missing a cost']);
        var money = h('a', { class: 'money', href: costsHref(r['Recipe ID']), title: L('See the cost of each ingredient') },
          r._per != null ? [eur(r._per), h('small', {}, F('per {0}', one(r)))]
            : h('small', {}, r._cost != null ? F('{0} a batch', eur(r._cost)) : missing === 1 ? L('1 cost missing') : missing > 1 ? F('{0} costs missing', missing) : L('costs missing')));
        return h('li', {},
          h('span', {}, h('a', { class: 'dish', href: '#/r/' + encodeURIComponent(r['Recipe ID']) }, r._name), String(r['On the menu']).toLowerCase() === 'yes' ? h('span', { class: 'stamp' }, L('on the menu')) : null),
          h('span', { class: 'meta' }, [trTags(r['Course']), r['Cook / author'] || r['Source'], trTags(r['Diet'])].filter(Boolean).join(', ')),
          money);
      }));
      if (!rows.length) list.appendChild(h('li', {}, h('span', { class: 'meta' }, L('No recipe matches. Clear a filter or add the recipe.'))));
    }
    frame('recipes', [tiles, h('div', { class: 'row filters' }, q, h('label', {}, menu, ' ' + L('On the menu')), course, diet, source), count, list]);
    fill();
  }

  /* ---------- one recipe ---------- */
  var STATUS = { 'no cost': 'no price yet', 'unit not costable': 'unit needs a conversion', 'unit mismatch': 'recipe unit and buy unit differ' };
  function viewRecipe(id) {
    var r = recipe(id);
    if (!r) { lost(); return; }
    var ings = S.ingBy[id] || [], steps = S.stepBy[id] || [];
    var baseYield = num(r['Yield']), factor = 1;
    var yieldIn = h('input', { type: 'number', inputmode: 'decimal', enterkeyhint: 'done', min: '0', step: 'any', class: 'fill', 'aria-label': L('Yield wanted'), value: baseYield == null ? '' : baseYield });
    var times = h('span', {});
    var rows = ings.map(function (x) {
      var base = num(x['Quantity']), line = num(x['Line cost']);
      var input = base == null ? null : h('input', { type: 'number', inputmode: 'decimal', enterkeyhint: 'done', min: '0', step: 'any', class: 'qty', 'aria-label': F('Quantity of {0}', tr(x['Ingredient'])), value: base });
      var flag = line == null && STATUS[x['Cost status']];
      var link = line != null || flag ? h('a', { href: costsHref(id, x), title: L('See the cost of each ingredient') }) : null;
      var cost = h('td', { class: 'n' + (flag ? ' warn' : '') }, link);
      if (input) input.addEventListener('change', function () { var v = num(input.value); if (v != null && base > 0) setFactor(v / base, input); });
      return { x: x, base: base, line: line, input: input, cost: cost, link: link };
    });
    var receipt = h('section', { class: 'receipt' });
    function setFactor(f, from) {
      factor = f > 0 ? f : 1;
      rows.forEach(function (row) {
        if (row.input && row.input !== from) row.input.value = plain(row.base * factor, 3);
        if (row.link) row.link.textContent = row.line != null ? eur(row.line * factor) : L(STATUS[row.x['Cost status']] || '');
      });
      if (baseYield != null && from !== yieldIn) yieldIn.value = plain(baseYield * factor, 2);
      times.textContent = Math.abs(factor - 1) < 1e-9 ? L('Base recipe') : F('Scaled × {0}', fmt(factor, 2));
      drawReceipt();
    }
    yieldIn.addEventListener('change', function () { var v = num(yieldIn.value); if (v != null && baseYield > 0) setFactor(v / baseYield, yieldIn); });
    function drawReceipt() {
      var dl = h('dl', {}), kids = [h('h2', {}, L('Costing'))];
      if (r._cost == null) {
        kids.push(h('p', { class: 'warn' }, costsMissing(r['Recipe cost (€)']) + '. ' + L('No total until every quantified ingredient has a price.')));
        var miss = ings.filter(function (x) { return STATUS[x['Cost status']]; });
        if (miss.length) kids.push(h('ul', { class: 'missing' }, miss.map(function (x) { return h('li', {}, h('a', { href: costsHref(id, x) }, tr(x['Ingredient'])), ': ' + L(STATUS[x['Cost status']])); })));
      } else {
        dl.appendChild(h('dt', {}, L('This batch'))); dl.appendChild(h('dd', {}, eur(r._cost * factor)));
        if (r._per != null) {
          var unit = one(r);
          dl.appendChild(h('dt', { class: 'total' }, F('Cost per {0}', unit))); dl.appendChild(h('dd', { class: 'total' }, eur(r._per)));
          S.settings.gp.forEach(function (g) {
            dl.appendChild(h('dt', {}, F('Price at {0} GP', pct(g)))); dl.appendChild(h('dd', {}, eur(r._per / (1 - g) * (1 + S.settings.iva))));
          });
          kids.push(dl);
          var price = h('input', { type: 'number', inputmode: 'decimal', enterkeyhint: 'done', min: '0', step: 'any', class: 'fill', 'aria-label': L('Menu price') }), result = h('span', {});
          price.addEventListener('input', function () {
            var p = num(price.value); if (!p) { result.textContent = ''; return; }
            var net = p / (1 + S.settings.iva), g = (net - r._per) / net;
            result.textContent = ' ' + F('gives {0} GP', pct(g)); result.className = g >= S.settings.gp[0] ? 'good' : 'warn';
          });
          kids.push(h('p', { class: 'check' }, L('Menu price') + ' € ', price, result));
          kids.push(h('p', { class: 'sub' }, S.settings.iva ? F('Prices include IVA at {0}.', pct(S.settings.iva)) : L('Prices are ex IVA. Set the IVA rate on the Costs tab of the sheet to compare with menu prices.')));
          if (String(r['Yield basis'] || '').toLowerCase().indexOf('estimate') >= 0) kids.push(h('p', { class: 'sub warn' }, F('The yield is an estimate, so the cost per {0} is too.', unit)));
        } else { kids.push(dl); kids.push(h('p', { class: 'warn' }, L('Add a yield to see the cost per portion.'))); }
        var unq = num(r['Unquantified lines (not costed)']);
        if (unq) kids.push(h('p', { class: 'sub' }, unq === 1 ? L('1 ingredient has no quantity and is not in the total.') : F('{0} ingredients have no quantity and are not in the total.', unq)));
      }
      kids.push(h('p', { class: 'more' }, h('a', { href: costsHref(id) }, L('See and fill in the costs'))));
      receipt.replaceChildren.apply(receipt, kids);
    }
    var tags = h('dl', { class: 'tags' });
    [['Course', 'Course'], ['Technique', 'Technique'], ['In-service finish', 'Finish in service'], ['Diet', 'Diet'], ['Contains (allergens)', 'Contains'], ['Pork / alcohol', 'Also'], ['Minutes', 'Minutes']].forEach(function (p) {
      if (r[p[0]] !== '' && r[p[0]] != null) { tags.appendChild(h('dt', {}, L(p[1]))); tags.appendChild(h('dd', {}, trTags(r[p[0]]))); }
    });
    var del = h('button', { class: 'btn danger', type: 'button' }, L('Delete recipe')), armed = false;
    del.addEventListener('click', function () {
      if (!armed) { armed = true; del.textContent = F('Delete {0} for good?', r._name); return; }
      busy(true); call('deleteRecipe', { id: id }).then(function (j) { shape(j.data); busy(false); location.hash = '#/'; }).catch(function (e) { busy(false); del.textContent = e.message; });
    });
    var link = String(r['Source link'] || '');
    frame('recipes', [
      h('p', { class: 'sub back' }, h('a', { href: '#/' }, L('All recipes'))),
      r._sec ? sectionArt(r._sec, 'art') : null,
      h('h1', {}, r._name, String(r['On the menu']).toLowerCase() === 'yes' ? h('span', { class: 'stamp' }, L('on the menu')) : null),
      h('p', { class: 'sub' }, [r['Cook / author'], tr(r['Region']), r['Source']].filter(Boolean).join(', '), /^https:\/\//.test(link) ? [' ', h('a', { href: link, target: '_blank', rel: 'noopener' }, L('Original recipe'))] : null),
      tags,
      r['House notes'] ? h('p', { class: 'note' }, tr(r['House notes'])) : null,
      h('div', { class: 'row actions' }, h('a', { class: 'btn', href: '#/r/' + encodeURIComponent(id) + '/edit' }, L('Edit recipe')), h('button', { class: 'btn', type: 'button', onclick: function () { window.print(); } }, L('Print')), del),
      h('div', { class: 'cols' },
        h('section', {}, h('h2', {}, L('Ingredients')),
          h('p', { class: 'scale row' }, baseYield != null ? [L('Makes') + ' ', yieldIn, ' ' + tr(r['Yield unit'])] : L('No yield set.'), times, h('button', { class: 'btn small', type: 'button', onclick: function () { setFactor(1); } }, L('Back to base'))),
          h('p', { class: 'sub' }, L('Change the yield or any yellow quantity and the rest follows.')),
          ings.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, L('Ingredient')), h('th', { class: 'n' }, L('Quantity')), h('th', {}, L('Unit')), h('th', { class: 'n' }, h('a', { href: costsHref(id), title: L('See the cost of each ingredient') }, L('Cost'))))),
            h('tbody', {}, rows.map(function (row) {
              return h('tr', {}, h('td', {}, tr(row.x['Ingredient']), row.x['Note'] ? h('small', {}, tr(row.x['Note'])) : null), h('td', { class: 'n' }, row.input || ''), h('td', {}, tr(row.x['Unit'])), row.cost);
            })))) : h('p', { class: 'msg' }, L('No ingredients yet. Edit the recipe to add them.')),
          receipt),
        h('section', {}, h('h2', {}, L('Method')),
          steps.length ? h('ol', { class: 'steps' }, steps.map(function (s) { return h('li', {}, s['Title'] ? h('b', {}, tr(s['Title'])) : null, tr(s['Method'])); })) : h('p', { class: 'msg' }, L('No method yet. Edit the recipe to add it.'))))
    ]);
    setFactor(1);
  }

  /* ---------- edit a recipe ---------- */
  function datalist(id, values) { return h('datalist', { id: id }, values.map(function (v) { return h('option', { value: v }); })); }
  function viewEdit(id) {
    var r = id ? recipe(id) : null;
    if (id && !r) { location.hash = '#/'; return; }
    r = r || { 'On the menu': 'no', 'Yield unit': 'portions', 'Source': '' };
    var fields = {};
    function field(name, label, type, hint) {
      var asIs = type === 'number' || name === 'House notes'; // everything else is names and tags, not prose: no autocorrect
      var inp = h('input', { type: type || 'text', inputmode: type === 'number' ? 'decimal' : null, autocorrect: asIs ? null : 'off', spellcheck: asIs ? null : 'false', value: r[name] == null ? '' : r[name], step: type === 'number' ? 'any' : null, placeholder: hint ? L(hint) : null, list: LISTS[name] || null });
      fields[name] = inp; return h('div', {}, h('label', {}, L(label), inp));
    }
    var allIng = [].concat.apply([], Object.keys(S.ingBy).map(function (k) { return S.ingBy[k]; }));
    // Tick boxes for a tag field. A remark in brackets already on a tag stays with it when the recipe is saved.
    function ticks(name, label) {
      var v = VOCAB[name], have = {}, opts = v.tags.slice(), boxes = [];
      tagParts(r[name]).forEach(function (t) { have[t.tag] = t.rest || ''; });
      S.recipes.forEach(function (x) { tagsOf(x[name]).forEach(function (t) { if (opts.indexOf(t) < 0) opts.push(t); }); });
      var set = h('fieldset', { class: 'ticks' }, h('legend', {}, L(label)), opts.map(function (t) {
        var box = h('input', { type: 'checkbox', checked: Object.prototype.hasOwnProperty.call(have, t) });
        boxes.push({ tag: t, box: box });
        return h('label', {}, box, ' ' + tr(t), have[t] ? h('small', {}, ' ' + trTags(have[t])) : null);
      }));
      fields[name] = { get value() { return boxes.filter(function (b) { return b.box.checked; }).map(function (b) { return b.tag + (have[b.tag] ? (have[b.tag].charAt(0) === '?' ? '' : ' ') + have[b.tag] : ''); }).join(v.sep); }, focus: function () { boxes[0].box.focus(); } };
      return set;
    }
    function choice(name, label, options) {
      var cur = String(r[name] == null ? '' : r[name]), opts = options.slice();
      if (cur && opts.indexOf(cur) < 0) opts.push(cur);
      var sel = h('select', {}, h('option', { value: '' }, ''), opts.map(function (o) { var el = h('option', { value: o }, tr(o)); if (o === cur) el.selected = true; return el; }));
      fields[name] = sel; return h('div', {}, h('label', {}, L(label), sel));
    }
    var LISTS = { 'Source': 'dl-source' };
    var menu = h('input', { type: 'checkbox', checked: String(r['On the menu']).toLowerCase() === 'yes' });
    function editorRow(cells, body) {
      var tr = h('tr', {}, cells.map(function (c) { return h('td', {}, c); }), h('td', { class: 'tools' },
        h('button', { class: 'btn small', type: 'button', title: L('Move up'), 'aria-label': L('Move up'), onclick: function () { if (tr.previousElementSibling) body.insertBefore(tr, tr.previousElementSibling); } }, '↑'), ' ',
        h('button', { class: 'btn small', type: 'button', title: L('Move down'), 'aria-label': L('Move down'), onclick: function () { if (tr.nextElementSibling) body.insertBefore(tr.nextElementSibling, tr); } }, '↓'), ' ',
        h('button', { class: 'btn small danger', type: 'button', title: L('Remove'), 'aria-label': L('Remove'), onclick: function () { tr.remove(); } }, '✕')));
      body.appendChild(tr); return tr;
    }
    var ingBody = h('tbody', {}), stepBody = h('tbody', {});
    function addIng(x) {
      x = x || {};
      editorRow([h('input', { type: 'text', autocorrect: 'off', spellcheck: 'false', value: x['Ingredient'] || '', list: 'dl-ing', placeholder: L('Ingredient'), 'aria-label': L('Ingredient') }), h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', value: x['Quantity'] == null ? '' : x['Quantity'], placeholder: L('Quantity'), 'aria-label': L('Quantity') }),
        h('input', { type: 'text', autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false', value: x['Unit'] || '', list: 'dl-unit', placeholder: L('Unit'), 'aria-label': L('Unit') }), h('input', { type: 'text', value: x['Note'] || '', placeholder: L('Note'), 'aria-label': L('Note') })], ingBody);
    }
    function addStep(s) {
      s = s || {};
      editorRow([h('input', { type: 'text', value: s['Title'] || '', placeholder: L('Step title'), 'aria-label': L('Step title') }), h('textarea', { placeholder: L('What to do'), 'aria-label': L('What to do') }, String(s['Method'] || ''))], stepBody);
    }
    (id ? (S.ingBy[id] || []) : []).forEach(addIng); (id ? (S.stepBy[id] || []) : []).forEach(addStep);
    if (!id) { addIng(); addIng(); addIng(); addStep(); }
    var msg = h('p', { class: 'msg warn', role: 'alert' });
    var save = h('button', { class: 'btn primary', type: 'submit' }, L('Save recipe'));
    var form = h('form', { class: 'edit', onsubmit: function (e) {
      e.preventDefault(); msg.textContent = '';
      var out = { 'On the menu': menu.checked ? 'yes' : 'no' };
      Object.keys(fields).forEach(function (k) { out[k] = fields[k].value; });
      if (!String(out['Dish']).trim()) { msg.textContent = L('Give the recipe a name before saving.'); fields['Dish'].focus(); return; }
      var ingredients = [].map.call(ingBody.children, function (tr) { var i = tr.querySelectorAll('input'); return tidy({ name: i[0].value, qty: i[1].value, unit: i[2].value, note: i[3].value }); });
      var steps = [].map.call(stepBody.children, function (tr) { return { title: tr.querySelector('input').value, text: tr.querySelector('textarea').value }; });
      busy(true); save.disabled = true;
      call('saveRecipe', { recipe: { id: id || '', fields: out, ingredients: ingredients, steps: steps } }).then(function (j) {
        shape(j.data); busy(false); location.hash = '#/r/' + encodeURIComponent(j.id);
      }).catch(function (err) { busy(false); save.disabled = false; msg.textContent = err.message; });
    } },
      h('p', { class: 'sub back' }, h('a', { href: id ? '#/r/' + encodeURIComponent(id) : '#/' }, id ? L('Back to the recipe') : L('All recipes'))),
      h('h1', {}, id ? F('Edit {0}', r['Dish']) : L('Add a recipe')),
      h('p', { class: 'sub' }, L('You are editing the text as it is written in the sheet. The other language comes from the Translations tab; text with no entry there shows as written.')),
      h('div', { class: 'grid' }, field('Dish', 'Name'), field('Source', 'Source', 'text', 'O Palmeiral, a friend, a book'), field('Cook / author', 'Cook or author'), field('Region', 'Region'),
        field('Minutes', 'Minutes', 'number'), field('Yield', 'Yield', 'number'), choice('Yield unit', 'Yield unit', ['portions', 'pieces', 'slices'])),
      h('label', {}, menu, ' ' + L('On the menu')),
      ticks('Course', 'Course'), ticks('Technique', 'Technique'), ticks('In-service finish', 'Finish in service'),
      ticks('Diet', 'Diet'), ticks('Contains (allergens)', 'Contains (allergens)'), ticks('Pork / alcohol', 'Pork or alcohol'),
      field('House notes', 'House notes'),
      h('h2', {}, L('Ingredients')),
      h('table', { class: 'editor ings' }, h('thead', {}, h('tr', {}, h('th', {}, L('Ingredient')), h('th', {}, L('Quantity')), h('th', {}, L('Unit')), h('th', {}, L('Note')), h('th', {}))), ingBody),
      h('p', {}, h('button', { class: 'btn small', type: 'button', onclick: function () { addIng(); } }, L('Add an ingredient'))),
      h('p', { class: 'sub' }, L('Use g, kg, ml or L where you can: those cost without a conversion. Leave the quantity empty for "to taste".')),
      h('h2', {}, L('Method')),
      h('table', { class: 'editor steps' }, h('thead', {}, h('tr', {}, h('th', {}, L('Step title')), h('th', {}, L('What to do')), h('th', {}))), stepBody),
      h('p', {}, h('button', { class: 'btn small', type: 'button', onclick: function () { addStep(); } }, L('Add a step'))),
      h('div', { class: 'row' }, save, msg),
      datalist('dl-ing', uniqNames(allIng.map(function (x) { return tr(x['Ingredient']); }))),
      datalist('dl-unit', uniq(allIng.map(function (x) { return String(x['Unit'] || ''); }))),
      datalist('dl-source', uniq(S.recipes.map(function (x) { return String(x['Source'] || ''); }))));
    frame('recipes', form);
  }

  /* ---------- the cost of each ingredient in one recipe ---------- */
  function costsHref(id, x) { return '#/r/' + encodeURIComponent(id) + '/costs' + (x ? '/' + encodeURIComponent(x['Order']) : ''); }
  // The row on the Costs tab that a cost item name points at, if there is one.
  function costRow(name) {
    var k = String(name || '').trim().toLowerCase(); if (!k) return null;
    for (var i = 0; i < S.costs.length; i++) if (S.costs[i].item.trim().toLowerCase() === k) return S.costs[i];
    return null;
  }
  function unitWord(u) { return u === 'each' ? L('each') : u; }
  function unitSel(v) { var s = h('select', { 'aria-label': L('Buy unit') }); ['', 'kg', 'L', 'each'].forEach(function (u) { var o = h('option', { value: u }, L(u || 'none')); if (u === v) o.selected = true; s.appendChild(o); }); return s; }
  function viewRecipeCosts(id, focus) {
    if (!recipe(id)) { lost(); return; }
    var draft = {}; // what has been typed and not saved, by cost item, so that saving one line does not wipe the others
    var body = h('tbody', {}), foot = h('tfoot', {}), summary = h('p', { class: 'count' }), msg = h('p', { class: 'msg', role: 'status' });
    function say(text, bad) { msg.textContent = text; msg.className = 'msg ' + (bad ? 'warn' : 'good'); if (!bad) fade(msg, text); }
    // go.order: the line to land on when the view opens. go.after: the line just saved, so the next one with no price gets the cursor.
    function draw(go) {
      var r = recipe(id), ings = S.ingBy[id] || [], seen = {}, target = null, total = 0, costed = 0, quantified = 0;
      var trs = ings.map(function (x, i) {
        var item = String(x['Cost item'] || '').trim(), key = item.toLowerCase(), c = costRow(item);
        var status = String(x['Cost status'] || ''), line = num(x['Line cost']), need = String(x['Costing unit'] || '');
        var qty = num(x['Quantity']), cq = num(x['Costing qty']);
        if (status && status !== 'unquantified') quantified++;
        if (line != null) { costed++; total += line; }
        var why = line != null ? '' : status === 'unquantified' ? L('no quantity: not in the total')
          : status === 'unit mismatch' && c ? F('priced per {0}, measured here in {1}: needs a conversion', unitWord(c.unit), unitWord(need))
          : status === 'unit not costable' ? F('the unit "{0}" needs a conversion', tr(x['Unit']))
          : status === 'no cost' && c && c.unit && need && c.unit !== need ? F('no price yet; listed per {0}, measured here in {1}', unitWord(c.unit), unitWord(need))
          : L(STATUS[status] || '');
        var cells = [
          h('td', {}, tr(x['Ingredient']), x['Note'] ? h('small', {}, tr(x['Note'])) : null),
          h('td', { class: 'n' }, qty == null ? '' : fmt(qty) + ' ' + tr(x['Unit']), cq != null && need && cq !== qty ? h('small', {}, '= ' + fmt(cq, 3) + ' ' + unitWord(need)) : null),
          h('td', { 'data-label': L('Costed as') }, tr(item), h('small', {}, c ? [c.supplier, c.date].filter(Boolean).join(', ') : L('not in the costs list yet')))
        ];
        var figure = h('td', { class: 'n' + (line == null && why ? ' warn' : '') }, line != null ? eur(line) : why);
        if (!key || seen[key]) { // the same cost item further up this recipe: its price is typed there
          cells.push(h('td', {}, c && c.unit ? unitWord(c.unit) : ''), h('td', { class: 'n' }, c && c.cost != null ? eur(c.cost) : ''), figure, h('td', {}, key ? h('small', {}, L('priced above')) : null));
          return h('tr', {}, cells);
        }
        seen[key] = 1;
        var d = draft[key];
        var unit = unitSel(d ? d.unit : c && c.unit ? c.unit : need);
        var price = h('input', { type: 'number', inputmode: 'decimal', enterkeyhint: 'done', step: 'any', min: '0', class: 'fill', value: d ? d.cost : c && c.cost != null ? c.cost : '', placeholder: L('€ per unit'), 'aria-label': F('Price of {0}', tr(item)) });
        var save = h('button', { class: 'btn small', type: 'button', disabled: !d }, L('Save'));
        function typed() { draft[key] = { unit: unit.value, cost: price.value }; save.disabled = false; }
        function send() {
          var p = String(price.value).trim(), u = unit.value;
          if (p === '' && !(c && c.cost != null)) { say(L('Enter a price first.'), true); price.focus(); return; }
          if (p !== '' && !u) { say(L('Choose a buy unit: kg, L or each.'), true); unit.focus(); return; }
          busy(true);
          // Supplier, date and notes go back as they are: the script rewrites the whole cost row.
          call('saveCost', { cost: { item: c ? c.item : item, unit: u, cost: p, supplier: c ? c.supplier : '', date: c ? c.date : '', notes: c ? c.notes : '' } })
            .then(function (j) { delete draft[key]; shape(j.data); busy(false); draw({ after: i }); say(F('Saved: {0}.', tr(item))); })
            .catch(function (e) { busy(false); say(e.message, true); });
        }
        unit.addEventListener('input', typed); price.addEventListener('input', typed); save.addEventListener('click', send);
        price.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); send(); } });
        if (!target && go.order != null && String(x['Order']) === String(go.order)) target = price;
        if (!target && go.after != null && i > go.after && status === 'no cost') target = price;
        cells.push(h('td', {}, unit), h('td', { class: 'n' }, price), figure, h('td', {}, save));
        return h('tr', {}, cells);
      });
      body.replaceChildren.apply(body, trs);
      var left = quantified - costed;
      var totals = [h('tr', {}, h('td', { colspan: '5' }, !left ? L('This batch') : left === 1 ? L('Costed so far (1 line still without a cost)') : F('Costed so far ({0} lines still without a cost)', left)), h('td', { class: 'n' }, eur(total)), h('td', {}))];
      if (!left && r._per != null) totals.push(h('tr', {}, h('td', { colspan: '5' }, F('Cost per {0}', one(r))), h('td', { class: 'n' }, eur(r._per)), h('td', {})));
      foot.replaceChildren.apply(foot, quantified ? totals : []);
      summary.textContent = !quantified ? L('No line has a quantity yet, so there is nothing to cost.') : !left ? L('Every quantified line has a cost.') : F('{0} of {1} quantified lines have a cost.', costed, quantified);
      if (target) { target.focus(); if (go.order != null && target.scrollIntoView) target.scrollIntoView({ block: 'center' }); }
    }
    frame('recipes', [
      h('p', { class: 'sub back' }, h('a', { href: '#/r/' + encodeURIComponent(id) }, L('Back to the recipe')), ' · ', h('a', { href: '#/' }, L('All recipes'))),
      h('h1', {}, F('Costs for {0}', recipe(id)._name)),
      h('p', { class: 'sub' }, L('The cost of each ingredient line. Type a missing price and save it here.')),
      summary, msg,
      h('div', { class: 'scroll' }, h('table', { class: 'costs' }, h('thead', {}, h('tr', {}, h('th', {}, L('Ingredient')), h('th', { class: 'n' }, L('Quantity')), h('th', {}, L('Costed as')), h('th', {}, L('Buy unit')), h('th', { class: 'n' }, L('€ per unit')), h('th', { class: 'n' }, L('Line cost')), h('th', {}))), body, foot)),
      h('p', { class: 'sub' }, L('A price saved here goes to the ingredient costs list and applies to every recipe that uses the ingredient. Prices are per buy unit, ex IVA.')),
      h('p', { class: 'sub' }, L('Units that need a conversion are set on the Conversions tab of the sheet.'))
    ]);
    draw({ order: focus });
  }

  /* ---------- ingredient costs ---------- */
  function viewCosts() {
    var known = {}; S.costs.forEach(function (c) { known[c.item.toLowerCase()] = 1; });
    var allIng = [].concat.apply([], Object.keys(S.ingBy).map(function (k) { return S.ingBy[k]; }));
    var orphan = uniq(allIng.map(function (x) { return String(x['Cost item'] || ''); }).filter(function (n) { return n && !known[n.toLowerCase()]; }));
    var q = h('input', { type: 'search', enterkeyhint: 'search', autocorrect: 'off', spellcheck: 'false', placeholder: L('Search ingredients or suppliers'), 'aria-label': L('Search costs'), oninput: fill, onkeydown: hideKeys });
    var only = h('input', { type: 'checkbox', onchange: fill });
    var body = h('tbody', {}), count = h('p', { class: 'count' }), msg = h('p', { class: 'msg warn', role: 'alert' });
    function row(c, isNew) {
      var name = isNew ? h('input', { type: 'text', autocorrect: 'off', spellcheck: 'false', list: 'dl-orphan', placeholder: L('New ingredient'), 'aria-label': L('Ingredient') }) : null;
      var unit = unitSel(c.unit), cost = h('input', { type: 'number', inputmode: 'decimal', step: 'any', min: '0', class: 'fill', value: c.cost == null ? '' : c.cost, placeholder: L('€ per unit'), 'aria-label': L('Cost per buy unit') });
      var sup = h('input', { type: 'text', value: c.supplier, placeholder: L('Supplier'), 'aria-label': L('Supplier') }), date = h('input', { type: 'date', value: /^\d{4}-\d\d-\d\d$/.test(c.date) ? c.date : '', 'aria-label': L('Invoice date') }), notes = h('input', { type: 'text', value: c.notes, placeholder: L('Notes'), 'aria-label': L('Notes') });
      var save = h('button', { class: 'btn small', type: 'button', disabled: !isNew }, isNew ? L('Add') : L('Save'));
      [unit, cost, sup, date, notes].forEach(function (el) { el.addEventListener('input', function () { save.disabled = false; }); });
      save.addEventListener('click', function () {
        var item = isNew ? name.value.trim() : c.item; msg.textContent = ''; msg.className = 'msg warn';
        if (!item) { msg.textContent = L('Name the ingredient first.'); name.focus(); return; }
        busy(true);
        call('saveCost', { cost: { item: item, unit: unit.value, cost: cost.value, supplier: sup.value, date: date.value, notes: notes.value } })
          .then(function (j) {
            shape(j.data); busy(false);
            if (isNew) { viewCosts(); return; } // a new row changes the note at the top as well
            fill(); msg.className = 'msg good'; msg.textContent = F('Saved: {0}.', tr(item)); fade(msg, msg.textContent); // same place in the list, same search
          }).catch(function (e) { busy(false); msg.className = 'msg warn'; msg.textContent = e.message; });
      });
      [cost, sup, notes].forEach(function (el) { el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !save.disabled) { e.preventDefault(); save.click(); } }); });
      // bare: nothing but a price to show, so on a phone the card stays short until it is being filled in
      return h('tr', { class: c.supplier || c.date || c.notes ? null : 'bare' }, h('td', {}, isNew ? name : tr(c.item), !isNew && c.lines ? h('small', {}, c.lines === 1 ? L('1 recipe line') : F('{0} recipe lines', c.lines)) : null), h('td', {}, unit), h('td', { class: 'n' }, cost), h('td', {}, sup), h('td', { 'data-label': L('Invoice date') }, date), h('td', {}, notes), h('td', {}, save));
    }
    function fill() {
      var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      var rows = S.costs.filter(function (c) {
        if (only.checked && c.cost != null) return false;
        var hay = (c.item + ' ' + tr(c.item, 'en') + ' ' + tr(c.item, 'pt') + ' ' + c.supplier + ' ' + c.notes).toLowerCase();
        return words.every(function (w) { return hay.indexOf(w) >= 0; });
      });
      var priced = S.costs.filter(function (c) { return c.cost != null; }).length;
      count.textContent = F('{0} shown. {1} of {2} ingredients have a price.', rows.length, priced, S.costs.length);
      body.replaceChildren.apply(body, [row({ item: '', unit: 'kg', cost: null, supplier: '', date: '', notes: '' }, true)].concat(rows.map(function (c) { return row(c, false); })));
    }
    frame('costs', [h('h1', {}, L('Ingredient costs')),
      h('p', { class: 'sub' }, L('Cost per buy unit, ex IVA. A recipe totals only when every quantified ingredient has a price here.')),
      orphan.length ? h('p', { class: 'note' }, (orphan.length === 1 ? L('1 ingredient used in recipes has no row here yet') : F('{0} ingredients used in recipes have no row here yet', orphan.length)) + ': ' + orphan.slice(0, 12).map(function (n) { return tr(n); }).join(', ') + (orphan.length > 12 ? ' ' + L('and more') : '') + '. ' + L('Add them with the first row of the table.')) : null,
      h('div', { class: 'row filters' }, q, h('label', {}, only, ' ' + L('No price yet'))), count, msg,
      h('div', { class: 'scroll' }, h('table', { class: 'prices' }, h('thead', {}, h('tr', {}, h('th', {}, L('Ingredient')), h('th', {}, L('Buy unit')), h('th', { class: 'n' }, L('€ per unit')), h('th', {}, L('Supplier')), h('th', {}, L('Invoice date')), h('th', {}, L('Notes')), h('th', {}))), body)),
      h('p', { class: 'sub' }, L('Unit conversions, merged ingredient names and translations are kept on the Conversions, Names and Translations tabs of the sheet.')),
      datalist('dl-orphan', orphan)]);
    fill();
  }

  /* ---------- routing ---------- */
  function render() {
    if (!API) { viewSetup(); return; }
    if (!S.token) { viewLogin(); return; }
    if (!S.data) { load().catch(function (e) { if (S.token) app.replaceChildren(h('main', {}, h('h1', {}, L('The cookbook did not open')), h('p', { class: 'warn' }, e.message), h('p', {}, h('button', { class: 'btn', type: 'button', onclick: render }, L('Try again'))))); }); return; }
    var parts = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
    if (parts[0] === 'costs') viewCosts();
    else if (parts[0] === 'new') viewEdit(null);
    else if (parts[0] === 'r' && parts[1] && parts[2] === 'edit') viewEdit(parts[1]);
    else if (parts[0] === 'r' && parts[1] && parts[2] === 'costs') viewRecipeCosts(parts[1], parts[3]);
    else if (parts[0] === 'r' && parts[1]) viewRecipe(parts[1]);
    else viewList();
  }
  window.addEventListener('hashchange', render);
  // iOS Safari shows :active (the press feedback) only once something listens for touches.
  if (document.addEventListener) document.addEventListener('touchstart', function () {}, { passive: true });
  render();
})();
