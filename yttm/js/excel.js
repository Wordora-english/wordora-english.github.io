import { SUBS, sub, isB, groupsOf, specs, maxOf, score, no5, dateAz } from './model.js?v=6';
let lib;
const load = () => lib ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/exceljs.min.js'; s.onload = () => ok(window.ExcelJS); s.onerror = () => { lib = null; no(new Error('Excel hissəsi yüklənmədi, interneti yoxlayın')); }; document.head.append(s); });
const C = (argb) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb } });
const head = (ws) => { const r = ws.getRow(1); r.font = { bold: true, color: { argb: 'FFFFFFFF' } }; r.fill = C('FF17203A'); r.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; r.height = 34; ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 3 }]; };
const page = (ws) => { Object.assign(ws.pageSetup, { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: '1:1' }); };
const safe = (v) => (/^[=+@-]/.test(v) ? "'" + v : v); // ad düstur kimi oxunmasın
const p2 = (v) => Math.round((v + 1e-9) * 100) / 100;
// yalnız fənlər üzrə bal və ümumi bal: hər qrup öz səhifəsində
export async function buildWorkbook(ExcelJS, exam, results, who) {
  const wb = new ExcelJS.Workbook(); wb.creator = 'YTTM sınaq nəticələri';
  const rows = results.map((r) => ({ r, sc: score(exam, r), s: who(r.work_no) })).sort((a, b) => b.sc.total - a.sc.total), max = maxOf(exam);
  const main = (name, rs, heads, grp) => {
    const ws = wb.addWorksheet(name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
    ws.columns = [['Yer', 6], ['İş nömrəsi', 12], ['Ad, soyad', 34], ...(grp ? [['Qrup', 12]] : []), ...heads.map((h) => [h, 17]), [`Ümumi bal (${max})`, 15]].map(([header, width]) => ({ header, width }));
    rs.forEach((x, i) => ws.addRow([i + 1, no5(x.r.work_no), safe(x.s?.full_name || ''), ...(grp ? [sub(x.r.grp).label] : []), ...x.sc.subjects.map((s) => p2(s.points)), x.sc.total]));
    const t = (grp ? 5 : 4) + heads.length; for (let c = 1; c <= t; c++) if (c !== 3) ws.getColumn(c).alignment = { horizontal: 'center' };
    ws.getColumn(t).numFmt = '0.0'; ws.getColumn(t).font = { bold: true }; head(ws); border(ws); page(ws); if (heads.length < 4 && !grp) ws.pageSetup.orientation = 'portrait'; return ws;
  };
  const groups = groupsOf(exam).filter((g) => rows.some((x) => x.r.grp === g.id));
  if (groups.length > 1) main('Hamısı', rows, ['1-ci fənn (150)', '2-ci fənn (150)', '3-cü fənn (100)'], true);
  for (const g of groups) main(isB(exam) ? 'Nəticələr' : g.label, rows.filter((x) => x.r.grp === g.id), specs(exam, g.id).map((S) => `${S.name} (${S.max})`));
  return wb;
}
async function download(wb, name) {
  const url = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name.replace(/[^\p{L}\p{N} ._-]/gu, ' ') + '.xlsx' });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export const exportExcel = async (exam, results, who) => download(await buildWorkbook(await load(), exam, results, who), `${exam.title} ${dateAz(exam.exam_date)}`);
const border = (ws) => ws.eachRow((row) => row.eachCell((c) => { c.border = Object.fromEntries(['top', 'left', 'bottom', 'right'].map((k) => [k, { style: 'thin', color: { argb: 'FFBCC5D6' } }])); }));
// siyahı və müəllim sütunları yalnız verilibsə yazılır
export async function exportList(name, students) {
  const X = await load(), wb = new X.Workbook(), ws = wb.addWorksheet('İş nömrələri'), T = students.some((s) => s.teacher), L = students.some((s) => s.list !== undefined);
  ws.columns = [['№', 6], ...(T ? [['Müəllim', 30]] : []), ['Ad, soyad', 38], ...(L ? [['Siyahı', 20]] : []), ['İş nömrəsi', 14]].map(([header, width]) => ({ header, width }));
  students.forEach((s, i) => ws.addRow([i + 1, ...(T ? [safe(s.teacher)] : []), safe(s.full_name), ...(L ? [safe(s.list || '')] : []), no5(s.work_no)])); const n = ws.columnCount;
  ws.getColumn(n).font = { bold: true }; ws.getColumn(n).alignment = { horizontal: 'center' }; head(ws); ws.views = [{ state: 'frozen', ySplit: 1 }];
  border(ws); if (students.length) ws.autoFilter = { from: 'A1', to: { row: 1, column: n } };
  page(ws); if (!T) ws.pageSetup.orientation = 'portrait'; await download(wb, `${name} iş nömrələri`);
}
// admin: bütün müəllimlərin bütün nəticələri bir cədvəldə
export async function exportAll(rows) {
  const X = await load(), wb = new X.Workbook(), ws = wb.addWorksheet('Bütün nəticələr');
  ws.columns = [['Müəllim', 28], ['Sınaq', 24], ['Tarix', 12], ['İş nömrəsi', 11], ['Ad, soyad', 32], ['Qrup', 13], ['1-ci fənn', 17], ['Bal', 9], ['2-ci fənn', 17], ['Bal', 9], ['3-cü fənn', 17], ['Bal', 9], ['Ümumi bal', 12]].map(([header, width]) => ({ header, width }));
  [...rows].sort((a, b) => a.teacher.full_name.localeCompare(b.teacher.full_name, 'az') || (a.exam.exam_date < b.exam.exam_date ? 1 : a.exam.exam_date > b.exam.exam_date ? -1 : 0) || a.exam.title.localeCompare(b.exam.title, 'az') || b.sc.total - a.sc.total)
    .forEach((x) => ws.addRow([safe(x.teacher.full_name), safe(x.exam.title), dateAz(x.exam.exam_date), no5(x.r.work_no), safe(x.s?.full_name || ''), sub(x.r.grp).label, ...x.sc.subjects.flatMap((s) => [s.name, p2(s.points)]), x.sc.total]));
  ws.getColumn(13).font = { bold: true }; ws.getColumn(13).numFmt = '0.0'; head(ws); ws.views = [{ state: 'frozen', ySplit: 1 }]; ws.autoFilter = { from: 'A1', to: { row: 1, column: 13 } }; border(ws); page(ws);
  await download(wb, 'Bütün müəllimlərin nəticələri');
}

// ---------- Excel faylından adlar ----------
const low = (v) => v.toLocaleLowerCase('az').replace(/\s+/g, ' ').trim();
const cellText = (v) => (v == null ? '' : typeof v === 'object' ? (v.richText ? v.richText.map((t) => t.text).join('') : v.text ? cellText(v.text) : v.result != null ? String(v.result) : '') : String(v)).replace(/\s+/g, ' ').trim();
const isName = (v) => /^[\p{L}][\p{L}\s.'’`-]*$/u.test(v) && v.replace(/[^\p{L}]/gu, '').length > 1;
export function namesFromRows(rows) {
  const kind = (v) => { const t = low(v).replace(/i̇/g, 'i'); if (!t || t.length > 60) return '';
    if (/soyad|s\.? ?a\.? ?a/.test(t) && /(^|[^\p{L}])ad[ıi]?($|[^\p{L}])|s\.? ?a\.? ?a/u.test(t.replace(/soyad\p{L}*/gu, ' '))) return 'full';
    if (/^soyad[ıi]?($|[^\p{L}])/u.test(t)) return 'sur'; if (/^(ata|atasının)($|[^\p{L}])/u.test(t)) return 'fat'; if (/^ad[ıi]?($|[^\p{L}])/u.test(t)) return 'name'; if (/^(şagird|tələbə|abituriyent|uşaq)/.test(t)) return 'full'; return ''; };
  let start = 0, cols = null;
  for (let i = 0; i < Math.min(15, rows.length) && !cols; i++) {
    const m = {}; rows[i].forEach((v, c) => { const k = kind(v); if (k && m[k] === undefined) m[k] = c; });
    if (m.sur !== undefined && m.name !== undefined) cols = [m.sur, m.name, m.fat]; else if (m.full !== undefined && !isPerson(rows, i, m.full)) cols = [m.full, m.fat]; else if (m.name !== undefined && m.sur === undefined && Object.keys(m).length === 1) cols = [m.name];
    if (cols) start = i + 1;
  }
  if (!cols) { // başlıq yoxdur: ad olan sütunları tap
    const n = Math.max(0, ...rows.map((r) => r.length)), st = [...Array(n)].map((_, c) => { const v = rows.map((r) => r[c] || '').filter(isName); return { c, n: v.length, two: v.filter((x) => x.includes(' ')).length, uniq: new Set(v.map(low)).size }; }).filter((x) => x.n && x.uniq > x.n * .3);
    const mx = Math.max(0, ...st.map((x) => x.n)), good = st.filter((x) => x.n >= mx * .6), full = good.find((x) => x.two > x.n * .6);
    cols = full ? [full.c] : good.slice(0, 3).map((x) => x.c);
  }
  const seen = new Set(), out = [];
  for (const r of rows.slice(start)) {
    const p = cols.filter((c) => c !== undefined).map((c) => (r[c] || '').replace(/^\d+[.)\s]+/, '')); if (!p[0]) continue;
    const v = p.filter(Boolean).join(' ').trim(); if (!isName(v) || kind(v) || seen.has(low(v))) continue; seen.add(low(v)); out.push(v.slice(0, 120));
  }
  return out;
}
const isPerson = (rows, i, c) => { const v = rows[i][c]; return isName(v) && !/soyad|şagird|tələbə|abituriyent|uşaq|s\.? ?a\.? ?a/i.test(low(v)); };
export async function readNames(file) {
  const X = await load(), n = file.name.toLowerCase(); let sheets;
  if (/\.(csv|txt)$/.test(n)) { const t = (await file.text()).replace(/^\uFEFF/, ''), d = [';', '\t', ','].sort((a, b) => t.split(b).length - t.split(a).length)[0]; sheets = [t.split(/\r?\n/).map((l) => l.split(d).map((v) => v.replace(/^"|"$/g, '').trim()))]; } else {
    const buf = await file.arrayBuffer(), sig = new Uint8Array(buf.slice(0, 2));
    if (sig[0] !== 0x50 || sig[1] !== 0x4b) throw new Error('Bu fayl köhnə Excel formatındadır (.xls) və ya Excel deyil. Excel-də açıb «Save As → .xlsx» kimi saxlayın');
    const wb = new X.Workbook(); try { await wb.xlsx.load(buf); } catch { throw new Error('Excel faylı açılmadı. Faylı yenidən .xlsx kimi saxlayıb yoxlayın'); }
    sheets = wb.worksheets.map((ws) => { const rows = []; ws.eachRow((r) => { const a = []; r.eachCell({ includeEmpty: true }, (c, i) => { a[i - 1] = c.isMerged && c.master !== c ? '' : cellText(c.value); }); rows.push([...a].map((v) => v || '')); }); return rows; });
  }
  let best = []; for (const s of sheets) { const v = namesFromRows(s); if (v.length > best.length) best = v; }
  if (!best.length) throw new Error('Faylda ad, soyad tapılmadı. Adlar ayrıca sütunda olmalıdır'); return best;
}
