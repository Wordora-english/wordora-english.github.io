// Hər şagird üçün ayrıca nəticə vərəqi (çap və ya PDF): düz cavab yaşıl, səhv qırmızı, DİM-in nəticə səhifəsindəki kimi
import { score, fmt, fmt2, no5, dateAz, sub, mText, wLab, wVal } from './model.js?v=7';
import { esc } from './view.js?v=13';
const Y = `<img src="${location.origin}/assets/img/logo-icon.png" width="34" height="34" alt="Wordora">`;
const cell = (n, key, given, st, wide = '') => `<div class="rc ${wide} ${st}"><i>${n}</i><span>${key}</span><b>${given}</b></div>`;
const ST = { right: 'g', wrong: 'r', blank: 'e', half: 'h', nokey: '' };
export function report(exam, res, name, teacher) {
  const sc = score(exam, res), blok = sc.max === 400;
  return `<section class="rp"><header>${Y}<div class="rg"><b>${esc(exam.title)}</b><span>${dateAz(exam.exam_date)}${teacher ? ', müəllim: ' + esc(teacher) : ''}</span></div><div class="rt"><b>${fmt(sc.total)}</b><span>/ ${sc.max} bal</span></div></header>
  <div class="ri2"><div><span>Ad, soyad</span><b>${esc(name || '')}</b></div><div><span>İş nömrəsi</span><b>${no5(res.work_no)}</b></div><div><span>${blok ? 'Qrup' : 'İmtahan'}</span><b>${blok ? sub(res.grp).label : 'İngilis dili' + (res.sinif ? `, ${res.sinif}-${res.sinif === 9 ? 'cu' : 'ci'} sinif` : '')}</b></div><div><span>Variant</span><b>${res.variant}</b></div></div>
  <table class="rs"><thead><tr><th class="l">Bölmə</th><th>Düz</th><th>Səhv</th><th>Boş</th><th>Kodlaşdırılan</th><th>Yazılı</th><th>Nisbi bal (100)</th>${blok ? '<th>Əmsal</th>' : ''}<th>Bal</th></tr></thead><tbody>${sc.subjects.map((s) => { const k = s.S.k.length + (s.S.m ? 1 : 0) + (s.S.t ? 1 : 0); return `<tr><td class="l"><b>${esc(s.name)}</b></td><td>${s.right}</td><td>${s.wrong}</td><td>${s.blank}</td><td>${k ? `${fmt(s.coded)} / ${k}` : '–'}</td><td>${s.unmarked === s.S.w.length && s.S.w.length ? 'yoxlanmayıb' : `${fmt2(s.written)} / ${s.S.e ? 5 : s.S.w.length}`}</td><td>${fmt(s.rel)}</td>${blok ? `<td>${fmt(s.coef)}</td>` : ''}<td><b>${fmt2(s.points)}</b> / ${s.S.max}</td></tr>`; }).join('')}</tbody></table>
  ${sc.subjects.map((s, i) => { const a = res.answers[i] || {}, S = s.S, out = [];
    S.c.forEach((n, q) => { const g = a.c?.[q] || '-', k = s.key.c[q]; out.push([n, cell(n, k === '-' ? '' : k === '*' ? '★' : k, g === '-' ? '' : g === '*' ? '2 cav.' : g, ST[s.c[q]])]); });
    S.k.forEach((n, q) => out.push([n, cell(n, s.key.k[q] === '*' ? '★' : esc(s.key.k[q]), esc(a.k?.[q] || ''), ST[s.k[q]], 'w2')]));
    if (S.m) out.push([S.m, cell(S.m, s.key.m === '***' ? '★' : mText(s.key.m), mText(a.m), ST[s.m], 'w4')]);
    if (S.t) out.push([S.t, cell(S.t, s.key.t.replace(/\*/g, '★'), (a.t || '').replace(/-/g, '·'), ST[s.t], 'w2')]);
    S.w.forEach((n, q) => { const v = a.w?.[q], star = s.key.w[q] === '*', x = star ? 1 : v == null ? null : wVal(S, v) / (S.e ? 5 : 1); out.push([n, cell(n, 'yazılı', star ? '★' : v == null ? '?' : wLab(S)[v] + (S.e ? ' / 5' : ''), x == null ? 'e' : x >= .999 ? 'g' : x > 0 ? 'h' : 'r', 'w2')]); });
    return `<h3>${esc(s.name)} <span>${fmt(s.rel)} / 100</span></h3><div class="rr"><div class="rc lg"><i>№</i><span>Açar</span><b>Cavab</b></div>${out.sort((x, y) => x[0] - y[0]).map((x) => x[1]).join('')}</div>`; }).join('')}
  <footer><span class="k g"></span>düz <span class="k r"></span>səhv <span class="k h"></span>qismən <span class="k e"></span>boş və ya yoxlanmayıb<span class="rq">★ sual səhvdir, hamıya düz sayılır</span></footer></section>`;
}
