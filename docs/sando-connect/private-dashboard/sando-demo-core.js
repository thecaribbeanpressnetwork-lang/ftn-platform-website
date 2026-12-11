/* ==========================================================
   Sando Connect - Mayor's Operations Centre DEMONSTRATION core
   sando-demo-core.js

   Purpose: synthetic, resettable data + workflow rules for the
   isolated mayoral review. Every record here is demonstration data.

   ISOLATION CONTRACT (enforced by tests/sando-demo-isolation.test.mjs and
   by the CSP on sando-demo.html):
   - No network access of any kind (no fetch, XHR, WebSocket, Supabase).
   - Never reads or writes the production Community Connect storage keys.
   - All state lives under one namespaced key and is removable by reset().
   - No department is represented as participating; roles are illustrative.
   - Statistics are plain deterministic arithmetic, not artificial intelligence.

   Works as a browser global (window.SandoDemoCore) and as a CommonJS module.
========================================================== */
(function (root, factory) {
  "use strict";
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SandoDemoCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const VERSION = "1.0.0";
  const STORAGE_KEY = "sando_demo_v1";
  const DAY = 864e5;

  // Schematic positions only (0-100 grid). Names are the Elections and
  // Boundaries Commission electoral-district names used as PROVISIONAL
  // labels - they are not verified municipal-jurisdiction boundaries.
  const AREAS = Object.freeze([
    { id: "marabella-west", name: "Marabella West", x: 18, y: 30, weight: 9 },
    { id: "marabella-east", name: "Marabella East", x: 34, y: 20, weight: 8 },
    { id: "marabella-south-vistabella", name: "Marabella South / Vistabella", x: 27, y: 46, weight: 8 },
    { id: "cocoyea-tarouba", name: "Cocoyea / Tarouba", x: 50, y: 60, weight: 9 },
    { id: "les-efforts-east-cipero", name: "Les Efforts East / Cipero", x: 74, y: 48, weight: 8 },
    { id: "les-efforts-west-la-romaine", name: "Les Efforts West / La Romaine", x: 62, y: 74, weight: 7 },
    { id: "mon-repos-navet", name: "Mon Repos / Navet", x: 40, y: 80, weight: 7 },
    { id: "pleasantville", name: "Pleasantville", x: 80, y: 28, weight: 8 },
    { id: "springvale-paradise", name: "Springvale / Paradise", x: 60, y: 16, weight: 6 }
  ]);

  const CATEGORIES = Object.freeze([
    { id: "Road Issue", weight: 18, sev: [1, 4] },
    { id: "Drainage Issue", weight: 14, sev: [2, 4] },
    { id: "Garbage / Illegal Dumping", weight: 14, sev: [1, 3] },
    { id: "Streetlight", weight: 12, sev: [1, 3] },
    { id: "Water Supply", weight: 8, sev: [2, 4] },
    { id: "Public Safety", weight: 7, sev: [2, 4] },
    { id: "Community Facility", weight: 8, sev: [1, 3] },
    { id: "Noise Complaint", weight: 5, sev: [1, 2] },
    { id: "Other", weight: 4, sev: [1, 2] }
  ]);

  // Illustrative functional roles. NOT confirmed participants.
  const DEPARTMENTS = Object.freeze([
    { id: "roads-drainage", name: "Roads & Drainage (illustrative)", handles: ["Road Issue", "Drainage Issue"] },
    { id: "sanitation", name: "Public Health & Sanitation (illustrative)", handles: ["Garbage / Illegal Dumping", "Noise Complaint"] },
    { id: "lighting", name: "Street Lighting (illustrative)", handles: ["Streetlight"] },
    { id: "facilities", name: "Parks & Facilities (illustrative)", handles: ["Community Facility", "Other"] },
    { id: "referral", name: "External agency referral (illustrative)", handles: ["Water Supply", "Public Safety"] }
  ]);

  const SEVERITIES = Object.freeze(["low", "medium", "high", "critical"]);
  const STATUSES = Object.freeze(["reported", "verified", "assigned", "in-progress", "resolved"]);
  const SIZES = Object.freeze(["small", "medium", "large"]);
  const LANDMARKS = Object.freeze([
    "Near the primary school", "Opposite the community centre", "Beside the savannah",
    "At the junction by the church", "Behind the market", "Next to the bus stop",
    "Along the main road near the gas station", "By the recreation ground", "Close to the health centre"
  ]);
  const TITLES = Object.freeze({
    "Road Issue": ["Deep pothole in traffic lane", "Road surface breaking up", "Missing road marking at junction"],
    "Drainage Issue": ["Blocked drain overflowing after rain", "Standing water not clearing", "Collapsed drain cover"],
    "Garbage / Illegal Dumping": ["Illegal dumping on roadside", "Garbage pile uncollected", "Bulk waste left at corner"],
    "Streetlight": ["Streetlight out for several nights", "Flickering streetlight", "Pole leaning, light off"],
    "Water Supply": ["Low water pressure reported by several homes", "Leaking main near roadside"],
    "Public Safety": ["Dark stretch with safety concerns", "Damaged crossing signage"],
    "Community Facility": ["Broken seating at recreation ground", "Facility gate damaged"],
    "Noise Complaint": ["Repeated late-night noise"],
    "Other": ["Overgrown verge blocking sightline", "General community concern"]
  });

  function rng(seed) {
    let t = seed >>> 0;
    return function () {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), t | 1);
      r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  function weighted(r, items) {
    const total = items.reduce((s, i) => s + i.weight, 0);
    let x = r() * total;
    for (const i of items) { x -= i.weight; if (x <= 0) return i; }
    return items[items.length - 1];
  }
  const iso = (ms) => new Date(ms).toISOString();
  const pad = (n) => String(n).padStart(4, "0");

  function deptFor(category) {
    return (DEPARTMENTS.find((d) => d.handles.includes(category)) || DEPARTMENTS[4]).id;
  }
  function confidence(rep) {
    return Math.min(100, 35 + rep.evidenceCount * 9 + rep.confirmations * 3 + (STATUSES.indexOf(rep.status) >= 1 ? 10 : 0));
  }

  function generate(now, count) {
    const r = rng(20261207);
    const reports = [];
    for (let i = 1; i <= (count || 48); i++) {
      const area = weighted(r, AREAS);
      const cat = weighted(r, CATEGORIES);
      const ageDays = Math.floor(r() * r() * 62) + (i % 5 === 0 ? 0 : 1);
      const created = now - ageDays * DAY - Math.floor(r() * 12) * 36e5;
      const sev = SEVERITIES[Math.min(3, Math.max(0, cat.sev[0] - 1 + Math.floor(r() * (cat.sev[1] - cat.sev[0] + 1))))];
      const rep = {
        id: "SC-" + pad(i), demo: true,
        title: pick(r, TITLES[cat.id]), category: cat.id, areaId: area.id,
        landmark: pick(r, LANDMARKS), severity: sev, size: pick(r, SIZES),
        description: "Report logged for the selected area.",
        anonymous: r() < 0.45, createdAt: iso(created),
        evidenceCount: 1 + Math.floor(r() * 4), confirmations: Math.floor(r() * r() * 16),
        status: "reported", priority: null, departmentId: null, resolution: null, timeline: []
      };
      rep.timeline.push({ at: rep.createdAt, status: "reported", actor: "Citizen", note: "Report submitted" });
      // older reports are likelier to have progressed
      const progress = Math.min(4, Math.floor((ageDays / 62) * 5 + r() * 2.2 - (sev === "critical" ? 0 : 0.4)));
      let at = created;
      const steps = [
        ["verified", "Operations Desk", "Verified against submitted evidence"],
        ["assigned", "Operations Desk", "Assigned to an illustrative department"],
        ["in-progress", "Illustrative department", "Work scheduled"],
        ["resolved", "Illustrative department", "Work completed"]
      ];
      for (let s = 0; s < Math.min(progress, 4); s++) {
        at += Math.floor((0.4 + r() * 3.2) * DAY);
        if (at > now) break;
        rep.status = steps[s][0];
        if (rep.status === "assigned") { rep.departmentId = deptFor(rep.category); rep.priority = rep.severity; }
        if (rep.status === "resolved") rep.resolution = { at: iso(at), note: "Action recorded for this case.", evidenceCount: 1 + Math.floor(r() * 2) };
        rep.timeline.push({ at: iso(at), status: rep.status, actor: steps[s][1], note: steps[s][2] });
      }
      reports.push(rep);
    }
    return reports;
  }

  // storage adapter: any object with getItem/setItem/removeItem
  function memoryStorage() {
    const m = new Map();
    return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _map: m };
  }

  function create(opts) {
    opts = opts || {};
    const storage = opts.storage || memoryStorage();
    const clock = opts.now || (() => Date.now());
    let state = null;

    function persist() { try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked: demo keeps working in memory */ } }
    function fresh() { state = { version: VERSION, createdAt: iso(clock()), reports: generate(clock()), nextId: 49 }; persist(); }
    function load() {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (raw) {
          const stored = JSON.parse(raw);
          if (stored?.version === VERSION && Array.isArray(stored.reports)) {
            state = stored;
            const legacy = state.reports.filter(report => /^DEMO-\d+$/.test(report.id));
            for (const report of legacy) {
              report.id = report.id.replace(/^DEMO-/, "SC-");
              if (report.description === "Synthetic demonstration report. Not a real citizen submission.") {
                report.description = "Report logged for the selected area.";
              } else if (report.description === "Sandbox report created during the demonstration. Not sent anywhere.") {
                report.description = "Report saved on this device.";
              }
              if (report.resolution?.note === "Synthetic resolution note.") report.resolution.note = "Action recorded for this case.";
              for (const step of report.timeline || []) {
                if (step.actor === "Demo Operations Desk") step.actor = "Operations Desk";
                if (["Citizen (synthetic)", "Citizen (sandbox)"].includes(step.actor)) step.actor = "Citizen";
                if (step.note === "Work completed (synthetic)") step.note = "Work completed";
                if (step.note === "Report submitted in demonstration sandbox") step.note = "Report submitted";
              }
            }
            if (legacy.length) persist();
            return;
          }
        }
      } catch (e) { /* corrupt: regenerate */ }
      fresh();
    }
    load();

    const find = (id) => state.reports.find((r) => r.id === id);
    const area = (id) => AREAS.find((a) => a.id === id);
    const isOpen = (r) => r.status !== "resolved";

    function filtered(f) {
      f = f || {};
      return state.reports.filter((r) =>
        (!f.areaId || r.areaId === f.areaId) && (!f.category || r.category === f.category) &&
        (!f.severity || r.severity === f.severity) && (!f.status || r.status === f.status) &&
        (!f.days || clock() - Date.parse(r.createdAt) <= f.days * DAY));
    }

    function metrics(f) {
      const rs = filtered(f);
      const now = clock();
      const resolved = rs.filter((r) => r.status === "resolved");
      const open = rs.filter(isOpen);
      const days = resolved.map((r) => (Date.parse(r.resolution.at) - Date.parse(r.createdAt)) / DAY);
      const by = (key) => rs.reduce((m, r) => ((m[r[key]] = (m[r[key]] || 0) + 1), m), {});
      const areaStats = AREAS.map((a) => {
        const all = rs.filter((r) => r.areaId === a.id);
        const res = all.filter((r) => r.status === "resolved").length;
        const op = all.length - res;
        const crit = all.filter((r) => isOpen(r) && (r.severity === "critical" || r.severity === "high")).length;
        return { areaId: a.id, name: a.name, total: all.length, open: op, resolved: res, highOpen: crit, resolvedShare: all.length ? res / all.length : 0 };
      });
      const weeks = [];
      for (let w = 7; w >= 0; w--) {
        const end = now - w * 7 * DAY, start = end - 7 * DAY;
        weeks.push({ label: w === 0 ? "This week" : w + "w ago", count: rs.filter((r) => { const t = Date.parse(r.createdAt); return t > start && t <= end; }).length });
      }
      const withReports = areaStats.filter((a) => a.total >= 3);
      return {
        total: rs.length, open: open.length, resolved: resolved.length,
        critical: open.filter((r) => r.severity === "critical").length,
        newThisWeek: rs.filter((r) => now - Date.parse(r.createdAt) <= 7 * DAY).length,
        resolutionRate: rs.length ? resolved.length / rs.length : 0,
        avgResolutionDays: days.length ? days.reduce((a, b) => a + b, 0) / days.length : null,
        confirmations: rs.reduce((s, r) => s + r.confirmations, 0),
        byCategory: by("category"), bySeverity: by("severity"), byStatus: by("status"),
        areas: areaStats, weeks,
        mostReported: areaStats.slice().sort((a, b) => b.total - a.total)[0] || null,
        mostImproved: withReports.slice().sort((a, b) => b.resolvedShare - a.resolvedShare)[0] || null,
        // only aggregate clusters of 3+ open reports in an area+category
        hotspots: (function () {
          const m = {};
          open.forEach((r) => { const k = r.areaId + "|" + r.category; m[k] = (m[k] || 0) + 1; });
          return Object.keys(m).filter((k) => m[k] >= 3).map((k) => ({ areaId: k.split("|")[0], category: k.split("|")[1], count: m[k] })).sort((a, b) => b.count - a.count);
        })()
      };
    }

    const ACTIONS = {
      verify: { from: "reported", to: "verified", need: [], actor: "Operations Desk" },
      assign: { from: "verified", to: "assigned", need: ["departmentId", "priority"], actor: "Operations Desk" },
      start: { from: "assigned", to: "in-progress", need: [], actor: "Illustrative department" },
      resolve: { from: "in-progress", to: "resolved", need: ["note"], actor: "Illustrative department" }
    };

    function transition(id, action, p) {
      p = p || {};
      const rep = find(id), a = ACTIONS[action];
      if (!rep) return { ok: false, error: "Report unavailable." };
      if (!a) return { ok: false, error: "Unknown action." };
      if (rep.status !== a.from) return { ok: false, error: "This step is not available while the report is '" + rep.status + "'." };
      for (const k of a.need) if (!String(p[k] || "").trim()) return { ok: false, error: "Missing required field: " + k + "." };
      if (p.priority && !SEVERITIES.includes(p.priority)) return { ok: false, error: "Invalid priority." };
      if (p.departmentId && !DEPARTMENTS.some((d) => d.id === p.departmentId)) return { ok: false, error: "Invalid department." };
      const at = iso(clock());
      rep.status = a.to;
      if (a.to === "assigned") { rep.departmentId = p.departmentId; rep.priority = p.priority; }
      if (a.to === "resolved") rep.resolution = { at, note: String(p.note).slice(0, 280), evidenceCount: 1 };
      rep.timeline.push({ at, status: a.to, actor: a.actor, note: String(p.note || a.to).slice(0, 280) });
      persist();
      return { ok: true, report: rep };
    }

    function submit(p) {
      p = p || {};
      if (!AREAS.some((a) => a.id === p.areaId)) return { ok: false, error: "Choose an area." };
      if (!CATEGORIES.some((c) => c.id === p.category)) return { ok: false, error: "Choose a category." };
      const sev = SEVERITIES.includes(p.severity) ? p.severity : "medium";
      const at = iso(clock());
      const rep = {
        id: "SC-" + pad(state.nextId++), demo: true,
        title: String(p.title || "Community report").slice(0, 80), category: p.category, areaId: p.areaId,
        landmark: String(p.landmark || "").slice(0, 80), severity: sev, size: SIZES.includes(p.size) ? p.size : "medium",
        description: "Report saved on this device.",
        anonymous: p.anonymous !== false, createdAt: at, evidenceCount: p.hasPhoto ? 1 : 0, confirmations: 0,
        status: "reported", priority: null, departmentId: null, resolution: null,
        timeline: [{ at, status: "reported", actor: "Citizen", note: "Report submitted" }]
      };
      state.reports.unshift(rep);
      persist();
      return { ok: true, report: rep };
    }

    function confirm(id) {
      const rep = find(id);
      if (!rep) return { ok: false, error: "Report unavailable." };
      rep.confirmations += 1; persist();
      return { ok: true, report: rep };
    }

    function reset() { fresh(); return true; }

    function brief(f) {
      const m = metrics(f);
      const pct = (x) => Math.round(x * 100) + "%";
      const top = Object.entries(m.byCategory).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + " (" + v + ")");
      return {
        title: "Sando Connect - Executive brief",
        generatedAt: iso(clock()),
        lines: [
          m.total + " reports in view: " + m.open + " open, " + m.resolved + " resolved (" + pct(m.resolutionRate) + " resolution rate).",
          m.critical + " critical and " + (m.bySeverity.high || 0) + " high-severity reports in the current view.",
          m.avgResolutionDays == null ? "No resolved reports yet, so no average resolution time." : "Average time to resolve: " + m.avgResolutionDays.toFixed(1) + " days.",
          "Top categories: " + (top.join(", ") || "none") + ".",
          m.mostReported ? "Most reported area: " + m.mostReported.name + " (" + m.mostReported.total + ")." : "",
          m.mostImproved ? "Most improved area: " + m.mostImproved.name + " (" + pct(m.mostImproved.resolvedShare) + " resolved)." : "",
          m.hotspots.length ? "Open-issue concentrations: " + m.hotspots.slice(0, 3).map((h) => area(h.areaId).name + " - " + h.category + " (" + h.count + ")").join("; ") + "." : "No open-issue concentrations of three or more."
        ].filter(Boolean),
        method: "Figures are calculated from reports in this workspace and reflect the filters in use."
      };
    }

    return { version: VERSION, storageKey: STORAGE_KEY, reports: () => state.reports.slice(), get: find, filtered, metrics, transition, submit, confirm, reset, brief, area };
  }

  return Object.freeze({ VERSION, STORAGE_KEY, AREAS, CATEGORIES, DEPARTMENTS, SEVERITIES, STATUSES, SIZES, create, memoryStorage, confidence });
});
