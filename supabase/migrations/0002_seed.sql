-- Tarareo · Fase 1 · Datos iniciales
-- Valores de partida editables más adelante desde el panel de administración.
-- Los límites del plan gratuito son provisionales: se confirmarán antes del lanzamiento.

insert into public.admin_roles (id, name, permissions, locked) values
  ('superadmin', 'Superadministrador',
     array['stats','identity','content','features','plans','users','users_pii','roles','audit','data'], true),
  ('marca',      'Editor de marca y contenidos', array['stats','identity','content'], false),
  ('comercial',  'Gestor comercial',             array['stats','features','plans'], false),
  ('soporte',    'Soporte',                      array['stats','users'], false),
  ('analista',   'Analista',                     array['stats','audit'], false);

insert into public.plans (id, name, description, is_default, sort_order) values
  ('free', 'Gratis', 'Crea, imprime y juega tus bingos musicales.', true, 1);

insert into public.features (key, name, kind, period, sort_order) values
  ('bingos_guardados',     'Bingos guardados',             'limit', 'none',  1),
  ('cartones_mes',         'Cartones generados al mes',    'limit', 'month', 2),
  ('canciones_bingo',      'Canciones por bingo',          'limit', 'none',  3),
  ('partidas_mes',         'Partidas en directo al mes',   'limit', 'month', 4),
  ('participantes',        'Participantes por partida',    'limit', 'none',  5),
  ('almacen_mp3_mb',       'Espacio para MP3 (MB)',        'limit', 'none',  6),
  ('pdf',                  'Descarga en PDF',              'bool',  'none',  7),
  ('personalizacion',      'Personalización avanzada',     'bool',  'none',  8),
  ('plantillas_premium',   'Plantillas premium',           'bool',  'none',  9),
  ('ia',                   'Generador con IA',             'bool',  'none', 10),
  ('estadisticas',         'Estadísticas',                 'bool',  'none', 11),
  ('eventos',              'Funciones para eventos',       'bool',  'none', 12);

insert into public.plan_entitlements (plan_id, feature_key, enabled, limit_value) values
  ('free', 'bingos_guardados',   true,  5),
  ('free', 'cartones_mes',       true,  100),
  ('free', 'canciones_bingo',    true,  75),
  ('free', 'partidas_mes',       true,  5),
  ('free', 'participantes',      true,  30),
  ('free', 'almacen_mp3_mb',     true,  50),
  ('free', 'pdf',                true,  null),
  ('free', 'personalizacion',    false, null),
  ('free', 'plantillas_premium', false, null),
  ('free', 'ia',                 false, null),
  ('free', 'estadisticas',       false, null),
  ('free', 'eventos',            false, null);

-- Identidad y textos públicos. Cuando exista el panel, se editan en el borrador y se publican.
with d as (select jsonb_build_object(
  'brand', jsonb_build_object(
    'name', 'Tarareo',
    'slogan', '¿La has tarareado? Márcala.',
    'colors', jsonb_build_object(
      'primary', '#FF6A3D', 'background', '#0E1116', 'surface', '#1A1E27',
      'meter', '#6B78FF', 'text', '#F4F5F8', 'muted', '#A3AAB8', 'border', '#2A2F3A')
  ),
  'home', jsonb_build_object(
    'heroTitle', 'Bingos musicales para cualquier fiesta',
    'heroText', 'Elige las canciones, genera cartones únicos y dirige la partida desde tu móvil. En papel o en la pantalla de cada invitado.',
    'cta', 'Crear mi bingo gratis'
  )
) as data)
insert into public.site_settings (id, data)
select v.id, d.data from d, (values ('draft'), ('published')) as v(id);

-- Para nombrar al primer superadministrador, registra tu cuenta en la web y luego ejecuta
-- en el editor SQL de Supabase (cambiando el correo):
--   insert into public.admins (user_id, role_id)
--   select id, 'superadmin' from auth.users where email = 'tu-correo@ejemplo.com';
