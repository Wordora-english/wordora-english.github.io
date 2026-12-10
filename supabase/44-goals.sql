-- =====================================================================
--  WORDORA — 🎯 Hədəfim: universitet, ixtisas və bal hədəfləri
--  * 11-ci (və 10-cu) sinif: qrup, universitet, ixtisas + hədəf ballar:
--      ümumi (700-dən) = buraxılış (300-dən) + qəbul / blok (400-dən), ingilis dili (100-dən)
--  * 9-cu sinif (və aşağı): yalnız buraxılış imtahanı — ümumi (300-dən) və ingilis dili (100-dən)
--  * Şagird hədəfini özü qoyur; müəllim hamısını görür.
--  * İngilis dili üzrə indiki səviyyə: Wordora sınaqlarının (nəticəsi açılmış) son 3-ünün ortası.
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run
--  (Faylı ikinci dəfə işə salmaq təhlükəsizdir.)
-- =====================================================================

create table if not exists public.goals (
  user_id    uuid primary key references public.profiles(id) on delete cascade,
  mode       text not null check (mode in ('9', '11')),
  grp        smallint check (grp between 1 and 5),
  uni        text check (char_length(uni) <= 160),
  spec       text check (char_length(spec) <= 220),
  form       text check (char_length(form) <= 20),
  pass_paid  numeric check (pass_paid between 0 and 700),
  pass_free  numeric check (pass_free between 0 and 700),
  t_total    numeric check (t_total between 0 and 700),
  t_bur      numeric check (t_bur between 0 and 300),
  t_eng      numeric check (t_eng between 0 and 100),
  note       text check (char_length(note) <= 300),
  updated_at timestamptz not null default now()
);
alter table public.goals enable row level security;   -- yalnız aşağıdakı funksiyalar vasitəsilə
revoke all on public.goals from anon, authenticated;

-- Şagirdin sinfinə görə rejim: 10–11 → universitet (700), qalanları → 9-cu sinif buraxılışı (300)
create or replace function public.goal_mode(p_class text)
returns text
language sql immutable set search_path = ''
as $$ select case when p_class in ('10', '11') then '11' when p_class ~ '^[0-9]+$' then '9' end; $$;

-- İngilis dili: nəticəsi açılmış sınaqlar (faizlə) — son 3-ün ortası, ən yaxşı, say
create or replace function public.goal_eng(p_user uuid)
returns json
language sql stable security definer set search_path = ''
as $$
  with r as (
    select a.submitted_at as at, a.score / nullif(public.test_total(t.questions), 0) * 100 as pct
      from public.attempts a join public.tests t on t.id = a.test_id
     where a.user_id = p_user and a.status <> 'in_progress' and a.score is not null
       and (t.results_mode = 'instant' or t.results_released)
    union all
    select p.created_at, p.score / nullif(public.test_total(t.questions), 0) * 100
      from public.paper_entries p join public.tests t on t.id = p.test_id
     where p.user_id = p_user and p.score is not null and t.results_released
  ), s as (select * from r where pct is not null order by at desc)
  select json_build_object(
    'n',    (select count(*) from s),
    'last3', (select round(avg(least(pct, 100))::numeric, 1) from (select pct from s order by at desc limit 3) x),
    'best', (select round(max(least(pct, 100))::numeric, 1) from s),
    'first', (select round(least(pct, 100)::numeric, 1) from s order by at asc limit 1));
$$;
revoke execute on function public.goal_eng(uuid) from public, anon, authenticated;

create or replace function public.my_goal()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare p public.profiles; g public.goals;
begin
  select * into p from public.profiles where id = auth.uid();
  if not found or p.status <> 'approved' then raise exception 'Hesabın aktiv deyil'; end if;
  select * into g from public.goals where user_id = p.id;
  return json_build_object('mode', public.goal_mode(p.class_name), 'class', p.class_name,
                           'goal', case when g.user_id is null then null else to_json(g) end,
                           'eng', public.goal_eng(p.id));
end;
$$;
revoke execute on function public.my_goal() from public, anon;
grant  execute on function public.my_goal() to authenticated;

create or replace function public.set_goal(p jsonb)
returns json
language plpgsql security definer set search_path = ''
as $$
declare me public.profiles; m text;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' or me.role <> 'student' then raise exception 'Hədəfi yalnız şagird qoya bilər'; end if;
  m := public.goal_mode(me.class_name);
  if m is null then raise exception 'Bu bölmə 9-cu və 11-ci sinif şagirdləri üçündür'; end if;
  insert into public.goals as g (user_id, mode, grp, uni, spec, form, pass_paid, pass_free, t_total, t_bur, t_eng, note, updated_at)
  values (me.id, m,
          case when m = '11' then nullif(p ->> 'grp', '')::smallint end,
          case when m = '11' then nullif(trim(p ->> 'uni'), '') end,
          case when m = '11' then nullif(trim(p ->> 'spec'), '') end,
          case when m = '11' then nullif(trim(p ->> 'form'), '') end,
          case when m = '11' then nullif(p ->> 'pass_paid', '')::numeric end,
          case when m = '11' then nullif(p ->> 'pass_free', '')::numeric end,
          case when m = '11' then nullif(p ->> 't_total', '')::numeric end,
          nullif(p ->> 't_bur', '')::numeric,
          nullif(p ->> 't_eng', '')::numeric,
          nullif(trim(p ->> 'note'), ''),
          now())
  on conflict (user_id) do update set
    mode = excluded.mode, grp = excluded.grp, uni = excluded.uni, spec = excluded.spec, form = excluded.form,
    pass_paid = excluded.pass_paid, pass_free = excluded.pass_free, t_total = excluded.t_total,
    t_bur = excluded.t_bur, t_eng = excluded.t_eng, note = excluded.note, updated_at = now();
  return public.my_goal();
end;
$$;
revoke execute on function public.set_goal(jsonb) from public, anon;
grant  execute on function public.set_goal(jsonb) to authenticated;

create or replace function public.clear_goal()
returns void
language sql security definer set search_path = ''
as $$ delete from public.goals where user_id = auth.uid(); $$;
revoke execute on function public.clear_goal() from public, anon;
grant  execute on function public.clear_goal() to authenticated;

-- Müəllim: bütün şagirdlərin hədəfləri (hədəf qoymayanlar da — boş sətirlə)
create or replace function public.admin_goals()
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Yalnız müəllim üçün'; end if;
  return (select coalesce(json_agg(x order by x.has desc, x.class_name, x.full_name), '[]'::json) from (
    select p.id, p.full_name, p.class_name, (g.user_id is not null) as has,
           g.mode, g.grp, g.uni, g.spec, g.form, g.pass_paid, g.pass_free, g.t_total, g.t_bur, g.t_eng, g.note, g.updated_at,
           public.goal_eng(p.id) as eng
      from public.profiles p left join public.goals g on g.user_id = p.id
     where p.role = 'student' and p.status = 'approved' and public.goal_mode(p.class_name) is not null) x);
end;
$$;
revoke execute on function public.admin_goals() from public, anon;
grant  execute on function public.admin_goals() to authenticated;

notify pgrst, 'reload schema';
