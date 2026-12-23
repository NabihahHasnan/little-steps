'use strict';
let children = [],
  records = [],
  templates = [],
  activeChild = '',
  archiveYear = new Date().getFullYear(),
  familyEdit = null,
  archiveReady = null,
  milestoneHistory = false;
const defs = {
  child: [
    ['title', 'Full name', 'text', 1],
    ['nickname', 'Nickname'],
    ['birth', 'Birthdate', 'date', 1],
    ['gender', 'Gender', 'select:Boy|Girl|Not specified'],
    ['theme', 'Appearance', 'select:Automatic|Baby blue|Coral pink|Lavender|Mint green|Peach'],
    ['instagram', 'Instagram URL', 'url'],
    ['notes', 'Profile notes', 'textarea'],
  ],
  template: [
    ['title', 'Milestone title (short)', 'text', 1],
    ['desc', 'Description (optional)', 'textarea'],
    [
      'category',
      'Category',
      'select:Developmental|Mathematics|English|Bahasa Malaysia|Iqra|Fine Motor|Self-care|Social & emotional|Communication|Gross motor|Infant-Toddler|Practical Life|Sensorial|Language Arts|Geography|History|Cosmic Studies|Science|Visual Arts|Other',
    ],
    ['min', 'Minimum age (months)', 'number', 1],
    ['max', 'Maximum age (months)', 'number', 1],
    ['method', 'Assessment method / source', 'textarea'],
  ],
  observation: [
    ['day', 'Observation date', 'date', 1],
    [
      'status',
      'Observation',
      'select:Not assessed|Not yet observed|Emerging|Observed|Independent|With help|Needs practice',
    ],
    ['notes', 'Observation notes', 'textarea'],
  ],
  class: [
    ['title', 'Class name', 'text', 1],
    ['day', 'First / next class date', 'date', 1],
    ['time', 'Start time', 'time'],
    ['endtime', 'End time', 'time'],
    ['repeat', 'Repeat', 'select:None|Weekly'],
    ['until', 'Repeat until', 'date'],
    ['venue', 'Venue'],
    ['map', 'Google Maps URL', 'url'],
    ['teacher', 'Teacher name'],
    ['phone', 'Teacher phone (international format)', 'tel'],
    ['fee', 'Expected fee (RM)', 'number'],
    ['notes', 'Notes', 'textarea'],
  ],
  attendance: [
    ['day', 'Session date', 'date', 1],
    [
      'status',
      'Attendance',
      'select:Attended|Absent|Cancelled|Replacement planned|Replacement attended',
    ],
    ['notes', 'Teacher feedback / notes', 'textarea'],
  ],
  clinic: [
    ['title', 'Clinic / hospital name', 'text', 1],
    ['day', 'Appointment date', 'date', 1],
    ['time', 'Time', 'time'],
    [
      'category',
      'Appointment type',
      'select:Government clinic|Dental|Private clinic|Hospital|Specialist|Other',
    ],
    ['doctor', 'Doctor'],
    ['phone', 'Clinic phone', 'tel'],
    ['venue', 'Venue / address'],
    ['map', 'Google Maps URL', 'url'],
    ['status', 'Status', 'select:Scheduled|Attended|Cancelled'],
    ['notes', 'Reason / findings / follow-up', 'textarea'],
  ],
  vaccination: [
    ['title', 'Vaccine / injection', 'text', 1],
    ['dose', 'Dose'],
    ['day', 'Appointment date', 'date'],
    ['given', 'Actual date administered', 'date'],
    ['venue', 'Clinic'],
    ['status', 'Status', 'select:Scheduled|Given|Deferred'],
    ['notes', 'Notes', 'textarea'],
  ],
  insurance: [
    ['title', 'Insurance company', 'text', 1],
    ['plan', 'Plan name'],
    ['policy', 'Policy number'],
    ['agent', 'Agent name'],
    ['phone', 'Agent phone (international format)', 'tel'],
    ['hotline', 'Customer service phone', 'tel'],
    ['fee', 'Premium (RM)', 'number'],
    ['day', 'Next renewal date', 'date'],
    ['notes', 'Coverage / notes', 'textarea'],
  ],
  favourite: [
    ['title', 'Favourite / preference', 'text', 1],
    ['category', 'Type', 'select:Food|Drink|Toy|Book|Song|Colour|Activity|Other'],
    ['day', 'Recorded date', 'date', 1],
    ['notes', 'Notes', 'textarea'],
  ],
  growth: [
    ['day', 'Measurement date', 'date', 1],
    ['height', 'Height (cm)', 'number'],
    ['weight', 'Weight (kg)', 'number'],
    ['notes', 'Clinic observations', 'textarea'],
  ],
  allergy: [
    ['title', 'Allergy / sensitivity', 'text', 1],
    ['notes', 'Reaction / clinical advice', 'textarea'],
  ],
  medical: [
    ['title', 'Medical history / medication', 'text', 1],
    ['day', 'Date', 'date'],
    ['notes', 'Clinician instructions / notes', 'textarea'],
  ],
  document: [
    ['title', 'Document title', 'text', 1],
    ['day', 'Date / expiry', 'date'],
    ['notes', 'Notes', 'textarea'],
  ],
  memory: [
    ['title', 'Memory / achievement', 'text', 1],
    ['day', 'Date', 'date', 1],
    ['notes', 'Story', 'textarea'],
  ],
  contact: [
    ['title', 'Contact name', 'text', 1],
    ['category', 'Role'],
    ['phone', 'Phone (international format)', 'tel'],
    ['notes', 'Notes', 'textarea'],
  ],
  routine: [
    ['title', 'Routine / independence skill', 'text', 1],
    ['day', 'Date', 'date'],
    ['notes', 'Observation', 'textarea'],
  ],
  size: [
    ['title', 'Clothing / shoe size', 'text', 1],
    ['day', 'Date', 'date'],
    ['notes', 'Measurements / notes', 'textarea'],
  ],
  payment: [
    ['title', 'Payment description', 'text', 1],
    ['day', 'Payment date', 'date', 1],
    [
      'category',
      'Category',
      'select:Classes|Preschool|Healthcare|Insurance|Books and Learning|Other',
    ],
    ['amount', 'Amount paid (RM)', 'number', 1],
    ['method', 'Payment method', 'select:Transfer|Cash|Card|Other'],
    ['notes', 'Notes', 'textarea'],
  ],
};
const labels = {
  class: 'Classes',
  clinic: 'Clinic appointments',
  vaccination: 'Vaccinations',
  insurance: 'Insurance',
  favourite: 'Favourites',
  growth: 'Growth records',
  allergy: 'Allergies',
  medical: 'Medical history',
  document: 'Documents',
  memory: 'Memories',
  contact: 'Contacts',
  routine: 'Routines',
  size: 'Clothing & sizes',
  payment: 'Payments',
};
const fileKinds = ['payment', 'vaccination', 'document', 'insurance', 'memory', 'clinic'];
const money = (n) =>
  new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(Number(n) || 0);
function age(b) {
  if (!b) return null;
  let d = new Date(b + 'T12:00:00'),
    t = new Date();
  return Math.max(
    0,
    (t.getFullYear() - d.getFullYear()) * 12 +
      t.getMonth() -
      d.getMonth() -
      (t.getDate() < d.getDate() ? 1 : 0),
  );
}
function current() {
  return children.find((c) => c.id === activeChild);
}
function mine(kind) {
  return records.filter((r) => r.child_id === activeChild && (!kind || r.kind === kind));
}
function familyStore() {
  localStorage.setItem('little-steps-family-v2', JSON.stringify({ children, records, templates }));
}
async function fetchAll(table) {
  let out = [];
  for (let start = 0; ; start += 500) {
    let part = check(
      await api
        .from(table)
        .select('*')
        .order('id')
        .range(start, start + 499),
    );
    out.push(...part);
    if (part.length < 500) return out;
  }
}
async function familyLoad() {
  if (cloud) {
    [children, records, templates] = await Promise.all(
      ['children', 'family_records', 'milestone_templates'].map(fetchAll),
    );
  } else {
    let o = JSON.parse(localStorage.getItem('little-steps-family-v2') || 'null');
    children = o?.children || [
      {
        id: 'demo-child',
        title: '',
        nickname: 'Little learner',
        birth: '',
        instagram: '',
        notes: '',
      },
    ];
    records = o?.records || [];
    templates = o?.templates || [];
  }
  if (!children.some((c) => c.id === activeChild)) activeChild = children[0]?.id || '';
}
function btn(kind, text, id = '', link = '') {
  return `<button class="quiet" data-family="edit" data-kind="${kind}" data-id="${esc(id)}" data-link="${esc(link)}">${esc(text)}</button>`;
}
function safeLink(v) {
  try {
    let u = new URL(v);
    return ['https:', 'http:'].includes(u.protocol) ? esc(u.href) : '';
  } catch {
    return '';
  }
}
function wa(v) {
  let p = String(v || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = '60' + p.slice(1);
  return p.length >= 8 && p.length <= 15
    ? `<a class="link" target="_blank" rel="noopener noreferrer" href="https://wa.me/${p}">WhatsApp ↗</a>`
    : '';
}
function cardRecord(r) {
  let d = r.data || {},
    title = d.title || d.status || r.kind,
    files = d.files || [];
  return `<article class="card record"><div class="row spread"><h3>${esc(title)}</h3>${btn(r.kind, 'Edit', r.id)}</div>${defs[
    r.kind
  ]
    .filter(([k]) => !['title', 'notes'].includes(k) && d[k])
    .map(
      ([k, l]) =>
        `<div class="row spread detail"><small>${esc(l)}</small><span>${k === 'policy' ? '•••• ' + esc(String(d[k]).slice(-4)) : k === 'amount' || k === 'fee' ? money(d[k]) : esc(d[k])}</span></div>`,
    )
    .join(
      '',
    )}${d.notes ? `<p class="muted">${esc(d.notes)}</p>` : ''}<div class="row">${wa(d.phone)}${safeLink(d.map) ? `<a class="link" target="_blank" rel="noopener noreferrer" href="${safeLink(d.map)}">Directions ↗</a>` : ''}${r.kind === 'class' ? btn('attendance', 'Mark attendance', '', r.id) + btn('payment', 'Record payment', '', r.id) : ''}${files.map((f, i) => (f.archived ? `<small class="tag">Archived: ${esc(f.name)} · ${esc(f.archive || '')}</small>` : `<button class="quiet" data-family="file" data-id="${r.id}" data-index="${i}">↓ ${esc(f.name)}</button>`)).join('')}</div>${
    r.kind === 'class'
      ? mine('attendance')
          .filter((a) => a.data.link === r.id)
          .map(
            (a) =>
              `<div class="item row spread"><small>${esc(a.data.day)} · ${esc(a.data.status)}</small>${btn('attendance', 'Edit', a.id)}</div>`,
          )
          .join('')
      : ''
  }</article>`;
}
function section(kind) {
  return `<div class="row spread sectiontitle"><h2>${labels[kind]}</h2>${btn(kind, '＋ Add')}</div><div class="grid two">${mine(kind).map(cardRecord).join('') || '<p class="empty">No records yet.</p>'}</div>`;
}
function familyRender(v, html) {
  let c = current(),
    a = age(c?.birth),
    profile = c
      ? `<div class="childstrip row spread"><div class="profileinfo"><span class="avatar" aria-hidden="true">${svgIcon('user')}</span><div><strong>${esc(c.nickname || c.title || 'Little learner')}</strong><small>${a === null ? 'Add birthdate in Settings' : Math.floor(a / 12) + ' years ' + (a % 12) + ' months'}</small></div></div>${children.length > 1 ? `<select id="childSwitch" aria-label="Active child" style="width:auto">${children.map((x) => `<option value="${x.id}" ${x.id === activeChild ? 'selected' : ''}>${esc(x.nickname || x.title)}</option>`).join('')}</select>` : ''}</div>`
      : '<p class="notice">Add your first child in Settings.</p>';
  if (v === 'Family' || v === 'Modules') {
    let shortcuts = [
      ['Overview', 'Learning', '▤', 'pink'],
      ['Milestones', 'Milestones', '✿', 'peach'],
      ['Classes', 'Classes', '◷', 'lavender'],
      ['Calendar', 'Calendar', '▦', 'blue'],
      ['Health', 'Health', '♡', 'mint'],
      ['Payments', 'Payments', 'RM', 'yellow'],
      ['Records', 'Personal records', '▣', 'pink'],
      ['Books', 'Book library', '▥', 'blue'],
      ['Skills', 'Skills tracker', '✧', 'lavender'],
    ];
    let upcoming = mine()
      .filter(
        (r) =>
          ['class', 'clinic', 'vaccination', 'insurance'].includes(r.kind) && r.data.day >= date(),
      )
      .sort((a, b) => a.data.day.localeCompare(b.data.day))
      .slice(0, 4);
    html = `<div class="hero familyhero"><div><small>YOUR FAMILY JOURNAL</small><h2>Little moments,<br>big memories.</h2><p>Learning, growing and making memories together.</p><button data-act="lesson">＋ Record a learning moment</button></div><div class="heroart" aria-hidden="true"><span>✦</span><svg viewBox="0 0 180 150"><ellipse cx="90" cy="124" rx="62" ry="12" fill="#c7506b" opacity=".12"/><path d="M43 75 Q20 61 14 73 Q15 91 47 101 M137 75 Q160 61 166 73 Q165 91 133 101" fill="#ffd38c"/><ellipse cx="90" cy="81" rx="49" ry="50" fill="#ffe09d"/><ellipse cx="90" cy="48" rx="39" ry="39" fill="#ffe6a7"/><circle cx="76" cy="43" r="3.5" fill="#795060"/><circle cx="104" cy="43" r="3.5" fill="#795060"/><path d="M82 52 Q90 42 98 52 L90 59Z" fill="#ff9b78"/><path d="M38 91 L61 78 L85 99 L110 79 L142 96 Q136 142 90 143 Q44 143 38 91" fill="#eee2fa"/><path d="M38 91 L61 78 L85 99 L110 79 L142 96" fill="none" stroke="#fff" stroke-width="3"/></svg><span>✧</span></div></div><div class="sectiontitle row spread"><h2>Explore your world</h2><small>All your family essentials</small></div><div class="grid launchpad">${shortcuts.map(([v, n, i, color]) => `<button class="card tile ${color}" data-view="${v}"><span class="symbol">${svgIcon(viewIcons[v])}</span><span class="tiletext"><strong>${n}</strong><small>${descriptions[v]}</small></span></button>`).join('')}</div><div class="grid two homepanels"><div class="card"><div class="row spread"><h2>Coming up</h2><button class="quiet" data-view="Calendar">Calendar ›</button></div>${upcoming.map((r) => `<div class="item"><strong>${esc(r.data.title)}</strong><small>${esc(r.data.day)} ${esc(r.data.time || '')}</small></div>`).join('') || '<p class="empty">No upcoming events yet.</p>'}</div><div class="card"><div class="row spread"><h2>Recent learning</h2><button class="quiet" data-view="History">History ›</button></div>${lessons.slice(0, 3).map(activity).join('') || '<p class="empty">Your learning moments will appear here.</p>'}</div></div><div class="card"><div class="row spread"><h2>Profile</h2>${c ? btn('child', 'Edit profile', c.id) : ''}</div><p>${esc(c?.title || 'Not entered')}</p>${safeLink(c?.instagram) ? `<a class="link" href="${safeLink(c.instagram)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a>` : ''}</div>`;
  }

  if (v === 'Milestones') {
    let list = templates.filter(
      (t) => milestoneHistory || (a !== null && a >= Number(t.data.min) && a <= Number(t.data.max)),
    );
    html = `<div class="hero"><h2>Little milestones</h2><p>Shared templates, individual observations. Not a diagnostic assessment.</p></div><div class="row spread"><h2>${milestoneHistory ? 'All age groups' : 'Current age group'}</h2><button class="quiet" data-family="history">${milestoneHistory ? 'Current age only' : 'Show all ages'}</button></div>${a === null ? '<p class="notice">Enter birthdate in Settings to filter milestones.</p>' : ''}${
      list
        .map((t) => {
          let obs = mine('observation')
            .filter((r) => r.data.link === t.id)
            .sort((a, b) => String(b.data.day).localeCompare(String(a.data.day)));
          return `<article class="card record"><small>${esc(t.data.category)} · ${esc(t.data.min)}–${esc(t.data.max)} months</small><h3>${esc(t.data.title)}</h3><p>${esc(t.data.method)}</p><p class="tag">${esc(obs[0]?.data.status || 'Not assessed')}</p><div class="row">${btn('observation', 'Record observation', '', t.id)}</div>${obs.map((o) => `<div class="item row spread"><div><small>${esc(o.data.day)} · ${esc(o.data.status)}</small><p>${esc(o.data.notes)}</p></div>${btn('observation', 'Edit', o.id)}</div>`).join('')}</article>`;
        })
        .join('') ||
      '<p class="empty">No templates for this age. Add reusable templates in Settings.</p>'
    }`;
  }
  if (v === 'Classes') html = section('class');
  if (v === 'Health')
    html = ['clinic', 'vaccination', 'growth', 'allergy', 'medical'].map(section).join('');
  if (v === 'Records')
    html = ['insurance', 'favourite', 'document', 'memory', 'contact', 'routine', 'size']
      .map(section)
      .join('');
  if (v === 'Payments') {
    let list = mine('payment').filter((r) => String(r.data.day).startsWith(String(archiveYear))),
      files = list.flatMap((r) => (r.data.files || []).filter((f) => !f.archived));
    html = `<div class="hero"><h2>Payments & receipts</h2><p>Keep your financial history, archive files when ready.</p></div><div class="row spread"><h2>Financial year</h2><input type="number" id="archiveYear" min="1900" max="2200" value="${archiveYear}" style="width:110px">${btn('payment', '＋ Payment')}</div><div class="grid">${metric('Total paid', money(list.reduce((s, r) => s + Number(r.data.amount || 0), 0)), 'RM')}${metric('Payments', list.length, '▤')}${metric('Online files', files.length, '▣')}${metric('Online storage', (files.reduce((s, f) => s + Number(f.size || 0), 0) / 1048576).toFixed(2) + ' MB', '↧')}</div><div class="card"><h2>Annual archive</h2><p class="muted">Download original files and CSV indexes. Only removes files after your separate confirmation.</p><div class="row"><button data-family="archive">↓ Download ZIP</button><button class="danger" data-family="purge" ${archiveReady?.year === archiveYear && archiveReady?.child === activeChild ? '' : 'disabled'}>Remove backed-up files</button></div><p><small>Save a verified copy securely before removing online files. ZIP is not encrypted.</small></p></div><div class="grid two">${list.map(cardRecord).join('') || '<p class="empty">No payments for this year.</p>'}</div>`;
  }
  if (v === 'Calendar') {
    let events = [];
    for (let r of mine()) {
      let d = r.data;
      if (['class', 'clinic', 'vaccination', 'insurance'].includes(r.kind) && d.day) {
        if (r.kind === 'class' && d.repeat === 'Weekly') {
          let x = new Date(d.day + 'T12:00:00'),
            limit = d.until
              ? new Date(d.until + 'T23:59:59')
              : new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0, 23, 59, 59);
          for (let i = 0; i < 520 && x <= limit; i++, x.setDate(x.getDate() + 7)) {
            let k =
              x.getFullYear() +
              '-' +
              String(x.getMonth() + 1).padStart(2, '0') +
              '-' +
              String(x.getDate()).padStart(2, '0');
            if (k.startsWith(month)) events.push({ day: k, title: d.title, time: d.time });
          }
        } else if (d.day.startsWith(month))
          events.push({ day: d.day, title: d.title, time: d.time });
      }
    }
    html += `<div class="card"><h2>Scheduled events this month</h2>${
      events
        .sort((a, b) => a.day.localeCompare(b.day))
        .map(
          (e) =>
            `<div class="item"><strong>${esc(e.title)}</strong><small>${esc(e.day)} ${esc(e.time || '')}</small></div>`,
        )
        .join('') || '<p class="empty">No scheduled events.</p>'
    }</div>`;
  }
  if (v === 'Settings')
    html =
      `<div class="card"><div class="row spread"><h2>Family management</h2>${btn('child', '＋ Add child')}</div>${children.map((c) => `<div class="item row spread"><strong>${esc(c.nickname || c.title)}</strong>${btn('child', 'Edit', c.id)}</div>`).join('')}</div>${window.lsTemplatesCard ? window.lsTemplatesCard() : `<div class="card"><div class="row spread"><h2>Reusable milestone templates</h2>${btn('template', '＋ Template')}</div>${templates.map((t) => `<div class="item row spread"><div><strong>${esc(t.data.title)}</strong><small>${esc(t.data.min)}–${esc(t.data.max)} months</small></div>${btn('template', 'Edit', t.id)}</div>`).join('') || '<p class="empty">Add your own milestones and assessments.</p>'}</div>`}` +
      html;
  if (v === 'Modules')
    html = `<h2>All modules</h2><div class="grid launchpad">${tabs
      .filter(([v]) => !['Family', 'Calendar', 'Settings'].includes(v))
      .map(
        ([v]) =>
          `<button class="card tile" data-view="${v}"><span class="symbol">${svgIcon(viewIcons[v])}</span><span class="tiletext"><strong>${navNames[v] || v}</strong><small>${descriptions[v] || 'View records'}</small></span></button>`,
      )
      .join('')}</div>`;
  // dashboard.js supplies the child header / tabs; fall back to the old profile strip.
  return (window.lsChildHeader ? window.lsChildHeader(v) : profile) + html;
}
function openFamily(kind, id, link) {
  let r =
      kind === 'child'
        ? children.find((c) => c.id === id)
        : kind === 'template'
          ? templates.find((c) => c.id === id)
          : records.find((c) => c.id === id),
    d = kind === 'child' ? r || {} : r?.data || {};
  if (!['child', 'template'].includes(kind) && !activeChild) throw Error('Add a child first.');
  familyEdit = { kind, id, link: link || d.link || '', child: activeChild };
  $('familyTitle').textContent = (id ? 'Edit ' : 'Add ') + (labels[kind] || kind);
  $('familyError').textContent = '';
  $('familyFields').innerHTML =
    defs[kind]
      .map(([k, l, t = 'text', req]) => {
        let val =
          d[k] ??
          (k === 'gender'
            ? 'Not specified'
            : k === 'theme'
              ? 'Automatic'
              : k === 'day' && ['payment', 'observation', 'favourite', 'attendance'].includes(kind)
                ? date()
                : '');
        if (t.startsWith('select:'))
          return `<label>${esc(l)}</label><select name="${k}">${opt(t.slice(7).split('|'), val)}</select>`;
        if (t === 'textarea')
          return `<label>${esc(l)}</label><textarea name="${k}">${esc(val)}</textarea>`;
        return field(
          k,
          esc(l),
          val,
          t,
          (req ? 'required ' : '') +
            (t === 'number'
              ? 'min="0" step="' + (['min', 'max'].includes(k) ? '1' : '0.01') + '"'
              : ''),
        );
      })
      .join('') +
    (fileKinds.includes(kind)
      ? '<label>Attach PDF or image (optional; multiple files)</label><input type="file" name="attachments" multiple accept="application/pdf,image/jpeg,image/png,image/webp">'
      : '');
  $('familyModal').showModal();
}
async function put(table, row, id) {
  if (cloud) {
    if (id) {
      let q = api.from(table).update(row).eq('id', id);
      if (table === 'family_records') {
        let old = records.find((r) => r.id === id);
        if (old?.updated_at) q = q.eq('updated_at', old.updated_at);
        q = q.eq('child_id', row.child_id || activeChild);
      }
      let result = check(await q.select('id'));
      if (!result.length)
        throw Error('Record changed elsewhere or access denied. Refresh and try again.');
    } else check(await api.from(table).insert(row));
  } else {
    let a = table === 'children' ? children : table === 'milestone_templates' ? templates : records;
    if (id) {
      let i = a.findIndex((x) => x.id === id);
      a[i] = { ...a[i], ...row };
    } else a.unshift({ ...row, id: uid() });
    familyStore();
  }
}
function fileData(file) {
  return new Promise((resolve, reject) => {
    let r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
$('familyForm').onsubmit = async (e) => {
  e.preventDefault();
  let b = e.target.querySelector('[type=submit]');
  b.disabled = true;
  try {
    let { kind, id, link, child } = familyEdit,
      fd = new FormData(e.target),
      d = Object.fromEntries(defs[kind].map(([k]) => [k, String(fd.get(k) || '').trim()]));
    if (kind === 'child') {
      if (d.birth > date()) throw Error('Birthdate cannot be in the future.');
      await put('children', d, id);
    } else if (kind === 'template') {
      if (+d.min > +d.max) throw Error('Minimum age must not exceed maximum age.');
      await put('milestone_templates', { data: d }, id);
    } else {
      let old = records.find((r) => r.id === id);
      d = { ...(old?.data || {}), ...d };
      d.link = link;
      d.files = [...(old?.data.files || [])];
      if (child !== activeChild) throw Error('Child changed. Reopen the form.');
      if (window.classValidateRecord) window.classValidateRecord(kind, d, fd, familyEdit);
      for (let f of fd.getAll('attachments').filter((x) => x.size)) {
        if (
          f.size > 15 * 1024 * 1024 ||
          !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(f.type)
        )
          throw Error('Use PDF, JPEG, PNG or WebP under 15 MB per file.');
        let meta = { id: uid(), name: f.name, size: f.size, type: f.type };
        if (cloud) {
          meta.path = child + '/' + meta.id;
          check(
            await api.storage.from('family-private').upload(meta.path, f, { contentType: f.type }),
          );
        } else meta.local = await fileData(f);
        d.files.push(meta);
      }
      await put('family_records', { child_id: child, kind, data: d }, id);
    }
    archiveReady = null;
    await familyLoad();
    $('familyModal').close();
    render();
  } catch (err) {
    $('familyError').textContent = err.message || String(err);
  } finally {
    b.disabled = false;
  }
};
$('familyClose').onclick = () => $('familyModal').close();
async function getBlob(f) {
  if (cloud) return check(await api.storage.from('family-private').download(f.path));
  return fetch(f.local).then((r) => r.blob());
}
function download(blob, name) {
  let u = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 30000);
}
const csv = (rows) =>
  '\ufeff' +
  rows
    .map((r) =>
      r
        .map(
          (v) =>
            '"' +
            String(v ?? '')
              .replace(/^[\s]*[=+\-@]/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n');
const clean = (s) =>
  String(s || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '_')
    .slice(0, 100) || 'file';
async function archive() {
  if (!window.JSZip) throw Error('ZIP library unavailable. Check internet connection.');
  let year = archiveYear,
    child = activeChild,
    rows = mine('payment').filter((r) => r.data.day.startsWith(String(year))),
    zip = new JSZip(),
    index = [
      [
        'Payment ID',
        'Date',
        'Category',
        'Original filename',
        'ZIP path',
        'Size bytes',
        'Existing archive',
      ],
    ],
    items = [],
    name = `Little-Steps-Receipts-${year}-${clean(current()?.nickname || 'child')}.zip`;
  for (let r of rows) {
    for (let f of r.data.files || []) {
      if (f.archived) {
        index.push([r.id, r.data.day, r.data.category, f.name, '', f.size, f.archive]);
        continue;
      }
      let path =
          clean(r.data.category) + '/' + r.data.day + '-' + r.id + '-' + f.id + '-' + clean(f.name),
        blob = await getBlob(f);
      if (blob.size !== f.size) throw Error('Receipt size mismatch: ' + f.name);
      zip.file(path, blob);
      index.push([r.id, r.data.day, r.data.category, f.name, path, f.size, '']);
      items.push({ r: r.id, f: f.id, path: f.path });
    }
  }
  zip.file(
    `Payment-Summary-${year}.csv`,
    csv([
      [
        'Payment ID',
        'Date',
        'Description',
        'Category',
        'Amount MYR',
        'Method',
        'Notes',
        'Class ID',
        'Fee type',
        'Billing month',
        'Session date',
        'Package sessions',
        'Package expiry',
        'Reference',
      ],
      ...rows.map((r) => [
        r.id,
        r.data.day,
        r.data.title,
        r.data.category,
        r.data.amount,
        r.data.method,
        r.data.notes,
        r.data.link,
        r.data.feeType,
        r.data.feePeriod,
        r.data.sessionKey,
        r.data.packageSessions,
        r.data.packageExpiry,
        r.data.reference,
      ]),
    ]),
  );
  zip.file(`Receipt-Index-${year}.csv`, csv(index));
  let blob = await zip.generateAsync({ type: 'blob' });
  await JSZip.loadAsync(blob, { checkCRC32: true });
  download(blob, name);
  archiveReady = { year, child, items, name };
  render();
  notice(
    'ZIP generated and CRC checked. Verify the downloaded copy and back it up before removing files.',
  );
}
async function purge() {
  let ar = archiveReady;
  if (!ar || ar.child !== activeChild || ar.year !== archiveYear)
    throw Error('Download the archive first.');
  if (!ar.items.length) throw Error('No online files included in this archive.');
  let location = prompt('Where did you save the verified archive? (e.g. encrypted backup)');
  if (!location?.trim()) return;
  if (
    !confirm(
      'Confirm you opened and backed up the ZIP. Remove only the receipt files included in this export? Payment records remain.',
    )
  )
    return;
  await familyLoad();
  let done = 0;
  for (let i of ar.items) {
    let r = records.find((x) => x.id === i.r),
      f = r?.data.files.find((x) => x.id === i.f);
    if (!f || f.archived || f.path !== i.path) continue;
    let d = JSON.parse(JSON.stringify(r.data)),
      target = d.files.find((x) => x.id === i.f);
    target.archived = true;
    target.archive = ar.name;
    target.archiveDate = date();
    target.archiveLocation = location;
    delete target.local;
    delete target.path;
    if (cloud) {
      let result = check(
        await api
          .from('family_records')
          .update({ data: d })
          .eq('id', r.id)
          .eq('updated_at', r.updated_at)
          .select('id,updated_at'),
      );
      if (!result.length)
        throw Error('Record changed on another device. Refresh and export again.');
      r.updated_at = result[0].updated_at;
    } else await put('family_records', { data: d }, r.id);
    if (cloud && f.path) {
      let res = await api.storage.from('family-private').remove([f.path]);
      if (res.error) {
        await api
          .from('family_records')
          .update({ data: r.data })
          .eq('id', r.id)
          .eq('updated_at', r.updated_at);
        throw Error('Could not remove ' + f.name + ': ' + res.error.message);
      }
    }
    r.data = d;
    done++;
  }
  archiveReady = null;
  await familyLoad();
  render();
  notice(`${done} receipt attachments archived. All payment records retained.`);
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'childSwitch') {
    activeChild = e.target.value;
    archiveReady = null;
    render();
  }
  if (e.target.id === 'archiveYear') {
    archiveYear = Number(e.target.value) || new Date().getFullYear();
    archiveReady = null;
    render();
  }
});
let familyBusy = false;
document.addEventListener('click', async (e) => {
  let el = e.target.closest('[data-family]');
  if (!el || !authorized || familyBusy) return;
  try {
    familyBusy = true;
    let { family, kind, id, link, index } = el.dataset;
    if (family === 'edit') openFamily(kind, id, link);
    if (family === 'history') {
      milestoneHistory = !milestoneHistory;
      render();
    }
    if (family === 'file') {
      let f = records.find((r) => r.id === id)?.data.files[+index];
      if (f && !f.archived) download(await getBlob(f), f.name);
    }
    if (family === 'archive') await archive();
    if (family === 'purge') await purge();
  } catch (err) {
    notice(err.message || String(err), true);
  } finally {
    familyBusy = false;
  }
});
view = 'Family';
