# Verificación

## v1.0.0

Pasaron 86 pruebas unitarias, la compilación y 21 pruebas de Chromium. Se revisó el contenido de la versión inicial para incluir código, documentación, migraciones y ejemplos sintéticos. La configuración de Cloudflare de cada instalación, las credenciales, los documentos y los archivos de salida quedan fuera del repositorio.

## Fechas y logros del CV

Pasaron 86 pruebas unitarias, la compilación privada y 21 pruebas de Chromium. Se comprobó la precisión del período, la detección de ediciones de mes, la reimportación de CV exportados y la prioridad del logro en la versión A4 sin enviar su texto al proveedor. El despliegue `6684535b` conserva Cloudflare Access. Se verificó la persistencia de los cambios aprobados en la ficha del dueño al recargar. No se hicieron consultas pagadas.

## Orden de experiencia en Astra

Pasaron 84 pruebas unitarias, la compilación privada y 21 pruebas de Chromium. El caso de regresión verifica que un empleo más pertinente aparezca antes de otros más recientes, que la fecha de término deshaga empates y que la revisión de Sol conserve el orden y las fuentes. El cambio se publicó en la versión `e5aebae2`. La prueba automatizada no hizo consultas pagadas.

## Astra habilitado en la versión privada

Pasaron `pnpm test` (83 pruebas), `pnpm build` para la versión privada y `pnpm e2e` (21 pruebas). En Chromium móvil se comprobó que **Preparar con Astra** es la acción principal, que no se ofrece el borrador local, que Sol está desmarcado y que abrir la revisión previa no hace consultas de IA. OpenAI devolvió HTTP 200 al consultar los metadatos de ambos modelos con la clave configurada. La versión `2fd4f037` quedó desplegada y Configuración mostró Astra y Sol disponibles con la sesión del dueño. La generación real con una oferta y el perfil del dueño queda para su autorización en la aplicación.

## Versión privada con D1

Pasaron `pnpm test` (83 pruebas), `pnpm build` para la versión privada y `pnpm e2e` (21 pruebas). Wrangler completó el empaquetado de Workers en modo de verificación. La migración inicial se aplicó en D1 real.

En local se verificaron la firma de Access con claves de prueba, la exclusión de correos no autorizados, el guardado con control de versiones y el modo sin consultas pagadas. La compilación privada se probó con un perfil ficticio en Chromium de escritorio y otra sesión con tamaño de celular. La segunda sesión abrió el mismo CV de la base local y descargó un PDF. Las solicitudes a proveedores de IA fueron cero.

Cloudflare sirvió la versión `3a2f17b5` al 100 % del tráfico. Sin sesión, la portada, el archivo JavaScript principal y `/api/workspace` redirigieron al sitio de autenticación del equipo. La URL de vista previa devolvió 404. Con la cuenta autorizada se abrió CVinfi y se comprobó el guardado real en D1 cambiando el tema, recargando y restaurando el tema original. La versión publicada indica que el borrador se guarda en el espacio privado. El consumo de Astra y Sol está desactivado. Queda por realizar la prueba desde un teléfono físico.

## Restauración de respaldos locales

Pasaron `pnpm test` (81 pruebas), `pnpm build` y `pnpm e2e` (21 pruebas). Vite avisó que el bloque JavaScript principal pesa cerca de 510 kB minificado.

Se exportó un perfil ficticio con borrador y CV editado, se restauró en un navegador móvil limpio y se verificó la igualdad de los datos después de recargar. Se comprobó que el CV histórico conserva sus bloques y su revisión. Los demás casos cubren archivos inválidos, Escape, cambios en otra pestaña durante la vista previa, una cuota de almacenamiento agotada simulada y la recuperación desde datos dañados. La copia temporal por Wi-Fi se probó en Chromium táctil a 390 px con el selector de archivos, la vista previa, la confirmación y la recarga. Esta etapa registró cero solicitudes a proveedores y costo cero.

## Recorrido de oferta, generación y revisión

Pasaron `pnpm test` (77 pruebas), `pnpm build` y `pnpm e2e` (18 pruebas). La compilación dejó un aviso de Vite por un bloque JavaScript de 504 kB.

En Chromium de escritorio se verificaron la edición persistente, el bloqueo por alertas y el contenido de los archivos PDF y DOCX descargados. En el recorrido móvil de 375 × 812 px se comprobaron el formulario, el foco por teclado, el cierre con Escape, el regreso a la oferta, la recuperación de la revisión después de recargar y ambas descargas. Se revisó el ancho a 320, 375, 812 y 1024 px.

Las pruebas usaron perfiles ficticios en contextos limpios. El recorrido local móvil registró cero solicitudes a proveedores. Con Groq conectado en simulación, crear el borrador local tampoco llamó al análisis. Astra y Sol se verificaron con respuestas simuladas, incluidos los tres diseños, la revisión retomada y la exportación. El gasto de esta etapa fue cero.

## Perfil combinado

Se aprobaron 57 pruebas unitarias, compilación y 14 pruebas de navegador. Se probaron acciones intercambiadas, métricas ajenas, niveles y herramientas sin fuente. Se repitieron las redacciones de Marketing y Conversión en Groq con openai/gpt-oss-120b y las mismas tres fichas ficticias por oferta de A, reutilizando los análisis. Hubo cuatro rondas de dos consultas al ajustar instrucciones y validación. Las dos respuestas de la última ronda se aceptaron. Se comprobó la igualdad de texto de cada par PDF y Word, las dos cifras sin duplicación y cinco coincidencias obligatorias. Excel conserva alcance académico. No se probó un ATS externo.

## Trayectoria en dos etapas

Se ejecutaron pnpm test (56), pnpm build y pnpm e2e (14). El 22 de diciembre de 2026 se hicieron cuatro consultas reales a GPT-OSS 120B con dos avisos ficticios y el perfil de ejemplo ampliado con memoria sintética. En Marketing se eligieron dos empleos y el taller. En Conversión se eligieron los dos empleos y el proyecto académico. La selección anterior tenía un empleo por aviso. Se reprodujeron las respuestas guardadas en Chromium aislado a 375 px, con aprobación de prueba, revisión de fuentes, desmarcado y descargas. Se exportaron las versiones de comparación con marca de ejemplo. Se contrastaron texto PDF y Word, cifras únicas, palabras clave y alcance académico. No se usó un ATS externo.

Desde la raíz con dependencias instaladas

```powershell
pnpm test
pnpm build
pnpm e2e
pnpm audit --prod
```

[Vitest](https://vitest.dev/guide/) ejecuta los archivos tests/*.test.ts. [Playwright](https://playwright.dev/docs/intro) abre Chrome o Chromium en contextos de prueba sin datos personales. Reutiliza el servidor en 127.0.0.1:5173 o inicia uno localmente. El directorio test-results queda fuera de Git.

## Cobertura

En la última verificación pasaron 55 pruebas de Vitest y 14 de Playwright en Chromium. Se compilaron el cliente y el Worker. La suite automática simula las llamadas al proveedor.

## Aporte a la empresa y palabras clave · 22 de diciembre de 2026

Se repitió la prueba con las mismas dos ofertas, el mismo perfil ficticio y las mismas fichas. Groq recibió cinco solicitudes reales por un total de 5.484 tokens. Se rechazó una respuesta de conversión que repetía la oración original. El Worker ahora puede separar esa cita si coincide literalmente con una oración del empleo y va seguida de la frase de aporte. Se repitió solo esa redacción. Las cuatro respuestas utilizadas sumaron 4.350 tokens.

En Chromium a 375 px se reprodujeron las respuestas reales, se revisaron los términos y se aprobaron la personalización de empresa, el traslado de la cifra y la versión breve. Se verificó que no cambió el perfil y que el texto de PDF y DOCX coincide. Se revisó una página por CV en Poppler y Microsoft Word. Marketing conservó SEO, GA4 y gestión web. Conversión conservó Looker Studio, Excel académico y Google Tag Manager teórico. Salesforce y pruebas A/B quedaron fuera. No se consultó ningún ATS externo.

Las pruebas en tests/keywords.test.ts cubren el cambio de GA4 a GA40, términos sin respaldo, contexto parcial, revisión semántica sin cifras ni empresa agregadas localmente y separación de una cita literal.

## Repetición con las mejoras de redacción · 22 de diciembre de 2026

Se conservaron los avisos, el perfil ficticio y las referencias de la comparación anterior. Se verificaron los campos seleccionados antes de las solicitudes reales al Worker con GPT-OSS 120B. Los dos análisis se reutilizaron durante los ajustes de la redacción.

| Oferta | Análisis | Redacción final | Tokens de las dos llamadas | Resultado con ambas opciones locales |
| --- | ---: | ---: | ---: | --- |
| Marketing digital | 1.026 ms | 1.180 ms | 2.046 | El resumen destaca SEO, gestión web y el aumento del tráfico orgánico en un 18 %. El empleo conserva las campañas y contenidos. |
| Conversión | 1.198 ms | 1.076 ms | 2.520 | El resumen destaca comportamiento de usuarios, embudos de conversión y 4 informes automatizados al mes. El empleo conserva las recomendaciones y Looker Studio. |

Hubo 12 consultas de desarrollo y 12.980 tokens en total. Tres respuestas fueron rechazadas por el validador. Al principio se omitieron fichas y se observó una asociación dudosa entre SEO y campañas en una iteración posterior. Se exigió un campo por referencia y se limitó el resumen de una selección mixta con empleo pertinente a una función prioritaria. Los dos análisis y las dos redacciones finales sumaron 4.566 tokens. No hubo auditoría externa ni reintentos automáticos.

En Chromium a 375 px se reprodujeron las respuestas reales en contextos limpios. Se comprobó que desmarcar el resumen invalida las dos opciones, que el perfil no cambia, que cada cifra aparece una sola vez y que las fuentes locales no pasan a la auditoría remota. Los archivos de demostración llevan el rótulo de datos ficticios. Se comparó el contenido entre PDF y DOCX y se revisó una página por CV con Poppler y Microsoft Word. Las muestras representan una salida por cargo y versión. Las diferencias combinan el modelo y las opciones locales.

`tests/editorial.test.ts` comprueba el empleo principal, los campos obligatorios por fuente, el rechazo de mezclas, la aprobación parcial, el traslado de cifras, la eliminación conservadora de repeticiones y la separación de datos privados.

## Personalización con fichas combinadas

- `tests/personalization.test.ts` usa la memoria ficticia y dos avisos sintéticos para comprobar el orden de los grupos, la selección por requisitos, las exclusiones y la aprobación parcial. Comprueba la preservación de cifras, hasta seis bloques de auditoría y el rechazo de cambios de alcance o referencias. Combina un empleo con un proyecto personal e intenta atribuir Excel al empleo. El Worker recibe una respuesta simulada y se inspecciona el JSON destinado al proveedor.
- `tests/personalization.spec.ts` prueba en Chromium a 360 px un perfil ficticio sin empleos. Selecciona por teclado tres fichas de cuatro, acepta dos frases del resumen y un cambio de orden, autoriza la auditoría y descarga PDF y Word. Comprueba los campos enviados, la ausencia de tráfico externo, el contenido de Word, la firma del PDF y la persistencia de las fuentes al reabrir el historial.
- Las pruebas reales del 21 de diciembre usaron el contrato anterior. La primera prueba real con fichas combinadas se describe a continuación.

## Comparación con GPT-OSS 120B en Groq · 22 de diciembre de 2026

Se usó el controlador del Worker en un proceso aislado y un perfil ficticio que combina Alex Demo, un resumen común y las cuatro fichas del ejemplo de memoria confirmadas para la prueba. Se ejecutaron un análisis y una redacción por oferta sintética. No hubo reintentos ni auditoría externa. Los tiempos corresponden a la llamada al proveedor y los tokens al total informado por Groq.

| Cargo | Fuentes seleccionadas | Análisis | Redacción | Tokens totales |
| --- | --- | ---: | ---: | ---: |
| Marketing digital | Empleo en marketing y taller de analítica | 1.227 ms | 923 ms | 2.204 |
| Analista de conversión | Empleo en analítica, panel académico y teoría de Google Tag Manager | 977 ms | 1.003 ms | 2.357 |

Se aplicaron todas las propuestas validadas a copias de prueba. El orden por cargo y las funciones ya coincidían con el modo local. Cambió el resumen en ambos casos. La respuesta de marketing dio prioridad al taller y la de conversión repitió el proyecto académico. Se conservaron el 18 % y los 4 informes mensuales en los empleos. Los campos de logros no se enviaron. No aparecieron Salesforce ni pruebas A/B en los CV.

En un contexto limpio de Chromium se usaron los exportadores de la aplicación para el borrador local, la salida de CVinfi con Groq y una edición editorial independiente por oferta. Se comprobó el texto de los seis pares PDF y DOCX y se revisó cada página con Poppler y Microsoft Word. Cada archivo ocupó una página. Son dos observaciones, insuficientes para medir variabilidad o desempeño en postulaciones.

## Memoria de chats

- `tests/memory.test.ts` prueba el JSON ficticio, tipos y fuentes, campos no admitidos, límites, fechas, asociación por contexto, conflictos de práctica, coincidencias y alcance de los proyectos en la matriz, el CV y la entrevista.
- `tests/memory.spec.ts` descarga el ejemplo en un contexto limpio de Chromium a 360 px y recupera el flujo tras un archivo inválido. Prueba la revisión, la invalidación de confirmaciones al editar, la persistencia, la reimportación por texto sin duplicados y la generación local sin fuentes privadas ni fichas pendientes. Comprueba que no se contactó a la API ni a terceros. La prueba utiliza el archivo ficticio incluido, sin pedirle a un chat externo que lo genere.

## Entrevista guiada

- `tests/interview.test.ts` cubre prioridad de preguntas, datos pendientes y privados, respuestas repetidas, cambios de ficha durante la revisión, alcance de la teoría y práctica de estudios, fuentes en la matriz y separación de los datos de redacción y auditoría.
- `tests/interview.spec.ts` importa texto ficticio en un contexto limpio de Chromium a 360 px. Verifica Escape, omisión, edición antes de confirmar, recarga, conservación del 18 %, exclusión de un proyecto pendiente y reutilización al generar un CV. Quita una respuesta y compara el historial y la ficha original. Comprueba que el recorrido no hace solicitudes a la API ni a terceros.

## Importación y revisión del perfil

Con documentos ficticios se comprobó la lectura de PDF, DOCX y PDF escaneado con OCR local, la recuperación ante archivos inválidos y la incorporación de aprendizajes en móvil. Se verificó que las sugerencias requieren aprobación y que se pueden deshacer sin duplicar el historial.

También se comparó manualmente el perfil cargado en el navegador con las dos ofertas de ejemplo en modo local, sin enviar antecedentes a Groq. Para repetir la comparación sin crear postulaciones, abre Mi perfil y selecciona «Comparar con ejemplos». Los resultados guardados en el historial corresponden al momento de generación.

- Dominio. Ejemplos sintéticos de STG y Kibernum, cambio de prioridad, preservación del 18 %, ausencia de Salesforce, Tag Manager y A/B no confirmados, fechas invertidas, duplicados, términos completos, cargo desconocido, nivel teórico y transición de estados.
- Worker. Peticiones locales con credenciales ficticias y fetch simulado. Se valida la ausencia de secretos, el token, las cuotas simuladas, el contrato estructurado, la omisión del correo de prueba y el rechazo de citas inexistentes. La ruta de Lever se verifica sin acceder a vacantes de terceros.
- Navegador. Generación de ejemplo, edición y persistencia, PDF de una página verificado con PDF-lib y paquete Word con word/document.xml. También se comprueban perfil y antecedente privado, oferta manual, historial, estadísticas, borrado, respaldo, enlace restringido, tema y navegación adaptable. Una imagen de prueba se procesa con el motor OCR real en español sin peticiones a terceros.
- Integraciones simuladas en navegador. La llamada de análisis solo lleva el texto de la oferta. No persiste el token ni se incorpora al CV una habilidad exigida sin respaldo. La importación de Lever usa una respuesta de prueba sin tráfico externo.
- Construcción. TypeScript estricto y compilación de cliente y Worker. La auditoría de dependencias es una comprobación puntual.

## Acceso de Windows y conexión con Groq

- Se ejecutó Configurar Groq.cmd en una consola con una clave ficticia, dentro de un directorio temporal aislado. Se verificaron los asteriscos al escribir, cifrado y descifrado con DPAPI, ausencia del valor en claro en el archivo cifrado, uso único del código, emisión de otro código y eliminación de la copia de prueba.
- La prueba de conexión exige el modelo openai/gpt-oss-120b y una cita válida de Excel. Se simularon errores de autenticación, cuota, servidor, modelo y evidencia. Se comprobaron el límite de intentos, el origen, la separación entre clave y sesión y la invalidación por rotación. La prueba integrada de Windows usó una respuesta sintética del proveedor.
- En Chromium se comprobó el flujo móvil de error y conexión, el perfil ficticio con análisis, la ausencia de la credencial de sesión en localStorage y el regreso al modo local al recargar. El cliente compilado se revisó para descartar código de descifrado y variables de servidor.
- Para una comprobación real, el usuario debe seguir la guía de README.md con su clave privada. El indicador «Conexión verificada» requiere una respuesta del proveedor en esa sesión. Nunca usar la clave ni un perfil personal en las pruebas automáticas.

## Prueba con Groq en vivo del 21 de diciembre de 2026

Se ejecutaron dos solicitudes de análisis desde el controlador del Worker en un proceso separado. GPT-OSS 120B recibió únicamente el texto de cada oferta sintética junto con las instrucciones de análisis. El perfil de Alex Demo quedó en el equipo. Los tiempos corresponden a una observación por oferta, desde la entrada al controlador hasta la respuesta validada.

| Oferta | Duración | Lectura de la oferta | Primera experiencia del borrador |
| --- | --- | --- | --- |
| STG | 853 ms | Identificó campañas, contenidos, SEO y GA4. Dejó los requisitos vacíos. Omitió gestión web y la distinción entre la experiencia exigida y Salesforce deseable. | Asistente de marketing |
| Kibernum | 817 ms | Identificó comportamiento de usuarios, embudos, métricas y recomendaciones. Citó Google Tag Manager y pruebas A/B como deseables. | Analista digital |

Se reprodujeron las respuestas en contextos limpios de Chromium con conexión simulada para revisar los diálogos y descargar ambos CV en PDF y Word sin gastar más cuota. Se verificaron el contenido y el orden de los cuatro archivos. Cada PDF tiene una página. Se preservaron el 18 % de aumento de tráfico y los 4 informes mensuales automatizados, sin agregar Salesforce, Google Tag Manager ni pruebas A/B. Cada borrador coincidió con el generado para esa oferta sin las palabras clave de Groq. La prueba en tests/domain.test.ts reproduce las palabras clave para comprobar fuentes, orden y logros sin usar la red.

## Segunda prueba con redacción y fuentes · 21 de diciembre de 2026

Se mantuvieron las dos ofertas reconstruidas y Alex Demo. Se usó el Worker con Groq real en un proceso aislado y se eligió la primera experiencia confirmada de cada borrador. Hubo 20 solicitudes de desarrollo considerando iteraciones, fallos y verificaciones. La aplicación usa una por análisis y una por redacción autorizada, sin reintentos automáticos. Para la revisión de interfaz se reprodujeron las respuestas reales guardadas en contextos limpios de Chromium con conexión simulada.

| Caso | Análisis | Redacción | Resultado verificado |
| --- | --- | --- | --- |
| STG | 1.031 ms | 1.176 ms | SEO, GA4 y gestión web obligatorios. Salesforce deseable. Resumen sobre campañas, contenidos y SEO. La primera experiencia ahora comienza con SEO y gestión web. |
| Kibernum | 779 ms | 937 ms | Google Tag Manager y pruebas A/B deseables. La cita incompleta se recuperó de la oración original. Resumen sobre usuarios, embudos y recomendaciones. El modelo conservó las funciones originales. |

Los tiempos corresponden a las solicitudes usadas para los archivos finales. Durante el ajuste hubo respuestas rechazadas, incluidas inferencias no respaldadas. Una lista de términos y conectores permitidos evita adiciones, pero puede bloquear sinónimos válidos y dejar pasar cambios de significado. La aceptación individual es obligatoria.

Se comprobó la reapertura del historial con las fuentes en escritorio y móvil, los dos PDF de una página y el texto de los cuatro archivos PDF y Word. Ambos borradores difieren del modo local y conservan fechas, herramientas y logros. Las pruebas automáticas incluyen la recuperación de citas, los permisos de la ruta de redacción, el rechazo de fuentes o palabras ajenas, la autorización, la aprobación parcial y la conservación del perfil. Se repitió la suite completa después de ajustar la precarga de dependencias de Vite por un bloqueo de carga en desarrollo.

## Matriz y auditoría · 21 de diciembre de 2026

Se conservaron las ofertas sintéticas, el perfil ficticio y las respuestas de análisis y redacción de la segunda prueba. Se hizo una consulta real adicional por oferta a GPT-OSS 120B para auditar solo los bloques aceptados. El navegador de prueba reprodujo los resultados sin llamadas adicionales. En local y con las respuestas guardadas se obtuvieron los mismos puntajes iniciales.

| Oferta | Cumple | Parcial | No cumple | Pendiente | Puntos ponderados | Cobertura | Auditoría real |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| STG | 3 | 1 | 0 | 1 | 10 de 12 | 83/100 | Resumen y funciones respaldados, 623 ms |
| Kibernum | 1 | 1 | 0 | 2 | 3 de 6 | 50/100 | Resumen respaldado, 600 ms |

El control local no detectó alertas en los originales. En copias se detectaron modificaciones del 18 % al 81 %, de 4 a 40 informes y la introducción de Salesforce. Se revisaron las citas, la persistencia al reabrir, las descargas en ambos formatos y el ancho móvil. La suite cubre ausencia de datos, negaciones, niveles de práctica, pesos editables, formularios, permisos, citas falsas y la confirmación de cambios antes de descargar. La revisión semántica simulada con resultado dudoso bloqueó la descarga hasta la confirmación. Se ajustó Vite tras observar bloqueos de carga de dependencias al reiniciar en desarrollo.

## Pruebas pendientes

Ampliar casos de prioridades ambiguas y alternativas. Repetir con descripciones originales autorizadas. Comparar redacción, alcance de las coincidencias y omisiones con revisión humana. Medir la variación de las respuestas y latencias con más casos. Validar Lever con una publicación pública vigente, despliegue, D1, sesiones aisladas, teléfonos físicos, lectores de pantalla, documentos largos y apertura de exportaciones en Word y visores de PDF. No se ha medido una tasa de éxito ATS.

## Astra y Sol · 27 de diciembre de 2026

Pasaron pnpm test con 64 pruebas, pnpm build para cliente y Worker y pnpm e2e con 17 pruebas en Chromium. Los tres escenarios móviles de Astra usan un perfil ficticio con respuestas simuladas. Se comprobó la autorización previa, la modalidad rápida, el rechazo inicial de sugerencias, la aprobación, las descargas Word y PDF y la conservación del borrador cuando falla Sol. Se probó la selección diferenciada para marketing, catálogo y operaciones, el reconocimiento de términos, la validación de referencias, la preservación de cifras y la contabilidad de caché.

En Windows se recuperó una clave ficticia cifrada con DPAPI en un directorio aislado y se comprobó que el código se consume una sola vez. La ruta local de redacción rechazó el acceso sin sesión. No se llamó a OpenAI desde la nueva integración. La prueba local del proveedor no mide la calidad del texto real.

## Lotes de antecedentes y selección bilingüe · 27 de diciembre de 2026

La última ejecución pasó 67 pruebas de Vitest, la compilación de cliente y Worker y 18 pruebas en Chromium. Se usaron datos ficticios en la suite. El escenario de 105 pendientes prueba selección por página, exclusión de duplicados, búsqueda, cambio de práctica, desmarcado tras editar, confirmación y deshacer sin solicitudes a la API. Se cubren fechas compatibles, intercambio de campos, exclusión de pendientes, variedad de fuentes y correspondencia de términos entre inglés y español. En una ejecución independiente se verificaron con OpenAI real la redacción, la revisión por bloques y las exportaciones locales, sin automatizar el envío de postulaciones.

## Exportación A4 con Astra y Sol

Pasaron 71 pruebas de Vitest, la compilación y las 18 pruebas en Chromium con perfiles ficticios. Se comprobaron la restauración de términos, la exclusión de frases inválidas, el vínculo de cambios por empleo, las descargas y el rechazo por exceso de espacio. La prueba real autorizada se ejecutó por separado con el motor de CVinfi. Se reutilizó la respuesta filtrada de Astra y se aplicaron dos sugerencias de Sol a una copia. Se verificaron una página en PDF y en Microsoft Word y la conservación de las diez expresiones detectadas en la referencia. No se probó un filtro ATS externo.

## Selección automática y resumen

Pasaron 72 pruebas unitarias, la compilación y las 18 pruebas en Chromium tras reiniciar el servidor local. Se verificó con datos ficticios la prioridad de competencias profesionales frente a proyectos repetitivos y el orden de los empleos por fecha sin cambiar la asociación de fuentes. En una ejecución independiente del motor con la API real y datos desidentificados, la selección mantuvo los mismos doce títulos y orden tras ajustar la ponderación. Se comprobaron PDF y Word de una página y la extracción de texto. No se evaluó un ATS externo.

## Selección ampliada y revisión de conjunto

Pasaron 75 pruebas unitarias, compilación y 18 casos Chromium con perfiles ficticios y servicios simulados. Se probaron el límite de candidatas, referencias inválidas, exclusión de datos privados y recuperación puntual de expresiones. En la evaluación independiente autorizada con entradas desidentificadas se comprobó una página y texto equivalente en los cinco pares de PDF y Word. Las propuestas válidas se aplicaron en copias de prueba.

## Vista previa y alternativa de perfil

Pasaron 77 pruebas unitarias, la compilación y 18 pruebas de Chromium. Se simularon las respuestas en móvil para probar los tres diseños, la alternativa, la restauración y el consumo. En la ejecución independiente real del motor se regeneró únicamente el perfil con Astra. Se verificaron seis archivos de una página con texto idéntico entre PDF y Word y cuerpo sin cambios respecto del documento previo. Sin prueba de ATS externo.
