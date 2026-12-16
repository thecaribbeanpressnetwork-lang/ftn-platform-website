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
      document.querySelector('#spDock:not([hidden]) .sp-dock__x')?.click();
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
#aiRibbon button:focus-visible{outline:2px solid white}
#aiRibbon header{letter-spacing:.32em;font-size:12px;color:#ffe1ac;background:none;position:static}
#aiRibbon .stage{position:relative;height:clamp(200px,40dvh,480px);overflow:hidden;touch-action:none;user-select:none}
#aiRibbon .tile{position:absolute;top:50%;left:50%;width:var(--size);height:var(--size);padding:0;border:1px solid #eeb377;border-radius:3px;background:#23121e center/cover;box-shadow:0 0 12px #ff993548;-webkit-box-reflect:below 3px linear-gradient(transparent 72%,#0004)}
#aiRibbon .hero{box-shadow:0 0 22px #ffab5299;border-color:#fff3bc}
#aiRibbon .start{background:linear-gradient(145deg,#fff2cf,#dea048);color:#210e18;border-radius:50%;width:68px;height:68px;font-size:24px}
#aiRibbon strong{font-size:clamp(20px,4vh,35px);font-weight:400}
#aiRibbon small{color:#ecd2bb}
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
<nav><button class="home"></button><button>${T('Share','共有')}</button></nav></section>`;
    document.body.append(d);
    const [close,zoom,back,ahead,dice,left,start,right,loop,home,share]=d.querySelectorAll('button');
    const stage=d.querySelector('.stage'),pick=d.querySelector('select'),range=d.querySelector('input');
    let list=[],pos=0,scale=1,frame,active;
    const wrap=i=>(i%list.length+list.length)%list.length;
    const current=()=>list.findIndex(t=>t.id===audio.dataset.id);
    function draw(){
      const size=Math.min(stage.clientWidth*.45,stage.clientHeight*.64)*scale;
      stage.style.setProperty('--size',size+'px');
      const n=list.length;
      [...stage.children].forEach((el,i)=>{
        const x=wrap(i-pos+n/2)-n/2,a=Math.abs(x),s=Math.sign(x);
        const k=1/(1+.19*a+.075*a*a);
        const dx=s*(a<1?a*.78:.78+.36*Math.sin((a-1)*1.14)+.045*(a-1));
        el.style.transform='translate(-50%,-50%) translate('+dx*size+'px,'+(-Math.min(a,6)*size*.091)+'px) perspective('+size*2+'px) rotateY('+(-s*Math.min(54,a*48)*Math.cos((a-1)*.96))+'deg) scale('+k+')';
        el.style.zIndex=1000-Math.round(a*100);
        el.style.filter='brightness('+Math.max(.38,1-a*.13)+')';
        el.classList.toggle('hero',a<.5);
      });
      pick.value=wrap(Math.round(pos));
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
      start.textContent=audio.paused?'▶':'Ⅱ';
      start.ariaLabel=audio.paused?T('Play','再生'):T('Pause','一時停止');
      loop.textContent=['↻','↻ ∞','↻ 1'][repeat];loop.ariaLabel=rep.getAttribute('aria-label');
      home.textContent=T('◎ Now playing','◎ 再生中');
      range.value=audio.duration?audio.currentTime/audio.duration*1000:0;
      d.querySelector('.clock').textContent=audio.error?T('Audio unavailable','再生できません'):fmt(audio.currentTime)+' / '+fmt(audio.duration);
    }
    function play(i){
      i=wrap(i);
      if(i===current()){if(audio.paused)toggle()}
      else {queue=list.slice();load(i,true)}
      focusTrack(i);sync();
    }
    function open(){
      document.querySelector('#spDock:not([hidden]) .sp-dock__x')?.click();
      list=collect().filter(t=>t.src&&t.art);
      if(!list.length)list=queue.slice();
      if(current()<0&&queue[idx]) list.unshift(queue[idx]);
      if(!list.length||current()<0)return;
      moved=false;fingers.clear();cancelAnimationFrame(frame);
      pos=current();active=audio.dataset.id;
      stage.replaceChildren();pick.replaceChildren();
      list.forEach((t,i)=>{
        pick.add(new Option(t.title,i));
        const b=document.createElement('button');
        b.className='tile';b.ariaLabel=t.title;b.tabIndex=-1;
        b.style.backgroundImage='url('+JSON.stringify(t.art)+')';
        b.onclick=e=>{if(!moved||!e.detail)play(i)};
        stage.append(b);
      });
      d.showModal();draw();sync();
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
    const choose=document.createElement('button');choose.textContent=T('Play selection','選択を再生');pick.parentElement.after(choose);choose.onclick=()=>play(+pick.value);
    close.onclick=()=>d.close();zoom.onclick=()=>{scale=scale>.8?.59:1;draw()};
    home.onclick=()=>focusTrack(current());
    left.onclick=()=>play(current()-1);right.onclick=()=>play(current()+1);
    dice.onclick=()=>play(current()+1+Math.floor(Math.random()*(list.length-1)));
    start.onclick=toggle;loop.onclick=()=>{rep.click();sync()};share.onclick=()=>shr.click();
    back.onclick=()=>audio.currentTime=Math.max(0,audio.currentTime-10);
    ahead.onclick=()=>audio.currentTime=Math.min(audio.duration||0,audio.currentTime+10);
    range.oninput=()=>{if(audio.duration)audio.currentTime=audio.duration*range.value/1000};
    d.onkeydown=e=>{
      if(e.target.matches('input,select'))return;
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
    if(location.hash==='#ribbon')launch();
    window.addEventListener('hashchange',()=>{if(location.hash==='#ribbon'&&!d.open)launch()});
    art.onclick=open;art.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();open()}};
    document.addEventListener('click',e=>{if(e.target.closest('#main .u-play,#main .u-play-album'))open()});
  }
  try { installRibbon(); } catch (err) { console.warn('Ribbon unavailable',err); }
  /* Restore last track (paused) after a full page load */
  try {
    var saved = JSON.parse(sessionStorage.getItem(KEY) || 'null');
    if (saved && saved.t) { queue = [saved.t]; load(0, false, saved.at); }
  } catch (e) {}
})();
