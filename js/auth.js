'use strict';
// Store Supabase session tokens, never passwords. Default is persistent on trusted devices.
const rememberKey = 'little-steps-remember';
// Parents sign in with a username ("ibu", "abi"). Supabase needs an email, so the username maps to a
// private address on the reserved .invalid domain (RFC 2606): it can never receive mail or belong to anyone.
// A full email still works, so older accounts are never locked out.
const LOGIN_DOMAIN = 'little-steps.invalid';
function loginEmail(name) {
  name = String(name || '')
    .trim()
    .toLowerCase();
  if (name.includes('@')) return name;
  if (!/^[a-z0-9][a-z0-9._-]{0,30}$/.test(name))
    throw Error('Usernames use letters and numbers only, e.g. ibu or abi.');
  return name + '@' + LOGIN_DOMAIN;
}
const usernameOf = (email) =>
  String(email || '').endsWith('@' + LOGIN_DOMAIN) ? email.split('@')[0] : email || '';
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
    `<div class="auth-wrap"><div class="auth-intro"><span class="auth-logo">${svgIcon('sprout')}</span><h1>little steps.</h1><p>Growing together, every day.</p></div><div class="card auth-card"><h2>${reset ? 'Choose a new password' : forgot ? 'Forgot your password?' : 'Welcome back!'}</h2><p class="muted">${reset ? 'Enter your new password.' : forgot ? 'Usernames have no email inbox, so the password is reset by the family admin.' : 'Sign in to your private family workspace.'}</p>${forgot ? `<ol class="auth-help"><li>If you are still signed in on another phone or computer, open <b>Settings → Your account → Change password</b> there.</li><li>Otherwise, whoever manages Supabase opens <b>SQL Editor</b>, pastes <code>database/username-login.sql</code>, types the new password in step 2 and runs it. Your records are not touched.</li><li>Sign in with your username and the new password.</li></ol>` : ''}<form id="authForm" ${forgot ? 'hidden' : ''}>${reset || forgot ? '' : '<label for="authEmail">Username</label><input id="authEmail" type="text" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="ibu or abi">'}${forgot ? '' : `<label for="authPassword">${reset ? 'New password' : 'Password'}</label><div class="auth-password"><input id="authPassword" type="password" required ${reset ? 'minlength="8"' : ''} autocomplete="${reset ? 'new-password' : 'current-password'}"><button type="button" class="quiet" id="togglePassword" aria-label="Show password">Show</button></div>${reset ? '<label for="confirmPassword">Confirm password</label><input id="confirmPassword" type="password" required minlength="8" autocomplete="new-password">' : '<label class="remember-row"><input id="rememberLogin" type="checkbox"> Remember me on this device</label><small>Use only on a trusted, private device.</small>'}`}<p id="authMessage" role="status" aria-live="polite">${esc(message)}</p><button type="submit" class="auth-submit">${reset ? 'Update password' : forgot ? 'Send reset link' : 'Sign in'}</button></form><button class="quiet auth-link" id="authSwitch">${mode === 'login' ? 'Forgot password?' : 'Back to sign in'}</button>${mode === 'login' ? '<button class="quiet auth-link" id="clearSession">Clear saved session</button>' : ''}</div><small class="auth-footer">Private family workspace · Ibu & Abi</small></div>`;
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
          email: loginEmail($('authEmail').value),
          password: $('authPassword').value,
        }),
      );
      await load();
    } catch (e) {
      msg.textContent = /invalid login credentials/i.test(e.message)
        ? 'Wrong username or password.'
        : e.message;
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
