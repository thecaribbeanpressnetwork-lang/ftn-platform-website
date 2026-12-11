// Unit audit for functions/sando/weather.js (MET Norway adapter). Run: node tests/sando-weather-adapter-audit.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildForecast, onRequestGet } from '../functions/sando/weather.js';

let pass = 0, fail = 0;
async function test(name, fn) { try { await fn(); pass++; console.log('PASS', name); } catch (e) { fail++; console.log('FAIL', name, '\n   ', e.message.split('\n').slice(0, 3).join('\n    ')); } }

// Synthetic MET Locationforecast payload with enough samples to exercise the horizon cap.
const T0 = Date.parse('2026-12-07T18:00:00Z'); // 14:00 AST
function pt(ms, temp, sym, pop) {
  return { time: new Date(ms).toISOString(), data: { instant: { details: { air_temperature: temp, apparent_air_temperature: temp + 3, wind_speed: 4 } }, next_1_hours: { summary: { symbol_code: sym }, details: { precipitation_amount: 0.2 } }, next_6_hours: { summary: { symbol_code: sym }, details: { probability_of_precipitation: pop } } } };
}
const series = [];
for (let h = 0; h < 12 * 24; h += 3) series.push(pt(T0 + h * 3600e3, 24 + ((h / 3) % 8), h % 48 < 24 ? 'partlycloudy_day' : 'rain', (h / 3) % 7 * 10));
const MET = { properties: { meta: { updated_at: '2026-12-07T17:40:00Z' }, timeseries: series } };

await test('buildForecast: shape, kind, license, AST day boundaries, max 10 days, partial first day', () => {
  const f = buildForecast(MET, T0 + 1000);
  assert.equal(f.kind, 'model-forecast'); assert.equal(f.license, 'CC BY 4.0'); assert.match(f.source, /MET Norway/);
  assert.equal(f.current.temp, 24); assert.equal(f.current.feels, 27);
  assert.equal(f.daily.length, 10);
  assert.equal(f.daily[0].date, '2026-12-07'); assert.equal(f.daily[0].partial, true); // 14:00 AST start is after 06:00
  assert(f.daily.every((d) => d.tmax >= d.tmin && typeof d.symbol === 'string'));
  // 2026-12-08T01:00Z is still 21:00 AST on the 7th: AST (UTC-4) assignment, not UTC.
  const f2 = buildForecast({ properties: { timeseries: [pt(Date.parse('2026-12-08T01:00:00Z'), 30, 'clearsky_day', 0), pt(Date.parse('2026-12-08T05:00:00Z'), 22, 'clearsky_night', 0)] } }, Date.parse('2026-12-08T01:00:00Z'));
  assert.deepEqual(f2.daily.map((d) => d.date), ['2026-12-07', '2026-12-08']);
});

await test('buildForecast: rejects an empty or malformed payload', () => {
  assert.throws(() => buildForecast({}));
  assert.throws(() => buildForecast({ properties: { timeseries: [] } }));
});

// Handler tests with a fake edge cache and fake upstream.
function setup({ upstream }) {
  const store = new Map(); const calls = [];
  globalThis.caches = { default: { match: async (r) => { const v = store.get(r.url); return v ? v.clone() : undefined; }, put: async (r, res) => { store.set(r.url, res); } } };
  globalThis.fetch = async (url, init) => { calls.push({ url: String(url), init }); return upstream(); };
  return { store, calls };
}
const req = (q = '') => ({ request: new Request('https://ftnplatform.org/sando/weather' + q), waitUntil: () => {} });
const currentMET = () => ({
  properties: {
    meta: { updated_at: new Date().toISOString() },
    timeseries: series.map((p) => ({ ...p, time: new Date(Date.now() + Date.parse(p.time) - T0).toISOString() })),
  },
});

await test('handler: identifies by domain (no email), fixed coordinates ignore query input, caches 3h', async () => {
  const { calls } = setup({ upstream: async () => new Response(JSON.stringify(currentMET()), { status: 200 }) });
  const r1 = await onRequestGet(req('?lat=1&lon=2&url=https://evil.example'));
  assert.equal(r1.status, 200);
  assert.equal(calls.length, 1);
  const ua = calls[0].init.headers['User-Agent'];
  assert(/ftnplatform\.org/.test(ua) && !/@/.test(ua), ua);
  assert(calls[0].url.startsWith('https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=10.28&lon=-61.47') && !/evil|lat=1&/.test(calls[0].url), calls[0].url);
  assert.match(r1.headers.get('cache-control'), /s-maxage=10800/);
  await onRequestGet(req());
  assert.equal(calls.length, 1, 'second request served from cache, MET not called again');
});

await test('handler: upstream failure serves the stale copy flagged, or a clean 503 when none exists', async () => {
  let ok = true;
  const { store } = setup({ upstream: async () => ok ? new Response(JSON.stringify(currentMET()), { status: 200 }) : new Response('x', { status: 500 }) });
  await onRequestGet(req());
  store.delete('https://ftnplatform.org/sando/weather?v=forecast-2'); ok = false;
  const stale = await onRequestGet(req());
  assert.equal(stale.status, 200); assert.equal(stale.headers.get('x-ftn-weather'), 'stale');
  assert.equal((await stale.json()).stale, true);
  store.clear();
  const none = await onRequestGet(req());
  assert.equal(none.status, 503); assert.deepEqual(await none.json(), { error: 'weather-unavailable' });
});

await test('source hygiene: no personal email, no API key, no user-controlled upstream URL', () => {
  const src = readFileSync('functions/sando/weather.js', 'utf8');
  assert(!/@[a-z0-9-]+\.[a-z]{2,}/i.test(src.replace(/@ts-\w+/g, '')), 'no email address');
  assert(!/api[_-]?key|token|secret/i.test(src));
  assert(!/searchParams|URL\(request\.url\)\.search/.test(src), 'query string is never read');
});

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
