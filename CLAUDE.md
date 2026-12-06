@AGENTS.md

# Tarareo · reglas del proyecto

Plataforma SaaS de bingos musicales. Documento de plan: «Plan de desarrollo · Plataforma de bingos musicales» (Claude Docs).
Diseño de referencia: lienzo «Tarareo · Fase 0» (Claude Design).

## Fase actual
Mejora de rendimiento y animaciones. (Fases 1 a 5 terminadas; el MVP está completo.)
Orden siguiente: 7 · IA y más modalidades, 8 · Biblioteca y comunidad, 9 · Pruebas y lanzamiento y, al final, pagos con Stripe.
No adelantar trabajo de fases posteriores. Al cerrar una fase: qué se ha hecho, qué funciona, qué queda y qué depende de ello.

## Stack
- Next.js 16 (App Router, `src/`), TypeScript, Tailwind 4. Ojo: `proxy.ts` sustituye a `middleware.ts`; `params`, `searchParams` y `cookies()` son asíncronos.
- Supabase: Postgres con reglas por fila, Auth, Storage y Realtime. Migraciones en `supabase/migrations/`.
- Netlify para publicar. Stripe, en la última fase.

## Reglas
- Móvil primero: botones de al menos 44 px (`.tap`, `.btn-primary`), acciones principales abajo en móvil.
- Ningún color ni tipografía escritos a mano en componentes: usar las variables de marca (`bg-primary`, `bg-surface`, `text-muted`, `bg-meter`, `border-line`, `font-display`). Salen de `site_settings`.
- Seguridad en el servidor y en la base de datos. El navegador nunca decide permisos ni límites.
  - Límites: `get_entitlement()` para mostrar, `consume_usage()` para gastar (atómico).
  - Administración: `is_admin()` / `has_admin_permission()`; el layout de `/admin` responde 404 a quien no es administrador.
  - El usuario solo puede editar su `display_name`; plan, estado y rol los cambia un administrador.
- Nada simulado: lo que no existe se marca «próximamente». Los datos de ejemplo se rotulan como ejemplo.
- La música no se lee de la API de Spotify (su política prohíbe juegos). La música suena desde la app del organizador (enlaces por canción); no hay subida de MP3.
- Canciones: lista de texto «Artista – Título» (pegada o desde .txt/.csv) o importada de una lista pública de YouTube con la API oficial (`YOUTUBE_API_KEY`, solo en el servidor); siempre se revisa antes de añadir.
- Textos de la interfaz en español de España.

## Rendimiento y movimiento
- Datos públicos (marca, planes, precios) en caché con `unstable_cache` y etiquetas `site` y `plans`; el panel las renueva con `updateTag`.
- Sesión con `getUser()` (usa `getClaims()`, verificación local). Límites del usuario con `get_my_entitlements()` en una sola consulta.
- Enlaces internos con `<Link>`; botones de formulario con `<SubmitButton>` (estado «trabajando»); avisos con `<Notice>` (notificación flotante).
- Animaciones cortas en `globals.css` (`animate-in`, `pop`, `pulse`, `title-in`, `skeleton`, `lift`); todas se apagan con «reducir movimiento».

## Comprobaciones antes de subir
`npm run check` = lint + tests unitarios + tests de seguridad de la base de datos (PGlite) + build.
