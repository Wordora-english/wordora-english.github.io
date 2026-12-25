// Loqo və ana səhifənin animasiyaları. Hərəkəti azaltmağı seçənlərdə hamısı sönülüdür.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Loqo: cavab kartının 3×3 dairəsi, doldurulanlar «Y» hərfini yaradır
const Y9 = [1, 0, 1, 0, 1, 0, 0, 1, 0];
export const mark = (cls = '') => `<svg class="mark ${cls}" viewBox="0 0 48 48" aria-hidden="true">${Y9.map((on, i) => `<circle class="${on ? 'y' : 'e'}" style="--i:${[0, 4, 1, 5, 2, 6, 7, 3, 8][i]}" cx="${8.5 + (i % 3) * 15.5}" cy="${8.5 + Math.floor(i / 3) * 15.5}" r="${on ? 6.6 : 5.6}"/>`).join('')}</svg>`;
export const brand = `<img class="wdlogo" src="../assets/img/logo-icon.png" alt=""><span class="wm"><b>WORD<i>ORA</i></b> <small>Cavab kartı</small></span>`;

const GLYPH = { Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'] };
const cl = (v) => Math.max(0, Math.min(1, v)), out = (u) => 1 - (1 - cl(u)) ** 3, back = (u) => { u = cl(u); return 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; };

// Açılış: sayt hər açılanda, kim daxil olubsa olsun, bütün ekranın üstündə oynayır. Toxunanda ötürülür.
// İşin ortasında yenilənən səhifələrdə (sınaq, müəllim) oynamır.
let opened; export const whenOpen = new Promise((r) => { opened = r; });
export function opening() {
  const el = document.getElementById('open'); if (!el) { opened(); return; }
  if (/^#(sinaq|muellim)\//.test(location.hash)) { el.remove(); opened(); return; }
  let over = false; const end = () => { if (over) return; over = true; el.classList.add('out'); opened(); setTimeout(() => el.remove(), 950); };
  field(el, el.querySelector('canvas'), true, end);
  // brauzer kadr verməsə belə, sayt açılışın arxasında qalmasın
  let seen = 0; const dog = setInterval(() => { if (over) clearInterval(dog); else if (!document.hidden && ++seen > 9) end(); }, 1000);
}

// Dairə meydanı: açılışda «YTTM» yazılır; ana səhifədə başlığın arxasında qalır və barmağa, siçana cavab verir
export function field(hero, cv, intro, onReady) {
  const x = cv.getContext('2d'), soft = calm(); let W, H, S, C = [], raf = 0, t0 = 0, mode = intro ? 'intro' : 'live', ptr = null, last = 0, live = true, ready = false;
  const go = () => { if (!ready) { ready = true; onReady(); } };
  const size = () => {
    const dpr = Math.min(2, devicePixelRatio || 1); W = hero.clientWidth; H = hero.clientHeight; const vh = Math.min(H, innerHeight);
    cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
    S = Math.max(13, Math.min(42, W / 26, vh / 13)); const cols = Math.ceil(W / S) + 1, rows = Math.ceil(H / S) + 1, ox = (W - (cols - 1) * S) / 2;
    const c0 = Math.round((cols - 23) / 2), r0 = Math.max(1, Math.round(vh / S / 2 - 4.5)), old = C; C = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const gc = c - c0, gr = r - r0, l = Math.floor(gc / 6), k = gc % 6;
      const w = gr >= 0 && gr < 7 && gc >= 0 && gc < 23 && k < 5 && GLYPH['YTTM'[l]][gr][k] === '1';
      const X = ox + c * S, Yy = r * S + S / 2, q = Math.sin(c * 127.1 + r * 311.7) * 43758.5453, rnd = q - Math.floor(q);
      // hər beş dairədən biri doldurulur, əsl kartdakı kimi
      const g = Math.sin(Math.floor(c / 5) * 91.7 + r * 47.3) * 9631.7, ans = Math.floor((g - Math.floor(g)) * 5) === c % 5;
      C.push({ x: X, y: Yy, w, rnd, ans, d: Math.hypot(X - W / 2, Yy - vh / 2) / Math.hypot(W / 2, vh / 2), v: 0, to: 0, hold: 0 });
    }
    if (old.length && mode === 'live') paintAll();
    hero.style.setProperty('--wy', (r0 + 8.4) * S + 'px');
  };
  // dairələr bir dəfə çəkilib hazır şəkil kimi köçürülür: zəif telefonda da axıcı qalır
  let spr = {}, sprS = 0; const sprite = (col, ring) => {
    if (sprS !== S) { spr = {}; sprS = S; } const k = col + ring; if (spr[k]) return spr[k];
    const c = document.createElement('canvas'), z = Math.min(2, devicePixelRatio || 1); c.width = c.height = Math.ceil(S * z); const g = c.getContext('2d'); g.scale(c.width / S, c.width / S); g.beginPath(); g.arc(S / 2, S / 2, S * .36, 0, 7);
    if (ring) { g.strokeStyle = col; g.lineWidth = 1.2; g.stroke(); } else { g.fillStyle = col; g.fill(); } return (spr[k] = c);
  };
  const dot = (p, o, f, r, col, line) => {
    if (o > .01) { x.globalAlpha = Math.min(1, o); x.drawImage(sprite(line, 1), p.x - S / 2, p.y - S / 2, S, S); }
    if (f > .01 && r > .01) { const d = S * r; x.globalAlpha = Math.min(1, f); x.drawImage(sprite(col, 0), p.x - d / 2, p.y - d / 2, d, d); }
    x.globalAlpha = 1;
  };
  const LINE = '#3a4f92', ANS = '#7f98e0'; let ring = LINE, fill = '#4d72e6'; // canlı meydanın rəngi açıq/tünd fondan gəlir
  const tint = () => { const c = getComputedStyle(hero); ring = c.getPropertyValue('--dot').trim() || LINE; fill = c.getPropertyValue('--dotf').trim() || '#4d72e6'; };
  const paintAll = () => { x.clearRect(0, 0, W, H); for (const p of C) dot(p, .34, p.v * .55, .4 + .6 * p.v, fill, ring); };
  const frame = (now) => {
    raf = 0; if (!live) return; if (!t0) t0 = now; const t = (now - t0) / 1000;
    if (mode === 'intro') {
      // soft: cihazda animasiyalar söndürülübsə, şüa və sıçrayış yoxdur, dairələr sakitcə dolur
      const vh = innerHeight, sy = (t - 1.15) / .75 * (vh + 80) - 40, pop = soft ? out : back; x.clearRect(0, 0, W, H);
      for (const p of C) {
        const o = out((t - p.d * .55) / .35), a = p.ans ? pop((t - .45 - p.rnd * .5) / .22) : 0, hit = soft ? (t - 1.2 - p.rnd * .45) / .3 : (sy - p.y) / 90, k = cl(hit);
        dot(p, p.w && k ? 0 : o * (.75 - .41 * k), a * (1 - k) * .9, Math.max(0, a), ANS, LINE);
        if (p.w && hit > 0) dot(p, 0, 1, Math.max(0, pop(hit * 1.4) * 1.16), '#fff', LINE);
      }
      if (!soft && sy > -40 && sy < vh + 130) { const g = x.createLinearGradient(0, sy - 130, 0, sy); g.addColorStop(0, 'rgba(91,140,255,0)'); g.addColorStop(1, 'rgba(91,140,255,.38)'); x.fillStyle = g; x.fillRect(0, sy - 130, W, 130); x.fillStyle = '#cfe0ff'; x.fillRect(0, sy - 1.5, W, 3); }
      if (t > 1.7) hero.classList.add('named');
      if (t > 3.7) { live = false; go(); return; }
      raf = requestAnimationFrame(frame); return;
    }
    // canlı rejim: yalnız dəyişən dairələr yenidən çəkilir
    if (now - last > 32) {
      const dt = Math.min(.08, (now - last) / 1000); last = now;
      if (Math.random() < .1) { const p = C[Math.floor(Math.random() * C.length)]; p.hold = 1.6; }
      for (const p of C) {
        const near = ptr ? cl(1 - Math.hypot(p.x - ptr.x, p.y - ptr.y) / (S * 3.6)) : 0; p.hold = Math.max(0, p.hold - dt); p.to = Math.max(near, p.hold > 0 ? .55 : 0);
        const n = p.v + (p.to - p.v) * Math.min(1, dt * (p.to > p.v ? 14 : 3.2)); if (Math.abs(n - p.v) < .004) continue; p.v = n < .008 ? 0 : n;
        x.clearRect(p.x - S / 2, p.y - S / 2, S, S); dot(p, .34, p.v * .8, .4 + .6 * p.v, fill, ring);
      }
    }
    raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf && live) raf = requestAnimationFrame(frame); };
  tint(); if (mode === 'live') addEventListener('yttm-theme', function th() { if (!hero.isConnected) { removeEventListener('yttm-theme', th); return; } tint(); paintAll(); });
  size(); if (soft && mode === 'live') { paintAll(); go(); return () => {}; }
  if (mode === 'live') { paintAll(); go(); }
  const skip = () => { if (mode === 'intro' && !ready) { live = false; go(); } };
  const move = (e) => { const b = hero.getBoundingClientRect(); ptr = { x: e.clientX - b.left, y: e.clientY - b.top }; }, leave = () => { ptr = null; };
  hero.addEventListener('pointermove', move); hero.addEventListener('pointerleave', leave); hero.addEventListener('pointerdown', skip); addEventListener('keydown', skip);
  const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; run(); }); if (mode === 'live') io.observe(hero);
  let rt, pw = W; const rs = new ResizeObserver(() => { clearTimeout(rt); rt = setTimeout(() => { if (mode === 'live' && (hero.clientWidth !== pw || Math.abs(hero.clientHeight - H) > 4)) { pw = hero.clientWidth; size(); } }, 120); }); rs.observe(hero);
  run(); const stop = () => { live = false; cancelAnimationFrame(raf); io.disconnect(); rs.disconnect(); removeEventListener('keydown', skip); };
  const gone = setInterval(() => { if (!hero.isConnected) { clearInterval(gone); stop(); } }, 1500); return stop;
}

// Kart siçana tərəf əyilir
export function tilt(area, el) {
  if (calm() || !matchMedia('(hover: hover)').matches) return;
  area.addEventListener('pointermove', (e) => { const b = el.getBoundingClientRect(); el.style.setProperty('--ry', Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / innerWidth * 2)) * 16 + 'deg'); el.style.setProperty('--rx', Math.max(-1, Math.min(1, -(e.clientY - b.top - b.height / 2) / innerHeight * 2)) * 12 + 'deg'); });
  area.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '-9deg'); });
}
export function countUp(el, ms = 1000) {
  if (!el || calm()) return; const txt = el.textContent, v = parseFloat(txt.replace(',', '.')); if (!(v > 0)) return; const dec = (txt.split(',')[1] || '').length, t0 = performance.now();
  const f = (n) => { if (!el.isConnected) return; const u = out((n - t0) / ms); el.textContent = u >= 1 ? txt : (v * u).toFixed(dec).replace('.', ','); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}
export function onView(els, cls = 'in') {
  if (calm() || !window.IntersectionObserver) { els.forEach((e) => e.classList.add(cls)); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add(cls); io.unobserve(e.target); } }), { threshold: .35 }); els.forEach((e) => io.observe(e));
}

// Ana səhifədəki nümunə: nömrə dolur, şüa keçir, bal çıxır. Şagird yazmağa başlayan kimi dayanır.
export function demo(box, setNo, free) {
  if (calm()) return; const N = ['10024', '10317', '10158'], P = ['363,6', '318,2', '391,3']; let n = 0;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = () => box.isConnected && free();
  (async () => {
    await wait(500);
    while (n < N.length && ok()) {
      box.classList.remove('beam', 'done'); for (let i = 1; i <= 5 && ok(); i++) { setNo(N[n].slice(0, i)); await wait(230); }
      if (!ok()) break; await wait(250); box.classList.add('beam'); await wait(1050); if (!ok()) break;
      const b = box.querySelector('.chip b'); b.textContent = P[n]; box.classList.add('done'); countUp(b, 700); await wait(2700); n++;
    }
    if (box.isConnected && !free()) box.classList.remove('beam', 'done');
  })();
}

// Müəllim üçün üç addımın şəkilləri
const dots = (x0, y0, cols, rows, dx, dy, r, on) => [...Array(rows)].map((_, j) => [...Array(cols)].map((_, i) => `<circle cx="${x0 + i * dx}" cy="${y0 + j * dy}" r="${r}" class="${on[j] === i ? 'fl' : 'ho'}" style="--k:${j}"/>`).join('')).join('');
const fid = (x, y, w, h) => [[x, y], [x + w - 7, y], [x, y + h - 7], [x + w - 7, y + h - 7]].map(([a, b]) => `<rect x="${a}" y="${b}" width="7" height="7" class="ik"/>`).join('');
export const scenes = [
  `<svg viewBox="0 0 240 170" class="sc s1" aria-hidden="true"><rect x="58" y="12" width="124" height="146" rx="4" class="pg"/>${fid(64, 18, 112, 134)}${dots(84, 44, 5, 6, 18, 17, 6, [1, 3, 0, 4, 2, 1])}<g class="pen"><path d="M0 0l5-13 26-26 8 8-26 26z" class="pb"/><path d="M0 0l5-13 8 8z" class="pt"/></g></svg>`,
  `<svg viewBox="0 0 240 170" class="sc s2" aria-hidden="true"><rect x="26" y="30" width="150" height="122" rx="4" class="pg" transform="rotate(-4 100 90)"/><rect x="72" y="6" width="92" height="160" rx="13" class="ph0"/><rect x="78" y="15" width="80" height="142" rx="7" class="scr"/><rect x="86" y="34" width="64" height="88" rx="2" class="pg"/>${dots(96, 46, 5, 5, 11, 14, 3.8, [2, 0, 3, 1, 4])}<path class="fr" d="M86 34h64v88h-64z"/><rect x="82" y="34" width="72" height="3" class="bm"/><g class="ok"><rect x="84" y="128" width="68" height="22" rx="5"/><path d="M94 139l4 4 8-9"/><rect x="113" y="136" width="30" height="6" rx="3" class="tx"/></g></svg>`,
  `<svg viewBox="0 0 240 170" class="sc s3" aria-hidden="true"><rect x="22" y="14" width="196" height="142" rx="6" class="pg"/><path d="M22 20a6 6 0 0 1 6-6h184a6 6 0 0 1 6 6v18H22z" class="hd"/>${[[118, 391], [104, 364], [88, 343], [70, 318]].map(([w, b], i) => `<g class="rw" style="--k:${i}"><rect x="36" y="${50 + i * 26}" width="${50 - i * 5}" height="8" rx="4" class="nm"/><rect x="98" y="${49 + i * 26}" width="${w * .62}" height="10" rx="5" class="br"/><text x="206" y="${58.5 + i * 26}">${b}</text></g>`).join('')}</svg>`,
];
