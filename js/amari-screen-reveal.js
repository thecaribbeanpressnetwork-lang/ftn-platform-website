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
const silentWink=document.documentElement.hasAttribute('data-amari-silent-wink');
const portraitFile=silentWink?'amari-flow-wink-poster-v2.webp':flowMode?'amari-flow-welcome-poster-v1.webp':'amari-portrait-'+entryEdition+'-v2.webp';
const motionFile=silentWink?('amari-flow-wink-v2.'+(document.createElement('video').canPlayType('video/webm; codecs="vp9"')?'webm':'mp4')):(flowMode?'amari-flow-welcome-v1.':'amari-welcome-'+entryEdition+'-v1.')+(document.createElement('video').canPlayType('video/webm; codecs="vp9, opus"')?'webm':'mp4');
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
// The pack's share action belongs to the revealed site, never to the automatic intro.
function installShare(){
 if(!flowMode)return;
 const shareButton=document.querySelector('[data-amari-share-love]'),status=document.querySelector('[data-amari-share-status]'),manual=document.querySelector('[data-amari-share-link]');
 if(!shareButton||!status||!manual)return;
 const title=countryMode?'U.S. & Canada Radio & DJ Pack':'Caribbean Radio & DJ Pack';
 const shareUrl='https://ftnplatform.org/amari-inniss/'+(countryMode?'us-dj-pack-2027/':'dj-pack-2027/');
 manual.value=shareUrl;
 let sharing=false;
 shareButton.addEventListener('click',async()=>{
  if(sharing)return;sharing=true;shareButton.disabled=true;status.hidden=true;manual.hidden=true;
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
  }finally{sharing=false;shareButton.disabled=false}
 });
}
function run({intentional=false,onFinish}={}){
 if(active||REDUCE.matches||document.hidden||navigator.connection?.saveData||(!intentional&&window.__amariDoorBootExpired)||document.activeElement?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]')){releaseBoot();onFinish?.();return}
 active=true;lastOutcome='loading';
 const pack=flowMode;
 const title=countryMode?'U.S. & Canada Radio & DJ Pack':pack?'Caribbean Radio & DJ Pack':'Music without borders';
 const o=document.createElement('section');o.className='amari-first-look';o.dataset.theme=countryMode?'country':'caribbean';o.dataset.stage='loading';
 o.setAttribute('role','region');o.setAttribute('aria-label','Welcome to Amari');
 const photo=document.createElement('div');photo.className='amari-first-look__photo';
 const p=document.createElement('img');p.alt='Amari Inniss in the recording studio';p.src=mediaRoot+portraitFile;p.className='amari-first-look__portrait';p.decoding='async';
 const v=document.createElement('video');v.className='amari-first-look__motion';v.src=mediaRoot+motionFile;v.poster=p.src;v.muted=silentWink;v.defaultMuted=silentWink;v.playsInline=true;v.preload='auto';v.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 720 1280');svg.setAttribute('preserveAspectRatio','xMidYMid slice');svg.setAttribute('aria-hidden','true');svg.classList.add('amari-first-look__spiral');
 const [x,y]=silentWink?[385,318]:flowMode?[385,330]:countryMode?[389.73,405.91]:[412.77,405.14];
 const travel=fibonacciArtwork(svg,ns,x,y);photo.append(p,v,svg);
 const geometry=document.createElement('div');geometry.className='amari-first-look__geometry';
 // Founder-directed hidden-in-plain-sight motif: the numbers live on the doorway rail,
 // never as a caption over Amari's face. Old unrelated entrance versions stay unchanged.
 if(silentWink){geometry.classList.add('amari-first-look__geometry--engraved');geometry.setAttribute('aria-hidden','true')}
 const geometryTitle=document.createElement('span');geometryTitle.textContent=silentWink?'φ 1.6180339':'FIBONACCI / φ 1.618034';
 const geometrySequence=document.createElement('span');geometrySequence.textContent=silentWink?'0 1 1 2 3 5 8 13 21 34 55':'0 · 1 · 1 · 2 · 3 · 5 · 8 · 13 · 21 · 34 · 55';
 geometry.append(geometryTitle,geometrySequence);
 const shade=document.createElement('div');shade.className='amari-first-look__shade';
 const copy=document.createElement('div');copy.className='amari-first-look__copy';
 const eyebrow=document.createElement('p');eyebrow.className='amari-first-look__eyebrow';eyebrow.textContent=pack?'2027 / RADIO & LIVE':'THE OFFICIAL SITE';
 const name=document.createElement('h1');name.textContent='Amari Inniss';
 const subtitle=document.createElement('p');subtitle.className='amari-first-look__title';subtitle.textContent=title;
 // Native autoplay policy may require a gesture for sound; the visual never waits for one.
 const soundButton=document.createElement('button');soundButton.type='button';soundButton.className='amari-first-look__sound';soundButton.textContent='Sound on';soundButton.setAttribute('aria-label','Enable welcome sound');soundButton.hidden=true;
 const signature=document.createElement('p');signature.className='amari-first-look__signature';signature.textContent='Elevate your mind';
 copy.append(eyebrow,name,subtitle,soundButton,signature);o.append(photo,shade,geometry,copy);
 const previous=document.activeElement;let finished=false,started=false,began=false,revealing=false,timeout,failSafe,readyTimer,frame;
 function finish(reason='complete'){if(finished)return;finished=true;active=false;lastOutcome=reason;clearTimeout(timeout);clearTimeout(failSafe);clearTimeout(readyTimer);cancelAnimationFrame(frame);v.pause();o.remove();document.documentElement.classList.remove('amari-first-look-open');document.removeEventListener('keydown',skip);document.removeEventListener('focusin',skipFocus,true);releaseBoot();if(previous?.isConnected&&previous!==document.body&&intentional){try{previous.focus({preventScroll:true})}catch(e){}}onFinish?.()}
 function skip(e){if(e.key==='Escape')finish('skipped')}
 function skipFocus(e){if(e.target?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]'))finish('keyboard-skip')}
 // Map the actual last point of the Fibonacci path from its SVG viewBox into
 // viewport pixels. The centered slice/desktop photo crop is accounted for.
 function spiralEndpoint(){
  let point;try{const q=svg.createSVGPoint();q.x=x;q.y=y;point=q.matrixTransform(svg.getScreenCTM())}catch(e){}
  if(!point||!Number.isFinite(point.x)||!Number.isFinite(point.y)){
   const r=svg.getBoundingClientRect(),scale=Math.max(r.width/720,r.height/1280);
   point={x:r.left+(r.width-720*scale)/2+x*scale,y:r.top+(r.height-1280*scale)/2+y*scale};
  }
  return {x:Math.max(0,Math.min(innerWidth,point.x)),y:Math.max(0,Math.min(innerHeight,point.y))};
 }
 function reveal(){
  if(finished||revealing)return;revealing=true;clearTimeout(timeout);soundButton.hidden=true;lastOutcome='revealing';
  const end=spiralEndpoint(),radius=Math.hypot(Math.max(end.x,innerWidth-end.x),Math.max(end.y,innerHeight-end.y))+24;
  o.style.setProperty('--amari-origin-x',end.x+'px');o.style.setProperty('--amari-origin-y',end.y+'px');o.style.setProperty('--amari-hole','0px');
  o.dataset.revealOrigin=end.x.toFixed(1)+','+end.y.toFixed(1);o.dataset.stage='revealing';
  const at=performance.now(),duration=650;
  const tick=now=>{if(finished)return;const t=Math.min(1,(now-at)/duration);const ease=1-Math.pow(1-t,3);o.style.setProperty('--amari-hole',radius*ease+'px');if(t<1)frame=requestAnimationFrame(tick);else finish()};
  frame=requestAnimationFrame(tick);timeout=setTimeout(()=>finish(),duration+250);
 }
 function begin(motion){
  if(finished||began)return;began=true;clearTimeout(readyTimer);lastOutcome='playing';releaseBoot();
  if(motion)o.dataset.motion='playing';else{v.pause();soundButton.hidden=true}
  // The tracing endpoint and final frame coincide. If video is unavailable,
  // continue the decorative trace on the already-decoded portrait.
  const seconds=motion&&Number.isFinite(v.duration)?Math.max(.8,Math.min(8,v.duration)):2.8;
  o.style.setProperty('--amari-trace-duration',seconds+'s');travel.setAttribute('dur',seconds+'s');
  o.dataset.stage='tracing';try{travel.beginElement()}catch(e){}
  timeout=setTimeout(reveal,Math.round(seconds*1000)+(motion?150:0));
 }
 function start(){
  if(finished||started)return;started=true;lastOutcome='starting';o.dataset.portraitDecoded=String(p.naturalWidth>0);
  releaseBoot();track('landing_view',intentional?'replay':'automatic_entry','website');
  v.addEventListener('playing',()=>{if(began&&o.dataset.motion!=='playing'){v.pause();return}begin(true)},{once:true});
  v.addEventListener('ended',()=>{if(began)reveal();else begin(false)},{once:true});
  v.addEventListener('error',()=>{if(began)reveal();else begin(false)},{once:true});
  readyTimer=setTimeout(()=>begin(false),flowMode?2500:1600);
  // Interim approved silent Flow wink has no audio track. Never expose an unusable sound option.
  if(silentWink){v.muted=true;v.defaultMuted=true;v.playbackRate=1;v.play().catch(()=>begin(false));return;}
  const existingPlaying=['djAudio','upAudio'].some(id=>{const a=document.getElementById(id);return a&&!a.paused});
  v.muted=!!(intentional&&existingPlaying);v.defaultMuted=v.muted;v.volume=.9;v.playbackRate=1;
  // Attempt unmuted immediately. If the browser rejects autoplay with sound,
  // switch to visual autoplay; this is never another entry gate.
  v.play().catch(err=>{
   if(finished||began)return;
   if(err?.name==='NotAllowedError'){
    v.muted=true;v.defaultMuted=true;soundButton.hidden=false;
    v.play().catch(()=>begin(false))
   }else begin(false)
  });
 }
 soundButton.addEventListener('click',()=>{
  if(finished||revealing||silentWink)return;
  v.muted=false;v.defaultMuted=false;
  v.play().then(()=>{soundButton.hidden=true}).catch(()=>{v.muted=true;v.defaultMuted=true;v.play().catch(()=>{});});
 });
 function initReady(){if(finished||started||!p.naturalWidth)return;requestAnimationFrame(()=>{if(!finished)start()})}
 // The initial fullscreen photo is already painted by the synchronous boot.
 document.documentElement.classList.add('amari-first-look-open');document.body.append(o);
 p.addEventListener('load',initReady,{once:true});p.addEventListener('error',()=>finish('portrait-error'),{once:true});
 if(p.complete&&p.naturalWidth)initReady();
 if(typeof p.decode==='function')p.decode().then(initReady).catch(()=>{});
 failSafe=setTimeout(()=>{if(!started)finish('portrait-load-timeout')},5000);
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
const countryNoExit=flowMode||location.pathname==='/amari-inniss/'||location.pathname.startsWith('/amari-inniss/us-dj-pack-2027/')||document.body?.dataset.packRegion==='us'||root.content==='exit';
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
 installShare();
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
 // Internal site navigation remains native, with no second decorative intro.
 if(countryNoExit&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&(!a.target||a.target==='_self')&&u.origin===location.origin&&u.pathname!==location.pathname&&!u.hash&&['/amari-inniss/','/amari-inniss/dj-pack-2027/','/amari-inniss/us-dj-pack-2027/'].includes(u.pathname))arrivalMarker(u);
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
