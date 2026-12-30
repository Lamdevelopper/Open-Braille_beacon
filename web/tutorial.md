# Guía de ensamblaje y firmware

La página \`build.html\` reúne el recorrido que va de elegir una placa a la primera prueba de banco. Sustituye la antigua guía centrada en protoboard por dos fichas de dispositivo: baliza Raytac rev. 0.3 y receptor XIAO rev. 0.1.

## Cómo editarla

- \`web/pages/build.html\` es la fuente bilingüe. El generador \`web/build.mjs\` escribe \`site/build.html\` y \`site/es/build.html\`; no se editan esas dos salidas a mano.
- \`site/tutorial.css\` contiene todos los estilos bajo \`.page-build\`. La tipografía principal se hereda de la hoja global para conservar Inter; los números, nombres de archivo y etiquetas técnicas usan la pila monoespaciada del sistema.
- \`site/tutorial.js\` mejora la página sin ocultar el contenido base. También exporta funciones puras para sus pruebas: análisis de URL, resolución de firmware, resumen de progreso y borrador de GitHub.
- Las instrucciones de la baliza salen de \`hardware/tag/README.md\`, su BOM y sus notas de firmware. Las del receptor salen de \`hardware/receiver/README.md\`, la BOM y el firmware. Antes de cambiar un valor eléctrico, un orden de montaje o una advertencia hay que actualizar esas fuentes y la página.

## Estado y alcance de las operaciones

La baliza tiene siete operaciones y el receptor cinco. Las instrucciones distinguen lo comprobado en KiCad, lo ejecutado en Renode y lo que sigue pendiente en una unidad física. No hay todavía una placa montada, una medición de consumo real ni una prueba de alcance. Las fotos de montaje son renders del CAD o de KiCad y así se identifican.

La baliza ofrece tres rutas:

- \`full\`: pide una placa completamente soldada. El sitio valida que la cotización mencione las 12 referencias; la persona programa el módulo, coloca dos AAA y cierra la caja.
- \`smt\`: la fábrica monta las 10 referencias SMD y la persona suelda SW1 y BT1 en ese orden, con recorte final de terminales a 1,5 mm.
- \`manual\`: PCB desnuda y soldadura de las 12 referencias en casa. Los pasos indican el orden y enlazan el plano de ensamble.

El receptor tiene una guía breve: programar y probar la XIAO antes de soldarla, montar el frente y la controladora, conectar motor y batería con las advertencias de polaridad, cerrar el clip y comprobar la vibración. Los pasos aún no muestran una animación 3D de su ensamble; usan los renders existentes.

### Enlaces profundos y anclas

\`build.html?device=tag&route=smt&view=steps&step=solder\` abre una operación concreta. También se aceptan los fragmentos de las operaciones:

| Parte | Operaciones y referencias |
| --- | --- |
| Baliza | \`#step-check\`, \`#step-receive\`, \`#step-solder\`, \`#step-flash\`, \`#step-power\`, \`#step-case\`, \`#step-test\` |
| Receptor | \`#step-load\`, \`#step-board\`, \`#step-motor\`, \`#step-close\`, \`#step-receiver-check\` |
| Firmas de componente | \`#pcb\`, \`#reed\`, \`#bt1\`, \`#swd\`, \`#enclosure\`, \`#controller\`, \`#receiver-board\`, \`#sw2\`, \`#motor\`, \`#receiver-enclosure\` |
| Paneles | \`#firmware\`, \`#collaborate\`, \`#report\` |

Un enlace con \`#step-…\` o con \`step=\` hace scroll a la operación tras actualizar la ruta y cargar la fuente. Un ancla distinta, como \`#firmware\`, tiene prioridad y conserva su destino. El cambio de idioma conserva dispositivo, ruta, formato, paso y firmware.

## Formatos y progreso

- **Guía completa**: muestra todas las operaciones de la ruta, con índice de salto en la barra de controles.
- **Paso a paso**: muestra una operación cada vez, con Anterior, Siguiente y selector de operación. Al llegar a la operación de programación se abre el panel de firmware, porque forma parte de esa operación. En las demás se muestra cerrado y se puede abrir con «Mostrar firmware».
- **Imprimir**: oculta menú, controles, formularios y contenido de la otra placa; revela las operaciones de la ruta aunque se estuviera viendo una sola. Conserva textos y enlaces en monocromo.

El progreso y el último paso por ruta se guardan solo en \`localStorage\`, con la clave \`obb-tutorial-progress-v1\`, bajo \`tag:full\`, \`tag:smt\`, \`tag:manual\` o \`receiver:full\`. Guía completa y Paso a paso comparten las marcas. No se envía ningún dato al servidor.

## Descargas de fabricación y firmware

El selector de firmware consulta \`site/firmware/latest.json\` y resuelve solo el campo de la placa elegida: \`tagFull\`, \`tagUpdate\`, \`receiver\` o \`tagXiao\`. Comprueba que el nombre sea un archivo plano y seguro. Si falta el campo, el JSON falla o el archivo no es válido, muestra la incidencia y enlaza el repositorio; no elige otro firmware. Los botones también actualizan los nombres de los comandos de ejemplo.

Los enlaces a fabricación usan \`site/fabrication/full.zip\`, \`smt.zip\` y \`manual.zip\`. Cada ZIP identifica la ruta y contiene gerbers, taladros, BOM, posiciones cuando corresponde, planos y notas. Los planos de ensamble del ZIP están ampliados a 1,9× para leerlos. Para comprobar medidas se enlaza \`site/fabrication/tag-1to1.pdf\`, impreso al 100 % sin ajuste a página. Los enlaces de piezas llevan dispositivo, ruta y, para la baliza, \`#BT1\`.

## Colaboración por GitHub

\`#report\` es un compositor local de issues. No existe formulario ni buzón de correo. La persona elige una operación o una de las cuatro tareas pendientes y completa:

- qué intentaba hacer;
- qué ocurrió o encontró;
- condiciones de entorno y firmware instalado;
- mediciones, si las hay;
- cómo compartir fotos o registros.

La vista previa es el texto Markdown exacto que se abrirá en un borrador editable de GitHub. El botón Copiar plantilla usa el portapapeles con alternativa para navegadores sin permiso. El contexto automático incluye dispositivo, revisión, ruta, archivo seleccionado en la guía, tipo de informe y operación. El usuario debe retirar precios privados, datos personales y ubicaciones antes de publicar; las casillas finales se dejan para que confirme esos controles. \`githubIssueUrl\` y \`githubSearchUrl\` solo construyen URLs del repositorio configurado y nunca envían una petición por sí solas.

Las cuatro tareas cubren un hueco de cada momento del proyecto: huella de BT1 antes de comprar, primer montaje físico, consumo y alcance en banco, y uso acompañado con personas ciegas o con baja visión. No presentan un resultado como validado: explican qué medir, con qué condiciones y cómo compartirlo.

## Accesibilidad y pruebas

La página base incluye todo el texto y los enlaces aunque falle JavaScript. Los controles usan botones con estado \`aria-pressed\`, campos con etiquetas, un estado de progreso con \`role="progressbar"\`, mensajes \`aria-live\`, foco visible y regiones de impresión. Las preferencias de movimiento reducido desactivan el desplazamiento suave y las transiciones. En móvil los controles se apilan dentro del ancho de la ventana y el panel de firmware se colapsa cuando no pertenece a la operación actual.

Pruebas automáticas:

\`\`\`powershell
node web/build.mjs
node --test "tests/web/*.test.mjs"
\`\`\`

\`tests/web/tutorial.test.mjs\` cubre opciones de URL, valores inválidos, resolución exacta del manifiesto, ausencias, porcentaje de progreso, borradores en ambos idiomas, codificación de URLs y presencia de las dos guías con identificadores únicos. En navegador se verificaron con Playwright los enlaces profundos, los dos formatos, la persistencia por ruta, el regreso a la ruta al cambiar de idioma, los formatos de impresión, móvil sin desbordamiento y la inclusión de la ruta elegida en el borrador. Estas comprobaciones validan el sitio; no son mediciones del hardware.

