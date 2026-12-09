// Shared Amari subscribe / share components. Used by BOTH language builds so there is one source of truth:
//   build-amari-universe.mjs  -> sub('ctx') / shareBar(path) markers in the English pages
//   build-amari-i18n.mjs      -> swapMarkers(html, 'ja') re-renders each marker with Japanese copy and the Japanese channel first.
// A click on a subscribe link is NOT a subscriber: YouTube asks the visitor to confirm. Copy never claims otherwise.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const vids = JSON.parse(readFileSync(resolve(root, 'assets/amari-inniss/videos.json'), 'utf8'));
export const CH = vids.channels;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const YT = '<svg class="u-yt" viewBox="0 0 24 17" width="22" height="16" aria-hidden="true" focusable="false"><path fill="#ff0033" d="M23.5 2.7A3 3 0 0 0 21.4.5C19.5 0 12 0 12 0S4.5 0 2.6.5A3 3 0 0 0 .5 2.7C0 4.6 0 8.5 0 8.5s0 3.9.5 5.8a3 3 0 0 0 2.1 2.2c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.2c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8z"/><path fill="#fff" d="M9.6 12.1l6.2-3.6-6.2-3.6z"/></svg>';

const T = {
  en: {
    h: 'Be part of my journey.', p: 'New music. New worlds. From Trinidad & Tobago to the world.', btn: 'Subscribe to my YouTube',
    alt: 'Japanese channel · 日本語', altSub: 'Subscribe to the Japanese channel', note: 'YouTube will ask you to confirm your subscription.',
    ctx: { video: 'Watch, then come back for the next one. New videos land on my channel first.', studio: 'Hear new songs first. Subscribe for upcoming releases, including the ones still in my studio.', releases: 'Subscribe so you hear about my future releases.', track: 'Never miss the next song.', rightdey: 'Like Right Dey? There is more on the way.', music: 'New music is on the way. Subscribe for upcoming releases.' },
    foot: 'YouTube', fMain: 'Subscribe: main channel', fJa: 'Subscribe: Japanese channel · 日本語',
    share: 'Share', copy: 'Copy link', wa: 'Share on WhatsApp', copied: 'Link copied', shareLine: 'Check out Amari Inniss:', shareLbl: 'Share this page',
    landMain: 'Amari Inniss (main channel, English)', landJa: 'Amari Inniss Japan | アマリ・イニス', landMainP: 'Soca, reggae, Carnival and more from Trinidad & Tobago.', landJaP: 'My songs with Japanese titles, plus Japanese versions.'
  },
  ja: {
    h: '私の音楽の旅を一緒に。', p: 'トリニダード・トバゴから世界へ。新しい音楽、新しい世界をお届けします。', btn: 'チャンネル登録',
    alt: '国際チャンネル（英語）', altSub: '国際チャンネルを登録', note: '登録はYouTubeの確認画面で完了します。',
    ctx: { video: '動画を楽しんだら、また次の動画を見に来てください。新作はまずチャンネルに届きます。', studio: '新曲をいち早く。まだスタジオにいる曲も含め、これからのリリースをお知らせします。', releases: 'チャンネル登録で、これからのリリースを見逃しません。', track: '次の曲を見逃さないで。', rightdey: 'Right Dey が気に入りましたか？ まだまだ続きます。', music: '新しい音楽がもうすぐ届きます。チャンネル登録でリリース情報を受け取ってください。' },
    foot: 'YouTube', fMain: 'チャンネル登録：日本語チャンネル', fJa: 'チャンネル登録：国際チャンネル（英語）',
    share: 'シェア', copy: 'リンクをコピー', wa: 'WhatsAppでシェア', copied: 'リンクをコピーしました', shareLine: 'Amari Inniss をチェックしてみてください：', shareLbl: 'このページをシェア',
    landMain: '日本語チャンネル Amari Inniss Japan | アマリ・イニス', landJa: 'Amari Inniss（国際チャンネル・英語）', landMainP: '日本語タイトルの曲と、日本語バージョンをお届けします。', landJaP: 'トリニダード・トバゴのソカ、レゲエ、カーニバルなど。'
  }
};
// For each language: which channel is primary (gets the subscribe link) and which is secondary.
const order = (lang) => (lang === 'ja' ? ['ja', 'main'] : ['main', 'ja']);
const subA = (k, cls, label, placement, extra = '') => `<a class="${cls}" href="${CH[k].subscribeUrl}" rel="noopener" data-event="subscribe_click" data-destination="youtube-${k}" data-placement="${placement}"${extra}>${label}</a>`;
const chanA = (k, cls, label, placement) => `<a class="${cls}" href="${CH[k].url}" rel="noopener" data-event="source_open" data-destination="youtube-${k}" data-placement="${placement}">${label}</a>`;

function block(lang, ctx) {
  const t = T[lang], [p, s] = order(lang);
  const compact = ctx === 'catalogue' || ctx === 'end' || ctx === 'track';
  const line = t.ctx[ctx] || t.p;
  const mainLbl = `${YT}<span>${t.btn}</span>`;
  return `<aside class="u-sub-cta u-sub-cta--${ctx}${compact ? ' is-compact' : ''}" aria-label="${esc(t.h)}">
<div class="u-sub-cta__txt"><p class="u-sub-cta__h">${t.h}</p>${compact && ctx === 'catalogue' ? '' : `<p class="u-sub-cta__p">${line}</p>`}</div>
<div class="u-sub-cta__act">${subA(p, 'u-sub-cta__btn', mainLbl, ctx)}${chanA(s, 'u-sub-cta__alt', t.alt, ctx)}</div>
<p class="u-sub-cta__note">${t.note}</p></aside>`;
}
const actions = (lang, ctx, follow) => { const t = T[lang], [p, s] = order(lang);
  const cp = follow ? 'btn u-follow--yt' : 'btn', cs = follow ? 'btn btn--ghost u-follow--yt2' : 'btn btn--ghost';
  return `${subA(p, cp, `${YT}<span>${lang === 'ja' ? t.btn : 'Subscribe on YouTube'}</span>`, ctx)}${chanA(s, cs, lang === 'ja' ? t.alt : 'My Japanese channel · 日本語', ctx)}`; };
const foot = (lang) => { const t = T[lang], [p, s] = order(lang);
  return `<nav class="u-chan" aria-label="${lang === 'ja' ? '公式YouTubeチャンネル' : 'Official YouTube channels'}"><span class="u-chan__h">${YT}${t.foot}</span>${subA(p, 'u-chan__a', lang === 'ja' ? t.fMain : t.fMain, 'footer')}${subA(s, 'u-chan__a', lang === 'ja' ? t.fJa : t.fJa, 'footer')}</nav>`; };
const landing = (lang) => { const t = T[lang], [p, s] = order(lang);
  const card = (k, name, desc, primary) => `<article class="u-land__card${primary ? ' is-primary' : ''}"><h2>${name}</h2><p>${desc}</p><p class="actions">${subA(k, primary ? 'u-sub-cta__btn' : 'u-sub-cta__btn u-sub-cta__btn--quiet', `${YT}<span>${lang === 'ja' ? t.btn : (k === 'main' ? t.btn : t.altSub)}</span>`, 'landing')}${chanA(k, 'u-sub-cta__alt', lang === 'ja' ? 'チャンネルを見る' : 'Visit channel', 'landing')}</p></article>`;
  const info = (k) => k === 'main' ? [t[lang === 'ja' ? 'landJa' : 'landMain'], t[lang === 'ja' ? 'landJaP' : 'landMainP']] : [t[lang === 'ja' ? 'landMain' : 'landJa'], t[lang === 'ja' ? 'landMainP' : 'landJaP']];
  return `<div class="u-land">${card(p, ...info(p), true)}${card(s, ...info(s), false)}</div><p class="u-sub-cta__note u-land__note">${t.note}</p>`; };

const wa = (lang, url) => `https://wa.me/?text=${encodeURIComponent(`${T[lang].shareLine} ${url}${url.includes('?') ? '&' : '?'}src=whatsapp`)}`;
export function shareBar(lang, path) {
  const t = T[lang]; const url = 'https://ftnplatform.org' + (lang === 'ja' ? path.replace('/amari-inniss/', '/amari-inniss/ja/') : path);
  return `<div class="u-sharebar" role="group" aria-label="${t.shareLbl}" data-url="${url}" data-copied="${t.copied}"><button type="button" class="btn btn--ghost u-sharebar__n" data-share="native" hidden>${t.share}</button><button type="button" class="btn btn--ghost" data-share="copy">${t.copy}</button><a class="btn btn--ghost" href="${wa(lang, url)}" rel="noopener" target="_blank" data-event="share_click" data-destination="whatsapp">${t.wa}</a><span class="sr-only" role="status" aria-live="polite" data-share-status></span></div>`;
}
export function render(lang, kind, arg) {
  if (kind === 'sub') return arg === 'actions' ? actions(lang, 'header', false) : arg === 'follow' ? actions(lang, 'follow', true) : arg === 'footer' ? foot(lang) : arg === 'landing' ? landing(lang) : block(lang, arg);
  return shareBar(lang, arg);
}
export const sub = (ctx) => `<!--amari-sub:${ctx}-->${render('en', 'sub', ctx)}<!--/amari-sub-->`;
export const share = (path) => `<!--amari-share:${path}-->${render('en', 'share', path)}<!--/amari-share-->`;
export const swapMarkers = (html, lang) => html
  .replace(/<!--amari-sub:(\S+?)-->[\s\S]*?<!--\/amari-sub-->/g, (m, c) => `<!--amari-sub:${c}-->${render(lang, 'sub', c)}<!--/amari-sub-->`)
  .replace(/<!--amari-share:(\S+?)-->[\s\S]*?<!--\/amari-share-->/g, (m, p) => `<!--amari-share:${p}-->${render(lang, 'share', p)}<!--/amari-share-->`);
// Strings already final in Japanese (some contain Latin brand words): the translator must leave them alone.
export function jaKeep() {
  const out = new Set(); const samples = ['video', 'studio', 'releases', 'track', 'rightdey', 'music', 'catalogue', 'end', 'default', 'actions', 'follow', 'footer', 'landing'];
  for (const c of samples) { const h = render('ja', 'sub', c); for (const m of h.matchAll(/>([^<>]+)</g)) out.add(m[1].replace(/\s+/g, ' ').trim()); for (const m of h.matchAll(/(?:aria-label|data-copied)="([^"]*)"/g)) out.add(m[1].replace(/\s+/g, ' ').trim()); }
  const s = render('ja', 'share', '/amari-inniss/'); for (const m of s.matchAll(/>([^<>]+)</g)) out.add(m[1].trim()); for (const m of s.matchAll(/(?:aria-label|data-copied)="([^"]*)"/g)) out.add(m[1].trim());
  return out;
}
