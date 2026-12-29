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
  await page.waitForFunction(()=>document.querySelector('.portrait').naturalWidth>0&&document.querySelector('.deck-body').naturalWidth>0);
  const result=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,viewport:innerWidth,count:document.querySelectorAll('#song-list button').length,covers:document.querySelectorAll('.wheel .cover-card').length,short:[...document.querySelectorAll('.transport button,.chip,.control')].filter(e=>e.getBoundingClientRect().height<43).length,links:document.querySelectorAll('a[href]').length}));
  assert(result.scrollWidth<=width,JSON.stringify(result));assert.equal(result.count,30);assert.equal(result.covers,3);assert.equal(result.short,0);assert(result.links>30);
  await page.screenshot({path:'test-artifacts/amari-quick-epk-'+width+'.png',fullPage:true});
  await page.locator('#toggle-play').click();
  await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.4,{},{timeout:10000});
  assert.equal(await page.locator('#listen-player').getAttribute('data-spinning'),'true');
  await page.locator('#toggle-play').click();
  await page.waitForFunction(()=>document.querySelector('#listen-player').dataset.spinning==='false');
  await page.getByRole('button',{name:'Country',exact:true}).click();
  assert.equal(await page.locator('#song-list button').count(),8);assert.equal(await page.locator('#now-title').innerText(),"Trouble Don't Start Till Nine");
  await page.locator('#cover-next').click();await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.3,{},{timeout:10000});
  assert.equal(await page.locator('#now-title').innerText(),'Fair Warning');
  await page.getByRole('button',{name:'R&B / Hip-Hop',exact:true}).click();
  assert.equal(await page.locator('#song-list button').count(),8);assert.equal(await page.locator('#now-title').innerText(),'Paid in Full, Minus You');
  await page.locator('#spin').click();await page.waitForFunction(()=>document.querySelector('#audio').currentTime>.3,{},{timeout:10000});assert.notEqual(await page.locator('#now-title').innerText(),'Paid in Full, Minus You');
  await page.locator('#toggle-play').click();
  await page.locator('#copy').click();await page.waitForFunction(()=>document.querySelector('#share-status').textContent==='Link copied.');
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'https://ftnplatform.org/amari-inniss/links/');
  assert(await page.getByText('US$25,000–50,000*',{exact:true}).isVisible()||await page.getByText('US$25,000–50,000*',{exact:true}).count()===1);
  await page.goto(base+'/amari-inniss/press/',{waitUntil:'domcontentloaded'});
  assert.equal(await page.locator('article').count(),2);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('#media-assets .asset').count(),6);
  assert.equal(errors.length,0,errors.join('\n'));
  await page.screenshot({path:'test-artifacts/amari-press-'+width+'.png',fullPage:true});console.log('PASS '+width+'px EPK and newsroom: 30 title catalogue, 3 covers, actual local audio, deck motion, genre, selection, shuffle, copy, mobile width, official releases');
  await context.close();
 }
}finally{await browser.close()}
