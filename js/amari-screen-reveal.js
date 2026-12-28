/* BOSS First Look: a photographic entrance and a single elegant golden spiral. */
(function(){
'use strict';
const REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('meta[name="amari-screen-reveal"]');
if(!root||/[?&]amari-gate-preview\b/.test(location.search))return;
const mediaRoot='/assets/amari-inniss/entrance/';
const countryMode=document.documentElement.dataset.amariDoorTheme==='country';
const entryEdition=countryMode?'us-canada':'caribbean';
const flowMode=document.documentElement.hasAttribute('data-amari-pack-flow');
const portraitFile=flowMode?'amari-flow-welcome-poster-v1.webp':'amari-portrait-'+entryEdition+'-v2.webp';
const motionFile=(flowMode?'amari-flow-welcome-v1.':'amari-welcome-'+entryEdition+'-v1.')+(document.createElement('video').canPlayType('video/webm; codecs="vp9, opus"')?'webm':'mp4');
const releaseBoot=()=>window.__amariDoorBootRelease?.();
let active=false,lastOutcome='idle',departing=false;
function track(name,action,destination){try{window.FTN?.Analytics?.track(name,{product:'amari_dj_pack',action,destination,campaign:'dj-pack-2027'})}catch(e){}}
function fibonacciArtwork(svg,ns,x,y){
 // Genuine Fibonacci square tiling (1,1,2,3,5,8,13,21,34,55). Quarter circles are an
 // approximation to the golden logarithmic spiral; the last endpoint sits exactly at the brow.
 const rects=[[0,0,1],[1,0,1],[0,-2,2],[-3,-2,3],[-3,1,5],[2,-2,8],[-3,-15,13],[-24,-15,21],[-24,6,34],[10,-15,55]];
 const d='M65 -15 A55 55 0 0 1 10 40 A34 34 0 0 1 -24 6 A21 21 0 0 1 -3 -15 A13 13 0 0 1 10 -2 A8 8 0 0 1 2 6 A5 5 0 0 1 -3 1 A3 3 0 0 1 0 -2 A2 2 0 0 1 2 0 A1 1 0 0 1 1 1 A1 1 0 0 1 0 0';
 const el=(name,attrs)=>{const a=document.createElementNS(ns,name);Object.entries(attrs).forEach(([k,v])=>a.setAttribute(k,String(v)));return a};
 const defs=el('defs',{}),gradient=el('linearGradient',{id:'amari-fib-metal',gradientUnits:'userSpaceOnUse',x1:65,y1:-15,x2:-24,y2:40});
 [[0,'#9d1c24'],[.12,'#ff7472'],[.25,'#f6ca6d'],[.38,'#fff2c2'],[.52,'#27855d'],[.64,'#8be0a9'],[.76,'#e0ac51'],[.9,'#c03a37'],[1,'#ffd994']].forEach(([offset,color])=>gradient.append(el('stop',{offset,'stop-color':color})));
 defs.append(gradient);svg.append(defs);
 const g=el('g',{transform:'translate('+x+' '+y+') rotate(90) scale(7.1)'});
 const frame=el('g',{class:'amari-first-look__fibonacci-frame'});
 rects.forEach(([rx,ry,n])=>frame.append(el('rect',{x:rx,y:ry,width:n,height:n,'data-fibonacci':n})));
 g.append(frame);
 const trace=el('path',{d,pathLength:1,class:'amari-first-look__trace'});
 const halo=el('path',{d,pathLength:1,class:'amari-first-look__halo'});
 const glow=el('path',{d,pathLength:1,class:'amari-first-look__stroke'});
 const shine=el('circle',{r:.44,fill:'#fff8dc',class:'amari-first-look__glisten'});
 const travel=el('animateMotion',{path:d,dur:'2.8s',begin:'indefinite',fill:'freeze',calcMode:'paced'});shine.append(travel);
 g.append(trace,halo,glow,shine);svg.append(g);return travel;
}
function run({intentional=false,onFinish}={}){
 if(active||REDUCE.matches||document.hidden||(!intentional&&window.__amariDoorBootExpired)||document.activeElement?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]')){releaseBoot();onFinish?.();return}
 active=true;lastOutcome='loading';
 const pack=location.pathname.includes('/dj-pack-2027/')||location.pathname.includes('/us-dj-pack-2027/');
 const title=countryMode?'U.S. & Canada Radio & DJ Pack':pack?'Caribbean Radio & DJ Pack':'Music without borders';
 const o=document.createElement('section');o.className='amari-first-look';o.dataset.theme=countryMode?'country':'caribbean';o.dataset.stage='awaiting-entry';
 o.setAttribute('role','dialog');o.setAttribute('aria-label','Enter Amari');
 const photo=document.createElement('div');photo.className='amari-first-look__photo';
 const p=document.createElement('img');p.alt='Amari Inniss in the recording studio';p.src=mediaRoot+portraitFile;p.className='amari-first-look__portrait';p.decoding='async';
 const v=document.createElement('video');v.className='amari-first-look__motion';v.src=mediaRoot+motionFile;v.poster=p.src;v.muted=true;v.defaultMuted=true;v.playsInline=true;v.preload='auto';v.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 720 1280');svg.setAttribute('preserveAspectRatio','xMidYMid slice');svg.setAttribute('aria-hidden','true');svg.classList.add('amari-first-look__spiral');
 const [x,y]=flowMode?[385,330]:countryMode?[389.73,405.91]:[412.77,405.14];
 const travel=fibonacciArtwork(svg,ns,x,y);photo.append(p,v,svg);
 const geometry=document.createElement('div');geometry.className='amari-first-look__geometry';
 const geometryTitle=document.createElement('span');geometryTitle.textContent='FIBONACCI  /  φ 1.618034';
 const geometrySequence=document.createElement('span');geometrySequence.textContent='0 · 1 · 1 · 2 · 3 · 5 · 8 · 13 · 21 · 34 · 55';
 geometry.append(geometryTitle,geometrySequence);
 const shade=document.createElement('div');shade.className='amari-first-look__shade';
 const copy=document.createElement('div');copy.className='amari-first-look__copy';
 const eyebrow=document.createElement('p');eyebrow.className='amari-first-look__eyebrow';eyebrow.textContent=pack?'2027  /  RADIO & LIVE':'THE OFFICIAL SITE';
 const name=document.createElement('h1');name.textContent='Amari Inniss';
 const subtitle=document.createElement('p');subtitle.className='amari-first-look__title';subtitle.textContent=title;
 const button=document.createElement('button');button.type='button';button.className='amari-first-look__enter';button.textContent='Enter Amari';button.setAttribute('aria-label','Enter Amari'+(pack?' · '+title:''));
 const arrow=document.createElement('span');arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');button.append(arrow);
 const signature=document.createElement('p');signature.className='amari-first-look__signature';signature.textContent='Elevate your mind';
 // Sharing is a separate, deliberate gesture: it must not enter the pack or start any audio.
 const shareUrl='https://ftnplatform.org/amari-inniss/'+(countryMode?'us-dj-pack-2027/':'dj-pack-2027/');
 let shareButton=null;
 if(flowMode&&pack){
  const actions=document.createElement('div');actions.className='amari-first-look__actions';
  shareButton=document.createElement('button');shareButton.type='button';shareButton.className='amari-first-look__share';shareButton.textContent='Share the Love';shareButton.setAttribute('aria-label','Share the Love');
  const heart=document.createElement('span');heart.textContent='♡';heart.setAttribute('aria-hidden','true');shareButton.prepend(heart);
  const status=document.createElement('p');status.className='amari-first-look__share-status';status.setAttribute('role','status');status.hidden=true;
  const manual=document.createElement('input');manual.className='amari-first-look__share-link';manual.type='url';manual.readOnly=true;manual.value=shareUrl;manual.setAttribute('aria-label','Copy this link to share Amari');manual.hidden=true;
  let sharing=false;
  shareButton.addEventListener('click',async()=>{
   if(sharing||finished||entering)return;
   sharing=true;shareButton.disabled=true;status.hidden=true;manual.hidden=true;
   track('share_click','share_the_love','native_share');
   const data={title:'Amari Inniss · '+title,text:'Share the love. Discover Amari Inniss and music without borders.',url:shareUrl};
   try{
    if(typeof navigator.share==='function'&&(typeof navigator.canShare!=='function'||navigator.canShare(data))){
     try{await navigator.share(data);return}catch(error){if(error?.name==='AbortError')return}
    }
    try{
     if(!navigator.clipboard?.writeText)throw new Error('Clipboard unavailable');
     await navigator.clipboard.writeText(shareUrl);status.textContent='Link copied. Share the love wherever you like.';status.hidden=false;
    }catch(error){
     status.textContent='Copy the link below to share the love.';status.hidden=false;manual.hidden=false;manual.focus();manual.select();
    }
   }finally{sharing=false;if(!finished&&!entering)shareButton.disabled=false}
  });
  actions.append(button,shareButton);
  copy.append(eyebrow,name,subtitle,actions,status,manual,signature);
 }else copy.append(eyebrow,name,subtitle,button,signature);
 o.append(photo,shade,geometry,copy);
 const previous=document.activeElement;let finished=false,entering=false,timeout,failSafe,readyTimer;
 function finish(reason='complete'){if(finished)return;finished=true;active=false;lastOutcome=reason;clearTimeout(timeout);clearTimeout(failSafe);clearTimeout(readyTimer);v.pause();o.remove();document.documentElement.classList.remove('amari-first-look-open');document.removeEventListener('keydown',skip);document.removeEventListener('focusin',skipFocus,true);releaseBoot();if(previous?.isConnected&&previous!==document.body&&intentional){try{previous.focus({preventScroll:true})}catch(e){}}onFinish?.();if(!countryNoExit&&!clubVideo)setTimeout(preloadClub,150)}
 function skip(e){if(e.key==='Escape')finish('skipped')}
 function skipFocus(e){if(e.target?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]'))finish('keyboard-skip')}
 function initReady(){if(finished)return;lastOutcome='awaiting-entry';o.dataset.portraitDecoded=String(p.naturalWidth>0);requestAnimationFrame(()=>requestAnimationFrame(()=>releaseBoot()))}
 // The initial full-screen portrait remains visible until the decoded version is in place.
 document.documentElement.classList.add('amari-first-look-open');document.body.append(o);
 p.addEventListener('load',initReady,{once:true});p.addEventListener('error',()=>finish('portrait-error'),{once:true});
 if(p.complete&&p.naturalWidth)initReady();
 if(typeof p.decode==='function')p.decode().then(initReady).catch(()=>{});
 failSafe=setTimeout(()=>{if(!p.naturalWidth)finish('portrait-load-timeout')},5000);
 // The voice-over belongs only to the entrance film, never to the music transports.
 button.addEventListener('click',()=>{
  if(finished||entering)return;entering=true;button.disabled=true;if(shareButton)shareButton.disabled=true;lastOutcome='playing';
  track('landing_view',intentional?'replay':'enter','website');
  let began=false,revealing=false;
  const reveal=()=>{if(finished||revealing)return;revealing=true;clearTimeout(timeout);o.dataset.stage='revealing';timeout=setTimeout(()=>finish(),530)};
  const begin=(motion)=>{if(finished||began)return;began=true;clearTimeout(readyTimer);
   if(motion)o.dataset.motion='playing';else v.pause();
   o.dataset.stage='tracing';try{travel.beginElement()}catch(e){}
   timeout=setTimeout(reveal,motion?(flowMode?12000:3380):1350);
  };
  // Start the spiral only once a decoded moving frame is ready. A stalled clip never traps a visitor.
  v.addEventListener('playing',()=>begin(true),{once:true});
  v.addEventListener('ended',()=>{if(flowMode&&began)reveal()},{once:true});
  v.addEventListener('error',()=>{if(flowMode&&began)reveal();else begin(false)},{once:true});
  readyTimer=setTimeout(()=>begin(false),flowMode?3000:800);
  // A single trusted click enables her voice. Preserve an already playing track during replay.
  const existingPlaying=['djAudio','upAudio'].some(id=>{const a=document.getElementById(id);return a&&!a.paused});
  v.muted=!!(intentional&&existingPlaying);v.defaultMuted=v.muted;v.volume=.9;v.playbackRate=1;
  v.play().catch(err=>{if(err?.name==='NotAllowedError'&&!began){v.muted=true;v.play().catch(()=>begin(false))}else begin(false)});
 });
 document.addEventListener('keydown',skip);document.addEventListener('focusin',skipFocus,true);
}
// A same-origin departure marker avoids showing two full transitions for one click.
function arrivalMarked(){
 try{const raw=sessionStorage.getItem('amari-door-arrival');if(!raw)return false;sessionStorage.removeItem('amari-door-arrival');const d=JSON.parse(raw);return d.path===location.pathname+location.search&&Date.now()-d.at<15000}catch(e){return false}
}
function arrivalMarker(u){
 if(u.origin===location.origin&&/^\/amari-inniss(?:\/|$)/.test(u.pathname)){
  try{sessionStorage.setItem('amari-door-arrival',JSON.stringify({path:u.pathname+u.search,at:Date.now()}))}catch(e){}
 }
}
function allowedDestination(value){
 try{const u=new URL(value,location.href);return /^https?:$/.test(u.protocol)&&!u.username&&!u.password&&!(u.origin===location.origin&&u.pathname==='/amari-inniss/doorway/')?u:null}catch(e){return null}
}
const countryNoExit=location.pathname.startsWith('/amari-inniss/us-dj-pack-2027/')||document.body?.dataset.packRegion==='us';
let clubVideo,clubPoster;
function preloadClub(){if(countryNoExit)return;clubPoster=new Image();clubPoster.src=mediaRoot+'club-exit-open.webp';
 clubVideo=document.createElement('video');clubVideo.className='amari-club-exit__video';clubVideo.playsInline=true;clubVideo.setAttribute('playsinline','');clubVideo.preload='auto';clubVideo.poster=clubPoster.src;
 const format=clubVideo.canPlayType('video/webm; codecs="vp9, opus"')?'webm':'mp4';clubVideo.src=mediaRoot+'club-exit-realistic.'+format;clubVideo.volume=.82;clubVideo.muted=false;clubVideo.defaultMuted=false;}
function clubExit(done){
 if(countryNoExit||REDUCE.matches||document.hidden||navigator.connection?.saveData){done();return}if(!clubVideo)preloadClub();
 let closed=false,timer,overlay,frameTick;const v=clubVideo;
 const finish=()=>{if(closed)return;closed=true;clearTimeout(timer);cancelAnimationFrame(frameTick);v?.pause();overlay?.remove();document.removeEventListener('keydown',escape);done()};
 const escape=e=>{if(e.key==='Escape')finish()};
 overlay=document.createElement('div');overlay.className='amari-club-exit';overlay.setAttribute('aria-hidden','true');overlay.dataset.stage='closing';
 const frame=document.createElement('div');frame.className='amari-club-exit__frame';frame.append(v);overlay.append(frame);document.body.append(overlay);
 v.muted=false;v.defaultMuted=false;v.playbackRate=1;v.currentTime=0;v.volume=.82;
 let closedFrame=false;const monitor=()=>{if(closed)return;if(v.currentTime>=1.79&&!closedFrame){closedFrame=true;overlay.dataset.stage='closed';}frameTick=requestAnimationFrame(monitor)};frameTick=requestAnimationFrame(monitor);
 v.addEventListener('ended',()=>{if(closed)return;overlay.dataset.stage='closed';clearTimeout(timer);timer=setTimeout(finish,300)},{once:true});v.addEventListener('error',finish,{once:true});
 document.addEventListener('keydown',escape);timer=setTimeout(finish,4500);
 // A trusted navigation click starts both film and Foley together. Browser policies may
 // restrict new-tab autoplay, in which case preserve the seamless visual exit without blocking navigation.
 v.play().catch(err=>{if(closed)return;if(err?.name==='NotAllowedError'){v.muted=true;v.play().catch(finish)}else finish()});
}
function exitTo(u,replace=false){
 if(departing)return;departing=true;
 const go=()=>{arrivalMarker(u);if(replace)location.replace(u.href);else location.assign(u.href)};
 clubExit(go);
}
function doorway(){
 const token=location.hash.slice(1);let payload;
 if(/^[0-9a-f-]{36}$/i.test(token)){
  try{const key='amari-door:'+token;payload=JSON.parse(localStorage.getItem(key)||'null');localStorage.removeItem(key)}catch(e){}
 }
 const u=payload&&typeof payload.at==='number'&&Date.now()-payload.at<45000&&Date.now()>=payload.at?allowedDestination(payload.href):null;
 if(!u){document.getElementById('doorStatus').textContent='This doorway has expired. Return to Amari to continue.';return}
 const link=document.getElementById('doorContinue');link.href=u.href;link.hidden=false;
 document.getElementById('doorStatus').textContent='Leaving Amari’s world…';
 try{window.opener=null}catch(e){}
 exitTo(u,true);
}
function initialize(){
 if(root.content==='exit'){doorway();return}
 // Direct arrivals get the full entrance; same-document anchors and internal door arrivals do not.
 if(location.hash.length<2&&!arrivalMarked()){if(document.hidden){const onVisible=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',onVisible);run()}};document.addEventListener('visibilitychange',onVisible)}else run()}
 else{arrivalMarked();releaseBoot();if(!countryNoExit)setTimeout(preloadClub,150)}
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
window.AmariReveal={get state(){return lastOutcome},replay:()=>{if(!active&&!REDUCE.matches){run({intentional:true})}}};
document.addEventListener('click',e=>{if(e.target.closest('[data-amari-reveal-replay]'))window.AmariReveal.replay()});
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;let u;try{u=new URL(a.href,location.href)}catch(e){return}
 if(u.pathname==='/amari-inniss/'&&location.pathname.includes('dj-pack-2027/'))track('amari_enter','full_site','website');
 if(u.hostname==='wa.me')track('share_click','whatsapp','whatsapp');
 if(u.hostname==='drive.google.com'&&u.pathname.includes('/drive/folders/'))track('track_view','pack_folder_download','google_drive');
});
document.addEventListener('click',e=>{
 if(countryNoExit||root.content==='exit'||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||REDUCE.matches||navigator.connection?.saveData)return;
 const a=e.target.closest('a[href]');if(!a||a.matches('.skip,.skip-link')||a.hasAttribute('download')||a.hasAttribute('data-amari-no-door'))return;
 const u=allowedDestination(a.href);if(!u)return;
 // A direct file download is not navigation out of the artist world; keep browser download activation intact.
 if(u.hostname==='drive.google.com'&&u.pathname==='/uc'&&u.searchParams.get('export')==='download')return;
 // Same-document jumps are not doorways. Native app schemes, downloads, modifier clicks and named targets stay native.
 if(u.origin===location.origin&&u.pathname===location.pathname&&u.search===location.search)return;
 const target=(a.target||'_self').toLowerCase();
 if(target==='_blank'){
  // One same-origin, short-lived intent token; not an externally controllable redirect URL.
  let token,key,child;try{token=crypto.randomUUID();key='amari-door:'+token;localStorage.setItem(key,JSON.stringify({href:u.href,at:Date.now()}));child=window.open('/amari-inniss/doorway/#'+token,'_blank');if(!child){localStorage.removeItem(key);return}try{child.opener=null}catch(e){}e.preventDefault();setTimeout(()=>{try{localStorage.removeItem(key)}catch(e){}},45000)}catch(err){if(key){try{localStorage.removeItem(key)}catch(e){}}return}
 }else if(target==='_self'||target===''){e.preventDefault();if(!departing)exitTo(u)}
});
})();
