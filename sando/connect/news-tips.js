/* ==========================================================
   FTN Platform — Sando Connect
   news-tips.js
   Version: 1.0.0 Preview

   Vanilla JavaScript only. No framework dependencies.

   Purpose:
   - A completely separate workflow from civic reports (reports.js).
   - Lets citizens send a news tip (optional video, description, location,
     contact) for FTN's newsroom -- not for agency response, not for
     Sando Connect's civic report pipeline.
   - Sando Connect remains neutral: this only queues tips with
     metadata locally. Distribution to any newsroom happens from a future
     backend, not from this app.
   - No email integration exists yet -- this builds the complete frontend
     and local queue structure so that integration is a backend-only
     change later.

   Browser Global:
   - window.FTNNewsTips
========================================================== */

(function () {
  "use strict";

  const VERSION = "1.0.0-preview";
  const CONFIG = window.FTN_CONFIG || {};
  const QUEUE_KEY = CONFIG.NEWS_TIP_QUEUE_KEY || "ftn_news_tips_queue_v1";
  const MAX_VIDEO_SIZE_MB = Number(CONFIG.maxNewsTipVideoSizeMb || 80);
  const MAX_VIDEO_DURATION_SEC = Number(CONFIG.maxNewsTipVideoDurationSec || 30);
  const MAX_PHOTOS = Number(CONFIG.maxNewsTipPhotos || 3);
  const MAX_PHOTO_SIZE_MB = Number(CONFIG.maxPhotoSizeMb || 5);
  const MAX_IMAGE_WIDTH = Number(CONFIG.maxImageWidth || 1600);
  const PHOTO_QUALITY = Number(CONFIG.photoQuality || 0.82);

  const STATE = {
    initialized: false,
    selectedVideo: null,
    selectedPhotos: [],
    location: null,
    els: {}
  };

  function init() {
    if (STATE.initialized) return api;

    cacheElements();
    bindForm();
    bindPhotos();
    bindVideo();
    bindLocation();

    if (window.FTNKernel) {
      FTNKernel.register?.("newsTips", api, { autoInit: false, meta: { version: VERSION } });
    }

    STATE.initialized = true;
    return api;
  }

  function cacheElements() {
    STATE.els = {
      form: document.getElementById("newsTipForm"),
      description: document.getElementById("newsTipDescription"),
      photoCamera: document.getElementById("newsTipPhotoCamera"),
      photoGallery: document.getElementById("newsTipPhotoGallery"),
      photoCounter: document.getElementById("newsTipPhotoCounter"),
      photoPreview: document.getElementById("newsTipPhotoPreview"),
      video: document.getElementById("newsTipVideo"),
      videoStatus: document.getElementById("newsTipVideoStatus"),
      locationBtn: document.getElementById("newsTipLocationBtn"),
      locationText: document.getElementById("newsTipLocationText"),
      name: document.getElementById("newsTipName"),
      contact: document.getElementById("newsTipContact"),
      submitBtn: document.getElementById("newsTipSubmitBtn"),
      success: document.getElementById("newsTipSuccess")
    };
  }

  /* ========================================================
     PHOTOS (same capture/compress pattern as reports.js's
     bindPhotos()/compressImage() -- kept as its own copy per this
     file's existing no-shared-module convention with reports.js)
  ======================================================== */

  function bindPhotos() {
    [STATE.els.photoCamera, STATE.els.photoGallery].forEach((input) => {
      if (!input || input.dataset.ftnNewsTipPhotoBound === "true") return;

      input.dataset.ftnNewsTipPhotoBound = "true";
      input.addEventListener("change", async () => {
        await addPhotoFiles(input.files);
        input.value = "";
      });
    });
  }

  async function addPhotoFiles(fileList) {
    const incoming = Array.from(fileList || []).filter((file) => file.type?.startsWith("image/"));
    const remaining = Math.max(0, MAX_PHOTOS - STATE.selectedPhotos.length);
    const selected = incoming.slice(0, remaining);

    if (incoming.length > selected.length) {
      notify(`Only ${MAX_PHOTOS} photos can be added to a news tip.`, "warning");
    }

    for (const file of selected) {
      if (file.size > MAX_PHOTO_SIZE_MB * 1024 * 1024) {
        notify(`Photo ${file.name} is larger than ${MAX_PHOTO_SIZE_MB}MB.`, "warning");
        continue;
      }

      try {
        const dataUrl = await compressImage(file);
        STATE.selectedPhotos.push({ id: createId(), name: file.name, type: file.type, size: file.size, dataUrl });
      } catch (error) {
        console.warn("Photo could not be processed.", error);
        notify("A selected photo could not be processed.", "warning");
      }
    }

    STATE.selectedPhotos = STATE.selectedPhotos.slice(0, MAX_PHOTOS);
    renderPhotoPreview();
  }

  function removePhoto(photoId) {
    STATE.selectedPhotos = STATE.selectedPhotos.filter((photo) => photo.id !== photoId);
    renderPhotoPreview();
  }

  function renderPhotoPreview() {
    const count = STATE.selectedPhotos.length;
    setText(STATE.els.photoCounter, count ? `${count}/${MAX_PHOTOS} photo${count === 1 ? "" : "s"} selected` : "No photos selected.");

    const target = STATE.els.photoPreview;
    if (!target) return;

    target.innerHTML = "";
    STATE.selectedPhotos.forEach((photo, index) => {
      const item = document.createElement("div");
      item.className = "photo-preview-item";
      item.dataset.photoId = photo.id;
      item.innerHTML = `
        <img src="${escapeHtml(photo.dataUrl)}" alt="Selected news tip photo ${index + 1}">
        <button type="button" class="photo-remove" aria-label="Remove photo">×</button>
      `;
      item.querySelector("button")?.addEventListener("click", () => removePhoto(photo.id));
      target.appendChild(item);
    });
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error || new Error("File could not be read."));
      reader.readAsDataURL(file);
    });
  }

  function compressImage(file) {
    return fileToDataUrl(file).then((dataUrl) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, MAX_IMAGE_WIDTH / img.width);
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", PHOTO_QUALITY));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    }));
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

  /* ========================================================
     VIDEO
  ======================================================== */

  // Duration can only be read after the browser loads the file's metadata --
  // resolves null (rather than rejecting) if duration can't be determined,
  // so a browser/webview quirk fails open instead of blocking a legitimate
  // video. Same approach as reports.js's probeVideoDuration().
  function probeVideoDuration(file) {
    return new Promise((resolve) => {
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;

      const url = URL.createObjectURL(file);
      const cleanup = () => {
        URL.revokeObjectURL(url);
        probe.removeAttribute("src");
      };

      probe.onloadedmetadata = () => {
        const duration = probe.duration;
        cleanup();
        resolve(Number.isFinite(duration) ? duration : null);
      };

      probe.onerror = () => {
        cleanup();
        resolve(null);
      };

      probe.src = url;
    });
  }

  function bindVideo() {
    const input = STATE.els.video;
    if (!input || input.dataset.ftnNewsTipVideoBound === "true") return;

    input.dataset.ftnNewsTipVideoBound = "true";
    input.addEventListener("change", async () => {
      const file = input.files && input.files[0];
      if (!file) {
        clearVideo();
        return;
      }

      if (!file.type.startsWith("video/") && !/\.(mp4|mov|webm|3gp|mkv)$/i.test(file.name || "")) {
        notify("That file doesn't look like a video. Please choose a video file.", "warning");
        input.value = "";
        clearVideo();
        return;
      }

      if (file.size > MAX_VIDEO_SIZE_MB * 1024 * 1024) {
        notify(`Video is larger than ${MAX_VIDEO_SIZE_MB}MB. Please choose a shorter clip.`, "warning");
        input.value = "";
        clearVideo();
        return;
      }

      const duration = await probeVideoDuration(file);
      if (duration !== null && duration > MAX_VIDEO_DURATION_SEC) {
        notify(`Video is longer than ${MAX_VIDEO_DURATION_SEC} seconds. Please choose a shorter clip.`, "warning");
        input.value = "";
        clearVideo();
        return;
      }

      STATE.selectedVideo = file;
      setText(STATE.els.videoStatus, `Video added: ${file.name} (${formatSize(file.size)}).`);
    });
  }

  function clearVideo() {
    STATE.selectedVideo = null;
    setText(STATE.els.videoStatus, "No video selected.");
  }

  function formatSize(bytes) {
    if (!bytes) return "0 KB";
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)}MB` : `${Math.round(bytes / 1024)}KB`;
  }

  /* ========================================================
     LOCATION (self-contained -- intentionally not sharing
     reports.js's location code, to keep the two workflows
     fully independent)
  ======================================================== */

  function bindLocation() {
    const button = STATE.els.locationBtn;
    if (!button || button.dataset.ftnNewsTipLocationBound === "true") return;

    button.dataset.ftnNewsTipLocationBound = "true";
    button.addEventListener("click", captureLocation);
  }

  function captureLocation() {
    if (!navigator.geolocation) {
      setText(STATE.els.locationText, "Location is not supported on this device.");
      return;
    }

    setText(STATE.els.locationText, "Finding approximate location…");

    navigator.geolocation.getCurrentPosition(
      (position) => {
        STATE.location = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          source: "gps",
          capturedAt: new Date().toISOString()
        };
        setText(STATE.els.locationText, `Approximate location added (accuracy ~${Math.round(position.coords.accuracy || 0)}m).`);
      },
      () => {
        setText(STATE.els.locationText, "Location could not be determined. You can still send the tip without it.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }

  /* ========================================================
     SUBMIT
  ======================================================== */

  function bindForm() {
    const form = STATE.els.form;
    if (!form || form.dataset.ftnNewsTipBound === "true") return;

    form.dataset.ftnNewsTipBound = "true";
    form.addEventListener("submit", submitTip);
  }

  function submitTip(event) {
    event?.preventDefault();
    if (!window.FTNAgreement?.hasCurrent()) return;

    const description = collapseSpaces(STATE.els.description?.value || "");
    const name = collapseSpaces(STATE.els.name?.value || "");
    const contact = String(STATE.els.contact?.value || "").trim();

    if (!description && !STATE.selectedVideo && !STATE.selectedPhotos.length && !STATE.location) {
      notify("Add a description, photo, video, or location so we have something to go on.", "warning");
      return;
    }

    const tip = buildTipRecord({ description, name, contact });
    if (!enqueueTip(tip)) {
      notify("This device could not save the tip. Try again with fewer attachments.", "error");
      return;
    }

    notify("News tip saved on this device.", "success");
    resetForm();
    if (STATE.els.success) STATE.els.success.hidden = false;

    emit("newsTip:created", { tip });
  }

  function buildTipRecord({ description, name, contact }) {
    return {
      id: createId(),
      createdAt: new Date().toISOString(),
      description,
      photos: STATE.selectedPhotos.map((photo) => ({ id: photo.id, name: photo.name, type: photo.type, size: photo.size, dataUrl: photo.dataUrl })),
      hasVideo: Boolean(STATE.selectedVideo),
      video: STATE.selectedVideo
        ? {
            fileName: STATE.selectedVideo.name,
            fileSize: STATE.selectedVideo.size,
            fileType: STATE.selectedVideo.type
          }
        : null,
      location: STATE.location,
      reporterName: name || null,
      reporterContact: contact || null,
      // No real backend exists yet -- "queued_local" means this tip is
      // saved on-device only. Future integration hooks: a backend sync
      // step should read this queue, upload the video (STATE.selectedVideo
      // itself is intentionally NOT persisted to localStorage -- video
      // blobs belong in IndexedDB/backend upload, not localStorage), flip
      // uploadStatus to "synced", and hand off to a newsroom queue.
      uploadStatus: "queued_local",
      ...(CONFIG.LOCAL_REVIEW ? {} : { deviceMetadata: collectDeviceMetadata() })
    };
  }

  function collectDeviceMetadata() {
    // Anonymous and operational only. Reuses the same on-device install ID
    // reports.js generates (ftn_device_id_v1) rather than minting a second
    // one -- both are the same anonymous device, not a real identity.
    return {
      platform: navigator.platform || "unknown",
      userAgent: navigator.userAgent || "unknown",
      language: navigator.language || "unknown",
      timezone: Intl.DateTimeFormat?.().resolvedOptions?.().timeZone || "unknown",
      online: navigator.onLine,
      appVersion: VERSION,
      installId: localStorage.getItem(CONFIG.deviceIdKey || "ftn_device_id_v1") || "unknown"
    };
  }

  // No mode check existed anywhere in this file -- a tip submitted while
  // merely previewing the app queued up identically to a real tip meant
  // for the newsroom. Namespacing the queue key (same ftn_demo_*/
  // ftn_live_* convention reports.js/rewards.js use) keeps preview
  // submissions out of the real queue without needing to touch
  // submitTip()'s own logic.
  function getMode() {
    return window.FTNKernel?.getState?.("mode") || window.FTNApp?.getMode?.() || "preview";
  }

  function queueKey() {
    return QUEUE_KEY.replace(/^ftn_/, getMode() === "live" ? "ftn_live_" : "ftn_demo_");
  }

  function enqueueTip(tip) {
    const queue = getQueue();
    queue.push(tip);
    return writeJson(queueKey(), queue);
  }

  function getQueue() {
    return readJson(queueKey(), []);
  }

  function clearQueue() {
    writeJson(queueKey(), []);
  }

  function resetForm() {
    STATE.els.form?.reset?.();
    STATE.selectedVideo = null;
    STATE.selectedPhotos = [];
    STATE.location = null;
    setText(STATE.els.videoStatus, "No video selected.");
    setText(STATE.els.locationText, "Location not added.");
    if (STATE.els.video) STATE.els.video.value = "";
    renderPhotoPreview();
  }

  /* ========================================================
     HELPERS
  ======================================================== */

  function collapseSpaces(value) {
    return String(value || "").replace(/\s+/g, " ").trim();
  }

  function setText(el, value) {
    if (el) el.textContent = value;
  }

  function createId() {
    return `tip_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  function notify(message, type = "info") {
    if (window.FTNNotifications?.notify) return window.FTNNotifications.notify({ type, message });
    if (window.FTNUI?.showToast) return window.FTNUI.showToast(message, type);
    console.log(`[FTN ${type}] ${message}`);
  }

  function emit(name, payload = {}) {
    if (window.FTNKernel?.emit) window.FTNKernel.emit(name, payload);
    document.dispatchEvent(new CustomEvent(name, { detail: payload }));
  }

  const api = Object.freeze({
    VERSION,
    init,
    getQueue,
    clearQueue,
    submitTip
  });

  window.FTNNewsTips = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
