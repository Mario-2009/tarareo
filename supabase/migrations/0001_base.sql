-- Tarareo · Fase 1 · Base de datos
-- Cuentas, roles de administración, planes, funcionalidades, límites,
-- consumo, configuración del sitio y registro de actividad.
-- Todo lo que el panel de administración podrá cambiar vive aquí, no en el código.

-- ---------------------------------------------------------------
-- Administración: roles y administradores
-- ---------------------------------------------------------------
create table public.admin_roles (
  id          text primary key,
  name        text not null,
  permissions text[] not null default '{}',
  locked      boolean not null default false  -- el superadministrador no se puede recortar
);

create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role_id    text not null references public.admin_roles (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Negocio: planes, funcionalidades y lo que incluye cada plan
-- ---------------------------------------------------------------
create table public.plans (
  id                  text primary key,
  name                text not null,
  description         text not null default '',
  price_monthly_cents integer not null default 0 check (price_monthly_cents >= 0),
  price_yearly_cents  integer not null default 0 check (price_yearly_cents >= 0),
  trial_days          integer not null default 0 check (trial_days >= 0),
  badge               text not null default '',
  is_active           boolean not null default true,
  is_featured         boolean not null default false,
  is_default          boolean not null default false, -- plan que recibe cada cuenta nueva
  sort_order          integer not null default 0,
  created_at          timestamptz not null default now()
);
create unique index plans_single_default on public.plans (is_default) where is_default;

create table public.features (
  key             text primary key,
  name            text not null,
  kind            text not null check (kind in ('bool', 'limit')),
  period          text not null default 'none' check (period in ('none', 'month')),
  is_enabled      boolean not null default true,   -- interruptor global
  show_in_pricing boolean not null default true,
  sort_order      integer not null default 0
);

create table public.plan_entitlements (
  plan_id     text not null references public.plans (id) on delete cascade,
  feature_key text not null references public.features (key) on delete cascade,
  enabled     boolean not null default false,
  limit_value integer check (limit_value is null or limit_value >= 0), -- null = sin límite
  primary key (plan_id, feature_key)
);

-- ---------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------
create table public.profiles (
  id               uuid primary key references auth.users (id) on delete cascade,
  display_name     text not null default '',
  plan_id          text not null references public.plans (id),
  status           text not null default 'active' check (status in ('active', 'suspended')),
  suspended_reason text,
  role             text not null default 'user' check (role in ('user', 'verified_creator', 'moderator')),
  created_at       timestamptz not null default now()
);

create table public.usage_counters (
  user_id      uuid not null references auth.users (id) on delete cascade,
  feature_key  text not null references public.features (key) on delete cascade,
  period_start date not null,
  used         integer not null default 0 check (used >= 0),
  primary key (user_id, feature_key, period_start)
);

-- ---------------------------------------------------------------
-- Contenido público e identidad (borrador y publicado)
-- ---------------------------------------------------------------
create table public.site_settings (
  id         text primary key check (id in ('draft', 'published')),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

-- ---------------------------------------------------------------
-- Registro de actividad administrativa
-- ---------------------------------------------------------------
create table public.audit_log (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id   uuid references auth.users (id) on delete set null,
  action     text not null,
  detail     jsonb not null default '{}'
);

-- ---------------------------------------------------------------
-- Funciones
-- ---------------------------------------------------------------
create or replace function public.is_service_role()
returns boolean language sql stable as $$
  select coalesce(auth.jwt() ->> 'role', '') = 'service_role';
$$;

create or replace function public.has_admin_permission(perm text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admins a
    join public.admin_roles r on r.id = a.role_id
    where a.user_id = auth.uid() and perm = any (r.permissions)
  );
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

create or replace function public.period_start_for(p text)
returns date language sql stable as $$
  select case when p = 'month' then date_trunc('month', now())::date else date '1970-01-01' end;
$$;

-- Qué puede hacer un usuario con una funcionalidad. Única fuente de verdad.
create or replace function public.get_entitlement(p_user uuid, p_feature text)
returns table (allowed boolean, limit_value integer, used integer)
language plpgsql stable security definer set search_path = public as $$
declare
  f    public.features;
  prof public.profiles;
  ent  public.plan_entitlements;
  u    integer;
begin
  if p_user is distinct from auth.uid() and not public.is_service_role()
     and not public.has_admin_permission('users') then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select * into f from public.features where key = p_feature;
  if not found or not f.is_enabled then
    return query select false, 0, 0; return;
  end if;

  select * into prof from public.profiles where id = p_user;
  if not found or prof.status <> 'active' then
    return query select false, 0, 0; return;
  end if;

  select * into ent from public.plan_entitlements
   where plan_id = prof.plan_id and feature_key = p_feature;
  if not found or not ent.enabled then
    return query select false, 0, 0; return;
  end if;

  select coalesce(sum(c.used), 0)::integer into u from public.usage_counters c
   where c.user_id = p_user and c.feature_key = p_feature
     and c.period_start = public.period_start_for(f.period);

  return query select true, case when f.kind = 'limit' then ent.limit_value else null end, u;
end $$;

-- Comprueba el límite y descuenta el uso en una sola operación atómica.
-- Las acciones reales (generar cartones, iniciar partidas...) la llamarán desde el servidor.
create or replace function public.consume_usage(p_feature text, p_amount integer default 1)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  uid      uuid := auth.uid();
  f        public.features;
  ent      record;
  ps       date;
  current  integer;
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 1 or p_amount > 10000 then raise exception 'bad_amount'; end if;

  select * into f from public.features where key = p_feature;
  select * into ent from public.get_entitlement(uid, p_feature);
  if not ent.allowed then
    return jsonb_build_object('ok', false, 'reason', 'not_included');
  end if;
  if f.kind = 'bool' then
    return jsonb_build_object('ok', true);
  end if;

  ps := public.period_start_for(f.period);
  insert into public.usage_counters (user_id, feature_key, period_start, used)
  values (uid, p_feature, ps, 0) on conflict do nothing;

  select c.used into current from public.usage_counters c
   where c.user_id = uid and c.feature_key = p_feature and c.period_start = ps
   for update;

  if ent.limit_value is not null and current + p_amount > ent.limit_value then
    return jsonb_build_object('ok', false, 'reason', 'limit_reached',
                              'limit', ent.limit_value, 'used', current);
  end if;

  update public.usage_counters set used = used + p_amount
   where user_id = uid and feature_key = p_feature and period_start = ps
   returning used into current;

  return jsonb_build_object('ok', true, 'used', current, 'limit', ent.limit_value);
end $$;

-- Deja constancia de una acción de administración (solo administradores).
create or replace function public.log_admin_action(p_action text, p_detail jsonb default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and not public.is_service_role() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  insert into public.audit_log (actor_id, action, detail) values (auth.uid(), p_action, coalesce(p_detail, '{}'));
end $$;

-- Cada cuenta nueva recibe un perfil con el plan por defecto.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, plan_id)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80),
    (select id from public.plans where is_default limit 1)
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Seguridad por fila
-- ---------------------------------------------------------------
alter table public.admin_roles       enable row level security;
alter table public.admins            enable row level security;
alter table public.plans             enable row level security;
alter table public.features          enable row level security;
alter table public.plan_entitlements enable row level security;
alter table public.profiles          enable row level security;
alter table public.usage_counters    enable row level security;
alter table public.site_settings     enable row level security;
alter table public.audit_log         enable row level security;

create policy "admins leen roles" on public.admin_roles for select using (public.is_admin());
create policy "gestion de roles" on public.admin_roles for all
  using (public.has_admin_permission('roles')) with check (public.has_admin_permission('roles') and not locked);

create policy "ver mi acceso o gestionar admins" on public.admins for select
  using (user_id = auth.uid() or public.has_admin_permission('roles'));
create policy "gestion de admins" on public.admins for all
  using (public.has_admin_permission('roles')) with check (public.has_admin_permission('roles'));

create policy "planes visibles" on public.plans for select
  using (is_active or public.has_admin_permission('plans'));
create policy "gestion de planes" on public.plans for all
  using (public.has_admin_permission('plans')) with check (public.has_admin_permission('plans'));

create policy "funcionalidades visibles" on public.features for select using (true);
create policy "gestion de funcionalidades" on public.features for all
  using (public.has_admin_permission('features')) with check (public.has_admin_permission('features'));

create policy "limites visibles" on public.plan_entitlements for select using (true);
create policy "gestion de limites" on public.plan_entitlements for all
  using (public.has_admin_permission('features')) with check (public.has_admin_permission('features'));

create policy "ver mi perfil" on public.profiles for select
  using (id = auth.uid() or public.has_admin_permission('users'));
create policy "editar mi nombre" on public.profiles for update
  using (id = auth.uid()) with check (id = auth.uid());
-- El usuario solo puede cambiar su nombre visible: nunca su plan, estado ni rol.
revoke update on public.profiles from authenticated, anon;
grant update (display_name) on public.profiles to authenticated;

create policy "ver mi consumo" on public.usage_counters for select
  using (user_id = auth.uid() or public.has_admin_permission('users'));
-- Sin políticas de escritura: el consumo solo cambia a través de consume_usage().

create policy "web publicada visible" on public.site_settings for select
  using (id = 'published' or public.has_admin_permission('identity') or public.has_admin_permission('content'));
create policy "editar borrador" on public.site_settings for all
  using (public.has_admin_permission('identity') or public.has_admin_permission('content'))
  with check (public.has_admin_permission('identity') or public.has_admin_permission('content'));

create policy "leer registro" on public.audit_log for select using (public.has_admin_permission('audit'));
-- Sin políticas de escritura: solo log_admin_action() escribe en el registro.

revoke execute on function public.consume_usage(text, integer) from anon;
revoke execute on function public.log_admin_action(text, jsonb) from anon;
