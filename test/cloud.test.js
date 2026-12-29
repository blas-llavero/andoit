// Prueba supabase/schema.sql en un PostgreSQL de verdad. Se omite si no hay uno preparado: ANDOIT_PG=1 PGHOST=… PGPORT=… npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { mock, sql } from './supabase-mock.js';
test('Supabase: cuentas, permisos, grupos y plazos', { skip: !process.env.ANDOIT_PG }, async () => {
  const m = await mock(4555), H = { apikey: 'k', 'content-type': 'application/json' }, T = {}, tag = Date.now().toString(36);
  const rpc = async (w, act, b = {}) => { const r = await fetch('http://localhost:4555/rest/v1/rpc/andoit', { method: 'POST', headers: { ...H, ...(w && { authorization: 'Bearer ' + T[w] }) }, body: JSON.stringify({ act, b }) }); return { s: r.status, j: await r.json() }; };
  const ok = async (...a) => { const r = await rpc(...a); assert.equal(r.s, 200, a[1] + ' ' + JSON.stringify(r.j)); return r.j; }, no = async (...a) => { const r = await rpc(...a); assert.equal(r.s, 400, a[1] + ' debía fallar'); return r.j.message; };
  try {
    for (const n of ['Ana', 'Biel', 'Cesc', 'Dora']) T[n] = (await (await fetch('http://localhost:4555/auth/v1/signup', { method: 'POST', headers: H, body: JSON.stringify({ email: `${n}${tag}@x.cat`, password: 'secreta12', data: { name: n } }) })).json()).access_token;
    // Las tablas no se pueden leer ni tocar desde fuera de la función.
    for (const q of ['select * from andoit.people', 'select * from andoit.dms', "select andoit.admin('x')", 'select andoit.tick(null)']) await assert.rejects(sql(`set role authenticated; ${q}`), /permission denied/);
    const parts = [{ name: 'Fusta <b>', quantity: 2, cost: 10 }, { name: 'Cargols', quantity: 1, cost: 5 }], pub = { name: 'Refugi', summary: 's', story: 'h', currency: 'EUR', parts, solids: [], image: 'javascript:alert(1)' };
    assert.equal(await no('', 'publish', pub), 'Inicia sesión.'); const c = await ok('Ana', 'publish', pub), id = c.id; assert.equal(c.state, 'pending'); assert.equal(c.goalCents, 1500); assert.equal(c.image, false); assert.equal(c.parts[0].name, 'Fusta b');
    assert.equal(await no('', 'project', { id }), 'Página no encontrada.'); assert.equal(await no('Biel', 'manage', { id, do: 'ok' }), 'Página no encontrada.'); assert.equal(await no('Ana', 'manage', { id, do: 'ok' }), 'Algo ha fallado.');
    assert.match(await sql("select andoit.admin(:'e')", { e: `Dora${tag}@x.cat` }), /Hecho/); assert.ok((await ok('Dora', 'account')).queue.some((x) => x.id === id)); await ok('Dora', 'manage', { id, do: 'ok' }); assert.ok((await ok('', 'list', { q: 'refugi' })).some((x) => x.id === id));
    // Aportar, comentar y avisos
    assert.equal(await no('', 'donate', { id, cents: 500 }), 'Inicia sesión.'); await no('Biel', 'donate', { id, cents: 99 }); assert.match(await no('Biel', 'comment', { id, text: 'hola' }), /Para comentar/);
    await ok('Biel', 'donate', { id, cents: 600, name: 'Biel', part: '1' }); await ok('Cesc', 'donate', { id, cents: 200, name: '' }); await ok('Biel', 'comment', { id, text: 'Ànims!' }); await ok('Cesc', 'comment', { id, text: 'x' });
    let v = await ok('Ana', 'project', { id }); assert.equal(v.net, (600 - 9 - 25) + (200 - 3 - 25)); assert.equal(v.gifts.filter((g) => g.pid).length, 1); assert.ok(!JSON.stringify(v).includes('@x.cat')); assert.equal(v.group.mod, true); const cm = v.group.comments[0];
    await ok('Ana', 'comment', { id, text: 'Gràcies', reply: String(cm.id) }); assert.ok((await ok('Biel', 'notes')).some((n) => n.type === 'reply' && n.from.name === 'Ana')); const an = await ok('Ana', 'notes'); assert.deepEqual(an.map((n) => n.type).sort(), ['comment', 'comment', 'gift', 'gift']); assert.equal((await ok('Ana', 'me')).unread, 0);
    assert.equal(await no('Cesc', 'erase', { id, comment: String(cm.id) }), 'Página no encontrada.');
    // Mensajes: solo entre miembros visibles
    const ppl = await ok('Ana', 'people', { id }), pid = Object.fromEntries(ppl.members.map((x) => [x.name, x.pid])); assert.deepEqual(ppl.members.map((x) => x.name), ['Ana', 'Biel']); const cesc = (await ok('Cesc', 'me')).pid;
    assert.match(await no('Biel', 'dm', { pid: cesc, text: 'eh' }), /miembros de tus grupos/); await ok('Cesc', 'dm', { pid: pid.Ana, text: 'Hola Ana' }); await ok('Ana', 'dm', { pid: cesc, text: 'Hola Cesc' }); assert.equal((await ok('Ana', 'chat', { pid: cesc })).chat.length, 2); assert.equal((await ok('Biel', 'chat', { pid: pid.Ana })).chat.length, 0); assert.equal((await ok('Ana', 'chats')).length, 1);
    await ok('Ana', 'block', { pid: pid.Biel, on: '1' }); assert.match(await no('Biel', 'dm', { pid: pid.Ana, text: 'x' }), /no acepta/); await ok('Ana', 'block', { pid: pid.Biel, on: '' });
    // Con aportaciones no se cambia; al llegar al objetivo se avisa a todos
    assert.match(await no('Ana', 'publish', { ...pub, id }), /ya no se puede cambiar/); assert.equal(await no('Biel', 'publish', { ...pub, id }), 'Página no encontrada.'); await ok('Ana', 'donate', { id, cents: 1000, name: 'Ana' }); v = await ok('', 'project', { id }); assert.equal(v.state, 'funded'); await no('Biel', 'donate', { id, cents: 500 });
    for (const w of ['Biel', 'Cesc', 'Ana']) assert.ok((await ok(w, 'notes')).some((n) => n.type === 'funded'), w);
    await no('Ana', 'manage', { id, do: 'video', yt: '"><script>' }); await no('Biel', 'manage', { id, do: 'video', yt: 'dQw4w9WgXcQ' }); await ok('Ana', 'manage', { id, do: 'video', yt: 'dQw4w9WgXcQ' }); assert.equal((await ok('', 'project', { id })).yt, undefined); await ok('Dora', 'manage', { id, do: 'ok' }); v = await ok('', 'project', { id }); assert.equal(v.state, 'done'); assert.equal(v.yt, 'dQw4w9WgXcQ');
    // Plazos: 4 años, más tiempo y devolución
    const d = (await ok('Dora', 'publish', pub)).id; await ok('Biel', 'donate', { id: d, cents: 300 }); await ok('Cesc', 'donate', { id: d, cents: 400 }); await sql(`update andoit.projects set ends_at = now() - interval '1 day' where id = '${d}'`); assert.equal((await ok('', 'lite', { id: d })).state, 'expired');
    await ok('Dora', 'manage', { id: d, do: 'more', years: '2', message: 'Més temps https://x.y' }); v = await ok('Biel', 'project', { id: d }); assert.equal(v.state, 'asking'); assert.equal(v.ask.message, 'Més temps'); assert.ok(v.vote); await ok('Biel', 'vote', { id: d, vote: 'keep' }); await ok('Cesc', 'vote', { id: d, vote: 'back' }); v = await ok('', 'lite', { id: d }); assert.equal(v.state, 'open'); assert.equal(v.gross, 300);
    const e = (await ok('Dora', 'publish', pub)).id; await ok('Biel', 'donate', { id: e, cents: 5000 }); await sql(`update andoit.projects set due_at = now() - interval '1 day' where id = '${e}'`); assert.equal((await ok('', 'lite', { id: e })).state, 'refunded'); assert.equal((await ok('Biel', 'notes'))[0].type, 'refund');
    // Perfil, diseños y borrar la cuenta
    await no('Cesc', 'photo', { image: 'data:image/svg+xml;base64,AAAA' }); await ok('Cesc', 'profile', { shown: ' <Cesc>  P ', bio: 'b', dm: '' }); assert.equal((await ok('Cesc', 'me')).name, 'Cesc P'); await ok('Cesc', 'save', { id: 'abcdefgh12', doc: { title: 'T', components: [] } }); assert.equal((await ok('Cesc', 'load', { id: 'abcdefgh12' })).title, 'T'); await no('Biel', 'load', { id: 'abcdefgh12' });
    await ok('Cesc', 'delete'); assert.equal(await sql("select count(*) from andoit.gifts where uid is null and name = ''"), '2'); assert.equal((await ok('Ana', 'chats')).length, 0); await no('Dora', 'delete');
    await no('Biel', 'nada'); await no('Biel', 'donate', { id: d, cents: 'x' });
  } finally { m.close(); }
});
