# Recursos multimedia y datos

Los recursos multimedia de produccion se conservan
localmente y en AWS. Su incorporacion al repositorio
publico requiere verificar los derechos correspondientes.

Las pistas sinteticas pueden regenerarse con:

    python database/generar_audios.py

Requisitos: numpy, scipy y ffmpeg.

Los archivos SQL generados se excluyen del repositorio.
La inicializacion mediante Docker utiliza el esquema
y los scripts de generacion de datos.

No incluir credenciales ni exportaciones de produccion.
