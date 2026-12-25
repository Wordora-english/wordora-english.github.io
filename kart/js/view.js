// Ortaq görünüşlər: nəticə kartı (düz yaşıl, səhv qırmızı) və bal xülasəsi
import { LETTERS, fmt, fmt2, no5, sub, score, mRows, wLab } from './model.js?v=6';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function summary(sc) {
  const w = (s) => (!s.S.w.length ? '' : `, ${s.S.e ? 'yazı işi' : 'yazılı'} ${s.unmarked === s.S.w.length ? 'yoxlanmayıb' : fmt(Math.round(s.written * 100) / 100) + '/' + (s.S.e ? 5 : s.S.w.length)}`), k = (s) => s.S.k.length + (s.S.m ? 1 : 0) + (s.S.t ? 1 : 0);
  return `<div class="score"><span class="big num">${fmt(sc.total)}</span><span class="mut">/ ${sc.max} bal</span></div>
  <div class="d40" role="img" aria-label="${fmt(sc.total)} bal, ${sc.max}-dən">${[...Array(sc.max / 10)].map((_, i) => `<i style="--i:${i};--f:${Math.max(0, Math.min(1, sc.total / 10 - i)).toFixed(2)}"></i>`).join('')}</div>
  <div class="subs">${sc.subjects.map((s) => `<div><div class="row sp"><b>${esc(s.name)}</b><b class="num">${fmt(s.rel)}</b></div><i class="sb2" style="--w:${Math.max(0, Math.min(100, s.rel)).toFixed(1)}%"></i>
    <div class="sm mut num">Düz ${s.right}, səhv ${s.wrong}, boş ${s.blank}<br>${k(s) ? `Kodlaşdırılan ${fmt(s.coded)}/${k(s)}${w(s)}` : w(s).slice(2).replace(/^./, (c) => c.toLocaleUpperCase('az'))}${s.S.max !== 100 || s.S.div === 33 ? `<br>Əmsal ${fmt(s.coef)} → ${fmt2(s.points)} bal` : ''}</div></div>`).join('')}</div>`;
}
const STAR = '<span class="tag ok">★ sual səhvdir, düz sayılır</span>';
// edit: müəllim dairəyə toxunub oxunan cavabı düzəldə bilir
export function cardView(exam, res, edit = false) {
  const sc = score(exam, res), T = edit ? 'button' : 'span';
  const o = (cls, txt, d) => `<${T} class="o ${cls}"${edit ? ` type="button" data-e="${d}"` : ''}>${txt}</${T}>`;
  return sc.subjects.map((s, i) => {
    const a = res.answers[i] || {}, S = s.S;
    const closed = S.c.map((n, q) => {
      const g = a.c?.[q] || '-', k = s.key.c[q], st = s.c[q];
      return `<div class="q"><span>${n}</span>${[...LETTERS].map((L) => {
        let c = ''; if (g === L) c = st === 'right' ? 'g' : st === 'nokey' ? 'n' : 'r'; else if (k === L) c = 'a';
        return o(c, L, `c.${i}.${q}.${L}`);
      }).join('')}${k === '*' ? '<span class="tag ok" title="Sual səhvdir, hamıya düz sayılır">★</span>' : g === '*' ? '<span class="tag bad">2 cavab</span>' : ''}</div>`;
    }).join('');
    const kod = S.k.map((n, q) => {
      const g = a.k?.[q] || '', st = s.k[q], cls = st === 'right' ? 'g' : st === 'wrong' ? 'r' : '', key = s.key.k[q];
      return `<div class="kq"><span>${n}</span>${edit ? `<input type="text" inputmode="decimal" class="${cls}" data-ek="${i}.${q}" value="${esc(g)}" aria-label="Sual ${n}" maxlength="6">`
        : `<div class="ans ${cls}">${esc(g) || '<span class="mut">boş</span>'}${key === '*' ? '<small>★ düz sayılır</small>' : st !== 'right' && key ? `<small>Düzgün: ${esc(key.replace(/\//g, ' və ya '))}</small>` : ''}</div>`}</div>`;
    }).join('');
    const gm = mRows(a.m), km = mRows(s.key.m), tag = (st) => (st === 'right' ? '<span class="tag ok">düz, 1 bal</span>' : st === 'half' ? '<span class="tag w">3 düz, 0,5 bal</span>' : st === 'wrong' ? '<span class="tag bad">0 bal</span>' : st === 'blank' ? '<span class="tag">boş</span>' : '');
    const mt = !S.m ? '' : `<div class="m3"><div class="lbl">${S.m}, uyğunluq ${s.key.m === '***' ? STAR : tag(s.m)}</div>${[0, 1, 2].map((r) => `<div class="q"><span>${r + 1}</span>${[...'abcde'].map((L) => {
      const g = gm[r].includes(L), k = km[r].includes(L); let c = ''; if (g) c = s.m === 'nokey' ? 'n' : k || s.key.m === '***' ? 'g' : 'r'; else if (k) c = 'a';
      return o(c, L, `m.${i}.${r}.${L}`);
    }).join('')}</div>`).join('')}</div>`;
    const tf = !S.t ? '' : `<div class="m3"><div class="lbl">${S.t}, doğru və ya yanlış ${tag(s.t)}</div>${[0, 1, 2, 3].map((r) => `<div class="q"><span>${S.t}.${r + 1}</span>${['A', 'B'].map((L) => { const g = a.t?.[r] === L, k = s.key.t[r]; let c = ''; if (g) c = k === '-' ? 'n' : k === L || k === '*' ? 'g' : 'r'; else if (k === L) c = 'a'; return o(c, L, `t.${i}.${r}.${L}`); }).join('')}${s.key.t[r] === '*' ? '<span class="tag ok">★</span>' : ''}</div>`).join('')}</div>`;
    const wr = !S.w.length ? '' : `<div class="m3 wr"><div class="lbl">${S.e ? 'Yazı işi, 5 baldan' : 'Yazılı, müəllimin qiyməti'}</div>${S.w.map((n, q) => `<div class="q ${S.e ? 'es' : ''}"><span>${n}</span>${s.key.w[q] === '*' ? STAR : wLab(S).map((L, v) => o(a.w?.[q] === v ? 'on' : '', L, `w.${i}.${q}.${v}`)).join('')}</div>`).join('')}</div>`;
    return `<section class="sub"><div class="row sp"><h3>${esc(s.name)}</h3><b class="num">${fmt(s.rel)} / 100</b></div>
      <div class="qs">${closed}</div>${kod ? `<div class="kv">${kod}</div>` : ''}<div class="qs">${mt}${tf}${wr}</div></section>`;
  }).join('');
}
export const legend = `<div class="row sm mut"><span class="o g" style="width:22px;height:22px"></span>düz <span class="o r" style="width:22px;height:22px"></span>səhv <span class="o a" style="width:22px;height:22px"></span>düzgün cavab</div>`;
export const head = (res, name) => `<div><h2>${esc(name) || 'İş nömrəsi ' + no5(res.work_no)}</h2><p class="mut num">${name ? 'İş nömrəsi ' + no5(res.work_no) + ', ' : ''}${sub(res.grp).label}, variant ${res.variant}${res.sinif ? `, ${res.sinif}-ci sinif` : ''}</p></div>`.replace(/(10|9)-ci/, '$1-cu');
