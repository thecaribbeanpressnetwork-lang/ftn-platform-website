/* ==========================================================
   FTN Platform — Sando Connect
   app.js
   Version: 1.0.0 Production Preview Bootstrap
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Final application bootstrap for Sando Connect.
   - Initializes platform foundation, UI, Public Beta, reports,
     dashboard, launch system, newswire, notifications, sharing,
     founders, charts, widgets, themes, and integration layer.
   - Keeps app.js focused on orchestration only.
   - Preserves compatibility with existing HTML, report form,
     local storage, Supabase-ready config, and PWA features.

   Browser Global:
   - window.FTNApp

   Public Language Rule:
   - No AI wording.
   - No "training" wording.
   - No public "civic intelligence" wording.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.1-public-live";
  const STARTED_AT = new Date().toISOString();

  const CONFIG = window.FTN_CONFIG || {};

  const STORAGE_KEY = "ftn_app_state_v1";
  const SESSION_KEY = "ftn_app_session_v1";
  const INSTALL_PROMPT_KEY = "ftn_pwa_install_prompt_dismissed_v1";

  const STATE = {
    initialized: false,
    booting: false,
    startedAt: STARTED_AT,
    readyAt: null,
    mode: "live",
    online: navigator.onLine,
    installPrompt: null,
    serviceWorkerReady: false,
    modules: {},
    diagnostics: [],
    options: {
      defaultSection: "home",
      enablePwa: true,
      enableDiagnostics: true,
      autoRefreshMs: 60000,
      registerServiceWorker: true
    }
  };

  async function boot(options = {}) {
    if (STATE.initialized || STATE.booting) return getState();

    STATE.booting = true;
    STATE.options = { ...STATE.options, ...options };

    try {
      markDocument();
      hydrateState();
      discoverModules();

      initializeTheme();
      initializeKernel();
      initializePlatform();
      initializePresentationModules();
      initializeUI();

      // The UI shell is now visible and interactive. Yield to the browser
      // so it can actually paint before running the heavier, data-dependent
      // module work below (demo dataset load/generation, dashboard render,
      // newswire, leaderboards) — first screen, then background work.
      await yieldToPaint();

      initializeCoreModules();
      initializeFeatureModules();
      initializeIntegration();

      bindSystemEvents();
      bindPwaEvents();
      bindFeedbackButton();

      if (STATE.options.enablePwa && STATE.options.registerServiceWorker) {
        await registerServiceWorker();
      }

      startAutoRefresh();

      STATE.initialized = true;
      STATE.readyAt = new Date().toISOString();
      STATE.booting = false;

      // Anonymous, operational-only timing for Developer Mode / future
      // Mission Control -- never shown to citizens.
      window.FTN_PERF = { startupMs: new Date(STATE.readyAt) - new Date(STATE.startedAt) };

      persistState();

      emit("app:ready", {
        version: VERSION,
        startedAt: STATE.startedAt,
        readyAt: STATE.readyAt,
        modules: getModuleStatus()
      });

      // Successful startup is expected behavior and should not be
      // announced — only meaningful events (reports, errors, connectivity
      // changes) surface a notification.
      return getState();
    } catch (error) {
      STATE.booting = false;
      logError("Application boot failed.", error);
      notify("Sando Connect could not start correctly.", "error");
      throw error;
    }
  }

  async function restart() {
    emit("app:restarting", {});
    await shutdown();
    STATE.initialized = false;
    return boot(STATE.options);
  }

  async function shutdown() {
    emit("app:shutdownStarted", {});

    if (STATE.autoRefreshFallbackTimer) {
      clearInterval(STATE.autoRefreshFallbackTimer);
      STATE.autoRefreshFallbackTimer = null;
    }

    try {
      window.FTNIntegration?.refresh?.({ reason: "shutdown" });
      await window.FTNKernel?.shutdown?.("app-shutdown");
    } catch (error) {
      logError("Shutdown warning.", error);
    }

    persistState();
    emit("app:shutdownComplete", {});
    return true;
  }

  function markDocument() {
    document.documentElement.dataset.ftnAppVersion = VERSION;
    document.documentElement.dataset.ftnStartedAt = STARTED_AT;
    document.body?.classList?.add("ftn-app-ready");

    const title = CONFIG.APP_NAME || "Sando Connect";
    if (!document.title || document.title === "FTN") document.title = title;
  }

  function hydrateState() {
    const saved = readJson(STORAGE_KEY, {});
    // Community Connect is publicly open for real reporting. Preview data
    // remains code-only until a properly authenticated founder workspace owns it.
    STATE.mode = "live";
    STATE.online = navigator.onLine;

    writeJson(SESSION_KEY, {
      startedAt: STATE.startedAt,
      userAgent: navigator.userAgent,
      online: STATE.online
    });
  }

  function persistState() {
    writeJson(STORAGE_KEY, {
      version: VERSION,
      mode: STATE.mode,
      activeSection: window.FTNUI?.getUIState?.()?.activeSection || "home",
      online: STATE.online,
      serviceWorkerReady: STATE.serviceWorkerReady,
      updatedAt: new Date().toISOString()
    });
  }

  function discoverModules() {
    STATE.modules = {
      themes: window.FTNThemes || null,
      animations: window.FTNAnimations || null,
      notifications: window.FTNNotifications || null,
      kernel: window.FTNKernel || null,
      platform: window.FTNPlatform || null,
      preview: window.FTNPreview || null,
      launch: window.FTNLaunch || null,
      founders: window.FTNFounders || window.Founders || null,
      scenarios: window.FTNScenarios || null,
      demo: window.FTNDemoEngine || null,
      reports: window.FTNReports || null,
      dashboard: window.FTNDashboard || null,
      dashboardV2: window.FTNDashboardV2 || null,
      executiveBrief: window.FTNExecutiveBrief || null,
      leaderboards: window.FTNLeaderboards || null,
      newswire: window.FTNNewswire || null,
      share: window.FTNShare || null,
      widgets: window.FTNWidgets || null,
      charts: window.FTNCharts || null,
      home: window.FTNHome || null,
      ui: window.FTNUI || null,
      integration: window.FTNIntegration || null
    };

    emitDom("app:modulesDiscovered", { modules: getModuleStatus() });
    return STATE.modules;
  }

  function getModuleStatus() {
    return Object.fromEntries(
      Object.entries(STATE.modules).map(([name, module]) => [name, Boolean(module)])
    );
  }

  function discoverSoft() {
    STATE.modules.themes = window.FTNThemes || STATE.modules.themes;
    STATE.modules.animations = window.FTNAnimations || STATE.modules.animations;
    STATE.modules.notifications = window.FTNNotifications || STATE.modules.notifications;
    STATE.modules.kernel = window.FTNKernel || STATE.modules.kernel;
    STATE.modules.platform = window.FTNPlatform || STATE.modules.platform;
    STATE.modules.preview = window.FTNPreview || STATE.modules.preview;
    STATE.modules.launch = window.FTNLaunch || STATE.modules.launch;
    STATE.modules.founders = window.FTNFounders || window.Founders || STATE.modules.founders;
    STATE.modules.scenarios = window.FTNScenarios || STATE.modules.scenarios;
    STATE.modules.demo = window.FTNDemoEngine || STATE.modules.demo;
    STATE.modules.reports = window.FTNReports || STATE.modules.reports;
    STATE.modules.dashboard = window.FTNDashboard || STATE.modules.dashboard;
    STATE.modules.dashboardV2 = window.FTNDashboardV2 || STATE.modules.dashboardV2;
    STATE.modules.executiveBrief = window.FTNExecutiveBrief || STATE.modules.executiveBrief;
    STATE.modules.leaderboards = window.FTNLeaderboards || STATE.modules.leaderboards;
    STATE.modules.newswire = window.FTNNewswire || STATE.modules.newswire;
    STATE.modules.share = window.FTNShare || STATE.modules.share;
    STATE.modules.widgets = window.FTNWidgets || STATE.modules.widgets;
    STATE.modules.charts = window.FTNCharts || STATE.modules.charts;
    STATE.modules.home = window.FTNHome || STATE.modules.home;
    STATE.modules.ui = window.FTNUI || STATE.modules.ui;
    STATE.modules.integration = window.FTNIntegration || STATE.modules.integration;
  }

  function initializeTheme() {
    safeCall("themes.injectBaseStyles", () => STATE.modules.themes?.injectBaseStyles?.());
    safeCall("themes.restore", () => STATE.modules.themes?.restore?.());
  }

  function initializeKernel() {
    const kernel = STATE.modules.kernel;
    if (!kernel) return false;

    safeCall("kernel.autoRegisterGlobals", () => kernel.autoRegisterGlobals?.());
    safeCall("kernel.wireCommonEvents", () => kernel.wireCommonEvents?.());

    safeCall("kernel.setState", () => {
      kernel.setState?.({
        mode: STATE.mode,
        online: STATE.online,
        appVersion: VERSION,
        startedAt: STATE.startedAt
      }, { silent: true });
    });

    safeCall("kernel.boot", () => kernel.boot?.({
      state: {
        mode: STATE.mode,
        online: STATE.online,
        appVersion: VERSION
      }
    }));

    return true;
  }

  function initializePlatform() {
    const platform = STATE.modules.platform;
    if (!platform) return false;
    safeCall("platform.start", () => platform.start?.());
    return true;
  }

  function initializeCoreModules() {
    safeCall("reports.init", () => STATE.modules.reports?.init?.({ mode: STATE.mode }));
    safeCall("dashboard.init", () => STATE.modules.dashboard?.init?.({ period: getCurrentPeriod() }));
    safeCall("dashboardV2.init", () => STATE.modules.dashboardV2?.init?.({ period: getCurrentPeriod() }));
  }

  function initializePresentationModules() {
    safeCall("animations.injectStyles", () => STATE.modules.animations?.injectStyles?.());
    safeCall("widgets.injectStyles", () => STATE.modules.widgets?.injectStyles?.());
    safeCall("charts.injectStyles", () => STATE.modules.charts?.injectStyles?.());
    safeCall("notifications.init", () => STATE.modules.notifications?.init?.());
  }

  function initializeFeatureModules() {
    safeCall("preview.init", () => STATE.modules.preview?.initPreview?.());
    safeCall("launch.init", () => STATE.modules.launch?.init?.());
    safeCall("home.init", () => STATE.modules.home?.init?.());

    safeCall("executiveBrief.init", () => STATE.modules.executiveBrief?.init?.());

    safeCall("leaderboards.generate", () => {
      STATE.modules.leaderboards?.generate?.(getActiveReports(), getFounderProgress());
    });

    // The global ticker section (#ftnNewswireSection) has been removed from
    // the app -- do not call initNewswire() here, since ensureNewswireMarkup()
    // would otherwise self-heal by injecting a brand-new ticker container
    // into the DOM when it can't find one. newswire.js itself stays intact:
    // dashboard.js's renderNewswire() still calls FTNNewswire.setReports(),
    // which is null-safe against an uninitialized STATE.container/headlineText
    // and simply no-ops on the DOM side.
  }

  function initializeUI() {
    safeCall("ui.init", () => STATE.modules.ui?.init?.({
      defaultSection: getInitialSection(),
      enableBottomNav: true,
      enableDrawer: true
    }));

    safeCall("ui.showSection", () => {
      const section = getInitialSection();
      STATE.modules.ui?.showSection?.(section, { replaceHistory: true, restoreScroll: true });
    });
  }

  function yieldToPaint() {
    return new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    });
  }

  function initializeIntegration() {
    safeCall("integration.init", () => STATE.modules.integration?.init?.({
      autoBootKernel: false,
      autoStartPlatform: false,
      autoRenderDashboardV2: true,
      autoRenderLaunch: true
    }));

    safeCall("integration.refresh", () => STATE.modules.integration?.refresh?.({
      reason: "app-bootstrap",
      immediate: true
    }));
  }

  function bindSystemEvents() {
    if (bindSystemEvents.bound) return;
    bindSystemEvents.bound = true;

    window.addEventListener("online", () => {
      STATE.online = true;
      persistState();

      window.FTNKernel?.setState?.({ online: true });
      emit("system:online", {});
      notify("Connection restored.", "success");
      refresh("online");
    });

    window.addEventListener("offline", () => {
      STATE.online = false;
      persistState();

      window.FTNKernel?.setState?.({ online: false });
      emit("system:offline", {});
      notify("Connection is offline. Reports will stay on this device until connection returns.", "warning");
    });

    document.addEventListener("visibilitychange", () => {
      emit("app:visibilityChanged", {
        hidden: document.hidden,
        visibilityState: document.visibilityState
      });

      if (!document.hidden) refresh("visibility-return");
    });

    window.addEventListener("error", (event) => {
      logError("Runtime error.", event.error || event.message);
    });

    window.addEventListener("unhandledrejection", (event) => {
      logError("Unhandled promise rejection.", event.reason);
    });

    window.addEventListener("beforeunload", () => {
      persistState();
    });

    bindBackButton();
    bindStatusBar();
  }

  // Android hardware/gesture back button -- Capacitor's default behavior
  // (WebView.goBack() if browser history exists, else exit the activity)
  // had nothing to work with, since section navigation only ever calls
  // history.replaceState (see ui.js), never pushState -- so back exited
  // the app immediately from any screen, including mid-report-draft or
  // with a modal open. Priority: close an open modal first, then return
  // toward the previous section (falling back to home), then exit --
  // matches normal Android app back-button behavior. window.Capacitor
  // only exists inside the real native shell (same detection this app
  // already uses for the Media plugin), so this is a no-op in a browser.
  function bindBackButton() {
    if (!window.Capacitor?.isNativePlatform?.()) return;

    const CapApp = window.Capacitor.Plugins?.App;
    if (!CapApp?.addListener) return;

    CapApp.addListener("backButton", () => {
      // Capacitor's native Android bridge registers this listener at the
      // Activity level and fires it on every hardware/gesture back press --
      // it does NOT wait for the WebView's own IME (on-screen keyboard) to
      // consume the event first the way a plain WebView normally would, so
      // without this check the very first back press while typing skipped
      // straight past "close the keyboard" into section navigation (or,
      // worse, discarding an in-progress report -- see the draft check
      // below). Blurring the focused field here closes the keyboard and
      // consumes this back press; a second press is needed to actually
      // navigate, matching normal Android app behavior.
      const focused = document.activeElement;
      if (focused && /^(INPUT|TEXTAREA|SELECT)$/.test(focused.tagName) && focused !== document.body) {
        focused.blur();
        return;
      }

      // A citizen mid-report who fat-fingers Back (or the OS gesture) was
      // previously sent straight to the previous section with no warning,
      // silently discarding whatever they'd typed. Only prompts when
      // there's actually something to lose.
      const uiStateForDraft = window.FTNUI?.getUIState?.();
      if (uiStateForDraft?.activeSection === "report" && window.FTNReports?.hasDraftInProgress?.()) {
        const discard = window.confirm(
          "Discard this report draft?\n\nThe information you've entered will be lost.\n\nPress OK to discard, or Cancel to keep editing."
        );
        if (!discard) return;
        window.FTNReports?.resetForm?.();
      }

      // Read-only reopened policy view (drawer's "Privacy Policy & Terms")
      // is the one agreement-gate state back button should close -- the
      // real first-launch blocking gate (no .is-readonly class) is
      // intentionally left out of this list; it isn't reachable until the
      // citizen has accepted it, at which point it's already hidden.
      const openPolicy = document.querySelector("#agreementGate.is-readonly:not([hidden])");
      if (openPolicy) {
        window.FTNAgreement?.closePolicy?.();
        return;
      }

      // Same rule as the agreement policy view above: only the reopened,
      // dismissible mode selector (opened from the Home mode indicator)
      // should close on Back -- the mandatory first-run gate (no
      // .is-dismissible class) is intentionally excluded, since backing
      // out of it entirely would leave no mode ever selected.
      const openModeSelect = document.querySelector("#modeSelectGate.is-dismissible:not([hidden])");
      if (openModeSelect) {
        window.FTNModeSelect?.close?.();
        return;
      }

      const openModal = document.querySelector(
        "#founderModal:not([hidden]), #founderCertificateModal:not([hidden]), #locationMapModal:not([hidden]), #reviewModal:not([hidden]), #duplicateFoundModal:not([hidden]), #verificationModal:not([hidden]), #feedbackModal:not([hidden])"
      );

      if (openModal) {
        if (openModal.id === "founderModal") window.FTNPreview?.closeFounderRegistration?.();
        else if (openModal.id === "founderCertificateModal") window.FTNCertificate?.closeCertificateModal?.();
        else if (openModal.id === "locationMapModal") window.FTNReports?.closeLocationMap?.();
        else if (openModal.id === "reviewModal") window.FTNReports?.closeReviewModal?.();
        else if (openModal.id === "duplicateFoundModal") window.FTNReports?.closeDuplicateModal?.();
        else if (openModal.id === "verificationModal") window.FTNReports?.closeVerificationModal?.();
        else if (openModal.id === "feedbackModal") closeFeedbackModal();
        return;
      }

      if (window.FTNUI?.getUIState?.()?.drawerOpen) {
        window.FTNUI.closeDrawer();
        return;
      }

      const uiState = window.FTNUI?.getUIState?.();
      const activeSection = uiState?.activeSection;

      if (activeSection && activeSection !== "home") {
        const target = uiState.previousSection && uiState.previousSection !== activeSection
          ? uiState.previousSection
          : "home";
        window.FTNUI?.showSection?.(target);
        return;
      }

      CapApp.exitApp();
    });
  }

  // Dark premium theme has no native StatusBar call anywhere today, so the
  // status bar icon/background is whatever the OS default is against a
  // black app background -- on Android this can default to dark icons on
  // dark content, which is unreadable. Same native-shell guard pattern as
  // bindBackButton(); safe no-op in a browser tab.
  function bindStatusBar() {
    if (!window.Capacitor?.isNativePlatform?.()) return;

    const StatusBar = window.Capacitor.Plugins?.StatusBar;
    if (!StatusBar?.setStyle) return;

    safeCall("statusBar.setStyle", () => StatusBar.setStyle({ style: "DARK" }));
    safeCall("statusBar.setBackgroundColor", () => StatusBar.setBackgroundColor?.({ color: "#050505" }));
    safeCall("statusBar.setOverlaysWebView", () => StatusBar.setOverlaysWebView?.({ overlay: true }));
  }

  // target="_blank" / window.open() inside a Capacitor WKWebView/WebView
  // either no-ops or navigates inside the app's own webview rather than the
  // system browser, since no @capacitor/browser handling exists on the
  // native side to intercept it. Opens via the system browser when running
  // natively; falls back to plain window.open for the web/dev-server case
  // (same native-shell guard pattern as bindBackButton/bindStatusBar).
  function openExternalUrl(url) {
    if (!url) return;

    const CapBrowser = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.Browser : null;
    if (CapBrowser?.open) {
      safeCall("browser.open", () => CapBrowser.open({ url }));
      return;
    }

    window.open(url, "_blank", "noopener,noreferrer");
  }

  const FEEDBACK_KEY = "ftn_feedback_queue_v1";

  function closeFeedbackModal() {
    const modal = document.getElementById("feedbackModal");
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
  }

  function bindFeedbackButton() {
    const button = document.getElementById("betaFeedbackBtn");
    const modal = document.getElementById("feedbackModal");
    const form = document.getElementById("feedbackForm");
    const closeBtn = document.getElementById("closeFeedbackModalBtn");
    const textarea = document.getElementById("feedbackText");
    if (!button || !modal || !form || button.dataset.ftnFeedbackBound === "true") return;

    button.dataset.ftnFeedbackBound = "true";
    button.addEventListener("click", () => {
      modal.hidden = false;
      modal.setAttribute("aria-hidden", "false");
      textarea?.focus();
    });

    closeBtn?.addEventListener("click", closeFeedbackModal);

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const message = String(textarea?.value || "").trim();
      if (!message) return;

      const queue = readJson(FEEDBACK_KEY, []);
      queue.push({
        id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        message,
        createdAt: new Date().toISOString(),
        // Anonymous and operational only, matching the pattern used for
        // report/news-tip metadata -- never citizen-identifying.
        appVersion: VERSION
      });
      writeJson(FEEDBACK_KEY, queue);

      form.reset();
      closeFeedbackModal();
      // No backend exists yet for this queue -- it stays on-device only
      // (see FEEDBACK_KEY above), nothing is transmitted anywhere. The
      // previous "helps us improve" wording implied it reached the team
      // immediately, which wasn't true; this says what actually happens.
      notify("Feedback saved on this device. Thank you for helping us improve Sando Connect.", "success");
    });
  }

  function bindPwaEvents() {
    if (bindPwaEvents.bound) return;
    bindPwaEvents.bound = true;

    window.addEventListener("beforeinstallprompt", (event) => {
      event.preventDefault();
      STATE.installPrompt = event;

      if (!readJson(INSTALL_PROMPT_KEY, false)) {
        emit("pwa:installAvailable", {});
      }
    });

    window.addEventListener("appinstalled", () => {
      STATE.installPrompt = null;
      writeJson(INSTALL_PROMPT_KEY, true);
      emit("pwa:installed", {});
      notify("Sando Connect installed.", "success");
    });
  }

  function startAutoRefresh() {
    const ms = Number(STATE.options.autoRefreshMs || 0);
    if (!ms) return;

    if (window.FTNKernel?.startTimer) {
      window.FTNKernel.startTimer("app:autoRefresh", () => refresh("auto-refresh"), ms);
      return;
    }

    // Fallback path only (kernel.startTimer is preferred and self-manages
    // its own cleanup) -- kept clearable via shutdown() below rather than
    // left to run for the lifetime of the page/webview.
    STATE.autoRefreshFallbackTimer = setInterval(() => refresh("auto-refresh"), ms);
  }

  async function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return false;

    const swPath = CONFIG.SERVICE_WORKER || "service-worker.js";

    try {
      const registration = await navigator.serviceWorker.register(swPath);
      STATE.serviceWorkerReady = true;

      registration.addEventListener("updatefound", () => {
        const worker = registration.installing;
        if (!worker) return;

        worker.addEventListener("statechange", () => {
          if (worker.state === "installed" && navigator.serviceWorker.controller) {
            emit("pwa:updateAvailable", {});
            notify("An update is available. Restart the app to apply it.", "info");
          }
        });
      });

      emit("pwa:serviceWorkerReady", { scope: registration.scope });
      return true;
    } catch (error) {
      STATE.serviceWorkerReady = false;
      logError("Service worker registration failed.", error);
      return false;
    }
  }

  async function promptInstall() {
    if (!STATE.installPrompt) {
      notify("Install prompt is not available on this device yet.", "info");
      return false;
    }

    STATE.installPrompt.prompt();

    const choice = await STATE.installPrompt.userChoice;
    STATE.installPrompt = null;

    writeJson(INSTALL_PROMPT_KEY, choice.outcome === "accepted");

    emit("pwa:installPromptCompleted", {
      outcome: choice.outcome
    });

    return choice.outcome === "accepted";
  }

  function dismissInstallPrompt() {
    writeJson(INSTALL_PROMPT_KEY, true);
    STATE.installPrompt = null;
  }

  async function refresh(reason = "manual") {
    discoverModules();

    safeCall("reports.sync", () => STATE.modules.reports?.sync?.());
    safeCall("dashboard.refreshDashboard", () => STATE.modules.dashboard?.refreshDashboard?.({ reason }));
    safeCall("dashboardV2.refresh", () => STATE.modules.dashboardV2?.refresh?.());
    safeCall("executiveBrief.refresh", () => STATE.modules.executiveBrief?.refresh?.());
    safeCall("leaderboards.generate", () => STATE.modules.leaderboards?.generate?.(getActiveReports(), getFounderProgress()));
    // launch.renderAll() rebuilds the whole Founding Membership panel's
    // innerHTML (9+ child nodes) -- on the 60s auto-refresh timer that
    // meant the entire screen visibly flickered/rebuilt every cycle for no
    // reason, since nothing in the panel's structure ever actually changes
    // here. The countdown already updates itself independently every
    // second; these two are the only pieces of real data a periodic
    // refresh could change.
    safeCall("launch.renderFounderProgress", () => STATE.modules.launch?.renderFounderProgress?.());
    safeCall("launch.renderStatusBadges", () => STATE.modules.launch?.renderStatusBadges?.());
    // home.refresh() fully rebuilds home.js's innerHTML too, and ui.js
    // already calls window.FTNHome.refresh() whenever the home section is
    // actually navigated to (ui.js's refreshSection) -- so this periodic
    // call was rebuilding the home screen's DOM every 60s even while the
    // user was on a completely different screen looking at it. Removed
    // rather than lightened, since home.js has no granular update path;
    // the nav-triggered refresh already covers the real "show fresh data"
    // case.

    safeCall("integration.refresh", () => {
      if (reason !== "integration") {
        STATE.modules.integration?.refresh?.({ reason: `app-${reason}` });
      }
    });

    emit("app:refreshed", {
      reason,
      at: new Date().toISOString()
    });

    return getState();
  }

  async function sync() {
    safeCall("reports.sync", () => STATE.modules.reports?.sync?.());
    safeCall("platform.sync", () => STATE.modules.platform?.sync?.());
    safeCall("integration.refresh", () => STATE.modules.integration?.refresh?.({ reason: "app-sync" }));

    emit("app:synced", {
      at: new Date().toISOString()
    });

    return true;
  }

  function getState() {
    return {
      version: VERSION,
      initialized: STATE.initialized,
      booting: STATE.booting,
      startedAt: STATE.startedAt,
      readyAt: STATE.readyAt,
      mode: STATE.mode,
      online: STATE.online,
      serviceWorkerReady: STATE.serviceWorkerReady,
      modules: getModuleStatus(),
      diagnostics: STATE.diagnostics.slice(-50)
    };
  }

  function setMode(mode) {
    const next = String(mode || "preview").toLowerCase() === "live" ? "live" : "preview";
    const previous = STATE.mode;

    STATE.mode = next;
    persistState();

    // Update kernel state silently, then fire a single "mode:changed" emit
    // below — kernel.setMode() would emit on its own too, and since ui.js
    // also listens for the DOM-level "mode:changed" CustomEvent dispatched
    // by emit() here, calling both would fire every listener twice.
    window.FTNKernel?.setState?.({ mode: next, previousMode: previous }, { silent: true });

    emit("mode:changed", {
      mode: next,
      previousMode: previous,
      source: "app"
    });

    refresh("mode-changed");
    return next;
  }

  function getMode() {
    return STATE.mode;
  }

  function getActiveReports() {
    discoverSoft();

    if (STATE.modules.integration?.getActiveReports) {
      const reports = STATE.modules.integration.getActiveReports();
      if (Array.isArray(reports)) return reports;
    }

    if (STATE.modules.dashboard?.getReports) {
      const reports = STATE.modules.dashboard.getReports();
      if (Array.isArray(reports)) return reports;
    }

    if (STATE.modules.reports?.getReports) {
      const reports = STATE.modules.reports.getReports();
      if (Array.isArray(reports)) return reports;
    }

    return [];
  }

  function getFounderProgress() {
    discoverSoft();

    if (STATE.modules.launch?.getFounderProgress) return STATE.modules.launch.getFounderProgress();
    if (STATE.modules.founders?.progress) return STATE.modules.founders.progress();

    return { count: 0, target: 100000 };
  }

  function getInitialSection() {
    const hash = String(location.hash || "").replace("#", "");
    if (hash) return hash;

    const saved = readJson(STORAGE_KEY, {});
    return saved.activeSection || STATE.options.defaultSection || "home";
  }

  function getCurrentPeriod() {
    return document.querySelector("#dashboardV2Period")?.value ||
      document.querySelector("#dashboardTimeFilter")?.value ||
      "all-time";
  }

  function getLaunchMode() {
    if (window.FTNLaunch?.getStatus?.()?.isLive) return "live";

    const saved = readJson(STORAGE_KEY, {});
    return saved.mode === "live" ? "live" : "preview";
  }

  function log(message, data = {}) {
    const entry = {
      level: "info",
      message: String(message || ""),
      data,
      at: new Date().toISOString()
    };

    STATE.diagnostics.push(entry);
    trimDiagnostics();

    if (CONFIG.DEBUG) console.info("[FTN App]", message, data);
    return entry;
  }

  function logError(message, error) {
    const entry = {
      level: "error",
      message: String(message || ""),
      error: errorToPlain(error),
      at: new Date().toISOString()
    };

    STATE.diagnostics.push(entry);
    trimDiagnostics();

    console.error("[FTN App]", message, error);

    emit("app:error", entry);
    return entry;
  }

  function getDiagnostics() {
    return STATE.diagnostics.slice();
  }

  function trimDiagnostics() {
    if (STATE.diagnostics.length > 200) {
      STATE.diagnostics = STATE.diagnostics.slice(-200);
    }
  }

  function health() {
    const modules = getModuleStatus();
    const missing = Object.entries(modules)
      .filter(([, loaded]) => !loaded)
      .map(([name]) => name);

    return {
      ...getState(),
      healthy: missing.length === 0,
      missing
    };
  }

  function safeCall(label, fn) {
    try {
      if (typeof fn !== "function") return null;
      const result = fn();
      log(`Initialized ${label}`);
      return result;
    } catch (error) {
      logError(`${label} failed.`, error);
      return null;
    }
  }

  function notify(message, type = "info") {
    if (window.FTNNotifications?.notify) {
      return window.FTNNotifications.notify({ type, message });
    }

    if (window.FTNUI?.showToast) {
      return window.FTNUI.showToast(message, type);
    }

    if (type === "error") console.error(message);
    else if (type === "warning") console.warn(message);
    else console.log(message);
  }

  function emit(name, payload = {}) {
    if (window.FTNKernel?.emit) {
      window.FTNKernel.emit(name, payload);
    }

    emitDom(name, payload);
  }

  function emitDom(name, payload = {}) {
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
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

  function errorToPlain(error) {
    if (!error) return null;

    return {
      name: error.name || "Error",
      message: error.message || String(error),
      stack: error.stack || ""
    };
  }

  const api = Object.freeze({
    VERSION,

    boot,
    restart,
    shutdown,

    refresh,
    sync,

    getState,
    setMode,
    getMode,
    getActiveReports,
    getFounderProgress,
    openExternalUrl,
    health,

    promptInstall,
    dismissInstallPrompt,

    log,
    logError,
    getDiagnostics,
    discoverModules,
    getModuleStatus
  });

  window.FTNApp = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => boot(), { once: true });
  } else {
    boot();
  }
})();
