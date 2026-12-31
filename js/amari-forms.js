// Amari custom-song requests and Inner Circle waitlist.
// Uses the shared FTN transaction pipeline (integration-adapter.js + turnstile-gate.js).
// Success is shown only when the server returns a reference; nothing here takes payment.
// storage.js is deliberately not loaded on these pages, so no copy of the request stays on the device.
(function () {
  'use strict';
  var form = document.querySelector('[data-amari-form]');
  var today = new Date(); today.setHours(0, 0, 0, 0);
  function day(iso) { var p = iso.split('-'); return new Date(+p[0], p[1] - 1, +p[2]); }

  // Same menu behaviour as amari-universe.js, which is not loaded here because it also opens the
  // full-screen welcome over the page, and people arriving to send a request need the form.
  var menu = document.querySelector('.nav__menu'), narrow = window.matchMedia('(max-width: 900px)');
  function syncMenu() { if (menu) menu.open = !narrow.matches; }
  syncMenu(); narrow.addEventListener('change', syncMenu);

  document.querySelectorAll('[data-until]').forEach(function (el) { el.hidden = day(el.getAttribute('data-until')) < today; });
  if (!form) return;

  var kind = form.getAttribute('data-amari-form');
  var status = form.querySelector('[data-form-status]');
  var receipt = document.querySelector('[data-form-receipt]');
  var button = form.querySelector('button[type="submit"]');
  var label = button.textContent;
  var sending = false;

  function say(text) { status.textContent = text; }
  function value(name) { var f = form.elements[name]; return f ? String(f.value || '').trim() : ''; }

  document.addEventListener('ftn:turnstile-unavailable', function () {
    button.disabled = true; button.textContent = label;
    say("The security check didn't load, so this form can't be sent. Please email us instead.");
  });

  var offer = form.elements.offer, date = form.elements.neededBy, warn = form.querySelector('[data-date-warning]');
  function checkDate() {
    if (!offer || !date || !warn) return;
    warn.textContent = '';
    var row = document.querySelector('[data-offer="' + offer.value + '"]');
    if (!row || !date.value) return;
    var need = day(date.value), days = Number(row.getAttribute('data-days'));
    var earliest = new Date(today); earliest.setDate(earliest.getDate() + days);
    if (need < earliest) warn.textContent = 'That date is sooner than our usual ' + days + ' days for this. You can still ask, and we\'ll tell you if we can do it.';
  }
  if (offer && date) {
    date.min = today.getFullYear() + '-' + ('0' + (today.getMonth() + 1)).slice(-2) + '-' + ('0' + today.getDate()).slice(-2);
    offer.addEventListener('change', checkDate); date.addEventListener('change', checkDate);
    document.querySelectorAll('[data-choose]').forEach(function (link) {
      link.addEventListener('click', function () { offer.value = link.getAttribute('data-choose'); checkDate(); });
    });
  }

  function problem(field) {
    if (field.type === 'checkbox') return field.required && !field.checked ? 'Please tick this box to continue.' : '';
    var v = field.value.trim();
    if (field.required && !v) return field.tagName === 'SELECT' ? 'Please choose one.' : 'Please fill this in.';
    if (field.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Please enter a full email address, like name@example.com.';
    if (field.name === 'brief' && v.length < 20) return 'Please tell us a little more, at least 20 characters.';
    if (field.type === 'date' && (field.validity.badInput || (v && day(v) < today))) return 'Please choose a date that hasn\'t passed.';
    return '';
  }
  function validate() {
    var first = null;
    Array.prototype.forEach.call(form.elements, function (field) {
      var box = field.id && document.getElementById(field.id + '-error'); if (!box) return;
      var text = problem(field); box.textContent = text;
      if (text) { field.setAttribute('aria-invalid', 'true'); first = first || field; } else field.removeAttribute('aria-invalid');
    });
    if (first) first.focus();
    return !first;
  }

  function payload() {
    var p = { name: value('name'), email: value('email').toLowerCase(), country: value('country'), authorityConfirmed: true, campaign: window.AmariSrc || '' };
    if (kind === 'waitlist') {
      p.title = 'Inner Circle waitlist';
      p.interests = Array.prototype.map.call(form.querySelectorAll('[name="interest"]:checked'), function (i) { return i.value; });
      p.marketingEmailConsent = true;
      p.consentText = form.querySelector('label[for="ic-consent"]').textContent.trim();
    } else {
      p.title = 'Custom song: ' + value('subject');
      p.offer = value('offer'); p.offerLabel = offer.options[offer.selectedIndex].textContent;
      p.subject = value('subject'); p.style = value('style'); p.neededBy = value('neededBy'); p.brief = value('brief');
      p.marketingEmailConsent = false;
      p.consentText = form.querySelector('label[for="co-consent"]').textContent.trim();
    }
    return p;
  }

  // A verification token works once, so a failed send needs a fresh one before trying again.
  function newCheck() {
    var input = form.querySelector('[name="cf-turnstile-response"]'); if (input) input.value = '';
    button.dataset.ftnOriginalLabel = label; button.disabled = true; button.textContent = 'Complete the security check to try again';
    try { window.turnstile.reset(); } catch (e) { button.textContent = label; say(status.textContent + ' Reload the page to try again.'); }
  }

  function done(reference) {
    var h = document.createElement('h2'), a = document.createElement('p'), b = document.createElement('p'), code = document.createElement('code');
    h.textContent = kind === 'waitlist' ? "You're on the waitlist." : 'We have your request.';
    code.textContent = reference; a.append('Your reference is ', code, '. Please save it, because we don\'t send a confirmation email.');
    b.textContent = kind === 'waitlist' ? "You haven't paid or signed up for a membership. We'll email you when there's news." : "You haven't paid or placed an order. My team will read it and reply by email.";
    receipt.append(h, a, b); form.hidden = true; receipt.hidden = false; receipt.focus();
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (sending) return;
    say('');
    if (!validate()) { say('Please fix the marked fields.'); return; }
    var adapter = window.FTN && window.FTN.IntegrationAdapter;
    if (!adapter) { say("The form didn't load properly, so nothing was sent. Please email us instead."); return; }
    var token = form.querySelector('[name="cf-turnstile-response"]');
    sending = true; button.disabled = true; button.textContent = 'Sending…';
    adapter.submit(kind === 'waitlist' ? 'amari-inner-circle' : 'amari-commissions', payload(), {
      transaction: true,
      transactionType: kind === 'waitlist' ? 'amari_inner_circle_waitlist' : 'amari_commission_inquiry',
      turnstileToken: token ? token.value : ''
    }).then(function (result) {
      sending = false;
      var reference = result && result.ok && result.record && result.record.transactionId;
      if (reference) { done(reference); return; }
      say("We couldn't confirm that this was received. " + (result && result.ok ? 'Please email us instead.' : (result && result.message ? result.message + ' ' : '') + 'Your answers are still here, so you can try again or email us.'));
      newCheck();
    });
  });
})();
