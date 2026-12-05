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

---

# Ampliación de base de datos (Fase 1B)

La migración `8d883d32ffe9` amplía `motorcycles` y añade las tablas `motorcycle_assets` e `image_generation_jobs` para gestionar el garaje completo, las fotos reales de referencia y el pipeline asíncrono de renders de estudio con IA.

## 1. Ampliación de `motorcycles`

Columnas añadidas:
- `category` (`VARCHAR(24)`, NOT NULL, por defecto `'other'`): tipo de moto (`enduro`, `trail`, `naked`, `sport`, `scooter`, `custom`, `touring`, `other`).
- `nickname` (`VARCHAR(80)`, nullable): apodo opcional de la moto.
- `color_scheme` (`VARCHAR(120)`, nullable): descripción corta de colores y plásticos para orientar al render IA.
- `specs` (`JSONB`, NOT NULL, por defecto `'{}'::jsonb`): ficha técnica estructurada (`front_tire_bar`, `rear_tire_bar`, `gearing`, `oil_type`, `tire_model`, `suspension_notes`).
- `is_primary` (`BOOLEAN`, NOT NULL, por defecto `false`): marca la moto principal del usuario.

Restricciones `CHECK` añadidas:
- `ck_motorcycles_year`: `year BETWEEN 1950 AND 2030`
- `ck_motorcycles_displacement_cc`: `displacement_cc > 0`
- `ck_motorcycles_current_km`: `current_km >= 0`
- `ck_motorcycles_current_hours`: `current_hours >= 0`
- `ck_motorcycles_category`: `category IN ('enduro', 'trail', 'naked', 'sport', 'scooter', 'custom', 'touring', 'other')`

Índices añadidos:
- `ix_motorcycles_user_updated` sobre `(user_id, updated_at DESC)`: acelera el listado ordenado del garaje de un usuario sin ordenar en memoria.
- `uq_motorcycles_user_primary` único parcial sobre `(user_id) WHERE is_primary = true`: garantiza a nivel de motor de base de datos que cada usuario tenga como máximo una moto principal.

## 2. Nueva tabla `motorcycle_assets`

Registra tanto las fotos reales subidas por el usuario (`reference_photo`) como los renders de estudio generados (`ai_render`).

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`)
- `user_id` (`UUID`, FK a `users.id` con `ON DELETE CASCADE`)
- `kind` (`VARCHAR(24)`, `CHECK (kind IN ('reference_photo', 'ai_render'))`)
- `storage_key` (`VARCHAR(255)`, único `uq_motorcycle_assets_storage_key`): nombre UUID `.webp` en almacenamiento local desacoplado.
- `mime_type` (`VARCHAR(50)`)
- `byte_size` (`INTEGER`)
- `width` (`INTEGER`)
- `height` (`INTEGER`)
- `sha256_hash` (`VARCHAR(64)`): resumen del `.webp` final para detectar cambios en la huella de entrada.
- `is_active` (`BOOLEAN`, por defecto `false`): indica qué `ai_render` está visible como imagen de estudio principal.
- `created_at` (`TIMESTAMPTZ`)

Índices:
- `ix_motorcycle_assets_moto_kind_created` sobre `(motorcycle_id, kind, created_at DESC)`: permite recuperar las fotos de referencia o renders más recientes de una moto en una sola lectura ordenada.
- `ix_motorcycle_assets_user_id` sobre `(user_id)`: agiliza consultas y limpiezas por usuario.
- `uq_motorcycle_active_ai_render` único parcial sobre `(motorcycle_id) WHERE kind = 'ai_render' AND is_active = true`: impide que existan dos renders activos simultáneos para la misma moto.

## 3. Nueva tabla `image_generation_jobs`

Registra el ciclo de vida, caché por huella y cuota diaria de cada generación visual.

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`)
- `user_id` (`UUID`, FK a `users.id` con `ON DELETE CASCADE`)
- `status` (`VARCHAR(24)`, `CHECK (status IN ('queued', 'processing', 'completed', 'failed'))`)
- `input_fingerprint` (`VARCHAR(64)`): huella SHA-256 de marca, modelo, año, categoría, colores, hashes de fotos de referencia y versión de estilo.
- `model_used` (`VARCHAR(80)`)
- `style_version` (`VARCHAR(32)`)
- `output_asset_id` (`UUID`, nullable, FK a `motorcycle_assets.id` con `ON DELETE SET NULL`)
- `error_message` (`TEXT`, nullable)
- `duration_ms` (`INTEGER`, nullable)
- `created_at` (`TIMESTAMPTZ`)
- `completed_at` (`TIMESTAMPTZ`, nullable)

Índices:
- `ix_image_generation_jobs_moto_created` sobre `(motorcycle_id, created_at DESC)`: obtiene el estado del último trabajo de una moto al instante.
- `ix_image_generation_jobs_user_created` sobre `(user_id, created_at DESC)`: calcula la cuota diaria de las últimas 24 horas en milisegundos.
- `ix_image_generation_jobs_moto_fingerprint_status` sobre `(motorcycle_id, input_fingerprint, status)`: localiza renders completados reutilizables para la misma huella sin volver a consumir la API.
- `uq_image_generation_jobs_active_per_moto` único parcial sobre `(motorcycle_id) WHERE status IN ('queued', 'processing')`: evita condiciones de carrera si llegan dos peticiones simultáneas de generación para la misma moto.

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

---

# Ampliación de base de datos (Fase 1B)

La migración `8d883d32ffe9` amplía `motorcycles` y añade las tablas `motorcycle_assets` e `image_generation_jobs` para gestionar el garaje completo, las fotos reales de referencia y el pipeline asíncrono de renders de estudio con IA.

## 1. Ampliación de `motorcycles`

Columnas añadidas:
- `category` (`VARCHAR(24)`, NOT NULL, por defecto `'other'`): tipo de moto (`enduro`, `trail`, `naked`, `sport`, `scooter`, `custom`, `touring`, `other`).
- `nickname` (`VARCHAR(80)`, nullable): apodo opcional de la moto.
- `color_scheme` (`VARCHAR(120)`, nullable): descripción corta de colores y plásticos para orientar al render IA.
- `specs` (`JSONB`, NOT NULL, por defecto `'{}'::jsonb`): ficha técnica estructurada (`front_tire_bar`, `rear_tire_bar`, `gearing`, `oil_type`, `tire_model`, `suspension_notes`).
- `is_primary` (`BOOLEAN`, NOT NULL, por defecto `false`): marca la moto principal del usuario.

Restricciones `CHECK` añadidas:
- `ck_motorcycles_year`: `year BETWEEN 1950 AND 2030`
- `ck_motorcycles_displacement_cc`: `displacement_cc > 0`
- `ck_motorcycles_current_km`: `current_km >= 0`
- `ck_motorcycles_current_hours`: `current_hours >= 0`
- `ck_motorcycles_category`: `category IN ('enduro', 'trail', 'naked', 'sport', 'scooter', 'custom', 'touring', 'other')`

Índices añadidos:
- `ix_motorcycles_user_updated` sobre `(user_id, updated_at DESC)`: acelera el listado ordenado del garaje de un usuario sin ordenar en memoria.
- `uq_motorcycles_user_primary` único parcial sobre `(user_id) WHERE is_primary = true`: garantiza a nivel de motor de base de datos que cada usuario tenga como máximo una moto principal.

## 2. Nueva tabla `motorcycle_assets`

Registra tanto las fotos reales subidas por el usuario (`reference_photo`) como los renders de estudio generados (`ai_render`).

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`)
- `user_id` (`UUID`, FK a `users.id` con `ON DELETE CASCADE`)
- `kind` (`VARCHAR(24)`, `CHECK (kind IN ('reference_photo', 'ai_render'))`)
- `storage_key` (`VARCHAR(255)`, único `uq_motorcycle_assets_storage_key`): nombre UUID `.webp` en almacenamiento local desacoplado.
- `mime_type` (`VARCHAR(50)`)
- `byte_size` (`INTEGER`)
- `width` (`INTEGER`)
- `height` (`INTEGER`)
- `sha256_hash` (`VARCHAR(64)`): resumen del `.webp` final para detectar cambios en la huella de entrada.
- `is_active` (`BOOLEAN`, por defecto `false`): indica qué `ai_render` está visible como imagen de estudio principal.
- `created_at` (`TIMESTAMPTZ`)

Índices:
- `ix_motorcycle_assets_moto_kind_created` sobre `(motorcycle_id, kind, created_at DESC)`: permite recuperar las fotos de referencia o renders más recientes de una moto en una sola lectura ordenada.
- `ix_motorcycle_assets_user_id` sobre `(user_id)`: agiliza consultas y limpiezas por usuario.
- `uq_motorcycle_active_ai_render` único parcial sobre `(motorcycle_id) WHERE kind = 'ai_render' AND is_active = true`: impide que existan dos renders activos simultáneos para la misma moto.

## 3. Nueva tabla `image_generation_jobs`

Registra el ciclo de vida, caché por huella y cuota diaria de cada generación visual.

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`)
- `user_id` (`UUID`, FK a `users.id` con `ON DELETE CASCADE`)
- `status` (`VARCHAR(24)`, `CHECK (status IN ('queued', 'processing', 'completed', 'failed'))`)
- `input_fingerprint` (`VARCHAR(64)`): huella SHA-256 de marca, modelo, año, categoría, colores, hashes de fotos de referencia y versión de estilo.
- `model_used` (`VARCHAR(80)`)
- `style_version` (`VARCHAR(32)`)
- `output_asset_id` (`UUID`, nullable, FK a `motorcycle_assets.id` con `ON DELETE SET NULL`)
- `error_message` (`TEXT`, nullable)
- `duration_ms` (`INTEGER`, nullable)
- `created_at` (`TIMESTAMPTZ`)
- `completed_at` (`TIMESTAMPTZ`, nullable)

Índices:
- `ix_image_generation_jobs_moto_created` sobre `(motorcycle_id, created_at DESC)`: obtiene el estado del último trabajo de una moto al instante.
- `ix_image_generation_jobs_user_created` sobre `(user_id, created_at DESC)`: calcula la cuota diaria de las últimas 24 horas en milisegundos.
- `ix_image_generation_jobs_moto_fingerprint_status` sobre `(motorcycle_id, input_fingerprint, status)`: localiza renders completados reutilizables para la misma huella sin volver a consumir la API.
- `uq_image_generation_jobs_active_per_moto` único parcial sobre `(motorcycle_id) WHERE status IN ('queued', 'processing')`: evita condiciones de carrera si llegan dos peticiones simultáneas de generación para la misma moto.
