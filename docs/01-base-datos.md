# Esquema inicial de base de datos (Fase 1)

Este documento describe las tablas gestionadas mediante migraciones con Alembic sobre PostgreSQL.

## 1. Tabla `users`
Almacena las cuentas de usuario de la aplicación, compatibles con acceso por correo y contraseña, acceso con Google o ambos vinculados por el mismo correo verificado.

- `id` (`UUID`, clave primaria)
- `email` (`VARCHAR(320)`, único, indexado, normalizado en minúsculas y sin espacios)
- `hashed_password` (`VARCHAR(255)`, nullable para usuarios que solo entran con Google, cifrada con Argon2id)
- `google_id` (`VARCHAR(255)`, único, nullable, almacena el identificador `sub` inmutable de Google)
- `full_name` (`VARCHAR(120)`, obligatorio)
- `avatar_url` (`VARCHAR(500)`, nullable)
- `role` (`VARCHAR(20)`, por defecto `user`, valores permitidos `user` o `admin`)
- `is_active` (`BOOLEAN`, por defecto `true`)
- `created_at` (`TIMESTAMPTZ`)
- `updated_at` (`TIMESTAMPTZ`)

## 2. Tabla `refresh_tokens`
Registra las sesiones activas de larga duración sin almacenar nunca el token en texto plano.

- `id` (`UUID`, clave primaria)
- `user_id` (`UUID`, clave foránea a `users.id` con `ON DELETE CASCADE`)
- `token_hash` (`VARCHAR(64)`, único, indexado, resumen SHA-256 del token opaco entregado en cookie `HttpOnly`)
- `expires_at` (`TIMESTAMPTZ`, caducidad de 14 días por defecto)
- `revoked_at` (`TIMESTAMPTZ`, nullable; se rellena al rotar o cerrar sesión y permite detectar reutilización)
- `created_at` (`TIMESTAMPTZ`)

## 3. Tabla `motorcycles`
Almacena el garaje de motocicletas de cada usuario.

- `id` (`UUID`, clave primaria)
- `user_id` (`UUID`, clave foránea a `users.id` con `ON DELETE CASCADE`)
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

---

# Ampliación de base de datos (Fase 2A)

La migración `bf782715d85f` añade las tablas `maintenance_schedules` y `maintenance_logs` para gestionar planes de mantenimiento recurrentes, historial de intervenciones, adjuntos firmados de facturas y el motor determinista de alertas.

## 1. Nueva tabla `maintenance_schedules`

Almacena los intervalos recurrentes configurados por moto (kilómetros, horas de motor y/o meses).

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`, indexado)
- `category` (`VARCHAR(40)`, `CHECK` sobre `oil_change`, `oil_filter`, `air_filter`, `valve_clearance`, `chain_sprockets`, `tires`, `brakes`, `coolant`, `suspension`, `spark_plug`, `battery`, `itv`, `general_service`, `other`)
- `title` (`VARCHAR(120)`, obligatorio)
- `interval_km` (`INTEGER`, nullable, `CHECK (> 0)`)
- `interval_hours` (`NUMERIC(8,1)`, nullable, `CHECK (> 0)`)
- `interval_months` (`INTEGER`, nullable, `CHECK (> 0)`)
- Restricción `ck_maintenance_schedules_at_least_one_interval`: al menos uno de `interval_km`, `interval_hours` o `interval_months` debe ser `NOT NULL`.
- `warning_km` (`INTEGER`, por defecto `500`, `CHECK (>= 0)`)
- `warning_hours` (`NUMERIC(8,1)`, por defecto `5.0`, `CHECK (>= 0)`)
- `warning_days` (`INTEGER`, por defecto `30`, `CHECK (>= 0)`)
- `last_done_date` (`DATE`, nullable)
- `last_done_km` (`INTEGER`, nullable, `CHECK (>= 0)`)
- `last_done_hours` (`NUMERIC(8,1)`, nullable, `CHECK (>= 0)`)
- `is_active` (`BOOLEAN`, por defecto `true`)
- `notes` (`TEXT`, nullable)
- `created_at` / `updated_at` (`TIMESTAMPTZ`)

Índices:
- `ix_maintenance_schedules_moto_active` sobre `(motorcycle_id, is_active)`: acelera el cálculo de alertas activas por moto y a nivel de garaje.

## 2. Nueva tabla `maintenance_logs`

Registra el historial real de operaciones realizadas sobre cada moto, incluyendo coste exacto y metadatos de factura adjunta.

- `id` (`UUID`, clave primaria)
- `motorcycle_id` (`UUID`, FK a `motorcycles.id` con `ON DELETE CASCADE`, indexado)
- `schedule_id` (`UUID`, nullable, FK a `maintenance_schedules.id` con `ON DELETE SET NULL`, indexado)
- `category` (`VARCHAR(40)`, mismos 14 valores técnicos neutros con `CHECK`)
- `title` (`VARCHAR(120)`, obligatorio)
- `performed_at` (`DATE`, obligatorio)
- `odometer_km` (`INTEGER`, nullable, `CHECK (>= 0)`)
- `engine_hours` (`NUMERIC(8,1)`, nullable, `CHECK (>= 0)`)
- `cost` (`NUMERIC(10,2)`, nullable, `CHECK (>= 0)`)
- `performed_by` (`VARCHAR(20)`, por defecto `'diy'`, `CHECK IN ('diy', 'workshop')`)
- `workshop_name` (`VARCHAR(120)`, nullable)
- `parts_used` (`TEXT`, nullable)
- `notes` (`TEXT`, nullable)
- `receipt_storage_key` (`VARCHAR(255)`, nullable): clave UUID `.webp` o `.pdf` almacenada en `StorageBackend`.
- `receipt_mime_type` (`VARCHAR(64)`, nullable)
- `receipt_filename` (`VARCHAR(180)`, nullable)
- `receipt_size_bytes` (`INTEGER`, nullable, `CHECK (>= 0)`)
- `created_at` / `updated_at` (`TIMESTAMPTZ`)

Índices:
- `ix_maintenance_logs_moto_performed` sobre `(motorcycle_id, performed_at DESC)`: devuelve el historial ordenado cronológicamente sin reordenar en memoria.
