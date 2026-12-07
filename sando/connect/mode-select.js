/* ==========================================================
   FTN Platform — Sando Connect
   mode-select.js
   Version: 1.0.0

   Purpose:
   - First-launch Demo/Live Mode choice, shown once after the Agreement
     gate is accepted (or immediately if the agreement was already
     accepted on a prior launch).
   - Does NOT own the mode value itself -- app.js's setMode()/getMode()
     (persisted under ftn_app_state_v1) remains the single source of
     truth for current mode, exactly as it already was before this file
     existed. This file only tracks whether onboarding has been shown,
     and gives the citizen a second, later entry point (the Home screen's
     persistent mode indicator) to reopen the same choice.
   - Reuses window.FTNApp.setMode() -- the same function the Dashboard's
     Preview/Live toggle already calls -- so a switch made here goes
     through the exact same mode:changed propagation (kernel state,
     integration.js's demo-vs-live data source branch, UI refresh) as
     every other mode switch in the app.

   Browser Global:
   - window.FTNModeSelect
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0";
  const STORAGE_KEY = "ftn_mode_onboarding_v1";

  const STATE = { els: {}, pendingMode: null, dismissible: false };

  function init() {
    cacheElements();
    if (!STATE.els.gate) return api;

    bindOptions();
    bindConfirm();
    bindCloseButton();

    // Real reporting is the public default. The selector remains available
    // only to a future authenticated founder workspace; it never blocks or
    // diverts a public visitor into sample data.
    release();
    return api;
  }

  function cacheElements() {
    STATE.els = {
      gate: document.getElementById("modeSelectGate"),
      panel: document.querySelector("#modeSelectGate .mode-select-gate__panel"),
      options: Array.from(document.querySelectorAll("[data-mode-select]")),
      optionsGroup: document.querySelector(".mode-select-options"),
      confirm: document.getElementById("modeSelectConfirm"),
      confirmText: document.getElementById("modeSelectConfirmText"),
      confirmBtn: document.getElementById("modeSelectConfirmBtn"),
      cancelBtn: document.getElementById("modeSelectCancelBtn"),
      closeBtn: document.getElementById("modeSelectCloseBtn")
    };
  }

  // agreement.js's gate ships hidden=false only while it's actively
  // blocking (first launch, or a version bump); once accepted -- just now
  // or on a prior launch -- it's hidden=true before this ever runs again.
  function isAgreementPending() {
    const gate = document.getElementById("agreementGate");
    return Boolean(gate && !gate.hidden);
  }

  function hasCompletedOnboarding() {
    return Boolean(readJson(STORAGE_KEY, null)?.completed);
  }

  function show(options = {}) {
    const gate = STATE.els.gate;
    if (!gate) return;

    STATE.dismissible = Boolean(options.dismissible);
    STATE.pendingMode = null;
    showOptionsStep();

    if (STATE.els.closeBtn) STATE.els.closeBtn.hidden = !STATE.dismissible;

    // Mirrors agreementGate's own is-readonly marker: a CSS-visible signal
    // for the hardware back-button handler (app.js) to tell this reopened,
    // dismissible dialog apart from the mandatory first-run gate, which
    // must NOT be closeable by Back (a citizen backing out of it entirely
    // would leave no mode ever selected).
    gate.classList.toggle("is-dismissible", STATE.dismissible);

    gate.hidden = false;
    gate.setAttribute("aria-hidden", "false");
    document.body?.classList?.add("ftn-mode-select-pending");
  }

  // Called by home.js's persistent mode indicator to let the citizen
  // switch later -- always dismissible, unlike the forced first-run gate.
  function openSelector() {
    show({ dismissible: true });
  }

  function hide() {
    const gate = STATE.els.gate;
    if (gate) {
      gate.hidden = true;
      gate.setAttribute("aria-hidden", "true");
    }
    document.body?.classList?.remove("ftn-mode-select-pending");
    STATE.pendingMode = null;
  }

  function release() {
    hide();
  }

  function showOptionsStep() {
    if (STATE.els.optionsGroup) STATE.els.optionsGroup.hidden = false;
    if (STATE.els.confirm) STATE.els.confirm.hidden = true;
  }

  function showConfirmStep(mode) {
    STATE.pendingMode = mode;
    const label = mode === "live" ? "Live Mode" : "Demo Mode";

    if (STATE.els.confirmText) {
      STATE.els.confirmText.textContent = `Switch to ${label}?`;
    }
    if (STATE.els.optionsGroup) STATE.els.optionsGroup.hidden = true;
    if (STATE.els.confirm) STATE.els.confirm.hidden = false;
  }

  function bindOptions() {
    STATE.els.options.forEach((button) => {
      if (button.dataset.ftnModeSelectBound === "true") return;
      button.dataset.ftnModeSelectBound = "true";

      button.addEventListener("click", () => {
        const mode = button.getAttribute("data-mode-select") === "live" ? "live" : "preview";
        const currentMode = window.FTNApp?.getMode?.() || "preview";

        // First-run (not dismissible): this screen IS the citizen's
        // informed choice, no separate confirm step needed. Reopened from
        // Home (dismissible): switching away from an already-active mode
        // is a real state change -- confirm before touching anything, and
        // skip the confirm entirely if they just tapped the mode already
        // active (nothing to switch).
        if (!STATE.dismissible) {
          applyMode(mode, { completeOnboarding: true });
          return;
        }

        if (mode === currentMode) {
          hide();
          return;
        }

        showConfirmStep(mode);
      });
    });
  }

  function bindConfirm() {
    STATE.els.confirmBtn?.addEventListener("click", () => {
      if (!STATE.pendingMode) return;
      applyMode(STATE.pendingMode, { completeOnboarding: false });
    });

    STATE.els.cancelBtn?.addEventListener("click", () => {
      hide();
    });
  }

  function bindCloseButton() {
    STATE.els.closeBtn?.addEventListener("click", () => {
      hide();
    });
  }

  function applyMode(mode, { completeOnboarding }) {
    if (completeOnboarding) {
      writeJson(STORAGE_KEY, { completed: true, initialMode: mode, completedAt: new Date().toISOString() });
    }

    // FTNApp.setMode() persists the mode, updates kernel state, fires the
    // mode:changed event (which integration.js's getActiveReports() reads
    // fresh on every call) and refreshes the current view -- the exact
    // same path the Dashboard's Preview/Live toggle already uses. Called
    // directly rather than through FTNUI.setMode() so this screen's own
    // confirmation step is the one confirmation the citizen sees, instead
    // of stacking a second native confirm() dialog on top of it.
    window.FTNApp?.setMode?.(mode);

    hide();

    document.dispatchEvent(new CustomEvent("mode-select:completed", { detail: { mode } }));
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  const api = Object.freeze({
    VERSION,
    init,
    openSelector,
    hasCompletedOnboarding,
    close: hide
  });

  window.FTNModeSelect = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init(), { once: true });
  } else {
    init();
  }
})();
