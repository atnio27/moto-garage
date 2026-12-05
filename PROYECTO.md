# Moto Garage - Hoja de Ruta del Proyecto

## Objetivo del proyecto
Aplicacion web PWA Mobile-First orientada a inteligencia artificial para la gestion integral de motocicletas: garaje digital, alertas automaticas de mantenimiento, asistente mecanico basado en manuales PDF y comparador de recambios estilo Idealo, pensada como proyecto de portfolio profesional y futuro SaaS.

## Fases de desarrollo
- [x] Fase 0 - Cimientos y Entorno (monorepo, Git, Docker con PostgreSQL + pgvector, conexión entre frontend y backend)
- [x] Fase 1 - Modelo de datos, Auth y Garaje Base (usuarios, login, CRUD de motos con km/horas y script de datos de prueba)
  - [x] Fase 1A - Migraciones con Alembic y autenticación segura (Email/Contraseña + Google, JWT en memoria y Refresh Token rotativo HttpOnly)
  - [x] Fase 1B - CRUD del garaje de motos (km/horas) y script de datos de prueba
- [ ] Fase 2 - Mantenimientos, Alertas y Gastos (motor automático de avisos, dashboard móvil y exportación a PDF)
  - [x] Fase 2A - Historial de mantenimientos, plan de intervalos recurrentes, adjuntos firmados de facturas y motor determinista de alertas
  - [ ] Fase 2B - Libro de mantenimiento en PDF, ingesta inteligente de facturas "Moto recién comprada" y "Generar plan personalizado con IA según marca, modelo y año exacto" (con animación de carga, sustituyendo el plan base orientativo)
- [ ] Fase 3 - Asistente Mecánico IA + Manuales PDF (chat en tiempo real con PydanticAI, manuales privados con pgvector y búsqueda web)
- [ ] Fase 4 - Comparador de Recambios estilo Idealo y Tutoriales (referencias OEM, agente buscador de precios, histórico en base de datos, guías y botón "Buscar recambios al mejor precio" integrado en alertas próximas y vencidas)
- [ ] Fase 5 - Calidad, Tests y CI (tests automáticos y GitHub Actions)
- [ ] Fase 6 - Despliegue y Escaparate SaaS (subida a internet, botón de acceso demo, cuotas de IA, README profesional y completar Bloque A de `/docs/production-checklist.md`)

## Ideas Post-MVP (Futuro)
- [ ] **Fase 7 — Canal WhatsApp (Asistente y Recambios por chat/voz):** Integración oficial mediante WhatsApp Business Cloud API (webhooks en FastAPI + procesamiento en segundo plano) reutilizando los servicios de agentes de las Fases 3 y 4 (diseñados desacoplados del frontend). Permite vincular el teléfono con código temporal, pedir recambios baratos por texto o nota de voz desde el garaje y recibir precios y enlaces directos.
- [ ] **Flujo "Moto recién comprada" (Facturas + Hoja de mantenimiento -> Plan automático + Compra con referidos):** Botón dedicado para subir en bloque el manual en PDF, la ficha de mantenimiento y todas las facturas previas de una moto recién comprada. La IA (Fase 3) extrae automáticamente el historial, lo cruza con los km/horas actuales y genera el plan de mantenimiento con avisos predictivos proactivos (Fase 2), por ejemplo avisar a falta de 500 km para ir comprando aceite y filtro aprovechando un buen precio, y devuelve enlaces directos de compra en un clic con soporte para enlaces de afiliado o referidos (Fase 4).