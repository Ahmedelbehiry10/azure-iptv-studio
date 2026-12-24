// Runs before the first paint: the page takes the colours of the chosen theme at once, and the logo opens in them.
(() => {
  const root = document.documentElement; let s = {};
  try { s = JSON.parse(localStorage.getItem('nova.studio.settings')) || {}; } catch {}
  const world = { space: 'grid', stark: 'stark', stargate: 'gate', cinema: 'cinema', gallery: 'gallery' }[s.theme];
  root.dataset.theme = world === 'gallery' ? 'light' : world ? 'midnight' : s.theme || 'midnight'; if (world) root.dataset.world = world;
  const still = s.animations === false && s.motionBack === 1 || matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.addEventListener('DOMContentLoaded', () => {
    const intro = document.getElementById('infinityIntro'); if (!intro) return;
    const away = () => intro.remove();
    if (still) return away();
    intro.addEventListener('animationend', event => { if (event.target === intro) away(); });
    setTimeout(away, 6000);
  });
})();
