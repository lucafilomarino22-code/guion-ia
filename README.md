# Guion

Generador de guiones en español con dos formas de ejecución. La publicación en [guion-ia.netlify.app](https://guion-ia.netlify.app/) usa un cliente estático con Gemini opcional. La segunda opción, para un equipo con servidor propio, conserva el modelo local vía llama.cpp.

## Probar la página en tu computadora

Con Node.js 24 y acceso al repositorio privado, abre una terminal y ejecuta estos comandos.

```bash
git clone https://github.com/lucafilomarino22-code/guion-ia.git
cd guion-ia
npm ci
npm run build:netlify
npm run preview
```

Abre la dirección local que indica Vite. Puedes escribir y mejorar guiones en modo ligero sin claves ni descargas del modelo. Para omitir consultas externas, agrega «sin investigar» a la idea. Para desactivar anuncios en tu copia, guarda `VITE_ADSENSE_CLIENT=` en `.env.local` antes de compilar.

La vista previa de Vite solo sirve la interfaz. Para probar Gemini y las valoraciones compartidas utiliza la web publicada. Si despliegas una copia independiente, cambia el origen permitido en `netlify/edge-functions/guion.js` y configura tus propias credenciales.

## Publicación en Netlify

Para compilar con Node.js 24 desde la raíz, ejecuta los siguientes comandos.

```bash
npm ci
npm test
npm run build:netlify
node tests/netlify.mjs
```

Publica desde la raíz con la CLI de Netlify autenticada y el sitio vinculado. Ejecuta `netlify deploy --no-build --dir=dist-netlify --prod` después de compilar. La CLI empaqueta también la función de `netlify/edge-functions`. Subir solo los archivos estáticos desactiva Gemini. Conserva los secretos fuera del código y usa exclusivamente el ámbito Functions en producción.

### Gemini y preferencias

La casilla de Gemini autoriza el procesamiento remoto por solicitud. El secreto `GUION_GEMINI_KEY` permite a la función Edge llamar a Gemini Flash Lite. La función solo acepta el origen de producción configurado en guion.js y declara 8 solicitudes por minuto por IP. Establece también cuotas en Google, ya que comprobar el origen no autentica a quien realiza la solicitud. Una generación puede consumir dos solicitudes y el voto compartido otra. La búsqueda usa Google Search cuando hay cuota y referencias. Si falla se mantienen Wikipedia y sugerencias. La escritura acepta la idea, referencias, preferencias y texto anterior. Los planos y el modo sin voz siguen siendo locales. Con «sin investigar» se omiten las solicitudes externas y la redacción se realiza en el dispositivo.

Los votos de Gemini ajustan los tipos de gancho por formato. Las preferencias personales tienen prioridad. Entre las variantes con cinco votos o más y mayoría positiva, el sistema favorece la mejor puntuación suavizada en el 80 % de las solicitudes sin preferencia personal. El resto permite explorar otras variantes. El voto indica una preferencia subjetiva y no mide la retención del video ni modifica los pesos del modelo.

La migración ya se aplicó en producción. Para una instalación nueva, genera un secreto aleatorio de 32 bytes en formato hexadecimal y usa el SHA-256 de esa cadena de texto en lugar de `__TOKEN_DIGEST__` en `supabase/migrations/202612280001_guion_scores.sql`. Aplica la migración una vez y configura en Netlify, solo para funciones en producción, `GUION_SUPABASE_URL`, `GUION_SUPABASE_PUBLISHABLE` y `GUION_SUPABASE_SECRET` (la cadena aleatoria, nunca la clave de administrador). Publica de nuevo con la CLI. No incluyas secretos en el navegador.

Supabase recibe el formato, la variante del gancho, un indicador de preferencia personal y el voto. Un código aleatorio limita la valoración a una por generación durante 24 horas. Se consume al votar y los vencidos se purgan en la siguiente operación. No se guardan guiones, ideas o perfiles en las tablas de votos. Si el servicio no está disponible se conserva la preferencia local.

La prueba de la versión publicada se ejecuta con `TEST_URL=https://guion-ia.netlify.app/ node tests/netlify.mjs` y usa Chromium. El servidor de prueba de Vite no ejecuta las reglas de redirección de Netlify, de modo que solo la prueba en la web publicada comprueba la ruta de sugerencias.

### Cómputo y tráfico

La web se entrega desde la CDN. La generación local no llama a funciones. Gemini usa Netlify Edge y puede consumir créditos de Netlify y cuota de Google. Visitas, solicitudes, ancho de banda y despliegues pueden consumir créditos según el plan. Verifica las cifras reales en el panel de uso de Netlify.

El motor de guiones se carga al enviar la primera idea. Los archivos con huella de contenido se almacenan en caché un año y el HTML se revalida. Instrument Serif incluye solo los glifos del título. Las licencias están en `public/licencias`. El historial queda en el navegador.

### Cómo se genera el guion en la web publicada

- El navegador usa su modelo integrado si la API LanguageModel lo ofrece ya instalado con soporte para español. El nombre del motor aparece al lado de la duración del resultado.
- El modo ligero usa un clasificador entrenado con los ejemplos, plantillas, la base de cultura general y fragmentos pertinentes. Cuando falta contexto, el borrador puede ser genérico. Es la alternativa para dispositivos sin IA local o cuando el modelo produce un resultado inválido. No ofrece la misma capacidad de redacción abierta que un modelo generativo.
- Al pulsar el nombre del motor se puede activar Qwen3 4B en equipos con WebGPU y precisión de 16 bits. La primera descarga ronda los 2,5 GB desde proveedores externos y necesita aproximadamente 4 GB de memoria gráfica. La biblioteca WebLLM se obtiene de jsDelivr con versión y hash de integridad fijados. Los pesos y el ejecutable de GPU se obtienen de Hugging Face y GitHub. La activación se limita a la pestaña actual y el navegador puede conservar los archivos en caché.
- La guía Motion Retention v1.1 aporta las seis etapas y los tiempos. El proceso de compilación extrae la tabla y entrena el clasificador. Se publican las estadísticas agregadas, sin incluir los archivos de ejemplos o la guía completa.
- La investigación filtra la idea y consulta en paralelo sugerencias de Google por una regla de CDN de destino fijo y Wikipedia en español mediante CORS. El límite compartido es de cuatro segundos. Las sugerencias orientan el tema y no son evidencia. Esta versión no admite claves de búsqueda web en el navegador. Las consultas se reutilizan dentro de la pestaña durante diez minutos, hasta 12 temas. Escribe «sin investigar» para omitir las consultas externas.
- Las claves de búsqueda se mantienen en el servidor. Nunca uses variables públicas `VITE_` para sus claves ni para el token de Netlify.

## Variante con servidor propio

Aplicación en español para crear y editar locuciones de video. React y Vite sirven la interfaz, Express transmite los resultados desde llama.cpp. La inferencia se ejecuta en el equipo del servidor. La generación local y la consulta enciclopédica funcionan sin claves. Para resultados del buscador web de Google se requiere un proveedor configurado.

### Uso con servidor propio

En Linux x86_64 con Node.js 24.5 o posterior, npm, curl, tar, gzip y sha256sum, reserva al menos 4 GB de RAM disponibles y unos 4 GB de disco. Desde la raíz:

```bash
npm ci
bash inference/setup.sh
npm run build
npm start
```

Abre http://localhost:3000. Si faltan los pesos, el primer inicio intenta descargarlos. El instalador obtiene el modelo y el motor de fuentes públicas y comprueba sus hashes. Consulta [inference/README.md](inference/README.md) para versiones, licencias y requisitos. El navegador recibe únicamente los archivos de dist y las respuestas de la API. No publiques la carpeta del proyecto ni el puerto 8787. En desarrollo usa `npm run dev` y reinicia el proceso si editas la API.

### Investigación en la variante con servidor

Antes de generar o mejorar cualquier modalidad, el servidor extrae hasta ocho palabras relevantes de la idea original. No envía a los proveedores el borrador, los guiones del historial ni los datos de acceso del usuario. Reduce la consulta, omite patrones habituales de contacto y cancela la búsqueda si detecta «confidencial», «sin internet» o «no investigues». Esta detección es parcial. No introduzcas información privada.

- Se consulta el servicio de sugerencias de Google para detectar preguntas relacionadas. Su disponibilidad varía, es una interfaz sin garantía de servicio. Las sugerencias no se citan como evidencia.
- La API de Wikipedia en español proporciona un extracto enciclopédico con un enlace al artículo. Se añade una selección de las 40 fichas de cultura general de server/knowledge.json cuando corresponde. Las fichas son material editorial local y no se muestran como referencias externas.
- Si se configura la búsqueda web, se consultan hasta cinco resultados de Google y se usan hasta dos fragmentos pertinentes y sus enlaces. Se usan los fragmentos devueltos por el buscador, sin navegar por sitios arbitrarios. La búsqueda se realiza en paralelo con las otras consultas, con un límite conjunto de cinco segundos.
- El panel de fuentes distingue las referencias externas del contexto local. Copiar o descargar mantiene el guion separado de los enlaces. El historial conserva las referencias utilizadas al generar, incluso si el usuario edita el texto después. Comprueba la fecha y los datos de cada fuente antes de publicar, especialmente para temas de actualidad.
- Si no hay resultados, el modelo recibe instrucciones de reconocer la incertidumbre o proponer una demostración. No hay garantía de exactitud. Las referencias se incorporan al contexto de cada generación y no se usan para reentrenar el modelo.

### Activar resultados web de Google

Elige uno de estos proveedores y configura sus variables privadas en el servidor de la aplicación o en un archivo local .env.server en la raíz. Reinicia npm start tras cambiarlas. No pegues claves en el chat ni en variables públicas VITE_.

| Proveedor | Variables privadas | Uso |
|---|---|---|
| Serper | SERPER_API_KEY | Resultados de Google a través de [Serper](https://serper.dev/) |
| Google Custom Search JSON API | GOOGLE_SEARCH_API_KEY y GOOGLE_CSE_ID | [API oficial](https://developers.google.com/custom-search/v1/overview) para cuentas con acceso y un motor de búsqueda habilitado |

Si ambos están presentes se usa la API de Google. El proveedor puede cobrar por consulta y aplicar cuotas. El despliegue de prueba funciona sin credenciales de búsqueda web. Antes de exponerlo a tráfico público configura las cuotas en el proveedor.

## Motion Retention v1.1

El servidor lee la tabla de [la guía entregada](server/motion-retention/SKILL.md) al iniciar. Si editas su contenido reinicia la aplicación. Los [ejemplos](server/motion-retention/references/ejemplos.md) y la [guía de medición](server/motion-retention/references/evidencia.md) se conservan para revisar los criterios editoriales. Las reglas pertinentes se aplican por tarea, sin enviar el material completo al navegador.

El modelo prepara el desenlace y genera los seis momentos con un esquema JSON. El plan de 30 s usa 0–3 s para el gancho, 3–6 s para el supergancho, 6–14 s para la pregunta y la prueba, 14–22 s para el giro y la solución, 22–27 s para la recompensa y 27–30 s para el cierre. El servidor recalcula estos intervalos según la duración. Los tiempos de planificación y el tiempo estimado por número de palabras pueden diferir. Comprueba el ritmo con una lectura grabada. La ventana del 10 al 20 % es una hipótesis editorial que se puede medir.

En el panel principal escribe la idea. Puedes indicar el público, el tono, una llamada a la acción literal, «sin CTA» o «solo marca». Sin duración expresa se proponen 20 s para una idea simple o 30 s para una demostración. El selector tiene prioridad sobre una duración escrita en el texto. Se admiten de 10 a 90 s.

- Locución. Prueba «Cómo comparar dos moliendas de café en casa cambiando solo la molienda, en 20 segundos, con voseo argentino». Se puede desplegar **Ver estructura** sin añadir rótulos al copiar o descargar.
- Dirección audiovisual. Pide «guion técnico», «reel completo» o «storyboard». La web prepara el texto hablado y después los seis planos, con tiempos, texto en pantalla, movimiento, transición, sonido y una variante para medir la retención.
- Guion visual. Pide «sin voz» para describir la acción sin locución. «Sin texto» elimina los titulares en pantalla.
- Mejoras. **Mejor gancho** sustituye las dos primeras frases estructuradas y conserva la locución de los cuatro tramos siguientes. Al editar a mano se descarta el desglose que haya quedado desactualizado. Los textos anteriores o editados a mano se vuelven a estructurar al mejorarlos.

Los esquemas controlan la forma del resultado. Las revisiones automáticas detectan campos vacíos, ganchos idénticos, porcentajes numéricos ajenos al material y algunos problemas frecuentes de cierre. En server/evidence.js hay pasos de demostración preescritos para tres situaciones de los ejemplos (cata ciega, pedido por chat y verificación de sede). Si el guion omite la comprobación, se sustituyen los tramos centrales por esos pasos. En la cata ciega también se sustituyen aperturas que anticipan atributos sensoriales no demostrados. Al pedir un cierre textual, usa por ejemplo «CTA literal “Guardá esta prueba para mañana.”». El modelo local todavía puede cometer errores, desviarse de la duración o introducir afirmaciones sin respaldo. Comprueba siempre el contenido antes de grabar.

## Cómo se adapta a los ejemplos

El modelo generativo es Qwen3-4B-Instruct-2507 preentrenado, cuantizado a Q4_K_M. Sus pesos se mantienen intactos. El entrenamiento específico es el de un clasificador bayesiano de estructura narrativa que se ajusta al iniciar el servidor.

- En server/corpus.json hay 18 ejemplos originales construidos con las guías Motion Retention y CHAKANA. Cada uno tiene seis momentos narrativos.
- En server/patterns.json hay 32 técnicas abstraídas de seis documentos sobre ganchos, estructura audiovisual y retención. No se incluyen los archivos privados.
- server/train.js aprende cinco clases (demostración, comparación, intriga, relato y guía). Motion Retention determina los intervalos de cada momento. Para coincidencias específicas recupera una técnica de los patrones.
- server/generator.js adapta las instrucciones al tema, formato, tono, duración y tipo de mejora. El resultado es editable. El tiempo mostrado se estima a 147 palabras por minuto. Verifica cifras y afirmaciones antes de publicar.
- Para ampliar el entrenamiento, agrega ejemplos anónimos de la misma forma al archivo correspondiente y sus etiquetas en el mismo orden en train.js. Ejecuta las pruebas y reinicia. No se entrena con los textos de visitantes.

La vista de historial conserva hasta 50 resultados por navegador sin sincronizarlos con una cuenta. El servidor no guarda un historial de guiones en una base de datos. El modelo procesa un pedido por turno y la aplicación limita la cola a tres solicitudes. Para tráfico público, dimensiona el servidor según la concurrencia, configura HTTPS, límites por usuario y el proxy inverso, y desactiva el almacenamiento en búfer de /api/generate para permitir el texto progresivo.

## Google AdSense

Al compilar para Netlify o un servidor propio, `vite-adsense.js` incluye una sola etiqueta asíncrona en la cabecera, el identificador público de la cuenta y un archivo `/ads.txt` que autoriza al mismo editor. En desarrollo con Vite no se carga publicidad. Para desactivar la integración de una compilación, define `VITE_ADSENSE_CLIENT=` sin valor.

**Anuncios automáticos**. En AdSense, revisa la aprobación del dominio y activa Anuncios automáticos en Anuncios → Por sitio. En la vista previa del sitio comprueba los formatos de página, los anuncios ancla y los laterales. Google decide qué ubicaciones puede ocupar. Revisa las exclusiones para que queden libres el editor y sus controles. Configura la gestión del consentimiento en Privacidad y mensajes cuando corresponda.

**Bloques manuales**. Para controlar ubicaciones concretas se necesitan identificadores numéricos de bloques de display adaptables. Copia en `.env.local` solo el valor de `data-ad-slot` de cada bloque según `.env.example`. Una ubicación sin ID se omite. Los anuncios automáticos se configuran por separado en Google.

| Posición | Variable | Condición |
|---|---|---|
| Arriba | VITE_ADSENSE_TOP | Desde 320 px |
| Abajo | VITE_ADSENSE_BOTTOM | Desde 320 px |
| Izquierda | VITE_ADSENSE_LEFT | Desde 1240 px |
| Derecha | VITE_ADSENSE_RIGHT | Desde 1240 px |
| Izquierda inferior | VITE_ADSENSE_LEFT_LOWER | Desde 1240 px con contenido de al menos 1360 px de alto |
| Derecha inferior | VITE_ADSENSE_RIGHT_LOWER | Desde 1240 px con contenido de al menos 1360 px de alto |

Tras cambiar las variables compila de nuevo con `npm run build:netlify` y publica `dist-netlify`. Las variables VITE_ son públicas. Los bloques manuales se solicitan al aproximarse a la pantalla. Las unidades que Google marca como vacías se contraen. Ejecuta `node tests/ads.mjs` para simular los bloques sin generar impresiones. Revisa las [políticas de ubicación de Google](https://support.google.com/adsense/answer/1346295?hl=es) y ajusta la densidad al contenido real de cada vista.

## Verificación

- `npm test` prueba el entrenamiento, las entradas y las transformaciones del guion.
- `node tests/browser.mjs` con la web en marcha prueba generación y mejora reales, deshacer, edición, copia, historial, borrado y tema oscuro. Requiere Chromium en /usr/bin/chromium o la variable CHROME con su ruta. Guarda capturas de control en scratch.
- `node tests/research-browser.mjs` requiere conexión a Wikimedia y el modelo activo en la aplicación. Genera un guion sobre el color del cielo y comprueba el enlace, la copia, las seis etapas y el historial. Las pruebas de las API de búsqueda que requieren credenciales usan respuestas de ejemplo en `npm test`.
