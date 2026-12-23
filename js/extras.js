'use strict';
// v3.6 extras: KKM vaccine schedule + temperature chart (child Health tab), photo Album tab,
// reminders (notifications + phone-calendar export), search, and dark mode.
(() => {
  const U = window.lsUI,
    { toast, friendly, cvars, childName, isoDay, dayLabel, time12, entry } = U;
  const pad = (n) => String(n).padStart(2, '0');
  const H = () => window.lsHH;
  Object.assign(paths, {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    image:
      '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 2.5-2.5L20 17"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/>',
    moonmode: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
    syringe:
      '<path d="m17 3 4 4M19 5l-9.5 9.5M14 6l4 4M8 12l4 4M5.5 18.5 3 21M9.5 14.5l-4 4 1 1 4-4"/>',
  });

  // =====================================================================
  // 3. KKM vaccine schedule (National Immunisation Programme)
  // =====================================================================
  // [age in months, key, vaccine, dose, match regex for records typed in by hand]
  const NIP = [
    [0, 'bcg', 'BCG', 'Single dose', /bcg/i],
    [0, 'hepb1', 'Hepatitis B', 'Dose 1', /hep(atitis)?\s*b/i],
    [2, 'hexa1', 'DTaP-IPV-Hib-HepB (6-in-1)', 'Dose 1', /hexa|6.in.1|dtap/i],
    [2, 'pcv1', 'Pneumococcal (PCV)', 'Dose 1', /pcv|pneumo/i],
    [3, 'hexa2', 'DTaP-IPV-Hib-HepB (6-in-1)', 'Dose 2', /hexa|6.in.1|dtap/i],
    [4, 'pcv2', 'Pneumococcal (PCV)', 'Dose 2', /pcv|pneumo/i],
    [5, 'hexa3', 'DTaP-IPV-Hib-HepB (6-in-1)', 'Dose 3', /hexa|6.in.1|dtap/i],
    [9, 'mmr1', 'MMR (measles, mumps, rubella)', 'Dose 1', /mmr/i],
    [12, 'mmr2', 'MMR (measles, mumps, rubella)', 'Dose 2', /mmr/i],
    [15, 'pcv3', 'Pneumococcal (PCV)', 'Booster', /pcv|pneumo/i],
    [18, 'penta4', 'DTaP-IPV-Hib (5-in-1)', 'Booster', /penta|5.in.1|dtap/i],
    [84, 'mr7', 'MR (measles, rubella)', 'Standard 1', /\bmr\b|measles/i],
    [84, 'dt7', 'DT (diphtheria, tetanus)', 'Booster, Standard 1', /\bdt\b|diphtheria/i],
    [156, 'hpv', 'HPV (girls)', 'Form 1', /hpv/i],
    [180, 'tt15', 'Tetanus (TT)', 'Form 3', /tetanus|\btt\b/i],
  ];
  const AGE_LABEL = (m) => (m === 0 ? 'At birth' : m < 24 ? m + ' months' : m / 12 + ' years');
  const addMonths = (day, n) => {
    let [y, m, d] = day.split('-').map(Number),
      last = new Date(y, m - 1 + n + 1, 0).getDate();
    return isoDay(new Date(y, m - 1 + n, Math.min(d, last), 12));
  };
  const doseNo = (s) => (String(s).match(/\d/) || [''])[0];
  // Pure: schedule with each item's status for one child.
  function vaccinePlan(child, recs, today) {
    if (!child?.birth) return [];
    let used = new Set();
    return NIP.filter(([, k]) => k !== 'hpv' || child.gender !== 'Boy').map(
      ([age, key, title, dose, re]) => {
        let due = addMonths(child.birth, age),
          r =
            recs.find((x) => x.data.link === 'nip:' + key) ||
            recs.find(
              (x) =>
                !used.has(x.id) &&
                !String(x.data.link || '').startsWith('nip:') &&
                re.test(x.data.title || '') &&
                (doseNo(x.data.dose) === doseNo(dose) || (!doseNo(x.data.dose) && !doseNo(dose))),
            );
        if (r) used.add(r.id);
        let given =
            r && (r.data.status === 'Given' || (r.data.given && r.data.status !== 'Deferred')),
          status = given
            ? 'given'
            : r?.data.status === 'Scheduled' && r.data.day
              ? 'booked'
              : due > today
                ? 'upcoming'
                : addMonths(due, 1) < today
                  ? 'overdue'
                  : 'due';
        return { age, key, title, dose, due, r, status };
      },
    );
  }
  function vaccineCard(c) {
    if (!c.birth)
      return `<section class="card vx"><h2>Vaccinations</h2><p class="empty">Add ${esc(childName(c))}'s birthdate to see the KKM schedule.</p></section>`;
    let today = date(),
      plan = vaccinePlan(
        c,
        records.filter((r) => r.child_id === c.id && r.kind === 'vaccination'),
        today,
      ),
      given = plan.filter((p) => p.status === 'given').length,
      next = plan.find((p) => p.status !== 'given'),
      ages = [...new Set(plan.map((p) => p.age))],
      nextAgeIdx = next ? ages.indexOf(next.age) : ages.length,
      shown = new Set(ages.slice(0, nextAgeIdx + 2)),
      row = (p) => {
        let rd = p.r?.data || {},
          label = {
            given: `Given ${rd.given ? dayLabel(rd.given) : ''}`,
            booked: `Booked ${dayLabel(rd.day)}${rd.time ? ' ' + time12(rd.time) : ''}`,
            overdue: `Overdue · was due ${dayLabel(p.due)}`,
            due: `Due now · ${dayLabel(p.due)}`,
            upcoming: `Due ${dayLabel(p.due)}`,
          }[p.status];
        return `<div class="hh-row vx-${p.status} ${p.status === 'given' ? 'done' : ''}"><button type="button" class="hh-check" ${p.status === 'given' ? `data-family="edit" data-kind="vaccination" data-id="${esc(p.r.id)}" data-link="" aria-label="Edit ${esc(p.title)}"` : `data-vx-given="${p.key}" aria-label="Mark ${esc(p.title)} ${esc(p.dose)} given today"`} aria-pressed="${p.status === 'given'}">${p.status === 'given' ? svgIcon('check') : ''}</button><button type="button" class="hh-body" ${p.r ? `data-family="edit" data-kind="vaccination" data-id="${esc(p.r.id)}" data-link=""` : `data-vx-book="${p.key}"`}><strong>${esc(p.title)}</strong><small><span>${esc(p.dose)}</span><span class="${p.status === 'overdue' ? 'hh-late' : p.status === 'due' ? 'vx-due' : ''}">${esc(label)}</span></small></button></div>`;
      },
      groups = (filter) =>
        ages
          .filter(filter)
          .map(
            (a) =>
              `<h3 class="hh-sec">${esc(AGE_LABEL(a))}</h3>${plan
                .filter((p) => p.age === a)
                .map(row)
                .join('')}`,
          )
          .join('');
    return `<section class="card vx"><div class="row spread"><h2>Vaccinations</h2><small class="muted">KKM schedule</small></div><div class="hh-progress tint-mint vx-sum"><div><strong>${given} of ${plan.length} given</strong><small>${next ? `Next: ${esc(next.title)} · ${esc(next.dose)} · ${esc(next.status === 'booked' ? 'booked ' + dayLabel(next.r.data.day) : next.status === 'overdue' ? 'overdue' : dayLabel(next.due))}` : 'All done 🎉'}</small></div><div class="hh-bar">${plan.map((p) => `<i class="${p.status === 'given' ? 'on' : ''}"></i>`).join('')}</div></div><p class="ls-note">Tap the circle when a dose is given today. Tap the name to book it or change the date.</p><div class="hh-list">${groups((a) => shown.has(a))}</div>${
      ages.some((a) => !shown.has(a))
        ? `<details class="vx-later"><summary>Later (${ages
            .filter((a) => !shown.has(a))
            .map(AGE_LABEL)
            .join(
              ', ',
            )})</summary><div class="hh-list">${groups((a) => !shown.has(a))}</div></details>`
        : ''
    }<p class="ls-note">Based on the KKM National Immunisation Programme. Your klinik's buku rekod kesihatan is the official record; Sarawak adds JE at 9 and 21 months.</p></section>`;
  }
  async function markGiven(key) {
    let c = current(),
      p = vaccinePlan(c, mine('vaccination'), date()).find((x) => x.key === key);
    if (!p) return;
    let data = {
      ...(p.r?.data || { venue: '', notes: '', files: [] }),
      title: p.title,
      dose: p.dose,
      given: date(),
      day: p.r?.data.day || date(),
      status: 'Given',
      link: 'nip:' + key,
    };
    await put('family_records', { child_id: c.id, kind: 'vaccination', data }, p.r?.id);
    await familyLoad();
    render();
    toast(`${p.title} · ${p.dose} marked given today. Tap it to change the date.`);
  }
  function bookVaccine(key) {
    let c = current(),
      p = vaccinePlan(c, mine('vaccination'), date()).find((x) => x.key === key);
    if (!p) return;
    openFamily('vaccination', '', 'nip:' + key);
    let f = $('familyForm').elements;
    f.title.value = p.title;
    f.dose.value = p.dose;
    f.day.value = p.due < date() ? date() : p.due;
    f.status.value = 'Scheduled';
  }

  // =====================================================================
  // 4. Temperature chart
  // =====================================================================
  let tempRange = 7;
  function tempCard(c) {
    let now = new Date(),
      from = new Date(now - tempRange * 864e5),
      logs = U.childLogs(c.id),
      at = (d) => new Date(d.day + 'T' + (d.time || '00:00')),
      pts = logs
        .filter((r) => r.data.type === 'fever' && Number(r.data.temp))
        .map((r) => ({ r, t: at(r.data), v: Number(r.data.temp) }))
        .filter((p) => p.t >= from && p.t <= now)
        .sort((a, b) => a.t - b.t),
      meds = logs
        .filter((r) => r.data.type === 'medicine')
        .map((r) => ({ r, t: at(r.data) }))
        .filter((p) => p.t >= from && p.t <= now),
      chips = [
        [1, '24 h'],
        [3, '3 days'],
        [7, '7 days'],
        [30, '30 days'],
      ]
        .map(
          ([d, l]) =>
            `<button type="button" class="${tempRange === d ? 'on' : ''}" data-temp-range="${d}" aria-pressed="${tempRange === d}">${l}</button>`,
        )
        .join('');
    let head = `<div class="row spread"><h2>Temperature</h2><button type="button" class="quiet ds-small" data-dash-quick="fever" data-child="${esc(c.id)}">＋ Log</button></div><div class="ds-filters hh-filters" role="group" aria-label="Time range">${chips}</div>`;
    if (!pts.length)
      return `<section class="card tc">${head}<p class="empty">No temperatures logged in this time. Log one from Today or the ＋ button.</p></section>`;
    let W = 340,
      Ht = 180,
      L = 34,
      R = 10,
      T = 12,
      B = 26,
      vals = pts.map((p) => p.v),
      lo = Math.min(36, Math.floor((Math.min(...vals) - 0.2) * 2) / 2),
      hi = Math.max(39, Math.ceil((Math.max(...vals) + 0.2) * 2) / 2),
      x = (t) => L + ((t - from) / (now - from)) * (W - L - R),
      y = (v) => T + ((hi - v) / (hi - lo)) * (Ht - T - B),
      fmtT = (t) =>
        t.toLocaleString('en-MY', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: '2-digit',
        }),
      grid = [];
    for (let v = Math.ceil(lo); v <= hi; v++)
      grid.push(
        `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="tc-grid"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" class="tc-ax">${v}°</text>`,
      );
    let ticks = [0, 0.5, 1].map((f) => {
        let t = new Date(from.getTime() + f * (now - from));
        return `<text x="${x(t)}" y="${Ht - 6}" text-anchor="${f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}" class="tc-ax">${esc(f === 1 ? 'Now' : tempRange === 1 ? time12(pad(t.getHours()) + ':' + pad(t.getMinutes())) : t.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' }))}</text>`;
      }),
      line = pts
        .map((p, i) => (i ? 'L' : 'M') + x(p.t).toFixed(1) + ' ' + y(p.v).toFixed(1))
        .join(' '),
      fy = y(38),
      hiPt = pts.reduce((a, b) => (b.v > a.v ? b : a)),
      last = pts[pts.length - 1],
      readout = (p) => `${p.v.toFixed(1)} °C · ${fmtT(p.t)}${p.v >= 38 ? ' · fever' : ''}`;
    let svg = `<svg class="tc-svg" viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Temperature over the last ${tempRange === 1 ? '24 hours' : tempRange + ' days'}: ${pts.length} readings, highest ${hiPt.v.toFixed(1)} °C, latest ${last.v.toFixed(1)} °C">${grid.join('')}<rect x="${L}" y="${T}" width="${W - L - R}" height="${Math.max(0, fy - T)}" class="tc-zone"/><line x1="${L}" x2="${W - R}" y1="${fy}" y2="${fy}" class="tc-fever"/><text x="${L + 4}" y="${fy - 5}" class="tc-flab">38° fever</text>${meds.map((m) => `<path d="M${x(m.t) - 5} ${Ht - B + 2} h10 l-5 7z" class="tc-med"><title>${esc((m.r.data.name || 'Medicine') + ' · ' + fmtT(m.t))}</title></path>`).join('')}${ticks.join('')}<path d="${line}" class="tc-line"/>${pts
      .map(
        (p, i) =>
          `<g class="tc-pt ${p.v >= 38 ? 'hot' : ''}" tabindex="0" role="button" data-temp-pt="${i}" data-read="${esc(readout(p))}" aria-label="${esc(readout(p))}"><circle cx="${x(p.t)}" cy="${y(p.v)}" r="13" class="tc-hit"/><circle cx="${x(p.t)}" cy="${y(p.v)}" r="4.5" class="tc-dot"/></g>`,
      )
      .join('')}</svg>`;
    return `<section class="card tc">${head}<p class="tc-read" aria-live="polite"><strong>${last.v.toFixed(1)} °C</strong> latest · ${esc(fmtT(last.t))}<br><small>Highest ${hiPt.v.toFixed(1)} °C · ${esc(fmtT(hiPt.t))} · ${pts.length} reading${pts.length > 1 ? 's' : ''}</small></p>${svg}<p class="ls-note">${meds.length ? '▼ marks a medicine dose. ' : ''}Tap a dot for its reading.</p><details class="tc-table"><summary>All readings</summary><table><thead><tr><th>When</th><th>°C</th><th>Note</th></tr></thead><tbody>${pts
      .slice()
      .reverse()
      .map(
        (p) =>
          `<tr><td>${esc(fmtT(p.t))}</td><td class="${p.v >= 38 ? 'hh-late' : ''}">${p.v.toFixed(1)}</td><td>${esc(p.r.data.notes || '')}</td></tr>`,
      )
      .join('')}</tbody></table></details></section>`;
  }

  // =====================================================================
  // 11. Album: every photo for a child, milestone photos labelled
  // =====================================================================
  if (!fileKinds.includes('observation')) fileKinds.push('observation');
  let albumFilter = 'All';
  const urlCache = new Map();
  function albumPhotos(c) {
    let out = [];
    for (let r of records.filter((r) => r.child_id === c.id && r.data?.files?.length))
      for (let f of r.data.files)
        if (/^image\//.test(f.type) && !f.archived) {
          let tpl = r.kind === 'observation' ? templates.find((t) => t.id === r.data.link) : null;
          out.push({
            f,
            r,
            day: r.data.day || r.data.given || String(r.created_at || '').slice(0, 10) || date(),
            caption: tpl ? tpl.data.title : r.data.title || labels[r.kind] || 'Photo',
            group:
              r.kind === 'observation' ? 'Milestones' : r.kind === 'memory' ? 'Memories' : 'Other',
          });
        }
    return out.sort((a, b) => b.day.localeCompare(a.day));
  }
  function albumView(c) {
    let all = albumPhotos(c),
      list = all.filter((p) => albumFilter === 'All' || p.group === albumFilter),
      months = [...new Set(list.map((p) => p.day.slice(0, 7)))],
      chips = ['All', 'Milestones', 'Memories', 'Other']
        .map(
          (x) =>
            `<button type="button" class="${albumFilter === x ? 'on' : ''}" data-al-filter="${x}" aria-pressed="${albumFilter === x}">${x}${x === 'All' ? '' : ` <small>${all.filter((p) => p.group === x).length}</small>`}</button>`,
        )
        .join('');
    return `<div class="row spread al-head"><p class="muted">${all.length} photo${all.length === 1 ? '' : 's'}</p><div class="row"><button type="button" class="quiet ds-small" data-family="edit" data-kind="memory" data-id="" data-link="">＋ Memory</button><button type="button" class="quiet ds-small" data-view="Milestones">＋ Milestone photo</button></div></div><div class="ds-filters hh-filters" role="group" aria-label="Show">${chips}</div>${
      months
        .map((m) => {
          let [y, mm] = m.split('-').map(Number);
          return `<h3 class="hh-sec">${esc(new Date(y, mm - 1, 1).toLocaleDateString('en-MY', { month: 'long', year: 'numeric' }))}</h3><div class="al-grid">${list
            .filter((p) => p.day.startsWith(m))
            .map(
              (p) =>
                `<button type="button" class="al-tile" data-al-open="${esc(p.f.id)}" aria-label="${esc(p.caption + ', ' + dayLabel(p.day))}"><img data-al-src="${esc(p.f.id)}" alt="" loading="lazy">${p.group === 'Milestones' ? '<span class="al-badge">★</span>' : ''}</button>`,
            )
            .join('')}</div>`;
        })
        .join('') ||
      `<section class="card"><p class="empty">No photos yet. Add photos to a Memory, or to a milestone observation (Milestones → Record observation → attach a photo).</p></section>`
    }`;
  }
  const findPhoto = (id) => albumPhotos(current() || {}).find((p) => p.f.id === id);
  async function photoUrl(f) {
    if (!urlCache.has(f.id))
      urlCache.set(
        f.id,
        getBlob(f).then((b) => URL.createObjectURL(b)),
      );
    return urlCache.get(f.id);
  }
  async function hydrateAlbum() {
    for (let img of document.querySelectorAll('img[data-al-src]:not([src])')) {
      let p = findPhoto(img.dataset.alSrc);
      if (!p) continue;
      try {
        img.src = await photoUrl(p.f);
      } catch {
        img.closest('.al-tile')?.classList.add('broken');
      }
    }
  }
  const albumDialog = document.createElement('dialog');
  albumDialog.id = 'albumModal';
  albumDialog.innerHTML = `<div class="dialoghead"><h2 id="alTitle"></h2><button type="button" class="quiet" data-al-close aria-label="Close">✕</button></div><img id="alImg" alt=""><p id="alMeta" class="muted"></p><div class="row ds-formbtns" id="alBtns"></div>`;
  document.body.append(albumDialog);
  async function openPhoto(id) {
    let p = findPhoto(id);
    if (!p) return;
    $('alTitle').textContent = p.caption;
    $('alMeta').textContent = [dayLabel(p.day), labels[p.r.kind] || p.r.kind, p.r.data.status]
      .filter(Boolean)
      .join(' · ');
    $('alImg').alt = p.caption;
    $('alImg').removeAttribute('src');
    $('alBtns').innerHTML =
      `<button type="button" class="quiet" data-al-record data-family="edit" data-kind="${esc(p.r.kind)}" data-id="${esc(p.r.id)}" data-link="${esc(p.r.data.link || '')}">Open record</button><button type="button" class="quiet" data-al-download="${esc(p.f.id)}">Download</button>`;
    albumDialog.showModal();
    $('alImg').src = await photoUrl(p.f);
  }

  // =====================================================================
  // 5. Reminders: notifications while the app is open + phone-calendar export
  // =====================================================================
  const REM_KEY = 'little-steps-reminders',
    SENT_KEY = 'little-steps-reminded';
  const remPrefs = () => ({
    on: false,
    before: 60,
    ...JSON.parse(localStorage.getItem(REM_KEY) || '{}'),
  });
  const at9 = (day, h = 9) => new Date(day + 'T' + pad(h) + ':00');
  // Everything worth a reminder between `from` and `to` (Date objects).
  function upcomingItems(from, to) {
    let a = isoDay(from),
      b = isoDay(to),
      before = remPrefs().before * 60000,
      out = [];
    for (let c of children) {
      let n = childName(c);
      for (let s of U.classSessions(c.id, a, b))
        if (s.status !== 'Cancelled')
          out.push({
            key: `cls:${s.key}`,
            when: s.start ? new Date(new Date(s.day + 'T' + s.start) - before) : at9(s.day, 8),
            title: `${s.title} · ${n}`,
            body: s.start ? `Class at ${time12(s.start)}` : 'Class today',
            day: s.day,
            time: s.start,
            end: s.end,
          });
      for (let r of records.filter(
        (r) =>
          r.child_id === c.id &&
          ['clinic', 'vaccination'].includes(r.kind) &&
          r.data.day >= a &&
          r.data.day <= b &&
          r.data.status !== 'Cancelled' &&
          r.data.status !== 'Given' &&
          r.data.status !== 'Attended',
      ))
        out.push({
          key: `rec:${r.id}:${r.data.day}`,
          when: r.data.time
            ? new Date(new Date(r.data.day + 'T' + r.data.time) - before)
            : at9(r.data.day, 8),
          title: `${r.data.title} · ${n}`,
          body:
            (r.kind === 'vaccination' ? 'Vaccination' : 'Appointment') +
            (r.data.time ? ' at ' + time12(r.data.time) : ' today'),
          day: r.data.day,
          time: r.data.time,
        });
      for (let d of U.activeDoses(U.childLogs(c.id), from))
        if (d.next >= from && d.next <= to)
          out.push({
            key: `med:${d.r.id}`,
            when: d.next,
            title: `${d.r.data.name || 'Medicine'} for ${n}`,
            body: `Next dose due now${d.r.data.dose ? ' · ' + d.r.data.dose : ''}`,
            day: isoDay(d.next),
            time: pad(d.next.getHours()) + ':' + pad(d.next.getMinutes()),
          });
    }
    let hh = H();
    if (hh && !hh.missing) {
      for (let t of hh
        .kind('task')
        .filter((t) => !t.data.done && t.data.due && t.data.due >= a && t.data.due <= b))
        out.push({
          key: `task:${t.id}:${t.data.due}`,
          when: at9(t.data.due),
          title: t.data.title,
          body:
            'Task due today' +
            (t.data.assignee && t.data.assignee !== 'both' ? ' · ' + hh.who(t.data.assignee) : ''),
          day: t.data.due,
        });
      let M = window.LittleStepsMoreTest;
      for (let bill of hh.kind('bill'))
        for (let ym of new Set([a.slice(0, 7), b.slice(0, 7)])) {
          let due = M.billDue(bill.data, ym);
          if (due && due >= a && due <= b && !bill.data.paid?.[ym]) {
            let eve = new Date(at9(due, 20) - 864e5);
            out.push({
              key: `bill:${bill.id}:${ym}`,
              when: eve,
              title: `${bill.data.name} due tomorrow`,
              body: money(bill.data.amount),
              day: due,
            });
          }
        }
      for (let e of hh.kind('event').concat(
        children
          .filter((c) => c.birth)
          .map((c) => ({
            id: 'bday-' + c.id,
            data: { title: childName(c) + "'s birthday", date: c.birth, notice: 7 },
          })),
      )) {
        let next = M.nextYearly ? window.LittleStepsMoreTest.nextYearly(e.data.date, a) : '';
        if (next && next <= b)
          out.push({
            key: `yr:${e.id}:${next}`,
            when: at9(next, 8),
            title: e.data.title,
            body: 'Today',
            day: next,
            yearly: e.data.date,
          });
      }
    }
    return out.sort((x, y) => x.when - y.when);
  }
  function sent() {
    let s = JSON.parse(localStorage.getItem(SENT_KEY) || '{}'),
      cut = Date.now() - 3 * 864e5;
    for (let k in s) if (s[k] < cut) delete s[k];
    return s;
  }
  async function notify(title, body, tag) {
    try {
      let reg = await navigator.serviceWorker?.getRegistration();
      if (reg)
        return reg.showNotification(title, {
          body,
          tag,
          icon: 'assets/icons/icon-192.png',
          badge: 'assets/icons/icon-192.png',
        });
      new Notification(title, { body, tag });
    } catch {}
  }
  function checkReminders() {
    if (
      !authorized ||
      !remPrefs().on ||
      !('Notification' in window) ||
      Notification.permission !== 'granted'
    )
      return;
    let now = new Date(),
      s = sent(),
      due = upcomingItems(new Date(now - 6 * 3600e3), new Date(now.getTime() + 2 * 864e5)).filter(
        (x) => x.when <= now && now - x.when < 6 * 3600e3 && !s[x.key],
      );
    for (let x of due) {
      s[x.key] = Date.now();
      notify(x.title, x.body, x.key);
    }
    localStorage.setItem(SENT_KEY, JSON.stringify(s));
  }
  setInterval(checkReminders, 60000);
  document.addEventListener(
    'visibilitychange',
    () => document.visibilityState === 'visible' && checkReminders(),
  );

  // .ics with alarms: the phone's own calendar then reminds even when the app is closed.
  function icsText() {
    let now = new Date(),
      list = upcomingItems(now, new Date(now.getTime() + 90 * 864e5)),
      stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
      escI = (s) =>
        String(s || '')
          .replace(/[\\;,]/g, (m) => '\\' + m)
          .replace(/\n/g, '\\n'),
      dt = (day, time) => day.replace(/-/g, '') + (time ? 'T' + time.replace(':', '') + '00' : ''),
      before = remPrefs().before,
      ev = list.map((x) => {
        let timed = !!x.time,
          end = timed
            ? dt(
                x.day,
                x.end ||
                  (() => {
                    let t = new Date(x.day + 'T' + x.time);
                    t.setHours(t.getHours() + 1);
                    return pad(t.getHours()) + ':' + pad(t.getMinutes());
                  })(),
              )
            : dt(isoDay(new Date(new Date(x.day + 'T12:00').getTime() + 864e5)));
        if (timed && end <= dt(x.day, x.time)) end = dt(x.day, x.time);
        return [
          'BEGIN:VEVENT',
          'UID:' + x.key.replace(/[^\w:-]/g, '') + '@little-steps',
          'DTSTAMP:' + stamp,
          timed ? 'DTSTART:' + dt(x.day, x.time) : 'DTSTART;VALUE=DATE:' + dt(x.day),
          timed ? 'DTEND:' + end : 'DTEND;VALUE=DATE:' + end,
          x.yearly ? 'RRULE:FREQ=YEARLY' : '',
          'SUMMARY:' + escI(x.title.replace(/ due tomorrow$/, ' due')),
          'DESCRIPTION:' + escI(x.body + ' · from Little Steps'),
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          'DESCRIPTION:' + escI(x.title),
          'TRIGGER:' + (timed ? `-PT${before}M` : '-PT15H'),
          'END:VALARM',
          'END:VEVENT',
        ]
          .filter(Boolean)
          .join('\r\n');
      });
    return {
      text: [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Little Steps//Family journal//EN',
        'CALSCALE:GREGORIAN',
        'X-WR-TIMEZONE:Asia/Kuala_Lumpur',
        ...ev,
        'END:VCALENDAR',
      ].join('\r\n'),
      count: ev.length,
    };
  }

  // =====================================================================
  // 10. Dark mode
  // =====================================================================
  const MODE_KEY = 'little-steps-mode',
    mq = matchMedia('(prefers-color-scheme: dark)');
  const modePref = () => localStorage.getItem(MODE_KEY) || 'Auto';
  function applyMode() {
    let m = modePref(),
      dark = m === 'Dark' || (m === 'Auto' && mq.matches);
    document.documentElement.dataset.mode = dark ? 'dark' : 'light';
    document
      .querySelector('meta[name=theme-color]')
      ?.setAttribute('content', dark ? '#121211' : '#f4f3ee');
  }
  mq.addEventListener?.('change', applyMode);
  applyMode();

  // Signed-in parent: username and Change password (usernames have no inbox for reset emails).
  function accountCard() {
    if (!cloud || !user) return '';
    let isUsername = String(user.email).endsWith('@' + LOGIN_DOMAIN);
    return `<section class="card ds-settings"><h2>${svgIcon('user')} Your account</h2><p class="ls-note">Signed in as <b>${esc(usernameOf(user.email))}</b>${isUsername ? '' : '. To sign in with a username instead, run <code>database/username-login.sql</code> in Supabase'}.</p><form id="pwForm"><input type="text" name="username" autocomplete="username" value="${esc(usernameOf(user.email))}" hidden><label for="pwNew">New password</label><input id="pwNew" type="password" minlength="8" required autocomplete="new-password"><label for="pwAgain">Type it again</label><input id="pwAgain" type="password" minlength="8" required autocomplete="new-password"><p id="pwMsg" class="ls-note" role="status"></p><button type="submit">Change password</button></form></section>`;
  }
  document.addEventListener('submit', async (e) => {
    if (e.target.id !== 'pwForm') return;
    e.preventDefault();
    let b = e.target.querySelector('[type=submit]'),
      p = $('pwNew').value;
    if (p.length < 8) return ($('pwMsg').textContent = 'Use at least 8 characters.');
    if (p !== $('pwAgain').value)
      return ($('pwMsg').textContent = 'The two passwords are different.');
    b.disabled = true;
    $('pwMsg').textContent = 'Saving…';
    try {
      check(await api.auth.updateUser({ password: p }));
      e.target.reset();
      $('pwMsg').textContent = '';
      toast('Password changed. Use it next time you sign in.');
    } catch (err) {
      $('pwMsg').textContent = /reauthenticat|recent/i.test(err.message)
        ? 'For safety, sign out and sign in again, then change the password straight away.'
        : /same|different from the old/i.test(err.message)
          ? 'That is your current password. Choose a new one.'
          : friendly(err);
    } finally {
      b.disabled = false;
    }
  });
  function settingsCards() {
    let p = remPrefs(),
      perm = 'Notification' in window ? Notification.permission : 'unsupported',
      next = upcomingItems(new Date(), new Date(Date.now() + 2 * 864e5))
        .filter((x) => x.when > new Date())
        .slice(0, 3);
    return `<section class="card ds-settings"><h2>${svgIcon('moonmode')} Appearance</h2><div class="ds-filters" role="group" aria-label="Appearance">${['Auto', 'Light', 'Dark'].map((m) => `<button type="button" class="${modePref() === m ? 'on' : ''}" data-appearance="${m}" aria-pressed="${modePref() === m}">${m}</button>`).join('')}</div><p class="ls-note">Auto follows your phone's dark mode. Dark is easier on the eyes for night feeds.</p></section><section class="card ds-settings"><h2>${svgIcon('bell')} Reminders</h2>${
      perm === 'unsupported'
        ? '<p class="notice">This browser cannot show notifications. On iPhone, add Little Steps to the Home Screen first (Share → Add to Home Screen), then open it from there.</p>'
        : `<label class="ds-switch"><input type="checkbox" data-rem-on ${p.on && perm === 'granted' ? 'checked' : ''}><span>Notify me on this phone</span></label>${perm === 'denied' ? '<p class="notice">Notifications are blocked for this site. Allow them in your browser or phone settings, then turn this on again.</p>' : ''}`
    }<label for="remBefore">Remind me before classes and appointments</label><select id="remBefore" data-rem-before>${[15, 30, 60, 120, 1440].map((m) => `<option value="${m}" ${p.before === m ? 'selected' : ''}>${m < 60 ? m + ' minutes' : m === 1440 ? '1 day' : m / 60 + ' hour' + (m > 60 ? 's' : '')}</option>`).join('')}</select><p class="ls-note">Covers classes, appointments, vaccinations, medicine doses, tasks (9 am on the day), bills (8 pm the night before) and birthdays and yearly dates. A web app can only alert while it is open or recently used, so for alerts that always arrive, also add them to your phone's calendar:</p><div class="row"><button type="button" data-rem-ics>${svgIcon('calendar')} Add next 3 months to phone calendar</button>${p.on && perm === 'granted' ? '<button type="button" class="quiet" data-rem-test>Send a test</button>' : ''}</div>${next.length ? `<p class="ls-note">Next: ${next.map((x) => esc(x.title) + ' (' + esc(x.when.toLocaleString('en-MY', { weekday: 'short', hour: 'numeric', minute: '2-digit' })) + ')').join(' · ')}</p>` : ''}</section>`;
  }

  // =====================================================================
  // 9. Search
  // =====================================================================
  const searchBtn = document.createElement('button');
  searchBtn.type = 'button';
  searchBtn.id = 'searchBtn';
  searchBtn.className = 'quiet ds-iconbtn';
  searchBtn.setAttribute('aria-label', 'Search');
  searchBtn.innerHTML = svgIcon('search');
  ($('settingsBtn') || $('sync')).before(searchBtn);
  const searchDialog = document.createElement('dialog');
  searchDialog.id = 'searchModal';
  searchDialog.innerHTML = `<div class="dialoghead"><h2>Search</h2><button type="button" class="quiet" data-search-close aria-label="Close">✕</button></div><input id="searchInput" type="search" placeholder="Names, notes, clinics, medicine, bills…" aria-label="Search everything" autocomplete="off" enterkeyhint="search"><div id="searchResults" class="ds-timeline" aria-live="polite"></div>`;
  document.body.append(searchDialog);
  const text = (o) =>
    Object.entries(o || {})
      .filter(
        ([k, v]) =>
          k !== 'files' && k !== 'paid' && (typeof v === 'string' || typeof v === 'number'),
      )
      .map(([, v]) => v)
      .join(' ')
      .toLowerCase();
  function searchIndex() {
    let out = [],
      kid = (id) => children.find((c) => c.id === id);
    for (let c of children)
      out.push({
        hay: text(c),
        title: childName(c),
        detail: 'Child · ' + (U.ageText(c) || ''),
        icon: 'user',
        tint: 'pink',
        attrs: `data-dash-open="${esc(c.id)}"`,
        c,
      });
    for (let r of records) {
      let c = kid(r.child_id);
      if (!c) continue;
      if (r.kind === 'log') {
        let t = U.LOG_TYPES[r.data.type];
        if (t)
          out.push({
            hay: text(r.data) + ' ' + t.label.toLowerCase(),
            title:
              t.label +
              (r.data.name
                ? ' · ' + r.data.name
                : r.data.temp
                  ? ' · ' + r.data.temp + ' °C'
                  : r.data.kind
                    ? ' · ' + r.data.kind
                    : ''),
            detail:
              dayLabel(r.data.day) +
              (r.data.time ? ' ' + time12(r.data.time) : '') +
              (r.data.notes ? ' · ' + r.data.notes : ''),
            icon: t.icon,
            tint: t.tint,
            attrs: `data-as-child="${esc(c.id)}" data-dash-edit="${esc(r.id)}"`,
            c,
            day: r.data.day,
          });
        continue;
      }
      let tpl = r.kind === 'observation' ? templates.find((t) => t.id === r.data.link) : null;
      out.push({
        hay:
          text(r.data) +
          ' ' +
          (labels[r.kind] || r.kind).toLowerCase() +
          (tpl ? ' ' + text(tpl.data) : ''),
        title: tpl?.data.title || r.data.title || labels[r.kind] || r.kind,
        detail: [
          labels[r.kind] || r.kind,
          r.data.day && dayLabel(r.data.day),
          r.data.status,
          r.data.amount && money(r.data.amount),
        ]
          .filter(Boolean)
          .join(' · '),
        icon:
          r.kind === 'payment'
            ? 'wallet'
            : ['clinic', 'vaccination', 'growth', 'allergy', 'medical'].includes(r.kind)
              ? 'health'
              : 'folder',
        tint: 'lavender',
        attrs: `data-as-child="${esc(c.id)}" data-family="edit" data-kind="${esc(r.kind)}" data-id="${esc(r.id)}" data-link="${esc(r.data.link || '')}"`,
        c,
        day: r.data.day,
      });
    }
    for (let l of allLessons) {
      let c = kid(l.child_id) || (children.length === 1 ? children[0] : null);
      out.push({
        hay: text(l),
        title: 'Learning · ' + l.subject,
        detail: [dayLabel(l.day), l.skill, l.notes].filter(Boolean).join(' · '),
        icon: 'book',
        tint: 'lime',
        attrs: `${c ? `data-as-child="${esc(c.id)}"` : ''} data-act="editlesson" data-id="${esc(l.id)}"`,
        c,
        day: l.day,
      });
    }
    let hh = H();
    if (hh && !hh.missing)
      for (let x of hh.items())
        out.push({
          hay: text(x.data) + ' ' + x.kind,
          title: x.data.title || x.data.name,
          detail:
            {
              task: 'Task',
              restock: 'Restock',
              bill: 'Bill',
              expense: 'Tax relief',
              event: 'Yearly date',
              place: 'Wishlist',
            }[x.kind] +
            (x.data.due
              ? ' · ' + dayLabel(x.data.due)
              : x.data.day
                ? ' · ' + dayLabel(x.data.day)
                : ''),
          icon:
            {
              task: 'check',
              restock: 'cart',
              bill: 'wallet',
              expense: 'wallet',
              event: 'calendar',
              place: 'pin',
            }[x.kind] || 'folder',
          tint: 'peach',
          attrs: `data-hh-edit="${esc(x.id)}"`,
          day: x.data.due || x.data.day || '',
        });
    return out;
  }
  // Pure: every word must appear; newest first.
  function searchFind(index, q) {
    let words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length || q.trim().length < 2) return [];
    return index
      .filter((x) => words.every((w) => (x.hay + ' ' + x.title.toLowerCase()).includes(w)))
      .sort((a, b) => String(b.day || '9').localeCompare(String(a.day || '9')));
  }
  let index = [];
  function runSearch() {
    let q = $('searchInput').value,
      res = searchFind(index, q);
    $('searchResults').innerHTML =
      q.trim().length < 2
        ? '<p class="ls-note">Type at least 2 letters. Searches every child, log, record, lesson, task, bill and shopping item.</p>'
        : res.length
          ? `<p class="ls-note">${res.length > 50 ? 'First 50 of ' + res.length : res.length} result${res.length === 1 ? '' : 's'}</p>` +
            res
              .slice(0, 50)
              .map((x) => entry({ ...x, time: '', by: x.c ? childName(x.c) : '' }))
              .join('')
          : '<p class="empty">Nothing found.</p>';
  }
  searchBtn.onclick = () => {
    index = searchIndex();
    $('searchInput').value = '';
    runSearch();
    searchDialog.showModal();
    setTimeout(() => $('searchInput').focus(), 50);
  };
  $('searchInput').oninput = runSearch;
  // A tapped result closes the search first; the normal handlers then open it.
  searchDialog.addEventListener('click', (e) => {
    if (e.target.closest('[data-search-close]') || e.target.closest('#searchResults .ds-entry'))
      searchDialog.close();
  });

  // =====================================================================
  // render + events
  // =====================================================================
  const prevRender = familyRender;
  familyRender = function (v, html) {
    let out = prevRender(v, html),
      c = current();
    applyMode();
    if (v === 'Settings') return settingsCards() + accountCard() + out;
    if (!c) return out;
    let head = window.lsChildHeader ? window.lsChildHeader(v) : '',
      inject = (extra) =>
        head && out.startsWith(head) ? head + extra + out.slice(head.length) : extra + out;
    if (v === 'Health') return inject(vaccineCard(c) + tempCard(c));
    if (v === 'Album') {
      setTimeout(hydrateAlbum, 0);
      return inject(albumView(c));
    }
    return out;
  };

  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-vx-given],[data-vx-book],[data-temp-range],[data-temp-pt],[data-al-filter],[data-al-open],[data-al-close],[data-al-download],[data-al-record],[data-appearance],[data-rem-ics],[data-rem-test]',
    );
    if (!el || !authorized) return;
    let ds = el.dataset;
    try {
      if (ds.vxGiven) return await markGiven(ds.vxGiven);
      if (ds.vxBook) return bookVaccine(ds.vxBook);
      if (ds.tempRange) {
        tempRange = Number(ds.tempRange);
        return render();
      }
      if (ds.tempPt) {
        let read = el.closest('.tc').querySelector('.tc-read');
        el.closest('svg')
          .querySelectorAll('.tc-pt')
          .forEach((g) => g.classList.toggle('sel', g === el));
        read.innerHTML = `<strong>${esc(ds.read.split(' · ')[0])}</strong> · ${esc(ds.read.split(' · ').slice(1).join(' · '))}`;
        return;
      }
      if (ds.alFilter) {
        albumFilter = ds.alFilter;
        return render();
      }
      if (ds.alOpen) return await openPhoto(ds.alOpen);
      if ('alClose' in ds) return albumDialog.close();
      if ('alRecord' in ds) return albumDialog.close();
      if (ds.alDownload) {
        let p = findPhoto(ds.alDownload);
        return p && download(await getBlob(p.f), p.f.name);
      }
      if (ds.appearance) {
        localStorage.setItem(MODE_KEY, ds.appearance);
        applyMode();
        return render();
      }
      if ('remIcs' in ds) {
        let { text: t, count } = icsText();
        if (!count) return toast('Nothing coming up in the next 3 months.');
        let file = new File([t], 'little-steps.ics', { type: 'text/calendar' });
        if (navigator.canShare?.({ files: [file] }))
          await navigator.share({ files: [file], title: 'Little Steps calendar' }).catch(() => {});
        else download(file, 'little-steps.ics');
        return toast(`${count} events ready. Open the file and choose your calendar.`);
      }
      if ('remTest' in ds) {
        await notify('Little Steps', 'Reminders are working on this phone 👍', 'test');
        return toast('Test sent.');
      }
    } catch (err) {
      toast(friendly(err), null, true);
    }
  });
  document.addEventListener('keydown', (e) => {
    let g = e.target.closest?.('[data-temp-pt]');
    if (g && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      g.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    }
  });
  document.addEventListener('change', async (e) => {
    let t = e.target;
    if (t.matches('[data-rem-before]')) {
      localStorage.setItem(REM_KEY, JSON.stringify({ ...remPrefs(), before: Number(t.value) }));
      return render();
    }
    if (t.matches('[data-rem-on]')) {
      let on = t.checked;
      if (on && Notification.permission !== 'granted')
        on = (await Notification.requestPermission()) === 'granted';
      localStorage.setItem(REM_KEY, JSON.stringify({ ...remPrefs(), on }));
      if (t.checked && !on) toast('Notifications were not allowed.', null, true);
      else if (on) {
        toast('Reminders on.');
        checkReminders();
      }
      render();
    }
  });

  window.LittleStepsExtrasTest = {
    vaccinePlan,
    addMonths,
    searchFind,
    upcomingItems,
    icsText,
    NIP,
  };
})();
