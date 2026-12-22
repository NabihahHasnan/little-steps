// Unit tests for js/extras.js helpers (run: node tests/extras.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const pad = (n) => String(n).padStart(2, '0'),
  isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const el = () => ({
  before() {},
  append() {},
  setAttribute() {},
  addEventListener() {},
  querySelectorAll: () => [],
  dataset: {},
  style: {},
});
const ctx = {
  window: {
    lsUI: {
      toast() {},
      friendly: (e) => e.message,
      cvars: () => '',
      childName: (c) => c?.nickname || '',
      isoDay,
      dayLabel: (d) => d,
      time12: (t) => t,
      entry: () => '',
    },
  },
  document: {
    addEventListener() {},
    createElement: () => el(),
    body: el(),
    documentElement: { dataset: {} },
    querySelector: () => null,
  },
  $: () => el(),
  paths: {},
  fileKinds: ['memory'],
  familyRender: () => '',
  localStorage: { getItem: () => null, setItem() {} },
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  setInterval() {},
  svgIcon: () => '',
  Date,
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/extras.js'), 'utf8'), ctx);
const { vaccinePlan, addMonths, searchFind } = ctx.window.LittleStepsExtrasTest;

assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
assert.equal(addMonths('2025-12-15', 2), '2026-02-15');
console.log('PASS: adding months clamps to the month length.');

const kid = { id: 'c1', birth: '2026-01-10', gender: 'Boy' };
const vax = (id, data) => ({ id, child_id: 'c1', kind: 'vaccination', data });
let plan = vaccinePlan(
  kid,
  [
    vax('a', { title: 'BCG', status: 'Given', given: '2026-01-10' }),
    vax('b', { title: 'Hepatitis B', dose: 'Dose 1', status: 'Given', given: '2026-01-10' }),
    vax('c', { title: 'Hexaxim', dose: '1', status: 'Given', given: '2026-03-12' }),
    vax('d', { title: 'PCV', dose: 'Dose 1', status: 'Scheduled', day: '2026-12-30' }),
  ],
  '2026-12-22',
);
const st = (k) => plan.find((p) => p.key === k);
assert(!plan.some((p) => p.key === 'hpv'), 'HPV is girls only');
assert.equal(st('bcg').status, 'given');
assert.equal(st('hepb1').status, 'given');
assert.equal(st('hexa1').status, 'given');
assert.equal(st('hexa2').status, 'overdue', 'one hand-typed dose 1 must not tick dose 2');
assert.equal(st('pcv1').status, 'booked');
assert.equal(st('mmr1').due, '2026-10-10');
assert.equal(st('mmr1').status, 'overdue');
assert.equal(st('mmr2').status, 'upcoming');
assert.equal(vaccinePlan(kid, [], '2027-01-20').find((p) => p.key === 'mmr2').status, 'due');
assert.equal(st('pcv3').status, 'upcoming');
assert.equal(vaccinePlan({ id: 'x' }, [], '2026-12-22').length, 0);
let linked = vaccinePlan(
  kid,
  [vax('e', { title: 'anything', link: 'nip:mmr1', status: 'Given', given: '2026-10-11' })],
  '2026-12-22',
);
assert.equal(linked.find((p) => p.key === 'mmr1').status, 'given');
console.log(
  'PASS: KKM schedule from birthdate, matches typed and linked records, booked/due/overdue.',
);

const idx = [
  { hay: 'paracetamol 2.5 ml', title: 'Medicine', day: '2026-12-20' },
  { hay: 'klinik kesihatan 12m check', title: 'Klinik', day: '2026-12-24' },
  { hay: 'tnb bill', title: 'TNB', day: '' },
];
assert.equal(searchFind(idx, 'p').length, 0, 'needs 2 letters');
assert.equal(searchFind(idx, 'PARA')[0].title, 'Medicine');
assert.equal(searchFind(idx, 'klinik check').length, 1);
assert.equal(searchFind(idx, 'klinik paracetamol').length, 0);
console.log('PASS: search needs every word, ignores case.');
