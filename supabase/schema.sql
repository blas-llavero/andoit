-- Andoit en Supabase. Pega todo este archivo en SQL Editor y pulsa Run. Se puede repetir sin perder datos.
-- Las tablas están en un esquema privado: el navegador solo puede llamar a public.andoit(), que comprueba quién pide cada cosa.
create schema if not exists andoit;
revoke all on schema andoit from public;

create table if not exists andoit.people (uid uuid primary key references auth.users(id) on delete cascade, pid text unique not null, name text not null, bio text not null default '', photo text not null default '', dm boolean not null default true, admin boolean not null default false, created timestamptz not null default now());
create table if not exists andoit.projects (id text primary key, owner uuid references auth.users(id) on delete set null, name text not null, summary text not null default '', story text not null default '', eco text not null default '', currency text not null check (currency in ('EUR','USD')), goal int not null check (goal between 100 and 30000000), parts jsonb not null, solids jsonb not null default '[]', image text not null default '', listed boolean not null default true, approved boolean not null default false, rejected boolean not null default false,
  created timestamptz not null default now(), ends_at timestamptz not null, expired_at timestamptz, funded_at timestamptz, due_at timestamptz, video text not null default '', video_state text not null default '', note text not null default '', refund_at timestamptz, refund_why text, ask_until timestamptz, ask_ends timestamptz, ask_text text);
create table if not exists andoit.gifts (id bigint generated always as identity primary key, project text not null references andoit.projects(id) on delete cascade, uid uuid references auth.users(id) on delete set null, name text not null default '', pub boolean not null default false, part int, cents int not null check (cents between 100 and 99999999), net int not null, at timestamptz not null default now(), vote text, back boolean not null default false);
create table if not exists andoit.follows (project text references andoit.projects(id) on delete cascade, uid uuid references auth.users(id) on delete cascade, at timestamptz not null default now(), primary key (project, uid));
create table if not exists andoit.comments (id bigint generated always as identity primary key, project text not null references andoit.projects(id) on delete cascade, uid uuid references auth.users(id) on delete set null, reply bigint references andoit.comments(id) on delete cascade, text text not null, at timestamptz not null default now());
create table if not exists andoit.notes (id bigint generated always as identity primary key, uid uuid not null references auth.users(id) on delete cascade, type text not null, project text references andoit.projects(id) on delete cascade, sender uuid references auth.users(id) on delete cascade, who text, cents int, read boolean not null default false, at timestamptz not null default now());
create table if not exists andoit.dms (id bigint generated always as identity primary key, src uuid not null references auth.users(id) on delete cascade, dst uuid not null references auth.users(id) on delete cascade, text text not null, read boolean not null default false, at timestamptz not null default now());
create table if not exists andoit.blocks (uid uuid references auth.users(id) on delete cascade, who uuid references auth.users(id) on delete cascade, primary key (uid, who));
create table if not exists andoit.saves (uid uuid references auth.users(id) on delete cascade, id text, title text not null default '', doc jsonb not null, at timestamptz not null default now(), primary key (uid, id));
create index if not exists gifts_project on andoit.gifts(project); create index if not exists gifts_uid on andoit.gifts(uid, at);
create index if not exists projects_owner on andoit.projects(owner); create index if not exists follows_uid on andoit.follows(uid);
create index if not exists comments_project on andoit.comments(project, id); create index if not exists comments_uid on andoit.comments(uid, at);
create index if not exists notes_uid on andoit.notes(uid, id desc); create index if not exists dms_a on andoit.dms(src, dst, id); create index if not exists dms_b on andoit.dms(dst, src, id);
do $$ declare t text; begin foreach t in array array['people','projects','gifts','follows','comments','notes','dms','blocks','saves'] loop execute format('alter table andoit.%I enable row level security', t); end loop; end $$;

-- ---------- Utilidades ----------
create or replace function andoit.fail(m text) returns void language plpgsql set search_path = '' as $$ begin raise exception '%', m using errcode = 'P0001'; end $$;
create or replace function andoit.cut(s text, n int) returns text language sql immutable set search_path = '' as $$ select left(btrim(regexp_replace(regexp_replace(coalesce(s, ''), '[\x01-\x08\x0b-\x1f\x7f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]', '', 'g'), '\n{3,}', E'\n\n', 'g'), E' \n\t'), n) $$;
create or replace function andoit.line(s text, n int) returns text language sql immutable set search_path = '' as $$ select left(btrim(regexp_replace(andoit.cut(replace(replace(s, '<', ''), '>', ''), 1000), '\s+', ' ', 'g')), n) $$;
create or replace function andoit.newid(n int) returns text language sql volatile set search_path = '' as $$ select left(replace(gen_random_uuid()::text, '-', ''), n) $$;
create or replace function andoit.card(u uuid) returns jsonb language sql stable set search_path = '' as $$ select jsonb_build_object('pid', pid, 'name', name, 'bio', bio, 'photo', photo) from andoit.people where uid = u $$;
create or replace function andoit.is_admin(u uuid) returns boolean language sql stable set search_path = '' as $$ select coalesce((select admin from andoit.people where uid = u), false) $$;
create or replace function andoit.state(p andoit.projects) returns text language sql stable set search_path = '' as $$ select case when p.refund_at is not null then 'refunded' when p.rejected then 'rejected' when not p.approved then 'pending' when p.video_state = 'ok' then 'done' when p.video_state = 'review' then 'review' when p.expired_at is not null and p.funded_at is null then case when p.ask_until is null then 'expired' else 'asking' end when p.funded_at is not null then 'funded' else 'open' end $$;
create or replace function andoit.net(p text) returns bigint language sql stable set search_path = '' as $$ select coalesce(sum(net), 0) from andoit.gifts where project = p and not back $$;
create or replace function andoit.everyone(p text) returns setof uuid language sql stable set search_path = '' as $$ select owner from andoit.projects where id = p and owner is not null union select uid from andoit.gifts where project = p and uid is not null union select uid from andoit.follows where project = p $$;
-- Quien aportó de forma anónima no aparece, aunque tenga cuenta.
create or replace function andoit.members(p text) returns table (uid uuid, role text) language sql stable set search_path = '' as $$ select distinct on (x.uid) x.uid, x.role from (select owner as uid, 'owner' as role, 1 as o from andoit.projects where id = p and owner is not null union all select g.uid, 'donor', 2 from andoit.gifts g where g.project = p and g.pub and g.uid is not null union all select f.uid, 'fan', 3 from andoit.follows f where f.project = p) x join andoit.people using (uid) order by x.uid, x.o $$;
create or replace function andoit.note(u uuid, t text, p text, s uuid default null, w text default null, c int default null) returns void language plpgsql set search_path = '' as $$ begin
  if u is null then return; end if; insert into andoit.notes(uid, type, project, sender, who, cents) values (u, t, p, s, w, c);
  delete from andoit.notes where uid = u and id < (select id from andoit.notes where uid = u order by id desc offset 199 limit 1);
end $$;
create or replace function andoit.tell(p text, t text) returns void language plpgsql set search_path = '' as $$ declare u uuid; begin for u in select e from andoit.everyone(p) e loop perform andoit.note(u, t, p); end loop; end $$;
-- Se puede escribir a quien comparte un grupo contigo y se deja ver en él, o a quien ya te escribió.
create or replace function andoit.why(f uuid, t uuid) returns text language plpgsql stable set search_path = '' as $$ begin
  if t is null or f = t or not exists (select 1 from andoit.people where uid = t) then return 'no'; end if;
  if exists (select 1 from andoit.blocks where (uid = f and who = t) or (uid = t and who = f)) then return 'off'; end if;
  if exists (select 1 from andoit.dms where src = t and dst = f) then return ''; end if;
  if not (select dm from andoit.people where uid = t) then return 'off'; end if;
  if exists (select 1 from (select project from andoit.follows where uid = f union select project from andoit.gifts where uid = f and uid is not null union select id from andoit.projects where owner = f) m where exists (select 1 from andoit.projects where id = m.project and owner = t) or exists (select 1 from andoit.gifts where project = m.project and uid = t and pub) or exists (select 1 from andoit.follows where project = m.project and uid = t)) then return ''; end if;
  return 'far';
end $$;

-- Aplica los plazos cuando alguien mira el proyecto: 4 años para reunir el dinero, 180 días para el vídeo y 30 para decidir.
create or replace function andoit.tick(k text) returns andoit.projects language plpgsql set search_path = '' as $$ declare p andoit.projects; begin
  select * into p from andoit.projects where id = k for update; if not found then return null; end if;
  if andoit.state(p) = 'open' and p.approved and now() > p.ends_at then p.expired_at := now(); end if;
  if andoit.state(p) = 'asking' and (now() > p.ask_until or not exists (select 1 from andoit.gifts where project = k and not back and vote is null)) then
    update andoit.gifts set back = true where project = k and vote is distinct from 'keep'; update andoit.gifts set vote = null where project = k and not back;
    if exists (select 1 from andoit.gifts where project = k and not back) then p.ends_at := p.ask_ends; p.expired_at := null; else p.refund_at := now(); p.refund_why := 'time'; perform andoit.tell(k, 'refund'); end if;
    p.ask_until := null; p.ask_ends := null; p.ask_text := null;
  end if;
  if andoit.state(p) = 'expired' and now() > p.expired_at + interval '30 days' then p.refund_at := now(); p.refund_why := 'time'; perform andoit.tell(k, 'refund'); end if;
  if andoit.state(p) = 'funded' and now() > p.due_at then p.refund_at := now(); p.refund_why := 'video'; perform andoit.tell(k, 'refund'); end if;
  update andoit.projects set ends_at = p.ends_at, expired_at = p.expired_at, refund_at = p.refund_at, refund_why = p.refund_why, ask_until = p.ask_until, ask_ends = p.ask_ends, ask_text = p.ask_text where id = k and (ends_at, expired_at, refund_at, ask_until) is distinct from (p.ends_at, p.expired_at, p.refund_at, p.ask_until);
  return p;
end $$;
-- Lo que puede ver cualquiera: sin correos ni cuentas. full añade maqueta, imagen y aportaciones.
create or replace function andoit.view(p andoit.projects, full_view boolean) returns jsonb language plpgsql stable set search_path = '' as $$ declare s text := andoit.state(p); nt bigint; gr bigint; qt int; begin
  select coalesce(sum(net), 0), coalesce(sum(cents), 0), count(*) into nt, gr, qt from andoit.gifts where project = p.id and (not back or p.refund_at is not null);
  return jsonb_strip_nulls(jsonb_build_object('id', p.id, 'kind', 'project', 'rules', 3, 'videoDays', 180, 'live', false, 'listed', p.listed, 'name', p.name, 'summary', p.summary, 'story', p.story, 'eco', p.eco, 'currency', p.currency, 'goalCents', p.goal, 'parts', p.parts, 'state', s, 'net', nt, 'gross', gr, 'donors', qt, 'done', p.funded_at is not null, 'missing', case when p.funded_at is not null then 0 else greatest(0, p.goal - nt) end,
    'created', p.created, 'endsAt', p.ends_at, 'fundedAt', p.funded_at, 'dueAt', p.due_at, 'decideBy', p.expired_at + interval '30 days', 'ownerName', (select name from andoit.people where uid = p.owner), 'yt', case when s = 'done' then p.video end, 'image', p.image <> '', 'ask', case when p.ask_until is not null then jsonb_build_object('until', p.ask_until, 'endsAt', p.ask_ends, 'message', p.ask_text) end))
    || case when not full_view then '{}'::jsonb else jsonb_build_object('img', p.image, 'solids', p.solids,
      'gifts', (select coalesce(jsonb_agg(x order by x->>'at' desc), '[]') from (select jsonb_build_object('name', case when g.pub then coalesce(u.name, g.name) else g.name end, 'pid', case when g.pub then u.pid end, 'cents', g.cents, 'net', g.net, 'part', g.part, 'at', g.at) x from andoit.gifts g left join andoit.people u on u.uid = g.uid where g.project = p.id and (not g.back or p.refund_at is not null) order by g.id desc limit 2000) y),
      'faces', (select coalesce(jsonb_object_agg(u.pid, u.photo), '{}') from (select g.uid from andoit.gifts g where g.project = p.id and g.pub group by g.uid order by max(g.id) desc limit 50) d join andoit.people u using (uid) where u.photo <> '')) end;
end $$;

-- ---------- Única puerta de entrada ----------
create or replace function public.andoit(act text, b jsonb default '{}') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); meta jsonb; mail text; my andoit.people; p andoit.projects; r jsonb; s text; n bigint; other uuid; c andoit.comments; top bigint; adm boolean; mine boolean; u uuid; i int; big constant text[] := array['save', 'publish', 'photo'];
begin
  if octet_length(b::text) > (case when act = any(big) then 900000 else 20000 end) then perform andoit.fail('Petición demasiado grande.'); end if;
  if me is not null then
    select * into my from andoit.people where uid = me;
    if not found then
      select raw_user_meta_data, email into meta, mail from auth.users where id = me; if not found then perform andoit.fail('Inicia sesión.'); end if;
      insert into andoit.people(uid, pid, name) values (me, andoit.newid(16), coalesce(nullif(andoit.line(meta->>'name', 40), ''), 'Andoit ' || andoit.newid(4))) on conflict (uid) do nothing; select * into my from andoit.people where uid = me;
    end if;
  end if;
  adm := coalesce(my.admin, false);

  -- Sin cuenta
  if act = 'list' then
    s := lower(left(coalesce(b->>'q', ''), 60));
    select coalesce(jsonb_agg(x.v), '[]') into r from (select andoit.view(q, false) || jsonb_build_object('img', q.image) v from andoit.projects q where q.listed and andoit.state(q) not in ('pending', 'rejected', 'refunded') and (s = '' or position(s in lower(q.name || ' ' || q.summary || ' ' || q.story)) > 0) order by (q.funded_at is not null), q.created desc limit 48) x; return r;
  end if;
  if act in ('project', 'lite', 'people', 'follow', 'unfollow', 'comment', 'erase', 'donate', 'vote', 'manage') then
    p := andoit.tick(b->>'id'); mine := p.owner = me or adm;
    if p.id is null or (andoit.state(p) in ('pending', 'rejected') and mine is not true) then perform andoit.fail('Página no encontrada.'); end if;
    s := andoit.state(p); mine := coalesce(mine, false);
  end if;
  if act = 'lite' then return andoit.view(p, false); end if;
  if act = 'project' then
    return andoit.view(p, true) || jsonb_build_object('group', jsonb_build_object('role', case when p.owner = me then 'owner' else '' end, 'follows', exists (select 1 from andoit.follows where project = p.id and uid = me), 'can', me is not null and (p.owner = me or exists (select 1 from andoit.gifts where project = p.id and uid = me)), 'mod', mine, 'count', (select count(*) from andoit.members(p.id)),
        'comments', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'reply', t.reply, 'text', t.text, 'at', t.at, 'pid', h.pid, 'name', h.name, 'manager', t.uid = p.owner) order by t.id), '[]') from (select * from andoit.comments where project = p.id order by id desc limit 1000) t left join andoit.people h on h.uid = t.uid),
        'faces', (select coalesce(jsonb_object_agg(h.pid, h.photo), '{}') from (select uid from andoit.comments where project = p.id and uid is not null group by uid order by max(id) desc limit 100) d join andoit.people h using (uid) where h.photo <> '')),
      'vote', (select jsonb_build_object('said', max(vote)) from andoit.gifts where project = p.id and uid = me and not back and p.ask_until is not null having count(*) > 0),
      'manage', case when mine then jsonb_build_object('admin', adm, 'note', p.note, 'yt', case when p.video_state in ('review', 'ok') then p.video else '' end) end);
  end if;

  if me is null then perform andoit.fail('Inicia sesión.'); end if;
  if act = 'me' then return jsonb_build_object('id', my.pid, 'pid', my.pid, 'name', my.name, 'bio', my.bio, 'photo', my.photo, 'dm', my.dm, 'member', adm, 'unread', (select count(*) from andoit.notes where uid = me and not read), 'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'title', title) order by at desc), '[]') from andoit.saves where uid = me)); end if;
  if act = 'unread' then return jsonb_build_object('unread', (select count(*) from andoit.notes where uid = me and not read)); end if;

  -- Diseños guardados
  if act = 'load' then select doc into r from andoit.saves where uid = me and id = b->>'id'; if r is null then perform andoit.fail('Página no encontrada.'); end if; return r; end if;
  if act = 'drop' then delete from andoit.saves where uid = me and id = b->>'id'; return '{}'; end if;
  if act = 'save' then
    if coalesce(b->>'id', '') !~ '^[a-z0-9]{8,24}$' or jsonb_typeof(b->'doc'->'components') is distinct from 'array' then perform andoit.fail('Algo ha fallado.'); end if;
    if not exists (select 1 from andoit.saves where uid = me and id = b->>'id') and (select count(*) from andoit.saves where uid = me) >= 30 then perform andoit.fail('Has llegado al máximo de proyectos guardados. Borra alguno.'); end if;
    insert into andoit.saves(uid, id, title, doc) values (me, b->>'id', andoit.line(b->'doc'->>'title', 100), b->'doc') on conflict (uid, id) do update set title = excluded.title, doc = excluded.doc, at = now(); return '{}';
  end if;

  -- Perfil
  if act = 'profile' then update andoit.people set name = coalesce(nullif(andoit.line(b->>'shown', 40), ''), name), bio = andoit.cut(b->>'bio', 300), dm = coalesce(b->>'dm', '') <> '' where uid = me; return '{}'; end if;
  if act = 'photo' then s := coalesce(b->>'image', ''); if s <> '' and (length(s) > 60000 or s !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$') then perform andoit.fail('La imagen no es válida.'); end if; update andoit.people set photo = s where uid = me; return '{}'; end if;
  if act = 'delete' then
    if exists (select 1 from andoit.projects q where q.owner = me and andoit.state(q) not in ('done', 'refunded') and exists (select 1 from andoit.gifts where project = q.id)) then perform andoit.fail('Antes de eliminar la cuenta, cancela tus aportaciones mensuales y termina o cancela tus proyectos.'); end if;
    delete from andoit.projects q where q.owner = me and not exists (select 1 from andoit.gifts where project = q.id); update andoit.gifts set name = '', pub = false where uid = me; update andoit.comments set text = '' where uid = me;
    delete from auth.users where id = me; return '{}';
  end if;

  -- Avisos y mensajes
  if act = 'notes' then
    select coalesce(jsonb_agg(jsonb_build_object('type', x.type, 'read', x.read, 'at', x.at, 'cid', x.project, 'project', q.name, 'cur', q.currency, 'cents', x.cents, 'who', x.who, 'from', case when h.pid is not null then jsonb_build_object('pid', h.pid, 'name', h.name) end) order by x.id desc), '[]') into r from andoit.notes x left join andoit.projects q on q.id = x.project left join andoit.people h on h.uid = x.sender where x.uid = me;
    update andoit.notes set read = true where uid = me and not read; return r;
  end if;
  if act in ('chat', 'dm', 'block') then select uid into other from andoit.people where pid = b->>'pid'; if other is null or other = me then perform andoit.fail('Página no encontrada.'); end if; end if;
  if act = 'chats' then
    select coalesce(jsonb_agg(jsonb_build_object('who', andoit.card(x.o), 'last', jsonb_build_object('text', left(x.text, 100), 'at', x.at), 'fresh', exists (select 1 from andoit.dms where src = x.o and dst = me and not read)) order by x.id desc), '[]') into r from (select distinct on (o) * from (select case when d.src = me then d.dst else d.src end o, d.* from andoit.dms d where d.src = me or d.dst = me) z order by o, id desc) x; return r;
  end if;
  if act = 'chat' then
    update andoit.dms d set read = true where d.src = other and d.dst = me and not d.read; update andoit.notes set read = true where uid = me and type = 'dm' and sender = other and not read;
    return jsonb_build_object('who', andoit.card(other), 'why', andoit.why(me, other), 'blocked', exists (select 1 from andoit.blocks where uid = me and who = other), 'chat', (select coalesce(jsonb_agg(jsonb_build_object('from', case when x.src = me then my.pid else b->>'pid' end, 'text', x.text, 'at', x.at) order by x.id), '[]') from (select * from andoit.dms d where (d.src = me and d.dst = other) or (d.src = other and d.dst = me) order by d.id desc limit 200) x));
  end if;
  if act = 'block' then if coalesce(b->>'on', '') <> '' then insert into andoit.blocks values (me, other) on conflict do nothing; else delete from andoit.blocks where uid = me and who = other; end if; return '{}'; end if;
  if act = 'dm' then
    s := andoit.why(me, other); if s <> '' then perform andoit.fail(case when s = 'far' then 'Solo puedes escribir a miembros de tus grupos.' else 'Esta persona no acepta mensajes.' end); end if;
    if (select count(*) from andoit.dms where src = me and at > now() - interval '10 minutes') >= 60 then perform andoit.fail('Demasiadas peticiones. Espera unos minutos.'); end if;
    s := andoit.cut(b->>'text', 2000); if s = '' then perform andoit.fail('Algo ha fallado.'); end if; insert into andoit.dms(src, dst, text) values (me, other, s);
    if not exists (select 1 from andoit.notes where uid = other and type = 'dm' and sender = me and not read) then perform andoit.note(other, 'dm', null, me); end if; return '{}';
  end if;

  -- Listas propias
  if act = 'groups' then
    select coalesce(jsonb_agg(andoit.view(q, false) || jsonb_build_object('role', case when q.owner = me then 'owner' when exists (select 1 from andoit.gifts where project = q.id and uid = me) then 'donor' else 'fan' end, 'count', (select count(*) from andoit.members(q.id))) order by q.created desc), '[]') into r from andoit.projects q where q.owner = me or exists (select 1 from andoit.gifts where project = q.id and uid = me) or exists (select 1 from andoit.follows where project = q.id and uid = me); return r;
  end if;
  if act = 'account' then
    return jsonb_build_object('admin', adm, 'given', (select coalesce(jsonb_agg(andoit.view(q, false) || jsonb_build_object('given', x.c, 'subs', '[]'::jsonb) order by q.created desc), '[]') from (select project, sum(cents) c from andoit.gifts where uid = me group by project) x join andoit.projects q on q.id = x.project),
      'owned', (select coalesce(jsonb_agg(andoit.view(q, false) order by q.created desc), '[]') from andoit.projects q where q.owner = me), 'queue', case when adm then (select coalesce(jsonb_agg(andoit.view(q, false) order by q.created), '[]') from andoit.projects q where andoit.state(q) in ('pending', 'review')) else '[]' end);
  end if;

  -- Publicar un proyecto
  if act = 'publish' then
    if coalesce(b->>'id', '') <> '' then
      select * into p from andoit.projects where id = b->>'id' for update; if p.id is null or not (p.owner is not distinct from me or adm) then perform andoit.fail('Página no encontrada.'); end if;
      if (b->>'unlist')::boolean is true then update andoit.projects set listed = false where id = p.id returning * into p; return andoit.view(p, false); end if;
      if exists (select 1 from andoit.gifts where project = p.id) then perform andoit.fail('Un proyecto con aportaciones ya no se puede cambiar.'); end if;
      if andoit.state(p) not in ('open', 'pending', 'rejected') then perform andoit.fail('Algo ha fallado.'); end if;
    elsif not adm and (select count(*) from andoit.projects q where q.owner = me and andoit.state(q) not in ('done', 'refunded', 'rejected')) >= 10 then perform andoit.fail('Demasiadas peticiones. Espera unos minutos.'); end if;
    if jsonb_typeof(b->'parts') is distinct from 'array' or jsonb_array_length(b->'parts') > 15 or coalesce(b->>'currency', '') not in ('EUR', 'USD') or andoit.line(b->>'name', 100) = '' then perform andoit.fail('Algo ha fallado.'); end if;
    select coalesce(jsonb_agg(jsonb_build_object('name', x.nm, 'quantity', x.q, 'cents', x.c) order by x.o), '[]'), coalesce(sum(x.c), 0) into r, n from (select andoit.line(e->>'name', 90) nm, least(9999, greatest(1, round((e->>'quantity')::numeric)))::int q, least(30000000, greatest(1, round((e->>'cost')::numeric * 100)))::int c, o from jsonb_array_elements(b->'parts') with ordinality z(e, o)) x where x.nm <> '';
    if r = '[]' then perform andoit.fail('Algo ha fallado.'); end if; if n < 100 or n > 30000000 then perform andoit.fail('El objetivo está fuera del margen permitido.'); end if;
    s := coalesce(b->>'image', ''); if length(s) > 400000 or s !~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}$' then s := coalesce(p.image, ''); end if;
    if p.id is null then insert into andoit.projects(id, owner, name, currency, goal, parts, ends_at) values (andoit.newid(12), me, '-', b->>'currency', n, r, now() + interval '4 years') returning * into p; end if;
    update andoit.projects set name = andoit.line(b->>'name', 100), summary = andoit.cut(b->>'summary', 300), story = andoit.cut(b->>'story', 1200), eco = andoit.cut(b->>'eco', 400), currency = b->>'currency', goal = n, parts = r, image = s, solids = case when jsonb_typeof(b->'solids') = 'array' and jsonb_array_length(b->'solids') <= 160 then b->'solids' else '[]' end, listed = true, approved = adm, rejected = false where id = p.id returning * into p;
    if not adm then for u in select uid from andoit.people where admin loop perform andoit.note(u, 'check', p.id, me); end loop; end if;
    return andoit.view(p, false);
  end if;

  -- Dentro de un proyecto
  if act = 'people' then
    select jsonb_build_object('c', andoit.view(p, false), 'members', coalesce(jsonb_agg(andoit.card(m.uid) || jsonb_build_object('role', m.role, 'given', (select sum(cents) from andoit.gifts where project = p.id and uid = m.uid and pub and not back), 'can', andoit.why(me, m.uid) = '') order by array_position(array['owner', 'donor', 'fan'], m.role)), '[]')) into r from (select * from andoit.members(p.id) order by array_position(array['owner', 'donor', 'fan'], role) limit 200) m; return r;
  end if;
  if act = 'follow' then insert into andoit.follows(project, uid) values (p.id, me) on conflict do nothing; return '{}'; end if;
  if act = 'unfollow' then delete from andoit.follows where project = p.id and uid = me; return '{}'; end if;
  if act = 'donate' then
    if s <> 'open' then perform andoit.fail('Algo ha fallado.'); end if; if (select count(*) from andoit.gifts where uid = me and at > now() - interval '10 minutes') >= 60 then perform andoit.fail('Demasiadas peticiones. Espera unos minutos.'); end if;
    n := (b->>'cents')::bigint; if n is null or n < 100 or n > 99999999 then perform andoit.fail('Algo ha fallado.'); end if;
    s := andoit.line(b->>'name', 40); i := case when b->>'part' ~ '^\d{1,2}$' and (b->>'part')::int < jsonb_array_length(p.parts) then (b->>'part')::int end;
    -- Solo se enlaza el perfil si se deja el nombre propio: un seudónimo no debe delatar a nadie.
    insert into andoit.gifts(project, uid, name, pub, part, cents, net) values (p.id, me, s, s <> '' and s = my.name, i, n, greatest(0, n - case p.currency when 'EUR' then ceil(n * 0.015) + 25 else ceil(n * 0.029) + 30 end));
    if p.owner is distinct from me then perform andoit.note(p.owner, 'gift', p.id, null, s, n::int); end if;
    if andoit.net(p.id) >= p.goal then update andoit.projects set funded_at = now(), due_at = now() + interval '180 days' where id = p.id; perform andoit.tell(p.id, 'funded'); end if; return '{}';
  end if;
  if act = 'comment' then
    if p.owner is distinct from me and not exists (select 1 from andoit.gifts where project = p.id and uid = me) then perform andoit.fail('Para comentar, inicia sesión y haz una aportación.'); end if;
    if (select count(*) from andoit.comments where uid = me and at > now() - interval '10 minutes') >= 30 then perform andoit.fail('Demasiadas peticiones. Espera unos minutos.'); end if;
    s := andoit.cut(b->>'text', 1000); if s = '' then perform andoit.fail('Algo ha fallado.'); end if;
    if coalesce(b->>'reply', '') ~ '^\d{1,18}$' then select * into c from andoit.comments where id = (b->>'reply')::bigint and project = p.id; if not found then perform andoit.fail('Algo ha fallado.'); end if; top := coalesce(c.reply, c.id); end if;
    insert into andoit.comments(project, uid, reply, text) values (p.id, me, top, s);
    if top is not null then for u in select distinct uid from andoit.comments where (id = top or reply = top) and uid is not null and uid <> me and uid is distinct from p.owner and not exists (select 1 from andoit.blocks k where k.uid = comments.uid and k.who = me) loop perform andoit.note(u, 'reply', p.id, me); end loop;
    elsif p.owner = me then for u in select e from andoit.everyone(p.id) e where e <> me and not exists (select 1 from andoit.blocks k where k.uid = e and k.who = me) loop perform andoit.note(u, 'update', p.id, me); end loop; end if;
    if p.owner is distinct from me and not exists (select 1 from andoit.blocks where uid = p.owner and who = me) then perform andoit.note(p.owner, 'comment', p.id, me); end if; return '{}';
  end if;
  if act = 'erase' then update andoit.comments set text = '', uid = null where id = (b->>'comment')::bigint and project = p.id and (uid = me or mine); if not found then perform andoit.fail('Página no encontrada.'); end if; return '{}'; end if;
  if act = 'vote' then
    if s <> 'asking' then perform andoit.fail('Algo ha fallado.'); end if; update andoit.gifts set vote = case when b->>'vote' = 'keep' then 'keep' else 'back' end, back = b->>'vote' is distinct from 'keep' where project = p.id and uid = me and not back; if not found then perform andoit.fail('Algo ha fallado.'); end if; perform andoit.tick(p.id); return '{}';
  end if;
  if act = 'manage' then
    if not mine then perform andoit.fail('Página no encontrada.'); end if;
    case b->>'do'
      when 'refund' then if s not in ('open', 'funded', 'review', 'expired', 'asking') then perform andoit.fail('Algo ha fallado.'); end if; update andoit.projects set refund_at = now(), refund_why = 'owner' where id = p.id; perform andoit.tell(p.id, 'refund');
      when 'more' then i := (b->>'years')::int; s := btrim(regexp_replace(andoit.cut(b->>'message', 800), '(https?://|www\.)\S*', '', 'gi')); if andoit.state(p) <> 'expired' or s = '' or i is null or i not between 1 and 4 then perform andoit.fail('Algo ha fallado.'); end if;
        if exists (select 1 from andoit.gifts where project = p.id and not back) then update andoit.gifts set vote = null where project = p.id; update andoit.projects set ask_until = now() + interval '30 days', ask_ends = now() + make_interval(years => i), ask_text = s where id = p.id; for u in select distinct uid from andoit.gifts where project = p.id and uid is not null and not back loop perform andoit.note(u, 'ask', p.id); end loop;
        else update andoit.projects set ends_at = now() + make_interval(years => i), expired_at = null where id = p.id; end if;
      when 'video' then if s <> 'funded' or coalesce(b->>'yt', '') !~ '^[A-Za-z0-9_-]{11}$' then perform andoit.fail('El enlace no es de un vídeo de YouTube.'); end if;
        update andoit.projects set video = b->>'yt', video_state = case when adm then 'ok' else 'review' end, note = '' where id = p.id; if adm then perform andoit.tell(p.id, 'done'); else for u in select uid from andoit.people where admin loop perform andoit.note(u, 'check', p.id, me); end loop; end if;
      when 'ok', 'no' then if not adm or s not in ('pending', 'review') then perform andoit.fail('Algo ha fallado.'); end if;
        if s = 'pending' then update andoit.projects set approved = b->>'do' = 'ok', rejected = b->>'do' = 'no' where id = p.id;
        elsif b->>'do' = 'ok' then update andoit.projects set video_state = 'ok', note = '' where id = p.id; perform andoit.tell(p.id, 'done');
        else update andoit.projects set video_state = 'no', note = coalesce(nullif(andoit.line(b->>'note', 40), ''), '—'), due_at = greatest(due_at, now() + interval '14 days') where id = p.id; end if;
      else perform andoit.fail('Algo ha fallado.');
    end case; return '{}';
  end if;
  perform andoit.fail('Algo ha fallado.'); return null;
end $$;
revoke all on function public.andoit(text, jsonb) from public;
grant execute on function public.andoit(text, jsonb) to anon, authenticated;

-- Para ser administrador, crea tu cuenta en Andoit y ejecuta aquí:  select andoit.admin('tu@correo.com');
create or replace function andoit.admin(correo text) returns text language plpgsql set search_path = '' as $$ declare k uuid; begin
  select id into k from auth.users where lower(email) = lower(btrim(correo)); if k is null then return 'No hay ninguna cuenta con ese correo.'; end if;
  insert into andoit.people(uid, pid, name, admin) select id, andoit.newid(16), coalesce(nullif(andoit.line(raw_user_meta_data->>'name', 40), ''), 'Andoit'), true from auth.users where id = k on conflict (uid) do update set admin = true; return 'Hecho: ya eres administrador.';
end $$;
notify pgrst, 'reload schema';
