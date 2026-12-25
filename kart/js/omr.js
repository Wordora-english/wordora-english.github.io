// Cavab kartının şəkildən oxunması. Hər şey cihazın özündə hesablanır.
import { CORNERS, CORNER, CARD } from './card.js';
import { mStr, isB, KINDS, kindOf } from './model.js?v=6';
import { layout, codeBits, COL } from './bcard.js?v=13';

const GR = ['1', '2', '3', '4'], ALT = ['Rİ', 'RK', 'DT', 'TC'], DIG = '0123456789.';
export function toGray(d, w, h) {
  const g = new Uint8Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
  return { g, w, h };
}
function shrink(im, max) {
  const k = Math.max(1, Math.max(im.w, im.h) / max);
  if (k === 1) return { ...im, k };
  const w = Math.floor(im.w / k), h = Math.floor(im.h / k), g = new Uint8Array(w * h), n = Math.max(1, Math.round(k));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let s = 0, c = 0; const x0 = Math.floor(x * k), y0 = Math.floor(y * k);
    for (let b = 0; b < n && y0 + b < im.h; b++) for (let a = 0; a < n && x0 + a < im.w; a++) { s += im.g[(y0 + b) * im.w + x0 + a]; c++; }
    g[y * w + x] = s / c;
  }
  return { g, w, h, k };
}
function binarize({ g, w, h }) { // yerli orta qiymətə görə
  const W1 = w + 1, I = new Float64Array(W1 * (h + 1));
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { s += g[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + s; } }
  const b = new Uint8Array(w * h), r = Math.max(8, Math.round(Math.min(w, h) / 12));
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const m = (I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0]) / ((y1 - y0) * (x1 - x0));
      if (g[y * w + x] < m * 0.7) b[y * w + x] = 1;
    }
  }
  return b;
}
function erode(b, w, h) { // nazik xətləri silir ki, künc kvadratı çərçivəyə yapışmasın
  const o = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; o[i] = b[i] & b[i - 1] & b[i + 1] & b[i - w] & b[i + w] & b[i - w - 1] & b[i - w + 1] & b[i + w - 1] & b[i + w + 1]; }
  return o;
}
function squares(im) {
  const s = shrink(im, 1300), { w, h } = s, b = erode(binarize(s), w, h), st = new Int32Array(w * h), out = [], mx = Math.min(w, h) / 9;
  for (let i = 0; i < b.length; i++) {
    if (b[i] !== 1) continue;
    let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, top = 0;
    st[top++] = i; b[i] = 2;
    while (top) {
      const p = st[--top], x = p % w, y = (p - x) / w;
      n++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [p - 1, p + 1, p - w, p + w]) if (b[q] === 1) { b[q] = 2; st[top++] = q; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (n < 16 || bw > mx || bh > mx || bw / bh > 1.9 || bh / bw > 1.9) continue;
    // dolu kvadrat üçün inersiya sahə² / 6 olur, uzunsov və boş ləkələr üçün daha böyük
    const cx = sx / n, cy = sy / n, J = (sxx + syy) / n - cx * cx - cy * cy;
    if (J / (n / 6) > 1.3) continue;
    out.push({ x: (cx + .5) * s.k - .5, y: (cy + .5) * s.k - .5, s: (Math.sqrt(n) + 2) * s.k });
  }
  return out;
}
const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function quads(r) {
  // çox ləkə olanda (doldurulmuş dairələr) ən kənardakıları saxla: hər istiqamətdə ən uzaq namizədlər
  const keep = new Set();
  for (let a = 0; a < 16; a++) { const c = Math.cos(a * Math.PI / 8), s = Math.sin(a * Math.PI / 8); [...r].sort((p, q) => (q.x * c + q.y * s) - (p.x * c + p.y * s)).slice(0, 2).forEach((p) => keep.add(p)); }
  r = [...keep]; const out = [];
  for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) for (let c = b + 1; c < r.length; c++) for (let d = c + 1; d < r.length; d++) {
    const p = [r[a], r[b], r[c], r[d]], sz = p.map((x) => x.s);
    if (Math.max(...sz) / Math.min(...sz) > 1.9) continue;
    const mx = p.reduce((s, z) => s + z.x, 0) / 4, my = p.reduce((s, z) => s + z.y, 0) / 4;
    const q = p.sort((u, v) => Math.atan2(u.y - my, u.x - mx) - Math.atan2(v.y - my, v.x - mx));
    if (q.some((_, i) => cross(q[i], q[(i + 1) % 4], q[(i + 2) % 4]) <= 0)) continue;
    const L = q.map((z, i) => Math.hypot(z.x - q[(i + 1) % 4].x, z.y - q[(i + 1) % 4].y));
    if (Math.max(L[0], L[2]) / Math.min(L[0], L[2]) > 1.6 || Math.max(L[1], L[3]) / Math.min(L[1], L[3]) > 1.6) continue;
    const m = (L[0] + L[2]) / 2, n = (L[1] + L[3]) / 2, ar = Math.max(m, n) / Math.min(m, n);
    if (ar < 1.08 || ar > 2) continue;
    const k = sz.reduce((x, y) => x + y) / 4 / (Math.sqrt(m * n) * CORNER / Math.sqrt(193.42 * 280.42));
    if (k < .6 || k > 1.6) continue;
    out.push({ q, area: m * n, tall: n > m });
  }
  return out.sort((a, b) => b.area - a.area).slice(0, 10);
}
function homography(src, dst) {
  const A = [];
  src.forEach(([x, y], i) => { const { x: u, y: v } = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null;
    for (let r = 0; r < 8; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c < 9; c++) A[r][c] -= f * A[i][c]; }
  }
  const h = A.map((r, i) => r[8] / r[i]);
  return (x, y) => { const d = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d]; };
}
const px = (im, x, y) => {
  if (!(x >= 0 && y >= 0 && x < im.w - 1 && y < im.h - 1)) return 200;
  const X = x | 0, Y = y | 0, a = x - X, b = y - Y, i = Y * im.w + X, g = im.g;
  return (g[i] * (1 - a) + g[i + 1] * a) * (1 - b) + (g[i + im.w] * (1 - a) + g[i + im.w + 1] * a) * b;
};

// Dairələrin çap olunmuş çərçivəsi ilə uyğunluq: çərçivədə tünd, ondan bayırda açıq olmalıdır
const DIR = [20, -20, 45, -45, 160, -160, 135, -135].map((a) => [Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)]);
function fitScore(im, pts, dx, dy) {
  let s = 0, w = 0;
  for (const p of pts) for (const [c, n] of p.t) {
    const x = p.u + p.ax * (c * p.r + dx) + p.bx * (n * p.r + dy), y = p.v + p.ay * (c * p.r + dx) + p.by * (n * p.r + dy);
    const o = p.r + .55, X = p.u + p.ax * (c * o + dx) + p.bx * (n * o + dy), Y = p.v + p.ay * (c * o + dx) + p.by * (n * o + dy);
    const out = px(im, X, Y); s += out - px(im, x, y); w += out;
  }
  return s / w;
}
const local = (H, b) => { const [u, v] = H(b[0], b[1]), [a, c] = H(b[0] + 1, b[1]), [d, e] = H(b[0], b[1] + 1); return { u, v, ax: a - u, ay: c - v, bx: d - u, by: e - v, r: b[2], t: DIR }; };
const blocksOf = (G) => {
  const o = [], add = (l) => { const n = l.length; if (n) o.push({ x: l.reduce((s, b) => s + b[0], 0) / n, y: l.reduce((s, b) => s + b[1], 0) / n, b: n > 18 ? l.filter((_, i) => i % Math.ceil(n / 18) === 0) : l }); };
  add(G.no.flatMap((c) => c.slice(0, 5))); add(G.no.flatMap((c) => c.slice(5)));
  add([...G.variant, ...(G.sinif || [])]); add(G.qrup || []); add(G.alt || []);
  for (const s of G.subjects) {
    if (G === CARD) for (const [a, b] of [[0, 4], [4, 8], [8, 11], [11, 15], [15, 19], [19, 22]]) add(s.c.slice(a, b).flat());
    else { // buraxılış: yaxın sətirlər bir blokdur
      let l = []; for (const q of s.c) { const p = l[l.length - 1]; if (p && (l.length > 3 || q[0][0] !== p[0][0] || q[0][1] - p[0][1] > 12)) { add(l.flat()); l = []; } l.push(q); } add(l.flat());
    }
    for (const g of s.k) { add(g.flatMap((c) => c.slice(0, 5))); add(g.flatMap((c) => c.slice(6))); }
    add(s.m.flat()); add(s.w.flat()); add((s.t || []).flat());
  }
  return o;
};
const BLOCKS = blocksOf(CARD), made = new WeakMap(), blocks = (G) => { if (G === CARD) return BLOCKS; if (!made.has(G)) made.set(G, blocksOf(G)); return made.get(G); };
const basis = (x, y) => { x = (x - 105) / 105; y = (y - 148) / 148; return [1, x, y, x * x, x * y, y * y, x * x * y, x * y * y, y * y * y]; };
function solve(A, b) {
  const n = b.length; A = A.map((r, i) => [...r, b[i]]);
  for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const f = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= f * A[i][c]; } }
  return A.map((r, i) => r[n] / r[i]);
}
function polyfit(p, k) {
  let w = p.map((q) => q.w), c;
  for (let it = 0; it < 3; it++) {
    const A = Array.from({ length: 9 }, (_, i) => Array.from({ length: 9 }, (_, j) => (i === j ? .02 : 0))), b = Array(9).fill(0);
    p.forEach((q, n) => { const f = basis(q.x, q.y); for (let i = 0; i < 9; i++) { b[i] += w[n] * f[i] * q[k]; for (let j = 0; j < 9; j++) A[i][j] += w[n] * f[i] * f[j]; } });
    c = solve(A, b);
    w = p.map((q) => { const e = Math.abs(basis(q.x, q.y).reduce((s, f, i) => s + f * c[i], 0) - q[k]); return q.w / (1 + (e / .25) ** 2); });
  }
  return (x, y) => basis(x, y).reduce((s, f, i) => s + f * c[i], 0);
}
// Kağızın əyriliyini düzəldir: hər blokun faktiki yerini tapıb hamar sürüşmə sahəsi qurur
function align(im, H, BL) {
  let fx = () => 0, fy = () => 0, q = 0;
  for (const [span, step] of [[1.5, .5], [.75, .25], [.3, .15]]) {
    const p = BL.map((B) => {
      const cx = fx(B.x, B.y), cy = fy(B.x, B.y), pts = B.b.map((b) => local(H, b)); let best = -9, bx = 0, by = 0;
      for (let dx = -span; dx <= span + .01; dx += step) for (let dy = -span; dy <= span + .01; dy += step) { const s = fitScore(im, pts, cx + dx, cy + dy) - .004 * (dx * dx + dy * dy); if (s > best) { best = s; bx = dx; by = dy; } }
      return { x: B.x, y: B.y, dx: cx + bx, dy: cy + by, w: Math.max(.001, best) ** 2, s: best };
    });
    q = [...p].map((a) => a.s).sort((a, b) => a - b)[p.length >> 1];
    fx = polyfit(p, 'dx'); fy = polyfit(p, 'dy');
  }
  return { map: (x, y) => H(x + fx(x, y), y + fy(x, y)), q };
}

// künc kvadratlarının mümkün yerləşmələri: dörd dönmə ilə
function* poses(im) {
  const sq = squares(im); if (sq.length < 4) return;
  for (const { q } of quads(sq)) for (let rot = 0; rot < 4; rot++) {
    const c = [0, 1, 2, 3].map((i) => q[(i + rot) % 4]);
    const wd = Math.hypot(c[0].x - c[1].x, c[0].y - c[1].y), ht = Math.hypot(c[1].x - c[2].x, c[1].y - c[2].y);
    if (ht < wd * 1.02) continue;
    const H = homography(CORNERS, c); if (H) yield { H, c };
  }
}
function bestPose(im, P, probe) {
  let best = null;
  for (const { H, c } of P) {
    let s = 0; for (const B of probe) { const p = B.b.slice(0, 8).map((b) => local(H, b)); let m = -9; for (const dx of [-.8, -.4, 0, .4, .8]) for (const dy of [-.8, -.4, 0, .4, .8]) m = Math.max(m, fitScore(im, p, dx, dy)); s += m; }
    s /= probe.length; if (!best || s > best.s) best = { s, H, c };
  }
  return best;
}
/* {ok:false, why} — 'corners': kart tam görünmür, 'blur': aydın deyil.
   {ok:true, page:1, no, grp, variant, sinif, answers, flags, corners, map} */
export function readCard(im, P = [...poses(im)]) {
  const best = bestPose(im, P, BLOCKS.filter((_, i) => i % 3 === 0));
  if (!best || best.s < .05) return { ok: false, why: 'corners' };
  const { map, q } = align(im, best.H, BLOCKS);
  if (q < .1) return { ok: false, why: best.s < .1 ? 'corners' : 'blur', corners: best.c };
  return { ...marks(im, map, best.H, CARD), page: 1, map, corners: best.c, q };
}
/* Blokun arxa üzü: 3×3 çərçivə. Yuxarı-aşağı istiqamət «Cavab:» xəttindən bilinir: o, çərçivənin altından 2,5 mm yuxarıdadır.
   Kağız əyilə bilər, ona görə hər parça öz sürüşməsini tapır. */
function backScore(im, H) {
  const v = [], seg = (x0, x1, y, k) => { let s = 0, w = 0; for (let i = 0; i < 11; i++) { const f = i / 10, x = x0 + (x1 - x0) * f, yy = y + k * (f - .5), at = (Y) => { const [u, z] = H(x, Y); return px(im, u, z); }, o = Math.max(at(yy - .9), at(yy + .9)); s += o - at(yy); w += o; } return s / w; };
  for (const s of COL) for (const [a, b] of [[17, 36], [37, 56]]) for (const y of [101.6, 193.3]) {
    let m = -9, d0 = 0, k0 = 0; for (let d = -3.6; d <= 3.61; d += .2) for (const k of [-.6, 0, .6]) { const q = Math.min(seg(s + a, s + b, y + d, k), seg(s + a, s + b, y + 2.1 + d, k)); if (q > m) { m = q; d0 = d; k0 = k; } }
    const near = (z) => Math.max(...[-.4, -.2, 0, .2, .4].map((e) => seg(s + a, s + b, z + d0 + e, k0)));
    v.push({ m, up: near(y - 2.5) - near(y + 4.5) });
  }
  const med = (f) => { const o = v.map(f).sort((x, y) => x - y); return (o[5] + o[6]) / 2; };
  return { frame: med((x) => x.m), up: med((x) => x.up) };
}
/* Sınağın növünə görə istənilən səhifəni oxuyur: page 1 cavab kartı, 2+ yazılı vərəq.
   Blokun arxa üzündə iş nömrəsi yoxdur: {page:2, no:null, back:true} */
export function readPage(im, exam) {
  const P = [...poses(im)]; if (!P.length) return { ok: false, why: 'corners' };
  if (!isB(exam)) {
    const r = readCard(im, P); if (r.ok) return r;
    if (r.why === 'blur') return r;
    let b = null; for (const { H, c } of P) { const e = backScore(im, H); if (e.frame > .07 && e.up > .06 && (!b || e.frame + e.up > b.e)) b = { e: e.frame + e.up, H, c }; }
    if (b) return { ok: true, page: 2, no: null, back: true, corners: b.c, map: b.H, flags: [] };
    return r;
  }
  const G = layout(exam), no = blocks(G.front).slice(0, 2), best = bestPose(im, P, no);
  if (!best || best.s < .06) return { ok: false, why: 'corners' };
  // nömrə cədvəlinə görə kiçik sürüşmə
  let sx = 0, sy = 0, m = -9; const pts = no.map((B) => B.b.map((b) => local(best.H, b))); for (let dx = -1.4; dx <= 1.41; dx += .2) for (let dy = -1.4; dy <= 1.41; dy += .2) { const s = fitScore(im, pts[0], dx, dy) + fitScore(im, pts[1], dx, dy); if (s > m) { m = s; sx = dx; sy = dy; } }
  if (m / 2 < .1) return { ok: false, why: 'blur', corners: best.c };
  const near = (x, y) => best.H(x + sx, y + sy), R = reader(im, near, best.H), bits = G.head.code.map((o) => (R.fill(o) > .5 ? 1 : 0)), page = bits[0] * 4 + bits[1] * 2 + bits[2];
  if (!page || codeBits(page)[3] !== bits[3] || page > G.sheets.length + 1) return { ok: false, why: 'kind', corners: best.c };
  if (page > 1) { const f = [], no5 = G.head.no.map((c, q) => R.pick(c, { p: 'no', q }, f)); return { ok: true, page, no: no5.every((d) => d >= 0) ? +no5.join('') || null : null, corners: best.c, map: best.H, flags: f }; }
  const { map, q } = align(im, best.H, blocks(G.front)); if (q < .1) return { ok: false, why: 'blur', corners: best.c };
  return { ...marks(im, map, best.H, G.front, KINDS[kindOf(exam)].sinif), page: 1, map, corners: best.c, q };
}

const T = .36, LO = .2;
function reader(im, map, H) {
  const cache = new Map();
  const cell = (i, j) => { // 12 mm-lik xanada kağızın ağlığı
    const k = i * 100 + j; if (cache.has(k)) return cache.get(k);
    const v = []; for (let a = 0; a < 12; a++) for (let b = 0; b < 12; b++) { const [x, y] = map(i * 12 + a + .5, j * 12 + b + .5); v.push(px(im, x, y)); }
    v.sort((a, b) => a - b); const r = v[Math.floor(v.length * .88)]; cache.set(k, r); return r;
  };
  const paper = (x, y) => {
    const u = Math.max(1, Math.min(15.4, x / 12 - .5)), v = Math.max(1, Math.min(22.4, y / 12 - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j;
    return (cell(i, j) * (1 - a) + cell(i + 1, j) * a) * (1 - b) + (cell(i, j + 1) * (1 - a) + cell(i + 1, j + 1) * a) * b;
  };
  let br = 0; for (const [x, y] of CORNERS) { let s = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const [u, v] = H(x + a, y + b); s += px(im, u, v); } br += s / 9 / paper(x, y) / 4; }
  br = Math.min(.6, br);
  const fill = ([x, y, r, base]) => {
    let s = 0, c = 0; const R = r * .72;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { if (i * i + j * j > 9.5) continue; const [u, v] = map(x + i / 3 * R, y + j / 3 * R); s += px(im, u, v); c++; }
    const w = paper(x, y), d = (w - s / c) / (w * (1 - br)); return (d - base) / (1 - base);
  };
  const pick = (list, at, flags) => {
    const v = list.map(fill), o = v.map((x, i) => [x, i]).sort((a, b) => b[0] - a[0]), [m, i] = o[0], s = o[1][0];
    if (m < LO) return -1;
    if (m < T) { if (m - s < .1) return -1; flags.push({ ...at, t: 'zəif' }); return i; }
    if (s >= T && s > m * .62) { flags.push({ ...at, t: 'iki' }); return -2; }
    if (s >= LO + .06) flags.push({ ...at, t: 'pozulub' });
    return i;
  };
  return { fill, pick };
}
function marks(im, map, H, G, sinif) {
  const R = reader(im, map, H), { fill } = R, flags = [], pick = (l, at) => R.pick(l, at, flags);
  // 27-ci sual: bir sətirdə bir neçə dairə ola bilər
  const pickMany = (list, at) => {
    const v = list.map(fill), m = Math.max(...v);
    if (m < T) { const i = pick(list, at); return i < 0 ? '' : 'abcde'[i]; }
    let o = ''; v.forEach((x, i) => { if (x >= T && x > m * .62) o += 'abcde'[i]; else if (x >= LO + .06) flags.push({ ...at, t: 'pozulub' }); });
    return o;
  };
  const ds = G.no.map((c, q) => pick(c, { p: 'no', q }));
  const no = ds.every((d) => d >= 0) ? +ds.join('') || null : null;
  const v = pick(G.variant, { p: 'variant' }), old = G === CARD, si = old ? pick(G.sinif, { p: 'sinif' }) : -1, g = old ? pick(G.qrup, { p: 'qrup' }) : -1, a = old ? pick(G.alt, { p: 'alt' }) : -1;
  let grp = old ? null : 'B';
  if (g === 1 || g === 3) grp = GR[g];
  else if (g === 0 && (a === 0 || a === 1)) grp = '1' + ALT[a];
  else if (g === 2 && a >= 2) grp = '3' + ALT[a];
  const answers = G.subjects.map((s, S) => ({
    c: s.c.map((l, q) => { const i = pick(l, { p: 'c', s: S, q }); return i === -1 ? '-' : i === -2 ? '*' : 'ABCDE'[i]; }).join(''),
    k: s.k.map((g, q) => g.map((l) => { const i = pick(l, { p: 'k', s: S, q }); return i === -1 ? ' ' : i === -2 ? '*' : DIG[i]; }).join('').trim().replace(/ +/g, () => { flags.push({ p: 'k', s: S, q, t: 'boşluq' }); return ''; })),
    ...(old ? { m: mStr(s.m.map((l) => pickMany(l, { p: 'm', s: S, q: 0 }))) } : {}),
    ...(s.t?.length ? { t: s.t.map((l) => { const i = pick(l, { p: 't', s: S, q: 0 }); return i === -1 ? '-' : i === -2 ? '*' : 'AB'[i]; }).join('') } : {}),
    w: old ? s.w.map((l, q) => { const i = pick(l, { p: 'w', s: S, q }); return i < 0 ? null : i; }) : Array(G.wn[S]).fill(null),
  }));
  return { ok: true, no, grp, variant: v < 0 ? null : 'AB'[v], sinif: old ? (si < 0 ? null : [10, 11][si]) : sinif, answers, flags };
}

// müəllimin gözlə yoxlaması üçün düzəldilmiş kart şəkli
export function flatten(im, map, scale = 4) {
  // koordinat hər 16 pikseldən bir hesablanır, arası xətti doldurulur: tam hesabdan qat-qat sürətlidir
  const w = 210 * scale, h = 297 * scale, d = new Uint8ClampedArray(w * h * 4), Q = 16, gw = Math.ceil(w / Q) + 1, gh = Math.ceil(h / Q) + 1, U = new Float32Array(gw * gh), V = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const [u, v] = map(i * Q / scale, j * Q / scale); U[j * gw + i] = u; V[j * gw + i] = v; }
  const { g, w: W, h: H } = im;
  for (let y = 0; y < h; y++) {
    const j = (y / Q) | 0, b = y / Q - j;
    for (let x = 0, k = y * w * 4; x < w; x++, k += 4) {
      const i = (x / Q) | 0, a = x / Q - i, n = j * gw + i, u = (U[n] * (1 - a) + U[n + 1] * a) * (1 - b) + (U[n + gw] * (1 - a) + U[n + gw + 1] * a) * b, v = (V[n] * (1 - a) + V[n + 1] * a) * (1 - b) + (V[n + gw] * (1 - a) + V[n + gw + 1] * a) * b;
      let p = 200; if (u >= 0 && v >= 0 && u < W - 1 && v < H - 1) { const X = u | 0, Y = v | 0, e = u - X, f = v - Y, m = Y * W + X; p = (g[m] * (1 - e) + g[m + 1] * e) * (1 - f) + (g[m + W] * (1 - e) + g[m + W + 1] * e) * f; }
      d[k] = d[k + 1] = d[k + 2] = p; d[k + 3] = 255;
    }
  }
  return { d, w, h };
}
