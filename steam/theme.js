/* A color-only preference. Existing event, booking and ignition state stays untouched. */
(() => {
  'use strict';
  const key = 'steam-color-theme-v1';
  const root = document.documentElement;
  let blue = false;
  try { blue = localStorage.getItem(key) === 'blue'; } catch {}
  const apply = () => {
    root.dataset.steamTheme = blue ? 'blue' : 'obsidian';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = blue ? '#061a2b' : '#0d0b0b';
    const toggle = document.getElementById('steamTheme');
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(blue));
      toggle.title = blue ? 'Switch to Obsidian Flame' : 'Switch to Blue Glass';
    }
  };
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('steamTheme');
    if (!toggle) return;
    apply();
    toggle.addEventListener('click', () => {
      blue = !blue;
      apply();
      try { localStorage.setItem(key, blue ? 'blue' : 'obsidian'); } catch {}
    });
  });
})();
