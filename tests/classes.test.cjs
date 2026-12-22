const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');
const ctx = {
  window: {},
  document: { addEventListener() {} },
  date: () => '2026-12-09',
  defs: { payment: [], attendance: [] },
  openFamily() {},
  familyRender() {},
  cardRecord() {},
  mine: () => [],
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/classes.js'), 'utf8'), ctx);
const { generate, normalize, monthBounds, packageStats } = ctx.window.LittleStepsClassTest;
const d = {
  day: '2026-12-09',
  until: '2026-12-26',
  repeat: 'Weekly',
  weekdays: [3, 5, 6],
  sameTime: false,
  time: '10:00',
  endtime: '12:00',
  times: {
    3: { start: '10:00', end: '12:00' },
    5: { start: '14:00', end: '16:00' },
    6: { start: '10:00', end: '12:00' },
  },
  exclusions: ['2026-12-25'],
};
let a = generate(d, d.day, d.until);
assert.equal(a.length, 9);
assert.equal(a.filter((s) => !s.excluded).length, 8);
assert.equal(a.find((s) => s.day === '2026-12-11').start, '14:00');
assert.equal(a.find((s) => s.day === '2026-12-25').status, 'Cancelled');
assert.equal(generate({ day: d.day, repeat: 'Weekly' }, d.day, d.until).length, 3);
assert.equal(generate({ ...d, repeat: 'None' }, d.day, d.until).length, 1);
assert.equal(generate({ ...d, repeat: 'Every two weeks' }, d.day, d.until).length, 6);
assert.equal(
  generate(
    { ...d, repeat: 'Custom dates', customDates: ['2026-12-10', '2026-12-20'] },
    d.day,
    d.until,
  ).length,
  2,
);
assert.equal(
  generate({ ...d, repeat: 'Flexible package', customDates: [] }, d.day, d.until).length,
  0,
);
assert.equal(monthBounds('2028-02')[1], '2028-02-29');
assert.equal(packageStats({ id: 'p', data: { packageSessions: 12 } }).left, 12);
console.log(
  'PASS: 3-day weekly recurrence, per-day times, holidays, legacy weekly, one-time, fortnightly, custom, flexible, leap-year calendar, package balance.',
);
const c = { id: 'c', data: d };
let records = [
  {
    id: 'a',
    kind: 'attendance',
    data: {
      link: 'c',
      day: '2026-12-11',
      sessionKey: '2026-12-11',
      status: 'Rescheduled',
      replacementDate: '2026-12-13',
      replacementTime: '11:00',
      replacementEnd: '13:00',
    },
  },
  {
    id: 'b',
    kind: 'attendance',
    data: {
      link: 'c',
      day: '2026-12-09',
      status: 'Attended',
      packageId: 'p',
      chargeSession: 'Yes',
    },
  },
];
ctx.mine = (k) => records.filter((r) => !k || r.kind === k);
const { sessions, snapshot } = ctx.window.LittleStepsClassTest;
let ss = sessions(c, d.day, d.until);
assert.equal(ss.length, 9);
assert.equal(ss.find((s) => s.key === '2026-12-11').day, '2026-12-13');
assert.equal(ss.find((s) => s.key === '2026-12-09').status, 'Attended');
assert.equal(packageStats({ id: 'p', data: { packageSessions: 12 } }).left, 11);
assert.equal(packageStats({ id: 'p', data: { packageSessions: 12 } }, 'b').left, 12);
const updated = {
  ...d,
  weekdays: [1, 3],
  scheduleEffective: '2026-12-16',
  scheduleHistory: [{ ...snapshot(d), from: d.day }],
};
let hs = sessions({ id: 'c', data: updated }, d.day, d.until);
assert(hs.some((s) => s.key === '2026-12-12'));
assert(!hs.some((s) => s.key === '2026-12-19'));
assert(hs.some((s) => s.key === '2026-12-21'));
assert.equal(snapshot({ ...d, sameTime: true, times: {} }).sameTime, true);
console.log(
  'PASS: rescheduling without duplicate session, legacy attendance, charged package balance, schedule history preservation.',
);
const { monthlyFee } = ctx.window.LittleStepsClassTest;
records.push({
  id: 'pay',
  kind: 'payment',
  data: { link: 'c', feeType: 'Monthly', feePeriod: '2026-12', amount: 80 },
});
const fee = monthlyFee(
  { id: 'c', data: { ...d, feeType: 'Monthly', fee: 120, dueDay: 31 } },
  '2026-12',
);
assert.equal(fee.paid, 80);
assert.equal(fee.balance, 40);
assert.equal(fee.day, '2026-12-31');
console.log('PASS: monthly fee balance and due date.');
