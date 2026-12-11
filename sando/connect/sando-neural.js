/* Sando Connect, home experience (v1.1.0)
   Browser global: window.SandoNeural

   Two editions share every component and differ only by CSS tokens: CIVIC (default, graphite
   and champagne) and NEURAL (near-black, transparent glass). The choice is remembered on this
   device. It is never inferred from age, device model or any identity signal. A ?edition= URL
   parameter is a one-time review override and is not saved. Low-power devices
   (deviceMemory or hardwareConcurrency <= 2) default to Reduced effects, which removes blur.

   Data rules: every figure is labelled LIVE / LATEST OFFICIAL / HISTORICAL / FORECAST /
   CALCULATED / ESTIMATED / DEMONSTRATION, with source, scope, period and verification date.
   Static data is never labelled LIVE. Unavailable data says so.

   No analytics, no tracking, no profiling, no cookies. Local storage holds only display
   preferences and a short-lived cache of public weather. Consent is requested by ui.js only
   when a visitor starts a report or news tip. */
(function () {
  "use strict";

  const VERSION = "1.1.0";
  const TZ = "America/Port_of_Spain";
  const LAT = 10.2796;
  const LON = -61.4684;
  const PREF_KEY = "sando_neural_prefs_v1";
  const WX_KEY = "sando_neural_wx_v2";
  const WX_TTL = 30 * 60 * 1000;
  const WX_MAX_AGE = 24 * 60 * 60 * 1000;
  /* Same-origin adapter for MET Norway Locationforecast (CC BY 4.0). A browser cannot send the User-Agent MET requires, so /sando/weather does. */
  const WX_URL = "/sando/weather";
  const CITY = "https://ftnplatform.org/sando/";
  const S = {
    root: null, host: null, content: null, prefs: null,
    wx: null, wxState: "idle", wxBusy: false, wxErr: null, wxDays: 7,
    crime: null, fx: null, natState: "idle",
    tick: null, sheet: null, sheetOpener: null, sheetTimer: null, bound: false
  };

  /* ---------------- helpers ---------------- */

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function $(root, sel) { return root ? root.querySelector(sel) : null; }
  function $$(root, sel) { return root ? Array.from(root.querySelectorAll(sel)) : []; }
  const fmtParts = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  function parts(date) {
    const o = {};
    fmtParts.formatToParts(date).forEach((p) => { if (p.type !== "literal") o[p.type] = Number(p.value); });
    return o;
  }
  function ymd(date) { const p = parts(date); return p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(p.day).padStart(2, "0"); }
  function dayStart(date) { return new Date(ymd(date) + "T00:00:00-04:00"); }
  const HM = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const DATE_LONG = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const DATE_SHORT = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const DAY_NAME = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short" });
  const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  function ttd(n, d) { return "TT$" + new Intl.NumberFormat("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }).format(n); }
  function reduceMotion() { return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function visible() { return document.visibilityState !== "hidden"; }

  function chip(label) {
    const m = { "RECURRING VENUE": "recurring-venue", "REPORTED": "reported", "LIVE": "live", "LATEST OFFICIAL": "official", "HISTORICAL": "historical", "FORECAST": "forecast", "CALCULATED": "calculated", "ESTIMATED": "estimated", "DEMONSTRATION": "demo" };
    return '<span class="nl-chip nl-chip--' + (m[label] || "calculated") + '">' + esc(label) + "</span>";
  }
  function extLink(url, text) {
    return '<a href="' + esc(url) + '" target="_blank" rel="noopener" data-nl-ext>' + esc(text) + " ↗</a>";
  }
  function openExternal(url) {
    if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() && window.FTNApp && window.FTNApp.openExternalUrl) {
      window.FTNApp.openExternalUrl(url);
    } else {
      window.open(url, "_blank", "noopener");
    }
  }

  /* ---------------- preferences ---------------- */

  function loadPrefs() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem(PREF_KEY) || "{}") || {}; } catch (e) { p = {}; }
    const mq = (q) => !!(window.matchMedia && window.matchMedia(q).matches);
    S.prefs = {
      theme: ["auto", "day", "night"].includes(p.theme) ? p.theme : "auto",
      fx: ["full", "reduced"].includes(p.fx) ? p.fx : (reduceMotion() ? "reduced" : "full"),
      contrast: ["standard", "high"].includes(p.contrast) ? p.contrast : (mq("(prefers-contrast: more)") ? "high" : "standard"),
      edition: ["civic", "neural"].includes(p.edition) ? p.edition : "civic"
    };
    /* Low-power default: only when the visitor has not chosen effects themselves. No age or identity inference. */
    if (!p.fx && ((navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2))) S.prefs.fx = "reduced";
    /* One-time ?edition= override for review links. It is not saved; the Display sheet is the way to choose and remember. */
    try {
      const q = new URLSearchParams(location.search).get("edition");
      if (q === "civic" || q === "neural") S.prefs.edition = q;
      const th = new URLSearchParams(location.search).get("theme");
      if (th === "day" || th === "night") S.prefs.theme = th;
    } catch (e) { /* no URLSearchParams */ }
  }
  function savePrefs() { try { localStorage.setItem(PREF_KEY, JSON.stringify(S.prefs)); } catch (e) { /* storage may be blocked; preferences just won't persist */ } }

  function phaseFor(date) {
    const h = parts(date).hour;
    if (h >= 5 && h < 11) return "morning";
    if (h >= 11 && h < 17) return "day";
    if (h >= 17 && h < 20) return "evening";
    return "night";
  }
  function applyPrefs() {
    if (!S.root) return;
    const now = new Date();
    const h = parts(now).hour;
    const theme = S.prefs.theme === "auto" ? (h >= 6 && h < 18 ? "day" : "night") : S.prefs.theme;
    S.root.dataset.theme = theme;
    S.root.dataset.fx = S.prefs.fx;
    S.root.dataset.contrast = S.prefs.contrast;
    S.root.dataset.phase = phaseFor(now);
    S.root.dataset.edition = S.prefs.edition;
    $(S.root, "[data-nl-edition-label]").textContent = S.prefs.edition === "civic" ? "Civic" : "Neural";
  }

  /* ---------------- clock + sun ---------------- */

  function sunFor(date) {
    try { return window.SandoPulse && window.SandoPulse._internals ? window.SandoPulse._internals.sunTimes(date) : null; } catch (e) { return null; }
  }
  function civicBriefing() {
    return '<div class="nl-briefing"><h1>San Fernando <em>today</em></h1></div>' +
      '<figure class="nl-promenade"><img src="../assets/ed-hero-promenade-600.webp" alt="Harris Promenade with San Fernando Hill beyond" width="600" height="970" decoding="async"><figcaption>Harris Promenade</figcaption></figure>';
  }
  function clockMarkup(now) {
    const p = parts(now);
    const hh = String(p.hour).padStart(2, "0"), mm = String(p.minute).padStart(2, "0");
    return '<section class="nl-card nl-status" aria-label="San Fernando time and weather">' + civicBriefing() + '<div class="nl-clock" data-nl="clock">' +
      '<p class="nl-time" aria-hidden="true"><span data-nl-hm>' + hh + ":" + mm + "</span><small>AST</small></p>" +
      '<p class="nl-sr" data-nl-sr-time>San Fernando time ' + hh + ":" + mm + ", Atlantic Standard Time.</p>" +
      '<p class="nl-date" data-nl-date>' + esc(DATE_SHORT.format(now)) + "</p></div>" + weatherMarkup() + "</section>";
  }
  function sunBody(now) {
    const s = sunFor(now);
    if (!s) return '<p class="nl-muted">Sun times are not available.</p>';
    const dl = s.daylightMinutes;
    return '<div class="nl-sun"><div><b>Sunrise</b>' + HM.format(s.sunrise) + "</div><div><b>Sunset</b>" + HM.format(s.sunset) + "</div><div><b>Daylight</b>" + Math.floor(dl / 60) + " h " + (dl % 60) + ' min</div></div><p class="nl-muted">' + chip("CALCULATED") + " NOAA solar equation for San Fernando coordinates. Accurate to a couple of minutes.</p>";
  }
  function tickClock() {
    if (!S.root) return;
    const now = new Date();
    const p = parts(now);
    const hm = $(S.root, "[data-nl-hm]");
    if (!hm) return;
    const hh = String(p.hour).padStart(2, "0"), mm = String(p.minute).padStart(2, "0");
    const newHm = hh + ":" + mm;
    if (hm.textContent !== newHm) {
      hm.textContent = newHm;
      const sr = $(S.root, "[data-nl-sr-time]");
      if (sr) sr.textContent = "San Fernando time " + newHm + ", Atlantic Standard Time.";
      const d = $(S.root, "[data-nl-date]");
      if (d) d.textContent = DATE_SHORT.format(now);
      applyPrefs();
      renderNow();
      if (S.prefs.theme === "auto") applyPrefs();
    }
  }

  /* ---------------- weather ---------------- */

  const WXT = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Freezing rain", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm" };
  function wxIcon(code, isDay) {
    const sun = '<circle cx="16" cy="16" r="6" fill="#e6c982"/><g stroke="#e6c982" stroke-width="2" stroke-linecap="round"><path d="M16 3v3M16 26v3M3 16h3M26 16h3M7 7l2 2M23 23l2 2M7 25l2-2M23 9l2-2"/></g>';
    const moon = '<path d="M21 20a9 9 0 0 1-9-12 9 9 0 1 0 9 12z" fill="#cfe3ee"/>';
    const cloud = '<path d="M9 24a5 5 0 0 1 .6-9.9A7 7 0 0 1 23 13a5 5 0 0 1 0 11z" fill="#c9d6d8"/>';
    const rain = '<g stroke="#67d6e8" stroke-width="2" stroke-linecap="round"><path d="M11 26l-1.5 3M17 26l-1.5 3M23 26l-1.5 3"/></g>';
    const bolt = '<path d="M17 20l-4 6h4l-2 5 6-8h-4z" fill="#e6c982"/>';
    let inner;
    if (code === 0 || code === 1) inner = isDay === 0 ? moon : sun;
    else if (code === 2) inner = (isDay === 0 ? moon : sun).replace(/(<g|<circle|<path)/g, "$1") + '<g transform="translate(2 4)">' + cloud + "</g>";
    else if (code >= 95) inner = cloud + bolt;
    else if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) inner = cloud + rain;
    else inner = cloud;
    return '<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">' + inner + "</svg>";
  }
  const MET_CODE = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45, lightrain: 61, lightrainshowers: 80, rain: 63, rainshowers: 81, heavyrain: 65, heavyrainshowers: 82, sleet: 67, lightsleet: 67, heavysleet: 67, snow: 63, lightsnow: 61, heavysnow: 65 };
  function metCode(sym) {
    if (!sym) return { code: 3, day: 1 };
    const day = /_night$/.test(sym) ? 0 : 1;
    const base = sym.replace(/_(day|night|polartwilight)$/, "");
    if (/thunder/.test(base)) return { code: 95, day: day };
    return { code: Object.prototype.hasOwnProperty.call(MET_CODE, base) ? MET_CODE[base] : 3, day: day };
  }
  /* Pure, exported for tests: adapter JSON -> the shape the panels render. */
  function normalizeMet(j) {
    if (!j || j.kind !== "model-forecast" || !j.current || typeof j.current.temp !== "number" || !Array.isArray(j.daily) || j.daily.length < 2) return null;
    const cm = metCode(j.current.symbol);
    const o = { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [], precipitation_probability_max: [], partial: [] };
    j.daily.forEach((d) => { o.time.push(d.date); o.weather_code.push(metCode(d.symbol).code); o.temperature_2m_max.push(d.tmax); o.temperature_2m_min.push(d.tmin); o.precipitation_probability_max.push(typeof d.pop === "number" ? d.pop : null); o.partial.push(!!d.partial); });
    return { source: j.source, license: j.license, updatedAt: j.updatedAt, current: { temperature_2m: j.current.temp, apparent_temperature: typeof j.current.feels === "number" ? j.current.feels : j.current.temp, weather_code: cm.code, is_day: cm.day }, daily: o };
  }
  function readWxCache() { try { const j = JSON.parse(localStorage.getItem(WX_KEY) || "null"); return j && j.data && j.at ? j : null; } catch (e) { return null; } }
  function validWx(j) { return j && j.current && typeof j.current.temperature_2m === "number" && j.daily && Array.isArray(j.daily.time) && j.daily.time.length >= 2; }

  /* One shared adapter request per page view: the home panel and the Pulse ticker both call this, so the page makes a single request. */
  function sharedWxFetch(force) {
    const w = window;
    if (!force && w.__sandoWxP && Date.now() - w.__sandoWxAt < 60000) return w.__sandoWxP;
    w.__sandoWxAt = Date.now();
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const to = setTimeout(() => ctl && ctl.abort(), 6000);
    w.__sandoWxP = fetch("/sando/weather", { signal: ctl ? ctl.signal : undefined, cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .finally(() => clearTimeout(to));
    w.__sandoWxP.catch(() => { w.__sandoWxAt = 0; });
    return w.__sandoWxP;
  }
  function wxLoad(force) {
    const saved = readWxCache();
    const cached = saved && Date.now() - saved.at < WX_MAX_AGE ? saved : null;
    if (cached && validWx(cached.data) && !force && Date.now() - cached.at < WX_TTL && cached.data.daily.time[0] === ymd(new Date())) {
      S.wx = cached; S.wxState = cached.stale ? "stale" : "ok"; renderWeather(); return;
    }
    if (S.wxBusy) return;
    if (cached && validWx(cached.data) && !S.wx) { S.wx = cached; S.wxState = "stale"; renderWeather(); }
    S.wxBusy = true;
    if (!S.wx) { S.wxState = "loading"; renderWeather(); }
    sharedWxFetch(force)
      .then((raw) => {
        const j = normalizeMet(raw);
        if (!validWx(j)) throw new Error("unexpected response");
        S.wx = { at: Date.now(), data: j, stale: raw.stale === true }; S.wxState = S.wx.stale ? "stale" : "ok"; S.wxErr = null;
        try { localStorage.setItem(WX_KEY, JSON.stringify(S.wx)); } catch (e) { /* cache is optional */ }
      })
      .catch((e) => {
        S.wxErr = String((e && e.message) || e);
        S.wxState = S.wx ? "stale" : "error";
      })
      .finally(() => { S.wxBusy = false; renderWeather(); refreshSheet("weather"); });
  }
  function wxUpdatedText() {
    if (!S.wx) return "";
    const updated = new Date(S.wx.data.updatedAt || NaN);
    return Number.isFinite(updated.getTime()) ? "Model issued " + DATE_SHORT.format(updated) + ", " + HM.format(updated) + " AST" : "";
  }
  function weatherMarkup() {
    if (!S.wx) {
      if (S.wxState === "loading" || S.wxState === "idle") return '<div class="nl-wxc" data-nl="weather"><p class="nl-muted">Loading forecast&hellip;</p></div>';
      return '<div class="nl-wxc" data-nl="weather"><p class="nl-muted">Weather unavailable right now.</p><button type="button" class="nl-link" data-nl-wx-retry>Try again</button></div>';
    }
    const j = S.wx.data, c = j.current, d = j.daily;
    const txt = WXT[c.weather_code] || "Conditions";
    const now = new Date();
    const today = d.time.indexOf(ymd(now));
    const tomorrow = d.time.indexOf(ymd(new Date(now.getTime() + 86400000)));
    const rain = today < 0 || d.precipitation_probability_max[today] == null ? "" : " &middot; rain " + d.precipitation_probability_max[today] + "%";
    const outlook = tomorrow < 0 ? '' : ' &middot; Tomorrow ' + Math.round(d.temperature_2m_max[tomorrow]) + '&deg;';
    return '<div class="nl-wxc" data-nl="weather"><button type="button" class="nl-wxbtn" data-nl-open="weather" aria-haspopup="dialog" aria-label="Forecast ' + Math.round(c.temperature_2m) + ' degrees, ' + esc(txt) + (tomorrow < 0 ? '' : '. Tomorrow high ' + Math.round(d.temperature_2m_max[tomorrow]) + ' degrees') + '. Open forecast">' + wxIcon(c.weather_code, c.is_day) +
      '<span class="nl-wx-temp">' + Math.round(c.temperature_2m) + '°</span><span class="nl-wx-sub">' + esc(txt) + (rain ? "<small>" + rain.replace(" &middot; ", "") + "</small>" : "") + '</span><span class="nl-wx-more" aria-hidden="true">&rsaquo;</span></button>' +
      '<p class="nl-wxnote">' + chip("FORECAST") + (S.wxState === "stale" ? " Saved forecast" : " MET Norway") + outlook + '</p></div>';
  }
  function warnRow() {
    const u = (S.content && S.content.official && S.content.official.weatherWarnings) || "https://www.metoffice.gov.tt/warnings";
    return '<div class="nl-warn">Official warnings: this panel does not read Trinidad and Tobago Meteorological Service alerts. A model forecast is not an official warning. ' + extLink(u, "Check TTMS warnings") + "</div>";
  }
  function renderWeather() {
    const old = $(S.root, '[data-nl="weather"]');
    if (!old) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = weatherMarkup();
    const replacement = tmp.firstElementChild;
    const active = old.contains(document.activeElement);
    const wasOpener = old.contains(S.sheetOpener);
    old.replaceWith(replacement);
    const trigger = $(replacement, ".nl-wxbtn, [data-nl-wx-retry]");
    if (wasOpener) S.sheetOpener = trigger;
    if (active) trigger?.focus();
  }
  function weatherSheet() {
    if (!S.wx) return '<p>Weather is unavailable right now.</p><button type="button" class="nl-link" data-nl-wx-retry>Try again</button>' + warnRow();
    const j = S.wx.data, d = j.daily;
    const now = new Date();
    const today = ymd(now);
    const tomorrow = ymd(new Date(now.getTime() + 86400000));
    const days = d.time.filter((day) => day >= today).slice(0, S.wxDays);
    const range = '<div class="nl-tabs" role="group" aria-label="Forecast length">' + [5, 7, 10].map((count) =>
      '<button type="button" data-nl-wx-days="' + count + '" aria-pressed="' + (S.wxDays === count) + '">' + count + ' days</button>').join("") + '</div>';
    let list = days.length < S.wxDays ? '<p class="nl-muted">' + days.length + ' forecast days available.</p>' : '';
    list += '<ul class="nl-days">';
    for (const day of days) {
      const i = d.time.indexOf(day);
      const dt = new Date(d.time[i] + "T12:00:00-04:00");
      const lab = day === today ? "Today" : day === tomorrow ? "Tomorrow" : DAY_NAME.format(dt) + " " + dt.getUTCDate();
      list += "<li><span>" + esc(lab) + "</span>" + wxIcon(d.weather_code[i], 1) + "<span>" + esc(WXT[d.weather_code[i]] || "") + " &middot; " + Math.round(d.temperature_2m_max[i]) + "° / " + Math.round(d.temperature_2m_min[i]) + '°</span><span class="p">' + (d.precipitation_probability_max[i] == null ? "" : d.precipitation_probability_max[i] + "% rain") + "</span></li>";
    }
    list += "</ul>";
    const sn = sunFor(now);
    const current = j.current;
    const summary = '<div class="nl-weather-summary">' + wxIcon(current.weather_code, current.is_day) +
      '<strong>' + Math.round(current.temperature_2m) + '&deg;</strong><span>' + esc(WXT[current.weather_code] || "Conditions") + '</span></div>';
    return summary + '<p class="nl-muted">' + chip("FORECAST") + " " + esc(wxUpdatedText()) + (S.wxState === "stale" ? " &middot; Saved forecast." : "") + "</p>" + range + list +
      (sn ? '<h3>Sun</h3><p>Sunrise ' + HM.format(sn.sunrise) + " &middot; Sunset " + HM.format(sn.sunset) + " " + chip("CALCULATED") + "</p>" : "") + warnRow() +
      '<h3>Source</h3><p>' + extLink("https://api.met.no/weatherapi/locationforecast/2.0/documentation", "MET Norway Locationforecast 2.0") + ' &middot; ' + extLink("https://creativecommons.org/licenses/by/4.0/", "CC BY 4.0") + '. Today may be a partial forecast day.</p>' +
      '<button type="button" class="nl-link" data-nl-wx-retry>Refresh forecast</button>';
  }

  /* ---------------- content (registries) ---------------- */

  function loadContent() {
    if (S.content) return Promise.resolve(S.content);
    return fetch("data/sando-content.json", { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((j) => { S.content = j; return j; })
      .catch(() => null);
  }

  /* Pure: group events into the five homepage windows (San Fernando local time). */
  function buckets(records, now) {
    const d0 = dayStart(now).getTime();
    const D = 86400000;
    const t = now.getTime();
    const out = { today: [], tonight: [], tomorrow: [], week: [], upcoming: [], expired: 0 };
    (records || []).forEach((e) => {
      const s = new Date(e.start).getTime(), en = new Date(e.end || e.start).getTime();
      if (!isFinite(s) || !isFinite(en) || en < s) return;
      if (en < t) { out.expired++; return; }
      if (s < d0 + D && en >= Math.max(t, d0)) out.today.push(e);
      if (s < d0 + D && en >= d0 + 18 * 3600000 && en >= t) out.tonight.push(e);
      if (s < d0 + 2 * D && en >= d0 + D) out.tomorrow.push(e);
      if (s < d0 + 7 * D && en >= Math.max(t, d0)) out.week.push(e);
      if (s >= d0 + 7 * D) out.upcoming.push(e);
    });
    Object.keys(out).forEach((k) => { if (Array.isArray(out[k])) out[k].sort((a, b) => new Date(a.start) - new Date(b.start)); });
    return out;
  }
  function eventWhen(e) {
    const a = new Date(e.start), b = new Date(e.end || e.start);
    const same = ymd(a) === ymd(b);
    const timed = !/T00:00:00-04:00$/.test(e.start);
    if (same) return DATE_SHORT.format(a) + (timed ? ", " + HM.format(a) + " AST" : "");
    return DATE_SHORT.format(a) + " to " + DATE_SHORT.format(b);
  }
  function nextText(b) {
    const n = (b.week[0] || b.upcoming[0]);
    return n ? n.name + " (" + eventWhen(n) + ")" : null;
  }
  function renderNow() {
    const host = $(S.root, "[data-nl-now]");
    if (!host) return;
    const now = new Date();
    const reg = S.content && S.content.events ? S.content.events.records : [];
    const b = buckets(reg, now);
    const rows = [["today", "Today"], ["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["week", "This week"]].filter((r) => b[r[0]].length);
    const nx = nextText(b);
    let h = "";
    if (rows.length) h += '<ul class="nl-rows">' + rows.map((r) => '<li><button type="button" class="nl-row" data-nl-open="happening" data-nl-tab="' + r[0] + '"><b>' + r[1] + "</b><span>" + b[r[0]].length + " verified</span></button></li>").join("") + "</ul>";
    else h += '<p class="nl-empty">No verified event in the next 7 days.</p>';
    if (nx) h += '<p class="nl-next"><b>Next verified:</b> ' + esc(nx) + "</p>";
    h += '<p class="nl-actions"><button type="button" class="nl-link" data-nl-open="happening">All verified events &rsaquo;</button><button type="button" class="nl-link" data-nl-open="afterdark">Venues and nightlife &rsaquo;</button></p>';
    host.innerHTML = h;
  }

  /* ---------------- National Pulse ---------------- */

  function natLoad() {
    if (S.natState === "loading" || S.natState === "ok") return;
    S.natState = "loading";
    const get = (u) => fetch(u, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(() => null);
    Promise.all([get("/data/crime-statistics.json"), get("/data/fx-usd-ttd.json"), loadContent()]).then((x) => {
      S.crime = x[0]; S.fx = x[1];
      S.natState = x[0] || x[1] ? "ok" : "error";
      renderNational(); refreshSheet("national");
    });
  }
  /* Pure, exported for tests. */
  function nationalFigures(crime, fx) {
    const out = { murders: null, ytd: null, fx: null };
    const a = ((crime && crime.annual) || []).slice().sort((x, y) => x.year - y.year);
    if (a.length >= 2) {
      const cur = a[a.length - 1], prev = a[a.length - 2];
      out.murders = { year: cur.year, count: cur.reported, detected: cur.detected, prevYear: prev.year, prevCount: prev.reported, diff: cur.reported - prev.reported, pct: ((cur.reported - prev.reported) / prev.reported) * 100, source: crime.source };
    }
    const snaps = (crime && crime.dailySnapshots) || [];
    if (crime && crime.current && snaps.length) {
      const last = snaps[snaps.length - 1].reported;
      let n = 0;
      for (let i = snaps.length - 1; i >= 0 && snaps[i].reported === last; i--) n++;
      out.ytd = { year: crime.current.year, reported: crime.current.reported, asOf: crime.current.asOf, unchangedSnapshots: n, since: snaps[snaps.length - n].date, stale: n >= 14, sourceName: crime.current.sourceName, sourceUrl: crime.current.sourceUrl };
    }
    const m = ((fx && fx.monthly) || []).filter((r) => typeof r.usdSelling === "number");
    if (m.length >= 2) {
      const cur = m[m.length - 1], prev = m[m.length - 2];
      out.fx = { period: cur.period, rate: cur.usdSelling, prevPeriod: prev.period, prevRate: prev.usdSelling, pct: ((cur.usdSelling - prev.usdSelling) / prev.usdSelling) * 100, source: fx.source };
    }
    return out;
  }
  function arrow(pct) { return pct > 0.05 ? "▲" : pct < -0.05 ? "▼" : "▬"; }
  function signed(n, d) { return (n > 0 ? "+" : n < 0 ? "−" : "") + nf1.format(Math.abs(n)).replace(/\.0$/, d === 0 ? "" : ".0"); }
  function nationalMarkup(f, detailed) {
    if (S.natState === "loading" || S.natState === "idle") return '<p class="nl-muted">Loading national figures&hellip;</p>';
    const nc = S.content?.nationalComparison?.murders;
    if (!f.murders && !f.fx && !nc) return '<p class="nl-muted">National figures could not be loaded. Try again later.</p>';
    let h = "";
    if (f.murders) {
      const m = f.murders;
      h += '<p class="nl-muted">Reported murders, Trinidad and Tobago (count, not a rate)</p><p class="nl-nat-big">' + nf0.format(m.count) + ' <span class="nl-trend" aria-label="' + (m.diff >= 0 ? "up " : "down ") + Math.abs(m.diff) + ' on ' + m.prevYear + '">' + arrow(m.pct) + " " + signed(m.diff, 0) + " (" + signed(m.pct, 1) + "%)</span></p>" +
        '<p class="nl-muted">Calendar year ' + m.year + " against calendar year " + m.prevYear + " (" + nf0.format(m.prevCount) + "), identical full-year periods, national scope. " + chip("HISTORICAL") + " Latest full year published.</p>";
    }
    if (nc) {
      const df = nc.count - nc.prevCount, pc = (df / nc.prevCount) * 100;
      h += '<p class="nl-muted">Same period, 1 Jan to 30 Nov, national</p><p class="nl-nat-big">' + nf0.format(nc.count) + ' <span class="nl-trend" aria-label="' + (df >= 0 ? "up " : "down ") + Math.abs(df) + ' on ' + nc.prevYear + '">' + arrow(pc) + " " + signed(df, 0) + " (" + signed(pc, 1) + "%)</span></p>" +
        '<p class="nl-muted">' + nc.year + " against " + nc.prevYear + " (" + nf0.format(nc.prevCount) + ") and " + nc.baselineYear + " (" + nf0.format(nc.baselineCount) + "), identical 1 Jan to 30 Nov windows. " + chip("REPORTED") + " Secondary report of the Police Service performance report.</p>";
    }
    if (f.ytd && !nc) {
      const y = f.ytd;
      h += '<div class="nl-warn">' + (y.stale
        ? y.year + " year to date is not shown as current. The Police Service page figure (" + nf0.format(y.reported) + ") has not changed across " + y.unchangedSnapshots + " daily snapshots since " + esc(y.since) + ", so it is treated as unverified. A same-date comparison with last year is not possible from stored data."
        : y.year + " year to date, " + nf0.format(y.reported) + " reported as at " + esc(y.asOf) + ". A same-date comparison with last year is not available from stored data, so no change is shown.") + "</div>";
    }
    if (f.fx) {
      const x = f.fx;
      h += '<dl class="nl-kv"><div><dt>US$1 in TT$ (selling)</dt><dd>' + x.rate.toFixed(4) + " " + arrow(x.pct) + " " + signed(x.pct, 1) + "% " + chip("LATEST OFFICIAL") + '</dd></div><div><dt>Period</dt><dd>' + esc(x.period) + " vs " + esc(x.prevPeriod) + " (monthly)</dd></div></dl>";
    }
    h += '<div class="nl-warn">Alerts: no national alert source is connected yet, so none are shown.</div>';
    if (detailed) {
      h += "<h3>Sources and method</h3><ul class=\"nl-plain\">";
      if (f.murders) h += "<li>Murders: " + extLink(f.murders.source.url, f.murders.source.name) + ". Compiled by " + esc(f.murders.source.publisherSource) + ". Retrieved " + esc(f.murders.source.retrieved) + ". Counts are reported murders per calendar year. Change = count minus the earlier year, percentage = change divided by the earlier year.</li>";
      if (nc) h += "<li>Same-period murders: " + extLink(nc.reportedBy.url, nc.reportedBy.name) + " covering the 3 December TTPS briefing. Checked " + esc(nc.retrieved) + ". National scope.</li>";
      if (f.ytd) h += "<li>Police Service page figure (stale, not shown as current): " + extLink(f.ytd.sourceUrl, f.ytd.sourceName) + ". Stored daily by FTN. Not used for comparison.</li>";
      if (f.fx) h += "<li>Exchange rate: " + extLink(f.fx.source.url, f.fx.source.name) + ". Monthly figure, retrieved " + esc(f.fx.source.retrieved) + ". Not a live market rate.</li>";
      h += "<li>This view is neutral by design. It is not a crime map, a prediction or a ranking.</li></ul>";
      h += '<p class="nl-muted">Further indicators (inflation, employment, fuel prices) are added only when a verified read-only source is connected. None is shown until then.</p>';
    }
    return h;
  }
  function renderNational() {
    const host = $(S.root, "[data-nl-national]");
    if (host) host.innerHTML = nationalMarkup(nationalFigures(S.crime, S.fx), false);
  }

  /* ---------------- factoid ---------------- */

  function factoidOfDay(now) {
    const list = (S.content && S.content.factoids && S.content.factoids.records) || [];
    if (!list.length) return null;
    const days = Math.floor(dayStart(now).getTime() / 86400000);
    return list[((days % list.length) + list.length) % list.length];
  }
  function renderFactoid() {
    const host = $(S.root, "[data-nl-fact]");
    if (!host) return;
    const f = factoidOfDay(new Date());
    host.innerHTML = f
      ? '<p class="nl-fact">' + esc(f.text) + '</p><p class="nl-muted">Source: ' + extLink(f.sourceUrl.indexOf("http") === 0 ? f.sourceUrl : f.sourceUrl, f.source) + " &middot; verified " + esc(f.verifiedOn) + '</p><button type="button" class="nl-link" data-nl-open="legends">Sando Legends &rsaquo;</button>'
      : '<p class="nl-muted">Sando facts are loading.</p>';
  }

  /* ---------------- sheets ---------------- */

  const ICON = {
    cal: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><path d="M12 7v4M12 13.5v.01"/></svg>',
    city: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6"/></svg>',
    more: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>',
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8"/><path d="M12 8v8M9.5 10.2c0-1 1.1-1.7 2.5-1.7s2.5.7 2.5 1.7-1.1 1.5-2.5 1.8-2.5.8-2.5 1.8 1.1 1.7 2.5 1.7 2.5-.7 2.5-1.7"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
    spark: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3"/></svg>',
    brief: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M3 13h18"/></svg>',
    note: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/></svg>',
    chart: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 20V4M4 20h16M8 16v-5M13 16V8M18 16v-3"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    tv: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/></svg>',
    set: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };
  const SHEET_TITLES = { weather: "Weather in San Fernando", happening: "Happening in Sando", afterdark: "Sando After Dark", legends: "Sando Legends", young: "Young Sando", opencity: "Open City", national: "National Pulse", ttt: "Watch TTT", more: "More services", display: "Display and accessibility", opportunities: "Opportunities", culture: "Culture and local business" };

  function sheetBody(id) {
    const c = S.content;
    if (id === "weather") return weatherSheet();
    if (id === "happening") return happeningSheet(c);
    if (id === "afterdark") return afterDarkSheet(c);
    if (id === "legends") return legendsSheet(c);
    if (id === "young") return youngSheet(c);
    if (id === "opencity") return openCitySheet(c);
    if (id === "national") return '<p class="nl-muted">National Pulse reuses data already in FTN (CSO, Police Service, Central Bank). Nothing here is live unless it says LIVE.</p>' + nationalMarkup(nationalFigures(S.crime, S.fx), true);
    if (id === "ttt") return tttSheet(c);
    if (id === "more") return moreSheet(c);
    if (id === "opportunities") return opportunitiesSheet(c);
    if (id === "culture") return cultureSheet(c);
    if (id === "display") return displaySheet();
    return "";
  }
  function noContent() { return '<p>This information could not be loaded. Check your connection and try again.</p>'; }

  function happeningSheet(c) {
    if (!c) return noContent();
    const b = buckets(c.events.records, new Date());
    const tabs = [["today", "Today"], ["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["week", "This week"], ["upcoming", "Upcoming"]];
    const tab = S.sheetTab && b[S.sheetTab] ? S.sheetTab : "today";
    let h = '<div class="nl-tabs" role="tablist" aria-label="When">' + tabs.map((t) => '<button type="button" role="tab" aria-selected="' + (t[0] === tab) + '" data-nl-tab-set="' + t[0] + '">' + t[1] + " (" + b[t[0]].length + ")</button>").join("") + "</div>";
    const list = b[tab];
    if (!list.length) h += '<div class="nl-item"><p><b>No verified San Fernando event in this window.</b></p><p class="nl-muted">Only dated events checked against a public source are listed here. Recurring venue activity is under After Dark, and general suggestions are never shown as events. Expired events are removed automatically.</p></div>';
    list.forEach((e) => {
      h += '<article class="nl-item"><h4>' + esc(e.name) + "</h4><p>" + esc(eventWhen(e)) + "</p><p>" + esc(e.venue) + "</p><p>" + esc(e.category) + " &middot; " + esc(e.geographicScope) + " " + chip(e.classification || "LATEST OFFICIAL") + "</p><p class=\"nl-muted\">Source: " + extLink(e.sourceUrl, e.source) + " &middot; verified " + esc(e.verifiedOn) + " &middot; status: " + esc(e.status) + "</p><p>" + extLink(e.publicLink, "Public page") + "</p></article>";
    });
    h += "<h3>Where schedules are published</h3><ul class=\"nl-plain\">" + c.events.sources.map((s) => "<li>" + extLink(s.url, s.name) + " " + esc(s.note) + "</li>").join("") + "</ul>";
    h += '<p class="nl-muted">' + esc(c.events.note) + "</p>";
    return h;
  }
  function afterDarkSheet(c) {
    if (!c) return noContent();
    const a = c.afterDark;
    let h = '<p class="nl-muted">' + esc(a.note) + "</p><h3>Venues</h3>";
    a.venues.forEach((v) => {
      h += '<article class="nl-item"><h4>' + esc(v.name) + "</h4><p>" + esc(v.category) + " &middot; " + esc(v.audience) + "</p><p>" + esc(v.detail) + '</p><p class="nl-muted">' + chip("RECURRING VENUE") + " Hours: " + esc(v.hours) + " &middot; Tonight: " + esc(v.tonight) + "<br>Source: " + extLink(v.sourceUrl, v.source) + " &middot; verified " + esc(v.verifiedOn) + "</p></article>";
    });
    h += "<h3>Not yet verified</h3>";
    a.emptyCategories.forEach((e) => { h += '<div class="nl-item"><p><b>' + esc(e.label) + "</b></p><p class=\"nl-muted\">" + esc(e.reason) + "</p></div>"; });
    return h;
  }
  function legendsSheet(c) {
    if (!c) return noContent();
    const l = c.legends, fd = factoidOfDay(new Date());
    let h = '<p class="nl-muted"><b>Our People. Our History.</b> ' + esc(l.note) + "</p>";
    if (fd) h += '<h3>Did You Know, Sando?</h3><div class="nl-item"><p>' + esc(fd.text) + '</p><p class="nl-muted">Source: ' + extLink(fd.sourceUrl, fd.source) + " &middot; verified " + esc(fd.verifiedOn) + "</p></div>";
    h += "<h3>Sanfernandians</h3>";
    l.records.forEach((p) => {
      h += '<article class="nl-item"><h4>' + esc(p.name) + '</h4><p class="nl-muted">' + esc(p.tagline) + "</p><p><b>San Fernando connection.</b> " + esc(p.connection) + "</p><ul class=\"nl-plain\">" + p.facts.map((f) => "<li>" + esc(f) + "</li>").join("") + '</ul><p class="nl-muted">Sources: ' + p.sources.map((s) => extLink(s.url, s.name)).join(" &middot; ") + "<br>" + esc(p.photoStatus) + " &middot; verified " + esc(p.verifiedOn) + "</p></article>";
    });
    h += "<h3>Milestones</h3>";
    l.milestones.forEach((m) => { h += '<article class="nl-item"><h4>' + esc(m.title) + "</h4><p>" + esc(m.detail) + '</p><p class="nl-muted">Source: ' + extLink(m.sourceUrl, m.source) + " &middot; verified " + esc(m.verifiedOn) + "</p></article>"; });
    h += "<h3>More facts</h3><ul class=\"nl-plain\">" + c.factoids.records.map((f) => "<li>" + esc(f.text) + " " + (f.sourceUrl.indexOf("http") === 0 ? extLink(f.sourceUrl, f.source) : esc(f.source)) + "</li>").join("") + "</ul>";
    return h;
  }
  function youngSheet(c) {
    if (!c) return noContent();
    const y = c.young;
    let h = '<p class="nl-muted">' + esc(y.note) + "</p>";
    y.groups.forEach((g) => {
      h += "<h3>" + esc(g.label) + "</h3>" + g.links.map((l) => '<article class="nl-item"><p><b>' + extLink(l.url, l.name) + "</b></p><p class=\"nl-muted\">" + esc(l.note) + "</p></article>").join("");
    });
    h += '<h3>Not listed yet</h3><p class="nl-muted">' + y.gaps.map(esc).join(" ") + "</p>";
    return h;
  }
  function tttSheet(c) {
    const t = c && c.official ? c.official.ttt : { name: "TTT", url: "https://www.ttt.live/", note: "" };
    return '<p>' + esc(t.note) + '</p><p><button type="button" class="nl-report" style="min-height:64px" data-nl-ext-url="' + esc(t.url) + '"><span><span class="nl-report__title" style="font-size:16px">OPEN TTT</span><span class="nl-report__sub">Official site and livestream &#8599;</span></span></button></p><p class="nl-muted">An embedded player is not used because permission and reliability were not confirmed. Sando Connect does not copy, record or rebroadcast TTT content.</p>';
  }
  function moreSheet(c) {
    const o = (c && c.official) || { cityWebsite: CITY, findCouncillor: CITY + "districts.html", localBusiness: CITY + "directory.html", services: CITY + "services.html", notices: CITY + "notices.html", weatherWarnings: "https://www.metoffice.gov.tt/warnings", ttt: { url: "https://www.ttt.live/" } };
    const tile = (label, sub, attrs) => '<button type="button" class="nl-tile" ' + attrs + "><b>" + label + "</b><span>" + sub + "</span></button>";
    const ext = (label, sub, url) => tile(label, sub, 'data-nl-ext-url="' + esc(url) + '"');
    const city = (label, sub, url) => '<a class="nl-tile" href="' + esc(url) + '" data-ftn-city><b>' + label + "</b><span>" + sub + "</span></a>";
    return "<h3>Participate</h3><div class=\"nl-group\">" +
      tile("Report an issue", "Photo, location, track", 'data-nl-go="report"') + tile("Track reports", "On this device", 'data-nl-go="history"') + tile("City map", "Explore communities", 'data-nl-go="activity"') + "</div>" +
      "<h3>City</h3><div class=\"nl-group\">" + city("City website", "Return to the City site", o.cityWebsite) + city("Find my councillor", "Districts and representatives", o.findCouncillor) + city("Local business", "City directory", o.localBusiness) + city("Services and notices", "City services", o.services) + "</div>" +
      "<h3>Official</h3><div class=\"nl-group\">" + ext("Official weather warnings", "TTMS", o.weatherWarnings) + ext("FTN Events", "Wider Caribbean listings", (o.ftnEvents || "https://ftnplatform.org/events/")) + tile("Sando Pulse", "Full city statistics", 'data-nl-go="pulse"') + "</div>" +
      "<h3>Display</h3><div class=\"nl-group\">" + tile("Display and accessibility", "Day, night, contrast, effects", 'data-nl-open="display"') + "</div>";
  }
  function displaySheet() {
    const p = S.prefs;
    const seg = (key, opts) => '<div class="nl-seg" role="group" aria-label="' + key + '">' + opts.map((o) => '<button type="button" aria-pressed="' + (p[key] === o[0]) + '" data-nl-pref="' + key + '" data-nl-val="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    return '<h3>Edition</h3>' + seg("edition", [["civic", "Civic"], ["neural", "Neural"]]) + '<p class="nl-muted">Same content and features in both. Civic uses monochrome city photography and Trinidad-red accents. Neural suspends translucent controls over a hardware-inspired backdrop. Your choice is remembered on this device only.</p>' +
      '<h3>Theme</h3>' + seg("theme", [["auto", "Auto (day/night)"], ["day", "Day"], ["night", "Night"]]) +
      "<h3>Contrast</h3>" + seg("contrast", [["standard", "Standard"], ["high", "High contrast"]]) +
      "<h3>Effects</h3>" + seg("fx", [["full", "Full"], ["reduced", "Reduced effects"]]) + '<p class="nl-muted">Reduced effects removes blur and transitions. It is also applied automatically if your device asks for reduced motion or has limited capability.</p>';
  }
  function opportunitiesSheet(c) {
    const o = (c && c.official) || {};
    return '<p class="nl-muted">Sando Connect does not list jobs or grants itself. These open FTN Opportunities and City pages, read-only. Nothing here is a recommendation or a guarantee of availability.</p><div class="nl-group">' +
      '<button type="button" class="nl-tile" data-nl-ext-url="' + esc(o.ftnOpportunities || "https://ftnplatform.org/opportunities/") + '"><b>FTN Opportunities</b><span>Jobs, grants, programmes</span></button>' +
      '<a class="nl-tile" href="' + esc(o.notices || CITY + "notices.html") + '" data-ftn-city><b>City notices</b><span>Tenders and public notices</span></a>' +
      '<a class="nl-tile" href="' + esc(o.localBusiness || CITY + "directory.html") + '" data-ftn-city><b>Local business</b><span>City directory</span></a></div>';
  }
  function cultureSheet(c) {
    const o = (c && c.official) || {};
    const ev = c && c.events && c.events.records && c.events.records[0];
    const x = (label, sub, url) => '<button type="button" class="nl-tile" data-nl-ext-url="' + esc(url) + '"><b>' + label + "</b><span>" + sub + "</span></button>";
    let h = '<p class="nl-muted">Culture and local business discovery. Verified events, recurring venue activity and general suggestions are kept separate, and nothing is invented.</p>';
    if (ev) h += "<h3>Verified event " + chip(ev.classification || "LATEST OFFICIAL") + '</h3><article class="nl-item"><h4>' + esc(ev.name) + "</h4><p>" + esc(eventWhen(ev)) + '</p><p class="nl-muted">Source: ' + extLink(ev.sourceUrl, ev.source) + " &middot; verified " + esc(ev.verifiedOn) + "</p></article>";
    h += '<h3>Recurring venue activity</h3><p class="nl-muted">Published venue hours and regular nights are under <button type="button" class="nl-link" data-nl-open="afterdark">After Dark</button>. They are not confirmed for a specific date.</p>';
    h += '<h3>FTN culture, read-only</h3><div class="nl-group">' + x("FTN Events", "Caribbean listings", o.ftnEvents || "https://ftnplatform.org/events/") + x("FTN Radio", "Listen", o.ftnRadio || "https://ftnplatform.org/radio/") + x("FTN Riddim", "Music tools", o.ftnRiddim || "https://ftnplatform.org/riddim/") + x("FTN Kaiso", "Calypso and soca", o.ftnKaiso || "https://ftnplatform.org/kaiso/") + x("FTN Screen", "Film and TV", o.ftnScreen || "https://ftnplatform.org/screen/") + "</div>";
    h += '<h3>Local business</h3><p><a class="nl-link" href="' + esc(o.localBusiness || CITY + "directory.html") + '" data-ftn-city>City business directory &rsaquo;</a></p>';
    return h;
  }

  /* Open City: Budget Clock + transparency table + adapter */
  function openCitySheet(c) {
    if (!c) return noContent();
    return '<div data-nl-oc><p class="nl-muted">Loading verified figures&hellip;</p></div>';
  }
  function debtEstimate(debt, now) {
    const time = (date) => Date.parse(date + "T00:00:00-04:00");
    const start = time(debt.latest.date);
    const elapsed = now - start;
    if (elapsed < 0 || now >= time(debt.projectUntil)) return null;
    const rate = (debt.latest.ttd - debt.previous.ttd) / (start - time(debt.previous.date));
    return Math.round((debt.latest.ttd + elapsed * rate) * debt.cityCensusPopulation / debt.nationalCensusPopulation / 10) * 10;
  }

  function debtMarkup(debt) {
    const share = debt.cityCensusPopulation / debt.nationalCensusPopulation;
    const estimate = debtEstimate(debt, Date.now());
    return '<article class="nl-item"><h4>National debt &middot; San Fernando population equivalent ' + chip("CALCULATED") + '</h4>' +
      '<p><b class="nl-debt-value" data-nl-debt>' + (estimate === null ? 'Awaiting updated figures' : esc(ttd(estimate))) + '</b></p>' +
      '<p class="nl-muted">Illustrative estimate, not a live balance, City Corporation debt, or an amount residents owe.</p>' +
      '<p class="nl-muted">Central Bank adjusted general government debt: <b>' + esc(ttd(debt.latest.ttd)) + '</b> as of ' + esc(DATE_SHORT.format(new Date(debt.latest.date + "T12:00:00-04:00"))) + '. ' +
      'The estimate extends the change from the previous fiscal year and applies San Fernando&rsquo;s 2011 population share of ' + (share * 100).toFixed(2) + '%. The projection stops at the end of December 2026.</p>' +
      '<p class="nl-muted">' + extLink(debt.debtSource, "Central Bank debt series") + ' &middot; ' + extLink(debt.populationSource, "CSO census, Table 1b") + '</p></article>';
  }

  function fillOpenCity() {
    const host = $(S.sheet, "[data-nl-oc]");
    if (!host || !window.SandoPulse) return;
    const c = S.content;
    window.SandoPulse.loadRegistry().then(() => {
      if (!host.isConnected) return;
      const I = window.SandoPulse._internals;
      let h = '<p class="nl-muted">' + esc(c.openCity.note) + "</p>";
      const b = I.computeBudget(new Date());
      if (b) {
        h += '<article class="nl-item"><h4>Municipal Budget Clock ' + chip("CALCULATED") + '</h4><p><b data-nl-accrued style="font-size:26px">' + esc(ttd(b.accrued, 2)) + '</b></p><p class="nl-muted">Illustrative allocation pace of the FY2027 recurrent estimate at an even daily rate. It is not spending, not cash received and not debt. Day ' + b.dayNumber + " of " + b.days + " (" + (b.fraction * 100).toFixed(1) + "% of the fiscal year, 1 Oct 2026 to 30 Sep 2027).</p><p class=\"nl-muted\">Per day " + esc(ttd(b.daily)) + " &middot; per second " + esc(ttd(b.perSecond, 2)) + ".</p></article>";
      }
      const debt = c.openCity.nationalDebt;
      if (debt) {
        h += debtMarkup(debt);
        h += '<p class="nl-muted">The population and household figures are from the last census in 2011. ' + extLink(debt.censusUpdateSource, "The CSO is preparing the 2027 census") + '.</p>';
      }
      h += "<h3>Transparency</h3>";
      c.openCity.rows.forEach((r) => {
        if (r.state === "metric") {
          const m = I.metric(r.metricId);
          h += '<div class="nl-item"><p><b>' + esc(r.label) + "</b></p>" + (m ? "<p>" + esc(ttd(m.value)) + " " + chip(m.classification) + '</p><p class="nl-muted">' + esc(m.referencePeriod || "") + " &middot; " + extLink(m.sourceUrl, m.sourceOrganization) + " &middot; verified " + esc(m.verificationDate) + "</p>" : '<p class="nl-muted">Not loaded.</p>') + "</div>";
        } else {
          h += '<div class="nl-item"><p><b>' + esc(r.label) + '</b></p><p class="nl-muted">' + esc(r.text) + "</p></div>";
        }
      });
      const pubs = (c.openCity.adapter && c.openCity.adapter.publications) || [];
      if (pubs.length) {
        h += "<h3>Published documents</h3>";
        pubs.forEach((p) => { h += '<article class="nl-item"><h4>' + esc(p.title) + "</h4><p>" + esc(p.category) + " &middot; " + esc(p.period) + (p.value != null ? " &middot; " + esc(p.value) + " " + esc(p.unit) : "") + " " + chip(p.classification) + '</p><p class="nl-muted">' + extLink(p.sourceUrl, p.sourceOrganization) + " &middot; published " + esc(p.publicationDate) + " &middot; verified " + esc(p.verifiedOn) + "</p></article>"; });
      } else {
        h += '<p class="nl-muted">No machine-readable financial publication from the Corporation is connected yet. When one is published it is added as a read-only record and appears here with its source and date.</p>';
      }
      h += "<h3>Links</h3><ul class=\"nl-plain\">" + c.openCity.links.map((l) => "<li>" + extLink(l.url, l.name) + "</li>").join("") + "</ul>";
      host.innerHTML = h;
      const acc = $(host, "[data-nl-accrued]");
      const debtValue = $(host, "[data-nl-debt]");
      if (S.sheetTimer) clearInterval(S.sheetTimer);
      if ((acc || debtValue) && S.prefs.fx === "full" && !reduceMotion()) {
        S.sheetTimer = setInterval(() => {
          if (!visible() || !host.isConnected) return;
          const now = new Date();
          const budget = acc && I.computeBudget(now);
          if (budget) acc.textContent = ttd(budget.accrued, 2);
          if (debtValue) {
            const value = debtEstimate(debt, now.getTime());
            debtValue.textContent = value === null ? "Awaiting updated figures" : ttd(value);
          }
        }, 1000);
      }
    });
  }

  function focusables(root) { return $$(root, 'a[href],button:not([disabled]),summary,[tabindex]:not([tabindex="-1"])').filter((e) => e.offsetParent !== null); }
  function openSheet(id, opts) {
    if (!S.root || !SHEET_TITLES[id]) return;
    closeSheet(true);
    S.sheetOpener = opts?.opener || document.activeElement;
    S.sheetTab = opts && opts.tab ? opts.tab : null;
    S.sheetId = id;
    const el = document.createElement("div");
    el.className = "nl-sheet";
    el.dataset.nlSheet = id;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "nlSheetTitle");
    el.innerHTML = '<div class="nl-sheet__panel" data-nl-panel><div class="nl-sheet__head"><h2 id="nlSheetTitle">' + esc(SHEET_TITLES[id]) + '</h2><button type="button" class="nl-iconbtn" data-nl-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 5l14 14M19 5L5 19"/></svg></button></div><div data-nl-body></div></div>';
    S.root.appendChild(el);
    S.sheet = el;
    document.body.classList.add("nl-sheet-open");
    fillSheet(id);
    const first = $(el, "[data-nl-close]");
    if (first) first.focus();
    if (id === "weather") {
      animateForecast(el, S.sheetOpener);
      wxLoad(false);
    }
    if (id === "national") natLoad();
    if (id === "opencity") fillOpenCity();
  }
  function animateForecast(sheet, opener) {
    if (!opener?.matches(".nl-wxbtn") || S.prefs.fx !== "full" ||
        S.prefs.contrast === "high" || reduceMotion()) return;
    const panel = $(sheet, "[data-nl-panel]");
    if (!panel?.animate) return;
    const origin = opener.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const offset = origin.top + origin.height / 2 - bounds.top;
    const center = origin.left + origin.width / 2 - bounds.left;
    panel.animate([
      { opacity: 0, transform: "translateY(" + Math.max(-28, Math.min(28, offset)) + "px) scale(.96)", transformOrigin: center + "px top" },
      { opacity: 1, transform: "none", transformOrigin: center + "px top" }
    ], { duration: 205, easing: "cubic-bezier(.2,.7,.2,1)" });
  }
  function fillSheet(id) {
    const body = $(S.sheet, "[data-nl-body]");
    if (body) body.innerHTML = sheetBody(id);
  }
  function refreshSheet(id) { if (S.sheet && S.sheetId === id) { fillSheet(id); if (id === "opencity") fillOpenCity(); } }
  function closeSheet(silent) {
    if (S.sheetTimer) { clearInterval(S.sheetTimer); S.sheetTimer = null; }
    if (S.sheet) { S.sheet.remove(); S.sheet = null; S.sheetId = null; }
    document.body.classList.remove("nl-sheet-open");
    if (!silent && S.sheetOpener && S.sheetOpener.focus && S.sheetOpener.isConnected) { try { S.sheetOpener.focus(); } catch (e) { /* element gone */ } }
  }

  /* ---------------- navigation ---------------- */

  function go(target) {
    closeSheet(true);
    if (window.FTNUI && window.FTNUI.showSection) { window.FTNUI.showSection(target); return; }
    location.hash = "#" + target;
  }

  /* ---------------- markup ---------------- */

  function reportButton() {
    return '<div data-nl="report"><button type="button" class="nl-report" data-nl-go="report">' +
      '<svg class="nl-report__sym" viewBox="0 0 40 40" aria-hidden="true" focusable="false"><path d="M20 4c-6.6 0-12 5.1-12 11.5C8 23.6 20 36 20 36s12-12.4 12-20.5C32 9.1 26.6 4 20 4z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 11v8" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="20" cy="24" r="1.8" fill="currentColor"/></svg>' +
      '<span class="nl-report__copy"><span class="nl-report__title">Report an issue</span><span class="nl-report__sub">Review reports stay on this device</span></span><span class="nl-report__arrow" aria-hidden="true">&rarr;</span></button></div>';
  }
  function dockMarkup() {
    const b = (attrs, icon, label, cls) => '<button type="button" ' + attrs + (cls ? ' class="' + cls + '"' : "") + ">" + icon + "<span>" + label + "</span></button>";
    return '<nav class="nl-dock" aria-label="Main">' +
      b('data-nl-home aria-current="page"', ICON.city, "Home") + b('data-nl-open="happening"', ICON.cal, "Happening") + b('data-nl-go="report"', ICON.pin, "Report", "is-report") + b('data-nl-open="opencity"', ICON.coin, "Open City") + b('data-nl-open="more"', ICON.more, "More") + "</nav>";
  }
  function navPanel() {
    const t = (attrs, icon, label) => '<button type="button" class="nl-nav__i" ' + attrs + ">" + icon + "<span>" + label + "</span></button>";
    return '<nav class="nl-card nl-nav" aria-label="Explore Sando">' +
      t('data-nl-open="afterdark"', ICON.moon, "After Dark") + t('data-nl-open="legends"', ICON.star, "Legends") + t('data-nl-open="young"', ICON.spark, "Young Sando") + t('data-nl-open="opportunities"', ICON.brief, "Opportunities") +
      t('data-nl-open="culture"', ICON.note, "Culture") + t('data-nl-open="national"', ICON.chart, "National") + t('data-nl-go="history"', ICON.list, "My reports") + t('data-nl-open="ttt"', ICON.tv, "Watch TTT") + "</nav>";
  }
  function build() {
    const now = new Date();
    S.host.innerHTML =
      '<div class="nl-root" data-nl-root>' +
      '<div class="nl-hardware" aria-hidden="true"><i></i><i></i><i></i></div>' +
      '<div class="nl-wrap"><header class="nl-top"><a class="nl-crest" href="' + CITY + '" data-ftn-city aria-label="San Fernando City website"><img src="assets/brand/san-fernando-crest-clear.png" alt="San Fernando crest" width="40" height="40"></a>' +
      '<div class="nl-title"><b>Sando Connect</b><span>City of San Fernando</span></div>' +
      '<div class="nl-chips"><span class="nl-offline" data-nl-offline role="status">Offline</span><button type="button" class="nl-quick-report" data-nl-go="report" hidden>Report</button><button type="button" class="nl-iconbtn nl-edition-btn" data-nl-open="display" aria-haspopup="dialog" aria-label="Display and accessibility">' + ICON.set + '<span aria-hidden="true" data-nl-edition-label></span></button></div></header>' +
      '<main class="nl-stack" id="nlMain">' +
      clockMarkup(now) + reportButton() + navPanel() +
      '<section class="nl-card" data-nl="perf" aria-labelledby="nlPerfT"><div class="nl-card__head"><h2 id="nlPerfT">How San Fernando is performing</h2></div><div data-nl-pulse></div></section>' +
      '<section class="nl-card" data-nl="national" aria-labelledby="nlNatT"><div class="nl-card__head"><h2 id="nlNatT">How Trinidad and Tobago is performing</h2></div><div data-nl-national><p class="nl-muted">Loading national figures&hellip;</p></div><button type="button" class="nl-link" data-nl-open="national">Sources and method &rsaquo;</button></section>' +
      '<section class="nl-card" data-nl="factoid" aria-labelledby="nlFactT"><div class="nl-card__head"><h2 id="nlFactT">Did you know, Sando?</h2></div><div data-nl-fact></div></section>' +
      '<section class="nl-card" data-nl="now" aria-labelledby="nlNowT"><div class="nl-card__head"><h2 id="nlNowT">Happening in Sando</h2><span class="nl-chip nl-chip--official">VERIFIED ONLY</span></div><div data-nl-now></div></section>' +
      "</main></div>" + dockMarkup() + "</div>";
    S.root = $(S.host, "[data-nl-root]");
    applyPrefs();
    bind();
  }

  /* ---------------- events ---------------- */

  function bind() {
    const root = S.root;
    if ("IntersectionObserver" in window) {
      const quickReport = $(root, ".nl-quick-report");
      const report = $(root, '[data-nl="report"]');
      const top = $(root, ".nl-top");
      const observer = new IntersectionObserver(([entry]) => {
        const compact = !entry.isIntersecting && entry.boundingClientRect.bottom < top.getBoundingClientRect().bottom;
        top.classList.toggle("is-compact", compact);
        quickReport.hidden = !compact;
      }, { rootMargin: "-64px 0px 0px 0px" });
      observer.observe(report);
    }
    root.addEventListener("click", (e) => {
      const t = e.target;
      if (t.closest("[data-nl-home]")) { e.preventDefault(); go("home"); window.scrollTo({ top: 0, behavior: "instant" }); return; }
      const open = t.closest("[data-nl-open]");
      if (open) { e.preventDefault(); openSheet(open.getAttribute("data-nl-open"), { tab: open.getAttribute("data-nl-tab"), opener: open }); return; }
      const g = t.closest("[data-nl-go]");
      if (g) { e.preventDefault(); go(g.getAttribute("data-nl-go")); return; }
      const ex = t.closest("[data-nl-ext-url]");
      if (ex) { e.preventDefault(); openExternal(ex.getAttribute("data-nl-ext-url")); return; }
      const ext = t.closest("a[data-nl-ext]");
      if (ext && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { e.preventDefault(); openExternal(ext.href); return; }
      if (t.closest("[data-nl-close]")) { closeSheet(); return; }
      if (t.closest("[data-nl-wx-retry]")) { wxLoad(true); return; }
      const range = t.closest("[data-nl-wx-days]");
      if (range) {
        S.wxDays = Number(range.dataset.nlWxDays);
        fillSheet("weather");
        $(S.sheet, '[data-nl-wx-days][aria-pressed="true"]')?.focus();
        return;
      }
      const tab = t.closest("[data-nl-tab-set]");
      if (tab) { S.sheetTab = tab.getAttribute("data-nl-tab-set"); fillSheet("happening"); const nb = $(S.sheet, '[aria-selected="true"]'); if (nb) nb.focus(); return; }
      const pref = t.closest("[data-nl-pref]");
      if (pref) {
        S.prefs[pref.getAttribute("data-nl-pref")] = pref.getAttribute("data-nl-val");
        savePrefs(); applyPrefs();
        fillSheet("display");
        $(S.sheet, '[data-nl-pref="' + pref.dataset.nlPref + '"][aria-pressed="true"]')?.focus();
        return;
      }
      if (S.sheet && t === S.sheet) closeSheet();
    });
    root.addEventListener("keydown", (e) => {
      if (!S.sheet) return;
      if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
      if (e.key === "Tab") {
        const f = focusables(S.sheet);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    if (!S.bound) {
      S.bound = true;
      document.addEventListener("visibilitychange", () => { if (visible()) { startTick(); const c = readWxCache(); if (!c || Date.now() - c.at > WX_TTL) wxLoad(false); } else stopTick(); });
      window.addEventListener("online", setOffline);
      window.addEventListener("offline", setOffline);
      document.addEventListener("ui:sectionChanged", (ev) => syncActive(ev && ev.detail && ev.detail.section));
    }
    setOffline();
  }
  function setOffline() { const o = S.root && $(S.root, "[data-nl-offline]"); if (o) { const off = navigator.onLine === false; o.classList.toggle("is-on", off); o.textContent = off ? "Offline: showing saved info" : "Offline"; } }
  function syncActive(section) {
    const home = document.getElementById("homeSection");
    const on = section ? section === "home" : !!(home && !home.classList.contains("hidden") && !home.hidden);
    document.body.classList.toggle("nl-on", on);
    if (!on) closeSheet(true);
    if (on) { startTick(); applyPrefs(); } else stopTick();
  }
  function startTick() { stopTick(); if (S.root) S.tick = setInterval(() => { if (visible()) tickClock(); }, 15000); }
  function stopTick() { if (S.tick) { clearInterval(S.tick); S.tick = null; } }

  /* ---------------- public ---------------- */

  function mount(host) {
    if (!host) return false;
    if (S.root && S.root.isConnected && S.host === host) { syncActive(); return true; }
    S.host = host;
    loadPrefs();
    build();
    document.body.classList.add("nl-on");
    startTick();
    loadContent().then(() => {
      if (!S.root || !S.root.isConnected) return;
      renderNow(); renderFactoid(); renderWeather();
    });
    renderNow();
    wxLoad(false);
    natLoad();
    const ph = $(S.root, "[data-nl-pulse]");
    if (ph && window.SandoPulse && window.SandoPulse.mountHome) window.SandoPulse.mountHome(ph);
    else if (ph) ph.innerHTML = '<p class="nl-muted">City statistics are not available right now.</p>';
    return true;
  }

  window.SandoNeural = Object.freeze({
    VERSION, mount, openSheet, closeSheet,
    _internals: Object.freeze({ normalizeMet, buckets, nationalFigures, phaseFor, factoidOfDay: (d) => factoidOfDay(d), parts, eventWhen, prefs: () => S.prefs, _setEdition: (e) => { S.prefs.edition = e; applyPrefs(); } })
  });
})();
