// Unit tests for js/household.js helpers (run: node tests/household.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const pad = (n) => String(n).padStart(2, '0'),
  isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
  shiftDay = (day, n) => {
    let d = new Date(day + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return isoDay(d);
  };
const el = () => ({ before() {}, querySelectorAll: () => [], setAttribute() {} });
const ctx = {
  window: {
    lsUI: {
      toast() {},
      friendly: (e) => e.message,
      cvars: () => '',
      childName: (c) => c.nickname,
      isoDay,
      shiftDay,
      dayLabel: (d) => d,
    },
  },
  document: { addEventListener() {}, createElement: () => ({ dataset: {}, setAttribute() {} }) },
  $: () => el(),
  familyLoad: async () => {},
  familyRender: () => '',
  localStorage: { getItem: () => null, setItem() {} },
  svgIcon: () => '',
  Date,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/household.js'), 'utf8'), ctx);
Object.assign(ctx.window.lsUI, { entry: () => '' });
ctx.paths = {};
ctx.date = () => '2026-12-22';
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/household-more.js'), 'utf8'), ctx);
const { nextDue, taskGroups, suggestions } = ctx.window.LittleStepsHouseholdTest;

assert.equal(nextDue('2026-12-22', 'None'), '');
assert.equal(nextDue('', 'Weekly'), '');
assert.equal(nextDue('2026-12-31', 'Daily'), '2027-01-01');
assert.equal(nextDue('2026-12-22', 'Weekly'), '2026-12-29');
assert.equal(nextDue('2026-01-31', 'Monthly'), '2026-02-28');
assert.equal(nextDue('2028-01-31', 'Monthly'), '2028-02-29');
assert.equal(nextDue('2026-12-15', 'Monthly'), '2027-01-15');
console.log('PASS: repeating task dates (daily, weekly, monthly with short months and leap year).');

const t = (id, data) => ({ id, kind: 'task', data });
let g = taskGroups(
  [
    t('a', { title: 'late', due: '2026-12-20' }),
    t('b', { title: 'today', due: '2026-12-22' }),
    t('c', { title: 'soon', due: '2026-12-25' }),
    t('d', { title: 'any', due: '' }),
    t('e', { title: 'done', due: '2026-12-22', done: true, doneAt: '2026-12-22T08:00' }),
  ],
  '2026-12-22',
);
assert.deepEqual(
  [g.overdue, g.today, g.upcoming, g.anytime, g.done].map((x) => x.map((y) => y.id).join()),
  ['a', 'b', 'c', 'd', 'e'],
);
console.log('PASS: tasks grouped into overdue, today, coming up, anytime and done.');

const r = (name, category, extra = {}) => ({ kind: 'restock', data: { name, category, ...extra } });
let s = suggestions(
  [
    r('Diapers', 'Baby', { bought: true, timesBought: 5 }),
    r('Rice', 'Kitchen', { bought: true, timesBought: 1 }),
    r('Wipes', 'Baby', { bought: false }),
  ],
  'All',
);
assert.equal(s[0].name, 'Diapers');
assert(!s.some((x) => x.name === 'Wipes'), 'items already on the list are not suggested');
assert(
  s.some((x) => x.name === 'Eggs'),
  'staples fill the rest',
);
assert(suggestions([], 'Baby').every((x) => x.category === 'Baby'));
console.log(
  'PASS: quick-add suggestions (most bought first, skips listed items, category filter).',
);

const { billDue, billStatus, nextYearly, taxSummary } = ctx.window.LittleStepsMoreTest;
assert.equal(billDue({ dueDay: 31 }, '2026-02'), '2026-02-28');
assert.equal(billDue({ dueDay: 15, start: '2026-12' }, '2026-11'), '');
assert.equal(billDue({ dueDay: 10, repeat: 'Yearly', month: 3 }, '2027-03'), '2027-03-10');
assert.equal(billDue({ dueDay: 10, repeat: 'Yearly', month: 3 }, '2027-04'), '');
assert.equal(billStatus({ dueDay: 20 }, '2026-12', '2026-12-22'), 'overdue');
assert.equal(billStatus({ dueDay: 24 }, '2026-12', '2026-12-22'), 'soon');
assert.equal(billStatus({ dueDay: 30 }, '2026-12', '2026-12-22'), 'upcoming');
assert.equal(billStatus({ dueDay: 20, paid: { '2026-12': {} } }, '2026-12', '2026-12-22'), 'paid');
console.log('PASS: bills recur monthly/yearly, short months clamp, overdue/soon/paid status.');

assert.equal(nextYearly('2020-12-25', '2026-12-22'), '2026-12-25');
assert.equal(nextYearly('2020-03-01', '2026-12-22'), '2027-03-01');
assert.equal(nextYearly('2024-02-29', '2026-12-22'), '2027-02-28');
assert.equal(nextYearly('2024-02-29', '2027-12-22'), '2028-02-29');
assert.equal(nextYearly('2020-12-22', '2026-12-22'), '2026-12-22');
console.log('PASS: yearly dates (birthdays, renewals, 29 Feb).');

const e = (relief, amount, day) => ({ data: { relief, amount, day } });
let tax = taxSummary(
  [
    e('childcare', 2000, '2026-01-05'),
    e('childcare', 1500, '2026-06-05'),
    e('medical', 300, '2026-03-01'),
    e('medical', 999, '2025-03-01'),
    e('none', 50, '2026-01-01'),
  ],
  2026,
);
assert.equal(tax.by.childcare.claimed, 3500);
assert.equal(tax.by.childcare.capped, 3000);
assert.equal(tax.by.medical.claimed, 300);
assert.equal(tax.total, 3300);
console.log('PASS: tax relief totals per year, capped at each limit, record-only not counted.');
