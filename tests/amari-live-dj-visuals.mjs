import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const BASE='https://ftnplatform.org',OUT='test-artifacts/amari-live-ui';
const packFile='amari-inniss/dj-pack-2027/index.html';
const packHTML=await readFile(packFile,'utf8');
const assetPath=expression=>{const match=packHTML.match(expression);assert(match,'Missing versioned shared DJ asset');const u=new URL(match[1],BASE+'/amari-inniss/dj-pack-2027/');return u.pathname+u.search};
const bindings=[
 ['/amari-inniss/dj-pack-2027/',packFile],
 ['/amari-inniss/us-dj-pack-2027/','amari-inniss/us-dj-pack-2027/index.html'],
 [assetPath(/href="([^"]*dj-player\.css(?:\?[^"]*)?)"/),'amari-inniss/dj-pack-2027/dj-player.css'],
 [assetPath(/src="([^"]*dj-player\.js(?:\?[^"]*)?)"/),'amari-inniss/dj-pack-2027/dj-player.js'],
 [assetPath(/href="([^"]*rack-fascia\.css(?:\?[^"]*)?)"/),'amari-inniss/dj-pack-2027/rack-fascia.css'],
 [assetPath(/href="([^"]*deck-console\.css(?:\?[^"]*)?)"/),'amari-inniss/dj-pack-2027/deck-console.css'],
 [assetPath(/href="([^"]*editorial-packs\.css(?:\?[^"]*)?)"/),'amari-inniss/dj-pack-2027/editorial-packs.css']
];
const hash=b=>createHash('sha1').update(Buffer.from('blob '+b.length+'\0')).update(b).digest('hex');
const expected=await Promise.all(bindings.map(async ([url,file])=>({url,file,sha:hash(await readFile(file))})));
let deployed=[];
for(let attempt=0;attempt<35;attempt++){
 deployed=await Promise.all(expected.map(async entry=>{
  try{const r=await fetch(BASE+entry.url,{headers:{'User-Agent':'Mozilla/5.0','Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000)});return{...entry,actual:hash(Buffer.from(await r.arrayBuffer())),status:r.status}}catch(e){return{...entry,error:String(e)}}
 }));
 if(deployed.every(x=>x.status===200&&x.actual===x.sha))break;
 await new Promise(r=>setTimeout(r,8000));
}
assert(deployed.every(x=>x.status===200&&x.actual===x.sha),'Production bytes do not match checkout: '+JSON.stringify(deployed));
await mkdir(OUT,{recursive:true});
function wave(seconds=12,sampleRate=8000){
 const samples=seconds*sampleRate,b=Buffer.alloc(44+samples*2);
 b.write('RIFF',0);b.writeUInt32LE(36+samples*2,4);b.write('WAVEfmt ',8);
 b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sampleRate,24);b.writeUInt32LE(sampleRate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples*2,40);
 for(let i=0;i<samples;i++)b.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*i/sampleRate)*6000),44+i*2);return b;
}
const browser=await chromium.launch({headless:true}),records=[];
try{
 for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
  for(const viewport of [{width:390,height:844},{width:1280,height:500},{width:1280,height:900},{width:1920,height:1080}]){
   const context=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion:'no-preference'});
   const page=await context.newPage();
   // Live deployed HTML/CSS/JS and artwork; use deterministic synthetic local
   // media to verify playback state without requesting any of the music files.
   await page.route('**/*',route=>{
    const u=route.request().url();
    if(!u.startsWith(BASE))return route.abort('blockedbyclient');
    if(/\.(mp3|wav)(?:\?|$)/i.test(u))return route.fulfill({status:200,contentType:'audio/wav',body:wave(40)});
    return route.continue();
   });
   // Capture a real canonical arrival, not a deep-linked #now page fighting
   // its target anchor while the entrance assets and browser scroll settle.
   await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded',timeout:30000});
   await page.waitForFunction(()=>document.querySelector('#signature .bsp-canvas')&&[...document.querySelectorAll('.deck-body')].every(i=>i.complete&&i.naturalWidth===640),null,{timeout:12000});
   await page.locator('.amari-first-look').waitFor({state:'detached',timeout:15000});
   await page.waitForFunction(()=>document.querySelector('.hero img')?.naturalWidth>0,null,{timeout:12000});
   const prefix=OUT+'/'+edition+'-'+viewport.width+'x'+viewport.height;
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>scrollY<2,null,{timeout:6000});
   await page.screenshot({path:prefix+'-header.png'});
   await page.locator('.hero').screenshot({path:prefix+'-hero.png'});
   assert.equal(await page.locator('.artist-proof,.momentum,.reach-proof,.achievement-grid').count(),0,'artist momentum is absent');
   assert(await page.evaluate(()=>document.querySelector('#now').getBoundingClientRect().top+scrollY<180&&(document.querySelector('#now').compareDocumentPosition(document.querySelector('.hero'))&Node.DOCUMENT_POSITION_FOLLOWING)!==0),'music-first console');
   await page.locator('.browse-link').click();
   await page.waitForFunction(()=>document.querySelector('#now').getBoundingClientRect().top<36,null,{timeout:5000});
   const inspect=()=>page.evaluate(()=>[...document.querySelectorAll('.twin-deck')].map(d=>({deck:d.dataset.deckPanel,spinning:d.dataset.spinning,photo:d.querySelector('.deck-body').src,label:d.querySelector('[data-deck-art]').src,motion:getComputedStyle(d.querySelector('[data-deck-art]')).animationPlayState,arm:getComputedStyle(d.querySelector('.deck-fixed-arm')).transform,audio:document.querySelector('audio[data-audio-deck='+d.dataset.deckPanel+']').src})));
   const deckGeometry=await page.locator('#now').evaluate(el=>{
    const consoleRect=el.getBoundingClientRect(),mixer=el.querySelector('.twin-console').getBoundingClientRect();
    return {console:{width:consoleRect.width,left:consoleRect.left,right:consoleRect.right},viewport:innerWidth,deckSectionWidth:mixer.width,coverWidth:el.querySelector('#nowArt').getBoundingClientRect().width,decks:[...el.querySelectorAll('.twin-deck')].map(d=>{
      const card=d.getBoundingClientRect(),photo=d.querySelector('.deck-surface--oblique').getBoundingClientRect(),art=d.querySelector('.deck-body'),control=d.querySelector('.deck-transport').getBoundingClientRect();
      return{deck:d.dataset.deckPanel,cardWidth:card.width,cardHeight:card.height,photoWidth:photo.width,photoHeight:photo.height,ratio:photo.width/card.width,aspect:photo.width/photo.height,fits:photo.left>=card.left&&photo.right<=card.right&&control.height>=43,source:art.src,naturalWidth:art.naturalWidth};
    })};
   });
   assert(deckGeometry.console.left>=0&&deckGeometry.console.right<=deckGeometry.viewport+1&&deckGeometry.decks.every(d=>d.ratio>=.84&&d.ratio<=1&&Math.abs(d.aspect-640/427)<.045&&d.fits&&d.naturalWidth===640&&d.source.endsWith('/booth-turntable.webp')),'Original oblique decks occupy at least 84% of each card without distortion or overflow: '+JSON.stringify(deckGeometry));
   const touch=await page.evaluate(()=>{
    const selectors=['.top>a','.top span a','.hero .button','#radio-listening>.actions>.button','#radio-listening summary','#now .deck-transport','#now #coverToggle','#now .current-track-display .now-links a','#playerDetails button','#playerDetails input','#playerDetails .rack-reference>a','.genre-nav a','.genre article.track:first-of-type .track-actions button','.genre article.track:first-of-type .track-actions a'];
    return [...document.querySelectorAll(selectors.join(','))].filter(e=>e.getClientRects().length&&!e.hidden).map(e=>{const r=e.getBoundingClientRect();return {label:(e.getAttribute('aria-label')||e.textContent.trim()||e.id).slice(0,80),w:r.width,h:r.height,left:r.left,right:r.right}}).filter(e=>e.w>0&&e.h>0);
   });
   assert(touch.every(e=>e.h>=43&&e.w>=43),'Primary interactive targets at least 44 CSS pixels: '+JSON.stringify(touch.filter(e=>e.h<43||e.w<43)));
   const idle=await inspect();assert(idle.every(d=>d.spinning==='false'&&d.motion==='paused'&&d.arm==='none'&&d.photo.endsWith('/booth-turntable.webp')));
   await page.locator('#now').screenshot({path:prefix+'-idle.png'});
   await page.screenshot({path:prefix+'-full-console.png'});
   const results=[];
   for(const letter of ['A','B']){
    await page.locator('[data-deck-panel='+letter+'] [data-deck-trigger]').click();
    await page.waitForFunction(l=>{const d=document.querySelector('[data-deck-panel='+l+']'),a=document.querySelector('audio[data-audio-deck='+l+']');return d.dataset.spinning==='true'&&!a.paused&&a.currentTime>.15},letter,{timeout:7000});
    const state=await inspect(),active=state.find(d=>d.deck===letter),other=state.find(d=>d.deck!==letter);
    assert(active.spinning==='true'&&active.motion==='running'&&active.arm==='none'&&other.spinning==='false','only real media deck spins');
    assert.equal(active.label,await page.locator('#nowArt').evaluate(img=>img.src),'record label matches current cover');
    assert(/\.(mp3|wav)(?:\?|$)/i.test(active.audio)&&active.audio.startsWith(BASE),'actual approved local track URL is selected');
    await page.locator('#now').screenshot({path:prefix+'-'+letter+'-playing.png'});
    await page.locator('[data-deck-panel='+letter+']').screenshot({path:prefix+'-'+letter+'-close.png'});
    await page.locator('[data-deck-panel='+letter+'] [data-deck-trigger]').click();
    await page.waitForFunction(()=>[...document.querySelectorAll('.twin-deck')].every(d=>d.dataset.spinning==='false'),null,{timeout:4000});
    const paused=await inspect();assert(paused.every(d=>d.spinning==='false'&&d.motion==='paused'));
    results.push({letter,active,paused:true});
   }
   // Compact dock keeps the same active audio playing; unpin suppresses it
   // for the current scroll pass and the next crossing automatically rearms it.
   await page.locator('#toggle').click();
   await page.waitForFunction(()=>!document.querySelector('#djAudio').paused&&document.querySelector('#djAudio').currentTime>.15);
   await page.evaluate(()=>window.scrollTo({top:scrollY+document.querySelector('#playerDetails').getBoundingClientRect().bottom+80,behavior:'instant'}));
   await page.locator('#compactPlayer').waitFor({state:'visible',timeout:5000});
   const mini=await page.locator('#compactPlayer').evaluate(el=>{
    const r=el.getBoundingClientRect(),controls=[...el.querySelectorAll('button,a,input')].map(x=>{const b=x.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1});return{height:r.height,width:r.width,left:r.left,right:r.right,viewport:innerWidth,controls,deck:document.querySelector('#djAudio').dataset.audioDeck,playing:!document.querySelector('#djAudio').paused,art:document.querySelector('#compactArt').src,nowArt:document.querySelector('#nowArt').src}
   });
   assert(mini.height<=(viewport.width<=640?116:72)&&mini.left>=0&&mini.right<=mini.viewport+1&&mini.controls.every(Boolean)&&mini.playing&&mini.art===mini.nowArt,'compact dock fits and is linked to active audio: '+JSON.stringify(mini));
   await page.screenshot({path:prefix+'-compact-pinned.png'});
   await page.locator('section.genre article.track').first().scrollIntoViewIfNeeded();
   await page.screenshot({path:prefix+'-catalogue.png'});
   await page.locator('#compactToggle').click();
   await page.waitForFunction(()=>document.querySelector('#djAudio').paused);
   await page.locator('#compactToggle').click();
   await page.waitForFunction(()=>!document.querySelector('#djAudio').paused);
   await page.locator('#compactUnpin').click();
   await page.locator('#compactPlayer').waitFor({state:'hidden'});
   assert(await page.locator('#djAudio').evaluate((a,deck)=>!a.paused&&a.dataset.audioDeck===deck,mini.deck),'unpin leaves the same media playing');
   await page.evaluate(()=>window.scrollBy({top:150,behavior:'instant'}));
   assert(await page.locator('#compactPlayer').isHidden(),'unpin remains suppressed while browsing down');
   await page.screenshot({path:prefix+'-compact-unpinned.png'});
   await page.evaluate(()=>window.scrollTo({top:scrollY+document.querySelector('#playerOrigin').getBoundingClientRect().top,behavior:'instant'}));
   await page.waitForFunction(()=>document.querySelector('#playerDetails').getBoundingClientRect().bottom>24&&document.querySelector('#compactPlayer').hidden&&parseFloat(document.documentElement.style.getPropertyValue('--player-clearance'))>0);
   await page.evaluate(()=>window.scrollTo({top:scrollY+document.querySelector('#playerDetails').getBoundingClientRect().bottom+80,behavior:'instant'}));
   await page.locator('#compactPlayer').waitFor({state:'visible',timeout:5000});
   await page.locator('#compactPlayer a[href="#now"]').click();
   await page.waitForFunction(()=>document.querySelector('#compactPlayer').hidden&&Math.abs(document.querySelector('#now').getBoundingClientRect().top)<3,null,{timeout:5000});
   assert(await page.locator('#djAudio').evaluate(a=>!a.paused),'return to mixer preserves playback');
   await page.locator('#toggle').click();
   const rack=await page.locator('#playerDetails').evaluate(el=>{
    const rect=el.getBoundingClientRect();
    const controls=[...el.querySelectorAll('button,input,a')].filter(x=>x.getClientRects().length).map(x=>{
      const b=x.getBoundingClientRect();
      return {id:x.id||x.textContent.trim(),width:b.width,height:b.height,fits:b.left>=rect.left-1&&b.right<=rect.right+1};
    });
    return {width:rect.width,height:rect.height,left:rect.left,right:rect.right,viewport:innerWidth,controls,rackFace:getComputedStyle(el.querySelector('.twin-mix-controls')).backgroundImage};
   });
   assert(rack.left>=0&&rack.right<=rack.viewport+1&&rack.controls.every(c=>c.fits)&&rack.rackFace.includes('repeating-linear-gradient'),'Rack fascia and native controls stay in viewport: '+JSON.stringify(rack));
   const referenceLinks=await page.locator('.rack-reference-card .booth-spec').evaluateAll(links=>links.map(a=>a.href));
   assert.deepEqual(referenceLinks,['https://dbxpro.com/en-US/products/286s/description','https://dbxpro.com/en-US/products/driverack-pa2/description','https://www.crownaudio.com/en-US/products/xti-6002']);
   await page.locator('#playerDetails').screenshot({path:prefix+'-rack-fascia.png'});
   records.push({edition,viewport,liveUrl:page.url(),results,deckGeometry,rack,referenceLinks,touch,compact:{...mini,unpin:true,rearmed:true,mixerReturn:true}});
   console.log('PASS live '+edition+' '+viewport.width+'x'+viewport.height+' actual deployed art, both deck play/pause, compact pin/unpin/rearm');
   await context.close();
  }
 }
}finally{await browser.close()}
await writeFile(OUT+'/verification.json',JSON.stringify({checkedAt:new Date().toISOString(),deployed,records,media:'synthetic fixture; actual track selections/URLs verified'},null,2));
