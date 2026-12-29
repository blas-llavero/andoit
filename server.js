import http from 'node:http';
import https from 'node:https';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { timingSafeEqual, createHash } from 'node:crypto';
import { dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
if (existsSync(join(ROOT, '.env'))) process.loadEnvFile(join(ROOT, '.env'));
const { aiMode, aiName, analyze, canSearch, design, translate, webPrice } = await import('./lib/ai.js');
const { PROVIDERS, as, forgetUser, hasOwnAi, loadSettings, publicSettings, removeProvider, saveProvider } = await import('./lib/settings.js');
const { finishConnect, startConnect, takePending } = await import('./lib/connect.js');
const { Users } = await import('./lib/users.js');
const { findModel, getGlb } = await import('./lib/models.js');
const { getPrice, pricesOn } = await import('./lib/prices.js');
const { Donations, GOAL_YEARS, VIDEO_DAYS, amountOf, cleanName, paymentsOn } = await import('./lib/donations.js');
const { COUNTRIES, isWebUrl } = await import('./lib/countries.js');
const { accountPage, campaignPage, messagePage, projectsPage } = await import('./lib/page.js');
const { Social } = await import('./lib/social.js');
const { chatPage, chatsPage, groupsPage, membersPage, noticesPage, profilePage } = await import('./lib/people.js');
const { cleanDesign } = await import('./lib/ai.js');
const { LANGS, langOf, translator } = await import('./lib/i18n.js');
const { selfSigned } = await import('./lib/cert.js');

const env = process.env, DATA = env.DATA_DIR || join(ROOT, 'data'), PUBLIC = join(ROOT, 'public');
env.PUBLIC_URL ||= env.RENDER_EXTERNAL_URL || ''; // Render da la dirección al servicio
const PUBLIC_URL = env.PUBLIC_URL.replace(/\/$/, '');
if (PUBLIC_URL && !env.ACCESS_PIN) {
  console.error('Has definido PUBLIC_URL sin ACCESS_PIN. Cualquiera podría gastar tu IA y crear campañas que cobras tú. Define un PIN en .env.');
  process.exit(1);
}
loadSettings(join(DATA, 'ai.json'));
const users = new Users(DATA);
const donations = new Donations(join(DATA, 'campaigns.json')); donations.card = (uid) => users.card(uid);
const social = new Social(join(DATA, 'social.json'), donations, users);
const MAX_MB = Math.max(1, +env.VIDEO_MAX_MB || 500);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav' };
const fail = (status, msg) => Object.assign(new Error(msg), { status, expose: true });

// Detrás de un proxy (TRUST_PROXY=1) la dirección real es la última que añade ese proxy.
const ipOf = (req) => env.IP_HEADER && req.headers[env.IP_HEADER] || (env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() || req.socket.remoteAddress : req.socket.remoteAddress);
const hits = new Map();
function limit(req, name, max) {
  const k = name + ipOf(req), now = Date.now();
  const list = (hits.get(k) || []).filter((t) => now - t < 600000);
  if (list.length >= max) throw fail(429, 'Demasiadas peticiones. Espera unos minutos.');
  list.push(now);
  if (hits.size > 5000) hits.clear();
  hits.set(k, list);
}
const hash = (s) => createHash('sha256').update(String(s)).digest();
const cookie = (req) => /(?:^|;\s*)sid=([\w-]{20,})/.exec(req.headers.cookie || '')?.[1];
const hasPin = (req) => !env.ACCESS_PIN || req.user?.member || !!req.headers['x-pin'] && timingSafeEqual(hash(req.headers['x-pin']), hash(env.ACCESS_PIN));
// Usar la IA: con el PIN, o con una IA conectada por el propio usuario, que paga su consumo.
// Los ejemplos no gastan nada: cualquiera puede probarlos.
function needAi(req) { if (!hasOwnAi(req.user?.id) && aiMode() !== 'demo') needPin(req); }
function needPin(req) {
  if (!env.ACCESS_PIN || req.user?.member) return;
  limit(req, 'pin', 400);
  if (!timingSafeEqual(hash(req.headers['x-pin'] || ''), hash(env.ACCESS_PIN))) {
    limit(req, 'badpin', 10);
    throw fail(401, 'PIN incorrecto.');
  }
}
async function body(req, max = 20000) {
  const chunks = []; let n = 0;
  for await (const c of req) { if ((n += c.length) > max) throw fail(413, 'Petición demasiado grande.'); chunks.push(c); }
  return Buffer.concat(chunks).toString('utf8');
}
async function json(req, max) {
  // Exigir JSON impide que otra web lance estas peticiones con un formulario.
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw fail(415, 'Se esperaba JSON.');
  try { return JSON.parse(await body(req, max)); } catch (e) { throw e.status ? e : fail(400, 'JSON no válido.'); }
}
const send = (res, status, data, type = 'application/json', extra = {}) => {
  res.writeHead(status, { 'content-type': type, 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'cache-control': 'no-store', ...extra });
  res.end(type === 'application/json' ? JSON.stringify(data) : data);
};
// Sin PIN no hay administradores: cada proyecto con dueño solo lo gestiona su dueño.
const owns = (req, c) => !!c && (!!req.user && c.owner === req.user.id || (env.ACCESS_PIN ? hasPin(req) : !c.owner));
// Guarda el vídeo directamente en disco y comprueba por su contenido que lo es.
async function saveVideo(req, id) {
  if (+req.headers['content-length'] > MAX_MB * 1048576) throw fail(413, 'El archivo no es un vídeo válido o es demasiado grande.');
  const dir = join(DATA, 'video'), tmp = join(dir, `${id}.${Date.now()}.tmp`); await mkdir(dir, { recursive: true });
  let n = 0, head = Buffer.alloc(0); const out = createWriteStream(tmp); const broken = new Promise((_, no) => out.on('error', no)); broken.catch(() => {});
  try {
    for await (const c of req) { if ((n += c.length) > MAX_MB * 1048576) throw fail(413, 'El archivo no es un vídeo válido o es demasiado grande.'); if (head.length < 12) head = Buffer.concat([head, c.subarray(0, 12)]); if (!out.write(c)) await Promise.race([new Promise((ok) => out.once('drain', ok)), broken]); }
    const type = head.subarray(4, 8).toString('latin1') === 'ftyp' ? head.subarray(8, 10).toString('latin1') === 'qt' ? 'video/quicktime' : 'video/mp4' : head.readUInt32BE?.(0) === 0x1a45dfa3 ? 'video/webm' : '';
    if (!type) throw fail(400, 'El archivo no es un vídeo válido o es demasiado grande.');
    await Promise.race([new Promise((ok) => out.end(ok)), broken]); await rename(tmp, join(dir, id)); return { type, bytes: n };
  } catch (e) { out.destroy(); await rm(tmp, { force: true }); if (e instanceof RangeError) throw fail(400, 'El archivo no es un vídeo válido o es demasiado grande.'); throw e; }
}
const me = (req) => req.user && { ...req.user, card: users.card(req.user.id), unread: social.unread(req.user.id) };
const originOf = (req) => PUBLIC_URL || `${req.socket.encrypted ? 'https' : 'http'}://${req.headers.host}`;

async function route(req, res) {
  const url = new URL(req.url, 'http://x'), p = url.pathname, q = url.searchParams, post = req.method === 'POST';
  if (p === '/api/config') return send(res, 200, {
    ai: aiMode(), aiName: aiName(), webPrices: canSearch(), models: !!env.POLYPIZZA_API_KEY, prices: pricesOn(), payments: paymentsOn(), pin: !!env.ACCESS_PIN, countries: Object.fromEntries(Object.entries(COUNTRIES).map(([k, v]) => [k, { currency: v.currency }])), isPublic: !!PUBLIC_URL, videoDays: VIDEO_DAYS, goalYears: GOAL_YEARS, needsPin: !hasPin(req) && !hasOwnAi(req.user?.id),
    songs: (await readdir(join(PUBLIC, 'music')).catch(() => [])).filter((f) => /\.(mp3|ogg|m4a|wav)$/i.test(f)), photo: existsSync(join(PUBLIC, 'background', '360.jpg')) });
  if (p === '/api/check' && post) { needPin(req); if (req.user && env.ACCESS_PIN) users.member(req.user); return send(res, 200, { ok: true }); }
  if (p === '/api/me') {
    if (!post) return send(res, 200, req.user ? { name: req.user.name, ...users.card(req.user.id), login: req.user.name, unread: social.unread(req.user.id), member: hasPin(req), projects: await users.list(req.user.id) } : { name: null });
    const b = await json(req), start = (token) => send(res, 200, { ok: true }, 'application/json', { 'set-cookie': `sid=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 7776000 : 0}${originOf(req).startsWith('https') ? '; Secure' : ''}` });
    try {
      if (b.do === 'register') { limit(req, 'register', 10); return start(await users.register(b.name, b.password)); }
      if (b.do === 'login') { limit(req, 'login', 15); return start(await users.login(b.name, b.password)); }
      if (b.do === 'code') { limit(req, 'login', 15); return start(users.redeem(b.code)); }
    } catch (e) { throw e.status ? e : fail(400, e.message); }
    if (b.do === 'logout') { users.logout(cookie(req)); return start(''); }
    if (!req.user) throw fail(401, 'Inicia sesión.');
    if (b.do === 'pair') { limit(req, 'pair', 20); return send(res, 200, { code: users.code(req.user.id) }); }
    if (b.do === 'delete') { limit(req, 'login', 15); await users.login(req.user.name, b.password).catch((e) => { throw fail(400, e.message); }); if (donations.busy(req.user.id)) throw fail(400, 'Antes de eliminar la cuenta, cancela tus aportaciones mensuales y termina o cancela tus proyectos.'); donations.forget(req.user.id); social.forget(req.user.id); forgetUser(req.user.id); await users.remove(req.user.id); return start(''); }
    throw fail(400, 'Algo ha fallado.');
  }
  const mp = p.match(/^\/api\/my\/([a-z0-9]{8,24})$/);
  if (mp) {
    if (!req.user) throw fail(401, 'Inicia sesión.');
    if (!post) { const d = await users.get(req.user.id, mp[1]); if (!d) throw fail(404, 'Página no encontrada.'); return send(res, 200, d); }
    limit(req, 'save', 600); const b = await json(req, 1500000);
    if (b.remove) { await users.drop(req.user.id, mp[1]); return send(res, 200, {}); }
    if (!Array.isArray(b.project?.components)) throw fail(400, 'Algo ha fallado.');
    try { await users.put(req.user.id, { ...b.project, id: mp[1], title: String(b.project.title || '').slice(0, 100), at: Date.now() }); } catch (e) { throw fail(400, e.message); }
    return send(res, 200, {});
  }
  if (p === '/auth/callback') {
    const l = langOf(req), t = translator(l), pd = takePending(q.get('state')); let ok = false, msg = t('No se ha podido conectar. Vuelve a intentarlo.');
    if (pd) try { await as(pd.uid ? { id: pd.uid } : null, true, () => finishConnect(pd, q)); ok = true; } catch (e) { if (!/^[A-ZÁ-Ú].*\.$/.test(e.message)) console.error(e.message); else msg = t(e.message); }
    return send(res, ok ? 200 : 400, messagePage(ok ? t('Conectado. Ya puedes cerrar esta ventana y volver a Andoit.') : msg, l, ok), 'text/html; charset=utf-8');
  }
  if (p === '/api/connect' && post) {
    const b = await json(req); limit(req, 'connect', 30); if (!req.user) needPin(req);
    if (!['openrouter', 'chatgpt'].includes(b.provider)) throw fail(400, 'Elige una IA de la lista.');
    // El inicio de sesión vuelve a este ordenador, así que desde el visor no puede completarse si la app no está en internet.
    if (!isLocal(req) && !(PUBLIC_URL && b.provider === 'openrouter')) throw fail(400, 'Abre Andoit en el ordenador donde funciona (http://localhost:3000) para conectar esta IA. Después servirá también en el visor.');
    if (b.provider === 'chatgpt' && PUBLIC_URL) throw fail(400, 'ChatGPT solo permite conectar así cuando Andoit funciona en tu propio ordenador.');
    return send(res, 200, { url: startConnect(b.provider, { uid: req.user?.id, port: PORT, publicUrl: PUBLIC_URL, want: b.want }) });
  }
  if (p === '/api/analyze' && post) {
    needAi(req); limit(req, 'ai', 30);
    const { text, country, lang, eco, demo } = await json(req);
    const t = String(text || '').trim();
    if (t.length < 3) throw fail(400, 'Escribe qué quieres construir.');
    if (t.length > 2000) throw fail(400, 'Algo ha fallado.');
    try { return send(res, 200, await analyze(t, country, { lang, eco: eco !== false, demo: ['dron', 'robot', 'riego', 'lámpara'].includes(demo) ? demo : '' })); }
    catch (e) { throw fail(502, e.name === 'TimeoutError' ? 'La IA ha tardado demasiado. Prueba otra vez.' : e.cause ? 'La IA no ha podido responder. Prueba otra vez.' : e.message); }
  }
  if (p === '/api/ai') {
    if (!req.user) needPin(req);
    if (!post) return send(res, 200, publicSettings());
    limit(req, 'key', 40);
    const b = await json(req);
    if (!Object.hasOwn(PROVIDERS, b.provider || '')) throw fail(400, 'Elige una IA de la lista.');
    if (b.remove) return send(res, 200, removeProvider(b.provider));
    const local = isLocal(req);
    if (b.key && !req.socket.encrypted && !local && !PUBLIC_URL.startsWith('https://')) throw fail(400, 'Para configurar esto, abre la app en el propio ordenador o con https://');
    // Una dirección libre haría que este ordenador llamase a cualquier equipo de tu red.
    if (['custom', 'ollama'].includes(b.provider) && !b.remove && !(env.ACCESS_PIN ? hasPin(req) : local || b.provider === 'ollama')) throw fail(400, 'Para configurar esto, abre la app en el propio ordenador o con https://');
    try { return send(res, 200, await saveProvider(b.provider, b)); } catch (e) { throw fail(400, e.message); }
  }
  if (p === '/api/translate' && post) {
    needAi(req); limit(req, 'tr', 60); const b = await json(req, 60000); if (!Object.hasOwn(LANGS, b.lang || '')) throw fail(400, 'Algo ha fallado.');
    try { return send(res, 200, await translate(b, b.lang)); } catch (e) { throw fail(502, e.name === 'TimeoutError' ? 'La IA ha tardado demasiado. Prueba otra vez.' : e.cause ? 'La IA no ha podido responder. Prueba otra vez.' : e.message); }
  }
  if (p === '/api/design' && post) {
    needAi(req); limit(req, 'design', 120);
    const b = await json(req);
    try { return send(res, 200, { solids: await design(b) }); }
    catch (e) { throw fail(502, e.name === 'TimeoutError' ? 'La IA ha tardado demasiado. Prueba otra vez.' : e.cause ? 'La IA no ha podido responder. Prueba otra vez.' : e.message); }
  }
  if (p === '/api/webprice' && post) {
    needAi(req); limit(req, 'web', 80);
    if (!canSearch()) throw fail(400, 'Para buscar precios reales hace falta Claude, ChatGPT u OpenRouter.');
    const b = await json(req), q2 = String(b.q || '').slice(0, 90);
    if (!q2) throw fail(400, 'Falta la pieza.');
    try { return send(res, 200, await webPrice(q2, String(b.name || q2).slice(0, 80), Object.hasOwn(COUNTRIES, b.country || '') ? b.country : 'XX')); }
    catch (e) { throw fail(502, e.name === 'TimeoutError' ? 'La IA ha tardado demasiado. Prueba otra vez.' : e.cause ? 'La IA no ha podido responder. Prueba otra vez.' : e.message); }
  }
  if (p === '/api/price') {
    needAi(req);
    const est = Math.min(50000, Math.max(0.01, +q.get('est') || 1));
    return send(res, 200, await getPrice(String(q.get('q') || '').slice(0, 90), q.get('country'), est));
  }
  if (p === '/api/model') { if (!hasPin(req) && !hasOwnAi(req.user?.id)) return send(res, 200, null); return send(res, 200, await findModel(q.get('q')).catch((e) => (console.error(e.message), null))); }
  if (p === '/api/glb') return send(res, 200, await getGlb(q.get('u') || '', join(DATA, 'glb')), 'model/gltf-binary', { 'cache-control': 'public, max-age=604800' });
  if (p === '/api/campaigns' && post) {
    needPin(req); limit(req, 'campaign', 40);
    const b = await json(req), goalCents = Math.round(b.goal * 100);
    if (!(goalCents >= 50 && goalCents <= 1000000)) throw fail(400, 'El objetivo está fuera del margen permitido.');
    if (!['EUR', 'USD'].includes(b.currency) || !isWebUrl(b.buyUrl) || !b.name) throw fail(400, 'Algo ha fallado.');
    const c = donations.create({ name: String(b.name).slice(0, 100), project: String(b.project || '').slice(0, 100), goalCents, currency: b.currency, buyUrl: b.buyUrl });
    return send(res, 200, { ...c, url: `${originOf(req)}/c/${c.id}` });
  }
  if (p === '/api/projects' && post) {
    const admin = hasPin(req); if (!admin && !req.user) { if (req.headers['x-pin']) needPin(req); throw fail(401, 'Inicia sesión.'); } limit(req, 'campaign', 40);
    const b = await json(req, 900000), cut = (s, n) => String(s ?? '').trim().slice(0, n), old = b.id ? donations.get(String(b.id)) : null;
    if (b.id && (old?.kind !== 'project' || !owns(req, old))) throw fail(404, 'Página no encontrada.');
    if (old && !b.unlist && !admin && old.donations.length) throw fail(400, 'Un proyecto con aportaciones ya no se puede cambiar.');
    if (!old && !admin && donations.owned(req.user.id).filter((c) => !['done', 'refunded', 'rejected'].includes(c.state)).length >= 10) throw fail(429, 'Demasiadas peticiones. Espera unos minutos.');
    if (b.unlist) return send(res, 200, donations.update(old.id, { listed: false }));
    const parts = (Array.isArray(b.parts) ? b.parts : []).slice(0, 15).map((x) => ({ name: cut(x.name, 90), quantity: Math.min(9999, Math.max(1, Math.round(+x.quantity) || 1)), cents: Math.min(5e7, Math.max(1, Math.round(+x.cost * 100) || 1)), url: isWebUrl(x.url) ? x.url : '' })).filter((x) => x.name);
    const goalCents = parts.reduce((s, x) => s + x.cents, 0);
    if (!b.name || !parts.length || !['EUR', 'USD'].includes(b.currency)) throw fail(400, 'Algo ha fallado.');
    if (goalCents < 100 || goalCents > 3e7) throw fail(400, 'El objetivo está fuera del margen permitido.');
    let solids; try { solids = cleanDesign({ solids: b.solids }, 1); } catch { solids = []; }
    const img = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b.image || ''), jpg = img && Buffer.from(img[1], 'base64'), okImg = !!jpg && jpg.length < 500000 && jpg[0] === 0xff && jpg[1] === 0xd8;
    const data = { kind: 'project', listed: true, name: cut(b.name, 100), summary: cut(b.summary, 300), story: cut(b.story, 1200), eco: cut(b.eco, 400), goalCents, currency: b.currency, parts, solids, image: okImg || !!old?.image, ...(admin ? old ? {} : { approved: true } : { approved: false, rejected: false }), ...(!old && { owner: req.user?.id || null, ownerName: req.user?.name || '', rules: 3, videoDays: VIDEO_DAYS }) };
    const c = old ? donations.update(old.id, data) : donations.create(data);
    if (okImg) { await mkdir(join(DATA, 'img'), { recursive: true }); await writeFile(join(DATA, 'img', c.id + '.jpg'), jpg); }
    return send(res, 200, { ...c, solids: undefined, url: `${originOf(req)}/c/${c.id}` });
  }
  let m = p.match(/^\/api\/campaigns\/([a-f0-9]{12})\/video$/);
  if (m && post) {
    const c = donations.get(m[1]); if (!owns(req, c)) throw fail(404, 'Página no encontrada.');
    if (!/^video\//.test(req.headers['content-type'] || '') || !['funded', 'closed'].includes(donations.state(c))) throw fail(400, 'Algo ha fallado.'); limit(req, 'video', 20);
    const f = await saveVideo(req, c.id); if (!['funded', 'closed'].includes(donations.state(c))) throw fail(400, 'Algo ha fallado.'); donations.setVideo(c.id, f, hasPin(req)); return send(res, 200, {});
  }
  if (p === '/api/vote' && post) { limit(req, 'vote', 60); const b = await json(req); if (!['keep', 'back'].includes(b.vote) || !donations.vote(String(b.id), { uid: req.user?.id, key: String(b.k || '') }, b.vote === 'keep')) throw fail(400, 'Algo ha fallado.'); return send(res, 200, {}); }
  if (p === '/api/support' && post) { if (!req.user) throw fail(401, 'Inicia sesión.'); limit(req, 'support', 60); const b = await json(req); await donations.cancelSub(String(b.id), String(b.sub), req.user.id).catch(() => { throw fail(502, 'Algo ha fallado.'); }); return send(res, 200, {}); }
  // ---------- Comunidad ----------
  if (post && ['/api/profile', '/api/group', '/api/dm', '/api/notes'].includes(p)) {
    const u = req.user; if (!u) throw fail(401, 'Inicia sesión.'); const b = await json(req, 400000);
    if (p === '/api/notes') { social.seen(u.id); return send(res, 200, {}); }
    if (p === '/api/dm') {
      limit(req, 'dm', 60); const to = users.byPid(String(b.to)); if (!to) throw fail(404, 'Página no encontrada.'); const why = social.why(u.id, to.id);
      if (why) throw fail(403, why === 'far' ? 'Solo puedes escribir a miembros de tus grupos.' : 'Esta persona no acepta mensajes.'); if (!social.send(u.id, to.id, b.text)) throw fail(400, 'Algo ha fallado.'); return send(res, 200, {});
    }
    if (p === '/api/profile') {
      limit(req, 'profile', 60);
      try {
        if (b.do === 'save') users.profile(u, b); else if (b.do === 'photo') await users.photo(u, String(b.image || '')); else if (b.do === 'password') { limit(req, 'login', 15); await users.password(u, b.old, b.password, cookie(req)); }
        else if (b.do === 'block') { const o = users.byPid(String(b.pid)); if (o) social.block(u.id, o.id, !!b.on); } else throw new Error('Algo ha fallado.');
      } catch (e) { throw e.status ? e : fail(400, e.message); }
      return send(res, 200, users.card(u.id));
    }
    const c = donations.get(String(b.id)); if (!c || ['pending', 'rejected'].includes(donations.state(c)) && !owns(req, c)) throw fail(404, 'Página no encontrada.');
    if (b.do === 'follow' || b.do === 'unfollow') { limit(req, 'follow', 100); social.follow(c.id, u.id, b.do === 'follow'); }
    else if (b.do === 'comment') { limit(req, 'comment', 30); if (!social.canComment(c, u.id)) throw fail(403, 'Para comentar, inicia sesión y haz una aportación.'); if (!social.comment(c, u.id, b.text, b.reply && String(b.reply))) throw fail(400, 'Algo ha fallado.'); }
    else if (b.do === 'erase') { if (!social.erase(c, u.id, String(b.comment), !!env.ACCESS_PIN && hasPin(req))) throw fail(404, 'Página no encontrada.'); }
    else throw fail(400, 'Algo ha fallado.');
    return send(res, 200, {});
  }
  m = p.match(/^\/photo\/([a-f0-9]{16})\.jpg$/);
  if (m) { let d; try { d = await readFile(users.photoFile(m[1])); } catch { throw fail(404, 'Página no encontrada.'); } return send(res, 200, d, 'image/jpeg', { 'cache-control': 'public, max-age=86400' }); }
  const chatWith = p.match(/^\/messages\/([a-f0-9]{16})$/), people = p.match(/^\/c\/([a-f0-9]{12})\/people$/);
  if (!post && (['/profile', '/notices', '/groups', '/messages'].includes(p) || chatWith || people)) {
    const l = langOf(req, q.get('lang')), t = translator(l), u = req.user; if (!u) { res.writeHead(303, { location: `/account?lang=${l}&next=${p}` }); return res.end(); }
    const user = me(req), html = (x) => send(res, 200, x, 'text/html; charset=utf-8');
    if (p === '/profile') return html(profilePage({ user, t, l }));
    if (p === '/notices') { const notes = social.notes(u.id); social.seen(u.id); user.unread = 0; return html(noticesPage({ user, notes, t, l })); }
    if (p === '/groups') return html(groupsPage({ user, groups: social.groups(u.id), t, l }));
    if (p === '/messages') return html(chatsPage({ user, chats: social.chats(u.id), t, l }));
    if (people) {
      const c = donations.get(people[1]); if (!c || ['pending', 'rejected'].includes(donations.state(c)) && !owns(req, c)) throw fail(404, 'Página no encontrada.');
      const given = new Map(); for (const d of donations.kept(c)) if (d.pub) given.set(d.uid, (given.get(d.uid) || 0) + d.cents);
      return html(membersPage({ user, c: donations.view(c.id), members: social.members(c).slice(0, 500).map((x) => ({ ...x, given: given.get(x.uid), can: !social.why(u.id, x.uid) })), t, l }));
    }
    const o = users.byPid(chatWith[1]); if (!o || o.id === u.id) throw fail(404, 'Página no encontrada.'); social.open(u.id, o.id); user.unread = social.unread(u.id);
    return html(chatPage({ user, who: users.card(o.id), chat: social.chat(u.id, o.id).slice(-200), why: social.why(u.id, o.id), blocked: social.blocked(u.id, o.id), t, l }));
  }
  m = p.match(/^\/api\/campaigns\/([a-f0-9]{12})$/);
  if (m && post) {
    const c = donations.get(m[1]), b = await json(req); if (!owns(req, c)) throw fail(404, 'Página no encontrada.'); const st = donations.state(c), admin = hasPin(req);
    if (b.do === 'refund' && (['open', 'funded', 'closed', 'review', 'expired', 'asking'].includes(st) || admin && st === 'refunding')) donations.refundAll(c.id, 'owner');
    else if (b.do === 'more' && st === 'expired') {
      // Sin enlaces: el correo sale en nombre de la plataforma.
      const text = String(b.message || '').replace(/[^\S\n]+/g, ' ').replace(/(?:https?:\/\/|www\.)\S*/gi, '').trim().slice(0, 800), n = Math.round(+b.years);
      if (!text || !(n >= 1 && n <= 4)) throw fail(400, 'Algo ha fallado.'); donations.askMore(c.id, n, text, originOf(req), langOf(req, req.headers['x-lang']));
    }
    else if (admin && ['ok', 'no'].includes(b.do) && st === 'review') donations.judgeVideo(c.id, b.do === 'ok', b.note);
    else if (admin && ['ok', 'no'].includes(b.do) && st === 'pending') donations.update(c.id, { approved: b.do === 'ok', rejected: b.do === 'no', goalCents: c.goalCents, currency: c.currency, parts: c.parts });
    else throw fail(400, 'Algo ha fallado.');
    return send(res, 200, {});
  }
  if (m) { const c = donations.view(m[1]); if (!c || ['pending', 'rejected'].includes(c.state) && !owns(req, donations.get(m[1]))) throw fail(404, 'Página no encontrada.'); return send(res, 200, { ...c, url: `${originOf(req)}/c/${c.id}` }); }
  if (p === '/api/stripe/webhook' && post) return send(res, donations.webhook(await body(req, 500000), req.headers['stripe-signature']) ? 200 : 400, {});
  m = p.match(/^\/c\/([a-f0-9]{12})(\/donate)?$/);
  if (m) {
    const id = m[1]; let c = donations.view(id), notice = '';
    const raw = donations.get(id), mine = owns(req, raw);
    if (!c || ['pending', 'rejected'].includes(c.state) && !mine) throw fail(404, 'Página no encontrada.');
    const l = langOf(req, q.get('lang')), t = translator(l);
    if (m[2]) {
      if (!post) throw fail(405, 'Método no permitido.');
      limit(req, 'donate', 60);
      let to = `/c/${id}?lang=${l}`;
      const f = new URLSearchParams(await body(req, 4000)), cents = amountOf(f.get('amount') ?? '1'), monthly = c.kind === 'project' && f.get('freq') === 'month', typed = cleanName(f.get('name')), part = /^\d{1,2}$/.test(f.get('part') || '') && c.parts?.[f.get('part')] ? +f.get('part') : undefined, card = users.card(req.user?.id);
      // Solo se enlaza el perfil si se deja el nombre propio: un seudónimo no debe delatar a nadie.
      const who = { uid: req.user?.id, name: typed, lang: l, pub: !!typed && !!card && typed === card.name, part };
      if (monthly && !req.user) to = `/account?lang=${l}&next=/c/${id}`;
      else if (!cents) to += '&min=1';
      else if (c.state === 'open') {
        if (!c.live) donations.donate(id, cents, who, monthly);
        else if (paymentsOn()) to = await donations.checkout(id, originOf(req), l, c.name.slice(0, 200), { cents, monthly, ...who });
        else throw fail(503, 'Algo ha fallado.');
      }
      res.writeHead(303, { location: to }); return res.end();
    }
    if (q.get('min')) notice = t('La aportación mínima es de {0}.', new Intl.NumberFormat(l, { style: 'currency', currency: c.currency, maximumFractionDigits: 0 }).format(1));
    if (q.get('session_id') && c.live && paymentsOn()) {
      try { await donations.confirm(q.get('session_id')); notice = t('Gracias por tu aportación.'); c = donations.view(id); }
      catch { notice = t('Estamos confirmando tu pago; puede tardar un momento.'); }
    }
    return send(res, 200, campaignPage(c, { t, l, origin: originOf(req), organizer: env.ORGANIZER_NAME, notice, user: me(req), group: { user: req.user, role: req.user && raw.owner === req.user.id ? 'owner' : '', follows: social.follows(id, req.user?.id), can: social.canComment(raw, req.user?.id), mod: !!req.user && (raw.owner === req.user.id || !!env.ACCESS_PIN && hasPin(req)), count: social.members(raw).length, comments: social.comments(id) }, vote: ((k) => { const v = donations.asked(raw, { uid: req.user?.id, key: k }); return v.length ? { key: k, said: v[0].vote } : null; })(String(q.get('k') || '').slice(0, 40)), manage: mine && { untold: hasPin(req) && (env.ACCESS_PIN || isLocal(req)) ? donations.untold(raw) : [], admin: hasPin(req), note: raw.note, maxMb: MAX_MB, film: raw.video?.status === 'review', failed: raw.donations.filter((d) => d.refund?.status === 'failed').length } }), 'text/html; charset=utf-8');
  }
  m = p.match(/^\/img\/([a-f0-9]{12})\.jpg$/);
  if (m) { let d; try { d = await readFile(join(DATA, 'img', m[1] + '.jpg')); } catch { throw fail(404, 'Página no encontrada.'); } return send(res, 200, d, 'image/jpeg', { 'cache-control': 'public, max-age=600' }); }
  m = p.match(/^\/video\/([a-f0-9]{12})$/);
  if (m) {
    const c = donations.get(m[1]), f = join(DATA, 'video', m[1]); if (!c?.video || donations.state(c) !== 'done' && !owns(req, c)) throw fail(404, 'Página no encontrada.');
    const size = (await stat(f).catch(() => { throw fail(404, 'Página no encontrada.'); })).size, r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let a = 0, z = size - 1;
    if (r && (r[1] || r[2])) { if (r[1]) { a = +r[1]; if (r[2]) z = Math.min(z, +r[2]); } else a = Math.max(0, size - +r[2]); if (a > z) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); } }
    res.writeHead(r ? 206 : 200, { 'content-type': c.video.type, 'content-length': z - a + 1, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'cache-control': 'private, max-age=600', ...(r && { 'content-range': `bytes ${a}-${z}/${size}` }) });
    if (req.method === 'HEAD') return res.end(); const st = createReadStream(f, { start: a, end: z }); st.on('error', () => res.destroy()); res.on('close', () => st.destroy()); return void st.pipe(res);
  }
  if (p === '/account') {
    const l = langOf(req, q.get('lang')), u = req.user, admin = hasPin(req), next = /^\/(c\/[a-f0-9]{12}(\/people)?|projects|profile|notices|groups|messages(\/[a-f0-9]{16})?)$/.test(q.get('next') || '') ? q.get('next') : '';
    return send(res, 200, accountPage({ user: me(req), admin, next, t: translator(l), l, given: u ? donations.mine(u.id) : [], owned: u ? donations.owned(u.id) : [], queue: u && admin ? donations.all().filter((c) => ['pending', 'review'].includes(donations.state(c)) || c.donations.some((d) => d.refund?.status === 'failed')).map((c) => donations.view(c.id)) : [] }), 'text/html; charset=utf-8');
  }
  if (p === '/projects') {
    const l = langOf(req, q.get('lang')), s = String(q.get('q') || '').slice(0, 60).toLowerCase();
    const list = donations.projects().filter((c) => !s || (c.name + ' ' + c.summary + ' ' + c.story).toLowerCase().includes(s)).slice(0, 200);
    return send(res, 200, projectsPage(list, s, { t: translator(l), l, user: me(req) }), 'text/html; charset=utf-8');
  }
  // Ayuda a que los buscadores encuentren los proyectos publicados.
  if (p === '/robots.txt') return send(res, 200, `User-agent: *\nDisallow: /api/\nSitemap: ${originOf(req)}/sitemap.xml\n`, 'text/plain');
  if (p === '/sitemap.xml') return send(res, 200, `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['/projects', ...donations.projects().map((c) => '/c/' + c.id)].map((x) => `<url><loc>${originOf(req)}${x}</loc></url>`).join('')}</urlset>`, 'application/xml');
  if (req.method !== 'GET' && req.method !== 'HEAD') throw fail(404, 'Página no encontrada.');
  const file = normalize(join(PUBLIC, p === '/' ? 'index.html' : decodeURIComponent(p)));
  if (!file.startsWith(PUBLIC + sep)) throw fail(404, 'Página no encontrada.');
  let data; try { data = await readFile(file); } catch { throw fail(404, 'Página no encontrada.'); }
  send(res, 200, data, TYPES[extname(file)] || 'application/octet-stream', { 'cache-control': 'no-cache' });
}
const isLocal = (req) => !env.TRUST_PROXY && /^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress);
const handler = (req, res) => { req.user = users.of(cookie(req)); return as(req.user, hasPin(req), () => route(req, res)).catch((e) => {
  if (!e.status) console.error(e);
  if (!res.headersSent) send(res, e.status || 500, { error: Object.hasOwn(LANGS, req.headers['x-lang'] || '') ? translator(req.headers['x-lang'])(e.status ? e.message : 'Algo ha fallado.') : e.status ? e.message : 'Error interno del servidor.' });
  else res.end();
}); };

donations.start();
const PORT = +env.PORT || 3000, HTTPS_PORT = +env.HTTPS_PORT || 3443;
http.createServer({ requestTimeout: 0 }, handler).listen(PORT, () => {
  console.log(`\nAndoit en marcha\n  En este ordenador:  http://localhost:${PORT}`);
  if (PUBLIC_URL) return console.log('  Dirección pública:  ' + PUBLIC_URL);
  const ips = Object.values(networkInterfaces()).flat().filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
  https.createServer({ ...selfSigned(['127.0.0.1', ...ips]), requestTimeout: 0 }, handler).listen(HTTPS_PORT, () => {
    ips.forEach((ip) => console.log(`  En las Quest 3:     https://${ip}:${HTTPS_PORT}`));
    
    console.log(`\n  IA: ${aiName() || 'solo ejemplos (pulsa «Configurar IA» en la app)'} · Modelos: ${env.POLYPIZZA_API_KEY ? 'Poly Pizza' : 'biblioteca propia'} · Precios: ${pricesOn() ? 'eBay' : 'estimados'} · Donaciones: ${paymentsOn() ? 'Stripe' : 'simuladas'}\n`);
  });
});
