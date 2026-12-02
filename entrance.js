'use strict';

const entrance = document.querySelector('#entrance');
const gallery = document.querySelector('.gallery');
const loginForm = entrance.querySelector('.xp-login-form');
const loginOptions = entrance.querySelector('.xp-options');
const xpDesktop = document.querySelector('#xp-desktop');
const museumShortcut = document.querySelector('#xp-museum-game');
const portfolioShortcut = document.querySelector('#xp-portfolio');
const desktopClock = document.querySelector('#xp-desktop-clock');
const museumWindow = document.querySelector('#xp-game-window');
const museumTask = document.querySelector('#xp-museum-task');
const museumClose = document.querySelector('#xp-game-close');
const museumTitlebar = museumWindow.querySelector('.xp-game-titlebar');

loginForm.addEventListener('submit', event => {
  event.preventDefault();
  loginForm.querySelector('#xp-password').value = '';
  entrance.hidden = true;
  xpDesktop.hidden = false;
  updateDesktopClock();
  museumShortcut.focus({ preventScroll: true });
});

museumShortcut.addEventListener('click', () => {
  museumWindow.hidden = false;
  museumTask.hidden = false;
  gallery.inert = false;
  renderRoom();
  canvas.focus({ preventScroll: true });
});

museumClose.addEventListener('click', () => {
  canvas.dispatchEvent(new CustomEvent('museumwindowclose'));
  museumWindow.hidden = true;
  museumTask.hidden = true;
  gallery.inert = true;
  museumShortcut.focus({ preventScroll: true });
});
museumTask.addEventListener('click', () => canvas.focus({ preventScroll: true }));

let museumWindowDrag = null;
museumTitlebar.addEventListener('pointerdown', event => {
  if (event.button !== 0 || event.target.closest('button')) return;
  const bounds = museumWindow.getBoundingClientRect();
  museumWindowDrag = { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  museumTitlebar.setPointerCapture(event.pointerId);
});
museumTitlebar.addEventListener('pointermove', event => {
  if (!museumWindowDrag) return;
  const bounds = museumWindow.getBoundingClientRect();
  const left = Math.max(6, Math.min(event.clientX - museumWindowDrag.x, innerWidth - bounds.width - 6));
  const top = Math.max(6, Math.min(event.clientY - museumWindowDrag.y, innerHeight - bounds.height - 40));
  museumWindow.style.transform = 'none';
  museumWindow.style.left = `${left}px`;
  museumWindow.style.top = `${top}px`;
});
museumTitlebar.addEventListener('lostpointercapture', () => { museumWindowDrag = null; });
window.addEventListener('resize', () => {
  museumWindow.style.removeProperty('transform');
  museumWindow.style.removeProperty('left');
  museumWindow.style.removeProperty('top');
});

portfolioShortcut.addEventListener('click', () => {
  portfolioShortcut.setAttribute('aria-pressed', 'true');
});

function updateDesktopClock() {
  const now = new Date();
  desktopClock.dateTime = now.toISOString();
  desktopClock.textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
setInterval(() => {
  if (!xpDesktop.hidden) updateDesktopClock();
}, 30000);

loginOptions.addEventListener('click', () => {
  const expanded = loginOptions.getAttribute('aria-expanded') !== 'true';
  loginOptions.setAttribute('aria-expanded', String(expanded));
  loginOptions.textContent = expanded ? 'Options <<' : 'Options >>';
  for (const field of entrance.querySelectorAll('.xp-extra')) field.hidden = !expanded;
});
