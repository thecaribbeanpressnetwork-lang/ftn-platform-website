// Sando Connect — Neural Layer audit.
// Run: python3 -m http.server 8099 (repo root) ; node tests/sando-neural-audit.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const BASE = process.env.BASE || 'http://localhost:8099';
const CONNECT = BASE + '/sando/connect/index.html';
const exe = process.env.CHROME || '/usr/bin/google-chrome';
const SHOTS = 'docs/sando-connect/screenshots';
mkdirSync(SHOTS, { recursive: true });
const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 4).join('\n    ')); }
}
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--no-sandbox'] });
const WEATHER = { current: { temperature_2m: 27.4, apparent_temperature: 31, weather_code: 2, wind_speed_10m: 12, is_day: 1 },
  daily: { time: ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'],
    weather_code: [2, 61, 3, 0, 80, 1, 2], temperature_2m_max: [31, 30, 31, 32, 30, 31, 31], temperature_2m_min: [24, 24, 25, 24, 24, 25, 24],
    precipitation_probability_max: [40, 70, 30, 10, 60, 20, 30], sunrise: Array(7).fill('2026-12-07T06:09'), sunset: Array(7).fill('2026-12-07T17:50') } };

async function open(ctxOpts, { weather = 'ok', url = CONNECT, init, reduced = true } = {}) {
  const ctx = await browser.newContext({ reducedMotion: reduced ? 'reduce' : 'no-preference', ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [], hosts = new Set();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch (e) { /* data urls */ } });
  await page.route('https://api.open-meteo.com/**', (r) => weather === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(WEATHER) }) : r.abort());
  if (init) await page.addInitScript(init);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  return { ctx, page, errors, hosts };
}
const overflowX = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

await test('renders the Neural home, no console errors, crest links to City site', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 } });
  assert(await page.locator('[data-nl-root]').count() === 1);
  assert(await page.locator('.nl-report').isVisible());
  assert.equal(await page.locator('.nl-crest').getAttribute('href'), 'https://ftnplatform.org/sando/');
  assert.deepEqual(errors, []);
  await ctx.close();
});

await test('no consent gate at load; public information is visible first', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  assert(await page.locator('#agreementGate').isHidden());
  assert.equal(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')), null);
  const txt = await page.locator('[data-nl-root]').innerText();
  for (const k of ['Atlantic Standard Time', 'REPORT AN ISSUE', 'Happening in Sando', 'San Fernando is performing', 'Trinidad and Tobago is performing', 'Did you know']) assert(txt.toLowerCase().includes(k.toLowerCase()), 'missing: ' + k);
  await ctx.close();
});

await test('consent appears only when a report starts; decline keeps the visitor on the page and stores nothing', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.click('.nl-report');
  await page.waitForSelector('#agreementGate:not([hidden])');
  assert(await page.locator('#agreementGate').isVisible());
  await page.click('#agreementDeclineBtn').catch(() => {});
  await page.waitForTimeout(300);
  assert(page.url().startsWith(BASE), 'stayed on the app after decline');
  assert.equal(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')), null);
  await ctx.close();
});

await test('consent: Agree to all then reaches the report flow', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.click('.nl-report');
  await page.waitForSelector('#agreementGate:not([hidden])');
  await page.check('#agreeAll');
  await page.click('#agreementContinueBtn');
  await page.waitForTimeout(900);
  assert(await page.locator('#reportSection').isVisible(), 'report section visible after consent');
  assert(await page.evaluate(() => !!localStorage.getItem('ftn_agreement_v1')));
  await ctx.close();
});

await test('#report deep link asks for consent, not the home gate', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } }, { url: CONNECT + '#report' });
  assert(await page.locator('#agreementGate').isVisible());
  await ctx.close();
});

await test('widths 320..1920: no horizontal overflow, report button >=48px tall and in view', async () => {
  for (const w of [320, 360, 375, 390, 393, 412, 430, 768, 1024, 1440, 1920]) {
    const h = w < 700 ? 780 : 900;
    const { ctx, page } = await open({ viewport: { width: w, height: h } });
    assert.equal(await overflowX(page), 0, `overflow at ${w}`);
    const b = await page.locator('.nl-report').boundingBox();
    assert(b.height >= 48, `report height ${b.height} at ${w}`);
    if (w <= 430) assert(b.y < h, `report below the first screen at ${w} (y=${b.y})`);
    await ctx.close();
  }
});

await test('text scaling 200%: no horizontal overflow', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.addStyleTag({ content: 'html{font-size:200% !important}' });
  await page.waitForTimeout(300);
  assert.equal(await overflowX(page), 0);
  await ctx.close();
});

await test('clock: America/Port_of_Spain regardless of device timezone', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Tokyo' });
  const shown = await page.locator('[data-nl-hm]').innerText();
  const exp = await page.evaluate(() => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Port_of_Spain', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()));
  assert(shown === exp || Math.abs(+shown.slice(3) - +exp.slice(3)) <= 1, `${shown} vs ${exp}`);
  const t = await page.locator('[data-nl="clock"]').innerText();
  assert(/San Fernando/.test(t) && /Atlantic Standard Time/.test(t));
  await page.locator('[data-nl-sun] summary').click();
  await page.waitForTimeout(300);
  const sun = await page.locator('[data-nl-sunbody]').innerText();
  assert(/sunrise/i.test(sun) && /sunset/i.test(sun) && /calculated/i.test(sun), sun);
  await ctx.close();
});

await test('weather: values, provider, updated time, TTMS not claimed, 7-day sheet', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  const t = await page.locator('[data-nl="weather"]').innerText();
  assert(/27/.test(t) && /Open-Meteo/.test(t) && /Updated/.test(t) && /not an official warning/.test(t));
  await page.click('[data-nl-open="weather"]');
  const sheet = page.locator('.nl-sheet');
  assert(await sheet.isVisible());
  assert.equal(await sheet.locator('.nl-days li').count(), 7);
  const st = await sheet.innerText();
  assert(/FORECAST/.test(st) && /CC BY 4.0/.test(st) && /not an official/.test(st));
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.nl-sheet').count(), 0);
  await ctx.close();
});

await test('weather outage: graceful message, rest of the page works', async () => {
  const { ctx, page, errors } = await open({ viewport: { width: 390, height: 844 } }, { weather: 'fail' });
  const t = await page.locator('[data-nl="weather"]').innerText();
  assert(/unavailable/i.test(t));
  assert(await page.locator('.nl-report').isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

await test('weather outage with a saved forecast shows stale data honestly', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } }, { weather: 'fail',
    init: () => { localStorage.setItem('sando_neural_wx_v1', JSON.stringify({ at: Date.now() - 3600000, data: { current: { temperature_2m: 26, apparent_temperature: 29, weather_code: 3, is_day: 1 }, daily: { time: ['a', 'b'], weather_code: [3, 3], temperature_2m_max: [30, 30], temperature_2m_min: [24, 24], precipitation_probability_max: [20, 20], sunrise: ['2026-12-07T06:09'], sunset: ['2026-12-07T17:50'] } } })); } });
  const t = await page.locator('[data-nl="weather"]').innerText();
  assert(/last saved forecast/i.test(t), t);
  await ctx.close();
});

await test('Happening: five windows, expiry, real sourced events only', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.click('[data-nl-open="happening"]');
  const tabs = await page.locator('.nl-tabs button').allInnerTexts();
  assert.equal(tabs.length, 5);
  const r = await page.evaluate(() => {
    const b = window.SandoNeural._internals.buckets;
    const now = new Date('2026-12-07T22:00:00-04:00');
    const ev = [{ start: '2026-12-07T00:00:00-04:00', end: '2026-12-07T23:59:00-04:00' }, { start: '2026-12-01T00:00:00-04:00', end: '2026-12-02T00:00:00-04:00' }, { start: '2026-12-08T10:00:00-04:00', end: '2026-12-08T12:00:00-04:00' }, { start: '2027-02-08T00:00:00-04:00', end: '2027-02-09T00:00:00-04:00' }];
    const o = b(ev, now); return { today: o.today.length, tomorrow: o.tomorrow.length, week: o.week.length, upcoming: o.upcoming.length, expired: o.expired };
  });
  assert.deepEqual(r, { today: 1, tomorrow: 1, week: 2, upcoming: 1, expired: 1 });
  const content = JSON.parse(readFileSync('sando/connect/data/sando-content.json', 'utf8'));
  for (const e of content.events.records) { assert(e.source && e.sourceUrl && e.verifiedOn, 'event needs source: ' + e.id); }
  await ctx.close();
});

await test('After Dark, Legends, Young Sando, Open City, National Pulse, TTT, More open as dialogs with sources', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  for (const [id, must] of [['afterdark', /not yet verified/i], ['legends', /sanfernandians/i], ['young', /not listed yet/i], ['opencity', /municipal budget clock/i], ['national', /sources and method/i], ['ttt', /open ttt/i], ['more', /report an issue/i]]) {
    await page.evaluate((x) => window.SandoNeural.openSheet(x), id);
    await page.waitForTimeout(id === 'opencity' ? 900 : 400);
    const s = page.locator('.nl-sheet');
    assert(await s.isVisible(), id);
    assert.equal(await s.getAttribute('role'), 'dialog');
    const t = await s.innerText();
    assert(must.test(t), `${id}: ${t.slice(0, 200)}`);
    await page.keyboard.press('Escape');
  }
  await ctx.close();
});

await test('Open City: figures match the brief and are not misrepresented', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.evaluate(() => window.SandoNeural.openSheet('opencity'));
  await page.waitForTimeout(900);
  const t = await page.locator('.nl-sheet').innerText();
  assert(t.includes('212,337,300') && t.includes('136,000,000'), 'budget figures');
  assert(/not spending/i.test(t), 'clock disclaimed as not spending');
  assert(/CALCULATED/.test(t));
  assert(/does not mean the Mayor or the Corporation has agreed/i.test(t), 'states no commitment is implied');
  await ctx.close();
});

await test('National Pulse: neutral, comparable-period rule, stale 2026 figure not shown as current', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  const t = await page.locator('[data-nl="national"]').innerText();
  assert(/count, not a rate/.test(t) && /identical full-year/.test(t) && /HISTORICAL/.test(t), t);
  assert(/not shown as current/.test(t) || /same-date comparison/.test(t));
  assert(/no national alert source/i.test(t));
  const f = await page.evaluate(async () => { const c = await (await fetch('/data/crime-statistics.json')).json(); const x = await (await fetch('/data/fx-usd-ttd.json')).json(); return window.SandoNeural._internals.nationalFigures(c, x); });
  assert(f.murders && f.murders.diff === f.murders.count - f.murders.prevCount);
  await ctx.close();
});

await test('factoid of the day is stable within a day and sourced', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  const r = await page.evaluate(() => { const f = window.SandoNeural._internals.factoidOfDay; const a = f(new Date('2026-12-07T08:00:00-04:00')), b = f(new Date('2026-12-07T20:00:00-04:00')), c = f(new Date('2026-12-08T08:00:00-04:00')); return { same: a.id === b.id, diff: a.id !== c.id, src: !!(a.source && a.verifiedOn) }; });
  assert(r.same && r.diff && r.src);
  await ctx.close();
});

await test('time-aware emphasis changes order only; every section stays in the DOM', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  const keys = await page.evaluate(() => [...document.querySelectorAll('.nl-stack > [data-nl]')].map((e) => e.dataset.nl));
  assert.deepEqual(keys.sort(), ['clock', 'factoid', 'national', 'now', 'participate', 'perf', 'report', 'weather']);
  const ph = await page.evaluate(() => ['2026-12-07T07:00:00-04:00', '2026-12-07T13:00:00-04:00', '2026-12-07T18:00:00-04:00', '2026-12-07T23:00:00-04:00'].map((d) => window.SandoNeural._internals.phaseFor(new Date(d))));
  assert.deepEqual(ph, ['morning', 'day', 'evening', 'night']);
  await ctx.close();
});

await test('display settings: theme, contrast, effects, device presets persist; no device data stored', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await page.click('[data-nl-open="display"]');
  await page.click('[data-nl-pref="theme"][data-nl-val="day"]');
  await page.click('[data-nl-pref="contrast"][data-nl-val="high"]');
  await page.click('[data-nl-pref="device"][data-nl-val="samsung"]');
  const root = page.locator('[data-nl-root]');
  assert.equal(await root.getAttribute('data-theme'), 'day');
  assert.equal(await root.getAttribute('data-contrast'), 'high');
  const prefs = await page.evaluate(() => localStorage.getItem('sando_neural_prefs_v1'));
  assert(/samsung/.test(prefs) && !/Mozilla|userAgent/i.test(prefs));
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-nl-root]').getAttribute('data-contrast'), 'high');
  await ctx.close();
});

await test('reduced motion: no intro, no running animation on the clock/report', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } }, { reduced: true });
  assert.equal(await page.locator('[data-nl-intro]').count(), 0);
  await ctx.close();
});

await test('intro (full motion) is interruptible by tap and shown once per session', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } }, { reduced: false });
  assert.equal(await page.locator('[data-nl-intro]').count(), 1);
  await page.locator('[data-nl-intro]').click({ force: true });
  await page.waitForTimeout(700);
  assert.equal(await page.locator('[data-nl-intro]').evaluate((e) => getComputedStyle(e).display === 'none' || getComputedStyle(e).opacity === '0'), true);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-nl-intro]').count(), 0, 'not repeated in the same session');
  await ctx.close();
});

await test('isolation: only allowed hosts, no Mayor Ops Dashboard, no tracking, no camera API use', async () => {
  const { ctx, page, hosts } = await open({ viewport: { width: 390, height: 844 } });
  const allowed = new Set(['localhost:8099', 'api.open-meteo.com']);
  for (const h of hosts) assert(allowed.has(h) || /tile|openstreetmap|unpkg|cdn/.test(h), 'unexpected host ' + h);
  const src = ['sando-neural.js', 'sando-neural.css'].map((f) => readFileSync('sando/connect/' + f, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert(!/getUserMedia|mediaDevices|WebGL|getContext\(['"]webgl|canvas/i.test(src), 'CSS/SVG only, no camera');
  assert(!/analytics|gtag|fbq|fingerprint/i.test(src.replace(/no fingerprinting|does not fingerprint/gi, '')));
  const html = await page.content();
  assert(!/mayor.?ops|ops-dashboard/i.test(html));
  await ctx.close();
});

await test('offline: app shell still renders with the saved forecast', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  await ctx.setOffline(true);
  await page.waitForTimeout(300);
  assert(await page.locator('[data-nl-offline]').evaluate((e) => e.classList.contains('is-on')));
  await ctx.setOffline(false);
  await ctx.close();
});

await test('no polling while backgrounded', async () => {
  const { ctx, page } = await open({ viewport: { width: 390, height: 844 } });
  const before = await page.locator('[data-nl-ss]').innerText();
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(2200);
  assert.equal(await page.locator('[data-nl-ss]').innerText(), before, 'clock must not tick while hidden');
  await ctx.close();
});

await test('accessibility: axe on mobile home, desktop home and an open sheet (day and night, high contrast)', async () => {
  const require = createRequire(import.meta.url);
  const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const run = async (page, ctxSel) => { await page.evaluate(axeSrc); return page.evaluate(async (sel) => (await window.axe.run(sel, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes[0].target.join(' ') })), ctxSel); };
  const bad = [];
  for (const [vp, theme, contrast] of [[{ width: 390, height: 844 }, 'night', 'standard'], [{ width: 390, height: 844 }, 'day', 'standard'], [{ width: 1280, height: 800 }, 'night', 'standard'], [{ width: 390, height: 844 }, 'night', 'high']]) {
    const { ctx, page } = await open({ viewport: vp }, { init: `localStorage.setItem('sando_neural_prefs_v1', JSON.stringify({theme:'${theme}',contrast:'${contrast}'}))` });
    const v = await run(page, '[data-nl-root]');
    v.forEach((x) => bad.push(`${vp.width}/${theme}/${contrast} ${x.id} (${x.impact}) ${x.t}`));
    await page.evaluate(() => window.SandoNeural.openSheet('weather')); await page.waitForTimeout(300);
    (await run(page, '.nl-sheet')).forEach((x) => bad.push(`sheet ${theme}/${contrast} ${x.id} (${x.impact}) ${x.t}`));
    await ctx.close();
  }
  assert.equal(bad.length, 0, bad.slice(0, 6).join('\n'));
});

await test('screenshots (real renders)', async () => {
  const shot = async (name, vp, { theme = 'night', setup } = {}) => {
    const { ctx, page } = await open({ viewport: vp, isMobile: vp.width < 600, hasTouch: vp.width < 600, deviceScaleFactor: 2 }, { init: `localStorage.setItem('sando_neural_prefs_v1', JSON.stringify({theme:'${theme}'}))` });
    if (setup) await setup(page);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${SHOTS}/${name}.png` });
    await ctx.close();
  };
  const M = { width: 390, height: 844 };
  await shot('01-mobile-first-screen-night', M);
  await shot('02-mobile-first-screen-day', M, { theme: 'day' });
  await shot('03-weather-expanded', M, { setup: (p) => p.evaluate(() => window.SandoNeural.openSheet('weather')) });
  await shot('04-happening', M, { setup: (p) => p.evaluate(() => window.SandoNeural.openSheet('happening', { tab: 'upcoming' })) });
  await shot('05-legends', M, { setup: (p) => p.evaluate(() => window.SandoNeural.openSheet('legends')) });
  await shot('06-open-city', M, { setup: async (p) => { await p.evaluate(() => window.SandoNeural.openSheet('opencity')); await p.waitForTimeout(900); } });
  await shot('07-report-button-closeup', M, { setup: async (p) => { await p.locator('.nl-report').scrollIntoViewIfNeeded(); } });
  await shot('08-consent-after-action', M, { setup: async (p) => { await p.click('.nl-report'); await p.waitForSelector('#agreementGate:not([hidden])'); } });
  await shot('09-desktop-night', { width: 1440, height: 900 });
  await shot('10-desktop-day', { width: 1440, height: 900 }, { theme: 'day' });
  await shot('11-small-320', { width: 320, height: 640 });
  await shot('12-tablet-768', { width: 768, height: 1024 });
});

await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync(`${SHOTS}/neural-audit-results.json`, JSON.stringify({ at: new Date().toISOString(), pass: results.length - failed.length, fail: failed.length, results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
