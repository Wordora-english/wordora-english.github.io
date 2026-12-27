-- =====================================================================
--  WORDORA — 💡 İdeya müsabiqəsi: 3 qalibə qədər
--  48-ideas.sql-dən SONRA işə salın. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================
drop index if exists public.ideas_one_winner;

create or replace function public.ideas_info()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare me public.profiles; ws json;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then raise exception 'Giriş yoxdur'; end if;
  select json_agg(json_build_object('body', i.body, 'name', p.full_name, 'class', p.class_name) order by i.created_at) into ws
    from public.ideas i join public.profiles p on p.id = i.user_id where i.winner;
  return json_build_object(
    'deadline', public.ideas_deadline(),
    'open', now() <= public.ideas_deadline(),
    'limit', public.ideas_limit(),
    'student', me.role = 'student',
    'mine', coalesce((select json_agg(json_build_object('id', id, 'body', body, 'at', created_at, 'winner', winner) order by created_at)
                        from public.ideas where user_id = me.id), '[]'::json),
    'total', (select count(*) from public.ideas),
    'winners', coalesce(ws, '[]'::json),
    'winner', ws -> 0);
end;
$$;
revoke execute on function public.ideas_info() from public, anon;
grant  execute on function public.ideas_info() to authenticated;

create or replace function public.admin_idea_mark(p_id bigint, p_star boolean default null, p_winner boolean default null, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if p_winner is true and (select count(*) from public.ideas where winner and id <> p_id) >= 3 then
    raise exception 'Ən çox 3 qalib seçmək olar. Əvvəlcə birinin qalibliyini ləğv edin.';
  end if;
  update public.ideas
     set star = coalesce(p_star, star),
         winner = coalesce(p_winner, winner),
         note = case when p_note is null then note else nullif(trim(p_note), '') end
   where id = p_id;
end;
$$;
revoke execute on function public.admin_idea_mark(bigint, boolean, boolean, text) from public, anon;
grant  execute on function public.admin_idea_mark(bigint, boolean, boolean, text) to authenticated;

-- Dekabr 2026 qalibləri (müəllimin seçimi): Wordora xəritəsi, film kəsitləri ilə shadowing, Wordora olimpiadası
update public.ideas set winner = (id in (2, 8, 18)) where winner or id in (2, 8, 18);
