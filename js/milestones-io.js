'use strict';
// v3.8 Settings → Reusable milestone templates: download the base template or your own
// templates as CSV, edit in Excel / Google Sheets, upload. Preview before anything is saved.
(() => {
  const { toast, friendly } = window.lsUI;
  const BASE = 'assets/templates/milestone-templates.csv';
  const HEAD = ['id', 'title', 'category', 'min_months', 'max_months', 'how_to_check'];
  const CATS = (defs.template.find((f) => f[0] === 'category')?.[2] || 'select:Other')
    .slice(7)
    .split('|');
  let plan = null;

  // ---------- pure helpers (tests/milestones-io.test.cjs) ----------
  // RFC 4180 CSV with quotes, CRLF, BOM; also semicolon files from Excel in some locales.
  function parseCsv(text) {
    text = String(text).replace(/^\uFEFF/, '');
    let first = text.split(/\r?\n/, 1)[0],
      sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',',
      rows = [],
      row = [],
      cell = '',
      q = false;
    for (let i = 0; i < text.length; i++) {
      let ch = text[i];
      if (q) {
        if (ch === '"' && text[i + 1] === '"') ((cell += '"'), i++);
        else if (ch === '"') q = false;
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === sep) (row.push(cell), (cell = ''));
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell);
        rows.push(row);
        ((row = []), (cell = ''));
      } else cell += ch;
    }
    if (cell || row.length) (row.push(cell), rows.push(row));
    return rows.filter((r) => r.some((c) => c.trim()));
  }
  const toCsv = (rows) =>
    '\uFEFF' +
    rows
      .map((r) =>
        r
          .map((v) =>
            /[",;\r\n]/.test(String(v ?? ''))
              ? '"' + String(v).replace(/"/g, '""') + '"'
              : String(v ?? ''),
          )
          .join(','),
      )
      .join('\r\n') +
    '\r\n';
  const key = (d) =>
    [String(d.title).trim().toLowerCase().replace(/\s+/g, ' '), Number(d.min), Number(d.max)].join(
      '|',
    );
  // Compare an uploaded sheet with the saved templates: what is new, changed, unchanged or wrong.
  function planImport(rows, existing, cats = CATS) {
    let out = { add: [], update: [], same: 0, errors: [], warnings: [] };
    if (!rows.length) return (out.errors.push('The file is empty.'), out);
    let head = rows[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_')),
      col = (...names) => names.map((n) => head.indexOf(n)).find((i) => i >= 0) ?? -1,
      c = {
        id: col('id'),
        title: col('title', 'milestone', 'name'),
        category: col('category'),
        min: col('min_months', 'min', 'minimum_age_(months)'),
        max: col('max_months', 'max', 'maximum_age_(months)'),
        method: col('how_to_check', 'method', 'assessment_method'),
      };
    if (c.title < 0 || c.min < 0 || c.max < 0) {
      out.errors.push(
        'The first row must be the headings: ' +
          HEAD.join(', ') +
          '. Download the base template to start from.',
      );
      return out;
    }
    let byId = new Map(existing.map((t) => [t.id, t])),
      byKey = new Map(existing.map((t) => [key(t.data), t])),
      seen = new Set();
    rows.slice(1).forEach((r, i) => {
      let line = i + 2,
        get = (k) => (c[k] >= 0 ? String(r[c[k]] ?? '').trim() : ''),
        title = get('title'),
        min = get('min'),
        max = get('max'),
        catIn = get('category'),
        category = cats.find((x) => x.toLowerCase() === catIn.toLowerCase()) || 'Other';
      if (!title) return out.errors.push(`Row ${line}: title is empty.`);
      if (title.length > 200)
        return out.errors.push(`Row ${line}: title is longer than 200 characters.`);
      if (!/^\d+$/.test(min) || !/^\d+$/.test(max) || +min > 240 || +max > 240)
        return out.errors.push(`Row ${line} (${title}): ages must be whole months from 0 to 240.`);
      if (+min > +max)
        return out.errors.push(`Row ${line} (${title}): min_months is bigger than max_months.`);
      if (catIn && category === 'Other' && catIn.toLowerCase() !== 'other')
        out.warnings.push(`Row ${line}: category "${catIn}" is not in the list, saved as Other.`);
      let data = { title, category, min, max, method: get('method') },
        k = key(data);
      if (seen.has(k))
        return out.warnings.push(
          `Row ${line} (${title}): same milestone and ages as an earlier row, skipped.`,
        );
      seen.add(k);
      let old = byId.get(get('id')) || byKey.get(k);
      if (!old) return out.add.push(data);
      let o = old.data;
      if (
        o.title === title &&
        o.category === category &&
        String(o.min) === min &&
        String(o.max) === max &&
        (o.method || '') === data.method
      )
        return out.same++;
      out.update.push({ id: old.id, data: { ...o, ...data } });
    });
    return out;
  }

  // ---------- files ----------
  async function readFile(f) {
    let buf = await f.arrayBuffer(),
      t = new TextDecoder('utf-8').decode(buf);
    // Excel on Windows sometimes saves "CSV" in the old Windows-1252 encoding.
    if (t.includes('\uFFFD')) t = new TextDecoder('windows-1252').decode(buf);
    return t;
  }
  function exportMine() {
    let rows = templates
      .slice()
      .sort(
        (a, b) =>
          Number(a.data.min) - Number(b.data.min) ||
          String(a.data.title).localeCompare(b.data.title),
      )
      .map((t) => [
        t.id,
        t.data.title,
        t.data.category,
        t.data.min,
        t.data.max,
        t.data.method || '',
      ]);
    download(
      new Blob([toCsv([HEAD, ...rows])], { type: 'text/csv' }),
      'little-steps-my-milestones.csv',
    );
  }
  async function downloadBase() {
    let r = await fetch(BASE);
    if (!r.ok) throw Error('Could not load the base template. Check your connection.');
    download(
      new Blob([await r.text()], { type: 'text/csv' }),
      'little-steps-milestone-template.csv',
    );
  }

  // ---------- preview dialog ----------
  const dlg = document.createElement('dialog');
  dlg.id = 'msModal';
  dlg.innerHTML = `<div class="dialoghead"><h2>Upload milestones</h2><button type="button" class="quiet" data-ms-close aria-label="Close">✕</button></div><div id="msBody"></div><p id="msError" role="alert"></p><div class="row ds-formbtns"><button type="button" id="msGo">Save</button><button type="button" class="quiet" data-ms-close>Cancel</button></div>`;
  document.body.append(dlg);
  const list = (arr, max = 8) =>
    `<ul class="ms-list">${arr
      .slice(0, max)
      .map((x) => `<li>${esc(x)}</li>`)
      .join('')}${arr.length > max ? `<li>…and ${arr.length - max} more</li>` : ''}</ul>`;
  function showPlan(p, name) {
    plan = p;
    let n = p.add.length + p.update.length;
    $('msBody').innerHTML =
      `<p class="ls-note">${esc(name)}</p><div class="ms-sum"><div class="tint-lime"><strong>${p.add.length}</strong><small>new</small></div><div class="tint-sky"><strong>${p.update.length}</strong><small>changed</small></div><div class="tint-lavender"><strong>${p.same}</strong><small>no change</small></div><div class="${p.errors.length ? 'tint-pink' : ''}"><strong>${p.errors.length}</strong><small>problems</small></div></div>${p.add.length ? `<h3 class="hh-sec">New</h3>${list(p.add.map((d) => `${d.title} (${d.min}–${d.max} m)`))}` : ''}${p.update.length ? `<h3 class="hh-sec">Changed</h3>${list(p.update.map((u) => `${u.data.title} (${u.data.min}–${u.data.max} m)`))}` : ''}${p.errors.length ? `<h3 class="hh-sec late">Problems (these rows are skipped)</h3>${list(p.errors, 12)}` : ''}${p.warnings.length ? `<h3 class="hh-sec">Notes</h3>${list(p.warnings, 6)}` : ''}<p class="ls-note">Nothing is deleted. Milestones you removed from the sheet stay in the app; remove them in Settings with Edit.</p>`;
    $('msGo').textContent = n ? `Save ${n} milestone${n > 1 ? 's' : ''}` : 'Nothing to save';
    $('msGo').disabled = !n;
    $('msError').textContent = '';
    dlg.showModal();
  }
  async function runImport() {
    let p = plan;
    if (!p) return;
    $('msGo').disabled = true;
    $('msGo').textContent = 'Saving…';
    try {
      if (cloud) {
        for (let i = 0; i < p.add.length; i += 200)
          check(
            await api
              .from('milestone_templates')
              .insert(p.add.slice(i, i + 200).map((data) => ({ id: uid(), data }))),
          );
        for (let u of p.update)
          check(await api.from('milestone_templates').update({ data: u.data }).eq('id', u.id));
      } else {
        for (let data of p.add) templates.push({ id: uid(), data });
        for (let u of p.update) {
          let t = templates.find((x) => x.id === u.id);
          if (t) t.data = u.data;
        }
        familyStore();
      }
      await familyLoad();
      dlg.close();
      render();
      toast(`Saved: ${p.add.length} new, ${p.update.length} changed.`);
    } catch (err) {
      $('msError').textContent = friendly(err);
      $('msGo').disabled = false;
      $('msGo').textContent = 'Try again';
    }
  }
  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.csv,text/csv';
  picker.hidden = true;
  document.body.append(picker);
  picker.onchange = async () => {
    let f = picker.files[0];
    picker.value = '';
    if (!f) return;
    try {
      if (f.size > 2 * 1024 * 1024)
        throw Error('That file is too big for a milestone list (over 2 MB).');
      if (!/\.csv$/i.test(f.name) && !/csv/.test(f.type))
        throw Error(
          'Please upload a .csv file. In Excel: File → Save As → CSV UTF-8. In Google Sheets: File → Download → CSV.',
        );
      showPlan(planImport(parseCsv(await readFile(f)), templates), f.name);
    } catch (err) {
      toast(friendly(err), null, true);
    }
  };

  // ---------- Settings hook ----------
  const prevRender = familyRender;
  familyRender = function (v, html) {
    let out = prevRender(v, html);
    if (v !== 'Settings') return out;
    let mark = '<h2>Reusable milestone templates</h2>',
      at = out.indexOf(mark);
    if (at < 0) return out;
    let end = out.indexOf('</div>', at) + 6,
      bar = `<div class="ms-tools"><p class="ls-note">Edit many at once in Excel or Google Sheets: download, change, then upload. Uploading updates matching milestones and adds new ones; nothing is deleted.</p><div class="row"><button type="button" class="quiet ds-small" data-ms-base>⇩ Base template</button>${templates.length ? `<button type="button" class="quiet ds-small" data-ms-mine>⇩ My ${templates.length} milestones</button>` : ''}<button type="button" class="ds-small" data-ms-upload>⇧ Upload CSV</button></div></div>`;
    return out.slice(0, end) + bar + out.slice(end);
  };
  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-ms-base],[data-ms-mine],[data-ms-upload],[data-ms-close],#msGo',
    );
    if (!el || !authorized) return;
    try {
      if ('msBase' in el.dataset) return await downloadBase();
      if ('msMine' in el.dataset) return exportMine();
      if ('msUpload' in el.dataset) return picker.click();
      if ('msClose' in el.dataset) return dlg.close();
      if (el.id === 'msGo') return await runImport();
    } catch (err) {
      toast(friendly(err), null, true);
    }
  });

  window.LittleStepsMilestonesTest = { parseCsv, toCsv, planImport, CATS };
})();
