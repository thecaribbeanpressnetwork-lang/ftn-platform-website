// Amari EN/JA localization build. Run AFTER scripts/build-amari-universe.mjs:
//   node scripts/build-amari-universe.mjs && node scripts/build-amari-i18n.mjs [--strict] [--report]
// - Adds lang, canonical, hreflang and the EN | 日本語 switch to every English Amari page (in place, idempotent).
// - Writes the Japanese pages to /amari-inniss/ja/... from the shared translation registry
//   assets/amari-inniss/i18n/ja.json ({ strings: {english: japanese}, keep: [strings that stay as written] }).
// - Reports every visible string with no Japanese entry. --strict exits non-zero if any are missing.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative, join } from 'node:path';
import { swapMarkers, jaKeep } from './amari-subscribe.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://ftnplatform.org';
const reg = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/i18n/ja.json'), 'utf8'));
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const dict = new Map(Object.entries(reg.strings).map(([k, v]) => [norm(k), v]));
const keep = new Set((reg.keep || []).map(norm));
const letters = /[A-Za-z]{2}/;
const skipRe = /^(https?:\/\/|mailto:|[\w.+-]+@[\w.-]+$|[\d\s:.,/|·&;#+%$-]+$)/;
// Names, titles and YouTube titles stay as written: catalogue titles and verified video titles are proper nouns.
const cat = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/catalogue.json'), 'utf8'));
const vids = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/videos.json'), 'utf8'));
for (const t of [...cat.tracks, ...cat.featured, ...cat.studio]) keep.add(norm(esc(t.title)));
for (const k of jaKeep()) keep.add(norm(k));
for (const v of [...vids.videos, ...vids.japan, ...vids.shared]) keep.add(norm(esc(v.title)));
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
const missing = new Map();
const note = (kind, s, f) => { const k = kind + '\u0000' + s; if (!missing.has(k)) missing.set(k, new Set()); missing.get(k).add(f); };

function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n); const st = statSync(p);
    if (st.isDirectory()) { if (n === 'ja') continue; walk(p, out); } else if (n === 'index.html') out.push(p);
  }
  return out;
}
const enFiles = walk(resolve(root, 'amari-inniss'));
const urlOf = (file, ja) => { let rel = '/' + relative(root, dirname(file)).replace(/\\/g, '/') + '/'; rel = rel.replace('/amari-inniss/', ja ? '/amari-inniss/ja/' : '/amari-inniss/'); return rel; };
const enUrl = (file) => urlOf(file, false), jaUrl = (file) => urlOf(file, true);

const sw = (file, lang, gate) => `<span class="langsw${gate ? ' langsw--gate' : ''}" role="group" aria-label="${lang === 'ja' ? '言語' : 'Language'}"><a class="langsw__a" href="${enUrl(file)}" hreflang="en" lang="en" data-lang="en"${lang === 'en' ? ' aria-current="true"' : ''}>EN</a><span class="langsw__sep" aria-hidden="true">|</span><a class="langsw__a" href="${jaUrl(file)}" hreflang="ja" lang="ja" data-lang="ja"${lang === 'ja' ? ' aria-current="true"' : ''}>日本語</a></span>`;
const swRe = /<span class="langsw( langsw--gate)?"[^>]*>[\s\S]*?<\/a><\/span>/g;
const headBlock = (file, lang) => `<!-- i18n:start -->
<link rel="alternate" hreflang="en" href="${SITE}${enUrl(file)}"><link rel="alternate" hreflang="ja" href="${SITE}${jaUrl(file)}"><link rel="alternate" hreflang="x-default" href="${SITE}${enUrl(file)}">
<meta property="og:locale" content="${lang === 'ja' ? 'ja_JP' : 'en_US'}"><meta property="og:locale:alternate" content="${lang === 'ja' ? 'en_US' : 'ja_JP'}">
<script src="/js/amari-lang.js?v=20261209.1"></script>
<!-- i18n:end -->`;

function common(html, file, lang) {
  html = html.replace(/<!-- i18n:start -->[\s\S]*?<!-- i18n:end -->\n?/, '');
  html = html.replace(swRe, (m, g) => sw(file, lang, !!g));
  html = html.replace(/<html lang="[^"]*"/, `<html lang="${lang}"`);
  const url = SITE + (lang === 'ja' ? jaUrl(file) : enUrl(file));
  html = html.replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`);
  html = html.replace(/(<meta property="og:url" content=")[^"]*(")/, `$1${url}$2`);
  return html.replace('</head>', headBlock(file, lang) + '\n</head>');
}

const MASK = /<(script|style)\b[\s\S]*?<\/\1>/g;
function translate(html, file) {
  const stash = []; html = html.replace(MASK, (m) => { stash.push(m); return `\u0001${stash.length - 1}\u0001`; });
  const lookup = (k) => {
    if (!letters.test(k) || skipRe.test(k) || keep.has(k)) return k;
    if (dict.has(k)) return dict.get(k);
    let m;
    if ((m = /^Play: (.+)$/.exec(k))) { const r = lookup(m[1]); return r == null ? null : `再生: ${r}`; }
    if ((m = /^Cover art for (.+)$/.exec(k))) { const r = lookup(m[1]); return r == null ? null : `${r} のカバーアート`; }
    if ((m = /^Listen to (.+)$/.exec(k))) { const r = lookup(m[1]); return r == null ? null : `${r} を聴く`; }
    if ((m = /^(.+) \| Amari Inniss$/.exec(k))) { const r = lookup(m[1]); return r == null ? null : `${r} | Amari Inniss`; }
    if ((m = /^Track (\d+) of (\d+) on my debut album, Doh Study Me\. Study De Music\.$/.exec(k))) return `デビューアルバム『Doh Study Me. Study De Music.』の${m[1]}曲目（全${m[2]}曲）`;
    if ((m = /^(.+) by Amari Inniss: (.+?)\. (.+)$/.exec(k))) { const g = lookup(m[2]), i = lookup(m[3]); return g == null || i == null ? null : `Amari Inniss「${m[1]}」${g}。${i}`; }
    if ((m = /^Posted by (.+)$/.exec(k))) return `投稿: ${m[1]}`;
    if ((m = /^(.+) ·$/.exec(k))) { const r = lookup(m[1]); return r == null ? null : `${r} ·`; }
    if ((m = /^(: |— )(.+)$/.exec(k))) { const r = lookup(m[2]); return r == null ? null : `${m[1]}${r}`; }
    return null;
  };
  const look = (kind, raw) => {
    const k = norm(raw);
    if (!letters.test(k) || skipRe.test(k) || keep.has(k)) return null;
    const r = lookup(k);
    if (r != null && r !== k) return r;
    if (r == null) note(kind, k, file);
    return null;
  };
  // 1. blocks that contain inline markup, matched on their whole inner HTML
  html = html.replace(/<(p|li|h[1-6]|summary|dd)(\s[^>]*)?>([\s\S]*?)<\/\1>/g, (m, tag, attrs, inner) => {
    if (!inner.includes('<') || inner.includes('\u0001')) return m;
    const k = norm(inner);
    if (dict.has(k)) return `<${tag}${attrs || ''}>${dict.get(k)}</${tag}>`;
    return m;
  });
  // 2. plain text nodes
  html = html.replace(/>([^<>]+)</g, (m, t) => { const r = look('text', t); if (r == null) return m; const lead = /^\s*/.exec(t)[0], trail = /\s*$/.exec(t)[0]; return `>${lead}${r}${trail}<`; });
  // 3. attributes
  html = html.replace(/\b(alt|aria-label|title|placeholder|data-sub|data-less|data-alt)="([^"]*)"/g, (m, a, v) => { const r = look('attr:' + a, v); return r == null ? m : `${a}="${r}"`; });
  // 4. meta + <title>
  html = html.replace(/(<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content=")([^"]*)(")/g, (m, a, v, c) => { const r = look('meta', v); return r == null ? m : a + r + c; });
  html = html.replace(/<title>([^<]*)<\/title>/, (m, v) => { if (/[\u3040-\u9fff]/.test(v)) return m; const r = look('title', v); return r == null ? m : `<title>${r}</title>`; });
  // 5. same-language links
  html = html.replace(/\b(href|data-url)="\/amari-inniss\/(?!ja\/)([^"]*)"/g, '$1="/amari-inniss/ja/$2"');
  html = html.replace(/data-url="https:\/\/ftnplatform\.org\/amari-inniss\/(?!ja\/)([^"]*)"/g, 'data-url="https://ftnplatform.org/amari-inniss/ja/$1"');
  return html.replace(/\u0001(\d+)\u0001/g, (m, i) => stash[+i]);
}

for (const f of enFiles) {
  const en = common(readFileSync(f, 'utf8'), f, 'en');
  writeFileSync(f, en);
  let ja = translate(swapMarkers(common(en, f, 'ja'), 'ja'), f);
  // the switch/language links inside the nav must keep both targets as built by sw(); re-apply after link rewrite
  ja = ja.replace(swRe, (m, g) => sw(f, 'ja', !!g));
  // The Japanese home page has its own hero portrait (same Amari, Japan setting).
  ja = ja.replace(/<picture><source [^>]*night\/hero-[^>]*><img [^>]*><\/picture>/, '<picture><source media="(max-width:740px)" srcset="/assets/amari-inniss/night/hero-ja-haori-20261221-mobile.webp" width="941" height="941"><img src="/assets/amari-inniss/night/hero-ja-haori-20261221.webp" width="1920" height="1080" fetchpriority="high" decoding="async" alt="夜、障子の灯るオフィスで黒い羽織風ジャケット姿で座るAmari Inniss"></picture>');
  ja = ja.replaceAll('/night/hero-20261221.webp', '/night/hero-ja-haori-20261221.webp'); // link previews
  const out = resolve(root, '.' + jaUrl(f), 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, ja);
}
// sitemap: add JA twins
const smp = resolve(root, 'sitemap.xml');
let sm = readFileSync(smp, 'utf8');
sm = sm.replace(/\s*<!-- amari-ja:start -->[\s\S]*?<!-- amari-ja:end -->/, '');
// every English Amari page needs its own <loc> (new smart links and videos pages were not listed before)
sm = sm.replace(/\s*<!-- amari-en:start -->[\s\S]*?<!-- amari-en:end -->/, '');
const enMissing = enFiles.filter((f) => !sm.includes(`<loc>${SITE}${enUrl(f)}</loc>`));
if (enMissing.length && sm.includes('</urlset>')) sm = sm.replace('</urlset>', `<!-- amari-en:start -->\n${enMissing.map((f) => `  <url><loc>${SITE}${enUrl(f)}</loc><xhtml:link rel="alternate" hreflang="en" href="${SITE}${enUrl(f)}"/><xhtml:link rel="alternate" hreflang="ja" href="${SITE}${jaUrl(f)}"/></url>`).join('\n')}\n<!-- amari-en:end -->\n</urlset>`);
const urls = enFiles.map((f) => `  <url><loc>${SITE}${jaUrl(f)}</loc><xhtml:link rel="alternate" hreflang="en" href="${SITE}${enUrl(f)}"/><xhtml:link rel="alternate" hreflang="ja" href="${SITE}${jaUrl(f)}"/></url>`).join('\n');
if (sm.includes('</urlset>')) {
  if (!/xmlns:xhtml=/.test(sm)) sm = sm.replace('<urlset', '<urlset xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  sm = sm.replace('</urlset>', `<!-- amari-ja:start -->\n${urls}\n<!-- amari-ja:end -->\n</urlset>`);
  writeFileSync(smp, sm);
}
const list = [...missing.entries()].map(([k, v]) => { const [kind, s] = k.split('\u0000'); return { kind, s, pages: v.size }; });
console.log(`Amari i18n built: ${enFiles.length} EN pages localized, ${enFiles.length} JA pages written, ${list.length} strings without Japanese.`);
if (process.argv.includes('--report')) writeFileSync('/tmp/ja-missing.json', JSON.stringify(list, null, 0));
if (process.argv.includes('--strict') && list.length) process.exit(1);
