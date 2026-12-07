# C4 — Contexto del sistema Radio EPIIS

```mermaid
flowchart LR
    O[Oyente] -->|Escucha y pedidos por HTTPS| R[Radio EPIIS]
    L[Locutor / administrador] -->|Cabina, programación y aprobación de canciones| R
    R -->|Candidatas y metadatos musicales| G[Google Gemini API]
    R -.->|Catálogo externo, cuando se configura| J[Jamendo]
    R -.->|Automatización radial opcional| A[AzuraCast]
    R -->|Registros y métricas de tráfico| C[Amazon CloudWatch]
```

Radio EPIIS es el sistema de interés, desplegado en AWS EC2. El contexto muestra únicamente actores, el sistema y servicios externos. Los contenedores internos se describen en [C4-containers.md](C4-containers.md). La operación de AzuraCast y Jamendo depende de su configuración y no se da por verificada en la EC2.
