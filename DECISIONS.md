# Decisiones técnicas y viabilidad

Consulta de documentación oficial del 18 de diciembre de 2026. Las cifras son referencias de planes gratuitos. Antes de activar servicios, validar la cuota de la cuenta y los cambios de condiciones.

| Servicio | Referencia gratuita | Consecuencia |
| --- | --- | --- |
| [Workers y Static Assets](https://developers.cloudflare.com/workers/platform/pricing/) | 100.000 peticiones dinámicas al día, 10 ms de CPU por invocación. Solicitudes a recursos estáticos gratuitas e ilimitadas. | Servir la SPA como archivos y reservar el Worker para /api. Medir CPU con carga real antes del despliegue. |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 5 millones de filas leídas y 100.000 escritas al día, 5 GB totales, 10 bases. [Máximo gratuito de 500 MB por base](https://developers.cloudflare.com/d1/platform/limits/). | Aplazar la sincronización hasta disponer de cuentas aisladas. Evitar almacenar capturas y binarios. |
| [Groq](https://console.groq.com/docs/rate-limits) | Para GPT-OSS 120B y 20B se publican 10 solicitudes por minuto, 100 al día, 8.000 tokens por minuto y 200.000 al día por modelo. | Una solicitud de análisis, otra opcional de redacción y una tercera opcional de revisión con autorizaciones separadas, sin reintentos automáticos. El tamaño de una solicitud puede agotar el límite antes del número de llamadas. |
| [GitHub Free](https://docs.github.com/en/get-started/learning-about-github/githubs-plans) | Repositorios públicos y privados con funcionalidades según el plan. | Publicar el código de v1.0 con datos de ejemplo y configuración genérica. Mantener privados los datos de uso y las credenciales. |

## Compatibilidad

- [Vite](https://vite.dev/guide/), [Tailwind para Vite](https://tailwindcss.com/docs/installation/using-vite) y [React en Workers](https://developers.cloudflare.com/workers/framework-guides/web-apps/react/) compilan aquí con Node 24. La rama 1.72 del plugin Cloudflare admite el archivo wrangler.jsonc de Wrangler 4. La 2.2 instalada inicialmente exigió migrarlo a cloudflare.config.ts. El lockfile fija la combinación probada.
- [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs) indica compatibilidad estricta de ambos GPT-OSS. Se fija openai/gpt-oss-120b tanto en la prueba como en el análisis. El 20B se reserva para una futura comparación. [Zod](https://zod.dev/json-schema) genera JSON Schema y valida después la respuesta. El [limitador del Worker](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) limita el uso personal a cuatro solicitudes por minuto en la ubicación del Worker. No constituye un tope de gasto global. El servidor rechaza el análisis sin secretos.
- [Tesseract.js](https://github.com/naptha/tesseract.js), [docx](https://docx.js.org/) y [PDF-lib](https://pdf-lib.js.org/) funcionan en el navegador. La fuente estándar del PDF admite español, pero no todo Unicode. Ante símbolos incompatibles se ofrece Word.
- Para enlaces se usa exclusivamente la [API pública de publicaciones de Lever](https://github.com/lever/postings-api) desde el cliente, sin cookies ni redirecciones. Esto evita crear un proxy web que consulte direcciones arbitrarias.

La primera versión deja los datos en el dispositivo para empezar sin infraestructura ni gastos. La contrapartida es que no se comparten entre el teléfono y el computador. El acceso a IA permanece opcional y desactivado al iniciar.

## Acceso a Groq desde Windows

La clave se captura en una consola local con [Read-Host -AsSecureString](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/read-host?view=powershell-5.1) y se cifra mediante [ConvertFrom-SecureString con DPAPI](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.security/convertfrom-securestring?view=powershell-5.1). Esto evita incluir la clave en argumentos, archivos del repositorio o el navegador. No protege frente a programas maliciosos que operen bajo la misma cuenta. La verificación consume una solicitud explícita con una vacante ficticia para comprobar el modelo y la extracción estructurada antes de enviar ofertas de la persona.

## Redacción por ficha

Un requisito explícito coincidente o dos términos compartidos permiten priorizar un empleo. Es una regla de orden, sin inferencias sobre el nivel profesional. Para las selecciones mixtas con un empleo pertinente se restringe el resumen a una función del empleo. El primer término compartido que aparece en una función orienta la elección. Las equivalencias de redacción se limitan a expresiones conocidas. Se mantiene la revisión humana porque la comparación léxica puede perder matices.

Los logros se trasladan únicamente en el navegador, por separado de la redacción. Se exige aprobación para mover el campo completo y para omitir una frase que repita el resumen. El origen de la afirmación se conserva en ambos casos. Si la versión breve deja el cargo sin funciones o la frase tiene un modificador adicional, se conserva el detalle.

Se mantienen tres fichas por solicitud y las autorizaciones separadas para análisis, redacción y auditoría. Las fechas, el nivel, las respuestas de entrevista y las herramientas se conservan en sus líneas originales. Los empleos admiten reformulación con control de vocabulario. Para otros antecedentes se limita la intervención del modelo a elegir y ordenar oraciones literales. Así se reducen las posibilidades de atribuir práctica laboral a contenidos de estudio. El navegador agrega las etiquetas de contexto a partir de la ficha confirmada. Cada frase tiene una sola fuente y requiere revisión humana. Una propuesta inválida no cambia el perfil ni el CV. El flujo local sigue disponible.

La revisión opcional admite hasta seis bloques en una sola llamada para cubrir tres frases del resumen y tres detalles. El máximo de salida sigue en 2.400 tokens. Las fichas extensas pueden superar la cuota o causar una respuesta incompleta. Se conserva la opción de probar con menos fichas, sin reintentos automáticos.

## Cobertura documentada del perfil

El cálculo es local. Se usa una fila por criterio identificado y se descartan duplicados por nombre normalizado. La unidad es una competencia explícita o una oración de función detectada, no cada palabra del aviso. Los pesos iniciales son 3 por requisito obligatorio, 2 por función y 1 por deseable o sin prioridad. Se pueden ajustar entre 1 y 5 en cada registro. El puntaje es 100 por la suma de los pesos multiplicados por su factor, dividida por el peso total y redondeada al entero más cercano. Sin criterios no hay puntaje.

- Cumple suma el peso completo. Se busca el requisito por palabras completas en un antecedente confirmado. Para funciones laborales también se admite una coincidencia de al menos dos términos significativos y un 70 % de los términos únicos en una misma frase de experiencia laboral.
- Cumple parcialmente suma la mitad. Incluye formación, teoría y práctica no profesional cuando falta acreditar práctica laboral, además de coincidencias de al menos dos términos y 45 % en funciones sin alcanzar respaldo completo.
- No cumple suma cero y se usa ante una competencia confirmada y declarada sin experiencia.
- Pendiente de confirmar suma cero. La ausencia de información o una negación dudosa no se presenta como falta comprobada. Se excluyen las referencias privadas y los antecedentes sin confirmar.

La extracción cubre indicadores explícitos y un conjunto de verbos de función. Se ignoran tildes, mayúsculas y palabras auxiliares para calcular solapamiento. Los umbrales son criterios iniciales de producto, no estimaciones estadísticas. Validar el significado, años y niveles con la persona. Las puntuaciones de avisos distintos tienen denominadores distintos.

## Lectura local del CV y revisión de la matriz

La importación usa [PDF.js](https://mozilla.github.io/pdf.js/examples/) y [fflate](https://github.com/101arrowz/fflate) en el navegador, sin enviar el documento completo a un modelo. Se usa el OCR ya instalado en las páginas con menos de diez caracteres. El texto editable permite corregir el orden de los elementos antes de guardarlos.

Para la comparación se unen cortes de línea dentro de una frase. Las denominaciones Google Analytics 4 y Google Tag Manager admiten también sus siglas. La mención de posicionamiento web por sí sola aporta como máximo respaldo parcial para SEO. Una mención pendiente puede generar una recomendación, nunca puntos por sí misma.

## Generación y revisión separadas

Se eligieron [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra) y [GPT-6.2 Sol](https://developers.openai.com/api/docs/models/gpt-6.2-sol) para redacción y revisión opcional. Al 27 de diciembre de 2026 se toman tarifas estándar en USD por millón de tokens. Astra usa 8 por entrada, 0,40 por lectura de caché, 10 por escritura corta y 40 por salida. Sol usa 2, 0,10, 2,50 y 10 respectivamente. Revisar tarifas si cambian. Las cuotas dependen de la cuenta. El cálculo usa los detalles de caché informados sin duplicar entradas, excluye impuestos y no sustituye la factura. Los precios de referencia de la interfaz corresponden a pruebas previas fuera de la aplicación.

## Lotes y selección de Astra

Diez fichas visibles por página. Las advertencias impiden la marcación colectiva y los tipos de práctica incompletos impiden confirmar. Una posible coincidencia no demuestra que dos antecedentes sean el mismo. La selección local de Astra reserva espacio para distintos tipos de fuente, pondera la práctica por sobre la teoría a igual afinidad y relaciona términos frecuentes en español e inglés. La persona mantiene el control de la selección definitiva.

## Diseño local y revisión por fuente

Se mide localmente para evitar cobros por maquetar. Se admite excluir frases de perfil que fallen la validación de contenido si queda un perfil válido y se informa la cantidad. Una referencia desconocida, un detalle inválido o un perfil vacío invalidan la respuesta. El análisis literal no garantiza compatibilidad con un ATS externo.

## Selección ampliada y revisión de conjunto

La selección y redacción se cobran juntas. La revisión usa los campos que ya se autorizaron, sin volver a solicitar datos al perfil. El indicador localResults solo comunica que hay resultados reservados. El formato y los datos privados siguen fuera de la evaluación de Sol.

## Vista previa y alternativa de perfil

La alternativa de perfil usa Astra sin llamada adicional a Sol. El cambio de diseño es local y no invalida las fuentes. La aprobación se renueva al cambiar diseño o perfil. Se mantiene Moderno como diseño predeterminado para los documentos A4 existentes.

## Restauración local

El respaldo recupera el conjunto de datos exportado como una unidad. Un reemplazo permite conservar los vínculos entre antecedentes, fuentes y CV históricos tal como estaban en el archivo. La revisión permite comparar los datos de origen y destino, ofrecer una copia del contenido vigente y pedir una confirmación explícita. Los archivos previos son compatibles mediante el esquema existente. Las sesiones de IA tienen su propio ciclo de vida en memoria.
