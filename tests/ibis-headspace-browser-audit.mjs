import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const base=process.env.FTN_TEST_BASE||'http://127.0.0.1:4173';
fs.mkdirSync('test-artifacts',{recursive:true});
const browser=await chromium.launch({headless:true,executablePath:process.env.FTN_CHROME_PATH||undefined});
const context=await browser.newContext({serviceWorkers:'block'});

async function isolate(page){
  await page.route('https://fonts.googleapis.com/**',r=>r.fulfill({status:200,contentType:'text/css',body:''}));
  await page.route('https://fonts.gstatic.com/**',r=>r.fulfill({status:204,body:''}));
  await page.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({status:200,contentType:'application/javascript',body:'window.supabase={createClient:function(){return{auth:{getUser:async function(){return{data:{user:null},error:null}},getSession:async function(){return{data:{session:null},error:null}},onAuthStateChange:function(){}},from:function(){throw new Error("fixture database access not expected")},functions:{invoke:async function(){return{data:null,error:new Error("fixture")}}}}}};'}));
}
async function open(page,path,selector){
  await page.goto(base+path,{waitUntil:'commit',timeout:15000});
  await page.locator(selector).waitFor({state:'attached',timeout:10000});
}

const landing=await context.newPage();
await isolate(landing);
await open(landing,'/ibis-preview/','#askInput');
assert.match(await landing.locator('.hero h1').innerText(),/Give ibis a problem, opportunity, product, song, document or goal/i);
await landing.screenshot({path:'test-artifacts/ibis-headspace-lander.png',fullPage:false});
await landing.close();

const page=await context.newPage();
await isolate(page);
// Investor-hardening fix (2026-09-19): Scout status now comes from the FTN-controlled, same-origin
// data/scout-status.json (written by .github/workflows/scout-2.yml) instead of a live, unauthenticated
// call to GitHub's own Actions API -- see js/ibis-headspace-scout-health.js's own header for why.
// Mocked here purely so this test can assert the "healthy, run #18" rendering path deterministically,
// the same way it always could; a real page load would get this from the real static file, with zero
// network dependency on github.com at all.
await page.route('**/data/scout-status.json',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({schemaVersion:1,workflowName:'FTN Scout 2.0',status:'success',runNumber:18,runId:'123456',updatedAt:'2026-09-09T14:41:22Z',note:null})}));
let githubApiCalled=false;
await page.route('https://api.github.com/**',r=>{githubApiCalled=true;r.abort();});
// The funnel correctly excludes expired opportunities, so a hard-coded fixture deadline silently
// becomes ineligible once the calendar passes it (it did on 2026-10-05). Keep the fixture open.
const fixtureDeadline=new Date(Date.now()+60*864e5).toISOString().slice(0,10);
await page.route('**/functions/v1/ftn-opportunities*',r=>r.fulfill({status:200,contentType:'application/json',body:JSON.stringify({fetchedAt:'2026-09-08T12:00:00Z',warnings:[],items:[{id:'fixture-caribbean-ai-grant',title:'Caribbean AI Grant',organization:'Fixture Official Institution',country:'Trinidad and Tobago / Caribbean',type:'Grant / Funding',deadline:fixtureDeadline,fee:0,payoutCompatible:true,ownershipImpact:'non-dilutive, no equity',strategicValue:5,probability:.75,amount:'USD 100,000',eligibility:'Trinidad and Tobago registered entities may apply.',summary:'Source-backed browser fixture for the connected funding funnel.',sourceUrl:'https://example.test/caribbean-ai-grant',lastVerified:'2026-09-08T12:00:00Z'}]})}));
const consoleErrors=[];page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text())});page.on('pageerror',e=>consoleErrors.push(e.message));
await open(page,'/ibis-headspace-preview/','#headspaceQuery');
await page.waitForFunction(()=>document.documentElement.classList.contains('headspace-hydrated'),null,{timeout:15000});
assert.equal(await page.locator('.thought').count()>=10,true);assert.match(await page.locator('[data-thought="answer"] h2').innerText(),/What do you want to make happen/i);assert.equal(await page.locator('[data-thought="graph"]').evaluate(el=>el.classList.contains('dematerialized')),true);
await page.waitForFunction(()=>/Scout 2\.0: 9 official discovery sources configured/.test(document.querySelector('#scoutStatus')?.textContent||''),null,{timeout:10000});assert.match(await page.locator('#scoutStatus').innerText(),/latest observed run #18 success/i);assert.match(await page.locator('#scoutStatus').innerText(),/automatic applications off.*automatic spend off.*founder approval required/i);assert.equal(await page.locator('#scoutStatus').getAttribute('data-health'),'healthy');
await page.waitForFunction(()=>{const n=document.querySelector('#toolStatus');return n&&!/Checking governed/.test(n.textContent||'');},null,{timeout:8000}).catch(()=>{});assert.doesNotMatch(await page.locator('#toolStatus').innerText(),/runtime catalog is unavailable/i);

async function ask(text){await page.locator('#headspaceQuery').fill(text);await page.locator('#inputOrbit button[type="submit"]').click();await page.waitForTimeout(900);}
await ask('What is the latest USD selling rate?');assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('headspace-engaged')),true);assert.match(await page.locator('[data-thought="answer"] h2').innerText(),/USD|TTD|selling|rate/i);assert.equal(await page.locator('[data-thought="graph"] .ibis-data-viz__status--snapshot').count(),1);
await ask('show live population');assert.equal(await page.locator('[data-thought="graph"] .ibis-data-viz__status--live-model').count(),1);assert.match(await page.locator('[data-thought="answer"] p').innerText(),/not live official measurement/i);
await ask('How much capital do I need to live on TT$35,000 a month at 5%?');assert.match(await page.locator('[data-thought="answer"] h2').innerText(),/8,400,000|8\.4/i);assert.equal(await page.locator('[data-thought="graph"] .ibis-data-viz__status--scenario').count(),1);assert.equal(await page.locator('[data-thought="graph"] .ibis-data-viz__status--live-model').count(),0);
await ask('Find the strongest funding opportunity for FTN');assert.match(await page.locator('[data-thought="answer"] h2').innerText(),/Caribbean AI Grant/);assert.match(await page.locator('[data-thought="cognition"] .thought-bar>span').innerText(),/VERIFIED/);
await ask('Apply for the strongest funding opportunity and submit it');assert.match(await page.locator('#commandHint').innerText(),/paused at the Permission Ledger/i);
await ask('what is connected to FTN Opportunities');assert.equal(await page.locator('.ibis-context-constellation').count(),1);assert.equal(await page.locator('[data-thought="answer"]').evaluate(el=>el.classList.contains('dematerialized')),true);

const active=page.locator('[data-thought="context"]');await active.scrollIntoViewIfNeeded();const before=await active.boundingBox();if(before){const sx=before.x+before.width/2,sy=before.y+Math.min(before.height/2,100);await page.mouse.move(sx,sy);await page.mouse.down();await page.mouse.move(sx+150,sy+120,{steps:8});await page.mouse.up();await page.waitForTimeout(150);const after=await active.boundingBox();assert(after&&(Math.abs(after.x-before.x)>10||Math.abs(after.y-before.y)>10));assert.equal(await page.locator('#field').getAttribute('data-layout'),'freeform');}
await page.screenshot({path:'test-artifacts/ibis-headspace-desktop.png',fullPage:true});

const mobile=await context.newPage();await isolate(mobile);await mobile.setViewportSize({width:390,height:844});await open(mobile,'/ibis-headspace-preview/','#headspaceQuery');await mobile.waitForFunction(()=>document.documentElement.classList.contains('headspace-hydrated'),null,{timeout:15000});const rail=mobile.locator('.rail');if(await rail.count())assert.equal(await rail.evaluate(el=>getComputedStyle(el).display),'none');const bw=await mobile.evaluate(()=>document.body.scrollWidth),vw=await mobile.evaluate(()=>window.innerWidth);assert(bw<=vw+2);await mobile.locator('#headspaceQuery').fill('What is the latest USD selling rate?');await mobile.locator('#inputOrbit button[type="submit"]').click();await mobile.waitForTimeout(900);assert.equal(await mobile.locator('.thought:not(.dematerialized)').count()<=3,true);await mobile.screenshot({path:'test-artifacts/ibis-headspace-mobile.png',fullPage:true});

assert.equal(consoleErrors.length,0,'Headspace should not emit browser console/page errors: '+consoleErrors.join(' | '));
// Regression test (2026-09-19): Headspace's public runtime must never depend on GitHub's own API
// for ordinary UI health -- Scout status now comes exclusively from data/scout-status.json.
assert.equal(githubApiCalled,false,'Headspace must not make any request to api.github.com during ordinary page load/interaction');
await context.close();await browser.close();console.log('ibis Headspace browser audit passed.');
