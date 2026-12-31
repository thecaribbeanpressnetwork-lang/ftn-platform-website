// Amari shop links: every Buy MP3 link must open the Payhip product for that exact song.
// Mapping read from the public storefront https://payhip.com/AmariInniss on 2026-12-31.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const STORE = 'https://payhip.com/AmariInniss', PRICE = 'Buy MP3 · $0.69 USD';
const PRODUCTS = {
  'trouble-dont-start-till-nine': ['IZFLK', "Trouble Don't Start Till Nine"],
  'twenty-miles-past-the-turnoff': ['709Rg', 'Twenty Miles Past the Turnoff'],
  'call-me-when-the-rain-stops': ['vOMZ3', 'Call Me When the Rain Stops'],
  'my-boo-rap': ['yQ7sP', 'My Boo (Rap)'],
  'trini-gyal-ready-for-you': ['b5OLH', 'Ready for You'],
  'this-trini-gyal': ['Ie0Cb', 'This Trini Gyal'],
  'my-boo-rnb': ['A4aCM', 'My Boo (R&B)'],
  'fair-warning': ['jYr8L', 'Fair Warning'],
  'yellow-in-the-window': ['Y6ifr', 'Yellow in the Window'],
  'dont-wave-like-were-fine': ['PtMav', "Don't Wave Like We're Fine"],
  'one-more-plate-on-sunday': ['06uaY', 'One More Plate on Sunday'],
  'back-forty-waltz': ['9pRsL', 'Back Forty Waltz'],
  'cheap-perfume': ['xgvr1', 'Cheap Perfume'],
  'paid-in-full-minus-you': ['7UGCg', 'Paid in Full, Minus You'],
  'catch-me-outside': ['Ir5AN', 'Catch Me Outside'],
  'text-the-girls': ['eEqDL', 'Text the Girls'],
};
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const unesc = (s) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const count = (s, needle) => s.split(needle).length - 1;
assert.equal(new Set(Object.values(PRODUCTS).map(([id]) => id)).size, 16, 'sixteen different products');

const home = read('amari-inniss/index.html');
assert.equal(count(home, `href="${STORE}"`), 1, 'homepage has one Shop button');
assert.equal(count(home, 'https://payhip.com/b/'), 16, 'homepage has sixteen buy links');
for (const card of home.match(/<article class="u-track[\s\S]*?<\/article>/g)) {
  const id = card.match(/data-track="([^"]+)"/)?.[1], product = PRODUCTS[id];
  const links = [...card.matchAll(/<a [^>]*href="https:\/\/payhip\.com\/b\/([^"]+)"[^>]*>([^<]+)<\/a>/g)];
  if (!product) { assert.equal(links.length, 0, `${id} is not on sale`); continue; }
  assert.equal(links.length, 1, `${id} has one buy link`);
  assert.equal(links[0][1], product[0], `${id} opens its own product`);
  assert.equal(links[0][2], PRICE);
  assert.ok(links[0][0].includes(`data-track="${id}"`) && /rel="noopener"/.test(links[0][0]));
  assert.equal(unesc(card.match(/data-title="([^"]+)"/)[1]), product[1], `${id} title matches the store`);
}

const book = read('amari-inniss/links/index.html'), player = read('amari-inniss/links/player.js');
assert.equal(count(book, `href="${STORE}"`), 1, 'Boss Book has one Shop button');
assert.match(book, /<a id="trackBuy" hidden [^>]*>Buy MP3 \$0\.69 USD<\/a>/);
const tracks = JSON.parse(player.match(/const tracks=(\[[\s\S]*?\]);const \$/)[1]);
for (const t of tracks) {
  const product = PRODUCTS[t.id];
  assert.equal(t.buy, product ? `https://payhip.com/b/${product[0]}` : undefined, `Boss Book ${t.id}`);
  if (product) assert.equal(t.title, product[1], `Boss Book ${t.id} title matches the store`);
}
assert.equal(tracks.filter((t) => t.buy).length, 16);
console.log('PASS Amari shop links: 16 songs, 16 matching products, one Shop button per page.');
