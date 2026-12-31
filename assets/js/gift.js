// 🎁 Yeni il hədiyyəsi lenti: hansı ideyadan yaranıb və ideya sahibi kimdir (adlar bazadan gəlir)
import { sb, esc, classLabel } from "./app.js";
export const GIFTS = [
  { key: "map", icon: "🗺️", title: "Wordora xəritəsi", href: "xerite.html", text: "Bildiyin mövzuları fəth et, xəritədə öz bayrağını sanc." },
  { key: "shadow", icon: "🎬", title: "Film ilə shadowing", href: "shadowing.html", text: "Hər gün 1 dəqiqəlik kəsit: dinlə, təkrarla, aksentini düzəlt." },
  { key: "olymp", icon: "🏅", title: "Wordora Olimpiadası", href: "olimpiada.html", text: "Seçim, yarımfinal, final. Şifrələri aç, sirri tap!" },
];
export async function giftOwners() {
  const { data } = await sb.rpc("ideas_info");
  return (data?.winners || []).slice(0, 3);
}
const css = `.gift-rib{position:relative;display:flex;align-items:center;gap:12px;padding:12px 16px 12px 14px;margin:0 0 14px;border-radius:16px;color:#3b2500!important;background:linear-gradient(100deg,#ffe9a8,#ffcf57 55%,#ffb84d);box-shadow:0 8px 22px rgba(245,180,0,.28);overflow:hidden;text-decoration:none}
.gift-rib::before,.gift-rib::after{content:"";position:absolute;background:#d3263f;opacity:.9}
.gift-rib::before{right:46px;top:0;bottom:0;width:11px}.gift-rib::after{right:0;left:0;bottom:0;height:4px}
.gift-rib .g{font-size:1.9rem;line-height:1}.gift-rib .r{position:absolute;right:30px;top:50%;transform:translateY(-50%);font-size:1.9rem;z-index:1}
.gift-rib div{padding-right:62px;font-size:.88rem;line-height:1.35}.gift-rib b{display:block;font-family:var(--display);font-size:1.02rem}`;
export async function giftRibbon(el, i) {
  if (!document.getElementById("gift-css")) { const s = document.createElement("style"); s.id = "gift-css"; s.textContent = css; document.head.append(s); }
  const w = (await giftOwners().catch(() => []))[i];
  el.innerHTML = `<a class="gift-rib" href="hediyye.html"><span class="g">🎁</span><div><b>Wordora-nın 2027 Yeni il hədiyyəsi</b>${w ? `İdeya: <strong>${esc(w.name)}</strong>, ${esc(classLabel(w.class))} 🏆` : "Şagirdlərin öz ideyası əsasında"}</div><span class="r">🎀</span></a>`;
}
export function confetti(n = 140) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"); c.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:9500"; document.body.append(c);
  const x = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight, col = ["#f5b400", "#d3263f", "#7b4fe0", "#2f7ce0", "#12925c", "#fff"];
  const P = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * 120, y: H * .45, vx: (Math.random() - .5) * 13, vy: -Math.random() * 14 - 3, r: Math.random() * 6 + 4, a: Math.random() * 6, c: col[Math.floor(Math.random() * 6)] }));
  const t0 = performance.now();
  (function f(t) { x.clearRect(0, 0, W, H); for (const p of P) { p.x += p.vx; p.y += p.vy; p.vy += .32; p.vx *= .99; p.a += .15; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); } t - t0 < 3600 ? requestAnimationFrame(f) : c.remove(); })(t0);
}
