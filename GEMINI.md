# Reglas técnicas del proyecto Moto Garage

## Idioma y tono
- Documentación e interfaz de usuario: siempre en español de España, claro y directo.
- Todos los textos de interfaz, documentación y mensajes al usuario en español deben escribirse en UTF-8 con ortografía completa (tildes y letra ñ).
- Código (variables, funciones, clases, tablas, rutas de API y mensajes de commit): siempre en inglés técnico estándar.
- Prohibido usar emojis en respuestas, código, comentarios o documentación.

## Stack técnico cerrado
No cambiar ni añadir librerías sin pedir permiso antes al usuario:
- Frontend: React + TypeScript estricto + Vite + Tailwind CSS + shadcn/ui + TanStack Query + `vite-plugin-pwa`. Diseño responsive real igual de cómodo en ordenador y en móvil: en móvil (< md) barra de navegación inferior fija y 1 columna; en ordenador (>= md) ocultar la barra inferior, mostrar barra lateral izquierda fija y aprovechar el ancho con cuadrículas de varias columnas.
- Backend: Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy (async) + Alembic + PydanticAI (en fases de IA).
- Base de datos: PostgreSQL con extensión `pgvector` dentro de Docker Compose.
- Tiempo real: Server-Sent Events (SSE) en FastAPI para streaming de IA.

## Arquitectura y seguridad
- Monorepo limpio con `/frontend`, `/backend` y `/docs`.
- Nunca escribir contraseñas, tokens ni claves en el código fuente. Usar siempre `.env` (ignorado en `.gitignore`) y mantener actualizado `.env.example`.

## Estructura y estilo de código
- Frontend: componentes de React pequeños, tipados de forma estricta y con una única responsabilidad.
- Backend: separar claramente `api` (routers), `schemas`, `models`, `services` y `core`.
- Prohibido usar separadores decorativos en comentarios (`# ====`, `// ----` o similares).
- Prohibido comentar código obvio o sintaxis básica; comentar únicamente reglas de negocio o decisiones técnicas no evidentes.
- Textos de la interfaz naturales, directos y pensados para usuarios reales de motos, evitando frases genéricas de plantilla.
- Mensajes de commit cortos, claros y naturales (en inglés técnico sencillo, sin sonar robótico).

## Flujo obligatorio de trabajo
1. Leer siempre `GEMINI.md` y `PROYECTO.md` antes de empezar cualquier tarea.
2. Actualizar las casillas de `PROYECTO.md` al terminar cada tarea o fase verificada.
