# ADR-0003: Integración de Google Gemini 3.5 Flash-Lite

- Estado: Aceptada con validación experimental.
- Fecha de decisión y validación: 2026-12-07.
- Responsable de la entrega SLAY HACKS: Jhosep Emilio Paniagua Ferrel.

## Contexto

Radio EPIIS necesita una capacidad generativa que ayude al locutor a preparar selecciones musicales contextualizadas. El modelo no debe inventar canciones ni operar directamente el AutoDJ. La biblioteca y el historial permanecen en MySQL.

## Decisión

Integrar Google Gemini API mediante Interactions API, usando `gemini-3.5-flash-lite`. La llamada se realiza exclusivamente desde el backend Node.js con `GEMINI_API_KEY` almacenada como secreto de entorno. La solicitud usa salida estructurada JSON Schema y `store: false`.

Antes de invocar el modelo, el backend consulta MySQL y construye una lista limitada de canciones candidatas. Gemini recibe metadatos musicales y contadores agregados, no datos personales de oyentes. El backend valida que cada ID devuelto pertenezca a las candidatas y que no haya duplicados. El locutor aprueba manualmente cada canción antes de encolarla.

## Alternativas consideradas

- OpenAI API: proveedor alternativo viable, no seleccionado para esta entrega.
- Anthropic Claude API: proveedor alternativo viable, no seleccionado para esta entrega.
- Recomendador determinista local: se conserva como prefiltrado, línea base y respaldo; no se presenta como modelo generativo.

## Validación experimental

El 2026-12-07 se ejecutaron 20 solicitudes reales secuenciales contra Gemini y se compararon con la línea base:

- Línea base: 15/20 aprobadas (75 %).
- Gemini: 19/20 aprobadas (95 %).
- Latencia media de Gemini: 1,688.219 ms; P95: 1,837.74 ms.
- Tokens reportados: 47,121 de entrada y 9,154 de salida.
- Costo API estimado reportado: USD 0.0370213 para 19 casos con costo disponible.
- Se conserva un caso fallido de Gemini (caso 11, Criolla / pedidos).

El resultado mide cumplimiento operativo de los criterios automatizados del conjunto de prueba, no calidad musical universal ni preferencia humana. Los datos de MySQL utilizados para la evaluación son sintéticos de demostración. Ver `docs/IA_VALIDACION.md`.

## Consecuencias

- La generación depende de conectividad y disponibilidad de Google Gemini API.
- La clave no se incluye en el frontend ni en el repositorio.
- El backend registra proveedor, modelo, latencia, cantidad de candidatas y tokens; no debe registrar la clave ni datos personales.
- Si Gemini falla, el locutor puede continuar usando el AutoDJ y las funciones convencionales; no se agregan canciones automáticamente.
- La generación añade latencia frente al recomendador determinista.
- La cuota y el costo dependen del nivel de facturación y de las tarifas vigentes del proveedor.
- El locutor conserva la decisión final sobre cada canción recomendada.
