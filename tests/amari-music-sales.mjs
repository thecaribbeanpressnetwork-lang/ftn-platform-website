import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../js/amari-universe.js', import.meta.url), 'utf8').split('/* Buy MP3:')[1];
const code = '/* Buy MP3:' + source;
const config = JSON.parse(fs.readFileSync(new URL('../amari-inniss/music-sales.json', import.meta.url), 'utf8'));
assert.equal(config.schema, 1);
assert.ok(Object.keys(config.products).length >= 11);
for (const item of Object.values(config.products)) {
  assert.equal(item.provider, 'payhip'); assert.equal(item.currency, 'USD');
  assert.equal(item.priceCents, 69); assert.ok(item.title);
  if (item.enabled) assert.match(item.productKey, /^[A-Za-z0-9]{3,32}$/);
}
class Element {
  constructor(tag) { this.tagName=tag; this.children=[]; this.attrs={}; this.events={}; this.className=''; this.textContent=''; }
  get classList(){return {contains:c=>this.className.split(' ').includes(c)}}
  get firstElementChild(){return this.children[0]||null}
  get nextElementSibling(){return this.parent?.children[this.parent.children.indexOf(this)+1]||null}
  appendChild(x){x.parent=this;this.children.push(x);return x}
  insertAdjacentElement(pos,x){assert.equal(pos,'afterend');x.parent=this.parent;this.parent.children.splice(this.parent.children.indexOf(this)+1,0,x);return x}
  setAttribute(k,v){this.attrs[k]=v}
  getAttribute(k){return this.attrs[k]||null}
  addEventListener(k,v){this.events[k]=v}
  replaceChildren(){this.children=[]}
  focus(){}
  scrollIntoView(){}
  click(){this.events.click?.()}
}
function descendants(el){return [el,...el.children.flatMap(descendants)]}
async function run(manifest, options={}) {
  const listen={}, stored={value:options.stored||'[]'};
  const main=new Element('main'); main.appendChild(new Element('header'));
  for(const id of options.ids||['elevate','right-dey']) {
    const play=new Element('button');play.className='u-play';play.setAttribute('data-track',id);play.setAttribute('data-title',id);main.appendChild(play);
  }
  const find=cls=>descendants(main).filter(x=>x.classList.contains(cls));
  const document={
    documentElement:{lang:options.lang||'en'},
    querySelector:s=>s==='main'?main:null,
    querySelectorAll:s=>find(s.includes('cart-add')?'amari-cart-add':'u-play'),
    getElementById:id=>descendants(main).find(x=>x.id===id)||null,
    createElement:tag=>new Element(tag),
    addEventListener:(k,v)=>listen[k]=v
  };
  const sessionStorage={getItem:()=>stored.value,setItem:(_,v)=>{stored.value=v}};
  vm.runInNewContext(code,{document,sessionStorage,fetch:async()=>({ok:options.ok!==false,json:async()=>manifest})});
  await new Promise(resolve=>setImmediate(resolve)); listen['amari:navigated']();
  return {find, main, stored, listen, panel:()=>document.getElementById('amariMusicCart')};
}
const fixture={enabled:true,provider:'payhip',productKey:'Test123',currency:'USD',priceCents:69,title:'ELEVATE'};
const fixture2={...fixture,productKey:'Test456',title:'Right Dey'};
const manifest={schema:1,products:{elevate:fixture,'right-dey':fixture2}};
const good=await run(manifest);
assert.equal(good.find('amari-buy-mp3').length,2,'duplicate prevention across navigation');
assert.equal(good.find('amari-buy-mp3')[0].href,'https://payhip.com/buy?link=Test123');
assert.equal(good.find('amari-buy-mp3')[0].textContent,'Buy MP3 · US$0.69');
assert.equal(good.find('amari-buy-mp3')[0].rel,'noopener noreferrer');
assert.equal(good.find('amari-buy-mp3')[0].attrs['data-event'],'music_checkout_click');
assert.equal(good.panel().hidden,true);
const [add1,add2]=good.find('amari-cart-add');
add1.click(); add1.click(); add2.click();
assert.deepEqual(JSON.parse(good.stored.value),['elevate','right-dey']);
const checkout=()=>descendants(good.panel()).find(x=>x.tagName==='a');
assert.equal(checkout().href,'https://payhip.com/buy?cart_links[]=Test123&cart_links[]=Test456');
assert.ok(descendants(good.panel()).some(x=>x.textContent==='Subtotal: US$1.38'));
const remove=descendants(good.panel()).find(x=>x.tagName==='button');
remove.click();
assert.equal(checkout().href,'https://payhip.com/buy?link=Test456');
assert.deepEqual(JSON.parse(good.stored.value),['right-dey']);
const resumed=await run(manifest,{stored:good.stored.value});
assert.ok(descendants(resumed.panel()).some(x=>x.textContent==='Subtotal: US$0.69'));
const stale=await run({schema:1,products:{elevate:fixture}},{stored:'["right-dey","fake","elevate","elevate"]'});
assert.deepEqual(JSON.parse(stale.stored.value),['elevate']);
const same=await run({schema:1,products:{elevate:fixture,'right-dey':{...fixture2,productKey:'Test123'}}},{stored:'["elevate","right-dey"]'});
assert.deepEqual(JSON.parse(same.stored.value),['elevate']);
assert.equal((await run(manifest,{lang:'ja'})).find('amari-buy-mp3')[0].textContent,'MP3を購入 · US$0.69');
for(const item of [{...fixture,enabled:false},{...fixture,productKey:'https://evil.test'},{...fixture,priceCents:-1},{...fixture,currency:'TTD'},{...fixture,provider:'other'}]){
  assert.equal((await run({schema:1,products:{elevate:item}})).find('amari-buy-mp3').length,0);
}
assert.equal((await run({schema:1,products:{}})).find('amari-buy-mp3').length,0);
assert.equal((await run(manifest,{ok:false})).find('amari-buy-mp3').length,0);
console.log('Amari music sales: single and multiple checkout, subtotal, remove, persistence, duplicate protection, and fail-closed mock tests passed.');
