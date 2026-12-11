/* ==========================================================
   FTN Platform — Sando Connect
   ui.js
   Version: 1.0.2 RC3 Unified UI Controller
   (RC3 repair: this is now the single canonical ui.js for both the root
    web build and the Capacitor/Android www build — no more fork.)
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Central UI controller for the FTN Platform.
   - Handles navigation, sections, modals, drawers, toasts,
     loading states, empty states, offline banners, deep links,
     bottom navigation, scroll restoration, theme hooks, and
     integration with the completed Public Beta modules.

   Browser Global:
   - window.FTNUI

   Public Language Rule:
   - Clear and factual.
   - No AI wording.
   - No "training" wording.
   - No public "civic intelligence" wording.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.2-rc2-ui-mode-repair";

  const STORAGE_KEY = "ftn_ui_state_v1";
  const SCROLL_KEY = "ftn_ui_scroll_v1";

  const SECTION_MAP = Object.freeze({
    home: ["#homeSection", "[data-section='home']"],
    dashboard: ["#dashboardSection", "#dashboardV2", "[data-section='dashboard']"],
    report: ["#reportSection", "[data-section='report']"],
    activity: ["#feedSection", "#activitySection", "[data-section='activity']", "[data-section='feed']"],
    feed: ["#feedSection", "#activitySection", "[data-section='feed']", "[data-section='activity']"],
    labs: ["#ftnLabsSection", "[data-section='labs']"],
    newstip: ["#newsTipSection", "[data-section='newstip']"],
    appreciation: ["#communityAppreciationSection", "[data-section='appreciation']"],
    history: ["#reportHistorySection", "[data-section='history']"],
    founders: ["#foundersSection", "#launchPanel", "[data-section='founders']"],
    launch: ["#launchPanel", "#previewLaunchSection", "[data-section='launch']"],
    brief: ["#executiveBriefV2", "[data-section='brief']"],
    pulse: ["#pulseSection", "[data-section='pulse']"],
    leaderboards: ["#leaderboardsPanel", "[data-section='leaderboards']"],
    // Missing entry here previously made showSection("success") silently
    // fall back to the default section (home) and return a truthy element,
    // which made reports.js's showSuccessSection() think it had already
    // shown the right screen and skip its own #successSection fallback --
    // so submitting a report silently landed the user on Home with only a
    // toast for feedback, never the actual Thank You screen.
    success: ["#successSection", "[data-section='success']"]
  });

  const NAV_LABELS = Object.freeze({
    home: "Home",
    dashboard: "Snapshot",
    report: "Report",
    activity: "Activity",
    founders: "Founders"
  });

  const STATE = {
    initialized: false,
    activeSection: "home",
    previousSection: null,
    drawerOpen: false,
    drawerTrigger: null,
    modalStack: [],
    loading: false,
    online: navigator.onLine,
    reducedMotion: false,
    scrollPositions: {},
    options: {
      defaultSection: "home",
      enableBottomNav: true,
      enableDrawer: true,
      enableKeyboardShortcuts: true,
      restoreScroll: true
    }
  };

  /* ========================================================
     01. INIT
  ======================================================== */

  function init(options = {}) {
    if (STATE.initialized) return api;
    STATE.options = { ...STATE.options, ...options };
    STATE.reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    STATE.scrollPositions = readJson(SCROLL_KEY, {});

    injectStyles();
    ensureShell();
    ensureToastRegion();
    ensureLoadingOverlay();
    ensureOfflineBanner();

    if (STATE.options.enableBottomNav) ensureBottomNav();
    if (STATE.options.enableDrawer) ensureDrawer();

    bindNavigation();
    bindModeControls();
    bindDismissButtons();
    bindModalButtons();
    bindOnlineOffline();
    bindHashRouting();
    bindKeyboardShortcuts();
    bindScrollSave();
    bindKernelEvents();

    setAppMetadata();
    showInitialSection();
    syncModeUI(getCurrentMode());

    STATE.initialized = true;
    emit("ui:ready", { version: VERSION });

    return api;
  }

  function ensureShell() {
    document.body.classList.add("ftn-ui-ready");

    if (!document.querySelector("#appRoot") && document.querySelector("main")) {
      document.querySelector("main").id = "appRoot";
    }
  }

  function setAppMetadata() {
    const appName = "Sando Connect";
    document.querySelectorAll("[data-app-name]").forEach((el) => (el.textContent = appName));
    document.querySelectorAll("[data-app-version]").forEach((el) => (el.textContent = VERSION));

    if (!document.title || document.title.toLowerCase().includes("ftn")) {
      document.title = appName;
    }
  }

  function showInitialSection() {
    const saved = readJson(STORAGE_KEY, {});
    const hashSection = normalizeSection(location.hash.replace("#", ""));
    let section = hashSection || saved.activeSection || STATE.options.defaultSection || "home";
    // A remembered (not explicitly linked) report page must not pop consent on startup.
    if (!hashSection && CONSENT_PURPOSE[section] && window.FTNAgreement && !window.FTNAgreement.hasCurrent()) section = "home";

    showSection(section, { replaceHistory: true, restoreScroll: true });
  }

  /* ========================================================
     02. NAVIGATION
  ======================================================== */

  // Sections that collect or process personal data (report text, evidence, location,
  // contact details). Everything else is public information and never asks for consent.
  const CONSENT_PURPOSE = Object.freeze({
    report: "Reporting can include a photo, your location and, if you choose, contact details.",
    newstip: "A news tip can include a photo, your location and, if you choose, contact details."
  });

  function showSection(sectionName, options = {}) {
    const section = normalizeSection(sectionName) || STATE.options.defaultSection || "home";
    if (CONSENT_PURPOSE[section] && window.FTNAgreement && !window.FTNAgreement.hasCurrent()) {
      // Keep the visitor on a public page while they decide; "Not now" simply stays there.
      let shown = resolveSection(STATE.activeSection || "home");
      if (!STATE.activeSection || (shown && shown.hidden)) shown = showSection("home", { replaceHistory: true });
      window.FTNAgreement.require(CONSENT_PURPOSE[section]).then((ok) => {
        if (ok) showSection(sectionName, options);
      });
      return shown;
    }
    const target = resolveSection(section);

    saveCurrentScroll();

    const allSections = getAllSections();
    allSections.forEach((el) => {
      const active = el === target;
      el.hidden = !active;
      el.classList.toggle("is-active", active);
      el.classList.toggle("hidden", !active);
      el.setAttribute("aria-hidden", active ? "false" : "true");
    });

    if (target) {
      target.hidden = false;
      target.classList.remove("hidden");
      target.classList.add("is-active");
      target.setAttribute("aria-hidden", "false");
    }

    STATE.previousSection = STATE.activeSection;
    STATE.activeSection = section;

    writeJson(STORAGE_KEY, {
      activeSection: STATE.activeSection,
      updatedAt: new Date().toISOString()
    });

    updateActiveNav();
    closeDrawer();

    // Sando Connect directive item 2: user-initiated navigation pushes a real
    // history entry so the browser/OS Back control walks back through the
    // sections the visitor actually used. Initial load, popstate and
    // hashchange pass replaceHistory:true and never add entries.
    if (!options.replaceHistory) {
      const idx = STATE.historyIdx || 0;
      if (location.hash === `#${section}`) {
        history.replaceState({ ftnSection: section, ftnIdx: idx }, "", `#${section}`);
      } else {
        STATE.historyIdx = idx + 1;
        history.pushState({ ftnSection: section, ftnIdx: STATE.historyIdx }, "", `#${section}`);
      }
    } else if (!history.state || !history.state.ftnSection) {
      history.replaceState({ ftnSection: section, ftnIdx: STATE.historyIdx || 0 }, "", `#${section}`);
    }

    if (options.restoreScroll && STATE.options.restoreScroll) {
      restoreScroll(section);
    } else if (target) {
      scrollToElement(target, { block: "start" });
    }

    refreshSection(section);
    emit("ui:sectionChanged", { section, previousSection: STATE.previousSection });

    return target;
  }

  function showHome() {
    return showSection("home");
  }

  function showDashboard() {
    return showSection("dashboard");
  }

  function showReport() {
    return showSection("report");
  }

  function showActivity() {
    return showSection("activity");
  }

  function showFounders() {
    return showSection("founders");
  }

  function normalizeSection(sectionName) {
    const raw = String(sectionName || "").trim().replace(/^#/, "");
    const lower = raw.toLowerCase();

    const aliases = {
      dashboardsection: "dashboard",
      dashboardv2: "dashboard",
      reportsection: "report",
      feedsection: "activity",
      activitysection: "activity",
      ftnlabssection: "labs",
      communityappreciationsection: "appreciation",
      reporthistorysection: "history",
      previewlaunchsection: "launch",
      launchpanel: "launch",
      executivebriefsection: "brief",
      executivebriefv2: "brief",
      leaderboardssection: "leaderboards",
      leaderboardspanel: "leaderboards",
      home: "home",
      dashboard: "dashboard",
      report: "report",
      reports: "report",
      activity: "activity",
      feed: "activity",
      labs: "labs",
      appreciation: "appreciation",
      history: "history",
      founders: "founders",
      launch: "launch",
      brief: "brief",
      leaderboards: "leaderboards"
    };

    return aliases[lower] || (SECTION_MAP[lower] ? lower : "");
  }

  function resolveSection(sectionName) {
    const key = normalizeSection(sectionName);
    const selectors = SECTION_MAP[key] || [];

    for (const selector of selectors) {
      const el = document.querySelector(selector);
      if (el) return el;
    }

    return null;
  }

  function getAllSections() {
    const found = new Set();

    Object.values(SECTION_MAP).flat().forEach((selector) => {
      document.querySelectorAll(selector).forEach((el) => found.add(el));
    });

    document.querySelectorAll("[data-section]").forEach((el) => found.add(el));

    return Array.from(found);
  }

  function bindNavigation() {
    document.addEventListener("click", (event) => {
      const backBtn = event.target.closest("[data-ftn-back]");
      if (backBtn) {
        event.preventDefault();
        goBack();
        return;
      }

      const navTarget = event.target.closest("[data-section-target], [data-nav-target], [data-ui-section]");
      if (!navTarget) return;

      const target =
        navTarget.getAttribute("data-section-target") ||
        navTarget.getAttribute("data-nav-target") ||
        navTarget.getAttribute("data-ui-section");

      const section = normalizeSection(target);
      if (!section) return;

      event.preventDefault();
      showSection(section);
    });

    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      // Accessibility skip links must keep their native anchor behavior so keyboard
      // users actually move to the declared target instead of being converted into
      // FTN section routing. Primary navigation links continue through showSection().
      if (link.classList.contains("skip-link")) return;
      if (link.dataset.ftnUiNavBound === "true") return;
      link.dataset.ftnUiNavBound = "true";

      link.addEventListener("click", (event) => {
        const section = normalizeSection(link.getAttribute("href"));
        if (!section) return;
        event.preventDefault();
        showSection(section);
      });
    });
  }

  function updateActiveNav() {
    document.querySelectorAll("[data-section-target], [data-nav-target], [data-ui-section]").forEach((el) => {
      const target =
        el.getAttribute("data-section-target") ||
        el.getAttribute("data-nav-target") ||
        el.getAttribute("data-ui-section");

      const active = normalizeSection(target) === STATE.activeSection;
      el.classList.toggle("is-active", active);
      el.setAttribute("aria-current", active ? "page" : "false");
    });

    document.querySelectorAll(".ftn-bottom-nav button").forEach((button) => {
      const active = button.dataset.sectionTarget === STATE.activeSection;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
    });
  }

  function bindHashRouting() {
    // Back/Forward: restore the section recorded on the history entry.
    window.addEventListener("popstate", (event) => {
      if (STATE.modalStack?.length) closeModal();
      STATE.historyIdx = (event.state && event.state.ftnIdx) || 0;
      const section = normalizeSection((event.state && event.state.ftnSection) || location.hash);
      if (section && section !== STATE.activeSection) {
        showSection(section, { replaceHistory: true, restoreScroll: true });
      }
    });

    // Manually edited hashes still route; popstate-driven changes are already handled above.
    window.addEventListener("hashchange", () => {
      const section = normalizeSection(location.hash);
      if (section && section !== STATE.activeSection) {
        showSection(section, { replaceHistory: true, restoreScroll: true });
      }
    });
  }

  /* Back handling (directive item 2).
     - If this visit pushed in-app history entries, step back through them.
     - Otherwise (direct entry, WhatsApp / another site, new tab, installed PWA
       cold start) there is nothing to go back to inside the app: go Home first,
       and from Home return to the City Website. Never strand the visitor and
       never rely on document.referrer. */
  const CITY_SITE_URL = "https://ftnplatform.org/sando/";

  function goBack() {
    if (STATE.modalStack?.length) { closeModal(); return "modal"; }
    if (STATE.drawerOpen) { closeDrawer(); return "drawer"; }
    if ((STATE.historyIdx || 0) > 0) {
      history.back();
      return "history";
    }
    if (STATE.activeSection && STATE.activeSection !== "home") {
      showSection("home", { replaceHistory: true });
      return "home";
    }
    returnToCityWebsite();
    return "city";
  }

  function returnToCityWebsite() {
    // Same-origin in production (ftnplatform.org/sando/); absolute URL keeps it
    // correct from previews, the installed PWA and a bare WhatsApp in-app browser.
    const sameOrigin = location.origin === "https://ftnplatform.org";
    location.assign(sameOrigin ? "/sando/" : CITY_SITE_URL);
  }

  function refreshSection(section) {
    // Section visibility is already toggled before this runs (see
    // showSection above), but this call itself was unguarded -- if a
    // module's refresh throws, the section stays visible while its
    // content silently fails to (re)render, which looks identical to
    // "the tab did nothing." Guarding each call keeps one module's error
    // from being mistaken for the whole navigation being broken.
    try {
      if (section === "home") window.FTNHome?.refresh?.();
      if (section === "dashboard") window.FTNDashboard?.refreshDashboard?.({ reason: "ui-section" });
      if (section === "activity") window.FTNDashboard?.renderActivityFeed?.();
      if (section === "history") window.FTNReports?.renderHistory?.();
      if (section === "launch" || section === "founders") window.FTNLaunch?.renderAll?.();
      if (section === "brief") window.FTNExecutiveBrief?.refresh?.();
      if (section === "leaderboards") window.FTNIntegration?.refresh?.({ reason: "ui-leaderboards" });
    } catch (error) {
      console.warn(`Section refresh failed for "${section}".`, error);
    }
  }


  /* ========================================================
     02B. PREVIEW / LIVE MODE CONTROLS
  ======================================================== */

  function bindModeControls() {
    if (bindModeControls.bound) return;
    bindModeControls.bound = true;

    document.addEventListener("click", (event) => {
      // Only match the two real mode-toggle buttons here. [data-ftn-mode] is
      // intentionally excluded: syncModeUI() below stamps that same attribute
      // onto <body> and <html> as a global state marker, so including it in
      // this delegated selector made event.target.closest(...) match *every*
      // click anywhere in the app (closest() walks up to <html>), which in
      // turn called event.preventDefault() on every click -- silently
      // cancelling the browser's native file-chooser action for the Camera/
      // Gallery <input type="file"> buttons (and any other default action).
      const modeButton = event.target.closest("#previewModeBtn, #liveModeBtn, [data-mode-target]");
      if (!modeButton) return;

      const requestedMode =
        modeButton.id === "liveModeBtn"
          ? "live"
          : modeButton.id === "previewModeBtn"
            ? "preview"
            : modeButton.getAttribute("data-mode-target");

      const mode = normalizeMode(requestedMode);
      if (!mode) return;

      event.preventDefault();
      setMode(mode, { source: "ui-button" });
    });

    document.addEventListener("mode:changed", (event) => {
      const mode = normalizeMode(event.detail?.mode || event.detail?.payload?.mode || getCurrentMode()) || "preview";
      syncModeUI(mode);
    });

    // kernel.emit() is an internal pub/sub call, not a DOM CustomEvent -- the
    // document listener above never fires for a mode change that originates
    // outside this file's own setMode() (FTNKernel.setMode() called directly
    // from the console, preview.js's own setMode, or launch.js's calendar-
    // driven syncMode()). Without this, the header/notice badges could keep
    // showing "Demo Mode" while the app was actually already Live. Kernel's
    // own event bus is the one source every mode change actually passes
    // through, so it's the only place this can be caught reliably.
    window.FTNKernel?.listen?.("mode:changed", (envelope) => {
      syncModeUI(normalizeMode(envelope?.payload?.mode) || getCurrentMode());
    });
  }

  function setMode(mode, meta = {}) {
    const next = normalizeMode(mode) || "preview";
    const previous = getCurrentMode();

    if (next === "live" && previous !== "live") {
      const confirmed = window.confirm(
        "Switch to Live Mode?\n\nReports submitted in Live Mode are saved to the real Sando Connect database, not demonstration data. Demo Mode stays active until the official public launch."
      );
      if (!confirmed) return previous;
    }

    syncModeUI(next);

    if (window.FTNApp?.setMode && window.FTNApp.getMode?.() !== next) {
      window.FTNApp.setMode(next);
    } else if (window.FTNKernel?.setMode) {
      window.FTNKernel.setMode(next, { source: meta.source || "ui" });
    }

    document.dispatchEvent(new CustomEvent("ui:modeChanged", {
      detail: {
        mode: next,
        previousMode: previous,
        source: meta.source || "ui"
      }
    }));

    refreshModeDependentViews(next);
    return next;
  }

  function getCurrentMode() {
    return normalizeMode(
      window.FTNApp?.getMode?.() ||
      window.FTNKernel?.getState?.("mode") ||
      document.body.dataset.ftnMode ||
      "preview"
    ) || "preview";
  }

  function normalizeMode(mode) {
    const value = String(mode || "").trim().toLowerCase();
    if (value === "live") return "live";
    if (value === "preview" || value === "demo") return "preview";
    return "";
  }

  function syncModeUI(mode) {
    const current = normalizeMode(mode) || "preview";
    const isPreview = current === "preview";
    const isLive = current === "live";

    document.body.dataset.ftnMode = current;
    document.documentElement.dataset.ftnMode = current;

    updateModeButton("#previewModeBtn", isPreview);
    updateModeButton("#liveModeBtn", isLive);

    document.querySelectorAll("[data-mode-target]").forEach((button) => {
      const targetMode = normalizeMode(button.getAttribute("data-mode-target"));
      const active = targetMode === current;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    // Mode indicator text is a short system-state badge, not a sentence --
    // "LIVE" / "DEMO MODE" match how a production status indicator reads
    // (compare "LIVE" broadcast badges), rather than the longer "Live
    // Mode" / "Demo Mode" phrasing used internally elsewhere in the app
    // (mode-switcher buttons, etc., which are left as-is).
    document.querySelectorAll("[data-preview-mode-label], #modeLabel").forEach((el) => {
      el.textContent = window.FTN_CONFIG?.LOCAL_REVIEW ? "LOCAL" : (isLive ? "LIVE" : "DEMO MODE");
    });

    const offlineText = document.querySelector("#connectionStatusText");
    if (offlineText && STATE.online) {
      offlineText.textContent = isLive ? "Live mode selected." : "Demo mode selected.";
    }
  }

  function updateModeButton(selector, active) {
    const button = document.querySelector(selector);
    if (!button) return;
    button.classList.toggle("is-active", Boolean(active));
    button.setAttribute("aria-pressed", active ? "true" : "false");
  }

  function refreshModeDependentViews(mode) {
    try {
      window.FTNIntegration?.refresh?.({ reason: `ui-mode-${mode}`, immediate: true });
    } catch {}

    try {
      window.FTNDashboard?.refreshDashboard?.({ reason: `ui-mode-${mode}` });
    } catch {}

    try {
      window.FTNReports?.refresh?.({ reason: `ui-mode-${mode}` });
    } catch {}

    try {
      window.FTNPreview?.refresh?.();
    } catch {}

    emit("mode:changed", { mode, source: "ui" });
  }

  /* ========================================================
     03. BOTTOM NAV + DRAWER
  ======================================================== */

  function ensureBottomNav() {
    if (document.querySelector("#ftnBottomNav")) return;

    const nav = document.createElement("nav");
    nav.id = "ftnBottomNav";
    nav.className = "ftn-bottom-nav";
    nav.setAttribute("aria-label", "Primary navigation");

    nav.innerHTML = Object.entries(NAV_LABELS).map(([section, label]) => `
      <button type="button" data-section-target="${escapeHtml(section)}">
        <span>${iconFor(section)}</span>
        <strong>${escapeHtml(label)}</strong>
      </button>
    `).join("");

    document.body.appendChild(nav);
  }

  function ensureDrawer() {
    if (document.querySelector("#ftnDrawer")) return;

    const drawer = document.createElement("aside");
    drawer.id = "ftnDrawer";
    drawer.className = "ftn-drawer";
    drawer.hidden = true;
    drawer.setAttribute("aria-hidden", "true");
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "Menu");

    drawer.innerHTML = `
      <div class="ftn-drawer__panel">
        <div class="ftn-drawer__head">
          <div>
            <p class="eyebrow">FTN</p>
            <h3>Sando Connect</h3>
          </div>
          <button type="button" data-drawer-close aria-label="Close menu">×</button>
        </div>

        <nav class="ftn-drawer__nav">
          ${Object.entries(NAV_LABELS).map(([section, label]) => `
            <button type="button" data-section-target="${escapeHtml(section)}">${escapeHtml(label)}</button>
          `).join("")}
          <button type="button" data-section-target="pulse">Sando Pulse</button>
        </nav>

        <div class="ftn-drawer__foot">
          <a class="ftn-drawer__city" href="${CITY_SITE_URL}" data-ftn-city>&larr; Return to City Website</a>
          <button type="button" data-open-policy>Privacy Policy &amp; Terms</button>
        </div>
      </div>
    `;

    document.body.appendChild(drawer);
  }

  function openDrawer() {
    const drawer = document.querySelector("#ftnDrawer");
    if (!drawer) return;

    // Remember whatever had focus (the trigger button) so closeDrawer() can
    // restore it -- without this, keyboard/screen-reader focus is silently
    // dropped to <body> once the drawer is hidden again.
    STATE.drawerTrigger = document.activeElement;

    drawer.hidden = false;
    drawer.classList.add("is-open");
    drawer.setAttribute("aria-hidden", "false");
    STATE.drawerOpen = true;

    const focusable = getFocusable(drawer)[0];
    focusable?.focus();
  }

  function closeDrawer() {
    const drawer = document.querySelector("#ftnDrawer");
    if (!drawer) return;

    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    drawer.hidden = true;
    STATE.drawerOpen = false;

    STATE.drawerTrigger?.focus?.();
    STATE.drawerTrigger = null;
  }

  function toggleDrawer() {
    if (STATE.drawerOpen) closeDrawer();
    else openDrawer();
  }

  function iconFor(section) {
    return {
      home: "⌂",
      dashboard: "▦",
      report: "+",
      activity: "≋",
      founders: "★"
    }[section] || "•";
  }

  /* ========================================================
     04. MODALS
  ======================================================== */

  function openModal(target, options = {}) {
    const modal = resolveElement(target);
    if (!modal) return null;

    modal.hidden = false;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
    modal.setAttribute("role", modal.getAttribute("role") || "dialog");

    STATE.modalStack.push(modal);

    if (options.focus !== false) {
      const focusable = getFocusable(modal)[0];
      focusable?.focus?.();
    }

    emit("ui:modalOpened", { id: modal.id || "" });
    return modal;
  }

  function closeModal(target) {
    const modal = target ? resolveElement(target) : STATE.modalStack.pop();
    if (!modal) return false;

    modal.hidden = true;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");

    STATE.modalStack = STATE.modalStack.filter((item) => item !== modal);
    emit("ui:modalClosed", { id: modal.id || "" });

    return true;
  }

  function bindModalButtons() {
    document.addEventListener("click", (event) => {
      const opener = event.target.closest("[data-modal-open]");
      if (opener) {
        event.preventDefault();
        openModal(opener.getAttribute("data-modal-open"));
      }

      const closer = event.target.closest("[data-modal-close]");
      if (closer) {
        event.preventDefault();
        closeModal(closer.closest("[role='dialog'], .modal, [data-modal]") || closer.getAttribute("data-modal-close"));
      }

      const drawerClose = event.target.closest("[data-drawer-close]");
      if (drawerClose) {
        event.preventDefault();
        closeDrawer();
      }

      const drawerOpen = event.target.closest("[data-drawer-open]");
      if (drawerOpen) {
        event.preventDefault();
        openDrawer();
      }

      const openPolicy = event.target.closest("[data-open-policy]");
      if (openPolicy) {
        event.preventDefault();
        closeDrawer();
        window.FTNAgreement?.showPolicy?.();
      }
    });
  }

  function getFocusable(root) {
    return Array.from(root.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])"))
      .filter((el) => !el.disabled && !el.hidden);
  }

  /* ========================================================
     05. TOASTS / NOTIFICATIONS
  ======================================================== */

  function ensureToastRegion() {
    let region = document.querySelector("#toastRegion, [data-toast-region]");
    if (region) return region;

    region = document.createElement("div");
    region.id = "toastRegion";
    region.className = "toast-region";
    region.setAttribute("data-toast-region", "");
    region.setAttribute("aria-live", "polite");
    region.setAttribute("aria-atomic", "false");
    document.body.appendChild(region);

    return region;
  }

  function showToast(message, type = "info", options = {}) {
    if (window.FTNNotifications?.notify && options.useNative !== true) {
      return window.FTNNotifications.notify({ type, message, duration: options.duration });
    }

    const region = ensureToastRegion();
    const toast = document.createElement("article");
    toast.className = `toast toast-${type}`;
    toast.setAttribute("role", type === "error" ? "alert" : "status");

    toast.innerHTML = `
      <div class="toast__content">
        <strong>${escapeHtml(toastTitle(type))}</strong>
        <p>${escapeHtml(message)}</p>
      </div>
      <button type="button" class="toast__close" aria-label="Dismiss notification">×</button>
    `;

    region.appendChild(toast);

    const close = () => {
      toast.classList.add("is-hiding");
      setTimeout(() => toast.remove(), 180);
    };

    toast.querySelector(".toast__close")?.addEventListener("click", close);

    const duration = Number(options.duration || (type === "error" ? 8000 : 4600));
    if (duration > 0) setTimeout(close, duration);

    return toast;
  }

  function toastTitle(type) {
    return {
      success: "Success",
      error: "Action Needed",
      warning: "Notice",
      launch: "Launch",
      founder: "Founding Member",
      report: "Report Update"
    }[type] || "FTN";
  }

  /* ========================================================
     06. LOADING / EMPTY / ERROR STATES
  ======================================================== */

  function ensureLoadingOverlay() {
    if (document.querySelector("#ftnLoadingOverlay")) return;

    const overlay = document.createElement("div");
    overlay.id = "ftnLoadingOverlay";
    overlay.className = "ftn-loading-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
      <div class="ftn-loading-box">
        <span class="ftn-spinner"></span>
        <strong data-loading-label>Loading Sando Connect…</strong>
      </div>
    `;
    document.body.appendChild(overlay);
  }

  function setLoading(targetOrState, isLoading, label = "Loading…") {
    if (typeof targetOrState === "boolean") {
      const overlay = document.querySelector("#ftnLoadingOverlay");
      if (!overlay) return;

      STATE.loading = targetOrState;
      overlay.hidden = !targetOrState;
      overlay.classList.toggle("is-active", targetOrState);
      overlay.querySelector("[data-loading-label]").textContent = label;
      return;
    }

    const el = resolveElement(targetOrState);
    if (!el) return;

    el.classList.toggle("is-loading", Boolean(isLoading));
    el.setAttribute("aria-busy", isLoading ? "true" : "false");

    if (isLoading) {
      el.dataset.previousText = el.textContent;
      el.textContent = label;
    } else if (el.dataset.previousText) {
      el.textContent = el.dataset.previousText;
      delete el.dataset.previousText;
    }
  }

  function renderEmptyState(target, options = {}) {
    const el = resolveElement(target);
    if (!el) return null;

    el.innerHTML = `
      <div class="empty-state">
        <strong>${escapeHtml(options.title || "No data available.")}</strong>
        <p>${escapeHtml(options.message || "Information will appear here when available.")}</p>
      </div>
    `;
    return el;
  }

  function renderErrorState(target, options = {}) {
    const el = resolveElement(target);
    if (!el) return null;

    el.innerHTML = `
      <div class="error-state">
        <strong>${escapeHtml(options.title || "Something went wrong.")}</strong>
        <p>${escapeHtml(options.message || "This section could not be loaded. Please try again.")}</p>
        ${options.retry ? `<button type="button" class="secondary small" data-error-retry>Try Again</button>` : ""}
      </div>
    `;

    el.querySelector("[data-error-retry]")?.addEventListener("click", options.retry);
    return el;
  }

  function skeleton(target, rows = 3) {
    const el = resolveElement(target);
    if (!el) return null;

    el.innerHTML = `
      <div class="ftn-skeleton-stack">
        ${Array.from({ length: rows }).map(() => `<span class="ftn-skeleton"></span>`).join("")}
      </div>
    `;
    return el;
  }

  /* ========================================================
     07. OFFLINE / ONLINE
  ======================================================== */

  function ensureOfflineBanner() {
    let banner = document.querySelector("#offlineStatusBanner");
    if (banner) return banner;

    banner = document.createElement("div");
    banner.id = "offlineStatusBanner";
    banner.className = "ftn-offline-banner";
    banner.hidden = navigator.onLine;
    banner.innerHTML = `
      <strong>Offline</strong>
      <span id="connectionStatusText">Connection is offline. Reports will stay on this device until connection returns.</span>
    `;
    document.body.appendChild(banner);

    return banner;
  }

  function bindOnlineOffline() {
    window.addEventListener("online", () => {
      STATE.online = true;
      updateOfflineBanner();
      showToast("Connection restored.", "success");
      emit("ui:online", {});
    });

    window.addEventListener("offline", () => {
      STATE.online = false;
      updateOfflineBanner();
      showToast("Connection is offline. Reports will stay on this device until connection returns.", "warning");
      emit("ui:offline", {});
    });

    updateOfflineBanner();
  }

  function updateOfflineBanner() {
    const banner = document.querySelector("#offlineStatusBanner");
    const text = document.querySelector("#connectionStatusText");

    if (!banner) return;

    banner.hidden = STATE.online;
    banner.dataset.online = String(STATE.online);

    if (text) {
      text.textContent = STATE.online
        ? "Online."
        : "Connection is offline. Reports will stay on this device until connection returns.";
    }
  }

  /* ========================================================
     08. RENDER HELPERS
  ======================================================== */

  function renderList(target, items = [], renderItem, emptyOptions = {}) {
    const el = resolveElement(target);
    if (!el) return null;

    if (!items.length) {
      renderEmptyState(el, emptyOptions);
      return el;
    }

    el.innerHTML = items.map(renderItem).join("");
    return el;
  }

  function updateText(selector, value) {
    document.querySelectorAll(selector).forEach((el) => {
      el.textContent = String(value ?? "");
    });
  }

  function updateHtml(selector, value) {
    document.querySelectorAll(selector).forEach((el) => {
      el.innerHTML = String(value ?? "");
    });
  }

  function setHidden(target, hidden = true) {
    const els = typeof target === "string" ? document.querySelectorAll(target) : [target];
    els.forEach((el) => {
      if (el) el.hidden = Boolean(hidden);
    });
  }

  function createCard({ eyebrow = "", title = "", body = "", meta = "", actions = "" } = {}) {
    return `
      <article class="ftn-card">
        ${eyebrow ? `<p class="eyebrow">${escapeHtml(eyebrow)}</p>` : ""}
        ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
        ${body ? `<p>${escapeHtml(body)}</p>` : ""}
        ${meta ? `<div class="card-meta">${meta}</div>` : ""}
        ${actions ? `<div class="card-actions">${actions}</div>` : ""}
      </article>
    `;
  }

  function renderSuccessState(report) {
    // notifications.js's own report:created kernel listener already shows
    // the submission toast — this function only renders the success panel.
    document.querySelectorAll("#successMessage, [data-success-message]").forEach((target) => {
      target.innerHTML = `
        <div class="success-panel">
          <p class="eyebrow">Report Submitted</p>
          <h2>Reference ${escapeHtml(report?.caseNumber || "FTN")}</h2>
          <p>Your report has been recorded in Sando Connect.</p>
        </div>
      `;
      target.hidden = false;
    });
  }

  /* ========================================================
     09. SCROLL / KEYBOARD
  ======================================================== */

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: STATE.reducedMotion ? "auto" : "smooth" });
  }

  function scrollToElement(target, options = {}) {
    const el = resolveElement(target);
    if (!el) return;

    el.scrollIntoView({
      behavior: STATE.reducedMotion ? "auto" : "smooth",
      block: options.block || "start"
    });
  }

  function saveCurrentScroll() {
    if (!STATE.activeSection) return;
    STATE.scrollPositions[STATE.activeSection] = window.scrollY;
    writeJson(SCROLL_KEY, STATE.scrollPositions);
  }

  function restoreScroll(section) {
    const y = STATE.scrollPositions[section];
    if (typeof y === "number") {
      setTimeout(() => window.scrollTo({ top: y, behavior: "auto" }), 30);
    } else {
      scrollToTop();
    }
  }

  function bindScrollSave() {
    window.addEventListener("beforeunload", saveCurrentScroll);
  }

  function bindKeyboardShortcuts() {
    if (!STATE.options.enableKeyboardShortcuts) return;

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (STATE.drawerOpen) closeDrawer();
        else closeModal();
      }

      if (event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
        const map = {
          "1": "home",
          "2": "dashboard",
          "3": "report",
          "4": "activity",
          "5": "founders"
        };

        if (map[event.key]) {
          event.preventDefault();
          showSection(map[event.key]);
        }
      }
    });
  }

  /* ========================================================
     10. KERNEL / INTEGRATION EVENTS
  ======================================================== */

  function bindKernelEvents() {
    if (!window.FTNKernel || bindKernelEvents.bound) return;
    bindKernelEvents.bound = true;

    FTNKernel.register?.("ui", api, {
      autoInit: false,
      meta: { version: VERSION }
    });

    FTNKernel.listen?.("mode:changed", ({ payload }) => {
      const mode = normalizeMode(payload?.mode) || "preview";
      syncModeUI(mode);
      updatePreviewBanner();
    });

    // launch:milestoneReached, founder:registered, and report:created are
    // already handled by notifications.js's own kernel bindings — listening
    // here too would show every one of those toasts twice.
    FTNKernel.listen?.("integration:refreshed", () => {
      updateActiveNav();
    });
  }

  function updatePreviewBanner() {
    syncModeUI(getCurrentMode());
  }

  /* ========================================================
     11. DISMISS / UTILITY BINDINGS
  ======================================================== */

  function bindDismissButtons() {
    document.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-dismiss]");
      if (!btn) return;

      event.preventDefault();
      const selector = btn.getAttribute("data-dismiss");
      const target = selector ? document.querySelector(selector) : btn.closest("[data-dismissible]");
      if (target) target.hidden = true;
    });
  }

  function disableWhile(element, promise, loadingText = "Working…") {
    const el = resolveElement(element);
    if (!el) return promise;

    const previous = el.textContent;
    el.disabled = true;
    el.textContent = loadingText;

    return Promise.resolve(promise).finally(() => {
      el.disabled = false;
      el.textContent = previous;
    });
  }

  /* ========================================================
     12. HELPERS
  ======================================================== */

  function getUIState() {
    return {
      version: VERSION,
      initialized: STATE.initialized,
      activeSection: STATE.activeSection,
      previousSection: STATE.previousSection,
      drawerOpen: STATE.drawerOpen,
      modalCount: STATE.modalStack.length,
      loading: STATE.loading,
      online: STATE.online
    };
  }

  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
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

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function emit(name, payload) {
    if (window.FTNKernel?.emit) FTNKernel.emit(name, payload);
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  /* ========================================================
     13. STYLES
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnUiControllerStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnUiControllerStyles";
    style.textContent = `
      .ftn-bottom-nav {
        position: fixed;
        z-index: 800;
        left: .75rem;
        right: .75rem;
        /* Capacitor 8 + targetSdk 36 draw content edge-to-edge -- on a
           gesture-navigation phone the OS home-bar gesture area sits right
           where a flat .75rem offset would put this, so it can look/feel
           overlapped or get intercepted by the gesture area. env()
           resolves to 0px on devices without one, so this is a no-op
           there. */
        bottom: calc(.75rem + env(safe-area-inset-bottom, 0px));
        display: none;
        grid-template-columns: repeat(5, 1fr);
        gap: .25rem;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 24px;
        padding: .45rem;
        background: rgba(5,5,5,.92);
        backdrop-filter: blur(18px);
        box-shadow: 0 18px 44px rgba(0,0,0,.38);
      }

      .ftn-bottom-nav button {
        display: grid;
        place-items: center;
        gap: .15rem;
        border: 0;
        border-radius: 18px;
        padding: .45rem .25rem;
        background: transparent;
        color: #b6c0cf;
        font-size: .72rem;
        font-weight: 900;
      }

      .ftn-bottom-nav button span {
        font-size: 1.1rem;
        line-height: 1;
      }

      .ftn-bottom-nav button.is-active {
        background: rgba(38,109,188,.28);
        color: #fff;
      }

      .ftn-drawer {
        position: fixed;
        inset: 0;
        z-index: 850;
        background: rgba(0,0,0,.58);
      }

      .ftn-drawer__panel {
        width: min(360px, 88vw);
        height: 100%;
        border-right: 1px solid rgba(255,255,255,.12);
        background: #0b0b0b;
        padding: calc(1rem + env(safe-area-inset-top, 0px)) 1rem calc(1rem + env(safe-area-inset-bottom, 0px));
        box-shadow: 0 18px 44px rgba(0,0,0,.42);
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }

      .ftn-drawer__head {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        align-items: flex-start;
      }

      .ftn-drawer__head button {
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 999px;
        width: 40px;
        height: 40px;
        background: rgba(255,255,255,.06);
        color: #fff;
      }

      .ftn-drawer__nav {
        display: grid;
        gap: .5rem;
        margin-top: 1rem;
      }

      .ftn-drawer__nav button {
        justify-content: flex-start;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 16px;
        background: rgba(255,255,255,.05);
        color: #fff;
        min-height: 44px;
      }

      .ftn-drawer__foot {
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid rgba(255,255,255,.12);
      }

      .ftn-drawer__foot button {
        width: 100%;
        justify-content: flex-start;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 16px;
        background: rgba(255,255,255,.05);
        color: rgba(255,255,255,.75);
        min-height: 44px;
        font-size: .9rem;
      }

      .ftn-loading-overlay {
        position: fixed;
        inset: 0;
        z-index: 9000;
        display: grid;
        place-items: center;
        background: rgba(0,0,0,.68);
        backdrop-filter: blur(10px);
      }

      .ftn-loading-box {
        display: grid;
        place-items: center;
        gap: .8rem;
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 20px;
        padding: 1.3rem;
        background: #111;
        color: #fff;
      }

      .ftn-spinner {
        width: 34px;
        height: 34px;
        border: 3px solid rgba(255,255,255,.15);
        border-top-color: #7abcff;
        border-radius: 50%;
        animation: ftnSpin .85s linear infinite;
      }

      .ftn-offline-banner {
        position: fixed;
        z-index: 780;
        left: 1rem;
        right: 1rem;
        bottom: 5.4rem;
        border: 1px solid rgba(255,180,0,.45);
        border-radius: 16px;
        padding: .75rem 1rem;
        background: rgba(255,180,0,.12);
        color: #fff;
        box-shadow: 0 12px 28px rgba(0,0,0,.3);
      }

      .ftn-offline-banner span {
        color: #b6c0cf;
        margin-left: .5rem;
      }

      .ftn-skeleton-stack {
        display: grid;
        gap: .7rem;
      }

      .ftn-skeleton {
        display: block;
        height: 18px;
        border-radius: 999px;
        background: linear-gradient(90deg, rgba(255,255,255,.06), rgba(255,255,255,.14), rgba(255,255,255,.06));
        background-size: 200% 100%;
        animation: ftnSkeleton 1.2s linear infinite;
      }

      .error-state {
        border: 1px solid rgba(215,25,32,.35);
        border-radius: 18px;
        padding: 1rem;
        background: rgba(215,25,32,.1);
        color: #fff;
      }

      .error-state p {
        color: #b6c0cf;
      }

      @keyframes ftnSpin {
        to { transform: rotate(360deg); }
      }

      @keyframes ftnSkeleton {
        to { background-position: -200% 0; }
      }

      @media (max-width: 760px) {
        body {
          padding-bottom: calc(5.4rem + env(safe-area-inset-bottom, 0px));
        }

        .ftn-bottom-nav {
          display: grid;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ========================================================
     14. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    init,
    getUIState,

    showSection,
    showHome,
    showDashboard,
    showReport,
    showActivity,
    showFounders,

    goBack,
    returnToCityWebsite,

    openDrawer,
    closeDrawer,
    toggleDrawer,

    openModal,
    closeModal,

    ensureToastRegion,
    showToast,

    setLoading,
    renderEmptyState,
    renderErrorState,
    skeleton,
    renderList,
    updateText,
    updateHtml,
    setHidden,
    disableWhile,
    createCard,
    renderSuccessState,

    scrollToTop,
    scrollToElement,
    setMode,
    getCurrentMode,
    syncModeUI,
    updateActiveNav
  });

  window.FTNUI = api;
})();
