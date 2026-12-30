# Compra y calculadora de la baliza

La página `parts.html` está generada desde `web/pages/parts.html`. Su primera
vista funciona como configurador: título breve, tres opciones de fabricación y un
resumen fijo con producto, cantidad y costo. Debajo aparecen las piezas, los
controles de cotización plegados y una sección corta del receptor. El receptor y el
prototipo con dos XIAO conservan sus detalles en paneles desplegables.

La lógica separa los datos de piezas (`site/purchase-data.js`), las cuentas sin
DOM (`site/purchase-math.js`), la interfaz (`site/parts.js`) y los estilos
aislados con prefijo `obb-` (`site/parts.css`). Los colores son blanco
`#fff`, gris claro `#f5f5f7`, títulos `#000`, texto `#58585a` y verde
`#126048`. La página hereda la fuente Figtree del sitio. Los títulos usan peso
regular, negro y poco espaciado negativo; el texto de apoyo usa gris #58585a y las
acciones peso medio.

## Qué permite hacer

- Elegir entre montaje completo, montaje superficial SMT y soldadura manual. Cada
  tarjeta indica quién suelda y cuántos componentes compra la persona.
- Ver la lista de piezas agrupada entre «Fábrica» y «Tú». Cada fila muestra
  referencia, nombre, especificación, cantidad necesaria, suministrador e importe.
  El montaje completo sigue presentando la cobertura como prevista: la fábrica debe
  confirmar las 12 piezas porque el CPL original no contiene BT1 ni SW1.
- Escribir cotizaciones editables de fábrica, por lote o por placa, en USD o MXN. Los totales siempre se muestran en USD.
  El tipo de cambio se edita y los cálculos de impuestos son importes explícitos.
- Marcar piezas que ya se tienen, respetar el mínimo de compra y contar una sola
  vez herramientas reutilizables. Un precio vacío aparece como «Por cotizar».
- Sustituir la suma detallada de piezas por un total del lote, útil con kits o
  facturas agrupadas. Las filas siguen visibles como lista de compra.
- Descargar el paquete de fabricación y abrir la guía con la misma modalidad desde
  el resumen. Las opciones de imprimir y descargar CSV están en el panel de
  cotización. El ejemplo de cinco balizas usa valores ficticios (40 USD de fábrica,
  10 de piezas, 7.50 de envío y 5 de impuestos): da 62.50 USD de lote y 12.50 USD por baliza.
- Consultar el intercambio, la fecha, los impuestos, los mínimos de compra y las
  explicaciones sin alargar la vista inicial. Están dentro de `<details>`.

El resumen muestra el costo por baliza, el total del lote, la cantidad editable y
las cotizaciones pendientes. Si falta algún precio, el costo por baliza muestra el
estimado del planificador (`tagCost` en `site/planner-math.js`) con «≈» y la
etiqueta «estimado». Ese importe no entra en el subtotal ni incluye el montaje de
fábrica. Las filas sin precio siguen diciendo «Por cotizar». En móvil el resumen se convierte en
una barra inferior fija y el contenido reserva espacio para no quedar tapado.

## Movimiento y accesibilidad

- La ruta activa se marca con un anillo verde y una marca de verificación. El botón
  responde al pulsar con escala `.97`.
- Los importes del resumen hacen un fundido cruzado de 140 ms. La implementación
  lee el texto actual antes de cambiarlo y cancela el fundido anterior si llega otro.
- Al cambiar de ruta, las filas que pasan de «Fábrica» a «Tú» se mueven con FLIP por
  Web Animations API. Antes de reordenar se mide la posición visible actual y se
  cancelan las animaciones activas. El desplazamiento dura 260 ms con
  `cubic-bezier(.23, 1, .32, 1)`; las filas nuevas solo aparecen con opacidad.
- Los paneles usan animación de altura de 260 ms y opacidad de 180 ms.
- Con `prefers-reduced-motion: reduce`, JavaScript usa solo opacidad (100–180 ms)
  y CSS elimina desplazamientos y escala al pulsar. Las anclas abren sus paneles
  antes de desplazarse, con el encabezado fijo de 52 px como margen.

## Cómo cambiar precios y referencias

- `site/purchase-data.js` contiene las 12 referencias de la baliza, sus MPN,
  proveedores, precios iniciales y piezas externas. Debe contrastarse con
  `hardware/tag/fabrication/bom.csv` y con la lista de compras al actualizarla.
- Los valores iniciales conocidos se mantienen documentados. Las piezas sin una
  cotización comprobada inician vacías. No se usan estimaciones inventadas para
  completar el total.
- Las listas del prototipo y del receptor siguen viniendo de `web/parts.json`.
- `node web/build.mjs` genera inglés en `site/parts.html` y español en
  `site/es/parts.html`. Después de cambiar los datos de la calculadora solo hay
  que recargar; los archivos estáticos se sirven directamente.

## Estado guardado y enlaces

La cotización se guarda solo en `localStorage`, bajo `obb-purchase-v2`:

```json
{
  "version": 2,
  "activeRoute": "smt",
  "quotes": {
    "smt": {
      "route": "smt", "qty": 5, "rate": 20, "quotedOn": "2026-12-29",
      "factory": { "amount": 40, "currency": "USD", "scope": "lot" },
      "shipping": { "amount": 7.5, "currency": "USD", "included": false },
      "taxes": { "amount": 5, "currency": "USD", "included": false },
      "materialsLot": { "amount": 10, "currency": "USD" },
      "parts": { "part:SW1": { "owned": false, "unitPrice": 0.3, "currency": "USD", "minPack": 1 } }
    }
  }
}
```

`materialsLot.amount: null` usa el detalle; `factory.scope` admite `lot` y `unit`.
Las casillas del prototipo y receptor conservan su clave histórica `obb-parts`.

La URL conserva `route=full|smt|manual`, `qty` cuando no es uno y
`device=receiver` para llevar a la sección del receptor. Los enlaces de tutorial
se generan con `build.html?device=tag&route=…&mode=guide|steps`.

Para integrar una ficha de pieza o portada se puede leer:

```js
const { route, qty, state, computed } = window.obbPurchase.getState();
document.addEventListener("obb-quote-change", (event) => {
  // event.detail.route, event.detail.qty, event.detail.computed
});
```

## Anclas estables para las fichas

- Referencias de la baliza: `#BT1`, `#SW1`, `#C1`, `#C2`, `#C3`, `#D1`, `#L1`,
  `#L2`, `#Q1`, `#R1`, `#R2`, `#U1`.
- Piezas externas de la baliza: `#aaa`, `#case`, `#screws`, `#magnet`,
  `#programmer`, `#soldering`.
- Materiales del receptor: `#receiver-battery`, `#receiver-motor`,
  `#receiver-pcb`, `#receiver-case`, `#receiver-screws`. También `#battery`,
  `#motor` y `#pcb` son alias de esas filas.
- Referencias del receptor: `#receiver-SW1`, `#receiver-SW2`, `#receiver-U1`,
  `#receiver-C1`, `#receiver-D1`, `#receiver-Q1`, `#receiver-R1`, `#receiver-R2`.
- Secciones: `#routes`, `#components`, `#quote`, `#prototype`, `#receiver`.

## Paquetes de fabricación

Los enlaces apuntan a `site/fabrication/full.zip`, `smt.zip` y `manual.zip`,
generados y verificados en `web/fabrication/README.md`. Cada ZIP identifica su
modalidad y debe actualizarse cuando cambie la revisión de la placa.

## Verificación

- `node --test tests/web/purchase.test.mjs` comprueba las 12 referencias, los
  repartos 12/10/0, el ejemplo 1250/250, alcance por placa o lote, mínimo de
  compra, herramientas reutilizables, moneda, impuestos incluidos, CSV y URLs.
  También revisa que las tres rutas existan, que los controles de precio estén
  plegados y que la confirmación de 12 piezas siga visible en ambos idiomas.
- En Chromium a 1366 × 768 se revisaron visualmente portada, lista y receptor: el
  resumen de 550 px cabe completo con sus dos acciones y la lista comienza en el
  primer pantallazo. A 390 × 844 se revisaron portada y filas: no hay desbordamiento
  horizontal y la barra inferior mide unos 216 px, con 240 px reservados al final del pie de página.
- La prueba de movimiento comprobó que SW1 y las demás filas usan transformación
  al cambiar a SMT, que una segunda ruta a mitad de animación se interrumpe y
  termina estable, y que con movimiento reducido solo animan opacidad. También
  verificó persistencia, stepper, edición de importes, CSV, apertura de un panel
  desde `#receiver-SW2`, anclas sin identificadores duplicados y cero errores de
  consola.
- El navegador representa cálculos locales con los valores escritos. No confirma
  precios de un proveedor ni la aceptación de las 12 piezas por la fábrica.

## Moneda

Los precios de referencia vienen de tiendas mexicanas y se guardan en pesos en parts.json y en priceMxn. MXN_PER_USD, en purchase-data.js, los convierte a dólares para las listas, la calculadora y el planificador. Al actualizar precios, cambia también esa constante, la fecha de parts.html y el cambio citado en plan.html. Una cotización guardada en pesos conserva los importes que escribió la persona. Los valores que no editó pasan a dólares.
