-- =====================================================================
--  WORDORA — 📋 Cavab kartı: Wordora-nın öz sistemi
--  • Bütün Wordora adminləri EYNİ hesabda işləyir (ortaq sınaqlar, nəticələr)
--  • Şagirdlər Wordora şagirdləridir: hər birinə daimi iş nömrəsi verilir,
--    siyahılar sinif üzrə avtomatik qurulur (admin bölməni açanda yenilənir)
--  • Şagird öz nəticəsini Wordora portalında görür (müəllim nəticəni açıbsa)
--  49-yttm.sql-dən SONRA işə salın. Təkrar işə salmaq təhlükəsizdir.
-- =====================================================================

alter table public.profiles add column if not exists work_no int;
create unique index if not exists profiles_work_no_key on public.profiles (work_no) where work_no is not null;

alter table yttm.students add column if not exists wd_user uuid;
create unique index if not exists students_wd_user on yttm.students (teacher_id, wd_user) where wd_user is not null;
alter table yttm.lists add column if not exists wd_class text;
create unique index if not exists lists_wd_class on yttm.lists (teacher_id, wd_class) where wd_class is not null;

-- Wordora-nın ortaq hesabı
create or replace function yttm.wd_teacher() returns yttm.teachers
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers;
begin
  select * into t from yttm.teachers where login = 'wordora';
  if t.id is null then
    insert into yttm.teachers (login, full_name, school, pass_hash, role, status)
    values ('wordora', 'Wordora', 'Wordora', extensions.crypt(encode(extensions.gen_random_bytes(24), 'hex'), extensions.gen_salt('bf', 10)), 'admin', 'active')
    returning * into t;
  end if;
  return t;
end $$;
revoke all on function yttm.wd_teacher() from public;

-- Hər təsdiqlənmiş şagirdə daimi iş nömrəsi (20001-dən)
create or replace function yttm.wd_assign_nos() returns void
language plpgsql security definer set search_path = '' as $$
declare p record; v_next int; v_t uuid := (yttm.wd_teacher()).id;
begin
  perform pg_advisory_xact_lock(778220);
  for p in select id from public.profiles where role = 'student' and status = 'approved' and work_no is null order by created_at loop
    select greatest(20000, coalesce((select max(work_no) from public.profiles), 0),
                    coalesce((select max(work_no) from yttm.students where teacher_id = v_t and work_no < 100000), 0)) + 1 into v_next;
    if v_next > 99999 then exit; end if;
    update public.profiles set work_no = v_next where id = p.id;
  end loop;
end $$;
revoke all on function yttm.wd_assign_nos() from public;

create or replace function yttm.wd_class_label(c text) returns text language sql immutable set search_path = '' as $$
  select case when c = 'Magistratura' then 'Magistratura'
              when c ~ '^[0-9]+$' then c || case when c in ('3','4') then '-cü' when c in ('6') then '-cı' when c in ('9','10') then '-cu' else '-ci' end || ' sinif'
              else c end
$$;

-- Wordora şagirdlərini sinif siyahılarına köçürür
create or replace function yttm.wd_sync() returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.wd_teacher(); c text; p record; v_list uuid;
begin
  perform yttm.wd_assign_nos();
  for c in select distinct class_name from public.profiles where role = 'student' and status = 'approved' and class_name is not null loop
    insert into yttm.lists (teacher_id, name, wd_class) values (t.id, left(yttm.wd_class_label(c), 80), c)
    on conflict (teacher_id, wd_class) where wd_class is not null do nothing;
  end loop;
  for p in select pr.id, pr.full_name, pr.work_no, l.id as list_id
             from public.profiles pr join yttm.lists l on l.teacher_id = t.id and l.wd_class = pr.class_name
            where pr.role = 'student' and pr.status = 'approved' and pr.work_no is not null loop
    begin
      insert into yttm.students (teacher_id, list_id, full_name, work_no, wd_user)
      values (t.id, p.list_id, left(coalesce(nullif(trim(p.full_name), ''), 'Şagird'), 120), p.work_no, p.id)
      on conflict (teacher_id, wd_user) where wd_user is not null
      do update set list_id = excluded.list_id, full_name = excluded.full_name, work_no = excluded.work_no;
    exception when unique_violation then null;   -- iş nömrəsi əl ilə əlavə olunmuş başqa şagirddədirsə — keç
    end;
  end loop;
  -- artıq təsdiqli olmayan Wordora şagirdləri siyahıdan çıxır (nəticələri qalır)
  delete from yttm.students s where s.teacher_id = t.id and s.wd_user is not null
     and not exists (select 1 from public.profiles pr where pr.id = s.wd_user and pr.role = 'student' and pr.status = 'approved');
  delete from yttm.lists l where l.teacher_id = t.id and l.wd_class is not null
     and not exists (select 1 from yttm.students s where s.list_id = l.id);
end $$;
revoke all on function yttm.wd_sync() from public;

-- Admin girişi: bütün Wordora adminləri ortaq "Wordora" hesabına daxil olur
create or replace function public.yttm_wordora_login() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers; v_token text;
begin
  if not public.is_admin() then raise exception 'Bu bölmə yalnız Wordora admini üçündür'; end if;
  t := yttm.wd_teacher();
  perform yttm.wd_sync();
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  delete from yttm.sessions where expires_at < now();
  insert into yttm.sessions values (extensions.digest(v_token, 'sha256'), t.id, now() + interval '30 days');
  update yttm.teachers set last_login = now() where id = t.id;
  return jsonb_build_object('token', v_token, 'me', yttm.me_json(t));
end $$;
revoke all on function public.yttm_wordora_login() from public, anon;
grant execute on function public.yttm_wordora_login() to authenticated;

-- Əvvəlki sınaqdan qalan boş fərdi hesablar (heç bir məlumatı yoxdur)
delete from yttm.teachers t where t.login like 'wordora.%'
   and not exists (select 1 from yttm.exams e where e.teacher_id = t.id)
   and not exists (select 1 from yttm.lists l where l.teacher_id = t.id);

-- Şagird: öz iş nömrəsi və nəticələri (yalnız müəllimin açdığı sınaqlar)
create or replace function public.wd_card_results() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; t yttm.teachers;
begin
  select * into me from public.profiles where id = auth.uid();
  if me.id is null or me.status <> 'approved' then raise exception 'Giriş yoxdur'; end if;
  if me.role <> 'student' then return jsonb_build_object('admin', true); end if;
  if me.work_no is null then perform yttm.wd_assign_nos(); select * into me from public.profiles where id = me.id; end if;
  t := yttm.wd_teacher();
  return jsonb_build_object('work_no', me.work_no, 'name', me.full_name,
    'items', coalesce((select jsonb_agg(jsonb_build_object(
        'exam', jsonb_build_object('title', e.title, 'exam_date', e.exam_date, 'teacher', 'Wordora', 'settings', e.settings,
                                   'keys', jsonb_build_object(left(r.grp, 1), e.keys -> left(r.grp, 1))),
        'result', jsonb_build_object('work_no', r.work_no, 'grp', r.grp, 'variant', r.variant, 'sinif', r.sinif, 'answers', r.answers, 'flags', r.flags))
        order by e.exam_date desc, e.created_at desc)
      from yttm.results r join yttm.exams e on e.id = r.exam_id
     where r.teacher_id = t.id and r.work_no = me.work_no and e.is_public), '[]'::jsonb),
    'hidden', (select count(*) from yttm.results r join yttm.exams e on e.id = r.exam_id
                where r.teacher_id = t.id and r.work_no = me.work_no and not e.is_public));
end $$;
revoke all on function public.wd_card_results() from public, anon;
grant execute on function public.wd_card_results() to authenticated;

-- Kənar giriş qapıları bağlanır: müəllim qeydiyyatı/girişi, iş nömrəsi ilə açıq axtarış, siyahıya özü qoşulma.
-- Bundan sonra kart sisteminə yalnız Wordora hesabı ilə girilir.
revoke execute on function public.yttm_register(text, text, text, text), public.yttm_login(text, text),
  public.yttm_lookup(text, int), public.yttm_find(text, int), public.yttm_join_info(text), public.yttm_join(text, text, text, text)
  from public, anon, authenticated;

-- İlk dəfə hamıya nömrə ver
select yttm.wd_assign_nos();
