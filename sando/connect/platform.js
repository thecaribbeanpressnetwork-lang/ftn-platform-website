/* ==========================================================
FTN Platform - Sando Connect
platform.js
Version: 1.0.1 RC Stabilization

Purpose:
Application coordinator built on top of kernel.js.
Classic browser script. No ES module exports.
========================================================== */

(function () {
  "use strict";

  // The FTN-owned QR artwork at assets/rewards/logos/qr-code.png is the
  // canonical Community Connect QR. certificate.js and rewards.js already
  // fall back to that asset when the dynamic QR canvas helper is absent.
  // Disable only that helper here (after civic-media.js has loaded, before
  // certificate.js/rewards.js load) so every on-screen certificate/reward
  // uses the approved QR without disturbing the rest of FTNCivicMedia.
  if (window.FTNCivicMedia) {
    window.FTNCivicMedia.buildQRCanvas = null;
  }

  const VERSION = "1.0.1-rc-stabilization";

  let kernel = null;
  let started = false;
  let servicesBound = false;

  function getKernel() {
    kernel = window.FTNKernel || kernel;
    return kernel;
  }

  async function start() {
    const activeKernel = getKernel();

    if (!activeKernel) {
      console.warn("[FTN Platform] FTNKernel not found. Platform start skipped.");
      return health();
    }

    if (started) {
      return health();
    }

    try {
      if (typeof activeKernel.boot === "function") {
        await activeKernel.boot();
      }

      registerModules();
      safeCall("kernel.autoRegisterGlobals", function () {
        activeKernel.autoRegisterGlobals?.();
      });

      safeCall("kernel.wireCommonEvents", function () {
        activeKernel.wireCommonEvents?.();
      });

      initializeServices();

      started = true;

      activeKernel.emit?.("platform:started", {
        version: VERSION,
        startedAt: new Date().toISOString()
      });

      return health();
    } catch (error) {
      console.error("[FTN Platform] Start failed.", error);
      activeKernel.logError?.("Platform start failed.", error);
      return health();
    }
  }

  function stop() {
    const activeKernel = getKernel();

    if (!activeKernel) {
      started = false;
      return false;
    }

    safeCall("kernel.emit platform:stopping", function () {
      activeKernel.emit?.("platform:stopping", {});
    });

    started = false;
    return true;
  }

  async function restart() {
    stop();
    return start();
  }

  function refresh(reason) {
    const activeKernel = getKernel();

    if (!activeKernel) return false;

    activeKernel.emit?.("dashboard:refresh", { reason: reason || "platform-refresh" });
    activeKernel.emit?.("newswire:refresh", { reason: reason || "platform-refresh" });
    activeKernel.emit?.("preview:refresh", { reason: reason || "platform-refresh" });
    activeKernel.emit?.("reports:refresh", { reason: reason || "platform-refresh" });

    if (window.FTNDashboard?.refreshDashboard) {
      safeCall("FTNDashboard.refreshDashboard", function () {
        window.FTNDashboard.refreshDashboard({ reason: reason || "platform-refresh" });
      });
    }

    if (window.FTNNewswire?.refresh) {
      safeCall("FTNNewswire.refresh", function () {
        window.FTNNewswire.refresh();
      });
    }

    return true;
  }

  function sync() {
    const activeKernel = getKernel();

    if (!activeKernel) return false;

    activeKernel.emit?.("platform:sync", {
      at: new Date().toISOString()
    });

    return true;
  }

  function initializeServices() {
    const activeKernel = getKernel();

    if (!activeKernel || servicesBound) return false;

    servicesBound = true;

    activeKernel.listen?.("report:created", function () {
      refresh("report-created");
    });

    activeKernel.listen?.("founder:registered", function () {
      refresh("founder-registered");
    });

    activeKernel.listen?.("scenario:changed", function () {
      refresh("scenario-changed");
    });

    activeKernel.listen?.("mode:changed", function () {
      refresh("mode-changed");
    });

    return true;
  }

  function registerModules() {
    const activeKernel = getKernel();

    if (!activeKernel || typeof activeKernel.register !== "function") {
      return [];
    }

    const globals = {
      preview: window.FTNPreview,
      dashboard: window.FTNDashboard,
      reports: window.FTNReports,
      newswire: window.FTNNewswire,
      scenarios: window.FTNScenarios,
      share: window.FTNShare,
      founders: window.FTNFounders || window.Founders,
      demo: window.FTNDemoEngine,
      ui: window.FTNUI,
      launch: window.FTNLaunch,
      home: window.FTNHome,
      executiveBrief: window.FTNExecutiveBrief,
      leaderboards: window.FTNLeaderboards,
      widgets: window.FTNWidgets,
      charts: window.FTNCharts,
      integration: window.FTNIntegration
    };

    Object.entries(globals).forEach(function ([name, module]) {
      if (!module) return;

      try {
        if (!activeKernel.getModule?.(name)) {
          activeKernel.register(name, module);
        }
      } catch (error) {
        console.warn("[FTN Platform] Module registration skipped:", name, error);
      }
    });

    return activeKernel.listModules?.() || [];
  }

  function health() {
    const activeKernel = getKernel();

    return {
      platform: started ? "running" : "stopped",
      kernel: activeKernel ? "available" : "missing",
      version: VERSION,
      modules: activeKernel?.listModules?.() || [],
      timers: activeKernel?.listTimers?.() || [],
      state: activeKernel?.getState?.() || {}
    };
  }

  function version() {
    return VERSION;
  }

  function ready(callback) {
    const activeKernel = getKernel();

    if (!activeKernel || typeof callback !== "function") return false;

    activeKernel.ready?.(callback);
    return true;
  }

  function safeCall(label, fn) {
    try {
      if (typeof fn === "function") return fn();
    } catch (error) {
      console.warn("[FTN Platform]", label, "failed.", error);
    }

    return null;
  }

  window.FTNPlatform = {
    start,
    stop,
    restart,
    refresh,
    sync,
    ready,
    health,
    version,
    registerModules
  };
})();