// Static audit for the Amari entrance, My Videos and EN/JA work. No browser needed.
//   node tests/amari-videos-i18n-audit.mjs
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join, relative } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (p) => readFileSync(resolve(root, p), 'utf8');
const fails = []; const ok = (c, m) => { if (!c) fails.push(m); };
const cat = JSON.parse(rd('assets/amari-inniss/catalogue.json'));
const vids = JSON.parse(rd('assets/amari-inniss/videos.json'));
const ja = JSON.parse(rd('assets/amari-inniss/i18n/ja.json'));

// 1. Entrance: ENTER AMARI is the only CTA
const home = rd('amari-inniss/index.html'), homeJa = rd('amari-inniss/ja/index.html');
for (const [n, h] of [['en', home], ['ja', homeJa]]) {
  ok(!/gateSkip|gate__skip|Skip &amp; go to the site|サイトへ/.test(h), `${n} home still has a Skip button`);
  ok((h.match(/<button[^>]*class="gate__enter"/g) || []).length === 1, `${n} gate must have exactly one Enter button`);
  ok(/id="gateEnter"[^>]*>Enter Amari</.test(h), `${n} ENTER AMARI label must stay untranslated`);
  ok(h.includes('Doh study Me. Study de music.'), `${n} tagline missing or altered`);
}
ok(!/gateSkip|Escape/.test(rd('js/amari-gate.js')), 'gate JS still handles Skip/Escape');

// 2. Video registry
const ids = [...vids.videos, ...vids.japan, ...vids.shared].map((v) => v.id);
ok(ids.every((i) => /^[\w-]{11}$/.test(i)), 'a video id is not 11 characters');
ok(new Set(ids).size === ids.length, 'duplicate video id');
ok(vids.featured.every((i) => ids.includes(i)), 'featured id not in registry');
const vpage = rd('amari-inniss/videos/index.html'), vpageJa = rd('amari-inniss/ja/videos/index.html');
for (const i of ids) { ok(vpage.includes(`data-yt="${i}"`), `EN videos page missing ${i}`); ok(vpageJa.includes(`data-yt="${i}"`), `JA videos page missing ${i}`); }
ok(!/<iframe[^>]*youtube/.test(vpage), 'videos page must not embed any YouTube iframe before a click');
ok(/Watch on YouTube/.test(vpage) && /YouTubeで見る/.test(vpageJa), 'Watch on YouTube fallback missing');

// 3. Japanese coverage
const en = (s) => s.replace(/&/g, '&amp;');
const homeText = homeJa;
const notes = cat.studio.filter((t) => t.studioNote);
ok(notes.length === 33, `expected 33 studio notes, found ${notes.length}`);
for (const t of notes.filter(t=>t.status!=='archived')) { const j = ja.strings[t.studioNote] || ja.strings[en(t.studioNote)]; ok(j && homeText.includes(j), `JA note missing for ${t.id}`); }
for (const r of cat.realms) { const j = ja.strings[r.voice] || ja.strings[en(r.voice)]; ok(j && rd(`amari-inniss/ja/worlds/${r.id}/index.html`).includes(j), `JA room description missing for ${r.id}`); }
ok(cat.realms.length === 6, 'expected six studio environments');

// 4. hreflang reciprocity + lang + canonical on every page
const walk = (d, o = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p, o); else if (n === 'index.html') o.push(p); } return o; };
const all = walk(resolve(root, 'amari-inniss'));
const enPages = all.filter((f) => !relative(resolve(root, 'amari-inniss'), f).startsWith('ja'));
const jaPages = all.filter((f) => relative(resolve(root, 'amari-inniss'), f).startsWith('ja'));
ok(enPages.length === jaPages.length && enPages.length > 0, `EN/JA page count mismatch ${enPages.length}/${jaPages.length}`);
for (const f of all) {
  const h = readFileSync(f, 'utf8'); const isJa = jaPages.includes(f); const rel = '/' + relative(root, dirname(f)).replace(/\\/g, '/') + '/';
  ok(h.includes(`<html lang="${isJa ? 'ja' : 'en'}"`), `${rel} wrong html lang`);
  ok(h.includes(`<link rel="canonical" href="https://ftnplatform.org${rel}">`), `${rel} canonical wrong`);
  ok(/hreflang="en"/.test(h) && /hreflang="ja"/.test(h) && /hreflang="x-default"/.test(h), `${rel} hreflang set incomplete`);
  ok(/class="langsw/.test(h), `${rel} has no EN | 日本語 switch`);
  if (isJa) ok(!/href="\/amari-inniss\/(?!ja\/)[^"]*"/.test(h.replace(/<link rel="alternate"[^>]*>/g, '').replace(/<a class="langsw__a"[^>]*>/g, '')), `${rel} links back to English pages`);
}
// 5. Studio assets from the baseline are untouched
for (const t of cat.studio) ok(!t.art || existsSync(resolve(root, '.' + t.art)), `missing studio cover ${t.art}`);
for (const r of cat.realms) ok(existsSync(resolve(root, '.' + r.studioRoom.image)), `missing room image ${r.studioRoom.image}`);

if (fails.length) { console.error(fails.map((f) => ' - ' + f).join('\n')); process.exit(1); }
console.log(`Amari videos/i18n audit passed: ${enPages.length} EN + ${jaPages.length} JA pages, ${ids.length} video IDs, ${notes.length} notes, ${cat.realms.length} rooms.`);

// Final production amendment (2026-12-09): full-length content only, Right Dey MV first.
{
  const bad = [];
  if (vids.shorts) bad.push('videos.json still has shorts');
  if (vids.featured[0] !== 'SxQRqSXqAdg') bad.push('Right Dey MV is not the first featured video');
  if (!vids.shared.some((v) => v.id === 'bjLs4UdFrT4' && /JulianspromosTV/.test(v.credit || ''))) bad.push('JulianspromosTV visualizer/credit missing');
  for (const f of ['amari-inniss/videos/index.html', 'amari-inniss/ja/videos/index.html']) {
    const h = readFileSync(resolve(root, f), 'utf8');
    if (/youtube\.com\/shorts|vid--short|shortsGrid|id="shorts"/i.test(h)) bad.push(`${f} still renders Shorts`);
    if (!/data-yt="SxQRqSXqAdg"/.test(h)) bad.push(`${f} lacks Right Dey MV`);
    if (!/data-yt="bjLs4UdFrT4"/.test(h)) bad.push(`${f} lacks JulianspromosTV visualizer`);
  }
  if (bad.length) { console.error('Amendment audit failed:\n- ' + bad.join('\n- ')); process.exit(1); }
  console.log('Amendment audit passed: no Shorts, Right Dey MV featured first, JulianspromosTV credited.');
}
