'use strict';
// v3.7 Household → Wishlist: viral food places and outings. Paste (or share) a TikTok,
// Instagram or Google Maps link; the app fills in what it can and you confirm.
(() => {
  const H = window.lsHH,
    { toast, friendly } = window.lsUI;
  const CATS = ['Makan', 'Café', 'Dessert', 'Kids-friendly', 'Night market', 'Outing', 'Other'];
  const SOURCES = {
    tiktok: 'TikTok',
    instagram: 'Instagram',
    maps: 'Google Maps',
    facebook: 'Facebook',
    web: 'Link',
  };
  Object.assign(paths, {
    pin: '<path d="M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="9" cy="9" r="1.1"/><circle cx="15" cy="15" r="1.1"/><circle cx="15" cy="9" r="1.1"/><circle cx="9" cy="15" r="1.1"/>',
    star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  });
  let filter = 'Want to go',
    cat = 'All',
    picked = '',
    pending = null; // details fetched from a pasted link, waiting in the sheet

  // ---------- pure helpers (tests/wishlist.test.cjs) ----------
  function extractUrl(text) {
    let m = String(text || '').match(/https?:\/\/[^\s<>"']+/i);
    return m ? m[0].replace(/[).,!?]+$/, '') : '';
  }
  function sourceOf(url) {
    let h = '';
    try {
      h = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
    if (/(^|\.)tiktok\.com$/.test(h)) return 'tiktok';
    if (/(^|\.)instagram\.com$/.test(h)) return 'instagram';
    if (/(^|\.)(facebook\.com|fb\.watch)$/.test(h)) return 'facebook';
    if (
      /^(maps\.app\.goo\.gl|goo\.gl)$/.test(h) ||
      (/(^|\.)google\.[a-z.]+$/.test(h) && /^\/maps/.test(new URL(url).pathname)) ||
      /^maps\.google\./.test(h)
    )
      return 'maps';
    return 'web';
  }
  const clean = (s) =>
    decodeURIComponent(String(s).replace(/\+/g, ' ')).replace(/\s+/g, ' ').trim();
  // Name and coordinates straight from a full Google Maps link (short links carry neither).
  function parseMaps(url) {
    let out = { name: '', lat: '', lng: '' },
      u;
    try {
      u = new URL(url);
    } catch {
      return out;
    }
    let p = u.pathname.match(/\/maps\/(?:place|search)\/([^/@]+)/);
    if (p) out.name = clean(p[1]);
    let q = u.searchParams.get('q') || u.searchParams.get('query') || '';
    let ll = /^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/;
    if (q && !ll.test(q)) out.name = out.name || clean(q);
    let d =
      url.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) ||
      url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) ||
      (ll.test(q) && q.match(/(-?\d+\.?\d*),\s*(-?\d+\.?\d*)/));
    if (d) [out.lat, out.lng] = [d[1], d[2]];
    if (/^-?\d+(\.\d+)?,/.test(out.name)) out.name = '';
    return out;
  }
  // Viral posts usually tag the place with 📍 ("📍 Kedai Kopi Lai Foong, Jalan Tun HS Lee").
  function placeFromCaption(caption) {
    let s = String(caption || ''),
      m =
        s.match(/📍\s*([^\n#@|]+)/u) ||
        s.match(/(?:^|\s)(?:lokasi|location|alamat|address)\s*[:：-]\s*([^\n#@|]+)/i);
    if (!m) return { name: '', area: '' };
    let parts = m[1]
      .replace(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/gu, '')
      .split(/\s*[,–—]\s*|\s+-\s+/)
      .map((x) => x.trim())
      .filter(Boolean);
    return { name: (parts[0] || '').slice(0, 80), area: parts.slice(1).join(', ').slice(0, 80) };
  }
  // Everything we can know from what was pasted, without the network.
  function readPaste(text) {
    let url = extractUrl(text),
      src = url ? sourceOf(url) : '',
      rest = url ? String(text).replace(url, '').trim() : String(text || '').trim(),
      out = { link: url, source: src, name: '', area: '', lat: '', lng: '', caption: '' };
    if (src === 'maps') Object.assign(out, parseMaps(url));
    if (!url && rest) out.name = rest.split('\n')[0].slice(0, 80);
    else if (rest) {
      let p = placeFromCaption(rest);
      out.caption = rest.slice(0, 500);
      if (p.name && !out.name) Object.assign(out, p);
    }
    return out;
  }
  function mapsUrl(d) {
    if (d.source === 'maps' && d.link) return d.link;
    if (d.lat && d.lng) return `https://www.google.com/maps/search/?api=1&query=${d.lat},${d.lng}`;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.name, d.area].filter(Boolean).join(', '))}`;
  }
  function wazeUrl(d) {
    if (d.lat && d.lng) return `https://waze.com/ul?ll=${d.lat},${d.lng}&navigate=yes`;
    return `https://waze.com/ul?q=${encodeURIComponent([d.name, d.area].filter(Boolean).join(' '))}&navigate=yes`;
  }

  // ---------- network: TikTok's public embed service allows browsers (CORS *) ----------
  async function enrich(info) {
    if (info.source !== 'tiktok') return info;
    try {
      let ctl = new AbortController(),
        t = setTimeout(() => ctl.abort(), 6000),
        r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(info.link), {
          signal: ctl.signal,
        });
      clearTimeout(t);
      if (!r.ok) return info;
      let j = await r.json(),
        p = placeFromCaption(j.title);
      return {
        ...info,
        caption: j.title || info.caption,
        author: j.author_name || '',
        thumb: /^https:\/\//.test(j.thumbnail_url || '') ? j.thumbnail_url : '',
        name: info.name || p.name,
        area: info.area || p.area,
      };
    } catch {
      return info;
    }
  }

  // ---------- view ----------
  const places = () => H.kind('place');
  const safe = (u) => (/^https:\/\//i.test(u || '') ? u : '');
  function stars(n) {
    return n
      ? `<span class="wl-stars" aria-label="${n} out of 5">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`
      : '';
  }
  function card(p) {
    let d = p.data,
      been = d.status === 'Been there';
    return `<article class="card wl-card ${picked === p.id ? 'picked' : ''}" id="wl-${esc(p.id)}">${safe(d.thumb) ? `<img class="wl-thumb" src="${esc(d.thumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : `<span class="wl-thumb wl-noimg" aria-hidden="true">${svgIcon('pin')}</span>`}<div class="wl-main"><button type="button" class="hh-body wl-name" data-hh-edit="${esc(p.id)}"><strong>${esc(d.name)}</strong><small>${[
      d.category,
      d.area,
    ]
      .filter(Boolean)
      .map((x) => `<span>${esc(x)}</span>`)
      .join(
        '',
      )}${d.source ? `<span class="wl-src">${esc(SOURCES[d.source] || 'Link')}${d.author ? ' · @' + esc(d.author) : ''}</span>` : ''}</small>${been ? stars(Number(d.rating) || 0) : ''}${d.notes ? `<em class="wl-note">${esc(d.notes)}</em>` : ''}</button><div class="wl-btns"><a class="wl-btn" href="${esc(mapsUrl(d))}" target="_blank" rel="noopener noreferrer">${svgIcon('pin')} Maps</a><a class="wl-btn" href="${esc(wazeUrl(d))}" target="_blank" rel="noopener noreferrer">Waze</a>${safe(d.link) && d.source !== 'maps' ? `<a class="wl-btn" href="${esc(d.link)}" target="_blank" rel="noopener noreferrer">${svgIcon('link')} ${esc(SOURCES[d.source] || 'Link')}</a>` : ''}${been ? '' : `<button type="button" class="wl-btn wl-been" data-wl-been="${esc(p.id)}">✓ Been</button>`}</div></div></article>`;
  }
  function wishlistView() {
    let all = places(),
      want = all.filter((p) => p.data.status !== 'Been there'),
      been = all.filter((p) => p.data.status === 'Been there'),
      list = (filter === 'Been there' ? been : want)
        .filter((p) => cat === 'All' || p.data.category === cat)
        .sort((a, b) =>
          filter === 'Been there'
            ? (Number(b.data.rating) || 0) - (Number(a.data.rating) || 0) ||
              String(b.data.visitedAt).localeCompare(String(a.data.visitedAt))
            : String(b.created_at || '').localeCompare(String(a.created_at || '')),
        ),
      pick = picked && all.find((p) => p.id === picked),
      chips = (arr, cur, attr) =>
        arr
          .map(
            ([v, l]) =>
              `<button type="button" class="${cur === v ? 'on' : ''}" data-${attr}="${esc(v)}" aria-pressed="${cur === v}">${l}</button>`,
          )
          .join('');
    return `<form class="hh-progress tint-pink wl-paste" data-wl-form><div><strong>Found a viral spot?</strong><small>Paste a TikTok, Instagram or Google Maps link, or just type the name.</small></div><label class="sr-only" for="wlPaste">Link or place name</label><div class="wl-pasterow"><input id="wlPaste" name="paste" type="text" inputmode="url" autocomplete="off" placeholder="Paste link or name" enterkeyhint="go"><button type="submit">Add</button></div><button type="button" class="quiet ds-small wl-clip" data-wl-clip>📋 Paste from clipboard</button></form><div class="ds-filters hh-filters" role="group" aria-label="Show">${chips(
      [
        ['Want to go', `Want to go <small>${want.length}</small>`],
        ['Been there', `Been there <small>${been.length}</small>`],
      ],
      filter,
      'wl-filter',
    )}</div><div class="ds-filters hh-filters" role="group" aria-label="Category">${chips(
      ['All', ...CATS].map((c) => [c, esc(c)]),
      cat,
      'wl-cat',
    )}</div>${filter === 'Want to go' && want.length > 1 ? `<button type="button" class="wl-pick" data-wl-pick>${svgIcon('dice')} Can't decide? Pick one for us</button>` : ''}${pick ? `<p class="wl-picked" role="status">🎲 Tonight: <strong>${esc(pick.data.name)}</strong>${pick.data.area ? ' · ' + esc(pick.data.area) : ''}</p>` : ''}<div class="wl-list">${
      list.map(card).join('') ||
      `<section class="card"><p class="empty">${filter === 'Been there' ? 'Places you mark as “Been” show here with your rating.' : 'Your list is empty. Paste a link above. On Android, once Little Steps is installed, you can also tap Share in TikTok, Instagram or Maps and choose Little Steps.'}</p></section>`
    }</div>`;
  }

  // ---------- sheet ----------
  H.register('place', {
    noun: 'place',
    fields(d) {
      let p = pending || {};
      d = { ...p, ...d, name: d.name || p.name, area: d.area || p.area };
      return `${safe(d.thumb) ? `<img class="wl-sheetthumb" src="${esc(d.thumb)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}${d.caption && !d.name ? `<p class="ls-note">From the post: “${esc(d.caption.slice(0, 160))}${d.caption.length > 160 ? '…' : ''}”</p>` : ''}${H.field('name', 'Place name', d.name, 'text', 'required maxlength="80" placeholder="e.g. Nasi Lemak Wanjo"')}${H.field('area', 'Area (optional)', d.area, 'text', 'maxlength="80" placeholder="e.g. Kampung Baru, KL"')}${H.radios(
        'category',
        'Type',
        CATS.map((x) => [x, x]),
        d.category || 'Makan',
      )}${H.radios(
        'status',
        'Status',
        [
          ['Want to go', 'Want to go'],
          ['Been there', 'Been there'],
        ],
        d.status || 'Want to go',
      )}<fieldset class="ds-choice wl-rate"><legend>Your rating (after visiting)</legend>${[
        1, 2, 3, 4, 5,
      ]
        .map(
          (n) =>
            `<label><input type="radio" name="rating" value="${n}" ${Number(d.rating) === n ? 'checked' : ''}><span aria-label="${n} star${n > 1 ? 's' : ''}">${'★'.repeat(n)}</span></label>`,
        )
        .join(
          '',
        )}</fieldset>${H.field('link', 'Link (TikTok, Instagram, Maps…)', d.link, 'url', 'maxlength="500" placeholder="https://"')}<label for="hh_photos">Your photos (optional)</label>${(d.files || []).length ? `<p class="ls-note">📎 ${d.files.length} photo${d.files.length > 1 ? 's' : ''} saved</p>` : ''}<input id="hh_photos" type="file" name="photos" multiple accept="image/jpeg,image/png,image/webp">`;
    },
    async read(get, old, fd) {
      let p = pending || {},
        link = get('link'),
        status = get('status') || 'Want to go';
      if (link && !/^https?:\/\//i.test(link)) throw Error('The link must start with https://');
      let files = [...(old.files || [])];
      for (let f of fd.getAll('photos').filter((x) => x.size)) {
        if (
          f.size > 15 * 1024 * 1024 ||
          !['image/jpeg', 'image/png', 'image/webp'].includes(f.type)
        )
          throw Error('Use JPEG, PNG or WebP photos under 15 MB.');
        let meta = { id: uid(), name: f.name, size: f.size, type: f.type };
        if (cloud) {
          meta.path = 'household/' + meta.id;
          check(
            await api.storage.from('family-private').upload(meta.path, f, { contentType: f.type }),
          );
        } else meta.local = await fileData(f);
        files.push(meta);
      }
      let changedLink = link !== (old.link || p.link || ''),
        src = link ? sourceOf(link) : '';
      let maps = src === 'maps' ? parseMaps(link) : {};
      pending = null;
      return {
        ...old,
        name: get('name'),
        area: get('area'),
        category: get('category') || 'Other',
        status,
        rating:
          status === 'Been there'
            ? Number(get('rating')) || 0
            : Number(get('rating')) || old.rating || 0,
        link,
        source: src,
        lat: maps.lat || (changedLink ? '' : old.lat || p.lat || ''),
        lng: maps.lng || (changedLink ? '' : old.lng || p.lng || ''),
        thumb: changedLink && !p.thumb ? '' : old.thumb || p.thumb || '',
        caption: old.caption || p.caption || '',
        author: changedLink && !p.author ? '' : old.author || p.author || '',
        notes: get('notes'),
        files,
        addedBy: old.addedBy || H.me(),
        visitedAt: status === 'Been there' ? old.visitedAt || date() : '',
      };
    },
  });
  H.tab({ name: 'Wishlist', count: () => 0, view: wishlistView });

  async function addFromPaste(text) {
    text = String(text || '').trim();
    if (!text) return toast('Paste a link or type a place name first.', null, true);
    let info = readPaste(text);
    let dup = info.link && places().find((p) => p.data.link === info.link);
    if (dup) {
      filter = dup.data.status === 'Been there' ? 'Been there' : 'Want to go';
      render();
      document.getElementById('wl-' + dup.id)?.scrollIntoView({ block: 'center' });
      return toast(`Already on your list: ${dup.data.name}`);
    }
    if (info.source === 'tiktok') toast('Reading the TikTok post…');
    pending = await enrich(info);
    H.openSheet('place');
    if (!pending.name) setTimeout(() => $('hh_name')?.focus(), 80);
    if (info.source === 'instagram' || (info.source === 'maps' && !info.name))
      $('hhError').textContent =
        info.source === 'instagram'
          ? 'Instagram does not share post details. Type the place name from the post.'
          : 'Short Maps links do not include the name. Type it in; the link still opens the right place.';
  }

  // ---------- Android share target: manifest sends ./?title=&text=&url= ----------
  let shared = null;
  {
    let q = new URLSearchParams(location.search);
    if (q.has('url') || q.has('text') || q.has('title')) {
      shared = [q.get('title'), q.get('text'), q.get('url')].filter(Boolean).join('\n');
      history.replaceState(null, '', location.pathname);
    }
  }
  const prevRender = familyRender;
  familyRender = function (v, html) {
    let out = prevRender(v, html);
    // Tab bars (Household, child pages) overflow a phone screen: bring the open tab into view.
    if (authorized)
      setTimeout(() => {
        let b = document.querySelector('#content .ds-tabs button.on'),
          bar = b?.parentElement;
        if (bar) bar.scrollLeft = b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2;
      }, 0);
    if (shared && authorized && !H.missing) {
      let s = shared;
      shared = null;
      H.tabName = 'Wishlist';
      if (v !== 'Household')
        setTimeout(() => {
          view = 'Household';
          render();
          addFromPaste(s);
        }, 0);
      else setTimeout(() => addFromPaste(s), 0);
    }
    return out;
  };

  // ---------- events ----------
  document.addEventListener('submit', (e) => {
    if (!e.target.matches('[data-wl-form]')) return;
    e.preventDefault();
    addFromPaste(e.target.elements.paste.value).catch((err) => toast(friendly(err), null, true));
  });
  document.addEventListener('click', async (e) => {
    let el = e.target.closest(
      '[data-wl-filter],[data-wl-cat],[data-wl-pick],[data-wl-been],[data-wl-clip]',
    );
    if (!el || !authorized) return;
    let ds = el.dataset;
    try {
      if (ds.wlFilter) {
        filter = ds.wlFilter;
        picked = '';
        return render();
      }
      if (ds.wlCat) {
        cat = ds.wlCat;
        picked = '';
        return render();
      }
      if ('wlPick' in ds) {
        let pool = places().filter(
            (p) => p.data.status !== 'Been there' && (cat === 'All' || p.data.category === cat),
          ),
          others = pool.filter((p) => p.id !== picked);
        let p = (others.length ? others : pool)[
          Math.floor(Math.random() * (others.length || pool.length))
        ];
        if (!p) return;
        picked = p.id;
        render();
        return document
          .getElementById('wl-' + p.id)
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      if (ds.wlBeen) {
        pending = null;
        H.openSheet('', ds.wlBeen);
        let f = $('hhForm').elements;
        f.status.value = 'Been there';
        setTimeout(
          () => $('hhFields').querySelector('.wl-rate')?.scrollIntoView({ block: 'center' }),
          80,
        );
        return;
      }
      if ('wlClip' in ds) {
        let t = '';
        try {
          t = await navigator.clipboard.readText();
        } catch {
          return toast('Long-press the box and choose Paste.', null, true);
        }
        $('wlPaste').value = t;
        return addFromPaste(t);
      }
    } catch (err) {
      toast(friendly(err), null, true);
    }
  });
  $('hhModal').addEventListener('close', () => (pending = null));

  window.LittleStepsWishlistTest = {
    extractUrl,
    sourceOf,
    parseMaps,
    placeFromCaption,
    readPaste,
    mapsUrl,
    wazeUrl,
  };
})();
