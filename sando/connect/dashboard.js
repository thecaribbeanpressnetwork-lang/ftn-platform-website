/* ==========================================================
   FTN Platform — Sando Connect
   dashboard.js
   Version: 1.0.1 Production Preview Controller Repair Pass 3
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Production dashboard controller for Sando Connect.
   - Feeds Dashboard V2, Executive Brief, Leaderboards, Charts,
     Widgets, Newswire, Notifications, and Integration.
   - Supports Preview Mode and Live Mode.
   - Applies Today / Week / Month / Year / All Time filters.
   - Prevents duplicate confirmations from the same device.
   - Preserves browser global compatibility: window.FTNDashboard

   Public Language Rule:
   - Factual.
   - No unsupported opinions.
   - No AI wording.
   - No "civic intelligence" wording in public-facing copy.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.1-production-preview-repair-pass-3";

  const STORAGE_KEY = "ftn_dashboard_state_v1";
  const DEVICE_ID_KEY = "ftn_device_id_v1";
  const CONFIRMATIONS_KEY = "ftn_report_confirmations_v1";
  const FOLLOWED_KEY = "ftn_followed_reports_v1";

  const PERIODS = Object.freeze({
    today: "Today",
    yesterday: "Yesterday",
    "this-week": "This Week",
    "last-7-days": "Last 7 Days",
    "this-month": "This Month",
    "last-month": "Last Month",
    "this-year": "This Year",
    "all-time": "All Time"
  });

  const STATUS_LABELS = Object.freeze({
    reported: "Reported",
    verified: "Verified",
    assigned: "Assigned",
    "in-progress": "In Progress",
    resolved: "Resolved",
    confirmed: "Confirmed"
  });

  const STATE = {
    initialized: false,
    reports: [],
    filteredReports: [],
    period: "all-time",
    mode: "preview",
    deviceId: "",
    confirmations: {},
    followed: [],
    metrics: null,
    target: null,
    lastUpdatedAt: null,
    dirty: { dashboard: false, activity: false },
    searchQuery: ""
  };

  /* ========================================================
     01. INITIALIZATION
  ======================================================== */

  function init(options = {}) {
    if (STATE.initialized) {
      return api;
    }

    STATE.target = options.target || "#dashboardSection";
    STATE.deviceId = getDeviceId();
    STATE.confirmations = readModeJson(CONFIRMATIONS_KEY, {});
    STATE.followed = readModeJson(FOLLOWED_KEY, []);
    STATE.period = options.period || readJson(STORAGE_KEY, {}).period || getPeriodFromDom() || "all-time";
    STATE.mode = getMode();

    setReports(options.reports || getInitialReports(), { silent: true });
    bindControls();
    bindKernelEvents();
    refreshDashboard({ reason: "init" });

    STATE.initialized = true;
    emit("dashboard:ready", { version: VERSION });
    return api;
  }

  function bindKernelEvents() {
    if (!window.FTNKernel || bindKernelEvents.bound) return;
    bindKernelEvents.bound = true;

    FTNKernel.register?.("dashboard", api, {
      autoInit: false,
      meta: { version: VERSION }
    });

    FTNKernel.listen?.("reports:updated", ({ payload }) => {
      setReports(payload.reports || [], { silent: true });
    });

    FTNKernel.listen?.("report:created", ({ payload }) => {
      if (payload.report) addReport(payload.report);
    });

    FTNKernel.listen?.("mode:changed", ({ payload }) => {
      STATE.mode = payload.mode || getMode();
      setReports(getInitialReports(), { silent: true });
      refreshDashboard({ reason: "mode-changed" });
    });

    FTNKernel.listen?.("scenario:changed", () => {
      if (getMode() === "preview") setReports(getInitialReports());
    });

    FTNKernel.listen?.("dashboard:refresh", () => refreshDashboard({ reason: "kernel-refresh" }));

    FTNKernel.listen?.("ui:sectionChanged", ({ payload }) => {
      const section = payload?.section;
      if (section === "dashboard" && STATE.dirty.dashboard) {
        refreshDashboard({ reason: "section-activated" });
      } else if (section === "activity" && STATE.dirty.activity) {
        renderActivityFeed();
        STATE.dirty.activity = false;
      }
    });
  }

  function isSectionActive(section) {
    const active = window.FTNUI?.getUIState?.()?.activeSection;
    // If ui.js isn't available for some reason, default to rendering
    // rather than silently going stale.
    if (!active) return true;
    return active === section;
  }

  function bindControls() {
    const timeFilter =
      document.querySelector("#dashboardTimeFilter") ||
      document.querySelector("#dashboardV2Period");

    if (timeFilter && timeFilter.dataset.ftnDashboardBound !== "true") {
      timeFilter.dataset.ftnDashboardBound = "true";
      timeFilter.value = STATE.period;
      timeFilter.addEventListener("change", () => {
        setDashboardPeriod(timeFilter.value);
      });
    }

    const searchInput = document.querySelector("#citizenSearchInput");
    if (searchInput && searchInput.dataset.ftnDashboardBound !== "true") {
      searchInput.dataset.ftnDashboardBound = "true";

      let debounceTimer = null;
      searchInput.addEventListener("input", () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
          setSearchQuery(searchInput.value);
          document.querySelector("#recentReportsBtn")?.classList.toggle("is-active", !searchInput.value.trim());
        }, 150);
      });
    }

    const recentBtn = document.querySelector("#recentReportsBtn");
    if (recentBtn && recentBtn.dataset.ftnDashboardBound !== "true") {
      recentBtn.dataset.ftnDashboardBound = "true";
      recentBtn.addEventListener("click", () => {
        const input = document.querySelector("#citizenSearchInput");
        if (input) input.value = "";
        recentBtn.classList.add("is-active");
        setSearchQuery("");
      });
    }

    // The actual case-ID lookup is index.html's inline bootstrap script
    // (window.FTNIndexBridge -> searchReport(), bound via bind("issueSearchBtn", ...)).
    // This only adds the Enter-key convenience by reusing that same click
    // handler -- it must not reimplement the lookup itself, or the two
    // independent handlers fire together on every click.
    const issueSearchInput = document.querySelector("#issueSearchInput");
    const issueSearchBtn = document.querySelector("#issueSearchBtn");
    if (issueSearchInput && issueSearchInput.dataset.ftnDashboardBound !== "true") {
      issueSearchInput.dataset.ftnDashboardBound = "true";
      issueSearchInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          issueSearchBtn?.click();
        }
      });
    }

    // Confirm/Follow/Share on activity cards are handled exclusively by
    // reports.js's bindGlobalActions() (same [data-confirm-report]/
    // [data-follow-report]/[data-share-report] attributes this module
    // renders). This file used to duplicate that binding with its own
    // separate confirmReport()/followReport()/shareReport() implementations
    // -- a single tap fired both, producing double toasts, a localStorage
    // write race, and (for Share) two native share sheets back to back.
    // reports.js's copies are the canonical ones: they also sync
    // verifications/confirmations to Supabase, which this module's copies
    // never did. Do not re-add a click bind for these three actions here.
  }

  /* ========================================================
     02. REPORT DATA
  ======================================================== */

  function setReports(reports = [], options = {}) {
    STATE.reports = normalizeReports(reports);
    applyFilters();
    persistState();

    if (!options.silent) {
      refreshDashboard({ reason: "set-reports" });
      emit("reports:updated", { reports: STATE.reports });
    }

    return getDashboardState();
  }

  function setDashboardIssues(reports = []) {
    return setReports(reports, { silent: true });
  }

  function addReport(report) {
    const normalized = normalizeReport(report);
    const existingIndex = STATE.reports.findIndex((item) => reportKey(item) === reportKey(normalized));

    if (existingIndex >= 0) {
      STATE.reports[existingIndex] = {
        ...STATE.reports[existingIndex],
        ...normalized
      };
    } else {
      STATE.reports.unshift(normalized);
    }

    applyFilters();
    persistState();
    refreshDashboard({ reason: "add-report" });

    emit("report:added", { report: normalized });
    return normalized;
  }

  function findReport(caseNumber) {
    const key = String(caseNumber || "").trim();
    return STATE.reports.find((report) => report.caseNumber === key || report.id === key) || null;
  }

  function getReports() {
    return STATE.reports.slice();
  }

  function getFilteredReports() {
    return STATE.filteredReports.slice();
  }

  function getDashboardState() {
    return {
      initialized: STATE.initialized,
      version: VERSION,
      mode: STATE.mode,
      period: STATE.period,
      issues: getReports(),
      reports: getReports(),
      filteredIssues: getFilteredReports(),
      filteredReports: getFilteredReports(),
      // Period-filtered only (see getFilteredReports()) -- search is
      // applied separately, on top of this, only inside
      // renderActivityFeed()'s own local render. Exposed here (plus
      // matchesSearch on the public api below) so other consumers of
      // "what's currently visible" -- explore-map.js's Map view -- can
      // apply the exact same search filter instead of ignoring it.
      searchQuery: STATE.searchQuery,
      metrics: STATE.metrics,
      followed: STATE.followed.slice(),
      confirmations: { ...STATE.confirmations },
      lastUpdatedAt: STATE.lastUpdatedAt
    };
  }

  /* ========================================================
     03. FILTERS
  ======================================================== */

  function setDashboardPeriod(period = "all-time") {
    STATE.period = PERIODS[period] ? period : "all-time";

    const timeFilter = document.querySelector("#dashboardTimeFilter");
    const v2Filter = document.querySelector("#dashboardV2Period");
    if (timeFilter) timeFilter.value = STATE.period;
    if (v2Filter) v2Filter.value = STATE.period;

    applyFilters();
    persistState();
    refreshDashboard({ reason: "period-changed" });

    emit("dashboard:periodChanged", {
      period: STATE.period,
      label: PERIODS[STATE.period]
    });

    return STATE.period;
  }

  function applyFilters() {
    STATE.filteredReports = filterByPeriod(STATE.reports, STATE.period);
    STATE.metrics = calculateMetrics(STATE.filteredReports, STATE.reports);
    STATE.lastUpdatedAt = new Date().toISOString();
  }

  function filterByPeriod(reports = [], period = "all-time") {
    const now = new Date();

    return (Array.isArray(reports) ? reports : []).filter((report) => {
      const date = new Date(report.created_at || report.createdAt);
      if (Number.isNaN(date.getTime())) return false;

      if (period === "all-time") return true;
      if (period === "today") return sameDay(date, now);
      if (period === "yesterday") {
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        return sameDay(date, yesterday);
      }
      if (period === "last-7-days") return date >= daysAgo(7);
      if (period === "this-week") return date >= startOfWeek(now);
      if (period === "this-month") return date >= new Date(now.getFullYear(), now.getMonth(), 1);
      if (period === "last-month") {
        const firstThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return date >= firstLastMonth && date < firstThisMonth;
      }
      if (period === "this-year") return date >= new Date(now.getFullYear(), 0, 1);

      return true;
    });
  }

  /* ========================================================
     04. METRICS
  ======================================================== */

  function calculateMetrics(filtered = STATE.filteredReports, all = STATE.reports) {
    const reports = normalizeReports(filtered);
    const total = reports.length;

    const open = reports.filter((r) => r.status !== "resolved").length;
    const resolved = reports.filter((r) => r.status === "resolved").length;
    const verified = reports.filter((r) => r.status === "verified").length;
    const assigned = reports.filter((r) => r.status === "assigned").length;
    const inProgress = reports.filter((r) => r.status === "in-progress").length;
    const withPhotos = reports.filter(hasPhotoEvidence).length;
    const withGps = reports.filter(hasGps).length;
    const confirmations = reports.reduce((sum, r) => sum + Number(r.confirmations || 0), 0);

    const categoryCounts = countBy(reports, (r) => r.category || r.issueType || "Other");
    const communityCounts = countBy(reports, (r) => r.community || "Unspecified location");
    const statusCounts = countBy(reports, (r) => r.status || "reported");

    const topCategory = topEntry(categoryCounts);
    const topCommunity = topEntry(communityCounts);

    const evidenceRate = percent(withPhotos, total);
    const gpsRate = percent(withGps, total);
    const resolutionRate = percent(resolved, total);

    const healthScore = calculateHealthScore({
      total,
      evidenceRate,
      gpsRate,
      resolutionRate,
      confirmations
    });

    return {
      total,
      open,
      resolved,
      verified,
      assigned,
      inProgress,
      withPhotos,
      withGps,
      confirmations,
      evidenceRate,
      gpsRate,
      resolutionRate,
      categoryCounts,
      communityCounts,
      statusCounts,
      topCategory,
      topCommunity,
      healthScore,
      period: STATE.period,
      periodLabel: PERIODS[STATE.period] || "All Time",
      allCount: Array.isArray(all) ? all.length : total
    };
  }

  function calculateHealthScore(input) {
    if (!input.total) return 0;

    let score = 35;
    score += Math.min(25, Math.round(input.evidenceRate * 0.25));
    score += Math.min(15, Math.round(input.gpsRate * 0.15));
    score += Math.min(20, Math.round(input.resolutionRate * 0.2));
    score += Math.min(5, input.confirmations);

    return clamp(score, 0, 100);
  }

  /* ========================================================
     05. RENDERING
  ======================================================== */

  function refreshDashboard(options = {}) {
    applyFilters();

    // Dashboard/brief/leaderboards and the activity feed are expensive DOM
    // rebuilds (activity alone can rebuild 200+ report cards). Background
    // events (demo simulation ticks, report submissions) used to force all
    // of this to re-render even while the user was looking at a completely
    // different section. Skip the work for whichever half isn't visible and
    // catch up the moment the user actually navigates there.
    if (isSectionActive("dashboard")) {
      renderLegacyDashboard();
      renderDashboardV2();
      renderExecutiveBrief();
      renderLeaderboards();
      STATE.dirty.dashboard = false;
    } else {
      STATE.dirty.dashboard = true;
    }

    renderNewswire();

    if (isSectionActive("activity")) {
      renderActivityFeed();
      STATE.dirty.activity = false;
    } else {
      STATE.dirty.activity = true;
    }

    emit("dashboard:refreshed", {
      reason: options.reason || "manual",
      metrics: STATE.metrics,
      period: STATE.period
    });

    return getDashboardState();
  }

  function renderLegacyDashboard() {
    const metrics = STATE.metrics || calculateMetrics();

    setText("#reportsSubmittedCount", metrics.total);
    setText("#openCasesCount", metrics.open);
    setText("#resolvedCasesCount", metrics.resolved);
    setText("#communitiesParticipatingCount", Object.keys(metrics.communityCounts).length);
    // "N/A" matches #topReportType's own fallback below and the field's
    // original static default -- reads as "no value yet" rather than
    // "Coming Soon", which looked like an unfinished/broken stat in a slot
    // where every sibling tile shows a real number. The tile's own caption
    // ("This will show real timing once enough reports have been
    // resolved.") already explains why.
    setText("#averageResolutionTime", "N/A");
    setText("#topReportType", metrics.topCategory ? `${metrics.topCategory[0]} (${metrics.topCategory[1]})` : "N/A");

    setText("#roadIssueCount", metrics.categoryCounts["Road Issue"] || 0);
    setText("#drainageIssueCount", metrics.categoryCounts["Drainage Issue"] || 0);
    setText("#garbageIssueCount", metrics.categoryCounts["Garbage / Illegal Dumping"] || 0);
    setText("#noiseIssueCount", metrics.categoryCounts["Noise Complaint"] || 0);
    setText("#streetlightIssueCount", metrics.categoryCounts.Streetlight || 0);
    setText("#publicSafetyIssueCount", metrics.categoryCounts["Public Safety"] || 0);

    renderCommunitySnapshot(metrics.communityCounts);
    renderCommunityPulse(metrics);
    renderFTNTrends(metrics);
    renderCommunityHonors(metrics);
  }

  function renderDashboardV2() {
    if (!window.FTNDashboardV2) return;

    try {
      if (typeof FTNDashboardV2.setReports === "function") {
        FTNDashboardV2.setReports(STATE.reports);
      }

      if (typeof FTNDashboardV2.setPeriod === "function") {
        FTNDashboardV2.setPeriod(STATE.period);
      }

      if (typeof FTNDashboardV2.refresh === "function") {
        FTNDashboardV2.refresh();
      }
    } catch (error) {
      console.warn("Dashboard V2 refresh failed.", error);
    }
  }

  function renderExecutiveBrief() {
    if (!window.FTNExecutiveBrief?.generate) return;

    try {
      const brief = FTNExecutiveBrief.generate({ reports: STATE.reports }, { period: STATE.period });

      const target =
        document.querySelector("#executiveBriefV2") ||
        document.querySelector("[data-executive-brief-v2]");

      if (target && FTNExecutiveBrief.render) {
        FTNExecutiveBrief.render(target, brief);
      }

      renderLegacyExecutiveBrief(brief);
    } catch (error) {
      console.warn("Executive brief render failed.", error);
    }
  }

  function renderLeaderboards() {
    if (!window.FTNLeaderboards?.generate) return;

    try {
      const founders = getFounderProgress();
      const leaders = FTNLeaderboards.generate(STATE.filteredReports, founders);

      const target =
        document.querySelector("#leaderboardsPanel") ||
        document.querySelector("[data-leaderboards-panel]");

      if (target && FTNLeaderboards.render) {
        FTNLeaderboards.render(target, leaders);
      }
    } catch (error) {
      console.warn("Leaderboards render failed.", error);
    }
  }

  function renderNewswire() {
    if (!window.FTNNewswire?.setReports) return;

    try {
      FTNNewswire.setReports(STATE.filteredReports, { keepIndex: true });
    } catch (error) {
      console.warn("Newswire render failed.", error);
    }
  }

  function matchesSearch(report, query) {
    const q = query.toLowerCase();
    return [report.community, report.landmark, report.category, report.title, report.description, report.caseNumber]
      .some((field) => String(field || "").toLowerCase().includes(q));
  }

  function setSearchQuery(query) {
    STATE.searchQuery = String(query || "").trim();
    renderActivityFeed();
    // Lets explore-map.js (or any other "what's currently visible"
    // consumer) know to re-read getDashboardState().searchQuery and
    // re-filter, the same way it already reacts to a period change.
    emit("dashboard:searchChanged", { query: STATE.searchQuery });
  }

  function renderActivityFeed() {
    const list =
      document.querySelector("#reportsList") ||
      document.querySelector("[data-reports-list]");

    if (!list) return;

    const visible = STATE.searchQuery
      ? STATE.filteredReports.filter((report) => matchesSearch(report, STATE.searchQuery))
      : STATE.filteredReports;

    list.innerHTML = "";

    if (!visible.length) {
      list.innerHTML = STATE.searchQuery
        ? `<div class="empty-state">No reports match "${escapeHtml(STATE.searchQuery)}". Try a community, street, landmark, or category.</div>`
        : getMode() === "live"
          ? `<div class="empty-state"><strong>No live reports yet.</strong><p>Sando Connect is in Live Mode and has not received any real reports yet. Reports submitted by residents will appear here as soon as they come in.</p></div>`
          : `<div class="empty-state">No reports are available for this period.</div>`;
      return;
    }

    // Build off-DOM and insert once — appending each card directly to the
    // already-attached, visible list would force a layout pass per card.
    const fragment = document.createDocumentFragment();
    visible.forEach((report) => {
      fragment.appendChild(createReportCard(report));
    });
    list.appendChild(fragment);
    window.FTNReports?.renderVerificationSummaries?.(list);
  }

  function renderCommunitySnapshot(communityCounts) {
    const target = document.querySelector("#communitySnapshot");
    if (!target) return;

    const entries = Object.entries(communityCounts || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);

    target.innerHTML = entries.length
      ? entries.map(([community, count]) => `<li><span>${escapeHtml(community)}</span><strong>${escapeHtml(formatNumber(count))}</strong></li>`).join("")
      : `<li>No reports loaded yet.</li>`;
  }

  function renderCommunityPulse(metrics) {
    const total = metrics.total;
    const road = metrics.categoryCounts["Road Issue"] || 0;
    const water = metrics.categoryCounts["Water Supply"] || 0;
    const roadPct = percent(road, total);
    const waterPct = percent(water, total);

    setText("#pulseRoadTrend", total ? `Road conditions represent ${roadPct}% of all reports in this area.` : "No road condition reports are available in this view.");
    setText("#pulseRoadScore", `${roadPct}%`);

    setText("#pulseWaterTrend", total ? `Water-related issues represent ${waterPct}% of all reports in this area.` : "No water-related reports are available in this view.");
    setText("#pulseWaterScore", `${waterPct}%`);

    setText("#pulseParticipationTrend", `${formatNumber(total)} reports are included in this summary.`);
    setText("#pulseParticipationScore", total);

    setText("#pulsePhotoTrend", total ? `Photo evidence is included in ${metrics.evidenceRate}% of reports.` : "No photo evidence data is available in this view.");
    setText("#pulsePhotoScore", `${metrics.evidenceRate}%`);
  }

  function renderFTNTrends(metrics) {
    const target = document.querySelector("#ftnTrendsList");
    if (!target) return;

    const trends = [];

    if (metrics.topCategory) {
      const [category, count] = metrics.topCategory;
      trends.push({
        tag: "Top Category",
        title: category,
        body: `${category} represents ${percent(count, metrics.total)}% of submitted reports.`
      });
    }

    if (metrics.topCommunity) {
      const [community, count] = metrics.topCommunity;
      trends.push({
        tag: "Top Community",
        title: community,
        body: `${community} has ${formatNumber(count)} reports in this period.`
      });
    }

    trends.push({
      tag: "Evidence",
      title: "Photo Evidence",
      body: `Photo evidence is included in ${metrics.evidenceRate}% of reports.`
    });

    trends.push({
      tag: "Status",
      title: "Resolved Reports",
      body: `${formatNumber(metrics.resolved)} reports are marked as resolved.`
    });

    target.innerHTML = trends.map((trend) => `
      <article class="trend-card">
        <span class="intelligence-tag">${escapeHtml(trend.tag)}</span>
        <h3>${escapeHtml(trend.title)}</h3>
        <p>${escapeHtml(trend.body)}</p>
      </article>
    `).join("");
  }

  function renderCommunityHonors(metrics) {
    const topCommunity = metrics.topCommunity;
    const health = metrics.healthScore;

    setText("#mostReportedCommunityText", topCommunity
      ? `${topCommunity[0]} has the highest reporting activity with ${formatNumber(topCommunity[1])} reports.`
      : "No community reporting activity is available in this view.");

    setText("#mostImprovedCommunityText", "Community improvement rankings require resolved reports over multiple reporting periods.");

    if (metrics.total) {
      setText("#communityHealthScore", health);
      setText("#communityHealthText", `Community Health Score is ${health}.`);
    } else {
      setText("#communityHealthScore", "--");
      setText("#communityHealthText", "Health Score will combine resolution, participation, evidence, and appreciation once reports exist in this view.");
    }
  }

  function renderLegacyExecutiveBrief(brief) {
    const list = document.querySelector("#executiveBriefList");
    const date = document.querySelector("#executiveBriefDate");
    const metrics = brief.metrics || {};

    if (date) {
      date.textContent = new Date().toLocaleDateString(undefined, {
        weekday: "long",
        month: "short",
        day: "numeric"
      });
    }

    // Previously a hardcoded "Good Morning" shown at any hour -- now
    // reflects the actual local time.
    const hour = new Date().getHours();
    setText("#executiveBriefGreeting", hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening");

    setText("#executiveBriefTotal", formatNumber(metrics.total || 0));
    setText("#executiveBriefOpen", formatNumber(metrics.open || 0));
    setText("#executiveBriefResolved", formatNumber(metrics.resolved || 0));
    setText("#executiveBriefUrgent", formatNumber(metrics.urgent || 0));

    if (list) {
      list.innerHTML = (brief.lines || []).slice(0, 6).map((line) => `<li>${escapeHtml(line)}</li>`).join("");
    }

    const talkingPoints = document.querySelector("#executiveBriefTalkingPoints");
    if (talkingPoints) {
      talkingPoints.innerHTML = (brief.talkingPoints || []).map((point) => `<li>${escapeHtml(point)}</li>`).join("");
    }

    const observations = document.querySelector("#executiveBriefObservations");
    if (observations) {
      observations.innerHTML = (brief.observations || []).map((observation) => `<li>${escapeHtml(observation)}</li>`).join("");
    }

    const questions = document.querySelector("#executiveBriefQuestions");
    if (questions) {
      questions.innerHTML = (brief.questions || []).map((question) => `<li>${escapeHtml(question)}</li>`).join("");
    }

    const trend = document.querySelector("#executiveBriefTrend");
    if (trend) {
      trend.textContent = metrics.participationTrend?.sentence || "";
    }
  }

  function createReportCard(report) {
    const r = normalizeReport(report);
    const article = document.createElement("article");
    article.className = "report-card activity-card";
    article.dataset.caseNumber = r.caseNumber;

    // Read from reports.js -- the canonical writer since the duplicate
    // confirm/follow handlers above were removed -- rather than this
    // module's own STATE.confirmations/STATE.followed, which are only
    // ever hydrated once at init and would otherwise show stale
    // "not confirmed yet" state right after a real confirm/follow.
    const confirmed = window.FTNReports?.isConfirmedByDevice
      ? window.FTNReports.isConfirmedByDevice(r.caseNumber)
      : (STATE.confirmations[r.caseNumber] || []).some((entry) => entry.deviceId === STATE.deviceId);
    const followed = (window.FTNReports?.getFollowed?.() || STATE.followed).includes(r.caseNumber);
    const flagged = window.FTNReports?.isFlaggedByDevice?.(r.caseNumber) || false;
    const isDemo = String(r.caseNumber || "").startsWith("FTN-DEMO-");

    article.innerHTML = `
      <div class="activity-card__header">
        <div>
          <p class="eyebrow">${escapeHtml(r.category)}</p>
          <h3>${escapeHtml(r.title)}</h3>
        </div>
        <div class="activity-card__badges">
          ${isDemo ? `<span class="status-pill status-demo" title="Demonstration data — not a real community report">Demo</span>` : ""}
          <span class="status-pill status-${escapeHtml(window.FTNReports?.lifecycleStatusFor?.(r) || r.status)}">${escapeHtml(window.FTNReports?.lifecycleLabel?.(r) || statusLabel(r.status))}</span>
        </div>
      </div>

      <p class="activity-card__description">${escapeHtml(r.description || "No description provided.")}</p>

      <div class="activity-card__meta">
        <span>${escapeHtml(r.community)}</span>
        <span>${escapeHtml(r.caseNumber)}</span>
        <span>${escapeHtml(formatDate(r.created_at))}</span>
        <span>${escapeHtml(formatNumber(r.confirmations || 0))} confirmations</span>
        ${hasPhotoEvidence(r) ? `<span>Photo evidence</span>` : ""}
      </div>

      ${renderReportPhotos(r)}

      <p class="activity-card__verification-summary" data-verification-summary="${escapeHtml(r.caseNumber)}" hidden></p>

      <div class="activity-card__actions">
        <button type="button" class="secondary small" data-confirm-report="${escapeHtml(r.caseNumber)}" ${confirmed ? "disabled" : ""}>
          ${confirmed ? "You See This Too" : "I See This Too"}
        </button>
        <button type="button" class="secondary small" data-follow-report="${escapeHtml(r.caseNumber)}">
          ${followed ? "Following" : "Follow Report"}
        </button>
        <button type="button" class="secondary small" data-verify-report="${escapeHtml(r.caseNumber)}">Add Evidence</button>
        <button type="button" class="secondary small" data-share-report="${escapeHtml(r.caseNumber)}">Share</button>
        <button type="button" class="secondary small" data-flag-report="${escapeHtml(r.caseNumber)}" ${flagged ? "disabled" : ""}>
          ${flagged ? "Reported" : "Report Submission"}
        </button>
      </div>
    `;

    return article;
  }

  function renderReportPhotos(report) {
    const photos = Array.isArray(report.photos) ? report.photos.filter(Boolean).slice(0, 4) : [];
    if (!photos.length) return "";

    return `
      <div class="preview-grid report-gallery">
        ${photos.map((src, index) => `<img src="${escapeHtml(src)}" alt="Report photo ${index + 1}" loading="lazy">`).join("")}
      </div>
    `;
  }

  /* ========================================================
     06. CONFIRM / FOLLOW / SHARE
     Removed: this module's own confirmReport()/followReport()/
     shareReport()/isConfirmedByDevice() were an exact duplicate of
     reports.js's implementations, independently bound to the same
     [data-confirm-report]/[data-follow-report]/[data-share-report]
     attributes (see bindControls() above) -- a single tap fired both.
     reports.js's copies are canonical (see that section's comment for
     why). STATE.confirmations/STATE.followed are still hydrated at
     init below for getDashboardState()'s existing snapshot shape, just
     no longer written here -- see createReportCard()'s confirmed/
     followed reads, which now go through window.FTNReports instead.
  ======================================================== */

  /* ========================================================
     07. INTEGRATION HELPERS
  ======================================================== */

  function getInitialReports() {
    const mode = getMode();

    // integration.getActiveReports() is mode-aware and, in preview mode,
    // already merges the demo dataset with any reports the user has
    // submitted while previewing — prefer it over a direct demo-engine call
    // so those submissions never get silently dropped.
    if (window.FTNIntegration?.getActiveReports) {
      const reports = window.FTNIntegration.getActiveReports();
      if (Array.isArray(reports) && reports.length) return reports;
    }

    if (mode === "preview") {
      const demoReports = window.FTNDemoEngine?.getReports?.() || window.FTNDemoEngine?.generate?.();
      if (Array.isArray(demoReports) && demoReports.length) return demoReports;
    }

    if (window.FTNReports?.readLocal) {
      return window.FTNReports.readLocal();
    }

    // Last-resort path (reports.js itself failed to load) -- must match
    // reports.js's own namespaced storage key, not the pre-namespace flat
    // key this used to read, or a working reports.js and this fallback
    // would silently disagree about which reports exist.
    return readModeJson(window.FTN_CONFIG?.REPORTS?.storageKey || "ftn_reports_v1", []);
  }

  function getMode() {
    return window.FTNKernel?.getState?.("mode") ||
      (window.FTNLaunch?.getStatus?.()?.isLive ? "live" : "preview");
  }

  function getFounderProgress() {
    if (window.FTNLaunch?.getFounderProgress) return window.FTNLaunch.getFounderProgress();
    if (window.FTNFounders?.progress) return window.FTNFounders.progress();
    if (window.Founders?.progress) return window.Founders.progress();
    return { count: 0, target: 100000 };
  }

  function persistState() {
    writeJson(STORAGE_KEY, {
      period: STATE.period,
      mode: STATE.mode,
      lastUpdatedAt: STATE.lastUpdatedAt
    });
  }

  /* ========================================================
     08. NORMALIZATION
  ======================================================== */

  function normalizeReports(reports = []) {
    return (Array.isArray(reports) ? reports : [])
      .map(normalizeReport)
      .filter(Boolean)
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  function normalizeReport(report) {
    if (!report) return null;

    const photos = Array.isArray(report.photos)
      ? report.photos
      : report.photo_data_url || report.photoDataUrl
        ? [report.photo_data_url || report.photoDataUrl]
        : [];

    return {
      id: String(report.id || report.caseNumber || createId()),
      caseNumber: report.caseNumber || report.case_number || report.id || createCaseNumber(),
      title: report.title || "Untitled Report",
      category: report.category || report.issueType || "Other",
      issueType: report.issueType || report.category || "Other",
      community: report.community || report.location?.humanLocation || "Unspecified location",
      description: report.description || "",
      status: normalizeStatus(report.status),
      lifecycleStatus: report.lifecycleStatus || report.metadata?.lifecycleStatus || "",
      created_at: report.created_at || report.createdAt || new Date().toISOString(),
      updated_at: report.updated_at || report.updatedAt || report.created_at || new Date().toISOString(),
      photos,
      photo_data_url: report.photo_data_url || report.photoDataUrl || photos[0] || "",
      latitude: numberOrNull(report.latitude ?? report.location?.gps?.latitude),
      longitude: numberOrNull(report.longitude ?? report.location?.gps?.longitude),
      confirmations: Number(report.confirmations || 0),
      followers: Number(report.followers || 0),
      timeline: Array.isArray(report.timeline) ? report.timeline : [],
      severity: report.severity || "",
      dynamicFields: report.dynamicFields || {},
      metadata: report.metadata || {},
      intelligence: report.intelligence || {},
      evidence: report.evidence || {}
    };
  }

  function reportKey(report) {
    return report?.caseNumber || report?.id || "";
  }

  function normalizeStatus(status) {
    const value = String(status || "reported").toLowerCase();
    return STATUS_LABELS[value] ? value : "reported";
  }

  /* ========================================================
     09. GENERAL HELPERS
  ======================================================== */

  function countBy(items, fn) {
    return (items || []).reduce((acc, item) => {
      const key = String(fn(item) || "Unspecified").trim();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }

  function topEntry(obj) {
    const entries = Object.entries(obj || {});
    return entries.length ? entries.sort((a, b) => b[1] - a[1])[0] : null;
  }

  function percent(part, total) {
    const p = Number(part || 0);
    const t = Number(total || 0);
    if (!t) return 0;
    return Math.round((p / t) * 100);
  }

  function hasPhotoEvidence(report) {
    return Boolean(report.photo_data_url || report.photoDataUrl || (Array.isArray(report.photos) && report.photos.length));
  }

  function hasGps(report) {
    return Number.isFinite(Number(report.latitude)) && Number.isFinite(Number(report.longitude));
  }

  function getDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = createId();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  }

  function createId() {
    return globalThis.crypto?.randomUUID?.() || `ftn-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function createCaseNumber() {
    const d = new Date();
    return `FTN-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }

  function numberOrNull(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  function startOfWeek(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d;
  }

  function daysAgo(days) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - Number(days || 0));
    return d;
  }

  function statusLabel(status) {
    return STATUS_LABELS[status] || titleCase(status);
  }

  function titleCase(value) {
    return String(value || "")
      .replaceAll("-", " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function formatNumber(value) {
    return new Intl.NumberFormat().format(Number(value || 0));
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, Number(value || 0)));
  }

  function setText(selectorOrElement, value) {
    const elements = typeof selectorOrElement === "string"
      ? document.querySelectorAll(selectorOrElement)
      : [selectorOrElement];

    elements.forEach((el) => {
      if (el) el.textContent = String(value ?? "");
    });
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

  // Same demo/live isolation as reports.js's namespacedKey()/
  // readModeJson()/writeModeJson() -- dashboard.js reads and writes the
  // exact same confirmations/follows records reports.js owns, so both
  // files must resolve to the same namespaced key or they'd silently
  // disagree about which bucket a confirmation lives in.
  function namespacedKey(baseKey) {
    const mode = getMode() === "live" ? "live" : "demo";
    return baseKey.replace(/^ftn_/, `ftn_${mode}_`);
  }

  function readModeJson(baseKey, fallback) {
    return readJson(namespacedKey(baseKey), fallback);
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
    if (window.FTNNotifications?.notify) {
      FTNNotifications.notify({ type, message });
    } else if (window.FTNUI?.showToast) {
      FTNUI.showToast(message, type);
    } else {
      console.log(`[FTN ${type}] ${message}`);
    }
  }

  function emit(name, payload) {
    if (window.FTNKernel?.emit) FTNKernel.emit(name, payload);
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  function getPeriodFromDom() {
    return document.querySelector("#dashboardTimeFilter")?.value ||
      document.querySelector("#dashboardV2Period")?.value ||
      "all-time";
  }

  /* ========================================================
     10. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    init,

    setReports,
    setDashboardIssues,
    addReport,
    findReport,
    getReports,
    getFilteredReports,
    getDashboardState,

    setDashboardPeriod,
    filterByPeriod,
    calculateMetrics,
    matchesSearch,

    refreshDashboard,
    renderLegacyDashboard,
    renderDashboardV2,
    renderExecutiveBrief,
    renderLeaderboards,
    renderNewswire,
    renderActivityFeed,

    normalizeReport,
    normalizeReports
  });

  window.FTNDashboard = api;
})();
