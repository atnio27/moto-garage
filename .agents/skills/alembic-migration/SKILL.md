---
name: alembic-migration
description: >-
  Guía segura para crear, revisar, aplicar y validar migraciones asíncronas de Alembic contra
  PostgreSQL en Docker en Moto Garage. Usar cuando se modifiquen modelos SQLAlchemy o el esquema de BD.
---

# Migraciones Seguras con Alembic (Async + PostgreSQL Docker)

## Pasos

1. **Verificar entorno previo**
   - Confirmar que el contenedor de PostgreSQL está levantado (`docker compose ps`).
   - Comprobar el estado actual de revisiones:
     `backend/.venv/Scripts/alembic.exe -c backend/alembic.ini current`
   - Confirmar que todos los nuevos modelos están importados en `backend/app/models/__init__.py` (o donde `env.py` exponga `Base.metadata`).

2. **Generar la migración**
   - Ejecutar con descripción corta en inglés técnico:
     `python .agents/hooks/run_compact.py -- backend/.venv/Scripts/alembic.exe -c backend/alembic.ini revision --autogenerate -m "<descripcion_corta>"`

3. **Revisar el archivo generado antes de aplicar**
   - Leer el archivo recién creado en `backend/alembic/versions/` y verificar:
     - Que no elimina tablas, columnas o índices por error.
     - Que tipos especiales (por ejemplo `pgvector`, índices únicos, `server_default` y `ondelete`) son exactos.
     - Que `downgrade()` revierte limpiamente `upgrade()`.

4. **Aplicar y validar**
   - Aplicar migración:
     `python .agents/hooks/run_compact.py -- backend/.venv/Scripts/alembic.exe -c backend/alembic.ini upgrade head`
   - Confirmar con `alembic current` que coincide con `alembic heads`.
   - En migraciones nuevas sin datos productivos, validar un ciclo `downgrade -1` y `upgrade head` para asegurar reversibilidad.
