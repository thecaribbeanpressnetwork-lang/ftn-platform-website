/* Sando Connect - Mayor's scenario (what-if) engine.
   Deterministic, rules-based arithmetic over the reports in the workspace. These are planning
   aids, not forecasts: every scenario states its assumptions and invents no new data.
   Scenario names follow the shared FTN scenario set (heavy-rain, infrastructure-push,
   community-cleanup, major-event, civic-engagement) used by the app's preview engine. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SandoScenarios = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const SEV = ["low", "medium", "high", "critical"];
  const isOpen = (r) => r.status !== "resolved";
  const urgent = (r) => r.severity === "high" || r.severity === "critical";
  const bump = (s) => SEV[Math.min(3, SEV.indexOf(s) + 1)];
  const byArea = (rs) => { const m = {}; rs.forEach((r) => { m[r.areaId] = (m[r.areaId] || 0) + 1; }); return m; };
  const rows = (m, nameOf) => Object.entries(m).sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ areaId: id, area: nameOf(id), n }));

  const SCENARIOS = Object.freeze([
    { id: "heavy-rain", label: "Heavy rain", blurb: "Which drainage, road and water problems become urgent first?" },
    { id: "infrastructure-push", label: "Infrastructure push", blurb: "How quickly could urgent cases clear at a chosen weekly capacity?", param: "capacity" },
    { id: "community-cleanup", label: "Community clean-up", blurb: "What would a sanitation and facilities sweep clear, and where?" },
    { id: "major-event", label: "Major event", blurb: "What should be fixed in one area before a public event?", param: "area" },
    { id: "civic-engagement", label: "Citizen confirmation", blurb: "Which widely confirmed reports still lack verification or assignment?", param: "threshold" }
  ]);

  function run(id, reports, p, nameOf) {
    p = p || {};
    const open = reports.filter(isOpen);
    if (id === "heavy-rain") {
      const wet = open.filter((r) => ["Drainage Issue", "Road Issue", "Water Supply"].includes(r.category));
      const escalated = wet.map((r) => ({ ...r, severity: bump(r.severity) }));
      const before = wet.filter(urgent).length, after = escalated.filter(urgent).length;
      const risk = rows(byArea(escalated.filter(urgent)), nameOf);
      return { id, headline: `${wet.length} open drainage, road and water cases would each rise one severity step; urgent cases ${before} to ${after}.`,
        metrics: [["Open rain-sensitive cases", wet.length], ["Urgent now", before], ["Urgent if each rises one step", after]],
        table: { head: ["Area", "Urgent cases in rain"], rows: risk.map((x) => [x.area, x.n]), areaIds: risk.map((x) => x.areaId) },
        assumptions: ["Rule: each open Drainage, Road and Water Supply case is treated as one severity step higher, capped at critical.", "No new reports are projected."] };
    }
    if (id === "infrastructure-push") {
      const cap = Math.max(1, Math.min(60, Number(p.capacity) || 8));
      const queue = open.slice().sort((a, b) => SEV.indexOf(b.severity) - SEV.indexOf(a.severity) || Date.parse(a.createdAt) - Date.parse(b.createdAt));
      const urg = queue.filter(urgent).length;
      const weeksUrgent = urg ? Math.ceil(urg / cap) : 0, weeksAll = queue.length ? Math.ceil(queue.length / cap) : 0;
      const total = reports.length, resolved = total - open.length;
      const after4 = Math.min(queue.length, cap * 4);
      const trail = [1, 2, 3, 4].map((w) => [`Week ${w}`, Math.min(queue.length, cap * w), Math.round(((resolved + Math.min(queue.length, cap * w)) / Math.max(1, total)) * 100) + "%"]);
      return { id, headline: `At ${cap} cases a week, the ${urg} urgent open cases clear in ${weeksUrgent} week${weeksUrgent === 1 ? "" : "s"} and all ${queue.length} open cases in ${weeksAll}.`,
        metrics: [["Weekly capacity (your assumption)", cap], ["Urgent open", urg], ["Resolved after 4 weeks", after4]],
        table: { head: ["Week", "Cases cleared (cumulative)", "Resolution rate"], rows: trail },
        assumptions: ["Capacity is an input, not a measured figure.", "Cases are cleared most severe first, then oldest first.", "No new reports arrive during the period."] };
    }
    if (id === "community-cleanup") {
      const sweep = open.filter((r) => ["Garbage / Illegal Dumping", "Noise Complaint", "Community Facility"].includes(r.category));
      const list = rows(byArea(sweep), nameOf);
      return { id, headline: `${sweep.length} open sanitation, noise and facility cases (${open.length ? Math.round((sweep.length / open.length) * 100) : 0}% of open cases) could be cleared in one coordinated sweep.`,
        metrics: [["Open sweep-eligible cases", sweep.length], ["Open cases overall", open.length], ["Open after sweep", open.length - sweep.length]],
        table: { head: ["Area", "Cases in sweep"], rows: list.map((x) => [x.area, x.n]), areaIds: list.map((x) => x.areaId) },
        assumptions: ["Sweep covers Garbage / Illegal Dumping, Noise Complaint and Community Facility cases.", "Every case in scope is assumed resolvable in the sweep."] };
    }
    if (id === "major-event") {
      const area = p.areaId || "pleasantville";
      const here = open.filter((r) => r.areaId === area);
      const must = here.filter((r) => urgent(r) || ["Public Safety", "Streetlight"].includes(r.category));
      const list = must.slice().sort((a, b) => SEV.indexOf(b.severity) - SEV.indexOf(a.severity));
      return { id, headline: `${nameOf(area)}: ${must.length} of ${here.length} open cases should be settled before a public event.`,
        metrics: [["Open in area", here.length], ["To settle before event", must.length], ["Can wait", here.length - must.length]],
        table: { head: ["Case", "Issue", "Severity"], rows: list.map((r) => [r.id, r.title, r.severity]), reportIds: list.map((r) => r.id) },
        assumptions: ["Event-critical = high or critical severity, or any Public Safety or Streetlight case.", "Crowd size and event type are not modelled."] };
    }
    if (id === "civic-engagement") {
      const thr = Math.max(1, Math.min(50, Number(p.threshold) || 5));
      const hot = open.filter((r) => (r.confirmations || 0) >= thr && ["reported", "verified"].includes(r.status)).sort((a, b) => b.confirmations - a.confirmations);
      return { id, headline: `${hot.length} open case${hot.length === 1 ? "" : "s"} with ${thr}+ citizen confirmations ${hot.length === 1 ? "has" : "have"} not been assigned yet.`,
        metrics: [["Confirmation threshold (your setting)", thr], ["Confirmed and unassigned", hot.length], ["Total confirmations on these", hot.reduce((s, r) => s + (r.confirmations || 0), 0)]],
        table: { head: ["Case", "Issue", "Confirmations", "Status"], rows: hot.map((r) => [r.id, r.title, r.confirmations, r.status.replace("-", " ")]), reportIds: hot.map((r) => r.id) },
        assumptions: ["Confirmations indicate shared concern, not verified fact.", "Counts are those recorded in this workspace."] };
    }
    return null;
  }
  return { SCENARIOS, run };
});
