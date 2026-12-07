/* Sando Connect - Mayor's Operations Centre demonstration UI.
   Renders SandoDemoCore data. No network, no production storage (see sando-demo-core.js). */
(function () {
  "use strict";
  const Core = window.SandoDemoCore;
  const Reps = window.SandoRepresentatives;
  let storage = null;
  try { storage = window.localStorage; storage.getItem("sando_demo_probe"); } catch (e) { storage = null; }
  const demo = Core.create({ storage: storage || undefined });
  const $ = (s, el) => (el || document).querySelector(s);
  const main = $("#main");
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const S = { tab: "overview", selected: null, filters: { days: "", severity: "", areaId: "", category: "", status: "" }, mapOpenOnly: true, msg: null };
  const SEV_COLOR = { low: "#7fd1a6", medium: "#e0894b", high: "#ff7a6b", critical: "#e10613" };
  const label = (s) => String(s).replace("-", " ");
  const when = (iso) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  const pct = (x) => Math.round(x * 100) + "%";
  const sev = (s) => `<span class="pill sev-${esc(s)}">${esc(s)}</span>`;
  const st = (s) => `<span class="pill st-${esc(s)}">${esc(label(s))}</span>`;
  const options = (items, sel, all) => (all ? `<option value="">${esc(all)}</option>` : "") + items.map((i) => `<option value="${esc(i.value)}"${i.value === sel ? " selected" : ""}>${esc(i.text)}</option>`).join("");
  const areaOpts = (sel, all) => options(Core.AREAS.map((a) => ({ value: a.id, text: a.name })), sel, all);
  const catOpts = (sel, all) => options(Core.CATEGORIES.map((c) => ({ value: c.id, text: c.id })), sel, all);
  const sevOpts = (sel, all) => options(Core.SEVERITIES.map((s) => ({ value: s, text: s[0].toUpperCase() + s.slice(1) })), sel, all);

  const repOf = (areaId) => Reps.byArea(areaId);
  const repChip = (areaId, px) => { const r = repOf(areaId); return r ? `<span class="rep-chip">${Reps.photo(r, px || 24)}<span>${esc(r.short)}</span></span>` : ""; };

  function areaRepList(areas) {
    const max = Math.max(1, ...areas.map((a) => a.open));
    return `<ul class="reps-areas">${areas.map((a) => {
      const r = repOf(a.areaId);
      return `<li>${Reps.photo(r, 36)}<span class="who"><strong>${esc(a.name)}</strong><small>${r ? esc(r.short) : ""}</small></span>` +
        `<svg viewBox="0 0 100 10" preserveAspectRatio="none" height="10" width="100%" aria-hidden="true"><rect width="100" height="10" rx="5" fill="#1d1d1d"/><rect width="${(a.open / max) * 100}" height="10" rx="5" fill="#22c07a"/></svg><b>${a.open}</b></li>`;
    }).join("")}</ul>`;
  }

  function bars(entries, max) {
    max = max || Math.max(1, ...entries.map((e) => e[1]));
    return `<div class="bars">${entries.map(([k, v]) => `<div class="bar"><span>${esc(k)}</span><svg viewBox="0 0 100 10" preserveAspectRatio="none" height="10" width="100%" aria-hidden="true"><rect width="100" height="10" rx="5" fill="#1d1d1d"/><rect width="${Math.max(2, (v / max) * 100)}" height="10" rx="5" fill="#22c07a"/></svg><b>${v}</b></div>`).join("")}</div>`;
  }

  function priorityQueue(filters) {
    const priorities = demo.filtered(filters)
      .filter((report) => report.status !== "resolved" && ["critical", "high"].includes(report.severity))
      .sort((a, b) => Number(b.severity === "critical") - Number(a.severity === "critical") || Date.parse(a.createdAt) - Date.parse(b.createdAt))
      .slice(0, 4);
    return `<section class="card mt" aria-labelledby="priority-title">
      <h2 id="priority-title">Priority cases</h2>
      ${priorities.length ? `<ul class="priority-list">${priorities.map((r) =>
        `<li><button class="row" type="button" data-priority-case="${esc(r.id)}"><span><strong>${esc(r.title)}</strong> ${sev(r.severity)}</span><span class="meta">${repChip(r.areaId, 22)} &middot; ${esc(demo.area(r.areaId).name)} &middot; ${esc(label(r.status))}</span></button></li>`).join("")}</ul>` : '<p class="note">No open critical or high-severity cases match these filters.</p>'}
    </section>`;
  }

  function overview() {
    const f = { days: S.filters.days ? Number(S.filters.days) : 0, severity: S.filters.severity };
    const m = demo.metrics(f);
    const tile = (n, l, c) => `<div class="card tile ${c || ""}"><strong>${n}</strong><span>${esc(l)}</span></div>`;
    const maxW = Math.max(1, ...m.weeks.map((w) => w.count));
    const trend = m.weeks.map((w, i) => `<rect x="${i * 40 + 6}" y="${100 - (w.count / maxW) * 80}" width="28" height="${(w.count / maxW) * 80}" rx="3" fill="#e0894b"/><text x="${i * 40 + 20}" y="${100 - (w.count / maxW) * 80 - 4}" fill="#f4f4f4" font-size="11" text-anchor="middle">${w.count}</text><text x="${i * 40 + 20}" y="114" fill="#b0b0b0" font-size="9" text-anchor="middle">${esc(w.label.replace(" ago", "").replace("This week", "Now"))}</text>`).join("");
    const cats = Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]);
    const areas = m.areas.slice().sort((a, b) => b.open - a.open);
    return `
      <div class="filters">
        <label>Period<select data-f="days">${options([{ value: "7", text: "Last 7 days" }, { value: "30", text: "Last 30 days" }], S.filters.days, "All periods")}</select></label>
        <label>Severity<select data-f="severity">${sevOpts(S.filters.severity, "All severities")}</select></label>
      </div>
      <div class="grid tiles">
        ${tile(m.total, "Total reports")}${tile(m.open, "Open")}${tile(m.resolved, "Resolved", "good")}${tile(m.critical, "Critical (open)", m.critical ? "warn" : "")}
        ${tile(m.newThisWeek, "New this week")}${tile(pct(m.resolutionRate), "Resolution rate")}${tile(m.avgResolutionDays == null ? "-" : m.avgResolutionDays.toFixed(1) + " d", "Average time to resolve")}${tile(m.confirmations, "Citizen confirmations")}
      </div>
      ${priorityQueue(f)}
      <div class="grid two mt">
        <section class="card"><h2>Reporting trend (8 weeks)</h2><svg viewBox="0 0 320 120" width="100%" role="img" aria-label="Weekly report counts">${trend}</svg></section>
        <section class="card"><h2>Infrastructure categories</h2>${bars(cats)}</section>
        <section class="card"><h2>Open issues by area and representative</h2>${areaRepList(areas)}</section>
        <section class="card"><h2>Insights (rules-based counts)</h2>
          <p><strong>Most reported:</strong> ${m.mostReported ? esc(m.mostReported.name) + " (" + m.mostReported.total + ")" : "-"}</p>
          <p><strong>Most improved:</strong> ${m.mostImproved ? esc(m.mostImproved.name) + " (" + pct(m.mostImproved.resolvedShare) + " resolved)" : "-"}</p>
          <p><strong>Open-issue concentrations (3+):</strong></p>
          ${m.hotspots.length ? `<ul>${m.hotspots.slice(0, 5).map((h) => `<li>${esc(demo.area(h.areaId).name)} - ${esc(h.category)} (${h.count})</li>`).join("")}</ul>` : "<p class=\"note\">None meet the 3-report threshold.</p>"}
        </section>
      </div>`;
  }

  function mapView() {
    const rs = demo.filtered({ severity: S.filters.severity }).filter((r) => !S.mapOpenOnly || r.status !== "resolved");
    const hash = (id) => { let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
    const dots = rs.map((r) => {
      const a = demo.area(r.areaId), h = hash(r.id);
      const x = a.x + ((h % 15) - 7), y = a.y + (((h >> 4) % 15) - 7);
      const size = r.severity === "critical" ? 3.2 : r.severity === "high" ? 2.6 : 2;
      return `<circle data-id="${esc(r.id)}" cx="${x}" cy="${y}" r="${size}" fill="${SEV_COLOR[r.severity]}" stroke="${r.status === "resolved" ? "#22c07a" : "#000"}" stroke-width=".6" tabindex="0" role="button" aria-label="${esc(r.id + ": " + r.title + ", " + r.severity)}"><title>${esc(r.id + " - " + r.title)}</title></circle>`;
    }).join("");
    const areas = Core.AREAS.map((a) => `<circle cx="${a.x}" cy="${a.y}" r="11" fill="#0f1f17" stroke="#22c07a" stroke-opacity=".35" stroke-dasharray="1.5 1.5" stroke-width=".4"/><text x="${a.x}" y="${a.y + 15}" fill="#b0b0b0" font-size="2.6" text-anchor="middle">${esc(a.name)}</text>`).join("");
    return `
      <div class="filters">
        <label>Severity<select data-f="severity">${sevOpts(S.filters.severity, "All severities")}</select></label>
        <label>Show<select data-map="open"><option value="1"${S.mapOpenOnly ? " selected" : ""}>Unresolved only</option><option value="0"${S.mapOpenOnly ? "" : " selected"}>All reports</option></select></label>
      </div>
      <div class="mapwrap"><svg class="map" viewBox="0 0 100 100" role="group" aria-label="Schematic map of reports by area"><rect width="100" height="100" fill="#050505"/>${areas}${dots}</svg></div>
      <div class="legend"><span class="lg-low">Low</span><span class="lg-medium">Medium</span><span class="lg-high">High</span><span class="lg-critical">Critical (largest)</span></div>
      <p class="note">Schematic view, not to scale. Area positions are illustrative and are not surveyed or official municipal boundaries. Select a dot to open the report.</p>
      ${S.selected ? `<div class="card detail mt">${detail(S.selected)}</div>` : ""}`;
  }

  function reportsView() {
    const rs = demo.filtered(S.filters);
    return `
      <div class="filters">
        <label>Area<select data-f="areaId">${areaOpts(S.filters.areaId, "All areas")}</select></label>
        <label>Category<select data-f="category">${catOpts(S.filters.category, "All categories")}</select></label>
        <label>Severity<select data-f="severity">${sevOpts(S.filters.severity, "All severities")}</select></label>
        <label>Status<select data-f="status">${options(Core.STATUSES.map((s) => ({ value: s, text: label(s) })), S.filters.status, "All statuses")}</select></label>
      </div>
      ${S.filters.areaId && repOf(S.filters.areaId) ? `<p class="filter-rep">Showing ${esc(demo.area(S.filters.areaId).name)}, represented by ${Reps.photo(repOf(S.filters.areaId), 40)} <strong>${esc(repOf(S.filters.areaId).name)}</strong> <span class="note">${esc(repOf(S.filters.areaId).role)}</span></p>` : ""}
      ${S.msg ? `<p class="msg ${S.msg.ok ? "ok" : "err"}" role="status">${esc(S.msg.text)}</p>` : ""}
      <p class="note">${rs.length} report${rs.length === 1 ? "" : "s"}. Newest reports appear first.</p>
      <div class="grid split">
        <ul class="list" aria-label="Reports">${rs.slice(0, 60).map((r) => `<li><button class="row" data-id="${esc(r.id)}"${S.selected === r.id ? ' aria-current="true"' : ""}><span><strong>${esc(r.title)}</strong> ${sev(r.severity)} ${st(r.status)}</span><span class="meta">${esc(r.id)} &middot; ${esc(demo.area(r.areaId).name)} &middot; ${esc(r.category)} &middot; ${when(r.createdAt)}</span></button></li>`).join("") || "<li class=\"note\">No reports match these filters.</li>"}</ul>
        <aside class="card detail" aria-live="polite">${S.selected ? detail(S.selected) : "<p class=\"note\">Select a report to review it, then verify, prioritize, assign and resolve it.</p>"}</aside>
      </div>`;
  }

  function detail(id) {
    const r = demo.get(id);
    if (!r) return "<p class=\"note\">Report not found.</p>";
    const dept = Core.DEPARTMENTS.find((d) => d.id === r.departmentId);
    const defaultDept = (Core.DEPARTMENTS.find((d) => d.handles.includes(r.category)) || Core.DEPARTMENTS[4]).id;
    let actions = "";
    if (r.status === "reported") actions = `<button class="btn" data-act="verify" data-id="${esc(r.id)}">Verify report</button>`;
    else if (r.status === "verified") actions = `<div class="row2"><label>Department (illustrative)<select id="actDept">${options(Core.DEPARTMENTS.map((d) => ({ value: d.id, text: d.name })), defaultDept)}</select></label><label>Priority<select id="actPrio">${sevOpts(r.severity)}</select></label></div><button class="btn" data-act="assign" data-id="${esc(r.id)}">Assign</button>`;
    else if (r.status === "assigned") actions = `<button class="btn" data-act="start" data-id="${esc(r.id)}">Mark work started</button>`;
    else if (r.status === "in-progress") actions = `<label>Resolution note (required)<textarea id="actNote" maxlength="280" placeholder="What was done?"></textarea></label><button class="btn" data-act="resolve" data-id="${esc(r.id)}">Mark resolved</button>`;
    else actions = `<p class="note">Resolved. Evidence and history are kept in the timeline.</p>`;
    return `
      <h2>${esc(r.title)}</h2>
      <p>${sev(r.severity)} ${st(r.status)}</p>
      <dl><dt>Case</dt><dd>${esc(r.id)}</dd><dt>Area</dt><dd>${esc(demo.area(r.areaId).name)} (provisional label)</dd><dt>Representative</dt><dd>${repChip(r.areaId, 28) || "-"}</dd><dt>Category</dt><dd>${esc(r.category)}</dd>
        <dt>Landmark</dt><dd>${esc(r.landmark || "-")}</dd><dt>Size</dt><dd>${esc(r.size)}</dd><dt>Reporter</dt><dd>${r.anonymous ? "Anonymous (identity never stored)" : "Contributor"}</dd>
        <dt>Evidence</dt><dd>${r.evidenceCount} item${r.evidenceCount === 1 ? "" : "s"}</dd><dt>Confirmations</dt><dd>${r.confirmations}</dd><dt>Confidence</dt><dd>${Core.confidence(r)} / 100 (evidence and confirmations)</dd>
        ${dept ? `<dt>Assigned to</dt><dd>${esc(dept.name)}</dd><dt>Priority</dt><dd>${esc(r.priority)}</dd>` : ""}</dl>
      <h3>Timeline</h3>
      <ol class="timeline">${r.timeline.map((t) => `<li><strong>${esc(label(t.status))}</strong> - ${esc(t.note)}<small>${esc(t.actor)} &middot; ${when(t.at)}</small></li>`).join("")}</ol>
      <div class="actions">${actions}<button class="btn sec" data-confirm="${esc(r.id)}">Confirm this issue (+1)</button></div>`;
  }

  function reportForm() {
    return `
      <form id="repForm" class="card" novalidate>
        <h2>Report an issue</h2>
        <p class="note">Your report is saved on this device.</p>
        <div class="row2">
          <label>Area<select name="areaId" required>${areaOpts("", "Choose an area")}</select></label>
          <label>Category<select name="category" required>${catOpts("", "Choose a category")}</select></label>
          <label>Severity<select name="severity">${sevOpts("medium")}</select></label>
          <label>Size<select name="size">${options(Core.SIZES.map((s) => ({ value: s, text: s })), "medium")}</select></label>
        </div>
        <label>Short title<input type="text" name="title" maxlength="80" placeholder="e.g. Blocked drain near the school"></label>
        <label>Landmark<input type="text" name="landmark" maxlength="80" placeholder="e.g. Opposite the community centre"></label>
        <label><input type="checkbox" name="hasPhoto"> Include an example evidence photo</label>
        <label><input type="checkbox" name="anonymous" checked> Submit anonymously</label>
        <p class="note">Emergencies: call 999 or 990. Sando Connect does not replace emergency services or guarantee municipal action.</p>
        <button class="btn" type="submit">Submit report</button>
        <div id="repMsg" role="status" aria-live="polite"></div>
      </form>`;
  }

  function repsView() {
    const m = demo.metrics({});
    const stat = (id) => m.areas.find((a) => a.areaId === id);
    const card = (r) => {
      const a = r.areaId ? stat(r.areaId) : null;
      return `<article class="card rep-card">${Reps.photo(r, 72, "big")}<div><h3>${esc(r.name)}</h3><p class="note">${esc(r.role)}${r.areaId ? ", " + esc(demo.area(r.areaId).name) : ", city-wide"}</p>` +
        (a ? `<p><strong>${a.open}</strong> open &middot; <strong>${a.highOpen}</strong> high/critical &middot; ${a.resolved} resolved</p><button type="button" class="btn sec" data-rep-area="${esc(r.areaId)}">View area reports</button> ` : `<p class="note">Aldermen serve the whole city, so no single area applies.</p>`) +
        `<a class="btn ghost" href="${esc(Reps.link(r))}" target="_blank" rel="noopener noreferrer">City profile</a></div></article>`;
    };
    return `<p class="note">Elected representatives of the San Fernando City Corporation, shown so each report area can be matched to the person who represents it. Counts reflect the records in this workspace.</p>
      <h2>District councillors</h2><div class="grid two">${Reps.all.filter((r) => r.areaId).map(card).join("")}</div>
      <h2 class="mt">Aldermen (city-wide)</h2><div class="grid two">${Reps.citywide.map(card).join("")}</div>
      <p class="note mt">Photographs are used with the founder's recorded clearance; the original photographer is not established and any photo is removed on request. <a href="${esc(Reps.creditsUrl)}" target="_blank" rel="noopener noreferrer">Photo credits and sources</a>.</p>`;
  }

  function briefView() {
    const b = demo.brief({ days: S.filters.days ? Number(S.filters.days) : 0 });
    return `<section class="card brief"><h2>${esc(b.title)}</h2><p class="note">Generated ${new Date(b.generatedAt).toLocaleString()}</p>
      <ul>${b.lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <h3>Open issues by representative</h3>${areaRepList(demo.metrics({ days: S.filters.days ? Number(S.filters.days) : 0 }).areas.slice().sort((a, b) => b.open - a.open))}
      <p><strong>Method:</strong> ${esc(b.method)}</p>
      <p class="note">Independent civic technology by FTN. Figures reflect records in this workspace.</p>
      <button class="btn" data-print>Print / save as PDF</button></section>`;
  }

  function render() {
    document.querySelectorAll(".tabs [role=tab]").forEach((t) => t.setAttribute("aria-selected", String(t.dataset.tab === S.tab)));
    main.innerHTML = ({ overview, map: mapView, reports: reportsView, reps: repsView, report: reportForm, brief: briefView }[S.tab])();
  }
  function go(tab, focus) { $("#demoNotice").textContent = ""; S.tab = tab; S.msg = null; render(); if (focus !== false) { main.focus({ preventScroll: true }); window.scrollTo({ top: 0 }); } }

  document.addEventListener("click", (e) => {
    const t = e.target.closest("[data-rep-area],[data-tab],[data-go],[data-priority-case],[data-id],[data-act],[data-confirm],[data-print],#resetBtn,#tourBtn");
    const dot = e.target.closest("circle[data-id]");
    if (dot) { S.selected = dot.dataset.id; render(); return; }
    if (!t) return;
    if (t.dataset.repArea) { S.filters.areaId = t.dataset.repArea; S.filters.category = S.filters.status = ""; S.selected = null; return go("reports"); }
    if (t.dataset.tab) return go(t.dataset.tab);
    if (t.dataset.go) return go(t.dataset.go);
    if (t.dataset.priorityCase) {
      S.selected = t.dataset.priorityCase;
      S.filters.areaId = S.filters.category = S.filters.status = "";
      go("reports");
      const heading = document.querySelector(".detail h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus();
      return;
    }
    if (t.id === "tourBtn") { const tour = $("#tour"); tour.hidden = !tour.hidden; t.setAttribute("aria-expanded", String(!tour.hidden)); return; }
    if (t.id === "resetBtn") { demo.reset(); S.selected = null; S.filters = { days: "", severity: "", areaId: "", category: "", status: "" }; S.mapOpenOnly = true; go("overview"); $("#demoNotice").textContent = "Activity reset."; return; }
    if (t.dataset.print !== undefined) return window.print();
    if (t.dataset.confirm) { const r = demo.confirm(t.dataset.confirm); S.msg = { ok: r.ok, text: r.ok ? "Confirmation added." : r.error }; return render(); }
    if (t.dataset.act) {
      const p = {};
      if (t.dataset.act === "assign") { p.departmentId = $("#actDept").value; p.priority = $("#actPrio").value; }
      if (t.dataset.act === "resolve") p.note = $("#actNote").value;
      const r = demo.transition(t.dataset.id, t.dataset.act, p);
      S.msg = { ok: r.ok, text: r.ok ? "Updated: " + label(r.report.status) + "." : r.error };
      return render();
    }
    if (t.dataset.id && t.classList.contains("row")) { S.selected = t.dataset.id; render(); }
  });
  document.addEventListener("keydown", (e) => { const dot = e.target.closest && e.target.closest("circle[data-id]"); if (dot && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); S.selected = dot.dataset.id; render(); } });
  document.addEventListener("change", (e) => {
    const f = e.target.dataset && e.target.dataset.f; if (f) { S.filters[f] = e.target.value; render(); }
    if (e.target.dataset && e.target.dataset.map) { S.mapOpenOnly = e.target.value === "1"; render(); }
  });
  document.addEventListener("submit", (e) => {
    if (e.target.id !== "repForm") return;
    e.preventDefault();
    const fd = new FormData(e.target);
    const r = demo.submit({ areaId: fd.get("areaId"), category: fd.get("category"), severity: fd.get("severity"), size: fd.get("size"), title: fd.get("title"), landmark: fd.get("landmark"), hasPhoto: fd.get("hasPhoto") === "on", anonymous: fd.get("anonymous") === "on" });
    const box = $("#repMsg");
    if (!r.ok) { box.innerHTML = `<p class="msg err">${esc(r.error)}</p>`; return; }
    S.selected = r.report.id;
    box.innerHTML = `<p class="msg ok">Report saved on this device. Case number <strong>${esc(r.report.id)}</strong>. Anonymous: ${r.report.anonymous ? "yes" : "no"}. You can follow it in Reports.</p><button type="button" class="btn sec" data-go="reports">Open it in Reports</button>`;
  });

  render();
})();
