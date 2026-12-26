import { rpc, auth, store, NetError } from './api.js?v=2';
import { GROUPS, SUBS, KINDS, kindOf, isB, nums, runs, specs, groupsOf, maxOf, sub, score, getKey, keyState, keyLeft, keySize, parseKey, cleanNum, fmt, fmt2, no5, dateAz, LETTERS, VARIANTS, mRows, mToggle } from './model.js?v=7';
import { esc, summary, cardView, legend, head } from './view.js?v=13';
import { exportExcel, exportList, exportAll, readNames } from './excel.js?v=13';
import { openScanner, pagesOf, readIm, WHY } from './scan.js?v=13';
import { Pages, packPage, packRaw } from './pages.js?v=13';
import { markTab } from './marking.js?v=13';
import { report } from './report.js?v=14';
import { openCards } from './cards.js?v=14';
import { layout } from './bcard.js?v=14';
import { band, avatar, day, wn, ago, empty, skel, histo, themeBtn, themeSeg, CHEV } from './ui.js?v=13';
import { brand, field, tilt, countUp, onView, demo, scenes, opening, whenOpen } from './fx.js?v=12';
import { wordoraLogin, myResults } from './wordora.js?v=2';
opening();

const app = document.getElementById('app'), tst = document.getElementById('toast');
// V: adminin baxdığı başqa müəllimin məlumatı (yalnız oxumaq üçün)
let D = null, V = null, exam = null, results = [], pg = null, ui = { tab: 'exams', tt: 'list', vt: 'exams', et: 'res', g: '1', v: 'A', f: 0, fg: '', fl: '', fs: '', list: null }, scanning = false;
const $ = (s, r = app) => r.querySelector(s);
let tt; const toast = (m) => { tst.textContent = m; tst.classList.add('s'); clearTimeout(tt); tt = setTimeout(() => tst.classList.remove('s'), 3400); };
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const find = (d, no) => { const s = d?.students.find((x) => x.work_no === no); return s ? { ...s, list: d.lists.find((l) => l.id === s.list_id)?.name || '' } : null; };
const who = (no) => find(V || D, no);
async function run(fn, btn) {
  if (btn) btn.disabled = true;
  try { return await fn(); } catch (e) {
    if (e.message === 'SESSION') { store.set('token', null); D = null; toast('Yenidən daxil olun'); location.hash = ''; home(); } else toast(e.message);
    return undefined;
  } finally { if (btn) btn.disabled = false; }
}
const ic = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = { bura: ic('<path d="M6 3h9l4 4v14H6z"/><path d="M14.5 3.5V8H19M9 12.5h7M9 16.5h4.5"/>'), exams: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="9" cy="8.5" r="1.4"/><circle cx="9" cy="13" r="1.4" fill="currentColor"/><path d="M13 8.5h3M13 13h3M8 17.5h8"/>'), students: ic('<circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.4-3.3 2.6-5 5.5-5s5.1 1.7 5.5 5M15.5 5.2a3.2 3.2 0 0 1 0 5.6M17.2 14.4c1.9.7 3.1 2.2 3.3 4.6"/>'),
  teachers: ic('<path d="M3 9.2 12 5l9 4.2-9 4.2z"/><path d="M7 11.4v4.4c1.4 1.3 3 1.9 5 1.9s3.6-.6 5-1.9v-4.4M21 9.2v5"/>'), me: ic('<circle cx="12" cy="8" r="3.6"/><path d="M5 20c.6-3.9 3.2-6 7-6s6.4 2.1 7 6"/>'), wd: ic('<path d="M10 6 4 12l6 6M4 12h16"/>'), edit: ic('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'), del: ic('<path d="M5 7h14M10 7V4.5h4V7M7 7l.8 12.5h8.4L17 7M10.3 11v5M13.7 11v5"/>') };

/* ---------- pəncərələr ---------- */
function dialog(html, wide) {
  const d = document.createElement('dialog'); if (wide) d.className = 'wide';
  d.innerHTML = `<div class="dlg">${html}</div>`; document.body.append(d); d.addEventListener('close', () => d.remove()); d.showModal();
  d.addEventListener('click', (e) => { if (e.target.closest('[data-x]')) d.close(); }); return d;
}
const dh = (t) => `<div class="row hd"><h2>${t}</h2><button class="x" data-x aria-label="Bağla">×</button></div>`;
const confirmBox = (text, yes) => new Promise((ok) => { const d = dialog(`<p>${esc(text)}</p><div class="row"><button class="b d" data-y>${esc(yes)}</button><button class="b" data-x>Ləğv et</button></div>`); let r = false; $('[data-y]', d).onclick = () => { r = true; d.close(); }; d.addEventListener('close', () => ok(r)); });

// yalnız cədvəli çap edir, telefonda PDF kimi saxlamaq da olur
function printPage(html, title) {
  document.getElementById('print')?.remove(); const p = document.createElement('div'); p.id = 'print'; p.innerHTML = html; document.body.append(p);
  const old = document.title; if (title) document.title = title; addEventListener('afterprint', () => { p.remove(); document.title = old; }, { once: true }); setTimeout(() => print(), 60);
}

/* ---------- ana səhifə ---------- */
function home() { studentPage(); }
function oldHome(code = '') {
  document.title = 'Cavab kartı — Wordora';
  // iş nömrəsi yazıldıqca kartdakı kimi dairələr dolur
  const art = `<div class="cardfx"><svg class="grid5" viewBox="0 0 132 268" role="img" aria-label="Cavab kartında iş nömrəsi belə doldurulur"><rect width="132" height="268" rx="5" fill="#fff"/>${[[6, 6], [118, 6], [6, 254], [118, 254]].map(([x, y]) => `<rect x="${x}" y="${y}" width="8" height="8" fill="#14224a"/>`).join('')}${[0, 1, 2, 3, 4].map((c) => `<rect x="${16.5 + c * 21}" y="22" width="16" height="20" rx="2" fill="none" stroke="#14224a" stroke-width="1.3"/><text class="dg" data-dg="${c}" x="${24.5 + c * 21}" y="37.5"></text>${[...Array(10)].map((_, d) => `<circle data-dc="${c}.${d}" cx="${24.5 + c * 21}" cy="${56 + d * 20.4}" r="8"/><text x="${24.5 + c * 21}" y="${59.8 + d * 20.4}">${d}</text>`).join('')}`).join('')}<path class="lockon" d="M3 3h126v262H3z"/></svg><i class="ray"></i><div class="chip"><b>363,6</b><span>bal</span></div></div>`;
  app.innerHTML = `<div class="hero wait"><canvas class="fld" aria-hidden="true"></canvas><header class="htop"><a class="brand" href="#">${brand}</a><span class="tr">${themeBtn()}<button class="tl" id="tl">Müəllim girişi</button></span></header>
  <div class="hin"><div class="htxt"><h1>Sınaq nəticəni öyrən</h1><p>Sınağın adını müəllimin dediyi kimi yaz, sonra iş nömrəni. Balını, düz və səhv cavablarını görəcəksən.</p></div>${art}
    <form class="box" id="lk">
    <label class="f">Sınağın adı<input type="text" name="c" maxlength="120" placeholder="Sınaq 1" autocomplete="off" required></label>
    <label class="f">İş nömrəsi<input type="text" name="n" inputmode="numeric" pattern="[0-9]{1,5}" maxlength="5" placeholder="10001" autocomplete="off" required></label>
    <button class="b p big">Nəticəyə bax</button><button type="button" class="link" id="jn">İş nömrəm yoxdur, qeydiyyatdan keçim</button></form></div></div>
  <main class="pub"><div id="out"></div><div class="tch"><div class="ttxt"><h2>Müəllimlər üçün</h2><p class="lead">90 suallıq blok sınağını telefonla yoxlayın. Bir kart bir neçə saniyə çəkir, balı sayt özü hesablayır.</p></div><div class="box" id="au"></div></div>
  <ol class="steps"><li>${scenes[0]}<b>Kartı çap edin</b><span>Şagird iş nömrəsini və cavablarını dairələrdə doldurur.</span></li><li>${scenes[1]}<b>Telefonla skan edin</b><span>Ad, bal və səhvlər dərhal çıxır.</span></li><li>${scenes[2]}<b>Nəticəni götürün</b><span>Fənn balları ilə Excel, çap və ya şagirdə link.</span></li></ol></main><footer>YTTM, Yeni Təmayüllü Tədris Modeli. Sınaq nəticələri</footer>`;
  const setNo = (v) => { app.querySelectorAll('[data-dg]').forEach((t) => { t.textContent = v[t.dataset.dg] || ''; }); app.querySelectorAll('[data-dc]').forEach((c) => { const [i, d] = c.dataset.dc.split('.'); c.classList.toggle('on', v[i] === d); }); };
  let typed = false; const fillArt = () => setNo($('[name=n]').value.replace(/\D/g, ''));
  $('[name=n]').oninput = () => { typed = true; $('.cardfx').classList.remove('beam', 'done'); fillArt(); };
  const hero = $('.hero'), fx = $('.cardfx'); field(hero, $('.fld'), false, () => {}); whenOpen.then(() => { if (!hero.isConnected) return; hero.classList.remove('wait'); hero.classList.add('ready'); if (!typed && !$('[name=n]').value) demo(fx, setNo, () => !typed && !$('[name=n]').value); });
  tilt(hero, fx); onView([...app.querySelectorAll('.steps li')]); app.querySelectorAll('.steps li').forEach((l) => { l.onpointerenter = () => { if (!l.classList.contains('in') || l.dataset.b) return; l.dataset.b = 1; l.classList.remove('in'); void l.offsetWidth; l.classList.add('in'); setTimeout(() => { delete l.dataset.b; }, 3200); }; });
  $('#tl').onclick = () => { $('#au').scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => $('#au input')?.focus({ preventScroll: true }), 500); };
  // müəllimin linki ilə gələndə sınaq məlumdur, yalnız iş nömrəsi yazılır
  let linked = null; const F = $('#lk');
  if (code) rpc('lookup', { p_code: code, p_no: null }).then((r) => { if (!F.isConnected || F.c.value) return; if (r.exam) { linked = { code, title: r.exam.title }; F.c.value = r.exam.title; } else $('#out').innerHTML = `<p class="note err">${esc(r.error)}</p>`; }).catch(() => {});
  const show = (r) => { const out = $('#out');
    if (r.error) out.innerHTML = `<p class="note err">${esc(r.error)}</p>`;
    else if (r.choices) { out.innerHTML = `<div class="box"><h2>Hansı sınaq səninkidir?</h2><p class="mut">Bu adda bir neçə sınaq var. Müəllimə və tarixə baxıb seç.</p><div class="list">${r.choices.map((x) => `<button class="item" data-ch="${esc(x.code)}"><span class="grow"><b>${esc(x.title)}</b><span class="sm mut">${esc(x.teacher)}, ${dateAz(x.exam_date)}</span></span></button>`).join('')}</div></div>`;
      out.querySelectorAll('[data-ch]').forEach((b) => { b.onclick = () => run(async () => show(await rpc('lookup', { p_code: b.dataset.ch, p_no: +F.n.value })), b); }); } else
      out.innerHTML = `<div class="box"><p class="mut"><b>${esc(r.exam.title)}</b>, ${dateAz(r.exam.exam_date)}<br>Müəllim: ${esc(r.exam.teacher || '')}</p>${head(r.result, r.name)}${summary(score(r.exam, r.result))}${legend}${cardView(r.exam, r.result)}<div><button class="b" id="rpr">Nəticə vərəqini çap et və ya PDF saxla</button></div></div>`;
    if (r.result) $('#rpr').onclick = () => printPage(report(r.exam, r.result, r.name, r.exam.teacher), `${r.exam.title} ${no5(r.result.work_no)}`);
    if (r.result) { out.firstElementChild.classList.add('reveal'); countUp(out.querySelector('.big'), 1300); }
    out.scrollIntoView({ behavior: 'smooth' }); };
  F.onsubmit = (e) => { e.preventDefault(); const t = F.c.value.trim(), no = +F.n.value; run(async () => show(linked && linked.title === t ? await rpc('lookup', { p_code: linked.code, p_no: no }) : await rpc('find', { p_title: t, p_no: no })), F.querySelector('button')); };
  const mine = store.get('mynos', []); if (mine.length === 1) $('[name=n]').value = no5(mine[0].no); fillArt();
  $('#jn').onclick = () => { const d = dialog(`${dh('Qeydiyyat')}<p>Müəllimin göndərdiyi linkə vur və ya qeydiyyat kodunu bura yaz.</p><form class="list"><label class="f">Qeydiyyat kodu<input type="text" name="c" maxlength="6" minlength="6" autocapitalize="characters" autocomplete="off" required></label><button class="b p">Davam et</button></form>`); $('form', d).onsubmit = (e) => { e.preventDefault(); d.close(); location.hash = 'q/' + e.target.c.value.trim().toUpperCase(); }; };
  authBox('in'); if (code) $('[name=n]').focus();
}

/* ---------- Wordora şagirdi: iş nömrəsi və nəticələri ---------- */
async function studentPage() {
  document.title = 'Cavab kartı nəticələrim — Wordora';
  app.innerHTML = `<header class="top stu"><a class="brand" href="../portal.html">${brand}</a>${themeBtn()}</header><main style="max-width:860px"><div id="out" class="list">${skel}</div></main>`;
  const out = $('#out'); let r;
  try { r = await myResults(); } catch (e) { out.innerHTML = `<p class="note err">${esc(e.message)}</p><a class="b" href="../portal.html">← Portala qayıt</a>`; return; }
  if (r.admin) { store.set('token', null); route.wd = false; location.hash = ''; route(); return; }
  out.innerHTML = `<div class="box" style="text-align:center"><p class="mut">${esc(r.name)}, sənin iş nömrən</p><div class="num wno">${no5(r.work_no)}</div>
    <p class="mut">Cavab kartında bu nömrəni yaz və dairələrini doldur. Nəticələrin aşağıda görünəcək.</p><div class="row" style="justify-content:center"><a class="b" href="../portal.html">← Portala qayıt</a></div></div>
    ${r.items.length ? '' : `<p class="empty">${r.hidden ? 'Kartın yoxlanıb, müəllim nəticəni açan kimi burada görünəcək.' : 'Hələ yoxlanmış cavab kartın yoxdur.'}</p>`}
    ${r.items.map((x, i) => `<div class="box"><p class="mut"><b>${esc(x.exam.title)}</b>, ${dateAz(x.exam.exam_date)}</p>${head(x.result, r.name)}${summary(score(x.exam, x.result))}${legend}${cardView(x.exam, x.result)}<div><button class="b" data-pr="${i}">Nəticə vərəqini çap et və ya PDF saxla</button></div></div>`).join('')}
    ${r.items.length && r.hidden ? `<p class="sm mut">Daha ${r.hidden} kartın yoxlanıb, müəllim açan kimi görünəcək.</p>` : ''}`;
  out.querySelectorAll('[data-pr]').forEach((b) => { const x = r.items[+b.dataset.pr]; b.onclick = () => printPage(report(x.exam, x.result, r.name, 'Wordora'), `${x.exam.title} ${no5(x.result.work_no)}`); });
  out.querySelectorAll('.big').forEach((el) => countUp(el, 1100));
}

/* ---------- şagirdin qeydiyyatı ---------- */
const joinLink = (code) => `${location.origin}${location.pathname}#q/${code}`;
const nameCase = (v) => v.trim().replace(/\s+/g, ' ').toLocaleLowerCase('az').replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('az'));
async function joinPage(code) {
  document.title = 'Qeydiyyat | Cavab kartı — Wordora'; code = code.toUpperCase();
  const wrap = (h) => { app.innerHTML = `<header class="top"><a class="brand" href="#">${brand}</a>${themeBtn()}</header><main style="max-width:520px">${h}</main>`; };
  const done = (m) => { wrap(`<div class="box" style="text-align:center"><p class="mut">${esc(m.name)}, sənin iş nömrən</p><div class="big num" style="font-size:3.6rem;letter-spacing:.06em">${no5(m.no)}</div><p>Bu nömrəni yadda saxla və ya ekranın şəklini çək. Sınaqda cavab kartına bu nömrəni yazıb dairələrini doldur, nəticənə də bu nömrə ilə baxacaqsan.</p><div class="row" style="justify-content:center"><button class="b p" id="cn">Nömrəni kopyala</button><a class="b" href="#">Nəticəyə bax</a></div></div><button class="link" id="an">Bu telefonda başqa şagird qeydiyyatdan keçsin</button>`);
    $('#cn').onclick = () => navigator.clipboard.writeText(no5(m.no)).then(() => toast('Kopyalandı'), () => toast('Kopyalanmadı, nömrəni yazıb saxla')); $('#an').onclick = form; };
  async function form() {
    wrap('<p class="empty">Yüklənir…</p>'); let i; try { i = await rpc('join_info', { p_code: code }); } catch (e) { i = { error: e.message }; }
    if (i.error) { wrap(`<p class="note err">${esc(i.error)}</p><a href="#">Ana səhifə</a>`); return; }
    wrap(`<form class="box" id="jf"><h1>Şagird qeydiyyatı</h1><p class="mut">Siyahı: <b>${esc(i.list)}</b><br>Müəllim: ${esc(i.teacher)}</p><div id="je"></div>
      <label class="f">Soyad<input type="text" name="s" maxlength="40" autocomplete="off" required></label><label class="f">Ad<input type="text" name="a" maxlength="40" autocomplete="off" required></label><label class="f">Ata adı (yazmaya bilərsən)<input type="text" name="f" maxlength="40" autocomplete="off"></label><button class="b p big">İş nömrəsi al</button></form>`);
    $('#jf').onsubmit = (e) => { e.preventDefault(); const f = e.target; run(async () => {
      const r = await rpc('join', { p_code: code, p_surname: nameCase(f.s.value), p_name: nameCase(f.a.value), p_father: nameCase(f.f.value) });
      if (r.error) { $('#je').innerHTML = `<p class="note err">${esc(r.error)}</p>`; return; }
      const m = { code, no: r.work_no, name: r.name }; store.set('mynos', [...store.get('mynos', []), m]); done(m);
    }, $('.p', f)); };
  }
  const old = store.get('mynos', []).filter((m) => m.code === code).pop(); if (old) done(old); else await form();
}
let qrLib; const loadQr = () => qrLib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/qrcode.js'; s.onload = () => ok(window.qrcode); s.onerror = () => { qrLib = null; no(new Error('QR kod yüklənmədi, interneti yoxlayın')); }; document.head.append(s); });
function authBox(mode, msg = '') {
  const b = $('#au'); const inn = mode === 'in';
  if (store.get('token') && !msg) { b.innerHTML = `<h2>Müəllim girişi</h2><p class="mut">Bu cihazda artıq daxil olmusunuz.</p><a class="b p" href="#panel">Panelə keç</a>`; return; }
  b.innerHTML = `<h2>${inn ? 'Müəllim girişi' : 'Müəllim qeydiyyatı'}</h2>${msg}<form class="list">
    ${inn ? '' : `<label class="f">Ad, soyad<input type="text" name="fn" maxlength="120" autocomplete="name" required></label><label class="f">Məktəb və ya kurs<input type="text" name="sc" maxlength="160"></label>`}
    <label class="f">İstifadəçi adı<input type="text" name="lg" autocapitalize="none" spellcheck="false" autocomplete="username" maxlength="80" required></label>
    <label class="f">Şifrə<input type="password" name="pw" autocomplete="${inn ? 'current' : 'new'}-password" minlength="6" required></label>
    ${inn ? '' : '<p class="sm mut">Şagird siyahılarınızı və nəticələrinizi başqa müəllimlər görmür, saytın admini görür.</p>'}<button class="b p">${inn ? 'Daxil ol' : 'Qeydiyyatdan keç'}</button></form>
    <button class="link" data-sw>${inn ? 'Hesabım yoxdur, qeydiyyatdan keçim' : 'Hesabım var, daxil olum'}</button>${inn ? '<p class="sm mut">Şifrəni unutmusunuzsa, admin yenisini təyin edə bilər.</p>' : ''}`;
  $('[data-sw]', b).onclick = () => authBox(inn ? 'up' : 'in');
  $('form', b).onsubmit = (e) => { e.preventDefault(); const f = e.target; run(async () => {
    if (!inn) {
      const r = await rpc('register', { p_login: f.lg.value, p_pass: f.pw.value, p_name: f.fn.value, p_school: f.sc.value });
      authBox('in', `<p class="note ok">${r.status === 'active' ? 'Hesab yaradıldı, siz adminsiniz. İndi daxil olun.' : 'Hesab yaradıldı. Admin təsdiq edəndən sonra daxil ola bilərsiniz.'}</p>`); return;
    }
    const r = await rpc('login', { p_login: f.lg.value, p_pass: f.pw.value });
    if (r.error) { authBox('in', `<p class="note err">${esc(r.error)}</p>`); $('[name=lg]', $('#au')).value = f.lg.value; return; }
    store.set('token', r.token); await load(); location.hash = 'panel'; route();
  }, $('button', f)); };
}

/* ---------- panel ---------- */
async function load() { D = await auth('data'); if (exam && !V) exam = D.exams.find((e) => e.id === exam.id) || null; flush(); }
function shell(body, active) {
  document.title = 'Cavab kartı — Wordora';
  const t = [['exams', 'Sınaqlar'], ['students', 'Şagirdlər'], ['wd', 'Admin panel']];
  app.innerHTML = `<div class="app"><header class="top"><button class="brand" data-t="exams">${brand}</button>${themeBtn()}</header>
  <aside class="side"><button class="brand" data-t="exams">${brand}</button><nav class="tabs" aria-label="Bölmələr">${t.map(([k, l]) => `<button data-t="${k}" aria-current="${k === active}">${IC[k]}<span>${l}</span>${k === 'teachers' && D.pending ? `<em>${D.pending}</em>` : ''}</button>`).join('')}</nav><div class="usr">${avatar(D.me.full_name)}<div class="grow"><b>${esc(D.me.full_name)}</b><span>${D.me.role === 'admin' ? 'Admin' : 'Müəllim'}</span></div>${themeBtn()}</div></aside>
  <main class="${shell.k === (shell.k = active + location.hash) ? '' : 'enter'}">${queueNote()}${body}</main></div>`;
  app.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { if (b.dataset.t === 'wd') { location.href = '../admin.html'; return; } ui.tab = b.dataset.t; exam = null; V = null; location.hash = 'panel'; panel(); }; });
}
function panel() { ({ exams: () => exams(true), bura: () => exams(true), students, teachers, me: account }[ui.tab] || exams)(); }

function exams(B = true) {
  const E = D.exams.filter((e) => isB(e) === B), cards = E.reduce((n, e) => n + e.count, 0), last = E[0], again = () => exams(B);
  // başlanğıc yolu: hamısı bitəndə yox olur
  const steps = [['students', 'Şagirdlər Wordora-dan gəlir', D.students.length], ['new', 'Sınaq yaradın', last], ['key', 'Cavab açarını yazın', E.some(hasKey)], ['res', 'Kartları skan edin', cards], ['set', 'Nəticələri şagirdlərə açın', E.some((e) => e.is_public)]], left = steps.findIndex((x) => !x[2]);
  shell(`${band('İngilis dili sınaqları', last ? `Sonuncu: ${esc(last.title)}, ${dateAz(last.exam_date)}` : 'İlk sınağınızı yaradın', { stats: [['Şagird', D.students.length], ['Sınaq', E.length], ['Yoxlanan kart', cards]], acts: '<button class="b p" id="ne">Yeni sınaq</button>' })}
  <div class="cols"><div class="list">${E.length ? `<div class="rows">${E.map((e) => `<div class="ri"><button class="item" data-id="${e.id}">${day(e.exam_date)}<span class="grow"><b>${esc(e.title)}</b><span class="sm mut">${B ? KINDS[kindOf(e)].short + ', ' : ''}${dateAz(e.exam_date)}, ${e.count} kart</span></span><span class="tags">${hasKey(e) ? '' : '<span class="tag w">Açar yazılmayıb</span>'}${e.is_public ? '<span class="tag ok">Açıqdır</span>' : '<span class="tag">Şagirdlərə bağlı</span>'}</span></button><button class="ib" data-ed="${e.id}" aria-label="${esc(e.title)}: redaktə et" title="Redaktə et">${IC.edit}</button><button class="ib d" data-rm="${e.id}" aria-label="${esc(e.title)}: sil" title="Sil">${IC.del}</button></div>`).join('')}</div>`
    : empty(B ? 'Hələ sınaq yoxdur. «Yeni sınaq» düyməsini basıb sinfi seçin: 9-cu və ya 11-ci sinif. Suallar və bal DİM-in ingilis dili buraxılış qaydası ilədir.' : 'Hələ sınaq yoxdur. Yeni sınaq yaradın, cavab açarlarını yazın və kartları skan edin.')}</div>
  <aside class="list">${left < 0 ? '' : `<div class="box"><h2>Başlanğıc</h2><ol class="way">${steps.map(([k, t, ok], i) => `<li class="${ok ? 'ok' : i === left ? 'now' : ''}"><button data-w="${k}" ${!last && 'key res set'.includes(k) ? 'disabled' : ''}><i>${i + 1}</i>${t}</button></li>`).join('')}</ol></div>`}
  <div class="box pr"><svg viewBox="0 0 60 84" width="60" height="84" aria-hidden="true"><rect x="1" y="1" width="58" height="82" rx="3" fill="#fff" stroke="#b4bed3"/>${[[5, 5], [49, 5], [5, 73], [49, 73]].map(([x, y]) => `<rect x="${x}" y="${y}" width="6" height="6" fill="#1d1663"/>`).join('')}${[0, 1, 2, 3, 4, 5].map((q) => [0, 1, 2, 3, 4].map((c) => `<circle cx="${14 + c * 8}" cy="${20 + q * 9}" r="2.9" fill="${c === [1, 3, 0, 4, 2, 1][q] ? '#5b3fd6' : '#fff'}" stroke="${c === [1, 3, 0, 4, 2, 1][q] ? '#5b3fd6' : '#8d98b3'}"/>`).join('')).join('')}</svg><div class="list"><h2>Cavab kartı</h2><p class="mut">${B ? 'Cavab kartı və yazılı cavab vərəqləri birlikdədir.' : 'Hər şagirdə bir vərəq, iki üzlü.'} Çapda ölçü 100% (Actual size) olsun ki, künc nişanları kəsilməsin.</p><div class="row">${B ? '' : '<a class="b" href="cavab-karti.pdf?v=2" target="_blank" rel="noopener">Kartı çap et (PDF)</a>'}<button class="b" id="kc">${B ? 'Kartları yüklə (PDF)' : 'Adlı kartlar'}</button></div></div></div></aside></div>`, B ? 'bura' : 'exams');
  $('#kc').onclick = () => cardsDialog(last || { settings: { kind: 'i9' } }, true);
  app.querySelectorAll('[data-w]').forEach((b) => { b.onclick = () => { const k = b.dataset.w; if (k === 'new') $('#ne').click(); else if (k === 'students') { ui.tab = k; panel(); } else { ui.et = k; location.hash = 'sinaq/' + last.id; } }; });
  app.querySelectorAll('[data-id]').forEach((b) => { b.onclick = () => { location.hash = 'sinaq/' + b.dataset.id; }; });
  app.querySelectorAll('[data-ed]').forEach((b) => { b.onclick = () => editExam(D.exams.find((e) => e.id === b.dataset.ed), again); });
  app.querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => removeExam(D.exams.find((e) => e.id === b.dataset.rm), again); });
  $('#ne').onclick = () => { const d = dialog(`${dh('Yeni sınaq')}<form class="list"><label class="f">Sınağın adı<input type="text" name="t" maxlength="120" placeholder="Sınaq 1" required></label><label class="f">Tarix<input type="date" name="d" value="${today()}" required></label>${B ? `<label class="f">Sinif və model<select name="k">${['i9', 'i11', 'i11e'].map((k) => `<option value="${k}">${KINDS[k].short}</option>`).join('')}</select></label><p class="sm mut" data-kn></p>` : ''}<button class="b p">Yarat</button></form>`);
    if (B) { const k = $('[name=k]', d), say = () => { $('[data-kn]', d).textContent = kindText(k.value); }; k.onchange = say; say(); }
    $('form', d).onsubmit = (e) => { e.preventDefault(); run(async () => { let x = await auth('exam_create', { p_title: e.target.t.value, p_date: e.target.d.value }); if (B) x = await auth('exam_update', { p_id: x.id, p_patch: { settings: { kind: e.target.k.value } } }); D.exams.unshift(x); d.close(); ui.et = 'key'; location.hash = 'sinaq/' + x.id; }, $('.p', d)); }; };
}
const kindText = (k) => `${specs({ settings: { kind: k } }, 'B').map((S) => `${S.name}: ${S.c.length} qapalı${S.k.length ? `, ${S.k.length} kodlaşdırılan` : ''}${S.t ? ', 1 doğru/yanlış' : ''}${S.e ? ', 1 yazı işi' : S.w.length ? `, ${S.w.length} yazılı` : ''}`).join('. ')}. Cəmi 100 bal, səhv cavab bal aparmır.${k === 'i11e' ? ' Bu, 2027 üçün elan olunan yazı işli modeldir, bal 9-cu sinifdəki kimi hesablanır.' : ''}`;
// boş və ya adı, iş nömrəsi əvvəlcədən doldurulmuş kartlar
function cardsDialog(x, B) {
  const has = D.students.length, d = dialog(`${dh('Cavab kartları')}<form class="list">${B ? `<label class="f">Sinif və model<select name="k">${['i9', 'i11', 'i11e'].map((k) => `<option value="${k}" ${k === kindOf(x) ? 'selected' : ''}>${KINDS[k].short}</option>`).join('')}</select></label>` : ''}
    <label class="f">Kimin üçün<select name="l">${B ? '<option value="">Boş kart (adsız)</option>' : ''}${D.lists.filter((l) => D.students.some((s) => s.list_id === l.id)).map((l) => `<option value="${l.id}">${esc(l.name)}, ${D.students.filter((s) => s.list_id === l.id).length} şagird</option>`).join('')}</select></label>
    <p class="sm mut">${has ? 'Siyahı seçəndə hər şagirdin adı və iş nömrəsi karta yazılıb qaralanır. Şagird nömrəni səhv doldura bilmir.' : 'Adlı kart üçün əvvəlcə «Şagirdlər» bölməsində siyahı yaradın.'} İkiüzlü çap edin, ölçü 100% olsun.</p><button class="b p" ${!B && !has ? 'disabled' : ''}>PDF yüklə</button></form>`);
  $('form', d).onsubmit = (e) => { e.preventDefault(); const f = e.target, st = f.l.value ? D.students.filter((s) => s.list_id === f.l.value) : null, k = B ? f.k.value : 'blok', y = k === kindOf(x) ? x : { settings: { kind: k } }; run(async () => { toast('PDF hazırlanır…'); await openCards(y, st); d.close(); toast('PDF hazırdır'); }, $('.p', d)); };
}

function editExam(x, after) {
  const d = dialog(`${dh('Sınağı redaktə et')}<form class="list"><label class="f">Sınağın adı<input type="text" name="t" maxlength="120" value="${esc(x.title)}" required></label><label class="f">Tarix<input type="date" name="d" value="${x.exam_date}" required></label>${x.is_public ? '<p class="sm mut">Şagirdlər nəticəyə yeni adla baxacaq.</p>' : ''}<button class="b p">Saxla</button></form>`);
  $('form', d).onsubmit = (e) => { e.preventDefault(); run(async () => { await saveKeys.now(); const n = await auth('exam_update', { p_id: x.id, p_patch: { title: e.target.t.value, exam_date: e.target.d.value } }); Object.assign(x, { title: n.title, exam_date: n.exam_date }); d.close(); after(); toast('Saxlandı'); }, $('.p', d)); };
}
async function removeExam(x, after) {
  if (!(await confirmBox(`«${x.title}» sınağı silinsin? Cavab açarları${x.count ? ` və skan olunmuş ${x.count} nəticə` : ''} də silinəcək. Geri qaytarmaq olmur.`, 'Sınağı sil'))) return;
  run(async () => { await auth('exam_delete', { p_id: x.id }); D.exams = D.exams.filter((e) => e.id !== x.id); if (exam?.id === x.id) exam = null; after(); toast('Sınaq silindi'); });
}

/* ---------- sınaq ---------- */
async function openExam(id) {
  if (exam?.id !== id) ui.fg = ui.fl = ui.fs = '';
  exam = D.exams.find((e) => e.id === id); if (!exam) { location.hash = 'panel'; return; }
  results = []; newPages(); examPage(true); const P = pg;
  const r = await run(async () => { const [a] = await Promise.all([auth('results', { p_exam: id }), P.load().catch(() => {})]); return a; }); if (r && exam?.id === id) { results = r; exam.count = r.length; if (!scanning) examPage(); }
}
let stopMark = null;
const newPages = () => { pg = new Pages(exam, (e, no) => toast(`${no5(no)}: şəkil saxlanmadı. ${e.message}`)); };
function examPage(loading) {
  stopMark?.(); stopMark = null;
  if (V) { adminExam(loading); return; }
  shell(`${band(esc(exam.title), `${isB(exam) ? KINDS[kindOf(exam)].short + ', ' : ''}${dateAz(exam.exam_date)}, ${exam.is_public ? 'nəticələr şagirdlərə açıqdır' : 'nəticələr şagirdlərə bağlıdır'}`, { back: '<button class="bk" id="bk">Bütün sınaqlar</button>', acts: '<button class="b" id="ee">Redaktə et</button><button class="b" id="er">Sil</button><button class="b" id="up">Şəkil yüklə</button><button class="b p" id="sc">Kartları skan et</button>' })}
  <div class="seg" role="group" aria-label="Bölmə">${[['res', 'Nəticələr'], ['key', 'Açarlar'], ['wrk', 'Yazılılar'], ['set', 'Ayarlar']].map(([k, l]) => `<button data-et="${k}" aria-pressed="${ui.et === k}">${l}</button>`).join('')}</div><div id="eb" class="list"></div>`, isB(exam) ? 'bura' : 'exams');
  const back = () => { ui.tab = isB(exam) ? 'bura' : 'exams'; exam = null; location.hash = 'panel'; }; $('#bk').onclick = back; $('#up').onclick = uploadDialog; $('#sc').onclick = startScan; $('#ee').onclick = () => editExam(exam, examPage); $('#er').onclick = () => { const t = isB(exam) ? 'bura' : 'exams'; removeExam(exam, () => { ui.tab = t; location.hash = 'panel'; }); };
  app.querySelectorAll('[data-et]').forEach((b) => { b.onclick = () => { ui.et = b.dataset.et; examPage(); }; });
  ({ res: () => resTab(loading), key: keyTab, set: setTab, wrk: () => { if (loading) $('#eb').innerHTML = skel; else stopMark = markTab($('#eb'), { exam, results, pages: pg, who, auth, run, toast, addImage }); } })[ui.et]();
}
const hasKey = (e) => groupsOf(e).some((s) => VARIANTS.some((v) => keyState(e, s.id, v) !== 'empty')), anyKey = () => hasKey(exam);

function resTab(loading) {
  const b = $('#eb'), L = (V || D).lists;
  if (loading) { b.innerHTML = skel; return; }
  if (!results.length) { b.innerHTML = empty(V ? 'Müəllim bu sınaqda hələ kart skan etməyib.' : anyKey() ? 'Hələ kart skan olunmayıb. «Kartları skan et» düyməsini basın.' : 'Əvvəlcə «Açarlar» bölməsində düzgün cavabları yazın, sonra kartları skan edin.'); return; }
  b.innerHTML = `<div class="row flt"><select id="fg" style="width:auto" aria-label="Qrup" ${isB(exam) ? 'hidden' : ''}><option value="">Bütün qruplar</option>${groupsOf(exam).filter((s) => results.some((r) => r.grp === s.id)).map((s) => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
    ${L.length ? `<select id="fl" style="width:auto;max-width:200px" aria-label="Siyahı"><option value="">Bütün siyahılar</option>${L.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select>` : ''}
    <input type="search" id="fs" class="grow" style="min-width:150px" placeholder="Ad və ya iş nömrəsi" aria-label="Axtar"><button class="b" id="rp">Şagird vərəqləri</button><button class="b" id="pr">Çap et</button><button class="b" id="xl">Excel yüklə</button></div><div class="ana" id="an"><dl class="stats" id="st"></dl><div id="hs"></div></div><div id="tb" class="list"></div>`;
  const rows = () => results.map((r) => ({ r, sc: score(exam, r), s: who(r.work_no) })).filter((x) => (!ui.fg || x.r.grp === ui.fg) && (!ui.fl || x.s?.list_id === ui.fl)
    && (!ui.fs || no5(x.r.work_no).includes(ui.fs) || (x.s?.full_name || '').toLocaleLowerCase('az').includes(ui.fs.toLocaleLowerCase('az')))).sort((a, c) => c.sc.total - a.sc.total);
  // hər alt qrupun fənləri fərqli olduğu üçün cədvəli də ayrıdır
  const groups = (rs) => groupsOf(exam).map((g) => ({ g, rs: rs.filter((x) => x.r.grp === g.id) })).filter((x) => x.rs.length);
  const draw = () => { const rs = rows(), gs = groups(rs); $('#an').hidden = !rs.length; $('#hs').innerHTML = rs.length > 1 ? histo(rs.map((x) => x.sc.total), maxOf(exam)) : ''; if (rs.length) $('#st').innerHTML = [['Yoxlanan kart', rs.length], ['Orta bal', fmt(rs.reduce((n, x) => n + x.sc.total, 0) / rs.length)], ['Ən yüksək bal', fmt(rs[0].sc.total)]].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); $('#tb').innerHTML = rs.length ? gs.map(({ g, rs: q }) => `${gs.length > 1 ? `<h2>${g.label}</h2>` : ''}<div class="tw"><table class="res"><thead><tr><th class="n">Yer</th><th>Ad, soyad</th>${specs(exam, g.id).map((S) => `<th class="n">${esc(S.name)}<br>(${S.max})</th>`).join('')}<th class="n">Ümumi<br>(${maxOf(exam)})</th><th class="n">Düz</th><th class="n">Səhv</th><th class="n">Boş</th><th></th></tr></thead><tbody>${q.map((x, i) => `<tr class="click" data-r="${x.r.id}" tabindex="0"><td class="n"><span class="rk ${i < 3 && q.length > 3 ? 't' : ''}">${i + 1}</span></td><td class="name">${x.s ? esc(x.s.full_name) : '<span class="mut">Siyahıda yoxdur</span>'}<br><span class="sm mut num">${no5(x.r.work_no)}, ${x.r.variant}</span></td>${x.sc.subjects.map((s) => `<td class="n">${fmt2(s.points)}</td>`).join('')}<td class="n tot"><b>${fmt(x.sc.total)}</b><i style="--w:${(x.sc.total / x.sc.max * 100).toFixed(1)}%"></i></td><td class="n">${x.sc.right}</td><td class="n">${x.sc.wrong}</td><td class="n">${x.sc.blank}</td><td>${x.sc.noKey ? '<span class="tag bad">Açar yoxdur</span> ' : ''}${x.r.flags.length ? `<span class="tag w">Yoxla: ${x.r.flags.length}</span> ` : ''}${x.sc.unmarked ? '<span class="tag">Yazılı qalıb</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`).join('') + `<p class="sm mut">${rs.length} nəticə${gs.length > 1 ? ', hər qrup öz cədvəlindədir' : ''}. Şagirdin cavab kartını görmək üçün adına vurun.</p>` : '<p class="empty">Uyğun nəticə yoxdur.</p>';
    app.querySelectorAll('[data-r]').forEach((t) => { t.onclick = () => resultDialog(results.find((r) => r.id === t.dataset.r)); t.onkeydown = (e) => { if (e.key === 'Enter') t.onclick(); }; }); };
  for (const k of ['fg', 'fl', 'fs']) { const e = $('#' + k); if (e) { e.value = ui[k]; if (e.value !== ui[k]) ui[k] = ''; e.oninput = () => { ui[k] = e.value.trim(); draw(); }; } else ui[k] = ''; }
  $('#pr').onclick = () => { const gs = groups(rows()); if (!gs.length) { toast('Çap üçün nəticə yoxdur'); return; }
    printPage(gs.map(({ g, rs: q }) => `<section><h1>${esc(exam.title)}</h1><p>${V ? esc(V.teacher.full_name) + ', ' : ''}${dateAz(exam.exam_date)}, ${esc(g.label)}${ui.fl ? ', ' + esc(L.find((l) => l.id === ui.fl)?.name || '') : ''}</p><table><thead><tr><th>№</th><th>İş nömrəsi</th><th class="l">Ad, soyad</th>${specs(exam, g.id).map((S) => `<th>${esc(S.name)} (${S.max})</th>`).join('')}<th>Ümumi bal (${maxOf(exam)})</th></tr></thead><tbody>${q.map((x, i) => `<tr><td>${i + 1}</td><td>${no5(x.r.work_no)}</td><td class="l">${esc(x.s?.full_name || '')}</td>${x.sc.subjects.map((s) => `<td>${fmt2(s.points)}</td>`).join('')}<td><b>${fmt(x.sc.total)}</b></td></tr>`).join('')}</tbody></table></section>`).join('')); };
  $('#rp').onclick = () => { const q = rows(); if (!q.length) { toast('Çap üçün nəticə yoxdur'); return; } printPage(q.map((x) => report(exam, x.r, x.s?.full_name, (V?.teacher || D.me).full_name)).join(''), `${exam.title} şagird vərəqləri`); };
  $('#xl').onclick = (e) => run(() => exportExcel(exam, rows().map((x) => x.r), who), e.target); draw();
}

const FL = { 'zəif': 'zəif doldurulub', iki: 'iki cavab var', pozulub: 'pozulmuş iz var', 'boşluq': 'arada boş xana var', yoxdur: 'doldurulmayıb' };
const flagText = (f) => { const h = { no: 'İş nömrəsi', variant: 'Variant', sinif: 'Sinif', qrup: 'Qrup', alt: 'Alt qrup' }[f.p]; if (h) return `${h}: ${FL[f.t] || f.t}`;
  const S = specs(exam, isB(exam) ? 'B' : flagText.g || '1RK')[f.s], n = f.p === 'm' ? S.m : f.p === 't' ? S.t : S[f.p]?.[f.q]; return `${isB(exam) ? S.name + ', sual' : 'Sual'} ${n}: ${FL[f.t] || f.t}`; };
const pageName = (p) => (p > 6 ? `Əlavə şəkil ${p - 6}` : p === 1 ? 'Kartın şəkli' : !isB(exam) ? 'Arxa üz (yazılı)' : (() => { const G = layout(exam), h = G.sheets.find((x) => x.page === p); return h ? `${G.S[h.s].name}${h.part ? ' ' + h.part[0] : ''} (yazılı)` : `Vərəq ${p}`; })());
function resultDialog(orig) {
  flagText.g = orig.grp;
  const r = structuredClone(orig); let dirty = false, seePg = 0; const pgs = () => pg?.list(orig.work_no) || []; const d = dialog('', true), box = $('.dlg', d);
  const draw = () => { const s = who(r.work_no), sc = score(exam, r), top = d.scrollTop, seen = [...new Set(r.flags.map(flagText))];
    box.innerHTML = `<div class="row hd">${head(r, s?.full_name)}<button class="x" data-x aria-label="Bağla">×</button></div>${summary(sc)}<div class="row"><button class="b s" data-rp>Nəticə vərəqini çap et</button>${pgs().map((p) => `<button class="b s" data-pg="${p}" aria-pressed="${p === seePg}">${pageName(p)}</button>`).join('')}</div>${seePg ? '<div class="cw"><img class="pgi" alt="Vərəqin şəkli"></div>' : ''}
    ${sc.noKey ? `<p class="note err">${sub(r.grp).label}, variant ${r.variant} üçün ${sc.noKey} sualın cavab açarı yazılmayıb.</p>` : ''}
    ${seen.length ? `<div class="note"><b>Gözlə yoxlayın:</b> ${seen.slice(0, 14).map(esc).join('; ')}${seen.length > 14 ? ` və daha ${seen.length - 14}` : ''}${V ? '' : '. <button class="link" data-ok>Yoxladım, hər şey düzdür</button>'}</div>` : ''}
    ${V ? '' : '<p class="sm mut">Səhv oxunan cavabı düzəltmək və ya yazılı suala bal vermək üçün dairəyə toxunun. Yazılıları şəkildən yoxlamaq üçün «Yazılılar» bölməsinə keçin.</p>'}${legend}${cardView(exam, r, !V)}
    ${V ? '' : `<div class="sub"><div class="two"><label class="f">İş nömrəsi<input type="text" inputmode="numeric" maxlength="5" data-no value="${no5(r.work_no)}"></label><div class="row" style="align-items:end"><label class="f grow" ${isB(exam) ? 'hidden' : ''}>Qrup<select data-g>${groupsOf(exam).map((x) => `<option value="${x.id}" ${x.id === r.grp ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label><label class="f">Variant<select data-v>${VARIANTS.map((v) => `<option ${v === r.variant ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div></div>
    <div class="row sp"><button class="b p" data-s ${dirty ? '' : 'disabled'}>Dəyişikliyi saxla</button><button class="b d" data-del>Nəticəni sil</button></div></div>`}`;
    const im = $('.pgi', box); if (im) pg.get(orig.work_no, seePg).then((v) => { if (v) im.src = v; }).catch((e) => toast(e.message)); d.scrollTop = top; };
  const ch = (f) => { f(); dirty = true; draw(); };
  const setC = (s, i, v) => s.slice(0, i) + v + s.slice(i + 1);
  box.addEventListener('click', (e) => {
    const o = e.target.closest('[data-e]'); if (o) { const [k, i, q, v] = o.dataset.e.split('.'), a = r.answers[i]; ch(() => { if (k === 'w') a.w[q] = a.w[q] === +v ? null : +v; else if (k === 'm') a.m = mToggle(a.m, +q, v); else if (k === 't') a.t = setC(a.t || '----', +q, a.t?.[q] === v ? '-' : v); else a[k] = setC(a[k], +q, a[k][q] === v ? '-' : v); }); return; }
    if (e.target.closest('[data-rp]')) { printPage(report(exam, r, who(r.work_no)?.full_name, (V?.teacher || D.me).full_name), `${exam.title} ${no5(r.work_no)}`); return; }
    const pb = e.target.closest('[data-pg]'); if (pb) { seePg = seePg === +pb.dataset.pg ? 0 : +pb.dataset.pg; draw(); return; }
    if (e.target.closest('[data-ok]')) ch(() => { r.flags = []; });
    if (e.target.closest('[data-s]')) run(async () => { await auth('result_update', { p_id: r.id, p_no: r.work_no, p_grp: r.grp, p_variant: r.variant, p_answers: r.answers, p_flags: r.flags }); pg?.rename(orig.work_no, r.work_no); Object.assign(orig, r); dirty = false; d.close(); examPage(); toast('Saxlandı'); }, e.target);
    if (e.target.closest('[data-del]')) confirmBox(`${no5(r.work_no)} nömrəli nəticə silinsin? Geri qaytarmaq olmur.`, 'Sil').then((y) => y && run(async () => { await auth('result_delete', { p_id: r.id }); pg?.has.delete(orig.work_no); results = results.filter((x) => x.id !== r.id); exam.count = results.length; d.close(); examPage(); }));
  });
  box.addEventListener('change', (e) => { const t = e.target;
    if (t.dataset.ek) { const [i, q] = t.dataset.ek.split('.'); ch(() => { r.answers[i].k[q] = cleanNum(t.value); }); }
    if ('no' in t.dataset) { const n = +t.value; if (n > 0 && n < 1e5) ch(() => { r.work_no = n; }); else { toast('İş nömrəsi 1 ilə 99999 arasında olmalıdır'); draw(); } }
    if ('g' in t.dataset) ch(() => { r.grp = t.value; }); if ('v' in t.dataset) ch(() => { r.variant = t.value; }); });
  draw();
}

/* ---------- cavab açarları ---------- */
let saveT, saving = Promise.resolve();
function keyTab() {
  const B = isB(exam), GR = B ? [{ id: 'B', label: 'B', subs: [{ id: 'B', alt: '' }] }] : GROUPS, g = GR.find((x) => x.id === ui.g) || GR[0], s = g.subs.find((x) => x.id === ui.sub) || g.subs[0]; ui.g = g.id; ui.sub = s.id;
  const SP = specs(exam, s.id), S = SP[ui.f] || SP[ui.f = 0], name = S.name, K = getKey(exam.keys, g.id, ui.v, S), st = { full: 'açar tamdır', part: 'yarımçıqdır', empty: '' };
  const gs = (x) => { const a = x.subs.flatMap((y) => VARIANTS.map((v) => keyState(exam, y.id, v))); return a.includes('full') ? 'açar var' : a.some((z) => z !== 'empty') ? 'yarımçıq' : 'boş'; };
  const star = (d, on, l) => `<button type="button" class="o st ${on ? 'on' : ''}" ${d} aria-pressed="${on}" aria-label="${l}: sual səhvdir, hamıya düz say" title="Sual səhvdir, hamıya düz say">★</button>`;
  $('#eb').innerHTML = `<div class="box">${B ? '' : `<div class="blocks">${GROUPS.map((x) => `<button class="blk" data-g="${x.id}" aria-pressed="${x.id === g.id}"><b>${x.label.split(' ')[0]}</b>${gs(x)}</button>`).join('')}</div>`}
    <div class="row">${g.subs.length > 1 ? `<div class="seg" role="group" aria-label="Alt qrup">${g.subs.map((x) => `<button data-sb="${x.id}" aria-pressed="${x.id === s.id}">${x.alt}</button>`).join('')}</div>` : ''}<div class="seg" role="group" aria-label="Variant">${VARIANTS.map((v) => `<button data-v="${v}" aria-pressed="${v === ui.v}">Variant ${v}</button>`).join('')}</div></div>
    <div class="seg" role="group" aria-label="Fənn">${SP.map((x, i) => { const l = keyLeft(getKey(exam.keys, g.id, ui.v, x), x), n = keySize(x); return `<button data-f="${i}" aria-pressed="${i === ui.f}">${esc(x.name)} <small>${l ? `${n - l}/${n}` : 'tam'}</small></button>`; }).join('')}</div>
    ${g.subs.length > 1 && ui.f < 2 ? `<p class="sm mut">${esc(name)} açarı ${g.subs.map((x) => x.alt).join(' və ')} üçün ortaqdır, bir dəfə yazmaq kifayətdir.</p>` : ''}</div>
  <div class="box"><div class="row sp"><h2>${esc(name)}, sual ${S.off + 1}–${S.off + S.n}</h2><span class="sm mut" id="sv">${st[keyState(exam, s.id, ui.v)]}</span></div>
    <p class="note"><b>★ Ulduz:</b> sualın özü səhvdirsə, yanındakı ulduzu basın. O sual hamıya düz sayılır, boş buraxana da, səhv yazana da.</p>
    <details id="qp"><summary><b>Sürətli daxil et</b></summary><div class="list" style="margin-top:10px"><textarea rows="3" placeholder="ABCDEABCDE… və ya ${S.c[0]} A, ${S.c[1]} C, ${S.c[2]} *${S.k.length ? `, ${S.k[0]} 12.5` : ''}${S.m ? `, ${S.m} 1ab 2c 3bd` : ''}${S.t ? `, ${S.t}.1 A` : ''}" aria-label="Cavabları yapışdırın"></textarea><div><button class="b s" id="qa">Yerləşdir</button></div></div></details>
    <div class="qs ky">${S.c.map((n, q) => `<div class="q"><span>${n}</span>${[...LETTERS].map((L) => `<button type="button" class="o ${K.c[q] === L ? 'on' : ''}" data-c="${q}.${L}" aria-pressed="${K.c[q] === L}" aria-label="Sual ${n}, ${L}">${L}</button>`).join('')}${star(`data-c="${q}.*"`, K.c[q] === '*', `Sual ${n}`)}</div>`).join('')}</div>
    ${S.k.length ? `<div class="sub"><p class="lbl">Kodlaşdırılan ${runs(S.k)}. ${S.set ? 'Düzgün rəqəmləri yazın, sıra fərq etmir: 1, 2' : 'Bir neçə düzgün cavab varsa, / ilə ayırın: 0.5/0.50'}</p><div class="kv">${S.k.map((n, q) => `<div class="kq ks"><span>${n}</span><input type="text" inputmode="text" autocomplete="off" data-k="${q}" value="${K.k[q] === '*' ? '' : esc(K.k[q])}" ${K.k[q] === '*' ? 'placeholder="hamıya düz"' : ''} maxlength="40" aria-label="Sual ${n}">${star(`data-ks="${q}"`, K.k[q] === '*', `Sual ${n}`)}</div>`).join('')}</div></div>` : ''}
    ${S.m ? `<div class="sub"><p class="lbl row">Uyğunluq ${S.m}. Bir rəqəmə bir neçə hərf seçmək olar. Hamısı bir sual sayılır: biri səhvdirsə, bal verilmir. ${star('data-ms', K.m === '***', `Sual ${S.m}`)}</p><div class="m3">${[0, 1, 2].map((r) => `<div class="q"><span>${r + 1}</span>${[...'abcde'].map((L) => `<button type="button" class="o ${mRows(K.m)[r].includes(L) ? 'on' : ''}" data-m="${r}.${L}" aria-label="${r + 1}-ci sətir, ${L}">${L}</button>`).join('')}</div>`).join('')}</div></div>` : ''}
    ${S.t ? `<div class="sub"><p class="lbl">Doğru və ya yanlış, sual ${S.t}. 4 fikir düzdürsə 1 bal, 3-ü düzdürsə 0,5 bal.</p><div class="m3">${[0, 1, 2, 3].map((r) => `<div class="q"><span>${S.t}.${r + 1}</span>${['A', 'B'].map((L) => `<button type="button" class="o ${K.t[r] === L ? 'on' : ''}" data-t4="${r}.${L}" aria-pressed="${K.t[r] === L}" aria-label="${S.t}.${r + 1}, ${L}">${L}</button>`).join('')}${star(`data-t4="${r}.*"`, K.t[r] === '*', `${S.t}.${r + 1}`)}</div>`).join('')}</div></div>` : ''}
    ${S.w.length ? `<div class="sub"><p class="lbl">${S.e ? `Yazı işi, sual ${S.w[0]} (0–5 bal)` : `Yazılı ${runs(S.w)}`}. Düzgün cavabı yazsanız, yoxlayanda yanında görünəcək. Yazmaq məcburi deyil.</p><div class="wk">${S.w.map((n, q) => `<div class="kq ks"><span>${n}</span><input type="text" autocomplete="off" data-wk="${q}" value="${K.w[q] === '*' ? '' : esc(K.w[q])}" ${K.w[q] === '*' ? 'placeholder="hamıya düz"' : ''} maxlength="300" aria-label="Yazılı sual ${n}, düzgün cavab">${star(`data-ws="${q}"`, K.w[q] === '*', `Sual ${n}`)}</div>`).join('')}</div>
    <p class="sm mut">Yazılıların balını «Yazılılar» bölməsində şəkilə baxaraq verirsiniz${B ? '' : ' və ya kartın üstündə doldurursunuz'}.</p></div>` : ''}</div>`;
  const b = $('#eb'), put = (k, redraw = true) => { ((exam.keys[g.id] ||= {})[ui.v] ||= {})[S.id] = k; if (redraw) { const o = $('#qp').open; keyTab(); if (o) $('#qp').open = true; } saveKeys(); };
  if (Array.isArray(exam.keys)) exam.keys = {};
  const on = (q, f) => b.querySelectorAll(`[${q}]`).forEach((x) => { x.onclick = () => f(x.getAttribute(q), x); }), at = (v, i, x) => v.map((y, j) => (j === +i ? x : y)), foc = (q) => $(q)?.focus({ preventScroll: true });
  on('data-g', (v) => { ui.g = v; ui.f = 0; ui.sub = null; keyTab(); }); on('data-sb', (v) => { ui.sub = v; keyTab(); }); on('data-v', (v) => { ui.v = v; keyTab(); }); on('data-f', (v) => { ui.f = +v; keyTab(); });
  on('data-c', (v) => { const [q, L] = v.split('.'), c = [...K.c]; c[q] = c[q] === L ? '-' : L; put({ ...K, c: c.join('') }); foc(`[data-c="${q}.${L}"]`); });
  on('data-m', (v) => { const [r, L] = v.split('.'); put({ ...K, m: mToggle(K.m, +r, L) }); }); on('data-ms', () => put({ ...K, m: K.m === '***' ? '---' : '***' }));
  on('data-t4', (v) => { const [q, L] = v.split('.'), t = [...K.t]; t[q] = t[q] === L ? '-' : L; put({ ...K, t: t.join('') }); foc(`[data-t4="${q}.${L}"]`); });
  on('data-ks', (q) => put({ ...K, k: at(K.k, q, K.k[q] === '*' ? '' : '*') })); on('data-ws', (q) => put({ ...K, w: at(K.w, q, K.w[q] === '*' ? '' : '*') }));
  b.querySelectorAll('[data-k]').forEach((x) => { x.oninput = () => { K.k[x.dataset.k] = cleanNum(x.value); put({ ...K, k: [...K.k] }, false); }; });
  b.querySelectorAll('[data-wk]').forEach((x) => { x.oninput = () => { K.w[x.dataset.wk] = x.value.trim(); put({ ...K, w: [...K.w] }, false); }; });
  $('#qa').onclick = () => { const n = parseKey($('#qp textarea').value, K, S); put(n); toast(JSON.stringify(n) === JSON.stringify(K) ? 'Cavab tapılmadı, yazılışı yoxlayın' : 'Yerləşdirildi, bir də yoxlayın'); };
}
function saveKeys() {
  const id = exam.id, keys = exam.keys; const s = () => $('#sv'); if (s()) s().textContent = 'Saxlanılır…'; clearTimeout(saveT);
  const go = () => { saveT = null; saving = run(async () => { await auth('exam_update', { p_id: id, p_patch: { keys } }); if (s() && !saveT) s().textContent = 'Saxlandı'; return true; }).then((ok) => { if (!ok && s()) { s().textContent = 'Saxlanmadı'; } }); };
  saveT = setTimeout(go, 700); saveKeys.now = () => { if (saveT) { clearTimeout(saveT); go(); } return saving; };
}
saveKeys.now = () => saving;

/* ---------- paylaşma və tənzimləmə ---------- */
function setTab() {
  const link = `${location.origin}${location.pathname}#n/${exam.code}`, pen = exam.settings?.penalty !== false, B = isB(exam), SP = B ? specs(exam, 'B') : [], lock = B && (results.length || hasKey(exam)), mb = (pg?.bytes || 0) / 1048576;
  $('#eb').innerHTML = `<div class="box"><h2>Şagirdlər nəticəni görsün</h2><p class="mut">Açıq olanda şagird sınağın adını və iş nömrəsini yazıb balını, düz və səhv cavablarını görür. Soyadın yalnız baş hərfi göstərilir.</p>
    <div><button class="b ${exam.is_public ? '' : 'p'}" id="pu">${exam.is_public ? 'Nəticələri bağla' : 'Nəticələri aç'}</button></div>
    ${exam.is_public ? `<div class="note ok">Şagird bu adı yazır: <b style="font-size:1.25rem">${esc(exam.title)}</b><br><span class="sm">Böyük-kiçik hərf və boşluq fərq etmir. Adı aşağıda dəyişə bilərsiniz.</span></div><label class="f">Və ya link göndərin, onda ad özü yazılır<input type="text" readonly value="${esc(link)}"></label><div><button class="b" id="cp">Linki kopyala</button></div>` : ''}</div>
  <div class="box"><h2>Sınağın ayarları</h2><form class="list" id="ed"><label class="f">Ad<input type="text" name="t" value="${esc(exam.title)}" maxlength="120" required></label><label class="f">Tarix<input type="date" name="d" value="${exam.exam_date}" required></label>
    ${B ? `<p class="note ok"><b>${KINDS[kindOf(exam)].name}.</b> ${kindText(kindOf(exam))}</p>${SP.map((S) => `<label class="f">${{ a: 'Tədris dili', m: 'Riyaziyyat', x: 'Xarici dil' }[S.id]}, fənnin adı<input type="text" name="n_${S.id}" value="${esc(S.name)}" maxlength="24" required></label>${S.e ? '' : `<label class="f">${esc(S.name)}: yazılı sualların nömrələri (${S.w.length} sual)<input type="text" name="w_${S.id}" value="${runs(S.w)}" ${lock ? 'disabled' : ''}></label>`}`).join('')}<p class="sm mut">${lock ? 'Açar və ya nəticə olanda sual nömrələrini dəyişmək olmur.' : 'Nömrələr DİM sırası ilədir. Sizin testdə başqadırsa, kartları çap etməzdən əvvəl burada dəyişin.'}</p>` : ''}
    <label class="row" ${B ? 'hidden' : ''}><input type="checkbox" name="p" ${pen ? 'checked' : ''} style="width:22px;height:22px"><span class="grow">Qapalı suallarda 4 səhv 1 düzü aparsın (DİM qaydası)</span></label><div class="row sp"><button class="b">Saxla</button><button type="button" class="b d" id="de">Sınağı sil</button></div></form></div>
  <div class="box"><h2>Kart və vərəqlərin şəkilləri</h2><p class="mut">${pg?.has.size ? `Bu sınaqda ${[...pg.has.values()].reduce((n, x) => n + x.size, 0)} səhifə saxlanılıb, ${fmt(mb)} MB. Şəkillər üçün ayrılan yerin ${pg.used}%-i doludur.` : 'Bu sınaqda hələ şəkil yoxdur.'} Yoxlama bitəndən sonra şəkilləri silsəniz, ballar qalır.</p>${pg?.has.size ? '<div><button class="b d" id="pd">Şəkilləri sil</button></div>' : ''}</div>`;
  if ($('#pd')) $('#pd').onclick = async (e) => { const btn = e.target; if (await confirmBox('Bu sınağın bütün kart və yazılı vərəq şəkilləri silinsin? Ballar və cavablar qalacaq. Şəkilləri geri qaytarmaq olmur.', 'Şəkilləri sil')) run(async () => { await pg.drop(); await pg.load(); setTab(); toast('Şəkillər silindi'); }, btn); };
  const patch = (p, m) => async () => { Object.assign(exam, await auth('exam_update', { p_id: exam.id, p_patch: p })); examPage(); toast(m); };
  $('#pu').onclick = async (e) => { await saveKeys.now(); run(patch({ is_public: !exam.is_public }, exam.is_public ? 'Nəticələr bağlandı' : 'Nəticələr açıldı'), e.target); };
  if ($('#cp')) $('#cp').onclick = () => navigator.clipboard.writeText(link).then(() => toast('Link kopyalandı'), () => { $('#eb input[readonly]').select(); toast('Linki seçdim, kopyalayın'); });
  $('#ed').onsubmit = (e) => { e.preventDefault(); const f = e.target, set = { ...exam.settings };
    if (B) { set.names = {}; const w = {}; for (const S of SP) { set.names[S.id] = f[`n_${S.id}`].value.trim() || S.name; const i = f[`w_${S.id}`]; if (i && !lock) { const v = nums(i.value, S.n); if (v.length !== S.w.length || v.some((q) => S.k.includes(q))) { toast(`${S.name}: ${S.w.length} yazılı sual olmalıdır, 1 ilə ${S.n} arasında${S.k.length ? `, ${runs(S.k)} kodlaşdırılandır` : ''}`); i.focus(); return; } w[S.id] = v.join(','); } } if (!lock) set.w = w; } else set.penalty = f.p.checked;
    run(patch({ title: f.t.value, exam_date: f.d.value, settings: set }, 'Saxlandı')); };
  $('#de').onclick = () => removeExam(exam, () => { location.hash = 'panel'; });
}

/* ---------- skan və internetsiz növbə ---------- */
const queue = () => store.get('queue', []).filter((q) => q.t === D?.me.id);
const setQueue = (mine) => store.set('queue', [...store.get('queue', []).filter((q) => q.t !== D?.me.id), ...mine]);
const queueNote = () => { const n = D ? queue().length : 0; return n ? `<p class="note">İnternet olmadığı üçün ${n} kart bu telefonda gözləyir. İnternet gələndə göndəriləcək.</p>` : ''; };
const send = (q, replace = false) => auth('result_save', { p_exam: q.exam, p_no: q.no, p_grp: q.grp, p_variant: q.variant, p_sinif: q.sinif, p_answers: q.answers, p_flags: q.flags, p_replace: replace });
let flushing = false;
async function flush() {
  if (flushing || !D || !navigator.onLine) return; flushing = true;
  try { let sent = 0; for (const q of queue()) { if (scanning) break; let r;
    try { r = await send(q); } catch (e) { if (e instanceof NetError || e.message === 'SESSION') break; toast(`${no5(q.no)}: ${e.message}`); r = {}; }
    if (r.status === 'exists') { const y = await confirmBox(`Gözləyən kart: ${no5(q.no)} nömrəsində artıq başqa nəticə var. Yeni skanla əvəz edilsin?`, 'Əvəz et'); if (y) await send(q, true); }
    setQueue(queue().filter((x) => x.k !== q.k)); sent++; }
    if (sent) { toast(`${sent} gözləyən kart göndərildi`); if (exam && !scanning) openExam(exam.id); } } catch { /* sonra yenə yoxlanacaq */ } finally { flushing = false; }
}
addEventListener('online', flush); setInterval(() => { if (D && queue().length) flush(); }, 30000);

// oxunmayan və ya şübhəli başlıq üçün müəllimdən soruşur
const askHead = (r, image, msg) => new Promise((ok) => {
  const d = dialog(`${dh('Kartın başlığını tamamlayın')}<p class="note">${esc(msg)}</p><img alt="Skan olunmuş kart"><form class="list"><label class="f">İş nömrəsi<input type="text" name="n" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}" value="${r.no ? no5(r.no) : ''}" required></label>
    <div class="row"><label class="f grow" ${isB(exam) ? 'hidden' : ''}>Qrup<select name="g" ${isB(exam) ? '' : 'required'}><option value="">Seçin</option>${SUBS.map((x) => `<option value="${x.id}" ${x.id === r.grp ? 'selected' : ''}>${x.label}</option>`).join('')}</select></label><label class="f">Variant<select name="v" required><option value="">Seçin</option>${VARIANTS.map((v) => `<option ${v === r.variant ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <div class="row"><button class="b p">Saxla</button><button type="button" class="b" data-x>Bu kartı burax</button></div></form>`);
  $('img', d).src = image; let v = null;
  $('form', d).onsubmit = (e) => { e.preventDefault(); const f = e.target; if (!+f.n.value) return; v = { no: +f.n.value, grp: isB(exam) ? 'B' : f.g.value, variant: f.v.value }; d.close(); }; d.addEventListener('close', () => ok(v));
});
const askExists = (no, old, image) => new Promise((ok) => {
  const d = dialog(`${dh(`${no5(no)} artıq var`)}<p>Bu iş nömrəsi ilə başqa cavablar saxlanılıb${old ? ` (${fmt(score(exam, old).total)} bal)` : ''}. Şagird nömrəni səhv doldurmuş ola bilər.</p><img alt="Yeni skan olunan kart"><div class="row"><button class="b p" data-a="fix">İş nömrəsini düzəlt</button><button class="b" data-a="rep">Köhnəni əvəz et</button><button class="b" data-x>Bu kartı burax</button></div>`);
  $('img', d).src = image; let v = null; d.querySelectorAll('[data-a]').forEach((b) => { b.onclick = () => { v = b.dataset.a; d.close(); }; }); d.addEventListener('close', () => ok(v));
});
let last = null; // son oxunan kart: blokun arxa üzü ona aid edilir
// yazılı vərəq: iş nömrəsi vərəqdən, blokun arxa üzündə isə bir əvvəlki kartdan götürülür
const askNo = (r, msg) => new Promise((ok) => {
  const list = D.students.filter((s) => results.some((x) => x.work_no === s.work_no)), d = dialog(`${dh('Bu vərəq kimindir?')}<p class="note">${esc(msg)}</p><img alt="Vərəqin şəkli"><form class="list"><label class="f">İş nömrəsi<input type="text" name="n" inputmode="numeric" maxlength="5" pattern="[0-9]{1,5}" value="${r.no ? no5(r.no) : ''}" list="wl" required></label><datalist id="wl">${(list.length ? list : D.students).map((s) => `<option value="${no5(s.work_no)}">${esc(s.full_name)}</option>`).join('')}</datalist><div class="row"><button class="b p">Saxla</button><button type="button" class="b" data-x>Bu vərəqi burax</button></div></form>`);
  $('img', d).src = r.image(); let v = null; $('form', d).onsubmit = (e) => { e.preventDefault(); const n = +e.target.n.value; if (n) { v = n; d.close(); } }; d.addEventListener('close', () => ok(v));
});
async function onSheet(r) {
  let no = r.no;
  if (r.back) { if (last?.back) { no = last.no; last.back = false; } else no = await askNo(r, 'Kartın arxa üzündə iş nömrəsi yoxdur. Hər kartın əvvəl ön, sonra arxa üzünü skan edin, onda özü tapılır.'); } else if (!no || r.flags.some((f) => f.p === 'no')) no = await askNo(r, no ? 'İş nömrəsi aydın deyil, yoxlayın.' : 'İş nömrəsi oxunmadı. Vərəqə baxıb özünüz yazın.');
  if (!no) return null; const { im, map } = r; pg.put(no, r.page, async () => packPage(im, map, 5));
  const s = who(no), notes = [!results.some((x) => x.work_no === no) && 'cavab kartı hələ oxunmayıb', !s && D.students.length && 'bu nömrə siyahıda yoxdur'].filter(Boolean);
  return { warn: !!notes.length, html: `<div class="grow"><b>${esc(s?.full_name || no5(no))}</b><div class="sm mut num">${no5(no)}, ${pageName(r.page)}${notes.length ? '. ' + esc(notes.join(', ')) : ''}</div></div>` };
}
const onPage = (r) => (r.page > 1 ? onSheet(r) : onCard(r));
async function addImage(no, file) { await run(async () => { for await (const p of pagesOf(file)) { const r = readIm(p.im, exam); if (r.ok && r.page > 1) await pg.put(no, r.page, async () => packPage(p.im, r.map, 5)); else await pg.put(no, pg.freeRaw(no), () => packRaw(p.im)); } toast('Şəkil əlavə olundu'); }); }
const thumb = (im) => { const c = document.createElement('canvas'), k = Math.min(1, 900 / Math.max(im.w, im.h)); c.width = im.w * k; c.height = im.h * k; const y = c.getContext('2d'), t = y.createImageData(c.width, c.height); for (let b = 0; b < c.height; b++) for (let a = 0; a < c.width; a++) { const v = im.g[Math.floor(b / k) * im.w + Math.floor(a / k)], z = (b * c.width + a) * 4; t.data[z] = t.data[z + 1] = t.data[z + 2] = v; t.data[z + 3] = 255; } y.putImageData(t, 0, 0); return c.toDataURL('image/jpeg', .7); };
// kompüterdən və ya telefondan bir dəfəyə çoxlu şəkil, PDF
async function uploadDialog() {
  await saveKeys.now(); const d = dialog(`${dh('Şəkilləri yüklə')}<p class="mut">Cavab kartlarının və yazılı vərəqlərin şəkillərini, ya da skanerdən çıxan PDF-i birlikdə seçin. Kimin olduğu və hansı vərəq olduğu özü tapılır.${isB(exam) ? '' : ' Blokda hər kartın əvvəl ön, sonra arxa üzü gəlməlidir.'}</p>
    <label class="drop"><b>Faylları bura atın və ya seçin</b><span class="sm mut">Şəkil (JPG, PNG) və PDF, hamısı birdən</span><span class="b p">Faylları seç</span><input type="file" accept="image/*,.pdf,application/pdf" multiple data-fi></label><p class="num" data-pr hidden></p><div class="ulog" data-lg aria-live="polite"></div>`, true);
  const lg = $('[data-lg]', d), pr = $('[data-pr]', d), dz = $('.drop', d); let busy = false, ok = 0, n = 0, bad = 0; last = null; scanning = true;
  const row = (cls, html) => { const x = document.createElement('div'); x.className = 'ur ' + cls; x.innerHTML = html; lg.prepend(x); return x; };
  const go = async (files) => {
    if (busy || !files.length) return; busy = true; pr.hidden = false; dz.classList.add('off'); const fs = [...files].sort((a, b) => a.name.localeCompare(b.name, 'az', { numeric: true }));
    for (const [i, f] of fs.entries()) {
      if (!d.isConnected) break;
      try { for await (const p of pagesOf(f)) {
        if (!d.isConnected) break; pr.textContent = `Fayl ${i + 1} / ${fs.length}${p.n > 1 ? `, səhifə ${p.i} / ${p.n}` : ''} oxunur…`; await new Promise((q) => setTimeout(q, 20)); n++; const r = readIm(p.im, exam);
        if (r.ok) { const o = await onPage(r); if (o) { ok++; row(o.warn ? 'w' : '', o.html); } else row('w', `<div class="grow">${esc(p.name)}: buraxıldı</div>`); if (pg.n > 3) await pg.q; continue; }
        bad++; const x = row('e', `<div class="grow"><b>${esc(p.name)}</b><div class="sm">Oxunmadı: ${WHY[r.why]}</div></div><button class="b s">Şagirdə əlavə et</button>`), im = p.im;
        $('button', x).onclick = async () => { const no = await askNo({ image: () => thumb(im) }, 'Şəkil olduğu kimi saxlanılacaq və «Yazılılar» bölməsində görünəcək.'); if (!no) return; await pg.put(no, pg.freeRaw(no), () => packRaw(im)); x.className = 'ur'; x.innerHTML = `<div class="grow"><b>${esc(who(no)?.full_name || no5(no))}</b><div class="sm mut">Əlavə şəkil saxlanıldı</div></div>`; };
      } } catch (e) { bad++; row('e', `<div class="grow"><b>${esc(f.name)}</b><div class="sm">${esc(e.message)}</div></div>`); }
    }
    pr.textContent = 'Şəkillər saxlanılır…'; await pg.q; if (d.isConnected) { pr.textContent = `${n} səhifədən ${ok} oxundu${bad ? `, ${bad} oxunmadı` : ''}.`; dz.classList.remove('off'); } busy = false;
  };
  $('[data-fi]', d).onchange = (e) => { const f = [...e.target.files]; e.target.value = ''; go(f); };
  for (const t of ['dragover', 'dragenter', 'dragleave', 'drop']) dz.addEventListener(t, (e) => { e.preventDefault(); dz.classList.toggle('ov', t === 'dragover' || t === 'dragenter'); if (t === 'drop') go([...e.dataTransfer.files]); });
  d.addEventListener('close', () => { scanning = false; if (ok) ui.et = 'res'; if (exam) examPage(); flush(); });
}
async function onCard(r) {
  let replace = false; const img = () => (r.img ||= r.image());
  if (!r.variant && r.grp && VARIANTS.filter((v) => keyState(exam, r.grp, v) !== 'empty').length === 1) { r.variant = VARIANTS.find((v) => keyState(exam, r.grp, v) !== 'empty'); r.flags.push({ p: 'variant', t: 'yoxdur' }); }
  for (;;) {
    if (!r.no || !r.grp || !r.variant || r.fix) {
      const miss = [!r.no && 'iş nömrəsi', !r.grp && 'qrup və ya alt qrup', !r.variant && 'variant'].filter(Boolean).join(', ');
      const v = await askHead(r, img(), miss ? `Oxunmadı: ${miss}. Karta baxıb özünüz yazın.` : 'Düzgün iş nömrəsini yazın.'); if (!v) return null;
      Object.assign(r, v); r.fix = false; r.flags = r.flags.filter((f) => !['no', 'variant', 'qrup', 'alt'].includes(f.p));
    }
    const q = { k: Date.now() + '' + Math.random(), t: D.me.id, exam: exam.id, no: r.no, grp: r.grp, variant: r.variant, sinif: r.sinif, answers: r.answers, flags: r.flags.map(({ p, s, q: n, t }) => ({ p, s, q: n, t })) };
    const old = results.find((x) => x.work_no === r.no); let out, wait = false;
    try { out = await send(q, replace); } catch (e) {
      if (!(e instanceof NetError)) { toast(e.message === 'SESSION' ? 'Giriş müddəti bitib, yenidən daxil olun' : e.message); return null; }
      if (!setQueue([...queue(), q])) { toast('Kart saxlanmadı: telefonda yer yoxdur'); return null; } wait = true; out = { status: 'saved', id: q.k };
    }
    if (out.status === 'exists') { const a = await askExists(r.no, old, img()); if (!a) return null; if (a === 'rep') replace = true; else r.fix = true; continue; }
    const res = { id: out.id, work_no: q.no, grp: q.grp, variant: q.variant, sinif: q.sinif, answers: q.answers, flags: q.flags, scanned_at: new Date().toISOString() };
    if (out.status !== 'same') { results = [res, ...results.filter((x) => x.work_no !== q.no)]; exam.count = results.length; }
    if (r.im && !wait) { const { im, map } = r; pg.put(q.no, 1, async () => packPage(im, map, 4)); } last = { no: q.no, back: !isB(exam) }; flagText.g = q.grp;
    const s = who(q.no), sc = score(exam, res), notes = [out.status === 'same' && 'bu kart artıq skan olunub', wait && 'internet yoxdur, telefonda gözləyir', !s && D.students.length && 'bu nömrə siyahıda yoxdur', sc.noKey && 'cavab açarı natamamdır', q.flags.length && `${new Set(q.flags.map(flagText)).size} yeri yoxlayın`].filter(Boolean);
    return { same: out.status === 'same', warn: !!notes.length, html: `<div class="grow"><b>${esc(s?.full_name || no5(q.no))}</b><div class="sm mut num">${no5(q.no)}, ${isB(exam) ? 'variant' : sub(q.grp).label} ${q.variant}${notes.length ? '. ' + esc(notes.join(', ')) : ''}</div></div><span class="big num">${fmt(sc.total)}</span>` };
  }
}
async function startScan() {
  if (!anyKey() && !(await confirmBox('Bu sınağın cavab açarı hələ yazılmayıb. Kartları indi skan edib açarı sonra da yaza bilərsiniz, ballar özü hesablanacaq.', 'Açarsız skan et'))) return;
  await saveKeys.now(); scanning = true; ui.et = 'res';
  last = null; openScanner({ title: exam.title, exam, onCard: onPage, onClose: async () => { scanning = false; if (pg.n) { toast('Şəkillər saxlanılır…'); await pg.q; } if (exam) examPage(); flush(); } });
}

/* ---------- şagirdlər ---------- */
function students() {
  const l = D.lists.find((x) => x.id === ui.list) || D.lists[0]; ui.list = l?.id || null; const ss = D.students.filter((s) => s.list_id === l?.id);
  shell(`${band('Şagirdlər', 'Wordora şagirdləri. Hər birinin daimi iş nömrəsi var', { stats: [['Sinif', D.lists.length], ['Şagird', D.students.length]], acts: '<button class="b p" id="nl" hidden>Yeni siyahı</button>' })}
  ${l ? `<div class="seg" role="group" aria-label="Siyahılar">${D.lists.map((x) => `<button data-l="${x.id}" aria-pressed="${x.id === l.id}">${esc(x.name)} <small>${D.students.filter((s) => s.list_id === x.id).length}</small></button>`).join('')}</div>
  <div class="cols rv"><aside class="list"><div class="box" hidden><h2>Şagirdlər özləri yazılsın</h2>${l.join_open ? `<p class="mut">Linki sinfin qrupuna göndərin və ya QR kodu lövhədə göstərin. Şagird ad, soyadını yazır və iş nömrəsini özü alır.</p><div class="note ok">Qeydiyyat kodu: <b class="num" style="font-size:1.25rem;letter-spacing:.08em">${l.join_code}</b></div><label class="f">Link<input type="text" readonly value="${esc(joinLink(l.join_code))}"></label><div class="row"><button class="b p" id="js">Linki göndər</button><button class="b" id="jq">QR kodu göstər</button><button class="b" id="jr">Siyahını yenilə</button><button class="b d" id="jo">Qeydiyyatı bağla</button></div>` : `<p class="mut">Adları siz yazmırsınız: şagird linki açır, ad, soyadını yazır və iş nömrəsini özü alır.</p><div><button class="b p" id="jo">Qeydiyyatı aç</button></div>`}</div>
  <div class="box"><h2>İş nömrəsi necə verilir?</h2><p class="mut">Wordora-da təsdiqlənən hər şagird avtomatik iş nömrəsi alır və sinfinin siyahısına düşür. Şagird nömrəsini portalında görür. Adlı kart çap edəndə nömrə karta özü yazılır.</p></div>
  <div class="box" hidden><h2>Excel faylından əlavə et</h2><p class="mut">Şagirdlərin ad, soyadı olan .xlsx faylını seçin. Adlar özü tapılır, iş nömrələri özü verilir.</p><div><label class="b p">Excel faylı seç<input type="file" id="xf" accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" hidden></label></div></div>
  <form class="box" id="ad" hidden><h2>Adları özüm yazım</h2><p class="mut">Hər sətrə bir ad, soyad yazın. İş nömrəsi avtomatik verilir.</p><textarea name="n" rows="4" aria-label="Ad və soyadlar" placeholder="Məmmədov Əli&#10;Həsənova Leyla" required></textarea><div><button class="b p">Əlavə et</button></div></form></aside>
  <div class="list"><div class="row sp"><h2>${esc(l.name)}, ${ss.length} şagird</h2><span class="row">${ss.length ? '<button class="b s" id="lx">Excel yüklə</button><button class="b s" id="lp">Çap et</button><button class="b s" id="cy">Kopyala</button>' : ''}<button class="ib" id="rl" hidden aria-label="Siyahının adını dəyiş" title="Siyahının adını dəyiş">${IC.edit}</button><button class="ib d" id="dl" hidden aria-label="Siyahını sil" title="Siyahını sil">${IC.del}</button></span></div>
  ${ss.length ? `<div class="tw"><table><thead><tr><th>İş nömrəsi</th><th>Ad, soyad</th><th></th></tr></thead><tbody>${ss.map((s) => `<tr><td>${wn(s.work_no)}</td><td class="name">${esc(s.full_name)}${s.self ? ' <span class="tag">özü yazılıb</span>' : ''}</td><td></td></tr>`).join('')}</tbody></table></div>` : empty('Bu siyahıda hələ şagird yoxdur.')}</div></div>`
    : empty('Hələ təsdiqlənmiş şagird yoxdur. Wordora-da şagird təsdiqlənəndə burada görünəcək.')}`, 'students');
  const nameDlg = (t, v, cb) => { const d = dialog(`${dh(t)}<form class="list"><label class="f">Siyahının adı<input type="text" name="t" maxlength="80" value="${esc(v)}" required></label><button class="b p">Saxla</button></form>`); $('form', d).onsubmit = (e) => { e.preventDefault(); run(async () => { await cb(e.target.t.value); await load(); d.close(); students(); }, $('.p', d)); }; };
  $('#nl').onclick = () => nameDlg('Yeni siyahı', '', async (n) => { ui.list = await auth('list_save', { p_id: null, p_name: n }); });
  if (!l) return;
  app.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => { ui.list = b.dataset.l; students(); }; });
  $('#jo').onclick = (e) => run(async () => { await auth('list_join', { p_id: l.id, p_open: !l.join_open }); await load(); students(); toast(l.join_open ? 'Qeydiyyat bağlandı' : 'Qeydiyyat açıldı'); }, e.target);
  if (l.join_open) {
    const link = joinLink(l.join_code), copy = () => navigator.clipboard.writeText(link).then(() => toast('Link kopyalandı'), () => toast('Linki əl ilə kopyalayın'));
    $('#js').onclick = () => { if (navigator.share) navigator.share({ title: 'Wordora — cavab kartı qeydiyyatı', text: `${l.name}: linkə daxil ol, ad, soyadını yaz və iş nömrəni al.`, url: link }).catch((e) => { if (e.name !== 'AbortError') copy(); }); else copy(); };
    $('#jr').onclick = (e) => run(async () => { const n = D.students.length; await load(); students(); toast(D.students.length > n ? `${D.students.length - n} yeni şagird` : 'Yeni şagird yoxdur'); }, e.target);
    $('#jq').onclick = (e) => run(async () => { const q = (await loadQr())(0, 'M'); q.addData(link); q.make(); const d = dialog(`${dh(esc(l.name) + ': qeydiyyat')}<div id="qr" style="max-width:min(100%,60vh);width:100%;margin:auto">${q.createSvgTag({ cellSize: 8, margin: 16, scalable: true })}</div><p style="text-align:center">Telefonun kamerası ilə oxudun. Kod: <b class="num" style="font-size:1.4rem;letter-spacing:.08em">${l.join_code}</b></p>`, true); d.addEventListener('close', () => run(async () => { await load(); if (ui.tab === 'students' && !exam) students(); })); }, e.target);
  }
  $('#rl').onclick = () => nameDlg('Siyahının adını dəyiş', l.name, (n) => auth('list_save', { p_id: l.id, p_name: n }));
  $('#dl').onclick = async () => { if (await confirmBox(`«${l.name}» siyahısı və ${ss.length} şagirdi silinsin? Skan olunmuş nəticələr qalır, amma adları görünməyəcək.`, 'Siyahını sil')) run(async () => { await auth('list_delete', { p_id: l.id }); await load(); students(); }); };
  $('#ad').onsubmit = (e) => { e.preventDefault(); const names = e.target.n.value.split('\n').map((x) => x.replace(/\t+/g, ' ').replace(/^\s*\d+[.)\s]\s*/, '').trim()).filter(Boolean); run(async () => { const n = await auth('students_add', { p_list: l.id, p_names: names }); await load(); students(); toast(`${n} şagird əlavə olundu`); }, $('.p', e.target)); };
  $('#xf').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) run(async () => {
    toast('Fayl oxunur…'); const all = await readNames(f), have = new Set(ss.map((s) => s.full_name.toLocaleLowerCase('az'))), names = all.filter((n) => !have.has(n.toLocaleLowerCase('az'))), dup = all.length - names.length;
    if (!names.length) { toast(`Fayldakı ${all.length} şagirdin hamısı bu siyahıda artıq var`); return; }
    const d = dialog(`${dh(`${names.length} şagird tapıldı`)}<p class="mut">«${esc(l.name)}» siyahısına əlavə olunacaq.${dup ? ` ${dup} şagird siyahıda artıq var, onları buraxdım.` : ''} Adları yoxlayın, artıq sətir varsa silin.</p><form class="list"><textarea name="n" rows="12" aria-label="Tapılan adlar">${esc(names.join('\n'))}</textarea><button class="b p">Əlavə et və iş nömrəsi ver</button></form>`);
    $('form', d).onsubmit = (ev) => { ev.preventDefault(); const v = ev.target.n.value.split('\n').map((x) => x.trim()).filter(Boolean); run(async () => { let n = 0; for (let i = 0; i < v.length; i += 500) n += await auth('students_add', { p_list: l.id, p_names: v.slice(i, i + 500) }); await load(); d.close(); students(); toast(`${n} şagirdə iş nömrəsi verildi`); $('#lx')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, $('.p', d)); };
  }); };
  if ($('#lx')) { $('#lx').onclick = (e) => run(() => exportList(l.name, ss), e.target);
    $('#lp').onclick = () => printPage(`<section><h1>${esc(l.name)}</h1><p>Şagirdlərin iş nömrələri, ${ss.length} nəfər</p><table><thead><tr><th>№</th><th class="l">Ad, soyad</th><th>İş nömrəsi</th></tr></thead><tbody>${ss.map((s, i) => `<tr><td>${i + 1}</td><td class="l">${esc(s.full_name)}</td><td><b>${no5(s.work_no)}</b></td></tr>`).join('')}</tbody></table></section>`); }
  if ($('#cy')) $('#cy').onclick = () => navigator.clipboard.writeText(ss.map((s) => `${no5(s.work_no)}\t${s.full_name}`).join('\n')).then(() => toast('Kopyalandı, Excel və ya WhatsApp-a yapışdırın'), () => toast('Kopyalanmadı'));
  app.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { const s = D.students.find((x) => x.id === b.dataset.s); const d = dialog(`${dh('Şagird')}<form class="list"><label class="f">Ad, soyad<input type="text" name="n" value="${esc(s.full_name)}" maxlength="120" required></label><label class="f">İş nömrəsi<input type="text" inputmode="numeric" pattern="[0-9]{1,5}" name="w" value="${no5(s.work_no)}" maxlength="5" required></label><div class="row sp"><button class="b p">Saxla</button><button type="button" class="b d" data-del>Şagirdi sil</button></div></form>`);
    const end = async () => { await load(); d.close(); students(); };
    $('form', d).onsubmit = (e) => { e.preventDefault(); run(async () => { await auth('student_save', { p_id: s.id, p_name: e.target.n.value, p_no: +e.target.w.value }); await end(); }, $('.p', d)); };
    $('[data-del]', d).onclick = async () => { if (await confirmBox(`${s.full_name} siyahıdan silinsin?`, 'Sil')) run(async () => { await auth('student_delete', { p_id: s.id }); await end(); }); }; }; });
}

/* ---------- admin və hesab ---------- */
const TS = { pending: '<span class="tag w">Təsdiq gözləyir</span>', active: '<span class="tag ok">Aktiv</span>', blocked: '<span class="tag bad">Bağlı</span>' };
async function teachers() {
  shell(`${band('Müəllimlər', 'Müəllimlər bir-birinin məlumatını görmür', { stats: [['Müəllim', '–'], ['Şagird', '–'], ['Sınaq', '–'], ['Kart', '–']], acts: '<button class="b" id="as">Bütün şagirdlər, Excel</button><button class="b p" id="ar">Bütün nəticələr, Excel</button>' })}
  <div class="seg" role="group" aria-label="Bölmə">${[['list', 'Müəllimlər'], ['exams', 'Bütün sınaqlar']].map(([k, l]) => `<button data-tt="${k}" aria-pressed="${ui.tt === k}">${l}</button>`).join('')}</div><div id="tl" class="list">${skel}</div>`, 'teachers');
  app.querySelectorAll('[data-tt]').forEach((b) => { b.onclick = () => { ui.tt = b.dataset.tt; teachers(); }; });
  const ts = await run(() => auth('admin_teachers')); if (!ts || !$('#tl')) return; D.pending = ts.filter((t) => t.status === 'pending').length;
  app.querySelectorAll('.bs dd').forEach((d, i) => { d.textContent = [ts.length, ...['students', 'exams', 'results'].map((k) => ts.reduce((n, t) => n + t[k], 0))][i]; });
  const collect = async (need) => { const out = []; for (const t of ts.filter((x) => x[need])) { toast(`${t.full_name} yüklənir…`); out.push(await auth('admin_teacher', { p_id: t.id })); } return out; };
  $('#as').onclick = (e) => run(async () => { const vs = await collect('students'); if (!vs.length) { toast('Hələ şagird yoxdur'); return; } await exportList('Bütün müəllimlər', vs.flatMap((v) => v.students.map((s) => ({ ...s, list: v.lists.find((l) => l.id === s.list_id)?.name || '', teacher: v.teacher.full_name })))); toast('Excel hazırdır'); }, e.target);
  $('#ar').onclick = (e) => run(async () => { const rows = []; for (const v of await collect('results')) for (const x of v.exams.filter((q) => q.count)) (await auth('admin_results', { p_exam: x.id })).forEach((r) => rows.push({ r, exam: x, sc: score(x, r), s: find(v, r.work_no), teacher: v.teacher })); if (!rows.length) { toast('Hələ skan olunmuş nəticə yoxdur'); return; } await exportAll(rows); toast('Excel hazırdır'); }, e.target);
  if (ui.tt === 'exams') {
    const xs = await run(() => auth('admin_exams')); if (!xs || !$('#tl')) return;
    $('#tl').innerHTML = xs.length ? `<div class="rows">${xs.map((x) => `<div class="ri"><button class="item" data-go="muellim/${x.teacher_id}/${x.id}">${day(x.exam_date)}<span class="grow"><b>${esc(x.title)}</b><span class="sm mut">${esc(x.teacher)}, ${isB(x) ? 'buraxılış, ' : ''}${dateAz(x.exam_date)}</span></span><span class="tag num">${x.count} kart</span>${CHEV}</button></div>`).join('')}</div>` : empty('Müəllimlər hələ sınaq yaratmayıb.'); go(); return;
  }
  const nc = (n, l) => `<span class="nc ${n ? '' : 'z'}"><b class="num">${n}</b> <small>${l}</small></span>`;
  $('#tl').innerHTML = `<div class="rows tch2">${ts.map((t) => `<div class="ri" data-id="${t.id}"><button class="item" data-go="muellim/${t.id}">${avatar(t.full_name)}<span class="grow"><b>${esc(t.full_name)}${t.role === 'admin' ? ' <span class="tag i">Admin</span>' : ''}</b><span class="sm mut">${esc(t.login)}${t.school ? ', ' + esc(t.school) : ''}</span><span class="sm mut">Son giriş: ${ago(t.last_login)}</span></span><span class="ncs">${nc(t.students, 'şagird')} ${nc(t.exams, 'sınaq')} ${nc(t.results, 'kart')}</span>${TS[t.status]}${CHEV}</button>${t.status === 'pending' ? '<span class="row pa"><button class="b s p" data-a="active">Təsdiq et</button><button class="b s d" data-a="reject">Rədd et</button></span>' : ''}</div>`).join('')}</div><p class="sm mut">Şagirdlərini və nəticələrini görmək üçün müəllimin adına vurun.</p>`; go();
  app.querySelectorAll('[data-a]').forEach((b) => { b.onclick = async () => { if (await teacherAct(ts.find((x) => x.id === b.closest('[data-id]').dataset.id), b.dataset.a, b)) teachers(); }; });
}
const go = () => app.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => { location.hash = b.dataset.go; }; });
async function teacherAct(t, a, btn) {
  if (a === 'pass') { const d = dialog(`${dh('Yeni şifrə')}<p>${esc(t.full_name)} üçün yeni şifrə yazın və özünə bildirin.</p><form class="list"><label class="f">Yeni şifrə<input type="text" name="p" minlength="6" autocomplete="off" required></label><button class="b p">Təyin et</button></form>`); $('form', d).onsubmit = (e) => { e.preventDefault(); run(async () => { await auth('admin_password', { p_id: t.id, p_new: e.target.p.value }); d.close(); toast('Şifrə dəyişdi'); }); }; return false; }
  if (a === 'reject' && !(await confirmBox(`${t.full_name} üçün müraciət silinsin?`, 'Rədd et'))) return false;
  if (a === 'role' && t.role !== 'admin' && !(await confirmBox(`${t.full_name} admin olsun? O, bütün müəllimlərin şagird və nəticələrini görəcək, müəllimləri təsdiq edə, bağlaya və silə biləcək.`, 'Admin et'))) return false;
  if (a === 'delete' && !(await confirmBox(`${t.full_name} silinsin? Onun bütün siyahıları, ${t.students} şagirdi, ${t.exams} sınağı və ${t.results} nəticəsi də silinəcək. Geri qaytarmaq olmur. Yalnız girişini dayandırmaq üçün «Bağla» kifayətdir.`, 'Müəllimi sil'))) return false;
  return run(async () => { if (a === 'reject') await auth('admin_reject', { p_id: t.id }); else if (a === 'delete') await auth('admin_delete', { p_id: t.id }); else await auth('admin_set', { p_id: t.id, p_status: a === 'role' ? null : a, p_role: a === 'role' ? (t.role === 'admin' ? 'teacher' : 'admin') : null });
    await load(); toast({ reject: 'Müraciət silindi', delete: 'Müəllim silindi', active: 'Hesab aktivdir', blocked: 'Hesab bağlandı', role: 'Rol dəyişdi' }[a]); return true; }, btn);
}

/* ---------- admin: bir müəllimin məlumatı ---------- */
async function openTeacher(id, eid) {
  exam = null; ui.tab = 'teachers';
  if (V?.teacher.id !== id || !eid) { V = null; shell(skel, 'teachers'); const v = await run(() => auth('admin_teacher', { p_id: id })); if (!v) { location.hash = 'panel'; return; } V = v; }
  if (!eid) { teacherPage(); return; }
  exam = V.exams.find((e) => e.id === eid); if (!exam) { location.hash = 'muellim/' + id; return; }
  results = []; newPages(); ui.fg = ui.fl = ui.fs = ''; adminExam(true); const P = pg;
  const r = await run(async () => { const [a] = await Promise.all([auth('admin_results', { p_exam: eid }), P.load().catch(() => {})]); return a; }); if (r && exam?.id === eid) { results = r; adminExam(); }
}
function adminExam(loading) {
  shell(`${band(esc(exam.title), `Müəllim: ${esc(V.teacher.full_name)}, ${dateAz(exam.exam_date)}`, { back: `<a class="bk" href="#muellim/${V.teacher.id}">${esc(V.teacher.full_name)}</a>` })}<div id="eb" class="list"></div>`, 'teachers'); resTab(loading);
}
function teacherPage() {
  const t = V.teacher, total = V.exams.reduce((n, e) => n + e.count, 0), full = { ...t, students: V.students.length, exams: V.exams.length, results: total };
  const acts = t.id === D.me.id ? [] : [t.status === 'active' ? ['blocked', 'Bağla'] : ['active', t.status === 'pending' ? 'Təsdiq et' : 'Yenidən aç'], ...(t.status === 'active' ? [['role', t.role === 'admin' ? 'Adminlikdən çıxar' : 'Admin et'], ['pass', 'Yeni şifrə']] : []), ['delete', 'Müəllimi sil']];
  shell(`${band(esc(t.full_name), `${esc(t.login)}${t.school ? ', ' + esc(t.school) : ''}`, { back: '<a class="bk" href="#panel">Bütün müəllimlər</a>', av: avatar(t.full_name, 'xl'), tag: TS[t.status], stats: [['Şagird', full.students], ['Sınaq', full.exams], ['Yoxlanan kart', total]] })}
  ${acts.length ? `<div class="row">${acts.map(([k, l]) => `<button class="b s ${k === 'delete' ? 'd' : ''}" data-a="${k}">${l}</button>`).join('')}</div>` : ''}
  <div class="seg" role="group" aria-label="Bölmə">${[['exams', 'Nəticələr'], ['students', 'Şagirdlər']].map(([k, l]) => `<button data-vt="${k}" aria-pressed="${ui.vt === k}">${l}</button>`).join('')}</div><div id="vb" class="list"></div>`, 'teachers');
  app.querySelectorAll('[data-vt]').forEach((b) => { b.onclick = () => { ui.vt = b.dataset.vt; teacherPage(); }; });
  app.querySelectorAll('[data-a]').forEach((b) => { b.onclick = async () => { const a = b.dataset.a; if (await teacherAct(full, a, b)) { if (a === 'delete') { V = null; location.hash = 'panel'; } else openTeacher(t.id); } }; });
  if (ui.vt === 'exams') { $('#vb').innerHTML = V.exams.length ? `<div class="rows">${V.exams.map((e) => `<div class="ri"><button class="item" data-go="muellim/${t.id}/${e.id}">${day(e.exam_date)}<span class="grow"><b>${esc(e.title)}</b><span class="sm mut">${isB(e) ? KINDS[kindOf(e)].name + ', ' : ''}${dateAz(e.exam_date)}</span></span><span class="tag num">${e.count} kart</span>${CHEV}</button></div>`).join('')}</div>` : empty('Bu müəllim hələ sınaq yaratmayıb.'); go(); return; }
  const all = V.students.map((s) => ({ ...s, list: V.lists.find((l) => l.id === s.list_id)?.name || '' }));
  $('#vb').innerHTML = all.length ? `<div class="row"><select id="vl" style="width:auto;max-width:240px" aria-label="Siyahı"><option value="">Bütün siyahılar</option>${V.lists.map((l) => `<option value="${l.id}">${esc(l.name)}</option>`).join('')}</select><span class="grow"></span><button class="b" id="vp">Çap et</button><button class="b" id="vx">Excel yüklə</button></div><div class="tw"><table><thead><tr><th>İş nömrəsi</th><th>Ad, soyad</th><th>Siyahı</th></tr></thead><tbody id="vt"></tbody></table></div>` : empty('Bu müəllim hələ şagird əlavə etməyib.');
  if (!all.length) return;
  const sel = () => all.filter((s) => !$('#vl').value || s.list_id === $('#vl').value), draw = () => { $('#vt').innerHTML = sel().map((s) => `<tr><td>${wn(s.work_no)}</td><td class="name">${esc(s.full_name)}</td><td>${esc(s.list)}</td></tr>`).join(''); };
  $('#vl').onchange = draw; draw(); $('#vx').onclick = (e) => run(() => exportList(t.full_name, sel()), e.target);
  $('#vp').onclick = () => printPage(`<section><h1>${esc(t.full_name)}</h1><p>Şagirdlər, ${sel().length} nəfər</p><table><thead><tr><th>№</th><th class="l">Ad, soyad</th><th>Siyahı</th><th>İş nömrəsi</th></tr></thead><tbody>${sel().map((s, i) => `<tr><td>${i + 1}</td><td class="l">${esc(s.full_name)}</td><td>${esc(s.list)}</td><td><b>${no5(s.work_no)}</b></td></tr>`).join('')}</tbody></table></section>`);
}
function account() {
  shell(`${band(esc(D.me.full_name), `${esc(D.me.login)}${D.me.school ? ', ' + esc(D.me.school) : ''}`, { av: avatar(D.me.full_name, 'xl'), acts: '<button class="b" id="lo">Çıxış</button>' })}
  <div class="two"><div class="box"><h2>Görünüş</h2><p class="mut">Seçim bu cihazda saxlanılır.</p>${themeSeg()}</div>
  <form class="box" id="pw"><h2>Şifrəni dəyiş</h2><label class="f">Köhnə şifrə<input type="password" name="o" autocomplete="current-password" required></label><label class="f">Yeni şifrə<input type="password" name="n" minlength="6" autocomplete="new-password" required></label><div><button class="b p">Dəyiş</button></div></form></div>`, 'me');
  $('#lo').onclick = async () => { const n = queue().length; if (n && !(await confirmBox(`${n} kart hələ göndərilməyib. Çıxsanız, yenidən daxil olanda göndəriləcək.`, 'Çıx'))) return; await run(() => auth('logout')); store.set('token', null); D = null; V = null; exam = null; location.hash = ''; home(); };
  $('#pw').onsubmit = (e) => { e.preventDefault(); const f = e.target; run(async () => { await auth('password', { p_old: f.o.value, p_new: f.n.value }); f.reset(); toast('Şifrə dəyişdi'); }, $('.p', f)); };
}

/* ---------- ünvanlar ---------- */
async function route() {
  const [p, id, eid] = location.hash.slice(1).split('/');
  if (p === 'q' && id) { joinPage(decodeURIComponent(id).slice(0, 6)); return; }
  if (!store.get('token') && !route.wd) {   // Wordora girişi: admin — panel, şagird — öz nəticələri
    route.wd = true; const r = await wordoraLogin(store);
    if (r === null) { location.href = '../login.html'; return; }
  }
  if (!store.get('token')) { studentPage(); return; }
  if (!D) { const ok = await run(async () => { await load(); return true; }); if (!ok) { if (store.get('token')) app.innerHTML = '<p class="boot">Bağlantı alınmadı. <button class="b" onclick="location.reload()">Yenidən yoxla</button></p>'; return; } }
  if (p === 'muellim' && id && D.me.role === 'admin') { openTeacher(id, eid); return; }
  V = null; if (p === 'sinaq' && id) openExam(id); else { exam = null; panel(); }
}
addEventListener('hashchange', route);
addEventListener('beforeunload', (e) => { if (saveT || pg?.n) { if (saveT) saveKeys.now(); e.preventDefault(); } });
route();
