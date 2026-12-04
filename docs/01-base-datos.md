# Esquema inicial de base de datos (Fase 1)

Este documento describe las tres tablas iniciales gestionadas mediante migraciones con Alembic sobre PostgreSQL.

## 1. Tabla `users`
Almacena las cuentas de usuario de la aplicacion, compatibles con acceso por correo y contrasena, acceso con Google o ambos vinculados por el mismo correo verificado.

- `id` (`UUID`, clave primaria)
- `email` (`VARCHAR(320)`, unico, indexado, normalizado en minusculas y sin espacios)
- `hashed_password` (`VARCHAR(255)`, nullable para usuarios que solo entran con Google, cifrada con Argon2id)
- `google_id` (`VARCHAR(255)`, unico, nullable, almacena el identificador `sub` inmutable de Google)
- `full_name` (`VARCHAR(120)`, obligatorio)
- `avatar_url` (`VARCHAR(500)`, nullable)
- `role` (`VARCHAR(20)`, por defecto `user`, valores permitidos `user` o `admin`)
- `is_active` (`BOOLEAN`, por defecto `true`)
- `created_at` (`TIMESTAMPTZ`)
- `updated_at` (`TIMESTAMPTZ`)

## 2. Tabla `refresh_tokens`
Registra las sesiones activas de larga duracion sin almacenar nunca el token en texto plano.

- `id` (`UUID`, clave primaria)
- `user_id` (`UUID`, clave foranea a `users.id` con `ON DELETE CASCADE`)
- `token_hash` (`VARCHAR(64)`, unico, indexado, resumen SHA-256 del token opaco entregado en cookie `HttpOnly`)
- `expires_at` (`TIMESTAMPTZ`, caducidad de 14 dias por defecto)
- `revoked_at` (`TIMESTAMPTZ`, nullable; se rellena al rotar o cerrar sesion y permite detectar reutilizacion)
- `created_at` (`TIMESTAMPTZ`)

## 3. Tabla `motorcycles`
Queda preparada en base de datos para implementar su gestion completa en la Fase 1B.

- `id` (`UUID`, clave primaria)
- `user_id` (`UUID`, clave foranea a `users.id` con `ON DELETE CASCADE`)
- `brand` (`VARCHAR(80)`, obligatorio)
- `model` (`VARCHAR(120)`, obligatorio)
- `year` (`INTEGER`, obligatorio)
- `displacement_cc` (`INTEGER`, obligatorio)
- `license_plate` (`VARCHAR(20)`, nullable)
- `current_km` (`INTEGER`, por defecto `0`)
- `current_hours` (`DOUBLE PRECISION`, por defecto `0`)
- `tracking_mode` (`VARCHAR(10)`, por defecto `km`, valores permitidos `km`, `hours` o `both`)
- `image_url` (`VARCHAR(500)`, nullable)
- `setup_notes` (`TEXT`, nullable)
- `created_at` (`TIMESTAMPTZ`)
- `updated_at` (`TIMESTAMPTZ`)
