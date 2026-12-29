// Cuentas de usuario, sin dependencias. Contraseñas con scrypt; de las sesiones y códigos solo se guarda el resumen.
import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const sha = (s) => createHash('sha256').update(s).digest('hex');
const derive = (pw, salt) => new Promise((ok, no) => scrypt(String(pw).normalize('NFKC'), salt, 64, { N: 32768, r: 8, maxmem: 64 * 1024 * 1024 }, (e, k) => e ? no(e) : ok(k)));
const text = (s, n) => String(s ?? '').normalize('NFKC').replace(/[\p{C}<>]/gu, ' ').replace(/ +/g, ' ').trim().slice(0, n);
const DAYS = 90, BAD = 'Usuario o contraseña incorrectos.';
const DUMMY = randomBytes(16);
export class Users {
  constructor(dir) {
    this.dir = dir; this.file = join(dir, 'users.json'); this.pair = new Map();
    this.db = existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) : { users: {}, sessions: {} };
    for (const u of Object.values(this.db.users)) u.pid ||= randomBytes(8).toString('hex');
  }
  save() {
    mkdirSync(dirname(this.file), { recursive: true }); const now = Date.now(); for (const [k, s] of Object.entries(this.db.sessions)) if (s.until < now) delete this.db.sessions[k];
    writeFileSync(this.file + '.tmp', JSON.stringify(this.db), { mode: 0o600 }); renameSync(this.file + '.tmp', this.file);
  }
  find(name) { const n = String(name || '').normalize('NFKC').trim().toLowerCase(); return Object.values(this.db.users).find((u) => u.key === n); }
  session(uid) { const token = randomBytes(32).toString('base64url'); this.db.sessions[sha(token)] = { uid, until: Date.now() + DAYS * 864e5 }; this.save(); return token; }
  async register(name, pw) {
    const n = String(name || '').normalize('NFKC').trim();
    if (!/^[\p{L}\p{N}._@+-]{3,60}$/u.test(n) || String(pw || '').length < 8 || String(pw).length > 200) throw new Error('El usuario necesita al menos 3 letras y la contraseña, 8.');
    if (this.find(n)) throw new Error('Ese usuario ya existe.');
    const salt = randomBytes(16), hash = await derive(pw, salt); if (this.find(n)) throw new Error('Ese usuario ya existe.');
    const id = randomBytes(8).toString('hex'); this.db.users[id] = { id, pid: randomBytes(8).toString('hex'), name: n, key: n.toLowerCase(), salt: salt.toString('hex'), hash: hash.toString('hex'), created: new Date().toISOString() };
    return this.session(id);
  }
  async login(name, pw) {
    const u = this.find(name), k = await derive(String(pw || '').slice(0, 200), u ? Buffer.from(u.salt, 'hex') : DUMMY); // mismo tiempo exista o no el usuario
    if (!u || !timingSafeEqual(k, Buffer.from(u.hash, 'hex'))) throw new Error(BAD);
    return this.session(u.id);
  }
  of(token) { const s = token && this.db.sessions[sha(token)]; return s && s.until > Date.now() ? this.db.users[s.uid] || null : null; }
  logout(token) { if (token) { delete this.db.sessions[sha(token)]; this.save(); } }
  // ---------- Perfil: lo único que ven los demás es esta tarjeta ----------
  card(uid) { const u = uid && this.db.users[uid]; return u ? { pid: u.pid, name: u.shown || u.name, bio: u.bio || '', photo: u.photo ? `/photo/${u.pid}.jpg?v=${u.photo}` : '' } : null; }
  byPid(pid) { return Object.values(this.db.users).find((u) => u.pid === pid) || null; }
  profile(u, { shown, bio, dm }) { u.shown = text(shown, 40) || u.name; u.bio = text(bio, 300); u.dm = !!dm; this.save(); }
  photoFile(pid) { return join(this.dir, 'photo', pid + '.jpg'); }
  async photo(u, image) {
    if (!image) { u.photo = 0; this.save(); return rm(this.photoFile(u.pid), { force: true }); }
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(image), b = m && Buffer.from(m[1], 'base64'); if (!b || b.length > 200000 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) throw new Error('La imagen no es válida.');
    await mkdir(join(this.dir, 'photo'), { recursive: true }); await writeFile(this.photoFile(u.pid), b); u.photo = Date.now(); this.save();
  }
  async password(u, old, pw, token) { // cierra las demás sesiones
    if (!timingSafeEqual(await derive(String(old || '').slice(0, 200), Buffer.from(u.salt, 'hex')), Buffer.from(u.hash, 'hex'))) throw new Error(BAD);
    if (String(pw || '').length < 8 || String(pw).length > 200) throw new Error('El usuario necesita al menos 3 letras y la contraseña, 8.');
    const salt = randomBytes(16); u.hash = (await derive(pw, salt)).toString('hex'); u.salt = salt.toString('hex'); const keep = sha(token); for (const [k, s] of Object.entries(this.db.sessions)) if (s.uid === u.id && k !== keep) delete this.db.sessions[k]; this.save();
  }
  member(u) { u.member = true; this.save(); }
  // Código de un solo uso para entrar en el visor sin escribir la contraseña.
  code(uid) { for (const [k, v] of this.pair) if (v.uid === uid || v.until < Date.now()) this.pair.delete(k); const c = String(randomInt(1e7, 1e8)); this.pair.set(sha(c), { uid, until: Date.now() + 300000 }); return c; }
  redeem(c) { const k = sha(String(c || '').replace(/\D/g, '')), p = this.pair.get(k); this.pair.delete(k); if (!p || p.until < Date.now() || !this.db.users[p.uid]) throw new Error('El código no es válido o ha caducado.'); return this.session(p.uid); }
  async remove(uid) { const u = this.db.users[uid]; if (u) await rm(this.photoFile(u.pid), { force: true }); delete this.db.users[uid]; for (const [k, s] of Object.entries(this.db.sessions)) if (s.uid === uid) delete this.db.sessions[k]; this.save(); await rm(this.folder(uid), { recursive: true, force: true }); }
  // Proyectos guardados
  folder(uid) { return join(this.dir, 'projects', uid); }
  async list(uid) {
    const out = []; for (const f of await readdir(this.folder(uid)).catch(() => [])) if (/^[a-z0-9]{8,24}\.json$/.test(f)) try { const p = JSON.parse(await readFile(join(this.folder(uid), f), 'utf8')); out.push({ id: p.id, title: p.title, at: p.at }); } catch { /* archivo dañado */ }
    return out.sort((a, b) => b.at - a.at);
  }
  async get(uid, id) { try { return JSON.parse(await readFile(join(this.folder(uid), id + '.json'), 'utf8')); } catch { return null; } }
  async put(uid, p) { if (!await this.get(uid, p.id) && (await this.list(uid)).length >= 60) throw new Error('El objetivo está fuera del margen permitido.'); await mkdir(this.folder(uid), { recursive: true }); await writeFile(join(this.folder(uid), p.id + '.json'), JSON.stringify(p)); }
  async drop(uid, id) { await rm(join(this.folder(uid), id + '.json'), { force: true }); }
}
