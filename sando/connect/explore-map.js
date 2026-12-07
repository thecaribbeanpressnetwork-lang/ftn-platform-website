/* ==========================================================
   FTN Platform — Sando Connect
   explore-map.js
   Version: 1.0.0 Explore Communities Map

   Purpose:
   - Adds a Map view alongside the existing List view on the Explore
     Communities / Community Reports screen (#feedSection), so a citizen
     can see at a glance what's being reported across Trinidad and Tobago,
     not just scroll a text list.
   - Reuses the app's existing Leaflet setup (assets/vendor/leaflet,
     already vendored locally for reports.js's location picker) rather
     than adding a second mapping library -- one map engine for the whole
     app, no new vendor lock-in.
   - Reads reports from window.FTNDashboard's already-computed, already-
     filtered state (getDashboardState().filteredReports) -- this file
     never re-implements period filtering or search, it only plots
     whatever dashboard.js has already decided is "currently visible."
   - List remains the default view; Map is purely additive. Nothing here
     changes report storage, sync, or the list rendering path.

   Browser Global:
   - window.FTNExploreMap
========================================================== */

"use strict";

(function () {
  const Dashboard = window.FTNDashboard || {};

  const VERSION = "1.0.0-explore-map";
  // San Fernando -- the app's actual coverage area (the seeded communities
  // in demo-engine.js/reports.js are all South Trinidad) -- not a literal
  // island-wide centroid, which lands in sparsely-populated North Coast
  // forest, unhelpful as the fallback view for a zero-result search.
  const TRINIDAD_CENTER = { lat: 10.2820, lon: -61.4573 };
  const DEFAULT_ZOOM = 11;

  // Same category list as config.js's REPORTS_CONFIG.categories, mapped to
  // visually distinct colors from the existing brand palette (red/dark/
  // blue family plus a few clearly-separable accents) -- purely a reading
  // aid on the map, category text itself is unchanged everywhere else.
  const CATEGORY_COLORS = {
    "Road Issue": "#e10613",
    "Drainage Issue": "#2f8fd6",
    "Garbage / Illegal Dumping": "#8a5a2f",
    "Streetlight": "#f4c430",
    "Water Supply": "#1fb6b6",
    "Public Safety": "#c62828",
    "Community Facility": "#8e44ad",
    "Noise Complaint": "#e67e22",
    "Community Suggestion": "#43a047",
    "Community Appreciation": "#e91e8c",
    "Other": "#8a93a3"
  };
  const DEFAULT_COLOR = "#8a93a3";

  const STATE = {
    initialized: false,
    view: "list",
    map: null,
    markerLayer: null,
    els: {}
  };

  function init() {
    if (STATE.initialized) return api;

    cacheElements();
    bindToggle();
    bindRefreshEvents();

    STATE.initialized = true;
    return api;
  }

  function cacheElements() {
    STATE.els = {
      listBtn: document.getElementById("reportsViewListBtn"),
      mapBtn: document.getElementById("reportsViewMapBtn"),
      mapWrap: document.getElementById("reportsMapWrap"),
      mapEl: document.getElementById("reportsMap"),
      mapEmpty: document.getElementById("reportsMapEmpty"),
      legend: document.getElementById("reportsMapLegend"),
      list: document.getElementById("reportsList")
    };
  }

  function bindToggle() {
    const { listBtn, mapBtn } = STATE.els;
    if (listBtn && listBtn.dataset.ftnMapToggleBound !== "true") {
      listBtn.dataset.ftnMapToggleBound = "true";
      listBtn.addEventListener("click", () => setView("list"));
    }
    if (mapBtn && mapBtn.dataset.ftnMapToggleBound !== "true") {
      mapBtn.dataset.ftnMapToggleBound = "true";
      mapBtn.addEventListener("click", () => setView("map"));
    }
  }

  // Only re-render markers when the map view is actually visible -- a
  // citizen who never taps "Map" never pays for Leaflet marker churn on
  // every dashboard refresh.
  function bindRefreshEvents() {
    ["dashboard:refreshed", "dashboard:periodChanged", "dashboard:searchChanged"].forEach((name) => {
      document.addEventListener(name, () => {
        if (STATE.view === "map") renderMarkers();
      });
    });
  }

  function setView(view) {
    STATE.view = view === "map" ? "map" : "list";

    STATE.els.listBtn?.classList.toggle("is-active", STATE.view === "list");
    STATE.els.mapBtn?.classList.toggle("is-active", STATE.view === "map");
    STATE.els.listBtn?.setAttribute("aria-pressed", String(STATE.view === "list"));
    STATE.els.mapBtn?.setAttribute("aria-pressed", String(STATE.view === "map"));

    if (STATE.els.list) STATE.els.list.hidden = STATE.view === "map";
    if (STATE.els.mapWrap) STATE.els.mapWrap.hidden = STATE.view !== "map";

    if (STATE.view === "map") {
      ensureMap();
      // Leaflet can't size a map correctly while its container was
      // display:none -- invalidateSize() after unhiding fixes the classic
      // "grey tiles until you resize the window" bug.
      window.requestAnimationFrame(() => {
        STATE.map?.invalidateSize();
        renderMarkers();
      });
    }
  }

  function ensureMap() {
    if (STATE.map || !STATE.els.mapEl || typeof window.L === "undefined") return;

    STATE.map = window.L.map(STATE.els.mapEl, {
      center: [TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon],
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true
    });

    window.L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(STATE.map);

    STATE.markerLayer = window.L.layerGroup().addTo(STATE.map);
  }

  // Applies the same search filter the List view uses (dashboard.js's own
  // matchesSearch(), reused rather than re-implemented) on top of the
  // already period-filtered set -- previously Map showed every pin for
  // the period regardless of an active search, silently disagreeing with
  // a List view narrowed by the same search box.
  function getReports() {
    const state = safeCall(Dashboard.getDashboardState);
    const reports = Array.isArray(state?.filteredReports) ? state.filteredReports : [];
    const query = String(state?.searchQuery || "").trim();

    if (!query || typeof Dashboard.matchesSearch !== "function") return reports;
    return reports.filter((report) => Dashboard.matchesSearch(report, query));
  }

  function renderMarkers() {
    if (!STATE.map || !STATE.markerLayer) return;

    STATE.markerLayer.clearLayers();

    const reports = getReports();
    const withLocation = reports.filter((report) => hasValidLocation(report));

    if (STATE.els.mapEmpty) STATE.els.mapEmpty.hidden = withLocation.length > 0;

    const seenCategories = new Set();

    withLocation.forEach((report) => {
      const category = report.category || report.issueType || "Other";
      const color = CATEGORY_COLORS[category] || DEFAULT_COLOR;
      seenCategories.add(category);

      const marker = window.L.circleMarker([Number(report.latitude), Number(report.longitude)], {
        radius: 9,
        color: "#0a0a0c",
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.9
      });

      marker.bindPopup(buildPopupHtml(report, category));
      marker.on("popupopen", (event) => bindPopupActions(event.popup, report));
      marker.addTo(STATE.markerLayer);
    });

    renderLegend(seenCategories);

    if (withLocation.length) {
      const bounds = window.L.latLngBounds(withLocation.map((r) => [Number(r.latitude), Number(r.longitude)]));
      STATE.map.fitBounds(bounds.pad(0.2), { maxZoom: 14 });
    } else {
      STATE.map.setView([TRINIDAD_CENTER.lat, TRINIDAD_CENTER.lon], DEFAULT_ZOOM);
    }
  }

  function hasValidLocation(report) {
    const lat = Number(report.latitude);
    const lon = Number(report.longitude);
    return Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0);
  }

  function buildPopupHtml(report, category) {
    const status = String(report.lifecycleStatus || report.status || "reported").replace(/-/g, " ");
    return `
      <div class="reports-map-popup">
        <p class="reports-map-popup__category">${escapeHtml(category)}</p>
        <h4>${escapeHtml(report.title || category)}</h4>
        <p>${escapeHtml(report.community || "Unspecified community")}</p>
        <p class="reports-map-popup__status">${escapeHtml(titleCase(status))}</p>
        <button type="button" class="secondary small" data-map-view-in-list="${escapeHtml(report.caseNumber || report.case_number || "")}">View in List</button>
      </div>
    `;
  }

  function bindPopupActions(popup, report) {
    const container = popup.getElement?.();
    const button = container?.querySelector("[data-map-view-in-list]");
    if (!button) return;
    button.addEventListener("click", () => viewInList(report.caseNumber || report.case_number));
  }

  function viewInList(caseNumber) {
    if (!caseNumber) return;
    setView("list");

    window.requestAnimationFrame(() => {
      const card = STATE.els.list?.querySelector(`[data-case-number="${cssEscape(caseNumber)}"]`);
      if (!card) return;
      card.scrollIntoView({ behavior: "smooth", block: "center" });
      card.classList.add("is-map-highlighted");
      window.setTimeout(() => card.classList.remove("is-map-highlighted"), 2000);
    });
  }

  function renderLegend(categories) {
    const target = STATE.els.legend;
    if (!target) return;

    const entries = Array.from(categories).sort();
    if (!entries.length) {
      target.innerHTML = "";
      return;
    }

    target.innerHTML = entries.map((category) => `
      <span class="reports-map-legend__item">
        <span class="reports-map-legend__swatch" style="background:${escapeHtml(CATEGORY_COLORS[category] || DEFAULT_COLOR)}"></span>
        ${escapeHtml(category)}
      </span>
    `).join("");
  }

  /* ========================================================
     HELPERS
  ======================================================== */

  function safeCall(fn, ...args) {
    try {
      return typeof fn === "function" ? fn(...args) : undefined;
    } catch (error) {
      console.warn("[FTN Explore Map] call failed.", error);
      return undefined;
    }
  }

  function titleCase(value) {
    return String(value || "").replace(/\b\w/g, (char) => char.toUpperCase());
  }

  function cssEscape(value) {
    return window.CSS?.escape ? window.CSS.escape(String(value)) : String(value).replace(/["\\]/g, "\\$&");
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  const api = Object.freeze({
    VERSION,
    init,
    setView,
    renderMarkers
  });

  window.FTNExploreMap = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
