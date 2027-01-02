// The not-found page in the language the cookbook was last used in. Absolute paths throughout:
// this page is served at whatever address was asked for.
(function () {
  'use strict';
  var pt = false;
  try { pt = localStorage.getItem('cb_lang') === 'pt'; } catch (e) {}
  if (!pt || !window.COOKBOOK_PT) return;
  document.documentElement.lang = 'pt';
  ['t', 'b'].forEach(function (id) {
    var el = document.getElementById(id), s = el.textContent;
    if (Object.prototype.hasOwnProperty.call(window.COOKBOOK_PT, s)) el.textContent = window.COOKBOOK_PT[s];
  });
})();
