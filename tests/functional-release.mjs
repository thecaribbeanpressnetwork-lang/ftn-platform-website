import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const BASE = process.env.FTN_TEST_BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ headless: true });
const results = [];
const failures = [];
const fixturePng=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64');
const fixtureTracks=Array.from({length:24},(_,i)=>({videoId:'ftnfixture'+String(i).padStart(2,'0'),title:(i<6?'Face The Nation Caribbean Conversation ':'Caribbean Official Track ')+(i+1),channel:i<6?'Face The Nation TT':'Fixture Rights-Holder Channel',thumbnail:'/assets/social/og-image-default.png',durationSeconds:180+i,publishedAt:'2026-08-01T12:00:00Z',embeddable:true}));
async function installDeterministicProviderFixtures(context){
  if(process.env.FTN_LIVE_PROVIDERS==='1')return;
  await context.route('https://fonts.googleapis.com/**',route=>route.fulfill({status:200,contentType:'text/css',body:''}));
  await context.route('https://fonts.gstatic.com/**',route=>route.fulfill({status:200,contentType:'font/woff2',body:Buffer.alloc(0)}));
  await context.route('https://i.ytimg.com/**',route=>route.fulfill({status:200,contentType:'image/png',body:fixturePng}));
  await context.route('https://fixtures.ftn.invalid/**',route=>route.fulfill({status:200,contentType:'image/png',body:fixturePng}));
  await context.route('https://www.youtube.com/iframe_api',route=>route.fulfill({status:200,contentType:'application/javascript',body:`window.YT={PlayerState:{ENDED:0,PLAYING:1,PAUSED:2},Player:function(id,o){this._state=2;this.loadVideoById=this.cueVideoById=function(){};this.playVideo=()=>{this._state=1;setTimeout(()=>o&&o.events&&o.events.onStateChange&&o.events.onStateChange({data:1,target:this}),0);};this.pauseVideo=()=>{this._state=2;setTimeout(()=>o&&o.events&&o.events.onStateChange&&o.events.onStateChange({data:2,target:this}),0);};this.getPlayerState=()=>this._state;this.setVolume=function(){};this.getCurrentTime=()=>0;this.getDuration=()=>180;setTimeout(()=>o&&o.events&&o.events.onReady&&o.events.onReady({target:this}),0)}};setTimeout(()=>window.onYouTubeIframeAPIReady&&window.onYouTubeIframeAPIReady(),0);`}));
  await context.route(/https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/.*/,route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Authorized fixture embed</title>'}));
  await context.route('**/functions/v1/dj-tube-discovery',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({results:fixtureTracks,providers:{fixture:true},fetchedAt:'2026-08-10T12:00:00Z'})}));
  await context.route('**/functions/v1/ftn-opportunities*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({fetchedAt:'2026-08-10T12:00:00Z',warnings:[],items:[{title:'Caribbean Climate Programme Call',organization:'CARICOM Fixture Authority',country:'Regional',type:'Programme',sector:'Climate',summary:'Deterministic release-test record from an official-source adapter fixture.',deadline:'2026-12-15',sourceUrl:'https://caricom.org/',lastVerified:'2026-08-10T12:00:00Z'},{title:'Caribbean Development Procurement Notice',organization:'Caribbean Development Bank',country:'Barbados',type:'Tender',sector:'Procurement',summary:'Deterministic release-test record from the CDB adapter fixture.',deadline:'2026-11-30',sourceUrl:'https://www.caribank.org/',lastVerified:'2026-08-10T12:00:00Z'}]})}));
  await context.route('**/functions/v1/ftn-news-sources*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({fetchedAt:'2026-08-11T12:00:00Z',items:[{title:'Member States and Associate Members',publisher:'CARICOM Press Releases',classification:'Official institutional release',publishedAt:null,excerpt:'menu-item-type-post_type menu-item-object-page <li class="menu-item">',url:'https://caricom.org/member-states-and-associate-members/'},{title:'CARICOM institutional release fixture',publisher:'CARICOM Press Releases',classification:'Official institutional release',publishedAt:'2026-08-09',excerpt:'Deterministic source-adapter fixture used only by the functional release test.',url:'https://caricom.org/caricom-institutional-release-fixture/'}],localItems:[{title:'The &#8216;Caribbean&#8217; source fixture',publisher:'Trinidad & Tobago Guardian',classification:'Publisher headline',publishedAt:'2026-08-11',verificationState:'Attributed publisher headline; FTN has not independently verified the report',url:'https://www.guardian.co.tt/news/local-fixture-6.2.1.test'},{title:'Closed publisher fixture',publisher:'Trinidad and Tobago Newsday',classification:'Publisher headline',publishedAt:'2026-08-11',verificationState:'This outlet must not render.',url:'https://newsday.co.tt/2026/08/11/closed-publisher-fixture/'}]})}));
  await context.route('**/functions/v1/ftn-live-sources*',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({satellite:{imageUrl:'https://fixtures.ftn.invalid/noaa.png',sourceUrl:'https://www.star.nesdis.noaa.gov/GOES/sector.php?sat=G19&sector=car&src=nav',sourceTimestamp:'2026-08-10 12:00 UTC'}})}));
}

async function scenario(name, fn, viewport={width:1280,height:900}) {
  const context = await browser.newContext({ viewport });
  await installDeterministicProviderFixtures(context);
  const page = await context.newPage();
  const errors=[];
  page.on('pageerror', e=>errors.push('pageerror: '+e.message));
  page.on('console', m=>{
    // Chromium 140 can emit this opaque DevTools formatting diagnostic during
    // smooth scrolling; it has no page stack, does not represent a thrown FTN
    // error, and is otherwise indistinguishable from a browser-internal trace.
    // Keep all real page errors fail-closed.
    const benignBrowserDiagnostic=/^%c%d\s+font-size:0;color:transparent\s+NaN$/;
    if(m.type()==='error' && !/youtube|favicon|ERR_BLOCKED_BY_CLIENT|Failed to load resource.*404|compute-pressure is not allowed|ERR_EMPTY_RESPONSE/i.test(m.text()) && !benignBrowserDiagnostic.test(m.text())) errors.push('console: '+m.text());
  });
  try {
    await fn(page);
    if(errors.length) throw new Error(errors.join('\n'));
    results.push('PASS '+name);
  } catch (e) {
    failures.push({name,error:e?.stack||String(e)});
    results.push('FAIL '+name+' — '+e.message);
    try { await page.screenshot({path:`/tmp/${name.replace(/[^a-z0-9]+/gi,'-').toLowerCase()}.png`,fullPage:true}); } catch {}
  } finally { await context.close(); }
}
async function open(page,path){
  const r=await page.goto(BASE+path,{waitUntil:'domcontentloaded',timeout:45000});
  assert(r && r.ok(),`${path} returned ${r?.status()}`);
  await page.waitForTimeout(250);
  const firstVisit=page.locator('.country-switcher-dialog.is-open [data-country-code="TT"]');
  if(await firstVisit.count()) {
    await firstVisit.first().click({timeout:5000});
    await page.waitForFunction(()=>!document.querySelector('.country-switcher-dialog.is-open'),{timeout:5000});
  }
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);
  assert(overflow<=3,`${path} horizontal overflow ${overflow}px`);
}
async function mockGuestAuth(page){
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@*/dist/umd/supabase.min.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:`window.supabase={createClient:function(){return{auth:{getUser:async()=>({data:{user:null},error:null}),getSession:async()=>({data:{session:null},error:null}),onAuthStateChange:function(){return{data:{subscription:{unsubscribe:function(){}}}}},signOut:async()=>({error:null})},functions:{invoke:async()=>({data:null,error:new Error('Protected function unavailable in guest test')})},from:function(){throw new Error('Guest test must not query private tables');}}}};`}));
}
function wavBuffer(seconds=1,sampleRate=8000){
  const samples=seconds*sampleRate, dataSize=samples*2, b=Buffer.alloc(44+dataSize);let o=0;
  const s=x=>{b.write(x,o,'ascii');o+=x.length};s('RIFF');b.writeUInt32LE(36+dataSize,o);o+=4;s('WAVE');s('fmt ');b.writeUInt32LE(16,o);o+=4;b.writeUInt16LE(1,o);o+=2;b.writeUInt16LE(1,o);o+=2;b.writeUInt32LE(sampleRate,o);o+=4;b.writeUInt32LE(sampleRate*2,o);o+=4;b.writeUInt16LE(2,o);o+=2;b.writeUInt16LE(16,o);o+=2;s('data');b.writeUInt32LE(dataSize,o);o+=4;for(let i=0;i<samples;i++){b.writeInt16LE(Math.round(Math.sin(2*Math.PI*440*i/sampleRate)*9000),o);o+=2;}return b;
}

// First Look must stay photographic during initial loading and never request old speaking media.
await scenario('amari-doorway-first-paint', async page=>{
  await page.route(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i,r=>r.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(8)}));
  await page.addInitScript(()=>{window.__welcomeAttempts=[];const native=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.classList.contains('amari-first-look__motion'))window.__welcomeAttempts.push(this.muted);return native.call(this)}});
  for(const dest of ['/amari-inniss/dj-pack-2027/','/amari-inniss/','/amari-inniss/us-dj-pack-2027/']){
    await page.route('**/js/amari-screen-reveal.js?*',async route=>{await new Promise(r=>setTimeout(r,1100));await route.continue()});
    await page.goto(BASE+dest,{waitUntil:'commit'});
    await page.waitForFunction(()=>document.documentElement.classList.contains('amari-door-boot'),null,{timeout:4000});
    const cover=await page.evaluate(()=>{const c=getComputedStyle(document.documentElement,'::before');return {position:c.position,z:Number(c.zIndex),image:c.backgroundImage,display:c.display}});
    assert(cover.position==='fixed'&&cover.z>100000&&cover.image.includes('amari-flow-wink-poster-v2.webp')&&!cover.image.includes('frame.webp')&&cover.display!=='none','first paint is Amari, not hardware');
    await page.waitForSelector('.amari-first-look',{timeout:8000});
    await page.waitForFunction(()=>!document.documentElement.classList.contains('amari-door-boot')&&window.__welcomeAttempts.length>0,null,{timeout:8000});
    const stage=page.locator('.amari-first-look');
    assert.equal(await stage.locator('video.amari-first-look__motion').count(),1);
    assert.equal(await stage.locator('.amari-first-look__enter').count(),0,'no second entry confirmation');
    assert.equal(await page.evaluate(()=>window.__welcomeAttempts[0]),true,'silent wink autoplays without a sound prompt');
    assert.equal(await stage.locator('video').evaluate(v=>/amari-flow-wink-v2\.(mp4|webm)$/.test(v.src)),true);
    assert.equal(await stage.locator('.amari-first-look__portrait').evaluate(p=>p.naturalWidth>0),true);
    await page.screenshot({path:'test-artifacts/amari-first-look-'+dest.split('/').filter(Boolean).at(-1)+'.png'});
    await page.waitForSelector('.amari-first-look',{state:'detached',timeout:6000});
    if(dest==='/amari-inniss/'){
      assert(await page.locator('#upAudio').evaluate(a=>a.paused),'main site entry stays silent');
      const art=page.locator('.u-marquee--fire .u-marquee__art');
      await page.waitForFunction(()=>document.querySelector('.u-marquee--fire .u-marquee__art')?.naturalWidth>0,null,{timeout:5000});
      assert((await art.getAttribute('src')).includes('fire-under-the-skin-pan-workshop'),'Fire artwork depicts the new pan-workshop concept');
      assert.equal(await page.locator('button[data-track="fire-under-the-skin"][data-src*="fire-under-the-skin-site.mp3?v=20261226.2"]').count(),2,'both main-site Fire players point to the updated vocal mix');
    }
    await page.unroute('**/js/amari-screen-reveal.js?*');
  }
},{width:390,height:844});

// Entry is silent and manual playback stays intact; replay does not toggle existing tracks.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 await scenario('amari-first-look-music-'+edition,async page=>{
  await page.route(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i,r=>r.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(15)}));
  const forbidden=[];page.on('request',r=>{if(/amari-(voice-driven|screen-hardware|screen-signal)/.test(r.url()))forbidden.push(r.url())});
  await page.addInitScript(()=>{window.__welcomeAttempts=[];const native=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){if(this.classList.contains('amari-first-look__motion')){window.__welcomeAttempts.push(this.muted);if(!this.muted&&!navigator.userActivation.isActive)return Promise.reject(new DOMException('Autoplay with sound denied by test','NotAllowedError'))}return native.call(this)}});
  await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.amari-first-look',{timeout:5000});
  assert.equal(await page.locator('.amari-first-look__enter').count(),0,'no second click');
  await page.waitForFunction(()=>!document.getElementById('controls').hidden);
  assert(await page.locator('#djAudio').evaluate(a=>a.paused),'no music during entrance');
  await page.waitForFunction(()=>{const v=document.querySelector('.amari-first-look__motion');return v&&!v.paused&&v.muted&&v.playbackRate===1&&v.currentTime>.1},null,{timeout:5000});
  assert.deepEqual(await page.evaluate(()=>window.__welcomeAttempts),[true],'video-only wink autoplays directly without requesting audible permissions');
  assert(!(await page.getByRole('button',{name:'Enable welcome sound'}).isVisible()),'no audio controls for a silent source');
  assert(await page.locator('#djAudio').evaluate(a=>a.paused),'welcome voice must not start music');
  assert.equal(await page.locator('.amari-first-look__fibonacci-frame rect').count(),10);
  assert(await page.locator('.amari-first-look__motion').evaluate(v=>/amari-flow-wink-v2\.(mp4|webm)$/.test(v.src)&&v.duration>3.95&&v.duration<4.05),'approved Flow film is loaded on both packs');
  const engraving=await page.locator('.amari-first-look__geometry--engraved').evaluate(el=>{const b=el.getBoundingClientRect(),s=getComputedStyle(el);return{text:el.textContent,w:b.width,left:b.left,right:b.right,viewport:innerWidth,opacity:Number(s.opacity),hidden:el.getAttribute('aria-hidden')}});
  assert(engraving.text.includes('φ 1.6180339')&&!engraving.text.includes('FIBONACCI')&&engraving.hidden==='true'&&engraving.right<engraving.viewport*.12&&engraving.w<28&&engraving.opacity<.5,'subtle edge engraving never overlays face');
  assert.equal(await page.locator('.amari-first-look__fibonacci-frame').evaluate(el=>getComputedStyle(el).opacity),'0','no rectangular measurement grid across face');
  await page.waitForFunction(()=>document.querySelector('.amari-first-look__motion')?.currentTime>2.2,null,{timeout:4000});
  await page.screenshot({path:'test-artifacts/amari-welcome-geometry-'+edition+'.png'});
  await page.waitForSelector('.amari-first-look[data-stage="revealing"]',{timeout:6000});
  const reveal=await page.locator('.amari-first-look').evaluate(o=>{const svg=o.querySelector('svg'),q=svg.createSVGPoint();q.x=385;q.y=318;const end=q.matrixTransform(svg.getScreenCTM());const origin=o.dataset.revealOrigin.split(',').map(Number);return{origin,expected:[Math.max(0,Math.min(innerWidth,end.x)),Math.max(0,Math.min(innerHeight,end.y))],mask:getComputedStyle(o).maskImage,hole:parseFloat(o.style.getPropertyValue('--amari-hole'))}});
  assert(reveal.origin.every((v,i)=>Math.abs(v-reveal.expected[i])<1),'reveal originates from the actual spiral endpoint');
  assert(reveal.mask.includes('radial-gradient')&&reveal.hole>=0,'real site is revealed by expanding aperture, not black flash');
  await page.waitForSelector('.amari-first-look',{state:'detached',timeout:6000});
  assert(await page.locator('#djAudio').evaluate(a=>a.paused),'music remains paused after entry');
  for(const kind of ['rnb','rap']){const art='/assets/amari-inniss/studio-covers/my-boo-'+kind+'.webp?v=20261227.2';assert(await page.locator('img').evaluateAll((imgs,url)=>imgs.filter(i=>i.getAttribute('src')===url).length,art)>0,'approved '+kind+' artwork displayed');assert((await page.request.get(BASE+art)).ok(),'approved cover available');}
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>{const a=document.getElementById('djAudio');return a&&!a.paused&&!a.muted&&a.playbackRate===1&&a.currentTime>.08},null,{timeout:5000});
  assert.deepEqual(forbidden,[],'obsolete video and phone assets not requested');
  assert.equal(await page.locator('#nowTitle').innerText(),edition.startsWith('us-')?"Trouble Don't Start Till Nine":'One for the Road');
  await page.locator('[data-amari-reveal-replay]').click();
  await page.waitForSelector('.amari-first-look',{state:'visible',timeout:5000});
  assert.equal(await page.locator('.amari-first-look__enter').count(),0,'replay auto-starts too');
  await page.waitForSelector('.amari-first-look',{state:'detached',timeout:6000});
  assert.equal(await page.locator('#djAudio').evaluate(a=>a.paused),false,'replaying First Look leaves music playing');
 },{width:390,height:844});
}

// Fresh desktop arrivals auto-start without a gate and reduced motion skips decoration.
await scenario('amari-autonomous-entrance-desktop',async page=>{
 await page.route(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i,r=>r.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(5)}));
 for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
  await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.amari-first-look[data-stage="tracing"]',{timeout:6000});
  assert.equal(await page.locator('.amari-first-look__enter').count(),0);
  await page.waitForFunction(()=>{const v=document.querySelector('.amari-first-look__motion');return v&&!v.paused&&v.currentTime>.1},null,{timeout:5000});
  await page.screenshot({path:'test-artifacts/amari-auto-desktop-'+edition+'.png'});
  await page.waitForSelector('.amari-first-look',{state:'detached',timeout:6000});
  assert(await page.locator('#djAudio').evaluate(a=>a.paused));
  assert(await page.getByRole('button',{name:'Share the Love'}).isVisible());
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('.amari-first-look,.amari-club-exit').count(),0);
  await page.emulateMedia({reducedMotion:'no-preference'});
 }
},{width:1280,height:900});

// Native share is activated only by an explicit tap, on the correct canonical pack.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 await scenario('amari-share-love-'+edition,async page=>{
  await page.route(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i,r=>r.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(8)}));
  await page.addInitScript(()=>{
   window.__shareCalls=[]; window.__shareMode='native';window.__copyCalls=[];
   Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});
   Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{
    window.__shareCalls.push(data);
    if(window.__shareMode==='cancel')throw new DOMException('Cancelled','AbortError');
    if(window.__shareMode==='fallback'||window.__shareMode==='manual')throw new DOMException('Unavailable','NotSupportedError');
   }});
   Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{if(window.__shareMode==='manual')throw new DOMException('Denied','NotAllowedError');window.__copyCalls.push(text)}}});
  });
  await page.goto(BASE+'/amari-inniss/'+edition+'/?sharetest=1',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.amari-first-look',{state:'detached',timeout:8000});
  const share=page.getByRole('button',{name:'Share the Love'});await share.waitFor({state:'visible',timeout:5000});
  assert.equal(await share.count(),1);
  assert(await share.evaluate(b=>{const r=b.getBoundingClientRect();return r.width>100&&r.right<=innerWidth&&r.left>=0&&r.height>=44}),'post-reveal native share button fits mobile');
  assert.equal(await page.evaluate(()=>window.__shareCalls.length),0,'never share automatically');
  await share.click();
  await page.waitForFunction(()=>window.__shareCalls.length===1);
  const data=await page.evaluate(()=>window.__shareCalls[0]);
  assert.equal(data.url,'https://ftnplatform.org/amari-inniss/'+edition+'/');
  assert.match(data.text,/Share the love/i);assert.match(data.title,/Amari Inniss/);
  assert.equal(await page.locator('.amari-first-look').count(),0,'sharing never reopens the intro');
  assert(await page.locator('#djAudio').evaluate(v=>v.paused),'sharing must not start music');
  await page.evaluate(()=>window.__shareMode='cancel');await share.click();await page.waitForFunction(()=>window.__shareCalls.length===2);
  assert.equal(await page.evaluate(()=>window.__copyCalls.length),0,'cancellation must not copy');
  await page.evaluate(()=>window.__shareMode='fallback');await share.click();
  const status=page.locator('[data-amari-share-status]');await status.waitFor({state:'visible'});assert.match(await status.textContent(),/Link copied/);
  assert.deepEqual(await page.evaluate(()=>window.__copyCalls),[data.url]);
  assert.equal(await page.locator('.amari-first-look').count(),0,'fallback must not reopen intro');
  await page.screenshot({path:'test-artifacts/amari-share-love-'+edition+'.png'});
  await page.evaluate(()=>window.__shareMode='manual');await share.click();
  const manual=page.getByRole('textbox',{name:'Copy this link to share Amari'});await manual.waitFor({state:'visible'});assert.equal(await manual.inputValue(),data.url);
  assert(await page.locator('#djAudio').evaluate(v=>v.paused),'sharing still leaves music paused');
 },{width:390,height:844});
}

// The founder-approved artist message is consistent across the public English/Japanese biographies and both press packs.
await scenario('amari-unified-artist-message',async page=>{
 for(const [path,mins,mission] of [
  ['/amari-inniss/about/','thousands of hours of human effort','underrepresented human artists'],
  ['/amari-inniss/ja/about/','何千時間','人間のアーティスト']
 ]){
  await page.goto(BASE+path,{waitUntil:'domcontentloaded'});
  const message=page.locator('#amari-unified-message');assert.equal(await message.count(),1);
  assert((await message.innerText()).includes(mins));assert((await message.innerText()).includes(mission));
  assert((await message.innerText()).includes(path.includes('/ja/')?'数万語':'tens of thousands of words'));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'artist biography does not overflow mobile');
 }
 for(const [path,anchor] of [
  ['/amari-inniss/','/amari-inniss/about/#amari-unified-message'],
  ['/amari-inniss/ja/','/amari-inniss/ja/about/#amari-unified-message']
 ]){
  const content=await (await page.request.get(BASE+path)).text();
  assert(content.includes(anchor));assert(!content.includes('1SzO8mV6GQi0aMUkP0-eGMeFiTvFMzssgJ4_Di5nj_xs'),'EPK bio points to public biography, not private document');
 }
 for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
  const content=await (await page.request.get(BASE+'/amari-inniss/'+edition+'/')).text();
  assert(content.includes('Human creativity. Shared opportunity.')&&content.includes('/amari-inniss/about/#amari-unified-message'));
 }
},{width:390,height:844});

// Every public artist entry point carries the same source-labelled radio links.
await scenario('amari-radio-listening-links',async page=>{
 const links=["https://www.thunderstrikerecords.com/radio","https://live365.com/station/Thunderstrike-Country-Radio-a02465","https://www.albertaradio.ca/post/drive-at-5-tune-of-the-day-december-23-2026-jd-thunder-50-stench-wab-kinew","https://www.radioguide.fm/internet-radio-india/abeeradio","https://www.radioguide.fm/artist/amari-inniss/airplay/2026-12","https://www.kbd-radio.com/listen-live","https://www.kbd-radio.com/u/amariinniss2027?tab=music","https://tuneria.fm/artiste/amari-inniss"];
 for(const path of ['/amari-inniss/','/amari-inniss/ja/','/amari-inniss/dj-pack-2027/','/amari-inniss/us-dj-pack-2027/']){
  const content=await (await page.request.get(BASE+path)).text();
  const check=await page.evaluate(({content,links})=>{
   const d=new DOMParser().parseFromString(content,'text/html');
   const sections=d.querySelectorAll('#radio-listening');
   return {sections:sections.length,links:links.map(href=>{const matches=sections[0]?.querySelectorAll('a[href="'+href+'"]')||[];return {count:matches.length,safe:matches.length===1&&matches[0].target==='_blank'&&matches[0].rel.includes('noopener')&&matches[0].rel.includes('noreferrer')}})};
  },{content,links});
  assert.equal(check.sections,1,path+' radio links section is unique');
  assert(check.links.every(x=>x.count===1&&x.safe),path+' links are unique and safe');
  if(path.includes('dj-pack-2027/')) { assert(!content.includes('<!-- momentum:start -->')&&!content.includes('id="artist-proof-title"'),path+' excludes artist momentum'); continue; }
  assert(content.includes('#1 KBD Radio Creator Ranking')&&content.includes('Verified Dec 28, 2026'),path+' dated KBD creator-ranking milestone');
  assert(content.includes('href="https://www.kbd-radio.com/u/amariinniss2027"'),path+' links to public KBD profile');
  assert(content.includes('#5 Dizy Trap Weekly Chart')&&content.includes('Week of Dec 28, 2026'),path+' dated track-specific Dizy Trap chart milestone');
  assert(content.includes('href="https://dizy.ai/charts/trap"')&&content.includes('href="https://dizy.ai/artists/amari-inniss"'),path+' links to Dizy chart and artist');
 }
},{width:390,height:844});

// Exact released-master lyrics: never expose the rejected alternate recording's text.
await scenario('amari-released-master-lyric-repair',async page=>{
 const manifest=await (await page.request.get(BASE+'/assets/amari-inniss/lyrics/signature-lyrics.json?v=20261227.3')).json();
 const nlt=manifest['no-long-talk'],doh=manifest['doh-study-me'];
 assert.equal(nlt.timing,'timed');assert.equal(doh.timing,'timed');
 assert.equal(nlt.cues.length,144);assert.equal(doh.cues.length,153);
 assert(nlt.cues.some(c=>c.text==='Mouth like a blade'&&c.start===48.22&&c.end===48.94));
 assert(nlt.cues.some(c=>c.text==='But I doh cut nobody'&&c.start===49.02&&c.end===50.14));
 assert(!nlt.cues.some(c=>c.text==='I doh carry blade'));
 for(const entry of [nlt,doh]){
  assert(entry.cues.every(c=>Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&c.text.trim()));
  assert(entry.cues.every((c,i)=>i===0||entry.cues[i-1].end<=c.start),'verified cues never overlap');
 }
 const component=await (await page.request.get(BASE+'/js/boss-signature-visualizer.js?v=20261227.3')).text();
 assert(component.includes('signature-lyrics.json?v=20261227.3'),'current player reloads the corrected manifest');
},{width:390,height:844});

// Editorial redesign: actual rendered views, source content and target dimensions.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 for(const viewport of [{width:390,height:844},{width:393,height:700},{width:844,height:390},{width:1280,height:500},{width:1280,height:900},{width:1920,height:1080}]){
  await scenario('amari-editorial-'+edition+'-'+viewport.width+'x'+viewport.height,async page=>{
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.(mp3|wav)(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
   await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('.hero img').naturalWidth&&document.querySelector('#signature .bsp-canvas'),null,{timeout:12000});
   await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
   await page.waitForFunction(()=>scrollY<2);
   const prefix='test-artifacts/editorial-'+edition+'-'+viewport.width+'x'+viewport.height;
   await page.screenshot({path:prefix+'-arrival.png'});
   await page.locator('.hero').screenshot({path:prefix+'-hero.png'});
    assert.equal(await page.locator('.artist-proof,.momentum,.reach-proof,.achievement-grid').count(),0,'DJ packs omit the artist momentum dashboard');
   await page.locator('.browse-link').click();
   await page.waitForFunction(()=>Math.abs(document.querySelector('#now').getBoundingClientRect().top)<36,null,{timeout:6000});
   await page.screenshot({path:prefix+'-console.png'});
   assert.equal(await page.locator('.player-credit').count(),1);
   assert(await page.locator('footer .player-credit').count()===1,'legal attribution preserved in footer');
   assert(await page.locator('.rack-readout #status[role=status]').count()===1,'existing live status still exposed in console');
   assert.equal(await page.locator('.hero .actions .button').count(),4,'all four existing hero actions retained');
    const layout=await page.evaluate(()=>{const h=document.querySelector('.hero').getBoundingClientRect(),t=document.querySelector('.top').getBoundingClientRect(),p=document.querySelector('#now').getBoundingClientRect(),d=document.querySelector('#playerDetails').getBoundingClientRect();return{heroHeight:h.height,navHeight:t.height,musicFirst:p.top<h.top&&d.bottom<=h.top+3,playerTop:p.top+scrollY,overflow:document.documentElement.scrollWidth-innerWidth,navFits:[...document.querySelectorAll('.top>a,.top span')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&e.scrollWidth<=e.clientWidth+1})}});
   assert(layout.overflow<=3&&layout.navFits&&layout.musicFirst&&layout.playerTop<180,'complete navigation and editorial page fit viewport: '+JSON.stringify(layout));
   const touch=await page.evaluate(()=>{
    const selectors=['.top>a','.top span a','.hero .button','#radio-listening>.actions>.button','#radio-listening summary','#now .deck-transport','#now #coverToggle','#now .current-track-display .now-links a','#playerDetails button','#playerDetails input','#playerDetails .rack-reference>a','.genre-nav a','.genre article.track:first-of-type .track-actions button','.genre article.track:first-of-type .track-actions a'];
    return [...document.querySelectorAll(selectors.join(','))].filter(e=>e.getClientRects().length&&!e.hidden).map(e=>{const r=e.getBoundingClientRect();return {label:(e.getAttribute('aria-label')||e.textContent.trim()||e.id).slice(0,80),w:r.width,h:r.height,left:r.left,right:r.right}}).filter(e=>e.w>0&&e.h>0);
   });
   assert(touch.every(e=>e.h>=43&&e.w>=43),'Primary interactive targets at least 44 CSS pixels: '+JSON.stringify(touch.filter(e=>e.h<43||e.w<43)));
   const genre=edition==='dj-pack-2027'?'soca':'country';
   await page.locator('.genre-nav a[href="#'+genre+'"]').click();
   await page.waitForFunction(()=>!document.querySelector('#compactPlayer').hidden);
   await page.locator('#'+genre+' article.track').first().scrollIntoViewIfNeeded();
   await page.screenshot({path:prefix+'-catalogue.png'});
   const dock=await page.locator('#compactPlayer').evaluate(el=>{const r=el.getBoundingClientRect();return {height:r.height,viewport:innerHeight,touches:[...el.querySelectorAll('button,a,input')].map(e=>{const b=e.getBoundingClientRect();return [e.id||e.textContent.trim(),b.width,b.height,b.left>=r.left-1&&b.right<=r.right+1]})}});
   assert(dock.height<=116&&dock.height<dock.viewport*.35&&dock.touches.every(t=>t[1]>=43&&t[2]>=43&&t[3]),'compact dock remains accessible, no larger scrolling footprint: '+JSON.stringify(dock));
   await page.locator('.genre-nav .booth-nav').click();
   await page.waitForFunction(()=>{const p=document.querySelector('#compactPlayer'),r=document.querySelector('#booth').getBoundingClientRect();return !p.hidden&&r.top>=p.getBoundingClientRect().bottom-2&&r.top<innerHeight},null,{timeout:7000});
   await page.screenshot({path:prefix+'-gear.png'});
   await page.locator(edition==='dj-pack-2027'?'#fete-radar':'#concert-radar').scrollIntoViewIfNeeded();
   await page.screenshot({path:prefix+'-radar.png'});
   console.log('Editorial geometry '+edition+' '+viewport.width+'x'+viewport.height+' '+JSON.stringify({layout,dock,touchCount:touch.length}));
  },viewport);
 }
}

// Full-size physical DJ console: inspect both packs at every requested screen size, no media played.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 for(const viewport of [{width:390,height:844},{width:1280,height:500},{width:1280,height:900},{width:1920,height:1080}]){
  await scenario('amari-deck-scale-'+edition+'-'+viewport.width+'x'+viewport.height,async page=>{
   await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.(mp3|wav)(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
   await page.goto(BASE+'/amari-inniss/'+edition+'/#now',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('#signature .bsp-canvas')&&[...document.querySelectorAll('.deck-body')].every(i=>i.complete&&i.naturalWidth===640),null,{timeout:12000});
   await page.locator('.browse-link').click();
   await page.waitForFunction(()=>Math.abs(document.querySelector('#now').getBoundingClientRect().top)<36,null,{timeout:6000});
   const deckGeometry=await page.locator('#now').evaluate(el=>{
    const consoleRect=el.getBoundingClientRect(),mixer=el.querySelector('.twin-console').getBoundingClientRect();
    return {console:{width:consoleRect.width,left:consoleRect.left,right:consoleRect.right},viewport:innerWidth,deckSectionWidth:mixer.width,coverWidth:el.querySelector('#nowArt').getBoundingClientRect().width,decks:[...el.querySelectorAll('.twin-deck')].map(d=>{
      const card=d.getBoundingClientRect(),photo=d.querySelector('.deck-surface--oblique').getBoundingClientRect(),art=d.querySelector('.deck-body'),control=d.querySelector('.deck-transport').getBoundingClientRect();
      return{deck:d.dataset.deckPanel,cardWidth:card.width,cardHeight:card.height,photoWidth:photo.width,photoHeight:photo.height,ratio:photo.width/card.width,aspect:photo.width/photo.height,fits:photo.left>=card.left&&photo.right<=card.right&&control.height>=43,source:art.src,naturalWidth:art.naturalWidth};
    })};
   });
   assert(deckGeometry.console.left>=0&&deckGeometry.console.right<=deckGeometry.viewport+1&&deckGeometry.decks.every(d=>d.ratio>=.84&&d.ratio<=1&&Math.abs(d.aspect-640/427)<.045&&d.fits&&d.naturalWidth===640&&d.source.endsWith('/booth-turntable.webp')),'Original oblique decks occupy at least 84% of each card without distortion or overflow: '+JSON.stringify(deckGeometry));
   console.log('Deck geometry '+edition+' '+viewport.width+'x'+viewport.height+' '+JSON.stringify(deckGeometry));
   await page.locator('#now').screenshot({path:'test-artifacts/amari-deck-scale-'+edition+'-'+viewport.width+'x'+viewport.height+'.png'});
   await page.screenshot({path:'test-artifacts/amari-console-'+edition+'-'+viewport.width+'x'+viewport.height+'.png'});
  },viewport);
 }
}

// Amari: the true web page is under the reveal; test only local visual assets, not streams or analytics.
for (const viewport of [{width:390,height:844},{width:393,height:700},{width:844,height:390}]) {
  await scenario('amari-entrance-'+viewport.width+'x'+viewport.height, async page=>{
    await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
    const response=await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
    assert(response?.ok(),'DJ pack must remain reachable');
    const gate=page.locator('.amari-first-look');
    await gate.waitFor({timeout:5000});
    await page.waitForFunction(()=>document.querySelector('.amari-first-look__portrait')?.naturalWidth>0);
    const bounds=await gate.evaluate(o=>{const r=o.getBoundingClientRect(),p=o.querySelector('img'),s=o.querySelector('svg');return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight,fit:getComputedStyle(p).objectFit,spiral:s.getAttribute('viewBox')}});
    assert(bounds.left<=1&&bounds.top<=1&&bounds.right>=bounds.width-1&&bounds.bottom>=bounds.height-1,'First Look covers viewport: '+JSON.stringify(bounds));
    assert.equal(bounds.fit,'cover');assert.equal(bounds.spiral,'0 0 720 1280');
    assert.equal(await gate.locator('video.amari-first-look__motion').count(),1);assert.equal(await gate.locator('.amari-first-look__enter').count(),0,'no required enter control');
    assert.equal(await gate.locator('.amari-first-look__stroke').getAttribute('pathLength'),'1');
    assert.equal(await gate.locator('.amari-first-look__fibonacci-frame rect').count(),10);
    await page.screenshot({path:'test-artifacts/amari-entrance-'+viewport.width+'x'+viewport.height+'.png'});
    await gate.waitFor({state:'detached',timeout:6000});
    assert.equal((await page.locator('.hero .artist-name').innerText()).toUpperCase(),'AMARI INNISS','artist name visible independently of image');
    await page.waitForFunction(()=>document.querySelector('.hero img')?.naturalWidth>0&&getComputedStyle(document.querySelector('.hero')).backgroundImage.includes('gradient'),null,{timeout:5000});
    const layout=await page.evaluate(()=>{const m=document.querySelector('main').getBoundingClientRect(),p=document.querySelector('.now'),t=document.querySelector('.track-actions .button'),h=document.querySelector('.hero img');return {left:m.left,right:m.right,viewport:innerWidth,glass:getComputedStyle(p).backdropFilter,button:t.getBoundingClientRect().height,heroRatio:h.getBoundingClientRect().width/h.getBoundingClientRect().height}});
    assert(layout.left>=0&&layout.right<=layout.viewport+1&&layout.glass.includes('blur')&&layout.button>=43&&Math.abs(layout.heroRatio-1200/630)<.1,'glass player, full cover art and touch-friendly buttons fit the viewport');
    assert.equal(await page.locator('#now').evaluate(el=>getComputedStyle(el).position),'relative','full twin deck stays in normal document flow');assert.equal(await page.locator('#compactPlayer').evaluate(el=>getComputedStyle(el).position),'fixed','compact transport handles scroll pinning');
    assert.equal(await page.locator('.genre-player-link[href="#now"]').count(),4,'each music section has an inline return-to-player control');
    await page.waitForFunction(()=>{const i=document.querySelector('.gear-stage img');return i?.naturalWidth>0&&i.getBoundingClientRect().width>200},null,{timeout:5000});
    await page.screenshot({path:'test-artifacts/amari-pack-glass-'+viewport.width+'x'+viewport.height+'.png'});
     assert.equal(await page.locator('.artist-proof,.momentum,.reach-proof,.achievement-grid').count(),0,'music-only DJ pack');
    await page.locator('.browse-link').click();
    await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect();return p.top>=-1&&p.top<36},null,{timeout:5000});
    await page.screenshot({path:'test-artifacts/amari-pack-player-'+viewport.width+'x'+viewport.height+'.png'});
    await page.locator('#coverToggle').click();
    await page.waitForFunction(()=>document.querySelector('#coverViewer').open&&document.querySelector('#coverLargeArt').naturalWidth>0);
    assert.equal(await page.locator('#coverViewerTitle').innerText(),'One for the Road');
    const zoom=await page.locator('#coverLargeArt').evaluate(el=>({w:el.getBoundingClientRect().width,h:el.getBoundingClientRect().height,small:document.querySelector('#nowArt').getBoundingClientRect().width}));
    assert(zoom.w>zoom.small&&Math.abs(zoom.w-zoom.h)<2,'centre cover expands uncropped');
    await page.screenshot({path:'test-artifacts/amari-cover-expanded-'+viewport.width+'x'+viewport.height+'.png'});
    await page.locator('#coverViewerImage').click();
    await page.waitForFunction(()=>!document.querySelector('#coverViewer').open&&document.querySelector('#coverToggle').getAttribute('aria-expanded')==='false');
    assert(!(await page.locator('#coverViewer').evaluate(el=>el.open)),'second tap reduces cover');
    assert.equal(await page.locator('#coverToggle').getAttribute('aria-expanded'),'false');
    await page.locator('#coverToggle').click();
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('#coverViewer').open&&document.querySelector('#coverToggle').getAttribute('aria-expanded')==='false'&&document.activeElement.id==='coverToggle');

    await page.locator('.genre-nav a[href="#soca"]').click();
    await page.waitForFunction(()=>{const p=document.querySelector('#compactPlayer'),r=document.querySelector('#soca').getBoundingClientRect(),offset=p.getBoundingClientRect().bottom;return !p.hidden&&r.top>=offset-2&&r.top<offset+55},null,{timeout:5000});
    await page.screenshot({path:'test-artifacts/amari-pack-soca-'+viewport.width+'x'+viewport.height+'.png'});
    const dock=await page.locator('#compactPlayer').evaluate(el=>({top:el.getBoundingClientRect().top,height:el.getBoundingClientRect().height,viewport:innerHeight}));
    assert(dock.top>=-2&&dock.top<3&&dock.height<=116&&dock.height<dock.viewport*.35,'compact dock preserves room for scrolling music: '+JSON.stringify(dock));
    await page.evaluate(()=>window.scrollBy({top:230,behavior:'instant'}));
    await page.waitForFunction(()=>!document.querySelector('#compactPlayer').hidden&&Math.abs(document.querySelector('#compactPlayer').getBoundingClientRect().top)<3);
    const split=await page.evaluate(()=>{const p=document.querySelector('#now'),d=document.querySelector('#playerDetails'),mini=document.querySelector('#compactPlayer');return {full:getComputedStyle(p).position,detail:getComputedStyle(d).position,mini:getComputedStyle(mini).position,detailBottom:d.getBoundingClientRect().bottom,signatureInside:p.contains(document.querySelector('#signature')),mixerInside:d.contains(document.querySelector('#masterVolume')),transportInside:mini.contains(document.querySelector('#compactSeek')),audioCount:document.querySelectorAll('audio[data-audio-deck]').length}});assert(split.full==='relative'&&split.detail==='static'&&split.mini==='fixed'&&split.detailBottom<=0&&split.signatureInside&&split.mixerInside&&split.transportInside&&split.audioCount===2,'full mixer scrolls away; compact transport uses existing two media decks: '+JSON.stringify(split));
    await page.locator('#soca .genre-player-link[href="#now"]').evaluate(a=>a.scrollIntoView({block:'center'}));await page.locator('#soca .genre-player-link[href="#now"]').click();await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect(),d=document.querySelector('#playerDetails').getBoundingClientRect();return Math.abs(p.top)<3&&Math.abs(d.top-p.bottom)<3&&d.bottom<=innerHeight+3},null,{timeout:5000});
    await page.locator('.genre-nav a[href="#soca"]').click();

    await page.locator('.genre-nav .booth-nav').click();
    await page.waitForFunction(()=>{const p=document.querySelector('#compactPlayer'),r=document.querySelector('#booth').getBoundingClientRect(),offset=p.getBoundingClientRect().bottom;return !p.hidden&&r.top>=offset-2&&r.top<offset+55},null,{timeout:5000});
    assert.equal(await page.locator('.booth-card').count(),6,'six independently illustrated equipment recommendations');
    assert(await page.evaluate(()=>!!(document.querySelector('#nye').compareDocumentPosition(document.querySelector('#booth'))&Node.DOCUMENT_POSITION_FOLLOWING)),'all music including New Year special precedes the DJ equipment section');
    assert.equal(await page.locator('.booth-card .booth-spec[target="_blank"][rel="noopener noreferrer"]').count(),6,'six original illustrated gear links remain direct manufacturer details');
    assert.deepEqual(await page.locator('.rack-reference-card .booth-spec[target="_blank"][rel="noopener noreferrer"]').evaluateAll(links=>links.map(a=>a.href)),['https://dbxpro.com/en-US/products/286s/description','https://dbxpro.com/en-US/products/driverack-pa2/description','https://www.crownaudio.com/en-US/products/xti-6002'],'three additional verified direct rack equipment links without affiliate tracking');
    assert.equal(await page.locator('.booth-spec[target="_blank"][rel="noopener noreferrer"]').count(),9,'all nine equipment links point to manufacturer details without affiliate tracking');
    assert((await page.locator('.booth-disclosure').innerText()).includes('no brand sponsorship or affiliate links'),'explicit truthful independence');
    await page.waitForFunction(()=>document.querySelector('.booth-card img')?.naturalWidth>0,null,{timeout:5000});
    const boothFit=await page.evaluate(()=>{const g=document.querySelector('.booth-grid'),r=g.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&g.scrollWidth>g.clientWidth&&[...g.children].every(e=>e.getBoundingClientRect().width<=g.clientWidth+1)});
    assert(boothFit,'gear ribbon scrolls inside its responsive container');
    await page.locator('#gear-next').click();await page.waitForFunction(()=>document.querySelector('#booth-ribbon').scrollLeft>20,null,{timeout:2500});
    assert.equal(await page.locator('.booth-tool a[href="/amari-inniss/dj-pack-2027/planner/"]').count(),1,'DJ-branded FTN Events planner linked in ribbon');
    await page.locator('#gear-prev').click();await page.waitForFunction(()=>document.querySelector('#booth-ribbon').scrollLeft<3,null,{timeout:2500});
    await page.screenshot({path:'test-artifacts/amari-pack-booth-'+viewport.width+'x'+viewport.height+'.png'});

    assert.equal(await page.locator('.tracklist').count(),4,'three DJ genres and NYE listening bonus');
    assert.equal(await page.locator('article.track[data-recording-code]').count(),19,'nineteen original DJ masters preserved');
    assert.equal(await page.locator('.full-site-cta a[href="/amari-inniss/"]').count(),1,'prominent full artist website link before gear');
    assert(await page.evaluate(()=>['soca','urban','reggae','nye','booth','fete-radar'].every((id,i,ids)=>i===0||!!(document.querySelector('#'+ids[i-1]).compareDocumentPosition(document.querySelector('#'+id))&Node.DOCUMENT_POSITION_FOLLOWING))),'DJ music order before gear');
    assert.equal(await page.locator('.radar-event').count(),38,'curated sourced upcoming calendar');
    for(const title of ['K-Paya Cooler Cruise','Fete Nation: The Fun District','Soca Loveboat: Wonderland of the Sea','WE JAMMIN’ — Privé Carnival Boat Cruise','Westmoorings Fete by D Sea','Frantic Trinis All Inclusive','TRIBE Las Jam Carnival 2027','Citrus Trinidad Carnival 2027','DUCK WORK DDI 2027','Stink & Dutty ROAD 2027']) assert.equal(await page.locator('#fete-radar .radar-event h3').filter({hasText:title}).count(),1,'verified event '+title+' exists once');
    assert((await page.locator('.radar-event').filter({hasText:'CIAO:'}).locator('.radar-lineup').innerText()).includes('Selecta Tifa'),'official cruise DJ lineup displayed');
    assert((await page.locator('.radar-event').filter({hasText:'CIAO:'}).locator('.radar-lineup').innerText()).includes('Hey Choppi'),'official cruise artist displayed');
    for(const title of ['IZ WE 2027','Soca Startr:','Blue Range Cooler Fete','Soca Brainwash Music Festival','POWDA','Fete Yard 2027','VYBE: The Butterfly Effect','Jus’so Fete','SOLEIL All Inclusive 2027']) assert.equal(await page.locator('.radar-event').filter({hasText:title}).count(),1,'approved event '+title+' exists once');
    assert.equal(await page.locator('.radar-event').filter({hasText:'Mical Teja: MAS The Festival'}).getAttribute('data-end'),'2027-01-11');
    assert((await page.locator('.radar-event').filter({hasText:'South Oman Must Look Good'}).locator('.radar-lineup').textContent()).includes('Scrunter'),'promoter-supplied lineup displayed');
    assert.equal(await page.locator('#fete-radar a[href="fete-radar-2027.ics"][download]').count(),1);
    const feteIcs=await (await page.request.get(BASE+'/amari-inniss/dj-pack-2027/fete-radar-2027.ics')).text();
    assert.equal((feteIcs.match(/BEGIN:VEVENT/g)||[]).length,38);
    for(const uid of ['fete-radar-2027-citrus','fete-radar-2027-duck-work-ddi','fete-radar-2027-stink-dutty-road']) assert.equal(feteIcs.split('UID:'+uid+'@ftnplatform.org').length,2,'verified calendar UID '+uid+' occurs once');
    await page.locator('.genre-nav a[href="#fete-radar"]').click();
    await page.locator('#fete-radar [data-region-filter="regional"]').click();
    assert.equal(await page.locator('#fete-radar .radar-event[data-region="tt"]:visible').count(),0,'regional filter excludes Trinidad dates');
    await page.locator('#fete-radar [data-region-filter="all"]').click();
    await page.screenshot({path:'test-artifacts/amari-fete-radar-'+viewport.width+'x'+viewport.height+'.png'});
    assert(await page.evaluate(()=>!!(document.querySelector('.resources').compareDocumentPosition(document.querySelector('#booth'))&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(document.querySelector('#booth').compareDocumentPosition(document.querySelector('#fete-radar'))&Node.DOCUMENT_POSITION_FOLLOWING)),'gear and radar sit at the very end after download resources');
    assert.equal(await page.locator('#nye article.nye-track').count(),2,'two New Year records');
    assert.equal(await page.locator('#nye article[data-track="1157-ballad"]').count(),1,'original archived ballad present');
    assert.equal(await page.locator('#nye article[data-track="new-year-song"]').count(),1,'founder-confirmed Better Days (New Year Song) present');
    assert.equal(await page.locator('#nye [data-play="1157-fresh-lyrics"],#nye [data-play="midnight-auld-lang-syne"]').count(),0,'exclude alternate 11:57 and superseded Auld Lang Syne from DJ pack');
    assert((await page.locator('#nye article[data-track="new-year-song"]').innerText()).includes('Better Days (New Year Song)'),'identified recording uses founder-approved title');
    assert((await page.locator('#nye').innerText()).includes('11:57 PM'),'explicit local countdown cue');
    const nyeAudio=page.locator('#nye article .track-actions a[download][href$=".mp3"]'),nyeScores=page.locator('#nye article .track-actions a[download][href$=".pdf"]');
    assert.equal(await nyeAudio.count(),2,'both authorized NYE MP3 promo downloads present');
    assert.equal(await nyeScores.count(),2,'both separately authorized NYE PDF rehearsal scores present');
    assert.equal(await page.locator('#nye article .track-actions a[download]').count(),4,'only the two audio and two score downloads');
    const audioLinks=await nyeAudio.evaluateAll(links=>links.map(a=>a.getAttribute('href')).sort()),scoreLinks=await nyeScores.evaluateAll(links=>links.map(a=>a.getAttribute('href')).sort());
    assert.deepEqual(audioLinks,['/assets/amari-inniss/studio/1157-ballad-full.mp3','/assets/amari-inniss/studio/new-year-song-full.mp3'],'each NYE MP3 points to its distinct approved recording');
    assert.deepEqual(scoreLinks,['/assets/amari-inniss/steelpan-scores-2027/1157-ballad-steelpan-score.pdf','/assets/amari-inniss/steelpan-scores-2027/new-year-song-steelpan-score.pdf'],'each NYE PDF points to its distinct approved rehearsal score');
    for(const href of [...audioLinks,...scoreLinks]){const response=await page.request.head(BASE+href);assert(response.ok(),'authorized NYE download target resolves: '+href);}
    assert.equal(await page.locator('#nye article .track-actions a:not([download])').count(),0,'no fabricated store links');
    const fireDownloads=page.locator('#reggae article[data-track="fire-under-the-skin"] a[download]');
    const fireHrefs=await fireDownloads.evaluateAll(links=>links.map(a=>a.getAttribute('href')).sort());
    assert.equal(await fireDownloads.count(),2,'Fire has exactly one approved MP3 and one rehearsal PDF');
    assert.deepEqual(fireHrefs,['/assets/amari-inniss/steelpan-scores-2027/fire-under-the-skin-steelpan-score.pdf','/assets/amari-inniss/studio/fire-under-the-skin-site.mp3?v=20261226.2'],'Fire retains its exact authorized score and versioned promo MP3');
    for(const href of fireHrefs){const response=await page.request.head(BASE+href);assert(response.ok(),'authorized Fire download target resolves: '+href);}
     assert.equal(await page.locator('.artist-proof,.momentum,.reach-proof,.achievement-grid,[data-kbd-milestone],[data-dizy-dash]').count(),0,'artist momentum and reach removed from this pack');
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
 
    // Playwright uses a generated one-second fixture in place of the real track, never a real music stream.
    await page.route('**/assets/amari-inniss/studio/1157-ballad-full.mp3',route=>route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(1)}));
    await page.locator('#nye article[data-track="1157-ballad"] [data-play]').click();
    assert.equal(await page.locator('#nowTitle').innerText(),'11:57 (Original Ballad)','NYE original loads into signature player');
    assert.equal(await page.locator('#nowDownload').isHidden(),false,'authorized 11:57 promo download visible');
    assert((await page.locator('#nowDownload').getAttribute('href')).includes('/1157-ballad-full.mp3'));
    assert.equal(await page.locator('#nowSpotify').isHidden(),true,'unverified store link hidden');
    await page.locator('#djAudio').evaluate(a=>a.pause());
    await page.route('**/assets/amari-inniss/studio/new-year-song-full.mp3',route=>route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(1)}));
    await page.locator('#nye article[data-track="new-year-song"] [data-play]').click();
    assert.equal(await page.locator('#nowTitle').innerText(),'Better Days (New Year Song)','correct identified New Year recording is selected');
    assert((await page.locator('#djAudio').getAttribute('src')).includes('/new-year-song-full.mp3'),'correct original audio asset');
    assert((await page.locator('#nowArt').getAttribute('src')).includes('/new-year-song.webp'),'correct original cover asset');
    assert.equal(await page.locator('#nowDownload').isHidden(),false,'Better Days promo download visible');
    assert((await page.locator('#nowDownload').getAttribute('href')).includes('/new-year-song-full.mp3'));
    assert((await page.locator('#nowDownload').getAttribute('download')).includes('Better Days'));
    await page.locator('#djAudio').evaluate(a=>a.pause());
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.reload({waitUntil:'domcontentloaded'});
    assert.equal(await page.locator('.amari-first-look').count(),0,'reduced motion skips transition');
    assert.equal(await page.locator('.momentum-pulse-js').count(),0,'decorative pulsing disabled in reduced motion');
  },viewport);
}

// Restrained executive palette: body is true near-black; gold is the primary
// action, red/green remain meaningful local signals rather than broad color washes.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  await scenario('amari-executive-palette-'+edition+'-'+viewport.width,async page=>{
   await page.emulateMedia({reducedMotion:'reduce'});
   await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
   await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded'});
   const colors=await page.evaluate(()=>{
    const style=s=>getComputedStyle(document.querySelector(s)), rgb=s=>s.match(/\d+(?:\.\d+)?/g).slice(0,3).map(Number);
    const lum=a=>a.map(v=>{v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)}).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
    const contrast=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
    const body=style('body'),primary=style('.hero .button.primary'),deck=style('#now .deck-transport');
    const stops=[...primary.backgroundImage.matchAll(/rgb\(([^)]+)\)/g)].map(m=>rgb(m[1]));
    return {body:body.backgroundColor,bodyImage:body.backgroundImage,bodyContrast:contrast(rgb(body.color),rgb(body.backgroundColor)),primaryImage:primary.backgroundImage,primaryContrast:Math.min(...stops.map(c=>contrast(c,rgb(primary.color)))),deckImage:deck.backgroundImage,heroImage:style('.hero').backgroundImage,playerImage:style('#now').backgroundImage,glass:style('#now').backdropFilter,overflow:document.documentElement.scrollWidth-innerWidth};
   });
   assert.equal(colors.body,'rgb(9, 9, 9)');assert.equal(colors.bodyImage,'none','no broad page-wide two-tone diffusion');
   assert(colors.bodyContrast>=4.5&&colors.primaryContrast>=4.5,'WCAG normal text contrast across gold CTA gradient: '+JSON.stringify(colors));
   assert(colors.heroImage.includes('gradient')&&colors.playerImage.includes('gradient')&&colors.glass.includes('blur'),'local gold highlights and black lacquer player retained');
   assert(colors.overflow<=3,'no horizontal overflow at target viewport');
   const orientation=await page.locator('#now .deck-surface--oblique').first().evaluate(el=>{const b=el.getBoundingClientRect(),d=el.closest('.twin-deck'),mini=document.querySelector('#compactPlayer');return {matrix:getComputedStyle(el).transform,width:b.width,height:b.height,title:getComputedStyle(d.querySelector('.deck-track-name')).transform,control:getComputedStyle(d.querySelector('.deck-transport')).transform,arm:getComputedStyle(el.querySelector('.deck-fixed-arm')).transform,full:getComputedStyle(document.querySelector('#now')).position,compact:getComputedStyle(mini).position}});
   assert(orientation.title==='none'&&orientation.control==='none'&&orientation.arm==='none','horizontal hardware does not rotate external artist labels or independently move fixed stylus');
   assert(orientation.full==='relative'&&orientation.compact==='fixed','full battle deck remains in flow, compact transport retains its independent position');
   assert(orientation.width>orientation.height&&orientation.matrix==='none','actual oblique turntable stays horizontal at both portrait phone and desktop widths');
   assert.equal(await page.locator('.hero [data-amari-share-love]').count(),1);
   await page.screenshot({path:'test-artifacts/amari-executive-top-'+edition+'-'+viewport.width+'.png'});
   await page.locator('.browse-link').click();await page.waitForFunction(()=>document.querySelector('#now').getBoundingClientRect().top<36,null,{timeout:5000});
   await page.screenshot({path:'test-artifacts/amari-executive-dock-'+edition+'-'+viewport.width+'.png'});
   assert(await page.locator('#djAudio').evaluate(a=>a.paused),'style does not change the audio transport');
  },viewport);
 }
}

// Desktop layout starts with the music console, without autoplay or artist momentum.
await scenario('amari-dj-pack-glass-desktop',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\\.mp3(?:\\?|$)|\\.wav(?:\\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.hero img')?.naturalWidth>0&&!!document.querySelector('#signature .bsp-canvas'),null,{timeout:5000});
   const g=await page.evaluate(()=>{const p=document.querySelector('#now').getBoundingClientRect(),h=document.querySelector('.hero').getBoundingClientRect(),d=document.querySelector('#playerDetails').getBoundingClientRect();return {pTop:p.top,heroTop:h.top,detailsBottom:d.bottom,paused:document.querySelector('#djAudio').paused,momentum:document.querySelectorAll('.artist-proof,.momentum,.reach-proof,.achievement-grid').length}});
   assert(g.pTop>=0&&g.pTop<180&&g.heroTop>=g.detailsBottom-3&&g.paused&&g.momentum===0,'music console first, no artist momentum, no autoplay: '+JSON.stringify(g));
  await page.waitForFunction(()=>document.querySelector('.gear-stage img')?.naturalWidth>0,null,{timeout:5000});
  await page.screenshot({path:'test-artifacts/amari-pack-glass-1280x900.png'});
  await page.locator('.browse-link').click();
  await page.waitForFunction(()=>document.querySelector('#now').getBoundingClientRect().top<36,null,{timeout:3000});
  await page.screenshot({path:'test-artifacts/amari-pack-player-1280x900.png'});
  await page.locator('.genre-nav a[href="#soca"]').click();
  await page.waitForFunction(()=>{const dock=document.querySelector('#compactPlayer'),p=dock.getBoundingClientRect(),s=document.querySelector('#soca').getBoundingClientRect();return !dock.hidden&&s.top>=p.bottom-2&&s.top<p.bottom+55&&getComputedStyle(dock).position==='fixed'},null,{timeout:3000});
  await page.screenshot({path:'test-artifacts/amari-pack-soca-1280x900.png'});
  await page.locator('.genre-nav .booth-nav').click();
  await page.waitForFunction(()=>{const dock=document.querySelector('#compactPlayer'),p=dock.getBoundingClientRect(),s=document.querySelector('#booth').getBoundingClientRect();return !dock.hidden&&s.top>=p.bottom-2&&s.top<p.bottom+55&&getComputedStyle(dock).position==='fixed'},null,{timeout:3000});
  await page.waitForFunction(()=>document.querySelector('.booth-card img')?.naturalWidth>0,null,{timeout:5000});
  assert.equal(await page.locator('.booth-card').count(),6);
  assert.deepEqual(await page.locator('.rack-reference-card .booth-spec[target="_blank"][rel="noopener noreferrer"]').evaluateAll(links=>links.map(a=>a.href)),['https://dbxpro.com/en-US/products/286s/description','https://dbxpro.com/en-US/products/driverack-pa2/description','https://www.crownaudio.com/en-US/products/xti-6002'],'U.S. pack has the same three verified professional rack references');
  await page.screenshot({path:'test-artifacts/amari-pack-booth-1280x900.png'});

},{width:1280,height:900});

// The approved oblique booth photograph, fixed cartridge and dynamic label.
// Both actual deck media elements must control vinyl motion, never the selected cue.
for(const [edition,viewport,choice] of [['dj-pack-2027',{width:390,height:844},'right-dey'],['us-dj-pack-2027',{width:1280,height:900},'fair-warning']]){
 await scenario('amari-oblique-vinyl-'+edition,async page=>{
  await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(BASE))return route.abort('blockedbyclient');if(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u))return route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(5)});return route.continue()});
  await page.goto(BASE+'/amari-inniss/'+edition+'/#now',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>[...document.querySelectorAll('.deck-body')].every(i=>i.complete&&i.naturalWidth===640)&&!!document.querySelector('#signature .bsp-canvas'),null,{timeout:6000});
  assert.equal(await page.locator('.deck-surface--oblique').count(),2);
  assert(await page.locator('.deck-body').evaluateAll(imgs=>imgs.every(i=>i.src.endsWith('/booth-turntable.webp'))),'exact oblique approved booth image is reused, not overhead artwork');
  assert.equal(await page.locator('.deck-tonearm').count(),0,'no synthetic rotating tonearm');
  const states=()=>page.evaluate(()=>[...document.querySelectorAll('.twin-deck')].map(d=>({deck:d.dataset.deckPanel,spinning:d.dataset.spinning,label:d.querySelector('[data-deck-art]').getAttribute('src'),labelMotion:getComputedStyle(d.querySelector('[data-deck-art]')).animationPlayState,groove:getComputedStyle(d.querySelector('.deck-groove-spin')).animationPlayState,arm:getComputedStyle(d.querySelector('.deck-fixed-arm')).transform})));
  const initial=await states();assert(initial.every(d=>d.spinning==='false'&&d.labelMotion==='paused'&&d.groove==='paused'&&d.arm==='none'),'idle and queued decks do not spin');
  await page.locator('#now').screenshot({path:'test-artifacts/amari-oblique-idle-'+edition+'.png'});
  await page.locator('[data-deck-panel="A"] [data-deck-trigger]').click();
  await page.waitForFunction(()=>document.querySelector('[data-deck-panel=A]').dataset.spinning==='true'&&document.querySelector('audio[data-audio-deck=A]').currentTime>.1,null,{timeout:5000});
  const first=await states();assert(first[0].spinning==='true'&&first[0].labelMotion==='running'&&first[0].groove==='running'&&first[1].spinning==='false'&&first[0].arm==='none','only the actual audible playing deck spins');
  const matrix=await page.locator('[data-deck-art=A]').evaluate(i=>getComputedStyle(i).transform);
  await page.waitForFunction(x=>getComputedStyle(document.querySelector('[data-deck-art=A]')).transform!==x,matrix,{timeout:1500});
  await page.locator('#now').screenshot({path:'test-artifacts/amari-oblique-playing-'+edition+'.png'});
  await page.locator('article.track[data-track="'+choice+'"] [data-play]').click();
  await page.waitForFunction(()=>document.querySelector('[data-deck-panel=B]').dataset.spinning==='true'&&document.querySelector('[data-deck-panel=A]').dataset.spinning==='false'&&document.querySelector('audio[data-audio-deck=B]').currentTime>.1,null,{timeout:5000});
  const second=await states();assert(second[1].spinning==='true'&&second[1].labelMotion==='running'&&second[0].spinning==='false'&&second.every(d=>d.arm==='none'));
  assert.equal(second[1].label,await page.locator('#nowArt').getAttribute('src'),'actual selected single artwork becomes the record label');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('[data-deck-art=B]').evaluate(i=>getComputedStyle(i).animationName),'none','reduced motion disables visual rotation without changing audio');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>[...document.querySelectorAll('.twin-deck')].every(d=>d.dataset.spinning==='false'),null,{timeout:3000});
  assert((await states()).every(d=>d.spinning==='false'&&d.groove==='paused'),'pause freezes the current spin and cue');
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>document.querySelector('#djAudio').ended&&[...document.querySelectorAll('.twin-deck')].every(d=>d.dataset.spinning==='false'),null,{timeout:9000});
  assert((await states()).every(d=>d.spinning==='false'),'natural end stops rotation without fake cue activity');
 },viewport);
}

// Twin deck: independent audio elements alternate with an explicit cue and optional auto handoff.
await scenario('amari-twin-deck-handoff',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(BASE))return route.abort('blockedbyclient');if(/\.mp3(?:\?|$)/i.test(u))return route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(u.includes('/01-one-for-the-road.mp3')?6:20)});return route.continue()});
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#signature .bsp-canvas')&&[...document.querySelectorAll('.deck-body')].every(i=>i.complete&&i.naturalWidth>0),null,{timeout:6000});
  assert.equal(await page.locator('.twin-deck').count(),2,'two independent deck panels');
  assert.equal(await page.locator('audio[data-audio-deck]').count(),2,'two actual media elements');
  assert(await page.locator('audio[data-audio-deck]').evaluateAll(a=>a.every(x=>x.paused)),'no song starts on page load');
  assert.equal(await page.locator('#now').getAttribute('data-active-deck'),'A');
  assert.equal(await page.locator('[data-deck-title="B"]').innerText(),'Pretty in Oil');
  assert.equal(await page.locator('#nowTitle').innerText(),'One for the Road');
  assert((await page.locator('#nowApple').getAttribute('href')).includes('6816052091?i=6816052092'),'correct Apple Music link for default song');
  assert.equal(await page.locator('#autoHandoff').getAttribute('aria-pressed'),'false','auto handoff requires opt-in');
  assert.equal(await page.locator('#crossfadeToggle').getAttribute('aria-pressed'),'false','crossfade requires opt-in');
  // Filter both the ribbon and the music library, then export exact local filenames.
  assert.equal(await page.locator('article.track[data-recording-code] .dj-data:not([hidden])').count(),19,'all analyzed masters have at least one reliable metadata field');
  assert((await page.locator('#nowDjMeta').innerText()).includes('111.4 BPM')&&(await page.locator('#nowDjMeta').innerText()).includes('6B'),'One for the Road measured tempo and Camelot key');
  assert.equal(await page.locator('#trackSearch,#clearSearch,#exportPlaylist,#exportCsv,.dj-library-tools').count(),0,'no redundant search or export section');
  assert.equal(await page.locator('article.track:visible').count(),22);

  await page.locator('.deck-body').evaluateAll(async images=>{await Promise.all(images.map(i=>i.decode()));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
  await page.locator('#now').screenshot({path:'test-artifacts/amari-twin-deck-idle.png'});
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>!document.querySelector('audio[data-audio-deck=A]').paused&&document.querySelector('[data-deck-panel="A"]').dataset.playing==='true',null,{timeout:4000});
  assert.equal(await page.locator('[data-deck-panel="A"]').getAttribute('data-playing'),'true');
  await page.locator('article.track[data-track="right-dey"] [data-play]').click();
  await page.waitForFunction(()=>document.querySelector('#now').dataset.activeDeck==='B'&&!document.querySelector('audio[data-audio-deck=B]').paused,null,{timeout:4000});
  assert(await page.locator('audio[data-audio-deck="A"]').evaluate(a=>a.paused),'old deck stops before next plays');
  assert.equal(await page.locator('#nowTitle').innerText(),'Right Dey');
  assert.equal(await page.locator('#signature').getAttribute('data-signature-deck'),'B','spectrum follows real active audio');
  assert.equal(await page.locator('article.track [data-queue]').count(),0,'no redundant per-song cue buttons');
  await page.locator('article.track[data-track="one-for-the-road"] [data-play]').click();
  await page.waitForFunction(()=>document.querySelector('#now').dataset.activeDeck==='A'&&!document.querySelector('audio[data-audio-deck=A]').paused,null,{timeout:4000});
  assert.equal(await page.locator('#nowTitle').innerText(),'One for the Road');
  assert(await page.locator('audio[data-audio-deck="B"]').evaluate(a=>a.paused),'deck B stops on/after handoff');
  await page.locator('#masterVolume').evaluate(el=>{el.value=58;el.dispatchEvent(new Event('input',{bubbles:true}));});
  assert.equal(await page.locator('#masterLevel').innerText(),'58%');
  assert(await page.locator('audio[data-audio-deck]').evaluateAll(a=>a.every(x=>Math.abs(x.volume-.58)<.01)),'master volume changes both actual audio elements');
  assert.equal(await page.locator('#cueTrack').innerText(),'Pretty in Oil');
  await page.locator('#autoHandoff').click();
  // Let the real six-second fixture end naturally: the route fixture does not implement HTTP range seeking.
  try{await page.waitForFunction(()=>document.querySelector('#now').dataset.activeDeck==='B'&&document.querySelector('#nowTitle').textContent==='Pretty in Oil'&&!document.querySelector('#djAudio').paused,null,{timeout:12000});}
  catch(err){throw Error('Natural auto handoff did not occur: '+JSON.stringify(await page.evaluate(()=>({status:document.querySelector('#status').textContent,active:document.querySelector('#now').dataset.activeDeck,auto:document.querySelector('#autoHandoff').getAttribute('aria-pressed'),cue:document.querySelector('#cueTrack').textContent,audios:[...document.querySelectorAll('audio[data-audio-deck]')].map(a=>({deck:a.dataset.audioDeck,paused:a.paused,ended:a.ended,time:a.currentTime,duration:a.duration,readyState:a.readyState,error:a.error?.message}))})))+'; '+err.message);}
  assert.equal(await page.locator('#signature').getAttribute('data-signature-deck'),'B');
  await page.locator('#toggle').click();
  assert(await page.locator('audio[data-audio-deck]').evaluateAll(a=>a.every(x=>x.paused)),'pause stops active deck without starting the other');
  // Use actual fixture media elements to verify opt-in audible overlap then old deck stops.
  await page.locator('#autoHandoff').click();
  await page.locator('#crossfadeToggle').click();
  await page.locator('#toggle').click();
  await page.waitForFunction(()=>!document.querySelector('#djAudio').paused);
  await page.locator('article.track[data-track="right-dey"] [data-play]').click();
  await page.waitForFunction(()=>document.querySelector('#now').dataset.crossfading==='true'&&[...document.querySelectorAll('audio[data-audio-deck]')].every(a=>!a.paused&&!a.muted),null,{timeout:5000});
  assert.equal(await page.locator('#nowTitle').innerText(),'Right Dey');
  await page.waitForFunction(()=>document.querySelector('#now').dataset.crossfading==='false'&&[...document.querySelectorAll('audio[data-audio-deck]')].filter(a=>!a.paused).length===1,null,{timeout:5500});
  await page.locator('#toggle').click();
  assert(await page.locator('audio[data-audio-deck]').evaluateAll(a=>a.every(x=>x.paused)),'pause stops all playback after fade');

  assert.equal(await page.locator('article.track[data-recording-code]').count(),19,'all original DJ MP3s intact');
  assert.equal(await page.locator('article.track .apple-music[href^="https://music.apple.com/"]').count(),19,'all 19 issued masters have exact Apple Music links');
  assert.equal(await page.locator('#nye .apple-music').count(),0,'no invented Apple links for bonus tracks');
  await page.locator('#reggae article[data-track="fire-under-the-skin"] [data-play]').click();
  assert.equal(await page.locator('#nowTitle').innerText(),'Fire Under the Skin');
  assert((await page.locator('#djAudio').getAttribute('src')).includes('fire-under-the-skin-site.mp3?v=20261226.2'));
  assert((await page.locator('#nowArt').getAttribute('src')).includes('fire-under-the-skin-pan-workshop-640.webp'));
  assert((await page.locator('#nowDownload').getAttribute('download')).includes('Fire Under the Skin'));
  assert((await page.locator('#nowDjMeta').innerText()).includes('131.5 BPM')&&(await page.locator('#nowDjMeta').innerText()).includes('6A'));
  await page.locator('#djAudio').evaluate(a=>a.pause());
},{width:1280,height:900});

// A single phone-sized song selection must start actual audio, not only toggle the UI.
await scenario('amari-mobile-first-tap-audio',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const AC=window.AudioContext||window.webkitAudioContext;
    window.__firstTap={calls:[],resumes:[],outputs:[],sources:[]};
    const nativePlay=HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play=function(...args){
      if(this.dataset.audioDeck)window.__firstTap.calls.push({deck:this.dataset.audioDeck,activation:navigator.userActivation?.isActive,muted:this.muted});
      return nativePlay.apply(this,args);
    };
    if(!AC)return;
    const resume=AC.prototype.resume,create=AC.prototype.createMediaElementSource;
    AC.prototype.resume=function(...args){window.__firstTap.resumes.push({activation:navigator.userActivation?.isActive});return resume.apply(this,args)};
    AC.prototype.createMediaElementSource=function(a){window.__firstTap.sources.push({deck:a.dataset.audioDeck,state:this.state});return create.call(this,a)};
    const nativeConnect=AudioNode.prototype.connect;
    AudioNode.prototype.connect=function(destination,...args){
      const result=nativeConnect.call(this,destination,...args);
      if(destination===this.context.destination&&this instanceof GainNode){
        const analyser=this.context.createAnalyser();analyser.fftSize=1024;nativeConnect.call(this,analyser);window.__firstTap.outputs.push({node:this,analyser,context:this.context});
      }
      return result;
    };
  });
  await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(BASE))return route.abort('blockedbyclient');if(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u))return route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(20)});return route.continue()});
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.querySelector('#signature .bsp-canvas'),null,{timeout:6000});
  assert.equal(await page.evaluate(()=>window.__firstTap.calls.length),0,'no initial autoplay');
  // Select a song other than the initial highlighted one, once only.
  await page.locator('article.track[data-track="right-dey"] [data-play]').click();
  await page.waitForFunction(()=>{
    const a=document.querySelector('#djAudio'),q=window.__firstTap;
    return !a.paused&&!a.muted&&a.currentTime>.25&&a.volume>0&&q.outputs.some(o=>{
      const f=new Float32Array(o.analyser.fftSize);o.analyser.getFloatTimeDomainData(f);
      return o.context.state==='running'&&o.node.gain.value>.05&&Math.sqrt(f.reduce((s,x)=>s+x*x,0)/f.length)>.01;
    });
  },null,{timeout:10000});
  const probe=await page.evaluate(()=>({calls:window.__firstTap.calls,sources:window.__firstTap.sources,resumes:window.__firstTap.resumes,active:document.querySelector('#nowTitle').textContent}));
  assert.equal(probe.calls.length,1,'one native play call on the first selection');
  assert(probe.calls[0].activation&&!probe.calls[0].muted,'native play begins in the trusted user event without mute');
  assert.equal(probe.active,'Right Dey');assert(probe.sources.every(s=>s.state==='running'),'no media element routed into suspended context');
  await page.locator('#toggle').click();
},{width:390,height:844});

// When WebAudio cannot start, keep the native player audible instead of routing to a dead graph.
await scenario('amari-mobile-first-tap-native-fallback',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    class ContextUnavailable{
      state='suspended';
      resume(){return Promise.reject(new DOMException('WebAudio denied by fixture','NotAllowedError'))}
      createMediaElementSource(){window.__deadRoute=true;throw new Error('must never capture native audio')}
    }
    window.AudioContext=ContextUnavailable;window.webkitAudioContext=ContextUnavailable;
    const play=HTMLMediaElement.prototype.play;window.__nativePlayCount=0;
    HTMLMediaElement.prototype.play=function(...args){if(this.dataset.audioDeck)window.__nativePlayCount++;return play.apply(this,args)};
  });
  await page.route('**/*',route=>{const u=route.request().url();if(!u.startsWith(BASE))return route.abort('blockedbyclient');if(/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u))return route.fulfill({status:200,contentType:'audio/wav',body:wavBuffer(20)});return route.continue()});
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>!!document.querySelector('#signature .bsp-canvas'),null,{timeout:6000});
  await page.locator('article.track[data-track="right-dey"] [data-play]').click();
  await page.waitForFunction(()=>{const a=document.querySelector('#djAudio');return !a.paused&&!a.muted&&a.currentTime>.25&&a.volume>0},null,{timeout:10000});
  assert.equal(await page.evaluate(()=>window.__nativePlayCount),1);assert.equal(await page.evaluate(()=>!!window.__deadRoute),false,'denied context did not capture native media');
  await page.locator('#toggle').click();
},{width:390,height:844});



// Country-first edition shares the same actual transport but never includes the Soca collection.
await scenario('amari-u-s-country-dj-pack',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/amari-inniss/us-dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#signature .bsp-canvas')&&document.querySelector('#nowTitle').textContent==="Trouble Don\'t Start Till Nine",null,{timeout:8000});
  assert.equal(await page.locator('#soca').count(),0);
  assert.equal(await page.locator('#country article.track').first().getAttribute('data-track'),'trouble-dont-start-till-nine');
  assert.equal(await page.locator('#country .ribbon .cover-tile').nth(1).getAttribute('data-play'),'fair-warning');
  assert((await page.locator('#djAudio').getAttribute('src')).includes('trouble-dont-start-till-nine-full.mp3'));
  assert.equal(await page.locator('#country article.track').count(),8);
  assert.equal(await page.locator('#urban article.track').count(),8);
  assert.equal(await page.locator('#reggae article.track').count(),5);
  assert.equal(await page.locator('#nye article.track').count(),2);
  assert.equal(await page.locator('article.track .apple-music').count(),20);
  assert.equal(await page.locator('#country article.track .isrc').filter({hasText:'320 kbps MP3 · Steelpan quartet'}).count(),8);
  assert.equal(await page.locator('#country article.track .steelpan-score').count(),8,'every country track has a score link');
  assert.equal(await page.locator('[data-deck-title="B"]').innerText(),'Fair Warning');
  assert(await page.locator('audio[data-audio-deck]').evaluateAll(a=>a.every(x=>x.paused)),'no autoplay in U.S. pack');
  assert.equal(await page.locator('#nowApple').getAttribute('href'),'https://music.apple.com/us/album/trouble-dont-start-till-nine/6850962243?i=6850962244');
  assert.equal(await page.locator('meta[property="og:image:width"]').getAttribute('content'),'1200');
  assert((await page.locator('meta[property="og:image"]').getAttribute('content')).includes('/us-dj-pack-2027/share-us-radio-country.jpg'));
  await page.locator('.browse-link').click();
  await page.locator('#coverToggle').click();
  assert.equal(await page.locator('#coverViewerTitle').innerText(),"Trouble Don\'t Start Till Nine");
  await page.locator('#coverViewerImage').click();
  await page.waitForFunction(()=>!document.querySelector('#coverViewer').open);
  assert.equal(await page.locator('#trackSearch,#clearSearch,#exportPlaylist,#exportCsv,.dj-library-tools').count(),0,'US pack also removes the search section');
  assert.equal(await page.locator('.artist-proof,.momentum,.reach-proof,.achievement-grid,[data-kbd-milestone],[data-dizy-dash]').count(),0,'U.S. pack also removes artist momentum');
  assert.equal(await page.locator('#radio-listening [data-kbd-counter]').count(),0,'no separate platform counter block');
 
 
 
 
 
 
 
 
 
 
 
 
 
  assert.equal(await page.locator('#radio-listening a[href="https://www.thunderstrikerecords.com/radio"]').count(),1);
  assert.equal(await page.locator('#radio-listening a[href="https://www.kbd-radio.com/listen-live"]').count(),1);
  assert.equal(await page.locator('#radio-listening a[href="https://www.kbd-radio.com/u/amariinniss2027?tab=music"]').count(),1);
  assert(!(await page.locator('#radio-listening').innerText()).includes('KBD website activity'),'radio links and achievements have no redundant platform disclaimer');
  assert.equal(await page.locator('article.track:visible').count(),23);
  await page.locator('.genre-nav a[href="#country"]').click();
  await page.waitForFunction(()=>{const dock=document.querySelector('#compactPlayer'),p=dock.getBoundingClientRect(),c=document.querySelector('#country').getBoundingClientRect();return !dock.hidden&&Math.abs(p.top)<3&&c.top>=p.bottom-2&&c.top<p.bottom+55},null,{timeout:5000});
  await page.screenshot({path:'test-artifacts/amari-us-country-dock.png'});
  assert.equal(await page.locator('#fete-radar').count(),0,'U.S. pack does not show Caribbean fete listings');
  assert.equal(await page.locator('#concert-radar .radar-event').count(),47);
  for(const title of ['Tanika Charles — Burning Hearts Soul Club','Winter Fest feat. Rich Amiri','Julian Marley & The Uprising','Terrace Martin','Bob Marley Birthday Tribute','FLO — Therapy At The Club Tour']) assert.equal(await page.locator('#concert-radar .radar-event h3').filter({hasText:title}).count(),1,'verified concert '+title+' exists once');
  assert.equal(await page.locator('#concert-radar a[href="us-canada-concert-radar-2027.ics"][download]').count(),1);
  await page.locator('.genre-nav a[href="#concert-radar"]').click();
  await page.locator('#concert-radar [data-region-filter="reggae"]').click();
  assert(await page.locator('#concert-radar .radar-event:visible').evaluateAll(el=>el.every(e=>e.dataset.genres.split(' ').includes('reggae'))),'reggae filter excludes other genres');
  const ics=await (await page.request.get(BASE+'/amari-inniss/us-dj-pack-2027/us-canada-concert-radar-2027.ics')).text();
  assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,47);
  for(const uid of ['na-concert-radar-2027-terrace-martin','na-concert-radar-2027-bob-marley-tribute','na-concert-radar-2027-flo-therapy']) assert.equal(ics.split('UID:'+uid+'@ftnplatform.org').length,2,'verified calendar UID '+uid+' occurs once');
  assert(!ics.includes('South Oman'),'U.S. calendar excludes Trinidad events');
  await page.locator('#concert-radar [data-region-filter="all"]').click();
  await page.locator('#concert-radar [data-market-filter="ca"]').click();
  assert.equal(await page.locator('#concert-radar .radar-event[data-market="ca"]').count(),20);
  assert(await page.locator('#concert-radar .radar-event:visible').evaluateAll(el=>el.length>0&&el.every(e=>e.dataset.market==='ca')),'Canada filter excludes U.S. concerts');
  await page.screenshot({path:'test-artifacts/amari-us-canada-concert-radar.png'});
},{width:390,height:844});

// Both pack editions use the founder-approved Flow opening; edition titles and content stay distinct.
await scenario('amari-country-doorway',async page=>{
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/amari-inniss/us-dj-pack-2027/',{waitUntil:'domcontentloaded'});
  const gate=page.locator('.amari-first-look[data-theme="country"]');await gate.waitFor();
  assert(await gate.locator('img').evaluate(p=>p.src.includes('amari-flow-wink-poster-v2.webp')));
  assert.match(await gate.locator('.amari-first-look__title').innerText(),/U.S. & Canada Radio & DJ Pack/);
  await page.screenshot({path:'test-artifacts/amari-country-doorway-390.png'});
  await gate.waitFor({state:'detached',timeout:6000});
  assert.equal(await page.locator('#nowTitle').innerText(),"Trouble Don't Start Till Nine");
},{width:390,height:844});

// The Amari doorway preserves the actual destinations, user navigation and audio-player semantics.
await scenario('amari-world-entry-and-exit-links', async page=>{
  const context=page.context();let portalSeen=false;
  await context.route('**/amari-inniss/doorway/',route=>{portalSeen=true;return route.continue()});
  // The external platform is a deterministic HTML fixture, not a real stream.
  await context.route('https://open.spotify.com/**',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Spotify fixture</title><main>External endpoint fixture</main>'}));
  await page.route('**/*',route=>{
    const u=route.request().url();
    if(!u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u))return route.abort('blockedbyclient');
    return route.continue();
  });
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  const controls=page.locator('.amari-first-look');
  await controls.waitFor({timeout:5250});
  await controls.waitFor({state:'detached',timeout:6000});
  await page.locator('.genre-nav a[href="#nye"]').click();
  assert.equal(new URL(page.url()).hash,'#nye','same-page anchor never starts exit');
  assert.equal(await page.locator('.amari-first-look').count(),0);
  await page.locator('.top a[href="/amari-inniss/"]').click();
  await page.waitForURL(BASE+'/amari-inniss/',{timeout:5000});
  await page.waitForLoadState('domcontentloaded');
  assert.equal(await page.locator('.amari-club-exit,.amari-first-look').count(),0,'internal navigation is native, without an exit film or a second doorway');
  // Opening a store link retains the original artist page and original target.
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/#nye',{waitUntil:'domcontentloaded'});
  const intended=await page.locator('#nowSpotify').getAttribute('href');
  const pop=page.waitForEvent('popup',{timeout:5000});
  await page.locator('#nowSpotify').click();
  const popup=await pop;
  await popup.waitForURL(intended,{timeout:8000});
  assert.equal(portalSeen,false,'new-tab departure uses native navigation with no exit portal');
  assert.equal(await popup.evaluate(()=>window.opener===null),true,'external destination cannot control source tab');
  assert(new URL(page.url()).pathname.endsWith('/dj-pack-2027/'),'source player stays open');
  await popup.close();
  // Country edition does not invoke a departure portal, even with full motion available.
  portalSeen=false;
  await page.goto(BASE+'/amari-inniss/us-dj-pack-2027/#country',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#nowSpotify');
  const usLink=await page.locator('#nowSpotify').getAttribute('href');
  const usPopPromise=page.waitForEvent('popup',{timeout:5000});
  await page.locator('#nowSpotify').click();
  const usPopup=await usPopPromise;await usPopup.waitForURL(usLink,{timeout:4000});
  assert.equal(portalSeen,false,'US outbound link uses native navigation with no departure portal');
  assert.equal(await page.locator('.amari-club-exit,.amari-first-look').count(),0);
  await usPopup.close();
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/#nye',{waitUntil:'domcontentloaded'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.top a[href="/amari-inniss/"]').click();
  await page.waitForURL(BASE+'/amari-inniss/',{timeout:5000});
  assert.equal(await page.locator('.amari-first-look').count(),0,'reduced motion preserves direct navigation');
},{width:390,height:844});

// Keyboard skip links must interrupt a decorative arrival and focus actual content, including a remembered Japanese locale.
await scenario('amari-keyboard-skip-content', async page=>{
  await page.route('**/*', route=>{const u=route.request().url();if(!u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u))return route.abort('blockedbyclient');return route.continue()});
  for(const path of ['/amari-inniss/about/','/amari-inniss/ja/music/one-for-the-road/','/amari-inniss/worlds/new-year/']){
    await page.goto(BASE+path,{waitUntil:'domcontentloaded'});
    await page.locator('#main').waitFor({state:'attached',timeout:5000});
    const skip=page.locator('a.skip[href="#main"]').first();await skip.focus();await page.keyboard.press('Enter');
    await page.locator('#main').waitFor({state:'attached',timeout:5000});
    assert(new URL(page.url()).hash==='#main'||await page.evaluate(()=>document.activeElement?.id==='main'),'native keyboard skip reaches real content');
    await page.waitForSelector('.amari-first-look',{state:'detached',timeout:6000});
  }
  await page.evaluate(()=>localStorage.setItem('amariLang','ja'));
  await page.goto(BASE+'/amari-inniss/about/',{waitUntil:'domcontentloaded'});
  await page.waitForURL(BASE+'/amari-inniss/ja/about/',{timeout:5000});
  await page.locator('#main').waitFor({state:'attached',timeout:5000});
  await page.locator('a.skip[href="#main"]').first().focus();await page.keyboard.press('Enter');
  await page.locator('#main').waitFor({state:'attached',timeout:5000});
  assert(new URL(page.url()).hash==='#main'||await page.evaluate(()=>document.activeElement?.id==='main'),'remembered locale preserves skip navigation');
},{width:390,height:844});

await scenario('home-desktop', async page=>{await open(page,'/');assert.equal(await page.locator('.site-header--dark').count(),1,'homepage header must use the approved black surface');assert.equal(await page.locator('.ecosystem-hero__actions .btn').count(),2,'homepage hero must have exactly two actions');assert.equal(await page.locator('.ecosystem-hero h1').innerText(),'THE CARIBBEAN\nECOSYSTEM.');assert.match(await page.locator('.ecosystem-hero__copy>p').innerText(),/^One connected home for the region’s public life, information, culture and opportunity\.$/);assert.equal(await page.locator('[data-ecosystem-reveal]').isHidden(),true,'ecosystem directory must start collapsed');await page.locator('[data-ecosystem-toggle]').click();await page.waitForSelector('[data-ecosystem-reveal]:not([hidden])');assert.equal(await page.locator('[data-ecosystem-toggle]').getAttribute('aria-expanded'),'true');assert.equal(await page.locator('.ftn-directory-group').count(),6,'registry ecosystem group count changed');assert.equal(await page.locator('.ecosystem-product-link').count(),14,'FTN Consolidation (2026-09-18): count dropped from 24 to 14 because 11 products (Scenario Workspace, Parliament, TV, Display, Learn, Riddim, FTN Fire, Kaiso, FTN DAW, FTN EPK, Top Picks) now carry absorbedInto and correctly stop appearing as standalone ecosystem cards -- see GOVERNANCE/FTN_Consolidation_2026-09-18.md');assert.equal(await page.locator('.ecosystem-product-link[href="/account/"]').count(),0,'FTN Account became a first-class public product card');assert.equal(await page.locator('.ftn-account-utility a[href="/account/"]').count(),1,'FTN Account shared utility is missing');assert.equal(await page.locator('.ecosystem-product-link[href="/love/"],.ecosystem-product-link[href="/health/"],.ecosystem-product-link[href="/mission-control/"]').count(),0,'private or vaulted work leaked into the public reveal');// FTN ibis deliberately appears in both the 'information-intelligence' and 'music-creation'
// ecosystem groups (js/product-registry-data.js ECOSYSTEM_GROUPS) -- the second placement
// represents the Caribbean music/audio engines absorbed from Riddim/Fire/DAW/EPK, not a
// duplicate-registration bug.
assert(await page.locator('.ecosystem-product-link[href="/ibis-ai/"]').count()===2);assert(await page.locator('.ecosystem-product-link[href="/govern/"]').count()===1);const text=await page.locator('body').innerText();assert.doesNotMatch(text,/See what is happening now|Strengthen your community|Partner with FTN/);assert(await page.getByRole('link',{name:'FTN Invest-in',exact:true}).count()>0,'FTN Invest-in header path missing');});
await scenario('home-release-assets-versioned', async page=>{await open(page,'/');assert.match(await page.locator('link[href*="ecosystem-homepage-refinement.css"]').getAttribute('href'),/\?v=20260823\.1$/,'homepage refinement CSS is not cache-versioned');assert.match(await page.locator('script[src*="ecosystem-homepage.js"]').getAttribute('src'),/\?v=20260819\.1$/,'homepage interaction is not cache-versioned');assert.match(await page.locator('script[src*="product-registry-data.js"]').getAttribute('src'),/\?v=20260822\.1$/,'homepage registry is not cache-versioned');});
await scenario('home-mobile', async page=>{await open(page,'/');assert.equal(await page.locator('.ecosystem-hero__actions .btn').count(),2);await page.locator('[data-ecosystem-toggle]').press('Enter');await page.waitForSelector('[data-ecosystem-reveal]:not([hidden])');assert.equal(await page.locator('[data-ecosystem-toggle]').getAttribute('aria-expanded'),'true');assert.equal(await page.locator('.ecosystem-product-link').count(),14,'FTN Consolidation (2026-09-18): see home-desktop scenario comment');},{width:390,height:844});

await scenario('header-nav-usable-at-squeeze-width', async page=>{
  // Founder walkthrough defect #16 (original finding): the header was reduced from 11 items to 5
  // because the previous progressive-reveal breakpoints shrank nav text to an unreadable 11px once
  // enough items were showing. Phase 3 nav consolidation (2026-08-24) restored the founder-approved
  // 11-item PRIMARY_NAV (js/nav.js, generated from data/nav-config.mjs) -- this regression-guards
  // that the *original* fix (a real, readable minimum text size) held, without re-litigating the
  // item count the founder has since explicitly approved.
  await open(page,'/');
  // 11 PRIMARY_NAV items (js/nav.js) plus the single "FTN Ecosystem" mega-menu trigger = 12.
  assert.equal(await page.locator('.site-nav__item').count(),12,'header nav item count changed from the founder-approved 11 primary items + Ecosystem trigger');
  const homeNavFontPx=await page.locator('.site-nav__trigger').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  assert(homeNavFontPx>=13,`homepage header nav text is ${homeNavFontPx}px, below a usable minimum at this width -- css/components/ecosystem-homepage-refinement.css .site-header--dark .site-nav__trigger--link had its own separate, unguarded 11px override`);
  // Sign In is deliberately hidden on the homepage itself (.ecosystem-home [data-sign-in-entry])
  // -- check nav text and control height on a second, non-homepage page where it actually renders.
  await open(page,'/clock/');
  const navFontPx=await page.locator('.site-nav__trigger').first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
  assert(navFontPx>=13,`header nav text is ${navFontPx}px, below a usable minimum at this width`);
  const btnHeight=await page.locator('.site-header__actions .btn').first().evaluate(el=>el.getBoundingClientRect().height);
  assert(btnHeight>=28,`header Sign In control is ${btnHeight}px tall, below a usable minimum`);
  // Restoring 11 items reintroduced real horizontal overflow at this width -- caught during this
  // same pass via direct geometry inspection (a naive flex-shrink distribution let .site-nav__list
  // swallow the whole header row, squeezing .site-header__actions to a literal 0x0 box and hiding
  // Sign In entirely). Regression-guard that fix: the actions cluster must keep real, positive
  // size and must never visually overlap the primary nav's own box.
  const actionsBox=await page.locator('.site-header__actions').boundingBox();
  assert(actionsBox && actionsBox.width>0 && actionsBox.height>0,'header actions (search/sign-in/menu) collapsed to zero size -- primary nav is swallowing the row again');
  const navBox=await page.locator('.site-nav').boundingBox();
  assert(navBox.x+navBox.width<=actionsBox.x+0.5,'primary nav visually overlaps the header actions cluster');
  // The overflow itself must degrade to a horizontal scroll on the primary list, not a silently
  // dropped item -- every configured primary link must still exist in the DOM even if not all are
  // in view without scrolling.
  assert.equal(await page.locator('.site-nav__list a').count(),11,'all 11 primary nav links must remain in the DOM (reachable by scroll/keyboard), not dropped to fit');
}, {width:1300,height:900});

await scenario('ibis-visual-and-handoff', async page=>{
  await open(page,'/ibis-ai/?prompt=create%20a%20visual%20for%20a%20Caribbean%20film');
  await page.waitForSelector('#ibis-goal',{timeout:10000});
  assert.match(await page.locator('#ibis-goal').inputValue(),/Caribbean film/i);
  const visual=page.locator('[data-mode="visual"]'); assert(await visual.count()===1,'CREATE VISUAL mode missing');
  await visual.click();
  assert.equal(await visual.getAttribute('aria-pressed'),'true');
  await page.locator('#ibis-form').evaluate(f=>f.requestSubmit());
  await page.waitForSelector('.ibis-visual-result img',{timeout:20000});
  assert((await page.locator('.ibis-visual-result img').getAttribute('src')).startsWith('data:image/png'));
  assert(await page.locator('.ibis-visual-result a[download]').count()===1,'ibis visual download missing');
});

await scenario('scenario-workspace-calculation', async page=>{
  await open(page,'/scenario-workspace/#correlation-engine');
  await page.waitForSelector('.mc-live-engine',{timeout:10000});
  const before=await page.locator('#mc-corr-result').innerText();
  const opts=await page.locator('#mc-corr-b option').count(); assert(opts>2,'not enough correlation variables');
  await page.locator('#mc-corr-b').selectOption({index:2});
  await page.waitForTimeout(150);
  const after=await page.locator('#mc-corr-result').innerText();
  assert.notEqual(after,before,'correlation output did not change');
  assert(await page.locator('#mc-change-list .mc-live-pair').count()>0,'change explorer empty');
});

await scenario('ftn-live-satellite', async page=>{
  await open(page,'/observatory/');
  await page.waitForSelector('.ftn-sat',{timeout:10000});
  await page.waitForFunction(()=>{const img=document.querySelector('#ftn-sat-image img');const err=document.querySelector('.ftn-sat__error');return (img&&img.complete&&img.naturalWidth>0)||!!err;},{timeout:35000});
  const image=page.locator('#ftn-sat-image img');
  const fallback=page.locator('.ftn-sat__error');
  if(await image.count()) {
    assert(await image.evaluate(i=>i.naturalWidth)>0,'NOAA satellite image element did not decode');
  } else {
    assert(await fallback.count()===1,'FTN Live produced neither image nor fallback state');
    assert.match(await fallback.innerText(),/Satellite source temporarily unavailable/i,'fallback does not explain upstream state');
    const source=page.locator('#ftn-sat-source');
    assert(await source.count()===1,'official NOAA fallback link missing');
    assert.match(await source.getAttribute('href'),/star\.nesdis\.noaa\.gov/i,'fallback does not preserve official NOAA source');
  }
  await page.waitForSelector('.obs-radar',{timeout:10000});
});

await scenario('events-workflow', async page=>{
  await open(page,'/events/');
  const cal=await page.request.get(BASE+'/amari-inniss/dj-pack-2027/fete-radar-2027.ics');
  assert(cal.ok(),'shared event calendar must be reachable');
  const raw=await cal.text(), todayParts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Port_of_Spain',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
  const today=['year','month','day'].map(k=>todayParts.find(p=>p.type===k).value).join('');
  const calendarEvents=raw.split('BEGIN:VEVENT').slice(1).filter(entry=>{const end=entry.match(/DTEND;VALUE=DATE:(\d{8})/);const timed=entry.match(/DTEND:(\d{8}T\d{6}Z)/);return end?end[1]>today:!!timed&&Date.parse(timed[1].replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'))>Date.now()});
  await page.waitForFunction(()=>{const list=document.querySelector('#events-public-list');return list&&!list.textContent.includes('Loading the shared event calendar')},null,{timeout:10000});
  assert.equal(await page.locator('.events-public-card').count(),calendarEvents.length,'shared source-listed upcoming event records missing');
  assert.equal(await page.locator('.events-public-card').filter({hasText:'Trinbago Knight Riders'}).count(),0,'expired 2026 CPL listing reappeared');
  if(today<='20270203'){
    const south=page.locator('.events-public-card').filter({hasText:'South Oman Must Look Good'});
    assert.equal(await south.count(),1,'South Oman must be listed once');
    assert((await south.locator('.events-public-lineup').innerText()).includes('Yung Bredda'),'shared calendar renders promoter-announced artists');
    assert((await page.locator('.events-public-card').filter({hasText:'CIAO:'}).locator('.events-public-lineup').innerText()).includes('Selecta Tifa'),'verified ticket-source DJs rendered');
    assert.match(await south.innerText(),/3 Feb 2027.*9:00 PM AST.*4:00 AM AST/i,'organizer-confirmed overnight hours missing');
    assert(raw.includes('DTSTART:20270204T010000Z')&&raw.includes('DTEND:20270204T080000Z'),'South Oman ICS timed AST-converted UTC range');
    assert.match(await south.innerText(),/Creative Arts Centre.*San Fernando/i,'correct event venue missing');
    assert.match(await south.locator('a').first().getAttribute('href'),/frontlineticketing\.com\/index\.php\/event\/SOUTHOMAN\/tickets/i);
    await south.locator('[data-event-save]').click();
    assert.equal(await south.locator('[data-event-save]').innerText(),'Saved','event saving still works');
    await south.locator('[data-event-save]').click();
    assert.equal(await south.locator('[data-event-save]').innerText(),'Save','event unsaving still works');
  }
  assert.equal(await page.locator('#events-submit-form').count(),1,'event moderation form preserved');
  assert(await page.evaluate(()=>document.querySelector('.workspace__content').lastElementChild.id==='events-public-discovery'),'public calendar follows all planning tools');
  assert.equal(await page.locator('#events-submit-form [data-turnstile-mount]').count(),0,'closed moderation form must not load external verification until opened');
  assert(await page.locator('#events-submit-form button[type=submit]').isDisabled(),'secure submission disabled until verification');
  await page.fill('#events-prompt','I need a 700 person outdoor soca concert in San Fernando with a TT$250,000 working budget and security, sound and lights.');
  await page.click('#events-interpret');
  assert.equal(await page.locator('#events-form input[name="guestCount"]').inputValue(),'700','event brief did not interpret attendance');
  await page.fill('#events-form input[name="name"]','FTN Test Concert');
  await page.fill('#events-form input[name="city"]','San Fernando');
  await page.locator('#events-form').evaluate(f=>f.requestSubmit());
  await page.waitForSelector('#events-output .workspace-output',{timeout:8000});
  assert.match(await page.locator('#events-output').innerText(),/FTN Test Concert/i);
  assert((await page.locator('#events-rfq-text').inputValue()).length>200,'RFQ not generated');
  assert.match(await page.locator('#events-maps').getAttribute('href'),/google\.com\/maps/);
});


// The DJ-facing view uses the real FTN generator but gets planning onto the first screen.
for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
  await scenario('amari-dj-event-planner-'+viewport.width,async page=>{
    await page.goto(BASE+'/amari-inniss/dj-pack-2027/planner/',{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#events-form',{timeout:10000});
    await page.waitForSelector('.events-public-card',{timeout:10000});
    const initial=await page.evaluate(()=>({title:document.querySelector('.workspace__title').textContent,first:document.querySelector('.workspace__content').firstElementChild.id,last:document.querySelector('.workspace__content').lastElementChild.id,fieldTop:document.querySelector('#event-field-name').getBoundingClientRect().top,fieldBottom:document.querySelector('#event-field-name').getBoundingClientRect().bottom,width:document.documentElement.scrollWidth,screenWidth:innerWidth,screenHeight:innerHeight,back:document.querySelector('.workspace__back').getAttribute('href')}));
    assert.equal(initial.title,'Plan your event');
    assert.equal(initial.first,'event-facts');assert.equal(initial.last,'events-public-discovery');
    assert(initial.fieldTop>=0&&initial.fieldBottom<initial.screenHeight*.8&&initial.width<=initial.screenWidth+1,'planner starts with visible editable fields: '+JSON.stringify(initial));
    assert.equal(initial.back,'/amari-inniss/dj-pack-2027/');
    assert.equal(await page.locator('#events-public-discovery h2').innerText(),'Fete Radar 2027');
    assert.equal(await page.locator('#events-public-discovery a[download="fete-radar-2027.ics"]').count(),1);
    const raw=await (await page.request.get(BASE+'/amari-inniss/dj-pack-2027/fete-radar-2027.ics')).text();
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Port_of_Spain',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts();const today=['year','month','day'].map(k=>parts.find(p=>p.type===k).value).join('');
    const count=raw.split('BEGIN:VEVENT').slice(1).filter(e=>{const m=e.match(/DTEND;VALUE=DATE:(\d{8})/);const timed=e.match(/DTEND:(\d{8}T\d{6}Z)/);return m?m[1]>today:!!timed&&Date.parse(timed[1].replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'))>Date.now()}).length;
    assert.equal(await page.locator('.events-public-card').count(),count);
    await page.screenshot({path:'test-artifacts/amari-dj-planner-'+viewport.width+'.png'});
    await page.locator('#event-field-name').fill('DJ Pack Test Fete');
    await page.locator('#event-field-type').selectOption('Carnival / Fete');
    await page.locator('#event-field-guestCount').fill('500');
    await page.locator('#event-field-city').fill('San Fernando');
    await page.locator('#event-field-venueType').selectOption('Outdoor');
    await page.locator('#event-field-budgetTier').selectOption('Standard');
    await page.locator('#events-form button[type="submit"]').click();
    await page.waitForSelector('#events-output .workspace-output',{timeout:8000});
    assert.match(await page.locator('#events-output').innerText(),/DJ Pack Test Fete/i);
    assert((await page.locator('#events-rfq-text').inputValue()).length>200);
    assert(await page.locator('#events-submit-form button[type=submit]').isDisabled());
    await page.locator('#events-public-discovery').scrollIntoViewIfNeeded();
    await page.screenshot({path:'test-artifacts/amari-dj-calendar-'+viewport.width+'.png'});
  },viewport);
}

await scenario('opportunities-live', async page=>{
  await open(page,'/opportunities/');
  await page.waitForFunction(()=>document.querySelectorAll('.opp-live-card').length>0 || /unavailable/i.test(document.querySelector('#opp-results')?.innerText||''),{timeout:45000});
  const cards=await page.locator('.opp-live-card').count();assert(cards>0,'no source-backed opportunities loaded');
  await page.locator('.opp-live-card [data-save]').first().click();
  await page.waitForSelector('.opp-saved',{timeout:4000});
  assert(await page.locator('.opp-live-card a[href^="http"]').count()>0);
});

await scenario('opportunities-card-title-visible', async page=>{
  // Founder visual redteam: .opp-live-card h3 had no explicit color, so it inherited white from
  // the page's ambient dark theme while sitting on the card's own white background -- the single
  // most important field (the opportunity's title) rendered completely invisible, white-on-white.
  await open(page,'/opportunities/');
  await page.waitForFunction(()=>document.querySelectorAll('.opp-live-card').length>0,{timeout:45000});
  const style=await page.evaluate(()=>{
    const h3=document.querySelector('.opp-live-card h3');
    const card=document.querySelector('.opp-live-card');
    return {textColor:getComputedStyle(h3).color, cardBg:getComputedStyle(card).backgroundColor};
  });
  assert.notEqual(style.textColor,'rgb(255, 255, 255)','opportunity card title is white text -- invisible against the card\'s white background');
});

await scenario('invest-hero-has-image-and-fits-first-screen', async page=>{
  await open(page,'/invest/');
  await page.waitForSelector('.investin-hero__media img',{state:'visible',timeout:10000});
  const hero=await page.evaluate(()=>{
    const section=document.querySelector('.investin-hero');
    const image=section.querySelector('.investin-hero__media img');
    return {
      height:section.getBoundingClientRect().height,
      viewportHeight:innerHeight,
      imageWidth:image.naturalWidth,
      copyAnimation:getComputedStyle(section.querySelector('.investin-hero__copy')).animationName
    };
  });
  assert(hero.imageWidth>0,'Invest-in hero image did not load');
  assert(hero.height<=hero.viewportHeight*1.08,`Invest-in hero (${hero.height}px) overwhelms the first screen (${hero.viewportHeight}px)`);
  assert.notEqual(hero.copyAnimation,'none','Invest-in hero has no perceptible page-specific entrance motion');
});

await scenario('radio-catalog', async page=>{
  await open(page,'/radio/');
  await page.waitForFunction(()=>document.querySelectorAll('.ftn-radio-live__track').length>10 || /failed|unavailable|error/i.test(document.querySelector('#ftn-radio-status')?.innerText||''),{timeout:45000});
  const n=await page.locator('.ftn-radio-live__track').count();assert(n>10,`radio only loaded ${n} tracks`);
  const titles=(await page.locator('.ftn-radio-live__track').allInnerTexts()).slice(0,30).join(' ');assert(!/mega mix|full mix|continuous mix|hour mix|roadmix/i.test(titles),'radio mix exclusion failed');
  assert.match(await page.locator('.ftn-radio-live').innerText(),/Programme owner: FTN.*Last verified: 2026-08-11/is);
  await page.locator('.ftn-radio-live__track').first().click();await page.click('#ftn-radio-favourite');assert.equal(await page.locator('#ftn-radio-favourite').innerText(),'SAVED');assert(await page.locator('#ftn-radio-share').count()===1,'Radio share control missing');
  // Founder walkthrough defect #1: the PLAY/PAUSE button used to flip optimistically on click,
  // with no confirmation the embed actually started -- js/radio-player.js now waits for the
  // player's own real onStateChange (PLAYING/PAUSED) before updating this text.
  await page.click('#ftn-radio-play');
  await page.waitForFunction(()=>document.querySelector('#ftn-radio-play')?.textContent==='PAUSE',{timeout:10000});
  assert.match(await page.locator('#ftn-radio-status').innerText(),/Playing now/i,'radio status did not confirm real playback');
  await page.click('#ftn-radio-play');
  await page.waitForFunction(()=>document.querySelector('#ftn-radio-play')?.textContent==='PLAY',{timeout:10000});
});

await scenario('radio-empty-source-state', async page=>{
  await page.route('**/functions/v1/dj-tube-discovery',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({results:[],providers:{},fetchedAt:'2026-08-12T12:00:00Z'})}));
  await open(page,'/radio/');
  await page.waitForSelector('#ftn-radio-status',{timeout:10000});
  await page.waitForTimeout(250);
  assert.doesNotMatch(await page.locator('#ftn-radio-title').innerText(),/loading/i);
  assert.match(await page.locator('#ftn-radio-status').innerText(),/no attributed tracks are available/i);
  for(const id of ['#ftn-radio-play','#ftn-radio-next','#ftn-radio-favourite','#ftn-radio-share']) assert.equal(await page.locator(id).isDisabled(),true,`${id} must be disabled without a track`);
});

await scenario('radio-creator-delivery',async page=>{await open(page,'/radio/');await page.waitForSelector('#radio-submit-form');assert.equal(await page.locator('text=Programming Desk').count(),0);assert.equal(await page.locator('#radio-submit-form [name="delivery"]').count(),1);assert.equal(await page.locator('#radio-submit-form [name="origin"]').count(),1);assert.equal(await page.locator('.radio-submit-dock').count(),0,'giant fixed radio submit button returned');assert.equal(await page.locator('.radio-knob').count(),0,'phone-hostile radio knob returned');assert.equal(await page.locator('input[type="range"]').count()>0,true,'radio slide dial missing');});

await scenario('radio-workspace-media-guards', async page=>{
  // Founder walkthrough defects #13/#14/#15: EPK photos and local audio previously shared a MIME-
  // routing bug (an audio file misclassified into the photo pipeline and vice versa) with no way
  // to remove either. Each guard checks file.type, not the accept attribute or extension, so
  // setInputFiles here deliberately sets a real (mismatched) MIME type per file.
  await open(page,'/radio/');
  await page.waitForSelector('#epk-photo-files');
  await page.waitForSelector('#radio-audio-files');
  await page.setInputFiles('#epk-photo-files', { name: 'track.jpg', mimeType: 'audio/mpeg', buffer: Buffer.from([0,0,0,0]) });
  await page.waitForSelector('#workspace-notification:not([hidden])');
  assert.match(await page.locator('#workspace-notification').innerText(), /not an image/i, 'EPK photo intake accepted an audio-typed file');
  assert.equal(await page.locator('#epk-photo-preview img').count(), 0, 'audio-typed file rendered as an EPK photo preview');
  await page.setInputFiles('#radio-audio-files', { name: 'photo.mp3', mimeType: 'image/png', buffer: Buffer.from([0,0,0,0]) });
  await page.waitForSelector('#workspace-notification:not([hidden])');
  assert.match(await page.locator('#workspace-notification').innerText(), /not an audio file/i, 'local audio intake accepted an image-typed file');
  assert.equal(await page.locator('#radio-audio-library audio').count(), 0, 'image-typed file rendered as a local audio track');
  await page.setInputFiles('#epk-photo-files', { name: 'press.png', mimeType: 'image/png', buffer: Buffer.from([0,0,0,0]) });
  await page.waitForSelector('#epk-photo-preview img');
  assert.equal(await page.locator('#epk-photo-preview figure').count(), 1, 'valid EPK photo did not render');
  await page.setInputFiles('#radio-audio-files', { name: 'track.mp3', mimeType: 'audio/mpeg', buffer: Buffer.from([0,0,0,0]) });
  await page.waitForSelector('#radio-audio-library audio');
  assert.equal(await page.locator('#radio-audio-library .local-audio-item').count(), 1, 'valid local audio track did not render');
  assert.equal(await page.locator('#radio-audio-library img').count(), 0, 'local audio track rendered an <img> instead of an <audio> control');
  await page.click('#radio-audio-library [data-remove-track="0"]');
  await page.waitForFunction(()=>document.querySelectorAll('#radio-audio-library .local-audio-item').length===0);
  assert.equal(await page.locator('#radio-audio-clear').isHidden(), true, 'Clear all local tracks did not hide once the library was emptied by removal');
  // Regression guard for the [hidden]-vs-.btn{display:inline-flex} cascade bug (an author-origin
  // display: declaration beats the UA [hidden]{display:none} rule regardless of specificity) --
  // this exact bug hid Clock's face/personalize toggles and the sitewide ibis widget earlier in
  // this release; check the real computed style, not just the hidden attribute or a bounding box.
  assert.equal(await page.locator('#radio-audio-clear').evaluate(el=>getComputedStyle(el).display),'none','#radio-audio-clear[hidden] is not actually computed display:none');
  await page.click('#epk-photo-preview button');
  await page.waitForFunction(()=>document.querySelectorAll('#epk-photo-preview figure').length===0);
});

await scenario('dj-discovery-and-controls', async page=>{
  // Pass 16 DJ Tube consolidation: /dj-tube-prototype/?ftn=1 (the old standalone iframe target)
  // now redirects to the real, consolidated workstation at /riddim/dj/ -- no iframe boundary, no
  // [data-track] attribute (that was the deleted js/dj-tube-prototype.js's own convention). The
  // real discovery-result markup is `.item` per track, with `[data-load]` action buttons
  // (DECK A / DECK B) inside each -- see js/ftn-dj-workstation.js.
  await open(page,'/riddim/dj/');
  await page.waitForFunction(()=>document.querySelectorAll('.item').length>10 || /failed|unavailable|error/i.test(document.querySelector('#queueStatus')?.innerText||''),{timeout:45000});
  const n=await page.locator('.item').count();assert(n>10,`DJ only loaded ${n} tracks`);
  const texts=(await page.locator('.item').allInnerTexts()).slice(0,40).join(' ');assert(!/mega mix|full mix|continuous mix|hour mix|roadmix/i.test(texts),'DJ mix exclusion failed');
  await page.locator('[data-load]').first().click();await page.waitForTimeout(200);
  assert(await page.locator('#playA').count()===1 && await page.locator('#playB').count()===1,'DJ transport missing');
});

await scenario('daw-live-audio', async page=>{
  await open(page,'/riddim/daw/');
  await page.locator('#file').setInputFiles({name:'ftn-test.wav',mimeType:'audio/wav',buffer:wavBuffer(2)});
  await page.waitForFunction(()=>/ftn-test/i.test(document.querySelector('#trackName')?.textContent||''),{timeout:8000});
  await page.click('#play');await page.waitForTimeout(250);
  await page.locator('#gain').evaluate(el=>{el.value='6';el.dispatchEvent(new Event('input',{bubbles:true}));});
  // A fixed 150ms wait here was flaky under load (the live change status text is real and correct,
  // just not always painted within a hardcoded delay) -- poll for it instead, like the trackName
  // wait above.
  await page.waitForFunction(()=>/Live change applied: gain/i.test(document.querySelector('#status')?.textContent||''),{timeout:4000});
  assert.match(await page.locator('#gainVal').innerText(),/6/);
  assert.match(await page.locator('#status').innerText(),/Live change applied: gain/i,'DAW did not acknowledge the active processing change');
  assert(!/restart playback/i.test(await page.locator('#status').innerText()),'DAW still requires restart');
  const downloadEvent=page.waitForEvent('download');await page.click('#mp3');const download=await downloadEvent;
  assert.match(download.suggestedFilename(),/\.mp3$/i,'DAW did not produce an MP3 download');
  await page.waitForFunction(()=>/Processed MP3 downloaded/i.test(document.querySelector('#status')?.textContent||''),{timeout:12000});
});

await scenario('screen-view-and-festival', async page=>{
  await open(page,'/screen/');
  await page.waitForSelector('#screen-discovery',{timeout:10000});assert.equal(await page.locator('.screen-discovery__card').count(),3);assert.match(await page.locator('#screen-discovery').innerText(),/Pavilion\+.*checked 2026-08-12/is);assert(await page.locator('[data-screen-save]').count()===3,'Screen save actions missing');
  // Filmmaker tool catalogue and Festival & Distribution Desk render inside collapsed native
  // <details> (js/screen-progressive-disclosure.js) so discovery isn't buried under ~7000px of
  // creator tooling on first load -- open each one before asserting on its contents.
  await page.waitForSelector('#screen-tool-catalog',{state:'attached',timeout:10000});
  await page.locator('#screen-tool-catalog').locator('xpath=ancestor::details[1]/summary').click();
  await page.waitForSelector('#screen-tool-catalog',{timeout:10000});assert.equal(await page.locator('.screen-tools__grid article').count(),8,'verified filmmaker tool catalogue missing');
  await page.waitForFunction(()=>document.querySelectorAll('[data-screen-video]').length>5 || /failed|unavailable|error/i.test(document.querySelector('#screen-catalog-status')?.innerText||''),{timeout:45000});
  assert(await page.locator('[data-screen-video]').count()>5,'Screen catalog empty');
  await page.waitForSelector('#screen-fest-form',{state:'attached',timeout:10000});
  await page.locator('#screen-fest-form').locator('xpath=ancestor::details[1]/summary').click();
  await page.waitForSelector('#screen-fest-form',{timeout:10000});
  await page.fill('#screen-fest-form input[name="title"]','FTN Test Film');
  await page.fill('#screen-fest-form input[name="runtime"]','18 minutes');
  await page.fill('#screen-fest-form textarea[name="logline"]','A test Caribbean story.');
  await page.fill('#screen-fest-form textarea[name="synopsis"]','A longer synopsis for release testing.');
  await page.fill('#screen-fest-form input[name="director"]','FTN Test');
  await page.locator('#screen-fest-form').evaluate(f=>f.requestSubmit());
  assert.match(await page.locator('#screen-fest-package').innerText(),/FTN Test Film/);
  assert(await page.locator('.screen-festival-card').count()>=5,'festival matches missing');
});

await scenario('ftn-tv-on-air', async page=>{
  await open(page,'/tv/');
  await page.waitForFunction(()=>{const f=document.querySelector('.tv-player iframe');const s=document.querySelector('#tv-status')?.textContent||'';return (f&&f.src&&/youtube/.test(f.src))||/No embeddable|failed|unavailable|error/i.test(s);},{timeout:45000});
  const src=await page.locator('.tv-player iframe').getAttribute('src');assert(src&&/youtube/.test(src),'FTN TV did not tune a YouTube source');
  assert(await page.locator('.tv-guide__row button').count()>0,'TV tune buttons missing');assert.equal(await page.locator('.tv-parliament-source a[href*="ttparliament.org"]').count(),1,'official Parliament TV source missing');
  // Founder walkthrough defect #9: the player and the NOW panel disagreed on what was airing,
  // caused by an earlier, slower discovery response landing after a newer one and overwriting the
  // UI -- js/tv-guide.js now captures a per-tune token and drops any response that arrives after a
  // newer tune has already started. Real discovery results are non-deterministic (a live search),
  // so the race itself is forced deterministically: the first discover() call is made to resolve
  // AFTER the second one, with distinguishable fake titles, so a real race is guaranteed and the
  // outcome is checkable.
  await page.evaluate(()=>{
    var real=window.FTN.MediaDiscovery.discover, n=0;
    window.FTN.MediaDiscovery.discover=function(opts,ctrl){
      n++; var call=n;
      var fake={results:[{videoId:'racetest'+call,title:'Race Test Result '+call,channel:'FTN Test Fixture',thumbnail:''}]};
      return new Promise(function(resolve){ setTimeout(function(){ resolve(fake); }, call===1?600:50); });
    };
  });
  const rows=page.locator('.tv-guide__row');
  await rows.nth(0).locator('[data-tv-tune]').click();
  await rows.nth(1).locator('[data-tv-tune]').click();
  await page.waitForTimeout(900);
  assert.equal(await page.locator('#tv-title').innerText(),'Race Test Result 2','the slower, stale first discovery response overwrote the second (real) tune');
});

await scenario('face-the-nation-programme-hub', async page=>{
  await open(page,'/facethenation/');
  await page.waitForFunction(()=>document.querySelectorAll('.ftn-episode').length>0 || /does not currently have published episodes|unavailable|failed|error/i.test(document.querySelector('#ftn-watch-status')?.innerText||''),{timeout:45000});
  const count=await page.locator('.ftn-episode').count();
  if(!count) assert.match(await page.locator('#ftn-watch-status').innerText(),/does not currently have published episodes|failed to fetch|temporarily unavailable/i);
  assert(!/Invalid Date/i.test(await page.locator('#watch').innerText()),'Face The Nation rendered an invalid provider date');
  assert.equal(await page.locator('#watch').count(),1,'duplicate #watch section');
  assert.equal(await page.locator('.ftn-participation-form [data-turnstile-mount]').count(),3,'protected moderation gates missing');
  const moderationButton=page.locator('.ftn-participation-form button[type="submit"]').first();
  assert.match(((await moderationButton.innerText())+' '+((await moderationButton.getAttribute('data-ftn-original-label'))||'')),/Moderation|human verification/i);
});

await scenario('kaiso-newsroom', async page=>{
  await open(page,'/kaiso/');
  await page.waitForFunction(()=>document.querySelectorAll('.kaiso-story').length>0 || /unavailable|failed|error/i.test(document.querySelector('#kaiso-source-status')?.innerText||''),{timeout:45000});
  assert(await page.locator('.kaiso-story').count()>0,'Kaiso source radar empty');
  assert(!/Invalid Date/i.test(await page.locator('#kaiso-source-status').innerText()),'Kaiso rendered an invalid provider date');assert.match(await page.locator('#kaiso-local-feed').innerText(),/Guardian.*Attributed publisher headline/is);assert.equal(await page.locator('a[href*="trinidadexpress.com"]').count(),1,'Express direct source missing');assert.equal(await page.locator('a[href*="youtube.com/c/IanAlleyne"]').count(),0,'unapproved local source lane rendered');assert.equal(await page.locator('.kaiso-video').count(),0,'public video discovery returned to FTN Kaiso');
  const sourceText=await page.locator('#kaiso-official-feed').innerText();assert.doesNotMatch(sourceText,/menu-item|Member States and Associate Members/i,'malformed CARICOM navigation content rendered');
  const localText=await page.locator('#kaiso-local-feed').innerText();assert.doesNotMatch(localText,/Newsday|Closed publisher|&#8216;/i,'closed or encoded local source content rendered');assert.match(localText,/The ‘Caribbean’ source fixture/,'publisher entities were not decoded');
  const f=page.locator('.kaiso-tip-form');await f.locator('input[name="headline"]').fill('FTN test story');await f.locator('textarea[name="summary"]').fill('Testing newsroom draft and verification workflow.');await f.locator('input[name="consent"]').check();await f.evaluate(el=>el.requestSubmit());await page.waitForTimeout(200);assert.match(await page.locator('#kaiso-history-list').innerText(),/FTN test story/i);
});

await scenario('public-truth-language', async page=>{
  await open(page,'/observatory/');
  // The `assert.match(.../modelled|illustrative/i)` this scenario used to also require here is
  // gone deliberately, not by accident: founder decision (GOVERNANCE/FTN_Platform_Final_Audit_and_
  // Repair_Decision_2026-08-24.md §2/§9) is that this classification language does not belong in
  // public-facing page text at all -- it lives in the gated Trust Card instead. That is already
  // the assertion the 'observer-public-trust-score-opens-evidence' scenario below makes
  // (`doesNotMatch(.../illustrative|illustrated|modelled|FTN Derived/i, 'retired confidence-
  // lowering language remains visible on Observer')`) -- the two assertions were directly
  // contradictory, and this one was asserting the now-superseded requirement.
  const liveText=await page.locator('main').innerText();assert.doesNotMatch(liveText,/Trinidad & Tobago, live\.|Pause Live Updates|demonstration data|no live external feeds yet/i);
  await open(page,'/contact/');
  const contactText=await page.locator('main').innerText();assert.doesNotMatch(contactText,/Testing the Community Connect public release|Community Connect Release Feedback/i);assert.doesNotMatch(contactText,/engaged with Mission Control/i);
  await open(page,'/applications/');assert.doesNotMatch(await page.locator('main').innerText(),/Choose your doorway/i);
});

await scenario('observer-hero-clocks-no-clipping', async page=>{
  // Autonomous QA find: at intermediate widths (~1024-1400px) the "Trust Card" button inside
  // each .hero-clock card visually escaped its own card into the page background -- caused by
  // .hero-clock__meta being a non-wrapping flex row under real space pressure once
  // .observatory-hero__grid splits into a 1.4fr/1fr layout at the same 1024px .hero-clocks
  // switches to 4 columns. Tests the invariant (every card's action control stays inside its own
  // card) at the width that actually broke, not a specific pixel snapshot.
  await open(page,'/observatory/');
  await page.waitForSelector('.hero-clock .trust-trigger');
  const escapes=await page.evaluate(()=>Array.from(document.querySelectorAll('.hero-clock')).map(card=>{
    const c=card.getBoundingClientRect(), t=card.querySelector('.trust-trigger').getBoundingClientRect();
    return { right: Math.round(t.right-c.right), bottom: Math.round(t.bottom-c.bottom) };
  }));
  escapes.forEach((e,i)=>{
    assert(e.right<=2,`hero-clock card ${i}: Trust Card button escapes its card by ${e.right}px on the right`);
    assert(e.bottom<=2,`hero-clock card ${i}: Trust Card button escapes its card by ${e.bottom}px on the bottom`);
  });
  assert.equal(await page.locator('.observatory-hero .trust-badge--modelled').count(),0,'Observer hero leads with modelled data instead of current or official source views');
  assert.equal(await page.locator('#pause-toggle').count(),0,'Observer hero still promotes a control for pausing modelled counters');
}, {width:1024,height:900});

await scenario('observer-public-trust-score-opens-evidence', async page=>{
  await open(page,'/observatory/');
  await page.waitForSelector('.indicator-card [data-trust-card]',{state:'visible'});
  const wall=page.locator('#indicator-wall');
  assert.doesNotMatch(await page.locator('body').innerText(),/illustrative|illustrated|modelled|FTN Derived/i,'retired confidence-lowering language remains visible on Observer');
  assert.equal(await wall.getByText(/FTN Modelled|FTN Derived|FTN Estimated|Illustrative/i).count(),0,'technical evidence classifications are exposed on the public indicator wall');
  assert.equal(await page.getByText(/See the Math/i).count(),0,'a redundant See the Math action is exposed outside the Trust Card');
  // Case-insensitive: css/components/trust-card.css sets text-transform:uppercase on .trust-badge
  // by real design (premium badge styling), so Playwright's innerText() -- which reflects rendered
  // text, not source DOM text -- correctly returns "TRUST SCORE n/100". The prior case-sensitive
  // regex was checking for the source-text case, not the actually-rendered one.
  assert.match(await wall.locator('.trust-badge').first().innerText(),/^Trust Score \d+\/100$/i,'public indicator badge does not show a Trust Score');
  await wall.locator('[data-trust-card]').first().click();
  const dialog=page.locator('#trust-card-dialog');
  await dialog.waitFor({state:'visible'});
  assert.match(await dialog.innerText(),/How this Trust Score is calculated/,'Trust Score explanation is missing from the Trust Card');
  assert.doesNotMatch(await dialog.innerText(),/FTN Modelled|FTN Derived|FTN Estimated|Illustrative/i,'internal data-state language leaked into the visitor-facing Trust Card');
  // "How this Trust Score is calculated" is a collapsed <details>/<summary> -- its content is
  // genuinely not part of innerText() until expanded (same as the "See the Math" <details> two
  // lines below, which this scenario already clicks open before reading). Pre-existing gap: this
  // assertion never clicked it open, so it could never have passed.
  await dialog.getByText('How this Trust Score is calculated',{exact:true}).click();
  assert.match(await dialog.innerText(),/Score = identifiable-source base/,'Trust Score traceability formula is missing');
  await dialog.getByText('See the Math',{exact:true}).click();
  assert.match(await dialog.innerText(),/Vdisplay\(t\) = Vsource\(t\)|V\(t\) = round|P\(t\) = 100|D\(t\) = max/,'Trust Card does not disclose a calculation formula');
});

await scenario('observer-crime-series-and-period-control', async page=>{
  await open(page,'/observatory/');
  await page.waitForSelector('#crime-intelligence .crime-kpi',{state:'visible'});
  const crime=page.locator('#crime-intelligence');
  assert.match(await crime.innerText(),/2026 recorded murders\s+120/,'current official TTPS murder total is blank or incorrect');
  assert.equal(await crime.locator('.crime-chart__dot').count(),10,'CSO annual murder series is incomplete');
  assert.equal(await crime.locator('.crime-bar').count(),9,'CSO police-division comparison is incomplete');
  await crime.getByRole('button',{name:'Week'}).click();
  assert.match(await crime.innerText(),/Collecting official daily snapshots/,'weekly comparison fabricates a change without source-dated official snapshots');
});

await scenario('display-network-studio', async page=>{
  await open(page,'/display-network/');await page.waitForSelector('#dn-add-content',{timeout:10000});
  assert.match(await page.locator('.dn-opening-actions').innerText(),/Host a screen.*verified message/is);await page.fill('#dn-content-title','Flood warning test');await page.fill('#dn-content-message','Avoid the low-lying road until cleared.');await page.click('#dn-add-content');assert.match(await page.locator('#dn-preview').innerText(),/Flood warning test/);assert(await page.locator('.dn-item').count()>0);
});

await scenario('display-orientation-and-customize', async page=>{
  // Founder walkthrough defects #3/#4/#5: orientation used to have zero visible effect outside
  // fullscreen, and Display had no way to choose which modules a specific commercial screen shows
  // or how densely they're packed. Regression-guard real rendered geometry changing, not just an
  // aria-pressed flag, plus the Customize module-visibility + density system actually mutating the
  // DOM and persisting.
  await open(page,'/display/');
  await page.waitForSelector('#display-pulse .pulse-card');
  // Same [hidden]-vs-.btn{display:inline-flex} cascade bug class as radio-workspace-media-guards
  // -- the rotate-pause toggle must be genuinely invisible (and non-interactive) outside
  // fullscreen, not merely carrying the hidden attribute while an author display: wins the cascade.
  assert.equal(await page.locator('#display-rotate-toggle').evaluate(el=>getComputedStyle(el).display),'none','#display-rotate-toggle[hidden] is not actually computed display:none outside fullscreen');
  await page.click('[data-orientation-option="portrait"]');
  const portraitCols=await page.locator('.display-pulse').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
  await page.click('[data-orientation-option="landscape"]');
  const landscapeCols=await page.locator('.display-pulse').evaluate(el=>getComputedStyle(el).gridTemplateColumns);
  assert.notEqual(portraitCols,landscapeCols,'Display orientation toggle has no visible effect on rendered geometry');
  assert.equal(await page.locator('[data-orientation-option="landscape"]').getAttribute('aria-pressed'),'true');
  await page.click('#display-customize-toggle');
  await page.waitForSelector('.ftn-sheet.is-open');
  assert.equal(await page.locator('input[data-module]').count(),6,'Customize must list exactly the six real Display modules');
  await page.click('[data-preset="newsroom"]');
  await page.waitForFunction(()=>document.querySelectorAll('.display-module-hidden').length===2);
  assert.equal(await page.locator('#display-pulse.display-module-hidden').count(),1,'Newsroom preset did not hide National Pulse');
  await page.click('input[name="display-density"][value="dense"]');
  await page.waitForFunction(()=>document.body.getAttribute('data-display-density')==='dense');
  await page.click('[data-preset="general"]');
  await page.click('input[name="display-density"][value="focus"]');
  await page.waitForFunction(()=>document.querySelectorAll('.display-module-hidden').length===0 && document.body.getAttribute('data-display-density')==='focus');
  await page.click('[data-sheet-close]');
  // Redteam state-machine check: an unusual but reasonable order (density set, THEN orientation
  // changed, THEN fullscreen entered, all while the earlier state is still active) must not
  // combine into overflow -- each control's effect is independent, not mutually exclusive.
  await page.click('#display-customize-toggle');
  await page.waitForSelector('.ftn-sheet.is-open');
  await page.click('input[name="display-density"][value="dense"]');
  await page.click('[data-sheet-close]');
  await page.click('[data-orientation-option="portrait"]');
  await page.evaluate(()=>document.body.classList.add('display-fullscreen'));
  await page.waitForTimeout(200);
  const overflow=await page.evaluate(()=>({x:document.documentElement.scrollWidth-window.innerWidth,y:document.documentElement.scrollHeight-window.innerHeight}));
  assert(overflow.x<=2&&overflow.y<=2,`Dense + Portrait + Fullscreen combination overflows: ${JSON.stringify(overflow)}`);
  // Reset back to defaults so this scenario leaves no state behind for others.
  await page.evaluate(()=>document.body.classList.remove('display-fullscreen'));
  await page.click('[data-orientation-option="auto"]');
  await page.click('#display-customize-toggle');
  await page.waitForSelector('.ftn-sheet.is-open');
  await page.click('input[name="display-density"][value="focus"]');
  await page.click('[data-sheet-close]');
});

await scenario('sheet-rapid-open-close-cleanup', async page=>{
  // Redteam state-machine check: rapidly opening and Escape-closing the shared FTN.Sheet
  // shouldn't leak orphaned DOM nodes or leave a stuck "is-open" sheet behind, and it must still
  // work normally immediately afterward.
  await open(page,'/display/');
  await page.waitForSelector('#display-pulse .pulse-card');
  for (let i=0;i<5;i++){
    await page.click('#display-customize-toggle');
    await page.waitForTimeout(80);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(400);
  assert.equal(await page.locator('.ftn-sheet').count(),0,'rapid open/close left orphaned .ftn-sheet DOM nodes');
  await page.click('#display-customize-toggle');
  await page.waitForSelector('.ftn-sheet.is-open');
  assert.equal(await page.locator('input[data-module]').count(),6,'Customize sheet did not render correctly after the rapid open/close stress sequence');
  await page.click('[data-sheet-close]');
});

await scenario('love-vaulted-outside-public-discovery', async page=>{
  await open(page,'/love/');assert.match(await page.locator('main').innerText(),/not publicly available|service is not open/i);assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,follow');assert.equal(await page.locator('#love-private-root').count(),0);assert.equal(await page.locator('script[src*="ftn-auth"],script[src*="love-private"]').count(),0);
});

await scenario('govern-official-pathways',async page=>{await open(page,'/govern/');assert.equal(await page.locator('.govern-card').count(),4);assert.equal(await page.locator('a[href="https://ttconnect.gov.tt/"]').count(),2);assert.match(await page.locator('main').innerText(),/not a government department/i);});

await scenario('applications-progressive-directory',async page=>{await open(page,'/applications/');assert(await page.locator('.ftn-directory-card').count()>=20);assert.equal(await page.locator('.ftn-directory-card a[href="/love/"],.ftn-directory-card a[href="/health/"]').count(),0);
  // FTN Consolidation (2026-09-18): the new Capabilities section (Directory must "clearly
  // distinguish Products/Capabilities/Data Services") legitimately adds a second /govern/ link --
  // the absorbed FTN Parliament capability card correctly points to its new home, FTN Govern, in
  // addition to FTN Govern's own standalone product card. The original intent (no duplicate
  // identity for the SAME standalone product) is preserved by scoping to non-capability cards.
  assert.equal(await page.locator('.ftn-directory-card:not(.ftn-directory-card--capability):not(.ftn-directory-card--data-service) a[href="/govern/"]').count(),1);
  assert.equal(await page.locator('.ftn-directory-card--capability a[href="/govern/"]').count(),1,'FTN Parliament capability card should hand off to FTN Govern');
  assert.equal(await page.locator('main').getByText('Mission Control',{exact:true}).count(),0);assert.doesNotMatch(await page.locator('main').innerText(),/\bBETA\b/);});

await scenario('parliament-source-directory', async page=>{await open(page,'/parliament/');assert.equal(await page.locator('.parl-source-card').count(),27);assert.equal(await page.locator('#parliament-country').inputValue(),'tt');assert.match(await page.locator('#parliament-watch').innerText(),/Public Administration|Trinidad and Tobago/i);await page.selectOption('#parliament-country','bb');assert.match(await page.locator('#parliament-watch').innerText(),/Senate|Barbados/i);
  // Autonomous QA find: 27 near-identical cards with no way to narrow them down. Filter must
  // actually hide non-matches (not just visually de-emphasize) and restore on clear.
  await page.fill('#parliament-catalogue-filter','jamaica');
  await page.waitForFunction(()=>document.querySelectorAll('.parl-source-card:not([hidden])').length===1);
  await page.fill('#parliament-catalogue-filter','zzznomatch');
  await page.waitForFunction(()=>document.querySelectorAll('.parl-source-card:not([hidden])').length===0);
  assert.equal(await page.locator('#parliament-catalogue-empty').isVisible(),true,'empty-state message did not show for a non-matching filter');
  await page.fill('#parliament-catalogue-filter','');
  await page.waitForFunction(()=>document.querySelectorAll('.parl-source-card:not([hidden])').length===27);
});

await scenario('investin-support-and-learning', async page=>{await open(page,'/invest/');assert.equal(await page.locator('#invest-sources .nexus-card').count(),4);await page.locator('[data-watch]').first().click();assert.match(await page.locator('#invest-watchlist').innerText(),/Ministry|Central Bank|Stock Exchange|Securities/i);assert.equal(await page.locator('a[href^="mailto:"]').count(),0,'dead mailto action remains');assert.match(await page.locator('main').innerText(),/not a bank, broker, financial adviser or public securities offering/i);});

await scenario('health-vaulted-without-intake', async page=>{await open(page,'/health/');assert.match(await page.locator('main').innerText(),/not publicly available|no FTN health service is open/i);assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,follow');assert.equal(await page.locator('main input,main textarea,main select').count(),0,'Vaulted Health page must not collect health data');assert.match(await page.locator('main').innerText(),/not a medical|not a medical, diagnostic/i);});

await scenario('account-guest-state', async page=>{await mockGuestAuth(page);await open(page,'/account/');await page.waitForSelector('#account-email-form',{timeout:10000});assert.match(await page.locator('#account-state').innerText(),/Guest/);assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);});

await scenario('god-mode-denied-to-guest', async page=>{await mockGuestAuth(page);await open(page,'/god-mode/');await page.waitForTimeout(300);assert.match(await page.locator('#god-mode-root').innerText(),/Authorization required/i);assert.equal(await page.locator('[data-emergency]').count(),0,'owner controls must not render for guest');assert.match(await page.locator('meta[name="robots"]').getAttribute('content'),/noindex/);});

await scenario('pwa-private-cache-exclusion', async page=>{await open(page,'/');var manifest=await page.evaluate(()=>fetch('/manifest.webmanifest').then(r=>r.json()));assert(!JSON.stringify(manifest).includes('/god-mode'),'public manifest advertises God Mode');assert(!JSON.stringify(manifest).includes('/love/'),'public manifest advertises vaulted Love');assert(!JSON.stringify(manifest).includes('/health/'),'public manifest advertises vaulted Health');var sw=await page.evaluate(()=>fetch('/service-worker.js').then(r=>r.text()));for(const route of ['god-mode','mission-control','account','love','health','ibis-ai'])assert(sw.includes(route),`service worker private-route exclusion missing: ${route}`);});

await scenario('version-identity-schema', async page=>{
  // /version.json is generated fresh at deploy time by .github/workflows/static-pages.yml (never
  // hand-maintained) so the founder can open the URL and know instantly what commit is live. This
  // test runs against the repo's own dev placeholder (environment:"development") when BASE is a
  // plain checkout, and the real generated file once BASE is an actual deploy -- it checks the
  // schema/shape, which is identical either way, not a specific commit or environment value.
  const r=await page.goto(BASE+'/version.json',{waitUntil:'domcontentloaded',timeout:15000});
  assert(r&&r.ok(),`/version.json returned ${r?.status()}`);
  const v=await r.json();
  assert.equal(v.product,'FTN Platform','version.json product field wrong');
  assert.match(v.commit,/^[0-9a-f]{40}$/,'version.json commit must be a real 40-char git SHA');
  assert.match(v.shortCommit,/^[0-9a-f]{7}$/,'version.json shortCommit must be a 7-char git SHA prefix');
  assert.match(v.builtAt,/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,'version.json builtAt must be a real UTC ISO timestamp');
  assert(['development','production'].includes(v.environment),'version.json environment must be development or production');
});

await scenario('riddim-hub-links', async page=>{
  await open(page,'/riddim/');assert(await page.locator('a[href="/riddim/daw/"]').count()>0,'DAW link missing');assert(await page.locator('a[href="/riddim/dj/"]').count()>0,'DJ link missing');await page.click('#riddim-track-choice');await page.waitForSelector('#riddim-form',{timeout:5000});
});

await scenario('clock-personalize-share-and-fullscreen', async page=>{
  await open(page,'/clock/');
  await page.waitForSelector('#clock-face-analog');
  const t1=await page.locator('#clock-hand-second').getAttribute('style');
  await page.waitForTimeout(1100);
  const t2=await page.locator('#clock-hand-second').getAttribute('style');
  assert.notEqual(t1,t2,'analog second hand is not moving');
  await page.click('#clock-personalize-toggle');
  await page.waitForSelector('#clock-personalize:not([hidden])');
  await page.click('[data-clock-style="digital"]');
  assert.equal(await page.locator('#clock-face-digital').getAttribute('hidden'),null,'digital face did not activate');
  assert.match(await page.locator('#clock-digital-time').innerText(),/^\d{2}:\d{2}:\d{2}$/);
  await page.click('#clock-toggle-worldnow');
  await page.waitForSelector('.clock-worldnow__item');
  // Founder walkthrough defect #2: World Now expanded from 3 fixed zones to a 21-city picker
  // (Trinidad & Tobago always first, 6 defaults selected out of the box) -- see js/clock-page.js
  // WORLD_CITIES/DEFAULT_WORLD_CITY_KEYS.
  assert.equal(await page.locator('.clock-worldnow__item').count(),7,'World Now did not render Trinidad & Tobago plus its 6 default cities');
  assert.match(await page.locator('.clock-worldnow__item').first().locator('span').innerText(),/^Port of Spain$/i,'Trinidad & Tobago must always render first in World Now');
  await page.click('#clock-toggle-radio');
  await page.waitForSelector('.ftn-radio-live',{state:'attached',timeout:10000});
  assert.equal(await page.locator('#clock-radio').getAttribute('hidden'),null,'radio indicator did not become visible');
  await page.click('#clock-radio-indicator');
  await page.waitForSelector('.ftn-radio-live',{state:'visible',timeout:10000});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.click('#clock-share');
  await page.waitForSelector('.ftn-sheet.is-open');
  assert.match(await page.locator('.ftn-share-dialog__option--whatsapp').getAttribute('href'),/api\.whatsapp\.com/);
  await page.evaluate(()=>document.body.classList.add('clock-fullscreen'));
  await page.waitForTimeout(200);
  const m=await page.evaluate(()=>({sh:document.documentElement.scrollHeight,ih:innerHeight,sw:document.documentElement.scrollWidth,iw:innerWidth}));
  assert(m.sh-m.ih<=2 && m.sw-m.iw<=2, 'Clock fullscreen does not fit the viewport: '+JSON.stringify(m));
});

await scenario('clock-fullscreen-composition-invariants', async page=>{
  // Founder blocker: fullscreen Clock with Radio expanded clipped the clock, overlapped World Now,
  // and the sitewide FTN ibis floating widget sat on top of the radio controls -- fullscreen is a
  // DISPLAY MODE where the time must stay dominant and every other layer must adapt around it, not
  // intrude on it. Regression-guard real rendered geometry (bounding boxes, intersections), not
  // just an overflow number, and guard the composition survives the full realistic sequence:
  // enable optional layers, expand radio, enter fullscreen, then exit without losing state.
  await open(page,'/clock/');
  await page.waitForSelector('#clock-face-analog');
  await page.click('#clock-personalize-toggle');
  await page.waitForSelector('#clock-personalize:not([hidden])');
  await page.click('#clock-toggle-worldnow');
  await page.waitForSelector('.clock-worldnow__item');
  await page.click('#clock-toggle-radio');
  await page.waitForSelector('.ftn-radio-live',{state:'attached',timeout:10000});
  await page.click('#clock-radio-indicator');
  await page.waitForSelector('.ftn-radio-live',{state:'visible',timeout:10000});
  await page.evaluate(()=>document.body.classList.add('clock-fullscreen'));
  await page.waitForTimeout(300);
  const geometry=await page.evaluate(()=>{
    function rect(el){if(!el)return null;const r=el.getBoundingClientRect();return{top:r.top,left:r.left,right:r.right,bottom:r.bottom};}
    function intersects(a,b){if(!a||!b)return false;return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;}
    const face=rect(document.querySelector('.clock-face:not([hidden])'));
    const radio=rect(document.getElementById('clock-radio'));
    const worldnow=rect(document.getElementById('clock-worldnow'));
    const ibisWidget=document.getElementById('ibis-widget-trigger');
    return{
      overflowX:document.documentElement.scrollWidth-window.innerWidth,
      overflowY:document.documentElement.scrollHeight-window.innerHeight,
      face,
      faceFullyVisible: face ? (face.top>=-1 && face.left>=-1 && face.right<=window.innerWidth+1 && face.bottom<=window.innerHeight+1) : false,
      faceRadioIntersect:intersects(face,radio),
      faceWorldIntersect:intersects(face,worldnow),
      worldRadioIntersect:intersects(worldnow,radio),
      ibisWidgetVisible: ibisWidget ? getComputedStyle(ibisWidget).display!=='none' : false,
    };
  });
  assert(geometry.overflowX<=2,'Clock fullscreen has horizontal overflow: '+geometry.overflowX+'px');
  assert(geometry.overflowY<=2,'Clock fullscreen has vertical overflow: '+geometry.overflowY+'px');
  assert(geometry.faceFullyVisible,'Clock face is not fully visible inside the fullscreen viewport: '+JSON.stringify(geometry.face));
  assert(!geometry.faceRadioIntersect,'Clock face intersects the radio card in fullscreen');
  assert(!geometry.faceWorldIntersect,'Clock face intersects World Now in fullscreen');
  assert(!geometry.worldRadioIntersect,'World Now intersects the radio card in fullscreen');
  assert(!geometry.ibisWidgetVisible,'The sitewide FTN ibis widget trigger must not intrude on Clock fullscreen');
  // Exiting must preserve the radio's expanded state and leave no overflow behind on the normal page.
  await page.evaluate(()=>document.body.classList.remove('clock-fullscreen'));
  await page.waitForTimeout(200);
  assert.equal(await page.locator('#clock-radio-shell').getAttribute('hidden'),null,'exiting fullscreen collapsed the radio card instead of preserving its state');
  const afterExitOverflow=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
  assert(afterExitOverflow<=3,'Normal page has horizontal overflow after exiting Clock fullscreen: '+afterExitOverflow+'px');
});

await scenario('clock-fullscreen-mobile-digital-composition', async page=>{
  // Same composition invariants at a narrow, short viewport with the digital face active --
  // the digital time's font-size formula previously used a pure vh-based clamp() that overflowed
  // horizontally on tall-but-narrow phones (390x844); min(vh,vw) fixed it. Regression-guard that
  // fix specifically, plus the same intersection/overflow invariants as the desktop scenario.
  await open(page,'/clock/');
  await page.waitForSelector('#clock-face-analog');
  await page.click('#clock-personalize-toggle');
  await page.waitForSelector('#clock-personalize:not([hidden])');
  await page.click('[data-clock-style="digital"]');
  await page.click('#clock-toggle-radio');
  await page.waitForSelector('.ftn-radio-live',{state:'attached',timeout:10000});
  await page.click('#clock-radio-indicator');
  await page.waitForSelector('.ftn-radio-live',{state:'visible',timeout:10000});
  await page.evaluate(()=>document.body.classList.add('clock-fullscreen'));
  await page.waitForTimeout(300);
  const geometry=await page.evaluate(()=>{
    const r=document.getElementById('clock-face-digital').getBoundingClientRect();
    return{
      overflowX:document.documentElement.scrollWidth-window.innerWidth,
      digitalFace:{top:r.top,left:r.left,right:r.right,bottom:r.bottom},
      digitalFaceFullyVisible: r.left>=-1 && r.right<=window.innerWidth+1,
    };
  });
  assert(geometry.overflowX<=2,'Clock fullscreen has horizontal overflow at mobile width: '+geometry.overflowX+'px');
  assert(geometry.digitalFaceFullyVisible,'Digital clock face overflows the mobile viewport width: '+JSON.stringify(geometry.digitalFace));
}, {width:390,height:844});

await scenario('observer-console-no-exposed-gap', async page=>{
  // Founder visual redteam: .observer-console (a rounded card, margin-top:24px) is a sibling of
  // the full-bleed black .observatory-hero above it -- this site is light-first by default, so the
  // page's own white body background showed through that 24px gap as a bare white flash between
  // two solid-black panels. Fixed with a same-color ::before bridging the gap; assert the bridge
  // is actually present and sized to cover it, not just that the gap "looks" filled in one shot.
  await open(page,'/observatory/');
  await page.waitForSelector('#observer-console');
  const bridge=await page.evaluate(()=>{
    const cs=getComputedStyle(document.getElementById('observer-console'),'::before');
    return {content:cs.content, background:cs.backgroundColor, top:cs.top, position:cs.position};
  });
  assert.notEqual(bridge.content,'none','#observer-console::before gap-bridge is missing');
  assert.equal(bridge.position,'absolute','#observer-console::before must be positioned to bridge the gap');
  assert.match(bridge.background,/rgb\(1[0-2], ?1[0-2], ?1[0-2]\)|rgb\(0, ?0, ?0\)/,'#observer-console::before is not painted the same near-black as the hero/console');
});

await scenario('display-dense-portrait-fullscreen-no-overlap', async page=>{
  // Founder visual redteam BLOCKER: the same combination that broke Clock fullscreen (Radio +
  // World Now + Fullscreen) broke Display too -- Dense + Portrait + Fullscreen collapsed all 6 KPI
  // pulse-cards' internal grid rows into each other (a too-small fr-share on the "pulse" grid area
  // for portrait+dense specifically), rendering completely overlapping, illegible text. Regression-
  // guard real bounding-box geometry, not just that the DOM nodes exist.
  await open(page,'/display/');
  await page.waitForSelector('#display-pulse .pulse-card');
  await page.click('#display-customize-toggle');
  await page.waitForSelector('.ftn-sheet.is-open');
  await page.click('input[name="display-density"][value="dense"]');
  await page.click('[data-sheet-close]');
  await page.click('[data-orientation-option="portrait"]');
  await page.evaluate(()=>document.body.classList.add('display-fullscreen'));
  await page.waitForTimeout(300);
  const cards=await page.evaluate(()=>[...document.querySelectorAll('.pulse-card')].map(c=>{
    const b=c.getBoundingClientRect();return{top:b.top,bottom:b.bottom,left:b.left,right:b.right};
  }));
  // 5, not 6: FTN-FINAL-001 repair removed 'recorded-murders' from PULSE_IDS (js/display-page.js)
  // -- its TTPS source publishes no statistical reference date, so it's suppressed from this
  // current-condition surface until that's resolved. The overlap check below is what this
  // scenario actually guards; confirmed empirically that 5 cards in the existing dense/portrait
  // grid still don't overlap, so no CSS change was needed alongside this count update.
  assert.equal(cards.length,5,'Display dense pulse row must render all 5 KPI cards');
  function intersects(a,b){return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;}
  for(let i=0;i<cards.length;i++) for(let j=i+1;j<cards.length;j++)
    assert(!intersects(cards[i],cards[j]),`Display Dense+Portrait+Fullscreen: pulse-card ${i} overlaps pulse-card ${j}`);
  await page.evaluate(()=>document.body.classList.remove('display-fullscreen'));
});

await scenario('radio-controls-no-clipped-button', async page=>{
  // Founder visual redteam: the PLAY/NEXT/SAVE/SHARE row used flex:1 with no min-width and no
  // wrap, so on the real /radio/ page's narrower left column SHARE's min-content width pushed it
  // past the card's own right edge -- clipped invisible by the card's overflow:hidden, at full
  // 1920px desktop width, not just a narrow viewport.
  await open(page,'/radio/');
  await page.waitForFunction(()=>document.querySelectorAll('.ftn-radio-live__track').length>5,{timeout:45000});
  const geo=await page.evaluate(()=>{
    const share=document.getElementById('ftn-radio-share').getBoundingClientRect();
    const player=document.querySelector('.ftn-radio-live__player').getBoundingClientRect();
    return {shareRight:share.right, playerRight:player.right};
  });
  assert(geo.shareRight<=geo.playerRight+1,`SHARE button (right:${geo.shareRight}) is clipped outside its player card (right:${geo.playerRight})`);
});

await scenario('kaiso-heading-line-height-fits-font-size', async page=>{
  // Founder visual redteam: .kaiso-current h2 overrode font-size (clamp up to 48px) without
  // overriding the inherited base h2 line-height token (32px, tuned for a smaller default size) --
  // multi-line headings visually overlapped their own adjacent lines. line-height must never be
  // smaller than font-size for any multi-line heading.
  await open(page,'/kaiso/');
  const style=await page.evaluate(()=>{
    const h2=[...document.querySelectorAll('h2')].find(h=>h.textContent.includes('What matters'));
    const cs=getComputedStyle(h2);
    return {fontSize:parseFloat(cs.fontSize), lineHeight:parseFloat(cs.lineHeight)};
  });
  assert(style.lineHeight>=style.fontSize,`Kaiso "What matters" h2 line-height (${style.lineHeight}px) is smaller than its font-size (${style.fontSize}px) -- lines will overlap`);
});

await scenario('djtube-sticky-header-fully-opaque', async page=>{
  // Founder visual redteam: the sticky topbar (.top) used a 96%-opacity background with no blur,
  // so scrolled content faintly ghosted through behind it -- reproduced specifically after loading
  // a track onto a deck (the click scrolls the page under the sticky header).
  await open(page,'/riddim/dj/');
  await page.waitForFunction(()=>document.querySelectorAll('.item').length>5,{timeout:45000});
  await page.locator('[data-load]').first().click();
  await page.waitForTimeout(400);
  const alpha=await page.evaluate(()=>{
    const m=getComputedStyle(document.querySelector('.top')).backgroundColor.match(/[\d.]+/g);
    return m && m.length===4 ? parseFloat(m[3]) : 1;
  });
  assert.equal(alpha,1,'DJ Tube sticky topbar background is not fully opaque -- scrolled content will ghost through it');
});

await scenario('scenario-workspace-deep-link-not-clipped-by-sticky-headers', async page=>{
  // Founder visual redteam: /scenario-workspace/#correlation-engine's native anchor-scroll puts
  // the panel's top edge flush with the viewport top, but .site-header + .mc-tablist are BOTH
  // sticky and together cover ~144px. The panel's own box legitimately starts flush against the
  // tablist (that's correct -- .mc-panel's padding-block is what creates the clearance for its
  // content); the real invariant is that the panel's HEADING, not its outer box edge, must render
  // fully below the sticky stack.
  await open(page,'/scenario-workspace/#correlation-engine');
  await page.waitForSelector('.mc-live-engine',{timeout:10000});
  const geo=await page.evaluate(()=>{
    const panel=document.getElementById('correlation-engine');
    const heading=panel.querySelector('.mc-panel__header')||panel.querySelector('h2')||panel.firstElementChild;
    const headingTop=heading.getBoundingClientRect().top;
    const tablistBottom=document.querySelector('.mc-tablist').getBoundingClientRect().bottom;
    return {headingTop, tablistBottom};
  });
  assert(geo.headingTop>=geo.tablistBottom-1,`Deep-linked #correlation-engine's own heading (top:${geo.headingTop}) is clipped under the sticky tablist (bottom:${geo.tablistBottom})`);
});

await scenario('steam-discovery-mobile',async page=>{
  // Fixed Jan 1 2027 time makes upcoming/expiry and saved-event checks repeatable.
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T19:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}};sessionStorage.setItem('steam-ignited-v2','1')});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  assert(await page.locator('.brand-logo img').evaluate(el=>el.complete&&el.naturalWidth>0),'approved STEAM wordmark loaded');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'mobile STEAM has no horizontal overflow');
  assert((await page.locator('meta[property="og:image"]').getAttribute('content')).includes('steam-share-obsidian-2027.jpg'));
  assert(await page.locator('#moreFilters').evaluate(el=>!el.open),'advanced filters collapsed by default on phone');
  assert(await page.locator('#calendarDays').evaluate(el=>!el.open),'calendar expandable on phone');
  assert(await page.locator('#query').evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight),'search above first mobile fold');
  assert(await page.locator('.hero').evaluate(el=>el.getBoundingClientRect().height<=250),'hero is compact');
  assert(await page.locator('#eventList').evaluate(el=>el.getBoundingClientRect().top<=innerHeight+160),'list begins within first mobile scroll');
  assert.equal(await page.locator('#country option[value=Canada]').count(),0,'Trinidad country list excludes overseas locations');
  assert.equal(await page.locator('#ttNum').innerText(),(await page.locator('[data-steam-local]').innerText())+' upcoming dates','local tab count equals local total');
  assert.equal(await page.locator('#worldNum').innerText(),(await page.locator('[data-steam-international]').innerText())+' upcoming dates','world tab count equals international total');
  await page.locator('#query').fill('Doh Cry');
  assert.equal(await page.locator('#eventList .event').count(),0,'international soca excluded from Trinidad');
  await page.locator('[data-region="world"]').click();
  await page.locator('#moreFilters summary').click();
  assert.equal(await page.locator('#country option[value="Trinidad & Tobago"]').count(),0,'World excludes the local country');
  await page.locator('#genre').selectOption('Soca');await page.locator('#country').selectOption('Canada');await page.locator('#locality').selectOption('Toronto');await page.locator('#query').fill('Doh Cry');
  assert.equal(await page.locator('#eventList .event').count(),1,'international soca searchable in World');
  assert((await page.locator('#eventList .event h4').innerText()).includes('DCAL'));
  await page.locator('#dateFrom').fill('2027-02-01');
  assert.equal(await page.locator('#eventList .event').count(),0,'date filter excludes preceding event');
  await page.locator('#dateFrom').fill('2027-01-30');await page.locator('#dateTo').fill('2027-01-31');
  assert.equal(await page.locator('#eventList .event').count(),1,'date range finds overlapping event');
  await page.locator('#eventList .heart').click();await page.locator('#saved').click();
  assert.equal(await page.locator('#eventList h4').count(),1,'saved event survives conflicting filters');
  assert(!(await page.locator('.discovery-controls').isVisible()),'saved mode hides discovery and advanced filters');
  assert.equal(await page.locator('#radarHeading').innerText(),'My events');
  await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#savedCount').textContent==='1');
  await page.locator('#saved').click();assert((await page.locator('#eventList h4').innerText()).includes('DCAL'),'device-local bookmark persisted on refresh');
  await page.locator('#backToCalendar').click();await page.locator('#moreFilters summary').click();await page.locator('#clearFilters').click();await page.locator('#query').fill('Chutney Soca Invasion');
  assert.equal(await page.locator('#eventList .notice-badge').count(),1,'proposed EMA notice clearly marked');
  await page.locator('#eventList .eventbutton').click();assert((await page.locator('#detailContent').innerText()).includes('not establish permission'));
  assert(await page.locator('#detailContent .detail-primary-actions #detailSave').isVisible(),'save available before map safety links');
  assert.equal(await page.locator('#detailContent a').filter({hasText:'View original public notice'}).count(),1);
  await page.locator('#close').click();await page.locator('#clearFilters').click();await page.locator('[data-region="world"]').click();await page.locator('#country').selectOption('Dominica');await page.locator('#genre').selectOption('Jazz');
  assert((await page.locator('#eventList').innerText()).includes('Jazz ’n Creole'),'country and single broad genre filter');
  await page.locator('#clearFilters').click();await page.locator('#query').fill('HOT 97 Winter Fest');assert.equal(await page.locator('#eventList .event').count(),0,'past event hidden');
  await page.screenshot({path:'test-artifacts/steam-discovery-mobile.png'});
},{width:390,height:844});


await scenario('steam-direct-entry-eight-themes-share',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'share',{configurable:true,value:async payload=>{window.steamShared=payload;}});
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.steamCopied=value;}}});
  });
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#ignition').count(),0,'STEAM opens directly; no entrance gate');
  assert.equal(await page.locator('#doorSplitHandle').count(),0,'no entrance drag controls');
  assert.equal(await page.locator('script[src*="ignition.js"]').count(),0,'no automatic ignition script');
  assert(await page.locator('#steamTheme').isVisible(),'in-app theme chooser visible immediately');
  assert.equal(await page.locator('#steamTheme').inputValue(),'confetti','new device defaults to Carnival Confetti');
  assert.equal(await page.evaluate(()=>document.documentElement.dataset.steamTheme),'confetti');
  const mark=await page.locator('.top .brand-logo').evaluate(el=>({width:el.getBoundingClientRect().width,center:el.getBoundingClientRect().left+el.getBoundingClientRect().width/2,viewport:innerWidth}));
  assert(mark.width>=160,'approved STEAM wordmark has a prominent width');
  assert(Math.abs(mark.center-mark.viewport/2)<12,'approved STEAM wordmark is centered');
  assert(await page.locator('#shareSteam').isVisible(),'share is in the app');
  const options=await page.locator('#steamTheme option').evaluateAll(nodes=>nodes.map(n=>({value:n.value,text:n.textContent})));
  assert.deepEqual(options.map(x=>x.text),['Obsidian Flame','Blue Glass','Champagne Gold','Emerald Tide','Carnival Confetti','Mas Neon','Soca Sunset','Tropical Mas']);
  const swatches=new Set(),backgrounds=new Set();
  for(const option of options){
    await page.locator('#steamTheme').selectOption(option.value);
    assert.equal(await page.evaluate(()=>document.documentElement.dataset.steamTheme),option.value);
    assert.equal(await page.evaluate(()=>localStorage.getItem('steam-color-theme-v1')),option.value);
    swatches.add(await page.locator('#themeSwatch').evaluate(el=>getComputedStyle(el).backgroundImage));
    backgrounds.add(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'theme causes no horizontal overflow');
  }
  assert.equal(swatches.size,8,'each theme has a distinct swatch preview');
  assert.equal(backgrounds.size,8,'each theme has a distinct base palette');
  await page.reload({waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('#steamTheme').inputValue(),'tropical','choice remembered after reload');
  await page.locator('#shareSteam').click();
  assert.equal(await page.evaluate(()=>window.steamShared.url),'https://ftnplatform.org/steam/');
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{configurable:true,value:undefined}));
  await page.locator('#shareSteam').click();
  assert.equal(await page.evaluate(()=>window.steamCopied),'https://ftnplatform.org/steam/');
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('Denied')}}}));
  await page.locator('#shareSteam').click();
  assert(await page.locator('#shareSteamLink').isVisible(),'copyable link fallback');
  assert.equal(await page.locator('#shareSteamLink').inputValue(),'https://ftnplatform.org/steam/');
  await page.locator('#steamTheme').selectOption('obsidian');
  await page.screenshot({path:'test-artifacts/steam-direct-entry-themes.png'});
},{width:390,height:844});

await scenario('steam-public-listings-counts',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
  const data=JSON.parse(await readFile(new URL('../steam/events.json',import.meta.url),'utf8'));
  const baseEvent=data.find(row=>row.title==='DCAL – Doh Cry Ah Leavin’');
  const make=(id,country,extra={})=>({...baseEvent,id,title:id,country,date:'2027-01-02',end:'2027-01-03',endAt:'2027-01-03T05:00:00Z',ics:'',...extra});
  const fixture=[make('local','Trinidad & Tobago',{region:'tt'}),make('foreign','Canada'),make('foreign','Canada'),make('past','Trinidad & Tobago',{endAt:'2027-01-01T18:00:00Z'}),make('cancelled','Canada',{eventStatus:'cancelled'})];
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.route('**/steam/events.json',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)}));
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('[data-steam-local]').textContent==='1');
  assert.deepEqual(await page.locator('[data-steam-local]').allTextContents(),['1']);
  assert.deepEqual(await page.locator('[data-steam-international]').allTextContents(),['1']);
  assert((await page.locator('[data-steam-count-status]').first().innerText()).includes('proposed notices'));
  assert.equal(await page.locator('#ttNum').innerText(),'1 upcoming dates');assert.equal(await page.locator('#worldNum').innerText(),'1 upcoming dates','duplicate record ID does not inflate World count');
  await page.locator('#genre').selectOption('Soca');await page.locator('#query').fill('foreign');
  assert.equal(await page.locator('#eventList .event').count(),0,'international fixture excluded from Trinidad');
  await page.locator('[data-region="world"]').click();
  assert((await page.locator('#eventList').innerText()).includes('foreign'),'international fixture visible in World');
  assert.deepEqual(await page.locator('[data-steam-local]').allTextContents(),['1'],'public count independent of view filters');
  await page.unroute('**/steam/events.json');
  await page.route('**/steam/events.json',route=>route.abort('blockedbyclient'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('[data-steam-count-status]').textContent.includes('unavailable'));
  assert.deepEqual(await page.locator('[data-steam-local]').allTextContents(),['—'],'failed load never claims zero');
  assert.deepEqual(await page.locator('[data-steam-international]').allTextContents(),['—']);
},{width:390,height:844});


await scenario('steam2-app-navigation-date-map-more',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  assert.equal(await page.locator('#navExplore').getAttribute('aria-current'),'page');
  assert(!(await page.locator('#morePanel').isVisible()),'more view is not in discovery feed');
  assert(await page.locator('#calendar').isVisible());
  assert.equal(await page.locator('#steamNav').evaluate(el=>getComputedStyle(el).position),'fixed','thumb reachable fixed mobile navigation');
  const navBounds=await page.locator('#steamNav').boundingBox();
  assert(navBounds.y+navBounds.height>=843&&navBounds.height<100,'mobile nav anchored to lower edge');
  assert.equal(await page.locator('#dateStrip .date-chip').count(),8);
  await page.locator('#dateStrip .date-chip').first().click();
  assert.equal(await page.locator('#dateFrom').inputValue(),'2027-01-01');
  assert(await page.locator('#activeFilters [data-clear-filter=date]').isVisible(),'active date filter chip visible');
  await page.locator('#activeFilters [data-clear-filter=date]').click();
  assert.equal(await page.locator('#dateFrom').inputValue(),'');
  await page.locator('#genre').selectOption('Soca');
  assert((await page.locator('#eventList .event').first().getAttribute('class')).includes('genre-soca'),'genre-coded card, no fake poster');
  const firstTicket=page.locator('#eventList .event-ticket').first();
  await firstTicket.scrollIntoViewIfNeeded();
  assert(await firstTicket.evaluate(el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el.contains(hit)}),'bottom dock does not cover ticket action');
  await page.locator('#eventList .eventbutton').first().click();
  const detailSave=page.locator('#detailSave');await detailSave.scrollIntoViewIfNeeded();
  assert(await detailSave.evaluate(el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return el.contains(hit)}),'modal action is not covered by dock');
  await page.locator('#close').click();
  await page.locator('#navMap').click();
  assert.equal(await page.locator('#navMap').getAttribute('aria-current'),'page');
  assert(await page.locator('#tripPanel').isVisible(),'dedicated map view');
  assert(!(await page.locator('#eventList').isVisible()),'map view replaces discovery card grid');
  assert(await page.locator('#mapLocationList [data-map-event]').count()>0,'published venue list is available');
  await page.locator('#mapLocationList [data-map-event]').first().click();
  assert(await page.locator('#mapTools a').filter({hasText:'Get directions'}).isVisible(),'Google Maps directions preserved');
  assert(await page.locator('#mapTools a').filter({hasText:'Nearby hospitals'}).isVisible(),'safety route preserved');
  await page.locator('#navExplore').click();
  assert.equal(await page.locator('#genre').inputValue(),'Soca','map/explore preserve filter state');
  assert(await page.locator('#eventList').isVisible());
  await page.locator('#navMore').click();
  assert.equal(await page.locator('#navMore').getAttribute('aria-current'),'page');
  assert(!(await page.locator('#calendar').isVisible()),'More is a separate app view');
  assert(await page.locator('#promos').isVisible(),'promos and coupons retained');
  assert(await page.locator('#rideTop').isVisible(),'rides accessible in More');
  assert(await page.locator('#connect').isVisible(),'community support accessible in More');
  await page.locator('#moreBack').click();
  assert.equal(await page.locator('#navExplore').getAttribute('aria-current'),'page');
  await page.locator('#locationQuick').click();
  assert(await page.locator('#moreFilters').evaluate(el=>el.open),'location shortcut opens location controls');
  await page.locator('#moreFilters summary').click();
  await page.screenshot({path:'test-artifacts/steam2-mobile-explore.png'});
},{width:390,height:844});


await scenario('steam2-desktop-sticky-nav-and-deep-links',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
 assert.equal(await page.locator('header.top').evaluate(el=>getComputedStyle(el).position),'sticky');
 await page.locator('#navMap').click();
 assert(await page.locator('#steamNav').evaluate(el=>el.getBoundingClientRect().top>=0&&el.getBoundingClientRect().bottom<innerHeight),'desktop nav remains in view');
 await page.locator('#navMore').click();
 await page.locator('.more-actions a[href="#promos"]').click();
 await page.waitForFunction(()=>location.hash==='#promos');
 assert(await page.locator('#promoHeading').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('header.top').getBoundingClientRect().bottom-1),'sticky nav does not obscure direct promo heading');
 await page.goto(BASE+'/steam/#connect',{waitUntil:'domcontentloaded'});
 assert(await page.locator('#morePanel').isVisible(),'direct support link opens More');
 assert(await page.locator('#connect').isVisible());
 await page.locator('#navExplore').click();
 assert(await page.locator('#calendar').isVisible(),'direct deep link can return to Explore');
},{width:1280,height:900});


await scenario('steam2-authorized-poster-no-format-ui',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  await page.locator('#query').fill('South Oman');
  const card=page.locator('#eventList .event').filter({hasText:'South Oman Must Look Good'});
  assert.equal(await card.count(),1);assert.equal(await page.locator('[data-format]').count(),0,'no public performance format controls');assert.equal(await card.locator('.event-meta span').count(),1,'known format badges removed too');
  const img=card.locator('.event-poster-image');
  await img.scrollIntoViewIfNeeded();
  await img.waitFor({state:'visible'});
  await page.waitForFunction(()=>{const i=document.querySelector('#eventList .event-poster-image');return i&&i.complete&&i.naturalWidth>0});
  assert((await img.getAttribute('alt')).includes('South Oman'));
  assert.equal(await img.evaluate(el=>el.naturalWidth),1280,'approved square flyer loaded unchanged');
  await card.locator('.eventbutton').click();
  assert(await page.locator('#detailContent .detail-poster').isVisible());
  const waze=new URL(await page.locator('#detailContent .waze-link').getAttribute('href'));assert.equal(waze.hostname,'waze.com');assert.equal(waze.pathname,'/ul');assert.equal(waze.searchParams.get('q'),'Creative Arts Centre, 97C Circular Road, San Fernando, Trinidad & Tobago');assert(!waze.searchParams.has('navigate')&&!waze.searchParams.has('utm_source'),'Waze opens address search only without automatic routing or tracking');
  assert((await page.locator('#detailContent .poster-link').getAttribute('href')).endsWith('south-oman-official-flyer-2027.jpg'));
  await page.locator('#close').click();
  await page.route('**/steam/south-oman-official-flyer-2027.jpg',route=>route.abort('blockedbyclient'));
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  await page.locator('#query').fill('South Oman');
  await page.waitForFunction(()=>!document.querySelector('#eventList .event-poster-image'));
  assert(await page.locator('#eventList .datebox').first().isVisible(),'missing image retains date tile');
  await page.locator('#query').fill('CIAO');
  const ciao=page.locator('#eventList .event').filter({hasText:'CIAO: Hello Carnival Cooler Cruise'});
  assert.equal(await ciao.locator('.event-poster-image').count(),0,'Island eTickets terms prohibit embedding');
  assert((await ciao.locator('.poster-link').getAttribute('href')).includes('/events/ciao-hello-carnival-'));
  await page.locator('[data-region=world]').click();await page.locator('#query').fill('Xodus WET Music Festival');
  const xodus=page.locator('#eventList .event').first();
  assert(await xodus.isVisible());
  assert(!(await xodus.innerText()).includes('Format TBA'),'unknown format removed from card');
  assert.equal(await xodus.locator('.event-poster-image').count(),0,'restricted flyer is never embedded');
  assert((await xodus.locator('.poster-link').getAttribute('href')).startsWith('https://xoduscarnival.com/events/flyers/'));
  await xodus.locator('.eventbutton').click();
  assert(!(await page.locator('#detailContent').innerText()).includes('Performance format not yet confirmed'));assert.equal(await page.locator('#detailContent .waze-link').count(),0,'unknown venue not offered Waze');
  await page.locator('#close').click();
  assert(await page.locator('#eventList .event').count()>0,'known and unknown format listings remain discoverable without filters');
},{width:390,height:844});


await scenario('steam2-share-event-deep-link',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}};Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{window.__sharedEvent=data}})});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  await page.locator('#query').fill('South Oman');
  await page.locator('#eventList .eventbutton').first().click();await page.locator('#detailShare').click();
  const shared=await page.evaluate(()=>window.__sharedEvent);
  const url=new URL(shared.url);assert.equal(url.origin,'https://ftnplatform.org');assert.equal(url.pathname,'/steam/');assert.deepEqual([...url.searchParams.keys()],['event']);assert.equal(url.searchParams.get('event'),'fete-radar-2027-8@ftnplatform.org');
  await page.goto(BASE+'/steam/'+url.search,{waitUntil:'domcontentloaded'});
  await page.locator('#detailContent h2').waitFor({state:'visible'});
  assert.equal(await page.locator('#detailContent h2').innerText(),'South Oman Must Look Good','shared link opens correct event directly');
  await page.locator('#close').click();
  await page.goto(BASE+'/steam/?event=not-listed',{waitUntil:'domcontentloaded'});
  await page.locator('#detailContent h2').waitFor({state:'visible'});
  assert.equal(await page.locator('#detailContent h2').innerText(),'This event is no longer available.');
},{width:390,height:844});


await scenario('steam-home-screen-web-shortcut',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('link[rel=manifest]').getAttribute('href'),'/steam/manifest.webmanifest');
  assert.equal(await page.locator('link[rel=apple-touch-icon]').getAttribute('href'),'/steam/steam-app-touch-180.png');
  const manifest=await (await page.request.get(BASE+'/steam/manifest.webmanifest')).json();
  assert.equal(manifest.id,'/steam/');assert.equal(manifest.scope,'/steam/');assert.equal(manifest.start_url,'/steam/');assert.equal(manifest.display,'browser','shortcut opens browser, not an app shell');assert.equal(manifest.short_name,'STEAM');assert.equal(manifest.name,'STEAM');assert(manifest.icons.some(i=>i.purpose==='maskable'));assert.equal(await page.locator('meta[name=application-name]').getAttribute('content'),'STEAM');assert.equal(await page.locator('link[rel=icon][sizes="48x48"]').getAttribute('href'),'/steam/steam-app-favicon-48.png');
  for(const [path,n] of [...manifest.icons.map(i=>[i.src,Number(i.sizes.split('x')[0])]),['/steam/steam-app-touch-180.png',180],['/steam/steam-app-favicon-48.png',48]]){
   const response=await page.request.get(BASE+path);assert(response.ok());const image=await response.body();assert.equal(image.readUInt32BE(16),n);assert.equal(image.readUInt32BE(20),n);
  }
  await page.locator('#navMore').click();
  const help=page.locator('#homeScreenHelp');assert(await help.isVisible());assert(!(await help.evaluate(el=>el.open)),'help never auto-opens');
  await help.locator('summary').click();
  assert((await help.innerText()).includes('Create shortcut'));assert((await help.innerText()).includes('Add to Home Screen'));assert((await help.innerText()).includes('internet connection is still required'));assert((await help.innerText()).includes('Opening from WhatsApp'));
  assert.equal(await help.locator('a').getAttribute('href'),'/steam/');
  await page.locator('#navExplore').click();assert(await page.locator('#calendar').isVisible());
},{width:390,height:844});


await scenario('steam-add-to-home-screen-os-detection',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{Object.defineProperty(navigator,'userAgent',{configurable:true,get:()=>sessionStorage.getItem('testOS')==='android'?'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile':'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) Safari'});Object.defineProperty(navigator,'platform',{configurable:true,get:()=>sessionStorage.getItem('testOS')==='android'?'Linux armv8l':'MacIntel'});Object.defineProperty(navigator,'maxTouchPoints',{configurable:true,get:()=>5})});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
 const add=page.locator('#addSteam');assert(await add.isVisible(),'initial header Install STEAM App is available');assert.equal((await add.innerText()).replace(/\s+/g,' ').trim(),'↓ Install STEAM App');assert.equal(await add.getAttribute('aria-label'),'Install STEAM App');assert(!(await page.locator('#homeScreenDialog').isVisible()),'no unsolicited prompt');
 await add.click();assert(await page.locator('#homeScreenDialog').isVisible());assert.equal(await page.locator('#homeScreenDialogTitle').innerText(),'Install STEAM App');assert(await page.locator('[data-shortcut-platform=ios]').isVisible(),'touch Mac detects iPadOS');assert(!(await page.locator('[data-shortcut-platform=android]').isVisible()));await page.locator('#homeScreenClose').click();
 await page.evaluate(()=>sessionStorage.setItem('testOS','android'));await page.reload({waitUntil:'domcontentloaded'});
 await add.click();assert(await page.locator('[data-shortcut-platform=android]').isVisible(),'Android-specific fallback');assert((await page.locator('[data-shortcut-platform=android]').innerText()).includes('DuckDuckGo'));assert(!(await page.locator('[data-shortcut-platform=ios]').isVisible()));await page.locator('#homeScreenClose').click();
 await page.evaluate(()=>{window.__promptCalls=0;const e=new Event('beforeinstallprompt',{cancelable:true});Object.defineProperty(e,'prompt',{value:async()=>{window.__promptCalls++}});Object.defineProperty(e,'userChoice',{value:Promise.resolve({outcome:'dismissed'})});window.dispatchEvent(e)});
 assert.equal(await page.evaluate(()=>window.__promptCalls),0,'native prompt never auto-fires');
 await add.click();assert.equal(await page.evaluate(()=>window.__promptCalls),1,'one explicit tap invokes native prompt if exposed');assert(!(await page.locator('#homeScreenDialog').isVisible()),'dismissal does not force another prompt');
 await page.evaluate(()=>window.dispatchEvent(new Event('appinstalled')));assert(!(await add.isVisible()),'already installed state suppresses prompt button');
},{width:390,height:844});


await scenario('steam-continuous-month-feed-mobile',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
 const keys=async()=>await page.locator('#eventList [data-event-month]').evaluateAll(es=>es.map(e=>e.dataset.eventMonth));
 const titles=async()=>await page.locator('#eventList .eventbutton').evaluateAll(es=>es.map(e=>e.dataset.id));
 const initial=await keys(),initialIds=await titles();
 assert.equal(initial[0],'2027-01');assert.equal(initial[1],'2027-02');assert.deepEqual(initial,[...new Set(initial)].sort(),'no duplicate month sections; chronological');
 assert.equal(initialIds.length,Number(await page.locator('[data-steam-local]').innerText()),'all upcoming local events shown at entry');
 assert.deepEqual(await page.locator('#monthJumpList button').evaluateAll(es=>es.map(e=>e.dataset.month)),initial);
 const feb=page.locator('#monthJumpList [data-month="2027-02"]');
 await feb.click();
 assert.deepEqual(await titles(),initialIds,'jump never filters events');assert.deepEqual(await keys(),initial);
 assert.equal(await page.locator('#event-month-2027-02').evaluate(e=>document.activeElement===e),true,'month heading receives focus');
 assert(await page.locator('#event-month-2027-02').evaluate(e=>{const r=e.getBoundingClientRect(),b=document.getElementById('monthJumpBar').getBoundingClientRect();return r.top>=b.bottom-3&&r.top<innerHeight-70}),'February heading scrolls into view below sticky month bar');
 assert(await page.locator('#monthJumpBar').evaluate(e=>{const r=e.getBoundingClientRect();return getComputedStyle(e).position==='sticky'&&r.top>=-2&&r.bottom<innerHeight}),'month jump strip remains available during scroll');
 await page.locator('#monthJumpList [data-month="2027-01"]').click();assert.deepEqual(await titles(),initialIds);
 await page.locator('#query').fill('South Oman');assert.deepEqual(await keys(),['2027-02']);assert.equal((await titles()).length,1);
 await page.locator('#clearQuickFilters').click();assert.deepEqual(await keys(),initial);
 await page.locator('[data-region="world"]').click();const world=await keys();assert(world.length>2,'World includes matching later months');
 assert.deepEqual(world,[...new Set(world)].sort());const globalIds=await titles();assert.equal(globalIds.length,Number(await page.locator('[data-steam-international]').innerText()));
 await page.locator('#monthJumpList [data-month="'+world[1]+'"]').click();assert.deepEqual(await titles(),globalIds,'World month jump preserves full feed');
 await page.locator('#genre').selectOption('Soca');const soca=await titles();assert(soca.length>0&&soca.length<globalIds.length,'genre filters the grouped feed');
 assert.deepEqual(await keys(),[...new Set(await keys())].sort());
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'no document overflow with horizontal jump bar');
 await page.locator('#navMyEvents, #saved').first().click();assert(!(await page.locator('#monthJumpBar').isVisible()),'saved view unaffected');
},{width:390,height:844});


await scenario('steam-continuous-month-feed-desktop',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
 const count=await page.locator('#eventList .event').count();
 await page.locator('#monthJumpList [data-month="2027-02"]').click();assert.equal(await page.locator('#eventList .event').count(),count);
 assert(await page.locator('#eventList').evaluate(e=>e.scrollTop>0),'desktop scrolls within timeline to February');
 await page.locator('[data-region=world]').click();assert(await page.locator('#eventList').evaluate(e=>e.scrollTop<20),'region change resets timeline to first matching month');assert.equal(await page.locator('#monthJumpList [aria-current=date]').innerText(),'Jan 2027');await page.locator('[data-region=tt]').click();assert.equal(await page.locator('#eventList .event').count(),count);await page.locator('#monthJumpList [data-month="2027-02"]').click();await page.locator('#monthJumpList [data-month="2027-01"]').click();assert.equal(await page.locator('#eventList .event').count(),count);assert(await page.locator('#eventList').evaluate(e=>e.scrollTop<20));
 await page.locator('#next').click();assert.equal(await page.locator('#eventList .event').count(),count,'calendar month browse never hides timeline months');
},{width:1280,height:900});


for(const viewport of [{width:390,height:844},{width:1280,height:900}]){
 await scenario('steam-quick-actions-visible-'+viewport.width,async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
  const visibleTarget=id=>page.waitForFunction(id=>{const el=document.getElementById(id),r=el?.getBoundingClientRect();if(!r||r.top<0||r.bottom>innerHeight)return false;const t=document.elementFromPoint(r.left+Math.min(r.width/2,50),r.top+r.height/2);return !!t&&(t===el||el.contains(t))},id);
  const all=page.getByRole('button',{name:'All upcoming',exact:true}),map=page.getByRole('button',{name:'Map & safety',exact:true});
  assert.equal(await all.getAttribute('aria-controls'),'eventList');assert.equal(await map.getAttribute('aria-controls'),'tripPanel');
  await page.locator('#genre').selectOption('Soca');const count=await page.locator('#eventList .event').count();assert(count>3);
  await page.locator('#dateStrip [data-from="2027-01-03"]').click();assert((await page.locator('#eventList .event').count())<count);
  await all.click();await visibleTarget('agendaTitle');assert.equal(await all.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#eventList .event').count(),count);assert.equal(await page.locator('#genre').inputValue(),'Soca','non-date filters preserved');assert.equal(await page.evaluate(()=>document.activeElement.id),'agendaTitle');
  await all.click();await visibleTarget('agendaTitle');assert.equal(await page.locator('#eventList .event').count(),count,'already active still lands on results');
  await map.click();await visibleTarget('tripPanelHeading');await visibleTarget('mapEvent');assert.equal(await map.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#navMap').getAttribute('aria-current'),'page');assert(await page.locator('#mapTools a').count()>3);assert.equal(await page.evaluate(()=>document.activeElement.id),'tripPanelHeading');
  if(viewport.width===390){const p=await page.evaluate(()=>({links:document.querySelector('#mapTools').getBoundingClientRect().top,list:document.querySelector('#mapLocationList').getBoundingClientRect().top}));assert(p.links<p.list,'selected venue safety controls ahead of long list on mobile')}
  await map.click();await visibleTarget('tripPanelHeading');assert.equal(await map.getAttribute('aria-pressed'),'true','repeated Map & safety click remains actionable');
  await all.click();await visibleTarget('agendaTitle');assert.equal(await page.locator('#navExplore').getAttribute('aria-current'),'page');assert.equal(await page.locator('#eventList .event').count(),count);
 },viewport);
}


await scenario('steam-artist-first-discovery-mobile',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
 const titles=()=>page.locator('#eventList .event h4').allTextContents();
 await page.locator('#query').fill('General Grant');assert.deepEqual(await titles(),['South Oman Must Look Good']);
 await page.locator('#eventList .eventbutton').click();const grant=page.getByRole('button',{name:'Find other appearances by General Grant'});assert(await grant.isVisible());await grant.click();
 assert.deepEqual(await titles(),['South Oman Must Look Good']);assert(await page.locator('[data-clear-filter=artist]').isVisible());assert.equal(await page.locator('#query').inputValue(),'');
 await page.locator('[data-clear-filter=artist]').click();
 await page.locator('#query').fill('Curtis Grant');assert.deepEqual(await titles(),['South Oman Must Look Good'],'publicly verified alias also searchable');
 await page.locator('#query').fill('Yung Bredda');assert.deepEqual(await titles(),['The Greatest Friday — Yung Bredda Live','South Oman Must Look Good']);
 await page.locator('#query').fill('');await page.locator('#artistFinder summary').click();await page.locator('#artistQuery').fill('Yung Bredda');
 const choice=page.locator('[data-artist="Yung Bredda"]');assert(await choice.isVisible());assert((await choice.innerText()).includes('2 T&T · 1 World'));await choice.click();
 assert.deepEqual(await titles(),['The Greatest Friday — Yung Bredda Live','South Oman Must Look Good']);
 await page.locator('[data-region=world]').click();assert.deepEqual(await titles(),['Sun Splash Festival 2027'],'World strictly excludes T&T while retaining artist choice');
 await page.locator('[data-region=tt]').click();assert.equal((await titles()).length,2);
 await page.locator('#moreFilters summary').click();await page.locator('#timeBand').selectOption('night');assert.deepEqual(await titles(),['The Greatest Friday — Yung Bredda Live'],'time filter uses published start or gates');
 await page.locator('#timeBand').selectOption('');await page.locator('#locality').selectOption('San Fernando');assert.deepEqual(await titles(),['South Oman Must Look Good']);
 await page.locator('#dateFrom').fill('2027-02-03');await page.locator('#dateTo').fill('2027-02-03');assert.deepEqual(await titles(),['South Oman Must Look Good']);
 await page.locator('#budget').selectOption('250');assert.deepEqual(await titles(),['South Oman Must Look Good']);
 await page.locator('#clearFilters').click();assert.equal(await page.locator('[data-clear-filter=artist]').count(),0);
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
},{width:390,height:844});

await scenario('steam-artist-discovery-desktop',async page=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.addInitScript(()=>{const RealDate=Date;const fixed=RealDate.parse('2027-01-01T20:00:00Z');window.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[fixed]))}static now(){return fixed}}});
 await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
 await page.goto(BASE+'/steam/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>document.querySelector('#ttNum').textContent.includes('upcoming'));
 await page.locator('#artistFinder summary').click();await page.locator('#artistQuery').fill('Curtis Grant');assert.equal(await page.locator('[data-artist="General Grant"]').count(),1);await page.locator('[data-artist="General Grant"]').click();
 assert.deepEqual(await page.locator('#eventList .event h4').allTextContents(),['South Oman Must Look Good']);
 await page.locator('[data-region=world]').click();assert.equal(await page.locator('#eventList .event').count(),0,'no invented overseas appearance');
 await page.locator('#artistFinder summary').click();await page.locator('#artistQuery').fill('Yung Bredda');await page.locator('[data-artist="Yung Bredda"]').click();assert.deepEqual(await page.locator('#eventList .event h4').allTextContents(),['Sun Splash Festival 2027']);
 const event=page.locator('#eventList .event').first();assert((await event.innerText()).includes('EUR 69'));await event.locator('.eventbutton').click();assert((await page.locator('#detailContent').innerText()).includes('The Hague, Netherlands'));assert((await page.locator('#detailContent').innerText()).includes('Doors 12:00 CEST'));
},{width:1280,height:900});

for (const path of ['/about/','/applications/','/contact/','/news/','/insights/','/resources/','/top-picks/','/trust/','/glossary/','/investor-room/','/display/','/clock/','/learn/']) {
  await scenario('route-'+path.replaceAll('/','-'), async page=>{await open(page,path);assert(await page.locator('main').count()===1);});
}

await browser.close();
console.log(results.join('\n'));
if (failures.length) {
  console.error('\nFAILED SCENARIOS');
  for (const f of failures) console.error('\n### '+f.name+'\n'+f.error);
  process.exit(1);
}
console.log(`\n${results.length} functional scenarios passed.`);
