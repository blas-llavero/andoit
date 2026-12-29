// Cuentas, grupos y donaciones con Supabase cuando Andoit está en una página estática (GitHub Pages).
// cloud.json lleva la dirección del proyecto y su clave pública. Los permisos los decide supabase/schema.sql, no este archivo.
import { cleanDesign } from '../lib/ai.js';
import { netOf } from '../lib/fees.js';
const cfg = await fetch(new URL('cloud.json', import.meta.url)).then((r) => r.json()).catch(() => ({}));
const URL0 = String(cfg.url || '').replace(/\/+$/, ''), KEY = String(cfg.key || ''), SAVE = 'andoit.session';
// Una clave secreta aquí daría acceso total a cualquiera: se rechaza.
const secret = /^sb_secret_/.test(KEY) || (() => { try { return JSON.parse(atob(KEY.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; } })();
if (secret) console.error('cloud.json contiene una clave secreta. Bórrala en Supabase y usa la clave «publishable».');
export const cloudOn = /^https:\/\/|^http:\/\/localhost/.test(URL0) && !!KEY && !secret, mailOn = !!cfg.mail;

let ses = null; const read = () => { try { ses = JSON.parse(localStorage.getItem(SAVE)); } catch { /* sin almacenamiento: dura hasta cerrar */ } return ses; };
const keep = (j) => { ses = j?.access_token ? { a: j.access_token, r: j.refresh_token, until: Date.now() + (j.expires_in || 3600) * 1000, mail: j.user?.email || ses?.mail || '' } : null; try { ses ? localStorage.setItem(SAVE, JSON.stringify(ses)) : localStorage.removeItem(SAVE); } catch { /* sin almacenamiento */ } };
const oops = (m, status) => Object.assign(new Error(m), { status });
async function http(path, { body, method = 'POST', token, ...h } = {}) {
  const r = await fetch(URL0 + path, { method, headers: { apikey: KEY, 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }), ...h }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(30000) }).catch(() => { throw oops('No hay conexión con el servidor.', 0); });
  return { status: r.status, ok: r.ok, j: await r.json().catch(() => null) };
}
// Renueva la sesión. El cerrojo evita que dos pestañas gasten el mismo código de renovación.
async function token(force) {
  if (!read()) return ''; if (!force && ses.until - Date.now() > 60000) return ses.a; const old = ses.a;
  const go = async () => { if (!read()) return ''; if (ses.a !== old && ses.until - Date.now() > 60000) return ses.a; const v = await http('/auth/v1/token?grant_type=refresh_token', { body: { refresh_token: ses.r } }); if (v.ok) { keep(v.j); return ses.a; } if (v.status >= 400 && v.status < 500 && v.status !== 429) { keep(null); return ''; } throw oops('No hay conexión con el servidor.', 0); };
  return navigator.locks ? navigator.locks.request(SAVE, go) : go();
}
export const signedIn = () => !!read();
export async function call(act, b = {}) {
  const run = async (force) => http('/rest/v1/rpc/andoit', { body: { act, b }, token: await token(force) }); let v = await run();
  if (v.status === 401 && ses) v = await run(true);
  if (!v.ok) { const m = v.j?.code === 'P0001' ? v.j.message : 'Algo ha fallado.'; if (m === 'Algo ha fallado.') console.warn(act, v.status, v.j?.message); throw oops(m, m === 'Página no encontrada.' ? 404 : m === 'Inicia sesión.' ? 401 : v.status); }
  return v.j;
}
const authError = (j = {}) => { const c = j?.error_code || j?.code || j?.error || '';
  if (/invalid_credentials|invalid_grant|same_password/.test(c)) return 'Correo o contraseña incorrectos.'; if (/user_already_exists|email_exists/.test(c)) return 'Ya hay una cuenta con ese correo.'; if (/weak_password/.test(c)) return 'La contraseña necesita al menos 8 caracteres.';
  if (/email_address|validation_failed/.test(c)) return 'El correo no es válido.'; if (/email_not_confirmed/.test(c)) return 'Te hemos enviado un correo. Abre el enlace para continuar.'; if (/rate_limit/.test(c)) return 'Demasiadas peticiones. Espera unos minutos.'; console.warn(c, j?.msg || j?.message); return 'Algo ha fallado.'; };
async function auth(path, o) { const v = await http('/auth/v1/' + path, o); if (!v.ok) throw oops(authError(v.j), v.status); return v.j; }
const HOME = new URL('community.html', import.meta.url).href, SENT = 'Te hemos enviado un correo. Abre el enlace para continuar.';
const login = async (email, password) => keep(await auth('token?grant_type=password', { body: { email: String(email).trim(), password } }));
// Los enlaces del correo vuelven con la sesión en la parte # de la dirección, que no llega a ningún servidor.
export function fromMail() { const h = new URLSearchParams(location.hash.slice(1)); if (!h.has('access_token')) return ''; history.replaceState(null, '', location.pathname + location.search); keep({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token'), expires_in: +h.get('expires_in') }); return h.get('type') || 'signup'; }
async function account(b) {
  if (b.do === 'login') return login(b.name, b.password);
  if (b.do === 'register') { if (!b.ok) throw oops('Marca la casilla para crear la cuenta.'); if (String(b.password || '').length < 8) throw oops('La contraseña necesita al menos 8 caracteres.'); const j = await auth('signup?redirect_to=' + encodeURIComponent(HOME), { body: { email: String(b.name).trim(), password: b.password, data: { name: String(b.shown || '').slice(0, 40), privacy: new Date().toISOString() } } }); if (!j.access_token) throw oops(SENT); return keep(j); }
  if (b.do === 'recover') { await auth('recover?redirect_to=' + encodeURIComponent(HOME), { body: { email: String(b.name).trim() } }); throw oops(SENT); }
  if (b.do === 'logout') { const a = await token().catch(() => ''); if (a) await http('/auth/v1/logout?scope=local', { token: a }).catch(() => {}); return keep(null); }
  if (b.do === 'delete') { await token(); await login(ses?.mail, b.password); await call('delete'); return keep(null); }
  throw oops('Algo ha fallado.');
}
async function profile(b) {
  if (b.do === 'save') return call('profile', { shown: b.shown, bio: b.bio, dm: b.dm }); if (b.do === 'photo') return call('photo', { image: b.image }); if (b.do === 'block') return call('block', { pid: b.pid, on: b.on });
  if (b.do === 'password') { if (String(b.password || '').length < 8) throw oops('La contraseña necesita al menos 8 caracteres.'); if (sessionStorage.getItem('andoit.recover') !== '1') { await token(); await login(ses?.mail, b.old); } await auth('user', { method: 'PUT', body: { password: b.password }, token: await token() }); sessionStorage.removeItem('andoit.recover'); }
}
export const youtubeId = (s) => { try { const u = new URL(/^https?:/.test(s = String(s).trim()) ? s : 'https://' + s), h = u.hostname.replace(/^(www|m|music)\./, ''), p = u.pathname.split('/'); const id = h === 'youtu.be' ? p[1] : h === 'youtube.com' || h === 'youtube-nocookie.com' ? u.searchParams.get('v') || (['shorts', 'embed', 'live'].includes(p[1]) ? p[2] : '') : ''; return /^[\w-]{11}$/.test(id || '') ? id : ''; } catch { return ''; } };
const amount = (v) => Math.round(parseFloat(String(v ?? '').replace(',', '.')) * 100) || 0;
export const pageOf = (id) => `${HOME}?p=/c/${id}`;

// Reparte lo aportado: lo de un componente va a ese componente; el resto y lo que sobre los cubre por orden.
export function full(c) {
  const list = c.gifts || [], n = c.parts.map((_, i) => list.reduce((s, d) => s + (d.part === i ? d.net : 0), 0)); let left = c.net - n.reduce((s, v, i) => s + Math.min(v, c.parts[i].cents), 0);
  const parts = c.parts.map((p, i) => { const had = Math.min(n[i], p.cents), more = Math.max(0, Math.min(left, p.cents - had)); left -= more; return { ...p, got: had + more, funded: had + more >= p.cents, by: [...new Set(list.filter((d) => d.part === i).map((d) => d.name || ''))] }; });
  const by = new Map(); list.forEach((d, i) => { const k = d.pid || (d.name ? '|' + d.name : i), x = by.get(k) || { name: d.name || '', ...(d.pid && { pid: d.pid, photo: c.faces?.[d.pid] || '' }), cents: 0, at: d.at }; x.cents += d.cents; if (d.at > x.at) x.at = d.at; by.set(k, x); });
  let solids; try { solids = cleanDesign({ solids: c.solids }, 0); } catch { solids = []; }
  return { ...c, parts, solids, cloud: true, supporters: [...by.values()].sort((a, b) => b.at.localeCompare(a.at)), remaining: Math.ceil(c.missing / netOf(100, c.currency)), url: pageOf(c.id) };
}
let last = null; // última respuesta de «me», para no volver a bajar la foto en cada consulta
export async function me() { if (!signedIn()) return { name: null }; try { last = { ...await call('me') }; last.login = ses?.mail || ''; return last; } catch (e) { if (e.status === 401) { keep(null); return { name: null }; } throw e; } }
// Mismas direcciones que el servidor de Node, para que la app y las páginas no cambien.
export async function cloudApi(path, b) {
  const p = path.split('?')[0]; let m;
  if (p === '/api/me') return b ? account(b) : path.endsWith('?n') && last && signedIn() ? { ...last, ...await call('unread') } : me();
  if ((m = /^\/api\/my\/(\w+)$/.exec(p))) return !b ? call('load', { id: m[1] }) : b.remove ? call('drop', { id: m[1] }) : call('save', { id: m[1], doc: b.project });
  if (p === '/api/projects') { const c = await call('publish', b); return { ...full(c), solids: undefined }; }
  if (p === '/api/profile') return profile(b);
  if (p === '/api/dm') return call('dm', { pid: b.to, text: b.text });
  if (p === '/api/vote') return call('vote', { id: b.id, vote: b.vote });
  if (p === '/api/group') return call({ follow: 'follow', unfollow: 'unfollow', comment: 'comment', erase: 'erase' }[b.do] || '', b);
  if ((m = /^\/c\/([a-f0-9]{12})\/donate$/.exec(p))) return call('donate', { id: m[1], cents: amount(b.amount), name: b.name, part: b.part });
  if ((m = /^\/api\/campaigns\/([a-f0-9]{12})$/.exec(p))) { if (!b) return full(await call('lite', { id: m[1] })); const yt = b.do === 'video' ? youtubeId(b.link) : ''; if (b.do === 'video' && !yt) throw oops('El enlace no es de un vídeo de YouTube.'); return call('manage', { ...b, yt, id: m[1] }); }
  throw oops('Página no encontrada.', 404);
}
