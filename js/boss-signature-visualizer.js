/* Boss Entertainment TT Signature Spectrum — one reusable, audio-reactive player component. */
const graphByAudio=new WeakMap();
let sharedContext=null;
let manifestPromise;
const LYRIC_URL='/assets/amari-inniss/lyrics/signature-lyrics.json?v=20261226.2';
function manifest(){if(!manifestPromise)manifestPromise=fetch(LYRIC_URL,{credentials:'same-origin'}).then(r=>r.ok?r.json():{}).catch(()=>({}));return manifestPromise;}
function loadStyle(){if(document.querySelector('link[data-boss-signature]'))return;const el=document.createElement('link');el.rel='stylesheet';el.href='/css/boss-signature-player.css?v=20261226.3';el.dataset.bossSignature='';document.head.append(el)}
function makeGraph(audio){
 let g=graphByAudio.get(audio);if(g)return g;
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
 try{if(!sharedContext||sharedContext.state==='closed')sharedContext=new AC();g={ctx:sharedContext,source:null,analyser:null,output:null};graphByAudio.set(audio,g);return g}catch(e){return null}
}
export function mountSignature(audio,host,getTrackId=()=>audio.dataset.id||''){
 if(!audio||!host)return {arm:()=>Promise.resolve(),setTrack:()=>{}};
 loadStyle();host.classList.add('boss-signature');host.innerHTML='<div class="bsp-label"><strong>BOSS ENTERTAINMENT TT</strong><span class="bsp-status">SIGNATURE SPECTRUM</span></div><canvas aria-hidden="true" class="bsp-canvas" width="640" height="80"></canvas><div class="bsp-lyrics" aria-label="Lyrics" hidden><span class="bsp-lyrics-label">LYRICS</span><div class="bsp-crawl"><span>Choose a track to play</span></div></div>';
 const canvas=host.querySelector('canvas'),pen=canvas.getContext('2d'),status=host.querySelector('.bsp-status'),crawl=host.querySelector('.bsp-crawl'),words=crawl.querySelector('span'),lyricLabel=host.querySelector('.bsp-lyrics-label'),lyricRow=host.querySelector('.bsp-lyrics');
 let mixGain=1,raf=0,graph=null,frequency=null,wave=null,lastTrack='',entry=null,token=0,lastCue=-1,sizing=null,timer=0;
 const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 function connectGraph(restoreGain=false){
  if(!graph||graph.ctx.state!=='running')return false;
  const ctx=graph.ctx;
  if(!graph.source){
   // Build and connect the output chain before rerouting the native element.
   // A suspended or denied context must never capture the element (silent playback).
   try{
    const analyser=ctx.createAnalyser(),output=ctx.createGain();analyser.fftSize=1024;analyser.smoothingTimeConstant=.76;output.gain.value=mixGain;analyser.connect(output);output.connect(ctx.destination);
    const source=ctx.createMediaElementSource(audio);graph.source=source;
    try{source.connect(analyser)}catch(e){try{source.connect(ctx.destination)}catch(_){}return false}
    graph.analyser=analyser;graph.output=output;
   }catch(e){return false}
  }
  if(!graph.analyser||!graph.output)return false;
  if(restoreGain){const p=graph.output.gain,t=ctx.currentTime;p.cancelScheduledValues(t);p.setValueAtTime(mixGain,t)}
  frequency=new Uint8Array(graph.analyser.frequencyBinCount);wave=new Uint8Array(graph.analyser.fftSize);
  if(!audio.paused)start();return true;
 }
 function arm(){
  graph=makeGraph(audio);if(!graph)return Promise.resolve(false);
  // Called directly from the trusted play gesture. Resume immediately, never await
  // it before native media.play(), and retry on later gestures if interrupted.
  if(graph.ctx.state==='running')return Promise.resolve(connectGraph());
  try{return Promise.resolve(graph.ctx.resume()).then(()=>connectGraph(true),()=>false)}catch(e){return Promise.resolve(false)}
 }
 function resize(){let w=canvas.clientWidth||host.clientWidth||640,h=canvas.clientHeight||62,dpr=Math.min(2,window.devicePixelRatio||1);if(!sizing||sizing.w!==w||sizing.h!==h){canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));sizing={w,h,dpr};pen.setTransform(dpr,0,0,dpr,0,0)}return sizing}
 function draw(active){
  const {w,h}=resize();pen.clearRect(0,0,w,h);pen.fillStyle='#09090b';pen.fillRect(0,0,w,h);const center=h*.52,n=Math.max(24,Math.min(76,Math.round(w/9))),edge=10,gap=(w-2*edge)/(n-1);
  if(active&&graph?.analyser&&frequency&&wave){graph.analyser.getByteFrequencyData(frequency);graph.analyser.getByteTimeDomainData(wave)}else{active=false}
  let bass=0;if(active)for(let i=1;i<10;i++)bass+=frequency[i]/(9*255);
  pen.strokeStyle=active?'rgba(239,51,67,'+(0.3+0.5*bass)+')':'#69313a';pen.lineWidth=.8;pen.beginPath();pen.moveTo(edge,center);pen.lineTo(w-edge,center);pen.stroke();
  for(let i=0;i<n;i++){
    let u=i/(n-1),index=Math.min(frequency?.length-1||500,Math.round(Math.pow(1+u*10,2.2)-1)),am=active?Math.pow(frequency[index]/255,1.3):0,x=edge+i*gap,count=active?Math.max(1,Math.round(am*5)):1;
    for(let j=0;j<count;j++){let y=center-(j+1)*Math.max(3.6,h*.086);pen.fillStyle=j===count-1?'#fff':'#ed3446';pen.globalAlpha=active?(.42+.52*am):.54;pen.beginPath();pen.arc(x,y,j===count-1?1.55:1.14,0,Math.PI*2);pen.fill();
      if(active&&j<count-1){pen.fillStyle='#bf2337';pen.globalAlpha=.45;pen.beginPath();pen.arc(x,center+(j+1)*Math.max(3.6,h*.086),1.02,0,Math.PI*2);pen.fill()}
    }
  }
  pen.globalAlpha=1;pen.strokeStyle=active?'#f7f5f4':'#c6bfc0';pen.lineWidth=1.35;pen.beginPath();
  for(let x=edge;x<=w-edge;x+=2){const at=Math.floor((x-edge)/(w-2*edge)*(wave?.length-1||1023)),y=active?center+(wave[at]-128)/128*h*.36:center;if(x===edge)pen.moveTo(x,y);else pen.lineTo(x,y)}pen.stroke();
  status.textContent=active?'LIVE • BEAT RESPONSE':'SIGNATURE SPECTRUM';
 }
 function loop(ts){if(audio.paused||audio.ended){raf=0;draw(false);return}if(ts-timer>32){timer=ts;draw(true)}raf=requestAnimationFrame(loop)}
 function start(){if(reduced){draw(!audio.paused);return}if(!raf)raf=requestAnimationFrame(loop)}
 function stop(){if(raf)cancelAnimationFrame(raf);raf=0;draw(false)}
 function showLine(s,animate=false,seconds=null){words.textContent=s;words.classList.remove('bsp-marquee');if(animate&&!reduced)requestAnimationFrame(()=>{if(words.scrollWidth>crawl.clientWidth){words.style.setProperty('--bsp-duration',(Number.isFinite(seconds)?Math.max(1,seconds):Math.max(6,words.scrollWidth/48))+'s');words.classList.add('bsp-marquee')}})}
 function updateLyrics(){if(!entry)return;if(entry.timing==='timed'&&Array.isArray(entry.cues)){const t=audio.currentTime||0;let i=entry.cues.findIndex(c=>t>=c.start&&t<(c.end??c.start+5));if(i!==lastCue){lastCue=i;const cue=i>=0?entry.cues[i]:null;const section=entry.alignment==='auto-section'||entry.alignment==='archive-stanza';showLine(cue?.text||'♪',Boolean(cue&&section),cue?Math.max(1,cue.end-cue.start):null)}}}
 async function setTrack(id=getTrackId()){if(!id||id===lastTrack)return;lastTrack=id;let k=++token;entry=null;lastCue=-2;lyricRow.hidden=true;showLine('');let m=await manifest();if(k!==token)return;const candidate=m[id]||null;if(candidate?.timing==='timed'&&Array.isArray(candidate.cues)&&candidate.cues.some(c=>typeof c.text==='string'&&c.text.trim()&&Number.isFinite(c.start))){entry=candidate;lyricRow.hidden=false;lyricLabel.textContent='LYRICS';updateLyrics()}else{entry=null;lyricRow.hidden=true;showLine('')}}
 function play(){host.dataset.playing='true';setTrack();arm();start()}
 function pause(){host.dataset.playing='false';stop()}
 audio.addEventListener('play',play);audio.addEventListener('pause',pause);audio.addEventListener('ended',pause);audio.addEventListener('loadedmetadata',()=>{setTrack();draw(!audio.paused)});audio.addEventListener('timeupdate',()=>{setTrack();updateLyrics();if(reduced)draw(!audio.paused)});audio.addEventListener('error',pause);
 if(window.ResizeObserver)new ResizeObserver(()=>draw(!audio.paused)).observe(canvas);
 setTrack();draw(false);
 function setMixGain(value,seconds=0){mixGain=Math.max(0,Math.min(1,value));if(!graph?.output||graph.ctx.state!=='running')return false;const p=graph.output.gain,t=graph.ctx.currentTime;p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);if(seconds>0)p.linearRampToValueAtTime(mixGain,t+seconds);else p.setValueAtTime(mixGain,t);return true}
 return {arm,setTrack,setMixGain};
}

