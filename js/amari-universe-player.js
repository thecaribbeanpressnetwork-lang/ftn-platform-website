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
  var signature = null;
  var $ = function (id) { return document.getElementById(id); };
  var rep = $('upRepeat'), shr = $('upShare'), art = $('upArt'), title = $('upTitle'), sub = $('upSub'), playBtn = $('upPlay'), prev = $('upPrev'), next = $('upNext'), seek = $('upSeek'), time = $('upTime'), status = $('upStatus');
  var queue = [], idx = -1, seeking = false, repeat = 1; // repeat: 0 off, 1 all, 2 one
  var KEY = 'amariRibbonFull1';
  var lengths = {"cheap-perfume":149.64,"the-other-side-of-your-pillow":218.93,"trini-gyal-ready-for-you":126.12,"my-heart-wears-your-name":254.04,"market-woman":196.13,"what-a-girl-wants":159.05,"what-we-want-instrumental":152.5,"main-character":245.06,"1990-we-free":206.02,"one-pocket-reggae":227.76,"black-cake-in-my-carry-on":208.7,"bat-in-yuh-crease":161.18,"1157-fresh-lyrics":154.03,"1157-ballad":179.21,"my-boo-rap":118.1,"paid-in-full-minus-you":165.65,"christmas-by-granny":134.4,"sunshine-this-christmas":149.28,"christmas-come-home":135.34,"twenty-miles-past-the-turnoff":213.29,"back-forty-waltz":226.87,"one-more-plate-on-sunday":247.92,"dont-wave-like-were-fine":229.97,"trouble-dont-start-till-nine":166.51,"yellow-in-the-window":265.39,"text-the-girls":175.32,"fair-warning":228.14,"midnight-auld-lang-syne":170.88,"new-year-song":180.12,"catch-me-outside":148.63,"this-trini-gyal":152.45,"my-boo-rnb":168.65,"call-me-when-the-rain-stops":220.94,"one-for-the-road":205.9,"right-dey":200.33,"no-behaviour":225.02,"de-whole-road":194.48,"pretty-in-oil":218.5,"pretty-gyal-smoke-too":266.04,"dougla-gyal-sweet-from-both-sides":269.88,"take-your-time-with-me":194.78,"doh-study-me":240.02,"no-long-talk":202.85,"elevate":211.99,"fire-under-the-skin":303.4}, fullSources = {"elevate":"/assets/amari-inniss/elevate/elevate-site.mp3","fire-under-the-skin":"/assets/amari-inniss/studio/fire-under-the-skin-site.mp3","one-for-the-road":"/assets/amari-inniss/audio/01-one-for-the-road.mp3","right-dey":"/assets/amari-inniss/audio/02-right-dey.mp3","no-behaviour":"/assets/amari-inniss/audio/03-no-behaviour.mp3","de-whole-road":"/assets/amari-inniss/audio/04-de-whole-road.mp3","pretty-in-oil":"/assets/amari-inniss/audio/05-pretty-in-oil.mp3","pretty-gyal-smoke-too":"/assets/amari-inniss/audio/06-pretty-gyal-smoke-too.mp3","dougla-gyal-sweet-from-both-sides":"/assets/amari-inniss/audio/07-dougla-gyal.mp3","take-your-time-with-me":"/assets/amari-inniss/audio/08-take-your-time-with-me.mp3","doh-study-me":"/assets/amari-inniss/audio/09-doh-study-me.mp3","no-long-talk":"/assets/amari-inniss/audio/10-no-long-talk.mp3","one-pocket-reggae":"/assets/amari-inniss/studio/one-pocket-reggae-full.mp3","market-woman":"/assets/amari-inniss/studio/market-woman-full.mp3","my-heart-wears-your-name":"/assets/amari-inniss/studio/my-heart-wears-your-name-full.mp3","black-cake-in-my-carry-on":"/assets/amari-inniss/studio/black-cake-in-my-carry-on-full.mp3","twenty-miles-past-the-turnoff":"/assets/amari-inniss/studio/twenty-miles-past-the-turnoff-full.mp3","back-forty-waltz":"/assets/amari-inniss/studio/back-forty-waltz-full.mp3","one-more-plate-on-sunday":"/assets/amari-inniss/studio/one-more-plate-on-sunday-full.mp3","dont-wave-like-were-fine":"/assets/amari-inniss/studio/dont-wave-like-were-fine-full.mp3","trouble-dont-start-till-nine":"/assets/amari-inniss/studio/trouble-dont-start-till-nine-full.mp3","yellow-in-the-window":"/assets/amari-inniss/studio/yellow-in-the-window-full.mp3","text-the-girls":"/assets/amari-inniss/studio/text-the-girls-full.mp3","fair-warning":"/assets/amari-inniss/studio/fair-warning-full.mp3","paid-in-full-minus-you":"/assets/amari-inniss/studio/paid-in-full-minus-you-full.mp3","cheap-perfume":"/assets/amari-inniss/studio/cheap-perfume-full.mp3","the-other-side-of-your-pillow":"/assets/amari-inniss/studio/the-other-side-of-your-pillow-full.mp3","call-me-when-the-rain-stops":"/assets/amari-inniss/studio/call-me-when-the-rain-stops-full.mp3","my-boo-rnb":"/assets/amari-inniss/studio/my-boo-rnb-full.mp3","my-boo-rap":"/assets/amari-inniss/studio/my-boo-rap-full.mp3","this-trini-gyal":"/assets/amari-inniss/studio/this-trini-gyal-full.mp3","trini-gyal-ready-for-you":"/assets/amari-inniss/studio/trini-gyal-ready-for-you-full.mp3","catch-me-outside":"/assets/amari-inniss/studio/catch-me-outside-full.mp3","what-a-girl-wants":"/assets/amari-inniss/studio/what-a-girl-wants-full.mp3","what-we-want-instrumental":"/assets/amari-inniss/studio/what-we-want-instrumental-full.mp3","main-character":"/assets/amari-inniss/studio/main-character-full.mp3","1990-we-free":"/assets/amari-inniss/studio/1990-we-free-full.mp3","bat-in-yuh-crease":"/assets/amari-inniss/studio/bat-in-yuh-crease-full.mp3","christmas-by-granny":"/assets/amari-inniss/studio/christmas-by-granny-full.mp3","sunshine-this-christmas":"/assets/amari-inniss/studio/sunshine-this-christmas-full.mp3","christmas-come-home":"/assets/amari-inniss/studio/christmas-come-home-full.mp3","1157-fresh-lyrics":"/assets/amari-inniss/studio/1157-fresh-lyrics-full.mp3","1157-ballad":"/assets/amari-inniss/studio/1157-ballad-full.mp3","midnight-auld-lang-syne":"/assets/amari-inniss/studio/midnight-auld-lang-syne-full.mp3","new-year-song":"/assets/amari-inniss/studio/new-year-song-full.mp3"};
  function sourceFor(c) { return fullSources[c.id] || c.src; }

  function fmt(s) { if (!isFinite(s)) s = 0; var m = Math.floor(s / 60), r = Math.floor(s % 60); return m + ':' + (r < 10 ? '0' : '') + r; }
  function say(t) { status.textContent = t; }
  function save() { try { var c = queue[idx]; if (c) sessionStorage.setItem(KEY, JSON.stringify({ t: c, at: audio.currentTime || 0 })); } catch (e) {} }
  function track(name, d) { try { if (window.FTN && FTN.Analytics) FTN.Analytics.track(name, d); } catch (e) {} }

  function collect(root = document) {
    var seen = {}, out = [];
    Array.prototype.forEach.call(root.querySelectorAll('#main .u-play[data-track]'), function (b) {
      if (seen[b.dataset.track]) return; seen[b.dataset.track] = 1;
      out.push({ id: b.dataset.track, n: b.dataset.n === '0' ? 0 : parseInt(b.dataset.n, 10) || 999, single: b.dataset.single === 'true', src: b.dataset.src, art: b.dataset.art, w: b.dataset.w, h: b.dataset.h, title: b.dataset.title, sub: b.dataset.sub, url: b.dataset.url, dur: parseFloat(b.dataset.duration) || 0 });
    });
    return out.sort(function (x, y) { return x.n - y.n; });
  }
  // The Infinity Ribbon is a catalogue-wide view, even on an individual song or realm page.
  const homePath = '/amari-inniss/' + (JA?'ja/':'');
  const rapFallback = {id:'my-boo-rap',n:118,single:true,src:fullSources['my-boo-rap'],art:'/assets/amari-inniss/studio-covers/my-boo-rap.webp?v=20261227.2',w:960,h:960,title:'My Boo (Rap)',sub:T('Freestyle Rap','フリースタイル・ラップ'),url:homePath+'music/my-boo-rap/',dur:lengths['my-boo-rap']};
  let libraryPromise;
  function libraryTracks(){
    if(location.pathname===homePath) return Promise.resolve(collect());
    if(!libraryPromise) libraryPromise=fetch(homePath,{credentials:'same-origin'}).then(r=>{
      if(!r.ok)throw new Error('Catalogue unavailable'); return r.text();
    }).then(html=>collect(new DOMParser().parseFromString(html,'text/html'))).catch(()=>{libraryPromise=null;return []});
    return libraryPromise;
  }
  function mergeRibbonTracks(...sets){
    const found=new Map();
    for(const items of sets)for(const c of items)if(c.src&&c.art&&c.id!=='1157-ballad'&&!found.has(c.id))found.set(c.id,c);
    if(!found.has(rapFallback.id))found.set(rapFallback.id,rapFallback);
    return [...found.values()].sort((a,b)=>a.n-b.n);
  }
  // Existing preview illustrations without release typography are not official release artwork.
  // Keep the artwork intact and render a labelled studio-cover treatment in the ribbon.
  const previewArtIds = new Set(['fire-under-the-skin','one-pocket-reggae','market-woman','my-heart-wears-your-name','black-cake-in-my-carry-on','the-other-side-of-your-pillow','what-a-girl-wants','what-we-want-instrumental','main-character','1990-we-free','bat-in-yuh-crease','christmas-by-granny','sunshine-this-christmas','christmas-come-home','1157-fresh-lyrics','midnight-auld-lang-syne','new-year-song']);
  function publicTrackId(id){return id==='what-we-want-instrumental'?'what-we-want':id}
  function internalTrackId(id){return id==='what-we-want'?'what-we-want-instrumental':id}
  function show(c) {
    bar.hidden = false; art.src = c.art; art.width = c.w || 40; art.height = c.h || 50;
    art.alt = T('Cover art for ', '') + c.title + T('', ' のカバーアート'); title.textContent = c.title; sub.textContent = fullSources[c.id] ? T('Full song','フル再生') : c.sub;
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
    const src = sourceFor(c);
    if (audio.getAttribute('src') !== src) {
      audio.src = src;
      audio.setAttribute('data-id', c.id);
    } else if (audio.ended) audio.currentTime = 0;
    show(c);
    if (resume > 0) audio.currentTime = resume;
    if (start) {
      signature?.arm();
      document.querySelector('#spDock:not([hidden]) .sp-dock__x')?.click();
      var p = audio.play();
      if (p && p.catch) p.catch(function () { say(T('Playback was blocked. Press Play.', '再生がブロックされました。再生ボタンを押してください。')); });
      track('track_view', { track: c.id });
    }
  }
  function toggle() { if (!audio.src) return; if (audio.paused) { signature?.arm(); var p = audio.play(); if (p && p.catch) p.catch(function () { say(T('Playback was blocked. Press Play.', '再生がブロックされました。再生ボタンを押してください。')); }); } else audio.pause(); }

  document.addEventListener('click', function (e) {
    var al = e.target.closest && e.target.closest('.u-play-album');
    if (al) { var aq = collect(), first = aq.findIndex(t=>!t.single); if (first>=0) { queue = aq; load(first, true); } return; }
    var b = e.target.closest && e.target.closest('.u-play');
    if (!b) return;
    var q = collect(); if (!q.length) return;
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
  rep.setAttribute('aria-pressed','true');
  rep.setAttribute('aria-label',T('Repeat: ','リピート：') + RL[1]);
  rep.textContent=T('Repeat all','全曲リピート');
  rep.addEventListener('click', function () { repeat = (repeat + 1) % 3; rep.setAttribute('aria-pressed', repeat ? 'true' : 'false'); rep.setAttribute('aria-label', T('Repeat: ', 'リピート：') + RL[repeat]); rep.textContent = repeat === 2 ? T('Repeat 1', 'リピート1曲') : T('Repeat', 'リピート'); if (queue[idx]) show(queue[idx]); say(T('Repeat ', 'リピート：') + RL[repeat]); });
  shr.addEventListener('click', function () {
    var c = queue[idx]; if (!c) return;
    var u = location.origin + '/amari-inniss/' + (JA?'ja/':'') + '#ribbon/' + encodeURIComponent(publicTrackId(c.id)), t = c.title + ' \u2014 Amari Inniss';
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
  window.addEventListener('popstate', function () { if (location.hash.startsWith('#ribbon')) return; if (!audio.paused || audio.currentTime) go(location.pathname + location.hash, false); else location.reload(); });

  // Infinity Ribbon shares the persistent audio element and the current page catalogue.
  function installRibbon(){
    if(!window.HTMLDialogElement) return;
    const d=document.createElement('dialog');
    d.id='aiRibbon';
    d.setAttribute('aria-label','Amari Inniss');
    d.innerHTML=`<style>
#aiRibbon{margin:auto;width:min(100vw,920px);height:min(100dvh,960px);max-height:100%;max-width:100%;padding:0;border:0;color:#fff;background:radial-gradient(ellipse at 50% 33%,#70213f,#210d19 48%,#080509 82%);font:16px system-ui;text-align:center;color-scheme:dark}
#aiRibbon::backdrop{background:#070309ed}
#aiRibbon section{box-sizing:border-box;min-height:100%;display:flex;flex-direction:column;justify-content:center;gap:1vh;padding: max(10px,env(safe-area-inset-top)) 0 max(14px,env(safe-area-inset-bottom))}
#aiRibbon nav{display:flex;justify-content:space-evenly;align-items:center;width:min(100%,510px);margin:0 auto}
#aiRibbon button{background:none;border:0;min-width:44px;min-height:44px;font:inherit;color:#ffdfa1;cursor:pointer;padding:5px}
#aiRibbon button svg{display:block;margin:auto}#aiRibbon button:focus-visible{outline:1px solid #ffdfad;border-radius:40px}#aiRibbon button:focus:not(:focus-visible){outline:none}
#aiRibbon header{letter-spacing:.32em;font-size:12px;color:#ffe1ac;background:none;position:static}
#aiRibbon .stage{position:relative;height:clamp(200px,38dvh,480px);overflow:hidden;touch-action:none;user-select:none}
#aiRibbon .tile{position:absolute;top:58%;left:50%;transform-origin:0 0;width:var(--size);height:var(--size);padding:0;border:1px solid #eeb377;border-radius:3px;background:#23121e center/contain no-repeat;overflow:hidden;box-shadow:0 0 12px #ff993548;-webkit-box-reflect:below 3px linear-gradient(transparent 72%,#0004)}
#aiRibbon .tile--studio{background-size:cover}
#aiRibbon .tile--studio .cover-copy{position:absolute;inset:auto 0 0;display:block;padding:8% 5% 7%;background:linear-gradient(transparent,#10070aeb 30%);color:#fff2db;text-align:center;text-shadow:0 1px 3px #000;line-height:1.1;pointer-events:none;overflow-wrap:anywhere}
#aiRibbon .cover-copy .cover-artist{display:block;font:600 clamp(8px,1.2vw,15px) system-ui;letter-spacing:.14em;margin-bottom:4%}
#aiRibbon .cover-copy .cover-title{display:block;font:700 clamp(12px,2.1vw,24px) Georgia,serif;text-transform:uppercase}
#aiRibbon .cover-copy .cover-status{display:block;font:600 clamp(7px,.9vw,11px) system-ui;letter-spacing:.12em;margin-top:5%;color:#f8c997}
#aiRibbon .featured-cover{box-shadow:0 0 22px #ffab5299;border-color:#fff3bc}
#aiRibbon .start{background:linear-gradient(145deg,#fff2cf,#dea048);color:#210e18;border-radius:50%;width:68px;height:68px;font-size:24px}
#aiRibbon strong{font-size:clamp(20px,4vh,35px);font-weight:400}
#aiRibbon small{color:#ecd2bb}
@media(max-height:700px){#aiRibbon .stage{height:clamp(170px,31dvh,480px)}}
#aiRibbon .lyrics{position:absolute;inset:0;z-index:2000;display:flex;flex-direction:column;background:#160a12fa;padding:max(10px,env(safe-area-inset-top)) 16px max(14px,env(safe-area-inset-bottom));box-sizing:border-box}
#aiRibbon .lyrics[hidden]{display:none}
#aiRibbon .lyrics div{flex:1;overflow:auto;white-space:pre-wrap;line-height:1.7;font-size:17px;padding:8px 0;overscroll-behavior:contain}
#aiRibbon input{width:76%;margin:auto;accent-color:#ffce81;display:block;height:30px}
#aiRibbon select{max-width:65%;background:#210e18;color:white;border:1px solid #815c47;border-radius:24px;padding:10px}
</style><section>
<nav><button aria-label="${T('Minimize','閉じる')}">⌄</button><header>AMARI INNISS</header><button aria-label="${T('Zoom','ズーム')}">⤢</button></nav>
<div class="stage"></div>
<small>${T('Swipe to browse · Tap a cover to play','スワイプで選択・タップで再生')}</small>
<strong aria-live="polite"></strong>
<nav><button>−10s</button><select aria-label="${T('Browse','曲を選択')}"></select><button>+10s</button></nav>
<div><input type="range" min="0" max="1000" value="0" aria-label="${T('Seek','再生位置')}"><small class="clock"></small></div>
<nav><button aria-label="${T('Random track','ランダム')}">⤨</button><button aria-label="${T('Previous','前へ')}">❮</button><button class="start"></button><button aria-label="${T('Next','次へ')}">❯</button><button>↻</button></nav>
<nav><button class="home"></button><button>${T('Lyrics','歌詞')}</button></nav>
<nav><button>${T('Share song','曲を共有')}</button><button>${T('Share ribbon','リボンを共有')}</button></nav>
<div id="amariSignature" class="signature-host"></div><small class="note" role="status"></small></section>
<aside class="lyrics" hidden aria-label="${T('Lyrics','歌詞')}"><nav><strong></strong><button>${T('Close','閉じる')}</button></nav><div tabindex="0"></div></aside>`;
    document.body.append(d);
    import('/js/boss-signature-visualizer.js?v=20261227.3').then(mod=>{signature=mod.mountSignature(audio,d.querySelector('#amariSignature'),()=>audio.dataset.id||'');}).catch(()=>{});
    const [close,zoom,back,ahead,dice,left,start,right,loop,home,words,share,shareRibbon,shut]=d.querySelectorAll('button');
    const sheet=d.querySelector('.lyrics'),note=d.querySelector('.note');
    let shown;
    function lyrics(){
      const c=queue[idx]; if(!c||sheet.hidden||shown===c.id)return;
      shown=c.id;
      const head=sheet.querySelector('strong'),text=sheet.querySelector('div');
      head.textContent=c.title;text.textContent=T('Loading…','読み込み中…');text.scrollTop=0;
      fetch('/assets/amari-inniss/lyrics/'+encodeURIComponent(c.id)+'.txt').then(r=>{
        // A missing file can come back as an HTML page, so only plain text counts.
        if(!r.ok||!/^text\/plain/.test(r.headers.get('content-type')||''))throw 0;
        return r.text();
      }).then(t=>{if(shown===c.id)text.textContent=t.replace(/\\!/g,'!')})
      .catch(()=>{if(shown===c.id){text.textContent=T('Lyrics for this song are coming soon.','この曲の歌詞は近日公開です。');shown=null}});
    }
    const stage=d.querySelector('.stage'),pick=d.querySelector('select'),range=d.querySelector('input[type=range]');
    function icon(b,path,fill=false){
      if(b.dataset.icon===path)return;
      b.dataset.icon=path;
      b.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="'+(fill?'currentColor':'none')+'"><path d="'+path+'"/></svg>';
    }
    icon(left,'M18 5L8 12L18 19ZM5 5V19',true);
    icon(right,'M6 5L16 12L6 19ZM19 5V19',true);
    icon(close,'M5 9L12 16L19 9');icon(zoom,'M4 10V4H10M14 20H20V14M4 4L10 10M14 14L20 20');
    icon(dice,'M3 6H6C12 6 12 18 18 18H21M18 15L21 18L18 21M3 18H6Q8 18 10 15M14 9Q16 6 18 6H21M18 3L21 6L18 9');
    let list=[],pos=0,scale=1,frame,active;
    const wrap=i=>(i%list.length+list.length)%list.length;
    const current=()=>list.findIndex(t=>t.id===audio.dataset.id);
    function draw(){
      const size=Math.min(stage.clientWidth*.45,stage.clientHeight*.555)*scale;
      stage.style.setProperty('--size',size+'px');
      const n=list.length;
      [...stage.children].forEach((el,i)=>{
        const x=wrap(i-pos+n/2)-n/2,a=Math.abs(x),s=Math.sign(x);
        el.hidden=a>7;
        if(el.hidden)return;
        // Project adjacent edges onto the same two vertical lines.
        const edge=u=>{
          const v=Math.abs(u),t=Math.max(0,v-.5);
          const h=1/(1+.36*t+.045*t*t);
          const bend=t<2 ? .62*t-.128*t*t:.728-.64*Math.sin((t-2)*.81);
          return [Math.sign(u)*(Math.min(.5,v)+bend),-.125*t,h];
        };
        const [l,y,h]=edge(x-.5),[r,z,j]=edge(x+.5),w=h/j;
        const matrix=[r*w-l,(z-j/2)*w-y+h/2,0,(w-1)/size,0,h,0,0,0,0,1,0,l*size,(y-h/2)*size,0,1];
        el.style.transform='matrix3d('+matrix.join(',')+')';
        el.style.zIndex=1000-Math.round(a*100);
        el.style.filter='brightness('+Math.max(.38,1-a*.13)+')';
        el.classList.toggle('featured-cover',a<.5);
      });
      pick.value=wrap(Math.round(pos));
      choose.hidden=+pick.value===current();d.querySelector('strong').hidden=!choose.hidden;
    }
    function glide(target){
      cancelAnimationFrame(frame);
      const from=pos,ts=performance.now();
      function step(t){
        const f=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(t-ts)/340));
        pos=from+(target-from)*(1-(1-f)**3);draw();
        if(f<1)frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    }
    function focusTrack(i){glide(pos+wrap(i-pos+list.length/2)-list.length/2)}
    function sync(){
      if(!d.open)return;
      if(active!==audio.dataset.id){active=audio.dataset.id;focusTrack(current())}
      d.querySelector('strong').textContent=title.textContent;
      lyrics();
      icon(start,audio.paused?'M8 5L19 12L8 19Z':'M8 5V19M16 5V19',audio.paused);
      start.ariaLabel=audio.paused?T('Play','再生'):T('Pause','一時停止');
      loop.textContent=['↻','↻ ∞','↻ 1'][repeat];loop.ariaLabel=rep.getAttribute('aria-label');
      home.textContent=T('◎ Now playing','◎ 再生中');
      range.value=audio.duration?audio.currentTime/audio.duration*1000:0;
      d.querySelector('.clock').textContent=audio.error?T('Audio unavailable','再生できません'):fmt(audio.currentTime)+' / '+fmt(audio.duration || (lengths[queue[idx].id]||queue[idx].dur));
    }
    function play(i){
      i=wrap(i);
      if(i===current()){queue=list.slice();idx=i;if(audio.paused)toggle()}
      else {queue=list.slice();load(i,true)}
      focusTrack(i);sync();
    }
    async function open(){
      document.querySelector('#spDock:not([hidden]) .sp-dock__x')?.click();
      const all=await libraryTracks();
      list=mergeRibbonTracks(all,collect(),queue);
      if(current()<0&&queue[idx]) list.unshift(queue[idx]);
      if(!list.length||current()<0)return;
      queue=list.slice();idx=current();
      moved=false;fingers.clear();cancelAnimationFrame(frame);
      pos=current();active=audio.dataset.id;
      stage.replaceChildren();pick.replaceChildren();
      sheet.hidden=true;
      list.forEach((t,i)=>{
        pick.add(new Option(t.title,i));
        const b=document.createElement('button');
        b.className='tile';b.ariaLabel=t.title;b.tabIndex=-1;
        b.style.backgroundImage='url('+JSON.stringify(t.art)+')';
        if(previewArtIds.has(t.id)){
          b.classList.add('tile--studio');
          const copy=document.createElement('span');copy.className='cover-copy';copy.setAttribute('aria-hidden','true');
          const artist=document.createElement('span');artist.className='cover-artist';artist.textContent='AMARI INNISS';
          const name=document.createElement('span');name.className='cover-title';name.textContent=t.title;
          const label=document.createElement('span');label.className='cover-status';label.textContent=T('STUDIO PREVIEW','先行試聴');
          copy.append(artist,name,label);b.append(copy);
        }
        b.onclick=e=>{if(!moved||!e.detail)play(i)};
        stage.append(b);
      });
      if(!d.open)d.showModal();draw();sync();
    }
    const fingers=new Map();
    let moved=false,last,velocity,dist,base;
    const span=()=>Math.abs([...fingers.values()][0]-[...fingers.values()][1]);
    stage.onpointerdown=e=>{
      cancelAnimationFrame(frame);e.target.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId,e.clientX);last=e.timeStamp;velocity=0;
      moved=fingers.size>1;
      if(moved){dist=Math.max(1,span());base=scale}
    };
    stage.onpointermove=e=>{
      if(!fingers.has(e.pointerId))return;
      const dx=fingers.get(e.pointerId)-e.clientX;
      if(!moved&&Math.abs(dx)<5)return;
      fingers.set(e.pointerId,e.clientX);moved=true;
      if(fingers.size>1)scale=Math.max(.55,Math.min(1.2,base*span()/dist));
      else{const delta=dx/(stage.clientWidth*.33*scale);pos+=delta;velocity=delta/Math.max(10,e.timeStamp-last);last=e.timeStamp}
      draw();
    };
    stage.onpointerup=stage.onpointercancel=e=>{
      fingers.delete(e.pointerId);
      if(!fingers.size&&moved)glide(Math.round(pos+(e.timeStamp-last<90?Math.max(-4,Math.min(4,velocity*115)):0)));
    };
    pick.onchange=()=>focusTrack(+pick.value);
    const choose=document.createElement('button');choose.textContent=T('Play selection','選択を再生');choose.style.background="#240f18";choose.style.padding="6px 16px";choose.style.borderRadius="22px";d.querySelector("strong").after(choose);choose.onclick=()=>play(+pick.value);
    close.onclick=()=>d.close();zoom.onclick=()=>{scale=scale>.8?.59:1;draw()};
    home.onclick=()=>focusTrack(current());
    left.onclick=()=>play(current()-1);right.onclick=()=>play(current()+1);
    dice.onclick=()=>play(current()+1+Math.floor(Math.random()*(list.length-1)));
    start.onclick=toggle;loop.onclick=()=>{rep.click();sync()};
    function sendLink(u,t){
      const copy=()=>{
        const fail=()=>{note.textContent=T('Copy this link: ','このリンクをコピーしてください：')+u};
        if(navigator.clipboard)navigator.clipboard.writeText(u).then(()=>{note.textContent=T('Link copied.','リンクをコピーしました。')},fail);else fail();
      };
      note.textContent='';
      if(navigator.share)navigator.share({title:t,url:u}).catch(e=>{if(e&&e.name!=='AbortError')copy()});else copy();
    }
    const ribbonUrl=()=>location.origin+'/amari-inniss/'+(JA?'ja/':'')+'#ribbon';
    share.onclick=()=>{const c=queue[idx];if(c)sendLink(ribbonUrl()+'/'+encodeURIComponent(publicTrackId(c.id)),c.title+' \u2014 Amari Inniss')};
    shareRibbon.onclick=()=>sendLink(ribbonUrl(),'Amari Inniss \u2014 Infinity Ribbon');
    words.onclick=()=>{shown=null;sheet.hidden=false;lyrics();shut.focus()};
    shut.onclick=()=>{sheet.hidden=true;words.focus()};
    d.addEventListener('cancel',e=>{if(!sheet.hidden){e.preventDefault();shut.click()}});
    d.addEventListener('close',()=>{sheet.hidden=true;note.textContent=''});
    back.onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-10);
    ahead.onclick=()=>audio.currentTime=Math.min(audio.duration||0,audio.currentTime+10);
    range.oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*range.value/1000};
    d.onkeydown=e=>{
      if(e.target.matches('input,select')||!sheet.hidden)return;
      if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();glide(Math.round(pos)+(e.key==='ArrowLeft'?-1:1))}
    };
    ['timeupdate','play','pause','error','loadedmetadata'].forEach(ev=>audio.addEventListener(ev,sync));
    new ResizeObserver(()=>{if(d.open)draw()}).observe(stage);
    art.style.cursor='pointer';art.tabIndex=0;art.setAttribute('role','button');art.ariaLabel=T('Open ribbon','リボンを開く');
    function launch(){
      if(!audio.dataset.id){
        queue=collect().filter(t=>t.src&&t.art);
        if(!queue.length)return;
        load(Math.max(0,queue.findIndex(t=>t.id==='elevate')),false);
      }
      open();
    }
    function controls(){
      const main=$('main');
      if(!main||!main.querySelector('.u-play[data-src]')||main.querySelector('.ribbon-launch'))return;
      const anchor=main.querySelector('.hero__copy h1, h1')||main.querySelector('.u-play');
      const box=document.createElement('div');
      box.className='actions ribbon-launch';
      box.style.cssText='display:flex;flex-wrap:wrap;gap:10px;margin:14px 0;align-items:center';
      box.innerHTML='<button type="button" class="btn" style="background:linear-gradient(110deg,#fff0bd,#eeb35e);color:#210912;border-radius:32px;min-height:48px;padding:10px 19px">♫ '+T('Open Infinity Ribbon','Infinity Ribbon を開く')+'</button>';
      box.firstChild.onclick=launch;
      if(main.querySelector('[data-spotify]')&&$('spDock'))box.insertAdjacentHTML('beforeend','<button type="button" class="btn btn--ghost" data-open-spotify>Spotify</button>');
      anchor.after(box);
    }
    controls();
    document.addEventListener('amari:navigated',controls);
    window.amariRibbonReady=true;
    async function linked(){
      if(!/^#ribbon(?:\/|$)/.test(location.hash))return;
      const requested=internalTrackId(location.hash.slice(8));
      let tracks=collect(), i=tracks.findIndex(t=>t.id===requested);
      if(requested&&i<0){tracks=mergeRibbonTracks(await libraryTracks(),tracks);i=tracks.findIndex(t=>t.id===requested);}
      if(i>=0){
        audio.pause();queue=tracks;load(i,false);audio.currentTime=0;
      }
      launch();
    }
    linked();window.addEventListener('hashchange',linked);
    art.onclick=open;art.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open()}};
    document.addEventListener('click',e=>{if(e.target.closest('#main .u-play,#main .u-play-album'))open()});
  }
  try { installRibbon(); } catch (err) { console.warn('Ribbon unavailable',err); }
  /* Restore last track (paused) after a full page load */
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (!location.hash.startsWith("#ribbon/") && saved && saved.t && fullSources[saved.t.id]) {
      queue=collect();
      var restored=queue.findIndex(t=>t.id===saved.t.id);
      if(restored>=0)load(restored,false,saved.at);
    }
  } catch (e) {}
})();