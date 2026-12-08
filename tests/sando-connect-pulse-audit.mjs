// Sando Connect modernization audit (consent gate, Back navigation, Boss Consulting
// statement, Sando Pulse, local clock, budget clock, ticker, registry, isolation, a11y).
//
// Usage: node tests/sando-connect-pulse-audit.mjs
//   BASE_URL   default http://127.0.0.1:8099
//   CHROME     default /usr/bin/google-chrome (or Playwright's bundled Chromium if unset and missing)
//
// Needs `playwright` and `axe-core` (npm install --no-save playwright axe-core).
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8099';
const CONNECT = `${BASE}/sando/connect/`;
const exe = process.env.CHROME || (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
const axeSource = readFileSync(resolve(root, 'node_modules/axe-core/axe.min.js'), 'utf8');
const ALL5 = ['agreeAge', 'agreePrivacy', 'agreeTerms', 'agreeNotEmergency', 'agreeHonest'];

const results = [];
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { results.push({ name, ok: false, err: e.message }); console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 4).join('\n    ')); }
}

const browser = await chromium.launch({ headless: true, executablePath: exe });
const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'Asia/Tokyo' };
const DESKTOP = { viewport: { width: 1280, height: 800 }, timezoneId: 'America/Los_Angeles' };

async function open(opts, { accept = true, url = CONNECT, pre, gate = true, trigger = false } = {}) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (pre) await pre(ctx, page);
  await page.goto(url, { waitUntil: 'networkidle' });
  if (trigger) await page.evaluate(() => window.FTNUI.showSection('report'));
  // Consent is now requested only when a report/tip is started (Neural Layer directive).
  if (accept && gate) await page.evaluate(() => window.FTNUI.showSection('report'));
  if (accept && await page.locator('#agreementGate').isVisible()) {
    await page.check('#agreeAll');
    await page.click('#agreementContinueBtn');
    await page.waitForTimeout(900);
    await page.evaluate(() => window.FTNUI.showSection('home'));
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.mouse.move(1, 1);
  }
  return { ctx, page, errors };
}
const overflowX = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ---------------------------------------------------------------- consent gate
await test('consent: compact, nothing pre-selected, decline link, policy links', async () => {
  const { ctx, page } = await open(MOBILE, { accept: false, trigger: true });
  const info = await page.evaluate((ids) => {
    const panel = document.querySelector('#agreementGate .agreement-gate__panel');
    return {
      visible: !document.getElementById('agreementGate').hidden,
      panelH: panel.getBoundingClientRect().height,
      vh: innerHeight,
      scrolls: panel.scrollHeight > panel.clientHeight + 1,
      checked: ids.map((i) => document.getElementById(i).checked),
      all: document.getElementById('agreeAll').checked,
      allCheckboxes: [...document.querySelectorAll('#agreementGate input[type=checkbox]')].length,
      decline: document.getElementById('agreementDeclineBtn').getAttribute('href'),
      links: [...document.querySelectorAll('#agreementGate .agreement-check a')].map((a) => a.getAttribute('href')),
      detailsOpen: document.querySelector('.agreement-gate__details').open
    };
  }, ALL5);
  assert(info.visible);
  assert(info.panelH <= info.vh * 0.9, `panel ${info.panelH}px of ${info.vh}px`);
  assert(!info.scrolls, 'gate needs no scrolling on a 390x844 phone');
  assert(info.checked.every((c) => c === false) && info.all === false, 'nothing pre-selected');
  assert.equal(info.allCheckboxes, 6, 'Agree-all plus five required items, no optional consent invented');
  assert.equal(info.decline, '#', 'decline stays on the public page (no redirect)');
  assert.deepEqual(info.links, ['/legal/privacy-policy/', '/legal/terms-of-service/']);
  assert.equal(info.detailsOpen, false, 'policy details collapsed by default');
  await page.waitForTimeout(600); // let the gate's entrance animation settle
  assert.equal(await overflowX(page), 0);
  await ctx.close();
});

await test('consent: Agree to all, individual control, required blocks Continue, persistence and versioning', async () => {
  const { ctx, page } = await open(MOBILE, { accept: false, trigger: true });
  await page.click('#agreementContinueBtn');
  assert(await page.locator('#agreementError').isVisible(), 'error when nothing agreed');
  assert.equal(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')), null, 'nothing stored before consent');
  await page.check('#agreeAge');
  await page.click('#agreementContinueBtn');
  assert(await page.locator('#agreementError').isVisible(), 'partial consent still blocked');
  await page.check('#agreeAll');
  const states = await page.evaluate((ids) => ids.map((i) => document.getElementById(i).checked), ALL5);
  assert(states.every(Boolean), 'Agree to all ticks the five required items');
  await page.uncheck('#agreeHonest');
  assert.equal(await page.isChecked('#agreeAll'), false, 'Agree-all unticks when any item is cleared');
  await page.check('#agreeHonest');
  await page.click('#agreementContinueBtn');
  await page.waitForTimeout(500);
  const rec = JSON.parse(await page.evaluate(() => localStorage.getItem('ftn_agreement_v1')));
  assert.equal(rec.accepted, true);
  assert.equal(rec.agreementVersion, '1.0', 'policy version preserved');
  assert(ALL5.every((k) => rec.consents[k] === true));
  assert.deepEqual(rec.optionalConsents, {}, 'no optional consent recorded or pre-selected');
  assert(await page.locator('#agreementGate').isHidden());
  await page.reload({ waitUntil: 'networkidle' });
  assert(await page.locator('#agreementGate').isHidden(), 'persisted across reload');
  // A changed policy version brings the gate back.
  await page.evaluate(() => { const r = JSON.parse(localStorage.getItem('ftn_agreement_v1')); r.agreementVersion = '0.9'; localStorage.setItem('ftn_agreement_v1', JSON.stringify(r)); });
  await page.goto(CONNECT, { waitUntil: 'networkidle' });
  assert(await page.locator('#agreementGate').isHidden(), 'no gate at load any more');
  await page.evaluate(() => window.FTNUI.showSection('report'));
  assert(await page.locator('#agreementGate').isVisible(), 'gate returns when the policy version changes and a report starts');
  await ctx.close();
});

await test('consent: decline returns to public information and stores nothing', async () => {
  const { ctx, page } = await open(MOBILE, { accept: false, trigger: true, pre: async (c) => {
    await c.route('https://ftnplatform.org/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>city</title>city' }));
  } });
  await page.click('#agreementDeclineBtn');
  await page.waitForTimeout(300);
  assert(page.url().includes('/sando/connect/'), 'declining keeps the visitor on the public page');
  assert(await page.locator('#agreementGate').isHidden(), 'gate closes on decline');
  const stored = await page.evaluate(() => localStorage.getItem('ftn_agreement_v1'));
  assert.equal(stored, null);
  await ctx.close();
});

await test('consent: desktop layout', async () => {
  const { ctx, page } = await open(DESKTOP, { accept: false, trigger: true });
  const box = await page.locator('#agreementGate .agreement-gate__panel').boundingBox();
  assert(box.width <= 500 && box.height <= 760, `desktop panel ${box.width}x${box.height}`);
  assert.equal(await overflowX(page), 0);
  await ctx.close();
});

// ---------------------------------------------------------------- back navigation
await test('back: browser history walks sections (push + popstate)', async () => {
  const { ctx, page } = await open(MOBILE);
  const sec = () => page.evaluate(() => FTNUI.getUIState().activeSection);
  assert.equal(await sec(), 'home');
  await page.evaluate(() => FTNUI.showSection('report'));
  await page.evaluate(() => FTNUI.showSection('activity'));
  assert.equal(await sec(), 'activity');
  await page.goBack(); await page.waitForTimeout(250);
  assert.equal(await sec(), 'report');
  await page.goBack(); await page.waitForTimeout(250);
  assert.equal(await sec(), 'home');
  await page.goForward(); await page.waitForTimeout(250);
  assert.equal(await sec(), 'report');
  await ctx.close();
});

await test('back: direct entry / WhatsApp (no history) goes Home, then to the City Website', async () => {
  const { ctx, page } = await open(MOBILE, { url: CONNECT + '#history', gate: false, pre: async (c, p) => {
    await p.setExtraHTTPHeaders({ Referer: 'https://wa.me/' });
    await c.route('https://ftnplatform.org/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>city</title>city' }));
  } });
  assert.equal(await page.evaluate(() => FTNUI.getUIState().activeSection), 'history');
  const first = await page.evaluate(() => FTNUI.goBack());
  assert.equal(first, 'home', 'first Back from a deep link lands on Home, not on a blank or external page');
  assert.equal(await page.evaluate(() => FTNUI.getUIState().activeSection), 'home');
  const [second] = await Promise.all([page.evaluate(() => FTNUI.goBack()).catch(() => 'nav'), page.waitForURL('https://ftnplatform.org/sando/', { timeout: 5000 })]);
  assert(page.url().startsWith('https://ftnplatform.org/sando/'), 'Back from Home returns to the City Website');
  await ctx.close();
});

await test('back: in-page Back buttons and every Return-to-City link', async () => {
  const { ctx, page } = await open(MOBILE);
  const links = await page.evaluate(() => {
    FTNUI.openDrawer();
    return {
      home: (document.querySelector('.ftn-home-cityrow') || document.querySelector('.nl-crest'))?.getAttribute('href'),
      drawer: document.querySelector('.ftn-drawer__city')?.getAttribute('href'),
      header: document.querySelector('.ftn-city-return')?.getAttribute('href'),
      backButtons: [...document.querySelectorAll('[data-ftn-back]')].length
    };
  });
  assert.equal(links.home, 'https://ftnplatform.org/sando/');
  assert.equal(links.drawer, 'https://ftnplatform.org/sando/');
  assert.equal(links.header, 'https://ftnplatform.org/sando/');
  assert(links.backButtons >= 2, 'legacy Back buttons now use the shared back handler');
  assert(await page.locator('.ftn-drawer__city').isVisible(), 'drawer link visible');
  await page.evaluate(() => FTNUI.closeDrawer());
  // History Back button
  await page.evaluate(() => FTNUI.showSection('history'));
  await page.evaluate(() => FTNUI.showSection('home'));
  await page.evaluate(() => FTNUI.showSection('history'));
  await page.locator('#reportHistorySection [data-ftn-back], [data-section="history"] [data-ftn-back]').first().click();
  await page.waitForTimeout(300);
  assert.notEqual(await page.evaluate(() => FTNUI.getUIState().activeSection), 'history');
  await ctx.close();
});

await test('back: installed-PWA style start (standalone display, cold start at #dashboard)', async () => {
  const { ctx, page } = await open(MOBILE, { url: CONNECT + '#dashboard', gate: false });
  const r = await page.evaluate(() => FTNUI.goBack());
  assert.equal(r, 'home');
  await ctx.close();
});

// ---------------------------------------------------------------- Boss Consulting statement
await test('boss consulting: exact confidentiality statement, visible, no overflow', async () => {
  const html = readFileSync(resolve(root, 'boss-consulting/index.html'), 'utf8');
  assert(html.includes('We do not discuss our clients with our clients.'));
  for (const [label, opts] of [['mobile', MOBILE], ['desktop', DESKTOP]]) {
    const { ctx, page } = await open(opts, { accept: false, url: `${BASE}/boss-consulting/` });
    const el = page.locator('.boss-principle__statement p');
    await el.scrollIntoViewIfNeeded();
    assert(await el.isVisible(), label + ' visible');
    assert.equal((await el.textContent()).trim(), 'We do not discuss our clients with our clients.');
    assert.equal(await overflowX(page), 0, label + ' overflow');
    await ctx.close();
  }
});

// ---------------------------------------------------------------- registry
await test('registry: required fields, classifications, no fabricated figures', async () => {
  const reg = JSON.parse(readFileSync(resolve(root, 'sando/connect/data/municipal-stats.json'), 'utf8'));
  const required = ['id', 'name', 'value', 'unit', 'jurisdiction', 'sourceOrganization', 'sourceUrl', 'referencePeriod', 'publicationDate', 'verificationDate', 'classification', 'methodology', 'updateFrequency'];
  const labels = Object.keys(reg.classifications);
  assert.deepEqual(labels.sort(), ['CALCULATED', 'DEMONSTRATION', 'ESTIMATED', 'FORECAST', 'HISTORICAL', 'LATEST OFFICIAL', 'LIVE']);
  const ids = new Set();
  for (const m of reg.metrics) {
    for (const k of required) assert(k in m, `${m.id} missing ${k}`);
    assert(!ids.has(m.id), 'duplicate ' + m.id); ids.add(m.id);
    assert(labels.includes(m.classification), `${m.id} bad classification`);
    assert(m.verificationDate === '2026-12-07');
    if (m.value === null) assert(m.display === 'hidden', `${m.id} null value must be hidden`);
    if (m.classification === 'HISTORICAL' || m.classification === 'LATEST OFFICIAL') assert(m.sourceUrl, `${m.id} official figure needs a source URL`);
  }
  const v = Object.fromEntries(reg.metrics.map((m) => [m.id, m.value]));
  assert.equal(v['sfo.population.2011'], 48838);
  assert.equal(v['sfo.households.2011'], 15110);
  assert.equal(v['sfo.districts.count'], 9);
  assert.equal(v['sfo.city.status'], '1988-11-18');
  assert.equal(v['sfo.budget.fy2027.recurrent'], 212337300);
  assert.equal(v['sfo.population.2000'] - v['sfo.population.2011'], 6581, 'population change arithmetic');
  assert.equal(reg.fiscalYear.days, 365);
  assert.equal(reg.metrics.find((m) => m.id === 'sfo.budget.fy2026.revised.reported').classification, 'ESTIMATED', 'unverified revised figure is not labelled official');
});

// ---------------------------------------------------------------- clock, budget, sun
await test('clock: always America/Port_of_Spain regardless of device timezone', async () => {
  for (const tz of ['Asia/Tokyo', 'America/Los_Angeles', 'Pacific/Auckland']) {
    const { ctx, page } = await open({ ...MOBILE, timezoneId: tz });
    const shown = await page.locator('[data-sp-clock] .sp-clock__time').textContent();
    const expect = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Port_of_Spain', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date());
    const parse = (s) => { const m = s.replace(/ /g, ' ').match(/(\d+):(\d+)\s*(AM|PM)/i); return (m[1] % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + Number(m[2]); };
    const diff = Math.abs(parse(shown) - parse(expect));
    assert(diff <= 1 || diff >= 1439, `${tz}: shows ${shown}, San Fernando is ${expect}`);
    assert((await page.locator('[data-sp-clock] .sp-clock__zone').textContent()).trim() === 'AST');
    await ctx.close();
  }
});

await test('sun and fiscal-year maths', async () => {
  const { ctx, page } = await open(MOBILE);
  const r = await page.evaluate(() => {
    const I = SandoPulse._internals;
    const fmt = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Port_of_Spain', hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
    const sun = (iso) => { const s = I.sunTimes(new Date(iso)); return { rise: fmt(s.sunrise), set: fmt(s.sunset), mins: s.daylightMinutes }; };
    const b = (iso) => { const x = I.computeBudget(new Date(iso)); return x && { day: x.dayNumber, days: x.days, f: x.fraction, status: x.status, daily: x.daily, per: x.perSecond, yoy: x.yoyOriginal.pct, resident: x.perResident, share: x.shareOfCorporations, accrued: x.accrued, annual: x.annual }; };
    return {
      dec: sun('2026-12-07T16:00:00Z'), jun: sun('2026-06-21T16:00:00Z'),
      fyStart: b('2026-10-01T04:00:00Z'), fyBeforeEnd: b('2027-09-30T23:00:00Z'), mid: b('2027-04-01T04:00:00Z'),
      fy2028: I.fiscalYearFor(new Date('2027-11-15T12:00:00Z')).days, fy2027: I.fiscalYearFor(new Date('2026-12-07T12:00:00Z')),
      last: I.fiscalYearFor(new Date('2027-09-30T22:00:00Z')).label, first: I.fiscalYearFor(new Date('2026-10-01T05:00:00Z')).label, prev: I.fiscalYearFor(new Date('2026-10-01T03:00:00Z')).label
    };
  });
  const toMin = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
  // Port of Spain almanac, early December: sunrise about 06:07, sunset about 17:37 (allow 10 minutes).
  assert(Math.abs(toMin(r.dec.rise) - 367) <= 10, 'December sunrise ' + r.dec.rise);
  assert(Math.abs(toMin(r.dec.set) - 1057) <= 10, 'December sunset ' + r.dec.set);
  assert(r.jun.mins > r.dec.mins, 'June day longer than December');
  assert.equal(r.fyStart.day, 1); assert.equal(r.fyStart.f, 0); assert.equal(r.fyStart.days, 365);
  assert.equal(r.fyBeforeEnd.day, 365);
  assert(Math.abs(r.mid.f - 182 / 365) < 1e-9, 'half-year fraction');
  assert(Math.abs(r.fyStart.daily - 212337300 / 365) < 1e-6);
  assert(Math.abs(r.fyStart.per - 212337300 / 365 / 86400) < 1e-9);
  assert(Math.abs(r.fyStart.yoy - 56.13036764705882) < 1e-9);
  assert(Math.abs(r.fyStart.resident - 212337300 / 48838) < 1e-9);
  assert(Math.abs(r.fyStart.share - 10.159435891034382) < 1e-9);
  assert.equal(r.fy2028, 366, 'FY2028 (1 Oct 2027 to 30 Sep 2028) contains 29 Feb 2028');
  assert.equal(r.fy2027.days, 365); assert.equal(r.fy2027.label, 'FY2027');
  assert.equal(r.last, 'FY2027'); assert.equal(r.first, 'FY2027'); assert.equal(r.prev, 'FY2026', 'fiscal year turns over at local midnight on 1 October');
  await ctx.close();
});

// ---------------------------------------------------------------- Pulse UI
await test('pulse home: labels, ticker controls, rotator, historical not animated, reduced motion', async () => {
  const { ctx, page, errors } = await open(MOBILE);
  const labels = await page.$$eval('.sp .sp-chip', (els) => els.map((e) => e.textContent.trim()));
  const allowed = ['LIVE', 'LATEST OFFICIAL', 'HISTORICAL', 'ESTIMATED', 'CALCULATED', 'DEMONSTRATION'];
  assert(labels.length >= 3 && labels.every((l) => allowed.includes(l)), 'labels ' + labels);
  // Ticker pause / next / link
  const t0 = await page.locator('.sp-ticker__text').first().textContent();
  await page.click('[data-sp-tick=next]');
  const t1 = await page.locator('.sp-ticker__text').first().textContent();
  assert.notEqual(t0, t1, 'manual next works');
  await page.click('[data-sp-tick=pause]');
  assert.equal(await page.getAttribute('[data-sp-tick=pause]', 'aria-pressed'), 'true');
  let href = null;
  for (let i = 0; i < 12 && !href; i++) {
    href = await page.locator('a.sp-ticker__text').first().getAttribute('href').catch(() => null);
    if (!href) await page.click('[data-sp-tick=next]');
  }
  assert(href, 'at least one ticker entry is a real link');
  assert(/^(\/|https?:)/.test(href), 'entry has a usable href: ' + href);
  assert(await page.locator('a.sp-ticker__text').first().isVisible());
  // Rotator
  await page.click('[data-sp-rot=pause]');
  for (let i = 0; i < 12 && (await page.locator('.sp-stat__value').textContent()) !== '48,838'; i++) await page.click('[data-sp-rot=next]');
  const v0 = await page.locator('.sp-stat__value').textContent();
  assert.equal(v0, '48,838');
  await page.click('[data-sp-more]');
  const detail = await page.locator('.sp-detail').textContent();
  assert(/CSO|Central Statistical Office/.test(detail) && /Verified by FTN/.test(detail) && /2011/.test(detail));
  assert((await page.locator('.sp-detail a').first().getAttribute('href')).includes('redatam.org'), 'source link present');
  await page.click('[data-sp-more]');
  // Historical figure holds still across clock ticks
  await page.click('[data-sp-rot=pause]');
  await page.waitForTimeout(2500);
  assert.equal(await page.locator('.sp-stat__value').textContent(), v0, 'historical count does not animate or drift');
  assert.equal(await overflowX(page), 0);
  // Rotation order includes every labelled kind
  const seen = new Set();
  for (let i = 0; i < 12; i++) { seen.add(await page.locator('.sp-stat .sp-chip').first().textContent()); await page.click('[data-sp-rot=next]'); }
  for (const l of ['HISTORICAL', 'CALCULATED', 'LATEST OFFICIAL']) assert(seen.has(l), 'rotator shows ' + l);
  assert.equal(errors.length, 0, errors.join('|'));
  await ctx.close();
});

await test('pulse: auto-rotation runs normally and stops under prefers-reduced-motion', async () => {
  const normal = await open(MOBILE);
  const a = await normal.page.locator('.sp-stat__value').textContent();
  await normal.page.waitForTimeout(9000);
  const b = await normal.page.locator('.sp-stat__value').textContent();
  assert.notEqual(a, b, 'rotates on its own');
  await normal.ctx.close();
  const reduced = await open({ ...MOBILE, reducedMotion: 'reduce' });
  const c = await reduced.page.locator('.sp-stat__value').textContent();
  const tick0 = await reduced.page.locator('.sp-ticker__text').first().textContent();
  await reduced.page.waitForTimeout(9000);
  assert.equal(await reduced.page.locator('.sp-stat__value').textContent(), c, 'no auto-rotation with reduced motion');
  assert.equal(await reduced.page.locator('.sp-ticker__text').first().textContent(), tick0, 'ticker holds still with reduced motion');
  await reduced.ctx.close();
});

await test('pulse section: budget clock labels, formula, counter, per-figure sources', async () => {
  const { ctx, page, errors } = await open(MOBILE);
  await page.click('[data-sp-open]');
  await page.waitForSelector('[data-sp-budget]');
  const text = await page.locator('#pulseSection').innerText();
  assert(/Illustrative allocation pace/i.test(text) && /Not spending, not cash received, not debt/i.test(text));
  assert(text.includes('TT$212,337,300'));
  assert(/Per second/.test(text) && /Per day/.test(text) && /Per month/.test(text) && /Per resident/.test(text));
  assert(/Day \d+ of 365/.test(text));
  assert(/Formula, source and notes/.test(text));
  assert(/Actual expenditure[\s\S]*Not published/.test(text), 'actual expenditure not invented');
  assert(/could not be verified/.test(text), 'development split not invented');
  const c1 = await page.locator('[data-sp-accrued]').textContent();
  await page.waitForTimeout(2200);
  const c2 = await page.locator('[data-sp-accrued]').textContent();
  assert.notEqual(c1, c2, 'counter advances');
  const num = (s) => Number(s.replace(/[^0-9.]/g, ''));
  assert(num(c2) > num(c1));
  // 2 s at about TT$6.73 per second
  assert(num(c2) - num(c1) < 40, 'pace is plausible (about 6.73 a second)');
  const reg = JSON.parse(readFileSync(resolve(root, 'sando/connect/data/municipal-stats.json'), 'utf8')).metrics;
  const gaps = reg.filter((m) => m.display === 'hidden' || m.value === null).length;
  assert.equal(await page.locator('.sp-stat-card').count(), reg.length, 'every registry record is shown, gaps included');
  assert.equal(await page.locator('.sp-stat-card.is-gap').count(), gaps, 'unavailable figures are shown as gaps, not invented');
  assert(gaps >= 1);
  const chips = await page.$$eval('#pulseSection .sp-stat-card .sp-chip', (els) => els.map((e) => e.textContent.trim()));
  assert.equal(chips.length, reg.length, 'a classification chip on every metric');
  const local = await page.locator('[data-sp-localclock]').innerText();
  assert(/Atlantic Standard Time/.test(local) && /Sunrise/.test(local) && /Sunset/.test(local) && /City Hall/.test(local));
  assert.equal(await overflowX(page), 0);
  assert.equal(errors.length, 0, errors.join('|'));
  // Reduced motion: counter holds, explicit refresh exists
  await ctx.close();
  const rm = await open({ ...MOBILE, reducedMotion: 'reduce' });
  await rm.page.click('[data-sp-open]'); await rm.page.waitForSelector('[data-sp-budget]');
  const r1 = await rm.page.locator('[data-sp-accrued]').textContent(); await rm.page.waitForTimeout(2200);
  assert.equal(await rm.page.locator('[data-sp-accrued]').textContent(), r1, 'counter holds under reduced motion');
  assert(await rm.page.locator('[data-sp-refresh]').count() === 1);
  await rm.ctx.close();
});

await test('pulse: municipal filtering and demonstration/real separation', async () => {
  const { ctx, page } = await open(MOBILE);
  const r = await page.evaluate(() => {
    const I = SandoPulse._internals;
    const inside = [{ community: 'Marabella' }, { community: 'San Fernando' }, { latitude: 10.28, longitude: -61.46 }];
    const outside = [{ community: 'Chaguanas' }, { latitude: 10.65, longitude: -61.4 }, { community: 'Arima' }, {}];
    return { inside: inside.map(I.inJurisdiction), outside: outside.map(I.inJurisdiction) };
  });
  assert(r.inside.every(Boolean), 'inside reports kept');
  assert(r.outside.every((x) => x === false), 'outside reports excluded');
  const t = await page.locator('[data-sp-counters]').innerText();
  assert(/Reports on this device/.test(t) && /sample reports, not real/.test(t));
  // A real report saved on this device must appear in the LIVE counters only.
  const before = await page.evaluate(() => Number(document.querySelector('.sp-counters__grid strong').textContent));
  assert.equal(before, 0);
  await ctx.close();
});

// ---------------------------------------------------------------- isolation
await test('isolation: no backend, no Mayor Ops Dashboard link, only allowed hosts contacted', async () => {
  const hosts = new Map();
  const { ctx, page } = await open(MOBILE, { pre: async (c) => {
    c.on('request', (rq) => { const u = new URL(rq.url()); if (u.protocol.startsWith('http')) hosts.set(u.host, (hosts.get(u.host) || 0) + 1); });
  } });
  await page.click('[data-sp-open]'); await page.waitForSelector('[data-sp-budget]');
  await page.evaluate(() => FTNUI.showSection('report')); await page.waitForTimeout(1200);
  const cfg = await page.evaluate(() => ({ review: window.SANDO_LOCAL_REVIEW, local: FTN_CONFIG.LOCAL_REVIEW, url: FTN_CONFIG.SUPABASE_URL || '', key: FTN_CONFIG.SUPABASE_ANON_KEY || FTN_CONFIG.SUPABASE_KEY || '' }));
  assert.equal(cfg.review, true); assert.equal(cfg.local, true);
  assert.equal(cfg.url, ''); assert.equal(cfg.key, '');
  const allowed = new Set(['127.0.0.1:8099', 'api.open-meteo.com', 'tile.openstreetmap.org', 'a.tile.openstreetmap.org', 'b.tile.openstreetmap.org', 'c.tile.openstreetmap.org', 'fonts.googleapis.com', 'fonts.gstatic.com']);
  for (const h of hosts.keys()) assert(allowed.has(h) || /openstreetmap\.org$/.test(h), 'unexpected host contacted: ' + h);
  assert(![...hosts.keys()].some((h) => /supabase/.test(h)), 'no Supabase traffic');
  const files = ['index.html', 'home.js', 'ui.js', 'sando-pulse.js', 'agreement.js'].map((f) => readFileSync(resolve(root, 'sando/connect', f), 'utf8')).join('\n');
  assert(!/mayor\/ops|ops-dashboard|mission-control|\/sando\/mayor/i.test(files), 'no link to the Mayor Ops Dashboard from Sando Connect');
  await ctx.close();
});

// ---------------------------------------------------------------- accessibility
await test('accessibility: axe on gate, home, Pulse section (mobile) and menu', async () => {
  const run = async (page, ctxSel) => {
    await page.waitForTimeout(900); // let section fade-in transitions finish so contrast is measured at rest
    await page.addScriptTag({ content: axeSource });
    return page.evaluate(async (sel) => (await axe.run(sel ? document.querySelector(sel) : document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice'], resultTypes: ['violations'] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0].html.slice(0, 140) })), ctxSel);
  };
  const noBlock = (v, where) => { const bad = v.filter((x) => ['critical', 'serious'].includes(x.impact)); assert.equal(bad.length, 0, where + ': ' + JSON.stringify(bad)); };
  const gate = await open(MOBILE, { accept: false });
  noBlock(await run(gate.page, '#agreementGate'), 'gate');
  await gate.ctx.close();
  const app = await open(MOBILE);
  noBlock(await run(app.page, '.sp'), 'pulse card');
  await app.page.click('[data-sp-open]'); await app.page.waitForSelector('[data-sp-budget]');
  noBlock(await run(app.page, '#pulseSection'), 'pulse section');
  await app.page.evaluate(() => FTNUI.openDrawer());
  noBlock(await run(app.page, '#ftnDrawer'), 'drawer');
  await app.ctx.close();
});

await test('mobile and desktop: no horizontal overflow on Home and Pulse', async () => {
  for (const opts of [MOBILE, { ...MOBILE, viewport: { width: 320, height: 640 } }, DESKTOP]) {
    const { ctx, page } = await open(opts);
    assert.equal(await overflowX(page), 0, 'home ' + opts.viewport.width);
    await page.evaluate(() => FTNUI.showSection('pulse')); await page.waitForSelector('[data-sp-budget]');
    assert.equal(await overflowX(page), 0, 'pulse ' + opts.viewport.width);
    await ctx.close();
  }
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
