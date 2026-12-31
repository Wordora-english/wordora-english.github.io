// =========================================================
//  WORDORA — Görünüş: gizli bölmələr (yalnız baş admin görür)
//  k: açar, n: ad, p: səhifələr, s: həmin səhifələrdən kənardakı hissələr
// =========================================================
export const SECTIONS = [
  { k: "s-ai", n: "🤖 Wordora AI", p: ["ai.html"] },
  { k: "s-gift", n: "🎁 Yeni il hədiyyələri", p: ["hediyye.html"] },
  { k: "s-map", n: "🗺️ Wordora xəritəsi", p: ["xerite.html"] },
  { k: "s-world", n: "🌍 Ümumi xəritə", p: ["dunya.html"] },
  { k: "s-ask", n: "✉️ Sirli zərflər", p: ["zerfler.html"] },
  { k: "s-shadow", n: "🎬 Shadowing", p: ["shadowing.html"] },
  { k: "s-olymp", n: "🏅 Olimpiada", p: ["olimpiada.html"] },
  { k: "s-daily", n: "🔥 Gündəlik məşq", p: ["practice.html"] },
  { k: "s-bank", n: "📚 Sual bankı (xəritələrdəki suallar da buradadır)", p: ["bank.html"] },
  { k: "s-words", n: "🔤 Söz kartları və günün sözü", p: ["words.html"], s: ["#wotd"] },
  { k: "s-mistakes", n: "📕 Səhvlərim", p: ["mistakes.html"] },
  { k: "s-goal", n: "🎯 Hədəf", p: ["goal.html"], s: ["#goal-box"] },
  { k: "s-ideas", n: "💡 İdeya müsabiqəsi", p: ["ideas.html"], s: ["#idea-box"] },
  { k: "s-card", n: "📋 Cavab kartı nəticələri", s: ["#card-box"] },
  { k: "s-quiz", n: "🎮 Canlı viktorina", p: ["live.html"], s: ["#live-join"] },
  { k: "s-chat", n: "🗨️ Chat", p: ["chat.html"] },
  { k: "s-msgs", n: "💬 Müəllimə sual", p: ["messages.html"] },
  { k: "s-hw", n: "📝 Ev tapşırıqları", p: ["homework.html"] },
  { k: "s-rank", n: "🏆 Reytinq", s: ["#rank", "#rank + #rank-box"] },
  { k: "s-topics", n: "🎯 Mövzularım", s: [".section-title#topics", "#topic-box"] },
  { k: "s-parent", n: "👨‍👩‍👧 Valideyn kodu", s: ["#parent-btn"] },
  { k: "s-att", n: "✅ Davamiyyət", s: ["#att-card"] },
  { k: "s-mat", n: "📄 Materiallar", s: ["#materials", "#materials + #mat-list"] },
  { k: "s-ann", n: "📢 Elanlar", s: ["#anns", "#anns + #ann-list"] },

  { k: "a-aiq", n: "💬 AI sualları", p: ["ai-admin.html"] },
  { k: "a-ask", n: "✉️ Zərflərə nəzarət", p: ["zerf-admin.html"] },
  { k: "a-blocked", n: "Bloklanan / məzun", t: "blocked" },
  { k: "a-tests", n: "Sınaqlar", t: "tests", p: ["test-edit.html", "test-results.html"] },
  { k: "a-hw", n: "📝 Tapşırıqlar", t: "hw" },
  { k: "a-bank", n: "🗂 Sual bankı", t: "bank" },
  { k: "a-quiz", n: "🎮 Viktorina", t: "live" },
  { k: "a-words", n: "🔤 Sözlər", t: "words" },
  { k: "a-daily", n: "🔥 Gündəlik məşq və sual bankı", p: ["daily-admin.html"] },
  { k: "a-video", n: "🎥 Canlı dərs", p: ["video-admin.html"] },
  { k: "a-errors", n: "🧭 Səhv xəritəsi", p: ["errors-admin.html"] },
  { k: "a-goals", n: "🎯 Hədəflər", p: ["goals-admin.html"] },
  { k: "a-ideas", n: "💡 İdeyalar", p: ["ideas-admin.html"] },
  { k: "a-kart", n: "📋 Cavab kartı skanı", s: ['a[href="kart/"].tab'] },
  { k: "a-msgs", n: "💬 Mesajlar", t: "msgs" },
  { k: "a-viol", n: "Pozuntular", t: "viol" },
  { k: "a-mat", n: "Materiallar", t: "mat" },
  { k: "a-ann", n: "Elanlar", t: "ann" },
  { k: "a-att", n: "✅ Davamiyyət", p: ["attendance.html"] },
  { k: "a-report", n: "📊 Aylıq hesabat", p: ["report.html"] },
  { k: "a-backup", n: "💾 Ehtiyat nüsxə", s: ["#backup-btn"] },
  { k: "a-storage", n: "🧹 Yaddaş", s: ["#storage-btn"] },
];
const KEY = "wd_vis";
const inKart = /\/kart\//.test(location.pathname);
const page = (location.pathname.split("/").pop() || "index.html").replace(/^([^.]+)$/, "$1.html");
const selOf = (x, owner) => [
  ...(x.p || []).map((p) => `a[href^="${p}"]`), ...(x.s || []),
  ...(x.t ? [`.tab[data-tab="${x.t}"]`, ...(owner ? [] : [`[data-panel="${x.t}"]`])] : []),
];
const blocked = (v) => !v.owner && (inKart
  ? v.hidden.includes(v.admin ? "a-kart" : "s-card")
  : SECTIONS.some((x) => v.hidden.includes(x.k) && (x.p || []).includes(page)));

function paint(v, sure) {
  let st = document.getElementById("wd-vis");
  if (!st) { st = document.createElement("style"); st.id = "wd-vis"; document.head.appendChild(st); }
  const sel = SECTIONS.filter((x) => v.hidden.includes(x.k)).flatMap((x) => selOf(x, v.owner)).join(",");
  // Baş admin gizli bölməni qırıq xətt içində görür, qalanlar heç görmür
  let css = sel ? `${sel}{${v.owner ? "outline:2px dashed #c9a227!important;outline-offset:-2px;opacity:.75" : "display:none!important"}}` : "";
  if (blocked(v)) {
    css += "body{visibility:hidden!important}";
    if (sure) location.replace((inKart ? "../" : "") + (v.admin ? "admin.html" : "portal.html"));
  }
  st.textContent = css;
}
export async function loadVisibility(sb) {
  let old = null;
  try { old = JSON.parse(localStorage.getItem(KEY)); if (old?.hidden) paint(old, false); } catch {}
  try {
    const { data: s } = await sb.auth.getSession();
    if (!s?.session) throw 0;
    const { data, error } = await sb.rpc("site_visibility");
    if (error || !data?.hidden) throw 0;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch {}
    paint(data, true);
    return data;
  } catch {
    if (old?.hidden) paint({ ...old, hidden: blocked(old) ? [] : old.hidden }, false);   // cavab yoxdursa, səhifə boş qalmasın
    return null;
  }
}
