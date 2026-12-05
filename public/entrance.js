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
const loginPanel = document.querySelector('#xp-login-panel');
const signupPanel = document.querySelector('#xp-signup-panel');
const signupForm = document.querySelector('#xp-signup-form');
const signupOpen = document.querySelector('#xp-signup-open');
const signupBack = document.querySelector('#xp-signup-back');
const signupEmail = document.querySelector('#xp-signup-email');
const signupPassword = document.querySelector('#xp-signup-password');
const signupConfirm = document.querySelector('#xp-signup-confirm');
const signupMessage = document.querySelector('#xp-signup-message');
const loginMessage = document.querySelector('#xp-login-message');
const loginGroup = document.querySelector('#xp-login-group');
const guestButton = document.querySelector('#xp-guest');
let loginPending = false;
let signupPending = false;
const startupSoundUrl = new URL('assets/audio/windows-xp-startup.mp3', document.currentScript.src);
let startupAudioContext;
let startupAudioBuffer;
let startupAudioSource;
let startupSoundReady;
let startupPlayback = 0;

function prepareStartupSound() {
  try {
    startupAudioContext ??= new (window.AudioContext || window.webkitAudioContext)();
    // Unlock audio within the submit gesture, before account authentication finishes.
    const resumed = startupAudioContext.resume();
    startupAudioBuffer ??= fetch(startupSoundUrl)
      .then(response => {
        if (!response.ok) throw new Error('Startup sound unavailable');
        return response.arrayBuffer();
      })
      .then(data => startupAudioContext.decodeAudioData(data))
      .catch(error => { startupAudioBuffer = undefined; throw error; });
    return Promise.all([resumed, startupAudioBuffer]).then(([, buffer]) => buffer).catch(error => {
      console.warn('Startup sound could not load', error);
      return null;
    });
  } catch (error) {
    console.warn('Startup audio unavailable', error);
    return Promise.resolve(null);
  }
}

function stopStartupSound() {
  startupPlayback += 1;
  if (startupAudioSource) {
    startupAudioSource.stop();
    startupAudioSource.disconnect();
    startupAudioSource = undefined;
  }
}

async function playStartupSound() {
  stopStartupSound();
  const current = startupPlayback;
  try {
    const buffer = await startupSoundReady;
    if (!buffer || current !== startupPlayback || xpDesktop.hidden || startupAudioContext.state !== 'running') return;
    startupAudioSource = startupAudioContext.createBufferSource();
    startupAudioSource.buffer = buffer;
    startupAudioSource.connect(startupAudioContext.destination);
    startupAudioSource.start();
  } catch (error) {
    console.warn('Startup sound could not play', error);
  }
}

document.addEventListener('desktoplogout', stopStartupSound);

function openDesktop(user = null) {
  loginForm.querySelector('#xp-password').value = '';
  entrance.hidden = true;
  xpDesktop.hidden = false;
  playStartupSound();
  document.dispatchEvent(new CustomEvent('desktoplogin', { detail: { email: user?.email || null } }));
  updateDesktopClock();
  museumShortcut.focus({ preventScroll: true });
}

function setAccountView(signup) {
  loginGroup.hidden = signup;
  loginPanel.hidden = signup;
  signupPanel.hidden = !signup;
  entrance.setAttribute('aria-label', signup ? "Create an account on Reece's computer" : "Log on to Reece's computer");
  (signup ? signupEmail : loginForm.querySelector('#xp-username')).focus();
}

function setFormBusy(form, panel, busy) {
  guestButton.disabled = loginPending || signupPending;
  panel.setAttribute('aria-busy', String(busy));
  for (const field of form.querySelectorAll('button, input, select')) field.disabled = busy;
}

signupOpen.addEventListener('click', () => {
  signupForm.reset();
  signupConfirm.setCustomValidity('');
  signupMessage.textContent = '';
  setAccountView(true);
});
signupBack.addEventListener('click', () => {
  signupPassword.value = '';
  signupConfirm.value = '';
  setAccountView(false);
});
signupForm.addEventListener('input', () => {
  signupConfirm.setCustomValidity('');
  signupMessage.textContent = '';
});
signupForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (signupPending) return;
  const matches = signupPassword.value === signupConfirm.value;
  signupConfirm.setCustomValidity(matches ? '' : 'Passwords do not match.');
  if (!matches) signupMessage.textContent = 'Passwords do not match.';
  if (!signupForm.reportValidity()) return;
  const email = signupEmail.value.trim();
  const password = signupPassword.value;
  signupPending = true;
  signupMessage.textContent = 'Creating your account…';
  setFormBusy(signupForm, signupPanel, true);
  try {
    await window.ReeceAccounts.signUp(email, password);
    signupForm.reset();
    setAccountView(false);
    loginForm.querySelector('#xp-username').value = email;
    loginForm.querySelector('#xp-password').value = '';
    loginMessage.dataset.tone = 'success';
    loginMessage.textContent = 'Account created. You can now log in.';
    loginForm.querySelector('#xp-password').focus();
  } catch (error) {
    signupMessage.textContent = error.message;
  } finally {
    signupPending = false;
    setFormBusy(signupForm, signupPanel, false);
  }
});

guestButton.addEventListener('click', () => {
  if (loginPending || signupPending) return;
  loginMessage.textContent = '';
  startupSoundReady = prepareStartupSound();
  openDesktop();
});

loginForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (loginPending) return;
  const username = loginForm.querySelector('#xp-username').value.trim();
  const password = loginForm.querySelector('#xp-password').value;
  loginMessage.dataset.tone = '';
  loginMessage.textContent = '';
  // Keep the original Reece guest entry available for browsing the public museum.
  const guestLogin = username === 'Reece' && !password;
  if (!guestLogin && (!username.includes('@') || !password)) {
    loginMessage.textContent = 'Enter your email address and password.';
    return;
  }
  startupSoundReady = prepareStartupSound();
  if (guestLogin) {
    openDesktop();
    return;
  }
  loginPending = true;
  setFormBusy(loginForm, loginPanel, true);
  try {
    const user = await window.ReeceAccounts.signIn(username, password);
    openDesktop(user);
  } catch (error) {
    loginMessage.textContent = error.message;
  } finally {
    loginForm.querySelector('#xp-password').value = '';
    loginPending = false;
    setFormBusy(loginForm, loginPanel, false);
  }
});

loginForm.addEventListener('reset', () => { loginMessage.textContent = ''; });

museumShortcut.addEventListener('click', () => {
  museumWindow.hidden = false;
  bringDesktopWindowToFront(museumWindow);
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
museumTask.addEventListener('click', () => {
  bringDesktopWindowToFront(museumWindow);
  canvas.focus({ preventScroll: true });
});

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

function bringDesktopWindowToFront(app) {
  for (const other of document.querySelectorAll('.desktop-app-window')) other.style.zIndex = other === app ? '11' : '10';
}
for (const app of document.querySelectorAll('.desktop-app-window')) {
  app.addEventListener('pointerdown', () => bringDesktopWindowToFront(app));
}
