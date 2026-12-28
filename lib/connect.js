// Conectar una IA iniciando sesión en su web, sin copiar claves (OAuth con PKCE).
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { chatgptHost, saveChatgpt, saveProvider } from './settings.js';

const env = process.env, b64 = (b) => b.toString('base64url');
export const OPENAI_AUTH = () => env.OPENAI_AUTH || 'https://auth.openai.com';
const API = 'https://api.openai.com/v1', NEED = 'chatgpt.tokens.use.direct';
const pending = new Map();
export function startConnect(provider, { uid, port, publicUrl, want }) {
  for (const [k, v] of pending) if (v.until < Date.now()) pending.delete(k);
  if (pending.size > 500) pending.clear();
  const verifier = b64(randomBytes(48)), state = b64(randomBytes(24)), nonce = b64(randomBytes(16)), challenge = b64(createHash('sha256').update(verifier).digest());
  const p = { provider, uid, verifier, nonce, want, until: Date.now() + 600000 }; pending.set(state, p);
  if (provider === 'openrouter') {
    p.redirect = (publicUrl || `http://localhost:${port}`) + '/auth/callback';
    return `${env.OPENROUTER_AUTH || 'https://openrouter.ai/auth'}?` + new URLSearchParams({ callback_url: p.redirect, code_challenge: challenge, code_challenge_method: 'S256', key_label: 'Andoit', state });
  }
  // ChatGPT: flujo para aplicaciones de código abierto que corren en el ordenador del usuario. Solo admite 127.0.0.1.
  const host = chatgptHost(() => 'urn:uuid:' + randomUUID()); p.redirect = `http://127.0.0.1:${port}/auth/callback`; p.client = host.client;
  return `${OPENAI_AUTH()}/api/accounts/authorize?` + new URLSearchParams({ client_id: host.client || 'dynamic_agent_client', ...(host.client ? {} : { agent_name_hint: 'Andoit' }), ext_agent_host_id: host.id, response_type: 'code', redirect_uri: p.redirect,
    scope: 'openid profile email offline_access resource.invoke ' + NEED, resource: API, state, nonce, code_challenge_method: 'S256', code_challenge: challenge });
}
export const takePending = (state) => { const p = pending.get(state || ''); pending.delete(state || ''); return p && p.until > Date.now() ? p : null; };
const FAIL = 'No se ha podido conectar. Vuelve a intentarlo.';
export async function finishConnect(p, q) {
  const code = q.get('code'); if (!code || q.get('error')) throw new Error(FAIL);
  if (p.provider === 'openrouter') {
    const r = await fetch((env.OPENROUTER_API || 'https://openrouter.ai/api/v1') + '/auth/keys', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, code_verifier: p.verifier, code_challenge_method: 'S256' }), signal: AbortSignal.timeout(20000) });
    const j = await r.json().catch(() => ({})); if (!r.ok || !j.key) { console.error('OpenRouter', r.status); throw new Error(FAIL); }
    return saveProvider('openrouter', { key: j.key, want: p.want });
  }
  const client = q.get('client_id') || p.client; if (!client || (p.client && client !== p.client)) throw new Error(FAIL);
  const t = await token({ grant_type: 'authorization_code', client_id: client, code, code_verifier: p.verifier, redirect_uri: p.redirect, resource: API });
  // El token llega directamente de OpenAI por TLS; se comprueba que responde a esta petición.
  let id = {}; try { id = JSON.parse(Buffer.from(t.id_token.split('.')[1], 'base64url')); } catch { /* sin id_token válido */ }
  if (id.nonce !== p.nonce || ![].concat(id.aud).includes(client)) throw new Error(FAIL);
  if (!String(t.scope || q.get('scope') || '').split(' ').includes(NEED)) throw new Error('Tu cuenta de ChatGPT no ha dado permiso para usar el plan en otras aplicaciones.');
  return saveChatgpt(client, t);
}
export async function token(form) {
  const r = await fetch(OPENAI_AUTH() + '/api/accounts/oauth/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(form), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) { console.error('ChatGPT', r.status, j.error?.code || j.error || ''); throw Object.assign(new Error(FAIL), { grant: j.error === 'invalid_grant' }); }
  return j;
}
