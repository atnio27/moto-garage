# Arquitectura inicial de Moto Garage (Fase 0)

Este documento describe como se comunican las tres piezas principales de la aplicacion.

## Piezas del sistema

1. **Frontend (`/frontend`)**
   Aplicacion web PWA construida con React, TypeScript y Tailwind CSS. En movil muestra una barra inferior fija con diseno de una columna; en ordenador oculta la barra inferior, muestra un menu lateral fijo y reparte el contenido en varias columnas.

2. **Backend (`/backend`)**
   API escrita en Python con FastAPI y SQLAlchemy asincrono. Valida las peticiones del frontend, consulta PostgreSQL y devuelve respuestas tipadas con Pydantic.

3. **PostgreSQL + pgvector (`docker-compose.yml`)**
   Base de datos relacional ejecutada en Docker con almacenamiento persistente y soporte vectorial para buscar fragmentos de manuales tecnicos en fases posteriores.

## Flujo de comprobacion en Fase 0

```text
Frontend (:5173)  -->  Backend (:8000/api/v1/health)  -->  PostgreSQL (:5432)
```

1. El frontend consulta `GET /api/v1/health` al cargar la pantalla.
2. El backend ejecuta `SELECT 1` y comprueba si la extension `vector` esta activa en PostgreSQL.
3. El backend devuelve un JSON con el estado de cada pieza y el frontend muestra los indicadores en pantalla.

## Variables de entorno
Las credenciales de base de datos y las URLs locales se leen desde `.env` (ignorado en Git) tomando como plantilla `.env.example`.

## Almacenamiento multimedia y render de estudio (Fase 1B)
- **Almacenamiento desacoplado (`backend/app/core/storage.py`):** Las fotos de referencia y los renders generados se guardan fuera de la base de datos bajo `StorageBackend` (`LocalStorageBackend` sobre `backend/uploads/`), convertidos a `.webp` sin metadatos EXIF ni GPS mediante `Pillow`.
- **URLs firmadas (`GET /api/v1/media/{asset_id}`):** Como el token JWT reside únicamente en memoria de React y las etiquetas `<img>` no envían cabeceras `Authorization`, el backend entrega URLs firmadas con HMAC-SHA256 y caducidad temporal (`MEDIA_URL_TTL_SECONDS`).
- **Pipeline asíncrono de render IA (`backend/app/services/moto_render_service.py`):** `POST /api/v1/motorcycles/{id}/render` comprueba propiedad, disponibilidad de `GEMINI_API_KEY`, caché por `input_fingerprint`, concurrencia y cuota diaria, encolando la generación en segundo plano con su propia sesión de base de datos mientras el frontend realiza sondeo automático cada 2,5 segundos hasta finalizar.
