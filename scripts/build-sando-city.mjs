// Generates the redesigned San Fernando review pages from one structured dataset, and applies the shared
// header/footer to every other top-level /sando page. Run: node scripts/build-sando-city.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY_HALL, COUNCIL_SOURCE, COUNCIL_RETRIEVED, CEO, MEMBERS, COMMUNITIES, DIRECTORY, INITIATIVES } from './sando-city-data.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'sando');
const BASE = 'https://ftnplatform.org/sando/';
const SHARE = BASE + 'assets/san-fernando-share-v3.jpg';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const write = (f, s) => writeFileSync(join(ROOT, f), s);

mkdirSync(join(ROOT, 'assets/data'), { recursive: true });
write('assets/data/council.json', JSON.stringify({ source: COUNCIL_SOURCE, retrieved: COUNCIL_RETRIEVED, cityHall: CITY_HALL, ceo: CEO, members: MEMBERS }, null, 2));
write('assets/data/directory.json', JSON.stringify({ updated: '2026-12-07', entries: DIRECTORY }, null, 2));
write('assets/data/communities.json', JSON.stringify({ note: 'Names taken from official district titles; boundaries not asserted.', communities: COMMUNITIES }, null, 2));

const NAV = [['services.html', 'Services'], ['council.html', 'Council'], ['mayors-corner.html', 'Mayor’s Corner'], ['directory.html', 'Directory'], ['health.html', 'Health'], ['explore.html', 'Explore']];
const header = (cur) => `<aside class="review" aria-label="Independent review notice">Independent FTN review site. Not an official City publication. <a href="about.html">About this preview</a></aside>
<header class="mast"><div class="wrap"><a href="index.html" class="brand"><img src="assets/crest-192.webp" alt="" width="44" height="43"><span>City of San Fernando<small>Trinidad &amp; Tobago</small></span></a>
<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
<nav id="site-nav" class="nav" aria-label="Main navigation">${NAV.map(([h, t]) => `<a href="${h}"${h === cur ? ' aria-current="page"' : ''}>${t}</a>`).join('')}<a class="button gold" href="report.html#sando-connect">Report an issue</a></nav></div></header>`;
const trail = `<nav class="trail" aria-label="Page navigation"><div class="wrap"><a href="index.html" data-back data-fallback="index.html">← Back</a><a href="index.html">Home</a></div></nav>`;
const footer = `<footer class="foot"><div class="wrap"><div class="foot-grid">
<div><h3>City of San Fernando</h3><p>Harris Promenade, San Fernando<br>Trinidad &amp; Tobago</p><a href="tel:${CITY_HALL.tel}">City Hall: ${CITY_HALL.display}</a><a href="contact.html">Contact City Hall</a></div>
<div><h3>Services</h3><a href="services.html">City services</a><a href="government-services.html">National services</a><a href="health.html">Health</a><a href="jobs.html">Jobs</a></div>
<div><h3>Your city</h3><a href="council.html">Mayor and council</a><a href="districts.html">Find my councillor</a><a href="directory.html">Business directory</a><a href="notices.html">Notices and events</a></div>
<div><h3>City channels</h3><a href="https://www.facebook.com/sancitycorp2016">Facebook</a><a href="https://www.instagram.com/sanfernandocitycorporation">Instagram</a><a href="https://www.tiktok.com/@sfcc.tt">TikTok</a><a href="about.html">Accessibility and privacy</a></div></div>
<small>Independent review site prepared by FTN. It is not an official City publication and has not been commissioned or adopted by the City Corporation. <a href="credits.html">Photo credits and information sources</a>.<br>Developed and powered by FTN.<span class="maint">Maintained by <img class="maint-logo" src="assets/boss-consulting-56.webp" srcset="assets/boss-consulting-56.webp 1x, assets/boss-consulting-112.webp 2x" alt="" width="23" height="22"> Boss Consulting &amp; Political Strategy Ltd.</span></small></div></footer>`;

function page({ file, title, desc, body, cur, home = false, extraHead = '', extraBody = '' }) {
  const url = BASE + (file === 'index.html' ? '' : file);
  const html = `<!doctype html>
<html lang="en-TT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:site_name" content="City of San Fernando on FTN"><meta property="og:url" content="${url}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SHARE}"><meta property="og:image:secure_url" content="${SHARE}"><meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="San Fernando crest beside Harris Promenade with the words In a healthy environment we will find strength">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${SHARE}">
<meta name="theme-color" content="#0f2742"><link rel="icon" type="image/webp" href="assets/crest-192.webp"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,400&family=Inter:wght@400;500;600;700&display=swap"><link rel="stylesheet" href="assets/site.css">${extraHead}<script defer src="assets/site.js"></script></head>
<body${home ? ' class="city-home"' : ''}><a class="skip" href="#main">Skip to main content</a>
${header(cur)}${home ? '' : trail}<main id="main">${body}</main>${footer}${extraBody}</body></html>`;
  write(file, html);
}
const head = (crumbs, h1, lead) => `<section class="pagehead"><div class="wrap"><p class="crumb"><a href="index.html">Home</a>${crumbs.map(([h, t]) => ` / ${h ? `<a href="${h}">${t}</a>` : t}`).join('')}</p><h1>${h1}</h1>${lead ? `<p>${lead}</p>` : ''}</div></section>`;
const mail = (e) => `<a class="chip" href="mailto:${e}">✉ ${esc(e)}</a>`;
const callChip = `<a class="chip call" href="tel:${CITY_HALL.tel}">☎ City Hall ${CITY_HALL.display}</a>`;
const contacts = (m) => `<div class="contact-line">${m.emails.map(mail).join('')}${callChip}</div><p class="note-small">Direct numbers are not listed publicly. Calls go to the City Hall main line.</p>`;
const person = (m, big = false) => `<article class="card person"><img class="portrait" data-portrait="${m.slug}" src="assets/people/${m.slug}-240.webp" width="240" height="240" alt="${esc(m.name)}" loading="lazy"><div><h3><a href="${m.page}">${esc(m.honorific ? m.honorific + ' ' : '')}${esc(m.name)}</a></h3><p class="district">${esc(m.role)} · ${m.districtSlug ? `<a href="district-${m.districtSlug}.html">${esc(m.district)}</a>` : esc(m.district)}</p>${contacts(m)}</div></article>`;
const ico = {
  report: 'M4 5h16v11H9l-5 4z M12 8v3 M12 14h.01', person: 'M4 20v-2a8 8 0 0 1 16 0v2 M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0', bin: 'M4 6h16 M8 6V3h8v3 M6 6l1 15h10l1-15 M10 10v7 M14 10v7',
  badge: 'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h4', build: 'M3 21h18 M5 21V9l7-6 7 6v12 M9 21v-6h6v6', doc: 'M7 3h8l4 4v14H7z M15 3v4h4 M10 12h6 M10 16h6',
  health: 'M12 21s-7-4.5-9-9a5 5 0 0 1 9-3 5 5 0 0 1 9 3c-2 4.5-9 9-9 9z', bulb: 'M9 18h6 M10 21h4 M12 3a6 6 0 0 0-4 10c1 1 1 2 1 3h6c0-1 0-2 1-3a6 6 0 0 0-4-10z',
  road: 'M8 3l-3 18 M16 3l3 18 M12 4v3 M12 11v3 M12 18v3', hall: 'M3 8l9-5 9 5H3z M5 10v8 M10 10v8 M14 10v8 M19 10v8 M3 21h18', trash: 'M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13',
};
const tile = (h, t, d, i, c) => `<a class="task ${c}" href="${h}"><span class="glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${ico[i]}"/></svg></span>${t}<small>${d}</small></a>`;
const SERVICES = [
  ['report.html#sando-connect', 'Report an issue', 'Potholes, drains, lights', 'report', 't5'], ['districts.html', 'Find my councillor', 'By community or district', 'person', 't1'],
  ['service-bulk-waste.html', 'Garbage and bulk waste', 'Collection and Environmental Control', 'trash', 't1'], ['service-food-badges.html', 'Food badges', 'Public Health requirements', 'badge', 't3'],
  ['service-building-planning.html', 'Building and planning', 'Approvals and enquiries', 'build', 't2'], ['government-services.html', 'Permits and national services', 'Licences, IDs, agencies', 'doc', 't4'],
  ['health.html', 'Health', 'Hospitals, clinics, registers', 'health', 't5'], ['service-water-electricity.html', 'Street lighting and utilities', 'Water and electricity contacts', 'bulb', 't3'],
  ['service-roads-drains.html', 'Roads and drainage', 'Local and national roads', 'road', 't6'], ['contact.html', 'City Hall', 'Hours, phone, directions', 'hall', 't2'],
];
const initCard = (i) => `<article class="card"><span class="status ${i.status.toLowerCase()}">${i.status}</span><h3 style="margin-top:.5rem">${esc(i.title)}</h3><p class="card-meta">${esc(i.date)}</p><p>${esc(i.body)}</p><p class="note-small">Source: <a href="${i.url}">${esc(i.source)}</a></p></article>`;

const mayor = MEMBERS[0];
const cats = [...new Set(DIRECTORY.map(d => d.category))];
const lead = MEMBERS.filter(m => m.group === 'leadership');

// ---------- HOME ----------
const PORTRAIT = 'assets/people/mayor-parris-executive.png';
const mayorPortrait = (cap = true) => `<div class="mp" data-mp><img src="${PORTRAIT}" alt="His Worship Robert Louis Parris, Mayor of San Fernando, black-and-white portrait" width="526" height="716"><div class="fallback" aria-hidden="true"><img class="crest" src="assets/crest-192.webp" alt="" width="192" height="189"></div>${cap ? '<div class="nameplate"><small>Mayor of San Fernando</small>Robert Louis Parris</div>' : ''}</div>`;
const QUICK = [['report.html#sando-connect', 'Report an issue', 'report'], ['districts.html', 'Find my councillor', 'person'], ['service-bulk-waste.html', 'Garbage', 'trash'], ['service-food-badges.html', 'Food badges', 'badge'], ['service-building-planning.html', 'Building', 'build'], ['contact.html', 'City Hall', 'hall']];
page({
  file: 'index.html', home: true, cur: 'index.html', title: 'City of San Fernando | Services, Council and Mayor’s Corner',
  desc: 'In a healthy environment we will find strength. Find city services, meet your councillor and follow the Mayor’s Corner. Independent FTN review site.',
  body: `<section class="hero2" aria-labelledby="city-title"><div class="wrap"><div>
<p class="kicker">Trinidad &amp; Tobago · The Southern Capital</p>
<h1 id="city-title">City of <em>San Fernando</em></h1>
<p class="motto2">In a healthy environment we will find strength.</p><p class="motto2-sub">Sanitas Fortis · City motto</p>
<p class="lead">Services, councillors, culture and commerce, gathered in one welcoming place for everyone in Sando.</p>
<form class="searchform" role="search" action="search.html" method="get"><label class="sr" for="q">Search city services</label><input id="q" name="q" type="search" placeholder="Search services…" autocomplete="off"><button class="button gold" type="submit">Search</button></form>
<div class="actions"><a class="button gold" href="report.html#sando-connect">Report an issue</a><a class="button light" href="districts.html">Find my councillor</a></div></div>
<figure class="arch"><div class="frame"><img class="main" src="assets/ed-hero-promenade-900.webp" srcset="assets/ed-hero-promenade-600.webp 600w, assets/ed-hero-promenade-900.webp 900w" sizes="(max-width:1000px) 340px, 440px" width="900" height="1456" alt="Aerial view of Harris Promenade and the streets of San Fernando, with the Hill beyond"></div><div class="medal"><img src="assets/crest-192.webp" alt="City of San Fernando crest" width="192" height="189"></div><figcaption>Harris Promenade · <a href="credits.html">Photo credit</a></figcaption></figure></div></section>
<section class="quick" aria-label="Popular services"><div class="wrap"><h2>Popular</h2>${QUICK.map(([h, t, i]) => `<a class="q" href="${h}"><span class="glyph" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${ico[i]}"/></svg></span>${t}</a>`).join('')}<a class="more" href="services.html">All services →</a></div></section>
<section class="mayor-band" aria-labelledby="mayor-h" style="margin-top:clamp(2.6rem,6vw,5.5rem)"><div class="wrap">${mayorPortrait()}<div><p class="eyebrow">City leadership</p><h2 id="mayor-h">The Mayor’s Corner</h2><hr class="rule"><p>His Worship Robert Louis Parris serves as Mayor and as Councillor for Pleasantville. Follow dated civic initiatives, each with its source, and send a question or idea to the Mayor’s office.</p><div class="actions" style="margin-top:1.4rem"><a class="button gold" href="mayors-corner.html">Enter Mayor’s Corner</a><a class="button light" href="mayors-corner.html#ask">Ask the Mayor</a></div></div></div></section>
<section class="section" aria-labelledby="init"><div class="wrap"><div class="section-head"><div><p class="eyebrow">Civic life</p><h2 id="init">What the city is doing</h2></div><a href="mayors-corner.html#initiatives">All initiatives and sources →</a></div><ol class="timeline">${INITIATIVES.slice(0, 4).map(i => `<li><div class="when">${esc(i.date)}</div><div><h3>${esc(i.title)}</h3><p>${esc(i.body)}</p></div><div class="src"><span class="status ${i.status.toLowerCase()}">${i.status}</span><br><a href="${i.url}">${esc(i.source)}</a></div></li>`).join('')}</ol></div></section>
<section class="carnival" aria-labelledby="carn"><div class="wrap"><div><p class="eyebrow">Culture · Music · Mas</p><h2 id="carn">Sando <em>Carnival</em></h2><p>The Southern Capital moves to its own rhythm. Follow the Carnival Committee’s published updates for bands, music, competitions and community events.</p><div class="actions" style="margin-top:1.3rem"><a class="button gold" href="https://linktr.ee/sandocarnival">Carnival updates</a><a class="button light" href="explore.html">Explore more culture</a></div></div><figure><img src="assets/images/sando-carnival.jpg" alt="Masqueraders at a San Fernando Carnival event" width="678" height="452" loading="lazy"></figure></div></section>
<section class="section" aria-labelledby="around"><div class="wrap"><div class="section-head"><div><p class="eyebrow">Landmarks</p><h2 id="around">Around San Fernando</h2></div><a href="explore.html">Explore the city →</a></div>
<div class="mosaic"><a class="tileimg m1" href="explore.html"><img src="assets/ed-hill-1600.webp" srcset="assets/ed-hill-900.webp 900w, assets/ed-hill-1600.webp 1600w" sizes="(max-width:1000px) 100vw, 640px" alt="San Fernando Hill rising above the city" loading="lazy" width="1600" height="908"><div><h3>San Fernando Hill</h3><p>The green landmark above the city, in the Corporation’s care.</p></div></a>
<a class="tileimg m2" href="contact.html"><img src="assets/ed-cityhall-900.webp" alt="San Fernando City Hall" loading="lazy" width="900" height="508"><div><h3>City Hall</h3><p>Visit, call or find directions.</p></div></a>
<a class="tileimg m3" href="explore.html"><img src="assets/ed-promenade-900.webp" alt="Harris Promenade seen from above" loading="lazy" width="900" height="510" style="object-position:50% 70%"><div><h3>Harris Promenade</h3><p>The city’s grand civic boulevard.</p></div></a>
<a class="tileimg m4" href="directory.html"><img src="assets/ed-promenade-900.webp" alt="" loading="lazy" width="900" height="510" style="object-position:5% 40%"><div><h3>Business and landmark directory</h3><p>Verified public listings with a street map.</p></div></a></div></div></section>
<section class="section soft" aria-labelledby="reps"><div class="wrap"><div class="section-head"><div><p class="eyebrow">Your representatives</p><h2 id="reps">Meet your council</h2></div><a href="council.html">All ${MEMBERS.length} members →</a></div><div class="faces">${MEMBERS.map(m => `<a class="face" href="${m.page}"><img src="assets/people/${m.slug}-240.webp" alt="" width="112" height="112" loading="lazy"><b>${esc(m.name)}</b><span>${esc(m.role)}${m.districtSlug ? ' · ' + esc(m.district) : ''}</span></a>`).join('')}</div></div></section>
<section class="section" aria-labelledby="biz"><div class="wrap biz"><div><p class="eyebrow">Local commerce</p><h2 id="biz">Businesses and places</h2><hr class="rule"><p>A growing directory of verified public listings: civic offices, schools, health facilities, hotels and retailers, each with its source and date checked.</p><div class="cats">${cats.map(c => `<a href="directory.html">${esc(c)}</a>`).join('')}</div><p style="margin-top:1.2rem"><a class="button" href="directory.html">Open the directory and map</a></p></div><a class="mapcard" href="directory.html" aria-label="Open the street map"><span>View the street map →</span></a></div></section>
<section class="section" aria-labelledby="find"><div class="wrap"><div class="section-head"><div><p class="eyebrow">Everyday help</p><h2 id="find">Find what you need</h2></div><a href="services.html">All city services →</a></div><div class="tiles">${SERVICES.map(s => tile(...s)).join('')}</div></div></section>
<section class="section connect" id="connect-ops" aria-labelledby="connect-h"><div class="wrap"><p class="eyebrow">Connected app · review demonstration</p><h2 id="connect-h">Sando Connect</h2><p>Sando Connect is independent civic technology from FTN that lets residents report local issues and follow what happens next. The review version uses synthetic data, is not an official City service and is not endorsed by the City Corporation.</p><div class="actions"><a class="button gold" href="/sando/connect/">Open Sando Connect (review)</a></div></div></section>`,
});

// ---------- COUNCIL ----------
page({
  file: 'council.html', cur: 'council.html', title: 'Mayor and council · City of San Fernando', desc: 'The Mayor, Deputy Mayor, district councillors and aldermen of the San Fernando City Corporation, with email and City Hall contact.',
  body: head([[null, 'Council']], 'Mayor and council', 'The Mayor, Deputy Mayor, nine district councillors and three aldermen, with email contacts from the Ministry’s published listing.') +
    `<section class="section"><div class="wrap"><div class="section-head"><h2>City leadership</h2><a href="districts.html">Find my councillor</a></div><div class="grid two">${lead.map(m => person(m)).join('')}</div></div></section>
<section class="section soft"><div class="wrap"><div class="section-head"><h2>District councillors</h2></div><div class="grid">${MEMBERS.filter(m => m.group === 'district').map(m => person(m)).join('')}</div></div></section>
<section class="section"><div class="wrap"><div class="section-head"><h2>Aldermen</h2></div><div class="grid">${MEMBERS.filter(m => m.group === 'alderman').map(m => person(m)).join('')}</div></div></section>
<section class="section soft"><div class="wrap"><h2>Chief Executive Officer</h2><article class="card"><h3>${esc(CEO.name)}</h3><p class="district">${CEO.title} · administration of the Corporation (separate from the elected council)</p><div class="contact-line">${CEO.emails.map(mail).join('')}${callChip}</div></article>
<p class="note-small" style="margin-top:1rem">Names, titles and emails: <a href="${COUNCIL_SOURCE}">Ministry of Rural Development and Local Government</a>, retrieved ${COUNCIL_RETRIEVED}. The Mayor is one person and holds both the Mayor and Pleasantville councillor roles, so two emails are listed.</p></div></section>`,
});

// ---------- REPRESENTATIVE PAGES ----------
for (const m of MEMBERS) {
  page({
    file: m.page, cur: 'council.html', title: `${m.name} · City of San Fernando`, desc: `${m.role}${m.districtSlug ? ', ' + m.district : ''}, San Fernando City Corporation.`,
    body: head([['council.html', 'Council']], esc((m.honorific ? m.honorific + ' ' : '') + m.name), `${esc(m.role)}${m.districtSlug ? ' · ' + esc(m.district) : ''}`) +
      `<section class="section"><div class="wrap layout"><article class="card person" style="grid-template-columns:140px 1fr"><img class="portrait" data-portrait="${m.slug}" src="assets/people/${m.slug}-240.webp" width="240" height="240" alt="${esc(m.name)}" style="width:140px;height:140px"><div><h2>${esc(m.name)}</h2><p class="district">${esc(m.role)} · ${esc(m.district)}</p>${contacts(m)}</div></article>
<aside class="card"><h3>Next steps</h3><div class="actions" style="flex-direction:column;align-items:stretch">${m.districtSlug ? `<a class="button alt" href="district-${m.districtSlug}.html">View district</a>` : ''}<a class="button alt" href="report.html#sando-connect">Report an issue</a><a class="button alt" href="contact.html">Contact City Hall</a><a class="button alt" href="council.html">All council members</a></div><p class="note-small" style="margin-top:.8rem">Source: <a href="${COUNCIL_SOURCE}">Ministry council directory</a>.</p></aside></div></section>`,
  });
}

// ---------- DISTRICT PAGES ----------
for (const m of MEMBERS.filter(x => x.districtSlug)) {
  const comm = COMMUNITIES.filter(([, d]) => d === m.districtSlug).map(([n]) => n);
  page({
    file: `district-${m.districtSlug}.html`, cur: 'council.html', title: `${m.district} · City of San Fernando`, desc: `${m.district} municipal electoral district and its councillor.`,
    body: head([['districts.html', 'Districts']], esc(m.district), 'Municipal electoral district') +
      `<section class="section"><div class="wrap layout"><div>${person(m)}<div class="notice info" style="margin-top:1rem"><strong>Places in the district name:</strong> ${comm.join(', ') || esc(m.district)}. These names come from the official district title; they do not by themselves define the boundary. Use the Elections and Boundaries Commission reference to confirm boundaries.</div></div>
<aside class="card"><h3>District information</h3><div class="actions" style="flex-direction:column;align-items:stretch"><a class="button" href="https://ebc.gov.tt">EBC district reference</a><a class="button alt" href="report.html#sando-connect">Report an issue</a><a class="button alt" href="contact.html">Contact City Hall</a></div></aside></div></section>`,
  });
}

// ---------- DISTRICTS / FINDER ----------
page({
  file: 'districts.html', cur: 'council.html', title: 'Find my councillor · City of San Fernando', desc: 'Find your San Fernando councillor by community or district name, with honest limits on what a name match can tell you.',
  extraBody: '<script type="application/json" id="finder-data">' + JSON.stringify({ members: MEMBERS.filter(m => m.districtSlug).map(m => ({ s: m.districtSlug, n: m.name, d: m.district, e: m.emails, p: m.slug, pg: m.page, u: `district-${m.districtSlug}.html` })), communities: COMMUNITIES, tel: CITY_HALL.tel, telDisplay: CITY_HALL.display }) + '</script>',
  body: head([[null, 'Find my councillor']], 'Find my councillor', 'Type your community or choose a district. Results come from district names, not from a street-level boundary search.') +
    `<section class="section"><div class="wrap"><div class="finder"><form id="finder" data-finder novalidate><div class="filters"><label for="comm">Community or area<input id="comm" name="comm" type="search" placeholder="e.g. Pleasantville, Navet, La Romaine" autocomplete="off" list="comm-list"></label><datalist id="comm-list">${[...new Set(COMMUNITIES.map(c => c[0]))].map(n => `<option value="${esc(n)}">`).join('')}</datalist>
<label for="dsel">Or choose a district<select id="dsel" name="district"><option value="">Select a district</option>${MEMBERS.filter(m => m.districtSlug).map(m => `<option value="${m.districtSlug}">${esc(m.district)}</option>`).join('')}</select></label><button class="button" type="submit">Find councillor</button></div></form>
<div id="finder-out" aria-live="polite"></div><p class="note-small">Your search runs in your browser and is not stored or sent anywhere.</p></div>
<h2 style="margin-top:2rem">Three different areas, not one</h2><div class="explain"><div><h3>Electoral district</h3><p>The nine districts that elect San Fernando councillors, set by the Elections and Boundaries Commission.</p></div><div><h3>Municipal jurisdiction</h3><p>The area the City Corporation serves for services such as garbage and drains. It can differ from where you live or vote.</p></div><div><h3>Postal zone</h3><p>A TTPost delivery area. It is not a voting or service boundary. <a href="postal-codes.html">Postal code help</a>.</p></div></div>
<div class="notice" style="margin-top:1.2rem"><strong>Why there is no street-level result.</strong> Reliable street matching needs the Commission’s district boundary data, which this preview does not hold. Where a name could fall in more than one district we show every possible match and ask you to confirm with City Hall at ${CITY_HALL.display} or on the <a href="https://ebc.gov.tt">EBC reference</a>.</div>
<h2 style="margin-top:2rem">All districts</h2><div class="grid" data-districts>${MEMBERS.filter(m => m.districtSlug).map(m => `<a class="card link" href="district-${m.districtSlug}.html"><p class="card-meta">Municipal district</p><h3>${esc(m.district)}</h3><p>${esc(m.name)}</p></a>`).join('')}</div></div></section>`,
});

// ---------- POSTAL ----------
page({
  file: 'postal-codes.html', cur: 'services.html', title: 'Postal codes (S-42) · City of San Fernando', desc: 'How to find your TTPost postal code. The City site does not list codes by street.',
  body: head([[null, 'Postal codes']], 'Postal codes and the S-42 address system', 'TTPost runs the national address and postal code system.') +
    `<section class="section"><div class="wrap layout"><div><div class="notice"><strong>This site does not list postal codes.</strong> TTPost codes are six-digit delivery zones. They can differ between the two sides of a street, and TTPost’s FAQ says its address database was not public at publication. A guessed code could misdirect your mail.</div>
<h2>What TTPost says</h2><p>The S-42 system gives every property a property number, street name and postal code. The code combines the postal district, the delivery loop and the location within that loop. TTPost reports the national rollout is complete and the transition and adoption phase is under way.</p>
<h2>Ask TTPost for your code</h2><p>Write your request below, review it, then send it yourself from your own email or WhatsApp. Nothing is sent from this site.</p>
<form id="postal-form" class="finder" novalidate><div class="field"><label for="p-name">Your name</label><input id="p-name" autocomplete="name"></div><div class="field"><label for="p-addr">Property number, street and community</label><input id="p-addr" placeholder="e.g. 12 Example Street, Pleasantville" autocomplete="street-address"></div>
<div class="field"><label for="p-msg">Your message (edit freely)</label><textarea id="p-msg" readonly></textarea></div><div class="actions"><a class="button" id="p-mail" href="mailto:postcode@ttpost.net">Open email draft</a><a class="button alt" id="p-wa1" href="https://wa.me/18687188063">WhatsApp 868-718-8063</a><a class="button alt" id="p-wa2" href="https://wa.me/18687659059">WhatsApp 868-765-9059</a></div>
<p class="note-small">Email: postcode@ttpost.net. The WhatsApp numbers were supplied with the project brief for TTPost’s postal-code page; confirm them at <a href="https://ttpost.net/news/postal-code/">ttpost.net</a> before use. Only enter what you are happy to send to TTPost; the draft stays in your browser.</p></form></div>
<aside class="card"><h3>Source documents</h3><p>The TTPost S-42 FAQ and postal-code flyer are held with the project assets. See <a href="https://ttpost.net/news/postal-code/">TTPost’s postal-code page</a>.</p><a class="button alt" href="districts.html">Find my councillor</a></aside></div></section>`,
});

// ---------- DIRECTORY ----------
const areas = [...new Set(DIRECTORY.map(d => d.area))];
page({
  file: 'directory.html', cur: 'directory.html', title: 'Business and landmark directory · City of San Fernando', desc: 'Verified public listings in San Fernando with sources, a street map and a way to suggest corrections.',
  extraHead: '<link rel="stylesheet" href="connect/assets/vendor/leaflet/leaflet.css">',
  extraBody: '<script type="application/json" id="dir-data">' + JSON.stringify(DIRECTORY) + '</script><script src="connect/assets/vendor/leaflet/leaflet.js"></script>',
  body: head([[null, 'Directory']], 'Business and landmark directory', 'Listings come from named public sources and show when they were checked. Confirm details with the business before you travel.') +
    `<section class="section"><div class="wrap"><form class="filters" data-dir-filters onsubmit="return false"><label for="dq">Search<input id="dq" type="search" placeholder="Name or address" autocomplete="off"></label><label for="dc">Category<select id="dc"><option value="">All categories</option>${cats.map(c => `<option>${esc(c)}</option>`).join('')}</select></label><label for="da">Area<select id="da"><option value="">All areas</option>${areas.map(c => `<option>${esc(c)}</option>`).join('')}</select></label><p id="dir-count" class="muted" role="status"></p></form>
<div class="grid two" id="dir-list">${DIRECTORY.map(d => `<article class="card dir-item" data-cat="${esc(d.category)}" data-area="${esc(d.area)}" data-text="${esc((d.name + ' ' + d.address + ' ' + d.category).toLowerCase())}"><span class="status ongoing">${esc(d.category)}</span><h3>${esc(d.name)}</h3><p class="dir-meta">${esc(d.address)}</p><p>${esc(d.note)}</p><div class="contact-line">${d.tel ? `<a class="chip call" href="tel:${d.tel}">☎ ${esc(d.phone)}</a>` : ''}<a class="chip" href="${d.web}">Source or website</a><a class="chip" href="https://www.openstreetmap.org/search?query=${encodeURIComponent(d.name + ' San Fernando Trinidad')}">Find on map</a></div><p class="note-small">Source: ${esc(d.source)}. Checked ${esc(d.checked)}.</p></article>`).join('')}</div>
<p id="dir-empty" class="notice" hidden>No matching entries. Try another category or area.</p>
<h2 style="margin-top:2rem">Street map</h2><p class="muted">Streets and labels are from OpenStreetMap. Pins appear only where a published source gives a position. Other listings link to a map search instead of a guessed pin.</p><div id="map" role="region" aria-label="Street map of San Fernando"></div><p class="note-small" style="margin-top:.6rem"><a href="https://www.openstreetmap.org/#map=15/10.2795/-61.4655">Open full map</a> · <a href="https://www.openstreetmap.org/directions?to=10.2795%2C-61.4655">Get directions to the city centre</a> · Map data © OpenStreetMap contributors.</p>
<div class="notice info" style="margin-top:1.4rem"><strong>Suggest a listing or a correction.</strong> Send the business name, address, a public contact and the website or source. <a class="button alt" style="margin-left:.4rem" href="mailto:ftnplatform@gmail.com?subject=San%20Fernando%20directory%20suggestion">Open email draft</a><br><span class="note-small">Listings are checked against public sources before they are added. This directory does not copy any proprietary business database.</span></div></div></section>`,
});

// ---------- CONTACT ----------
page({
  file: 'contact.html', cur: 'contact.html', title: 'Contact City Hall · City of San Fernando', desc: 'City Hall address, main phone line, council emails and postal code help.',
  body: head([[null, 'Contact']], 'Contact City Hall', 'San Fernando City Corporation · Harris Promenade, San Fernando') +
    `<section class="section"><div class="wrap layout"><div><div class="card"><h2>Main office</h2><p>For service hours, applications and department contacts, call the Corporation.</p><div class="actions"><a class="button" href="tel:${CITY_HALL.tel}">☎ Call ${CITY_HALL.display}</a><a class="button alt" href="${CITY_HALL.source}">Ministry contact listing</a></div></div>
<div class="card" style="margin-top:1rem"><h2>Mayor and council</h2><p>Each member’s email is on their card. No direct phone numbers are published, so City Hall is the number to call.</p><a class="button alt" href="council.html">Mayor and council</a> <a class="button alt" href="districts.html">Find my councillor</a></div>
<div class="card" style="margin-top:1rem"><h2>Postal codes</h2><p>TTPost codes are shared delivery zones, so this site does not list them by street.</p><a class="button alt" href="postal-codes.html">Postal code help</a></div></div>
<aside class="card"><h3>City Hall location</h3><p>Harris Promenade, San Fernando, Trinidad and Tobago.</p><a class="button alt" href="https://www.openstreetmap.org/search?query=San%20Fernando%20City%20Hall%20Trinidad">Directions</a><h3 style="margin-top:1rem">Corrections</h3><p>For a correction to official details, contact the responsible department. For a site correction, use the FTN project team through the preview invitation.</p></aside></div></section>`,
});

// ---------- MAYOR'S CORNER ----------
page({
  file: 'mayors-corner.html', cur: 'mayors-corner.html', title: 'Mayor’s Corner · City of San Fernando', desc: 'Dated initiatives from the Mayor’s office with sources, and a way to send the Mayor a question.',
  body: `<section class="mc-hero" aria-labelledby="mc-h"><div class="wrap"><div class="copy"><p class="eyebrow" style="color:var(--gold-l)">City leadership</p><h1 id="mc-h">Mayor’s <em>Corner</em></h1><p class="role">His Worship Robert Louis Parris</p><p>Mayor of San Fernando and Councillor for Pleasantville. Follow the work of the Mayor’s office and the City Corporation, with each item dated and sourced.</p><div class="contact-line" style="margin:1.2rem 0">${mayor.emails.map(mail).join('')}${callChip}</div><div class="actions"><a class="button gold" href="#ask">Ask the Mayor</a><a class="button light" href="#initiatives">Initiatives</a><a class="button light" href="${mayor.page}">Council profile</a></div></div>${mayorPortrait(false)}</div></section>
<section class="section soft" id="initiatives"><div class="wrap"><div class="section-head"><h2>Initiatives and public activity</h2></div><ol class="timeline">${INITIATIVES.map(i => `<li><div class="when">${esc(i.date)}</div><div><h3>${esc(i.title)}</h3><p>${esc(i.body)}</p></div><div class="src"><span class="status ${i.status.toLowerCase()}">${i.status}</span><br><a href="${i.url}">${esc(i.source)}</a></div></li>`).join('')}</ol>
<p class="note-small" style="margin-top:1rem">Status labels: <strong>Completed</strong> means a report describes the event as having happened; <strong>Ongoing</strong> means work continues; <strong>Announced</strong> means it was announced or proposed and progress is unconfirmed. Details come from news reports and City Corporation channels. The Mayor’s personal Facebook page was not reviewed. Check the linked source for the latest.</p></div></section>
<section class="section" id="ask"><div class="wrap layout"><form class="card" id="ask-form" novalidate><h2>Ask the Mayor</h2><p>Share a question or idea about city services, a neighbourhood or a local project. Include the area and how the office can reply.</p>
<div class="field"><label for="a-name">Your name</label><input id="a-name" autocomplete="name"></div><div class="field"><label for="a-area">Area or community</label><input id="a-area"></div><div class="field"><label for="a-msg">Your question or idea</label><textarea id="a-msg"></textarea></div>
<div class="actions"><button class="button" type="submit">Open email draft</button></div><p class="note-small" id="ask-status" role="status">This opens a draft in your own email app addressed to mayorsfcc@gmail.com. Nothing is sent from this site, and nothing is sent until you press Send in your email app.</p></form>
<aside class="card"><h3>Where your question goes</h3><p>The draft is addressed to the Mayor’s office email listed by the Ministry. The office handles replies.</p><p>To report a service problem instead, use <a href="report.html#sando-connect">Report an issue</a> or call City Hall at <a href="tel:${CITY_HALL.tel}">${CITY_HALL.display}</a>.</p></aside></div></section>`,
});

// ---------- CREDITS: carnival clearance ----------
{
  const f = join(ROOT, 'credits.html'); let s = readFileSync(f, 'utf8');
  s = s.replace(/<h2>Carnival photograph<\/h2>.*?<\/p>/s, '');
  const add = '<h2>Carnival photograph</h2><p>Sando Carnival image (<code>assets/images/sando-carnival.jpg</code>). Supplied by the FTN founder from the file “sando carnival 1.jfif”. Publication status: cleared for publication by the founder (stated in chat 2026-12-07). The original photographer has not been established; the image will be credited or removed on request.</p>';
  if (!s.includes('sando-carnival.jpg')) s = s.replace('</main>', add + '</main>');
  writeFileSync(f, s);
}

// ---------- apply header/footer to every other top-level page ----------
const generated = new Set(['index.html', 'council.html', 'districts.html', 'directory.html', 'contact.html', 'mayors-corner.html', 'postal-codes.html', ...MEMBERS.map(m => m.page), ...MEMBERS.filter(m => m.districtSlug).map(m => `district-${m.districtSlug}.html`)]);
for (const f of readdirSync(ROOT).filter(n => n.endsWith('.html') && !generated.has(n))) {
  let s = readFileSync(join(ROOT, f), 'utf8');
  const cur = f.startsWith('service') ? 'services.html' : f.startsWith('health') ? 'health.html' : f.startsWith('business') ? 'directory.html' : f;
  s = s.replace(/<(?:div|aside) class="review"[\s\S]*?(?=<main)/, header(cur) + trail).replace(/<footer class="foot">.*?<\/footer>/s, footer);
  s = s.replace(/<link rel="stylesheet" href="assets\/city-landing\.css">/, '');
  writeFileSync(join(ROOT, f), s);
}
// Accessibility: pages that jump from the h1 straight to h3 card headings get a screen-reader-only h2.
for (const f of readdirSync(ROOT).filter(n => n.endsWith('.html'))) {
  let h = readFileSync(join(ROOT, f), 'utf8');
  const m = h.indexOf('<main'); if (m < 0) continue;
  const main = h.slice(m); const h3 = main.indexOf('<h3'); const h2 = main.indexOf('<h2');
  if (h3 >= 0 && (h2 < 0 || h3 < h2)) {
    const idx = main.indexOf('</section>') + '</section>'.length; // end of the page head
    if (idx > 9) { h = h.slice(0, m) + main.slice(0, idx) + '<h2 class="sr">Details</h2>' + main.slice(idx); writeFileSync(join(ROOT, f), h); }
  }
}
console.log('built');
