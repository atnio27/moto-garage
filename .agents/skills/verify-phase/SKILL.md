---
name: verify-phase
description: >-
  Procedimiento estándar para verificar una fase o entrega de Moto Garage antes de darla por cerrada:
  comprobación de Alembic, smoke tests del backend con limpieza en base de datos, build del frontend
  y revisión de git status.
---

# Verificación de Fase (Moto Garage)

Usar `python .agents/hooks/run_compact.py -- <comando>` para cualquier comando con salida potencialmente larga.

## Pasos obligatorios

1. **Estado de base de datos y Alembic**
   - Comprobar que PostgreSQL en Docker está activo (`docker compose ps`).
   - Verificar que no hay divergencias de migraciones:
     `python .agents/hooks/run_compact.py -- backend/.venv/Scripts/alembic.exe -c backend/alembic.ini current`
     `python .agents/hooks/run_compact.py -- backend/.venv/Scripts/alembic.exe -c backend/alembic.ini heads`

2. **Smoke tests de backend con limpieza en DB**
   - Ejecutar los tests o comprobaciones de endpoints afectados contra el entorno local.
   - Todo dato temporal creado durante las pruebas (usuarios, motos, tokens o archivos en `backend/uploads/`) debe eliminarse al terminar para dejar la base de datos y el disco limpios.

3. **Build de frontend (TypeScript estricto + Vite)**
   - Ejecutar:
     `python .agents/hooks/run_compact.py -- npm --prefix frontend run build`
   - Confirmar código de salida `0` sin errores de `tsc` ni de Vite.

4. **Revisión final de Git y documentación**
   - Ejecutar `git status -s` y confirmar que `.env`, `MENTOR_LOCAL.md`, `.agents/tmp/` y archivos temporales no aparecen como rastreados ni sin ignorar.
   - Si la fase está completamente verificada, actualizar las casillas correspondientes en `PROYECTO.md`.
