/* Colour-only preference, shared between the entrance and the calendar. */
(() => {
  'use strict';
  const key = 'steam-color-theme-v1';
  const root = document.documentElement;
  const colors = Object.freeze({obsidian:'#0d0b0b',blue:'#061a2b',gold:'#231809',emerald:'#071c18'});
  const canonicalUrl = 'https://ftnplatform.org/steam/';
  const normalize = value => Object.hasOwn(colors, value) ? value : 'obsidian';
  let current = 'obsidian';
  try { current = normalize(localStorage.getItem(key)); } catch {}
  const controls = () => [document.getElementById('steamTheme')].filter(Boolean);
  const cards = () => [...document.querySelectorAll('[data-choose-theme]')];
  const apply = () => {
    root.dataset.steamTheme = current;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = colors[current];
    controls().forEach(select => { select.value = current; });
    cards().forEach(card => card.setAttribute('aria-pressed',String(card.dataset.chooseTheme === current)));
  };
  function choose(value) {
    current = normalize(value);
    apply();
    try { localStorage.setItem(key,current); } catch {}
  }
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    controls().forEach(select => select.addEventListener('change', () => {
      choose(select.value);
    }));
    cards().forEach(card => card.addEventListener('click', () => {
      choose(card.dataset.chooseTheme);
      document.getElementById('ignite-enter')?.click();
    }));
    const grid = document.getElementById('doorThemeGrid');
    const handle = document.getElementById('doorSplitHandle');
    const x = document.getElementById('doorSplitX');
    const y = document.getElementById('doorSplitY');
    if (grid && handle && x && y) {
      function setSplit() {
        grid.style.setProperty('--split-x',x.value+'%');
        grid.style.setProperty('--split-y',y.value+'%');
      }
      x.addEventListener('input',setSplit);
      y.addEventListener('input',setSplit);
      const clamp = n => Math.min(80,Math.max(20,Math.round(n)));
      let activePointer = null;
      function installDrag(target, axes) {
        if (!target) return;
        function update(event) {
          const bounds = grid.getBoundingClientRect();
          if (axes.includes('x')) x.value = String(clamp((event.clientX-bounds.left)/bounds.width*100));
          if (axes.includes('y')) y.value = String(clamp((event.clientY-bounds.top)/bounds.height*100));
          setSplit();
        }
        target.addEventListener('pointerdown',event => {
          if (activePointer !== null || (event.pointerType === 'mouse' && event.button !== 0)) return;
          activePointer = event.pointerId;
          event.preventDefault();
          target.setPointerCapture(event.pointerId);
          update(event);
        });
        target.addEventListener('pointermove',event => {
          if (event.pointerId === activePointer) update(event);
        });
        const stop = event => {
          if (event.pointerId !== activePointer) return;
          activePointer = null;
          if (target.hasPointerCapture(event.pointerId)) target.releasePointerCapture(event.pointerId);
        };
        target.addEventListener('pointerup',stop);
        target.addEventListener('pointercancel',stop);
        target.addEventListener('lostpointercapture',() => {activePointer=null;});
      }
      installDrag(handle,'xy');
      installDrag(document.getElementById('doorSplitVertical'),'x');
      installDrag(document.getElementById('doorSplitHorizontal'),'y');
    }
    const share = document.getElementById('shareSteam');
    const status = document.getElementById('shareSteamStatus');
    const link = document.getElementById('shareSteamLink');
    if (!share || !status || !link) return;
    share.addEventListener('click', async () => {
      status.textContent = '';
      link.hidden = true;
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({title:'STEAM',text:'Share your STEAM energy. Discover Carnival and live music worldwide.',url:canonicalUrl});
          return;
        } catch (error) {
          if (error?.name === 'AbortError') return;
        }
      }
      try {
        if (typeof navigator.clipboard?.writeText === 'function') {
          await navigator.clipboard.writeText(canonicalUrl);
          status.textContent = 'STEAM link copied. Share it with your crew.';
          return;
        }
      } catch {}
      status.textContent = 'Copy this link to share STEAM:';
      link.hidden = false;
      link.focus();
      link.select();
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === key) { current = normalize(event.newValue); apply(); }
  });
})();
