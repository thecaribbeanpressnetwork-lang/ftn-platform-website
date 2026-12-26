/* Independent decorative pulses, never analytics events or fabricated measurements. */
(function(){
'use strict';
const surface=document.querySelector('.momentum');
if(!surface||typeof Element.prototype.animate!=='function')return;
const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
const nodes=[...surface.querySelectorAll('.momentum-arrow,.momentum-trend-line,.momentum-trend-point')];
const timers=new Set(),running=new Set();let enabled=false;
const between=(min,max)=>min+Math.random()*(max-min);
function schedule(node,delay){
 if(!enabled)return;
 const timer=setTimeout(()=>{timers.delete(timer);pulse(node)},delay);timers.add(timer);
}
function pulse(node){
 if(!enabled)return;
 const arrow=node.classList.contains('momentum-arrow'),point=node.classList.contains('momentum-trend-point');
 const duration=between(750,1400),peak=between(.30,.47);
 let frames;
 if(arrow){
  frames=[{opacity:.64,color:'#35a85e',transform:'translateY(0) scale(.96)',filter:'drop-shadow(0 0 1px #25bd5c50)',offset:0},
  {opacity:1,color:'#77ff9e',transform:'translateY(-1px) scale(1.06)',filter:'drop-shadow(0 0 4px #58ef8b99)',offset:peak},
  {opacity:.68,color:'#35a85e',transform:'translateY(0) scale(1)',filter:'drop-shadow(0 0 1px #25bd5c50)',offset:1}];
 }else if(point){frames=[{opacity:.73,transform:'scale(.96)'},{opacity:1,transform:'scale(1.1)',offset:peak},{opacity:.73,transform:'scale(1)'}]}
 else{frames=[{opacity:.84},{opacity:1,offset:peak},{opacity:.84}]}
 const animation=node.animate(frames,{duration,easing:'ease-in-out'});running.add(animation);
 animation.finished.then(()=>{running.delete(animation);schedule(node,between(900,3800))}).catch(()=>running.delete(animation));
}
function stop(){
 enabled=false;for(const t of timers)clearTimeout(t);timers.clear();for(const a of running)a.cancel();running.clear();surface.classList.remove('momentum-pulse-js');
}
function sync(){
 stop();if(document.hidden||reduce.matches)return;
 surface.classList.add('momentum-pulse-js');enabled=true;
 nodes.forEach(node=>schedule(node,between(50,2100)));
}
document.addEventListener('visibilitychange',sync);reduce.addEventListener?.('change',sync);
window.addEventListener('pagehide',stop);window.addEventListener('pageshow',sync);sync();
})();
