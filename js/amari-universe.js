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


/* Buy MP3: only verified products are offered. The cart stores track IDs, never
   buyer information; Payhip validates the products, final amount and payment. */
(function () {
  'use strict';
  var manifest, cart = [], storageKey = 'amari-music-cart-v1';
  function T(en, ja) { return document.documentElement.lang === 'ja' ? ja : en; }
  function money(cents) { return 'US$' + (cents / 100).toFixed(2); }
  function product(id) {
    var p = manifest && Object.prototype.hasOwnProperty.call(manifest, id) ? manifest[id] : null;
    return p && p.enabled === true && p.provider === 'payhip' &&
      typeof p.productKey === 'string' && /^[A-Za-z0-9]{3,32}$/.test(p.productKey) &&
      Number.isSafeInteger(p.priceCents) && p.priceCents > 0 && p.priceCents <= 100000 &&
      p.currency === 'USD' ? p : null;
  }
  function clean(ids) {
    var seen = new Set();
    return (Array.isArray(ids) ? ids : []).filter(function (id) {
      if (typeof id !== 'string') return false;
      var p = product(id);
      if (!p || seen.has(p.productKey)) return false;
      seen.add(p.productKey); return true;
    });
  }
  function save() {
    try { sessionStorage.setItem(storageKey, JSON.stringify(cart)); } catch (_) {}
  }
  function checkout(ids) {
    var keys = clean(ids).map(function (id) { return product(id).productKey; });
    if (!keys.length) return null;
    return 'https://payhip.com/buy?' + (keys.length === 1 ?
      'link=' + encodeURIComponent(keys[0]) :
      keys.map(function (key) { return 'cart_links[]=' + encodeURIComponent(key); }).join('&'));
  }
  function make(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function active(id) {
    var p = product(id);
    return p && cart.some(function (item) { return product(item).productKey === p.productKey; });
  }
  function trackTitle(id) { var p = product(id); return p.title || id; }
  function updateButtons() {
    document.querySelectorAll('main .amari-cart-add[data-track]').forEach(function (btn) {
      var id = btn.getAttribute('data-track');
      var added = active(id);
      btn.textContent = added ? T('In cart · View', 'カート内・表示') : T('Add to cart', 'カートに追加');
      btn.setAttribute('aria-label', (added ? T('View cart: ', 'カートを表示: ') : T('Add to cart: ', 'カートに追加: ')) + trackTitle(id));
    });
  }
  function renderCart(focus) {
    var main = document.querySelector('main');
    if (!main) return;
    var panel = document.getElementById('amariMusicCart');
    if (!panel) {
      panel = make('section', 'wrap u-section amari-music-cart');
      panel.id = 'amariMusicCart';
      panel.setAttribute('aria-label', T('Music cart', '音楽カート'));
      if (main.firstElementChild) main.firstElementChild.insertAdjacentElement('afterend', panel);
      else main.appendChild(panel);
    }
    panel.replaceChildren();
    panel.hidden = !cart.length;
    if (!cart.length) { updateButtons(); return; }
    var title = make('h2', '', T('Music cart', '音楽カート') + ' (' + cart.length + ')');
    title.tabIndex = -1; panel.appendChild(title);
    var list = make('ul', '');
    cart.forEach(function (id) {
      var p = product(id);
      var row = make('li', '', trackTitle(id) + ' · ' + money(p.priceCents) + ' ');
      var remove = make('button', 'btn btn--ghost', T('Remove', '削除'));
      remove.type = 'button';
      remove.setAttribute('aria-label', T('Remove ', '削除: ') + trackTitle(id));
      remove.addEventListener('click', function () {
        cart = cart.filter(function (x) { return x !== id; }); save(); renderCart(true);
        if (!cart.length) {
          var buttons = Array.from(document.querySelectorAll('main .amari-cart-add[data-track]'));
          var next = buttons.find(function (b) { return b.getAttribute('data-track') === id; }) || buttons[0];
          if (next) next.focus(); else main.focus();
        }
      });
      row.appendChild(remove); list.appendChild(row);
    });
    panel.appendChild(list);
    var total = cart.reduce(function (sum, id) { return sum + product(id).priceCents; }, 0);
    var subtotal = make('p', '', T('Subtotal: ', '小計: ') + money(total));
    subtotal.setAttribute('aria-live', 'polite'); panel.appendChild(subtotal);
    var link = make('a', 'btn', T('Checkout with PayPal', 'PayPalで購入'));
    link.href = checkout(cart); link.target = '_blank'; link.rel = 'noopener noreferrer';
    link.setAttribute('data-event', 'music_checkout_click');
    link.setAttribute('data-destination', 'payhip');
    link.setAttribute('data-placement', 'cart');
    panel.appendChild(link);
    panel.appendChild(make('p', 'u-meta', T('Final total at checkout. Opens in a new tab.', '最終金額は決済画面で確認できます。新しいタブで開きます。')));
    updateButtons();
    if (focus) { title.focus({preventScroll:true}); panel.scrollIntoView({block:'start'}); }
  }
  function render() {
    if (!manifest) return;
    document.querySelectorAll('main .u-play[data-track]').forEach(function (play) {
      var id = play.getAttribute('data-track'), entry = product(id);
      if (!entry) return;
      if (play.nextElementSibling && play.nextElementSibling.classList.contains('amari-buy-mp3')) return;
      var title = play.getAttribute('data-title') || trackTitle(id);
      var price = money(entry.priceCents);
      var link = make('a', 'btn btn--ghost amari-buy-mp3', T('Buy MP3', 'MP3を購入') + ' · ' + price);
      link.href = checkout([id]); link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.setAttribute('aria-label', T('Buy MP3: ', 'MP3を購入: ') + title + ' · ' + price + T(' (opens checkout in a new tab)', '（新しいタブ）'));
      link.setAttribute('data-event', 'music_checkout_click');
      link.setAttribute('data-track', id);
      link.setAttribute('data-destination', 'payhip');
      play.insertAdjacentElement('afterend', link);
      var add = make('button', 'btn btn--ghost amari-cart-add');
      add.type = 'button'; add.setAttribute('data-track', id);
      add.addEventListener('click', function () {
        if (active(id)) { renderCart(true); return; }
        cart = clean(cart.concat(id)); save(); renderCart(false);
      });
      link.insertAdjacentElement('afterend', add);
    });
    renderCart(false);
  }
  fetch('/amari-inniss/music-sales.json', {cache: 'no-store', credentials: 'same-origin'})
    .then(function (r) { if (!r.ok) throw new Error('Unavailable'); return r.json(); })
    .then(function (data) {
      if (!data || data.schema !== 1 || !data.products || typeof data.products !== 'object' || Array.isArray(data.products)) return;
      manifest = data.products;
      try { cart = clean(JSON.parse(sessionStorage.getItem(storageKey) || '[]')); } catch (_) {}
      save(); render();
    }).catch(function () { /* Fail closed if configuration is unavailable. */ });
  document.addEventListener('amari:navigated', render);
})();
