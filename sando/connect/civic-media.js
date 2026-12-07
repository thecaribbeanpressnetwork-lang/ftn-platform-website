/* ==========================================================
   FTN Platform — Sando Connect
   civic-media.js
   Version: 1.0.0 Branded Share Media

   Purpose:
   - Single shared place that turns a real destination (almost always
     CONFIG.WEBSITE_URL) into an actual scannable QR code, and turns a
     small content description into a branded, on-image "Community
     Connect" share card -- so a report, brief, reward, certificate, or
     news tip shared out of this app looks like it came from Community
     Connect, not a plain, unbranded screenshot or text blob.
   - QR rendering is built on assets/vendor/qrcode/qrcode.js (Kazuhiko
     Arase's "qrcode-generator", vendored locally, unmodified -- same
     local-vendoring pattern this app already uses for Leaflet). Every
     other QR image in this app before this file existed was a single
     static placeholder PNG (assets/rewards/logos/qr-code.png) pointing
     nowhere real; this generates a genuine per-call QR that actually
     encodes CONFIG.WEBSITE_URL (or whatever real value is passed in),
     never a fabricated deep link to a page that doesn't exist.
   - Save/share of the resulting canvas reuses the same native-Media
     -first, Web-Share-files-second, download-last fallback chain
     certificate.js and rewards.js already established and proved
     reliable -- kept here as one shared copy so every future share
     surface gets it for free instead of re-pasting it again.

   Browser Global:
   - window.FTNCivicMedia
========================================================== */

"use strict";

(function () {
  const CONFIG = window.FTN_CONFIG || {};
  const WEBSITE_URL = CONFIG.WEBSITE_URL || "https://ftnplatform.org";

  const APP_NAME = "Sando Connect";
  const TAGLINE = "Report. Connect. Improve.";
  const CC_LOGO = "assets/icons/icon-256.webp";
  const BRAND_BLUE = "#145ba7";
  const ALBUM_NAME = "Sando Connect";

  /* ========================================================
     01. QR RENDERING (assets/vendor/qrcode/qrcode.js)
  ======================================================== */

  function buildQRMatrix(text) {
    if (typeof window.qrcode !== "function") return null;
    // Type 0 = auto-select the smallest version that fits the data;
    // 'M' (~15% error correction) is the standard balance of density vs.
    // resilience to the print/screen/camera scan path a shared image
    // actually goes through -- 'L' saves a little space but tolerates
    // less smudging/glare, 'H' is overkill for a URL this short.
    const qr = window.qrcode(0, "M");
    qr.addData(String(text || WEBSITE_URL));
    qr.make();
    return qr;
  }

  // Draws a QR code (with a white quiet-zone card behind it) into an
  // existing canvas context at (x, y) sized to `boxSize` square pixels.
  // Kept dark-modules-on-white -- the single most scan-reliable
  // combination -- rather than tinting modules brand-red, which would
  // risk contrast low enough for a phone camera to misread in poor
  // light. Brand identity comes from the card around the QR, not the
  // QR's own pixels.
  function drawQR(ctx, text, x, y, boxSize) {
    const qr = buildQRMatrix(text);
    if (!qr) return false;

    const count = qr.getModuleCount();
    const quiet = Math.round(boxSize * 0.06);
    const inner = boxSize - quiet * 2;
    const cell = inner / count;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x, y, boxSize, boxSize);

    ctx.fillStyle = "#0a0a0c";
    for (let row = 0; row < count; row++) {
      for (let col = 0; col < count; col++) {
        if (!qr.isDark(row, col)) continue;
        ctx.fillRect(
          x + quiet + col * cell,
          y + quiet + row * cell,
          Math.ceil(cell) + 0.5,
          Math.ceil(cell) + 0.5
        );
      }
    }
    return true;
  }

  function buildQRCanvas(text, size = 600) {
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    drawQR(ctx, text, 0, 0, size);
    return canvas;
  }

  /* ========================================================
     02. SHARED CANVAS HELPERS (same primitives as certificate.js /
     rewards.js, kept as its own copy for the same no-module-system
     reason those two files already document)
  ======================================================== */

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // Breaks a single token that's wider than maxWidth on its own (a
  // long run-on word/URL with no spaces -- a citizen-typed community name
  // is free text, not guaranteed to contain any) into character-level
  // chunks that each fit. Space-based word wrapping below never catches
  // this case on its own, since its wrap check only fires once `line` is
  // already non-empty -- a single oversized word starting a fresh line
  // would otherwise be drawn unbroken, past the canvas edges.
  function splitLongToken(ctx, token, maxWidth) {
    if (ctx.measureText(token).width <= maxWidth) return [token];

    const chunks = [];
    let chunk = "";
    for (const char of token) {
      const testChunk = chunk + char;
      if (chunk && ctx.measureText(testChunk).width > maxWidth) {
        chunks.push(chunk);
        chunk = char;
      } else {
        chunk = testChunk;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 99) {
    const words = String(text || "").split(" ").flatMap((word) => splitLongToken(ctx, word, maxWidth));
    let line = "";
    let lines = 0;

    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      const testLine = line ? `${line} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && line) {
        if (lines >= maxLines - 1) {
          ctx.fillText(`${line}…`, x, y + lines * lineHeight);
          return lines + 1;
        }
        ctx.fillText(line, x, y + lines * lineHeight);
        line = word;
        lines += 1;
      } else {
        line = testLine;
      }
    }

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

  // Subtle ownership mark, not a second logo -- tiled diagonally across the
  // FULL card at low opacity so it sits under every layout variant (short
  // title, long community name, 2-line vs 6-line lists) without needing
  // per-layout positioning, and so cropping it out would have to cut
  // through the real content too (a corner-only mark could just be
  // cropped away cleanly).
  function drawWatermark(ctx, width, height) {
    ctx.save();
    ctx.globalAlpha = 0.055;
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 32px sans-serif";
    ctx.textAlign = "center";
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 8);
    const label = "COMMUNITY CONNECT   •   FTN PLATFORM";
    const rowGap = 92;
    const rows = 10;
    for (let i = 0; i < rows; i++) {
      ctx.fillText(label, 0, -((rows - 1) / 2) * rowGap + i * rowGap);
    }
    ctx.restore();
  }

  function formatGeneratedStamp(date = new Date()) {
    const datePart = date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const timePart = date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return `Generated ${datePart} · ${timePart}`;
  }

  /* ========================================================
     03. BRANDED SHARE CARD
     One consistent 1080x1350 template used for every content type that
     doesn't already have its own bespoke canvas (certificate.js and
     rewards.js keep theirs -- see 04 below for how they now source a
     real QR from this file instead of a static image).
  ======================================================== */

  async function buildBrandedShareCard(options = {}) {
    const {
      eyebrow = APP_NAME,
      title = "",
      lines = [],       // [{label, value}]
      qrValue = WEBSITE_URL,
      qrCaption = "Scan to join Sando Connect",
      hashtags = [],
      accent = BRAND_BLUE
    } = options;

    const width = 1080;
    const height = 1420;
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

    drawWatermark(ctx, width, height);

    const glow = ctx.createRadialGradient(width / 2, 260, 40, width / 2, 260, 560);
    glow.addColorStop(0, "rgba(225,6,19,0.18)");
    glow.addColorStop(1, "rgba(225,6,19,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = "rgba(225,6,19,0.45)";
    ctx.lineWidth = 4;
    ctx.strokeRect(22, 22, width - 44, height - 44);

    ctx.textAlign = "center";

    const ccLogo = await loadImage(CC_LOGO);
    const logoY = 70;
    const logoSize = 84;
    if (ccLogo) drawImageContain(ctx, ccLogo, width / 2 - logoSize / 2, logoY, logoSize, logoSize);

    ctx.fillStyle = accent;
    ctx.font = "800 22px sans-serif";
    ctx.fillText(String(eyebrow || APP_NAME).toUpperCase(), width / 2, logoY + logoSize + 44);

    ctx.fillStyle = "#ffffff";
    const titleSize = fitText(ctx, title || APP_NAME, width - 140, 900, 52, 30);
    ctx.font = `900 ${titleSize}px sans-serif`;
    const titleLines = wrapCanvasText(ctx, title || APP_NAME, width / 2, logoY + logoSize + 96, width - 140, titleSize + 10, 3);

    let cursorY = logoY + logoSize + 96 + titleLines * (titleSize + 10) + 30;

    ctx.font = "500 24px sans-serif";
    lines.slice(0, 6).forEach((row) => {
      if (!row || !row.value) return;
      if (row.label) {
        ctx.fillStyle = "#8a93a3";
        ctx.font = "600 20px sans-serif";
        ctx.fillText(String(row.label).toUpperCase(), width / 2, cursorY);
        cursorY += 30;
      }
      ctx.fillStyle = "#e6e9ee";
      ctx.font = "500 26px sans-serif";
      cursorY += (wrapCanvasText(ctx, String(row.value), width / 2, cursorY, width - 200, 32, 2) - 1) * 32;
      cursorY += 46;
    });

    // Large, reliably scannable QR -- the whole point of this card per
    // spec is that it must never be a tiny corner icon.
    const qrSize = 300;
    const qrBox = { x: width / 2 - qrSize / 2, y: Math.min(cursorY + 10, height - qrSize - 190), size: qrSize };
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, qrBox.x - 18, qrBox.y - 18, qrBox.size + 36, qrBox.size + 36, 22);
    ctx.fill();
    drawQR(ctx, qrValue, qrBox.x, qrBox.y, qrBox.size);

    ctx.fillStyle = "#b6c0cf";
    ctx.font = "600 22px sans-serif";
    ctx.fillText(qrCaption, width / 2, qrBox.y + qrBox.size + 56);

    const footerY = height - 130;
    ctx.strokeStyle = "rgba(255,255,255,0.15)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(width / 2 - 160, footerY - 40);
    ctx.lineTo(width / 2 + 160, footerY - 40);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = "700 24px sans-serif";
    ctx.fillText(APP_NAME, width / 2, footerY);

    ctx.fillStyle = "#8a93a3";
    ctx.font = "500 20px sans-serif";
    ctx.fillText(WEBSITE_URL, width / 2, footerY + 28);

    ctx.fillStyle = "#5a6272";
    ctx.font = "500 17px sans-serif";
    ctx.fillText("A Face The Nation Platform", width / 2, footerY + 54);
    ctx.fillText(formatGeneratedStamp(), width / 2, footerY + 76);

    if (hashtags.length) {
      ctx.fillStyle = "#464c58";
      ctx.font = "500 17px sans-serif";
      ctx.fillText(hashtags.slice(0, 4).map((tag) => `#${tag}`).join("  "), width / 2, footerY + 100);
    }

    return canvas;
  }

  /* ========================================================
     04. SAVE / SHARE (consolidated -- one copy for every caller)
  ======================================================== */

  function nativeMediaPlugin() {
    if (!window.Capacitor?.isNativePlatform?.()) return null;
    return window.Capacitor.Plugins?.Media || null;
  }

  function nativeSharePlugin() {
    if (!window.Capacitor?.isNativePlatform?.()) return null;
    return window.Capacitor.Plugins?.Share || null;
  }

  function nativeFilesystemPlugin() {
    if (!window.Capacitor?.isNativePlatform?.()) return null;
    return window.Capacitor.Plugins?.Filesystem || null;
  }

  function notify(message, type = "info") {
    if (window.FTNNotifications?.notify) { window.FTNNotifications.notify({ type, message }); return; }
    if (window.FTNUI?.showToast) { window.FTNUI.showToast(message, type); return; }
    console.log(`[FTN ${type}] ${message}`);
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        // Filesystem.writeFile wants raw base64 (no encoding option =
        // binary write) -- strip the "data:image/png;base64," prefix.
        const result = String(reader.result || "");
        const commaIndex = result.indexOf(",");
        resolve(commaIndex >= 0 ? result.slice(commaIndex + 1) : result);
      };
      reader.onerror = () => reject(reader.error || new Error("Could not read image data."));
      reader.readAsDataURL(blob);
    });
  }

  function fallbackCopyToClipboard(text) {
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

  async function getOrCreateAlbumIdentifier(Media) {
    const { albums } = await Media.getAlbums();
    const existing = albums.find((album) => album.name === ALBUM_NAME);
    if (existing) return existing.identifier;

    await Media.createAlbum({ name: ALBUM_NAME });
    const { albums: refreshed } = await Media.getAlbums();
    return refreshed.find((album) => album.name === ALBUM_NAME)?.identifier || null;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), "image/png"));
  }

  async function canvasToFile(canvas, filename) {
    const blob = await canvasToBlob(canvas);
    if (!blob) return null;
    return new File([blob], `${filename}.png`, { type: "image/png" });
  }

  async function saveCanvasToGallery(canvas, filename) {
    const Media = nativeMediaPlugin();
    if (Media) {
      try {
        const dataUrl = canvas.toDataURL("image/png");
        const albumIdentifier = await getOrCreateAlbumIdentifier(Media);
        await Media.savePhoto({ path: dataUrl, albumIdentifier, fileName: filename });
        return { ok: true, method: "native-gallery" };
      } catch (nativeError) {
        console.warn("Native gallery save failed.", nativeError);
      }
    }

    const file = await canvasToFile(canvas, filename);
    if (!file) return { ok: false, method: "none" };

    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    return { ok: true, method: "download" };
  }

  // Single share entry point for every one of the app's 10 share surfaces.
  // Every call resolves to exactly one of three outcomes, each with its
  // own one-time notify() call, so a citizen never taps Share and sees
  // nothing happen:
  //   1. "Share options opened."                                  (real share sheet)
  //   2. "Copied to clipboard -- paste where you want to share."  (clipboard fallback)
  //   3. "Unable to share. Please try again."                     (hard failure)
  //
  // Primary path is the native @capacitor/share plugin (real Android
  // Intent.ACTION_SEND share sheet via @capacitor/filesystem writing the
  // canvas to a temp file), not the web navigator.share API -- Android's
  // System WebView's support for navigator.share/canShare with file
  // attachments is version-dependent and not guaranteed to exist at all,
  // which is exactly why shares were previously silently falling back to
  // "Copied" or nothing. The web Share API is kept only as a progressive-
  // enhancement fallback for non-native (browser/PWA) contexts.
  async function shareCanvas(canvas, filename, { title, text, onSharing } = {}) {
    const Share = nativeSharePlugin();
    const Filesystem = nativeFilesystemPlugin();

    if (Share && Filesystem) {
      try {
        const blob = await canvasToBlob(canvas);
        if (!blob) throw new Error("Could not generate image.");

        const base64 = await blobToBase64(blob);
        const path = `${filename}-${Date.now()}.png`;
        await Filesystem.writeFile({ path, data: base64, directory: "CACHE" });
        const { uri } = await Filesystem.getUri({ path, directory: "CACHE" });

        onSharing?.();
        await Share.share({ title, text, files: [uri], dialogTitle: title });
        notify("Share options opened.", "success");

        // Best-effort cleanup once the receiving app has had time to read
        // the file -- not critical (Cache is OS-reclaimable), just tidy.
        window.setTimeout(() => {
          Filesystem.deleteFile({ path, directory: "CACHE" }).catch(() => {});
        }, 60000);

        return { ok: true, method: "native-share-sheet" };
      } catch (error) {
        // @capacitor/share's Android plugin rejects with exactly this
        // message when the user backs out of the OS chooser without
        // picking a target (RESULT_CANCELED) -- a normal, common choice,
        // not a failure. Treat it the same as the web-share AbortError
        // branch below: revert silently, do not fall through to the
        // clipboard fallback (which would copy text the user never asked
        // to copy) or flash "Unable to share" over a non-error.
        if (error?.message === "Share canceled") {
          return { ok: false, cancelled: true, method: "native-share-sheet" };
        }
        console.warn("Native share sheet failed, falling back to clipboard.", error);
        // Fall through to the clipboard fallback below -- a failed native
        // attempt is not itself a final outcome yet.
      }
    } else if (navigator.share) {
      try {
        const file = await canvasToFile(canvas, filename);
        onSharing?.();
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title, text });
        } else {
          await navigator.share({ title, text });
        }
        notify("Share options opened.", "success");
        return { ok: true, method: "web-share" };
      } catch (error) {
        if (error?.name === "AbortError") {
          return { ok: false, cancelled: true, method: "web-share" };
        }
        console.warn("Web share failed, falling back to clipboard.", error);
      }
    }

    try {
      const clipboardText = text || title || "";
      if (!clipboardText) throw new Error("Nothing to copy.");

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(clipboardText);
      } else {
        fallbackCopyToClipboard(clipboardText);
      }

      notify("Copied to clipboard -- paste where you want to share.", "success");
      return { ok: true, method: "clipboard" };
    } catch (error) {
      console.warn("Clipboard fallback failed.", error);
      notify("Unable to share. Please try again.", "warning");
      return { ok: false, method: "none" };
    }
  }

  // Standardizes what every Share button shows across its whole lifecycle
  // -- disabled + "Preparing..." the instant it's tapped, "Sharing..." once
  // the OS-level call actually starts, then exactly one of "Shared
  // successfully" / "Copied to clipboard" / "Unable to share" before
  // reverting to its original label. `run` receives a `markSharing()`
  // callback to call right before the OS-level share/clipboard call, and
  // must resolve to the same {ok, cancelled, method} shape every share
  // path in this app already returns. A cancelled share (user backed out
  // of the OS chooser) reverts silently -- that's not a failure worth
  // flashing "Unable to share" over.
  const BUTTON_LABEL = {
    preparing: "Preparing...",
    sharing: "Sharing...",
    shared: "Shared successfully",
    copied: "Copied to clipboard",
    failed: "Unable to share"
  };

  async function withShareButtonState(button, run) {
    if (!button) return run(() => {});

    const originalText = button.textContent;
    const originalDisabled = button.disabled;
    button.disabled = true;
    button.textContent = BUTTON_LABEL.preparing;

    const settle = (label) => {
      button.textContent = label;
      window.setTimeout(() => {
        button.textContent = originalText;
        button.disabled = originalDisabled;
      }, 2200);
    };

    try {
      const result = await run(() => { button.textContent = BUTTON_LABEL.sharing; });
      if (result?.cancelled) {
        button.textContent = originalText;
        button.disabled = originalDisabled;
      } else if (result?.ok) {
        settle(result.method === "clipboard" || result.method === "copy" ? BUTTON_LABEL.copied : BUTTON_LABEL.shared);
      } else {
        settle(BUTTON_LABEL.failed);
      }
      return result;
    } catch (error) {
      settle(BUTTON_LABEL.failed);
      throw error;
    }
  }

  window.FTNCivicMedia = {
    VERSION: "1.0.0-branded-share-media",
    buildQRMatrix,
    drawQR,
    buildQRCanvas,
    buildBrandedShareCard,
    canvasToBlob,
    canvasToFile,
    saveCanvasToGallery,
    shareCanvas,
    loadImage,
    wrapCanvasText,
    fitText,
    roundRect,
    drawImageContain,
    drawWatermark,
    formatGeneratedStamp,
    withShareButtonState
  };
})();
