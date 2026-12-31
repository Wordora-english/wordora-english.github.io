// Wordora ilə əlaqə: admin ortaq "Wordora" hesabına şifrəsiz girir, şagird öz nəticələrini görür.
let cl;
async function client() {
  if (cl) return cl;
  const [{ createClient }, cfg] = await Promise.all([
    import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'),
    import('../../assets/js/config.js'),
  ]);
  cl = createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
  import('../../assets/js/vis.js').then((m) => m.loadVisibility(cl)).catch(() => {});   // baş admin bu bölməni gizlədibsə
  return cl;
}
// 'admin' — giriş açarı alındı; 'student' — şagirddir; null — Wordora-ya daxil olmayıb
export async function wordoraLogin(store) {
  try {
    const sb = await client();
    const { data: s } = await sb.auth.getSession();
    if (!s?.session) return null;
    const { data, error } = await sb.rpc('yttm_wordora_login');
    if (!error && data?.token) { store.set('token', data.token); return 'admin'; }
    return 'student';
  } catch { return null; }
}
export async function myResults() {
  const sb = await client();
  const { data, error } = await sb.rpc('wd_card_results');
  if (error) throw new Error(error.message);
  return data;
}
