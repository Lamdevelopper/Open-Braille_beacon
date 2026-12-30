# Portada y despiece

La portada se genera desde web/pages/index.html con node web/build.mjs. El generador publica ambas versiones en site. Los estilos compartidos de diseño y lectura están en site/design.css. La portada usa site/cover.css, Figtree Variable en WOFF2 y la licencia OFL en assets/figtree-license.txt. El navegador carga la fuente desde el sitio.

## Primera pantalla

Una frase, una línea de apoyo y dos acciones. El detalle vive en el despiece, la compra y la guía. El control Juntos, Baliza y Clip cambia data-view en .showroom, y de ahí salen el encuadre, el texto y la posición del control. La escena se coloca con unidades de contenedor (cqw y cqh) para conservar la composición en pantallas anchas. En móvil y en pantallas verticales la imagen pasa debajo del texto.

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
