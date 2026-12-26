/* Original BOSS screen transition. Canvas geometry only; actual page remains interactive. */
(function(){
'use strict';
const PHI=(1+Math.sqrt(5))/2,D=3.9;
const REDUCE=window.matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('meta[name="amari-screen-reveal"]');
if(!root||/[?&]amari-gate-preview\b/.test(location.search))return;
const mediaRoot='/assets/amari-inniss/entrance/';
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
function track(name,action,destination){
 try{window.FTN?.Analytics?.track(name,{product:'amari_dj_pack',action,destination,campaign:'dj-pack-2027'})}catch(e){}
}
let active=false,lastOutcome='idle';
function createOverlay(){
 const o=document.createElement('div');o.className='amari-screen-reveal';o.setAttribute('aria-hidden','true');o.style.opacity='0';
 const glass=document.createElement('div');glass.className='amari-screen-reveal__glass';
 const poster=document.createElement('img');poster.className='amari-screen-reveal__poster';poster.alt='';poster.src=mediaRoot+'amari-screen-poster.webp';
 const v=document.createElement('video');v.className='amari-screen-reveal__motion';v.muted=true;v.defaultMuted=true;v.setAttribute('muted','');v.playsInline=true;v.setAttribute('playsinline','');v.preload='auto';
 const format=v.canPlayType('video/webm; codecs="vp9"')?'webm':'mp4';v.src=mediaRoot+'amari-screen-motion.'+format;
 const shade=document.createElement('div');shade.className='amari-screen-reveal__shade';
 const hardware=document.createElement('img');hardware.className='amari-screen-reveal__hardware';hardware.alt='';hardware.src=mediaRoot+'amari-screen-hardware.webp';
 glass.append(poster,v,shade,hardware);
 const canvas=document.createElement('canvas');canvas.className='amari-screen-reveal__math';
 const r=document.createElement('div');r.className='amari-screen-reveal__readouts';r.append(segmentDisplay('Golden ratio', '1.618034'),segmentDisplay('Chosen A4 reference · Hz','432.0000'));
 const f=document.createElement('div');f.className='amari-screen-reveal__third amari-screen-reveal__display';f.innerHTML='<label>Golden ratio inverse · 0.618034</label><div class="amari-screen-reveal__fib">FIB 08 13 21 34 55</div>';
 const slogan=document.createElement('div');slogan.className='amari-screen-reveal__slogan';slogan.textContent='ELEVATE YOUR MIND';
 const edge=document.createElement('div');edge.className='amari-screen-reveal__edge';
 o.append(glass,canvas,r,f,slogan,edge);document.body.append(o);
 return{o,poster,v,hardware,canvas,r,f,slogan,edge,glass};
}
function run({intentional=false}={}){
 if(active||REDUCE.matches||document.hidden||navigator.connection?.saveData)return;
 active=true;lastOutcome='loading';const q=createOverlay();let w=0,h=0,geo,chip;const ctx=q.canvas.getContext('2d');if(!ctx){active=false;lastOutcome='canvas-unavailable';q.o.remove();return}let frame,finished=false,watchdog,loadWatchdog;
 function resize(){
  w=window.innerWidth;h=window.innerHeight;const dpr=Math.min(2.5,devicePixelRatio||1);
  q.canvas.width=Math.round(w*dpr);q.canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  geo=golden(w,h);chip=h>=w?[w*.50,h*.905]:[w*.905,h*.50];q.o.style.setProperty('--rx',chip[0]+'px');q.o.style.setProperty('--ry',chip[1]+'px');
 }
 const finish=(reason='complete')=>{if(finished)return;finished=true;active=false;lastOutcome=typeof reason==='string'?reason:'asset-error';clearTimeout(watchdog);clearTimeout(loadWatchdog);cancelAnimationFrame(frame);q.v.pause();q.o.remove();window.removeEventListener('resize',resize);document.removeEventListener('keydown',skip);document.removeEventListener('pointerdown',skipPointer,true);};
 const skip=e=>{if(e.key==='Escape')finish('skipped')};const skipPointer=()=>finish('skipped');
 resize();window.addEventListener('resize',resize,{passive:true});document.addEventListener('keydown',skip);document.addEventListener('pointerdown',skipPointer,true);
 if(intentional)track('landing_view','replay','website');
 const loadStart=performance.now();let start=0,started=false;
 const startMotion=()=>{if(finished||started||performance.now()-loadStart>2450||q.v.readyState<2||!q.hardware.complete||!q.hardware.naturalWidth)return;
  started=true;
  q.v.play().then(()=>{if(finished)return;q.v.classList.add('is-ready');start=performance.now();lastOutcome='playing';q.o.style.opacity='1';frame=requestAnimationFrame(draw);watchdog=setTimeout(()=>finish('complete'),4100)}).catch(e=>finish('media-play-'+(e?.name||'rejected')));
 };
 q.v.addEventListener('loadeddata',startMotion,{once:true});q.hardware.addEventListener('load',startMotion,{once:true});
 q.v.addEventListener('error',()=>finish('video-error-'+(q.v.error?.code||'unknown')),{once:true});q.poster.addEventListener('error',()=>finish('poster-error'),{once:true});q.hardware.addEventListener('error',()=>finish('hardware-error'),{once:true});
 startMotion();loadWatchdog=setTimeout(()=>{if(!start&&!finished)finish('asset-timeout-video='+q.v.readyState+'-hardware='+q.hardware.naturalWidth)},2600);
 function draw(now){
  let t=(now-start)/1000;if(t>=D||document.hidden){finish();return}
  let intro=ease(t/.52),gridIn=ease((t-.13)/.52),read=ease((t-.22)/.52)*(1-ease((t-2.77)/.50));
  q.r.style.opacity=read;q.f.style.opacity=read*.92;q.slogan.style.opacity=ease((t-.48)/.35)*(1-ease((t-2.71)/.54));
  let contraction=ease((t-2.15)/.85),sc=1-.94*contraction,target=[geo.pole[0]*(1-contraction)+chip[0]*contraction,geo.pole[1]*(1-contraction)+chip[1]*contraction],T=p=>[target[0]+(p[0]-geo.pole[0])*sc,target[1]+(p[1]-geo.pole[1])*sc];
  ctx.clearRect(0,0,w,h);
  let ga=gridIn*(1-ease((t-2.55)/1.06));
  ctx.lineWidth=1;ctx.strokeStyle='rgba(235,162,60,'+(.52*ga)+')';
  for(let j=0;j<geo.rects.length;j++){const r=geo.rects[j],p=T(r.slice(0,2)),p2=T(r.slice(2));ctx.globalAlpha=j===0?1:.65;ctx.strokeRect(p[0],p[1],p2[0]-p[0],p2[1]-p[1])}
  ctx.globalAlpha=1;const count=Math.max(2,Math.min(geo.pts.length,Math.floor(geo.pts.length*ease((t-.07)/2.20))));const tail=Math.max(0,count-Math.floor(geo.pts.length*.42));
  function path(begin,end,width,color,blur){ctx.beginPath();for(let j=begin;j<end;j++){const p=T(geo.pts[j]);if(j===begin)ctx.moveTo(...p);else ctx.lineTo(...p)}ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=width;ctx.strokeStyle=color;ctx.shadowColor='#ff9714';ctx.shadowBlur=blur;ctx.stroke();ctx.shadowBlur=0}
  let glow=intro*(1-ease((t-2.92)/.40));path(0,geo.pts.length,Math.max(.7,1.0*sc),'rgba(192,122,30,'+(.21*ga)+')',0);path(0,count,Math.max(1,2.2*sc),'rgba(232,111,14,'+(.55*glow)+')',10);path(tail,count,Math.max(1,3.4*sc),'rgba(255,210,110,'+glow+')',14);
  // Fine fiery ribbons follow the current path into the processor, never a flashing strobe.
  for(let k=0;k<3;k++){const begin=Math.max(tail,count-70-k*25);ctx.beginPath();for(let j=begin;j<count;j++){const p=T(geo.pts[j]),j0=j-begin,amp=(3+k*3)*Math.sin(Math.PI*j0/Math.max(1,count-begin-1))*sc,px=p[0]+Math.sin(j0*.14+t*5+k*2)*amp,py=p[1]+Math.cos(j0*.14+t*5+k*2)*amp;if(j===begin)ctx.moveTo(px,py);else ctx.lineTo(px,py)}ctx.strokeStyle='rgba(255,139,31,'+(.4*glow)+')';ctx.lineWidth=Math.max(.6,1.3*sc);ctx.stroke()}
  // REAL page underneath grows as a hole in the translucent visual layer.
  const emerge=ease((t-2.87)/.87),radius=emerge*Math.hypot(Math.max(chip[0],w-chip[0]),Math.max(chip[1],h-chip[1]))*1.08;
  q.o.style.setProperty('--hole',radius+'px');q.o.style.setProperty('--visual',(.20+.58*intro)*(1-ease((t-2.70)/.48)));q.o.style.setProperty('--hardware',.95*ease(t/.28));q.o.style.setProperty('--fade',1-ease((t-3.17)/.50));
  q.edge.style.opacity=gridIn*(1-ease((t-3.65)/.24))*.75;
  frame=requestAnimationFrame(draw);
 }

}
// No artificial traffic, no forced loop, no access to hardware. Real browser pageviews are tracked by the existing site analytics.
// Once page assets are ready, overlay runs once; users can access content underneath and use Escape/reduced motion.
if(!REDUCE.matches&&location.hash.length<2){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>run(),{once:true});else run()}
function electronicFoley(){
 try{
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  const ctx=new A();if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  const a=ctx.currentTime;
  // An original quiet electronic activation effect, not a song; 432 Hz reference chime.
  const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type='sine';osc.frequency.setValueAtTime(432,a);
  gain.gain.setValueAtTime(0,a);gain.gain.linearRampToValueAtTime(.027,a+.14);gain.gain.exponentialRampToValueAtTime(.0002,a+1.3);
  osc.connect(gain);gain.connect(ctx.destination);osc.start(a);osc.stop(a+1.4);
  const sweep=ctx.createOscillator(),g=ctx.createGain();sweep.type='sine';sweep.frequency.setValueAtTime(190,a+.30);sweep.frequency.exponentialRampToValueAtTime(46,a+2.1);g.gain.setValueAtTime(.0001,a);g.gain.linearRampToValueAtTime(.045,a+.8);g.gain.exponentialRampToValueAtTime(.0001,a+2.5);sweep.connect(g);g.connect(ctx.destination);sweep.start(a+.30);sweep.stop(a+2.55);setTimeout(()=>ctx.close().catch(()=>{}),2900);
 }catch(e){}
}
window.AmariReveal={get state(){return lastOutcome},replay:()=>{if(!active&&!REDUCE.matches){electronicFoley();run({intentional:true})}}};
document.addEventListener('click',e=>{if(e.target.closest('[data-amari-reveal-replay]'))window.AmariReveal.replay()});
document.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(!a)return;let u;try{u=new URL(a.href,location.href)}catch(e){return}
 if(u.pathname==='/amari-inniss/'&&location.pathname.includes('/dj-pack-2027/'))track('amari_enter','full_site','website');
 if(u.hostname==='wa.me')track('share_click','whatsapp','whatsapp');
 if(u.hostname==='drive.google.com'&&u.pathname.includes('/drive/folders/'))track('track_view','pack_folder_download','google_drive');
});
})();
