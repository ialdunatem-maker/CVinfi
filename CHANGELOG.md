# Cambios

## v1.0.0

Primera versión personal de CVinfi con generación mediante Astra, revisión opcional con Sol, historial y descarga en PDF y Word.

### Generación con Astra en CVinfi privado

- Las fechas de los nuevos CV muestran meses en español con la precisión guardada en el perfil. La experiencia principal abre con el logro pertinente y su ficha permite elegir una redacción para el CV.
- La experiencia se ordena por pertinencia para la vacante y por recencia en caso de empate. Astra desarrolla la experiencia más relevante y resume las secundarias.
- Preparar con Astra es la acción principal en la versión privada. El borrador sin IA se ofrece en la instalación del computador.
- En la nube, Sol parte desmarcado y la consulta sigue requiriendo revisión de los datos y autorización del costo.

## Base de la versión privada

- Despliegue de CVinfi en Cloudflare Workers con acceso exclusivo para el correo del dueño y vistas previas deshabilitadas.
- Creación de la base D1 de CVinfi y migración inicial aplicada en Cloudflare.
- Versión privada con autenticación de Cloudflare Access, recuperación del mismo perfil entre dispositivos y guardado con control de versiones.
- Servidor de Astra y Sol compatible con Workers, con el consumo desactivado por defecto.

## Restauración de respaldos locales

- Configuración recupera el perfil, el borrador, el historial y el tema desde un archivo JSON exportado por CVinfi. Antes de confirmar, muestra un resumen del respaldo y ofrece descargar los datos vigentes.
- Un respaldo inválido, un cambio durante la revisión o un fallo de escritura permiten reintentar sin reemplazar los datos de forma parcial.
- La pantalla de recuperación permite restaurar un respaldo y copiar los datos locales dañados antes del reemplazo.

## Recorrido de generación y descarga

- Navegación directa a Generar CV, Mi perfil y Postulaciones en móvil y escritorio. Estadísticas queda en Postulaciones y Configuración en el encabezado.
- Oferta, generación y revisión en pantallas consecutivas. El borrador local es la opción principal. Se puede volver a la oferta y retomar el CV guardado sin duplicarlo.
- PDF y Word al inicio de la revisión. Edición, fuentes, ATS, auditoría y vista previa del diseño A4 en la misma pantalla. Las alertas pendientes conservan el bloqueo de descarga.
- Acceso explícito a Astra, Sol y Groq. Las revisiones sin guardar se pueden retomar en la misma sesión del recorrido mientras se conserve la oferta.

## Revisión final del CV

- Vista previa ampliable, tres diseños A4 para PDF y Word, regeneración opcional del perfil, equivalencias ATS y desglose de consumo por consulta.

## Selección ampliada y revisión de conjunto

- Astra selecciona hasta 12 de 36 candidatas. Sol revisa la página desidentificada. El ajuste A4 recupera oraciones relevantes en vez de restaurar el párrafo completo.

## Selección de antecedentes y redacción del perfil

- Mayor prioridad para ejemplos laborales pertinentes, equivalencias de términos en inglés y español, empleos ordenados por fecha de inicio y detección local de Canva.
- Astra conecta una acción con una contribución futura al puesto. Sol revisa repeticiones entre frases.

## Astra y Sol · CV de una página

- Ajuste A4 en PDF y Word, control de repeticiones, fuentes y términos detectados. Se puede volver al formato completo antes de guardar.
- Las sugerencias de Sol mantienen su ficha al restaurar otro empleo. Se informa si se excluyen frases sin respaldo del perfil.

## 22 de diciembre de 2026 · Perfil respaldado por funciones

- GPT-OSS puede combinar dos funciones completas del mismo empleo pertinente y escoger el orden y la apertura. Se revisan las acciones por oración y se mantienen las cifras fuera del envío de redacción.
- La vista previa muestra el encabezado dirigido a la empresa y permite acortar una función repetida incluso cuando el detalle original no cambió.

## 22 de diciembre de 2026 · Trayectoria en dos etapas

- El resumen puede conectar dos cargos con aprobación independiente y conservar la fuente de cada logro. La apertura depende de qué etapa coincide con el aviso.
- La redacción de varios empleos con una función prioritaria usa una clave por ficha. Se conserva el formato anterior hacia el navegador.

## 22 de diciembre de 2026 · Aporte a la empresa y revisión de palabras clave

- Redacción orientada a la función prioritaria y opción local de presentar el cargo, el logro y el aporte a la empresa con vista previa. El resumen requiere aprobación.
- Revisión local de palabras clave en propuestas, editor e historial según los requisitos y fuentes de la matriz. Se volvió a comparar marketing y conversión con Groq real.

## 22 de diciembre de 2026 · Redacción y logros por oferta

- Priorización del empleo pertinente y selección de una función central para el resumen con fichas combinadas. Se acotan las reformulaciones de funciones y se exige un campo de detalle por referencia cuando hay un empleo principal en la selección mixta.
- Dos opciones locales, desmarcadas al inicio, permiten destacar un logro confirmado y quitar una función repetida. La auditoría considera la fuente completa, incluso cuando se divide entre el empleo y el resumen. Se simplifican las etiquetas de origen redundantes.
- Se repitió la evaluación con las mismas ofertas, las mismas fichas ficticias y GPT-OSS 120B real. Los resultados nuevos se descargaron con ambas opciones activadas.

## 22 de diciembre de 2026 · Evaluación de redacción con varias fuentes

- Se compararon dos borradores locales con resultados de GPT-OSS 120B en Groq y ediciones sugeridas. Se usaron ofertas sintéticas y un perfil ficticio. Las cifras de consumo, las comprobaciones de PDF y Word y las limitaciones de la muestra están en TESTING.md. La evaluación no modifica el generador.

## En desarrollo · Personalización por oferta

- El borrador local ordena secciones y antecedentes según la oferta. Da prioridad a los términos obligatorios y conserva los logros y competencias confirmados.
- La redacción opcional admite hasta tres fichas de empleo, proyecto, competencia o formación. Permite aprobar frases del resumen por separado, consultar su fuente en el historial y auditar lo aceptado con otra autorización.
- En proyectos, formación y competencias solo se admiten frases de la ficha original. Se mantiene el alcance de la práctica. Se probó el flujo ampliado con Groq simulado.

## En desarrollo · Importar memoria de chats

- Instrucciones copiables y archivo ficticio para preparar proyectos, experiencias, estudios, certificaciones y competencias. Se puede subir JSON o pegarlo en Mi perfil.
- Revisión local con fuentes, coincidencias, alcance de práctica y competencias asociadas por título. Los proyectos personales o académicos importados conservan su alcance en la entrevista, el CV y la matriz.

## En desarrollo · Entrevista guiada local

- Mi perfil ofrece una pregunta por ficha confirmada de trabajo, estudios, proyecto o logro. Permite omitir, revisar, corregir y confirmar cada respuesta. La siguiente ronda recupera las preguntas omitidas.
- Cada respuesta conserva su fuente y tipo de práctica. Se reutiliza en nuevos CV y matrices locales sin sobrescribir el texto importado ni enviarse a Groq.
- El editor permite quitar una respuesta y conserva el orden de las fichas al guardar. Los CV anteriores se mantienen intactos.

## En desarrollo · Perfil desde un CV

- Importación local con vista previa y confirmación individual. Lectura de PDF y escaneos, DOCX, TXT, imágenes y texto pegado. Conservación de años sin inventar meses.
- Revisión opcional de cargos, fechas, competencias y certificaciones. Aprendizajes relacionados con una carrera. Se distinguen práctica sin confirmar, teoría y experiencia profesional.
- Comparación local sin nuevos registros. Se consideran siglas y líneas partidas. Se advierte cuando queda un mes suelto junto a una fecha.

## 21 de diciembre de 2026 · Matriz y auditor del CV

- Se incorpora la matriz local con fuentes, cuatro estados de respaldo, pesos editables y cobertura por CV en el historial.
- Se detectan cambios en cifras, fechas, herramientas, términos y cobertura. Se puede restaurar cada bloque y se exige revisar los cambios antes de descargar.
- La revisión semántica opcional de las propuestas iniciales usa GPT-OSS 120B y exige una cita literal por fuente. Se probaron STG y Kibernum con datos ficticios.
- Se ajustó la carga de dependencias de Vite durante el desarrollo.

## En desarrollo · Redacción con fuentes y revisión individual

- Se recuperan requisitos explícitos omitidos y se agrupan las citas por prioridad. La prueba de conexión sigue exigiendo evidencia del modelo.
- Se incorpora la redacción opcional con GPT-OSS 120B, selección de hasta tres experiencias, vista de fuentes y confirmación individual del resumen y los cambios. El perfil maestro se conserva.
- Se verificaron las dos ofertas sintéticas con Groq real, el historial y las descargas. Vite prepara las dependencias de la interfaz, OCR y exportación al iniciar.

## En desarrollo · Conexión con GPT-OSS 120B

- Prueba real de Groq con las ofertas sintéticas de STG y Kibernum. Se documentó la omisión de requisitos en STG y se verificaron los cuatro archivos exportados. Se agregó una prueba sin red para conservar las fuentes y los logros con las palabras clave obtenidas.
- Asistente Configurar Groq.cmd con entrada oculta, cifrado por usuario de Windows y código temporal de un uso. Permite renovar códigos, sustituir la clave o quitarla del equipo.
- Prueba explícita de conexión en Configuración mediante una oferta ficticia. Se valida el identificador del modelo, JSON estructurado y una cita de respaldo antes de habilitar el análisis. Se informa de errores de autenticación y cuota.
- El análisis admite también el perfil de ejemplo y muestra palabras clave. Los datos personales y la creación del borrador permanecen en el dispositivo.
- Pruebas de integración simulada, cifrado local y navegación. El servidor reutiliza los recursos OCR si no han cambiado para evitar bloqueos de archivos en Windows.

## 1.0.0-alpha.1 · 18 de diciembre de 2026

- Proyecto independiente con React, TypeScript, Vite, Tailwind, Lucide y Worker de Cloudflare.
- Perfil maestro local, cuatro modos de entrada y ejemplos de STG y Kibernum con datos ficticios.
- Borradores locales editables con exportación PDF y Word, historial de postulaciones, estadísticas iniciales, tema claro y oscuro, exportación JSON y borrado.
- Contrato de análisis con Groq y validación de respuestas simuladas. Sin despliegue ni facturación.
- Pruebas de dominio, seguridad básica, navegación y OCR, más acceso para Windows.

## 2026-12-27 · Redacción y revisión en Windows

- Acceso independiente a Astra y Sol, autorización explícita y consumo informado.
- Selección por afinidad al cargo con proyectos, estudios y competencias. Control de cambios y fuentes antes de guardar.
- Comparación literal de términos ATS y advertencias ante pérdidas de términos. Se mantiene el flujo gratuito local.

## 2026-12-27 · Revisión por lotes y selección de antecedentes

- Revisar pendientes en grupos de diez, filtrar alertas, corregir en contexto y deshacer el último lote.
- Separar datos básicos de fichas confirmadas y advertir sobre posibles cargos, empresas y fechas mezclados.
- Mejorar la selección de Astra para avisos bilingües, actividades prácticas y fuentes diversas. Evitar proponer posibles duplicados juntos. Conservar los títulos junto al texto siguiente en Word.
