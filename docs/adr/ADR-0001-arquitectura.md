# ADR-0001: Arquitectura de despliegue

- Estado: Aceptada
- Fecha: 2026-12-06

## Contexto

Radio EPIIS integra frontend Astro, backend Express/API, WebSocket y MySQL. La entrega necesita ser accesible públicamente y operar sin depender de la laptop del participante.

## Decisión

Desplegar en una EC2 independiente en AWS `us-east-2` mediante Docker Compose. Los servicios son aplicación Node/Astro, MySQL, Nginx interno y Caddy como terminación TLS/proxy inverso.

## Consecuencias

- La aplicación queda disponible de forma continua mientras EC2 esté activa.
- MySQL permanece en una red Docker privada con volumen persistente.
- Caddy administra el certificado HTTPS.
- EC2, EBS y transferencia de datos pueden generar cargos.
- La disponibilidad depende de una sola instancia; no se afirma alta disponibilidad multi-AZ.


## Implementación observada en producción (actualización 2026-12-07)

- Región: `us-east-2`.
- EC2: Ubuntu 24.04.5 LTS, `m7i-flex.large`.
- Docker Compose: servicios `app`, `db`, `web` y `caddy`.
- Dominio público: `radio-epiis-unamba.duckdns.org`.
- CloudWatch Agent se ejecuta en el host EC2 para enviar el log de acceso de Caddy.
