/* ==========================================================
   FTN Platform — Sando Connect
   charts.js
   Version: 1.0.0 Preview Presentation Layer
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Lightweight SVG/CSS chart utilities for the FTN Platform.
   - Designed for executive dashboards, Community Pulse, Preview Mode,
     Newswire summaries, Founding Member progress, and report analytics.
   - No Chart.js, D3, Recharts, Canvas, or external libraries.
   - Browser global: window.FTNCharts

   Design rule:
   - Charts must explain facts quickly.
   - Labels and percentages should remain objective.
   - Avoid unsupported interpretation or opinion.
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEFAULTS = Object.freeze({
    width: 420,
    height: 180,
    padding: 28,
    barHeight: 18,
    gap: 10,
    maxBars: 8
  });

  /* ========================================================
     01. CORE HELPERS
  ======================================================== */

  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function render(target, html, options = {}) {
    const element = resolveElement(target);
    if (!element) return null;

    if (options.append) element.insertAdjacentHTML("beforeend", html);
    else element.innerHTML = html;

    return element;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function number(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function formatNumber(value) {
    return new Intl.NumberFormat(undefined).format(number(value));
  }

  function formatPercent(value) {
    return `${Math.round(number(value))}%`;
  }

  function clamp(value, min = 0, max = 100) {
    return Math.max(min, Math.min(max, number(value)));
  }

  function normalizeData(data = [], options = {}) {
    const labelKey = options.labelKey || "label";
    const valueKey = options.valueKey || "value";

    return (Array.isArray(data) ? data : [])
      .map((item, index) => ({
        label: String(item[labelKey] ?? item.name ?? item.category ?? item.community ?? `Item ${index + 1}`),
        value: number(item[valueKey] ?? item.count ?? item.total ?? item.value),
        raw: item
      }))
      .filter((item) => item.label)
      .slice(0, options.maxItems || 50);
  }

  function maxValue(items) {
    return Math.max(...items.map((item) => number(item.value)), 1);
  }

  function titleBlock(options = {}) {
    if (!options.title && !options.subtitle) return "";

    return `
      <div class="ftn-chart__head">
        ${options.kicker ? `<p class="eyebrow">${escapeHtml(options.kicker)}</p>` : ""}
        ${options.title ? `<h3>${escapeHtml(options.title)}</h3>` : ""}
        ${options.subtitle ? `<p>${escapeHtml(options.subtitle)}</p>` : ""}
      </div>
    `;
  }

  function chartShell(inner, options = {}) {
    return `
      <article class="ftn-chart ${escapeHtml(options.className || "")}">
        ${titleBlock(options)}
        <div class="ftn-chart__body">
          ${inner}
        </div>
        ${options.footer ? `<p class="ftn-chart__footer">${escapeHtml(options.footer)}</p>` : ""}
      </article>
    `;
  }

  /* ========================================================
     02. HORIZONTAL BAR CHARTS
  ======================================================== */

  function horizontalBar(data = [], options = {}) {
    const items = normalizeData(data, {
      labelKey: options.labelKey,
      valueKey: options.valueKey,
      maxItems: options.maxItems || DEFAULTS.maxBars
    });

    if (!items.length) return emptyChart(options.emptyText || "No chart data available.", options);

    const max = maxValue(items);

    const rows = items.map((item) => {
      const pct = Math.round((item.value / max) * 100);
      const valueText = options.valueSuffix === "%"
        ? formatPercent(item.value)
        : `${formatNumber(item.value)}${options.valueSuffix || ""}`;

      return `
        <div class="ftn-hbar__row">
          <div class="ftn-hbar__meta">
            <span>${escapeHtml(item.label)}</span>
            <strong>${escapeHtml(valueText)}</strong>
          </div>
          <div class="ftn-hbar__track">
            <span class="ftn-hbar__bar" style="width:${pct}%"></span>
          </div>
        </div>
      `;
    }).join("");

    return chartShell(`<div class="ftn-hbar">${rows}</div>`, {
      ...options,
      className: `ftn-chart--hbar ${options.className || ""}`
    });
  }

  function issueDistribution(typeCounts = {}, options = {}) {
    const data = Object.entries(typeCounts || {})
      .map(([label, value]) => ({ label, value }))
      .filter((item) => number(item.value) > 0)
      .sort((a, b) => b.value - a.value);

    return horizontalBar(data, {
      kicker: options.kicker || "Issue Distribution",
      title: options.title || "Reports by Category",
      subtitle: options.subtitle || "Report totals by category for the selected period.",
      valueSuffix: "",
      maxItems: options.maxItems || 8
    });
  }

  function communityComparison(communityCounts = {}, options = {}) {
    const data = Object.entries(communityCounts || {})
      .map(([label, value]) => ({ label, value }))
      .filter((item) => number(item.value) > 0)
      .sort((a, b) => b.value - a.value);

    return horizontalBar(data, {
      kicker: options.kicker || "Community Comparison",
      title: options.title || "Reports by Community",
      subtitle: options.subtitle || "Report totals by community for the selected period.",
      maxItems: options.maxItems || 8
    });
  }

  function statusBreakdown(statusCounts = {}, options = {}) {
    const labels = {
      reported: "Reported",
      verified: "Verified",
      assigned: "Assigned",
      "in-progress": "In Progress",
      resolved: "Resolved"
    };

    const order = ["reported", "verified", "assigned", "in-progress", "resolved"];
    const data = order.map((status) => ({
      label: labels[status] || status,
      value: number(statusCounts[status] || 0)
    }));

    return horizontalBar(data, {
      kicker: options.kicker || "Resolution Pipeline",
      title: options.title || "Reports by Status",
      subtitle: options.subtitle || "Current report totals by workflow status.",
      maxItems: 5
    });
  }

  /* ========================================================
     03. VERTICAL BAR CHART
  ======================================================== */

  function bar(data = [], options = {}) {
    const items = normalizeData(data, {
      labelKey: options.labelKey,
      valueKey: options.valueKey,
      maxItems: options.maxItems || 8
    });

    if (!items.length) return emptyChart(options.emptyText || "No chart data available.", options);

    const width = number(options.width, DEFAULTS.width);
    const height = number(options.height, DEFAULTS.height);
    const padding = number(options.padding, DEFAULTS.padding);
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    const max = maxValue(items);
    const barWidth = chartWidth / items.length * 0.62;
    const gap = chartWidth / items.length * 0.38;

    const bars = items.map((item, index) => {
      const h = Math.round((item.value / max) * chartHeight);
      const x = padding + index * (barWidth + gap) + gap / 2;
      const y = height - padding - h;
      const label = item.label.length > 10 ? item.label.slice(0, 10) + "…" : item.label;

      return `
        <g>
          <rect class="ftn-svg-bar" x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="7"></rect>
          <text class="ftn-svg-value" x="${x + barWidth / 2}" y="${y - 7}" text-anchor="middle">${escapeHtml(formatNumber(item.value))}</text>
          <text class="ftn-svg-label" x="${x + barWidth / 2}" y="${height - 8}" text-anchor="middle">${escapeHtml(label)}</text>
        </g>
      `;
    }).join("");

    const svg = `
      <svg class="ftn-svg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(options.title || "Bar chart")}">
        <line class="ftn-svg-axis" x1="${padding}" y1="${height - padding}" x2="${width - padding}" y2="${height - padding}"></line>
        ${bars}
      </svg>
    `;

    return chartShell(svg, {
      ...options,
      className: `ftn-chart--bar ${options.className || ""}`
    });
  }

  /* ========================================================
     04. LINE CHART / SPARKLINE
  ======================================================== */

  function line(data = [], options = {}) {
    const items = normalizeData(data, {
      labelKey: options.labelKey,
      valueKey: options.valueKey,
      maxItems: options.maxItems || 32
    });

    if (items.length < 2) return emptyChart(options.emptyText || "Not enough trend data available.", options);

    const width = number(options.width, DEFAULTS.width);
    const height = number(options.height, DEFAULTS.height);
    const padding = number(options.padding, DEFAULTS.padding);
    const chartWidth = width - padding * 2;
    const chartHeight = height - padding * 2;
    const min = Math.min(...items.map((item) => item.value));
    const max = Math.max(...items.map((item) => item.value));
    const range = max - min || 1;

    const points = items.map((item, index) => {
      const x = padding + (index / (items.length - 1)) * chartWidth;
      const y = height - padding - ((item.value - min) / range) * chartHeight;
      return `${x.toFixed(2)},${y.toFixed(2)}`;
    }).join(" ");

    const areaPoints = `${padding},${height - padding} ${points} ${width - padding},${height - padding}`;

    const first = items[0];
    const last = items[items.length - 1];

    const svg = `
      <svg class="ftn-svg-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(options.title || "Line chart")}">
        <polygon class="ftn-svg-area" points="${areaPoints}"></polygon>
        <polyline class="ftn-svg-line" points="${points}"></polyline>
        <circle class="ftn-svg-point" cx="${padding}" cy="${pointY(first.value, min, range, height, padding, chartHeight)}" r="4"></circle>
        <circle class="ftn-svg-point" cx="${width - padding}" cy="${pointY(last.value, min, range, height, padding, chartHeight)}" r="4"></circle>
        <text class="ftn-svg-label" x="${padding}" y="${height - 8}" text-anchor="start">${escapeHtml(first.label)}</text>
        <text class="ftn-svg-label" x="${width - padding}" y="${height - 8}" text-anchor="end">${escapeHtml(last.label)}</text>
        <text class="ftn-svg-value" x="${width - padding}" y="${padding - 8}" text-anchor="end">${escapeHtml(formatNumber(last.value))}</text>
      </svg>
    `;

    return chartShell(svg, {
      ...options,
      className: `ftn-chart--line ${options.className || ""}`
    });
  }

  function pointY(value, min, range, height, padding, chartHeight) {
    return height - padding - ((number(value) - min) / range) * chartHeight;
  }

  function sparkline(values = [], options = {}) {
    const data = (Array.isArray(values) ? values : []).map((value, index) => ({
      label: options.labels?.[index] || String(index + 1),
      value
    }));

    return line(data, {
      ...options,
      title: options.title || "",
      subtitle: options.subtitle || "",
      className: `ftn-chart--sparkline ${options.className || ""}`,
      width: options.width || 240,
      height: options.height || 82,
      padding: options.padding || 10
    });
  }

  /* ========================================================
     05. DONUT / PIE
  ======================================================== */

  function donut(value, options = {}) {
    const pct = clamp(value, 0, 100);
    const radius = 42;
    const circumference = 2 * Math.PI * radius;
    const dash = (pct / 100) * circumference;

    const svg = `
      <svg class="ftn-donut-chart" viewBox="0 0 120 120" role="img" aria-label="${escapeHtml(options.label || `${pct}%`)}">
        <circle class="ftn-donut-track" cx="60" cy="60" r="${radius}"></circle>
        <circle class="ftn-donut-value" cx="60" cy="60" r="${radius}" stroke-dasharray="${dash} ${circumference - dash}"></circle>
        <text class="ftn-donut-text" x="60" y="64" text-anchor="middle">${escapeHtml(formatPercent(pct))}</text>
      </svg>
    `;

    return chartShell(svg, {
      ...options,
      className: `ftn-chart--donut ${options.className || ""}`
    });
  }

  function pie(data = [], options = {}) {
    const items = normalizeData(data, {
      labelKey: options.labelKey,
      valueKey: options.valueKey,
      maxItems: options.maxItems || 6
    });

    if (!items.length) return emptyChart(options.emptyText || "No chart data available.", options);

    const total = items.reduce((sum, item) => sum + item.value, 0) || 1;

    const legend = items.map((item) => {
      const pct = Math.round((item.value / total) * 100);
      return `
        <li>
          <span></span>
          <strong>${escapeHtml(item.label)}</strong>
          <em>${pct}%</em>
        </li>
      `;
    }).join("");

    return chartShell(`
      <div class="ftn-pie-summary">
        <div class="ftn-pie-summary__center">${formatNumber(total)}</div>
        <ul>${legend}</ul>
      </div>
    `, {
      ...options,
      className: `ftn-chart--pie ${options.className || ""}`
    });
  }

  /* ========================================================
     06. PROGRESS / KPI TREND
  ======================================================== */

  function progress(value, options = {}) {
    const current = number(value);
    const max = number(options.max, 100);
    const pct = max ? Math.round((current / max) * 100) : 0;

    return chartShell(`
      <div class="ftn-progress-chart">
        <div class="ftn-progress-chart__meta">
          <span>${escapeHtml(options.label || "Progress")}</span>
          <strong>${escapeHtml(formatNumber(current))}${options.showTarget !== false ? ` / ${escapeHtml(formatNumber(max))}` : ""}</strong>
        </div>
        <div class="ftn-progress-chart__track">
          <span style="width:${clamp(pct)}%"></span>
        </div>
        <p>${escapeHtml(options.fact || `${formatNumber(current)} of ${formatNumber(max)} recorded.`)}</p>
      </div>
    `, {
      ...options,
      className: `ftn-chart--progress ${options.className || ""}`
    });
  }

  function founderProgress(current, options = {}) {
    // No real backend founder count exists yet -- text intentionally never
    // states a specific count. See PRIORITY 8.
    return progress(current, {
      kicker: "Founding Membership",
      title: options.title || "Founding Membership is Open",
      subtitle: options.subtitle || "Become one of the first citizens helping shape Sando Connect.",
      label: "Founding Membership",
      max: options.target || 100000,
      fact: `${formatNumber(options.target || 100000)} Founding Memberships available.`
    });
  }

  function kpiTrend(options = {}) {
    const value = options.value ?? 0;
    const change = number(options.change);
    const arrow = change > 0 ? "↑" : change < 0 ? "↓" : "→";

    return chartShell(`
      <div class="ftn-kpi-trend">
        <span>${escapeHtml(options.label || "Metric")}</span>
        <strong>${escapeHtml(String(value))}</strong>
        <em>${arrow} ${escapeHtml(Math.abs(change).toString())}${options.changeSuffix || "%"}</em>
        ${options.values ? `<div>${sparkline(options.values, { width: 220, height: 70, padding: 8 })}</div>` : ""}
        ${options.fact ? `<p>${escapeHtml(options.fact)}</p>` : ""}
      </div>
    `, {
      ...options,
      className: `ftn-chart--kpi-trend ${options.className || ""}`
    });
  }

  /* ========================================================
     07. DASHBOARD HELPERS
  ======================================================== */

  function dashboardMini(metrics = {}) {
    const typeCounts = metrics.typeCounts || {};
    const communityCounts = metrics.communityCounts || {};
    const statusCounts = metrics.statusCounts || {};

    return `
      <div class="ftn-chart-dashboard-mini">
        ${issueDistribution(typeCounts, { title: "Reports by Category" })}
        ${communityComparison(communityCounts, { title: "Reports by Community" })}
        ${statusBreakdown(statusCounts, { title: "Reports by Status" })}
        ${donut(metrics.evidenceRate || 0, {
          kicker: "Evidence",
          title: "Photo Evidence",
          subtitle: "Percentage of reports that include photo evidence."
        })}
      </div>
    `;
  }

  function activityByPeriod(counts = {}, options = {}) {
    const data = Object.entries(counts).map(([label, value]) => ({ label, value }));
    return line(data, {
      kicker: options.kicker || "Activity",
      title: options.title || "Reporting Activity",
      subtitle: options.subtitle || "Report totals over the selected timeline."
    });
  }

  /* ========================================================
     08. EMPTY / EXPORT
  ======================================================== */

  function emptyChart(message, options = {}) {
    return chartShell(`
      <div class="ftn-chart-empty">
        ${escapeHtml(message || "No chart data available.")}
      </div>
    `, {
      ...options,
      className: `ftn-chart--empty ${options.className || ""}`
    });
  }

  function toText(data = [], options = {}) {
    const items = normalizeData(data, options);
    return items.map((item) => `${item.label}: ${item.value}`).join("\n");
  }

  function downloadSvg(target, filename = "ftn-chart.svg") {
    const element = resolveElement(target);
    const svg = element?.querySelector?.("svg") || (element?.tagName?.toLowerCase() === "svg" ? element : null);

    if (!svg) return false;

    const blob = new Blob([svg.outerHTML], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  }

  /* ========================================================
     09. STYLE INJECTION
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("ftnChartsStyles")) return;

    const style = document.createElement("style");
    style.id = "ftnChartsStyles";
    style.textContent = `
      .ftn-chart {
        border:1px solid rgba(255,255,255,.12);
        border-radius:18px;
        padding:1rem;
        background:linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.035));
        box-shadow:0 12px 28px rgba(0,0,0,.28);
        color:#fff;
      }

      .ftn-chart__head h3 {
        margin:.15rem 0 .35rem;
        font-size:1.15rem;
      }

      .ftn-chart__head p,
      .ftn-chart__footer,
      .ftn-chart-empty {
        color:#b6c0cf;
      }

      .ftn-chart__body {
        margin-top:.9rem;
      }

      .ftn-hbar {
        display:grid;
        gap:.8rem;
      }

      .ftn-hbar__meta {
        display:flex;
        justify-content:space-between;
        gap:1rem;
        margin-bottom:.35rem;
        color:#b6c0cf;
        font-size:.9rem;
        font-weight:800;
      }

      .ftn-hbar__meta strong {
        color:#fff;
      }

      .ftn-hbar__track,
      .ftn-progress-chart__track {
        height:12px;
        border-radius:999px;
        background:rgba(255,255,255,.08);
        overflow:hidden;
      }

      .ftn-hbar__bar,
      .ftn-progress-chart__track span {
        display:block;
        height:100%;
        border-radius:999px;
        background:#d71920;
      }

      .ftn-svg-chart {
        width:100%;
        height:auto;
        color:#d71920;
      }

      .ftn-svg-axis {
        stroke:rgba(255,255,255,.18);
        stroke-width:1;
      }

      .ftn-svg-bar {
        fill:#d71920;
      }

      .ftn-svg-line {
        fill:none;
        stroke:#d71920;
        stroke-width:4;
        stroke-linecap:round;
        stroke-linejoin:round;
      }

      .ftn-svg-area {
        fill:rgba(215,25,32,.16);
      }

      .ftn-svg-point {
        fill:#fff;
        stroke:#d71920;
        stroke-width:3;
      }

      .ftn-svg-label {
        fill:#b6c0cf;
        font-size:11px;
        font-weight:800;
      }

      .ftn-svg-value {
        fill:#fff;
        font-size:12px;
        font-weight:900;
      }

      .ftn-donut-chart {
        width:130px;
        height:130px;
        display:block;
        margin:auto;
      }

      .ftn-donut-track,
      .ftn-donut-value {
        fill:none;
        stroke-width:10;
        transform:rotate(-90deg);
        transform-origin:50% 50%;
      }

      .ftn-donut-track {
        stroke:rgba(255,255,255,.10);
      }

      .ftn-donut-value {
        stroke:#d71920;
        stroke-linecap:round;
      }

      .ftn-donut-text {
        fill:#fff;
        font-size:18px;
        font-weight:950;
      }

      .ftn-pie-summary {
        display:grid;
        gap:1rem;
        grid-template-columns:120px 1fr;
        align-items:center;
      }

      .ftn-pie-summary__center {
        width:110px;
        height:110px;
        border-radius:50%;
        display:grid;
        place-items:center;
        border:10px solid #d71920;
        font-size:1.4rem;
        font-weight:950;
      }

      .ftn-pie-summary ul {
        display:grid;
        gap:.45rem;
        padding:0;
        margin:0;
        list-style:none;
      }

      .ftn-pie-summary li {
        display:grid;
        grid-template-columns:12px 1fr auto;
        gap:.5rem;
        align-items:center;
        color:#b6c0cf;
      }

      .ftn-pie-summary li span {
        width:10px;
        height:10px;
        border-radius:50%;
        background:#d71920;
      }

      .ftn-pie-summary li strong {
        color:#fff;
      }

      .ftn-progress-chart__meta {
        display:flex;
        justify-content:space-between;
        gap:1rem;
        margin-bottom:.7rem;
      }

      .ftn-progress-chart__meta span {
        color:#b6c0cf;
        font-weight:900;
      }

      .ftn-progress-chart__meta strong {
        color:#fff;
      }

      .ftn-progress-chart p,
      .ftn-kpi-trend p {
        color:#b6c0cf;
        margin:.75rem 0 0;
      }

      .ftn-kpi-trend span {
        display:block;
        color:#b6c0cf;
        font-weight:900;
        text-transform:uppercase;
        letter-spacing:.1em;
        font-size:.75rem;
      }

      .ftn-kpi-trend strong {
        display:block;
        margin:.25rem 0;
        font-size:2.3rem;
        line-height:1;
      }

      .ftn-kpi-trend em {
        color:#b6c0cf;
        font-style:normal;
        font-weight:900;
      }

      .ftn-chart-dashboard-mini {
        display:grid;
        grid-template-columns:repeat(2,minmax(0,1fr));
        gap:1rem;
      }

      @media (max-width: 820px) {
        .ftn-chart-dashboard-mini,
        .ftn-pie-summary {
          grid-template-columns:1fr;
        }
      }
    `;

    document.head.appendChild(style);
  }

  /* ========================================================
     10. RENDER SHORTCUTS
  ======================================================== */

  function renderHorizontalBar(target, data, options) {
    return render(target, horizontalBar(data, options));
  }

  function renderBar(target, data, options) {
    return render(target, bar(data, options));
  }

  function renderLine(target, data, options) {
    return render(target, line(data, options));
  }

  function renderDonut(target, value, options) {
    return render(target, donut(value, options));
  }

  function renderProgress(target, value, options) {
    return render(target, progress(value, options));
  }

  function renderDashboardMini(target, metrics) {
    return render(target, dashboardMini(metrics));
  }

  /* ========================================================
     11. PUBLIC API
  ======================================================== */

  const api = Object.freeze({
    VERSION,

    render,
    injectStyles,

    horizontalBar,
    bar,
    line,
    sparkline,
    donut,
    pie,
    progress,
    founderProgress,
    kpiTrend,

    issueDistribution,
    communityComparison,
    statusBreakdown,
    activityByPeriod,
    dashboardMini,

    emptyChart,
    toText,
    downloadSvg,

    renderHorizontalBar,
    renderBar,
    renderLine,
    renderDonut,
    renderProgress,
    renderDashboardMini,

    formatNumber,
    formatPercent,
    normalizeData
  });

  window.FTNCharts = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectStyles, { once: true });
  } else {
    injectStyles();
  }
})();
