-- =====================================================================
--  WORDORA — 📷 Kamera nəzarəti (köçürmənin sübutu)
--  • Sınaqda "Kamera nəzarəti" açıqdırsa, şagirdin ön kamerasından
--    təxminən hər dəqiqə + səhifəyə qayıdanda şəkil çəkilir
--  • Çıxış / qayıdış / cavab vaxtları / kopyalama qeyd olunur
--  • Şəkilləri yalnız admin görür; sınağın faylları silinəndə və ya
--    30 gündən sonra avtomatik silinir
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run
--  (Faylı ikinci dəfə işə salmaq təhlükəsizdir.)
-- =====================================================================

alter table public.tests add column if not exists proctor boolean not null default false;

create table if not exists public.proctor_events (
  id          bigserial primary key,
  attempt_id  uuid not null references public.attempts(id) on delete cascade,
  user_id     uuid not null,
  test_id     uuid not null,
  at          timestamptz not null default now(),   -- serverə çatma vaxtı
  client_at   timestamptz,                          -- cihazdakı vaxt (offline olanda fərqli ola bilər)
  kind        text not null,
  data        jsonb not null default '{}'::jsonb,
  photo       text
);
create index if not exists proctor_events_attempt_idx on public.proctor_events (attempt_id, client_at);
create index if not exists proctor_events_test_idx on public.proctor_events (test_id);
alter table public.proctor_events enable row level security;
revoke all on public.proctor_events from anon, authenticated;

-- Şagird: öz (davam edən) cəhdi üçün hadisələri yazır
create or replace function public.proctor_log(p_attempt uuid, p_events jsonb)
returns int
language plpgsql security definer set search_path = ''
as $$
declare v_a public.attempts; v_t public.tests; v_n int; v_e jsonb; v_cnt int := 0; v_at timestamptz;
begin
  select * into v_a from public.attempts where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'Cəhd tapılmadı'; end if;
  select * into v_t from public.tests where id = v_a.test_id;
  if not v_t.proctor then return 0; end if;
  -- təhvildən bir az sonra da qəbul et (son hadisələr çatsın)
  if v_a.status <> 'in_progress' and coalesce(v_a.submitted_at, now()) < now() - interval '3 minutes' then return 0; end if;
  if jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 60 then raise exception 'Yanlış məlumat'; end if;
  select count(*) into v_n from public.proctor_events where attempt_id = p_attempt;
  if v_n > 3000 then return 0; end if;
  for v_e in select * from jsonb_array_elements(p_events) loop
    begin v_at := (v_e->>'t')::timestamptz; exception when others then v_at := null; end;
    if v_at is not null and (v_at < now() - interval '1 day' or v_at > now() + interval '1 day') then v_at := null; end if;
    insert into public.proctor_events (attempt_id, user_id, test_id, client_at, kind, data, photo)
    values (p_attempt, v_a.user_id, v_a.test_id, coalesce(v_at, now()),
            left(coalesce(v_e->>'k', '?'), 20),
            case when jsonb_typeof(v_e->'d') = 'object' and length((v_e->'d')::text) < 1500 then v_e->'d' else '{}'::jsonb end,
            case when v_e->>'p' like v_a.test_id::text || '/' || v_a.user_id::text || '/' || v_a.id::text || '/%' then left(v_e->>'p', 200) end);
    v_cnt := v_cnt + 1;
  end loop;
  return v_cnt;
end;
$$;
revoke execute on function public.proctor_log(uuid, jsonb) from public, anon;
grant  execute on function public.proctor_log(uuid, jsonb) to authenticated;

-- Admin: sınağın bütün nəzarət qeydləri
create or replace function public.admin_proctor(p_test uuid)
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return (select coalesce(json_agg(json_build_object('a', e.attempt_id, 't', e.client_at, 's', e.at, 'k', e.kind, 'd', e.data, 'p', e.photo)
                                   order by e.attempt_id, e.client_at, e.id), '[]'::json)
            from public.proctor_events e where e.test_id = p_test);
end;
$$;
revoke execute on function public.admin_proctor(uuid) from public, anon;
grant  execute on function public.admin_proctor(uuid) to authenticated;

-- =====================================================================
--  ŞƏKİLLƏR — gizli "proctor" bucket
--  Yol: <sınaq id>/<şagird id>/<cəhd id>/<fayl>.jpg
--  Şagird yalnız SINAQ GEDƏRKƏN yükləyə bilir, oxuya bilmir.
-- =====================================================================
create or replace function public.proctor_can_add(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.attempts a join public.tests t on t.id = a.test_id
     where a.id::text = split_part(p_name, '/', 3)
       and a.test_id::text = split_part(p_name, '/', 1)
       and split_part(p_name, '/', 2) = auth.uid()::text
       and a.user_id = auth.uid()
       and t.proctor
       and (a.status = 'in_progress' or a.submitted_at > now() - interval '3 minutes')
       and now() <= a.deadline + interval '3 minutes')
  and (select count(*) from storage.objects o
        where o.bucket_id = 'proctor'
          and o.name like split_part(p_name, '/', 1) || '/' || split_part(p_name, '/', 2) || '/' || split_part(p_name, '/', 3) || '/%') < 400;
$$;
revoke execute on function public.proctor_can_add(text) from public, anon;
grant  execute on function public.proctor_can_add(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proctor', 'proctor', false, 524288, array['image/jpeg', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "proctor_insert" on storage.objects;
create policy "proctor_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'proctor' and public.proctor_can_add(name));
drop policy if exists "proctor_admin" on storage.objects;
create policy "proctor_admin" on storage.objects for all to authenticated
  using (bucket_id = 'proctor' and public.is_admin()) with check (bucket_id = 'proctor' and public.is_admin());

-- Silmək üçün siyahı: bir sınağın şəkilləri, və ya N gündən köhnə şəkillər
create or replace function public.admin_proctor_files(p_test uuid, p_older_days int default null)
returns json
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return (select coalesce(json_agg(o.name), '[]'::json) from storage.objects o
           where o.bucket_id = 'proctor'
             and (p_test is null or o.name like p_test::text || '/%')
             and (p_older_days is null or o.created_at < now() - make_interval(days => p_older_days)));
end;
$$;
revoke execute on function public.admin_proctor_files(uuid, int) from public, anon;
grant  execute on function public.admin_proctor_files(uuid, int) to authenticated;
