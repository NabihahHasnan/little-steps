const assert = require('assert'),
  fs = require('fs'),
  vm = require('vm');
const ctx = {
  window: { lsUI: { toast() {}, friendly: (e) => e.message, dayLabel: (d) => d } },
  document: {
    createElement: () => ({ addEventListener() {} }),
    body: { append() {} },
    addEventListener() {},
  },
  familyRender: () => '',
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../js/milestones-view.js', 'utf8'), ctx);
const { milestoneGroups } = ctx.window.LittleStepsMilestonesViewTest;
const T = (id, cat, min, max) => ({ id, data: { title: id, category: cat, min, max } });
const O = (link, day, status) => ({ data: { link, day, status } });
const tpl = [
  T('a', 'Sensorial', 36, 72),
  T('b', 'Sensorial', 36, 72),
  T('c', 'Practical Life', 36, 72),
  T('d', 'Practical Life', 12, 24),
  T('e', 'Science', 36, 72),
];
const obs = [
  O('a', '2026-01-01', 'Emerging'),
  O('a', '2026-03-01', 'Independent'),
  O('c', '2026-02-01', 'Needs practice'),
];
let r = milestoneGroups(tpl, obs, 48, false);
assert.equal(r.total.all, 4, 'age filter drops d (12-24 months)');
assert.equal(r.total.done, 1, 'latest check wins: a is Independent');
assert.equal(r.total.working, 1);
assert.equal(r.total.todo, 2);
assert.equal(
  r.groups.map((g) => g.name).join(),
  'Sensorial,Practical Life,Science',
  'biggest group first',
);
assert.equal(milestoneGroups(tpl, obs, 48, true).total.all, 5, 'all ages');
assert.equal(
  milestoneGroups(tpl, obs, null, false).total.all,
  0,
  'no birthdate, nothing for this age',
);
console.log('PASS: milestone groups, latest status and progress counts.');

const { progressSeries, previousStatus, minusMonths } = ctx.window.LittleStepsMilestonesViewTest;
assert.equal(minusMonths('2026-05-31', 3), '2026-02-28', 'end of month clamps');
assert.equal(minusMonths('2026-12-23', 12), '2025-12-23');
{
  const list = [T('a', 'X', 0, 99), T('b', 'X', 0, 99)];
  const obs = [
    O('a', '2026-03-10', 'Emerging'),
    O('a', '2026-08-01', 'Independent'),
    O('b', '2026-11-01', 'Observed'),
  ];
  const s = progressSeries(list, obs, '2026-12-23');
  assert.equal(
    s.map((p) => p.day).join(),
    '2025-12-23,2026-03-23,2026-06-23,2026-09-23,2026-12-23',
    'every 3 months, starting before the first check',
  );
  assert.equal(s.map((p) => p.done).join(), '0,0,0,1,2', 'achieved count as of each point');
  assert.equal(progressSeries(list, [], '2026-12-23').length, 0, 'no checks, no chart');
  assert.equal(previousStatus(obs, 'a').data.status, 'Emerging');
  assert.equal(previousStatus(obs, 'b'), null);
}
console.log('PASS: progress every 3 months and previous status.');
