'use strict';
// Store Supabase session tokens, never passwords. Default is persistent on trusted devices.
const rememberKey = 'little-steps-remember';
const authStorage = {
  getItem(k) {
    return localStorage.getItem(rememberKey) === 'no'
      ? sessionStorage.getItem(k)
      : localStorage.getItem(k);
  },
  setItem(k, v) {
    if (localStorage.getItem(rememberKey) === 'no') {
      localStorage.removeItem(k);
      sessionStorage.setItem(k, v);
    } else {
      sessionStorage.removeItem(k);
      localStorage.setItem(k, v);
    }
  },
  removeItem(k) {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  },
};
let recoveryMode = new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery',
  recoveryReady = false;
function authScreen(mode = 'login', message = '') {
  authorized = false;
  document.body.classList.add('auth-screen');
  $('nav').innerHTML = '';
  $('heading').textContent = 'Welcome';
  $('today').textContent = '';
  $('add').hidden = true;
  $('sync').hidden = true;
  notice('', false);
  const reset = mode === 'reset',
    forgot = mode === 'forgot';
  $('content').innerHTML =
    `<div class="auth-wrap"><div class="auth-intro"><span class="auth-logo">${svgIcon('sprout')}</span><h1>little steps.</h1><p>Growing together, every day.</p></div><div class="card auth-card"><h2>${reset ? 'Choose a new password' : forgot ? 'Reset your password' : 'Welcome back!'}</h2><p class="muted">${reset ? 'Enter your new password.' : forgot ? 'We will send a secure recovery link.' : 'Sign in to your private family workspace.'}</p><form id="authForm">${reset ? '' : '<label for="authEmail">Email address</label><input id="authEmail" type="email" required autocomplete="email" placeholder="you@example.com">'}${forgot ? '' : `<label for="authPassword">${reset ? 'New password' : 'Password'}</label><div class="auth-password"><input id="authPassword" type="password" required ${reset ? 'minlength="8"' : ''} autocomplete="${reset ? 'new-password' : 'current-password'}"><button type="button" class="quiet" id="togglePassword" aria-label="Show password">Show</button></div>${reset ? '<label for="confirmPassword">Confirm password</label><input id="confirmPassword" type="password" required minlength="8" autocomplete="new-password">' : '<label class="remember-row"><input id="rememberLogin" type="checkbox"> Remember me on this device</label><small>Use only on a trusted, private device.</small>'}`}<p id="authMessage" role="status" aria-live="polite">${esc(message)}</p><button type="submit" class="auth-submit">${reset ? 'Update password' : forgot ? 'Send reset link' : 'Sign in'}</button></form><button class="quiet auth-link" id="authSwitch">${mode === 'login' ? 'Forgot password?' : 'Back to sign in'}</button>${mode === 'login' ? '<button class="quiet auth-link" id="clearSession">Clear saved session</button>' : ''}</div><small class="auth-footer">Private family workspace · Ibu & Abi</small></div>`;
  const form = $('authForm'),
    msg = $('authMessage');
  if ($('rememberLogin')) $('rememberLogin').checked = localStorage.getItem(rememberKey) !== 'no';
  if ($('togglePassword'))
    $('togglePassword').onclick = () => {
      let p = $('authPassword'),
        show = p.type === 'password';
      p.type = show ? 'text' : 'password';
      $('togglePassword').textContent = show ? 'Hide' : 'Show';
      $('togglePassword').setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    };
  $('authSwitch').onclick = async () => {
    if (mode === 'reset') {
      try {
        check(await api.auth.signOut({ scope: 'local' }));
        recoveryMode = false;
        recoveryReady = false;
        history.replaceState(null, '', location.pathname + location.search);
      } catch (e) {
        msg.textContent = e.message;
        return;
      }
    }
    authScreen(mode === 'login' ? 'forgot' : 'login');
  };
  if ($('clearSession'))
    $('clearSession').onclick = async () => {
      try {
        check(await api.auth.signOut({ scope: 'local' }));
        authScreen('login', 'Saved session cleared.');
      } catch (e) {
        msg.textContent = e.message;
      }
    };
  form.onsubmit = async (e) => {
    e.preventDefault();
    let b = form.querySelector('[type=submit]');
    b.disabled = true;
    msg.textContent = 'Please wait…';
    try {
      if (forgot) {
        check(
          await api.auth.resetPasswordForEmail($('authEmail').value.trim(), {
            redirectTo: location.origin + location.pathname,
          }),
        );
        msg.textContent =
          'If this email is registered, a recovery link will be sent. Check your inbox and spam folder.';
        return;
      }
      if (reset) {
        if (!recoveryReady) throw Error('Open a valid password recovery link first.');
        let p = $('authPassword').value;
        if (p !== $('confirmPassword').value) throw Error('Passwords do not match.');
        check(await api.auth.updateUser({ password: p }));
        check(await api.auth.signOut({ scope: 'local' }));
        recoveryMode = false;
        recoveryReady = false;
        history.replaceState(null, '', location.pathname + location.search);
        authScreen('login', 'Password updated. Please sign in again.');
        return;
      }
      // Remove any old session before changing the storage preference.
      const existing = check(await api.auth.getSession()).session;
      if (existing) check(await api.auth.signOut({ scope: 'local' }));
      localStorage.setItem(rememberKey, $('rememberLogin').checked ? 'yes' : 'no');
      check(
        await api.auth.signInWithPassword({
          email: $('authEmail').value.trim(),
          password: $('authPassword').value,
        }),
      );
      await load();
    } catch (e) {
      msg.textContent = e.message;
    } finally {
      b.disabled = false;
    }
  };
}
function startAuth() {
  if (!api) return;
  api.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') {
      recoveryMode = true;
      recoveryReady = !!session;
      setTimeout(() => authScreen('reset'), 0);
    }
    if (event === 'SIGNED_OUT' && authorized) {
      setTimeout(() => {
        authorized = false;
        user = null;
        books = [];
        lessons = [];
        allLessons = [];
        parents = [];
        children = [];
        records = [];
        templates = [];
        document.querySelectorAll('dialog[open]').forEach((d) => d.close());
        authScreen('login');
      }, 0);
    }
  });
}
