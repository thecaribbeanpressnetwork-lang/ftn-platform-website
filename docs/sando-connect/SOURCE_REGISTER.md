# Sando Pulse — source register

Machine-readable registry: `sando/connect/data/municipal-stats.json` (every record carries id, name,
value, unit, jurisdiction, source organisation, source URL, reference period, publication date,
verification date, classification, methodology, update frequency). Verified 2026-12-07.

Classification labels: LIVE, LATEST OFFICIAL, HISTORICAL, ESTIMATED, CALCULATED, DEMONSTRATION.

| Figure | Value | Class | Source |
|---|---|---|---|
| Population, 2011 Census (San Fernando city) | 48,838 | HISTORICAL | CSO 2011 Census (Redatam) |
| Population, 2000 Census | 55,419 | HISTORICAL | CSO 2000 Census |
| Change 2000–2011 | −6,581 (−11.87%) | CALCULATED | derived from the two census counts |
| Households, 2011 | 15,110 | HISTORICAL | CSO 2011 Census |
| Average household size | 3.2 | HISTORICAL | CSO 2011 Census |
| Female / male population | 25,047 / 23,791 | HISTORICAL | CSO 2011 Census |
| Electoral districts | 9 | LATEST OFFICIAL | Ministry of Rural Development and Local Government (RDLG) |
| City status | 18 Nov 1988 | HISTORICAL | RDLG |
| Land area | ~19 km² | ESTIMATED (low confidence) | Wikipedia (secondary); no CSO/Survey figure reached |
| Density | ~2,570 / km² | CALCULATED | 2011 count ÷ estimated area, low confidence |
| FY2027 recurrent estimate, San Fernando City Corporation | TT$212,337,300 | LATEST OFFICIAL | Parliament of T&T Financial Scrutiny Unit (Budget Guide, Head 42), citing Ministry of Finance Draft Estimates of Recurrent Expenditure FY2027 |
| FY2026 original estimate | TT$136,000,000 | HISTORICAL | Ministry of Finance Draft Estimates (Statutory Boards and Similar Bodies) 2026; corroborated by Trinidad Guardian |
| FY2026 revised figure | TT$157.2m | ESTIMATED (unverified) | Trinidad Express reporting Head 42; not used in calculations |
| FY2027 all corporations, recurrent | TT$2,090,050,100 | LATEST OFFICIAL | Parliament of T&T Financial Scrutiny Unit (Head 42) |
| FY2027 development programme | not available | ESTIMATED (hidden) | secondary reports conflict (TT$3.8m vs TT$0.8m); no primary document |
| Registered electors | not available | hidden | EBC figure not retrieved; not estimated |

## Budget clock
- Fiscal year 1 Oct – 30 Sep (FY2027 = 365 days, FY2028 = 366). Annual TT$212,337,300; monthly ÷12 =
  TT$17,694,775; daily ÷365 = TT$581,746.03; per second ÷86,400 = TT$6.7332.
- Per resident uses the 2011 count (TT$4,347.79) — labelled as such; population has likely changed.
- Year over year vs FY2026 original: +TT$76,337,300 (+56.13%).
- The moving figure is labelled **illustrative allocation pace**: not spending, debt or cash received.
- Actual expenditure and the recurrent/development split are shown as *not published / not verified*.

## Not integrated (honest gaps)
- TTMS (Trinidad & Tobago Meteorological Service) was not accessible: weather uses MET Norway (model forecast) and is
  labelled not official.
- No verified live feed for road closures or garbage collection: ticker links to the notices page.
- Urban area versus municipal boundary: only city-level (municipal) census figures are used.


## Neural Layer additions (verified 2026-12-07)
Full records with URLs are in `sando/connect/data/sando-content.json`.
- Events: Visit Trinidad (Carnival 2027 dates, 8–9 Feb 2027); Ministry of Education schools Panorama schedule (no 2027 schedule published).
- After Dark: Naparima Bowl (Ministry of Tourism, Culture and the Arts), Skinner Park (Pan On The Net), Mannie Ramjohn Stadium (FIFA+). Hours not verified.
- Legends: Hasely Crawford, Noor Hassanali, Sam Selvon, Adrian Cola Rienzi, with per-record sources.
- National: CSO annual murders 2015–2024 (via `/data/crime-statistics.json`); Central Bank monthly USD/TTD (via `/data/fx-usd-ttd.json`).
- Weather: MET Norway Locationforecast 2.0 (api.met.no, CC BY 4.0, identifying User-Agent, via `/sando/weather`); TTMS linked only. Open-Meteo no longer used.
- National murders (secondary): Caribbean National Weekly reporting TTPS November figures, retrieved 2026-12-07; same-window 01 Jan–30 Nov, 306 (prior year 336, baseline 563). Primary TTPS release not retrieved. The earlier police figure of 120 is stale and must never be shown as current.
