/* Sando Connect - Mayor's action list.
   Turns selected reports into per-councillor briefs with a SUGGESTED responsible body.
   Suggestions only: the Mayor confirms the body before anything is sent. Nothing is sent by this
   software; the email option opens the Mayor's own mail client with a draft.
   Agencies and links are the ones already published on the City review site's "Report an issue"
   page (WASA, T&TEC, Highways Division, EMA, ODPM). No reporter name or contact is ever included. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SandoActions = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const AGENCIES = Object.freeze({
    cityhall: { id: "cityhall", name: "San Fernando City Corporation (City Hall)", url: "https://ftnplatform.org/sando/contact.html" },
    wasa: { id: "wasa", name: "WASA", url: "https://www.wasa.gov.tt/WASA_contactus.html" },
    ttec: { id: "ttec", name: "T&TEC", url: "https://ttec.co.tt/contact-us/" },
    highways: { id: "highways", name: "Highways Division, Ministry of Works and Transport", url: "https://www.mowt.gov.tt/Divisions/Highways-Division/Customer-Care-Centre" },
    ema: { id: "ema", name: "Environmental Management Authority (EMA)", url: "https://www.ema.co.tt/our-environment/make-a-complaint/" },
    odpm: { id: "odpm", name: "Official emergency contacts (ODPM)", url: "https://odpm.gov.tt/emergency_contacts-2/" }
  });
  // category -> [primary, alternate|null, why]
  const ROUTES = Object.freeze({
    "Road Issue": ["cityhall", "highways", "Municipal roads are City Hall's; use the Highways Division if it is a national road."],
    "Drainage Issue": ["cityhall", "highways", "Municipal drains are City Hall's; escalate to the Highways Division where a national road or watercourse is involved."],
    "Garbage / Illegal Dumping": ["cityhall", "ema", "Collection is City Hall's; EMA guidance applies to eligible environmental complaints."],
    "Streetlight": ["ttec", "cityhall", "T&TEC handles streetlight and outage reports; City Hall can follow up."],
    "Water Supply": ["wasa", null, "Water service and burst mains go to WASA."],
    "Public Safety": ["cityhall", "odpm", "If anyone is in immediate danger use the official emergency contacts (999 or 990)."],
    "Community Facility": ["cityhall", null, "City-managed facility."],
    "Noise Complaint": ["cityhall", "ema", "City Hall first; EMA guidance may apply to eligible environmental noise."],
    "Other": ["cityhall", null, "No specific agency identified; City Hall to triage."]
  });
  const SEV_RANK = { low: 0, medium: 1, high: 2, critical: 3 };

  function suggestAgency(category) {
    const r = ROUTES[category] || ROUTES.Other;
    return { primary: AGENCIES[r[0]], alternate: r[1] ? AGENCIES[r[1]] : null, why: r[2] };
  }
  const ageDays = (report, now) => Math.max(0, Math.floor(((now || Date.now()) - Date.parse(report.createdAt)) / 864e5));

  // reports: selected report objects. areaOf/repOf: lookups supplied by the UI.
  function buildGroups(reports, areaOf, repOf, now) {
    const groups = new Map();
    for (const r of reports) {
      const rep = repOf(r.areaId);
      const key = rep ? rep.slug : "unassigned";
      if (!groups.has(key)) groups.set(key, { key, rep: rep || null, items: [] });
      const route = suggestAgency(r.category);
      groups.get(key).items.push({
        id: r.id, title: r.title, category: r.category, severity: r.severity, status: r.status,
        area: areaOf(r.areaId).name, landmark: r.landmark || "", ageDays: ageDays(r, now),
        confirmations: r.confirmations || 0, evidenceCount: r.evidenceCount || 0,
        agency: route.primary, alternate: route.alternate, why: route.why
      });
    }
    const out = [...groups.values()];
    for (const g of out) g.items.sort((a, b) => SEV_RANK[b.severity] - SEV_RANK[a.severity] || b.ageDays - a.ageDays);
    return out.sort((a, b) => b.items.length - a.items.length);
  }

  function composeText(group, note, coverNote, now) {
    const d = new Date(now || Date.now()).toLocaleDateString("en-TT", { day: "numeric", month: "long", year: "numeric" });
    const who = group.rep ? `${group.rep.name} (${group.rep.role})` : "Councillor";
    const lines = [`Action list for ${who}`, `Prepared ${d} from Sando Connect (independent review version; figures reflect records in this workspace).`, ""];
    if (coverNote) lines.push(String(coverNote).trim(), "");
    if (note) lines.push("Note from the Mayor: " + String(note).trim(), "");
    group.items.forEach((it, i) => {
      lines.push(`${i + 1}. ${it.title} [${it.severity}, ${it.status.replace("-", " ")}]`);
      lines.push(`   Case ${it.id} - ${it.area}${it.landmark ? " - " + it.landmark : ""}`);
      lines.push(`   Open ${it.ageDays} day${it.ageDays === 1 ? "" : "s"}; ${it.confirmations} citizen confirmation${it.confirmations === 1 ? "" : "s"}; ${it.evidenceCount} evidence item${it.evidenceCount === 1 ? "" : "s"}.`);
      lines.push(`   Suggested: ${it.agency.name}${it.alternate ? " (or " + it.alternate.name + ")" : ""}. ${it.why}`);
      lines.push(`   Contact page: ${it.agency.url}`);
    });
    lines.push("", "Suggested agencies are guidance to confirm before referral. Reporter identities are not included. Emergencies: 999 or 990.");
    return lines.join("\n");
  }

  function mailtoFor(group, text, now) {
    const who = group.rep ? group.rep.short : "Councillor";
    const subject = `Action list - ${who} - ${new Date(now || Date.now()).toLocaleDateString("en-TT", { day: "numeric", month: "short", year: "numeric" })}`;
    let body = text;
    // mail clients truncate very long links; keep the draft usable and say so
    if (encodeURIComponent(body).length > 1800) body = body.slice(0, 1200) + "\n\n[Draft shortened: paste the full list copied from Sando Connect.]";
    return "mailto:?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
  }

  return { AGENCIES, ROUTES, suggestAgency, buildGroups, composeText, mailtoFor, ageDays };
});
