'use strict';

(() => {
  const app = document.querySelector('#about-window');
  const shortcut = document.querySelector('#xp-about-me');
  const task = document.querySelector('#xp-about-task');
  const paper = app.querySelector('.about-paper');
  const titlebar = app.querySelector('.about-titlebar');
  const lines = document.querySelector('#about-text').textContent.split('\n').length;
  document.querySelector('#about-line-numbers').textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
  document.querySelector('#about-line-count').textContent = `${lines} lines`;

  function openAbout() {
    app.hidden = false;
    task.hidden = false;
    shortcut.setAttribute('aria-pressed', 'true');
    bringDesktopWindowToFront(app);
    paper.focus({ preventScroll: true });
  }
  shortcut.addEventListener('click', openAbout);
  task.addEventListener('click', openAbout);
  document.querySelector('#about-close').addEventListener('click', () => {
    app.hidden = true;
    task.hidden = true;
    shortcut.setAttribute('aria-pressed', 'false');
    shortcut.focus({ preventScroll: true });
  });

  let drag = null;
  titlebar.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.target.closest('button')) return;
    const bounds = app.getBoundingClientRect();
    drag = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
    titlebar.setPointerCapture(event.pointerId);
  });
  titlebar.addEventListener('pointermove', event => {
    if (!drag) return;
    const bounds = app.getBoundingClientRect();
    app.style.transform = 'none';
    app.style.left = `${Math.max(6, Math.min(event.clientX - drag.x, innerWidth - bounds.width - 6))}px`;
    app.style.top = `${Math.max(6, Math.min(event.clientY - drag.y, innerHeight - bounds.height - 40))}px`;
  });
  titlebar.addEventListener('lostpointercapture', () => { drag = null; });
  window.addEventListener('resize', () => {
    for (const property of ['transform', 'left', 'top']) app.style.removeProperty(property);
  });
})();
