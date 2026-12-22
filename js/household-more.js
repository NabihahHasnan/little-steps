'use strict';
// v3.6 Household extras: monthly Bills, LHDN Tax relief tracker and Yearly dates
// (birthdays, anniversary, roadtax / insurance renewals). Stored in household_items.
(() => {
  const H = window.lsHH,
    { toast, friendly, cvars, childName, isoDay, dayLabel, entry } = window.lsUI;
  const pad = (n) => String(n).padStart(2, '0');
  const ymOf = (day) => day.slice(0, 7);
  const FAMILY = { id: 'family', nickname: 'Family', theme: 'Peach' };
  const BILL_CATS = [
    'Utilities',
    'Rent / loan',
    'Internet & phone',
    'Insurance',
    'Childcare',
    'Car',
    'Other',
  ];
  const MONTHS = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  // LHDN individual reliefs most families use. Limits as published for YA 2025; check hasil.gov.my each year.
  const RELIEFS = [
    [
      'childcare',
      'Childcare fees (TASKA / TADIKA)',
      3000,
      'Registered childcare or kindergarten, child aged 6 and below',
    ],
    [
      'medical',
      'Medical: self, spouse & child',
      10000,
      'Serious illness, fertility, vaccination, dental, check-ups, child learning-disability assessment',
    ],
    [
      'parents',
      'Medical & care for parents',
      8000,
      'Treatment, care, dental and check-ups for parents',
    ],
    ['lifestyle', 'Lifestyle', 2500, 'Books, phone, computer, tablet, internet, skill courses'],
    ['sports', 'Sports', 1000, 'Sports equipment, facilities, gym, competition fees'],
    [
      'breastfeeding',
      'Breastfeeding equipment',
      1000,
      'Mothers only, child aged 2 and below, once every 2 years',
    ],
    ['sspn', 'SSPN savings (net deposit)', 8000, 'Deposits minus withdrawals in the year'],
    ['insurance', 'Education & medical insurance', 4000, 'Premiums for self, spouse or child'],
    ['none', 'Not claimable (record only)', 0, ''],
  ];
  const RELIEF = Object.fromEntries(RELIEFS.map((r) => [r[0], r]));
  const PAYMENT_RELIEF = {
    Preschool: 'childcare',
    Healthcare: 'medical',
    Insurance: 'insurance',
    'Books and Learning': 'lifestyle',
  };
  const EVENT_TYPES = ['Birthday', 'Anniversary', 'Roadtax', 'Car insurance', 'Insurance', 'Other'];
  const RENEWALS = new Set(['Roadtax', 'Car insurance', 'Insurance']);
  let billMonth = ymOf(date()),
    taxYear = new Date().getFullYear();

  // ---------- pure helpers (tests/household.test.cjs) ----------
  const lastDay = (y, m) => new Date(y, m, 0).getDate();
  // Due date of a bill in month ym (YYYY-MM), or '' when it is not due that month.
  function billDue(d, ym) {
    let [y, m] = ym.split('-').map(Number);
    if (d.start && ym < d.start) return '';
    if (d.end && ym > d.end) return '';
    if (d.repeat === 'Yearly' && Number(d.month || 1) !== m) return '';
    return `${ym}-${pad(Math.min(Number(d.dueDay) || 1, lastDay(y, m)))}`;
  }
  function billStatus(d, ym, today) {
    let due = billDue(d, ym);
    if (!due) return '';
    if (d.paid?.[ym]) return 'paid';
    if (due < today) return 'overdue';
    let soon = new Date(today + 'T12:00:00');
    soon.setDate(soon.getDate() + 3);
    return due <= isoDay(soon) ? 'soon' : 'upcoming';
  }
  // Next yearly occurrence on or after today. 29 Feb falls on 28 Feb in other years.
  function nextYearly(day, today) {
    if (!day) return '';
    let [, m, d] = day.split('-').map(Number),
      y = Number(today.slice(0, 4)),
      at = (yy) => `${yy}-${pad(m)}-${pad(Math.min(d, lastDay(yy, m)))}`;
    return at(y) >= today ? at(y) : at(y + 1);
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  }
  // Claimed and capped totals per relief for one year.
  function taxSummary(expenses, year) {
    let out = {};
    for (let [k, , limit] of RELIEFS) out[k] = { claimed: 0, limit, items: [] };
    for (let e of expenses) {
      if (!String(e.data.day).startsWith(String(year))) continue;
      let s = out[e.data.relief] || out.none;
      s.claimed += Number(e.data.amount) || 0;
      s.items.push(e);
    }
    let total = 0;
    for (let [k, v] of Object.entries(out)) {
      v.capped = k === 'none' ? 0 : Math.min(v.claimed, v.limit);
      total += v.capped;
    }
    return { by: out, total };
  }

  // ---------- Bills ----------
  const bills = () => H.kind('bill').filter((b) => b.data.active !== false);
  function billRow(b, ym, today) {
    let d = b.data,
      st = billStatus(d, ym, today),
      p = d.paid?.[ym],
      due = billDue(d, ym);
    return `<div class="hh-row ${st === 'paid' ? 'done' : ''}"><button type="button" class="hh-check" data-bill-pay="${esc(b.id)}" aria-pressed="${st === 'paid'}" aria-label="${st === 'paid' ? 'Mark not paid' : 'Mark paid'}: ${esc(d.name)}">${st === 'paid' ? svgIcon('check') : ''}</button><button type="button" class="hh-body" data-hh-edit="${esc(b.id)}"><strong>${esc(d.name)} <em>${esc(money(p?.amount ?? d.amount))}</em></strong><small>${
      st === 'paid'
        ? `<span>Paid by ${esc(H.who(p.by) || 'someone')}${p.at ? ' · ' + esc(dayLabel(isoDay(new Date(p.at)))) : ''}</span>`
        : `<span class="${st === 'overdue' ? 'hh-late' : ''}">${st === 'overdue' ? 'Overdue · ' : 'Due '}${esc(dayLabel(due))}</span>`
    }<span>${esc(d.category || 'Other')}</span>${d.repeat === 'Yearly' ? '<span>↻ Yearly</span>' : ''}</small></button></div>`;
  }
  function billsView() {
    let today = date(),
      ym = billMonth,
      [y, m] = ym.split('-').map(Number),
      list = bills().filter((b) => billDue(b.data, ym)),
      byDue = (a, b) => billDue(a.data, ym).localeCompare(billDue(b.data, ym)),
      open = list.filter((b) => !b.data.paid?.[ym]).sort(byDue),
      paid = list.filter((b) => b.data.paid?.[ym]).sort(byDue),
      left = open.reduce((s, b) => s + (Number(b.data.amount) || 0), 0),
      done = paid.reduce((s, b) => s + (Number(b.data.paid[ym].amount) || 0), 0);
    return `<section class="hh-progress tint-butter"><div><strong>${open.length ? money(left) + ' to pay' : list.length ? 'All paid 🎉' : 'No bills yet'}</strong><small>${paid.length} of ${list.length} paid · ${esc(money(done))} paid</small></div><button type="button" data-hh-new="bill">${svgIcon('plus')} Add bill</button>${list.length ? `<div class="hh-bar" role="img" aria-label="${paid.length} of ${list.length} paid">${list.map((b) => `<i class="${b.data.paid?.[ym] ? 'on' : ''}"></i>`).join('')}</div>` : ''}</section><section class="card"><div class="ds-dayrow"><button type="button" class="quiet ds-round" data-bill-month="-1" aria-label="Previous month">‹</button><div><strong>${esc(MONTHS[m - 1] + ' ' + y)}</strong>${ym === ymOf(today) ? '<small>This month</small>' : ''}</div><button type="button" class="quiet ds-round" data-bill-month="1" aria-label="Next month">›</button></div><div class="hh-list">${open.length ? `<h3 class="hh-sec">To pay <small>${open.length}</small></h3>${open.map((b) => billRow(b, ym, today)).join('')}` : ''}${paid.length ? `<h3 class="hh-sec">Paid <small>${paid.length}</small></h3>${paid.map((b) => billRow(b, ym, today)).join('')}` : ''}${list.length ? '' : '<p class="empty">Add your monthly bills once (TNB, water, rent, internet…). They come back every month by themselves.</p>'}</div></section>`;
  }
  async function togglePaid(id) {
    let b = H.items().find((x) => x.id === id),
      ym = billMonth;
    if (!b) return;
    let before = JSON.parse(JSON.stringify(b.data)),
      paid = { ...(b.data.paid || {}) };
    if (paid[ym]) delete paid[ym];
    else
      paid[ym] = { by: H.me(), at: new Date().toISOString(), amount: Number(b.data.amount) || 0 };
    await H.save('bill', { ...b.data, paid }, id);
    render();
    toast(paid[ym] ? `${b.data.name} paid` : `${b.data.name} back to unpaid`, () =>
      H.save('bill', before, id),
    );
  }
  H.register('bill', {
    noun: 'bill',
    fields: (d) =>
      H.field(
        'name',
        'Bill',
        d.name,
        'text',
        'required maxlength="60" placeholder="e.g. TNB electricity"',
      ) +
      `<div class="ds-whenrow"><div>${H.field('amount', 'Usual amount (RM)', d.amount, 'number', 'min="0" step="0.01" inputmode="decimal" required')}</div><div>${H.field('dueDay', 'Due on day', d.dueDay || '', 'number', 'min="1" max="31" inputmode="numeric" required placeholder="1–31"')}</div></div>` +
      H.radios(
        'repeat',
        'Repeats',
        [
          ['Monthly', 'Every month'],
          ['Yearly', 'Once a year'],
        ],
        d.repeat || 'Monthly',
      ) +
      `<label for="hh_month">Month (yearly bills only)</label><select id="hh_month" name="month">${MONTHS.map((x, i) => `<option value="${i + 1}" ${Number(d.month || new Date().getMonth() + 1) === i + 1 ? 'selected' : ''}>${x}</option>`).join('')}</select>` +
      H.radios(
        'category',
        'Category',
        BILL_CATS.map((x) => [x, x]),
        d.category || 'Utilities',
      ),
    read(get, old) {
      let amount = Number(get('amount')),
        dueDay = Number(get('dueDay'));
      if (!(amount >= 0)) throw Error('Enter the usual amount.');
      if (!(dueDay >= 1 && dueDay <= 31)) throw Error('Due day must be 1 to 31.');
      return {
        ...old,
        name: get('name'),
        amount,
        dueDay,
        repeat: get('repeat') || 'Monthly',
        month: Number(get('month')) || 1,
        category: get('category') || 'Other',
        notes: get('notes'),
        start: old.start || ymOf(date()),
        paid: old.paid || {},
        active: true,
      };
    },
  });
  H.tab({
    name: 'Bills',
    count: () =>
      bills().filter((b) => ['overdue', 'soon'].includes(billStatus(b.data, ymOf(date()), date())))
        .length,
    view: billsView,
  });

  // ---------- Tax relief (LHDN) ----------
  function taxView() {
    let expenses = H.kind('expense'),
      s = taxSummary(expenses, taxYear),
      claimedPayments = new Set(expenses.map((e) => e.data.link).filter(Boolean)),
      payments = records
        .filter(
          (r) =>
            r.kind === 'payment' &&
            String(r.data.day).startsWith(String(taxYear)) &&
            !claimedPayments.has(r.id),
        )
        .sort((a, b) => String(b.data.day).localeCompare(String(a.data.day))),
      kid = (id) => children.find((c) => c.id === id),
      cards = RELIEFS.filter(([k]) => k !== 'none')
        .map(([k, label, limit, hint]) => {
          let v = s.by[k],
            pct = Math.min(100, (v.claimed / limit) * 100);
          return `<details class="card hh-relief" ${v.items.length ? '' : ''}><summary><span class="hh-relief-head"><strong>${esc(label)}</strong><small>${esc(money(v.claimed))} of ${esc(money(limit))}${v.claimed > limit ? ' · over the limit, only ' + esc(money(limit)) + ' counts' : ''}</small></span><span class="hh-relief-bar" role="img" aria-label="${Math.round(pct)}% of limit used"><b style="width:${pct}%"></b></span></summary><p class="ls-note">${esc(hint)}</p>${
            v.items
              .sort((a, b) => String(b.data.day).localeCompare(String(a.data.day)))
              .map((e) => {
                let c = kid(e.data.child);
                return `<button type="button" class="ds-entry" data-hh-edit="${esc(e.id)}"><span class="ds-time">${esc(dayLabel(e.data.day))}</span><span class="ds-body"><strong>${esc(e.data.title)}</strong><small>${esc(money(e.data.amount))}${(e.data.files || []).length ? ' · 📎 ' + e.data.files.length : ' · no receipt'}</small></span>${c ? `<span class="hh-kid" style="${cvars(c)}">${esc(childName(c))}</span>` : ''}</button>`;
              })
              .join('') || '<p class="empty">Nothing claimed yet.</p>'
          }</details>`;
        })
        .join(''),
      years = [taxYear + 1, taxYear, taxYear - 1, taxYear - 2].filter(
        (y) => y <= new Date().getFullYear(),
      ),
      suggest = payments
        .map((p) => {
          let c = kid(p.child_id),
            rel = PAYMENT_RELIEF[p.data.category] || 'none';
          return `<div class="hh-row hh-claim"><div class="hh-body"><strong>${esc(p.data.title)} <em>${esc(money(p.data.amount))}</em></strong><small><span>${esc(dayLabel(p.data.day))}</span><span>${esc(p.data.category || '')}</span>${c ? `<span class="hh-kid" style="${cvars(c)}">${esc(childName(c))}</span>` : ''}</small><select aria-label="Relief for ${esc(p.data.title)}" data-tax-pick="${esc(p.id)}">${RELIEFS.map(([k, l]) => `<option value="${k}" ${k === rel ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div><button type="button" class="ds-small" data-tax-claim="${esc(p.id)}">Add</button></div>`;
        })
        .join('');
    return `<section class="hh-progress tint-mint"><div><strong>${esc(money(s.total))} relief</strong><small>Year of assessment ${taxYear}</small></div><button type="button" data-hh-new="expense">${svgIcon('plus')} Add expense</button></section><div class="ds-filters hh-filters" role="group" aria-label="Year">${years.map((y) => `<button type="button" class="${y === taxYear ? 'on' : ''}" data-tax-year="${y}" aria-pressed="${y === taxYear}">${y}</button>`).join('')}<button type="button" data-tax-csv>⇩ CSV for e-Filing</button></div>${cards}${suggest ? `<section class="card hh-list"><h3 class="hh-sec">From your children's payments <small>${payments.length}</small></h3><p class="ls-note">Pick the relief and tap Add. Receipts already attached to the payment stay there.</p>${suggest}</section>` : ''}<p class="ls-note hh-disclaimer">Limits shown are LHDN's published amounts for YA 2025. Rules change with each Budget, so check hasil.gov.my before you file. Keep receipts for 7 years.</p>`;
  }
  function taxCsv() {
    let s = taxSummary(H.kind('expense'), taxYear),
      rows = [['Relief', 'Date', 'Description', 'Child', 'Amount (RM)', 'Receipts']];
    for (let [k, label] of RELIEFS)
      for (let e of s.by[k].items)
        rows.push([
          label,
          e.data.day,
          e.data.title,
          childName(children.find((c) => c.id === e.data.child)) || '',
          e.data.amount,
          (e.data.files || []).map((f) => f.name).join('; '),
        ]);
    rows.push([]);
    for (let [k, label, limit] of RELIEFS)
      if (k !== 'none' && s.by[k].claimed)
        rows.push([label, '', 'Total (capped)', '', s.by[k].capped, 'Limit ' + limit]);
    download(new Blob([csv(rows)], { type: 'text/csv' }), `little-steps-tax-relief-${taxYear}.csv`);
  }
  async function uploadReceipts(fd) {
    let out = [];
    for (let f of fd.getAll('receipts').filter((x) => x.size)) {
      if (
        f.size > 15 * 1024 * 1024 ||
        !['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(f.type)
      )
        throw Error('Use PDF, JPEG, PNG or WebP under 15 MB per file.');
      let meta = { id: uid(), name: f.name, size: f.size, type: f.type };
      if (cloud) {
        meta.path = 'household/' + meta.id;
        check(
          await api.storage.from('family-private').upload(meta.path, f, { contentType: f.type }),
        );
      } else meta.local = await fileData(f);
      out.push(meta);
    }
    return out;
  }
  H.register('expense', {
    noun: 'tax-relief expense',
    fields: (d) =>
      H.field(
        'title',
        'What was it?',
        d.title,
        'text',
        'required maxlength="80" placeholder="e.g. Taska fee January"',
      ) +
      `<div class="ds-whenrow"><div>${H.field('amount', 'Amount (RM)', d.amount, 'number', 'min="0" step="0.01" inputmode="decimal" required')}</div><div>${H.field('day', 'Date', d.day || date(), 'date', 'required')}</div></div>` +
      `<label for="hh_relief">Relief</label><select id="hh_relief" name="relief">${RELIEFS.map(([k, l, lim]) => `<option value="${k}" ${k === (d.relief || 'medical') ? 'selected' : ''}>${esc(l)}${lim ? ' (limit RM' + lim.toLocaleString('en-MY') + ')' : ''}</option>`).join('')}</select>` +
      (children.length
        ? H.radios(
            'child',
            'For',
            [['', 'Parent / family'], ...children.map((c) => [c.id, childName(c)])],
            d.child || '',
          )
        : '') +
      `<label for="hh_receipts">Receipts (photo or PDF)</label>${(d.files || []).map((f) => `<button type="button" class="quiet ds-small hh-file" data-tax-file="${esc(f.id)}">📎 ${esc(f.name)}</button>`).join('')}<input id="hh_receipts" type="file" name="receipts" multiple accept="application/pdf,image/jpeg,image/png,image/webp">`,
    async read(get, old, fd) {
      let amount = Number(get('amount'));
      if (!(amount > 0)) throw Error('Enter the amount.');
      return {
        ...old,
        title: get('title'),
        amount,
        day: get('day'),
        relief: get('relief') || 'none',
        child: get('child'),
        notes: get('notes'),
        files: [...(old.files || []), ...(await uploadReceipts(fd))],
      };
    },
  });
  H.tab({ name: 'Tax relief', count: () => 0, view: taxView });

  // ---------- Yearly dates ----------
  function yearlyList(today) {
    let out = children
      .filter((c) => c.birth)
      .map((c) => ({
        c,
        title: childName(c) + "'s birthday",
        type: 'Birthday',
        day: c.birth,
        notice: 7,
        attrs: `data-family="edit" data-kind="child" data-id="${esc(c.id)}" data-link=""`,
      }));
    for (let e of H.kind('event'))
      out.push({
        c: FAMILY,
        title: e.data.title,
        type: e.data.type,
        day: e.data.date,
        notice: Number(e.data.notice ?? 7),
        attrs: `data-hh-edit="${esc(e.id)}"`,
      });
    return out
      .filter((x) => x.day)
      .map((x) => {
        let next = nextYearly(x.day, today),
          years = Number(next.slice(0, 4)) - Number(x.day.slice(0, 4));
        return { ...x, next, years, inDays: daysBetween(today, next) };
      })
      .sort((a, b) => a.next.localeCompare(b.next));
  }
  const yearlyDetail = (x) =>
    [
      x.type,
      (x.type === 'Birthday' || x.type === 'Anniversary') && x.years > 0
        ? x.type === 'Birthday'
          ? 'turns ' + x.years
          : x.years + ' years'
        : '',
      x.inDays === 0 ? 'today' : x.inDays === 1 ? 'tomorrow' : 'in ' + x.inDays + ' days',
    ]
      .filter(Boolean)
      .join(' · ');
  const TYPE_ICON = {
    Birthday: 'sparkle',
    Anniversary: 'heart',
    Roadtax: 'car',
    'Car insurance': 'car',
    Insurance: 'folder',
    Other: 'calendar',
  };
  Object.assign(paths, {
    sparkle:
      '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M18 6l-2.5 2.5M8.5 15.5 6 18"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    car: '<path d="M4 16v-4l2-5h12l2 5v4M4 16h16M4 16v2h3v-2M17 16v2h3v-2"/><circle cx="7.5" cy="13" r="1"/><circle cx="16.5" cy="13" r="1"/>',
  });

  H.register('event', {
    noun: 'yearly date',
    fields: (d) =>
      H.field(
        'title',
        'Name',
        d.title,
        'text',
        'required maxlength="60" placeholder="e.g. Our anniversary, Myvi roadtax"',
      ) +
      H.field(
        'date',
        'Date (the original date, e.g. wedding day or renewal date)',
        d.date || date(),
        'date',
        'required',
      ) +
      H.radios(
        'type',
        'Type',
        EVENT_TYPES.map((x) => [x, x]),
        d.type || 'Anniversary',
      ) +
      H.radios(
        'notice',
        'Heads-up on Home',
        [
          ['0', 'On the day'],
          ['7', '1 week before'],
          ['14', '2 weeks before'],
          ['30', '1 month before'],
        ],
        String(d.notice ?? 14),
      ),
    read: (get, old) => ({
      ...old,
      title: get('title'),
      date: get('date'),
      type: get('type') || 'Other',
      notice: Number(get('notice')) || 0,
      notes: get('notes'),
    }),
  });

  // Calendar: bills due and yearly dates in the month grid.
  window.lsFamilyEvents = (m, calKid) => {
    if (H.missing) return [];
    let out = [],
      first = m + '-01';
    for (let x of yearlyList(first)) {
      if (!x.next.startsWith(m)) continue;
      if (calKid !== 'all' && x.c.id !== calKid) continue;
      out.push({
        c: x.c,
        by: x.c === FAMILY ? '' : childName(x.c),
        day: x.next,
        time: '',
        icon: TYPE_ICON[x.type] || 'calendar',
        tint: x.type === 'Birthday' ? 'pink' : RENEWALS.has(x.type) ? 'butter' : 'lavender',
        title: x.title,
        detail: yearlyDetail({ ...x, inDays: daysBetween(date(), x.next) }).replace(
          / · in -?\d+ days| · today| · tomorrow/,
          '',
        ),
        attrs: x.attrs,
      });
    }
    if (calKid === 'all')
      for (let b of bills()) {
        let due = billDue(b.data, m);
        if (due)
          out.push({
            c: FAMILY,
            by: '',
            day: due,
            time: '',
            icon: 'wallet',
            tint: 'butter',
            title: b.data.name + ' bill',
            detail: b.data.paid?.[m] ? 'Paid' : money(b.data.amount) + ' due',
            attrs: `data-hh-edit="${esc(b.id)}"`,
          });
      }
    return out;
  };
  window.lsCalendarExtras = () => {
    if (H.missing) return '';
    let list = yearlyList(date());
    return `<section class="card ds-timeline"><div class="row spread"><h2 class="ds-agenda-title">Yearly dates</h2><button type="button" class="quiet ds-small" data-hh-new="event">＋ Add</button></div>${
      list
        .map((x) =>
          entry({
            ...x,
            time: '',
            by: '',
            icon: TYPE_ICON[x.type] || 'calendar',
            tint: x.type === 'Birthday' ? 'pink' : RENEWALS.has(x.type) ? 'butter' : 'lavender',
            detail: dayLabel(x.next) + ' · ' + yearlyDetail(x),
          }),
        )
        .join('') ||
      '<p class="empty">Add anniversaries, roadtax and insurance renewals. Children\'s birthdays appear by themselves.</p>'
    }</section>`;
  };

  // Home: a "Heads up" list for bills due soon and yearly dates coming up.
  const baseHome = window.lsHomeExtras;
  window.lsHomeExtras = () => {
    let html = baseHome ? baseHome() : '';
    if (H.missing) return html;
    let today = date(),
      ym = ymOf(today),
      items = [];
    for (let b of bills()) {
      let st = billStatus(b.data, ym, today);
      if (st === 'overdue' || st === 'soon')
        items.push({
          c: FAMILY,
          by: '',
          time: '',
          icon: 'wallet',
          tint: 'butter',
          title: b.data.name + ' · ' + money(b.data.amount),
          detail: (st === 'overdue' ? 'Overdue since ' : 'Due ') + dayLabel(billDue(b.data, ym)),
          attrs: `data-hh-open="Bills"`,
          sort: billDue(b.data, ym),
        });
    }
    for (let x of yearlyList(today))
      if (x.inDays <= x.notice)
        items.push({
          ...x,
          by: '',
          time: '',
          icon: TYPE_ICON[x.type] || 'calendar',
          tint: x.type === 'Birthday' ? 'pink' : RENEWALS.has(x.type) ? 'butter' : 'lavender',
          detail: yearlyDetail(x),
          sort: x.next,
        });
    if (!items.length) return html;
    items.sort((a, b) => a.sort.localeCompare(b.sort));
    return (
      html +
      `<section class="card ds-timeline hh-heads"><h2 class="ds-agenda-title">Heads up</h2>${items.map(entry).join('')}</section>`
    );
  };

  // ---------- events ----------
  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-bill-pay],[data-bill-month],[data-tax-year],[data-tax-claim],[data-tax-csv],[data-tax-file],[data-hh-open]',
    );
    if (!el || !authorized) return;
    let ds = el.dataset;
    try {
      if (ds.hhOpen === 'Bills') billMonth = ymOf(date());
      if (ds.billPay) return await togglePaid(ds.billPay);
      if (ds.billMonth) {
        let [y, m] = billMonth.split('-').map(Number),
          d = new Date(y, m - 1 + Number(ds.billMonth), 1);
        billMonth = d.getFullYear() + '-' + pad(d.getMonth() + 1);
        return render();
      }
      if (ds.taxYear) {
        taxYear = Number(ds.taxYear);
        return render();
      }
      if ('taxCsv' in ds) return taxCsv();
      if (ds.taxFile) {
        let f = H.items()
          .flatMap((x) => x.data.files || [])
          .find((x) => x.id === ds.taxFile);
        if (f) download(await getBlob(f), f.name);
        return;
      }
      if (ds.taxClaim) {
        let p = records.find((r) => r.id === ds.taxClaim),
          rel =
            document.querySelector(`[data-tax-pick="${CSS.escape(ds.taxClaim)}"]`)?.value || 'none',
          id = await H.save('expense', {
            title: p.data.title,
            amount: Number(p.data.amount) || 0,
            day: p.data.day,
            relief: rel,
            child: p.child_id,
            notes: '',
            files: [],
            link: p.id,
          });
        render();
        toast(`Added to ${RELIEF[rel][1]}`, () => H.remove(id));
      }
    } catch (err) {
      toast(friendly(err), null, true);
    }
  });

  window.LittleStepsMoreTest = { billDue, billStatus, nextYearly, taxSummary, RELIEFS };
})();
