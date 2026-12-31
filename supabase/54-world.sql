-- =====================================================================
--  WORDORA — 🌍 Ümumi xəritə: bütün şagirdlər BİR xəritədə ərazi uğrunda yarışır
--  • 28 ərazi (map_cities). Döyüş = 10 sual, hər düzgün cavab = 1 güc
--  • Ərazi bu ay orada ən çox gücü olan şagirdindir; bərabərlikdə sahibi qalır
--  • Eyni sual bir gündə yalnız bir dəfə sayılır. Hər ay yeni mövsüm başlayır
--  53-gifts.sql-dən SONRA. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================
create table if not exists public.world_hits (
  user_id uuid not null references public.profiles(id) on delete cascade, day date not null,
  qid int not null references public.daily_questions(id) on delete cascade,
  city_id int not null references public.map_cities(id) on delete cascade, ok boolean not null,
  at timestamptz not null default clock_timestamp(), primary key (user_id, day, qid)
);
create index if not exists world_hits_city on public.world_hits (city_id, day) where ok;
create table if not exists public.world_owner (
  season date not null, city_id int not null references public.map_cities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, power int not null,
  since timestamptz not null default clock_timestamp(), primary key (season, city_id)
);
create table if not exists public.world_events (
  id bigserial primary key, season date not null, city_id int not null references public.map_cities(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade, from_user uuid references public.profiles(id) on delete set null,
  at timestamptz not null default clock_timestamp()
);
alter table public.world_hits enable row level security;
alter table public.world_owner enable row level security;
alter table public.world_events enable row level security;
revoke all on public.world_hits, public.world_owner, public.world_events from anon, authenticated;

create or replace function public.world_season() returns date language sql stable security definer set search_path = '' as $$
  select date_trunc('month', public.baku_today())::date $$;
revoke all on function public.world_season() from public, anon, authenticated;

create or replace function public.world_info() returns json
language sql stable security definer set search_path = '' as $$
  with me as materialized (select public.bank_me() as id), s as (select public.world_season() as d),
  own as (select o.* from public.world_owner o join s on o.season = s.d join public.profiles p on p.id = o.user_id and p.status = 'approved')
  select json_build_object('me', (select id from me), 'season', (select d from s), 'now', now(),
    'student', (select p.role = 'student' from public.profiles p join me on me.id = p.id),
    'lands', (select json_agg(json_build_object('id', c.id, 'country', c.country, 'name', c.name, 'owner', o.user_id, 'oname', p.full_name, 'oclass', p.class_name,
        'power', o.power, 'mine', (select count(*) from public.world_hits h join me on h.user_id = me.id, s where h.city_id = c.id and h.ok and h.day >= s.d)) order by c.id)
      from public.map_cities c left join own o on o.city_id = c.id left join public.profiles p on p.id = o.user_id),
    'top', coalesce((select json_agg(t) from (select p.id, p.full_name as name, p.class_name as class, count(*) as n, sum(o.power) as power
        from own o join public.profiles p on p.id = o.user_id group by p.id order by count(*) desc, sum(o.power) desc limit 10) t), '[]'::json),
    'classes', coalesce((select json_agg(t) from (select p.class_name as class, count(*) as n from own o join public.profiles p on p.id = o.user_id group by 1 order by 2 desc, 1) t), '[]'::json),
    'events', coalesce((select json_agg(t) from (select e.id, c.name as land, p.full_name as name, f.full_name as from_name, e.from_user = me.id as lost, e.user_id = me.id as won, e.at
        from public.world_events e join s on e.season = s.d join public.map_cities c on c.id = e.city_id join public.profiles p on p.id = e.user_id
        left join public.profiles f on f.id = e.from_user cross join me order by e.id desc limit 30) t), '[]'::json),
    'last', (select json_build_object('name', p.full_name, 'class', p.class_name, 'n', count(*)) from public.world_owner o join public.profiles p on p.id = o.user_id, s
        where o.season = (s.d - interval '1 month')::date group by p.id order by count(*) desc, sum(o.power) desc limit 1)) $$;

create or replace function public.world_battle(p_city int) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.bank_me(); v_al text[];
begin
  if not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'Döyüşdə yalnız şagirdlər iştirak edir'; end if;
  select array(select lower(a) from unnest(aliases) a) into v_al from public.map_cities where id = p_city;
  return (select coalesce(json_agg(json_build_object('id', x.id, 'text', x.text, 'opts', x.opts, 'level', x.level)), '[]'::json) from (
    select q.id, q.text, q.opts, q.level from public.daily_questions q
     where q.active and q.subject = 'en' and lower(q.topic) = any (v_al)
       and not exists (select 1 from public.world_hits h where h.user_id = me and h.day = public.baku_today() and h.qid = q.id)
       and not exists (select 1 from public.daily_sets d where d.user_id = me and d.day = public.baku_today() and d.done_at is null and q.id = any (coalesce(d.qids, '{}')))
     order by random() limit 10) x);
end $$;

create or replace function public.world_answer(p_city int, p_qid int, p_choice int) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me(); r json; v_n int := 0; v_pow int; o public.world_owner; v_s date := public.world_season(); v_won boolean := false;
begin
  if not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'Döyüşdə yalnız şagirdlər iştirak edir'; end if;
  if not exists (select 1 from public.map_cities c join public.daily_questions q on q.id = p_qid and q.active and q.subject = 'en' where c.id = p_city
                   and lower(q.topic) = any (array(select lower(a) from unnest(c.aliases) a))) then raise exception 'Sual bu əraziyə aid deyil'; end if;
  r := public.bank_check(p_qid, p_choice);
  perform pg_advisory_xact_lock(778230, p_city);
  insert into public.world_hits (user_id, day, qid, city_id, ok) values (me, public.baku_today(), p_qid, p_city, (r->>'ok')::boolean) on conflict do nothing;
  get diagnostics v_n = row_count;
  select count(*) into v_pow from public.world_hits where user_id = me and city_id = p_city and ok and day >= v_s;
  select * into o from public.world_owner where season = v_s and city_id = p_city;
  if v_n > 0 and (r->>'ok')::boolean then
    if o.user_id = me then update public.world_owner set power = v_pow where season = v_s and city_id = p_city;
    elsif o.user_id is null or v_pow > o.power or not exists (select 1 from public.profiles where id = o.user_id and status = 'approved') then
      if v_pow >= 5 then
        insert into public.world_owner (season, city_id, user_id, power) values (v_s, p_city, me, v_pow)
        on conflict (season, city_id) do update set user_id = me, power = v_pow, since = clock_timestamp();
        insert into public.world_events (season, city_id, user_id, from_user) values (v_s, p_city, me, o.user_id);
        v_won := true;
      end if;
    end if;
  end if;
  return json_build_object('ok', r->'ok', 'ans', r->'ans', 'expl', r->'expl', 'power', v_pow, 'won', v_won,
                           'need', case when v_won or o.user_id = me then 0 else greatest(5, coalesce(o.power, 0) + 1) - v_pow end);
end $$;
revoke all on function public.world_info(), public.world_battle(int), public.world_answer(int, int, int) from public, anon;
grant execute on function public.world_info(), public.world_battle(int), public.world_answer(int, int, int) to authenticated;
