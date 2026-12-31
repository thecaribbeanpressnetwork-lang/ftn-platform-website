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
  'elevate': ['d2UFA', 'ELEVATE'],
  'one-for-the-road': ['9oqe0', 'One for the Road'],
  'right-dey': ['2X9Tp', 'Right Dey'],
  'no-behaviour': ['h9idN', 'No Behaviour'],
  'de-whole-road': ['sH9nN', 'De Whole Road'],
  'pretty-in-oil': ['AjwHn', 'Pretty in Oil'],
  'dougla-gyal-sweet-from-both-sides': ['fYDh0', 'Dougla Gyal (Sweet From Both Sides)'],
  'pretty-gyal-smoke-too': ['jkCPY', 'Pretty Gyal Smoke Too'],
  'take-your-time-with-me': ['yJFBN', 'Take Your Time With Me'],
  'doh-study-me': ['xmz3f', 'Doh Study Me'],
  'no-long-talk': ['sA10P', 'NO LONG TALK'],
};
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const unesc = (s) => s.replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const count = (s, needle) => s.split(needle).length - 1;
const GENRES = { 'soca-carnival': 7, 'reggae-dancehall': 4, 'hip-hop-trap-drill': 3, 'r-b-soul': 5, 'country-country-pop': 8 };
const TOTAL = Object.keys(PRODUCTS).length;
assert.equal(TOTAL, 27);
assert.equal(new Set(Object.values(PRODUCTS).map(([id]) => id)).size, TOTAL, 'every song has its own product');
assert.equal(Object.values(GENRES).reduce((a, b) => a + b), TOTAL, 'the genre collections cover every song');
const checkGenres = (html, page) => {
  assert.deepEqual([...html.matchAll(/href="https:\/\/payhip\.com\/AmariInniss\/collection\/([^"]+)"/g)].map((m) => m[1]), Object.keys(GENRES), `${page} genre links`);
  assert.equal(count(html, `href="${STORE}"`), 1, `${page} has one Shop button`);
};

for (const [page, price] of [['amari-inniss/index.html', PRICE], ['amari-inniss/ja/index.html', 'MP3を購入 · $0.69 USD']]) {
  const html = read(page), found = new Set();
  checkGenres(html, page);
  assert.equal(count(html, 'https://payhip.com/b/'), TOTAL, `${page} has one buy link per song`);
  const blocks = [...html.match(/<article class="u-track[\s\S]*?<\/article>/g), ...html.match(/<section class="u-marquee[\s\S]*?<\/section>/g)];
  for (const block of blocks) {
    const id = block.match(/data-track="([^"]+)"/)?.[1], product = PRODUCTS[id];
    const links = [...block.matchAll(/<a [^>]*href="https:\/\/payhip\.com\/b\/([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    if (!product) { assert.equal(links.length, 0, `${page} ${id} is not on sale`); continue; }
    assert.equal(links.length, 1, `${page} ${id} has one buy link`);
    assert.equal(links[0][1], product[0], `${page} ${id} opens its own product`);
    assert.equal(links[0][2], price);
    assert.ok(links[0][0].includes(`data-track="${id}"`) && /rel="noopener"/.test(links[0][0]));
    assert.equal(unesc(block.match(/data-title="([^"]+)"/)[1]), product[1], `${page} ${id} title matches the store`);
    found.add(id);
  }
  assert.equal(found.size, TOTAL, `${page} covers every song`);
}

const book = read('amari-inniss/links/index.html'), player = read('amari-inniss/links/player.js');
checkGenres(book, 'Boss Book');
const tracks = JSON.parse(player.match(/const tracks=(\[[\s\S]*?\]);const \$/)[1]);
assert.ok(book.includes(`<a id="trackBuy" href="${tracks[0].buy}"`), 'the first song shows its own buy link');
assert.match(book, /id="trackBuy"[^>]*aria-label="Buy MP3 \$0\.69 USD"/);
for (const t of tracks) {
  const product = PRODUCTS[t.id];
  assert.equal(t.buy, product ? `https://payhip.com/b/${product[0]}` : undefined, `Boss Book ${t.id}`);
  if (product) assert.equal(t.title, product[1], `Boss Book ${t.id} title matches the store`);
}
assert.equal(tracks.filter((t) => t.buy).length, TOTAL);
console.log(`PASS Amari shop links: ${TOTAL} songs, ${TOTAL} matching products, 5 genre links and one Shop button on each of 3 pages.`);
