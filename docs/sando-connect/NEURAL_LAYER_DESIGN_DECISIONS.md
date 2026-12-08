# Neural Layer — reusable design decisions (not rolled out beyond Sando Connect)

Recorded for a future shared Neural Layer design system. Nothing here is applied to other FTN products.

- **Invisibility principle.** The interface is the content; chrome is minimal, controls float, the dock has five items.
- **Device illusion = decoration.** An `aria-hidden` fixed SVG (stylised camera, board, battery, traces) behind translucent cards. It is an artistic simulation: no detection of the real device, no fingerprinting. Presets: universal, Samsung, iPhone, Xiaomi/Redmi, other Android; a wide "computing surface" at 900px and up. "Suggest a style" reads the user-agent only on tap, locally, and stores only the chosen style.
- **Materials.** Smoked glass (`--nl-glass`), charcoal, emerald, restrained cyan, champagne gold. Red/amber only for alerts. Day and night themes; high-contrast and reduced-effects variants remove blur, animation and the device layer.
- **CSS/SVG only.** No WebGL, canvas, video or camera. Blur is dropped in reduced mode for cheap phones.
- **Entrance.** About 2 seconds, tap to skip, once per session, disabled for reduced motion/high contrast.
- **Classification chips** on every figure: LIVE, LATEST OFFICIAL, HISTORICAL, FORECAST, CALCULATED, ESTIMATED, DEMONSTRATION. Static data is never LIVE.
- **Time-aware emphasis.** Phone layout reorders cards by Port of Spain time of day (morning weather, evening "tonight"); nothing is hidden. Desktop order is fixed.
- **Consent.** Public information first; consent is requested at the first action that collects data (report, news tip). Declining returns to the public page.
- **Honest emptiness.** A registry with no verified record shows "none verified", never filler.
- **Signature control.** REPORT AN ISSUE: large glass button with conic edge light, gloss, tactile press, 96px+ target.
