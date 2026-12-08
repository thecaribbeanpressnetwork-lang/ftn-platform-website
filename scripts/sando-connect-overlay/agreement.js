/* ==========================================================
   FTN Platform — Sando Connect
   agreement.js
   Version: 1.0.0

   Purpose:
   - First Launch Agreement gate (Google Play release requirement).
   - Blocks interaction with the app until the citizen confirms age,
     Privacy Policy, Terms of Use, non-emergency understanding, and
     good-faith use.
   - Shown only on first launch, or again if AGREEMENT_VERSION below
     changes (e.g. the policy text materially changes).
   - Runs independently of app.js's boot sequence -- the overlay
     markup ships `hidden` by default in index.html, so a slow or
     failed FTNApp boot never blocks the gate itself from appearing.

   Browser Global:
   - window.FTNAgreement
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.1.0"; // 1.1.0: compact gate + Agree to all (policy text and AGREEMENT_VERSION unchanged)
  const AGREEMENT_VERSION = "1.0";
  const STORAGE_KEY = "ftn_agreement_v1";

  const CHECK_IDS = [
    "agreeAge",
    "agreePrivacy",
    "agreeTerms",
    "agreeNotEmergency",
    "agreeHonest"
  ];

  const STATE = { els: {} };

  function init() {
    cacheElements();
    if (!STATE.els.gate) return api;

    bindCloseButton();

    if (hasCurrentAgreement()) {
      release();
      return api;
    }

    show();
    bindForm();
    return api;
  }

  function cacheElements() {
    STATE.els = {
      gate: document.getElementById("agreementGate"),
      form: document.getElementById("agreementForm"),
      error: document.getElementById("agreementError"),
      all: document.getElementById("agreeAll"),
      details: document.querySelector("#agreementGate .agreement-gate__details"),
      closeBtn: document.getElementById("agreementCloseBtn"),
      checks: CHECK_IDS.map((id) => document.getElementById(id)).filter(Boolean)
    };
  }

  function hasCurrentAgreement() {
    const record = readJson(STORAGE_KEY, null);
    return Boolean(record && record.accepted && record.agreementVersion === AGREEMENT_VERSION);
  }

  function show() {
    const gate = STATE.els.gate;
    if (!gate) return;
    gate.hidden = false;
    gate.setAttribute("aria-hidden", "false");
    document.body?.classList?.add("ftn-agreement-pending");
  }

  function release() {
    const gate = STATE.els.gate;
    if (gate) {
      gate.hidden = true;
      gate.setAttribute("aria-hidden", "true");
    }
    document.body?.classList?.remove("ftn-agreement-pending");
  }

  function bindCloseButton() {
    const btn = STATE.els.closeBtn;
    if (!btn || btn.dataset.ftnAgreementCloseBound === "true") return;
    btn.dataset.ftnAgreementCloseBound = "true";
    btn.addEventListener("click", closePolicy);
  }

  // Reopens the same Privacy Policy / Terms text shown at first launch, for
  // a citizen who already accepted it and just wants to re-read it later
  // (drawer's "Privacy Policy & Terms" link) -- read-only, no acceptance
  // form, never touches the stored agreement record.
  function showPolicy() {
    const gate = STATE.els.gate;
    if (!gate) return;
    gate.classList.add("is-readonly");
    if (STATE.els.details) STATE.els.details.open = true;
    gate.hidden = false;
    gate.setAttribute("aria-hidden", "false");
    document.body?.classList?.add("ftn-agreement-pending");
  }

  function closePolicy() {
    const gate = STATE.els.gate;
    if (gate) gate.classList.remove("is-readonly");
    if (STATE.els.details) STATE.els.details.open = false;
    release();
  }

  function bindForm() {
    const form = STATE.els.form;
    if (!form || form.dataset.ftnAgreementBound === "true") return;
    form.dataset.ftnAgreementBound = "true";

    // "Agree to all" only ticks the five REQUIRED agreements. It never touches
    // anything optional (there are no optional data-collection or marketing
    // consents in this build) and it stays unticked until the visitor acts.
    const all = STATE.els.all;
    if (all) {
      all.addEventListener("change", () => {
        STATE.usedAgreeAll = true;
        STATE.els.checks.forEach((input) => { input.checked = all.checked; });
        if (all.checked && STATE.els.error) STATE.els.error.hidden = true;
      });
      STATE.els.checks.forEach((input) => {
        input.addEventListener("change", () => {
          all.checked = STATE.els.checks.every((box) => box.checked);
          if (all.checked && STATE.els.error) STATE.els.error.hidden = true;
        });
      });
    }

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const allChecked = STATE.els.checks.length === CHECK_IDS.length &&
        STATE.els.checks.every((input) => input.checked);

      if (!allChecked) {
        if (STATE.els.error) STATE.els.error.hidden = false;
        STATE.els.checks.find((input) => !input.checked)?.focus();
        return;
      }

      if (STATE.els.error) STATE.els.error.hidden = true;
      accept();
    });
  }

  function accept() {
    const record = {
      accepted: true,
      agreementVersion: AGREEMENT_VERSION,
      appVersion: window.FTN_CONFIG?.VERSION || document.documentElement.dataset.ftnAppVersion || "unknown",
      buildNumber: window.FTNDevMode?.BUILD_NUMBER || "unknown",
      acceptedAt: new Date().toISOString(),
      consents: CHECK_IDS.reduce((acc, id) => {
        acc[id] = Boolean(document.getElementById(id)?.checked);
        return acc;
      }, {}),
      method: STATE.usedAgreeAll ? "agree-all" : "individual",
      optionalConsents: {} // none offered; nothing optional is ever pre-selected
    };

    writeJson(STORAGE_KEY, record);
    release();

    document.dispatchEvent(new CustomEvent("agreement:accepted", { detail: record }));
  }

  function reset() {
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* storage unavailable */ }
  }

  function getRecord() {
    return readJson(STORAGE_KEY, null);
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
    AGREEMENT_VERSION,
    init,
    getRecord,
    reset,
    showPolicy,
    closePolicy
  });

  window.FTNAgreement = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init(), { once: true });
  } else {
    init();
  }
})();
