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
console.log(fails ? `${fails} fallos` : 'Todo correcto');
process.exit(fails ? 1 : 0);
