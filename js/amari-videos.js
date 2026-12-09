(() => {
  // Click-to-play YouTube: no iframe (and no third-party request except the poster image) until the visitor clicks. Never autoplays.
  // Completion is detected from the player's own state messages (enablejsapi=1 + postMessage), with no extra third-party script.
  var YT = 'https://www.youtube-nocookie.com';
  var registry = null;
  function lang() { return document.documentElement.lang === 'ja' ? 'ja' : 'en'; }
  function loadRegistry() {
    if (registry) return registry;
    registry = fetch('/assets/amari-inniss/videos.json', { credentials: 'omit' }).then(function (r) { return r.json(); }).then(function (d) {
      var m = {}; [].concat(d.videos, d.japan, d.shared).forEach(function (v) { m[v.id] = v; }); return m;
    }).catch(function () { return {}; });
    return registry;
  }
  function src(id) { return YT + '/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin); }
  function listen(f) { f.addEventListener('load', function () { try { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); } catch (e) {} }); }
  function play(btn) {
    var id = btn.getAttribute('data-yt');
    if (!id || btn.dataset.loaded) return;
    btn.dataset.loaded = '1';
    // Pause any site audio so two things never play at once.
    document.querySelectorAll('audio').forEach(function (a) { try { a.pause(); } catch (e) {} });
    var f = document.createElement('iframe');
    f.src = src(id);
    f.title = btn.getAttribute('aria-label') || 'Video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.className = 'vid__frame';
    f.setAttribute('data-yt', id);
    f.setAttribute('data-rel', btn.getAttribute('data-rel') || '');
    f.setAttribute('data-world', btn.getAttribute('data-world') || '');
    listen(f);
    btn.replaceWith(f);
    try { if (window.FTN && FTN.Analytics) FTN.Analytics.track('video_open', { destination: 'embed', campaign: window.AmariSrc }); } catch (e) {}
  }
  function worldName(w) { var li = document.querySelector('#vidWorlds li[data-world="' + w + '"]'); return li ? li.textContent : ''; }
  function endPanel(f) {
    var art = f.closest('.vid'); if (!art || art.querySelector('.vid__end')) return;
    var tpl = document.getElementById('vidEnd'); if (!tpl) return;
    var node = tpl.content.firstElementChild.cloneNode(true);
    var rel = (f.getAttribute('data-rel') || '').split(',').filter(Boolean);
    var box = node.querySelector('.vid__end-rel');
    loadRegistry().then(function (map) {
      rel.forEach(function (id) {
        var v = map[id]; if (!v) return;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'vid__rel'; b.setAttribute('data-yt', id);
        var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.width = 160; im.height = 90; im.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
        var sp = document.createElement('span'); sp.textContent = v.title; b.appendChild(im); b.appendChild(sp); box.appendChild(b);
      });
      if (!box.children.length) box.remove();
    });
    var w = f.getAttribute('data-world'), a = node.querySelector('[data-world-link]');
    if (a && w) { a.href = '/amari-inniss/' + (lang() === 'ja' ? 'ja/' : '') + 'worlds/' + w + '/'; var n = worldName(w); if (n) a.textContent = a.textContent.replace(/[：:].*$/, '') + (lang() === 'ja' ? '：' : ': ') + n; }
    f.insertAdjacentElement('afterend', node);
    try { if (window.FTN && FTN.Analytics) FTN.Analytics.track('video_open', { destination: 'completed', campaign: window.AmariSrc }); } catch (e) {}
  }
  window.addEventListener('message', function (e) {
    if (e.origin !== YT) return;
    var d = e.data; if (typeof d === 'string') { try { d = JSON.parse(d); } catch (x) { return; } }
    if (!d) return;
    var ended = (d.event === 'onStateChange' && d.info === 0) || (d.event === 'infoDelivery' && d.info && d.info.playerState === 0);
    if (!ended) return;
    var frames = document.querySelectorAll('iframe.vid__frame');
    for (var i = 0; i < frames.length; i++) if (frames[i].contentWindow === e.source) { endPanel(frames[i]); break; }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.vid__play');
    if (b) { e.preventDefault(); play(b); return; }
    var r = e.target.closest && e.target.closest('.vid__rel');
    if (r) {
      e.preventDefault();
      var art = r.closest('.vid'), f = art && art.querySelector('iframe.vid__frame'), id = r.getAttribute('data-yt');
      if (!f) return;
      loadRegistry().then(function (map) {
        var v = map[id] || {};
        f.setAttribute('data-yt', id); f.title = v.title || f.title; f.src = src(id);
        var h = art.querySelector('.vid__meta h3'); if (h) h.textContent = v.title || h.textContent;
        var l = art.querySelector('.vid__yt'); if (l) l.href = 'https://www.youtube.com/watch?v=' + encodeURIComponent(id);
        var p = art.querySelector('.vid__end'); if (p) p.remove();
      });
      try { if (window.FTN && FTN.Analytics) FTN.Analytics.track('video_open', { destination: 'related', campaign: window.AmariSrc }); } catch (x) {}
    }
  });
})();
