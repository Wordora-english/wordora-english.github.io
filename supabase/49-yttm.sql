-- =====================================================================
--  WORDORA — 📋 YTTM sınaq nəticələri (cavab kartını telefonla skan etmək)
--  YTTM saytının bütün funksiyaları Wordora bazasında: ayrıca "yttm" sxemi,
--  yalnız public.yttm_* funksiyaları. Wordora cədvəllərinə toxunmur.
--  Sonda: Wordora admini YTTM bölməsinə şifrəsiz (Wordora girişi ilə) daxil olur.
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run (BİR DƏFƏ)
-- =====================================================================


-- ---------- yttm/schema.sql ----------
-- YTTM sınaq nəticələri — verilənlər bazası.
-- Cədvəllər API-yə açıq olmayan "yttm" sxemindədir; sayt onlara yalnız
-- public.yttm_* funksiyaları ilə, müəllimin giriş açarı (token) ilə çatır.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists yttm;
revoke all on schema yttm from public;

create table yttm.teachers (
  id uuid primary key default gen_random_uuid(),
  login text not null unique,
  full_name text not null,
  school text not null default '',
  pass_hash text not null,
  role text not null default 'teacher' check (role in ('teacher','admin')),
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  failed int not null default 0,
  locked_until timestamptz,
  last_login timestamptz,
  created_at timestamptz not null default now()
);
create table yttm.sessions (
  token_hash bytea primary key,
  teacher_id uuid not null references yttm.teachers on delete cascade,
  expires_at timestamptz not null
);
create index on yttm.sessions (teacher_id);
create table yttm.lists (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references yttm.teachers on delete cascade,
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);
create index on yttm.lists (teacher_id);
create table yttm.students (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references yttm.teachers on delete cascade,
  list_id uuid not null references yttm.lists on delete cascade,
  full_name text not null check (length(full_name) between 1 and 120),
  work_no int not null check (work_no between 1 and 99999),
  unique (teacher_id, work_no)
);
create index on yttm.students (list_id);
create table yttm.exams (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references yttm.teachers on delete cascade,
  title text not null check (length(title) between 1 and 120),
  exam_date date not null default current_date,
  settings jsonb not null default '{}',
  keys jsonb not null default '{}',
  code text not null unique,
  is_public boolean not null default false,
  created_at timestamptz not null default now()
);
create index on yttm.exams (teacher_id);
create table yttm.results (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references yttm.teachers on delete cascade,
  exam_id uuid not null references yttm.exams on delete cascade,
  work_no int not null check (work_no between 1 and 99999),
  grp text not null check (grp in ('1RK','1Rİ','2','3DT','3TC','4')),
  variant text not null check (variant in ('A','B')),
  sinif int,
  answers jsonb not null,
  flags jsonb not null default '[]',
  scanned_at timestamptz not null default now(),
  unique (exam_id, work_no)
);
create index on yttm.results (teacher_id);

alter table yttm.teachers enable row level security;
alter table yttm.sessions enable row level security;
alter table yttm.lists    enable row level security;
alter table yttm.students enable row level security;
alter table yttm.exams    enable row level security;
alter table yttm.results  enable row level security;

-- ---------- daxili köməkçilər ----------
create function yttm.who(p_token text) returns yttm.teachers
language plpgsql stable security definer set search_path = '' as $$
declare t yttm.teachers;
begin
  select x.* into t from yttm.sessions s join yttm.teachers x on x.id = s.teacher_id
   where s.token_hash = extensions.digest(coalesce(p_token,''), 'sha256') and s.expires_at > now();
  if t.id is null or t.status <> 'active' then raise exception 'SESSION'; end if;
  return t;
end $$;

create function yttm.admin(p_token text) returns yttm.teachers
language plpgsql stable security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  if t.role <> 'admin' then raise exception 'Bu əməliyyat yalnız admin üçündür'; end if;
  return t;
end $$;

create function yttm.me_json(t yttm.teachers) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'login', t.login, 'full_name', t.full_name, 'school', t.school, 'role', t.role)
$$;

create function yttm.exam_json(e yttm.exams) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', e.id, 'title', e.title, 'exam_date', e.exam_date, 'settings', e.settings,
    'keys', e.keys, 'code', e.code, 'is_public', e.is_public, 'created_at', e.created_at,
    'count', (select count(*) from yttm.results r where r.exam_id = e.id))
$$;

create function yttm.check_pass(p text) returns void language plpgsql immutable set search_path = '' as $$
begin
  if length(coalesce(p,'')) < 6 then raise exception 'Şifrə ən azı 6 simvol olmalıdır'; end if;
  if octet_length(p) > 72 then raise exception 'Şifrə çox uzundur'; end if;
end $$;

-- ---------- hesab ----------
create function public.yttm_register(p_login text, p_pass text, p_name text, p_school text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_login text := lower(trim(p_login)); v_first boolean;
begin
  if v_login !~ '^[a-z0-9._@+-]{3,80}$' then
    raise exception 'İstifadəçi adı 3-80 simvol olmalı, yalnız latın hərfi, rəqəm və . _ - @ işarələrindən ibarət olmalıdır'; end if;
  perform yttm.check_pass(p_pass);
  if length(trim(coalesce(p_name,''))) not between 3 and 120 then raise exception 'Ad və soyadı yazın'; end if;
  if length(coalesce(p_school,'')) > 160 then raise exception 'Məktəb adı çox uzundur'; end if;
  perform pg_advisory_xact_lock(778101);
  if (select count(*) from yttm.teachers where status = 'pending' and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Hazırda çox qeydiyyat var, bir saatdan sonra yenidən yoxlayın'; end if;
  if exists (select 1 from yttm.teachers where login = v_login) then raise exception 'Bu istifadəçi adı artıq tutulub'; end if;
  v_first := not exists (select 1 from yttm.teachers);
  insert into yttm.teachers (login, full_name, school, pass_hash, role, status)
  values (v_login, trim(p_name), trim(coalesce(p_school,'')), extensions.crypt(p_pass, extensions.gen_salt('bf', 10)),
          case when v_first then 'admin' else 'teacher' end, case when v_first then 'active' else 'pending' end);
  return jsonb_build_object('status', case when v_first then 'active' else 'pending' end);
end $$;

-- Səhv cəhdlərin sayı yadda qalsın deyə giriş xətaları exception yox, {error} kimi qaytarılır.
create function public.yttm_login(p_login text, p_pass text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers; v_token text;
begin
  select * into t from yttm.teachers where login = lower(trim(p_login)) for update;
  if t.id is null then return jsonb_build_object('error', 'İstifadəçi adı və ya şifrə səhvdir'); end if;
  if t.locked_until > now() then return jsonb_build_object('error', 'Çox səhv cəhd oldu. 10 dəqiqə sonra yenidən yoxlayın'); end if;
  if t.pass_hash <> extensions.crypt(coalesce(p_pass,''), t.pass_hash) then
    update yttm.teachers set failed = case when failed >= 7 then 0 else failed + 1 end,
      locked_until = case when failed >= 7 then now() + interval '10 minutes' end where id = t.id;
    return jsonb_build_object('error', 'İstifadəçi adı və ya şifrə səhvdir');
  end if;
  if t.status = 'pending' then return jsonb_build_object('error', 'Hesabınız hələ təsdiqlənməyib. Admin təsdiq edəndən sonra daxil ola bilərsiniz'); end if;
  if t.status = 'blocked' then return jsonb_build_object('error', 'Hesabınız bağlanıb. Adminlə əlaqə saxlayın'); end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  delete from yttm.sessions where expires_at < now();
  insert into yttm.sessions values (extensions.digest(v_token, 'sha256'), t.id, now() + interval '60 days');
  update yttm.teachers set failed = 0, locked_until = null, last_login = now() where id = t.id;
  return jsonb_build_object('token', v_token, 'me', yttm.me_json(t));
end $$;

create function public.yttm_logout(p_token text) returns void
language sql security definer set search_path = '' as $$
  delete from yttm.sessions where token_hash = extensions.digest(coalesce(p_token,''), 'sha256')
$$;

create function public.yttm_password(p_token text, p_old text, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  if t.pass_hash <> extensions.crypt(coalesce(p_old,''), t.pass_hash) then raise exception 'Köhnə şifrə səhvdir'; end if;
  perform yttm.check_pass(p_new);
  update yttm.teachers set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)) where id = t.id;
  delete from yttm.sessions where teacher_id = t.id and token_hash <> extensions.digest(p_token, 'sha256');
end $$;

-- ---------- müəllimin məlumatları ----------
create function public.yttm_data(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  return jsonb_build_object(
    'me', yttm.me_json(t),
    'pending', case when t.role = 'admin' then (select count(*) from yttm.teachers where status = 'pending') else 0 end,
    'lists', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.created_at) from yttm.lists l where l.teacher_id = t.id), '[]'),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'list_id', s.list_id, 'full_name', s.full_name, 'work_no', s.work_no) order by s.work_no) from yttm.students s where s.teacher_id = t.id), '[]'),
    'exams', coalesce((select jsonb_agg(yttm.exam_json(e) order by e.created_at desc) from yttm.exams e where e.teacher_id = t.id), '[]'));
end $$;

create function public.yttm_list_save(p_token text, p_id uuid, p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); v uuid;
begin
  if length(trim(coalesce(p_name,''))) not between 1 and 80 then raise exception 'Siyahının adını yazın'; end if;
  if p_id is null then
    insert into yttm.lists (teacher_id, name) values (t.id, trim(p_name)) returning id into v;
  else
    update yttm.lists set name = trim(p_name) where id = p_id and teacher_id = t.id returning id into v;
  end if;
  if v is null then raise exception 'Siyahı tapılmadı'; end if;
  return v;
end $$;

create function public.yttm_list_delete(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin delete from yttm.lists where id = p_id and teacher_id = t.id; end $$;

create function public.yttm_students_add(p_token text, p_list uuid, p_names text[]) returns int
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); v_next int; v_name text; v_n int := 0;
begin
  if not exists (select 1 from yttm.lists where id = p_list and teacher_id = t.id) then raise exception 'Siyahı tapılmadı'; end if;
  if coalesce(array_length(p_names, 1), 0) > 500 then raise exception 'Bir dəfəyə ən çox 500 şagird əlavə edin'; end if;
  perform 1 from yttm.teachers where id = t.id for update;
  select greatest(10000, coalesce(max(work_no), 10000)) + 1 into v_next from yttm.students where teacher_id = t.id;
  foreach v_name in array coalesce(p_names, '{}') loop
    v_name := left(trim(regexp_replace(v_name, '\s+', ' ', 'g')), 120);
    continue when v_name = '';
    if v_next > 99999 then raise exception 'İş nömrələri bitib. Köhnə siyahıları silin'; end if;
    insert into yttm.students (teacher_id, list_id, full_name, work_no) values (t.id, p_list, v_name, v_next);
    v_next := v_next + 1; v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

create function public.yttm_student_save(p_token text, p_id uuid, p_name text, p_no int) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  if length(trim(coalesce(p_name,''))) not between 1 and 120 then raise exception 'Ad və soyadı yazın'; end if;
  if p_no is null or p_no not between 1 and 99999 then raise exception 'İş nömrəsi 1 ilə 99999 arasında olmalıdır'; end if;
  if exists (select 1 from yttm.students where teacher_id = t.id and work_no = p_no and id <> p_id) then
    raise exception 'Bu iş nömrəsi başqa şagirddədir'; end if;
  update yttm.students set full_name = trim(p_name), work_no = p_no where id = p_id and teacher_id = t.id;
end $$;

create function public.yttm_student_delete(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin delete from yttm.students where id = p_id and teacher_id = t.id; end $$;

create function public.yttm_exam_create(p_token text, p_title text, p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); e yttm.exams; v_code text; i int;
  abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if length(trim(coalesce(p_title,''))) not between 1 and 120 then raise exception 'Sınağın adını yazın'; end if;
  loop
    v_code := ''; b := extensions.gen_random_bytes(6);
    for i in 0..5 loop v_code := v_code || substr(abc, get_byte(b, i) % 32 + 1, 1); end loop;
    exit when not exists (select 1 from yttm.exams where code = v_code);
  end loop;
  insert into yttm.exams (teacher_id, title, exam_date, code)
  values (t.id, trim(p_title), coalesce(p_date, current_date), v_code) returning * into e;
  return yttm.exam_json(e);
end $$;

create function public.yttm_exam_update(p_token text, p_id uuid, p_patch jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); e yttm.exams;
begin
  if pg_column_size(p_patch) > 40000 then raise exception 'Məlumat çox böyükdür'; end if;
  update yttm.exams set
    title = coalesce(nullif(trim(p_patch ->> 'title'), ''), title),
    exam_date = coalesce((p_patch ->> 'exam_date')::date, exam_date),
    keys = coalesce(p_patch -> 'keys', keys),
    settings = coalesce(p_patch -> 'settings', settings),
    is_public = coalesce((p_patch ->> 'is_public')::boolean, is_public)
  where id = p_id and teacher_id = t.id returning * into e;
  if e.id is null then raise exception 'Sınaq tapılmadı'; end if;
  return yttm.exam_json(e);
end $$;

create function public.yttm_exam_delete(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin delete from yttm.exams where id = p_id and teacher_id = t.id; end $$;

create function public.yttm_results(p_token text, p_exam uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'work_no', r.work_no, 'grp', r.grp, 'variant', r.variant, 'sinif', r.sinif,
      'answers', r.answers, 'flags', r.flags, 'scanned_at', r.scanned_at) order by r.scanned_at desc)
    from yttm.results r where r.exam_id = p_exam and r.teacher_id = t.id), '[]');
end $$;

-- status: saved | same (eyni kart təkrar skan olunub) | exists (bu nömrədə başqa cavablar var)
create function public.yttm_result_save(p_token text, p_exam uuid, p_no int, p_grp text, p_variant text, p_sinif int, p_answers jsonb, p_flags jsonb, p_replace boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); r yttm.results;
begin
  if not exists (select 1 from yttm.exams where id = p_exam and teacher_id = t.id) then raise exception 'Sınaq tapılmadı'; end if;
  if p_no is null or p_no not between 1 and 99999 then raise exception 'İş nömrəsi 1 ilə 99999 arasında olmalıdır'; end if;
  if jsonb_typeof(p_answers) is distinct from 'array' or pg_column_size(p_answers) > 12000 or pg_column_size(p_flags) > 12000 then raise exception 'Cavablar düzgün deyil'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_exam::text || p_no, 0));
  select * into r from yttm.results where exam_id = p_exam and work_no = p_no;
  if r.id is not null and not coalesce(p_replace, false) then
    return jsonb_build_object('id', r.id, 'status', case when r.answers = p_answers and r.variant = p_variant and r.grp = p_grp then 'same' else 'exists' end);
  end if;
  insert into yttm.results (teacher_id, exam_id, work_no, grp, variant, sinif, answers, flags)
  values (t.id, p_exam, p_no, p_grp, p_variant, p_sinif, p_answers, coalesce(p_flags, '[]'))
  on conflict (exam_id, work_no) do update set grp = excluded.grp, sinif = excluded.sinif, variant = excluded.variant, answers = excluded.answers, flags = excluded.flags, scanned_at = now()
  returning * into r;
  return jsonb_build_object('id', r.id, 'status', 'saved');
end $$;

create function public.yttm_result_update(p_token text, p_id uuid, p_no int, p_grp text, p_variant text, p_answers jsonb, p_flags jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  if p_no is null or p_no not between 1 and 99999 then raise exception 'İş nömrəsi 1 ilə 99999 arasında olmalıdır'; end if;
  if jsonb_typeof(p_answers) is distinct from 'array' or pg_column_size(p_answers) > 12000 or pg_column_size(p_flags) > 12000 then raise exception 'Cavablar düzgün deyil'; end if;
  if exists (select 1 from yttm.results a join yttm.results b on b.exam_id = a.exam_id where a.id = p_id and b.id <> p_id and b.work_no = p_no) then
    raise exception 'Bu iş nömrəsində artıq nəticə var'; end if;
  update yttm.results set work_no = p_no, grp = p_grp, variant = p_variant, answers = p_answers, flags = coalesce(p_flags, '[]')
   where id = p_id and teacher_id = t.id;
end $$;

create function public.yttm_result_delete(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin delete from yttm.results where id = p_id and teacher_id = t.id; end $$;

-- ---------- şagird: sınaq kodu + iş nömrəsi ----------
-- Soyad yalnız baş hərflə qaytarılır; müəllim nəticələri açmayıbsa, heç nə qaytarılmır.
create function public.yttm_lookup(p_code text, p_no int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e yttm.exams; r yttm.results; v_name text;
begin
  select * into e from yttm.exams where code = upper(trim(p_code));
  if e.id is null then return jsonb_build_object('error', 'Bu kodla sınaq tapılmadı'); end if;
  if not e.is_public then return jsonb_build_object('error', 'Müəllim bu sınağın nəticələrini hələ açmayıb'); end if;
  if p_no is null then return jsonb_build_object('exam', jsonb_build_object('title', e.title, 'exam_date', e.exam_date)); end if;
  select * into r from yttm.results where exam_id = e.id and work_no = p_no;
  if r.id is null then return jsonb_build_object('error', 'Bu iş nömrəsi ilə nəticə tapılmadı'); end if;
  select left(split_part(full_name, ' ', 1), 1) || '. ' || split_part(full_name, ' ', 2) into v_name
    from yttm.students where teacher_id = e.teacher_id and work_no = p_no;
  return jsonb_build_object('exam', jsonb_build_object('title', e.title, 'exam_date', e.exam_date, 'settings', e.settings, 'keys', jsonb_build_object(left(r.grp, 1), e.keys -> left(r.grp, 1))),
    'result', jsonb_build_object('work_no', r.work_no, 'grp', r.grp, 'variant', r.variant, 'sinif', r.sinif, 'answers', r.answers, 'flags', r.flags), 'name', coalesce(v_name, ''));
end $$;

-- ---------- admin ----------
create function public.yttm_admin_teachers(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  return (select jsonb_agg(yttm.me_json(x) || jsonb_build_object('status', x.status, 'created_at', x.created_at, 'last_login', x.last_login)
    order by (x.status = 'pending') desc, x.created_at) from yttm.teachers x);
end $$;

create function public.yttm_admin_set(p_token text, p_id uuid, p_status text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  if p_id = t.id then raise exception 'Öz hesabınızın icazəsini dəyişə bilməzsiniz'; end if;
  update yttm.teachers set status = coalesce(p_status, status), role = coalesce(p_role, role) where id = p_id;
  if p_status is distinct from 'active' and p_status is not null then delete from yttm.sessions where teacher_id = p_id; end if;
end $$;

create function public.yttm_admin_reject(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin delete from yttm.teachers where id = p_id and status = 'pending'; end $$;

create function public.yttm_admin_password(p_token text, p_id uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  perform yttm.check_pass(p_new);
  update yttm.teachers set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), failed = 0, locked_until = null where id = p_id;
  delete from yttm.sessions where teacher_id = p_id and p_id <> t.id;
end $$;

revoke all on all functions in schema yttm from public;
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'yttm\_%' loop
    execute format('revoke all on function %s from public', f.sig);
    execute format('grant execute on function %s to anon, authenticated', f.sig);
  end loop;
end $$;


-- ---------- yttm/002-sagird-qeydiyyati.sql ----------
-- Şagirdin özünün siyahıya yazılması: hər siyahının qeydiyyat kodu var, müəllim onu açıb-bağlayır.
alter table yttm.lists add column join_code text unique, add column join_open boolean not null default false;
alter table yttm.students add column self_added boolean not null default false, add column created_at timestamptz not null default now();

create or replace function public.yttm_data(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  return jsonb_build_object(
    'me', yttm.me_json(t),
    'pending', case when t.role = 'admin' then (select count(*) from yttm.teachers where status = 'pending') else 0 end,
    'lists', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name, 'join_code', l.join_code, 'join_open', l.join_open) order by l.created_at) from yttm.lists l where l.teacher_id = t.id), '[]'),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'list_id', s.list_id, 'full_name', s.full_name, 'work_no', s.work_no, 'self', s.self_added) order by s.work_no) from yttm.students s where s.teacher_id = t.id), '[]'),
    'exams', coalesce((select jsonb_agg(yttm.exam_json(e) order by e.created_at desc) from yttm.exams e where e.teacher_id = t.id), '[]'));
end $$;

create function public.yttm_list_join(p_token text, p_id uuid, p_open boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); l yttm.lists; v_code text; b bytea; i int; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into l from yttm.lists where id = p_id and teacher_id = t.id for update;
  if l.id is null then raise exception 'Siyahı tapılmadı'; end if;
  v_code := l.join_code;
  while v_code is null loop
    v_code := ''; b := extensions.gen_random_bytes(6);
    for i in 0..5 loop v_code := v_code || substr(abc, get_byte(b, i) % 32 + 1, 1); end loop;
    if exists (select 1 from yttm.lists where join_code = v_code) then v_code := null; end if;
  end loop;
  update yttm.lists set join_code = v_code, join_open = coalesce(p_open, false) where id = l.id;
  return v_code;
end $$;

create function public.yttm_join_info(p_code text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l yttm.lists; t yttm.teachers;
begin
  select * into l from yttm.lists where join_code = upper(trim(p_code));
  if l.id is null then return jsonb_build_object('error', 'Bu kodla qeydiyyat tapılmadı. Kodu müəllimdən dəqiqləşdir'); end if;
  select * into t from yttm.teachers where id = l.teacher_id;
  if not l.join_open or t.status <> 'active' then return jsonb_build_object('error', 'Müəllim bu qeydiyyatı bağlayıb'); end if;
  return jsonb_build_object('list', l.name, 'teacher', t.full_name);
end $$;

-- Eyni ad varsa, nömrəni qaytarmır: başqasının adını yazıb onun nömrəsini öyrənmək olmasın.
create function public.yttm_join(p_code text, p_surname text, p_name text, p_father text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_info jsonb := public.yttm_join_info(p_code); l yttm.lists; v_full text; v_no int;
begin
  if v_info ? 'error' then return v_info; end if;
  if length(trim(coalesce(p_surname,''))) not between 2 and 40 or length(trim(coalesce(p_name,''))) not between 2 and 40 or length(trim(coalesce(p_father,''))) > 40 then
    raise exception 'Soyadını və adını tam yaz'; end if;
  v_full := trim(regexp_replace(concat_ws(' ', trim(p_surname), trim(p_name), trim(coalesce(p_father,''))), '\s+', ' ', 'g'));
  if v_full ~ '[][0-9<>@/\\_=+*#$%&{}|;:!?"(),]' then raise exception 'Ad və soyadda yalnız hərflər olmalıdır'; end if;
  select * into l from yttm.lists where join_code = upper(trim(p_code));
  perform 1 from yttm.teachers where id = l.teacher_id for update;
  if exists (select 1 from yttm.students where list_id = l.id and lower(full_name) = lower(v_full)) then
    return jsonb_build_object('error', 'Bu ad siyahıda artıq var. Nömrəni müəllimdən soruş. Adaşın varsa, ata adını da yaz'); end if;
  if (select count(*) from yttm.students where list_id = l.id and self_added and created_at > now() - interval '10 minutes') >= 150
     or (select count(*) from yttm.students where list_id = l.id) >= 1000 then
    return jsonb_build_object('error', 'Hazırda çox qeydiyyat var. Bir az sonra yenidən yoxla'); end if;
  select greatest(10000, coalesce(max(work_no), 10000)) + 1 into v_no from yttm.students where teacher_id = l.teacher_id;
  if v_no > 99999 then return jsonb_build_object('error', 'İş nömrələri bitib. Müəllimə xəbər ver'); end if;
  insert into yttm.students (teacher_id, list_id, full_name, work_no, self_added) values (l.teacher_id, l.id, v_full, v_no, true);
  return jsonb_build_object('work_no', v_no, 'name', v_full);
end $$;

revoke all on function public.yttm_list_join(text, uuid, boolean), public.yttm_join_info(text), public.yttm_join(text, text, text, text) from public;
grant execute on function public.yttm_list_join(text, uuid, boolean), public.yttm_join_info(text), public.yttm_join(text, text, text, text) to anon, authenticated;


-- ---------- yttm/003-sinaq-adi-ile-axtaris.sql ----------
-- Şagird nəticəni sınaq kodu əvəzinə sınağın adı ilə axtarır. Böyük-kiçik hərf, boşluq, durğu işarəsi və ı/i, ə/e fərqi nəzərə alınmır.
create or replace function yttm.norm(p text) returns text language sql immutable set search_path = '' as $$
  select regexp_replace(lower(translate(coalesce(p, ''), 'İIıƏəÖöÜüÇçŞşĞğ', 'iiieeoouuccssgg')), '[[:space:][:punct:]«»№–—]+', '', 'g')
$$;
revoke all on function yttm.norm(text) from public;

create or replace function public.yttm_lookup(p_code text, p_no int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare e yttm.exams; r yttm.results; v_name text; v_exam jsonb;
begin
  select * into e from yttm.exams where code = upper(trim(p_code));
  if e.id is null then return jsonb_build_object('error', 'Bu sınaq tapılmadı'); end if;
  if not e.is_public then return jsonb_build_object('error', 'Müəllim bu sınağın nəticələrini hələ açmayıb'); end if;
  v_exam := jsonb_build_object('title', e.title, 'exam_date', e.exam_date, 'teacher', (select t.full_name from yttm.teachers t where t.id = e.teacher_id));
  if p_no is null then return jsonb_build_object('exam', v_exam); end if;
  select * into r from yttm.results where exam_id = e.id and work_no = p_no;
  if r.id is null then return jsonb_build_object('error', 'Bu iş nömrəsi ilə nəticə tapılmadı'); end if;
  select left(split_part(full_name, ' ', 1), 1) || '. ' || split_part(full_name, ' ', 2) into v_name
    from yttm.students where teacher_id = e.teacher_id and work_no = p_no;
  return jsonb_build_object('exam', v_exam || jsonb_build_object('settings', e.settings, 'keys', jsonb_build_object(left(r.grp, 1), e.keys -> left(r.grp, 1))),
    'result', jsonb_build_object('work_no', r.work_no, 'grp', r.grp, 'variant', r.variant, 'sinif', r.sinif, 'answers', r.answers, 'flags', r.flags), 'name', coalesce(v_name, ''));
end $$;

-- Eyni adda bir neçə sınaq varsa (başqa müəllim və ya başqa tarix), şagird siyahıdan özününkünü seçir.
create or replace function public.yttm_find(p_title text, p_no int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_key text := yttm.norm(p_title); v_hits jsonb; v_open int; v_any int;
begin
  if v_key = '' or length(p_title) > 120 then return jsonb_build_object('error', 'Sınağın adını yaz'); end if;
  if p_no is null or p_no not between 1 and 99999 then return jsonb_build_object('error', 'İş nömrəni yaz'); end if;
  select count(*) filter (where e.is_public), count(*) into v_open, v_any from yttm.exams e where yttm.norm(e.title) = v_key or e.code = upper(trim(p_title));
  if v_any = 0 then return jsonb_build_object('error', 'Bu adda sınaq tapılmadı. Adı müəllimin dediyi kimi yaz'); end if;
  if v_open = 0 then return jsonb_build_object('error', 'Müəllim bu sınağın nəticələrini hələ açmayıb'); end if;
  select jsonb_agg(jsonb_build_object('code', x.code, 'title', x.title, 'exam_date', x.exam_date, 'teacher', x.full_name)) into v_hits from (
    select e.code, e.title, e.exam_date, t.full_name from yttm.exams e join yttm.teachers t on t.id = e.teacher_id
     where e.is_public and (yttm.norm(e.title) = v_key or e.code = upper(trim(p_title)))
       and exists (select 1 from yttm.results r where r.exam_id = e.id and r.work_no = p_no)
     order by e.exam_date desc, e.created_at desc limit 30) x;
  if v_hits is null then return jsonb_build_object('error', 'Bu sınaqda belə iş nömrəsi tapılmadı. Nömrəni yoxla'); end if;
  if jsonb_array_length(v_hits) = 1 then return public.yttm_lookup(v_hits -> 0 ->> 'code', p_no); end if;
  return jsonb_build_object('choices', v_hits);
end $$;
revoke all on function public.yttm_find(text, int) from public;
grant execute on function public.yttm_find(text, int) to anon, authenticated;


-- ---------- yttm/004-admin-goruntu.sql ----------
-- Admin: bütün müəllimlərin siyahı, şagird, sınaq və nəticələrinə baxmaq (yalnız oxumaq), müəllimi silmək.
-- Müəllimlər bir-birini görmür: bütün funksiyalar yttm.admin() yoxlamasından keçir.

-- Baş admin ilk açılan hesabdır; başqa admin onu silə, bağlaya, rolunu və ya şifrəsini dəyişə bilməz.
create or replace function yttm.guard_head(p_me uuid, p_id uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_id <> p_me and p_id = (select id from yttm.teachers order by created_at, id limit 1) then raise exception 'Baş adminin hesabını dəyişmək olmaz'; end if;
end $$;
revoke all on function yttm.guard_head(uuid, uuid) from public;

create or replace function public.yttm_admin_teachers(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  return (select jsonb_agg(yttm.me_json(x) || jsonb_build_object('status', x.status, 'created_at', x.created_at, 'last_login', x.last_login,
      'lists', (select count(*) from yttm.lists l where l.teacher_id = x.id), 'students', (select count(*) from yttm.students s where s.teacher_id = x.id),
      'exams', (select count(*) from yttm.exams e where e.teacher_id = x.id), 'results', (select count(*) from yttm.results r where r.teacher_id = x.id))
    order by (x.status = 'pending') desc, x.created_at) from yttm.teachers x);
end $$;

create or replace function public.yttm_admin_teacher(p_token text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token); x yttm.teachers;
begin
  select * into x from yttm.teachers where id = p_id;
  if x.id is null then raise exception 'Müəllim tapılmadı'; end if;
  return jsonb_build_object('teacher', yttm.me_json(x) || jsonb_build_object('status', x.status, 'created_at', x.created_at, 'last_login', x.last_login),
    'lists', coalesce((select jsonb_agg(jsonb_build_object('id', l.id, 'name', l.name) order by l.created_at) from yttm.lists l where l.teacher_id = x.id), '[]'),
    'students', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'list_id', s.list_id, 'full_name', s.full_name, 'work_no', s.work_no, 'self', s.self_added) order by s.work_no) from yttm.students s where s.teacher_id = x.id), '[]'),
    'exams', coalesce((select jsonb_agg(yttm.exam_json(e) order by e.created_at desc) from yttm.exams e where e.teacher_id = x.id), '[]'));
end $$;

create or replace function public.yttm_admin_results(p_token text, p_exam uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'work_no', r.work_no, 'grp', r.grp, 'variant', r.variant, 'sinif', r.sinif,
      'answers', r.answers, 'flags', r.flags, 'scanned_at', r.scanned_at) order by r.scanned_at desc) from yttm.results r where r.exam_id = p_exam), '[]');
end $$;

create or replace function public.yttm_admin_exams(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'exam_date', e.exam_date, 'is_public', e.is_public, 'teacher_id', x.id, 'teacher', x.full_name, 'school', x.school,
      'count', (select count(*) from yttm.results r where r.exam_id = e.id)) order by e.exam_date desc, e.created_at desc) from yttm.exams e join yttm.teachers x on x.id = e.teacher_id), '[]');
end $$;

create or replace function public.yttm_admin_delete(p_token text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  if p_id = t.id then raise exception 'Öz hesabınızı silə bilməzsiniz'; end if;
  perform yttm.guard_head(t.id, p_id);
  delete from yttm.teachers where id = p_id;
end $$;

create or replace function public.yttm_admin_set(p_token text, p_id uuid, p_status text, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  if p_id = t.id then raise exception 'Öz hesabınızın icazəsini dəyişə bilməzsiniz'; end if;
  perform yttm.guard_head(t.id, p_id);
  update yttm.teachers set status = coalesce(p_status, status), role = coalesce(p_role, role) where id = p_id;
  if p_status is distinct from 'active' and p_status is not null then delete from yttm.sessions where teacher_id = p_id; end if;
end $$;

create or replace function public.yttm_admin_password(p_token text, p_id uuid, p_new text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  perform yttm.guard_head(t.id, p_id);
  perform yttm.check_pass(p_new);
  update yttm.teachers set pass_hash = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), failed = 0, locked_until = null where id = p_id;
  delete from yttm.sessions where teacher_id = p_id and p_id <> t.id;
end $$;

do $$ declare f text; begin
  foreach f in array array['yttm_admin_teacher(text, uuid)', 'yttm_admin_results(text, uuid)', 'yttm_admin_exams(text)', 'yttm_admin_delete(text, uuid)'] loop
    execute format('revoke all on function public.%s from public', f); execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;


-- ---------- yttm/005-buraxilis-ve-sekiller.sql ----------
-- Buraxılış sınaqları və kartların, yazılı vərəqlərin şəkilləri.
-- Sınağın növü exams.settings->>'kind' sahəsindədir: yoxdursa blok, b9 / b11 / b11n buraxılışdır.
alter table yttm.results drop constraint if exists results_grp_check;
alter table yttm.results add constraint results_grp_check check (grp in ('1RK','1Rİ','2','3DT','3TC','4','B'));

-- page: 1 cavab kartı, 2 və sonrası yazılı vərəqlər
create table if not exists yttm.pages (
  exam_id uuid not null references yttm.exams on delete cascade,
  teacher_id uuid not null references yttm.teachers on delete cascade,
  work_no int not null check (work_no between 1 and 99999),
  page smallint not null check (page between 1 and 9),
  mime text not null check (mime in ('image/webp','image/jpeg')),
  img bytea not null check (octet_length(img) between 100 and 600000),
  created_at timestamptz not null default now(),
  primary key (exam_id, work_no, page)
);
alter table yttm.pages alter column img set storage external;
create index if not exists pages_teacher on yttm.pages (teacher_id);
alter table yttm.pages enable row level security;
revoke all on yttm.pages from public;

-- nəticənin iş nömrəsi düzəldiləndə və ya nəticə silinəndə şəkilləri də onunla gedir
create or replace function yttm.pages_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from yttm.pages where exam_id = old.exam_id and work_no = old.work_no;
  elsif new.work_no <> old.work_no then
    delete from yttm.pages p where p.exam_id = old.exam_id and p.work_no = new.work_no
      and exists (select 1 from yttm.pages q where q.exam_id = old.exam_id and q.work_no = old.work_no and q.page = p.page);
    update yttm.pages set work_no = new.work_no where exam_id = old.exam_id and work_no = old.work_no;
  end if;
  return null;
end $$;
drop trigger if exists results_pages on yttm.results;
create trigger results_pages after update of work_no or delete on yttm.results for each row execute function yttm.pages_follow();

create or replace function public.yttm_page_save(p_token text, p_exam uuid, p_no int, p_page int, p_mime text, p_img text) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  if not exists (select 1 from yttm.exams where id = p_exam and teacher_id = t.id) then raise exception 'Sınaq tapılmadı'; end if;
  if p_no is null or p_no not between 1 and 99999 then raise exception 'İş nömrəsi 1 ilə 99999 arasında olmalıdır'; end if;
  if length(coalesce(p_img, '')) > 800000 then raise exception 'Şəkil çox böyükdür'; end if;
  -- pulsuz bazanın yeri 500 MB-dır: dolmamış dayanır ki, nəticələr yazıla bilsin
  if pg_catalog.pg_total_relation_size('yttm.pages') > 380000000 then raise exception 'Şəkillər üçün yer dolub. Köhnə sınaqların şəkillərini silin'; end if;
  insert into yttm.pages (exam_id, teacher_id, work_no, page, mime, img) values (p_exam, t.id, p_no, p_page, p_mime, pg_catalog.decode(p_img, 'base64'))
  on conflict (exam_id, work_no, page) do update set mime = excluded.mime, img = excluded.img, created_at = now();
end $$;

-- siyahı şəkilsiz qaytarılır; şəkil ayrıca istənilir. Admin baxa bilir.
create or replace function public.yttm_pages(p_token text, p_exam uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin
  return jsonb_build_object('pages', coalesce((select jsonb_agg(jsonb_build_array(p.work_no, p.page, extract(epoch from p.created_at)::bigint) order by p.work_no, p.page) from yttm.pages p
     where p.exam_id = p_exam and (p.teacher_id = t.id or t.role = 'admin')), '[]'),
    'bytes', coalesce((select sum(octet_length(p.img)) from yttm.pages p where p.exam_id = p_exam and (p.teacher_id = t.id or t.role = 'admin')), 0),
    'used', round(pg_catalog.pg_total_relation_size('yttm.pages') / 3800000.0));
end $$;

create or replace function public.yttm_page_get(p_token text, p_exam uuid, p_no int, p_page int) returns text
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); v text;
begin
  select 'data:' || p.mime || ';base64,' || translate(pg_catalog.encode(p.img, 'base64'), E'\n', '') into v from yttm.pages p
   where p.exam_id = p_exam and p.work_no = p_no and p.page = p_page and (p.teacher_id = t.id or t.role = 'admin');
  return v;
end $$;

create or replace function public.yttm_page_delete(p_token text, p_exam uuid, p_no int, p_page int) returns void
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token);
begin delete from yttm.pages where exam_id = p_exam and teacher_id = t.id and (p_no is null or (work_no = p_no and (p_page is null or page = p_page))); end $$;

-- yazılı cavabın balı: yalnız o sual dəyişir, eyni vaxtda başqa cihazdan yoxlayan müəllimin balı itmir
create or replace function public.yttm_grade(p_token text, p_exam uuid, p_no int, p_s int, p_q int, p_v int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.who(p_token); v jsonb;
begin
  if p_s not between 0 and 2 or p_q not between 0 and 9 or p_v not between 0 and 10 then raise exception 'Bal düzgün deyil'; end if;
  update yttm.results set answers = jsonb_set(answers, array[p_s::text, 'w', p_q::text], coalesce(to_jsonb(p_v), 'null'::jsonb))
   where exam_id = p_exam and work_no = p_no and teacher_id = t.id and jsonb_array_length(answers -> p_s -> 'w') > p_q returning answers into v;
  if v is null then raise exception 'Bu şagirdin cavab kartı hələ oxunmayıb'; end if;
  return v;
end $$;

create or replace function public.yttm_admin_exams(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t yttm.teachers := yttm.admin(p_token);
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'exam_date', e.exam_date, 'is_public', e.is_public, 'settings', e.settings, 'teacher_id', x.id, 'teacher', x.full_name, 'school', x.school,
      'count', (select count(*) from yttm.results r where r.exam_id = e.id)) order by e.exam_date desc, e.created_at desc) from yttm.exams e join yttm.teachers x on x.id = e.teacher_id), '[]');
end $$;

revoke all on function yttm.pages_follow() from public;
do $$ declare f text; begin
  foreach f in array array['yttm_page_save(text, uuid, int, int, text, text)', 'yttm_pages(text, uuid)', 'yttm_page_get(text, uuid, int, int)', 'yttm_page_delete(text, uuid, int, int)', 'yttm_grade(text, uuid, int, int, int, int)'] loop
    execute format('revoke all on function public.%s from public', f); execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $$;


-- ---------- Wordora körpüsü: admin YTTM-ə Wordora girişi ilə daxil olur ----------
create or replace function public.yttm_wordora_login() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me public.profiles; t yttm.teachers; v_login text; v_token text;
begin
  if not public.is_admin() then raise exception 'Bu bölmə yalnız Wordora admini üçündür'; end if;
  select * into me from public.profiles where id = auth.uid();
  v_login := 'wordora.' || left(replace(me.id::text, '-', ''), 12);
  select * into t from yttm.teachers where login = v_login;
  if t.id is null then
    insert into yttm.teachers (login, full_name, school, pass_hash, role, status)
    values (v_login, left(coalesce(nullif(trim(me.full_name), ''), 'Wordora admin'), 120), 'Wordora',
            extensions.crypt(encode(extensions.gen_random_bytes(24), 'hex'), extensions.gen_salt('bf', 10)), 'admin', 'active')
    returning * into t;
  elsif t.role <> 'admin' or t.status <> 'active' then
    update yttm.teachers set role = 'admin', status = 'active' where id = t.id returning * into t;
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  delete from yttm.sessions where expires_at < now();
  insert into yttm.sessions values (extensions.digest(v_token, 'sha256'), t.id, now() + interval '60 days');
  update yttm.teachers set last_login = now(), failed = 0, locked_until = null where id = t.id;
  return jsonb_build_object('token', v_token, 'me', yttm.me_json(t));
end $$;
revoke all on function public.yttm_wordora_login() from public, anon;
grant execute on function public.yttm_wordora_login() to authenticated;
