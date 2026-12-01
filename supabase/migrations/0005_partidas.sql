-- Tarareo · Fase 4 · Partidas en directo
-- Partidas con su orden de canciones, participantes sin registro, avisos de línea o bingo
-- validados por la base de datos, estado público para pantallas y móviles, y MP3 propios.

-- ---------------------------------------------------------------
-- Límites consultables desde funciones internas (por ejemplo, cuando entra un participante
-- sin cuenta, hay que mirar el plan del organizador).
-- ---------------------------------------------------------------
create or replace function public.entitlement_internal(p_user uuid, p_feature text)
returns table (allowed boolean, limit_value integer, used integer)
language plpgsql stable security definer set search_path = public as $$
declare f public.features; prof public.profiles; ent public.plan_entitlements; u integer;
begin
  select * into f from public.features where key = p_feature;
  if not found or not f.is_enabled then return query select false, 0, 0; return; end if;
  select * into prof from public.profiles where id = p_user;
  if not found or prof.status <> 'active' then return query select false, 0, 0; return; end if;
  select * into ent from public.plan_entitlements where plan_id = prof.plan_id and feature_key = p_feature;
  if not found or not ent.enabled then return query select false, 0, 0; return; end if;
  select coalesce(sum(c.used), 0)::integer into u from public.usage_counters c
   where c.user_id = p_user and c.feature_key = p_feature and c.period_start = public.period_start_for(f.period);
  return query select true, case when f.kind = 'limit' then ent.limit_value else null end, u;
end $$;
revoke execute on function public.entitlement_internal(uuid, text) from public, anon, authenticated;

create or replace function public.get_entitlement(p_user uuid, p_feature text)
returns table (allowed boolean, limit_value integer, used integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_user is distinct from auth.uid() and not public.is_service_role()
     and not public.has_admin_permission('users') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query select * from public.entitlement_internal(p_user, p_feature);
end $$;

-- ---------------------------------------------------------------
-- MP3 propios
-- ---------------------------------------------------------------
alter table public.songs
  add column audio_path  text check (audio_path is null or audio_path ~ '^[0-9a-f-]{36}/audio-[0-9]+\.mp3$'),
  add column audio_bytes integer check (audio_bytes is null or audio_bytes between 1 and 26214400);

-- ¿Cabe un MP3 de este tamaño en el espacio del plan?
create or replace function public.audio_space_left()
returns bigint language sql stable security definer set search_path = public as $$
  select case
    when not e.allowed then 0
    when e.limit_value is null then 9223372036854775807
    else greatest(0, e.limit_value::bigint * 1048576 - coalesce((select sum(audio_bytes) from public.songs where owner_id = auth.uid()), 0))
  end
  from public.entitlement_internal(auth.uid(), 'almacen_mp3_mb') e;
$$;

create or replace function public.enforce_audio_space()
returns trigger language plpgsql security definer set search_path = public as $$
declare e record; total bigint;
begin
  if new.audio_bytes is null or new.audio_bytes is not distinct from old.audio_bytes then return new; end if;
  select * into e from public.entitlement_internal(new.owner_id, 'almacen_mp3_mb');
  select coalesce(sum(audio_bytes), 0) into total from public.songs where owner_id = new.owner_id and id <> new.id;
  if not e.allowed or (e.limit_value is not null and total + new.audio_bytes > e.limit_value::bigint * 1048576) then
    raise exception 'limit:almacen_mp3_mb' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger songs_audio_space before insert or update of audio_bytes on public.songs
  for each row execute function public.enforce_audio_space();

-- ---------------------------------------------------------------
-- Partidas
-- ---------------------------------------------------------------
create table public.games (
  id               uuid primary key default gen_random_uuid(),
  bingo_id         uuid not null references public.bingos (id) on delete cascade,
  owner_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  code             text not null check (code ~ '^[0-9]{6}$'),
  status           text not null default 'preparada' check (status in ('preparada', 'en_juego', 'pausada', 'terminada')),
  position         integer not null default 0 check (position >= 0),   -- canciones que ya han sonado
  round_index      integer not null default 0 check (round_index >= 0),
  rounds           jsonb not null check (jsonb_typeof(rounds) = 'array' and jsonb_array_length(rounds) between 1 and 20),
  show_title       boolean not null default false,
  fragment_seconds integer not null default 30 check (fragment_seconds between 5 and 600),
  music_mode       text not null default 'app' check (music_mode in ('app', 'mp3')),
  play_mode        text not null check (play_mode in ('digital', 'impreso', 'ambos')),
  created_at       timestamptz not null default now(),
  started_at       timestamptz,
  finished_at      timestamptz
);
create unique index games_active_code on public.games (code) where status <> 'terminada';
create index games_owner_idx on public.games (owner_id, created_at desc);

create table public.game_songs (
  game_id  uuid not null references public.games (id) on delete cascade,
  position integer not null check (position >= 1),
  song_id  uuid not null references public.songs (id) on delete cascade,
  primary key (game_id, position)
);

create table public.participants (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 40),
  card_id    uuid references public.cards (id) on delete set null,
  token_hash text not null unique,
  joined_at  timestamptz not null default now()
);
create index participants_game_idx on public.participants (game_id);

create table public.claims (
  id             uuid primary key default gen_random_uuid(),
  game_id        uuid not null references public.games (id) on delete cascade,
  participant_id uuid references public.participants (id) on delete cascade,
  card_number    integer not null,
  kind           text not null check (kind in ('linea', 'bingo')),
  round_index    integer not null,
  valid          boolean not null,
  status         text not null default 'pendiente' check (status in ('pendiente', 'confirmado', 'rechazado')),
  created_at     timestamptz not null default now(),
  resolved_at    timestamptz
);
create index claims_game_idx on public.claims (game_id, created_at desc);

-- Lo que pueden ver la pantalla pública y los móviles: sin datos privados.
create table public.game_public (
  game_id        uuid primary key references public.games (id) on delete cascade,
  code           text not null,
  bingo_name     text not null,
  status         text not null,
  play_mode      text not null,
  position       integer not null,
  total          integer not null,
  round_index    integer not null,
  round_count    integer not null,
  round_name     text not null,
  round_rule     text not null,
  round_prize    text not null,
  show_title     boolean not null,
  current_title  text,
  current_artist text,
  recent         jsonb not null default '[]',
  winners        jsonb not null default '[]',
  pending_claims integer not null default 0,
  updated_at     timestamptz not null default now()
);

-- ---------------------------------------------------------------
-- Funciones de la partida
-- ---------------------------------------------------------------
create or replace function public.refresh_game_public(p_game uuid)
returns void language plpgsql security definer set search_path = public as $$
declare g public.games; b public.bingos; r jsonb; cur record; total integer;
begin
  select * into g from public.games where id = p_game;
  if not found then return; end if;
  select * into b from public.bingos where id = g.bingo_id;
  select count(*) into total from public.game_songs where game_id = p_game;
  r := g.rounds -> least(g.round_index, jsonb_array_length(g.rounds) - 1);
  select s.title, s.artist into cur from public.game_songs gs join public.songs s on s.id = gs.song_id
   where gs.game_id = p_game and gs.position = g.position;

  insert into public.game_public as p (game_id, code, bingo_name, status, play_mode, position, total, round_index, round_count,
    round_name, round_rule, round_prize, show_title, current_title, current_artist, recent, winners, pending_claims, updated_at)
  values (
    g.id, g.code, b.name, g.status, g.play_mode, g.position, total, g.round_index, jsonb_array_length(g.rounds),
    coalesce(r ->> 'name', ''), coalesce(r ->> 'rule', 'bingo'), coalesce(r ->> 'prize', ''), g.show_title,
    case when g.show_title or g.status = 'terminada' then cur.title end,
    case when g.show_title or g.status = 'terminada' then cur.artist end,
    -- Las canciones anteriores se muestran siempre: ya han sonado.
    coalesce((select jsonb_agg(jsonb_build_object('n', x.position, 'title', x.title, 'artist', x.artist) order by x.position desc)
              from (select gs.position, s.title, s.artist from public.game_songs gs join public.songs s on s.id = gs.song_id
                    where gs.game_id = p_game and gs.position < g.position order by gs.position desc limit 8) x), '[]'),
    coalesce((select jsonb_agg(jsonb_build_object('round', c.round_index, 'kind', c.kind, 'card', c.card_number,
                     'name', coalesce(pa.name, ''), 'prize', coalesce(g.rounds -> c.round_index ->> 'prize', '')) order by c.resolved_at)
              from public.claims c left join public.participants pa on pa.id = c.participant_id
              where c.game_id = p_game and c.status = 'confirmado'), '[]'),
    (select count(*) from public.claims where game_id = p_game and status = 'pendiente'),
    now())
  on conflict (game_id) do update set
    status = excluded.status, position = excluded.position, total = excluded.total, round_index = excluded.round_index,
    round_count = excluded.round_count, round_name = excluded.round_name, round_rule = excluded.round_rule,
    round_prize = excluded.round_prize, show_title = excluded.show_title, current_title = excluded.current_title,
    current_artist = excluded.current_artist, recent = excluded.recent, winners = excluded.winners,
    pending_claims = excluded.pending_claims, bingo_name = excluded.bingo_name, updated_at = now();
end $$;
revoke execute on function public.refresh_game_public(uuid) from public, anon, authenticated;

-- ¿Tiene este cartón línea o bingo con las canciones que ya han sonado? Lo decide la base de datos.
create or replace function public.card_wins(p_game uuid, p_card uuid, p_kind text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare ids uuid[]; side integer; played uuid[]; r integer; ok boolean;
begin
  select song_ids into ids from public.cards where id = p_card;
  if ids is null then return false; end if;
  side := round(sqrt(cardinality(ids)));
  select coalesce(array_agg(gs.song_id), '{}') into played from public.game_songs gs
   join public.games g on g.id = gs.game_id
   where gs.game_id = p_game and gs.position <= g.position;
  if p_kind = 'bingo' then return ids <@ played; end if;
  for r in 0 .. side - 1 loop
    if ids[r * side + 1 : r * side + side] <@ played then return true; end if;
  end loop;
  return false;
end $$;
revoke execute on function public.card_wins(uuid, uuid, text) from public, anon, authenticated;

create or replace function public.create_game(p_bingo uuid, p_music text default 'app', p_show_title boolean default false, p_fragment integer default 30)
returns uuid language plpgsql security definer set search_path = public as $$
declare b public.bingos; g uuid; v_code text; usage jsonb; rounds jsonb; tries integer := 0;
begin
  select * into b from public.bingos where id = p_bingo and owner_id = auth.uid();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if not exists (select 1 from public.cards where bingo_id = p_bingo) then
    raise exception 'sin_cartones' using errcode = 'P0001';
  end if;
  usage := public.consume_usage('partidas_mes', 1);
  if not (usage ->> 'ok')::boolean then raise exception 'limit:partidas_mes' using errcode = 'P0001'; end if;

  rounds := case
    when jsonb_array_length(b.rounds) > 0 then b.rounds
    when b.game_type = 'completo' then '[{"name":"Bingo","rule":"bingo","prize":""}]'
    else '[{"name":"Línea","rule":"linea","prize":""},{"name":"Bingo","rule":"bingo","prize":""}]'
  end;

  loop
    v_code := lpad((floor(random() * 1000000))::integer::text, 6, '0');
    exit when not exists (select 1 from public.games where games.code = v_code and status <> 'terminada');
    tries := tries + 1;
    if tries > 50 then raise exception 'no_code'; end if;
  end loop;

  insert into public.games (bingo_id, owner_id, code, rounds, show_title, fragment_seconds, music_mode, play_mode)
  values (p_bingo, auth.uid(), v_code, rounds, p_show_title, greatest(5, least(600, p_fragment)),
          case when p_music = 'mp3' then 'mp3' else 'app' end, b.play_mode)
  returning id into g;

  insert into public.game_songs (game_id, position, song_id)
  select g, row_number() over (order by random()), song_id from public.bingo_songs where bingo_id = p_bingo;

  perform public.refresh_game_public(g);
  return g;
end $$;
revoke execute on function public.create_game(uuid, text, boolean, integer) from anon;

-- Mandos del organizador.
create or replace function public.game_control(p_game uuid, p_action text, p_value integer default null)
returns void language plpgsql security definer set search_path = public as $$
declare g public.games; total integer;
begin
  select * into g from public.games where id = p_game and owner_id = auth.uid() for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if g.status = 'terminada' and p_action <> 'show_title' then raise exception 'finished'; end if;
  select count(*) into total from public.game_songs where game_id = p_game;

  case p_action
    when 'next' then
      if g.position >= total then raise exception 'no_more_songs'; end if;
      update public.games set position = position + 1, status = 'en_juego', started_at = coalesce(started_at, now()) where id = p_game;
    when 'pause'  then update public.games set status = 'pausada'  where id = p_game and status = 'en_juego';
    when 'resume' then update public.games set status = 'en_juego' where id = p_game and status = 'pausada';
    when 'show_title' then update public.games set show_title = coalesce(p_value, 0) = 1 where id = p_game;
    when 'fragment' then update public.games set fragment_seconds = greatest(5, least(600, coalesce(p_value, 30))) where id = p_game;
    when 'finish' then update public.games set status = 'terminada', finished_at = now() where id = p_game;
    else raise exception 'bad_action';
  end case;
  perform public.refresh_game_public(p_game);
end $$;
revoke execute on function public.game_control(uuid, text, integer) from anon;

-- Un participante entra con el código. Recibe un cartón libre y un token secreto.
create or replace function public.join_game(p_code text, p_name text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare g public.games; e record; n integer; card uuid; token text;
begin
  if p_name is null or char_length(trim(p_name)) not between 1 and 40 then raise exception 'bad_name'; end if;
  select * into g from public.games where code = p_code and status <> 'terminada' for update;
  if not found then raise exception 'no_game' using errcode = 'P0002'; end if;
  if g.play_mode = 'impreso' then raise exception 'solo_impreso'; end if;

  select * into e from public.entitlement_internal(g.owner_id, 'participantes');
  select count(*) into n from public.participants where game_id = g.id;
  if not e.allowed or (e.limit_value is not null and n >= e.limit_value) then
    raise exception 'limit:participantes' using errcode = 'P0001';
  end if;

  select c.id into card from public.cards c
   join public.card_batches cb on cb.id = c.batch_id
   where c.bingo_id = g.bingo_id
     and not exists (select 1 from public.participants p where p.game_id = g.id and p.card_id = c.id)
   order by cb.created_at desc, c.number
   limit 1;
  if card is null then raise exception 'sin_cartones' using errcode = 'P0001'; end if;

  token := gen_random_uuid()::text || gen_random_uuid()::text;
  insert into public.participants (game_id, name, card_id, token_hash) values (g.id, trim(p_name), card, md5(token));
  return jsonb_build_object('token', token, 'game_id', g.id);
end $$;
grant execute on function public.join_game(text, text) to anon, authenticated;

-- Lo que ve el participante: su cartón.
create or replace function public.participant_view(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare p public.participants; c public.cards;
begin
  select * into p from public.participants where token_hash = md5(p_token);
  if not found then return null; end if;
  select * into c from public.cards where id = p.card_id;
  return jsonb_build_object(
    'participant_id', p.id, 'name', p.name, 'game_id', p.game_id, 'card_number', c.number,
    'songs', coalesce((select jsonb_agg(jsonb_build_object('title', s.title, 'artist', s.artist) order by u.ord)
                       from unnest(c.song_ids) with ordinality u(id, ord) join public.songs s on s.id = u.id), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'status', status, 'valid', valid, 'round', round_index) order by created_at)
                        from public.claims where participant_id = p.id), '[]'));
end $$;
grant execute on function public.participant_view(text) to anon, authenticated;

-- El participante canta línea o bingo. La validez se calcula aquí, no en el móvil.
create or replace function public.submit_claim(p_token text, p_kind text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare p public.participants; g public.games; num integer; ok boolean; rule text;
begin
  select * into p from public.participants where token_hash = md5(p_token);
  if not found then raise exception 'no_participant' using errcode = 'P0002'; end if;
  select * into g from public.games where id = p.game_id;
  if g.status not in ('en_juego', 'pausada') then raise exception 'not_playing'; end if;
  rule := g.rounds -> g.round_index ->> 'rule';
  if p_kind not in ('linea', 'bingo') or (rule = 'bingo' and p_kind = 'linea') then raise exception 'bad_kind'; end if;
  if exists (select 1 from public.claims where participant_id = p.id and round_index = g.round_index and status = 'pendiente') then
    return jsonb_build_object('ok', true, 'duplicate', true);
  end if;
  select number into num from public.cards where id = p.card_id;
  ok := public.card_wins(g.id, p.card_id, p_kind);
  insert into public.claims (game_id, participant_id, card_number, kind, round_index, valid)
  values (g.id, p.id, num, p_kind, g.round_index, ok);
  perform public.refresh_game_public(g.id);
  return jsonb_build_object('ok', true);
end $$;
grant execute on function public.submit_claim(text, text) to anon, authenticated;

-- Con cartones impresos, el organizador escribe el número del cartón que canta.
create or replace function public.organizer_claim(p_game uuid, p_card_number integer, p_kind text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare g public.games; card uuid; ok boolean; claim uuid;
begin
  select * into g from public.games where id = p_game and owner_id = auth.uid();
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if p_kind not in ('linea', 'bingo') then raise exception 'bad_kind'; end if;
  select c.id into card from public.cards c join public.card_batches cb on cb.id = c.batch_id
   where c.bingo_id = g.bingo_id and c.number = p_card_number order by cb.created_at desc limit 1;
  if card is null then raise exception 'no_card' using errcode = 'P0002'; end if;
  ok := public.card_wins(g.id, card, p_kind);
  insert into public.claims (game_id, card_number, kind, round_index, valid)
  values (g.id, p_card_number, p_kind, g.round_index, ok) returning id into claim;
  perform public.refresh_game_public(g.id);
  return jsonb_build_object('claim', claim, 'valid', ok);
end $$;
revoke execute on function public.organizer_claim(uuid, integer, text) from anon;

-- El organizador confirma o rechaza. Al confirmar, se pasa a la siguiente ronda o se termina.
create or replace function public.resolve_claim(p_claim uuid, p_confirm boolean)
returns void language plpgsql volatile security definer set search_path = public as $$
declare c public.claims; g public.games; card uuid;
begin
  select * into c from public.claims where id = p_claim for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  select * into g from public.games where id = c.game_id and owner_id = auth.uid() for update;
  if not found then raise exception 'not_found' using errcode = 'P0002'; end if;
  if c.status <> 'pendiente' then return; end if;

  if p_confirm then
    -- Se vuelve a comprobar en el momento de confirmar.
    select c2.id into card from public.cards c2 join public.card_batches cb on cb.id = c2.batch_id
     where c2.bingo_id = g.bingo_id and c2.number = c.card_number order by cb.created_at desc limit 1;
    if not public.card_wins(g.id, card, c.kind) then raise exception 'not_valid' using errcode = 'P0001'; end if;
    update public.claims set status = 'confirmado', valid = true, resolved_at = now() where id = p_claim;
    update public.claims set status = 'rechazado', resolved_at = now()
     where game_id = g.id and round_index = c.round_index and status = 'pendiente' and not valid;
    if g.round_index + 1 >= jsonb_array_length(g.rounds) then
      update public.games set status = 'terminada', finished_at = now() where id = g.id;
    else
      update public.games set round_index = round_index + 1 where id = g.id;
    end if;
  else
    update public.claims set status = 'rechazado', resolved_at = now() where id = p_claim;
  end if;
  perform public.refresh_game_public(g.id);
end $$;
revoke execute on function public.resolve_claim(uuid, boolean) from anon;

-- ---------------------------------------------------------------
-- Seguridad por fila
-- ---------------------------------------------------------------
alter table public.games        enable row level security;
alter table public.game_songs   enable row level security;
alter table public.participants enable row level security;
alter table public.claims       enable row level security;
alter table public.game_public  enable row level security;

create policy "mis partidas" on public.games for select using (owner_id = auth.uid());
create policy "crear mis partidas" on public.games for insert with check (owner_id = auth.uid());
create policy "borrar mis partidas" on public.games for delete using (owner_id = auth.uid());
-- Sin política de modificación: la partida solo cambia con game_control() y resolve_claim().

create policy "canciones de mis partidas" on public.game_songs for select
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));
create policy "ordenar canciones de mis partidas" on public.game_songs for insert
  with check (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));

create policy "participantes de mis partidas" on public.participants for select
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));
create policy "expulsar de mis partidas" on public.participants for delete
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));

create policy "avisos de mis partidas" on public.claims for select
  using (exists (select 1 from public.games g where g.id = game_id and g.owner_id = auth.uid()));

create policy "estado publico" on public.game_public for select using (true);

-- Tiempo real: pantallas y móviles escuchan el estado público; el organizador, sus avisos y participantes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.game_public, public.claims, public.participants;
  end if;
end $$;

-- ---------------------------------------------------------------
-- Carpeta privada de MP3 por usuario
-- ---------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('audios', 'audios', false, 26214400, array['audio/mpeg', 'audio/mp3'])
    on conflict (id) do nothing;
    execute $p$create policy "oir mis audios" on storage.objects for select
      using (bucket_id = 'audios' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "subir mis audios" on storage.objects for insert
      with check (bucket_id = 'audios' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy "borrar mis audios" on storage.objects for delete
      using (bucket_id = 'audios' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end $$;
