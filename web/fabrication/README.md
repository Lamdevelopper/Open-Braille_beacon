# Paquetes de fabricación de la baliza

Esta sección convierte la PCB y el esquemático de `hardware/tag/` en tres ZIP listos para cotizar. Los archivos públicos están en `site/fabrication/` y la interfaz debe enlazarlos sin descomprimirlos.

| Modalidad | Descarga | BOM | Posiciones de la fábrica | Queda por soldar en casa |
| --- | --- | --- | --- | --- |
| Placa completamente soldada | `fabrication/full.zip` | 12 referencias | 12, incluidas BT1 y SW1 | Nada en la placa, si el proveedor acepta montaje mixto |
| Montaje de superficie | `fabrication/smt.zip` | 10 referencias | 10, solo SMD | SW1 y luego BT1 |
| PCB desnuda | `fabrication/manual.zip` | 12 referencias | Sin CPL | Las 12 referencias |

Cada ZIP contiene `gerbers/` con nueve capas productivas (cobre, máscara, pasta, serigrafía y contorno), el diario Gerber y las perforaciones PTH y NPTH. Incluye además `bom.csv`, posiciones cuando corresponde, `assembly-top.pdf`, `assembly-back.pdf`, `revision.txt`, `manifest.json` y las instrucciones `README_ES.md` y `README.md`.

### Plantilla física a escala 1:1

La descarga independiente `/fabrication/tag-1to1.pdf` sirve para comprobar la huella antes de comprar. KiCad la exporta a escala 1 desde las capas `Edge.Cuts`, `F.Fab` y `F.Silkscreen`. El contorno mide 30 × 82 mm en el PDF. Los taladros aparecen rellenos de negro con su diámetro real, incluidos los cuatro de BT1: dos de 3,45 mm para las patas y dos de 1,02 mm para los contactos. La hoja mide A4 horizontal y no está metida dentro de los ZIP.

Para imprimirla:

1. Descarga `tag-1to1.pdf`, abre el diálogo de impresión y elige papel A4 horizontal.
2. Selecciona **Tamaño real** o **100%**. Desactiva **Ajustar a la página**, **Reducir para caber** y la rotación automática. Usa escala normal en blanco y negro.
3. Mide el contorno con una regla. Debe dar 30 mm de ancho por 82 mm de alto. Si no coincide, corrige la opción de escala y vuelve a imprimir.
4. Coloca la PCB o el portapilas Keystone 2468 real sobre la impresión. Compara el contorno, la posición de BT1 y sus cuatro orificios. La impresora puede escalar o desplazar algunas décimas de milímetro, así que esta prueba detecta errores de diseño o de configuración; no sustituye la cotización ni una plantilla de perforación.

El generador copia PCB, esquemático y proyecto a una carpeta temporal antes de invocar KiCad, de modo que las exportaciones no crean archivos de usuario en `hardware/tag/`.

## Qué resuelve

- La PCB y el esquemático son la fuente de datos. El generador no edita el diseño.
- KiCad 10 exporta las 12 posiciones con `pcb export pos`; no se reutiliza el CPL anterior que omitía BT1 y SW1. La modalidad SMT usa `--smd-only` y la BOM se filtra a las mismas 10 referencias.
- La BOM se exporta del esquemático con valor, huella, fabricante, MPN y nota. El CPL, la BOM y el conjunto de referencias se comparan entre sí antes de comprimir.
- `full` es una propuesta para cotizar montaje completo. Que el proveedor acepte piezas de orificio pasante en el mismo pedido sigue pendiente de confirmación. `smt` deja explícitas las dos piezas que se sueldan en casa.
- Los planos son PDF vectoriales de KiCad con referencias, contornos de fabricación y courtyard. La hoja posterior se genera reflejada. Están a escala 1:1 y el validador mide su contorno. El plano sirve para inspección; el tutorial ilustrado del sitio explica el orden de montaje.
- El estado `design-only` viaja en el manifiesto: los archivos están generados y contrastados, pero la placa no se ha fabricado ni probado físicamente.

## Regenerar

Requiere Node 22 o posterior y `kicad-cli` 10 en PATH. Si el ejecutable está en otra ruta, define `KICAD_CLI` con la ruta completa.

```powershell
node web/fabrication/build-tag.mjs
node web/fabrication/verify-tag.mjs
node --test tests/web/fabrication.test.mjs
```

El generador trabaja en una carpeta temporal, escribe los tres ZIP y `site/fabrication/manifest.json`. Se puede indicar otra salida con `--out carpeta`. Después de modificar la PCB o el esquemático hay que volver a ejecutarlo; el validador falla si los hashes de origen dejaron de coincidir con los paquetes publicados.

KiCad agrega la fecha y hora de generación a Gerbers, Excellon, diarios y PDF. El generador sustituye únicamente esas marcas por `NORMALIZED_DATE` definida en `build-tag.mjs`; el orden de entradas ZIP y sus fechas también son fijos. Una copia limpia con los tres archivos fuente y los scripts produjo los mismos SHA-256 que `site/fabrication/`. Los datos de diseño, trayectorias, taladros y demás bytes exportados no se alteran.

## Manifiesto para el sitio

`site/fabrication/manifest.json` es la entrada que deben leer la compra, el tutorial y las descargas.

| Campo | Uso |
| --- | --- |
| `schemaVersion`, `device`, `revision`, `designStatus` | Identidad y estado. Hoy es baliza `tag`, revisión `0.3`, `design-only`. |
| `tool`, `sources` | Versión de KiCad y hashes de PCB, esquemático y proyecto. |
| `packages.{full,smt,manual}.zip`, `sha256`, `bytes` | Nombre, huella y tamaño del archivo publicado. |
| `packages.*.bomRefs` | Referencias que contiene la BOM de esa modalidad. |
| `packages.*.placedRefs` | Referencias que coloca la fábrica y que deben aparecer en la vista previa del pedido. |
| `packages.*.remainingRefs` | Referencias que siguen pendientes de soldadura manual. En SMT son `["BT1","SW1"]`. |
| `packages.*.smdCount`, `throughHoleCount` | Conteo por tipo de montaje. |
| `quotePending`, `notes` | Una descarga no confirma aceptación del proveedor ni precio. |
| `printTemplate` | Archivo `tag-1to1.pdf`, hash, tamaño, escala, papel, capas, diámetros verificados e instrucciones bilingües. |

La lista de refacciones, precios y cotizaciones editables vive aparte en la sección de compra. Las URLs de descarga se resuelven contra la raíz pública, por ejemplo `/fabrication/full.zip` y `/fabrication/manifest.json`.

## Comprobaciones y límites

`verify-tag.mjs` comprueba hashes y CRC de los ZIP, el inventario exacto, el manifiesto interno, los encabezados Gerber y Excellon, los PDF, la cobertura y los campos mínimos de la BOM y el CPL. También exige que SMT coloque diez referencias y deje BT1 y SW1 como trabajo manual. Las pruebas adicionales rastrean cada coordenada, rotación, lado y huella del CPL hasta la PCB y comprueban que un manifiesto que omite SW1 sea rechazado.

La plantilla 1:1 se valida como vector: `pdf-print-check.mjs` lee las dimensiones de página y la matriz de dibujo, calcula el rectángulo físico de todos los trazos y compara cada círculo relleno con los centros y diámetros que resultan de transformar los pads de BT1 de la PCB. Un cambio de escala o la ausencia de esos orificios hace fallar la validación.

Un archivo bien formado no demuestra que el proveedor fabrique o acepte las piezas. Antes de pagar hay que revisar la vista previa de producción, confirmar aceptación de BT1 y SW1 y verificar existencias. En banco faltan la primera carga, el ajuste real del portapilas y la carcasa, y las mediciones de consumo y alcance. Los límites eléctricos y de ensamble están en las instrucciones que acompañan a cada ZIP.
