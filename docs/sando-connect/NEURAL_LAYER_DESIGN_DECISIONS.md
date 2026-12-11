# Sando Connect — Neural Layer: design decisions (final refinement, 2026-12-07)

Status: both editions built, awaiting founder approval. Preview: PR #92. Nothing is merged or deployed to production.

## 1. Two editions, one component set
- `data-edition` on `.nl-root` = `civic` (default) | `neural`. Combined with `data-theme` (day|night, auto by Port of Spain hour), `data-contrast` (high) and `data-fx` (reduced).
- All markup, JS behaviour, routes, consent and reporting are identical across editions. Only CSS tokens differ (`--nl-bg`, `--nl-glass`, `--nl-glass-2`, `--nl-sheet`, `--nl-fill`, `--nl-edge`, `--nl-edge-hi`, `--nl-accent`, `--nl-link`, `--nl-gold`, `--nl-shadow`, `--nl-rep-*`, `--nl-blur`).
- **Civic**: graphite/charcoal executive base, smoked glass, restrained emerald and champagne gold.
- **Neural**: near-black, transparent floating glass, layered shadows and bevels, diffuse emerald/cyan edge light.
- Neither edition uses hardware imagery, camera outlines, a device frame or heavy neon. The earlier device illusion and intro were removed.
- Choice is stored locally (`sando_neural_prefs_v1`: theme, fx, contrast, edition). Theme is never inferred from age; no profiling.

## 2. Compact homepage hierarchy (single pass, no duplicate nav)
crest + identity + display settings → status strip (clock, date, weather, forecast access) → Report an Issue (glass, 72px) → nav panel (auto-fit, 4 columns ≥560px, 8 ≥900px, 64px touch targets) → Sando Pulse + context → Happening in Sando → bottom dock (Home, Happening, Report, Open City, More).
The nav panel and the dock share no destination; the dock's Report shortcut is the one intentional persistent action.

## 3. Glass rules (lightest implementation)
No continuous animation; no full-screen filters; blur is one token and drops to none under `data-fx="reduced"` and for low-power defaults; Report is a suspended glass control (edge light + shadow), not an illuminated plastic button. Sheets use opaque `--nl-sheet` so page text never shows through.

## 4. Weather
MET Norway Locationforecast 2.0 (CC BY 4.0, free, commercial use allowed) through a Pages Function adapter `functions/sando/weather.js` (browsers cannot set the required identifying User-Agent). Fixed San Fernando coordinates, 3h fresh / 24h stale cache, stale header on fallback, 503 otherwise, query string never read. Labelled FORECAST (model), never an observation or an official warning; TTMS stays a link. One shared fetch per page (`sharedWxFetch`).

## 5. Content truthfulness
Events registry is sourced-only; empty rows replaced by one compact truthful empty state plus verified upcoming items. Classifications: LATEST OFFICIAL, HISTORICAL, CALCULATED, RECURRING VENUE, REPORTED, FORECAST. No invented events, hours, photos or biographies.

## 6. Data integrity
The stale national murder figure (120) is never shown as current. National Pulse shows a labelled same-window comparison (01 Jan–30 Nov: 306 vs 336 prior year, 563 baseline) from a secondary source (Caribbean National Weekly reporting TTPS), classification REPORTED, with limits text and retrieval date. Visible location label is "San Fernando". Budget allocation, calculated equivalent and actual expenditure remain separately labelled.

## 7. Not changed
Shared `data/crime-statistics.json`, FTN Events, Radio, Screen, Riddim, Kaiso, shared DB schemas, Community Connect and Mission Control source.
