/* Original BOSS screen transition. Canvas geometry only; actual page remains interactive. */
(function(){
'use strict';
const PHI=(1+Math.sqrt(5))/2,D=5.75,VISUAL_D=3.9,SPIRAL_READY=3.20,SPIRAL_HOLD_END=4.30;
const REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('meta[name="amari-screen-reveal"]');
if(!root||/[?&]amari-gate-preview\b/.test(location.search))return;
const mediaRoot='/assets/amari-inniss/entrance/';
const countryMode=document.documentElement.dataset.amariDoorTheme==='country';
const entryEdition=countryMode?'us-canada':'caribbean';
const portraitFile='amari-portrait-'+entryEdition+'-v1.webp';
const motionStem='amari-voice-driven-'+entryEdition+'-v1.';
const SEG={
'0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg','7':'abc','8':'abcdefg','9':'abcdfg'
};
const clamp=x=>Math.min(1,Math.max(0,x));const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
function segmentDisplay(label,value){
 const box=document.createElement('div');box.className='amari-screen-reveal__display';
 const lbl=document.createElement('label');lbl.textContent=label;box.append(lbl);
 const digits=document.createElement('div');digits.className='amari-screen-reveal__segments';
 [...value].forEach(c=>{const digit=document.createElement('span');
 if(c==='.'){digit.className='amari-screen-reveal__decimal';digits.append(digit);return}
 digit.className='amari-screen-reveal__digit';
 for(const s of 'abcdefg'){const seg=document.createElement('i');if((SEG[c]||'').includes(s))seg.className='on';digit.append(seg)}
 digits.append(digit)});box.append(digits);return box;
}
function golden(w,h){
 const portrait=h>=w,dw=portrait?w:h,dh=portrait?h:w;
 let side=Math.min(dw*.94,dh*.94/PHI),x=(dw-side)/2,y=(dh-side*PHI)/2,a=side,b=side*PHI;
 const rects=[[x,y,x+a,y+b]],pts=[];
 for(let i=0;i<12;i++){
 let s,sx,sy,cx,cy,A,B;
 switch(i%4){
 case 0:s=a;sx=x;sy=y;cx=x+a;cy=y+a;A=-Math.PI/2;B=-Math.PI;y+=s;b-=s;break;
 case 1:s=b;sx=x;sy=y;cx=x+s;cy=y;A=Math.PI;B=Math.PI/2;x+=s;a-=s;break;
 case 2:s=a;sx=x;sy=y+b-s;cx=x;cy=y+b-s;A=Math.PI/2;B=0;b-=s;break;
 default:s=b;sx=x+a-s;sy=y;cx=x+a-s;cy=y+s;A=0;B=-Math.PI/2; a-=s;
 }
 rects.push([sx,sy,sx+s,sy+s]);let n=Math.max(4,Math.ceil(s*Math.PI/2/2.5));
 for(let j=0;j<=n;j++){const th=A+(B-A)*j/n;pts.push([cx+s*Math.cos(th),cy+s*Math.sin(th)])}
 }
 let pole=[x+a/2,y+b/2];
 if(!portrait){const rot=p=>[dh-p[1],p[0]];return{rects:rects.map(r=>[dh-r[3],r[0],dh-r[1],r[2]]),pts:pts.map(rot),pole:rot(pole)}}
 return{rects,pts,pole};
}
// Reflect the golden construction so the small coil sits high; uniformly scale/translate
// it around the measured brow landmark. No change to the ratios or quarter-circle geometry.
function browSpiral(original,w,h,anchor){
 const reflectedPole=[original.pole[0],h-original.pole[1]],r=original.rects[0],outer=[r[0],h-r[3],r[2],h-r[1]],margin=Math.max(8,Math.min(w,h)*.025);
 const spans=[reflectedPole[0]-outer[0],reflectedPole[1]-outer[1],outer[2]-reflectedPole[0],outer[3]-reflectedPole[1]];
 const available=[anchor[0]-margin,anchor[1]-margin,w-margin-anchor[0],h-margin-anchor[1]];
 const scale=Math.max(.20,Math.min(1,...spans.map((s,i)=>s>0?available[i]/s:1)));
 const map=p=>[anchor[0]+(p[0]-reflectedPole[0])*scale,anchor[1]+(h-p[1]-reflectedPole[1])*scale];
 return {rects:original.rects.map(r=>{const a=map(r.slice(0,2)),b=map(r.slice(2));return[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])] }),pts:original.pts.map(map),pole:anchor};
}
function track(name,action,destination){
 try{window.FTN?.Analytics?.track(name,{product:'amari_dj_pack',action,destination,campaign:'dj-pack-2027'})}catch(e){}
}
const releaseBoot=()=>window.__amariDoorBootRelease?.();
let active=false,lastOutcome='idle',departing=false;
function createOverlay(speaking){
 const o=document.createElement('div');o.className='amari-screen-reveal';if(countryMode)o.dataset.theme='country';o.setAttribute('aria-hidden','true');o.style.opacity='0';
 const glass=document.createElement('div');glass.className='amari-screen-reveal__glass';
 const poster=document.createElement('img');poster.className='amari-screen-reveal__poster';poster.alt='';poster.src=mediaRoot+(speaking?portraitFile:'amari-screen-poster.webp');
 const v=speaking?document.createElement('video'):null;
 if(v){v.className='amari-screen-reveal__motion';v.muted=false;v.defaultMuted=false;v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';v.poster=poster.src;
  const format=v.canPlayType('video/mp4; codecs="avc1.42C01F, mp4a.40.2"')?'mp4':'webm';v.src=mediaRoot+motionStem+format;v.volume=1;v.playbackRate=1;}
 const shade=document.createElement('div');shade.className='amari-screen-reveal__shade';
 const hardware=document.createElement('img');hardware.className='amari-screen-reveal__hardware';hardware.alt='';hardware.src=mediaRoot+(countryMode?'us-radio-studio-frame.webp':'amari-screen-hardware.webp');
 const staticSignal=document.createElement('img');staticSignal.className='amari-screen-reveal__signal-static';staticSignal.alt='';staticSignal.src=mediaRoot+'amari-screen-signal-board.webp';
 const signalWrap=document.createElement('div');signalWrap.className='amari-screen-reveal__signal-wrap';
 const signal=document.createElement('img');signal.className='amari-screen-reveal__signal-board';signal.alt='';signal.src=mediaRoot+'amari-screen-signal-board.webp';signalWrap.append(signal);
 const optics=document.createElement('div');optics.className='amari-screen-reveal__optics';
 glass.append(poster);if(v)glass.append(v);glass.append(shade,staticSignal,signalWrap,hardware,optics);
 const canvas=document.createElement('canvas');canvas.className='amari-screen-reveal__math';
 const r=document.createElement('div');r.className='amari-screen-reveal__readouts';r.append(segmentDisplay('Golden ratio φ', '1.618034'),segmentDisplay('A4 tuning reference · Hz','432.0000'));
 const f=document.createElement('div');f.className='amari-screen-reveal__third amari-screen-reveal__display';f.innerHTML='<label>Golden ratio inverse · 0.618034</label><div class="amari-screen-reveal__fib-label">Fibonacci sequence</div><div class="amari-screen-reveal__fib">03 05 08 13 21 34 55</div>';
 const slogan=document.createElement('div');slogan.className='amari-screen-reveal__slogan';slogan.textContent='ELEVATE YOUR MIND';
 const edge=document.createElement('div');edge.className='amari-screen-reveal__edge';
 if(countryMode){const brand=document.createElement('div');brand.className='amari-country-door-brand';brand.textContent='AMARI INNISS  •  U.S. RADIO';const genres=document.createElement('small');genres.textContent='COUNTRY  ·  R&B  ·  HIP-HOP  ·  REGGAE';brand.append(genres);glass.append(brand);}
 o.append(glass,canvas,r,f,slogan,edge);document.body.append(o);
 return{o,poster,v,hardware,staticSignal,signal,signalWrap,canvas,r,f,slogan,edge,glass};
}
function run({intentional=false,direction='entry',onFinish}={}){
 const exiting=false,speaking=true,maxLoad=12000;
 if(active||REDUCE.matches||document.hidden||(!intentional&&window.__amariDoorBootExpired)||(!exiting&&document.activeElement?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]'))){releaseBoot();onFinish?.();return}
 active=true;lastOutcome='loading';const q=createOverlay(speaking);let w=0,h=0,geo,chip,facePole;const ctx=q.canvas.getContext('2d');if(!ctx){active=false;lastOutcome='canvas-unavailable';q.o.remove();releaseBoot();onFinish?.();return}let frame,finished=false,watchdog,loadWatchdog,gateTimer,start=0,started=false,elapsed=0,lastFrame=0,paused=false,rate=1,playGeneration=0,buffering=false,portraitDecoded=false,gatePending=false;
 const duration=D;
 // Native video presentation is the clock for geometry; do not spend GPU time on a separate RAF while video decodes.
 const videoClock=typeof q.v.requestVideoFrameCallback==='function';
 function cancelFrame(){if(frame!=null){if(videoClock)q.v.cancelVideoFrameCallback(frame);else cancelAnimationFrame(frame);frame=null}}
 function nextFrame(){frame=videoClock?q.v.requestVideoFrameCallback((now,meta)=>draw(now,meta)):requestAnimationFrame(draw)}
 const controls=document.createElement('div');controls.className='amari-door-controls';controls.hidden=true;controls.setAttribute('role','group');controls.setAttribute('aria-label','Doorway playback controls');
 function control(action,label){const button=document.createElement('button');button.type='button';button.dataset.action=action;button.textContent=label;controls.append(button);return button}
 const pauseButton=control('pause','Pause'),replayButton=control('replay','Replay'),continueButton=control('continue','Continue'); let awaitingSound=false; const entryLabel=location.pathname.includes('/us-dj-pack-2027/')?'Enter Amari · U.S. DJ Pack':location.pathname.includes('/dj-pack-2027/')?'Enter Amari · Caribbean DJ Pack':'Enter Amari';
 function syncReplayButton(){replayButton.textContent=awaitingSound?entryLabel:'Replay';replayButton.setAttribute('aria-label',awaitingSound?entryLabel:'Replay Amari’s opening with sound');controls.dataset.voice=awaitingSound?'awaiting-gesture':'on';pauseButton.disabled=awaitingSound;continueButton.hidden=awaitingSound;if(!controls.hidden)positionReadouts();}
 syncReplayButton();
 pauseButton.setAttribute('aria-label','Pause doorway');continueButton.setAttribute('aria-label','Skip animation and continue');
 document.body.append(controls);const previousFocus=document.activeElement;
 // Voice stays at its natural tempo; golden geometry takes longer and holds as a readable diagram.
 function timeline(){if(elapsed<SPIRAL_READY)return 2.12*elapsed/SPIRAL_READY;if(elapsed<SPIRAL_HOLD_END)return 2.12;return 2.12+(VISUAL_D-2.12)*(elapsed-SPIRAL_HOLD_END)/(D-SPIRAL_HOLD_END)}
 function armWatchdog(){clearTimeout(watchdog);if(paused||finished)return;const checkpoint=q.v.currentTime;watchdog=setTimeout(()=>{if(finished||paused)return;if(q.v.ended||q.v.currentTime>=duration){finish('complete');return}if(q.v.currentTime>checkpoint+.05){armWatchdog();return}finish('media-stalled')},maxLoad)}
 function togglePause(){
  if(finished||!start||buffering)return;
  paused=!paused;
  pauseButton.textContent=paused?'Resume':'Pause';pauseButton.setAttribute('aria-label',paused?'Resume doorway':'Pause doorway');controls.dataset.paused=String(paused);
  if(paused){clearTimeout(watchdog);cancelFrame();q.v?.pause();lastOutcome='paused'}
  else{lastFrame=performance.now();lastOutcome=exiting?'leaving':'playing';if(q.v)q.v.play().catch(e=>finish('media-play-'+(e?.name||'rejected')));nextFrame();armWatchdog()}
 }
 // Replay is a real visitor gesture: restart both the picture and its embedded voice.
 function replayOpening(){
  if(finished||!started)return;
  awaitingSound=false;buffering=true;const attempt=++playGeneration;start=performance.now();clearTimeout(loadWatchdog);clearTimeout(watchdog);q.v.pause();q.v.muted=false;q.v.defaultMuted=false;q.v.volume=1;if(q.v.readyState>0&&q.v.currentTime>0)q.v.currentTime=0;q.v.playbackRate=1;rate=1;elapsed=0;paused=false;
  pauseButton.textContent='Pause';pauseButton.setAttribute('aria-label','Pause doorway');controls.dataset.paused='false';controls.dataset.speed='1';lastFrame=performance.now();
  cancelFrame();q.v.classList.remove('is-presented');paint(0);syncReplayButton();delete q.o.dataset.firstVideoFrame;
  lastOutcome='buffering';replayButton.textContent='Opening…';replayButton.disabled=true;pauseButton.disabled=true;armWatchdog();
  q.v.play().then(()=>{if(finished||attempt!==playGeneration)return;buffering=false;if(q.v.readyState>=2&&q.v.videoWidth>0)q.v.classList.add('is-ready');replayButton.disabled=false;syncReplayButton();lastOutcome='playing';lastFrame=performance.now();nextFrame();armWatchdog()}).catch(()=>{if(finished||attempt!==playGeneration)return;buffering=false;replayButton.disabled=false;showSoundGate()});
 }
 replayButton?.addEventListener('click',replayOpening);
 pauseButton.addEventListener('click',togglePause);continueButton.addEventListener('click',()=>finish('skipped'));
 // Keep the entire data panel above the real control bar, including mobile browser toolbars.
 function positionReadouts(){
  if(controls.hidden)return;
  const o=q.o.getBoundingClientRect(),c=controls.getBoundingClientRect(),f=q.f.getBoundingClientRect(),portrait=h>=w;
  const overlapsX=f.right>c.left+1&&f.left<c.right-1;
  const bottom=Math.ceil(Math.max(o.height*(portrait?.12:.07),overlapsX?o.bottom-c.top+12:0));
  q.o.style.setProperty('--readout-bottom',bottom+'px');
  const sloganBottom=Math.ceil(Math.max(portrait?o.height*.25:Math.max(o.height*.24,72),bottom+q.f.getBoundingClientRect().height+12));
  q.o.style.setProperty('--slogan-bottom',sloganBottom+'px');
 }
 function resize(){
  w=window.innerWidth;h=window.innerHeight;const dpr=Math.min(w<=900?1:1.5,devicePixelRatio||1);
  q.canvas.width=Math.round(w*dpr);q.canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  const portrait=h>=w,dw=portrait?w:h,dh=portrait?h:w,boardHeight=Math.max(dh,dw*1672/941),processorY=Math.max(0,dh-.095*boardHeight);chip=portrait?[dw*.50,processorY]:[processorY,dw*.50];
  // The original 720×1280 held-gaze frame has its between-brows landmark at (387,337).
  // Use the same object-fit cover crop and actual rendered video box, in either orientation.
  const box=(q.v||q.poster).getBoundingClientRect(),outer=q.o.getBoundingClientRect(),sc=Math.max(box.width/720,box.height/1280),ox=(box.width-720*sc)*.5,oy=(box.height-1280*sc)*(portrait?.5:.26);
  const anchor=countryMode?[389.73,405.91]:[412.77,405.14]; // measured brow anchors in each 720x1280 portrait
  facePole=[box.left-outer.left+ox+anchor[0]*sc,box.top-outer.top+oy+anchor[1]*sc];
  geo=browSpiral(golden(w,h),w,h,facePole);geo.pts.push(facePole);
  q.o.style.setProperty('--rx',facePole[0]+'px');q.o.style.setProperty('--ry',facePole[1]+'px');if(start&&paused)paint(timeline());positionReadouts();
 }
 const finish=(reason='complete')=>{if(finished)return;finished=true;active=false;lastOutcome=typeof reason==='string'?reason:'asset-error';clearTimeout(watchdog);clearTimeout(loadWatchdog);clearTimeout(gateTimer);playGeneration++;cancelFrame();q.v?.pause();q.o.remove();releaseBoot();const returnFocus=controls.contains(document.activeElement);controls.remove();if(returnFocus&&!exiting&&previousFocus?.isConnected){try{previousFocus.focus({preventScroll:true})}catch(e){}}window.removeEventListener('resize',resize);window.visualViewport?.removeEventListener('resize',positionReadouts);window.visualViewport?.removeEventListener('scroll',positionReadouts);document.removeEventListener('keydown',skip);document.removeEventListener('pointerdown',skipPointer,true);document.removeEventListener('focusin',skipFocus,true);onFinish?.();if(!countryNoExit&&!clubVideo)setTimeout(preloadClub,150);};
 const skip=e=>{if(e.key==='Escape')finish('skipped')};const skipFocus=e=>{if(!exiting&&e.target?.matches?.('a.skip[href^="#"],a.skip-link[href^="#"]'))finish('keyboard-skip')};const skipPointer=e=>{if(e.target?.closest?.('.amari-door-controls')||paused||awaitingSound||buffering)return;finish('skipped')};
 resize();window.addEventListener('resize',resize,{passive:true});window.visualViewport?.addEventListener('resize',positionReadouts,{passive:true});window.visualViewport?.addEventListener('scroll',positionReadouts,{passive:true});document.addEventListener('keydown',skip);document.addEventListener('pointerdown',skipPointer,true);document.addEventListener('focusin',skipFocus,true);
 if(intentional)track('landing_view','replay','website');
 q.o.dataset.direction=direction;q.o.dataset.speaking=String(speaking);
 // The portrait and intentional Enter button are available even when video is slow.
 // Do not silently discard an opening simply because a cellular asset took >2.45s.
 function showSoundGate(){
  if(finished)return;
  // A hardware aperture is never exposed without the decoded portrait under it.
  // Keep the initial full-screen boot portrait mounted while the real stage is painted.
  if(!portraitDecoded){gatePending=true;return}
  gatePending=false;awaitingSound=true;buffering=false;clearTimeout(loadWatchdog);clearTimeout(watchdog);cancelFrame();q.v.pause();q.v.muted=false;
  if(q.v.readyState>0&&q.v.currentTime>0)q.v.currentTime=0;elapsed=0;
  q.v.classList.remove('is-presented');
  q.v.classList.toggle('is-ready',q.v.readyState>=2&&q.v.videoWidth>0);
  lastOutcome='awaiting-gesture';controls.hidden=false;controls.dataset.paused='false';controls.dataset.speed='1';paint(0);q.o.dataset.stage='awaiting-sound';
  q.o.style.opacity='1';replayButton.disabled=false;syncReplayButton();positionReadouts();
  // Two real paint opportunities establish the new portrait before removing the first.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!finished&&portraitDecoded)releaseBoot()}));
 }
 const startMotion=()=>{if(finished)return;const decoded=q.v.readyState>=2&&q.v.videoWidth>0;
  if(decoded)q.v.classList.add('is-ready');
  if(!started&&decoded&&q.poster.complete&&q.poster.naturalWidth&&q.hardware.complete&&q.hardware.naturalWidth&&(countryMode||(q.signal.complete&&q.signal.naturalWidth))){started=true;clearTimeout(gateTimer);showSoundGate()}
 };
 function decodePortrait(){
  if(finished||portraitDecoded)return;
  const ready=()=>{if(finished||portraitDecoded||!q.poster.naturalWidth)return;portraitDecoded=true;q.o.dataset.portraitDecoded='true';if(gatePending)showSoundGate();else startMotion()};
  if(typeof q.poster.decode==='function')q.poster.decode().then(ready).catch(()=>{if(q.poster.complete&&q.poster.naturalWidth)ready()});else ready();
 }
 q.v.addEventListener('loadeddata',startMotion);q.poster.addEventListener('load',decodePortrait,{once:true});
 q.poster.addEventListener('error',()=>finish('portrait-error'),{once:true});
 q.hardware.addEventListener('load',startMotion,{once:true});q.signal.addEventListener('load',startMotion,{once:true});
 // Native decoding and the compositor's presented-frame event are deliberately distinct.
 decodePortrait();
 // Opening is always served as one synchronized audiovisual asset. A failed codec is
 // retried once using the other container, never switching to a muted or independent voice.
 let formatFallback=false;
 q.v.addEventListener('error',()=>{if(finished)return;if(!formatFallback){formatFallback=true;playGeneration++;clearTimeout(watchdog);q.v.classList.remove('is-ready','is-presented');q.v.src=mediaRoot+motionStem+(q.v.src.endsWith('.mp4')?'webm':'mp4');q.v.load();started=true;showSoundGate();return}finish('video-error-'+(q.v.error?.code||'unknown'))});
 q.v.addEventListener('ended',()=>finish('complete'),{once:true});
 gateTimer=setTimeout(()=>{if(!started&&!finished){started=true;showSoundGate()}},900);
 loadWatchdog=setTimeout(()=>{if(!finished&&!portraitDecoded)finish('portrait-load-timeout')},maxLoad);
 startMotion();
 function draw(now,meta){
  if(finished||paused||awaitingSound)return;if(document.hidden){if(!paused)togglePause();return}
  // mediaTime is the timestamp of the frame the compositor is actually presenting.
  // On older browsers the native media clock is the fallback.
  elapsed=Math.max(0,meta?.mediaTime??q.v.currentTime);
  if(q.o.dataset.firstVideoFrame===undefined){q.o.dataset.firstVideoFrame=elapsed.toFixed(3);q.v.classList.add('is-presented')}
  if(!videoClock&&now-lastFrame<1000/24){nextFrame();return}lastFrame=now;
  if(elapsed>=duration){finish();return}
  paint(timeline());nextFrame();
 }
 function paint(t){
  const holding=!exiting&&elapsed>=SPIRAL_READY&&elapsed<SPIRAL_HOLD_END;
  q.o.dataset.stage=exiting?'departure':holding?'hold':elapsed>=SPIRAL_HOLD_END?'reveal':'rising';
  let intro=ease(t/.52),gridIn=ease((t-.13)/.52),read=ease((t-.22)/.52)*(1-ease((t-2.77)/.50));
  q.r.style.opacity=read;q.f.style.opacity=read*.92;q.slogan.style.opacity=ease((t-.48)/.35)*(1-ease((t-2.71)/.54));
  let contraction=ease((t-2.15)/.85),sc=1-.94*contraction,target=geo.pole,T=p=>[target[0]+(p[0]-geo.pole[0])*sc,target[1]+(p[1]-geo.pole[1])*sc];
  ctx.clearRect(0,0,w,h);
  let ga=gridIn*(1-ease((t-2.55)/1.06));
  ctx.lineWidth=1;ctx.strokeStyle='rgba(235,162,60,'+(.52*ga)+')';
  for(let j=0;j<geo.rects.length;j++){const r=geo.rects[j],p=T(r.slice(0,2)),p2=T(r.slice(2));ctx.globalAlpha=j===0?1:.65;ctx.strokeRect(p[0],p[1],p2[0]-p[0],p2[1]-p[1])}
  ctx.globalAlpha=1;
  // The signal rises from the actual lower processor into the spiral, then travels from its inner coil outward to the eyes.
  const pointCount=geo.pts.length,up=ease((t-.12)/1.85),lead=Math.min(pointCount-1,Math.floor((pointCount-1)*up)),trailStart=Math.max(0,lead-Math.max(25,Math.floor(pointCount*.32))),trailEnd=Math.min(pointCount,lead+1);
  function path(begin,end,width,color,blur){ctx.beginPath();for(let j=begin;j<end;j++){const p=T(geo.pts[j]);if(j===begin)ctx.moveTo(...p);else ctx.lineTo(...p)}ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=width;ctx.strokeStyle=color;ctx.shadowColor='#ff9714';ctx.shadowBlur=w<=900?blur*.50:blur;ctx.stroke();ctx.shadowBlur=0}
  const glow=intro*(1-ease((t-2.92)/.40)),feed=ease(t/.34),p0=chip,p1=h>=w?[chip[0],chip[1]-h*.08]:[chip[0]-w*.08,chip[1]],p2=geo.pts[0];
  const feedPoint=k=>k<.5?[p0[0]+(p1[0]-p0[0])*k*2,p0[1]+(p1[1]-p0[1])*k*2]:[p1[0]+(p2[0]-p1[0])*(k-.5)*2,p1[1]+(p2[1]-p1[1])*(k-.5)*2];
  ctx.beginPath();for(let i=0;i<=24;i++){const p=feedPoint(feed*i/24);if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p)}ctx.strokeStyle='rgba(242,156,34,'+(.65*intro*(1-ease((t-1.8)/.85)))+')';ctx.lineWidth=1.6;ctx.shadowColor='#ff9714';ctx.shadowBlur=w<=900?4:8;ctx.stroke();ctx.shadowBlur=0;
  path(0,pointCount,Math.max(.7,1.0*sc),'rgba(192,122,30,'+(.21*ga)+')',0);
  path(0,trailEnd,Math.max(1,3.0*sc),'rgba(232,57,4,'+(.72*glow)+')',12);
  path(trailStart,trailEnd,Math.max(1.3,4.8*sc),'rgba(255,94,10,'+(.88*glow)+')',16);
  path(trailStart,trailEnd,Math.max(.9,1.6*sc),'rgba(255,227,145,'+(.93*glow)+')',5);
  if(holding){const gentle=.57+.045*Math.sin(elapsed*2.3);path(0,pointCount,3.4,'rgba(238,76,10,'+gentle+')',13);path(0,pointCount,1.4,'rgba(255,222,132,'+gentle+')',6);}
  // Flame tongues lift from the energized conductor, including the full held spiral, not merely the tip.
  if(glow>.04){const reach=holding?pointCount-1:lead;for(let j=7;j<reach;j+=13){
    const p=T(geo.pts[j]),phase=j*.67+elapsed*4.1,base=2.4*sc,len=(5+6*(.5+.5*Math.sin(phase)))*sc;
    const drift=Math.sin(phase*.7)*4*sc,alpha=(.32+.22*(.5+.5*Math.sin(phase)))*glow;
    const gr=ctx.createLinearGradient(p[0],p[1],p[0]+drift,p[1]-len);
    gr.addColorStop(0,'rgba(255,218,95,'+alpha+')');gr.addColorStop(.38,'rgba(255,105,13,'+(alpha*.9)+')');gr.addColorStop(1,'rgba(213,35,3,0)');
    ctx.beginPath();ctx.moveTo(p[0]-base,p[1]);ctx.quadraticCurveTo(p[0]+drift-base,p[1]-len*.48,p[0]+drift,p[1]-len);ctx.quadraticCurveTo(p[0]+drift+base*2,p[1]-len*.38,p[0]+base,p[1]);ctx.closePath();ctx.fillStyle=gr;ctx.fill();
  }}
  // Localized fine fire filaments trace the rising conductor without a strobe.
  for(let k=0;k<5;k++){const begin=trailStart,end=trailEnd;ctx.beginPath();for(let j=begin;j<end;j++){const p=T(geo.pts[j]),j0=j-begin,amp=(3+k*2.8)*Math.sin(Math.PI*j0/Math.max(1,end-begin-1))*sc,px=p[0]+Math.sin(j0*.17+elapsed*5+k*2)*amp,py=p[1]-Math.abs(Math.cos(j0*.12+elapsed*5+k*2))*amp;if(j===begin)ctx.moveTo(px,py);else ctx.lineTo(px,py)}ctx.strokeStyle=(k%2?'rgba(255,159,30,':'rgba(232,57,7,')+(.58*glow)+')';ctx.lineWidth=Math.max(.7,(1.8-k*.20)*sc);ctx.shadowColor='#ff7811';ctx.shadowBlur=w<=900?3:6;ctx.stroke();ctx.shadowBlur=0}
  const spark=holding||contraction>.2?geo.pole:t<.25?feedPoint(feed):T(geo.pts[lead]);q.o.dataset.spiralDirection='inward';q.o.dataset.spiralProgress=String(up.toFixed(3));
  q.o.style.setProperty('--signal-x',(100*spark[0]/w).toFixed(2)+'%');q.o.style.setProperty('--signal-y',(100*spark[1]/h).toFixed(2)+'%');
  q.o.style.setProperty('--signal-opacity',.29*intro*(1-ease((t-2.88)/.48)));
  q.o.style.setProperty('--static-signal',.035*intro*(1-ease((t-2.85)/.48)));
  // REAL page underneath grows as a hole in the translucent visual layer.
  const emerge=ease((t-2.87)/.87),radius=emerge*Math.hypot(Math.max(facePole[0],w-facePole[0]),Math.max(facePole[1],h-facePole[1]))*1.08;
  q.o.style.setProperty('--hole',radius+'px');q.o.style.setProperty('--visual',(.94+.04*intro)*(1-ease((t-2.70)/.48)));q.o.style.setProperty('--hardware',.82+.13*ease(t/.28));
  // Depth comes from different optical planes, fixed to the animation timeline (including pause/slow).
  q.o.style.setProperty('--optics',.24*ease(t/.45)*(1-ease((t-3.02)/.50)));
  q.o.style.setProperty('--fade',1-ease((t-3.17)/.50));
  // Symbolic A4=432 Hz octave mapping: 432*2^40 Hz corresponds to ~631 nm.
  // Screen RGB is an artistic approximation; a small, gently fading copper point, never a strobe.
  const warm=ease((t-1.53)/.59),coreAlpha=ease((t-.3)/.45)*(1-ease((t-3.56)/.34));
  if(coreAlpha>0){
   const cx=facePole[0],cy=facePole[1],radius=2.6+1.4*contraction,halo=10+4*contraction;
   const g=Math.round(219-89*warm),b=Math.round(142-51*warm);
   const soft=ctx.createRadialGradient(cx,cy,radius*.4,cx,cy,halo);
   soft.addColorStop(0,'rgba(255,183,93,'+(.28*coreAlpha)+')');
   soft.addColorStop(1,'rgba(255,161,91,0)');
   ctx.fillStyle=soft;ctx.beginPath();ctx.arc(cx,cy,halo,0,2*Math.PI);ctx.fill();
   ctx.beginPath();ctx.arc(cx,cy,radius,0,2*Math.PI);
   ctx.fillStyle='rgba(255,'+g+','+b+','+(.88*coreAlpha)+')';ctx.fill();
  }
  q.edge.style.opacity=gridIn*(1-ease((t-3.65)/.24))*.75;
 }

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
