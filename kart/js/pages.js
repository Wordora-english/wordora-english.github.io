// Kartların və yazılı vərəqlərin şəkilləri: sıxılıb bazaya yazılır, yoxlayanda oradan götürülür
import { auth, NetError } from './api.js?v=2';
import { flatten } from './omr.js?v=13';
const blob = (c, t, q) => new Promise((ok) => c.toBlob(ok, t, q));
const b64 = (b) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = () => no(new Error('Şəkil hazırlanmadı')); r.readAsDataURL(b); });
async function pack(c) { for (const q of [.55, .38, .22]) { let b = await blob(c, 'image/webp', q); if (b?.type !== 'image/webp') b = await blob(c, 'image/jpeg', q + .08); if (b.size < 420000) return { mime: b.type, data: await b64(b) }; } throw new Error('Şəkil çox böyükdür'); }
export function packPage(im, map, scale) { const f = flatten(im, map, scale), c = document.createElement('canvas'); c.width = f.w; c.height = f.h; c.getContext('2d').putImageData(new ImageData(f.d, f.w, f.h), 0, 0); return pack(c); }
export async function packRaw(im) { // kart kimi oxunmayan şəkil olduğu kimi saxlanılır
  const k = Math.min(1, 1500 / Math.max(im.w, im.h)), s = document.createElement('canvas'), d = new Uint8ClampedArray(im.w * im.h * 4); for (let i = 0; i < im.g.length; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = im.g[i]; d[i * 4 + 3] = 255; }
  s.width = im.w; s.height = im.h; s.getContext('2d').putImageData(new ImageData(d, im.w, im.h), 0, 0); const c = document.createElement('canvas'); c.width = im.w * k; c.height = im.h * k; c.getContext('2d').drawImage(s, 0, 0, c.width, c.height); return pack(c);
}
/* Bir sınağın şəkillərinin siyahısı. Yazma arxa planda gedir ki, skan gözləməsin. */
export class Pages {
  constructor(exam, onError) { this.exam = exam; this.has = new Map(); this.used = 0; this.bytes = 0; this.img = new Map(); this.n = 0; this.q = Promise.resolve(); this.onError = onError; this.ready = false; }
  async load() { const r = await auth('pages', { p_exam: this.exam.id }); this.has = new Map(); for (const [no, p] of r.pages) this.mark(no, p); this.used = r.used; this.bytes = r.bytes; this.ready = true; return this; }
  mark(no, p) { if (!this.has.has(no)) this.has.set(no, new Set()); this.has.get(no).add(p); }
  list(no) { return [...(this.has.get(no) || [])].sort((a, b) => a - b); }
  freeRaw(no) { return [7, 8, 9].find((p) => !this.has.get(no)?.has(p)) || 9; }
  put(no, page, make) {
    this.n++; const go = async () => {
      try { const { mime, data } = await make(); for (let i = 0; ; i++) { try { await auth('page_save', { p_exam: this.exam.id, p_no: no, p_page: page, p_mime: mime, p_img: data }); break; } catch (e) { if (!(e instanceof NetError) || i > 5) throw e; await new Promise((r) => setTimeout(r, 1500 * (i + 1))); } }
        this.img.set(no + '.' + page, Promise.resolve(`data:${mime};base64,${data}`)); this.trim(); this.mark(no, page); } catch (e) { this.onError(e, no, page); } finally { this.n--; } };
    return (this.q = this.q.then(go));
  }
  trim() { while (this.img.size > 40) this.img.delete(this.img.keys().next().value); }
  get(no, page) { const k = no + '.' + page; if (!this.img.has(k)) { const p = auth('page_get', { p_exam: this.exam.id, p_no: no, p_page: page }); p.catch(() => this.img.delete(k)); this.img.set(k, p); this.trim(); } return this.img.get(k); }
  async drop(no, page) { await auth('page_delete', { p_exam: this.exam.id, p_no: no ?? null, p_page: page ?? null }); if (no == null) { this.has.clear(); this.img.clear(); this.bytes = 0; } else if (page == null) this.has.delete(no); else { this.has.get(no)?.delete(page); this.img.delete(no + '.' + page); } }
  rename(a, b) { if (a === b || !this.has.has(a)) return; for (const p of this.has.get(a)) this.mark(b, p); this.has.delete(a); this.img.clear(); }
}
