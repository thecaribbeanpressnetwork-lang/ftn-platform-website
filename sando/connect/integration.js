/* ==========================================================
   FTN Platform — Sando Connect
   integration.js
   Version: 1.0.1 Preview Integration Layer Repair Pass 6
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Final coordination layer for FTN Platform Public Beta.
   - Initializes modules in a safe order.
   - Synchronizes Preview Mode, Launch, Demo, Dashboard V2,
     Executive Brief, Leaderboards, Newswire, Founders, Share,
     Charts, Widgets, Notifications, Themes, and Animations.
   - Provides one central refresh method.
   - Prevents duplicate event binding and excessive redraws.

   Browser Global:
   - window.FTNIntegration

   Load Order Recommendation:
   1. config.js / constants.js / utils.js
   2. reports.js
   3. dashboard.js
   4. demo-engine.js
   5. kernel.js
   6. platform.js
   7. preview.js
   8. scenarios.js
   9. newswire.js
   10. founders.js
   11. share.js
   12. widgets.js
   13. charts.js
   14. animations.js
   15. themes.js
   16. executive-brief.js
   17. leaderboards.js
   18. dashboard-v2.js
   19. launch.js
   20. notifications.js
   21. integration.js
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.1-preview-repair-pass-6";

  const STATE = {
    initialized: false,
    bound: false,
    refreshing: false,
    refreshTimer: null,
    lastRefreshAt: null,
    lastReportsHash: "",
    modules: {},
    options: {
      autoBootKernel: true,
      autoStartPlatform: true,
      autoRenderDashboardV2: true,
      autoRenderLaunch: true,
      refreshDelayMs: 120
    }
  };

  /* ========================================================
     01. INIT
  ======================================================== */

  async function init(options = {}) {
    if (STATE.initialized) {
      return api;
    }

    STATE.options = {
      ...STATE.options,
      ...options
    };

    discoverModules();
    bootKernel();
    startPlatform();
    initializePresentation();
    initializeLaunch();
    initializeDashboard();
    STATE.initialized = true;

    bindEvents();

    await refresh({ reason: "initial-load", immediate: true });

    emit("integration:ready", {
      version: VERSION,
      modules: getModuleStatus()
    });

    return api;
  }

  function discoverModules() {
    STATE.modules = {
      kernel: window.FTNKernel || null,
      platform: window.FTNPlatform || null,
      preview: window.FTNPreview || null,
      launch: window.FTNLaunch || null,
      dashboard: window.FTNDashboard || null,
      dashboardV2: window.FTNDashboardV2 || null,
      reports: window.FTNReports || null,
      demo: window.FTNDemoEngine || null,
      scenarios: window.FTNScenarios || null,
      newswire: window.FTNNewswire || null,
      founders: window.FTNFounders || window.Founders || null,
      share: window.FTNShare || null,
      widgets: window.FTNWidgets || null,
      charts: window.FTNCharts || null,
      animations: window.FTNAnimations || null,
      themes: window.FTNThemes || null,
      executiveBrief: window.FTNExecutiveBrief || null,
      leaderboards: window.FTNLeaderboards || null,
      notifications: window.FTNNotifications || null,
      ui: window.FTNUI || null
    };

    return STATE.modules;
  }

  function bootKernel() {
    const kernel = STATE.modules.kernel;
    if (!kernel || STATE.options.autoBootKernel === false) return false;

    try {
      kernel.autoRegisterGlobals?.();
      kernel.wireCommonEvents?.();
      kernel.boot?.();
      return true;
    } catch (error) {
      console.warn("FTN integration could not boot kernel.", error);
      return false;
    }
  }

  function startPlatform() {
    const platform = STATE.modules.platform;
    if (!platform || STATE.options.autoStartPlatform === false) return false;

    try {
      platform.start?.();
      return true;
    } catch (error) {
      console.warn("FTN integration could not start platform.", error);
      return false;
    }
  }

  function initializePresentation() {
    try {
      STATE.modules.themes?.restore?.();
      STATE.modules.themes?.injectBaseStyles?.();

      STATE.modules.animations?.injectStyles?.();
      STATE.modules.widgets?.injectStyles?.();
      STATE.modules.charts?.injectStyles?.();
    } catch (error) {
      console.warn("FTN presentation initialization failed.", error);
    }
  }

  function initializeLaunch() {
    try {
      STATE.modules.launch?.init?.();
      STATE.modules.preview?.init?.();
      STATE.modules.notifications?.init?.();
    } catch (error) {
      console.warn("FTN launch initialization failed.", error);
    }
  }

  function initializeDashboard() {
    try {
      if (STATE.options.autoRenderDashboardV2 && STATE.modules.dashboardV2?.init) {
        STATE.modules.dashboardV2.init({
          reports: getActiveReports(),
          period: getPeriod()
        });
      }
    } catch (error) {
      console.warn("FTN dashboard initialization failed.", error);
    }
  }

  /* ========================================================
     02. EVENT WIRING
  ======================================================== */

  function bindEvents() {
    if (STATE.bound) return;
    STATE.bound = true;

    const kernel = STATE.modules.kernel;

    if (kernel?.listen) {
      kernel.listen("report:created", () => scheduleRefresh("report-created"));
      kernel.listen("reports:updated", () => scheduleRefresh("reports-updated"));
      kernel.listen("founder:registered", () => scheduleRefresh("founder-registered"));
      kernel.listen("launch:milestoneReached", () => scheduleRefresh("launch-milestone"));
      kernel.listen("scenario:changed", () => scheduleRefresh("scenario-changed"));
      kernel.listen("mode:changed", () => scheduleRefresh("mode-changed"));
      kernel.listen("dashboard:refresh", () => scheduleRefresh("dashboard-refresh"));
      kernel.listen("platform:sync", () => scheduleRefresh("platform-sync"));
    }

    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) scheduleRefresh("visibility-return");
    });

    window.addEventListener("online", () => scheduleRefresh("online"));
    window.addEventListener("offline", () => notify("Connection is offline.", "warning"));
  }

  function scheduleRefresh(reason = "scheduled") {
    if (STATE.refreshTimer) clearTimeout(STATE.refreshTimer);

    STATE.refreshTimer = setTimeout(() => {
      refresh({ reason });
    }, STATE.options.refreshDelayMs);
  }

  /* ========================================================
     03. REFRESH
  ======================================================== */

  async function refresh(options = {}) {
    if (STATE.refreshing && !options.immediate) return getStatus();

    STATE.refreshing = true;

    try {
      discoverModules();

      const reports = getActiveReports();
      const period = getPeriod();
      const reportsHash = hashReports(reports);

      const shouldRefreshData =
        options.immediate ||
        reportsHash !== STATE.lastReportsHash ||
        options.reason !== "timer";

      if (shouldRefreshData) {
        refreshDashboard(reports, period);
        refreshExecutiveBrief(reports, period);
        refreshLeaderboards(reports);
        refreshNewswire(reports);
        refreshLaunch();
        refreshPreview();
      }

      STATE.lastReportsHash = reportsHash;
      STATE.lastRefreshAt = new Date().toISOString();

      emit("integration:refreshed", {
        reason: options.reason || "manual",
        reportCount: reports.length,
        period,
        refreshedAt: STATE.lastRefreshAt
      });

      return getStatus();
    } catch (error) {
      console.error("FTN integration refresh failed.", error);
      notify("Refresh failed. Local data remains available.", "warning");
      return getStatus();
    } finally {
      STATE.refreshing = false;
    }
  }

  function refreshDashboard(reports, period) {
    try {
      STATE.modules.dashboard?.setDashboardIssues?.(reports);
      STATE.modules.dashboard?.setDashboardPeriod?.(period);
      STATE.modules.dashboard?.refreshDashboard?.(reports);

      if (STATE.modules.dashboardV2?.setReports) {
        STATE.modules.dashboardV2.setReports(reports);
        STATE.modules.dashboardV2.setPeriod?.(period);
      } else if (STATE.modules.dashboardV2?.init) {
        STATE.modules.dashboardV2.init({ reports, period });
      }
    } catch (error) {
      console.warn("Dashboard refresh failed.", error);
    }
  }

  function refreshExecutiveBrief(reports, period) {
    try {
      STATE.modules.executiveBrief?.generate?.({ reports }, { period });

      const target =
        document.querySelector("#executiveBriefV2") ||
        document.querySelector("[data-executive-brief-v2]");

      if (target && STATE.modules.executiveBrief?.render) {
        STATE.modules.executiveBrief.render(target);
      }
    } catch (error) {
      console.warn("Executive brief refresh failed.", error);
    }
  }

  function refreshLeaderboards(reports) {
    try {
      const founders = getFounderProgress();
      const leaders = STATE.modules.leaderboards?.generate?.(reports, founders);

      const target =
        document.querySelector("#leaderboardsPanel") ||
        document.querySelector("[data-leaderboards-panel]");

      if (target && STATE.modules.leaderboards?.render && leaders) {
        STATE.modules.leaderboards.render(target, leaders);
      }
    } catch (error) {
      console.warn("Leaderboards refresh failed.", error);
    }
  }

  function refreshNewswire(reports) {
    try {
      STATE.modules.newswire?.updateReports?.(reports);
      STATE.modules.newswire?.refresh?.();

      const headline =
        STATE.modules.newswire?.current?.()?.text ||
        STATE.modules.newswire?.getCurrent?.()?.text ||
        "";

      document.querySelectorAll("[data-newswire-text], #dashboardV2NewsText").forEach((el) => {
        if (headline) el.textContent = headline;
      });
    } catch (error) {
      console.warn("Newswire refresh failed.", error);
    }
  }

  function refreshLaunch() {
    try {
      // Not renderAll() -- that rebuilds the whole panel's innerHTML for
      // no reason on every refresh cascade (see app.js's own refresh() for
      // the same fix and full explanation). The countdown updates itself
      // independently every second; founder progress/status are the only
      // things here that can actually change.
      STATE.modules.launch?.renderFounderProgress?.();
      STATE.modules.launch?.renderStatusBadges?.();
    } catch (error) {
      console.warn("Launch refresh failed.", error);
    }
  }

  function refreshPreview() {
    try {
      STATE.modules.preview?.refresh?.();
      STATE.modules.preview?.render?.();
    } catch (error) {
      console.warn("Preview refresh failed.", error);
    }
  }

  /* ========================================================
     04. DATA SOURCES
  ======================================================== */

  function getActiveReports() {
    const mode = getMode();

    if (mode === "preview") {
      const demoReports =
        safeCall(() => STATE.modules.demo?.getReports?.()) ||
        safeCall(() => STATE.modules.demo?.generate?.()) ||
        safeCall(() => STATE.modules.demo?.getState?.()?.reports);

      if (Array.isArray(demoReports) && demoReports.length) {
        // Any report the user submits while in Preview Mode is tracked
        // separately by reports.js (savePreviewReport) — merge it on top
        // of the demo dataset so a live demo submission stays visible
        // instead of being silently discarded on the next refresh.
        const userPreviewReports = safeCall(() => STATE.modules.reports?.getReports?.()) || [];
        const merged = Array.isArray(userPreviewReports) && userPreviewReports.length
          ? [...userPreviewReports, ...demoReports]
          : demoReports;

        return normalizeReports(merged);
      }

      const dashboardState = safeCall(() => STATE.modules.dashboard?.getDashboardState?.());

      if (Array.isArray(dashboardState?.issues) && dashboardState.issues.length) {
        return normalizeReports(dashboardState.issues);
      }

      if (Array.isArray(dashboardState?.filteredIssues) && dashboardState.filteredIssues.length) {
        return normalizeReports(dashboardState.filteredIssues);
      }
    }

    // Live mode reads only real report storage — never demo data, and never
    // dashboard state, which may still hold reports cached from Preview Mode.
    // Last-resort literal must match reports.js's namespaced Live-mode key
    // (ftn_live_<base>), not the pre-namespace flat key this used to read,
    // or a working reports.js and this fallback would silently disagree.
    const liveReportsKey = (window.FTN_CONFIG?.REPORTS?.storageKey || "ftn_reports_v1").replace(/^ftn_/, "ftn_live_");
    const localReports =
      safeCall(() => STATE.modules.reports?.readLocal?.()) ||
      safeCall(() => STATE.modules.reports?.loadLocalReports?.()) ||
      safeCall(() => STATE.modules.reports?.getReports?.()) ||
      safeCall(() => JSON.parse(localStorage.getItem(liveReportsKey) || "[]"));

    return normalizeReports(Array.isArray(localReports) ? localReports : []);
  }

  function normalizeReports(reports = []) {
    return (Array.isArray(reports) ? reports : []).map((report) => ({
      ...report,
      id: report.id || report.caseNumber || createId(),
      caseNumber: report.caseNumber || report.case_number || "",
      title: report.title || "Untitled Report",
      category: report.category || report.issueType || "Other",
      issueType: report.issueType || report.category || "Other",
      community: report.community || report.location?.humanLocation || "Unspecified location",
      status: report.status || "reported",
      created_at: report.created_at || report.createdAt || new Date().toISOString(),
      photos: Array.isArray(report.photos)
        ? report.photos
        : report.photo_data_url || report.photoDataUrl
          ? [report.photo_data_url || report.photoDataUrl]
          : []
    }));
  }

  function getMode() {
    return STATE.modules.kernel?.getState?.("mode") ||
      (STATE.modules.launch?.getStatus?.()?.isLive ? "live" : "preview");
  }

  function getPeriod() {
    return document.querySelector("#dashboardV2Period")?.value ||
      document.querySelector("#dashboardTimeFilter")?.value ||
      "all-time";
  }

  function getFounderProgress() {
    const founders = STATE.modules.founders;
    const launch = STATE.modules.launch;

    const progress =
      safeCall(() => founders?.progress?.()) ||
      safeCall(() => launch?.getFounderProgress?.()) ||
      {};

    return {
      count: progress.current || progress.count || 0,
      target: progress.target || 100000
    };
  }

  /* ========================================================
     05. STATUS / HEALTH
  ======================================================== */

  function getStatus() {
    return {
      version: VERSION,
      initialized: STATE.initialized,
      refreshing: STATE.refreshing,
      lastRefreshAt: STATE.lastRefreshAt,
      mode: getMode(),
      period: getPeriod(),
      reports: getActiveReports().length,
      modules: getModuleStatus()
    };
  }

  function getModuleStatus() {
    discoverModules();

    return Object.fromEntries(
      Object.entries(STATE.modules).map(([name, module]) => [
        name,
        Boolean(module)
      ])
    );
  }

  function health() {
    const status = getStatus();

    const missing = Object.entries(status.modules)
      .filter(([, loaded]) => !loaded)
      .map(([name]) => name);

    return {
      ...status,
      healthy: missing.length === 0,
      missing
    };
  }

  /* ========================================================
     06. HELPERS
  ======================================================== */

  function notify(message, type = "info") {
    if (STATE.modules.notifications?.notify) {
      return STATE.modules.notifications.notify({ type, message });
    }

    if (STATE.modules.ui?.showToast) {
      return STATE.modules.ui.showToast(message, type);
    }

    if (type === "error") console.error(message);
    else if (type === "warning") console.warn(message);
    else console.log(message);
  }

  function emit(name, payload) {
    if (STATE.modules.kernel?.emit) {
      STATE.modules.kernel.emit(name, payload);
    }

    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  function safeCall(fn) {
    try {
      return typeof fn === "function" ? fn() : null;
    } catch {
      return null;
    }
  }

  function hashReports(reports = []) {
    return JSON.stringify(
      reports.map((r) => [
        r.id,
        r.caseNumber,
        r.status,
        r.confirmations,
        r.updated_at || r.updatedAt || r.created_at || r.createdAt
      ])
    );
  }

  function createId() {
    return globalThis.crypto?.randomUUID?.() || `ftn-int-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  /* ========================================================
     07. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    init,
    refresh,
    scheduleRefresh,

    discoverModules,
    getActiveReports,
    getMode,
    getPeriod,
    getFounderProgress,

    getStatus,
    getModuleStatus,
    health
  });

  window.FTNIntegration = api;
})();
