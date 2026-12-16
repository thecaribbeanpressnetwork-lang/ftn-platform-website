/* Optional Spotify playback + "use this song" share box.
   Play buttons with data-spotify open the official Spotify embed in one dock, so plays count as Spotify streams.
   Tracks with no verified Spotify ID (ELEVATE) fall through to the on-site player. No autoplay; nothing is stored. */
(function () {
  var JA = document.documentElement.lang === 'ja';
  function T(en, ja) { return JA ? ja : en; }
  'use strict';
  var ALBUM = '7DIbhS2oVbF26JjpXGnHsN';
  var dock = document.getElementById('spDock'), frame = document.getElementById('spFrame');
  function open(kind, id) {
    if (!dock || !frame) return false;
    var a = document.getElementById('upAudio'); if (a && !a.paused) a.pause();
    frame.src = 'https://open.spotify.com/embed/' + kind + '/' + id + '?utm_source=generator&theme=0';
    dock.hidden = false; document.body.classList.add('has-sp-dock');
    return true;
  }
  function track(n, d) { try { if (window.FTN && FTN.Analytics) FTN.Analytics.track(n, d); } catch (e) {} }
  document.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('.sp-dock__x');
    if (x) { frame.src = 'about:blank'; dock.hidden = true; document.body.classList.remove('has-sp-dock'); return; }
    if(window.amariRibbonReady && !e.target.closest('[data-open-spotify]')) return;
    var alb = e.target.closest && e.target.closest('.u-play-album,[data-open-spotify]');
    if (alb && open('album', ALBUM)) { e.preventDefault(); e.stopImmediatePropagation(); track('spotify_embed_open', { target: 'album' }); return; }
    var b = e.target.closest && e.target.closest('.u-play[data-spotify]');
    if (b && b.dataset.spotify && open('track', b.dataset.spotify)) { e.preventDefault(); e.stopImmediatePropagation(); track('spotify_embed_open', { track: b.dataset.track }); }
  }, true);

  /* Share box */
  var dlg = document.getElementById('uShare'), cur = { title: '', url: '' };
  function say(t) { var m = document.getElementById('usMsg'); if (m) m.textContent = t; }
  function copy(then) {
    var done = function () { say(T('Link copied. ', 'リンクをコピーしました。') + (then || '')); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cur.url).then(done, function () { say(T('Copy this link: ', 'このリンクをコピーしてください：') + cur.url); });
    else say(T('Copy this link: ', 'このリンクをコピーしてください：') + cur.url);
  }
  document.addEventListener('click', function (e) {
    var sb = e.target.closest && e.target.closest('.u-share');
    if (sb && dlg) {
      cur = { title: sb.dataset.title, url: sb.dataset.url };
      document.getElementById('usT').textContent = 'Use "' + cur.title + '" in your post';
      document.getElementById('usS').textContent = T('The link goes to the song on Spotify, so every play counts.', 'このリンクはSpotifyの曲に移動するので、再生はすべてカウントされます。');
      say(''); var n = dlg.querySelector('[data-share=native]'); if (n) n.hidden = !navigator.share;
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      track('share_open', { track: cur.title }); return;
    }
    var a = e.target.closest && e.target.closest('[data-share]'); if (!a) return;
    var k = a.dataset.share; track('share_' + k, { track: cur.title });
    if (k === 'native') navigator.share({ title: cur.title + ' · Amari Inniss', text: cur.title + ' by Amari Inniss', url: cur.url }).catch(function () {});
    else if (k === 'facebook') window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(cur.url), '_blank', 'noopener');
    else if (k === 'tiktok') { copy(T('Paste it in your TikTok caption.', 'TikTokのキャプションに貼り付けてください。')); window.open('https://www.tiktok.com/upload', '_blank', 'noopener'); }
    else if (k === 'instagram') { copy(T('Paste it in your Instagram story link sticker.', 'Instagramストーリーのリンクスタンプに貼り付けてください。')); window.open('https://www.instagram.com/', '_blank', 'noopener'); }
    else if (k === 'copy') copy();
  });

  /* Back arrow: real history when it stays on the site, else the parent page. */
  var back = document.querySelector('.u-back');
  if (back) {
    var path = location.pathname.replace(/\/+$/, '');
    if (path === '/amari-inniss' || path === '/amari-inniss/index.html') back.hidden = true;
    else {
      var parts = path.split('/'); parts.pop(); back.href = parts.join('/') + '/';
      back.addEventListener('click', function (e) {
        if (history.length > 1 && document.referrer && document.referrer.indexOf(location.origin + '/amari-inniss') === 0) { e.preventDefault(); history.back(); }
      });
    }
  }
})();
