/* Amari ENTER gate — boot flag. Runs synchronously in <head> (CSP forbids inline scripts).
   The gate is OFF unless the page opts in with <meta name="amari-gate" content="on">
   (typographic gate, no art: it needs no image assets), or a reviewer adds ?amari-gate-preview to the URL. Deep links (#music) and revisits
   in the same tab go straight to the site. Without JS the gate never appears. */
(function () {
  try {
    var d = document.documentElement;
    var m = document.querySelector('meta[name="amari-gate"]');
    var on = (m && m.content === 'on') || /[?&]amari-gate-preview\b/.test(location.search);
    if (!on) return;
    var seen = false;
    try { seen = sessionStorage.getItem('amariEntered') === '1'; } catch (e) {}
    if (location.hash.length > 1 || seen) return;
    d.classList.add('amari-gate-on');
  } catch (e) {}
})();
