/* ==========================================================
   FTN Platform — Sando Connect
   notifications.js
   Version: 1.0.0 Preview Notification Center
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Central notification and alert system for FTN Platform.
   - Supports toasts, inline alerts, breaking news banners,
     milestone notices, founder confirmations, report updates,
     launch announcements, and Preview/Live notices.
   - Integrates with:
     FTNKernel, FTNLaunch, FTNNewswire, FTNFounders, FTNShare,
     FTNUI, FTNAnimations, FTNPlatform.

   Browser Global:
   - window.FTNNotifications

   Public-facing language rule:
   - Clear and factual.
   - No AI wording.
   - No speculation.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";

  const DEFAULTS = Object.freeze({
    duration: 3200,
    errorDuration: 4200,
    maxVisible: 1,
    position: "top-right",
    storageKey: "ftn_notifications_v1"
  });

  const TYPES = Object.freeze({
    info: "Information",
    success: "Success",
    warning: "Notice",
    error: "Action Needed",
    breaking: "Breaking",
    milestone: "Milestone",
    launch: "Launch",
    founder: "Founder",
    report: "Report Update"
  });

  const STATE = {
    initialized: false,
    region: null,
    history: [],
    visible: [],
    queue: [],
    options: { ...DEFAULTS }
  };

  /* ========================================================
     01. INIT
  ======================================================== */

  function init(options = {}) {
    if (STATE.initialized) return api;

    STATE.options = { ...DEFAULTS, ...options };
    STATE.history = readHistory();
    injectStyles();
    ensureRegion();
    bindKernelEvents();
    bindDismissOnInteraction();

    STATE.initialized = true;

    emit("notifications:ready", {
      version: VERSION
    });

    return api;
  }

  function ensureRegion() {
    let region = document.querySelector("#ftnNotificationRegion");

    if (!region) {
      region = document.createElement("div");
      region.id = "ftnNotificationRegion";
      region.className = `ftn-notification-region position-${STATE.options.position}`;
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-atomic", "false");
      document.body.appendChild(region);
    }

    STATE.region = region;
    return region;
  }

  function bindKernelEvents() {
    if (!window.FTNKernel || bindKernelEvents.bound) return;
    bindKernelEvents.bound = true;

    FTNKernel.register?.("notifications", api, {
      autoInit: false,
      meta: { version: VERSION }
    });

    FTNKernel.listen?.("launch:milestoneReached", ({ payload }) => {
      milestone(payload.message || `Founding Members milestone: ${formatNumber(payload.milestone)}.`);
    });

    FTNKernel.listen?.("founder:registered", ({ payload }) => {
      const number = payload.founder?.founderNumber || payload.founder?.number || "";
      success(number ? `Founding Member ${number} registered.` : "Founding Member registered.", {
        category: "founder"
      });
    });

    FTNKernel.listen?.("report:created", ({ payload }) => {
      const report = payload.report || {};
      notify({
        type: "report",
        title: "Report Submitted",
        message: report.caseNumber
          ? `Report ${report.caseNumber} was submitted.`
          : "A community report was submitted."
      });
    });

    FTNKernel.listen?.("scenario:changed", ({ payload }) => {
      info(`Scenario changed to ${titleCase(String(payload.scenario || "").replaceAll("-", " "))}.`);
    });

    FTNKernel.listen?.("system:offline", () => {
      warning("Connection is offline. Reports will stay on this device until connection returns.");
    });

    FTNKernel.listen?.("system:online", () => {
      success("Connection restored.");
    });

    FTNKernel.emit?.("notifications:kernelEventsBound", {});
  }

  /* ========================================================
     02. NOTIFY
  ======================================================== */

  function notify(input = {}) {
    const item = normalizeNotification(input);
    addHistory(item);

    if (STATE.visible.length >= STATE.options.maxVisible) {
      STATE.queue.push(item);
    } else {
      show(item);
    }

    emit("notifications:shown", { notification: item });
    return item;
  }

  function info(message, options = {}) {
    return notify({ ...options, type: "info", message });
  }

  function success(message, options = {}) {
    return notify({ ...options, type: "success", message });
  }

  function warning(message, options = {}) {
    return notify({ ...options, type: "warning", message });
  }

  function error(message, options = {}) {
    return notify({ ...options, type: "error", message });
  }

  function breaking(title, message, options = {}) {
    return notify({
      ...options,
      type: "breaking",
      title: title || "Breaking",
      message: message || "A new update is available.",
      duration: options.duration || 5000
    });
  }

  function milestone(message, options = {}) {
    return notify({
      ...options,
      type: "milestone",
      title: "Milestone",
      message
    });
  }

  function launch(message, options = {}) {
    return notify({
      ...options,
      type: "launch",
      title: "Launch Update",
      message
    });
  }

  function founder(message, options = {}) {
    return notify({
      ...options,
      type: "founder",
      title: "Founding Member",
      message
    });
  }

  function report(message, options = {}) {
    return notify({
      ...options,
      type: "report",
      title: "Report Update",
      message
    });
  }

  function normalizeNotification(input = {}) {
    const type = input.type || "info";
    const isUrgent = type === "error" || type === "breaking";
    const defaultDuration = isUrgent ? STATE.options.errorDuration : STATE.options.duration;

    return {
      id: input.id || createId(),
      type,
      title: input.title || TYPES[type] || "FTN",
      message: String(input.message || ""),
      category: input.category || type,
      createdAt: input.createdAt || new Date().toISOString(),
      duration: Number(input.duration ?? defaultDuration),
      dismissible: input.dismissible !== false,
      actionLabel: input.actionLabel || "",
      action: typeof input.action === "function" ? input.action : null,
      data: input.data || {}
    };
  }

  /* ========================================================
     03. DISPLAY
  ======================================================== */

  function show(notification) {
    const region = ensureRegion();

    const element = document.createElement("article");
    element.className = `ftn-notification ftn-notification--${notification.type}`;
    element.dataset.notificationId = notification.id;
    element.setAttribute("role", notification.type === "error" || notification.type === "breaking" ? "alert" : "status");

    element.innerHTML = `
      <div class="ftn-notification__stripe"></div>
      <div class="ftn-notification__content">
        <div class="ftn-notification__head">
          <strong>${escapeHtml(notification.title)}</strong>
          ${notification.dismissible ? `<button type="button" aria-label="Dismiss notification" data-notification-dismiss="${escapeHtml(notification.id)}">×</button>` : ""}
        </div>
        <p>${escapeHtml(notification.message)}</p>
        ${notification.actionLabel ? `<button type="button" class="ftn-notification__action" data-notification-action="${escapeHtml(notification.id)}">${escapeHtml(notification.actionLabel)}</button>` : ""}
      </div>
    `;

    region.appendChild(element);
    STATE.visible.push({ id: notification.id, element, notification });

    element.querySelector("[data-notification-dismiss]")?.addEventListener("click", () => dismiss(notification.id));
    element.querySelector("[data-notification-action]")?.addEventListener("click", () => {
      try {
        notification.action?.(notification);
      } finally {
        dismiss(notification.id);
      }
    });

    requestAnimationFrame(() => {
      element.classList.add("is-visible");
    });

    if (notification.duration > 0) {
      setTimeout(() => dismiss(notification.id), notification.duration);
    }

    if (window.FTNAnimations?.pulse) {
      window.FTNAnimations.pulse(element);
    }

    return element;
  }

  function dismiss(id) {
    const index = STATE.visible.findIndex((item) => item.id === id);
    if (index === -1) return false;

    const item = STATE.visible[index];
    STATE.visible.splice(index, 1);

    item.element.classList.remove("is-visible");
    item.element.classList.add("is-hiding");

    setTimeout(() => item.element.remove(), 180);

    emit("notifications:dismissed", {
      id
    });

    advanceQueue();

    return true;
  }

  function advanceQueue() {
    if (STATE.visible.length >= STATE.options.maxVisible) return;
    const next = STATE.queue.shift();
    if (next) show(next);
  }

  function clear() {
    STATE.queue = [];
    STATE.visible.slice().forEach((item) => dismiss(item.id));
  }

  function dismissAllVisible() {
    STATE.visible.slice().forEach((item) => dismiss(item.id));
  }

  function bindDismissOnInteraction() {
    if (bindDismissOnInteraction.bound) return;
    bindDismissOnInteraction.bound = true;

    document.addEventListener("pointerdown", (event) => {
      if (!STATE.visible.length) return;
      if (STATE.region && STATE.region.contains(event.target)) return;
      dismissAllVisible();
    }, { passive: true });
  }

  /* ========================================================
     04. INLINE ALERTS / BANNERS
  ======================================================== */

  function banner(target, input = {}) {
    const el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return null;

    const item = normalizeNotification(input);

    el.innerHTML = `
      <div class="ftn-inline-alert ftn-inline-alert--${escapeHtml(item.type)}">
        <strong>${escapeHtml(item.title)}</strong>
        <span>${escapeHtml(item.message)}</span>
      </div>
    `;

    return el.firstElementChild;
  }

  function breakingBanner(target, headline, details = "") {
    return banner(target, {
      type: "breaking",
      title: "Breaking",
      message: [headline, details].filter(Boolean).join(" — ")
    });
  }

  function launchBanner(target) {
    const status = window.FTNLaunch?.getStatus?.();
    const message = status?.isLive
      ? "Sando Connect is now live."
      : "Activity is saved on this device.";

    return banner(target, {
      type: "launch",
      title: status?.isLive ? "Now Live" : "Demo Mode",
      message
    });
  }

  /* ========================================================
     05. HISTORY
  ======================================================== */

  function addHistory(notification) {
    STATE.history.unshift({
      ...notification,
      action: null
    });

    STATE.history = STATE.history.slice(0, 100);
    writeHistory();
  }

  function getHistory() {
    return STATE.history.slice();
  }

  function clearHistory() {
    STATE.history = [];
    writeHistory();
  }

  function readHistory() {
    try {
      return JSON.parse(localStorage.getItem(STATE.options.storageKey || DEFAULTS.storageKey) || "[]");
    } catch {
      return [];
    }
  }

  function writeHistory() {
    try {
      localStorage.setItem(STATE.options.storageKey || DEFAULTS.storageKey, JSON.stringify(STATE.history));
    } catch {
      // ignore storage failure
    }
  }

  /* ========================================================
     06. HELPERS
  ======================================================== */

  function emit(name, payload) {
    if (window.FTNKernel?.emit) {
      window.FTNKernel.emit(name, payload);
    }
  }

  function createId() {
    return globalThis.crypto?.randomUUID?.() || `ftn-note-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined).format(Number(value || 0));
  }

  function titleCase(value) {
    return String(value || "")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  /* ========================================================
     07. STYLES
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnNotificationsStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnNotificationsStyles";
    style.textContent = `
      .ftn-notification-region {
        position: fixed;
        z-index: 9999;
        display: grid;
        gap: .5rem;
        width: min(300px, calc(100vw - 2rem));
        pointer-events: none;
      }

      .ftn-notification-region.position-top-right {
        top: 1rem;
        right: 1rem;
      }

      .ftn-notification-region.position-top-left {
        top: 1rem;
        left: 1rem;
      }

      .ftn-notification-region.position-bottom-right {
        bottom: 1rem;
        right: 1rem;
      }

      .ftn-notification-region.position-bottom-left {
        bottom: 1rem;
        left: 1rem;
      }

      .ftn-notification {
        display: grid;
        grid-template-columns: 4px 1fr;
        overflow: hidden;
        border: 1px solid rgba(255,255,255,.14);
        border-radius: 12px;
        background: rgba(14,14,14,.96);
        box-shadow: 0 10px 24px rgba(0,0,0,.32);
        color: #fff;
        opacity: 0;
        transform: translateY(-8px);
        transition: opacity .15s ease, transform .15s ease;
        pointer-events: auto;
      }

      .ftn-notification.is-visible {
        opacity: 1;
        transform: translateY(0);
      }

      .ftn-notification.is-hiding {
        opacity: 0;
        transform: translateY(-8px);
      }

      .ftn-notification__stripe {
        background: #d71920;
      }

      .ftn-notification--success .ftn-notification__stripe {
        background: #2bb673;
      }

      .ftn-notification--warning .ftn-notification__stripe {
        background: #ffb400;
      }

      .ftn-notification--error .ftn-notification__stripe,
      .ftn-notification--breaking .ftn-notification__stripe {
        background: #d71920;
      }

      .ftn-notification__content {
        padding: .55rem .7rem;
      }

      .ftn-notification__head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: .5rem;
      }

      .ftn-notification__head strong {
        font-size: .8rem;
        letter-spacing: -.01em;
      }

      .ftn-notification__head button {
        border: 0;
        background: transparent;
        color: #fff;
        font-size: 1rem;
        cursor: pointer;
        line-height: 1;
      }

      .ftn-notification p {
        margin: .2rem 0 0;
        color: #b6c0cf;
        font-size: .78rem;
        line-height: 1.3;
      }

      .ftn-notification__action {
        margin-top: .75rem;
        border: 1px solid rgba(255,255,255,.16);
        border-radius: 999px;
        padding: .45rem .7rem;
        background: rgba(255,255,255,.08);
        color: #fff;
        font-weight: 800;
        cursor: pointer;
      }

      .ftn-inline-alert {
        display: flex;
        gap: .75rem;
        align-items: center;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 16px;
        padding: .75rem 1rem;
        background: rgba(255,255,255,.06);
        color: #fff;
      }

      .ftn-inline-alert strong {
        text-transform: uppercase;
        letter-spacing: .08em;
        font-size: .78rem;
      }

      .ftn-inline-alert span {
        color: #b6c0cf;
      }

      .ftn-inline-alert--breaking,
      .ftn-inline-alert--launch {
        border-color: rgba(215,25,32,.4);
        background: rgba(215,25,32,.12);
      }

      @media (max-width: 540px) {
        .ftn-notification-region {
          left: auto !important;
          right: 1rem !important;
          top: .75rem;
          width: min(260px, calc(100vw - 2rem));
        }

        .ftn-inline-alert {
          align-items: flex-start;
          flex-direction: column;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ========================================================
     08. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    init,

    notify,
    info,
    success,
    warning,
    error,
    breaking,
    milestone,
    launch,
    founder,
    report,

    dismiss,
    clear,

    banner,
    breakingBanner,
    launchBanner,

    getHistory,
    clearHistory
  });

  window.FTNNotifications = api;
})();
