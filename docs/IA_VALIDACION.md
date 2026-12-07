# Validación de Radio EPIIS AI con Google Gemini

## Modelo evaluado

- Proveedor: Google.
- Modelo: `gemini-3.5-flash-lite`.
- API: Gemini Interactions API (`/v1beta/interactions`).
- Formato: salida estructurada mediante JSON Schema.
- Persistencia de interacciones solicitada: `store: false`.
- Ejecución: backend Node.js en la EC2; la clave se obtiene de `GEMINI_API_KEY`.

## Flujo evaluado

1. El backend consulta MySQL para obtener canciones activas, artista, género, duración, emisiones y pedidos agregados.
2. El recomendador determinista prepara hasta 20 candidatas. Esta fase es prefiltrado y línea base; no se presenta como IA generativa.
3. Gemini selecciona canciones y redacta motivos e introducción radial.
4. El backend valida IDs, unicidad y cantidad. Los IDs fuera de la lista candidata se descartan.
5. El locutor aprueba manualmente la incorporación a la cola del AutoDJ.

## Diseño de los 20 escenarios

La evaluación real se ejecutó con 20 solicitudes secuenciales contra Gemini y una comparación con la línea base determinista, usando la biblioteca de demostración de MySQL. Se distribuyeron cuatro casos por cada escenario:

1. Diversidad de artistas.
2. Baja rotación.
3. Prioridad de pedidos.
4. Secuencia musical.
5. Evitar artistas recientes.

Los géneros incluidos fueron Huayno, Cumbia, Criolla y Andina. El evaluador registró PASS/FAIL, latencia, cantidad de candidatas y recomendaciones, validez de IDs, duplicados, motivos, afinidades y tokens reportados.

## Resultados comparativos

Fecha del resumen: `2026-12-07T00:16:43.880Z` (UTC). Modelo: `gemini-3.5-flash-lite`.

| Métrica | Línea base sin IA | Gemini |
|---|---:|---:|
| Casos | 20 | 20 |
| Aprobados | 15 | 19 |
| Fallidos | 5 | 1 |
| Cumplimiento operativo | 75 % | 95 % |
| Casos discriminantes | 16 | 15 |
| Cumplimiento discriminante reportado | 68.75 % | 100 % |
| Latencia media | 1.209 ms | 1,688.219 ms |
| Latencia P95 | 1.604 ms | 1,837.74 ms |
| Promedio de artistas distintos | 7.25 | 7.6842 |
| Tokens de entrada | 0 | 47,121 |
| Tokens de salida | 0 | 9,154 |
| Costo API estimado reportado | USD 0 | USD 0.0370213 |

El costo fue calculado por el evaluador para 19 casos con costo disponible; un caso no tuvo costo disponible. No debe tratarse como factura ni como costo garantizado de futuras ejecuciones.

### Aprobaciones por escenario

| Escenario | Línea base | Gemini |
|---|---:|---:|
| Diversidad de artistas | 1/4 | 4/4 |
| Baja rotación | 4/4 | 4/4 |
| Prioridad de pedidos | 4/4 | 3/4 |
| Secuencia musical | 2/4 | 4/4 |
| Evitar artistas recientes | 4/4 | 4/4 |
| **Total** | **15/20** | **19/20** |

El caso 11 (género Criolla, intención de prioridad de pedidos) falló en Gemini y se conserva como resultado. No se afirma 20/20.

## Interpretación y límites

- El aumento de 75 % a 95 % equivale a 20 puntos porcentuales en el cumplimiento operativo definido por este evaluador.
- Los casos discriminantes tienen denominadores diferentes (16 para la línea base y 15 para Gemini); los porcentajes 68.75 % y 100 % no deben interpretarse como comparación con muestras idénticas.
- La latencia de Gemini es mayor que la del recomendador determinista; la generación externa agrega una espera de aproximadamente 1.69 segundos en promedio en esta corrida.
- El promedio de artistas distintos aumentó de 7.25 a aproximadamente 7.68.
- PASS/FAIL verifica restricciones automatizables del proyecto; no mide por sí solo calidad semántica, gusto musical ni satisfacción de oyentes.
- La biblioteca inicial contiene datos sintéticos de demostración; no representa audiencia real.
- La prueba no sustituye una evaluación humana con locutores ni una prueba prolongada en operación real.

## Privacidad

La solicitud a Google contiene metadatos musicales y contadores agregados; no se deben enviar nombres, teléfonos, identificadores ni mensajes de oyentes. `store: false` es un parámetro de la solicitud y no sustituye la revisión de las condiciones de tratamiento de datos del proveedor. En nivel gratuito, revisar las condiciones vigentes de Google antes de enviar información sensible.

## Evidencias

El JSONL completo fue generado en EC2:

`/home/ubuntu/radio-epiis-evidencias/comparacion-gemini-20261207T001221Z.jsonl`

Antes de incorporarlo al repositorio, descargarlo desde EC2 y revisar que no contenga claves, prompts sensibles ni datos personales. El resumen anterior reproduce los resultados compartidos en la salida de consola.
