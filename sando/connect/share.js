/* ==========================================================
   FTN Platform — Sando Connect
   share.js
   Version: 1.0.0 Preview

   Complete standalone sharing module.
   Vanilla JavaScript only. No frameworks. No external libraries.

   Purpose:
   - Centralize all public sharing actions for Sando Connect.
   - Support Native Share API, WhatsApp, Facebook share URL, clipboard copy,
     downloadable text files, report sharing, executive brief sharing,
     Founding Member sharing, award sharing, newswire sharing, launch sharing,
     and positive story sharing.
   - Integrate safely with existing FTN modules when present:
     preview.js, newswire.js, dashboard.js, reports.js, ui.js, app.js, scenarios.js.

   Public global:
   window.FTNShare
========================================================== */

"use strict";

(function () {
  const CONFIG = window.FTN_CONFIG || {};
  const Preview = window.FTNPreview || {};
  const Newswire = window.FTNNewswire || {};
  const Dashboard = window.FTNDashboard || {};
  const Reports = window.FTNReports || {};
  const UI = window.FTNUI || {};
  const Scenarios = window.FTNScenarios || {};

  const VERSION = "1.0.1-public-beta";
  const APP_NAME = "Sando Connect";
  const PLATFORM_NAME = "Sando Connect";
  const TAGLINE = "Report. Connect. Improve.";
  const LAUNCH_DATE_LABEL = "Community reporting";
  const LAUNCH_THEME = "Your City. Your Voice. Your Connection.";
  // CONFIG.WEBSITE_URL is the single configured place the real production
  // site gets added later (see config.js) -- every "download" line in
  // every share text is built from that one value, so launching the site
  // only ever requires updating config.js, never any text here. Until
  // then this stays a neutral, honest line -- never a localhost/
  // capacitor:// dev URL a recipient couldn't open anyway.
  const DOWNLOAD_LINE = CONFIG.WEBSITE_URL
    ? `Download Sando Connect: ${CONFIG.WEBSITE_URL}`
    : "Download Sando Connect -- available soon on Google Play.";
  const SOCIAL_LINE = "@CommunityConnectTT | @FaceTheNation";
  // Country over party, community pride, institutions not individuals --
  // this is the standard closing line for citizen-facing shares. Never
  // pair it with a councillor/mayor/minister name or any other public
  // figure; suggestedResponsePartners() below already only ever returns
  // institutional categories (see reports.js's RESPONSE_PARTNERS_BY_CATEGORY),
  // never a person's name.
  const SIGNATURE_LINE = "Citizens United. Communities Improved. Trinidad and Tobago Stronger. 🇹🇹";
  const FTN_CREDIT_LINE = "Watch Face The Nation with Ricardo Antoine";

  const DEFAULT_HASHTAGS = [
    "CommunityConnect",
    "TrinidadAndTobago",
    "ReportConnectImprove",
    "FoundingMembership"
  ];

  // Per-type tags so a report share and a founder share don't read
  // identically -- every set keeps the two always-on brand tags and adds
  // 2 tags relevant to that specific content, for better discoverability
  // when reshared.
  const TYPE_HASHTAGS = {
    report: ["CommunityConnect", "TrinidadAndTobago", "CivicTech", "SeeItReportIt"],
    brief: ["CommunityConnect", "TrinidadAndTobago", "CommunityNews", "DailyBrief"],
    news: ["CommunityConnect", "TrinidadAndTobago", "FTNNews", "FaceTheNation"],
    award: ["CommunityConnect", "TrinidadAndTobago", "CommunityHeroes", "ReportConnectImprove"],
    founder: ["CommunityConnect", "TrinidadAndTobago", "FoundingMembership", "FaceTheNation"],
    launch: ["CommunityConnect", "TrinidadAndTobago", "YourCommunityYourVoice", "CitizenPowered"],
    "positive-story": ["CommunityConnect", "TrinidadAndTobago", "LoveMyCommunity", "CommunityPride"],
    "news-tip": ["CommunityConnect", "TrinidadAndTobago", "FTNNews", "CitizenJournalism"]
  };

  const SHARE_STATE = {
    initialized: false,
    lastShared: null,
    lastCopied: null,
    events: []
  };

  function initShare(options = {}) {
    bindShareElements(options.root || document);
    SHARE_STATE.initialized = true;
    emit("share:init", { version: VERSION });
    return getState();
  }

  function getState() {
    return {
      initialized: SHARE_STATE.initialized,
      lastShared: SHARE_STATE.lastShared,
      lastCopied: SHARE_STATE.lastCopied,
      events: SHARE_STATE.events.slice(-30)
    };
  }

  function bindShareElements(root = document) {
    const scope = root || document;

    bind(scope, "[data-share='report']", async (button) => {
      const report = resolveReportFromButton(button);
      await shareReport(report, readButtonOptions(button));
    });

    bind(scope, "[data-share='brief']", async (button) => {
      await shareBrief(null, readButtonOptions(button));
    });

    bind(scope, "[data-share='news']", async (button) => {
      await shareNews(null, readButtonOptions(button));
    });

    bind(scope, "[data-share='award']", async (button) => {
      await shareAward(null, readButtonOptions(button));
    });

    bind(scope, "[data-share='founder']", async (button) => {
      await shareFounder(null, readButtonOptions(button));
    });

    bind(scope, "[data-share='launch']", async (button) => {
      await shareLaunch(readButtonOptions(button));
    });

    bind(scope, "[data-share='positive-story']", async (button) => {
      await sharePositiveStory(null, readButtonOptions(button));
    });

    bind(scope, "[data-share='news-tip']", async (button) => {
      await shareNewsTip(readButtonOptions(button));
    });

    bind(scope, "[data-copy]", async (button) => {
      const selector = button.getAttribute("data-copy");
      const target = selector ? document.querySelector(selector) : null;
      const text = target ? target.textContent : button.getAttribute("data-copy-text") || "";
      await copy(text);
    });
  }

  function bind(root, selector, handler) {
    root.querySelectorAll(selector).forEach((button) => {
      if (button.dataset.ftnShareBound === "true") return;
      button.dataset.ftnShareBound = "true";
      button.addEventListener("click", () => handler(button));
    });
  }

  function readButtonOptions(button) {
    return {
      channel: button?.dataset?.channel || button?.getAttribute("data-share-channel") || "native",
      title: button?.dataset?.title || "",
      url: button?.dataset?.url || "",
      copyOnly: button?.dataset?.copyOnly === "true",
      download: button?.dataset?.download === "true",
      triggerButton: button || null
    };
  }

  function resolveReportFromButton(button) {
    const caseNumber = button?.dataset?.caseNumber || button?.closest("[data-case-number]")?.dataset?.caseNumber || "";
    if (!caseNumber) return null;

    const dashboardState = safeCall(Dashboard.getDashboardState);
    const issues = dashboardState?.issues || dashboardState?.filteredIssues || [];
    const match = issues.find((item) => String(item.caseNumber || item.case_number || item.id) === String(caseNumber));
    return match || { caseNumber };
  }

  async function shareReport(report, options = {}) {
    const normalized = normalizeReport(report);
    const text = buildReportText(normalized);
    return share({
      title: options.title || `${APP_NAME} — ${normalized.caseNumber || "Community Report"}`,
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-report-${safeFilename(normalized.caseNumber || "community-report")}.txt`,
      type: "report",
      hashtags: TYPE_HASHTAGS.report,
      image: {
        eyebrow: "Community Report",
        title: normalized.category || normalized.issueType || "Community Report",
        lines: [
          { label: "Community", value: normalized.community || "Unspecified" },
          { label: "Status", value: humanStatus(normalized.status || "reported") },
          { label: "Case Number", value: normalized.caseNumber || normalized.case_number || normalized.id || "" },
          { label: "Confirmations", value: String(Number(normalized.confirmations || 0)) }
        ],
        hashtags: TYPE_HASHTAGS.report
      }
    });
  }

  async function shareBrief(brief, options = {}) {
    const text = brief ? stringifyBrief(brief) : buildExecutiveBriefText();
    const briefTitle = (brief && typeof brief === "object" && !Array.isArray(brief) && brief.title) || "Daily Community Brief";
    return share({
      title: options.title || "Daily Community Brief",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-executive-brief-${dateStamp()}.txt`,
      type: "brief",
      hashtags: TYPE_HASHTAGS.brief,
      image: {
        eyebrow: "Daily Community Brief",
        title: briefTitle,
        lines: firstTextLines(text, 4),
        hashtags: TYPE_HASHTAGS.brief
      }
    });
  }

  async function shareNews(newsItem, options = {}) {
    const item = newsItem || getCurrentNewsItem();
    const text = buildNewsText(item);
    return share({
      title: options.title || "FTN News",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-newswire-${dateStamp()}.txt`,
      type: "news",
      hashtags: TYPE_HASHTAGS.news,
      image: {
        eyebrow: item.level || item.type || "FTN News",
        title: item.headline || item.title || item.text || "Community Update",
        lines: firstTextLines(text, 4),
        hashtags: TYPE_HASHTAGS.news
      }
    });
  }

  async function shareAward(award, options = {}) {
    const resolved = award || getCurrentAward();
    const text = buildAwardText(resolved);
    return share({
      title: options.title || "FTN Community Recognition",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-community-award-${dateStamp()}.txt`,
      type: "award",
      hashtags: TYPE_HASHTAGS.award,
      image: {
        eyebrow: "Community Recognition",
        title: resolved.title || "Community Recognition",
        lines: firstTextLines(text, 3),
        hashtags: TYPE_HASHTAGS.award
      }
    });
  }

  async function shareFounder(founder, options = {}) {
    const profile = founder || getFounderProfile();
    const text = buildFounderText(profile);
    return share({
      title: options.title || "Founding Membership",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-founding-patriot-${safeFilename(profile.number || "founder")}.txt`,
      type: "founder",
      hashtags: TYPE_HASHTAGS.founder,
      image: {
        eyebrow: "Founding Membership",
        title: profile.firstName || profile.name ? `${profile.firstName || profile.name} is a Founding Member` : "I'm a Founding Member",
        lines: [
          { label: "Founder Number", value: String(profile.number || profile.founderNumber || profile.id || "") },
          { label: "Community", value: profile.community || "" }
        ],
        hashtags: TYPE_HASHTAGS.founder
      }
    });
  }

  async function shareLaunch(options = {}) {
    // home.js's shareHome() and launch.js's own shareLaunch() both build
    // their own custom text and pass it here expecting it to be used --
    // this was silently discarding it and always substituting
    // buildLaunchText() instead, regardless of what the caller asked for.
    const text = options.text || buildLaunchText();
    return share({
      title: options.title || "Sando Connect",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-launch-${dateStamp()}.txt`,
      type: "launch",
      hashtags: TYPE_HASHTAGS.launch,
      image: {
        eyebrow: "We All See It. Now We Can Report It.",
        title: APP_NAME,
        lines: [{ value: "Join the Founding Members shaping Sando Connect ahead of public launch." }],
        hashtags: TYPE_HASHTAGS.launch
      }
    });
  }

  async function sharePositiveStory(story, options = {}) {
    const resolved = story || getPositiveStoryFromPage();
    const text = buildPositiveStoryText(resolved);
    return share({
      title: options.title || "FTN Love My Community",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-positive-story-${dateStamp()}.txt`,
      type: "positive-story",
      hashtags: TYPE_HASHTAGS["positive-story"],
      image: {
        eyebrow: "Love My Community",
        title: resolved.title || "Something worth celebrating",
        lines: [
          { label: "Community", value: resolved.community || "" },
          { value: resolved.message || resolved.body || "" }
        ],
        hashtags: TYPE_HASHTAGS["positive-story"]
      }
    });
  }

  // Never includes the tip's own content, description, or contact info --
  // a news tip goes to FTN's newsroom only (see news-tips.js's own header
  // comment), never made public. This is a promotional "I helped cover my
  // community" share a citizen posts about themselves, same category as
  // shareFounder()/shareLaunch() above, not a share OF the tip.
  async function shareNewsTip(options = {}) {
    const text = compactLines([
      "📰 I Sent a News Tip",
      "I just helped cover something happening in my community by sending a news tip to Face The Nation through Sando Connect.",
      "",
      "See something worth covering? Send your own tip.",
      DOWNLOAD_LINE,
      SOCIAL_LINE
    ]);

    return share({
      title: options.title || "FTN News Tip",
      text,
      url: options.url || "",
      channel: options.channel,
      copyOnly: options.copyOnly,
      download: options.download,
      triggerButton: options.triggerButton,
      filename: `ftn-news-tip-${dateStamp()}.txt`,
      type: "news-tip",
      hashtags: TYPE_HASHTAGS["news-tip"],
      image: {
        eyebrow: "News Tip Sent",
        title: "I Helped Cover My Community",
        lines: [{ value: "I just sent a news tip to Face The Nation through Sando Connect." }],
        hashtags: TYPE_HASHTAGS["news-tip"]
      }
    });
  }

  async function share(payload = {}) {
    const cleanPayload = normalizeSharePayload(payload);
    const triggerButton = payload.triggerButton || null;

    if (cleanPayload.download) {
      download(cleanPayload.filename || `ftn-share-${dateStamp()}.txt`, cleanPayload.text);
      recordShare(cleanPayload, "download");
      return { ok: true, method: "download", payload: cleanPayload };
    }

    if (cleanPayload.copyOnly) {
      await copy(cleanPayload.text);
      recordShare(cleanPayload, "copy");
      return { ok: true, method: "copy", payload: cleanPayload };
    }

    const channel = String(cleanPayload.channel || "native").toLowerCase();
    const runShare = window.FTNCivicMedia?.withShareButtonState || ((_button, run) => run(() => {}));

    return runShare(triggerButton, async (markSharing) => {
      // Branded-image share: only for the native/default channel --
      // WhatsApp and Facebook's web-intent share URLs can't carry a file
      // attachment, so those stay text-only exactly as before. If image
      // generation fails for any reason, imageShare() itself falls
      // through to a normal text share rather than failing the whole
      // action.
      if (channel === "native" && cleanPayload.image) {
        const result = await imageShare(cleanPayload, markSharing);
        if (result) return result;
      }

      if (channel === "whatsapp") return whatsapp(cleanPayload);
      if (channel === "facebook") return facebook(cleanPayload);
      if (channel === "copy") {
        await copy(cleanPayload.text);
        recordShare(cleanPayload, "copy");
        return { ok: true, method: "copy", payload: cleanPayload };
      }
      if (channel === "download") {
        download(cleanPayload.filename || `ftn-share-${dateStamp()}.txt`, cleanPayload.text);
        recordShare(cleanPayload, "download");
        return { ok: true, method: "download", payload: cleanPayload };
      }

      markSharing();
      return native(cleanPayload);
    });
  }

  // cleanPayload.image is a civic-media.js buildBrandedShareCard() config
  // object (built by each shareX() function below, per content type) --
  // generated lazily here, only on an actual native-channel share, so a
  // citizen who never taps Share never pays the canvas-render cost.
  // civic-media.js's shareCanvas() now owns the FULL outcome chain itself
  // (real share sheet / clipboard / hard failure, each with its own
  // notify() call) and never delegates back into this module -- so this
  // function only needs to record the share and translate the result.
  // Returns null only when civic-media.js isn't loaded at all, so share()
  // falls through to the text-only native() path below as a last resort.
  async function imageShare(cleanPayload, onSharing) {
    if (!window.FTNCivicMedia?.buildBrandedShareCard || !window.FTNCivicMedia?.shareCanvas) return null;

    try {
      const canvas = await window.FTNCivicMedia.buildBrandedShareCard(cleanPayload.image);
      const result = await window.FTNCivicMedia.shareCanvas(canvas, cleanPayload.filename.replace(/\.[^.]+$/, ""), {
        title: cleanPayload.title,
        text: cleanPayload.textWithUrl,
        onSharing
      });

      if (result?.cancelled) {
        return { ok: false, cancelled: true, method: result.method || "share", payload: cleanPayload };
      }
      if (result?.ok) {
        recordShare(cleanPayload, result.method);
        return { ok: true, method: result.method, payload: cleanPayload };
      }
      // shareCanvas() already exhausted every path (native share sheet,
      // web share, clipboard) and already showed its own "Unable to
      // share" toast -- return that failure directly rather than falling
      // through to native() below, which would just repeat the same
      // failure behind a second, confusing toast.
      return { ok: false, method: "none", payload: cleanPayload };
    } catch (error) {
      console.warn("Branded image share failed, falling back to text share.", error);
      return null;
    }
  }

  // Text-only share path (no branded image -- used when civic-media.js's
  // buildBrandedShareCard/shareCanvas aren't available, and by any future
  // caller that has text but no image config). Same 3-outcome contract as
  // civic-media.js's shareCanvas(): real share sheet opened, clipboard
  // fallback, or a clear failure -- never silent. The real @capacitor/share
  // plugin is tried first (opens Android's actual Intent.ACTION_SEND share
  // sheet) since Android System WebView's own navigator.share support is
  // version-dependent and not guaranteed; the web Share API is kept only
  // as a progressive-enhancement fallback for non-native contexts.
  async function native(payload = {}) {
    const cleanPayload = normalizeSharePayload(payload);
    const Share = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.Share : null;

    if (Share) {
      try {
        await Share.share({
          title: cleanPayload.title,
          text: cleanPayload.textWithUrl,
          url: cleanPayload.url || undefined,
          dialogTitle: cleanPayload.title
        });
        recordShare(cleanPayload, "native-share-sheet");
        notify("Share options opened.", "success");
        return { ok: true, method: "native-share-sheet", payload: cleanPayload };
      } catch (error) {
        console.warn("Native share sheet failed, falling back to clipboard.", error);
        // fall through to clipboard below
      }
    } else if (navigator.share) {
      try {
        // textWithUrl (not text) so hashtags actually reach the share
        // sheet -- previously only the copy-to-clipboard and WhatsApp
        // fallback paths included them.
        await navigator.share({
          title: cleanPayload.title,
          text: cleanPayload.textWithUrl,
          url: cleanPayload.url || undefined
        });
        recordShare(cleanPayload, "web-share");
        notify("Share options opened.", "success");
        return { ok: true, method: "web-share", payload: cleanPayload };
      } catch (error) {
        if (error?.name === "AbortError") {
          return { ok: false, cancelled: true, method: "web-share", payload: cleanPayload };
        }
        console.warn("Web share failed, falling back to clipboard.", error);
      }
    }

    const copyResult = await copy(cleanPayload.textWithUrl);
    if (copyResult?.ok) {
      recordShare(cleanPayload, "clipboard");
      return { ok: true, method: "clipboard", payload: cleanPayload };
    }
    return { ok: false, method: "none", payload: cleanPayload };
  }

  function whatsapp(payload = {}) {
    const cleanPayload = normalizeSharePayload(payload);
    const url = `https://wa.me/?text=${encodeURIComponent(cleanPayload.textWithUrl)}`;
    openShareWindow(url);
    recordShare(cleanPayload, "whatsapp");
    return Promise.resolve({ ok: true, method: "whatsapp", payload: cleanPayload });
  }

  function facebook(payload = {}) {
    const cleanPayload = normalizeSharePayload(payload);
    // No production website exists yet -- never prefill Facebook's sharer
    // with a localhost/capacitor:// dev URL. An empty u= still opens the
    // dialog with the quote text; a real URL can be supplied once one exists.
    const url = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(cleanPayload.url)}&quote=${encodeURIComponent(cleanPayload.text)}`;
    openShareWindow(url);
    recordShare(cleanPayload, "facebook");
    return Promise.resolve({ ok: true, method: "facebook", payload: cleanPayload });
  }

  async function copy(text = "") {
    const cleanText = String(text || "").trim();
    if (!cleanText) return { ok: false, method: "copy", reason: "empty" };

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(cleanText);
      } else {
        fallbackCopy(cleanText);
      }
    } catch {
      // Clipboard API can reject for reasons outside our control (focus,
      // permissions, unsupported WebView) — fall back to the DOM-based
      // copy before giving up, so the user still gets a working Share.
      try {
        fallbackCopy(cleanText);
      } catch {
        notify("Unable to share. Please try again.", "warning");
        return { ok: false, method: "copy", reason: "unsupported" };
      }
    }

    SHARE_STATE.lastCopied = { text: cleanText, at: iso() };
    emit("share:copy", SHARE_STATE.lastCopied);
    notify("Copied to clipboard -- paste where you want to share.", "success");
    return { ok: true, method: "copy", text: cleanText };
  }

  function fallbackCopy(text) {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }

  function download(filename, content, mimeType = "text/plain") {
    const blob = new Blob([String(content || "")], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename || `ftn-share-${dateStamp()}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Download created.", "success");
  }

  function buildReportText(report = {}) {
    const status = humanStatus(report.status || "reported");
    const evidence = report.evidenceCount || report.evidence?.photosCount || (report.photos || []).length || 0;
    const partners = suggestedResponsePartners(report);

    // Heat Score / confidence-score style fields are internal Mission
    // Control intelligence -- never shown to citizens, so they never
    // appear in text a citizen forwards to someone else.
    return compactLines([
      APP_NAME,
      TAGLINE,
      "",
      `Issue Type: ${report.category || report.issueType || "Community Report"}`,
      `Community: ${report.community || "Unspecified"}`,
      `Status: ${status}`,
      `Case Number: ${report.caseNumber || report.case_number || report.id || "FTN"}`,
      `Evidence Count: ${evidence}`,
      `Confirmations: ${Number(report.confirmations || 0)}`,
      partners ? `Potentially Relevant Stakeholders: ${partners}` : "",
      "",
      "Every report adds to a clearer picture of what's happening in our communities.",
      SIGNATURE_LINE,
      "",
      FTN_CREDIT_LINE,
      DOWNLOAD_LINE,
      SOCIAL_LINE
    ]);
  }

  // Not "who this was sent to" -- Community Connect never sends a report
  // anywhere automatically. This is purely an informational suggestion,
  // sourced from reports.js's single category-based mapping (see
  // suggestedResponsePartnersFor() there) so this text can never drift
  // from what the app itself shows the citizen at submission time.
  function suggestedResponsePartners(report = {}) {
    if (typeof Reports.suggestedResponsePartnersText === "function") {
      const text = Reports.suggestedResponsePartnersText(report.category || report.issueType);
      return text && text !== "Not applicable for this report type." ? text : "";
    }
    return "";
  }

  function isLiveMode() {
    return (window.FTNKernel?.getState?.("mode") || "preview") === "live";
  }

  function buildExecutiveBriefText() {
    const snapshot = safeCall(Dashboard.getDashboardSnapshot) || safeCall(Dashboard.getDashboardState) || {};
    const metrics = snapshot.metrics || snapshot;
    // Scenario is a Demo Mode simulation concept -- it has no meaning
    // against real submitted reports, so it's left out of a Live Mode
    // brief entirely rather than risk leaking demo language into a share
    // built from real community data.
    const scenario = isLiveMode() ? null : (safeCall(Scenarios.current) || safeCall(Scenarios.getCurrentScenario) || null);

    if (safeCall(Dashboard.buildExecutiveBriefShareText)) {
      return Dashboard.buildExecutiveBriefShareText();
    }

    const lines = [
      PLATFORM_NAME,
      "Daily Community Brief",
      scenario?.name ? `(${scenario.name})` : "",
      "",
      metrics.total !== undefined ? `Reports: ${metrics.total}` : "",
      metrics.open !== undefined ? `Open Cases: ${metrics.open}` : "",
      metrics.resolved !== undefined ? `Resolved: ${metrics.resolved}` : "",
      metrics.topType ? `Top Issue: ${metrics.topType[0]} (${metrics.topType[1]})` : "",
      metrics.topCommunity ? `Top Community: ${metrics.topCommunity[0]} (${metrics.topCommunity[1]})` : "",
      metrics.communityHealthScore !== undefined ? `Community Health Score: ${metrics.communityHealthScore}/100` : "",
      metrics.evidenceRate !== undefined ? `Photo Evidence Rate: ${metrics.evidenceRate}%` : "",
      "",
      "Sando Connect turns everyday reports into a clearer picture of what communities need.",
      SIGNATURE_LINE,
      "",
      FTN_CREDIT_LINE,
      DOWNLOAD_LINE,
      SOCIAL_LINE
    ];

    return compactLines(lines);
  }

  function buildNewsText(item = {}) {
    const headline = item.headline || item.title || item.text || getText("#ftnNewswireText") || "Community updates are now live.";
    const level = item.level || item.type || getText("#ftnNewswireLevel") || "FTN NEWS";

    return compactLines([
      `${String(level).toUpperCase()}`,
      headline,
      item.community ? `Community: ${item.community}` : "",
      item.summary || item.body || "",
      "",
      "Follow Sando Connect for local updates.",
      DOWNLOAD_LINE
    ]);
  }

  function buildAwardText(award = {}) {
    const title = award.title || getText("#mostImprovedCommunityCard h3") || "Community Recognition";
    const text = award.text || award.body || getText("#mostImprovedCommunityText") || "Community recognition will appear as participation grows.";
    const community = award.community || "";

    return compactLines([
      "🏆 Community Recognition",
      community ? `Congratulations ${community}.` : title,
      text,
      "",
      PLATFORM_NAME
    ]);
  }

  function buildFounderText(profile = {}) {
    const number = profile.number || profile.founderNumber || profile.id || getText("#founderNumber") || "Reserved";
    const name = profile.firstName || profile.name || "";
    const community = profile.community || "";

    return compactLines([
      "🇹🇹 Founding Membership",
      name ? `${name} is a Founding Member of Sando Connect.` : "I am a Founding Member of Sando Connect.",
      `Founder Number: ${number}`,
      community ? `Community: ${community}` : "",
      "",
      "Explore Sando Connect, powered by FTN.",
      LAUNCH_THEME,
      "",
      "Become a Founding Member.",
      DOWNLOAD_LINE
    ]);
  }

  // Single shared awareness-post builder for every "share the platform"
  // entry point (Founding Membership area, Home screen) -- previously each
  // caller (home.js, launch.js) built its own plain, generic text and
  // passed it in, which shareLaunch() below used to silently discard
  // anyway (see its own fix comment). Now there's one message, in one
  // place, so both buttons stay in sync automatically. Reward-specific
  // sharing (rewards.js) and certificate sharing (certificate.js) are
  // deliberately separate, self-contained builders -- not routed through
  // this at all.
  function buildLaunchText() {
    const countdown = getText("#launchCountdownDetail") || getText("[data-founder-countdown]") || LAUNCH_DATE_LABEL;

    return compactLines([
      "🇹🇹 WE ALL SEE IT. NOW WE CAN REPORT IT.",
      "",
      "The pothole that's been there for months. The illegal dumping nobody removes. The drain that floods every time it rains. The road that gets dug up and never properly repaired. The loud neighbour affecting the whole street.",
      "",
      "Sando Connect helps citizens document issues, create visibility, and hold public services accountable -- because problems that are invisible are easier to ignore.",
      "",
      `Join the Founding Members shaping Sando Connect ahead of the official public launch (${countdown}).`,
      "",
      DOWNLOAD_LINE
    ]);
  }

  function buildPositiveStoryText(story = {}) {
    const title = story.title || getValue("#appreciationTitle") || "Love My Community";
    const community = story.community || getValue("#appreciationCommunity") || "My community";
    const message = story.message || story.body || getValue("#appreciationMessage") || "This is something positive worth celebrating.";

    return compactLines([
      "❤️ FTN Love My Community",
      title,
      `Community: ${community}`,
      message,
      "",
      "Share something positive about your community.",
      APP_NAME
    ]);
  }

  function stringifyBrief(brief) {
    if (typeof brief === "string") return brief;
    if (Array.isArray(brief)) return compactLines(["Daily Community Brief", "", ...brief]);
    if (brief && typeof brief === "object") {
      return compactLines([
        brief.title || "Daily Community Brief",
        brief.summary || "",
        ...(Array.isArray(brief.lines) ? brief.lines : []),
        "",
        DOWNLOAD_LINE
      ]);
    }
    return buildExecutiveBriefText();
  }

  function getCurrentNewsItem() {
    return safeCall(Newswire.getActiveHeadline) || {};
  }

  function getCurrentAward() {
    const dashboardState = safeCall(Dashboard.getDashboardState);
    const metrics = dashboardState?.metrics || {};
    const improved = metrics.mostImprovedCommunity;
    if (improved) {
      return {
        title: "Most Improved Community",
        community: improved.community,
        text: `${improved.community} is showing the strongest positive movement with a score of ${improved.score}.`
      };
    }
    return {};
  }

  function getFounderProfile() {
    // FTNFounders.current() is the canonical read (founders.js is the
    // single writer as of the registration-consolidation fix); Preview's
    // own getFounder() is kept as a fallback since it mirrors the same
    // record. The last-resort literal read must use the same Demo/Live
    // namespaced key founders.js now writes to (ftn_demo_*/ftn_live_*),
    // not the old unnamespaced one -- otherwise this fallback could surface
    // a founder record from the wrong mode.
    const baseKey = window.FTN_CONFIG?.FOUNDER_STORAGE_KEY || "ftn_founder_profile";
    const namespacedFounderKey = baseKey.replace(/^ftn_/, isLiveMode() ? "ftn_live_" : "ftn_demo_");
    return safeCall(window.FTNFounders?.current) || safeCall(Preview.getFounder) || readJson(namespacedFounderKey, {});
  }

  function getPositiveStoryFromPage() {
    return {
      title: getValue("#appreciationTitle"),
      community: getValue("#appreciationCommunity"),
      message: getValue("#appreciationMessage")
    };
  }

  function normalizeReport(report = {}) {
    if (Reports.normalizeReport) {
      try {
        return Reports.normalizeReport(report || {});
      } catch {
        // Use fallback below.
      }
    }

    const photos = Array.isArray(report.photos) ? report.photos : report.photo_data_url ? [report.photo_data_url] : [];
    return {
      id: String(report.id || ""),
      caseNumber: report.caseNumber || report.case_number || report.id || "FTN",
      title: report.title || "Reported situation",
      category: report.category || report.issueType || "Community Report",
      issueType: report.issueType || report.category || "Community Report",
      community: report.community || "Unspecified",
      landmark: report.landmark || "",
      description: report.description || "",
      status: report.status || "reported",
      photos,
      confirmations: Number(report.confirmations || 0),
      followers: Number(report.followers || 0),
      metadata: report.metadata || {},
      intelligence: report.intelligence || {},
      evidence: report.evidence || {}
    };
  }

  function normalizeSharePayload(payload = {}) {
    const title = String(payload.title || APP_NAME).trim();
    const text = String(payload.text || "").trim() || APP_NAME;
    const url = String(payload.url || "").trim();
    const hashtags = Array.isArray(payload.hashtags) ? payload.hashtags : DEFAULT_HASHTAGS;
    const tagText = hashtags.length ? `\n\n${hashtags.map((tag) => `#${String(tag).replace(/^#/, "")}`).join(" ")}` : "";
    const textWithUrl = compactLines([text, url ? `\n${url}` : ""]) + tagText;

    return {
      ...payload,
      title,
      text,
      url,
      hashtags,
      textWithUrl,
      channel: payload.channel || "native",
      filename: payload.filename || `ftn-share-${dateStamp()}.txt`,
      type: payload.type || "general"
    };
  }

  function openShareWindow(url) {
    // On a native shell, window.open() targets the app's own webview rather
    // than the system browser -- route through FTNApp.openExternalUrl()
    // (same @capacitor/browser handling app.js already uses for the home
    // screen's external link) instead of the popup-window approach, which
    // has no native-webview equivalent to fall back to.
    if (window.Capacitor?.isNativePlatform?.() && window.FTNApp?.openExternalUrl) {
      window.FTNApp.openExternalUrl(url);
      return;
    }

    const popup = window.open(url, "_blank", "noopener,noreferrer,width=740,height=680");
    if (!popup) {
      window.location.href = url;
    }
  }

  function recordShare(payload, method) {
    const event = {
      type: payload.type || "general",
      method,
      title: payload.title,
      at: iso()
    };
    SHARE_STATE.lastShared = event;
    SHARE_STATE.events.push(event);
    SHARE_STATE.events = SHARE_STATE.events.slice(-100);
    emit("share:complete", event);
  }

  function notify(message, type = "info") {
    if (UI.showToast) {
      UI.showToast(message, type);
      return;
    }
    if (window.FTNUI?.showToast) {
      window.FTNUI.showToast(message, type);
      return;
    }
    if (type === "error") console.error(message);
    else console.log(message);
  }

  function emit(name, detail = {}) {
    try {
      window.dispatchEvent(new CustomEvent(name, { detail }));
    } catch {
      // Ignore unsupported event dispatch errors.
    }
  }

  function safeCall(fn, ...args) {
    try {
      return typeof fn === "function" ? fn(...args) : null;
    } catch {
      return null;
    }
  }

  function compactLines(lines) {
    return (Array.isArray(lines) ? lines : [])
      .map((line) => String(line ?? "").trim())
      .filter(Boolean)
      .join("\n");
  }

  // Pulls a handful of real content lines out of an already-built share
  // text block for use as a branded image's body copy, skipping the
  // boilerplate lines every share text ends with (credit line, download
  // line, social handles, signature) so the image doesn't just repeat
  // "Community Connect" back at itself.
  const BOILERPLATE_LINES = new Set([APP_NAME, PLATFORM_NAME, TAGLINE, SIGNATURE_LINE, FTN_CREDIT_LINE, DOWNLOAD_LINE, SOCIAL_LINE]);
  function firstTextLines(text, count = 4) {
    return String(text || "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !BOILERPLATE_LINES.has(line) && !line.startsWith("@"))
      .slice(0, count)
      .map((line) => ({ value: line }));
  }

  function iso() {
    return new Date().toISOString();
  }

  function dateStamp() {
    return new Date().toISOString().slice(0, 10);
  }

  function safeFilename(value) {
    return String(value || "ftn")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "ftn";
  }

  function humanStatus(value) {
    return String(value || "reported")
      .split("-")
      .map((part) => part ? part.charAt(0).toUpperCase() + part.slice(1) : "")
      .join(" ");
  }

  function first(value) {
    return Array.isArray(value) ? value[0] : value;
  }

  function getText(selector) {
    const element = document.querySelector(selector);
    return element ? String(element.textContent || "").trim() : "";
  }

  function getValue(selector) {
    const element = document.querySelector(selector);
    return element ? String(element.value || element.textContent || "").trim() : "";
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch {
      return fallback;
    }
  }

  const api = Object.freeze({
    VERSION,
    initShare,
    getState,
    bindShareElements,
    share,
    native,
    whatsapp,
    facebook,
    copy,
    download,
    shareReport,
    shareBrief,
    shareNews,
    shareAward,
    shareFounder,
    shareLaunch,
    sharePositiveStory,
    shareNewsTip,
    buildReportText,
    buildExecutiveBriefText,
    buildNewsText,
    buildAwardText,
    buildFounderText,
    buildLaunchText,
    buildPositiveStoryText,
    normalizeSharePayload
  });

  window.FTNShare = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initShare());
  } else {
    initShare();
  }
})();
