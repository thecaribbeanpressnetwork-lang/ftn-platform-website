# Sando Connect — Neural Layer: FTN Universe integration matrix

Verified 2026-12-07. Scope: Sando Connect only. "Read-only" means the Neural Layer reads a public
file or API and writes nothing back. Nothing here changes Radio, Screen, FTN Events, Mission
Control, Community Connect source or the Mayor's Ops Dashboard (which is not linked anywhere).

| Capability | Source | Mode | Classification shown | Status |
|---|---|---|---|---|
| Clock, date, AST, sunrise/sunset | Device clock rendered in America/Port_of_Spain; NOAA solar equation (`SandoPulse._internals.sunTimes`) | Calculated in browser | CALCULATED | Working |
| Weather now / today / tomorrow / 7 days | MET Norway Locationforecast 2.0 (CC BY 4.0), fixed San Fernando coordinates 10.28/-61.47 | Same-origin Pages Function `/sando/weather` (identifying User-Agent, 3h cache, 24h stale fallback); one shared fetch per page, also used by Sando Pulse | FORECAST (model) | Built and tested locally (5/5). Live only on the PR preview and after merge; **new server code** |
| Official weather warnings | TTMS (metoffice.gov.tt/warnings) | Link only | none | **Not integrated.** The panel says it does not read TTMS and that a model forecast is not a warning |
| Happening in Sando | `data/sando-content.json` events registry (sourced records only) | Read-only, auto-expiry in browser | LATEST OFFICIAL | Working. One verified event (Carnival 2027 dates). No FTN Events feed is wired: `/events/` exposes no machine-readable file. |
| Sando After Dark | `data/sando-content.json` venues | Read-only | LATEST OFFICIAL | 3 venues, none with verified hours; each says tonight is not confirmed. Restaurants, live music, cinema, markets, nightlife: explicit "not yet verified" |
| Sando Legends / Did You Know | `data/sando-content.json` legends + factoids (each with source and verification date) | Read-only | HISTORICAL / LATEST OFFICIAL | 4 people, 2 milestones, 6 facts. No licensed photographs |
| Young Sando | `data/sando-content.json` categorised official links | Read-only | n/a | 6 categories; gaps listed |
| Sando Pulse | `data/municipal-stats.json` via `SandoPulse` (reused, not rebuilt) | Read-only | per figure | Working, now includes FORECAST class |
| Open City | `municipal-stats.json` + `sando-content.json` `openCity` | Read-only | CALCULATED / LATEST OFFICIAL | Budget Clock kept. FY2027 recurrent TT$212,337,300; FY2026 original TT$136,000,000. Adapter is ready (`openCity.adapter.publications`, empty) |
| National Pulse: murders | `sando-content.json` `nationalComparison.murders` (secondary: Caribbean National Weekly reporting TTPS; primary not retrieved) | Read-only | REPORTED | Same-window 01 Jan–30 Nov comparison: 306 vs 336 (baseline 563). The stale 120 is never shown as current. Shared `crime-statistics.json` untouched |
| National Pulse: FX | `/data/fx-usd-ttd.json` (Central Bank, monthly) | Read-only (existing FTN file) | LATEST OFFICIAL | Monthly, not a live market rate |
| National alerts, inflation, jobs, fuel | none | — | — | **Not connected**; stated as such on screen |
| Watch TTT | https://www.ttt.live/ | External link, no embed | n/a | Working; no rebroadcast |
| City website / councillors / directory / services | ftnplatform.org/sando/ pages | Links | n/a | Working. Crest links to the City site |
| Report flow, Track reports, City map | Existing Connect modules (`FTNUI.showSection`) | Reused | n/a | Working; consent now requested here |
| Mayor's Ops Dashboard | — | Not linked | — | Verified absent from the rendered page by test |

## Added in final refinement
| Opportunities / Culture sheets | FTN Opportunities and Events pages | Links only, read-only | n/a | Working; no data copied or altered |
| Radio, Screen, Riddim, Kaiso | FTN product routes | Links only | n/a | Working; unchanged |

## Open decisions for the founder
1. **Weather.** Open-Meteo removed. MET Norway is free with commercial use allowed (CC BY 4.0 attribution shown). The adapter is new server code and needs approval to merge. No spend.
2. **TTMS.** No public machine feed was found. Official warnings stay a link until access exists.
3. **Events / venues / legends photos.** Coverage is intentionally thin. Fuller coverage needs
   source permissions or a data-entry owner at the Corporation.
