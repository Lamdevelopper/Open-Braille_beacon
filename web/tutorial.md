# Guía de ensamblaje Open Braille Beacon

\`build.html\` presenta la fabricación como acciones cortas, una por pantalla, con una vista de ensamblaje animada, una bandeja de piezas y herramientas, una comprobación y un desplegable «Más detalle». El formato iFixit equivalente reutiliza exactamente las mismas acciones en una lista vertical.

## Fuentes y diseño

- \`web/pages/build.html\`: fuente bilingüe generada mediante \`{{English||Español}}\`. \`node web/build.mjs\` escribe \`site/build.html\` y \`site/es/build.html\`; esas dos salidas no se editan a mano.
- \`site/tutorial.css\`: todos los estilos están bajo \`.page-build\` y \`.tut-\`. La tipografía se hereda de \`design.css\` (Figtree); este archivo no declara fuentes externas. Fondo blanco y gris \`#f5f5f7\`, texto \`#1d1d1f\` y \`#58585a\`, un acento verde \`#126048\`. Los avisos son texto llano con un icono ámbar pequeño.
- \`site/tutorial.js\`: contiene funciones puras exportadas para pruebas y la mejora progresiva del navegador. El contenido base sigue en el HTML.
- \`site/assets/assembly/manifest.json\`: sequencias de 24 WebP RGBA de 1200×900 producidas por el render CAD. Los archivos no se editan aquí.
- \`site/assets/tutorial/previews/\`: pares \`<id>-first.webp\` y \`<id>-seated.webp\` recortados por la unión de transparencia de los cuadros 00 y 23, con 12 px de margen. Se usan como vista previa, cartel de la guía y dos imágenes estáticas con movimiento reducido.
- \`site/assets/tutorial/parts/\`: recortes transparentes de piezas a 128×128 usados en las bandejas. Los de baliza salen de los cuadros CAD; los del receptor, de renders aislados del CAD nuevo.
- \`site/assets/tag-board-front.webp\`, \`tag-board-smd.webp\` y \`tag-board-bare.webp\`: vistas frontales con el mismo encuadre para placa completa, placa con 10 SMD sin SW1/BT1 y PCB desnuda.

Al añadir o cambiar una secuencia hay que actualizar su entrada en el manifest, regenerar su par de previews y añadir su rectángulo de unión a \`FRAME_BOUNDS\` en \`tutorial.js\`. Si un id nuevo no está en \`FRAME_BOUNDS\`, \`measureUnion()\` calcula el recorte al cargarlo; mientras tanto se muestra el cuadro completo. Si falta el id o el manifest, la acción conserva su imagen o diagrama estático de respaldo.

## Acciones y rutas

Hay 26 acciones: 14 de baliza y 12 de receptor.

| Dispositivo y ruta | Acciones |
| --- | --- |
| Baliza completa (\`full\`) | 11 |
| Baliza con montaje superficial (\`smt\`) | 13: añade SW1 y BT1 |
| Baliza manual (\`manual\`) | 14: añade soldadura SMD, SW1 y BT1 |
| Receptor (\`full\`) | 12 |

Las vistas estáticas también respetan la ruta. «Revisa la placa recibida», «Pide la placa», la previsión inicial y «Suelda las diez piezas SMD» usan la placa completa, la placa SMD o la PCB desnuda según corresponda. La vista SWD es un acercamiento al frente real de la placa (675×1500) con los cinco pads J1 en su orden de arriba abajo: DIO, CLK, RST, 3 V y GND. Las coordenadas se derivaron del \`atp\` de J1 y de los textos de serigrafía de \`obb-tag.kicad_pcb\`: J1 está en (124.5, 56) mm y el origen de la placa en (100, 50). La imagen frontal no está espejada; la vista trasera sí. RST queda libre porque el cableado de primera carga no lo usa. Los anillos de M+/M− y B+/B− del receptor usan las posiciones de los pads del render frontal.

La orientación de BT1 está documentada en la acción de pilas y en el diagrama de huella de respaldo: con la antena arriba, la celda izquierda lleva + abajo y − arriba; la derecha lleva + arriba y − abajo. La imagen antigua de pilas no se usa como respaldo.

## Paso a paso, guía, progreso y gestos

El formato predeterminado es Paso a paso. Muestra una sola acción en \`calc(100svh - 52px)\`, con cabecera de 58 px, barra inferior de 64 px y la vista 3D centrada sobre una bandeja horizontal. En móvil los selectores de placa y ruta sustituyen a los segmentos de escritorio y la bandeja se desplaza horizontalmente sin partir nombres.

- **Animación:** al abrir una acción se descargan y decodifican solo la secuencia actual y la siguiente. El cuadro 00 se muestra como vista previa mientras tanto; en cuanto se decodifica se pinta el primer cuadro en canvas y, al terminar todos, se reproduce una vez (2,1 s). El modelo se dibuja recortado a la unión de los cuadros 00 y 23, en el área que termina encima de los controles. El control de reproducción ocupa su propia franja inferior dentro de la vista y nunca tapa la pieza.
- **Repetir y arrastrar:** el botón circular reinicia la reproducción. El deslizador manda sobre los cuadros; cualquier arrastre o tecla cancela la reproducción automática de inmediato y deja el cuadro elegido. La reproducción no bloquea controles. La solicitud anterior se descarta si cambias de acción.
- **Movimiento reducido:** \`prefers-reduced-motion: reduce\` y la clase \`.tut-reduce\` muestran dos stills, separado y montado, sin canvas ni reproducción ni descarga de secuencia.
- **Guía completa:** las mismas acciones aparecen como lista numerada vertical, imagen a la izquierda y texto a la derecha. Usa los carteles recortados; no reproduce animaciones. En escritorio los elementos de bandeja conservan su ancho natural y se envuelven entre sí; en móvil la fila se desplaza.
- **Navegación:** Anterior y Siguiente cambian de acción con una entrada direccional de 230 ms; las flechas izquierda/derecha del teclado hacen lo mismo salvo que el foco esté en un campo, control deslizante o diálogo. En táctil, un arrastre horizontal sigue un poco al dedo y cambia de acción al superar 56 px.
- **Progreso:** la casilla de cada acción guarda su estado bajo \`obb-tutorial-progress-v1\` con alcance \`tag:full\`, \`tag:smt\`, \`tag:manual\` o \`receiver:full\`. La barra inferior construye un segmento por acción elegible; cada comprobación rellena el suyo con transición. «Reiniciar progreso» borra el alcance actual.
- **Imprimir guía:** disponible en Guía completa. Oculta menús, bandeja, controles y diálogos; todas las acciones de la ruta se imprimen en lista con su imagen. Antes de imprimir se restaura la vista a guía y después se devuelve el formato elegido.

## Enlaces y estado de URL

\`build.html\` sin parámetros abre Paso a paso, baliza completa. Los parámetros \`device=tag|receiver\`, \`route=full|smt|manual\`, \`view=guide|steps\`, \`step=<action-id>\` y \`fw=<tipo>\` son opcionales y se validan contra listas permitidas. Al cambiar de idioma se conservan todos.

Las anclas antiguas siguen funcionando: \`#step-check\`, \`#step-receive\`, \`#step-solder\`, \`#step-flash\`, \`#step-power\`, \`#step-case\`, \`#step-test\`, \`#step-load\`, \`#step-board\`, \`#step-motor\`, \`#step-close\` y \`#step-receiver-check\`. Cada grupo abre su primera acción elegible; en ruta completa, \`step-solder\` cae en \`tag-order\`. Las anclas de componentes \`#pcb\`, \`#reed\`, \`#bt1\`, \`#swd\`, \`#enclosure\`, \`#controller\`, \`#receiver-board\`, \`#sw2\`, \`#motor\` y \`#receiver-enclosure\` abren la acción que contiene la pieza; \`#bt1\` en ruta completa abre la inspección. La URL canónica usa el id de la acción.

## Firmware y colaboración

«Firmware» abre un diálogo nativo. Resuelve el nombre solo desde \`site/firmware/latest.json\`, valida que sea un archivo plano y muestra un error con enlace al repositorio si falta o es inválido; nunca sustituye por otra placa. Incluye \`tagFull\` (.hex, primera carga SWD), \`tagUpdate\` (.bin), \`receiver\` (.uf2) y \`tagXiao\` (.uf2 de prueba). Los botones de descarga del terminal de la acción usan el mismo archivo resuelto.

«Colaborar» abre otro diálogo con cuatro tareas pendientes y el compositor de reportes. El compositor no envía ni guarda nada: arma un borrador Markdown con dispositivo, revisión, ruta, archivo de firmware seleccionado, operación o tarea y los campos escritos. «Abrir borrador en GitHub» navega a un issue editable; «Copiar plantilla» usa el portapapeles; «Buscar similares» abre una búsqueda del repositorio. La persona debe revisar y quitar precios privados, datos personales y ubicaciones antes de publicarlo. Solo se reciben reportes mediante GitHub Issues.

Los enlaces \`#firmware\`, \`#collaborate\` y \`#report\` abren el diálogo correspondiente, también al cargar la página o desde la cabecera del sitio.

## Pruebas y estado

\`\`\`powershell
node web/build.mjs
node --test "tests/web/*.test.mjs"
\`\`\`

\`tests/web/tutorial.test.mjs\` cubre estado de URL y valores inválidos, resolución exacta de firmware, composición de issues, 26 acciones, ids únicos, anclas profundas, rutas visuales, iconos, previews de las 12 secuencias, herencia de Figtree, movimiento reducido y foco de color. Las pruebas de navegador se ejecutaron con Playwright a 1366×768 y 390×844 en ambos dispositivos y rutas: ajuste sin desbordamiento, flechas, swipe táctil, reproducción, Repetir, deslizador, modo reducido, persistencia de comprobaciones, cambio de idioma, enlaces profundos, guía, diálogos y borrador. Ninguna prueba del sitio es una medición del hardware: las placas siguen pendientes de montaje y banco físicos.

