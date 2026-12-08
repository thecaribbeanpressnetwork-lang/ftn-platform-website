/* ==========================================================
   Sando Connect — SANDO PULSE
   sando-pulse.js
   Version: 1.0.0 (founder preview)

   A compact municipal intelligence layer for the City of San Fernando.
   Reads ONE registry (data/municipal-stats.json) and the existing
   Community Connect report engine (FTNReports / FTNDashboard). It adds:
     - San Fernando local clock (always America/Port_of_Spain)
     - Municipal ticker (pause, reduced-motion aware, clickable entries)
     - Rotating statistics card with manual navigation and source detail
     - Municipal Budget Clock (illustrative allocation pace, never spending)
     - Community counters (this device vs demonstration, never mixed)
     - Expanded Sando Pulse section

   Rules enforced here:
     - Every figure shows a classification label: LIVE, LATEST OFFICIAL,
       HISTORICAL, ESTIMATED, CALCULATED or DEMONSTRATION.
     - Historical counts are never animated.
     - Nothing here writes to storage, sends data or reaches a backend.
   Browser global: window.SandoPulse
========================================================== */
(function () {
  "use strict";

  const VERSION = "1.0.0";
  const TZ = "America/Port_of_Spain"; // never the device zone
  const REGISTRY_URL = "data/municipal-stats.json";
  const CITY_SITE = "/sando/";
  const CENTER = { lat: 10.2796, lon: -61.4684 };
  /* Same-origin MET Norway adapter (CC BY 4.0), shared with the home screen. Never a direct provider call from the browser. */
  const ROTATE_MS = 8000;
  const TICKER_MS = 7000;

  const LABEL_CLASS = {
    "LIVE": "live",
    "LATEST OFFICIAL": "official",
    "HISTORICAL": "historical",
    "FORECAST": "forecast",
    "ESTIMATED": "estimated",
    "CALCULATED": "calculated",
    "DEMONSTRATION": "demo"
  };

  const S = {
    registry: null,
    registryError: null,
    loading: null,
    mounts: [],
    timers: [],
    rot: { index: 0, paused: false, open: false, items: [] },
    tick: { index: 0, paused: false, items: [] },
    weather: null,
    weatherAt: 0,
    weatherPending: false
  };

  /* ---------- small helpers ---------- */

  const $ = (root, sel) => root.querySelector(sel);
  const $$ = (root, sel) => Array.from(root.querySelectorAll(sel));
  const reduceMotion = () =>
    !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function esc(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
  }

  const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
  const nf1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function ttd(n, digits) {
    const v = Number(n);
    if (digits === 2) return "TT$" + nf2.format(v);
    return "TT$" + nf0.format(Math.round(v));
  }

  function ttdShort(n) {
    const v = Number(n);
    if (Math.abs(v) >= 1e9) return "TT$" + nf2.format(v / 1e9) + " billion";
    if (Math.abs(v) >= 1e6) return "TT$" + nf1.format(v / 1e6) + " million";
    return ttd(v);
  }

  function pct(n) {
    const v = Number(n);
    return (v > 0 ? "+" : v < 0 ? "−" : "") + nf1.format(Math.abs(v)) + "%";
  }

  /* ---------- San Fernando local time (America/Port_of_Spain) ---------- */

  function partsInZone(date) {
    const f = new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hourCycle: "h23",
      year: "numeric", month: "numeric", day: "numeric",
      hour: "numeric", minute: "numeric", second: "numeric"
    });
    const out = {};
    f.formatToParts(date).forEach((p) => { if (p.type !== "literal") out[p.type] = Number(p.value); });
    return out;
  }

  function fmtClock(date) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true
    }).format(date);
  }

  function fmtClockShort(date) {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true
    }).format(date);
  }

  function fmtDateLong(date) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric"
    }).format(date);
  }

  function fmtDateShort(date) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ, weekday: "short", day: "numeric", month: "short"
    }).format(date);
  }

  /* NOAA sunrise equation, same method as js/today-panel.js, with the
     coordinates of San Fernando. Calculated, accurate to a couple of minutes. */
  function sunTimes(date) {
    const RAD = Math.PI / 180;
    const p = partsInZone(date);
    // Local solar date: take noon AST (16:00 UTC) of the San Fernando calendar day.
    const noon = new Date(Date.UTC(p.year, p.month - 1, p.day, 16, 0, 0));
    const J = noon.getTime() / 86400000 + 2440587.5;
    const n = Math.floor(J - 2451545.0 + 0.0008);
    const Jstar = n - CENTER.lon / 360;
    const M = (357.5291 + 0.98560028 * Jstar) % 360;
    const Mr = M * RAD;
    const C = 1.9148 * Math.sin(Mr) + 0.02 * Math.sin(2 * Mr) + 0.0003 * Math.sin(3 * Mr);
    const lambda = (M + 102.9372 + C + 180) % 360;
    const lr = lambda * RAD;
    const Jtransit = 2451545.0 + Jstar + 0.0053 * Math.sin(Mr) - 0.0069 * Math.sin(2 * lr);
    const sinDelta = Math.sin(lr) * Math.sin(23.44 * RAD);
    const delta = Math.asin(sinDelta);
    const latr = CENTER.lat * RAD;
    let cosW = (Math.sin(-0.83 * RAD) - Math.sin(latr) * sinDelta) / (Math.cos(latr) * Math.cos(delta));
    cosW = Math.max(-1, Math.min(1, cosW));
    const w0 = Math.acos(cosW) / RAD;
    const toDate = (j) => new Date((j - 2440587.5) * 86400000);
    const sunrise = toDate(Jtransit - w0 / 360);
    const sunset = toDate(Jtransit + w0 / 360);
    return { sunrise, sunset, daylightMinutes: Math.round((sunset - sunrise) / 60000) };
  }

  /* ---------- Fiscal year + Municipal Budget Clock ---------- */

  // Trinidad and Tobago fiscal year: 1 October to 30 September. Atlantic
  // Standard Time is UTC-4 all year (no daylight saving), so local midnight
  // is 04:00 UTC.
  function fiscalYearFor(date) {
    const p = partsInZone(date);
    const startYear = p.month >= 10 ? p.year : p.year - 1;
    const start = Date.UTC(startYear, 9, 1, 4, 0, 0);
    const end = Date.UTC(startYear + 1, 9, 1, 4, 0, 0);
    return { label: "FY" + (startYear + 1), startYear, start, end, days: Math.round((end - start) / 86400000) };
  }

  function metric(id) {
    return S.registry?.metrics?.find((m) => m.id === id) || null;
  }

  function computeBudget(now) {
    const alloc = metric("sfo.budget.fy2027.recurrent");
    const orig26 = metric("sfo.budget.fy2026.original");
    const pop = metric("sfo.population.2011");
    const corps = metric("tt.corporations.budget.fy2027.recurrent");
    if (!alloc || !alloc.value) return null;

    const fy = fiscalYearFor(now);
    const allocFy = S.registry.fiscalYear;
    const sameFy = fy.label === allocFy.label;
    const start = Date.parse(allocFy.start + "T04:00:00Z");
    const end = Date.parse(allocFy.endExclusive + "T04:00:00Z");
    const days = Math.round((end - start) / 86400000);
    const t = Math.min(Math.max(now.getTime(), start), end);
    const fraction = (t - start) / (end - start);
    const annual = Number(alloc.value);
    const out = {
      fyLabel: allocFy.label,
      sameFy,
      status: now.getTime() < start ? "before" : now.getTime() >= end ? "after" : "during",
      days,
      daysElapsed: (t - start) / 86400000,
      dayNumber: Math.min(days, Math.floor((t - start) / 86400000) + 1),
      fraction,
      annual,
      monthly: annual / 12,
      daily: annual / days,
      hourly: annual / days / 24,
      perSecond: annual / days / 86400,
      accrued: annual * fraction,
      perResident: pop?.value ? annual / Number(pop.value) : null,
      residentBasis: pop?.value ? Number(pop.value) : null,
      shareOfCorporations: corps?.value ? (annual / Number(corps.value)) * 100 : null,
      yoyOriginal: orig26?.value
        ? { base: Number(orig26.value), diff: annual - Number(orig26.value), pct: ((annual - Number(orig26.value)) / Number(orig26.value)) * 100 }
        : null
    };
    return out;
  }

  /* ---------- Registry loading ---------- */

  function loadRegistry() {
    if (S.registry) return Promise.resolve(S.registry);
    if (S.loading) return S.loading;
    S.loading = fetch(REGISTRY_URL, { cache: "no-cache" })
      .then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then((json) => { S.registry = json; S.registryError = null; return json; })
      .catch((err) => { S.registryError = String(err && err.message || err); S.loading = null; return null; });
    return S.loading;
  }

  /* ---------- Community Connect report statistics (shared engine) ---------- */

  function inJurisdiction(report) {
    const flt = S.registry?.jurisdictionFilter;
    if (!flt) return true;
    const community = String(report.community || report.area || "").toLowerCase();
    if (community && flt.communities.some((c) => community.includes(c.toLowerCase()))) return true;
    const lat = Number(report.latitude ?? report.lat ?? report.location?.lat);
    const lon = Number(report.longitude ?? report.lon ?? report.lng ?? report.location?.lon ?? report.location?.lng);
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      const dLat = (lat - CENTER.lat) * 111.2;
      const dLon = (lon - CENTER.lon) * 111.2 * Math.cos(CENTER.lat * Math.PI / 180);
      return Math.hypot(dLat, dLon) <= (flt.radiusKm || 6);
    }
    return false;
  }

  function allReports() {
    let list = [];
    try { list = window.FTNReports?.getReports?.() || []; } catch (e) { list = []; }
    if (!list.length) list = window.SandoReviewReports || [];
    return Array.isArray(list) ? list.filter(inJurisdiction) : [];
  }

  function resolutionHours(r) {
    const created = Date.parse(r.createdAt || r.created_at);
    const step = (r.timeline || []).find((t) => t.status === "resolved");
    const done = step ? Date.parse(step.at) : NaN;
    return Number.isFinite(created) && Number.isFinite(done) && done >= created ? (done - created) / 3600000 : null;
  }

  function summarize(reports) {
    let m;
    try {
      m = window.FTNDashboard?.calculateMetrics?.(reports, reports);
    } catch (e) { m = null; }
    const total = reports.length;
    const resolved = reports.filter((r) => r.status === "resolved").length;
    const confirmed = reports.filter((r) => Number(r.confirmations || 0) > 0).length;
    const attention = reports.filter((r) => r.status !== "resolved" && ["high", "critical", "urgent"].includes(String(r.severity || "").toLowerCase())).length;
    const hrs = reports.map(resolutionHours).filter((h) => h !== null);
    const byCat = m?.categoryCounts || count(reports, (r) => r.category || r.issueType || "Other");
    const byCom = m?.communityCounts || count(reports, (r) => r.community || "Unspecified");
    const improved = Object.keys(byCom).map((c) => {
      const rs = reports.filter((r) => (r.community || "Unspecified") === c);
      const done = rs.filter((r) => r.status === "resolved").length;
      return { community: c, total: rs.length, rate: rs.length ? (done / rs.length) * 100 : 0 };
    }).filter((x) => x.total >= 3).sort((a, b) => b.rate - a.rate)[0] || null;
    return {
      total, resolved, confirmed, attention,
      open: total - resolved,
      avgHours: hrs.length ? hrs.reduce((a, b) => a + b, 0) / hrs.length : null,
      topCategory: top(byCat),
      topCommunity: top(byCom),
      mostImproved: improved
    };
  }

  function count(list, fn) {
    const o = {};
    list.forEach((x) => { const k = fn(x); o[k] = (o[k] || 0) + 1; });
    return o;
  }
  function top(o) {
    const e = Object.entries(o || {}).sort((a, b) => b[1] - a[1])[0];
    return e ? { name: e[0], count: e[1] } : null;
  }

  function communityBuckets() {
    const all = allReports();
    const demo = all.filter((r) => r.metadata && r.metadata.seeded);
    const device = all.filter((r) => !(r.metadata && r.metadata.seeded));
    return { device: summarize(device), demo: summarize(demo) };
  }

  /* ---------- Weather (live, optional, never blocks) ---------- */

  const WX = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast", 45: "Fog", 48: "Fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain", 80: "Showers", 81: "Showers", 82: "Heavy showers", 95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm" };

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
  function fetchWeather() {
    if (S.weatherPending || (S.weather && Date.now() - S.weatherAt < 15 * 60000)) return;
    S.weatherPending = true;
    sharedWxFetch(false)
      .then((j) => {
        const c = j && j.kind === "model-forecast" && j.current;
        if (!c || typeof c.temp !== "number") throw new Error("no data");
        const sym = String(c.symbol || "").replace(/_(day|night|polartwilight)$/, "");
        const text = /thunder/.test(sym) ? "Thunderstorm" : /heavyrain/.test(sym) ? "Heavy rain" : /rainshowers/.test(sym) ? "Showers" : /rain/.test(sym) ? "Rain" : sym === "clearsky" ? "Clear" : sym === "fair" ? "Mostly clear" : sym === "partlycloudy" ? "Partly cloudy" : sym === "cloudy" ? "Overcast" : sym === "fog" ? "Fog" : "Conditions forecast";
        S.weather = { temp: c.temp, feels: c.feels, wind: typeof c.windMs === "number" ? c.windMs * 3.6 : null, rain: c.precipMm, text: text, at: j.validAt };
        S.weatherAt = Date.now();
        S.tick.items = buildTickerItems();
        renderTickers();
      })
      .catch(() => { /* weather is optional; ticker simply omits it */ })
      .finally(() => { S.weatherPending = false; });
  }

  /* ---------- Content builders ---------- */

  function chip(label) {
    const cls = LABEL_CLASS[label] || "calculated";
    return '<span class="sp-chip sp-chip--' + cls + '">' + esc(label) + "</span>";
  }

  function displayValue(m) {
    if (m.value === null || m.value === undefined) return "Not available";
    if (m.display === "currency") return ttdShort(m.value);
    if (m.display === "date") {
      const d = new Date(m.value + "T12:00:00Z");
      return new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" }).format(d);
    }
    if (m.display === "signed") return (m.value < 0 ? "−" : "+") + nf0.format(Math.abs(m.value));
    return Number.isInteger(m.value) ? nf0.format(m.value) : nf1.format(m.value);
  }

  function exactValue(m) {
    if (m.value === null || m.value === undefined) return "";
    if (m.display === "currency") return ttd(m.value);
    if (m.display === "date") return String(m.value);
    return nf0.format(m.value) + (m.unit ? " " + m.unit : "");
  }

  function rotatorItems(now) {
    const items = (S.registry?.metrics || [])
      .filter((m) => m.rotate && m.display !== "hidden" && m.value !== null)
      .sort((a, b) => (a.order || 99) - (b.order || 99))
      .map((m) => ({ kind: "metric", m, label: m.classification, value: displayValue(m), caption: m.short || m.name }));

    const b = computeBudget(now);
    if (b && b.status === "during") {
      items.push({
        kind: "calc", label: "CALCULATED", value: ttd(b.daily) + " a day", caption: "FY2027 allocation spread evenly over " + b.days + " days (illustrative pace)",
        detail: {
          name: "FY2027 allocation per day", method: "TT$" + nf0.format(b.annual) + " ÷ " + b.days + " days (1 Oct 2026 to 30 Sep 2027). Not spending and not cash received.",
          source: "Derived from the FY2027 recurrent estimate", sourceUrl: metric("sfo.budget.fy2027.recurrent")?.sourceUrl, period: "FY2027", verified: S.registry.metrics[0]?.verificationDate
        }
      });
      if (b.perResident) {
        items.push({
          kind: "calc", label: "CALCULATED", value: ttd(b.perResident) + " per resident", caption: "FY2027 allocation divided by the 2011 Census population",
          detail: { name: "FY2027 allocation per resident", method: "TT$" + nf0.format(b.annual) + " ÷ " + nf0.format(b.residentBasis) + " (2011 Census count). The population is 15 years old, so treat this as indicative only.", source: "Derived from the FY2027 recurrent estimate and the 2011 Census", sourceUrl: metric("sfo.population.2011")?.sourceUrl, period: "FY2027 and 2011", verified: S.registry.metrics[0]?.verificationDate }
        });
      }
    }
    return items;
  }

  function buildTickerItems() {
    const now = new Date();
    const out = [];
    const b = computeBudget(now);
    const buckets = communityBuckets();

    // Notices and service disruptions: no verified live municipal feed exists yet.
    out.push({ label: "LATEST OFFICIAL", tag: "Notices", text: "Road closures, garbage collection and service notices come from the Corporation. Check them before you travel.", href: CITY_SITE + "notices.html" });

    if (b && b.status === "during") {
      out.push({ label: "CALCULATED", tag: "Budget", text: "FY2027 allocation pace: about " + ttd(b.daily) + " a day. Day " + b.dayNumber + " of " + b.days + ".", section: "pulse" });
    }
    const alloc = metric("sfo.budget.fy2027.recurrent");
    if (alloc) out.push({ label: "LATEST OFFICIAL", tag: "Budget", text: "FY2027 recurrent estimate for San Fernando City Corporation: " + ttdShort(alloc.value) + ".", section: "pulse" });

    const pop = metric("sfo.population.2011");
    if (pop) out.push({ label: "HISTORICAL", tag: "Census", text: "2011 Census: " + nf0.format(pop.value) + " people in the City of San Fernando.", section: "pulse" });

    out.push({ label: "HISTORICAL", tag: "Community", text: "City Month 2026 and the City Stars Debate: youth, sport, culture and community events.", href: "https://www.facebook.com/sancitycorp2016", external: true });
    out.push({ label: "LATEST OFFICIAL", tag: "Community", text: "3 Dec 2026: Child Friendly Cities Initiative talks between the Mayor and the Disability Affairs Unit.", href: "https://www.instagram.com/sanfernandocitycorporation/reel/DgfUS0KxZYp/", external: true });

    if (buckets.device.total > 0) {
      out.push({ label: "LIVE", tag: "This device", text: buckets.device.total + " report" + (buckets.device.total === 1 ? "" : "s") + " saved on this device; " + buckets.device.resolved + " resolved.", section: "pulse" });
    }
    if (buckets.demo.total > 0) {
      out.push({ label: "DEMONSTRATION", tag: "Sample data", text: buckets.demo.total + " sample reports show how Snapshot works. They are not real reports.", section: "pulse" });
    }
    if (S.weather) {
      const w = S.weather;
      out.push({ label: "FORECAST", tag: "Weather", text: "San Fernando model forecast: " + Math.round(w.temp) + "°C, " + w.text.toLowerCase() + (w.wind == null ? "" : ", wind " + Math.round(w.wind) + " km/h") + ". MET Norway model, not an observation or an official TTMS forecast." });
    }
    return out;
  }

  /* ---------- Rendering: HOME (compact) ---------- */

  function homeMarkup() {
    return (
      '<section class="sp" aria-label="Sando Pulse" data-sp-root>' +
        '<header class="sp-head">' +
          '<div><p class="sp-eyebrow">Sando Pulse</p><p class="sp-sub">City of San Fernando</p></div>' +
          '<div class="sp-clock" data-sp-clock aria-label="San Fernando local time"></div>' +
        "</header>" +
        '<div class="sp-ticker" data-sp-ticker role="group" aria-roledescription="carousel" aria-label="City ticker"></div>' +
        '<div class="sp-stat" data-sp-stat role="group" aria-roledescription="carousel" aria-label="City statistics"></div>' +
        '<div class="sp-counters" data-sp-counters></div>' +
        '<button type="button" class="sp-open" data-sp-open>Open full Sando Pulse &rarr;</button>' +
      "</section>"
    );
  }

  function renderClock(root) {
    const el = $(root, "[data-sp-clock]");
    if (!el) return;
    const now = new Date();
    el.innerHTML = '<span class="sp-clock__time">' + esc(fmtClockShort(now)) + '</span><span class="sp-clock__zone">AST</span><span class="sp-clock__date">' + esc(fmtDateShort(now)) + "</span>";
    el.setAttribute("title", "Atlantic Standard Time (UTC−4), San Fernando");
  }

  function renderTicker(root) {
    const el = $(root, "[data-sp-ticker]");
    if (!el) return;
    const items = S.tick.items;
    if (!items.length) { el.innerHTML = ""; return; }
    const i = ((S.tick.index % items.length) + items.length) % items.length;
    const it = items[i];
    let body;
    const text = esc(it.text);
    if (it.href) {
      body = '<a class="sp-ticker__text" href="' + esc(it.href) + '"' + (it.external ? ' target="_blank" rel="noopener"' : "") + ">" + text + (it.external ? " <span aria-hidden=\"true\">↗</span>" : " &rarr;") + "</a>";
    } else if (it.section) {
      body = '<button type="button" class="sp-ticker__text sp-ticker__text--btn" data-sp-go="' + esc(it.section) + '">' + text + " &rarr;</button>";
    } else {
      body = '<span class="sp-ticker__text">' + text + "</span>";
    }
    el.innerHTML =
      '<span class="sp-ticker__tag">' + esc(it.tag) + "</span>" +
      '<div class="sp-ticker__body" aria-live="' + (S.tick.paused ? "polite" : "off") + '">' + chip(it.label) + body + "</div>" +
      '<div class="sp-ticker__ctl">' +
        '<button type="button" data-sp-tick="prev" aria-label="Previous city update">&lsaquo;</button>' +
        '<button type="button" data-sp-tick="pause" aria-pressed="' + (S.tick.paused ? "true" : "false") + '" aria-label="' + (S.tick.paused ? "Resume" : "Pause") + ' city updates">' + (S.tick.paused ? "&#9654;" : "&#10074;&#10074;") + "</button>" +
        '<button type="button" data-sp-tick="next" aria-label="Next city update">&rsaquo;</button>' +
      "</div>";
  }

  function renderStat(root) {
    const el = $(root, "[data-sp-stat]");
    if (!el) return;
    const items = S.rot.items;
    if (!items.length) { el.innerHTML = '<p class="sp-muted">City statistics are not available right now.</p>'; return; }
    const i = ((S.rot.index % items.length) + items.length) % items.length;
    const it = items[i];
    const open = S.rot.open;
    const d = it.kind === "metric" ? {
      name: it.m.name, method: it.m.methodology, source: it.m.sourceOrganization, sourceUrl: it.m.sourceUrl,
      period: it.m.referencePeriod, published: it.m.publicationDate, verified: it.m.verificationDate, freq: it.m.updateFrequency, note: it.m.notes, exact: exactValue(it.m), jurisdiction: it.m.jurisdiction
    } : it.detail || {};
    const dots = items.map((_, k) => '<button type="button" class="sp-dot' + (k === i ? " is-on" : "") + '" data-sp-dot="' + k + '" aria-label="Statistic ' + (k + 1) + " of " + items.length + '"' + (k === i ? ' aria-current="true"' : "") + "></button>").join("");
    el.innerHTML =
      '<div class="sp-stat__top">' + chip(it.label) +
        '<div class="sp-stat__ctl">' +
          '<button type="button" data-sp-rot="prev" aria-label="Previous statistic">&lsaquo;</button>' +
          '<button type="button" data-sp-rot="pause" aria-pressed="' + (S.rot.paused ? "true" : "false") + '" aria-label="' + (S.rot.paused ? "Resume" : "Pause") + ' statistics rotation">' + (S.rot.paused ? "&#9654;" : "&#10074;&#10074;") + "</button>" +
          '<button type="button" data-sp-rot="next" aria-label="Next statistic">&rsaquo;</button>' +
        "</div></div>" +
      '<p class="sp-stat__value">' + esc(it.value) + "</p>" +
      '<p class="sp-stat__caption">' + esc(it.caption) + "</p>" +
      '<div class="sp-stat__foot"><div class="sp-dots">' + dots + "</div>" +
      '<button type="button" class="sp-link" data-sp-more aria-expanded="' + (open ? "true" : "false") + '">' + (open ? "Hide source" : "Source and method") + "</button></div>" +
      (open ? detailMarkup(d, it) : "");
  }

  function detailMarkup(d, it) {
    const rows = [];
    if (d.name) rows.push(["Measure", d.name]);
    if (d.exact) rows.push(["Exact figure", d.exact]);
    if (d.period) rows.push(["Reference period", d.period]);
    if (d.published) rows.push(["Published", d.published]);
    if (d.verified) rows.push(["Verified by FTN", d.verified]);
    if (d.jurisdiction) rows.push(["Area", d.jurisdiction]);
    if (d.freq) rows.push(["Updates", d.freq]);
    if (d.method) rows.push(["Method", d.method]);
    if (d.note) rows.push(["Note", d.note]);
    const meaning = S.registry?.classifications?.[it.label];
    const src = d.source ? (d.sourceUrl ? '<a href="' + esc(d.sourceUrl) + '" target="_blank" rel="noopener">' + esc(d.source) + " ↗</a>" : esc(d.source)) : "";
    return '<dl class="sp-detail">' +
      (meaning ? "<div><dt>" + esc(it.label) + "</dt><dd>" + esc(meaning) + "</dd></div>" : "") +
      (src ? "<div><dt>Source</dt><dd>" + src + "</dd></div>" : "") +
      rows.map((r) => "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>").join("") +
      "</dl>";
  }

  function renderCounters(root) {
    const el = $(root, "[data-sp-counters]");
    if (!el) return;
    const b = communityBuckets();
    const real = b.device;
    const demo = b.demo;
    const cell = (n, label) => '<div class="sp-count"><strong>' + nf0.format(n) + "</strong><span>" + esc(label) + "</span></div>";
    el.innerHTML =
      '<div class="sp-counters__row">' + chip("LIVE") + '<span class="sp-counters__title">Reports on this device</span></div>' +
      '<div class="sp-counters__grid">' + cell(real.total, "Reported") + cell(real.confirmed, "Confirmed") + cell(real.resolved, "Resolved") + cell(real.attention, "Need attention") + "</div>" +
      (demo.total ? '<div class="sp-counters__row sp-counters__row--demo">' + chip("DEMONSTRATION") + '<span class="sp-counters__title">' + nf0.format(demo.total) + " sample reports, not real</span></div>" : "");
  }

  /* ---------- Rendering: FULL SECTION ---------- */

  function budgetMarkup(b) {
    if (!b) return '<p class="sp-muted">The budget figure is not loaded.</p>';
    const alloc = metric("sfo.budget.fy2027.recurrent");
    const stateNote = b.status === "during" ? "" : b.status === "before" ? "FY2027 has not started yet." : "FY2027 has ended. The full-year figure is shown.";
    const yoy = b.yoyOriginal
      ? '<div class="sp-kv"><dt>Against FY2026 original estimate</dt><dd>' + esc((b.yoyOriginal.diff >= 0 ? "+" : "−") + ttd(Math.abs(b.yoyOriginal.diff)) + " (" + pct(b.yoyOriginal.pct) + ") from " + ttd(b.yoyOriginal.base)) + "</dd></div>"
      : "";
    return (
      '<article class="sp-card sp-budget" data-sp-budget>' +
        '<header class="sp-card__head"><h3>Municipal Budget Clock</h3>' + chip("CALCULATED") + "</header>" +
        '<p class="sp-budget__badge">Illustrative allocation pace. Not spending, not cash received, not debt.</p>' +
        '<p class="sp-budget__counter" data-sp-accrued aria-label="Illustrative allocation pace so far">' + esc(ttd(b.accrued, 2)) + "</p>" +
        '<p class="sp-muted">Share of the FY2027 estimate that has &ldquo;elapsed&rdquo; at an even daily pace. ' + esc(stateNote) + "</p>" +
        '<div class="sp-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(b.fraction * 100) + '" aria-label="Fiscal year progress"><span style="width:' + (b.fraction * 100).toFixed(2) + '%"></span></div>' +
        '<p class="sp-muted">Day ' + b.dayNumber + " of " + b.days + " &middot; " + (b.fraction * 100).toFixed(1) + "% of " + esc(b.fyLabel) + " (1 Oct 2026 to 30 Sep 2027)</p>" +
        '<dl class="sp-kvs">' +
          '<div class="sp-kv"><dt>FY2027 recurrent estimate</dt><dd>' + esc(ttd(b.annual)) + " " + chip("LATEST OFFICIAL") + "</dd></div>" +
          '<div class="sp-kv"><dt>Per month (average)</dt><dd>' + esc(ttd(b.monthly)) + "</dd></div>" +
          '<div class="sp-kv"><dt>Per day</dt><dd>' + esc(ttd(b.daily)) + "</dd></div>" +
          '<div class="sp-kv"><dt>Per second</dt><dd>' + esc(ttd(b.perSecond, 2)) + "</dd></div>" +
          (b.perResident ? '<div class="sp-kv"><dt>Per resident</dt><dd>' + esc(ttd(b.perResident)) + " <small>(2011 Census population of " + nf0.format(b.residentBasis) + ")</small></dd></div>" : "") +
          yoy +
          (b.shareOfCorporations ? '<div class="sp-kv"><dt>Share of all corporations&rsquo; FY2027 recurrent estimate</dt><dd>' + nf1.format(b.shareOfCorporations) + "%</dd></div>" : "") +
          '<div class="sp-kv"><dt>Recurrent versus development split</dt><dd>Not shown: the development figure for the corporation could not be verified (secondary sources disagree).</dd></div>' +
          '<div class="sp-kv"><dt>Actual expenditure</dt><dd>Not published for FY2027 in the sources reviewed.</dd></div>' +
        "</dl>" +
        '<details class="sp-formula"><summary>Formula, source and notes</summary>' +
          "<p><strong>Formula.</strong> Per day = annual estimate &divide; days in the fiscal year (" + b.days + "). Per second = per day &divide; 86,400. Pace so far = annual estimate &times; (time elapsed since 1 Oct 2026 &divide; length of the fiscal year). Time is measured in America/Port_of_Spain (UTC&minus;4, no daylight saving).</p>" +
          "<p><strong>Source.</strong> " + (alloc ? '<a href="' + esc(alloc.sourceUrl) + '" target="_blank" rel="noopener">' + esc(alloc.sourceOrganization) + " ↗</a>" : "") + "</p>" +
          "<p><strong>Reporting period.</strong> FY2027, 1 October 2026 to 30 September 2027. Draft Estimates laid in the House on 12 October 2026 under the Appropriation (Financial Year 2027) Bill 2026.</p>" +
          "<p><strong>Notes.</strong> " + esc(alloc?.notes || "") + " " + esc(alloc?.verification ? "Verification: " + alloc.verification + "." : "") + " The FY2026 revised figure of TT$157.2 million reported by the Trinidad Express is not used here because the primary page was not reached.</p>" +
        "</details>" +
      "</article>"
    );
  }

  function clockCardMarkup(now) {
    const sun = sunTimes(now);
    const status = now.getTime() >= sun.sunrise.getTime() && now.getTime() < sun.sunset.getTime() ? "Daylight" : "After dark";
    const years = partsInZone(now).year - 1988;
    return (
      '<article class="sp-card sp-localclock" data-sp-localclock>' +
        '<header class="sp-card__head"><h3>San Fernando local time</h3>' + chip("LIVE") + "</header>" +
        '<p class="sp-bigclock" data-sp-bigclock>' + esc(fmtClock(now)) + "</p>" +
        '<p class="sp-bigdate" data-sp-bigdate>' + esc(fmtDateLong(now)) + "</p>" +
        '<p class="sp-muted">Atlantic Standard Time (AST, UTC&minus;4). Always San Fernando time, whatever your device is set to.</p>' +
        '<dl class="sp-kvs">' +
          '<div class="sp-kv"><dt>Sunrise</dt><dd>' + esc(fmtClockShort(sun.sunrise)) + " " + chip("CALCULATED") + "</dd></div>" +
          '<div class="sp-kv"><dt>Sunset</dt><dd>' + esc(fmtClockShort(sun.sunset)) + "</dd></div>" +
          '<div class="sp-kv"><dt>Daylight today</dt><dd>' + Math.floor(sun.daylightMinutes / 60) + " h " + (sun.daylightMinutes % 60) + " min &middot; " + status + "</dd></div>" +
          '<div class="sp-kv"><dt>City Hall</dt><dd>Harris Promenade, San Fernando</dd></div>' +
          '<div class="sp-kv"><dt>City status</dt><dd>Since 18 November 1988 (' + years + " years)</dd></div>" +
        "</dl>" +
        '<p class="sp-muted">Sunrise and sunset use the NOAA sunrise equation for 10.28&deg;N, 61.47&deg;W and can differ from published almanac times by a few minutes.</p>' +
      "</article>"
    );
  }

  function statsGridMarkup() {
    const rows = (S.registry?.metrics || []).slice().sort((a, b) => (a.order || 99) - (b.order || 99));
    return rows.map((m) => {
      const hidden = m.display === "hidden" || m.value === null;
      return (
        '<article class="sp-stat-card' + (hidden ? " is-gap" : "") + '">' +
          '<div class="sp-stat-card__top">' + chip(m.classification) + (m.confidence ? '<span class="sp-conf">confidence: ' + esc(m.confidence) + "</span>" : "") + "</div>" +
          "<h4>" + esc(m.name) + "</h4>" +
          '<p class="sp-stat-card__value">' + esc(hidden ? "Not available" : displayValue(m)) + "</p>" +
          (hidden ? '<p class="sp-muted">' + esc(m.notes) + "</p>" : "") +
          '<details><summary>Source and method</summary><dl class="sp-detail">' +
            "<div><dt>Source</dt><dd>" + (m.sourceUrl ? '<a href="' + esc(m.sourceUrl) + '" target="_blank" rel="noopener">' + esc(m.sourceOrganization) + " ↗</a>" : esc(m.sourceOrganization)) + "</dd></div>" +
            "<div><dt>Reference period</dt><dd>" + esc(m.referencePeriod) + "</dd></div>" +
            "<div><dt>Published</dt><dd>" + esc(m.publicationDate || "Not stated") + "</dd></div>" +
            "<div><dt>Verified by FTN</dt><dd>" + esc(m.verificationDate) + "</dd></div>" +
            "<div><dt>Area</dt><dd>" + esc(m.jurisdiction) + "</dd></div>" +
            "<div><dt>Method</dt><dd>" + esc(m.methodology) + "</dd></div>" +
            "<div><dt>Updates</dt><dd>" + esc(m.updateFrequency) + "</dd></div>" +
            (m.notes && !hidden ? "<div><dt>Note</dt><dd>" + esc(m.notes) + "</dd></div>" : "") +
            (m.verification ? "<div><dt>Verification</dt><dd>" + esc(m.verification) + "</dd></div>" : "") +
          "</dl></details>" +
        "</article>"
      );
    }).join("");
  }

  function communityMarkup() {
    const b = communityBuckets();
    function block(label, title, s, note) {
      const none = !s.total;
      return (
        '<article class="sp-card"><header class="sp-card__head"><h3>' + esc(title) + "</h3>" + chip(label) + "</header>" +
        (none ? '<p class="sp-muted">' + esc(note) + "</p>" :
          '<div class="sp-counters__grid">' +
            '<div class="sp-count"><strong>' + nf0.format(s.total) + "</strong><span>Reported</span></div>" +
            '<div class="sp-count"><strong>' + nf0.format(s.confirmed) + "</strong><span>Confirmed</span></div>" +
            '<div class="sp-count"><strong>' + nf0.format(s.resolved) + "</strong><span>Resolved</span></div>" +
            '<div class="sp-count"><strong>' + nf0.format(s.attention) + "</strong><span>Need attention</span></div>" +
          "</div>" +
          '<dl class="sp-kvs">' +
            '<div class="sp-kv"><dt>Most reported category</dt><dd>' + esc(s.topCategory ? s.topCategory.name + " (" + s.topCategory.count + ")" : "None yet") + "</dd></div>" +
            '<div class="sp-kv"><dt>Most active community</dt><dd>' + esc(s.topCommunity ? s.topCommunity.name + " (" + s.topCommunity.count + ")" : "None yet") + "</dd></div>" +
            '<div class="sp-kv"><dt>Highest resolution rate</dt><dd>' + esc(s.mostImproved ? s.mostImproved.community + " (" + Math.round(s.mostImproved.rate) + "% of " + s.mostImproved.total + ")" : "Needs 3 or more reports in a community") + "</dd></div>" +
            '<div class="sp-kv"><dt>Average time to resolve</dt><dd>' + esc(s.avgHours === null ? "No resolved reports yet" : s.avgHours < 48 ? nf1.format(s.avgHours) + " hours" : nf1.format(s.avgHours / 24) + " days") + "</dd></div>" +
          "</dl>") +
        "</article>"
      );
    }
    return block("LIVE", "Reports saved on this device", b.device, "No reports have been saved on this device yet. Reports you file in this review version stay on this device.") +
           block("DEMONSTRATION", "Sample reports (not real)", b.demo, "No sample reports are loaded.") +
           '<p class="sp-muted">Only counts are shown. No addresses, photos or descriptions leave the report engine. Reports are filtered to the San Fernando area (provisional boundary, not yet checked against an Elections and Boundaries Commission order).</p>';
  }

  function legendMarkup() {
    const c = S.registry?.classifications || {};
    return '<dl class="sp-legend">' + Object.keys(c).map((k) => "<div><dt>" + chip(k) + "</dt><dd>" + esc(c[k]) + "</dd></div>").join("") + "</dl>";
  }

  function sectionMarkup(now) {
    return (
      '<div class="sp-page" data-sp-page>' +
        '<div class="sp-page__bar"><button type="button" class="secondary small" data-ftn-back>&larr; Back</button><h2 id="spTitle">Sando Pulse</h2></div>' +
        '<p class="sp-lede">A compact view of the City of San Fernando: local time, the municipal budget, official statistics and what residents are reporting. Every figure carries a label that says what kind of figure it is.</p>' +
        '<section aria-labelledby="spTitle" class="sp-stack">' +
          clockCardMarkup(now) +
          budgetMarkup(computeBudget(now)) +
        "</section>" +
        '<section class="sp-stack" aria-label="Community snapshot"><h3 class="sp-h3">Community snapshot</h3>' + communityMarkup() + "</section>" +
        '<section aria-label="City statistics"><h3 class="sp-h3">City statistics</h3><div class="sp-grid">' + statsGridMarkup() + "</div></section>" +
        '<section aria-label="How to read the labels"><h3 class="sp-h3">How to read the labels</h3>' + legendMarkup() + "</section>" +
        '<p class="sp-muted">Independent review version prepared by FTN. Not an official City publication. Registry: <a href="' + REGISTRY_URL + '">data/municipal-stats.json</a>.</p>' +
      "</div>"
    );
  }

  /* ---------- Mounting, timers, events ---------- */

  function renderTickers() {
    S.mounts.forEach((m) => { if (m.kind === "home" && m.el.isConnected) renderTicker(m.el); });
  }

  function renderHomeAll(m) {
    renderClock(m.el);
    renderTicker(m.el);
    renderStat(m.el);
    renderCounters(m.el);
  }

  function clearTimers() {
    S.timers.forEach((t) => clearInterval(t));
    S.timers = [];
  }

  function visible() { return document.visibilityState !== "hidden"; }

  function startTimers() {
    clearTimers();
    // 1 second: clocks and the budget counter (text only; no animation).
    S.timers.push(setInterval(() => {
      if (!visible()) return;
      S.mounts = S.mounts.filter((m) => m.el.isConnected);
      S.mounts.forEach((m) => {
        if (m.kind === "home") renderClock(m.el);
        if (m.kind === "section") {
          const now = new Date();
          const bc = $(m.el, "[data-sp-bigclock]");
          if (bc) bc.textContent = fmtClock(now);
          const bd = $(m.el, "[data-sp-bigdate]");
          if (bd) bd.textContent = fmtDateLong(now);
          const ac = $(m.el, "[data-sp-accrued]");
          const b = ac ? computeBudget(now) : null;
          if (ac && b && !reduceMotion()) ac.textContent = ttd(b.accrued, 2);
        }
      });
    }, 1000));
    // Rotation: statistics and ticker. Never auto-advance under reduced motion.
    S.timers.push(setInterval(() => {
      if (!visible() || reduceMotion()) return;
      const homes = S.mounts.filter((m) => m.kind === "home" && m.el.isConnected);
      if (!homes.length) return;
      if (!S.rot.paused && !S.rot.open && !homes.some((m) => m.el.matches(":hover, :focus-within"))) {
        S.rot.index++; homes.forEach((m) => renderStat(m.el));
      }
    }, ROTATE_MS));
    S.timers.push(setInterval(() => {
      if (!visible() || reduceMotion()) return;
      const homes = S.mounts.filter((m) => m.kind === "home" && m.el.isConnected);
      if (!homes.length) return;
      if (!S.tick.paused && !homes.some((m) => m.el.matches(":hover, :focus-within"))) {
        S.tick.index++; homes.forEach((m) => renderTicker(m.el));
      }
    }, TICKER_MS));
    // Refresh dynamic content (counters, ticker text) every 30 s.
    S.timers.push(setInterval(() => {
      if (!visible()) return;
      S.tick.items = buildTickerItems();
      S.mounts.filter((m) => m.kind === "home" && m.el.isConnected).forEach((m) => renderCounters(m.el));
      fetchWeather();
    }, 30000));
  }

  function handleClick(root, event) {
    const t = event.target.closest("button, a");
    if (!t || !root.contains(t)) return;

    if (t.hasAttribute("data-sp-open")) { window.FTNUI?.showSection?.("pulse"); return; }
    if (t.hasAttribute("data-sp-go")) { window.FTNUI?.showSection?.(t.getAttribute("data-sp-go")); return; }

    const tick = t.getAttribute("data-sp-tick");
    if (tick) {
      if (tick === "pause") S.tick.paused = !S.tick.paused;
      if (tick === "next") S.tick.index++;
      if (tick === "prev") S.tick.index--;
      S.mounts.filter((m) => m.kind === "home").forEach((m) => renderTicker(m.el));
      return;
    }
    const rot = t.getAttribute("data-sp-rot");
    if (rot) {
      if (rot === "pause") S.rot.paused = !S.rot.paused;
      if (rot === "next") { S.rot.index++; S.rot.paused = true; }
      if (rot === "prev") { S.rot.index--; S.rot.paused = true; }
      S.mounts.filter((m) => m.kind === "home").forEach((m) => renderStat(m.el));
      return;
    }
    if (t.hasAttribute("data-sp-dot")) { S.rot.index = Number(t.getAttribute("data-sp-dot")); S.rot.paused = true; S.mounts.filter((m) => m.kind === "home").forEach((m) => renderStat(m.el)); return; }
    if (t.hasAttribute("data-sp-more")) { S.rot.open = !S.rot.open; S.mounts.filter((m) => m.kind === "home").forEach((m) => renderStat(m.el)); }
  }

  function prepare() {
    const now = new Date();
    S.rot.items = rotatorItems(now);
    S.tick.items = buildTickerItems();
  }

  /* Public: mount the compact card into a container (called by home.js). */
  function mountHome(container) {
    if (!container) return;
    container.innerHTML = homeMarkup();
    const root = $(container, "[data-sp-root]");
    S.mounts = S.mounts.filter((m) => m.el !== root && m.el.isConnected);
    S.mounts.push({ kind: "home", el: root });
    root.addEventListener("click", (e) => handleClick(root, e));
    // Show the shell immediately, then fill in once the registry arrives.
    renderClock(root);
    loadRegistry().then((reg) => {
      if (!root.isConnected) return;
      if (!reg) {
        $(root, "[data-sp-stat]").innerHTML = '<p class="sp-muted">City statistics could not be loaded. Local time and report counts still work.</p>';
        renderCounters(root);
        return;
      }
      prepare();
      renderHomeAll({ el: root });
      fetchWeather();
      startTimers();
    });
  }

  /* Public: render the expanded section. */
  function renderSection() {
    const host = document.getElementById("pulseSection");
    if (!host) return;
    loadRegistry().then((reg) => {
      if (!reg) { host.innerHTML = '<p class="sp-muted">Sando Pulse data could not be loaded. Check your connection and try again.</p>'; return; }
      host.innerHTML = sectionMarkup(new Date());
      const page = $(host, "[data-sp-page]");
      S.mounts = S.mounts.filter((m) => m.kind !== "section" && m.el.isConnected);
      S.mounts.push({ kind: "section", el: host });
      if (reduceMotion()) {
        // Reduced motion: the counter holds still; offer an explicit refresh.
        const ac = $(host, "[data-sp-accrued]");
        if (ac && !ac.nextElementSibling?.matches?.("[data-sp-refresh]")) {
          ac.insertAdjacentHTML("afterend", '<button type="button" class="sp-link" data-sp-refresh>Update figure</button>');
        }
      }
      page.addEventListener("click", (e) => {
        if (e.target.closest("[data-sp-refresh]")) {
          const b = computeBudget(new Date());
          const ac = $(host, "[data-sp-accrued]");
          if (ac && b) ac.textContent = ttd(b.accrued, 2);
        }
      });
      fetchWeather();
      startTimers();
    });
  }

  function onSectionChanged(e) {
    if (e && e.detail && e.detail.section === "pulse") renderSection();
  }

  document.addEventListener("ui:sectionChanged", onSectionChanged);
  document.addEventListener("visibilitychange", () => {
    if (visible()) S.mounts.filter((m) => m.kind === "home").forEach((m) => renderClock(m.el));
  });

  // Hash entry straight to #pulse (before ui.js has emitted an event).
  document.addEventListener("DOMContentLoaded", () => {
    if (location.hash === "#pulse") setTimeout(renderSection, 0);
  });

  window.SandoPulse = Object.freeze({
    VERSION,
    TZ,
    mountHome,
    renderSection,
    loadRegistry,
    // Exposed for the test suite and for ibis.ai-style read-only consumers.
    _internals: Object.freeze({ computeBudget, fiscalYearFor, sunTimes, partsInZone, fmtClock, summarize, inJurisdiction, metric: (id) => metric(id) })
  });
})();
