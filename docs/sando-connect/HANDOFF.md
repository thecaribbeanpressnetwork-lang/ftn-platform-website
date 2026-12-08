# Sando Connect — engineering handoff (PR #92, 2026-12-07)

Branch `sando/connect-pulse`; preview https://sando-connect-pulse.ftn-platform-website.pages.dev/sando/connect/. Do not merge or deploy to production without founder approval. Budget US$0.

## Architecture
- `sando/connect/` is a generated embed of the private Community Connect app (read-only upstream). Our changes live in `scripts/sando-connect-overlay/` and are re-applied by `scripts/embed-sando-connect.mjs`. **After any edit under `sando/connect/`, copy the file into the overlay directory** (`index.html` ↔ `index.html.overlay`).
- Neural layer: `sando/connect/sando-neural.js` (v1.1.0) + `sando-neural.css`. Public API `SandoNeural`: `mount`, `openSheet(id,{tab})`, `closeSheet`, `_internals`.
- Editions/themes: `data-edition` civic|neural × `data-theme` day|night × `data-contrast` × `data-fx`. Prefs key `sando_neural_prefs_v1`; weather cache `sando_neural_wx_v2`.
- Pulse: `sando-pulse.js` shares the single `/sando/weather` fetch (`window.__sandoWxP`).
- Weather adapter: `functions/sando/weather.js` (Cloudflare Pages Function, runs ahead of static files). Fixed coordinates, no query string, 3h/24h cache.
- Content: `sando/connect/data/sando-content.json` (events, venues, legends, nationalComparison). Every record needs a source and verification date.
- Service worker cache `sando-local-v15`; asset query `?v=nl-2`. Bump both when assets change.

## Run tests (sequentially, never two browser audits at once)
```
python3 -m http.server 8099   # from repo root
node tests/sando-neural-audit.mjs > /tmp/neural.out
node tests/sando-weather-adapter-audit.mjs
node tests/sando-connect-pulse-audit.mjs
```
Chrome at `/usr/bin/google-chrome`; Playwright 1.55 + axe-core. The weather audit step is wired into `.github/workflows/functional-release.yml`.

## Open items
1. Founder approval of Civic vs Neural (default is Civic).
2. Approve merge of the new server-side weather adapter.
3. Primary TTPS source for the murder comparison (currently secondary, labelled REPORTED).
4. Verified events/venue hours/licensed photos need a data owner at the Corporation.
5. Untested: re-embed reproducibility, preview `/sando/weather`, real devices. `/ricardogill` overflow unreproduced.

## Rules kept
No age profiling or tracking; consent only on report/news-tip action; review-mode isolation; no shared schema or other FTN product changed; founder email never sent anywhere.
