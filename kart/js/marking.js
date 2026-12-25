// Yazılı cavabların ekranda yoxlanması: DİM-dəki kimi bir sual götürülür, bütün şagirdlərin cavabı ardıcıl qiymətləndirilir
import { specs, isB, getKey, wLab, no5, sub } from './model.js?v=6';
import { boxOf } from './bcard.js?v=13';
import { esc } from './view.js?v=13';
import { empty } from './ui.js?v=13';
const st = { exam: null, s: 0, q: 0, no: null, full: false, names: false, g: '' };
export function markTab(el, { exam, results, pages, who, auth, run, toast, addImage }) {
  if (st.exam !== exam.id) Object.assign(st, { exam: exam.id, s: 0, q: 0, no: null, full: false, g: '' });
  if (!results.length) { el.innerHTML = empty('Əvvəlcə kartları skan edin və ya şəkillərini yükləyin. Yazılı cavablar burada görünəcək.'); return () => {}; }
  // blokda hər qrupun fənləri başqadır, ona görə qrup-qrup yoxlanılır
  const grps = [...new Set(results.map((r) => r.grp))].sort(), G = grps.includes(st.g) ? st.g : (st.g = grps[0]), S = specs(exam, G);
  if (!S[st.s]?.w.length) { st.s = S.findIndex((x) => x.w.length); st.q = 0; }
  const all = results.filter((r) => r.grp === G).sort((a, b) => a.work_no - b.work_no), K = (s, v) => getKey(exam.keys, isB(exam) ? 'B' : sub(G).group, v, S[s]);
  const star = (s, q) => all.every((r) => K(s, r.variant).w[q] === '*'), mark = (r, s = st.s, q = st.q) => r.answers[s]?.w?.[q], left = (s, q) => (star(s, q) ? 0 : all.filter((r) => mark(r, s, q) == null).length);
  const total = S.reduce((n, x) => n + x.w.length * all.length, 0), todo = () => S.reduce((n, x, s) => n + x.w.reduce((m, _, q) => m + left(s, q), 0), 0);
  let cur = all.find((r) => r.work_no === st.no) || all.find((r) => mark(r) == null) || all[0], dead = false, busy = null;
  const box = () => boxOf(exam, st.s, st.q), has = (r) => { const p = pages.list(r.work_no); return p.includes(box()?.page) ? 'box' : p.some((x) => x > 6) ? 'raw' : ''; };
  const move = (d) => { const i = all.indexOf(cur) + d; if (i >= 0 && i < all.length) { cur = all[i]; st.no = cur.work_no; draw(); } };
  // növbəti yoxlanmamış iş; sual bitibsə, növbəti suala keçir
  const next = () => {
    const i = all.indexOf(cur), n = [...all.slice(i + 1), ...all.slice(0, i)].find((r) => mark(r) == null && has(r)); if (n) { cur = n; st.no = n.work_no; draw(); return; }
    const flat = S.flatMap((x, s) => x.w.map((_, q) => [s, q])), at = flat.findIndex(([s, q]) => s === st.s && q === st.q), nx = [...flat.slice(at + 1), ...flat.slice(0, at)].find(([s, q]) => left(s, q) && all.some((r) => mark(r, s, q) == null && pages.list(r.work_no).includes(boxOf(exam, s, q)?.page)));
    if (nx) { [st.s, st.q] = nx; cur = all.find((r) => mark(r) == null && has(r)); st.no = cur.work_no; toast(`Növbəti sual: ${S[st.s].name}, ${S[st.s].w[st.q]}`); } else toast('Şəkli olan bütün yazılılar yoxlanıb'); draw();
  };
  const give = async (v) => {
    if (busy) return; const r = cur, s = st.s, q = st.q, old = mark(r), nv = old === v ? null : v; (r.answers[s].w ||= [])[q] = nv; busy = true; if (nv == null) draw(); else { el.querySelector(`[data-gv="${v}"]`)?.classList.add('on'); }
    const ok = await run(async () => { await auth('grade', { p_exam: exam.id, p_no: r.work_no, p_s: s, p_q: q, p_v: nv }); return true; }); busy = null;
    if (!ok) r.answers[s].w[q] = old; if (dead) return; if (ok && nv != null) setTimeout(() => { if (!dead) next(); }, 130); else draw();
  };
  async function show() {
    const cv = el.querySelector('.crop'), r = cur, b = box(), h = has(r); if (!cv) return;
    const paint = (src, cut) => new Promise((ok) => { const im = new Image(); im.onload = () => { if (cur !== r || dead) { ok(); return; } const k = im.width / 210, a = cut ? [b.box.x * k, b.box.y * k, b.box.w * k, b.box.h * k] : [0, 0, im.width, im.height], z = Math.max(1, Math.min(3, 1100 / a[2])); cv.width = a[2] * z; cv.height = a[3] * z; const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, ...a, 0, 0, cv.width, cv.height); cv.classList.remove('ld'); cv.classList.toggle('tall', a[3] > a[2]); ok(); }; im.onerror = ok; im.src = src; });
    try { const p = h === 'box' ? b.page : pages.list(r.work_no).find((x) => x > 6), src = await pages.get(r.work_no, st.raw || p); if (src && cur === r) await paint(src, h === 'box' && !st.full && !st.raw); } catch (e) { toast(e.message); }
    const n = all[all.indexOf(r) + 1]; if (n && has(n) === 'box') pages.get(n.work_no, b.page).catch(() => {}); // növbəti şəkil qabaqcadan yüklənir
  }
  function draw() {
    const X = S[st.s], h = has(cur), v = mark(cur), i = all.indexOf(cur), n = todo(), key = K(st.s, cur.variant).w[st.q], raws = pages.list(cur.work_no).filter((p) => p > 6), noimg = all.filter((r) => !has(r)).length; st.raw = h === 'raw' ? (raws.includes(st.raw) ? st.raw : raws[0]) : null;
    el.innerHTML = `<div class="box mk"><div class="row sp"><h2>Yazılıların yoxlanması</h2><span class="mut num">${n ? `${total - n} / ${total} yoxlanıb` : 'Hamısı yoxlanıb'}</span></div><i class="sb2" style="--w:${total ? ((total - n) / total * 100).toFixed(1) : 100}%"></i>
      ${grps.length > 1 ? `<div class="seg" role="group" aria-label="Qrup">${grps.map((g) => `<button data-mg="${g}" aria-pressed="${g === G}">${sub(g).label}</button>`).join('')}</div>` : ''}
      <div class="seg" role="group" aria-label="Fənn">${S.map((x, s) => (x.w.length ? `<button data-ms="${s}" aria-pressed="${s === st.s}">${esc(x.name)} <small>${x.w.reduce((m, _, q) => m + left(s, q), 0) || 'bitib'}</small></button>` : '')).join('')}</div>
      <div class="chs" role="group" aria-label="Sual">${X.w.map((nn, q) => `<button data-mq="${q}" aria-pressed="${q === st.q}" class="${left(st.s, q) ? '' : 'ok'}"><b>${nn}</b><small>${star(st.s, q) ? '★' : left(st.s, q) || '✓'}</small></button>`).join('')}</div></div>
    <div class="box mk mk2"><div class="row sp"><div><h2>${X.e ? 'Yazı işi' : 'Sual'} ${X.w[st.q]}</h2><p class="mut num">İş ${i + 1} / ${all.length}, nömrə ${no5(cur.work_no)}${st.names ? ', ' + esc(who(cur.work_no)?.full_name || 'siyahıda yoxdur') : ''}</p></div><div class="row"><button class="b s" data-mn>${st.names ? 'Adı gizlət' : 'Adı göstər'}</button>${h === 'box' ? `<button class="b s" data-mf>${st.full ? 'Yalnız cavab' : 'Bütün vərəq'}</button>` : ''}</div></div>
      ${key && key !== '*' ? `<p class="note ok"><b>Düzgün cavab:</b> ${esc(key)}</p>` : ''}
      <div class="mb"><div class="mi">${h ? `<div class="cw"><canvas class="crop ld" width="900" height="${box() && !st.full ? Math.round(900 * box().box.h / box().box.w) : 1270}" role="img" aria-label="Şagirdin yazılı cavabı"></canvas></div>${raws.length > 1 && h === 'raw' ? `<div class="row">${raws.map((p, j) => `<button class="b s" data-mr="${p}">Şəkil ${j + 1}</button>`).join('')}</div>` : ''}` : `<div class="empty"><p>Bu şagirdin yazılı vərəqinin şəkli yoxdur. Vərəqə baxıb balı burada verə və ya şəklini əlavə edə bilərsiniz.</p><div><label class="b">Şəkil əlavə et<input type="file" accept="image/*" hidden data-mi></label></div></div>`}</div>
      ${key === '*' ? '<p class="note ok">★ Bu sual səhvdir, hamıya tam bal verilir.</p>' : `<div class="gv ${X.e ? 'e' : ''}" role="group" aria-label="Bal">${wLab(X).map((L, k) => `<button data-gv="${k}" class="${v === k ? 'on' : ''}" aria-pressed="${v === k}">${L}</button>`).join('')}</div>`}</div>
      <div class="row sp"><button class="b" data-mp ${i ? '' : 'disabled'}>Əvvəlki</button><span class="sm mut kbh">${X.e ? 'Klaviatura: 0–5 bal, ← →' : 'Klaviatura: 1–5 düymələri, ← →'}</span><button class="b" data-mx ${i < all.length - 1 ? '' : 'disabled'}>Növbəti</button></div></div>
      ${noimg ? `<p class="sm mut">${noimg} şagirdin bu vərəqi hələ yüklənməyib.</p>` : ''}`;
    show(); if (draw.n++) el.querySelector('.mk2').scrollIntoView({ block: 'nearest' });
  }
  draw.n = 0;
  const click = (e) => { const t = e.target.closest('button'); if (!t || !el.contains(t)) return; const d = t.dataset, first = () => { cur = all.find((r) => mark(r) == null && has(r)) || all[0]; st.no = cur.work_no; draw(); };
    if (d.gv) give(+d.gv); else if (d.mg) { st.g = d.mg; st.s = 0; st.q = 0; st.no = null; stop(); el._stop = markTab(el, { exam, results, pages, who, auth, run, toast, addImage }); } else if (d.ms) { st.s = +d.ms; st.q = Math.max(0, S[st.s].w.findIndex((_, q) => left(st.s, q))); first(); } else if (d.mq) { st.q = +d.mq; first(); }
    else if ('mn' in d) { st.names = !st.names; draw(); } else if ('mf' in d) { st.full = !st.full; draw(); } else if (d.mr) { st.raw = +d.mr; show(); } else if ('mp' in d) move(-1); else if ('mx' in d) move(1); };
  const change = async (e) => { if ('mi' in e.target.dataset && e.target.files[0]) { await addImage(cur.work_no, e.target.files[0]); if (!dead) draw(); } };
  const key = (e) => { if (dead || !el.isConnected) { stop(); return; } if (document.querySelector('dialog[open],.scan') || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const n = +e.key, X = S[st.s];
    if (e.key === 'ArrowLeft') move(-1); else if (e.key === 'ArrowRight') move(1); else if (/^[0-5]$/.test(e.key) && K(st.s, cur.variant).w[st.q] !== '*') { if (X.e) give(n * 2); else if (n) give(n - 1); } else return; e.preventDefault(); };
  function stop() { dead = true; el.removeEventListener('click', click); el.removeEventListener('change', change); removeEventListener('keydown', key); }
  el.addEventListener('click', click); el.addEventListener('change', change); addEventListener('keydown', key); draw(); return stop;
}
