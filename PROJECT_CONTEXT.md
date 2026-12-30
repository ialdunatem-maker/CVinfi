# Contexto del proyecto

## Versión privada en Cloudflare

La base D1 `cvinfi-privado` se creó dentro del plan gratuito y tiene aplicada la migración inicial. El cliente de la versión privada y el Worker guardan el estado por cuenta con control de versiones. Astra está habilitado como la acción para generar y Sol queda como revisión opcional. Se usa una clave de servidor y la persona autoriza el consumo en la interfaz antes de enviar cada solicitud o combinación de solicitudes.

La experiencia laboral del CV de Astra mantiene arriba las fichas que mejor respaldan el aviso. En caso de empate se usa la recencia. La redacción desarrolla más la experiencia principal y evita repetir sus funciones entre el perfil y otras secciones.

Los nuevos CV muestran los meses y años registrados sin completar fechas ausentes. La experiencia principal puede abrir con el logro más pertinente. Las fichas laborales admiten una redacción para el CV y conservan el logro original en un campo separado.

La versión privada está desplegada con Cloudflare Access en Zero Trust Free. La política permite solo el correo del dueño. Las solicitudes sin sesión a la aplicación, sus archivos y la API exigen autenticación. Se verificó el ingreso con la cuenta autorizada y la carga del espacio privado desde D1.

## Recuperación de respaldos

Configuración permite restaurar el perfil, borrador, historial y tema desde un respaldo JSON. El archivo se valida en el navegador y la vista previa muestra qué llegará al destino. Antes de aplicar un reemplazo, el diálogo ofrece descargar los datos actuales y exige confirmación. Desde la pantalla de error también se puede intentar recuperar un respaldo y descargar una copia de los datos dañados. La transferencia es manual y funciona sin credenciales.

## Navegación y recorrido del CV

El menú principal da acceso directo a Generar CV, Mi perfil y Postulaciones en teléfonos y computadores. Estadísticas se abre desde Postulaciones y Configuración desde el encabezado. Generar CV avanza por Oferta, Generación y Revisión. El borrador local es la acción principal con o sin proveedor conectado. La revisión muestra ambas descargas desde la misma pantalla y deja fuentes, ATS y auditoría en paneles secundarios. Las alertas que requieren confirmación bloquean ambas descargas.

La oferta y los CV guardados se recuperan del mismo almacenamiento local. Se puede retomar el último CV que coincide con la oferta sin generar otro registro. Las revisiones de Astra y Groq aún sin guardar se conservan en memoria al cerrar el diálogo o volver a la misma oferta dentro del recorrido. Al cambiar el aviso, salir del recorrido o recargar, el trabajo sin aprobar se descarta. Los cambios de navegación quedan registrados aquí y en el changelog compartido con Dirección.

El flujo con empleo prioritario admite una segunda función vinculada al aviso, con expresiones completas y conectores acotados. En las dos pruebas reales se destacó solo el logro del cargo más pertinente. El otro se conservó en su empleo. Los dos perfiles eligieron la misma apertura. La selección de un segundo logro permanece opcional.

El resumen admite una segunda etapa con autorización local y fuente guardada en secondStage. Solo se conectan empleos seleccionados con cronología clara. Si el empleo principal es anterior, abre su logro. Si es posterior, abre el aporte a la empresa. El panel compara los requisitos con el documento actual. Al repetir las dos ofertas ficticias con GPT-OSS 120B se mantuvo la cobertura literal. No se probaron sistemas ATS externos.

Mi perfil ahora admite archivos de memoria profesional preparados por un chat a partir de los materiales que tenga disponibles. Incluye instrucciones copiables, un ejemplo ficticio y revisión por ficha antes de agregar datos. Convive con la importación de CV y la entrevista guiada. La lectura y comparación son locales. No existe acceso automático a conversaciones ni entrenamiento de modelos.

CVinfi busca reducir el tiempo que toma adaptar un CV a una vacante en Chile. La meta de producto es completar el flujo en menos de 120 segundos, manteniendo la veracidad y el control de los antecedentes. La meta aún requiere medición con usuarios y vacantes reales.

Primera entrega de v1.0 iniciada el 18 de diciembre de 2026. La carpeta original estaba vacía. El proyecto es independiente de los experimentos 0.1 a 0.4. Los textos de STG y Kibernum son reconstrucciones sintéticas a partir del encargo. El perfil de ejemplo es ficticio y se crea en memoria, separado del perfil maestro.

Existe una aplicación local de uso individual con historial, editor y exportación. El asistente de Windows permite cifrar una clave y probar GPT-OSS 120B con una oferta ficticia. No hay sincronización, cuenta remota de CVinfi, repositorio remoto ni despliegue. La futura versión multiusuario requiere identidad autenticada antes de guardar datos en D1.

El borrador local prioriza secciones y fichas por coincidencias con la oferta. Tras el análisis opcional, se pueden autorizar hasta tres fichas confirmadas de trabajo, proyecto, competencia o formación en una sola solicitud de redacción. Las frases del resumen se aprueban individualmente y conservan el tipo de práctica y la fuente. La entrevista y la evidencia quedan fuera de ambas solicitudes de redacción y auditoría.

El 22 de diciembre de 2026 se compararon dos versiones del generador con Groq real, las mismas dos ofertas sintéticas y el mismo perfil ficticio. Inicialmente solo cambiaban los resúmenes. La actualización prioriza empleos relacionados con la oferta, admite equivalencias acotadas y permite mover un logro y omitir una oración repetida, previa aprobación. En ambas pruebas el resumen nuevo incluye una función laboral redactada por el modelo y un resultado confirmado trasladado en el equipo. Las cifras permanecieron fuera de las solicitudes. La versión breve puede dejar menos contexto en la ficha laboral. Conviene revisar ambas opciones antes de aplicar.

El 21 de diciembre de 2026 se repitió la prueba real con los mismos ejemplos. El flujo combinado de Groq y comprobaciones locales separó los tres requisitos obligatorios y el deseable de STG, además de los dos deseables de Kibernum. Se obtuvieron resúmenes distintos. En STG cambió el orden de las funciones y en Kibernum se mantuvo la descripción original. La verificación del significado sigue requiriendo revisión humana. Ver [resultados y alcance](TESTING.md).

La matriz local compara los requisitos con el perfil al generar el CV. Los pesos se pueden ajustar por registro. El auditor detecta alteraciones del borrador y permite solicitar un control semántico de las propuestas originales aceptadas. El 21 de diciembre de 2026, STG obtuvo 83/100 y Kibernum 50/100 con los pesos iniciales y el perfil ficticio. Groq revisó tres bloques de la ronda previa en dos consultas reales. El puntaje describe el respaldo disponible en estos ejemplos y no permite predecir contratación.

Mi perfil admite lectura local de documentos, revisión por ficha y aprendizajes asociados a estudios. La importación reconoce encabezados y fechas mediante reglas y no infiere habilidades a partir de una carrera. Las sugerencias para fichas existentes requieren aprobación. La comparación de ejemplos usa el perfil vigente sin generar registros nuevos. El historial mantiene las matrices al momento de generar cada CV.

La primera entrevista guiada de Mi perfil trabaja con experiencias laborales, formación, proyectos y logros confirmados. Prioriza cómo se consiguió un resultado y qué se aprendió. Guarda una respuesta revisada por ficha con su pregunta y procedencia. Las nuevas matrices y CV usan el texto confirmado. Las fichas pendientes quedan fuera de la entrevista. No utiliza Groq.

## Avance del 27 de diciembre de 2026

Generación opcional en Windows con Astra y revisión con Sol, selección local editable, fuentes por bloque, comparación de términos ATS y costo según consumo disponible. Se conserva Groq y el modo local. La integración usa un contrato por bloques distinto de los ensayos privados anteriores. Las pruebas de esta implementación utilizan perfiles ficticios y proveedores simulados. Pendiente validar el nuevo contrato con OpenAI real y revisar la calidad de los textos resultantes.

La revisión por lotes y la preselección ampliada están disponibles en Mi perfil y en Astra. Se probó el motor de redacción, revisión y exportación con la API real y datos profesionales desidentificados en una solicitud autorizada, sin guardar una postulación en el navegador. El análisis de palabras clave es local. La revisión automática todavía puede proponer repeticiones entre el resumen y los proyectos. El flujo completo de interfaz usa simulaciones en las pruebas automatizadas.

## Síntesis para Astra

La vista previa mide el contenido en el navegador, conserva los logros, diferencia el tipo de práctica y compara expresiones ATS. Los documentos previos mantienen su formato. La selección de cambios de Sol permanece vinculada a cada ficha incluso al restaurar otros textos.

## Selección y perfil profesional de Astra

La selección reserva espacio para hasta tres empleos pertinentes y favorece competencias aplicadas con respaldo concreto. El perfil propone dos frases para conectar la trayectoria con la vacante. Sol revisa su coherencia y mantiene la aprobación por bloque. La prueba real desidentificada usó el motor directamente con selección automática. Puede persistir solapamiento entre el resumen y un logro.

## Selección ampliada y revisión de conjunto

La prueba de cinco ofertas con el motor real completó diez consultas. La protección de términos recupera oraciones vinculadas al aviso. Puede quedar repetición en los perfiles y se pueden perder expresiones de fichas omitidas. La presentación final y los logros privados se verifican localmente.

## Vista previa y alternativa de perfil

Se cierra el bloque de IA con tres diseños editables en la revisión de Astra, vista A4, alternativa de perfil, cobertura ATS y consumo acumulado por CV. La prueba de perfil reutilizó el borrador autorizado anterior y sus fuentes. El flujo local y los documentos históricos conservan su funcionamiento.
