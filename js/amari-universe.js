/* Find Your Amari — deterministic mood filter over server-rendered track cards. No storage, no network, no personal data. */
(function () {
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.u-mood');
    if (!b) return;
    var box = document.getElementById('moodResults'), status = document.getElementById('moodStatus');
    if (!box) return;
    var m = b.getAttribute('data-mood'), n = 0;
    document.querySelectorAll('.u-mood').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    box.querySelectorAll('.u-track').forEach(function (c) {
      var hit = (' ' + c.getAttribute('data-moods') + ' ').indexOf(' ' + m + ' ') > -1;
      c.hidden = !hit; if (hit) n++;
    });
    box.hidden = false;
    if (window.FTN && FTN.Analytics) FTN.Analytics.track('mood_select', { mood: m });
    if (status) status.textContent = document.documentElement.lang === 'ja' ? b.textContent + '：' + n + '曲' : n + (n === 1 ? ' track' : ' tracks') + ' for ' + b.textContent + '.';
  });
})();

/* Home: Request a Message / Dubplate opens a pre-filled email. Delegated so it survives soft navigation. */
document.addEventListener('click', function (e) {
  var r = e.target.closest && e.target.closest('#requestAmari');
  if (!r) return;
  e.preventDefault();
  var address = 'amariinniss2027' + '@' + 'gmail.com';
  var subject = 'Amari Inniss \u2014 Personal Message / Dubplate Request';
  var body = ['Hi Amari / Boss Entertainment TT,', '', "I'd like to request:", '[ ] Personal message', '[ ] Dubplate', '', 'Name:', 'Country:', 'Occasion / event:', 'Requested wording / names to mention:', 'Song / riddim (for dubplate, if applicable):', 'Needed by:', 'Budget / other details:', '', 'Please send me the next steps and pricing.', '', 'Thanks.'].join('\n');
  window.location.href = 'mailto:' + address + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
});

/* Legacy deep links (#track-NN-slug): scroll and focus the track, never autoplay. */
function ampFocusHash() {
  var h = location.hash; if (h.length < 2) return;
  var el = document.getElementById(decodeURIComponent(h.slice(1)));
  if (el && /^track-/.test(el.id)) { el.setAttribute('tabindex', '-1'); el.scrollIntoView(); el.focus({ preventScroll: true }); }
}
window.addEventListener('hashchange', ampFocusHash);
document.addEventListener('DOMContentLoaded', ampFocusHash);

/* Analytics: outbound and CTA clicks carry data-event; outbound clicks are never counted as streams. */
document.addEventListener('click', function (e) {
  var el = e.target.closest && e.target.closest('[data-event]');
  if (!el || !window.FTN || !FTN.Analytics) return;
  FTN.Analytics.track(el.getAttribute('data-event'), { track: el.getAttribute('data-track'), destination: el.getAttribute('data-destination'), action: el.getAttribute('data-placement'), campaign: window.AmariSrc });
});

/* Shared nav menu: open on desktop, collapsible on mobile (same behaviour the legacy home script provided). */
(function () {
  var menu = document.querySelector('.nav__menu'); if (!menu || !window.matchMedia) return;
  var mq = matchMedia('(max-width: 900px)');
  var sync = function () { menu.open = !mq.matches; };
  sync();
  if (mq.addEventListener) mq.addEventListener('change', sync);
  menu.addEventListener('click', function (e) { if (mq.matches && e.target.closest('a')) menu.removeAttribute('open'); });
})();

/* Shared Amari doorway across music, worlds, watch, about and language pages. */
(function(){
 if(!/^\/amari-inniss(?:\/|$)/.test(location.pathname)||document.querySelector('meta[name="amari-screen-reveal"]'))return;
 var m=document.createElement('meta');m.name='amari-screen-reveal';m.content='on';document.head.appendChild(m);
 var css=document.createElement('link');css.rel='stylesheet';css.href='/css/amari-screen-reveal.css?v=20261227.6';document.head.appendChild(css);
 var script=document.createElement('script');script.src='/js/amari-screen-reveal.js?v=20261227.10';script.async=true;document.head.appendChild(script);
})();
