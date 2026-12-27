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

// A delayed entry script proves the hardware curtain is present before the site appears.
await scenario('amari-doorway-first-paint', async page=>{
  for(const dest of ['/amari-inniss/dj-pack-2027/','/amari-inniss/']){
    await page.route('**/js/amari-screen-reveal.js?*',async route=>{await new Promise(r=>setTimeout(r,1100));await route.continue()});
    await page.goto(BASE+dest,{waitUntil:'commit'});
    await page.waitForFunction(()=>document.documentElement.classList.contains('amari-door-boot'),null,{timeout:4000});
    const cover=await page.evaluate(()=>{const c=getComputedStyle(document.documentElement,'::before');return {position:c.position,z:Number(c.zIndex),image:c.backgroundImage,display:c.display}});
    assert(cover.position==='fixed'&&cover.z>100000&&cover.image.includes('amari-portrait-caribbean-v1.webp')&&cover.display!=='none','Amari portrait is the very first paint, not an empty hardware aperture');
    await page.screenshot({path:'test-artifacts/amari-first-paint-'+(dest.includes('dj-pack')?'pack':'main')+'.png'});
    await page.waitForFunction(()=>!document.documentElement.classList.contains('amari-door-boot'),null,{timeout:11000});
    if(await page.locator('.amari-screen-reveal').count())assert.equal(await page.locator('.amari-screen-reveal').evaluate(n=>n.style.opacity),'1','curtain yields only to active doorway');
    if(dest==='/amari-inniss/'){
      await page.waitForSelector('.amari-door-controls[data-voice="awaiting-gesture"]',{timeout:11000});
      assert.equal(await page.locator('.amari-door-controls button:visible').count(),1,'main entrance has only its named audible entry button');
      await page.locator('.amari-door-controls [data-action="replay"]').click();
      await page.waitForFunction(()=>{const v=document.querySelector('.amari-screen-reveal__motion');return v&&!v.paused&&!v.muted&&v.playbackRate===1&&v.currentTime>.15},null,{timeout:2500});
      await page.waitForFunction(()=>!document.querySelector('.amari-screen-reveal'),null,{timeout:11000});
      const art=page.locator('.u-marquee--fire .u-marquee__art');
      await page.waitForFunction(()=>document.querySelector('.u-marquee--fire .u-marquee__art')?.naturalWidth>0,null,{timeout:5000});
      assert((await art.getAttribute('src')).includes('fire-under-the-skin-pan-workshop'),'Fire artwork depicts the new pan-workshop concept');
      assert.equal(await page.locator('button[data-track="fire-under-the-skin"][data-src*="fire-under-the-skin-site.mp3?v=20261226.2"]').count(),2,'both main-site Fire players point to the updated vocal mix');
      await art.screenshot({path:'test-artifacts/amari-fire-pan-workshop.png'});
    }
    await page.unroute('**/js/amari-screen-reveal.js?*');
  }
},{width:390,height:844});


// This regression holds the real video request > the former 2.45s deadline.
// A visitor on mobile must see an entry button and need only one trusted tap.
for(const edition of ['dj-pack-2027','us-dj-pack-2027']){
 await scenario('amari-slow-entry-'+edition,async page=>{
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\\.mp3(?:\\?|$)|\\.wav(?:\\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  let delayed=false;
  await page.route('**/amari-voice-driven-*-v1.*',async route=>{if(!delayed){delayed=true;await new Promise(r=>setTimeout(r,4200))}await route.continue()});
  await page.goto(BASE+'/amari-inniss/'+edition+'/',{waitUntil:'domcontentloaded'});
  const enter=page.locator('.amari-door-controls [data-action="replay"]');
  await enter.waitFor({state:'visible',timeout:3000});
  assert.match(await enter.innerText(),/Enter Amari/);
  assert(await page.locator('.amari-screen-reveal').count(),'no premature loss of opening');
  const waiting=await page.evaluate(()=>{const o=document.querySelector('.amari-screen-reveal'),p=o.querySelector('.amari-screen-reveal__poster'),v=o.querySelector('video');return {decoded:o.dataset.portraitDecoded,poster:p.complete&&p.naturalWidth>0,po:Number(getComputedStyle(p).opacity),vo:Number(getComputedStyle(v).opacity),nativePoster:v.poster===p.src}});
  assert(waiting.decoded==='true'&&waiting.poster&&waiting.po===1&&waiting.vo===0&&waiting.nativePoster,'no empty aperture while video buffers: '+JSON.stringify(waiting));
  await enter.click();
  await page.waitForFunction(()=>{const o=document.querySelector('.amari-screen-reveal');return o&&o.dataset.firstVideoFrame===undefined&&Number(getComputedStyle(o.querySelector('.amari-screen-reveal__poster')).opacity)===1},null,{timeout:1200});
  await page.waitForFunction(()=>{const v=document.querySelector('.amari-screen-reveal__motion');return v&&!v.paused&&!v.muted&&v.playbackRate===1&&v.currentTime>.12},null,{timeout:12000});
  assert(delayed,'opening video was actually delayed');
  await page.waitForFunction(()=>document.querySelector('.amari-screen-reveal')?.dataset.firstVideoFrame!==undefined,null,{timeout:2000});
  const first=await page.locator('.amari-screen-reveal').getAttribute('data-first-video-frame');
  assert(Number(first)<.932,'a presented video frame precedes first spoken syllable: '+first);
  await page.waitForSelector('.amari-screen-reveal',{state:'detached',timeout:12000});
  assert.equal(await page.locator('#djAudio').evaluate(a=>a.paused),true);
 },{width:390,height:844});
}


// Decoded media is not a presented frame. Hold back compositor notification even
// when the video is playing; the decoded face must remain visible with no gap.
for(const path of ['/amari-inniss/','/amari-inniss/dj-pack-2027/','/amari-inniss/us-dj-pack-2027/']){
 await scenario('amari-opaque-portrait-'+path.split('/').filter(Boolean).at(-1),async page=>{
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.addInitScript(()=>{const original=HTMLVideoElement.prototype.requestVideoFrameCallback;if(!original)return;let held=false;HTMLVideoElement.prototype.requestVideoFrameCallback=function(cb){return original.call(this,(t,m)=>{if(!held&&this.classList.contains('amari-screen-reveal__motion')){held=true;setTimeout(()=>cb(t,m),700)}else cb(t,m)})}});
  await page.goto(BASE+path,{waitUntil:'domcontentloaded'});
  const enter=page.locator('.amari-door-controls [data-action="replay"]');await enter.waitFor({state:'visible',timeout:5000});
  await page.waitForFunction(()=>!document.documentElement.classList.contains('amari-door-boot'),null,{timeout:2500});
  const still=()=>page.evaluate(()=>{const o=document.querySelector('.amari-screen-reveal'),p=o?.querySelector('.amari-screen-reveal__poster'),v=o?.querySelector('video');return !!(o&&p?.complete&&p.naturalWidth&&Number(getComputedStyle(p).opacity)===1&&Number(getComputedStyle(v).opacity)===0&&!v.classList.contains('is-presented'))});
  assert(await still(),'opaque face before entering');
  await page.screenshot({path:'test-artifacts/amari-opaque-gate-'+path.split('/').filter(Boolean).at(-1)+'.png'});
  await enter.click();
  await page.waitForFunction(()=>{const o=document.querySelector('.amari-screen-reveal'),v=o?.querySelector('video');return v&&!v.paused&&!v.muted&&v.currentTime>.03},null,{timeout:4000});
  assert(await still(),'no black video overlay until first compositor-presented frame');
  await page.waitForFunction(()=>{const o=document.querySelector('.amari-screen-reveal'),v=o?.querySelector('video'),p=o?.querySelector('.amari-screen-reveal__poster');return o?.dataset.firstVideoFrame!==undefined&&v?.classList.contains('is-presented')&&Number(getComputedStyle(v).opacity)===1&&Number(getComputedStyle(p).opacity)===1},null,{timeout:2500});
  await page.waitForSelector('.amari-screen-reveal',{state:'detached',timeout:12000});
 },{width:390,height:844});
}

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

// Amari: the true web page is under the reveal; test only local visual assets, not streams or analytics.
for (const viewport of [{width:390,height:844},{width:393,height:700},{width:844,height:390}]) {
  await scenario('amari-entrance-'+viewport.width+'x'+viewport.height, async page=>{
    // Measure actual in-browser stage dwell rather than adding screenshot latency to it.
    await page.addInitScript(()=>{window.__doorStages={};new MutationObserver(records=>{for(const m of records){const e=m.target;if(e.classList?.contains('amari-screen-reveal')&&e.dataset.stage&&!Object.hasOwn(window.__doorStages,e.dataset.stage))window.__doorStages[e.dataset.stage]=performance.now()}}).observe(document,{subtree:true,attributes:true,attributeFilter:['data-stage']})});
    await page.route('**/*', route=>{
      const request=route.request();
      if(!request.url().startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(request.url()))return route.abort('blockedbyclient');
      return route.continue();
    });
    const response=await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
    assert(response?.ok(),'DJ pack must remain reachable');
    try { await page.waitForFunction(()=>!!document.querySelector('.amari-screen-reveal__motion.is-ready'),null,{timeout:5250}); } catch(err) { const diagnostic=await page.evaluate(()=>({state:window.AmariReveal?.state,hidden:document.hidden,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,root:!!document.querySelector('meta[name="amari-screen-reveal"]'),media:document.createElement('video').canPlayType('video/webm; codecs="vp9"'),resources:performance.getEntriesByType('resource').filter(e=>e.name.includes('amari-screen')).map(e=>({name:e.name,duration:e.duration,bytes:e.transferSize}))})); throw Error('Entrance did not start: '+JSON.stringify(diagnostic)+'; '+err.message); }
    if(await page.locator('.amari-door-controls').getAttribute('data-voice')==='awaiting-gesture'){assert.equal(await page.locator('.amari-door-controls button:visible').count(),1,'only named entry button is visible');assert((await page.locator('[data-action="replay"]').innerText()).includes('Enter Amari'));assert.equal(await page.locator('.amari-screen-reveal__motion').evaluate(v=>v.muted),false,'autoplay restriction never silently mutes the opening');await page.locator('[data-action="replay"]').click();}
    await page.waitForFunction(()=>{const g=document.querySelector('.amari-screen-reveal__glass');if(!g)return false;const i=g.querySelector('.amari-screen-reveal__poster'),v=g.querySelector('.amari-screen-reveal__motion');return i.complete&&i.naturalWidth>0&&v.readyState>=2&&v.videoWidth>0&&v.classList.contains('is-presented')&&parseFloat(getComputedStyle(v).opacity)===1&&parseFloat(getComputedStyle(i).opacity)===1},null,{timeout:2200}); // The opaque moving face covers a permanent opaque portrait underlay only after first presentation.
    const sample=await page.evaluate(()=>{
      const o=document.querySelector('.amari-screen-reveal'),h=o.querySelector('.amari-screen-reveal__hardware'),b=o.querySelector('.amari-screen-reveal__signal-board'),v=o.querySelector('video');
      return {pointer:getComputedStyle(o).pointerEvents,hw:h.complete&&h.naturalWidth>0,signal:b.complete&&b.naturalWidth>0&&b.src!==h.src,muted:v.muted,opening:o.dataset.speaking==='true'&&v.src.includes('amari-voice-driven-caribbean-v1.'),replayControl:!!document.querySelector('[data-action="replay"]'),oldSoundControl:!!document.querySelector('[data-action="sound"]'),trackSilent:document.querySelector('#djAudio').paused,rate:v.playbackRate,slowControl:!!document.querySelector('[data-action="slow"]'),loop:v.loop,readouts:o.querySelectorAll('.amari-screen-reveal__display').length,realPage:!!document.querySelector('.tracklist')};
    });
    assert.equal(sample.pointer,'none','transition must never capture normal site clicks');
    const bounds=await page.locator('.amari-screen-reveal').evaluate(o=>{const r=o.getBoundingClientRect();return {left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:innerWidth,height:innerHeight};});
    assert(bounds.left<=1&&bounds.top<=1&&bounds.right>=bounds.width-1&&bounds.bottom>=bounds.height-1,'doorway automatically covers viewport: '+JSON.stringify(bounds));
    assert.equal(await page.locator('.amari-door-fullscreen').count(),0,'no separate Full screen button');
    assert(sample.hw&&sample.signal&&sample.opening&&sample.replayControl&&!sample.oldSoundControl&&sample.trackSilent&&sample.rate===1&&!sample.slowControl&&!sample.muted&&!sample.loop&&sample.realPage&&sample.readouts===3,'opening voice has its own one-shot video with controls; songs stay silent');
    // The extended doorway reaches full face opacity later than the original 3.9 s sequence.
    // Sample the visible fully developed rising stage, not an obsolete fixed wall-clock offset.
    await page.waitForFunction(()=>{const o=document.querySelector('.amari-screen-reveal'),v=o?.querySelector('video'),f=o?.querySelector('.amari-screen-reveal__signal-wrap');return o?.dataset.stage==='rising'&&parseFloat(getComputedStyle(v).opacity)>.85&&parseFloat(getComputedStyle(f).opacity)>.15},null,{timeout:2700});
    const depth=await page.evaluate(()=>{const o=document.querySelector('.amari-screen-reveal'),f=o.querySelector('.amari-screen-reveal__signal-wrap'),v=o.querySelector('video');return {signalOpacity:parseFloat(getComputedStyle(f).opacity),faceOpacity:parseFloat(getComputedStyle(v).opacity),photoFit:getComputedStyle(v).objectFit,hardwareFit:getComputedStyle(o.querySelector('.amari-screen-reveal__hardware')).objectFit,signalFit:getComputedStyle(o.querySelector('.amari-screen-reveal__signal-board')).objectFit,optics:!!o.querySelector('.amari-screen-reveal__optics'),localMask:getComputedStyle(f).maskImage,headX:o.style.getPropertyValue('--signal-x')}});
    assert(depth.faceOpacity>.85&&depth.signalOpacity>.15&&depth.photoFit==='cover'&&depth.hardwareFit==='cover'&&depth.signalFit==='cover'&&depth.optics&&depth.localMask.includes('radial-gradient')&&depth.headX,'natural-proportion clear face and hardware with localized moving circuitry, not stretched or ghosted: '+JSON.stringify(depth));
    const collision=await page.evaluate(()=>{const a=document.querySelector('.amari-screen-reveal__slogan').getBoundingClientRect(),b=document.querySelector('.amari-screen-reveal__third').getBoundingClientRect();return a.x<b.right&&a.right>b.x&&a.y<b.bottom&&a.bottom>b.y});
    assert.equal(collision,false,'slogan and Fibonacci panel must not overlap');
    const readout=await page.evaluate(()=>{const f=document.querySelector('.amari-screen-reveal__third'),a=f.getBoundingClientRect(),b=document.querySelector('.amari-door-controls').getBoundingClientRect(),overlap=a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;return {overlap,label:f.querySelector('.amari-screen-reveal__fib-label')?.textContent,terms:f.querySelector('.amari-screen-reveal__fib')?.textContent}});
    assert.equal(readout.overlap,false,'Fibonacci and inverse golden ratio never hidden by mobile controls');
    assert.equal(readout.label,'Fibonacci sequence');assert.equal(readout.terms,'03 05 08 13 21 34 55');
    const anchor=await page.evaluate(()=>{const o=document.querySelector('.amari-screen-reveal'),v=o.querySelector('video'),b=v.getBoundingClientRect(),r=o.getBoundingClientRect(),s=Math.max(b.width/720,b.height/1280),x=b.left-r.left+(b.width-720*s)*.5+412.77*s,y=b.top-r.top+(b.height-1280*s)*(innerHeight>=innerWidth?.5:.26)+405.14*s;return {x,y,rx:parseFloat(o.style.getPropertyValue('--rx')),ry:parseFloat(o.style.getPropertyValue('--ry'))}});assert(Math.abs(anchor.x-anchor.rx)<2&&Math.abs(anchor.y-anchor.ry)<2,'golden spiral and actual page reveal are anchored to the between-brows landmark in both orientations');
    await page.screenshot({path:'test-artifacts/amari-entrance-'+viewport.width+'x'+viewport.height+'.png'});
    await page.waitForSelector('.amari-screen-reveal[data-stage="hold"]',{timeout:5500});
    assert.equal(await page.locator('.amari-screen-reveal').getAttribute('data-spiral-direction'),'inward');
    assert.equal(await page.locator('.amari-screen-reveal').getAttribute('data-spiral-progress'),'1.000','spiral head reaches the brow before the held stage');
    const held=await page.evaluate(()=>({r:Number(getComputedStyle(document.querySelector('.amari-screen-reveal__readouts')).opacity),f:Number(getComputedStyle(document.querySelector('.amari-screen-reveal__third')).opacity),s:Number(getComputedStyle(document.querySelector('.amari-screen-reveal__slogan')).opacity),hole:parseFloat(document.querySelector('.amari-screen-reveal').style.getPropertyValue('--hole'))}));
    assert(held.r>.9&&held.f>.85&&held.s>.9&&held.hole===0,'completed spiral and digital readouts remain readable before the page emerges');
    const coreColor=await page.evaluate(()=>{const o=document.querySelector('.amari-screen-reveal'),c=o.querySelector('canvas'),x=parseFloat(o.style.getPropertyValue('--rx')),y=parseFloat(o.style.getPropertyValue('--ry'));return Array.from(c.getContext('2d').getImageData(Math.round(x*c.width/innerWidth),Math.round(y*c.height/innerHeight),1,1).data)});
    assert(coreColor[0]>coreColor[1]+50&&coreColor[1]>coreColor[2]+20&&coreColor[3]>170,'the held third-eye point is a warm copper-orange, not a white flash');
    await page.screenshot({path:'test-artifacts/amari-spiral-hold-'+viewport.width+'x'+viewport.height+'.png'});
    await page.waitForFunction(()=>{const o=document.querySelector('.amari-screen-reveal');return !!o&&o.dataset.stage==='reveal'&&parseFloat(o.style.getPropertyValue('--hole'))>20},null,{timeout:3500});
    const holdDuration=await page.evaluate(()=>window.__doorStages.reveal-window.__doorStages.hold);assert(holdDuration>=500,'golden geometry has a deliberate dwell in the live animation: '+holdDuration);
    await page.screenshot({path:'test-artifacts/amari-site-emergence-'+viewport.width+'x'+viewport.height+'.png'});
    await page.waitForFunction(()=>!document.querySelector('.amari-screen-reveal'),null,{timeout:5000});
    assert.equal(await page.locator('.hero .artist-name').innerText(),'AMARI INNISS','artist name visible independently of image');
    await page.waitForFunction(()=>document.querySelector('.hero img')?.naturalWidth>0&&getComputedStyle(document.querySelector('.hero')).backgroundImage.includes('gradient'),null,{timeout:5000});
    const layout=await page.evaluate(()=>{const m=document.querySelector('main').getBoundingClientRect(),p=document.querySelector('.now'),t=document.querySelector('.track-actions .button'),h=document.querySelector('.hero img');return {left:m.left,right:m.right,viewport:innerWidth,glass:getComputedStyle(p).backdropFilter,button:t.getBoundingClientRect().height,heroRatio:h.getBoundingClientRect().width/h.getBoundingClientRect().height}});
    assert(layout.left>=0&&layout.right<=layout.viewport+1&&layout.glass.includes('blur')&&layout.button>=43&&Math.abs(layout.heroRatio-1200/630)<.1,'glass player, full cover art and touch-friendly buttons fit the viewport');
    assert.equal(await page.locator('#now').evaluate(el=>getComputedStyle(el).position),'sticky','twin deck stays docked as tracks scroll underneath');
    assert.equal(await page.locator('.genre-player-link[href="#now"]').count(),4,'each music section has an inline return-to-player control');
    await page.waitForFunction(()=>{const i=document.querySelector('.gear-stage img');return i?.naturalWidth>0&&i.getBoundingClientRect().width>200},null,{timeout:5000});
    await page.screenshot({path:'test-artifacts/amari-pack-glass-'+viewport.width+'x'+viewport.height+'.png'});
    await page.locator('.artist-proof').screenshot({path:'test-artifacts/amari-reach-'+viewport.width+'x'+viewport.height+'.png'});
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
    await page.waitForFunction(()=>{const p=document.querySelector('#now'),r=document.querySelector('#soca').getBoundingClientRect(),offset=getComputedStyle(p).position==='sticky'?p.getBoundingClientRect().bottom:0;return r.top>=offset-2&&r.top<offset+55},null,{timeout:5000});
    await page.screenshot({path:'test-artifacts/amari-pack-soca-'+viewport.width+'x'+viewport.height+'.png'});
    const dock=await page.locator('#now').evaluate(el=>({top:el.getBoundingClientRect().top,height:el.getBoundingClientRect().height,viewport:innerHeight}));
    assert(dock.top>=-2&&dock.top<3&&dock.height<dock.viewport*.48,'dock preserves room for scrolling music: '+JSON.stringify(dock));
    await page.evaluate(()=>window.scrollBy(0,230));
    await page.waitForTimeout(400);
    assert(await page.locator('#now').evaluate(el=>Math.abs(el.getBoundingClientRect().top)<3),'decks remain pinned during scrolling');
    const split=await page.evaluate(()=>{const p=document.querySelector('#now'),d=document.querySelector('#playerDetails'),s=document.querySelector('#signature'),inf=document.querySelector('.current-track-display');return {sticky:getComputedStyle(p).position,detail:getComputedStyle(d).position,detailBottom:d.getBoundingClientRect().bottom,deckBottom:p.getBoundingClientRect().bottom,signatureInside:p.contains(s),infoInside:p.contains(inf),mixerInside:p.contains(document.querySelector('#masterVolume')),transportInside:p.contains(document.querySelector('#controls'))}});assert(split.sticky==='sticky'&&split.detail==='static'&&split.detailBottom<=split.deckBottom+2&&split.signatureInside&&split.infoInside&&!split.mixerInside&&!split.transportInside,'only decks, live spectrum and now-playing stay pinned: '+JSON.stringify(split));
    await page.locator('#soca .genre-player-link[href="#now"]').evaluate(a=>a.scrollIntoView({block:'center'}));await page.locator('#soca .genre-player-link[href="#now"]').click();await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect(),d=document.querySelector('#playerDetails').getBoundingClientRect();return Math.abs(p.top)<3&&Math.abs(d.top-p.bottom)<3&&d.bottom<=innerHeight+3},null,{timeout:5000});
    await page.locator('.genre-nav a[href="#soca"]').click();

    await page.locator('.genre-nav .booth-nav').click();
    await page.waitForFunction(()=>{const p=document.querySelector('#now'),r=document.querySelector('#booth').getBoundingClientRect(),offset=getComputedStyle(p).position==='sticky'?p.getBoundingClientRect().bottom:0;return r.top>=offset-2&&r.top<offset+55},null,{timeout:5000});
    assert.equal(await page.locator('.booth-card').count(),6,'six independently illustrated equipment recommendations');
    assert(await page.evaluate(()=>!!(document.querySelector('#nye').compareDocumentPosition(document.querySelector('#booth'))&Node.DOCUMENT_POSITION_FOLLOWING)),'all music including New Year special precedes the DJ equipment section');
    assert.equal(await page.locator('.booth-spec[target="_blank"][rel="noopener noreferrer"]').count(),6,'all gear links point to manufacturer details without affiliate tracking');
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
    assert.equal(await page.locator('.radar-event').count(),18,'curated sourced upcoming calendar');
    assert((await page.locator('.radar-event').filter({hasText:'CIAO:'}).locator('.radar-lineup').innerText()).includes('Selecta Tifa'),'official cruise DJ lineup displayed');
    assert((await page.locator('.radar-event').filter({hasText:'CIAO:'}).locator('.radar-lineup').innerText()).includes('Hey Choppi'),'official cruise artist displayed');
    for(const title of ['IZ WE 2027','Soca Startr:','Blue Range Cooler Fete','Soca Brainwash Music Festival','POWDA']) assert.equal(await page.locator('.radar-event').filter({hasText:title}).count(),1,'approved event '+title+' exists once');
    assert((await page.locator('.radar-event').filter({hasText:'South Oman Must Look Good'}).locator('.radar-lineup').textContent()).includes('Scrunter'),'promoter-supplied lineup displayed');
    assert.equal(await page.locator('#fete-radar a[href="fete-radar-2027.ics"][download]').count(),1);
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
    assert.equal(await page.locator('#nye article .track-actions a[download]').count(),2,'both authorized NYE promo downloads present');
    assert.equal(await page.locator('#nye article .track-actions a:not([download])').count(),0,'no fabricated store links');
    assert.equal(await page.locator('#reggae article[data-track="fire-under-the-skin"] a[download]').count(),1,'Fire promo download in Reggae');
    assert.equal(await page.locator('.momentum-arrow[aria-hidden=true]').count(),8,'eight matching decorative green arrows');
    assert.equal(await page.locator('.artist-proof .momentum-grid').count(),1,'artist momentum and reach share one dashboard');
    assert.equal(await page.locator('.artist-proof .reach-proof-grid').count(),1);
    assert.equal(await page.locator('.reach-stat').count(),4,'four verified credibility figures without invented playlist totals');
    assert((await page.locator('.reach-proof').innerText()).includes('50+')&&(await page.locator('.reach-proof').innerText()).includes('5+ radio stations')&&(await page.locator('.reach-proof').innerText()).includes('45+')&&(await page.locator('.reach-proof').innerText()).includes('Cities identified')&&(await page.locator('.reach-proof').innerText()).includes('27')&&(await page.locator('.reach-proof').innerText()).includes('Magazine invitation'),'documented combined reach, radio and forthcoming magazine feature');
    assert.equal(await page.locator('.momentum-flame').count(),0,'flames removed');
    assert.equal(await page.locator('.momentum-pulse-js').count(),1,'random independent pulses initialized');
    const values=await page.locator('.momentum-grid strong').allTextContents();
    await page.waitForTimeout(500);
    assert.deepEqual(await page.locator('.momentum-grid strong').allTextContents(),values,'decorative motion cannot change statistics');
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
    assert.equal(await page.locator('.amari-screen-reveal').count(),0,'reduced motion skips transition');
    assert.equal(await page.locator('.momentum-pulse-js').count(),0,'decorative pulsing disabled in reduced motion');
  },viewport);
}

// Desktop layout keeps momentum compact and player prominent without autoplay.
await scenario('amari-dj-pack-glass-desktop',async page=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\\.mp3(?:\\?|$)|\\.wav(?:\\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>document.querySelector('.hero img')?.naturalWidth>0&&!!document.querySelector('#signature .bsp-canvas'),null,{timeout:5000});
  const g=await page.evaluate(()=>{const m=document.querySelector('.momentum-grid').getBoundingClientRect(),c=document.querySelector('.momentum-chart').getBoundingClientRect(),p=document.querySelector('#now').getBoundingClientRect();return {left:m.right,right:c.left,gTop:m.top,cTop:c.top,pTop:p.top,paused:document.querySelector('#djAudio').paused}});
  assert(g.left<g.right&&Math.abs(g.gTop-g.cTop)<70&&g.pTop<1120&&g.paused,'compact desktop momentum dashboard with no music autoplay');
  await page.waitForFunction(()=>document.querySelector('.gear-stage img')?.naturalWidth>0,null,{timeout:5000});
  await page.screenshot({path:'test-artifacts/amari-pack-glass-1280x900.png'});
  await page.locator('.browse-link').click();
  await page.waitForFunction(()=>document.querySelector('#now').getBoundingClientRect().top<36,null,{timeout:3000});
  await page.screenshot({path:'test-artifacts/amari-pack-player-1280x900.png'});
  await page.locator('.genre-nav a[href="#soca"]').click();
  await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect(),s=document.querySelector('#soca').getBoundingClientRect();return s.top>=p.bottom-2&&s.top<p.bottom+55&&getComputedStyle(document.querySelector('#now')).position==='sticky'},null,{timeout:3000});
  await page.screenshot({path:'test-artifacts/amari-pack-soca-1280x900.png'});
  await page.locator('.genre-nav .booth-nav').click();
  await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect(),s=document.querySelector('#booth').getBoundingClientRect();return s.top>=p.bottom-2&&s.top<p.bottom+55&&getComputedStyle(document.querySelector('#now')).position==='sticky'},null,{timeout:3000});
  await page.waitForFunction(()=>document.querySelector('.booth-card img')?.naturalWidth>0,null,{timeout:5000});
  assert.equal(await page.locator('.booth-card').count(),6);
  await page.screenshot({path:'test-artifacts/amari-pack-booth-1280x900.png'});

},{width:1280,height:900});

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
  assert.equal(await page.locator('#country article.track .isrc').filter({hasText:'160 kbps promo MP3'}).count(),8);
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
  assert.equal(await page.locator('.artist-proof .momentum-grid,.artist-proof .reach-proof-grid').count(),2);
  assert.equal(await page.locator('article.track:visible').count(),23);
  await page.locator('.genre-nav a[href="#country"]').click();
  await page.waitForFunction(()=>{const p=document.querySelector('#now').getBoundingClientRect(),c=document.querySelector('#country').getBoundingClientRect();return Math.abs(p.top)<3&&c.top>=p.bottom-2&&c.top<p.bottom+55},null,{timeout:5000});
  await page.screenshot({path:'test-artifacts/amari-us-country-dock.png'});
  assert.equal(await page.locator('#fete-radar').count(),0,'U.S. pack does not show Caribbean fete listings');
  assert.equal(await page.locator('#concert-radar .radar-event').count(),35);
  assert.equal(await page.locator('#concert-radar a[href="us-canada-concert-radar-2027.ics"][download]').count(),1);
  await page.locator('.genre-nav a[href="#concert-radar"]').click();
  await page.locator('#concert-radar [data-region-filter="reggae"]').click();
  assert(await page.locator('#concert-radar .radar-event:visible').evaluateAll(el=>el.every(e=>e.dataset.genres.split(' ').includes('reggae'))),'reggae filter excludes other genres');
  const ics=await (await page.request.get(BASE+'/amari-inniss/us-dj-pack-2027/us-canada-concert-radar-2027.ics')).text();
  assert.equal((ics.match(/BEGIN:VEVENT/g)||[]).length,35);
  assert(!ics.includes('South Oman'),'U.S. calendar excludes Trinidad events');
  await page.locator('#concert-radar [data-region-filter="all"]').click();
  await page.locator('#concert-radar [data-market-filter="ca"]').click();
  assert.equal(await page.locator('#concert-radar .radar-event[data-market="ca"]').count(),15);
  assert(await page.locator('#concert-radar .radar-event:visible').evaluateAll(el=>el.length>0&&el.every(e=>e.dataset.market==='ca')),'Canada filter excludes U.S. concerts');
  await page.screenshot({path:'test-artifacts/amari-us-canada-concert-radar.png'});
},{width:390,height:844});

// U.S. artwork is a market-specific country radio booth; preserve original voice and no exit.
await scenario('amari-country-doorway',async page=>{
  await page.route('**/*',route=>{const u=route.request().url();return !u.startsWith(BASE)||/\.mp3(?:\?|$)|\.wav(?:\?|$)/i.test(u)?route.abort('blockedbyclient'):route.continue()});
  await page.goto(BASE+'/amari-inniss/us-dj-pack-2027/',{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.amari-screen-reveal[data-theme="country"] .amari-screen-reveal__motion.is-ready',{timeout:5250});
  assert(await page.locator('.amari-screen-reveal__motion').evaluate(v=>v.src.includes('amari-voice-driven-us-canada-v1.')&&v.poster.includes('amari-portrait-us-canada-v1.webp')));
  assert.match(await page.locator('.amari-country-door-brand').innerText(),/AMARI INNISS\s*•\s*U\.S\. RADIO/);
  assert.match(await page.locator('.amari-country-door-brand small').innerText(),/COUNTRY.*R&B.*HIP-HOP.*REGGAE/);
  assert(await page.locator('.amari-screen-reveal__hardware').evaluate(h=>h.complete&&h.naturalWidth>0&&h.src.includes('us-radio-studio-frame.webp')));
  assert.equal(await page.locator('.amari-screen-reveal__signal-wrap').evaluate(s=>getComputedStyle(s).display),'none');
  assert.equal(await page.locator('.amari-screen-reveal__poster').evaluate(p=>getComputedStyle(p).opacity),'1','decoded face visible before playback');
  assert.equal(await page.locator('.amari-screen-reveal__motion').evaluate(v=>getComputedStyle(v).opacity),'0','never reveal unpresented native video above the portrait');
  await page.screenshot({path:'test-artifacts/amari-country-doorway-390.png'});
  await page.locator('.amari-door-controls [data-action="replay"]').click();
  await page.waitForFunction(()=>{const v=document.querySelector('.amari-screen-reveal__motion');return v&&!v.muted&&v.playbackRate===1&&v.currentTime>0},null,{timeout:3000});
  assert(await page.locator('#djAudio').evaluate(a=>a.paused),'entrance never triggers a track stream');
  await page.locator('.amari-door-controls [data-action="continue"]').click();
  await page.waitForSelector('.amari-screen-reveal',{state:'detached',timeout:1200});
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
  await page.waitForSelector('.amari-screen-reveal__motion.is-ready',{timeout:5250});
  const controls=page.locator('.amari-door-controls');
  const speaking=page.locator('.amari-screen-reveal__motion');
  assert.equal(await controls.locator('[data-action="sound"]').count(),0,'old sound toggle removed');
  await controls.locator('[data-action="replay"]').click();
  await page.waitForFunction(()=>!document.querySelector('.amari-screen-reveal__motion').muted&&document.querySelector('.amari-door-controls').dataset.voice==='on'&&document.querySelector('.amari-screen-reveal__motion').currentTime<1,null,{timeout:2000});
  assert.equal(await page.locator('#djAudio').evaluate(a=>a.paused),true,'replaying the spoken opening never starts a DJ track');
  await controls.locator('[data-action="pause"]').click();
  const timeBefore=await page.locator('.amari-screen-reveal__motion').evaluate(v=>v.currentTime);
  await page.waitForTimeout(650);
  const stopped=await page.locator('.amari-screen-reveal__motion').evaluate(v=>({time:v.currentTime,paused:v.paused}));
  assert(stopped.paused&&Math.abs(stopped.time-timeBefore)<.09,'pause freezes the natural eye motion');
  assert.equal(await controls.getAttribute('data-paused'),'true','control indicates paused golden geometry');
  assert.equal(await controls.locator('[data-action="slow"]').count(),0,'slow control removed');
  assert.equal(await page.locator('.amari-screen-reveal__motion').evaluate(v=>v.playbackRate),1,'speech remains natural speed');
  await controls.locator('[data-action="pause"]').click();
  assert.equal(await controls.getAttribute('data-paused'),'false','resume works');
  await controls.locator('[data-action="continue"]').click();
  await page.waitForSelector('.amari-screen-reveal',{state:'detached',timeout:1200});
  assert.equal(await page.locator('.amari-door-controls').count(),0,'controls removed cleanly');
  await page.locator('.genre-nav a[href="#nye"]').click();
  assert.equal(new URL(page.url()).hash,'#nye','same-page anchor never starts exit');
  assert.equal(await page.locator('.amari-screen-reveal').count(),0);
  await page.locator('.top a[href="/amari-inniss/"]').click();
  await page.waitForSelector('.amari-club-exit[data-stage="closing"]',{timeout:1500});
  assert.equal(await controls.count(),0,'club exit has no elaborate controls');
  assert.equal(await page.locator('.amari-club-exit__leaf').count(),0,'no fake CSS door leaves');
  await page.waitForFunction(()=>{const v=document.querySelector('.amari-club-exit__video');return v&&v.videoWidth>0&&!v.paused&&v.currentTime>.1&&!v.muted&&v.webkitAudioDecodedByteCount>0},null,{timeout:2200});
  assert.equal(await page.locator('.amari-screen-reveal').count(),0,'old reverse geometry eliminated');
  assert(await page.locator('.amari-club-exit__video').evaluate(v=>v.src.includes('club-exit-realistic.')&&v.duration>2&&v.duration<3),'real club closure with two guards, line and synchronized creak/slam loaded');
  await page.waitForSelector('.amari-club-exit[data-stage="closed"]',{timeout:3200});
  await page.screenshot({path:'test-artifacts/amari-exit-club-doors.png'});
  await page.waitForURL(BASE+'/amari-inniss/',{timeout:6000});
  await page.waitForLoadState('domcontentloaded');
  assert.equal(await page.locator('.amari-screen-reveal').count(),0,'one transition per internal doorway, not double animation');
  // Opening a store link retains the original artist page and original target.
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/#nye',{waitUntil:'domcontentloaded'});
  const intended=await page.locator('#nowSpotify').getAttribute('href');
  const pop=page.waitForEvent('popup',{timeout:5000});
  await page.locator('#nowSpotify').click();
  const popup=await pop;
  await popup.waitForURL(intended,{timeout:8000});
  assert(portalSeen,'new-tab departure went through the real doorway');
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
  assert.equal(await page.locator('.amari-club-exit,.amari-screen-reveal[data-direction="exit"]').count(),0);
  await usPopup.close();
  await page.goto(BASE+'/amari-inniss/dj-pack-2027/#nye',{waitUntil:'domcontentloaded'});
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload({waitUntil:'domcontentloaded'});
  await page.locator('.top a[href="/amari-inniss/"]').click();
  await page.waitForURL(BASE+'/amari-inniss/',{timeout:5000});
  assert.equal(await page.locator('.amari-screen-reveal').count(),0,'reduced motion preserves direct navigation');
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
    await page.waitForSelector('.amari-screen-reveal',{state:'detached',timeout:5000});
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
