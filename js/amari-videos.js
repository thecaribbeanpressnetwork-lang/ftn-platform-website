(() => {
  // Click-to-play YouTube: no iframe (and no third-party request except the poster image) until the visitor clicks.
  function play(btn) {
    const id = btn.getAttribute('data-yt');
    if (!id || btn.dataset.loaded) return;
    btn.dataset.loaded = '1';
    // Pause any site audio so two things never play at once.
    document.querySelectorAll('audio').forEach((a) => { try { a.pause(); } catch (e) {} });
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0&playsinline=1';
    f.title = btn.getAttribute('aria-label') || 'Video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.className = 'vid__frame';
    btn.replaceWith(f);
    try { if (window.FTN && FTN.Analytics) FTN.Analytics.track('video_play'); } catch (e) {}
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.vid__play');
    if (b) { e.preventDefault(); play(b); }
  });
  const more = document.getElementById('shortsMore');
  const grid = document.getElementById('shortsGrid');
  if (more && grid) {
    more.addEventListener('click', () => {
      const open = grid.classList.toggle('is-open');
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
      more.textContent = open ? more.dataset.less || 'Show fewer Shorts' : more.dataset.more || more.textContent;
    });
    more.dataset.more = more.textContent;
  }
})();
