// Pruebas con servidores simulados de IA, eBay, Poly Pizza y Stripe. Ejecuta: npm test
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function tinyGlb() {
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), idx = new Uint16Array([0, 1, 2, 0]);
  const bin = Buffer.concat([Buffer.from(pos.buffer), Buffer.from(idx.buffer)]);
  let j = JSON.stringify({ asset: { version: '2.0' }, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, indices: 1 }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' }],
    bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 6 }], buffers: [{ byteLength: 44 }] });
  j += ' '.repeat((4 - j.length % 4) % 4);
  const head = (n, t) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.writeUInt32LE(t, 4); return b; };
  const h = Buffer.alloc(12); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + bin.length, 8);
  return Buffer.concat([h, head(j.length, 0x4e4f534a), Buffer.from(j), head(bin.length, 0x004e4942), bin]);
}
const comp = { name: 'Motor', role: 'Mueve', quantity: 2, shop_query: 'motor 2207', model_query: 'motor', shape: 'motor', width_mm: 28, height_mm: 32, depth_mm: 28, unit_price: 17 };
const seen = {}, sessions = {};
const UP = 4010, APP = 4011, up = `http://localhost:${UP}`, app = `http://localhost:${APP}`;
const mock = http.createServer(async (q, r) => {
  let b = ''; for await (const c of q) b += c;
  const u = new URL(q.url, up), out = (o, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (u.pathname === '/or/auth/keys') { seen.pkce = JSON.parse(b); return out({ key: 'sk-or-conectada-77' }); }
  if (u.pathname === '/api/accounts/oauth/token') { const f = new URLSearchParams(b); (seen.tok ||= []).push(Object.fromEntries(f)); const nonce = seen.nonce; return out({ access_token: f.get('grant_type') === 'refresh_token' ? 'at2' : 'at1', refresh_token: 'rt' + seen.tok.length, expires_in: 1, scope: 'openid chatgpt.tokens.use.direct', id_token: 'x.' + Buffer.from(JSON.stringify({ nonce, aud: ['oaiapp_1'] })).toString('base64url') + '.y' }); }
  if (/^Bearer at/.test(q.headers.authorization || '')) { if (u.pathname === '/v1/models') return out({ models: [{ slug: 'gpt-6.1-sol', visibility: 'list' }, { slug: 'gpt-6.1-terra', visibility: 'list' }, { slug: 'oculto', visibility: 'hide' }] });
    const body = JSON.parse(b); (seen.plan ||= []).push({ body, auth: q.headers.authorization }); if (body.text) return out({ error: 'text' }, 400); r.writeHead(200, { 'content-type': 'text/event-stream' });
    const full = JSON.stringify(/Traduces/.test(body.instructions) ? { title: 'Dron', summary: 'sum', eco: '', components: [{ name: 'Engine', role: 'Moves', eco: '' }] } : { rejected_reason: '', title: 'ñandú', summary: 's', components: [comp] }), raw = Buffer.from([full.slice(0, 40), full.slice(40)].map((d) => `event: x\ndata: ${JSON.stringify({ type: 'response.output_text.delta', delta: d })}\n\n`).join('') + 'data: {"type":"response.completed","response":{"output":[]}}\n\n');
    r.write(raw.subarray(0, 77)); await new Promise((f) => setTimeout(f, 30)); r.end(raw.subarray(77)); return; }
  if (u.pathname.startsWith('/or/')) { const path = u.pathname.slice(3);
    if (path === '/key') return out({}, /mala/.test(q.headers.authorization) ? 401 : 200);
    if (path === '/models') return out({ data: [{ id: 'z-ai/glm-5.3', hugging_face_id: 'zai-org/GLM-5.3' }, { id: 'cerrado/x', hugging_face_id: null }, { id: 'qwen/qwen3.8', hugging_face_id: 'Qwen/x' }] });
    const body = JSON.parse(b); (seen.or ||= []).push(body);
    if (body.tools) return out({ choices: [{ finish_reason: 'stop', message: { content: '{"found":true,"price":9,"currency":"EUR","url":"https://t.es/p","title":"P","units":1}', annotations: [{ type: 'url_citation', url_citation: { url: 'https://t.es/p' } }] } }] });
    if (body.response_format?.type === 'json_schema') return out({ error: { message: 'no' } }, 400);
    return out({ choices: [{ finish_reason: 'stop', message: { content: '<think>{mmm}</think>```json\n' + JSON.stringify(/modelador/.test(body.messages[0].content) ? { solids: [{ shape: 'box', material: 'wood', color: 'rojo', pos: [0, 5, 0], size: [10, 1e9, -4], rot: [0, 0, 0], copies: 9999, step: [1, 0, 0] }, { shape: 'pirámide' }, { shape: 'cone' }] } : { rejected_reason: '', title: 'Casa', summary: 's', finished_look: 'casa', components: [{ ...comp, shape: 'frame', material: 'wood' }] }) + '\n```' } }] }); }
  if (u.pathname === '/v1/models') { const k = q.headers['x-api-key'] || q.headers.authorization; if (/mala/.test(k)) return out({}, 401); return out({ data: (q.headers['x-api-key'] ? ['claude-sonnet-5-6', 'claude-opus-5-6'] : ['gpt-6.1-terra', 'gpt-6.1-sol', 'gpt-image-2.6', 'gpt-realtime-2', 'text-embedding-3', 'gpt-6.1-sol-2026-10-01']).map((id) => ({ id })) }); }
  if (u.pathname === '/v1/responses') { const body = JSON.parse(b); seen.oa = { h: q.headers, b: body };
    const msg = (text, annotations = []) => ({ type: 'message', content: [{ type: 'output_text', text, annotations }] });
    if (body.tools) return out({ status: 'completed', output: [{ type: 'web_search_call', action: { type: 'search', sources: [{ url: 'https://www.tienda.es/motor?utm_source=openai' }] } }, msg('Lo tengo {x}.\n{"found":true,"price":40,"currency":"EUR","url":"' + (/trampa/.test(body.input) ? 'https://inventada.es/p' : 'https://www.tienda.es/motor') + '","title":"Motor x4","units":4}')] });
    return out({ status: 'completed', output: [{ type: 'reasoning' }, msg(JSON.stringify({ rejected_reason: '', title: 'Robot', summary: 's', components: [comp] }))] }); }
  if (u.pathname === '/v1/messages' && JSON.parse(b).tools) { const m = JSON.parse(b).messages; if (m.length === 1) return out({ stop_reason: 'pause_turn', content: [{ type: 'web_search_tool_result', content: [{ type: 'web_search_result', url: 'https://shop.es/a/' }] }] });
    return out({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"found":true,"price":12.5,' }, { type: 'text', text: '"currency":"EUR","url":"https://shop.es/a","title":"A","units":1}' }] }); }
  if (u.pathname === '/v1/messages') { seen.ai = { h: q.headers, b: JSON.parse(b) }; return out({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ rejected_reason: '', title: 'Dron', summary: 's', components: [comp] }) }] }); }
  if (u.pathname === '/identity/v1/oauth2/token') return out({ access_token: 'tok', expires_in: 7200 });
  if (u.pathname.startsWith('/buy/browse')) { seen.ebay = { h: q.headers, p: u.searchParams }; const it = (price, ship, url, currency = 'EUR') => ({ title: 'Motor', price: { value: price, currency }, shippingOptions: ship === null ? [] : [{ shippingCost: { value: ship, currency } }], itemWebUrl: url });
    return out({ itemSummaries: [it('15.00', '9.00', 'https://www.ebay.es/itm/1'), it('16.50', '0.00', 'https://www.ebay.es/itm/2'), it('5.00', '0', 'https://malo.example/itm/3'), it('6', '0', 'https://www.ebay.com/itm/4', 'USD')] }); }
  if (u.pathname === '/search/motor') { assert.equal(q.headers['x-auth-token'], 'pp'); return out({ results: [{ ID: 'a', Title: 'Motorcycle helmet', Download: up + '/x.glb' }, { ID: 'b', Title: 'Electric Motor', Download: up + '/m.glb', Licence: 'CC-BY 3.0', Attribution: 'Electric Motor by Ana', Creator: { Username: 'Ana' } }] }); }
  if (u.pathname === '/m.glb') { r.writeHead(200); return r.end(tinyGlb()); }
  if (u.pathname === '/v1/invoices') return out({ data: [{ id: 'in_1', amount_paid: 500, created: 1.8e9 }, { id: 'in_2', amount_paid: 500, created: 1.8e9 }] });
  if (u.pathname === '/v1/invoice_payments') return out({ data: [{ payment: { payment_intent: 'pi_' + u.searchParams.get('invoice') } }] });
  if (u.pathname.startsWith('/v1/subscriptions/')) { if (q.method === 'DELETE') (seen.ended ||= []).push(u.pathname.split('/').at(-1)); return out({ status: 'active' }); }
  if (u.pathname === '/v1/refunds') { (seen.refunds ||= []).push([new URLSearchParams(b).get('payment_intent'), q.headers['idempotency-key']]); return out({ id: 're_' + seen.refunds.length, status: 'succeeded' }); }
  if (u.pathname === '/v1/checkout/sessions') { const f = new URLSearchParams(b); seen.stripe = f; if (f.get('mode') === 'subscription') { sessions.cs_test_s = { id: 'cs_test_s', mode: 'subscription', subscription: 'sub_1', invoice: 'in_1', payment_status: 'paid', currency: 'eur', amount_total: +f.get('line_items[0][price_data][unit_amount]'), metadata: { campaign: f.get('metadata[campaign]'), uid: f.get('metadata[uid]'), name: f.get('metadata[name]') } }; return out({ url: 'https://checkout.stripe.com/s' }); } sessions.cs_test_1 = { id: 'cs_test_1', payment_status: 'paid', currency: 'eur', amount_total: 300, metadata: { campaign: f.get('metadata[campaign]') } }; return out({ url: 'https://checkout.stripe.com/x' }); }
  if (u.pathname.startsWith('/v1/checkout/sessions/')) return out(sessions[u.pathname.split('/').pop()] || {}, 200);
  out({}, 404);
});
let proc; const dir = mkdtempSync(join(tmpdir(), 'andoit-'));
before(async () => {
  await new Promise((r) => mock.listen(UP, r));
  proc = spawn(process.execPath, ['server.js'], { cwd: join(import.meta.dirname, '..'), env: { ...process.env, PORT: APP, HTTPS_PORT: 4012, DATA_DIR: dir, PUBLIC_URL: '', ACCESS_PIN: '1234', IP_HEADER: 'x-ip', ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: 'm', ANTHROPIC_API: up, OPENAI_API: up, OPENAI_API_KEY: '', OPENROUTER_API: up + '/or', OPENAI_AUTH: up, OPENROUTER_API_KEY: '', OLLAMA_URL: 'http://localhost:4999', HF_TOKEN: '', POLYPIZZA_API_KEY: 'pp', POLYPIZZA_API: up, POLYPIZZA_STATIC: up, EBAY_CLIENT_ID: 'i', EBAY_CLIENT_SECRET: 's', EBAY_API: up, STRIPE_SECRET_KEY: 'sk_test', STRIPE_WEBHOOK_SECRET: 'whsec', STRIPE_API: up, ORGANIZER_NAME: 'Taller <b>X</b>' }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((r) => proc.stdout.on('data', (d) => /IA:/.test(d) && r()));
});
after(() => { proc.kill(); mock.close(); rmSync(dir, { recursive: true }); });
const call = (p, data, pin = '1234') => fetch(app + p, { method: data ? 'POST' : 'GET', headers: { 'x-pin': pin, ...(data && { 'content-type': 'application/json' }) }, body: data && JSON.stringify(data), redirect: 'manual' });

test('el PIN protege la IA y las campañas', async () => {
  assert.equal((await (await call('/api/analyze', { text: 'un dron' }, 'mal')).json()).source, 'demo'); // los ejemplos son libres; la IA del servidor, no
  assert.ok((await call('/api/analyze', { text: 'una casa de madera' }, 'mal')).status >= 400); assert.equal(seen.ai, undefined);
  assert.equal((await call('/api/campaigns', { name: 'x' }, '')).status, 401);
});
test('la IA devuelve componentes validados', async () => {
  const j = await (await call('/api/analyze', { text: 'un dron', country: 'ES' })).json();
  assert.equal(j.components[0].quantity, 2); assert.deepEqual(j.components[0].size, [28, 32, 28]);
  assert.equal(seen.ai.h['x-api-key'], 'k'); assert.match(seen.ai.b.messages[0].content, /EUR/);
  assert.equal(seen.ai.b.output_config.format.type, 'json_schema');
});
test('elige la oferta más barata con envío y descarta otras webs y monedas', async () => {
  const j = await (await call('/api/price?q=motor+2207&country=ES&est=17')).json();
  assert.equal(j.url, 'https://www.ebay.es/itm/2'); assert.equal(j.price, 16.5); assert.equal(j.real, true);
  assert.equal(seen.ebay.h['x-ebay-c-marketplace-id'], 'EBAY_ES'); assert.match(seen.ebay.p.get('filter'), /priceCurrency:EUR/);
});
test('elige un modelo que coincide y solo sirve su origen', async () => {
  const j = await (await call('/api/model?q=motor')).json();
  assert.equal(j.title, 'Electric Motor'); assert.match(j.credit, /Ana/);
  const g = Buffer.from(await (await call(j.file)).arrayBuffer()); assert.equal(g.toString('latin1', 0, 4), 'glTF');
  assert.equal((await call('/api/glb?u=' + encodeURIComponent('http://169.254.169.254/x.glb'))).status, 400);
});
test('campaña: pago confirmado una sola vez, con comisión, y webhook firmado', async () => {
  const bad = await call('/api/campaigns', { name: 'M', goal: 3, currency: 'EUR', buyUrl: 'javascript:alert(1)' }); assert.equal(bad.status, 400);
  const c = await (await call('/api/campaigns', { name: 'Motor <img>', project: 'Dron', goal: 3, currency: 'EUR', buyUrl: 'https://www.ebay.es/itm/2' })).json();
  const d = await fetch(`${app}/c/${c.id}/donate`, { method: 'POST', redirect: 'manual' });
  assert.equal(d.status, 303); assert.equal(d.headers.get('location'), 'https://checkout.stripe.com/x');
  assert.equal(seen.stripe.get('line_items[0][price_data][unit_amount]'), '100');
  await fetch(`${app}/c/${c.id}?session_id=cs_test_1`);
  const html = await (await fetch(`${app}/c/${c.id}?session_id=cs_test_1`)).text();
  assert.ok(!html.includes('<img>') && !html.includes('<b>X</b>'));
  let v = await (await call('/api/campaigns/' + c.id)).json();
  assert.equal(v.donors, 1); assert.equal(v.gross, 300); assert.equal(v.net, 270); assert.equal(v.done, false);
  const raw = JSON.stringify({ type: 'checkout.session.completed', data: { object: { ...sessions.cs_test_1, id: 'cs_test_2', amount_total: 100 } } }), t = Math.floor(Date.now() / 1000);
  const hook = (sig) => fetch(app + '/api/stripe/webhook', { method: 'POST', headers: { 'stripe-signature': `t=${t},v1=${sig}` }, body: raw });
  assert.equal((await hook('0'.repeat(64))).status, 400);
  assert.equal((await hook(createHmac('sha256', 'whsec').update(`${t}.${raw}`).digest('hex'))).status, 200);
  v = await (await call('/api/campaigns/' + c.id)).json(); assert.equal(v.donors, 2); assert.equal(v.done, true);
});
test('no sirve archivos fuera de public', async () => { assert.equal((await fetch(app + '/..%2f.env.example')).status, 404); });
test('precio en la web con Claude, siguiendo una búsqueda en pausa', async () => {
  const j = await (await call('/api/webprice', { q: 'pieza a', country: 'ES' })).json();
  assert.equal(j.price, 12.5); assert.equal(j.shop, 'shop.es'); assert.equal(j.ai, true);
});
test('ChatGPT: comprueba la clave, la guarda sin mostrarla y la usa', async () => {
  assert.equal((await call('/api/ai', { provider: 'openai', key: 'sk-buena-1234' }, 'x')).status, 401);
  const bad = await call('/api/ai', { provider: 'openai', key: 'sk-mala-0000' }); assert.equal(bad.status, 400);
  assert.equal((await (await call('/api/ai')).json()).active, 'claude');
  const text = await (await call('/api/ai', { provider: 'openai', key: ' sk-buena-1234 ' })).text(), j = JSON.parse(text);
  assert.ok(!text.includes('buena')); assert.equal(j.active, 'openai'); assert.equal(j.providers.openai.last4, '1234');
  assert.deepEqual(j.providers.openai.models, ['gpt-6.1-terra', 'gpt-6.1-sol']);
  assert.match(readFileSync(join(dir, 'ai.json'), 'utf8'), /sk-buena-1234/);
  const a = await (await call('/api/analyze', { text: 'un robot', country: 'ES' })).json();
  assert.equal(a.title, 'Robot'); assert.equal(a.source, 'openai'); assert.equal(seen.oa.h.authorization, 'Bearer sk-buena-1234'); assert.equal(seen.oa.b.text.format.strict, true);
});
test('precio en la web con ChatGPT: paquetes, y rechaza enlaces inventados', async () => {
  const j = await (await call('/api/webprice', { q: 'motor', country: 'ES' })).json();
  assert.equal(j.price, 10); assert.equal(j.packPrice, 40); assert.equal(seen.oa.b.tools[0].user_location.country, 'ES');
  assert.equal((await call('/api/webprice', { q: 'trampa', country: 'ES' })).status, 502);
});
test('borrar la clave vuelve a la anterior', async () => { assert.equal((await (await call('/api/ai', { provider: 'openai', remove: true })).json()).active, 'claude'); });
test('OpenRouter: elige modelo y se adapta si no admite esquemas', async () => {
  assert.equal((await call('/api/ai', { provider: 'openrouter', key: 'sk-or-mala' })).status, 400);
  const j = await (await call('/api/ai', { provider: 'openrouter', key: 'sk-or-buena-1' })).json();
  assert.equal(j.active, 'openrouter'); assert.deepEqual(j.providers.openrouter.models, ['z-ai/glm-5.3', 'qwen/qwen3.8', 'cerrado/x']); assert.equal(j.providers.openrouter.model, 'z-ai/glm-5.3');
  const a = await (await call('/api/analyze', { text: 'una casa', country: 'ES' })).json();
  assert.equal(a.components[0].shape, 'custom'); assert.equal(a.components[0].material, 'wood'); assert.deepEqual(seen.or.map((x) => x.response_format?.type), ['json_schema', 'json_object']);
  assert.equal((await (await call('/api/webprice', { q: 'pieza', country: 'ES' })).json()).price, 9);
});
test('los diseños 3D se validan y se acotan', async () => {
  const { solids } = await (await call('/api/design', { kind: 'part', name: 'Viga', size: [100, 100, 100], material: 'wood' })).json();
  assert.equal(solids.length, 2); assert.equal(solids[0].copies, 80); assert.equal(solids[0].color, ''); assert.deepEqual(solids[0].size, [10, 20000, 0.02]);
  assert.equal(seen.or.at(-1).response_format.type, 'json_object');
  assert.equal((await call('/api/design', { kind: 'project', name: 'Casa', components: [] })).status, 502); // menos de 4 sólidos
});
test('Ollama apagado y servicio propio', async () => {
  assert.match((await (await call('/api/ai', { provider: 'ollama' })).json()).error, /No encuentro Ollama/);
  assert.equal((await call('/api/ai', { provider: 'custom', url: 'file:///etc/passwd', model: 'x' })).status, 400);
  assert.equal((await (await call('/api/ai', { provider: 'custom', url: up + '/or', model: 'mi-modelo' })).json()).providers.custom.model, 'mi-modelo');
});
test('proyecto completo: página pública, reparto por componentes y retirada', async () => {
  const body = { name: 'Refugio <x>', summary: 'Madera', story: 'Para una <b>familia</b>', eco: 'Madera local', currency: 'EUR', image: 'data:image/jpeg;base64,' + Buffer.from([255, 216, 255, 1]).toString('base64'), solids: [{ shape: 'box', material: 'wood', color: '', pos: [0, 5, 0], size: [10, 10, 10], rot: [0, 0, 0], copies: 1, step: [0, 0, 0] }], parts: [{ name: 'Tablas', quantity: 2, cost: 2, url: 'https://a.es/x' }, { name: 'Lona', quantity: 1, cost: 5, url: 'javascript:1' }] };
  assert.equal((await call('/api/projects', body, 'mal')).status, 401);
  const c = await (await call('/api/projects', body)).json(); assert.equal(c.goalCents, 700); assert.equal(c.parts[1].url, '');
  sessions.cs_test_9 = { id: 'cs_test_9', payment_status: 'paid', currency: 'eur', amount_total: 300, metadata: { campaign: c.id } };
  const get = async (p, h) => (await fetch(app + p, { headers: h })).text();
  const html = await get(`/c/${c.id}?session_id=cs_test_9`, { 'accept-language': 'ca-ES,ca;q=0.9' });
  assert.match(html, /lang="ca"/); assert.match(html, /Gràcies per la teva aportació/); assert.ok(!html.includes('<b>familia') && !html.includes('Refugio <x>')); assert.match(html, /og:image/);
  const v = await (await call('/api/campaigns/' + c.id)).json(); assert.deepEqual(v.parts.map((p) => p.funded), [true, false]);
  await call('/api/projects', { ...body, id: c.id, name: 'Refugio 2', parts: [body.parts[0]] }); assert.equal((await (await call('/api/campaigns/' + c.id)).json()).goalCents, 700); // con aportaciones, el objetivo no cambia
  assert.match(await get('/projects?lang=ar'), /dir="rtl"[\s\S]*Refugio 2/); assert.ok(!(await get('/projects?q=nada')).includes('Refugio 2')); assert.match(await get('/sitemap.xml'), new RegExp(c.id));
  assert.equal((await fetch(`${app}/img/${c.id}.jpg`)).status, 200);
  await call('/api/projects', { id: c.id, unlist: true }); assert.ok(!(await get('/projects')).includes('Refugio 2'));
});
const jar = {}; const as = async (who, p, data, headers = {}) => { const r = await fetch(app + p, { method: data ? 'POST' : 'GET', redirect: 'manual', headers: { ...(jar[who] && { cookie: jar[who] }), ...(data && { 'content-type': 'application/json' }), ...headers }, body: data && JSON.stringify(data) }); const c = r.headers.get('set-cookie'); if (c) { jar[who] = c.split(';')[0]; assert.match(c, /HttpOnly; SameSite=Lax/); } return { s: r.status, j: await r.json().catch(() => null) }; };
test('cuentas: registro, sesión, código para el visor y proyectos privados', async () => {
  assert.equal((await as('ana', '/api/me', { do: 'register', name: 'Ana', password: 'corta' })).s, 400);
  assert.equal((await as('ana', '/api/me', { do: 'register', name: 'Ana', password: 'secreta-larga' })).s, 200); assert.equal((await as('x', '/api/me', { do: 'register', name: ' ANA ', password: 'secreta-larga' })).s, 400);
  assert.equal((await as('x', '/api/me', { do: 'login', name: 'ana', password: 'mal-mal-mal' })).s, 400);
  assert.ok(!/secreta/.test(readFileSync(join(dir, 'users.json'), 'utf8')));
  assert.equal((await as('ana', '/api/my/proyecto01', { project: { title: 'Casa', components: [] } })).s, 200);
  const { j } = await as('ana', '/api/me', { do: 'pair' }); assert.equal((await as('visor', '/api/me', { do: 'code', code: j.code })).s, 200); assert.equal((await as('x', '/api/me', { do: 'code', code: j.code })).s, 400);
  assert.equal((await as('visor', '/api/me')).j.projects[0].title, 'Casa');
  await as('eva', '/api/me', { do: 'register', name: 'Eva', password: 'otra-secreta' }); assert.equal((await as('eva', '/api/my/proyecto01')).s, 404); assert.equal((await as('nadie', '/api/my/proyecto01')).s, 401);
});
test('conectar sin copiar claves: cada usuario usa su propia IA', async () => {
  const cal = seen.ai; assert.equal((await as('ana', '/api/analyze', { text: 'un dron' })).j.source, 'demo'); assert.ok((await as('ana', '/api/analyze', { text: 'una casa de madera' })).s >= 400); assert.equal(seen.ai, cal); // sin PIN ni IA propia no gasta la del servidor
  assert.equal((await as('ana', '/api/ai')).j.active, null);
  const u = new URL((await as('ana', '/api/connect', { provider: 'openrouter', want: 'claude' })).j.url); assert.equal(u.searchParams.get('callback_url'), `http://localhost:${APP}/auth/callback`);
  assert.equal((await fetch(`${app}/auth/callback?code=c&state=falso`)).status, 400);
  assert.equal((await fetch(`${app}/auth/callback?code=c1&state=${u.searchParams.get('state')}`)).status, 200); assert.equal(seen.pkce.code, 'c1');
  const { createHash } = await import('node:crypto'); assert.equal(createHash('sha256').update(seen.pkce.code_verifier).digest('base64url'), u.searchParams.get('code_challenge'));
  assert.equal((await as('ana', '/api/ai')).j.active, 'openrouter'); assert.equal((await as('eva', '/api/ai')).j.active, null);
  const g = new URL((await as('ana', '/api/connect', { provider: 'chatgpt' })).j.url), q = g.searchParams; assert.equal(q.get('client_id'), 'dynamic_agent_client'); assert.equal(q.get('redirect_uri'), `http://127.0.0.1:${APP}/auth/callback`); seen.nonce = q.get('nonce');
  assert.equal((await fetch(`${app}/auth/callback?code=c2&client_id=oaiapp_1&state=${q.get('state')}`)).status, 200);
  const ai = (await as('ana', '/api/ai')).j; assert.equal(ai.active, 'chatgpt'); assert.equal(ai.providers.chatgpt.model, 'gpt-6.1-terra'); assert.ok(!/at1|rt1/.test(JSON.stringify(ai)));
  const a = await as('ana', '/api/analyze', { text: 'un dron', country: 'ES' }); assert.equal(a.j.title, 'ñandú'); const last = seen.plan.at(-1); assert.equal(last.auth, 'Bearer at2'); assert.equal(last.body.stream, true); assert.equal(last.body.store, false); assert.ok(!('max_output_tokens' in last.body));
  assert.equal(seen.tok.at(-1).grant_type, 'refresh_token');
  const tr = await as('ana', '/api/translate', { lang: 'en', title: 'Dron', summary: 's', eco: '', components: [{ name: 'Motor', role: 'Mueve', eco: '' }] }); assert.equal(tr.j.components[0].name, 'Engine');
  assert.equal(new URL((await as('ana', '/api/connect', { provider: 'chatgpt' })).j.url).searchParams.get('client_id'), 'oaiapp_1');
  assert.equal((await as('ana', '/api/campaigns', { name: 'x', goal: 3, currency: 'EUR', buyUrl: 'https://a.es/' })).s, 401); // publicar sigue pidiendo el PIN
  assert.equal((await as('ana', '/api/me', { do: 'delete', password: 'secreta-larga' })).s, 200); assert.equal((await as('visor', '/api/me')).j.name, null); assert.ok(!/at2/.test(readFileSync(join(dir, 'ai.json'), 'utf8')));
});
const publicar = (who, extra = {}, h) => as(who, '/api/projects', { name: 'Refugio', summary: 's', story: 'x', currency: 'EUR', solids: [{ shape: 'box', material: 'wood', size: [1, 1, 1] }], parts: [{ name: 'Madera', quantity: 1, cost: 10 }], ...extra }, h);
const form = (who, id, data) => fetch(`${app}/c/${id}/donate`, { method: 'POST', redirect: 'manual', headers: { ...(jar[who] && { cookie: jar[who] }) }, body: new URLSearchParams(data) }).then((r) => r.headers.get('location'));
const pausa = (ms) => new Promise((f) => setTimeout(f, ms));
test('apoyar proyectos: revisión, cantidad libre, aportación mensual, lista y vídeo', async () => {
  for (const n of ['autora', 'apoyo', 'jefa']) assert.equal((await as(n, '/api/me', { do: 'register', name: n, password: 'secreta-larga' })).s, 200); await as('jefa', '/api/check', {}, { 'x-pin': '1234' });
  assert.equal((await publicar('nadie')).s, 401);
  const { j: c } = await publicar('autora'); assert.equal(c.state, 'pending'); assert.ok(!('owner' in c));
  assert.equal((await fetch(`${app}/c/${c.id}`)).status, 404); assert.equal((await as('autora', '/api/campaigns/' + c.id, { do: 'ok' })).s, 400);
  assert.equal((await as('jefa', '/api/campaigns/' + c.id, { do: 'ok' })).s, 200); assert.equal((await fetch(`${app}/c/${c.id}`)).status, 200);
  assert.match(await form('', c.id, { amount: '0.5' }), /min=1/); assert.match(await form('', c.id, { amount: '5', freq: 'month' }), /^\/account/);
  await form('apoyo', c.id, { amount: '7,50', name: 'Pau <b>' }); assert.equal(seen.stripe.get('line_items[0][price_data][unit_amount]'), '750'); assert.equal(seen.stripe.get('metadata[name]'), 'Pau b');
  await form('apoyo', c.id, { amount: '5', freq: 'month', name: 'Pau' }); assert.equal(seen.stripe.get('line_items[0][price_data][recurring][interval]'), 'month');
  assert.equal(seen.stripe.get('subscription_data[metadata][campaign]'), c.id); await fetch(`${app}/c/${c.id}?session_id=cs_test_s`); await pausa(500); // la segunda cuota llega sin webhook
  const v = (await as('', '/api/campaigns/' + c.id)).j; assert.deepEqual(v.supporters.map((x) => [x.name, x.cents, x.monthly]), [['Pau', 1000, true]]); assert.ok(!/sub_1|in_1|"uid"/.test(JSON.stringify(v))); assert.equal(v.state, 'open'); assert.ok(v.missing > 0);
  const page = await (await fetch(`${app}/c/${c.id}`)).text(); assert.match(page, /Pau/); assert.match(page, /180/);
  assert.equal((await publicar('autora', { id: c.id })).s, 400); assert.equal((await as('apoyo', '/api/me', { do: 'delete', password: 'secreta-larga' })).s, 400);
  sessions.cs_test_f = { id: 'cs_test_f', payment_intent: 'pi_f', payment_status: 'paid', currency: 'eur', amount_total: 300, metadata: { campaign: c.id } }; await fetch(`${app}/c/${c.id}?session_id=cs_test_f`); await pausa(500);
  assert.equal((await as('', '/api/campaigns/' + c.id)).j.state, 'funded'); assert.ok(seen.ended.includes('sub_1')); // al llegar al objetivo no se cobra más
  const up = (who, data) => fetch(`${app}/api/campaigns/${c.id}/video`, { method: 'POST', headers: { cookie: jar[who], 'content-type': 'video/mp4' }, body: data }).then((r) => r.status), mp4 = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypisom'), Buffer.alloc(5000, 7)]);
  assert.equal(await up('apoyo', mp4), 404); assert.equal(await up('autora', Buffer.from('<html>no es un video</html>')), 400); assert.equal(await up('autora', mp4), 200);
  assert.equal((await fetch(`${app}/video/${c.id}`)).status, 404); await as('jefa', '/api/campaigns/' + c.id, { do: 'no', note: 'No se ve' }); assert.equal((await as('', '/api/campaigns/' + c.id)).j.state, 'funded');
  assert.equal(await up('autora', mp4), 200); await as('jefa', '/api/campaigns/' + c.id, { do: 'ok' }); assert.equal((await as('', '/api/campaigns/' + c.id)).j.state, 'done');
  const r = await fetch(`${app}/video/${c.id}`, { headers: { range: 'bytes=4-7' } }); assert.equal(r.status, 206); assert.equal(await r.text(), 'ftyp'); assert.equal(r.headers.get('content-range'), 'bytes 4-7/5012');
});
test('cancelar un proyecto devuelve cada aportación una sola vez', async () => {
  const { j: c } = await publicar('jefa'); assert.equal(c.state, 'open'); seen.refunds = [];
  sessions.cs_test_g = { id: 'cs_test_g', payment_intent: 'pi_g', payment_status: 'paid', currency: 'eur', amount_total: 200, metadata: { campaign: c.id, name: 'Pau' } }; await fetch(`${app}/c/${c.id}?session_id=cs_test_g`);
  assert.equal((await as('autora', '/api/campaigns/' + c.id, { do: 'refund' })).s, 404); await as('jefa', '/api/campaigns/' + c.id, { do: 'refund' }); await pausa(500);
  assert.equal((await as('', '/api/campaigns/' + c.id)).j.state, 'refunded'); assert.deepEqual(seen.refunds.map((x) => x[0]), ['pi_g']); assert.ok(seen.refunds[0][1]);
  await fetch(`${app}/c/${c.id}?session_id=cs_test_g`); await pausa(400); assert.equal(seen.refunds.length, 1);
  assert.doesNotMatch(await (await fetch(`${app}/projects`)).text(), new RegExp(c.id));
});
test('sin vídeo dentro del plazo se devuelve todo; en revisión, el plazo espera', async () => {
  const { Donations } = await import('../lib/donations.js'), key = process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_SECRET_KEY; const D = new Donations(join(dir, 'plazo.json')), day = 864e5, t0 = Date.now();
  const nuevo = () => D.create({ kind: 'project', listed: true, name: 'a', goalCents: 500, currency: 'EUR', parts: [], rules: 2, videoDays: 180 }).id;
  const a = nuevo(), b = nuevo(), m = nuevo(); for (const x of [a, b]) D.donate(x, 1000, { name: 'Pau' }); assert.equal(D.view(a).state, 'funded'); D.setVideo(b, { type: 'video/mp4' }, false);
  await D.tick(t0 + 179 * day); assert.equal(D.view(a).state, 'funded'); await D.tick(t0 + 181 * day); assert.equal(D.view(a).state, 'refunded'); assert.equal(D.view(b).state, 'review');
  D.donate(m, 200, { uid: 'u', name: 'Mar' }, true); await D.tick(t0 + 31 * day); assert.equal(D.view(m).gross, 400); await D.tick(t0 + 62 * day); assert.equal(D.view(m).state, 'funded'); await D.tick(t0 + 93 * day); assert.equal(D.view(m).gross, 600); assert.equal(D.view(m).supporters[0].monthly, false);
  if (key) process.env.STRIPE_SECRET_KEY = key;
});
test('a los 4 años: se devuelve, o cada persona decide si da más tiempo', async () => {
  const key = process.env.STRIPE_SECRET_KEY; delete process.env.STRIPE_SECRET_KEY; const { Donations } = await import('../lib/donations.js'), D = new Donations(join(dir, 'anos.json')), day = 864e5, t0 = Date.now(), end = t0 + 1461 * day + 1000;
  const nuevo = () => D.create({ kind: 'project', listed: true, name: 'a', goalCents: 5000, currency: 'EUR', parts: [], rules: 3, videoDays: 180 }).id, a = nuevo(), b = nuevo(), c = nuevo();
  D.donate(a, 1000, { name: 'Pau' }); D.donate(b, 1000, { uid: 'u1', name: 'Mar' }); D.donate(b, 700, { name: 'Pol' }); D.donate(b, 300, { name: 'Ona' });
  await D.tick(t0 + 1459 * day); assert.equal(D.view(a).state, 'open'); assert.equal(D.askMore(a, 1, 'x', 'http://x', 'es'), false);
  await D.tick(end); assert.equal(D.view(a).state, 'expired'); assert.equal(D.askMore(b, 2, 'Falta poco', 'http://x', 'es', end), true); assert.equal(D.view(b).state, 'asking'); assert.ok(!/key|origin/.test(JSON.stringify(D.view(b))));
  D.askMore(c, 1, 'x', 'http://x', 'es', end); assert.equal(D.view(c).state, 'open'); // sin aportaciones no hay a quién preguntar
  assert.equal(D.vote(b, { key: '' }, true), false); assert.equal(D.vote(b, { key: 'falsa' }, true), false); assert.equal(D.vote(b, { uid: 'u1' }, true), true); assert.equal(D.vote(b, { key: D.get(b).donations[1].key }, false), true);
  await D.tick(end + 5 * day); assert.equal(D.view(b).state, 'asking'); assert.equal(D.view(b).gross, 1300); // Pol lo recupera en el acto
  await D.tick(end + 31 * day); assert.equal(D.view(a).state, 'refunded'); const v = D.view(b); assert.equal(v.state, 'open'); assert.deepEqual(v.supporters.map((x) => x.name), ['Mar']); assert.ok(Date.parse(v.endsAt) > end + 729 * day);
  if (key) process.env.STRIPE_SECRET_KEY = key;
});
test('correo: aviso con enlace personal y sin inyección de cabeceras', async () => {
  const net = await import('node:net'); let got = ''; const srv = net.createServer((s) => { let data = false; s.write('220 hola\r\n'); s.on('data', (d) => { const x = String(d); got += x; if (data) { if (x.endsWith('.\r\n')) { data = false; s.write('250 ok\r\n'); } } else if (/^DATA/.test(x)) { data = true; s.write('354 -\r\n'); } else if (/^EHLO/.test(x)) s.write('250-a\r\n250 b\r\n'); else if (/^QUIT/.test(x)) s.end(); else s.write('250 ok\r\n'); }); s.on('error', () => {}); }); await new Promise((f) => srv.listen(4055, f));
  Object.assign(process.env, { SMTP_HOST: '127.0.0.1', SMTP_PORT: '4055', SMTP_TLS: '0', SMTP_FROM: 'Andoit <hola@a.es>' }); const { sendMail } = await import('../lib/mail.js');
  await sendMail('pau@b.es', 'Año\r\nBcc: x@y.z', 'Més temps ñ'); assert.match(got, /RCPT TO:<pau@b\.es>/); assert.doesNotMatch(got, /\nBcc:/); assert.ok(got.includes(Buffer.from('Més temps ñ').toString('base64')));
  await assert.rejects(sendMail('a@b.es>\r\nRCPT TO:<c@d.es', 'x', 'y')); srv.close(); for (const k of ['SMTP_HOST', 'SMTP_PORT', 'SMTP_TLS', 'SMTP_FROM']) delete process.env[k];
});
test('con Stripe: pide el correo solo al preguntar, y sin SMTP deja los enlaces para enviarlos', async () => {
  const old = { ...process.env }; Object.assign(process.env, { STRIPE_SECRET_KEY: 'sk', ORGANIZER_NAME: 'O', STRIPE_API: up }); const { Donations } = await import('../lib/donations.js'), D = new Donations(join(dir, 'avisos.json')), t0 = Date.now(), end = t0 + 1462 * 864e5;
  const id = D.create({ kind: 'project', listed: true, name: 'Casa', goalCents: 5000, currency: 'EUR', parts: [], rules: 3, videoDays: 180 }).id; sessions.cs_test_m = { id: 'cs_test_m', payment_intent: 'pi_m', customer_details: { email: 'pau@b.es' } };
  D.add(id, 'cs_test_m', 1000, { name: 'Pau', lang: 'ca' }, t0); await D.tick(end); D.askMore(id, 1, 'Hola', 'https://a.es', 'es', end); await D.tick(end);
  const l = D.untold(D.get(id)); assert.equal(l.length, 1); assert.match(l[0], /^pau@b\.es +https:\/\/a\.es\/c\/[a-f0-9]{12}\?lang=ca&k=[\w-]{24}$/); assert.ok(!/pau@/.test(JSON.stringify(D.view(id))));
  seen.refunds = []; await D.tick(end + 31 * 864e5); assert.equal(D.view(id).state, 'refunded'); assert.equal(seen.refunds[0][0], 'pi_m'); assert.ok(!/pau@/.test(readFileSync(join(dir, 'avisos.json'), 'utf8'))); process.env = old;
});
test('comunidad: comentarios, respuestas, avisos, grupos y mensajes', async () => {
  const card = {}; for (const n of ['gestora', 'dona', 'fan', 'lejos', 'oculta']) { assert.equal((await as(n, '/api/me', { do: 'register', name: n, password: 'secreta-larga' }, { 'x-ip': '9.9.9.9' })).s, 200); card[n] = (await as(n, '/api/me')).j; } await as('gestora', '/api/check', {}, { 'x-pin': '1234' });
  const { j: c } = await publicar('gestora', { parts: [{ name: 'Madera', quantity: 1, cost: 10 }, { name: 'Tornillos', quantity: 1, cost: 4 }] }), G = (who, d) => as(who, '/api/group', { id: c.id, ...d });
  const pay = async (id, n, who, extra = {}) => { sessions[id] = { id, payment_intent: 'pi_' + id, payment_status: 'paid', currency: 'eur', amount_total: n, metadata: { campaign: c.id, ...extra } }; await fetch(`${app}/c/${c.id}?session_id=${id}`); };
  await as('gestora', '/api/profile', { do: 'save', shown: 'Gestora Pública' }); assert.equal((await as('', '/api/campaigns/' + c.id)).j.ownerName, 'Gestora Pública'); await as('gestora', '/api/profile', { do: 'save', shown: 'gestora', dm: '1' });
  await form('dona', c.id, { amount: '3', name: 'dona', part: '1' }); const meta = Object.fromEntries(['uid', 'name', 'pub', 'part'].map((k) => [k, seen.stripe.get(`metadata[${k}]`)])); assert.equal(meta.pub, '1'); assert.equal(meta.part, '1'); await pay('cs_test_c1', 300, 'dona', meta);
  await form('oculta', c.id, { amount: '3', name: 'Seudónimo' }); assert.equal(seen.stripe.get('metadata[pub]'), null); await pay('cs_test_c2', 200, 'oculta', { uid: seen.stripe.get('metadata[uid]'), name: 'Seudónimo' });
  let v = (await as('', '/api/campaigns/' + c.id)).j; assert.deepEqual(v.parts[1].by, ['dona']); assert.ok(v.parts[1].got > 0 && v.parts[1].got < 400); assert.equal(v.supporters.find((x) => x.name === 'dona').pid, card.dona.pid); assert.ok(!v.supporters.find((x) => x.name === 'Seudónimo').pid); assert.ok(!/"uid"|"pub"/.test(JSON.stringify(v)));
  assert.equal((await G('nadie', { do: 'comment', text: 'x' })).s, 401); assert.equal((await G('fan', { do: 'follow' })).s, 200); assert.equal((await G('fan', { do: 'comment', text: 'x' })).s, 403);
  assert.equal((await G('dona', { do: 'comment', text: '¿Cuándo empezáis? <script>' })).s, 200); assert.equal((await as('gestora', '/api/me')).j.unread, 3); // dos aportaciones y un comentario
  const html = async (who, p) => (await fetch(app + p, { headers: { cookie: jar[who] || '' } })).text(); let page = await html('gestora', `/c/${c.id}`); assert.match(page, /¿Cuándo empezáis\? &#60;script&#62;/); const cid = /name="reply" value="([a-f0-9]{12})"/.exec(page)[1];
  await G('gestora', { do: 'comment', text: 'En enero', reply: cid }); assert.equal((await as('dona', '/api/me')).j.unread, 1); assert.match(await html('dona', '/notices?lang=es'), /gestora te ha respondido/); assert.equal((await as('dona', '/api/me')).j.unread, 0);
  await G('gestora', { do: 'comment', text: 'Novedad' }); assert.equal((await as('fan', '/api/me')).j.unread, 1); assert.equal((await G('fan', { do: 'erase', comment: cid })).s, 404); assert.equal((await G('dona', { do: 'erase', comment: cid })).s, 200); assert.doesNotMatch(await html('', `/c/${c.id}`), /Cuándo empezáis/);
  page = await html('fan', `/c/${c.id}/people`); for (const n of ['gestora', 'dona', 'fan']) assert.match(page, new RegExp('>' + n + '<')); assert.doesNotMatch(page, /oculta|Seudónimo|lejos/); assert.equal((await fetch(`${app}/c/${c.id}/people`, { redirect: 'manual' })).status, 303);
  const dm = (a, b, text = 'Hola') => as(a, '/api/dm', { to: card[b].pid, text }); assert.equal((await dm('lejos', 'dona')).s, 403); assert.equal((await dm('fan', 'oculta')).s, 403); assert.equal((await dm('fan', 'dona')).s, 200); assert.match(await html('dona', '/messages'), /Hola/); assert.equal((await fetch(app + '/messages/' + card.fan.pid, { redirect: 'manual' })).status, 303);
  await as('dona', '/api/profile', { do: 'block', pid: card.fan.pid, on: '1' }); assert.equal((await dm('fan', 'dona')).s, 403); assert.ok(!(await html('lejos', '/messages/' + card.dona.pid)).includes('Hola'));
  await pay('cs_test_c3', 1200, '', {}); assert.equal((await as('', '/api/campaigns/' + c.id)).j.state, 'funded'); for (const n of ['dona', 'oculta', 'fan', 'gestora']) assert.match(await html(n, '/notices?lang=es'), /¡Conseguido!/, n);
  assert.equal((await as('fan', '/api/profile', { do: 'photo', image: 'data:image/jpeg;base64,' + Buffer.from('<svg>').toString('base64') })).s, 400); const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]); const ph = await as('fan', '/api/profile', { do: 'photo', image: 'data:image/jpeg;base64,' + jpg.toString('base64') }); assert.equal(ph.s, 200); assert.equal((await fetch(app + ph.j.photo)).headers.get('content-type'), 'image/jpeg');
  await as('fan', '/api/profile', { do: 'save', shown: 'Fan <b>', bio: 'Hola' }); assert.equal((await as('fan', '/api/me')).j.name, 'Fan b'); assert.equal((await as('fan', '/api/profile', { do: 'password', old: 'mal', password: 'otra-secreta' })).s, 400); assert.equal((await as('fan', '/api/profile', { do: 'password', old: 'secreta-larga', password: 'otra-secreta' })).s, 200); assert.equal((await as('fan', '/api/me')).j.login, 'fan');
  assert.equal((await as('fan', '/api/me', { do: 'delete', password: 'otra-secreta' })).s, 200); assert.ok(!(await html('dona', `/c/${c.id}/people`)).includes('Fan b')); assert.equal((await fetch(app + ph.j.photo)).status, 404);
});
