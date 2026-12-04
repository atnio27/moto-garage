# Reglas tecnicas del proyecto Moto Garage

## Idioma y tono
- Documentacion e interfaz de usuario: siempre en espanol de Espana, claro y directo.
- Codigo (variables, funciones, clases, tablas, rutas de API y mensajes de commit): siempre en ingles tecnico estandar.
- Prohibido usar emojis en respuestas, codigo, comentarios o documentacion.

## Stack tecnico cerrado
No cambiar ni anadir librerias sin pedir permiso antes al usuario:
- Frontend: React + TypeScript estricto + Vite + Tailwind CSS + shadcn/ui + TanStack Query + `vite-plugin-pwa`. Diseno responsive real igual de comodo en ordenador y en movil: en movil (< md) barra de navegacion inferior fija y 1 columna; en ordenador (>= md) ocultar la barra inferior, mostrar barra lateral izquierda fija y aprovechar el ancho con cuadriculas de varias columnas.
- Backend: Python 3.12 + FastAPI + Pydantic v2 + SQLAlchemy (async) + Alembic + PydanticAI (en fases de IA).
- Base de datos: PostgreSQL con extension `pgvector` dentro de Docker Compose.
- Tiempo real: Server-Sent Events (SSE) en FastAPI para streaming de IA.

## Arquitectura y seguridad
- Monorepo limpio con `/frontend`, `/backend` y `/docs`.
- Nunca escribir contrasenias, tokens ni claves en el codigo fuente. Usar siempre `.env` (ignorado en `.gitignore`) y mantener actualizado `.env.example`.

## Estructura y estilo de codigo
- Frontend: componentes de React pequenos, tipados de forma estricta y con una unica responsabilidad.
- Backend: separar claramente `api` (routers), `schemas`, `models`, `services` y `core`.
- Prohibido usar separadores decorativos en comentarios (`# ====`, `// ----` o similares).
- Prohibido comentar codigo obvio o sintaxis basica; comentar unicamente reglas de negocio o decisiones tecnicas no evidentes.
- Textos de la interfaz naturales, directos y pensados para usuarios reales de motos, evitando frases genericas de plantilla.
- Mensajes de commit cortos, claros y naturales (en ingles tecnico sencillo, sin sonar robotico).

## Flujo obligatorio de trabajo
1. Leer siempre `GEMINI.md` y `PROYECTO.md` antes de empezar cualquier tarea.
2. Actualizar las casillas de `PROYECTO.md` al terminar cada tarea o fase verificada.
