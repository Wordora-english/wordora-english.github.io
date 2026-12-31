// ✉️ Sirli zərflər: temalar və sual ideyaları
export const THEMES = {
  space: { n: "Kosmos", i: "🚀", a: "#1b1f5e", b: "#7a3fd1", f: ["⭐", "🪐", "🌙", "☄️"], w: ["astronavt", "uzaq bir planet", "raket", "Ayda ev"] },
  detective: { n: "Dedektiv", i: "🕵️", a: "#3a2a20", b: "#8a5a2b", f: ["🔍", "🗝️", "👣", "📜"], w: ["itmiş açar", "sirli iz", "dedektiv", "gizli məktub"] },
  castle: { n: "Qala", i: "🏰", a: "#5a2a6e", b: "#c2557f", f: ["👑", "🐉", "⚔️", "🛡️"], w: ["əjdaha", "cəsur cəngavər", "köhnə qala", "kraliça"] },
  ocean: { n: "Okean", i: "🌊", a: "#04516e", b: "#0a8f96", f: ["🐠", "🐙", "🐚", "🐬"], w: ["delfin", "dəniz dibi", "nəhəng ahtapot", "gəmi"] },
  jungle: { n: "Cəngəllik", i: "🦜", a: "#1a5a2c", b: "#4a8a1e", f: ["🌴", "🐒", "🐍", "🦋"], w: ["meymun", "tutuquşu", "yağış meşəsi", "itmiş səyyah"] },
  cinema: { n: "Kino", i: "🎬", a: "#7a1022", b: "#c8453a", f: ["🍿", "🎥", "🎟️", "⭐"], w: ["film qəhrəmanı", "rejissor", "kinoteatr", "ən qorxulu səhnə"] },
  sport: { n: "İdman", i: "⚽", a: "#14603f", b: "#1b8f58", f: ["🏆", "🏀", "🥇", "🎾"], w: ["son dəqiqə qolu", "məşqçi", "çempion", "basketbol komandası"] },
  food: { n: "Yemək", i: "🍕", a: "#a3420a", b: "#c9701a", f: ["🍔", "🍩", "🍓", "🌶️"], w: ["aşpaz", "nəhəng pizza", "sirli resept", "acı bibər"] },
  music: { n: "Musiqi", i: "🎵", a: "#6a1b8a", b: "#c2338c", f: ["🎸", "🎧", "🎹", "🎤"], w: ["konsert", "gitaraçı", "yeni mahnı", "məktəb qrupu"] },
  winter: { n: "Qış", i: "❄️", a: "#1c4f8c", b: "#3d86bd", f: ["⛄", "🎿", "🌨️", "🧣"], w: ["qar adamı", "xizək", "donmuş göl", "Yeni il gecəsi"] },
  robot: { n: "Robotlar", i: "🤖", a: "#2b3a4a", b: "#2f7a9a", f: ["⚙️", "🔋", "💾", "🛸"], w: ["ağıllı robot", "ixtiraçı", "2100-cü il", "sınıq kompüter"] },
  pirate: { n: "Piratlar", i: "🏴‍☠️", a: "#23232f", b: "#8a3a2a", f: ["🦜", "💰", "🗺️", "⚓"], w: ["pirat kapitan", "xəzinə sandığı", "gizli ada", "fırtına"] },
};
export const GRAM = ["Past Simple", "Present Perfect", "Present Continuous", "First Conditional", "Second Conditional", "Passive Voice", "a / an / the", "in / on / at", "much / many", "must / can / should", "müqayisə dərəcəsi (bigger, the biggest)", "yeni bir söz (mənasını soruş)", "phrasal verb", "sinonim", "question tag"];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const idea = (t) => `İdeya: “${pick(THEMES[t].w)}” haqqında cümlə qur və bunu yoxla: ${pick(GRAM)}.`;
