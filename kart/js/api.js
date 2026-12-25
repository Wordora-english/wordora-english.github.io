import { API_URL, API_KEY } from './config.js?v=2';
export const store = {
  get(k, d = null) { try { const v = localStorage.getItem('yttm_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { v === null ? localStorage.removeItem('yttm_' + k) : localStorage.setItem('yttm_' + k, JSON.stringify(v)); return true; } catch { return false; } },
};
export class NetError extends Error {}
export async function rpc(fn, args = {}) {
  if (API_URL.startsWith('__')) throw new Error('Baza hələ qoşulmayıb');
  let r;
  try {
    r = await fetch(`${API_URL}/rest/v1/rpc/yttm_${fn}`, { method: 'POST', headers: { apikey: API_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args), signal: AbortSignal.timeout ? AbortSignal.timeout(20000) : undefined });
  } catch { throw new NetError('İnternet bağlantısı yoxdur'); }
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { /* boş cavab */ }
  if (!r.ok) {
    if (r.status >= 500 && !j?.message) throw new NetError('Server cavab vermir, bir az sonra yenidən yoxlayın');
    throw new Error(j?.message || 'Xəta baş verdi');
  }
  return j;
}
export const auth = (fn, args = {}) => rpc(fn, { p_token: store.get('token'), ...args });
