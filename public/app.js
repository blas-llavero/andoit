import { Engine, Panel, Builder, mat, v3, hitBox } from './engine.js';
import { part } from './parts.js';
import { LIB } from './library.js';
import { Beach, SCENES } from './beach.js';
import { Music, TRACK_IDS } from './music.js';
import { keepDoc, menu, openDoc, seen } from './menu.js';
import { LANGS, has, parse, pickLang, setLang, t } from './i18n.js';

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter((k) => k != null)); return e; };
const store = { get(k) { try { return JSON.parse(localStorage.getItem('andoit.' + k) ?? localStorage.getItem('despiece.' + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem('andoit.' + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ } } };
// Con IA se proponen necesidades reales; sin IA, los cuatro proyectos de muestra.
const EXAMPLES = () => S.cfg.ai === 'demo' ? [['Dron con cámara', 'dron'], ['Robot autónomo', 'robot'], ['Riego automático', 'riego'], ['Lámpara de escritorio', 'lámpara']] : [['Refugio de emergencia'], ['Huerto para una familia'], ['Cocina solar'], ['Filtro de agua']];
const SONGS = { breeze: 'Brisa', sunset: 'Atardecer', marina: 'Marina' };
const music = new Music();
const all = () => S.hero ? [...S.items, S.hero] : S.items;

const S = { cfg: null, country: 'ES', text: '', project: null, items: [], hero: null, pending: 0, spin: store.get('spin') !== false, hold: false, sel: null, busy: false, msg: '', err: false, real: false, view: 'prompt', shift: false, accents: false, demo: '',
  lang: 'es', me: { name: null }, trans: false, set: { music: true, track: 'breeze', vol: .4, sea: .35, bg: 'beach', eco: true, ...store.get('settings') } };
const eng = new Engine($('cv')), gl = eng.gl;
const xr = { session: null, ar: false, ref: null, root: mat.id(), placed: 0, floor: -1.5, rays: [], drags: new Map() };
const money = (v, c) => new Intl.NumberFormat(S.lang, { style: 'currency', currency: c }).format(v);
const coin = (c) => new Intl.NumberFormat(S.lang, { style: 'currency', currency: c, maximumFractionDigits: 0 }).format(1);
const countryName = (c) => c === 'XX' ? '🌍' : new Intl.DisplayNames(S.lang, { type: 'region' }).of(c);
// Los errores del servidor llegan en castellano y se traducen aquí.
const tErr = (m) => m && has(m) ? t(m) : t('Algo ha fallado.');
const cur = () => S.cfg.countries[S.country].currency;

// ---------- Datos ----------
let web = null; // módulo que sustituye al servidor cuando no lo hay
const alone = () => web && !S.cfg.cloud; // sin servidor ni Supabase no hay cuentas ni recaudación
const pageUrl = (p) => web ? `community.html?p=/${p}&lang=${S.lang}` : `/${p}?lang=${S.lang}`;
async function api(path, data) {
  if (web) try { return await web.local(path, data); } catch (e) { throw Object.assign(new Error(tErr(e.message)), { status: e.status }); }
  const headers = { 'x-pin': store.get('pin') || '' };
  if (data) headers['content-type'] = 'application/json';
  const r = await fetch(path, { method: data ? 'POST' : 'GET', headers, body: data && JSON.stringify(data) }).catch(() => { throw new Error(t('No hay conexión con el servidor.')); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(tErr(j.error)), { status: r.status });
  return j;
}
const say = (msg, err = false) => { S.msg = msg; S.err = err; render(); };
let run = 0;
async function analyze() {
  const text = S.text.trim();
  if (S.busy) return;
  if (text.length < 3) return say(t('Escribe qué quieres construir.'), true);
  if (!canDesign() && !S.demo && !xr.session) { AI.err = false; await openAi(); AI.msg = t('Para crear tu proyecto, conecta una IA. Tu texto se conserva.'); return drawAi(); }
  S.busy = true; S.view = 'prompt'; say(t('Deduciendo los componentes…'));
  try {
    S.cfg = await api('/api/config'); // la IA puede haberse configurado desde otro dispositivo
    const p = await api('/api/analyze', { text, country: S.country, lang: S.lang, eco: S.set.eco, demo: S.demo, sample: S.home });
    S.busy = false; S.real = false;
    say(p.source === 'demo' ? t('Proyecto de ejemplo. Pulsa «Configurar IA» para crear el tuyo.') : '');
    S.text = text; setProject({ ...p, country: S.country }); localize();
  } catch (e) { S.busy = false; say(e.message, true); if (e.status === 401) askPin(); }
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => (x % 36).toString(36)).join('');
let cloud = 0;
function save() {
  const p = S.project; if (!p) return; p.id ||= newId(); store.set('project', p); note();
  if (!S.me.name || (sample() && !p.campaign)) return; clearTimeout(cloud); // con cuenta, también en el servidor; los ejemplos, solo si se publican
  cloud = setTimeout(() => api('/api/my/' + p.id, { project: p }).then(() => { const l = S.me.projects ||= []; if (!l.some((x) => x.id === p.id)) l.unshift({ id: p.id, title: p.title }); }).catch((e) => console.warn(e.message)), 1500);
}
// ---------- Textos del proyecto en el idioma elegido ----------
const texts = (p) => ({ title: p.title, summary: p.summary, eco: p.eco || '', components: p.components.map((c) => ({ name: c.name, role: c.role, eco: c.eco || '' })) });
function applyTexts(p, d, l) {
  p.title = d.title; p.summary = d.summary; p.eco = d.eco; p.components.forEach((c, i) => Object.assign(c, d.components[i])); p.shown = l;
  if (S.hero) { S.hero.c.name = p.title; S.hero.c.role = p.summary; } render(); save();
}
// Los ejemplos ya vienen traducidos: no hace falta IA.
async function demoTexts(p, l) {
  try {
    const get = async (x) => { const r = await fetch(new URL(`demo/${x}.txt`, import.meta.url)); if (!r.ok) throw new Error(x); return parse(await r.text()); };
    const [k, v] = await Promise.all([get('es'), get(l)]), m = new Map(k.map((x, i) => [x, v[i]])), o = p.tr.es || texts(p), T = (x) => { if (x && !m.has(x)) throw new Error(x); return x ? m.get(x) : ''; };
    p.tr[l] = { title: T(o.title), summary: T(o.summary), eco: '', components: o.components.map((c) => ({ name: T(c.name), role: T(c.role), eco: '' })) };
  } catch (e) { console.warn('Ejemplo sin traducir:', e.message); }
}
async function localize() {
  const p = S.project, l = S.lang, id = run; if (!p || S.trans) return; p.lang ||= 'es'; const now = p.shown || p.lang; if (now === l) return;
  p.tr ||= {}; if (p.source === 'demo' && !p.tr[l]) await demoTexts(p, l); if (id !== run || S.lang !== l) return S.lang !== l ? localize() : undefined;
  if (!p.tr[p.lang]) p.tr[p.lang] = texts(p); // el original siempre se conserva
  if (p.tr[l]) return applyTexts(p, p.tr[l], l);
  if (S.cfg.ai === 'demo') return;
  S.trans = true; render();
  try { const d = await api('/api/translate', { lang: l, ...p.tr[p.lang] }); p.tr[l] = d; if (id === run && S.lang === l) applyTexts(p, d, l); }
  catch (e) { if (id === run) say(e.message, true); if (e.status === 401) askPin(); }
  S.trans = false; render(); if (S.lang !== l) localize();
}
const pedestal = { solids: [{ shape: 'cylinder', material: 'ceramic', color: '#aab5ae', pos: [0, 2, 0], size: [100, 4, 100], rot: [0, 0, 0], copies: 1, step: [0, 0, 0] }], size: [1000, 40, 1000] };
function makeItem(c, labelSize, paint) {
  const it = { c, model: eng.fromBuilder(part(c)), pos: [0, -.3, -.6], home: null, spin: .4, s: 0.001, k: 1, moved: null };
  it.label = new Panel(eng, ...labelSize, 600, (g, _, w, h) => paint(g, w, h, it));
  return it;
}
function setModel(it, m) { eng.free(it.model); it.model = m; it.R = null; }
function setHero(solids) { // el tamaño real sale del propio diseño
  const m = eng.fromBuilder(part({ solids })); setModel(S.hero, m); S.hero.c.size = m.size.map((v) => v * 10); S.hero.done = true;
}
// Cola de diseños 3D: tres a la vez, y se descartan si cambias de proyecto.
const queue = []; let working = 0;
function enqueue(job, first) {
  queue[first ? 'unshift' : 'push'](job); S.pending++; pump();
}
async function pump() {
  if (working >= 3 || !queue.length) return; working++;
  const j = queue.shift();
  if (j.id === run) await j.go().catch((e) => { console.warn(e.message); if (e.status === 401) askPin(); });
  if (j.id === run) { S.pending = Math.max(0, S.pending - 1); render(); }
  working--; pump();
}
function designHero(first = true) {
  const h = S.hero, p = S.project, id = run; if (h.designing) return; h.designing = true; h.note = ''; h.failed = false;
  enqueue({ id, go: async () => {
    try { const { solids } = await api('/api/design', { kind: 'project', name: p.title, look: p.look || p.summary, components: p.components.map((c) => c.name) }); if (id === run) { p.heroSolids = solids; setHero(solids); save(); } }
    catch (e) { h.note = e.message; h.failed = true; throw e; } finally { h.designing = false; }
  } }, first); render();
}
function designPart(it, redo) {
  const c = it.c, id = run; if (it.designing) return; it.designing = true; it.note = '';
  enqueue({ id, go: async () => {
    try { const { solids } = await api('/api/design', { kind: 'part', name: c.name, look: c.look || c.role, material: c.material, size: c.size, project: S.project.title }); if (id === run) { c.solids = solids; c.model = null; setModel(it, eng.fromBuilder(part(c))); save(); } }
    catch (e) { it.note = e.message; throw e; } finally { it.designing = false; }
  } }, redo); render();
}
const canDesign = () => S.cfg.ai !== 'demo';
function setProject(p) {
  const id = ++run; queue.length = 0; S.pending = 0; S.finding = false;
  all().forEach((it) => { eng.free(it.model); it.label.destroy(); });
  // Proyectos de versiones anteriores: «frame» era siempre un dron.
  const old = p.v !== 2; if (old) for (const c of p.components) { if (c.shape === 'frame') c.shape = /dron|quad|uav/i.test(p.title + c.name) ? 'drone_frame' : 'custom'; c.material ||= /madera/i.test(c.name) ? 'wood' : 'plastic'; }
  S.project = p; S.sel = null; if (p.text && !S.text) { S.text = p.text; $('text').value = p.text; }
  S.items = p.components.map((c, i) => { const it = makeItem(c, [.3, .13], paintLabel); it.spin += (i % 3) * .12; return it; });
  const demo = p.hero && [{ shape: p.hero, size: [1, 1, 1] }][0];
  S.hero = Object.assign(makeItem({ ...pedestal, name: p.title, role: p.summary }, [.62, .17], paintHeroLabel), { hero: true, spin: -.5 });
  if (p.heroSolids) setHero(p.heroSolids);
  else if (demo) { const m = eng.fromBuilder(part(demo)); setModel(S.hero, m); S.hero.c.size = m.size.map((v) => v * 10); S.hero.done = true; }
  layout(); render(); save();
  if (old) say(t('Este proyecto es de una versión anterior. Pulsa «Crea tu proyecto» para rehacerlo.'));
  else if (!S.hero.done && canDesign()) designHero();
  S.items.forEach(async (it) => {
    const c = it.c;
    if (!c.price) await api('/api/price?' + new URLSearchParams({ q: c.shopQuery, country: p.country, est: c.estimate })).then((v) => { c.price = v; }).catch(() => {});
    if (id !== run) return;
    render(); save();
    if (c.model === undefined && !c.solids) c.model = S.cfg.models && c.modelQuery ? await api('/api/model?' + new URLSearchParams({ q: c.modelQuery })).catch(() => null) : null;
    if (id !== run) return;
    if (c.model) try {
      const r = await fetch(c.model.file); if (!r.ok) throw new Error('HTTP ' + r.status);
      const m = await eng.glb(await r.arrayBuffer());
      if (id !== run || !c.model) return eng.free(m);
      setModel(it, m);
    } catch (e) { console.warn('Se usa la pieza propia para', c.name, '-', e.message); c.model = null; }
    if (!c.model && c.shape === 'custom' && !c.solids && !old && canDesign()) designPart(it);
    render(); save();
  });
}
const lineCost = (c) => (c.price?.pack > 1 ? Math.ceil(c.quantity / c.price.pack) * c.price.packPrice : (c.price?.price ?? c.estimate) * c.quantity) + (c.price?.shipping || 0);
const total = () => S.items.reduce((s, i) => s + lineCost(i.c), 0);
const pcur = () => S.cfg.countries[S.project?.country || S.country].currency;
const priceNote = (c) => { const p = c.price; if (!p) return t('Buscando precio…'); if (!p.real) return t('Precio estimado. Compruébalo en la tienda.');
  if (p.ai) return t('Precio que la IA ha encontrado en {0}. Confírmalo en la tienda.', p.shop) + (p.pack > 1 ? ' ' + t('Paquete de {0}: {1}.', p.pack, money(p.packPrice, pcur())) : '');
  return t('Precio en {0}.', p.shop) + ' ' + (p.shipping > 0 ? t('Envío: {0}.', money(p.shipping, pcur())) : p.shipping === 0 ? t('Envío incluido.') : t('Envío aparte.')); };

// Pide a la IA que busque en la web el precio y el enlace de una pieza.
async function findPrice(it) {
  if (it.searching) return; const p = S.project; it.searching = true; it.note = ''; render();
  try { const v = await api('/api/webprice', { q: it.c.shopQuery, name: it.c.name, country: p.country }); it.c.price = v; }
  catch (e) { it.note = e.message; if (e.status === 401) askPin(); }
  it.searching = false; if (S.project === p) { render(); save(); }
}
async function findAll() {
  const todo = S.items.filter((i) => !i.c.price?.real && !i.searching); if (S.finding || !todo.length) return;
  S.finding = true; const p = S.project; let done = 0, ok = 0; const n = todo.length;
  const tell = () => S.project === p && say(t('Buscando precios reales… {0} de {1}', done, n)); tell();
  const next = async () => { while (todo.length && S.project === p) { const it = todo.shift(); await findPrice(it); done++; if (it.c.price?.real) ok++; tell(); } };
  await Promise.all([next(), next()]); S.finding = false;
  if (S.project === p) say(ok === n ? t('Precios actualizados.') : t('He encontrado {0} de {1} precios. El resto son estimaciones.', ok, n));
}
async function fund(it) {
  if (it.busy) return; it.busy = true; it.note = t('Creando la campaña…'); render();
  try {
    it.c.campaign = await api('/api/campaigns', { name: it.c.quantity > 1 ? `${it.c.name} × ${it.c.quantity}` : it.c.name, project: S.project.title, goal: Math.round(lineCost(it.c) * 100) / 100, currency: pcur(), buyUrl: it.c.price.url });
    it.note = ''; save();
  } catch (e) { it.note = e.message; if (e.status === 401) askPin(); }
  it.busy = false; render();
}
// Imagen de la maqueta para la página pública y para compartir.
function snapshot() {
  const W = 1600, H = 1000, f = gl.createFramebuffer(), tex = gl.createTexture(), z = gl.createRenderbuffer(), m = S.hero.model;
  gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindRenderbuffer(gl.RENDERBUFFER, z); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H);
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
  gl.viewport(0, 0, W, H); gl.clearColor(.875, .894, .87, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const M = mat.mul(mat.mul(mat.trs([0, 0, -1.95], 0, .28, 1 / m.max), mat.trs([0, 0, 0], -.5)), mat.trs(v3.mul(m.center, -1)));
  eng.begin(mat.persp(.62, W / H, .05, 50), [0, 0, 0]); eng.drawModel(m, M); eng.drawModel(m, M, 0, true);
  const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); gl.deleteTexture(tex); gl.deleteRenderbuffer(z);
  const a = el('canvas', { width: W, height: H }), g = a.getContext('2d'), id = g.createImageData(W, H); for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); g.putImageData(id, 0, 0);
  const b = el('canvas', { width: 800, height: 500 }); const h = b.getContext('2d'); h.imageSmoothingQuality = 'high'; h.drawImage(a, 0, 0, 800, 500); return b.toDataURL('image/jpeg', .84);
}
async function publish(story, unlist) {
  const p = S.project, h = S.hero; if (h.busy) return; h.busy = true; h.ok = false; h.note = t('Creando la campaña…'); render(); drawPub();
  try {
    const v = await api('/api/projects', unlist ? { id: p.campaign.id, unlist: true } : { id: p.campaign?.id, name: p.title, summary: p.summary, story: story ?? p.story ?? '', eco: p.eco, currency: pcur(), image: h.done ? snapshot() : '',
      solids: p.heroSolids || (LIB[p.hero] ? LIB[p.hero]() : []), parts: S.items.map(({ c }) => ({ name: c.name, quantity: c.quantity, cost: lineCost(c), url: c.price?.url })) });
    if (unlist) p.campaign = null; else { p.campaign = { ...v, url: v.url || p.campaign?.url }; p.story = story ?? p.story ?? ''; } h.note = v.state === 'pending' && !unlist ? t('Publicado. Se verá en la lista cuando se revise.') : unlist ? '' : t('Publicado. Ya se ve en la lista de proyectos.'); h.ok = true; save();
  } catch (e) { h.note = e.message; if (e.status === 401 && !xr.session) { $('pubdlg').close(); if (S.me.name) askPin(); else { meErr = true; meMsg = t('Inicia sesión para publicar un proyecto.'); drawMe(); $('medlg').showModal(); } } }
  h.busy = false; render(); drawPub(); $('pubmsg').scrollIntoView({ block: 'nearest' });
}
let polled = 0;
setInterval(async () => {
  if (S.sel?.hero && S.project.campaign && !(document.hidden && !xr.session)) { if (web && Date.now() - polled < 30000) return; polled = Date.now(); const p = S.project; try { p.campaign = { ...p.campaign, ...await api('/api/campaigns/' + p.campaign.id), solids: undefined }; render(); save(); } catch (e) { if (e.status === 404) { p.campaign = null; render(); save(); } } return; }
  const it = S.sel, c = it?.c.campaign;
  if (!c || c.done || document.hidden && !xr.session) return;
  try { it.c.campaign = await api('/api/campaigns/' + c.id); render(); save(); }
  catch (e) { if (e.status === 404) { it.c.campaign = null; render(); save(); } }
}, 5000);

// Abre un enlace en el navegador. Desde el visor hay que salir antes de la sesión inmersiva.
function openLink(url, label) {
  if (!/^https?:/.test(url)) return;
  const w = window.open(url, '_blank');
  if (w) try { w.opener = null; } catch { /* otra ventana */ }
  const bar = $('linkbar');
  bar.replaceChildren(el('p', { className: 'small', textContent: t('Si no se ha abierto sola, ábrela desde aquí:') }), el('a', { className: 'btn', href: url, target: '_blank', rel: 'noopener noreferrer', textContent: label }));
  bar.hidden = !!w && !xr.session;
  if (xr.session) xr.session.end();
}
const buy = (it) => openLink(it.c.price?.url, `${it.c.name} · ${it.c.price?.shop}`);
function askPin() {
  if (xr.session) return;
  const i = el('input', { type: 'password', autocomplete: 'off', id: 'pin' });
  const f = el('form', {}, el('label', { htmlFor: 'pin', textContent: t('PIN de acceso') }), i, el('div', { className: 'row' }, el('button', { textContent: t('Entrar') })));
  f.onsubmit = async (e) => { e.preventDefault(); store.set('pin', i.value); try { await api('/api/check', {}); S.cfg = await api('/api/config'); if (S.me.name) { S.me = await api('/api/me'); drawMe(); } $('linkbar').hidden = true; say(t('Acceso correcto.')); } catch (x) { say(x.message, true); } };
  $('linkbar').replaceChildren(f); $('linkbar').hidden = false;
}

// ---------- Colocación ----------
function layout() {
  const n = S.items.length, asp = $('stage').clientWidth / $('stage').clientHeight, inXR = !!xr.session || look.on;
  if (!n) return;
  const cols = inXR ? Math.min(5, n) : Math.max(2, Math.min(5, Math.round(Math.sqrt(n * Math.max(.6, asp - .5)) * 1.02))), rows = Math.ceil(n / cols);
  const wide = asp > 1.05, side = Math.max(.8, Math.min(1.25, rows * .3)); // en pantalla: proyecto a la izquierda, o arriba si es estrecha
  const W = cols * .4 + (wide ? side + .2 : 0), H = rows * .43 + (wide ? 0 : side + .15);
  S.items.forEach((it, i) => {
    const r = Math.floor(i / cols), inRow = Math.min(cols, n - r * cols), c = i % cols - (inRow - 1) / 2, R = 1.45, a = c * .27 + .24;
    it.home = inXR ? [Math.sin(a) * R, (rows < 3 ? .3 : .57) - r * .37, -Math.cos(a) * R]
      : [c * .4 + (wide ? (side + .2) / 2 : 0), H / 2 - .18 - r * .43 - (wide ? 0 : side + .15), -1.4];
    it.moved = it.R = null;
  });
  Object.assign(S.hero, { moved: null, R: null, side: inXR ? .82 : side * .92, home: inXR ? [Math.sin(-.74) * 1.7, .12, -Math.cos(-.74) * 1.7] : wide ? [-W / 2 + side / 2, .06, -1.4] : [0, H / 2 - side / 2 + .04, -1.4] });
  // Distancia de cámara en pantalla para que quepa todo.
  cam.fit = Math.max((H + .1) / 2 / Math.tan(cam.fov / 2), (W + .1) / 2 / (Math.tan(cam.fov / 2) * asp)) - 1.4;
}
const resetPose = (it) => { it.moved = it.R = null; it.k = 1; };
const turn = (it, axis, a) => { it.R = mat.mul(mat.axis(axis, a), it.R || mat.rot(it.M0)); };
const zoom = (it, f) => { it.k = Math.max(.15, Math.min(xr.session ? 12 : 4, it.k * f)); };
function select(it) {
  if (it?.hero && it.failed && !it.done && canDesign()) designHero();
  const old = S.sel;
  if (old && old !== it && !old.hero) { if (!old.moved) Object.assign(old, old.back); old.back = null; } // si la moviste mientras estaba abierta, se queda donde la dejaste
  S.sel = it;
  if (it) { it.note = ''; if (!it.hero && old !== it) { it.back = { moved: it.moved, R: it.R, k: it.k }; resetPose(it); } }
  cam.yaw = cam.pitch = 0; render();
}
const SELPOS = [-.2, .11, -.8];
const toggleSpin = () => { S.spin = !S.spin; store.set('spin', S.spin); render(); };
function step(dt) {
  const e = 1 - Math.exp(-dt * 7);
  for (const it of all()) {
    const on = S.sel === it, inXR = !!xr.session || look.on, big = it.hero && it.realSize && !!xr.session;
    const goal = on && look.on ? look.front : on && !inXR ? [0, .02, it.hero ? -1.4 : -1.1] : it.moved || (big ? [0, xr.floor + it.c.size[1] / 2000 * it.k, -it.c.size[2] / 2000 * it.k - 1.3] : on && !it.hero ? SELPOS : it.home);
    const base = it.realSize || (S.real && !it.hero) ? Math.max(...it.c.size) / 1000 : it.hero ? on && !xr.session ? .72 : it.side : on ? xr.session ? .3 : .42 : .22;
    let s = base * it.k; if (S.sel && !on && !it.drag && !(S.sel.hero && xr.session)) s *= xr.session ? .45 : .001;
    if (inXR && !it.hero && !on && S.hero?.realSize && !it.drag) s = .001; // a tamaño real, las piezas sueltas estorban
    if (!it.drag) it.pos = v3.lerp(it.pos, goal, e);
    it.s += (s - it.s) * (it.drag ? 1 - Math.exp(-dt * 30) : e);
    // Todo gira solo, salvo lo que tienes cogido, lo que está a tamaño real y las piezas que has colocado tú.
    if (S.spin && !it.drag && !big && !(on && S.hold) && (on || it.hero || !it.moved)) {
      const da = dt * (it.hero ? .3 : on ? .6 : .45); if (it.R) it.R = mat.mul(mat.axis([0, 1, 0], da), it.R); else it.spin += da;
    }
    const m = it.model, flat = !it.hero && m.size[1] < m.max * .45, k = it.s / m.max;
    const yaw = inXR && !big ? Math.atan2(-it.pos[0], -it.pos[2]) : 0;
    it.M0 = it.R ? mat.mul(mat.trs(it.pos, 0, 0, k), it.R) : mat.mul(mat.trs(it.pos, yaw, big ? 0 : flat ? .75 : .22, k), mat.trs([0, 0, 0], big ? 0 : it.spin));
    it.M = mat.mul(it.M0, mat.trs(v3.mul(m.center, -1)));
    it.half = m.size.map((v) => Math.max(v / 2, .03 / k));
    // La etiqueta queda bajo la pieza, mirando al usuario.
    it.label.visible = !S.sel && !(S.hero?.realSize && inXR) && (inXR || innerWidth > 760);
    it.label.M = mat.trs(v3.add(it.pos, [0, it.hero ? -it.s * (m.size[1] * .5 + Math.max(m.size[0], m.size[2]) * .16) / m.max - .13 : -.19, it.hero ? it.s * .25 : .02]), yaw, -.12);
  }
}

// ---------- Paneles dentro del visor ----------
const INK = '#1b2a29', PAPER = '#f3f4ef', SOFT = '#566562', HOT = '#c8401d', GREEN = '#0e6b53';
const font = (g, px, w = 500) => { g.font = `${w} ${px}px system-ui,"Segoe UI",Roboto,sans-serif`; };
const rr = (g, x, y, w, h, r, fill, stroke) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = 3; g.stroke(); } };
// Corta por palabras; en chino, por caracteres.
function wrap(g, text, x, y, w, lh, max = 9) {
  let line = '', n = 0;
  for (const word of String(text).split(/(?<=\s)|(?<=[\u3000-\u9fff\uff00-\uffef])/)) {
    if (g.measureText((line + word).trimEnd()).width > w && line) {
      if (n === max - 1) { line = line.trimEnd(); while (line && g.measureText(line + '…').width > w) line = line.slice(0, -1); g.fillText(line + '…', x, y); return y + lh; }
      g.fillText(line.trimEnd(), x, y); y += lh; n++; line = word;
    } else line += word;
  }
  line = line.trimEnd(); if (line) { while (g.measureText(line).width > w) line = line.slice(0, -1); g.fillText(line, x, y); y += lh; }
  return y;
}
const fitText = (g, text, x, y, w, px, weight) => { font(g, px, weight); while (px > 12 && g.measureText(text).width > w) font(g, --px, weight); g.fillText(text, x, y); };
function btn(g, p, id, label, x, y, w, h, fn, kind = 'alt', size = 30) {
  const hot = p.hover === id, fills = { alt: hot ? '#d9e0d8' : '#fff', ink: hot ? '#3a5552' : INK, hot: hot ? '#a93315' : HOT };
  rr(g, x, y, w, h, 16, fills[kind], kind === 'alt' ? '#cbd2cb' : null);
  g.fillStyle = kind === 'alt' ? INK : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  fitText(g, label, x + w / 2, y + h / 2 + 1, w - 20, size, 650); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (fn) p.buttons.push({ id, x, y, w, h, fn });
}
function paintLabel(g, w, h, it) {
  rr(g, 2, 2, w - 4, h - 4, 34, it.hot ? '#fff' : PAPER, it.hot ? HOT : null);
  g.textAlign = 'center'; g.fillStyle = INK; font(g, 40, 700);
  const two = g.measureText(it.c.name).width > w - 50; wrap(g, it.c.name, w / 2, two ? 66 : 100, w - 50, 46, 2);
  font(g, 40, 500); g.fillStyle = SOFT;
  const q = it.c.quantity > 1 ? `${it.c.quantity} × ` : '';
  fitText(g, it.designing ? t('Diseñando el modelo…') : it.c.price ? (it.c.price.real ? '' : '≈ ') + q + money(it.c.price.price, pcur()) : t('Buscando precio…'), w / 2, two ? 184 : 172, w - 40, 40, 500); g.textAlign = 'left';
}
const heroState = (it) => t(it.designing ? 'Diseñando cómo quedará. Aparecerá aquí solo.' : it.done ? 'Proyecto terminado' : it.failed ? 'No se ha podido diseñar. Pulsa aquí.' : 'Configura una IA para ver el resultado');
function paintHeroLabel(g, w, h, it) {
  rr(g, 2, 2, w - 4, h - 4, 34, it.hot ? '#fff' : INK, it.hot ? HOT : null);
  g.textAlign = 'center'; g.fillStyle = it.hot ? INK : '#fff'; font(g, 32, 700); wrap(g, it.c.name, w / 2, 66, w - 50, 38, 1);
  fitText(g, heroState(it), w / 2, 116, w - 40, 26, 500); g.textAlign = 'left';
}
const aiLabel = () => S.cfg.ai === 'demo' ? t('Configurar IA') : S.cfg.ai === 'custom' ? 'IA' : 'IA: ' + S.cfg.aiName;
const LATIN = ['1234567890', 'qwertyuiop', 'asdfghjklñ', 'zxcvbnm,.-'];
const KEYS = { ru: ['1234567890', 'йцукенгшщзх', 'фывапролджэ', 'ячсмитьбюъё'], ar: ['1234567890', 'ضصثقفغعهخحج', 'شسيبلاتنمكط', 'ئءؤرىةوزظذد'] };
const ACCENTS = ['áéíóúàèìòù', 'âêîôûäëïöü', 'ãõçñ·¿?¡!:', "()/+=€$%'\""];
const setText = (v) => { S.text = v.slice(0, 2000); S.demo = ''; $('text').value = S.text; };
const type = (k) => { setText(S.text + k); S.shift = false; render(); };
const show = (view) => { S.view = view; render(); };
const cycle = (list, now) => list[(list.indexOf(now) + 1) % list.length];
function paintConsole(g, p, w, h) {
  rr(g, 2, 2, w - 4, h - 4, 40, PAPER); g.direction = document.documentElement.dir || 'ltr'; g.textAlign = 'left';
  if (S.view === 'settings') return paintSettings(g, p, w, h);
  const kb = S.view === 'keyboard';
  // Caja de texto
  rr(g, 40, 36, w - 80, kb ? 100 : 128, 18, p.hover === 'text' ? '#fff' : '#fbfcfa', p.hover === 'text' ? GREEN : '#b9c2b9');
  p.buttons.push({ id: 'text', x: 40, y: 36, w: w - 80, h: kb ? 100 : 128, fn: editText });
  g.fillStyle = S.text ? INK : SOFT; font(g, 34, 500);
  let shown = S.text; const maxW = (w - 140) * (kb ? 1 : 1.9);
  while (g.measureText(shown).width > maxW) shown = shown.slice(1);
  wrap(g, (S.text ? shown : t('¿Qué quieres construir?') + ' ' + t('Pulsa aquí para escribir')) + (kb ? '|' : ''), 66, kb ? 98 : 88, w - 130, 44, 2);
  if (kb) {
    const rows = S.accents ? ACCENTS : KEYS[S.lang] || LATIN, kh = 74;
    rows.forEach((row, r) => { const n = [...row].length, kw = (w - 80 - (n - 1) * 10) / n; [...row].forEach((k, i) => { const ch = S.shift ? k.toUpperCase() : k; btn(g, p, 'k' + r + i, ch, 40 + i * (kw + 10), 152 + r * (kh + 10), kw, kh, () => type(ch), 'alt', 34); }); });
    const y = 152 + 4 * (kh + 10);
    btn(g, p, 'shift', '⇧', 40, y, 90, kh, () => { S.shift = !S.shift; render(); }, S.shift ? 'ink' : 'alt', 34);
    btn(g, p, 'acc', S.accents ? 'abc' : 'áç?', 140, y, 110, kh, () => { S.accents = !S.accents; render(); }, 'alt', 30);
    btn(g, p, 'space', t('Espacio'), 260, y, 270, kh, () => type(' '), 'alt', 28);
    btn(g, p, 'del', '⌫', 540, y, 130, kh, () => { setText(S.text.slice(0, -1)); render(); }, 'alt', 34);
    btn(g, p, 'back', t('Cerrar'), 680, y, 190, kh, () => show('prompt'), 'alt', 28);
    btn(g, p, 'go', t('Crea tu proyecto'), 880, y, w - 920, kh, analyze, 'hot', 28);
    return;
  }
  const bw = (w - 80 - 42) / 4, pr = S.project;
  EXAMPLES().forEach(([k, d], i) => { btn(g, p, 'e' + i, t(k), 40 + i * (bw + 14), 186, bw, 58, () => example(k, d), 'alt', 23); });
  if (sample()) btn(g, p, 'home', document.documentElement.dir === 'rtl' ? '→' : '←', 40, 266, 84, 84, S.busy ? null : goBack, 'alt', 36);
  btn(g, p, 'go', S.busy ? t('Pensando…') : t('Crea tu proyecto'), sample() ? 138 : 40, 266, sample() ? 282 : 380, 84, S.busy ? null : analyze, 'hot', 32);
  btn(g, p, 'kb', t('Teclado de la app'), 434, 266, 250, 84, () => show('keyboard'), 'alt', 26);
  btn(g, p, 'set', t('Ajustes'), 698, 266, pr && !alone() ? 180 : w - 738, 84, () => show('settings'), 'alt', 26);
  if (pr && !alone()) btn(g, p, 'fundp', t('Financiar el proyecto'), 892, 266, w - 932, 84, () => select(S.hero), 'ink', 26);
  g.fillStyle = S.err ? HOT : INK; font(g, 30, S.msg && S.err ? 650 : 600);
  const status = S.msg || (S.trans ? t('Traduciendo los componentes…') : '') || (S.pending ? t('Diseñando los modelos 3D… quedan {0}', S.pending) : '');
  if (status) wrap(g, status, 44, 400, w - 88, 38, 2);
  else if (pr) { wrap(g, pr.title, 44, 400, w - 460, 38, 2); g.textAlign = 'right'; fitText(g, t('Total') + ' ' + money(total(), pcur()), w - 44, 404, 380, 40, 780); g.textAlign = 'left'; }
  if (pr) btn(g, p, 'real', S.real ? t('Tamaño cómodo') : t('Tamaño real'), 40, 464, 212, 76, () => { S.real = !S.real; render(); }, 'alt', 26);
  if (pr && S.cfg.webPrices) btn(g, p, 'find', S.finding ? t('Buscando…') : t('Precios con IA'), 718, 464, 212, 76, S.finding ? null : findAll, 'alt', 26);
  if (pr) btn(g, p, 'spin', S.spin ? t('Parar giro') : t('Activar giro'), 492, 464, 212, 76, toggleSpin, 'alt', 26);
  btn(g, p, 'place', t('Recolocar'), pr ? 266 : 40, 464, 212, 76, () => { xr.placed = 5; layout(); }, 'alt', 26);
  btn(g, p, 'exit', t('Salir'), 944, 464, 216, 76, () => xr.session.end(), 'alt', 26);
}
// Al abrir un ejemplo se recuerda lo que había antes, para poder volver con el botón o con Atrás.
const sample = () => !!S.project && (S.project.sample || S.project.source === 'demo');
let before = null, nav = history.state;
const push = (o) => { nav = o; history.pushState(o, ''); };
async function example(k, d) {
  if (S.busy) return; const p = S.project, was = sample() ? before : p && { p, text: S.text };
  S.text = t(k); $('text').value = S.text; S.demo = d || ''; await analyze();
  if (S.project === p || !S.project) return; if (d) S.project.ex = d; before = was || null; store.set('before', before); S.project.sample = true; store.set('project', S.project); note(); if (!nav && !xr.session && !S.home) push({ sample: true }); render();
}
const goBack = () => { if (S.home || (web && !before && !xr.session)) return leaveHome(); if (nav?.sample && !xr.session) history.back(); else leaveSample(); };
// Si el ejemplo se abrió desde la portada, volver lleva allí y se recupera el proyecto que hubiera.
function leaveHome() { if (S.busy) return; store.set('project', before?.p || null); store.set('before', null); location.href = '../'; }
function leaveSample() {
  if (S.busy || !sample()) return; const b = before; before = null; store.set('before', null); S.msg = ''; S.err = false; S.demo = ''; S.text = b?.text || ''; $('text').value = S.text;
  if (b) { setProject(b.p); localize(); return; }
  run++; queue.length = 0; S.pending = 0; S.finding = false; all().forEach((it) => { eng.free(it.model); it.label.destroy(); }); S.project = S.hero = S.sel = null; S.items = []; store.set('project', null); render();
}
// ---------- Ajustes ----------
const songName = (x) => SONGS[x] ? t(SONGS[x]) : x.replace(/\.\w+$/, '');
const songs = () => [...TRACK_IDS, ...S.cfg.songs], grounds = () => [...Object.keys(SCENES), ...(S.cfg.photo ? ['photo'] : []), 'none'];
const GROUND = { beach: 'Playa mediterránea', cove: 'Cala turquesa', sunset: 'Puesta de sol', white: 'Pueblo blanco', colors: 'Pueblo de colores', night: 'Noche de luna', photo: 'Tu foto 360°', none: 'Sin fondo' };
const pct = (v) => Math.round(v * 100) + ' %', step10 = (v, d) => Math.max(0, Math.min(1, Math.round((v + d) * 10) / 10));
function setOpt(k, v) { S.set[k] = v; store.set('settings', S.set); applySound(); render(); drawSettings(); }
function applySound() {
  const o = S.set, id = songs().includes(o.track) ? o.track : 'breeze';
  music.set({ on: o.music, id: SONGS[id] ? id : 'music/' + encodeURIComponent(id), vol: o.vol * o.vol, sea: xr.session && !xr.ar && o.bg !== 'none' ? o.sea * .5 : 0 });
}
async function changeLang(l) { if (!LANGS[l]) return; S.lang = l; store.set('lang', l); await setLang(l).catch(() => {}); S.msg = ''; staticTexts(); render(); drawSettings(); drawMe(); if ($('aidlg').open) drawAi(); localize(); }
function paintSettings(g, p, w, h) {
  const o = S.set, cw = (w - 94) / 2, on = (v) => t(v ? 'Activado' : 'Desactivado'), cs = Object.keys(S.cfg.countries);
  const row = (i, id, label, value, fn) => btn(g, p, id, `${label}: ${value}`, 40 + (i % 2) * (cw + 14), 36 + Math.floor(i / 2) * 82, cw, 72, fn, 'alt', 28);
  const level = (i, id, label, key) => { const x = 40 + (i % 2) * (cw + 14), y = 36 + Math.floor(i / 2) * 82; btn(g, p, id + '-', '−', x, y, 72, 72, () => setOpt(key, step10(o[key], -.1)), 'alt', 40); btn(g, p, id + '+', '+', x + cw - 72, y, 72, 72, () => setOpt(key, step10(o[key], .1)), 'alt', 40); g.fillStyle = INK; g.textAlign = 'center'; fitText(g, `${label}: ${pct(o[key])}`, x + cw / 2, y + 46, cw - 170, 28, 650); g.textAlign = 'left'; };
  row(0, 'lang', t('Idioma'), LANGS[S.lang], () => changeLang(cycle(Object.keys(LANGS), S.lang)));
  row(1, 'cc', t('País de compra'), `${countryName(S.country)} (${coin(cur())})`, () => setCountry(cycle(cs, S.country)));
  row(2, 'mus', t('Música'), on(o.music), () => setOpt('music', !o.music)); row(3, 'song', '♪', songName(songs().includes(o.track) ? o.track : 'breeze'), () => setOpt('track', cycle(songs(), o.track)));
  level(4, 'vol', t('Volumen'), 'vol'); level(5, 'sea', t('Sonido del mar'), 'sea');
  row(6, 'bg', t('Fondo en realidad virtual'), t(GROUND[o.bg] || GROUND.beach), () => setOpt('bg', cycle(grounds(), o.bg))); row(7, 'eco', t('Priorizar materiales ecológicos'), on(o.eco), () => setOpt('eco', !o.eco));
  btn(g, p, 'ai', aiLabel(), 40, 36 + 4 * 82, cw, 72, () => { S.openAi = true; xr.session.end(); }, S.cfg.ai === 'demo' ? 'ink' : 'alt', 28);
  btn(g, p, 'spin', S.spin ? t('Parar giro') : t('Activar giro'), 54 + cw, 36 + 4 * 82, cw, 72, toggleSpin, 'alt', 28);
  btn(g, p, 'back', t('Cerrar'), 40, 36 + 5 * 82 + 10, w - 80, 76, () => show('prompt'), 'hot', 30);
}
function paintDetail(g, p, w, h) {
  rr(g, 2, 2, w - 4, h - 4, 40, PAPER); g.direction = document.documentElement.dir || 'ltr'; g.textAlign = 'left';
  const it = S.sel; if (!it) return; const c = it.c, W = w - 88; if (it.hero) return paintHero(g, p, w, h, it);
  g.fillStyle = INK; font(g, 42, 760); let y = wrap(g, c.name, 44, 84, W - 90, 48, 2);
  btn(g, p, 'x', '×', w - 116, 32, 76, 76, () => select(null), 'alt', 46);
  g.fillStyle = SOFT; font(g, 28, 500); y = wrap(g, c.role, 44, y + 6, W, 36, 3);
  g.fillStyle = INK; font(g, 60, 780); y += 50;
  const pt = (c.price && !c.price.real ? '≈ ' : '') + money(c.price?.price ?? c.estimate, pcur()); g.fillText(pt, 44, y);
  if (c.quantity > 1) { const x = 60 + g.measureText(pt).width; fitText(g, t('Por unidad. Necesitas {0}.', c.quantity), x, y, w - 44 - x, 28, 600); }
  g.fillStyle = SOFT; font(g, 26, 500); y = wrap(g, priceNote(c), 44, y + 42, W, 34, 2);
  g.fillText(`${c.size.map((v) => Math.round(v * 10) / 10).join(' × ')} mm`, 44, y); y += 28;
  const hw = (W - 20) / 2;
  btn(g, p, 'minus', t('Reducir'), 44, y, hw, 70, () => zoom(it, 1 / 1.3), 'alt', 28);
  btn(g, p, 'plus', t('Ampliar'), 64 + hw, y, hw, 70, () => zoom(it, 1.3), 'alt', 28); y += 80;
  btn(g, p, 'turn', t('Girar'), 44, y, hw, 70, () => turn(it, [0, 1, 0], Math.PI / 4), 'alt', 28);
  btn(g, p, 'reset', t('Restablecer'), 64 + hw, y, hw, 70, () => resetPose(it), 'alt', 28); y += 80;
  if (canDesign()) btn(g, p, 'redo', it.designing ? t('Diseñando el modelo…') : t('Rehacer modelo 3D'), 64 + hw, y, hw, 70, it.designing ? null : () => designPart(it, true), 'alt', 26);
  btn(g, p, 'rs', it.realSize ? t('Tamaño cómodo') : t('Tamaño real'), 44, y, canDesign() ? hw : W, 70, () => { it.realSize = !it.realSize; it.k = 1; render(); }, 'alt', 28); y += 80;
  if (!c.price?.real && S.cfg.webPrices) { btn(g, p, 'find', it.searching ? t('Buscando…') : t('Buscar precio real con IA'), 44, y, W, 70, it.searching ? null : () => findPrice(it), 'alt', 28); y += 80; }
  if (c.price) btn(g, p, 'buy', t(c.price.real ? 'Comprar en {0}' : 'Buscar en {0}', c.price.shop), 44, y, W, 84, () => buy(it), 'ink', 32); y += 104;
  const k = c.campaign;
  if (!k && web) { /* sin servidor no se recauda */ } else if (!k) { btn(g, p, 'fund', t('Pedir microdonaciones de {0}', coin(pcur())), 44, y, W, 84, c.price && !it.busy ? () => fund(it) : null, 'hot', 30); y += 120; }
  else {
    rr(g, 44, y, W, 24, 12, '#d6dcd5'); rr(g, 44, y, Math.max(24, W * Math.min(1, k.net / k.goalCents)), 24, 12, GREEN);
    g.fillStyle = INK; font(g, 28, 650); y += 60;
    fitText(g, k.done ? t('Conseguido: ya se puede comprar.') : raised(k), 44, y, W, 28, 650); y += 22;
    btn(g, p, 'camp', t('Abrir la campaña'), 44, y, W, 76, () => openLink(k.url, c.name), 'alt', 28); y += 110;
  }
  g.fillStyle = it.note ? HOT : SOFT; font(g, 22, 500);
  wrap(g, it.note || (c.eco ? '🌱 ' + c.eco : credit(c)), 44, Math.min(y, h - 60), W, 28, 2);
}
const raised = (k) => t('{0} de {1}', money(k.net / 100, k.currency), money(k.goalCents / 100, k.currency));
const credit = (c) => t('Modelo 3D: {0}', c.model ? `${c.model.credit} (${c.model.license})` : t(c.solids ? 'diseñado por la IA' : 'biblioteca Andoit (CC0)'));
function paintHero(g, p, w, h, it) {
  const c = it.c, W = w - 88, hw = (W - 20) / 2;
  g.fillStyle = INK; font(g, 42, 760); let y = wrap(g, c.name, 44, 84, W - 90, 48, 2);
  btn(g, p, 'x', '×', w - 116, 32, 76, 76, () => select(null), 'alt', 46);
  g.fillStyle = SOFT; font(g, 28, 500); y = wrap(g, c.role, 44, y + 6, W, 36, 4);
  g.fillStyle = INK; font(g, 54, 780); y += 50; g.fillText(money(total(), pcur()), 44, y);
  g.fillStyle = SOFT; font(g, 26, 500); fitText(g, t('Total de los componentes'), 44, y + 42, W, 26, 500); y += 80;
  if (it.done) { g.fillText(sizeText(it), 44, y); y += 30; }
  btn(g, p, 'minus', t('Reducir'), 44, y, hw, 70, () => zoom(it, 1 / 1.3), 'alt', 28); btn(g, p, 'plus', t('Ampliar'), 64 + hw, y, hw, 70, () => zoom(it, 1.3), 'alt', 28); y += 82;
  btn(g, p, 'turn', t('Girar'), 44, y, hw, 70, () => turn(it, [0, 1, 0], Math.PI / 4), 'alt', 28); btn(g, p, 'reset', t('Restablecer'), 64 + hw, y, hw, 70, () => { it.realSize = false; resetPose(it); render(); }, 'alt', 28); y += 82;
  if (it.done) { btn(g, p, 'rs', t(it.realSize ? 'Volver a la maqueta' : 'Ver a tamaño real delante de mí'), 44, y, W, 78, () => { it.realSize = !it.realSize; resetPose(it); render(); }, 'ink', 28); y += 92; }
  if (canDesign()) { btn(g, p, 'redo', t(it.designing ? 'Diseñando el modelo…' : 'Rehacer modelo 3D'), 44, y, W, 70, it.designing ? null : () => designHero(), 'alt', 28); y += 84; }
  const k = S.project.campaign;
  if (!k && alone()) { /* sin servidor no se recauda */ } else if (!k) { btn(g, p, 'fundp', t('Pedir microdonaciones de {0}', coin(pcur())), 44, y, W, 84, it.busy || it.designing ? null : () => publish(), 'hot', 30); y += 118; g.fillStyle = SOFT; font(g, 22, 500); if (!it.note) { wrap(g, t('Al conseguir el objetivo, quien lo crea tiene {0} días para subir un vídeo en el que aparezca junto al proyecto hecho. Si no lo sube, se devuelve todo el dinero a quienes han aportado.', S.cfg.videoDays), 44, y, W, 28, 5); return; } }
  else { rr(g, 44, y, W, 24, 12, '#d6dcd5'); rr(g, 44, y, Math.max(24, W * Math.min(1, k.net / k.goalCents)), 24, 12, GREEN); y += 58; g.fillStyle = INK; fitText(g, raised(k) + ' · ' + t('{0} aportaciones', k.donors), 44, y, W, 28, 650); y += 20; btn(g, p, 'camp', t('Abrir la campaña'), 44, y, W, 76, () => openLink(k.url, c.name), 'hot', 28); y += 104; }
  g.fillStyle = it.note ? HOT : SOFT; font(g, 22, 500); wrap(g, it.note || t('Maqueta orientativa: no sirve como plano de construcción.'), 44, Math.min(y, h - 60), W, 28, 2);
}
const sizeText = (it) => { const m = Math.max(...it.c.size) >= 1000; return `≈ ${it.c.size.map((v) => (v / (m ? 1000 : 10)).toLocaleString(S.lang, { maximumFractionDigits: 1 })).join(' × ')} ${m ? 'm' : 'cm'}`; };
const con = new Panel(eng, .92, .455, 1200, paintConsole); con.M = mat.trs([0, -.5, -.7], 0, -.62);
const det = new Panel(eng, .42, .68, 780, paintDetail); det.M = mat.trs([.24, .13, -.8], -.29, 0);

// Teclado de las Quest. Cada vez se crea un campo nuevo: reutilizar el mismo hacía que el teclado dejase de escribir
// a partir del segundo uso. No siempre avisa con eventos, así que además se lee el campo cada poco.
const kb = { box: null, seen: false, timer: 0, end: 0, last: '' };
function pullText() {
  const v = kb.box?.value.replace(/\s*\n\s*/g, ' ');
  if (!v || v === kb.last) return;
  kb.last = v; setText(v); S.msg = ''; con.dirty = true;
}
function stopKeyboard() { if (!kb.box) return; pullText(); clearInterval(kb.timer); clearTimeout(kb.end); const b = kb.box; kb.box = null; b.blur(); b.remove(); }
// El texto puede llegar después de cerrarse el teclado: se espera un poco antes de dar la entrada por terminada.
function closing(ms = 1200) {
  if (!kb.box) return; clearTimeout(kb.end);
  kb.end = setTimeout(() => { pullText(); const empty = !kb.last; stopKeyboard(); if (empty && xr.session) show('keyboard'); }, ms);
}
function editText() {
  if (!xr.session?.isSystemKeyboardSupported || S.view === 'keyboard') return show('keyboard');
  stopKeyboard(); const b = el('input', { type: 'text', className: 'xrin', autocomplete: 'off' }); document.body.append(b);
  Object.assign(kb, { box: b, seen: false, last: '' });
  for (const n of ['input', 'change', 'keyup', 'compositionend', 'blur']) b.addEventListener(n, pullText);
  b.addEventListener('keydown', (e) => { if (e.key === 'Enter') { pullText(); closing(400); } });
  b.focus(); kb.timer = setInterval(pullText, 120);
  kb.end = setTimeout(() => { if (kb.box === b && !kb.seen && !kb.last) closing(0); }, 2500); // no llegó a abrirse: teclado de la app
}

// ---------- Interfaz en pantalla ----------
function render() {
  document.body.classList.toggle('sel', !!S.sel); con.dirty = det.dirty = true; all().forEach((i) => { i.label.dirty = true; });
  $('msg').textContent = S.msg || (S.trans ? t('Traduciendo los componentes…') : '') || (S.pending ? t('Diseñando los modelos 3D… quedan {0}', S.pending) : ''); $('msg').className = S.err ? 'err' : '';
  $('go').disabled = S.busy; $('go').textContent = t(S.busy ? 'Pensando…' : 'Crea tu proyecto');
  if (backBtn) backBtn.hidden = !(S.sel || web || sample()); $('spin').hidden = !S.project; $('spin').textContent = t(S.spin ? 'Parar giro' : 'Activar giro');
  $('country').value = S.country; $('aibtn').textContent = aiLabel(); $('aibtn').className = S.cfg.ai === 'demo' ? '' : 'alt';
  $('examples').replaceChildren(...EXAMPLES().map(([k, d]) => el('button', { type: 'button', className: 'alt chip', textContent: t(k), onclick: () => example(k, d) })));
  if (xr.session) return;
  const list = $('list'), d = $('detail'), it = S.sel, focus = document.activeElement?.dataset?.f;
  list.hidden = !S.project || !!it; d.hidden = !it;
  if (S.project && !it) {
    const p = S.project, someReal = S.items.some((i) => i.c.price?.real);
    list.replaceChildren(el('h2', { textContent: p.title }), el('p', { className: 'small', textContent: p.summary }),
      Object.assign(el('button', { type: 'button', className: 'alt', disabled: !S.hero.done && !canDesign(), onclick: () => select(S.hero), textContent: S.hero.done ? t('Ver el proyecto terminado') : heroState(S.hero) })),
      el('ul', {}, ...S.items.map((i) => {
        const b = el('button', { type: 'button' }, el('b', { textContent: i.c.name }), el('span', { textContent: i.c.price ? (i.c.price.real ? '' : '≈ ') + money(lineCost(i.c), pcur()) : '…' }), el('small', { textContent: '× ' + i.c.quantity }));
        b.dataset.f = 'i' + i.c.id; b.onclick = () => { select(i); $('detail').querySelector('button')?.focus(); }; return el('li', {}, b);
      })), el('p', { className: 'total' }, el('span', { textContent: t('Total') }), el('span', { textContent: money(total(), pcur()) })),
      alone() ? '' : el('button', { type: 'button', className: 'hot', textContent: t('Financiar el proyecto'), onclick: openPub }),
      p.campaign ? campBox(p.campaign) : '',
      p.eco ? el('p', { className: 'eco' }, el('b', { textContent: '🌱 ' + t('Sostenibilidad') + '. ' }), p.eco + ' ' + t('Valoración orientativa de la IA.')) : '',
      el('p', { className: 'small', textContent: t('≈ indica un precio estimado.') }),
      S.cfg.webPrices && S.items.some((i) => !i.c.price?.real) ? el('button', { type: 'button', className: 'alt', disabled: !!S.finding, onclick: findAll, textContent: t(S.finding ? 'Buscando…' : 'Precios con IA') }) : '',
      S.cfg.webPrices ? el('p', { className: 'small', textContent: t('Cada búsqueda consume saldo de tu cuenta de IA.') }) : '');
  }
  if (it?.hero) {
    const B = (textContent, cls, fn, dis) => el('button', { type: 'button', textContent, className: cls, onclick: fn, disabled: !!dis });
    d.replaceChildren(B(t('Volver a la lista'), 'alt', () => select(null)), el('h2', { textContent: it.c.name }), el('p', { textContent: it.c.role }),
      el('p', { className: 'price', textContent: money(total(), pcur()) }), el('p', { className: 'small', textContent: t('Total de los componentes') + (it.done ? '. ' + sizeText(it) : '') }),
      el('div', { className: 'row' }, B(t('Reducir'), 'alt', () => zoom(it, 1 / 1.3)), B(t('Ampliar'), 'alt', () => zoom(it, 1.3))),
      el('div', { className: 'row' }, B(t('Girar'), 'alt', () => turn(it, [0, 1, 0], Math.PI / 4)), B(t('Restablecer'), 'alt', () => resetPose(it))),
      canDesign() ? el('div', { className: 'stack' }, alone() ? '' : B(t('Financiar el proyecto'), 'hot', openPub), B(t(it.designing ? 'Diseñando el modelo…' : 'Rehacer modelo 3D'), 'alt', () => designHero(), it.designing)) : '',
      el('p', { className: it.note && !it.ok && !it.busy ? 'small err' : 'small', textContent: it.note || t('Maqueta orientativa: no sirve como plano de construcción.') + ' ' + t('Un profesional debe revisar la estructura, la electricidad y el gas.') }));
  } else if (it) {
    const c = it.c, k = c.campaign, B = (textContent, cls, fn, f) => { const b = el('button', { type: 'button', textContent, className: cls, onclick: fn }); b.dataset.f = f; return b; };
    const kids = [B(t('Volver a la lista'), 'alt', () => { const id = 'i' + c.id; select(null); document.querySelector(`[data-f="${id}"]`)?.focus(); }, 'back'),
      el('h2', { textContent: c.name }), el('p', { textContent: c.role }),
      el('p', { className: 'price', textContent: (c.price?.real ? '' : '≈ ') + money(c.price?.price ?? c.estimate, pcur()) }),
      el('p', { className: 'small', textContent: (c.quantity > 1 ? t('Por unidad. Necesitas {0}.', c.quantity) + ' ' : '') + priceNote(c) }),
      el('p', { className: 'small', textContent: t('Medidas: {0}', c.size.map((v) => Math.round(v * 10) / 10).join(' × ') + ' mm') }),
      c.eco ? el('p', { className: 'eco', textContent: '🌱 ' + c.eco }) : '',
      el('div', { className: 'row' }, B(t('Reducir'), 'alt', () => zoom(it, 1 / 1.3), 'minus'), B(t('Ampliar'), 'alt', () => zoom(it, 1.3), 'plus')),
      el('div', { className: 'row' }, B(t('Girar'), 'alt', () => turn(it, [0, 1, 0], Math.PI / 4), 'turn'), B(t('Restablecer'), 'alt', () => resetPose(it), 'reset'))];
    const st = el('div', { className: 'stack' });
    if (canDesign()) st.append(Object.assign(B(t(it.designing ? 'Diseñando el modelo…' : 'Rehacer modelo 3D'), 'alt', () => designPart(it, true), 'redo'), { disabled: !!it.designing }));
    if (c.price && !c.price.real && S.cfg.webPrices) st.append(Object.assign(B(t(it.searching ? 'Buscando…' : 'Buscar precio real con IA'), 'alt', () => findPrice(it), 'find'), { disabled: !!it.searching }));
    if (c.price) {
      st.append(B(t(c.price.real ? 'Comprar en {0}' : 'Buscar en {0}', c.price.shop), '', () => buy(it), 'buy'));
      if (c.price.real) st.append(B(t('Buscar en {0}', 'Amazon'), 'alt', () => openLink(c.price.amazon, c.name + ' · Amazon'), 'amz'));
      if (!k && !web) st.append(B(t('Pedir microdonaciones de {0}', coin(pcur())), 'hot', () => fund(it), 'fund'));
    }
    if (k) st.append(campBox(k));
    kids.push(st, it.note ? el('p', { className: 'small', textContent: it.note }) : null);
    const cr = el('p', { className: 'small' }); if (c.model) cr.append(el('a', { href: c.model.page, target: '_blank', rel: 'noopener noreferrer', textContent: credit(c) })); else cr.append(credit(c));
    kids.push(cr); d.replaceChildren(...kids.filter(Boolean));
  }
  if (focus) document.querySelector(`[data-f="${focus}"]`)?.focus();
}
// ---------- Configurar IA ----------
const AI = { data: null, pick: 'claude', msg: '', err: false, busy: false };
// Con sesión en la web de cada servicio (connect) o con clave propia (key).
const PICKS = {
  claude: { name: 'Claude', connect: 'openrouter', page: 'OpenRouter', want: 'claude', key: 'claude', note: 'Se conecta a través de OpenRouter, que se paga por uso. También puedes usar tu propia clave.', link: 'https://platform.claude.com/settings/keys' },
  chatgpt: { name: 'ChatGPT', connect: 'chatgpt', page: 'ChatGPT', key: 'openai', note: 'Usa tu plan Plus o Pro de ChatGPT, sin pagar la API aparte.', link: 'https://platform.openai.com/api-keys' },
  grok: { name: 'Grok', connect: 'openrouter', page: 'OpenRouter', want: 'grok', key: 'grok', note: 'Se conecta a través de OpenRouter, que se paga por uso. También puedes usar tu propia clave.', link: 'https://console.x.ai' },
  ollama: { name: 'Ollama', direct: true, key: 'ollama', note: 'Gratis y sin conexión. Los modelos pequeños aciertan menos.', link: 'https://ollama.com/download' },
  openrouter: { name: 'OpenRouter', connect: 'openrouter', page: 'OpenRouter', key: 'openrouter', note: 'Una clave para muchos modelos abiertos. También busca precios. Se paga por uso.', link: 'https://openrouter.ai/settings/keys' },
  huggingface: { name: 'Hugging Face', key: 'huggingface', note: 'Modelos abiertos en varios proveedores. El token necesita permiso para «Inference Providers».', link: 'https://huggingface.co/settings/tokens' },
  custom: { name: '', key: 'custom', note: 'Cualquier servicio compatible con la API de OpenAI.' }
};
async function openAi() {
  AI.msg = ''; AI.err = false; $('aikey').value = '';
  try { AI.data = await api('/api/ai'); } catch (e) { if (e.status === 401 && !S.me.name) { meErr = true; meMsg = t('Inicia sesión para conectar tu IA.'); drawMe(); $('medlg').showModal(); } else say(e.message, true); return; }
  const act = AI.data.active; if (act) AI.pick = act === 'openai' ? 'chatgpt' : act === 'openrouter' ? /^anthropic/.test(AI.data.providers.openrouter.model) ? 'claude' : /^x-ai/.test(AI.data.providers.openrouter.model) ? 'grok' : web && /^openai/.test(AI.data.providers.openrouter.model) ? 'chatgpt' : 'openrouter' : act;
  $('aiown').open = false;
  drawAi(); if (!$('aidlg').open) $('aidlg').showModal();
}
function drawAi() {
  const k = PICKS[AI.pick], p = AI.data.providers[k.key], act = AI.data.providers[AI.data.active], more = ['openrouter', 'huggingface', 'custom'].includes(AI.pick);
  for (const b of document.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', b.dataset.pick === AI.pick); $('aimore').value = more ? AI.pick : '';
  $('ainote').textContent = t(k.note) + (web && AI.pick === 'ollama' ? ' ' + t('Funciona solo en el ordenador donde esté Ollama. Antes, ciérralo y ábrelo con la variable OLLAMA_ORIGINS={0}.', location.origin) : ''); const go = k.connect || k.direct;
  $('aigo').hidden = !go; $('aigo').disabled = AI.busy; $('aigo').textContent = AI.busy ? t('Comprobando…') : k.connect === 'chatgpt' ? 'Continue with ChatGPT' : t('Conectar con {0}', k.name);
  $('aihow').hidden = !k.connect; $('aihow').textContent = k.connect ? t('Se abrirá la página de {0}. Inicia sesión y autoriza Andoit: no hay que copiar ninguna clave.', k.page) : '';
  $('aiown').hidden = !!k.direct; if (!k.connect) $('aiown').open = true;
  $('aiurlbox').hidden = AI.pick !== 'custom'; if (AI.pick === 'custom' && !$('aiurl').value) $('aiurl').value = p.url;
  $('ailabel').textContent = t('Clave de la API'); $('aikey').placeholder = p.hasKey ? t('Guardada') + (p.last4 ? ' (…' + p.last4 + ')' : '') : AI.pick === 'custom' ? '' : t('Pega aquí tu clave');
  $('ailink').hidden = !k.link; $('ailink').href = k.link || '#'; $('ailink').textContent = t('Conseguir una clave');
  $('aimodeltext').hidden = AI.pick !== 'custom'; $('aimodeltextl').hidden = AI.pick !== 'custom'; if (AI.pick === 'custom' && !$('aimodeltext').value) $('aimodeltext').value = p.model;
  $('aisave').textContent = t(AI.busy ? 'Comprobando…' : 'Guardar y comprobar'); $('aisave').disabled = AI.busy;
  $('ainow').hidden = !act; if (act) { $('aimodel').hidden = $('aimodell').hidden = !(act.model || act.models.length);
    $('ainowname').textContent = '✓ ' + (act.custom ? act.url : act.name); const by = {}; for (const m of new Set([act.model, ...act.models])) if (m) (by[m.includes('/') ? m.split('/')[0] : ''] ||= []).push(m);
    $('aimodel').replaceChildren(...Object.entries(by).flatMap(([g, l]) => { const o = l.map((m) => el('option', { value: m, textContent: g ? m.slice(g.length + 1) : m, selected: m === act.model })); return g ? [el('optgroup', { label: g }, ...o)] : o; })); $('airemove').hidden = !act.saved;
  }
  $('aimsg').textContent = AI.msg; $('aimsg').className = AI.err ? 'err' : 'okmsg';
}
// Abre la web del servicio; al autorizar, vuelve sola y aquí se detecta la conexión.
async function connectAi() {
  const k = PICKS[AI.pick]; if (k.direct) return sendAi({ provider: 'ollama' }, t('Conectado. Ya puedes crear cualquier proyecto.'));
  if (web) { try { sessionStorage.setItem('andoit.text', S.text); } catch { /* sin almacenamiento */ } return web.connect(k.want); }
  const w = window.open('', '_blank'); AI.busy = true; AI.msg = ''; drawAi(); const before = JSON.stringify([AI.data.active, AI.data.providers.openrouter.last4, AI.data.providers.openrouter.model]);
  try {
    const { url } = await api('/api/connect', { provider: k.connect, want: k.want }); if (w) w.location = url; else location.href = url;
    for (let i = 0; i < 300 && $('aidlg').open; i++) { await new Promise((f) => setTimeout(f, 2000)); const d = await api('/api/ai').catch(() => null); if (!d) continue;
      if (JSON.stringify([d.active, d.providers.openrouter.last4, d.providers.openrouter.model]) !== before || (w?.closed && d.active === k.connect)) { AI.data = d; AI.err = false; AI.msg = t('Conectado. Ya puedes crear cualquier proyecto.'); S.cfg = await api('/api/config'); S.msg = ''; break; }
      if (w?.closed && i > 2) break; }
  } catch (e) { w?.close(); AI.err = true; AI.msg = e.message; if (e.status === 401) { $('aidlg').close(); askPin(); } }
  AI.busy = false; drawAi(); render();
}
async function sendAi(data, okText) { // data.provider es el servicio real
  AI.busy = true; AI.msg = ''; drawAi();
  try { AI.data = await api('/api/ai', data); AI.err = false; AI.msg = okText; $('aikey').value = ''; S.cfg = await api('/api/config'); S.msg = ''; S.err = false; }
  catch (e) { AI.err = true; AI.msg = e.message; }
  AI.busy = false; drawAi(); render();
}
$('aibtn').onclick = openAi; $('aigo').onclick = connectAi;
for (const b of document.querySelectorAll('[data-pick]')) b.onclick = () => choose(b.dataset.pick);
const choose = (v) => { AI.pick = v; AI.msg = ''; AI.err = false; $('aikey').value = $('aiurl').value = $('aimodeltext').value = ''; $('aiown').open = false; drawAi(); };
$('spin').onclick = toggleSpin;
$('aikey').oninput = () => { AI.msg = ''; drawAi(); };
$('aimore').onchange = (e) => e.target.value && choose(e.target.value);
$('aimodel').onchange = (e) => sendAi({ provider: AI.data.active, model: e.target.value }, '');
$('aiform').onsubmit = (e) => { e.preventDefault(); const c = AI.pick === 'custom'; sendAi({ provider: PICKS[AI.pick].key, key: $('aikey').value.trim() || undefined, url: c ? $('aiurl').value.trim() : undefined, model: c ? $('aimodeltext').value.trim() : undefined }, t('Conectado. Ya puedes crear cualquier proyecto.')); };
$('airemove').onclick = () => sendAi({ provider: AI.data.active, remove: true }, t('Configuración borrada.'));
$('aiclose').onclick = () => $('aidlg').close();

// Progreso de una campaña y botones para darla a conocer.
const shareUrl = (k) => web ? k.url + '&s=1' : k.url;
function campBox(k) {
  const i = el('i'); i.style.width = Math.min(100, k.net / k.goalCents * 100) + '%'; const note = el('p', { className: 'small', role: 'status' });
  const share = el('button', { type: 'button', className: 'alt', textContent: t(navigator.share ? 'Compartir' : 'Copiar enlace'), onclick: async () => { const text = t('Ayuda a hacer realidad este proyecto: {0}. Cada {1} cuenta.', k.name, coin(k.currency)); try { if (navigator.share) await navigator.share({ title: k.name, text, url: shareUrl(k) }); else { await navigator.clipboard.writeText(shareUrl(k)); note.textContent = t('Enlace copiado.'); } } catch (e) { if (e.name !== 'AbortError') note.textContent = k.url; } } });
  return el('div', { className: 'stack' }, el('div', { className: 'bar' }, i), el('p', { className: 'small', textContent: k.done ? t('Conseguido: ya se puede comprar.') : raised(k) + '. ' + t('Faltan {0} para conseguirlo.', money(k.missing / 100, k.currency)) }),
    k.live ? null : el('p', { className: 'small', textContent: t('Simulación: aquí no se mueve dinero real.') }), el('button', { type: 'button', className: 'alt', textContent: t('Abrir la campaña'), onclick: () => openLink(k.url, k.name) }), share, note, S.cfg.isPublic ? null : el('p', { className: 'small', textContent: t('Este enlace solo funciona en tu red. Publica la app para recibir donaciones.') }));
}
function openPub() { if (!S.project) return; $('pubstory').value = S.project.story || ''; drawPub(); if (!$('pubdlg').open) $('pubdlg').showModal(); }
function drawPub() {
  if (!S.project || xr.session) return; const k = S.project.campaign, h = S.hero;
  $('pubname').textContent = S.project.title; $('pubtotal').textContent = money(total(), pcur()); $('pubnote').textContent = web ? t('Se creará una página pública con el nombre, la maqueta y la lista de componentes. Cualquiera podrá aportar {0} o más.', coin(pcur())) : t('Se creará una página pública con el nombre, la maqueta y la lista de componentes. Cualquiera podrá aportar {0} o más, una vez o cada mes.', coin(pcur()));
  $('pubpact').hidden = !!k; $('pubyes').required = !k; $('pubyest').textContent = t('Acepto subir un vídeo junto al proyecto hecho antes de {0} días desde que se consiga el objetivo, o que se devuelva todo el dinero.', S.cfg.videoDays) + ' ' + t('Si en {0} años no se reúne el dinero, lo devolveré o pediré más tiempo a quienes han aportado.', S.cfg.goalYears);
  $('pubgo').textContent = t(k ? 'Actualizar' : 'Publicar'); $('pubgo').disabled = !!h.busy || !!h.designing; $('puboff').hidden = !k; $('pubmsg').textContent = h.designing ? heroState(h) : h.note || ''; $('pubmsg').className = h.ok || h.busy ? 'okmsg' : 'err'; $('pubcamp').replaceChildren(k ? campBox(k) : '');
}
$('pubstory').oninput = (e) => { if (S.project) { S.project.story = e.target.value; store.set('project', S.project); } };
$('pubform').onsubmit = (e) => { e.preventDefault(); publish($('pubstory').value.trim()); };
$('puboff').onclick = () => publish(null, true); $('pubclose').onclick = () => $('pubdlg').close();

// ---------- Cuenta ----------
let meMsg = '', meErr = false;
const face = (u) => u.photo ? el('img', { className: 'av', src: u.photo, alt: '', width: 40, height: 40 }) : Object.assign(el('span', { className: 'av', textContent: [...u.name][0].toUpperCase() }), { style: 'width:40px;height:40px;font-size:17px;background:#0e6b53' });
const openMe = () => { meMsg = ''; drawMe(); $('medlg').showModal(); };
function drawMe() {
  const u = S.me; const b = $('mebtn'); b.className = u.name ? 'face' : 'alt'; b.ariaLabel = u.name ? t('Mi cuenta') : null; b.replaceChildren(u.name ? face(u) : t('Iniciar sesión'), u.name && u.unread ? el('i', { className: 'dot', textContent: Math.min(99, u.unread) }) : ''); $('metitle').textContent = t(u.name ? 'Mis diseños y el visor' : 'Iniciar sesión'); $('mepin').hidden = !S.cfg?.pin || !!u.member;
  const link = (p, k, n) => el('a', { href: pageUrl(p) }, t(k), n ? el('i', { className: 'dot', textContent: Math.min(99, n) }) : ''), item = (k, fn) => el('button', { type: 'button', textContent: t(k), onclick: () => { $('memenu').hidden = true; fn(); } });
  if (u.name) $('memenu').replaceChildren(el('b', { textContent: u.name }), link('profile', 'Mi perfil'), link('notices', 'Avisos', u.unread), link('messages', 'Mensajes'), link('groups', 'Grupos que sigo'), link('account', 'Mis aportaciones y proyectos'), item('Configurar IA', openAi), item('Mis diseños y el visor', openMe), item('Cerrar sesión', () => meDo({ do: 'logout' }))); else $('memenu').hidden = true;
  $('mein').hidden = !!u.name; $('meout').hidden = !u.name; $('memsg').textContent = meMsg; $('memsg').className = meErr ? 'err' : 'okmsg';
  $('melist').replaceChildren(...(u.projects || []).map((x) => el('li', {}, el('button', { type: 'button', onclick: () => openMine(x.id) }, el('b', { textContent: x.title }), el('span', { textContent: x.id === S.project?.id ? '✓' : '' })), el('button', { type: 'button', className: 'del', ariaLabel: t('Borrar') + ': ' + x.title, textContent: '×', onclick: () => dropMine(x.id) }))));
}
async function meDo(data) {
  meMsg = ''; meErr = false;
  try { const v = await api('/api/me', data); if (data.do === 'pair') { meMsg = v.code.replace(/(\d{4})/, '$1 '); $('mecodehelp').hidden = false; } else await loadMe(true); $('mepass').value = $('mecode').value = $('medelpass').value = ''; }
  catch (e) { meErr = true; meMsg = e.message; } drawMe();
}
async function loadMe(fresh) {
  S.me = await api('/api/me').catch(() => ({ name: null })); if (!fresh) return; S.cfg = await api('/api/config'); $('mecodehelp').hidden = true;
  if (S.me.name) { if (S.project) save(); else if (S.me.projects[0]) await openMine(S.me.projects[0].id); } render();
}
async function openMine(id) { try { const p = await api('/api/my/' + id); S.text = p.text || ''; $('text').value = S.text; S.msg = ''; setProject(p); $('medlg').close(); localize(); } catch (e) { meErr = true; meMsg = e.message; drawMe(); } }
async function dropMine(id) { try { await api('/api/my/' + id, { remove: true }); S.me.projects = S.me.projects.filter((x) => x.id !== id); if (S.project?.id === id) { clearTimeout(cloud); S.project.id = newId(); } } catch (e) { meErr = true; meMsg = e.message; } drawMe(); }
$('mebtn').onclick = (e) => { if (!S.me.name) return openMe(); e.stopPropagation(); drawMe(); $('memenu').hidden = !$('memenu').hidden; };
document.addEventListener('click', (e) => { if (!$('memenu').contains(e.target)) $('memenu').hidden = true; });
setInterval(async () => { if (!S.me.name || document.hidden || xr.session) return; const v = await api('/api/me?n').catch(() => null); if (v?.name && v.unread !== S.me.unread) { S.me = v; drawMe(); } }, 60000);
$('mepin').onclick = () => { $('medlg').close(); askPin(); }; $('meclose').onclick = () => $('medlg').close();
$('meform').onsubmit = (e) => { e.preventDefault(); meDo({ do: 'login', name: $('mename').value, password: $('mepass').value }); };
$('mereg').onclick = () => web ? location.assign(pageUrl('account')) : meDo({ do: 'register', name: $('mename').value, password: $('mepass').value });
$('mecodeform').onsubmit = (e) => { e.preventDefault(); meDo({ do: 'code', code: $('mecode').value }); };
$('mepair').onclick = () => meDo({ do: 'pair' }); $('melogout').onclick = () => meDo({ do: 'logout' }); $('medel').onsubmit = (e) => { e.preventDefault(); meDo({ do: 'delete', password: $('medelpass').value }); };

// ---------- Ajustes en pantalla ----------
function drawSettings() {
  if (xr.session || !S.cfg) return; const o = S.set, opts = (id, list, now) => $(id).replaceChildren(...list.map(([v, n]) => el('option', { value: v, textContent: n, selected: v === now })));
  opts('setlang', Object.entries(LANGS), S.lang); opts('setsong', songs().map((x) => [x, songName(x)]), o.track); opts('setbg', grounds().map((x) => [x, t(GROUND[x])]), o.bg);
  $('setmusic').checked = o.music; $('seteco').checked = o.eco; $('setvol').value = o.vol; $('setsea').value = o.sea;
}
const openSet = () => { drawSettings(); $('setdlg').showModal(); }; $('setclose').onclick = () => $('setdlg').close();
$('setlang').onchange = (e) => changeLang(e.target.value); $('setsong').onchange = (e) => setOpt('track', e.target.value); $('setbg').onchange = (e) => setOpt('bg', e.target.value);
$('setmusic').onchange = (e) => setOpt('music', e.target.checked); $('seteco').onchange = (e) => setOpt('eco', e.target.checked);
for (const [id, k] of [['setvol', 'vol'], ['setsea', 'sea']]) $(id).oninput = (e) => { S.set[k] = +e.target.value; store.set('settings', S.set); applySound(); };
// El navegador solo deja sonar música después de un gesto.
const wake = () => { music.resume(); applySound(); }; for (const n of ['pointerdown', 'keydown']) addEventListener(n, wake, { once: true });
document.addEventListener('visibilitychange', () => { if (!xr.session && music.ctx) document.hidden ? music.pause() : wake(); });
// Textos fijos de la página: data-t lleva la frase en castellano.
function staticTexts() {
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t); for (const e of document.querySelectorAll('[data-ph]')) e.placeholder = t(e.dataset.ph);
  for (const o of $('country').options) o.textContent = `${countryName(o.value)} (${S.cfg.countries[o.value].currency === 'EUR' ? '€' : '$'})`;
  $('xrmsg').textContent = S.help ? t(S.help) : ''; ui?.relabel(); if (backBtn) backBtn.ariaLabel = backBtn.title = t('Volver');
}

// ---------- Menú, ayuda, búsqueda y flecha para volver ----------
let ui = null, backBtn = null;
function stepBack() { if (S.sel) select(null); else if (sample()) goBack(); else if (web) location.href = '../'; }
function chrome() {
  ui = menu({ app: web ? './' : '/', page: (p) => web ? `community.html?p=${p}&lang=${S.lang}` : `${p}?lang=${S.lang}`, settings: openSet, account: async () => S.me.name ? { saved: S.me.projects || [], owned: web && S.cfg.cloud ? (await web.ownedProjects()) : [] } : null });
  $('topl').append(ui.bars); $('topr').prepend(ui.help); backBtn = ui.back('button'); backBtn.onclick = stepBack; $('backbox').replaceWith(backBtn);
  $('find').onsubmit = (e) => { e.preventDefault(); location.href = pageUrl('projects') + '&q=' + encodeURIComponent($('q').value.trim()); };
}
// Apunta el proyecto en Recientes; se agrupa para no escribir en cada cambio.
let noted = 0;
function note() { clearTimeout(noted); noted = setTimeout(() => { const p = S.project; if (!p) return; if (p.ex) seen('e', p.ex, p.title); else if (p.source !== 'demo') { seen('d', p.id, p.title); keepDoc(p); } }, 800); }
function setCountry(c) { S.country = c; store.set('country', c); if (S.project && S.project.country !== c) say(t('Pulsa «Crea tu proyecto» para recalcular los precios con el nuevo país.')); else render(); }

// ---------- Dibujo ----------
const cam = { fov: .8, yaw: 0, pitch: 0, fit: 0, z: 0 };
// ---------- Realidad mixta en el móvil ----------
// Muchos móviles no admiten sesiones de realidad aumentada (dependen de una lista de Google). Aquí basta con la cámara y el giroscopio.
const look = { on: false, video: null, R: null, now: null, zero: null, front: [0, .16, -1.15] };
const isPhone = matchMedia('(pointer: coarse)').matches && !/OculusBrowser|Quest|Pico|VisionOS|Wolvic/i.test(navigator.userAgent) && !!navigator.mediaDevices?.getUserMedia;
const rad = Math.PI / 180;
function tilt(e) { // giro del teléfono → giro de la cámara, con Y hacia arriba
  if (e.alpha === null || e.beta === null) return; const a = (ax, g) => mat.axis(ax, g * rad), scr = screen.orientation?.angle ?? window.orientation ?? 0;
  const R = mat.mul(mat.mul(mat.mul(mat.mul(a([0, 1, 0], e.alpha), a([1, 0, 0], e.beta)), a([0, 0, 1], -e.gamma)), a([1, 0, 0], -90)), a([0, 0, 1], -scr));
  look.now = R; if (look.zero === null) { const f = mat.dir(R, [0, 0, -1]), u = mat.dir(R, [0, 1, 0]), h = Math.abs(f[1]) > .85 ? v3.mul(u, -Math.sign(f[1])) : f; look.zero = Math.atan2(-h[0], -h[2]); }
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function lookView() {
  if (!look.now) return mat.trs([0, 0, 0], cam.yaw, cam.pitch);
  if (!look.R) look.R = look.now; // suaviza el temblor del sensor
  const m = look.R.map((v, i) => v + (look.now[i] - v) * .4), z = v3.norm([m[8], m[9], m[10]]), x = v3.norm(cross([m[4], m[5], m[6]], z)), y = cross(z, x);
  look.R = new Float32Array([...x, 0, ...y, 0, ...z, 0, 0, 0, 0, 1]); return mat.mul(mat.trs([0, 0, 0], cam.yaw - look.zero), look.R);
}
async function enterCam() {
  if (look.on) return;
  try {
    const ask = window.DeviceOrientationEvent?.requestPermission?.().catch(() => {}); // iPhone lo pide dentro del toque
    const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }); await ask;
    const v = el('video', { muted: true, playsInline: true, autoplay: true, id: 'camera', srcObject: stream }); $('stage').prepend(v); v.play().catch(() => {});
    Object.assign(look, { on: true, video: v, R: null, now: null, zero: null }); cam.yaw = cam.pitch = 0; addEventListener('deviceorientation', tilt); document.body.classList.add('cam'); $('camtip').hidden = false; $('xrmsg').textContent = '';
    push({ cam: true }); // el botón Atrás del móvil cierra la cámara
    if (!S.project && !S.busy && S.cfg.ai === 'demo') example(...EXAMPLES()[0]); layout(); render(); scrollTo(0, 0);
  } catch (e) { console.warn(e); S.help = 'No se ha podido abrir la cámara. Da permiso en el navegador y vuelve a intentarlo.'; $('xrmsg').textContent = t(S.help); }
}
function leaveCam(back) {
  if (!look.on) return; look.on = false; removeEventListener('deviceorientation', tilt); look.video.srcObject.getTracks().forEach((x) => x.stop()); look.video.remove(); look.video = null;
  document.body.classList.remove('cam'); $('camtip').hidden = true; cam.fov = .8; cam.yaw = cam.pitch = 0; select(null); layout(); render(); if (!back && history.state?.cam) history.back();
}
addEventListener('popstate', (e) => { const was = nav; nav = e.state; if (look.on || was?.cam) leaveCam(true); else if (was?.sample && !nav?.sample) leaveSample(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) leaveCam(); });
const ball = eng.fromBuilder(new Builder().sph(1, 0, 0, 0, 0xffffff)), beam = eng.fromBuilder(new Builder().cyl(1, 1, 0, 0, -.5, 0xffffff, 'z', 1, 8));
let beach = null, beachTime = 0;
function readyBeach() { // se prepara antes de dibujar: usa sus propios búferes
  const id = S.set.bg; if (xr.ar || id === 'none') return; const want = SCENES[id] ? id : 'beach';
  if (beach?.id !== want) { beach?.dispose(); beach = new Beach(eng, want); }
  if (id === 'photo' && !beach.asked) { beach.asked = true; beach.loadPhoto('background/360.jpg').catch((e) => console.warn(e)); }
}
function scene(vp, eye) {
  eng.begin(vp, eye);
  if (xr.session && !xr.ar && beach && S.set.bg !== 'none') { beach.draw(vp, eye, xr.floor, beachTime, S.set.bg === 'photo'); eng.begin(vp, eye); }
  const seen = all().filter((it) => it.s > .004 && it.M);
  for (const it of seen) eng.drawModel(it.model, it.M, it.hot ? .6 : 0);
  for (const it of seen) eng.drawModel(it.model, it.M, it.hot ? .6 : 0, true);
  for (const it of seen) if (it.label.visible) it.label.draw(mat.id());
  if (!xr.session) return;
  con.draw(mat.id()); if (S.sel) det.draw(mat.id());
  for (const r of xr.rays) {
    const z = v3.mul(r.d, -1), x = v3.norm([z[2], 0, -z[0]]), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], L = r.hit ? r.hit.t : .6, a = .0016;
    eng.drawMesh(beam.prims[0].mesh, new Float32Array([...x.map((v) => v * a), 0, ...y.map((v) => v * a), 0, ...z.map((v) => v * L), 0, ...r.o, 1]), 2, [1, 1, 1, r.hit ? .85 : .35]);
    if (r.hit) eng.drawMesh(ball.prims[0].mesh, mat.trs(v3.add(r.o, v3.mul(r.d, r.hit.t)), 0, 0, .006), 2, [.78, .25, .11, 1]);
  }
}
const pickItem = (o, d) => { let best = null; for (const it of all()) { if (it.s < .004 || !it.M0 || (it.hero && it.realSize && xr.session)) continue; const t = hitBox(it.M0, it.half, o, d); if (t !== null && (!best || t < best.t)) best = { t, it }; } return best; };
let last = 0;
function flat(t) {
  requestAnimationFrame(flat);
  if (xr.session) return;
  const c = $('cv'), W = $('stage').clientWidth, H = $('stage').clientHeight, q = Math.min(2, devicePixelRatio);
  if (c.width !== Math.round(W * q) || c.height !== Math.round(H * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q); layout(); }
  step(Math.min(.05, (t - last) / 1000)); last = t;
  const z = S.sel ? 0 : cam.fit; cam.z += (z - cam.z) * .12;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (look.on) { cam.fov = H > W ? 1.1 : .75; cam.V = lookView(); const d = mat.dir(cam.V, [0, H > W ? .14 : 0, -1]); look.front = v3.mul(v3.norm(d), 1.15); }
  else cam.V = mat.mul(mat.trs([0, 0, -1.4]), mat.mul(mat.trs([0, 0, 0], cam.yaw, cam.pitch), mat.trs([0, 0, 1.4 + cam.z])));
  cam.VP = mat.mul(mat.persp(cam.fov, W / H, .05, 30), mat.inv(cam.V));
  scene(cam.VP, mat.pt(cam.V, [0, 0, 0]));
}
{ // Ratón y pantalla táctil
  const c = $('cv'), pts = new Map(); let moved = 0;
  const ray = (e) => { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = 1 - (e.clientY - r.top) / r.height * 2, k = Math.tan(cam.fov / 2); return [mat.pt(cam.V, [0, 0, 0]), v3.norm(mat.dir(cam.V, [x * k * r.width / r.height, y * k, -1]))]; };
  c.onpointerdown = (e) => { S.hold = true; if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); };
  c.onpointermove = (e) => {
    if (!cam.V) return; // aún no se ha dibujado nada
    const was = pts.get(e.pointerId), now = [e.clientX, e.clientY];
    if (!was) { const h = pickItem(...ray(e))?.it; all().forEach((i) => { const on = i === h && !S.sel; if (on !== !!i.hot) { i.hot = on; i.label.dirty = true; } }); c.style.cursor = h ? 'pointer' : 'grab'; return; }
    const [dx, dy] = v3.sub(now, was); moved += Math.abs(dx) + Math.abs(dy);
    const other = [...pts].find(([id]) => id !== e.pointerId)?.[1];
    pts.set(e.pointerId, now);
    if (S.sel && other) { // dos dedos: ampliar y girar
      const a = v3.sub(was, other), b = v3.sub(now, other); zoom(S.sel, v3.len(b) / Math.max(1, v3.len(a)));
      turn(S.sel, [0, 0, 1], Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    } else if (S.sel) { turn(S.sel, [0, 1, 0], dx * .01); turn(S.sel, [1, 0, 0], dy * .01); }
    else if (look.on) { cam.yaw += dx * .003; if (!look.now) cam.pitch = Math.max(-1, Math.min(1, cam.pitch + dy * .003)); }
    else { cam.yaw = Math.max(-.7, Math.min(.7, cam.yaw - dx * .003)); cam.pitch = Math.max(-.4, Math.min(.5, cam.pitch - dy * .003)); }
  };
  c.onpointerup = (e) => { pts.delete(e.pointerId); S.hold = pts.size > 0; if (moved < 6 && !pts.size && !S.sel) { const h = pickItem(...ray(e)); if (h) select(h.it); } };
  c.onpointercancel = (e) => { pts.delete(e.pointerId); S.hold = pts.size > 0; };
  c.onwheel = (e) => { if (S.sel) { e.preventDefault(); zoom(S.sel, Math.exp(-e.deltaY * .001)); } };
}

// ---------- Sesión XR ----------
function cast(o, d) {
  let best = null;
  for (const p of S.sel ? [con, det] : [con]) { const h = p.hit(o, d); if (h && (!best || h.t < best.t)) best = { ...h, panel: p }; }
  const h = pickItem(o, d); if (h && (!best || h.t < best.t)) best = h;
  if (!S.sel) for (const it of all()) { const l = it.label.M && it.label.hit(o, d); if (l && (!best || l.t < best.t)) best = { t: l.t, it }; }
  return best;
}
// Coger piezas: con una mano se mueven y giran con la muñeca; con las dos se amplían, giran y mueven.
const clampLen = (v) => Math.max(.04, v3.len(v));
function handOf(f, src) { // posición y giro de la mano; el rayo sirve de reserva
  const p = f.getPose(src.gripSpace || src.targetRaySpace, xr.ref) || f.getPose(src.targetRaySpace, xr.ref);
  if (!p) return null; const m = mat.mul(mat.inv(xr.root), p.transform.matrix);
  return { p: mat.pt(m, [0, 0, 0]), R: mat.rot(m) };
}
function grab(e, kind) {
  const src = e.inputSource; if (xr.drags.has(src)) return;
  const r = rayOf(e.frame, src), h = r && cast(r.o, r.d); if (!r || h?.button) return;
  const held = [...xr.drags.values()].find((g) => !g.free)?.it, it = held || h?.it || S.sel; if (!it) return;
  xr.drags.set(src, { it, kind, free: !held && h?.it !== it, used: false, t0: performance.now() });
  it.anchor = null;
}
function release(e, kind) {
  const g = xr.drags.get(e.inputSource); if (g?.kind !== kind) return;
  xr.drags.delete(e.inputSource); g.it.anchor = null;
  if (![...xr.drags.values()].some((o) => o.it === g.it && !o.free)) g.it.drag = false;
}
function manipulate(f, dt) {
  const byItem = new Map();
  for (const [src, g] of xr.drags) byItem.set(g.it, [...(byItem.get(g.it) || []), [src, g]]);
  for (const [it, list] of byItem) {
    if (!it.M0) continue;
    if (list.length === 1 && list[0][1].free) { it.drag = false; it.anchor = null; continue; }
    const hands = list.map(([src]) => handOf(f, src)); if (hands.some((h) => !h)) { it.anchor = null; continue; }
    const mode = list.length > 1 ? 2 : 1; let a = it.anchor;
    if (mode === 2) {
      const v = v3.sub(hands[1].p, hands[0].p), mid = v3.lerp(hands[0].p, hands[1].p, .5);
      if (a?.mode !== 2) a = it.anchor = { mode, v, mid, len: clampLen(v), k: it.k, pos: it.pos };
      it.R = mat.mul(mat.between(a.v, v), it.R || mat.rot(it.M0)); a.v = v; // giro de una mano alrededor de la otra
      it.k = Math.max(.15, Math.min(12, a.k * clampLen(v) / a.len));
      it.pos = it.moved = v3.add(a.pos, v3.mul(v3.sub(mid, a.mid), 1.4));
      it.drag = true; list.forEach(([, g]) => { g.used = true; });
    } else {
      const [src, g] = list[0], r = rayOf(f, src); if (!r) continue;
      if (a?.mode !== 1) { const dist = v3.len(v3.sub(it.pos, r.o)); a = it.anchor = { mode, dist, off: v3.sub(it.pos, v3.add(r.o, v3.mul(r.d, dist))), pos: it.pos, H: hands[0].R, R: mat.rot(it.M0) }; }
      const [sx, sy] = stick(src); a.dist = Math.max(.25, Math.min(4, a.dist - sy * dt * 1.5));
      if (sx) a.R = mat.mul(mat.axis([0, 1, 0], sx * dt * 3), a.R);
      const at = v3.add(v3.add(r.o, v3.mul(r.d, a.dist)), a.off), D = mat.mul(hands[0].R, mat.inv(a.H));
      // Un temblor al pulsar no es un arrastre: hace falta mantener un momento o mover bastante.
      const far = v3.len(v3.sub(at, a.pos)), ang = mat.angle(D), held = performance.now() - g.t0 > 280;
      if (g.used || far > .35 || ang > .9 || (held && (far > .06 || ang > .3)) || sx || sy) { g.used = it.drag = true; it.pos = it.moved = at; it.R = mat.mul(D, a.R); }
    }
  }
}
const stick = (src) => { const x = src.gamepad?.axes; return [x?.[2] || 0, x?.[3] || 0].map((v) => Math.abs(v) > .15 ? v : 0); };
function rayOf(frame, src) {
  const p = frame.getPose(src.targetRaySpace, xr.ref); if (!p) return null;
  const m = mat.mul(mat.inv(xr.root), p.transform.matrix);
  return { o: mat.pt(m, [0, 0, 0]), d: v3.norm(mat.dir(m, [0, 0, -1])) };
}
function frame(t, f) {
  const s = xr.session; if (!s) return;
  s.requestAnimationFrame(frame);
  const dt = Math.min(.05, (t - last) / 1000); last = t;
  readyBeach();
  const pose = f.getViewerPose(xr.ref), layer = s.renderState.baseLayer;
  gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
  gl.clearColor(...(xr.ar ? [0, 0, 0, 0] : [.075, .115, .112, 1])); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (!pose) return;
  if (xr.placed < 8 && ++xr.placed === 8) { // coloca todo frente a la mirada, a la altura de los ojos
    const m = pose.transform.matrix; xr.root = mat.trs([m[12], m[13], m[14]], Math.atan2(m[8], m[10]));
    xr.floor = xr.hasFloor ? -m[13] : -1.5;
  }
  manipulate(f, dt);
  const hot = new Set(), hov = new Map(); xr.rays = [];
  for (const src of s.inputSources) {
    const r = rayOf(f, src); if (!r) continue;
    const g = xr.drags.get(src);
    if (g) { hot.add(g.it); if (!g.free) r.hit = { t: v3.len(v3.sub(g.it.pos, r.o)) }; }
    else {
      r.hit = cast(r.o, r.d); if (r.hit?.it) hot.add(r.hit.it); if (r.hit?.panel && r.hit.button) hov.set(r.hit.panel, r.hit.button.id);
      const [sx, sy] = stick(src); // palanca: gira y amplía la pieza abierta
      if (S.sel?.M0 && !xr.drags.size) { if (sx) turn(S.sel, [0, 1, 0], sx * dt * 2.5); if (sy) zoom(S.sel, Math.exp(-sy * dt * 1.2)); }
    }
    if (src.targetRayMode !== 'gaze') xr.rays.push(r);
  }
  for (const it of all()) { const h = hot.has(it); if (h !== !!it.hot) { it.hot = h; it.label.dirty = true; } }
  con.setHover(hov.get(con) || null); det.setHover(hov.get(det) || null);
  step(dt); beachTime += dt;
  [con, det, ...all().map((i) => i.label)].forEach((p) => p.refresh());
  gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
  for (const v of pose.views) {
    const w = layer.getViewport(v); gl.viewport(w.x, w.y, w.width, w.height);
    const e = v.transform.position;
    scene(mat.mul(mat.mul(v.projectionMatrix, v.transform.inverse.matrix), xr.root), mat.pt(mat.inv(xr.root), [e.x, e.y, e.z]));
  }
}
async function enter(mode) {
  try {
    const s = await navigator.xr.requestSession(mode, { optionalFeatures: ['local-floor', 'hand-tracking'] });
    await gl.makeXRCompatible();
    s.updateRenderState({ baseLayer: new XRWebGLLayer(s, gl), depthNear: .05, depthFar: 120 });
    xr.hasFloor = true;
    xr.ref = await s.requestReferenceSpace('local-floor').catch(() => { xr.hasFloor = false; return s.requestReferenceSpace('local'); });
    Object.assign(xr, { session: s, ar: mode === 'immersive-ar', placed: 0 }); xr.drags.clear(); $('linkbar').hidden = true;
    readyBeach();
    if (S.view === 'settings') S.view = 'prompt'; wake(); applySound();
    s.addEventListener('selectstart', (e) => grab(e, 'select'));
    s.addEventListener('squeezestart', (e) => grab(e, 'squeeze'));
    // "select" cuenta como gesto del usuario: hace falta para abrir enlaces y el teclado.
    s.addEventListener('select', (e) => {
      const g = xr.drags.get(e.inputSource); if (g) { if (!g.used && !g.free && g.kind === 'select' && S.sel !== g.it) select(g.it); return; }
      const r = rayOf(e.frame, e.inputSource), h = r && cast(r.o, r.d); h?.button?.fn?.();
    });
    s.addEventListener('selectend', (e) => release(e, 'select'));
    s.addEventListener('squeezeend', (e) => release(e, 'squeeze'));
    s.addEventListener('inputsourceschange', (e) => { for (const src of e.removed) { const g = xr.drags.get(src); if (g) release({ inputSource: src }, g.kind); } });
    s.addEventListener('visibilitychange', () => { xr.drags.clear(); all().forEach((i) => { i.drag = false; i.anchor = null; }); if (s.visibilityState !== 'visible') kb.seen = true; else { pullText(); closing(); } });
    s.addEventListener('end', () => { all().forEach((i) => { i.drag = i.hot = false; }); xr.session = null; xr.drags.clear(); stopKeyboard(); applySound(); drawSettings(); gl.bindFramebuffer(gl.FRAMEBUFFER, null); layout(); render(); if (S.openAi) { S.openAi = false; openAi(); } });
    layout(); render(); last = performance.now(); s.requestAnimationFrame(frame);
  } catch (e) { console.error(e); $('xrmsg').textContent = t('No se ha podido iniciar: {0}', e.message); }
}

// ---------- Arranque ----------
async function start() {
  S.lang = [store.get('lang')].find((l) => Object.hasOwn(LANGS, l || '')) || pickLang(navigator.languages?.length ? navigator.languages : [navigator.language]);
  await setLang(S.lang); S.cfg = await api('/api/config').catch((e) => { if (e.status !== 404) throw e; });
  if (!S.cfg?.countries) { // página estática: la app trabaja sola en el navegador
    web = await import('./local.js'); const back = await web.returning(); S.cfg = await api('/api/config');
    Object.assign(PICKS.chatgpt, { connect: 'openrouter', page: 'OpenRouter', want: 'openai', note: PICKS.claude.note }); $('mebtn').hidden = $('find').hidden = !S.cfg.cloud; if (S.cfg.cloud) { $('mecodeform').hidden = $('mepair').hidden = true; $('mein').querySelector('.small').hidden = true; $('mename').type = 'email'; $('mename').maxLength = 200; document.querySelector('[for=mename]').dataset.t = 'Correo electrónico'; } $('aisafe').dataset.t = 'La clave se guarda solo en este navegador. No la uses en un dispositivo compartido y pon un límite de gasto.';
    if (back !== null) { S.text = sessionStorage.getItem('andoit.text') || ''; $('text').value = S.text; openAi().then(() => { AI.err = !!back; AI.msg = t(back || 'Conectado. Ya puedes crear cualquier proyecto.'); drawAi(); }); }
  }
  const eu = { 'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES', 'Africa/Ceuta': 'ES', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Rome': 'IT', 'Europe/Dublin': 'IE', 'Europe/Amsterdam': 'NL', 'America/Mexico_City': 'MX', 'Europe/Lisbon': 'PT', 'Europe/Andorra': 'AD', 'Europe/Brussels': 'BE', 'Europe/Vienna': 'AT', 'Asia/Kolkata': 'IN', 'Asia/Dhaka': 'BD', 'Asia/Jakarta': 'ID', 'Asia/Shanghai': 'CN', 'America/Sao_Paulo': 'BR', 'Europe/Moscow': 'RU' };
  const saved = store.get('country'), region = navigator.language.split('-')[1], guess = eu[Intl.DateTimeFormat().resolvedOptions().timeZone] || region;
  S.country = [saved, guess, 'XX'].find((c) => c && Object.hasOwn(S.cfg.countries, c));
  $('country').append(...Object.keys(S.cfg.countries).map((k) => el('option', { value: k }))); staticTexts();
  $('country').onchange = (e) => setCountry(e.target.value);
  $('text').oninput = (e) => { S.text = e.target.value; S.demo = ''; con.dirty = true; };
  $('form').onsubmit = (e) => { e.preventDefault(); if (S.text !== $('text').value) setText($('text').value); analyze(); };
  chrome(); staticTexts(); await loadMe(false); drawMe();
  before = store.get('before'); if (!before?.p?.components?.length) before = null; const p = store.get('project'); if (p?.components?.length && S.cfg.countries[p.country]) { setProject(p); localize(); S.demo = p.ex || ''; } else if (S.me.projects?.[0]) await openMine(S.me.projects[0].id); else render();
  const q0 = new URLSearchParams(location.search), ex = q0.get('ex'), known = [['Dron con cámara', 'dron'], ['Robot autónomo', 'robot'], ['Riego automático', 'riego'], ['Lámpara de escritorio', 'lámpara']].find((x) => x[1] === ex);
  const make = web && sessionStorage.getItem('andoit.make'), want = q0.get('open'); if (make) sessionStorage.removeItem('andoit.make');
  if (location.search) history.replaceState(history.state, '', location.pathname);
  if (known && web) { S.home = true; await example(...known); }
  else if (make) { if (sample()) leaveSample(); setText(make); $('text').value = S.text; analyze(); }
  else if (q0.has('new')) { if (sample()) leaveSample(); if (!isPhone) $('text').focus(); }
  else if (want) { const d = openDoc(want); if (d?.components?.length && S.cfg.countries[d.country]) { S.text = d.text || ''; $('text').value = S.text; setProject(d); localize(); } else if (S.me.name) await openMine(want); }
  if (q0.has('ai')) openAi(); else if (q0.has('set')) openSet();
  requestAnimationFrame(flat);
  const help = (k) => { S.help = k; $('xrmsg').textContent = t(k); }, OPEN = 'Abre esta página en el navegador de tus Meta Quest para entrar en realidad mixta.';
  if (!window.isSecureContext) help('Para usar el visor, abre la dirección que empieza por https://');
  else if (!navigator.xr) help(OPEN);
  else {
    const ok = await Promise.all([['ar', 'immersive-ar'], ['vr', 'immersive-vr']].map(async ([id, mode]) => {
      const yes = await navigator.xr.isSessionSupported(mode).catch(() => false);
      $(id).hidden = !yes; $(id).onclick = () => enter(mode); return yes;
    }));
    if (!ok.some(Boolean)) help(OPEN);
  }
  if (isPhone && window.isSecureContext) { $('ar').hidden = false; $('ar').onclick = enterCam; if (S.help === OPEN) { S.help = ''; $('xrmsg').textContent = ''; } }
  $('camend').onclick = () => leaveCam();
}
start().catch((e) => { console.error(e); if (S.cfg) say(e.message, true); else $('msg').textContent = e.message; });
