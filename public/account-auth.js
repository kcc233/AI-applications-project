'use strict';

(() => {
  let currentUser = null;
  const messages = {
    EMAIL_EXISTS: 'An account with this email already exists. Please log in instead.',
    INVALID_EMAIL: 'Please enter a valid email address.',
    WEAK_PASSWORD: 'Use a password with at least 6 characters.',
    PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'Please choose a stronger password.',
    INVALID_LOGIN_CREDENTIALS: 'The email address or password is incorrect.',
    INVALID_PASSWORD: 'The email address or password is incorrect.',
    EMAIL_NOT_FOUND: 'The email address or password is incorrect.',
    USER_DISABLED: 'This account is disabled.',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Please wait a moment and try again.',
    OPERATION_NOT_ALLOWED: 'Account access is temporarily unavailable. Please try again later.',
    CONFIGURATION_NOT_FOUND: 'Account access is temporarily unavailable. Please try again later.',
  };

  async function request(operation, email, password) {
    const key = window.reeceFirebaseConfig?.apiKey;
    if (!key) throw new Error('Account access is temporarily unavailable. Please try again later.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        signal: controller.signal,
        body: JSON.stringify({ email, password, returnSecureToken: true }),
      });
      const data = await response.json();
      if (!response.ok) {
        const code = data.error?.message?.split(/[ :]/)[0];
        throw new Error(messages[code] || 'Unable to complete your request. Please try again.');
      }
      // Credentials and authentication tokens are never saved in browser storage.
      return { email: data.email, uid: data.localId };
    } catch (error) {
      if (error.name === 'AbortError' || error instanceof TypeError) {
        throw new Error('Could not connect. Check your internet connection and try again.');
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  window.ReeceAccounts = {
    signUp: (email, password) => request('signUp', email, password),
    async signIn(email, password) {
      const user = await request('signInWithPassword', email, password);
      currentUser = Object.freeze(user);
      return currentUser;
    },
    get currentUser() { return currentUser; },
    signOut() { currentUser = null; },
  };
})();
