// Buraxılış cavab kartı və yazılı vərəqlər PDF kimi brauzerin özündə hazırlanır. Şagird verilsə, adı və iş nömrəsi əvvəlcədən doldurulur.
import { layout, COL, CW, ROW0, ROWP, rowsIn, rowPos, codeBits, CODE } from './bcard.js?v=14';
import { CARD } from './card.js';
import { KINDS, kindOf, no5, runs } from './model.js?v=7';
let lib; const js = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { lib = null; no(new Error('PDF hissəsi yüklənmədi, interneti yoxlayın')); }; document.head.append(s); });
const load = () => lib ||= (async () => { await Promise.all([js('vendor/pdf-lib.min.js'), js('vendor/fontkit.min.js')]); const f = (n) => fetch(`fonts/${n}.ttf`).then((r) => r.arrayBuffer()); return { P: window.PDFLib, kit: window.fontkit, f: await f('kart'), b: await f('kart-b') }; })();
const MM = 72 / 25.4;
export async function buildCards(L, exam, students = []) {
  const { P } = L, doc = await P.PDFDocument.create(); doc.registerFontkit(L.kit); doc.setTitle(`Cavab kartı, ${KINDS[kindOf(exam)].name}`);
  const F = await doc.embedFont(L.f, { subset: false }), B = await doc.embedFont(L.b, { subset: false }), G = layout(exam), K = P.rgb(0, 0, 0), gray = (v) => P.rgb(v, v, v), H = 297;
  let pg; const Y = (y) => (H - y) * MM;
  const text = (t, x, y, s, { f = F, c = K, a = 'l' } = {}) => { const w = f.widthOfTextAtSize(t, s); pg.drawText(t, { x: x * MM - (a === 'c' ? w / 2 : a === 'r' ? w : 0), y: Y(y), size: s, font: f, color: c }); };
  const fit = (t, max, s, f) => { while (t.length > 3 && f.widthOfTextAtSize(t, s) > max * MM) t = t.slice(0, -1); return t; };
  const rect = (x, y, w, h, { fill, line = .25, c = K } = {}) => pg.drawRectangle({ x: x * MM, y: Y(y + h), width: w * MM, height: h * MM, ...(fill ? { color: fill } : {}), ...(line ? { borderWidth: line * MM, borderColor: c } : {}) });
  const line = (x0, y0, x1, y1, w = .2, c = gray(.72)) => pg.drawLine({ start: { x: x0 * MM, y: Y(y0) }, end: { x: x1 * MM, y: Y(y1) }, thickness: w * MM, color: c });
  const circ = ([x, y, r], t, s, on) => { pg.drawCircle({ x: x * MM, y: Y(y), size: (r - .12) * MM, borderWidth: .24 * MM, borderColor: K, ...(on ? { color: K } : {}) }); if (t && !on) text(t, x, y + s * .125, s, { a: 'c', c: gray(.38) }); };
  const base = (page) => {
    pg = doc.addPage([210 * MM, H * MM]); for (const [x, y] of [[6, 6], [199.4, 6], [199.4, 286.4], [6, 286.4]]) rect(x, y, 4.59, 4.59, { fill: K, line: 0 });
    codeBits(page).forEach((b, i) => circ(CODE[i], '', 0, b));
  };
  const head = (page, title, st) => {
    base(page); text(title, 14, 19.5, 15, { f: B }); text('Wordora · İngilis dili · ' + KINDS[kindOf(exam)].name.split(' (')[0], 14, 25, 9, { c: gray(.3) });
    rect(COL[0], 29, 145, 11.5, { line: .3 }); text('Ad, soyad', 14, 36, 8.5, { f: B }); if (st) text(fit(st.full_name, 112, 12, B), 33, 36.4, 12, { f: B }); else line(33, 37.6, 152, 37.6, .2, gray(.45));
    rect(158.9, 13, 39.8, 52, { line: .3 }); text('İş nömrəsi', 178.8, 18, 8.5, { f: B, a: 'c' });
    const d = st ? no5(st.work_no) : ''; G.head.no.forEach((c, i) => { rect(c[0][0] - 2.9, 20, 5.8, 7, { line: .25 }); if (d) text(d[i], c[0][0], 25.3, 12, { f: B, a: 'c' }); c.forEach((o, n) => circ(o, String(n), 6, d && +d[i] === n)); });
  };
  const front = (st) => {
    head(1, 'CAVAB KARTI', st); rect(COL[0], 43.5, 36, 11, { line: .3 }); text('Variant', 14, 50.2, 8.5, { f: B }); G.front.variant.forEach((o, i) => circ(o, 'AB'[i], 9));
    rect(49.6, 43.5, 106.7, 11, { line: .3 }); text('Düzgün:', 52.5, 50.2, 8.5); circ([70, 49, 2.2], '', 0, true); text('Səhv:', 78, 50.2, 8.5);
    circ([90.5, 49, 2.2]); line(89.2, 47.7, 91.8, 50.3, .35, K); line(91.8, 47.7, 89.2, 50.3, .35, K); circ([97.5, 49, 2.2]); line(96.2, 49, 97.2, 50.2, .35, K); line(97.2, 50.2, 99.2, 47.6, .35, K); circ([104.5, 49, 2.2]); pg.drawCircle({ x: 104.5 * MM, y: Y(49), size: .7 * MM, color: K });
    text('Dairəni tam qaralayın', 111, 50.2, 8.5); text(st ? 'İş nömrəsi doldurulub, ona toxunmayın.' : 'İş nömrənizi sağdakı xanalara yazın və altındakı dairələri qaralayın.', 14, 61, 8.5, { c: gray(.25) });
    G.S.forEach((s, i0) => { const i = G.S.length === 1 ? 1 : i0;
      rect(COL[i], 69, CW, 98, { line: .3 }); rect(COL[i], 69, CW, 7, { fill: gray(.9), line: .3 }); text(s.name, COL[i] + CW / 2, 73.9, 10, { f: B, a: 'c' });
      for (let q = 1; q <= s.n; q++) { const p = rowPos(i, s.n, q), c = s.c.indexOf(q); text(String(q), p.x - 3.1, p.y + 1, 7.5, { f: B, a: 'r', c: c < 0 ? gray(.5) : K });
        if (c >= 0) G.front.subjects[i0].c[c].forEach((o, j) => circ(o, 'ABCDE'[j], 6.5)); else text(s.k.includes(q) || q === s.t ? 'aşağıda' : 'yazılı vərəqdə', p.x - 1.4, p.y + 1, 7, { c: gray(.45) }); }
      line(COL[i] + 30.4, ROW0 - 4, COL[i] + 30.4, ROW0 + (rowsIn(s.n) - 1) * ROWP + 3, .15, gray(.8));
    });
    if (G.S.length === 1) for (const [x, t] of [[COL[0], ['WORDORA', 'More Words', 'Bigger Dreams']], [COL[2], ['Qaydalar', 'Qələm və ya qara karandaş', 'Bir suala bir dairə', 'Kartı qatlamayın']]]) {
      rect(x, 69, CW, 98, { line: .2, c: gray(.75) }); t.forEach((v, k) => text(v, x + CW / 2, 108 + k * 8 + (k ? 4 : 0), k ? 9 : 16, { f: k ? F : B, a: 'c', c: k ? gray(.35) : K }));
    }
    const any = G.S.some((s) => s.k.length); if (any) { rect(COL[0], 170, 187.4, 60.5, { line: .3 }); }
    G.S.forEach((s, i) => { const g = G.front.subjects[i].k; if (!g.length) return; const x0 = g[0][0][0][0] - 2.1; text(s.set ? `${s.name}: seçdiyiniz rəqəmlər` : `${s.name}: cavabı rəqəmlə yazıb qaralayın («.» kəsrdir)`, x0, 174.6, 8, { f: B });
      if (i && G.S.slice(0, i).some((z) => z.k.length)) line(x0 - 1.4, 171, x0 - 1.4, 229.5, .25, gray(.5));
      g.forEach((c, k) => { text(String(s.k[k]), c[0][0][0] - 2.1, 179.4, 8.5, { f: B }); c.forEach((col) => { rect(col[0][0] - 2.1, 181, 4.2, 6.6, { line: .22 }); col.forEach((o, d) => circ(o, d < 10 ? String(d) : '.', 5.4)); }); }); });
    G.S.forEach((s, i) => { if (!s.t) return; rect(COL[0], 232.5, 187.4, 10, { line: .3 }); text(`${s.name}, ${s.t}-ci sual`, 14, 236.7, 8, { f: B }); text('Hər fikir üçün A və ya B', 14, 240.4, 7.5, { c: gray(.3) }); G.front.subjects[i].t.forEach((r, k) => { text(`${s.t}.${k + 1}`, r[0][0] - 3.2, 238.6, 8, { f: B, a: 'r' }); r.forEach((o, j) => circ(o, 'AB'[j], 6.5)); }); });
    const y = 247.5; rect(COL[0], y - 1, 187.4, 34, { line: .3 }); [`Qələm və ya qara karandaşla yazın. Bir sualda yalnız bir dairə qaralayın.`, ...G.S.filter((s) => s.w.length).map((s) => `${s.name}: ${runs(s.w)} ${s.e ? 'yazı işidir' : 'sualları yazılıdır'}, cavabı «${s.name}» vərəqinə yazın.`), 'Künclərdəki qara kvadratların üstünə yazmayın, kartı bükməyin.'].forEach((t, i) => text(t, 15, y + 5 + i * 5.6, 9));
  };
  const sheet = (h, st) => {
    const s = G.S[h.s]; head(h.page, s.name + (h.part ? `, ${h.part[0]}-${[, 'ci', 'ci', 'cü'][h.part[0]] || 'cü'} vərəq` : ''), st);
    text(s.e ? 'Yazı işi. Mətni yalnız xəttlərin üstündə yazın.' : 'Yazılı cavablar. Hər cavabı öz çərçivəsində yazın, kənara çıxmayın.', 14, 47.5, 9); text(st ? 'İş nömrəsi doldurulub, ona toxunmayın.' : 'İş nömrənizi bu vərəqdə də yazın və dairələrini qaralayın.', 14, 53.2, 9, { c: gray(.3) });
    for (const b of h.boxes) { rect(b.x, b.y, b.w, b.h, { line: .3 }); text(s.e ? `Sual ${b.n}` : `Sual ${b.n}`, b.x + 2.6, b.y + 5.2, 9.5, { f: B }); if (s.id !== 'm') for (let y = b.y + 14; y < b.y + b.h - 2; y += s.e ? 9 : 8) line(b.x + 3, y, b.x + b.w - 3, y, .15); else line(b.x + 3, b.y + b.h - 5, b.x + b.w - 3, b.y + b.h - 5, .15), text('Cavab:', b.x + 3, b.y + b.h - 6.2, 8.5, { f: B }); }
  };
  for (const st of students.length ? students : [null]) { front(st); G.sheets.forEach((h) => sheet(h, st)); if ((1 + G.sheets.length) % 2 && students.length > 1) doc.addPage([210 * MM, H * MM]); } // ikiüzlü çapda növbəti şagird təzə vərəqdən başlasın
  return doc.save();
}
// blok kartının öz PDF-i dəyişmir, üstünə yalnız ad və iş nömrəsi yazılır
export async function buildBlok(L, src, students) {
  const { P } = L, doc = await P.PDFDocument.create(); doc.registerFontkit(L.kit); const B = await doc.embedFont(L.b, { subset: false }), [a, b] = await doc.embedPdf(src, [0, 1]), K = P.rgb(0, 0, 0);
  for (const st of students) {
    const t = (pg, v, x, y, s, c) => { const w = B.widthOfTextAtSize(v, s); pg.drawText(v, { x: x * MM - (c ? w / 2 : 0), y: (297 - y) * MM, size: s, font: B, color: K }); }, d = no5(st.work_no); let n = st.full_name; while (n.length > 3 && B.widthOfTextAtSize(n, 11) > 93 * MM) n = n.slice(0, -1);
    const f = doc.addPage([595.276, 841.89]); f.drawPage(a, { x: 0, y: 0, width: 595.276, height: 841.89 }); t(f, n, 54, 24.6, 11);
    CARD.no.forEach((c, i) => { t(f, d[i], c[0][0], 26.6, 11, true); const o = c[+d[i]]; f.drawCircle({ x: o[0] * MM, y: (297 - o[1]) * MM, size: o[2] * MM, color: K }); });
    const g = doc.addPage([595.276, 841.89]); g.drawPage(b, { x: 0, y: 0, width: 595.276, height: 841.89 }); t(g, `${st.full_name}, ${d}`, 105, 9.6, 8.5, true);
  }
  return doc.save();
}
export async function openCards(exam, students) {
  const blok = kindOf(exam) === 'blok', L = await load(), bytes = blok ? await buildBlok(L, await fetch('cavab-karti.pdf?v=2').then((r) => r.arrayBuffer()), students) : await buildCards(L, exam, students), url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `Cavab kartı ${KINDS[kindOf(exam)].short}${students?.length ? ' adlı' : ''}.pdf` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 120000);
}
