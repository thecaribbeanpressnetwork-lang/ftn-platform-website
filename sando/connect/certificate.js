/* ==========================================================
   FTN Platform — Sando Connect
   certificate.js
   Version: 1.0.0 Founding Member Certificate

   Purpose:
   - Renders an official-looking digital certificate the moment a citizen
     completes Founding Member registration, and lets them save it to
     their gallery or share it -- entirely offline/local (no Supabase
     dependency yet; the founder record it reads is already stored by
     preview.js, this module doesn't create a second copy of the data).
   - Deliberately mirrors rewards.js's own card generation pattern
     (canvas layout, native Media plugin save, Web Share fallback) rather
     than inventing a new one -- same visual language (1080x1350 canvas,
     same gold-on-dark premium styling), same save/share reliability.
     Kept as its own small self-contained copy rather than importing from
     rewards.js so neither file has to know the other exists (this app
     has no bundler/module system to share code between classic scripts
     cleanly, and duplicating ~60 lines of proven save/share logic is
     safer than reaching into another module's private closure).

   Listens for:
   - "founder:registered" (DOM CustomEvent, dispatched by preview.js's
     registerFounder(), same emit pattern as reports.js's
     "report:created" that rewards.js already listens for)

   Browser Global:
   - window.FTNCertificate
========================================================== */

(function () {
  "use strict";

  const CONFIG = window.FTN_CONFIG || {};
  const QR_FALLBACK_URL = "https://ftnplatform.org";

  const VERSION = "1.0.0-founder-certificate";

  const TAGLINE = "The Future of Our Communities Begins With Us.";
  const SIGNATURE_LINE = "Citizens United. Communities Improved. Trinidad and Tobago Stronger. 🇹🇹";
  const VERIFICATION_STATEMENT =
    "This certifies that the individual named above is an officially recognized Founding Member of Sando Connect, one of the first citizens to help shape the platform for San Fernando.";

  // Same physical assets rewards.js already ships and references -- no new
  // artwork required. QR currently points at the same not-yet-live
  // Rewards/verification hub every other QR in this app points at; see
  // rewards.js's own REWARDS_HUB_URL comment for why that's not fabricated
  // to look more finished than it is.
  const QR_CODE_IMAGE = "assets/rewards/logos/qr-code.png";
  const FTN_LOGO = "assets/rewards/logos/FaceTheNation-With-RicardoAntoine.png";
  // No separate "Community Connect" wordmark file exists in this project --
  // the app icon is the real, already-shipped mark for Community Connect,
  // so it's used here rather than inventing a new logo asset. icon-256.webp
  // gives ~3.4x resolution for the 76px canvas draw below (crisp on
  // retina share exports) at a fraction of icon-512.png's 1.87MB size.
  const CC_LOGO = "assets/icons/icon-256.webp";

  const SIGNATORY_NAME = "Ricardo Antoine";
  const SIGNATORY_TITLE = "Founder & Host, Face The Nation";

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function buildQRDataUrl() {
    if (window.FTNCivicMedia?.buildQRCanvas) {
      try {
        return window.FTNCivicMedia.buildQRCanvas(CONFIG.WEBSITE_URL || QR_FALLBACK_URL, 300).toDataURL("image/png");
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

  function fitText(ctx, text, maxWidth, weight, startSize, minSize) {
    let size = startSize;
    while (size > minSize) {
      ctx.font = `${weight} ${size}px sans-serif`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    }
    return size;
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

  // A generic seal drawn from shapes -- not a copy of any real
  // organization's mark, just this certificate's own decorative badge of
  // authenticity (concentric rings + curved "OFFICIAL FOUNDING MEMBER"
  // text + a center star).
  function drawSeal(ctx, cx, cy, radius) {
    ctx.save();
    ctx.strokeStyle = "rgba(244,196,48,0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "rgba(244,196,48,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(244,196,48,0.12)";
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 12, 0, Math.PI * 2);
    ctx.fill();

    // Curved ring text, top half.
    const ringText = "COMMUNITY CONNECT • OFFICIAL •";
    const ringRadius = radius - 20;
    ctx.font = "700 10px sans-serif";
    ctx.fillStyle = "#f4c430";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const chars = ringText.split("");
    const anglePerChar = Math.PI / chars.length;
    let angle = -Math.PI / 2 - (anglePerChar * (chars.length - 1)) / 2;
    chars.forEach((char) => {
      ctx.save();
      ctx.translate(cx + ringRadius * Math.cos(angle), cy + ringRadius * Math.sin(angle));
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillText(char, 0, 0);
      ctx.restore();
      angle += anglePerChar;
    });

    // Five-point star, center.
    ctx.fillStyle = "#f4c430";
    ctx.beginPath();
    const spikes = 5;
    const outerR = radius * 0.34;
    const innerR = outerR * 0.5;
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i++) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.lineTo(cx, cy - outerR);
    ctx.closePath();
    ctx.fill();

    ctx.textBaseline = "alphabetic";
    ctx.restore();
  }

  function formatJoinDate(isoString) {
    const date = new Date(isoString || Date.now());
    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  }

  /* ========================================================
     ON-SCREEN PREVIEW (fast HTML/CSS -- the canvas below is only built
     lazily, on Save/Share, exactly like rewards.js's claimed-card pattern)
  ======================================================== */

  function renderCertificate(container, founder) {
    if (!container || !founder) return;

    const memberName = founder.firstName || "Founding Member";
    const joinDate = formatJoinDate(founder.joinedAt);

    container.innerHTML = `
      <div class="founder-certificate-card" id="founderCertificateCard">
        <div class="founder-certificate-card__logos">
          <img src="${escapeHtml(FTN_LOGO)}" alt="Face The Nation logo" onerror="this.style.visibility='hidden'" />
          <span class="founder-certificate-card__divider" aria-hidden="true"></span>
          <img src="${escapeHtml(CC_LOGO)}" alt="Sando Connect logo" onerror="this.style.visibility='hidden'" />
        </div>

        <div class="founder-certificate-card__seal" aria-hidden="true">
          <span>Official</span>
        </div>

        <p class="founder-certificate-card__eyebrow">Official Founding Member Certificate</p>
        <p class="founder-certificate-card__intro">This certifies that</p>
        <h2 class="founder-certificate-card__name">${escapeHtml(memberName)}</h2>
        <p class="founder-certificate-card__number">${escapeHtml(founder.displayNumber || "")}</p>
        ${joinDate ? `<p class="founder-certificate-card__date">Joined ${escapeHtml(joinDate)}</p>` : ""}

        <p class="founder-certificate-card__statement">${escapeHtml(VERIFICATION_STATEMENT)}</p>

        <button type="button" class="reward-qr-code founder-certificate-card__qr" data-certificate-qr aria-label="Sando Connect QR code">
          <img src="${escapeHtml(buildQRDataUrl())}" alt="Scan to visit the Sando Connect / FTN website" />
        </button>

        <div class="founder-certificate-card__signature">
          <span class="founder-certificate-card__signature-name">${escapeHtml(SIGNATORY_NAME)}</span>
          <span class="founder-certificate-card__signature-title">${escapeHtml(SIGNATORY_TITLE)}</span>
        </div>

        <p class="founder-certificate-card__tagline">${escapeHtml(TAGLINE)}</p>

        <p class="reward-save-status" aria-live="polite" data-certificate-save-status></p>

        <div class="founder-certificate-card__actions">
          <button type="button" class="primary small" data-certificate-save>SAVE TO GALLERY</button>
          <button type="button" class="secondary small" data-certificate-share>SHARE CERTIFICATE</button>
          <button type="button" class="secondary small" data-certificate-home>RETURN HOME</button>
        </div>
      </div>
    `;

    container.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ========================================================
     EXPORTABLE CANVAS (used for Save to Gallery / Share only -- same
     1080x1350 reference size as rewards.js's buildCardCanvas, so a saved
     certificate and a saved reward card look like they belong to the same
     app, not two different products).
  ======================================================== */

  async function buildCertificateCanvas(founder) {
    const width = 1080;
    const height = 1350;

    const scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);

    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, "#17191f");
    bg.addColorStop(1, "#07080a");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    window.FTNCivicMedia?.drawWatermark?.(ctx, width, height);

    const glow = ctx.createRadialGradient(width / 2, 300, 40, width / 2, 300, 560);
    glow.addColorStop(0, "rgba(244,196,48,0.16)");
    glow.addColorStop(1, "rgba(244,196,48,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Professional double-border frame.
    ctx.strokeStyle = "rgba(244,196,48,0.55)";
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, width - 44, height - 44);
    ctx.strokeStyle = "rgba(244,196,48,0.25)";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(34, 34, width - 68, height - 68);

    ctx.textAlign = "center";

    // Dual logo row.
    const [ftnLogo, ccLogo] = await Promise.all([loadImage(FTN_LOGO), loadImage(CC_LOGO)]);
    const logoY = 74;
    const logoSize = 76;
    if (ftnLogo) drawImageContain(ctx, ftnLogo, width / 2 - 130 - logoSize, logoY, logoSize, logoSize);
    if (ccLogo) drawImageContain(ctx, ccLogo, width / 2 + 130, logoY, logoSize, logoSize);

    // Official seal, top-right of the logo row.
    drawSeal(ctx, width / 2, logoY + logoSize / 2, 62);

    ctx.fillStyle = "#f4c430";
    ctx.font = "800 24px sans-serif";
    ctx.fillText("OFFICIAL FOUNDING MEMBER CERTIFICATE", width / 2, 220);

    ctx.fillStyle = "#b6c0cf";
    ctx.font = "500 22px sans-serif";
    ctx.fillText("This certifies that", width / 2, 270);

    const memberName = founder.firstName || "Founding Member";
    ctx.fillStyle = "#ffffff";
    const nameSize = fitText(ctx, memberName, width - 160, 900, 64, 34);
    ctx.font = `900 ${nameSize}px sans-serif`;
    ctx.fillText(memberName, width / 2, 350);

    ctx.fillStyle = "#f4c430";
    ctx.font = "700 30px sans-serif";
    ctx.fillText(founder.displayNumber || "", width / 2, 405);

    const joinDate = formatJoinDate(founder.joinedAt);
    if (joinDate) {
      ctx.fillStyle = "#8a93a3";
      ctx.font = "500 24px sans-serif";
      ctx.fillText(`Joined ${joinDate}`, width / 2, 445);
    }

    ctx.fillStyle = "#b6c0cf";
    ctx.font = "500 24px sans-serif";
    wrapCanvasText(ctx, VERIFICATION_STATEMENT, width / 2, 500, width - 220, 32);

    // Large, reliably scannable QR -- the whole point of this certificate
    // per spec is that it must NOT be a tiny corner icon. Real, per-render
    // QR generated by civic-media.js (encodes the actual FTN website),
    // not the old static placeholder image.
    const qrBox = { x: width / 2 - 150, y: 620, size: 300 };
    if (window.FTNCivicMedia?.drawQR) {
      ctx.fillStyle = "#ffffff";
      roundRect(ctx, qrBox.x - 16, qrBox.y - 16, qrBox.size + 32, qrBox.size + 32, 20);
      ctx.fill();
      window.FTNCivicMedia.drawQR(ctx, CONFIG.WEBSITE_URL || QR_FALLBACK_URL, qrBox.x, qrBox.y, qrBox.size);
    } else {
      const qrImg = await loadImage(QR_CODE_IMAGE);
      if (qrImg) {
        ctx.fillStyle = "#ffffff";
        roundRect(ctx, qrBox.x - 16, qrBox.y - 16, qrBox.size + 32, qrBox.size + 32, 20);
        ctx.fill();
        drawImageContain(ctx, qrImg, qrBox.x, qrBox.y, qrBox.size, qrBox.size);
      } else {
        ctx.strokeStyle = "rgba(255,255,255,0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        roundRect(ctx, qrBox.x, qrBox.y, qrBox.size, qrBox.size, 16);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "#8a93a3";
        ctx.font = "700 30px sans-serif";
        ctx.fillText("QR", width / 2, qrBox.y + qrBox.size / 2 - 4);
      }
    }

    // Digital signature area -- a stylized signature block, not a scanned
    // signature image (no such asset exists); common, legitimate practice
    // for a digital certificate.
    const sigY = 1010;
    ctx.strokeStyle = "rgba(255,255,255,0.25)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 160, sigY);
    ctx.lineTo(width / 2 + 160, sigY);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "italic 700 40px 'Brush Script MT', cursive, sans-serif";
    ctx.fillText(SIGNATORY_NAME, width / 2, sigY - 16);

    ctx.fillStyle = "#8a93a3";
    ctx.font = "600 20px sans-serif";
    ctx.fillText(SIGNATORY_TITLE, width / 2, sigY + 32);

    ctx.fillStyle = "#f4c430";
    ctx.font = "italic 600 26px sans-serif";
    wrapCanvasText(ctx, TAGLINE, width / 2, sigY + 100, width - 200, 32);

    ctx.fillStyle = "#5a6272";
    ctx.font = "500 20px sans-serif";
    wrapCanvasText(ctx, SIGNATURE_LINE, width / 2, height - 60, width - 160, 26);

    return canvas;
  }

  async function generateCertificateImage(founder) {
    const canvas = await buildCertificateCanvas(founder);
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  /* ========================================================
     SAVE / SHARE -- same native-Media-first, Web-Share-fallback,
     download-last chain as rewards.js's saveCardToGallery/shareCard.
  ======================================================== */

  const CERTIFICATE_ALBUM_NAME = "Sando Connect";

  function nativeMediaPlugin() {
    if (!window.Capacitor?.isNativePlatform?.()) return null;
    return window.Capacitor.Plugins?.Media || null;
  }

  async function getOrCreateAlbumIdentifier(Media) {
    const { albums } = await Media.getAlbums();
    const existing = albums.find((album) => album.name === CERTIFICATE_ALBUM_NAME);
    if (existing) return existing.identifier;

    await Media.createAlbum({ name: CERTIFICATE_ALBUM_NAME });
    const { albums: refreshed } = await Media.getAlbums();
    return refreshed.find((album) => album.name === CERTIFICATE_ALBUM_NAME)?.identifier || null;
  }

  function showSaveStatus(triggerButton, message, tone) {
    const status = triggerButton?.closest(".founder-certificate-card")?.querySelector("[data-certificate-save-status]");
    if (!status) return;
    status.textContent = message;
    status.classList.remove("is-good", "is-warning");
    status.classList.add(tone === "good" ? "is-good" : "is-warning");
  }

  async function saveCertificateToGallery(founder, triggerButton) {
    const originalLabel = triggerButton ? triggerButton.textContent : "";
    if (triggerButton) {
      triggerButton.disabled = true;
      triggerButton.textContent = "Preparing...";
    }

    try {
      const canvas = await buildCertificateCanvas(founder);
      const filename = `community-connect-founding-member-${founder.founderNumber || founder.displayNumber || "certificate"}`;

      const Media = nativeMediaPlugin();
      if (Media) {
        try {
          const dataUrl = canvas.toDataURL("image/png");
          const albumIdentifier = await getOrCreateAlbumIdentifier(Media);
          await Media.savePhoto({ path: dataUrl, albumIdentifier, fileName: filename });
          showSaveStatus(triggerButton, "✓ Certificate Saved", "good");
          return;
        } catch (nativeError) {
          console.warn("Native gallery save failed.", nativeError);
          showSaveStatus(triggerButton, "Unable to save automatically. Use Share to save your certificate.", "warning");
          return;
        }
      }

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      const file = new File([blob], `${filename}.png`, { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "Sando Connect Founding Member Certificate",
          text: `I'm ${founder.displayNumber || "a Founding Member"} of Sando Connect.`
        });
        showSaveStatus(triggerButton, "✓ Certificate Saved", "good");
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
      showSaveStatus(triggerButton, "✓ Certificate Saved", "good");
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.warn("Certificate could not be saved.", error);
        showSaveStatus(triggerButton, "Unable to save automatically. Use Share to save your certificate.", "warning");
      }
    } finally {
      if (triggerButton) {
        triggerButton.disabled = false;
        triggerButton.textContent = originalLabel || "SAVE TO GALLERY";
      }
    }
  }

  async function shareCertificate(founder, triggerButton) {
    const run = async () => {
      const canvas = await buildCertificateCanvas(founder);
      const filename = `community-connect-founding-member-${founder.founderNumber || "certificate"}`;
      const shareText = `I'm ${founder.displayNumber || "a Founding Member"} of Sando Connect. ${TAGLINE}`;
      const shareTitle = "Sando Connect Founding Member Certificate";

      // civic-media.js's shareCanvas() owns the full outcome chain (real
      // native share sheet via @capacitor/share, then web-share, then
      // clipboard, then a clear failure) and always shows its own toast --
      // no separate fallback needed here for the normal case.
      if (window.FTNCivicMedia?.shareCanvas) {
        const result = await window.FTNCivicMedia.shareCanvas(canvas, filename, {
          title: shareTitle,
          text: shareText,
          onSharing: () => showSaveStatus(triggerButton, "Sharing...", "good")
        });
        if (result?.ok) {
          showSaveStatus(triggerButton, result.method === "clipboard" ? "Copied to clipboard -- paste where you want to share." : "Shared successfully.", "good");
        } else if (!result?.cancelled) {
          showSaveStatus(triggerButton, "Unable to share. Please try again.", "warning");
        }
        return result;
      }

      // civic-media.js failed to load -- rare, but still give the citizen
      // a real outcome rather than a dead button.
      if (navigator.share) {
        await navigator.share({ title: shareTitle, text: shareText });
        showSaveStatus(triggerButton, "Shared successfully.", "good");
        return { ok: true, method: "web-share" };
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showSaveStatus(triggerButton, "Copied to clipboard -- paste where you want to share.", "good");
        return { ok: true, method: "clipboard" };
      }
      showSaveStatus(triggerButton, "Unable to share. Please try again.", "warning");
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
        console.warn("Certificate could not be shared.", error);
        showSaveStatus(triggerButton, "Unable to share. Please try again.", "warning");
      }
    }
  }

  /* ========================================================
     MODAL WIRING
  ======================================================== */

  let currentFounder = null;

  function openCertificateModal(founder) {
    const modal = document.querySelector("#founderCertificateModal");
    const content = document.querySelector("#founderCertificateContent");
    if (!modal || !content || !founder) return;

    currentFounder = founder;
    renderCertificate(content, founder);

    modal.hidden = false;
    modal.classList.add("is-open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeCertificateModal() {
    const modal = document.querySelector("#founderCertificateModal");
    if (!modal) return;
    modal.hidden = true;
    modal.classList.remove("is-open");
    modal.setAttribute("aria-hidden", "true");
  }

  function reopenSavedCertificate() {
    const founder = window.FTNPreview?.getFounder?.();
    if (founder) openCertificateModal(founder);
    return founder;
  }

  function bindEvents() {
    document.addEventListener("click", (event) => {
      if (event.target.closest("[data-certificate-close]")) {
        closeCertificateModal();
        return;
      }

      if (event.target.closest("[data-certificate-save]")) {
        if (currentFounder) saveCertificateToGallery(currentFounder, event.target.closest("[data-certificate-save]"));
        return;
      }

      if (event.target.closest("[data-certificate-share]")) {
        if (currentFounder) shareCertificate(currentFounder, event.target.closest("[data-certificate-share]"));
        return;
      }

      if (event.target.closest("[data-certificate-home]")) {
        closeCertificateModal();
        if (window.FTNUI?.showSection) {
          window.FTNUI.showSection("home");
        } else {
          document.querySelector("#homeSection")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }

      if (event.target.closest("[data-certificate-qr]")) {
        window.FTNUI?.showToast?.(
          "Online certificate verification isn't available yet. Your certificate is saved and valid on this device.",
          "info"
        );
      }
    });

    document.addEventListener("founder:registered", (event) => {
      const founder = event.detail?.founder;
      if (founder) openCertificateModal(founder);
    });
  }

  bindEvents();

  const api = Object.freeze({
    VERSION,
    openCertificateModal,
    closeCertificateModal,
    reopenSavedCertificate,
    buildCertificateCanvas,
    generateCertificateImage
  });

  window.FTNCertificate = api;
})();
