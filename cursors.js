'use strict';

(() => {
  const sheetUrl = new URL('assets/cursors/xp-cursors.png', document.currentScript.src);
  const root = document.documentElement;
  const transitions = new Set();
  window.setWorldTransitionCursor = (name, active) => {
    if (active) transitions.add(name);
    else transitions.delete(name);
    root.classList.toggle('world-transitioning', transitions.size > 0);
  };

  const style = document.createElement('style');
  style.textContent = `
    html, body { cursor: var(--site-cursor-arrow, default); }
    button, a, summary, select, [role="button"], input[type="button"], input[type="submit"] {
      cursor: var(--site-cursor-hand, pointer);
    }
    html.world-transitioning, html.world-transitioning *, html.world-transitioning *::before,
    html.world-transitioning *::after, html.world-transitioning dialog::backdrop {
      cursor: var(--site-cursor-busy, wait) !important;
    }
  `;
  document.head.append(style);

  const sheet = new Image();
  sheet.src = sheetUrl.href;
  sheet.decode().then(() => {
    // Read the supplied sheet as three sprites, preserving the original pixel artwork.
    for (const [name, x, y, width, height, hotX, hotY, fallback] of [
      ['arrow', 48, 96, 24, 42, 1, 2, 'default'],
      ['hand', 118, 110, 34, 44, 8, 2, 'pointer'],
      ['busy', 84, 44, 26, 44, 9, 16, 'wait'],
    ]) {
      const cursor = document.createElement('canvas');
      cursor.width = cursor.height = 32;
      const painter = cursor.getContext('2d');
      painter.imageSmoothingEnabled = false;
      painter.drawImage(sheet, x, y, width, height, 0, 0, Math.round(width * 32 / height), 32);
      root.style.setProperty(`--site-cursor-${name}`, `url("${cursor.toDataURL()}") ${hotX} ${hotY}, ${fallback}`);
    }
  }).catch(error => console.warn('Could not load custom cursors', error));
})();
