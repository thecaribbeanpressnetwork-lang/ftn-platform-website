/* ==========================================================
   FTN Platform — Sando Connect
   kernel.js
   Version: 1.0.0 Preview Kernel
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Central application kernel / event bus for FTN Platform
   - Registers feature modules without tight coupling
   - Stores shared app state
   - Coordinates Preview, Live, Scenario, Founder, Newswire, Dashboard,
     Reports, Share, UI and future modules
   - Provides timers, lifecycle hooks, and safe diagnostics

   Browser Global:
   - window.FTNKernel

   Compatibility:
   - Works with browser-global modules
   - Works with ES module style files if they also attach themselves later
   - Safe to load before or after other modules
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.1-live-kernel";
  const STORAGE_KEY = "ftn_kernel_state_v1";
  const LOG_PREFIX = "[FTN Kernel]";

  const DEFAULT_STATE = Object.freeze({
    appName: "Sando Connect",
    productName: "Sando Connect",
    mode: "live",
    previousMode: null,
    scenario: "normal-week",
    launchDate: "2026-08-31T00:00:00-04:00",
    launchStatus: "live",
    founder: null,
    community: "",
    language: "en",
    theme: "dark",
    online: typeof navigator !== "undefined" ? navigator.onLine : true,
    booted: false,
    bootedAt: null,
    updatedAt: null
  });

  const KernelState = {
    state: loadState(),
    modules: new Map(),
    listeners: new Map(),
    onceListeners: new Map(),
    timers: new Map(),
    bootQueue: [],
    diagnostics: [],
    booted: false,
    shuttingDown: false
  };

  /* ========================================================
     01. PUBLIC LIFECYCLE
  ======================================================== */

  async function boot(options = {}) {
    if (KernelState.booted) {
      emit("kernel:alreadyBooted", { state: getState() });
      return getKernelSnapshot();
    }

    KernelState.shuttingDown = false;

    setState({
      booted: true,
      bootedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...(options.state || {})
    }, { silent: true });

    bindSystemEvents();
    emit("kernel:booting", { version: VERSION, options });

    await initializeRegisteredModules(options);

    wireDemoSimulationBridge();

    if (getState("mode") === "preview") {
      callIfExists("demo", ["startSimulation"]);
    }

    KernelState.booted = true;

    emit("kernel:ready", {
      version: VERSION,
      state: getState(),
      modules: listModules()
    });

    return getKernelSnapshot();
  }

  async function shutdown(reason = "manual") {
    if (KernelState.shuttingDown) return getKernelSnapshot();

    KernelState.shuttingDown = true;
    emit("kernel:shutdownStarted", { reason });

    stopAllTimers();

    const modules = Array.from(KernelState.modules.entries()).reverse();

    for (const [name, record] of modules) {
      try {
        if (typeof record.instance?.shutdown === "function") {
          await record.instance.shutdown({ reason, kernel: api });
        } else if (typeof record.instance?.destroy === "function") {
          await record.instance.destroy({ reason, kernel: api });
        }
        record.status = "stopped";
      } catch (error) {
        logError(`Module shutdown failed: ${name}`, error);
      }
    }

    KernelState.booted = false;
    setState({ booted: false, updatedAt: new Date().toISOString() }, { silent: true });

    emit("kernel:shutdownComplete", { reason });
    return getKernelSnapshot();
  }

  async function restart(options = {}) {
    await shutdown("restart");
    return boot(options);
  }

  function ready(callback) {
    if (typeof callback !== "function") return Promise.resolve(getKernelSnapshot());

    if (KernelState.booted) {
      queueMicrotask(() => callback(getKernelSnapshot()));
      return () => {};
    }

    return once("kernel:ready", callback);
  }

  /* ========================================================
     02. MODULE REGISTRY
  ======================================================== */

  function register(nameOrModule, maybeModule, options = {}) {
    const normalized = normalizeRegistration(nameOrModule, maybeModule, options);
    const name = normalized.name;

    if (!name) {
      throw new Error("FTN Kernel register() requires a module name.");
    }

    const existing = KernelState.modules.get(name);

    const record = {
      name,
      instance: normalized.module,
      options: normalized.options,
      status: existing?.status || "registered",
      registeredAt: existing?.registeredAt || new Date().toISOString(),
      initializedAt: existing?.initializedAt || null,
      dependencies: Array.isArray(normalized.options.dependencies)
        ? normalized.options.dependencies.slice()
        : [],
      meta: normalized.options.meta || {},
      errors: []
    };

    KernelState.modules.set(name, record);

    emit("kernel:moduleRegistered", {
      name,
      status: record.status,
      dependencies: record.dependencies
    });

    if (KernelState.booted && normalized.options.autoInit !== false) {
      initModule(name).catch((error) => logError(`Auto-init failed for module ${name}`, error));
    }

    return record;
  }

  function unregister(name) {
    const key = String(name || "").trim();
    const record = KernelState.modules.get(key);

    if (!record) return false;

    try {
      if (typeof record.instance?.shutdown === "function") {
        record.instance.shutdown({ reason: "unregister", kernel: api });
      } else if (typeof record.instance?.destroy === "function") {
        record.instance.destroy({ reason: "unregister", kernel: api });
      }
    } catch (error) {
      logError(`Module unregister shutdown failed: ${key}`, error);
    }

    KernelState.modules.delete(key);
    emit("kernel:moduleUnregistered", { name: key });
    return true;
  }

  function getModule(name) {
    return KernelState.modules.get(String(name || "").trim())?.instance || null;
  }

  function getModuleRecord(name) {
    const record = KernelState.modules.get(String(name || "").trim());
    return record ? cloneModuleRecord(record) : null;
  }

  function listModules() {
    return Array.from(KernelState.modules.values()).map(cloneModuleRecord);
  }

  async function initModule(name) {
    const key = String(name || "").trim();
    const record = KernelState.modules.get(key);

    if (!record) throw new Error(`FTN Kernel cannot initialize missing module: ${key}`);
    if (record.status === "ready") return record;

    const missing = record.dependencies.filter((dependency) => !KernelState.modules.has(dependency));
    if (missing.length) {
      record.status = "waiting";
      emit("kernel:moduleWaiting", { name: key, missing });
      return record;
    }

    record.status = "initializing";
    emit("kernel:moduleInitializing", { name: key });

    try {
      if (typeof record.instance?.init === "function") {
        await record.instance.init({ kernel: api, state: getState(), options: record.options });
      } else if (typeof record.instance?.boot === "function") {
        await record.instance.boot({ kernel: api, state: getState(), options: record.options });
      } else if (typeof record.instance === "function") {
        await record.instance({ kernel: api, state: getState(), options: record.options });
      }

      record.status = "ready";
      record.initializedAt = new Date().toISOString();

      emit("kernel:moduleReady", { name: key });
      return record;
    } catch (error) {
      record.status = "error";
      record.errors.push(errorToPlain(error));
      logError(`Module init failed: ${key}`, error);
      emit("kernel:moduleError", { name: key, error: errorToPlain(error) });
      return record;
    }
  }

  async function initializeRegisteredModules(options = {}) {
    const names = Array.from(KernelState.modules.keys());

    for (const name of names) {
      const record = KernelState.modules.get(name);
      if (!record || record.options.autoInit === false) continue;
      await initModule(name);
    }

    // second pass for modules that were waiting on dependencies
    for (const name of names) {
      const record = KernelState.modules.get(name);
      if (record?.status === "waiting") await initModule(name);
    }

    if (Array.isArray(options.modules)) {
      options.modules.forEach((item) => {
        if (item?.name && item?.module) register(item.name, item.module, item.options || {});
      });
    }
  }

  function normalizeRegistration(nameOrModule, maybeModule, options) {
    if (typeof nameOrModule === "string") {
      return {
        name: nameOrModule.trim(),
        module: maybeModule || {},
        options: options || {}
      };
    }

    const module = nameOrModule || {};
    const name =
      module.name ||
      module.moduleName ||
      module.id ||
      options.name ||
      maybeModule?.name ||
      "";

    return {
      name: String(name).trim(),
      module,
      options: maybeModule && typeof maybeModule === "object" && !maybeModule.init && !maybeModule.boot
        ? maybeModule
        : options || {}
    };
  }

  /* ========================================================
     03. EVENTS
  ======================================================== */

  function emit(eventName, payload = {}) {
    const event = String(eventName || "").trim();
    if (!event) return false;

    const envelope = {
      event,
      payload,
      state: getState(),
      timestamp: new Date().toISOString(),
      kernel: api
    };

    const regular = KernelState.listeners.get(event) || new Set();
    const onceSet = KernelState.onceListeners.get(event) || new Set();
    const wildcard = KernelState.listeners.get("*") || new Set();

    [...regular, ...onceSet, ...wildcard].forEach((handler) => {
      try {
        handler(envelope);
      } catch (error) {
        logError(`Event handler failed for ${event}`, error);
      }
    });

    if (onceSet.size) {
      KernelState.onceListeners.delete(event);
    }

    return true;
  }

  function listen(eventName, handler) {
    return addListener(KernelState.listeners, eventName, handler);
  }

  function on(eventName, handler) {
    return listen(eventName, handler);
  }

  function once(eventName, handler) {
    return addListener(KernelState.onceListeners, eventName, handler);
  }

  function remove(eventName, handler) {
    const event = String(eventName || "").trim();
    if (!event || typeof handler !== "function") return false;

    const regular = KernelState.listeners.get(event);
    const onceSet = KernelState.onceListeners.get(event);

    regular?.delete(handler);
    onceSet?.delete(handler);

    return true;
  }

  function off(eventName, handler) {
    return remove(eventName, handler);
  }

  function addListener(store, eventName, handler) {
    const event = String(eventName || "").trim();

    if (!event || typeof handler !== "function") {
      throw new Error("FTN Kernel listen() requires an event name and handler function.");
    }

    if (!store.has(event)) store.set(event, new Set());
    store.get(event).add(handler);

    return () => {
      store.get(event)?.delete(handler);
    };
  }

  /* ========================================================
     04. STATE
  ======================================================== */

  function getState(path) {
    const current = clone(KernelState.state);
    if (!path) return current;

    return String(path)
      .split(".")
      .filter(Boolean)
      .reduce((value, key) => value?.[key], current);
  }

  function setState(partial, options = {}) {
    if (!partial || typeof partial !== "object") return getState();

    const previous = clone(KernelState.state);
    KernelState.state = deepMerge(KernelState.state, {
      ...partial,
      updatedAt: partial.updatedAt || new Date().toISOString()
    });

    if (options.persist !== false) persistState();

    if (!options.silent) {
      emit("kernel:stateChanged", {
        previous,
        current: getState(),
        patch: clone(partial)
      });
    }

    return getState();
  }

  function replaceState(nextState = {}, options = {}) {
    const previous = clone(KernelState.state);
    KernelState.state = deepMerge(DEFAULT_STATE, nextState);

    if (options.persist !== false) persistState();

    if (!options.silent) {
      emit("kernel:stateReplaced", {
        previous,
        current: getState()
      });
    }

    return getState();
  }

  function resetState(options = {}) {
    localStorageSafeRemove(STORAGE_KEY);
    return replaceState(DEFAULT_STATE, options);
  }

  function setMode(mode, meta = {}) {
    const nextMode = String(mode || "preview").toLowerCase() === "live" ? "live" : "preview";
    const previousMode = KernelState.state.mode;

    setState({
      mode: nextMode,
      previousMode
    });

    emit("mode:changed", {
      mode: nextMode,
      previousMode,
      meta
    });

    return nextMode;
  }

  function setScenario(scenario, meta = {}) {
    const normalized = String(scenario || "normal-week").trim() || "normal-week";
    const previousScenario = KernelState.state.scenario;

    setState({ scenario: normalized });

    emit("scenario:changed", {
      scenario: normalized,
      previousScenario,
      meta
    });

    return normalized;
  }

  function setFounder(founder, meta = {}) {
    setState({ founder: founder || null });

    emit("founder:changed", {
      founder: clone(founder),
      meta
    });

    if (founder) {
      emit("founder:registered", { founder: clone(founder), meta });
    }

    return getState("founder");
  }

  function setCommunity(community, meta = {}) {
    const value = String(community || "").trim();
    setState({ community: value });
    emit("community:changed", { community: value, meta });
    return value;
  }

  /* ========================================================
     05. TIMERS / SCHEDULER
  ======================================================== */

  function startTimer(name, callback, intervalMs, options = {}) {
    const key = String(name || "").trim();
    const interval = Number(intervalMs || 0);

    if (!key || typeof callback !== "function" || interval <= 0) {
      throw new Error("FTN Kernel startTimer() requires name, callback and intervalMs.");
    }

    stopTimer(key);

    const run = () => {
      try {
        callback({ kernel: api, state: getState(), timer: key });
      } catch (error) {
        logError(`Timer failed: ${key}`, error);
        emit("kernel:timerError", { name: key, error: errorToPlain(error) });
      }
    };

    const id = setInterval(run, interval);

    const record = {
      name: key,
      id,
      intervalMs: interval,
      startedAt: new Date().toISOString(),
      runImmediately: Boolean(options.runImmediately)
    };

    KernelState.timers.set(key, record);

    if (options.runImmediately) run();

    emit("kernel:timerStarted", {
      name: key,
      intervalMs: interval
    });

    return record;
  }

  function stopTimer(name) {
    const key = String(name || "").trim();
    const record = KernelState.timers.get(key);

    if (!record) return false;

    clearInterval(record.id);
    KernelState.timers.delete(key);

    emit("kernel:timerStopped", { name: key });
    return true;
  }

  function stopAllTimers() {
    Array.from(KernelState.timers.keys()).forEach(stopTimer);
  }

  function listTimers() {
    return Array.from(KernelState.timers.values()).map((timer) => ({
      name: timer.name,
      intervalMs: timer.intervalMs,
      startedAt: timer.startedAt,
      runImmediately: timer.runImmediately
    }));
  }

  /* ========================================================
     06. MODULE DISCOVERY / SOFT AUTO-WIRE
  ======================================================== */

  function autoRegisterGlobals() {
    const candidates = [
      ["preview", "FTNPreview"],
      ["founders", "FTNFounders"],
      ["founders", "Founders"],
      ["newswire", "FTNNewswire"],
      ["scenarios", "FTNScenarios"],
      ["share", "FTNShare"],
      ["dashboard", "FTNDashboard"],
      ["reports", "FTNReports"],
      ["ui", "FTNUI"],
      ["demo", "FTNDemoEngine"]
    ];

    candidates.forEach(([name, globalName]) => {
      if (KernelState.modules.has(name)) return;
      const module = window[globalName];
      if (module) {
        try {
          register(name, module, { autoInit: false, meta: { globalName } });
        } catch (error) {
          logError(`Auto-register failed for ${globalName}`, error);
        }
      }
    });

    return listModules();
  }

  function wireDemoSimulationBridge() {
    if (wireDemoSimulationBridge.bound) return;
    if (!window.FTNDemoEngine?.onSimulationEvent) return;
    wireDemoSimulationBridge.bound = true;

    window.FTNDemoEngine.onSimulationEvent(() => {
      if (getState("mode") !== "preview") return;
      emit("reports:updated", { reports: window.FTNDemoEngine.getReports() });
    });
  }

  function wireCommonEvents() {
    if (wireCommonEvents.bound) return;
    wireCommonEvents.bound = true;

    listen("mode:changed", ({ payload }) => {
      callIfExists("preview", ["setMode", "updateMode"], payload.mode);
      callIfExists("newswire", ["setMode", "updateMode"], payload.mode);
      callIfExists("dashboard", ["refreshDashboard", "renderDashboard"]);

      if (payload.mode === "preview") {
        callIfExists("demo", ["startSimulation"]);
      } else {
        callIfExists("demo", ["stopSimulation"]);
      }
    });

    listen("scenario:changed", ({ payload }) => {
      callIfExists("scenarios", ["set", "setScenario"], payload.scenario);
      callIfExists("newswire", ["setScenario", "updateScenario"], payload.scenario);
      callIfExists("demo", ["setScenario", "generateScenario"], payload.scenario);
      callIfExists("dashboard", ["refreshDashboard", "renderDashboard"]);
    });

    listen("founder:registered", ({ payload }) => {
      callIfExists("preview", ["setFounder", "updateFounder"], payload.founder);
      callIfExists("newswire", ["push", "addHeadline"], {
        type: "founder",
        text: `New Founding Member registered: ${payload.founder?.founderNumber || "Community member"}.`
      });
    });

    listen("reports:updated", ({ payload }) => {
      callIfExists("dashboard", ["setDashboardIssues", "refreshDashboard"], payload.reports || []);
      callIfExists("newswire", ["updateReports", "refresh"], payload.reports || []);
    });

    listen("report:created", ({ payload }) => {
      callIfExists("dashboard", ["addDashboardIssue"], payload.report);
      callIfExists("newswire", ["pushReport", "addReportHeadline"], payload.report);
    });

    emit("kernel:commonEventsWired", {});
  }

  function callIfExists(moduleName, methodNames, ...args) {
    const module = getModule(moduleName);
    if (!module) return false;

    const methods = Array.isArray(methodNames) ? methodNames : [methodNames];

    for (const method of methods) {
      if (typeof module[method] === "function") {
        try {
          module[method](...args);
          return true;
        } catch (error) {
          logError(`Module method failed: ${moduleName}.${method}`, error);
          return false;
        }
      }
    }

    return false;
  }

  /* ========================================================
     07. SYSTEM EVENTS
  ======================================================== */

  function bindSystemEvents() {
    if (bindSystemEvents.bound) return;
    bindSystemEvents.bound = true;

    window.addEventListener("online", () => {
      setState({ online: true });
      emit("system:online", {});
    });

    window.addEventListener("offline", () => {
      setState({ online: false });
      emit("system:offline", {});
    });

    document.addEventListener("visibilitychange", () => {
      emit("system:visibilityChanged", {
        hidden: document.hidden,
        visibilityState: document.visibilityState
      });
    });

    window.addEventListener("error", (event) => {
      logError("Runtime error", event.error || event.message);
      emit("system:error", {
        message: event.message,
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno
      });
    });

    window.addEventListener("unhandledrejection", (event) => {
      logError("Unhandled promise rejection", event.reason);
      emit("system:unhandledRejection", {
        reason: errorToPlain(event.reason)
      });
    });
  }

  /* ========================================================
     08. DIAGNOSTICS
  ======================================================== */

  function log(message, data) {
    const entry = {
      level: "info",
      message: String(message || ""),
      data: clone(data),
      at: new Date().toISOString()
    };

    KernelState.diagnostics.push(entry);
    trimDiagnostics();

    if (KernelState.state.debug) {
      console.info(LOG_PREFIX, message, data || "");
    }

    return entry;
  }

  function logError(message, error) {
    const entry = {
      level: "error",
      message: String(message || ""),
      error: errorToPlain(error),
      at: new Date().toISOString()
    };

    KernelState.diagnostics.push(entry);
    trimDiagnostics();
    console.error(LOG_PREFIX, message, error);

    return entry;
  }

  function getDiagnostics() {
    return KernelState.diagnostics.slice();
  }

  function clearDiagnostics() {
    KernelState.diagnostics = [];
  }

  function trimDiagnostics() {
    const max = 200;
    if (KernelState.diagnostics.length > max) {
      KernelState.diagnostics = KernelState.diagnostics.slice(-max);
    }
  }

  function getKernelSnapshot() {
    return {
      version: VERSION,
      state: getState(),
      booted: KernelState.booted,
      modules: listModules(),
      timers: listTimers(),
      diagnostics: getDiagnostics()
    };
  }

  /* ========================================================
     09. STORAGE + HELPERS
  ======================================================== */

  function loadState() {
    const saved = localStorageSafeRead(STORAGE_KEY, null);
    return deepMerge(DEFAULT_STATE, saved || {});
  }

  function persistState() {
    localStorageSafeWrite(STORAGE_KEY, KernelState.state);
  }

  function localStorageSafeRead(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }

  function localStorageSafeWrite(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(LOG_PREFIX, "State persistence failed.", error);
      return false;
    }
  }

  function localStorageSafeRemove(key) {
    try {
      localStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  }

  function deepMerge(base, patch) {
    const output = Array.isArray(base) ? base.slice() : { ...(base || {}) };

    Object.keys(patch || {}).forEach((key) => {
      const value = patch[key];

      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date)
      ) {
        output[key] = deepMerge(output[key] || {}, value);
      } else {
        output[key] = value;
      }
    });

    return output;
  }

  function clone(value) {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return value;
    }
  }

  function cloneModuleRecord(record) {
    return {
      name: record.name,
      status: record.status,
      registeredAt: record.registeredAt,
      initializedAt: record.initializedAt,
      dependencies: record.dependencies.slice(),
      meta: clone(record.meta),
      errors: clone(record.errors)
    };
  }

  function errorToPlain(error) {
    if (!error) return null;

    return {
      name: error.name || "Error",
      message: error.message || String(error),
      stack: error.stack || ""
    };
  }

  /* ========================================================
     10. API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    boot,
    shutdown,
    restart,
    ready,

    register,
    unregister,
    getModule,
    getModuleRecord,
    listModules,
    initModule,
    autoRegisterGlobals,
    wireCommonEvents,

    emit,
    listen,
    on,
    once,
    remove,
    off,

    getState,
    setState,
    replaceState,
    resetState,
    setMode,
    setScenario,
    setFounder,
    setCommunity,

    startTimer,
    stopTimer,
    stopAllTimers,
    listTimers,

    callIfExists,

    log,
    logError,
    getDiagnostics,
    clearDiagnostics,
    snapshot: getKernelSnapshot
  });

  window.FTNKernel = api;

  // Soft auto-registration after load. This is intentionally delayed so
  // modules loaded before kernel and modules loaded immediately after kernel
  // both have a chance to attach browser globals.
  queueMicrotask(() => {
    try {
      autoRegisterGlobals();
      wireCommonEvents();
      emit("kernel:loaded", { version: VERSION });
    } catch (error) {
      logError("Kernel post-load setup failed.", error);
    }
  });
})();
