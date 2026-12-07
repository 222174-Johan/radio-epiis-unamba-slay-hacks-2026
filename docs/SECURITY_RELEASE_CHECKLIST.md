# Lista de seguridad para publicación

## Controles observados

- `.env` y `.env.*` excluidos de Git; se permiten únicamente plantillas explícitas como `.env.example` si se crean y se revisan.
- Claves privadas (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.ppk`) excluidas.
- Clave Gemini configurada como `GEMINI_API_KEY` en el entorno del backend.
- Credenciales MySQL y AzuraCast obtenidas de configuración de entorno.
- Sesiones almacenadas en MySQL con tokens aleatorios de 32 bytes.
- Cookie `sid` configurada con `httpOnly`, `sameSite: lax`, `secure` según HTTPS y duración de siete días.
- Middleware de Astro valida la sesión y devuelve HTTP 401 para APIs privadas sin sesión.
- `/api/azuracast/dj` no está en la lista de rutas públicas y queda detrás del middleware de sesión.
- Respuestas JSON usan `Cache-Control: no-store`.
- CloudWatch Agent utiliza un rol IAM de instancia; no se documentan claves AWS estáticas.

## Riesgos y acciones posteriores

1. El puerto SSH 22 está abierto a `0.0.0.0/0` por decisión temporal del participante. Restringirlo a IP administrativa o adoptar Systems Manager después de la entrega.
2. El endpoint `/api/azuracast/dj` permite acceso a cualquier usuario autenticado según el middleware actual; revisar si debe exigir rol operador/administrador.
3. La alarma `RADIO-EPIIS-Errores-5xx` usa `TreatMissingData=notBreaching`; agregar una alarma independiente de falta de heartbeat/instancia si se requiere detectar caída total.
4. Revisar licencias y derechos de audio, traducciones, imágenes, voces y dependencias antes de redistribuir.
5. Descargar y revisar evidencias JSONL/logs antes de publicarlas; excluir datos personales, claves y prompts sensibles.

## Antes de `git push`

- [ ] Buscar archivos `.env`, `.pem`, `.key`, `.p12`, `.pfx` y credenciales.
- [ ] Ejecutar un escáner de secretos sobre todo el árbol.
- [ ] Revisar historial Git; un secreto eliminado del último commit puede seguir en el historial.
- [ ] Confirmar que no se incluyen dumps SQL de producción ni datos personales.
- [ ] Confirmar licencias y atribuciones de dependencias y recursos multimedia.
- [ ] Revisar `.gitignore` y `git status`.
- [ ] No añadir un archivo `LICENSE` hasta tener autorización de los titulares del código.
