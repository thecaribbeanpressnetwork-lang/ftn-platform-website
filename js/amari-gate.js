(() => {
  const gate = document.getElementById('amariGate');
  const root = document.documentElement;
  if (!gate || !root.classList.contains('amari-gate-on')) return;

  const enter = document.getElementById('gateEnter');
  const skip = document.getElementById('gateSkip');
  const main = document.getElementById('main');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const others = [...document.body.children].filter(el => el !== gate && el.tagName !== 'SCRIPT');
  let done = false;

  // Page behind the gate is not reachable by keyboard or screen reader until the visitor enters.
  others.forEach(el => el.setAttribute('inert', ''));

  function open(instant) {
    if (done) return;
    done = true;
    try { if (window.FTN && FTN.Analytics) FTN.Analytics.track('amari_enter'); } catch (e) {}
    try { sessionStorage.setItem('amariEntered', '1'); } catch (e) {}
    others.forEach(el => el.removeAttribute('inert'));
    const finish = () => {
      gate.hidden = true;
      root.classList.remove('amari-gate-on');
      if (main) { main.setAttribute('tabindex', '-1'); main.focus({ preventScroll: true }); }
      window.scrollTo(0, 0);
    };
    if (instant === true || reduce.matches) { finish(); return; }
    gate.classList.add('is-leaving');
    let ended = false;
    const once = () => { if (!ended) { ended = true; finish(); } };
    gate.addEventListener('transitionend', e => { if (e.target === gate && e.propertyName === 'opacity') once(); });
    setTimeout(once, 1000); // safety net if transitionend never fires
  }

  enter.addEventListener('click', () => open());
  // "Skip" enters instantly, no transition, even with motion enabled.
  skip.addEventListener('click', () => open(true));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !done) open(true); });
})();
