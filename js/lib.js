/* Konverta — pemuat pustaka & fungsi bantu bersama */
'use strict';

const LIBS = {
  pdflib: {
    test: () => window.PDFLib,
    urls: [
      'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js',
      'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js'
    ]
  },
  pdfjs: {
    test: () => window.pdfjsLib,
    urls: [
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js',
      'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js'
    ],
    after: (url) => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = url.replace('pdf.min.js', 'pdf.worker.min.js');
    }
  },
  jspdf: {
    test: () => window.jspdf && window.jspdf.jsPDF,
    urls: [
      'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
      'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'
    ]
  },
  jszip: {
    test: () => window.JSZip,
    urls: [
      'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js',
      'https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js'
    ]
  },
  mammoth: {
    test: () => window.mammoth,
    urls: [
      'https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js',
      'https://cdn.jsdelivr.net/npm/mammoth@1.6.0/mammoth.browser.min.js'
    ]
  },
  html2pdf: {
    test: () => window.html2pdf,
    urls: [
      'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
      'https://cdn.jsdelivr.net/npm/html2pdf.js@0.10.1/dist/html2pdf.bundle.min.js'
    ]
  }
};

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.onload = () => resolve(src);
    s.onerror = () => { s.remove(); reject(new Error('Gagal memuat ' + src)); };
    document.head.appendChild(s);
  });
}

const _loading = {};
async function loadLib(name) {
  const L = LIBS[name];
  if (L.test()) return;
  for (const u of L.urls) {
    try {
      await loadScript(u);
      if (L.test()) { if (L.after) L.after(u); return; }
    } catch (e) { /* coba URL berikutnya */ }
  }
  delete _loading[name];
  throw new Error('Pustaka "' + name + '" gagal dimuat. Periksa koneksi internet, lalu coba lagi.');
}
async function need(...names) {
  for (const n of names) {
    if (!_loading[n]) _loading[n] = loadLib(n);
    await _loading[n];
  }
}

/* Fork pdf-lib yang mendukung enkripsi; dimuat terpisah agar tidak mengganggu PDFLib utama. */
let _encLib;
async function loadEncryptor() {
  if (_encLib !== undefined) return _encLib;
  await need('pdflib');
  const orig = window.PDFLib;
  _encLib = null;
  const urls = [
    'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2/dist/pdf-lib.min.js',
    'https://unpkg.com/@cantoo/pdf-lib@2/dist/pdf-lib.min.js'
  ];
  for (const u of urls) {
    try {
      window.PDFLib = undefined;
      await loadScript(u);
      if (window.PDFLib && window.PDFLib.PDFDocument) { _encLib = window.PDFLib; break; }
    } catch (e) { /* lanjut */ }
  }
  window.PDFLib = orig;
  return _encLib;
}

/* ---------- Bantuan umum ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtSize = (b) => b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(2) + ' MB';
const baseName = (n) => n.replace(/\.[^./]+$/, '') || 'berkas';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
const isImg = (f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name);
const isDocx = (f) => /\.docx$/i.test(f.name);
const isText = (f) => /^text\//.test(f.type) || /\.(txt|md|csv|log|json|xml|ini|yml|yaml)$/i.test(f.name);

function parseRanges(str, total) {
  const out = [];
  for (const part of String(str).split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$/);
    let a, b;
    if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : total; }
    else if (/^\d+$/.test(part)) { a = b = +part; }
    else throw new Error('Format halaman tidak dikenali: "' + part + '". Contoh yang benar: 1-3, 5, 8-');
    if (a < 1 || b > total || a > b) throw new Error('Rentang "' + part + '" di luar jumlah halaman (1–' + total + ').');
    out.push([a, b]);
  }
  if (!out.length) throw new Error('Masukkan nomor halaman, misalnya 1-3, 5.');
  return out;
}
function pagesFromRanges(ranges) {
  const s = new Set();
  ranges.forEach(([a, b]) => { for (let i = a; i <= b; i++) s.add(i); });
  return [...s].sort((x, y) => x - y);
}

async function loadPdf(file, lib) {
  const P = lib || window.PDFLib;
  const bytes = await file.arrayBuffer();
  try {
    return await P.PDFDocument.load(bytes);
  } catch (e) {
    if (/encrypt/i.test(e.message)) throw new Error(file.name + ' dilindungi kata sandi atau terenkripsi, sehingga tidak bisa diubah.');
    throw new Error(file.name + ' tidak dapat dibaca sebagai PDF.');
  }
}
async function pdfjsDoc(file) {
  await need('pdfjs');
  const data = new Uint8Array(await file.arrayBuffer());
  try {
    return await window.pdfjsLib.getDocument({ data }).promise;
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new Error(file.name + ' dilindungi kata sandi.');
    throw new Error(file.name + ' tidak dapat dibaca sebagai PDF.');
  }
}
async function renderPage(pdf, n, scale) {
  const page = await pdf.getPage(n);
  const vp = page.getViewport({ scale });
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(vp.width));
  c.height = Math.max(1, Math.ceil(vp.height));
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  await page.render({ canvasContext: ctx, viewport: vp }).promise;
  const base = page.getViewport({ scale: 1 });
  page.cleanup();
  return { canvas: c, w: base.width, h: base.height };
}
const canvasBlob = (c, type, q) => new Promise((res, rej) =>
  c.toBlob((b) => (b ? res(b) : rej(new Error('Gagal membuat gambar.'))), type, q));

async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } catch (e) {
    throw new Error(file.name + ' bukan gambar yang didukung browser ini.');
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
const pdfOut = (bytes, name) => ({ name, blob: new Blob([bytes], { type: 'application/pdf' }) });
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}
function downloadBlob(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
