
    (function () {
      "use strict";

      function qs(selector) {
        return document.querySelector(selector);
      }

      function qsa(selector) {
        return Array.from(document.querySelectorAll(selector));
      }

      function showSection(section) {
        if (window.FTNUI && typeof window.FTNUI.showSection === "function") {
          window.FTNUI.showSection(section);
          return;
        }

        var map = {
          home: "#homeSection",
          dashboard: "#dashboardSection",
          report: "#reportSection",
          activity: "#feedSection",
          feed: "#feedSection",
          history: "#reportHistorySection",
          labs: "#ftnLabsSection",
          appreciation: "#communityAppreciationSection",
          launch: "#previewLaunchSection",
          success: "#successSection"
        };

        qsa("[data-section], .panel, #previewLaunchSection").forEach(function (el) {
          el.hidden = true;
          el.classList.add("hidden");
          el.classList.remove("is-active");
        });

        var target = qs(map[section] || section);
        if (target) {
          target.hidden = false;
          target.classList.remove("hidden");
          target.classList.add("is-active");
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }

      function bind(id, fn) {
        var el = document.getElementById(id);
        if (!el || el.dataset.ftnIndexBound === "true") return;
        el.dataset.ftnIndexBound = "true";
        el.addEventListener("click", function (event) {
          event.preventDefault();
          fn(event, el);
        });
      }

      function domCopyFallback(text) {
        try {
          var textarea = document.createElement("textarea");
          textarea.value = text;
          textarea.setAttribute("readonly", "");
          textarea.style.position = "fixed";
          textarea.style.opacity = "0";
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand("copy");
          document.body.removeChild(textarea);
          return true;
        } catch (error) {
          return false;
        }
      }

      function copyText(text) {
        // navigator.clipboard.writeText can reject (e.g. WebView clipboard
        // permission denied) -- always resolve, never leave the caller
        // with an unhandled rejection, and fall back to a DOM-based copy
        // so the citizen still gets a working "Copy Text" action.
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text).catch(function () {
            return domCopyFallback(text);
          });
        }
        return Promise.resolve(domCopyFallback(text));
      }

      function shareText(title, text) {
        if (navigator.share) {
          return navigator.share({ title: title, text: text }).catch(function () {
            return copyText(text);
          });
        }
        return copyText(text);
      }

      function generateBrief() {
        if (window.FTNExecutiveBrief && window.FTNExecutiveBrief.refresh) {
          window.FTNExecutiveBrief.refresh();
        }
        if (window.FTNDashboard && window.FTNDashboard.refreshDashboard) {
          window.FTNDashboard.refreshDashboard({ reason: "button" });
        }
        updateShareBriefAvailability();
      }

      function updateShareBriefAvailability() {
        // Share only becomes available once there's an actual brief to
        // share -- avoids presenting Generate and Share as two equally
        // "ready" actions when there may be nothing to share yet.
        var shareBtn = qs("#shareExecutiveBriefBtn");
        if (!shareBtn) return;
        var hasBrief = Boolean(window.FTNExecutiveBrief && window.FTNExecutiveBrief.current && window.FTNExecutiveBrief.current());
        shareBtn.disabled = !hasBrief;
      }

      function searchReport() {
        var input = qs("#issueSearchInput");
        var value = (input && input.value || "").trim();
        if (!value) return;

        var report =
          (window.FTNReports && window.FTNReports.findReport && window.FTNReports.findReport(value)) ||
          (window.FTNDashboard && window.FTNDashboard.findReport && window.FTNDashboard.findReport(value));

        if (!report) {
          if (window.FTNNotifications && window.FTNNotifications.warning) {
            window.FTNNotifications.warning("No matching report found on this device.");
          }
          return;
        }

        showSection("activity");
        setTimeout(function () {
          var card = document.querySelector('[data-case-number="' + report.caseNumber + '"]');
          if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 150);
      }

      function bindAll() {
        qsa("[data-section-target]").forEach(function (el) {
          if (el.dataset.ftnSectionBound === "true") return;
          el.dataset.ftnSectionBound = "true";
          el.addEventListener("click", function (event) {
            event.preventDefault();
            showSection(el.getAttribute("data-section-target"));
          });
        });

        // NOTE (RC3 repair): previewModeBtn / liveModeBtn click handling is now owned
        // exclusively by ui.js -> bindModeControls(). Binding it here as well caused
        // duplicate listeners firing on every mode switch (double refreshes, and the
        // button's active/pressed visual state falling out of sync with actual mode).
        // Do not re-add a click bind for these two buttons in this inline script.

        // NOTE: foundingPatriotBtn carries data-home-action="founder" and is bound
        // exclusively by home.js -> bindEvents(document) -> openFounder(). A second
        // id-based binding here previously duplicated every call to
        // FTNPreview.openFounderRegistration(), which opens a native prompt() when
        // no registration modal exists -- one tap produced two "First name:"
        // prompts back to back. Do not re-add a click bind for this button here.

        // explorePreviewBtn, startBtn, viewBtn, dashboardReportBtn,
        // dashboardActivityBtn, submitAnotherBtn, returnDashboardBtn, and
        // viewReportHistoryBtn all carry data-section-target and are
        // already bound by the generic [data-section-target] loop above.
        // Individual id-based binds here previously duplicated every
        // section-navigation click.

        bind("issueSearchBtn", searchReport);
        bind("generateExecutiveBriefBtn", generateBrief);

        bind("shareExecutiveBriefBtn", function (event, el) {
          if (window.FTNExecutiveBrief && window.FTNExecutiveBrief.share) window.FTNExecutiveBrief.share(undefined, el);
        });

        // Covers the case where the brief auto-generated from existing
        // report data before this bind ran (reports:updated/dashboard
        // kernel events), so Share is already correctly enabled rather
        // than waiting for a Generate tap that isn't actually needed.
        setTimeout(updateShareBriefAvailability, 500);

        // executive-brief.js's generate() re-runs automatically whenever
        // integration.js refreshes off new report activity (not just on
        // the manual "Generate Brief" tap above) -- previously Share
        // stayed disabled after one of those auto-refreshes until the
        // citizen also happened to tap Generate. executive-brief.js only
        // emits this through FTNKernel (no matching DOM CustomEvent), so
        // this listens at the kernel level rather than via
        // document.addEventListener.
        if (window.FTNKernel && window.FTNKernel.listen) {
          window.FTNKernel.listen("executiveBrief:generated", updateShareBriefAvailability);
        }

        bind("shareLastReportBtn", function (event, el) {
          var reports = window.FTNReports && window.FTNReports.getReports ? window.FTNReports.getReports() : [];
          if (reports[0] && window.FTNReports && window.FTNReports.shareReport) window.FTNReports.shareReport(reports[0], el);
        });

        // Routed through window.FTNShare so these get the same branded
        // image + real share-sheet/clipboard/failure outcome every other
        // share type gets -- these two previously called the page's own
        // bare shareText() helper, which never produced a branded image
        // and, on any device without navigator.share, silently fell back
        // to a clipboard copy with no toast/feedback at all.
        bind("shareMostImprovedBtn", function (event, el) {
          if (window.FTNShare && window.FTNShare.shareAward) {
            window.FTNShare.shareAward(null, { triggerButton: el });
            return;
          }
          shareText("Sando Connect", "Community improvement rankings will update as reports are resolved.");
        });

        bind("shareMostReportedBtn", function (event, el) {
          var node = qs("#mostReportedCommunityText");
          var text = node ? node.textContent : "Community activity is being updated.";
          if (window.FTNShare && window.FTNShare.shareAward) {
            window.FTNShare.shareAward({ title: "Highest Reporting Activity", text: text }, { triggerButton: el });
            return;
          }
          shareText("Sando Connect", text);
        });

        bind("shareAppreciationBtn", function (event, el) {
          if (window.FTNShare && window.FTNShare.sharePositiveStory) {
            window.FTNShare.sharePositiveStory(null, { triggerButton: el });
            return;
          }
          var title = (qs("#appreciationTitle") && qs("#appreciationTitle").value) || "Community Appreciation";
          var community = (qs("#appreciationCommunity") && qs("#appreciationCommunity").value) || "";
          var message = (qs("#appreciationMessage") && qs("#appreciationMessage").value) || "";
          shareText("Community Appreciation", ["Sando Connect", title, community, message].filter(Boolean).join("\n"));
        });

        bind("copyAppreciationBtn", function () {
          var title = (qs("#appreciationTitle") && qs("#appreciationTitle").value) || "Community Appreciation";
          var community = (qs("#appreciationCommunity") && qs("#appreciationCommunity").value) || "";
          var message = (qs("#appreciationMessage") && qs("#appreciationMessage").value) || "";
          copyText(["Sando Connect", title, community, message].filter(Boolean).join("\n")).then(function (ok) {
            if (window.FTNNotifications && window.FTNNotifications.notify) {
              window.FTNNotifications.notify({
                type: ok === false ? "warning" : "success",
                message: ok === false ? "Unable to share. Please try again." : "Copied to clipboard -- paste where you want to share."
              });
            }
          });
        });

        // betaFeedbackBtn is bound exclusively by app.js's bindFeedbackButton()
        // (prompt -> local feedback queue -> confirmation toast). A leftover
        // binding here previously fired navigator.share() on the same click,
        // so every tap opened a share sheet and a prompt dialog at once.
      }

      document.addEventListener("DOMContentLoaded", bindAll);
      document.addEventListener("app:ready", bindAll);
      document.addEventListener("ui:ready", bindAll);

      window.FTNIndexBridge = {
        showSection: showSection,
        bindAll: bindAll
      };
    })();
  