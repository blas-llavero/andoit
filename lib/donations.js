import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { mailOn, sendMail } from './mail.js';
import { translator } from './i18n.js';

const env = process.env;
export const paymentsOn = () => !!(env.STRIPE_SECRET_KEY && env.ORGANIZER_NAME);
// Comisiones estándar por pago con tarjeta (revísalas en stripe.com/es/pricing).
export const FEES = { EUR: [0.015, 25], USD: [0.029, 30] };
const BILLING = 0.007; // Stripe Billing, solo en las aportaciones mensuales
export const VIDEO_DAYS = Math.max(1, Math.round(+env.VIDEO_DAYS) || 180);
export const GOAL_YEARS = Math.max(1, Math.round(+env.GOAL_YEARS) || 4), WAIT = 30; // años para reunir el dinero; días para decidir después
const years = (from, n) => { const d = new Date(from); d.setUTCFullYear(d.getUTCFullYear() + n); return d.toISOString(); };
const DAY = 864e5, MAX = 99999999; // máximo que admite Stripe en un solo cargo
export const cleanName = (n) => String(n ?? '').normalize('NFKC').replace(/[\p{C}<>]/gu, '').trim().slice(0, 40);
export const netOf = (cents, currency) => Math.max(0, cents - Math.ceil(cents * FEES[currency][0]) - FEES[currency][1]);

const day = (d, l) => new Intl.DateTimeFormat(l, { dateStyle: 'long' }).format(new Date(d));
export const amountOf = (v) => { const n = Math.round(parseFloat(String(v ?? '').replace(',', '.')) * 100); return n >= 100 && n <= MAX ? n : 0; };

// Datos de quien aporta que acompañan al pago. part: componente elegido; pub: se muestra con su perfil.
const giver = (m) => ({ uid: m.uid, name: m.name, lang: m.lang, ...(m.pub && { pub: true }), ...(/^\d+$/.test(m.part ?? '') && { part: +m.part }) });
export class Donations {
  onEvent() {} // lo sustituye lib/social.js
  card() { return null; }
  constructor(file) {
    this.file = file;
    this.db = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { campaigns: {} };
    for (const c of this.all()) if (c.rules) c.endsAt ||= years(c.created, GOAL_YEARS);
  }
  save() {
    mkdirSync(dirname(this.file), { recursive: true });
    writeFileSync(this.file + '.tmp', JSON.stringify(this.db, null, 1));
    renameSync(this.file + '.tmp', this.file);
  }
  create(data) {
    const id = randomBytes(6).toString('hex');
    this.db.campaigns[id] = { ...data, id, live: paymentsOn(), created: new Date().toISOString(), ...(data.rules && { endsAt: years(Date.now(), GOAL_YEARS) }), donations: [] };
    this.save();
    return this.view(id);
  }
  // Un proyecto con aportaciones conserva su objetivo; solo cambian los textos y la imagen.
  update(id, data) {
    const c = this.db.campaigns[id], { goalCents, currency, parts, ...texts } = data;
    Object.assign(c, texts, c.donations.length ? {} : { goalCents, currency, parts }); this.save(); return this.view(id);
  }
  get(id) { return Object.hasOwn(this.db.campaigns, id) ? this.db.campaigns[id] : null; }
  all() { return Object.values(this.db.campaigns); }
  projects() { return this.all().filter((c) => c.kind === 'project' && c.listed && !['pending', 'rejected', 'refunding', 'refunded'].includes(this.state(c))).map((c) => this.view(c.id)).sort((a, b) => a.done - b.done || b.created.localeCompare(a.created)); }
  kept(c) { return c.donations.filter((d) => !d.refund && !d.back); }
  net(c) { return this.kept(c).reduce((s, d) => s + d.net, 0); }
  // pending/rejected → open → funded → review → done; open → expired → asking → open; o refunding → refunded
  state(c) {
    if (c.refund) return c.donations.every((d) => d.refund?.status === 'succeeded') ? 'refunded' : 'refunding';
    if (c.approved === false) return c.rejected ? 'rejected' : 'pending';
    if (c.video?.status === 'ok') return 'done';
    if (c.video?.status === 'review') return 'review';
    if (c.expiredAt && !c.fundedAt) return c.ask ? 'asking' : 'expired';
    return c.fundedAt ? 'funded' : this.net(c) >= c.goalCents ? 'closed' : 'open';
  }
  nameOf(d) { return d.pub && this.card(d.uid)?.name || d.name || ''; }
  // Solo lo que puede ver cualquiera: ni cuentas, ni referencias de pago.
  view(id) {
    const c = this.get(id); if (!c) return null;
    const { donations, subs, owner, refund, rejected, approved, video, ask, cheered, mail, ...rest } = c, state = this.state(c), list = refund ? donations : this.kept(c);
    const gross = list.reduce((s, d) => s + d.cents, 0), net = list.reduce((s, d) => s + d.net, 0); // net: lo que llega tras comisiones
    // Lo aportado a un componente va a ese componente; el resto y lo que sobre los cubre por orden.
    const own = (rest.parts || []).map((p, i) => list.reduce((s, d) => s + (d.part === i ? d.net : 0), 0)); let left = net - own.reduce((s, v, i) => s + Math.min(v, rest.parts[i].cents), 0);
    const parts = rest.parts?.map((p, i) => { const had = Math.min(own[i], p.cents), more = Math.min(left, p.cents - had); left -= more; return { ...p, got: had + more, funded: had + more >= p.cents, by: [...new Set(list.filter((d) => d.part === i).map((d) => this.nameOf(d)))] }; });
    const by = new Map(), active = new Set((subs || []).filter((x) => x.status === 'active').map((x) => x.id));
    for (const d of list) { const k = d.name ? (d.uid || '') + '|' + d.name : d.ref, card = d.pub ? this.card(d.uid) : null, x = by.get(k) || { name: this.nameOf(d), ...(card && { pid: card.pid, photo: card.photo }), cents: 0, monthly: false, at: d.at }; x.cents += d.cents; x.monthly ||= active.has(d.sub); if (d.at > x.at) x.at = d.at; by.set(k, x); }
    const done = !!c.fundedAt || net >= c.goalCents;
    return { ...rest, ...(owner && this.card(owner) && { ownerName: this.card(owner).name }), ...(ask && { ask: { until: ask.until, endsAt: ask.endsAt, message: ask.message } }), ...(c.expiredAt && { decideBy: new Date(Date.parse(c.expiredAt) + WAIT * DAY).toISOString() }), parts, gross, net, state, donors: donations.length, done, supporters: [...by.values()].sort((a, b) => b.at.localeCompare(a.at)),
      missing: done ? 0 : c.goalCents - net, remaining: Math.ceil((done ? 0 : c.goalCents - net) / netOf(100, c.currency)) };
  }
  add(id, ref, cents, { pi, sub, uid, name, lang, pub, part } = {}, at = Date.now()) {
    const c = this.get(id);
    if (!c || !ref || !(cents > 0) || c.donations.some((d) => d.ref === ref)) return;
    c.donations.push({ ref, cents, net: Math.max(0, netOf(cents, c.currency) - (sub ? Math.ceil(cents * BILLING) : 0)), at: new Date(at).toISOString(), ...(pi && { pi }), ...(sub && { sub }), ...(uid && { uid }), ...(name && { name }), ...(lang && { lang }), ...(pub && uid && { pub: true }), ...(c.parts?.[part] && { part }), ...(c.ask && { vote: 'keep' }) });
    const before = !!c.fundedAt || c.cheered || this.net(c) - c.donations.at(-1).net >= c.goalCents; this.onEvent('gift', c, { uid, name: this.nameOf(c.donations.at(-1)), cents });
    if (c.rules && !c.fundedAt && !c.refund && this.net(c) >= c.goalCents) { c.fundedAt = new Date(at).toISOString(); c.dueAt = new Date(at + c.videoDays * DAY).toISOString(); this.closeAsk(c); delete c.expiredAt; }
    if (!before && !c.refund && this.net(c) >= c.goalCents) { c.cheered = true; if (c.live && mailOn()) c.mail = true; this.onEvent('funded', c); }
    this.save(); this.kick();
  }
  addSub(c, x) { c.subs ||= []; if (!x.id || c.subs.some((y) => y.id === x.id)) return; c.subs.push({ ...x, status: 'active', at: new Date().toISOString() }); this.save(); this.kick(); }
  donate(id, cents, who, monthly) { // simulación
    const c = this.get(id), ref = 'sim-' + randomBytes(8).toString('hex'); if (monthly) this.addSub(c, { id: ref, cents, ...who });
    this.add(id, ref + '-1', cents, { ...who, sub: monthly ? ref : undefined });
  }
  // Aportaciones de una persona, y si algo impide borrar su cuenta.
  mine(uid) { return this.all().filter((c) => c.donations.some((d) => d.uid === uid) || c.subs?.some((x) => x.uid === uid)).map((c) => ({ ...this.view(c.id), given: c.donations.filter((d) => d.uid === uid).reduce((s, d) => s + d.cents, 0), subs: (c.subs || []).filter((x) => x.uid === uid && x.status === 'active').map(({ id, cents }) => ({ id, cents })) })); }
  owned(uid) { return this.all().filter((c) => c.owner === uid).map((c) => this.view(c.id)).sort((a, b) => b.created.localeCompare(a.created)); }
  busy(uid) { return this.all().some((c) => c.owner === uid && c.donations.length && !['done', 'refunded'].includes(this.state(c)) || c.subs?.some((x) => x.uid === uid && x.status === 'active')); }
  forget(uid) { for (const c of this.all()) { if (c.owner === uid) { c.owner = null; c.ownerName = ''; if (!c.donations.length) c.listed = false; } for (const d of [...c.donations, ...(c.subs || [])]) if (d.uid === uid) { delete d.uid; delete d.name; delete d.pub; } } this.save(); }

  // ---------- Pedir más tiempo ----------
  // Cada persona decide si mantiene su aportación. A quien no contesta se le devuelve: el plazo que aceptó ya ha terminado.
  askMore(id, n, message, origin, lang, now = Date.now()) {
    const c = this.get(id); if (this.state(c) !== 'expired') return false; const endsAt = years(now, n);
    if (!this.kept(c).length) { c.endsAt = endsAt; delete c.expiredAt; this.save(); return true; }
    c.ask = { at: new Date(now).toISOString(), until: new Date(now + WAIT * DAY).toISOString(), endsAt, message, origin, lang };
    const keys = new Map(); for (const d of this.kept(c)) { const k = d.uid || d.ref; if (!keys.has(k)) keys.set(k, randomBytes(18).toString('base64url')); d.key = keys.get(k); delete d.vote; delete d.told; }
    this.onEvent('ask', c);
    this.save(); this.kick(); return true;
  }
  asked(c, { uid, key }) { return c?.ask ? this.kept(c).filter((d) => key && d.key === key || uid && d.uid === uid) : []; }
  vote(id, who, keep) {
    const c = this.get(id), l = this.asked(c, who); if (!l.length) return false;
    for (const d of l) { d.vote = keep ? 'keep' : 'back'; if (!keep) d.back = true; } this.save(); this.kick(); return true;
  }
  closeAsk(c) { if (!c.ask) return; delete c.ask; for (const d of c.donations) { delete d.key; delete d.mail; delete d.told; delete d.vote; } }
  async mailOf(d) { return /^cs_/.test(d.ref) ? (await this.stripe('/v1/checkout/sessions/' + d.ref)).customer_details?.email : (await this.stripe('/v1/invoices/' + d.ref)).customer_email; }
  // Avisa por correo. Sin SMTP, guarda los enlaces para que quien administra los envíe a mano.
  async tell(c, now) {
    const done = new Set(c.donations.filter((d) => d.told).map((d) => d.key));
    for (const d of this.kept(c)) {
      if (!c.live || d.vote || d.told || !d.key || d.next > now) continue;
      if (done.has(d.key)) { d.told = true; continue; }
      try {
        d.mail ||= await this.mailOf(d) || '-'; const l = d.lang || c.ask.lang, t = translator(l);
        if (d.mail !== '-') { if (!mailOn()) continue; await sendMail(d.mail, `Andoit: ${c.name}`, `${t('El proyecto «{0}», al que aportaste, no ha reunido el dinero a tiempo y pide más plazo, hasta el {1}.', c.name, day(c.ask.endsAt, l))}\n\n${c.ask.message}\n\n${t('Elige si mantienes tu aportación o la recuperas. Si no contestas antes del {0}, se te devolverá.', day(c.ask.until, l))}\n${this.link(c, d, l)}\n`); }
        d.told = true; delete d.mail; done.add(d.key);
      } catch (e) { console.error('Aviso', c.id, e.message); d.next = now + DAY / 4; }
      this.save();
    }
  }
  link(c, d, l) { return `${c.ask.origin}/c/${c.id}?lang=${l}&k=${d.key}`; }
  untold(c) { return c.ask && !mailOn() ? [...new Map(this.kept(c).filter((d) => d.mail && d.mail !== '-' && !d.vote).map((d) => [d.key, `${d.mail}  ${this.link(c, d, d.lang || c.ask.lang)}`])).values()] : []; }

  // ---------- Vídeo, devoluciones y tareas periódicas ----------
  setVideo(id, file, trusted) { const c = this.get(id); c.video = { ...file, status: trusted ? 'ok' : 'review', at: new Date().toISOString() }; delete c.note; if (trusted) this.onEvent('done', c); this.save(); }
  judgeVideo(id, ok, note) {
    const c = this.get(id); if (c.video?.status !== 'review') return; c.video.status = ok ? 'ok' : 'no'; c.note = ok ? '' : cleanName(note) || '—'; if (ok) this.onEvent('done', c);
    if (!ok && c.dueAt) c.dueAt = new Date(Math.max(Date.parse(c.dueAt), Date.now() + 14 * DAY)).toISOString(); // margen para repetirlo
    this.save();
  }
  refundAll(id, why) { const c = this.get(id); if (!c.refund) this.onEvent('refund', c); c.refund ||= { at: new Date().toISOString(), why }; for (const d of c.donations) if (d.refund?.status === 'failed') { delete d.refund; delete d.next; } this.save(); this.kick(); }
  async endSub(c, x) {
    if (c.live) try { await this.stripe('/v1/subscriptions/' + x.id, null, 'DELETE'); } catch (e) { if (e.code !== 'resource_missing') throw e; }
    x.status = 'ended'; this.save();
  }
  async cancelSub(id, sub, uid) { const c = this.get(id), x = c?.subs?.find((y) => y.id === sub && y.uid === uid); if (x?.status === 'active') await this.endSub(c, x); }
  async paymentOf(d) {
    if (d.pi) return d.pi;
    if (/^cs_/.test(d.ref)) return (await this.stripe('/v1/checkout/sessions/' + d.ref)).payment_intent;
    return (await this.stripe('/v1/invoice_payments?limit=1&invoice=' + encodeURIComponent(d.ref))).data?.[0]?.payment?.payment_intent;
  }
  async giveBack(c, d, now) {
    if (d.refund?.status === 'succeeded' || d.refund?.status === 'failed' || d.next > now) return;
    const at = new Date(now).toISOString();
    if (!c.live) d.refund = { status: 'succeeded', at };
    else try {
      if (d.refund?.id) { const r = await this.stripe('/v1/refunds/' + d.refund.id); d.refund.status = r.status === 'canceled' ? 'failed' : r.status; }
      else {
        d.pi = await this.paymentOf(d); d.tries = (d.tries || 0) + 1;
        const r = await this.stripe('/v1/refunds', { payment_intent: d.pi, 'metadata[campaign]': c.id }, 'POST', `andoit-${c.id}-${d.ref}-${d.tries}`);
        d.refund = { id: r.id, status: r.status, at };
      }
      if (d.refund.status !== 'succeeded') d.next = now + DAY / 4;
    } catch (e) { if (e.code === 'charge_already_refunded') d.refund = { status: 'succeeded', at }; else d.next = now + DAY / 4; }
    this.save();
  }
  // Al conseguir el objetivo, da las gracias por correo también a quien aportó sin cuenta.
  async cheer(c, now) {
    const sent = new Set();
    for (const d of this.kept(c)) { if (d.hi || d.hiNext > now) continue; try { const to = await this.mailOf(d), l = d.lang || 'es'; if (to && !sent.has(to)) { await sendMail(to, `Andoit: ${c.name}`, translator(l)('¡Conseguido! «{0}» ya tiene todo el dinero gracias a quienes habéis aportado.', c.name) + (env.PUBLIC_URL ? `\n\n${env.PUBLIC_URL.replace(/\/$/, '')}/c/${c.id}?lang=${l}` : '') + '\n'); sent.add(to); } d.hi = true; } catch (e) { console.error('Correo', c.id, e.message); d.hiNext = now + DAY / 4; } }
    if (this.kept(c).every((d) => d.hi)) delete c.mail; this.save();
  }
  async tick(now = Date.now()) {
    if (this.running) { this.again = true; return; } this.running = true;
    try {
      do { this.again = false; for (const c of this.all()) await this.look(c, now).catch((e) => console.error('Tarea', c.id, e.message)); } while (this.again);
    } finally { this.running = false; }
  }
  async look(c, now) {
    if (c.live && !env.STRIPE_SECRET_KEY) return;
    // Pasó el plazo sin vídeo: se devuelve todo. Un vídeo en revisión detiene el plazo.
    if (this.state(c) === 'funded' && c.rules && now > Date.parse(c.dueAt)) { c.refund = { at: new Date(now).toISOString(), why: 'video' }; this.onEvent('refund', c); this.save(); }
    if (c.approved !== false && this.state(c) === 'open' && c.endsAt && now > Date.parse(c.endsAt)) { c.expiredAt = new Date(now).toISOString(); this.save(); }
    if (this.state(c) === 'expired' && now > Date.parse(c.expiredAt) + WAIT * DAY) { c.refund = { at: new Date(now).toISOString(), why: 'time' }; this.onEvent('refund', c); this.save(); }
    if (this.state(c) === 'asking') {
      const l = this.kept(c);
      if (now > Date.parse(c.ask.until) || l.every((d) => d.vote)) {
        const kept = l.filter((d) => d.vote === 'keep'); for (const d of l) if (d.vote !== 'keep') d.back = true;
        if (kept.length) { c.endsAt = c.ask.endsAt; delete c.expiredAt; } else { c.refund = { at: new Date(now).toISOString(), why: 'time' }; this.onEvent('refund', c); }
        this.closeAsk(c); this.save();
      } else await this.tell(c, now);
    }
    if (c.mail) await this.cheer(c, now);
    for (const x of c.subs || []) {
      if (x.status !== 'active') continue;
      if (c.fundedAt || c.refund || c.expiredAt || c.donations.some((d) => d.back && d.sub === x.id)) { await this.endSub(c, x).catch((e) => console.error('Suscripción', x.id, e.message)); continue; }
      if (now - (x.seen || 0) < DAY / 4) continue; x.seen = now;
      if (!c.live) { const last = Math.max(...c.donations.filter((d) => d.sub === x.id).map((d) => Date.parse(d.at)), Date.parse(x.at)); if (now - last > 30 * DAY) this.add(c.id, x.id + '-' + now, x.cents, { ...giver(x), sub: x.id }, now); continue; }
      // Sin webhook también se cuentan los cobros mensuales.
      const inv = await this.stripe(`/v1/invoices?limit=24&status=paid&subscription=${encodeURIComponent(x.id)}`); for (const i of inv.data) this.add(c.id, i.id, i.amount_paid, { ...giver(x), sub: x.id }, i.created * 1000);
      if (['canceled', 'incomplete_expired', 'unpaid'].includes((await this.stripe('/v1/subscriptions/' + x.id)).status)) x.status = 'ended'; this.save();
    }
    for (const d of c.donations) if (c.refund || d.back) await this.giveBack(c, d, now);
  }
  kick() { if (!this.auto) return; clearTimeout(this.timer); this.timer = setTimeout(() => this.tick(), 200); }
  start() { this.auto = true; this.kick(); setInterval(() => this.tick(), 36e5).unref(); }
  async stripe(path, form, method = form ? 'POST' : 'GET', once) {
    const r = await fetch((env.STRIPE_API || 'https://api.stripe.com') + path, {
      method, signal: AbortSignal.timeout(20000),
      headers: { authorization: 'Bearer ' + env.STRIPE_SECRET_KEY, 'stripe-version': '2025-03-31.basil', ...(once && { 'idempotency-key': once }), ...(form && { 'content-type': 'application/x-www-form-urlencoded' }) },
      body: form ? new URLSearchParams(form) : undefined
    });
    const j = await r.json();
    if (!r.ok) { console.error('Stripe', r.status, j.error?.message); throw Object.assign(new Error('Algo ha fallado.'), { code: j.error?.code }); }
    return j;
  }
  async checkout(id, origin, lang, title, { cents = 100, monthly = false, uid = '', name = '', pub, part } = {}) {
    const c = this.view(id), meta = { campaign: id, uid, name, lang, pub: pub ? '1' : '', part: part === undefined ? '' : String(part) }, at = (k) => Object.fromEntries(Object.entries(meta).filter(([, v]) => v).map(([n, v]) => [`${k}[${n}]`, v]));
    const s = await this.stripe('/v1/checkout/sessions', {
      mode: monthly ? 'subscription' : 'payment', ...(monthly ? at('subscription_data[metadata]') : { submit_type: 'donate' }), ...at('metadata'),
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': c.currency.toLowerCase(),
      'line_items[0][price_data][unit_amount]': String(cents),
      'line_items[0][price_data][product_data][name]': title,
      ...(monthly && { 'line_items[0][price_data][recurring][interval]': 'month' }),
      expires_at: String(Math.floor(Date.now() / 1000) + 1860), // evita pagos cuando el proyecto ya se ha cerrado
      success_url: `${origin}/c/${id}?lang=${lang}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/c/${id}?lang=${lang}`
    });
    return s.url;
  }
  record(s) {
    const m = s?.metadata || {}, c = this.get(m.campaign || ''); if (!c || s.payment_status !== 'paid' || s.currency !== c.currency.toLowerCase()) return;
    const who = giver(m);
    if (s.mode === 'subscription') { this.addSub(c, { id: s.subscription, cents: s.amount_total, ...who }); this.add(c.id, s.invoice, s.amount_total, { sub: s.subscription, ...who }); }
    else this.add(c.id, s.id, s.amount_total, { pi: s.payment_intent, ...who });
  }
  invoice(i) {
    const p = i.parent?.subscription_details || i.subscription_details || {}, sub = p.subscription || i.subscription, m = p.metadata || {}, c = this.get(m.campaign || '');
    if (!c || !sub || i.currency !== c.currency.toLowerCase()) return; const who = giver(m);
    this.addSub(c, { id: sub, cents: i.amount_paid, ...who }); this.add(c.id, i.id, i.amount_paid, { sub, ...who });
  }
  // Al volver del pago se pregunta a Stripe; nunca se confía en la dirección del navegador.
  async confirm(sessionId) {
    if (/^cs_[A-Za-z0-9_]+$/.test(sessionId)) this.record(await this.stripe('/v1/checkout/sessions/' + sessionId));
  }
  webhook(raw, header = '') {
    const secret = env.STRIPE_WEBHOOK_SECRET;
    const parts = header.split(',').map((x) => x.split('='));
    const t = parts.find((p) => p[0] === 't')?.[1];
    if (!secret || !t || Math.abs(Date.now() / 1000 - t) > 300) return false;
    const want = Buffer.from(createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex'));
    if (!parts.some((p) => p[0] === 'v1' && p[1].length === want.length && timingSafeEqual(Buffer.from(p[1]), want))) return false;
    const ev = JSON.parse(raw);
    if (/^checkout\.session\.(completed|async_payment_succeeded)$/.test(ev.type)) this.record(ev.data.object);
    if (ev.type === 'invoice.paid') this.invoice(ev.data.object);
    if (ev.type === 'customer.subscription.deleted') for (const c of this.all()) for (const x of c.subs || []) if (x.id === ev.data.object.id) { x.status = 'ended'; this.save(); }
    return true;
  }
}
