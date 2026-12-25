// Sınaq növləri, fənlər və DİM qaydası ilə balın hesablanması.
// Blok: hər fənn 30 sualdır: 22 qapalı, 4 ədəd (kodlaşdırılan), 1 uyğunluq, 3 yazılı.
export const GROUPS = [
  { id: '1', label: 'I qrup', subs: [
    { id: '1RK', alt: 'RK', subjects: ['Riyaziyyat', 'Fizika', 'Kimya'] },
    { id: '1Rİ', alt: 'Rİ', subjects: ['Riyaziyyat', 'Fizika', 'İnformatika'] }] },
  { id: '2', label: 'II qrup', subs: [{ id: '2', alt: '', subjects: ['Riyaziyyat', 'Coğrafiya', 'Tarix'] }] },
  { id: '3', label: 'III qrup', subs: [
    { id: '3DT', alt: 'DT', subjects: ['Azərbaycan dili', 'Tarix', 'Ədəbiyyat'] },
    { id: '3TC', alt: 'TC', subjects: ['Azərbaycan dili', 'Tarix', 'Coğrafiya'] }] },
  { id: '4', label: 'IV qrup', subs: [{ id: '4', alt: '', subjects: ['Biologiya', 'Kimya', 'Fizika'] }] },
];
export const SUBS = GROUPS.flatMap((g) => g.subs.map((s) => ({ ...s, group: g.id, label: g.label + (s.alt ? ' ' + s.alt : '') })));
export const sub = (id) => SUBS.find((s) => s.id === id) || { id: 'B', group: 'B', alt: '', label: 'Buraxılış', subjects: [] };
export const COEF = [1.5, 1.5, 1];
export const LETTERS = 'ABCDE';
export const WVAL = [0, 1 / 3, 1 / 2, 2 / 3, 1];
export const WLAB = ['0', '⅓', '½', '⅔', '1'];
export const ELAB = ['0', '0,5', '1', '1,5', '2', '2,5', '3', '3,5', '4', '4,5', '5']; // yazı işi (esse), 0-5 bal
export const VARIANTS = ['A', 'B'];

/* ---------- buraxılış: DİM-in tapşırıq sayı və düsturları ----------
   k kodlaşdırılan, w yazılı, t doğru/yanlış (4 fikir), e yazı işi, qalanı qapalıdır.
   Nisbi bal = (2 × yazılı + kodlaşdırılan + qapalı + yazı işi + d/y) × 100 / div. Səhv cavab bal aparmır. */
const AZ = { id: 'a', name: 'Azərbaycan dili', n: 30 }, RY = { id: 'm', name: 'Riyaziyyat', n: 25 }, XD = { id: 'x', name: 'İngilis dili' };
export const KINDS = {
  blok: { name: 'Blok', short: 'Blok', max: 400 },
  b11: { name: 'Buraxılış, 11-ci sinif', short: '11-ci sinif', sinif: 11, max: 300, s: [{ ...AZ, w: '16-20, 26-30', div: 40 }, { ...RY, k: '14-18', w: '19-25', div: 32 }, { ...XD, n: 30, w: '4-6, 27-30', div: 37 }] },
  b11n: { name: 'Buraxılış, 11-ci sinif (xarici dildə yazı işi)', short: '11-ci sinif, yazı işi ilə', sinif: 11, max: 300, s: [{ ...AZ, w: '16-20, 26-30', div: 40 }, { ...RY, k: '14-18', w: '19-25', div: 32 }, { ...XD, n: 26, e: '26', div: 30 }] },
  b9: { name: 'Buraxılış, 9-cu sinif', short: '9-cu sinif', sinif: 9, max: 300, s: [{ ...AZ, w: '19-20, 29-30', div: 34 }, { ...RY, k: '16-21', w: '22-25', div: 29 }, { ...XD, n: 26, k: '12, 25', set: true, t: '4', e: '26', div: 30 }] },
};
export const kindOf = (e) => (KINDS[e?.settings?.kind] ? e.settings.kind : 'blok');
export const isB = (e) => kindOf(e) !== 'blok';
export const nums = (t, max = 99) => { const o = new Set(); for (const p of String(t || '').split(/[,;\s]+/)) { const m = p.match(/^(\d{1,2})(?:[-–](\d{1,2}))?$/); if (m) for (let i = +m[1]; i <= +(m[2] || m[1]) && i <= max; i++) if (i > 0) o.add(i); } return [...o].sort((a, b) => a - b); };
export const runs = (a) => { const o = []; for (const n of a) { const l = o[o.length - 1]; if (l && l[1] === n - 1) l[1] = n; else o.push([n, n]); } return o.map(([x, y]) => (x === y ? x : y === x + 1 ? `${x}, ${y}` : `${x}–${y}`)).join(', '); };
const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
/* Bir fənnin quruluşu: c, k, w sual nömrələridir; m uyğunluq, t doğru/yanlış sualının nömrəsidir */
export function specs(exam, grp) {
  const kind = kindOf(exam);
  if (kind === 'blok') return sub(grp).subjects.map((name, i) => { const f = i * 30; return { id: name, name, off: f, n: 30, c: rng(f + 1, f + 22), k: rng(f + 23, f + 26), m: f + 27, t: 0, w: rng(f + 28, f + 30), e: false, div: 33, coef: COEF[i], max: COEF[i] * 100, pen: exam.settings?.penalty !== false }; });
  return KINDS[kind].s.map((s) => {
    const own = nums(exam.settings?.w?.[s.id], s.n), std = nums(s.w), k = nums(s.k), w = s.e ? nums(s.e) : own.length === std.length && !own.some((q) => k.includes(q)) ? own : std, t = +(s.t || 0);
    return { id: s.id, name: exam.settings?.names?.[s.id] || s.name, off: 0, n: s.n, c: rng(1, s.n).filter((q) => !k.includes(q) && !w.includes(q) && q !== t), k, m: 0, t, w, e: !!s.e, set: !!s.set, div: s.div, coef: 1, max: 100, pen: false };
  });
}
export const groupsOf = (exam) => (isB(exam) ? [{ ...sub('B'), label: KINDS[kindOf(exam)].name }] : SUBS);
export const maxOf = (exam) => KINDS[kindOf(exam)].max;
export const wLab = (S) => (S.e ? ELAB : WLAB);
export const wVal = (S, v) => (S.e ? v / 2 : WVAL[v]);

// Uyğunluq: hər rəqəmə bir və ya bir neçə hərf. Hər sətirdə bir hərf olanda 'acb', əks halda 'ab|c|bd' kimi saxlanılır.
export const mRows = (m) => { const p = (m || '---').includes('|') ? m.split('|') : [...(m || '---')]; return [0, 1, 2].map((i) => (p[i] || '').replace('-', '')); };
export const mStr = (rows) => { const x = rows.map((v) => [...new Set(v)].sort().join('')); return x.some((v) => v.length > 1) ? x.join('|') : x.map((v) => v || '-').join(''); };
export const mToggle = (m, i, L) => { const x = mRows(m).map((v) => v.replace('*', '')); x[i] = x[i].includes(L) ? x[i].replace(L, '') : x[i] + L; return mStr(x); };
export const mText = (m) => mRows(m).map((v, i) => (v ? `${i + 1}-${[...v].join(',')}` : '')).filter(Boolean).join('; ');

/* Açar: '*' qoyulan sual səhvdir, hamıya düz sayılır. Qrup daxilində fənlə saxlanılır: I qrupda riyaziyyat və fizika RK və Rİ üçün ortaqdır. */
export const emptyKey = (S) => ({ c: '-'.repeat(S.c.length), k: S.k.map(() => ''), m: '---', t: '----', w: S.w.map(() => '') });
export const getKey = (keys, group, variant, S) => { const e = emptyKey(S), k = keys?.[group]?.[variant]?.[S.id] || {}; return { ...e, ...k, c: ((k.c || '') + e.c).slice(0, S.c.length), k: e.k.map((_, i) => k.k?.[i] || ''), w: e.w.map((_, i) => k.w?.[i] || '') }; };
export const keySize = (S) => S.c.length + S.k.length + (S.m ? 1 : 0) + (S.t ? 1 : 0);
export const keyLeft = (k, S) => [...k.c].filter((x) => x === '-').length + k.k.filter((x) => !x).length + (S.m && mRows(k.m).some((v) => !v) ? 1 : 0) + (S.t && k.t.includes('-') ? 1 : 0);
export const keyState = (exam, grp, variant) => {
  const s = specs(exam, grp), left = s.reduce((n, S) => n + keyLeft(getKey(exam.keys, sub(grp).group, variant, S), S), 0);
  return left === 0 ? 'full' : left === s.reduce((n, S) => n + keySize(S), 0) ? 'empty' : 'part';
};

const num = (v) => (/^-?\d*\.?\d+\.?$/.test(v) ? parseFloat(v) : null);
export const cleanNum = (v) => v.replace(/\s/g, '').replace(/,/g, '.');
const digs = (v) => [...new Set(v.replace(/\D/g, ''))].sort().join('');
export function numOk(given, key, set) {
  if (key === '*') return true;
  if (!given || given.includes('*')) return false;
  if (set) return key.split('/').some((k) => digs(k) && digs(k) === digs(given)); // «1, 2» kimi seçim: sıra fərq etmir
  const a = num(cleanNum(given));
  return key.split('/').some((k) => {
    k = cleanNum(k); if (!k) return false;
    const b = num(k);
    return a !== null && b !== null ? Math.abs(a - b) < 1e-9 : cleanNum(given) === k;
  });
}

const r1 = (x) => Math.round((x + 1e-9) * 10) / 10;
export function scoreSubject(a, key, S) {
  const o = { right: 0, wrong: 0, blank: 0, coded: 0, written: 0, unmarked: 0, noKey: 0, c: [], k: [], m: '', t: '', tn: 0 };
  a = a || {}; const G = a.c || '', A = a.t || '';
  S.c.forEach((_, q) => {
    const g = G[q] || '-', k = key.c[q];
    const r = k === '*' ? 'right' : k === '-' ? 'nokey' : g === '-' ? 'blank' : g === k ? 'right' : 'wrong';
    o.c.push(r); if (r === 'nokey') o.noKey++; else o[r]++;
  });
  S.k.forEach((_, q) => {
    const g = a.k?.[q] || '', k = key.k[q];
    const r = !k ? 'nokey' : numOk(g, k, S.set) ? 'right' : g ? 'wrong' : 'blank';
    o.k.push(r); if (r === 'right') o.coded++; if (r === 'nokey') o.noKey++;
  });
  if (S.m) {
    o.m = key.m === '***' ? 'right' : mRows(key.m).some((v) => !v) ? 'nokey' : mStr(mRows(a.m)) === mStr(mRows(key.m)) ? 'right' : (a.m || '---') === '---' ? 'blank' : 'wrong';
    if (o.m === 'right') o.coded++; if (o.m === 'nokey') o.noKey++;
  }
  if (S.t) { // 4 fikir: 4 düz 1 bal, 3 düz 0,5 bal, qalanı 0
    if (key.t.includes('-')) { o.t = 'nokey'; o.noKey++; } else { const n = [0, 1, 2, 3].filter((i) => key.t[i] === '*' || A[i] === key.t[i]).length; o.tn = n; o.t = n === 4 ? 'right' : n === 3 ? 'half' : /[AB]/.test(A) ? 'wrong' : 'blank'; o.coded += n === 4 ? 1 : n === 3 ? .5 : 0; }
  }
  S.w.forEach((_, q) => { const w = a.w?.[q]; if (key.w[q] === '*') o.written += S.e ? 5 : 1; else if (w == null) o.unmarked++; else o.written += wVal(S, w); });
  // blok: qapalı (düz − səhv/4) × 100/33, mənfi olarsa 0; açıq (kodlaşdırılan + 2 × yazılı) × 100/33. Buraxılışda səhv bal aparmır, yazı işi birqat sayılır
  o.rel = r1((Math.max(0, o.right - (S.pen ? o.wrong / 4 : 0)) + o.coded + (S.e ? 1 : 2) * o.written) * 100 / S.div);
  return o;
}
export function score(exam, res) {
  const g = isB(exam) ? 'B' : sub(res.grp).group;
  const subjects = specs(exam, res.grp).map((S, i) => {
    const key = getKey(exam.keys, g, res.variant, S), o = scoreSubject(res.answers[i], key, S);
    return { S, name: S.name, key, coef: S.coef, points: o.rel * S.coef, ...o };
  });
  const sum = (f) => subjects.reduce((n, x) => n + x[f], 0);
  return { subjects, total: r1(sum('points')), max: maxOf(exam), right: sum('right'), wrong: sum('wrong'), blank: sum('blank'), unmarked: sum('unmarked'), noKey: sum('noKey') };
}

// "ABCDE...", "1 A, 2 C", "1A 2C" və Wordora üslubunu qəbul edir. Uzun mətndə ədədlər, uyğunluq, «4.1 A» və ulduz da oxunur.
export function parseKey(text, cur, S) {
  const o = { ...cur, c: [...cur.c], k: [...cur.k], w: [...cur.w] };
  let t = text.toUpperCase().replace(/[İ]/g, 'I').replace(/(\d),(?=\d)/g, '$1.').trim(); // 12,5 → 12.5
  if (!/\d/.test(t)) { [...t.replace(/[^A-E*]/g, '')].slice(0, S.c.length).forEach((c, i) => { o.c[i] = c; }); return { ...o, c: o.c.join('') }; }
  if (S.t) { const x = [...o.t]; t = t.replace(new RegExp(`(^|[^\\d.])${S.t}\\.([1-4])\\s*[).:\\-–=]?\\s*([AB*])(?![A-Z])`, 'g'), (all, p, i, v) => { x[i - 1] = v; return p + '\n'; }); o.t = x.join(''); }
  // uyğunluq: "27 1ab 2c 3bd", "27) 1-a,b; 2-c; 3-b,d"
  if (S.m) t = t.replace(new RegExp(`(^|[,;\\n\\s])${S.m}\\s*[).:=\\-–]?\\s*((?:[123]\\s*[-–=:)]?\\s*[A-E](?:[\\s,]*[A-E])*[\\s,;]*){1,3})(?!\\d)`), (all, pre, body) => {
    const x = ['', '', '']; for (const z of body.matchAll(/([123])([^123]*)/g)) x[z[1] - 1] += z[2].replace(/[^A-E]/g, '').toLowerCase();
    if (x.every(Boolean)) o.m = mStr(x); return pre + '\n';
  });
  for (const part of t.split(/[,;\n]+/)) {
    const bits = part.trim().match(/^(\d{1,2})\s*[).:\-–=]?\s*(.+)$/);
    if (!bits) continue;
    const all = /^\s*\d{1,2}\s*[A-E*](\s+\d{1,2}\s*[A-E*])+\s*$/.test(part) ? [...part.matchAll(/(\d{1,2})\s*([A-E*])/g)].map((m) => [m[1], m[2]]) : [[bits[1], bits[2].trim()]];
    for (const [n, v] of all) {
      const c = S.c.indexOf(+n), k = S.k.indexOf(+n), w = S.w.indexOf(+n);
      if (c >= 0 && /^[A-E*]$/.test(v)) o.c[c] = v;
      else if (k >= 0) o.k[k] = cleanNum(v).slice(0, 40);
      else if (w >= 0 && v === '*') o.w[w] = '*';
      else if (S.m && +n === S.m) { if (v === '*') o.m = '***'; const l = v.replace(/[^A-E]/g, '').toLowerCase(); if (l.length === 3) o.m = l; }
      else if (S.t && +n === S.t) { const l = v.replace(/[^AB*]/g, ''); if (l.length === 4) o.t = l; }
    }
  }
  return { ...o, c: o.c.join('') };
}
export const fmt = (x) => String(r1(x)).replace('.', ',');
export const fmt2 = (x) => String(Math.round((x + 1e-9) * 100) / 100).replace('.', ',');
export const no5 = (n) => String(n).padStart(5, '0');
export const dateAz = (d) => String(d).slice(0, 10).split('-').reverse().join('.');
