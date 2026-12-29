// Grupos de cada proyecto: seguidores, comentarios, avisos y mensajes privados. Todo en data/social.json.
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

const id = () => randomBytes(6).toString('hex'), now = () => new Date().toISOString();
const clean = (s, n) => String(s ?? '').normalize('NFC').replace(/[^\P{C}\n]/gu, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, n);
const pair = (a, b) => [a, b].sort().join('|');
export class Social {
  constructor(file, donations, users) {
    Object.assign(this, { file, donations, users }); const d = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
    this.db = { follows: {}, comments: {}, notes: {}, dms: {}, blocks: {}, ...d };
    donations.onEvent = (type, c, x) => this.event(type, c, x);
  }
  save() { mkdirSync(dirname(this.file), { recursive: true }); writeFileSync(this.file + '.tmp', JSON.stringify(this.db), { mode: 0o600 }); renameSync(this.file + '.tmp', this.file); }

  // ---------- Avisos ----------
  note(uid, type, x) { if (!uid || !this.users.db.users[uid]) return; const l = this.db.notes[uid] ||= []; l.unshift({ type, at: now(), ...x }); l.length = Math.min(l.length, 200); }
  notes(uid) { return (this.db.notes[uid] || []).map((n) => { const c = n.cid && this.donations.get(n.cid); return { ...n, project: c?.name, from: this.users.card(n.from), who: n.who }; }).filter((n) => !n.cid || n.project); }
  unread(uid) { return (this.db.notes[uid] || []).filter((n) => !n.read).length; }
  seen(uid) { for (const n of this.db.notes[uid] || []) n.read = true; this.save(); }
  event(type, c, x = {}) {
    if (type === 'gift') { if (c.owner && c.owner !== x.uid) this.note(c.owner, 'gift', { cid: c.id, who: x.name || '', cents: x.cents, cur: c.currency }); }
    else for (const uid of type === 'ask' ? this.donors(c) : this.everyone(c)) this.note(uid, type, { cid: c.id });
    this.save();
  }

  // ---------- Grupo ----------
  donors(c) { return new Set(c.donations.filter((d) => d.uid).map((d) => d.uid)); }
  everyone(c) { return new Set([...(c.owner ? [c.owner] : []), ...this.donors(c), ...(this.db.follows[c.id] || [])]); }
  follows(cid, uid) { return (this.db.follows[cid] || []).includes(uid); }
  follow(cid, uid, on) { const s = new Set(this.db.follows[cid]); on ? s.add(uid) : s.delete(uid); this.db.follows[cid] = [...s]; this.save(); }
  groups(uid) { return this.donations.all().filter((c) => this.everyone(c).has(uid)).map((c) => ({ ...this.donations.view(c.id), role: c.owner === uid ? 'owner' : this.donors(c).has(uid) ? 'donor' : 'fan', count: this.members(c).length })); }
  // Quien aportó de forma anónima no aparece, aunque tenga cuenta.
  members(c) {
    const m = new Map(), add = (uid, role) => { const k = this.users.card(uid); if (k && !m.has(uid)) m.set(uid, { ...k, uid, role }); };
    add(c.owner, 'owner'); for (const d of c.donations) if (d.pub) add(d.uid, 'donor'); for (const uid of this.db.follows[c.id] || []) add(uid, 'fan'); return [...m.values()];
  }

  // ---------- Comentarios ----------
  canComment(c, uid) { return !!uid && (c.owner === uid || this.donors(c).has(uid)); }
  comments(cid) { const c = this.donations.get(cid); return (this.db.comments[cid] || []).map((x) => ({ id: x.id, reply: x.reply, text: x.text, at: x.at, author: this.users.card(x.uid), uid: x.uid, manager: !!x.uid && x.uid === c.owner })); }
  comment(c, uid, text, reply) {
    text = clean(text, 1000); const l = this.db.comments[c.id] ||= [], up = reply && l.find((x) => x.id === reply); if (!text || reply && !up || l.length >= 5000) return false;
    l.push({ id: id(), uid, text, at: now(), ...(up && { reply: up.reply || up.id }) }); const told = new Set([uid]), tell = (to, type) => { if (to && !told.has(to) && !this.blocked(to, uid)) { told.add(to); this.note(to, type, { cid: c.id, from: uid }); } };
    if (up) { tell(up.uid, 'reply'); for (const x of l) if (x.reply === (up.reply || up.id) || x.id === up.reply) tell(x.uid, 'reply'); }
    if (uid === c.owner && !up) for (const to of this.everyone(c)) tell(to, 'update'); else tell(c.owner, 'comment');
    this.save(); return true;
  }
  erase(c, uid, cid, admin) { const x = (this.db.comments[c.id] || []).find((y) => y.id === cid); if (!x || !(admin || x.uid === uid || c.owner === uid)) return false; x.text = ''; x.uid = null; this.save(); return true; }

  // ---------- Mensajes privados ----------
  blocked(by, who) { return (this.db.blocks[by] || []).includes(who); }
  block(by, who, on) { const s = new Set(this.db.blocks[by]); on ? s.add(who) : s.delete(who); this.db.blocks[by] = [...s]; this.save(); }
  chat(a, b) { return this.db.dms[pair(a, b)] || []; }
  chats(uid) { return Object.entries(this.db.dms).filter(([k]) => k.split('|').includes(uid)).map(([k, l]) => ({ who: this.users.card(k.split('|').find((x) => x !== uid)), last: l.at(-1), fresh: l.some((m) => m.from !== uid && !m.read) })).filter((x) => x.who && x.last).sort((a, b) => b.last.at.localeCompare(a.last.at)); }
  // Se puede escribir a quien comparte un grupo contigo y se deja ver en él, o a quien ya te escribió.
  why(from, to) {
    if (from === to) return 'no'; const u = this.users.db.users[to]; if (!u) return 'no'; if (this.blocked(to, from) || this.blocked(from, to)) return 'off';
    if (this.chat(from, to).some((m) => m.from === to)) return ''; if (u.dm === false) return 'off';
    return this.donations.all().some((c) => this.everyone(c).has(from) && this.members(c).some((m) => m.uid === to)) ? '' : 'far';
  }
  send(from, to, text) { text = clean(text, 2000); if (!text) return false; const l = this.db.dms[pair(from, to)] ||= []; l.push({ from, text, at: now() }); if (l.length > 1000) l.shift();
    const n = this.db.notes[to] || []; if (!n.some((x) => x.type === 'dm' && x.from === from && !x.read)) this.note(to, 'dm', { from }); this.save(); return true; }
  open(uid, other) { let ch = false; for (const m of this.chat(uid, other)) if (m.from !== uid && !m.read) { m.read = true; ch = true; } for (const n of this.db.notes[uid] || []) if (n.type === 'dm' && n.from === other && !n.read) { n.read = true; ch = true; } if (ch) this.save(); }
  forget(uid) {
    const d = this.db; delete d.notes[uid]; delete d.blocks[uid]; for (const l of Object.values(d.notes)) for (const n of l) if (n.from === uid) n.from = null;
    for (const k of Object.keys(d.follows)) d.follows[k] = d.follows[k].filter((x) => x !== uid); for (const k of Object.keys(d.dms)) if (k.split('|').includes(uid)) delete d.dms[k];
    for (const l of Object.values(d.comments)) for (const x of l) if (x.uid === uid) { x.uid = null; x.text = ''; } this.save();
  }
}
