#!/usr/bin/env node
// Embeds the Sando Connect review build (produced by ftn-platform's
// tools/stage-sando-review.mjs) under /sando/connect/ and /sando/mayor/ so one
// ftnplatform.org link serves the whole San Fernando experience.
// Usage: node scripts/embed-sando-connect.mjs <stage-dir>
// Generated output: never hand-edit sando/connect/ or sando/mayor/ - rerun this.
import fs from 'node:fs';
import path from 'node:path';

const stage = path.resolve(process.argv[2] || '');
if (!stage || !fs.existsSync(path.join(stage, 'index.html')) || !fs.existsSync(path.join(stage, 'app', 'index.html'))) {
  console.error('Usage: embed-sando-connect.mjs <stage-dir containing index.html and app/>');
  process.exit(1);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const connect = path.join(root, 'sando', 'connect');
const mayor = path.join(root, 'sando', 'mayor');
fs.rmSync(connect, { recursive: true, force: true });
fs.rmSync(mayor, { recursive: true, force: true });
fs.cpSync(path.join(stage, 'app'), connect, { recursive: true });
fs.mkdirSync(mayor, { recursive: true });
for (const e of fs.readdirSync(stage, { withFileTypes: true })) {
  if (e.name === 'app' || e.name === '_headers' || e.name === '_redirects') continue;
  fs.cpSync(path.join(stage, e.name), path.join(mayor, e.name), { recursive: true });
}

let n = 0;
function patch(file, from, to) {
  const s = fs.readFileSync(file, 'utf8');
  if (!s.includes(from)) { console.error(`MISSING in ${file}: ${from}`); process.exitCode = 1; return; }
  fs.writeFileSync(file, s.split(from).join(to)); n++;
}
patch(path.join(mayor, 'index.html'), 'href="/app/"', 'href="/sando/connect/"');
// Council portraits already live at /sando/assets/people/ (city review site); reuse them, never duplicate.
patch(path.join(mayor, 'index.html'), 'name="sando-portrait-base" content="assets/people/"', 'name="sando-portrait-base" content="/sando/assets/people/"');
fs.rmSync(path.join(mayor, 'assets', 'people'), { recursive: true, force: true });
patch(path.join(connect, 'index.html'), 'href="/"', 'href="/sando/mayor/"');
patch(path.join(connect, 'config.js'), 'new URL("/app/", location.origin)', 'new URL("/sando/connect/", location.origin)');
const PAGES = 'https://sando-mayor-review.ftn-platform.pages.dev';
const rewriteOrigin = (file, pairs) => {
  let t = fs.readFileSync(file, 'utf8');
  for (const [from, to] of pairs) t = t.split(from).join(to);
  fs.writeFileSync(file, t); n++;
};
// Absolute metadata URLs must point at the apex FTN origin, not the review fallback host.
rewriteOrigin(path.join(connect, 'index.html'), [[PAGES + '/app/', 'https://ftnplatform.org/sando/connect/']]);
rewriteOrigin(path.join(mayor, 'index.html'), [[PAGES + '/', 'https://ftnplatform.org/sando/mayor/']]);
// Independent review until formal municipal approval: keep both out of search indexes.
for (const f of [path.join(connect, 'index.html'), path.join(mayor, 'index.html')]) {
  const t = fs.readFileSync(f, 'utf8');
  if (!/name="robots"/.test(t)) fs.writeFileSync(f, t.replace('<head>', '<head>\n  <meta name="robots" content="noindex, nofollow" />'));
}
// The Mayor's executive dashboard is not a public citizen service: no public page links to it.
fs.writeFileSync(path.join(connect, 'index.html'), fs.readFileSync(path.join(connect, 'index.html'), 'utf8').replace(/\s*<a class="mayor-entry" href="\/sando\/mayor\/">[\s\S]*?<\/a>\n/, '\n'));
console.log(`embedded: ${n} patches; connect=${fs.readdirSync(connect).length} entries, mayor=${fs.readdirSync(mayor).length} entries`);

// Sando Connect modernization overlay (consent page, Back handling, Sando Pulse, municipal
// statistics registry). These files are FTN-site-specific and must survive a re-embed of the
// upstream Community Connect app, so they are re-applied last. Edit the overlay copies, not
// only sando/connect/, or the next embed will revert the change.
{
  const overlay = path.join(path.dirname(new URL(import.meta.url).pathname), 'sando-connect-overlay');
  const copyDir = (from, to) => {
    fs.mkdirSync(to, { recursive: true });
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name), b = path.join(to, e.name); // *.html overlays are stored as *.html.overlay so link audits do not scan them
      e.isDirectory() ? copyDir(a, b) : fs.copyFileSync(a, e.name.endsWith('.overlay') ? b.slice(0, -'.overlay'.length) : b);
    }
  };
  if (fs.existsSync(overlay)) copyDir(overlay, connect);
}
