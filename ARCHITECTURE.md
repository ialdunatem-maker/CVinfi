# Arquitectura

## Flujo actual

1. Vite sirve React y el Worker en el mismo origen. El plugin oficial ejecuta el Worker en workerd. La compilación separa dist/client y dist/cvinfi.
2. src/main.tsx gestiona navegación por fragmentos, selección de registros y persistencia. src/domain/model.ts comparte contratos Zod entre pantallas. La clave cvinfi.v1 de localStorage agrupa perfil, borrador, preferencias e historial. Se valida al abrir. La última escritura prevalece entre pestañas.
3. src/OfferForm.tsx recoge una oferta. src/domain/import.ts limita los enlaces importables y carga Tesseract bajo demanda. Vite copia los recursos españoles y el núcleo WASM desde las dependencias. El archivo de imagen no se guarda.
4. De forma opcional, POST /api/analyze envía exclusivamente el texto al Worker. Se comprueban origen, tipo, token personal, longitud, cuota y esquema. Se filtran patrones de correo, teléfono y URL. El modelo recibe instrucciones de sistema separadas, sin herramientas. La respuesta debe cumplir el esquema y contener citas de requisitos presentes en la oferta. Estas comprobaciones no garantizan exactitud semántica ni eliminan todo dato personal.
5. src/domain/resume.ts normaliza tildes y cuenta términos completos compartidos de tres o más caracteres. Prioriza los requisitos obligatorios explícitos, luego el total de coincidencias y finalmente el inicio reciente. Ordena cada grupo y adelanta los grupos con mejores coincidencias. Conserva el contenido original confirmado y excluye referencias privadas. Los bloques guardan un identificador de fuente o el campo personal de origen. Los requisitos del empleador nunca se copian como antecedentes.
6. Cada registro conserva el borrador inicial y su versión editable. src/domain/download.ts carga las bibliotecas de documentos solo al solicitar una descarga. Los cambios manuales requieren revisión humana.
7. Las métricas excluyen ejemplos. Postulado y etapas de respuesta cuentan como envíos. Entrevista, prueba, oferta, rechazo y contratación cuentan como respuesta. Solo una entrevista marcada explícitamente suma entrevista. Descartado preserva el envío previo. Volver a Guardada o CV generado revierte el envío.

Los fragmentos `#generar`, `#generar/preparar` y `#generar/revisar/<id>` abren las etapas del CV. El identificador apunta a un registro del navegador. El flujo y el historial comparten los controles de revisión y descarga de src/CvReview.tsx. El generador mantiene los diálogos sin aprobar en memoria dentro del recorrido para la misma oferta. La revisión guardada se recupera también después de recargar. El esquema Zod y la clave de almacenamiento se mantienen vigentes.

## Restauración de respaldos

src/domain/backup.ts usa el esquema vigente `dataSchema` para leer los JSON exportados por Configuración. Comprueba además la unicidad de las fichas y registros y la correspondencia entre cada sección editable y su fuente original. src/BackupRestore.tsx lee el archivo en el navegador y resume el contenido antes de confirmar. Los datos actuales se pueden descargar desde el diálogo, incluso si el almacenamiento está dañado y se necesita una copia sin procesar.

Al confirmar, src/main.tsx compara el estado y el valor local observados al elegir el archivo. Si cambiaron, solicita revisar el respaldo de nuevo. Intenta escribir el valor completo de `cvinfi.v1` antes de mostrar los datos restaurados. Si la escritura falla, conserva el estado visible. El efecto de persistencia evita volver a escribir una restauración o un cambio recibido de otra pestaña.

## Análisis y redacción

- La propiedad opcional targetCompany registra la personalización aceptada al generar. La función personalize arma el texto visible con el título local y, si se aprueba, el logro. hasClaim comprueba la presencia de la frase personalizada antes de revisar. La auditoría remota sigue recibiendo solo la propuesta sin personalizar con su fuente autorizada.
- src/domain/keywords.ts contrasta cada requisito de la matriz, excepto funciones, con términos completos del documento actual. Se omite el contacto. Se verifica la referencia de origen y se conserva la distinción entre respaldo total y parcial. El panel se recalcula al modificar el texto y no cambia la puntuación.

- src/domain/requirements.ts contrasta nombres y citas. Ante indicadores explícitos, recupera los términos de la frase original, conserva alternativas y corrige prioridades. Una cita reconstruida solo se puede sustituir si hay una coincidencia inequívoca en un requisito explícito. La prueba de conexión no usa esta recuperación.
- src/AIReview.tsx muestra las fichas confirmadas ordenadas por coincidencias de los campos compartibles con la oferta. POST /api/write exige autorización separada. El Worker y el puente de Windows usan los controles de sesión y cuota del análisis. Zod valida text y de una a tres entradas en jobs con ref temporal, detail y tools. El campo context identifica formación, proyecto con práctica o competencia con práctica y nombre. Si falta, se trata de un empleo. Solo se envían a Groq focus y jobs.
- src/domain/writing.ts valida en el servidor y en el navegador. Con solo empleos se conserva el esquema de resumen individual. Al incluir otro tipo de ficha, summary es una lista de una a tres propuestas con referencias distintas. En ambos casos experiences exige un detalle por ficha. Para empleos se comprueba el vocabulario. Para las demás fichas, el resumen debe citar una oración completa y el detalle conservar todas las oraciones. Estos controles tienen límites semánticos. Cada cambio requiere confirmación.
- src/domain/adapt.ts agrega el contexto a las frases de resumen y construye un bloque summaryPart por frase aprobada, con un solo encabezado. Conserva el resumen personal si detecta cifras. La propiedad source identifica la ficha y basis guarda el título local, detalle, herramientas y contexto para consultar en el historial. Esa copia se conserva al editar el perfil. PDF y Word incluyen el texto visible. Los registros antiguos siguen siendo válidos.
- Para una selección mixta con un empleo pertinente, writingContext calcula lead, topic y subject usando exclusivamente las funciones y herramientas autorizadas y los términos comunes. El Worker usa worker/lead.ts para exigir un campo por referencia en details. Traduce la respuesta a summary y experiences antes de validarla en ambos extremos. El resumen de este caso se contrasta además con una única oración del empleo principal.
- Las opciones locales de src/AIReview.tsx requieren aprobación. Al compactar se omite una oración cuyo tema normalizado coincide con el resumen de la misma ficha, solo si queda otra oración. El traslado de un logro copia el texto a localAchievement en la sección del resumen y lo quita de su ubicación anterior. El auditor revisa cobertura en todas las secciones de la misma fuente. La auditoría remota recibe proposal y su respaldo, nunca localAchievement ni el cuerpo del CV.

## Acceso local a GPT-OSS 120B

Configurar Groq.cmd abre scripts/windows.ts con Node 24. La entrada de PowerShell se enmascara y Windows cifra la clave. Los archivos locales groq.dpapi y acceso.json se guardan en %LOCALAPPDATA%\CVinfi fuera del proyecto. El segundo contiene un código aleatorio de un uso que deja de aceptarse después de diez minutos.

En desarrollo, scripts/local-groq.ts admite únicamente el origen http://127.0.0.1:5173 y peticiones locales POST JSON. Canjea el código en /api/groq/check, limita los intentos y usa el mismo controlador de análisis que el Worker. El proceso de Windows descifra la clave en memoria para cada petición autorizada. El servidor no la devuelve al cliente. La prueba admite únicamente un cuerpo vacío JSON y una oferta ficticia fija, valida el modelo y comprueba que el requisito Excel tenga cita de respaldo. Al pasar, el navegador recibe una credencial temporal en memoria. Un nuevo acceso la reemplaza. Caduca en el servidor a las ocho horas o al reiniciar el proceso. El servidor comprueba cambios en el archivo de la clave. Recargar o volver al modo local descarta la credencial del navegador.

El despliegue del Worker no incluye el asistente ni el código de Windows. La ruta avanzada usa secretos de servidor y un token privado independiente. Ambos caminos exigen una prueba antes de indicar conexión verificada. La prueba, el análisis, la redacción y la revisión semántica consumen cuota, sin reintentos automáticos.

## Límites y evolución

La instalación local persiste en el navegador. La versión privada usa el Worker, Cloudflare Access y la base D1 `cvinfi-privado`. El Worker verifica la firma, el emisor y la audiencia de la sesión de Access y comprueba el correo autorizado antes de servir la app o su API. El dueño de los registros se obtiene de esa sesión. Los documentos y el OCR se procesan en el dispositivo.

El espacio privado guarda perfil, borrador, historial y tema mediante `/api/workspace`. El cliente carga desde D1 al abrir la app, guarda los cambios y muestra un error si otro dispositivo actualizó la misma versión. D1 escribe la revisión y su contenido en un lote atómico. La migración `migrations/0001_workspace.sql` crea las tablas.

`wrangler.private.jsonc` habilita la dirección de producción protegida por Access y deja deshabilitadas las vistas previas. La compilación privada usa `VITE_CVINFI_CLOUD=1`. Los datos de Access se configuran en el servidor con `CVINFI_ACCESS_TEAM`, `CVINFI_ACCESS_AUD` y `CVINFI_OWNER_EMAIL`. Astra y Sol comparten el servidor de redacción existente. La versión privada permite generar con Astra si tiene el secreto de servidor `OPENAI_API_KEY` y `CVINFI_ASTRA_ENABLED=1`. El costo se autoriza en la interfaz y Sol se inicia desmarcado en la versión privada.

El repositorio incluye `wrangler.private.example.jsonc`. Cada instalación copia ese archivo a `wrangler.private.jsonc` y configura su cuenta y base D1. La plantilla mantiene apagadas las URL públicas del Worker y las consultas pagadas mientras se prepara el acceso privado.

## Matriz y auditoría

- src/domain/matrix.ts calcula una matriz con los antecedentes confirmados del perfil utilizado al generar. src/Compatibility.tsx permite revisar cada cita y ajustar los pesos. Se guardan los fragmentos de respaldo, el estado y los pesos en matrix. La cobertura se deriva de esa copia, incluso en el historial. La metodología se detalla en DECISIONS.md.
- src/domain/audit.ts examina cada edición frente a original, comprueba cifras, fechas, herramientas, términos nuevos, repeticiones y pérdida de cobertura. src/CvReview.tsx bloquea ambas descargas con alertas pendientes de confirmación. Editar o restaurar invalida reviewed. Las advertencias ortográficas simples son informativas.
- src/Auditor.tsx permite autorizar POST /api/audit con uno a seis bloques. Solo se envían propuestas iniciales de IA aceptadas con su fuente, contexto, herramientas y referencia temporal. Las ediciones manuales quedan fuera. El Worker comparte autenticación, control de origen y cuota con las otras rutas. src/domain/semantic.ts exige mediante Zod un resultado por bloque con una cita literal de su fuente. Se guarda en semantic. La respuesta no modifica el texto ni la puntuación.
- Los campos nuevos son opcionales para leer registros anteriores. Los documentos previos a esta entrega no disponen de matriz histórica ni de propuestas separadas para revisión semántica. Ninguna etiqueta, puntuación ni comentario del auditor se incluye en el PDF o Word.

## Importación del perfil

- src/domain/read-cv.ts usa PDF.js con worker local, OCR español para páginas sin texto suficiente y fflate para leer el XML de Word sin abrir enlaces. Solo se procesa texto. El archivo y el texto de revisión quedan en memoria durante la importación.
- src/domain/parse-cv.ts reconoce secciones, fechas y datos explícitos. src/ProfileImport.tsx presenta propuestas editables y excluye duplicados por grupo, título, organización y fechas. Se valida el resultado completo con Zod antes de guardar. Las fichas incluyen un fragmento privado de la fuente de hasta 600 caracteres.
- Los años incompletos se guardan con cuatro dígitos. «Por confirmar» distingue una competencia sin revisar de «Sin experiencia». Los aprendizajes guardan procedencia y nombre de la carrera, sin asumir nivel o práctica.
- src/domain/profile-review.ts propone correcciones locales para errores de separación y clasificación. src/ProfileReview.tsx permite aprobar correcciones individuales y deshacer inmediatamente el último lote en memoria. La comparación de ejemplos usa el perfil actual sin alterar ofertas ni historial.

## Memoria profesional de chats

- src/MemoryImport.tsx copia las instrucciones de src/memory/solicitud-cvinfi.txt y permite descargar el ejemplo. La entrada admite un archivo o texto JSON con versión numérica 1 y una lista de 1 a 120 antecedentes. El límite es 1 MB. src/domain/memory.ts valida con Zod esquemas estrictos por tipo antes de generar identificadores locales. Rechaza campos desconocidos, datos de control, errores de fechas y fichas sin fuente. El contenido se presenta como texto.
- src/MemoryReview.tsx detecta posibles duplicados por grupo y título normalizados con institución, contexto y fechas compatibles. Desmarca coincidencias y bloquea su incorporación mientras coincidan. No sustituye fichas ni datos personales. La selección final se invalida al editar. Las fichas parten pendientes y una modificación en la revisión requiere volver a confirmar la ficha.
- La fuente queda en evidence. Para competencias, organization guarda el contexto declarado y se compara con los títulos de proyectos, estudios y experiencias. La asociación es textual. Se marca una práctica profesional incompatible cuando los proyectos que coinciden con el contexto son todos personales o académicos. No se infieren habilidades de una herramienta o de un título.
- Los proyectos de memoria usan practice y exigen un alcance explícito antes de confirmar. Los proyectos previos con el valor inicial «Sin experiencia» mantienen su presentación. Los proyectos personales y académicos de la memoria aportan como máximo respaldo parcial. El JSON de memoria es distinto del respaldo completo del navegador.

## Entrevista guiada

- src/domain/interview.ts genera una pregunta por ficha elegible y valida el texto con Zod. Compara frases sin distinguir mayúsculas, tildes, espacios repetidos ni puntuación final básica. src/ProfileInterview.tsx mantiene la ronda, las omisiones y el borrador en memoria. Si cambia la ficha durante la revisión, se debe reabrir la entrevista.
- Solo confirmar incorpora el campo opcional `interview` a la ficha existente, sin migración. Conserva la fuente, la referencia visible de la ficha, la pregunta, el alcance de la práctica, el texto y la confirmación. Se puede quitar desde el editor al guardar cambios. El respaldo JSON incluye la respuesta junto a la ficha.
- src/domain/resume.ts incorpora la respuesta al bloque de la ficha y src/domain/matrix.ts usa el texto como cita con el mismo identificador. La práctica personal, de estudios y la teoría aportan a lo más respaldo parcial. Los campos originales `detail`, `tools` y `evidence` se mantienen separados. Ni la redacción opcional ni la auditoría semántica incluyen el campo de entrevista en sus solicitudes.

## OpenAI en Windows

Configurar Astra.cmd utiliza scripts/windows.ts con archivos DPAPI y código separados de Groq. scripts/local-groq.ts comprueba origen, sesión en memoria, versión del archivo y límite de cuatro consultas por minuto. Solo se habilita en el servidor local de Windows, sin cambios al Worker remoto. POST /api/astra/check abre la clave local. POST /api/astra/write y /api/astra/review usan la API Responses en un destino fijo, con store desactivado, límite de salida y sin reintentos.

src/domain/astra.ts ordena fichas imprimibles según requisitos citados, vocabulario ATS, coincidencias y temas del cargo. La persona autoriza hasta 36 candidatas. Astra devuelve selected con hasta 12 referencias únicas. reviewPage reconstruye las secciones con las fuentes autorizadas, sin encabezado personal, fechas, empleadores ni logros privados. El contrato de salida asocia cada frase y detalle a una sola referencia temporal. Se validan los esquemas en ambos extremos. El navegador recompone el encabezado, los datos de cada ficha y los logros. La propiedad opcional astra de Section conserva procedencia, costo calculado y si hubo revisión. Se admite el historial previo. La matriz sigue calculándose sobre el perfil completo. Las coincidencias literales adicionales del aviso no cambian su puntuación.

## Revisión por lotes

BatchReview mantiene un borrador en memoria y una selección por identificador. domain/batch.ts contrasta períodos, títulos, empresas y práctica con las fichas existentes. La confirmación con Zod conserva los identificadores y las fichas sin seleccionar. Si cambia el perfil en otra pestaña se impide guardar la selección obsoleta. ProfileReview comparte la reversión inmediata con las correcciones. No se cambia el formato de almacenamiento ni se envían consultas durante la revisión.

## Presentación de una página

El campo opcional astra.onePage en el primer bloque posterior al encabezado selecciona la exportación A4. compact trabaja sobre una copia de assemble. pageLayout comparte medidas y jerarquías entre la vista previa, el PDF y Word. La exportación vuelve a medir después de editar. El PDF usa Helvetica y Word usa Arial con texto editable. No se cargan fuentes remotas.

assemble conserva el orden de las candidatas de shortlist dentro de cada sección. La pertinencia se calcula antes de asignar las referencias temporales y se desempata con vigencia y fechas del perfil. Sol recibe el mismo orden de referencias sin recibir las fechas privadas. selected define qué referencias se incluyen y no altera su posición relativa.

El campo opcional `cvAchievement` permite presentar un logro confirmado con el texto elegido para el CV y conservar `achievements` en la ficha. La experiencia principal destaca un resultado respaldado por pertinencia. El texto de ambos campos se incorpora desde el navegador. El paquete de IA solo indica si hay un logro reservado. Las fechas se formatean al crear cada CV con la precisión ya guardada.

## Vista previa y alternativa de perfil

POST /api/astra/profile comparte sesión, límite y validación de fichas con la redacción. Acepta hasta doce referencias del borrador. El contrato de respuesta admite solo summary. Se reemplaza la sección tras la síntesis, sin recalcular los detalles. Los campos opcionales astra.design y astra.regenerated conservan el diseño y el estado de revisión de la alternativa. SVG y exportaciones usan las medidas de pageLayout.
