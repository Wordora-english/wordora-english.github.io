-- =====================================================================
--  WORDORA — 🎬 Shadowing: video kitabxanası
--  Gündəlik kəsit əvvəlki kimi qalır, üstəlik şagird istədiyi videonu seçib məşq edir.
--  53-gifts.sql-dən SONRA. (53 təkrar işə salınsa, bu da təkrar işə salınmalıdır.)
--  Videoların özü (1000-dən çox) bazaya ayrıca yüklənib, siyahı burada yoxdur.
-- =====================================================================
alter table public.shadow_clips add column if not exists cat text not null default 'film';
do $$ begin
  alter table public.shadow_clips add constraint shadow_cat check (cat in ('film', 'dialog', 'nature', 'science', 'idiom'));
exception when duplicate_object then null; end $$;
create index if not exists shadow_clips_lv on public.shadow_clips (level, sort, id) where active;
create table if not exists public.shadow_extra (
  user_id uuid not null references public.profiles(id) on delete cascade,
  clip_id int not null references public.shadow_clips(id) on delete cascade,
  day date not null, reps int not null default 1, primary key (user_id, clip_id));
create index if not exists shadow_extra_day on public.shadow_extra (day);
alter table public.shadow_extra enable row level security;
revoke all on public.shadow_extra from anon, authenticated;

create or replace function public.shadow_today(p_level text default null) returns json
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; v_day date := public.baku_today(); v_lv text; v_streak int := 0; d date;
begin
  select * into me from public.profiles where id = public.bank_me();
  v_lv := case when p_level in ('A1','A2','B1','B2') then p_level
               when me.class_name in ('5','6') then 'A1' when me.class_name in ('7','8') then 'A2'
               when me.class_name in ('9','10') then 'B1' else 'B2' end;
  d := case when exists (select 1 from public.shadow_done where user_id = me.id and day = v_day) or exists (select 1 from public.shadow_extra where user_id = me.id and day = v_day) then v_day else v_day - 1 end;
  while exists (select 1 from public.shadow_done where user_id = me.id and day = d) or exists (select 1 from public.shadow_extra where user_id = me.id and day = d) loop v_streak := v_streak + 1; d := d - 1; end loop;
  return json_build_object('level', v_lv, 'day', v_day, 'streak', v_streak, 'admin', me.role = 'admin',
    'total', (select count(*) from public.shadow_done where user_id = me.id) + (select count(*) from public.shadow_extra where user_id = me.id),
    'today_users', (select count(distinct user_id) from public.shadow_done where day = v_day),
    'videos', (select count(distinct yt) from public.shadow_clips where active),
    'days', (select json_agg(json_build_object('day', g::date, 'clip', to_json(public.shadow_clip_for(v_lv, g::date)),
                'done', exists (select 1 from public.shadow_done s where s.user_id = me.id and s.day = g::date and s.level = v_lv)) order by g desc)
               from generate_series(greatest(v_day - 6, date '2026-12-31'), v_day, interval '1 day') g),
    'top', coalesce((select json_agg(t) from (select p.full_name as name, p.class_name as class, count(*) as n, p.id = me.id as me
              from (select user_id, day from public.shadow_done union all select user_id, day from public.shadow_extra) s join public.profiles p on p.id = s.user_id and p.role = 'student' and p.status = 'approved'
             where s.day >= date_trunc('month', v_day)::date group by p.id order by count(*) desc, min(s.day) limit 10) t), '[]'::json));
end $$;

-- Kitabxana: videolar (hissələri ilə), 24-24
create or replace function public.shadow_lib(p_level text, p_cat text default null, p_q text default null, p_off int default 0) returns json
language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.bank_me(); v text := translate(lower(replace(trim(coalesce(p_q, '')), 'İ', 'i')), 'ı', 'i');
begin
  return (with v as (
      select c.yt, min(c.sort) as s, regexp_replace(min(c.title), ' · \d+$', '') as title, min(c.source) as source, min(c.cat) as cat,
             json_agg(json_build_object('id', c.id, 't0', c.t0, 't1', c.t1, 'done', e.user_id is not null or d.clip_id is not null) order by c.t0) as parts
        from public.shadow_clips c left join public.shadow_extra e on e.clip_id = c.id and e.user_id = me
        left join (select distinct clip_id from public.shadow_done where user_id = me) d on d.clip_id = c.id
       where c.active and c.level = p_level and (p_cat is null or c.cat = p_cat)
         and (v = '' or position(v in translate(lower(c.title || ' ' || c.source), 'ı', 'i')) > 0)
       group by c.yt)
    select json_build_object('n', (select count(*) from v),
      'cats', (select json_object_agg(x.cat, x.n) from (select cat, count(distinct yt) as n from public.shadow_clips where active and level = p_level group by cat) x),
      'rows', coalesce((select json_agg(t) from (select yt, title, source, cat, parts from v order by s, yt limit 24 offset greatest(coalesce(p_off, 0), 0)) t), '[]'::json)));
end $$;

create or replace function public.shadow_lib_finish(p_clip int, p_reps int) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me(); v_day date := public.baku_today();
begin
  if not exists (select 1 from public.shadow_clips where id = p_clip and active) then raise exception 'Video tapılmadı'; end if;
  if (select count(*) from public.shadow_extra where user_id = me and day = v_day) >= 40 then raise exception 'Bu gün 40 hissə tamamlamısan, afərin! Sabah davam et'; end if;
  insert into public.shadow_extra (user_id, clip_id, day, reps) values (me, p_clip, v_day, least(greatest(coalesce(p_reps, 1), 1), 100))
  on conflict (user_id, clip_id) do nothing;
end $$;

-- Admin siyahısı: axtarış və ən çox 150 sətir ('list' zamanı p_title axtarış sözüdür)
create or replace function public.admin_shadow(p_act text, p_id int default null, p_level text default null, p_title text default null,
                                              p_yt text default null, p_t0 int default 0, p_t1 int default 60) returns json
language plpgsql security definer set search_path = '' as $$
declare v text := case when p_act = 'list' then lower(trim(coalesce(p_title, ''))) else '' end;
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if p_act = 'add' then
    insert into public.shadow_clips (level, title, source, yt, t0, t1, sort)
    values (p_level, trim(p_title), 'YouTube', p_yt, p_t0, p_t1, (select coalesce(max(sort), 0) + 1 from public.shadow_clips));
  elsif p_act = 'toggle' then update public.shadow_clips c set active = not (select active from public.shadow_clips where id = p_id) where c.yt = (select yt from public.shadow_clips where id = p_id);   -- videonun bütün hissələri
  elsif p_act = 'level' then update public.shadow_clips set level = p_level where yt = (select yt from public.shadow_clips where id = p_id);
  end if;
  return (select coalesce(json_agg(x), '[]'::json) from (select min(id) as id, yt, min(level) as level, min(t0) as t0, regexp_replace(min(title), ' · \d+$', '') as title, bool_or(active) as active
      from public.shadow_clips where v = '' or position(v in lower(title)) > 0 group by yt order by max(id) desc limit 150) x);
end $$;
revoke all on function public.shadow_lib(text, text, text, int), public.shadow_lib_finish(int, int), public.shadow_today(text), public.admin_shadow(text, int, text, text, text, int, int) from public, anon;
grant execute on function public.shadow_lib(text, text, text, int), public.shadow_lib_finish(int, int), public.shadow_today(text), public.admin_shadow(text, int, text, text, text, int, int) to authenticated;
notify pgrst, 'reload schema';
