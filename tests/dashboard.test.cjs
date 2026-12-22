// Unit tests for the quick-log helpers in js/dashboard.js (run: node tests/dashboard.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const el = () => ({
  onsubmit: null,
  onclick: null,
  textContent: '',
  innerHTML: '',
  querySelector: () => el(),
  setAttribute() {},
});
const ctx = {
  window: {},
  paths: {},
  svgIcon: () => '<svg></svg>',
  navNames: {},
  viewIcons: {},
  records: [],
  allLessons: [],
  children: [],
  activeChild: '',
  localStorage: { getItem: () => null, setItem() {} },
  document: { addEventListener() {}, querySelectorAll: () => [] },
  $: () => el(),
  familyRender: () => '',
  navigation: () => '',
  quickMenu() {},
  render() {},
  lessons: [],
  Date,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/dashboard.js'), 'utf8'), ctx);
const { duration, ago, sleepEnd, nextDose, latest, activeDoses, daySummary, shiftDay } =
  ctx.window.LittleStepsDashTest;
const at = (s) => new Date(s);
const log = (type, day, time, extra = {}) => ({
  id: type + day + time,
  data: { type, day, time, ...extra },
});

// duration / ago
assert.equal(duration(0), '0m');
assert.equal(duration(45), '45m');
assert.equal(duration(60), '1h');
assert.equal(duration(130), '2h 10m');
const now = at('2026-12-22T15:00:00');
assert.equal(ago(at('2026-12-22T14:59:40'), now), 'just now');
assert.equal(ago(at('2026-12-22T12:50:00'), now), '2h 10m ago');
assert.equal(ago(at('2026-12-21T10:00:00'), now), 'yesterday');
assert.equal(ago(at('2026-12-18T10:00:00'), now), '4 days ago');
console.log('PASS: durations and "time ago" labels.');

// sleep across midnight, ongoing sleep
assert.equal(sleepEnd({ day: '2026-12-21', time: '22:30', end: '06:15' }).getDate(), 22);
assert.equal(sleepEnd({ day: '2026-12-22', time: '13:00', end: '14:20' }).getHours(), 14);
assert.equal(sleepEnd({ day: '2026-12-22', time: '13:00', end: '' }), null);
// started and stopped in the same minute = 0 minutes, not 24 hours
assert.equal(sleepEnd({ day: '2026-12-22', time: '13:00', end: '13:00' }).getDate(), 22);
let s = daySummary(
  [
    log('feed', '2026-12-22', '08:00'),
    log('feed', '2026-12-22', '11:00'),
    log('diaper', '2026-12-22', '09:00'),
    log('sleep', '2026-12-22', '13:00', { end: '14:20' }),
    log('sleep', '2026-12-22', '16:00', { end: '' }),
    log('feed', '2026-12-21', '23:00'),
  ],
  '2026-12-22',
);
assert.deepEqual({ ...s }, { feeds: 2, diapers: 1, sleepMins: 80 });
console.log('PASS: overnight sleep, ongoing sleep, daily summary.');

// latest + medicine timers
let logs = [
  log('feed', '2026-12-22', '08:00'),
  log('feed', '2026-12-22', '11:30'),
  log('feed', '2026-12-21', '23:59'),
];
assert.equal(latest(logs, 'feed').data.time, '11:30');
assert.equal(latest(logs, 'diaper'), null);
assert.equal(nextDose({ day: '2026-12-22', time: '09:00', every: '6' }).getHours(), 15);
assert.equal(nextDose({ day: '2026-12-22', time: '09:00', every: '' }), null);
let meds = [
  log('medicine', '2026-12-22', '06:00', { name: 'Paracetamol', every: '6' }),
  log('medicine', '2026-12-22', '12:00', { name: 'paracetamol ', every: '6' }), // newest dose wins
  log('medicine', '2026-12-20', '08:00', { name: 'Ibuprofen', every: '8' }), // course over: hidden
  log('medicine', '2026-12-22', '10:00', { name: 'Vitamin D' }), // no repeat: hidden
];
let a = activeDoses(meds, now);
assert.equal(a.length, 1);
assert.equal(a[0].next.getHours(), 18);
assert.equal(
  activeDoses([log('medicine', '2026-12-22', '06:00', { name: 'X', every: '4' })], now)[0].next <=
    now,
  true,
);
assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
assert.equal(shiftDay('2026-12-31', 1), '2027-01-01');
// ongoing sleep: unfinished and started within 24 h
const { ongoingSleep } = ctx.window.LittleStepsDashTest;
assert.equal(
  ongoingSleep([log('sleep', '2026-12-22', '14:00', { end: '' })], now).id,
  'sleep2026-12-2214:00',
);
assert.equal(ongoingSleep([log('sleep', '2026-12-22', '14:00', { end: '14:40' })], now), null);
assert.equal(ongoingSleep([log('sleep', '2026-12-20', '14:00', { end: '' })], now), null);
console.log(
  'PASS: latest log, next medicine dose, overdue dose, finished course hidden, day shifting, ongoing sleep.',
);
