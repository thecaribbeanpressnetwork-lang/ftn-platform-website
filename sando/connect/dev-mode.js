/* ==========================================================
   FTN Platform — Sando Connect
   dev-mode.js
   Version: 1.0.0 Preview

   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Hidden Developer Tools panel (reached by tapping the footer version
     number 7 times) with a traffic-light System Health Monitor.
   - Safe cache/refresh utilities. Never erases offline-queued reports.
   - Pull-to-refresh for Community Data.
   - All diagnostics here are anonymous and operational only -- nothing
     citizen-identifying is ever shown.

   Browser Global:
   - window.FTNDevMode
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";
  const BUILD_NUMBER = "8";
  const BUILD_VERSION_NAME = "1.0.7";
  const TAP_TARGET_COUNT = 7;
  const TAP_WINDOW_MS = 2500;

  const STATE = {
    tapCount: 0,
    tapTimer: null,
    els: {}
  };

  function init() {
    cacheElements();
    bindVersionTap();
    bindPanelControls();
    bindPullToRefresh();
    return api;
  }

  function cacheElements() {
    STATE.els = {
      tapTarget: document.getElementById("appVersionTapTarget"),
      panel: document.getElementById("devModePanel"),
      closeBtn: document.getElementById("devModeCloseBtn"),
      healthList: document.getElementById("devHealthList"),
      detailsList: document.getElementById("devDetailsList"),
      exportBtn: document.getElementById("devExportLogsBtn"),
      forceRefreshBtn: document.getElementById("devForceRefreshBtn"),
      clearCacheBtn: document.getElementById("devClearCacheBtn"),
      rebuildCacheBtn: document.getElementById("devRebuildCacheBtn")
    };
  }

  /* ========================================================
     7-TAP TRIGGER
  ======================================================== */

  function bindVersionTap() {
    const target = STATE.els.tapTarget;
    if (!target || target.dataset.ftnDevTapBound === "true") return;

    target.dataset.ftnDevTapBound = "true";
    target.addEventListener("click", () => {
      STATE.tapCount += 1;

      clearTimeout(STATE.tapTimer);
      STATE.tapTimer = setTimeout(() => { STATE.tapCount = 0; }, TAP_WINDOW_MS);

      if (STATE.tapCount >= TAP_TARGET_COUNT) {
        STATE.tapCount = 0;
        openPanel();
      }
    });
  }

  /* ========================================================
     PANEL
  ======================================================== */

  function bindPanelControls() {
    STATE.els.closeBtn?.addEventListener("click", closePanel);
    STATE.els.exportBtn?.addEventListener("click", exportLogs);
    STATE.els.forceRefreshBtn?.addEventListener("click", forceRefresh);
    STATE.els.clearCacheBtn?.addEventListener("click", () => clearCache({ reload: true }));
    STATE.els.rebuildCacheBtn?.addEventListener("click", rebuildCache);
  }

  async function openPanel() {
    const panel = STATE.els.panel;
    if (!panel) return;

    panel.hidden = false;
    panel.setAttribute("aria-hidden", "false");

    await renderHealth();
    await renderDetails();
  }

  function closePanel() {
    const panel = STATE.els.panel;
    if (!panel) return;
    panel.hidden = true;
    panel.setAttribute("aria-hidden", "true");
  }

  /* ========================================================
     HEALTH MONITOR (traffic-light)
  ======================================================== */

  async function renderHealth() {
    const list = STATE.els.healthList;
    if (!list) return;

    const checks = await Promise.all([
      checkDatabase(),
      checkCamera(),
      checkGallery(),
      checkGPS(),
      checkStorage(),
      checkOfflineQueue(),
      checkServiceWorker(),
      checkNetwork(),
      checkSync()
    ]);

    list.innerHTML = checks.map((check) => `
      <li class="dev-health-item dev-health-item--${check.status}">
        <span class="dev-health-dot" aria-hidden="true"></span>
        <span class="dev-health-label">${escapeHtml(check.label)}</span>
        <span class="dev-health-detail">${escapeHtml(check.detail)}</span>
      </li>
    `).join("");
  }

  function checkDatabase() {
    try {
      const testKey = "__ftn_health_check__";
      localStorage.setItem(testKey, "1");
      localStorage.removeItem(testKey);
      return { label: "Database", status: "green", detail: "localStorage available" };
    } catch {
      return { label: "Database", status: "red", detail: "localStorage unavailable" };
    }
  }

  function checkCamera() {
    const supported = Boolean(document.getElementById("photo"));
    return { label: "Camera", status: supported ? "green" : "yellow", detail: supported ? "Input ready" : "Not detected" };
  }

  function checkGallery() {
    const supported = Boolean(document.getElementById("photoGallery"));
    return { label: "Gallery", status: supported ? "green" : "yellow", detail: supported ? "Input ready" : "Not detected" };
  }

  function checkGPS() {
    const supported = Boolean(navigator.geolocation);
    return { label: "GPS", status: supported ? "green" : "red", detail: supported ? "Supported" : "Not supported" };
  }

  async function checkStorage() {
    try {
      if (navigator.storage?.estimate) {
        const est = await navigator.storage.estimate();
        const usedMb = ((est.usage || 0) / (1024 * 1024)).toFixed(1);
        const quotaMb = ((est.quota || 0) / (1024 * 1024)).toFixed(0);
        return { label: "Storage", status: "green", detail: `${usedMb}MB / ${quotaMb}MB` };
      }
      return { label: "Storage", status: "yellow", detail: "Estimate unavailable" };
    } catch {
      return { label: "Storage", status: "yellow", detail: "Estimate unavailable" };
    }
  }

  function checkOfflineQueue() {
    try {
      const queue = window.FTNReports?.getOfflineQueue?.() || [];
      const status = queue.length === 0 ? "green" : "yellow";
      return { label: "Offline Queue", status, detail: `${queue.length} queued` };
    } catch {
      return { label: "Offline Queue", status: "yellow", detail: "Unavailable" };
    }
  }

  function checkServiceWorker() {
    if (!("serviceWorker" in navigator)) return { label: "Service Worker", status: "red", detail: "Not supported" };
    const controlled = Boolean(navigator.serviceWorker.controller);
    return { label: "Service Worker", status: controlled ? "green" : "yellow", detail: controlled ? "Active" : "Not controlling this page" };
  }

  function checkNetwork() {
    const online = navigator.onLine;
    return { label: "Network", status: online ? "green" : "yellow", detail: online ? "Online" : "Offline" };
  }

  function checkSync() {
    try {
      const queue = window.FTNReports?.getOfflineQueue?.() || [];
      const newsTips = window.FTNNewsTips?.getQueue?.() || [];
      const pending = queue.length + newsTips.filter((t) => t.uploadStatus !== "synced").length;
      return { label: "Sync", status: pending === 0 ? "green" : "yellow", detail: pending === 0 ? "Nothing pending" : `${pending} pending` };
    } catch {
      return { label: "Sync", status: "yellow", detail: "Unavailable" };
    }
  }

  /* ========================================================
     DETAILS
  ======================================================== */

  async function renderDetails() {
    const list = STATE.els.detailsList;
    if (!list) return;

    const details = await collectDetails();
    list.innerHTML = Object.entries(details).map(([key, value]) => `
      <dt>${escapeHtml(key)}</dt>
      <dd>${escapeHtml(String(value))}</dd>
    `).join("");
  }

  async function detectCacheVersion() {
    try {
      if (!("caches" in window)) return "unavailable";
      const keys = await caches.keys();
      const appCache = keys.find((key) => key.startsWith("ftn-community-connect-app-"));
      if (!appCache) return "unknown";
      return appCache.replace("ftn-community-connect-app-", "") || "unknown";
    } catch {
      return "unknown";
    }
  }

  async function collectDetails() {
    const androidMatch = navigator.userAgent.match(/Android\s([\d.]+)/);
    const deviceMatch = navigator.userAgent.match(/;\s*([^;)]+)\sBuild\//);
    const cacheVersion = await detectCacheVersion();

    return {
      "Build Number": BUILD_NUMBER,
      "Version Name": BUILD_VERSION_NAME,
      "Cache Version": cacheVersion,
      "Platform": navigator.platform || "unknown",
      "Android Version": androidMatch ? androidMatch[1] : "N/A",
      "Device": deviceMatch ? deviceMatch[1].trim() : "unknown",
      "Connection": navigator.onLine ? "Online" : "Offline",
      "Last Sync": readJson("ftn_last_sync_v1", null) || "Never",
      "Startup Time": window.FTN_PERF?.startupMs ? `${window.FTN_PERF.startupMs}ms` : "unknown"
    };
  }

  /* ========================================================
     ACTIONS
  ======================================================== */

  async function exportLogs() {
    const details = await collectDetails();
    const payload = {
      exportedAt: new Date().toISOString(),
      details,
      offlineQueueSize: window.FTNReports?.getOfflineQueue?.()?.length ?? null,
      newsTipQueueSize: window.FTNNewsTips?.getQueue?.()?.length ?? null
    };

    const text = JSON.stringify(payload, null, 2);

    try {
      await navigator.clipboard.writeText(text);
      notify("Diagnostic log copied to clipboard.", "success");
    } catch {
      console.log("[FTN Dev Log Export]", text);
      notify("Diagnostic log printed to console (clipboard unavailable).", "info");
    }
  }

  function forceRefresh() {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "SKIP_WAITING" });
    }
    location.reload();
  }

  function clearCache(options = {}) {
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({ type: "FTN_CLEAR_CACHE" });
    }
    notify("Cached data cleared. Your saved and queued reports were not affected.", "info");
    if (options.reload) setTimeout(() => location.reload(), 400);
  }

  function rebuildCache() {
    clearCache({ reload: false });
    setTimeout(() => {
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "SKIP_WAITING" });
      }
      location.reload();
    }, 500);
  }

  /* ========================================================
     PULL TO REFRESH (lightweight, no library)
  ======================================================== */

  function bindPullToRefresh() {
    let startY = null;
    let pulling = false;
    const threshold = 80;

    document.addEventListener("touchstart", (event) => {
      if (window.scrollY > 0) { startY = null; return; }
      startY = event.touches[0]?.clientY ?? null;
      pulling = false;
    }, { passive: true });

    document.addEventListener("touchmove", (event) => {
      if (startY == null) return;
      const delta = (event.touches[0]?.clientY ?? startY) - startY;
      pulling = delta > threshold && window.scrollY === 0;
    }, { passive: true });

    document.addEventListener("touchend", () => {
      if (pulling) {
        notify("Refreshing Community Data…", "info");
        window.FTNKernel?.emit?.("app:refreshRequested", { source: "pull-to-refresh" });
        window.FTNIntegration?.refresh?.({ reason: "pull-to-refresh" });
        window.FTNDashboard?.refreshDashboard?.({ reason: "pull-to-refresh" });
      }
      startY = null;
      pulling = false;
    }, { passive: true });
  }

  /* ========================================================
     HELPERS
  ======================================================== */

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));
  }

  function notify(message, type = "info") {
    if (window.FTNNotifications?.notify) return window.FTNNotifications.notify({ type, message });
    if (window.FTNUI?.showToast) return window.FTNUI.showToast(message, type);
    console.log(`[FTN ${type}] ${message}`);
  }

  const api = Object.freeze({
    VERSION,
    BUILD_NUMBER,
    BUILD_VERSION_NAME,
    openPanel,
    closePanel,
    exportLogs,
    forceRefresh,
    clearCache,
    rebuildCache
  });

  window.FTNDevMode = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
