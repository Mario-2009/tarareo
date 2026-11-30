# Tarareo

Bingos musicales: crea, imprime y juega en directo desde el móvil.

## Puesta en marcha

1. **Base de datos.** En tu proyecto de Supabase abre *SQL Editor* y ejecuta, en orden, los archivos de `supabase/migrations/`.
2. **Variables.** Copia `.env.example` como `.env.local` y rellena la URL y la clave pública de Supabase. En Netlify, añade las mismas en *Site configuration → Environment variables*.
3. **Correo de confirmación.** En Supabase, *Authentication → URL Configuration*: pon la dirección de la web en *Site URL* y añade `https://TU-WEB/auth/callback` a *Redirect URLs*.
4. **Primer administrador.** Crea tu cuenta en la web y ejecuta en el editor SQL (con tu correo):
   ```sql
   insert into public.admins (user_id, role_id)
   select id, 'superadmin' from auth.users where email = 'tu-correo@ejemplo.com';
   ```

## Desarrollo

```bash
npm install
npm run dev        # http://localhost:3000
npm run check      # lint, tests, tests de seguridad de la base de datos y build
```

## Estado
Fase 1 (base) en curso. Ver `CLAUDE.md`.
