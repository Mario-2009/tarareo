-- Tarareo · Rendimiento
-- Todos los límites del usuario en una sola consulta (antes era una por función).
create or replace function public.get_my_entitlements()
returns table (key text, name text, kind text, period text, sort_order integer, allowed boolean, limit_value integer, used integer)
language sql stable security definer set search_path = public as $$
  select f.key, f.name, f.kind, f.period, f.sort_order, e.allowed, e.limit_value, e.used
  from public.features f
  cross join lateral public.entitlement_internal(auth.uid(), f.key) e
  where auth.uid() is not null and f.is_enabled
  order by f.sort_order;
$$;
revoke execute on function public.get_my_entitlements() from public, anon;
grant execute on function public.get_my_entitlements() to authenticated;
