// Buraxılış kartının və yazılı vərəqlərin həndəsəsi, mm. PDF də, skan da buradan oxuyur, ona görə həmişə üst-üstə düşür.
import { specs } from './model.js?v=7';
import { CARD } from './card.js';
import { BASE } from './bbase.js?v=13';
const NO = CARD.no.map((c) => c.map(([x, y, r], d) => [x, y, r, BASE['d' + d] ?? .1]));
export const COL = [11.3, 74.6, 137.9], CW = 60.8, ROW0 = 86.4, ROWP = 5.5;
const ring = (x, y, r, k) => [x, y, r, BASE[k] ?? .1];
export const rowsIn = (n) => Math.ceil(n / 2);
export const rowPos = (i, n, q) => { const h = rowsIn(n), z = q > h ? 1 : 0; return { x: COL[i] + (z ? 38.87 : 8.46), y: ROW0 + (q - 1 - (z ? h : 0)) * ROWP }; };
export const CODE = [138, 143, 148, 153].map((x) => [x, 15.6, 1.9, 0]);
export const codeBits = (p) => { const b = [p >> 2 & 1, p >> 1 & 1, p & 1]; return [...b, (b[0] + b[1] + b[2] + 1) % 2]; };
// yazılı vərəqlər: hər fənnin sualları qutulara bölünür
const BOX = { x0: 11.3, x1: 198.7, y0: 71, y1: 284, gap: 2.4 };
function sheetsOf(S) {
  const n = S.w.length; if (!n) return [];
  const [cols, rows] = S.e ? [1, 1] : S.id === 'm' ? [2, 2] : n <= 4 ? [1, n] : [2, Math.ceil(n / 2)], per = cols * rows, out = [];
  for (let a = 0; a < n; a += per) {
    const w = (BOX.x1 - BOX.x0 - (cols - 1) * BOX.gap) / cols, h = (BOX.y1 - BOX.y0 - (rows - 1) * BOX.gap) / rows;
    // suallar sütun-sütun yox, soldan sağa düzülür
    out.push(S.w.slice(a, a + per).map((q, i) => ({ q: a + i, n: q, x: BOX.x0 + (i % cols) * (w + BOX.gap), y: BOX.y0 + Math.floor(i / cols) * (h + BOX.gap), w, h })));
  }
  return out;
}
const cache = new Map();
export function layout(exam) {
  const S = specs(exam, 'B'), id = JSON.stringify([exam.settings?.kind, exam.settings?.w, exam.settings?.names]); if (cache.has(id)) return cache.get(id);
  let g = 0; const front = { no: NO, variant: [ring(31.04, 49, 2.822, 'VA'), ring(38.81, 49, 2.822, 'VB')], code: CODE, subjects: S.map((s, i) => ({
    c: s.c.map((q) => { const p = rowPos(S.length === 1 ? 1 : i, s.n, q); return [...'ABCDE'].map((L, j) => ring(p.x + j * 4.586, p.y, 1.87, L)); }),
    k: s.k.map(() => { const x0 = 16.4 + g++ * 23.2; return [0, 1, 2, 3, 4].map((c) => [...Array(11)].map((_, d) => ring(x0 + c * 4.25, 191 + d * 3.62, 1.517, 'k' + d))); }),
    t: s.t ? [0, 1, 2, 3].map((r) => ['A', 'B'].map((L, j) => ring(66 + r * 32 + j * 5.2, 237.5, 1.87, L))) : [], w: [], m: [] })), wn: S.map((s) => s.w.length) };
  const sheets = S.flatMap((s, i) => { const p = sheetsOf(s); return p.map((boxes, j) => ({ s: i, boxes, part: p.length > 1 ? [j + 1, p.length] : null })); }).map((x, i) => ({ ...x, page: i + 2 }));
  const o = { S, front, sheets, head: { no: NO, code: CODE } }; cache.set(id, o); return o;
}
// blokun arxa üzü (cavab-karti.pdf, 2-ci səhifə): 3 sütun fənn, 3 sətir sual
export const BLOK_BACK = { page: 2, boxes: [0, 1, 2].flatMap((s) => [0, 1, 2].map((q) => ({ s, q, n: s * 30 + 28 + q, x: COL[s], y: [12, 103.7, 195.4][q], w: CW, h: 89.6 }))) };
// i-ci fənnin q-cu yazılı cavabı hansı səhifənin hansı qutusundadır
export function boxOf(exam, s, q) {
  if (!exam.settings?.kind || exam.settings.kind === 'blok') return { page: 2, box: BLOK_BACK.boxes.find((b) => b.s === s && b.q === q) };
  const h = layout(exam).sheets.find((x) => x.s === s && x.boxes.some((b) => b.q === q)); return h && { page: h.page, box: h.boxes.find((b) => b.q === q) };
}
