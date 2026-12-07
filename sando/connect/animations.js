/* ==========================================================
FTN Platform — Sando Connect
animations.js
Version: 1.0.0

Purpose
- Lightweight UI animation helpers
- No frameworks
- No external libraries
- Uses CSS transitions and requestAnimationFrame only

Browser Global:
window.FTNAnimations
========================================================== */

(function () {
"use strict";

const ACTIVE = new WeakMap();

function fadeIn(el,duration=300){
  el=resolve(el); if(!el) return;
  el.style.opacity="0";
  el.style.transition=`opacity ${duration}ms ease`;
  requestAnimationFrame(()=>el.style.opacity="1");
}

function fadeOut(el,duration=300){
  el=resolve(el); if(!el) return;
  el.style.transition=`opacity ${duration}ms ease`;
  el.style.opacity="0";
}

function slideUp(el,duration=350){
  el=resolve(el); if(!el) return;
  el.animate([
    {transform:"translateY(16px)",opacity:0},
    {transform:"translateY(0)",opacity:1}
  ],{duration,easing:"ease-out",fill:"forwards"});
}

function pulse(el){
  el=resolve(el); if(!el) return;
  el.classList.add("ftn-pulse");
  setTimeout(()=>el.classList.remove("ftn-pulse"),1200);
}

function countTo(el,end,duration=800){
  el=resolve(el); if(!el) return;
  cancel(el);
  end=Number(end)||0;
  const start=Number((el.textContent||"0").replace(/[^\d.-]/g,""))||0;
  const t0=performance.now();

  function frame(now){
    const p=Math.min((now-t0)/duration,1);
    const v=Math.round(start+(end-start)*p);
    el.textContent=new Intl.NumberFormat().format(v);
    if(p<1){
      ACTIVE.set(el,requestAnimationFrame(frame));
    }
  }
  ACTIVE.set(el,requestAnimationFrame(frame));
}

function highlight(el){
  el=resolve(el); if(!el) return;
  el.classList.add("ftn-highlight");
  setTimeout(()=>el.classList.remove("ftn-highlight"),1500);
}

function resolve(el){
  if(typeof el==="string") return document.querySelector(el);
  return el;
}

function cancel(el){
  const id=ACTIVE.get(el);
  if(id) cancelAnimationFrame(id);
}

function injectStyles(){
  if(document.getElementById("ftnAnimationStyles")) return;

  const s=document.createElement("style");
  s.id="ftnAnimationStyles";
  s.textContent=`
  .ftn-pulse{
    animation:ftnPulse 1.2s ease;
  }

  .ftn-highlight{
    animation:ftnHighlight 1.5s ease;
  }

  @keyframes ftnPulse{
    0%{transform:scale(1)}
    50%{transform:scale(1.03)}
    100%{transform:scale(1)}
  }

  @keyframes ftnHighlight{
    0%{box-shadow:0 0 0 rgba(215,25,32,0)}
    50%{box-shadow:0 0 24px rgba(215,25,32,.45)}
    100%{box-shadow:0 0 0 rgba(215,25,32,0)}
  }`;
  document.head.appendChild(s);
}

const api={
  fadeIn,
  fadeOut,
  slideUp,
  pulse,
  countTo,
  highlight,
  injectStyles
};

window.FTNAnimations=api;

if(document.readyState==="loading"){
  document.addEventListener("DOMContentLoaded",injectStyles,{once:true});
}else{
  injectStyles();
}

})();
