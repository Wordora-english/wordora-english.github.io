// Wordora admini bu bölməyə ayrıca şifrəsiz girir: Wordora girişi (Supabase auth) ilə YTTM admin hesabı açılır.
// Wordora-da admin kimi daxil olmayıbsa — heç nə etmir, adi YTTM girişi göstərilir.
export async function wordoraLogin(store) {
  try {
    const [{ createClient }, cfg] = await Promise.all([
      import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'),
      import('../../assets/js/config.js'),
    ]);
    const sb = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
    const { data: s } = await sb.auth.getSession();
    if (!s?.session) return false;
    const { data, error } = await sb.rpc('yttm_wordora_login');
    if (error || !data?.token) return false;
    store.set('token', data.token);
    store.set('wordora', true);
    return true;
  } catch { return false; }
}
