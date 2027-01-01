'use strict';
(function(){
 const button=document.getElementById('addSteam');
 const dialog=document.getElementById('homeScreenDialog');
 const close=document.getElementById('homeScreenClose');
 if(!button||!dialog||!close)return;
 let installPrompt=null, installed=false;
 const standalone=()=>navigator.standalone===true||matchMedia('(display-mode: standalone)').matches||installed;
 function platform(){
  const ua=navigator.userAgent||'', p=navigator.platform||'';
  if(/iPad|iPhone|iPod/i.test(ua)||(/Mac/i.test(p)&&navigator.maxTouchPoints>1))return 'ios';
  if(/Android/i.test(ua))return 'android';
  return 'desktop';
 }
 function showHelp(){
  const os=platform();
  dialog.querySelectorAll('[data-shortcut-platform]').forEach(section=>{section.hidden=section.dataset.shortcutPlatform!==os});
  if(!dialog.open)dialog.showModal();
 }
 function sync(){button.hidden=standalone()}
 // Only capture a browser-supplied native prompt. A website shortcut may not
 // qualify for one, so browser-specific help is always available instead.
 window.addEventListener('beforeinstallprompt',event=>{if(typeof event.prompt==='function'){event.preventDefault();installPrompt=event}});
 window.addEventListener('appinstalled',()=>{installed=true;installPrompt=null;sync()});
 button.addEventListener('click',async()=>{
  if(standalone())return;
  if(installPrompt){
   const prompt=installPrompt;installPrompt=null;
   try{await prompt.prompt();if(prompt.userChoice)await prompt.userChoice;return}catch{showHelp();return}
  }
  showHelp();
 });
 close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close()});
 sync();
})();
