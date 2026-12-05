---
trigger: glob
globs: "backend/**, **/backend/**"
description: "Reglas de arquitectura, asincronía, Alembic y seguridad de datos para el backend FastAPI."
---

# Reglas de Backend (FastAPI + SQLAlchemy Async)

## Capas y responsabilidades
- Mantener separación estricta entre `api` (routers HTTP), `schemas` (Pydantic v2), `models` (ORM SQLAlchemy), `services` (reglas de negocio) y `core` (configuración, seguridad y utilidades transversales).
- Los routers no deben ejecutar lógica de negocio ni consultas complejas directamente; delegar en `services`.

## Asincronía y base de datos
- Usar siempre SQLAlchemy async (`AsyncSession`) y consultas explícitas con `select(...)`.
- Toda operación bloqueante de CPU o I/O (hashing Argon2id, lectura/escritura de archivos, procesado de imágenes, llamadas síncronas externas) debe ejecutarse con `asyncio.to_thread(...)` para no bloquear el event loop.
- No modificar el esquema manualmente en PostgreSQL; cualquier cambio de modelo debe pasar por migración de Alembic (`backend/alembic/`).

## Anti-IDOR e integridad
- Toda consulta o mutación sobre recursos privados (motos, mantenimientos, documentos, renders) debe filtrar siempre por `user_id == current_user.id` en la propia query; devolver `404` cuando el recurso no exista o no pertenezca al usuario.
- Capturar `sqlalchemy.exc.IntegrityError` en escrituras con restricciones únicas o claves foráneas, ejecutar `await db.rollback()` y responder con el código HTTP adecuado (`409` o `400`) sin filtrar detalles internos de SQL.
