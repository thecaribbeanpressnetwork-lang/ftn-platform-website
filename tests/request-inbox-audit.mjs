// The private request inbox: denied by default, shows saved requests as text, never as markup.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {chromium} from 'playwright';
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
const server=http.createServer((req,res)=>{let p=path.join(process.cwd(),decodeURIComponent(new URL(req.url,'http://x').pathname));if(p.endsWith(path.sep))p+='index.html';fs.readFile(p,(e,b)=>{res.writeHead(e?404:200,{'content-type':types[path.extname(p)]||'application/octet-stream'});res.end(e?'':b);});}).listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const base=`http://127.0.0.1:${server.address().port}`,browser=await chromium.launch({executablePath:process.env.FTN_CHROMIUM||undefined});
const evil='<img src=x onerror="window.pwned=1">';
const request={transaction_id:'FTN-TEST-1',created_at:'2026-12-31T16:00:00Z',tool_id:'contact',transaction_type:'contact_enquiry',founder_status:'FOUNDER_REVIEW',client_email:'fan@example.com',creator_name:evil,work_title:null,country:'Barbados',payload:{message:evil+'\nSecond line',neededBy:''}};
async function open({device,response,width=390}){
  const context=await browser.newContext({viewport:{width,height:800}}),page=await context.newPage(),sent=[];
  await page.route('**/js/ftn-auth.js*',r=>r.fulfill({contentType:'text/javascript',body:"window.FTN={Auth:{getSession:async()=>({access_token:'t'})}}"}));
  await page.route('**/functions/v1/ftn-request-inbox',r=>{sent.push(r.request().headers());return r.fulfill({status:response.status||200,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*'},body:JSON.stringify(response.body)});});
  if(device)await page.addInitScript(()=>localStorage.setItem('ftn.owner.device.credential','device'));
  await page.goto(base+'/god-mode/requests/');await page.waitForFunction(()=>!document.body.innerText.includes('Checking founder authorization'));
  return{page,sent,close:()=>context.close()};
}
try{
  assert.match(fs.readFileSync('god-mode/requests/index.html','utf8'),/noindex,nofollow/);
  let t=await open({device:false,response:{body:{}}});
  assert.equal(t.sent.length,0,'no request may leave without a founder device');assert.match(await t.page.innerText('#request-inbox-root'),/device authorization required/i);await t.close();
  t=await open({device:true,response:{status:403,body:{allowed:false,error:'Founder authorization required'}}});
  assert.equal(await t.page.locator('[data-request]').count(),0);await t.close();
  for(const width of [390,1280]){
    t=await open({device:true,width,response:{body:{allowed:true,total:1,requests:[request]}}});
    assert.equal(await t.page.locator('[data-request]').count(),1);assert.equal(t.sent[0]['x-ftn-device-credential'],'device');
    await t.page.click('summary');const text=await t.page.innerText('[data-request]');
    for(const s of ['fan@example.com','onerror','Second line','FTN-TEST-1'])assert(text.includes(s),s);
    assert.equal(await t.page.evaluate(()=>window.pwned),undefined,'request text ran as code');assert.equal(await t.page.locator('[data-request] img').count(),0);
    assert(await t.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`sideways scroll at ${width}px`);
    if(process.env.SHOT)await t.page.screenshot({path:`${process.env.SHOT}-${width}.png`});await t.close();
  }
  console.log('Request inbox: denied by default, read-only view and safe text all pass.');
}finally{await browser.close();server.close();}
