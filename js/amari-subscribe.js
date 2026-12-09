(() => {
  // Campaign source: ?src=whatsapp etc. Kept in memory for this page only. Nothing is persisted and nothing personal is collected.
  var OK = ['whatsapp', 'tiktok', 'instagram', 'facebook', 'website', 'japan', 'rightdey', 'elevate', 'email', 'qr', 'press', 'youtube', 'share', 'copy', 'link'];
  var q = ''; try { q = (new URLSearchParams(location.search).get('src') || '').toLowerCase(); } catch (e) {}
  window.AmariSrc = OK.indexOf(q) > -1 ? q : '';
  function track(n, d) { try { if (window.FTN && FTN.Analytics) FTN.Analytics.track(n, d); } catch (e) {} }
  var land = document.body.getAttribute('data-landing');
  if (land) track('landing_view', { destination: land, campaign: window.AmariSrc });
  document.querySelectorAll('.u-sharebar').forEach(function (bar) {
    var url = bar.getAttribute('data-url');
    var st = bar.querySelector('[data-share-status]');
    var withSrc = function (s) { return url + (url.indexOf('?') > -1 ? '&' : '?') + 'src=' + s; };
    var nb = bar.querySelector('[data-share="native"]');
    if (nb && navigator.share) { nb.hidden = false; nb.addEventListener('click', function () { track('share_click', { destination: 'native', campaign: window.AmariSrc }); navigator.share({ title: document.title, url: withSrc('share') }).catch(function () {}); }); }
    var cb = bar.querySelector('[data-share="copy"]');
    if (cb) cb.addEventListener('click', function () {
      track('share_click', { destination: 'copy', campaign: window.AmariSrc });
      var done = function () { if (st) st.textContent = bar.getAttribute('data-copied') || 'Copied'; var old = cb.textContent; cb.textContent = bar.getAttribute('data-copied') || old; setTimeout(function () { cb.textContent = old; }, 2200); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(withSrc('copy')).then(done, function () { window.prompt('', withSrc('copy')); });
      else window.prompt('', withSrc('copy'));
    });
  });
})();
