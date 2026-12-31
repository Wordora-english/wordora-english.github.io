-- =====================================================================
--  WORDORA — ✉️ Sirli zərflər: şagirdlər bir-birinə sual verir
--  • Zərf (quiz): 12 temadan biri, sual + variantlar. Hamıya və ya bir nəfərə göndərilir
--  • Kömək (help): açıq sual, dostlar yazılı cavab verir, sual sahibi ən yaxşısını seçir
--  • Düzgün cavab +2 xal və temanın markası, tələyə düşən hər nəfər sahibinə +1 (bir zərfdən ən çox 10), ən yaxşı kömək +5
--  • Məktəb şagirdləri ilə magistrantlar bir-birini görmür. Sınaq vaxtı bağlıdır
--  • Link, telefon, @ yazmaq olmur. 2 şikayət gələn yazı müəllim baxana qədər gizlənir
--  53-gifts.sql-dən SONRA. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================
create table if not exists public.ask_q (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  room text not null check (room in ('school', 'mag')),
  kind text not null check (kind in ('quiz', 'help')),
  theme text not null check (theme in ('space','detective','castle','ocean','jungle','cinema','sport','food','music','winter','robot','pirate')),
  text text not null check (char_length(text) between 5 and 300),
  opts text[], ans int, expl text check (char_length(expl) <= 300),
  to_user uuid references public.profiles(id) on delete cascade,
  status text not null default 'on' check (status in ('on', 'hid', 'off')),
  checked boolean not null default false,          -- müəllim baxıb: şikayət artıq gizlətmir
  best_id bigint, at timestamptz not null default now()
);
create table if not exists public.ask_a (
  id bigint generated always as identity primary key,
  qid bigint not null references public.ask_q(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  choice int, ok boolean, body text check (char_length(body) between 1 and 300),
  status text not null default 'on' check (status in ('on', 'hid', 'off')),
  checked boolean not null default false, at timestamptz not null default now()
);
create unique index if not exists ask_a_once on public.ask_a (qid, user_id) where body is null;
create index if not exists ask_a_user on public.ask_a (user_id, at);
create index if not exists ask_q_room on public.ask_q (room, kind, id desc);
create index if not exists ask_q_to on public.ask_q (to_user) where to_user is not null;
create table if not exists public.ask_fire (
  qid bigint not null references public.ask_q(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, primary key (qid, user_id));
create table if not exists public.ask_rep (
  qid bigint not null references public.ask_q(id) on delete cascade, aid bigint not null default 0,
  user_id uuid not null references public.profiles(id) on delete cascade,
  why text not null check (why in ('wrong', 'rude', 'other')), at timestamptz not null default now(), primary key (qid, aid, user_id));
alter table public.ask_q enable row level security; alter table public.ask_a enable row level security;
alter table public.ask_fire enable row level security; alter table public.ask_rep enable row level security;
revoke all on public.ask_q, public.ask_a, public.ask_fire, public.ask_rep from anon, authenticated;

-- Kim daxil olub; p_write: yazmaq/cavab vermək üçün şagird olmalı, səssizə alınmamalıdır
create or replace function public.ask_me(p_write boolean default false) returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles;
begin
  select * into me from public.profiles where id = auth.uid() and status = 'approved';
  if not found then raise exception 'Əvvəlcə daxil ol'; end if;
  if me.role <> 'admin' and public.ai_busy(me.id) then raise exception 'Sınaq vaxtı zərflər bağlıdır'; end if;
  if p_write and me.role = 'admin' then raise exception 'Burada yalnız şagirdlər iştirak edir'; end if;
  return me;
end $$;
create or replace function public.ask_room(p public.profiles) returns text language sql immutable set search_path = '' as $$
  select case when p.class_name = 'Magistratura' then 'mag' else 'school' end $$;
create or replace function public.ask_clean(t text, p_max int) returns text language plpgsql immutable set search_path = '' as $$
declare v text := trim(regexp_replace(coalesce(t, ''), '\s+', ' ', 'g'));
begin
  if char_length(v) > p_max then raise exception 'Mətn çox uzundur (ən çox % simvol)', p_max; end if;
  if v ~* '(https?:|www\.|t\.me|wa\.me|\.(com|az|ru|net|org|io)\M|@)' or v ~ '(\d[\s().-]*){7,}' then
    raise exception 'Link, telefon nömrəsi və istifadəçi adı yazmaq olmaz'; end if;
  return v;
end $$;
create or replace function public.ask_talk(p uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.chat_mutes m where m.user_id = p and m.until > now()) then
    raise exception 'Müəllim yazmağını müvəqqəti dayandırıb'; end if;
end $$;

create or replace function public.ask_points(p_room text, p_from timestamptz) returns table (user_id uuid, pts int)
language sql stable security definer set search_path = '' as $$
  select x.u, sum(x.p)::int from (
    select a.user_id as u, 2 as p from public.ask_a a join public.ask_q q on q.id = a.qid where a.ok and a.at >= p_from and q.room = p_room and q.status <> 'off'
    union all select q.user_id, least(10, count(*))::int from public.ask_q q join public.ask_a a on a.qid = q.id
      where q.kind = 'quiz' and q.status = 'on' and a.ok = false and a.at >= p_from and q.room = p_room group by q.id
    union all select a.user_id, 5 from public.ask_q q join public.ask_a a on a.id = q.best_id where q.status = 'on' and a.status = 'on' and q.at >= p_from and q.room = p_room
  ) x group by x.u $$;
create or replace function public.ask_week() returns timestamptz language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku' $$;

create or replace function public.ask_info() returns json
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(); r text := public.ask_room(me); w timestamptz := public.ask_week(); d timestamptz := public.baku_today()::timestamp at time zone 'Asia/Baku';
begin
  return json_build_object('me', me.id, 'student', me.role = 'student', 'now', now(),
    'left', 10 - (select count(*) from public.ask_q where user_id = me.id and at >= d),
    'box', coalesce((select json_agg(t) from (
      select q.id, q.theme, q.at, p.full_name as name, p.class_name as class, q.to_user is not null as direct,
             (select count(*) from public.ask_a a where a.qid = q.id) as n, (select count(*) from public.ask_a a where a.qid = q.id and a.ok) as good,
             (select count(*) from public.ask_fire f where f.qid = q.id) as fire
        from public.ask_q q join public.profiles p on p.id = q.user_id and p.status = 'approved'
       where q.kind = 'quiz' and q.status = 'on' and q.room = r and q.user_id <> me.id and (q.to_user is null or q.to_user = me.id)
         and not exists (select 1 from public.ask_a a where a.qid = q.id and a.user_id = me.id)
       order by q.to_user is null, q.id desc limit 40) t), '[]'::json),
    'mine', coalesce((select json_agg(t) from (
      select q.id, q.kind, q.theme, q.text, q.opts, q.ans, q.at, q.status, p.full_name as to_name,
             (select count(*) from public.ask_a a where a.qid = q.id and a.status = 'on') as n, (select count(*) from public.ask_a a where a.qid = q.id and a.ok) as good,
             (select count(*) from public.ask_fire f where f.qid = q.id) as fire
        from public.ask_q q left join public.profiles p on p.id = q.to_user where q.user_id = me.id and q.status <> 'off' order by q.id desc limit 30) t), '[]'::json),
    'help', coalesce((select json_agg(t) from (
      select q.id, q.theme, q.text, q.at, q.best_id, q.user_id = me.id as mine, p.full_name as name, p.class_name as class,
             coalesce((select json_agg(json_build_object('id', a.id, 'body', a.body, 'name', b.full_name, 'class', b.class_name, 'mine', a.user_id = me.id, 'at', a.at) order by a.id = q.best_id desc nulls last, a.id)
                from public.ask_a a join public.profiles b on b.id = a.user_id where a.qid = q.id and a.status = 'on'), '[]'::json) as answers
        from public.ask_q q join public.profiles p on p.id = q.user_id and p.status = 'approved'
       where q.kind = 'help' and q.status = 'on' and q.room = r and q.at > now() - interval '30 days' order by q.best_id is not null, q.id desc limit 30) t), '[]'::json),
    'stamps', coalesce((select json_object_agg(t.theme, t.n) from (select q.theme, count(*) as n from public.ask_a a join public.ask_q q on q.id = a.qid
        where a.user_id = me.id and a.ok group by 1) t), '{}'::json),
    'helped', (select count(*) from public.ask_q q join public.ask_a a on a.id = q.best_id where a.user_id = me.id and a.status = 'on'),
    'total', coalesce((select pts from public.ask_points(r, '2020-01-01') where user_id = me.id), 0),
    'week', coalesce((select pts from public.ask_points(r, w) where user_id = me.id), 0),
    'top', coalesce((select json_agg(t) from (select p.id, p.full_name as name, p.class_name as class, k.pts from public.ask_points(r, w) k
        join public.profiles p on p.id = k.user_id and p.status = 'approved' and p.role = 'student' where k.pts > 0 order by k.pts desc, p.full_name limit 10) t), '[]'::json),
    'star', (select json_build_object('id', q.id, 'theme', q.theme, 'name', p.full_name, 'class', p.class_name, 'fire', count(*))
        from public.ask_q q join public.ask_fire f on f.qid = q.id join public.profiles p on p.id = q.user_id and p.status = 'approved'
       where q.at >= w and q.room = r and q.status = 'on' and q.to_user is null group by q.id, p.id order by count(*) desc, q.id limit 1),
    'duels', coalesce((select json_agg(t) from (
      select p.full_name as name, sum(x.me)::int as me, sum(x.they)::int as they from (
        select q.user_id as o, (a.ok)::int as me, 0 as they from public.ask_q q join public.ask_a a on a.qid = q.id and a.user_id = me.id where q.to_user = me.id
        union all select q.to_user, 0, (a.ok)::int from public.ask_q q join public.ask_a a on a.qid = q.id and a.user_id = q.to_user where q.user_id = me.id and q.to_user is not null
      ) x join public.profiles p on p.id = x.o group by p.id order by count(*) desc limit 8) t), '[]'::json));
end $$;

create or replace function public.ask_badge() returns json
language sql stable security definer set search_path = '' as $$
  select json_build_object('direct', (select count(*) from public.ask_q q where q.to_user = p.id and q.status = 'on' and not exists (select 1 from public.ask_a a where a.qid = q.id and a.user_id = p.id)),
    'fresh', (select count(*) from public.ask_q q where q.kind = 'quiz' and q.status = 'on' and q.to_user is null and q.user_id <> p.id and q.room = public.ask_room(p)
        and not exists (select 1 from public.ask_a a where a.qid = q.id and a.user_id = p.id)))
    from public.profiles p where p.id = auth.uid() and p.status = 'approved' $$;

create or replace function public.ask_people(p_q text) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); v text := trim(coalesce(p_q, ''));
begin
  if char_length(v) < 2 then return '[]'::json; end if;
  return (select coalesce(json_agg(t), '[]'::json) from (select id, full_name as name, class_name as class from public.profiles p
    where p.status = 'approved' and p.role = 'student' and p.id <> me.id and public.ask_room(p) = public.ask_room(me)
      and position(translate(lower(replace(v, 'İ', 'i')), 'ı', 'i') in translate(lower(replace(p.full_name, 'İ', 'i')), 'ı', 'i')) > 0 order by p.class_name = me.class_name desc, p.full_name limit 8) t);
end $$;

create or replace function public.ask_new(p_kind text, p_theme text, p_text text, p_good text default null, p_bad text[] default null, p_expl text default null, p_to uuid default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); v_t text := public.ask_clean(p_text, 300); v_g text; v_o text[]; v_e text; v_id bigint; v_to public.profiles; v_h int := extract(hour from now() at time zone 'Asia/Baku');
begin
  perform public.ask_talk(me.id);
  perform pg_advisory_xact_lock(778231, hashtext(me.id::text));
  if char_length(v_t) < 5 then raise exception 'Sual çox qısadır'; end if;
  if (select count(*) from public.ask_q where user_id = me.id and at >= public.baku_today()::timestamp at time zone 'Asia/Baku') >= 10 then raise exception 'Bu gün 10 zərf göndərmisən. Sabah davam et!'; end if;
  if exists (select 1 from public.ask_q where room = public.ask_room(me) and status <> 'off' and kind = p_kind and lower(text) = lower(v_t) and (to_user is null or user_id = me.id and to_user is not distinct from p_to)) then raise exception 'Belə sual artıq var. Başqa sual yaz'; end if;
  if p_kind = 'quiz' then
    v_g := public.ask_clean(p_good, 80); v_e := nullif(public.ask_clean(p_expl, 300), '');
    select array_agg(x) into v_o from (select public.ask_clean(b, 80) as x from unnest(p_bad) b) z where x <> '';
    if v_g = '' or coalesce(array_length(v_o, 1), 0) not between 2 and 3 then raise exception 'Düzgün cavabı və ən azı 2 səhv variantı yaz'; end if;
    v_o := v_o || v_g;
    if (select count(distinct lower(x)) from unnest(v_o) x) <> array_length(v_o, 1) then raise exception 'Variantlar fərqli olmalıdır'; end if;
    select array_agg(x order by random()) into v_o from unnest(v_o) x;
  elsif p_kind = 'help' then p_to := null;
  else raise exception 'Yanlış növ'; end if;
  if p_to is not null then
    select * into v_to from public.profiles p where p.id = p_to and p.id <> me.id and p.status = 'approved' and p.role = 'student' and public.ask_room(p) = public.ask_room(me);
    if not found then raise exception 'Şagird tapılmadı'; end if;
    if (select count(*) from public.ask_q q where q.user_id = me.id and q.to_user = p_to and q.status = 'on' and not exists (select 1 from public.ask_a a where a.qid = q.id and a.user_id = p_to)) >= 3 then
      raise exception 'Bu dostunda 3 açılmamış zərfin var. Əvvəlcə onları açsın'; end if;
  end if;
  insert into public.ask_q (user_id, room, kind, theme, text, opts, ans, expl, to_user)
  values (me.id, public.ask_room(me), p_kind, p_theme, v_t, v_o, array_position(v_o, v_g) - 1, v_e, p_to) returning id into v_id;
  if p_to is not null and v_h between 9 and 21 then
    insert into public.push_queue (kind, mode, title, body, url, users) values ('ask', 'users', '✉️ Sənə sirli zərf gəlib!', me.full_name || ' sənə sual göndərdi. Cavabı tapa bilərsən?', 'zerfler.html', array[p_to]);
  end if;
  return v_id;
end $$;

-- Şagirdin görə bildiyi sual
create or replace function public.ask_get(p_id bigint, me public.profiles) returns public.ask_q
language plpgsql stable security definer set search_path = '' as $$
declare q public.ask_q;
begin
  select * into q from public.ask_q x where x.id = p_id and x.status = 'on' and x.room = public.ask_room(me) and (x.to_user is null or me.id in (x.to_user, x.user_id));
  if not found then raise exception 'Bu zərf artıq yoxdur'; end if;
  return q;
end $$;
create or replace function public.ask_open(p_id bigint) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); q public.ask_q := public.ask_get(p_id, me);
begin
  if q.kind <> 'quiz' then raise exception 'Bu zərf artıq yoxdur'; end if;
  return (select json_build_object('id', q.id, 'theme', q.theme, 'text', q.text, 'opts', q.opts, 'name', p.full_name, 'class', p.class_name, 'from', q.user_id, 'direct', q.to_user is not null) from public.profiles p where p.id = q.user_id);
end $$;
create or replace function public.ask_answer(p_id bigint, p_choice int) returns json
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); q public.ask_q := public.ask_get(p_id, me); v_n int;
begin
  if q.kind <> 'quiz' or q.user_id = me.id then raise exception 'Öz zərfinə cavab vermək olmaz'; end if;
  if p_choice is null or p_choice < 0 or p_choice >= array_length(q.opts, 1) then raise exception 'Variant seç'; end if;
  insert into public.ask_a (qid, user_id, choice, ok) values (q.id, me.id, p_choice, p_choice = q.ans) on conflict do nothing;
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Bu zərfə artıq cavab vermisən'; end if;
  return json_build_object('ok', p_choice = q.ans, 'ans', q.ans, 'expl', q.expl,
    'stamps', (select count(*) from public.ask_a a join public.ask_q x on x.id = a.qid where a.user_id = me.id and a.ok and x.theme = q.theme),
    'n', (select count(*) from public.ask_a a where a.qid = q.id), 'good', (select count(*) from public.ask_a a where a.qid = q.id and a.ok));
end $$;
create or replace function public.ask_reply(p_id bigint, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); q public.ask_q := public.ask_get(p_id, me); v text := public.ask_clean(p_body, 300);
begin
  perform public.ask_talk(me.id);
  perform pg_advisory_xact_lock(778231, hashtext(me.id::text));
  if q.kind <> 'help' or v = '' then raise exception 'Cavabını yaz'; end if;
  if (select count(*) from public.ask_a where qid = q.id and user_id = me.id) >= 3 then raise exception 'Bir suala ən çox 3 cavab yazmaq olar'; end if;
  if (select count(*) from public.ask_a where user_id = me.id and body is not null and at > now() - interval '1 minute') >= 4 then raise exception 'Çox sürətli yazırsan, bir az gözlə'; end if;
  insert into public.ask_a (qid, user_id, body) values (q.id, me.id, v);
end $$;
create or replace function public.ask_best(p_aid bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true);
begin
  update public.ask_q q set best_id = a.id from public.ask_a a where a.id = p_aid and a.qid = q.id and a.status = 'on' and a.user_id <> me.id and q.user_id = me.id and q.kind = 'help' and q.best_id is null;
  if not found then raise exception 'Bu cavabı seçmək olmur'; end if;
end $$;
create or replace function public.ask_like(p_id bigint) returns int
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); q public.ask_q := public.ask_get(p_id, me);
begin
  if q.user_id = me.id or not exists (select 1 from public.ask_a where qid = q.id and user_id = me.id) then raise exception 'Əvvəlcə zərfə cavab ver'; end if;
  insert into public.ask_fire values (q.id, me.id) on conflict do nothing;
  return (select count(*) from public.ask_fire where qid = q.id);
end $$;
create or replace function public.ask_report(p_id bigint, p_aid bigint, p_why text) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true); q public.ask_q := public.ask_get(p_id, me); v int;
begin
  p_aid := coalesce(p_aid, 0);
  if p_aid <> 0 and not exists (select 1 from public.ask_a where id = p_aid and qid = q.id and body is not null) then raise exception 'Cavab tapılmadı'; end if;
  insert into public.ask_rep (qid, aid, user_id, why) values (q.id, p_aid, me.id, p_why) on conflict do nothing;
  select count(*) into v from public.ask_rep where qid = q.id and aid = p_aid;
  if v >= 2 or (q.to_user = me.id) then   -- şəxsi zərfdə bir şikayət kifayətdir
    if p_aid = 0 then update public.ask_q set status = 'hid' where id = q.id and not checked;
    else update public.ask_a set status = 'hid' where id = p_aid and not checked; end if;
  end if;
end $$;
create or replace function public.ask_delete(p_id bigint, p_aid bigint default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare me public.profiles := public.ask_me(true);
begin
  if coalesce(p_aid, 0) = 0 then update public.ask_q set status = 'off' where id = p_id and user_id = me.id;
  else update public.ask_a set status = 'off' where id = p_aid and qid = p_id and user_id = me.id and body is not null; end if;
end $$;

-- Müəllim paneli
create or replace function public.admin_ask(p_filter text default 'rep', p_q text default '') returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return json_build_object(
    'n', (select count(*) from public.ask_q), 'today', (select count(*) from public.ask_q where at >= public.baku_today()::timestamp at time zone 'Asia/Baku'),
    'ans', (select count(*) from public.ask_a), 'people', (select count(distinct u) from (select user_id u from public.ask_q union all select user_id from public.ask_a) z),
    'rep', (select count(distinct (r.qid, r.aid)) from public.ask_rep r join public.ask_q q on q.id = r.qid left join public.ask_a a on a.id = r.aid where case when r.aid = 0 then not q.checked and q.status <> 'off' else not a.checked and a.status <> 'off' end),
    'rows', coalesce((select json_agg(t) from (
      select q.id, q.kind, q.theme, q.text, q.opts, q.ans, q.expl, q.status, q.checked, q.at, q.user_id, p.full_name as name, p.class_name as class, o.full_name as to_name,
        exists (select 1 from public.chat_mutes m where m.user_id = q.user_id and m.until > now()) as muted,
        (select count(*) from public.ask_a a where a.qid = q.id) as n, (select count(*) from public.ask_a a where a.qid = q.id and a.ok) as good,
        (select json_agg(r.why) from public.ask_rep r where r.qid = q.id and r.aid = 0) as reps,
        (select json_agg(json_build_object('id', a.id, 'body', a.body, 'status', a.status, 'checked', a.checked, 'name', b.full_name, 'class', b.class_name, 'user_id', a.user_id, 'at', a.at,
             'reps', (select json_agg(r.why) from public.ask_rep r where r.aid = a.id)) order by a.id) from public.ask_a a join public.profiles b on b.id = a.user_id where a.qid = q.id and a.body is not null) as answers
        from public.ask_q q join public.profiles p on p.id = q.user_id left join public.profiles o on o.id = q.to_user
       where (p_filter <> 'rep' or (q.status <> 'off' and not q.checked and exists (select 1 from public.ask_rep r where r.qid = q.id and r.aid = 0))
              or exists (select 1 from public.ask_rep r join public.ask_a a on a.id = r.aid where r.qid = q.id and a.status <> 'off' and not a.checked))
         and (p_filter not in ('quiz', 'help') or q.kind = p_filter)
         and (coalesce(trim(p_q), '') = '' or position(lower(trim(p_q)) in lower(q.text || ' ' || p.full_name)) > 0)
       order by q.id desc limit 100) t), '[]'::json));
end $$;
create or replace function public.admin_ask_do(p_act text, p_id bigint, p_aid bigint default 0) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := case p_act when 'ok' then 'on' when 'off' then 'off' end;
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if v is null then raise exception 'Yanlış əməliyyat'; end if;
  if coalesce(p_aid, 0) = 0 then update public.ask_q set status = v, checked = true where id = p_id;
  else update public.ask_a set status = v, checked = true where id = p_aid and qid = p_id; end if;
end $$;
create or replace function public.admin_ask_mute(p_user uuid, p_on boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if p_on then insert into public.chat_mutes (user_id, until, reason) values (p_user, now() + interval '24 hours', 'Sirli zərflər') on conflict (user_id) do update set until = excluded.until, reason = excluded.reason;
  else delete from public.chat_mutes where user_id = p_user; end if;
end $$;

do $$ declare f text; begin
  foreach f in array array['ask_me(boolean)','ask_room(public.profiles)','ask_clean(text,int)','ask_talk(uuid)','ask_points(text,timestamptz)','ask_week()','ask_get(bigint,public.profiles)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon, authenticated'; end loop;
  foreach f in array array['ask_info()','ask_badge()','ask_people(text)','ask_new(text,text,text,text,text[],text,uuid)','ask_open(bigint)','ask_answer(bigint,int)','ask_reply(bigint,text)','ask_best(bigint)','ask_like(bigint)','ask_report(bigint,bigint,text)','ask_delete(bigint,bigint)','admin_ask(text,text)','admin_ask_do(text,bigint,bigint)','admin_ask_mute(uuid,boolean)'] loop
    execute 'revoke all on function public.' || f || ' from public, anon'; execute 'grant execute on function public.' || f || ' to authenticated'; end loop;
end $$;
notify pgrst, 'reload schema';
