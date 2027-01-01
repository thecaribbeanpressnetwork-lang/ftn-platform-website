// Release gate for the Amari custom-song request and Inner Circle waitlist pages.
// The transaction endpoint and Turnstile are mocked: this never writes a real record.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const BASE = process.env.FTN_TEST_BASE || 'http://127.0.0.1:3000';
const ENDPOINT = '**/functions/v1/ftn-transactions';
const C = '/amari-inniss/commissions/', W = '/amari-inniss/inner-circle/';
const read = (p) => fs.readFileSync('.' + p + 'index.html', 'utf8');

// Offers: page and manifest agree, and nothing can be bought.
const m = JSON.parse(fs.readFileSync('amari-inniss/commissions/offers.json', 'utf8'));
const html = read(C);
assert.equal(m.checkoutEnabled, false);
assert.deepEqual(m.offers.filter((o) => o.group === 'personal').map((o) => o.priceCents), [2900, 7900, 14900, 29900, 49900]);
assert.deepEqual(m.offers.filter((o) => o.group === 'business').map((o) => o.priceCents), [2900, 9900, 19900, 29900, 49900, 99900]);
for (const o of m.offers) {
  assert.equal(o.enabled, false, o.id); assert.equal(o.productKey, null, o.id);
  const row = html.match(new RegExp(`data-offer="${o.id}" data-days="${o.deliveryDays}">([\\s\\S]*?)</li>`));
  assert(row, `${o.id} row missing or delivery days differ`);
  for (const t of [`US$${o.priceCents / 100}<`, `<h3>${o.name}</h3>`, o.deliverable, `within ${o.deliveryDays} days`, `${o.revisionRounds} round`]) assert(row[1].includes(t), `${o.id}: ${t}`);
  assert(html.includes(`<option value="${o.id}">${o.name}, US$${o.priceCents / 100}</option>`), `${o.id} option`);
}
for (const p of [C, W]) { const h = read(p); assert(!/payhip|paypal|stripe|storage\.js/i.test(h), `${p}: checkout or device storage present`); assert(/digital artist/.test(h) && /AI/.test(h), `${p}: AI disclosure missing`); }

fs.mkdirSync('test-artifacts', { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: process.env.FTN_CHROMIUM || undefined });
let errors = [];
async function open(path, { width = 1280, height = 900, reply, config = true, js = true, clock } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, javaScriptEnabled: js });
  const page = await context.newPage(); const calls = [];
  page.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  if (clock) await page.clock.setFixedTime(new Date(clock));
  await page.route('https://cloud.umami.is/**', (r) => r.abort());
  await page.route('**/config/public-runtime.json', (r) => config ? r.fulfill({ json: { schemaVersion: 1, turnstileSiteKey: '1x00000000000000000000AA' } }) : r.fulfill({ status: 503, body: '' }));
  await page.route('https://challenges.cloudflare.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: `(()=>{let cb,n=0;const go=()=>setTimeout(()=>cb('TEST_TOKEN_'+(++n)),0);window.turnstile={render(_,o){cb=o.callback;go();return 'w'},reset(){go()}}})();` }));
  await page.route(ENDPOINT, async (r) => { calls.push(r.request().postDataJSON()); const a = reply(calls.length); if (a === 'offline') return r.abort(); await new Promise((f) => setTimeout(f, 120)); return r.fulfill({ status: a.status, json: a.json, headers: { 'Access-Control-Allow-Origin': '*' } }); });
  const res = await page.goto(BASE + path, { waitUntil: 'load' }); assert(res.ok(), path);
  assert.equal(await page.locator('.amari-first-look').count(), 0, 'welcome screen covers the form');
  if (js && config) await page.waitForFunction(() => !document.querySelector('form button[type=submit]').disabled);
  return { page, calls, context };
}
const OK = { status: 201, json: { ok: true, transaction_id: 'FTN-20270101-TESTTEST', status: 'FOUNDER_REVIEW' } };
const send = (page) => page.locator('form button[type=submit]').click();
const receipt = (page) => page.locator('[data-form-receipt]');
async function fillCommission(page) {
  await page.fill('#co-name', 'Test Person'); await page.fill('#co-email', 'Test@Example.com');
  await page.fill('#co-subject', 'Example Bakery'); await page.fill('#co-brief', 'A cheerful soca jingle for the bakery opening.');
  await page.check('#co-authority'); await page.check('#co-consent');
}
try {
  // Layout
  for (const [width, height] of [[320, 780], [390, 844], [768, 1024], [1280, 900]]) for (const path of [C, W]) {
    const { page, context } = await open(path, { width, height, reply: () => OK });
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, h1: document.querySelectorAll('h1').length,
      covered: document.querySelector('main .kicker').getBoundingClientRect().top < document.querySelector('.nav').getBoundingClientRect().bottom,
      unlabelled: [...document.querySelectorAll('form input:not([type=hidden]),form select,form textarea')].filter((e) => !e.labels.length).length,
      small: [...document.querySelectorAll('main .btn,form select,form input:not([type=checkbox]):not([type=hidden])')].filter((e) => e.getBoundingClientRect().height < 44).length }));
    assert.deepEqual(r, { over: Math.min(r.over, 0), h1: 1, covered: false, unlabelled: 0, small: 0 }, `${path} ${width}: ${JSON.stringify(r)}`);
    await page.screenshot({ path: `test-artifacts/amari-${path.split('/')[2]}-${width}.png`, fullPage: true }); await context.close();
  }
  { // Commission: validation, offer choice, date warning, one request, honest receipt
    const { page, calls, context } = await open(C, { reply: () => OK, clock: '2027-01-02T12:00:00' });
    await send(page); assert.equal(calls.length, 0);
    assert.equal(await page.locator('[aria-invalid=true]').count(), 7); assert.equal(await page.evaluate(() => document.activeElement.id), 'co-name');
    await page.click('[data-choose=business-jingle]'); assert.equal(await page.inputValue('#co-offer'), 'business-jingle');
    await page.fill('#co-date', '2027-01-04'); assert.match(await page.textContent('[data-date-warning]'), /usual 5 days/);
    await page.fill('#co-date', '2027-01-20'); assert.equal(await page.textContent('[data-date-warning]'), '');
    await fillCommission(page);
    await page.locator('form button[type=submit]').evaluate((b) => { b.click(); b.click(); });
    await receipt(page).waitFor(); assert.equal(calls.length, 1, 'double click sent twice');
    assert.match(await receipt(page).textContent(), /FTN-20270101-TESTTEST/); assert.match(await receipt(page).textContent(), /haven't paid or placed an order/);
    const b = calls[0]; assert.equal(b.tool_id, 'amari-commissions'); assert.equal(b.transaction_type, 'amari_commission_inquiry'); assert.equal(b.client_email, 'test@example.com'); assert.equal(b.authority_confirmed, true);
    assert.equal(b.payload.offer, 'business-jingle'); assert.equal(b.payload.marketingEmailConsent, false, 'a request must not add anyone to marketing');
    assert.equal(await page.evaluate(() => Object.keys(localStorage).length), 0, 'request copied to device'); await context.close();
  }
  { // Waitlist consent is required and recorded
    const { page, calls, context } = await open(W + '?src=tiktok', { reply: () => OK });
    await page.fill('#ic-name', 'Test'); await page.fill('#ic-email', 'test@example.com'); await page.check('[value=early-music]');
    await send(page); assert.equal(calls.length, 0, 'sent without consent');
    await page.check('#ic-consent'); await send(page); await receipt(page).waitFor();
    const p = calls[0].payload; assert.equal(calls[0].transaction_type, 'amari_inner_circle_waitlist'); assert.equal(p.marketingEmailConsent, true); assert.match(p.consentText, /emails about the Inner Circle/); assert.deepEqual(p.interests, ['early-music']); assert.equal(p.campaign, 'tiktok');
    await context.close();
  }
  // Every failure keeps the answers, never shows a receipt, and retries with a fresh token
  for (const bad of [{ status: 403, json: { ok: false, error: 'Human verification failed' } }, { status: 500, json: {} }, { status: 201, json: { ok: true } }, 'offline']) {
    const { page, calls, context } = await open(C, { reply: (n) => n === 1 ? bad : OK });
    await page.selectOption('#co-offer', 'not-sure'); await fillCommission(page); await send(page);
    await page.waitForFunction(() => /couldn't confirm/.test(document.querySelector('[data-form-status]').textContent));
    assert.equal(await receipt(page).isVisible(), false, 'false success'); assert.equal(await page.inputValue('#co-name'), 'Test Person');
    await page.waitForFunction(() => !document.querySelector('form button[type=submit]').disabled);
    assert.equal(await page.textContent('form button[type=submit]'), 'Send my request');
    await send(page); await receipt(page).waitFor(); assert.notEqual(calls[0].turnstile_token, calls[1].turnstile_token); await context.close();
  }
  { // Security check unavailable: closed, with the email route
    const { page, context } = await open(W, { config: false, reply: () => OK });
    await page.waitForFunction(() => /can't be sent/.test(document.querySelector('[data-form-status]').textContent));
    assert(await page.locator('form button[type=submit]').isDisabled()); assert(await page.locator('form a[href^="mailto:"]').isVisible()); await context.close();
  }
  { // No JavaScript: cannot submit, so personal details never reach the URL
    const { page, context } = await open(C, { js: false, reply: () => OK });
    assert(await page.locator('form button[type=submit]').isDisabled()); await page.fill('#co-name', 'Test'); await page.press('#co-name', 'Enter'); assert.equal(page.url(), BASE + C); await context.close();
  }
  { // Seasonal deadlines disappear once passed
    const { page, context } = await open(C, { reply: () => OK, clock: '2027-01-19T12:00:00' });
    assert.equal(await page.getByText('Carnival, 8 and 9 February 2027.').isVisible(), false); assert(await page.getByText("Valentine's Day, 14 February 2027.").isVisible()); await context.close();
  }
  { // Entry links
    const { page, context } = await open(C, { reply: () => OK }); await page.goto(BASE + '/amari-inniss/links/');
    for (const p of [C, W]) assert.equal(await page.locator(`main a[href="${p}"]`).count(), 1, p); await context.close();
  }
  assert.deepEqual(errors, []);
  console.log('Amari commissions audit passed: offers match manifest, checkout off, layouts, consent, honest success and failure, no-JS and seasonal dates.');
} finally { await browser.close(); }
