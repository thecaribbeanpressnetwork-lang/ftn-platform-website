// Visual-correction guard: one artwork registry, content-hashed room/Fire files, every referenced image exists.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/catalogue.json'), 'utf8'));
const exists = (p) => existsSync(join(root, p.replace(/^\//, '')));
// 1. Fire Under the Skin: only content-hashed outdoor artwork (/assets/* is immutable for a year, so a reused filename can never be replaced).
const fire = cat.studio.find((t) => t.id === 'fire-under-the-skin');
const fireFeat = cat.featured.find((t) => t.id === 'fire-under-the-skin');
for (const p of [fire.art, fireFeat.art.large, fireFeat.art.small]) {
  assert.match(p, /fire-under-the-skin-outdoor-[0-9a-f]{8}(-\d+)?\.webp$/, `Fire art must be hashed: ${p}`);
  assert(exists(p), `missing ${p}`);
}
// 2. Room registry: legacy image or the full hashed art set with descriptive alt text.
for (const r of cat.realms) {
  const a = r.studioRoom.art;
  if (!a) { assert(exists(r.studioRoom.image), `${r.id}: legacy room image missing`); continue; }
  for (const k of ['desktop', 'mobile', 'thumb', 'og']) {
    assert(a[k] && /-[0-9a-f]{8}-(desktop|mobile|thumb|og)\.(webp|jpg)$/.test(a[k].src), `${r.id}.${k} not hashed`);
    assert(exists(a[k].src), `${r.id}.${k} file missing`);
  }
  assert(a.alt && a.alt.length > 20, `${r.id}: room art needs descriptive alt text`);
}
// 3. Every local Amari image referenced from generated pages exists; no unhashed Fire file anywhere.
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.html') ? [p] : []; });
let refs = 0;
for (const f of walk(join(root, 'amari-inniss'))) {
  const h = readFileSync(f, 'utf8');
  for (const m of h.matchAll(/(?:src|srcset|content)="((?:https:\/\/ftnplatform\.org)?\/assets\/amari-inniss\/[^"\s,]+\.(?:webp|jpg|png))/g)) {
    refs++; assert(exists(m[1].replace('https://ftnplatform.org', '')), `${f}: missing ${m[1]}`);
  }
  assert(!/fire-under-the-skin(-640|-1200)?\.webp/.test(h), `${f}: unhashed Fire file referenced`);
}
console.log(`Amari room-art audit passed: Fire art hashed, ${cat.realms.length} rooms in one registry, ${refs} image references resolve.`);
