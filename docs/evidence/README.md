# Evidencias de la entrega

Los archivos completos se descargaron desde la EC2 y se conservaron fuera del repositorio para revisión previa a su difusión. Este índice identifica los originales mediante sus hashes; no sustituye los registros originales.

| Archivo original | SHA-256 |
| --- | --- |
| comparacion-gemini-20261207T001221Z.jsonl | 2a4a886dd90a8139a4db79dab530bf1da7780ddf8bb7e3a5861c51a08678e67a |
| gemini-verificacion-20261207T000852Z.log | daa2b0c6be6c31a5918fef472687ea38816baae08d4c50054ef06ec75359be9f |

## Resultados observados

- Gemini: 19/20 frente a 15/20 de la línea base; ver [metodología](../IA_VALIDACION.md).
- AWS: aplicación HTTPS, EC2, cuatro servicios Docker y MySQL conectado; ver [despliegue](../DEPLOYMENT_AWS.md).
- CloudWatch: agente activo, eventos HTTP 200 recuperados, métricas de solicitudes, 5xx y latencia, retención de siete días y alarma configurada (3 errores en 300 s). La alarma se observó en OK; no se probó una transición ALARM. El estado OK con datos faltantes no prueba disponibilidad total.

Los JSON de IAM y los registros originales no se incorporan automáticamente al repositorio público. Las capturas del dashboard y de la interfaz pueden añadirse después de ocultar datos personales, identificadores de cuenta y credenciales.

[Resumen JSON depurado y extraído del evaluador](gemini-summary.json).
