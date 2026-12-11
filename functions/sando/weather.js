// FTN Platform — /sando/weather (Sando Connect weather adapter).
// Why a Function: MET Norway's terms ask every client to identify itself with a User-Agent, and a
// browser cannot set one (docs.api.met.no/doc/WebClients). The only fully supported pattern is a
// small server-side adapter that adds the identification and caches. Zero cost: no key, no account,
// Cloudflare's included Functions allowance, and one upstream call per 3 hours per edge location.
//
// Scope is deliberately fixed: San Fernando coordinates only, no user-supplied location, so the
// adapter cannot be used as an open proxy. Data: MET Norway Locationforecast 2.0 (model forecast,
// CC BY 4.0). It is NOT an observation and NOT an official TTMS warning.
const LAT = 10.28;   // MET asks for at most 4 decimals; 2 is plenty for a model grid and is cache-friendly
const LON = -61.47;
const UPSTREAM = `https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${LAT}&lon=${LON}`;
// Identification per MET's FAQ for a website: the domain (never a personal email).
const USER_AGENT = 'FTN-Sando-Connect/1.0 https://ftnplatform.org/sando/connect/';
const FRESH_SECONDS = 3 * 3600;      // MET: minimum 3 hours of caching outside the Nordic region
const STALE_SECONDS = 24 * 3600;     // served only if MET is unreachable
const AST_OFFSET_MS = -4 * 3600 * 1000; // Atlantic Standard Time, no daylight saving

function localDate(ms) { return new Date(ms + AST_OFFSET_MS).toISOString().slice(0, 10); }
function localHour(ms) { return new Date(ms + AST_OFFSET_MS).getUTCHours(); }

// Pure: turn MET's response into the small shape the app needs. Exported for tests.
export function buildForecast(met, nowMs = Date.now()) {
  const series = met && met.properties && met.properties.timeseries;
  if (!Array.isArray(series) || !series.length) throw new Error('no timeseries');
  const pts = series.map((s) => ({ t: Date.parse(s?.time), d: s?.data || {} })).filter((p) => Number.isFinite(p.t)).sort((a, b) => a.t - b.t);
  if (!pts.length) throw new Error('no valid forecast times');
  // The point whose hour is nearest to "now" (MET's first point can be an hour or two old).
  let cur = pts[0];
  for (const p of pts) if (Math.abs(p.t - nowMs) < Math.abs(cur.t - nowMs)) cur = p;
  const ci = (cur.d.instant && cur.d.instant.details) || {};
  const next = cur.d.next_1_hours || cur.d.next_6_hours || {};
  const days = new Map();
  for (const p of pts) {
    if (p.t < nowMs - 3600 * 1000) continue;
    const key = localDate(p.t);
    const det = (p.d.instant && p.d.instant.details) || {};
    const day = days.get(key) || { date: key, tmax: -Infinity, tmin: Infinity, pop: null, symbols: [], firstHour: localHour(p.t), n: 0 };
    if (typeof det.air_temperature === 'number') { day.tmax = Math.max(day.tmax, det.air_temperature); day.tmin = Math.min(day.tmin, det.air_temperature); }
    const win = p.d.next_6_hours || p.d.next_1_hours;
    if (win && win.details && typeof win.details.probability_of_precipitation === 'number') day.pop = Math.max(day.pop == null ? 0 : day.pop, win.details.probability_of_precipitation);
    const sym = (p.d.next_6_hours || p.d.next_1_hours || p.d.next_12_hours || {}).summary;
    if (sym && sym.symbol_code) day.symbols.push({ h: localHour(p.t), code: sym.symbol_code });
    day.n++;
    days.set(key, day);
  }
  const today = localDate(nowMs);
  const daily = [...days.values()].filter((d) => d.date >= today && isFinite(d.tmax)).slice(0, 10).map((d) => {
    const midday = d.symbols.slice().sort((a, b) => Math.abs(a.h - 13) - Math.abs(b.h - 13))[0];
    return { date: d.date, tmax: Math.round(d.tmax * 10) / 10, tmin: Math.round(d.tmin * 10) / 10, pop: d.pop, symbol: midday ? midday.code : null, partial: d.date === today && d.firstHour > 6 };
  });
  return {
    source: 'MET Norway Locationforecast 2.0',
    license: 'CC BY 4.0',
    kind: 'model-forecast',
    updatedAt: (met.properties.meta && met.properties.meta.updated_at) || null,
    validAt: new Date(cur.t).toISOString(),
    current: {
      temp: typeof ci.air_temperature === 'number' ? ci.air_temperature : null,
      feels: typeof ci.apparent_air_temperature === 'number' ? ci.apparent_air_temperature : (typeof ci.air_temperature === 'number' ? ci.air_temperature : null),
      windMs: typeof ci.wind_speed === 'number' ? ci.wind_speed : null,
      symbol: (next.summary && next.summary.symbol_code) || null,
      precipMm: next.details && typeof next.details.precipitation_amount === 'number' ? next.details.precipitation_amount : null
    },
    daily
  };
}

const json = (body, status, seconds) => new Response(JSON.stringify(body), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': `public, max-age=600, s-maxage=${seconds}` }
});

export async function onRequestGet({ request, waitUntil }) {
  const cache = typeof caches !== 'undefined' ? caches.default : null;
  const key = new Request(new URL('/sando/weather', request.url).toString());
  const freshKey = new Request(key.url + '?v=forecast-2'), staleKey = new Request(key.url + '?v=forecast-2-stale');
  if (cache) { const hit = await cache.match(freshKey); if (hit) return hit; }
  try {
    const res = await fetch(UPSTREAM, { headers: { 'User-Agent': USER_AGENT, Accept: 'application/json' } });
    if (!res.ok) throw new Error('upstream ' + res.status);
    const body = buildForecast(await res.json());
    if (body.current.temp === null || body.daily.length < 2) throw new Error('incomplete forecast');
    const expiresIn = Math.ceil((Date.parse(res.headers.get('expires')) - Date.now()) / 1000);
    const fresh = json(body, 200, Math.max(FRESH_SECONDS, expiresIn || 0));
    if (cache) {
      const put = Promise.all([cache.put(freshKey, fresh.clone()), cache.put(staleKey, json({ ...body, stale: true }, 200, STALE_SECONDS))]);
      if (typeof waitUntil === 'function') waitUntil(put);
    }
    return fresh;
  } catch (e) {
    if (cache) { const old = await cache.match(staleKey); if (old) { const r = new Response(old.body, old); r.headers.set('x-ftn-weather', 'stale'); r.headers.set('cache-control', 'no-store'); return r; } }
    return json({ error: 'weather-unavailable' }, 503, 60);
  }
}
