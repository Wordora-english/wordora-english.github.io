// Kamera ekranı: kart kadra düşən kimi oxunur, iki dəfə eyni oxunanda qəbul edilir.
import { toGray, readPage, flatten } from './omr.js?v=13';
import { esc } from './view.js?v=13';
let ac;
export function beep(ok = true) {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = ok ? 1150 : 330; g.gain.setValueAtTime(.18, ac.currentTime); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime + (ok ? .16 : .4)); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .4); } catch { /* səssiz */ }
  navigator.vibrate?.(ok ? 70 : [80, 60, 80]);
}
const flat = (r) => r.page > 1 ? [String(r.page), String(r.no ?? '')] : [r.no ?? '', r.grp ?? '', r.variant ?? '', r.sinif ?? '', ...r.answers.flatMap((a) => [...a.c, ...a.k, a.m ?? '', ...(a.t || ''), ...a.w.map((w) => w ?? '')])].map(String);
function vote(reads) { if (reads[0].page > 1) return reads[reads.length - 1]; // hər sual üçün ən çox təkrarlanan oxunuş
  const F = reads.map(flat), win = F[0].map((_, i) => { const m = {}; F.forEach((f) => { m[f[i]] = (m[f[i]] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1])[0][0]; });
  let best = 0, bs = -1; F.forEach((f, i) => { const s = f.filter((x, j) => x === win[j]).length; if (s > bs) { bs = s; best = i; } });
  const r = structuredClone({ ...reads[best], map: 0, im: 0 }); let p = 0; const nx = () => win[p++];
  r.no = +nx() || null; r.grp = nx() || null; r.variant = nx() || null; r.sinif = +nx() || null;
  for (const a of r.answers) { a.c = a.c.replace(/./g, nx); a.k = a.k.map(nx); { const m = nx(); if (a.m != null) a.m = m; } if (a.t) a.t = a.t.replace(/./g, nx); a.w = a.w.map(() => { const v = nx(); return v === '' ? null : +v; }); }
  return r;
}
export function toImage(im, map) { const f = flatten(im, map, 4), c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(new ImageData(f.d, f.w, f.h), 0, 0); return c.toDataURL('image/jpeg', .75); }
const pixels = (src, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(src, 0, 0, w, h); return toGray(x.getImageData(0, 0, w, h).data, w, h); };
let pdf; const loadPdf = () => pdf ||= import('../vendor/pdfjs/pdf.min.js').then((m) => { m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href; return m; }).catch(() => { pdf = null; throw new Error('PDF hissəsi yüklənmədi, interneti yoxlayın'); });
// fayldakı səhifələr: şəkil bir səhifədir, PDF-də (skanerdən) bir neçə ola bilər
export async function* pagesOf(file) {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) {
    const P = await loadPdf(); let d; try { d = await P.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch { throw new Error('PDF açılmadı'); }
    for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i), v = p.getViewport({ scale: 1 }), view = p.getViewport({ scale: 2300 / Math.max(v.width, v.height) }), c = document.createElement('canvas'); c.width = view.width; c.height = view.height; await p.render({ canvasContext: c.getContext('2d'), viewport: view }).promise; yield { name: d.numPages > 1 ? `${file.name}, səhifə ${i}` : file.name, i, n: d.numPages, im: pixels(c, c.width, c.height) }; p.cleanup(); }
    d.destroy(); return;
  }
  const b = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error('Bu fayl şəkil kimi açılmadı'); });
  const k = Math.min(1, 3000 / Math.max(b.width, b.height)), im = pixels(b, Math.round(b.width * k), Math.round(b.height * k)); b.close?.(); yield { name: file.name, i: 1, n: 1, im };
}
export const WHY = { corners: 'dörd künc nişanı görünmür', blur: 'şəkil aydın deyil', kind: 'bu sınağın kartı deyil və ya səhifə işarəsi görünmür' };
export const readIm = (im, exam) => { const r = readPage(im, exam); return r.ok ? { ...r, im, image: () => toImage(im, r.map) } : r; };

// onCard(oxunuş) → Promise<{html, warn}|null>; pəncərə açıq olanda oxuma gözləyir
export function openScanner({ title, exam, onCard, onClose }) {
  const el = document.createElement('div'); el.className = 'scan'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Kartların skanı');
  el.innerHTML = `<div class="bar"><button class="x" data-c aria-label="Skanı bağla">×</button><b class="grow">${esc(title)}</b><span class="num" data-n>0 səhifə</span></div>
    <div class="view"><video playsinline muted autoplay></video><canvas></canvas><div class="hint"><span data-h>Kamera açılır…</span></div><div data-f></div></div>
    <div class="foot"><button class="b" data-t hidden>Fənər</button><label class="b">Şəkil seç<input type="file" accept="image/*,.pdf,application/pdf" multiple hidden></label><button class="b" data-c>Bitir</button></div>`;
  document.body.append(el);
  const $ = (s) => el.querySelector(s), video = $('video'), ov = $('canvas'), hint = $('[data-h]'), cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  let stream, alive = true, busy = false, reads = [], miss = 0, lastSig = null, n = 0, timer, lock;
  const say = (t) => { if (hint.textContent !== t) hint.textContent = t; };
  const close = () => { if (!alive) return; alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); lock?.release?.().catch(() => {}); removeEventListener('popstate', close); el.remove(); onClose(); };
  el.querySelectorAll('[data-c]').forEach((b) => { b.onclick = close; }); addEventListener('popstate', close);
  const done = async (r) => {
    busy = true;
    try { const out = await onCard(r); if (out && alive) { if (!out.same) n++; $('[data-n]').textContent = n + ' səhifə'; $('[data-f]').innerHTML = `<div class="flash ${out.warn ? 'w' : ''}">${out.html}</div>`; beep(!out.warn); } } finally { busy = false; reads = []; }
  };
  $('input').onchange = async (e) => {
    const fs = [...e.target.files]; e.target.value = ''; const bad = []; busy = true;
    for (const [i, f] of fs.entries()) {
      say(`Şəkil ${i + 1}/${fs.length} oxunur…`); await new Promise((r) => setTimeout(r, 30));
      try { for await (const p of pagesOf(f)) { const r = readIm(p.im, exam); if (r.ok) await done(r); else bad.push(p.name); busy = true; } } catch { bad.push(f.name); } busy = true;
    }
    busy = false; if (bad.length) { beep(false); $('[data-f]').innerHTML = `<div class="flash w"><div><b>${bad.length} şəkil oxunmadı</b><div class="sm">${bad.map(esc).join(', ')}. Dörd künc nişanı da görünməlidir.</div></div></div>`; }
    if (!stream) say('Kamera bağlıdır, şəkil seçə bilərsiniz');
  };
  const draw = (c, color) => {
    ov.width = cv.width; ov.height = cv.height; const x = ov.getContext('2d'); if (!c) return;
    x.strokeStyle = color; x.lineWidth = cv.width / 130; x.lineJoin = 'round'; x.beginPath(); c.forEach((p, i) => (i ? x.lineTo(p.x, p.y) : x.moveTo(p.x, p.y))); x.closePath(); x.stroke();
  };
  const tick = async () => {
    if (!alive) return;
    if (!busy && video.videoWidth) {
      const t0 = performance.now();
      cv.width = video.videoWidth; cv.height = video.videoHeight; cx.drawImage(video, 0, 0);
      const im = toGray(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height), r = readPage(im, exam);
      if (!r.ok) { miss++; draw(r.corners, '#ffc233'); if (miss > 2) { reads = []; if (miss > 4) lastSig = null; say(r.why === 'blur' ? 'Telefonu tərpətməyin, bir az yaxınlaşdırın' : r.why === 'kind' ? 'Bu vərəq bu sınağın deyil. Buraxılış və blok kartları fərqlidir' : 'Vərəqin dörd künc nişanını kadra salın'); } } else {
        miss = 0; const sig = flat(r).join('|');
        // eyni kart hələ kadrdadırsa, yenidən yazma
        if (lastSig && (lastSig.sig === sig || (r.no && r.no === lastSig.no && r.page === lastSig.page))) { draw(r.corners, '#37d67a'); say(r.page > 1 ? 'Vərəq çəkildi. Növbətini qoyun' : 'Oxundu. Növbəti kartı qoyun'); reads = []; } else {
          draw(r.corners, '#5b8cff'); say('Oxunur, tərpətməyin…'); reads.push({ ...r, sig, im });
          if (reads.length > 6) reads.shift();
          const same = reads.filter((x) => x.sig === sig).length;
          if (same >= 2 || reads.length >= 6) { const v = same >= 2 ? r : vote(reads); lastSig = { sig, no: v.no, page: v.page }; draw(r.corners, '#37d67a'); await done({ ...v, im, map: r.map, image: () => toImage(im, r.map) }); }
        }
      }
      timer = setTimeout(tick, Math.max(60, 160 - (performance.now() - t0)));
    } else timer = setTimeout(tick, 150);
  };
  (async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no');
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 2560 }, height: { ideal: 1440 } } });
      if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
      video.srcObject = stream; await video.play().catch(() => {});
      const tr = stream.getVideoTracks()[0], cap = tr.getCapabilities?.() || {};
      if (cap.focusMode?.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
      if (cap.torch) { const b = $('[data-t]'); let on = false; b.hidden = false; b.onclick = () => { on = !on; tr.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); }; }
      navigator.wakeLock?.request('screen').then((l) => { lock = l; }).catch(() => {});
      say('Vərəqin dörd künc nişanını kadra salın'); tick();
    } catch (e) {
      say(e.name === 'NotAllowedError' ? 'Kameraya icazə verilməyib. Brauzerdə icazə verin və ya şəkil seçin' : 'Kamera açılmadı. Şəkil seçə bilərsiniz');
    }
  })();
  return { close };
}
