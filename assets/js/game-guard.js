// =========================================================
//  WORDORA — oyun qoruması (ərazi döyüşü, şəhər fəthi)
//  Sınaq qoruması ilə eyni qaydalar, amma hesab bloklanmır: yalnız həmin döyüş ləğv olunur.
//  • başqa proqrama / tab-a keçmək (2 san+), üzən pəncərə (3 san+), ekranı bölmək (2 san+)
//  • tam ekran (dəstəkləyən cihazlarda), mətni kopyalamaq bağlıdır
// =========================================================
const root = document.documentElement;
const fsOk = !!(root.requestFullscreen || root.webkitRequestFullscreen) && !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const goFs = () => { try { (root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen())?.catch?.(() => {}); } catch {} };
const touch = matchMedia("(pointer: coarse)").matches;
function split() {
  if (!touch || (window.visualViewport && visualViewport.scale > 1.01)) return false;   // barmaqla böyütmək bölünmə deyil
  const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), land = innerWidth > innerHeight;
  return innerWidth < (land ? b : a) * .8 || innerHeight < (land ? a : b) * .55;
}
if (!document.getElementById("gg-css")) {
  const s = document.createElement("style"); s.id = "gg-css";
  s.textContent = `.gg-on{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.gg-on main{transition:none}.gg-hide main{visibility:hidden}
  .gg-sh{position:fixed;inset:0;z-index:9000;display:none;place-items:center;padding:24px;text-align:center;background:var(--bg);color:var(--text)}.gg-hide .gg-sh{display:grid}.gg-sh h2{margin:.3rem 0}.gg-sh p{max-width:340px;margin:0 auto 14px;color:var(--muted)}`;
  document.head.append(s);
}
/** @param {(why:string, sec:number)=>void} onCheat — bir dəfə çağırılır, sonra qoruma dayanır */
export function gameGuard(onCheat) {
  let on = true, t0 = 0, why = "", wasFs = false;
  const sh = document.createElement("div"); sh.className = "gg-sh"; sh.innerHTML = `<div><div style="font-size:3rem">🛡️</div><h2></h2><p></p><button class="btn btn-primary" hidden>⛶ Döyüşə qayıt</button></div>`; document.body.append(sh);
  const [h, p, b] = ["h2", "p", "button"].map((x) => sh.querySelector(x));
  root.classList.add("gg-on"); if (fsOk) goFs();
  b.onclick = () => { goFs(); window.focus(); };
  const LIM = { app: 2, focus: 3, split: 2, fs: 6 };
  const NAME = { app: "başqa proqrama keçdi", focus: "üzən pəncərə açdı", split: "ekranı böldü", fs: "tam ekrandan çıxdı" };
  function tick() {
    if (!on) return;
    if (isFs()) wasFs = true;
    const k = document.visibilityState !== "visible" ? "app" : split() ? "split" : !document.hasFocus() ? "focus" : wasFs && !isFs() ? "fs" : "";
    if (k) {
      if (!t0) { t0 = Date.now(); why = k; } else if (k === "app") why = "app";
      if (k !== "app") {
        h.textContent = k === "fs" ? "Döyüş tam ekranda gedir" : k === "split" ? "Ekranı bölmək olmaz" : "Döyüşə qayıt!";
        p.textContent = `${LIM[why]} saniyədən çox kənarda qalsan, döyüş ləğv olunacaq.`; b.hidden = k !== "fs"; root.classList.add("gg-hide");
      } else root.classList.add("gg-hide");
      if (document.visibilityState === "visible" && Date.now() - t0 >= LIM[why] * 1000) fire();
    } else if (t0) {
      if (Date.now() - t0 >= LIM[why] * 1000) return fire();
      t0 = 0; root.classList.remove("gg-hide");
    }
  }
  function fire() { const s = Math.round((Date.now() - t0) / 1000), w = NAME[why]; stop(); onCheat(w, s); }
  const no = (e) => { if (on) e.preventDefault(); };
  const evs = [[document, "visibilitychange"], [window, "blur"], [window, "focus"], [window, "resize"], [document, "fullscreenchange"], [document, "webkitfullscreenchange"]];
  const ev = () => setTimeout(tick, 0); evs.forEach(([t, e]) => t.addEventListener(e, ev)); ["copy", "cut", "contextmenu"].forEach((e) => document.addEventListener(e, no));
  const iv = setInterval(tick, 500);
  function stop() {
    if (!on) return; on = false; clearInterval(iv); evs.forEach(([t, e]) => t.removeEventListener(e, ev)); ["copy", "cut", "contextmenu"].forEach((e) => document.removeEventListener(e, no));
    sh.remove(); root.classList.remove("gg-on", "gg-hide"); try { if (isFs()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {}
  }
  return { stop };
}
