/* Sando Connect — The Neural Layer (home experience)
   Browser global: window.SandoNeural

   What it is: an artistic simulation. The screen is styled as a transparent, glass civic device
   with stylised internal components. It does not read, detect or claim anything about the real
   inside of the phone, and it does not fingerprint. The device style is a user choice
   (default: universal). The only device-related code is a button the visitor presses to
   suggest a style from their own browser's user-agent string; nothing is sent or stored
   except the style they pick.

   Data rules: every figure is labelled LIVE / LATEST OFFICIAL / HISTORICAL / FORECAST /
   CALCULATED / ESTIMATED / DEMONSTRATION, with source, scope, period and verification date.
   Static data is never labelled LIVE. Unavailable data says so.

   No analytics, no tracking, no profiling, no cookies. Local storage holds only display
   preferences and a short-lived cache of public weather. Consent is requested by ui.js only
   when a visitor starts a report or news tip. */
(function () {
  "use strict";

  const VERSION = "1.0.0-neural";
  const TZ = "America/Port_of_Spain";
  const LAT = 10.2796;
  const LON = -61.4684;
  const PREF_KEY = "sando_neural_prefs_v1";
  const WX_KEY = "sando_neural_wx_v1";
  const WX_TTL = 15 * 60 * 1000;
  const WX_URL =
    "https://api.open-meteo.com/v1/forecast?latitude=" + LAT + "&longitude=" + LON +
    "&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day" +
    "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset" +
    "&timezone=America%2FPort_of_Spain&forecast_days=7";
  const CITY = "https://ftnplatform.org/sando/";
  const DEVICES = {
    universal: "Universal transparent device",
    samsung: "Samsung Galaxy style",
    iphone: "iPhone style",
    xiaomi: "Xiaomi / Redmi style",
    android: "Other Android style"
  };

  const S = {
    root: null, host: null, content: null, prefs: null,
    wx: null, wxState: "idle", wxBusy: false, wxErr: null,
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
    const m = { "LIVE": "live", "LATEST OFFICIAL": "official", "HISTORICAL": "historical", "FORECAST": "forecast", "CALCULATED": "calculated", "ESTIMATED": "estimated", "DEMONSTRATION": "demo" };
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
      device: Object.prototype.hasOwnProperty.call(DEVICES, p.device) ? p.device : "universal"
    };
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
    S.root.dataset.device = S.prefs.device;
  }

  /* ---------------- transparent device (decorative SVG) ---------------- */

  const PRESETS = {
    universal: { cam: "pill", chip: [150, 240], batt: [{ x: 44, y: 400, w: 272, h: 250 }] },
    samsung: { cam: "v3", chip: [190, 230], batt: [{ x: 44, y: 380, w: 272, h: 290 }] },
    iphone: { cam: "sq", chip: [190, 250], batt: [{ x: 44, y: 400, w: 150, h: 260 }, { x: 206, y: 470, w: 110, h: 190 }] },
    xiaomi: { cam: "wide", chip: [210, 340], batt: [{ x: 44, y: 430, w: 272, h: 230 }] },
    android: { cam: "two", chip: [150, 280], batt: [{ x: 44, y: 410, w: 272, h: 260 }] }
  };
  function lens(cx, cy, r) { return '<circle class="nl-dv-lens" cx="' + cx + '" cy="' + cy + '" r="' + r + '"/><circle class="nl-dv-line" cx="' + cx + '" cy="' + cy + '" r="' + Math.round(r / 2.4) + '"/>'; }
  function cameraSvg(kind) {
    if (kind === "v3") return '<rect class="nl-dv-part" x="34" y="40" width="62" height="150" rx="31"/>' + lens(65, 76, 15) + lens(65, 115, 15) + lens(65, 154, 15);
    if (kind === "sq") return '<rect class="nl-dv-part" x="34" y="40" width="108" height="108" rx="28"/>' + lens(66, 70, 17) + lens(112, 70, 17) + lens(89, 114, 17);
    if (kind === "wide") return '<rect class="nl-dv-part" x="34" y="40" width="176" height="84" rx="24"/>' + lens(86, 82, 30) + lens(160, 66, 13) + lens(160, 100, 13);
    if (kind === "two") return '<rect class="nl-dv-part" x="34" y="40" width="100" height="54" rx="27"/>' + lens(62, 67, 16) + lens(106, 67, 16);
    return '<rect class="nl-dv-part" x="110" y="38" width="140" height="46" rx="23"/>' + lens(150, 61, 14) + lens(210, 61, 14);
  }
  function phoneSvg(key) {
    const p = PRESETS[key] || PRESETS.universal;
    let s = '<svg class="nl-phone" viewBox="0 0 360 780" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">';
    s += '<rect class="nl-dv-frame" x="5" y="5" width="350" height="770" rx="46"/><rect class="nl-dv-part" x="18" y="18" width="324" height="744" rx="34"/>';
    s += '<path class="nl-dv-line" d="M18 120 Q180 100 342 120M18 700 Q180 722 342 700M30 22 L30 70M330 22 L330 70M30 740 L30 700M330 740 L330 700"/>';
    s += cameraSvg(p.cam);
    const cx = p.chip[0], cy = p.chip[1];
    s += '<rect class="nl-dv-glow" x="' + cx + '" y="' + cy + '" width="72" height="72" rx="10"/><rect class="nl-dv-line" x="' + (cx + 14) + '" y="' + (cy + 14) + '" width="44" height="44" rx="6"/>';
    s += '<path class="nl-dv-line" d="M' + cx + " " + (cy + 20) + " H30 M" + cx + " " + (cy + 52) + " H30 M" + (cx + 72) + " " + (cy + 20) + " H330 M" + (cx + 72) + " " + (cy + 52) + " H330 M" + (cx + 20) + " " + cy + " V150 M" + (cx + 52) + " " + (cy + 72) + " V400" + '"/>';
    p.batt.forEach((b) => {
      s += '<rect class="nl-dv-batt" x="' + b.x + '" y="' + b.y + '" width="' + b.w + '" height="' + b.h + '" rx="20"/>';
      s += '<path class="nl-dv-line" d="M' + (b.x + 20) + " " + (b.y + b.h / 3) + " H" + (b.x + b.w - 20) + " M" + (b.x + 20) + " " + (b.y + (2 * b.h) / 3) + " H" + (b.x + b.w - 20) + '"/>';
    });
    const b0 = p.batt[0];
    s += '<circle class="nl-dv-line" cx="' + (b0.x + b0.w / 2) + '" cy="' + (b0.y + b0.h / 2) + '" r="46"/><circle class="nl-dv-line" cx="' + (b0.x + b0.w / 2) + '" cy="' + (b0.y + b0.h / 2) + '" r="30"/>';
    s += '<path class="nl-dv-line" d="M180 670 V742 M150 742 h60 v12 h-60 z M120 748 h8 M138 748 h8 M214 748 h8 M232 748 h8"/>';
    s += '<circle class="nl-dv-line" cx="34" cy="34" r="4"/><circle class="nl-dv-line" cx="326" cy="34" r="4"/><circle class="nl-dv-line" cx="34" cy="746" r="4"/><circle class="nl-dv-line" cx="326" cy="746" r="4"/>';
    s += "</svg>";
    return s;
  }
  function surfaceSvg() {
    let s = '<svg class="nl-surface" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">';
    s += '<rect class="nl-dv-frame" x="20" y="20" width="1560" height="860" rx="40"/><rect class="nl-dv-part" x="44" y="44" width="1512" height="812" rx="28"/>';
    for (let i = 0; i < 6; i++) s += '<rect class="nl-dv-line" x="' + (80 + i * 245) + '" y="80" width="225" height="90" rx="14"/>';
    s += '<rect class="nl-dv-batt" x="80" y="640" width="560" height="190" rx="22"/><rect class="nl-dv-glow" x="760" y="360" width="120" height="120" rx="16"/><rect class="nl-dv-line" x="786" y="386" width="68" height="68" rx="8"/>';
    s += '<path class="nl-dv-line" d="M760 420 H80 M880 420 H1520 M820 360 V170 M820 480 V640 M1000 640 H1520 V830 H1000 Z"/>';
    s += '<circle class="nl-dv-lens" cx="1500" cy="110" r="14"/><circle class="nl-dv-line" cx="1500" cy="110" r="6"/><circle class="nl-dv-line" cx="100" cy="800" r="6"/><circle class="nl-dv-line" cx="1500" cy="800" r="6"/>';
    s += "</svg>";
    return s;
  }
  function deviceMarkup() { return phoneSvg(S.prefs.device) + surfaceSvg(); }

  /* ---------------- clock + sun ---------------- */

  function sunFor(date) {
    try { return window.SandoPulse && window.SandoPulse._internals ? window.SandoPulse._internals.sunTimes(date) : null; } catch (e) { return null; }
  }
  function frac(date) { const p = parts(date); return (p.hour * 3600 + p.minute * 60 + p.second) / 86400; }
  function polar(f, r) { const a = f * 2 * Math.PI - Math.PI / 2; return [44 + r * Math.cos(a), 44 + r * Math.sin(a)]; }
  function arcPath(f1, f2, r) {
    const a = polar(f1, r), b = polar(f2, r);
    const large = ((f2 - f1 + 1) % 1) > 0.5 ? 1 : 0;
    return "M" + a[0].toFixed(2) + " " + a[1].toFixed(2) + " A" + r + " " + r + " 0 " + large + " 1 " + b[0].toFixed(2) + " " + b[1].toFixed(2);
  }
  function orbitSvg(now) {
    const sun = sunFor(now);
    const n = polar(frac(now), 36);
    let arc = "";
    if (sun) arc = '<path class="d" d="' + arcPath(frac(sun.sunrise), frac(sun.sunset), 36) + '"/>';
    return '<svg class="nl-orbit" viewBox="0 0 88 88" aria-hidden="true" focusable="false"><circle class="t" cx="44" cy="44" r="36"/>' + arc + '<circle class="n" cx="' + n[0].toFixed(2) + '" cy="' + n[1].toFixed(2) + '" r="5"/><text x="44" y="48" text-anchor="middle" font-size="10" fill="#b9c9c6" font-family="Inter,sans-serif">24h</text></svg>';
  }
  function clockMarkup(now) {
    const p = parts(now);
    const hh = String(p.hour).padStart(2, "0"), mm = String(p.minute).padStart(2, "0"), ss = String(p.second).padStart(2, "0");
    return '<div class="nl-card" data-nl="clock">' +
      '<div class="nl-clock" data-nl-orbit>' + orbitSvg(now) +
      "<div>" +
      '<p class="nl-time" aria-hidden="true"><span data-nl-hm>' + hh + ":" + mm + '</span><span data-nl-ss>:' + ss + '</span><small>AST</small></p>' +
      '<p class="nl-sr" data-nl-sr-time>San Fernando time ' + hh + ":" + mm + ", Atlantic Standard Time.</p>" +
      '<p class="nl-date" data-nl-date>' + esc(DATE_LONG.format(now)) + "</p>" +
      '<p class="nl-zone">San Fernando &middot; Atlantic Standard Time (UTC&minus;4)</p>' +
      "</div></div>" +
      '<details class="nl-details" data-nl-sun><summary>Sunrise, sunset and daylight</summary><div data-nl-sunbody></div></details>' +
      "</div>";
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
    const hm = $(S.root, "[data-nl-hm]"), ss = $(S.root, "[data-nl-ss]");
    if (!hm || !ss) return;
    const hh = String(p.hour).padStart(2, "0"), mm = String(p.minute).padStart(2, "0");
    const newHm = hh + ":" + mm;
    ss.textContent = ":" + String(p.second).padStart(2, "0");
    if (hm.textContent !== newHm) {
      hm.textContent = newHm;
      const sr = $(S.root, "[data-nl-sr-time]");
      if (sr) sr.textContent = "San Fernando time " + newHm + ", Atlantic Standard Time.";
      const d = $(S.root, "[data-nl-date]");
      if (d) d.textContent = DATE_LONG.format(now);
      const orb = $(S.root, "[data-nl-orbit]");
      if (orb) orb.firstElementChild.outerHTML = orbitSvg(now);
      const sb = $(S.root, "[data-nl-sunbody]");
      if (sb && sb.parentElement.open) sb.innerHTML = sunBody(now);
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
  function readWxCache() { try { const j = JSON.parse(localStorage.getItem(WX_KEY) || "null"); return j && j.data && j.at ? j : null; } catch (e) { return null; } }
  function validWx(j) { return j && j.current && typeof j.current.temperature_2m === "number" && j.daily && Array.isArray(j.daily.time) && j.daily.time.length >= 2; }

  function wxLoad(force) {
    const cached = readWxCache();
    if (cached && validWx(cached.data) && !force && Date.now() - cached.at < WX_TTL) {
      S.wx = cached; S.wxState = "ok"; renderWeather(); return;
    }
    if (S.wxBusy) return;
    if (cached && validWx(cached.data) && !S.wx) { S.wx = cached; S.wxState = "stale"; renderWeather(); }
    S.wxBusy = true;
    if (!S.wx) { S.wxState = "loading"; renderWeather(); }
    const ctl = typeof AbortController === "function" ? new AbortController() : null;
    const to = setTimeout(() => ctl && ctl.abort(), 6000);
    fetch(WX_URL, { signal: ctl ? ctl.signal : undefined, cache: "no-store" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((j) => {
        if (!validWx(j)) throw new Error("unexpected response");
        S.wx = { at: Date.now(), data: j }; S.wxState = "ok"; S.wxErr = null;
        try { localStorage.setItem(WX_KEY, JSON.stringify(S.wx)); } catch (e) { /* cache is optional */ }
      })
      .catch((e) => {
        S.wxErr = String((e && e.message) || e);
        S.wxState = S.wx ? "stale" : "error";
      })
      .finally(() => { clearTimeout(to); S.wxBusy = false; renderWeather(); refreshSheet("weather"); });
  }
  function wxUpdatedText() {
    if (!S.wx) return "";
    const mins = Math.max(0, Math.round((Date.now() - S.wx.at) / 60000));
    return "Updated " + HM.format(new Date(S.wx.at)) + " AST" + (mins > 0 ? " (" + mins + " min ago)" : "");
  }
  function weatherMarkup() {
    const head = '<div class="nl-card__head"><h2>Weather</h2><span>' + chip(S.wxState === "stale" ? "FORECAST" : "LIVE") + "</span></div>";
    if (!S.wx) {
      if (S.wxState === "loading" || S.wxState === "idle") return '<div class="nl-card" data-nl="weather">' + head + '<p class="nl-muted">Loading the San Fernando forecast&hellip;</p></div>';
      return '<div class="nl-card" data-nl="weather">' + head + '<p class="nl-muted">Weather is unavailable right now. The rest of Sando Connect still works.</p><button type="button" class="nl-link" data-nl-wx-retry>Try again</button>' + warnRow() + "</div>";
    }
    const j = S.wx.data, c = j.current, d = j.daily;
    const txt = WXT[c.weather_code] || "Conditions reported";
    const staleNote = S.wxState === "stale" ? '<p class="nl-muted" role="status">Showing the last saved forecast. ' + esc(wxUpdatedText()) + ". Refresh failed.</p>" : "";
    return '<div class="nl-card" data-nl="weather">' + head +
      '<button type="button" class="nl-row" data-nl-open="weather" aria-label="Weather now ' + Math.round(c.temperature_2m) + ' degrees, ' + esc(txt) + '. Open 7-day forecast"><span class="nl-wx-now">' + wxIcon(c.weather_code, c.is_day) +
      '<span><span class="nl-wx-temp">' + Math.round(c.temperature_2m) + "°C</span><span class=\"nl-wx-sub\" style=\"display:block\">" + esc(txt) + " &middot; feels " + Math.round(c.apparent_temperature) + "°</span></span></span><span>7-day &rsaquo;</span></button>" +
      '<div class="nl-wx-grid"><div><b>Today</b>' + Math.round(d.temperature_2m_max[0]) + "° / " + Math.round(d.temperature_2m_min[0]) + '°</div><div><b>Rain chance</b>' + (d.precipitation_probability_max[0] == null ? "n/a" : d.precipitation_probability_max[0] + "%") + "</div><div><b>Tomorrow</b>" + Math.round(d.temperature_2m_max[1]) + "° / " + Math.round(d.temperature_2m_min[1]) + "°</div></div>" +
      warnRow() + staleNote +
      '<p class="nl-muted">Model forecast from Open-Meteo.com. ' + esc(wxUpdatedText()) + "</p></div>";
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
    old.replaceWith(tmp.firstElementChild);
  }
  function weatherSheet() {
    if (!S.wx) return '<p>Weather is unavailable right now.</p><button type="button" class="nl-link" data-nl-wx-retry>Try again</button>' + warnRow();
    const j = S.wx.data, d = j.daily;
    let list = '<ul class="nl-days">';
    for (let i = 0; i < d.time.length; i++) {
      const dt = new Date(d.time[i] + "T12:00:00-04:00");
      const lab = i === 0 ? "Today" : i === 1 ? "Tomorrow" : DAY_NAME.format(dt) + " " + dt.getUTCDate();
      list += "<li><span>" + esc(lab) + "</span>" + wxIcon(d.weather_code[i], 1) + "<span>" + esc(WXT[d.weather_code[i]] || "") + " &middot; " + Math.round(d.temperature_2m_max[i]) + "° / " + Math.round(d.temperature_2m_min[i]) + '°</span><span class="p">' + (d.precipitation_probability_max[i] == null ? "" : d.precipitation_probability_max[i] + "% rain") + "</span></li>";
    }
    list += "</ul>";
    const sunr = new Date(d.sunrise[0] + "-04:00"), suns = new Date(d.sunset[0] + "-04:00");
    return '<p class="nl-muted">' + chip("LIVE") + " now " + chip("FORECAST") + " daily outlook. " + esc(wxUpdatedText()) + (S.wxState === "stale" ? ". Refresh failed, showing saved data." : ".") + "</p>" + list +
      '<h3>Sun</h3><p>Sunrise ' + HM.format(sunr) + " &middot; Sunset " + HM.format(suns) + "</p>" + warnRow() +
      '<h3>Source</h3><p>Open-Meteo.com model forecast for San Fernando (' + LAT + ", " + LON + "), 7 days. Open-Meteo data is licensed CC BY 4.0. A 10-day outlook is not offered because accuracy falls off past about a week. This is a computer model forecast, not an official Trinidad and Tobago Meteorological Service forecast.</p>" +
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
      if (!isFinite(s) || !isFinite(en)) return;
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
    const n = (b.upcoming[0] || b.week[0]);
    return n ? n.name + " (" + eventWhen(n) + ")" : null;
  }
  function renderNow() {
    const host = $(S.root, "[data-nl-now]");
    if (!host) return;
    const now = new Date();
    const ph = phaseFor(now);
    const reg = S.content && S.content.events ? S.content.events.records : [];
    const b = buckets(reg, now);
    const rows = [["today", "Today"], ["tonight", "Tonight"], ["tomorrow", "Tomorrow"], ["week", "This week"]];
    const emph = ph === "evening" || ph === "night" ? "tonight" : "today";
    host.innerHTML = '<ul class="nl-rows">' + rows.map((r) => {
      const n = b[r[0]].length;
      return '<li><button type="button" class="nl-row" data-nl-open="happening" data-nl-tab="' + r[0] + '"' + (r[0] === emph ? ' aria-current="true"' : "") + "><b>" + r[1] + "</b><span>" + (n ? n + " verified" : "None verified") + "</span></button></li>";
    }).join("") + "</ul>" + '<p class="nl-muted">' + (nextText(b) ? "Next: " + esc(nextText(b)) : "No verified upcoming San Fernando event in the sources reviewed.") + '</p><button type="button" class="nl-link" data-nl-open="afterdark">What to do tonight &rsaquo;</button>';
  }

  /* ---------------- National Pulse ---------------- */

  function natLoad() {
    if (S.natState === "loading" || S.natState === "ok") return;
    S.natState = "loading";
    const get = (u) => fetch(u, { cache: "no-cache" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); }).catch(() => null);
    Promise.all([get("/data/crime-statistics.json"), get("/data/fx-usd-ttd.json")]).then((x) => {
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
    if (!f.murders && !f.fx) return '<p class="nl-muted">National figures could not be loaded. Try again later.</p>';
    let h = "";
    if (f.murders) {
      const m = f.murders;
      h += '<p class="nl-muted">Reported murders, Trinidad and Tobago (count, not a rate)</p><p class="nl-nat-big">' + nf0.format(m.count) + ' <span class="nl-trend" aria-label="' + (m.diff >= 0 ? "up " : "down ") + Math.abs(m.diff) + ' on ' + m.prevYear + '">' + arrow(m.pct) + " " + signed(m.diff, 0) + " (" + signed(m.pct, 1) + "%)</span></p>" +
        '<p class="nl-muted">Calendar year ' + m.year + " against calendar year " + m.prevYear + " (" + nf0.format(m.prevCount) + "), identical full-year periods, national scope. " + chip("HISTORICAL") + " Latest full year published.</p>";
    }
    if (f.ytd) {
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
      if (f.ytd) h += "<li>Year to date: " + extLink(f.ytd.sourceUrl, f.ytd.sourceName) + ". Stored daily by FTN. Not used for comparison.</li>";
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
    set: '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></svg>'
  };
  const SHEET_TITLES = { weather: "Weather in San Fernando", happening: "Happening in Sando", afterdark: "Sando After Dark", legends: "Sando Legends", young: "Young Sando", opencity: "Open City", national: "National Pulse", ttt: "Watch TTT", more: "More services", display: "Display and accessibility" };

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
    if (!list.length) h += '<div class="nl-item"><p><b>No verified San Fernando event in this window.</b></p><p class="nl-muted">Nothing is listed unless a public source was read and checked. Expired events are removed automatically.</p></div>';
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
      h += '<article class="nl-item"><h4>' + esc(v.name) + "</h4><p>" + esc(v.category) + " &middot; " + esc(v.audience) + "</p><p>" + esc(v.detail) + '</p><p class="nl-muted">Hours: ' + esc(v.hours) + " &middot; Tonight: " + esc(v.tonight) + "<br>Source: " + extLink(v.sourceUrl, v.source) + " &middot; verified " + esc(v.verifiedOn) + "</p></article>";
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
      "<h3>Know</h3><div class=\"nl-group\">" +
      tile("Happening in Sando", "Today to upcoming", 'data-nl-open="happening"') + tile("After Dark", "What to do tonight", 'data-nl-open="afterdark"') + tile("Sando Pulse", "Full city statistics", 'data-nl-go="pulse"') + tile("Open City", "Municipal finance", 'data-nl-open="opencity"') + tile("National Pulse", "Trinidad and Tobago", 'data-nl-open="national"') + tile("Sando Legends", "People and history", 'data-nl-open="legends"') + tile("Young Sando", "Sport, study, skills", 'data-nl-open="young"') + tile("Weather", "7-day forecast", 'data-nl-open="weather"') + "</div>" +
      "<h3>Watch</h3><div class=\"nl-group\">" + tile("Watch TTT", "Official site", 'data-nl-open="ttt"') + ext("Official weather warnings", "TTMS", o.weatherWarnings) + "</div>" +
      "<h3>Display</h3><div class=\"nl-group\">" + tile("Display and accessibility", "Day, night, contrast, effects", 'data-nl-open="display"') + "</div>";
  }
  function displaySheet() {
    const p = S.prefs;
    const seg = (key, opts) => '<div class="nl-seg" role="group" aria-label="' + key + '">' + opts.map((o) => '<button type="button" aria-pressed="' + (p[key] === o[0]) + '" data-nl-pref="' + key + '" data-nl-val="' + o[0] + '">' + o[1] + "</button>").join("") + "</div>";
    return '<h3>Theme</h3>' + seg("theme", [["auto", "Auto (day/night)"], ["day", "Day"], ["night", "Night"]]) +
      "<h3>Contrast</h3>" + seg("contrast", [["standard", "Standard"], ["high", "High contrast"]]) +
      "<h3>Effects</h3>" + seg("fx", [["full", "Full"], ["reduced", "Reduced effects"]]) + '<p class="nl-muted">Reduced effects removes blur, animation and the entrance sequence. It is also used automatically if your device asks for reduced motion.</p>' +
      "<h3>Device look</h3>" + seg("device", Object.keys(DEVICES).map((k) => [k, DEVICES[k]])) +
      '<p><button type="button" class="nl-link" data-nl-match>Suggest a style for my phone</button> <span class="nl-muted" data-nl-match-out role="status"></span></p>' +
      '<p class="nl-muted">The glass device behind the screen is an artistic simulation. It does not show or detect the real inside of your phone, and nothing about your device is sent or stored. The suggestion button reads only your browser\'s own description of itself, on your tap, to pick a style locally.</p>';
  }

  /* Open City: Budget Clock + transparency table + adapter */
  function openCitySheet(c) {
    if (!c) return noContent();
    return '<div data-nl-oc><p class="nl-muted">Loading verified figures&hellip;</p></div>';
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
      if (acc && S.prefs.fx === "full" && !reduceMotion()) {
        S.sheetTimer = setInterval(() => { if (!visible() || !acc.isConnected) return; const x = I.computeBudget(new Date()); if (x) acc.textContent = ttd(x.accrued, 2); }, 1000);
      }
    });
  }

  function focusables(root) { return $$(root, 'a[href],button:not([disabled]),summary,[tabindex]:not([tabindex="-1"])').filter((e) => e.offsetParent !== null); }
  function openSheet(id, opts) {
    if (!S.root || !SHEET_TITLES[id]) return;
    closeSheet(true);
    S.sheetOpener = document.activeElement;
    S.sheetTab = opts && opts.tab ? opts.tab : null;
    S.sheetId = id;
    const el = document.createElement("div");
    el.className = "nl-sheet";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.setAttribute("aria-labelledby", "nlSheetTitle");
    el.innerHTML = '<div class="nl-sheet__panel" data-nl-panel><div class="nl-sheet__head"><h2 id="nlSheetTitle">' + esc(SHEET_TITLES[id]) + '</h2><button type="button" class="nl-iconbtn" data-nl-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div data-nl-body></div></div>';
    S.root.appendChild(el);
    S.sheet = el;
    document.body.classList.add("nl-sheet-open");
    fillSheet(id);
    const first = $(el, "[data-nl-close]");
    if (first) first.focus();
    if (id === "weather") wxLoad(false);
    if (id === "national") natLoad();
    if (id === "opencity") fillOpenCity();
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
      '<svg class="nl-report__sym" viewBox="0 0 56 56" aria-hidden="true" focusable="false"><defs><linearGradient id="nlrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity=".95"/><stop offset="1" stop-color="#a8ffe0" stop-opacity=".7"/></linearGradient></defs><circle cx="28" cy="28" r="26" fill="rgba(255,255,255,.08)" stroke="url(#nlrg)" stroke-width="1.5"/><path d="M28 8c-8.3 0-15 6.4-15 14.4 0 10.2 15 25.6 15 25.6s15-15.4 15-25.6C43 14.4 36.3 8 28 8z" fill="rgba(4,40,30,.55)" stroke="url(#nlrg)" stroke-width="2"/><path d="M28 16v10" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><circle cx="28" cy="32" r="2.2" fill="#fff"/></svg>' +
      '<span><span class="nl-report__title">REPORT AN ISSUE</span><span class="nl-report__sub">Photo &middot; Location &middot; Track</span></span></button></div>';
  }
  function introMarkup() {
    return '<div class="nl-intro" data-nl-intro role="presentation"><svg viewBox="0 0 360 260" aria-hidden="true" focusable="false"><path class="nl-trace" d="M20 130 H110 L140 100 H220 L250 130 H340"/><path class="nl-trace" d="M20 90 H70 L100 60 H170 V20"/><path class="nl-trace" d="M340 170 H290 L260 200 H190 V240"/><path class="nl-trace" d="M20 170 H80 L110 200 H150"/></svg><img src="assets/brand/san-fernando-crest-clear.png" alt="" width="74" height="74"><p>Sando Connect</p></div>';
  }
  function dockMarkup() {
    const b = (attrs, icon, label, cls) => '<button type="button" ' + attrs + (cls ? ' class="' + cls + '"' : "") + ">" + icon + "<span>" + label + "</span></button>";
    return '<nav class="nl-dock" aria-label="Quick actions">' +
      b('data-nl-open="happening"', ICON.cal, "Happening") + b('data-nl-open="weather"', ICON.sun, "Weather") + b('data-nl-go="report"', ICON.pin, "Report", "is-report") + b('data-nl-open="opencity"', ICON.city, "Open City") + b('data-nl-open="more"', ICON.more, "More") + "</nav>";
  }
  function build() {
    const now = new Date();
    S.host.innerHTML =
      '<div class="nl-root" data-nl-root>' +
      '<div class="nl-device" aria-hidden="true" data-nl-device></div>' +
      (shouldIntro() ? introMarkup() : "") +
      '<div class="nl-wrap"><header class="nl-top"><a class="nl-crest" href="' + CITY + '" data-ftn-city aria-label="San Fernando City website"><img src="assets/brand/san-fernando-crest-clear.png" alt="San Fernando crest" width="46" height="46"></a>' +
      '<div class="nl-title"><b>Sando Connect</b><span>See it. Report it. Improve it.</span></div>' +
      '<div class="nl-chips"><span class="nl-offline" data-nl-offline role="status">Offline</span><button type="button" class="nl-iconbtn" data-nl-open="display" aria-label="Display and accessibility">' + ICON.set + "</button></div></header>" +
      '<main class="nl-stack" id="nlMain">' +
      clockMarkup(now) + reportButton() + weatherMarkup() +
      '<section class="nl-card" data-nl="now" aria-labelledby="nlNowT"><div class="nl-card__head"><h2 id="nlNowT">Happening in Sando</h2><span class="nl-chip nl-chip--official">VERIFIED ONLY</span></div><div data-nl-now></div></section>' +
      '<section class="nl-card" data-nl="perf" aria-labelledby="nlPerfT"><div class="nl-card__head"><h2 id="nlPerfT">How San Fernando is performing</h2></div><div data-nl-pulse></div></section>' +
      '<section class="nl-card" data-nl="national" aria-labelledby="nlNatT"><div class="nl-card__head"><h2 id="nlNatT">How Trinidad and Tobago is performing</h2></div><div data-nl-national><p class="nl-muted">Loading national figures&hellip;</p></div><button type="button" class="nl-link" data-nl-open="national">Sources and method &rsaquo;</button></section>' +
      '<section class="nl-card" data-nl="factoid" aria-labelledby="nlFactT"><div class="nl-card__head"><h2 id="nlFactT">Did you know, Sando?</h2></div><div data-nl-fact></div></section>' +
      '<section class="nl-card" data-nl="participate" aria-labelledby="nlPartT"><div class="nl-card__head"><h2 id="nlPartT">How to take part</h2></div><div class="nl-tiles">' +
      '<a class="nl-tile" href="' + CITY + 'districts.html" data-ftn-city><b>Find my councillor</b><span>City website</span></a>' +
      '<button type="button" class="nl-tile" data-nl-go="history"><b>Track my reports</b><span>On this device</span></button>' +
      '<button type="button" class="nl-tile" data-nl-open="young"><b>Young Sando</b><span>Sport, study, skills</span></button>' +
      '<button type="button" class="nl-tile" data-nl-open="ttt"><b>Watch TTT</b><span>Official site</span></button></div></section>' +
      "</main></div>" + dockMarkup() + "</div>";
    S.root = $(S.host, "[data-nl-root]");
    $(S.root, "[data-nl-device]").innerHTML = deviceMarkup();
    applyPrefs();
    bind();
  }
  function shouldIntro() {
    if (S.prefs.fx === "reduced" || S.prefs.contrast === "high" || reduceMotion()) return false;
    try { if (sessionStorage.getItem("sando_neural_intro") === "1") return false; sessionStorage.setItem("sando_neural_intro", "1"); } catch (e) { /* no storage: show once per mount */ }
    return true;
  }

  /* ---------------- events ---------------- */

  function bind() {
    const root = S.root;
    root.addEventListener("click", (e) => {
      const t = e.target;
      const intro = t.closest && t.closest("[data-nl-intro]");
      if (intro) { intro.classList.add("is-done"); return; }
      const open = t.closest("[data-nl-open]");
      if (open) { e.preventDefault(); openSheet(open.getAttribute("data-nl-open"), { tab: open.getAttribute("data-nl-tab") }); return; }
      const g = t.closest("[data-nl-go]");
      if (g) { e.preventDefault(); go(g.getAttribute("data-nl-go")); return; }
      const ex = t.closest("[data-nl-ext-url]");
      if (ex) { e.preventDefault(); openExternal(ex.getAttribute("data-nl-ext-url")); return; }
      const ext = t.closest("a[data-nl-ext]");
      if (ext && window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) { e.preventDefault(); openExternal(ext.href); return; }
      if (t.closest("[data-nl-close]")) { closeSheet(); return; }
      if (t.closest("[data-nl-wx-retry]")) { wxLoad(true); return; }
      const tab = t.closest("[data-nl-tab-set]");
      if (tab) { S.sheetTab = tab.getAttribute("data-nl-tab-set"); fillSheet("happening"); const nb = $(S.sheet, '[aria-selected="true"]'); if (nb) nb.focus(); return; }
      const pref = t.closest("[data-nl-pref]");
      if (pref) {
        S.prefs[pref.getAttribute("data-nl-pref")] = pref.getAttribute("data-nl-val");
        savePrefs(); applyPrefs();
        if (pref.getAttribute("data-nl-pref") === "device") $(S.root, "[data-nl-device]").innerHTML = deviceMarkup();
        fillSheet("display");
        return;
      }
      if (t.closest("[data-nl-match]")) {
        const ua = navigator.userAgent || "";
        const k = /iPhone|iPad|iPod/i.test(ua) ? "iphone" : /SM-|Samsung/i.test(ua) ? "samsung" : /Redmi|Xiaomi|POCO|MIUI|HyperOS/i.test(ua) ? "xiaomi" : /Android/i.test(ua) ? "android" : "universal";
        S.prefs.device = k; savePrefs(); $(S.root, "[data-nl-device]").innerHTML = deviceMarkup(); fillSheet("display");
        const out = $(S.sheet, "[data-nl-match-out]"); if (out) out.textContent = "Style set to: " + DEVICES[k] + ".";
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
    const intro = $(root, "[data-nl-intro]");
    if (intro) setTimeout(() => intro.classList.add("is-done"), 2300);
    const det = $(root, "[data-nl-sun]");
    if (det) det.addEventListener("toggle", () => { if (det.open) $(det, "[data-nl-sunbody]").innerHTML = sunBody(new Date()); });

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
  function startTick() { stopTick(); if (S.root) S.tick = setInterval(() => { if (visible()) tickClock(); }, 1000); }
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
    _internals: Object.freeze({ buckets, nationalFigures, phaseFor, factoidOfDay: (d) => factoidOfDay(d), parts, eventWhen, prefs: () => S.prefs })
  });
})();
