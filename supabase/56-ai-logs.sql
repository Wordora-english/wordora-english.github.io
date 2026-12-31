-- =====================================================================
--  WORDORA — 🤖 AI sualları paneli: şagirdlər Wordora AI-dan nə soruşur
--  • Hər sual və cavab yazılır, yalnız admin oxuyur. Şagirdə bu barədə səhifədə açıq yazılır
--  • 180 gündən köhnə yazılar silinir.  52-ai.sql-dən SONRA. Təkrar işə salmaq olar.
--  Sonda: yeni sual mövzuları xəritə ərazilərinə bağlanır (53-dən SONRA işə salın)
-- =====================================================================
create table if not exists public.ai_logs (
  id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  at timestamptz not null default clock_timestamp(), mode text not null default 'chat', q text not null, a text, old boolean not null default false
);
create index if not exists ai_logs_user on public.ai_logs (user_id, id desc);
alter table public.ai_logs enable row level security;
revoke all on public.ai_logs from anon, authenticated;

create or replace function public.ai_log(p_mode text, p_q text, p_a text) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me();
begin
  if coalesce(trim(p_q), '') = '' or (select count(*) from public.ai_logs where user_id = me and at > now() - interval '1 day') > 400 then return; end if;
  insert into public.ai_logs (user_id, mode, q, a) values (me, case when p_mode in ('chat','talk','quiz') then p_mode else 'chat' end, left(p_q, 2500), left(p_a, 6000));
  delete from public.ai_logs where user_id = me and at < now() - interval '180 days';
end $$;

-- Şagirdin öz telefonunda qalan əvvəlki söhbətlər (bir dəfə, şagird xəbərdarlığı qəbul edəndən sonra)
create or replace function public.ai_log_old(p_items jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := public.bank_me();
begin
  if jsonb_typeof(p_items) <> 'array' or exists (select 1 from public.ai_logs where user_id = me and old) then return; end if;
  insert into public.ai_logs (user_id, mode, q, a, old)
  select me, case when x->>'mode' in ('chat','talk','quiz') then x->>'mode' else 'chat' end, left(x->>'q', 2500), left(x->>'a', 6000), true
    from (select x from jsonb_array_elements(p_items) with ordinality t(x, n) where coalesce(trim(x->>'q'), '') <> '' order by n limit 70) z;
end $$;

create or replace function public.admin_ai_people() returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return coalesce((select json_agg(t order by t.last desc nulls last, t.asked desc) from (
    select p.id, p.full_name as name, p.class_name as class, p.role, coalesce(u.n, 0) as asked, coalesce(u.today, 0) as today, coalesce(l.n, 0) as saved, greatest(l.last, u.last) as last
      from public.profiles p
      left join (select user_id, sum(n) as n, sum(n) filter (where day = public.baku_today()) as today, max(day)::timestamptz as last from public.ai_usage group by 1) u on u.user_id = p.id
      left join (select user_id, count(*) as n, max(at) as last from public.ai_logs group by 1) l on l.user_id = p.id
     where u.n > 0 or l.n > 0) t), '[]'::json);
end $$;

create or replace function public.admin_ai_logs(p_user uuid default null, p_search text default null, p_before bigint default null) returns json
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return coalesce((select json_agg(t order by t.id desc) from (
    select l.id, l.at, l.mode, l.q, l.a, l.old, p.full_name as name, p.class_name as class, p.id as uid
      from public.ai_logs l join public.profiles p on p.id = l.user_id
     where (p_user is null or l.user_id = p_user) and (p_before is null or l.id < p_before)
       and (coalesce(p_search, '') = '' or position(lower(p_search) in lower(l.q)) > 0)
     order by l.id desc limit 40) t), '[]'::json);
end $$;
revoke all on function public.ai_log(text, text, text), public.ai_log_old(jsonb), public.admin_ai_people(), public.admin_ai_logs(uuid, text, bigint) from public, anon;
grant execute on function public.ai_log(text, text, text), public.ai_log_old(jsonb), public.admin_ai_people(), public.admin_ai_logs(uuid, text, bigint) to authenticated;

-- Yeni mövzuların xəritə əraziləri
update public.map_cities c set aliases = c.aliases || v.a from (values
  (1,'Numerals and dates'),(7,'So, such, too, enough'),(12,'Future Perfect and Future Continuous'),(20,'Question words and word order'),
  (23,'Prepositions of time and place'),(25,'Spelling'),(26,'Collocations: make, do, have, take, go'),(28,'Idioms')) v(id, a)
 where c.id = v.id and not (v.a = any (c.aliases));
