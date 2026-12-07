# DEVLOG — Radio EPIIS / SLAY HACKS 2026

**Participante declarado:** Jhosep Emilio Paniagua Ferrel (modalidad individual).

## Procedencia y alcance

El proyecto de partida es el trabajo académico Radio EPIIS del Grupo 1 (G1 NOOBMASTER), curso de Interacción Humano Computador de UNAMBA. El README original acredita a Jhosep Emilio Paniagua Ferrel y Jeancarlos David Barauna Lucana. Esta bitácora registra los hitos de la adaptación a SLAY HACKS, no atribuye todo el código previo al participante ni reconstruye un historial Git inexistente. Se utilizó asistencia de IA durante la preparación de código, scripts y documentación.

## 2026-12-06 (hora de Perú)

- Despliegue del sistema existente en EC2 (us-east-2), Ubuntu, Docker Compose, Astro/Node.js y MySQL 8.4. Se verificó `/api/salud` y la biblioteca inicial de 1,000 canciones de demostración.
- Dominio DuckDNS y TLS mediante Caddy; Nginx y MySQL quedaron en la red interna de Docker. Se conservó el volumen de MySQL.
- Integración de Google Gemini mediante Interactions API, con candidatas de MySQL, respuesta estructurada y aprobación del locutor antes de encolar. Tras problemas de disponibilidad con Hydrogen y Flash, se verificó `gemini-3.5-flash-lite`.
- Compilación V4.2: 20 pruebas del recomendador y 4 pruebas unitarias de integración, todas aprobadas. Se corrigió un error del resumen del evaluador. Se verificó una inferencia real y el rechazo HTTP 401 del endpoint de IA sin sesión.
- Evaluación comparativa de 20 casos: 15/20 sin IA y 19/20 con Gemini. Se conservó el caso fallido. Resumen generado el 7 de diciembre a las 00:16:43 UTC (6 de diciembre en Perú).
- CloudWatch Agent instalado con rol IAM de instancia. Se observaron solicitudes, errores 5xx y latencia, eventos HTTP 200, retención de 7 días y alarma 5xx configurada. No se indujo una transición ALARM.
- Exportación del código de producción, verificación SHA-256 y revisión preliminar de secretos y sesiones. Se consolidó la documentación para la publicación.

## Evidencias y limitaciones

- [Evaluación IA](IA_VALIDACION.md) y [ADR de modelo](adr/ADR-0003-modelo-ia.md).
- [Despliegue](DEPLOYMENT_AWS.md) y [ADR de seguridad y observabilidad](adr/ADR-0004-seguridad-observabilidad.md).
- [Índice de evidencias](evidence/README.md).
- Datos iniciales sintéticos; el 95 % mide criterios operativos, no preferencia humana.
- La alarma no detecta por sí sola la caída completa de la instancia; no se ha demostrado su transición ALARM.
- La revisión de secretos fue preliminar. La redistribución pública y la licencia del código preexistente requieren autorización; véase [atribuciones](LICENCIAS_Y_ATRIBUCIONES.md).
- Registrar en una entrada nueva, con la fecha real, la publicación y la entrega en Devpost una vez realizadas. No registrar hitos no ejecutados como completados.
