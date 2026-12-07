# Radio EPIIS AI - Gemini

## Modelo

- Proveedor: Google
- Modelo: `gemini-3.5-flash-lite`
- API: Interactions API (`/v1beta/interactions`)
- Salida: JSON Schema
- Persistencia de interacciones: `store: false`

## Seguridad

La clave `GEMINI_API_KEY` se guarda solo en el `.env` de la EC2 y se pasa al servicio `app` mediante Docker Compose. No se incluye en el frontend, el ZIP ni Git. No registrar prompts, claves ni datos personales en logs.

## Endpoint

`POST /api/ia/recomendaciones`

Cuerpo:

```json
{
  "solicitud": "Prepara huaynos para la tarde y evita repetir artistas recientes",
  "genero": "Huayno",
  "evitar_recientes": true,
  "limite": 8
}
```

El endpoint requiere sesion de operador/admin. Consulta MySQL, crea hasta 20 candidatas, invoca Gemini, valida los IDs contra las candidatas y devuelve recomendaciones explicadas. El locutor aprueba manualmente la incorporacion a `/api/autodj/cola`.

## Comparacion

`src/lib/recommender.mjs` se conserva como prefiltrado determinista y linea base. No se presenta como modelo generativo. La seleccion final y la explicacion las produce Gemini 3.5 Flash-Lite.


## Validación en producción (7 de diciembre de 2026)

Se ejecutaron 20 solicitudes reales y secuenciales desde la EC2. Resultado del evaluador:

- 19 aprobadas y 1 fallida (95 % de cumplimiento operativo).
- 47,121 tokens de entrada y 9,154 de salida reportados.
- Latencia media: 1,688.219 ms; P95: 1,837.74 ms.
- Costo estimado reportado: USD 0.0370213 para 19 casos con costo disponible.

La línea base determinista aprobó 15/20 casos (75 %). Estos porcentajes describen los criterios automatizados del conjunto de prueba, no calidad semántica universal ni satisfacción de oyentes. El caso fallido se conserva en la evidencia.

## Seguridad y aprobación humana

El endpoint `/api/ia/recomendaciones` requiere sesión según el middleware. La clave Gemini permanece en el entorno del backend. Las recomendaciones se validan contra IDs candidatos de MySQL; el locutor conserva la aprobación manual antes de encolar. No se debe copiar una API key en documentación, incidencias, capturas o repositorios.
