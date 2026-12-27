/* BOSS First Look: a photographic entrance and a single elegant golden spiral. */
(function(){
'use strict';
const REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('meta[name="amari-screen-reveal"]');
if(!root||/[?&]amari-gate-preview\b/.test(location.search))return;
const mediaRoot='/assets/amari-inniss/entrance/';
const countryMode=document.documentElement.dataset.amariDoorTheme==='country';
const entryEdition=countryMode?'us-canada':'caribbean';
const portraitFile='amari-portrait-'+entryEdition+'-v1.webp';
const releaseBoot=()=>window.__amariDoorBootRelease?.();
let active=false,lastOutcome='idle',departing=false;
function track(name,action,destination){try{window.FTN?.Analytics?.track(name,{product:'amari_dj_pack',action,destination,campaign:'dj-pack-2027'})}catch(e){}}
function spiralPath(x,y){
 // The golden logarithmic spiral shrinks by phi on each inward quarter turn.
 const phi=(1+Math.sqrt(5))/2,k=2*Math.log(phi)/Math.PI,points=[];
 for(let i=0;i<=360;i++){const a=i/360*3.5*Math.PI,r=445*Math.exp(-k*a),angle=1.05+a;points.push([x+r*Math.cos(angle),y+r*Math.sin(angle)])}
 points.push([x,y]);return points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
}
function startExistingPlayer(){
 const dj=document.getElementById('djAudio'),toggle=document.getElementById('toggle');
 if(dj&&toggle&&dj.src&&dj.paused){dj.muted=false;toggle.click();return}
 const audio=document.getElementById('upAudio');
 // Use the site's existing player and lead selection, never a second audio source.
 if(location.pathname==='/amari-inniss/'&&audio&&audio.paused){
   const button=document.querySelector('#main .u-play[data-track="one-for-the-road"]');
   if(button){audio.muted=false;button.click()}
 }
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
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 720 1280');svg.setAttribute('preserveAspectRatio','xMidYMid slice');svg.setAttribute('aria-hidden','true');svg.classList.add('amari-first-look__spiral');
 const [x,y]=countryMode?[389.73,405.91]:[412.77,405.14],d=spiralPath(x,y);
 const trace=document.createElementNS(ns,'path');trace.setAttribute('d',d);trace.setAttribute('pathLength','1');trace.setAttribute('class','amari-first-look__trace');
 const glow=document.createElementNS(ns,'path');glow.setAttribute('d',d);glow.setAttribute('pathLength','1');glow.setAttribute('class','amari-first-look__stroke');
 svg.append(trace,glow);photo.append(p,svg);
 const shade=document.createElement('div');shade.className='amari-first-look__shade';
 const copy=document.createElement('div');copy.className='amari-first-look__copy';
 const eyebrow=document.createElement('p');eyebrow.className='amari-first-look__eyebrow';eyebrow.textContent=pack?'2027  /  RADIO & LIVE':'THE OFFICIAL SITE';
 const name=document.createElement('h1');name.textContent='Amari Inniss';
 const subtitle=document.createElement('p');subtitle.className='amari-first-look__title';subtitle.textContent=title;
 const button=document.createElement('button');button.type='button';button.className='amari-first-look__enter';button.textContent='Enter Amari';button.setAttribute('aria-label','Enter Amari'+(pack?' · '+title:''));
 const arrow=document.createElement('span');arrow.textContent='↗';arrow.setAttribute('aria-hidden','true');button.append(arrow);
 const signature=document.createElement('p');signature.className='amari-first-look__signature';signature.textContent='Elevate your mind';
 copy.append(eyebrow,name,subtitle,button,signature);o.append(photo,shade,copy);
 const previous=document.activeElement;let finished=false,entering=false,timeout,failSafe,readyTimer;
 function finish(reason='complete'){if(finished)return;finished=true;active=false;lastOutcome=reason;clearTimeout(timeout);clearTimeout(failSafe);clearTimeout(readyTimer);o.remove();document.documentElement.classList.remove('amari-first-look-open');document.removeEventListener('keydown',skip);document.removeEventListener('focusin',skipFocus,true);releaseBoot();if(previous?.isConnected&&previous!==document.body&&intentional){try{previous.focus({preventScroll:true})}catch(e){}}onFinish?.();if(!countryNoExit&&!clubVideo)setTimeout(preloadClub,150)}
 function skip(e){if(e.key==='Escape')finish('skipped')}
 function skipFocus(e){if(e.target?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]'))finish('keyboard-skip')}
 function initReady(){if(finished)return;lastOutcome='awaiting-entry';o.dataset.portraitDecoded=String(p.naturalWidth>0);requestAnimationFrame(()=>requestAnimationFrame(()=>releaseBoot()))}
 // The initial full-screen portrait remains visible until the decoded version is in place.
 document.documentElement.classList.add('amari-first-look-open');document.body.append(o);
 p.addEventListener('load',initReady,{once:true});p.addEventListener('error',()=>finish('portrait-error'),{once:true});
 if(p.complete&&p.naturalWidth)initReady();
 if(typeof p.decode==='function')p.decode().then(initReady).catch(()=>{});
 failSafe=setTimeout(()=>{if(!p.naturalWidth)finish('portrait-load-timeout')},5000);
 // If the DJ module is still initializing, wait briefly for its existing transport to be available.
 const control=document.getElementById('controls');
 if(!intentional&&pack&&control?.hidden){button.disabled=true;const deadline=performance.now()+3000;const wait=()=>{if(finished)return;if(!control.hidden||performance.now()>=deadline){button.disabled=false;return}readyTimer=setTimeout(wait,50)};wait()}
 button.addEventListener('click',()=>{
  if(finished||entering)return;entering=true;button.disabled=true;lastOutcome='playing';o.dataset.stage='tracing';track('landing_view',intentional?'replay':'enter','website');
  // Only a deliberate user click starts existing music. A replay never toggles or restarts a track.
  if(!intentional)startExistingPlayer();
  timeout=setTimeout(()=>{if(finished)return;o.dataset.stage='revealing';timeout=setTimeout(()=>finish(),530)},1050);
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
