# Portada y despiece

La portada se genera desde web/pages/index.html con node web/build.mjs. El generador publica ambas versiones en site. Los estilos compartidos de diseño y lectura están en site/design.css. La portada usa site/cover.css, Figtree Variable en WOFF2 y la licencia OFL en assets/figtree-license.txt. El navegador carga la fuente desde el sitio.

## Primera pantalla

Una frase, una línea de apoyo, dos acciones y el aviso de prototipo, que se ve en las tres vistas hasta armar la primera unidad. El detalle vive en el despiece, la compra y la guía. El control Juntos, Baliza y Clip cambia data-view en .showroom, y de ahí salen el encuadre, el texto y la posición del control. La escena se coloca con unidades de contenedor (cqw y cqh) para conservar la composición en pantallas anchas. Su altura se limita a 62vw para que el letrero no toque el título. En móvil y en pantallas verticales la imagen pasa debajo del texto.

## Navegación

NAV en web/build.mjs contiene las tareas principales. TOOLS contiene firmware, configuración y planificador, que aparecen en el pie y en el menú móvil. La barra mide 52 px en todas las páginas. Si cambias esa altura, ajusta también scroll-padding-top, .sheet, tutorial.css y parts.css.

## Movimiento

Cada animación explica algo: el cambio de producto, el despiece y los tres gestos del botón. Las transiciones parten del valor actual y se pueden interrumpir. Los gestos se reproducen una vez al entrar en pantalla. Con movimiento reducido solo queda un fundido y se muestra el estado final.

## Interacción

site/explore.js usa 40 vistas de Blender por dispositivo. El desplazamiento nativo controla la posición. Al activar movimiento reducido se muestra el despiece completo. La PCB se puede consultar por ambas caras. Las coordenadas de cada pieza se anotan sobre el cuadro abierto de 1200 × 750 y, para cada cara de la placa, en un contenedor de 300 × 625 centrado con ajuste proporcional. Si cambias la cámara, revisa las posiciones en escritorio y móvil.

Los datos de la ficha proceden de los archivos de hardware y del último lote local de obb-purchase-v2. El enlace de compra conserva la modalidad y la guía abre la operación correspondiente. Cada pieza se puede consultar por su nombre sin usar el dibujo. Escape regresa el foco al botón. site/home.js controla la demostración de vibraciones, que requiere una acción del visitante.

## Comprobaciones al cambiar de revisión

Comprueba las referencias contra hardware/tag y hardware/receiver. Actualiza la revisión y los puntos de site/explore.js junto con los renders. Recorre el modelo hacia delante y hacia atrás, cambia de placa y comprueba la selección con teclado. Revisa una cotización parcial de cinco unidades en la ficha de BT1. Deben aparecer cinco portapilas y el enlace de soldadura. Prueba también el montaje completo, que conduce a la inspección. Comprueba las descargas y los dos idiomas antes de publicar.

Los archivos describen el diseño. Las pruebas físicas y la revisión del letrero por una persona lectora de braille siguen pendientes.

## El letrero escondido

site/find.js esconde un letrero en la sección #find. La fuerza de la señal depende de la distancia y nunca indica la dirección, igual que en el receptor. Los intervalos salen de firmware/receiver/src/haptics.c. Si cambian allí, cámbialos en ZONES.

Cada señal existe como sonido, vibración, onda y texto. Se puede jugar con ratón, toque o flechas, sin límite de tiempo. «Mostrar» revela el letrero y Escape sale. La búsqueda se detiene al salir de la pantalla. Con movimiento reducido las ondas solo se desvanecen.

## Revisión de accesibilidad

El sitio sigue las guías de Apple sobre layout y accesibilidad: texto base de 17 px, controles de 44 px, contraste mínimo de 4,5 a 1 y texto ampliable al 200 %. La barra es de cristal sobre el contenido y se vuelve sólida con transparencia reducida o más contraste.

## Modelos 3D de la portada

site/model.js muestra la baliza y el clip con three.js. Se giran al arrastrar y siguen con inercia al soltarlos. Para moverlos se usa Mayúsculas, el botón derecho, dos dedos o el botón Mover. Con el teclado se usan las flechas, más, menos y cero. El botón del clip se puede pulsar. Las imágenes fijas se quedan si falta WebGL, si se pierde el contexto gráfico o si el visitante pide ahorrar datos.

Para regenerar los modelos después de cambiar una carcasa:

1. Exporta las piezas con web/render/export_parts.py.
2. Ejecuta web/render/export_web.py con la carpeta de piezas y site/assets/models.
3. Comprime cada archivo con gltf-transform optimize, --compress meshopt, --simplify-error 0.0002, --flatten false, --join false y --palette false. El botón debe conservar el nombre receiver-button.

site/assets/vendor/three.js sale de web/vendor/three-entry.js con esbuild 0.28.2 y three 0.188.0, usando --bundle --minify --format=esm. La licencia MIT está junto al archivo.

## Por qué existe y por qué es así

La sección #why plantea la pregunta de partida. La sección #decisions explica seis decisiones. Cada una sale de los documentos del repositorio: AGENTS.md, protocol/protocol-v0.1.md, hardware/tag/README.md, cad/cadquery/README.md y firmware/receiver/src/main.c. Si cambia el diseño, actualiza también su motivo.
