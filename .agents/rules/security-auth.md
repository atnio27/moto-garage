---
trigger: glob
globs: "**/backend/app/api/auth.py, **/backend/app/api/deps.py, **/backend/app/api/media.py, **/backend/app/core/security.py, **/backend/app/core/media_signing.py, **/backend/app/models/refresh_token.py, **/backend/app/schemas/auth.py, **/backend/app/services/auth_service.py, **/backend/app/services/moto_render_service.py, **/frontend/src/context/AuthContext.tsx, **/frontend/src/lib/api.ts, **/frontend/src/components/GoogleAuthButton.tsx, **/frontend/src/components/RouteGuards.tsx"
description: "Invariantes críticas de autenticación, rotación de tokens, contraseñas, Google OAuth y URLs firmadas de media."
---

# Reglas de Seguridad, Autenticación y Media

## Cookies y rotación de sesión
- El refresh token se emite exclusivamente en cookie `HttpOnly`, con `SameSite` adecuado y `Secure` habilitado en producción; nunca exponerlo en cuerpos JSON ni leerlo desde JavaScript.
- El refresh debe rotar el token de forma atómica en base de datos (revocar el token anterior y emitir uno nuevo en la misma transacción) para evitar carreras y reutilización de tokens revocados.
- En el cliente (`AuthContext.tsx`, `api.ts`), el access token se mantiene solo en memoria y los refreshes concurrentes deben serializarse para no invalidar sesiones válidas.

## Contraseñas y Google OAuth
- Hashear contraseñas únicamente con Argon2id y verificarlas mediante `asyncio.to_thread` para no bloquear FastAPI.
- Los tokens de identidad de Google deben verificarse siempre en el servidor contra los certificados/audiencia oficial (`GOOGLE_CLIENT_ID`), nunca confiar en datos decodificados en el cliente.
- Las rutas protegidas en backend (`deps.py`) y frontend (`RouteGuards.tsx`) deben fallar cerradas ante tokens ausentes, expirados o malformados.

## Media privada y URLs firmadas
- Nunca servir `backend/uploads/` como carpeta estática pública sin autorización.
- Todo acceso a imágenes o archivos subidos debe validarse mediante URLs firmadas con HMAC (`media_signing.py`) con expiración acotada y verificación en tiempo constante (`hmac.compare_digest`), previniendo path traversal al resolver rutas locales.
