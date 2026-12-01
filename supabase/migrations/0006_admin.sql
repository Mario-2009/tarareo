-- Tarareo · Fase 5 · Panel de administración global
-- Registro automático de cambios, funciones de administración con permisos comprobados
-- en la base de datos, estadísticas y gestión de usuarios y administradores.

-- ---------------------------------------------------------------
-- Registro automático: cualquier cambio en la configuración del negocio queda anotado.
-- ---------------------------------------------------------------
create or replace function public.audit_changes()
returns trigger language plpgsql security definer set search_path = public as $$
declare label text; before jsonb; after jsonb; diff jsonb;
begin
  -- Las plantillas de los usuarios no son configuración del negocio.
  if tg_table_name = 'design_templates' then
    if coalesce(to_jsonb(new) ->> 'owner_id', to_jsonb(old) ->> 'owner_id') is not null then return coalesce(new, old); end if;
  end if;
  before := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  after  := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  if tg_op = 'UPDATE' then
    select jsonb_object_agg(k, jsonb_build_object('antes', before -> k, 'despues', after -> k)) into diff
    from jsonb_object_keys(after) k where (before -> k) is distinct from (after -> k);
    if diff is null then return new; end if;
  end if;
  label := tg_table_name || case tg_op when 'INSERT' then ' · creado' when 'UPDATE' then ' · modificado' else ' · eliminado' end;
  insert into public.audit_log (actor_id, action, detail)
  values (auth.uid(), label, jsonb_build_object(
    'id', coalesce(after, before) -> (case when tg_table_name in ('plan_entitlements') then 'plan_id'
                                          when tg_table_name = 'admins' then 'user_id'
                                          when tg_table_name = 'features' then 'key' else 'id' end),
    'cambios', case when tg_op = 'UPDATE' then diff else coalesce(after, before) end));
  return coalesce(new, old);
end $$;

create trigger audit_plans after insert or update or delete on public.plans for each row execute function public.audit_changes();
create trigger audit_features after insert or update or delete on public.features for each row execute function public.audit_changes();
create trigger audit_entitlements after insert or update or delete on public.plan_entitlements for each row execute function public.audit_changes();
create trigger audit_admin_roles after insert or update or delete on public.admin_roles for each row execute function public.audit_changes();
create trigger audit_admins after insert or update or delete on public.admins for each row execute function public.audit_changes();
create trigger audit_site_published after insert or update on public.site_settings for each row
  when (new.id = 'published') execute function public.audit_changes();
create trigger audit_templates after insert or update or delete on public.design_templates for each row execute function public.audit_changes();

-- ---------------------------------------------------------------
-- Protecciones de coherencia
-- ---------------------------------------------------------------
-- El plan por defecto (el que reciben las cuentas nuevas) siempre está activo.
create or replace function public.protect_default_plan()
returns trigger language plpgsql as $$
begin
  if new.is_default and not new.is_active then raise exception 'default_plan_active' using errcode = 'P0001'; end if;
  if tg_op = 'UPDATE' and old.is_default and not new.is_default
     and coalesce(current_setting('tarareo.switching_default', true), '') <> 'on'
     and not exists (select 1 from public.plans where is_default and id <> new.id) then
    raise exception 'need_default_plan' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger plans_protect_default before update on public.plans for each row execute function public.protect_default_plan();

-- Siempre debe quedar al menos un superadministrador, y nadie puede quitarse a sí mismo el acceso.
create or replace function public.protect_admins()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') and old.user_id = auth.uid() and not public.is_service_role() then
    raise exception 'self_admin' using errcode = 'P0001';
  end if;
  if tg_op in ('UPDATE', 'DELETE') and old.role_id = 'superadmin'
     and (tg_op = 'DELETE' or new.role_id <> 'superadmin')
     and (select count(*) from public.admins where role_id = 'superadmin') <= 1 then
    raise exception 'last_superadmin' using errcode = 'P0001';
  end if;
  return coalesce(new, old);
end $$;
create trigger admins_protect before update or delete on public.admins for each row execute function public.protect_admins();

-- ---------------------------------------------------------------
-- Funciones de administración (cada una comprueba su permiso)
-- ---------------------------------------------------------------
create or replace function public.require_permission(perm text)
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_admin_permission(perm) then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- Publica el borrador de identidad y contenidos.
create or replace function public.admin_publish_site()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.has_admin_permission('identity') or public.has_admin_permission('content')) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  update public.site_settings p set data = d.data, updated_at = now(), updated_by = auth.uid()
    from public.site_settings d where p.id = 'published' and d.id = 'draft';
end $$;

-- Cambia el plan que reciben las cuentas nuevas (siempre queda exactamente uno).
create or replace function public.admin_set_default_plan(p_plan text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_permission('plans');
  if not exists (select 1 from public.plans where id = p_plan) then raise exception 'not_found' using errcode = 'P0002'; end if;
  perform set_config('tarareo.switching_default', 'on', true);
  update public.plans set is_default = false where is_default and id <> p_plan;
  update public.plans set is_default = true, is_active = true where id = p_plan;
  perform set_config('tarareo.switching_default', '', true);
end $$;

-- Estadísticas globales.
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare result jsonb;
begin
  perform public.require_permission('stats');
  select jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'active30', (select count(*) from auth.users where last_sign_in_at > now() - interval '30 days'),
    'suspended', (select count(*) from public.profiles where status = 'suspended'),
    'bingos', (select count(*) from public.bingos),
    'cards', (select count(*) from public.cards),
    'games', (select count(*) from public.games),
    'games30', (select count(*) from public.games where created_at > now() - interval '30 days'),
    'players', (select count(*) from public.participants),
    'by_plan', coalesce((select jsonb_agg(jsonb_build_object('plan', p.name, 'users', (select count(*) from public.profiles pr where pr.plan_id = p.id)) order by p.sort_order) from public.plans p), '[]'),
    'signups', coalesce((select jsonb_agg(jsonb_build_object('month', to_char(m, 'YYYY-MM'),
                        'users', (select count(*) from public.profiles where created_at < m + interval '1 month')) order by m)
                        from generate_series(date_trunc('month', now()) - interval '11 months', date_trunc('month', now()), interval '1 month') m), '[]'),
    'usage', coalesce((select jsonb_agg(jsonb_build_object('feature', f.name, 'used', coalesce(u.total, 0), 'users', coalesce(u.users, 0)) order by f.sort_order)
                       from public.features f
                       left join (select feature_key, sum(used) total, count(distinct user_id) users from public.usage_counters
                                  where period_start in (date_trunc('month', now())::date, date '1970-01-01') group by feature_key) u
                         on u.feature_key = f.key
                       where f.kind = 'limit'), '[]')
  ) into result;
  return result;
end $$;

-- Lista de usuarios. El correo completo solo se ve con el permiso de datos personales.
create or replace function public.admin_list_users(p_search text default '', p_plan text default '', p_status text default '', p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, email text, display_name text, plan_id text, plan_name text, status text, suspended_reason text,
               role text, created_at timestamptz, last_sign_in_at timestamptz, bingos bigint, games bigint, total bigint)
language plpgsql stable security definer set search_path = public as $$
declare pii boolean := public.has_admin_permission('users_pii');
begin
  perform public.require_permission('users');
  return query
  select pr.id,
         case when pii then u.email::text else regexp_replace(u.email::text, '^(.)[^@]*(@.*)$', '\1•••\2') end,
         pr.display_name, pr.plan_id, pl.name, pr.status, pr.suspended_reason, pr.role, pr.created_at, u.last_sign_in_at,
         (select count(*) from public.bingos b where b.owner_id = pr.id),
         (select count(*) from public.games g where g.owner_id = pr.id),
         count(*) over ()
  from public.profiles pr
  join auth.users u on u.id = pr.id
  join public.plans pl on pl.id = pr.plan_id
  where (coalesce(p_search, '') = '' or u.email ilike '%' || p_search || '%' or pr.display_name ilike '%' || p_search || '%')
    and (coalesce(p_plan, '') = '' or pr.plan_id = p_plan)
    and (coalesce(p_status, '') = '' or pr.status = p_status)
  order by pr.created_at desc
  limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

-- Cambiar plan, estado o rol de un usuario. Suspender exige un motivo.
create or replace function public.admin_update_user(p_user uuid, p_plan text, p_status text, p_reason text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare before public.profiles;
begin
  perform public.require_permission('users');
  select * into before from public.profiles where id = p_user for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_status = 'suspended' and coalesce(trim(p_reason), '') = '' then raise exception 'reason_required' using errcode = 'P0001'; end if;
  if p_user = auth.uid() and p_status = 'suspended' then raise exception 'self_suspend' using errcode = 'P0001'; end if;
  update public.profiles set
    plan_id = coalesce(p_plan, plan_id),
    status = coalesce(p_status, status),
    suspended_reason = case when coalesce(p_status, status) = 'suspended' then left(trim(p_reason), 300) else null end,
    role = coalesce(p_role, role)
  where id = p_user;
  insert into public.audit_log (actor_id, action, detail) values (auth.uid(), 'Usuario modificado', jsonb_build_object(
    'usuario', p_user,
    'plan', jsonb_build_object('antes', before.plan_id, 'despues', coalesce(p_plan, before.plan_id)),
    'estado', jsonb_build_object('antes', before.status, 'despues', coalesce(p_status, before.status)),
    'rol', jsonb_build_object('antes', before.role, 'despues', coalesce(p_role, before.role)),
    'motivo', nullif(trim(coalesce(p_reason, '')), '')));
end $$;

-- Lista de administradores con su correo.
create or replace function public.admin_list_admins()
returns table (user_id uuid, email text, display_name text, role_id text, role_name text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  perform public.require_permission('roles');
  return query select a.user_id, u.email::text, coalesce(p.display_name, ''), a.role_id, r.name, a.created_at
    from public.admins a join auth.users u on u.id = a.user_id join public.admin_roles r on r.id = a.role_id
    left join public.profiles p on p.id = a.user_id order by a.created_at;
end $$;

-- Dar acceso de administración a una cuenta que ya existe.
create or replace function public.admin_add_admin(p_email text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  perform public.require_permission('roles');
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'no_user' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.admin_roles where id = p_role) then raise exception 'no_role'; end if;
  insert into public.admins (user_id, role_id) values (uid, p_role)
  on conflict (user_id) do update set role_id = excluded.role_id;
end $$;

-- Ninguna de estas funciones es para visitantes sin cuenta.
revoke execute on function public.admin_publish_site() from public, anon;
revoke execute on function public.admin_set_default_plan(text) from public, anon;
revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_list_users(text, text, text, integer, integer) from public, anon;
revoke execute on function public.admin_update_user(uuid, text, text, text, text) from public, anon;
revoke execute on function public.admin_list_admins() from public, anon;
revoke execute on function public.admin_add_admin(text, text) from public, anon;
grant execute on function public.admin_publish_site(), public.admin_stats(), public.admin_set_default_plan(text),
  public.admin_list_users(text, text, text, integer, integer), public.admin_update_user(uuid, text, text, text, text),
  public.admin_list_admins(), public.admin_add_admin(text, text) to authenticated;
