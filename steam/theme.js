/* STEAM opens directly into the app. Colour choice is device-local only. */
(() => {
  'use strict';
  const key='steam-color-theme-v1';
  const root=document.documentElement;
  const colors=Object.freeze({
    obsidian:'#0d0b0b',blue:'#061a2b',gold:'#231809',emerald:'#071c18',
    confetti:'#25102d',neon:'#1b103a',sunset:'#281225',tropical:'#0a2934'
  });
  const canonicalUrl='https://ftnplatform.org/steam/';
  const normalize=value=>Object.hasOwn(colors,value)?value:'obsidian';
  let current='obsidian';
  try {current=normalize(localStorage.getItem(key));} catch {}
  const apply=()=>{
    root.dataset.steamTheme=current;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.content=colors[current];
    const select=document.getElementById('steamTheme');
    if(select)select.value=current;
  };
  apply();
  document.addEventListener('DOMContentLoaded',()=>{
    apply();
    document.getElementById('steamTheme')?.addEventListener('change',event=>{
      current=normalize(event.target.value);
      apply();
      try {localStorage.setItem(key,current);} catch {}
    });
    const share=document.getElementById('shareSteam');
    const status=document.getElementById('shareSteamStatus');
    const link=document.getElementById('shareSteamLink');
    if(!share||!status||!link)return;
    share.addEventListener('click',async()=>{
      status.textContent='';
      link.hidden=true;
      if(typeof navigator.share==='function'){
        try{
          await navigator.share({title:'STEAM',text:'Share your STEAM energy. Discover Carnival and live music worldwide.',url:canonicalUrl});
          return;
        } catch(error){if(error?.name==='AbortError')return;}
      }
      try{
        if(typeof navigator.clipboard?.writeText==='function'){
          await navigator.clipboard.writeText(canonicalUrl);
          status.textContent='STEAM link copied. Share it with your crew.';
          return;
        }
      } catch {}
      status.textContent='Copy this link to share STEAM:';
      link.hidden=false;
      link.focus();
      link.select();
    });
  });
  window.addEventListener('storage',event=>{
    if(event.key===key){current=normalize(event.newValue);apply();}
  });
})();
