/* ==========================================================
FTN Platform — Sando Connect
dashboard-v2.js
Version 1.0.0 Preview Executive Dashboard

Purpose:
- User-facing executive dashboard layer.
- Uses existing modules where available:
  FTNWidgets, FTNCharts, FTNExecutiveBrief, FTNLeaderboards,
  FTNNewswire, FTNPreview, FTNFounders, FTNKernel.
- Fact-only language. No opinions or unsupported recommendations.
- Vanilla JavaScript only.

Browser Global:
window.FTNDashboardV2
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";

  const STATE = {
    reports: [],
    period: "all-time",
    metrics: null,
    mounted: false,
    target: null,
    dirty: false
  };

  function init(options = {}) {
    if (STATE.mounted) return api;

    injectStyles();

    STATE.target = options.target || "#dashboardV2";
    STATE.period = options.period || getSelectedPeriod();
    STATE.reports = normalizeReports(options.reports || getReports());
    STATE.metrics = calculateMetrics(STATE.reports, STATE.period);

    ensureContainer();
    render();

    if (window.FTNKernel) {
      FTNKernel.register?.("dashboardV2", api, { autoInit: false, meta: { version: VERSION } });

      FTNKernel.listen?.("reports:updated", ({ payload }) => {
        setReports(payload.reports || []);
      });

      FTNKernel.listen?.("report:created", ({ payload }) => {
        if (payload.report) setReports([payload.report, ...STATE.reports]);
      });

      FTNKernel.listen?.("scenario:changed", () => refresh());
      FTNKernel.listen?.("mode:changed", () => refresh());
      FTNKernel.listen?.("founder:registered", () => refresh());

      FTNKernel.listen?.("ui:sectionChanged", ({ payload }) => {
        if (payload?.section === "dashboard" && STATE.dirty) render();
      });
    }

    bindControls();
    STATE.mounted = true;
    return api;
  }

  function ensureContainer() {
    let el = resolve(STATE.target);
    if (el) return el;

    const dashboard = document.querySelector("#dashboardSection") || document.querySelector("main") || document.body;
    el = document.createElement("section");
    el.id = "dashboardV2";
    el.className = "dashboard-v2 panel";
    dashboard.prepend(el);
    STATE.target = el;
    return el;
  }

  function render() {
    // Background events (demo simulation ticks, report submissions,
    // scenario/mode changes) used to force this full DOM rebuild even
    // while the user was on a completely different section. Skip it while
    // hidden and catch up via ui:sectionChanged once Dashboard is active.
    const active = window.FTNUI?.getUIState?.()?.activeSection;
    if (active && active !== "dashboard") {
      STATE.dirty = true;
      return null;
    }
    STATE.dirty = false;

    const el = resolve(STATE.target);
    if (!el) return null;

    const metrics = STATE.metrics || calculateMetrics(STATE.reports, STATE.period);
    const brief = window.FTNExecutiveBrief?.generate
      ? window.FTNExecutiveBrief.generate({ reports: STATE.reports }, { period: STATE.period })
      : buildFallbackBrief(metrics);

    const leaders = window.FTNLeaderboards?.generate
      ? window.FTNLeaderboards.generate(filterByPeriod(STATE.reports, STATE.period), getFounderProgress())
      : null;

    el.innerHTML = `
      <div class="dashboard-v2__head">
        <div>
          <p class="eyebrow">Sando Connect</p>
          <h2>Executive Dashboard</h2>
          <p class="dashboard-v2__sub">Current reporting activity for the selected period.</p>
        </div>

        <div class="dashboard-v2__controls">
          ${modeBadge()}
          ${periodSelect()}
        </div>
      </div>

      ${newswireBlock()}

      <section class="dashboard-v2__grid dashboard-v2__grid--kpi">
        ${kpi("Reports", metrics.total, `${fmt(metrics.total)} reports are included in this summary.`)}
        ${kpi("Open", metrics.open, `${fmt(metrics.open)} reports are currently open.`)}
        ${kpi("Resolved", metrics.resolved, `${fmt(metrics.resolved)} reports are marked as resolved.`)}
        ${kpi("Photo Evidence", `${metrics.evidenceRate}%`, `Photo evidence is included in ${metrics.evidenceRate}% of reports.`)}
      </section>

      <section class="dashboard-v2__main">
        <div class="dashboard-v2__primary">
          ${briefBlock(brief)}
          ${chartsBlock(metrics)}
        </div>

        <aside class="dashboard-v2__side">
          ${founderBlock()}
          ${previewBlock()}
          ${topCommunityBlock(metrics)}
        </aside>
      </section>

      <section class="dashboard-v2__grid dashboard-v2__grid--two">
        ${leaderboardsBlock(leaders)}
        ${categoryFactsBlock(metrics)}
      </section>
    `;

    bindControls();
    animateNumbers(el);
    return el;
  }

  function refresh() {
    STATE.reports = normalizeReports(getReports());
    STATE.period = getSelectedPeriod();
    STATE.metrics = calculateMetrics(STATE.reports, STATE.period);
    render();
    emit("dashboardV2:refreshed", { metrics: STATE.metrics });
    return STATE.metrics;
  }

  function setReports(reports = []) {
    STATE.reports = normalizeReports(reports);
    STATE.metrics = calculateMetrics(STATE.reports, STATE.period);
    render();
    return STATE.metrics;
  }

  function setPeriod(period = "all-time") {
    STATE.period = period;
    const select = document.querySelector("#dashboardV2Period");
    if (select) select.value = period;
    STATE.metrics = calculateMetrics(STATE.reports, STATE.period);
    render();
    return STATE.metrics;
  }

  function bindControls() {
    const select = document.querySelector("#dashboardV2Period");
    if (select && select.dataset.ftnBound !== "true") {
      select.dataset.ftnBound = "true";
      select.addEventListener("change", () => setPeriod(select.value));
    }

    const shareBtn = document.querySelector("#dashboardV2ShareBrief");
    if (shareBtn && shareBtn.dataset.ftnBound !== "true") {
      shareBtn.dataset.ftnBound = "true";
      shareBtn.addEventListener("click", () => {
        if (window.FTNExecutiveBrief?.share) FTNExecutiveBrief.share(undefined, shareBtn);
      });
    }
  }

  /* ========================================================
     BLOCKS
  ======================================================== */

  function newswireBlock() {
    return `
      <section class="dashboard-v2__newswire" data-dashboard-newswire>
        <span>FTN NEWS</span>
        <strong id="dashboardV2NewsText">${esc(getNewswireText())}</strong>
      </section>
    `;
  }

  function briefBlock(brief) {
    const lines = brief?.lines || [];

    return `
      <section class="dashboard-v2-card dashboard-v2-brief">
        <div class="dashboard-v2-card__head">
          <div>
            <p class="eyebrow">Executive Brief</p>
            <h3>${esc(brief?.periodLabel || "Reporting Summary")}</h3>
          </div>
          <button type="button" id="dashboardV2ShareBrief" class="secondary small">Share</button>
        </div>
        <p>${esc(brief?.summary || "No reporting summary is available.")}</p>
        <ul>
          ${lines.slice(0, 7).map((line) => `<li>${esc(line)}</li>`).join("")}
        </ul>
      </section>
    `;
  }

  function chartsBlock(metrics) {
    if (window.FTNCharts) {
      return `
        <section class="dashboard-v2-card">
          <p class="eyebrow">Charts</p>
          <h3>Reporting Breakdown</h3>
          <div class="dashboard-v2-chart-stack">
            ${FTNCharts.issueDistribution(metrics.categoryCounts, {
              title: "Reports by Category",
              subtitle: "Report totals by category for the selected period."
            })}
            ${FTNCharts.communityComparison(metrics.communityCounts, {
              title: "Reports by Community",
              subtitle: "Report totals by community for the selected period."
            })}
          </div>
        </section>
      `;
    }

    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Charts</p>
        <h3>Reporting Breakdown</h3>
        <p>Chart module is not loaded.</p>
      </section>
    `;
  }

  function leaderboardsBlock(leaders) {
    if (!leaders) {
      return `
        <section class="dashboard-v2-card">
          <p class="eyebrow">Leaderboards</p>
          <h3>Community Rankings</h3>
          <p>No leaderboard data is available.</p>
        </section>
      `;
    }

    const topCommunities = leaders.communities.slice(0, 5);
    const topIssues = leaders.issues.slice(0, 5);

    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Leaderboards</p>
        <h3>Community Rankings</h3>

        <h4>Top Communities</h4>
        <ol class="dashboard-v2-list">
          ${topCommunities.map((item) => `<li><span>${esc(item.community)}</span><strong>${fmt(item.reports)}</strong></li>`).join("")}
        </ol>

        <h4>Top Categories</h4>
        <ol class="dashboard-v2-list">
          ${topIssues.map((item) => `<li><span>${esc(item.issue)}</span><strong>${item.percent}%</strong></li>`).join("")}
        </ol>
      </section>
    `;
  }

  function categoryFactsBlock(metrics) {
    const total = metrics.total || 0;
    const entries = Object.entries(metrics.categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);

    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Key Statistics</p>
        <h3>Category Facts</h3>
        <ul class="dashboard-v2-facts">
          ${
            entries.length
              ? entries.map(([category, count]) => {
                  const pct = percent(count, total);
                  return `<li>${esc(categoryFact(category, pct))}</li>`;
                }).join("")
              : "<li>No category statistics are available for this period.</li>"
          }
        </ul>
      </section>
    `;
  }

  function founderBlock() {
    const progress = getFounderProgress();

    // Intentionally not using FTNCharts.founderProgress here -- that's a
    // generic numeric-progress widget, and "X of 100,000 recorded" framing
    // is exactly the fabricated-count impression PRIORITY 8 removed
    // elsewhere. No real backend count exists yet, so this always shows the
    // honest "membership is open" message instead of any number.
    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Founding Membership</p>
        <h3>Open</h3>
        <p>${fmt(progress.target)} Founding Memberships available.</p>
      </section>
    `;
  }

  function previewBlock() {
    const scenario = window.FTNKernel?.getState?.("scenario") || "normal-week";
    const mode = window.FTNKernel?.getState?.("mode") || "preview";

    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Platform Status</p>
        <h3>${esc(titleCase(mode))}</h3>
        <p>Current scenario: ${esc(titleCase(String(scenario).replaceAll("-", " ")))}.</p>
      </section>
    `;
  }

  function topCommunityBlock(metrics) {
    if (!metrics.topCommunity) {
      return `
        <section class="dashboard-v2-card">
          <p class="eyebrow">Top Community</p>
          <h3>No Data</h3>
          <p>No community totals are available for this period.</p>
        </section>
      `;
    }

    const [community, count] = metrics.topCommunity;

    return `
      <section class="dashboard-v2-card">
        <p class="eyebrow">Top Community</p>
        <h3>${esc(community)}</h3>
        <p>${esc(community)} has the highest reporting activity with ${fmt(count)} reports.</p>
      </section>
    `;
  }

  function kpi(label, value, fact) {
    if (window.FTNWidgets?.kpi) {
      return FTNWidgets.kpi({ label, value, fact });
    }

    return `
      <article class="dashboard-v2-kpi">
        <span>${esc(label)}</span>
        <strong>${esc(value)}</strong>
        <p>${esc(fact)}</p>
      </article>
    `;
  }

  function periodSelect() {
    // Must match #dashboardTimeFilter's own option list (index.html) and
    // filterByPeriod()'s branches exactly -- this dropdown used to be
    // missing yesterday/last-7-days/last-month, so dashboard.js's
    // setDashboardPeriod() syncing STATE.period into this select
    // (v2Filter.value = STATE.period) silently failed to match any option
    // whenever one of those 3 was picked on the primary filter, leaving
    // this dropdown visibly showing "Today" while the real filter (and
    // the numbers below it) were already correctly showing something else.
    const options = [
      ["today", "Today"],
      ["yesterday", "Yesterday"],
      ["this-week", "This Week"],
      ["last-7-days", "Last 7 Days"],
      ["this-month", "This Month"],
      ["last-month", "Last Month"],
      ["this-year", "This Year"],
      ["all-time", "All Time"]
    ];

    return `
      <label class="dashboard-v2-period">
        <span>Period</span>
        <select id="dashboardV2Period">
          ${options.map(([value, label]) => `<option value="${value}" ${STATE.period === value ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </label>
    `;
  }

  function modeBadge() {
    const mode = window.FTNKernel?.getState?.("mode") || "preview";
    return `<span class="dashboard-v2-mode">${esc(titleCase(mode))}</span>`;
  }

  /* ========================================================
     DATA
  ======================================================== */

  function calculateMetrics(reports, period) {
    const filtered = filterByPeriod(reports, period);
    const total = filtered.length;
    const open = filtered.filter((r) => r.status !== "resolved").length;
    const resolved = filtered.filter((r) => r.status === "resolved").length;
    const withPhotos = filtered.filter((r) => r.photos?.length || r.photo_data_url || r.photoDataUrl).length;

    const categoryCounts = countBy(filtered, (r) => r.category || r.issueType || "Other");
    const communityCounts = countBy(filtered, (r) => r.community || "Unspecified location");

    return {
      period,
      total,
      open,
      resolved,
      withPhotos,
      evidenceRate: percent(withPhotos, total),
      categoryCounts,
      communityCounts,
      topCategory: topEntry(categoryCounts),
      topCommunity: topEntry(communityCounts),
      filtered
    };
  }

  function getReports() {
    const dash = window.FTNDashboard?.getDashboardState?.();
    if (Array.isArray(dash?.issues)) return dash.issues;
    if (Array.isArray(dash?.filteredIssues)) return dash.filteredIssues;

    const demo = window.FTNDemoEngine?.getReports?.();
    if (Array.isArray(demo)) return demo;

    return [];
  }

  function normalizeReports(reports) {
    return (Array.isArray(reports) ? reports : []).map((r) => ({
      ...r,
      category: r.category || r.issueType || "Other",
      issueType: r.issueType || r.category || "Other",
      community: r.community || r.location?.humanLocation || "Unspecified location",
      status: r.status || "reported",
      created_at: r.created_at || r.createdAt || new Date().toISOString(),
      photos: Array.isArray(r.photos) ? r.photos : r.photo_data_url || r.photoDataUrl ? [r.photo_data_url || r.photoDataUrl] : []
    }));
  }

  function filterByPeriod(reports, period) {
    const now = new Date();

    return reports.filter((r) => {
      const d = new Date(r.created_at || r.createdAt);
      if (Number.isNaN(d.getTime())) return false;

      if (period === "all-time") return true;
      if (period === "today") return sameDay(d, now);
      if (period === "yesterday") {
        const yesterday = new Date(now);
        yesterday.setDate(now.getDate() - 1);
        return sameDay(d, yesterday);
      }
      if (period === "last-7-days") return d >= daysAgo(7);
      if (period === "this-week") return d >= startOfWeek(now);
      if (period === "this-month") return d >= new Date(now.getFullYear(), now.getMonth(), 1);
      if (period === "last-month") {
        const firstThisMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const firstLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        return d >= firstLastMonth && d < firstThisMonth;
      }
      if (period === "this-year") return d >= new Date(now.getFullYear(), 0, 1);
      return true;
    });
  }

  function getSelectedPeriod() {
    return document.querySelector("#dashboardV2Period")?.value ||
      document.querySelector("#dashboardTimeFilter")?.value ||
      "all-time";
  }

  function getFounderProgress() {
    if (window.FTNFounders?.progress) {
      const p = FTNFounders.progress();
      return { count: p.current || p.count || 0, target: p.target || 100000 };
    }

    if (window.Founders?.progress) {
      const p = Founders.progress();
      return { count: p.current || p.count || 0, target: p.target || 100000 };
    }

    return { count: 0, target: 100000 };
  }

  function getNewswireText() {
    if (window.FTNNewswire?.current) return FTNNewswire.current()?.text || "Community reporting activity is being updated.";
    return "Community reporting activity is being updated.";
  }

  function buildFallbackBrief(metrics) {
    return {
      periodLabel: titleCase(metrics.period),
      summary: `${fmt(metrics.total)} reports are included in this reporting period.`,
      lines: [
        `${fmt(metrics.total)} reports are included in this reporting period.`,
        `${fmt(metrics.open)} reports are open and ${fmt(metrics.resolved)} reports are resolved.`,
        `Photo evidence is included in ${metrics.evidenceRate}% of reports.`
      ]
    };
  }

  function categoryFact(category, pct) {
    if (category === "Road Issue") return `Road conditions account for ${pct}% of submitted reports.`;
    if (category === "Water Supply") return `Water-related issues represent ${pct}% of all reports.`;
    if (category === "Drainage Issue") return `Drainage issues account for ${pct}% of submitted reports.`;
    if (category === "Garbage / Illegal Dumping") return `Garbage and illegal dumping represent ${pct}% of submitted reports.`;
    if (category === "Streetlight") return `Streetlight reports account for ${pct}% of submitted reports.`;
    return `${category} represents ${pct}% of submitted reports.`;
  }

  /* ========================================================
     STYLES / HELPERS
  ======================================================== */

  function injectStyles() {
    if (document.getElementById("dashboardV2Styles")) return;

    const s = document.createElement("style");
    s.id = "dashboardV2Styles";
    s.textContent = `
      .dashboard-v2 {
        margin-top: 1rem;
      }

      .dashboard-v2__head,
      .dashboard-v2-card__head {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
        gap: 1rem;
      }

      .dashboard-v2__sub,
      .dashboard-v2-card p,
      .dashboard-v2-facts,
      .dashboard-v2-list {
        color: #b6c0cf;
      }

      .dashboard-v2__controls {
        display: flex;
        gap: .75rem;
        align-items: center;
        flex-wrap: wrap;
      }

      .dashboard-v2-mode {
        border: 1px solid rgba(215,25,32,.42);
        border-radius: 999px;
        padding: .45rem .75rem;
        color: #fff;
        background: rgba(215,25,32,.16);
        font-weight: 900;
      }

      .dashboard-v2-period {
        display: grid;
        gap: .25rem;
      }

      .dashboard-v2-period span {
        color: #b6c0cf;
        font-size: .72rem;
        font-weight: 900;
        text-transform: uppercase;
      }

      .dashboard-v2-period select {
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 999px;
        padding: .55rem .8rem;
        background: #0b0b0b;
        color: #fff;
      }

      .dashboard-v2__newswire {
        display: flex;
        gap: 1rem;
        align-items: center;
        margin: 1rem 0;
        border: 1px solid rgba(215,25,32,.35);
        border-radius: 16px;
        padding: .85rem 1rem;
        background: rgba(215,25,32,.12);
      }

      .dashboard-v2__newswire span {
        color: #fff;
        font-weight: 950;
        white-space: nowrap;
      }

      .dashboard-v2__grid {
        display: grid;
        gap: 1rem;
        margin-top: 1rem;
      }

      .dashboard-v2__grid--kpi {
        grid-template-columns: repeat(4, minmax(0, 1fr));
      }

      .dashboard-v2__grid--two,
      .dashboard-v2__main {
        grid-template-columns: minmax(0, 1.35fr) minmax(300px, .65fr);
        display: grid;
        gap: 1rem;
        margin-top: 1rem;
      }

      .dashboard-v2__primary,
      .dashboard-v2__side,
      .dashboard-v2-chart-stack {
        display: grid;
        gap: 1rem;
      }

      .dashboard-v2-card,
      .dashboard-v2-kpi {
        border: 1px solid rgba(255,255,255,.12);
        border-radius: 20px;
        padding: 1rem;
        background: linear-gradient(180deg,rgba(255,255,255,.08),rgba(255,255,255,.035));
        box-shadow: 0 12px 28px rgba(0,0,0,.28);
      }

      .dashboard-v2-kpi span {
        display: block;
        color: #b6c0cf;
        font-size: .75rem;
        font-weight: 900;
        text-transform: uppercase;
        letter-spacing: .1em;
      }

      .dashboard-v2-kpi strong {
        display: block;
        margin: .35rem 0;
        color: #fff;
        font-size: 2.2rem;
        line-height: 1;
      }

      .dashboard-v2-brief ul,
      .dashboard-v2-facts {
        margin: .75rem 0 0;
        padding-left: 1.2rem;
      }

      .dashboard-v2-list {
        display: grid;
        gap: .5rem;
        padding: 0;
        list-style: none;
      }

      .dashboard-v2-list li {
        display: flex;
        justify-content: space-between;
        gap: 1rem;
        border-bottom: 1px solid rgba(255,255,255,.08);
        padding-bottom: .4rem;
      }

      @media (max-width: 980px) {
        .dashboard-v2__grid--kpi,
        .dashboard-v2__grid--two,
        .dashboard-v2__main {
          grid-template-columns: 1fr;
        }

        .dashboard-v2__head {
          flex-direction: column;
        }
      }
    `;
    document.head.appendChild(s);
  }

  function animateNumbers(root) {
    if (!window.FTNAnimations?.countTo) return;
    root.querySelectorAll(".dashboard-v2-kpi strong").forEach((el) => {
      const n = Number(String(el.textContent).replace(/[^\d.]/g, ""));
      if (Number.isFinite(n)) FTNAnimations.countTo(el, n, 600);
    });
  }

  function emit(name, payload) {
    if (window.FTNKernel?.emit) FTNKernel.emit(name, payload);
  }

  function resolve(target) {
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function countBy(items, fn) {
    return items.reduce((acc, item) => {
      const key = String(fn(item) || "Unspecified");
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});
  }

  function topEntry(obj) {
    const entries = Object.entries(obj || {});
    return entries.length ? entries.sort((a, b) => b[1] - a[1])[0] : null;
  }

  function percent(a, b) {
    return b ? Math.round((Number(a) / Number(b)) * 100) : 0;
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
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

  function fmt(v) {
    return new Intl.NumberFormat().format(Number(v || 0));
  }

  function esc(v) {
    return String(v ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function titleCase(v) {
    return String(v || "")
      .replaceAll("-", " ")
      .split(" ")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }

  const api = Object.freeze({
    VERSION,
    init,
    render,
    refresh,
    setReports,
    setPeriod,
    calculateMetrics,
    categoryFact
  });

  window.FTNDashboardV2 = api;
})();
