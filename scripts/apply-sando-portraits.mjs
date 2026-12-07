// Hand-run generator (no dependencies). Puts cleared council portraits into the /sando/ pages.
// usage: node scripts/apply-sando-portraits.mjs <photo-manifest.json>
// Only members with clearedForPublication=true AND existing sando/assets/people/<slug>-240.webp are applied.
import fs from 'node:fs';
const manifest = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).members.filter(m => m.clearedForPublication);
const esc = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const done = [];
for (const f of fs.readdirSync('sando').filter(f => f.endsWith('.html'))) {
  let s = fs.readFileSync('sando/' + f, 'utf8'); const o = s;
  for (const m of manifest) {
    if (!fs.existsSync(`sando/assets/people/${m.slug}-240.webp`)) continue;
    const img = `<img class="portrait" data-portrait="${m.slug}" src="assets/people/${m.slug}-240.webp" srcset="assets/people/${m.slug}-240.webp 240w${fs.existsSync(`sando/assets/people/${m.slug}-480.webp`) ? `, assets/people/${m.slug}-480.webp 480w` : ''}" sizes="96px" width="240" height="240" alt="${esc(m.name)}" loading="lazy">`;
    const re = new RegExp(`<span class="initial" aria-hidden="true">[^<]*</span>(?=(?:(?!<span class="initial"|</article>).){0,420}?${m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gs');
    s = s.replace(re, img);
  }
  if (s !== o) { fs.writeFileSync('sando/' + f, s); done.push(f); }
}
// credits section (idempotent via markers)
let c = fs.readFileSync('sando/credits.html', 'utf8');
c = c.replace(/<!--portraits-->.*?<!--\/portraits-->/s, '');
const rows = manifest.filter(m => fs.existsSync(`sando/assets/people/${m.slug}-240.webp`));
if (rows.length) c = c.replace('</main>', `<!--portraits--><section class="section"><div class="wrap"><h2>Council portraits</h2><ul>${rows.map(m => `<li>${esc(m.name)}: ${esc(m.photographer || 'photographer not stated')}, ${esc(m.sourceName || m.sourceUrl || 'source recorded in the FTN handoff manifest')}. Publication status: ${esc(m.publicationPermission)}.</li>`).join('')}</ul></div></section><!--/portraits--></main>`);
fs.writeFileSync('sando/credits.html', c);
console.log('portraits applied to', done.length, 'pages;', rows.length, 'members');
