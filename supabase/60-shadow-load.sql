begin;
create temp table j on commit drop as select x->>0 as yt, x->>1 as lv, x->>2 as cat, x->>3 as src, x->>4 as t, (x->>5)::int as len, greatest(1, least(6, round((x->>5)::numeric / 60)::int)) as n from jsonb_array_elements($data$__DATA__$data$::jsonb) x;
create temp table keep on commit drop as select id, r from (select id, row_number() over (partition by level order by sort, id) as r from public.shadow_clips where active) z where r <= public.baku_today() - date '2026-12-31' + 1;
update public.shadow_clips set cat = case when title like 'English%' then 'idiom' else 'dialog' end where source like 'VOA%';
insert into public.shadow_clips (level, title, source, yt, t0, t1, sort, cat)
select lv, t || case when n > 1 then ' · ' || k else '' end, src, yt, (len * (k - 1) / n), (len * k / n), 1000000, cat from j, generate_series(1, n) k
 where not exists (select 1 from public.shadow_clips c where c.yt = j.yt) on conflict do nothing;
update public.shadow_clips c set sort = z.s from (select x.id, row_number() over (partition by x.level order by k.r nulls last, md5(x.yt || 'w'), x.t0) as s from public.shadow_clips x left join keep k on k.id = x.id) z where z.id = c.id;
commit;
