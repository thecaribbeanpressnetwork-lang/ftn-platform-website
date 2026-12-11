/* ==========================================================
   FTN Platform — Sando Connect
   reports.js
   Version: 1.0.1 Production Preview Report Lifecycle Manager Repair Pass 5
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Complete report lifecycle controller for Sando Connect.
   - Handles report creation, validation, drafts, photos, GPS,
     local storage, offline queue, Supabase sync hooks, duplicate
     detection, confirmations, following, sharing, report history,
     status timeline, Preview Mode and Live Mode routing.
   - Integrates with:
     FTNKernel, FTNIntegration, FTNDashboard, FTNDashboardV2,
     FTNExecutiveBrief, FTNLeaderboards, FTNNewswire,
     FTNNotifications, FTNShare, FTNUI, FTN_CONFIG.

   Browser Global:
   - window.FTNReports

   Public Language Rule:
   - Clear and factual.
   - No AI wording.
   - No "training" wording.
   - No public "civic intelligence" wording.
========================================================== */

(function () {
  "use strict";

  const CONFIG = window.FTN_CONFIG || {};
  const VERSION = "1.0.1-production-preview-repair-pass-5";

  const REPORTS_CONFIG = CONFIG.REPORTS || {};
  const SUPABASE_CONFIG = CONFIG.SUPABASE || {};
  const FEATURE_FLAGS = CONFIG.FEATURE_FLAGS || {};

  const STORAGE_KEY = REPORTS_CONFIG.storageKey || CONFIG.STORAGE_KEYS?.reports || "ftn_community_connect_reports_v05";
  const OFFLINE_QUEUE_KEY = REPORTS_CONFIG.offlineQueueKey || CONFIG.STORAGE_KEYS?.offlineQueue || "ftn_offline_report_queue_v1";
  const HISTORY_KEY = REPORTS_CONFIG.historyKey || "ftn_report_history_v1";
  const DRAFTS_KEY = REPORTS_CONFIG.draftsKey || "ftn_report_drafts_v1";
  const FOLLOWED_KEY = REPORTS_CONFIG.followedKey || CONFIG.STORAGE_KEYS?.followed || "ftn_followed_reports_v1";
  const CONFIRMATIONS_KEY = REPORTS_CONFIG.confirmationsKey || CONFIG.STORAGE_KEYS?.confirmations || "ftn_report_confirmations_v1";
  const DEVICE_ID_KEY = REPORTS_CONFIG.deviceIdKey || "ftn_device_id_v1";
  // Same shape/pattern as CONFIRMATIONS_KEY -- kept deliberately separate
  // from report confirmations. "Is this still a problem?" (verification)
  // and "I've seen this too" (confirmation) are different citizen actions.
  const VERIFICATIONS_KEY = REPORTS_CONFIG.verificationsKey || "ftn_report_verifications_v1";

  // "I think this report is false/harassment/abusive" -- a different
  // signal again from confirm/verify. No moderation system reads this
  // yet; it's captured (locally + best-effort synced) purely so a future
  // Mission Control pass has real signal to work with instead of
  // starting from nothing.
  const FLAGS_KEY = REPORTS_CONFIG.flagsKey || "ftn_report_flags_v1";
  const FLAG_QUEUE_KEY = REPORTS_CONFIG.flagQueueKey || "ftn_flag_sync_queue_v1";

  // Verifications are captured locally first (see submitVerification()) and
  // synced to Supabase best-effort, offline-first -- same pending-queue
  // shape/pattern as OFFLINE_QUEUE_KEY, kept separate since a report and a
  // verification are different rows in different tables.
  const VERIFICATION_QUEUE_KEY = REPORTS_CONFIG.verificationQueueKey || "ftn_verification_sync_queue_v1";

  // Same offline-first sync pattern as verifications (see
  // supabase_migration_pass3_intelligence_foundation.sql's
  // issue_confirmations table) -- confirmations were local-only before
  // this, the one useful trust/severity signal the app produced that
  // never reached the server.
  const CONFIRMATION_QUEUE_KEY = REPORTS_CONFIG.confirmationQueueKey || "ftn_confirmation_sync_queue_v1";

  const MAX_PHOTOS = Number(REPORTS_CONFIG.maxPhotos || 5);
  const MAX_PHOTO_SIZE_MB = Number(REPORTS_CONFIG.maxPhotoSizeMb || 5);
  const PHOTO_QUALITY = Number(REPORTS_CONFIG.photoQuality || 0.82);
  const MAX_IMAGE_WIDTH = Number(REPORTS_CONFIG.maxImageWidth || 1600);

  const CATEGORIES = REPORTS_CONFIG.categories || [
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
  ];

  const STATUS_LABELS = REPORTS_CONFIG.statuses || {
    reported: "Reported",
    verified: "Verified",
    assigned: "Assigned",
    "in-progress": "In Progress",
    resolved: "Resolved"
  };

  // Citizen-facing lifecycle -- additive, does not replace or touch the
  // existing `status` field above (still used exactly as before by every
  // existing code path). Only the last stage is an official resolution;
  // citizens can never set that themselves -- see submitVerification()'s
  // own comment for how "community-verification" fits in.
  const LIFECYCLE_LABELS = Object.freeze({
    submitted: "Submitted",
    received: "Received",
    "under-review": "Under Review",
    "action-taken": "Action Taken",
    "community-verification": "Community Verification",
    "verified-resolved": "Verified Resolved"
  });

  // Maps every existing status value onto the new lifecycle so legacy
  // reports (already in local storage or Supabase before this feature
  // existed) get a safe, sensible lifecycle stage without needing any
  // data migration on-device -- computed on read, not rewritten in place.
  const LEGACY_STATUS_TO_LIFECYCLE = Object.freeze({
    reported: "submitted",
    verified: "received",
    assigned: "under-review",
    "in-progress": "action-taken",
    resolved: "verified-resolved"
  });

  function lifecycleStatusFor(report) {
    if (report?.lifecycleStatus && LIFECYCLE_LABELS[report.lifecycleStatus]) {
      return report.lifecycleStatus;
    }
    return LEGACY_STATUS_TO_LIFECYCLE[report?.status] || "submitted";
  }

  function lifecycleLabel(report) {
    return LIFECYCLE_LABELS[lifecycleStatusFor(report)] || "Submitted";
  }

  const SEVERITY = REPORTS_CONFIG.severity || ["Low", "Medium", "High", "Critical"];

  const LEGACY_STORAGE_KEYS = [
    "ftn_community_connect_reports_v04",
    "ftn_issues",
    "ftn_reports",
    "community_connect_reports",
    "ftn_community_connect_reports"
  ];

  const ELEMENT_IDS = Object.freeze({
    form: ["issueForm", "reportForm", "situationForm"],
    title: ["title", "reportTitle"],
    category: ["category", "issueType"],
    publicSafetyNotice: ["publicSafetyNotice"],
    community: ["community", "reportCommunity"],
    landmark: ["landmark", "reportLandmark"],
    description: ["description", "reportDescription"],
    additionalDetails: ["additionalDetails"],
    severity: ["severity", "reportSeverity"],
    dynamicFields: ["dynamicFields", "reportDynamicFields"],
    photoCamera: ["photo", "cameraPhoto"],
    photoGallery: ["photoGallery", "galleryPhoto"],
    photoPreview: ["photoPreview", "reportPhotoPreview"],
    photoCounter: ["photoCounter", "photoCount"],
    videoInput: ["reportVideo"],
    videoPreview: ["videoPreview"],
    continueWithoutEvidenceBtn: ["continueWithoutEvidenceBtn"],
    locationHereBtn: ["locationHereBtn"],
    locationMapChooserBtn: ["locationMapBtn", "locationBtn", "captureLocationBtn"],
    locationManualBtn: ["locationManualBtn"],
    locationText: ["locationText", "gpsStatus"],
    locationPreviewMap: ["locationPreviewMap"],
    locationMapModal: ["locationMapModal"],
    locationMapHelp: ["locationMapHelp"],
    locationMapContainer: ["locationMapContainer"],
    closeLocationMapBtn: ["closeLocationMapBtn"],
    confirmLocationMapBtn: ["confirmLocationMapBtn"],
    contactAnonymous: ["contactAnonymous"],
    contactMe: ["contactMe"],
    reporterName: ["reporterName", "name"],
    reporterPhone: ["reporterPhone"],
    reporterEmail: ["reporterEmail"],
    contactDetailsGroup: ["contactDetailsGroup"],
    submitBtn: ["submitBtn", "reportSubmitBtn"],
    cancelBtn: ["cancelReportBtn"],
    draftBtn: ["saveDraftBtn"],
    reportsList: ["reportsList"],
    historyList: ["reportHistoryList"],
    caseNumber: ["caseNumber"],
    successTitle: ["successTitle"],
    reviewModal: ["reviewModal"],
    reviewSummaryList: ["reviewSummaryList"],
    reviewCommunitySummary: ["reviewCommunitySummary"],
    confirmSubmitBtn: ["confirmSubmitBtn"],
    editReportBtn: ["editReportBtn"],
    closeReviewModalBtn: ["closeReviewModalBtn"],
    duplicateFoundModal: ["duplicateFoundModal"],
    duplicateFoundSummary: ["duplicateFoundSummary"],
    confirmExistingIssueBtn: ["confirmExistingIssueBtn"],
    submitNewReportBtn: ["submitNewReportBtn"],
    closeDuplicateFoundBtn: ["closeDuplicateFoundBtn"],
    verificationModal: ["verificationModal"],
    closeVerificationModalBtn: ["closeVerificationModalBtn"]
  });

  const STATE = {
    initialized: false,
    mode: "preview",
    reports: [],
    drafts: [],
    offlineQueue: [],
    history: [],
    followed: [],
    confirmations: {},
    flags: {},
    flagQueue: [],
    selectedPhotos: [],
    selectedVideo: null,
    videoPreviewUrl: null,
    evidenceAcknowledged: false,
    pendingReport: null,
    location: null,
    formOpenedAt: null,
    compressionTimingMs: 0,
    deviceSnapshot: null,
    supabaseClient: null,
    supabaseReady: false,
    submitting: false,
    syncing: false,
    deviceId: "",
    els: {},
    autosaveTimer: null,
    lastSubmitAt: 0,
    lastSyncAt: null,
    lastReport: null,
    mapPicker: {
      map: null,
      marker: null,
      accuracyCircle: null,
      gpsSucceeded: false,
      pinMoved: false,
      gpsLocation: null
    },
    locationPreview: {
      map: null,
      marker: null
    }
  };

  /* ========================================================
     01. INIT
  ======================================================== */

  function init(options = {}) {
    if (STATE.initialized) {
      return api;
    }

    STATE.mode = options.mode || getMode();
    STATE.deviceId = getDeviceId();
    refreshDeviceSnapshot();
    STATE.confirmations = readModeJson(CONFIRMATIONS_KEY, {});
    STATE.followed = readModeJson(FOLLOWED_KEY, []);
    STATE.verifications = readModeJson(VERIFICATIONS_KEY, {});
    STATE.verificationQueue = readModeJson(VERIFICATION_QUEUE_KEY, []);
    STATE.confirmationQueue = readModeJson(CONFIRMATION_QUEUE_KEY, []);
    STATE.flags = readModeJson(FLAGS_KEY, {});
    STATE.flagQueue = readModeJson(FLAG_QUEUE_KEY, []);
    STATE.drafts = readModeJson(DRAFTS_KEY, []);
    STATE.offlineQueue = readModeJson(OFFLINE_QUEUE_KEY, []);
    STATE.history = readModeJson(HISTORY_KEY, []);

    cacheElements();
    hydrateCategorySelect();
    setupSupabase();
    bindForm();
    bindPhotos();
    bindVideo();
    bindEvidenceSkip();
    bindContactToggle();
    bindLocation();
    bindReviewModal();
    bindDuplicateModal();
    bindVerificationModal();
    bindDrafts();
    bindGlobalActions();
    bindOnlineOffline();
    bindDraftPersistence();
    bindKernelEvents();

    STATE.reports = loadLocalReports();

    renderPhotoPreview();
    renderDrafts();
    renderHistory();
    updateOfflineStatus();

    STATE.initialized = true;

    emit("reports:ready", {
      version: VERSION,
      count: STATE.reports.length,
      drafts: STATE.drafts.length,
      queue: STATE.offlineQueue.length
    });

    return api;
  }

  function cacheElements() {
    const els = {};

    Object.entries(ELEMENT_IDS).forEach(([key, ids]) => {
      els[key] = firstElement(ids);
    });

    STATE.els = els;
    return els;
  }

  function firstElement(ids) {
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) return el;
    }
    return null;
  }

  function bindKernelEvents() {
    if (!window.FTNKernel || bindKernelEvents.bound) return;
    bindKernelEvents.bound = true;

    FTNKernel.register?.("reports", api, {
      autoInit: false,
      meta: { version: VERSION }
    });

    FTNKernel.listen?.("mode:changed", ({ payload }) => {
      STATE.mode = payload.mode || getMode();

      // refresh() (below) reloads STATE.reports from the newly-active
      // mode's namespaced bucket, but the other citizen-specific slices
      // loaded once at init() need the same fresh reload here -- otherwise
      // confirmations/follows/drafts/etc. would keep showing whatever was
      // in memory from the mode just switched away from until the app is
      // fully restarted, defeating the point of switching modes without
      // a restart.
      STATE.confirmations = readModeJson(CONFIRMATIONS_KEY, {});
      STATE.followed = readModeJson(FOLLOWED_KEY, []);
      STATE.verifications = readModeJson(VERIFICATIONS_KEY, {});
      STATE.verificationQueue = readModeJson(VERIFICATION_QUEUE_KEY, []);
      STATE.confirmationQueue = readModeJson(CONFIRMATION_QUEUE_KEY, []);
      STATE.flags = readModeJson(FLAGS_KEY, {});
      STATE.flagQueue = readModeJson(FLAG_QUEUE_KEY, []);
      STATE.drafts = readModeJson(DRAFTS_KEY, []);
      STATE.offlineQueue = readModeJson(OFFLINE_QUEUE_KEY, []);
      STATE.history = readModeJson(HISTORY_KEY, []);

      refresh();
    });

    FTNKernel.listen?.("scenario:changed", () => {
      if (getMode() === "preview") refresh();
    });

    FTNKernel.listen?.("app:synced", () => sync());
  }

  function setupSupabase() {
    try {
      const url = window.FTN_SUPABASE_URL || SUPABASE_CONFIG.url || CONFIG.SUPABASE_URL || "";
      const key = window.FTN_SUPABASE_ANON_KEY || SUPABASE_CONFIG.anonKey || CONFIG.SUPABASE_ANON_KEY || "";

      if (
        window.supabase &&
        SUPABASE_CONFIG.enabled !== false &&
        url &&
        key &&
        !url.includes("PASTE_") &&
        !key.includes("PASTE_") &&
        !url.includes("REPLACE_") &&
        !key.includes("REPLACE_")
      ) {
        STATE.supabaseClient = window.supabase.createClient(url, key);
        STATE.supabaseReady = true;
      }
    } catch (error) {
      STATE.supabaseClient = null;
      STATE.supabaseReady = false;
      console.warn("FTN Reports Supabase setup failed. Local mode active.", error);
    }
  }

  /* ========================================================
     02. FORM SETUP
  ======================================================== */

  function bindForm() {
    const form = STATE.els.form;
    if (!form || form.dataset.ftnReportsBound === "true") return;

    form.dataset.ftnReportsBound = "true";
    STATE.formOpenedAt = Date.now();

    form.addEventListener("submit", submitReport);
    form.addEventListener("input", scheduleDraftAutosave);
    form.addEventListener("change", scheduleDraftAutosave);

    STATE.els.category?.addEventListener("change", () => {
      renderDynamicFields();
      updatePublicSafetyNotice();
      scheduleDraftAutosave();
    });

    STATE.els.cancelBtn?.addEventListener("click", () => {
      resetForm();
      window.FTNUI?.showSection?.("dashboard");
    });

    renderDynamicFields();
    updatePublicSafetyNotice();
  }

  // Advisory only -- never blocks submission, matches the app's other
  // "not an emergency service" disclaimers in tone. Shown for Public
  // Safety specifically since that's the category most likely to carry
  // an allegation or danger claim about a specific address; every other
  // category stays exactly as before.
  function updatePublicSafetyNotice() {
    const notice = STATE.els.publicSafetyNotice;
    if (!notice) return;
    notice.hidden = getValue(STATE.els.category) !== "Public Safety";
  }

  function hydrateCategorySelect() {
    const select = STATE.els.category;
    if (!select) return;

    const existing = Array.from(select.options || []).map((option) => option.value).filter(Boolean);

    CATEGORIES.forEach((category) => {
      if (existing.includes(category)) return;

      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      select.appendChild(option);
    });
  }

  function renderDynamicFields() {
    const target = STATE.els.dynamicFields;
    if (!target) return;

    const category = getValue(STATE.els.category) || "Other";

    const fields = dynamicFieldsFor(category);

    target.innerHTML = `
      <div class="dynamic-field-card">
        <strong>${escapeHtml(category === "Other" ? "Report Details" : `${category} Details`)}</strong>
        <p class="helper-text">${escapeHtml(categoryHelper(category))}</p>
        <div class="dynamic-field-grid">
          ${fields.map(fieldHtml).join("")}
        </div>
      </div>
    `;
  }

  // Categories that describe something positive or a suggestion, not a
  // problem -- asking "how urgent" or "how often does this happen" about a
  // community appreciation post or an idea reads as a mismatch (the exact
  // "feels like a government form" problem this pass is fixing). These
  // categories get only their own category-specific field below.
  const POSITIVE_CATEGORIES = new Set(["Community Suggestion", "Community Appreciation"]);

  function isPositiveCategory(category) {
    return POSITIVE_CATEGORIES.has(category);
  }

  function dynamicFieldsFor(category) {
    // "urgency" doubles as this report's severity -- getFormInput() reads
    // report.severity from this single field so a citizen is never asked
    // the same Low/Medium/High/Critical judgment call twice (previously a
    // separate static "Severity" select existed and could silently
    // disagree with this one).
    const common = isPositiveCategory(category) ? [] : [
      {
        id: "urgency",
        label: "How Urgent Is This?",
        type: "select",
        options: ["Low", "Medium", "High", "Critical"]
      },
      {
        id: "estimatedSize",
        label: "How widespread is it? (optional)",
        type: "select",
        options: ["Unknown", "Small", "Medium", "Large", "Area-wide"]
      },
      {
        id: "pattern",
        label: "How Often Does This Happen?",
        type: "select",
        options: ["Unknown", "One-time", "Repeated", "Ongoing"]
      }
    ];

    const byCategory = {
      "Road Issue": [
        {
          id: "roadImpact",
          label: "Road Impact",
          type: "select",
          options: ["Vehicles", "Pedestrians", "Both", "Access", "Unknown"]
        }
      ],
      "Drainage Issue": [
        {
          id: "drainageType",
          label: "Drainage Type",
          type: "select",
          options: ["Blocked drain", "Flooding", "Standing water", "Broken drain cover", "Unknown"]
        }
      ],
      "Garbage / Illegal Dumping": [
        {
          id: "wasteType",
          label: "Waste Type",
          type: "select",
          options: ["Household garbage", "Bulk waste", "Construction debris", "Green waste", "Unknown"]
        }
      ],
      Streetlight: [
        {
          id: "streetlightIssue",
          label: "Streetlight Issue",
          type: "select",
          options: ["Not working", "Flickering", "Damaged pole", "Exposed wire", "Unknown"]
        }
      ],
      "Water Supply": [
        {
          id: "waterIssue",
          label: "Water Issue",
          type: "select",
          options: ["Leak", "Low pressure", "No water", "Dirty water", "Flooding", "Unknown"]
        }
      ],
      "Public Safety": [
        {
          id: "safetyType",
          label: "Safety Concern",
          type: "select",
          options: ["Trip hazard", "Traffic risk", "Electrical hazard", "Unsafe structure", "Other"]
        }
      ],
      "Community Facility": [
        {
          id: "facilityType",
          label: "Facility Type",
          type: "select",
          options: ["Community centre", "Playground", "Park", "Sport facility", "Public building", "Other"]
        }
      ],
      "Noise Complaint": [
        {
          id: "noisePattern",
          label: "Noise Pattern",
          type: "select",
          options: ["Daytime", "Nighttime", "Weekend", "Repeated", "Unknown"]
        }
      ],
      "Community Suggestion": [
        {
          id: "suggestionType",
          label: "Suggestion Type",
          type: "select",
          options: ["Beautification", "Safety", "Infrastructure", "Youth", "Business", "Other"]
        }
      ],
      "Community Appreciation": [
        {
          id: "appreciationType",
          label: "Appreciation Type",
          type: "select",
          options: ["Helpful person", "Clean area", "Community event", "Beautiful place", "Improvement", "Other"]
        }
      ],
      Other: [
        {
          id: "otherIssueName",
          label: "Best Short Name",
          type: "text",
          placeholder: "Example: overgrown lot, broken culvert, stray animals"
        }
      ]
    };

    return [...(byCategory[category] || byCategory.Other), ...common];
  }

  /* ========================================================
     01B. SUGGESTED RESPONSE PARTNERS

     Deliberately NOT "agencies a report is sent to" -- this app has no
     integration that delivers a report anywhere. These are informational
     suggestions of who a report *might* be relevant to, shown to the
     citizen for their own awareness. To add/remove a category or change
     which stakeholders it lists, edit RESPONSE_PARTNERS_BY_CATEGORY below
     only -- nothing else needs to change.
  ======================================================== */

  const RESPONSE_PARTNERS_BY_CATEGORY = {
    "Road Issue": ["Infrastructure / Public Works stakeholders", "Local / Regional Corporation"],
    "Drainage Issue": ["Infrastructure / Public Works stakeholders", "Local / Regional Corporation"],
    "Garbage / Illegal Dumping": ["Environmental services", "Regional / Municipal authority", "Community groups"],
    Streetlight: ["Infrastructure / Public Works stakeholders", "Utility provider", "Local / Regional Corporation"],
    "Water Supply": ["Water authority", "Infrastructure / Public Works stakeholders"],
    "Public Safety": ["Local authority", "Relevant regulators", "Community representatives"],
    "Community Facility": ["Local / Regional Corporation", "Community groups"],
    "Noise Complaint": ["Local authority", "Community representatives", "Relevant regulators"],
    "Community Suggestion": ["Local / Regional Corporation", "Community representatives"],
    // Nothing to route a positive story to -- there's no issue to address.
    "Community Appreciation": [],
    Other: ["Local / Regional Corporation"]
  };

  function suggestedResponsePartnersFor(category) {
    return RESPONSE_PARTNERS_BY_CATEGORY[category] || RESPONSE_PARTNERS_BY_CATEGORY.Other;
  }

  function suggestedResponsePartnersText(category) {
    const partners = suggestedResponsePartnersFor(category);
    if (!partners.length) return "Not applicable for this report type.";
    return partners.join(", ");
  }

  function fieldHtml(field) {
    const id = escapeHtml(field.id);
    const label = escapeHtml(field.label);

    if (field.type === "select") {
      return `
        <label class="dynamic-label">
          <span>${label}</span>
          <select id="${id}" name="${id}" data-dynamic-field="true">
            ${(field.options || []).map((option) => `<option value="${escapeHtml(option)}">${escapeHtml(option)}</option>`).join("")}
          </select>
        </label>
      `;
    }

    return `
      <label class="dynamic-label">
        <span>${label}</span>
        <input id="${id}" name="${id}" type="${escapeHtml(field.type || "text")}" placeholder="${escapeHtml(field.placeholder || "")}" data-dynamic-field="true">
      </label>
    `;
  }

  function categoryHelper(category) {
    return ({
      "Road Issue": "Add road name, direction, nearby landmark, and visible impact.",
      "Drainage Issue": "Add blocked drain location, flooding pattern, or standing water details.",
      "Garbage / Illegal Dumping": "Add waste type, location, and whether access is affected.",
      Streetlight: "Add pole number if visible, landmark, and visible condition.",
      "Water Supply": "Add whether this is a leak, low pressure, no water, dirty water, or flooding concern.",
      "Public Safety": "Describe the visible hazard. For emergencies, contact official emergency services first.",
      "Community Facility": "Add facility name, area affected, visible damage, or access concern.",
      "Noise Complaint": "Add approximate time, repeated pattern, location, and visible source if known.",
      "Community Suggestion": "Suggestions help identify community priorities and project ideas.",
      "Community Appreciation": "Share something positive that residents may want to celebrate.",
      Other: "Use Other only when no approved category fits."
    })[category] || "Add details that make the report useful.";
  }

  /* ========================================================
     03. PHOTOS
  ======================================================== */

  function bindPhotos() {
    [STATE.els.photoCamera, STATE.els.photoGallery].forEach((input) => {
      if (!input || input.dataset.ftnPhotoBound === "true") return;

      input.dataset.ftnPhotoBound = "true";
      input.addEventListener("change", async () => {
        // replace:false -- a Camera shot and a Gallery pick both fire this
        // same handler. {replace:true} here previously wiped out whatever
        // was already selected on every new pick, so taking a photo then
        // adding a gallery photo (or vice versa) silently deleted the first
        // one. Selections now accumulate up to MAX_PHOTOS.
        await addPhotoFiles(input.files, { replace: false });
        input.value = "";
      });
    });
  }

  const MAX_VIDEO_SIZE_MB = Number(REPORTS_CONFIG.maxVideoSizeMb || 60);
  const MAX_VIDEO_DURATION_SEC = Number(REPORTS_CONFIG.maxVideoDurationSec || 30);

  // Duration can only be read after the browser loads the file's metadata --
  // unlike size/type, there's no synchronous way to check this before
  // accepting the file. Resolves null (rather than rejecting) if duration
  // can't be determined, so a browser/webview quirk fails open instead of
  // blocking a legitimate video.
  function probeVideoDuration(file) {
    return new Promise((resolve) => {
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;

      const url = URL.createObjectURL(file);
      const cleanup = () => {
        URL.revokeObjectURL(url);
        probe.removeAttribute("src");
      };

      probe.onloadedmetadata = () => {
        const duration = probe.duration;
        cleanup();
        resolve(Number.isFinite(duration) ? duration : null);
      };

      probe.onerror = () => {
        cleanup();
        resolve(null);
      };

      probe.src = url;
    });
  }

  function bindVideo() {
    const input = STATE.els.videoInput;
    if (!input || input.dataset.ftnVideoBound === "true") return;

    input.dataset.ftnVideoBound = "true";
    input.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;

      const looksLikeVideo = file.type?.startsWith("video/") || /\.(mp4|mov|webm|3gp|mkv)$/i.test(file.name || "");
      if (!looksLikeVideo) {
        notify("That file doesn't look like a video. Please choose a video file.", "warning");
        input.value = "";
        return;
      }

      if (file.size > MAX_VIDEO_SIZE_MB * 1024 * 1024) {
        notify(`Video is larger than ${MAX_VIDEO_SIZE_MB}MB. Please choose a shorter clip.`, "warning");
        input.value = "";
        return;
      }

      const duration = await probeVideoDuration(file);
      if (duration !== null && duration > MAX_VIDEO_DURATION_SEC) {
        notify(`Video is longer than ${MAX_VIDEO_DURATION_SEC} seconds. Please choose a shorter clip.`, "warning");
        input.value = "";
        return;
      }

      // Same pattern as news-tips.js's video handling: the file object
      // itself is never persisted to localStorage or sent to Supabase --
      // the current schema stores photos as inline base64 text, which is
      // not viable for video file sizes. Only metadata is kept, clearly
      // labelled, until a real upload/storage path exists.
      STATE.selectedVideo = file;
      renderVideoPreview();
      markEvidenceAcknowledged();
    });
  }

  function clearVideo() {
    if (STATE.videoPreviewUrl) {
      URL.revokeObjectURL(STATE.videoPreviewUrl);
      STATE.videoPreviewUrl = null;
    }
    STATE.selectedVideo = null;
    if (STATE.els.videoInput) STATE.els.videoInput.value = "";
    renderVideoPreview();
  }

  function renderVideoPreview() {
    const target = STATE.els.videoPreview;
    if (!target) return;

    if (STATE.videoPreviewUrl) {
      URL.revokeObjectURL(STATE.videoPreviewUrl);
      STATE.videoPreviewUrl = null;
    }

    target.innerHTML = "";

    const file = STATE.selectedVideo;
    if (!file) return;

    // A muted, non-autoplaying <video> pointed at an in-memory object URL
    // shows the file's real first frame as a thumbnail -- no server round
    // trip, no extra library, and it doubles as proof the file the
    // citizen picked is actually a playable video, not just a file that
    // passed the type/extension check.
    STATE.videoPreviewUrl = URL.createObjectURL(file);

    const item = document.createElement("div");
    item.className = "video-preview-item";
    item.innerHTML = `
      <video class="video-preview-item__thumb" src="${escapeHtml(STATE.videoPreviewUrl)}" muted playsinline preload="metadata"></video>
      <div class="video-preview-item__info">
        <strong>✓ Video Attached</strong>
        <span>${escapeHtml(file.name)} · ${escapeHtml(formatFileSize(file.size))}</span>
      </div>
      <button type="button" class="video-preview-item__remove" aria-label="Remove video">×</button>
    `;

    item.querySelector(".video-preview-item__remove")?.addEventListener("click", () => {
      clearVideo();
      scheduleDraftAutosave();
    });

    target.appendChild(item);
  }

  function formatFileSize(bytes) {
    if (!bytes) return "0 KB";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;
  }

  function bindEvidenceSkip() {
    const button = STATE.els.continueWithoutEvidenceBtn;
    if (!button || button.dataset.ftnEvidenceSkipBound === "true") return;

    button.dataset.ftnEvidenceSkipBound = "true";
    button.addEventListener("click", () => {
      notify("No problem — evidence is optional. You can still submit your report.", "info");
      markEvidenceAcknowledged();
    });
  }

  function markEvidenceAcknowledged() {
    STATE.evidenceAcknowledged = true;
    STATE.els.continueWithoutEvidenceBtn?.classList.add("is-acknowledged");
  }

  function bindContactToggle() {
    const radios = document.querySelectorAll('input[name="contactPreference"]');
    if (!radios.length || radios[0].dataset.ftnContactToggleBound === "true") return;

    radios.forEach((radio) => {
      radio.dataset.ftnContactToggleBound = "true";
      radio.addEventListener("change", updateContactDetailsVisibility);
    });

    updateContactDetailsVisibility();
  }

  function updateContactDetailsVisibility() {
    const group = STATE.els.contactDetailsGroup;
    if (!group) return;

    const wantsContact = document.querySelector('input[name="contactPreference"]:checked')?.value === "contact";
    group.hidden = !wantsContact;
  }

  function isLikelyImageFile(file) {
    if (file.type && file.type.startsWith("image/")) return true;
    // Android's system Photo Picker and some gallery-synced items (cloud
    // backups, WhatsApp, screenshots) can return a File with an empty or
    // unresolved .type even though the underlying content is a valid
    // image -- Camera-captured files almost always have a clean
    // image/jpeg type via FileProvider, which is why this asymmetry only
    // showed up on Gallery. Fall back to the filename extension instead
    // of silently dropping the file with no explanation to the user.
    return /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(file.name || "");
  }

  async function addPhotoFiles(files, options = {}) {
    const all = Array.from(files || []);
    const incoming = all.filter(isLikelyImageFile);
    const rejected = all.length - incoming.length;
    if (rejected > 0) {
      notify(
        rejected === 1
          ? "1 selected file could not be recognized as a photo and was skipped."
          : `${rejected} selected files could not be recognized as photos and were skipped.`,
        "warning"
      );
    }

    const current = options.replace ? [] : STATE.selectedPhotos.slice();
    const remaining = Math.max(0, MAX_PHOTOS - current.length);

    const selected = incoming.slice(0, remaining);

    for (const file of selected) {
      if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
        notify(`Photo ${file.name} is larger than ${MAX_PHOTO_SIZE_MB}MB.`, "warning");
        continue;
      }

      try {
        const compressionStart = Date.now();
        const dataUrl = REPORTS_CONFIG.compressPhotos !== false
          ? await compressImage(file)
          : await fileToDataUrl(file);
        // Anonymous, operational-only timing for future Mission Control --
        // never shown to citizens. See PRIORITY: strengthen anonymous
        // metadata.
        STATE.compressionTimingMs = (STATE.compressionTimingMs || 0) + (Date.now() - compressionStart);

        current.push({
          id: createId(),
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl,
          addedAt: iso()
        });
      } catch (error) {
        console.warn("Photo could not be processed.", error);
        notify("A selected photo could not be processed.", "warning");
      }
    }

    STATE.selectedPhotos = current.slice(0, MAX_PHOTOS);
    renderPhotoPreview();
    scheduleDraftAutosave();
    return STATE.selectedPhotos;
  }

  function removePhoto(photoId) {
    STATE.selectedPhotos = STATE.selectedPhotos.filter((photo) => photo.id !== photoId);
    renderPhotoPreview();
    scheduleDraftAutosave();
  }

  function renderPhotoPreview() {
    const count = STATE.selectedPhotos.length;

    if (STATE.els.photoCounter) {
      STATE.els.photoCounter.textContent = count
        ? `${count}/${MAX_PHOTOS} photo${count === 1 ? "" : "s"} selected`
        : "No photos selected.";
    }

    const target = STATE.els.photoPreview;
    if (!target) return;

    target.innerHTML = "";

    STATE.selectedPhotos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.className = "photo-preview-item";
      item.dataset.photoId = photo.id;

      item.innerHTML = `
        <img src="${escapeHtml(photo.dataUrl)}" alt="Selected report photo ${index + 1}">
        <button type="button" class="photo-remove" aria-label="Remove photo">×</button>
      `;

      item.querySelector("button")?.addEventListener("click", () => removePhoto(photo.id));
      target.appendChild(item);
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("File could not be read."));
      reader.readAsDataURL(file);
    });
  }

  async function compressImage(file) {
    const dataUrl = await fileToDataUrl(file);

    return new Promise((resolve) => {
      const img = new Image();

      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_WIDTH / img.width);
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
      };

      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  /* ========================================================
     04. LOCATION (interactive map picker)

     Nobody should have to understand latitude/longitude. Tapping
     "Choose Location on Map" always opens the same map: it attempts
     GPS first and centers/zooms there with a draggable pin if it
     succeeds, or falls back to a Trinidad-wide view the citizen can
     tap/drag if GPS is unavailable. Either way the citizen only ever
     interacts with a pin -- never a coordinate field. The stored
     report shape is unchanged (latitude/longitude plus the same
     metadata fields already in use): only how those values get set
     has changed.
  ======================================================== */

  const TRINIDAD_CENTER = CONFIG.REGION?.center || { lat: 10.282, lon: -61.4573 };
  const TRINIDAD_ZOOM = CONFIG.REGION ? 13 : 10;
  const GPS_ZOOM = 16;

  // Small, offline, known-community lookup for auto-filling "Community" from
  // GPS/pin coordinates. Not a geocoding service (no network call, no
  // third-party data-sharing decision to make on the citizen's behalf) --
  // just a nearest-match against known points. Coverage is intentionally
  // limited; when nothing is within range the field is simply left for the
  // citizen to type, exactly like today. Coordinates shared with
  // demo-engine.js's own community list.
  const KNOWN_COMMUNITIES = [
    { name: "San Fernando", lat: 10.2820, lon: -61.4573 },
    { name: "Cocoyea", lat: 10.2751, lon: -61.4634 },
    { name: "Mon Repos", lat: 10.2971, lon: -61.4432 },
    { name: "Pleasantville", lat: 10.2706, lon: -61.4452 },
    { name: "Marabella", lat: 10.3071, lon: -61.4441 },
    { name: "Vistabella", lat: 10.2895, lon: -61.4601 },
    { name: "Gulf View", lat: 10.3148, lon: -61.4352 },
    { name: "Palmiste", lat: 10.3182, lon: -61.4618 },
    { name: "South Oropouche", lat: 10.2213, lon: -61.4781 },
    { name: "Claxton Bay", lat: 10.3281, lon: -61.4092 },
    { name: "Gasparillo", lat: 10.2591, lon: -61.4083 },
    { name: "Princes Town", lat: 10.2711, lon: -61.3831 }
  ];
  // Several centroids above (San Fernando/Cocoyea/Mon Repos/Pleasantville/
  // Vistabella) sit only ~2-3km apart. A catch radius that large lets one
  // centrally-located point (Pleasantville) win by a hair for GPS fixes
  // anywhere in that shared zone. Keep the radius tight, and additionally
  // require the winner to be clearly closer than the runner-up -- a near-tie
  // is exactly when guessing is most likely to be wrong, so we leave the
  // field for the citizen to type instead.
  const KNOWN_COMMUNITY_RADIUS_KM = 1.5;
  const KNOWN_COMMUNITY_AMBIGUITY_RATIO = 1.3;

  function nearestKnownCommunity(lat, lon) {
    let best = null;
    let bestDistance = Infinity;
    let runnerUpDistance = Infinity;

    KNOWN_COMMUNITIES.forEach((place) => {
      const distance = haversineKm(lat, lon, place.lat, place.lon);
      if (distance < bestDistance) {
        runnerUpDistance = bestDistance;
        bestDistance = distance;
        best = place;
      } else if (distance < runnerUpDistance) {
        runnerUpDistance = distance;
      }
    });

    if (!best || bestDistance > KNOWN_COMMUNITY_RADIUS_KM) return "";
    if (runnerUpDistance < bestDistance * KNOWN_COMMUNITY_AMBIGUITY_RATIO) return "";
    return best.name;
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bindLocation() {
    const mapButton = STATE.els.locationMapChooserBtn;
    if (!mapButton || mapButton.dataset.ftnLocationBound === "true") return;

    mapButton.dataset.ftnLocationBound = "true";
    mapButton.addEventListener("click", openLocationMap);

    STATE.els.locationHereBtn?.addEventListener("click", useCurrentLocationDirect);
    STATE.els.locationManualBtn?.addEventListener("click", focusManualLocation);

    STATE.els.closeLocationMapBtn?.addEventListener("click", closeLocationMap);
    STATE.els.confirmLocationMapBtn?.addEventListener("click", confirmMapLocation);

    setLocationText("Location not set yet.", "");
  }

  function useCurrentLocationDirect() {
    if (!navigator.geolocation) {
      notify("GPS isn't available on this device. Try Choose Location on Map or Enter Location instead.", "warning");
      return;
    }

    setLocationText("📍 Finding issue location...", "");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;

        STATE.location = {
          status: "captured",
          latitude,
          longitude,
          accuracy: Number(accuracy || 0),
          capturedAt: iso(),
          confidence: gpsAccuracyConfidence(accuracy),
          source: "gps",
          manualAdjustment: false,
          pinUsed: false
        };

        setLocationText("✓ Location Added", "good");
        // No longer auto-fills the Community field from a nearest-match
        // guess -- even with a tight radius, an algorithmic guess can name
        // the wrong neighbouring community and, once wrong, silently
        // overwrite the field with something that reads as "forced" (see
        // applyKnownCommunityIfEmpty's own history). The GPS coordinates
        // themselves are still captured and used for the map pin/location
        // exactly as before; only the community-name guess is removed --
        // the citizen types or confirms their own community.
        showLocationPreview(latitude, longitude);
        scheduleDraftAutosave();
        emit("reports:locationCaptured", { location: STATE.location });
      },
      (error) => {
        // Denied permission gets the specific, friendly message; any other
        // GPS failure (unavailable/timeout) still explains what happened
        // and what to do next -- never a silent no-op either way.
        setLocationText(
          error?.code === 1
            ? "Location not added. You can choose a map location or enter details manually."
            : `${locationError(error)} Try Choose Location on Map or Enter Location instead.`,
          "warning"
        );
      },
      {
        enableHighAccuracy: REPORTS_CONFIG.gps?.highAccuracy !== false,
        timeout: Number(REPORTS_CONFIG.gps?.timeoutMs || 12000),
        maximumAge: Number(REPORTS_CONFIG.gps?.maximumAgeMs || 60000)
      }
    );
  }

  function focusManualLocation() {
    setLocationText("Add location details to help route your report.", "");
    hideLocationPreview();
    STATE.els.community?.focus();
  }

  // Small, non-interactive Leaflet preview (reuses the already-loaded map
  // library, no external static-map image service / no extra network
  // dependency) so a citizen can see confirmation of exactly where their
  // pin landed, without needing to reopen the picker.
  function showLocationPreview(lat, lon) {
    const container = STATE.els.locationPreviewMap;
    if (!container || typeof window.L === "undefined") return;

    container.hidden = false;

    requestAnimationFrame(() => {
      if (!STATE.locationPreview.map) {
        STATE.locationPreview.map = window.L.map(container, {
          attributionControl: false,
          zoomControl: false,
          dragging: false,
          scrollWheelZoom: false,
          doubleClickZoom: false,
          boxZoom: false,
          keyboard: false,
          tap: false
        });

        window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "© OpenStreetMap contributors"
        }).addTo(STATE.locationPreview.map);
      }

      STATE.locationPreview.map.invalidateSize();
      STATE.locationPreview.map.setView([lat, lon], GPS_ZOOM);

      if (STATE.locationPreview.marker) {
        STATE.locationPreview.marker.setLatLng([lat, lon]);
      } else {
        STATE.locationPreview.marker = window.L.marker([lat, lon], { interactive: false }).addTo(STATE.locationPreview.map);
      }
    });
  }

  function hideLocationPreview() {
    const container = STATE.els.locationPreviewMap;
    if (container) container.hidden = true;
  }

  function applyKnownCommunityIfEmpty(lat, lon) {
    const match = nearestKnownCommunity(lat, lon);
    if (!match) return;

    const communityInput = STATE.els.community;
    if (communityInput && !communityInput.value.trim()) {
      communityInput.value = match;
    }
  }

  function openLocationMap() {
    const modal = STATE.els.locationMapModal;
    if (!modal || typeof window.L === "undefined") {
      // Leaflet failed to load (e.g. no network on first-ever launch
      // before the app shell is cached) -- fail honestly rather than
      // silently doing nothing.
      notify("The map couldn't load. Check your connection and try again.", "warning");
      return;
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    setMapHelp("📍 Finding issue location...");

    // Leaflet can't measure a container that was display:none, so it
    // must be sized *after* the modal becomes visible.
    requestAnimationFrame(() => {
      ensureMap();
      STATE.mapPicker.map.invalidateSize();
      attemptGpsThenPlacePin();
    });
  }

  function closeLocationMap() {
    const modal = STATE.els.locationMapModal;
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
  }

  function ensureMap() {
    if (STATE.mapPicker.map) return STATE.mapPicker.map;

    const container = STATE.els.locationMapContainer;
    if (!container) return null;

    const map = window.L.map(container, {
      attributionControl: true,
      zoomControl: true
    }).setView([TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon], TRINIDAD_ZOOM);

    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "© OpenStreetMap contributors"
    }).addTo(map);

    map.on("click", (event) => {
      placePin(event.latlng.lat, event.latlng.lng);
      STATE.mapPicker.pinMoved = true;
    });

    STATE.mapPicker.map = map;
    return map;
  }

  function attemptGpsThenPlacePin() {
    STATE.mapPicker.gpsSucceeded = false;
    STATE.mapPicker.pinMoved = false;
    STATE.mapPicker.gpsLocation = null;

    if (!navigator.geolocation) {
      setMapHelp("GPS isn't available on this device. Tap the map or drag the pin to set the location.");
      placePin(TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon);
      STATE.mapPicker.map.setView([TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon], TRINIDAD_ZOOM);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        STATE.mapPicker.gpsSucceeded = true;
        STATE.mapPicker.gpsLocation = { latitude, longitude, accuracy: Number(accuracy || 0) };

        STATE.mapPicker.map.setView([latitude, longitude], GPS_ZOOM);
        placePin(latitude, longitude);
        showAccuracyCircle(latitude, longitude, accuracy);

        setMapHelp("Adding location details to help route your report. Drag the pin if it isn't quite right.");
      },
      (error) => {
        setMapHelp(`${locationError(error)} Tap the map or drag the pin to set the location.`);
        placePin(TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon);
        STATE.mapPicker.map.setView([TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon], TRINIDAD_ZOOM);
      },
      {
        enableHighAccuracy: REPORTS_CONFIG.gps?.highAccuracy !== false,
        timeout: Number(REPORTS_CONFIG.gps?.timeoutMs || 12000),
        maximumAge: Number(REPORTS_CONFIG.gps?.maximumAgeMs || 60000)
      }
    );
  }

  function placePin(lat, lon) {
    const map = STATE.mapPicker.map;
    if (!map) return;

    if (STATE.mapPicker.marker) {
      STATE.mapPicker.marker.setLatLng([lat, lon]);
      return;
    }

    const marker = window.L.marker([lat, lon], { draggable: true }).addTo(map);
    marker.on("dragend", () => {
      STATE.mapPicker.pinMoved = true;
    });

    STATE.mapPicker.marker = marker;
  }

  function showAccuracyCircle(lat, lon, accuracyMeters) {
    const map = STATE.mapPicker.map;
    if (!map || !accuracyMeters) return;

    if (STATE.mapPicker.accuracyCircle) {
      STATE.mapPicker.accuracyCircle.setLatLng([lat, lon]);
      STATE.mapPicker.accuracyCircle.setRadius(accuracyMeters);
      return;
    }

    STATE.mapPicker.accuracyCircle = window.L.circle([lat, lon], {
      radius: accuracyMeters,
      color: "#3b82f6",
      fillColor: "#3b82f6",
      fillOpacity: 0.15,
      weight: 1
    }).addTo(map);
  }

  function setMapHelp(message) {
    if (STATE.els.locationMapHelp) STATE.els.locationMapHelp.textContent = message;
  }

  function confirmMapLocation() {
    const marker = STATE.mapPicker.marker;
    if (!marker) {
      notify("Set a location on the map first.", "warning");
      return;
    }

    const { lat, lng } = marker.getLatLng();
    const picker = STATE.mapPicker;
    const usedGpsAsIs = picker.gpsSucceeded && !picker.pinMoved;
    const accuracy = usedGpsAsIs ? (picker.gpsLocation?.accuracy ?? null) : null;

    STATE.location = {
      status: usedGpsAsIs ? "captured" : "manual",
      latitude: lat,
      longitude: lng,
      accuracy,
      capturedAt: iso(),
      confidence: usedGpsAsIs ? gpsAccuracyConfidence(accuracy) : "manual",
      source: picker.gpsSucceeded ? "gps" : "map",
      manualAdjustment: !usedGpsAsIs,
      pinUsed: true
    };

    setLocationText("✓ Location Added", "good");

    // Same removal as useCurrentLocationDirect() above -- the map pin
    // still lands on the real GPS/dragged position, only the automatic
    // community-name guess is gone.
    showLocationPreview(lat, lng);
    closeLocationMap();
    scheduleDraftAutosave();
    emit("reports:locationCaptured", { location: STATE.location });
  }

  function gpsAccuracyConfidence(accuracyMeters) {
    const accuracy = Number(accuracyMeters || 0);
    const good = Number(REPORTS_CONFIG.gps?.goodAccuracyMeters || 25);
    const acceptable = Number(REPORTS_CONFIG.gps?.acceptableAccuracyMeters || 100);
    return accuracy <= good ? "high" : accuracy <= acceptable ? "medium" : "low";
  }

  function locationError(error) {
    if (error?.code === 1) return "GPS permission wasn't granted.";
    if (error?.code === 2) return "GPS couldn't find a position.";
    if (error?.code === 3) return "GPS took too long to respond.";
    return "GPS couldn't find a position.";
  }

  function setLocationText(message, tone) {
    const el = STATE.els.locationText;
    if (!el) return;

    el.textContent = message;
    el.classList.remove("location-good", "location-warning");

    if (tone === "good") el.classList.add("location-good");
    if (tone === "warning") el.classList.add("location-warning");
  }

  /* ========================================================
     05. DRAFTS
  ======================================================== */

  function bindDrafts() {
    const button = STATE.els.draftBtn;
    if (!button || button.dataset.ftnDraftBound === "true") return;

    button.dataset.ftnDraftBound = "true";
    button.addEventListener("click", () => {
      const draft = saveDraft();
      notify(`Draft saved: ${draft.title || "Untitled Report"}.`, "success");
    });
  }

  function scheduleDraftAutosave() {
    clearTimeout(STATE.autosaveTimer);
    STATE.autosaveTimer = setTimeout(() => {
      if (!hasDraftContent()) return;
      saveDraft({ autosave: true });
    }, 1200);
  }

  function saveDraft(options = {}) {
    const input = getFormInput();
    const draftId = input.id || currentDraftId() || createId();

    const draft = {
      ...input,
      id: draftId,
      isDraft: true,
      autosave: Boolean(options.autosave),
      updatedAt: iso(),
      photos: STATE.selectedPhotos,
      location: STATE.location
    };

    STATE.drafts = [
      draft,
      ...STATE.drafts.filter((item) => item.id !== draftId)
    ].slice(0, Number(CONFIG.PERFORMANCE?.maxHistoryItems || 100));

    writeModeJson(DRAFTS_KEY, STATE.drafts);
    renderDrafts();

    emit("reports:draftSaved", { draft });
    return draft;
  }

  function loadDraft(draftId) {
    const draft = STATE.drafts.find((item) => item.id === draftId);
    if (!draft) return null;

    setValue(STATE.els.title, draft.title);
    setValue(STATE.els.category, draft.category);
    setValue(STATE.els.community, draft.community);
    setValue(STATE.els.landmark, draft.landmark);
    setValue(STATE.els.description, draft.description);
    setValue(STATE.els.additionalDetails, draft.additionalDetails);
    setValue(STATE.els.severity, draft.severity);

    renderDynamicFields();
    updatePublicSafetyNotice();

    setValue(document.getElementById("estimatedSize"), draft.estimatedSize || "Unknown");
    Object.entries(draft.dynamicFields || {}).forEach(([key, value]) => {
      const el = document.querySelector(`[name="${cssEscape(key)}"], #${cssEscape(key)}`);
      if (el) el.value = value;
    });

    STATE.selectedPhotos = Array.isArray(draft.photos) ? draft.photos : [];
    STATE.location = draft.location || null;

    renderPhotoPreview();

    if (STATE.location?.latitude != null && STATE.location?.longitude != null) {
      setLocationText("✓ Location Added", "good");
      showLocationPreview(STATE.location.latitude, STATE.location.longitude);
    }

    STATE.els.form?.setAttribute("data-current-draft-id", draft.id);
    window.FTNUI?.showSection?.("report");

    return draft;
  }

  function deleteDraft(draftId) {
    STATE.drafts = STATE.drafts.filter((draft) => draft.id !== draftId);
    writeModeJson(DRAFTS_KEY, STATE.drafts);
    renderDrafts();
    emit("reports:draftDeleted", { draftId });
    return true;
  }

  function getDrafts() {
    return STATE.drafts.slice();
  }

  function renderDrafts() {
    const target = document.querySelector("#draftsList, [data-drafts-list]");
    if (!target) return;

    if (!STATE.drafts.length) {
      target.innerHTML = `<div class="empty-state">No saved drafts.</div>`;
      return;
    }

    target.innerHTML = STATE.drafts.map((draft) => `
      <article class="draft-card" data-draft-id="${escapeHtml(draft.id)}">
        <h3>${escapeHtml(draft.title || "Untitled Draft")}</h3>
        <p>${escapeHtml(draft.community || "No community listed.")}</p>
        <div class="card-actions">
          <button type="button" class="secondary small" data-load-draft="${escapeHtml(draft.id)}">Open</button>
          <button type="button" class="secondary small" data-delete-draft="${escapeHtml(draft.id)}">Delete</button>
        </div>
      </article>
    `).join("");
  }

  function currentDraftId() {
    return STATE.els.form?.getAttribute("data-current-draft-id") || "";
  }

  function hasDraftContent() {
    return Boolean(
      getValue(STATE.els.title) ||
      getValue(STATE.els.community) ||
      getValue(STATE.els.description) ||
      STATE.selectedPhotos.length ||
      STATE.selectedVideo ||
      (STATE.location?.latitude != null)
    );
  }

  /* ========================================================
     06. SUBMIT REPORT
  ======================================================== */

  async function submitReport(event) {
    event?.preventDefault();
    if (CONFIG.LOCAL_REVIEW && !window.FTNAgreement?.hasCurrent()) return false;

    if (STATE.submitting) return false;

    if (Date.now() - STATE.lastSubmitAt < Number(CONFIG.SECURITY?.rateLimits?.reportSubmitMs || 3000)) {
      notify("Please wait a moment before submitting again.", "warning");
      return false;
    }

    const validation = validateReportInput();
    if (!validation.ok) {
      notify(validation.message, "warning");
      validation.element?.focus?.();
      return false;
    }

    const report = createReport(getFormInput());

    // A blocking window.confirm() here previously stalled submission
    // indefinitely on Android (measured ~17s hangs during device
    // profiling) and read as distrustful toward a citizen who may simply
    // be reporting a recurrence. Duplicate detection informs rather than
    // gates the submission -- showDuplicateModal() is async/dismissible
    // (not a blocking dialog) and its own Close/X handler still proceeds
    // to a normal new-report submission, so this can never stall the flow
    // the way the old window.confirm() did.
    const duplicate = findPossibleDuplicate(report);
    if (duplicate) {
      showDuplicateModal(duplicate, report);
      return report;
    }

    STATE.pendingReport = report;
    showReviewModal(report);
    return report;
  }

  async function finalizeSubmission(report) {
    STATE.submitting = true;
    STATE.lastSubmitAt = Date.now();
    setSubmitState(true);

    try {
      if (CONFIG.LOCAL_REVIEW) {
        saveLocal(report);
        completeSubmission(report);
        return report;
      }

      if (getMode() === "preview") {
        const previewReport = markPreviewReport(report);
        await savePreviewReport(previewReport);
        completeSubmission(previewReport);
        return previewReport;
      }

      saveLocal(preport(report));

      if (navigator.onLine && STATE.supabaseReady) {
        const uploadStart = Date.now();
        try {
          await saveRemote(report);
          report.syncStatus = "synced";
          report.metadata.uploadDurationMs = Date.now() - uploadStart;
          report.metadata.retryCount = 0;
        } catch (error) {
          // A structured error.code means Supabase/Postgres actually
          // received and rejected the request (RLS, validation, schema) --
          // retrying the identical payload will never succeed, so this is
          // NOT the same situation as a transient network failure. No
          // error.code means the request never got a response at all
          // (offline mid-request, timeout, DNS) -- genuinely worth queuing
          // for retry, exactly as before.
          if (error?.code) {
            console.error("Report submission permanently rejected by server. Not queued for retry.", error);
            notify("Your report could not be submitted (it was rejected by the server). Please check your details and try again.", "error");
            return false;
          }

          enqueueOffline(report);
          report.syncStatus = "queued";
          report.metadata.uploadDurationMs = Date.now() - uploadStart;
          report.metadata.retryCount = 1;
          console.warn("Remote save failed. Report queued.", error);
        }
      } else {
        enqueueOffline(report);
        report.syncStatus = "queued";
        report.metadata.uploadDurationMs = null;
        report.metadata.retryCount = 0;
      }

      completeSubmission(report);
      return report;
    } catch (error) {
      console.error("Report submission failed.", error);
      notify("The report could not be submitted. Please try again.", "error");
      return false;
    } finally {
      STATE.submitting = false;
      setSubmitState(false);
      updateOfflineStatus();
    }
  }

  /* ========================================================
     06B. PRE-SUBMIT REVIEW
  ======================================================== */

  function reviewRow(label, value) {
    return `<div class="review-summary-row"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value || "—")}</dd></div>`;
  }

  function evidenceReviewLine(report) {
    const parts = [];
    if (report.photos?.length) parts.push(`📷 Photos: ${report.photos.length}`);
    // Only counted if actually captured/validated -- see bindVideo()'s
    // type/size checks. Line is omitted entirely rather than shown as
    // "Video: None", matching the requirement not to display a video
    // count when no video exists.
    if (report.evidence?.hasVideo) parts.push("🎥 Video: Attached");
    return parts.length ? parts.join("  ") : "None provided";
  }

  // A short, plainly-worded summary built from the report's own fields --
  // not a real AI/model call (this app has no backend LLM integration to
  // call), so it is deliberately never labelled "AI" anywhere in the UI,
  // consistent with this codebase's existing public-language rule (see
  // this file's header and home.js's). Never states or implies an outcome
  // -- "may require" only, never "will be" / "has been sent to".
  const SUMMARY_TOPIC_BY_CATEGORY = {
    "Road Issue": "infrastructure",
    "Drainage Issue": "drainage maintenance",
    "Garbage / Illegal Dumping": "environmental cleanup",
    Streetlight: "utility repair",
    "Water Supply": "water service",
    "Public Safety": "safety review",
    "Community Facility": "facility maintenance",
    "Noise Complaint": "local authority",
    "Community Suggestion": "community planning",
    "Community Appreciation": "",
    Other: "further review"
  };

  function buildCommunityReportSummary(report) {
    const category = report.category || "Community Report";
    const community = report.community ? ` near ${report.community}` : "";

    const evidenceNote = report.photos?.length && report.evidence?.hasVideo
      ? " Photo and video evidence provided."
      : report.photos?.length
        ? " Photo evidence provided."
        : report.evidence?.hasVideo
          ? " Video evidence provided."
          : "";

    const topic = SUMMARY_TOPIC_BY_CATEGORY[category];
    const closing = topic ? ` This issue may require ${topic} attention.` : "";

    return `${category} reported${community}.${evidenceNote}${closing}`.trim();
  }

  function showReviewModal(report) {
    const modal = STATE.els.reviewModal;
    const list = STATE.els.reviewSummaryList;
    if (!modal || !list) {
      // No review UI present in this build -- fall back to submitting
      // directly rather than silently dropping the report.
      finalizeSubmission(report);
      return;
    }

    const summaryEl = STATE.els.reviewCommunitySummary;
    if (summaryEl) summaryEl.textContent = buildCommunityReportSummary(report);

    list.innerHTML = [
      reviewRow("Issue Type", report.category),
      reviewRow("Location", [report.community, report.landmark].filter(Boolean).join(" — ")),
      reviewRow("Description", report.description),
      report.estimatedSize !== "Unknown" ? reviewRow("Estimated extent", report.estimatedSize) : "",
      reviewRow("Evidence", evidenceReviewLine(report)),
      reviewRow("Potentially Relevant Stakeholders", suggestedResponsePartnersText(report.category))
    ].join("");

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
  }

  function closeReviewModal() {
    const modal = STATE.els.reviewModal;
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
  }

  function confirmReviewSubmit() {
    const report = STATE.pendingReport;
    closeReviewModal();
    if (!report) return;

    STATE.pendingReport = null;
    finalizeSubmission(report);
  }

  function bindReviewModal() {
    const confirmBtn = STATE.els.confirmSubmitBtn;
    if (!confirmBtn || confirmBtn.dataset.ftnReviewBound === "true") return;

    confirmBtn.dataset.ftnReviewBound = "true";
    confirmBtn.addEventListener("click", confirmReviewSubmit);
    STATE.els.editReportBtn?.addEventListener("click", closeReviewModal);
    STATE.els.closeReviewModalBtn?.addEventListener("click", closeReviewModal);
  }

  /* ========================================================
     06C. SIMILAR ISSUE FOUND (duplicate detection choice)
     Reuses findPossibleDuplicate() unchanged (already-tuned category +
     location/community + title-similarity logic). This is an async,
     dismissible modal, never a blocking dialog -- see the comment on
     submitReport()'s duplicate-check call and index.html's modal markup
     for why (a prior window.confirm() here caused ~17s Android hangs).
  ======================================================== */

  function showDuplicateModal(duplicate, newReport) {
    const modal = STATE.els.duplicateFoundModal;
    const list = STATE.els.duplicateFoundSummary;
    if (!modal || !list) {
      // No duplicate-prompt UI present in this build -- fall back to the
      // original, already-safe informational toast rather than silently
      // dropping the duplicate signal or the submission itself.
      notify("This looks similar to a recent report — recorded as a separate occurrence in case it's new or ongoing.", "info");
      STATE.pendingReport = newReport;
      showReviewModal(newReport);
      return;
    }

    STATE.pendingDuplicate = { duplicate, newReport };

    const distanceLabel =
      isFiniteNumber(newReport.latitude) && isFiniteNumber(newReport.longitude) &&
      isFiniteNumber(duplicate.latitude) && isFiniteNumber(duplicate.longitude)
        ? `About ${Math.round(distanceMeters(newReport.latitude, newReport.longitude, duplicate.latitude, duplicate.longitude))}m away`
        : "Nearby";

    list.innerHTML = [
      reviewRow("Category", duplicate.category),
      reviewRow("Approximate Distance", distanceLabel),
      reviewRow("Existing Report", duplicate.caseNumber),
      reviewRow("Confirmations", String(duplicate.confirmations || 0))
    ].join("");

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
  }

  function closeDuplicateModal() {
    const modal = STATE.els.duplicateFoundModal;
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
  }

  function confirmExistingIssueFromDuplicate() {
    const pending = STATE.pendingDuplicate;
    closeDuplicateModal();
    if (!pending) return;

    STATE.pendingDuplicate = null;
    confirmReport(pending.duplicate.caseNumber);
  }

  // Also used as the modal's Close/X handler -- dismissing this prompt
  // must never leave the citizen's submission stuck. "Do nothing" isn't a
  // safe default here; proceeding as a new report is.
  function submitNewReportFromDuplicate() {
    const pending = STATE.pendingDuplicate;
    closeDuplicateModal();
    if (!pending) return;

    STATE.pendingDuplicate = null;
    STATE.pendingReport = pending.newReport;
    showReviewModal(pending.newReport);
  }

  function bindDuplicateModal() {
    const confirmBtn = STATE.els.confirmExistingIssueBtn;
    if (!confirmBtn || confirmBtn.dataset.ftnDuplicateBound === "true") return;

    confirmBtn.dataset.ftnDuplicateBound = "true";
    confirmBtn.addEventListener("click", confirmExistingIssueFromDuplicate);
    STATE.els.submitNewReportBtn?.addEventListener("click", submitNewReportFromDuplicate);
    STATE.els.closeDuplicateFoundBtn?.addEventListener("click", submitNewReportFromDuplicate);
  }

  /* ========================================================
     06D. COMMUNITY VERIFICATION MODAL
  ======================================================== */

  function showVerificationModal(caseNumber) {
    const modal = STATE.els.verificationModal;
    if (!modal) return;

    // Demo Mode's Activity Feed cards are sourced from demo-engine.js's own
    // separate dataset (see dashboard.js's getInitialReports()), not from
    // this module's STATE.reports -- findReport() can never locate them,
    // so submitVerification() would otherwise fail silently after the
    // citizen already went through the modal. Check reachability up front
    // instead, so a demo report gets a clear, honest message rather than a
    // modal that quietly does nothing on submit.
    if (!findReport(caseNumber)) {
      notify("This case is unavailable for verification.", "info");
      return;
    }

    STATE.pendingVerificationCaseNumber = caseNumber;
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
  }

  function closeVerificationModal() {
    const modal = STATE.els.verificationModal;
    if (!modal) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    STATE.pendingVerificationCaseNumber = null;
  }

  function bindVerificationModal() {
    const modal = STATE.els.verificationModal;
    if (!modal || modal.dataset.ftnVerificationBound === "true") return;
    modal.dataset.ftnVerificationBound = "true";

    modal.addEventListener("click", (event) => {
      const responseBtn = event.target.closest("[data-verification-response]");
      if (responseBtn) {
        const caseNumber = STATE.pendingVerificationCaseNumber;
        const response = responseBtn.getAttribute("data-verification-response");
        closeVerificationModal();
        if (caseNumber) submitVerification(caseNumber, response);
      }
    });

    STATE.els.closeVerificationModalBtn?.addEventListener("click", closeVerificationModal);
  }

  function createReport(input = {}) {
    const now = iso();
    const photos = STATE.selectedPhotos.map((photo) => photo.dataUrl || photo).filter(Boolean);
    const category = input.category || "Other";
    const caseNumber = createCaseNumber();

    const report = {
      id: createId(),
      caseNumber,
      title: input.title,
      category,
      issueType: category,
      community: input.community,
      landmark: input.landmark,
      description: input.description,
      additionalDetails: input.additionalDetails || "",
      severity: input.severity || "Medium",
      estimatedSize: input.estimatedSize || "Unknown",
      status: "reported",
      lifecycleStatus: "submitted",
      // Admin-resolution foundation -- data model only in this pass (no UI
      // sets these yet; a future Mission Control pass will). Additive
      // defaults so existing code paths that don't know about them are
      // completely unaffected.
      adminNotes: [],
      assignedDepartment: null,
      resolutionTimestamp: null,
      verificationRequested: false,
      created_at: now,
      updated_at: now,
      photo_data_url: photos[0] || "",
      photos,
      latitude: STATE.location?.latitude ?? null,
      longitude: STATE.location?.longitude ?? null,
      location: {
        humanLocation: input.community,
        landmark: input.landmark,
        gps: STATE.location,
        locationConfidence: locationConfidence(input.community, STATE.location)
      },
      reporter_name: input.reporterName,
      reporter_contact: input.reporterContact,
      reporter_phone: input.reporterPhone,
      reporter_email: input.reporterEmail,
      contactPreference: input.contactPreference,
      confirmations: 0,
      followers: 0,
      reportKind: reportKindForCategory(category),
      dynamicFields: input.dynamicFields || {},
      evidence: buildEvidence(input, photos),
      // source is additive -- existing/old timeline entries elsewhere in
      // the app that don't have it are still perfectly valid; nothing reads
      // it as required.
      timeline: [
        {
          status: "reported",
          label: "Reported",
          at: now,
          note: "Report submitted to Sando Connect.",
          source: "citizen"
        }
      ],
      metadata: {
        platformVersion: VERSION,
        dataModelVersion: "1.0.0",
        finalCategory: category,
        evidenceScore: calculateEvidenceScore(input, photos),
        dataIntegrityScore: calculateDataIntegrityScore(input, photos),
        locationConfidence: locationConfidence(input.community, STATE.location),
        likelyDuplicate: Boolean(findPossibleDuplicateShallow(input)),
        preview: getMode() === "preview",
        // Anonymous, operational metadata for future Mission Control only --
        // never rendered to citizens anywhere in the app.
        locationSource: STATE.location?.source || "none",
        gpsAccuracy: STATE.location?.accuracy ?? null,
        manualLocationAdjustment: Boolean(STATE.location?.manualAdjustment),
        pinUsed: Boolean(STATE.location?.pinUsed),
        submissionTimingMs: STATE.formOpenedAt ? Date.now() - STATE.formOpenedAt : null,
        compressionTimingMs: STATE.compressionTimingMs || 0,
        deviceMetadata: collectDeviceMetadata(),
        // Best-effort match against KNOWN_COMMUNITIES by GPS proximity --
        // never overwrites or auto-fills the citizen's own typed
        // `community` field (that auto-fill was deliberately removed, see
        // applyKnownCommunityIfEmpty()'s comment). This is purely
        // additive: a name a future intelligence layer can join against
        // public.communities (supabase_migration_pass3) to backfill
        // issues.community_id, without the client needing a live lookup
        // or the citizen's free text changing in any way. Empty string
        // when there's no confident match (same "leave it for the citizen"
        // behavior nearestKnownCommunity() already had).
        matchedCommunityName: STATE.location?.latitude != null && STATE.location?.longitude != null
          ? nearestKnownCommunity(STATE.location.latitude, STATE.location.longitude) || null
          : null
      },
      privacy: {
        analyticsUsesIdentity: false,
        contactUsedForFollowUpOnly: input.contactPreference === "contact"
      }
    };

    report.metadata.heatScore = calculateHeatScore(report);
    report.metadata.confidenceScore = calculateConfidenceScore(report);
    report.evidenceCount = evidenceCount(report);

    return normalizeReport(report);
  }

  function validateReportInput() {
    const input = getFormInput();
    const rules = REPORTS_CONFIG.validation || {};

    if (rules.requireTitle !== false && input.title.length < Number(rules.minTitleLength || 3)) {
      return { ok: false, message: "Please enter a short report title.", element: STATE.els.title };
    }

    if (rules.requireCategory !== false && !input.category) {
      return { ok: false, message: "Please choose an issue type.", element: STATE.els.category };
    }

    if (rules.requireCommunity !== false && !input.community) {
      return { ok: false, message: "Please enter the community or location.", element: STATE.els.community };
    }

    if (rules.requireDescription !== false && input.description.length < Number(rules.minDescriptionLength || 10)) {
      return { ok: false, message: "Please describe what is happening.", element: STATE.els.description };
    }

    return { ok: true };
  }

  function getFormInput() {
    const contactPreference =
      document.querySelector('input[name="contactPreference"]:checked')?.value ||
      (STATE.els.contactMe?.checked ? "contact" : "anonymous");

    // Phone/email keep their raw punctuation (+, -, (), @, .) -- only
    // trimmed, never case- or punctuation-normalized.
    //
    // Gated on contactPreference: updateContactDetailsVisibility() only
    // toggles these fields' hidden state, it never clears typed values, so
    // a citizen who types contact info under "contact me" and then
    // switches back to "anonymous" before submitting would otherwise still
    // have that data read here and written to the report. This is the
    // single choke point everything downstream (buildReport, metadata,
    // Supabase payload) consumes, so gating here is enough to keep an
    // anonymous submission genuinely anonymous.
    const wantsContact = contactPreference === "contact";
    const reporterPhone = wantsContact ? getValue(STATE.els.reporterPhone) : "";
    const reporterEmail = wantsContact ? getValue(STATE.els.reporterEmail) : "";
    const reporterContact = wantsContact ? [reporterPhone, reporterEmail].filter(Boolean).join(" | ") : "";

    return {
      id: currentDraftId(),
      title: normalizeLocationText(getValue(STATE.els.title)),
      category: getValue(STATE.els.category),
      issueType: getValue(STATE.els.category),
      community: normalizeLocationText(getValue(STATE.els.community)),
      landmark: normalizeLocationText(getValue(STATE.els.landmark)),
      description: normalizeFreeText(getValue(STATE.els.description)),
      additionalDetails: normalizeFreeText(getValue(STATE.els.additionalDetails)),
      // Sourced from the single merged "How Urgent Is This?" dynamic field
      // (id="urgency") rather than a separate Severity control -- see
      // dynamicFieldsFor(). Positive categories (no urgency field shown)
      // default to Medium, same default the old standalone select used.
      severity: document.getElementById("urgency")?.value || "Medium",
      estimatedSize: getValue(document.getElementById("estimatedSize")) || "Unknown",
      contactPreference,
      reporterName: wantsContact ? normalizeContactText(getValue(STATE.els.reporterName)) : "",
      reporterContact,
      reporterPhone,
      reporterEmail,
      dynamicFields: collectDynamicFields()
    };
  }

  function collectDynamicFields() {
    const output = {};

    STATE.els.dynamicFields?.querySelectorAll("input, select, textarea").forEach((field) => {
      output[field.name || field.id] = field.value || "";
    });

    return output;
  }

  function completeSubmission(report) {
    STATE.lastReport = report;

    removeCurrentDraft();
    saveHistory(report);
    renderHistory();
    resetForm();

    emit("report:created", { report });
    emit("reports:updated", { reports: STATE.reports });

    window.FTNDashboard?.addReport?.(report);
    window.FTNIntegration?.refresh?.({ reason: "report-created" });
    // notifications.js's own report:created kernel listener already shows
    // the submission toast — an extra direct call here would double it up.
    window.FTNUI?.renderSuccessState?.(report);

    showSuccessSection();

    if (STATE.els.caseNumber) STATE.els.caseNumber.textContent = report.caseNumber;
    const savedAt = document.getElementById("successSavedAt");
    const copied = document.getElementById("successReceiptStatus");
    if (savedAt) {
      const date = new Date(report.created_at);
      const hasDate = Number.isFinite(date.getTime());
      savedAt.hidden = !hasDate;
      savedAt.textContent = hasDate ? new Intl.DateTimeFormat("en-TT", {
        dateStyle: "medium", timeStyle: "short", timeZone: "America/Port_of_Spain"
      }).format(date) + " AST" : "";
    }
    if (copied) copied.textContent = "";
    const copyButton = document.getElementById("copyLastCaseBtn");
    if (copyButton) {
      copyButton.onclick = async () => {
        try {
          await navigator.clipboard.writeText(report.caseNumber);
          if (copied) copied.textContent = "Reference copied.";
        } catch {
          if (copied) copied.textContent = "Copy the case number shown above.";
        }
      };
    }
    const saveReceipt = document.getElementById("saveReportReceiptBtn");
    if (saveReceipt) {
      saveReceipt.onclick = () => saveReceiptImage(report.caseNumber, savedAt?.textContent, CONFIG.LOCAL_REVIEW, copied);
    }
    renderSuccessResponsePartners(report);
    renderSuccessSyncStatus();
  }

  function receiptImage(reference, date, review) {
    const canvas = document.createElement("canvas");
    canvas.width = 960;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image export is unavailable");
    ctx.fillStyle = "#111112";
    ctx.fillRect(0, 0, 960, 640);
    ctx.fillStyle = "#e7324c";
    ctx.fillRect(60, 61, 5, 58);
    ctx.fillStyle = "#f5f1ea";
    ctx.font = "600 42px system-ui, sans-serif";
    ctx.fillText("Sando Connect", 85, 107, 790);
    ctx.font = "52px Georgia, serif";
    ctx.fillText("Report receipt", 60, 216, 840);
    ctx.strokeStyle = "#676268";
    ctx.beginPath();
    ctx.moveTo(60, 252);
    ctx.lineTo(900, 252);
    ctx.stroke();
    ctx.fillStyle = "#d2cbcc";
    ctx.font = "25px system-ui, sans-serif";
    ctx.fillText("Case reference", 60, 319, 840);
    ctx.fillStyle = "#f5f1ea";
    ctx.font = "600 56px system-ui, sans-serif";
    ctx.fillText(reference, 60, 393, 840);
    ctx.fillStyle = "#d2cbcc";
    ctx.font = "28px system-ui, sans-serif";
    if (date) ctx.fillText(date, 60, 457, 840);
    ctx.fillText(review ? "Review report saved on this device." : "Find your report in My Reports.", 60, 556, 840);
    const bytes = Uint8Array.from(atob(canvas.toDataURL("image/png").split(",")[1]), (char) => char.charCodeAt(0));
    const name = "sando-connect-" + reference.replace(/[^a-z0-9-]/gi, "-") + ".png";
    return new File([bytes], name, { type: "image/png" });
  }

  async function saveReceiptImage(reference, date, review, status) {
    const announce = (message) => { if (status) status.textContent = message; };
    try {
      const file = receiptImage(reference, date, review);
      const share = { files: [file] };
      if (navigator.share && navigator.canShare?.(share)) {
        announce("Choose Save Image or a photo app when offered by your device.");
        try {
          await navigator.share(share);
          return;
        } catch (error) {
          if (error?.name === "AbortError") {
            announce("");
            return;
          }
        }
      }

      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      announce("Receipt downloaded as a PNG. Open it from Downloads and save it to Photos or Gallery.");
    } catch {
      announce("This browser could not save the image. You can still copy the reference.");
    }
  }

  // The success screen's "next steps" text previously said the same thing
  // in Demo Mode and Live Mode -- "will sync automatically" is only true
  // in Live Mode; a Demo Mode report never reaches a server at all. Same
  // wording in both cases misleads a first-time user into thinking a demo
  // report is real.
  function renderSuccessSyncStatus() {
    const el = document.querySelector("#successSyncStatus");
    if (!el) return;
    if (CONFIG.LOCAL_REVIEW) {
      el.textContent = "Your report is saved on this device.";
      return;
    }
    el.textContent = getMode() === "live"
      ? "It will sync automatically the next time you're online."
      : "Your report is saved on this device.";
  }

  function renderSuccessResponsePartners(report) {
    const container = document.querySelector("#successResponsePartners");
    const list = document.querySelector("#successResponsePartnersList");
    if (!container || !list) return;

    const partners = suggestedResponsePartnersFor(report.category);
    if (!partners.length) {
      container.hidden = true;
      return;
    }

    list.textContent = partners.join(", ");
    container.hidden = false;
  }

  function showSuccessSection() {
    if (window.FTNUI?.showSection) {
      const target = window.FTNUI.showSection("success");
      if (target) return;
    }

    document.querySelectorAll("[data-section], .panel, #previewLaunchSection").forEach((section) => {
      section.hidden = true;
      section.classList.add("hidden");
      section.classList.remove("is-active");
      section.setAttribute("aria-hidden", "true");
    });

    const success = document.querySelector("#successSection");
    if (success) {
      success.hidden = false;
      success.classList.remove("hidden");
      success.classList.add("is-active");
      success.setAttribute("aria-hidden", "false");
      success.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function removeCurrentDraft() {
    const id = currentDraftId();
    if (id) deleteDraft(id);
    STATE.els.form?.removeAttribute("data-current-draft-id");
  }

  function setSubmitState(isSubmitting) {
    const button = STATE.els.submitBtn;
    if (!button) return;

    button.disabled = Boolean(isSubmitting);
    button.textContent = isSubmitting ? "Submitting…" : "Submit Report";
  }

  // Used by app.js's hardware-back handler to decide whether leaving the
  // report section needs a "discard this draft?" confirmation -- checks
  // only the fields a citizen would actually notice losing (title,
  // description, location text, photos), not every dynamic/contact field,
  // since those are meaningless without at least one of these filled in.
  function hasDraftInProgress() {
    if (STATE.selectedPhotos?.length) return true;
    const input = getFormInput();
    return Boolean(
      input.title || input.description || input.community || input.landmark
    );
  }

  function resetForm() {
    STATE.els.form?.reset?.();
    STATE.selectedPhotos = [];
    STATE.location = null;
    STATE.formOpenedAt = Date.now();
    STATE.compressionTimingMs = 0;
    STATE.evidenceAcknowledged = false;
    STATE.pendingReport = null;
    clearVideo();

    STATE.els.form?.removeAttribute("data-current-draft-id");
    STATE.els.continueWithoutEvidenceBtn?.classList.remove("is-acknowledged");
    renderDynamicFields();
    updatePublicSafetyNotice();
    renderPhotoPreview();
    setLocationText("Location not set yet.", "");
    hideLocationPreview();
    updateContactDetailsVisibility();
  }

  /* ========================================================
     07. STORAGE / SYNC
  ======================================================== */

  function savePreviewReport(report) {
    STATE.reports = dedupeReports([report, ...STATE.reports]);
    saveLocalAll(STATE.reports);
    return Promise.resolve(report);
  }

  function saveLocal(report) {
    const normalized = normalizeReport(report);
    const reports = [normalized, ...STATE.reports];
    saveLocalAll(reports, { requireStorage: CONFIG.LOCAL_REVIEW });
    return normalized;
  }

  function preport(report) {
    return normalizeReport(report);
  }

  function loadLocalReports() {
    const all = [];

    const current = readModeJson(STORAGE_KEY, CONFIG.LOCAL_REVIEW ? (window.SandoReviewReports || []) : []);
    if (Array.isArray(current)) all.push(...current);
    if (CONFIG.LOCAL_REVIEW) return dedupeReports(all);

    // STORAGE_KEY itself is included here (in its old, un-namespaced form)
    // alongside the real legacy keys -- before namespacedKey() existed,
    // every report (Demo and Live alike) was written to this one flat key,
    // so it's now one more one-time migration source rather than the
    // live/current bucket. Merging it into every mode's view (instead of
    // guessing which mode any given old report "really" belonged to)
    // means no citizen loses visibility of reports they already submitted.
    [STORAGE_KEY, ...LEGACY_STORAGE_KEYS].forEach((key) => {
      const items = readJson(key, []);
      if (Array.isArray(items)) all.push(...items);
    });

    return dedupeReports(all);
  }

  function saveLocalAll(reports, { requireStorage = false } = {}) {
    const limit = Number(CONFIG.PERFORMANCE?.maxLocalReports || 500);
    const next = dedupeReports(reports).slice(0, limit);
    const saved = writeModeJson(STORAGE_KEY, next);
    if (requireStorage && !saved) throw new Error("Local report storage is unavailable");
    STATE.reports = next;
    return STATE.reports;
  }

  async function saveRemote(report) {
    if (!STATE.supabaseReady || !STATE.supabaseClient) return false;

    const payload = prepareSupabasePayload(report);
    const table = SUPABASE_CONFIG.issuesTable || "issues";

    const { error } = await STATE.supabaseClient.from(table).insert(payload);
    if (error) throw error;

    return true;
  }

  async function loadRemote() {
    if (!STATE.supabaseReady || !STATE.supabaseClient) return [];

    // Public reads go through issues_public (see supabase.sql) -- a view
    // that omits reporter_name/reporter_contact, since the base table's
    // public SELECT policy was removed to stop that contact info from
    // being publicly readable by anyone holding the app's key. Writes
    // still go directly to issuesTable (saveRemote), unaffected.
    const table = SUPABASE_CONFIG.issuesReadView || SUPABASE_CONFIG.issuesTable || "issues";

    const { data, error } = await STATE.supabaseClient
      .from(table)
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return Array.isArray(data) ? data.map(fromSupabaseRow) : [];
  }

  async function sync() {
    if (STATE.syncing) return false;

    STATE.syncing = true;

    try {
      await flushOfflineQueue();
      await flushVerificationQueue();
      await flushConfirmationQueue();
      await flushFlagQueue();

      if (getMode() === "live" && STATE.supabaseReady) {
        const remote = await loadRemote();
        STATE.reports = dedupeReports([...remote, ...STATE.reports]);
        saveLocalAll(STATE.reports);
      }

      STATE.lastSyncAt = iso();

      emit("reports:synced", {
        reports: STATE.reports,
        queue: STATE.offlineQueue.length,
        at: STATE.lastSyncAt
      });

      return true;
    } catch (error) {
      console.warn("Report sync failed.", error);
      emit("reports:syncFailed", { error: errorToPlain(error) });
      return false;
    } finally {
      STATE.syncing = false;
      updateOfflineStatus();
    }
  }

  function enqueueOffline(report) {
    const limit = Number(CONFIG.PERFORMANCE?.maxOfflineQueue || 100);
    STATE.offlineQueue = dedupeReports([report, ...STATE.offlineQueue]).slice(0, limit);
    const saved = writeModeJson(OFFLINE_QUEUE_KEY, STATE.offlineQueue);
    if (!saved) {
      notify("Your device is low on storage. This report may be lost if the app closes before it syncs -- please free up space soon.", "warning");
    }
    updateOfflineStatus();
  }

  async function flushOfflineQueue() {
    if (!navigator.onLine || !STATE.supabaseReady || !STATE.offlineQueue.length) {
      updateOfflineStatus();
      return false;
    }

    // Persist after EACH item, not once at the end -- if the app is killed
    // partway through a multi-item flush, the queue on disk must always
    // reflect exactly what's left, or an already-synced report gets
    // resubmitted (and rejected as a duplicate case_number) on next launch.
    for (const report of STATE.offlineQueue.slice()) {
      try {
        await saveRemote(report);
        STATE.offlineQueue = STATE.offlineQueue.filter((queued) => queued !== report);
        writeModeJson(OFFLINE_QUEUE_KEY, STATE.offlineQueue);
      } catch (error) {
        // Same permanent-vs-transient distinction finalizeSubmission() uses:
        // a structured error.code means the server already received and
        // rejected this exact payload (RLS/validation/schema) -- retrying
        // it forever on every reconnect would never succeed. No error.code
        // means the request never got a response (offline, timeout) --
        // genuinely worth leaving queued for the next attempt.
        if (error?.code) {
          STATE.offlineQueue = STATE.offlineQueue.filter((queued) => queued !== report);
          writeModeJson(OFFLINE_QUEUE_KEY, STATE.offlineQueue);
          console.error("Queued report permanently rejected by server. Removed from queue.", error);
          notify("A queued report could not be sent and was removed from the sync queue. It remains saved on this device.", "error");
        }
      }
    }

    updateOfflineStatus();

    return STATE.offlineQueue.length === 0;
  }

  /* ========================================================
     COMMUNITY VERIFICATION SYNC
     Offline-first, same shape as the report offline queue above:
     submitVerification() always writes locally first (instant, works
     offline), then this best-effort syncs that entry to Supabase's
     issue_verifications table so aggregate counts become visible to other
     citizens. A verification that can't sync yet is queued exactly like an
     offline report -- persisted incrementally, retried on reconnect, and a
     server rejection (error.code) is dropped rather than retried forever.
  ======================================================== */

  async function syncVerificationEntry(entry) {
    if (!STATE.supabaseReady || !STATE.supabaseClient) return false;

    const table = SUPABASE_CONFIG.verificationsTable || "issue_verifications";
    const { error } = await STATE.supabaseClient.from(table).insert({
      case_number: entry.caseNumber,
      response: entry.response,
      device_id: entry.deviceId
    });

    if (error) throw error;
    return true;
  }

  function enqueueVerificationSync(entry) {
    STATE.verificationQueue = [...STATE.verificationQueue, entry].slice(-200);
    writeModeJson(VERIFICATION_QUEUE_KEY, STATE.verificationQueue);
  }

  async function flushVerificationQueue() {
    if (!navigator.onLine || !STATE.supabaseReady || !STATE.verificationQueue.length) return false;

    for (const entry of STATE.verificationQueue.slice()) {
      try {
        await syncVerificationEntry(entry);
        STATE.verificationQueue = STATE.verificationQueue.filter((queued) => queued !== entry);
        writeModeJson(VERIFICATION_QUEUE_KEY, STATE.verificationQueue);
      } catch (error) {
        if (error?.code) {
          // Permanently rejected (e.g. malformed response value) -- the
          // citizen's local verification still stands; just stop retrying
          // the sync silently rather than looping on it forever.
          STATE.verificationQueue = STATE.verificationQueue.filter((queued) => queued !== entry);
          writeModeJson(VERIFICATION_QUEUE_KEY, STATE.verificationQueue);
          console.error("Verification permanently rejected by server. Removed from sync queue.", error);
        }
      }
    }

    return STATE.verificationQueue.length === 0;
  }

  // Aggregate-only read -- issue_verification_counts (see
  // supabase_migration_pass2_launch_hardening.sql) exposes per-case,
  // per-response COUNTs only, never device_id or individual rows, so this
  // is safe to call from any citizen's device without exposing who
  // verified what.
  async function getVerificationCounts(caseNumbers) {
    const keys = Array.from(new Set((caseNumbers || []).filter(Boolean)));
    if (!keys.length || !STATE.supabaseReady || !STATE.supabaseClient) return {};

    const view = SUPABASE_CONFIG.verificationCountsView || "issue_verification_counts";

    try {
      const { data, error } = await STATE.supabaseClient
        .from(view)
        .select("case_number, response, count")
        .in("case_number", keys);

      if (error) throw error;

      const byCase = {};
      (data || []).forEach((row) => {
        byCase[row.case_number] = byCase[row.case_number] || {};
        byCase[row.case_number][row.response] = Number(row.count || 0);
      });
      return byCase;
    } catch (error) {
      // Best-effort, non-blocking -- offline or a transient failure here
      // just means summaries don't appear this time, never an error shown
      // to the citizen (mirrors confirmations/followers' existing
      // best-effort pattern).
      return {};
    }
  }

  /* ========================================================
     CONFIRMATION INTELLIGENCE SYNC
     Exact same offline-first pattern as verification sync above --
     confirmReport() always writes locally first (instant, works offline),
     then this best-effort syncs the entry to Supabase's
     issue_confirmations table (see
     supabase_migration_pass3_intelligence_foundation.sql) so the count
     becomes visible server-side. category/community/severity/
     daysSinceReported are captured on each entry -- not new PII, all
     already-public fields on the report -- so a future trend/persistence
     analysis can be computed server-side without re-deriving it from
     issues rows that may have since changed.
  ======================================================== */

  async function syncConfirmationEntry(entry) {
    if (!STATE.supabaseReady || !STATE.supabaseClient) return false;

    const table = SUPABASE_CONFIG.confirmationsTable || "issue_confirmations";
    const { error } = await STATE.supabaseClient.from(table).insert({
      case_number: entry.caseNumber,
      device_id: entry.deviceId,
      category: entry.category || null,
      community: entry.community || null,
      severity: entry.severity || null,
      days_since_reported: Number.isFinite(entry.daysSinceReported) ? entry.daysSinceReported : null
    });

    if (error) throw error;
    return true;
  }

  function enqueueConfirmationSync(entry) {
    STATE.confirmationQueue = [...STATE.confirmationQueue, entry].slice(-200);
    writeModeJson(CONFIRMATION_QUEUE_KEY, STATE.confirmationQueue);
  }

  async function flushConfirmationQueue() {
    if (!navigator.onLine || !STATE.supabaseReady || !STATE.confirmationQueue.length) return false;

    for (const entry of STATE.confirmationQueue.slice()) {
      try {
        await syncConfirmationEntry(entry);
        STATE.confirmationQueue = STATE.confirmationQueue.filter((queued) => queued !== entry);
        writeModeJson(CONFIRMATION_QUEUE_KEY, STATE.confirmationQueue);
      } catch (error) {
        if (error?.code) {
          // Permanently rejected -- the citizen's local confirmation still
          // stands; just stop retrying the sync silently rather than
          // looping on it forever (mirrors flushVerificationQueue()).
          STATE.confirmationQueue = STATE.confirmationQueue.filter((queued) => queued !== entry);
          writeModeJson(CONFIRMATION_QUEUE_KEY, STATE.confirmationQueue);
          console.error("Confirmation permanently rejected by server. Removed from sync queue.", error);
        }
      }
    }

    return STATE.confirmationQueue.length === 0;
  }

  // Fills in every [data-verification-summary] element currently in the
  // DOM (report history + activity feed cards both use this same
  // attribute) with a plain-language community verification summary.
  // Never blocks rendering -- cards render first with no summary text,
  // this patches it in afterward if/when the network responds.
  async function renderVerificationSummaries(root) {
    const scope = root || document;
    const nodes = Array.from(scope.querySelectorAll("[data-verification-summary]"));
    if (!nodes.length) return;

    const caseNumbers = nodes.map((node) => node.getAttribute("data-verification-summary"));
    const counts = await getVerificationCounts(caseNumbers);

    nodes.forEach((node) => {
      const key = node.getAttribute("data-verification-summary");
      const forCase = counts[key];
      if (!forCase) return;

      const total = Object.values(forCase).reduce((sum, n) => sum + n, 0);
      if (!total) return;

      const topResponse = Object.entries(forCase).sort((a, b) => b[1] - a[1])[0];
      const [response, count] = topResponse;
      const label = VERIFICATION_RESPONSES[response] || "responded";
      const plural = count === 1 ? "resident" : "residents";

      node.textContent = `${count} ${plural} verified: ${label}`;
      node.hidden = false;
    });
  }

  function getOfflineQueue() {
    return STATE.offlineQueue.slice();
  }

  function updateOfflineStatus() {
    const queueCount = STATE.offlineQueue.length;
    if (CONFIG.LOCAL_REVIEW) {
      const banner = document.querySelector("#offlineStatusBanner");
      if (banner) banner.hidden = true;
      return;
    }

    document.querySelectorAll("#offlineQueueCount, [data-offline-queue-count]").forEach((el) => {
      el.textContent = `${queueCount} queued`;
    });

    document.querySelectorAll("#connectionStatusText, [data-connection-status-text]").forEach((el) => {
      el.textContent = navigator.onLine
        ? queueCount ? "Online. Queued reports will sync when possible." : "Online."
        : "Offline. Reports will stay on this device until connection returns.";
    });
  }

  function prepareSupabasePayload(report) {
    const r = normalizeReport(report);

    return {
      case_number: r.caseNumber,
      title: r.title,
      category: r.category,
      community: r.community,
      description: r.description,
      photo_data_url: r.photo_data_url,
      latitude: r.latitude,
      longitude: r.longitude,
      reporter_name: r.reporter_name,
      reporter_contact: r.reporter_contact,
      status: r.status,
      // lifecycleStatusFor() (not raw r.lifecycleStatus) so this is always
      // a valid, non-empty value -- the column has a NOT NULL + CHECK
      // constraint, and an empty string would violate it for any report
      // that hasn't explicitly set a lifecycle stage yet.
      lifecycle_status: lifecycleStatusFor(r),
      created_at: r.created_at,
      metadata: {
        caseNumber: r.caseNumber,
        photos: r.photos,
        location: r.location,
        evidence: r.evidence,
        privacy: r.privacy,
        metadata: r.metadata,
        intelligence: r.intelligence,
        confirmations: r.confirmations,
        followers: r.followers,
        timeline: r.timeline,
        landmark: r.landmark,
        severity: r.severity,
        estimatedSize: r.estimatedSize,
        contactPreference: r.contactPreference,
        dynamicFields: r.dynamicFields,
        additionalDetails: r.additionalDetails,
        lifecycleStatus: lifecycleStatusFor(r),
        adminNotes: r.adminNotes,
        assignedDepartment: r.assignedDepartment,
        resolutionTimestamp: r.resolutionTimestamp,
        verificationRequested: r.verificationRequested
      }
    };
  }

  function fromSupabaseRow(row) {
    return normalizeReport({
      ...row,
      caseNumber: row.metadata?.caseNumber || row.id,
      photos: row.metadata?.photos || (row.photo_data_url ? [row.photo_data_url] : []),
      location: row.metadata?.location || {},
      evidence: row.metadata?.evidence || {},
      privacy: row.metadata?.privacy || {},
      metadata: row.metadata?.metadata || {},
      intelligence: row.metadata?.intelligence || {},
      confirmations: row.metadata?.confirmations || 0,
      followers: row.metadata?.followers || 0,
      timeline: row.metadata?.timeline || [],
      landmark: row.metadata?.landmark || "",
      severity: row.metadata?.severity || "Medium",
      estimatedSize: row.metadata?.estimatedSize || "Unknown",
      contactPreference: row.metadata?.contactPreference || "anonymous",
      // row.lifecycle_status is the real DB column (snake_case, only
      // present on rows written after this migration); row.metadata?.* is
      // the same value's mirror inside metadata, always present since the
      // app writes both together. Either is enough to safely normalize.
      lifecycleStatus: row.lifecycle_status || row.metadata?.lifecycleStatus || "",
      adminNotes: row.metadata?.adminNotes || [],
      assignedDepartment: row.metadata?.assignedDepartment || null,
      resolutionTimestamp: row.metadata?.resolutionTimestamp || null,
      verificationRequested: row.metadata?.verificationRequested || false
    });
  }

  /* ========================================================
     08. CONFIRM / FOLLOW / SHARE / HISTORY
  ======================================================== */

  function confirmReport(caseNumber) {
    const report = findReport(caseNumber);
    if (!report) {
      // Demo Mode's Activity Feed cards are sourced from demo-engine.js's
      // own separate dataset (see dashboard.js's getInitialReports()), not
      // from this module's STATE.reports -- findReport() can never locate
      // them. Without this, tapping "Confirm" on a demo card silently did
      // nothing (same gap already fixed for verification in the Pass 1
      // validation pass). Give the citizen a clear, honest message instead.
      notify("This case is unavailable for confirmation.", "info");
      return false;
    }

    const key = report.caseNumber || report.id;

    if (isConfirmedByDevice(key)) {
      notify("You've already marked that you see this too, on this device.", "warning");
      return false;
    }

    STATE.confirmations[key] = STATE.confirmations[key] || [];
    STATE.confirmations[key].push({
      deviceId: STATE.deviceId,
      at: iso()
    });

    writeModeJson(CONFIRMATIONS_KEY, STATE.confirmations);

    const updated = updateReport(key, {
      confirmations: Number(report.confirmations || 0) + 1,
      timeline: [
        ...(Array.isArray(report.timeline) ? report.timeline : []),
        {
          status: "confirmed",
          label: "Community Confirmed",
          at: iso(),
          note: "This report was confirmed from this device.",
          source: "citizen"
        }
      ]
    });

    notify("Marked -- you see this too.", "success");
    emit("report:confirmed", { caseNumber: key, report: updated });

    const createdAt = report.created_at || report.createdAt;
    const daysSinceReported = createdAt
      ? Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24)))
      : null;

    if (CONFIG.LOCAL_REVIEW) return true;

    const syncEntry = {
      caseNumber: key,
      deviceId: STATE.deviceId,
      category: report.category,
      community: report.community,
      severity: report.severity,
      daysSinceReported
    };

    if (navigator.onLine && STATE.supabaseReady) {
      syncConfirmationEntry(syncEntry).catch(() => {
        enqueueConfirmationSync(syncEntry);
      });
    } else {
      enqueueConfirmationSync(syncEntry);
    }

    return true;
  }

  function isConfirmedByDevice(caseNumber) {
    const entries = STATE.confirmations[caseNumber] || [];
    return entries.some((entry) => entry.deviceId === STATE.deviceId);
  }

  // "Report this submission" -- captures a signal only (no moderation
  // system reads it yet, see FLAGS_KEY comment above). Never removes,
  // hides, or otherwise acts on the report itself; the citizen gets an
  // honest, non-committal confirmation rather than anything implying
  // immediate review or takedown.
  function isFlaggedByDevice(caseNumber) {
    const entries = STATE.flags[caseNumber] || [];
    return entries.some((entry) => entry.deviceId === STATE.deviceId);
  }

  function flagReport(caseNumber) {
    const report = findReport(caseNumber);
    if (!report) {
      notify("This case is unavailable for flagging.", "info");
      return false;
    }

    const key = report.caseNumber || report.id;

    if (isFlaggedByDevice(key)) {
      notify("You've already reported this submission from this device.", "warning");
      return false;
    }

    STATE.flags[key] = STATE.flags[key] || [];
    STATE.flags[key].push({ deviceId: STATE.deviceId, at: iso() });
    writeModeJson(FLAGS_KEY, STATE.flags);

    notify("Thank you -- this has been noted for review.", "success");
    emit("report:flagged", { caseNumber: key });

    if (CONFIG.LOCAL_REVIEW) return true;

    const syncEntry = { caseNumber: key, deviceId: STATE.deviceId, category: report.category, community: report.community };

    if (navigator.onLine && STATE.supabaseReady) {
      syncFlagEntry(syncEntry).catch(() => {
        enqueueFlagSync(syncEntry);
      });
    } else {
      enqueueFlagSync(syncEntry);
    }

    return true;
  }

  async function syncFlagEntry(entry) {
    if (!STATE.supabaseReady || !STATE.supabaseClient) return false;

    const table = SUPABASE_CONFIG.flagsTable || "issue_flags";
    const { error } = await STATE.supabaseClient.from(table).insert({
      case_number: entry.caseNumber,
      device_id: entry.deviceId,
      category: entry.category || null,
      community: entry.community || null
    });

    if (error) throw error;
    return true;
  }

  function enqueueFlagSync(entry) {
    STATE.flagQueue = [...STATE.flagQueue, entry].slice(-200);
    writeModeJson(FLAG_QUEUE_KEY, STATE.flagQueue);
  }

  async function flushFlagQueue() {
    if (!navigator.onLine || !STATE.supabaseReady || !STATE.flagQueue.length) return false;

    for (const entry of STATE.flagQueue.slice()) {
      try {
        await syncFlagEntry(entry);
        STATE.flagQueue = STATE.flagQueue.filter((queued) => queued !== entry);
        writeModeJson(FLAG_QUEUE_KEY, STATE.flagQueue);
      } catch (error) {
        if (error?.code) {
          STATE.flagQueue = STATE.flagQueue.filter((queued) => queued !== entry);
          writeModeJson(FLAG_QUEUE_KEY, STATE.flagQueue);
          console.error("Flag permanently rejected by server. Removed from sync queue.", error);
        }
      }
    }

    return STATE.flagQueue.length === 0;
  }

  const VERIFICATION_RESPONSES = Object.freeze({
    "still-exists": "Still Exists",
    "appears-fixed": "Appears Fixed",
    "cannot-confirm": "Cannot Confirm"
  });

  // Same cooldown concept as isConfirmedByDevice() but time-based rather
  // than permanent -- a citizen checking on a report's progress weeks
  // later should be able to verify again; the requirement is only to
  // prevent rapid duplicate taps, not to cap it at one response ever.
  const VERIFICATION_COOLDOWN_MS = Number(REPORTS_CONFIG.verificationCooldownMs || 24 * 60 * 60 * 1000);

  function recentVerificationByDevice(caseNumber) {
    const entries = STATE.verifications[caseNumber] || [];
    const mine = entries.filter((entry) => entry.deviceId === STATE.deviceId);
    if (!mine.length) return null;

    const latest = mine.reduce((a, b) => (new Date(a.at) > new Date(b.at) ? a : b));
    const elapsed = Date.now() - new Date(latest.at).getTime();
    return elapsed < VERIFICATION_COOLDOWN_MS ? latest : null;
  }

  // Deliberately does NOT touch report.status/lifecycleStatus -- a citizen
  // confirming "Still Exists"/"Appears Fixed"/"Cannot Confirm" is providing
  // observation feedback, not officially resolving anything. Only an
  // admin tool (future Mission Control, using the same
  // issue_verifications table -- see supabase_migration_pass1_civic_intelligence.sql)
  // moves a report to "verified-resolved". Stored separately from the
  // report itself (VERIFICATIONS_KEY, not CONFIRMATIONS_KEY) per spec --
  // "is this still a problem" and "I've seen this too" are different
  // citizen actions. Local write always happens first and instantly, same
  // as confirmReport()/followReport() -- the Supabase sync below is
  // best-effort and offline-first: it never blocks or fails this function,
  // it only decides whether the sync happens now or gets queued for the
  // next reconnect (see flushVerificationQueue()).
  function submitVerification(caseNumber, response) {
    const key = String(caseNumber || "").trim();
    if (!key || !VERIFICATION_RESPONSES[response]) return false;

    const report = findReport(key);
    if (!report) return false;

    const recent = recentVerificationByDevice(key);
    if (recent) {
      notify("You already sent verification feedback for this report recently. Thank you.", "info");
      return false;
    }

    const entry = { deviceId: STATE.deviceId, response, at: iso() };

    STATE.verifications[key] = STATE.verifications[key] || [];
    STATE.verifications[key].push(entry);

    writeModeJson(VERIFICATIONS_KEY, STATE.verifications);

    updateReport(key, {
      timeline: [
        ...(Array.isArray(report.timeline) ? report.timeline : []),
        {
          status: "verification-submitted",
          label: `Community Verification: ${VERIFICATION_RESPONSES[response]}`,
          at: iso(),
          note: "A citizen submitted verification feedback for this report.",
          source: "citizen"
        }
      ]
    });

    notify("Thank you for helping verify this report.", "success");
    emit("report:verificationSubmitted", { caseNumber: key, response });

    if (CONFIG.LOCAL_REVIEW) return true;

    if (navigator.onLine && STATE.supabaseReady) {
      syncVerificationEntry({ caseNumber: key, response, deviceId: entry.deviceId }).catch(() => {
        enqueueVerificationSync({ caseNumber: key, response, deviceId: entry.deviceId });
      });
    } else {
      enqueueVerificationSync({ caseNumber: key, response, deviceId: entry.deviceId });
    }

    return true;
  }

  function getVerifications(caseNumber) {
    return (STATE.verifications[caseNumber] || []).slice();
  }

  function followReport(caseNumber) {
    const key = String(caseNumber || "").trim();
    if (!key) return false;

    const already = STATE.followed.includes(key);

    if (already) {
      STATE.followed = STATE.followed.filter((item) => item !== key);
      notify("Report removed from following list.", "info");
    } else {
      STATE.followed.unshift(key);
      notify("Report added to following list.", "success");
    }

    writeModeJson(FOLLOWED_KEY, STATE.followed);

    // followers already existed as a field on every report (see
    // createReport()/normalizeReport()) but nothing ever incremented it --
    // this was the missing piece. Mirrors confirmReport()'s own
    // updateReport() + timeline pattern exactly. Best-effort: if the report
    // can't be found locally (e.g. following from a search result not yet
    // cached), the local follow-list toggle above still succeeds.
    const report = findReport(key);
    if (report) {
      const delta = already ? -1 : 1;
      updateReport(key, {
        followers: Math.max(0, Number(report.followers || 0) + delta),
        timeline: [
          ...(Array.isArray(report.timeline) ? report.timeline : []),
          {
            status: already ? "unfollowed" : "followed",
            label: already ? "Citizen Unfollowed" : "Citizen Following",
            at: iso(),
            note: already ? "A citizen stopped following this report." : "A citizen started following this report.",
            source: "citizen"
          }
        ]
      });
    }

    emit("report:followChanged", { caseNumber: key, followed: !already });

    return !already;
  }

  async function shareReport(reportOrCaseNumber, triggerButton) {
    // findReport() only searches STATE.reports, which never includes
    // Demo Mode's Activity Feed cards (those come from demo-engine.js's
    // own separate dataset, merged in only by dashboard.js/integration.js
    // -- see confirmReport()'s identical note). Unlike confirming, sharing
    // demo content isn't a correctness problem (it doesn't persist any
    // fake engagement data), so this falls back to dashboard.js's broader
    // lookup instead of refusing -- otherwise Share would silently do
    // nothing on a demo card now that dashboard.js's own duplicate share
    // handler (which received the already-resolved report object, so
    // never hit this gap) has been removed.
    const report = typeof reportOrCaseNumber === "string"
      ? findReport(reportOrCaseNumber) || window.FTNDashboard?.findReport?.(reportOrCaseNumber)
      : reportOrCaseNumber;

    if (!report) return false;

    const r = normalizeReport(report);

    // FTNShare.shareReport(report, options) is the single canonical
    // builder for report share text. Previously called here as
    // shareReport({report, text}) -- a mismatched single-object argument
    // that silently discarded the report data being shared.
    if (window.FTNShare?.shareReport) {
      return window.FTNShare.shareReport(r, { triggerButton });
    }

    // Fallback text only runs if FTNShare itself failed to load. Reads
    // the same single CONFIG.WEBSITE_URL (config.js) as share.js so this
    // rarely-used fallback never drifts from the real download line --
    // never embed a localhost/capacitor:// dev URL a citizen might
    // forward externally.
    const text = [
      "Sando Connect",
      `${r.category}: ${r.title}`,
      `Community: ${r.community}`,
      r.landmark ? `Landmark: ${r.landmark}` : "",
      `Status: ${statusLabel(r.status)}`,
      `Case Number: ${r.caseNumber}`,
      "",
      websiteDownloadLine()
    ].filter(Boolean).join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: "Sando Connect", text });
        return true;
      } catch {
        // fallback
      }
    }

    await navigator.clipboard?.writeText(text);
    notify("Report share text copied.", "success");
    return true;
  }

  function saveHistory(report) {
    const limit = Number(CONFIG.PERFORMANCE?.maxHistoryItems || 100);
    STATE.history = dedupeReports([report, ...STATE.history]).slice(0, limit);
    writeModeJson(HISTORY_KEY, STATE.history);
  }

  function getHistory() {
    return STATE.history.slice();
  }

  // getHistory()/saveHistory() already correctly persisted every submitted
  // report to storage -- nothing ever read that data back into the DOM, so
  // "My Reports" showed the static empty-state markup forever even after
  // real submissions. This renders it, reusing the same .report-card /
  // .activity-card__* classes and data-share-report attribute dashboard.js's
  // Activity feed already uses (share.js's document-level delegated
  // listener already handles that attribute -- no new binding needed).
  function renderHistory() {
    const list = STATE.els.historyList || document.querySelector("#reportHistoryList");
    if (!list) return;

    const history = getHistory();

    if (!history.length) {
      list.innerHTML = `<div class="empty-state">No report history on this device yet.</div>`;
      return;
    }

    const fragment = document.createDocumentFragment();
    history.forEach((report) => {
      const r = normalizeReport(report);
      const article = document.createElement("article");
      article.className = "report-card activity-card";
      article.dataset.caseNumber = r.caseNumber;

      const submittedDate = new Date(r.created_at || r.createdAt || Date.now());
      const submittedLabel = Number.isNaN(submittedDate.getTime())
        ? ""
        : submittedDate.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
      const hasPhotos = Array.isArray(r.photos) && r.photos.length > 0;

      article.innerHTML = `
        <div class="activity-card__header">
          <div>
            <p class="eyebrow">${escapeHtml(r.category)}</p>
            <h3>${escapeHtml(r.title)}</h3>
          </div>
          <div class="activity-card__badges">
            <span class="status-pill status-${escapeHtml(lifecycleStatusFor(r))}">${escapeHtml(lifecycleLabel(r))}</span>
          </div>
        </div>

        <p class="activity-card__description">${escapeHtml(r.description || "No description provided.")}</p>

        <div class="activity-card__meta">
          <span>${escapeHtml(r.community)}</span>
          <span>${escapeHtml(r.caseNumber)}</span>
          ${submittedLabel ? `<span>${escapeHtml(submittedLabel)}</span>` : ""}
          ${hasPhotos ? `<span>Photo evidence</span>` : ""}
        </div>

        <p class="activity-card__verification-summary" data-verification-summary="${escapeHtml(r.caseNumber)}" hidden></p>

        <div class="activity-card__actions">
          <button type="button" class="secondary small" data-verify-report="${escapeHtml(r.caseNumber)}">Add Evidence</button>
          <button type="button" class="secondary small" data-share-report="${escapeHtml(r.caseNumber)}">Share</button>
        </div>
      `;

      fragment.appendChild(article);
    });

    list.innerHTML = "";
    list.appendChild(fragment);
    renderVerificationSummaries(list);
  }

  /* ========================================================
     09. DUPLICATES / SEARCH
  ======================================================== */

  function findPossibleDuplicate(report) {
    if (REPORTS_CONFIG.duplicateDetection?.enabled === false) return null;

    const candidate = normalizeReport(report);

    return STATE.reports.find((existing) => {
      const sameCategory = existing.category === candidate.category;
      const sameCommunity = normalizeText(existing.community) === normalizeText(candidate.community);
      const titleScore = similarity(existing.title, candidate.title);
      const closeTitle = titleScore >= Number(REPORTS_CONFIG.duplicateDetection?.titleSimilarityThreshold || 0.82);
      const closeLocation = isNearby(existing, candidate, Number(REPORTS_CONFIG.duplicateDetection?.locationDistanceMeters || 150));

      return sameCategory && (sameCommunity || closeLocation) && closeTitle;
    }) || null;
  }

  function findPossibleDuplicateShallow(input) {
    return STATE.reports.find((existing) => {
      return existing.category === input.category &&
        normalizeText(existing.community) === normalizeText(input.community) &&
        similarity(existing.title, input.title) >= 0.82;
    }) || null;
  }

  function searchReports(query = "", options = {}) {
    const q = normalizeText(query);
    const reports = options.filtered ? getFilteredReports() : getReports();

    if (!q) return reports;

    return reports.filter((report) => {
      return [
        report.caseNumber,
        report.title,
        report.category,
        report.community,
        report.description,
        report.landmark
      ].some((value) => normalizeText(value).includes(q));
    });
  }

  function isNearby(a, b, meters) {
    if (!isFiniteNumber(a.latitude) || !isFiniteNumber(a.longitude) || !isFiniteNumber(b.latitude) || !isFiniteNumber(b.longitude)) return false;
    return distanceMeters(a.latitude, a.longitude, b.latitude, b.longitude) <= meters;
  }

  function distanceMeters(lat1, lon1, lat2, lon2) {
    const r = 6371000;
    const p1 = toRad(lat1);
    const p2 = toRad(lat2);
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
    return 2 * r * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function similarity(a, b) {
    const x = normalizeText(a);
    const y = normalizeText(b);
    if (!x || !y) return 0;
    if (x === y) return 1;

    const xWords = new Set(x.split(/\s+/));
    const yWords = new Set(y.split(/\s+/));
    const intersection = [...xWords].filter((word) => yWords.has(word)).length;
    const union = new Set([...xWords, ...yWords]).size;

    return union ? intersection / union : 0;
  }

  /* ========================================================
     10. UPDATE / DELETE
  ======================================================== */

  function updateReport(caseNumber, patch = {}) {
    const key = String(caseNumber || "").trim();
    const index = STATE.reports.findIndex((report) => report.caseNumber === key || report.id === key);

    if (index === -1) return null;

    const updated = normalizeReport({
      ...STATE.reports[index],
      ...patch,
      updated_at: iso()
    });

    STATE.reports[index] = updated;
    saveLocalAll(STATE.reports);

    emit("report:updated", { report: updated });
    emit("reports:updated", { reports: STATE.reports });
    window.FTNIntegration?.refresh?.({ reason: "report-updated" });

    return updated;
  }

  function deleteReport(caseNumber, options = {}) {
    const key = String(caseNumber || "").trim();
    const report = findReport(key);

    if (!report) return false;

    if (!options.allowSubmittedDelete && !report.isDraft) {
      notify("Submitted reports cannot be deleted from this device.", "warning");
      return false;
    }

    STATE.reports = STATE.reports.filter((item) => item.caseNumber !== key && item.id !== key);
    saveLocalAll(STATE.reports);

    emit("report:deleted", { caseNumber: key });
    emit("reports:updated", { reports: STATE.reports });
    window.FTNIntegration?.refresh?.({ reason: "report-deleted" });

    return true;
  }

  /* ========================================================
     11. NORMALIZATION / METRICS
  ======================================================== */

  function normalizeReport(report) {
    if (!report) return null;

    const photos = Array.isArray(report.photos)
      ? report.photos
      : report.photo_data_url || report.photoDataUrl
        ? [report.photo_data_url || report.photoDataUrl]
        : [];

    return {
      id: String(report.id || report.caseNumber || createId()),
      caseNumber: report.caseNumber || report.case_number || createCaseNumber(),
      title: report.title || "Untitled Report",
      category: report.category || report.issueType || "Other",
      issueType: report.issueType || report.category || "Other",
      community: report.community || report.location?.humanLocation || "Unspecified location",
      landmark: report.landmark || report.location?.landmark || "",
      description: report.description || "",
      additionalDetails: report.additionalDetails || report.metadata?.additionalDetails || "",
      severity: report.severity || "Medium",
      estimatedSize: report.estimatedSize || "Unknown",
      status: normalizeStatus(report.status),
      created_at: report.created_at || report.createdAt || iso(),
      updated_at: report.updated_at || report.updatedAt || report.created_at || iso(),
      photos: photos.map((item) => typeof item === "string" ? item : item.dataUrl).filter(Boolean),
      photo_data_url: report.photo_data_url || report.photoDataUrl || photos[0]?.dataUrl || photos[0] || "",
      latitude: numberOrNull(report.latitude ?? report.location?.gps?.latitude),
      longitude: numberOrNull(report.longitude ?? report.location?.gps?.longitude),
      location: report.location || {},
      reporter_name: report.reporter_name || report.reporterName || "",
      reporter_contact: report.reporter_contact || report.reporterContact || "",
      reporter_phone: report.reporter_phone || report.reporterPhone || "",
      reporter_email: report.reporter_email || report.reporterEmail || "",
      contactPreference: report.contactPreference || "anonymous",
      confirmations: Number(report.confirmations || 0),
      followers: Number(report.followers || 0),
      timeline: Array.isArray(report.timeline) ? report.timeline : [],
      // Additive Pass 1 fields -- every existing/legacy report (already in
      // local storage or Supabase before this feature existed) safely
      // defaults here rather than needing any data migration on-device.
      // lifecycleStatus itself is intentionally NOT defaulted to a literal
      // here -- lifecycleStatusFor()/lifecycleLabel() compute it from
      // whichever of report.lifecycleStatus or the legacy report.status is
      // actually present, so a report honestly reports "no value yet" only
      // if genuinely neither exists.
      lifecycleStatus: report.lifecycleStatus || report.metadata?.lifecycleStatus || "",
      adminNotes: Array.isArray(report.adminNotes) ? report.adminNotes : (Array.isArray(report.metadata?.adminNotes) ? report.metadata.adminNotes : []),
      assignedDepartment: report.assignedDepartment || report.metadata?.assignedDepartment || null,
      resolutionTimestamp: report.resolutionTimestamp || report.metadata?.resolutionTimestamp || null,
      verificationRequested: Boolean(report.verificationRequested ?? report.metadata?.verificationRequested ?? false),
      reportKind: report.reportKind || reportKindForCategory(report.category || report.issueType),
      evidence: report.evidence || {},
      evidenceCount: Number(report.evidenceCount || evidenceCount(report)),
      dynamicFields: report.dynamicFields || {},
      metadata: report.metadata || {},
      privacy: report.privacy || { analyticsUsesIdentity: false },
      intelligence: report.intelligence || {}
    };
  }

  function normalizeReports(reports = []) {
    return dedupeReports((Array.isArray(reports) ? reports : []).map(normalizeReport))
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  function dedupeReports(reports = []) {
    const seen = new Set();
    const output = [];

    reports.filter(Boolean).forEach((report) => {
      const key = report.caseNumber || report.id;
      if (!key || seen.has(key)) return;
      seen.add(key);
      output.push(report);
    });

    return output;
  }

  function getReports() {
    return STATE.reports.slice();
  }

  // Mirrors getReports()'s pattern -- exposed so dashboard.js's activity
  // card rendering can check follow-state against the same canonical
  // source followReport() actually writes to, instead of keeping its own
  // separate (and, after the duplicate-listener removal, write-orphaned
  // and staleness-prone) copy.
  function getFollowed() {
    return STATE.followed.slice();
  }

  function getFilteredReports() {
    return window.FTNDashboard?.getFilteredReports?.() || STATE.reports.slice();
  }

  function findReport(caseNumber) {
    const key = String(caseNumber || "").trim();
    return STATE.reports.find((report) => report.caseNumber === key || report.id === key) || null;
  }

  function refresh() {
    STATE.mode = getMode();
    STATE.reports = loadLocalReports();

    emit("reports:updated", { reports: STATE.reports });
    window.FTNDashboard?.setReports?.(STATE.reports);
    window.FTNIntegration?.refresh?.({ reason: "reports-refresh" });

    return STATE.reports;
  }

  function buildEvidence(input, photos) {
    return {
      photosCount: photos.length,
      hasPhotos: photos.length > 0,
      // Video content itself is never included here (or anywhere sent to
      // Supabase) -- only local metadata, matching news-tips.js's existing
      // pattern. See bindVideo()'s comment for why.
      hasVideo: Boolean(STATE.selectedVideo),
      videoFileName: STATE.selectedVideo?.name || "",
      videoFileSize: STATE.selectedVideo?.size || 0,
      hasGps: Boolean(STATE.location?.latitude && STATE.location?.longitude),
      hasLandmark: Boolean(input.landmark),
      dynamicFields: input.dynamicFields || {},
      evidenceType: "community-report",
      submittedAt: iso()
    };
  }

  function calculateEvidenceScore(input, photos) {
    let score = 0;
    if (photos.length) score += 35;
    if (STATE.location?.latitude && STATE.location?.longitude) score += 25;
    if (input.landmark) score += 15;
    if (input.description?.length >= 30) score += 15;
    if (Object.values(input.dynamicFields || {}).filter(Boolean).length) score += 10;
    return clamp(score, 0, 100);
  }

  function calculateDataIntegrityScore(input, photos) {
    let score = 0;
    if (input.title) score += 15;
    if (input.category) score += 15;
    if (input.community) score += 20;
    if (input.description) score += 20;
    if (input.severity) score += 10;
    if (photos.length) score += 10;
    if (STATE.location?.latitude) score += 10;
    return clamp(score, 0, 100);
  }

  function calculateHeatScore(report) {
    let score = 20;

    if (report.severity === "High") score += 25;
    if (report.severity === "Critical") score += 40;
    if (report.confirmations) score += Math.min(20, report.confirmations * 5);
    if (report.photos?.length) score += 10;
    if (report.category === "Public Safety") score += 15;
    if (report.category === "Road Issue") score += 8;
    if (report.category === "Drainage Issue") score += 8;

    return clamp(score, 0, 100);
  }

  function calculateConfidenceScore(report) {
    let score = 0;
    if (report.title) score += 15;
    if (report.description) score += 20;
    if (report.community) score += 15;
    if (report.photos?.length) score += 20;
    if (report.latitude && report.longitude) score += 20;
    if (report.landmark) score += 10;
    return clamp(score, 0, 100);
  }

  function evidenceCount(report) {
    let count = 0;
    if (report.photo_data_url || report.photos?.length) count += report.photos?.length || 1;
    if (report.latitude && report.longitude) count += 1;
    if (report.landmark) count += 1;
    if (report.description) count += 1;
    return count;
  }

  /* ========================================================
     12. GLOBAL ACTIONS
  ======================================================== */

  function bindGlobalActions() {
    if (bindGlobalActions.bound) return;
    bindGlobalActions.bound = true;

    document.addEventListener("click", (event) => {
      const loadDraftBtn = event.target.closest("[data-load-draft]");
      if (loadDraftBtn) {
        event.preventDefault();
        loadDraft(loadDraftBtn.getAttribute("data-load-draft"));
      }

      const deleteDraftBtn = event.target.closest("[data-delete-draft]");
      if (deleteDraftBtn) {
        event.preventDefault();
        deleteDraft(deleteDraftBtn.getAttribute("data-delete-draft"));
      }

      const confirmBtn = event.target.closest("[data-confirm-report]");
      if (confirmBtn) {
        event.preventDefault();
        confirmReport(confirmBtn.getAttribute("data-confirm-report"));
      }

      const followBtn = event.target.closest("[data-follow-report]");
      if (followBtn) {
        event.preventDefault();
        followReport(followBtn.getAttribute("data-follow-report"));
      }

      const verifyBtn = event.target.closest("[data-verify-report]");
      if (verifyBtn) {
        event.preventDefault();
        showVerificationModal(verifyBtn.getAttribute("data-verify-report"));
      }

      const shareBtn = event.target.closest("[data-share-report]");
      if (shareBtn) {
        event.preventDefault();
        shareReport(shareBtn.getAttribute("data-share-report"), shareBtn);
      }

      const flagBtn = event.target.closest("[data-flag-report]");
      if (flagBtn) {
        event.preventDefault();
        if (flagReport(flagBtn.getAttribute("data-flag-report"))) {
          flagBtn.disabled = true;
          flagBtn.textContent = "Reported";
        }
      }

      // Success screen "Share This Report" is already bound by index.html's
      // inline bootstrap script (window.FTNIndexBridge -> reports[0]) --
      // do not rebind it here, or both handlers fire on one click.
      const followLastBtn = event.target.closest("#followLastReportBtn");
      if (followLastBtn) {
        event.preventDefault();
        if (STATE.lastReport) followReport(STATE.lastReport.caseNumber);
      }
    });

    // No visualViewport-resize handling exists anywhere in this app, so on
    // a phone where the on-screen keyboard doesn't resize the WebView, a
    // focused field near the bottom of the form (or the field itself)
    // can end up hidden behind the keyboard. Covers the report form AND
    // any open modal with text inputs (e.g. Founder Registration's Name/
    // Community/Email/Mobile fields) -- generalized from #reportSection-
    // only so the same fix applies anywhere a citizen types, not just one
    // form. Delayed to give the keyboard's open animation time to finish
    // before scrolling.
    document.addEventListener("focusin", (event) => {
      const field = event.target;
      if (!field?.matches?.("input, select, textarea")) return;
      if (!field.closest("#reportSection") && !field.closest(".location-map-modal:not([hidden])")) return;
      window.setTimeout(() => {
        field.scrollIntoView({ block: "center", behavior: "smooth" });
      }, 300);
    });
  }

  function bindOnlineOffline() {
    if (bindOnlineOffline.bound) return;
    bindOnlineOffline.bound = true;

    window.addEventListener("online", () => {
      updateOfflineStatus();
      sync();
    });

    window.addEventListener("offline", updateOfflineStatus);
  }

  // scheduleDraftAutosave() debounces 1200ms after typing stops. That's
  // fine for normal use, but a citizen who fills in a few fields and then
  // immediately locks their screen (well within 1200ms) could lose that
  // in-flight draft if Android suspends/kills the WebView in the
  // background before the debounce fires. visibilitychange/pagehide fire
  // synchronously before that happens, so force an immediate (non-
  // debounced) save right then as a safety net.
  function bindDraftPersistence() {
    if (bindDraftPersistence.bound) return;
    bindDraftPersistence.bound = true;

    const forceSaveIfNeeded = () => {
      clearTimeout(STATE.autosaveTimer);
      if (hasDraftContent()) saveDraft({ autosave: true });
    };

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) forceSaveIfNeeded();
    });

    window.addEventListener("pagehide", forceSaveIfNeeded);
  }

  /* ========================================================
     13. HELPERS
  ======================================================== */

  function getMode() {
    return window.FTNKernel?.getState?.("mode") ||
      window.FTNApp?.getMode?.() ||
      (window.FTNLaunch?.getStatus?.()?.isLive ? "live" : "preview");
  }

  function markPreviewReport(report) {
    return normalizeReport({
      ...report,
      preview: true,
      metadata: {
        ...(report.metadata || {}),
        preview: true,
        demonstrationData: false
      }
    });
  }

  function createCaseNumber() {
    const d = new Date();
    const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;

    // Random suffix collisions are astronomically unlikely (36^4 per day)
    // but "never duplicated" is a hard release requirement, so check
    // against every case number this device already knows about and
    // regenerate on the rare collision instead of trusting probability.
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      const candidate = `FTN-${date}-${rand}`;
      if (!caseNumberExists(candidate)) return candidate;
    }

    return `FTN-${date}-${Date.now().toString(36).toUpperCase()}`;
  }

  function caseNumberExists(caseNumber) {
    return STATE.reports.some((report) => report.caseNumber === caseNumber) ||
      STATE.history.some((report) => report.caseNumber === caseNumber) ||
      STATE.offlineQueue.some((report) => report.caseNumber === caseNumber);
  }

  function createId() {
    return globalThis.crypto?.randomUUID?.() || `ftn-report-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = createId();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  }

  function locationConfidence(text, gps) {
    if (gps?.confidence) return gps.confidence;
    if (text && text.length > 8) return "written-location";
    return "low";
  }

  function reportKindForCategory(category) {
    if (category === "Community Appreciation") return "appreciation";
    if (category === "Community Suggestion") return "suggestion";
    return "incident";
  }

  function normalizeStatus(status) {
    const value = String(status || "reported").toLowerCase();
    return STATUS_LABELS[value] ? value : "reported";
  }

  function statusLabel(status) {
    return STATUS_LABELS[status] || titleCase(status);
  }

  function getValue(el) {
    return String(el?.value || "").trim();
  }

  // Lightweight data cleanup applied before a report is created/saved.
  // Goal: prevent obviously corrupted data ("  mon   repos ", "ROAD   DAMAGE")
  // without rewriting what the citizen actually meant. Never applied to
  // phone/email (meaningful punctuation) or to description (sentence
  // casing is intentional -- only spacing gets cleaned there).
  function collapseSpaces(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function stripStrayPunctuation(value) {
    return String(value || "").replace(/^[\s,.\-;:]+|[\s,.\-;:]+$/g, "");
  }

  function safeTitleCase(value) {
    const str = String(value || "");
    // Only normalize casing when the whole value is ALL CAPS or all
    // lowercase -- a clear sign of caps-lock/lazy typing. Mixed case
    // ("McDonald", a properly-cased sentence) is left exactly as typed.
    const hasLower = /[a-z]/.test(str);
    const hasUpper = /[A-Z]/.test(str);
    if (hasLower && hasUpper) return str;

    return str.replace(/\w\S*/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());
  }

  function normalizeLocationText(value) {
    return safeTitleCase(stripStrayPunctuation(collapseSpaces(value)));
  }

  function normalizeFreeText(value) {
    // Descriptions keep the citizen's own sentence casing/punctuation --
    // only accidental spacing gets cleaned up.
    return collapseSpaces(value);
  }

  function normalizeContactText(value) {
    // Names get spacing cleanup only -- casing like "McDonald" or
    // "O'Brien" must never be rewritten.
    return collapseSpaces(value);
  }

  function setValue(el, value) {
    if (el) el.value = value || "";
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

  // Demo and Live must never read/write the same citizen-specific record
  // (a report, confirmation, follow, verification, draft, or history
  // entry) -- ftn_reports_v1, ftn_report_confirmations_v1, etc. used to be
  // a single shared bucket regardless of mode, so a report submitted while
  // previewing landed in the exact same array a real Live submission
  // would. namespacedKey() rewrites every ftn_-prefixed base key to
  // ftn_demo_*/ftn_live_* based on the CURRENT mode at call time (not a
  // value cached once at module load), so readModeJson/writeModeJson
  // always hit the bucket for whatever mode is active right now. Plain
  // readJson/writeJson stay untouched and are still used for
  // mode-agnostic keys (device id) and for reading the old pre-namespace
  // legacy keys during the one-time merge in loadLocalReports().
  function namespacedKey(baseKey) {
    const mode = CONFIG.LOCAL_REVIEW ? "review" : (getMode() === "live" ? "live" : "demo");
    return baseKey.replace(/^ftn_/, `ftn_${mode}_`);
  }

  function readModeJson(baseKey, fallback) {
    return readJson(namespacedKey(baseKey), fallback);
  }

  function writeModeJson(baseKey, value) {
    return writeJson(namespacedKey(baseKey), value);
  }

  function normalizeText(value) {
    return String(value || "").toLowerCase().trim().replace(/\s+/g, " ");
  }

  function isFiniteNumber(value) {
    return Number.isFinite(Number(value));
  }

  function numberOrNull(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value || 0)));
  }

  function toRad(value) {
    return Number(value) * Math.PI / 180;
  }

  function iso() {
    return new Date().toISOString();
  }

  function titleCase(value) {
    return String(value || "")
      .replaceAll("-", " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function cssEscape(value) {
    return String(value || "").replace(/["\\]/g, "\\$&");
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function notify(message, type = "info") {
    if (window.FTNNotifications?.notify) return window.FTNNotifications.notify({ type, message });
    if (window.FTNUI?.showToast) return window.FTNUI.showToast(message, type);
    console.log(`[FTN ${type}] ${message}`);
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

  // Anonymous and operational only -- never citizen-identifying, never
  // rendered in any citizen-facing UI. For future Mission Control use.
  function collectDeviceMetadata() {
    // Anonymous and operational only -- never citizen-identifying, never
    // rendered in any citizen-facing UI. installId is a random on-device
    // value (ftn_device_id_v1), not tied to any personal identity.
    // Battery/network snapshots are best-effort and feature-detected --
    // many WebViews don't expose the Battery Status API at all.
    return {
      platform: navigator.platform || "unknown",
      language: navigator.language || "unknown",
      timezone: Intl.DateTimeFormat?.().resolvedOptions?.().timeZone || "unknown",
      online: navigator.onLine,
      appVersion: VERSION,
      installId: STATE.deviceId || "unknown",
      ...snapshotDeviceSignals()
    };
  }

  function snapshotDeviceSignals() {
    return {
      batteryLevel: STATE.deviceSnapshot?.batteryLevel ?? null,
      batteryCharging: STATE.deviceSnapshot?.batteryCharging ?? null,
      networkType: STATE.deviceSnapshot?.networkType ?? null
    };
  }

  function refreshDeviceSnapshot() {
    STATE.deviceSnapshot = STATE.deviceSnapshot || {};

    if (navigator.connection) {
      STATE.deviceSnapshot.networkType = navigator.connection.effectiveType || navigator.connection.type || null;
    }

    if (typeof navigator.getBattery === "function") {
      navigator.getBattery()
        .then((battery) => {
          STATE.deviceSnapshot.batteryLevel = Math.round((battery.level ?? 0) * 100);
          STATE.deviceSnapshot.batteryCharging = Boolean(battery.charging);
        })
        .catch(() => {});
    }
  }

  function emit(name, payload = {}) {
    if (window.FTNKernel?.emit) window.FTNKernel.emit(name, payload);
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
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
     14. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    init,
    refresh,
    sync,

    createReport,
    submitReport,
    updateReport,
    deleteReport,

    saveDraft,
    loadDraft,
    deleteDraft,
    getDrafts,
    hasDraftInProgress,
    resetForm,

    addPhotoFiles,
    removePhoto,
    openLocationMap,
    closeLocationMap,
    closeReviewModal,
    closeDuplicateModal,
    closeVerificationModal,

    getReports,
    getFollowed,
    getFilteredReports,
    findReport,
    searchReports,
    getHistory,
    renderHistory,
    getOfflineQueue,

    confirmReport,
    followReport,
    shareReport,
    submitVerification,
    getVerifications,
    getVerificationCounts,
    renderVerificationSummaries,
    flushVerificationQueue,
    showVerificationModal,
    lifecycleStatusFor,
    lifecycleLabel,
    findPossibleDuplicate,
    isConfirmedByDevice,
    flagReport,
    isFlaggedByDevice,

    normalizeReport,
    normalizeReports,
    prepareSupabasePayload,
    fromSupabaseRow,
    loadLocalReports,
    readLocal: loadLocalReports,
    saveLocalAll,

    suggestedResponsePartners: suggestedResponsePartnersFor,
    suggestedResponsePartnersText
  });

  window.FTNReports = api;
})();
