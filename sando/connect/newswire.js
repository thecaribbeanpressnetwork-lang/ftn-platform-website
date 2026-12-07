/* ==========================================================
   FTN Platform — Sando Connect
   newswire.js
   Version: 1.0.0 Preview
   FTN News Engine

   Vanilla JavaScript only.
   No imports. No exports.

   Purpose:
   - Create a Bloomberg / newsroom-style FTN News headline stream
   - Work in Preview Mode with demo-engine.js / preview.js
   - Work in Live Mode with real reports and dashboard metrics
   - Never write simulated data into live storage
   - Support scenarios: normal, heavy rain, cleanup, infrastructure,
     major event, civic engagement
   - Expose browser global: window.FTNNewswire
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";
  const DEFAULT_ROTATION_MS = 6500;
  const MIN_ROTATION_MS = 3500;
  const MAX_HEADLINES = 24;

  const CONFIG = window.FTN_CONFIG || {};
  const Utils = window.FTNUtils || {};
  const Dashboard = window.FTNDashboard || {};

  /* ========================================================
     FTN NEWS -- FUTURE FEED SOURCE (architecture prep only)

     FTN News currently generates headlines locally from this device's own
     reports/scenario/launch state via buildHeadlines() below -- there is
     no scraping and no network call in the mobile app, by design.

     When a real FTN News backend exists (aggregating Sando Connect
     reports, government notices, road closures, advisories, weather/
     emergency alerts, community events, and newsroom content from trusted
     T&T sources), integration is meant to happen ONLY through
     fetchRemoteHeadlines() below -- swap the stub body for a real
     `fetch(CONFIG.NEWS_FEED_URL)` call that returns an array of
     { text, label, level, icon, caseNumber? } items shaped like
     normalizeHeadline() expects. Nothing else in this file needs to
     change. refreshFromRemoteSource() is additive and opt-in: it is never
     called automatically, so today's behavior is unaffected.
  ======================================================== */
  async function fetchRemoteHeadlines() {
    // No backend feed exists yet. Returning an empty array is the correct
    // "no remote news" state -- never fabricate placeholder headlines here.
    return [];
  }

  async function refreshFromRemoteSource() {
    try {
      const remote = await fetchRemoteHeadlines();
      remote.map(normalizeHeadline).filter(Boolean).forEach((headline) => addHeadline(headline));
      return remote.length;
    } catch (error) {
      console.warn("FTN News remote refresh failed.", error);
      return 0;
    }
  }

  const SCENARIO_LABELS = Object.freeze({
    normal: "Normal Week",
    "normal-week": "Normal Week",
    rain: "Heavy Rain",
    "heavy-rain": "Heavy Rain",
    cleanup: "Community Cleanup",
    "community-cleanup": "Community Cleanup",
    infrastructure: "Infrastructure Push",
    "infrastructure-push": "Infrastructure Push",
    event: "Major Event",
    "major-event": "Major Event",
    engagement: "Civic Engagement",
    "civic-engagement": "Civic Engagement"
  });

  const ALERT_LEVELS = Object.freeze({
    normal: "Normal",
    info: "Information",
    advisory: "Advisory",
    watch: "Watch",
    alert: "Alert",
    breaking: "Breaking"
  });

  const DEFAULT_HEADLINES = Object.freeze([
    {
      id: "default-launch",
      level: "info",
      icon: "🇹🇹",
      label: "Local activity",
      text: "Browse reports by area and category.",
      shareable: true
    },
    {
      id: "default-patriots",
      level: "info",
      icon: "⭐",
      label: "Founding 100,000",
      text: "Learn about Founding Membership.",
      shareable: true
    },
    {
      id: "default-community",
      level: "normal",
      icon: "🏘️",
      label: "Sando Connect",
      text: "Your City. Your Voice. Your Connection.",
      shareable: true
    },
    {
      id: "default-preview",
      level: "advisory",
      icon: "📊",
      label: "Community Snapshot",
      text: "View local activity in the Community Snapshot.",
      shareable: false
    }
  ]);

  const SCENARIO_HEADLINES = Object.freeze({
    normal: [
      ["📍", "Community Pulse", "Explore community activity across San Fernando."],
      ["📸", "Evidence", "Photo evidence helps make community reports clearer and easier to verify."],
      ["🏆", "Community Honors", "Positive community stories will help highlight local pride and progress."],
      ["📈", "Participation", "Resident participation is the foundation of stronger community visibility."]
    ],
    "normal-week": [
      ["📍", "Community Pulse", "Explore community activity across San Fernando."],
      ["📸", "Evidence", "Photo evidence helps make community reports clearer and easier to verify."],
      ["🏆", "Community Honors", "Positive community stories will help highlight local pride and progress."],
      ["📈", "Participation", "Resident participation is the foundation of stronger community visibility."]
    ],
    rain: [
      ["🌧️", "Weather Watch", "Drainage and flooding reports typically increase during heavy rainfall."],
      ["🚧", "Road Advisory", "Residents should use caution around flooded roads and blocked drains."],
      ["💧", "Water Reports", "Sando Connect can help organize reports related to leaks, flooding, and low pressure."],
      ["📍", "Location Matters", "Clear landmarks make rainfall-related reports easier to review."]
    ],
    "heavy-rain": [
      ["🌧️", "Weather Watch", "Drainage and flooding reports typically increase during heavy rainfall."],
      ["🚧", "Road Advisory", "Residents should use caution around flooded roads and blocked drains."],
      ["💧", "Water Reports", "Sando Connect can help organize reports related to leaks, flooding, and low pressure."],
      ["📍", "Location Matters", "Clear landmarks make rainfall-related reports easier to review."]
    ],
    cleanup: [
      ["❤️", "Community Pride", "Cleanup activity helps balance issue reporting with positive community recognition."],
      ["🏆", "Most Improved", "Communities with resolved reports and appreciation posts can rise in the honors board."],
      ["🌳", "Community Cleanup", "Residents can highlight cleaner spaces, helpful neighbours, and visible improvements."],
      ["👏", "Recognition", "Sando Connect is built to celebrate progress, not only complaints."]
    ],
    "community-cleanup": [
      ["❤️", "Community Pride", "Cleanup activity helps balance issue reporting with positive community recognition."],
      ["🏆", "Most Improved", "Communities with resolved reports and appreciation posts can rise in the honors board."],
      ["🌳", "Community Cleanup", "Residents can highlight cleaner spaces, helpful neighbours, and visible improvements."],
      ["👏", "Recognition", "Sando Connect is built to celebrate progress, not only complaints."]
    ],
    infrastructure: [
      ["🚧", "Infrastructure Push", "Road, drainage, streetlight, and facility reports help show where attention is needed."],
      ["💡", "Streetlights", "Streetlight reports can improve night visibility and community confidence."],
      ["🛠️", "Works Watch", "Executive summaries can help organize priorities across communities."],
      ["📊", "Evidence Count", "Reports with photos, GPS, and landmarks provide stronger review signals."]
    ],
    "infrastructure-push": [
      ["🚧", "Infrastructure Push", "Road, drainage, streetlight, and facility reports help show where attention is needed."],
      ["💡", "Streetlights", "Streetlight reports can improve night visibility and community confidence."],
      ["🛠️", "Works Watch", "Executive summaries can help organize priorities across communities."],
      ["📊", "Evidence Count", "Reports with photos, GPS, and landmarks provide stronger review signals."]
    ],
    event: [
      ["🎤", "Major Event", "Large gatherings can change traffic, parking, noise, and public safety report patterns."],
      ["🚦", "Traffic Watch", "Sando Connect can help residents document congestion and access issues."],
      ["📍", "Area Updates", "Landmarks and clear locations are especially important during public events."],
      ["👏", "Community Activity", "Events can generate both service reports and positive community stories."]
    ],
    "major-event": [
      ["🎤", "Major Event", "Large gatherings can change traffic, parking, noise, and public safety report patterns."],
      ["🚦", "Traffic Watch", "Sando Connect can help residents document congestion and access issues."],
      ["📍", "Area Updates", "Landmarks and clear locations are especially important during public events."],
      ["👏", "Community Activity", "Events can generate both service reports and positive community stories."]
    ],
    engagement: [
      ["👏", "Civic Engagement", "Community reporting works best when residents participate consistently and constructively."],
      ["⭐", "Founding Members", "Help shape community reporting in San Fernando."],
      ["📈", "Participation", "More communities represented means a clearer national picture over time."],
      ["🏘️", "Every Community", "Sando Connect is built for local voices across Trinidad and Tobago."]
    ],
    "civic-engagement": [
      ["👏", "Civic Engagement", "Community reporting works best when residents participate consistently and constructively."],
      ["⭐", "Founding Members", "Help shape community reporting in San Fernando."],
      ["📈", "Participation", "More communities represented means a clearer national picture over time."],
      ["🏘️", "Every Community", "Sando Connect is built for local voices across Trinidad and Tobago."]
    ]
  });

  const STATE = {
    initialized: false,
    mode: "preview",
    scenario: "normal-week",
    reports: [],
    metrics: null,
    headlines: [],
    activeIndex: 0,
    timer: null,
    paused: false,
    rotationMs: DEFAULT_ROTATION_MS,
    container: null,
    track: null,
    label: null,
    headlineText: null,
    meta: null,
    level: null,
    shareButton: null,
    onShare: null,
    onHeadlineChange: null
  };

  function initNewswire(options = {}) {
    STATE.mode = normalizeMode(options.mode || getPreviewMode() || "preview");
    STATE.scenario = normalizeScenario(options.scenario || getPreviewScenario() || "normal-week");
    STATE.reports = normalizeReports(options.reports || getPreviewReports() || []);
    STATE.metrics = options.metrics || getDashboardMetrics(STATE.reports);
    STATE.rotationMs = clamp(Number(options.rotationMs || CONFIG.NEWSWIRE_ROTATION_MS || DEFAULT_ROTATION_MS), MIN_ROTATION_MS, 20000);
    STATE.onShare = typeof options.onShare === "function" ? options.onShare : null;
    STATE.onHeadlineChange = typeof options.onHeadlineChange === "function" ? options.onHeadlineChange : null;

    cacheElements(options.container);
    ensureNewswireMarkup();
    bindNewswireEvents();
    rebuildHeadlines(options.headlines);
    renderHeadline(0);
    startRotation();

    STATE.initialized = true;
    document.documentElement.dataset.ftnNewswire = "ready";
    document.documentElement.dataset.ftnNewswireMode = STATE.mode;

    return getNewswireState();
  }

  function cacheElements(container) {
    STATE.container = resolveElement(container) || findOne([
      "#ftnNewswireSection",
      "#ftnLiveNewswire",
      "#liveNewswire",
      "[data-ftn-newswire]",
      ".ftn-live-newswire",
      ".live-newswire"
    ]);

    if (!STATE.container) return;

    STATE.track = STATE.container.querySelector("[data-newswire-track], .newswire-track, .ftn-newswire__viewport");
    STATE.label = STATE.container.querySelector("[data-newswire-label], .newswire-label");
    STATE.headlineText = STATE.container.querySelector("[data-newswire-text], .newswire-text, #ftnNewswireText, .ftn-newswire__text");
    STATE.meta = STATE.container.querySelector("[data-newswire-meta], .newswire-meta");
    STATE.level = STATE.container.querySelector("[data-newswire-level], .newswire-level");
    STATE.shareButton = STATE.container.querySelector("[data-newswire-share], .newswire-share");
  }

  function ensureNewswireMarkup() {
    if (!STATE.container) {
      STATE.container = document.createElement("section");
      STATE.container.id = "ftnLiveNewswire";
      STATE.container.className = "ftn-live-newswire";
      STATE.container.setAttribute("data-ftn-newswire", "");

      const dashboard = document.querySelector("#dashboardSection");
      const hero = document.querySelector(".hero, .executive-hero");
      const root = document.querySelector("#appRoot") || document.body;

      if (dashboard && dashboard.parentNode) {
        dashboard.parentNode.insertBefore(STATE.container, dashboard);
      } else if (hero && hero.parentNode && hero.nextSibling) {
        hero.parentNode.insertBefore(STATE.container, hero.nextSibling);
      } else {
        root.prepend(STATE.container);
      }
    }

    STATE.container.setAttribute("aria-live", "polite");
    STATE.container.setAttribute("aria-label", "FTN News");
    STATE.container.dataset.ftnNewswire = "true";

    // Only generate fallback markup if the existing container has no usable
    // headline text element at all — never replace real, styled markup
    // (e.g. the static .ftn-newswire__text ticker) that cacheElements()
    // already found.
    if (!STATE.headlineText) {
      STATE.container.innerHTML = `
        <div class="newswire-shell">
          <div class="newswire-brand">
            <span class="newswire-live-dot" aria-hidden="true"></span>
            <strong data-newswire-label>FTN NEWS</strong>
            <span data-newswire-level class="newswire-level">Information</span>
          </div>
          <div class="newswire-viewport">
            <div data-newswire-track class="newswire-track">
              <span data-newswire-text class="newswire-text">Sando Connect is loading the FTN News.</span>
            </div>
          </div>
          <div class="newswire-actions">
            <span data-newswire-meta class="newswire-meta">Local activity</span>
            <button type="button" class="secondary small newswire-share" data-newswire-share>Share</button>
          </div>
        </div>
      `;

      STATE.track = STATE.container.querySelector("[data-newswire-track], .newswire-track");
      STATE.label = STATE.container.querySelector("[data-newswire-label], .newswire-label");
      STATE.headlineText = STATE.container.querySelector("[data-newswire-text], .newswire-text");
      STATE.meta = STATE.container.querySelector("[data-newswire-meta], .newswire-meta");
      STATE.level = STATE.container.querySelector("[data-newswire-level], .newswire-level");
      STATE.shareButton = STATE.container.querySelector("[data-newswire-share], .newswire-share");
    }
  }

  function bindNewswireEvents() {
    if (!STATE.container || STATE.container.dataset.ftnNewswireBound === "true") return;

    STATE.container.dataset.ftnNewswireBound = "true";

    // Touch devices synthesize a "mouseenter" shortly after touchend but
    // rarely fire the matching "mouseleave" reliably, permanently stuck
    // pausing rotation after the first tap. Only bind hover pause/resume on
    // devices that actually support real hover; touchstart/touchend below
    // already handles the touch case correctly.
    // The ticker is display-only: it must never pause, open, focus, or
    // navigate on tap/click/hover -- a tap should have no effect at all
    // beyond passing through. Only visibilitychange (below) pauses it, to
    // avoid pointless work while the app is backgrounded.

    STATE.shareButton?.addEventListener("click", () => {
      const headline = getActiveHeadline();
      if (headline) shareHeadline(headline, STATE.shareButton);
    });

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pauseRotation();
      else resumeRotation();
    });

    // A dedicated collapse toggle, not the ticker body itself -- keeps the
    // "tap the ticker does nothing" rule above intact while still giving
    // citizens a way to reduce its screen footprint if they want to.
    const toggleBtn = STATE.container.querySelector("#newswireToggleBtn, [data-newswire-toggle]");
    if (toggleBtn) {
      const COLLAPSE_KEY = "ftn_newswire_collapsed";
      const applyCollapsed = (collapsed) => {
        STATE.container.classList.toggle("is-collapsed", collapsed);
        toggleBtn.setAttribute("aria-expanded", collapsed ? "false" : "true");
        toggleBtn.setAttribute("aria-label", collapsed ? "Expand FTN News ticker" : "Collapse FTN News ticker");
        toggleBtn.textContent = collapsed ? "▸" : "▾";
      };

      let startCollapsed = false;
      try { startCollapsed = localStorage.getItem(COLLAPSE_KEY) === "true"; } catch {}
      applyCollapsed(startCollapsed);

      toggleBtn.addEventListener("click", () => {
        const collapsed = !STATE.container.classList.contains("is-collapsed");
        applyCollapsed(collapsed);
        try { localStorage.setItem(COLLAPSE_KEY, String(collapsed)); } catch {}
      });
    }
  }

  function rebuildHeadlines(customHeadlines) {
    const manual = Array.isArray(customHeadlines) ? customHeadlines.map(normalizeHeadline).filter(Boolean) : [];
    const generated = buildHeadlines({
      mode: STATE.mode,
      scenario: STATE.scenario,
      reports: STATE.reports,
      metrics: STATE.metrics
    });

    STATE.headlines = dedupeHeadlines([...manual, ...generated, ...DEFAULT_HEADLINES]).slice(0, MAX_HEADLINES);
    if (!STATE.headlines.length) STATE.headlines = DEFAULT_HEADLINES.map(normalizeHeadline);
    STATE.activeIndex = Math.min(STATE.activeIndex, STATE.headlines.length - 1);
  }

  function buildHeadlines(input = {}) {
    const mode = normalizeMode(input.mode || "preview");
    const scenario = normalizeScenario(input.scenario || "normal-week");
    const reports = normalizeReports(input.reports || []);
    const metrics = input.metrics || getDashboardMetrics(reports);
    const list = [];

    list.push(...buildLaunchHeadlines(mode));
    list.push(...buildScenarioHeadlines(scenario));
    list.push(...buildMetricHeadlines(metrics, mode));
    list.push(...buildTrendHeadlines(reports));
    list.push(...buildReportHeadlines(reports, metrics));

    return list.map(normalizeHeadline).filter(Boolean);
  }

  // Rolling 7-day vs. prior-7-day comparison — independent of whatever
  // period filter the dashboard happens to have selected, so the ticker
  // always has a stable, meaningful trend signal to show.
  function buildTrendHeadlines(reports = []) {
    const list = [];
    const DAY_MS = 1000 * 60 * 60 * 24;
    const now = Date.now();

    const ageOf = (report) => now - new Date(report.created_at || report.createdAt).getTime();
    const thisWindow = reports.filter((report) => ageOf(report) >= 0 && ageOf(report) <= 7 * DAY_MS);
    const priorWindow = reports.filter((report) => ageOf(report) > 7 * DAY_MS && ageOf(report) <= 14 * DAY_MS);

    if (!thisWindow.length && !priorWindow.length) return list;

    if (priorWindow.length) {
      const changePercent = Math.round(((thisWindow.length - priorWindow.length) / priorWindow.length) * 100);

      if (changePercent !== 0) {
        list.push({
          id: "trend-participation",
          level: "info",
          icon: changePercent > 0 ? "📈" : "📉",
          label: "Participation Trend",
          text: `Community participation ${changePercent > 0 ? "increased" : "decreased"} ${Math.abs(changePercent)}% compared with the previous 7 days.`,
          shareable: true
        });
      }

      const thisByCategory = countBy(thisWindow, (r) => r.category || r.issueType);
      const priorByCategory = countBy(priorWindow, (r) => r.category || r.issueType);
      let biggestMove = null;

      Object.keys(thisByCategory).forEach((category) => {
        const current = thisByCategory[category] || 0;
        const prior = priorByCategory[category] || 0;
        if (!prior || current === prior) return;

        const pct = Math.round(((current - prior) / prior) * 100);
        if (!biggestMove || Math.abs(pct) > Math.abs(biggestMove.pct)) {
          biggestMove = { category, pct };
        }
      });

      if (biggestMove) {
        list.push({
          id: "trend-category",
          level: "info",
          icon: iconForCategory(biggestMove.category),
          label: "Category Trend",
          text: `${biggestMove.category} reports ${biggestMove.pct > 0 ? "increased" : "decreased"} ${Math.abs(biggestMove.pct)}% compared with the previous 7 days.`,
          shareable: true
        });
      }
    }

    return list;
  }

  function buildLaunchHeadlines(mode) {
    const previewApi = window.FTNPreview || null;
    // getCountdown()/getFounderState()/getProgressState() were never
    // exported by preview.js -- these optional-chained calls always
    // resolved to undefined, which made formatCountdownHeadline's
    // "no countdown data" fallback fire on every render and claim the
    // public launch was already live while the real countdown (rendered
    // elsewhere from getPreviewState()) still showed weeks remaining.
    // getPreviewState() is preview.js's actual public API.
    const previewState = previewApi?.getPreviewState?.();
    const countdown = previewState ? countdownFromState(previewState) : null;
    const founder = previewState?.founder || null;
    const founderCount = previewState?.founderCount ?? null;
    const list = [];

    if (mode === "preview") {
      list.push({
        id: "launch-preview",
        level: "info",
        icon: "🇹🇹",
        label: "Community reporting",
        text: countdown?.isLive
          ? "Open Sando Connect to browse reports and follow their progress."
          : formatCountdownHeadline(countdown),
        shareable: true
      });

      list.push({
        id: "launch-voice",
        level: "normal",
        icon: "🏘️",
        label: "Sando Connect",
        text: "Your City. Your Voice. Your Connection.",
        shareable: true
      });

      if (founderCount) {
        list.push({
          id: "founding-progress",
          level: "info",
          icon: "⭐",
          label: "Founding 100,000",
          text: `${numberFormat(founderCount)} of 100,000 Founding Members registered before launch.`,
          shareable: true
        });
      }

      if (founder?.founderNumber) {
        list.push({
          id: "founder-number",
          level: "normal",
          icon: "🏅",
          label: "Founding Member",
          text: `Welcome Founding Member #${padFounderNumber(founder.founderNumber)} to Sando Connect.`,
          shareable: true
        });
      }
    } else {
      list.push({
        id: "live-mode",
        level: "normal",
        icon: "🟢",
        label: "Live Mode",
        text: "Sando Connect is displaying live community report activity.",
        shareable: false
      });
    }

    return list;
  }

  function countdownFromState(previewState) {
    if (previewState.launchReached) return { isLive: true, days: 0, hours: 0, minutes: 0 };

    const remainingMs = new Date(previewState.launchDateIso).getTime() - Date.now();
    if (!Number.isFinite(remainingMs) || remainingMs <= 0) return { isLive: true, days: 0, hours: 0, minutes: 0 };

    return {
      isLive: false,
      days: Math.floor(remainingMs / 86400000),
      hours: Math.floor((remainingMs % 86400000) / 3600000),
      minutes: Math.floor((remainingMs % 3600000) / 60000)
    };
  }

  function formatCountdownHeadline() {
    return "Explore Sando Connect for San Fernando.";
  }

  function buildScenarioHeadlines(scenario) {
    const rows = SCENARIO_HEADLINES[scenario] || SCENARIO_HEADLINES.normal;
    return rows.map((row, index) => ({
      id: `scenario-${scenario}-${index}`,
      level: index === 0 ? "advisory" : "info",
      icon: row[0],
      label: row[1],
      text: row[2],
      scenario,
      shareable: true
    }));
  }

  function buildMetricHeadlines(metrics = {}, mode = "preview") {
    const list = [];
    const total = Number(metrics.total || metrics.allTotal || 0);
    const open = Number(metrics.open || 0);
    const resolved = Number(metrics.resolved || 0);
    const evidenceRate = Number(metrics.evidenceRate || 0);
    const health = Number(metrics.communityHealthScore || 0);
    const heat = Number(metrics.heatScore || 0);
    const confirmations = Number(metrics.confirmations || 0);

    if (!total) {
      list.push({
        id: "metrics-no-reports",
        level: mode === "preview" ? "info" : "normal",
        icon: "📊",
        label: mode === "preview" ? "Local activity" : "Community Activity",
        text: mode === "preview"
          ? "Explore reports and community activity."
          : "No live reports are available in this dashboard view yet.",
        shareable: false
      });
      return list;
    }

    list.push({
      id: "metrics-total",
      level: "normal",
      icon: "📈",
      label: "Community Activity",
      text: `${numberFormat(total)} report${total === 1 ? "" : "s"} currently visible in this dashboard view.`,
      shareable: true
    });

    if (open) {
      list.push({
        id: "metrics-open",
        level: open >= 10 ? "watch" : "info",
        icon: "🚨",
        label: "Open Cases",
        text: `${numberFormat(open)} open case${open === 1 ? "" : "s"} remain active across participating communities.`,
        shareable: true
      });
    }

    if (resolved) {
      list.push({
        id: "metrics-resolved",
        level: "normal",
        icon: "✅",
        label: "Progress",
        text: `${numberFormat(resolved)} report${resolved === 1 ? "" : "s"} marked resolved in the selected view.`,
        shareable: true
      });
    }

    if (evidenceRate) {
      list.push({
        id: "metrics-evidence",
        level: evidenceRate >= 75 ? "normal" : "info",
        icon: "📸",
        label: "Evidence",
        text: `${evidenceRate}% of reports include photo evidence.`,
        shareable: true
      });
    }

    if (health) {
      list.push({
        id: "metrics-health",
        level: health >= 70 ? "normal" : health >= 40 ? "advisory" : "watch",
        icon: "❤️",
        label: "Community Health",
        text: `Community Health Score is ${health}/100 in the selected dashboard view.`,
        shareable: true
      });
    }

    if (heat >= 70) {
      list.push({
        id: "metrics-heat-alert",
        level: "alert",
        icon: "🔥",
        label: "Heat Score",
        text: `Dashboard heat score is elevated at ${heat}/100. Review top issue types and communities.`,
        shareable: true
      });
    }

    if (confirmations) {
      list.push({
        id: "metrics-confirmations",
        level: "normal",
        icon: "👥",
        label: "Confirmations",
        text: `${numberFormat(confirmations)} community confirmation${confirmations === 1 ? "" : "s"} recorded.`,
        shareable: true
      });
    }

    if (metrics.topType) {
      list.push({
        id: "metrics-top-type",
        level: "info",
        icon: iconForCategory(metrics.topType[0]),
        label: "Top Issue",
        text: `${metrics.topType[0]} leads this view with ${metrics.topType[1]} report${metrics.topType[1] === 1 ? "" : "s"}.`,
        shareable: true
      });
    }

    if (metrics.topCommunity) {
      list.push({
        id: "metrics-top-community",
        level: "info",
        icon: "📍",
        label: "Top Community",
        text: `${metrics.topCommunity[0]} has the highest reporting activity in this dashboard view.`,
        shareable: true
      });
    }

    if (metrics.mostImprovedCommunity?.community) {
      list.push({
        id: "metrics-improved",
        level: "normal",
        icon: "🏆",
        label: "Most Improved",
        text: `${metrics.mostImprovedCommunity.community} is showing the strongest positive movement signal.`,
        shareable: true
      });
    }

    if (metrics.communityPrideLeader?.community) {
      list.push({
        id: "metrics-pride",
        level: "normal",
        icon: "❤️",
        label: "Community Pride",
        text: `${metrics.communityPrideLeader.community} is leading positive community appreciation.`,
        shareable: true
      });
    }

    return list;
  }

  function buildReportHeadlines(reports = [], metrics = {}) {
    const list = [];
    const normalized = normalizeReports(reports);
    const critical = normalized.find((report) => ["Critical", "High"].includes(String(report.severity || "")) || Number(report.metadata?.heatScore || report.intelligence?.heatScore || 0) >= 85);
    const recent = normalized.slice(0, 5);

    if (critical) {
      list.push({
        id: `breaking-${critical.caseNumber || critical.id}`,
        level: "breaking",
        icon: "🚨",
        label: "Breaking",
        text: `${critical.category || critical.issueType || "Community Report"} reported in ${critical.community || "a participating community"}.`,
        reportId: critical.id,
        caseNumber: critical.caseNumber,
        shareable: true
      });
    }

    recent.forEach((report, index) => {
      const title = report.title || "Community situation";
      const community = report.community || "location pending";
      const includesCommunity = community !== "location pending" && title.includes(community);

      list.push({
        id: `recent-${report.caseNumber || report.id || index}`,
        level: index === 0 ? "info" : "normal",
        icon: iconForCategory(report.category || report.issueType),
        label: "Latest Report",
        text: includesCommunity
          ? `${report.category || report.issueType || "Report"}: ${title}.`
          : `${report.category || report.issueType || "Report"}: ${title} — ${community}.`,
        reportId: report.id,
        caseNumber: report.caseNumber,
        shareable: true
      });
    });

    return list;
  }

  function renderHeadline(index) {
    if (!STATE.headlines.length) return;

    const safeIndex = wrapIndex(index, STATE.headlines.length);
    const headline = STATE.headlines[safeIndex];
    STATE.activeIndex = safeIndex;

    if (STATE.container) {
      STATE.container.dataset.newswireLevel = headline.level || "normal";
      STATE.container.dataset.newswireScenario = STATE.scenario;
      STATE.container.dataset.newswireMode = STATE.mode;
    }

    setText(STATE.label, headline.level === "breaking" ? "BREAKING" : "FTN NEWS");
    setText(STATE.level, ALERT_LEVELS[headline.level] || ALERT_LEVELS.info);
    setText(STATE.meta, buildMetaText(headline));

    const text = `${headline.icon || ""} ${headline.label ? headline.label + " — " : ""}${headline.text || ""}`.trim();

    if (STATE.headlineText) {
      STATE.headlineText.textContent = text;
      STATE.headlineText.dataset.headlineId = headline.id || "";
    }

    if (STATE.track) {
      STATE.track.classList.remove("is-rotating");
      void STATE.track.offsetWidth;
      STATE.track.classList.add("is-rotating");
    }

    if (STATE.shareButton) {
      STATE.shareButton.hidden = headline.shareable === false;
    }

    if (STATE.onHeadlineChange) {
      STATE.onHeadlineChange(headline, getNewswireState());
    }
  }

  function buildMetaText(headline) {
    const parts = [];
    parts.push(STATE.mode === "preview" ? "Local activity" : "Live Mode");
    if (SCENARIO_LABELS[STATE.scenario]) parts.push(SCENARIO_LABELS[STATE.scenario]);
    if (headline.caseNumber) parts.push(headline.caseNumber);
    return parts.join(" • ");
  }

  function nextHeadline() {
    renderHeadline(STATE.activeIndex + 1);
    return getActiveHeadline();
  }

  function previousHeadline() {
    renderHeadline(STATE.activeIndex - 1);
    return getActiveHeadline();
  }

  function startRotation() {
    stopRotation();
    if (STATE.headlines.length <= 1) return;

    STATE.timer = window.setInterval(() => {
      if (!STATE.paused) nextHeadline();
    }, STATE.rotationMs);
  }

  function stopRotation() {
    if (STATE.timer) window.clearInterval(STATE.timer);
    STATE.timer = null;
  }

  function pauseRotation() {
    STATE.paused = true;
  }

  function resumeRotation() {
    STATE.paused = false;
  }

  function setMode(mode, options = {}) {
    STATE.mode = normalizeMode(mode);
    document.documentElement.dataset.ftnNewswireMode = STATE.mode;
    if (Array.isArray(options.reports)) STATE.reports = normalizeReports(options.reports);
    if (options.metrics) STATE.metrics = options.metrics;
    else STATE.metrics = getDashboardMetrics(STATE.reports);
    rebuildHeadlines(options.headlines);
    renderHeadline(0);
    startRotation();
    return getNewswireState();
  }

  function setScenario(scenario, options = {}) {
    STATE.scenario = normalizeScenario(scenario);
    if (Array.isArray(options.reports)) STATE.reports = normalizeReports(options.reports);
    if (options.metrics) STATE.metrics = options.metrics;
    else STATE.metrics = getDashboardMetrics(STATE.reports);
    rebuildHeadlines(options.headlines);
    renderHeadline(0);
    startRotation();
    return getNewswireState();
  }

  function setReports(reports = [], options = {}) {
    STATE.reports = normalizeReports(reports);
    STATE.metrics = options.metrics || getDashboardMetrics(STATE.reports);
    rebuildHeadlines(options.headlines);
    renderHeadline(options.keepIndex ? STATE.activeIndex : 0);
    return getNewswireState();
  }

  function setMetrics(metrics = {}, options = {}) {
    STATE.metrics = metrics || {};
    rebuildHeadlines(options.headlines);
    renderHeadline(options.keepIndex ? STATE.activeIndex : 0);
    return getNewswireState();
  }

  function addHeadline(headline, options = {}) {
    const normalized = normalizeHeadline(headline);
    if (!normalized) return getNewswireState();

    if (options.position === "end") STATE.headlines.push(normalized);
    else STATE.headlines.unshift(normalized);

    STATE.headlines = dedupeHeadlines(STATE.headlines).slice(0, MAX_HEADLINES);
    renderHeadline(options.show === false ? STATE.activeIndex : 0);
    return getNewswireState();
  }

  function clearHeadlines() {
    STATE.headlines = [];
    rebuildHeadlines([]);
    renderHeadline(0);
    return getNewswireState();
  }

  async function shareHeadline(headline = getActiveHeadline(), triggerButton) {
    if (!headline) return;

    if (STATE.onShare) {
      STATE.onShare(buildHeadlineShareText(headline), headline);
      return;
    }

    // Routed through window.FTNShare (same branded-image + real
    // share-sheet/clipboard/failure pipeline every other share type
    // uses) instead of this file's own bypass, which never produced a
    // branded image and, on any device without navigator.share, fell
    // back to a blocking alert()/prompt() dialog with inconsistent
    // wording instead of the app's own toast system.
    if (window.FTNShare?.shareNews) {
      const h = normalizeHeadline(headline) || headline;
      await window.FTNShare.shareNews({ headline: h.text, level: h.label }, { triggerButton });
      return;
    }

    // window.FTNShare failed to load -- rare, but still give the citizen
    // a real, clearly-worded outcome.
    const text = buildHeadlineShareText(headline);
    const notify = (message, type) => {
      if (window.FTNNotifications?.notify) window.FTNNotifications.notify({ type, message });
      else if (window.FTNUI?.showToast) window.FTNUI.showToast(message, type);
      else alert(message);
    };

    try {
      if (navigator.share) {
        await navigator.share({ title: "FTN News", text });
        notify("Share options opened.", "success");
        return;
      }
    } catch (error) {
      if (error?.name === "AbortError") return;
      // fall through to clipboard
    }

    try {
      await navigator.clipboard?.writeText(text);
      notify("Copied to clipboard -- paste where you want to share.", "success");
    } catch {
      notify("Unable to share. Please try again.", "warning");
    }
  }

  function buildHeadlineShareText(headline) {
    const h = normalizeHeadline(headline) || getActiveHeadline();
    if (!h) return "FTN News";

    return [
      "FTN News",
      h.label ? `${h.icon || ""} ${h.label}`.trim() : "Sando Connect",
      h.text,
      h.caseNumber ? `Case: ${h.caseNumber}` : "",
      "",
      "Sando Connect · Powered by FTN",
      "Your City. Your Voice. Your Connection."
    ].filter(Boolean).join("\n");
  }

  function getActiveHeadline() {
    return STATE.headlines[STATE.activeIndex] || null;
  }

  function getNewswireState() {
    return {
      initialized: STATE.initialized,
      version: VERSION,
      mode: STATE.mode,
      scenario: STATE.scenario,
      paused: STATE.paused,
      rotationMs: STATE.rotationMs,
      activeIndex: STATE.activeIndex,
      activeHeadline: getActiveHeadline(),
      headlineCount: STATE.headlines.length,
      headlines: STATE.headlines.map((headline) => ({ ...headline }))
    };
  }

  function normalizeHeadline(value) {
    if (!value) return null;

    if (Array.isArray(value)) {
      return normalizeHeadline({ icon: value[0], label: value[1], text: value[2] });
    }

    const text = cleanText(value.text || value.headline || value.body || "");
    if (!text) return null;

    const label = cleanText(value.label || value.tag || "FTN News");
    const level = normalizeLevel(value.level || value.alertLevel || "info");

    return {
      id: cleanText(value.id) || makeHeadlineId(label, text),
      level,
      icon: cleanText(value.icon || iconForLevel(level)),
      label,
      text,
      scenario: value.scenario ? normalizeScenario(value.scenario) : undefined,
      reportId: value.reportId || value.id || undefined,
      caseNumber: value.caseNumber || undefined,
      shareable: value.shareable !== false,
      createdAt: value.createdAt || new Date().toISOString()
    };
  }

  function dedupeHeadlines(headlines = []) {
    const seen = new Set();
    const out = [];

    headlines.map(normalizeHeadline).filter(Boolean).forEach((headline) => {
      const key = normalizeLoose(`${headline.label}-${headline.text}`);
      if (seen.has(key)) return;
      seen.add(key);
      out.push(headline);
    });

    return out;
  }

  function getPreviewMode() {
    return window.FTNPreview?.getState?.()?.mode || window.FTNPreview?.getMode?.() || document.documentElement.dataset.ftnMode || "preview";
  }

  function getPreviewScenario() {
    return window.FTNPreview?.getState?.()?.scenario || window.FTNPreview?.getScenario?.() || document.documentElement.dataset.ftnScenario || "normal-week";
  }

  function getPreviewReports() {
    if (window.FTNDemoEngine?.getReports) return window.FTNDemoEngine.getReports();
    return [];
  }

  function getDashboardMetrics(reports = []) {
    if (Dashboard.calculateDashboardMetrics) {
      try {
        return Dashboard.calculateDashboardMetrics(reports, reports);
      } catch {
        // fall through
      }
    }

    const normalized = normalizeReports(reports);
    const total = normalized.length;
    const open = normalized.filter((report) => report.status !== "resolved").length;
    const resolved = normalized.filter((report) => report.status === "resolved").length;
    const withPhotos = normalized.filter((report) => report.photos?.length || report.photo_data_url || report.photoDataUrl).length;
    const confirmations = normalized.reduce((sum, report) => sum + Number(report.confirmations || 0), 0);
    const typeCounts = countBy(normalized, (report) => report.category || report.issueType || "Other");
    const communityCounts = countBy(normalized, (report) => report.community || "Unspecified");

    return {
      total,
      allTotal: total,
      open,
      resolved,
      withPhotos,
      confirmations,
      typeCounts,
      communityCounts,
      topType: topEntry(typeCounts),
      topCommunity: topEntry(communityCounts),
      evidenceRate: percent(withPhotos, total),
      communityHealthScore: estimateCommunityHealth(normalized),
      heatScore: estimateHeatScore(normalized),
      mostImprovedCommunity: null,
      communityPrideLeader: null
    };
  }

  function normalizeReports(reports = []) {
    const list = Array.isArray(reports) ? reports : [];
    return list.map((report) => normalizeReport(report)).filter(Boolean).sort((a, b) => new Date(b.created_at || b.createdAt || 0) - new Date(a.created_at || a.createdAt || 0));
  }

  function normalizeReport(report) {
    if (!report) return null;

    return {
      ...report,
      id: String(report.id || report.caseNumber || makeId()),
      caseNumber: report.caseNumber || report.case_number || "",
      title: cleanText(report.title || "Community situation"),
      category: cleanText(report.category || report.issueType || "Other"),
      issueType: cleanText(report.issueType || report.category || "Other"),
      community: cleanText(report.community || report.location?.humanLocation || "Unspecified location"),
      status: cleanText(report.status || "reported"),
      severity: cleanText(report.severity || report.metadata?.severity || "Medium"),
      photos: Array.isArray(report.photos) ? report.photos : report.photo_data_url ? [report.photo_data_url] : [],
      created_at: report.created_at || report.createdAt || new Date().toISOString(),
      metadata: report.metadata || {},
      intelligence: report.intelligence || {}
    };
  }

  function normalizeMode(mode) {
    const value = cleanText(mode).toLowerCase();
    if (["live", "production"].includes(value)) return "live";
    return "preview";
  }

  function normalizeScenario(scenario) {
    const value = cleanText(scenario).toLowerCase().replaceAll("_", "-").replace(/\s+/g, "-");
    return SCENARIO_LABELS[value] ? value : "normal-week";
  }

  function normalizeLevel(level) {
    const value = cleanText(level).toLowerCase();
    return ALERT_LEVELS[value] ? value : "info";
  }

  function iconForLevel(level) {
    if (level === "breaking") return "🚨";
    if (level === "alert") return "⚠️";
    if (level === "watch") return "👀";
    if (level === "advisory") return "📢";
    if (level === "normal") return "🟢";
    return "📡";
  }

  function iconForCategory(category) {
    const value = cleanText(category).toLowerCase();
    if (value.includes("road")) return "🚧";
    if (value.includes("drain")) return "🌧️";
    if (value.includes("garbage") || value.includes("dump")) return "🗑️";
    if (value.includes("light")) return "💡";
    if (value.includes("water")) return "💧";
    if (value.includes("safety")) return "🚨";
    if (value.includes("noise")) return "🔊";
    if (value.includes("appreciation")) return "❤️";
    if (value.includes("suggestion")) return "💬";
    return "📍";
  }

  function estimateCommunityHealth(reports) {
    if (!reports.length) return 0;
    const resolved = reports.filter((report) => report.status === "resolved").length;
    const photos = reports.filter((report) => report.photos?.length || report.photo_data_url || report.photoDataUrl).length;
    const positive = reports.filter((report) => report.category === "Community Appreciation" || report.reportKind === "appreciation").length;
    return clamp(Math.round(percent(resolved, reports.length) * 0.35 + percent(photos, reports.length) * 0.35 + Math.min(100, positive * 20) * 0.3), 0, 100);
  }

  function estimateHeatScore(reports) {
    if (!reports.length) return 0;
    const open = reports.filter((report) => report.status !== "resolved").length;
    const urgent = reports.filter((report) => ["High", "Critical"].includes(report.severity)).length;
    return clamp(Math.round(open * 6 + urgent * 12 + reports.length * 2), 0, 100);
  }

  function countBy(items, keyFn) {
    return (items || []).reduce((acc, item) => {
      const key = cleanText(keyFn(item) || "Unspecified");
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }

  function topEntry(counts) {
    const entries = Object.entries(counts || {});
    if (!entries.length) return null;
    return entries.sort((a, b) => Number(b[1]) - Number(a[1]))[0];
  }

  function percent(part, total) {
    if (!total) return 0;
    return Math.round((Number(part || 0) / Number(total || 1)) * 100);
  }

  function wrapIndex(index, length) {
    if (!length) return 0;
    return ((Number(index || 0) % length) + length) % length;
  }

  function clamp(value, min, max) {
    const n = Number(value);
    if (!Number.isFinite(n)) return min;
    return Math.max(min, Math.min(max, n));
  }

  function cleanText(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }

  function normalizeLoose(value) {
    return cleanText(value).toLowerCase();
  }

  function numberFormat(value) {
    return Number(value || 0).toLocaleString();
  }

  function padFounderNumber(value) {
    return String(Number(value || 0)).padStart(6, "0");
  }

  function makeId() {
    return `ftn-newswire-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  }

  function makeHeadlineId(label, text) {
    return normalizeLoose(`${label}-${text}`).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || makeId();
  }

  function resolveElement(value) {
    if (!value) return null;
    if (typeof value === "string") return document.querySelector(value);
    if (value instanceof Element) return value;
    return null;
  }

  function findOne(selectors) {
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }
    return null;
  }

  function setText(element, value) {
    if (element) element.textContent = String(value ?? "");
  }

  const api = Object.freeze({
    VERSION,
    ALERT_LEVELS,
    SCENARIO_LABELS,
    initNewswire,
    buildHeadlines,
    buildLaunchHeadlines,
    buildScenarioHeadlines,
    buildMetricHeadlines,
    buildReportHeadlines,
    startRotation,
    stopRotation,
    pauseRotation,
    resumeRotation,
    nextHeadline,
    previousHeadline,
    setMode,
    setScenario,
    setReports,
    setMetrics,
    addHeadline,
    clearHeadlines,
    shareHeadline,
    buildHeadlineShareText,
    getActiveHeadline,
    getNewswireState,
    normalizeHeadline,
    refreshFromRemoteSource
  });

  window.FTNNewswire = api;
  // Public-facing alias matching the FTN News rebrand -- same engine.
  window.FTNNews = api;
})();
