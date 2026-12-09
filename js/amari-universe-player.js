/* Shared Amari player for realm, music, track, videos and about pages.
   - One <audio> element lives outside <main>, so in-site navigation (soft navigation below) never interrupts playback.
   - Plays only FTN-hosted files listed in assets/amari-inniss/catalogue.json (public-current recordings).
   - No autoplay: audio starts only from a user press. Last track/position is remembered per tab (sessionStorage), paused. */
(function () {
  var JA = document.documentElement.lang === 'ja';
  function T(en, ja) { return JA ? ja : en; }
  'use strict';
  var audio = document.getElementById('upAudio');
  var bar = document.getElementById('uPlayer');
  if (!audio || !bar) return;
  var $ = function (id) { return document.getElementById(id); };
  var rep = $('upRepeat'), shr = $('upShare'), art = $('upArt'), title = $('upTitle'), sub = $('upSub'), playBtn = $('upPlay'), prev = $('upPrev'), next = $('upNext'), seek = $('upSeek'), time = $('upTime'), status = $('upStatus');
  var queue = [], idx = -1, seeking = false, repeat = 0; // repeat: 0 off, 1 all, 2 one
  var KEY = 'amariPlayer';

  function fmt(s) { if (!isFinite(s)) s = 0; var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  function say(t) { status.textContent = t; }
  function save() { try { var c = queue[idx]; if (c) sessionStorage.setItem(KEY, JSON.stringify({ t: c, at: audio.currentTime || 0 })); } catch (e) {} }
  function track(name, d) { try { if (window.FTN && FTN.Analytics) FTN.Analytics.track(name, d); } catch (e) {} }

  function collect() {
    var seen = {}, out = [];
    Array.prototype.forEach.call(document.querySelectorAll('#main .u-play[data-track]'), function (b) {
      if (seen[b.dataset.track]) return; seen[b.dataset.track] = 1;
      out.push({ id: b.dataset.track, n: parseInt(b.dataset.n, 10) || 999, single: b.dataset.single === 'true', src: b.dataset.src, art: b.dataset.art, w: b.dataset.w, h: b.dataset.h, title: b.dataset.title, sub: b.dataset.sub, url: b.dataset.url, dur: parseFloat(b.dataset.duration) || 0 });
    });
    return out.sort(function (x, y) { return x.n - y.n; });
  }
  function show(c) {
    bar.hidden = false; art.src = c.art; art.width = c.w || 40; art.height = c.h || 50;
    art.alt = T('Cover art for ', '') + c.title + T('', ' のカバーアート'); title.textContent = c.title; sub.textContent = c.sub;
    prev.disabled = queue.length < 2 && !repeat; next.disabled = queue.length < 2 && !repeat;
    document.body.classList.add('has-player');
    document.querySelectorAll('.u-play').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.track === c.id && !audio.paused ? 'true' : 'false'); });
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: c.title, artist: 'Amari Inniss', album: c.single ? c.title : 'Doh Study Me. Study De Music.', artwork: [{ src: c.art, sizes: (c.w || 355) + 'x' + (c.h || 444), type: 'image/webp' }] });
    }
  }
  function load(i, start, resume) {
    if (!queue.length) return;
    if (i < 0) i = repeat ? queue.length - 1 : 0;
    if (i >= queue.length) { if (!repeat) return; i = 0; }
    idx = i; var c = queue[i];
    if (audio.getAttribute('data-id') !== c.id) { audio.src = c.src; audio.setAttribute('data-id', c.id); }
    show(c);
    if (resume) { audio.addEventListener('loadedmetadata', function f() { audio.removeEventListener('loadedmetadata', f); try { audio.currentTime = resume; } catch (e) {} }); audio.load(); }
    if (start) {
      var p = audio.play();
      if (p && p.catch) p.catch(function () { say(T('Playback was blocked. Press Play.', '再生がブロックされました。再生ボタンを押してください。')); });
      track('track_view', { track: c.id });
    }
  }
  function toggle() { if (!audio.src) return; if (audio.paused) { var p = audio.play(); if (p && p.catch) p.catch(function () { say(T('Playback was blocked. Press Play.', '再生がブロックされました。再生ボタンを押してください。')); }); } else audio.pause(); }

  document.addEventListener('click', function (e) {
    var al = e.target.closest && e.target.closest('.u-play-album');
    if (al) { var aq = collect().filter(function (t) { return !t.single; }); if (aq.length) { queue = aq; load(0, true); } return; }
    var b = e.target.closest && e.target.closest('.u-play');
    if (!b) return;
    var q = collect().filter(function (t) { return b.dataset.single === 'true' ? t.id === b.dataset.track : !t.single; }); if (!q.length) return;
    var i = q.map(function (x) { return x.id; }).indexOf(b.dataset.track);
    if (audio.getAttribute('data-id') === b.dataset.track) { toggle(); return; }
    queue = q; load(i, true);
  });
  playBtn.addEventListener('click', toggle);
  prev.addEventListener('click', function () { if (audio.currentTime > 3) audio.currentTime = 0; else load(idx - 1, true); });
  next.addEventListener('click', function () { load(idx + 1, true); });
  seek.addEventListener('input', function () { seeking = true; seek.style.setProperty('--p', (seek.value / 10) + '%'); if (audio.duration) time.textContent = fmt(seek.value / 1000 * audio.duration) + ' / ' + fmt(audio.duration); });
  seek.addEventListener('change', function () { if (audio.duration) audio.currentTime = seek.value / 1000 * audio.duration; seeking = false; });
  audio.addEventListener('play', function () { playBtn.textContent = T('Pause', '一時停止'); playBtn.setAttribute('aria-label', T('Pause', '一時停止')); if (queue[idx]) { show(queue[idx]); say(T('Playing ', '再生中：') + queue[idx].title); } });
  audio.addEventListener('pause', function () { playBtn.textContent = T('Play', '再生'); playBtn.setAttribute('aria-label', T('Play', '再生')); if (queue[idx]) show(queue[idx]); save(); });
  audio.addEventListener('ended', function () { if (repeat === 2) { audio.currentTime = 0; audio.play(); } else if (idx < queue.length - 1 || repeat === 1) load(idx + 1, true); else say(T('End of list.', 'リストの最後です。')); });
  audio.addEventListener('timeupdate', function () {
    if (!seeking && audio.duration) { seek.value = Math.round(audio.currentTime / audio.duration * 1000); seek.style.setProperty('--p', (seek.value / 10) + '%'); time.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration); }
    if (Math.floor(audio.currentTime) % 5 === 0) save();
  });
  audio.addEventListener('error', function () { say(T('This track could not be loaded. Try again later.', 'この曲を読み込めませんでした。後でもう一度お試しください。')); });
  var RL = JA ? ['オフ', 'すべて', '1曲'] : ['off', 'all', 'one'];
  rep.addEventListener('click', function () { repeat = (repeat + 1) % 3; rep.setAttribute('aria-pressed', repeat ? 'true' : 'false'); rep.setAttribute('aria-label', T('Repeat: ', 'リピート：') + RL[repeat]); rep.textContent = repeat === 2 ? T('Repeat 1', 'リピート1曲') : T('Repeat', 'リピート'); if (queue[idx]) show(queue[idx]); say(T('Repeat ', 'リピート：') + RL[repeat]); });
  shr.addEventListener('click', function () {
    var c = queue[idx]; if (!c) return;
    var u = location.origin + c.url, t = c.title + ' \u2014 Amari Inniss';
    var fb = function () { if (navigator.clipboard) navigator.clipboard.writeText(u).then(function () { say(T('Link copied.', 'リンクをコピーしました。')); }, function () { say(T('Copy this link: ', 'このリンクをコピーしてください：') + u); }); else say(T('Copy this link: ', 'このリンクをコピーしてください：') + u); };
    if (navigator.share) navigator.share({ title: t, url: u }).catch(function (e) { if (e && e.name !== 'AbortError') fb(); }); else fb();
  });
  /* Keyboard: Space/K play-pause, J/L or arrows seek 5s, N/P next/previous. Only when focus is not on a control that uses these keys. */
  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || !audio.getAttribute('data-id')) return;
    var t = e.target, tag = t && t.tagName;
    if (/^(INPUT|TEXTAREA|SELECT|BUTTON|A|SUMMARY)$/.test(tag) || (t && t.isContentEditable)) return;
    var k = e.key;
    if (k === 'k' || k === 'K') { e.preventDefault(); toggle(); }
    else if (k === 'j' || k === 'J') { audio.currentTime = Math.max(0, audio.currentTime - 5); }
    else if (k === 'l' || k === 'L') { audio.currentTime = Math.min(audio.duration || 1e9, audio.currentTime + 5); }
    else if (k === 'n' || k === 'N') { load(idx + 1, true); }
    else if (k === 'p' || k === 'P') { load(idx - 1, true); }
  });
  if ('mediaSession' in navigator) {
    var ms = navigator.mediaSession;
    try { ms.setActionHandler('play', toggle); ms.setActionHandler('pause', toggle); ms.setActionHandler('previoustrack', function () { load(idx - 1, true); }); ms.setActionHandler('nexttrack', function () { load(idx + 1, true); }); } catch (e) {}
  }

  /* ---- Soft navigation so playback survives moving between realms ---- */
  var SOFT = /^\/amari-inniss\/(?:ja\/)?(?:(?:worlds|music|videos|about)\/.*)?$/;
  function swap(html, url, push) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var nm = doc.getElementById('main'); if (!nm) { location.href = url; return; }
    document.getElementById('main').innerHTML = nm.innerHTML;
    document.title = doc.title;
    var osw = document.querySelector('.nav .langsw'), nsw = doc.querySelector('.nav .langsw'); if (osw && nsw) osw.innerHTML = nsw.innerHTML;
    ['en', 'ja', 'x-default'].forEach(function (hl) { var o = document.querySelector('link[rel=alternate][hreflang="' + hl + '"]'), n = doc.querySelector('link[rel=alternate][hreflang="' + hl + '"]'); if (o && n) o.href = n.href; });
    var cn = document.querySelector('link[rel=canonical]'), nc = doc.querySelector('link[rel=canonical]'); if (cn && nc) cn.href = nc.href;
    if (push) history.pushState({ soft: 1 }, '', url);
    var hh = url.indexOf('#') > -1 ? url.slice(url.indexOf('#')) : '';
    var he = hh && document.getElementById(hh.slice(1)); if (he) he.scrollIntoView(); else window.scrollTo(0, 0);
    var m = document.getElementById('main'); m.focus({ preventScroll: true });
    say(T('Page loaded: ', 'ページを読み込みました：') + doc.title);
    if (queue[idx]) show(queue[idx]);
    document.dispatchEvent(new CustomEvent('amari:navigated'));
  }
  function go(url, push) {
    fetch(url.split('#')[0], { headers: { Accept: 'text/html' } }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) { swap(t, url, push); }).catch(function () { location.href = url; });
  }
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.closest('.langsw') || a.target || a.hasAttribute('download') || a.origin !== location.origin || !SOFT.test(a.pathname)) return;
    if (a.hash && a.pathname === location.pathname) return; // same-page anchor: native scroll
    if (audio.paused && !audio.currentTime) return; // nothing to preserve: normal navigation
    e.preventDefault(); go(a.pathname + a.hash, true);
  });
  window.addEventListener('popstate', function () { if (!audio.paused || audio.currentTime) go(location.pathname + location.hash, false); else location.reload(); });

  /* Restore last track (paused) after a full page load */
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved && saved.t) { queue = [saved.t]; load(0, false, saved.at); }
  } catch (e) {}
})();
