# Sando Connect modernization — test report (2026-12-07)

Command: `node tests/sando-connect-pulse-audit.mjs` (Playwright 1.55 + axe-core, system Chrome,
local static server; `BASE_URL` overridable). Result: **19 / 19 passed**.

Viewports: 390×844 mobile (touch), 320×640, 1280×800 desktop. Device time zones forced to
Asia/Tokyo, America/Los_Angeles and Pacific/Auckland for the clock tests.

Covered: consent gate (compact, nothing pre-selected, Agree to all, individual consent, required
items block Continue, persistence, policy-version bump re-shows the gate, decline leaves to the City
Website and stores nothing); Back (history walk, direct entry, WhatsApp-style referrer, in-page Back,
Return to City Website links, cold start at a deep link); Boss Consulting exact sentence; registry
completeness and no-fabrication rules; San Fernando clock under foreign device zones; sunrise/sunset
sanity; fiscal-year and budget arithmetic (day 1, last day, FY2028 = 366 days, YoY, per second, per
resident); ticker pause/prev/next/link; rotator labels, source detail, historical values do not
move; auto-rotation runs normally and stops under reduced motion; Budget Clock labelling and gaps;
municipal jurisdiction filter; isolation (no Supabase traffic, no Mayor Ops link, allowed hosts only);
axe (WCAG 2.2 AA + best-practice, critical/serious) on gate, Pulse card, Pulse section, drawer;
no horizontal overflow.

Existing repo audits re-run: `csp-source-audit` pass (no inline scripts), `service-worker-policy-audit`
pass, `social-preview-audit` pass, `all-public-routes` 72 routes pass (run with system Chrome).

Defects found and fixed by this run: gate links lacked an underline (axe link-in-text-block); muted
metadata text was 4.3–4.4:1 contrast; test assumptions about hover-pause and registry size.

## Not tested / limits
- No physical-device or installed-PWA test; standalone behaviour was simulated.
- No screen-reader session; axe cannot catch everything.
- Open-Meteo weather depends on network; failure path degrades silently but was not forced in a test.
- Real citizen submissions and the production security gates were not exercised (disabled by design).

## Final refinement run (2026-12-07, local)
| Suite | Result |
|---|---|
| `node tests/sando-neural-audit.mjs` (both editions, day/night, 320/360/390/768/desktop, 200% text, keyboard, reduced motion, high contrast, offline/weather failure, theme persistence, consent accept/reject, nav, overflow, axe) | 33 / 33 |
| `node tests/sando-weather-adapter-audit.mjs` (shape, malformed rejection, User-Agent, fixed coordinates, cache, stale/503, hygiene) | 5 / 5 |
| `node tests/sando-connect-pulse-audit.mjs` (open-meteo removed from allowed hosts) | 19 / 19 |
| Static CI gates, sitemap, footer, deployment-artifact | exit 0 |

`/ricardogill` horizontal overflow: **not reproduced** on either the pre-Neural baseline or the PR head; recorded as unreproduced, no change made to that page.

### Not tested
- Preview `/sando/weather` response until pushed and deployed; MET behaviour under real rate limits.
- Re-embed reproducibility (private stage dir unavailable here).
- Physical devices, installed PWA, low-power real hardware, screen reader session.
- Real citizen submissions (disabled by design).
