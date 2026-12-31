-- =====================================================================
--  WORDORA — Görünüş: baş admin istədiyi bölməni gizlədir
--  Gizli bölməni yalnız baş admin görür. Siyahını yalnız baş admin dəyişir.
--  Açarlar: "s-..." şagird bölmələri, "a-..." admin bölmələri (assets/js/vis.js)
--  (Faylı ikinci dəfə işə salmaq təhlükəsizdir.)
-- =====================================================================
create table if not exists public.hidden_sections (
  key        text primary key check (key ~ '^[as]-[a-z0-9]{2,20}$'),
  created_at timestamptz not null default now()
);
alter table public.hidden_sections enable row level security;
revoke all on public.hidden_sections from anon, authenticated;

create or replace function public.site_visibility()
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('owner', public.is_owner(), 'admin', coalesce(public.is_admin(), false),
    'hidden', coalesce((select jsonb_agg(h.key order by h.key) from public.hidden_sections h
                         where h.key like 's-%' or public.is_admin()), '[]'::jsonb));
$$;

create or replace function public.owner_set_hidden(p_key text, p_hidden boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_owner() then raise exception 'Bu əməliyyat yalnız baş admin üçündür'; end if;
  if p_hidden then insert into public.hidden_sections (key) values (p_key) on conflict do nothing;
  else delete from public.hidden_sections where key = p_key; end if;
end;
$$;

revoke execute on function public.site_visibility()               from public, anon;
revoke execute on function public.owner_set_hidden(text, boolean) from public, anon;
grant  execute on function public.site_visibility()               to authenticated;
grant  execute on function public.owner_set_hidden(text, boolean) to authenticated;
notify pgrst, 'reload schema';
