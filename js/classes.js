'use strict';
// v3.2 class management. Existing family_records kinds and IDs are retained.
(() => {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const modes = [
    'None',
    'Weekly',
    'Every two weeks',
    'Monthly',
    'Custom dates',
    'Flexible package',
  ];
  const statuses = [
    'Scheduled',
    'Attended',
    'Absent',
    'Cancelled',
    'Replacement planned',
    'Replacement attended',
    'Rescheduled',
  ];
  const fees = ['Monthly', 'Per session', 'Class package', 'One-time payment', 'Free'];
  const pickup = ['Not assigned', 'Ibu', 'Abi', 'Both', 'Other'];
  const iso = (d) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const asDate = (s) => new Date(s + 'T12:00:00');
  const addDays = (s, n) => {
    let d = asDate(s);
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  const validDay = (s) =>
    /^\d{4}-\d{2}-\d{2}$/.test(s || '') && Number.isFinite(+asDate(s)) && iso(asDate(s)) === s;
  const validTime = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s || '');
  const fmt = (s) =>
    validDay(s)
      ? asDate(s).toLocaleDateString('en-MY', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      : s || '—';
  const linked = (kind, id) => mine(kind).filter((r) => r.data.link === id);
  const attrs = (n, v) => `data-${n}="${esc(v)}"`;
  const action = (a, label, id = '', key = '') =>
    `<button type="button" class="quiet" data-class-action="${a}" ${attrs('class-id', id)} ${attrs('session-key', key)}>${esc(label)}</button>`;
  const options = (arr, v) =>
    arr.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  const input = (n, l, v = '', type = 'text', extra = '') =>
    `<label class="cs-field">${esc(l)}<input name="${n}" type="${type}" value="${esc(v)}" ${extra}></label>`;
  const select = (n, l, arr, v) =>
    `<label class="cs-field">${esc(l)}<select name="${n}">${options(arr, v)}</select></label>`;
  const textArea = (n, l, v = '') =>
    `<label class="cs-field">${esc(l)}<textarea name="${n}" rows="3">${esc(v)}</textarea></label>`;
  function normalize(d) {
    let day = d.day || date(),
      weekday = validDay(day) ? asDate(day).getDay() : 1;
    return {
      ...d,
      day,
      repeat: modes.includes(d.repeat) ? d.repeat : 'None',
      until: d.until || '',
      weekdays: Array.isArray(d.weekdays) ? d.weekdays.map(Number) : [weekday],
      times: d.times || {},
      time: d.time || '10:00',
      endtime: d.endtime || '12:00',
      sameTime: d.sameTime !== false,
      customDates: Array.isArray(d.customDates) ? d.customDates : [],
      exclusions: Array.isArray(d.exclusions) ? d.exclusions : [],
      feeType: d.feeType || 'Monthly',
      pickup: d.pickup || 'Not assigned',
      dropoff: d.dropoff || 'Not assigned',
    };
  }
  function timeFor(d, k) {
    return ['Weekly', 'Every two weeks'].includes(d.repeat) && !d.sameTime && d.times[k]
      ? d.times[k]
      : { start: d.time, end: d.endtime };
  }
  function generate(data, from, to) {
    const d = normalize(data),
      out = [];
    if (!validDay(d.day) || !validDay(from) || !validDay(to) || from > to) return out;
    let first = from > d.day ? from : d.day,
      last = d.until && d.until < to ? d.until : to;
    if (last < first) return out;
    let exclusions = new Set(d.exclusions);
    for (let x = first, i = 0; x <= last && i < 1100; x = addDays(x, 1), i++) {
      let k = asDate(x).getDay(),
        delta = Math.round((asDate(x) - asDate(d.day)) / 86400000),
        match = false;
      switch (d.repeat) {
        case 'None':
          match = x === d.day;
          break;
        case 'Weekly':
          match = d.weekdays.includes(k);
          break;
        case 'Every two weeks':
          match = d.weekdays.includes(k) && Math.floor(delta / 7) % 2 === 0;
          break;
        case 'Monthly':
          match = asDate(x).getDate() === asDate(d.day).getDate();
          break;
        case 'Custom dates':
        case 'Flexible package':
          match = d.customDates.includes(x);
          break;
      }
      if (match) {
        let t = timeFor(d, k);
        out.push({
          key: x,
          day: x,
          start: t.start,
          end: t.end,
          status: exclusions.has(x) ? 'Cancelled' : 'Scheduled',
          excluded: exclusions.has(x),
          pickup: d.pickup,
          dropoff: d.dropoff,
        });
      }
    }
    return out;
  }
  function scheduled(c, from, to) {
    let d = normalize(c.data),
      segments = [...(d.scheduleHistory || []), { ...d, from: d.scheduleEffective || d.day }],
      map = new Map();
    for (let i = 0; i < segments.length; i++) {
      let s = segments[i],
        a = s.from && s.from > from ? s.from : from,
        b = segments[i + 1]?.from ? addDays(segments[i + 1].from, -1) : to;
      if (b > to) b = to;
      for (let x of generate(s, a, b)) map.set(x.key, x);
    }
    return map;
  }
  function sessions(c, from, to) {
    let map = scheduled(c, from, to);
    for (let a of linked('attendance', c.id)) {
      let d = a.data,
        key = d.sessionKey || d.day;
      if (!validDay(key)) continue;
      let s = map.get(key) || {
        key,
        day: d.day || key,
        start: d.time || c.data.time,
        end: d.endtime || c.data.endtime,
        status: 'Scheduled',
        pickup: c.data.pickup,
        dropoff: c.data.dropoff,
      };
      map.set(key, {
        ...s,
        day: d.replacementDate || d.day || s.day,
        start: d.replacementTime || d.time || s.start,
        end: d.replacementEnd || d.endtime || s.end,
        status: d.status || s.status,
        pickup: d.pickup || s.pickup,
        dropoff: d.dropoff || s.dropoff,
        record: a,
        original: key,
      });
    }
    return [...map.values()]
      .filter((s) => s.day >= from && s.day <= to)
      .sort((a, b) => (a.day + (a.start || '')).localeCompare(b.day + (b.start || '')));
  }
  function monthBounds(m) {
    let [y, n] = m.split('-').map(Number);
    return [m + '-01', iso(new Date(y, n, 0, 12))];
  }
  function packageStats(p, ignore = '') {
    let total = Number(p.data.packageSessions) || 0,
      used = mine('attendance').filter(
        (a) => a.id !== ignore && a.data.packageId === p.id && a.data.chargeSession === 'Yes',
      ).length;
    return { total, used, left: total - used };
  }
  function packages(id) {
    return linked('payment', id).filter(
      (p) => p.data.feeType === 'Class package' && Number(p.data.packageSessions) > 0,
    );
  }
  function sessionText(s) {
    return `${fmt(s.day)} · ${s.start || 'Time not set'}${s.end ? ' – ' + s.end : ''}`;
  }
  let classOpen = '',
    classMonth = date().slice(0, 7),
    wizard = null,
    loading = false;
  const originalOpen = openFamily,
    originalRender = familyRender,
    originalCard = cardRecord;
  const oldDefs = defs.payment.slice();
  defs.payment = [
    ...oldDefs,
    ['feeType', 'Fee type', 'select:Monthly|Per session|Class package|One-time payment|Free'],
    ['feePeriod', 'Billing month (YYYY-MM)'],
    ['sessionKey', 'Original session date (per-session fee)', 'date'],
    ['packageSessions', 'Purchased sessions', 'number'],
    ['packageExpiry', 'Package expiry', 'date'],
    ['reference', 'Invoice / transaction reference'],
  ];
  const oldAttendance = defs.attendance.slice();
  defs.attendance = [
    ...oldAttendance,
    ['sessionKey', 'Original scheduled date', 'date'],
    ['time', 'Start time', 'time'],
    ['endtime', 'End time', 'time'],
    ['replacementDate', 'Replacement / rescheduled date', 'date'],
    ['replacementTime', 'Replacement start', 'time'],
    ['replacementEnd', 'Replacement end', 'time'],
    ['pickup', 'Pickup by', 'select:Not assigned|Ibu|Abi|Both|Other'],
    ['dropoff', 'Drop-off by', 'select:Not assigned|Ibu|Abi|Both|Other'],
    ['chargeSession', 'Deduct a package session?', 'select:No|Yes'],
    ['packageId', 'Package ID'],
  ];
  // Existing editor is used for uploads and archives. Add contextual fields without changing the upload format.
  openFamily = function (kind, id, link) {
    if (kind === 'class') return openWizard(id);
    if (kind === 'attendance')
      return openSession(link || mine('attendance').find((a) => a.id === id)?.data.link, '', id);
    if (kind === 'payment') {
      let old = mine('payment').find((a) => a.id === id),
        c = mine('class').find((a) => a.id === (link || old?.data.link));
      originalOpen(kind, id, link);
      let root = $('familyFields'),
        sel = document.createElement('label');
      sel.className = 'cs-field';
      sel.innerHTML = `Linked class (optional)<select name="classLink"><option value="">General expense</option>${mine(
        'class',
      )
        .map(
          (x) =>
            `<option value="${esc(x.id)}" ${x.id === c?.id ? 'selected' : ''}>${esc(x.data.title)}</option>`,
        )
        .join('')}</select>`;
      root.prepend(sel);
      let form = $('familyForm');
      if (c && !id) {
        form.elements.title.value = c.data.title + ' fee';
        form.elements.category.value = 'Classes';
        form.elements.amount.value = c.data.fee || '';
        form.elements.feeType.value = c.data.feeType || 'Monthly';
        form.elements.feePeriod.value = date().slice(0, 7);
        form.elements.packageSessions.value = c.data.packageDefault || '';
      }
      const showPaymentFields = () => {
        let t = form.elements.feeType.value;
        for (let [k, show] of [
          ['feePeriod', t === 'Monthly'],
          ['sessionKey', t === 'Per session'],
          ['packageSessions', t === 'Class package'],
          ['packageExpiry', t === 'Class package'],
        ]) {
          let el = form.elements[k];
          if (el) {
            el.hidden = !show;
            let label = root.querySelector('label[for=' + k + ']');
            if (label) label.hidden = !show;
          }
        }
      };
      form.elements.feeType.addEventListener('change', showPaymentFields);
      showPaymentFields();
      return;
    }
    return originalOpen(kind, id, link);
  };
  function openWizard(id) {
    if (!activeChild) throw Error('Add a child in Settings first.');
    let c = mine('class').find((x) => x.id === id),
      d = normalize(
        c?.data || {
          day: date(),
          repeat: 'Weekly',
          weekdays: [asDate(date()).getDay()],
          time: '10:00',
          endtime: '12:00',
        },
      );
    wizard = {
      id: c?.id || '',
      child: activeChild,
      version: c?.updated_at,
      old: c?.data || {},
      step: 0,
    };
    let dlg = $('classWizard');
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.id = 'classWizard';
      document.body.append(dlg);
    }
    dlg.innerHTML = `<form id="classWizardForm"><div class="dialoghead"><h2>${id ? 'Edit class' : 'Add a class'}</h2><button type="button" class="quiet" data-wizard="close" aria-label="Close">×</button></div><nav class="cs-steps" aria-label="Class setup steps">${['Details', 'Schedule', 'Fees', 'Review'].map((s, i) => `<span data-step-label="${i}">${i + 1}. ${s}</span>`).join('')}</nav><section data-cs-step="0">${input('title', 'Class name', d.title, 'text', 'required')}${input('venue', 'Venue', d.venue)}${input('map', 'Google Maps URL', d.map, 'url')}${input('teacher', 'Teacher name', d.teacher)}${input('phone', 'Teacher phone (international format)', d.phone, 'tel')}${textArea('notes', 'Notes / materials to bring', d.notes)}</section><section data-cs-step="1">${select('repeat', 'Repeat', modes, d.repeat)}<div class="cs-two">${input('day', 'First class date', d.day, 'date', 'required')}${input('until', 'Repeat until (optional)', d.until, 'date')}</div><div id="csWeekdays"><label>Class days</label><div class="cs-weekdays">${[1, 2, 3, 4, 5, 6, 0].map((k) => `<label><input type="checkbox" name="weekday" value="${k}" ${d.weekdays.includes(k) ? 'checked' : ''}><span>${days[k].slice(0, 3)}</span></label>`).join('')}</div><p id="csFrequency" class="muted"></p><label class="cs-check"><input type="checkbox" name="sameTime" ${d.sameTime ? 'checked' : ''}> Same time on every day</label></div><div id="csSameTimes" class="cs-two">${input('time', 'Start time', d.time, 'time')}${input('endtime', 'End time', d.endtime, 'time')}</div><div id="csDayTimes">${[1, 2, 3, 4, 5, 6, 0].map((k) => `<div data-day-time="${k}" class="cs-two"><strong>${days[k]}</strong>${input('start' + k, 'Start', timeFor(d, k).start, 'time')}${input('end' + k, 'End', timeFor(d, k).end, 'time')}</div>`).join('')}</div><div id="csCustom">${textArea('customDates', 'Chosen dates (YYYY-MM-DD, one per line)', d.customDates.join('\n'))}</div>${textArea('exclusions', 'Holiday / closure dates (YYYY-MM-DD, one per line)', d.exclusions.join('\n'))}<div class="cs-two">${select('pickup', 'Default pickup by', pickup, d.pickup)}${select('dropoff', 'Default drop-off by', pickup, d.dropoff)}</div>${id ? input('effective', 'Apply changed schedule from', date() < (d.scheduleEffective || d.day) ? d.scheduleEffective || d.day : date(), 'date', 'required') : ''}<div class="cs-preview" id="csPreview"></div></section><section data-cs-step="2">${select('feeType', 'Fee arrangement', fees, d.feeType)}${input('fee', 'Expected fee (RM)', d.fee, 'number', 'min="0" step="0.01"')}${input('dueDay', 'Monthly due day (1–31)', d.dueDay, 'number', 'min="1" max="31" step="1"')}${input('packageDefault', 'Sessions per purchased package', d.packageDefault, 'number', 'min="1" step="1"')}${input('registrationFee', 'Registration fee (optional)', d.registrationFee, 'number', 'min="0" step="0.01"')}<p class="muted">Actual payments and receipt uploads are recorded separately. A fee estimate is not counted as paid.</p></section><section data-cs-step="3"><div id="csReview"></div></section><p class="cs-error" id="csError" role="alert"></p><div class="cs-controls"><button type="button" class="quiet" data-wizard="back">Back</button><button type="button" data-wizard="next">Next</button><button type="submit" id="csSave">Save class</button></div></form>`;
    dlg.addEventListener(
      'close',
      () => {
        wizard = null;
      },
      { once: true },
    );
    dlg.querySelector('form').oninput = refreshWizard;
    dlg.querySelector('form').onchange = refreshWizard;
    dlg.querySelector('form').onclick = (e) => {
      let b = e.target.closest('[data-wizard]');
      if (!b) return;
      let a = b.dataset.wizard;
      if (a === 'close' && !loading) dlg.close();
      if (a === 'back') {
        wizard.step = Math.max(0, wizard.step - 1);
        showStep();
      }
      if (a === 'next') {
        try {
          readWizard(wizard.step);
          wizard.step++;
          showStep();
        } catch (err) {
          $('csError').textContent = err.message;
        }
      }
    };
    dlg.querySelector('form').onsubmit = saveWizard;
    showStep();
    dlg.showModal();
  }
  function dateList(s, label) {
    let a = [
      ...new Set(
        String(s || '')
          .split(/[\s,;]+/)
          .filter(Boolean),
      ),
    ].sort();
    if (a.some((x) => !validDay(x))) throw Error(label + ' must use YYYY-MM-DD dates.');
    return a;
  }
  function readWizard(level = 3) {
    let f = $('classWizardForm'),
      v = (n) => String(f.elements[n]?.value || '').trim(),
      d = { ...wizard.old };
    for (let k of [
      'title',
      'venue',
      'map',
      'teacher',
      'phone',
      'notes',
      'repeat',
      'day',
      'until',
      'time',
      'endtime',
      'pickup',
      'dropoff',
      'feeType',
      'fee',
      'dueDay',
      'packageDefault',
      'registrationFee',
    ])
      d[k] = v(k);
    d.weekdays = [...f.querySelectorAll('[name=weekday]:checked')].map((x) => +x.value);
    d.sameTime = f.elements.sameTime.checked;
    d.times = Object.fromEntries(
      days.map((_, k) => [k, { start: v('start' + k), end: v('end' + k) }]),
    );
    d.customDates = dateList(v('customDates'), 'Chosen dates');
    d.exclusions = dateList(v('exclusions'), 'Exclusion dates');
    if (!d.title) throw Error('Enter the class name.');
    if (level >= 1) {
      if (!validDay(d.day) || (d.until && (!validDay(d.until) || d.until < d.day)))
        throw Error('Check your start and end dates.');
      if (d.until && d.until > addDays(d.day, 1095))
        throw Error('Choose an end date within three years, or leave it open.');
      if (['Weekly', 'Every two weeks'].includes(d.repeat) && !d.weekdays.length)
        throw Error('Select at least one class day.');
      if (d.repeat === 'Custom dates' && !d.customDates.length)
        throw Error('Enter at least one custom date.');
      if (d.customDates.some((x) => x < d.day || (d.until && x > d.until)))
        throw Error('Chosen dates must fall within the class date range.');
      let ts =
        ['Weekly', 'Every two weeks'].includes(d.repeat) && !d.sameTime
          ? d.weekdays.map((k) => d.times[k])
          : [{ start: d.time, end: d.endtime }];
      if (ts.some((t) => !validTime(t.start) || !validTime(t.end) || t.end <= t.start))
        throw Error('Each session must have an end time later than its start time.');
      if (v('effective') && !validDay(v('effective')))
        throw Error('Select a valid schedule effective date.');
    }
    if (level >= 2) {
      for (let k of ['fee', 'registrationFee'])
        if (d[k] && (!Number.isFinite(+d[k]) || +d[k] < 0)) throw Error('Fees cannot be negative.');
      if (d.dueDay && (!Number.isInteger(+d.dueDay) || +d.dueDay < 1 || +d.dueDay > 31))
        throw Error('Monthly due day must be 1–31.');
      if (d.packageDefault && (!Number.isInteger(+d.packageDefault) || +d.packageDefault < 1))
        throw Error('Package sessions must be a positive whole number.');
    }
    return d;
  }
  function refreshWizard() {
    if (!wizard) return;
    let f = $('classWizardForm'),
      mode = f.elements.repeat.value,
      weekly = ['Weekly', 'Every two weeks'].includes(mode),
      same = f.elements.sameTime.checked,
      selected = [...f.querySelectorAll('[name=weekday]:checked')].map((x) => +x.value);
    $('csWeekdays').hidden = !weekly;
    $('csSameTimes').hidden = weekly && !same;
    $('csDayTimes').hidden = !weekly || same;
    f.querySelectorAll('[data-day-time]').forEach(
      (x) => (x.hidden = !selected.includes(+x.dataset.dayTime)),
    );
    $('csCustom').hidden = !['Custom dates', 'Flexible package'].includes(mode);
    $('csFrequency').textContent =
      `${selected.length} sessions ${mode === 'Every two weeks' ? 'every two weeks' : 'per week'}`;
    try {
      let d = readWizard(1),
        to = d.until || addDays(d.day, 59),
        list = generate(d, d.day, to);
      $('csPreview').innerHTML =
        `<strong>${list.filter((s) => !s.excluded).length} sessions ${d.until ? 'in date range' : 'in next 60 days from start'}</strong>${list
          .slice(0, 8)
          .map(
            (s) =>
              `<small>${esc(sessionText(s))}${s.excluded ? ' · Holiday / cancelled' : ''}</small>`,
          )
          .join('')}${list.length > 8 ? `<small>+ ${list.length - 8} more</small>` : ''}`;
      if (wizard.step === 3)
        $('csReview').innerHTML =
          `<h3>${esc(d.title)}</h3><p>${esc(d.venue)} · ${esc(d.teacher)}</p><p>${esc(d.repeat)} · ${esc(d.feeType)} · ${money(d.fee)}</p><p>Pickup: ${esc(d.pickup)} · Drop-off: ${esc(d.dropoff)}</p>${$('csPreview').innerHTML}<p class="muted">Existing attendance and payments are preserved.</p>`;
    } catch (e) {
      $('csPreview').textContent = e.message;
    }
  }
  function showStep() {
    let f = $('classWizardForm');
    f.querySelectorAll('[data-cs-step]').forEach(
      (x) => (x.hidden = +x.dataset.csStep !== wizard.step),
    );
    f.querySelectorAll('[data-step-label]').forEach((x) =>
      x.classList.toggle('active', +x.dataset.stepLabel === wizard.step),
    );
    f.querySelector('[data-wizard=back]').hidden = wizard.step === 0;
    f.querySelector('[data-wizard=next]').hidden = wizard.step === 3;
    $('csSave').hidden = wizard.step !== 3;
    $('csError').textContent = '';
    refreshWizard();
    $('classWizard').scrollTop = 0;
  }
  const scheduleKeys = [
    'day',
    'repeat',
    'until',
    'weekdays',
    'times',
    'time',
    'endtime',
    'sameTime',
    'customDates',
    'exclusions',
    'pickup',
    'dropoff',
  ];
  function snapshot(d) {
    let n = normalize(d);
    let o = Object.fromEntries(scheduleKeys.map((k) => [k, n[k]]));
    let weekly = ['Weekly', 'Every two weeks'].includes(n.repeat);
    o.weekdays = weekly ? [...n.weekdays].sort((a, b) => a - b) : [];
    o.sameTime = !weekly || n.sameTime;
    o.times = o.sameTime ? {} : Object.fromEntries(o.weekdays.map((k) => [k, timeFor(n, k)]));
    o.customDates = ['Custom dates', 'Flexible package'].includes(n.repeat)
      ? [...n.customDates].sort()
      : [];
    o.exclusions = [...n.exclusions].sort();
    return o;
  }
  async function saveWizard(e) {
    e.preventDefault();
    if (!wizard || wizard.step !== 3 || loading) return;
    let b = $('csSave');
    b.disabled = true;
    loading = true;
    try {
      let w = wizard,
        d = readWizard(3);
      if (w.child !== activeChild) throw Error('Child changed. Reopen the form.');
      if (w.id) {
        let old = normalize(w.old),
          eff = $('classWizardForm').elements.effective.value,
          changed = JSON.stringify(snapshot(old)) !== JSON.stringify(snapshot(d));
        if (changed) {
          let boundary = old.scheduleEffective || old.day;
          if (eff < boundary)
            throw Error('Effective date cannot precede the current schedule version.');
          d.scheduleHistory = [...(old.scheduleHistory || [])];
          if (eff > boundary) d.scheduleHistory.push({ ...snapshot(old), from: boundary });
          d.scheduleEffective = eff;
        }
      }
      let row = { child_id: w.child, kind: 'class', data: d };
      if (cloud && w.id) {
        let q = api.from('family_records').update(row).eq('id', w.id).eq('child_id', w.child);
        if (w.version) q = q.eq('updated_at', w.version);
        let result = check(await q.select('id'));
        if (!result.length) throw Error('Class changed elsewhere. Refresh and reopen.');
      } else await put('family_records', row, w.id);
      await familyLoad();
      $('classWizard').close();
      classOpen = w.id || '';
      view = 'Classes';
      render();
      notice('Class saved.');
    } catch (err) {
      $('csError').textContent = err.message || String(err);
    } finally {
      loading = false;
      b.disabled = false;
    }
  }
  function openSession(id, key, attendanceId) {
    let c = mine('class').find((x) => x.id === id);
    if (!c) throw Error('Select a class first.');
    let old =
      mine('attendance').find((x) => x.id === attendanceId) ||
      linked('attendance', id).find((x) => (x.data.sessionKey || x.data.day) === key);
    let d = old?.data || {},
      k = key || d.sessionKey || d.day || date(),
      s = scheduled(c, k, k).get(k) || {
        day: k,
        start: c.data.time,
        end: c.data.endtime,
        pickup: c.data.pickup,
        dropoff: c.data.dropoff,
      };
    originalOpen('attendance', old?.id || '', id);
    let form = $('familyForm'),
      root = $('familyFields');
    root.innerHTML = `<p class="muted">${esc(c.data.title)} · Original session ${esc(fmt(k))}</p>${input('sessionKey', 'Original scheduled date', k, 'date', 'readonly required')}${input('day', 'Session date', d.day || k, 'date', 'readonly required')}${select('status', 'Attendance / session status', statuses, d.status || s.status || 'Scheduled')}<div class="cs-two">${input('time', 'Original start', d.time || s.start, 'time')}${input('endtime', 'Original end', d.endtime || s.end, 'time')}</div><div class="cs-two">${input('replacementDate', 'Replacement / rescheduled date', d.replacementDate, 'date')}${input('replacementTime', 'Replacement start', d.replacementTime, 'time')}${input('replacementEnd', 'Replacement end', d.replacementEnd, 'time')}</div><div class="cs-two">${select('pickup', 'Pickup by', pickup, d.pickup || s.pickup || 'Not assigned')}${select('dropoff', 'Drop-off by', pickup, d.dropoff || s.dropoff || 'Not assigned')}</div><label class="cs-field">Prepaid package<select name="packageId"><option value="">No package selected</option>${packages(
      id,
    )
      .map(
        (p) =>
          `<option value="${esc(p.id)}" ${p.id === d.packageId ? 'selected' : ''}>${esc(p.data.title)} · ${packageStats(p, old?.id).left} credits available${p.data.packageExpiry ? ' · expires ' + esc(p.data.packageExpiry) : ''}</option>`,
      )
      .join(
        '',
      )}</select></label>${select('chargeSession', 'Deduct one session credit?', ['No', 'Yes'], d.chargeSession || 'No')}${textArea('notes', 'Teacher feedback / notes', d.notes)}<p class="muted">Choose Yes only when the centre charges this session. A replacement updates this same session record, not a second charge.</p>`;
  }
  // Validation hook used by the family form before it writes any files or data.
  window.classValidateRecord = function (kind, d, fd, edit) {
    if (kind === 'payment') {
      let id = String(fd.has('classLink') ? fd.get('classLink') : edit.link || '');
      if (id && !mine('class').some((c) => c.id === id))
        throw Error('Choose a class for this child.');
      d.link = id;
      if (id) d.category = 'Classes';
      if (
        d.feeType === 'Class package' &&
        id &&
        (!Number.isInteger(+d.packageSessions) || +d.packageSessions < 1)
      )
        throw Error('Enter a positive whole number of purchased sessions.');
      if (d.feeType === 'Class package' && d.packageExpiry && d.packageExpiry < d.day)
        throw Error('Package expiry cannot precede the payment date.');
      if (d.feeType === 'Monthly' && d.feePeriod && !/^\d{4}-(0[1-9]|1[0-2])$/.test(d.feePeriod))
        throw Error('Billing month must use YYYY-MM.');
      if (d.feeType === 'Per session' && id && !validDay(d.sessionKey))
        throw Error('Enter the original session date.');
      let prev = mine('payment').find((x) => x.id === edit.id);
      if (prev) {
        let used = packageStats(prev).used;
        if (
          used &&
          (d.link !== prev.data.link || d.feeType !== 'Class package' || +d.packageSessions < used)
        )
          throw Error(
            'This package has used credits; keep its class and enough purchased sessions.',
          );
      }
    }
    if (kind === 'attendance') {
      let c = mine('class').find((x) => x.id === edit.link);
      if (!c || !validDay(d.sessionKey))
        throw Error('A valid class and original session date are required.');
      d.link = c.id;
      d.day = d.sessionKey;
      if (d.endtime && (!validTime(d.time) || d.endtime <= d.time))
        throw Error('Check the original session times.');
      if (
        ['Rescheduled', 'Replacement planned', 'Replacement attended'].includes(d.status) &&
        !validDay(d.replacementDate)
      )
        throw Error('Enter the replacement date.');
      if (d.replacementDate && (!validDay(d.replacementDate) || d.replacementDate < d.sessionKey))
        throw Error('Replacement date must be on or after the original date.');
      if (
        d.replacementEnd &&
        (!validTime(d.replacementTime) || d.replacementEnd <= d.replacementTime)
      )
        throw Error('Check replacement times.');
      if (!['Rescheduled', 'Replacement planned', 'Replacement attended'].includes(d.status)) {
        d.replacementDate = '';
        d.replacementTime = '';
        d.replacementEnd = '';
      }
      if (
        linked('attendance', c.id).some(
          (x) => x.id !== edit.id && (x.data.sessionKey || x.data.day) === d.sessionKey,
        )
      )
        throw Error('Attendance already exists for this session. Refresh and edit it.');
      if (d.chargeSession === 'Yes') {
        let p = packages(c.id).find((x) => x.id === d.packageId),
          actual = d.replacementDate || d.day;
        if (!p) throw Error('Select a prepaid package.');
        if (packageStats(p, edit.id).left < 1) throw Error('No credits remain in this package.');
        if (actual < p.data.day || (p.data.packageExpiry && actual > p.data.packageExpiry))
          throw Error('Session falls outside this package validity.');
        if (['Scheduled', 'Replacement planned', 'Rescheduled'].includes(d.status))
          throw Error('Record attendance or a charged cancellation before deducting credits.');
      }
    }
  };
  function classCard(c) {
    let d = normalize(c.data),
      a = linked('attendance', c.id),
      pay = linked('payment', c.id),
      [from, to] = monthBounds(classMonth),
      s = sessions(c, from, to),
      att = s.filter((x) => ['Attended', 'Replacement attended'].includes(x.status)).length;
    return `<article class="card cs-class"><div class="row spread"><div><small>ACTIVITY</small><h2>${esc(d.title)}</h2><p class="muted">${esc(d.venue || 'Venue not set')}</p></div><span class="symbol">${svgIcon('class')}</span></div><div class="cs-mini"><span>${esc(d.repeat)}${['Weekly', 'Every two weeks'].includes(d.repeat) ? ' · ' + d.weekdays.length + ' day(s)' : ''}</span><span>${money(d.fee)} · ${esc(d.feeType)}</span><span>${att} attended / ${s.filter((x) => x.status !== 'Cancelled').length} scheduled this month</span></div><div class="row">${action('open', 'Manage class', c.id)}${btn('class', 'Edit', c.id)}${wa(d.phone)}${safeLink(d.map) ? `<a class="link" href="${safeLink(d.map)}" target="_blank" rel="noopener noreferrer">Directions ↗</a>` : ''}</div><small>${pay.length} payment records · ${a.length} attendance records</small></article>`;
  }
  function classDetail(c) {
    let d = normalize(c.data),
      [from, to] = monthBounds(classMonth),
      s = sessions(c, from, to),
      p = linked('payment', c.id),
      pk = packages(c.id),
      mf = monthlyFee(c, classMonth);
    return `<div class="row spread">${action('back', '‹ All classes')} ${btn('class', 'Edit class', c.id)}</div><div class="card cs-class"><small>CLASS PROFILE</small><h2>${esc(d.title)}</h2><p>${esc(d.venue)} · ${esc(d.teacher || 'Teacher not entered')}</p><div class="row">${wa(d.phone)}${safeLink(d.map) ? `<a class="link" href="${safeLink(d.map)}" target="_blank" rel="noopener noreferrer">Directions ↗</a>` : ''}</div><p class="muted">${esc(d.repeat)} · ${esc(d.feeType)} · ${d.fee !== '' && d.fee != null ? money(d.fee) : 'Fee not entered'}</p>${['Weekly', 'Every two weeks'].includes(d.repeat) ? d.weekdays.map((k) => `<small class="cs-line">${days[k]} · ${esc(timeFor(d, k).start)}–${esc(timeFor(d, k).end)}</small>`).join('') : ''}<p>${esc(d.notes || '')}</p></div><div class="grid two"><div class="card"><h3>Sessions this month</h3><strong class="cs-num">${s.filter((x) => x.status !== 'Cancelled').length}</strong><small> ${s.filter((x) => ['Attended', 'Replacement attended'].includes(x.status)).length} attended · ${s.filter((x) => x.status === 'Absent').length} absent · ${s.filter((x) => x.status === 'Cancelled').length} cancelled</small></div><div class="card"><h3>Payments recorded (all time)</h3><strong class="cs-num">${money(p.reduce((n, r) => n + (+r.data.amount || 0), 0))}</strong><small>${p.length} payment records</small></div></div><div class="card"><div class="row spread"><h2>Schedule & attendance</h2><input type="month" id="csMonth" value="${esc(classMonth)}" aria-label="Attendance month"></div>${s.map((x) => `<div class="cs-session"><div><strong>${esc(sessionText(x))}</strong><small>${esc(x.status)}${x.original && x.original !== x.day ? ' · Originally ' + esc(x.original) : ''}</small><small>Pickup: ${esc(x.pickup || 'Not assigned')} · Drop-off: ${esc(x.dropoff || 'Not assigned')}</small>${d.feeType === 'Per session' ? `<small>Recorded payment: ${money(p.filter((r) => r.data.feeType === 'Per session' && r.data.sessionKey === x.key).reduce((n, r) => n + (Number(r.data.amount) || 0), 0))}</small>` : ''}</div><div class="cs-session-actions">${action('session', x.record ? 'Edit' : 'Mark', c.id, x.key)}${d.feeType === 'Per session' && x.status !== 'Cancelled' ? action('session-pay', 'Payment', c.id, x.key) : ''}</div></div>`).join('') || '<p class="empty">No sessions scheduled this month.</p>'}<div class="row">${action('extra', '＋ Add a flexible / extra session', c.id)}</div></div><div class="card"><div class="row spread"><h2>Prepaid packages</h2>${action('package', '＋ Record package', c.id)}</div>${
      pk
        .map((r) => {
          let a = packageStats(r);
          return `<div class="item"><strong>${esc(r.data.title)}</strong><p>${a.used} / ${a.total} used · ${a.left} remaining</p><div class="bar"><b style="width:${Math.min(100, (100 * a.used) / a.total)}%"></b></div><small>${r.data.packageExpiry ? 'Expires ' + esc(fmt(r.data.packageExpiry)) : 'No expiry entered'}</small>${r.data.packageExpiry && r.data.packageExpiry < date() ? '<span class="tag">Expired</span>' : ''}</div>`;
        })
        .join('') || '<p class="empty">Record a prepaid package to track credits.</p>'
    }</div><div class="card"><div class="row spread"><h2>Class payments & receipts</h2>${btn('payment', '＋ Payment', '', c.id)}</div>${mf ? `<div class="cs-preview"><strong>Monthly fee · ${esc(classMonth)}</strong><small>Expected ${money(mf.expected)} · Recorded ${money(mf.paid)} · Remaining ${money(mf.balance)}</small>${mf.day ? `<small>Due ${esc(fmt(mf.day))}</small>` : ''}</div>` : ''}${
      p
        .sort((a, b) => String(b.data.day).localeCompare(String(a.data.day)))
        .map((r) => `<div class="cs-payment">${originalCard(r)}</div>`)
        .join('') || '<p class="empty">No payments yet.</p>'
    }<small>All these payments also appear in Payments and annual receipt ZIP exports.</small></div>`;
  }
  function monthlyFee(c, m) {
    let d = normalize(c.data),
      [from, to] = monthBounds(m),
      due = Number(d.dueDay),
      expected = Number(d.fee),
      paid = linked('payment', c.id)
        .filter((p) => p.data.feeType === 'Monthly' && p.data.feePeriod === m)
        .reduce((n, p) => n + (Number(p.data.amount) || 0), 0);
    if (
      d.feeType !== 'Monthly' ||
      !d.fee ||
      !Number.isFinite(expected) ||
      expected < 0 ||
      d.day > to ||
      (d.until && d.until < from)
    )
      return null;
    let day =
      Number.isInteger(due) && due >= 1 && due <= 31
        ? m + '-' + String(Math.min(due, +to.slice(-2))).padStart(2, '0')
        : '';
    return { expected, paid, balance: Math.max(0, expected - paid), day };
  }
  function feeEvents(m) {
    return mine('class').flatMap((c) => {
      let f = monthlyFee(c, m);
      return f && f.day && f.balance > 0
        ? [
            {
              day: f.day,
              title: c.data.title + ' — estimated fee due',
              status: 'Remaining ' + money(f.balance),
            },
          ]
        : [];
    });
  }
  function allEvents(from, to) {
    return mine('class').flatMap((c) =>
      sessions(c, from, to).map((s) => ({ ...s, title: c.data.title, classId: c.id })),
    );
  }
  familyRender = function (v, html) {
    if (v === 'Classes') {
      let c = mine('class').find((r) => r.id === classOpen),
        content = c
          ? classDetail(c)
          : `<div class="row spread"><div><h2>Classes & activities</h2><p class="muted">One class, many little adventures.</p></div>${btn('class', '＋ Add class')}</div><div class="grid two">${mine('class').map(classCard).join('') || '<p class="empty">Add your first class.</p>'}</div>`;
      return (
        originalRender('Classes', '').replace(
          /<div class="row spread sectiontitle"><h2>Classes<\/h2>[\s\S]*$/,
          '',
        ) + content
      );
    }
    if (v === 'Calendar') {
      // retain the original lesson calendar; replace the old single-day class event list
      let base = originalRender(v, html),
        marker = '<div class="card"><h2>Scheduled events this month</h2>',
        i = base.indexOf(marker);
      if (i >= 0) base = base.slice(0, i);
      let [from, to] = monthBounds(month),
        events = [...allEvents(from, to), ...feeEvents(month)];
      for (let r of mine().filter(
        (r) =>
          ['clinic', 'vaccination', 'insurance'].includes(r.kind) &&
          String(r.data.day).startsWith(month),
      ))
        events.push({
          day: r.data.day,
          title: r.data.title,
          start: r.data.time,
          status: r.data.status || 'Scheduled',
        });
      let ev = events.sort((a, b) =>
        (a.day + (a.start || '')).localeCompare(b.day + (b.start || '')),
      );
      base = base.replace(
        /<div class="day( has)?">(\d+)([\s\S]*?)<\/div>/g,
        (full, has, dayNum, inner) => {
          let day = month + '-' + String(dayNum).padStart(2, '0'),
            n = ev.filter((e) => e.day === day && e.status !== 'Cancelled').length;
          return n
            ? `<div class="day has">${dayNum}${inner}<small class="cs-calendar-count">${n} event${n === 1 ? '' : 's'}</small></div>`
            : full;
        },
      );
      return (
        base +
        `<div class="card"><h2>Scheduled events this month</h2>${ev.map((s) => `<div class="cs-session"><div><strong>${esc(s.title)}</strong><small>${esc(sessionText(s))} · ${esc(s.status)}</small></div>${s.classId ? action('session', 'View / mark', s.classId, s.key) : ''}</div>`).join('') || '<p class="empty">No scheduled events.</p>'}</div>`
      );
    }
    if (v === 'Family') {
      let base = originalRender(v, html),
        events = allEvents(date(), addDays(date(), 90)).filter(
          (s) => !['Cancelled', 'Attended', 'Replacement attended', 'Absent'].includes(s.status),
        );
      for (let r of mine().filter(
        (r) => ['clinic', 'vaccination', 'insurance'].includes(r.kind) && r.data.day >= date(),
      ))
        events.push({
          day: r.data.day,
          title: r.data.title,
          start: r.data.time,
          status: r.data.status,
        });
      events.sort((a, b) => (a.day + (a.start || '')).localeCompare(b.day + (b.start || '')));
      let list =
        events
          .slice(0, 4)
          .map(
            (e) =>
              `<div class="item"><strong>${esc(e.title)}</strong><small>${esc(sessionText(e))}</small></div>`,
          )
          .join('') || '<p class="empty">No upcoming events yet.</p>';
      return base.replace(
        /(<h2>Coming up<\/h2>[\s\S]*?<\/button><\/div>)[\s\S]*?(<\/div><div class="card"><div class="row spread"><h2>Recent learning)/,
        '$1' + list + '$2',
      );
    }
    return originalRender(v, html);
  };
  // A separate month selection avoids changing the global calendar month.
  document.addEventListener('change', (e) => {
    if (e.target.id === 'csMonth') {
      classMonth = e.target.value || date().slice(0, 7);
      render();
    }
    if (e.target.id === 'childSwitch') classOpen = '';
  });
  document.addEventListener('click', (e) => {
    let b = e.target.closest('[data-class-action]');
    if (!b || !authorized) return;
    try {
      let { classAction: a, classId: id, sessionKey: key } = b.dataset;
      if (a === 'open') {
        classOpen = id;
        classMonth = date().slice(0, 7);
        view = 'Classes';
        render();
        window.scrollTo(0, 0);
      }
      if (a === 'back') {
        classOpen = '';
        render();
      }
      if (a === 'session') openSession(id, key);
      if (a === 'extra') {
        let k = prompt('Session date (YYYY-MM-DD)', date());
        if (k === null) return;
        if (!validDay(k)) throw Error('Enter a valid date.');
        openSession(id, k);
      }
      if (a === 'session-pay') {
        openFamily('payment', '', id);
        let f = $('familyForm');
        f.elements.feeType.value = 'Per session';
        f.elements.sessionKey.value = key;
        f.elements.feeType.dispatchEvent(new Event('change'));
      }
      if (a === 'package') {
        openFamily('payment', '', id);
        let f = $('familyForm');
        f.elements.feeType.value = 'Class package';
        f.elements.feeType.dispatchEvent(new Event('change'));
        f.elements.title.value =
          (mine('class').find((c) => c.id === id)?.data.title || 'Class') + ' package';
      }
    } catch (err) {
      notice(err.message, true);
    }
  });
  window.LittleStepsClassTest = {
    generate,
    normalize,
    monthBounds,
    packageStats,
    sessions,
    scheduled,
    snapshot,
    monthlyFee,
  };
})();
