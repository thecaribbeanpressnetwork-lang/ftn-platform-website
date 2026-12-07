(() => {
  const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
  const current = new URLSearchParams(location.search);
  const filters = document.querySelector('[data-filters]');
  if (filters) {
    const cards = [...document.querySelectorAll('[data-feature]')];
    const controls = [...filters.querySelectorAll('select')];
    controls.forEach(control => {
      const initial = current.get(control.name);
      if ([...control.options].some(option => option.value === initial)) control.value = initial;
    });
    const applyFilters = () => {
      const count = cards.reduce((found, card) => {
        const matches = controls.every(control => !control.value || (card.dataset[control.name] || '').split('|').includes(control.value));
        card.hidden = !matches;
        return found + Number(matches);
      }, 0);
      document.querySelector('[data-filter-count]').textContent = count + (count === 1 ? ' result' : ' results');
      const empty = document.querySelector('[data-filter-empty]');
      if (empty) empty.hidden = count > 0;
    };
    filters.addEventListener('change', applyFilters);
    applyFilters();
  }
  const runner = document.querySelector('[data-search]');
  if (!runner) return;
  const records = JSON.parse(document.querySelector('#search-data').textContent);
  const box = runner.querySelector('input');
  const output = document.querySelector('#results');
  const count = document.querySelector('#search-status');
  const groups = [...document.querySelectorAll('[data-group]')];
  let group = '';
  box.value = current.get('q') || '';
  function draw() {
    const phrase = norm(box.value);
    const words = phrase.split(' ').filter(word => word && !['a','an','the','to','in','of','near','me','do','i','for','how'].includes(word));
    const hits = records.filter(record => !group || group === record.group).map(record => {
      const title = norm(record.title);
      const labels = norm(record.alias);
      const full = norm([record.title,record.alias,record.description].join(' '));
      let score = phrase && title === phrase ? 80 : 0;
      const directIntents = [
        [/\b(doctors?|practitioners?)\b/, 'medical board practitioner register'],
        [/\b(street light|streetlight)\b/, 'streetlights and electricity'],
        [/\b(water leak|burst main)\b/, 'water leak and service issues']
      ];
      if (directIntents.some(([pattern, target]) => pattern.test(phrase) && title === target)) score += 100;
      if (phrase && (' '+labels+' ').includes(' '+phrase+' ')) score += 45;
      if (phrase && title.includes(phrase)) score += 30;
      score += words.reduce((total, word) => total + (title.includes(word) ? 13 : labels.includes(word) ? 8 : full.includes(word) ? 3 : 0),0);
      if (phrase && words.length > 1 && words.every(word => full.includes(word))) score += 22;
      return {record,score};
    }).filter(hit => !phrase || hit.score > 0).sort((a,b) => b.score-a.score || a.record.title.localeCompare(b.record.title));
    output.replaceChildren();
    count.textContent = hits.length + (hits.length === 1 ? ' result' : ' results');
    for (const {record} of hits.slice(0,40)) {
      const article = document.createElement('article'); article.className = 'card';
      const badge = document.createElement('p'); badge.className = 'card-meta'; badge.textContent = record.group;
      const heading = document.createElement('h3');
      const link = document.createElement('a'); link.href = record.url; link.textContent = record.title; heading.append(link);
      const description = document.createElement('p'); description.textContent = record.description;
      article.append(badge,heading,description); output.append(article);
    }
    document.querySelector('#search-empty').hidden = hits.length > 0;
  }
  runner.addEventListener('submit', event => {
    event.preventDefault();
    const next = new URL(location.href);
    if (box.value.trim()) next.searchParams.set('q',box.value.trim()); else next.searchParams.delete('q');
    history.replaceState(null,'',next);
    draw();
  });
  box.addEventListener('input', draw);
  groups.forEach(button => button.addEventListener('click', () => {
    group = button.dataset.group;
    groups.forEach(other => other.setAttribute('aria-pressed',String(other === button)));
    draw();
  }));
  draw();
})();


/* City modules: navigation, Back, directory + map, community finder, mailto drafts. No storage, no network calls. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const norm = v => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const toggle = $('.nav-toggle'), nav = $('#site-nav');
  if (toggle && nav) {
    toggle.addEventListener('click', () => { const o = nav.classList.toggle('open'); toggle.setAttribute('aria-expanded', String(o)); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); } });
  }
  document.querySelectorAll('[data-back]').forEach(a => a.addEventListener('click', e => {
    let sameSite = false; try { sameSite = document.referrer && new URL(document.referrer).origin === location.origin; } catch (_) {}
    if (sameSite && history.length > 1) { e.preventDefault(); history.back(); }
  }));
  // Portrait slot: a missing image falls back to initials rather than a broken icon.
  document.querySelectorAll('[data-mp] > img').forEach(img => { const mark = () => img.parentElement.classList.add('missing'); img.addEventListener('error', mark, { once: true }); if (img.complete && img.naturalWidth === 0) mark(); });
  document.querySelectorAll('img[data-portrait]').forEach(img => img.addEventListener('error', () => { img.style.visibility = 'hidden'; }, { once: true }));

  // Directory filter + map
  const list = $('#dir-list');
  if (list) {
    const data = JSON.parse($('#dir-data').textContent);
    const q = $('#dq'), c = $('#dc'), a = $('#da'), count = $('#dir-count'), empty = $('#dir-empty');
    const items = [...list.querySelectorAll('.dir-item')];
    const run = () => {
      const t = norm(q.value); let n = 0;
      items.forEach(el => { const ok = (!t || el.dataset.text.includes(t)) && (!c.value || el.dataset.cat === c.value) && (!a.value || el.dataset.area === a.value); el.hidden = !ok; if (ok) n++; });
      count.textContent = n + (n === 1 ? ' listing' : ' listings'); empty.hidden = n > 0;
    };
    [q, c, a].forEach(el => el.addEventListener('input', run)); run();
    const mapEl = $('#map');
    if (mapEl && window.L) {
      const map = L.map(mapEl, { minZoom: 12, maxZoom: 18, scrollWheelZoom: false }).setView([10.2785, -61.4650], 15);
      const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
      // If the primary tile server fails or is blocked, fall back to a second open basemap built on the same OSM data.
      let errs = 0, ok = 0, swapped = false;
      osm.on('tileload', () => { ok++; });
      osm.on('tileerror', () => { errs++; if (!swapped && errs >= 4 && ok === 0) { swapped = true; map.removeLayer(osm); L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { subdomains: 'abcd', maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors © <a href="https://carto.com/attributions">CARTO</a>' }).addTo(map); } });
      const pts = data.filter(d => typeof d.lat === 'number' && typeof d.lng === 'number');
      pts.forEach(d => { const m = L.marker([d.lat, d.lng], { title: d.name, alt: d.name }).addTo(map); const p = document.createElement('div'); const b = document.createElement('strong'); b.textContent = d.name; p.append(b, document.createElement('br'), document.createTextNode(d.address)); m.bindPopup(p); });
      // Keyboard and touch: Leaflet supplies two-finger zoom, drag and +/- keys; a click activates wheel zoom.
      map.on('focus', () => map.scrollWheelZoom.enable()); map.on('blur', () => map.scrollWheelZoom.disable());
      setTimeout(() => map.invalidateSize(), 300);
    } else if (mapEl) mapEl.textContent = 'The map could not load. Use the “Open full map” link below.';
  }

  // Community finder
  const form = $('[data-finder]');
  if (form) {
    const D = JSON.parse($('#finder-data').textContent), out = $('#finder-out');
    const card = m => { const el = document.createElement('article'); el.className = 'card person';
      el.innerHTML = '<div><h3></h3><p class="district"></p><div class="contact-line"></div></div>';
      const h = el.querySelector('h3'), l = document.createElement('a'); l.href = m.pg; l.textContent = m.n; h.append(l);
      el.querySelector('.district').append(document.createTextNode(m.d + ' · '), Object.assign(document.createElement('a'), { href: m.u, textContent: 'View district' }));
      const cl = el.querySelector('.contact-line'); m.e.forEach(e => cl.append(Object.assign(document.createElement('a'), { className: 'chip', href: 'mailto:' + e, textContent: '✉ ' + e })));
      cl.append(Object.assign(document.createElement('a'), { className: 'chip call', href: 'tel:' + D.tel, textContent: '☎ City Hall ' + D.telDisplay }));
      const img = Object.assign(document.createElement('img'), { className: 'portrait', src: 'assets/people/' + m.p + '-240.webp', alt: m.n, width: 240, height: 240 }); el.prepend(img); return el; };
    form.addEventListener('submit', e => {
      e.preventDefault(); out.replaceChildren();
      const term = norm($('#comm').value), sel = $('#dsel').value; let hits = [];
      if (sel) hits = D.members.filter(m => m.s === sel);
      else if (term) { const slugs = new Set(D.communities.filter(([n]) => norm(n).includes(term) || term.includes(norm(n))).map(c => c[1])); hits = D.members.filter(m => slugs.has(m.s)); }
      else { out.append(Object.assign(document.createElement('p'), { className: 'notice', textContent: 'Enter a community or choose a district.' })); return; }
      if (!hits.length) { out.append(Object.assign(document.createElement('p'), { className: 'notice', textContent: 'No district name matches that place. It may sit inside a district whose title does not mention it. Call City Hall at ' + D.telDisplay + ' or check the EBC reference below.' })); return; }
      out.append(Object.assign(document.createElement('p'), { className: 'notice info', textContent: hits.length > 1 ? 'This name appears in more than one district title. Confirm which applies to your address.' : 'Match from the district name only. Please confirm with City Hall or the EBC reference that your address is inside this district.' }));
      hits.forEach(m => out.append(card(m)));
    });
  }

  // mailto drafts: nothing is sent from the site
  const mailto = (to, subject, body) => 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  const ask = $('#ask-form');
  if (ask) ask.addEventListener('submit', e => {
    e.preventDefault();
    const body = 'Dear Mayor Parris,\n\n' + ($('#a-msg').value || '[Write your question here]') + '\n\nArea: ' + ($('#a-area').value || '[your community]') + '\nName: ' + ($('#a-name').value || '[your name]') + '\n';
    $('#ask-status').textContent = 'Your email app should now show a draft. Review it and press Send there. Nothing has been sent from this site.';
    location.href = mailto('mayorsfcc@gmail.com', 'Question for the Mayor from a San Fernando resident', body);
  });
  const pf = $('#postal-form');
  if (pf) {
    const msg = $('#p-msg'), upd = () => {
      const t = 'Hello TTPost,\n\nCould you please confirm the postal code for this address?\n\nAddress: ' + ($('#p-addr').value || '[property number, street, community]') + '\nName: ' + ($('#p-name').value || '[your name]') + '\n\nThank you.';
      msg.value = t; $('#p-mail').href = mailto('postcode@ttpost.net', 'Postal code request', t);
      $('#p-wa1').href = 'https://wa.me/18687188063?text=' + encodeURIComponent(t); $('#p-wa2').href = 'https://wa.me/18687659059?text=' + encodeURIComponent(t);
    };
    pf.addEventListener('input', upd); upd();
  }
})();
