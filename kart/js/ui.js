// Panelin ortaq hissələri: lövhə, avatar, tarix lövhəciyi, iş nömrəsi xanaları, balların paylanması, açıq/tünd fon
import { store } from './api.js?v=2';
import { calm } from './fx.js?v=12';
import { esc } from './view.js?v=13';
import { no5 } from './model.js?v=6';

/* ---------- açıq və tünd fon ---------- */
const sys = matchMedia('(prefers-color-scheme: dark)');
export const themePref = () => store.get('theme', 'auto');
const isDark = () => document.documentElement.dataset.theme === 'dark';
function apply() {
  const p = themePref(), dark = p === 'dark' || (p !== 'light' && sys.matches); document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]').content = dark ? '#0a1029' : '#14224a';
  document.querySelectorAll('[data-theme-t]').forEach((b) => { const t = dark ? 'Açıq fona keç' : 'Tünd fona keç'; b.title = t; b.setAttribute('aria-label', t); });
  document.querySelectorAll('[data-th]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.th === p));
  dispatchEvent(new Event('yttm-theme'));
}
// yeni fon basılan düymədən böyüyən dairə kimi açılır
export function setTheme(p, from) {
  const go = () => { store.set('theme', p); apply(); };
  if (!document.startViewTransition || calm() || !from) { go(); return; }
  const b = from.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.documentElement.classList.add('vt'); const t = document.startViewTransition(go);
  t.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  t.finished.finally(() => document.documentElement.classList.remove('vt'));
}
sys.addEventListener('change', apply); apply();
document.addEventListener('click', (e) => { const t = e.target.closest('[data-theme-t]'), h = e.target.closest('[data-th]'); if (t) setTheme(isDark() ? 'light' : 'dark', t); else if (h) setTheme(h.dataset.th, h); });
const I = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const SUN = I('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/>'), MOON = I('<path d="M20 14.2A8.3 8.3 0 0 1 9.8 4a8.3 8.3 0 1 0 10.2 10.2z"/>');
export const themeBtn = () => { const t = isDark() ? 'Açıq fona keç' : 'Tünd fona keç'; return `<button type="button" class="tb" data-theme-t title="${t}" aria-label="${t}"><span class="su">${SUN}</span><span class="mo">${MOON}</span></button>`; };
export const themeSeg = () => `<div class="seg" role="group" aria-label="Fon">${[['light', 'Açıq'], ['dark', 'Tünd'], ['auto', 'Cihazdakı kimi']].map(([k, l]) => `<button type="button" data-th="${k}" aria-pressed="${themePref() === k}">${l}</button>`).join('')}</div>`;

/* ---------- hissələr ---------- */
export const CHEV = '<svg class="cv" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
const hash = (s) => [...String(s)].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7);
export const avatar = (name, cls = '') => `<span class="av c${hash(name) % 5} ${cls}" aria-hidden="true">${esc(String(name).trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toLocaleUpperCase('az'))}</span>`;
const MON = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avq', 'sen', 'okt', 'noy', 'dek'];
export const day = (iso) => { const [, m, d] = String(iso).slice(0, 10).split('-'); return `<span class="dt" aria-hidden="true"><b>${+d}</b>${MON[m - 1] || ''}</span>`; };
export const wn = (no) => `<span class="wn num">${[...no5(no)].map((c) => `<i>${c}</i>`).join('')}</span>`;
export function ago(ts) {
  if (!ts) return 'hələ girməyib'; const d = new Date(ts), n = new Date(), k = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), q = Math.round((k(n) - k(d)) / 864e5), p = (v) => String(v).padStart(2, '0');
  return q <= 0 ? `bu gün ${p(d.getHours())}:${p(d.getMinutes())}` : q === 1 ? 'dünən' : q < 7 ? `${q} gün əvvəl` : `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
}
// lövhənin arxasındakı cavab dairələri: hər beşlikdə biri doldurulub
const DOTS = (() => { let s = '', k = 0; for (let r = 0; r < 9; r++) for (let c = 0; c < 30; c++) { const on = (r * 7 + Math.floor(c / 5) * 3 + (r * c > 40 ? 1 : 0)) % 5 === c % 5; s += `<circle cx="${12 + c * 24}" cy="${12 + r * 24}" r="8"${on ? ` class="f" style="--i:${k++ % 14}"` : ''}/>`; } return `<svg class="bd" viewBox="0 0 720 216" preserveAspectRatio="xMaxYMin slice" aria-hidden="true">${s}</svg>`; })();
export const band = (title, sub, { stats = [], acts = '', back = '', av = '', tag = '' } = {}) => `<section class="band">${DOTS}${back}<div class="bt">${av}<div class="grow"><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${tag}${acts ? `<div class="row ba">${acts}</div>` : ''}</div>${stats.length ? `<dl class="bs">${stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>` : ''}</section>`;
export const empty = (text) => `<div class="box empty"><svg viewBox="0 0 96 74" width="96" height="74" aria-hidden="true"><rect x="1" y="1" width="94" height="72" rx="8"/>${[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => `<circle cx="${18 + c * 15}" cy="${19 + r * 18}" r="5.4"${c === [1, 3, 2][r] ? ' class="f"' : ''}/>`).join('')).join('')}</svg><p>${text}</p></div>`;
export const skel = `<div class="rows sk" role="status" aria-label="Yüklənir">${[62, 44, 53].map((w) => `<div><i></i><span style="width:${w}%"></span></div>`).join('')}</div>`;
// hər dairə bir şagirddir, sütunlar 50 ballıq aralıqdır
export function histo(vals, max = 400) {
  const N = max / 50, b = Array(N).fill(0); vals.forEach((v) => { b[Math.max(0, Math.min(N - 1, Math.floor(v / 50)))]++; }); const u = Math.ceil(Math.max(...b) / 8);
  return `<figure class="hs"><figcaption><b>Balların paylanması</b><span class="sm mut">${u === 1 ? 'Hər dairə bir şagirddir' : `Hər dairə ${u} şagirdə qədərdir`}</span></figcaption><div class="hb" style="grid-template-columns:repeat(${N},1fr)">${b.map((n, i) => { const t = `${i * 50}–${(i + 1) * 50} bal: ${n} şagird`; return `<div class="hc" tabindex="0" role="img" aria-label="${t}" data-tip="${t}"><div>${'<i></i>'.repeat(Math.ceil(n / u))}</div><span>${i * 50}</span></div>`; }).join('')}<em>${max}</em></div></figure>`;
}
