# CVinfi · v1.0

Aplicación personal en español para preparar y registrar postulaciones. Puedes usar la versión privada de Cloudflare o abrir la aplicación local en el computador sin cuenta de Cloudflare ni clave de IA.

Al redactar con Groq, el perfil puede reunir dos funciones de un empleo relacionado con la oferta. Antes de aplicar, revisa la frase y su fuente. Puedes destacar solo el logro más pertinente, dejar los demás en sus empleos y comprobar las palabras clave en la vista previa.

Para destacar dos etapas, indica la empresa y elige dos empleos confirmados con cargos distintos, fechas separadas y logros con cifras. En la revisión, confirma el resumen, activa el traslado del logro principal y dirige el aporte a la empresa. Si hay otra etapa compatible, puedes sumar su logro. Revisa la vista previa y las palabras clave antes de aplicar. Las cifras se trasladan en el equipo y el perfil se conserva.

## Abrir la versión privada

Abre la dirección de tu instalación privada de CVinfi en el celular o en el computador. Pulsa **Cloudflare** e inicia sesión con la cuenta del correo autorizado. El perfil, los avisos y los CV guardados se comparten entre los dispositivos que inicien sesión con ese correo. Los datos de la instalación local siguen en el navegador donde los guardaste.

En **Generar CV**, pega la oferta y toca **Preparar con Astra**. Revisa las fichas, los datos que recibirá OpenAI y el costo de referencia. Autoriza Astra para redactar y, si quieres una revisión de IA, marca Sol. Después de aprobar el CV, puedes descargar PDF o Word. El modo local sigue disponible en la instalación del computador.

## Abrir en este equipo

En una copia nueva del repositorio, instala las dependencias con `pnpm install --frozen-lockfile`. La aplicación usa Node.js 24 y la versión de pnpm indicada en `package.json`.

Haz doble clic en **Abrir CVinfi.cmd**. Si ya está en marcha, abre [CVinfi](http://127.0.0.1:5173/). Mantén abierta la ventana del servidor mientras trabajas. Para detener un servidor iniciado en la consola, usa Ctrl+C.

Para probar el recorrido, abre **Ofertas de ejemplo**, elige **CRO Analyst** y pulsa **Continuar**. Si aún no tienes antecedentes, selecciona **Usar perfil de ejemplo**. Verás un CV ficticio editable con botones de descarga en PDF y Word. Los ejemplos quedan fuera de las estadísticas.

Para empezar con tus datos, abre **Mi perfil**, completa tu nombre y resumen y agrega antecedentes con el botón +. Marca la confirmación de veracidad e indica el tipo de práctica en las competencias. Luego abre **Generar CV**.

1. **Oferta.** Pega la descripción y pulsa **Continuar**. Puedes abrir las opciones para leer una captura, registrar un enlace o completar el cargo y la empresa. **Guardar oferta** la deja en Postulaciones para revisarla más adelante.
2. **Generación.** Elige **Crear borrador local**. Puedes volver a la oferta y retomar el último CV generado para ella. Si conectaste un proveedor, **Opciones con IA** permite iniciar la revisión antes de autorizar el envío.
3. **Revisión.** Comprueba el texto y usa **PDF** o **Word**. Si una edición requiere confirmación, revisa las alertas para habilitar las descargas. Las fuentes, la matriz y las palabras clave están en **Fuentes y revisión ATS**. El CV y las ediciones quedan guardados en **Postulaciones**. Ahí puedes cambiar el estado después de enviar el CV por tu cuenta y consultar **Estadísticas**.

## Cargar un CV actual o antiguo

1. En [Mi perfil](http://127.0.0.1:5173/#perfil), elige **Importar CV**. Abre un PDF, DOCX, TXT, PNG, JPG o WebP de hasta 8 MB o pega texto. El límite del PDF es 15 páginas. Los escaneos usan OCR local en español.
2. Comprueba el orden de las líneas y pulsa **Identificar antecedentes**. En documentos con columnas revisa especialmente las fechas y los cargos. Se admiten años y meses en formato AAAA o AAAA-MM. La lectura por reglas puede confundir secciones.
3. Revisa tus datos personales y cada ficha. Si ya tenías datos personales, se mantienen salvo que elijas cambiarlos. Los posibles duplicados se desmarcan. Puedes agregar fichas o completar estudios con **Agregar aprendizaje**. Indica qué aprendiste y si lo practicabas en clases, en un trabajo o si viste solo teoría.
4. Confirma los antecedentes correctos y la selección final antes de **Guardar en mi perfil**. Las fichas pendientes quedan fuera del CV. Las habilidades importadas requieren indicar el tipo de práctica antes de confirmarlas. El archivo no se guarda, pero la ficha conserva un fragmento del texto en su evidencia privada.
5. **Revisar sugerencias** aparece al detectar ciertos errores de una importación anterior. Compara cada cambio y marca únicamente los correctos. Puedes deshacer el último lote en la misma pantalla, antes de recargar, salir o modificar el perfil. **Comparar con ejemplos** calcula las dos matrices actuales sin guardar nuevos CV ni usar Groq. Los CV del historial mantienen su versión original.

## Importar la memoria de tus chats

1. En [Mi perfil](http://127.0.0.1:5173/#perfil) abre **Importar memoria** y pulsa **Copiar instrucciones**. También puedes abrir el [texto para el chat](src/memory/solicitud-cvinfi.txt) y consultar el [ejemplo ficticio](src/memory/memoria-ejemplo.json).
2. Pega las instrucciones en el chat donde trabajaste. Si el chat no tiene acceso a otros proyectos, repite el proceso en cada conversación o adjunta apuntes sin información sensible. Comprueba que el inventario cubra lo que esperabas. CVinfi no accede directamente a tu historial.
3. Selecciona el archivo JSON que te entregue el chat o pega el contenido y pulsa **Analizar memoria**. Cada archivo admite hasta 120 fichas y 1 MB. Ante un error, corrige la ficha indicada o pide al chat que ajuste el archivo usando el mensaje de error.
4. Revisa las competencias asociadas a cada proyecto, la práctica y las coincidencias con tu perfil. Abre **Revisar fuente y confirmar** para ajustar lo que corresponda. Si no estás seguro, deja la ficha pendiente o desmárcala para excluirla. Confirma la selección y pulsa **Guardar en mi perfil**.
5. Puedes complementar lo importado con la entrevista y comparar con los ejemplos. Solo los antecedentes confirmados aportan respaldo a los próximos CV. Las fuentes quedan en la evidencia privada y en el respaldo JSON del navegador.

El análisis usa reglas locales. No verifica que el chat haya citado correctamente una conversación. Las asociaciones se basan en el título escrito en el campo de contexto y no se actualizan automáticamente al renombrar una ficha. La importación no usa Groq. Una vez confirmadas, las fichas de memoria siguen las mismas reglas de redacción que los demás antecedentes.

## Revisar fichas pendientes por lotes

En **Mi perfil → Revisar pendientes**, filtra por grupo, busca por título, organización, herramientas o descripción y elige el estado. Verás diez fichas por página. Una ficha puede pertenecer a más de un filtro. Los filtros reflejan el inicio del lote y las alertas de cada ficha se recalculan al editar.

1. Lee el detalle y abre la fuente privada cuando corresponda. **Marcar sin alertas de esta página** solo marca las fichas visibles sin advertencias. La ausencia de alertas no prueba la veracidad.
2. En **Editar esta ficha** corrige los datos que reconozcas y define la práctica si falta. Una edición desmarca la ficha. Compara posibles duplicados y marca individualmente solo los que sean distintos. Los demás quedan pendientes, sin borrado ni fusión automática.
3. Puedes cambiar de página o filtro sin perder la selección. **Revisar selección** muestra también las fichas marcadas que ya no están visibles. Comprueba sus datos, confirma la veracidad y guarda. Solo se guardan las ediciones de las fichas seleccionadas.
4. **Deshacer último lote** está disponible mientras sigas en Mi perfil y no hayas modificado de nuevo el perfil ni recargado. Guarda un lote antes de salir. Para corregir datos ya confirmados revisa las alertas y **Revisar sugerencias** o edita la ficha.

El porcentaje de datos básicos no mide la revisión de las fichas. La selección de Astra propone hasta 12 fichas, prioriza coincidencias y diversidad de fuentes, y evita sugerir dos posibles duplicados. Usa **Explorar todas las fichas confirmadas** para cambiar la selección. Las coincidencias español-inglés ayudan a priorizar, pero no convierten una palabra ausente en coincidencia literal ATS.

## Entrevista guiada en Mi perfil

1. Abre [Mi perfil](http://127.0.0.1:5173/#perfil) y confirma al menos una experiencia laboral, formación, proyecto o logro. Puedes partir con un CV importado. El perfil de ejemplo de Generar CV se mantiene aparte.
2. Pulsa **Iniciar entrevista**. Las reglas locales priorizan logros y luego estudios. Si tienes un logro, explica tu aporte sin volver a copiar la cifra. En formación elige **Durante estudios** o **Solo teoría**. Para una aplicación laboral usa la ficha del trabajo correspondiente.
3. Escribe una frase como quieres que aparezca en el CV. **Revisar respuesta** muestra el texto y la fuente. Puedes editarlo antes de **Confirmar y agregar**. Omitir o cerrar descarta solo el borrador actual. Las preguntas omitidas vuelven en la próxima ronda.
4. Abre la ficha para revisar la pregunta y la respuesta. Hay una respuesta por ficha. Para reemplazarla, marca **Quitar la respuesta al guardar cambios**, guarda y vuelve a iniciar la entrevista.
5. Usa **Comparar con ejemplos** o genera un nuevo CV. La respuesta se incorpora al texto de la ficha confirmada. La pregunta y la referencia de origen quedan en el perfil local y en su respaldo JSON. Los CV anteriores no cambian.

La entrevista funciona sin IA ni solicitudes a Groq. Revisa cada frase antes de confirmarla. El control de duplicados compara texto y puede pasar por alto dos maneras de decir lo mismo.

## Instalación reproducible

Probado con Node 24.24.0, pnpm 11.25.0 y Chrome en Windows. Desde el directorio del proyecto ejecuta

```powershell
pnpm install --frozen-lockfile
pnpm dev
```

El acceso de Windows también busca Node y pnpm en el entorno instalado de Codex. Si no hay Chrome en la ruta estándar, instala Chromium para las pruebas con `pnpm exec playwright install chromium`. Consulta [TESTING.md](TESTING.md).

## Llevar un respaldo a otro navegador

1. En **Configuración → Datos locales** pulsa **Exportar datos**. Guarda el archivo JSON en un lugar de confianza. Contiene el perfil, las fuentes privadas, el borrador, el historial y el tema.
2. Abre CVinfi en el navegador de destino y elige **Restaurar respaldo**. Selecciona el JSON exportado y comprueba el nombre del perfil, las fichas, el borrador y los registros resumidos en la vista previa.
3. Si el navegador ya tiene datos, usa **Descargar respaldo actual** para conservar una copia antes de reemplazarlos. Marca la confirmación y pulsa **Restaurar datos**. Es una restauración completa y cada navegador conserva su propia copia.
4. Revisa **Mi perfil**, **Generar CV** y **Postulaciones**. Si la app informa que no puede abrir los datos del navegador, también puedes abrir **Restaurar respaldo** desde esa pantalla.

La revisión y el guardado del archivo ocurren en el navegador. Las claves y sesiones de los proveedores quedan fuera del respaldo.

## Privacidad y alcance

- Mantén el mismo navegador, perfil y dirección **127.0.0.1:5173**. Cambiar a localhost, otro puerto, modo incógnito u otro equipo crea otro espacio. El servidor escucha solo en este computador. El diseño móvil se puede probar reduciendo el ancho de la ventana.
- El almacenamiento local carece de cifrado adicional y puede borrarse al limpiar el navegador. No compartas el perfil del navegador. En Configuración puedes exportar, restaurar o eliminar los datos locales. Eliminar un antecedente conserva los CV históricos. Los archivos descargados se gestionan aparte.
- Las capturas se leen en el navegador. Revisa el texto reconocido. La lectura directa de enlaces solo intenta la API pública de jobs.lever.co y depende de los permisos del portal. El resto se registra como referencia con texto o captura.
- El modo local ordena antecedentes confirmados por palabras compartidas. Revisa siempre el resultado. La matriz y el control de cambios son locales. Tanto la redacción como la revisión semántica de los textos generados requieren autorización separada.

## Generar con Astra y revisar con Sol en Windows

1. Abre **Configurar Astra.cmd** en la carpeta CVinfi. Introduce una clave vigente de OpenAI únicamente en la consola de Windows. El asistente la cifra para tu usuario y permite reemplazar o eliminar la copia. Para revocarla, usa la cuenta del proveedor.
2. Abre **Abrir CVinfi.cmd**. En **Configuración**, escribe el código de Astra de ocho dígitos y pulsa **Conectar Astra**. El código vence en diez minutos y se usa una sola vez. El acceso se pierde al recargar o después de ocho horas. La conexión local no comprueba saldo ni consume tokens.
3. Ingresa el aviso, pulsa **Continuar** y abre **Opciones con IA → Preparar con Astra**. Revisa o cambia las fichas seleccionadas. Abre **Revisar lo que recibirá OpenAI** y elimina cualquier dato sensible del texto libre antes de autorizar.
4. Con Sol seleccionado, una autorización permite dos consultas pagadas consecutivas. Desmarca la revisión para usar solo Astra. Los importes previos son referencias, no topes. Cerrar una consulta iniciada no garantiza evitar el cobro. El botón **Crear borrador local sin IA** conserva el flujo local completo.
5. Compara el texto con las fuentes y activa solo las sugerencias que quieras usar. Puedes conservar el detalle original de cada ficha. Comprueba las palabras clave ATS, los números y el alcance de lo realizado. Confirma para guardar el CV y revisa las descargas. Tu perfil no cambia.
6. Si Sol falla, puedes aprobar Astra o autorizar otra revisión pagada. Si la sesión vence, vuelve a Configuración y solicita otro código. Si el proveedor no informa consumo verificable, consulta el panel de OpenAI antes de repetir.

Los campos de identidad, empresa de cada ficha, fechas, evidencias, respuestas de entrevista y logros independientes se conservan localmente. Se envían aviso, cargo, empresa de destino, títulos, detalles, tipo de práctica, nivel y herramientas de la selección. Sol recibe además los bloques redactados por Astra. Las cifras dentro de los detalles sí pueden enviarse. El filtrado de texto libre es parcial. Los datos se procesan en OpenAI con store desactivado. El historial local conserva las fuentes y el importe calculado de las respuestas con consumo disponible. El modo local sigue siendo el inicio sin costo.

## Conectar Groq con GPT-OSS 120B en Windows

1. Abre [Groq Console](https://console.groq.com/keys), inicia sesión y crea una clave exclusiva para CVinfi. Comprueba el plan gratuito y [tus límites](https://console.groq.com/settings/limits). No necesitas ingresar una tarjeta. Para minimizar la retención, consulta [los controles de datos de Groq](https://console.groq.com/docs/your-data) y considera activar Zero Data Retention antes de usar ofertas reales.
2. En el Explorador de Windows abre **Descargas → CVinfi → Configurar Groq.cmd**. Haz doble clic. Solo cuando aparezca el mensaje que pide la clave, pégala en la ventana de Windows y presiona Enter. Verás asteriscos. No la pegues en el chat, el editor de ofertas o el navegador de CVinfi. Copia otro texto y, si usas historial del portapapeles, elimina la entrada con Win + V.
3. El asistente muestra un código de 8 dígitos. Con la aplicación en marcha, entra a [Configuración](http://127.0.0.1:5173/#configuracion) en el navegador que usas para CVinfi. Si el sitio está detenido, ejecuta **Abrir CVinfi.cmd**. Escribe únicamente ese código en **Código temporal de CVinfi** y pulsa **Probar y conectar**.
4. Espera **Conexión verificada**. La prueba usa una solicitud de tu cuota y una oferta ficticia que exige Excel. Abre **Generar CV**, elige una oferta de ejemplo, pulsa **Continuar** y abre **Opciones con IA → Analizar con Groq**. Cada análisis consume otra solicitud. Se admite el perfil de ejemplo con Groq.
5. El código dura 10 minutos y se consume al validarlo, incluso si Groq falla después. Para otro intento, ejecuta **Configurar Groq.cmd** y elige **1**. Si la clave fue rechazada, elige **2** para reemplazarla. Si se agotó la cuota, espera a que se restablezca o sigue en modo local.

El acceso del navegador se pierde al recargar, volver al modo local o cerrar la pestaña. La sesión del servidor local dura como máximo ocho horas y se reemplaza con cada conexión correcta. Un reinicio del servidor también la invalida. La clave se cifra con DPAPI en `%LOCALAPPDATA%\CVinfi\groq.dpapi`. Los programas que se ejecuten con tu cuenta podrían descifrarla. Usa una cuenta de Windows de confianza.

**Borrado y seguridad.** Eliminar datos en el navegador no elimina la clave de Windows. La opción **3** del asistente elimina la copia local y el código temporal. Para invalidar la clave en el proveedor, revócala en Groq Console. Si se filtró, revócala de inmediato, crea otra y reemplázala con la opción 2.

Groq recibe la descripción con un filtro básico de contacto. Elimina cualquier dato sensible antes de enviarla. El análisis solo envía la oferta. Revisa las citas y prioridades. Puedes elegir **Crear borrador local** sin compartir antecedentes.

### Personalizar la redacción

1. Con Groq conectado, genera un CV y revisa el análisis. En **Personaliza tu CV con Groq** elige hasta tres fichas confirmadas de empleo, proyecto, competencia o formación. Solo se marca la primera si es un empleo. Puedes usar un perfil sin experiencia laboral. Las coincidencias con requisitos obligatorios aparecen primero.
2. **Autorizar y redactar** consume una solicitud adicional. Groq recibe el detalle, las herramientas, el tipo de ficha, la práctica cuando corresponde y el nombre de cada competencia elegida, con referencias temporales y palabras comunes con el aviso. El contacto, las empresas, las fechas, los logros, el resumen, las entrevistas y las evidencias quedan fuera como campos. Revisa el texto libre por si contiene datos sensibles.
3. Compara las propuestas con sus fuentes y marca las que quieras **Aplicar al CV**. Si hay un empleo pertinente entre las fichas combinadas, su función prioritaria guía el resumen. Los empleos admiten reformulaciones acotadas. En proyectos, estudios y competencias se conservan oraciones literales y el alcance de la práctica. Puedes revisar las fuentes en Postulaciones.
4. Las frases aprobadas sustituyen el resumen solo en ese CV. Si el resumen contiene cifras detectadas, se conserva después de las frases nuevas. Las fichas sin cambios siguen completas. La entrevista confirmada sigue visible en el CV y las descargas según la ficha original. Su pregunta y referencia quedan privadas.
5. Ante un error, usa **Crear borrador local**. El modo local ordena las secciones y sus fichas sin consumir cuota. Para probarlo sin conexión a Groq, usa un nombre ficticio y confirma las fichas del ejemplo de memoria en un perfil de prueba. Compara «Se requiere Excel para preparar paneles de ventas» con «Se requiere Google Tag Manager para revisar etiquetas». Revisa qué antecedente aparece primero en cada CV.

**Dos opciones locales de revisión**. Al aprobar un resumen basado en un empleo pertinente, puedes elegir **Mover este logro al resumen** si el campo de logro tiene una cifra, cabe en una línea de hasta 240 caracteres y no se detecta una repetición. Se mueve el texto íntegro desde la ficha de este CV. No se envía el logro a Groq. Si también aceptas el detalle de la misma ficha y una oración equivale al resumen, **Evitar repetir la función del resumen** muestra el texto que quedará en el empleo. Comprueba que se entienda qué hiciste en ese cargo antes de marcarla. Ambas opciones parten desactivadas. Tu perfil y los CV anteriores se mantienen.

El botón de acceso avanzado corresponde a servidores configurados por separado con `GROQ_API_KEY` y un secreto `CVINFI_TOKEN` independiente de al menos 32 caracteres. El asistente de Windows evita editar archivos de entorno.

**Personalizar el aporte.** Si Groq propone una frase que comienza con «Puedo aportar mi experiencia en» y hay una sola propuesta de resumen laboral y una empresa identificada, confirma el resumen y marca **Incluir mi cargo y dirigir el aporte a…**. Verifica la empresa, el cargo y la frase completa antes de aplicar. Si también mueves un logro, el resumen abre con el rol y su resultado. El cargo y la cifra se incorporan localmente.

**Palabras clave del CV · ATS** compara los requisitos de la matriz con el texto de la versión que estás preparando. También está disponible en el editor y el historial. Permite identificar expresiones ausentes, coincidencias sin fuente o con respaldo parcial. Comprueba el alcance de la experiencia antes de editar. La revisión no simula un ATS externo.

### Revisar compatibilidad y auditar el CV

- Abre **Matriz de compatibilidad** en el análisis o en el CV generado. Revisa el aviso, la fuente y las recomendaciones por criterio. Dentro de **Cómo se calcula y cómo ajustar los pesos** puedes cambiar la importancia de cada tipo de requisito para ese CV. El puntaje mide el respaldo documentado y no predice contratación ni garantiza resultados ATS.
- **Auditor del CV** compara las ediciones con el borrador inicial. Si hay cambios por revisar, restaura el bloque, corrige el texto o confirma que tienes respaldo antes de exportar. Cada edición invalida la confirmación.
- Si aceptaste propuestas de IA en un CV nuevo, abre **Revisar significado y ortografía con Groq**. Verás los textos iniciales y sus fuentes. **Autorizar revisión con Groq** consume una solicitud y envía solo esos bloques con referencias temporales. Cada resultado debe incorporar una cita de la fuente. Las ediciones manuales posteriores requieren revisión local. El modelo puede equivocarse.
- El historial conserva la matriz, sus fuentes, los pesos y la revisión de esa versión. Cambiar el perfil no actualiza CV anteriores. Para evaluar nuevos antecedentes usa **Usar oferta** y genera otro CV. Los registros previos a esta función conservan sus documentos originales.

Consulta [arquitectura](ARCHITECTURE.md), [alcance por módulo](REQUIREMENTS.md), [decisiones y cuotas](DECISIONS.md) y [siguientes etapas](ROADMAP.md).

## CV de una página con Astra

En la vista previa, **Ajustar a una página A4 y reducir repeticiones** viene activado. Puedes comparar con la versión completa sin gastar otra solicitud. Revisa las fuentes y las sugerencias de Sol antes de guardar. Si el contenido supera el espacio disponible, conserva la versión completa o reduce la selección. La maquetación en Word puede variar según la fuente y el programa.

## Selección y perfil profesional de Astra

La selección de hasta doce fichas prioriza funciones relacionadas con la oferta y mantiene la edición antes del envío. Revisa las propuestas de Sol y comprueba que los aportes futuros no se confundan con experiencia adquirida.

## Selección ampliada y revisión de conjunto

Revisa hasta 36 candidatas antes de autorizar el envío. Astra elige hasta 12 y redacta en una consulta. Sol recibe la selección y una reconstrucción del CV sin campos privados. Las propuestas se aprueban individualmente. Más candidatas pueden aumentar el consumo.

## Vista previa y alternativa de perfil

En la revisión de Astra, abre CV que vas a guardar. En A4 puedes elegir Moderno, Clásico o Editorial y ampliar la vista previa sin consumo. Regenerar solo el perfil hace una consulta de pago a Astra con el aviso y las fuentes elegidas. Revisa el costo por consulta y el acumulado. Marca Usar el perfil nuevo para sustituir el anterior antes de confirmar. Sol no revisa automáticamente la alternativa. El panel ATS distingue términos literales, expresiones relacionadas y ausencias.
