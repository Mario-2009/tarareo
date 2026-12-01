import { PGlite } from '@electric-sql/pglite';
// Prueba la seguridad de la base de datos (reglas por fila, límites, permisos) en un Postgres en memoria.
// Uso: npm run test:db
import fs from 'node:fs';

const dir = process.argv[2] ?? 'supabase/migrations';
const db = new PGlite();
const q = (s, p) => db.query(s, p);
let fails = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

await db.exec(`
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
grant usage on schema auth, public to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
`);
for (const f of fs.readdirSync(dir).sort()) await db.exec(fs.readFileSync(`${dir}/${f}`, 'utf8'));

const U1 = '11111111-1111-1111-1111-111111111111', U2 = '22222222-2222-2222-2222-222222222222';
await q(`insert into auth.users values ($1,'a@x.es','{"display_name":"Ana"}'),($2,'b@x.es','{}')`, [U1, U2]);
const p = await q(`select plan_id, display_name from public.profiles where id=$1`, [U1]);
ok(p.rows[0]?.plan_id === 'free' && p.rows[0].display_name === 'Ana', 'una cuenta nueva recibe el plan gratuito');

const as = async (uid, fn) => {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub','${uid}',false); select set_config('request.jwt.claims','{"role":"authenticated","sub":"${uid}"}',false);`);
  try { return await fn(); } finally { await db.exec(`reset role; select set_config('request.jwt.claim.sub','',false); select set_config('request.jwt.claims','',false);`); }
};
const err = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };

await as(U1, async () => {
  const a = (await q(`select public.consume_usage('cartones_mes', 60) r`)).rows[0].r;
  ok(a.ok === true && a.used === 60, 'consume 60 de 100 cartones');
  const b = (await q(`select public.consume_usage('cartones_mes', 50) r`)).rows[0].r;
  ok(b.ok === false && b.reason === 'limit_reached', 'bloquea al pasar el límite de 100');
  const c = (await q(`select public.consume_usage('ia', 1) r`)).rows[0].r;
  ok(c.ok === false && c.reason === 'not_included', 'la IA no está incluida en el plan gratuito');
  const d = (await q(`select public.consume_usage('pdf', 1) r`)).rows[0].r;
  ok(d.ok === true, 'la descarga en PDF está incluida');
  ok(!!(await err(() => q(`update public.profiles set plan_id='free', status='active' where id=$1`, [U1]))), 'no puede cambiarse su propio plan ni estado');
  ok(!(await err(() => q(`update public.profiles set display_name='Ana M' where id=$1`, [U1]))), 'sí puede cambiar su nombre');
  ok(!!(await err(() => q(`select * from public.get_entitlement($1,'pdf')`, [U2]))), 'no puede consultar el plan de otro usuario');
  ok((await q(`select count(*)::int n from public.profiles`)).rows[0].n === 1, 'solo ve su propio perfil');
  ok(!!(await err(() => q(`insert into public.usage_counters values ($1,'cartones_mes','2020-01-01',0)`, [U1]))), 'no puede escribir su consumo a mano');
  ok(!!(await err(() => q(`insert into public.admins values ($1,'superadmin')`, [U1]))), 'no puede hacerse administrador');
  ok((await q(`select count(*)::int n from public.site_settings`)).rows[0].n === 1, 'solo ve la configuración publicada');
  ok(!!(await err(() => q(`select public.log_admin_action('x','{}')`))), 'no puede escribir en el registro');
});

await q(`insert into public.admins values ($1,'superadmin')`, [U2]);
await as(U2, async () => {
  ok((await q(`select public.has_admin_permission('plans') r`)).rows[0].r === true, 'el superadministrador tiene permiso de planes');
  const upd = await q(`update public.plans set description='Prueba' where id='free'`);
  ok(upd.affectedRows === 1, 'el superadministrador puede editar planes');
  ok(!(await err(() => q(`select public.log_admin_action('Plan modificado','{"plan":"free"}')`))), 'el administrador registra su acción');
  ok((await q(`select count(*)::int n from public.audit_log`)).rows[0].n === 1, 'el registro guarda la acción');
  ok((await q(`select count(*)::int n from public.site_settings`)).rows[0].n === 2, 'el administrador ve borrador y publicado');
});

await as(U1, async () => {
  const r = await q(`update public.plans set description='Hackeado' where id='free'`);
  ok(r.affectedRows === 0, 'un usuario normal no modifica planes');
});
await q(`update public.profiles set status='suspended' where id=$1`, [U1]);
await as(U1, async () => {
  const s = (await q(`select public.consume_usage('pdf', 1) r`)).rows[0].r;
  ok(s.ok === false, 'una cuenta suspendida no puede usar nada');
});

// ---- Fase 2: bingos y canciones ----
const U3 = '33333333-3333-3333-3333-333333333333', U4 = '44444444-4444-4444-4444-444444444444';
await q(`insert into auth.users values ($1,'c@x.es','{}'),($2,'d@x.es','{}')`, [U3, U4]);
let firstBingo, mySong;
await as(U3, async () => {
  for (let i = 1; i <= 5; i++) {
    const r = await q(`insert into public.bingos (name) values ($1) returning id`, [`Bingo ${i}`]);
    if (i === 1) firstBingo = r.rows[0].id;
  }
  ok((await q(`select count(*)::int n from public.bingos`)).rows[0].n === 5, 'crea 5 bingos (su límite)');
  const e6 = await err(() => q(`insert into public.bingos (name) values ('Sexto')`));
  ok(e6 && e6.includes('limit:bingos_guardados'), 'el sexto bingo se bloquea en la base de datos');
  ok(!!(await err(() => q(`select public.duplicate_bingo($1)`, [firstBingo]))), 'duplicar también respeta el límite');
  mySong = (await q(`insert into public.songs (owner_id, title, artist) values (auth.uid(), 'Despacito', 'Luis Fonsi') returning id`)).rows[0].id;
  await q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [firstBingo, mySong]);
  const vals = Array.from({ length: 74 }, (_, i) => `(auth.uid(), 'Canción ${i}', 'Artista')`).join(',');
  const ids = (await q(`insert into public.songs (owner_id, title, artist) values ${vals} returning id`)).rows.map((r) => r.id);
  for (const id of ids) await q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [firstBingo, id]);
  ok((await q(`select count(*)::int n from public.bingo_songs where bingo_id=$1`, [firstBingo])).rows[0].n === 75, 'admite 75 canciones por bingo');
  const extra = (await q(`insert into public.songs (owner_id, title, artist) values (auth.uid(), 'La 76', 'X') returning id`)).rows[0].id;
  const e76 = await err(() => q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [firstBingo, extra]));
  ok(e76 && e76.includes('limit:canciones_bingo'), 'la canción 76 se bloquea');
  await q(`delete from public.bingos where name = 'Bingo 5'`);
  const copy = (await q(`select public.duplicate_bingo($1) id`, [firstBingo])).rows[0].id;
  ok((await q(`select count(*)::int n from public.bingo_songs where bingo_id=$1`, [copy])).rows[0].n === 75, 'duplicar copia todas las canciones');
});
await as(U4, async () => {
  ok((await q(`select count(*)::int n from public.bingos`)).rows[0].n === 0, 'otro usuario no ve bingos ajenos');
  ok((await q(`select count(*)::int n from public.songs`)).rows[0].n === 0, 'otro usuario no ve canciones ajenas');
  const mine = (await q(`insert into public.bingos (name) values ('Mío') returning id`)).rows[0].id;
  ok(!!(await err(() => q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [mine, mySong]))), 'no puede usar canciones de otro usuario');
  ok(!!(await err(() => q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [firstBingo, mySong]))), 'no puede tocar el bingo de otro');
  ok((await q(`update public.bingos set name='Hack' where id=$1`, [firstBingo])).affectedRows === 0, 'no puede renombrar bingos ajenos');
  ok(!!(await err(() => q(`insert into public.songs (owner_id, title) values (null, 'Al catálogo')`))), 'no puede escribir en el catálogo común');
});


// ---- Fase 3: cartones, plantillas ----
const U5 = '55555555-5555-5555-5555-555555555555';
await q(`insert into auth.users values ($1,'e@x.es','{}')`, [U5]);
await as(U5, async () => {
  const b = (await q(`insert into public.bingos (name, card_size) values ('Con cartones', '3x3') returning id`)).rows[0].id;
  const vals = Array.from({ length: 20 }, (_, i) => `(auth.uid(), 'Tema ${i}', 'Grupo')`).join(',');
  const ids = (await q(`insert into public.songs (owner_id, title, artist) values ${vals} returning id`)).rows.map((r) => r.id);
  for (const id of ids) await q(`insert into public.bingo_songs (bingo_id, song_id) values ($1, $2)`, [b, id]);
  const card = (n, off) => ({ number: n, song_ids: ids.slice(off, off + 9), fingerprint: `f${n}` });
  const batch = Array.from({ length: 60 }, (_, i) => card(i + 1, i % 11));
  ok(!(await err(() => q(`select public.save_card_batch($1, $2::jsonb)`, [b, JSON.stringify(batch)]))), 'guarda 60 cartones');
  ok((await q(`select count(*)::int n from public.cards where bingo_id=$1`, [b])).rows[0].n === 60, 'los 60 cartones están en la base de datos');
  const used = (await q(`select used from public.get_entitlement(auth.uid(), 'cartones_mes')`)).rows[0].used;
  ok(used === 60, 'se descuentan 60 cartones del mes');
  const e = await err(() => q(`select public.save_card_batch($1, $2::jsonb)`, [b, JSON.stringify(batch)]));
  ok(e && e.includes('limit:cartones_mes'), 'regenerar 60 más supera los 100 del mes y se bloquea');
  ok((await q(`select count(*)::int n from public.cards where bingo_id=$1`, [b])).rows[0].n === 60, 'si se bloquea, los cartones anteriores siguen intactos');
  const foreign = [{ number: 1, song_ids: [...ids.slice(0, 8), '00000000-0000-0000-0000-000000000000'], fingerprint: 'x' }];
  ok(!!(await err(() => q(`select public.save_card_batch($1, $2::jsonb)`, [b, JSON.stringify(foreign)]))), 'rechaza cartones con canciones que no son del bingo');
  const del = await err(() => q(`delete from public.bingo_songs where bingo_id=$1 and song_id=$2`, [b, ids[0]]));
  ok(del && del.includes('locked:cartones'), 'no se puede quitar una canción que está en los cartones');
  ok((await q(`select count(*)::int n from public.design_templates where owner_id is null`)).rows[0].n === 5, 've las 5 plantillas oficiales');
  const t = await err(() => q(`insert into public.design_templates (owner_id, name, design) values (auth.uid(), 'Mía', '{}')`));
  ok(t && t.includes('feature:personalizacion'), 'el plan gratuito no puede guardar plantillas propias');
  ok(!(await err(() => q(`delete from public.bingos where id=$1`, [b]))), 'borrar un bingo con cartones funciona');
  ok((await q(`select count(*)::int n from public.cards`)).rows[0].n === 0, 'y se borran sus cartones');
});
await as(U4, async () => {
  ok((await q(`select count(*)::int n from public.cards`)).rows[0].n === 0, 'otro usuario no ve cartones ajenos');
});

console.log(fails ? `${fails} fallos` : 'Todo correcto');
process.exit(fails ? 1 : 0);
