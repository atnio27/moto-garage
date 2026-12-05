# Checklist técnica para paso a producción

Documento de control para el despliegue público del servicio en la Fase 6.

## Bloque A — Obligatorio antes de pasar a producción (Fase 6)
- [ ] Activar `COOKIE_SECURE=true` bajo HTTPS.
- [ ] Definir topología de dominios y política `SameSite` de cookies (mismo dominio raíz o reverse proxy para mantener `SameSite=Lax`, o `SameSite=None; Secure` si frontend y API operan en dominios distintos).
- [ ] Migrar el almacenamiento del rate limiter (`slowapi`) de memoria local a Redis y configurar la lectura real de IP de cliente detrás de reverse proxy (`X-Forwarded-For` únicamente desde proxies de confianza).
- [ ] Configurar cabeceras HTTPS en proxy o proveedor de hosting: `Strict-Transport-Security` (HSTS) y `Content-Security-Policy` (CSP) en el frontend.
- [ ] Implementar verificación de correo electrónico en el registro antes de abrir el servicio como SaaS público.

## Bloque B — Mejoras técnicas futuras (Backlog)
- [ ] Conservar la ruta de retorno (`returnTo`) para redirigir al usuario a la pantalla exacta que intentaba abrir tras iniciar sesión.
- [ ] Incluir cabecera `Retry-After` en respuestas `429`.
- [ ] Reutilizar una instancia compartida de `google.auth.transport.requests.Request()` en lugar de instanciarla en cada inicio de sesión con Google.
- [ ] Internacionalización (`i18n` en español e inglés) con `react-i18next`, códigos de error estables en API y campo `preferred_language` en `users`.
