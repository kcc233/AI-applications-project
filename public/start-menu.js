'use strict';

(() => {
  const button = document.querySelector('#xp-start-button');
  const menu = document.querySelector('#xp-start-menu');
  const user = document.querySelector('#xp-start-user');
  const logOff = document.querySelector('#xp-log-off');
  let signingOut = false;

  function closeMenu(restoreFocus = false) {
    menu.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  }
  function openMenu() {
    if (xpDesktop.hidden) return;
    menu.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    logOff.focus({ preventScroll: true });
  }
  button.addEventListener('click', () => { if (menu.hidden) openMenu(); else closeMenu(); });
  button.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      openMenu();
    }
  });
  document.addEventListener('pointerdown', event => {
    if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) closeMenu();
  });
  document.addEventListener('focusin', event => {
    if (!menu.hidden && !menu.contains(event.target) && !button.contains(event.target)) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !menu.hidden) {
      event.preventDefault();
      closeMenu(true);
    }
  });
  document.addEventListener('desktoplogin', event => {
    const name = event.detail.email || 'Reece';
    user.textContent = name;
    user.title = name;
    closeMenu();
  });

  logOff.addEventListener('click', async () => {
    if (signingOut) return;
    signingOut = true;
    logOff.disabled = true;
    try {
      window.ReeceAccounts.signOut();
      document.dispatchEvent(new CustomEvent('desktoplogout'));
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      canvas.dispatchEvent(new CustomEvent('museumwindowclose'));
      for (const dialog of document.querySelectorAll('dialog[open]')) dialog.close();
      for (const app of document.querySelectorAll('.desktop-app-window')) {
        app.hidden = true;
        app.classList.remove('is-fullscreen');
      }
      for (const task of document.querySelectorAll('.xp-taskbar button[aria-controls]:not(#xp-start-button)')) task.hidden = true;
      for (const icon of document.querySelectorAll('.xp-desktop-icon[aria-pressed]')) icon.setAttribute('aria-pressed', 'false');
      closeMenu();
      xpDesktop.hidden = true;
      gallery.inert = true;
      loginForm.reset();
      signupForm.reset();
      signupConfirm.setCustomValidity('');
      loginMessage.textContent = '';
      signupMessage.textContent = '';
      user.textContent = 'Reece';
      user.title = 'Reece';
      entrance.hidden = false;
      setAccountView(false);
    } finally {
      signingOut = false;
      logOff.disabled = false;
    }
  });
})();
