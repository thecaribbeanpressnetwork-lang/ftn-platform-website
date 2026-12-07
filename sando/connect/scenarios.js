/* ==========================================================
   FTN Platform — Sando Connect
   scenarios.js
   Version: 2.0.0 Preview
   Scenario selector controller for Demo / Preview Mode

   Vanilla JavaScript only.
   No imports. No frameworks.

   Purpose:
   - Track which demo scenario is active and persist that choice.
   - Drive the scenario picker UI (label, description, select control).
   - Delegate actual demonstration data generation to demo-engine.js,
     the single source of truth for Preview Mode data.

   This file intentionally does NOT generate reports, metrics, news, or
   executive brief content — demo-engine.js owns all of that.

   Exposes:
   window.FTNScenarios
========================================================== */

(function () {
  "use strict";

  const VERSION = "2.0.0-preview";
  const STORAGE_KEY = "ftn_active_preview_scenario_v1";
  const HISTORY_KEY = "ftn_preview_scenario_history_v1";

  const DEFAULT_SCENARIO_ID = "normal-week";

  const SCENARIO_IDS = Object.freeze([
    "normal-week",
    "heavy-rain",
    "community-cleanup",
    "infrastructure-push",
    "major-event",
    "civic-engagement"
  ]);

  const state = {
    activeScenarioId: DEFAULT_SCENARIO_ID,
    previousScenarioId: null,
    initialized: false,
    history: [],
    listeners: new Set(),
    lastGeneratedAt: null
  };

  const SCENARIOS = Object.freeze({
    "normal-week": {
      id: "normal-week",
      label: "Normal Week",
      shortLabel: "Normal",
      tone: "balanced",
      publicName: "Preview Week",
      description: "A balanced community reporting week across South and Central Trinidad communities."
    },
    "heavy-rain": {
      id: "heavy-rain",
      label: "Heavy Rain",
      shortLabel: "Rain",
      tone: "urgent",
      publicName: "Rainfall Watch Preview",
      description: "A weather-affected week with drainage, flooding, road surface, and water concerns increasing."
    },
    "community-cleanup": {
      id: "community-cleanup",
      label: "Community Cleanup",
      shortLabel: "Cleanup",
      tone: "positive",
      publicName: "Community Cleanup Preview",
      description: "A positive week with cleanup activity, appreciation posts, beautification, and sanitation progress."
    },
    "infrastructure-push": {
      id: "infrastructure-push",
      label: "Infrastructure Push",
      shortLabel: "Works",
      tone: "operational",
      publicName: "Infrastructure Works Preview",
      description: "A works-focused week with roads, lighting, drainage, and maintenance activity increasing."
    },
    "major-event": {
      id: "major-event",
      label: "Major Event",
      shortLabel: "Event",
      tone: "high-activity",
      publicName: "Major Event Preview",
      description: "A large event week with traffic, noise, public safety, sanitation, and crowd-related activity."
    },
    "civic-engagement": {
      id: "civic-engagement",
      label: "Civic Engagement",
      shortLabel: "Engagement",
      tone: "participation",
      publicName: "Community Participation Preview",
      description: "A high-participation week with suggestions, appreciation, confirmations, and community voice activity."
    }
  });

  function initScenarios(options = {}) {
    state.history = readJson(HISTORY_KEY, []);
    const stored = readStoredScenario();
    const requested = options.scenarioId || options.defaultScenario || stored || DEFAULT_SCENARIO_ID;
    setScenario(requested, { silent: true, reason: "init" });
    state.initialized = true;
    return getState();
  }

  function current() {
    return getScenario(state.activeScenarioId);
  }

  function currentId() {
    return state.activeScenarioId;
  }

  function getScenario(id) {
    return SCENARIOS[id] || SCENARIOS[DEFAULT_SCENARIO_ID];
  }

  function getScenarioList() {
    return SCENARIO_IDS.map((id) => ({ ...SCENARIOS[id] }));
  }

  function setScenario(id, options = {}) {
    const nextId = normalizeScenarioId(id);
    const previous = state.activeScenarioId;

    state.previousScenarioId = previous === nextId ? state.previousScenarioId : previous;
    state.activeScenarioId = nextId;
    state.lastGeneratedAt = new Date().toISOString();

    writeJson(STORAGE_KEY, nextId);
    recordHistory(nextId, options.reason || "set");

    if (!options.silent) {
      notify({
        type: "scenario:changed",
        scenario: getScenario(nextId),
        previousScenario: getScenario(previous),
        state: getState()
      });
    }

    syncKnownModules();
    return current();
  }

  function next() {
    const index = SCENARIO_IDS.indexOf(state.activeScenarioId);
    const nextIndex = index >= 0 ? (index + 1) % SCENARIO_IDS.length : 0;
    return setScenario(SCENARIO_IDS[nextIndex], { reason: "next" });
  }

  function previous() {
    const index = SCENARIO_IDS.indexOf(state.activeScenarioId);
    const prevIndex = index >= 0 ? (index - 1 + SCENARIO_IDS.length) % SCENARIO_IDS.length : 0;
    return setScenario(SCENARIO_IDS[prevIndex], { reason: "previous" });
  }

  function random() {
    const pool = SCENARIO_IDS.filter((id) => id !== state.activeScenarioId);
    const id = pool[Math.floor(Math.random() * pool.length)] || DEFAULT_SCENARIO_ID;
    return setScenario(id, { reason: "random" });
  }

  function reset() {
    return setScenario(DEFAULT_SCENARIO_ID, { reason: "reset" });
  }

  function getState() {
    return {
      version: VERSION,
      initialized: state.initialized,
      activeScenarioId: state.activeScenarioId,
      previousScenarioId: state.previousScenarioId,
      scenario: current(),
      history: [...state.history],
      lastGeneratedAt: state.lastGeneratedAt
    };
  }

  function subscribe(listener) {
    if (typeof listener !== "function") return function noop() {};
    state.listeners.add(listener);
    return function unsubscribe() {
      state.listeners.delete(listener);
    };
  }

  function notify(payload) {
    state.listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch (error) {
        console.warn("FTN scenario listener failed.", error);
      }
    });

    try {
      window.dispatchEvent(new CustomEvent("ftn:scenario", { detail: payload }));
    } catch {
      // CustomEvent may fail in old browsers. Ignore safely.
    }
  }

  function normalizeScenarioId(id) {
    const text = String(id || "").trim().toLowerCase();
    if (SCENARIOS[text]) return text;

    const slug = text
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (SCENARIOS[slug]) return slug;

    const match = SCENARIO_IDS.find((scenarioId) => {
      const scenario = SCENARIOS[scenarioId];
      return scenario.label.toLowerCase() === text || scenario.shortLabel.toLowerCase() === text;
    });

    return match || DEFAULT_SCENARIO_ID;
  }

  function bindScenarioControls(root = document) {
    const selects = root.querySelectorAll("#scenarioSelect, [data-scenario-select]");
    selects.forEach((select) => {
      if (select.dataset.ftnScenarioBound === "true") return;
      select.dataset.ftnScenarioBound = "true";
      hydrateScenarioSelect(select);
      select.value = state.activeScenarioId;
      select.addEventListener("change", () => setScenario(select.value, { reason: "control" }));
    });

    root.querySelectorAll("[data-scenario-set]").forEach((button) => {
      if (button.dataset.ftnScenarioBound === "true") return;
      button.dataset.ftnScenarioBound = "true";
      button.addEventListener("click", () => setScenario(button.getAttribute("data-scenario-set"), { reason: "button" }));
    });

    root.querySelectorAll("[data-scenario-next]").forEach((button) => {
      if (button.dataset.ftnScenarioBound === "true") return;
      button.dataset.ftnScenarioBound = "true";
      button.addEventListener("click", () => next());
    });

    root.querySelectorAll("[data-scenario-random]").forEach((button) => {
      if (button.dataset.ftnScenarioBound === "true") return;
      button.dataset.ftnScenarioBound = "true";
      button.addEventListener("click", () => random());
    });
  }

  function hydrateScenarioSelect(select) {
    if (!select || select.options.length) return;
    getScenarioList().forEach((scenario) => {
      const option = document.createElement("option");
      option.value = scenario.id;
      option.textContent = scenario.label;
      select.appendChild(option);
    });
  }

  function syncKnownModules() {
    const scenario = current();

    document.documentElement.dataset.ftnScenario = scenario.id;
    document.documentElement.dataset.ftnScenarioTone = scenario.tone;

    document.querySelectorAll("[data-scenario-label]").forEach((el) => {
      el.textContent = scenario.label;
    });

    document.querySelectorAll("[data-scenario-description]").forEach((el) => {
      el.textContent = scenario.description;
    });

    document.querySelectorAll("#scenarioSelect, [data-scenario-select]").forEach((select) => {
      if (select.value !== scenario.id) select.value = scenario.id;
    });

    if (window.FTNNewswire?.setScenario) {
      safeCall(() => window.FTNNewswire.setScenario(scenario.id));
    }

    if (window.FTNDemoEngine?.setScenario) {
      safeCall(() => window.FTNDemoEngine.setScenario(scenario.id));
    }
  }

  function recordHistory(id, reason) {
    const entry = {
      id,
      label: getScenario(id).label,
      reason,
      at: new Date().toISOString()
    };

    state.history = [entry, ...state.history].slice(0, 40);
    writeJson(HISTORY_KEY, state.history);
  }

  function readStoredScenario() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      console.warn("FTN scenario storage failed.", error);
    }
  }

  function safeCall(fn) {
    try {
      fn();
    } catch (error) {
      console.warn("FTN scenario sync failed.", error);
    }
  }

  const api = Object.freeze({
    VERSION,
    STORAGE_KEY,
    DEFAULT_SCENARIO_ID,
    SCENARIO_IDS,
    init: initScenarios,
    start: initScenarios,
    current,
    currentId,
    getScenario,
    getScenarioList,
    set: setScenario,
    setScenario,
    next,
    previous,
    random,
    reset,
    getState,
    subscribe,
    bindScenarioControls,
    hydrateScenarioSelect,
    normalizeScenarioId
  });

  window.FTNScenarios = api;

  document.addEventListener("DOMContentLoaded", () => {
    initScenarios({ defaultScenario: DEFAULT_SCENARIO_ID });
    bindScenarioControls(document);
  });
})();
