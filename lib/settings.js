// Proveedores de IA configurables desde la app. Las claves viven solo en el servidor (data/ai.json) y nunca se devuelven enteras.
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { AsyncLocalStorage } from 'node:async_hooks';
import { dirname } from 'node:path';

const env = process.env;
const bearer = (k) => k ? { authorization: 'Bearer ' + k } : {};
// kind: qué formato de API habla. check: dirección que valida la clave sin gastar saldo.
export const PROVIDERS = {
  claude: { name: 'Claude', kind: 'anthropic', envKey: 'ANTHROPIC_API_KEY', envModel: 'ANTHROPIC_MODEL', prefer: [/^claude-sonnet-5-6$/, /^claude-sonnet/],
    base: () => (env.ANTHROPIC_API || 'https://api.anthropic.com') + '/v1', headers: (k) => ({ 'x-api-key': k, 'anthropic-version': '2023-06-01', ...(globalThis.document && { 'anthropic-dangerous-direct-browser-access': 'true' }) }), list: '/models?limit=100', keep: (m) => /^claude-/.test(m.id) },
  openai: { name: 'ChatGPT', kind: 'responses', envKey: 'OPENAI_API_KEY', envModel: 'OPENAI_MODEL', prefer: [/^gpt-6\.1-terra$/, /^gpt-.*terra$/],
    base: () => (env.OPENAI_API || 'https://api.openai.com') + '/v1', headers: bearer, list: '/models', keep: (m) => /^gpt-\d/.test(m.id) && !/audio|realtime|image|tts|transcribe|search|live|codex|instruct|cyber|chat|-\d{4}(-\d\d){0,2}$/.test(m.id) },
  chatgpt: { name: 'ChatGPT', kind: 'plan', login: true, prefer: [/terra/, /sol/],
    base: () => (env.OPENAI_API || 'https://api.openai.com') + '/v1', headers: bearer, list: '/models', keep: () => true },
  grok: { name: 'Grok', kind: 'responses', envKey: 'XAI_API_KEY', envModel: 'XAI_MODEL', prefer: [/^grok-\d[\d.]*$/],
    base: () => (env.XAI_API || 'https://api.x.ai') + '/v1', headers: bearer, list: '/models', keep: (m) => /^grok-\d/.test(m.id) && !/image|video|voice|audio|code/.test(m.id) },
  openrouter: { name: 'OpenRouter', kind: 'chat', envKey: 'OPENROUTER_API_KEY', envModel: 'OPENROUTER_MODEL', prefer: [/^anthropic\/claude-sonnet-[\d.-]+$/, /^z-ai\/glm-5[\d.]*$/, /^deepseek\/deepseek-v4[\w.-]*pro/, /^moonshotai\/kimi-k3/, /^qwen\/qwen/],
    base: () => env.OPENROUTER_API || 'https://openrouter.ai/api/v1', headers: bearer, check: () => (env.OPENROUTER_API || 'https://openrouter.ai/api/v1') + '/key', list: '/models?supported_parameters=structured_outputs', keep: (m) => !/:free|image|audio|guard|router/.test(m.id), extra: { provider: { require_parameters: true } } },
  huggingface: { name: 'Hugging Face', kind: 'chat', open: true, envKey: 'HF_TOKEN', envModel: 'HF_MODEL', prefer: [/GLM-5[\d.]*$/, /DeepSeek-V4[\w.-]*Pro/, /gpt-oss-120b$/],
    base: () => env.HF_API || 'https://router.huggingface.co/v1', headers: bearer, check: () => env.HF_WHOAMI || 'https://huggingface.co/api/whoami-v2', list: '/models', keep: () => true },
  ollama: { name: 'Ollama', kind: 'chat', open: true, noKey: true, envModel: 'OLLAMA_MODEL', prefer: [/qwen/, /gpt-oss/, /gemma|llama|mistral/],
    base: () => (env.OLLAMA_URL || 'http://localhost:11434') + '/v1', headers: () => ({}), list: '/models', keep: (m) => !/embed/.test(m.id) },
  custom: { name: 'otro servicio', kind: 'chat', open: true, noKey: true, custom: true, envKey: 'LOCAL_AI_KEY', envModel: 'LOCAL_AI_MODEL', prefer: [],
    base: () => (view().providers.custom?.url || (usesEnv() && env.LOCAL_AI_URL) || '').replace(/\/$/, ''), headers: bearer, list: '/models', keep: () => true }
};
// Cada usuario tiene su propia IA; sin sesión se usa la configuración general del servidor.
let file = null, root = { active: null, providers: {}, users: {} };
const scope = new AsyncLocalStorage(), EMPTY = Object.freeze({ active: null, providers: Object.freeze({}) });
export const as = (user, shared, fn) => scope.run({ uid: user?.id || null, shared }, fn);
const own = () => { const u = scope.getStore()?.uid; if (!u) return root; return root.users[u] ||= { active: null, providers: {} }; };
const mine = () => { const u = scope.getStore()?.uid; return u ? root.users[u] || EMPTY : null; };
export const hasOwnAi = (uid) => !!uid && Object.keys(root.users[uid]?.providers || {}).length > 0;
export const forgetUser = (uid) => { delete root.users[uid]; save(); };
// Lectura: primero lo del usuario; si no tiene nada, lo compartido, solo cuando se le permite.
const view = () => { const s = scope.getStore(), m = mine(); if (m && Object.keys(m.providers).length) return m; return !s || s.shared || !s.uid && s.shared !== false ? root : EMPTY; };
const usesEnv = () => view() === root;
// ChatGPT da un identificador a esta instalación la primera vez; se reutiliza siempre.
export const chatgptHost = (make) => { const o = own(); o.host ||= make(); save(); return { id: o.host, client: o.client }; };
export function loadSettings(path) {
  file = path;
  if (existsSync(file)) try { root = { active: null, providers: {}, users: {}, ...JSON.parse(readFileSync(file, 'utf8')) }; } catch { console.error('No se puede leer', file); }
}
function save() {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(root, null, 1), { mode: 0o600 });
  try { chmodSync(file, 0o600); } catch { /* sin permisos POSIX */ }
}
export function creds(p) {
  const d = PROVIDERS[p], s = view().providers[p] || {}, e = usesEnv() ? env : {};
  return { key: s.key || e[d.envKey] || '', model: s.model || e[d.envModel] || '' };
}
const ready = (p) => { const d = PROVIDERS[p]; if (!d) return false; if (d.login) return !!view().providers[p]?.refresh; const { key, model } = creds(p); return d.custom ? !!(d.base() && model) : d.noKey ? !!model : !!key; };
export const activeProvider = () => ready(view().active) ? view().active : Object.keys(PROVIDERS).find(ready) || null;
export const publicSettings = () => ({
  active: activeProvider(),
  providers: Object.fromEntries(Object.entries(PROVIDERS).map(([p, d]) => {
    const { key, model } = creds(p), s = view().providers[p] || {};
    return [p, { name: d.name, ready: ready(p), open: !!d.open, noKey: !!d.noKey, custom: !!d.custom, hasKey: !!key, saved: !!s.model, login: !!d.login, last4: key.length > 12 ? key.slice(-4) : '', url: d.custom ? d.base() : '', model, models: s.models || [] }];
  }))
});
export async function saveProvider(p, { key, model, url, want }) {
  if (PROVIDERS[p].login) { const o = own(), s = o.providers[p]; if (!s) throw new Error('No se ha podido conectar. Vuelve a intentarlo.'); if (model && s.models.includes(model)) s.model = model; o.active = p; save(); return publicSettings(); }
  const d = PROVIDERS[p], use = String(key || '').trim() || creds(p).key, wanted = String(model || '').trim().slice(0, 200);
  if (d.custom && url !== undefined) {
    let u; try { u = new URL(String(url).trim()); } catch { throw new Error('Escribe la dirección completa, por ejemplo https://servidor/v1'); }
    if (!/^https?:$/.test(u.protocol) || u.username) throw new Error('La dirección debe empezar por https:// o http://');
    url = u.href.replace(/\/$/, '');
  }
  const base = d.custom ? url || d.base() : d.base();
  if (!base) throw new Error('Escribe la dirección del servicio.');
  if (!d.noKey && !use) throw new Error('La clave de la IA no es válida. Revísala en «Configurar IA».');
  if (use && !/^[\x21-\x7e]{4,400}$/.test(use)) throw new Error('La clave de la IA no es válida. Revísala en «Configurar IA».');
  const get = async (u) => {
    const r = await fetch(u, { headers: d.headers(use), signal: AbortSignal.timeout(20000) })
      .catch(() => { throw new Error(p === 'ollama' ? 'No encuentro Ollama en este ordenador. Ábrelo y prueba otra vez.' : 'La IA no ha podido responder. Prueba otra vez.'); });
    if (r.status === 401 || r.status === 403) throw new Error('La clave de la IA no es válida. Revísala en «Configurar IA».');
    return r;
  };
  if (d.check) { const r = await get(d.check()); if (!r.ok) throw new Error('La IA no ha podido responder. Prueba otra vez.'); }
  const r = await get(base + d.list); let models = [];
  if (r.ok) models = ((await r.json().catch(() => ({}))).data || []).filter((m) => typeof m?.id === 'string' && d.keep(m)).map((m) => m.id).sort((a, b) => b.localeCompare(a, 'en', { numeric: true })).slice(0, 400);
  else if (!d.custom) throw new Error('La IA no ha podido responder. Prueba otra vez.');
  if (p === 'ollama' && !models.length) throw new Error('Ollama funciona, pero no tiene modelos. Descarga uno, por ejemplo con: ollama pull gpt-oss:20b');
  const old = wanted || (want ? '' : creds(p).model), family = want && models.find((m) => WANT[want]?.test(m)), pick = family || (old && (!models.length || models.includes(old) || d.custom) ? old
    : d.prefer.map((re) => models.find((m) => re.test(m))).find(Boolean) || models[0]);
  if (!pick) throw new Error('Escribe el nombre del modelo.');
  const o = own(); o.providers[p] = { ...o.providers[p], ...(key ? { key: use } : {}), ...(d.custom ? { url: base } : {}), models, model: pick };
  o.active = p; save();
  return publicSettings();
}
const WANT = { claude: /^anthropic\/claude-sonnet-[\d.-]+$/, openai: /^openai\/gpt-[\d.]+-terra$/, grok: /^x-ai\/grok-\d[\d.]*$/ };
// ChatGPT con el plan del usuario: el token dura una hora y se renueva solo.
const keep = (t, s = {}) => ({ ...s, access: t.access_token, refresh: t.refresh_token || s.refresh, until: Date.now() + (t.expires_in || 3600) * 1000 });
export async function saveChatgpt(client, t) {
  const d = PROVIDERS.chatgpt, r = await fetch(d.base() + d.list, { headers: bearer(t.access_token), signal: AbortSignal.timeout(20000) }), j = await r.json().catch(() => ({}));
  const models = (j.models || []).filter((m) => m.visibility === 'list' && m.slug).map((m) => m.slug); if (!r.ok || !models.length) { console.error('ChatGPT modelos', r.status); throw new Error('Tu cuenta de ChatGPT no ha dado permiso para usar el plan en otras aplicaciones.'); }
  const o = own(); o.client = client; o.providers.chatgpt = keep(t, { models, model: d.prefer.map((re) => models.find((m) => re.test(m))).find(Boolean) || models[0] }); o.active = 'chatgpt'; save(); return publicSettings();
}
const renewing = new WeakMap();
export async function planToken() {
  const o = view(), s = o.providers.chatgpt; if (s.until - 120000 > Date.now()) return s.access;
  // El token de renovación cambia en cada uso: si hay varias peticiones a la vez, solo una renueva.
  if (!renewing.has(o)) renewing.set(o, (async () => {
    const { token } = await import('./connect.js');
    try { Object.assign(s, keep(await token({ grant_type: 'refresh_token', client_id: o.client, refresh_token: s.refresh, resource: 'https://api.openai.com/v1' }), s)); save(); return s.access; }
    catch (e) { if (e.grant) { delete o.providers.chatgpt; save(); } throw new Error('La sesión de ChatGPT ha caducado. Vuelve a conectarla.'); }
  })().finally(() => renewing.delete(o)));
  return renewing.get(o);
}
export function removeProvider(p) { const o = own(); delete o.providers[p]; if (o.active === p) o.active = null; save(); return publicSettings(); }
