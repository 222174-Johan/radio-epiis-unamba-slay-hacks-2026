# ADR-0002: Persistencia y datos

- Estado: Aceptada
- Fecha: 2026-12-06

## Contexto

El sistema necesita catálogo musical, parrilla, pedidos, sesiones, estado del AutoDJ y registro de emisiones.

## Decisión

Usar MySQL 8.4 en un contenedor privado con volumen Docker `mysql_data`. La aplicación accede por la red interna usando variables de entorno. No publicar el puerto 3306 en la interfaz de red EC2.

## Consecuencias

- Los datos sobreviven a la recreación de contenedores mientras se conserve el volumen.
- Deben realizarse respaldos periódicos del volumen/base.
- La instalación de demostración genera datos sintéticos; no equivalen a audiencia real.
