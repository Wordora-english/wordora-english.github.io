-- =====================================================================
--  WORDORA — 💡 İdeya müsabiqəsi (25 dekabr 2026-ya qədər)
--  • Şagird "sayta nə əlavə olunsa yaxşı olar?" sualına ideya yazır
--    (hər şagird ən çox 3 ideya, 10–600 simvol)
--  • Ən yaxşı ideya Yeni ildə sayta hədiyyə kimi əlavə olunur,
--    ideya sahibinə 2 AZN kontur hədiyyə
--  • Müəllim Admin panel → 💡 İdeyalar: ulduz qoyur, qalibi seçir
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run
--  (Faylı ikinci dəfə işə salmaq təhlükəsizdir.)
-- =====================================================================

create table if not exists public.ideas (
  id         bigserial primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null,
  created_at timestamptz not null default now(),
  star       boolean not null default false,
  winner     boolean not null default false,
  note       text
);
create index if not exists ideas_user_idx on public.ideas (user_id);
create unique index if not exists ideas_one_winner on public.ideas (winner) where winner;
alter table public.ideas enable row level security;
revoke all on public.ideas from anon, authenticated;

-- Müsabiqənin parametrləri (bir yerdə)
create or replace function public.ideas_deadline() returns timestamptz
language sql immutable set search_path = '' as $$ select '2026-12-25 23:59:59+04'::timestamptz $$;
create or replace function public.ideas_limit() returns int
language sql immutable set search_path = '' as $$ select 3 $$;

-- Hamı üçün: vaxt, limit, mənim ideyalarım, qalib (seçilibsə)
create or replace function public.ideas_info()
returns json
language plpgsql stable security definer set search_path = ''
as $$
declare me public.profiles; w record;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' then raise exception 'Giriş yoxdur'; end if;
  select i.body, p.full_name, p.class_name into w
    from public.ideas i join public.profiles p on p.id = i.user_id where i.winner limit 1;
  return json_build_object(
    'deadline', public.ideas_deadline(),
    'open', now() <= public.ideas_deadline(),
    'limit', public.ideas_limit(),
    'student', me.role = 'student',
    'mine', coalesce((select json_agg(json_build_object('id', id, 'body', body, 'at', created_at, 'winner', winner) order by created_at)
                        from public.ideas where user_id = me.id), '[]'::json),
    'total', (select count(*) from public.ideas),
    'winner', case when w.body is null then null else json_build_object('body', w.body, 'name', w.full_name, 'class', w.class_name) end);
end;
$$;
revoke execute on function public.ideas_info() from public, anon;
grant  execute on function public.ideas_info() to authenticated;

create or replace function public.submit_idea(p_text text)
returns json
language plpgsql security definer set search_path = ''
as $$
declare me public.profiles; v text := trim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')); n int;
begin
  select * into me from public.profiles where id = auth.uid();
  if not found or me.status <> 'approved' or me.role <> 'student' then raise exception 'İdeyanı yalnız şagird yaza bilər'; end if;
  if now() > public.ideas_deadline() then raise exception 'İdeya qəbulu 25 dekabrda bitdi'; end if;
  if length(v) < 10 then raise exception 'İdeyanı bir az ətraflı yaz (ən azı 10 simvol)'; end if;
  if length(v) > 600 then raise exception 'İdeya çox uzundur (ən çox 600 simvol)'; end if;
  perform pg_advisory_xact_lock(hashtext('idea:' || me.id::text));
  select count(*) into n from public.ideas where user_id = me.id;
  if n >= public.ideas_limit() then raise exception 'Ən çox % ideya yaza bilərsən', public.ideas_limit(); end if;
  if exists (select 1 from public.ideas where user_id = me.id and lower(body) = lower(v)) then raise exception 'Bu ideyanı artıq yazmısan'; end if;
  insert into public.ideas (user_id, body) values (me.id, v);
  perform public.notify_telegram('💡 <b>Yeni ideya</b>' || chr(10) ||
    public.tg_esc(me.full_name) || ' · ' || public.tg_esc(me.class_name) || chr(10) || public.tg_esc(left(v, 300)));
  return json_build_object('ok', true, 'left', public.ideas_limit() - n - 1);
end;
$$;
revoke execute on function public.submit_idea(text) from public, anon;
grant  execute on function public.submit_idea(text) to authenticated;

-- Şagird öz ideyasını silə bilər (müddət bitənə qədər) — yeri boşalır
create or replace function public.delete_my_idea(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if now() > public.ideas_deadline() then raise exception 'Müddət bitib — ideyanı silmək olmur'; end if;
  delete from public.ideas where id = p_id and user_id = auth.uid() and not winner;
end;
$$;
revoke execute on function public.delete_my_idea(bigint) from public, anon;
grant  execute on function public.delete_my_idea(bigint) to authenticated;

-- Admin: bütün ideyalar
create or replace function public.admin_ideas()
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return (select coalesce(json_agg(json_build_object('id', i.id, 'body', i.body, 'at', i.created_at, 'star', i.star, 'winner', i.winner, 'note', i.note,
                                                     'name', p.full_name, 'class', p.class_name, 'code', p.student_code)
                                   order by i.winner desc, i.star desc, i.created_at desc), '[]'::json)
            from public.ideas i join public.profiles p on p.id = i.user_id);
end;
$$;
revoke execute on function public.admin_ideas() from public, anon;
grant  execute on function public.admin_ideas() to authenticated;

-- Admin: ulduz / qalib / qeyd. Qalib yalnız bir ideya ola bilər.
create or replace function public.admin_idea_mark(p_id bigint, p_star boolean default null, p_winner boolean default null, p_note text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  if p_winner is true then update public.ideas set winner = false where winner and id <> p_id; end if;
  update public.ideas
     set star = coalesce(p_star, star),
         winner = coalesce(p_winner, winner),
         note = case when p_note is null then note else nullif(trim(p_note), '') end
   where id = p_id;
end;
$$;
revoke execute on function public.admin_idea_mark(bigint, boolean, boolean, text) from public, anon;
grant  execute on function public.admin_idea_mark(bigint, boolean, boolean, text) to authenticated;

create or replace function public.admin_idea_delete(p_id bigint)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  delete from public.ideas where id = p_id;
end;
$$;
revoke execute on function public.admin_idea_delete(bigint) from public, anon;
grant  execute on function public.admin_idea_delete(bigint) to authenticated;
