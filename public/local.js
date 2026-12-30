// Andoit sin servidor: cuando la app se sirve como página estática, estas funciones hacen el trabajo de /api en el propio navegador.
// Reutiliza los módulos de /lib. El mapa de importación de index.html cambia los de Node por shim.js.
globalThis.process ||= { env: {} };
const lib = (f) => import(new URL('../lib/' + f, import.meta.url));
const [ai, set, { COUNTRIES }, { getPrice }] = await Promise.all(['ai.js', 'settings.js', 'countries.js', 'prices.js'].map(lib)), { cloudOn, cloudApi, call } = await import('./cloud.js');
export const ownedProjects = async () => (await call('account')).owned;
set.loadSettings('andoit.ai');

const TEMP = 'andoit.oauth', HOME = new URL('.', location.href).href, FAIL = 'No se ha podido conectar. Vuelve a intentarlo.', BAD = 'La IA no ha podido responder. Prueba otra vez.';
const b64 = (u8) => btoa(String.fromCharCode(...u8)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const err = (m) => { throw new Error(m); };
// Los fallos de red del navegador llegan en inglés: se cambian por un mensaje propio.
const safe = async (p) => { try { return await p; } catch (e) { throw new Error(e.name === 'TimeoutError' ? 'La IA ha tardado demasiado. Prueba otra vez.' : e instanceof TypeError || e instanceof SyntaxError ? BAD : e.message); } };

export async function connect(want) {
  const verifier = b64(crypto.getRandomValues(new Uint8Array(48))), challenge = b64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(TEMP, JSON.stringify({ verifier, want, at: Date.now() }));
  location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: HOME, code_challenge: challenge, code_challenge_method: 'S256', key_label: 'Andoit' });
}
// Al volver de OpenRouter la dirección trae un código de un solo uso. Solo vale si esta misma pestaña empezó la conexión.
export async function returning() {
  const q = new URLSearchParams(location.search); if (!q.has('code') && !q.has('error')) return null;
  history.replaceState(null, '', HOME); let p = null; try { p = JSON.parse(sessionStorage.getItem(TEMP)); sessionStorage.removeItem(TEMP); } catch { /* sin almacenamiento */ }
  if (!p || Date.now() - p.at > 600000) return null; if (!q.get('code')) return FAIL;
  try {
    const r = await fetch('https://openrouter.ai/api/v1/auth/keys', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: q.get('code'), code_verifier: p.verifier, code_challenge_method: 'S256' }), signal: AbortSignal.timeout(20000) }), j = await r.json();
    if (!r.ok || !j.key) return FAIL; await set.saveProvider('openrouter', { key: j.key, want: p.want }); return '';
  } catch { return FAIL; }
}
export async function local(path, b) {
  const u = new URL(path, 'http://x'), q = u.searchParams, p = u.pathname;
  if (p === '/api/config') return { web: true, cloud: cloudOn, isPublic: true, videoDays: 180, goalYears: 4, ai: ai.aiMode(), aiName: ai.aiName(), webPrices: ai.canSearch(), models: false, prices: false, payments: false, pin: false, needsPin: false, songs: [], photo: false, countries: Object.fromEntries(Object.entries(COUNTRIES).map(([k, v]) => [k, { currency: v.currency }])) };
  if (cloudOn && /^\/api\/(me$|my\/|projects$|campaigns\/|profile$)/.test(p)) return cloudApi(path, b);
  if (p === '/api/me') return { name: null };
  if (p === '/api/ai') return !b ? set.publicSettings() : b.remove ? set.removeProvider(b.provider) : safe(set.saveProvider(b.provider, b));
  if (p === '/api/analyze') return safe(ai.analyze(b.text, b.country, { lang: b.lang, eco: b.eco !== false, demo: b.demo, sample: b.sample && !!b.demo }));
  if (p === '/api/translate') return safe(ai.translate(b, b.lang));
  if (p === '/api/design') return { solids: await safe(ai.design(b)) };
  if (p === '/api/webprice') return safe(ai.webPrice(String(b.q).slice(0, 90), String(b.name || b.q).slice(0, 80), Object.hasOwn(COUNTRIES, b.country || '') ? b.country : 'XX'));
  if (p === '/api/price') return getPrice(String(q.get('q') || '').slice(0, 90), q.get('country'), Math.min(50000, Math.max(0.01, +q.get('est') || 1)));
  return err('Algo ha fallado.');
}
