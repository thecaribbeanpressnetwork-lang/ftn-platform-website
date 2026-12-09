// Amari subscribe / smart-link / share audit (static). Run after build-amari-universe + build-amari-i18n.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rd = (f) => readFileSync(resolve(root, f), 'utf8');
const vids = JSON.parse(rd('assets/amari-inniss/videos.json'));
const MAIN = 'UCChy7ZcLtsPhjUfJ7wPgPMA', JA = 'UCHLXv6BQNgSlJnEyj7zkm2w';
const bad = [];
const must = (c, m) => { if (!c) bad.push(m); };
must(vids.channels.main.subscribeUrl === `https://www.youtube.com/channel/${MAIN}?sub_confirmation=1`, 'main subscribe URL is not the founder-supplied one');
must(vids.channels.ja.subscribeUrl === `https://www.youtube.com/channel/${JA}?sub_confirmation=1`, 'ja subscribe URL mismatch');
const pages = ['', 'videos/', 'music/', 'music/right-dey/', 'subscribe/', 'watch/right-dey/', 'watch/right-dey-visualizer/', 'worlds/'];
for (const lang of ['en', 'ja']) {
  const base = lang === 'ja' ? 'amari-inniss/ja/' : 'amari-inniss/';
  const prim = lang === 'ja' ? JA : MAIN, sec = lang === 'ja' ? MAIN : JA;
  for (const p of pages) {
    const f = base + p + 'index.html'; if (!existsSync(resolve(root, f))) { bad.push(`${f} missing`); continue; }
    const h = rd(f);
    if (['', 'videos/', 'music/', 'subscribe/', 'watch/right-dey/'].includes(p) || p === 'music/right-dey/') {
      const firstBtn = /class="u-sub-cta__btn" href="([^"]+)"/.exec(h);
      must(firstBtn && firstBtn[1].includes(prim) && firstBtn[1].endsWith('sub_confirmation=1'), `${f}: first subscribe button is not the ${lang} primary channel`);
      must(h.includes(`channel/${sec}`), `${f}: secondary channel link missing`);
    }
    must(/<footer[\s\S]*u-chan[\s\S]*<\/footer>/.test(h) || p === '' , `${f}: footer channel links missing`);
    must(!/youtube\.com\/shorts|vid--short/.test(h), `${f}: Shorts present`);
    must(!/(subscribed|you are now subscribed|automatically subscribe)/i.test(h), `${f}: copy implies automatic subscription`);
    must(/<link rel="canonical"/.test(h) && /property="og:image" content="https:/.test(h) && /property="og:title"/.test(h) && /property="og:description"/.test(h), `${f}: share metadata incomplete`);
  }
}
// Share bars: native (progressive), copy, WhatsApp
for (const p of ['videos/', 'music/', 'music/right-dey/', 'watch/right-dey/', '']) { const h = rd('amari-inniss/' + p + 'index.html'); must(/data-share="copy"/.test(h) && /https:\/\/wa\.me\/\?text=/.test(h) && /data-share="native"/.test(h), `${p || 'home'}: share bar incomplete`); }
// Right Dey: official MV and the JulianspromosTV visualizer are distinct, credited, official first
const rdp = rd('amari-inniss/watch/right-dey/index.html'), rvp = rd('amari-inniss/watch/right-dey-visualizer/index.html');
must(/data-yt="SxQRqSXqAdg"/.test(rdp) && !/data-yt="bjLs4UdFrT4"/.test(rdp), 'Right Dey page must embed only the official MV');
must(/data-yt="bjLs4UdFrT4"/.test(rvp) && /JulianspromosTV/.test(rvp) && /not the official music video/.test(rvp), 'visualizer page must credit JulianspromosTV and say it is not the official MV');
must(/watch\?v=bjLs4UdFrT4/.test(rdp), 'Right Dey page lacks Watch on JulianspromosTV link');
// No autoplay: no iframe in HTML before a click; JS only sets autoplay after the click handler
for (const f of ['amari-inniss/watch/right-dey/index.html', 'amari-inniss/videos/index.html']) must(!/<iframe[^>]*youtube/i.test(rd(f)), `${f}: YouTube iframe present before click`);
// Entrance stays clean: no subscribe CTA inside the gate
const idx = rd('amari-inniss/index.html'); const gate = /<div class="gate" id="amariGate"[\s\S]*?<button[^>]*id="gateEnter"[\s\S]*?<\/button>/.exec(idx);
must(gate && !/subscribe|youtube/i.test(gate[0]), 'entrance gate must not contain a subscription CTA');
must((idx.match(/id="gateEnter"/g) || []).length === 1, 'ENTER AMARI must be the single gate CTA');
// Registry integrity: every related id exists
const ids = new Set([...vids.videos, ...vids.japan, ...vids.shared].map((v) => v.id));
for (const m of rd('amari-inniss/videos/index.html').matchAll(/data-rel="([^"]*)"/g)) for (const id of m[1].split(',').filter(Boolean)) must(ids.has(id), `related id ${id} not in registry`);
// Sitemap lists the new smart links
const sm = rd('sitemap.xml'); for (const p of ['subscribe/', 'watch/right-dey/', 'watch/right-dey-visualizer/']) must(sm.includes(`/amari-inniss/${p}`) && sm.includes(`/amari-inniss/ja/${p}`), `sitemap missing ${p}`);
// Analytics: only non-personal keys
const an = rd('js/analytics.js'); must(/'subscribe_click'/.test(an) && /'campaign'/.test(an), 'analytics allow-list lacks subscribe_click/campaign');
must(!/cookie|localStorage|sessionStorage|fingerprint/i.test(rd('js/amari-subscribe.js')), 'amari-subscribe.js must not use cookies/storage');
// Promo assets
for (const f of ['main-youtube-subscribe', 'japan-youtube-subscribe', 'right-dey-music-video', 'enter-amari-website']) for (const k of ['standard', 'transparent']) must(existsSync(resolve(root, `promo/amari-inniss/qr/${f}-${k}.png`)), `QR ${f}-${k}.png missing`);
if (bad.length) { console.error('Amari subscribe audit FAILED:\n- ' + bad.join('\n- ')); process.exit(1); }
console.log('Amari subscribe audit passed: EN/JA primary channels, footer, share bars, Right Dey MV vs JulianspromosTV visualizer, no autoplay, clean entrance, smart links in sitemap, QR assets.');
