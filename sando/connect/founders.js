/* ==========================================================
   FTN Platform — Sando Connect
   founders.js
   Version: 1.1.0 Canonical Founder Registration

   Purpose:
   - Single source of truth for Founding Member registration, storage,
     and the public founder count/progress used across the app.
   - Previously, preview.js independently built and wrote its own founder
     record to this exact same storage key with an incompatible shape
     (no `level`, different `founderNumber` typing, no formatted display
     number) -- whichever module's register() ran last silently
     overwrote the other's fields. preview.js's registerFounder() now
     delegates here instead of writing its own record; this file no
     longer has any competing writer. See preview.js's registerFounder()
     for the delegation.
   - The record shape below is a superset of both modules' historical
     shapes (nothing removed, only added) so a record written by either
     the old founders.js path or the old preview.js path keeps working
     with every current reader (certificate.js needs `displayNumber`/
     `joinedAt`; dashboard.js/launch.js need `progress()`'s count/target;
     preview.js's own UI needs `firstName`/`community`/`email`/`phone`).
     normalizeFounderRecord() backfills any field an old-shape record is
     missing on read, so existing founder data is never lost or blanked
     out by this change.

   Browser Global:
   - window.FTNFounders (also window.Founders, unchanged)
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.2.0-server-backed-founder";

  const STORAGE_KEY = "ftn_founder_profile";
  const SEED_KEY = "ftn_founder_seed";
  const PROGRESS_KEY = "ftn_founder_progress";
  const REGISTRATION_KEY = "ftn_founder_registration_key";

  // Demo and Live must never share a founder record or founder count --
  // this used to be a single unnamespaced bucket, so registering as a
  // Founding Member in Demo Mode (out of curiosity) persisted unchanged
  // into Live Mode as if it were a real registration. Same
  // namespacedKey()/mode-detection pattern reports.js already uses for
  // every other citizen record (ftn_demo_*/ftn_live_* based on the
  // CURRENT mode at call time, not one cached at module load).
  function getMode() {
    return window.FTNKernel?.getState?.("mode") ||
      window.FTNApp?.getMode?.() ||
      (window.FTNLaunch?.getStatus?.()?.isLive ? "live" : "preview");
  }

  function namespacedKey(baseKey) {
    const mode = getMode() === "live" ? "live" : "demo";
    return baseKey.replace(/^ftn_/, `ftn_${mode}_`);
  }

  // Numbers 1-9 are reserved for administration and are never assigned to
  // a public registrant -- the first real Founding Member is #00000010.
  // Mirrors config.js's FOUNDING_PATRIOT_START, which preview.js also
  // reads -- both modules have always agreed on this number, only the
  // record shape diverged.
  const RESERVED_FOUNDER_SEED = Number(window.FTN_CONFIG?.FOUNDING_PATRIOT_START ?? 9);
  const TARGET_FOUNDERS = Number(window.FTN_CONFIG?.FOUNDING_PATRIOT_TARGET ?? 100000);

  const DEFAULT_STATE = {
    id: null,
    founderNumber: null,
    founderNumberValue: null,
    displayNumber: null,
    registeredAt: null,
    joinedAt: null,
    firstName: "",
    community: "",
    email: "",
    phone: "",
    level: "Founding Member",
    launchDate: null,
    campaign: "Founding Members",
    source: "Sando Connect"
  };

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

  function createId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `founder-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  // Backfills whichever fields a pre-existing record (written by either
  // module's old, incompatible shape) is missing -- so a citizen who
  // registered before this fix keeps working with every current reader
  // instead of silently losing their certificate/display number.
  function normalizeFounderRecord(record) {
    if (!record) return null;

    const founderNumberValue = Number(
      record.founderNumberValue ??
      (typeof record.founderNumber === "number" ? record.founderNumber : null) ??
      (typeof record.founderNumber === "string" ? record.founderNumber.replace(/\D/g, "") : null)
    ) || null;

    const founderNumber = record.founderNumber && typeof record.founderNumber === "string" && record.founderNumber.startsWith("#")
      ? record.founderNumber
      : founderNumberValue
        ? "#" + String(founderNumberValue).padStart(8, "0")
        : record.founderNumber || null;

    const registeredAt = record.registeredAt || record.joinedAt || null;

    return {
      ...DEFAULT_STATE,
      ...record,
      id: record.id || createId(),
      founderNumber,
      founderNumberValue,
      displayNumber: record.displayNumber || (founderNumber ? `Founding Member ${founderNumber}` : null),
      registeredAt,
      joinedAt: record.joinedAt || registeredAt,
      launchDate: record.launchDate || window.FTN_CONFIG?.launchDateLabel || null
    };
  }

  async function register(data = {}) {
    const existing = current();
    if (existing?.founderNumberValue) return existing;

    const supabase = window.FTN_CONFIG?.SUPABASE || {};
    if (!supabase.enabled || !supabase.url || !supabase.anonKey) {
      throw new Error("Founder registration is temporarily unavailable. Please try again shortly.");
    }

    const registrationKey = readRegistrationKey();
    const response = await fetch(`${supabase.url}/rest/v1/rpc/register_founder`, {
      method: "POST",
      headers: {
        "apikey": supabase.anonKey,
        "Authorization": `Bearer ${supabase.anonKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        p_first_name: String(data.firstName || "").trim(),
        p_community: String(data.community || "").trim(),
        p_email: String(data.email || "").trim(),
        p_phone: String(data.phone || "").trim(),
        p_registration_key: registrationKey
      })
    });
    if (!response.ok) {
      throw new Error("Founder registration could not be confirmed. No number was issued.");
    }
    const rows = await response.json();
    const allocation = Array.isArray(rows) ? rows[0] : rows;
    const founderNumberValue = Number(allocation?.founder_number);
    if (!Number.isInteger(founderNumberValue) || founderNumberValue < 10) {
      throw new Error("Founder registration returned an invalid number.");
    }

    writeJson(namespacedKey(PROGRESS_KEY), { count: Number(allocation.founder_count) || 0 });
    const founderNumber = "#" + String(founderNumberValue).padStart(8, "0");
    const state = normalizeFounderRecord({
      ...data,
      id: createId(),
      founderNumber,
      founderNumberValue,
      displayNumber: `Founding Member ${founderNumber}`,
      registeredAt: allocation.created_at || new Date().toISOString()
    });
    writeJson(namespacedKey(STORAGE_KEY), state);
    window.FTNKernel?.setFounder?.(state, { source: "founders" });
    document.dispatchEvent(new CustomEvent("founder:registered", { detail: { founder: state } }));
    return state;
  }

  function readRegistrationKey() {
    const key = namespacedKey(REGISTRATION_KEY);
    let value = localStorage.getItem(key);
    if (!value) {
      value = createId();
      localStorage.setItem(key, value);
    }
    return value;
  }

  function current() {
    return normalizeFounderRecord(readJson(namespacedKey(STORAGE_KEY), null));
  }

  function nextNumber() {
    // Deprecated: allocation is server-side. Never issue a local number.
    return null;
  }

  function progress() {
    const remote = readJson(namespacedKey(PROGRESS_KEY), null);
    const currentCount = Math.max(0, Number(remote?.count) || 0);
    return {
      current: currentCount,
      count: currentCount,
      target: TARGET_FOUNDERS,
      remaining: Math.max(0, TARGET_FOUNDERS - currentCount),
      percent: TARGET_FOUNDERS ? Number(((currentCount / TARGET_FOUNDERS) * 100).toFixed(2)) : 0
    };
  }

  function level(profile = current()) {
    if (!profile) return "Guest";
    return profile.level || "Founding Member";
  }

  function badge(profile = current()) {
    if (!profile) return null;

    return {
      title: level(profile),
      founderNumber: profile.founderNumber,
      displayNumber: profile.displayNumber,
      community: profile.community
    };
  }

  function certificate(profile = current()) {
    if (!profile) return null;

    return {
      title: "Founding Membership",
      name: profile.firstName,
      founderNumber: profile.founderNumber,
      displayNumber: profile.displayNumber,
      community: profile.community,
      date: profile.registeredAt || profile.joinedAt
    };
  }

  function exportProfile() {
    return JSON.stringify(current(), null, 2);
  }

  function share() {
    return {
      title: "Founding Membership",
      // Reads the same single CONFIG.WEBSITE_URL (config.js) as share.js
      // so this never drifts from the real download line -- never embed
      // a localhost/capacitor:// dev URL a citizen might forward
      // externally.
      text: `I'm a Founding Member helping build Sando Connect before launch. ${websiteDownloadLine()}`,
      url: ""
    };
  }

  // Single source of truth is CONFIG.WEBSITE_URL (config.js). This fallback
  // only runs if window.FTNShare failed to load -- see share.js for the
  // canonical implementation. Never hardcode a website URL here.
  function websiteDownloadLine() {
    const url = window.FTN_CONFIG?.WEBSITE_URL;
    return url
      ? `Download Sando Connect: ${url}`
      : "Download Sando Connect -- available soon on Google Play.";
  }

  function sync() {
    return Promise.resolve(current());
  }

  function reset() {
    localStorage.removeItem(namespacedKey(STORAGE_KEY));
  }

  const api = {
    VERSION,
    register,
    current,
    nextNumber,
    progress,
    level,
    badge,
    certificate,
    export: exportProfile,
    share,
    sync,
    reset
  };

  window.FTNFounders = api;
  window.Founders = api;

  if (window.FTNKernel?.register) {
    try {
      window.FTNKernel.register("founders", api);
    } catch (error) {
      console.warn("[FTN Founders] Registration skipped.", error);
    }
  }
})();
