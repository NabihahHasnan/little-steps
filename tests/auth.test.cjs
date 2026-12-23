// Unit tests for username sign-in in js/auth.js (run: node tests/auth.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const ctx = { location: { hash: '' }, URLSearchParams, localStorage: {}, sessionStorage: {} };
vm.createContext(ctx);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, '../js/auth.js'), 'utf8') +
    '\nthis.T = { loginEmail, usernameOf, LOGIN_DOMAIN };',
  ctx,
);
const { loginEmail, usernameOf, LOGIN_DOMAIN } = ctx.T;

assert.equal(LOGIN_DOMAIN, 'little-steps.invalid', 'reserved domain that can never receive mail');
assert.equal(loginEmail('ibu'), 'ibu@little-steps.invalid');
assert.equal(loginEmail('  Abi '), 'abi@little-steps.invalid', 'trims and ignores capitals');
assert.equal(loginEmail('Me@Example.com'), 'me@example.com', 'a full email still works');
assert.throws(() => loginEmail('ibu abi'), /letters and numbers/);
assert.throws(() => loginEmail(''), /letters and numbers/);
assert.equal(usernameOf('ibu@little-steps.invalid'), 'ibu');
assert.equal(usernameOf('me@example.com'), 'me@example.com');
console.log('PASS: usernames map to private sign-in addresses; emails still work.');
