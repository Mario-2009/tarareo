-- Tarareo · Fase 2 · Bingos y canciones
-- Biblioteca de canciones, bingos con su configuración y la lista de canciones de cada bingo.
-- Los límites del plan (bingos guardados, canciones por bingo) se aplican aquí, en la base de datos.

create table public.songs (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid references auth.users (id) on delete cascade, -- null = catálogo común de la plataforma
  title      text not null check (char_length(title) between 1 and 200),
  artist     text not null default '' check (char_length(artist) <= 200),
  album      text not null default '' check (char_length(album) <= 200),
  year       integer check (year between 1900 and 2100),
  genre      text not null default '' check (char_length(genre) <= 60),
  language   text not null default '' check (char_length(language) <= 40),
  created_at timestamptz not null default now()
);
create index songs_owner_idx on public.songs (owner_id);
create unique index songs_owner_unique on public.songs (owner_id, lower(title), lower(artist));

create table public.bingos (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  theme       text not null default '' check (char_length(theme) <= 80),
  category    text not null default '' check (char_length(category) <= 80),
  language    text not null default '' check (char_length(language) <= 40),
  audience    text not null default '' check (char_length(audience) <= 80),
  card_size   text not null default '4x4' check (card_size in ('3x3', '4x4', '5x5')),
  card_count  integer not null default 20 check (card_count between 1 and 1000),
  play_mode   text not null default 'ambos' check (play_mode in ('digital', 'impreso', 'ambos')),
  game_type   text not null default 'lineas' check (game_type in ('clasico', 'lineas', 'completo', 'rondas')),
  rounds      jsonb not null default '[]' check (jsonb_typeof(rounds) = 'array' and jsonb_array_length(rounds) <= 20),
  status      text not null default 'borrador' check (status in ('borrador', 'listo')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index bingos_owner_idx on public.bingos (owner_id, updated_at desc);

create table public.bingo_songs (
  bingo_id uuid not null references public.bingos (id) on delete cascade,
  song_id  uuid not null references public.songs (id) on delete cascade,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (bingo_id, song_id)
);
create index bingo_songs_song_idx on public.bingo_songs (song_id);

-- ---------------------------------------------------------------
-- Límites del plan
-- ---------------------------------------------------------------
create or replace function public.enforce_bingo_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare ent record; n integer;
begin
  perform pg_advisory_xact_lock(hashtext('bingos:' || new.owner_id::text));
  select * into ent from public.get_entitlement(new.owner_id, 'bingos_guardados');
  if not ent.allowed then
    raise exception 'limit:bingos_guardados' using errcode = 'P0001';
  end if;
  select count(*) into n from public.bingos where owner_id = new.owner_id;
  if ent.limit_value is not null and n >= ent.limit_value then
    raise exception 'limit:bingos_guardados' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger bingos_limit before insert on public.bingos
  for each row execute function public.enforce_bingo_limit();

create or replace function public.enforce_song_limit()
returns trigger language plpgsql security definer set search_path = public as $$
declare owner uuid; ent record; n integer;
begin
  select owner_id into owner from public.bingos where id = new.bingo_id for update;
  select * into ent from public.get_entitlement(owner, 'canciones_bingo');
  if not ent.allowed then
    raise exception 'limit:canciones_bingo' using errcode = 'P0001';
  end if;
  select count(*) into n from public.bingo_songs where bingo_id = new.bingo_id;
  if ent.limit_value is not null and n >= ent.limit_value then
    raise exception 'limit:canciones_bingo' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger bingo_songs_limit before insert on public.bingo_songs
  for each row execute function public.enforce_song_limit();

create or replace function public.touch_bingo()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger bingos_touch before update on public.bingos
  for each row execute function public.touch_bingo();

-- Copia un bingo propio con todas sus canciones. Respeta los límites (los triggers saltan igual).
create or replace function public.duplicate_bingo(p_bingo uuid)
returns uuid language plpgsql security invoker set search_path = public as $$
declare src public.bingos; new_id uuid;
begin
  select * into src from public.bingos where id = p_bingo;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  insert into public.bingos (name, description, theme, category, language, audience,
                             card_size, card_count, play_mode, game_type, rounds)
  values (left(src.name || ' (copia)', 120), src.description, src.theme, src.category, src.language,
          src.audience, src.card_size, src.card_count, src.play_mode, src.game_type, src.rounds)
  returning id into new_id;
  insert into public.bingo_songs (bingo_id, song_id, position)
  select new_id, song_id, position from public.bingo_songs where bingo_id = p_bingo order by position;
  return new_id;
end $$;

-- ---------------------------------------------------------------
-- Seguridad por fila
-- ---------------------------------------------------------------
alter table public.songs       enable row level security;
alter table public.bingos      enable row level security;
alter table public.bingo_songs enable row level security;

create policy "ver mis canciones y el catalogo" on public.songs for select
  using (owner_id = auth.uid() or owner_id is null);
create policy "crear mis canciones" on public.songs for insert
  with check (owner_id = auth.uid());
create policy "editar mis canciones" on public.songs for update
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "borrar mis canciones" on public.songs for delete
  using (owner_id = auth.uid());
create policy "gestionar el catalogo" on public.songs for all
  using (owner_id is null and public.has_admin_permission('content'))
  with check (owner_id is null and public.has_admin_permission('content'));

create policy "mis bingos" on public.bingos for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "soporte ve bingos" on public.bingos for select
  using (public.has_admin_permission('users'));

create policy "canciones de mis bingos" on public.bingo_songs for all
  using (exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid()))
  with check (
    exists (select 1 from public.bingos b where b.id = bingo_id and b.owner_id = auth.uid())
    and exists (select 1 from public.songs s where s.id = song_id and (s.owner_id = auth.uid() or s.owner_id is null))
  );
