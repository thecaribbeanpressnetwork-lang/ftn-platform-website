/* ==========================================================
   FTN Platform — Sando Connect
   widgets.js
   Version: 1.0.0 Preview Presentation Layer
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Reusable FTN presentation widgets for dashboard, preview,
     newsroom, founders, reports, briefings, and community cards.
   - Converts raw metrics into clean, factual, professional copy.
   - Keeps UI language objective: no opinions, no unsupported claims.
   - Works as a browser global: window.FTNWidgets

   Design rule:
   - Every widget should follow:
     Label → Value → Fact
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";
  const DEFAULT_TARGET = 100000;

  const COPY = Object.freeze({
    communityPulseSubtitle: "Current reporting trends and community activity.",
    trendsSubtitle: "Key reporting statistics for the selected area.",
    executiveBriefSubtitle: "A summary of reporting activity for the selected period.",
    previewNotice: "Activity is saved on this device.",
    evidenceFact: "Photo evidence is included in {percent}% of reports.",
    roadFact: "Road conditions represent {percent}% of all reports in this area.",
    waterFact: "Water-related issues represent {percent}% of all reports in this area.",
    participationFact: "{count} reports are included in this summary.",
    healthFact: "Community Health Score is {score}.",
    heatFact: "Heat Score is {score}.",
    confidenceFact: "Confidence Score is {score}."
  });

  /* ========================================================
     01. CORE RENDER HELPERS
  ======================================================== */

  function render(target, html, options = {}) {
    const element = resolveElement(target);
    if (!element) return null;

    if (options.append) {
      element.insertAdjacentHTML("beforeend", html);
    } else {
      element.innerHTML = html;
    }

    return element;
  }

  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function createElement(html) {
    const template = document.createElement("template");
    template.innerHTML = String(html || "").trim();
    return template.content.firstElementChild;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatNumber(value) {
    const number = Number(value || 0);
    return new Intl.NumberFormat(undefined).format(number);
  }

  function formatPercent(value) {
    const number = Number(value || 0);
    return `${Math.round(number)}%`;
  }

  function template(text, values = {}) {
    return String(text || "").replace(/\{([^}]+)\}/g, (_, key) => {
      return values[key] ?? "";
    });
  }

  function classNames(...items) {
    return items.filter(Boolean).join(" ");
  }

  /* ========================================================
     02. FACT LANGUAGE
  ======================================================== */

  function roadFact(percent) {
    return template(COPY.roadFact, { percent: Math.round(Number(percent || 0)) });
  }

  function waterFact(percent) {
    return template(COPY.waterFact, { percent: Math.round(Number(percent || 0)) });
  }

  function evidenceFact(percent) {
    return template(COPY.evidenceFact, { percent: Math.round(Number(percent || 0)) });
  }

  function participationFact(count) {
    return template(COPY.participationFact, { count: formatNumber(count || 0) });
  }

  function healthFact(score) {
    return template(COPY.healthFact, { score: Math.round(Number(score || 0)) });
  }

  function heatFact(score) {
    return template(COPY.heatFact, { score: Math.round(Number(score || 0)) });
  }

  function confidenceFact(score) {
    return template(COPY.confidenceFact, { score: Math.round(Number(score || 0)) });
  }

  function metricFact(type, value) {
    const key = String(type || "").toLowerCase();

    if (key.includes("road")) return roadFact(value);
    if (key.includes("water")) return waterFact(value);
    if (key.includes("photo") || key.includes("evidence")) return evidenceFact(value);
    if (key.includes("participation") || key.includes("activity")) return participationFact(value);
    if (key.includes("health")) return healthFact(value);
    if (key.includes("heat")) return heatFact(value);
    if (key.includes("confidence")) return confidenceFact(value);

    return `${formatNumber(value)} recorded.`;
  }

  /* ========================================================
     03. BASIC WIDGETS
  ======================================================== */

  function kpi(options = {}) {
    const label = options.label || "Metric";
    const value = options.value ?? 0;
    const fact = options.fact || "";
    const tone = options.tone || "default";

    // Some callers pass an already-formatted display string (e.g. "92%")
    // rather than a raw number — only run genuinely numeric values through
    // formatNumber's Intl thousands-formatting, otherwise show as-is.
    const displayValue = Number.isFinite(Number(value)) ? formatNumber(value) : String(value);

    return `
      <article class="${classNames("ftn-widget", "ftn-kpi-widget", `tone-${tone}`)}">
        <span class="ftn-widget__label">${escapeHtml(label)}</span>
        <strong class="ftn-widget__value">${escapeHtml(displayValue)}</strong>
        ${fact ? `<p class="ftn-widget__fact">${escapeHtml(fact)}</p>` : ""}
      </article>
    `;
  }

  function percentKpi(options = {}) {
    const label = options.label || "Percentage";
    const value = Number(options.value || 0);
    const fact = options.fact || metricFact(label, value);

    return `
      <article class="ftn-widget ftn-percent-widget">
        <span class="ftn-widget__label">${escapeHtml(label)}</span>
        <strong class="ftn-widget__value">${escapeHtml(formatPercent(value))}</strong>
        <p class="ftn-widget__fact">${escapeHtml(fact)}</p>
        ${progressBar(value, { max: 100, label: `${label}: ${formatPercent(value)}` })}
      </article>
    `;
  }

  function progressBar(value, options = {}) {
    const max = Number(options.max || 100);
    const raw = Number(value || 0);
    const pct = max ? Math.max(0, Math.min(100, Math.round((raw / max) * 100))) : 0;
    const label = options.label || `${pct}%`;

    return `
      <div class="ftn-progress" role="progressbar" aria-label="${escapeHtml(label)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
        <span class="ftn-progress__bar" style="width:${pct}%"></span>
      </div>
    `;
  }

  function badge(options = {}) {
    return `
      <span class="${classNames("ftn-badge-widget", options.tone ? `tone-${options.tone}` : "")}">
        ${escapeHtml(options.label || "FTN")}
      </span>
    `;
  }

  function statusPill(options = {}) {
    const label = options.label || "Status";
    const status = String(options.status || label).toLowerCase().replace(/\s+/g, "-");

    return `
      <span class="${classNames("ftn-status-pill", `status-${status}`)}">
        ${escapeHtml(label)}
      </span>
    `;
  }

  /* ========================================================
     04. COMMUNITY / DASHBOARD WIDGETS
  ======================================================== */

  function communityPulse(metrics = {}) {
    const total = Number(metrics.total || 0);
    const roadPct = percent(metrics.road || metrics.typeCounts?.["Road Issue"] || 0, total);
    const waterPct = percent(metrics.water || metrics.typeCounts?.["Water Supply"] || 0, total);
    const photoPct = metrics.evidenceRate ?? percent(metrics.withPhotos || 0, total);

    return `
      <section class="ftn-widget-block ftn-community-pulse-widget">
        <div class="ftn-widget-block__head">
          <p class="eyebrow">Community Pulse</p>
          <h3>Current Reporting Activity</h3>
          <p>${escapeHtml(COPY.communityPulseSubtitle)}</p>
        </div>

        <div class="ftn-widget-grid">
          ${percentKpi({ label: "Road Conditions", value: roadPct, fact: roadFact(roadPct) })}
          ${percentKpi({ label: "Water-Related Issues", value: waterPct, fact: waterFact(waterPct) })}
          ${kpi({ label: "Reports Included", value: total, fact: participationFact(total) })}
          ${percentKpi({ label: "Photo Evidence", value: photoPct, fact: evidenceFact(photoPct) })}
        </div>
      </section>
    `;
  }

  function trendCard(options = {}) {
    return `
      <article class="ftn-widget ftn-trend-widget">
        <span class="ftn-widget__label">${escapeHtml(options.label || "Trend")}</span>
        <h3>${escapeHtml(options.title || "Reporting Statistic")}</h3>
        ${options.value !== undefined ? `<strong class="ftn-widget__value">${escapeHtml(String(options.value))}</strong>` : ""}
        <p class="ftn-widget__fact">${escapeHtml(options.fact || "")}</p>
        ${options.shareable ? `<button type="button" class="secondary small" data-share-widget="${escapeHtml(options.id || "")}">Share</button>` : ""}
      </article>
    `;
  }

  function executiveBrief(metrics = {}) {
    const lines = [];

    const total = Number(metrics.total || 0);
    const open = Number(metrics.open || 0);
    const resolved = Number(metrics.resolved || 0);
    const topType = Array.isArray(metrics.topType) ? metrics.topType : null;
    const topCommunity = Array.isArray(metrics.topCommunity) ? metrics.topCommunity : null;
    const evidenceRate = Number(metrics.evidenceRate || 0);

    lines.push(`${formatNumber(total)} reports are included in this reporting period.`);
    lines.push(`${formatNumber(open)} reports are open and ${formatNumber(resolved)} reports are resolved.`);
    if (topType) lines.push(`${topType[0]} is the most reported category with ${formatNumber(topType[1])} reports.`);
    if (topCommunity) lines.push(`${topCommunity[0]} has the highest reporting activity with ${formatNumber(topCommunity[1])} reports.`);
    lines.push(`Photo evidence is included in ${Math.round(evidenceRate)}% of reports.`);

    return `
      <article class="ftn-widget ftn-executive-brief-widget">
        <div class="ftn-widget__header">
          <div>
            <p class="eyebrow">Executive Brief</p>
            <h3>Reporting Summary</h3>
          </div>
          ${badge({ label: "Preview", tone: "red" })}
        </div>
        <p class="ftn-widget__fact">${escapeHtml(COPY.executiveBriefSubtitle)}</p>
        <ul class="ftn-brief-list">
          ${lines.map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
        </ul>
      </article>
    `;
  }

  function communityCard(options = {}) {
    return `
      <article class="ftn-widget ftn-community-card-widget">
        <span class="ftn-widget__label">Community</span>
        <h3>${escapeHtml(options.community || "Community")}</h3>
        <div class="ftn-widget-row">
          <strong>${escapeHtml(formatNumber(options.reports || 0))}</strong>
          <span>Reports</span>
        </div>
        <p class="ftn-widget__fact">${escapeHtml(options.fact || `${formatNumber(options.reports || 0)} reports are recorded for this community.`)}</p>
      </article>
    `;
  }

  function awardCard(options = {}) {
    return `
      <article class="ftn-widget ftn-award-widget">
        <span class="ftn-award-widget__icon">${escapeHtml(options.icon || "🏆")}</span>
        <div>
          <span class="ftn-widget__label">${escapeHtml(options.label || "Community Recognition")}</span>
          <h3>${escapeHtml(options.title || "Community Award")}</h3>
          <p class="ftn-widget__fact">${escapeHtml(options.fact || "")}</p>
        </div>
      </article>
    `;
  }

  /* ========================================================
     05. PREVIEW / FOUNDER WIDGETS
  ======================================================== */

  function founderProgress(progress = {}) {
    const target = Number(progress.target || DEFAULT_TARGET);

    // No real backend founder count exists yet -- this intentionally never
    // shows a number (fabricated or otherwise). See PRIORITY 8.
    return `
      <article class="ftn-widget ftn-founder-progress-widget">
        <span class="ftn-widget__label">Founding Membership</span>
        <strong class="ftn-widget__value">Open</strong>
        <p class="ftn-widget__fact">${escapeHtml(`${formatNumber(target)} Founding Memberships available.`)}</p>
      </article>
    `;
  }

  function founderBadge(founder = {}) {
    if (!founder) return "";

    return `
      <article class="ftn-widget ftn-founder-badge-widget">
        <span class="ftn-widget__label">${escapeHtml(founder.level || "Founding Member")}</span>
        <strong class="ftn-widget__value">${escapeHtml(founder.founderNumber || founder.number || "#000000")}</strong>
        <p class="ftn-widget__fact">${escapeHtml(founder.community ? `${founder.community} is listed as the registered community.` : "Founder profile is registered on this device.")}</p>
      </article>
    `;
  }

  function countdown(time = {}) {
    const days = Number(time.days || 0);
    const hours = Number(time.hours || 0);
    const minutes = Number(time.minutes || 0);
    const seconds = Number(time.seconds || 0);

    return `
      <article class="ftn-widget ftn-countdown-widget">
        <span class="ftn-widget__label">Official Public Launch</span>
        <div class="ftn-countdown-grid">
          ${timeUnit(days, "Days")}
          ${timeUnit(hours, "Hours")}
          ${timeUnit(minutes, "Minutes")}
          ${timeUnit(seconds, "Seconds")}
        </div>
        <p class="ftn-widget__fact">Find local reports and follow their progress.</p>
      </article>
    `;
  }

  function timeUnit(value, label) {
    return `
      <div class="ftn-time-unit">
        <strong>${escapeHtml(String(value).padStart(2, "0"))}</strong>
        <span>${escapeHtml(label)}</span>
      </div>
    `;
  }

  function previewStatus(options = {}) {
    return `
      <article class="ftn-widget ftn-preview-status-widget">
        <span class="ftn-widget__label">Local activity</span>
        <h3>${escapeHtml(options.mode || "Local activity")}</h3>
        <p class="ftn-widget__fact">${escapeHtml(options.fact || COPY.previewNotice)}</p>
        ${options.scenario ? statusPill({ label: options.scenario, status: "scenario" }) : ""}
      </article>
    `;
  }

  /* ========================================================
     06. REPORT WIDGETS
  ======================================================== */

  function reportCard(report = {}) {
    const category = report.category || report.issueType || "Community Report";
    const status = report.status || "reported";
    const evidence = report.evidenceCount ?? report.photos?.length ?? 0;

    return `
      <article class="ftn-widget ftn-report-widget" data-case-number="${escapeHtml(report.caseNumber || "")}">
        <div class="ftn-widget__header">
          <div>
            <span class="ftn-widget__label">${escapeHtml(category)}</span>
            <h3>${escapeHtml(report.title || "Untitled Report")}</h3>
          </div>
          ${statusPill({ label: titleCase(status), status })}
        </div>
        <p class="ftn-widget__fact">${escapeHtml(report.description || "No description provided.")}</p>
        <div class="ftn-widget-meta">
          <span>${escapeHtml(report.community || "Unspecified location")}</span>
          <span>${escapeHtml(report.caseNumber || "No case number")}</span>
          <span>Evidence ${escapeHtml(evidence)}</span>
        </div>
      </article>
    `;
  }

  function timeline(items = []) {
    const safeItems = Array.isArray(items) && items.length
      ? items
      : [
          { label: "Reported", status: "reported" },
          { label: "Verified", status: "verified" },
          { label: "Assigned", status: "assigned" },
          { label: "Resolved", status: "resolved" }
        ];

    return `
      <ol class="ftn-timeline-widget">
        ${safeItems.map((item) => `
          <li class="ftn-timeline-widget__item status-${escapeHtml(item.status || "")}">
            <span></span>
            <strong>${escapeHtml(item.label || item.status || "Step")}</strong>
            ${item.at ? `<small>${escapeHtml(formatDate(item.at))}</small>` : ""}
          </li>
        `).join("")}
      </ol>
    `;
  }

  /* ========================================================
     07. MINI CHARTS
  ======================================================== */

  function miniBar(value, options = {}) {
    const max = Number(options.max || 100);
    const pct = max ? Math.max(0, Math.min(100, Math.round((Number(value || 0) / max) * 100))) : 0;

    return `
      <div class="ftn-mini-bar" aria-label="${escapeHtml(options.label || `${pct}%`)}">
        <span style="width:${pct}%"></span>
      </div>
    `;
  }

  function sparkline(values = [], options = {}) {
    const nums = (Array.isArray(values) ? values : []).map(Number).filter(Number.isFinite);
    const width = Number(options.width || 180);
    const height = Number(options.height || 48);

    if (nums.length < 2) {
      return `<div class="ftn-sparkline-empty">No trend data</div>`;
    }

    const min = Math.min(...nums);
    const max = Math.max(...nums);
    const range = max - min || 1;

    const points = nums.map((value, index) => {
      const x = (index / (nums.length - 1)) * width;
      const y = height - ((value - min) / range) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");

    return `
      <svg class="ftn-sparkline" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(options.label || "Trend line")}">
        <polyline points="${points}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></polyline>
      </svg>
    `;
  }

  function donut(value, options = {}) {
    const pct = Math.max(0, Math.min(100, Math.round(Number(value || 0))));
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const dash = (pct / 100) * circumference;

    return `
      <svg class="ftn-donut" viewBox="0 0 44 44" role="img" aria-label="${escapeHtml(options.label || `${pct}%`)}">
        <circle class="ftn-donut__track" cx="22" cy="22" r="${radius}"></circle>
        <circle class="ftn-donut__value" cx="22" cy="22" r="${radius}" stroke-dasharray="${dash} ${circumference - dash}"></circle>
        <text x="22" y="24" text-anchor="middle">${pct}%</text>
      </svg>
    `;
  }

  /* ========================================================
     08. RENDER SHORTCUTS
  ======================================================== */

  function renderKpi(target, options) {
    return render(target, kpi(options));
  }

  function renderCommunityPulse(target, metrics) {
    return render(target, communityPulse(metrics));
  }

  function renderExecutiveBrief(target, metrics) {
    return render(target, executiveBrief(metrics));
  }

  function renderFounderProgress(target, progress) {
    return render(target, founderProgress(progress));
  }

  function renderReportCard(target, report, options = {}) {
    return render(target, reportCard(report), options);
  }

  function renderTrends(target, trends = []) {
    const html = `
      <div class="ftn-widget-grid">
        ${(Array.isArray(trends) ? trends : []).map(trendCard).join("")}
      </div>
    `;
    return render(target, html);
  }

  /* ========================================================
     09. STYLE INJECTION
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnWidgetsStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnWidgetsStyles";
    style.textContent = `
      .ftn-widget {
        border: 1px solid rgba(255,255,255,0.12);
        border-radius: 18px;
        padding: 1.1rem;
        background: linear-gradient(180deg, rgba(255,255,255,0.08), rgba(255,255,255,0.035));
        box-shadow: 0 12px 28px rgba(0,0,0,0.28);
      }

      .ftn-widget__label {
        display:block;
        margin-bottom:.45rem;
        color:#b6c0cf;
        font-size:.75rem;
        font-weight:900;
        text-transform:uppercase;
        letter-spacing:.1em;
      }

      .ftn-widget__value {
        display:block;
        color:#fff;
        font-size:clamp(1.8rem,5vw,3rem);
        line-height:1;
        letter-spacing:-.06em;
      }

      .ftn-widget__fact {
        margin:.7rem 0 0;
        color:#b6c0cf;
      }

      .ftn-widget__header {
        display:flex;
        justify-content:space-between;
        gap:1rem;
        align-items:flex-start;
      }

      .ftn-widget-grid {
        display:grid;
        grid-template-columns:repeat(4,minmax(0,1fr));
        gap:1rem;
      }

      .ftn-widget-block {
        margin-top:1.5rem;
      }

      .ftn-progress,
      .ftn-mini-bar {
        height:10px;
        border-radius:999px;
        overflow:hidden;
        background:rgba(255,255,255,.08);
        margin-top:.9rem;
      }

      .ftn-progress__bar,
      .ftn-mini-bar span {
        display:block;
        height:100%;
        border-radius:999px;
        background:#d71920;
      }

      .ftn-badge-widget,
      .ftn-status-pill {
        display:inline-flex;
        align-items:center;
        border:1px solid rgba(255,255,255,.14);
        border-radius:999px;
        padding:.35rem .65rem;
        color:#fff;
        background:rgba(255,255,255,.06);
        font-size:.78rem;
        font-weight:900;
      }

      .tone-red {
        border-color:rgba(215,25,32,.35);
      }

      .ftn-countdown-grid {
        display:grid;
        grid-template-columns:repeat(4,1fr);
        gap:.7rem;
      }

      .ftn-time-unit {
        border:1px solid rgba(255,255,255,.12);
        border-radius:14px;
        padding:.7rem;
        text-align:center;
        background:rgba(0,0,0,.22);
      }

      .ftn-time-unit strong {
        display:block;
        font-size:1.5rem;
        line-height:1;
      }

      .ftn-time-unit span {
        color:#b6c0cf;
        font-size:.72rem;
        text-transform:uppercase;
        letter-spacing:.08em;
      }

      .ftn-widget-meta {
        display:flex;
        flex-wrap:wrap;
        gap:.5rem;
        margin-top:.9rem;
      }

      .ftn-widget-meta span {
        border:1px solid rgba(255,255,255,.12);
        border-radius:999px;
        padding:.32rem .55rem;
        color:#b6c0cf;
        font-size:.78rem;
        font-weight:800;
      }

      .ftn-award-widget {
        display:flex;
        gap:1rem;
        align-items:flex-start;
      }

      .ftn-award-widget__icon {
        width:50px;
        height:50px;
        display:grid;
        place-items:center;
        border-radius:16px;
        background:rgba(255,255,255,.07);
        font-size:1.5rem;
      }

      .ftn-timeline-widget {
        display:grid;
        gap:.8rem;
        padding:0;
        margin:0;
        list-style:none;
      }

      .ftn-timeline-widget__item {
        display:grid;
        grid-template-columns:20px 1fr;
        gap:.7rem;
        align-items:center;
      }

      .ftn-timeline-widget__item span {
        width:14px;
        height:14px;
        border-radius:50%;
        background:#d71920;
      }

      .ftn-sparkline {
        width:100%;
        max-width:180px;
        color:#d71920;
      }

      .ftn-donut {
        width:74px;
        height:74px;
      }

      .ftn-donut circle {
        fill:none;
        stroke-width:5;
        transform:rotate(-90deg);
        transform-origin:50% 50%;
      }

      .ftn-donut__track {
        stroke:rgba(255,255,255,.12);
      }

      .ftn-donut__value {
        stroke:#d71920;
      }

      .ftn-donut text {
        fill:#fff;
        font-size:9px;
        font-weight:900;
      }

      @media (max-width: 980px) {
        .ftn-widget-grid {
          grid-template-columns:repeat(2,minmax(0,1fr));
        }
      }

      @media (max-width: 640px) {
        .ftn-widget-grid,
        .ftn-countdown-grid {
          grid-template-columns:1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ========================================================
     10. UTILITIES
  ======================================================== */

  function percent(part, total) {
    const p = Number(part || 0);
    const t = Number(total || 0);
    if (!t) return 0;
    return Math.round((p / t) * 100);
  }

  function titleCase(value) {
    return String(value || "")
      .replace(/[-_]+/g, " ")
      .split(" ")
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(" ");
  }

  function formatDate(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Date unavailable";
    return date.toLocaleString();
  }

  /* ========================================================
     11. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,
    COPY,

    render,
    createElement,
    injectStyles,

    kpi,
    percentKpi,
    progressBar,
    badge,
    statusPill,

    communityPulse,
    trendCard,
    executiveBrief,
    communityCard,
    awardCard,

    founderProgress,
    founderBadge,
    countdown,
    previewStatus,

    reportCard,
    timeline,

    miniBar,
    sparkline,
    donut,

    renderKpi,
    renderCommunityPulse,
    renderExecutiveBrief,
    renderFounderProgress,
    renderReportCard,
    renderTrends,

    roadFact,
    waterFact,
    evidenceFact,
    participationFact,
    healthFact,
    heatFact,
    confidenceFact,
    metricFact,

    formatNumber,
    formatPercent,
    escapeHtml
  });

  window.FTNWidgets = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectStyles, { once: true });
  } else {
    injectStyles();
  }
})();
