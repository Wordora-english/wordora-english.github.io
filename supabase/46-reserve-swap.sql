-- =====================================================================
--  WORDORA — 🛟 EHTİYAT PDF: köçürən şagirdin sınağı dəyişdirilir
--  QAYDA (yalnız bundan sonrakı sınaqlar üçün; köhnə qeydlərə və
--  bloklanmış şagirdlərə toxunulmur):
--   1) Sınaqdan çıxış artıq dərhal bloklamır — qeyd olunur, müəllimə gedir.
--   2) Şagird 45 saniyədən çox çıxıb, qayıdandan sonra 2 dəqiqədə
--      5 və ya daha çox sualı cavablasa → sınağı EHTİYAT PDF-ə keçirilir,
--      bütün cavabları silinir (vaxt davam edir).
--      Sınağın ehtiyat PDF-i yoxdursa — yalnız qeyd + müəllimə xəbər.
--   3) Ehtiyat PDF-ə keçəndən sonra yenə sınaqdan çıxsa → cavabları
--      təhvil verilir və hesabı bloklanır.
--  Ehtiyat PDF sınağın variants siyahısında "R" kodu ilə saxlanır
--  (reserve: true) — başlanğıcda heç kimə verilmir.
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run
--  (Faylı ikinci dəfə işə salmaq təhlükəsizdir.)
-- =====================================================================

alter table public.attempts add column if not exists swapped_at timestamptz;
alter table public.attempts add column if not exists swap_info  jsonb;

-- Variant seçimi: ehtiyat PDF ("R") başlanğıcda heç kimə verilmir
create or replace function public.pick_variant(p_test uuid, p_user uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare v_t public.tests; v_codes text[]; v_pick text;
begin
  select * into v_t from public.tests where id = p_test;
  v_codes := array['A'] || array(select v->>'code' from jsonb_array_elements(coalesce(v_t.variants, '[]'::jsonb)) v
                                  where coalesce(v->>'pdf_path', '') <> '' and v->>'code' <> 'R' and coalesce(v->>'reserve', '') <> 'true'
                                  order by v->>'code');
  if array_length(v_codes, 1) = 1 then return 'A'; end if;
  select variant into v_pick from public.test_variant_assign where test_id = p_test and user_id = p_user;
  if v_pick = any (v_codes) then return v_pick; end if;
  perform pg_advisory_xact_lock(hashtext('variant:' || p_test::text));   -- eyni anda başlayanlar fərqli variant alsın
  select c into v_pick
    from unnest(v_codes) with ordinality as x(c, ord)
   order by exists (select 1 from public.attempts_archive ar where ar.test_id = p_test and ar.user_id = p_user and ar.variant = c),
            (select count(*) from public.attempts a where a.test_id = p_test and a.variant = c),
            ord
   limit 1;
  return coalesce(v_pick, 'A');
end;
$$;
revoke execute on function public.pick_variant(uuid, uuid) from public, anon, authenticated;

create or replace function public.test_has_reserve(p_t public.tests)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from jsonb_array_elements(coalesce(p_t.variants, '[]'::jsonb)) v
                  where v->>'code' = 'R' and coalesce(v->>'pdf_path', '') <> '');
$$;
revoke execute on function public.test_has_reserve(public.tests) from public, anon, authenticated;

-- Sınaqdan çıxış: artıq xəbərdarlıq/blok yox, yalnız qeyd
create or replace function public.report_violation(p_kind text, p_details text default null, p_page text default null,
                                                   p_happened_at timestamptz default null, p_offline boolean default false)
returns json
language plpgsql security definer set search_path = ''
as $$
declare
  v_p       public.profiles;
  v_max     int := coalesce(public.get_setting('max_warnings', '2')::int, 2);
  v_counted boolean := true;
  v_blocked boolean := false;
  v_warn    int;
  v_at      timestamptz := least(greatest(coalesce(p_happened_at, now()), now() - interval '12 hours'), now());
  v_off     boolean := coalesce(p_offline, false);
begin
  if p_kind not in ('devtools', 'devtools_key', 'printscreen', 'tab_switch', 'second_device') then
    raise exception 'Yanlış pozuntu növü';
  end if;

  select * into v_p from public.profiles where id = auth.uid();
  if not found or v_p.role = 'admin' then
    return json_build_object('ignored', true);
  end if;
  if v_p.status <> 'approved' then
    return json_build_object('blocked', v_p.status = 'blocked', 'warnings', v_p.warnings, 'max', v_max);
  end if;

  -- ikinci cihaz yalnız qeyd olunur; eyni 15 saniyədə ikinci siqnal təkrar sayılmır
  if p_kind = 'second_device' then
    v_counted := false;
  elsif p_kind = 'tab_switch' then
    -- YENİ QAYDA: sınaqdan çıxış artıq xəbərdarlıq sayılmır və bloklamır — yalnız qeyd olunur.
    -- Köçürmə şübhəsi (45+ san çıxış → 2 dəq-də 5+ cavab) exam_swap / exam_block ilə idarə olunur.
    v_counted := false;
  elsif exists (select 1 from public.violations
                 where user_id = auth.uid() and counted and not cancelled
                   and abs(extract(epoch from (coalesce(happened_at, created_at) - v_at))) < 15) then
    v_counted := false;
  end if;

  insert into public.violations (user_id, kind, details, page, ip, counted, happened_at, offline)
  values (auth.uid(), p_kind,
          left(case when v_off then '📵 İnternet söndürülmüşdü. ' else '' end || coalesce(p_details, ''), 300),
          left(p_page, 120), public.client_ip(), v_counted, v_at, v_off);

  v_warn := v_p.warnings;
  if v_counted then
    update public.profiles set warnings = warnings + 1 where id = auth.uid() returning warnings into v_warn;
    if v_warn > v_max then
      update public.profiles
         set status = 'blocked',
             status_note = 'Avtomatik blok: ' || public.violation_label(p_kind),
             status_changed_at = now()
       where id = auth.uid();
      v_blocked := true;
    end if;

    perform public.notify_telegram(
      (case when v_blocked then '🔒 <b>Avtomatik BLOK</b>' else '⚠️ <b>Pozuntu</b>' end) || chr(10) ||
      public.tg_esc(v_p.full_name) || ' · ' || public.tg_esc(v_p.class_name) || ' · ' || v_p.student_code || chr(10) ||
      public.violation_label(p_kind) || coalesce(' — ' || public.tg_esc(left(p_page, 60)), '') || chr(10) ||
      (case when v_off then '📵 <b>İnterneti söndürüb çıxıb</b> (' || to_char(v_at at time zone 'Asia/Baku', 'HH24:MI:SS') || ')' || chr(10) else '' end) ||
      'Xəbərdarlıq: ' || least(v_warn, v_max) || '/' || v_max ||
      (case when v_blocked then chr(10) || 'Hesab bloklandı. Açmaq üçün: Admin panel → Bloklanan.' else '' end));
  elsif p_kind = 'tab_switch' then
    perform public.notify_telegram(
      '🚪 <b>Sınaqdan çıxış</b> (bloklanmır, qeyd olunur)' || chr(10) ||
      public.tg_esc(v_p.full_name) || ' · ' || public.tg_esc(v_p.class_name) || ' · ' || v_p.student_code || chr(10) ||
      coalesce(public.tg_esc(left(p_page, 60)), '') ||
      (case when v_off then chr(10) || '📵 <b>İnterneti söndürüb çıxıb</b>' else '' end));
  elsif p_kind = 'second_device' then
    perform public.notify_telegram(
      '📱 <b>İkinci cihaz</b>' || chr(10) ||
      public.tg_esc(v_p.full_name) || ' · ' || public.tg_esc(v_p.class_name) || ' · ' || v_p.student_code || chr(10) ||
      'Hesaba başqa cihazdan daxil olundu, köhnə cihazdan çıxarıldı.');
  end if;

  return json_build_object('counted', v_counted, 'warnings', v_warn, 'max', v_max, 'blocked', v_blocked);
end;
$$;
revoke execute on function public.report_violation(text, text, text, timestamptz, boolean) from public, anon;
grant  execute on function public.report_violation(text, text, text, timestamptz, boolean) to authenticated;


-- Başlanğıc: ehtiyat PDF məlumatı da qaytarılır
create or replace function public.start_attempt(p_test uuid)
returns json
language plpgsql security definer set search_path = ''
as $$
declare v_t public.tests; v_a public.attempts; v_deadline timestamptz; v_o public.test_online; v_q jsonb; v_retake boolean; v_var text;
begin
  if not public.test_visible(p_test) then raise exception 'Bu sınaq sənin üçün açıq deyil'; end if;
  select * into v_t from public.tests where id = p_test;
  if v_t.is_paper then raise exception 'Bu sınaq kağız üzərində yazılır — saytda yazmaq olmur'; end if;
  select * into v_a from public.attempts where test_id = p_test and user_id = auth.uid();

  if found then
    if v_a.status = 'in_progress' and now() > v_a.deadline + interval '30 seconds' then
      perform public.finalize_attempt(v_a.id);
      return json_build_object('status', 'done');
    end if;
    if v_a.status <> 'in_progress' then return json_build_object('status', 'done'); end if;
  else
    -- müəllim "yenidən yazsın" icazəsi veribsə, başlama/bitmə vaxtı yoxlanmır
    delete from public.test_retakes where test_id = p_test and user_id = auth.uid() and expires_at > now()
    returning true into v_retake;
    if not coalesce(v_retake, false) then
      if v_t.starts_at is not null and now() < v_t.starts_at then raise exception 'Sınaq hələ başlamayıb'; end if;
      if v_t.ends_at   is not null and now() >= v_t.ends_at  then raise exception 'Sınağın vaxtı bitib'; end if;
    end if;
    v_deadline := now() + make_interval(mins => v_t.duration_min);
    if not coalesce(v_retake, false) and v_t.ends_at is not null and v_t.ends_at < v_deadline then v_deadline := v_t.ends_at; end if;
    v_var := public.pick_variant(p_test, auth.uid());
    insert into public.attempts (test_id, user_id, deadline, variant)
    values (p_test, auth.uid(), v_deadline, v_var) returning * into v_a;
  end if;

  -- quruluşu mətnlərlə birləşdir (n-ə görə)
  v_q := v_t.questions;
  select * into v_o from public.test_online where test_id = p_test;
  if found then
    select coalesce(jsonb_agg(q || coalesce((select o - 'n' from jsonb_array_elements(v_o.questions) o where o->>'n' = q->>'n' limit 1), '{}'::jsonb)
                              order by ord), '[]'::jsonb)
      into v_q
      from jsonb_array_elements(v_t.questions) with ordinality as x(q, ord);
  end if;

  return json_build_object(
    'status', 'in_progress',
    'attempt_id', v_a.id,
    'deadline', v_a.deadline,
    'server_now', now(),
    'answers', v_a.answers,
    'title', v_t.title,
    'questions', v_q,
    'passages', coalesce(v_o.passages, '[]'::jsonb),
    'total', public.test_total(v_t.questions),
    'variant', v_a.variant,
    'has_variants', exists (select 1 from jsonb_array_elements(coalesce(v_t.variants, '[]'::jsonb)) v where v->>'code' <> 'R'),
    'swapped', v_a.swapped_at is not null,
    'has_reserve', public.test_has_reserve(v_t),
    'pdf_path', public.variant_file(v_t, v_a.variant, 'pdf_path'),
    'has_audio', public.variant_file(v_t, v_a.variant, 'audio_path') is not null,
    'audio_max', v_t.audio_max_plays,
    'audio_plays', v_a.audio_plays);
end;
$$;
revoke execute on function public.start_attempt(uuid) from public, anon;
grant  execute on function public.start_attempt(uuid) to authenticated;

-- Şübhəli an: 45+ san çıxış → 2 dəq-də 5+ cavab. Ehtiyat PDF varsa, sınaq ona keçirilir.
create or replace function public.exam_swap(p_attempt uuid, p_info jsonb default '{}'::jsonb)
returns json
language plpgsql security definer set search_path = ''
as $$
declare v_a public.attempts; v_t public.tests; v_p public.profiles; v_ok boolean; v_txt text;
begin
  select * into v_a from public.attempts where id = p_attempt and user_id = auth.uid() for update;
  if not found then raise exception 'Cəhd tapılmadı'; end if;
  select * into v_p from public.profiles where id = auth.uid();
  if v_p.role = 'admin' then return json_build_object('ignored', true); end if;
  if v_a.status <> 'in_progress' or now() > v_a.deadline + interval '30 seconds' then return json_build_object('ignored', true); end if;
  if v_a.swapped_at is not null then return json_build_object('swapped', true, 'already', true); end if;
  select * into v_t from public.tests where id = v_a.test_id;
  v_ok := public.test_has_reserve(v_t);
  v_txt := 'Şübhəli: ' || coalesce((p_info->>'away')::int, 0) || ' san çıxdı, qayıdandan sonra '
           || coalesce((p_info->>'secs')::int, 0) || ' saniyədə ' || coalesce((p_info->>'answers')::int, 0) || ' sual cavabladı';
  if v_ok then
    update public.attempts
       set variant = 'R', answers = '{}'::jsonb, answers_orig = null, swapped_at = now(),
           swap_info = case when length(coalesce(p_info, '{}'::jsonb)::text) < 2000 then p_info else '{}'::jsonb end
                       || jsonb_build_object('from', coalesce(v_a.variant, 'A'), 'answers_before', v_a.answers)
     where id = p_attempt;
  end if;
  insert into public.violations (user_id, kind, details, page, ip, counted, happened_at)
  values (auth.uid(), 'tab_switch',
          left(v_txt || case when v_ok then ' → sınağı EHTİYAT PDF-ə keçirildi, cavabları silindi' else ' (ehtiyat PDF yoxdur — yalnız qeyd)' end, 300),
          left('sınaq: ' || v_t.title, 120), public.client_ip(), false, now());
  perform public.notify_telegram(
    (case when v_ok then '🛟 <b>Ehtiyat PDF-ə keçirildi</b>' else '🚩 <b>Köçürmə şübhəsi</b>' end) || chr(10) ||
    public.tg_esc(v_p.full_name) || ' · ' || public.tg_esc(v_p.class_name) || ' · ' || v_p.student_code || chr(10) ||
    public.tg_esc(left(v_t.title, 60)) || chr(10) || public.tg_esc(v_txt) ||
    (case when v_ok then chr(10) || 'Cavabları silindi. Yenə çıxsa, hesabı bloklanacaq.' else chr(10) || 'Bu sınağın ehtiyat PDF-i yoxdur.' end));
  return json_build_object('swapped', v_ok);
end;
$$;
revoke execute on function public.exam_swap(uuid, jsonb) from public, anon;
grant  execute on function public.exam_swap(uuid, jsonb) to authenticated;

-- Ehtiyat PDF-dən sonra yenə çıxdı: cavablar təhvil verilir, hesab bloklanır
create or replace function public.exam_block(p_attempt uuid, p_answers jsonb default null, p_info text default null)
returns json
language plpgsql security definer set search_path = ''
as $$
declare v_a public.attempts; v_t public.tests; v_p public.profiles;
begin
  select * into v_a from public.attempts where id = p_attempt and user_id = auth.uid();
  if not found then raise exception 'Cəhd tapılmadı'; end if;
  select * into v_p from public.profiles where id = auth.uid();
  if v_p.role = 'admin' or v_a.swapped_at is null then return json_build_object('ignored', true); end if;
  select * into v_t from public.tests where id = v_a.test_id;
  if v_a.status = 'in_progress' then
    if p_answers is not null and jsonb_typeof(p_answers) = 'object' and now() <= v_a.deadline + interval '60 seconds'
       and octet_length(p_answers::text) <= 200000 then
      update public.attempts set answers = p_answers where id = p_attempt;
    end if;
    update public.attempts set submitted_at = least(now(), deadline + interval '60 seconds') where id = p_attempt;
    perform public.finalize_attempt(p_attempt);
  end if;
  if v_p.status = 'approved' then
    update public.profiles
       set status = 'blocked', status_note = 'Avtomatik blok: ehtiyat PDF-dən sonra yenə sınaqdan çıxdı', status_changed_at = now()
     where id = auth.uid();
  end if;
  insert into public.violations (user_id, kind, details, page, ip, counted, happened_at)
  values (auth.uid(), 'tab_switch', left('Ehtiyat PDF-dən sonra yenə sınaqdan çıxdı → cavablar təhvil verildi, hesab bloklandı' || coalesce(' (' || p_info || ')', ''), 300),
          left('sınaq: ' || v_t.title, 120), public.client_ip(), false, now());
  perform public.notify_telegram(
    '🔒 <b>BLOK — ehtiyat PDF-dən sonra yenə çıxdı</b>' || chr(10) ||
    public.tg_esc(v_p.full_name) || ' · ' || public.tg_esc(v_p.class_name) || ' · ' || v_p.student_code || chr(10) ||
    public.tg_esc(left(v_t.title, 60)) || chr(10) ||
    'Cavabları təhvil verildi. Hesabı açmaq üçün: Admin panel → Bloklanan.');
  return json_build_object('blocked', true);
end;
$$;
revoke execute on function public.exam_block(uuid, jsonb, text) from public, anon;
grant  execute on function public.exam_block(uuid, jsonb, text) to authenticated;
