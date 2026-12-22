'use strict';
// v3.5 Household tab: shared Tasks and Restock list for the whole family.
// Stored in public.household_items (see database/PENDING-run-in-supabase.sql).
(() => {
  const { toast, friendly, cvars, childName, isoDay, shiftDay, dayLabel } = window.lsUI;
  const KEY = 'little-steps-household-v1';
  const TABS = ['Tasks', 'Restock'];
  const REPEATS = ['None', 'Daily', 'Weekly', 'Monthly'];
  const CATEGORIES = ['Baby', 'Baby kitchen', 'Kitchen', 'Household', 'Health', 'Other'];
  const STAPLES = [
    ['Diapers', 'Baby'],
    ['Wipes', 'Baby'],
    ['Formula milk', 'Baby kitchen'],
    ['Baby cereal', 'Baby kitchen'],
    ['Rice', 'Kitchen'],
    ['Eggs', 'Kitchen'],
    ['Milk', 'Kitchen'],
    ['Bread', 'Kitchen'],
    ['Detergent', 'Household'],
    ['Tissue', 'Household'],
    ['Paracetamol', 'Health'],
  ];
  const EXTRA = {},
    EXTRA_TABS = [];
  let household = [],
    missing = false,
    tab = 'Tasks',
    taskWho = 'all',
    showDone = false,
    restockCat = 'All',
    edit = null;

  // ---------- pure helpers (tests/household.test.cjs) ----------
  // Next due date for a repeating task; Monthly keeps the day, clamped to the month's length.
  function nextDue(due, repeat) {
    if (!due || !repeat || repeat === 'None') return '';
    if (repeat === 'Daily') return shiftDay(due, 1);
    if (repeat === 'Weekly') return shiftDay(due, 7);
    let [y, m, d] = due.split('-').map(Number),
      last = new Date(y, m + 1, 0).getDate();
    return isoDay(new Date(y, m, Math.min(d, last), 12));
  }
  function taskGroups(tasks, today) {
    let open = tasks.filter((t) => !t.data.done),
      byDue = (a, b) => (a.data.due || '').localeCompare(b.data.due || '');
    return {
      overdue: open.filter((t) => t.data.due && t.data.due < today).sort(byDue),
      today: open.filter((t) => t.data.due === today),
      upcoming: open.filter((t) => t.data.due > today).sort(byDue),
      anytime: open.filter((t) => !t.data.due),
      done: tasks
        .filter((t) => t.data.done)
        .sort((a, b) => String(b.data.doneAt).localeCompare(String(a.data.doneAt))),
    };
  }
  // Quick-add suggestions: most often bought first, then staples; never what is already listed.
  function suggestions(items, cat) {
    let onList = new Set(
        items.filter((r) => !r.data.bought).map((r) => r.data.name.trim().toLowerCase()),
      ),
      counts = new Map();
    for (let r of items) {
      let k = r.data.name.trim().toLowerCase();
      let c = counts.get(k) || { name: r.data.name.trim(), category: r.data.category, n: 0 };
      c.n += 1 + (r.data.timesBought || 0);
      counts.set(k, c);
    }
    let list = [...counts.values()].sort((a, b) => b.n - a.n);
    for (let [name, category] of STAPLES)
      if (!counts.has(name.toLowerCase())) list.push({ name, category, n: 0 });
    return list
      .filter((x) => !onList.has(x.name.toLowerCase()))
      .filter((x) => cat === 'All' || x.category === cat)
      .slice(0, 10);
  }

  // ---------- data ----------
  const me = () => (cloud ? user?.id : 'mama');
  const who = (id) => (id === 'both' ? 'Both' : id ? name(id) : '');
  const kind = (k) => household.filter((r) => r.kind === k);
  async function householdLoad() {
    if (cloud) {
      try {
        household = await fetchAll('household_items');
        missing = false;
      } catch (err) {
        household = [];
        missing = /household_items|does not exist|schema cache|relation/i.test(err.message);
        if (!missing) throw err;
      }
    } else household = JSON.parse(localStorage.getItem(KEY) || '[]');
  }
  const store = () => localStorage.setItem(KEY, JSON.stringify(household));
  async function save(k, data, id) {
    if (missing) throw Error('Run database/PENDING-run-in-supabase.sql in Supabase first.');
    if (cloud) {
      if (id) {
        let old = household.find((x) => x.id === id),
          q = api.from('household_items').update({ data }).eq('id', id);
        if (old?.updated_at) q = q.eq('updated_at', old.updated_at);
        if (!check(await q.select('id')).length)
          throw Error('Changed on the other phone. Tap refresh and try again.');
      } else {
        id = uid();
        check(await api.from('household_items').insert({ id, kind: k, data }));
      }
    } else {
      let now = new Date().toISOString();
      if (id) {
        let i = household.findIndex((x) => x.id === id);
        household[i] = { ...household[i], data, updated_at: now };
      } else {
        id = uid();
        household.unshift({ id, kind: k, data, created_at: now, created_by: me() });
      }
      store();
    }
    await householdLoad();
    return id;
  }
  async function remove(id) {
    if (cloud) check(await api.from('household_items').delete().eq('id', id));
    else {
      household = household.filter((x) => x.id !== id);
      store();
    }
    await householdLoad();
  }
  const baseFamilyLoad = familyLoad;
  familyLoad = async function () {
    await baseFamilyLoad();
    await householdLoad();
  };

  // ---------- Tasks ----------
  const rowMeta = (bits) =>
    bits
      .filter(Boolean)
      .map((b) => (typeof b === 'string' ? `<span>${esc(b)}</span>` : b.html))
      .join('');
  function taskRow(t, today) {
    let d = t.data,
      kid = children.find((c) => c.id === d.child),
      late = !d.done && d.due && d.due < today;
    return `<div class="hh-row ${d.done ? 'done' : ''}"><button type="button" class="hh-check" data-hh-toggle="${esc(t.id)}" aria-pressed="${!!d.done}" aria-label="${d.done ? 'Mark not done' : 'Mark done'}: ${esc(d.title)}">${d.done ? svgIcon('check') : ''}</button><button type="button" class="hh-body" data-hh-edit="${esc(t.id)}"><strong>${esc(d.title)}</strong><small>${rowMeta(
      [
        d.done
          ? `Done by ${who(d.doneBy) || 'someone'}`
          : d.due && {
              html: `<span class="${late ? 'hh-late' : ''}">${esc(late ? 'Overdue · ' + dayLabel(d.due) : dayLabel(d.due))}</span>`,
            },
        !d.done && d.assignee && who(d.assignee),
        kid && { html: `<span class="hh-kid" style="${cvars(kid)}">${esc(childName(kid))}</span>` },
        d.repeat && d.repeat !== 'None' && '↻ ' + d.repeat,
      ],
    )}</small></button></div>`;
  }
  function tasksView() {
    let today = date(),
      all = kind('task').filter(
        (t) =>
          taskWho === 'all' ||
          (taskWho === 'mine'
            ? !t.data.assignee || t.data.assignee === 'both' || t.data.assignee === me()
            : t.data.assignee === taskWho),
      ),
      g = taskGroups(all, today),
      dueToday = all.filter((t) => t.data.due === today),
      doneToday = dueToday.filter((t) => t.data.done).length,
      section = (label, list, cls = '') =>
        list.length
          ? `<h3 class="hh-sec ${cls}">${esc(label)} <small>${list.length}</small></h3>${list.map((t) => taskRow(t, today)).join('')}`
          : '',
      whoChips = [['all', 'Everyone'], ['mine', 'Mine'], ...parents.map((p) => [p.id, p.name])]
        .map(
          ([k, l]) =>
            `<button type="button" class="${taskWho === k ? 'on' : ''}" data-hh-who="${esc(k)}" aria-pressed="${taskWho === k}">${esc(l)}</button>`,
        )
        .join(''),
      open = g.overdue.length + g.today.length + g.upcoming.length + g.anytime.length;
    return `<section class="hh-progress"><div><strong>${dueToday.length ? `${doneToday} of ${dueToday.length} done today` : 'Nothing due today'}</strong><small>${g.overdue.length ? `${g.overdue.length} overdue · ` : ''}${open} open</small></div><button type="button" data-hh-new="task">${svgIcon('plus')} New task</button>${dueToday.length ? `<div class="hh-bar" role="img" aria-label="${doneToday} of ${dueToday.length} done">${dueToday.map((t) => `<i class="${t.data.done ? 'on' : ''}"></i>`).join('')}</div>` : ''}</section><div class="ds-filters hh-filters" role="group" aria-label="Whose tasks">${whoChips}</div><section class="card hh-list">${
      section('Overdue', g.overdue, 'late') +
        section('Today', g.today) +
        section('Coming up', g.upcoming) +
        section('Anytime', g.anytime) ||
      '<p class="empty">No open tasks. Tap “New task” to add one.</p>'
    }${
      g.done.length
        ? `<button type="button" class="hh-sec hh-toggle" data-hh-done aria-expanded="${showDone}">Done <small>${g.done.length}</small><span aria-hidden="true">${showDone ? '▾' : '▸'}</span></button>${
            showDone
              ? g.done
                  .slice(0, 15)
                  .map((t) => taskRow(t, today))
                  .join('')
              : ''
          }`
        : ''
    }</section>`;
  }
  async function toggleTask(id) {
    let t = household.find((x) => x.id === id);
    if (!t) return;
    let before = { ...t.data };
    if (t.data.done) {
      await save('task', { ...t.data, done: false, doneAt: '', doneBy: '' }, id);
      render();
      return toast('Moved back to open.', () => save('task', before, id));
    }
    await save(
      'task',
      { ...t.data, done: true, doneAt: new Date().toISOString(), doneBy: me() },
      id,
    );
    let next = nextDue(t.data.due, t.data.repeat),
      nextId = next
        ? await save('task', { ...before, due: next, done: false, doneAt: '', doneBy: '' })
        : '';
    render();
    toast(next ? `Done · next one ${dayLabel(next)}` : 'Done!', async () => {
      if (nextId) await remove(nextId);
      await save('task', before, id);
    });
  }

  // ---------- Restock ----------
  function itemRow(r) {
    let d = r.data;
    return `<div class="hh-row ${d.bought ? 'done' : ''}"><button type="button" class="hh-check" data-hh-buy="${esc(r.id)}" aria-pressed="${!!d.bought}" aria-label="${d.bought ? 'Put back on the list' : 'Mark bought'}: ${esc(d.name)}">${d.bought ? svgIcon('check') : ''}</button><button type="button" class="hh-body" data-hh-edit="${esc(r.id)}"><strong>${esc(d.name)}${d.qty ? ` <em>× ${esc(d.qty)}</em>` : ''}</strong><small>${rowMeta(
      [
        d.category,
        d.bought
          ? `Bought by ${who(d.boughtBy) || 'someone'}${d.boughtAt ? ' · ' + dayLabel(isoDay(new Date(d.boughtAt))) : ''}`
          : d.addedBy && 'Added by ' + who(d.addedBy),
        d.notes,
      ],
    )}</small></button></div>`;
  }
  function restockView() {
    let items = kind('restock'),
      inCat = (r) => restockCat === 'All' || r.data.category === restockCat,
      toBuy = items
        .filter((r) => !r.data.bought && inCat(r))
        .sort(
          (a, b) =>
            CATEGORIES.indexOf(a.data.category) - CATEGORIES.indexOf(b.data.category) ||
            a.data.name.localeCompare(b.data.name),
        ),
      week = new Date(Date.now() - 7 * 864e5).toISOString(),
      bought = items
        .filter((r) => r.data.bought && inCat(r) && String(r.data.boughtAt) >= week)
        .sort((a, b) => String(b.data.boughtAt).localeCompare(String(a.data.boughtAt))),
      cats = ['All', ...CATEGORIES]
        .map(
          (c) =>
            `<button type="button" class="${restockCat === c ? 'on' : ''}" data-hh-cat="${esc(c)}" aria-pressed="${restockCat === c}">${esc(c)}</button>`,
        )
        .join(''),
      quick = suggestions(items, restockCat)
        .map(
          (s) =>
            `<button type="button" class="ds-pill" data-hh-quick="${esc(s.name)}" data-cat="${esc(s.category)}">${svgIcon('plus')} ${esc(s.name)}</button>`,
        )
        .join('');
    return `<section class="hh-progress tint-peach"><div><strong>${toBuy.length ? `${toBuy.length} to buy` : 'List is empty'}</strong><small>Shared with ${esc(
      parents
        .filter((p) => p.id !== me())
        .map((p) => p.name)
        .join(' & ') || 'the family',
    )}</small></div><button type="button" data-hh-new="restock">${svgIcon('plus')} Add item</button></section><div class="ds-filters hh-filters" role="group" aria-label="Category">${cats}</div>${quick ? `<p class="ds-hint">Quick add</p><div class="hh-quick">${quick}</div>` : ''}<section class="card hh-list"><div class="row spread"><h3 class="hh-sec">To buy <small>${toBuy.length}</small></h3>${toBuy.length ? '<button type="button" class="quiet ds-small" data-hh-share>Share list</button>' : ''}</div>${toBuy.map(itemRow).join('') || '<p class="empty">Nothing to buy. Tap a quick-add item or “Add item”.</p>'}${bought.length ? `<h3 class="hh-sec">Bought this week <small>${bought.length}</small></h3>${bought.map(itemRow).join('')}` : ''}</section>`;
  }
  async function quickAdd(nameText, category) {
    let old = kind('restock').find(
      (r) => r.data.name.trim().toLowerCase() === nameText.toLowerCase(),
    );
    if (old) {
      let before = { ...old.data };
      await save(
        'restock',
        { ...old.data, bought: false, boughtAt: '', boughtBy: '', addedBy: me() },
        old.id,
      );
      render();
      return toast(`${nameText} added`, () => save('restock', before, old.id));
    }
    let id = await save('restock', {
      name: nameText,
      category: category || 'Other',
      qty: '',
      notes: '',
      bought: false,
      addedBy: me(),
    });
    render();
    toast(`${nameText} added`, () => remove(id));
  }
  async function toggleBought(id) {
    let r = household.find((x) => x.id === id);
    if (!r) return;
    let before = { ...r.data },
      bought = !r.data.bought;
    await save(
      'restock',
      {
        ...r.data,
        bought,
        boughtAt: bought ? new Date().toISOString() : '',
        boughtBy: bought ? me() : '',
        timesBought: (r.data.timesBought || 0) + (bought ? 1 : 0),
      },
      id,
    );
    render();
    toast(bought ? `${r.data.name} bought` : `${r.data.name} back on the list`, () =>
      save('restock', before, id),
    );
  }
  async function shareList() {
    let text =
      'To buy:\n' +
      kind('restock')
        .filter((r) => !r.data.bought)
        .map((r) => `• ${r.data.name}${r.data.qty ? ' × ' + r.data.qty : ''}`)
        .join('\n');
    if (navigator.share)
      return navigator.share({ title: 'Little Steps · to buy', text }).catch(() => {});
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      return toast('List copied. Paste it in WhatsApp.');
    }
    toast('Sharing works in the installed app (https).', null, true);
  }

  // ---------- add / edit sheet ----------
  const field = (n, label, value = '', type = 'text', extra = '') =>
    `<label for="hh_${n}">${esc(label)}</label><input id="hh_${n}" name="${n}" type="${type}" value="${esc(value)}" ${extra}>`;
  const radios = (n, label, opts, value) =>
    `<fieldset class="ds-choice"><legend>${esc(label)}</legend>${opts.map(([v, l]) => `<label><input type="radio" name="${n}" value="${esc(v)}" ${v === value ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</fieldset>`;
  function openSheet(k, id) {
    if (missing)
      return toast('Run database/PENDING-run-in-supabase.sql in Supabase first.', null, true);
    let r = id ? household.find((x) => x.id === id) : null,
      d = r ? r.data : {};
    k = r ? r.kind : k;
    edit = { k, id: r?.id || '' };
    let f;
    if (k === 'task') {
      let today = date();
      f =
        field(
          'title',
          'Task',
          d.title,
          'text',
          'required maxlength="120" placeholder="e.g. Book Klinik 12m check"',
        ) +
        `<label for="hh_due">Due</label><div class="ds-amounts">${[
          ['', 'No date'],
          [today, 'Today'],
          [shiftDay(today, 1), 'Tomorrow'],
          [shiftDay(today, 7), 'In a week'],
        ]
          .map(
            ([v, l]) =>
              `<button type="button" class="ds-pill ${(r ? d.due : today) === v ? 'on' : ''}" data-hh-due="${v}">${l}</button>`,
          )
          .join(
            '',
          )}</div><input id="hh_due" name="due" type="date" value="${esc(r ? d.due || '' : today)}">` +
        radios(
          'assignee',
          'Who',
          [['both', 'Both'], ...parents.map((p) => [p.id, p.name])],
          d.assignee || 'both',
        ) +
        (children.length
          ? radios(
              'child',
              'For (optional)',
              [['', 'Family'], ...children.map((c) => [c.id, childName(c)])],
              d.child || '',
            )
          : '') +
        radios(
          'repeat',
          'Repeat',
          REPEATS.map((x) => [x, x]),
          d.repeat || 'None',
        );
    } else if (EXTRA[k]) f = EXTRA[k].fields(d, r);
    else {
      f =
        field(
          'name',
          'Item',
          d.name,
          'text',
          'required maxlength="80" placeholder="e.g. Diapers size M"',
        ) +
        radios(
          'category',
          'Category',
          CATEGORIES.map((x) => [x, x]),
          d.category || (restockCat !== 'All' ? restockCat : 'Baby'),
        ) +
        field(
          'qty',
          'How many (optional)',
          d.qty,
          'text',
          'maxlength="30" placeholder="e.g. 2 packs"',
        );
    }
    f += `<details class="ds-notes" ${d.notes ? 'open' : ''}><summary>Add a note</summary><textarea name="notes" maxlength="500" aria-label="Notes">${esc(d.notes || '')}</textarea></details>`;
    $('hhTitle').textContent =
      (r ? 'Edit ' : 'New ') + (EXTRA[k]?.noun || (k === 'task' ? 'task' : 'item to buy'));
    $('hhFields').innerHTML = f;
    $('hhError').textContent = '';
    $('hhDelete').hidden = !r;
    $('hhModal').showModal();
    if (!r) setTimeout(() => $('hhFields').querySelector('input')?.focus(), 50);
  }
  $('hhFields').onclick = (e) => {
    if (window.lsHH.fieldClick?.(e)) return;
    let b = e.target.closest('[data-hh-due]');
    if (!b) return;
    $('hh_due').value = b.dataset.hhDue;
    $('hhFields')
      .querySelectorAll('[data-hh-due]')
      .forEach((x) => x.classList.toggle('on', x === b));
  };
  $('hhForm').onsubmit = async (e) => {
    e.preventDefault();
    let b = e.target.querySelector('[type=submit]');
    b.disabled = true;
    try {
      let fd = new FormData(e.target),
        get = (n) => String(fd.get(n) ?? '').trim(),
        { k, id } = edit,
        old = id ? household.find((x) => x.id === id)?.data || {} : {},
        data = EXTRA[k]
          ? await EXTRA[k].read(get, old, fd)
          : k === 'task'
            ? {
                ...old,
                title: get('title'),
                due: get('due'),
                assignee: get('assignee'),
                child: get('child'),
                repeat: get('repeat') || 'None',
                notes: get('notes'),
                done: !!old.done,
              }
            : {
                ...old,
                name: get('name'),
                category: get('category') || 'Other',
                qty: get('qty'),
                notes: get('notes'),
                bought: !!old.bought,
                addedBy: old.addedBy || me(),
              };
      if (!(data.title || data.name))
        throw Error(
          k === 'task' ? 'Enter the task.' : EXTRA[k] ? 'Enter a name.' : 'Enter the item.',
        );
      let newId = await save(k, data, id || undefined);
      $('hhModal').close();
      render();
      toast(
        id ? 'Saved.' : k === 'task' ? 'Task added' : `${data.name || data.title} added`,
        id ? null : () => remove(newId),
      );
    } catch (err) {
      $('hhError').textContent = friendly(err);
    } finally {
      b.disabled = false;
    }
  };
  $('hhClose').onclick = () => $('hhModal').close();
  $('hhDelete').onclick = async () => {
    if (!edit?.id || !confirm('Delete this?')) return;
    try {
      let r = household.find((x) => x.id === edit.id),
        copy = { ...r.data };
      await remove(edit.id);
      $('hhModal').close();
      render();
      toast('Deleted.', () => save(r.kind, copy));
    } catch (err) {
      $('hhError').textContent = friendly(err);
    }
  };

  // ---------- page, Home card, hooks ----------
  function householdView() {
    let counts = {
      Tasks: kind('task').filter((t) => !t.data.done).length,
      Restock: kind('restock').filter((r) => !r.data.bought).length,
    };
    for (let t of EXTRA_TABS) counts[t.name] = t.count();
    let tabs = `<div class="ds-tabs" role="navigation" aria-label="Household sections">${[...TABS, ...EXTRA_TABS.map((t) => t.name)].map((t) => `<button type="button" class="${t === tab ? 'on' : ''}" data-hh-tab="${t}" ${t === tab ? 'aria-current="page"' : ''}>${t}${counts[t] ? ` <small class="hh-count">${counts[t]}</small>` : ''}</button>`).join('')}</div>`;
    if (missing)
      return `${tabs}<section class="card"><h2>One database step needed</h2><p>Tasks and the restock list need their own table. In Supabase, open the SQL Editor and run <code>database/PENDING-run-in-supabase.sql</code> once, then tap refresh.</p></section>`;
    let extra = EXTRA_TABS.find((t) => t.name === tab);
    return tabs + (extra ? extra.view() : tab === 'Tasks' ? tasksView() : restockView());
  }
  window.lsHomeExtras = () => {
    if (missing) return '';
    let today = date(),
      g = taskGroups(kind('task'), today),
      toBuy = kind('restock').filter((r) => !r.data.bought),
      tasksLine =
        g.today.length || g.overdue.length
          ? [
              g.today.length && `${g.today.length} due today`,
              g.overdue.length && `${g.overdue.length} overdue`,
            ]
              .filter(Boolean)
              .join(' · ')
          : 'Nothing due today';
    return `<section class="hh-home"><button type="button" class="card hh-tile tint-lavender" data-hh-open="Tasks">${svgIcon('clipboard')}<span><strong>Tasks</strong><small>${esc(tasksLine)}</small></span></button><button type="button" class="card hh-tile tint-peach" data-hh-open="Restock">${svgIcon('cart')}<span><strong>Restock</strong><small>${esc(
      toBuy.length
        ? `${toBuy.length} to buy: ${toBuy
            .slice(0, 3)
            .map((r) => r.data.name)
            .join(', ')}${toBuy.length > 3 ? '…' : ''}`
        : 'List is empty',
    )}</small></span></button></section>`;
  };
  window.lsQuickHandlers = { task: () => openSheet('task'), restock: () => openSheet('restock') };

  const prevRender = familyRender;
  familyRender = function (v, html) {
    if (v !== 'Household') return prevRender(v, html);
    prevRender('Household', ''); // keeps the shared header tidy (status banner, theme colour)
    $('heading').textContent = 'Household';
    return householdView();
  };

  // Settings moves to a gear in the header; the bottom bar slot goes to Household.
  let gear = document.createElement('button');
  gear.type = 'button';
  gear.id = 'settingsBtn';
  gear.className = 'quiet ds-iconbtn';
  gear.dataset.view = 'Settings';
  gear.setAttribute('aria-label', 'Settings');
  gear.innerHTML = svgIcon('settings');
  $('sync').before(gear);

  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-hh-tab],[data-hh-open],[data-hh-new],[data-hh-edit],[data-hh-toggle],[data-hh-buy],[data-hh-quick],[data-hh-who],[data-hh-cat],[data-hh-done],[data-hh-share]',
    );
    if (!el || !authorized) return;
    let ds = el.dataset;
    try {
      if (ds.hhTab) {
        tab = ds.hhTab;
        return render();
      }
      if (ds.hhOpen) {
        tab = ds.hhOpen;
        view = 'Household';
        render();
        return window.scrollTo(0, 0);
      }
      if (ds.hhNew) return openSheet(ds.hhNew);
      if (ds.hhEdit) return openSheet('', ds.hhEdit);
      if (ds.hhToggle) return await toggleTask(ds.hhToggle);
      if (ds.hhBuy) return await toggleBought(ds.hhBuy);
      if (ds.hhQuick) return await quickAdd(ds.hhQuick, ds.cat);
      if (ds.hhWho) {
        taskWho = ds.hhWho;
        return render();
      }
      if (ds.hhCat) {
        restockCat = ds.hhCat;
        return render();
      }
      if ('hhDone' in ds) {
        showDone = !showDone;
        return render();
      }
      if ('hhShare' in ds) return await shareList();
    } catch (err) {
      toast(friendly(err), null, true);
    }
  });

  window.lsHH = {
    items: () => household,
    kind,
    save,
    remove,
    openSheet,
    me,
    who,
    field,
    radios,
    get missing() {
      return missing;
    },
    register(k, def) {
      EXTRA[k] = def;
    },
    tab(def) {
      EXTRA_TABS.push(def);
    },
    get tabName() {
      return tab;
    },
    set tabName(v) {
      tab = v;
    },
  };
  window.LittleStepsHouseholdTest = { nextDue, taskGroups, suggestions };
})();
