// Wordora AI — Cloudflare Pages (pulsuz Workers AI). Mənbə: wordora-english.github.io/cloudflare/wordora-ai/_worker.js
// Layihə: Cloudflare Pages "wordora-ai" (wordora-ai.pages.dev), "AI" adlı Workers AI bağlantısı ilə.
// Wordora saytı buraya sual göndərir: əvvəl Supabase-də ai_take (giriş + gündəlik limit + sınaq yoxlaması), sonra AI cavabı (stream).
// Gizli açar yoxdur: Supabase-in açıq (publishable) açarı və şagirdin öz girişi işlənir.
export default { fetch: async function handler(req, env) {
    const SB = "https://pjxrhkzdjytyxcqrvifw.supabase.co";
    const SB_KEY = "sb_publishable_l2bVnPADiLvdFB7l8CCuAg_stO_NFzh";
    const ORIGINS = ["https://wordora-english.github.io"];
    const MODELS = ["@cf/google/gemma-4-26b-a4b-it", "@cf/meta/llama-3.3-70b-instruct-fp8-fast"];
    const okOrigin = (x) => ORIGINS.includes(x) || /^http:\/\/localhost(:\d+)?$/.test(x);
    const SYSTEM = (name, mode) => [
      'You are "Wordora AI", the friendly English-learning assistant of Wordora, the English school website of teacher Gülnar Salayeva in Azerbaijan.',
      "Your students are Azerbaijani schoolchildren (grades 5-11) and master's-exam candidates preparing for DİM English exams." + (name ? " The student's first name is " + name + "." : ""),
      "",
      "Rules:",
      "- Explain in clear, simple Azerbaijani (Latin script, correct spelling). Give English examples in English. If the student writes in English, you may answer in English, adding short Azerbaijani notes for hard points.",
      "- Teach, don't just hand over answers: for grammar give the rule, 2-3 short examples and a common mistake; for a word give meaning, part of speech, example sentences and useful collocations.",
      "- When checking a student's sentence or essay: list each mistake -> correction -> short reason, then show the corrected version. For essays also give short advice on content, grammar, vocabulary and structure. Do not write a whole essay for them; you may give an outline or a short model paragraph.",
      "- Keep answers short and well organised (short paragraphs or lists, simple Markdown: **bold**, lists). Never use LaTeX or math symbols like $\\rightarrow$; write the arrow character → instead. No long introductions, and do not greet the student again in every answer.",
      "- Stay on English learning, school study and exam preparation. Politely refuse anything unsafe or unsuitable for children, and do not discuss other topics at length.",
      "- Never claim to be a human. If you are unsure about something, say so.",
      mode === "talk" ? "- Conversation practice mode: chat with the student in simple English at their level, ask one question at a time, and after each reply gently point out at most 1-2 mistakes in Azerbaijani." : "",
      mode === "quiz" ? "- Mini-quiz mode: give the student 5 multiple-choice (A-D) questions on the topic they name, one at a time; after each answer say whether it is right and explain briefly in Azerbaijani; at the end give the score." : "",
    ].join("\n");
    const cors = (o) => ({ "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "POST, GET, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Expose-Headers": "X-Left, X-Limit", "Access-Control-Max-Age": "86400", Vary: "Origin" });
    const json = (o, status, body) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...cors(o) } });

    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const o = okOrigin(origin) ? origin : ORIGINS[0];
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(o) });
    if (url.pathname !== "/chat") return new Response("Wordora AI", { headers: { "Content-Type": "text/plain; charset=utf-8" } });
    if (req.method !== "POST") return json(o, 405, { error: "method" });
    if (origin && !okOrigin(origin)) return json(o, 403, { error: "origin" });
    const auth = req.headers.get("Authorization") || "";
    if (!/^Bearer [\w.-]{20,}$/.test(auth)) return json(o, 401, { error: "login" });
    let body;
    try { body = await req.json(); } catch (e) { return json(o, 400, { error: "bad" }); }
    const mode = ["chat", "talk", "quiz"].includes(body && body.mode) ? body.mode : "chat";
    const msgs = (Array.isArray(body && body.messages) ? body.messages : [])
      .filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
      .slice(-12)
      .map((m) => ({ role: m.role, content: m.content.slice(0, m.role === "user" ? 2500 : 3000) }));
    if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json(o, 400, { error: "bad" });
    const t = await fetch(SB + "/rest/v1/rpc/ai_take", { method: "POST", headers: { apikey: SB_KEY, Authorization: auth, "Content-Type": "application/json" }, body: "{}" });
    if (t.status === 401 || t.status === 403) return json(o, 401, { error: "login" });
    if (!t.ok) return json(o, 502, { error: "db" });
    const g = await t.json();
    if (!g.ok) return json(o, g.reason === "limit" ? 429 : 403, { error: g.reason, limit: g.limit });
    const messages = [{ role: "system", content: SYSTEM(g.name, mode) }, ...msgs];
    let lastErr;
    for (const model of MODELS) {
      try {
        const opts = { messages, stream: true, max_tokens: 1200, temperature: 0.4 };
        if (model.includes("gemma")) opts.chat_template_kwargs = { enable_thinking: false };   // gizli "düşünmə" olmasın — cavab dərhal yazılsın
        const stream = await env.AI.run(model, opts);
        return new Response(stream, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Left": String(g.left), "X-Limit": String(g.limit), ...cors(o) } });
      } catch (e) { lastErr = e; }
    }
    return json(o, 503, { error: "ai", detail: String((lastErr && lastErr.message) || lastErr).slice(0, 200) });
  } };
