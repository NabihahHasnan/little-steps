// Unit tests for js/milestones-io.js (run: node tests/milestones-io.test.cjs).
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict'),
  path = require('node:path');

const el = () => ({ append() {}, addEventListener() {} });
const ctx = {
  window: { lsUI: { toast() {}, friendly: (e) => e.message } },
  document: { addEventListener() {}, createElement: () => ({}), body: el() },
  defs: {
    template: [['category', 'Category', 'select:Developmental|Mathematics|Iqra|Gross motor|Other']],
  },
  familyRender: () => '',
  $: () => ({}),
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/milestones-io.js'), 'utf8'), ctx);
const { parseCsv, toCsv, planImport } = ctx.window.LittleStepsMilestonesTest;

let rows = parseCsv(
  '\uFEFFid,title,category\r\n,"Says ""mama"", waves",Iqra\r\n,"two\nlines",Other\r\n\r\n',
);
assert.equal(rows.length, 3);
assert.equal(rows[1][1], 'Says "mama", waves');
assert.equal(rows[2][1], 'two\nlines');
assert.equal(parseCsv('title;min_months\nA;1')[1][1], '1', 'semicolon files from Excel');
assert.deepEqual(JSON.parse(JSON.stringify(parseCsv(toCsv([['a', 'b,c', 'd"e']])))), [
  ['a', 'b,c', 'd"e'],
]);
console.log('PASS: CSV reading handles quotes, commas, line breaks, BOM and semicolons.');

const base = fs.readFileSync(
  path.join(__dirname, '../assets/templates/milestone-templates.csv'),
  'utf8',
);
let real = planImport(
  parseCsv(base),
  [],
  [
    'Developmental',
    'Mathematics',
    'English',
    'Bahasa Malaysia',
    'Iqra',
    'Fine Motor',
    'Self-care',
    'Social & emotional',
    'Communication',
    'Gross motor',
    'Other',
  ],
);
assert.equal(real.errors.length, 0, real.errors.join('\n'));
assert.equal(real.warnings.length, 0, real.warnings.join('\n'));
assert(real.add.length >= 150, 'base template has the full list');
console.log(
  `PASS: the base template file is valid (${real.add.length} milestones, every category recognised).`,
);

const existing = [
  {
    id: 't1',
    data: { title: 'Walks alone', category: 'Gross motor', min: '12', max: '18', method: '' },
  },
  {
    id: 't2',
    data: {
      title: 'Counts to 10',
      category: 'Mathematics',
      min: '48',
      max: '72',
      method: 'Count toys',
    },
  },
];
let p = planImport(
  parseCsv(
    'id,title,category,min_months,max_months,how_to_check\n' +
      't1,Walks alone,Gross motor,12,18,Watch at the park\n' + // changed method
      ',Counts to 10,mathematics,48,72,Count toys\n' + // same (matched by title + ages; category any case)
      ',Reads Iqra 1,Iqra,48,72,\n' + // new
      ',Reads Iqra 1,Iqra,48,72,\n' + // duplicate in file
      ',Jumps,Sports,24,36,\n' + // unknown category -> Other
      ',,Other,1,2,\n' + // no title
      ',Rolls over,Gross motor,6,3,\n' + // min > max
      ',Sits,Gross motor,six,8,\n', // not a number
  ),
  existing,
);
assert.equal(p.update.length, 1);
assert.equal(p.update[0].id, 't1');
assert.equal(p.update[0].data.method, 'Watch at the park');
assert.equal(p.same, 1);
assert.equal(
  p.add.map((d) => d.title + ':' + d.category).join(' | '),
  'Reads Iqra 1:Iqra | Jumps:Other',
);
assert.equal(p.errors.length, 3);
assert.equal(p.warnings.length, 2);
assert.match(planImport(parseCsv('foo,bar\n1,2'), []).errors[0], /headings/);
console.log('PASS: upload preview finds new, changed, unchanged, duplicate and wrong rows.');

const { filterTemplates } = ctx.window.LittleStepsMilestonesTest;
const lib = [
  {
    id: 'a',
    data: {
      title: 'Carries a rug',
      category: 'Practical Life',
      min: '36',
      max: '72',
      method: 'Rug work',
    },
  },
  {
    id: 'b',
    data: {
      title: 'Builds the Pink Tower',
      category: 'Sensorial',
      min: '36',
      max: '72',
      method: '',
    },
  },
  {
    id: 'c',
    data: { title: 'Rolls a rug', category: 'Practical Life', min: '24', max: '36', method: '' },
  },
];
assert.equal(
  filterTemplates(lib, '', 'All')
    .map((t) => t.id)
    .join(),
  'c,b,a',
  'sorted by age, then title',
);
assert.equal(filterTemplates(lib, 'RUG', 'All').length, 2);
assert.equal(
  filterTemplates(lib, 'rug work', 'All')
    .map((t) => t.id)
    .join(),
  'a',
  'searches how-to-check too; every word must match',
);
assert.equal(
  filterTemplates(lib, '', 'Sensorial')
    .map((t) => t.id)
    .join(),
  'b',
);
console.log('PASS: milestone manager search and category filter.');

{
  const { planImport: plan } = ctx.window.LittleStepsMilestonesTest;
  const saved = [
    {
      id: 'k1',
      data: {
        title: 'Rolls a rug',
        desc: 'Carries, unrolls and rolls a rug.',
        category: 'Developmental',
        min: '36',
        max: '72',
        method: '',
      },
    },
  ];
  let p = plan(
    [
      ['id', 'title', 'category', 'min_months', 'max_months', 'how_to_check'],
      ['k1', 'Rolls a rug', 'Developmental', '36', '72', ''],
    ],
    saved,
  );
  assert.equal(p.same, 1, 'a sheet without a description column keeps the saved description');
  p = plan(
    [
      ['id', 'title', 'description', 'category', 'min_months', 'max_months'],
      ['k1', 'Rolls a rug', 'New words', 'Developmental', '36', '72'],
    ],
    saved,
  );
  assert.equal(p.update.length, 1);
  assert.equal(p.update[0].data.desc, 'New words');
  p = plan(
    [
      ['title', 'description', 'min_months', 'max_months'],
      ['Pours water', 'From a jug into a cup', '24', '36'],
    ],
    [],
  );
  assert.equal(p.add[0].desc, 'From a jug into a cup');
  console.log(
    'PASS: milestone descriptions upload, update and are kept when the column is missing.',
  );
}
