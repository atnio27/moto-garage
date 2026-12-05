---
trigger: glob
globs: "frontend/**, **/frontend/**"
description: "Reglas de componentes React, TypeScript estricto, diseño responsive, TanStack Query y manejo seguro de sesión."
---

# Reglas de Frontend (React + TypeScript + Vite)

## Estructura y tipado
- TypeScript estricto sin `any` injustificados ni supresiones `@ts-ignore`.
- Componentes pequeños, tipados de forma estricta y con una única responsabilidad.
- Textos de interfaz en español de España natural y directo para usuarios de motos, en UTF-8 con tildes y eñe, sin emojis.

## Diseño responsive real
- En móvil (`< md`): barra de navegación inferior fija y diseño a 1 columna cómodo para uso con una mano.
- En escritorio (`>= md`): ocultar la barra inferior, mostrar barra lateral izquierda fija y aprovechar el ancho con cuadrículas de varias columnas.

## Datos, errores y sesión
- Usar TanStack Query para caché, invalidación y estados de carga/error de peticiones al backend.
- Manejar de forma explícita errores temporales `429` y `5xx` (evitar bucles infinitos de reintento, mostrar mensajes claros y permitir reintentar al usuario).
- Prohibido guardar access tokens, refresh tokens o credenciales en `localStorage` o `sessionStorage`; el access token vive únicamente en memoria y la sesión persistente depende de la cookie `HttpOnly` gestionada por el backend.
