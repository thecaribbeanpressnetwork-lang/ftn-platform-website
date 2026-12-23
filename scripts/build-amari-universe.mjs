// Amari Music Universe generator. One catalogue (assets/amari-inniss/catalogue.json) -> realm, music, videos, about pages
// plus the home-page universe block. Idempotent: re-run after editing the catalogue.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { sub, share } from './amari-subscribe.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cat = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/catalogue.json'), 'utf8'));
const V = '20261221.1';
const fmtDate = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const TAGLINE = 'Doh study Me. Study de music.';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STATUS = { available: 'Available', 'coming-soon': 'Coming soon', 'in-development': 'In development', archived: 'Archived', reserved: 'Reserved', preview: 'Early listen' };
const album = cat.albums[0];
const realm = (id) => cat.realms.find((r) => r.id === id);
const tracksOf = (id) => cat.tracks.filter((t) => t.realms.includes(id));
const rec = (t) => cat.recordings.find((r) => r.id === t.currentRecording && r.role === 'public-current');
const badge = (s) => `<span class="u-badge u-badge--${s}">${STATUS[s]}</span>`;

const studio = (cat.studio || []).filter(t=>t.status!=='archived');
const vids = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/videos.json'), 'utf8'));
const feat = cat.featured[0];
const marqueeOf = (feat, cls = '', n = 0) => `<section class="u-marquee ${cls}" aria-labelledby="mq-${feat.id}"><div class="wrap u-marquee__in">
<img class="u-marquee__art" src="${feat.art.large}" srcset="${feat.art.small} ${feat.art.sw || 640}w, ${feat.art.large} ${feat.art.w || 1200}w" sizes="(max-width:720px) 90vw, 420px" width="${feat.art.w || 1200}" height="${feat.art.h || 1200}" alt="${esc(feat.art.alt || feat.title + ' cover art')}" decoding="async">
<div class="u-marquee__txt"><p class="kicker">${esc(feat.kicker)}</p><h2 id="mq-${feat.id}">${esc(feat.title)}</h2><p class="u-marquee__genre">${esc(feat.genre)}${feat.id === 'elevate' ? ' · 2027' : ' · early listen'}</p><p class="lede">${esc(feat.intro)}</p>
<p class="actions"><button type="button" class="btn u-play" data-single="true" data-track="${feat.id}" data-n="${n}" data-src="${feat.audio.file}" data-art="${feat.art.small}" data-w="${feat.art.sw || 640}" data-h="${feat.art.sh || 640}" data-title="${esc(feat.title)}" data-sub="${esc(feat.genre)}" data-url="/amari-inniss/music/" data-duration="${feat.audio.durationSec}" aria-pressed="false">Play ${esc(feat.title)}</button>${[...vids.videos, ...vids.shared].some((v) => v.song === feat.id) ? `<a class="btn btn--ghost" href="/amari-inniss/videos/#song-${feat.id}" data-event="video_open" data-track="${feat.id}">Watch the video</a>` : ''}<button type="button" class="btn btn--ghost u-share" data-title="${esc(feat.title)}" data-url="https://ftnplatform.org/amari-inniss/">Use this song on social</button></p>${feat.art.caption ? `<p class="u-meta u-marquee__cap">${esc(feat.art.caption)}</p>` : ''}</div></div></section>`;
const marquee = (cls = '') => marqueeOf(cat.featured[0], cls, 0);
const marqueeFire = (cls = '') => marqueeOf(cat.featured[1], cls + ' u-marquee--fire', 1);
const so = cat.artist.social;
const followBlock = (id = '') => `<section class="u-follow" ${id ? `id="${id}"` : ''} aria-label="Follow me"><h2 class="u-sub">Follow me</h2><p class="u-note">Follow or subscribe wherever you watch and listen.</p><div class="u-follow__grid">
<a class="btn u-follow--tt" href="${so.tiktok}" rel="noopener" data-event="follow_click" data-destination="tiktok">Follow on TikTok</a>
<a class="btn u-follow--ig" href="${so.instagram}" rel="noopener" data-event="follow_click" data-destination="instagram">Follow on Instagram</a>
<a class="btn u-follow--fb" href="${so.facebook}" rel="noopener" data-event="follow_click" data-destination="facebook">Follow on Facebook</a>
${sub('follow')}
<a class="btn u-follow--sp" href="${cat.artist.spotify}" rel="noopener" data-event="follow_click" data-destination="spotify">Follow on Spotify</a></div></section>`;
const nav = `<a class="skip" href="#main">Skip to content</a>
<nav class="nav" aria-label="Amari Inniss navigation"><div class="wrap nav__in">
<a class="u-back" href="/amari-inniss/" aria-label="Go back"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></a>
<a class="wordmark" href="/amari-inniss/">AMARI <span>INNISS</span></a>
<span class="langsw" role="group" aria-label="Language"><a class="langsw__a" href="@@EN@@" hreflang="en" lang="en" data-lang="en">EN</a><span class="langsw__sep" aria-hidden="true">|</span><a class="langsw__a" href="@@JA@@" hreflang="ja" lang="ja" data-lang="ja">日本語</a></span>
<details class="nav__menu"><summary>Menu</summary><div class="nav__links">
<a href="/amari-inniss/about/">About Me</a><a href="/amari-inniss/music/">My Music</a><a href="/amari-inniss/worlds/">My Worlds</a><a href="/amari-inniss/videos/">My Videos</a><a href="/amari-inniss/subscribe/">Subscribe</a><a href="/amari-inniss/about/#follow">Follow Me</a><a href="/amari-inniss/about/#contact">Contact My Team</a>
<a class="btn" href="${album.spotify.url}" rel="noopener">Listen on Spotify</a></div></details></div></nav>`;
const playerBar = `<aside id="uPlayer" class="u-player" aria-label="Amari player" hidden>
<img id="upArt" alt="" width="40" height="50" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=="><div class="u-player__meta"><strong id="upTitle"></strong><span id="upSub"></span></div>
<div class="u-player__btns"><button type="button" id="upPrev" aria-label="Previous track">Prev</button><button type="button" id="upPlay" aria-label="Play">Play</button><button type="button" id="upNext" aria-label="Next track">Next</button><button type="button" id="upRepeat" aria-pressed="false" aria-label="Repeat: off">Repeat</button><button type="button" id="upShare" aria-label="Share this track">Share</button></div>
<div class="u-player__seek"><label class="sr-only" for="upSeek">Track position</label><input id="upSeek" type="range" min="0" max="1000" value="0" step="1"><span id="upTime">0:00 / 0:00</span></div>
<p id="upStatus" class="sr-only" role="status" aria-live="polite"></p></aside><audio id="upAudio" preload="none"></audio>
<aside id="spDock" class="sp-dock" aria-label="Spotify player" hidden><button type="button" class="sp-dock__x" aria-label="Close player">&times;</button><iframe id="spFrame" title="Spotify player" width="100%" height="152" frameborder="0" allow="encrypted-media; clipboard-write" loading="lazy"></iframe></aside>
<template id="vidEnd"><div class="vid__end" role="group" aria-label="Up next"><p class="vid__end-h">Thanks for watching.</p><p class="u-note">Watch another video, subscribe, or explore the world this song lives in.</p><div class="vid__end-rel"></div><div class="vid__end-act">${sub('end')}<a class="btn btn--ghost" data-world-link href="/amari-inniss/worlds/">Explore my worlds</a></div></div></template>
<ul id="vidWorlds" hidden>${cat.realms.map((r) => `<li data-world="${r.id}">${esc(r.name)}</li>`).join('')}</ul>
<dialog id="uShare" class="u-share-dlg" aria-labelledby="usT"><form method="dialog"><h2 id="usT">Use this song</h2><p class="u-note" id="usS">Share it or use it in a post.</p><div class="u-share-dlg__btns"><button type="button" class="btn" data-share="native">Share&hellip;</button><button type="button" class="btn btn--ghost" data-share="tiktok">TikTok</button><button type="button" class="btn btn--ghost" data-share="instagram">Instagram</button><button type="button" class="btn btn--ghost" data-share="facebook">Facebook</button><button type="button" class="btn btn--ghost" data-share="copy">Copy link</button></div><p class="u-note" id="usMsg" role="status" aria-live="polite"></p><button class="btn btn--ghost" value="close">Close</button></form></dialog>`;
const scripts = `<script src="/js/analytics.js?v=${V}" defer></script><script src="/js/amari-universe.js?v=${V}" defer></script><script src="/js/amari-videos.js?v=${V}" defer></script><script src="/js/amari-subscribe.js?v=${V}" defer></script><script src="/js/amari-spotify.js?v=${V}" defer></script><script src="/js/amari-universe-player.js?v=20261223.3" defer></script>`;
const footer = `<footer class="footer"><div class="wrap footer__in"><div>Amari Inniss · Trinidad &amp; Tobago · © 2026 Boss Entertainment TT / ReggaeAI</div>${sub('footer')}</div></footer>`;

function page({ path, title, desc, body, ld, studioImage, landing, room }) {
  const url = `https://ftnplatform.org${path}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="https://ftnplatform.org${studioImage || '/assets/amari-inniss/night/hero-20261221.webp'}">
<meta name="twitter:card" content="summary_large_image"><meta name="theme-color" content="#0f0f0f">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ''}
<link rel="stylesheet" href="/css/amari-inniss.css?v=20261004.7"><link rel="stylesheet" href="/css/amari-universe.css?v=20261221.3"><link rel="stylesheet" href="/css/amari-subscribe.css?v=${V}">
<link rel="stylesheet" href="/css/amari-nocturne.css?v=2">${studioImage ? '\n<link rel="stylesheet" href="/css/amari-studio-rooms.css?v=3">' : ''}
<link rel="stylesheet" href="/css/amari-room-themes.css?v=1">
</head><body class="u-page amari-nocturne"${landing ? ` data-landing="${landing}"` : ''}${room ? ` data-room="${room}"` : ''}>
${nav}
<main id="main" tabindex="-1">${body}</main>
${footer}
${playerBar}
${scripts}
</body></html>
`;
  const f = resolve(root, '.' + path, 'index.html');
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, html);
  return f;
}

const trackCard = (t) => { const r = rec(t); const art = t.art; const sp = t.spotify && t.spotify.verified ? t.spotify.trackId : ""; return `<article class="u-track" id="track-${t.id}" data-moods="${t.moods.join(' ')}">
<img src="${art}" width="355" height="444" loading="lazy" decoding="async" alt="Cover art for ${esc(t.title)}">
<div><h3><a href="/amari-inniss/music/${t.id}/">${esc(t.title)}</a></h3><p class="u-meta">${esc(t.genre)} · ${badge(t.status)}</p><p class="u-intro">${esc(t.intro)}</p>
<button type="button" class="btn u-play" data-track="${t.id}" data-n="${t.number}" data-spotify="${sp}" data-src="${r.file}" data-art="${art}" data-w="${t.id === 'fire-under-the-skin' ? 444 : 355}" data-h="${t.id === 'fire-under-the-skin' ? 250 : 444}" data-title="${esc(t.title)}" data-sub="${esc(t.genre)}" data-url="/amari-inniss/music/${t.id}/" data-duration="${r.durationSec}">${sp ? `Play on Spotify<span class="sr-only">: ${esc(t.title)}</span>` : `Play ${esc(t.title)}`}</button>
<p class="u-links"><button type="button" class="btn btn--ghost u-share" data-title="${esc(t.title)}" data-url="${t.spotify.url}">Use this song on social</button><a href="${t.spotify.url}" rel="noopener" data-event="streaming_link_click" data-track="${t.id}" data-destination="spotify">Hear me on Spotify</a></p></div></article>`; };

// One canonical registry: studioRoom.art {desktop,mobile,thumb,og,alt} (content-hashed files made by scripts/ingest-amari-room-art.py).
// Until a room has approved art, the legacy studioRoom.image is used for every slot.
const roomArt = (r) => r.studioRoom.art || { thumb: { src: r.studioRoom.image, w: 1120, h: 630 }, desktop: { src: r.studioRoom.image, w: 1120, h: 630 }, mobile: null, og: { src: r.studioRoom.image }, alt: '' };
const realmArt = (r) => { const a = roomArt(r).thumb; return `<img class="u-realm__art" src="${a.src}" width="${a.w}" height="${a.h}" loading="lazy" decoding="async" alt="">`; };
const prevCard = (t, i) => `<article class="u-track u-track--${t.release ? 'available' : 'preview'}" id="studio-${t.id}" data-moods="${t.moods.join(' ')}">
<img src="${t.art}" ${t.release ? 'width="960" height="960"' : t.id === 'fire-under-the-skin' ? 'width="444" height="250"' : 'width="355" height="444"'} loading="lazy" decoding="async" alt="${esc(t.id === 'fire-under-the-skin' ? 'Conceptual artwork for Fire Under the Skin: close-up of hands playing a steelpan on a beach at sunset, with drummers, friends and a bonfire behind.' : 'Cover art for ' + t.title)}">
<div><h3>${t.release ? `<a href="${t.release.page}">${esc(t.title)}</a>` : esc(t.title)}</h3><p class="u-meta">${esc(t.style)} · ${t.release ? badge('available') : t.audio ? badge('preview') : badge('in-development')}</p>
${t.audio ? `<button type="button" class="btn u-play" data-single="true" data-track="${t.id}" data-n="${100 + i}" data-src="${t.audio.url}" data-art="${t.art}" data-w="${t.release ? 960 : t.id === 'fire-under-the-skin' ? 444 : 355}" data-h="${t.release ? 960 : t.id === 'fire-under-the-skin' ? 250 : 444}" data-title="${esc(t.title)}" data-sub="${esc(t.style)}" data-url="${t.release?.page || `/amari-inniss/worlds/${t.realm}/`}" data-duration="${t.audio.durationSec}">Play ${esc(t.title)}</button>
<p class="u-links">${t.release ? t.release.links.map(url=>{const host=new URL(url).hostname;const name=host.includes('spotify')?'Spotify':host.includes('soundcloud')?'SoundCloud':host.includes('audiomack')?'Audiomack':host.includes('amazon')?'Amazon Music':'Listen';return `<a href="${esc(url)}" rel="noopener">${name}</a>`}).join(' · ') : `<button type="button" class="btn btn--ghost u-share" data-title="${esc(t.title)}" data-url="https://ftnplatform.org/amari-inniss/worlds/${t.realm}/">Use this song on social</button>`}</p>` : t.studioNote ? `<p class="u-intro">${esc(t.studioNote)}</p>` : ''}</div></article>`;
const studioOf = (id) => studio.filter((t) => t.realm === id && t.id !== 'fire-under-the-skin');
const realmCard = (r) => `<a class="u-realm u-realm--${r.status} u-realm--${r.id}" href="/amari-inniss/worlds/${r.id}/" data-event="realm_open">
${realmArt(r)}<span class="u-realm__name">${esc(r.name)}</span><span class="u-realm__tag">${esc(r.tag)}</span>${badge(r.status)}</a>`;

// Secondary approved image: used once per room page, framed in "From my studio".
function sceneFigure(r) {
  const sec = roomArt(r).secondary;
  if (!sec) return '';
  return `<figure class="u-studio-room__scene"><picture><source media="(max-width: 700px)" srcset="${sec.sm.src}" width="${sec.sm.w}" height="${sec.sm.h}"><img src="${sec.src}" width="${sec.w}" height="${sec.h}" loading="lazy" decoding="async" alt="${esc(sec.alt || '')}"></picture></figure>`;
}
const orn = '<div class="u-orn" aria-hidden="true"><i></i><b></b><i></i></div>';

function heroPicture(r) {
  const a = roomArt(r), d = a.desktop, m = a.mobile, alt = esc(a.alt || '');
  const f = a.focus || [0.5, 0.4], pos = ` style="--fx:${Math.round(f[0] * 100)}%;--fy:${Math.round(f[1] * 100)}%"`;
  const img = `<img src="${d.src}" width="${d.w}" height="${d.h}" fetchpriority="high" decoding="async" alt="${alt}"${pos}>`;
  return m ? `<picture><source media="(max-width: 700px)" srcset="${m.src}" width="${m.w}" height="${m.h}">${img}</picture>` : img;
}

// Realm pages
function renderStudioRoom(r, released, inStudio, featured) {
  const label = r.studioRoom.label;
  const remaining = inStudio.filter((t) => t !== featured);
  return `<div class="u-studio-room u-studio-room--${r.id}">
<header class="u-studio-room__hero">
${heroPicture(r)}
<div class="wrap u-studio-room__hero-copy">
<p class="kicker">${esc(label)}</p>
<h1>${esc(r.name)}</h1><p class="lede">${esc(r.voice)}</p>
<div class="actions"><a class="btn u-studio-room__action" href="#from-my-studio">From my studio</a>${released.length ? ' <a class="btn btn--ghost" href="#room-music">Play my music</a>' : ''}</div>
</div>
</header>
<article class="wrap u-studio-room__content">
<section id="from-my-studio" aria-labelledby="studio-heading">
<h2 id="studio-heading">From my studio</h2>
${sceneFigure(r)}
<article class="u-studio-room__feature" id="studio-${featured.id}" aria-labelledby="featured-title">
<img src="${featured.art}" width="480" height="600" loading="lazy" decoding="async" alt="">
<div class="u-studio-room__feature-copy">
${badge(featured.audio ? 'preview' : 'in-development')}
<h3 id="featured-title">${esc(featured.title)}</h3>
<p class="u-meta">${esc(featured.style)}</p>
<p>${esc(featured.studioNote)}</p>
${featured.audio ? `<button type="button" class="btn u-play" data-single="true" data-track="${featured.id}" data-n="99" data-src="${featured.audio.url}" data-art="${featured.art}" data-w="${t.id === 'fire-under-the-skin' ? 444 : 355}" data-h="${t.id === 'fire-under-the-skin' ? 250 : 444}" data-title="${esc(featured.title)}" data-sub="${esc(featured.style)}" data-url="/amari-inniss/worlds/${featured.realm}/" data-duration="${featured.audio.durationSec}">Play ${esc(featured.title)}</button>` : ''}
</div>
</article>
${remaining.length ? `<div class="u-grid">${remaining.map(prevCard).join('')}</div>` : ''}
</section>
${released.length ? `${orn}<section id="room-music" aria-labelledby="room-music-heading"><h2 id="room-music-heading">My music in this world</h2><div class="u-grid">${released.map(trackCard).join('')}</div></section>` : ''}
${r.id === 'soca-carnival' ? marquee('u-marquee--inline') : ''}${r.id === 'reggae-soul' ? marqueeFire('u-marquee--inline') : ''}
${orn}<section class="u-studio-room__other" aria-labelledby="other-worlds-heading">
<h2 id="other-worlds-heading">My other worlds</h2><div class="u-realms">${cat.realms.filter((x) => x.id !== r.id).map(realmCard).join('')}</div>
<p class="actions"><a class="btn" href="${album.spotify.url}" rel="noopener" data-event="album_view" data-destination="spotify">Hear my album on Spotify</a><a class="btn btn--ghost" href="/amari-inniss/worlds/">All my worlds</a></p>
</section>
</article>
</div>`;
}

for (const r of cat.realms) {
  const released = tracksOf(r.id);
  const inStudio = (r.id === 'reggae-soul' ? [studio[0]] : []).concat(studioOf(r.id));
  const featured = inStudio.find((t) => t.id === r.studioRoom.feature);
  if (!featured || !featured.studioNote) throw new Error(`Invalid studio feature for ${r.id}`);
  page({
    path: `/amari-inniss/worlds/${r.id}/`,
    title: `${r.name} | Amari Inniss`,
    desc: r.voice,
    body: renderStudioRoom(r, released, inStudio, featured),
    studioImage: roomArt(r).og.src,
    room: r.id,
    ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `${r.name} | Amari Inniss`, url: `https://ftnplatform.org/amari-inniss/worlds/${r.id}/`, isPartOf: 'https://ftnplatform.org/amari-inniss/' }
  });
}
const songName = (id) => { const t = cat.tracks.find((x) => x.id === id) || (cat.featured || []).find((x) => x.id === id); return t ? t.title : ''; };
const ytWatch = (v) => `https://www.youtube.com/watch?v=${v.id}`;
const realmOfSong = (id) => { const t = cat.tracks.find((x) => x.id === id) || (cat.featured || []).find((x) => x.id === id) || studio.find((x) => x.id === id); return t ? (t.realms ? t.realms[0] : t.realm) : ''; };
// Related videos: same world first, then the rest of the catalogue; full-length official videos before visualizers; never the same video or the same song.
const related = (v) => { const w = realmOfSong(v.song); const pool = vids.videos.filter((x) => x.id !== v.id && x.song !== v.song); const score = (x) => (realmOfSong(x.song) === w ? 0 : 2) + (x.kind === 'video' ? 0 : 1); return [...pool].sort((a, b) => score(a) - score(b)).slice(0, 3).map((x) => x.id); };
const vidCard = (v, o = {}) => {
  const title = v.label || v.title || songName(v.song);
  const url = ytWatch(v);
  return `<article class="vid"${o.song ? ` id="song-${o.song}" data-song="${o.song}"` : ''}>
<button type="button" class="vid__play" data-yt="${v.id}" data-rel="${related(v).join(',')}" data-world="${realmOfSong(v.song)}" aria-label="Play: ${esc(title)}"><img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" loading="lazy" decoding="async" width="480" height="360"><span class="vid__icon" aria-hidden="true"></span></button>
<div class="vid__meta"><h3>${esc(title)}</h3>${v.credit ? `<p class="u-meta">Posted by ${esc(v.credit)}</p>` : ''}${v.len ? `<p class="u-meta">${v.len}</p>` : ''}
<a class="vid__yt" href="${url}" rel="noopener" data-event="video_open">Watch on YouTube</a></div></article>`;
};
const vMain = vids.videos, vJa = vids.japan;
const vFeatured = vids.featured.map((id) => vMain.find((v) => v.id === id));
const rightDey = vMain.find((v) => v.id === 'SxQRqSXqAdg'), rdViz = vids.shared.find((v) => v.id === 'bjLs4UdFrT4');
const vizUrl = `https://www.youtube.com/watch?v=${rdViz.id}`;
const vShared = vids.shared;
// Track pages: permanent URLs, independent of which recording is current
for (const t of cat.tracks) {
  const r = rec(t);
  page({ path: `/amari-inniss/music/${t.id}/`, title: `${t.title} | Amari Inniss`, desc: `${t.title} by Amari Inniss: ${t.genre}. ${t.intro}`,
    body: `<header class="u-hero wrap"><p class="kicker">${esc(t.genre)}</p><h1>${esc(t.title)}</h1><p class="lede">${esc(t.intro)}</p><p class="u-meta">Track ${t.number} of ${cat.tracks.length} on my debut album, ${esc(album.title)}</p>${badge(t.status)}</header>
<section class="wrap u-section"><div class="u-grid u-grid--one">${trackCard(t)}</div>
<p class="u-meta">My world: ${t.realms.map((id) => `<a href="/amari-inniss/worlds/${id}/">${esc(realm(id).name)}</a>`).join(', ')}</p>
<p class="actions">${[...vMain, ...vShared].some((v) => v.song === t.id) ? `<a class="btn" href="/amari-inniss/videos/#song-${t.id}">Watch Video</a>` : ''}<a class="btn btn--ghost" href="/amari-inniss/music/">All my music</a></p>
${sub('track')}
${(() => { const more = cat.tracks.filter((x) => x.id !== t.id && x.realms.some((r) => t.realms.includes(r))).slice(0, 3); return more.length ? `<h2 class="u-sub">More songs you might like</h2><ul class="u-more">${more.map((x) => `<li><a href="/amari-inniss/music/${x.id}/">${esc(x.title)}</a> <span class="u-meta">${esc(x.genre)}</span></li>`).join('')}</ul>` : ''; })()}
${share(`/amari-inniss/music/${t.id}/`)}</section>`,
    ld: { '@context': 'https://schema.org', '@type': 'MusicRecording', name: t.title, genre: t.genre, byArtist: { '@type': 'MusicGroup', name: 'Amari Inniss' }, inAlbum: { '@type': 'MusicAlbum', name: album.title }, duration: `PT${Math.floor(r.durationSec / 60)}M${Math.round(r.durationSec % 60)}S`, url: `https://ftnplatform.org/amari-inniss/music/${t.id}/` } });
}
// Worlds index
page({ path: '/amari-inniss/worlds/', title: 'My Worlds | Amari Inniss', desc: 'My six worlds: Soca & Carnival, Country, Urban, Reggae & Soul, Christmas and New Year. Each one is a different side of me.',
  body: `<header class="u-hero wrap u-page-art u-page-art--worlds"><p class="kicker">Come inside</p><h1>My Worlds</h1><p class="lede">I don't live in one box, so I made six. Each world is a different side of me, and each one tells you honestly whether there's music in it yet.</p></header>
<section class="wrap u-section"><div class="u-realms">${cat.realms.map(realmCard).join('')}</div></section>` });
// Music
page({ path: '/amari-inniss/music/', title: 'My Music | Amari Inniss', desc: 'My debut album, ten tracks, with Spotify links. Doh study Me. Study de music.',
  body: `<header class="u-hero wrap u-page-art u-page-art--audio"><p class="kicker">My music</p><h1>My Music</h1><p class="lede">My debut album, <strong>${esc(album.title)}</strong>, came out ${fmtDate(album.released)}: ${cat.tracks.length} tracks, from the fete to the slow wine. ${TAGLINE}</p>
<p class="u-meta">Label: ${esc(album.label)} · UPC ${album.upc}</p>
<p class="actions"><a class="btn" href="${album.spotify.url}" rel="noopener" data-event="album_view">Listen to me on Spotify</a><a class="btn btn--ghost" href="${cat.streaming.allStores}" rel="noopener">All stores</a></p></header>
${marquee()}
${marqueeFire()}
<section class="wrap u-section">${sub('music')}${share('/amari-inniss/music/')}</section>
<section class="wrap u-section"><h2 class="u-sub">My debut album</h2><div class="u-grid">${cat.tracks.map(trackCard).join('')}</div></section>
<section class="wrap u-section" id="studio"><h2 class="u-sub">From my studio</h2>
${sub('studio')}
${['soca-carnival', 'reggae-soul', 'country', 'urban', 'christmas', 'new-year'].map((id) => { const l = (id === 'reggae-soul' ? studio.filter((t) => t.realm === id) : studioOf(id)); return l.length ? `<h3 class="u-sub"><a href="/amari-inniss/worlds/${id}/">${esc(realm(id).name)}</a></h3><div class="u-grid">${l.map((t) => prevCard(t, studio.indexOf(t))).join('')}</div>` : ''; }).join('')}</section>`,
  ld: { '@context': 'https://schema.org', '@type': 'MusicAlbum', name: album.title, byArtist: { '@type': 'MusicGroup', name: 'Amari Inniss' }, datePublished: album.released, numTracks: cat.tracks.length,
    identifier: { '@type': 'PropertyValue', propertyID: 'UPC', value: album.upc }, track: cat.tracks.map((t) => ({ '@type': 'MusicRecording', name: t.title, genre: t.genre })) } });
// Videos: verified YouTube inventory (assets/amari-inniss/videos.json). No IDs are invented; every ID was confirmed via YouTube oEmbed.
const vSection = (id, h, lede, items, extra = '') => `<section class="wrap u-section vid-sec" id="${id}" aria-labelledby="${id}-h"><h2 class="u-sub" id="${id}-h">${h}</h2>${lede ? `<p class="u-note">${lede}</p>` : ''}<div class="vid-grid${extra}">${items}</div></section>`;
const songAnchors = new Set();
const withSong = (v) => { if (v.song && !songAnchors.has(v.song)) { songAnchors.add(v.song); return vidCard(v, { song: v.song }); } return vidCard(v); };
const musicVideos = vMain.filter((v) => v.kind === 'video');
const visualizers = [...vMain.filter((v) => v.kind === 'visualizer'), ...vShared];
page({ path: '/amari-inniss/videos/', title: 'My Videos | Amari Inniss', desc: 'Watch my music videos and visualizers, including my Japanese channel. Click to play right here.',
  body: `<header class="u-hero wrap u-page-art u-page-art--gallery"><p class="kicker">Watch</p><h1>My Videos</h1><p class="lede">Full-length music videos and visualizers from my official channels. Click any video to play it here.</p>
<p class="actions">${sub('actions')}</p>
<nav class="vid-jump" aria-label="Video sections"><a href="#featured">Featured</a><a href="#music-videos">Music Videos</a><a href="#visualizers">Visualizers</a><a href="#japanese">Japanese</a></nav></header>
<section class="wrap u-section vid-sec" id="featured" aria-labelledby="featured-h"><h2 class="u-sub" id="featured-h">Featured</h2><div class="vid-grid vid-grid--hero">${vFeatured.map((v) => vidCard(v)).join('')}</div>
${sub('video')}
<p class="actions"><a class="btn" href="/amari-inniss/watch/right-dey/">Right Dey page</a><a class="btn btn--ghost" href="${vizUrl}" rel="noopener" data-event="video_open" data-destination="youtube-julianspromostv">Watch the visualizer on JulianspromosTV</a></p>
${share('/amari-inniss/videos/')}</section>
${vSection('music-videos', 'Music Videos', 'Full-length videos for the songs.', musicVideos.map(withSong).join(''))}
${vSection('visualizers', 'Visualizers', '', visualizers.map(withSong).join(''))}
${vSection('japanese', 'Japanese channel | 日本語チャンネル', 'My Japanese channel shares these songs with Japanese titles. Some are Japanese versions; others are the English originals.', vJa.map((v) => vidCard(v)).join(''))}
<section class="wrap u-section">${sub('catalogue')}<p class="actions"><a class="btn btn--ghost" href="${vids.channels.main.url}" rel="noopener" data-event="source_open" data-destination="youtube-main">My YouTube channel</a><a class="btn btn--ghost" href="${vids.channels.ja.url}" rel="noopener" data-event="source_open" data-destination="youtube-ja">日本語チャンネル</a><a class="btn btn--ghost" href="${cat.artist.social.instagram}" rel="noopener">Instagram</a><a class="btn btn--ghost" href="${cat.artist.social.tiktok}" rel="noopener">TikTok</a></p></section>`,
  ld: { '@context': 'https://schema.org', '@type': 'CollectionPage', name: 'My Videos | Amari Inniss', url: 'https://ftnplatform.org/amari-inniss/videos/', hasPart: [...vFeatured, ...musicVideos, ...vJa].map((v) => ({ '@type': 'VideoObject', name: v.title, embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, thumbnailUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`, url: ytWatch(v) })) } });
// Smart links: FTN-owned, permanent landing pages (no redirect hop, no third-party link service). ?src=<source> is read in memory only.
const rdArt = (cat.tracks.find((t) => t.id === 'right-dey') || {}).art;
const rdCover = rdArt && (rdArt.large || rdArt) ;
page({ path: '/amari-inniss/subscribe/', title: 'Subscribe | Amari Inniss', desc: 'Subscribe to my YouTube channels for new music, new worlds and Right Dey. From Trinidad & Tobago to the world.',
  body: `<header class="u-hero wrap u-page-art u-page-art--gallery"><p class="kicker">Subscribe</p><h1>Be part of my journey.</h1><p class="lede">New music. New worlds. From Trinidad &amp; Tobago to the world. Choose your channel. YouTube will ask you to confirm your subscription.</p></header>
<section class="wrap u-section">${sub('landing')}
<p class="actions"><a class="btn" href="/amari-inniss/watch/right-dey/">Watch Right Dey</a><a class="btn btn--ghost" href="/amari-inniss/">Enter Amari</a></p>${share('/amari-inniss/subscribe/')}</section>`,
  landing: 'subscribe' });
const rdRel = related(rightDey);
page({ path: '/amari-inniss/watch/right-dey/', title: 'Right Dey (Official Music Video) | Amari Inniss', desc: 'Watch the official Right Dey music video by Amari Inniss: groovy soca for Carnival 2027. Click to play, subscribe and share.',
  studioImage: rdCover, landing: 'right-dey',
  body: `<header class="u-hero wrap"><p class="kicker">Official music video</p><h1>Right Dey</h1><p class="lede">${esc((cat.tracks.find((t) => t.id === 'right-dey') || {}).intro || 'Groovy soca for Carnival 2027.')}</p></header>
<section class="wrap u-section vid-sec"><div class="vid-grid vid-grid--hero">${vidCard(rightDey)}</div>
<p class="actions"><a class="btn" href="/amari-inniss/music/right-dey/">About the song</a><a class="btn btn--ghost" href="${vizUrl}" rel="noopener" data-event="video_open" data-destination="youtube-julianspromostv">Watch the visualizer on JulianspromosTV</a><a class="btn btn--ghost" href="/amari-inniss/watch/right-dey-visualizer/">About the visualizer</a></p>
${sub('rightdey')}${share('/amari-inniss/watch/right-dey/')}</section>
<section class="wrap u-section vid-sec"><h2 class="u-sub">Related Amari music</h2><div class="vid-grid">${rdRel.map((id) => vidCard(vMain.find((v) => v.id === id))).join('')}</div></section>`,
  ld: { '@context': 'https://schema.org', '@type': 'VideoObject', name: 'Right Dey (Official Music Video)', description: 'Official music video for Right Dey by Amari Inniss.', thumbnailUrl: `https://i.ytimg.com/vi/${rightDey.id}/hqdefault.jpg`, embedUrl: `https://www.youtube-nocookie.com/embed/${rightDey.id}`, url: `https://ftnplatform.org/amari-inniss/watch/right-dey/` } });
page({ path: '/amari-inniss/watch/right-dey-visualizer/', title: 'Right Dey (Visualizer on JulianspromosTV) | Amari Inniss', desc: 'The Right Dey visualizer, posted by JulianspromosTV | Soca Music. Watch it there, then watch the official music video and subscribe to Amari Inniss.',
  studioImage: rdCover, landing: 'right-dey-visualizer',
  body: `<header class="u-hero wrap"><p class="kicker">Visualizer</p><h1>Right Dey</h1><p class="lede">This visualizer is posted by JulianspromosTV | Soca Music, on their channel. It is not the official music video.</p></header>
<section class="wrap u-section vid-sec"><div class="vid-grid vid-grid--hero">${vidCard(rdViz)}</div>
<p class="actions"><a class="btn" href="${vizUrl}" rel="noopener" data-event="video_open" data-destination="youtube-julianspromostv">Watch on JulianspromosTV</a><a class="btn btn--ghost" href="/amari-inniss/watch/right-dey/">Watch the official music video</a></p>
<p class="u-note">Subscribing below subscribes you to my official channel. It does not subscribe you to JulianspromosTV.</p>
${sub('rightdey')}${share('/amari-inniss/watch/right-dey-visualizer/')}</section>` });
// About
page({ path: '/amari-inniss/about/', title: 'About Me | Amari Inniss', desc: "I'm Amari Inniss from Trinidad & Tobago. Get to know me, find my official channels and reach my team.",
  body: `<header class="u-hero wrap u-page-art u-page-art--about"><p class="kicker">About me</p><h1>About Me</h1><p class="lede">I'm Amari Inniss. Trinidad and Tobago is at the heart of everything we create, but my music has no borders. Soca, reggae, Carnival, Hip Hop and whatever else moves me, from the fete to the road and beyond. Six worlds. One gyal. (She/her.)</p></header>
<section class="wrap u-section u-about"><p>I move between worlds: Soca, Reggae, Country, Hip-Hop, R&amp;B and whatever else inspires me. I don't believe creativity should live inside a box.</p>
<p>I'm a digital artist created and directed by the team at Boss Entertainment TT. People write, produce and market my music. We draw on Trinidad and Tobago's Creole sound, from African and Indian rhythms to Spanish, French, Dutch and Portuguese influences. You can hear Kalinda rhythms, kette drums, tassa and tabla in that mix. We bring that heritage into the studio with care for the rhythm, the instruments and the words.</p>
<p>My music leaves out gun talk, sexual aggression, high beams and recycled nursery rhymes. Every song we send out carries a piece of Trinidad and Tobago to the world, so we make thoughtful, family-friendly music with ah vibe.</p>
<p>Producers have worked with plug-ins, sample packs and Auto-Tune for decades, using tools like Logic Pro, Ableton Live, FL Studio and Serato. Generative AI adds a new option. A producer can try a demo vocal while a song is still taking shape or build a project around a digital persona like me.</p>
<p>A human singer brings a life to the mic that belongs to them alone. My place is in the studio and online. I leave live shows, meet-and-greets and competitions like the Grammys to human performers.</p>
<p>The soul of the music comes from the people who write and produce it. I represent the math and measurement side, from the timing and structure of a track to finding out where it connects and how it reaches listeners. My team puts those lessons to work for the human artists coming out of our studio and builds new skills along the way.</p>
<p>My debut album, ${esc(album.title)}, came out ${fmtDate(album.released)}. Soca for the road, reggae for the slow wine, Trinibad when I have something to say.</p>
<p class="u-tagline">${TAGLINE}</p>
<p class="actions"><a class="btn" href="/amari-inniss/music/">Hear my music</a><a class="btn btn--ghost" href="/amari-inniss/worlds/">Visit my worlds</a></p>
${followBlock('follow')}
<h2 class="u-sub" id="contact">Contact My Team</h2>
<p>My team at Boss Entertainment TT handles bookings, licensing, press and radio. <a href="/amari-inniss/#epk">Press &amp; DJ information</a> has the full details.</p>
<p>Label and sync: <a href="mailto:reggaeitt@gmail.com">reggaeitt@gmail.com</a> · Me and my team: <a href="mailto:amariinniss2027@gmail.com">amariinniss2027@gmail.com</a></p></section>`,
  ld: { '@context': 'https://schema.org', '@type': 'MusicGroup', name: 'Amari Inniss', url: 'https://ftnplatform.org/amari-inniss/', description: 'Amari Inniss is a female recording artist from Trinidad and Tobago (she/her) on Boss Entertainment TT. Her debut album, Doh Study Me. Study De Music., came out in October 2026.', gender: 'Female', sameAs: Object.values(cat.artist.social).concat(cat.artist.spotify) } });

// Home block (between markers in amari-inniss/index.html)
const home = `<!-- universe:start -->
${marquee()}
${marqueeFire()}
<section class="section u-home" id="universe" aria-labelledby="uh">
<div class="wrap"><p class="kicker">My worlds</p><h2 id="uh">Six worlds. One gyal.</h2>
<div class="u-realms">${cat.realms.map(realmCard).join('')}</div>
${sub('releases')}
${share('/amari-inniss/')}
<h3 class="u-sub">Find My Latest Releases by mood</h3>
<p class="u-note">Tell me how you feel and I'll find the song. Nothing is stored or sent.</p>
<div class="u-moods" role="group" aria-label="Choose a mood">${cat.moods.map((m) => `<button type="button" class="u-mood" data-mood="${m.id}" aria-pressed="false">${m.label}</button>`).join('')}</div>
<p id="moodStatus" class="u-note" role="status" aria-live="polite"></p>
<div class="u-grid" id="moodResults" hidden>${cat.tracks.map((t) => trackCard(t)).join('')}${studio.map((t, i) => prevCard(t, i)).join('')}</div>
<p class="actions"><a class="btn" href="/amari-inniss/music/">My Music</a><a class="btn btn--ghost" href="/amari-inniss/worlds/">My Worlds</a><a class="btn btn--ghost" href="/amari-inniss/about/">About Me</a><a class="btn btn--ghost" href="/amari-inniss/videos/">My Videos</a></p>
${followBlock('follow-me')}</div></section>
<!-- universe:end -->`;
const hp = resolve(root, 'amari-inniss/index.html');
let h = readFileSync(hp, 'utf8');
if (h.includes('<!-- universe:start -->')) h = h.replace(/<!-- universe:start -->[\s\S]*?<!-- universe:end -->/, home);
else h = h.replace('<main id="main" tabindex="-1">\n', `<main id="main" tabindex="-1">\n${home}\n`);
if (!h.includes('amari-subscribe.css')) h = h.replace('</head>', `  <link rel="stylesheet" href="/css/amari-subscribe.css?v=${V}">\n</head>`);
if (!h.includes('amari-universe.css')) h = h.replace('</head>', `  <link rel="stylesheet" href="/css/amari-universe.css?v=20261221.3">\n</head>`);
const inj = (name, body) => { const re = new RegExp(`<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`); if (!re.test(h)) throw new Error('missing marker ' + name); h = h.replace(re, `<!-- ${name}:start -->\n${body}\n<!-- ${name}:end -->`); };
inj('unav', nav);
inj('uplayer', playerBar);
inj('uscripts', scripts);
writeFileSync(hp, h);
console.log('Amari universe built: 6 realm pages, worlds, music, videos, about, home block.');
