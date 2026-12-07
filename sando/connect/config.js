/* ==========================================================
   FTN Platform — Sando Connect
   config.js
   Version: 1.0.7 Public Release
   Classic browser script only.
========================================================== */

(function () {
  "use strict";

  const CONFIG = Object.freeze({
    APP_NAME: "Sando Connect",
    PRODUCT_NAME: "Sando Connect",
    VERSION: "1.0.7",

    // Sando Connect is the San Fernando public identity of the reusable
    // Community Connect Engine. Internal identifiers (storage keys, cache
    // names, Android package id, Supabase tables) intentionally keep their
    // Community Connect names so existing installs, links and data keep working.
    ENGINE_NAME: "Community Connect Engine",
    TAGLINE: "Your City. Your Voice. Your Connection.",
    ATTRIBUTION: "Powered by FTN",
    REGION: Object.freeze({
      id: "san-fernando",
      label: "San Fernando, Trinidad and Tobago",
      center: Object.freeze({ lat: 10.2796, lon: -61.4684 }),
      // Provisional: municipal limits are NOT yet verified against the
      // Elections and Boundaries Commission order; never present as official.
      boundaryStatus: "provisional"
    }),
    LOCAL_REVIEW: window.SANDO_LOCAL_REVIEW === true,
    DEBUG: false,

    LAUNCH_DATE: "2026-08-25T00:00:00-04:00",
    PREVIEW_LAUNCH_DATE: "2026-08-25T00:00:00-04:00",
    launchDate: "2026-08-25T00:00:00-04:00",
    launchDateLabel: "Public reporting is open",
    launchOccasion: "Sando Connect public release",

    ALLOW_PRE_LAUNCH_LIVE_MODE: true,
    NEWSWIRE_ROTATION_MS: 9000,

    // FTN News future backend feed. Left null until a real feed exists --
    // see newswire.js's fetchRemoteHeadlines() for the single integration
    // point. The app never scrapes news sources directly.
    NEWS_FEED_URL: null,

    // The production Community Connect website. share.js reads this single
    // value to build every "download" line in every share text (report,
    // brief, news, founder, launch). No other file may hardcode a website
    // URL of its own.
    WEBSITE_URL: window.SANDO_LOCAL_REVIEW === true ? new URL("/sando/connect/", location.origin).href : "https://ftnplatform.org",

    // No real backend founder count exists yet -- starting at 9 (not a
    // fabricated registration count) so counts only ever reflect real
    // registrations. Numbers 1-9 are reserved for administration and are
    // never assigned publicly; the first real Founding Member is #00000010.
    FOUNDING_PATRIOT_START: 9,
    FOUNDING_PATRIOT_TARGET: 100000,
    defaultFounderCount: 0,
    targetFounders: 100000,

    STORAGE_KEY: "ftn_app_state_v1",
    PREVIEW_MODE_KEY: "ftn_preview_mode_v1",
    PREVIEW_DISMISSED_KEY: "ftn_preview_notice_dismissed_v1",
    PREVIEW_EVENTS_KEY: "ftn_preview_events_v1",
    FOUNDER_STORAGE_KEY: "ftn_founder_profile",
    FOUNDER_COUNT_KEY: "ftn_founder_seed",
    REPORT_HISTORY_KEY: "ftn_reports_v1",
    OFFLINE_QUEUE_KEY: "ftn_offline_report_queue_v1",

    STORAGE_KEYS: Object.freeze({
      reports: "ftn_reports_v1",
      drafts: "ftn_report_drafts_v1",
      offlineQueue: "ftn_offline_report_queue_v1",
      appState: "ftn_app_state_v1",
      mode: "ftn_preview_mode_v1",
      founder: "ftn_founder_profile",
      founderCount: "ftn_founder_seed"
    }),

    SUPABASE_URL: "",
    SUPABASE_ANON_KEY: "",

    SUPABASE: Object.freeze({
      enabled: window.SANDO_LOCAL_REVIEW !== true,
      url: "",
      anonKey: "",
      issuesTable: "issues",
      // Public reads go through a view that omits reporter_name/
      // reporter_contact -- see supabase.sql. Writes still target
      // issuesTable directly and are unaffected.
      issuesReadView: "issues_public",
      // Verification writes go to the raw table (insert-only for anon --
      // see supabase_migration_pass2_launch_hardening.sql); public reads go
      // through an aggregate-only view that exposes counts per response,
      // never device_id or individual rows.
      verificationsTable: "issue_verifications",
      verificationCountsView: "issue_verification_counts",
      // Confirmations sync (see reports.js's confirmReport()/
      // syncConfirmationEntry() and
      // supabase_migration_pass3_intelligence_foundation.sql) -- insert-
      // only for anon, same pattern as verifications. No client-side
      // read-back UI exists yet; confirmationCountsView is here for a
      // future one to use without another config change.
      confirmationsTable: "issue_confirmations",
      confirmationCountsView: "issue_confirmation_counts"
    }),

    SERVICE_WORKER: "service-worker.js",

    FEATURE_FLAGS: Object.freeze({
      previewMode: false,
      liveMode: true,
      reports: true,
      dashboard: true,
      photos: true,
      gps: true,
      drafts: true,
      history: true,
      sharing: true,
      pwa: true,
      newswire: true,
      leaderboards: true,
      executiveBrief: true
    }),

    REPORTS: Object.freeze({
      storageKey: "ftn_reports_v1",
      draftsKey: "ftn_report_drafts_v1",
      maxPhotos: 3,
      maxPhotoSizeMb: 4,
      maxVideoDurationSec: 30,
      categories: [
        "Road Issue",
        "Drainage Issue",
        "Garbage / Illegal Dumping",
        "Streetlight",
        "Water Supply",
        "Public Safety",
        "Community Facility",
        "Noise Complaint",
        "Community Suggestion",
        "Community Appreciation",
        "Other"
      ],
      statuses: ["reported", "verified", "assigned", "in-progress", "resolved"]
    }),

    PERFORMANCE: Object.freeze({
      autoRefreshMs: 60000,
      debounceMs: 250,
      maxRenderedReports: 100
    })
  });

  window.FTN_CONFIG = CONFIG;
  window.FTNConfig = CONFIG;
})();