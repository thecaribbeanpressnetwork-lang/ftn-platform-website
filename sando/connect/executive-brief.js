/* ==========================================================
   FTN Platform — Sando Connect
   executive-brief.js
   Version: 1.0.0 Preview
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Generate factual executive reporting summaries.
   - Convert dashboard/report metrics into concise briefing lines.
   - Avoid opinion, speculation, or unsupported recommendations.
   - Integrate with FTNKernel, FTNShare, FTNWidgets, FTNCharts,
     FTNDashboard, FTNReports, and FTNPlatform when available.

   Browser Global:
   - window.FTNExecutiveBrief

   Writing Standard:
   - Fact only.
   - Concise.
   - Data-backed.
   - Suitable for residents, councillors, journalists, and decision-makers.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";

  const PERIOD_LABELS = Object.freeze({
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
    resolved: "Resolved"
  });

  const CATEGORY_LANGUAGE = Object.freeze({
    "Road Issue": {
      label: "Road conditions",
      sentence: "Road conditions account for {percent}% of submitted reports."
    },
    "Drainage Issue": {
      label: "Drainage issues",
      sentence: "Drainage issues account for {percent}% of submitted reports."
    },
    "Garbage / Illegal Dumping": {
      label: "Garbage and illegal dumping",
      sentence: "Garbage and illegal dumping represent {percent}% of submitted reports."
    },
    Streetlight: {
      label: "Streetlight reports",
      sentence: "Streetlight reports account for {percent}% of submitted reports."
    },
    "Water Supply": {
      label: "Water-related issues",
      sentence: "Water-related issues represent {percent}% of all reports."
    },
    "Public Safety": {
      label: "Public safety reports",
      sentence: "Public safety reports account for {percent}% of submitted reports."
    },
    "Community Facility": {
      label: "Community facility reports",
      sentence: "Community facility reports represent {percent}% of submitted reports."
    },
    "Noise Complaint": {
      label: "Noise complaints",
      sentence: "Noise complaints account for {percent}% of submitted reports."
    },
    "Community Suggestion": {
      label: "Community suggestions",
      sentence: "Community suggestions represent {percent}% of submitted reports."
    },
    "Community Appreciation": {
      label: "Community appreciation reports",
      sentence: "Community appreciation reports account for {percent}% of submitted reports."
    },
    Other: {
      label: "Other reports",
      sentence: "Other reports account for {percent}% of submitted reports."
    }
  });

  const STATE = {
    lastBrief: null,
    lastOptions: null,
    kernelBound: false
  };

  /* ========================================================
     01. PUBLIC GENERATORS
  ======================================================== */

  function generate(input = {}, options = {}) {
    const reports = normalizeReports(input.reports || input.issues || getReportsFromDashboard() || []);
    const period = options.period || input.period || getDashboardPeriod() || "all-time";
    const filtered = filterByPeriod(reports, period);
    const metrics = calculateMetrics(filtered, reports, period);
    metrics.participationTrend = buildParticipationTrend(reports, period);

    const brief = {
      version: VERSION,
      generatedAt: new Date().toISOString(),
      mode: getMode(),
      period,
      periodLabel: PERIOD_LABELS[period] || titleCase(period),
      metrics,
      lines: buildBriefLines(metrics),
      summary: buildSummary(metrics),
      observations: buildObservations(metrics),
      questions: buildQuestions(metrics),
      talkingPoints: buildTalkingPoints(metrics),
      shareText: "",
      html: ""
    };

    brief.shareText = toShareText(brief);
    brief.html = toHtml(brief);

    STATE.lastBrief = brief;
    STATE.lastOptions = { ...options };

    emit("executiveBrief:generated", { brief });

    return brief;
  }

  function today(reports, options = {}) {
    return generate({ reports }, { ...options, period: "today" });
  }

  function thisWeek(reports, options = {}) {
    return generate({ reports }, { ...options, period: "this-week" });
  }

  function thisMonth(reports, options = {}) {
    return generate({ reports }, { ...options, period: "this-month" });
  }

  function thisYear(reports, options = {}) {
    return generate({ reports }, { ...options, period: "this-year" });
  }

  function refresh() {
    return generate({
      reports: getReportsFromDashboard()
    }, STATE.lastOptions || {});
  }

  function current() {
    return STATE.lastBrief;
  }

  /* ========================================================
     02. METRICS
  ======================================================== */

  function calculateMetrics(filteredReports = [], allReports = filteredReports, period = "all-time") {
    const reports = normalizeReports(filteredReports);
    const all = normalizeReports(allReports);

    const total = reports.length;
    const open = reports.filter((report) => report.status !== "resolved").length;
    const resolved = reports.filter((report) => report.status === "resolved").length;
    const withPhotos = reports.filter((report) => report.photos.length || report.photo_data_url || report.photoDataUrl).length;
    const withGps = reports.filter((report) => isFiniteNumber(report.latitude) && isFiniteNumber(report.longitude)).length;
    const urgentReports = reports.filter(isUrgentReport);
    const urgent = urgentReports.length;

    const categoryCounts = countBy(reports, (report) => report.category || report.issueType || "Other");
    const communityCounts = countBy(reports, (report) => report.community || "Unspecified location");
    const statusCounts = countBy(reports, (report) => report.status || "reported");

    const topCategory = topEntry(categoryCounts);
    const topCommunity = topEntry(communityCounts);
    const topUrgent = topEntry(countBy(urgentReports, (report) => report.category || report.issueType || "Other"));

    const evidenceRate = percent(withPhotos, total);
    const gpsRate = percent(withGps, total);
    const resolutionRate = percent(resolved, total);
    const urgentRate = percent(urgent, total);

    const confirmations = reports.reduce((sum, report) => sum + Number(report.confirmations || 0), 0);
    const followers = reports.reduce((sum, report) => sum + Number(report.followers || 0), 0);

    const todayCount = filterByPeriod(all, "today").length;
    const weekCount = filterByPeriod(all, "this-week").length;
    const monthCount = filterByPeriod(all, "this-month").length;
    const yearCount = filterByPeriod(all, "this-year").length;

    return {
      total,
      open,
      resolved,
      withPhotos,
      withGps,
      urgent,
      topUrgent,
      evidenceRate,
      gpsRate,
      resolutionRate,
      urgentRate,
      confirmations,
      followers,
      categoryCounts,
      communityCounts,
      statusCounts,
      topCategory,
      topCommunity,
      period,
      periodLabel: PERIOD_LABELS[period] || titleCase(period),
      todayCount,
      weekCount,
      monthCount,
      yearCount
    };
  }

  function isUrgentReport(report) {
    const severity = String(report.severity || "").toLowerCase();
    const urgency = String(report.dynamicFields?.urgency || "").toLowerCase();
    return severity === "critical" || severity === "high" || urgency === "critical" || urgency === "high";
  }

  function getPeriodRange(period, now = new Date()) {
    switch (period) {
      case "today":
        return { start: startOfDay(now), end: now };
      case "yesterday": {
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        return { start: startOfDay(yesterday), end: startOfDay(now) };
      }
      case "last-7-days":
        return { start: daysAgo(7), end: now };
      case "this-week":
        return { start: startOfWeek(now), end: now };
      case "this-month":
        return { start: new Date(now.getFullYear(), now.getMonth(), 1), end: now };
      case "last-month": {
        const firstThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return { start: firstLastMonth, end: firstThisMonth };
      }
      case "this-year":
        return { start: new Date(now.getFullYear(), 0, 1), end: now };
      default:
        return { start: null, end: now };
    }
  }

  function getPreviousPeriodRange(period, now = new Date()) {
    const range = getPeriodRange(period, now);
    if (!range.start) return null;

    const durationMs = range.end.getTime() - range.start.getTime();
    if (durationMs <= 0) return null;

    return {
      start: new Date(range.start.getTime() - durationMs),
      end: range.start
    };
  }

  function buildParticipationTrend(allReports, period) {
    const previousRange = getPreviousPeriodRange(period);
    if (!previousRange) {
      return { available: false, direction: "unavailable", changePercent: null, sentence: "Participation trend requires a bounded reporting period for comparison." };
    }

    const currentCount = filterByPeriod(allReports, period).length;
    const previousCount = allReports.filter((report) => {
      const date = new Date(report.created_at || report.createdAt);
      return !Number.isNaN(date.getTime()) && date >= previousRange.start && date < previousRange.end;
    }).length;

    if (!previousCount && !currentCount) {
      return { available: false, direction: "unavailable", changePercent: null, sentence: "No reports are available in this period or the prior comparable period." };
    }

    if (!previousCount) {
      return { available: true, direction: "increased", changePercent: null, sentence: `Reporting activity increased from 0 to ${formatNumber(currentCount)} compared with the prior comparable period.` };
    }

    const changePercent = Math.round(((currentCount - previousCount) / previousCount) * 100);
    const direction = changePercent > 0 ? "increased" : changePercent < 0 ? "decreased" : "steady";
    const sentence = direction === "steady"
      ? `Reporting activity is steady at ${formatNumber(currentCount)} reports, matching the prior comparable period.`
      : `Reporting activity ${direction} ${Math.abs(changePercent)}% compared with the prior comparable period (${formatNumber(previousCount)} to ${formatNumber(currentCount)}).`;

    return { available: true, direction, changePercent, sentence };
  }

  function startOfDay(date = new Date()) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /* ========================================================
     03. BRIEF LANGUAGE
  ======================================================== */

  function buildBriefLines(metrics) {
    const lines = [];

    lines.push(`${formatNumber(metrics.total)} reports are included in this reporting period.`);

    if (metrics.total === 0) {
      lines.push("No report categories are available for this reporting period.");
      return lines;
    }

    lines.push(`${formatNumber(metrics.open)} reports are open and ${formatNumber(metrics.resolved)} reports are resolved.`);

    if (metrics.topCategory) {
      const [category, count] = metrics.topCategory;
      const pct = percent(count, metrics.total);
      lines.push(categorySentence(category, pct));
      lines.push(`${categoryLabel(category)} has ${formatNumber(count)} reports in this reporting period.`);
    }

    if (metrics.topCommunity) {
      const [community, count] = metrics.topCommunity;
      lines.push(`${community} has the highest reporting activity with ${formatNumber(count)} reports.`);
    }

    lines.push(`Photo evidence is included in ${metrics.evidenceRate}% of reports.`);
    lines.push(`GPS location data is included in ${metrics.gpsRate}% of reports.`);
    lines.push(`${metrics.confirmations} community confirmations are recorded.`);

    if (Object.keys(metrics.statusCounts).length) {
      Object.entries(metrics.statusCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .forEach(([status, count]) => {
          lines.push(`${formatNumber(count)} reports are marked as ${statusLabel(status)}.`);
        });
    }

    return unique(lines);
  }

  function buildSummary(metrics) {
    if (!metrics.total) {
      return `Executive Brief for ${metrics.periodLabel}: No reports are included in this reporting period.`;
    }

    const parts = [
      `Executive Brief for ${metrics.periodLabel}: ${formatNumber(metrics.total)} reports are included.`,
      `${formatNumber(metrics.open)} reports are open and ${formatNumber(metrics.resolved)} reports are resolved.`
    ];

    if (metrics.topCategory) {
      const [category, count] = metrics.topCategory;
      parts.push(`${categoryLabel(category)} has ${formatNumber(count)} reports.`);
    }

    if (metrics.topCommunity) {
      const [community, count] = metrics.topCommunity;
      parts.push(`${community} has ${formatNumber(count)} reports.`);
    }

    parts.push(`Photo evidence is included in ${metrics.evidenceRate}% of reports.`);

    return parts.join(" ");
  }

  function buildObservations(metrics) {
    if (!metrics.total) {
      return ["No reports have been submitted for this reporting period, so no observations are available yet."];
    }

    const observations = [];

    if (metrics.topCategory) {
      const [category, count] = metrics.topCategory;
      observations.push(`${categoryLabel(category)} is the largest share of reports this period, with ${formatNumber(count)} of ${formatNumber(metrics.total)} total.`);
    }

    if (metrics.topCommunity) {
      const [community, count] = metrics.topCommunity;
      observations.push(`${community} submitted more reports than any other community this period (${formatNumber(count)}).`);
    }

    if (metrics.participationTrend?.available) {
      observations.push(metrics.participationTrend.sentence);
    }

    if (metrics.urgent > 0) {
      observations.push(`${formatNumber(metrics.urgent)} report${metrics.urgent === 1 ? "" : "s"} ${metrics.urgent === 1 ? "is" : "are"} marked urgent based on submitted severity.`);
    }

    observations.push(`Evidence quality: ${metrics.evidenceRate}% of reports include a photo and ${metrics.gpsRate}% include GPS location data.`);

    observations.push(`${metrics.resolutionRate}% of reports in this period are marked resolved.`);

    return unique(observations);
  }

  function buildQuestions(metrics) {
    if (!metrics.total) {
      return ["What will drive initial reporting activity once residents begin using Sando Connect?"];
    }

    const questions = [];

    if (metrics.topCategory && metrics.topCommunity) {
      questions.push(`Is the concentration of ${categoryLabel(metrics.topCategory[0])} reports in ${metrics.topCommunity[0]} tied to a specific local condition worth investigating?`);
    } else if (metrics.topCategory) {
      questions.push(`What is driving the volume of ${categoryLabel(metrics.topCategory[0])} reports this period?`);
    }

    if (metrics.participationTrend?.available && metrics.participationTrend.direction !== "steady") {
      questions.push(`What factors contributed to reporting activity ${metrics.participationTrend.direction === "increased" ? "increasing" : "decreasing"} compared with the prior period?`);
    }

    if (metrics.evidenceRate < 50) {
      questions.push("Would additional guidance on photo evidence improve verification speed for future reports?");
    }

    if (metrics.resolutionRate < 50) {
      questions.push("What is the typical bottleneck between a report being opened and marked resolved?");
    }

    if (!questions.length) {
      questions.push("No open questions were identified from this period's data.");
    }

    return unique(questions).slice(0, 5);
  }

  function buildTalkingPoints(metrics) {
    if (!metrics.total) {
      return ["No community reports have been submitted yet for this reporting period."];
    }

    const points = [];

    points.push(`Residents submitted ${formatNumber(metrics.total)} report${metrics.total === 1 ? "" : "s"} during this reporting period (${metrics.periodLabel}).`);
    points.push(`${formatNumber(metrics.open)} remain open and ${formatNumber(metrics.resolved)} have been resolved.`);

    if (metrics.topCategory) {
      points.push(`${categoryLabel(metrics.topCategory[0])} was the most common concern raised by residents.`);
    }

    if (metrics.topCommunity) {
      points.push(`${metrics.topCommunity[0]} residents were the most active in reporting this period.`);
    }

    if (metrics.urgent > 0) {
      points.push(`${formatNumber(metrics.urgent)} report${metrics.urgent === 1 ? "" : "s"} ${metrics.urgent === 1 ? "is" : "are"} marked urgent and need prompt attention.`);
    }

    points.push(`Photo evidence backs up ${metrics.evidenceRate}% of submitted reports.`);

    return unique(points);
  }

  function categorySentence(category, pct) {
    const item = CATEGORY_LANGUAGE[category] || CATEGORY_LANGUAGE.Other;
    return template(item.sentence, { percent: Math.round(pct) });
  }

  function categoryLabel(category) {
    return (CATEGORY_LANGUAGE[category] || CATEGORY_LANGUAGE.Other).label;
  }

  function statusLabel(status) {
    return STATUS_LABELS[status] || titleCase(status);
  }

  /* ========================================================
     04. HTML / TEXT / EXPORT
  ======================================================== */

  function toHtml(brief) {
    const metrics = brief.metrics || {};

    return `
      <article class="ftn-executive-brief-module">
        <div class="ftn-executive-brief-module__head">
          <div>
            <p class="eyebrow">Executive Brief</p>
            <h3>${escapeHtml(brief.periodLabel || "Reporting Summary")}</h3>
          </div>
          <span class="ftn-brief-badge">${escapeHtml(brief.mode || "preview")}</span>
        </div>

        <p class="ftn-brief-summary">${escapeHtml(brief.summary || "")}</p>

        <div class="ftn-brief-metrics">
          <div><span>Total Reports</span><strong>${escapeHtml(formatNumber(metrics.total || 0))}</strong></div>
          <div><span>Open</span><strong>${escapeHtml(formatNumber(metrics.open || 0))}</strong></div>
          <div><span>Resolved</span><strong>${escapeHtml(formatNumber(metrics.resolved || 0))}</strong></div>
          <div><span>Urgent</span><strong>${escapeHtml(formatNumber(metrics.urgent || 0))}</strong></div>
          <div><span>Photo Evidence</span><strong>${escapeHtml(String(metrics.evidenceRate || 0))}%</strong></div>
        </div>

        <p class="ftn-brief-trend">${escapeHtml(metrics.participationTrend?.sentence || "")}</p>

        <ul class="ftn-brief-lines">
          ${(brief.lines || []).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
        </ul>

        <div class="ftn-brief-section">
          <p class="eyebrow">Talking Points</p>
          <ul class="ftn-brief-lines">
            ${(brief.talkingPoints || []).map((point) => `<li>${escapeHtml(point)}</li>`).join("")}
          </ul>
        </div>

        <div class="ftn-brief-section">
          <p class="eyebrow">Interesting Observations</p>
          <ul class="ftn-brief-lines">
            ${(brief.observations || []).map((observation) => `<li>${escapeHtml(observation)}</li>`).join("")}
          </ul>
        </div>

        <div class="ftn-brief-section">
          <p class="eyebrow">Questions Worth Investigating</p>
          <ul class="ftn-brief-lines">
            ${(brief.questions || []).map((question) => `<li>${escapeHtml(question)}</li>`).join("")}
          </ul>
        </div>
      </article>
    `;
  }

  function render(target, brief = STATE.lastBrief || generate()) {
    const element = typeof target === "string" ? document.querySelector(target) : target;
    if (!element) return null;
    element.innerHTML = brief.html || toHtml(brief);
    return element;
  }

  function toShareText(brief = STATE.lastBrief) {
    if (!brief) return "";

    return [
      "Sando Connect",
      "Executive Brief",
      brief.periodLabel || "Reporting Summary",
      "",
      ...(brief.lines || []),
      "",
      "Talking Points:",
      ...(brief.talkingPoints || []).map((point) => `- ${point}`),
      "",
      "Interesting Observations:",
      ...(brief.observations || []).map((observation) => `- ${observation}`),
      "",
      "Questions Worth Investigating:",
      ...(brief.questions || []).map((question) => `- ${question}`),
      "",
      `Generated: ${formatDate(brief.generatedAt)}`
    ].join("\n");
  }

  async function copy(brief = STATE.lastBrief || generate()) {
    const text = toShareText(brief);

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    return false;
  }

  function exportJson(brief = STATE.lastBrief) {
    return JSON.stringify(brief || {}, null, 2);
  }

  function exportText(brief = STATE.lastBrief) {
    return toShareText(brief);
  }

  function download(brief = STATE.lastBrief, filename) {
    const safeBrief = brief || generate();
    const stamp = new Date().toISOString().slice(0, 10);
    const name = filename || `ftn-executive-brief-${stamp}.txt`;
    const blob = new Blob([toShareText(safeBrief)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  async function share(brief = STATE.lastBrief || generate(), triggerButton) {
    const text = toShareText(brief);

    if (window.FTNShare?.shareBrief) {
      return window.FTNShare.shareBrief(text, { triggerButton });
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: "FTN Executive Brief",
          text
        });
        return true;
      } catch {
        // fall through
      }
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }

    return false;
  }

  /* ========================================================
     05. INTEGRATION
  ======================================================== */

  function init(options = {}) {
    injectStyles();

    if (window.FTNKernel && !STATE.kernelBound) {
      STATE.kernelBound = true;

      window.FTNKernel.register?.("executiveBrief", api, {
        autoInit: false,
        meta: { version: VERSION }
      });

      window.FTNKernel.listen?.("reports:updated", ({ payload }) => {
        generate({ reports: payload.reports || [] }, STATE.lastOptions || {});
      });

      window.FTNKernel.listen?.("dashboard:refresh", () => {
        refresh();
      });

      window.FTNKernel.emit?.("executiveBrief:ready", { version: VERSION });
    }

    if (options.renderTarget) {
      render(options.renderTarget, generate(options.input || {}, options));
    }

    return api;
  }

  function emit(eventName, payload) {
    if (window.FTNKernel?.emit) {
      window.FTNKernel.emit(eventName, payload);
    }
  }

  function getMode() {
    return window.FTNKernel?.getState?.("mode") || "preview";
  }

  function getDashboardPeriod() {
    const dashboardState = window.FTNDashboard?.getDashboardState?.();
    return dashboardState?.period || document.querySelector("#dashboardTimeFilter")?.value || "all-time";
  }

  function getReportsFromDashboard() {
    const dashboardState = window.FTNDashboard?.getDashboardState?.();
    if (Array.isArray(dashboardState?.filteredIssues) && dashboardState.filteredIssues.length) return dashboardState.filteredIssues;
    if (Array.isArray(dashboardState?.issues)) return dashboardState.issues;
    return [];
  }

  /* ========================================================
     06. FILTERING / NORMALIZATION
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
      id: report.id || report.caseNumber || createId(),
      caseNumber: report.caseNumber || report.case_number || "",
      title: report.title || "Untitled Report",
      category: report.category || report.issueType || "Other",
      issueType: report.issueType || report.category || "Other",
      community: report.community || report.location?.humanLocation || "Unspecified location",
      status: report.status || "reported",
      description: report.description || "",
      created_at: report.created_at || report.createdAt || new Date().toISOString(),
      photos,
      photo_data_url: report.photo_data_url || report.photoDataUrl || photos[0] || "",
      latitude: report.latitude ?? report.location?.gps?.latitude ?? null,
      longitude: report.longitude ?? report.location?.gps?.longitude ?? null,
      confirmations: Number(report.confirmations || 0),
      followers: Number(report.followers || 0),
      severity: report.severity || "",
      dynamicFields: report.dynamicFields || {},
      metadata: report.metadata || {},
      intelligence: report.intelligence || {}
    };
  }

  function filterByPeriod(reports = [], period = "all-time") {
    const now = new Date();

    return reports.filter((report) => {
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
     07. HELPERS
  ======================================================== */

  function countBy(items, keyFn) {
    return (items || []).reduce((acc, item) => {
      const key = String(keyFn(item) || "Unspecified").trim();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }

  function topEntry(counts) {
    const entries = Object.entries(counts || {});
    return entries.length ? entries.sort((a, b) => b[1] - a[1])[0] : null;
  }

  function percent(part, total) {
    const p = Number(part || 0);
    const t = Number(total || 0);
    if (!t) return 0;
    return Math.round((p / t) * 100);
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined).format(Number(value || 0));
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return date.toLocaleString();
  }

  function titleCase(value) {
    return String(value || "")
      .replace(/[-_]+/g, " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function template(text, values = {}) {
    return String(text || "").replace(/\{([^}]+)\}/g, (_, key) => values[key] ?? "");
  }

  function unique(items) {
    return Array.from(new Set(items.filter(Boolean)));
  }

  function sameDay(a, b) {
    const ad = new Date(a);
    const bd = new Date(b);
    return ad.getFullYear() === bd.getFullYear() &&
      ad.getMonth() === bd.getMonth() &&
      ad.getDate() === bd.getDate();
  }

  function startOfWeek(date = new Date()) {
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

  function isFiniteNumber(value) {
    return Number.isFinite(Number(value));
  }

  function createId() {
    return globalThis.crypto?.randomUUID?.() || `ftn-brief-${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  /* ========================================================
     08. STYLES
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnExecutiveBriefStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnExecutiveBriefStyles";
    style.textContent = `
      .ftn-executive-brief-module {
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 20px;
        padding: 1.25rem;
        background: linear-gradient(180deg, rgba(255,255,255,.08), rgba(255,255,255,.035));
        box-shadow: 0 12px 28px rgba(0,0,0,.28);
      }

      .ftn-executive-brief-module__head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
      }

      .ftn-executive-brief-module h3 {
        margin: .2rem 0 .4rem;
      }

      .ftn-brief-badge {
        border: 1px solid rgba(255,255,255,.14);
        border-radius: 999px;
        padding: .35rem .65rem;
        color: #fff;
        background: rgba(215,25,32,.22);
        font-size: .78rem;
        font-weight: 900;
        text-transform: uppercase;
      }

      .ftn-brief-summary {
        color: #b6c0cf;
      }

      .ftn-brief-metrics {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
        gap: .75rem;
        margin: 1rem 0;
      }

      .ftn-brief-section {
        margin-top: 1rem;
      }

      .ftn-brief-section .eyebrow {
        margin: 0 0 .4rem;
      }

      .ftn-brief-metrics div {
        border: 1px solid rgba(255,255,255,.1);
        border-radius: 14px;
        padding: .85rem;
        background: rgba(0,0,0,.18);
      }

      .ftn-brief-metrics span {
        display: block;
        color: #b6c0cf;
        font-size: .72rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: .08em;
      }

      .ftn-brief-metrics strong {
        display: block;
        margin-top: .35rem;
        color: #fff;
        font-size: 1.5rem;
        line-height: 1;
      }

      .ftn-brief-lines {
        margin: 1rem 0 0;
        padding-left: 1.2rem;
        color: #b6c0cf;
      }

      .ftn-brief-lines li + li {
        margin-top: .45rem;
      }

      @media (max-width: 760px) {
        .ftn-brief-metrics {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
      }

      @media (max-width: 460px) {
        .ftn-brief-metrics {
          grid-template-columns: 1fr;
        }

        .ftn-executive-brief-module__head {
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

    init,
    generate,
    today,
    thisWeek,
    thisMonth,
    thisYear,
    refresh,
    current,

    calculateMetrics,
    buildBriefLines,
    buildSummary,
    buildObservations,
    buildQuestions,
    buildTalkingPoints,
    toHtml,
    render,
    toShareText,
    exportJson,
    exportText,
    download,
    share,
    copy,

    normalizeReports,
    filterByPeriod,

    categorySentence,
    categoryLabel,
    statusLabel
  });

  window.FTNExecutiveBrief = api;
})();
