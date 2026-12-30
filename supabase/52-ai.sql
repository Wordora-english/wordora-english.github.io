-- =====================================================================
--  WORDORA — 🤖 Wordora AI (ingilis dili köməkçisi)
--  Süni intellekt Cloudflare Workers AI-da işləyir (pulsuz). Bu fayl yalnız
--  gündəlik limiti saxlayır və sınaq zamanı AI-ı bağlayır.
--  Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================

create table if not exists public.ai_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day     date not null,
  n       int  not null default 0,
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

create or replace function public.ai_limit_for(p_role text) returns int language sql immutable set search_path = '' as $$
  select case when p_role = 'admin' then 300 else 25 end
$$;

-- AI-a hər sualdan əvvəl çağırılır (Cloudflare-dəki köməkçi şagirdin öz girişi ilə çağırır)
create or replace function public.ai_take()
returns json
language plpgsql security definer set search_path = ''
as $$
declare me public.profiles; v_day date := (now() at time zone 'Asia/Baku')::date; v_n int; v_lim int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then return json_build_object('ok', false, 'reason', 'login'); end if;
  if me.role <> 'admin' and exists (select 1 from public.attempts a where a.user_id = me.id and a.status = 'in_progress'
                                       and now() < a.deadline + interval '30 seconds') then
    return json_build_object('ok', false, 'reason', 'exam');
  end if;
  v_lim := public.ai_limit_for(me.role);
  insert into public.ai_usage as u (user_id, day, n) values (me.id, v_day, 1)
  on conflict (user_id, day) do update set n = u.n + 1 where u.n < v_lim
  returning n into v_n;
  if v_n is null then return json_build_object('ok', false, 'reason', 'limit', 'limit', v_lim); end if;
  return json_build_object('ok', true, 'left', v_lim - v_n, 'limit', v_lim, 'name', split_part(coalesce(me.full_name, ''), ' ', 1));
end;
$$;
revoke all on function public.ai_take() from public, anon;
grant execute on function public.ai_take() to authenticated;

-- Səhifədə "bu gün N sual qalıb" göstərmək üçün
create or replace function public.ai_status()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare me public.profiles; v_lim int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then raise exception 'Giriş yoxdur'; end if;
  v_lim := public.ai_limit_for(me.role);
  return json_build_object('limit', v_lim,
    'left', v_lim - coalesce((select n from public.ai_usage where user_id = me.id and day = (now() at time zone 'Asia/Baku')::date), 0),
    'exam', me.role <> 'admin' and exists (select 1 from public.attempts a where a.user_id = me.id and a.status = 'in_progress' and now() < a.deadline + interval '30 seconds'),
    'admin', me.role = 'admin');
end;
$$;
revoke all on function public.ai_status() from public, anon;
grant execute on function public.ai_status() to authenticated;

-- Admin: bu gün və bu ay neçə sual verilib
create or replace function public.admin_ai_stats()
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return json_build_object(
    'today', coalesce((select sum(n) from public.ai_usage where day = (now() at time zone 'Asia/Baku')::date), 0),
    'today_users', (select count(*) from public.ai_usage where day = (now() at time zone 'Asia/Baku')::date),
    'month', coalesce((select sum(n) from public.ai_usage where day >= date_trunc('month', now() at time zone 'Asia/Baku')::date), 0));
end;
$$;
revoke all on function public.admin_ai_stats() from public, anon;
grant execute on function public.admin_ai_stats() to authenticated;
