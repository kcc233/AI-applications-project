'use strict';

(() => {
  const app = document.querySelector('#portfolio-window');
  const shortcut = document.querySelector('#xp-portfolio');
  const task = document.querySelector('#xp-portfolio-task');
  const fullscreen = document.querySelector('#portfolio-fullscreen');
  const image = document.querySelector('#portfolio-slide-image');
  const count = document.querySelector('#portfolio-slide-count');
  const thumbs = Array.from(app.querySelectorAll('.ppt-slide-thumb'));
  let selected = 0;

  function showSlide(index) {
    selected = index;
    const slide = thumbs[index];
    for (const [i, thumb] of thumbs.entries()) thumb.setAttribute('aria-pressed', String(i === index));
    image.src = slide.dataset.src;
    image.alt = slide.dataset.title;
    count.textContent = `Slide ${index + 1} of ${thumbs.length}`;
  }

  function openPortfolio() {
    app.hidden = false;
    task.hidden = false;
    shortcut.setAttribute('aria-pressed', 'true');
    bringDesktopWindowToFront(app);
    thumbs[selected].focus({ preventScroll: true });
  }

  function updateFullscreen() {
    const expanded = document.fullscreenElement === app || app.classList.contains('is-fullscreen');
    fullscreen.textContent = expanded ? '⛶ Exit fullscreen' : '⛶ Fullscreen';
    fullscreen.setAttribute('aria-pressed', String(expanded));
  }

  shortcut.addEventListener('click', openPortfolio);
  task.addEventListener('click', openPortfolio);
  for (const [index, thumb] of thumbs.entries()) {
    thumb.addEventListener('click', () => showSlide(index));
    thumb.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowDown' || event.key === 'ArrowRight') next = Math.min(index + 1, thumbs.length - 1);
      else if (event.key === 'ArrowUp' || event.key === 'ArrowLeft') next = Math.max(index - 1, 0);
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = thumbs.length - 1;
      else return;
      event.preventDefault();
      showSlide(next);
      thumbs[next].focus();
    });
  }

  fullscreen.addEventListener('click', async () => {
    if (document.fullscreenElement === app) await document.exitFullscreen();
    else if (app.classList.contains('is-fullscreen')) app.classList.remove('is-fullscreen');
    else {
      try {
        if (!app.requestFullscreen) throw new Error('Fullscreen unavailable');
        await app.requestFullscreen();
      } catch {
        app.classList.add('is-fullscreen');
      }
    }
    updateFullscreen();
  });
  document.addEventListener('fullscreenchange', updateFullscreen);
  app.addEventListener('keydown', event => {
    if (event.key === 'Escape' && app.classList.contains('is-fullscreen')) {
      app.classList.remove('is-fullscreen');
      updateFullscreen();
      event.preventDefault();
    }
  });
  document.querySelector('#portfolio-close').addEventListener('click', async () => {
    if (document.fullscreenElement === app) await document.exitFullscreen();
    app.classList.remove('is-fullscreen');
    updateFullscreen();
    app.hidden = true;
    task.hidden = true;
    shortcut.setAttribute('aria-pressed', 'false');
    shortcut.focus({ preventScroll: true });
  });
})();
