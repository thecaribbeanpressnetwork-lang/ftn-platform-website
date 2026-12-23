import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source = fs.readFileSync(new URL('../js/amari-universe.js', import.meta.url), 'utf8').split('/* Buy MP3:')[1];
const code = '/* Buy MP3:' + source;
const config = JSON.parse(fs.readFileSync(new URL('../amari-inniss/music-sales.json', import.meta.url), 'utf8'));
assert.equal(config.schema, 1);
assert.ok(Object.keys(config.products).length >= 11);
for (const item of Object.values(config.products)) {
  assert.equal(item.provider, 'payhip');
  assert.equal(item.currency, 'USD');
  assert.equal(item.priceCents, 69);
  if (item.enabled) assert.match(item.productKey, /^[A-Za-z0-9]{3,32}$/);
}
async function run(manifest, lang = 'en', ok = true) {
  let nodes = [];
  const listen = {};
  const attrs = {};
  const play = {
    getAttribute: x => ({'data-track':'elevate','data-title':'ELEVATE'})[x],
    nextElementSibling: null,
    insertAdjacentElement(pos, el) { assert.equal(pos, 'afterend'); nodes.push(el); this.nextElementSibling = el; el.classList = {contains: c => el.className.split(' ').includes(c)}; }
  };
  const document = {
    documentElement: {lang},
    querySelectorAll: s => (assert.equal(s, 'main .u-play[data-track]'), [play]),
    createElement: tag => (assert.equal(tag, 'a'), {setAttribute: (k,v) => attrs[k] = v}),
    addEventListener: (k,v) => listen[k]=v
  };
  vm.runInNewContext(code, {document, fetch: async () => ({ok, json: async () => manifest})});
  await new Promise(resolve => setImmediate(resolve));
  listen['amari:navigated']();
  return {nodes, attrs};
}
const fixture = {enabled:true,provider:'payhip',productKey:'Test123',currency:'USD',priceCents:69};
const good = await run({schema:1,products:{elevate:fixture}});
assert.equal(good.nodes.length, 1, 'duplicate protection after navigation');
assert.equal(good.nodes[0].href,'https://payhip.com/buy?link=Test123');
assert.equal(good.nodes[0].textContent,'Buy MP3 · US$0.69');
assert.equal(good.nodes[0].rel,'noopener noreferrer');
assert.equal(good.attrs['data-event'],'music_checkout_click');
assert.equal((await run({schema:1,products:{elevate:fixture}}, 'ja')).nodes[0].textContent,'MP3を購入 · US$0.69');
for (const item of [{...fixture,enabled:false},{...fixture,productKey:'https://evil.test'},{...fixture,priceCents:-1},{...fixture,currency:'TTD'},{...fixture,provider:'other'}]) {
  assert.equal((await run({schema:1,products:{elevate:item}})).nodes.length,0);
}
assert.equal((await run({schema:1,products:{}})).nodes.length,0);
assert.equal((await run({schema:1,products:{elevate:fixture}},'en',false)).nodes.length,0);
console.log('Amari music sales: 12 checks passed (mock checkout; no transaction).');
