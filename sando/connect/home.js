/* ==========================================================
   FTN Platform — Sando Connect
   home.js
   Version: 1.1.0 Simplified Home Experience
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - User-facing home/front page for Sando Connect.
   - Five clear actions, a glanceable Community Pulse indicator, and
     nothing else -- no duplicate navigation, no dashboard-style stats,
     no scenario picker. Those live in the real Dashboard/Activity
     sections this screen routes to.

   Browser Global:
   - window.FTNHome

   Public-facing language rule:
   - No AI wording.
   - No "training" wording.
   - No "civic intelligence" wording.
   - Factual, community-first, non-partisan language.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.1.0-simplified-home";

  const STATE = {
    initialized: false,
    target: null
  };

  function init(options = {}) {
    if (STATE.initialized) return api;

    STATE.target = options.target || "#homeSection";

    injectStyles();
    ensureContainer();
    render();
    bindEvents();

    if (window.FTNKernel) {
      FTNKernel.register?.("home", api, {
        autoInit: false,
        meta: { version: VERSION }
      });

      // Community Pulse reads live from FTNDashboard at render time, so a
      // full re-render on these events is enough to keep it current -- no
      // local report/metrics state to keep in sync here anymore. Also
      // covers the mode indicator: re-rendering on mode:changed is what
      // makes it flip to the new mode immediately after a switch, with no
      // reload needed.
      FTNKernel.listen?.("reports:updated", () => render());
      FTNKernel.listen?.("report:created", () => render());
      FTNKernel.listen?.("mode:changed", () => render());
      FTNKernel.emit?.("home:ready", { version: VERSION });
    }

    STATE.initialized = true;
    return api;
  }

  function ensureContainer() {
    let el = resolve(STATE.target);
    if (el) return el;

    const host =
      document.querySelector("main") ||
      document.querySelector("#appRoot") ||
      document.body;

    el = document.createElement("section");
    el.id = "homeSection";
    el.className = "ftn-home";
    host.prepend(el);
    STATE.target = el;

    return el;
  }

  /* ========================================================
     RENDER
  ======================================================== */

  function render() {
    const el = resolve(STATE.target);
    if (!el) return null;

    // Neural Layer home (sando-neural.js). The legacy shell below remains the fallback.
    if (window.SandoNeural && window.SandoNeural.mount && window.SandoNeural.mount(el)) return el;

    const pulse = getPulseSummary();
    const mode = getModeInfo();

    el.innerHTML = `
      <section class="ftn-home-shell">
        <a class="ftn-home-cityrow" href="https://ftnplatform.org/sando/" data-ftn-city>&larr; Return to City Website</a>
        <div class="ftn-home-hero">
          <div class="ftn-home-mode-indicator ftn-home-mode-indicator--live" aria-label="${escapeHtml(mode.label)}">
            <span class="ftn-home-mode-dot" aria-hidden="true"></span>
            <span>${escapeHtml(mode.label)}</span>
          </div>

          <p class="eyebrow">Sando Connect</p>
          <h1>See it. Report it. Improve it.</h1>
          <p class="ftn-home-lede">Report local issues and follow what happens next in San Fernando.</p>
        </div>

        <div class="ftn-home-actions">
          <button type="button" class="ftn-home-action ftn-home-action--primary" data-home-action="report">
            <span class="ftn-home-action__icon" aria-hidden="true">🚨</span>
            <span class="ftn-home-action__label">Report a Community Issue</span>
          </button>

          <button type="button" class="ftn-home-action" data-home-action="activity">
            <span class="ftn-home-action__icon" aria-hidden="true">🗺️</span>
            <span class="ftn-home-action__label">Explore Communities</span>
          </button>


          <a class="ftn-home-action ftn-home-action--external" href="https://ftnplatform.org/boss-consulting/" target="_blank" rel="noopener">
            <span class="ftn-home-action__icon" aria-hidden="true">🌐</span>
            <span class="ftn-home-action__label">Boss Consulting and Political Strategy</span>
            <span class="ftn-home-action__external-mark" aria-hidden="true">↗</span>
          </a>
        </div>

        <div class="ftn-home-pulse-host" data-sando-pulse-host>
          <div class="ftn-home-pulse" aria-live="polite">
            <span class="ftn-home-pulse__dot" aria-hidden="true"></span>
            <div class="ftn-home-pulse__body">
              <p class="eyebrow">Community Pulse</p>
              <p class="ftn-home-pulse__text">${escapeHtml(pulse.text)}</p>
            </div>
          </div>
        </div>
      </section>
    `;

    bindEvents(el);
    animate(el);

    // Sando Pulse replaces the single-line strip when its module is present;
    // the strip above stays as the no-JS / failed-module fallback.
    const pulseHost = el.querySelector("[data-sando-pulse-host]");
    if (pulseHost && window.SandoPulse?.mountHome) window.SandoPulse.mountHome(pulseHost);

    return el;
  }

  function refresh() {
    render();
    emit("home:refreshed", {});
  }

  // Kept for external callers (ui.js's showSection("home") calls
  // FTNHome.refresh(), not setReports) -- retained only so any other
  // integration still calling this doesn't break; it no longer needs to
  // track a local report list.
  function setReports() {
    render();
  }

  /* ========================================================
     ACTIONS
  ======================================================== */

  function bindEvents(root = document) {
    root.querySelectorAll("[data-home-action]").forEach((button) => {
      if (button.dataset.ftnHomeBound === "true") return;
      button.dataset.ftnHomeBound = "true";

      button.addEventListener("click", () => {
        const action = button.getAttribute("data-home-action");
        handleAction(action);
      });
    });

    // href + target="_blank" stay as the real fallback (no-JS / plain
    // browser); on a native shell, intercept so the link opens in the
    // system browser via FTNApp.openExternalUrl() instead of the app's own
    // webview -- see app.js's openExternalUrl() for why that's needed.
    root.querySelectorAll(".ftn-home-action--external").forEach((link) => {
      if (link.dataset.ftnHomeBound === "true") return;
      link.dataset.ftnHomeBound = "true";

      link.addEventListener("click", (event) => {
        if (!window.Capacitor?.isNativePlatform?.() || !window.FTNApp?.openExternalUrl) return;
        event.preventDefault();
        window.FTNApp.openExternalUrl(link.href);
      });
    });

    root.querySelectorAll("[data-mode-indicator]").forEach((button) => {
      if (button.dataset.ftnHomeBound === "true") return;
      button.dataset.ftnHomeBound = "true";

      button.addEventListener("click", () => {
        window.FTNModeSelect?.openSelector?.();
      });
    });
  }

  function handleAction(action) {
    if (action === "report") return goTo("reportSection", "report");
    if (action === "dashboard") return goTo("dashboardSection", "dashboard");
    if (action === "activity") return goTo("feedSection", "activity");
    if (action === "founder") return openFounder();
  }

  function goTo(id, hash) {
    // Route through the shared section router when it's available so the
    // previously-visible section (e.g. home) actually gets hidden and the
    // top nav stays in sync -- this module's own hide/show fallback below
    // only ever showed the target, leaving it stacked under whatever was
    // already on screen.
    if (hash && window.FTNUI?.showSection) {
      FTNUI.showSection(hash);
      emit("home:navigation", { target: id, hash });
      return;
    }

    const target = document.querySelector(`#${id}`) || document.querySelector(`[data-section="${hash}"]`);
    if (target) {
      target.classList.remove("hidden");
      target.hidden = false;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    if (hash) history.replaceState(null, "", `#${hash}`);
    emit("home:navigation", { target: id, hash });
  }

  function openFounder() {
    if (window.FTNPreview?.openFounderRegistration) {
      FTNPreview.openFounderRegistration();
      return;
    }

    if (window.FTNLaunch?.renderPanel) {
      const panel = document.querySelector("#launchPanel");
      if (panel) panel.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    if (window.FTNLaunch?.featureState) {
      emit("home:founderClicked", {});
    }
  }

  /* ========================================================
     MODE INDICATOR
  ======================================================== */

  // app.js's getMode() (persisted under ftn_app_state_v1) is the single
  // source of truth for current mode -- this only reads it for display,
  // never tracks its own copy.
  function getModeInfo() {
    return { label: window.FTN_CONFIG?.LOCAL_REVIEW ? "ON THIS DEVICE" : "COMMUNITY REPORTING" };
  }

  /* ========================================================
     COMMUNITY PULSE
  ======================================================== */

  // Reads from FTNDashboard's own metrics calculator -- the same source
  // the real dashboard Community Pulse section and newswire trend
  // headlines already use -- so this compact indicator never disagrees
  // with the full dashboard. Falls back through the same report-source
  // chain this module used before, for the rare case FTNDashboard hasn't
  // loaded any reports yet at first paint.
  function getPulseSummary() {
    const reports = getPulseReports();
    const metrics = window.FTNDashboard?.calculateMetrics
      ? FTNDashboard.calculateMetrics(reports, reports)
      : { total: reports.length, topCommunity: null };

    if (!metrics.total) {
      return { total: 0, text: "Be the first voice in your community." };
    }

    const text = metrics.topCommunity
      ? `${formatNumber(metrics.total)} reports so far — ${metrics.topCommunity[0]} is most active.`
      : `${formatNumber(metrics.total)} reports so far.`;

    return { total: metrics.total, text };
  }

  function getPulseReports() {
    if (window.FTN_CONFIG?.LOCAL_REVIEW) {
      const localReports = window.FTNReports?.getReports?.();
      return localReports?.length ? localReports : (window.SandoReviewReports || []);
    }
    const integrationReports = window.FTNIntegration?.getActiveReports?.();
    if (Array.isArray(integrationReports) && integrationReports.length) return integrationReports;

    const dashboardState = window.FTNDashboard?.getDashboardState?.();
    if (Array.isArray(dashboardState?.issues) && dashboardState.issues.length) return dashboardState.issues;
    if (Array.isArray(dashboardState?.filteredIssues) && dashboardState.filteredIssues.length) return dashboardState.filteredIssues;

    return [];
  }

  /* ========================================================
     HELPERS
  ======================================================== */

  function formatNumber(v) {
    return new Intl.NumberFormat().format(Number(v || 0));
  }

  function escapeHtml(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function resolve(target) {
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function emit(name, payload) {
    if (window.FTNKernel?.emit) FTNKernel.emit(name, payload);
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  function animate(root) {
    if (!window.FTNAnimations?.slideUp) return;
    root.querySelectorAll(".ftn-home-pulse, .ftn-home-action").forEach((el) => {
      FTNAnimations.slideUp(el, 280);
    });
  }

  /* ========================================================
     STYLES
  ======================================================== */

  function injectStyles() {
    const existing = document.getElementById("ftnHomeStyles");
    if (existing) existing.remove();

    const style = document.createElement("style");
    style.id = "ftnHomeStyles";
    style.textContent = `
      .ftn-home-shell {
        margin: 1rem 0 1.5rem;
        display: grid;
        gap: 1rem;
      }

      .ftn-home-hero {
        position: relative;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 24px;
        background:
          radial-gradient(circle at top right, rgba(38, 109, 188,.16), transparent 35%),
          linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.035));
        box-shadow: 0 18px 40px rgba(0,0,0,.32);
        padding: 2.75rem 1.25rem 1.25rem;
      }

      .ftn-home-mode-indicator {
        position: absolute;
        top: .9rem;
        right: .9rem;
        display: inline-flex;
        align-items: center;
        gap: .35rem;
        border: 1px solid var(--ftn-line, rgba(255,255,255,.14));
        border-radius: 999px;
        padding: .4rem .7rem;
        background: rgba(0,0,0,.38);
        font-size: .7rem;
        font-weight: 900;
        letter-spacing: .04em;
        color: var(--ftn-electric-blue, #3b82f6);
      }

      .ftn-home-mode-indicator--live {
        color: #226ab6;
        border-color: rgba(38, 109, 188,.4);
      }

      .ftn-home-mode-dot {
        width: .48rem; height: .48rem; border-radius: 50%; background: #7abcff;
      }

      .ftn-home-mode-indicator:hover,
      .ftn-home-mode-indicator:focus-visible {
        background: rgba(0,0,0,.52);
      }

      .ftn-home-hero h1 {
        margin: .25rem 0 .5rem;
        font-size: clamp(2rem, 8vw, 4.2rem);
        line-height: .98;
        letter-spacing: -.06em;
      }

      .ftn-home-lede {
        margin: 0;
        color: #b6c0cf;
      }

      .ftn-home-pulse {
        display: flex;
        align-items: flex-start;
        gap: .85rem;
        border: 1px solid rgba(255,255,255,.10);
        border-radius: 18px;
        background:
          linear-gradient(180deg, rgba(255,255,255,.05), rgba(255,255,255,.02)),
          rgba(9,10,14,.6);
        box-shadow: inset 0 1px 0 rgba(255,255,255,.06);
        padding: 1rem 1.1rem;
      }

      .ftn-home-pulse__dot {
        flex: 0 0 auto;
        width: 10px;
        height: 10px;
        margin-top: .35rem;
        border-radius: 50%;
        background: #145ba7;
        box-shadow: 0 0 0 5px rgba(38, 109, 188,.18);
        animation: ftnHomePulseHeartbeat 1.8s ease-in-out infinite;
      }

      @keyframes ftnHomePulseHeartbeat {
        0%, 100% { transform: scale(1); opacity: 1; }
        50% { transform: scale(1.35); opacity: .68; }
      }

      @media (prefers-reduced-motion: reduce) {
        .ftn-home-pulse__dot {
          animation: none;
        }
      }

      .ftn-home-pulse__body {
        min-width: 0;
      }

      .ftn-home-pulse__body .eyebrow {
        margin-bottom: .3rem;
      }

      .ftn-home-pulse__text {
        margin: 0;
        color: #fff;
        font-weight: 700;
      }

      .ftn-home-actions {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: .85rem;
      }

      .ftn-home-action {
        display: flex;
        align-items: center;
        gap: .75rem;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 20px;
        padding: 1.1rem;
        background: rgba(255,255,255,.055);
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
        min-height: 46px;
        transition: transform .15s ease, border-color .15s ease, background .15s ease;
      }

      .ftn-home-action:hover,
      .ftn-home-action:focus-visible {
        transform: translateY(-2px);
        border-color: rgba(38, 109, 188,.5);
        background: rgba(255,255,255,.09);
      }

      .ftn-home-action:active {
        transform: translateY(0);
      }

      .ftn-home-action--primary {
        border-color: rgba(255,255,255,.18);
        background:
          linear-gradient(135deg, rgba(255,255,255,.14), transparent),
          linear-gradient(135deg, #145ba7, #226ab6);
        color: #fff;
      }

      .ftn-home-action--external {
        justify-content: space-between;
      }

      .ftn-home-action__external-mark {
        flex: 0 0 auto;
        margin-left: auto;
        color: var(--ftn-electric-blue, #3b82f6);
        font-weight: 900;
        font-size: 1.05rem;
      }

      .ftn-home-action__icon {
        flex: 0 0 auto;
        font-size: 1.6rem;
        line-height: 1;
      }

      .ftn-home-action__label {
        font-weight: 900;
        font-size: 1.02rem;
      }

      @media (max-width: 620px) {
        .ftn-home-actions {
          grid-template-columns: 1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }

  const api = Object.freeze({
    VERSION,
    init,
    render,
    refresh,
    setReports
  });

  window.FTNHome = api;
})();
