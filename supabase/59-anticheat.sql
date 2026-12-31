-- =====================================================================
--  WORDORA — 🛡️ Xəritə oyunlarında hilə qoruması
--  ÜMUMİ XƏRİTƏ
--   • Döyüş serverdə aparılır: suallar bir-bir verilir, hər suala 45 saniyə
--   • Güc yalnız döyüş düzgün bitəndə yazılır. Səhifədən çıxanda döyüş ləğv olunur
--   • Bu gün: 1-ci dəfə xəbərdarlıq, 2-ci dəfə 1 saat fasilə, 3-cü dəfə sabaha qədər
--   • Bu gün sual bankında və ya əvvəlki döyüşdə görülən sual döyüşə düşmür
--  MƏNİM XƏRİTƏM
--   • Səhv cavabdan sonra eyni sualı həmin gün düzəltmək şəhəri fəth etməyə saymır (sabah sayır)
--  54-world.sql və 56-ai-logs.sql-dən SONRA. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================
create table if not exists public.world_runs (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  city_id int not null references public.map_cities(id) on delete cascade,
  day date not null, qids int[] not null, oks boolean[] not null default '{}',
  q_at timestamptz, state text not null default 'on' check (state in ('on', 'done', 'drop', 'cheat', 'forgiven')),
  why text, sec int, at timestamptz not null default clock_timestamp(), end_at timestamptz
);
create index if not exists world_runs_user on public.world_runs (user_id, day);
alter table public.world_runs enable row level security;
revoke all on public.world_runs from anon, authenticated;

-- Bu günkü pozuntulara görə fasilə nə vaxta qədərdir (null — oynaya bilər)
create or replace function public.world_lock(p uuid) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select case when count(*) >= 3 then (public.baku_today() + 1)::timestamp at time zone 'Asia/Baku'
              when count(*) = 2 and max(end_at) + interval '1 hour' > now() then max(end_at) + interval '1 hour' end
    from public.world_runs where user_id = p and day = public.baku_today() and state = 'cheat' $$;
create or replace function public.world_student() returns uuid
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.bank_me();
begin
  if not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'Döyüşdə yalnız şagirdlər iştirak edir'; end if;
  return me;
end $$;

create or replace function public.world_battle(p_city int) returns json
language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := public.world_student(); v_al text[]; v_l timestamptz := public.world_lock(me); v_q int[]; v_id bigint; d date := public.baku_today();
begin
  if v_l is not null then raise exception 'Döyüşdən çıxdığın üçün fasilədəsən. Yenidən oynaya bilərsən: %', to_char(v_l at time zone 'Asia/Baku', 'DD.MM HH24:MI'); end if;
  perform pg_advisory_xact_lock(778232, hashtext(me::text));
  update public.world_runs set state = 'drop', end_at = now() where user_id = me and state = 'on';
  select array(select lower(a) from unnest(aliases) a) into v_al from public.map_cities where id = p_city;
  select array_agg(id) into v_q from (
    select q.id from public.daily_questions q
     where q.active and q.subject = 'en' and lower(q.topic) = any (v_al)
       and not exists (select 1 from public.world_hits h where h.user_id = me and h.day = d and h.qid = q.id)
       and not exists (select 1 from public.world_runs r where r.user_id = me and r.day = d and q.id = any (r.qids[1:coalesce(array_length(r.oks, 1), 0) + 1]))
       and not exists (select 1 from public.bank_progress b where b.user_id = me and b.qid = q.id and (b.updated_at at time zone 'Asia/Baku')::date = d)
       and not exists (select 1 from public.daily_sets s where s.user_id = me and s.day = d and s.done_at is null and q.id = any (coalesce(s.qids, '{}')))
     order by random() limit 10) x;
  if v_q is null then return json_build_object('n', 0); end if;
  insert into public.world_runs (user_id, city_id, day, qids) values (me, p_city, d, v_q) returning id into v_id;
  return json_build_object('run', v_id, 'n', array_length(v_q, 1), 'sec', 45);
end $$;

create or replace function public.world_run(p_run bigint, p_me uuid) returns public.world_runs
language plpgsql security definer set search_path = '' as $$
declare r public.world_runs;
begin
  select * into r from public.world_runs where id = p_run and user_id = p_me and state = 'on' for update;
  if not found or r.at < now() - interval '20 minutes' then raise exception 'Bu döyüş artıq bitib. Yenidən başla'; end if;
  return r;
end $$;

-- Növbəti sual (təkrar çağırılanda saat sıfırlanmır)
create or replace function public.world_next(p_run bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare r public.world_runs := public.world_run(p_run, public.world_student()); i int := coalesce(array_length(r.oks, 1), 0) + 1;
begin
  if i > array_length(r.qids, 1) then return null; end if;
  if r.q_at is null then r.q_at := clock_timestamp(); update public.world_runs set q_at = r.q_at where id = r.id; end if;
  return (select json_build_object('i', i, 'text', q.text, 'opts', q.opts, 'level', q.level, 'left', greatest(0, 45 - extract(epoch from clock_timestamp() - r.q_at))) from public.daily_questions q where q.id = r.qids[i]);
end $$;

-- p_choice null: vaxt bitdi
create or replace function public.world_answer(p_run bigint, p_choice int) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.world_student(); r public.world_runs := public.world_run(p_run, me); i int := coalesce(array_length(r.oks, 1), 0) + 1; j json; s numeric; v_ok boolean; v_late boolean; v_fast boolean;
begin
  if r.q_at is null or i > array_length(r.qids, 1) then raise exception 'Əvvəlcə sualı aç'; end if;
  s := extract(epoch from clock_timestamp() - r.q_at); v_late := s > 49; v_fast := s < 1;
  j := public.bank_check(r.qids[i], case when v_late then null else p_choice end);
  v_ok := (j->>'ok')::boolean and not v_fast;
  update public.world_runs set oks = oks || v_ok, q_at = null where id = r.id;
  return json_build_object('ok', v_ok, 'ans', j->'ans', 'expl', j->'expl', 'late', v_late, 'fast', v_fast);
end $$;

-- Döyüşü bitir: güc indi yazılır
create or replace function public.world_end(p_run bigint) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.world_student(); r public.world_runs := public.world_run(p_run, me); v_pow int; o public.world_owner; v_s date := public.world_season(); v_won boolean := false; v_n int := coalesce(array_length(r.oks, 1), 0);
begin
  perform pg_advisory_xact_lock(778230, r.city_id);
  update public.world_runs set state = 'done', end_at = clock_timestamp() where id = r.id;
  insert into public.world_hits (user_id, day, qid, city_id, ok) select me, r.day, r.qids[g], r.city_id, r.oks[g] from generate_series(1, v_n) g on conflict do nothing;
  select count(*) into v_pow from public.world_hits where user_id = me and city_id = r.city_id and ok and day >= v_s;
  select * into o from public.world_owner where season = v_s and city_id = r.city_id;
  if true = any (r.oks) then
    if o.user_id = me then update public.world_owner set power = v_pow where season = v_s and city_id = r.city_id;
    elsif v_pow >= 5 and (o.user_id is null or v_pow > o.power or not exists (select 1 from public.profiles where id = o.user_id and status = 'approved')) then
      insert into public.world_owner (season, city_id, user_id, power) values (v_s, r.city_id, me, v_pow)
      on conflict (season, city_id) do update set user_id = me, power = v_pow, since = clock_timestamp();
      insert into public.world_events (season, city_id, user_id, from_user) values (v_s, r.city_id, me, o.user_id);
      v_won := true;
    end if;
  end if;
  return json_build_object('power', v_pow, 'won', v_won, 'need', case when v_won or o.user_id = me then 0 else greatest(5, coalesce(o.power, 0) + 1) - v_pow end);
end $$;

-- Döyüş vaxtı səhifədən çıxdı: döyüş ləğv olunur
create or replace function public.world_leave(p_run bigint, p_why text, p_sec int) returns json
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.world_student(); v int;
begin
  update public.world_runs set state = 'cheat', why = left(p_why, 60), sec = least(greatest(coalesce(p_sec, 0), 0), 86400), end_at = clock_timestamp() where id = p_run and user_id = me and state = 'on';
  select count(*) into v from public.world_runs where user_id = me and day = public.baku_today() and state = 'cheat';
  return json_build_object('n', v, 'until', public.world_lock(me));
end $$;

create or replace function public.admin_world_cheats() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return (select coalesce(json_agg(t), '[]'::json) from (
    select p.id, p.full_name as name, p.class_name as class, count(*) as n, count(*) filter (where r.day = public.baku_today()) as today, max(r.end_at) as at,
           (array_agg(r.why || ', ' || coalesce(r.sec, 0) || ' san' order by r.end_at desc))[1] as why, public.world_lock(p.id) as until
      from public.world_runs r join public.profiles p on p.id = r.user_id where r.state = 'cheat' and r.day > public.baku_today() - 30 group by p.id order by max(r.end_at) desc limit 50) t);
end $$;
create or replace function public.admin_world_forgive(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  update public.world_runs set state = 'forgiven' where user_id = p_user and state = 'cheat' and day = public.baku_today();
end $$;

drop function if exists public.world_answer(int, int, int);

-- ---------- Mənim xəritəm: eyni gündə "səhv → cavabı gör → düzəlt" saymır ----------
alter table public.bank_progress add column if not exists map_ok boolean;   -- null: köhnə cavablar, last_ok sayılır
create or replace function public.bank_check(p_qid int, p_choice int)
returns json
language plpgsql security definer set search_path = ''
as $$
declare v_me uuid := public.bank_me(); q public.daily_questions; v_ok boolean;
begin
  select * into q from public.daily_questions where id = p_qid and active;
  if not found then raise exception 'Sual tapılmadı'; end if;
  -- bugünkü (bitməmiş) gündəlik məşqin suallarının cavabı burada göstərilmir
  if exists (select 1 from public.daily_sets d where d.user_id = v_me and d.day = public.baku_today()
                and d.done_at is null and p_qid = any (coalesce(d.qids, '{}'))) then
    raise exception 'Bu sual bugünkü gündəlik məşqdədir — əvvəlcə məşqi bitir';
  end if;
  v_ok := p_choice is not null and p_choice = q.ans;
  insert into public.bank_progress as b (user_id, qid, tries, last_ok, ever_ok, last_choice, map_ok)
  values (v_me, p_qid, 1, v_ok, v_ok, p_choice, v_ok)
  on conflict (user_id, qid) do update
     set tries = b.tries + 1, last_ok = excluded.last_ok, ever_ok = b.ever_ok or excluded.last_ok,
         map_ok = excluded.last_ok and (coalesce(b.map_ok, b.last_ok) or (b.updated_at at time zone 'Asia/Baku')::date < public.baku_today()),
         last_choice = excluded.last_choice, updated_at = now();
  return json_build_object('ok', v_ok, 'ans', q.ans, 'expl', q.expl);
end;
$$;
create or replace function public.map_progress(p_user uuid)
returns table (city_id int, ok numeric, n numeric)
language sql stable security definer set search_path = '' as $$
  with al as materialized (select c.id, lower(a) as t from public.map_cities c cross join unnest(c.aliases) a),
  f as (
    select lower(q.topic) as t, (case when coalesce(b.map_ok, b.last_ok) then 1 else 0 end)::numeric as v
      from public.bank_progress b join public.daily_questions q on q.id = b.qid where b.user_id = p_user
    union all
    select lower(x.topic), x.frac from public.topic_facts(p_user) x)
  select al.id, sum(f.v), count(*)::numeric from al join f on f.t = al.t group by al.id;
$$;

revoke all on function public.world_lock(uuid), public.world_student(), public.world_run(bigint, uuid), public.map_progress(uuid) from public, anon, authenticated;
revoke all on function public.bank_check(int, int), public.world_battle(int), public.world_next(bigint), public.world_answer(bigint, int), public.world_end(bigint), public.world_leave(bigint, text, int), public.admin_world_cheats(), public.admin_world_forgive(uuid) from public, anon;
grant execute on function public.bank_check(int, int), public.world_battle(int), public.world_next(bigint), public.world_answer(bigint, int), public.world_end(bigint), public.world_leave(bigint, text, int), public.admin_world_cheats(), public.admin_world_forgive(uuid) to authenticated;
notify pgrst, 'reload schema';
