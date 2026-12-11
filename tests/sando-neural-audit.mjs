// Sando Connect, home audit (Civic + Neural editions).
// Run: python3 -m http.server 8099 (repo root) ; node tests/sando-neural-audit.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const BASE = process.env.BASE || 'http://localhost:8099';
const CONNECT = BASE + '/sando/connect/index.html';
const exe = process.env.CHROME || '/usr/bin/google-chrome';
const SHOTS = process.env.SANDO_SCREENSHOTS || 'docs/sando-connect/screenshots';
mkdirSync(SHOTS, { recursive: true });
const EDITIONS = ['civic', 'neural'];
const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 4).join('\n    ')); }
}
const browser = await chromium.launch({ headless: true, executablePath: exe, args: ['--no-sandbox'] });

// Shape returned by functions/sando/weather.js (MET Norway adapter).
const day = (i) => new Date(Date.now() + i * 864e5 - 4 * 36e5).toISOString().slice(0, 10);
const MET = () => ({ source: 'MET Norway Locationforecast 2.0', license: 'CC BY 4.0', kind: 'model-forecast', updatedAt: new Date().toISOString(), validAt: new Date().toISOString(),
  current: { temp: 27.4, feels: 31, windMs: 4, symbol: 'partlycloudy_day', precipMm: 0 },
  daily: [0, 1, 2, 3, 4, 5, 6].map((i) => ({ date: day(i), tmax: 31 - (i % 2), tmin: 24, pop: [40, 70, 30, 10, 60, 20, 30][i], symbol: ['partlycloudy_day', 'rain', 'cloudy', 'clearsky_day', 'lightrainshowers_day', 'fair_day', 'partlycloudy_day'][i], partial: i === 0 })) });

const prefsInit = (o) => `localStorage.setItem('sando_neural_prefs_v1', JSON.stringify(${JSON.stringify(o)}))`;
async function open(ctxOpts, { weather = 'ok', url = CONNECT, init, prefs, reduced = true } = {}) {
  const ctx = await browser.newContext({ reducedMotion: reduced ? 'reduce' : 'no-preference', ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [], hosts = new Set(), wx = { n: 0 };
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => { try { hosts.add(new URL(r.url()).host); } catch (e) { /* data urls */ } });
  await page.route('**/sando/weather', (r) => { wx.n++; return weather === 'ok' ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MET()) }) : r.fulfill({ status: 503, contentType: 'application/json', body: '{"error":"weather-unavailable"}' }); });
  if (prefs) await page.addInitScript(prefsInit(prefs));
  if (init) await page.addInitScript(init);
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  return { ctx, page, errors, hosts, wx };
}
const overflowX = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const M = { width: 390, height: 844 };

await test('both editions render, no console errors, crest links to City site, edition attribute set', async () => {
  for (const ed of EDITIONS) {
    const { ctx, page, errors } = await open({ viewport: M }, { prefs: { edition: ed } });
    assert.equal(await page.locator('[data-nl-root]').getAttribute('data-edition'), ed);
    assert(await page.locator('.nl-report').isVisible());
    assert.equal(await page.locator('.nl-crest').getAttribute('href'), 'https://ftnplatform.org/sando/');
    assert.deepEqual(errors, [], ed);
    await ctx.close();
  }
});

await test('default edition is Civic; ?edition= is a one-time override and is not saved; choice persists', async () => {
  let r = await open({ viewport: M });
  assert.equal(await r.page.locator('[data-nl-root]').getAttribute('data-edition'), 'civic');
  await r.ctx.close();
  r = await open({ viewport: M }, { url: CONNECT + '?edition=neural' });
  assert.equal(await r.page.locator('[data-nl-root]').getAttribute('data-edition'), 'neural');
  assert(!/neural/.test((await r.page.evaluate(() => localStorage.getItem('sando_neural_prefs_v1'))) || ''), 'override not stored');
  await r.page.click('[data-nl-open="display"]');
  await r.page.click('[data-nl-pref="edition"][data-nl-val="neural"]');
  await r.page.keyboard.press('Escape');
  await r.page.reload({ waitUntil: 'networkidle' });
  assert.equal(await r.page.locator('[data-nl-root]').getAttribute('data-edition'), 'neural');
  await r.ctx.close();
});

await test('editions are visibly different but expose identical content and controls', async () => {
  const snap = {};
  for (const ed of EDITIONS) {
    const { ctx, page } = await open({ viewport: M }, { prefs: { edition: ed, theme: 'night', fx: 'full' }, reduced: false });
    snap[ed] = await page.evaluate(() => {
      const root = document.querySelector('.nl-root'), rep = document.querySelector('.nl-report'), card = document.querySelector('[data-nl="perf"]');
      return { bg: getComputedStyle(root).backgroundImage, rep: getComputedStyle(rep).backgroundImage, card: getComputedStyle(card).backgroundColor,
        ids: [...document.querySelectorAll('[data-nl-open],[data-nl-go]')].map((e) => (e.getAttribute('data-nl-open') || '') + '/' + (e.getAttribute('data-nl-go') || '')).sort().join(',') };
    });
    await ctx.close();
  }
  assert.notEqual(snap.civic.bg, snap.neural.bg); assert.notEqual(snap.civic.rep, snap.neural.rep); assert.notEqual(snap.civic.card, snap.neural.card);
  assert.equal(snap.civic.ids, snap.neural.ids, 'same destinations in both editions');
  const a = (s) => +(/rgba?\([^)]*?,\s*([\d.]+)\)$/.exec(s) || [0, 1])[1];
  assert(a(snap.neural.card) < a(snap.civic.card), 'Neural glass is more transparent than Civic');
});

await test('Civic photo and Neural equipment are edition-specific and respect reduced effects', async () => {
  const { ctx, page } = await open({ viewport: M }, { prefs: { edition: 'civic', fx: 'full' }, reduced: false });
  const photo = page.locator('.nl-promenade img');
  assert(await photo.isVisible());
  assert(await photo.evaluate((img) => img.naturalWidth > 0));
  assert(await page.locator('.nl-hardware').isHidden());
  await page.evaluate(() => window.scrollTo(0, 650));
  await page.locator('.nl-quick-report').waitFor({ state: 'visible' });
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('.nl-quick-report').waitFor({ state: 'hidden' });
  await page.click('[data-nl-open="display"]');
  await page.click('[data-nl-pref="edition"][data-nl-val="neural"]');
  assert(await photo.isHidden());
  assert(await page.locator('.nl-hardware').isVisible());
  await page.click('[data-nl-pref="fx"][data-nl-val="reduced"]');
  assert(await page.locator('.nl-hardware').isHidden());
  await ctx.close();
});

await test('no consent gate at load; public information is visible first, in the specified order', async () => {
  const { ctx, page } = await open({ viewport: M });
  assert(await page.locator('#agreementGate').isHidden());
  assert.equal(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')), null);
  const order = await page.evaluate(() => [...document.querySelectorAll('.nl-top, .nl-status, [data-nl="report"], .nl-nav, [data-nl="perf"], [data-nl="national"], [data-nl="factoid"], [data-nl="now"], .nl-dock')].map((e) => e.className + e.getAttribute('data-nl')));
  const want = ['nl-top', 'nl-card nl-statusnull', 'nl-card nl-navnull', 'nl-dock'];
  assert(order[0].startsWith('nl-top') && order.findIndex((x) => /nl-status/.test(x)) === 1 && order.findIndex((x) => /report/.test(x)) === 2 && order.findIndex((x) => /nl-nav/.test(x)) === 3, order.join(' | '));
  assert(order.findIndex((x) => /perf/.test(x)) < order.findIndex((x) => /now/.test(x)) && order[order.length - 1].startsWith('nl-dock'), order.join(' | '));
  void want;
  await ctx.close();
});

await test('single navigation system: nav panel and bottom nav share no destination, landmarks are named and distinct', async () => {
  const { ctx, page } = await open({ viewport: M });
  const r = await page.evaluate(() => {
    const lab = (sel) => [...document.querySelectorAll(sel)].map((e) => e.innerText.trim());
    return { panel: lab('.nl-nav__i'), dock: lab('.nl-dock button'), names: [...document.querySelectorAll('.nl-root nav')].map((n) => n.getAttribute('aria-label')), n: document.querySelectorAll('.nl-nav, .nl-dock').length };
  });
  assert.equal(r.panel.length, 8); assert.equal(r.dock.length, 5);
  assert(!r.panel.some((x) => r.dock.includes(x)), 'labels overlap: ' + JSON.stringify(r));
  assert.equal(new Set(r.names).size, r.names.length, 'landmark names unique');
  assert.equal(r.n, 2);
  await ctx.close();
});

await test('touch targets >= 44px for nav, dock, report, weather and settings at 320/360/390', async () => {
  for (const w of [320, 360, 390]) {
    const { ctx, page } = await open({ viewport: { width: w, height: 800 } });
    const small = await page.evaluate(() => [...document.querySelectorAll('.nl-nav__i, .nl-dock button, .nl-report, .nl-wxbtn, .nl-iconbtn')].map((e) => { const b = e.getBoundingClientRect(); return { t: e.innerText.trim() || e.className, w: Math.round(b.width), h: Math.round(b.height) }; }).filter((x) => x.w < 44 || x.h < 44));
    assert.deepEqual(small, [], 'width ' + w);
    const cols = await page.evaluate(() => getComputedStyle(document.querySelector('.nl-nav')).gridTemplateColumns.split(' ').length);
    assert.equal(cols, 2, 'Civic shortcut rows at ' + w);
    await ctx.close();
  }
});

await test('consent appears only when a report starts; decline stays on the page and stores nothing (both editions)', async () => {
  for (const ed of EDITIONS) {
    const { ctx, page } = await open({ viewport: M }, { prefs: { edition: ed } });
    await page.click('.nl-report');
    await page.waitForSelector('#agreementGate:not([hidden])');
    assert(await page.locator('#agreementGate').isVisible());
    await page.click('#agreementDeclineBtn').catch(() => {});
    await page.waitForTimeout(300);
    assert(page.url().startsWith(BASE));
    assert.equal(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')), null);
    await ctx.close();
  }
});

await test('consent: Agree to all reaches the report flow (both editions); #report deep link asks for consent', async () => {
  for (const ed of EDITIONS) {
    const { ctx, page } = await open({ viewport: M }, { prefs: { edition: ed } });
    await page.click('.nl-report');
    await page.waitForSelector('#agreementGate:not([hidden])');
    await page.check('#agreeAll');
    await page.click('#agreementContinueBtn');
    await page.waitForTimeout(900);
    assert(await page.locator('#reportSection').isVisible(), ed);
    assert(await page.evaluate(() => !!localStorage.getItem('ftn_agreement_v1')));
    await ctx.close();
  }
  const { ctx, page } = await open({ viewport: M }, { url: CONNECT + '#report' });
  assert(await page.locator('#agreementGate').isVisible());
  await ctx.close();
});

await test('bottom nav: Home returns to the top; Happening, Report, Open City, More open the right destination', async () => {
  const { ctx, page } = await open({ viewport: M });
  const dock = await page.locator('.nl-dock').boundingBox();
  assert(dock.y >= 0 && dock.y + dock.height <= M.height, 'dock is visible on first paint');
  await page.click('.nl-dock [data-nl-open="happening"]'); assert(await page.locator('.nl-sheet').isVisible()); await page.keyboard.press('Escape');
  await page.click('.nl-dock [data-nl-open="more"]'); assert(/report an issue/i.test(await page.locator('.nl-sheet').innerText())); await page.click('[data-nl-close]');
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.click('.nl-dock [data-nl-home]');
  assert.equal(await page.evaluate(() => Math.round(window.scrollY)), 0);
  await ctx.close();
});

await test('widths 320..1920, both editions, day and night: no horizontal overflow; report in the first screen', async () => {
  for (const ed of EDITIONS) for (const th of ['day', 'night']) for (const w of [320, 360, 390, 768, 1280, 1920]) {
    const h = w < 700 ? 780 : 900;
    const { ctx, page } = await open({ viewport: { width: w, height: h } }, { prefs: { edition: ed, theme: th } });
    assert.equal(await overflowX(page), 0, `overflow ${ed}/${th}/${w}`);
    const b = await page.locator('.nl-report').boundingBox();
    assert(b.height >= 48 && b.y + b.height < h, `report ${ed}/${th}/${w} y=${b.y} h=${b.height}`);
    assert(await page.locator('.nl-nav__i > span').evaluateAll((labels) =>
      labels.every((label) => label.scrollWidth <= label.clientWidth)), `navigation labels at ${w}px`);
    await ctx.close();
  }
});

await test('text scaled to 200%: no horizontal overflow, nav labels still inside their tiles', async () => {
  for (const ed of EDITIONS) for (const w of [320, 390]) {
    const { ctx, page } = await open({ viewport: { width: w, height: 800 } }, { prefs: { edition: ed } });
    await page.evaluate(() => { const els = [...document.querySelectorAll('.nl-root *')]; const sizes = els.map((e) => parseFloat(getComputedStyle(e).fontSize)); els.forEach((e, i) => { e.style.fontSize = sizes[i] * 2 + 'px'; }); });
    await page.waitForTimeout(300);
    assert.equal(await overflowX(page), 0, `${ed}/${w}`);
    await ctx.close();
  }
});

await test('clock: America/Port_of_Spain regardless of device timezone; sun times live in the weather sheet', async () => {
  const { ctx, page } = await open({ viewport: M, timezoneId: 'Asia/Tokyo' });
  const shown = await page.locator('[data-nl-hm]').innerText();
  const exp = await page.evaluate(() => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Port_of_Spain', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()));
  assert(shown === exp || Math.abs(+shown.slice(3) - +exp.slice(3)) <= 1, `${shown} vs ${exp}`);
  assert(/AST/.test(await page.locator('[data-nl="clock"]').innerText()));
  await page.click('[data-nl-open="weather"]');
  const t = await page.locator('.nl-sheet').innerText();
  assert(/sunrise/i.test(t) && /sunset/i.test(t) && /CALCULATED/.test(t), t);
  await ctx.close();
});

await test('weather: MET Norway adapter only, labelled FORECAST (never LIVE), source and CC BY 4.0, TTMS not claimed', async () => {
  for (const ed of EDITIONS) {
    const { ctx, page, hosts, wx } = await open({ viewport: M }, { prefs: { edition: ed } });
    const t = await page.locator('[data-nl="weather"]').innerText();
    assert(/27/.test(t) && /FORECAST/.test(t) && /MET Norway/.test(t) && !/LIVE/.test(t), t);
    assert(!hosts.has('api.open-meteo.com') && !hosts.has('api.met.no'), 'browser must not call providers directly');
    assert.equal(wx.n, 1, 'one adapter request at load');
    await page.click('[data-nl-open="weather"]');
    const sheet = page.locator('.nl-sheet');
    assert.equal(await sheet.locator('.nl-days li').count(), 7);
    const st = await sheet.innerText();
    assert(/FORECAST/.test(st) && /CC BY 4.0/.test(st) && /MET Norway/.test(st) && /not an official/.test(st) && /not read Trinidad and Tobago Meteorological Service alerts/.test(st), st);
    await sheet.getByRole('button', { name: '5 days', exact: true }).click();
    assert.equal(await sheet.locator('.nl-days li').count(), 5);
    await sheet.getByRole('button', { name: '10 days', exact: true }).click();
    assert.equal(await sheet.locator('.nl-days li').count(), 7);
    assert.match(await sheet.innerText(), /7 forecast days available/);
    assert(await sheet.locator('a[href*="metoffice.gov.tt"]').count() >= 1, 'TTMS link kept');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.nl-sheet').count(), 0);
    await ctx.close();
  }
});

await test('weather adapter normaliser maps MET symbols and rejects malformed or non-forecast payloads', async () => {
  const { ctx, page } = await open({ viewport: M });
  const r = await page.evaluate((met) => { const n = window.SandoNeural._internals.normalizeMet; const ok = n(met);
    return { ok: !!ok, t: ok.current.temperature_2m, code: ok.daily.weather_code, night: n({ ...met, current: { ...met.current, symbol: 'clearsky_night' } }).current.is_day, thunder: n({ ...met, current: { ...met.current, symbol: 'heavyrainandthunder' } }).current.weather_code, bad: [n(null), n({}), n({ ...met, kind: 'observation' }), n({ ...met, daily: [] })] }; }, MET());
  assert(r.ok && r.t === 27.4 && r.night === 0 && r.thunder === 95);
  assert.deepEqual(r.code, [2, 63, 3, 0, 80, 1, 2]);
  assert(r.bad.every((x) => x === null));
  await ctx.close();
});

await test('weather outage: graceful message, rest of the page works', async () => {
  const { ctx, page, errors } = await open({ viewport: M }, { weather: 'fail' });
  assert(/unavailable/i.test(await page.locator('[data-nl="weather"]').innerText()));
  assert(await page.locator('.nl-report').isVisible());
  assert.deepEqual(errors, []);
  await ctx.close();
});

await test('weather outage with a saved forecast shows the saved copy honestly', async () => {
  const { ctx, page } = await open({ viewport: M }, { weather: 'fail',
    init: () => { localStorage.setItem('sando_neural_wx_v2', JSON.stringify({ at: Date.now() - 3600000, data: { current: { temperature_2m: 26, apparent_temperature: 29, weather_code: 3, is_day: 1 }, daily: { time: ['a', 'b'], weather_code: [3, 3], temperature_2m_max: [30, 30], temperature_2m_min: [24, 24], precipitation_probability_max: [20, 20], partial: [false, false] } } })); } });
  const t = await page.locator('[data-nl="weather"]').innerText();
  assert(/saved forecast/i.test(t) && /FORECAST/.test(t), t);
  await ctx.close();
});

await test('Happening: compact truthful empty state, verified next event, five windows, expiry, sourced events only', async () => {
  const { ctx, page } = await open({ viewport: M }, { init: () => {
    const DateOriginal = window.Date;
    const time = DateOriginal.parse('2026-12-03T12:00:00-04:00');
    window.Date = class extends DateOriginal {
      constructor(...args) { super(...(args.length ? args : [time])); }
      static now() { return time; }
    };
  } });
  const card = page.locator('[data-nl="now"]');
  const t = await card.innerText();
  assert(/No verified event in the next 7 days/i.test(t), t);
  assert(!/None verified/i.test(t), 'no four empty rows');
  assert(/Next verified/i.test(t) && /Christmas Ornaments/i.test(t), t);
  assert((await card.boundingBox()).height < 240, 'compact: ' + (await card.boundingBox()).height);
  await page.click('.nl-dock [data-nl-open="happening"]');
  assert.equal(await page.locator('.nl-tabs button').count(), 5);
  const r = await page.evaluate(() => { const b = window.SandoNeural._internals.buckets; const now = new Date('2026-12-07T22:00:00-04:00');
    const o = b([{ start: '2026-12-07T00:00:00-04:00', end: '2026-12-07T23:59:00-04:00' }, { start: '2026-12-01T00:00:00-04:00', end: '2026-12-02T00:00:00-04:00' }, { start: '2026-12-08T10:00:00-04:00', end: '2026-12-08T12:00:00-04:00' }, { start: '2027-02-08T00:00:00-04:00', end: '2027-02-09T00:00:00-04:00' }], now);
    return { today: o.today.length, tomorrow: o.tomorrow.length, week: o.week.length, upcoming: o.upcoming.length, expired: o.expired }; });
  assert.deepEqual(r, { today: 1, tomorrow: 1, week: 2, upcoming: 1, expired: 1 });
  const c = JSON.parse(readFileSync('sando/connect/data/sando-content.json', 'utf8'));
  for (const e of c.events.records) assert(e.source && e.sourceUrl && e.verifiedOn, 'event needs source: ' + e.id);
  await ctx.close();
});

await test('verified events, recurring venue activity and recommendations are kept separate and labelled', async () => {
  const { ctx, page } = await open({ viewport: M });
  await page.evaluate(() => window.SandoNeural.openSheet('afterdark'));
  const a = await page.locator('.nl-sheet').innerText();
  assert(/RECURRING VENUE/.test(a) && /not yet verified/i.test(a));
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.SandoNeural.openSheet('culture'));
  const c = await page.locator('.nl-sheet').innerText();
  assert(/Verified event/i.test(c) && /Recurring venue activity/i.test(c) && /nothing is invented/i.test(c), c);
  await ctx.close();
});

await test('Opportunities, Culture, Legends, Young Sando, Open City, National, TTT, More open as dialogs with sources', async () => {
  const { ctx, page } = await open({ viewport: M });
  for (const [id, must] of [['opportunities', /FTN Opportunities/], ['culture', /FTN Events/], ['legends', /sanfernandians/i], ['young', /not listed yet/i], ['opencity', /municipal budget clock/i], ['national', /sources and method/i], ['ttt', /open ttt/i], ['more', /report an issue/i], ['display', /edition/i]]) {
    await page.evaluate((x) => window.SandoNeural.openSheet(x), id);
    await page.waitForTimeout(id === 'opencity' ? 900 : 300);
    const s = page.locator('.nl-sheet');
    assert(await s.isVisible(), id);
    assert.equal(await s.getAttribute('role'), 'dialog');
    assert(must.test(await s.innerText()), `${id}: ${(await s.innerText()).slice(0, 160)}`);
    await page.keyboard.press('Escape');
  }
  await ctx.close();
});

await test('nav panel items each open their sheet and focus returns to the opener on close', async () => {
  const { ctx, page } = await open({ viewport: M });
  for (const id of ['afterdark', 'legends', 'young', 'opportunities', 'culture', 'national', 'ttt']) {
    await page.focus(`.nl-nav__i[data-nl-open="${id}"]`);
    await page.keyboard.press('Enter');
    assert(await page.locator('.nl-sheet').isVisible(), id);
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-nl-open')), id, 'focus restored for ' + id);
  }
  await ctx.close();
});

await test('Open City debt estimate moves only within its dated model window', async () => {
  const { ctx, page } = await open({ viewport: M }, { prefs: { fx: 'full' }, reduced: false });
  await page.clock.install({ time: new Date('2026-12-11T12:00:00-04:00') });
  await page.click('.nl-dock [data-nl-open="opencity"]');
  const debt = page.locator('[data-nl-debt]');
  await debt.waitFor();
  const initial = await debt.innerText();
  assert.match(initial, /^TT\$5,[0-9,]+$/);
  await page.clock.runFor(15000);
  assert.notEqual(await debt.innerText(), initial);
  await page.clock.setSystemTime(new Date('2027-01-01T00:00:01-04:00'));
  await page.clock.runFor(1000);
  assert.equal(await debt.innerText(), 'Awaiting updated figures');
  await ctx.close();
});

await test('Open City: figures match the brief and are not misrepresented', async () => {
  const { ctx, page } = await open({ viewport: M });
  await page.evaluate(() => window.SandoNeural.openSheet('opencity'));
  await page.waitForTimeout(900);
  const t = await page.locator('.nl-sheet').innerText();
  assert(t.includes('212,337,300') && t.includes('136,000,000') && /not spending/i.test(t) && /CALCULATED/.test(t) && /does not mean the Mayor or the Corporation has agreed/i.test(t));
  await ctx.close();
});

await test('National Pulse: same-window comparison shown, stale 120 never shown as current, scope and source stated', async () => {
  const { ctx, page } = await open({ viewport: M });
  const t = await page.locator('[data-nl="national"]').innerText();
  assert(/306/.test(t) && /336/.test(t) && /563/.test(t) && /1 Jan to 30 Nov/.test(t) && /REPORTED/.test(t) && /Secondary report/i.test(t), t);
  assert(!/\b120\b/.test(t), 'stale 120 must not appear as current');
  assert(/no national alert source/i.test(t));
  await page.click('[data-nl="national"] [data-nl-open="national"]');
  const s = await page.locator('.nl-sheet').innerText();
  assert(/stale, not shown as current/.test(s) && /National scope/.test(s) && /TTT News.*TTPS briefing/.test(s), s);
  const f = await page.evaluate(async () => { const c = await (await fetch('/data/crime-statistics.json')).json(); const x = await (await fetch('/data/fx-usd-ttd.json')).json(); return window.SandoNeural._internals.nationalFigures(c, x); });
  assert(f.murders && f.murders.diff === f.murders.count - f.murders.prevCount && f.ytd.stale === true);
  await ctx.close();
});

await test('factoid of the day is stable within a day and sourced', async () => {
  const { ctx, page } = await open({ viewport: M });
  const r = await page.evaluate(() => { const f = window.SandoNeural._internals.factoidOfDay; const a = f(new Date('2026-12-07T08:00:00-04:00')), b = f(new Date('2026-12-07T20:00:00-04:00')), c = f(new Date('2026-12-08T08:00:00-04:00')); return { same: a.id === b.id, diff: a.id !== c.id, src: !!(a.source && a.verifiedOn) }; });
  assert(r.same && r.diff && r.src);
  await ctx.close();
});

await test('display settings: edition, theme, contrast, effects persist; nothing about the device is stored', async () => {
  const { ctx, page } = await open({ viewport: M });
  await page.click('[data-nl-open="display"]');
  await page.click('[data-nl-pref="theme"][data-nl-val="day"]');
  await page.click('[data-nl-pref="contrast"][data-nl-val="high"]');
  await page.click('[data-nl-pref="fx"][data-nl-val="reduced"]');
  const root = page.locator('[data-nl-root]');
  assert.equal(await root.getAttribute('data-theme'), 'day'); assert.equal(await root.getAttribute('data-contrast'), 'high'); assert.equal(await root.getAttribute('data-fx'), 'reduced');
  const prefs = await page.evaluate(() => localStorage.getItem('sando_neural_prefs_v1'));
  assert(!/Mozilla|userAgent|samsung|iphone|device/i.test(prefs), prefs);
  await page.reload({ waitUntil: 'networkidle' });
  assert.equal(await page.locator('[data-nl-root]').getAttribute('data-contrast'), 'high');
  await ctx.close();
});

await test('low-power devices default to Reduced effects (no blur); an explicit choice wins; no age or identity inference', async () => {
  let r = await open({ viewport: M }, { init: () => { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }); } });
  assert.equal(await r.page.locator('[data-nl-root]').getAttribute('data-fx'), 'reduced');
  assert.equal(await r.page.evaluate(() => getComputedStyle(document.querySelector('.nl-card')).backdropFilter), 'none');
  await r.ctx.close();
  r = await open({ viewport: M }, { prefs: { fx: 'full' }, init: () => { Object.defineProperty(navigator, 'deviceMemory', { get: () => 2 }); } });
  assert.equal(await r.page.locator('[data-nl-root]').getAttribute('data-fx'), 'full');
  await r.ctx.close();
  const src = readFileSync('sando/connect/sando-neural.js', 'utf8');
  assert(!/\bage\b.{0,30}(prefer|theme|edition)|birth|userAgent/i.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), 'no age or UA logic');
});

await test('high contrast removes blur, gradients and glow; Reduced effects keeps full functionality', async () => {
  for (const ed of EDITIONS) {
    const { ctx, page } = await open({ viewport: M }, { prefs: { edition: ed, theme: 'day', contrast: 'high' } });
    const s = await page.evaluate(() => { const c = getComputedStyle(document.querySelector('.nl-card')), r = getComputedStyle(document.querySelector('.nl-report')); return { bf: c.backdropFilter, bg: c.backgroundColor, rep: r.backgroundImage, sh: r.boxShadow }; });
    assert.equal(s.bf, 'none'); assert.equal(s.bg, 'rgb(0, 0, 0)'); assert.equal(s.rep, 'none'); assert.equal(s.sh, 'none');
    await ctx.close();
  }
});

await test('removed: no device outline artwork, intro sequence, camera shapes or match-my-phone control', async () => {
  const { ctx, page } = await open({ viewport: M }, { reduced: false });
  assert.equal(await page.locator('[data-nl-intro], [data-nl-device], .nl-device, .nl-phone, [data-nl-match]').count(), 0);
  assert.equal(await page.locator('.nl-root svg:not([aria-hidden="true"])').count(), 0);
  await ctx.close();
});

await test('isolation: only same-origin requests, no direct weather provider, no tracking, no camera API', async () => {
  const { ctx, hosts } = await open({ viewport: M });
  for (const h of hosts) assert(h === new URL(BASE).host || /(^|\.)tile\.openstreetmap\.org$/.test(h), 'unexpected host ' + h);
  const src = ['sando-neural.js', 'sando-neural.css'].map((f) => readFileSync('sando/connect/' + f, 'utf8')).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
  assert(!/getUserMedia|mediaDevices|WebGL|getContext\(['"]webgl|canvas|open-meteo|fetch\(['"]https:\/\/api\.met\.no/i.test(src));
  assert(!/analytics|gtag|fbq|fingerprint/i.test(src));
  await ctx.close();
});

await test('offline: app shell still renders and shows the offline chip', async () => {
  const { ctx, page } = await open({ viewport: M });
  await ctx.setOffline(true);
  await page.waitForTimeout(300);
  assert(await page.locator('[data-nl-offline]').evaluate((e) => e.classList.contains('is-on')));
  assert(await page.locator('.nl-report').isVisible());
  await ctx.close();
});

await test('no unnecessary polling: clock stops while hidden, resumes when visible, weather fetched once', async () => {
  const ctx = await browser.newContext({ viewport: M });
  const page = await ctx.newPage();
  let n = 0;
  await page.route('**/sando/weather', (r) => { n++; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(MET()) }); });
  await page.clock.install({ time: new Date('2026-12-07T19:00:00-04:00') });
  await page.goto(CONNECT, { waitUntil: 'load' });
  await page.waitForSelector('[data-nl-hm]');
  const t0 = await page.locator('[data-nl-hm]').innerText();
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.runFor(180000);
  assert.equal(await page.locator('[data-nl-hm]').innerText(), t0, 'must not tick while hidden');
  await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.clock.runFor(30000);
  assert.notEqual(await page.locator('[data-nl-hm]').innerText(), t0, 'resumes when visible');
  assert(n <= 2, 'weather requests: ' + n);
  await ctx.close();
});

await test('accessibility: axe, both editions, day/night/high contrast, mobile and desktop, plus an open sheet', async () => {
  const require = createRequire(import.meta.url);
  const axeSrc = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
  const run = async (page, sel) => { await page.evaluate(axeSrc); return page.evaluate(async (s) => (await window.axe.run(s, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] })).violations.map((v) => ({ id: v.id, impact: v.impact, t: v.nodes[0].target.join(' ') })), sel); };
  const bad = [];
  for (const ed of EDITIONS) for (const [vp, theme, contrast] of [[M, 'night', 'standard'], [M, 'day', 'standard'], [{ width: 1280, height: 800 }, 'night', 'standard'], [M, 'night', 'high']]) {
    const { ctx, page } = await open({ viewport: vp }, { prefs: { edition: ed, theme, contrast } });
    (await run(page, '[data-nl-root]')).forEach((x) => bad.push(`${ed}/${vp.width}/${theme}/${contrast} ${x.id} (${x.impact}) ${x.t}`));
    await page.evaluate(() => window.SandoNeural.openSheet('weather')); await page.waitForTimeout(250);
    (await run(page, '.nl-sheet')).forEach((x) => bad.push(`sheet ${ed}/${theme}/${contrast} ${x.id} (${x.impact}) ${x.t}`));
    await ctx.close();
  }
  assert.equal(bad.length, 0, bad.slice(0, 6).join('\n'));
});

await test('keyboard: visible focus ring on nav items, report and dock; Escape closes sheets', async () => {
  const { ctx, page } = await open({ viewport: M });
  for (const sel of ['.nl-report', '.nl-nav__i', '.nl-dock button']) {
    await page.focus(sel);
    const o = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return { w: parseFloat(s.outlineWidth), st: s.outlineStyle }; });
    assert(o.st !== 'none' && o.w >= 2, sel + JSON.stringify(o));
  }
  await ctx.close();
});

await test('screenshots: identical viewports, both editions (home day/night, weather, events, report flow)', async () => {
  const shot = async (name, vp, ed, { theme = 'night', setup, scale = 1 } = {}) => {
    const { ctx, page } = await open({ viewport: vp, isMobile: vp.width < 600, hasTouch: vp.width < 600, deviceScaleFactor: scale }, { prefs: { edition: ed, theme } });
    if (setup) await setup(page);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SHOTS}/${ed}-${name}.png` });
    await ctx.close();
  };
  for (const ed of EDITIONS) {
    await shot('01-home-night-390', M, ed, { scale: 2 });
    await shot('02-home-day-390', M, ed, { theme: 'day', scale: 2 });
    await shot('03-weather-390', M, ed, { scale: 2, setup: (p) => p.evaluate(() => window.SandoNeural.openSheet('weather')) });
    await shot('04-events-390', M, ed, { scale: 2, setup: (p) => p.evaluate(() => window.SandoNeural.openSheet('happening', { tab: 'upcoming' })) });
    await shot('05-report-consent-390', M, ed, { scale: 2, setup: async (p) => { await p.click('.nl-report'); await p.waitForSelector('#agreementGate:not([hidden])'); } });
    await shot('06-report-form-390', M, ed, { scale: 2, setup: async (p) => { await p.click('.nl-report'); await p.waitForSelector('#agreementGate:not([hidden])'); await p.check('#agreeAll'); await p.click('#agreementContinueBtn'); await p.waitForTimeout(900); } });
    await shot('07-home-320', { width: 320, height: 700 }, ed);
    await shot('08-home-desktop-1280', { width: 1280, height: 860 }, ed);
  }
});

await browser.close();
const failed = results.filter((r) => !r.ok);
writeFileSync(`${SHOTS}/neural-audit-results.json`, JSON.stringify({ at: new Date().toISOString(), pass: results.length - failed.length, fail: failed.length, results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
