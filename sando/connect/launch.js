/* ==========================================================
   FTN Platform — Sando Connect
   launch.js
   Version: 1.0.0 Preview Launch Controller
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Controls the public Public Beta launch experience.
   - Tracks the public reporting launch date (single source: FTN_CONFIG.LAUNCH_DATE).
   - Supports "Become a Founding Member" messaging.
   - Coordinates Preview Mode and Live Mode state.
   - Provides launch progress, milestones, and announcements.
   - Integrates with:
     FTNKernel, FTNPlatform, FTNPreview, FTNFounders, FTNShare,
     FTNNewswire, FTNWidgets, FTNCharts, FTNAnimations.

   Browser Global:
   - window.FTNLaunch

   Public-facing language rule:
   - No AI wording.
   - No "training" wording.
   - No "civic intelligence" wording.
   - Community, participation, reporting, launch, preview, and
     Founding Member language only.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";

  const CONFIG = Object.freeze({
    // One launch date for the whole app: config.js owns it, this is only the fallback.
    launchDate: (window.FTN_CONFIG && window.FTN_CONFIG.LAUNCH_DATE) || "2026-08-25T00:00:00-04:00",
    launchDateLabel: "Community reporting",
    launchOccasion: "San Fernando",
    targetFounders: 100000,
    // No real backend founder count exists yet. Starting at 0 (not a
    // fabricated number) keeps this honest until real registrations --
    // local or backend-synced -- accumulate. See PRIORITY 8: never display
    // fake counters.
    defaultFounderCount: 0,
    storageKey: "ftn_launch_state_v1",
    // Days-until-launch countdown, not a live clock -- once a minute is
    // plenty (calculateStatus()/renderCountdown() below always compute
    // the real Date diff fresh, so the displayed value is never stale,
    // just refreshed less often).
    countdownIntervalMs: 60000,
    milestoneIntervalMs: 5000
  });

  const MILESTONES = Object.freeze([
    1000,
    5000,
    10000,
    25000,
    50000,
    75000,
    100000
  ]);

  const COPY = Object.freeze({
    title: "Sando Connect",
    status: "Sando Connect",
    campaign: "Join Sando Connect's Founding Members",
    launchLine: "Join the residents helping shape Sando Connect.",
    launchDate: "Community reporting",
    previewNotice: "Activity is saved on this device.",
    liveNotice: "Find local reports and follow their progress.",
    founderCta: "Become a Founding Member",
    exploreCta: "Explore Sando Connect",
    shareText: "I just joined the founding members shaping Sando Connect for Trinidad & Tobago. Help shape local reporting in San Fernando.",
    playStorePreview: "Play Store",
    milestonePrefix: "Founding Membership milestone"
  });

  const STATE = {
    initialized: false,
    launchDate: new Date(CONFIG.launchDate),
    status: "preview",
    countdown: null,
    founderCount: CONFIG.defaultFounderCount,
    targetFounders: CONFIG.targetFounders,
    lastMilestone: null,
    timer: null,
    milestoneTimer: null,
    target: null
  };

  /* ========================================================
     01. INIT / LIFECYCLE
  ======================================================== */

  function init(options = {}) {
    if (STATE.initialized) return api;

    STATE.target = options.target || STATE.target || "#launchPanel";
    hydrateState(options);
    injectStyles();
    calculateStatus();
    bindControls();
    renderAll();
    startTimers();

    // Same visibilitychange pause/resume newswire.js already uses for its
    // own interval -- no reason to keep two timers ticking (1s + 5s) while
    // the app is backgrounded.
    if (!STATE.visibilityBound) {
      STATE.visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        if (!STATE.timersEverStarted) return;
        if (document.hidden) stopTimers();
        else startTimers();
      });
    }

    if (window.FTNKernel) {
      FTNKernel.register?.("launch", api, {
        autoInit: false,
        meta: { version: VERSION }
      });

      FTNKernel.listen?.("founder:registered", ({ payload }) => {
        incrementFounderCount(1, { source: "founder:registered", founder: payload.founder });
        // incrementFounderCount only refreshes the progress bar (a real
        // count changed). The "View My Certificate" button is added by
        // renderPanel() based on whether window.FTNPreview.getFounder()
        // returns a founder -- if this panel was already rendered before
        // this registration (e.g. the citizen was already looking at it,
        // or it rendered once earlier in the session), nothing else ever
        // told it to rebuild, so the button stayed permanently absent
        // even though a founder record now genuinely exists. A fresh
        // registration is a real, one-time data change, not a periodic
        // tick, so a full re-render here is warranted.
        renderPanel();
      });

      FTNKernel.listen?.("mode:changed", ({ payload }) => {
        STATE.status = payload.mode === "live" ? "live" : "preview";
        renderAll();
      });

      FTNKernel.emit?.("launch:ready", {
        version: VERSION,
        status: STATE.status,
        launchDate: CONFIG.launchDate
      });
    }

    STATE.initialized = true;
    return api;
  }

  function destroy() {
    stopTimers();
    STATE.initialized = false;
  }

  function hydrateState(options = {}) {
    const saved = readStorage();

    STATE.founderCount = Number(
      options.founderCount ??
      saved.founderCount ??
      getFounderProgress().count ??
      CONFIG.defaultFounderCount
    );

    STATE.targetFounders = Number(options.targetFounders || saved.targetFounders || CONFIG.targetFounders);
    STATE.lastMilestone = saved.lastMilestone || null;
  }

  function startTimers() {
    stopTimers();
    STATE.timersEverStarted = true;

    STATE.timer = setInterval(() => {
      calculateStatus();
      renderCountdown();
      renderStatusBadges();
    }, CONFIG.countdownIntervalMs);

    STATE.milestoneTimer = setInterval(() => {
      checkMilestones();
    }, CONFIG.milestoneIntervalMs);
  }

  function stopTimers() {
    if (STATE.timer) clearInterval(STATE.timer);
    if (STATE.milestoneTimer) clearInterval(STATE.milestoneTimer);
    STATE.timer = null;
    STATE.milestoneTimer = null;
  }

  /* ========================================================
     02. STATUS / COUNTDOWN
  ======================================================== */

  function calculateStatus() {
    const now = new Date();
    const diff = STATE.launchDate.getTime() - now.getTime();

    if (diff <= 0) {
      STATE.status = "live";
      STATE.countdown = {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        totalMs: 0,
        isLive: true
      };

      syncMode("live");
      return STATE.countdown;
    }

    const totalSeconds = Math.floor(diff / 1000);
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    STATE.status = "preview";
    STATE.countdown = {
      days,
      hours,
      minutes,
      seconds,
      totalMs: diff,
      isLive: false
    };

    syncMode("preview");
    return STATE.countdown;
  }

  function syncMode(mode) {
    const current = window.FTNKernel?.getState?.("mode");
    if (current === mode) return;

    // Before the real launch date, an explicit switch to Live Mode (allowed
    // via FTN_CONFIG.ALLOW_PRE_LAUNCH_LIVE_MODE for demos/QA) must not be
    // silently reverted by this calendar-based countdown sync.
    if (mode === "preview" && current === "live" && window.FTN_CONFIG?.ALLOW_PRE_LAUNCH_LIVE_MODE === true) {
      return;
    }

    window.FTNKernel?.setMode?.(mode, { source: "launch" });
  }

  function getStatus() {
    calculateStatus();

    return {
      status: STATE.status,
      isLive: STATE.status === "live",
      countdown: { ...STATE.countdown },
      launchDate: CONFIG.launchDate,
      launchDateLabel: CONFIG.launchDateLabel,
      launchOccasion: CONFIG.launchOccasion
    };
  }

  function getCountdownText() {
    calculateStatus();

    if (STATE.status === "live") return "Now Live";

    const c = STATE.countdown || {};
    const days = Number(c.days || 0);
    const hours = Number(c.hours || 0);
    const minutes = Number(c.minutes || 0);
    const seconds = Number(c.seconds || 0);

    // Always-plural "X days Y hours Z minutes W seconds" read wrong for
    // singular counts (e.g. "1 minutes"). Show only from the highest
    // non-zero unit down to seconds, each correctly pluralized -- matches
    // "59 seconds" / "1 minute 0 seconds" / "2 minutes 15 seconds".
    const unit = (value, label) => `${value} ${label}${value === 1 ? "" : "s"}`;

    if (days > 0) return `${unit(days, "day")} ${unit(hours, "hour")} ${unit(minutes, "minute")} ${unit(seconds, "second")}`;
    if (hours > 0) return `${unit(hours, "hour")} ${unit(minutes, "minute")} ${unit(seconds, "second")}`;
    if (minutes > 0) return `${unit(minutes, "minute")} ${unit(seconds, "second")}`;
    return unit(seconds, "second");
  }

  /* ========================================================
     03. FOUNDER PROGRESS
  ======================================================== */

  function getFounderProgress() {
    let external = null;

    if (window.FTNFounders?.progress) {
      external = window.FTNFounders.progress();
    } else if (window.Founders?.progress) {
      external = window.Founders.progress();
    }

    const count = Number(
      external?.current ??
      external?.count ??
      STATE.founderCount ??
      CONFIG.defaultFounderCount
    );

    const target = Number(
      external?.target ??
      STATE.targetFounders ??
      CONFIG.targetFounders
    );

    return {
      count,
      current: count,
      target,
      remaining: Math.max(0, target - count),
      percent: target ? Number(((count / target) * 100).toFixed(2)) : 0
    };
  }

  function setFounderCount(count, meta = {}) {
    STATE.founderCount = Math.max(0, Number(count || 0));
    persistState();

    renderFounderProgress();
    checkMilestones();

    emit("launch:founderCountChanged", {
      count: STATE.founderCount,
      target: STATE.targetFounders,
      meta
    });

    return getFounderProgress();
  }

  function incrementFounderCount(amount = 1, meta = {}) {
    return setFounderCount(STATE.founderCount + Number(amount || 1), meta);
  }

  function checkMilestones() {
    const progress = getFounderProgress();
    const reached = MILESTONES.filter((m) => progress.count >= m).pop();

    if (!reached || reached === STATE.lastMilestone) return null;

    STATE.lastMilestone = reached;
    persistState();

    const payload = {
      milestone: reached,
      count: progress.count,
      target: progress.target,
      message: `${COPY.milestonePrefix}: ${formatNumber(reached)} Founding Members.`
    };

    emit("launch:milestoneReached", payload);

    if (window.FTNNewswire?.push || window.FTNNewswire?.addHeadline) {
      const headline = {
        type: "milestone",
        level: "information",
        text: payload.message
      };

      if (window.FTNNewswire.push) window.FTNNewswire.push(headline);
      else window.FTNNewswire.addHeadline(headline);
    }

    return payload;
  }

  /* ========================================================
     04. RENDER
  ======================================================== */

  function renderAll() {
    renderPanel();
    renderCountdown();
    renderFounderProgress();
    renderStatusBadges();
  }

  function renderPanel(target = STATE.target) {
    const el = ensureTarget(target);
    if (!el) return null;

    const status = getStatus();
    const progress = getFounderProgress();

    // NOTE: this outer <section> deliberately does NOT carry a
    // data-launch-status attribute. preview.js's own SELECTORS.launchStatus
    // is "#launchStatus, [data-launch-status]" (a generic attribute-presence
    // query used to find a small text element to update every second via
    // updateCountdown() -> renderLaunchState() -> setText()). Since
    // querySelectorAll("[data-launch-status]") matches ANY element carrying
    // that attribute regardless of value, this section previously matched
    // it too -- so preview.js's own 1-second timer (entirely separate from
    // this module's, and unaffected by this module's destroy()) was
    // overwriting this whole panel's textContent with just "Public Beta"
    // roughly once a second, discarding all of its real content. Root-
    // caused via a MutationObserver on a real device: the panel's 9 child
    // nodes were being removed and replaced with a single text node on
    // almost exactly a 1000ms cadence. No CSS or other code reads this
    // attribute for any purpose, so removing it is safe.
    el.innerHTML = `
      <section class="ftn-launch-panel">
        <div class="ftn-launch-panel__hero">
          <div>
            <p class="eyebrow">${escapeHtml(COPY.status)}</p>
            <h2>${escapeHtml(COPY.campaign)}</h2>
            <p>${escapeHtml(COPY.launchLine)}</p>
          </div>
          <span class="ftn-launch-badge" data-launch-status-badge>${escapeHtml(status.isLive ? "Community reporting" : "Activity on this device")}</span>
        </div>

        <div class="ftn-launch-grid">


          <article class="ftn-launch-card">
            <span class="ftn-launch-label">Founding Membership</span>
            <strong>Open</strong>
            <p>Become one of the first citizens helping shape Sando Connect. ${escapeHtml(formatNumber(progress.target))} Founding Memberships available.</p>
          </article>
        </div>

        <div class="ftn-launch-actions">
          <button type="button" class="primary" data-launch-founder-cta>${escapeHtml(COPY.founderCta)}</button>
          ${window.FTNPreview?.getFounder?.() ? `<button type="button" class="secondary" data-launch-view-certificate>View My Certificate</button><button type="button" class="secondary" data-launch-share-founder>Share My Founder Badge</button>` : ""}
          <button type="button" class="secondary" data-launch-explore>${escapeHtml(COPY.exploreCta)}</button>
          <button type="button" class="secondary" data-launch-share>Share Sando Connect</button>
        </div>

        <p class="ftn-launch-note">${escapeHtml(status.isLive ? COPY.liveNotice : COPY.previewNotice)}</p>
      </section>
    `;

    bindControls(el);
    return el;
  }

  function renderCountdown() {
    const status = getStatus();
    document.querySelectorAll("[data-founder-countdown]").forEach((el) => {
      el.textContent = status.isLive ? "Now Live" : getCountdownText();
    });
  }

  function renderFounderProgress() {
    const progress = getFounderProgress();

    document.querySelectorAll("[data-launch-founder-count]").forEach((el) => {
      el.textContent = formatNumber(progress.count);
    });

    document.querySelectorAll("[data-launch-founder-progress]").forEach((el) => {
      el.innerHTML = progressBar(progress.percent);
    });
  }

  let lastRenderedIsLive = null;

  // Runs on every 1s countdown tick (see startTimers() above) but isLive
  // only ever flips once per session (demo -> live at the real launch
  // moment) -- skip the two querySelectorAll passes + text writes on the
  // other 59 ticks a minute where nothing changed.
  function renderStatusBadges() {
    const status = getStatus();
    if (lastRenderedIsLive === status.isLive) return;
    lastRenderedIsLive = status.isLive;

    document.querySelectorAll("[data-launch-status-badge]").forEach((el) => {
      el.textContent = status.isLive ? "Community reporting" : "Activity on this device";
    });

    document.querySelectorAll("[data-launch-status-text]").forEach((el) => {
      el.textContent = status.isLive ? COPY.liveNotice : COPY.previewNotice;
    });
  }

  function ensureTarget(target) {
    let el = resolve(target);

    if (el) return el;

    const host =
      document.querySelector("#previewLaunchHost") ||
      document.querySelector("#previewSection") ||
      document.querySelector("#dashboardSection") ||
      document.querySelector("main") ||
      document.body;

    el = document.createElement("section");
    el.id = "launchPanel";
    host.prepend(el);
    STATE.target = el;

    return el;
  }

  function progressBar(percent) {
    const pct = clamp(percent, 0, 100);

    return `
      <div class="ftn-launch-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
        <span style="width:${pct}%"></span>
      </div>
    `;
  }

  /* ========================================================
     05. ACTIONS
  ======================================================== */

  function bindControls(root = document) {
    root.querySelectorAll("[data-launch-founder-cta]").forEach((button) => {
      if (button.dataset.ftnLaunchBound === "true") return;
      button.dataset.ftnLaunchBound = "true";
      button.addEventListener("click", handleFounderCta);
    });

    // Reuses certificate.js's own existing reopenSavedCertificate() (built
    // alongside the certificate feature, never wired to a button until
    // now) -- not a new certificate view, just a way back into the one
    // that already exists.
    root.querySelectorAll("[data-launch-view-certificate]").forEach((button) => {
      if (button.dataset.ftnLaunchBound === "true") return;
      button.dataset.ftnLaunchBound = "true";
      button.addEventListener("click", () => {
        window.FTNCertificate?.reopenSavedCertificate?.();
      });
    });

    root.querySelectorAll("[data-launch-explore]").forEach((button) => {
      if (button.dataset.ftnLaunchBound === "true") return;
      button.dataset.ftnLaunchBound = "true";
      button.addEventListener("click", explorePreview);
    });

    root.querySelectorAll("[data-launch-share]").forEach((button) => {
      if (button.dataset.ftnLaunchBound === "true") return;
      button.dataset.ftnLaunchBound = "true";
      button.addEventListener("click", () => shareLaunch(button));
    });

    // Distinct from "Share Launch" above -- this shares the citizen's own
    // Founder Number/community as a branded card (window.FTNShare's
    // shareFounder(), already built, previously had no UI trigger anywhere
    // in the app). Only rendered once a founder profile exists (see the
    // template above), so getFounderProfile() inside shareFounder() always
    // has a real profile to read.
    root.querySelectorAll("[data-launch-share-founder]").forEach((button) => {
      if (button.dataset.ftnLaunchBound === "true") return;
      button.dataset.ftnLaunchBound = "true";
      button.addEventListener("click", () => {
        if (window.FTNShare?.shareFounder) window.FTNShare.shareFounder(null, { triggerButton: button });
      });
    });
  }

  function handleFounderCta() {
    emit("launch:founderCtaClicked", {});

    if (window.FTNPreview?.openFounderRegistration) {
      window.FTNPreview.openFounderRegistration();
      return;
    }

    if (window.FTNFounders?.register) {
      const firstName = prompt("First name");
      if (!firstName) return;

      const community = prompt("Community") || "";

      const founder = window.FTNFounders.register({
        firstName,
        community
      });

      incrementFounderCount(1, { source: "launch-fallback-registration", founder });
      emit("founder:registered", { founder, source: "launch" });
      alert(`Welcome. Your Founding Member number is ${founder.founderNumber || founder.number || ""}.`);
      return;
    }

    alert("Founder registration is not available yet.");
  }

  function explorePreview() {
    emit("launch:explorePreviewClicked", {});

    const target =
      document.querySelector("#dashboardSection") ||
      document.querySelector("[data-section='dashboard']") ||
      document.querySelector("#dashboardV2");

    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function shareLaunch(triggerButton) {
    // No longer builds its own text -- share.js's shareLaunch() has one
    // shared Community Connect awareness message (buildLaunchText()) used
    // by every "share the platform" button (this one, and home.js's Share
    // Community Connect), so they can't drift out of sync with each other.
    if (window.FTNShare?.shareLaunch) {
      return window.FTNShare.shareLaunch({ triggerButton });
    }

    // Fallback text only for the rare case share.js itself didn't load.
    // Reads the same single CONFIG.WEBSITE_URL (config.js) as share.js so
    // this never drifts from the real download line -- never embed a
    // localhost/capacitor:// dev URL a citizen might forward externally.
    const text = [
      COPY.title,
      COPY.campaign,
      COPY.launchLine,
      "",
      COPY.launchDate,
      "",
      COPY.shareText,
      websiteDownloadLine()
    ].join("\n");

    if (navigator.share) {
      try {
        await navigator.share({
          title: COPY.title,
          text
        });
        return true;
      } catch {
        // continue to clipboard
      }
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      alert("Launch message copied.");
      return true;
    }

    return false;
  }

  function getShareText() {
    return [
      COPY.title,
      COPY.campaign,
      COPY.launchLine,
      "",
      COPY.launchDate,
      "",
      COPY.shareText
    ].join("\n");
  }

  /* ========================================================
     06. FEATURE LOCKING / PLAY STORE PREVIEW
  ======================================================== */

  function featureState(featureName) {
    const status = getStatus();

    const previewAvailable = new Set([
      "dashboard",
      "newswire",
      "demo",
      "founders",
      "share",
      "leaderboards",
      "executive-brief",
      "reports-preview"
    ]);

    const liveOnly = new Set([
      "live-reporting",
      "agency-dashboard",
      "official-status-updates",
      "public-live-data"
    ]);

    if (status.isLive) {
      return {
        feature: featureName,
        available: true,
        status: "available",
        message: "This feature is available."
      };
    }

    if (previewAvailable.has(featureName)) {
      return {
        feature: featureName,
        available: true,
        status: "preview",
        message: "This feature is available in Demo Mode."
      };
    }

    if (liveOnly.has(featureName)) {
      return {
        feature: featureName,
        available: false,
        status: "launch-locked",
        message: "This feature is currently unavailable."
      };
    }

    return {
      feature: featureName,
      available: true,
      status: "preview",
      message: "This feature is available in Demo Mode."
    };
  }

  function isFeatureAvailable(featureName) {
    return featureState(featureName).available;
  }

  function playStoreSummary() {
    const status = getStatus();
    const progress = getFounderProgress();

    return {
      title: COPY.title,
      edition: status.isLive ? "Public Release" : COPY.playStorePreview,
      launchDate: CONFIG.launchDateLabel,
      launchOccasion: CONFIG.launchOccasion,
      founderCount: progress.count,
      founderTarget: progress.target,
      summary: status.isLive
        ? COPY.liveNotice
        : COPY.previewNotice
    };
  }

  /* ========================================================
     07. STORAGE / EVENTS / HELPERS
  ======================================================== */

  function persistState() {
    try {
      localStorage.setItem(CONFIG.storageKey, JSON.stringify({
        founderCount: STATE.founderCount,
        targetFounders: STATE.targetFounders,
        lastMilestone: STATE.lastMilestone,
        updatedAt: new Date().toISOString()
      }));
    } catch {
      // ignore storage failures
    }
  }

  function readStorage() {
    try {
      return JSON.parse(localStorage.getItem(CONFIG.storageKey) || "{}");
    } catch {
      return {};
    }
  }

  function emit(name, payload) {
    if (window.FTNKernel?.emit) {
      window.FTNKernel.emit(name, payload);
    }

    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  function resolve(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined).format(Number(value || 0));
  }

  function pad(value) {
    return String(value || 0).padStart(2, "0");
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value || 0)));
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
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

  /* ========================================================
     08. STYLES
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnLaunchStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnLaunchStyles";
    style.textContent = `
      .ftn-launch-panel {
        border: 1px solid rgba(215,25,32,.35);
        border-radius: 24px;
        padding: 1.25rem;
        background:
          radial-gradient(circle at top right, rgba(215,25,32,.18), transparent 35%),
          linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.035));
        box-shadow: 0 18px 40px rgba(0,0,0,.32);
        margin: 1rem 0;
      }

      .ftn-launch-panel__hero {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
      }

      .ftn-launch-panel h2 {
        margin: .25rem 0 .45rem;
        font-size: clamp(1.6rem, 5vw, 3rem);
        letter-spacing: -.06em;
      }

      .ftn-launch-panel p {
        color: #b6c0cf;
      }

      .ftn-launch-badge {
        border: 1px solid rgba(215,25,32,.45);
        border-radius: 999px;
        padding: .45rem .75rem;
        background: rgba(215,25,32,.18);
        color: #fff;
        font-weight: 950;
        white-space: nowrap;
        text-transform: uppercase;
        letter-spacing: .06em;
        font-size: .78rem;
      }

      .ftn-launch-grid {
        display: grid;
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 1rem;
        margin-top: 1rem;
      }

      .ftn-launch-card {
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 18px;
        padding: 1rem;
        background: rgba(0,0,0,.2);
      }

      .ftn-launch-label {
        display: block;
        color: #b6c0cf;
        font-size: .72rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: .1em;
        margin-bottom: .4rem;
      }

      .ftn-launch-card strong {
        display: block;
        color: #fff;
        font-size: clamp(1.35rem, 3vw, 2rem);
        line-height: 1.05;
      }

      .ftn-launch-progress {
        height: 10px;
        border-radius: 999px;
        background: rgba(255,255,255,.1);
        overflow: hidden;
        margin-top: .75rem;
      }

      .ftn-launch-progress span {
        display: block;
        height: 100%;
        background: #d71920;
        border-radius: 999px;
      }

      .ftn-launch-actions {
        display: flex;
        flex-wrap: wrap;
        gap: .75rem;
        margin-top: 1rem;
      }

      .ftn-launch-actions button {
        cursor: pointer;
      }

      .ftn-launch-note {
        margin-top: 1rem;
        font-size: .9rem;
      }

      @media (max-width: 820px) {
        .ftn-launch-grid {
          grid-template-columns: 1fr;
        }

        .ftn-launch-panel__hero {
          flex-direction: column;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ========================================================
     09. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,
    CONFIG,
    COPY,

    init,
    destroy,

    getStatus,
    getCountdownText,
    calculateStatus,

    getFounderProgress,
    setFounderCount,
    incrementFounderCount,
    checkMilestones,

    renderAll,
    renderPanel,
    renderCountdown,
    renderFounderProgress,
    renderStatusBadges,

    shareLaunch,
    getShareText,
    explorePreview,

    featureState,
    isFeatureAvailable,
    playStoreSummary
  });

  window.FTNLaunch = api;
})();
