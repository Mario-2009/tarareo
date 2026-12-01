-- Tarareo · Fase 3 · Cartones, diseño y plantillas
-- Lotes de cartones únicos por bingo, diseño del cartón, plantillas reutilizables
-- e imágenes (logo y fondo) en un espacio privado de cada usuario.

-- ---------------------------------------------------------------
-- Diseño del cartón (se guarda con el bingo)
-- ---------------------------------------------------------------
alter table public.bingos
  add column design jsonb not null default '{}'
  check (jsonb_typeof(design) = 'object' and pg_column_size(design) < 8000);

-- ---------------------------------------------------------------
-- Plantillas de diseño: oficiales (owner_id null) o guardadas por el usuario
-- ---------------------------------------------------------------
create table public.design_templates (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid references auth.users (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  design     jsonb not null check (jsonb_typeof(design) = 'object' and pg_column_size(design) < 8000),
  is_premium boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- Guardar plantillas propias es parte de la personalización avanzada.
create or replace function public.enforce_template_feature()
returns trigger language plpgsql security definer set search_path = public as $$
declare ent record;
begin
  if new.owner_id is null then return new; end if;
  select * into ent from public.get_entitlement(new.owner_id, 'personalizacion');
  if not ent.allowed then
    raise exception 'feature:personalizacion' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger design_templates_feature before insert or update on public.design_templates
  for each row execute function public.enforce_template_feature();

alter table public.design_templates enable row level security;
create policy "ver plantillas oficiales y mias" on public.design_templates for select
  using (owner_id is null or owner_id = auth.uid());
create policy "gestionar mis plantillas" on public.design_templates for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "gestionar plantillas oficiales" on public.design_templates for all
  using (owner_id is null and public.has_admin_permission('content'))
  with check (owner_id is null and public.has_admin_permission('content'));

insert into public.design_templates (name, design, is_premium, sort_order) values
  ('Tarareo', '{"primary":"#FF6A3D","background":"#FFFFFF","text":"#0E1116","cell":"#F3F4F8","font":"moderna"}', false, 1),
  ('Clásico', '{"primary":"#0E1116","background":"#FFFFFF","text":"#0E1116","cell":"#FFFFFF","font":"clasica"}', false, 2),
  ('Fiesta',  '{"primary":"#E4007C","background":"#FFF4D6","text":"#2A1A12","cell":"#FFFFFF","font":"moderna"}', false, 3),
  ('Elegante','{"primary":"#B08D3C","background":"#FBFAF6","text":"#1B2A41","cell":"#FFFFFF","font":"clasica"}', true, 4),
  ('Noche',   '{"primary":"#6B78FF","background":"#0E1116","text":"#F4F5F8","cell":"#1A1E27","font":"moderna"}', true, 5);

-- ---------------------------------------------------------------
-- Lotes de cartones y cartones
-- ---------------------------------------------------------------
create table public.card_batches (
  id         uuid primary key default gen_random_uuid(),
  bingo_id   uuid not null references public.bingos (id) on delete cascade,
  card_size  text not null check (card_size in ('3x3', '4x4', '5x5')),
  card_count integer not null check (card_count between 1 and 1000),
  created_at timestamptz not null default now()
);
create index card_batches_bingo_idx on public.card_batches (bingo_id, created_at desc);

create table public.cards (
  id          uuid primary key default gen_random_uuid(),
  batch_id    uuid not null references public.card_batches (id) on delete cascade,
  bingo_id    uuid not null references public.bingos (id) on delete cascade,
  number      integer not null check (number >= 1),
  song_ids    uuid[] not null check (cardinality(song_ids) between 9 and 25),
  fingerprint text not null,
  unique (batch_id, number),
  unique (batch_id, fingerprint)
);
create index cards_bingo_idx on public.cards (bingo_id, number);

-- Guarda un lote completo en una sola operación: descuenta los cartones del límite mensual,
-- sustituye el lote anterior y crea los cartones. Si algo falla, no se guarda nada.
-- p_cards: [{"number":1,"song_ids":["…"],"fingerprint":"…"}, …]
create or replace function public.save_card_batch(p_bingo uuid, p_cards jsonb)
returns uuid language plpgsql security invoker set search_path = public as $$
declare b public.bingos; usage jsonb; n integer; batch uuid; cells integer;
begin
  select * into b from public.bingos where id = p_bingo for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  n := jsonb_array_length(p_cards);
  if n < 1 or n > 1000 then raise exception 'bad_count'; end if;
  cells := case b.card_size when '3x3' then 9 when '4x4' then 16 else 25 end;

  if exists (
    select 1 from jsonb_array_elements(p_cards) c
    where jsonb_array_length(c -> 'song_ids') <> cells
       or exists (
         select 1 from jsonb_array_elements_text(c -> 'song_ids') s(id)
         where s.id::uuid not in (select song_id from public.bingo_songs where bingo_id = p_bingo))
  ) then
    raise exception 'bad_cards';
  end if;

  usage := public.consume_usage('cartones_mes', n);
  if not (usage ->> 'ok')::boolean then
    raise exception 'limit:cartones_mes' using errcode = 'P0001';
  end if;

  delete from public.card_batches where bingo_id = p_bingo;
  insert into public.card_batches (bingo_id, card_size, card_count) values (p_bingo, b.card_size, n)
  returning id into batch;
  insert into public.cards (batch_id, bingo_id, number, song_ids, fingerprint)
  select batch, p_bingo, (c ->> 'number')::integer,
         array(select jsonb_array_elements_text(c -> 'song_ids')::uuid), c ->> 'fingerprint'
  from jsonb_array_elements(p_cards) c;
  update public.bingos set card_count = n where id = p_bingo;
  return batch;
end $$;

revoke execute on function public.save_card_batch(uuid, jsonb) from anon;

alter table public.card_batches enable row level security;
alter table public.cards        enable row level security;

create policy "lotes de mis bingos" on public.card_batches for all
  using (exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid()));
create policy "cartones de mis bingos" on public.cards for all
  using (exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid()))
  with check (exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid()));

-- Las canciones de un bingo con cartones generados no se pueden quitar: los cartones dejarían de ser válidos.
create or replace function public.protect_card_songs()
returns trigger language plpgsql as $$
begin
  -- Si se está borrando el bingo entero, todo se va con él.
  if not exists (select 1 from public.bingos where id = old.bingo_id) then return old; end if;
  if exists (select 1 from public.cards where bingo_id = old.bingo_id and old.song_id = any (song_ids)) then
    raise exception 'locked:cartones' using errcode = 'P0001';
  end if;
  return old;
end $$;

create trigger bingo_songs_protect before delete on public.bingo_songs
  for each row execute function public.protect_card_songs();

-- ---------------------------------------------------------------
-- Imágenes del diseño (logo, fondo): carpeta privada por usuario
-- ---------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('disenos', 'disenos', false, 2097152, array['image/png', 'image/jpeg'])
    on conflict (id) do nothing;

    execute $p$create policy "ver mis imagenes" on storage.objects for select
      using (bucket_id = 'disenos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "subir mis imagenes" on storage.objects for insert
      with check (bucket_id = 'disenos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "borrar mis imagenes" on storage.objects for delete
      using (bucket_id = 'disenos' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end $$;
