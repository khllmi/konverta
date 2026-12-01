/* Konverta — antarmuka: beranda, ruang kerja alat, perutean hash */
'use strict';
{
  const app = $('#app');
  const BASE_TITLE = 'Konverta — Alat PDF, Dokumen & Gambar di Browser';
  let cleanup = [];

  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem('konverta:' + k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('konverta:' + k, JSON.stringify(v)); } catch (e) { /* abaikan */ } }
  };

  /* ------------------------------ Beranda ------------------------------ */
  const HERO_ART = `
  <svg viewBox="0 0 440 340" role="img" aria-label="Ilustrasi berkas PDF, dokumen, dan gambar diproses di dalam jendela browser">
    <defs>
      <filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#000" flood-opacity=".14"/></filter>
      <linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    </defs>
    <g filter="url(#sh)">
      <rect x="20" y="22" width="400" height="296" rx="18" fill="var(--card)" stroke="var(--line)"/>
    </g>
    <path d="M20 40a18 18 0 0 1 18-18h364a18 18 0 0 1 18 18v20H20z" fill="var(--soft)"/>
    <circle cx="44" cy="41" r="5" fill="var(--c-pdf)"/><circle cx="62" cy="41" r="5" fill="var(--c-img)"/><circle cx="80" cy="41" r="5" fill="var(--c-doc)"/>
    <rect x="104" y="33" width="230" height="16" rx="8" fill="var(--card)"/>
    <g transform="translate(58 92) rotate(-9)" filter="url(#sh)">
      <rect width="104" height="134" rx="10" fill="#fff"/><rect width="104" height="30" rx="10" fill="var(--c-img)"/><rect y="20" width="104" height="10" fill="var(--c-img)"/>
      <path d="M14 112l26-30 18 18 14-12 20 24z" fill="#f3d48c"/><circle cx="72" cy="58" r="9" fill="#f3d48c"/>
      <text x="14" y="21" font-size="13" font-weight="800" fill="#fff" font-family="Plus Jakarta Sans, sans-serif">JPG</text>
    </g>
    <g transform="translate(92 104) rotate(3)" filter="url(#sh)">
      <rect width="104" height="134" rx="10" fill="#fff"/><rect width="104" height="30" rx="10" fill="var(--c-doc)"/><rect y="20" width="104" height="10" fill="var(--c-doc)"/>
      <g fill="#d5dcf3"><rect x="14" y="46" width="76" height="7" rx="3.5"/><rect x="14" y="62" width="62" height="7" rx="3.5"/><rect x="14" y="78" width="70" height="7" rx="3.5"/><rect x="14" y="94" width="48" height="7" rx="3.5"/></g>
      <text x="14" y="21" font-size="13" font-weight="800" fill="#fff" font-family="Plus Jakarta Sans, sans-serif">DOCX</text>
    </g>
    <path d="M216 176h44" stroke="var(--ink)" stroke-width="3" stroke-linecap="round" stroke-dasharray="2 9"/>
    <path d="M254 166l12 10-12 10" stroke="var(--ink)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <g transform="translate(282 92)" filter="url(#sh)">
      <rect width="116" height="150" rx="10" fill="#fff"/><rect width="116" height="32" rx="10" fill="var(--c-pdf)"/><rect y="22" width="116" height="10" fill="var(--c-pdf)"/>
      <text x="14" y="22" font-size="14" font-weight="800" fill="#fff" font-family="Plus Jakarta Sans, sans-serif">PDF</text>
      <g fill="#ecdcd9"><rect x="14" y="48" width="88" height="7" rx="3.5"/><rect x="14" y="64" width="70" height="7" rx="3.5"/><rect x="14" y="80" width="80" height="7" rx="3.5"/></g>
      <path d="M16 126c8-14 13-14 16-6s6 9 11 1 9-9 12-3 6 7 13 4" stroke="#1d3fbf" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      <rect x="14" y="136" width="58" height="1.5" fill="#bbb"/>
    </g>
    <g transform="translate(372 222)">
      <circle r="24" fill="var(--ink)"/>
      <path d="M-8 -1h16v12h-16zM-5 -1v-4a5 5 0 0 1 10 0v4" stroke="var(--bg)" stroke-width="2.4" fill="none" stroke-linejoin="round"/>
    </g>
    <rect x="58" y="272" width="300" height="10" rx="5" fill="var(--soft)"/>
    <rect x="58" y="272" width="214" height="10" rx="5" fill="var(--ink)"/>
    <text x="58" y="304" font-size="13" fill="var(--muted)" font-family="Plus Jakarta Sans, sans-serif">Diproses di perangkat ini · 0 byte diunggah</text>
  </svg>`;

  function renderHome(scrollCat) {
    document.title = BASE_TITLE;
    const cats = Object.entries(CATS).map(([k, c]) => {
      const cards = TOOLS.filter((t) => t.cat === k).map((t) => `
        <a class="card c-${t.cat}" href="#${t.id}" data-s="${esc((t.name + ' ' + t.desc).toLowerCase())}">
          <span class="ic">${icon(t.icon)}</span>
          <span class="card-t"><strong>${esc(t.name)}</strong><span>${esc(t.desc)}</span></span>
        </a>`).join('');
      return `<section class="cat" id="cat-${k}" aria-labelledby="h-${k}">
        <div class="cat-head"><h2 id="h-${k}"><span class="dot c-${k}"></span>${c.name}</h2><p>${c.blurb}</p></div>
        <div class="grid">${cards}</div>
      </section>`;
    }).join('');

    app.innerHTML = `
      <section class="hero">
        <div class="wrap hero-in">
          <div class="hero-txt">
            <h1>Semua alat PDF, dokumen, dan gambar — langsung di browser.</h1>
            <p class="lead">Gabung, pisah, kompres, tanda tangani, dan kunci PDF. Konversi Word dan foto. Gratis, tanpa daftar, dan file Anda tidak pernah meninggalkan perangkat.</p>
            <label class="search">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M20 20l-4-4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>
              <input id="q" type="search" placeholder="Cari alat, misalnya “gabung” atau “jpg”" aria-label="Cari alat" autocomplete="off">
            </label>
            <ul class="proof">
              <li>${icon('lock', 18)} Tanpa unggah ke server</li>
              <li>${icon('swap', 18)} ${TOOLS.length} alat gratis</li>
              <li>${icon('resize', 18)} Di HP maupun laptop</li>
            </ul>
          </div>
          <div class="hero-art">${HERO_ART}</div>
        </div>
      </section>
      <div class="wrap tools">${cats}<p class="empty" hidden>Tidak ada alat yang cocok dengan pencarian Anda.</p></div>
      <section class="how">
        <div class="wrap">
          <h2>Bagaimana file Anda tetap aman?</h2>
          <ol class="steps">
            <li><strong>Pilih alat dan file</strong><span>File dibaca langsung oleh browser dari perangkat Anda, bukan dikirim ke internet.</span></li>
            <li><strong>Diproses secara lokal</strong><span>Semua perhitungan dijalankan oleh JavaScript di tab ini. Server kami hanya mengirim kode aplikasinya.</span></li>
            <li><strong>Unduh hasilnya</strong><span>Hasil dibuat di memori perangkat, lalu hilang saat tab ditutup. Tidak ada salinan yang tersimpan.</span></li>
          </ol>
        </div>
      </section>`;

    const q = $('#q');
    const empty = $('.empty');
    q.addEventListener('input', () => {
      const v = q.value.trim().toLowerCase();
      let any = 0;
      $$('.cat').forEach((c) => {
        let n = 0;
        $$('.card', c).forEach((a) => { const hit = !v || a.dataset.s.includes(v); a.hidden = !hit; n += hit; });
        c.hidden = !n; any += n;
      });
      empty.hidden = !!any;
    });
    if (scrollCat) requestAnimationFrame(() => { const el = $('#cat-' + scrollCat); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    else window.scrollTo(0, 0);
  }

  /* ---------------------------- Ruang kerja ---------------------------- */
  function fieldHTML(f, v) {
    const id = 'opt-' + f.id;
    const hint = f.hint ? `<small>${esc(f.hint)}</small>` : '';
    switch (f.type) {
      case 'info': return `<p class="info" data-f="${f.id}">${esc(f.text)}</p>`;
      case 'select': return `<label class="fld" data-f="${f.id}"><span>${esc(f.label)}</span><select id="${id}">${f.options.map(([val, lab]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(lab)}</option>`).join('')}</select>${hint}</label>`;
      case 'range': return `<label class="fld" data-f="${f.id}"><span>${esc(f.label)} <output id="${id}-o">${esc(v)}${f.unit || ''}</output></span><input type="range" id="${id}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${esc(v)}">${hint}</label>`;
      case 'checkbox': return `<label class="chk" data-f="${f.id}"><input type="checkbox" id="${id}"${v ? ' checked' : ''}><span>${esc(f.label)}</span></label>`;
      default: {
        const extra = f.type === 'number' ? ` min="${f.min}" max="${f.max}" inputmode="numeric"` : '';
        return `<label class="fld" data-f="${f.id}"><span>${esc(f.label)}</span><input type="${f.type}" id="${id}" value="${esc(v)}"${f.placeholder ? ` placeholder="${esc(f.placeholder)}"` : ''}${extra}${f.type === 'password' ? ' autocomplete="new-password"' : ''}>${hint}</label>`;
      }
    }
  }

  function renderTool(t) {
    document.title = t.name + ' — Konverta';
    const fields = (t.fields || []).filter((f) => f.type !== 'info');
    const saved = store.get('opt:' + t.id) || {};
    const init = {};
    fields.forEach((f) => { init[f.id] = !f.noSave && f.id in saved ? saved[f.id] : f.value; });
    const acceptLabel = t.match === isPdf ? 'PDF' : t.match === isImg ? 'JPG, PNG, WEBP, GIF' : t.match === isDocx ? 'Word (.docx)' : 'TXT, MD, CSV';

    app.innerHTML = `
      <section class="tool c-${t.cat}">
        <div class="wrap">
          <a class="back" href="#${t.cat}">← Semua alat ${esc(CATS[t.cat].name)}</a>
          <div class="tool-head">
            <span class="ic lg">${icon(t.icon, 30)}</span>
            <div><h1 tabindex="-1">${esc(t.name)}</h1><p>${esc(t.desc)}</p></div>
          </div>
          <div class="work">
            <div class="main-col">
              <label class="drop" id="drop">
                <input type="file" id="file" class="sr" accept="${t.accept}"${t.multiple ? ' multiple' : ''}>
                <span class="drop-ic">${icon(t.icon, 28)}</span>
                <span class="drop-t"><strong>${t.multiple ? 'Pilih file' : 'Pilih file'}</strong> atau seret ke sini</span>
                <span class="muted">${acceptLabel}${t.multiple ? ' · bisa lebih dari satu' : ''}</span>
              </label>
              <ul class="files" id="files" aria-live="polite"></ul>
              <div id="custom" class="custom"></div>
            </div>
            <aside class="side">
              ${t.fields && t.fields.length ? `<div class="opts" id="opts"><h2>Pengaturan</h2>${t.fields.map((f) => fieldHTML(f, init[f.id])).join('')}</div>` : ''}
              <button class="run" id="run" type="button" disabled>${esc(t.name)}</button>
              <div class="prog" id="prog" hidden><div class="bar"><i></i></div><span></span></div>
              <div class="err" id="err" role="alert" hidden></div>
              <div class="results" id="results" hidden></div>
              <p class="priv">${icon('lock', 16)} File diproses di perangkat ini dan tidak pernah diunggah.</p>
            </aside>
          </div>
        </div>
      </section>`;

    let files = [];
    let urls = [];
    const st = {};
    const input = $('#file'), drop = $('#drop'), list = $('#files'), runBtn = $('#run');
    const prog = $('#prog'), errBox = $('#err'), results = $('#results');

    const getOpts = () => {
      const o = {};
      fields.forEach((f) => {
        const el = $('#opt-' + f.id);
        if (!el) return;
        o[f.id] = f.type === 'checkbox' ? el.checked : (f.type === 'number' || f.type === 'range') ? Number(el.value) : el.value;
      });
      return o;
    };
    st.opts = getOpts;
    st.fail = (e) => showErr(e.message || String(e));

    const syncFields = () => {
      const o = getOpts();
      (t.fields || []).forEach((f) => {
        const w = $(`[data-f="${f.id}"]`);
        if (w && f.show) w.hidden = !f.show(o);
        if (f.type === 'range') { const out = $('#opt-' + f.id + '-o'); if (out) out.textContent = o[f.id] + (f.unit || ''); }
      });
      const toSave = {};
      fields.forEach((f) => { if (!f.noSave) toSave[f.id] = o[f.id]; });
      store.set('opt:' + t.id, toSave);
      if (st.onOptChange) st.onOptChange();
    };
    const opts = $('#opts');
    if (opts) { opts.addEventListener('input', syncFields); opts.addEventListener('change', syncFields); }
    syncFields();

    if (t.setup) t.setup($('#custom'), st);

    function showErr(msg) { errBox.textContent = msg; errBox.hidden = !msg; }
    function setProgress(text, frac) {
      prog.hidden = false;
      $('span', prog).textContent = text;
      $('.bar i', prog).style.width = Math.round(Math.max(0.04, Math.min(1, frac || 0)) * 100) + '%';
    }
    function clearResults() {
      urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
      results.hidden = true; results.innerHTML = '';
    }
    cleanup.push(() => { clearResults(); list.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src)); });

    function renderFiles() {
      list.querySelectorAll('img').forEach((i) => URL.revokeObjectURL(i.src));
      list.innerHTML = files.map((f, i) => {
        const thumb = isImg(f) ? `<img src="${URL.createObjectURL(f)}" alt="">` : `<b>${esc((f.name.split('.').pop() || '').slice(0, 4).toUpperCase())}</b>`;
        const sort = t.sortable && files.length > 1 ? `
          <button type="button" class="ib" data-a="up" data-i="${i}" aria-label="Naikkan ${esc(f.name)}"${i === 0 ? ' disabled' : ''}>↑</button>
          <button type="button" class="ib" data-a="down" data-i="${i}" aria-label="Turunkan ${esc(f.name)}"${i === files.length - 1 ? ' disabled' : ''}>↓</button>` : '';
        return `<li>
          <span class="th">${thumb}</span>
          <span class="fn"><span>${t.sortable && files.length > 1 ? (i + 1) + '. ' : ''}${esc(f.name)}</span><small>${fmtSize(f.size)}</small></span>
          ${sort}
          <button type="button" class="ib" data-a="rm" data-i="${i}" aria-label="Hapus ${esc(f.name)}">✕</button>
        </li>`;
      }).join('');
      const min = t.min || 1;
      runBtn.disabled = files.length < min;
      runBtn.textContent = files.length && files.length < min ? `Tambahkan minimal ${min} file` : t.name;
      drop.classList.toggle('has', files.length > 0);
      $('.drop-t strong', drop).textContent = files.length && t.multiple ? 'Tambah file lagi' : files.length ? 'Ganti file' : 'Pilih file';
    }

    async function addFiles(fl) {
      showErr('');
      const arr = [...fl];
      const ok = arr.filter(t.match);
      if (ok.length < arr.length) showErr(`${arr.length - ok.length} file dilewati karena formatnya tidak sesuai (${acceptLabel}).`);
      if (!ok.length) return;
      files = t.multiple ? files.concat(ok) : [ok[0]];
      clearResults();
      renderFiles();
      if (t.onFiles) {
        try {
          if (t.libs) await need(...t.libs);
          await t.onFiles(files, $('#custom'), st);
        } catch (e) { showErr(e.message); }
      }
    }

    input.addEventListener('change', () => { addFiles(input.files); input.value = ''; });
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
    drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer && e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

    list.addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      const i = Number(b.dataset.i);
      if (b.dataset.a === 'rm') files.splice(i, 1);
      if (b.dataset.a === 'up' && i > 0) [files[i - 1], files[i]] = [files[i], files[i - 1]];
      if (b.dataset.a === 'down' && i < files.length - 1) [files[i + 1], files[i]] = [files[i], files[i + 1]];
      clearResults();
      renderFiles();
      if (t.onFiles && b.dataset.a === 'rm') { try { await t.onFiles(files, $('#custom'), st); } catch (er) { showErr(er.message); } }
    });

    runBtn.addEventListener('click', async () => {
      showErr(''); clearResults();
      runBtn.disabled = true;
      setProgress('Menyiapkan…', 0.02);
      const notes = [];
      const ctx = { progress: setProgress, note: (s) => notes.push(s), state: st, preview: '' };
      try {
        if (t.libs) { setProgress('Memuat modul…', 0.05); await need(...t.libs); }
        const out = await t.run(files, getOpts(), ctx);
        setProgress('Selesai', 1);
        await sleep(150);
        showResults(out, notes, ctx.preview);
      } catch (e) {
        console.error(e);
        showErr(e.message || 'Terjadi kesalahan saat memproses file.');
      } finally {
        prog.hidden = true;
        runBtn.disabled = files.length < (t.min || 1);
      }
    });

    function showResults(out, notes, preview) {
      const items = out.map((r) => {
        const u = URL.createObjectURL(r.blob); urls.push(u);
        return `<li><span class="fn"><span>${esc(r.name)}</span><small>${fmtSize(r.blob.size)}</small></span><a class="dl" href="${u}" download="${esc(r.name)}">Unduh</a></li>`;
      }).join('');
      results.innerHTML = `
        <div class="res-head"><span class="ok">✓</span><div><strong>Selesai</strong><small>${out.length} file siap diunduh</small></div></div>
        ${notes.map((n) => `<p class="note">${esc(n)}</p>`).join('')}
        ${out.length === 1 ? `<a class="run dl-main" href="${urls[0]}" download="${esc(out[0].name)}">Unduh ${esc(out[0].name)}</a>` : `<ul class="out">${items}</ul><button type="button" class="run" id="zip">Unduh semua (.zip)</button>`}
        ${preview ? `<details class="pv"><summary>Pratinjau teks</summary><button type="button" class="btn-s" id="copy">Salin</button><pre>${esc(preview)}</pre></details>` : ''}
        <button type="button" class="again" id="again">Mulai lagi dengan file lain</button>`;
      results.hidden = false;
      const zipBtn = $('#zip', results);
      if (zipBtn) zipBtn.addEventListener('click', async () => {
        zipBtn.disabled = true; zipBtn.textContent = 'Menyiapkan ZIP…';
        try {
          await need('jszip');
          const zip = new JSZip();
          const seen = {};
          out.forEach((r) => { let n = r.name; if (seen[n]) n = baseName(n) + '-' + (++seen[n]) + n.slice(baseName(n).length); else seen[n] = 1; zip.file(n, r.blob); });
          downloadBlob(await zip.generateAsync({ type: 'blob' }), t.id + '.zip');
        } catch (e) { showErr(e.message); }
        zipBtn.disabled = false; zipBtn.textContent = 'Unduh semua (.zip)';
      });
      const copy = $('#copy', results);
      if (copy) copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(preview); copy.textContent = 'Tersalin'; }
        catch (e) { copy.textContent = 'Gagal menyalin'; }
      });
      $('#again', results).addEventListener('click', async () => {
        files = []; clearResults(); renderFiles();
        if (t.onFiles) await t.onFiles([], $('#custom'), st);
        drop.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    window.scrollTo(0, 0);
    $('h1', app).focus({ preventScroll: true });
    renderFiles();
  }

  /* ------------------------------ Perutean ------------------------------ */
  function route() {
    cleanup.forEach((fn) => { try { fn(); } catch (e) { /* abaikan */ } });
    cleanup = [];
    const h = decodeURIComponent(location.hash.slice(1));
    const tool = TOOLS.find((t) => t.id === h);
    $$('.nav a').forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + (tool ? tool.cat : h)));
    if (tool) renderTool(tool);
    else renderHome(CATS[h] ? h : null);
  }
  window.addEventListener('hashchange', route);
  route();
}
