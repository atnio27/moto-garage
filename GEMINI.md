# Reglas técnicas del proyecto Moto Garage

## Idioma y tono
- Documentación e interfaz de usuario: siempre en español de España, claro, directo y en UTF-8 con ortografía completa (tildes y letra ñ).
- Código (variables, funciones, clases, tablas, rutas de API y mensajes de commit): inglés técnico estándar, claro y conciso.
- Prohibido usar emojis en respuestas, código, comentarios o documentación.

## Arquitectura y stack cerrado
No cambiar ni añadir librerías sin pedir permiso antes al usuario:
- Monorepo limpio con `/frontend`, `/backend` y `/docs`.
- Frontend: React + TypeScript estricto + Vite + Tailwind CSS + shadcn/ui + TanStack Query + `vite-plugin-pwa`.
- Backend: Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy (async) + Alembic + PydanticAI (en fases de IA) + SSE para streaming.
- Base de datos: PostgreSQL con extensión `pgvector` en Docker Compose.

## Comandos clave
- Base de datos: `docker compose up -d`
- Backend dev: `backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --reload`
- Migraciones: `backend/.venv/Scripts/alembic.exe -c backend/alembic.ini upgrade head`
- Build frontend: `npm --prefix frontend run build`
- Salidas verbosas (build, tests, migraciones, diffs largos): envolver con `python .agents/hooks/run_compact.py -- <comando>`.

## Seguridad base y estilo
- Nunca escribir contraseñas, tokens ni claves en el código fuente. Usar `.env` (ignorado en `.gitignore`) y mantener `.env.example` actualizado.
- Prohibido usar separadores decorativos en comentarios (`# ====`, `// ----` o similares).
- Comentar únicamente reglas de negocio o decisiones técnicas no evidentes; nunca sintaxis básica ni código obvio.
- Textos de la interfaz naturales y pensados para usuarios reales de motos, evitando frases genéricas de plantilla.

## Flujo obligatorio de trabajo
1. Leer siempre `GEMINI.md` y `PROYECTO.md` antes de empezar cualquier tarea.
2. Actualizar las casillas de `PROYECTO.md` al terminar cada tarea o fase verificada.
