'use strict';
// v3.9 child → Milestones: grouped by category with colours, progress, compact rows and a
// one-tap check sheet. Replaces the old long list of cards.
(() => {
  const { toast, friendly, dayLabel } = window.lsUI;
  const TINT = {
    'Social & emotional': 'pink',
    Communication: 'sky',
    Developmental: 'lavender',
    'Gross motor': 'mint',
    'Fine Motor': 'peach',
    'Self-care': 'butter',
    Iqra: 'mint',
    'Bahasa Malaysia': 'sky',
    English: 'lavender',
    Mathematics: 'butter',
    'Infant-Toddler': 'pink',
    'Practical Life': 'peach',
    Sensorial: 'lavender',
    'Language Arts': 'sky',
    Geography: 'mint',
    History: 'butter',
    'Cosmic Studies': 'lavender',
    Science: 'mint',
    'Visual Arts': 'pink',
  };
  // Status → group and pill style. Text always shows, so colour is never the only signal.
  const STATUS = {
    'Not assessed': ['todo', 'Not checked'],
    'Not yet observed': ['working', 'Not yet'],
    Emerging: ['working', 'Emerging'],
    'Needs practice': ['working', 'Needs practice'],
    'With help': ['working', 'With help'],
    Observed: ['done', 'Observed'],
    Independent: ['done', 'Independent'],
  };
  const QUICK = [
    'Not yet observed',
    'Emerging',
    'With help',
    'Needs practice',
    'Observed',
    'Independent',
  ];
  const FILTERS = [
    ['all', 'All'],
    ['todo', 'Not checked'],
    ['working', 'Working on it'],
    ['done', 'Achieved'],
  ];
  let filter = 'all',
    openCats = new Set(),
    lastChild = '',
    sheet = null;

  // ---------- pure helpers (tests/milestones-view.test.cjs) ----------
  function latestByTemplate(obs) {
    let m = new Map();
    for (let o of obs) {
      let cur = m.get(o.data.link);
      if (!cur || String(o.data.day).localeCompare(String(cur.data.day)) > 0) m.set(o.data.link, o);
    }
    return m;
  }
  const groupOf = (o) => (o ? STATUS[o.data.status]?.[0] || 'todo' : 'todo');
  const RANK = { todo: 0, working: 1, done: 2 };
  const STEP = 3; // months between progress points: the 3-month review rhythm
  function minusMonths(iso, m) {
    let d = new Date(iso + 'T12:00:00'),
      day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() - m);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return (
      d.getFullYear() +
      '-' +
      String(d.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }
  // Achieved count at 3-monthly points, from before the first check up to today.
  function progressSeries(list, obs, today, maxPoints = 8) {
    let ids = new Set(list.map((t) => t.id)),
      mineObs = obs.filter((o) => ids.has(o.data.link)),
      first = mineObs.map((o) => String(o.data.day)).sort()[0];
    if (!first || !list.length) return [];
    let pts = [];
    for (let i = 0; i < maxPoints; i++) {
      let d = minusMonths(today, i * STEP);
      pts.unshift(d);
      if (d < first) break;
    }
    return pts.map((day) => {
      let done = 0;
      for (let o of latestByTemplate(mineObs.filter((x) => String(x.data.day) <= day)).values())
        if (groupOf(o) === 'done') done++;
      return { day, done, total: list.length };
    });
  }
  // The status before the latest one, if it was different (to show "was Emerging").
  function previousStatus(obs, link) {
    let h = obs
      .filter((o) => o.data.link === link)
      .sort((a, b) => String(a.data.day).localeCompare(String(b.data.day)));
    let last = h[h.length - 1];
    for (let i = h.length - 2; i >= 0; i--) if (h[i].data.status !== last.data.status) return h[i];
    return null;
  }
  // Templates for an age (or all), grouped by category with counts per status group.
  function milestoneGroups(tpls, obs, ageMonths, all) {
    let latest = latestByTemplate(obs),
      list = tpls.filter(
        (t) =>
          all ||
          (ageMonths !== null &&
            ageMonths >= Number(t.data.min) &&
            ageMonths <= Number(t.data.max)),
      ),
      cats = new Map();
    for (let t of list) {
      let c = t.data.category || 'Other';
      if (!cats.has(c)) cats.set(c, { name: c, items: [], done: 0, working: 0, todo: 0 });
      let o = latest.get(t.id),
        g = groupOf(o),
        cat = cats.get(c);
      cat.items.push({ t, o, g, prev: o ? previousStatus(obs, t.id) : null });
      cat[g]++;
    }
    let groups = [...cats.values()].sort(
      (a, b) => b.items.length - a.items.length || a.name.localeCompare(b.name),
    );
    for (let g of groups)
      g.items.sort(
        (a, b) =>
          Number(a.t.data.min) - Number(b.t.data.min) ||
          String(a.t.data.title).localeCompare(b.t.data.title),
      );
    let total = { done: 0, working: 0, todo: 0, all: list.length };
    for (let g of groups) for (let k of ['done', 'working', 'todo']) total[k] += g[k];
    return { groups, total, list };
  }

  // ---------- view ----------
  const pill = (o) => {
    let [g, label] = o ? STATUS[o.data.status] || ['todo', o.data.status] : ['todo', 'Not checked'];
    return `<span class="mv-pill mv-${g}">${esc(label)}</span>`;
  };
  const bar = (g, total) =>
    `<span class="mv-bar" role="img" aria-label="${g.done} achieved, ${g.working} working on it, ${g.todo} not checked"><b class="mv-b-done" style="width:${(g.done / total) * 100}%"></b><b class="mv-b-working" style="width:${(g.working / total) * 100}%"></b></span>`;
  const monthLabel = (iso) =>
    new Date(iso + 'T12:00:00').toLocaleDateString('en-MY', { month: 'short', year: '2-digit' });
  function trend(g, obs) {
    let s = progressSeries(
      g.items.map((x) => x.t),
      obs,
      date(),
      2,
    );
    if (s.length < 2) return '';
    let d = s[1].done - s[0].done;
    return d > 0 ? ` · <b class="mv-up">+${d} in 3 months</b>` : '';
  }
  // Line chart of % achieved at each 3-month point. One series, so no legend; first and last are labelled.
  function chart(s) {
    if (s.length < 2)
      return '<p class="ls-note mv-chartnote">Record checks over time and a progress line appears here. Check again every 3 months to see the trend.</p>';
    let W = 320,
      H = 130,
      L = 30,
      R = 14,
      T = 18,
      B = 24,
      x = (i) => L + (i * (W - L - R)) / (s.length - 1),
      pct = (p) => (p.total ? Math.round((p.done / p.total) * 100) : 0),
      y = (v) => T + (H - T - B) * (1 - v / 100),
      pts = s.map((p, i) => [x(i), y(pct(p))]),
      line = pts.map((p) => p.map((n) => n.toFixed(1)).join(',')).join(' '),
      area = `${L},${y(0)} ${line} ${x(s.length - 1)},${y(0)}`,
      grid = [0, 50, 100]
        .map(
          (v) =>
            `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="mv-grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="mv-axis">${v}%</text>`,
        )
        .join(''),
      xl = s
        .map((p, i) =>
          s.length <= 5 || i === 0 || i === s.length - 1 || i % 2 === 0
            ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle" class="mv-axis">${i === s.length - 1 ? 'Now' : monthLabel(p.day)}</text>`
            : '',
        )
        .join(''),
      dots = s
        .map(
          (p, i) =>
            `<g class="mv-pt"><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="14" fill="transparent"/><circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="4.5" class="mv-dot"/><title>${i === s.length - 1 ? 'Now' : monthLabel(p.day)}: ${p.done} of ${p.total} achieved (${pct(p)}%)</title></g>`,
        )
        .join(''),
      lab = [0, s.length - 1]
        .map(
          (i) =>
            `<text x="${pts[i][0]}" y="${pts[i][1] - 9}" text-anchor="${i ? 'end' : 'start'}" class="mv-val">${pct(s[i])}%</text>`,
        )
        .join(''),
      first = s[0],
      last = s[s.length - 1],
      diff = last.done - first.done;
    return `<div class="mv-chart"><div class="row spread"><strong>Progress over time</strong><small class="muted">${diff > 0 ? '+' + diff + ' achieved since ' + monthLabel(first.day) : 'every 3 months'}</small></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Milestones achieved: ${s.map((p, i) => (i === s.length - 1 ? 'now' : monthLabel(p.day)) + ' ' + pct(p) + '%').join(', ')}">${grid}<polygon points="${area}" class="mv-area"/><polyline points="${line}" class="mv-line"/>${dots}${lab}${xl}</svg><details class="mv-table"><summary>Show as table</summary><table><thead><tr><th>Date</th><th>Achieved</th><th>%</th></tr></thead><tbody>${s.map((p, i) => `<tr><td>${i === s.length - 1 ? 'Now' : esc(dayLabel(p.day))}</td><td>${p.done} of ${p.total}</td><td>${pct(p)}%</td></tr>`).join('')}</tbody></table></details></div>`;
  }
  function view(c) {
    if (c.id !== lastChild) {
      lastChild = c.id;
      openCats = new Set();
    }
    let a = age(c.birth),
      obsAll = mine('observation'),
      { groups, total, list } = milestoneGroups(templates, obsAll, a, milestoneHistory),
      series = progressSeries(list, obsAll, date()),
      chips = FILTERS.map(([k, l]) => {
        let n = k === 'all' ? total.all : total[k];
        return `<button type="button" class="${filter === k ? 'on' : ''}" data-mv-filter="${k}" aria-pressed="${filter === k}">${l} <small>${n}</small></button>`;
      }).join(''),
      head = `<section class="card mv-sum"><div class="row spread"><div><small class="muted">${milestoneHistory ? 'All ages' : a === null ? 'Add a birthdate to see this age' : 'For ' + esc(window.lsUI.ageText ? window.lsUI.ageText(c) : a + ' months')}</small><h2>${total.done} of ${total.all} achieved</h2></div><button type="button" class="quiet ds-small" data-family="history">${milestoneHistory ? 'This age only' : 'All ages'}</button></div>${total.all ? bar(total, total.all) : ''}<div class="mv-legend"><span><i class="mv-b-done"></i>Achieved ${total.done}</span><span><i class="mv-b-working"></i>Working on it ${total.working}</span><span><i class="mv-b-todo"></i>Not checked ${total.todo}</span></div>${chart(series)}</section><div class="ds-filters hh-filters" role="group" aria-label="Show">${chips}</div>`;
    if (!templates.length)
      return (
        head +
        `<section class="card"><p class="empty">No milestones yet. Add them in Settings → Reusable milestone templates (you can upload the base template there).</p></section>`
      );
    if (!total.all)
      return (
        head +
        `<section class="card"><p class="empty">${a === null ? 'Add the birthdate in the profile (✎ next to the name) to see milestones for this age.' : 'No milestones for this age. Tap “All ages” to see every milestone.'}</p></section>`
      );
    let single = groups.length === 1;
    return (
      head +
      groups
        .map((g) => {
          let items = g.items.filter((x) => filter === 'all' || x.g === filter);
          if (!items.length) return '';
          let open = single || openCats.has(g.name) || filter !== 'all';
          return `<details class="card mv-group" data-mv-cat="${esc(g.name)}" ${open ? 'open' : ''}><summary class="tint-${TINT[g.name] || 'soft'}"><span class="mv-gname"><strong>${esc(g.name)}</strong><small>${g.done} of ${g.items.length} achieved${g.working ? ' · ' + g.working + ' working on' : ''}${trend(g, obsAll)}</small></span>${bar(g, g.items.length)}<span class="mv-chev" aria-hidden="true">›</span></summary><div class="mv-rows">${items
            .map(
              ({ t, o, prev }) =>
                `<button type="button" class="mv-row" data-mv-open="${esc(t.id)}"><span class="mv-rowtext"><strong>${esc(t.data.title)}</strong>${t.data.desc ? `<em>${esc(t.data.desc)}</em>` : ''}<small>${esc(t.data.min)}–${esc(t.data.max)} months${o ? ' · checked ' + esc(dayLabel(o.data.day)) : ''}${prev ? ` · <span class="mv-was">${RANK[groupOf(o)] > RANK[groupOf(prev)] ? '↑ ' : ''}was ${esc(STATUS[prev.data.status]?.[1] || prev.data.status)}</span>` : ''}</small></span>${pill(o)}</button>`,
            )
            .join('')}</div></details>`;
        })
        .join('') +
      `<p class="ls-note mv-note">A guide, not a diagnosis. Every child grows at their own pace; talk to your klinik if something worries you.</p>`
    );
  }

  // ---------- quick check sheet ----------
  const dlg = document.createElement('dialog');
  dlg.id = 'mvModal';
  document.body.append(dlg);
  function openSheet(id) {
    let t = templates.find((x) => x.id === id),
      c = current();
    if (!t || !c) return;
    let hist = mine('observation')
      .filter((o) => o.data.link === id)
      .sort((a, b) => String(b.data.day).localeCompare(String(a.data.day)));
    sheet = { id, child: c.id };
    dlg.innerHTML = `<form id="mvForm"><div class="dialoghead mv-head"><h2>${esc(t.data.title)}</h2><button type="button" class="quiet" data-mv-close aria-label="Close">✕</button></div><p class="mv-meta"><span class="mv-cat tint-${TINT[t.data.category] || 'soft'}">${esc(t.data.category || 'Other')}</span> ${esc(t.data.min)}–${esc(t.data.max)} months</p>${t.data.desc ? `<p class="mv-desc">${esc(t.data.desc)}</p>` : ''}${t.data.method ? `<p class="ls-note"><b>How to check:</b> ${esc(t.data.method)}</p>` : ''}<fieldset class="ds-choice mv-quick"><legend>How is ${esc(childName(c))} doing today?</legend>${QUICK.map((s) => `<label><input type="radio" name="status" value="${esc(s)}" ${hist[0]?.data.status === s ? 'checked' : ''} required><span class="mv-pill mv-${STATUS[s][0]}">${esc(STATUS[s][1])}</span></label>`).join('')}</fieldset><div class="ds-whenrow"><div><label for="mvDay">Date</label><input id="mvDay" name="day" type="date" value="${date()}" max="${date()}" required></div></div><details class="ds-notes"><summary>Add a note</summary><textarea name="notes" maxlength="1000" aria-label="Notes"></textarea></details><p id="mvError" role="alert"></p><div class="row ds-formbtns"><button type="submit">Save check</button></div>${
      hist.length
        ? `<h3 class="hh-sec">Journey <small>${hist.length} check${hist.length > 1 ? 's' : ''}</small></h3><div class="mv-journey">${hist
            .slice()
            .reverse()
            .map(
              (o) =>
                `<button type="button" class="mv-hist mv-j-${groupOf(o)}" data-family="edit" data-kind="observation" data-id="${esc(o.id)}" data-link="${esc(id)}" data-mv-full><span>${esc(dayLabel(o.data.day))}</span>${pill(o)}<small>${esc(o.data.notes || '')}</small></button>`,
            )
            .join('')}</div>`
        : ''
    }</form>`;
    dlg.showModal();
  }
  const childName = (c) => c?.nickname || c?.title || 'your child';
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'mvForm') return;
    e.preventDefault();
    let b = e.target.querySelector('[type=submit]'),
      fd = new FormData(e.target);
    b.disabled = true;
    try {
      if (!sheet || sheet.child !== activeChild)
        throw Error('Child changed. Open the milestone again.');
      let data = {
        day: String(fd.get('day')),
        status: String(fd.get('status')),
        notes: String(fd.get('notes') || '').trim(),
        link: sheet.id,
      };
      if (data.day > date()) throw Error('The date cannot be in the future.');
      await put('family_records', { child_id: sheet.child, kind: 'observation', data });
      await familyLoad();
      dlg.close();
      render();
      toast(`Saved: ${STATUS[data.status]?.[1] || data.status}`);
    } catch (err) {
      $('mvError').textContent = friendly(err);
    } finally {
      b.disabled = false;
    }
  });
  // Editing or deleting an earlier check uses the app's normal form.
  dlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-mv-close]') || e.target.closest('[data-mv-full]')) dlg.close();
  });

  // ---------- hooks ----------
  const prevRender = familyRender;
  familyRender = function (v, html) {
    let out = prevRender(v, html),
      c = current();
    if (v !== 'Milestones' || !c) return out;
    let head = window.lsChildHeader ? window.lsChildHeader(v) : '';
    return (head && out.startsWith(head) ? head : '') + view(c);
  };
  document.addEventListener('click', (e) => {
    let el = e.target.closest('[data-mv-filter],[data-mv-open]');
    if (!el || !authorized) return;
    if (el.dataset.mvFilter) {
      filter = el.dataset.mvFilter;
      return render();
    }
    if (el.dataset.mvOpen) return openSheet(el.dataset.mvOpen);
  });
  document.addEventListener(
    'toggle',
    (e) => {
      let d = e.target;
      if (!d.matches?.('details.mv-group')) return;
      d.open ? openCats.add(d.dataset.mvCat) : openCats.delete(d.dataset.mvCat);
    },
    true,
  );

  window.LittleStepsMilestonesViewTest = {
    milestoneGroups,
    latestByTemplate,
    progressSeries,
    previousStatus,
    minusMonths,
  };
})();
