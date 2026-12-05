---
name: tribunal-seguridad
description: >-
  Ejecuta una auditoría de seguridad, concurrencia y calidad en una sola pasada y en modo solo lectura
  mediante tres roles (Auditor de Seguridad, Cazador de Bugs/Concurrencia y Juez Estricto) sin lanzar
  subagentes paralelos. Usar cuando el usuario pida auditar cambios, revisar seguridad o pasar el tribunal.
---

# Tribunal de Seguridad y Calidad (1 pasada, solo lectura)

## Reglas de ejecución
- Modo estrictamente solo lectura: no modificar archivos ni ejecutar comandos destructivos.
- Prohibido lanzar subagentes paralelos; realizar todo el análisis en una única pasada acotada al diff o a los archivos indicados.
- Si se inspecciona un diff, usar `git diff --stat` primero y leer únicamente los archivos afectados o rangos concretos (excluyendo `frontend/package-lock.json`).

## Secuencia de 3 roles

### 1. Auditor de Seguridad
Revisar en el alcance seleccionado:
- Autenticación, cookies `HttpOnly`, rotación atómica de refresh tokens y ausencia de tokens en `localStorage`.
- Control de acceso anti-IDOR (`user_id == current_user.id`), validación de entrada Pydantic y prevención de path traversal o inyección SQL.
- Firma HMAC de media, verificación de Google OAuth en servidor y no exposición de secretos o trazas internas.

### 2. Cazador de Bugs y Concurrencia
Revisar en el alcance seleccionado:
- Condiciones de carrera en transacciones async, bloqueos del event loop sin `asyncio.to_thread` y fugas de sesión o recursos.
- Manejo de `IntegrityError` con rollback limpio, estados nulos/límite y errores temporales `429`/`5xx` en frontend.
- Regresiones de tipado estricto en TypeScript o incompatibilidades con migraciones de Alembic.

### 3. Juez Estricto
Emitir un veredicto final conciso en tabla:
- Clasificar cada hallazgo por severidad (`CRÍTICO`, `ALTO`, `MEDIO`, `BAJO`), archivo y líneas exactas, impacto real y corrección mínima recomendada.
- Descartar falsos positivos o sugerencias puramente estéticas sin impacto.
- Cerrar con veredicto único: `APROBADO`, `APROBADO CON OBSERVACIONES` o `BLOQUEADO`.
