/*
  FTN Platform | Sando Connect
  demo-engine.js

  Purpose:
  Single, centralized source of truth for Preview Mode demonstration data.
  Simulates a believable small city: each community has its own character
  (downtown / residential / industrial / mixed-use), report categories
  shift with time of day, and a handful of scripted "relationships"
  (rainfall -> drainage -> road damage, cleanup -> appreciation, illegal
  dumping hotspots) create believable causal patterns rather than pure
  noise. Generation is seeded and deterministic, cached (module state +
  localStorage) so it does not regenerate on every page load, and also
  owns the lightweight Preview Mode live-simulation layer (occasional
  simulated activity while Preview Mode is active).

  This file does not touch Supabase or real report storage. Everything it
  produces is explicitly flagged as demonstration data (demo: true).

  Browser Global:
  window.FTNDemoEngine
*/

(function () {
  "use strict";

  const DEMO_ENGINE_VERSION = "3.0.0";
  const DATASET_KEY = "ftn_demo_dataset_v3";
  const DATASET_SIZE = 200;
  const SIMULATION_INTERVAL_MS = 45000;

  const STATE = {
    dataset: null,
    scenarioId: "normal",
    simulationTimer: null,
    simulationListeners: new Set()
  };

  /* ========================================================
     01. SCENARIOS
  ======================================================== */

  const SCENARIOS = {
    normal: {
      id: "normal",
      label: "Normal Week",
      description: "Balanced civic reporting across roads, drainage, lighting, sanitation, water, and community appreciation.",
      weights: {
        "Road Issue": 17,
        "Drainage Issue": 12,
        "Streetlight": 10,
        "Garbage / Illegal Dumping": 12,
        "Water Supply": 8,
        "Public Safety": 12,
        "Community Facility": 6,
        "Noise Complaint": 6,
        "Community Suggestion": 5,
        "Community Appreciation": 9,
        "Other": 3
      }
    },
    rain: {
      id: "rain",
      label: "Heavy Rain",
      description: "Rain-driven increase in drainage, flooding, road surface, and traffic hazard reports.",
      weights: {
        "Drainage Issue": 27,
        "Road Issue": 19,
        "Public Safety": 15,
        "Garbage / Illegal Dumping": 8,
        "Water Supply": 8,
        "Streetlight": 6,
        "Community Facility": 5,
        "Noise Complaint": 3,
        "Community Suggestion": 3,
        "Community Appreciation": 4,
        "Other": 2
      }
    },
    cleanup: {
      id: "cleanup",
      label: "Community Cleanup",
      description: "Higher positive reporting, sanitation follow-up, and community pride activity.",
      weights: {
        "Community Appreciation": 24,
        "Garbage / Illegal Dumping": 19,
        "Public Safety": 8,
        "Road Issue": 9,
        "Drainage Issue": 7,
        "Streetlight": 7,
        "Community Facility": 8,
        "Noise Complaint": 4,
        "Community Suggestion": 8,
        "Water Supply": 4,
        "Other": 2
      }
    },
    infrastructure: {
      id: "infrastructure",
      label: "Infrastructure Push",
      description: "Road, lighting, drainage, and water reports dominate agency priorities.",
      weights: {
        "Road Issue": 23,
        "Streetlight": 15,
        "Drainage Issue": 15,
        "Water Supply": 12,
        "Public Safety": 9,
        "Garbage / Illegal Dumping": 7,
        "Community Facility": 8,
        "Noise Complaint": 3,
        "Community Suggestion": 4,
        "Community Appreciation": 3,
        "Other": 1
      }
    },
    event: {
      id: "event",
      label: "Major Event",
      description: "Public movement, parking, safety, positive stories, and cleanup needs increase around event locations.",
      weights: {
        "Public Safety": 22,
        "Garbage / Illegal Dumping": 14,
        "Community Appreciation": 13,
        "Streetlight": 9,
        "Road Issue": 9,
        "Noise Complaint": 10,
        "Drainage Issue": 6,
        "Water Supply": 5,
        "Community Facility": 6,
        "Community Suggestion": 4,
        "Other": 2
      }
    },
    engagement: {
      id: "engagement",
      label: "Civic Engagement",
      description: "Higher resident participation, more confirmations, and stronger evidence quality.",
      weights: {
        "Community Appreciation": 17,
        "Road Issue": 14,
        "Garbage / Illegal Dumping": 12,
        "Streetlight": 11,
        "Drainage Issue": 10,
        "Public Safety": 10,
        "Community Facility": 7,
        "Noise Complaint": 5,
        "Community Suggestion": 9,
        "Water Supply": 4,
        "Other": 1
      },
      engagementBoost: true
    }
  };

  /* ========================================================
     02. COMMUNITIES (South & Central Trinidad)
     Each community has a "profile" — a believable character that
     biases which report categories are common there, so the dataset
     reads as a real small city rather than uniform random noise.
  ======================================================== */

  const COMMUNITIES = [
    { name: "San Fernando", profile: "downtown", weight: 15, lat: 10.2820, lng: -61.4573, landmarks: ["City Hall", "High Street", "Harris Promenade", "Library Corner", "King's Wharf", "Skinner Park"] },
    { name: "Cocoyea", profile: "residential", weight: 9, lat: 10.2751, lng: -61.4634, landmarks: ["Cocoyea Main Road", "Simpson Browne Terrace", "Cocoyea Village Council Area", "CNG Station Queue"] },
    { name: "Mon Repos", profile: "residential", weight: 9, lat: 10.2971, lng: -61.4432, landmarks: ["Mon Repos Main Road", "Navet Road Junction", "Community Grounds", "Mon Repos Recreation Ground"] },
    { name: "Pleasantville", profile: "residential", weight: 9, lat: 10.2706, lng: -61.4452, landmarks: ["Pleasantville Circular", "Pleasantville Community Centre", "Panco Lane", "School Crossing"] },
    { name: "Marabella", profile: "mixed", weight: 10, lat: 10.3071, lng: -61.4441, landmarks: ["Marabella Roundabout", "Market Street", "Union Road Junction", "Southern Main Road"] },
    { name: "Vistabella", profile: "residential", weight: 8, lat: 10.2895, lng: -61.4601, landmarks: ["Vistabella Main Road", "Cypress Road", "Vistabella Community Centre", "School Zone"] },
    { name: "Gulf View", profile: "mixed", weight: 7, lat: 10.3148, lng: -61.4352, landmarks: ["Gulf View Link Road", "Shopping Plaza", "Residential Entrance", "Traffic Lights"] },
    { name: "Palmiste", profile: "residential", weight: 7, lat: 10.3182, lng: -61.4618, landmarks: ["Palmiste Park", "Palmiste Boulevard", "Residential Loop", "Main Entrance"] },
    { name: "South Oropouche", profile: "industrial", weight: 8, lat: 10.2213, lng: -61.4781, landmarks: ["Southern Main Road", "Oropouche Junction", "Community Centre", "Fishing Depot Road"] },
    { name: "Claxton Bay", profile: "industrial", weight: 6, lat: 10.3281, lng: -61.4092, landmarks: ["Claxton Bay Main Road", "Freeport Junction", "Church Street", "Petrotrin Access Road"] },
    { name: "Gasparillo", profile: "industrial", weight: 6, lat: 10.2591, lng: -61.4083, landmarks: ["Gasparillo Main Road", "Techier Village", "Community Centre", "Market Square"] },
    { name: "Princes Town", profile: "mixed", weight: 6, lat: 10.2711, lng: -61.3831, landmarks: ["Princes Town Main Road", "Naparima-Mayaro Road", "Court House Corner", "Market Square"] }
  ];

  // Category weight multipliers per community profile (>1 boosts, <1 suppresses).
  const PROFILE_WEIGHTS = {
    downtown: {
      "Road Issue": 1.6, "Public Safety": 1.5, "Noise Complaint": 1.6,
      "Streetlight": 0.8, "Water Supply": 0.7, "Garbage / Illegal Dumping": 0.9,
      "Drainage Issue": 0.9, "Community Facility": 0.9, "Community Suggestion": 0.9,
      "Community Appreciation": 0.8, "Other": 1
    },
    residential: {
      "Streetlight": 1.6, "Water Supply": 1.5, "Noise Complaint": 1.3,
      "Road Issue": 0.9, "Public Safety": 0.8, "Garbage / Illegal Dumping": 0.9,
      "Drainage Issue": 1, "Community Facility": 1, "Community Suggestion": 1.1,
      "Community Appreciation": 1.2, "Other": 1
    },
    industrial: {
      "Road Issue": 1.6, "Garbage / Illegal Dumping": 1.7, "Public Safety": 1.4,
      "Streetlight": 0.8, "Water Supply": 0.9, "Noise Complaint": 1.1,
      "Drainage Issue": 1.1, "Community Facility": 0.7, "Community Suggestion": 0.6,
      "Community Appreciation": 0.6, "Other": 1
    },
    mixed: {
      "Community Appreciation": 1.6, "Community Suggestion": 1.6, "Community Facility": 1.4,
      "Road Issue": 1, "Garbage / Illegal Dumping": 1, "Public Safety": 0.9,
      "Streetlight": 0.9, "Water Supply": 0.9, "Drainage Issue": 0.9,
      "Noise Complaint": 0.9, "Other": 1
    }
  };

  // Category weight multipliers per time of day — the "living city" layer.
  const TIME_OF_DAY_WEIGHTS = {
    morning: { // school traffic, road congestion, water leaks
      "Public Safety": 1.5, "Road Issue": 1.5, "Water Supply": 1.4,
      "Streetlight": 0.6, "Noise Complaint": 0.6, "Community Appreciation": 0.8,
      "Garbage / Illegal Dumping": 0.9, "Drainage Issue": 1, "Community Facility": 1,
      "Community Suggestion": 1, "Other": 1
    },
    afternoon: { // garbage, road damage, illegal dumping
      "Garbage / Illegal Dumping": 1.6, "Road Issue": 1.4,
      "Streetlight": 0.5, "Noise Complaint": 0.8, "Public Safety": 1, "Water Supply": 1,
      "Drainage Issue": 1, "Community Facility": 1, "Community Suggestion": 1.1,
      "Community Appreciation": 1, "Other": 1
    },
    evening: { // street lighting, noise, community appreciation
      "Streetlight": 1.6, "Noise Complaint": 1.5, "Community Appreciation": 1.5,
      "Road Issue": 0.9, "Garbage / Illegal Dumping": 0.8, "Public Safety": 0.9,
      "Water Supply": 0.8, "Drainage Issue": 0.9, "Community Facility": 1.1,
      "Community Suggestion": 1.1, "Other": 1
    },
    night: { // vagrancy/public safety, noise, street lights
      "Public Safety": 1.6, "Noise Complaint": 1.5, "Streetlight": 1.4,
      "Road Issue": 0.6, "Garbage / Illegal Dumping": 0.6, "Water Supply": 0.7,
      "Community Appreciation": 0.4, "Drainage Issue": 0.6, "Community Facility": 0.6,
      "Community Suggestion": 0.5, "Other": 1
    }
  };

  /* ========================================================
     03. CATEGORY LANGUAGE
     (Category values MUST match reports.js CATEGORIES exactly
     so every dashboard tile / filter / brief keys correctly.)
  ======================================================== */

  const CATEGORY_COPY = {
    "Road Issue": {
      titles: ["Road damage affecting traffic", "Pothole affecting traffic", "Road edge breaking away", "Uneven road surface"],
      details: ["Residents are slowing suddenly to avoid the damaged section.", "The issue is creating delays during peak movement.", "Drivers report the spot is getting worse after recent rainfall."],
      icon: "🛣️"
    },
    "Drainage Issue": {
      titles: ["Blocked drain causing water buildup", "Flooding after rainfall", "Drain cover area needs clearing", "Water settling along roadway"],
      details: ["Water is collecting near homes and pedestrian movement areas.", "The area should be checked before the next rainfall.", "Residents report mosquitoes and bad odour beginning to increase."],
      icon: "💧"
    },
    "Streetlight": {
      titles: ["Street light not working", "Street lighting needed near community access", "Light flickering at night", "Dark area near pedestrian route"],
      details: ["The dark spot affects visibility for pedestrians and drivers.", "Residents say the area feels unsafe after sunset.", "A lighting check is recommended for the surrounding pole line."],
      icon: "💡"
    },
    "Garbage / Illegal Dumping": {
      titles: ["Illegal dumping reported", "Garbage buildup reported", "Overflowing bin area", "Sanitation follow-up requested"],
      details: ["The area is visible from the main road and affects community appearance.", "Residents are requesting removal before the pile spreads.", "A cleanup crew or enforcement follow-up may be needed."],
      icon: "🧹"
    },
    "Water Supply": {
      titles: ["Water leak near roadway", "Low water pressure reported", "Water outage affecting homes", "Residents requesting WASA follow-up"],
      details: ["Several homes report reduced pressure during the day.", "Residents are asking for an update on restoration timing.", "The issue may need utility inspection."],
      icon: "🚰"
    },
    "Public Safety": {
      titles: ["Traffic hazard reported", "Fallen tree blocking pathway", "Vagrancy concern reported near public area", "Safety concern near walkway", "Poor visibility creating risk"],
      details: ["Residents are asking for a quick site check.", "The issue affects children, elderly residents, and pedestrians.", "The report should be reviewed for agency follow-up."],
      icon: "🛡️"
    },
    "Community Facility": {
      titles: ["Abandoned building reported", "Community facility needs repair", "Damaged public facility reported", "Playground equipment needs attention"],
      details: ["The facility is visibly deteriorating and affects nearby residents.", "Residents are requesting an inspection of the structure.", "A follow-up review is recommended for this location."],
      icon: "🏚️"
    },
    "Noise Complaint": {
      titles: ["Noise complaint from residents", "Loud music disturbance reported", "Construction noise after hours", "Ongoing noise disturbance reported"],
      details: ["Residents report the disturbance is affecting rest during late hours.", "The issue has been recurring over several days.", "A follow-up check during the reported hours is recommended."],
      icon: "🔊"
    },
    "Community Suggestion": {
      titles: ["Community suggestion submitted", "Resident idea for local improvement", "Proposal for community project", "Suggestion for public space upgrade"],
      details: ["The suggestion reflects resident interest in improving the area.", "This could be reviewed alongside other community planning items.", "Additional community feedback may help prioritize this suggestion."],
      icon: "💡"
    },
    "Community Appreciation": {
      titles: ["Residents praised for cleanup effort", "Community improvement noticed", "Positive story from residents", "Local pride moment reported"],
      details: ["Residents highlighted visible improvement in the area.", "The report reflects positive civic participation.", "This story can be shared as a community encouragement item."],
      icon: "❤️"
    },
    "Other": {
      titles: ["Community concern submitted", "General civic follow-up requested", "Resident observation reported", "Issue needs review"],
      details: ["The report needs review to determine the best responsible agency.", "Residents requested that the matter be logged for follow-up.", "Additional confirmation may improve confidence."],
      icon: "📍"
    }
  };

  const SIZE_LABELS = ["Small", "Medium", "Large", "Area-wide"];

  /* ========================================================
     04. DATASET GENERATION
  ======================================================== */

  function generate(options = {}) {
    const scenarioId = normalizeScenario(options.scenario || options.scenarioId || STATE.scenarioId);
    const scenario = SCENARIOS[scenarioId] || SCENARIOS.normal;
    const seed = String(options.seed || `${scenario.id}-ftn-community-connect`);
    const random = seededRandom(hashString(seed));
    const count = clamp(Number(options.count || DATASET_SIZE), 60, 400);

    // Scripted relationships (rain -> drainage -> road, cleanup -> appreciation,
    // dumping hotspots) are generated first and reserved out of the total count.
    const scriptedEvents = buildRelationshipEvents(random);
    const baselineCount = Math.max(40, count - scriptedEvents.length);
    const timestamps = distributeTimestamps(baselineCount, random);

    const reports = [];
    let caseSeq = 1;

    for (let i = 0; i < baselineCount; i += 1) {
      const createdAt = timestamps[i];
      const timeBucket = getTimeBucket(new Date(createdAt));
      const community = weightedPickFromArray(COMMUNITIES, random);
      const combinedWeights = combineWeights(scenario.weights, PROFILE_WEIGHTS[community.profile], TIME_OF_DAY_WEIGHTS[timeBucket]);
      const category = weightedPick(combinedWeights, random);
      const landmark = pick(community.landmarks, random);

      reports.push(buildReportObject({ index: caseSeq - 1, caseSeq, category, community, landmark, createdAt, scenario, random }));
      caseSeq += 1;
    }

    scriptedEvents.forEach((event) => {
      reports.push(buildReportObject({
        index: caseSeq - 1,
        caseSeq,
        category: event.category,
        community: event.community,
        landmark: event.landmark,
        createdAt: event.createdAt,
        scenario,
        random
      }));
      caseSeq += 1;
    });

    reports.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    return {
      mode: "demo",
      scenario,
      generatedAt: new Date().toISOString(),
      seed,
      reports,
      ticker: buildTicker(reports, scenario),
      summary: buildSummary(reports, scenario)
    };
  }

  function buildReportObject(params) {
    const { index, caseSeq, category, community, landmark, createdAt, scenario, random } = params;
    const copy = CATEGORY_COPY[category] || CATEGORY_COPY.Other;
    const title = `${pick(copy.titles, random)} — ${community.name}`;
    const severity = severityFor(category, scenario.id, random);
    const confirmations = scenario.engagementBoost ? randomInt(random, 1, 11) : randomInt(random, 0, 6);
    const hasPhoto = random() > (scenario.engagementBoost ? 0.04 : 0.12);
    const photoCount = hasPhoto ? randomInt(random, 1, 4) : 0;
    const intelligenceScore = calculateDemoScore(severity, photoCount, confirmations, category);
    const confidenceScore = Math.min(98, Math.max(48, intelligenceScore + randomInt(random, -8, 10)));
    const status = statusFor(severity, category, createdAt, random);
    const jitter = () => (random() - 0.5) * 0.012;

    return {
      id: `DEMO-${scenario.id.toUpperCase()}-${String(caseSeq).padStart(3, "0")}`,
      caseNumber: `FTN-DEMO-${String(caseSeq).padStart(4, "0")}`,
      mode: "demo",
      demo: true,
      isDemo: true,
      scenario: scenario.id,
      title,
      category,
      issueType: category,
      reportKind: category === "Community Appreciation" ? "appreciation" : "situation",
      community: community.name,
      landmark,
      locationText: landmark,
      description: `${pick(copy.details, random)} Landmark: ${landmark}. This is Sando Connect demonstration data, not a real community report.`,
      severity,
      estimatedSize: pick(SIZE_LABELS, random),
      status,
      confirmations,
      followers: randomInt(random, 0, scenario.engagementBoost ? 14 : 7),
      confidence: confidenceLabel(confidenceScore),
      confidenceScore,
      evidenceScore: evidenceLabel(photoCount, confirmations),
      evidenceCount: photoCount,
      intelligenceScore,
      heatScore: heatScore(severity, confirmations, photoCount),
      healthSignal: category === "Community Appreciation" ? "positive" : "attention",
      agencyRecommendation: agencyFor(category),
      reporterName: random() > 0.56 ? "Anonymous Resident" : "Community Reporter",
      reporterContact: "",
      anonymous: random() > 0.42,
      contactPreference: random() > 0.68 ? "Contact Me" : "Anonymous",
      photos: hasPhoto ? Array.from({ length: photoCount }, (_, p) => demoVisual(category, index, p)) : [],
      photo_data_url: hasPhoto ? demoVisual(category, index, 0) : "",
      latitude: community.lat + jitter(),
      longitude: community.lng + jitter(),
      createdAt,
      created_at: createdAt,
      updatedAt: createdAt,
      updated_at: createdAt,
      timeline: buildTimeline(status, createdAt)
    };
  }

  function getTimeBucket(date) {
    const hour = date.getHours();
    if (hour >= 6 && hour < 11) return "morning";
    if (hour >= 11 && hour < 17) return "afternoon";
    if (hour >= 17 && hour < 21) return "evening";
    return "night";
  }

  function combineWeights(base, ...multiplierMaps) {
    const combined = {};
    Object.keys(base).forEach((category) => {
      let weight = Number(base[category] || 0);
      multiplierMaps.forEach((map) => {
        if (map && map[category] != null) weight *= map[category];
      });
      combined[category] = Math.max(0.1, weight);
    });
    return combined;
  }

  // Scripted, deterministic "relationships" between reports — believable
  // demonstration scenarios only, never presented as real-world facts.
  function buildRelationshipEvents(random) {
    const now = Date.now();
    const DAY = 1000 * 60 * 60 * 24;
    const events = [];

    // Heavy rainfall -> drainage complaints -> road deterioration.
    const floodProne = COMMUNITIES.filter((c) => ["South Oropouche", "Claxton Bay", "Gasparillo"].includes(c.name));
    [50, 140].forEach((daysAgo) => {
      const eventTime = now - daysAgo * DAY;

      const drainageCount = randomInt(random, 4, 6);
      for (let i = 0; i < drainageCount; i += 1) {
        const community = pick(floodProne, random);
        events.push({
          category: "Drainage Issue",
          community,
          landmark: pick(community.landmarks, random),
          createdAt: new Date(eventTime + random() * 2 * DAY).toISOString()
        });
      }

      const roadCount = randomInt(random, 2, 3);
      for (let i = 0; i < roadCount; i += 1) {
        const community = pick(floodProne, random);
        events.push({
          category: "Road Issue",
          community,
          landmark: pick(community.landmarks, random),
          createdAt: new Date(eventTime + (4 + random() * 5) * DAY).toISOString()
        });
      }
    });

    // Community clean-up event -> appreciation surge in the days after.
    const cleanupCommunities = shuffle(COMMUNITIES, random).slice(0, 3);
    const cleanupEventTime = now - 22 * DAY;
    const appreciationCount = randomInt(random, 6, 8);
    for (let i = 0; i < appreciationCount; i += 1) {
      const community = pick(cleanupCommunities, random);
      events.push({
        category: "Community Appreciation",
        community,
        landmark: pick(community.landmarks, random),
        createdAt: new Date(cleanupEventTime + random() * 3 * DAY).toISOString()
      });
    }

    // Illegal dumping clusters near the same spot — a recurring hotspot,
    // not a one-off, spread across the year.
    const dumpingCommunities = shuffle(
      COMMUNITIES.filter((c) => c.profile === "industrial" || c.profile === "mixed"),
      random
    ).slice(0, 2);

    dumpingCommunities.forEach((community) => {
      const hotspotLandmark = pick(community.landmarks, random);
      const dumpCount = randomInt(random, 3, 4);
      for (let i = 0; i < dumpCount; i += 1) {
        events.push({
          category: "Garbage / Illegal Dumping",
          community,
          landmark: hotspotLandmark,
          createdAt: new Date(now - random() * 300 * DAY).toISOString()
        });
      }
    });

    return events;
  }

  // Spreads baseline timestamps across the last 12 months with realistic
  // recency weighting, so Today / Yesterday / Last 7 Days / Last 30 Days /
  // Last 90 Days / This Year all have a believable, non-empty population.
  function distributeTimestamps(count, random) {
    const now = Date.now();
    const DAY = 1000 * 60 * 60 * 24;

    const buckets = [
      { share: 0.025, maxDays: 0 },              // today
      { share: 0.02, minDays: 1, maxDays: 1 },    // yesterday
      { share: 0.08, minDays: 2, maxDays: 7 },    // rest of last 7 days
      { share: 0.15, minDays: 8, maxDays: 30 },   // rest of last 30 days
      { share: 0.20, minDays: 31, maxDays: 90 },  // rest of last 90 days
      { share: 0.525, minDays: 91, maxDays: 364 } // rest of the year
    ];

    const timestamps = [];
    buckets.forEach((bucket) => {
      const bucketCount = Math.round(count * bucket.share);
      for (let i = 0; i < bucketCount; i += 1) {
        const minDays = bucket.minDays || 0;
        const maxDays = bucket.maxDays;
        const dayOffset = minDays === maxDays ? minDays : minDays + random() * (maxDays - minDays);
        const msOffset = dayOffset * DAY + random() * DAY;
        timestamps.push(new Date(now - msOffset).toISOString());
      }
    });

    while (timestamps.length < count) {
      timestamps.push(new Date(now - random() * 364 * DAY).toISOString());
    }

    return shuffle(timestamps.slice(0, count), random);
  }

  function buildTimeline(status, createdAt) {
    const order = ["reported", "verified", "assigned", "in-progress", "resolved"];
    const labels = { reported: "Reported", verified: "Verified", assigned: "Assigned", "in-progress": "In Progress", resolved: "Resolved" };
    const endIndex = order.indexOf(status);
    if (endIndex <= 0) {
      return [{ status: "reported", label: "Reported", at: createdAt, note: "Report submitted." }];
    }

    const start = new Date(createdAt).getTime();
    const span = Date.now() - start;
    return order.slice(0, endIndex + 1).map((step, i) => ({
      status: step,
      label: labels[step],
      at: new Date(start + (span * (i / endIndex))).toISOString(),
      note: `Status updated to ${labels[step]}.`
    }));
  }

  function buildTicker(reports, scenario) {
    const byCategory = countBy(reports, "category");
    const byCommunity = countBy(reports, "community");
    const topCategory = topEntry(byCategory);
    const topCommunity = topEntry(byCommunity);
    const photoPct = Math.round((reports.filter((r) => r.photos && r.photos.length).length / Math.max(1, reports.length)) * 100);
    const positive = byCategory["Community Appreciation"] || 0;
    const urgent = reports.filter((r) => r.severity === "High" || r.severity === "Critical").length;

    const base = [
      { text: `${topCategory[0]} leads current reporting with ${topCategory[1]} reports`, filter: { category: topCategory[0] } },
      { text: `${topCommunity[0]} shows the highest reporting activity`, filter: { community: topCommunity[0] } },
      { text: `${photoPct}% of reports include photo evidence`, filter: null },
      { text: `${positive} community appreciation reports logged`, filter: { category: "Community Appreciation" } },
      { text: `${urgent} reports are marked high priority or critical`, filter: { severity: ["High", "Critical"] } }
    ];

    if (scenario.id === "rain") base.push({ text: "Drainage and road reports rising after heavy rainfall", filter: { category: "Drainage Issue" } });
    if (scenario.id === "cleanup") base.push({ text: "Community cleanup activity improved civic pride indicators", filter: { category: "Community Appreciation" } });
    if (scenario.id === "event") base.push({ text: "Increased movement around event locations raised public safety signals", filter: { category: "Public Safety" } });
    if (scenario.id === "infrastructure") base.push({ text: "Infrastructure categories (roads, lighting, drainage, water) dominate this period", filter: null });
    if (scenario.id === "engagement") base.push({ text: "Resident confirmations increased confidence across the dashboard", filter: null });

    return base;
  }

  function buildSummary(reports, scenario) {
    const byCategory = countBy(reports, "category");
    const byCommunity = countBy(reports, "community");
    const topCategory = topEntry(byCategory);
    const topCommunity = topEntry(byCommunity);
    const urgent = reports.filter((r) => r.severity === "High" || r.severity === "Critical").length;
    const resolved = reports.filter((r) => r.status === "resolved").length;

    return {
      headline: `${scenario.label}: ${reports.length} demonstration reports across South and Central Trinidad communities.`,
      executiveBrief: [
        `${topCommunity[0]} is the most active community in this demonstration dataset.`,
        `${topCategory[0]} is the leading issue type.`,
        `${urgent} reports are marked high priority or critical.`,
        `${resolved} reports are shown as resolved to demonstrate lifecycle tracking.`
      ],
      disclaimer: "DEMONSTRATION MODE — SIMULATED DATA. Not real community reports."
    };
  }

  function demoVisual(category, index, photoIndex) {
    const palette = {
      "Road Issue": ["#111111", "#333333", "#e10600"],
      "Drainage Issue": ["#111111", "#1f2937", "#e10600"],
      "Streetlight": ["#111111", "#333333", "#ffffff"],
      "Garbage / Illegal Dumping": ["#111111", "#2b2b2b", "#e10600"],
      "Water Supply": ["#111111", "#262626", "#ffffff"],
      "Public Safety": ["#111111", "#222222", "#e10600"],
      "Community Facility": ["#111111", "#2f2f2f", "#999999"],
      "Noise Complaint": ["#111111", "#26262b", "#e10600"],
      "Community Suggestion": ["#111111", "#242424", "#ffffff"],
      "Community Appreciation": ["#111111", "#333333", "#ffffff"],
      "Other": ["#111111", "#333333", "#999999"]
    };
    const colors = palette[category] || palette.Other;
    const label = category.toUpperCase();
    const number = String(index + 1).padStart(3, "0") + (photoIndex ? `-${photoIndex + 1}` : "");

    return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
      <svg xmlns="http://www.w3.org/2000/svg" width="960" height="540" viewBox="0 0 960 540">
        <defs>
          <linearGradient id="g" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stop-color="${colors[0]}"/>
            <stop offset="0.62" stop-color="${colors[1]}"/>
            <stop offset="1" stop-color="${colors[2]}"/>
          </linearGradient>
        </defs>
        <rect width="960" height="540" fill="url(#g)"/>
        <rect x="36" y="36" width="888" height="468" fill="none" stroke="#e10600" stroke-width="6"/>
        <text x="64" y="112" font-family="Arial, Helvetica, sans-serif" font-size="30" font-weight="700" fill="#ffffff">FTN COMMUNITY CONNECT</text>
        <text x="64" y="278" font-family="Arial, Helvetica, sans-serif" font-size="52" font-weight="900" fill="#ffffff">${label}</text>
        <text x="64" y="340" font-family="Arial, Helvetica, sans-serif" font-size="22" font-weight="700" fill="#e10600">DEMO VISUAL ${number} — SIMULATED DATA</text>
        <text x="64" y="430" font-family="Arial, Helvetica, sans-serif" font-size="18" fill="#ffffff">Placeholder evidence image for demonstration purposes only.</text>
      </svg>
    `)}`;
  }

  function severityFor(category, scenarioId, random) {
    if (category === "Community Appreciation" || category === "Community Suggestion") return random() > 0.85 ? "Medium" : "Low";
    if (scenarioId === "rain" && category === "Drainage Issue") return weightedPick({ Medium: 40, High: 42, Critical: 18 }, random);
    if (scenarioId === "event" && category === "Public Safety") return weightedPick({ Medium: 45, High: 42, Critical: 13 }, random);
    return weightedPick({ Low: 20, Medium: 48, High: 25, Critical: 7 }, random);
  }

  // Older reports are more likely to have progressed further through the
  // status lifecycle, so the dataset reads as believable over time.
  function statusFor(severity, category, createdAt, random) {
    const ageDays = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60 * 24);

    if (category === "Community Appreciation" || category === "Community Suggestion") {
      return weightedPick({ reported: 35, verified: 32, resolved: 33 }, random);
    }

    if (ageDays < 2) return weightedPick({ reported: 65, verified: 30, assigned: 5 }, random);
    if (ageDays < 7) return weightedPick({ reported: 25, verified: 30, assigned: 25, "in-progress": 15, resolved: 5 }, random);
    if (ageDays < 30) return weightedPick({ reported: 10, verified: 20, assigned: 20, "in-progress": 20, resolved: 30 }, random);

    if (severity === "Critical") return weightedPick({ assigned: 15, "in-progress": 20, resolved: 65 }, random);
    return weightedPick({ verified: 8, assigned: 12, "in-progress": 15, resolved: 65 }, random);
  }

  function agencyFor(category) {
    const map = {
      "Road Issue": "Municipal Engineering / Ministry of Works review",
      "Drainage Issue": "Drainage unit and municipal works review",
      "Streetlight": "Street lighting / utility maintenance review",
      "Garbage / Illegal Dumping": "Sanitation department and enforcement review",
      "Water Supply": "WASA / utility service review",
      "Public Safety": "Municipal police / public safety review",
      "Community Facility": "Facilities management review",
      "Noise Complaint": "Municipal enforcement review",
      "Community Suggestion": "Community planning desk review",
      "Community Appreciation": "Community recognition / communications team",
      "Other": "Civic desk triage"
    };
    return map[category] || map.Other;
  }

  function calculateDemoScore(severity, photoCount, confirmations, category) {
    const severityScore = { Low: 12, Medium: 28, High: 42, Critical: 55 }[severity] || 20;
    const evidenceScore = Math.min(20, photoCount * 7);
    const confirmationScore = Math.min(18, confirmations * 3);
    const positiveAdjustment = category === "Community Appreciation" ? 8 : 0;
    return Math.min(100, 24 + severityScore + evidenceScore + confirmationScore + positiveAdjustment);
  }

  function heatScore(severity, confirmations, photoCount) {
    const base = { Low: 22, Medium: 45, High: 68, Critical: 84 }[severity] || 35;
    return Math.min(100, base + confirmations * 2 + photoCount * 3);
  }

  function confidenceLabel(score) {
    if (score >= 85) return "Very High";
    if (score >= 70) return "High";
    if (score >= 55) return "Medium";
    return "Developing";
  }

  function evidenceLabel(photoCount, confirmations) {
    const score = photoCount * 2 + confirmations;
    if (score >= 10) return "Strong";
    if (score >= 6) return "Good";
    if (score >= 3) return "Developing";
    return "Limited";
  }

  /* ========================================================
     05. DATASET CACHE (stable across reloads)
  ======================================================== */

  function getReports(options = {}) {
    return getDataset(options).reports;
  }

  function getDataset(options = {}) {
    if (STATE.dataset && !options.forceRegenerate) return STATE.dataset;

    const cached = options.forceRegenerate ? null : readCachedDataset();
    if (cached) {
      STATE.dataset = cached;
      STATE.scenarioId = cached.scenario?.id || "normal";
      return STATE.dataset;
    }

    const dataset = generate({ scenario: STATE.scenarioId, count: DATASET_SIZE });
    STATE.dataset = dataset;
    writeCachedDataset(dataset);
    return dataset;
  }

  function setScenario(scenarioId) {
    STATE.scenarioId = normalizeScenario(scenarioId);
    const dataset = generate({ scenario: STATE.scenarioId, count: DATASET_SIZE });
    STATE.dataset = dataset;
    writeCachedDataset(dataset);
    notifyListeners("scenario", dataset);
    return dataset;
  }

  function reset() {
    stopSimulation();
    const dataset = generate({ scenario: "normal", count: DATASET_SIZE });
    STATE.dataset = dataset;
    STATE.scenarioId = "normal";
    writeCachedDataset(dataset);
    notifyListeners("reset", dataset);
    return dataset;
  }

  function readCachedDataset() {
    try {
      const raw = localStorage.getItem(DATASET_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.reports) || !parsed.reports.length) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  // The cached dataset is ~1-2MB (embedded demo photos). Writing it to
  // localStorage synchronously on every simulation tick would block the
  // main thread repeatedly during a live demo. STATE.dataset already holds
  // the live, correct in-memory copy — only throttle how often that copy
  // gets persisted for reload-recovery, not how often the UI sees it.
  const PERSIST_THROTTLE_MS = 3 * 60 * 1000;
  let lastPersistedAt = 0;

  function writeCachedDatasetThrottled(dataset) {
    const now = Date.now();
    if (now - lastPersistedAt < PERSIST_THROTTLE_MS) return;
    writeCachedDataset(dataset);
  }

  function writeCachedDataset(dataset) {
    lastPersistedAt = Date.now();
    try {
      localStorage.setItem(DATASET_KEY, JSON.stringify(dataset));
    } catch {
      // Storage unavailable or full — dataset stays in-memory for this session.
    }
  }

  /* ========================================================
     06. LIVE SIMULATION LAYER
  ======================================================== */

  const SIMULATION_EVENT_TYPES = ["report", "verified", "resolved", "appreciation", "confirmation", "photo"];

  function startSimulation() {
    if (STATE.simulationTimer) return;
    STATE.simulationTimer = setInterval(simulateTick, SIMULATION_INTERVAL_MS);
  }

  function stopSimulation() {
    if (STATE.simulationTimer) {
      clearInterval(STATE.simulationTimer);
      STATE.simulationTimer = null;
      if (STATE.dataset) writeCachedDataset(STATE.dataset);
    }
  }

  function isSimulating() {
    return Boolean(STATE.simulationTimer);
  }

  function onSimulationEvent(listener) {
    if (typeof listener !== "function") return () => {};
    STATE.simulationListeners.add(listener);
    return () => STATE.simulationListeners.delete(listener);
  }

  function notifyListeners(eventType, payload) {
    STATE.simulationListeners.forEach((listener) => {
      try {
        listener({ type: eventType, dataset: STATE.dataset, payload });
      } catch {
        // A misbehaving listener should not break the simulation loop.
      }
    });
  }

  function simulateTick() {
    const dataset = getDataset();
    const random = Math.random;
    const eventType = SIMULATION_EVENT_TYPES[Math.floor(random() * SIMULATION_EVENT_TYPES.length)];

    if (eventType === "report") {
      const scenario = SCENARIOS[STATE.scenarioId] || SCENARIOS.normal;
      const community = weightedPickFromArray(COMMUNITIES, random);
      const timeBucket = getTimeBucket(new Date());
      const combinedWeights = combineWeights(scenario.weights, PROFILE_WEIGHTS[community.profile], TIME_OF_DAY_WEIGHTS[timeBucket]);
      const category = weightedPick(combinedWeights, random);
      const copy = CATEGORY_COPY[category] || CATEGORY_COPY.Other;
      const landmark = pick(community.landmarks, random);
      const now = new Date().toISOString();

      const report = {
        id: `DEMO-LIVE-${Date.now()}`,
        caseNumber: `FTN-DEMO-${String(dataset.reports.length + 1).padStart(4, "0")}`,
        mode: "demo",
        demo: true,
        isDemo: true,
        scenario: STATE.scenarioId,
        title: `${pick(copy.titles, random)} — ${community.name}`,
        category,
        issueType: category,
        reportKind: category === "Community Appreciation" ? "appreciation" : "situation",
        community: community.name,
        landmark,
        locationText: landmark,
        description: `${pick(copy.details, random)} Landmark: ${landmark}. This is Sando Connect demonstration data, not a real community report.`,
        severity: severityFor(category, STATE.scenarioId, random),
        estimatedSize: pick(SIZE_LABELS, random),
        status: "reported",
        confirmations: 0,
        followers: 0,
        confidence: "Developing",
        confidenceScore: 55,
        evidenceScore: "Limited",
        evidenceCount: 0,
        photos: [],
        photo_data_url: "",
        latitude: community.lat + (random() - 0.5) * 0.012,
        longitude: community.lng + (random() - 0.5) * 0.012,
        createdAt: now,
        created_at: now,
        updatedAt: now,
        updated_at: now,
        timeline: [{ status: "reported", label: "Reported", at: now, note: "Report submitted." }]
      };

      dataset.reports.unshift(report);
      // Simulation runs on an unattended interval for as long as the app
      // stays open -- without a ceiling, a long-lived demo session grows
      // this array forever. Trim from the end (oldest) so it holds the
      // same number of reports a fresh seed dataset would.
      if (dataset.reports.length > DATASET_SIZE) {
        dataset.reports.length = DATASET_SIZE;
      }
      writeCachedDatasetThrottled(dataset);
      notifyListeners("report", report);
      return;
    }

    const openReports = dataset.reports.filter((r) => r.status !== "resolved");
    if (!openReports.length) return;
    const target = pick(openReports, random);

    if (eventType === "verified" && target.status === "reported") {
      target.status = "verified";
      target.timeline.push({ status: "verified", label: "Verified", at: new Date().toISOString(), note: "Report verified." });
    } else if (eventType === "resolved") {
      target.status = "resolved";
      target.timeline.push({ status: "resolved", label: "Resolved", at: new Date().toISOString(), note: "Report resolved." });
    } else if (eventType === "appreciation") {
      target.confirmations += 1;
    } else if (eventType === "confirmation") {
      target.confirmations += 1;
    } else if (eventType === "photo") {
      target.evidenceCount += 1;
      target.photos.push(demoVisual(target.category, 0, target.photos.length));
      if (!target.photo_data_url) target.photo_data_url = target.photos[0];
    }

    target.updatedAt = new Date().toISOString();
    target.updated_at = target.updatedAt;
    writeCachedDatasetThrottled(dataset);
    notifyListeners(eventType, target);
  }

  /* ========================================================
     07. HELPERS
  ======================================================== */

  function countBy(items, key) {
    return items.reduce((acc, item) => {
      const value = item[key] || "Unknown";
      acc[value] = (acc[value] || 0) + 1;
      return acc;
    }, {});
  }

  function topEntry(counts) {
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0] || ["No data", 0];
  }

  function weightedPick(weights, random) {
    const entries = Object.entries(weights);
    const total = entries.reduce((sum, entry) => sum + Number(entry[1] || 0), 0);
    let roll = random() * total;
    for (const [value, weight] of entries) {
      roll -= Number(weight || 0);
      if (roll <= 0) return value;
    }
    return entries[0] ? entries[0][0] : "Other";
  }

  function weightedPickFromArray(items, random) {
    const total = items.reduce((sum, item) => sum + Number(item.weight || 1), 0);
    let roll = random() * total;
    for (const item of items) {
      roll -= Number(item.weight || 1);
      if (roll <= 0) return item;
    }
    return items[0];
  }

  function pick(items, random) {
    return items[Math.floor(random() * items.length)] || items[0];
  }

  function shuffle(items, random) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function randomInt(random, min, max) {
    return Math.floor(random() * (max - min + 1)) + min;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeScenario(value) {
    const key = String(value || "normal").toLowerCase().trim();
    // scenarios.js (the scenario picker UI) uses hyphenated ids like
    // "heavy-rain"; accept those plus the space-separated label form.
    const aliases = {
      "normal week": "normal",
      "normal-week": "normal",
      "heavy rain": "rain",
      "heavy-rain": "rain",
      "community cleanup": "cleanup",
      "community-cleanup": "cleanup",
      "infrastructure push": "infrastructure",
      "infrastructure-push": "infrastructure",
      "major event": "event",
      "major-event": "event",
      "civic engagement": "engagement",
      "civic-engagement": "engagement"
    };
    return SCENARIOS[key] ? key : aliases[key] || "normal";
  }

  function hashString(value) {
    let hash = 2166136261;
    for (let i = 0; i < value.length; i += 1) {
      hash ^= value.charCodeAt(i);
      hash += (hash << 1) + (hash << 4) + (hash << 7) + (hash << 8) + (hash << 24);
    }
    return hash >>> 0;
  }

  function seededRandom(seed) {
    let state = seed || 123456789;
    return function next() {
      state += 0x6D2B79F5;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  window.FTNDemoEngine = Object.freeze({
    version: DEMO_ENGINE_VERSION,
    scenarios: SCENARIOS,
    communities: COMMUNITIES,

    generate,
    getReports,
    getDataset,
    setScenario,
    reset,

    startSimulation,
    stopSimulation,
    isSimulating,
    onSimulationEvent
  });
})();
