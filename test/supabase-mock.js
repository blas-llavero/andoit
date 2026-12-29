// Imita lo justo de Supabase (cuentas y RPC) sobre un PostgreSQL local para probar supabase/schema.sql. Solo para pruebas.
import http from 'node:http';
import { execFile } from 'node:child_process';
const ARGS = ['-h', process.env.PGHOST || '/tmp', '-p', process.env.PGPORT || '5499', '-U', 'postgres', '-qtAX', '-v', 'ON_ERROR_STOP=1', '-v', 'VERBOSITY=verbose'];
export const sql = (q, v = {}) => new Promise((ok, no) => { const p = execFile('psql', [...ARGS, ...Object.entries(v).flatMap(([k, x]) => ['-v', `${k}=${x}`])], { maxBuffer: 5e7 }, (e, out, err) => e ? no(new Error(err)) : ok(out.trim())); p.stdin.end(q); });
export function mock(port) {
  const ses = new Map(), give = (id, email) => { const a = 'a' + Math.random().toString(36).slice(2), r = 'r' + Math.random().toString(36).slice(2); ses.set(a, id); ses.set(r, { id, email }); return { access_token: a, refresh_token: r, expires_in: 3600, user: { id, email } }; };
  const srv = http.createServer(async (q, s) => {
    const send = (c, j) => { s.writeHead(c, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }); s.end(c === 204 ? '' : JSON.stringify(j)); };
    if (q.method === 'OPTIONS') return send(204); let d = ''; for await (const c of q) d += c; const b = d ? JSON.parse(d) : {}, u = new URL(q.url, 'http://x'), tok = (q.headers.authorization || '').slice(7), who = ses.get(tok);
    try {
      if (!q.headers.apikey) return send(401, {}); if (tok && !who) return send(401, { code: 'PGRST301', message: 'JWT expired' });
      if (u.pathname === '/auth/v1/signup') { if (await sql("select 1 from auth.users where email=lower(:'e')", { e: b.email })) return send(422, { code: 422, error_code: 'user_already_exists' }); const id = await sql("insert into auth.users(email,pw,raw_user_meta_data) values (lower(:'e'),:'p',:'m') returning id", { e: b.email, p: b.password, m: JSON.stringify(b.data || {}) }); return send(200, give(id, b.email)); }
      if (u.pathname === '/auth/v1/token') { if (u.searchParams.get('grant_type') === 'refresh_token') { const r = ses.get(b.refresh_token); if (!r) return send(400, { error_code: 'refresh_token_not_found' }); ses.delete(b.refresh_token); return send(200, give(r.id, r.email)); } const id = await sql("select id from auth.users where email=lower(:'e') and pw=:'p'", { e: b.email, p: b.password }); return id ? send(200, give(id, b.email)) : send(400, { error_code: 'invalid_credentials' }); }
      if (u.pathname === '/auth/v1/logout') { ses.delete(tok); return send(204); }
      if (u.pathname === '/auth/v1/user') { await sql("update auth.users set pw=:'p' where id=:'i'", { p: b.password, i: who }); return send(200, {}); }
      if (u.pathname === '/rest/v1/rpc/andoit') { const out = await sql("begin; select set_config('request.jwt.claims', :'c', true) \\g /dev/null\nset local role :r; select public.andoit($a$" + b.act + "$a$, $body$" + JSON.stringify(b.b || {}) + '$body$::jsonb); commit;', { c: who ? JSON.stringify({ sub: who }) : '', r: who ? 'authenticated' : 'anon' }); return send(200, JSON.parse(out || 'null')); }
      send(404, {});
    } catch (e) { const m = /ERROR:\s+(\w+): (.*)/.exec(e.message); send(400, { code: m?.[1], message: m?.[2] || e.message }); }
  }); return new Promise((ok) => srv.listen(port, () => ok({ close: () => srv.close(), expire: () => { for (const [k, v] of ses) if (typeof v === 'string') ses.delete(k); } })));
}
