/* ==========================================================
   FTN Platform — Sando Connect
   preview.js
   Version: 1.0.1 Public Beta Repair Pass 4
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Control the public Public Beta launch experience
   - Application status and participation controls
   - Manage Founding Members registration locally
   - Generate Founding Member numbers until backend is connected
   - Update progress, labels, banners, and launch state
   - Keep Preview/Live UI separate from reporting and dashboard logic

   Public global:
   - window.FTNPreview

   Safe to load before or after app.js.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.1-preview-repair-pass-4";

  const CONFIG = window.FTN_CONFIG || {};

  const DEFAULT_LAUNCH_DATE_ISO = "2026-08-31T00:00:00-04:00";
  const LAUNCH_DATE_ISO = CONFIG.PREVIEW_LAUNCH_DATE || DEFAULT_LAUNCH_DATE_ISO;
  const LAUNCH_DATE = new Date(LAUNCH_DATE_ISO);

  const TARGET_FOUNDERS = Number(CONFIG.FOUNDING_PATRIOT_TARGET || 100000);
  const DEFAULT_STARTING_FOUNDERS = Number(CONFIG.FOUNDING_PATRIOT_START || 0);

  const STORAGE_KEYS = Object.freeze({
    founder: CONFIG.FOUNDER_STORAGE_KEY || "ftn_founder_profile_v1",
    founderCount: CONFIG.FOUNDER_COUNT_KEY || "ftn_founder_count_v1",
    previewMode: CONFIG.PREVIEW_MODE_KEY || "ftn_preview_mode_v1",
    dismissed: CONFIG.PREVIEW_DISMISSED_KEY || "ftn_preview_dismissed_v1",
    events: CONFIG.PREVIEW_EVENTS_KEY || "ftn_preview_events_v1"
  });

  const SELECTORS = Object.freeze({
    root: "#appRoot, [data-preview-root]",
    launchDays: "#launchDays, [data-launch-days]",
    launchHours: "#launchHours, [data-launch-hours]",
    launchMinutes: "#launchMinutes, [data-launch-minutes]",
    launchSeconds: "#launchSeconds, [data-launch-seconds]",
    launchCountdown: "#launchCountdown, [data-launch-countdown]",
    launchStatus: "#launchStatus, [data-launch-status]",
    launchDate: "#launchDate, [data-launch-date]",
    launchMessage: "#launchMessage, [data-launch-message]",
    founderCount: "#foundingPatriotCount, #founderCount, [data-founder-count]",
    founderTarget: "#foundingPatriotTarget, #founderTarget, [data-founder-target]",
    founderProgress: "#founderProgress, [data-founder-progress]",
    founderProgressText: "#founderProgressText, [data-founder-progress-text]",
    founderNumber: "#founderNumber, #patriotNumber, [data-founder-number]",
    founderName: "#founderName, [data-founder-name]",
    founderCommunity: "#founderCommunity, [data-founder-community]",
    founderBadge: "#founderBadge, [data-founder-badge]",
    founderCta: "#founderCta, #becomeFounderBtn, #becomePatriotBtn, [data-founder-cta]",
    explorePreview: "#explorePreviewBtn, [data-explore-preview]",
    registrationForm: "#founderForm, #patriotForm, [data-founder-form]",
    registrationModal: "#founderModal, #patriotModal, [data-founder-modal]",
    registrationClose: "[data-founder-close]",
    firstName: "#founderFirstName, #patriotFirstName, [data-founder-first-name]",
    community: "#founderCommunityInput, #patriotCommunity, [data-founder-community-input]",
    email: "#founderEmail, #patriotEmail, [data-founder-email]",
    phone: "#founderPhone, #patriotPhone, [data-founder-phone]",
    modeToggle: "#previewModeToggle, [data-preview-mode-toggle]",
    modeButtons: "[data-preview-mode]",
    previewNotice: "#previewModeNotice span, #previewNotice, [data-preview-notice]",
    demoBanner: "#previewModeNotice strong, #demoModeBanner, #previewModeBanner, [data-preview-banner]"
  });

  const state = {
    initialized: false,
    launchDate: LAUNCH_DATE,
    isLive: false,
    intervalId: null,
    founderCount: DEFAULT_STARTING_FOUNDERS,
    founder: null,
    mode: "preview",
    callbacks: {
      onModeChange: null,
      onFounderRegistered: null,
      onLaunchStateChange: null,
      onMessage: null
    }
  };

  function initPreview(options) {
    if (state.initialized) {
      return getPreviewState();
    }

    const opts = options || {};

    state.callbacks.onModeChange = typeof opts.onModeChange === "function" ? opts.onModeChange : null;
    state.callbacks.onFounderRegistered = typeof opts.onFounderRegistered === "function" ? opts.onFounderRegistered : null;
    state.callbacks.onLaunchStateChange = typeof opts.onLaunchStateChange === "function" ? opts.onLaunchStateChange : null;
    state.callbacks.onMessage = typeof opts.onMessage === "function" ? opts.onMessage : null;

    hydrateState();
    bindPreviewControls();
    bindAppModeChange();
    renderAll();
    startCountdown();

    state.initialized = true;
    logEvent("preview_initialized", { mode: state.mode, isLive: state.isLive });

    return getPreviewState();
  }

  function hydrateState() {
    state.founder = readJson(namespacedKey(STORAGE_KEYS.founder), null);
    state.founderCount = Number(readJson(namespacedKey(STORAGE_KEYS.founderCount), DEFAULT_STARTING_FOUNDERS)) || DEFAULT_STARTING_FOUNDERS;
    state.mode = readJson(STORAGE_KEYS.previewMode, "preview") || "preview";
    state.isLive = new Date() >= state.launchDate;

    if (state.isLive && state.mode === "preview") {
      state.mode = "live";
      writeJson(STORAGE_KEYS.previewMode, state.mode);
    }
  }

  // state.founder/state.founderCount are cached in memory at hydrateState()
  // time -- without this, switching the app's actual Demo/Live mode
  // mid-session would keep showing the previous mode's founder (or lack of
  // one) until the next full app reload, even though the underlying
  // storage read above is already correctly namespaced per mode.
  function bindAppModeChange() {
    if (bindAppModeChange.bound) return;
    bindAppModeChange.bound = true;

    document.addEventListener("mode:changed", () => {
      hydrateState();
      renderAll();
    });
  }

  function bindPreviewControls() {
    queryAll(SELECTORS.founderCta).forEach((button) => {
      bindOnce(button, "click", () => openFounderRegistration());
    });

    queryAll(SELECTORS.explorePreview).forEach((button) => {
      bindOnce(button, "click", () => {
        if (window.FTNUI && typeof window.FTNUI.showSection === "function") {
          window.FTNUI.showSection("dashboard");
        } else {
          const dashboard = document.querySelector("#dashboardSection");
          if (dashboard) dashboard.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        logEvent("preview_explored", { at: iso() });
      });
    });

    queryAll(SELECTORS.registrationClose).forEach((button) => {
      bindOnce(button, "click", closeFounderRegistration);
    });

    queryAll(SELECTORS.registrationForm).forEach((form) => {
      bindOnce(form, "submit", (event) => {
        event.preventDefault();
        void registerFounderFromForm(form);
      });
    });

    queryAll(SELECTORS.modeButtons).forEach((button) => {
      bindOnce(button, "click", () => {
        const mode = button.getAttribute("data-preview-mode");
        if (mode) setMode(mode);
      });
    });

    const toggle = queryOne(SELECTORS.modeToggle);
    if (toggle) {
      bindOnce(toggle, "change", () => {
        setMode(toggle.checked ? "live" : "preview");
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeFounderRegistration();
    });

    // Same visibilitychange pause/resume newswire.js already uses for its
    // own 1s-interval rotation -- no reason to keep ticking a countdown
    // once a second while the app is backgrounded. stopCountdown() clears
    // state.intervalId, so a separate flag (not intervalId itself) tracks
    // whether the countdown *should* be running once the tab is visible
    // again.
    document.addEventListener("visibilitychange", () => {
      if (!countdownEverStarted) return;
      if (document.hidden) stopCountdown();
      else startCountdown();
    });
  }

  let countdownEverStarted = false;

  // This is a days-until-launch countdown, not a live clock -- nothing
  // reads it at second precision, so ticking every 60s instead of every
  // 1s cuts this timer's DOM/JS work 60x for a display nobody needed
  // updated more often than that. The displayed seconds digit is still
  // computed fresh from the real Date diff each tick (never manually
  // incremented), so it's always correct at the moment it's shown --
  // it just holds for up to a minute between refreshes instead of
  // ticking continuously.
  function startCountdown() {
    stopCountdown();
    countdownEverStarted = true;
    updateCountdown();
    state.intervalId = window.setInterval(updateCountdown, 60000);
  }

  function stopCountdown() {
    if (state.intervalId) {
      window.clearInterval(state.intervalId);
      state.intervalId = null;
    }
  }

  function updateCountdown() {
    const now = new Date();
    const remaining = state.launchDate.getTime() - now.getTime();
    const wasLive = state.isLive;

    state.isLive = remaining <= 0;

    if (state.isLive && state.mode !== "live") {
      state.mode = "live";
      writeJson(STORAGE_KEYS.previewMode, state.mode);
      notifyModeChange();
    }

    if (wasLive !== state.isLive && state.callbacks.onLaunchStateChange) {
      state.callbacks.onLaunchStateChange(getPreviewState());
    }

    const parts = remainingParts(Math.max(0, remaining));
    renderCountdown(parts);
    renderLaunchState();
    renderModeState();
  }

  function remainingParts(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return { days, hours, minutes, seconds };
  }

  function renderAll() {
    renderLaunchDate();
    renderCountdown(remainingParts(Math.max(0, state.launchDate.getTime() - Date.now())));
    renderFounderProgress();
    renderFounderProfile();
    renderLaunchState();
    renderModeState();
  }

  function renderLaunchDate() {
    setText(SELECTORS.launchDate, "Community reporting");
    setText(SELECTORS.launchMessage, "Your City. Your Voice. Your Connection.");
  }

  function renderCountdown(parts) {
    if (state.isLive) {
      setText(SELECTORS.launchCountdown, "NOW LIVE");
      setText(SELECTORS.launchDays, "00");
      setText(SELECTORS.launchHours, "00");
      setText(SELECTORS.launchMinutes, "00");
      setText(SELECTORS.launchSeconds, "00");
      return;
    }

    setText(SELECTORS.launchDays, pad2(parts.days));
    setText(SELECTORS.launchHours, pad2(parts.hours));
    setText(SELECTORS.launchMinutes, pad2(parts.minutes));
    setText(SELECTORS.launchSeconds, pad2(parts.seconds));

    setText(
      SELECTORS.launchCountdown,
      `${parts.days} day${parts.days === 1 ? "" : "s"} ${pad2(parts.hours)}:${pad2(parts.minutes)}:${pad2(parts.seconds)}`
    );
  }

  function renderLaunchState() {
    const status = state.isLive ? "NOW LIVE" : "PUBLIC BETA";
    setText(SELECTORS.launchStatus, status);

    const previewState = state.isLive ? "live" : "preview";

    // This runs on every 1s countdown tick -- skip the dataset writes when
    // nothing actually changed so a running countdown isn't touching
    // unrelated DOM attributes 60 times a minute for no reason.
    if (document.documentElement.dataset.ftnPreviewState === previewState
      && document.documentElement.dataset.ftnMode === state.mode) {
      return;
    }

    queryAll(SELECTORS.root).forEach((root) => {
      root.dataset.previewState = previewState;
      root.dataset.previewMode = state.mode;
    });

    document.documentElement.dataset.ftnPreviewState = previewState;
    document.documentElement.dataset.ftnMode = state.mode;
  }

  let lastRenderedMode = null;

  // Same reasoning as renderLaunchState() above -- this also runs on every
  // 1s countdown tick, and mode changes maybe once or twice in an entire
  // session, so re-querying every button/toggle/notice element 60 times a
  // minute for a value that hasn't moved is pure waste.
  function renderModeState() {
    if (lastRenderedMode === state.mode) return;
    lastRenderedMode = state.mode;

    queryAll(SELECTORS.modeButtons).forEach((button) => {
      const mode = button.getAttribute("data-preview-mode");
      const active = mode === state.mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const toggle = queryOne(SELECTORS.modeToggle);
    if (toggle && "checked" in toggle) {
      toggle.checked = state.mode === "live";
    }

    const notice = state.mode === "live"
      ? "Browse community reports where available."
      : "Activity is saved on this device.";

    setText(SELECTORS.previewNotice, notice);
    setText(SELECTORS.demoBanner, state.mode === "preview" ? "Local activity" : "Live Mode");
  }

  function renderFounderProgress() {
    // state.founderCount tracks the raw ID sequence (offset by the 1-9
    // reserved-for-administration range, see DEFAULT_STARTING_FOUNDERS).
    // Subtract that reserved offset back out so the displayed progress only
    // ever reflects real registrations, never the reserved head start.
    const realCount = Math.max(0, Number(state.founderCount || DEFAULT_STARTING_FOUNDERS) - DEFAULT_STARTING_FOUNDERS);
    const count = clamp(realCount, 0, TARGET_FOUNDERS);
    const pct = Math.min(100, Math.round((count / TARGET_FOUNDERS) * 100));

    setText(SELECTORS.founderCount, formatNumber(count));
    setText(SELECTORS.founderTarget, formatNumber(TARGET_FOUNDERS));
    setText(SELECTORS.founderProgressText, `${formatNumber(count)} / ${formatNumber(TARGET_FOUNDERS)} Founding Members`);

    queryAll(SELECTORS.founderProgress).forEach((bar) => {
      if (bar.tagName === "PROGRESS") {
        bar.max = TARGET_FOUNDERS;
        bar.value = count;
      } else {
        bar.style.setProperty("--founder-progress", `${pct}%`);
        bar.setAttribute("aria-valuenow", String(count));
        bar.setAttribute("aria-valuemin", "0");
        bar.setAttribute("aria-valuemax", String(TARGET_FOUNDERS));
        bar.setAttribute("role", "progressbar");
      }
    });
  }

  function renderFounderProfile() {
    const founder = state.founder;

    if (!founder) {
      setText(SELECTORS.founderNumber, "Reserve Your Place");
      setText(SELECTORS.founderName, "Founding Member");
      setText(SELECTORS.founderCommunity, "Trinidad & Tobago");
      queryAll(SELECTORS.founderBadge).forEach((badge) => {
        badge.dataset.registered = "false";
      });
      return;
    }

    setText(SELECTORS.founderNumber, founder.displayNumber);
    setText(SELECTORS.founderName, founder.firstName || "Founding Member");
    setText(SELECTORS.founderCommunity, founder.community || "Trinidad & Tobago");

    queryAll(SELECTORS.founderBadge).forEach((badge) => {
      badge.dataset.registered = "true";
    });

    queryAll(SELECTORS.founderCta).forEach((button) => {
      button.textContent = "View Founding Member Badge";
    });
  }

  function openFounderRegistration() {
    if (state.founder) {
      // Previously just a toast + scrollToFounderBadge() -- but no element
      // matching SELECTORS.founderBadge ("#founderBadge, [data-founder-badge]")
      // exists anywhere in index.html, so that scroll was always a silent
      // no-op; the toast was the entire "experience" an already-registered
      // citizen ever saw from this button. The full Founding Membership
      // experience already exists -- launch.js's #launchPanel (founder
      // number via progress, countdown, benefits copy, share action) -- so
      // reuse it instead of building anything new.
      showMessage(`You are ${state.founder.displayNumber}.`, "success");
      if (window.FTNUI?.showSection) {
        window.FTNUI.showSection("founders");
      } else {
        scrollToFounderBadge();
      }
      return;
    }

    const modal = queryOne(SELECTORS.registrationModal);
    if (modal) {
      modal.hidden = false;
      modal.classList.add("is-open");
      modal.setAttribute("aria-hidden", "false");
      const firstInput = modal.querySelector("input, select, textarea, button");
      firstInput?.focus?.();
      return;
    }

    const firstName = prompt("First name:") || "";
    if (!firstName.trim()) return;

    const community = prompt("Community:") || "Trinidad & Tobago";
    registerFounder({ firstName, community });
  }

  function closeFounderRegistration() {
    const modal = queryOne(SELECTORS.registrationModal);
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }

  async function registerFounderFromForm(form) {
    const firstName = valueFrom(form, SELECTORS.firstName);
    const community = valueFrom(form, SELECTORS.community);
    const email = valueFrom(form, SELECTORS.email);
    const phone = valueFrom(form, SELECTORS.phone);

    if (!firstName) {
      showMessage("Please enter your first name.", "warning");
      return null;
    }

    if (!community) {
      showMessage("Please enter your community.", "warning");
      return null;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMessage("Please enter a valid email address.", "warning");
      return null;
    }

    if (!phone) {
      showMessage("Please enter your mobile number.", "warning");
      return null;
    }

    try {
      const founder = await registerFounder({ firstName, community, email, phone });
      closeFounderRegistration();
      form.reset?.();
      return founder;
    } catch (error) {
      showMessage(error?.message || "Founder registration could not be confirmed.", "warning");
      return null;
    }
  }

  // Used to independently build and write its own founder record to the
  // exact same storage key founders.js uses (CONFIG.FOUNDER_STORAGE_KEY,
  // both resolve to "ftn_founder_profile") -- whichever module's register
  // path ran last silently overwrote the other's incompatible shape.
  // founders.js is now the single writer; this delegates to it and only
  // keeps local UI state (state.founder/state.founderCount) in sync for
  // this module's own already-registered check and progress-bar render.
  async function registerFounder(input) {
    if (state.founder) return state.founder;

    const founder = window.FTNFounders?.register
      ? await window.FTNFounders.register({
          firstName: clean(input.firstName),
          community: clean(input.community) || "Trinidad & Tobago",
          email: clean(input.email),
          phone: clean(input.phone)
        })
      : (() => { throw new Error("Founder registration is temporarily unavailable."); })();

    state.founder = founder;
    state.founderCount = founder.founderNumberValue || state.founderCount;

    renderFounderProgress();
    renderFounderProfile();

    logEvent("founder_registered", {
      founderNumber: founder.founderNumber,
      community: founder.community
    });

    showMessage(`Welcome, ${founder.displayNumber || founder.founderNumber}.`, "success");

    if (state.callbacks.onFounderRegistered) {
      state.callbacks.onFounderRegistered(founder, getPreviewState());
    }

    // founders.js's register() already fires both the kernel event and this
    // same DOM CustomEvent (certificate.js listens for the latter) when it
    // was the one that ran -- only fire them here for the rare fallback
    // path below, so a normal registration never double-fires either event.
    if (!window.FTNFounders?.register) {
      window.FTNKernel?.emit?.("founder:registered", { founder });
      document.dispatchEvent(new CustomEvent("founder:registered", { detail: { founder } }));
    }

    return founder;
  }

  // Only reached if founders.js somehow failed to load -- keeps
  // registration working, in the old local-only shape, rather than
  // failing the whole flow. Not expected to run in normal operation.
  function registerFounderFallback(input) {
    const nextNumber = clamp(Number(state.founderCount || DEFAULT_STARTING_FOUNDERS) + 1, 1, TARGET_FOUNDERS);

    const founder = {
      id: createId(),
      firstName: clean(input.firstName),
      community: clean(input.community) || "Trinidad & Tobago",
      email: clean(input.email),
      phone: clean(input.phone),
      founderNumber: `#${String(nextNumber).padStart(8, "0")}`,
      founderNumberValue: nextNumber,
      displayNumber: `Founding Member #${String(nextNumber).padStart(8, "0")}`,
      joinedAt: iso(),
      launchDate: CONFIG.launchDateLabel || "Community reporting",
      campaign: "Founding Members",
      source: "Sando Connect Public Beta"
    };

    writeJson(namespacedKey(STORAGE_KEYS.founder), founder);
    writeJson(namespacedKey(STORAGE_KEYS.founderCount), nextNumber);

    return founder;
  }

  function setMode(mode) {
    const next = mode === "live" ? "live" : "preview";

    if (next === "live" && !state.isLive && CONFIG.ALLOW_PRE_LAUNCH_LIVE_MODE !== true) {
      showMessage("Continue browsing community activity.", "warning");
      state.mode = "preview";
    } else {
      state.mode = next;
    }

    writeJson(STORAGE_KEYS.previewMode, state.mode);
    renderModeState();
    renderLaunchState();
    notifyModeChange();
    logEvent("mode_changed", { mode: state.mode });

    return getPreviewState();
  }

  function notifyModeChange() {
    if (state.callbacks.onModeChange) {
      state.callbacks.onModeChange(state.mode, getPreviewState());
    }

    window.dispatchEvent(new CustomEvent("ftn:preview-mode-change", {
      detail: getPreviewState()
    }));
  }

  function getMode() {
    return state.mode;
  }

  function isPreviewMode() {
    return state.mode === "preview";
  }

  function isLiveMode() {
    return state.mode === "live";
  }

  function getFounder() {
    return state.founder ? { ...state.founder } : null;
  }

  function getPreviewState() {
    return {
      initialized: state.initialized,
      version: VERSION,
      mode: state.mode,
      isPreview: state.mode === "preview",
      isLiveMode: state.mode === "live",
      launchReached: state.isLive,
      launchDateIso: state.launchDate.toISOString(),
      launchDateLabel: "Community reporting",
      launchMessage: "Your City. Your Voice. Your Connection.",
      founderCount: state.founderCount,
      founderTarget: TARGET_FOUNDERS,
      founderProgressPercent: Math.min(100, Math.round((state.founderCount / TARGET_FOUNDERS) * 100)),
      founder: getFounder()
    };
  }

  function incrementFounderCount(amount) {
    const add = Number(amount || 1);
    state.founderCount = clamp(state.founderCount + add, 0, TARGET_FOUNDERS);
    writeJson(namespacedKey(STORAGE_KEYS.founderCount), state.founderCount);
    renderFounderProgress();
    return state.founderCount;
  }

  function resetFounderForTesting() {
    localStorage.removeItem(namespacedKey(STORAGE_KEYS.founder));
    state.founder = null;
    renderFounderProfile();
    logEvent("founder_reset_for_testing", { at: iso() });
  }

  function scrollToFounderBadge() {
    const badge = queryOne(SELECTORS.founderBadge);
    if (badge) badge.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function valueFrom(root, selectorList) {
    const selectors = selectorList.split(",").map((s) => s.trim()).filter(Boolean);
    for (const selector of selectors) {
      const element = root.querySelector(selector) || document.querySelector(selector);
      if (element) return clean(element.value);
    }
    return "";
  }

  function queryOne(selectorList) {
    const selectors = selectorList.split(",").map((s) => s.trim()).filter(Boolean);
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      if (element) return element;
    }
    return null;
  }

  function queryAll(selectorList) {
    const selectors = selectorList.split(",").map((s) => s.trim()).filter(Boolean);
    const found = [];
    selectors.forEach((selector) => {
      document.querySelectorAll(selector).forEach((element) => {
        if (!found.includes(element)) found.push(element);
      });
    });
    return found;
  }

  function bindOnce(element, eventName, handler) {
    if (!element) return;
    const key = `ftnPreview${eventName}`;
    if (element.dataset[key] === "true") return;
    element.dataset[key] = "true";
    element.addEventListener(eventName, handler);
  }

  function setText(selectorList, value) {
    queryAll(selectorList).forEach((element) => {
      element.textContent = String(value ?? "");
    });
  }

  function showMessage(message, type) {
    if (state.callbacks.onMessage) {
      state.callbacks.onMessage(message, type || "info");
      return;
    }

    if (window.FTNUI?.showToast) {
      window.FTNUI.showToast(message, type || "info");
      return;
    }

    if (type === "warning" || type === "error") console.warn(message);
    else console.info(message);
  }

  function logEvent(type, payload) {
    const events = readJson(STORAGE_KEYS.events, []);
    events.unshift({ type, payload: payload || {}, at: iso() });
    writeJson(STORAGE_KEYS.events, events.slice(0, 100));
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn("FTN Preview localStorage write failed.", error);
    }
  }

  // Same Demo/Live namespacing fix as founders.js -- this file's own
  // fallback founder storage (used only if founders.js somehow failed to
  // load, see registerFounderFallback()) must respect the same mode
  // separation as the primary path, or a fallback registration could leak
  // between Demo and Live. Note: unrelated to state.mode/previewMode above,
  // which track the pre-launch countdown, not the app's actual Demo/Live
  // mode -- this uses the same app-mode source reports.js/founders.js do.
  function getAppMode() {
    return window.FTNKernel?.getState?.("mode") ||
      window.FTNApp?.getMode?.() ||
      "preview";
  }

  function namespacedKey(baseKey) {
    const mode = getAppMode() === "live" ? "live" : "demo";
    return baseKey.replace(/^ftn_/, `ftn_${mode}_`);
  }

  function clean(value) {
    return String(value ?? "").replace(/\s+/g, " ").trim();
  }

  function pad2(value) {
    return String(value).padStart(2, "0");
  }

  function formatNumber(value) {
    return Number(value || 0).toLocaleString();
  }

  function clamp(value, min, max) {
    const number = Number(value);
    if (!Number.isFinite(number)) return min;
    return Math.max(min, Math.min(max, number));
  }

  function createId() {
    if (crypto?.randomUUID) return crypto.randomUUID();
    return `ftn-preview-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function iso() {
    return new Date().toISOString();
  }

  const api = Object.freeze({
    VERSION,
    TARGET_FOUNDERS,
    LAUNCH_DATE_ISO,
    initPreview,
    startCountdown,
    stopCountdown,
    renderAll,
    setMode,
    getMode,
    isPreviewMode,
    isLiveMode,
    getFounder,
    registerFounder,
    openFounderRegistration,
    closeFounderRegistration,
    incrementFounderCount,
    resetFounderForTesting,
    getPreviewState
  });

  window.FTNPreview = api;
})();
