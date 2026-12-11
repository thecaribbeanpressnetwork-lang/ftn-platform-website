# Sando Connect mayoral review

Use [Sando Connect](https://sando-connect-pulse.ftn-platform-website.pages.dev/sando/connect/) on Cloudflare Pages. PR #92 tracks the `sando/connect-pulse` branch. Production deployment requires founder approval.

## Review walkthrough

1. Open the citizen app in CIVIC. Use Display and accessibility to select NEURAL and revisit the same controls.
2. Compare today and tomorrow's San Fernando forecast, then select 5, 7 or 10 days. The weather panel shows the model issue time and identifies a saved forecast when necessary.
3. Open Happening for local listings, Open City for published budget estimates, and Sando Pulse for dated municipal figures. The same-period homicide comparison is national and cites reporting on the TTPS briefing.
4. Start a report, review consent, and save an anonymous record. The 48 sample records and anything entered in review are isolated from production. Evidence and contact details stay on the device.
5. Open the report history, map and snapshot. Use the separate news tip form to verify the local-only newsroom workflow.

The dashboard source is under `docs/sando-connect/private-dashboard/`. Cloudflare blocks that directory and the GitHub Pages build excludes it. Keep dashboard files and derived exports off public deployment paths. Legacy Cloudflare deployment URLs have independent access controls.

## Build and verification

- Re-embed with `node scripts/embed-sando-connect.mjs <approved-stage-dir>`. The script stages Dashboard under the blocked docs path and reapplies the overlay. Keep any changed citizen files and their overlay copies identical.
- The service-worker cache is `sando-local-v18`. The Neural assets use `?v=nl-5`.
- The fixed-coordinate MET Norway adapter is `functions/sando/weather.js`. It is read-only and returns up to 10 available days with CC BY 4.0 attribution.
- The public content registry is `sando/connect/data/sando-content.json`. Check sources and dates before adding events. Keep venue listings distinct from dated activities. Primary municipal homicide counts and current venue hours remain unverified.

Use a local static server on port 8099 with Playwright, Chrome and axe-core. Run the browser suites sequentially. Set `CHROME` if Chrome is outside `/usr/bin/google-chrome`. Set `SANDO_SCREENSHOTS` to keep the audit output separate from checked-in screenshots.

```sh
node tests/sando-weather-adapter-audit.mjs
node tests/deployment-artifact-audit.mjs
node tests/sando-connect-pulse-audit.mjs
node tests/sando-neural-audit.mjs
SANDO_REVIEW_ORIGIN=http://127.0.0.1:8099 node tests/sando-review-intake-audit.mjs
```

For a hosted check, set `SANDO_REVIEW_ORIGIN` to the review origin and compare its `/version.json` to the Git commit. Confirm `/sando/weather` returns forecast JSON and that the dashboard and its assets return 404 without authentication. No production database credentials are needed.
