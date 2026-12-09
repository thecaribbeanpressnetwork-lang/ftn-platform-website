// Visual-correction guard: one artwork registry, content-hashed room/Fire files, every referenced image exists.
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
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
  // Immersive world: approved primary + secondary, masters preserved with checksums, face focal point registered.
  assert(a.primary && a.secondary, `${r.id}: primary and secondary art must both be registered`);
  for (const [k, v] of [['primary', a.primary], ['secondary', a.secondary]]) {
    assert(/^[0-9a-f]{64}$/.test(v.masterSha256), `${r.id}.${k}: master checksum`);
    assert(existsSync(join(root, v.master)), `${r.id}.${k}: master not preserved at ${v.master}`);
    assert(createHash('sha256').update(readFileSync(join(root, v.master))).digest('hex') === v.masterSha256, `${r.id}.${k}: master changed since ingest`);
    assert(/approved/i.test(v.approval), `${r.id}.${k}: approval status`);
  }
  assert(/-[0-9a-f]{8}-sec\.webp$/.test(a.secondary.src) && exists(a.secondary.src) && exists(a.secondary.sm.src), `${r.id}: secondary files`);
  assert(a.secondary.alt && a.secondary.alt.length > 20 && a.secondary.alt !== a.alt, `${r.id}: secondary alt`);
  assert(Array.isArray(a.focus) && a.focus.every((n) => n > 0 && n < 1), `${r.id}: focal point`);
}
// 2b. Room pages: themed body, secondary image once, distinct per-room fonts, fonts and licences shipped, no rejected face-identity batch.
const fonts = { 'soca-carnival': 'bebas-neue', 'reggae-soul': 'playfair-display', urban: 'space-grotesk', country: 'cormorant-garamond', christmas: 'cinzel-decorative', 'new-year': 'cinzel-' };
const themes = readFileSync(join(root, 'css/amari-room-themes.css'), 'utf8');
for (const [room, f] of Object.entries(fonts)) {
  assert(themes.includes(`body[data-room="${room}"]`), `${room}: theme block`);
  assert(readdirSync(join(root, 'assets/fonts/amari')).some((n) => n.startsWith(f) && n.endsWith('.woff2')), `${room}: font file`);
  for (const lang of ['', 'ja/']) {
    const h = readFileSync(join(root, `amari-inniss/${lang}worlds/${room}/index.html`), 'utf8');
    assert(h.includes(`data-room="${room}"`) && h.includes('amari-room-themes.css'), `${lang}${room}: data-room / theme css`);
    const sec = cat.realms.find((x) => x.id === room).studioRoom.art.secondary.src;
    assert(h.split(sec).length === 2, `${lang}${room}: secondary image must appear exactly once`);
    assert(!/rejected|face-identity/i.test(h), `${lang}${room}: rejected batch referenced`);
  }
}
for (const n of readdirSync(join(root, 'assets/fonts/amari')).filter((x) => x.endsWith('.woff2'))) {
  assert(readdirSync(join(root, 'assets/fonts/amari')).some((l) => l.startsWith('LICENSE-') && n.startsWith(l.slice(8).replace('.txt', ''))), `licence for ${n}`);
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
