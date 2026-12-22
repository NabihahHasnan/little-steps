'use strict';
// v3.4 family dashboard, child pages and quick logs (phone-first).
// Quick logs are stored as family_records with kind 'log' (see migration-v3.3.sql).
(() => {
  Object.assign(paths, {
    check: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
    cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    clipboard:
      '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/>',
    bottle:
      '<path d="M9 2h6M10 2v3L8 8v12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V8l-2-3V2"/><path d="M8 12h8m-8 4h8"/>',
    diaper: '<path d="M3 7h18v3a9 9 0 0 1-18 0z"/><path d="M8 7v2m8-2v2"/>',
    moon: '<path d="M20 15A8 8 0 1 1 9 4a7 7 0 0 0 11 11Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    thermo: '<path d="M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0Z"/><path d="M12 9v7"/>',
    pill: '<path d="m10.5 20.5 10-10a4.9 4.9 0 0 0-7-7l-10 10a4.9 4.9 0 0 0 7 7Z"/><path d="m8.5 8.5 7 7"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13 7 4 4"/>',
  });

  const LOG_TYPES = {
    feed: { label: 'Feed', icon: 'bottle', tint: 'sky', baby: true },
    diaper: { label: 'Diaper', icon: 'diaper', tint: 'butter', baby: true },
    sleep: { label: 'Sleep', icon: 'moon', tint: 'lavender', baby: true },
    fever: { label: 'Temperature', icon: 'thermo', tint: 'pink' },
    medicine: { label: 'Medicine', icon: 'pill', tint: 'mint' },
  };
  const OTHER_RECORDS = [
    ['Milestone', 'milestone', 'sprout'],
    ['Payment', 'payment', 'wallet'],
    ['Appointment', 'clinic', 'calendar'],
    ['Attendance', 'attendance', 'class'],
    ['Memory', 'memory', 'folder'],
    ['Task', 'task', 'check'],
    ['To buy', 'restock', 'cart'],
  ];
  const CHILD_TABS = [
    ['Today', 'Today'],
    ['Overview', 'Learning'],
    ['Classes', 'Classes'],
    ['Health', 'Health'],
    ['Milestones', 'Milestones'],
    ['Payments', 'Payments'],
    ['Records', 'Records'],
    ['Album', 'Album'],
  ];
  const LEARNING = ['Overview', 'Skills', 'Revision', 'History', 'Books'];
  const CHILD_VIEWS = new Set([...CHILD_TABS.map((t) => t[0]), ...LEARNING]);
  const FILTERS = {
    All: null,
    Feed: ['feed'],
    Diaper: ['diaper'],
    Sleep: ['sleep'],
    Health: ['fever', 'medicine', 'clinic', 'vaccination'],
    Learning: ['lesson'],
    Classes: ['class'],
  };
  // [strong colour for dots/borders, pastel fill]
  const THEME_COLORS = {
    blue: ['#3d86e8', '#d3e8ff'],
    coral: ['#f0567a', '#ffd6de'],
    lavender: ['#7b61d6', '#e4dcff'],
    mint: ['#22a06b', '#cff1de'],
    peach: ['#e8813a', '#ffe2c6'],
  };
  const FEED_TYPES = ['Formula', 'Breast milk (bottle)', 'Breastfeed', 'Solids', 'Water'];
  const FEED_AMOUNTS = [60, 90, 120, 150, 180];
  const DIAPERS = ['Wet', 'Dirty', 'Wet + dirty', 'Dry'];
  const STORE_KEY = 'little-steps-active-child';
  const HOUR = 3600000;

  // ---------- small pure helpers (covered by tests/dashboard.test.cjs) ----------
  const pad = (n) => String(n).padStart(2, '0');
  const isoDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const at = (day, time) => new Date(`${day}T${time || '00:00'}:00`);
  const shiftDay = (day, n) => {
    let d = at(day, '12:00');
    d.setDate(d.getDate() + n);
    return isoDay(d);
  };
  const stamp = (r) => (r.data.day || '') + 'T' + (r.data.time || '');
  const byNewest = (a, b) => stamp(b).localeCompare(stamp(a));
  function duration(mins) {
    mins = Math.max(0, Math.round(mins));
    let h = Math.floor(mins / 60),
      m = mins % 60;
    return h ? (m ? `${h}h ${m}m` : `${h}h`) : `${m}m`;
  }
  function ago(when, now) {
    let m = (now - when) / 60000;
    if (m < 1) return 'just now';
    if (m < 1440) return duration(m) + ' ago';
    let d = Math.floor(m / 1440);
    return d === 1 ? 'yesterday' : d + ' days ago';
  }
  function sleepEnd(d) {
    if (!d.end) return null;
    let s = at(d.day, d.time),
      e = at(d.day, d.end);
    if (e < s) e.setDate(e.getDate() + 1); // woke up after midnight
    return e;
  }
  function nextDose(d) {
    let h = Number(d.every);
    return h > 0 ? new Date(at(d.day, d.time).getTime() + h * HOUR) : null;
  }
  function latest(logs, type) {
    return logs.filter((r) => r.data.type === type).sort(byNewest)[0] || null;
  }
  // Latest dose of each medicine whose next dose is due within 24 h (or overdue by < 12 h).
  function activeDoses(logs, now) {
    let seen = new Map();
    for (let r of logs.filter((r) => r.data.type === 'medicine').sort(byNewest)) {
      let k = String(r.data.name || '')
        .trim()
        .toLowerCase();
      if (!seen.has(k)) seen.set(k, r);
    }
    return [...seen.values()]
      .map((r) => ({ r, next: nextDose(r.data) }))
      .filter((x) => x.next && x.next - now > -12 * HOUR && x.next - now < 24 * HOUR)
      .sort((a, b) => a.next - b.next);
  }
  function daySummary(logs, day) {
    let today = logs.filter((r) => r.data.day === day);
    return {
      feeds: today.filter((r) => r.data.type === 'feed').length,
      diapers: today.filter((r) => r.data.type === 'diaper').length,
      sleepMins: today
        .filter((r) => r.data.type === 'sleep' && r.data.end)
        .reduce((n, r) => n + (sleepEnd(r.data) - at(r.data.day, r.data.time)) / 60000, 0),
    };
  }
  // An unfinished sleep that started at most 24 h ago.
  function ongoingSleep(logs, now) {
    let s = latest(logs, 'sleep');
    if (!s || s.data.end) return null;
    let start = at(s.data.day, s.data.time);
    return start <= now && now - start < 24 * HOUR ? s : null;
  }

  // ---------- data helpers ----------
  const childName = (c) => c?.nickname || c?.title || 'Little one';
  const initial = (c) => childName(c).trim().charAt(0).toUpperCase() || '•';
  const childLogs = (id) =>
    records.filter((r) => r.child_id === id && r.kind === 'log' && LOG_TYPES[r.data?.type]);
  const childLessons = (id) =>
    allLessons.filter((l) => l.child_id === id || (!cloud && !l.child_id && id === 'demo-child'));
  function childColors(c) {
    let t = c?.theme || 'Automatic';
    if (t === 'Automatic') t = c?.gender === 'Girl' ? 'Coral pink' : 'Baby blue';
    let key =
      { 'Coral pink': 'coral', Lavender: 'lavender', 'Mint green': 'mint', Peach: 'peach' }[t] ||
      'blue';
    return THEME_COLORS[key];
  }
  const cvars = (c) => {
    let [strong, soft] = childColors(c);
    return `--child:${strong};--child-soft:${soft}`;
  };
  function ageText(c, short = false) {
    let a = age(c?.birth);
    if (a === null) return '';
    if (short) return a < 24 ? a + 'm' : Math.floor(a / 12) + 'y';
    if (a < 24) return `${a} month${a === 1 ? '' : 's'}`;
    return `${Math.floor(a / 12)} years${a % 12 ? ' ' + (a % 12) + ' months' : ''}`;
  }
  // Feed / diaper / sleep make sense for babies and toddlers, or whenever they were used before.
  const babyLogs = (c) => {
    let a = age(c?.birth);
    return a === null || a < 36 || childLogs(c.id).some((r) => LOG_TYPES[r.data.type].baby);
  };
  const logTypesFor = (c) =>
    Object.keys(LOG_TYPES).filter((t) => !LOG_TYPES[t].baby || babyLogs(c));
  function withChild(id, fn) {
    let prev = activeChild;
    activeChild = id;
    try {
      return fn();
    } finally {
      activeChild = prev;
    }
  }
  function classSessions(childId, from, to) {
    let T = window.LittleStepsClassTest;
    if (!T) return [];
    return withChild(childId, () =>
      mine('class').flatMap((c) =>
        T.sessions(c, from, to).map((s) => ({ ...s, title: c.data.title, classId: c.id })),
      ),
    );
  }
  const clock = (d, now = new Date()) =>
    (isoDay(d) === isoDay(now) ? '' : d.toLocaleDateString('en-MY', { weekday: 'short' }) + ' ') +
    d.toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' });
  const time12 = (t) =>
    t
      ? at('2000-01-01', t).toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit' })
      : '';
  const who = (id) => (id ? name(id) : '');
  function dayLabel(day) {
    let t = date();
    if (day === t) return 'Today';
    if (day === shiftDay(t, -1)) return 'Yesterday';
    return at(day, '12:00').toLocaleDateString('en-MY', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }
  function logDetail(d) {
    if (d.type === 'feed')
      return [d.method, d.amount && d.amount + ' ml', d.minutes && d.minutes + ' min']
        .filter(Boolean)
        .join(' · ');
    if (d.type === 'diaper') return d.diaper || '';
    if (d.type === 'sleep') {
      let e = sleepEnd(d);
      return e
        ? `${time12(d.time)} – ${time12(d.end)} · ${duration((e - at(d.day, d.time)) / 60000)}`
        : `Since ${time12(d.time)} · still sleeping`;
    }
    if (d.type === 'fever') return d.temp ? d.temp + ' °C' : '';
    if (d.type === 'medicine')
      return [d.name, d.dose, d.every && 'every ' + d.every + ' h'].filter(Boolean).join(' · ');
    return '';
  }

  // ---------- saving, undo toast ----------
  function friendly(err) {
    let m = err?.message || String(err);
    return /family_records_kind_check|violates check constraint/.test(m)
      ? 'Quick logs need a one-time database update: run database/migrations/migration-v3.3.sql in Supabase, then try again.'
      : m;
  }
  async function saveLog(child, d, id) {
    d.by = d.by || (cloud ? user.id : 'mama');
    if (id) await put('family_records', { child_id: child, kind: 'log', data: d }, id);
    else {
      id = uid();
      let row = { id, child_id: child, kind: 'log', data: d };
      if (cloud) check(await api.from('family_records').insert(row));
      else {
        records.unshift({ ...row, created_at: new Date().toISOString() });
        familyStore();
      }
    }
    await familyLoad();
    return id;
  }
  async function deleteLog(id) {
    if (cloud) {
      let gone = check(await api.from('family_records').delete().eq('id', id).select('id'));
      if (!gone.length)
        throw Error('Entry already removed or access denied. Refresh and try again.');
    } else {
      records = records.filter((r) => r.id !== id);
      familyStore();
    }
    await familyLoad();
  }
  let toastTimer = 0;
  function toast(message, undo, isError = false) {
    let t = $('dsToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'dsToast';
      t.className = 'ds-toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.appendChild(t);
    }
    clearTimeout(toastTimer);
    t.classList.toggle('error', isError);
    t.innerHTML = `<span>${esc(message)}</span>${undo ? '<button type="button" class="ds-undo">Undo</button>' : ''}`;
    t.hidden = false;
    if (undo)
      t.querySelector('.ds-undo').onclick = async () => {
        t.hidden = true;
        try {
          await undo();
          render();
          toast('Undone.');
        } catch (err) {
          toast(friendly(err), null, true);
        }
      };
    toastTimer = setTimeout(() => (t.hidden = true), undo ? 7000 : 3500);
  }
  async function quickSave(child, d, message) {
    try {
      let id = await saveLog(child, d);
      render();
      toast(message, () => deleteLog(id));
    } catch (err) {
      toast(friendly(err), null, true);
    }
  }
  async function wakeUp(child) {
    let s = ongoingSleep(childLogs(child), new Date());
    if (!s) return;
    try {
      let now = new Date(),
        before = { ...s.data };
      await saveLog(child, { ...s.data, end: hm(now) }, s.id);
      render();
      toast(`Woke up after ${duration((now - at(s.data.day, s.data.time)) / 60000)}`, () =>
        saveLog(child, before, s.id),
      );
    } catch (err) {
      toast(friendly(err), null, true);
    }
  }

  // ---------- dashboard ----------
  const line = (icon, label, value, detail = '', cls = '') =>
    `<div class="ds-line ${cls}"><span class="ds-ic">${svgIcon(icon)}</span><span class="ds-label">${esc(label)}</span><strong>${esc(value)}</strong>${detail ? `<small>${esc(detail)}</small>` : ''}</div>`;
  function cardLines(c, now) {
    let logs = childLogs(c.id),
      today = isoDay(now),
      out = [];
    if (babyLogs(c)) {
      // Babies under 1 always see all three lines; older children only see recent ones.
      let a = age(c.birth),
        showEmpty = a === null || a < 12,
        recent = (r) => r && now - at(r.data.day, r.data.time) < 3 * 24 * HOUR,
        f = latest(logs, 'feed'),
        d = latest(logs, 'diaper'),
        s = latest(logs, 'sleep'),
        sleeping = ongoingSleep(logs, now);
      if (recent(f) || showEmpty)
        out.push(
          line(
            'bottle',
            'Feed',
            recent(f) ? ago(at(f.data.day, f.data.time), now) : 'Not logged',
            recent(f) ? logDetail(f.data) : '',
          ),
        );
      if (recent(d) || showEmpty)
        out.push(
          line(
            'diaper',
            'Diaper',
            recent(d) ? ago(at(d.data.day, d.data.time), now) : 'Not logged',
            recent(d) ? d.data.diaper || '' : '',
          ),
        );
      if (sleeping)
        out.push(
          line(
            'moon',
            'Sleeping',
            duration((now - at(sleeping.data.day, sleeping.data.time)) / 60000),
            'since ' + time12(sleeping.data.time),
            'live',
          ),
        );
      else if ((recent(s) && s.data.end) || showEmpty)
        out.push(
          line(
            'moon',
            'Sleep',
            recent(s) && s.data.end ? 'woke ' + ago(sleepEnd(s.data), now) : 'Not logged',
            recent(s) && s.data.end
              ? duration((sleepEnd(s.data) - at(s.data.day, s.data.time)) / 60000) + ' nap'
              : '',
          ),
        );
    }
    for (let x of activeDoses(logs, now))
      out.push(
        line(
          'pill',
          x.r.data.name,
          x.next <= now ? 'Due now' : 'Next ' + clock(x.next, now),
          x.r.data.dose || '',
          x.next <= now ? 'warn' : '',
        ),
      );
    let t = latest(logs, 'fever');
    if (t && now - at(t.data.day, t.data.time) < 24 * HOUR)
      out.push(
        line(
          'thermo',
          'Temperature',
          t.data.temp + ' °C',
          ago(at(t.data.day, t.data.time), now),
          Number(t.data.temp) >= 37.5 ? 'warn' : '',
        ),
      );
    let ls = childLessons(c.id).filter((l) => l.day === today);
    if (ls.length)
      out.push(
        line(
          'book',
          'Learning',
          `${ls.length} session${ls.length === 1 ? '' : 's'} today`,
          ls
            .map((l) => l.skill)
            .slice(0, 2)
            .join(', '),
        ),
      );
    for (let s of classSessions(c.id, today, today).filter((s) => s.status !== 'Cancelled'))
      out.push(
        line(
          'class',
          s.title,
          time12(s.start) || 'Today',
          s.status === 'Scheduled' ? '' : s.status,
        ),
      );
    return out;
  }
  // One-tap actions shown on a baby's card and at the top of the Today tab.
  function actionButtons(c, now) {
    let id = esc(c.id),
      sleeping = ongoingSleep(childLogs(c.id), now),
      sleepBtn = sleeping
        ? `<button type="button" class="ds-act wake" data-dash-quick="wake" data-child="${id}">${svgIcon('sun')}<span>Wake up</span></button>`
        : `<button type="button" class="ds-act" data-dash-quick="sleep" data-child="${id}">${svgIcon('moon')}<span>Sleep</span></button>`;
    return `<div class="ds-actions"><button type="button" class="ds-act" data-dash-quick="feed" data-child="${id}">${svgIcon('bottle')}<span>Feed</span></button><button type="button" class="ds-act" data-dash-quick="diaper" data-child="${id}">${svgIcon('diaper')}<span>Diaper</span></button>${sleepBtn}<button type="button" class="ds-act more" data-dash-log="${id}" aria-label="More for ${esc(childName(c))}">${svgIcon('plus')}<span>More</span></button></div>`;
  }
  function childCard(c, now) {
    let lines = cardLines(c, now);
    return `<article class="card ds-card" data-dash-open="${esc(c.id)}" style="${cvars(c)}"><div class="ds-head"><button type="button" class="ds-name" data-dash-open="${esc(c.id)}"><span class="ds-avatar" aria-hidden="true">${esc(initial(c))}</span><span><strong>${esc(childName(c))}</strong><small>${esc(ageText(c) || 'Add birthdate')}</small></span><span class="ds-chev" aria-hidden="true">›</span></button></div><div class="ds-lines">${lines.join('') || '<p class="ds-quiet">All quiet today.</p>'}</div>${babyLogs(c) ? actionButtons(c, now) : `<div class="ds-actions"><button type="button" class="ds-act wide" data-dash-log="${esc(c.id)}">${svgIcon('plus')}<span>Log for ${esc(childName(c))}</span></button></div>`}</article>`;
  }
  function upcoming(now) {
    let from = isoDay(now),
      to = shiftDay(from, 7),
      items = [];
    for (let c of children) {
      for (let s of classSessions(c.id, from, to))
        if (!['Cancelled', 'Attended', 'Replacement attended', 'Absent'].includes(s.status))
          items.push({ c, day: s.day, time: s.start, title: s.title });
      for (let r of records.filter(
        (r) =>
          r.child_id === c.id &&
          ['clinic', 'vaccination', 'insurance'].includes(r.kind) &&
          r.data.day >= from &&
          r.data.day <= to &&
          !['Cancelled', 'Attended', 'Given'].includes(r.data.status),
      ))
        items.push({ c, day: r.data.day, time: r.data.time, title: r.data.title });
    }
    items.sort((a, b) => (a.day + (a.time || '')).localeCompare(b.day + (b.time || '')));
    return `<section class="card ds-upcoming"><div class="row spread"><h2>This week</h2><button type="button" class="quiet ds-small" data-view="Calendar">Calendar ›</button></div>${
      items
        .slice(0, 6)
        .map(
          (e) =>
            `<div class="ds-event" style="${cvars(e.c)}"><span class="ds-when-day"><b>${esc(dayLabel(e.day))}</b>${e.time ? esc(time12(e.time)) : ''}</span><div><strong>${esc(e.title)}</strong><small>${esc(childName(e.c))}</small></div></div>`,
        )
        .join('') || '<p class="empty">Nothing scheduled this week.</p>'
    }</section>`;
  }
  function dashboard() {
    if (!children.length)
      return `<div class="card ds-welcome"><h2>Welcome to Little Steps</h2><p class="muted">Add your first child to start logging.</p>${btn('child', '＋ Add child')}</div>`;
    let now = new Date();
    return `<div class="ds-cards">${children.map((c) => childCard(c, now)).join('')}</div>${window.lsHomeExtras ? window.lsHomeExtras() : ''}${upcoming(now)}`;
  }

  // ---------- child header + tabs ----------
  const chip = (x, attr) =>
    `<button type="button" class="ds-chip ${x.id === activeChild ? 'on' : ''}" ${attr}="${esc(x.id)}" aria-pressed="${x.id === activeChild}" style="${cvars(x)}"><span class="ds-avatar xs" aria-hidden="true">${esc(initial(x))}</span>${esc(childName(x))}${ageText(x, true) ? ` <small>${esc(ageText(x, true))}</small>` : ''}</button>`;
  window.lsChildHeader = (v) => {
    if (!CHILD_VIEWS.has(v) && v !== 'Calendar') return '';
    let c = current();
    if (!c) return '<p class="notice">Add your first child in Settings.</p>';
    let chips =
      children.length > 1
        ? `<div class="ds-chips" role="group" aria-label="Choose child">${children.map((x) => chip(x, 'data-dash-switch')).join('')}</div>`
        : '';
    if (v === 'Calendar') return chips;
    let tabs = CHILD_TABS.map(([k, label]) => {
      let on = k === v || (k === 'Overview' && LEARNING.includes(v));
      return `<button type="button" class="${on ? 'on' : ''}" data-view="${k}" ${on ? 'aria-current="page"' : ''}>${esc(label)}</button>`;
    }).join('');
    let sub = LEARNING.includes(v)
      ? `<div class="ds-sub">${LEARNING.map((k) => `<button type="button" class="${k === v ? 'on' : ''}" data-view="${k}">${esc(k === 'Overview' ? 'Overview' : navNames[k] || k)}</button>`).join('')}</div>`
      : '';
    return `${chips}<div class="ds-tabs" role="navigation" aria-label="${esc(childName(c))} sections" style="${cvars(c)}">${tabs}</div>${sub}`;
  };

  // ---------- Today tab: status, quick tiles, timeline ----------
  let tlDay = '',
    tlFilter = 'All',
    tlAll = false;
  function timelineItems(c, day) {
    let items = [];
    for (let r of childLogs(c.id).filter((r) => r.data.day === day))
      items.push({
        cat: r.data.type,
        time: r.data.time,
        icon: LOG_TYPES[r.data.type].icon,
        tint: LOG_TYPES[r.data.type].tint,
        title: LOG_TYPES[r.data.type].label,
        detail: logDetail(r.data),
        by: who(r.data.by),
        attrs: `data-dash-edit="${esc(r.id)}"`,
      });
    for (let l of childLessons(c.id).filter((l) => l.day === day))
      items.push({
        cat: 'lesson',
        time: '',
        icon: 'book',
        tint: 'lime',
        title: 'Learning · ' + l.subject,
        detail: [l.skill, l.book_id ? title(l.book_id) : '', l.minutes + ' min', l.outcome]
          .filter(Boolean)
          .join(' · '),
        by: who(l.parent_id),
        attrs: `data-act="editlesson" data-id="${esc(l.id)}"`,
      });
    for (let s of classSessions(c.id, day, day))
      items.push({
        cat: 'class',
        time: s.start || '',
        icon: 'class',
        tint: 'peach',
        title: s.title,
        detail: [s.start && s.end ? time12(s.start) + ' – ' + time12(s.end) : '', s.status]
          .filter(Boolean)
          .join(' · '),
        by: '',
        attrs: `data-class-action="session" data-class-id="${esc(s.classId)}" data-session-key="${esc(s.key)}"`,
      });
    for (let r of records.filter(
      (r) =>
        r.child_id === c.id && ['clinic', 'vaccination'].includes(r.kind) && r.data.day === day,
    ))
      items.push({
        cat: r.kind,
        time: r.data.time || '',
        icon: 'health',
        tint: 'pink',
        title: r.data.title,
        detail: r.data.status || '',
        by: '',
        attrs: `data-family="edit" data-kind="${r.kind}" data-id="${esc(r.id)}" data-link=""`,
      });
    let keep = FILTERS[tlFilter];
    return items
      .filter((x) => !keep || keep.includes(x.cat))
      .sort((a, b) => (b.time || '99').localeCompare(a.time || '99'));
  }
  const entry = (x) =>
    `<button type="button" class="ds-entry" ${x.attrs}><span class="ds-time">${esc(time12(x.time))}</span><span class="ds-ic tint-${x.tint}">${svgIcon(x.icon)}</span><span class="ds-body"><strong>${esc(x.title)}</strong>${x.detail ? `<small>${esc(x.detail)}</small>` : ''}</span>${x.by ? `<span class="tag">${esc(x.by)}</span>` : ''}</button>`;
  function tiles(c, attrs = '') {
    let sleeping = ongoingSleep(childLogs(c.id), new Date());
    return logTypesFor(c)
      .map((t) => {
        let wake = t === 'sleep' && sleeping;
        return `<button type="button" class="ds-tile tint-${LOG_TYPES[t].tint}" data-dash-quick="${wake ? 'wake' : t}" data-child="${esc(c.id)}" ${attrs}>${svgIcon(wake ? 'sun' : LOG_TYPES[t].icon)}<span>${wake ? 'Wake up' : LOG_TYPES[t].label}</span></button>`;
      })
      .join('');
  }
  function nowStrip(c) {
    let now = new Date(),
      logs = childLogs(c.id),
      s = ongoingSleep(logs, now),
      out = '';
    if (s)
      out += `<div class="ds-now tint-lavender"><span class="ds-ic">${svgIcon('moon')}</span><div><strong>Sleeping · ${esc(duration((now - at(s.data.day, s.data.time)) / 60000))}</strong><small>since ${esc(time12(s.data.time))}</small></div><button type="button" data-dash-quick="wake" data-child="${esc(c.id)}">Wake up</button></div>`;
    for (let x of activeDoses(logs, now).filter((x) => x.next - now < 2 * HOUR))
      out += `<div class="ds-now ${x.next <= now ? 'tint-pink' : 'tint-mint'}"><span class="ds-ic">${svgIcon('pill')}</span><div><strong>${esc(x.r.data.name)} ${x.next <= now ? 'due now' : 'at ' + esc(clock(x.next, now))}</strong><small>${esc(x.r.data.dose || '')}</small></div><button type="button" data-dash-repeat="${esc(x.r.id)}">Give</button></div>`;
    return out;
  }
  const filterChips = () =>
    `<div class="ds-filters" role="group" aria-label="Filter">${Object.keys(FILTERS)
      .map(
        (f) =>
          `<button type="button" class="${f === tlFilter ? 'on' : ''}" data-dash-filter="${f}" aria-pressed="${f === tlFilter}">${f}</button>`,
      )
      .join('')}</div>`;
  function historyView(c) {
    let days = new Set([
      ...childLogs(c.id).map((r) => r.data.day),
      ...childLessons(c.id).map((l) => l.day),
    ]);
    let list = [...days]
      .sort()
      .reverse()
      .slice(0, 60)
      .map((d) => {
        let items = timelineItems(c, d);
        return items.length
          ? `<h3 class="ds-dayhead">${esc(dayLabel(d))} <small>${esc(d)}</small></h3>${items.map(entry).join('')}`
          : '';
      })
      .join('');
    return `<section class="card ds-timeline"><div class="row spread"><button type="button" class="quiet ds-small" data-dash-all="0">‹ Day view</button><button type="button" class="quiet ds-small" data-dash-csv>↓ CSV</button></div>${filterChips()}${list || '<p class="empty">Nothing logged yet.</p>'}<small class="muted">Latest 60 days with entries.</small></section>`;
  }
  function todayView() {
    let c = current();
    if (!c) return '';
    let head = `${nowStrip(c)}<div class="ds-tiles">${tiles(c)}<button type="button" class="ds-tile tint-lime" data-act="lesson">${svgIcon('book')}<span>Lesson</span></button></div>`;
    if (tlAll) return head + historyView(c);
    let day = tlDay || date(),
      items = timelineItems(c, day),
      sum = daySummary(childLogs(c.id), day),
      summary = [
        sum.feeds && `${sum.feeds} feed${sum.feeds === 1 ? '' : 's'}`,
        sum.diapers && `${sum.diapers} diaper${sum.diapers === 1 ? '' : 's'}`,
        sum.sleepMins && duration(sum.sleepMins) + ' sleep',
      ].filter(Boolean);
    return `${head}<section class="card ds-timeline"><div class="ds-dayrow"><button type="button" class="quiet ds-round" data-dash-day="-1" aria-label="Previous day">‹</button><div><strong>${esc(dayLabel(day))}</strong>${summary.length ? `<small>${esc(summary.join(' · '))}</small>` : ''}</div><button type="button" class="quiet ds-round" data-dash-day="1" aria-label="Next day" ${day >= date() ? 'disabled' : ''}>›</button></div>${filterChips()}${items.map(entry).join('') || `<p class="empty">Nothing logged ${day === date() ? 'yet today' : 'on this day'}.</p>`}<button type="button" class="quiet ds-all" data-dash-all="1">See all history ›</button></section>`;
  }
  function exportLogs() {
    let c = current(),
      rows = childLogs(c.id).sort(byNewest);
    let data = csv([
      ['Date', 'Time', 'Type', 'Details', 'Notes', 'Logged by'],
      ...rows.map((r) => [
        r.data.day,
        r.data.time,
        LOG_TYPES[r.data.type].label,
        logDetail(r.data),
        r.data.notes,
        who(r.data.by),
      ]),
    ]);
    download(
      new Blob([data], { type: 'text/csv;charset=utf-8' }),
      `little-steps-logs-${clean(childName(c))}.csv`,
    );
  }

  // ---------- Children page (bottom bar) ----------
  function kidsView() {
    let today = date(),
      kids = children
        .map((c) => {
          let s = daySummary(childLogs(c.id), today),
            ls = childLessons(c.id).filter((l) => l.day === today).length,
            bits = [
              s.feeds && `${s.feeds} feed${s.feeds === 1 ? '' : 's'}`,
              s.diapers && `${s.diapers} diaper${s.diapers === 1 ? '' : 's'}`,
              s.sleepMins && duration(s.sleepMins) + ' sleep',
              ls && `${ls} lesson${ls === 1 ? '' : 's'}`,
            ].filter(Boolean);
          return `<button type="button" class="card ds-kid" data-dash-open="${esc(c.id)}" style="${cvars(c)}"><span class="ds-avatar lg" aria-hidden="true">${esc(initial(c))}</span><span class="ds-kidtext"><strong>${esc(childName(c))}</strong><small>${esc(ageText(c) || 'Add birthdate')}</small><em>${esc(bits.length ? 'Today: ' + bits.join(' · ') : 'Nothing logged today')}</em></span><span class="ds-chev" aria-hidden="true">›</span></button>`;
        })
        .join('');
    return `<div class="ds-kids">${kids || '<p class="empty">No children yet.</p>'}</div><button type="button" class="ds-act wide ds-addkid" data-family="edit" data-kind="child" data-id="" data-link="">${svgIcon('plus')}<span>Add a child</span></button>`;
  }

  // ---------- More page ----------
  function moreView() {
    let row = (v, label, sub, tint) =>
      `<button type="button" class="ds-row" data-view="${v}"><span class="ds-avatar plain tint-${tint}" aria-hidden="true">${svgIcon(viewIcons[v])}</span><span><strong>${esc(label)}</strong><small>${esc(sub)}</small></span><span class="ds-chev" aria-hidden="true">›</span></button>`;
    return `${cloud ? '' : '<p class="notice">Demo mode · records stay on this browser only.</p>'}<section class="card ds-more"><h2>Family</h2>${row('Kids', 'Children', 'Profiles and adding a child', 'pink')}${row('Books', 'Book library', 'Shared books for every child', 'lime')}${row('Settings', 'Settings', 'Milestone templates, backup, sign out', 'lavender')}</section>`;
  }

  // ---------- family calendar (all children) ----------
  let calDay = '',
    calKid = 'all';
  function monthEvents(m) {
    let [y, mm] = m.split('-').map(Number),
      from = m + '-01',
      to = isoDay(new Date(y, mm, 0, 12)),
      T = window.LittleStepsClassTest,
      out = [];
    for (let c of children.filter((c) => calKid === 'all' || c.id === calKid)) {
      let as = `data-as-child="${esc(c.id)}"`,
        base = { c, by: childName(c) };
      for (let s of classSessions(c.id, from, to))
        out.push({
          ...base,
          day: s.day,
          time: s.start || '',
          icon: 'class',
          tint: 'peach',
          title: s.title,
          detail: [s.start && s.end ? time12(s.start) + ' – ' + time12(s.end) : '', s.status]
            .filter(Boolean)
            .join(' · '),
          attrs: `${as} data-class-action="session" data-class-id="${esc(s.classId)}" data-session-key="${esc(s.key)}"`,
        });
      for (let r of records.filter(
        (r) =>
          r.child_id === c.id &&
          ['clinic', 'vaccination', 'insurance'].includes(r.kind) &&
          String(r.data.day || '').startsWith(m),
      ))
        out.push({
          ...base,
          day: r.data.day,
          time: r.data.time || '',
          icon: r.kind === 'insurance' ? 'folder' : 'health',
          tint: r.kind === 'insurance' ? 'butter' : 'pink',
          title: r.data.title,
          detail: [
            { clinic: 'Appointment', vaccination: 'Vaccination', insurance: 'Insurance renewal' }[
              r.kind
            ],
            r.data.status,
          ]
            .filter(Boolean)
            .join(' · '),
          attrs: `${as} data-family="edit" data-kind="${r.kind}" data-id="${esc(r.id)}" data-link=""`,
        });
      for (let l of childLessons(c.id).filter((l) => String(l.day).startsWith(m)))
        out.push({
          ...base,
          day: l.day,
          time: '',
          icon: 'book',
          tint: 'lime',
          title: 'Learning · ' + l.subject,
          detail: l.skill,
          attrs: `${as} data-act="editlesson" data-id="${esc(l.id)}"`,
        });
      if (T?.monthlyFee)
        withChild(c.id, () =>
          mine('class').forEach((cl) => {
            let f = T.monthlyFee(cl, m);
            if (f && f.day && f.balance > 0)
              out.push({
                ...base,
                day: f.day,
                time: '',
                icon: 'wallet',
                tint: 'butter',
                title: cl.data.title + ' fee due',
                detail: 'Remaining ' + money(f.balance),
                attrs: `${as} data-class-action="open" data-class-id="${esc(cl.id)}"`,
              });
          }),
        );
    }
    if (window.lsFamilyEvents) out.push(...window.lsFamilyEvents(m, calKid));
    return out.sort((a, b) => (a.day + (a.time || '~')).localeCompare(b.day + (b.time || '~')));
  }
  function calendarView() {
    let [y, mm] = month.split('-').map(Number),
      first = new Date(y, mm - 1, 1).getDay(),
      days = new Date(y, mm, 0).getDate(),
      today = date(),
      ev = monthEvents(month),
      sel =
        calDay && calDay.startsWith(month)
          ? calDay
          : today.startsWith(month)
            ? today
            : month + '-01',
      chips =
        children.length > 1
          ? `<div class="ds-chips" role="group" aria-label="Show"><button type="button" class="ds-chip ${calKid === 'all' ? 'on' : ''}" data-cal-kid="all" aria-pressed="${calKid === 'all'}">Everyone</button>${children.map((x) => `<button type="button" class="ds-chip ${calKid === x.id ? 'on' : ''}" data-cal-kid="${esc(x.id)}" aria-pressed="${calKid === x.id}" style="${cvars(x)}"><span class="ds-avatar xs" aria-hidden="true">${esc(initial(x))}</span>${esc(childName(x))}</button>`).join('')}</div>`
          : '',
      cells = Array.from({ length: days }, (_, i) => {
        let d = month + '-' + pad(i + 1),
          kids = [...new Map(ev.filter((e) => e.day === d).map((e) => [e.c.id, e.c])).values()],
          n = ev.filter((e) => e.day === d).length;
        return `<button type="button" class="ds-cal-day ${d === today ? 'today' : ''} ${d === sel ? 'sel' : ''}" data-cal-day="${d}" aria-pressed="${d === sel}" aria-label="${esc(dayLabel(d))}${n ? ', ' + n + ' item' + (n === 1 ? '' : 's') : ''}"><b>${i + 1}</b><span class="ds-dots">${kids
          .slice(0, 3)
          .map((c) => `<i style="${cvars(c)}"></i>`)
          .join('')}</span></button>`;
      }).join(''),
      dayItems = ev.filter((e) => e.day === sel),
      upcomingItems = ev.filter(
        (e) => e.day >= (today > month + '-01' ? today : month + '-01') && e.icon !== 'book',
      );
    return `${chips}<section class="card ds-cal"><div class="ds-dayrow"><button type="button" class="quiet ds-round" data-act="prev" aria-label="Previous month">‹</button><div><strong>${esc(new Date(y, mm - 1, 1).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' }))}</strong></div><button type="button" class="quiet ds-round" data-act="next" aria-label="Next month">›</button></div><div class="ds-cal-grid">${['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x) => `<small>${x}</small>`).join('')}${'<span></span>'.repeat(first)}${cells}</div></section><section class="card ds-timeline"><h2 class="ds-agenda-title">${esc(dayLabel(sel))}</h2>${dayItems.map(entry).join('') || '<p class="empty">Nothing on this day.</p>'}</section><section class="card ds-timeline"><h2 class="ds-agenda-title">Coming up this month</h2>${
      upcomingItems
        .slice(0, 30)
        .map(
          (e, i, a) =>
            (i === 0 || a[i - 1].day !== e.day
              ? `<p class="ds-agenda-day">${esc(dayLabel(e.day))}</p>`
              : '') + entry(e),
        )
        .join('') || '<p class="empty">No classes, appointments or fees left this month.</p>'
    }</section>${window.lsCalendarExtras ? window.lsCalendarExtras() : ''}`;
  }

  // ---------- log sheets ----------
  let logEdit = null;
  const lf = (n, label, value = '', type = 'text', extra = '') =>
    `<label for="log_${n}">${esc(label)}</label><input id="log_${n}" name="${n}" type="${type}" value="${esc(value)}" ${extra}>`;
  const choices = (n, label, arr, value) =>
    `<fieldset class="ds-choice"><legend>${esc(label)}</legend>${arr.map((x) => `<label><input type="radio" name="${n}" value="${esc(x)}" ${x === value ? 'checked' : ''}><span>${esc(x)}</span></label>`).join('')}</fieldset>`;
  const when = (d, now, label = 'Time') =>
    `<div class="ds-whenrow"><div>${lf('time', label, d.time || hm(now), 'time', 'required')}</div><div>${lf('day', 'Date', d.day || isoDay(now), 'date', `required max="${isoDay(now)}"`)}</div></div>`;
  function openLog(type, id) {
    if (!authorized) return;
    let r = id ? records.find((x) => x.id === id) : null,
      d = r ? r.data : {};
    if (r) type = d.type;
    if (!LOG_TYPES[type]) return;
    let child = r ? r.child_id : activeChild,
      c = children.find((x) => x.id === child);
    if (!c) throw Error('Add a child first.');
    let now = new Date(),
      logs = childLogs(child),
      f = '',
      instant = !r && type === 'diaper';
    if (type === 'feed') {
      let last = latest(logs, 'feed')?.data || {};
      f +=
        choices('method', 'Type', FEED_TYPES, d.method || last.method || FEED_TYPES[0]) +
        `<label for="log_amount">Amount (ml)</label><div class="ds-amounts">${FEED_AMOUNTS.map((n) => `<button type="button" class="ds-pill" data-fill="${n}">${n}</button>`).join('')}</div><input id="log_amount" name="amount" type="number" value="${esc(d.amount || '')}" min="0" max="1000" step="5" inputmode="numeric" placeholder="Other amount">` +
        lf(
          'minutes',
          'Minutes (breastfeed, optional)',
          d.minutes,
          'number',
          'min="0" max="180" inputmode="numeric"',
        ) +
        when(d, now);
    }
    if (type === 'diaper')
      f += instant
        ? `<div class="ds-bigchoices">${DIAPERS.map((x) => `<button type="button" class="ds-tile tint-butter" data-log-pick="${esc(x)}">${esc(x)}</button>`).join('')}</div>${when(d, now)}`
        : choices('diaper', 'Diaper', DIAPERS, d.diaper) + when(d, now);
    if (type === 'sleep')
      f +=
        when(d, now, 'Fell asleep') + lf('end', 'Woke up (empty = still sleeping)', d.end, 'time');
    if (type === 'fever') {
      let v = d.temp || latest(logs, 'fever')?.data.temp || '37.0';
      f += `<label for="log_temp">Temperature (°C)</label><div class="ds-stepper"><button type="button" class="quiet ds-round" data-step="-0.1" aria-label="Lower">−</button><input id="log_temp" name="temp" type="number" value="${esc(Number(v).toFixed(1))}" min="30" max="45" step="0.1" inputmode="decimal" required><button type="button" class="quiet ds-round" data-step="0.1" aria-label="Higher">+</button></div>${when(d, now)}`;
    }
    if (type === 'medicine') {
      let recent = [];
      for (let x of logs.filter((x) => x.data.type === 'medicine').sort(byNewest)) {
        let k = (x.data.name + '|' + x.data.dose).toLowerCase();
        if (!recent.some((y) => y.k === k)) recent.push({ k, r: x });
      }
      if (!r && recent.length)
        f += `<p class="ds-hint">Give again now</p><div class="ds-recent">${recent
          .slice(0, 4)
          .map(
            ({ r: x }) =>
              `<button type="button" class="ds-tile tint-mint" data-dash-repeat="${esc(x.id)}">${svgIcon('pill')}<span>${esc(x.data.name)}${x.data.dose ? ` · ${esc(x.data.dose)}` : ''}</span></button>`,
          )
          .join('')}</div><p class="ds-hint">Or a new dose</p>`;
      f +=
        lf(
          'name',
          'Medicine',
          d.name,
          'text',
          'required maxlength="80" list="log_names" autocomplete="off"',
        ) +
        `<datalist id="log_names">${[...new Set(recent.map((x) => x.r.data.name))].map((n) => `<option value="${esc(n)}">`).join('')}</datalist>` +
        lf('dose', 'Dose (e.g. 5 ml)', d.dose, 'text', 'maxlength="40"') +
        lf(
          'every',
          'Next dose after (hours)',
          d.every,
          'number',
          'min="1" max="48" step="0.5" inputmode="decimal"',
        ) +
        when(d, now);
    }
    f += `<details class="ds-notes" ${d.notes ? 'open' : ''}><summary>Add a note</summary><textarea id="log_notes" name="notes" maxlength="1000" aria-label="Notes">${esc(d.notes || '')}</textarea></details>`;
    logEdit = { id: r?.id || '', type, child };
    $('logTitle').textContent =
      `${r ? 'Edit' : ''} ${LOG_TYPES[type].label} · ${childName(c)}`.trim();
    $('logFields').innerHTML = f;
    $('logError').textContent = '';
    $('logDelete').hidden = !r;
    $('logForm').querySelector('[type=submit]').hidden = instant;
    $('logModal').showModal();
  }
  function readForm() {
    let fd = new FormData($('logForm')),
      get = (k) => String(fd.get(k) ?? '').trim(),
      { type } = logEdit,
      d = { type, day: get('day'), time: get('time'), notes: get('notes') };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.day) || !/^\d{2}:\d{2}$/.test(d.time))
      throw Error('Enter a date and time.');
    if (at(d.day, d.time) > new Date(Date.now() + 5 * 60000))
      throw Error('Time cannot be in the future.');
    if (type === 'feed')
      Object.assign(d, { method: get('method'), amount: get('amount'), minutes: get('minutes') });
    if (type === 'diaper') d.diaper = get('diaper');
    if (type === 'sleep') d.end = get('end');
    if (type === 'fever') {
      d.temp = get('temp');
      if (!(Number(d.temp) >= 30 && Number(d.temp) <= 45))
        throw Error('Enter a temperature between 30 and 45 °C.');
    }
    if (type === 'medicine') {
      Object.assign(d, { name: get('name'), dose: get('dose'), every: get('every') });
      if (!d.name) throw Error('Enter the medicine name.');
    }
    return d;
  }
  async function submitLog(extra = {}) {
    let b = $('logForm').querySelector('[type=submit]');
    b.disabled = true;
    try {
      let { id, type, child } = logEdit,
        old = id ? records.find((r) => r.id === id) : null,
        d = { ...readForm(), ...extra, by: old?.data.by };
      let newId = await saveLog(child, d, id || undefined);
      $('logModal').close();
      render();
      let c = children.find((x) => x.id === child);
      if (id) toast('Saved.');
      else toast(`${LOG_TYPES[type].label} logged for ${childName(c)}`, () => deleteLog(newId));
    } catch (err) {
      $('logError').textContent = friendly(err);
    } finally {
      b.disabled = false;
    }
  }
  $('logForm').onsubmit = (e) => {
    e.preventDefault();
    submitLog();
  };
  $('logFields').onclick = (e) => {
    let b = e.target.closest('[data-fill],[data-step],[data-log-pick]');
    if (!b) return;
    if (b.dataset.fill) {
      $('log_amount').value = b.dataset.fill;
      $('logFields')
        .querySelectorAll('[data-fill]')
        .forEach((x) => x.classList.toggle('on', x === b));
    }
    if (b.dataset.step) {
      let i = $('log_temp'),
        v = Math.min(45, Math.max(30, (Number(i.value) || 37) + Number(b.dataset.step)));
      i.value = v.toFixed(1);
    }
    if (b.dataset.logPick) submitLog({ diaper: b.dataset.logPick });
  };
  $('logClose').onclick = () => $('logModal').close();
  $('logDelete').onclick = async () => {
    let { id } = logEdit || {};
    if (!id || !confirm('Delete this log entry?')) return;
    try {
      await deleteLog(id);
      $('logModal').close();
      render();
      toast('Deleted.');
    } catch (err) {
      $('logError').textContent = friendly(err);
    }
  };
  async function repeatDose(id) {
    let r = records.find((x) => x.id === id);
    if (!r) return;
    let now = new Date();
    if ($('logModal').open) $('logModal').close();
    await quickSave(
      r.child_id,
      {
        type: 'medicine',
        name: r.data.name,
        dose: r.data.dose,
        every: r.data.every,
        day: isoDay(now),
        time: hm(now),
        notes: '',
      },
      `${r.data.name} given`,
    );
  }

  // ---------- "More" sheet (quick add) ----------
  function quickChoices() {
    let c = current(),
      chips =
        children.length > 1
          ? `<div class="ds-chips ds-span" role="group" aria-label="Choose child">${children.map((x) => chip(x, 'data-quick-child')).join('')}</div>`
          : '',
      logs = c
        ? `<div class="ds-tiles ds-span">${tiles(c)}<button type="button" class="ds-tile tint-lime" data-quick="lesson">${svgIcon('book')}<span>Lesson</span></button></div>`
        : '',
      other = `<p class="ds-hint ds-span">Other records</p><div class="ds-others ds-span">${OTHER_RECORDS.map(([label, k, i]) => `<button type="button" class="ds-pill" data-quick="${k}">${svgIcon(i)} ${label}</button>`).join('')}</div>`;
    $('quickModal').querySelector('h2').textContent = c ? `Log for ${childName(c)}` : 'Add';
    $('quickChoices').innerHTML = chips + logs + other;
  }
  quickMenu = function () {
    quickChoices();
    $('quickModal').showModal();
  };
  $('quickChoices').onclick = (e) => {
    let b = e.target.closest('[data-quick],[data-quick-child],[data-dash-quick]');
    if (!b) return;
    e.stopPropagation();
    try {
      if (b.dataset.quickChild) {
        activeChild = b.dataset.quickChild;
        return quickChoices();
      }
      $('quickModal').close();
      if (b.dataset.dashQuick) return runQuick(b.dataset.dashQuick, b.dataset.child);
      let k = b.dataset.quick;
      if (k === 'lesson') openEditor('lesson');
      else if (k === 'milestone' || k === 'attendance') {
        view = k === 'milestone' ? 'Milestones' : 'Classes';
        render();
      } else if (window.lsQuickHandlers?.[k]) window.lsQuickHandlers[k]();
      else openFamily(k, '', '');
    } catch (err) {
      toast(err.message, null, true);
    }
  };
  $('quickClose').onclick = () => $('quickModal').close();
  $('add').textContent = '＋ Log';
  $('add').onclick = () => quickMenu();
  $('sync').innerHTML = svgIcon('refresh');
  $('sync').setAttribute('aria-label', 'Refresh: get the latest from the other parent');
  $('sync').title = 'Refresh';
  $('sync').onclick = async () => {
    let b = $('sync');
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    try {
      await load();
      toast('Up to date.');
    } catch (err) {
      toast(friendly(err), null, true);
    } finally {
      b.classList.remove('busy');
    }
  };
  document.querySelectorAll('.brandmark').forEach((e) => (e.innerHTML = svgIcon('sprout')));

  function runQuick(kind, child) {
    if (child) activeChild = child;
    let c = current(),
      now = new Date();
    if (kind === 'wake') return wakeUp(c.id);
    if (kind === 'sleep')
      return quickSave(
        c.id,
        { type: 'sleep', day: isoDay(now), time: hm(now), end: '', notes: '' },
        `Sleep started for ${childName(c)}`,
      );
    openLog(kind);
  }

  // ---------- navigation ----------
  navNames.Modules = 'More';
  navNames.Household = 'Household';
  viewIcons.Household = 'clipboard';
  viewIcons.Kids = 'user';
  navNames.Today = 'Today';
  viewIcons.Today = 'clock';
  navigation = function () {
    let onChild = CHILD_VIEWS.has(view),
      kids = children
        .map(
          (c) =>
            `<button type="button" class="${onChild && c.id === activeChild ? 'active' : ''}" data-dash-open="${esc(c.id)}" ${onChild && c.id === activeChild ? 'aria-current="page"' : ''} style="${cvars(c)}"><span class="ds-avatar xs" aria-hidden="true">${esc(initial(c))}</span><b>${esc(childName(c))}</b></button>`,
        )
        .join(''),
      cur = current();
    return `<div class="desktopnav"><div class="navgroup"><small>Family</small>${navButton('Family')}${navButton('Calendar')}${navButton('Household')}</div><div class="navgroup"><small>Children</small>${kids || '<small class="muted">No children yet</small>'}</div><div class="navgroup"><small>Preferences</small>${navButton('Settings')}</div></div><div class="mobilenav">${navButton('Family')}${navButton('Calendar')}<button type="button" class="mobileadd" data-act="quick" aria-label="Log"><span>${svgIcon('plus')}</span><b>Log</b></button>${cur ? `<button type="button" class="ds-navchild ${onChild ? 'active' : ''}" data-dash-open="${esc(cur.id)}" style="${cvars(cur)}"><span><i class="ds-avatar xs" aria-hidden="true">${esc(initial(cur))}</i></span><b>${esc(childName(cur))}</b></button>` : ''}${navButton('Household')}</div>`;
  };
  navNames.Kids = 'Children';
  viewIcons.Kids = 'user';
  {
    // Bottom bar slot 4 is the Children page (stays lit on any child page).
    let deskNav = navigation;
    navigation = function () {
      let on = view === 'Kids' || CHILD_VIEWS.has(view);
      return deskNav().replace(
        /<button type="button" class="ds-navchild[\s\S]*?<\/button>/,
        `<button type="button" class="${on ? 'active' : ''}" data-view="Kids" ${on ? 'aria-current="page"' : ''}><span aria-hidden="true">${svgIcon('user')}</span><b>Children</b></button>`,
      );
    };
  }

  // ---------- render hook ----------
  const prevRender = familyRender;
  familyRender = function (v, html) {
    try {
      localStorage.setItem(STORE_KEY, activeChild);
    } catch {}
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', '#f4f3ee');
    // The old "Private family workspace" / demo banner on every page wastes space on phones.
    if (/^(Private family workspace|Demo mode)/.test($('status').textContent))
      $('status').innerHTML = '';
    document.body.dataset.view = v;
    if (v === 'Family') {
      let h = new Date().getHours();
      $('heading').textContent =
        (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') +
        (cloud && user ? ', ' + name(user.id) : '');
      return dashboard();
    }
    if (v === 'Modules') return moreView();
    if (v === 'Kids') {
      $('heading').textContent = 'Children';
      return kidsView();
    }
    if (v === 'Calendar') return calendarView();
    let out = prevRender(v, html);
    if (CHILD_VIEWS.has(v) && current()) {
      let c = current();
      $('heading').innerHTML =
        `${esc(childName(c))} <button type="button" class="quiet ds-edit" data-family="edit" data-kind="child" data-id="${esc(c.id)}" data-link="" aria-label="Edit ${esc(childName(c))}'s profile">${svgIcon('pencil')}</button>`;
      $('today').textContent = ageText(c) || 'Add birthdate in profile';
    }
    return v === 'Today' ? out + todayView() : out;
  };

  // ---------- events ----------
  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-dash-open],[data-dash-log],[data-dash-switch],[data-dash-quick],[data-dash-repeat],[data-dash-edit],[data-dash-day],[data-dash-filter],[data-dash-all],[data-dash-csv]',
    );
    if (!el || !authorized) return;
    let ds = el.dataset;
    try {
      if (ds.dashQuick) return await runQuick(ds.dashQuick, ds.child);
      if (ds.dashRepeat) return await repeatDose(ds.dashRepeat);
      if (ds.dashLog) {
        activeChild = ds.dashLog;
        return quickMenu();
      }
      if (ds.dashOpen) {
        activeChild = ds.dashOpen;
        archiveReady = null;
        view = 'Today';
        tlDay = '';
        tlFilter = 'All';
        tlAll = false;
        render();
        return window.scrollTo(0, 0);
      }
      if (ds.dashSwitch) {
        activeChild = ds.dashSwitch;
        archiveReady = null;
        return render();
      }
      if (ds.dashEdit) return openLog('', ds.dashEdit);
      if (ds.dashDay) {
        let next = shiftDay(tlDay || date(), Number(ds.dashDay));
        tlDay = next > date() ? date() : next;
        return render();
      }
      if (ds.dashFilter) {
        tlFilter = ds.dashFilter;
        return render();
      }
      if (ds.dashAll) {
        tlAll = ds.dashAll === '1';
        render();
        return window.scrollTo(0, 0);
      }
      if ('dashCsv' in ds) return exportLogs();
    } catch (err) {
      toast(err.message || String(err), null, true);
    }
  });

  // Calendar: pick a day / filter by child.
  document.addEventListener('click', (e) => {
    let el = e.target.closest('[data-cal-day],[data-cal-kid]');
    if (!el || !authorized) return;
    if (el.dataset.calDay) calDay = el.dataset.calDay;
    if (el.dataset.calKid) calKid = el.dataset.calKid;
    render();
  });
  // Family-wide lists (calendar) open records that belong to another child: switch the
  // active child first, before the older handlers read it, so edits save to the right child.
  document.addEventListener(
    'click',
    (e) => {
      let el = e.target.closest('[data-as-child]');
      if (!el || el.dataset.asChild === activeChild) return;
      activeChild = el.dataset.asChild;
      archiveReady = null;
      lessons = allLessons.filter(
        (l) =>
          l.child_id === activeChild || (!cloud && !l.child_id && activeChild === 'demo-child'),
      );
    },
    true,
  );

  // Keep the scroll position when a screen re-renders (e.g. after saving in a sheet).
  // Navigation handlers still scroll to the top themselves after rendering.
  {
    let baseRender = render,
      openedAt = null;
    render = function () {
      let y = window.scrollY;
      baseRender();
      window.scrollTo(0, y);
    };
    // Closing a dialog moves focus back to the button that opened it, which can scroll the
    // page; put it back where it was when the dialog opened (unless the screen changed).
    document.addEventListener(
      'click',
      () => {
        if (!document.querySelector('dialog[open]')) openedAt = { y: window.scrollY, view };
      },
      true,
    );
    document.addEventListener(
      'close',
      () => {
        let at0 = openedAt;
        if (!at0 || at0.view !== view || document.querySelector('dialog[open]')) return;
        requestAnimationFrame(() => window.scrollTo(0, at0.y));
      },
      true,
    );
  }

  // Remember the last child viewed on this device.
  try {
    activeChild = localStorage.getItem(STORE_KEY) || activeChild;
  } catch {}

  window.lsUI = {
    entry,
    classSessions,
    childLogs,
    childLessons,
    activeDoses,
    nextDose,
    latest,
    LOG_TYPES,
    ageText,
    toast,
    friendly,
    cvars,
    childName,
    initial,
    isoDay,
    hm,
    at,
    shiftDay,
    dayLabel,
    time12,
    duration,
  };

  window.LittleStepsDashTest = {
    duration,
    ago,
    sleepEnd,
    nextDose,
    latest,
    activeDoses,
    daySummary,
    shiftDay,
    ongoingSleep,
  };
})();
