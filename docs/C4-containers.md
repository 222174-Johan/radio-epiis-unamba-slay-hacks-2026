# C4 — Contenedores del sistema Radio EPIIS

```mermaid
flowchart TB
    U[Navegador: oyente o personal] -->|HTTPS 443| C
    subgraph EC2[Producción AWS EC2]
        subgraph Docker[Red interna Docker Compose]
            C[Caddy — TLS y proxy público] -->|HTTP interno| N[Nginx — proxy interno]
            N -->|HTTP / WebSocket| A[App — Astro y Node.js]
            A -->|Consultas SQL 3306| D[(MySQL 8.4)]
            C --> F[(Volumen Caddy — access log)]
        end
        F -->|Lectura en host| H[CloudWatch Agent]
    end
    A -->|HTTPS / Interactions API| G[Google Gemini 3.5 Flash-Lite]
    A -.->|Integración opcional| Z[AzuraCast / Jamendo]
    H -->|Logs mediante rol IAM| W[Amazon CloudWatch Logs]
    W --> M[Métricas, dashboard y alarma 5xx]
```

- App: interfaz, API REST, WebSocket, sesión, prefiltrado determinista y validación de recomendaciones. El recomendador es un módulo de la aplicación, no un contenedor independiente.
- MySQL: persistencia en `mysql_data`, sin puerto publicado.
- Caddy publica 80/443 y termina TLS. Nginx permanece interno.
- CloudWatch Agent se ejecuta en el host de EC2, no dentro de Docker.
- Gemini es un servicio externo. No modifica directamente la cola; el locutor aprueba cada acción.
