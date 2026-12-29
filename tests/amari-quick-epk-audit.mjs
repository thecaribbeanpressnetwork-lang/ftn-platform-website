// Focused release gate for the public quick-share EPK and artist newsroom.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const root=process.cwd(),base='http://127.0.0.1:3000';
const source=fs.readFileSync('amari-inniss/links/player.js','utf8');
const catalogue=JSON.parse(source.match(/const tracks=(\[[\s\S]*?\]);const \$/)[1]);
assert.equal(catalogue.length,30);assert.equal(new Set(catalogue.map(t=>t.id)).size,30);
for (const t of catalogue) for (const key of ['art','audio']) {
  const file=root+new URL(t[key],base).pathname;
  assert(fs.existsSync(file),file);assert(fs.statSync(file).size>1024,file);
}
fs.mkdirSync('test-artifacts',{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 for(const [width,height] of [[320,780],[390,844],[768,1024],[1280,900]]) {
  const context=await browser.newContext({viewport:{width,height},permissions:['clipboard-read','clipboard-write']});
  const page=await context.newPage(); const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'/amari-inniss/links/',{waitUntil:'domcontentloaded'});
  await page.locator('#song-list button').first().waitFor({state:'attached'});

  await page.waitForFunction(()=>document.querySelector('.portrait').naturalWidth>0&&document.querySelector('.featured-cover img')?.naturalWidth>0);
  const result=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,count:document.querySelectorAll('#song-list button').length,covers:document.querySelectorAll('#wheel .ribbon-tile').length,featured:document.querySelectorAll('#wheel .featured-cover').length,short:[...document.querySelectorAll('.transport button,.chip,.control')].filter(e=>e.getBoundingClientRect().height<43).length,links:document.querySelectorAll('a[href]').length,previousDeck:!!document.querySelector('.deck-surface'),room:document.querySelector('#listen-player').dataset.room}));
  assert(result.scrollWidth<=width,JSON.stringify(result));assert.equal(result.count,30);assert.equal(result.covers,30);assert.equal(result.featured,1);assert.equal(result.short,0);assert(result.links>30);assert.equal(result.previousDeck,false);assert.equal(result.room,'soca');
  const grouped=await page.locator('#wheel .ribbon-tile').evaluateAll(nodes=>nodes.map(n=>n.dataset.group));
  assert.deepEqual([...new Set(grouped)],['Soca','Urban','Reggae & Dancehall','Country','NYE']);
  for (const g of new Set(grouped)) assert(grouped.lastIndexOf(g)-grouped.indexOf(g)+1===grouped.filter(x=>x===g).length);
  await page.screenshot({path:'test-artifacts/amari-quick-epk-'+width+'.png',fullPage:true});
  // Keyboard/transport browsing is silent until a cover or Play is tapped.
  await page.locator('#next').click();
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent==='Pretty in Oil');
  assert(await page.locator('#audio').evaluate(a=>a.paused));
  await page.locator('#prev').click();
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent==='One for the Road');
  await page.locator('#toggle-play').click();
  await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.4,{},{timeout:10000});
  assert.equal(await page.locator('#listen-player').getAttribute('data-playing'),'true');
  await page.locator('#toggle-play').click();
  await page.waitForFunction(()=>document.querySelector('#listen-player').dataset.playing==='false');
  const roomColors=new Set();
  for (const [label,room,count,title] of [
    ['Soca','soca',7,'One for the Road'],['R&B / Hip-Hop','urban',8,'Paid in Full, Minus You'],
    ['Reggae / Dancehall','reggae',5,'Pretty Gyal Smoke Too'],['Country','country',8,"Trouble Don't Start Till Nine"],
    ['New Year','nye',2,'11:57 (Original Ballad)']
  ]){
    await page.getByRole('button',{name:label,exact:true}).click();
    assert.equal(await page.locator('#song-list button').count(),count);
    assert.equal(await page.locator('#now-title').innerText(),title);
    assert.equal(await page.locator('#listen-player').getAttribute('data-room'),room);
    roomColors.add(await page.locator('#listen-player').evaluate(el=>getComputedStyle(el).getPropertyValue('--ribbon-halo').trim()));
  }
  assert.equal(roomColors.size,5);
  await page.getByRole('button',{name:'Country',exact:true}).click();
  await page.locator('#next').click();
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent==='Fair Warning');
  await page.locator('#wheel .featured-cover').click();
  await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.3&&document.querySelector('#audio').src.includes('fair-warning'),{},{timeout:10000});
  assert.equal(await page.locator('#now-title').innerText(),'Fair Warning');
  // Browsing another genre must not interrupt a playing song; Pause is still available.
  await page.getByRole('button',{name:'R&B / Hip-Hop',exact:true}).click();
  assert.equal(await page.locator('#now-title').innerText(),'Paid in Full, Minus You');
  assert.equal(await page.locator('#playing-title').innerText(),'Fair Warning');
  assert(await page.locator('#pause-live').isVisible());await page.locator('#pause-live').click();
  assert(await page.locator('#audio').evaluate(a=>a.paused));
  await page.locator('#spin').click();
  await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.3&&document.querySelector('#now-title').textContent!=='Paid in Full, Minus You',{},{timeout:10000});
  await page.locator('#toggle-play').click();
  await page.getByRole('button',{name:'All',exact:true}).click();
  await page.locator('#wheel').focus();await page.keyboard.press('End');
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent==='Better Days (New Year Song)');
  assert.equal(await page.locator('#listen-player').getAttribute('data-room'),'nye');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent==='One for the Road');
  assert.equal(await page.locator('#listen-player').getAttribute('data-room'),'soca');
  // A horizontal drag actually scrolls the 3D projection, without starting media.
  await page.locator('#wheel').scrollIntoViewIfNeeded();
  const rect=await page.locator('#wheel').boundingBox(),y=rect.y+rect.height*.52;
  await page.mouse.move(rect.x+rect.width*.68,y);await page.mouse.down();
  await page.mouse.move(rect.x+rect.width*.28,y,{steps:8});await page.mouse.up();
  await page.waitForFunction(()=>document.querySelector('#now-title').textContent!=='One for the Road');
  assert(await page.locator('#audio').evaluate(a=>a.paused));
  await page.locator('#copy').click();await page.waitForFunction(()=>document.querySelector('#share-status').textContent==='Link copied.');
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'https://ftnplatform.org/amari-inniss/links/');
  assert(await page.getByText('US$25,000–50,000*',{exact:true}).isVisible()||await page.getByText('US$25,000–50,000*',{exact:true}).count()===1);
  await page.goto(base+'/amari-inniss/press/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('article').count(),2);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#media-assets .asset').count(),6);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.screenshot({path:'test-artifacts/amari-press-'+width+'.png',fullPage:true});console.log('PASS '+width+'px EPK and newsroom: 30 title catalogue, continuous 3D ribbon, 5 genre room themes, actual local audio, swipe, keyboard, shuffle, copy, mobile width, official releases');
  await context.close();
 }
}finally{await browser.close()}
