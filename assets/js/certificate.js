// =========================================================
//  WORDORA — premium sertifikat (canvas-da çəkilir, PDF-ə yerləşdirilir)
//  Fil sümüyü kağız, tünd göy çərçivə, qızılı yazılar, möhür.
//  Şriftlər saytın içindədir (assets/fonts/cert) — Azərbaycan hərfləri tam.
// =========================================================
import { PDFDocument } from "../vendor/pdf-lib/pdf-lib.esm.min.js";
import { TEACHER_NAME } from "./config.js";

const W = 2339, H = 1654;   // A4 (üfüqi), ~200 dpi
const NAVY = "#0f1b3d", NAVY2 = "#1d2c63", INK = "#1b2440", MUTED = "#6a6577", VIOLET = "#6d43d9";
const SERIF = "WdSerif, Georgia, serif", CAPS = "WdCaps, WdSerif, Georgia, serif",
      SCRIPT = "WdScript, WdSerif, cursive", SANS = "Inter, Arial, sans-serif";

// ---------- şriftlər ----------
const LAT = "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const EXT = "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF";
const FACES = [
  ["WdSerif", "playfair-display", "700", "normal"],
  ["WdSerif", "playfair-display", "700", "italic"],
  ["WdSerif", "playfair-display", "400", "italic"],
  ["WdCaps", "cinzel", "600", "normal"],
  ["WdCaps", "cinzel", "700", "normal"],
  ["WdScript", "great-vibes", "400", "normal"],
];
let fontsReady = null;
function loadFonts() {
  if (fontsReady) return fontsReady;
  const base = new URL("../fonts/cert/", import.meta.url).href;
  const jobs = [];
  for (const [fam, file, weight, style] of FACES) {
    for (const [sub, range] of [["latin", LAT], ["latin-ext", EXT]]) {
      const f = new FontFace(fam, `url(${base}${file}-${sub}-${weight}-${style}.woff2) format("woff2")`, { weight, style, unicodeRange: range });
      jobs.push(f.load().then((ff) => document.fonts.add(ff)).catch(() => {}));
    }
  }
  jobs.push(...["600 34px Inter", "500 30px Inter", "400 30px Inter"].map((f) => document.fonts.load(f).catch(() => {})));
  fontsReady = Promise.all(jobs);
  return fontsReady;
}

function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

// ---------- köməkçilər ----------
function setFont(x, text, maxW, size, weight, family, style = "normal", spacing = 0) {
  let s = size;
  for (;;) {
    x.font = `${style} ${weight} ${s}px ${family}`;
    const w = spacedWidth(x, text, spacing * s / size);
    if (w <= maxW || s <= 20) return spacing * s / size;
    s -= 2;
  }
}
function spacedWidth(x, t, sp) { return sp ? [...t].reduce((a, ch) => a + x.measureText(ch).width + sp, -sp) : x.measureText(t).width; }
// mərkəzə düzülmüş, hərflər arası boşluqlu yazı
function spaced(x, t, cx, y, sp) {
  if (!sp) { x.textAlign = "center"; x.fillText(t, cx, y); return; }
  const w = spacedWidth(x, t, sp); let px = cx - w / 2;
  x.textAlign = "left";
  for (const ch of t) { x.fillText(ch, px, y); px += x.measureText(ch).width + sp; }
  x.textAlign = "center";
}
function gold(x, y0, y1, x0 = 0, x1 = 0) {
  const g = x.createLinearGradient(x0, y0, x1 || x0, y1);
  g.addColorStop(0, "#8a6416"); g.addColorStop(.28, "#e9c766"); g.addColorStop(.5, "#fbeaa6");
  g.addColorStop(.62, "#c99a36"); g.addColorStop(1, "#7c5710");
  return g;
}
function diamond(x, cx, cy, r) { x.beginPath(); x.moveTo(cx, cy - r); x.lineTo(cx + r, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r, cy); x.closePath(); x.fill(); }
function star(x, cx, cy, R, r, n = 5) {
  x.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? r : R; x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  x.closePath(); x.fill();
}
// ortası qalın, ucları sönən qızılı xətt
function fadeLine(x, cx, y, half, w = 3) {
  const g = x.createLinearGradient(cx - half, 0, cx + half, 0);
  g.addColorStop(0, "rgba(201,154,54,0)"); g.addColorStop(.5, "#c99a36"); g.addColorStop(1, "rgba(201,154,54,0)");
  x.fillStyle = g; x.fillRect(cx - half, y - w / 2, half * 2, w);
}
// dəfnə budağı (side = -1 sol, 1 sağ) — aşağıdan yuxarı, rəqəmi əhatə edir
function laurel(x, cx, cy, side, fill) {
  x.save(); x.translate(cx, cy); x.scale(side, 1);
  const P0 = [0, 62], P1 = [62, 40], P2 = [56, -60];
  const pt = (t) => [(1 - t) ** 2 * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0], (1 - t) ** 2 * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1]];
  const tan = (t) => Math.atan2(2 * (1 - t) * (P1[1] - P0[1]) + 2 * t * (P2[1] - P1[1]), 2 * (1 - t) * (P1[0] - P0[0]) + 2 * t * (P2[0] - P1[0]));
  x.strokeStyle = fill; x.fillStyle = fill; x.lineWidth = 4; x.lineCap = "round";
  x.beginPath(); x.moveTo(...P0); x.quadraticCurveTo(...P1, ...P2); x.stroke();
  const leaf = (px, py, a, len, wid) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(len * .5, -wid, len, 0); x.quadraticCurveTo(len * .5, wid, 0, 0); x.fill(); x.restore(); };
  for (let i = 0; i < 6; i++) {
    const t = .12 + i * .15, [px, py] = pt(t), a = tan(t);
    leaf(px, py, a - .7, 34 - i * 1.5, 10);   // xarici yarpaq
    leaf(px, py, a + .55, 28 - i * 1.5, 8.5);   // daxili yarpaq
  }
  const [ex, ey] = pt(1); leaf(ex, ey, tan(1), 30, 9);
  x.beginPath(); x.arc(P0[0], P0[1], 6, 0, Math.PI * 2); x.fill();
  x.restore();
}
// künc naxışı
function corner(x, cx, cy, sx, sy) {
  x.save(); x.translate(cx, cy); x.scale(sx, sy);
  x.strokeStyle = gold(x, -10, 150); x.fillStyle = gold(x, -10, 150);
  x.lineWidth = 4;
  x.beginPath(); x.moveTo(0, 150); x.lineTo(0, 0); x.lineTo(150, 0); x.stroke();
  x.lineWidth = 2;
  x.beginPath(); x.moveTo(18, 110); x.lineTo(18, 18); x.lineTo(110, 18); x.stroke();
  x.beginPath(); x.arc(18, 18, 46, 0, Math.PI / 2); x.stroke();
  x.beginPath(); x.arc(18, 18, 30, 0, Math.PI / 2); x.stroke();
  diamond(x, 0, 0, 13); diamond(x, 150, 0, 7); diamond(x, 0, 150, 7);
  x.beginPath(); x.arc(42, 42, 6, 0, Math.PI * 2); x.fill();
  x.restore();
}

const pctText = (p) => `${Math.round(Number(p) * 10) / 10}%`;

// Səhvsiz və ya 1 səhvlə yazanlar — xüsusi "Fərqlənmə" sertifikatı alır
export const ELITE_MAX_MISTAKES = 1;
export function isElite(info) { return Number.isInteger(info?.mistakes) && info.mistakes >= 0 && info.mistakes <= ELITE_MAX_MISTAKES; }
// Testin qapalı suallarında səhv sayı (esse sayılmır). details[n].frac < 1 → səhv
export function countMistakes(questions, details) {
  const qs = (questions || []).filter((q) => q.type !== "essay");
  if (!qs.length || !details) return null;
  return qs.filter((q) => !((Number(details[q.n]?.frac) || 0) >= 1)).length;
}

export async function drawCertificate(info) {
  await loadFonts();
  return isElite(info) ? drawElite(info) : drawClassic(info);
}

async function drawClassic({ name, className, title, percent, date, code, serial, lines, big }) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.textBaseline = "alphabetic"; x.textAlign = "center";
  const cx = W / 2;

  // ---- kağız ----
  const bg = x.createRadialGradient(cx, H * .45, 200, cx, H / 2, W * .62);
  bg.addColorStop(0, "#fffdf8"); bg.addColorStop(.7, "#fbf6ea"); bg.addColorStop(1, "#f2e8d2");
  x.fillStyle = bg; x.fillRect(0, 0, W, H);

  // ---- gilyoş (təhlükəsizlik naxışı) ----
  x.save(); x.translate(cx, H * .52); x.strokeStyle = "rgba(176,134,48,.075)"; x.lineWidth = 1.4;
  for (let k = 0; k < 48; k++) { x.rotate(Math.PI / 48); x.beginPath(); x.ellipse(0, 0, 640, 250, 0, 0, Math.PI * 2); x.stroke(); }
  x.restore();
  x.save(); x.strokeStyle = "rgba(29,44,99,.045)"; x.lineWidth = 1.2;
  for (let j = 0; j < 14; j++) {
    x.beginPath();
    for (let px = 90; px <= W - 90; px += 8) x.lineTo(px, 150 + j * 6 + Math.sin(px / 38 + j * .5) * 9);
    x.stroke();
    x.beginPath();
    for (let px = 90; px <= W - 90; px += 8) x.lineTo(px, H - 150 - j * 6 + Math.sin(px / 38 + j * .5) * 9);
    x.stroke();
  }
  x.restore();

  // ---- loqo su nişanı ----
  let logo = null;
  try { logo = await loadImg(new URL("../img/logo-icon.png", import.meta.url).href); } catch {}
  if (logo) { x.save(); x.globalAlpha = .045; x.drawImage(logo, cx - 380, H * .52 - 380, 760, 760); x.restore(); }

  // ---- çərçivə ----
  const fr = x.createLinearGradient(0, 0, W, H);
  fr.addColorStop(0, "#0b1533"); fr.addColorStop(.5, NAVY2); fr.addColorStop(1, "#0b1533");
  x.fillStyle = fr;
  x.fillRect(0, 0, W, 54); x.fillRect(0, H - 54, W, 54); x.fillRect(0, 0, 54, H); x.fillRect(W - 54, 0, 54, H);
  // tünd zolaqda incə qızılı naxış
  x.fillStyle = "rgba(233,199,102,.55)";
  for (let px = 90; px < W - 60; px += 46) { diamond(x, px, 27, 4); diamond(x, px, H - 27, 4); }
  for (let py = 90; py < H - 60; py += 46) { diamond(x, 27, py, 4); diamond(x, W - 27, py, 4); }
  x.strokeStyle = gold(x, 0, H, 0, W); x.lineWidth = 7; x.strokeRect(66, 66, W - 132, H - 132);
  x.lineWidth = 2; x.strokeRect(84, 84, W - 168, H - 168);
  corner(x, 104, 104, 1, 1); corner(x, W - 104, 104, -1, 1); corner(x, 104, H - 104, 1, -1); corner(x, W - 104, H - 104, -1, -1);

  // ---- başlıq ----
  if (logo) x.drawImage(logo, cx - 68, 118, 136, 136);
  x.font = "600 46px " + CAPS;
  const sp = 10, wW = spacedWidth(x, "WORD", sp), oW = spacedWidth(x, "ORA", sp), x0 = cx - (wW + sp + oW) / 2;
  x.fillStyle = NAVY; spaced(x, "WORD", x0 + wW / 2, 312, sp);
  x.fillStyle = VIOLET; spaced(x, "ORA", x0 + wW + sp + oW / 2, 312, sp);
  x.fillStyle = MUTED; x.font = "italic 400 28px " + SERIF; x.fillText("More Words  ·  Bigger Dreams", cx, 354);

  // SERTİFİKAT — qızılı folqa
  x.font = "700 132px " + CAPS;
  x.save(); x.shadowColor = "rgba(90,60,10,.28)"; x.shadowOffsetY = 4; x.shadowBlur = 6;
  x.fillStyle = gold(x, 395, 505); spaced(x, "SERTİFİKAT", cx, 505, 22);
  x.restore();

  // CERTIFICATE OF ACHIEVEMENT ◆
  x.font = "600 30px " + CAPS; x.fillStyle = NAVY2;
  const sub = "CERTIFICATE OF ACHIEVEMENT", subW = spacedWidth(x, sub, 7);
  spaced(x, sub, cx, 568, 7);
  x.fillStyle = "#c99a36";
  x.fillRect(cx - subW / 2 - 250, 557, 210, 2.5); x.fillRect(cx + subW / 2 + 40, 557, 210, 2.5);
  diamond(x, cx - subW / 2 - 26, 558, 8); diamond(x, cx + subW / 2 + 26, 558, 8);

  // ---- ad ----
  x.fillStyle = MUTED; x.font = "italic 400 38px " + SERIF; x.fillText("Bu sertifikat təqdim olunur", cx, 668);
  x.fillStyle = NAVY; setFont(x, name, W - 620, 128, "700", SERIF, "italic");
  x.fillText(name, cx, 812);
  fadeLine(x, cx, 852, 560, 3);
  x.fillStyle = "#c99a36"; diamond(x, cx, 852, 10);
  x.fillStyle = "#fbf6ea"; diamond(x, cx, 852, 4);
  if (className) {
    x.fillStyle = MUTED; const s2 = setFont(x, className.toLocaleUpperCase("az"), 900, 28, "600", CAPS, "normal", 5);
    spaced(x, className.toLocaleUpperCase("az"), cx, 912, s2);
  }

  // ---- mətn ----
  const L = lines || ["ingilis dili üzrə", `«${title}»`, "sınağında göstərdiyi yüksək nəticəyə görə"];
  x.fillStyle = "#3b4260"; setFont(x, L[0], W - 640, 38, "400", SANS); x.fillText(L[0], cx, 992);
  x.fillStyle = NAVY; setFont(x, L[1], W - 640, 56, "700", SERIF); x.fillText(L[1], cx, 1068);
  x.fillStyle = "#3b4260"; setFont(x, L[2], W - 640, 38, "400", SANS); x.fillText(L[2], cx, 1132);

  // nəticə + dəfnə
  const B = big ?? pctText(percent);
  setFont(x, B, 760, 104, "700", SERIF);
  const bw = x.measureText(B).width;
  x.save(); x.shadowColor = "rgba(90,60,10,.25)"; x.shadowOffsetY = 3; x.shadowBlur = 5;
  x.fillStyle = gold(x, 1186, 1276); x.fillText(B, cx, 1272);
  x.restore();
  const lf = gold(x, 1150, 1300);
  laurel(x, cx - bw / 2 - 30, 1230, -1, lf); laurel(x, cx + bw / 2 + 30, 1230, 1, lf);

  // ---- möhür ----
  const sy = 1420, sR = 112;
  // lentlər
  for (const s of [-1, 1]) {
    x.save(); x.translate(cx + s * 34, sy + 40); x.rotate(s * .32);
    x.fillStyle = NAVY2; x.beginPath(); x.moveTo(-30, 0); x.lineTo(30, 0); x.lineTo(30, 84); x.lineTo(0, 64); x.lineTo(-30, 84); x.closePath(); x.fill();
    x.fillStyle = "#c99a36"; x.fillRect(-30, 0, 7, 78); x.fillRect(23, 0, 7, 78);
    x.restore();
  }
  x.save(); x.shadowColor = "rgba(40,30,0,.35)"; x.shadowBlur = 18; x.shadowOffsetY = 6;
  x.fillStyle = gold(x, sy - sR, sy + sR, cx - sR, cx + sR);
  x.beginPath();
  for (let i = 0; i < 64; i++) { const a = i * Math.PI / 32, r = i % 2 ? sR - 9 : sR; x.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r); }
  x.closePath(); x.fill(); x.restore();
  x.fillStyle = NAVY; x.beginPath(); x.arc(cx, sy, sR - 20, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#e9c766"; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, sy, sR - 28, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.arc(cx, sy, sR - 62, 0, Math.PI * 2); x.stroke();
  // dairəvi yazı
  x.fillStyle = "#f3d98a"; x.font = "600 17px " + CAPS;
  const ring = "WORDORA  ✦  MORE WORDS  ✦  BIGGER DREAMS  ✦  ";
  const rr = sR - 45, step = (Math.PI * 2) / [...ring].length;
  [...ring].forEach((ch, i) => {
    const a = -Math.PI / 2 + i * step;
    x.save(); x.translate(cx + Math.cos(a) * rr, sy + Math.sin(a) * rr); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 6); x.restore();
  });
  x.fillStyle = gold(x, sy - 40, sy + 30); star(x, cx, sy - 8, 30, 12);
  x.font = "700 20px " + CAPS; x.fillStyle = "#f3d98a";
  x.fillText((String(date).match(/\d{4}/) || [""])[0], cx, sy + 38);

  // ---- alt: tarix və imza ----
  const by = 1440;
  x.strokeStyle = "#c9b27a"; x.lineWidth = 2;
  x.textAlign = "center";
  x.fillStyle = NAVY; x.font = "700 40px " + SERIF; x.fillText(date, 420, by - 18);
  x.beginPath(); x.moveTo(230, by); x.lineTo(610, by); x.stroke();
  x.fillStyle = MUTED; x.font = "600 22px " + CAPS; spaced(x, "TARİX", 420, by + 38, 4);

  x.fillStyle = "#1e2a5a"; setFont(x, TEACHER_NAME, 400, 76, "400", SCRIPT); x.fillText(TEACHER_NAME, W - 420, by - 14);
  x.beginPath(); x.moveTo(W - 610, by); x.lineTo(W - 230, by); x.stroke();
  x.fillStyle = NAVY; x.font = "600 26px " + SANS; x.fillText(TEACHER_NAME, W - 420, by + 38);
  x.fillStyle = MUTED; x.font = "italic 400 24px " + SERIF; x.fillText("İngilis dili müəllimi", W - 420, by + 72);

  x.fillStyle = "#9a93a6"; x.font = "400 21px " + SANS;
  x.fillText(`№ ${serial}${code ? "  ·  " + code : ""}`, 420, by + 72);
  return c;
}

// =========================================================
//  FƏRQLƏNMƏ — gecə göyü fon, hər şey qızılı, tac, parıltılar
// =========================================================
function sparkle(x, cx, cy, r) {
  x.beginPath();
  x.moveTo(cx, cy - r); x.quadraticCurveTo(cx, cy, cx + r * .32, cy); x.quadraticCurveTo(cx, cy, cx, cy + r);
  x.quadraticCurveTo(cx, cy, cx - r * .32, cy); x.quadraticCurveTo(cx, cy, cx, cy - r); x.fill();
  x.beginPath();
  x.moveTo(cx - r * .6, cy); x.quadraticCurveTo(cx, cy, cx, cy - r * .2); x.quadraticCurveTo(cx, cy, cx + r * .6, cy);
  x.quadraticCurveTo(cx, cy, cx, cy + r * .2); x.quadraticCurveTo(cx, cy, cx - r * .6, cy); x.fill();
}
function crown(x, cx, cy, w) {
  const h = w * .62;
  x.beginPath();
  x.moveTo(cx - w / 2, cy + h / 2); x.lineTo(cx - w / 2, cy - h * .1); x.lineTo(cx - w * .27, cy + h * .12);
  x.lineTo(cx, cy - h / 2); x.lineTo(cx + w * .27, cy + h * .12); x.lineTo(cx + w / 2, cy - h * .1); x.lineTo(cx + w / 2, cy + h / 2);
  x.closePath(); x.fill();
  for (const [px, py] of [[cx - w / 2, cy - h * .1], [cx, cy - h / 2], [cx + w / 2, cy - h * .1]]) { x.beginPath(); x.arc(px, py, w * .07, 0, Math.PI * 2); x.fill(); }
}

async function drawElite({ name, className, title, percent, date, code, serial, lines, big, mistakes }) {
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const x = c.getContext("2d");
  x.textBaseline = "alphabetic"; x.textAlign = "center";
  const cx = W / 2, CREAM = "#f4ebd3", SOFT = "#bfb6cf";

  // ---- gecə göyü ----
  const bg = x.createRadialGradient(cx, H * .42, 120, cx, H / 2, W * .66);
  bg.addColorStop(0, "#22327a"); bg.addColorStop(.55, "#121c4a"); bg.addColorStop(1, "#070c25");
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  // gilyoş
  x.save(); x.translate(cx, H * .53); x.strokeStyle = "rgba(233,199,102,.075)"; x.lineWidth = 1.4;
  for (let k = 0; k < 60; k++) { x.rotate(Math.PI / 60); x.beginPath(); x.ellipse(0, 0, 700, 270, 0, 0, Math.PI * 2); x.stroke(); }
  x.restore();
  x.save(); x.strokeStyle = "rgba(233,199,102,.06)"; x.lineWidth = 1.2;
  for (let j = 0; j < 14; j++) for (const base of [150, H - 150]) {
    const dir = base < H / 2 ? 1 : -1;
    x.beginPath();
    for (let px = 90; px <= W - 90; px += 8) x.lineTo(px, base + dir * j * 6 + Math.sin(px / 38 + j * .5) * 9);
    x.stroke();
  }
  x.restore();
  // işıq şüaları (mərkəzdən)
  x.save(); x.translate(cx, 830); x.globalAlpha = .035; x.fillStyle = "#f3d98a";
  for (let i = 0; i < 36; i++) { x.rotate(Math.PI / 18); x.beginPath(); x.moveTo(0, 0); x.lineTo(-40, -1400); x.lineTo(40, -1400); x.closePath(); x.fill(); }
  x.restore();

  let logo = null;
  try { logo = await loadImg(new URL("../img/logo-icon.png", import.meta.url).href); } catch {}

  // ---- çərçivə ----
  x.fillStyle = "#050a1c";
  x.fillRect(0, 0, W, 54); x.fillRect(0, H - 54, W, 54); x.fillRect(0, 0, 54, H); x.fillRect(W - 54, 0, 54, H);
  x.fillStyle = "rgba(233,199,102,.75)";
  for (let px = 90; px < W - 60; px += 46) { diamond(x, px, 27, 4.5); diamond(x, px, H - 27, 4.5); }
  for (let py = 90; py < H - 60; py += 46) { diamond(x, 27, py, 4.5); diamond(x, W - 27, py, 4.5); }
  x.strokeStyle = gold(x, 0, H, 0, W); x.lineWidth = 9; x.strokeRect(64, 64, W - 128, H - 128);
  x.lineWidth = 2.5; x.strokeRect(84, 84, W - 168, H - 168);
  x.lineWidth = 1.2; x.strokeRect(94, 94, W - 188, H - 188);
  corner(x, 104, 104, 1, 1); corner(x, W - 104, 104, -1, 1); corner(x, 104, H - 104, 1, -1); corner(x, W - 104, H - 104, -1, -1);

  // ---- loqo medalyonu ----
  x.save(); x.shadowColor = "rgba(243,217,138,.55)"; x.shadowBlur = 30;
  x.fillStyle = gold(x, 110, 270, cx - 80, cx + 80); x.beginPath(); x.arc(cx, 190, 80, 0, Math.PI * 2); x.fill(); x.restore();
  x.fillStyle = "#fffaf0"; x.beginPath(); x.arc(cx, 190, 70, 0, Math.PI * 2); x.fill();
  if (logo) x.drawImage(logo, cx - 54, 136, 108, 108);

  x.font = "600 40px " + CAPS; x.fillStyle = "#e9c766"; spaced(x, "WORDORA", cx, 322, 14);

  // SERTİFİKAT
  x.font = "700 136px " + CAPS;
  x.save(); x.shadowColor = "rgba(243,217,138,.45)"; x.shadowBlur = 26;
  x.fillStyle = gold(x, 368, 480); spaced(x, "SERTİFİKAT", cx, 478, 22);
  x.restore();

  // lent: FƏRQLƏNMƏ
  const ry = 512, rh = 76, rw = 430;
  x.fillStyle = "#8a6416";
  for (const s of [-1, 1]) {
    const ex = cx + s * rw;
    x.beginPath(); x.moveTo(ex, ry + 16); x.lineTo(ex + s * 110, ry + 16); x.lineTo(ex + s * 80, ry + 16 + rh / 2); x.lineTo(ex + s * 110, ry + 16 + rh); x.lineTo(ex, ry + 16 + rh); x.closePath(); x.fill();
  }
  x.fillStyle = "#5e430c";
  for (const s of [-1, 1]) { const ex = cx + s * rw; x.beginPath(); x.moveTo(ex, ry + rh); x.lineTo(ex, ry + rh + 16); x.lineTo(ex - s * 22, ry + rh); x.closePath(); x.fill(); }
  x.save(); x.shadowColor = "rgba(0,0,0,.4)"; x.shadowBlur = 12; x.shadowOffsetY = 4;
  x.fillStyle = gold(x, ry, ry + rh); x.fillRect(cx - rw, ry, rw * 2, rh); x.restore();
  x.strokeStyle = "rgba(94,67,12,.6)"; x.lineWidth = 2; x.strokeRect(cx - rw + 10, ry + 8, rw * 2 - 20, rh - 16);
  x.fillStyle = "#0f1b3d"; x.font = "700 44px " + SERIF; spaced(x, "FƏRQLƏNMƏ", cx, ry + 54, 14);
  x.fillStyle = "#0f1b3d"; star(x, cx - 300, ry + 38, 14, 6); star(x, cx + 300, ry + 38, 14, 6);

  x.fillStyle = "#e9c766"; x.font = "600 26px " + CAPS; spaced(x, "CERTIFICATE OF EXCELLENCE", cx, 650, 9);

  // ---- ad ----
  x.fillStyle = SOFT; x.font = "italic 400 36px " + SERIF; x.fillText("Bu sertifikat fəxrlə təqdim olunur", cx, 722);
  setFont(x, name, W - 620, 132, "700", SERIF, "italic");
  x.save(); x.shadowColor = "rgba(243,217,138,.5)"; x.shadowBlur = 24;
  x.fillStyle = gold(x, 750, 870); x.fillText(name, cx, 858);
  x.restore();
  fadeLine(x, cx, 898, 600, 3);
  x.fillStyle = "#e9c766"; diamond(x, cx, 898, 11); x.fillStyle = "#121c4a"; diamond(x, cx, 898, 4.5);
  if (className) {
    x.fillStyle = SOFT; const s2 = setFont(x, className.toLocaleUpperCase("az"), 900, 27, "600", CAPS, "normal", 5);
    spaced(x, className.toLocaleUpperCase("az"), cx, 952, s2);
  }

  // ---- mətn ----
  const L = lines || ["ingilis dili üzrə", `«${title}»`, "sınağında göstərdiyi mükəmməl nəticəyə görə"];
  x.fillStyle = CREAM; setFont(x, L[0], W - 640, 36, "400", SANS); x.fillText(L[0], cx, 1010);
  x.fillStyle = "#ffffff"; setFont(x, L[1], W - 640, 54, "700", SERIF); x.fillText(L[1], cx, 1078);
  x.fillStyle = CREAM; setFont(x, L[2], W - 640, 36, "400", SANS); x.fillText(L[2], cx, 1134);

  const B = big ?? pctText(percent);
  setFont(x, B, 700, 100, "700", SERIF);
  const bw = x.measureText(B).width;
  x.save(); x.shadowColor = "rgba(243,217,138,.55)"; x.shadowBlur = 22;
  x.fillStyle = gold(x, 1200, 1286); x.fillText(B, cx, 1284);
  x.restore();
  const lf = gold(x, 1160, 1310);
  laurel(x, cx - bw / 2 - 30, 1248, -1, lf); laurel(x, cx + bw / 2 + 30, 1248, 1, lf);

  // ---- möhür (tac + səhvsiz) ----
  const sy = 1432, sR = 116;
  for (const s of [-1, 1]) {
    x.save(); x.translate(cx + s * 36, sy + 44); x.rotate(s * .32);
    x.fillStyle = "#8a6416"; x.beginPath(); x.moveTo(-32, 0); x.lineTo(32, 0); x.lineTo(32, 78); x.lineTo(0, 60); x.lineTo(-32, 78); x.closePath(); x.fill();
    x.fillStyle = "#e9c766"; x.fillRect(-32, 0, 6, 72); x.fillRect(26, 0, 6, 72);
    x.restore();
  }
  x.save(); x.shadowColor = "rgba(243,217,138,.6)"; x.shadowBlur = 34;
  x.fillStyle = gold(x, sy - sR, sy + sR, cx - sR, cx + sR);
  x.beginPath();
  for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36, r = i % 2 ? sR - 9 : sR; x.lineTo(cx + Math.cos(a) * r, sy + Math.sin(a) * r); }
  x.closePath(); x.fill(); x.restore();
  x.fillStyle = "#0b1433"; x.beginPath(); x.arc(cx, sy, sR - 20, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#e9c766"; x.lineWidth = 2.5; x.beginPath(); x.arc(cx, sy, sR - 28, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 1.5; x.beginPath(); x.arc(cx, sy, sR - 64, 0, Math.PI * 2); x.stroke();
  x.fillStyle = "#f3d98a"; x.font = "700 16px " + SERIF;
  const ring = "WORDORA  ✦  FƏRQLƏNMƏ  ✦  EXCELLENCE  ✦  ";
  const rr = sR - 46, step = (Math.PI * 2) / [...ring].length;
  [...ring].forEach((ch, i) => {
    const a = -Math.PI / 2 + i * step;
    x.save(); x.translate(cx + Math.cos(a) * rr, sy + Math.sin(a) * rr); x.rotate(a + Math.PI / 2); x.fillText(ch, 0, 6); x.restore();
  });
  x.fillStyle = gold(x, sy - 36, sy - 4); crown(x, cx, sy - 18, 40);
  const tag = mistakes === 0 ? "SƏHVSİZ" : `${mistakes} SƏHV`;
  x.fillStyle = "#f3d98a"; setFont(x, tag, 104, 24, "700", SERIF); x.fillText(tag, cx, sy + 24);
  x.font = "700 15px " + CAPS; x.fillStyle = "#c9a85a"; x.fillText((String(date).match(/\d{4}/) || [""])[0], cx, sy + 44);

  // ---- parıltılar ----
  x.save(); x.shadowColor = "rgba(255,236,170,.9)"; x.shadowBlur = 16; x.fillStyle = "#fff3c4";
  for (const [px, py, r] of [[cx - 760, 430, 22], [cx + 760, 420, 26], [cx - 690, 360, 11], [cx + 700, 350, 12], [cx - 1000, 860, 16], [cx + 1010, 840, 18],
    [cx - 610, 1210, 12], [cx + 620, 1190, 14], [cx - 330, 600, 9], [cx + 330, 600, 9], [cx - 140, 160, 10], [cx + 150, 150, 13], [cx - 980, 1100, 10], [cx + 990, 1080, 11]])
    sparkle(x, px, py, r);
  x.restore();

  // ---- alt ----
  const by = 1440;
  x.strokeStyle = "rgba(233,199,102,.7)"; x.lineWidth = 2;
  x.fillStyle = CREAM; x.font = "700 40px " + SERIF; x.fillText(date, 420, by - 18);
  x.beginPath(); x.moveTo(230, by); x.lineTo(610, by); x.stroke();
  x.fillStyle = SOFT; x.font = "600 22px " + CAPS; spaced(x, "TARİX", 420, by + 38, 4);
  x.fillStyle = "#8d88a6"; x.font = "400 21px " + SANS; x.fillText(`№ ${serial}${code ? "  ·  " + code : ""}`, 420, by + 72);

  x.fillStyle = "#f3d98a"; setFont(x, TEACHER_NAME, 400, 76, "400", SCRIPT); x.fillText(TEACHER_NAME, W - 420, by - 14);
  x.beginPath(); x.moveTo(W - 610, by); x.lineTo(W - 230, by); x.stroke();
  x.fillStyle = CREAM; x.font = "600 26px " + SANS; x.fillText(TEACHER_NAME, W - 420, by + 38);
  x.fillStyle = SOFT; x.font = "italic 400 24px " + SERIF; x.fillText("İngilis dili müəllimi", W - 420, by + 72);
  return c;
}

// Bir və ya bir neçə sertifikat — bir PDF faylında (hər biri ayrıca səhifə)
export async function downloadCertificates(list, filename) {
  const doc = await PDFDocument.create();
  for (const info of list) {
    const canvas = await drawCertificate(info);
    const png = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const img = await doc.embedPng(new Uint8Array(await png.arrayBuffer()));
    const page = doc.addPage([841.89, 595.28]);   // A4 üfüqi (pt)
    page.drawImage(img, { x: 0, y: 0, width: 841.89, height: 595.28 });
  }
  doc.setTitle(list.length === 1 ? `${isElite(list[0]) ? "Fərqlənmə sertifikatı" : "Sertifikat"} — ${list[0].name}` : "Sertifikatlar");
  doc.setAuthor(TEACHER_NAME);
  doc.setCreator("Wordora");
  const bytes = await doc.save();
  const blob = new Blob([bytes], { type: "application/pdf" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename || `Sertifikat_${list[0].name.replace(/[^\p{L}\p{N}]+/gu, "_")}.pdf`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}

export async function downloadCertificate(info) {
  return downloadCertificates([info]);
}
