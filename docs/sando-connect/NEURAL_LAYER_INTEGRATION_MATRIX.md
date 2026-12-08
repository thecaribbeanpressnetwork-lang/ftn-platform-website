# Sando Connect — Neural Layer: FTN Universe integration matrix

Verified 2026-12-07. Scope: Sando Connect only. "Read-only" means the Neural Layer reads a public
file or API and writes nothing back. Nothing here changes Radio, Screen, FTN Events, Mission
Control, Community Connect source or the Mayor's Ops Dashboard (which is not linked anywhere).

| Capability | Source | Mode | Classification shown | Status |
|---|---|---|---|---|
| Clock, date, AST, sunrise/sunset | Device clock rendered in America/Port_of_Spain; NOAA solar equation (`SandoPulse._internals.sunTimes`) | Calculated in browser | CALCULATED | Working |
| Weather now / today / tomorrow / 7 days | Open-Meteo API, San Fernando coordinates only (10.2796, -61.4684) | Read-only call from the browser, 15-minute cache, saved fallback | LIVE (current), FORECAST (daily) | Working. **Licence decision needed** (see below) |
| Official weather warnings | TTMS (metoffice.gov.tt/warnings) | Link only | none | **Not integrated.** The panel says it does not read TTMS and that a model forecast is not a warning |
| Happening in Sando | `data/sando-content.json` events registry (sourced records only) | Read-only, auto-expiry in browser | LATEST OFFICIAL | Working. One verified event (Carnival 2027 dates). No FTN Events feed is wired: `/events/` exposes no machine-readable file. |
| Sando After Dark | `data/sando-content.json` venues | Read-only | LATEST OFFICIAL | 3 venues, none with verified hours; each says tonight is not confirmed. Restaurants, live music, cinema, markets, nightlife: explicit "not yet verified" |
| Sando Legends / Did You Know | `data/sando-content.json` legends + factoids (each with source and verification date) | Read-only | HISTORICAL / LATEST OFFICIAL | 4 people, 2 milestones, 6 facts. No licensed photographs |
| Young Sando | `data/sando-content.json` categorised official links | Read-only | n/a | 6 categories; gaps listed |
| Sando Pulse | `data/municipal-stats.json` via `SandoPulse` (reused, not rebuilt) | Read-only | per figure | Working, now includes FORECAST class |
| Open City | `municipal-stats.json` + `sando-content.json` `openCity` | Read-only | CALCULATED / LATEST OFFICIAL | Budget Clock kept. FY2027 recurrent TT$212,337,300; FY2026 original TT$136,000,000. Adapter is ready (`openCity.adapter.publications`, empty) |
| National Pulse: murders | `/data/crime-statistics.json` (CSO annual 2015–2024) | Read-only (existing FTN file) | HISTORICAL | 2024 vs 2023, calendar years. **Same-date YTD comparison unavailable**; the 2026 police figure has been flat for 105 days and is shown as not current |
| National Pulse: FX | `/data/fx-usd-ttd.json` (Central Bank, monthly) | Read-only (existing FTN file) | LATEST OFFICIAL | Monthly, not a live market rate |
| National alerts, inflation, jobs, fuel | none | — | — | **Not connected**; stated as such on screen |
| Watch TTT | https://www.ttt.live/ | External link, no embed | n/a | Working; no rebroadcast |
| City website / councillors / directory / services | ftnplatform.org/sando/ pages | Links | n/a | Working. Crest links to the City site |
| Report flow, Track reports, City map | Existing Connect modules (`FTNUI.showSection`) | Reused | n/a | Working; consent now requested here |
| Mayor's Ops Dashboard | — | Not linked | — | Verified absent from the rendered page by test |

## Open decisions for the founder
1. **Open-Meteo licence.** The free tier is for non-commercial use (under 10,000 calls a day) and
   needs CC BY 4.0 attribution (shown). A municipal/commercial deployment may need their paid plan.
   No spend has been made. Alternative: TTMS data if they grant access.
2. **TTMS.** No public machine feed was found. Official warnings stay a link until access exists.
3. **Events / venues / legends photos.** Coverage is intentionally thin. Fuller coverage needs
   source permissions or a data-entry owner at the Corporation.
