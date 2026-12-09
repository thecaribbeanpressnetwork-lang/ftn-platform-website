// Language preference for the Amari site. Pages are static and language-specific:
//   English  /amari-inniss/...        Japanese  /amari-inniss/ja/...
// The choice is remembered in localStorage and the switch keeps you on the same page (and #section).
(() => {
  const d = document, KEY = 'amariLang';
  const lang = d.documentElement.lang === 'ja' ? 'ja' : 'en';
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = (v) => { try { localStorage.setItem(KEY, v); } catch (e) {} };
  if (lang === 'en' && get() === 'ja') {
    const l = d.querySelector('link[rel="alternate"][hreflang="ja"]');
    if (l) { try { location.replace(new URL(l.href).pathname + location.search + location.hash); } catch (e) {} }
  }
  d.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('.langsw__a');
    if (!a) return;
    set(a.getAttribute('data-lang'));
    if (location.hash) a.href = a.href.split('#')[0] + location.hash;
  });
})();
