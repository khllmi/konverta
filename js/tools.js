/* Konverta — daftar alat dan logika pemrosesannya.
 * Setiap alat: { id, cat, icon, name, desc, accept, match, multiple, min, sortable, libs, fields, setup, onFiles, run }
 * run(files, opts, ctx) mengembalikan array { name, blob }.
 */
'use strict';

const CATS = {
  pdf: { name: 'PDF', blurb: 'Gabung, pisah, kompres, tanda tangani, dan amankan PDF.' },
  doc: { name: 'Dokumen', blurb: 'Ubah Word dan teks menjadi PDF, atau sebaliknya.' },
  img: { name: 'Gambar', blurb: 'Konversi format, ubah ukuran, dan kompres foto.' }
};

const ICONS = {
  merge: 'M3 5h7v14H3zM14 5h7v14h-7zM10 12h4',
  split: 'M5 3h14v7H5zM5 14h14v7H5zM2 12h3M19 12h3',
  trash: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  rotate: 'M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5',
  compress: 'M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5',
  sign: 'M3 16c2.5-5.5 4.5-6 5.5-3s2 4 4 .5 3-4 4-1 2 3.5 4.5 2M3 20.5h18',
  lock: 'M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3M12 15v2.5',
  drop: 'M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z',
  hash: 'M4 9h16M4 15h16M10 3 8 21M16 3l-2 18',
  image: 'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9.5h.01',
  topdf: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4',
  text: 'M5 5h14M12 5v14M9 19h6',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 15h7M9 18h4',
  resize: 'M4 14v6h6M20 10V4h-6M4 20l7-7M20 4l-7 7',
  swap: 'M4 8h14l-3-3M20 16H6l3 3',
  code: 'M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14'
};
const icon = (k, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${ICONS[k]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const ACC = {
  pdf: 'application/pdf,.pdf',
  img: 'image/*',
  docx: '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  text: '.txt,.md,.csv,.log,.json,text/plain'
};

const PAGE_SIZES = { a4: [595.28, 841.89], letter: [612, 792], f4: [609.45, 935.43] };

/* ---------- Tanda tangan: kanvas & pemangkasan ---------- */
function trimCanvas(c) {
  const ctx = c.getContext('2d');
  const w = c.width, h = c.height;
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (d[(y * w + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  if (x1 < 0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad);
  const o = document.createElement('canvas');
  o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
function whiteToAlpha(c) {
  const ctx = c.getContext('2d');
  const im = ctx.getImageData(0, 0, c.width, c.height);
  const d = im.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    if (lum > 225) d[i + 3] = 0;
    else if (lum > 180) d[i + 3] = Math.round(d[i + 3] * (225 - lum) / 45);
  }
  ctx.putImageData(im, 0, 0);
  return c;
}

/* ---------- Bantuan gambar ---------- */
async function encodeImage(img, w, h, fmt, q) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (fmt === 'jpg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  // Perkecil bertahap agar hasil tetap tajam
  let src = img, sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
  while (sw / 2 > c.width && sh / 2 > c.height) {
    const t = document.createElement('canvas');
    t.width = Math.round(sw / 2); t.height = Math.round(sh / 2);
    t.getContext('2d').drawImage(src, 0, 0, t.width, t.height);
    src = t; sw = t.width; sh = t.height;
  }
  ctx.drawImage(src, 0, 0, c.width, c.height);
  const blob = await canvasBlob(c, MIME[fmt], fmt === 'png' ? undefined : q);
  return blob;
}
const extFor = (blob, wanted) => EXT[blob.type] || wanted;

/* ---------- Ringkasan ukuran ---------- */
function sizeNote(before, after) {
  const pct = Math.round((1 - after / before) * 100);
  return pct > 0
    ? `Ukuran turun dari ${fmtSize(before)} menjadi ${fmtSize(after)} (hemat ${pct}%).`
    : `Ukuran hasil ${fmtSize(after)} dari semula ${fmtSize(before)}.`;
}

/* =================================================================== */
const TOOLS = [
  /* ----------------------------- PDF ----------------------------- */
  {
    id: 'gabung-pdf', cat: 'pdf', icon: 'merge', name: 'Gabung PDF',
    desc: 'Satukan beberapa PDF menjadi satu file, dengan urutan yang Anda atur.',
    accept: ACC.pdf, match: isPdf, multiple: true, min: 2, sortable: true, libs: ['pdflib'],
    async run(files, o, ctx) {
      const out = await PDFLib.PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        ctx.progress('Menggabungkan ' + files[i].name, i / files.length);
        const src = await loadPdf(files[i]);
        const pages = await out.copyPages(src, src.getPageIndices());
        pages.forEach((p) => out.addPage(p));
      }
      ctx.note(`${files.length} file digabung menjadi ${out.getPageCount()} halaman.`);
      return [pdfOut(await out.save(), 'gabungan.pdf')];
    }
  },
  {
    id: 'pisah-pdf', cat: 'pdf', icon: 'split', name: 'Pisah PDF',
    desc: 'Pecah PDF per rentang halaman, per halaman, atau ambil halaman tertentu.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [
      { id: 'mode', type: 'select', label: 'Cara memisah', value: 'rentang', options: [
        ['rentang', 'Satu file per rentang'], ['setiap', 'Setiap halaman jadi file sendiri'], ['ambil', 'Ambil halaman terpilih jadi satu file']] },
      { id: 'pages', type: 'text', label: 'Halaman', value: '1-2, 3-', placeholder: '1-3, 5, 8-',
        hint: 'Pisahkan dengan koma. "8-" berarti halaman 8 sampai akhir.', show: (o) => o.mode !== 'setiap' }
    ],
    async run([f], o, ctx) {
      const src = await loadPdf(f);
      const total = src.getPageCount();
      let groups;
      if (o.mode === 'setiap') groups = Array.from({ length: total }, (_, i) => [i + 1, i + 1]);
      else if (o.mode === 'rentang') groups = parseRanges(o.pages, total);
      else groups = [pagesFromRanges(parseRanges(o.pages, total))];
      const res = [];
      for (let g = 0; g < groups.length; g++) {
        ctx.progress(`Membuat file ${g + 1} dari ${groups.length}`, g / groups.length);
        const list = o.mode === 'ambil' ? groups[g] : pagesFromRanges([groups[g]]);
        const doc = await PDFLib.PDFDocument.create();
        const pages = await doc.copyPages(src, list.map((n) => n - 1));
        pages.forEach((p) => doc.addPage(p));
        const label = o.mode === 'ambil' ? 'terpilih' : list.length === 1 ? 'hal-' + list[0] : `hal-${list[0]}-${list[list.length - 1]}`;
        res.push(pdfOut(await doc.save(), `${baseName(f.name)}-${label}.pdf`));
      }
      return res;
    }
  },
  {
    id: 'hapus-halaman', cat: 'pdf', icon: 'trash', name: 'Hapus Halaman',
    desc: 'Buang halaman yang tidak diperlukan dari sebuah PDF.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [{ id: 'pages', type: 'text', label: 'Halaman yang dihapus', value: '', placeholder: '2, 5-7', hint: 'Contoh: 2, 5-7' }],
    async run([f], o, ctx) {
      const src = await loadPdf(f);
      const total = src.getPageCount();
      const drop = new Set(pagesFromRanges(parseRanges(o.pages, total)));
      const keep = [];
      for (let i = 1; i <= total; i++) if (!drop.has(i)) keep.push(i - 1);
      if (!keep.length) throw new Error('Semua halaman akan terhapus. Sisakan minimal satu halaman.');
      const doc = await PDFLib.PDFDocument.create();
      (await doc.copyPages(src, keep)).forEach((p) => doc.addPage(p));
      ctx.note(`${drop.size} halaman dihapus, tersisa ${keep.length} halaman.`);
      return [pdfOut(await doc.save(), baseName(f.name) + '-diedit.pdf')];
    }
  },
  {
    id: 'putar-pdf', cat: 'pdf', icon: 'rotate', name: 'Putar PDF',
    desc: 'Putar semua atau sebagian halaman 90°, 180°, atau 270°.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [
      { id: 'angle', type: 'select', label: 'Putar', value: '90', options: [['90', '90° searah jarum jam'], ['180', '180°'], ['270', '90° berlawanan jarum jam']] },
      { id: 'pages', type: 'text', label: 'Halaman (kosongkan untuk semua)', value: '', placeholder: 'semua halaman' }
    ],
    async run([f], o) {
      const doc = await loadPdf(f);
      const total = doc.getPageCount();
      const list = o.pages.trim() ? pagesFromRanges(parseRanges(o.pages, total)) : Array.from({ length: total }, (_, i) => i + 1);
      list.forEach((n) => {
        const p = doc.getPage(n - 1);
        p.setRotation(PDFLib.degrees((p.getRotation().angle + Number(o.angle)) % 360));
      });
      return [pdfOut(await doc.save(), baseName(f.name) + '-diputar.pdf')];
    }
  },
  {
    id: 'kompres-pdf', cat: 'pdf', icon: 'compress', name: 'Kompres PDF',
    desc: 'Perkecil ukuran PDF hasil pindaian atau yang penuh gambar.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib', 'pdfjs'],
    fields: [
      { id: 'level', type: 'select', label: 'Tingkat kompresi', value: 'sedang', options: [
        ['ringan', 'Ringan — kualitas tinggi'], ['sedang', 'Sedang — seimbang'], ['kuat', 'Kuat — ukuran terkecil']] },
      { id: 'info', type: 'info', text: 'Setiap halaman diubah menjadi gambar terkompresi, sehingga teks tidak lagi bisa diseleksi. Cocok untuk dokumen pindaian.' }
    ],
    async run([f], o, ctx) {
      const L = { ringan: [1.7, 0.8], sedang: [1.3, 0.62], kuat: [1.0, 0.45] }[o.level];
      const pdf = await pdfjsDoc(f);
      const out = await PDFLib.PDFDocument.create();
      for (let i = 1; i <= pdf.numPages; i++) {
        ctx.progress(`Mengompres halaman ${i} dari ${pdf.numPages}`, (i - 1) / pdf.numPages);
        const r = await renderPage(pdf, i, L[0]);
        const b = await canvasBlob(r.canvas, 'image/jpeg', L[1]);
        const img = await out.embedJpg(await b.arrayBuffer());
        out.addPage([r.w, r.h]).drawImage(img, { x: 0, y: 0, width: r.w, height: r.h });
        r.canvas.width = r.canvas.height = 0;
      }
      const bytes = await out.save();
      if (bytes.length >= f.size) {
        ctx.note('PDF ini sudah ringkas; hasil kompresi tidak lebih kecil, jadi file asli dikembalikan.');
        return [{ name: f.name, blob: f }];
      }
      ctx.note(sizeNote(f.size, bytes.length));
      return [pdfOut(bytes, baseName(f.name) + '-kompres.pdf')];
    }
  },
  {
    id: 'tanda-tangan-pdf', cat: 'pdf', icon: 'sign', name: 'Tanda Tangan PDF',
    desc: 'Gambar atau unggah tanda tangan, lalu letakkan di halaman mana pun.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib', 'pdfjs'],
    fields: [
      { id: 'width', type: 'range', label: 'Lebar tanda tangan', value: 28, min: 8, max: 70, step: 1, unit: '%' },
      { id: 'all', type: 'checkbox', label: 'Terapkan di semua halaman pada posisi yang sama', value: false }
    ],
    setup(el, st) {
      st.rx = 0.72; st.ry = 0.86; st.page = 1; st.sig = null;
      el.innerHTML = `
        <div class="sig">
          <div class="seg" role="tablist">
            <button type="button" class="on" data-m="draw">Gambar</button>
            <button type="button" data-m="upload">Unggah gambar</button>
          </div>
          <div class="sig-draw">
            <canvas class="pad" aria-label="Area menggambar tanda tangan"></canvas>
            <div class="pad-bar">
              <span class="muted">Tanda tangani di area ini dengan mouse atau jari.</span>
              <span class="inks">
                <button type="button" class="ink on" data-c="#111111" aria-label="Tinta hitam"></button>
                <button type="button" class="ink" data-c="#1d3fbf" aria-label="Tinta biru"></button>
                <button type="button" class="btn-s" data-act="clear">Hapus</button>
              </span>
            </div>
          </div>
          <div class="sig-up" hidden>
            <label class="fld"><span>Gambar tanda tangan (PNG/JPG)</span><input type="file" accept="image/*" class="sig-file"></label>
            <label class="chk"><input type="checkbox" class="sig-white" checked><span>Hapus latar putih</span></label>
            <div class="sig-prev"></div>
          </div>
        </div>
        <div class="place" hidden>
          <div class="place-head">
            <strong>Letakkan tanda tangan</strong>
            <label class="pg">Halaman <input type="number" min="1" value="1" class="pg-n" inputmode="numeric"> <span class="pg-t"></span></label>
          </div>
          <p class="muted">Klik pada pratinjau untuk memindahkan posisi.</p>
          <div class="stage"><canvas class="stage-c"></canvas><img class="stage-sig" alt="" hidden></div>
        </div>`;

      const pad = $('.pad', el), pctx = pad.getContext('2d');
      let color = '#111111', drawing = false, last = null;
      const sizePad = () => {
        const r = pad.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
        pad.width = Math.round(r.width * dpr); pad.height = Math.round(r.height * dpr);
        pctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pctx.lineWidth = 2.6; pctx.lineCap = 'round'; pctx.lineJoin = 'round';
      };
      requestAnimationFrame(sizePad);
      const pt = (e) => { const r = pad.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
      const commit = () => {
        const t = trimCanvas(pad);
        st.sig = t ? t.toDataURL('image/png') : null;
        st.updateSig();
      };
      pad.addEventListener('pointerdown', (e) => {
        drawing = true; pad.setPointerCapture(e.pointerId); last = pt(e);
        pctx.fillStyle = pctx.strokeStyle = color;
        pctx.beginPath(); pctx.arc(last.x, last.y, 1.3, 0, Math.PI * 2); pctx.fill();
      });
      pad.addEventListener('pointermove', (e) => {
        if (!drawing) return;
        const p = pt(e);
        pctx.beginPath(); pctx.moveTo(last.x, last.y); pctx.lineTo(p.x, p.y); pctx.stroke();
        last = p;
      });
      const end = () => { if (drawing) { drawing = false; commit(); } };
      pad.addEventListener('pointerup', end);
      pad.addEventListener('pointercancel', end);

      el.addEventListener('click', (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.act === 'clear') { sizePad(); st.sig = null; st.updateSig(); }
        if (b.dataset.c) {
          color = b.dataset.c;
          $$('.ink', el).forEach((x) => x.classList.toggle('on', x === b));
        }
        if (b.dataset.m) {
          $$('.seg button', el).forEach((x) => x.classList.toggle('on', x === b));
          $('.sig-draw', el).hidden = b.dataset.m !== 'draw';
          $('.sig-up', el).hidden = b.dataset.m !== 'upload';
          if (b.dataset.m === 'draw') { requestAnimationFrame(() => { sizePad(); commit(); }); }
          else st.applyUpload();
        }
      });

      st.applyUpload = async () => {
        const file = $('.sig-file', el).files[0];
        if (!file) { st.sig = null; st.updateSig(); return; }
        const img = await loadImage(file);
        const c = document.createElement('canvas');
        const k = Math.min(1, 1200 / img.naturalWidth);
        c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        if ($('.sig-white', el).checked) whiteToAlpha(c);
        const t = trimCanvas(c) || c;
        st.sig = t.toDataURL('image/png');
        $('.sig-prev', el).innerHTML = `<img src="${st.sig}" alt="Pratinjau tanda tangan">`;
        st.updateSig();
      };
      $('.sig-file', el).addEventListener('change', () => st.applyUpload().catch((e) => st.fail(e)));
      $('.sig-white', el).addEventListener('change', () => st.applyUpload().catch((e) => st.fail(e)));

      const stage = $('.stage', el), simg = $('.stage-sig', el);
      st.updateSig = () => {
        simg.hidden = !st.sig;
        if (st.sig) simg.src = st.sig;
        simg.style.left = st.rx * 100 + '%';
        simg.style.top = st.ry * 100 + '%';
        simg.style.width = (st.opts().width || 28) + '%';
      };
      stage.addEventListener('click', (e) => {
        const r = stage.getBoundingClientRect();
        st.rx = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        st.ry = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        st.updateSig();
      });
      $('.pg-n', el).addEventListener('change', (e) => {
        const n = Math.min(st.total || 1, Math.max(1, Number(e.target.value) || 1));
        e.target.value = n; st.page = n; st.renderPreview();
      });
      st.renderPreview = async () => {
        if (!st.pdf) return;
        const r = await renderPage(st.pdf, st.page, Math.min(2, 900 / st.pageW));
        const c = $('.stage-c', el);
        c.width = r.canvas.width; c.height = r.canvas.height;
        c.getContext('2d').drawImage(r.canvas, 0, 0);
        stage.style.aspectRatio = r.w + ' / ' + r.h;
        st.updateSig();
      };
      st.onOptChange = () => st.updateSig();
    },
    async onFiles(files, el, st) {
      const place = $('.place', el);
      st.pdf = null;
      if (!files.length) { place.hidden = true; return; }
      st.pdf = await pdfjsDoc(files[0]);
      st.total = st.pdf.numPages;
      const p1 = await st.pdf.getPage(1);
      st.pageW = p1.getViewport({ scale: 1 }).width;
      st.page = 1;
      $('.pg-n', el).value = 1; $('.pg-n', el).max = st.total;
      $('.pg-t', el).textContent = 'dari ' + st.total;
      place.hidden = false;
      await st.renderPreview();
    },
    async run([f], o, ctx) {
      const st = ctx.state;
      if (!st.sig) throw new Error('Buat atau unggah tanda tangan terlebih dahulu.');
      const doc = await loadPdf(f);
      const png = await (await fetch(st.sig)).arrayBuffer();
      const img = await doc.embedPng(png);
      const pages = o.all ? doc.getPages() : [doc.getPage(st.page - 1)];
      pages.forEach((page) => {
        const { width: W, height: H } = page.getSize();
        const mb = page.getMediaBox();
        const sw = (o.width / 100) * W;
        const sh = sw * (img.height / img.width);
        page.drawImage(img, { x: mb.x + st.rx * W - sw / 2, y: mb.y + H - st.ry * H - sh / 2, width: sw, height: sh });
      });
      return [pdfOut(await doc.save(), baseName(f.name) + '-ditandatangani.pdf')];
    }
  },
  {
    id: 'kunci-pdf', cat: 'pdf', icon: 'lock', name: 'Kunci PDF',
    desc: 'Lindungi PDF dengan kata sandi agar hanya orang tertentu yang bisa membukanya.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [
      { id: 'pw', type: 'password', label: 'Kata sandi', value: '', placeholder: 'Minimal 4 karakter', noSave: true },
      { id: 'pw2', type: 'password', label: 'Ulangi kata sandi', value: '', noSave: true },
      { id: 'noprint', type: 'checkbox', label: 'Larang menyalin teks dan mengubah isi', value: true }
    ],
    async run([f], o, ctx) {
      if (o.pw.length < 4) throw new Error('Kata sandi minimal 4 karakter.');
      if (o.pw !== o.pw2) throw new Error('Kedua kata sandi tidak sama.');
      ctx.progress('Memuat modul enkripsi', 0.1);
      const Enc = await loadEncryptor();
      if (Enc) {
        try {
          const doc = await loadPdf(f, Enc);
          if (typeof doc.encrypt === 'function') {
            ctx.progress('Mengenkripsi', 0.5);
            doc.encrypt({
              userPassword: o.pw,
              ownerPassword: o.pw,
              permissions: {
                printing: 'highResolution', modifying: !o.noprint, copying: !o.noprint,
                annotating: true, fillingForms: true, contentAccessibility: true, documentAssembly: !o.noprint
              }
            });
            const bytes = await doc.save();
            ctx.note('PDF terkunci. Simpan kata sandi Anda — kata sandi tidak bisa dipulihkan.');
            return [pdfOut(bytes, baseName(f.name) + '-terkunci.pdf')];
          }
        } catch (e) {
          if (/sandi|terenkripsi/.test(e.message)) throw e;
        }
      }
      // Cadangan: render halaman lalu buat PDF terenkripsi dengan jsPDF
      await need('pdfjs', 'jspdf');
      const pdf = await pdfjsDoc(f);
      let jdoc;
      for (let i = 1; i <= pdf.numPages; i++) {
        ctx.progress(`Menyiapkan halaman ${i} dari ${pdf.numPages}`, i / pdf.numPages);
        const r = await renderPage(pdf, i, 2);
        const fmt = [r.w, r.h], ori = r.w > r.h ? 'l' : 'p';
        if (!jdoc) {
          jdoc = new jspdf.jsPDF({ unit: 'pt', format: fmt, orientation: ori, compress: true,
            encryption: { userPassword: o.pw, ownerPassword: o.pw, userPermissions: o.noprint ? ['print'] : ['print', 'modify', 'copy', 'annot-forms'] } });
        } else jdoc.addPage(fmt, ori);
        jdoc.addImage(r.canvas.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, r.w, r.h);
      }
      ctx.note('PDF terkunci (mode cadangan: halaman disimpan sebagai gambar). Simpan kata sandi Anda.');
      return [{ name: baseName(f.name) + '-terkunci.pdf', blob: jdoc.output('blob') }];
    }
  },
  {
    id: 'watermark-pdf', cat: 'pdf', icon: 'drop', name: 'Watermark PDF',
    desc: 'Tambahkan teks seperti "RAHASIA" atau "DRAF" di setiap halaman.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [
      { id: 'text', type: 'text', label: 'Teks watermark', value: 'RAHASIA' },
      { id: 'size', type: 'number', label: 'Ukuran huruf', value: 60, min: 8, max: 200 },
      { id: 'opacity', type: 'range', label: 'Transparansi', value: 20, min: 5, max: 100, step: 5, unit: '%' },
      { id: 'angle', type: 'select', label: 'Kemiringan', value: '45', options: [['45', 'Diagonal naik'], ['0', 'Datar'], ['-45', 'Diagonal turun']] },
      { id: 'layout', type: 'select', label: 'Tata letak', value: 'tengah', options: [['tengah', 'Satu di tengah'], ['ubin', 'Berulang memenuhi halaman']] },
      { id: 'color', type: 'color', label: 'Warna', value: '#d4382c' }
    ],
    async run([f], o) {
      if (!o.text.trim()) throw new Error('Isi teks watermark.');
      const doc = await loadPdf(f);
      const font = await doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
      let tw;
      try { tw = font.widthOfTextAtSize(o.text, o.size); }
      catch (e) { throw new Error('Teks mengandung karakter yang tidak didukung. Gunakan huruf Latin, angka, dan tanda baca umum.'); }
      const a = (Number(o.angle) * Math.PI) / 180, cos = Math.cos(a), sin = Math.sin(a);
      const [r, g, b] = hexToRgb(o.color);
      const draw = (page, cx, cy) => page.drawText(o.text, {
        x: cx - (tw / 2) * cos + o.size * 0.35 * sin,
        y: cy - (tw / 2) * sin - o.size * 0.35 * cos,
        size: o.size, font, color: PDFLib.rgb(r, g, b), opacity: o.opacity / 100,
        rotate: PDFLib.degrees(Number(o.angle))
      });
      doc.getPages().forEach((page) => {
        const { width: W, height: H } = page.getSize();
        if (o.layout === 'tengah') draw(page, W / 2, H / 2);
        else {
          const sx = tw * Math.abs(cos) + o.size * 3, sy = tw * Math.abs(sin) + o.size * 3;
          for (let y = sy / 2; y < H + sy / 2; y += sy) for (let x = sx / 2; x < W + sx / 2; x += sx) draw(page, x, y);
        }
      });
      return [pdfOut(await doc.save(), baseName(f.name) + '-watermark.pdf')];
    }
  },
  {
    id: 'nomor-halaman', cat: 'pdf', icon: 'hash', name: 'Nomor Halaman',
    desc: 'Beri nomor halaman otomatis dengan posisi dan format pilihan Anda.',
    accept: ACC.pdf, match: isPdf, libs: ['pdflib'],
    fields: [
      { id: 'pos', type: 'select', label: 'Posisi', value: 'bc', options: [['bc', 'Bawah tengah'], ['br', 'Bawah kanan'], ['bl', 'Bawah kiri'], ['tc', 'Atas tengah'], ['tr', 'Atas kanan']] },
      { id: 'fmt', type: 'select', label: 'Format', value: '{n}', options: [['{n}', '1'], ['Halaman {n}', 'Halaman 1'], ['Halaman {n} dari {t}', 'Halaman 1 dari 10'], ['{n} / {t}', '1 / 10'], ['- {n} -', '- 1 -']] },
      { id: 'start', type: 'number', label: 'Mulai dari angka', value: 1, min: 0, max: 9999 },
      { id: 'size', type: 'number', label: 'Ukuran huruf', value: 11, min: 6, max: 36 },
      { id: 'skip', type: 'checkbox', label: 'Lewati halaman pertama (sampul)', value: false }
    ],
    async run([f], o) {
      const doc = await loadPdf(f);
      const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
      const pages = doc.getPages();
      const counted = o.skip ? pages.length - 1 : pages.length;
      pages.forEach((page, i) => {
        if (o.skip && i === 0) return;
        const idx = o.skip ? i - 1 : i;
        const txt = o.fmt.replace('{n}', o.start + idx).replace('{t}', o.start + counted - 1);
        const { width: W, height: H } = page.getSize();
        const mb = page.getMediaBox();
        const tw = font.widthOfTextAtSize(txt, o.size);
        const m = 36;
        const x = o.pos[1] === 'c' ? (W - tw) / 2 : o.pos[1] === 'r' ? W - m - tw : m;
        const y = o.pos[0] === 'b' ? 24 : H - 24 - o.size;
        page.drawText(txt, { x: mb.x + x, y: mb.y + y, size: o.size, font, color: PDFLib.rgb(0.2, 0.2, 0.2) });
      });
      return [pdfOut(await doc.save(), baseName(f.name) + '-bernomor.pdf')];
    }
  },
  {
    id: 'pdf-ke-gambar', cat: 'pdf', icon: 'image', name: 'PDF ke JPG/PNG',
    desc: 'Ubah setiap halaman PDF menjadi gambar berkualitas tinggi.',
    accept: ACC.pdf, match: isPdf, libs: ['pdfjs'],
    fields: [
      { id: 'fmt', type: 'select', label: 'Format', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG']] },
      { id: 'scale', type: 'select', label: 'Resolusi', value: '2', options: [['1', 'Standar (72 dpi)'], ['2', 'Tinggi (144 dpi)'], ['3', 'Sangat tinggi (216 dpi)']] },
      { id: 'pages', type: 'text', label: 'Halaman (kosongkan untuk semua)', value: '', placeholder: 'semua halaman' }
    ],
    async run([f], o, ctx) {
      const pdf = await pdfjsDoc(f);
      const list = o.pages.trim() ? pagesFromRanges(parseRanges(o.pages, pdf.numPages)) : Array.from({ length: pdf.numPages }, (_, i) => i + 1);
      const res = [];
      for (let k = 0; k < list.length; k++) {
        ctx.progress(`Merender halaman ${list[k]}`, k / list.length);
        const r = await renderPage(pdf, list[k], Number(o.scale));
        const blob = await canvasBlob(r.canvas, MIME[o.fmt], 0.92);
        res.push({ name: `${baseName(f.name)}-hal-${list[k]}.${o.fmt}`, blob });
        r.canvas.width = r.canvas.height = 0;
      }
      return res;
    }
  },
  {
    id: 'gambar-ke-pdf', cat: 'pdf', icon: 'topdf', name: 'Gambar ke PDF',
    desc: 'Susun foto atau hasil pindaian menjadi satu dokumen PDF.',
    accept: ACC.img, match: isImg, multiple: true, sortable: true, libs: ['pdflib'],
    fields: [
      { id: 'size', type: 'select', label: 'Ukuran kertas', value: 'a4', options: [['a4', 'A4'], ['f4', 'F4 / Folio'], ['letter', 'Letter'], ['fit', 'Sesuai ukuran gambar']] },
      { id: 'ori', type: 'select', label: 'Orientasi', value: 'auto', options: [['auto', 'Otomatis'], ['p', 'Potret'], ['l', 'Lanskap']], show: (o) => o.size !== 'fit' },
      { id: 'margin', type: 'select', label: 'Margin', value: '20', options: [['0', 'Tanpa margin'], ['20', 'Kecil'], ['40', 'Besar']] }
    ],
    async run(files, o, ctx) {
      const doc = await PDFLib.PDFDocument.create();
      const m = Number(o.margin);
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        ctx.progress('Menambahkan ' + f.name, i / files.length);
        let emb;
        if (f.type === 'image/jpeg') emb = await doc.embedJpg(await f.arrayBuffer());
        else if (f.type === 'image/png') emb = await doc.embedPng(await f.arrayBuffer());
        else {
          const img = await loadImage(f);
          const b = await encodeImage(img, img.naturalWidth, img.naturalHeight, 'png');
          emb = await doc.embedPng(await b.arrayBuffer());
        }
        const iw = emb.width, ih = emb.height;
        let W, H;
        if (o.size === 'fit') { W = iw * 0.75 + m * 2; H = ih * 0.75 + m * 2; }
        else {
          [W, H] = PAGE_SIZES[o.size];
          const land = o.ori === 'l' || (o.ori === 'auto' && iw > ih);
          if (land) [W, H] = [H, W];
        }
        const k = Math.min((W - m * 2) / iw, (H - m * 2) / ih);
        const w = iw * k, h = ih * k;
        doc.addPage([W, H]).drawImage(emb, { x: (W - w) / 2, y: (H - h) / 2, width: w, height: h });
      }
      return [pdfOut(await doc.save(), files.length === 1 ? baseName(files[0].name) + '.pdf' : 'gambar.pdf')];
    }
  },
  {
    id: 'pdf-ke-teks', cat: 'pdf', icon: 'text', name: 'PDF ke Teks',
    desc: 'Ambil seluruh teks dari PDF ke file .txt yang bisa disalin.',
    accept: ACC.pdf, match: isPdf, libs: ['pdfjs'],
    async run([f], o, ctx) {
      const pdf = await pdfjsDoc(f);
      const parts = [];
      for (let i = 1; i <= pdf.numPages; i++) {
        ctx.progress(`Membaca halaman ${i} dari ${pdf.numPages}`, i / pdf.numPages);
        const page = await pdf.getPage(i);
        const tc = await page.getTextContent();
        parts.push(`--- Halaman ${i} ---\n` + tc.items.map((it) => it.str + (it.hasEOL ? '\n' : '')).join('').trim());
      }
      const text = parts.join('\n\n');
      if (text.replace(/--- Halaman \d+ ---/g, '').trim().length === 0)
        ctx.note('Tidak ada teks yang ditemukan. Kemungkinan PDF ini hasil pindaian (gambar).');
      ctx.preview = text.slice(0, 4000);
      return [{ name: baseName(f.name) + '.txt', blob: new Blob([text], { type: 'text/plain;charset=utf-8' }) }];
    }
  },

  /* ---------------------------- DOKUMEN ---------------------------- */
  {
    id: 'word-ke-pdf', cat: 'doc', icon: 'doc', name: 'Word ke PDF',
    desc: 'Ubah dokumen .docx menjadi PDF siap kirim.',
    accept: ACC.docx, match: isDocx, libs: ['mammoth', 'html2pdf'],
    fields: [
      { id: 'size', type: 'select', label: 'Ukuran kertas', value: 'a4', options: [['a4', 'A4'], ['letter', 'Letter'], ['legal', 'Legal']] },
      { id: 'info', type: 'info', text: 'Isi, judul, tabel, daftar, dan gambar dipertahankan. Tata letak rumit (kolom, kotak teks, header/footer) akan disederhanakan.' }
    ],
    async run([f], o, ctx) {
      ctx.progress('Membaca dokumen', 0.15);
      const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      const host = document.createElement('div');
      host.className = 'render-host';
      host.innerHTML = `<article class="docrender">${r.value || '<p></p>'}</article>`;
      document.body.appendChild(host);
      try {
        ctx.progress('Menyusun halaman PDF', 0.5);
        const blob = await html2pdf().set({
          margin: [18, 18, 18, 18],
          image: { type: 'jpeg', quality: 0.95 },
          html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
          jsPDF: { unit: 'mm', format: o.size, orientation: 'portrait' },
          pagebreak: { mode: ['css', 'legacy'], avoid: ['img', 'tr', 'h1', 'h2', 'h3'] }
        }).from(host.firstElementChild).outputPdf('blob');
        if (r.messages && r.messages.length) ctx.note('Beberapa elemen Word disederhanakan saat konversi.');
        return [{ name: baseName(f.name) + '.pdf', blob }];
      } finally { host.remove(); }
    }
  },
  {
    id: 'word-ke-teks', cat: 'doc', icon: 'text', name: 'Word ke Teks',
    desc: 'Ambil teks polos dari dokumen .docx.',
    accept: ACC.docx, match: isDocx, libs: ['mammoth'],
    async run([f], o, ctx) {
      const r = await mammoth.extractRawText({ arrayBuffer: await f.arrayBuffer() });
      ctx.preview = r.value.slice(0, 4000);
      return [{ name: baseName(f.name) + '.txt', blob: new Blob([r.value], { type: 'text/plain;charset=utf-8' }) }];
    }
  },
  {
    id: 'word-ke-html', cat: 'doc', icon: 'code', name: 'Word ke HTML',
    desc: 'Konversi .docx menjadi halaman HTML yang rapi untuk web atau blog.',
    accept: ACC.docx, match: isDocx, libs: ['mammoth'],
    async run([f], o, ctx) {
      const r = await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() });
      const html = `<!DOCTYPE html>\n<html lang="id">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(baseName(f.name))}</title>\n<style>body{max-width:760px;margin:40px auto;padding:0 20px;font:17px/1.6 Georgia,serif;color:#222}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}</style>\n</head>\n<body>\n${r.value}\n</body>\n</html>\n`;
      ctx.preview = r.value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').slice(0, 1500);
      return [{ name: baseName(f.name) + '.html', blob: new Blob([html], { type: 'text/html;charset=utf-8' }) }];
    }
  },
  {
    id: 'teks-ke-pdf', cat: 'doc', icon: 'topdf', name: 'Teks ke PDF',
    desc: 'Ubah file .txt, .md, atau .csv menjadi PDF yang rapi.',
    accept: ACC.text, match: isText, libs: ['jspdf'],
    fields: [
      { id: 'font', type: 'select', label: 'Huruf', value: 'helvetica', options: [['helvetica', 'Sans-serif'], ['times', 'Serif'], ['courier', 'Monospace']] },
      { id: 'size', type: 'number', label: 'Ukuran huruf', value: 11, min: 6, max: 30 },
      { id: 'paper', type: 'select', label: 'Ukuran kertas', value: 'a4', options: [['a4', 'A4'], ['letter', 'Letter']] }
    ],
    async run([f], o) {
      const text = (await f.text()).replace(/\r\n?/g, '\n').replace(/\t/g, '    ');
      const doc = new jspdf.jsPDF({ unit: 'pt', format: o.paper });
      const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), m = 56;
      doc.setFont(o.font, 'normal'); doc.setFontSize(o.size);
      const lh = o.size * 1.45;
      const lines = doc.splitTextToSize(text, W - m * 2);
      let y = m + o.size;
      lines.forEach((ln) => {
        if (y > H - m) { doc.addPage(); y = m + o.size; }
        doc.text(ln, m, y); y += lh;
      });
      return [{ name: baseName(f.name) + '.pdf', blob: doc.output('blob') }];
    }
  },

  /* ---------------------------- GAMBAR ---------------------------- */
  {
    id: 'konversi-gambar', cat: 'img', icon: 'swap', name: 'Konversi Gambar',
    desc: 'Ubah format gambar antara JPG, PNG, dan WEBP sekaligus banyak.',
    accept: ACC.img, match: isImg, multiple: true,
    fields: [
      { id: 'fmt', type: 'select', label: 'Ubah ke', value: 'jpg', options: [['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WEBP']] },
      { id: 'q', type: 'range', label: 'Kualitas', value: 90, min: 40, max: 100, step: 1, unit: '%', show: (o) => o.fmt !== 'png' }
    ],
    async run(files, o, ctx) {
      const res = [];
      for (let i = 0; i < files.length; i++) {
        ctx.progress('Mengonversi ' + files[i].name, i / files.length);
        const img = await loadImage(files[i]);
        const blob = await encodeImage(img, img.naturalWidth, img.naturalHeight, o.fmt, o.q / 100);
        res.push({ name: baseName(files[i].name) + '.' + extFor(blob, o.fmt), blob });
      }
      if (o.fmt === 'webp' && res.some((r) => !/webp$/.test(r.name))) ctx.note('Browser ini tidak mendukung penyimpanan WEBP, jadi hasil disimpan sebagai PNG.');
      return res;
    }
  },
  {
    id: 'ubah-ukuran-gambar', cat: 'img', icon: 'resize', name: 'Ubah Ukuran Gambar',
    desc: 'Atur lebar dan tinggi gambar dalam piksel atau persen.',
    accept: ACC.img, match: isImg, multiple: true,
    fields: [
      { id: 'mode', type: 'select', label: 'Berdasarkan', value: 'persen', options: [['persen', 'Persentase'], ['px', 'Ukuran piksel']] },
      { id: 'pct', type: 'range', label: 'Skala', value: 50, min: 5, max: 200, step: 5, unit: '%', show: (o) => o.mode === 'persen' },
      { id: 'w', type: 'number', label: 'Lebar (px)', value: 1280, min: 1, max: 12000, show: (o) => o.mode === 'px' },
      { id: 'h', type: 'number', label: 'Tinggi (px)', value: 0, min: 0, max: 12000, hint: 'Isi 0 agar tinggi menyesuaikan rasio.', show: (o) => o.mode === 'px' },
      { id: 'fit', type: 'checkbox', label: 'Pertahankan rasio (muat dalam kotak)', value: true, show: (o) => o.mode === 'px' }
    ],
    async run(files, o, ctx) {
      const res = [];
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        ctx.progress('Mengubah ukuran ' + f.name, i / files.length);
        const img = await loadImage(f);
        const iw = img.naturalWidth, ih = img.naturalHeight;
        let w, h;
        if (o.mode === 'persen') { w = iw * o.pct / 100; h = ih * o.pct / 100; }
        else if (!o.h) { w = o.w; h = ih * o.w / iw; }
        else if (o.fit) { const k = Math.min(o.w / iw, o.h / ih); w = iw * k; h = ih * k; }
        else { w = o.w; h = o.h; }
        const fmt = f.type === 'image/png' ? 'png' : f.type === 'image/webp' ? 'webp' : 'jpg';
        const blob = await encodeImage(img, w, h, fmt, 0.92);
        res.push({ name: `${baseName(f.name)}-${Math.round(w)}x${Math.round(h)}.${extFor(blob, fmt)}`, blob });
      }
      return res;
    }
  },
  {
    id: 'kompres-gambar', cat: 'img', icon: 'compress', name: 'Kompres Gambar',
    desc: 'Perkecil ukuran file foto tanpa kehilangan banyak kualitas.',
    accept: ACC.img, match: isImg, multiple: true,
    fields: [
      { id: 'q', type: 'range', label: 'Kualitas', value: 70, min: 20, max: 95, step: 1, unit: '%' },
      { id: 'max', type: 'select', label: 'Sisi terpanjang maksimal', value: '1920', options: [['0', 'Ukuran asli'], ['2560', '2560 px'], ['1920', '1920 px'], ['1280', '1280 px'], ['800', '800 px']] },
      { id: 'fmt', type: 'select', label: 'Format hasil', value: 'jpg', options: [['jpg', 'JPG'], ['webp', 'WEBP (lebih kecil)']] }
    ],
    async run(files, o, ctx) {
      const res = [];
      let before = 0, after = 0;
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        ctx.progress('Mengompres ' + f.name, i / files.length);
        const img = await loadImage(f);
        const iw = img.naturalWidth, ih = img.naturalHeight, mx = Number(o.max);
        const k = mx && Math.max(iw, ih) > mx ? mx / Math.max(iw, ih) : 1;
        let blob = await encodeImage(img, iw * k, ih * k, o.fmt, o.q / 100);
        let name = `${baseName(f.name)}-kompres.${extFor(blob, o.fmt)}`;
        if (blob.size >= f.size) { blob = f; name = f.name; }
        before += f.size; after += blob.size;
        res.push({ name, blob });
      }
      ctx.note(sizeNote(before, after));
      return res;
    }
  }
];
