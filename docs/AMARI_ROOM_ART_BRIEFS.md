# Amari Inniss — six recording rooms: ChatGPT image briefs

Budget US$0. These briefs are for ChatGPT image generation (already part of the founder's subscription). Nothing has been generated or approved yet.

## Before you start (GUI steps)

1. Open a **new ChatGPT chat** for each room (keeps the rooms from blending).
2. Attach the approved Amari identity references to every chat. They are in the repo / handoff folder:
   - `assets/amari-inniss/amari-inniss-approved-headshot.webp`
   - `assets/amari-inniss/amari-approved-portrait-20261004.webp`
   - `assets/amari-inniss/amari-press-headshot-official.png`
3. Paste the **COMMON BLOCK**, then that room's block.
4. Ask for **one landscape image** (widest size ChatGPT offers, normally 1536 x 1024). Regenerate until Amari's face and beauty mark match the references.
5. Save each approved image **as the exact filename below** into `C:\Users\FGR\Documents\Codex\amari-studio-covers\room-masters\` (PNG, do not compress or screenshot).

| Room | Master filename | Minimum size |
|---|---|---|
| Soca & Carnival — The Live Room | `soca-carnival.png` | 1536 x 1024 (larger is better) |
| Reggae & Soul — The Dub Room | `reggae-soul.png` | same |
| Urban — The Control Room | `urban.png` | same |
| Country — The Songwriter's Room | `country.png` | same |
| Christmas — The Christmas Studio | `christmas.png` | same |
| New Year — The Midnight Studio | `new-year.png` | same |

## COMMON BLOCK (paste first, every room)

> Create ONE wide landscape, cinematic photographic image of Amari Inniss, the Trinidadian artist shown in the attached reference photos, inside a real professional recording studio. Keep her exact face, skin tone, and the beauty mark from the references. She must be physically present in the room and naturally interacting with the instruments or equipment, not a portrait pasted over a background. Photographic realism: natural light and shadow, correct scale and perspective, anatomically correct hands and proportions, accurately built instruments, believable studio equipment and microphone placement, real acoustic treatment. Compose for a website header: Amari in the **right half or centre-right** of the frame, the **left third calm and uncluttered** (a heading will sit there), and keep the important subjects in the **middle 60% of the height** so the image can also be cropped to a tall phone layout. No text, lettering, logos, signage or watermarks anywhere in the image. No distorted or melted instruments, no impossible room layouts, no extra people, no crowd.

## ROOM 1 — SOCA & CARNIVAL · The Live Room · `soca-carnival.png`

> Authentic Trinidadian soca live room. Properly mounted steelpan (tenor and double-second pans on stands), soca iron percussion, tassa drums, a professional drum kit, electric bass, keyboards, studio microphones, and visible acoustic treatment (diffuser panels, bass traps). Red, black and white accents (painted panels, instrument cases, a small Trinidad-red banner without text). Energetic but studio-appropriate lighting: warm key light with red accent kickers. Amari wears stylish contemporary Caribbean studio attire and is actively playing or moving to the music (for example striking a steelpan or leaning into a vocal mic with a pan behind her). Must feel unmistakably Trinidadian, not a generic Latin or American studio.

## ROOM 2 — REGGAE & SOUL · The Dub Room · `reggae-soul.png`

> Premium Caribbean roots reggae and dub studio. Analogue mixing console, reel-to-reel tape machine, authentic outboard effects (spring reverb, tape echo units), electric bass, electric guitar, a Hammond-style organ, African kete drums and other Caribbean hand percussion, warm wooden acoustic surfaces, properly installed studio monitors. Restrained red, gold and green accents only (a woven textile, small details); rich amber lighting. Amari is relaxed, soulful and comfortable, for example seated on a stool by the console or organ with a hand on the faders, easy expression. Authentic to roots reggae and dub culture without caricature of Rastafari and without nightclub styling.

## ROOM 3 — URBAN · The Control Room · `urban.png`

> Sophisticated contemporary urban production studio. Professional production workstation, drum machines, MIDI controllers, synthesizers, nearfield monitors, a vocal booth visible through glass with a condenser microphone and pop filter, graphite and charcoal acoustic panels, restrained violet and electric-blue lighting. Amari wears premium contemporary streetwear and is producing: hands on a drum machine or MIDI pads, or stepping toward the vocal booth. Communicates modern hip-hop, R&B and Caribbean urban production. Not a gaming room, not a nightclub.

## ROOM 4 — COUNTRY · The Songwriter's Room · `country.png`

> Intimate premium country recording studio. Acoustic guitars on stands, a pedal steel guitar, a fiddle resting nearby, an upright piano, vintage ribbon and tube microphones, natural timber acoustic treatment, warm leather furnishings, soft amber lighting, tasteful rustic details (a worn rug, a lamp). Amari wears authentic contemporary country-inspired attire without exaggerated costume (for example a denim jacket or simple western-cut shirt), seated with an acoustic guitar in mid-song. Songwriting, storytelling, organic performance. No saloon imagery, no cowboy-hat caricature.

## ROOM 5 — CHRISTMAS · The Christmas Studio · `christmas.png`

> Caribbean Christmas recording studio with unmistakable Trinidadian seasonal character (parang). Parang guitars, a cuatro, maracas / chac-chac, a box bass where appropriate, acoustic instruments, real recording gear (vocal microphone with pop filter, monitors, a small console). A tasteful Christmas tree, warm fairy lights, deep evergreen, burgundy and champagne-gold accents, subtle Caribbean touches (poinsettia, sorrel-red ribbon, ceramic ornaments). Warm, intimate session atmosphere. Amari wears tasteful festive studio attire (for example a burgundy or emerald knit with gold accents) and is singing or holding a cuatro. Not a snowy American scene, no Santa clutter, no cheap decorations.

## ROOM 6 — NEW YEAR · The Midnight Studio · `new-year.png`

> Sophisticated nighttime recording studio of reflection, celebration and new beginnings. A grand piano or high-quality studio grand, professional large-diaphragm microphones, premium recording equipment, instruments that fit her existing songs (piano, acoustic guitar, a small string section's chairs and stands), midnight-blue, black, silver and champagne-gold accents, subtle architectural lighting (recessed strips, a tall window with a city night view), a quiet touch of celebration (a single champagne flute on the piano, a soft glow). Cinematic nighttime atmosphere. Amari is elegant, reflective and celebratory, for example seated at the piano or standing at the microphone in an elegant dark outfit. No nightclub, no fireworks, no party decorations; it must stay a believable recording studio.

## After the images are approved (Claude does this)

For each room: `python3 scripts/ingest-amari-room-art.py <room-id> --alt "<description>"` then `node scripts/build-amari-universe.mjs && node scripts/build-amari-i18n.mjs --strict`. That produces, per room, a hashed desktop hero, mobile hero, tile thumbnail and social image, updates the single artwork registry (`studioRoom.art` in `assets/amari-inniss/catalogue.json`), and keeps the master in `GOVERNANCE/amari-room-masters/` (not deployed).
