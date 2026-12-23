'use strict';
const $ = (id) => document.getElementById(id),
  esc = (x) =>
    String(x ?? '').replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
const subjects = ['Mathematics', 'English', 'Bahasa Malaysia', 'Iqra', 'Fine Motor', 'Free Play'],
  icons = ['math', 'book', 'book', 'book', 'art', 'target'],
  outcomes = ['Independent', 'With help', 'Needs practice', 'Exploring'];
const cfg = window.LITTLE_STEPS_CONFIG || {},
  cloud = !!(cfg.url && cfg.key),
  api =
    cloud && window.supabase
      ? window.supabase.createClient(cfg.url, cfg.key, {
          auth: {
            storage: authStorage,
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
          },
        })
      : null;
const date = () => {
  let d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
// randomUUID only exists on https/localhost; getRandomValues works everywhere (e.g. LAN testing).
const uid = () =>
  crypto.randomUUID
    ? crypto.randomUUID()
    : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) =>
        (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16),
      );
let books = [],
  lessons = [],
  allLessons = [],
  parents = [],
  user = null,
  view = 'Family',
  period = 'month',
  month = date().slice(0, 7),
  filter = '',
  busy = false,
  authorized = false;
const tabs = [
  ['Family', '⌂'],
  ['Calendar', '▦'],
  ['Overview', '▤'],
  ['Books', '▥'],
  ['Skills', '✧'],
  ['Revision', '↻'],
  ['History', '≡'],
  ['Milestones', '✿'],
  ['Classes', '◷'],
  ['Health', '♡'],
  ['Payments', 'RM'],
  ['Records', '▣'],
  ['Settings', '⚙'],
];
const navGroups = [
  ['Workspace', ['Family', 'Calendar']],
  ['Learning', ['Overview', 'Books', 'Skills', 'Revision', 'History', 'Milestones']],
  ['Care & activities', ['Classes', 'Health', 'Payments', 'Records']],
  ['Preferences', ['Settings']],
];
const navNames = {
  Family: 'Home',
  Overview: 'Learning',
  Records: 'Records',
  Modules: 'Modules',
  History: 'Learning history',
  Skills: 'Skills tracker',
};
function navButton(n, extra = '') {
  let i = svgIcon(viewIcons[n]);
  return `<button class="${view === n ? 'active' : ''} ${extra}" data-view="${n}" ${view === n ? 'aria-current="page"' : ''}><span aria-hidden="true">${i}</span><b>${navNames[n] || n}</b></button>`;
}
function navigation() {
  return `<div class="desktopnav">${navGroups.map(([label, names]) => `<div class="navgroup"><small>${label}</small>${names.map((n) => navButton(n)).join('')}</div>`).join('')}</div><div class="mobilenav">${navButton('Family')}${navButton('Calendar')}<button class="mobileadd" data-act="quick"><span>${svgIcon('plus')}</span><b>Add</b></button>${navButton('Modules')}${navButton('Settings')}</div>`;
}
const seed = [
  ['Step-by-Step Mathematics (2–3)', 'Mathematics', 'Chinese'],
  ['Number Recognition', 'Mathematics', 'Chinese'],
  ['Reading Fluency & Comprehension', 'English', 'English'],
  ['Sight Word Fluency Check', 'English', 'English'],
  ['Kumon Simple Drawing (2–4)', 'Fine Motor', 'Chinese'],
  ['Iqra 1', 'Iqra', 'Arabic'],
  ['Bacaan BM', 'Bahasa Malaysia', 'Malay'],
].map((a, i) => ({
  id: 'book' + i,
  title: a[0],
  subject: a[1],
  language: a[2],
  total: null,
  archived: false,
  cover: '',
}));
const notice = (s, err = false) => {
  $('status').innerHTML = s ? `<div class="notice ${err ? 'error' : ''}">${esc(s)}</div>` : '';
};
function store() {
  localStorage.setItem('little-steps-demo-v1', JSON.stringify({ books, lessons: allLessons }));
}
function check(r) {
  if (r.error) throw Error(r.error.message);
  return r.data;
}
async function load() {
  if (cloud) {
    if (recoveryMode) return authScreen('reset');
    if (!api) throw Error('Cannot load Supabase client. Check internet connection.');
    let session = check(await api.auth.getSession());
    user = session.session ? check(await api.auth.getUser())?.user : null;
    if (!user) {
      authorized = false;
      return login();
    }
    let p = check(await api.from('parents').select('*').eq('id', user.id).maybeSingle());
    if (!p) {
      authorized = false;
      return login('This account has not been enrolled. Ask the family administrator.');
    }
    authorized = true;
    parents = check(await api.rpc('family_names'));
    [books, allLessons] = await Promise.all([
      api.from('books').select('*').order('title').then(check),
      fetchAll('lessons').then((a) =>
        a.sort(
          (x, y) =>
            y.day.localeCompare(x.day) || String(y.created_at).localeCompare(String(x.created_at)),
        ),
      ),
    ]);
  } else {
    let saved = JSON.parse(localStorage.getItem('little-steps-demo-v1') || 'null');
    books = saved?.books || seed;
    allLessons = saved?.lessons || [];
    parents = [
      { id: 'mama', name: 'Ibu' },
      { id: 'papa', name: 'Abi' },
    ];
    authorized = true;
  }
  await familyLoad();
  render();
}
function login(msg = '') {
  authScreen('login', msg);
}
const name = (id) => parents.find((p) => p.id === id)?.name || 'Parent',
  title = (id) => books.find((b) => b.id === id)?.title || 'No book';
function pages(s) {
  let set = new Set();
  for (let x of String(s || '').split(/[,;]/)) {
    let m = x.trim().match(/^(\d+)(?:\s*[-–]\s*(\d+))?$/);
    if (m) {
      let a = +m[1],
        b = +(m[2] || m[1]);
      if (a > 0 && b >= a && b - a <= 1000) for (let i = a; i <= b; i++) set.add(i);
    }
  }
  return set;
}
function progress(b) {
  let done = new Set();
  lessons
    .filter((l) => l.book_id === b.id && l.completed)
    .forEach((l) =>
      pages(l.pages).forEach((p) => {
        if (!b.total || p <= b.total) done.add(p);
      }),
    );
  let next = 1;
  while (done.has(next)) next++;
  return {
    count: done.size,
    next: b.total && next > b.total ? 'Finished' : next,
    pct: b.total ? Math.min(100, (done.size / b.total) * 100) : 0,
  };
}
function latestSkills() {
  let m = new Map();
  [...lessons]
    .sort(
      (a, b) =>
        b.day.localeCompare(a.day) ||
        String(b.created_at || '').localeCompare(String(a.created_at || '')),
    )
    .forEach((l) => {
      let k = l.subject + '|' + l.skill.trim().toLowerCase();
      if (l.skill.trim() && !m.has(k)) m.set(k, l);
    });
  return [...m.values()];
}
function selected() {
  let d = date();
  if (period === 'all') return lessons;
  if (period === 'month') return lessons.filter((l) => l.day.startsWith(d.slice(0, 7)));
  let start = new Date(d + 'T12:00:00');
  start.setDate(start.getDate() - 6);
  let key = `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
  return lessons.filter((l) => l.day >= key && l.day <= d);
}
function metric(label, n, icon) {
  return `<div class="card metric"><span class="symbol">${svgIcon({ '▤': 'book', '◷': 'clock', '▥': 'library', '↻': 'refresh', RM: 'wallet', '▣': 'folder', '↧': 'download' }[icon])}</span><strong>${n}</strong><small>${label}</small></div>`;
}
function bookCard(b) {
  let p = progress(b);
  return `<article class="card book"><div class="cover">${b.cover && /^data:image\/(jpeg|png|webp);base64,/.test(b.cover) ? `<img alt="Book cover" src="${esc(b.cover)}">` : svgIcon(icons[subjects.indexOf(b.subject)] || 'library')}</div><span class="tag">${esc(b.subject)}</span><h3>${esc(b.title)}</h3><small>Printed language: ${esc(b.language || 'Not set')}</small><div class="bar"><b style="width:${p.pct}%"></b></div><small>${p.count}${b.total ? ' / ' + b.total : ''} unique pages completed · Next: ${p.next}</small><div class="row"><button data-act="lesson" data-id="${b.id}">Log</button><button class="quiet" data-act="book" data-id="${b.id}">Edit</button></div></article>`;
}
function activity(l) {
  return `<div class="item row spread"><div><h3>${esc(title(l.book_id))}</h3><small>${esc(l.day)} · ${esc(l.skill)} · ${esc(l.pages || 'Activity')} · ${esc(l.outcome)}</small></div><span class="tag">${esc(name(l.parent_id))}</span></div>`;
}
function render() {
  if (!authorized) return;
  document.body.classList.remove('auth-screen');
  applyTheme(current());
  lessons = allLessons.filter(
    (l) => l.child_id === activeChild || (!cloud && !l.child_id && activeChild === 'demo-child'),
  );
  $('add').hidden = false;
  $('sync').hidden = false;
  $('today').textContent = new Date().toLocaleDateString('en-MY', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  $('heading').textContent = navNames[view] || view;
  $('nav').innerHTML = navigation();
  notice(
    cloud
      ? 'Private family workspace · ' + name(user.id)
      : 'Demo mode · Records stay on this browser only. Connect Supabase before sharing.',
  );
  let s = selected(),
    skills = latestSkills(),
    rev = skills.filter((l) => ['With help', 'Needs practice'].includes(l.outcome)),
    html = '';
  if (view === 'Overview') {
    html = `<div class="hero"><small>OUR FAMILY LEARNING JOURNEY</small><h2>Small steps, big discoveries.</h2><p>Ten little minutes together. A lifetime of curiosity.</p><button data-act="lesson">＋ Record a learning moment</button></div><div class="row spread"><h2>Learning overview</h2><select id="period" style="width:auto"><option value="month">This month</option><option value="week">Last 7 days</option><option value="all">All time</option></select></div><div class="grid">${metric('Learning sessions', s.length, '▤')}${metric(
      'Minutes together',
      s.reduce((a, l) => a + l.minutes, 0),
      '◷',
    )}${metric('Books explored', new Set(s.map((l) => l.book_id).filter(Boolean)).size, '▥')}${metric('Skills to revisit', rev.length, '↻')}</div><div class="grid two"><div class="card"><h2>Subject overview</h2><p class="caption">Sessions, not performance scores</p>${subjects
      .map((x, i) => {
        let n = s.filter((l) => l.subject === x).length;
        return `<div class="row spread" style="margin-top:12px"><span>${svgIcon(icons[i])} ${x}</span><small>${n} sessions</small></div><div class="bar"><b style="width:${s.length ? (n / s.length) * 100 : 0}%"></b></div>`;
      })
      .join(
        '',
      )}</div><div class="card"><h2>A little revision</h2>${rev.length ? rev.slice(0, 4).map(activity).join('') : '<p class="empty">Skills needing practice will appear here.</p>'}<button class="quiet" data-view="Revision">View revision list</button></div></div><div class="row spread sectiontitle"><h2>Continue learning</h2><button class="quiet" data-view="Books">View library</button></div><div class="grid three">${books
      .filter((b) => !b.archived)
      .slice(0, 3)
      .map(bookCard)
      .join(
        '',
      )}</div><div class="card"><h2>Recent activity</h2>${lessons.length ? lessons.slice(0, 5).map(activity).join('') : '<p class="empty">Your first learning moment starts here.</p>'}</div>`;
  }
  if (view === 'Books')
    html = `<div class="row spread"><h2>Our little library</h2><button data-act="book">＋ Add book</button></div><div class="grid three">${books
      .filter((b) => !b.archived)
      .map(bookCard)
      .join('')}</div>${
      books.some((b) => b.archived)
        ? '<h2>Archived books</h2><div class="grid three">' +
          books
            .filter((b) => b.archived)
            .map(bookCard)
            .join('') +
          '</div>'
        : ''
    }`;
  if (view === 'Skills' || view === 'Revision')
    html = `<div class="card"><h2>${view === 'Skills' ? 'Little milestones' : 'Skills to revisit'}</h2><p class="caption">Latest recorded understanding; no grades or targets.</p>${(view === 'Skills' ? skills : rev).map((l) => `<div class="item row spread"><div><small>${esc(l.subject)}</small><h3>${esc(l.skill)}</h3><small>Last practised ${esc(l.day)}</small></div><div><span class="tag">${esc(l.outcome)}</span> <button class="quiet" data-act="repeat" data-id="${l.id}">Practise</button></div></div>`).join('') || '<p class="empty">Nothing recorded yet.</p>'}</div>`;
  if (view === 'History')
    html = `<div class="card"><div class="row spread"><h2>Learning journal</h2><button data-act="export" class="quiet">↓ CSV</button></div><label for="filter">Filter by subject</label><select id="filter"><option value="">All subjects</option>${subjects.map((x) => `<option>${x}</option>`).join('')}</select><div class="tablewrap"><table><thead><tr><th>Date</th><th>Subject / Book</th><th>Page</th><th>Skill</th><th>Outcome</th><th>Parent</th><th>Actions</th></tr></thead><tbody>${lessons
      .filter((l) => !filter || l.subject === filter)
      .map(
        (l) =>
          `<tr><td>${esc(l.day)}</td><td>${esc(l.subject)}<small>${esc(title(l.book_id))}</small></td><td>${esc(l.pages)}</td><td>${esc(l.skill)}<small>${esc(l.notes)}</small></td><td>${esc(l.outcome)}<small>${l.minutes} min · ${esc(l.mood)}</small></td><td>${esc(name(l.parent_id))}</td><td><button class="quiet" data-act="editlesson" data-id="${l.id}">Edit</button> <button class="danger" data-act="delete" data-id="${l.id}">Delete</button></td></tr>`,
      )
      .join(
        '',
      )}</tbody></table></div>${lessons.length ? '' : '<p class="empty">No sessions yet.</p>'}</div>`;
  if (view === 'Calendar') {
    let [y, m] = month.split('-').map(Number),
      first = new Date(y, m - 1, 1).getDay(),
      days = new Date(y, m, 0).getDate();
    html = `<div class="card"><div class="row spread"><button class="quiet" data-act="prev">‹</button><h2>${new Date(y, m - 1, 1).toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2><button class="quiet" data-act="next">›</button></div><div class="calendar" style="margin-top:18px">${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((x) => `<small>${x}</small>`).join('')}${'<div></div>'.repeat(first)}${Array.from(
      { length: days },
      (_, i) => {
        let d = month + '-' + String(i + 1).padStart(2, '0'),
          n = lessons.filter((l) => l.day === d).length;
        return `<div class="day ${n ? 'has' : ''}">${i + 1}${n ? `<small>${n} lesson${n > 1 ? 's' : ''}</small>` : ''}</div>`;
      },
    ).join('')}</div></div>`;
  }
  if (view === 'Settings')
    html = `<div class="card"><h2>Family workspace</h2><p class="muted">${cloud ? 'Signed in as ' + esc(name(user.id)) : 'Local demo: not shared across devices.'}</p><div class="item"><h3>Data backup</h3><button class="quiet" data-act="export">Export lessons CSV</button></div><div class="item"><h3>Install on your phone</h3><p>In Safari, use Share → Add to Home Screen. In Chrome, use the browser menu → Install app or Add to Home screen.</p></div>${cloud ? '<button data-act="logout">Sign out</button>' : '<p>Follow README.md to enable shared parent accounts.</p>'}</div>`;
  html = familyRender(view, html);
  $('content').innerHTML = html;
  if ($('period')) {
    $('period').value = period;
    $('period').onchange = (e) => {
      period = e.target.value;
      render();
    };
  }
  if ($('filter')) {
    $('filter').value = filter;
    $('filter').onchange = (e) => {
      filter = e.target.value;
      render();
    };
  }
}
const opt = (arr, val) =>
  arr.map((x) => `<option ${x === val ? 'selected' : ''}>${esc(x)}</option>`).join('');
const field = (n, label, value = '', type = 'text', extra = '') =>
  `<label for="${n}">${label}</label><input name="${n}" id="${n}" type="${type}" value="${esc(value)}" ${extra}>`;
let edit = null;
function openEditor(kind, id) {
  if (!authorized) return;
  let b = books.find((x) => x.id === id),
    l = lessons.find((x) => x.id === id);
  edit = { kind, id };
  $('formError').textContent = '';
  $('modalTitle').textContent =
    kind === 'book'
      ? b
        ? 'Edit book'
        : 'Add a book'
      : kind === 'editlesson'
        ? 'Edit learning record'
        : 'Log a learning moment';
  let source = kind === 'editlesson' || kind === 'repeat' ? l : null;
  if (kind === 'book') {
    $('fields').innerHTML =
      field('title', 'Book title', b?.title, 'text', 'required maxlength="160"') +
      `<label for="subject">Subject</label><select name="subject" id="subject">${opt(subjects, b?.subject)}</select>` +
      field('language', 'Printed language', b?.language) +
      field('total', 'Total pages (optional)', b?.total, 'number', 'min="1" max="10000"') +
      `<label for="cover">Book cover photo (optional)</label><input id="cover" name="cover" type="file" accept="image/jpeg,image/png,image/webp"><label><input style="width:auto" name="archived" type="checkbox" ${b?.archived ? 'checked' : ''}> Archive book</label>`;
  } else {
    let chosen = source?.book_id || b?.id || '',
      subject = source?.subject || b?.subject || subjects[0],
      p = b ? progress(b).next : '';
    $('fields').innerHTML =
      field('day', 'Date', kind === 'editlesson' ? l.day : date(), 'date', 'required') +
      `<label for="book_id">Book (optional)</label><select name="book_id" id="book_id"><option value="">No book / play</option>${books
        .filter((x) => !x.archived || x.id === chosen)
        .map(
          (x) =>
            `<option value="${x.id}" ${x.id === chosen ? 'selected' : ''}>${esc(x.title)}</option>`,
        )
        .join(
          '',
        )}</select><label for="subject">Subject</label><select id="subject" name="subject">${opt(subjects, subject)}</select>` +
      field(
        'pages',
        'Pages (e.g. 4–5 or 4, 7)',
        source?.pages || (typeof p === 'number' ? p : ''),
      ) +
      `<label><input style="width:auto" type="checkbox" name="completed" ${kind === 'editlesson' && l.completed ? 'checked' : ''}> Mark these pages completed</label>` +
      field('skill', 'Skill practised', source?.skill, 'text', 'required maxlength="160"') +
      `<label for="outcome">Understanding</label><select id="outcome" name="outcome">${opt(outcomes, kind === 'editlesson' ? l.outcome : 'With help')}</select>` +
      field('minutes', 'Minutes', source?.minutes || 10, 'number', 'required min="1" max="180"') +
      `<label for="mood">Mood</label><select id="mood" name="mood">${opt(['', 'Happy', 'Neutral', 'Tired / not interested'], source?.mood)}</select><label for="notes">Notes (optional)</label><textarea id="notes" name="notes" maxlength="2000">${esc(kind === 'editlesson' ? l.notes : '')}</textarea>` +
      (!cloud
        ? `<label for="parent_id">Recorded by</label><select name="parent_id" id="parent_id"><option value="mama">Mama</option><option value="papa" ${l?.parent_id === 'papa' ? 'selected' : ''}>Papa</option></select>`
        : '');
    $('book_id').onchange = () => {
      let x = books.find((b) => b.id === $('book_id').value);
      if (x) {
        $('subject').value = x.subject;
        let p = progress(x).next;
        $('pages').value = typeof p === 'number' ? p : '';
      }
    };
  }
  $('modal').showModal();
}
async function photo(file) {
  if (!file?.size) return null;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12000000)
    throw Error('Choose a JPEG, PNG or WebP image under 12 MB.');
  let bitmap = await createImageBitmap(file),
    canvas = document.createElement('canvas'),
    scale = Math.min(1, 480 / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.75);
}
async function save(table, row, id) {
  if (table === 'lessons') {
    if (!activeChild) throw Error('Add a child in Settings first.');
    row.child_id = activeChild;
  }
  if (cloud) {
    if (id) check(await api.from(table).update(row).eq('id', id));
    else check(await api.from(table).insert(row));
    await load();
  } else {
    let arr = table === 'books' ? books : allLessons;
    if (id) {
      let i = arr.findIndex((x) => x.id === id);
      arr[i] = { ...arr[i], ...row };
    } else arr.unshift({ ...row, id: uid(), created_at: new Date().toISOString() });
    store();
    render();
  }
}
$('editor').onsubmit = async (e) => {
  e.preventDefault();
  if (busy) return;
  busy = true;
  let btn = e.target.querySelector('button[type=submit]');
  btn.disabled = true;
  try {
    let f = new FormData(e.target),
      o = Object.fromEntries(f),
      id = edit.id;
    if (edit.kind === 'book') {
      let cover = await photo(f.get('cover')),
        row = {
          title: o.title.trim(),
          subject: o.subject,
          language: o.language.trim(),
          total: o.total ? +o.total : null,
          archived: f.has('archived'),
        };
      if (!row.title) throw Error('Enter a book title.');
      if (cover) row.cover = cover;
      await save('books', row, id);
    } else {
      let b = books.find((x) => x.id === o.book_id),
        row = {
          book_id: o.book_id || null,
          subject: b?.subject || o.subject,
          day: o.day,
          pages: o.pages.trim(),
          completed: f.has('completed'),
          skill: o.skill.trim(),
          outcome: o.outcome,
          minutes: +o.minutes,
          mood: o.mood,
          notes: o.notes.trim(),
        };
      if (!row.skill) throw Error('Enter a skill.');
      if (row.completed && (!b || !pages(row.pages).size))
        throw Error('Choose a book and enter numeric pages before marking complete.');
      if (row.completed && b.total && [...pages(row.pages)].some((x) => x > b.total))
        throw Error('Page exceeds book total.');
      let updating = edit.kind === 'editlesson';
      if (!updating) row.parent_id = cloud ? user.id : o.parent_id;
      else if (!cloud) row.parent_id = o.parent_id;
      await save('lessons', row, updating ? id : null);
    }
    $('modal').close();
  } catch (e) {
    $('formError').textContent = e.message;
  } finally {
    busy = false;
    btn.disabled = false;
  }
};
function exportCSV() {
  let rows = [
      [
        'Date',
        'Subject',
        'Book',
        'Pages',
        'Completed',
        'Skill',
        'Outcome',
        'Minutes',
        'Mood',
        'Notes',
        'Parent',
      ],
      ...lessons.map((l) => [
        l.day,
        l.subject,
        title(l.book_id),
        l.pages,
        l.completed,
        l.skill,
        l.outcome,
        l.minutes,
        l.mood,
        l.notes,
        name(l.parent_id),
      ]),
    ],
    csv = rows
      .map((r) =>
        r
          .map((x) => {
            let s = String(x ?? '');
            if (/^[\s]*[=+\-@]/.test(s)) s = "'" + s;
            return '"' + s.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n'),
    u = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })),
    a = document.createElement('a');
  a.href = u;
  a.download = 'little-steps-learning.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
document.addEventListener('click', async (e) => {
  let el = e.target.closest('[data-view],[data-act]');
  // <body data-view> only records the current page for CSS; a tap on it is not navigation.
  if (!el || el === document.body || !authorized) return;
  if (el.dataset.view) {
    view = el.dataset.view;
    render();
    window.scrollTo(0, 0);
    return;
  }
  let a = el.dataset.act,
    id = el.dataset.id;
  try {
    if (['book', 'lesson', 'editlesson', 'repeat'].includes(a)) openEditor(a, id);
    if (a === 'quick') quickMenu();
    if (a === 'export') exportCSV();
    if (a === 'delete' && confirm('Delete this learning record?')) {
      if (cloud) {
        check(await api.from('lessons').delete().eq('id', id));
        await load();
      } else {
        allLessons = allLessons.filter((l) => l.id !== id);
        store();
        render();
      }
    }
    if (a === 'logout') {
      check(await api.auth.signOut({ scope: 'local' }));
      authorized = false;
      books = [];
      lessons = [];
      allLessons = [];
      children = [];
      records = [];
      templates = [];
      login();
    }
    if (a === 'prev' || a === 'next') {
      let [y, m] = month.split('-').map(Number),
        d = new Date(y, m - 1 + (a === 'next' ? 1 : -1), 1);
      month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      render();
    }
  } catch (e) {
    notice(e.message, true);
  }
});
$('close').onclick = () => $('modal').close();
$('add').onclick = () => openEditor('lesson');
$('sync').onclick = () => load().catch((e) => notice(e.message, true));
function bootLittleSteps() {
  startAuth();
  load().catch((e) => {
    notice(e.message, true);
    if (cloud && api) login(e.message);
  });
}
if (document.readyState === 'loading')
  document.addEventListener('DOMContentLoaded', bootLittleSteps, { once: true });
else bootLittleSteps();
if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
  navigator.serviceWorker.register('./sw.js').catch(() => {});
