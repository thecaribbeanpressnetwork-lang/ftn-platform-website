/* ==========================================================
   FTN Platform — Sando Connect
   rewards.js
   Version: 1.1.0 Community Rewards — Premium Unlock Experience
   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - Post-submission "thank you" reward experience: a golden-lock
     unlock celebration, then a reward choice, then a shareable/
     saveable digital reward card with a placeholder QR code.
   - Not a redemption engine, not a POS integration, not a payment
     system. Partner businesses are framed as "Founding Community
     Partners," never as paid sponsors -- no payment/placement system
     exists.

   Adding or removing a partner:
   - Edit REWARD_PARTNERS below only. Nothing else in this file, or
     anywhere else in the app, needs to change. Each entry's `logo`
     path is looked up automatically; if the image file doesn't exist
     yet, a text badge is shown instead so the app never breaks
     waiting on real artwork -- see assets/rewards/logos/.
   - Not every partner's logo file is actually transparent in practice
     (some ship with their own opaque background baked in). .reward-logo
     in styles.css deliberately frames every logo in the same contained
     tile rather than assuming transparency -- this looks intentional
     either way and means no per-partner CSS special-casing is ever
     needed here. Just drop in the file and list it below.
   - `logo` is a file path, independent of `id`/`name` -- e.g. Colab
     Electrical's asset file is still named wireman-electric.png (an
     earlier mislabeling of whose logo it actually was; the file itself
     was correct, only the business identity attached to it was wrong).
     Renaming the id/name here doesn't require renaming the file.

   Future expansion (not built here -- MVP only):
   - Purchased placement, self-service offer management, redemption
     tracking. Today this is a static, hand-edited list.

   Browser Global:
   - window.FTNRewards
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.1.0-rewards-unlock";
  const CLAIMS_KEY = "ftn_reward_claims_v1";
  const PARTNER_BADGE = "Founding Community Partner";
  const SIGNATURE_LINE = "Citizens United. Communities Improved. Trinidad and Tobago Stronger. 🇹🇹";

  // Same single-source-of-truth pattern share.js's own DOWNLOAD_LINE uses --
  // CONFIG.WEBSITE_URL (config.js) is the only place a real production URL
  // ever gets added, so this never risks embedding a stale/dev URL.
  const CONFIG = window.FTN_CONFIG || {};
  const DOWNLOAD_LINE = CONFIG.WEBSITE_URL
    ? `Download Sando Connect: ${CONFIG.WEBSITE_URL}`
    : "Download Sando Connect -- available soon on Google Play.";
  const REWARD_SHARE_HASHTAGS = "#CommunityConnect #TrinidadAndTobago #YourCommunityYourVoice #CitizenPowered";
  const QR_CODE_IMAGE = "assets/rewards/logos/qr-code.png";
  // Not live-routed yet -- no hosted Rewards Hub page exists. Tapping the
  // QR code today just reopens the in-app reward chooser (see
  // bindRewardContainer()'s [data-qr-hub] handler), the closest thing to a
  // "hub" that actually exists in this app. Kept as a single named
  // constant so switching to a real external link later is a one-line
  // change, not a hunt through this file.
  const REWARDS_HUB_URL = "https://ftnplatform.org/rewards";

  // Not a claimable reward -- a standing brand credit shown on every
  // reward card and in the saved/shared image. Kept out of REWARD_PARTNERS
  // and the chooser grid entirely so it never competes with or interrupts
  // an actual partner offer; it's part of the card's own identity.
  const FTN_BRAND = {
    name: "Watch Face The Nation with Ricardo Antoine",
    handle: "@FaceTheNation on all social platforms",
    logo: "assets/rewards/logos/FaceTheNation-With-RicardoAntoine.png"
  };

  // No separate "Community Connect" wordmark file exists in this project --
  // the app icon is the real, already-shipped mark for Community Connect.
  // Same asset, same reasoning certificate.js already uses for its own
  // CC_LOGO, so the reward card and the certificate show the same mark.
  // icon-256.webp gives 3.2x resolution for the 80px canvas draw below
  // (crisp on retina share exports) at ~16x smaller file size than the
  // previous icon-512.png (1.87MB, undersized-but-declared-huge asset).
  const CC_LOGO = "assets/icons/icon-256.webp";

  const REWARD_PARTNERS = Object.freeze([
    {
      id: "colab-studios",
      name: "Colab Studios",
      category: "Music Production",
      offerTitle: "25% Off Music Recording",
      description: "",
      logo: "assets/rewards/logos/colab-studios.png"
    },
    {
      id: "big-v-studio",
      name: "Big V Studio",
      category: "Music Production",
      offerTitle: "25% Off Music Production",
      description: "",
      logo: "assets/rewards/logos/big-v-studio.png"
    },
    {
      id: "borderline-studios",
      name: "Borderline Studios",
      category: "Creative Media",
      offerTitle: "25% Off",
      description: "Videography · Streaming · Video Editing · Social Media Audit",
      logo: "assets/rewards/logos/borderline-studios.png"
    },
    {
      id: "colab-electrical",
      name: "Colab Electrical",
      category: "Electrical Services",
      offerTitle: "25% Off Electrical Services",
      description: "",
      // Asset file kept as-is (wireman-electric.png) -- this is the
      // correct logo image, it was just previously attached to the wrong
      // business name/id. See header note above.
      logo: "assets/rewards/logos/wireman-electric.png"
    },
    {
      id: "boss-consulting",
      name: "Boss Consulting and Political Strategy",
      category: "Business Consulting",
      offerTitle: "Free Consultation Visit",
      description: "",
      logo: "assets/rewards/logos/boss-consulting.png"
    },
    {
      id: "vocal-coach-king",
      name: "Vocal Coach King Studios",
      category: "Music Education",
      offerTitle: "50% Off Vocal Coaching",
      description: "",
      logo: "assets/rewards/logos/vocal-coach-king.png"
    }
  ]);

  // Demo Mode only -- an illustrative example of what the Community
  // Rewards experience could look like at scale, for demonstrations,
  // investor presentations, and testing the reward system end-to-end.
  // Explicitly approved example copy (not real offers, not signed
  // partnerships, not confirmed with any of these organizations). Unlike
  // REWARD_PARTNERS, these are deliberately not claimable -- no Reward ID
  // is ever generated for one, no reward card, no QR/save/share -- see
  // renderChooser()'s separate demo-preview card treatment and
  // bindRewardContainer()'s [data-demo-preview] handler (an info toast
  // only). Never shown in Live Mode; see isDemoMode().
  const DEMO_PREVIEW_PARTNERS = Object.freeze([
    {
      id: "digicel",
      name: "Digicel",
      category: "Telecommunications",
      offerTitle: "FREE TT$5 Mobile Top-Up",
      description: "",
      logo: "assets/rewards/logos/digicel.png"
    },
    {
      id: "bmobile",
      name: "bmobile",
      category: "Telecommunications",
      offerTitle: "FREE TT$5 Mobile Top-Up",
      description: "",
      logo: "assets/rewards/logos/bmobile.png"
    },
    {
      id: "kfc",
      name: "KFC",
      category: "Food & Beverage",
      offerTitle: "Buy 2 Get 1 FREE",
      description: "2-Piece Chicken & Fries",
      logo: "assets/rewards/logos/kfc.png"
    },
    {
      id: "city-of-san-fernando",
      name: "City of San Fernando",
      category: "Local Government",
      offerTitle: "5-Minute One-on-One Meeting with the Mayor of San Fernando",
      description: "",
      logo: "assets/rewards/logos/sando.png"
    }
  ]);

  function isDemoMode() {
    return (window.FTNKernel?.getState?.("mode") || "preview") !== "live";
  }

  function listPartners() {
    return REWARD_PARTNERS.slice();
  }

  function listDemoPreviewPartners() {
    return isDemoMode() ? DEMO_PREVIEW_PARTNERS.slice() : [];
  }

  function getPartner(id) {
    return REWARD_PARTNERS.find((partner) => partner.id === id) || null;
  }

  // Demo-only partners (listDemoPreviewPartners()) are claimable through
  // the exact same claim() flow as real partners, with no demo:true flag
  // on the record -- namespacing CLAIMS_KEY by mode (matching reports.js's
  // ftn_demo_*/ftn_live_* convention) is what actually keeps a claim made
  // while previewing out of the real claims a citizen sees in Live Mode.
  function claimsKey() {
    return CLAIMS_KEY.replace(/^ftn_/, isDemoMode() ? "ftn_demo_" : "ftn_live_");
  }

  function readClaims() {
    try {
      return JSON.parse(localStorage.getItem(claimsKey()) || "[]");
    } catch {
      return [];
    }
  }

  function writeClaims(claims) {
    try {
      localStorage.setItem(claimsKey(), JSON.stringify(claims));
    } catch {
      // Storage full/unavailable -- the claimed card still renders for this
      // session, it just won't persist across a reload. Not worth failing
      // the whole flow over.
    }
  }

  function createRewardId() {
    const d = new Date();
    const date = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `RWD-${date}-${rand}`;
  }

  function claim(partnerId, options = {}) {
    const partner = getPartner(partnerId);
    if (!partner) return null;

    const claims = readClaims();

    // One redemption code per partner per device -- this device's own
    // claims list IS the device-scoping (CLAIMS_KEY is plain localStorage,
    // never synced), so a citizen re-tapping "Unlock My Reward" for a
    // partner they already claimed sees the SAME reward, not a new code.
    const existing = claims.find((entry) => entry.partnerId === partner.id);
    if (existing) {
      return { ...existing, partner, alreadyClaimed: true };
    }

    const record = {
      rewardId: createRewardId(),
      partnerId: partner.id,
      claimedAt: new Date().toISOString(),
      caseNumber: options.caseNumber || ""
    };

    claims.unshift(record);
    writeClaims(claims.slice(0, 200));

    return { ...record, partner };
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

  function logoOrFallback(partner, sizeClass) {
    // onerror swap: if the real logo file isn't in assets/rewards/logos/
    // yet, fall back to a text badge rather than a broken-image icon.
    // .reward-logo (styles.css) frames the image in a consistent tile
    // regardless of whether the source file is actually transparent --
    // see the header note on REWARD_PARTNERS.
    return `
      <div class="reward-logo${sizeClass ? ` ${sizeClass}` : ""}">
        <img src="${escapeHtml(partner.logo)}" alt="${escapeHtml(partner.name)} logo"
             onerror="this.replaceWith(Object.assign(document.createElement('span'), {className: 'reward-logo__fallback', textContent: '${escapeHtml(partner.name.charAt(0))}'}))" />
      </div>
    `;
  }

  function offerLines(partner) {
    return `
      <p class="reward-card__offer">${escapeHtml(partner.offerTitle)}</p>
      ${partner.description ? `<p class="reward-card__offer-detail">${escapeHtml(partner.description)}</p>` : ""}
    `;
  }

  function demoPreviewSection() {
    const previews = listDemoPreviewPartners();
    if (!previews.length) return "";

    return `
      <div class="reward-demo-preview">
        <h4>Demo Rewards Preview <span class="reward-demo-preview__badge">Demo Reward Preview</span></h4>
        <p class="helper-text">Example community rewards experience — for demonstrations and testing only. Not real offers or confirmed partnerships.</p>
        <div class="reward-grid reward-grid--preview">
          ${previews.map((partner) => `
            <article class="reward-card reward-card--preview" data-demo-preview="${escapeHtml(partner.id)}">
              ${logoOrFallback(partner)}
              <strong>${escapeHtml(partner.name)}</strong>
              <span class="reward-card__category">${escapeHtml(partner.category)}</span>
              <span class="reward-card__preview-tag">Demo Reward Preview</span>
              ${offerLines(partner)}
            </article>
          `).join("")}
        </div>
      </div>
    `;
  }

  function renderChooser(container) {
    if (!container) return;

    container.innerHTML = `
      <h3>Choose Your Community Reward</h3>
      <p class="helper-text">Thank you for helping improve your community. Pick one offer below to unlock it.</p>
      ${isDemoMode() ? `<p class="reward-demo-banner">DEMO MODE — Previewing future Community Rewards</p>` : ""}
      <div class="reward-grid">
        ${listPartners().map((partner) => `
          <article class="reward-card" data-reward-partner="${escapeHtml(partner.id)}">
            ${logoOrFallback(partner)}
            <strong>${escapeHtml(partner.name)}</strong>
            <span class="reward-card__category">${escapeHtml(partner.category)}</span>
            ${offerLines(partner)}
            <button type="button" class="primary small" data-claim-reward="${escapeHtml(partner.id)}">🔓 Unlock My Reward</button>
          </article>
        `).join("")}
      </div>
      ${demoPreviewSection()}
    `;
    container.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderClaimedCard(container, claimRecord) {
    if (!container || !claimRecord) return;
    const { partner, rewardId, caseNumber } = claimRecord;
    LAST_CLAIM_BY_CONTAINER.set(container, claimRecord);

    container.innerHTML = `
      <article class="reward-claimed-card" id="rewardClaimedCard">
        <div class="reward-cc-brand">
          <img src="${escapeHtml(CC_LOGO)}" alt="Sando Connect logo" onerror="this.style.visibility='hidden'" />
          <span class="reward-claimed-card__brand">COMMUNITY CONNECT 🇹🇹</span>
        </div>
        ${logoOrFallback(partner)}
        <strong>${escapeHtml(partner.name)}</strong>
        ${offerLines(partner)}
        <span class="reward-claimed-card__badge">${escapeHtml(PARTNER_BADGE)}</span>
        <div class="reward-claimed-card__meta">
          <span>Reward ID: ${escapeHtml(rewardId)}</span>
          ${caseNumber ? `<span>Case: ${escapeHtml(caseNumber)}</span>` : ""}
        </div>
        <button type="button" class="reward-qr-code" data-qr-hub aria-label="Open Rewards">
          <img src="${escapeHtml(buildQRDataUrl())}" alt="Sando Connect Rewards QR code" />
        </button>
        <p class="reward-claimed-card__powered">Powered by Sando Connect</p>
        <div class="reward-ftn-credit">
          <img src="${escapeHtml(FTN_BRAND.logo)}" alt="Face The Nation with Ricardo Antoine"
               onerror="this.remove()" />
          <div>
            <strong>${escapeHtml(FTN_BRAND.name)}</strong>
            <span>${escapeHtml(FTN_BRAND.handle)}</span>
          </div>
        </div>
        <p class="helper-text reward-claimed-card__hint">Save this reward card or share it to show your support.</p>
        <p class="reward-save-status" aria-live="polite"></p>
        <div class="reward-claimed-card__actions">
          <button type="button" class="primary small" data-reward-save>SAVE TO GALLERY</button>
          <button type="button" class="secondary small" data-reward-share>SHARE MY REWARD</button>
          <button type="button" class="secondary small" data-reward-done>DONE</button>
        </div>
      </article>
    `;
    container.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ========================================================
     GOLDEN LOCK UNLOCK CELEBRATION
     Sequenced with plain setTimeouts (not animationend listeners) for
     reliability across devices/WebViews -- CSS keyframes handle the
     actual motion, this just decides when each stage becomes visible.
  ======================================================== */

  function lockSvg() {
    return `
      <svg class="reward-lock" viewBox="0 0 120 140" aria-hidden="true">
        <defs>
          <linearGradient id="rewardGoldGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#fff3c4" />
            <stop offset="45%" stop-color="#f4c430" />
            <stop offset="100%" stop-color="#b8860b" />
          </linearGradient>
        </defs>
        <rect x="20" y="60" width="80" height="65" rx="12" fill="url(#rewardGoldGradient)" />
        <circle class="reward-lock__keyhole" cx="60" cy="90" r="8" fill="#1a1a1a" />
        <rect class="reward-lock__keyhole" x="55" y="92" width="10" height="16" rx="3" fill="#1a1a1a" />
        <path class="reward-lock__shackle" d="M35 60 V38 a25 25 0 0 1 50 0 V60" fill="none" stroke="url(#rewardGoldGradient)" stroke-width="10" stroke-linecap="round" />
      </svg>
    `;
  }

  function particleField() {
    const particles = Array.from({ length: 14 }, (_, i) => {
      const left = Math.round(Math.random() * 100);
      const delay = (Math.random() * 0.6).toFixed(2);
      const size = 3 + Math.round(Math.random() * 3);
      return `<span class="reward-particle" style="left:${left}%; animation-delay:${delay}s; width:${size}px; height:${size}px;"></span>`;
    }).join("");
    return `<div class="reward-particles" aria-hidden="true">${particles}</div>`;
  }

  function renderUnlockCelebration(container, onComplete) {
    if (!container) {
      onComplete();
      return;
    }

    container.innerHTML = `
      <div class="reward-unlock" id="rewardUnlock">
        ${particleField()}
        <p class="reward-unlock__step reward-unlock__step--1">Report Submitted Successfully</p>
        ${lockSvg()}
        <div class="reward-unlock__reveal">
          <p class="reward-unlock__title">🔓 COMMUNITY REWARD UNLOCKED</p>
          <p class="reward-unlock__thanks">Thank You for Taking Action</p>
          <p class="reward-unlock__signature">${escapeHtml(SIGNATURE_LINE)}</p>
        </div>
      </div>
    `;
    container.scrollIntoView({ behavior: "smooth", block: "start" });

    const root = container.querySelector("#rewardUnlock");
    const lock = container.querySelector(".reward-lock");
    const reveal = container.querySelector(".reward-unlock__reveal");

    // Respect reduced-motion users -- skip straight to the reveal rather
    // than forcing a multi-second animated sequence on them.
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduceMotion) {
      root?.classList.add("is-open");
      reveal?.classList.add("is-visible");
      window.setTimeout(onComplete, 900);
      return;
    }

    window.setTimeout(() => lock?.classList.add("is-locked-in"), 200);
    window.setTimeout(() => root?.classList.add("is-open"), 1400);
    window.setTimeout(() => reveal?.classList.add("is-visible"), 2000);
    window.setTimeout(onComplete, 3600);
  }

  /* ========================================================
     REWARD CARD IMAGE (Save to Gallery / Share)
     Renders the claimed card to a <canvas> so it can be saved/shared as
     an actual image, not just screenshotted. No WebView "write to
     gallery" plugin is installed in this app (that would be a native
     dependency change), so "save" uses the Web Share API (lets the user
     pick a gallery/Photos app from the native share sheet, which is
     Android's standard save-a-shared-image path) with a plain download
     as the fallback when Web Share isn't available.
  ======================================================== */

  function buildQRDataUrl() {
    if (window.FTNCivicMedia?.buildQRCanvas) {
      try {
        return window.FTNCivicMedia.buildQRCanvas(CONFIG.WEBSITE_URL || REWARDS_HUB_URL, 300).toDataURL("image/png");
      } catch (error) {
        console.warn("QR generation failed, using static placeholder.", error);
      }
    }
    return QR_CODE_IMAGE;
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    const words = String(text || "").split(" ");
    let line = "";
    let lines = 0;

    words.forEach((word) => {
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        ctx.fillText(line, x, y + lines * lineHeight);
        line = word;
        lines += 1;
      } else {
        line = testLine;
      }
    });

    if (line) ctx.fillText(line, x, y + lines * lineHeight);
    return lines + 1;
  }

  // Shrinks font size until the text fits maxWidth, so a long partner
  // name (e.g. "Vocal Coach King Studios") can never clip off the edge
  // of the saved/shared card image.
  function fitText(ctx, text, maxWidth, weight, startSize, minSize) {
    let size = startSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
  }

  async function buildCardCanvas(claimRecord) {
    const { partner, rewardId, caseNumber } = claimRecord;
    const width = 1080;
    const height = 1350;

    // devicePixelRatio-scaled backing store keeps text/logo edges crisp
    // (not blurry) when the saved PNG is viewed at full size on a modern
    // high-density phone screen.
    const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    // Premium dark background with a soft gold vignette, matching the
    // in-app card's visual direction.
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#17191f");
    bg.addColorStop(1, "#07080a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    window.FTNCivicMedia?.drawWatermark?.(ctx, width, height);

    const glow = ctx.createRadialGradient(width / 2, 260, 40, width / 2, 260, 520);
    glow.addColorStop(0, "rgba(244,196,48,0.16)");
    glow.addColorStop(1, "rgba(244,196,48,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(244,196,48,0.4)";
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, width - 48, height - 48);

    ctx.textAlign = "center";

    // Community Connect logo -- same asset/reasoning as certificate.js's
    // CC_LOGO (no separate wordmark file exists; the app icon is the real
    // shipped mark). This card is now a shareable awareness post, not just
    // a personal keepsake, so the logo needs to actually read at a glance
    // rather than function as a small credit -- sized to be clearly
    // recognizable while still leaving safe clearance above the wordmark
    // text immediately below it.
    const ccLogoImg = await loadImage(CC_LOGO);
    if (ccLogoImg) {
      drawImageContain(ctx, ccLogoImg, width / 2 - 40, 32, 80, 80);
    }

    ctx.fillStyle = "#f4c430";
    ctx.font = "900 40px sans-serif";
    ctx.fillText("COMMUNITY CONNECT 🇹🇹", width / 2, 130);

    const logoImg = await loadImage(partner.logo);
    const logoBox = { x: width / 2 - 130, y: 180, size: 260 };
    // Brighter, bordered plate (not the very faint 0.06 tint this started
    // as) so both light and dark-element logos read with real contrast
    // against the dark card, matching the in-app .reward-logo tile.
    ctx.fillStyle = "rgba(255,255,255,0.12)";
    roundRect(ctx, logoBox.x, logoBox.y, logoBox.size, logoBox.size, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    roundRect(ctx, logoBox.x, logoBox.y, logoBox.size, logoBox.size, 24);
    ctx.stroke();
    if (logoImg) {
      drawImageContain(ctx, logoImg, logoBox.x + 24, logoBox.y + 24, logoBox.size - 48, logoBox.size - 48);
    } else {
      ctx.fillStyle = "#fff";
      ctx.font = "900 90px sans-serif";
      ctx.fillText(partner.name.charAt(0), width / 2, logoBox.y + logoBox.size / 2 + 32);
    }

    ctx.fillStyle = "#ffffff";
    fitText(ctx, partner.name, width - 160, 900, 46, 30);
    ctx.fillText(partner.name, width / 2, 520);

    ctx.fillStyle = "#f4c430";
    fitText(ctx, partner.offerTitle, width - 160, 800, 34, 22);
    ctx.fillText(partner.offerTitle, width / 2, 580);

    if (partner.description) {
      ctx.fillStyle = "#b6c0cf";
      ctx.font = "500 26px sans-serif";
      ctx.textAlign = "center";
      wrapCanvasText(ctx, partner.description, width / 2, 630, width - 200, 34);
      ctx.textAlign = "center";
    }

    ctx.fillStyle = "rgba(244,196,48,0.85)";
    ctx.font = "700 22px sans-serif";
    ctx.fillText("FOUNDING COMMUNITY PARTNER", width / 2, 700);

    ctx.fillStyle = "#8a93a3";
    ctx.font = "500 24px sans-serif";
    ctx.fillText(`Reward ID: ${rewardId}`, width / 2, 760);
    if (caseNumber) ctx.fillText(`Case: ${caseNumber}`, width / 2, 795);

    if (claimRecord.claimedAt) {
      const claimedDate = new Date(claimRecord.claimedAt);
      if (!Number.isNaN(claimedDate.getTime())) {
        ctx.fillStyle = "#5a6272";
        ctx.font = "500 20px sans-serif";
        ctx.fillText(`Claimed ${claimedDate.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`, width / 2, caseNumber ? 825 : 795);
      }
    }

    // Real, per-render QR (civic-media.js) encoding the actual FTN
    // website -- was a static placeholder image pointing nowhere real.
    // Size matches the on-screen .reward-qr-code bump (was 180, too small
    // to scan reliably on a physical device); top edge stays fixed so the
    // card's spacing above the QR is untouched, and "Powered by Community
    // Connect" below is nudged down to keep clear of the taller box.
    const qrBox = { x: width / 2 - 120, y: 840, size: 240 };
    if (window.FTNCivicMedia?.drawQR) {
      window.FTNCivicMedia.drawQR(ctx, CONFIG.WEBSITE_URL || REWARDS_HUB_URL, qrBox.x, qrBox.y, qrBox.size);
    } else {
      const qrImg = await loadImage(QR_CODE_IMAGE);
      if (qrImg) {
        drawImageContain(ctx, qrImg, qrBox.x, qrBox.y, qrBox.size, qrBox.size);
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        roundRect(ctx, qrBox.x, qrBox.y, qrBox.size, qrBox.size, 16);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#8a93a3";
        ctx.font = "700 28px sans-serif";
        ctx.fillText("QR", width / 2, qrBox.y + qrBox.size / 2 - 4);
        ctx.font = "500 18px sans-serif";
        ctx.fillText("Not Available", width / 2, qrBox.y + qrBox.size / 2 + 26);
      }
    }

    // A real call-to-action (was a passive "Powered by" credit) -- same
    // position/size, so this doesn't touch the spacing already worked out
    // for the QR box above it.
    ctx.fillStyle = "#8a93a3";
    ctx.font = "600 22px sans-serif";
    ctx.fillText("Download Sando Connect — Report It. Improve It.", width / 2, 1120);

    // Face The Nation credit footer
    const ftnLogo = await loadImage(FTN_BRAND.logo);
    let footerY = 1140;
    if (ftnLogo) {
      const fw = 90;
      const fh = (ftnLogo.height / ftnLogo.width) * fw;
      ctx.drawImage(ftnLogo, width / 2 - fw / 2, footerY, fw, fh);
      footerY += fh + 30;
    }
    ctx.fillStyle = "#ffffff";
    fitText(ctx, FTN_BRAND.name, width - 160, 700, 26, 18);
    ctx.fillText(FTN_BRAND.name, width / 2, footerY);
    ctx.fillStyle = "#f4c430";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(FTN_BRAND.handle, width / 2, footerY + 36);

    ctx.fillStyle = "#5a6272";
    ctx.font = "500 20px sans-serif";
    wrapCanvasText(ctx, SIGNATURE_LINE, width / 2, height - 66, width - 160, 26);

    return canvas;
  }

  async function generateCardImage(claimRecord) {
    const canvas = await buildCardCanvas(claimRecord);
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawImageContain(ctx, img, x, y, w, h) {
    const scale = Math.min(w / img.width, h / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  }

  const REWARD_ALBUM_NAME = "Sando Connect";

  // Classic (non-bundled) script access to a native Capacitor plugin --
  // this app loads no bundler, so plugins aren't imported as ES modules;
  // Capacitor's native bridge still exposes every linked plugin on
  // window.Capacitor.Plugins for exactly this kind of plain-script app.
  // window.Capacitor only exists inside the actual native shell, which is
  // what makes this a safe, automatic way to detect "are we running as
  // the real Android app" vs. a browser tab, no separate check needed.
  function nativeMediaPlugin() {
    if (!window.Capacitor?.isNativePlatform?.()) return null;
    return window.Capacitor.Plugins?.Media || null;
  }

  async function getOrCreateAlbumIdentifier(Media) {
    const { albums } = await Media.getAlbums();
    const existing = albums.find((album) => album.name === REWARD_ALBUM_NAME);
    if (existing) return existing.identifier;

    await Media.createAlbum({ name: REWARD_ALBUM_NAME });
    const { albums: refreshed } = await Media.getAlbums();
    return refreshed.find((album) => album.name === REWARD_ALBUM_NAME)?.identifier || null;
  }

  function showRewardSaveStatus(triggerButton, message, tone) {
    const status = triggerButton?.closest(".reward-claimed-card")?.querySelector(".reward-save-status");
    if (!status) return;
    status.textContent = message;
    status.classList.remove("is-good", "is-warning");
    status.classList.add(tone === "good" ? "is-good" : "is-warning");
  }

  async function saveCardToGallery(claimRecord, triggerButton) {
    const originalLabel = triggerButton ? triggerButton.textContent : "";
    if (triggerButton) {
      triggerButton.disabled = true;
      triggerButton.textContent = "Preparing...";
    }

    try {
      const canvas = await buildCardCanvas(claimRecord);
      const filename = `community-connect-reward-${claimRecord.rewardId}`;

      const Media = nativeMediaPlugin();
      if (Media) {
        try {
          const dataUrl = canvas.toDataURL("image/png");
          const albumIdentifier = await getOrCreateAlbumIdentifier(Media);
          await Media.savePhoto({ path: dataUrl, albumIdentifier, fileName: filename });
          showRewardSaveStatus(triggerButton, "✓ Reward Saved", "good");
          return;
        } catch (nativeError) {
          // Denied permission, no gallery app, or any other native
          // failure -- fail honestly rather than silently, and point the
          // citizen at Share, which still works via the OS share sheet.
          console.warn("Native gallery save failed.", nativeError);
          showRewardSaveStatus(triggerButton, "Unable to save automatically. Use Share to save your reward.", "warning");
          return;
        }
      }

      // Browser fallback (this app has no native bridge here, e.g. testing
      // in a desktop browser) -- Web Share API first, plain download next.
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      const file = new File([blob], `${filename}.png`, { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Sando Connect Reward",
          text: `${claimRecord.partner.name} — ${claimRecord.partner.offerTitle}`
        });
        showRewardSaveStatus(triggerButton, "✓ Reward Saved", "good");
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${filename}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      showRewardSaveStatus(triggerButton, "✓ Reward Saved", "good");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.warn("Reward card could not be saved.", error);
        showRewardSaveStatus(triggerButton, "Unable to save automatically. Use Share to save your reward.", "warning");
      }
    } finally {
      if (triggerButton) {
        triggerButton.disabled = false;
        triggerButton.textContent = originalLabel || "SAVE TO GALLERY";
      }
    }
  }

  // The reward is what makes someone tap Share; the reason a stranger who
  // sees the post should care is the platform, not the badge -- so this
  // leads with the citizen's real experience (the pothole, the drain, the
  // garbage pile everyone already knows about) and closes with what the
  // reward was proof of: an actual report about a real issue. Deliberately
  // its own self-contained builder, not routed through share.js, so this
  // never risks changing report/brief/founder/news share content.
  function buildRewardShareText(claimRecord) {
    const partnerName = claimRecord?.partner?.name || "a Founding Community Partner";

    return [
      "🇹🇹 WE ALL SEE IT. NOW WE CAN REPORT IT.",
      "",
      "The pothole that's been there for months. The garbage pile nobody removes. The drain that floods every time it rains. The road that gets dug up and never properly repaired.",
      "",
      "The problems people talk about every day but nobody has a complete picture of.",
      "",
      "Sando Connect helps citizens document issues, create visibility, and build a clearer understanding of what our communities need -- because problems that are invisible are easier to ignore.",
      "",
      `I just earned a community reward from ${partnerName} for taking part.`,
      "",
      DOWNLOAD_LINE,
      "",
      REWARD_SHARE_HASHTAGS
    ].join("\n");
  }

  async function shareCard(claimRecord, triggerButton) {
    const run = async (onSharing) => {
      const canvas = await buildCardCanvas(claimRecord);
      const filename = `community-connect-reward-${claimRecord.rewardId}`;
      const shareText = buildRewardShareText(claimRecord);
      const shareTitle = "Sando Connect — See It. Report It. Improve It.";

      // civic-media.js's shareCanvas() owns the full outcome chain (real
      // native share sheet via @capacitor/share, then web-share, then
      // clipboard, then a clear failure) and always shows its own toast.
      if (window.FTNCivicMedia?.shareCanvas) {
        return window.FTNCivicMedia.shareCanvas(canvas, filename, { title: shareTitle, text: shareText, onSharing });
      }

      // civic-media.js failed to load -- rare, but still give the citizen
      // a real outcome rather than a dead button.
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText });
        window.FTNUI?.showToast?.("Share options opened.", "success");
        return { ok: true, method: "web-share" };
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        window.FTNUI?.showToast?.("Copied to clipboard -- paste where you want to share.", "success");
        return { ok: true, method: "clipboard" };
      }
      window.FTNUI?.showToast?.("Unable to share. Please try again.", "warning");
      return { ok: false, method: "none" };
    };

    try {
      if (window.FTNCivicMedia?.withShareButtonState) {
        await window.FTNCivicMedia.withShareButtonState(triggerButton, run);
        return;
      }
      await run();
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.warn("Reward card could not be shared.", error);
        window.FTNUI?.showToast?.("Unable to share. Please try again.", "warning");
      }
    }
  }

  /* ========================================================
     AUTO-WIRE: listens for reports.js's "report:created" event
     (a real DOM CustomEvent, see reports.js's own emit() helper) so this
     module stays fully self-contained -- reports.js needs no knowledge
     of rewards.js at all.
  ======================================================== */

  function bindRewardContainer(container) {
    // The click listener is only ever attached once per container -- it
    // must never capture caseNumber in its own closure, since a citizen
    // can submit a second report ("Report Another Situation") in the same
    // session without this listener being re-bound. Reading
    // container.dataset.currentCaseNumber fresh on every click (kept up to
    // date by the report:created handler below) avoids claims silently
    // attaching to a stale, earlier report's case number.
    if (!container || container.dataset.ftnRewardsBound === "true") return;
    container.dataset.ftnRewardsBound = "true";

    container.addEventListener("click", (event) => {
      const claimBtn = event.target.closest("[data-claim-reward]");
      if (claimBtn) {
        const record = claim(claimBtn.getAttribute("data-claim-reward"), {
          caseNumber: container.dataset.currentCaseNumber || ""
        });
        if (record) {
          if (record.alreadyClaimed) {
            window.FTNUI?.showToast?.("You've already claimed this reward -- here's your existing code.", "info");
          }
          renderClaimedCard(container, record);
        }
        return;
      }

      const saveBtn = event.target.closest("[data-reward-save]");
      if (saveBtn) {
        const record = currentClaim(container);
        if (record) saveCardToGallery(record, saveBtn);
        return;
      }

      const shareBtn = event.target.closest("[data-reward-share]");
      if (shareBtn) {
        const record = currentClaim(container);
        if (record) shareCard(record, shareBtn);
        return;
      }

      if (event.target.closest("[data-reward-done]")) {
        container.innerHTML = `<p class="helper-text reward-done-message">Thank you again for taking action for your community.</p>`;
      }

      if (event.target.closest("[data-qr-hub]")) {
        // See REWARDS_HUB_URL's comment -- reopens the in-app reward
        // chooser for now rather than navigating externally.
        renderChooser(container);
        return;
      }

      const previewCard = event.target.closest("[data-demo-preview]");
      if (previewCard) {
        // Intentionally not a claim flow -- see DEMO_PREVIEW_PARTNERS'
        // header comment. Informational only, never generates a reward
        // card/ID for one of these.
        window.FTNUI?.showToast?.(
          "This is a preview of a possible future partner. It isn't an active offer yet.",
          "info"
        );
      }
    });
  }

  // The claimed card doesn't keep its full record in the DOM (only the
  // rendered HTML) -- track the last claim per container instead of
  // re-parsing markup for Save/Share to read from.
  const LAST_CLAIM_BY_CONTAINER = new WeakMap();

  function currentClaim(container) {
    return LAST_CLAIM_BY_CONTAINER.get(container) || null;
  }

  document.addEventListener("report:created", (event) => {
    const report = event.detail?.report;
    const container = document.querySelector("#successRewardsContainer");
    if (!container) return;

    container.dataset.currentCaseNumber = report?.caseNumber || "";
    bindRewardContainer(container);

    renderUnlockCelebration(container, () => {
      renderChooser(container);
    });
  });

  const api = Object.freeze({
    VERSION,
    listPartners,
    getPartner,
    claim,
    readClaims,
    renderChooser,
    renderClaimedCard,
    generateCardImage
  });

  window.FTNRewards = api;
})();
