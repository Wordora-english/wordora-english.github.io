-- =====================================================================
--  WORDORA — Ehtiyat PDF qaydası İSTƏYƏ GÖRƏ
--  • Sınağa ehtiyat PDF qoyulmayıbsa — KÖHNƏ QAYDA: sınaqdan çıxış pozuntu
--    sayılır, xəbərdarlıq limitindən sonra hesab bloklanır.
--  • Ehtiyat PDF qoyulubsa — ehtiyat PDF qaydası (46-reserve-swap.sql).
--  Supabase → SQL Editor → New query → hamısını yapışdır → Run
-- =====================================================================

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
  elsif p_kind = 'tab_switch' and exists (
          select 1 from public.attempts a join public.tests t on t.id = a.test_id
           where a.user_id = auth.uid() and a.status = 'in_progress' and public.test_has_reserve(t)) then
    -- Ehtiyat PDF qoyulmuş sınaqda çıxış sayılmır — orada ehtiyat PDF qaydası işləyir (exam_swap / exam_block).
    -- Ehtiyat PDF yoxdursa — köhnə qayda: çıxış pozuntudur, limitdən sonra blok.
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
      '🚪 <b>Sınaqdan çıxış</b> (ehtiyat PDF-li sınaq — bloklanmır, qeyd olunur)' || chr(10) ||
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
