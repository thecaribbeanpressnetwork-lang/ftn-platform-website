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

