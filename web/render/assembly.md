# Animaciones de ensamblaje y fotografía de hardware

Las secuencias de `site/assets/assembly/<id>/` se renderizan desde los STL de CadQuery y los GLB de KiCad, con Blender/Cycles 5.3.1. No usan iconos ni dibujos intermedios. Cada secuencia tiene 24 cuadros RGBA de 1200 × 900, cámara ortográfica fija y fondo transparente. El encuadre contiene la unión de los extremos inicial y final para que una pieza separada nunca se corte.

## Entorno aislado

Desde la raíz del repositorio, con uv y Python 3.13:

```powershell
uv venv work/render/venv --python 3.13
uv pip install --python work/render/venv/Scripts/python.exe bpy==5.3.1 pillow==13.0.0 numpy
uv venv work/render/cad-venv --python 3.13
uv pip install --python work/render/cad-venv/Scripts/python.exe cadquery==2.6.1
$env:PYTHONUTF8='1'; $env:PYTHONDONTWRITEBYTECODE='1'
```

La GPU disponible se eligió con el orden CUDA/HIP/METAL/ONEAPI/OPTIX de `scene.reset()`. En la medición inicial, RTX 5070 Laptop de 8 GB a 24 muestras y denoise tomó 4,1 s por cuadro en un proceso (19 s para importar y dos cuadros). En producción se usaron hasta seis procesos; conviene quedarse en tres o cuatro para evitar el OOM del denoiser OIDN. El ensayo de seis procesos falló en `receiver-xiao` y esa secuencia se volvió a renderizar completa en un proceso.

## Piezas reales

`work/render/models-new/parts` se regeneró con el CadQuery del checkout ba96248:

```powershell
work/render/cad-venv/Scripts/python.exe web/render/export_parts.py work/render/models-new/parts
```

Se copiaron los recursos externos que no produce `export_parts.py`: `xiao.glb`, `tag-board.glb`, `receiver-board.glb` y `usb-c.stl`. Los GLB filtrados de la baliza se exportaron en una copia temporal del proyecto, para no dejar archivos de usuario en `hardware/tag`:

```powershell
$common=@('-f','--subst-models','--include-tracks','--include-pads','--include-zones','--include-silkscreen','--include-soldermask','--user-origin','100x132mm')
kicad-cli pcb export glb @common --component-filter 'C*,D1,L*,Q1,R1,R2' -o models-new/glb/tag-board-smds.glb $copy/obb-tag.kicad_pcb
kicad-cli pcb export glb @common --no-board-body --component-filter 'SW1' -o models-new/glb/tag-sw1.glb $copy/obb-tag.kicad_pcb
kicad-cli pcb export glb @common --no-board-body --component-filter 'BT1' -o models-new/glb/tag-bt1.glb $copy/obb-tag.kicad_pcb
kicad-cli pcb export glb @common --no-components -o models-new/glb/tag-board-bare.glb $copy/obb-tag.kicad_pcb
```

El GLB filtrado de SMD omite U1; `tag_board_smd()` añade el módulo de escena a partir de `raytac-board/shield/antenna.stl`, igual que hacía el render histórico. SW1 y BT1 filtrados conservan sus mayas y coordenadas reales. `tag-bt1.glb` y `tag-sw1.glb` también contienen grupos llamados board (pads); el cargador conserva sólo la referencia pedida.

## Polaridad de las baterías

La orientación anterior estaba al revés en ambas bahías. Se comprobó contra la fuente KiCad, no contra el render:

- En la huella BT1, pad 1 es el contacto rectangular de `/VBAT` en x=21,75 mm; pad 2 es el redondo de `GND` en x=9,05 mm.
- El silkscreen de BT1 pone `-` en el extremo de antena de la bahía izquierda (y=58,2 mm) y `+` al otro extremo (y=23,1 mm).
- La bahía derecha lleva `+` en el extremo de antena y `-` en el opuesto. El resorte visible de Keystone 2468 queda del lado negativo/izquierdo.

Ahora `export_parts.py` exporta ambas celdas con una geometría canónica (tapa positiva hacia +Y) y `scene.load_tag_cells()` aplica la orientación de montaje. La celda izquierda gira 180° alrededor de su eje; la derecha se coloca sin girar. La comprobación de bounds da tapa positiva de la izquierda en y=11,8–13,0 mm y la derecha en y=55,6–56,8 mm. `assembly.py` consume esa misma función, de modo que tutorial, spins y stills comparten la corrección.

Esto invalidaba las imágenes antiguas que mostraban celdas: `spin/tag scroll`, `boards`, `knoll`, `tag-step-3` y `tag-step-4`. Todas se regeneraron y sustituyeron. También se regeneró `tag-turn` para dejar todas las imágenes dependientes de `load_tag` alineadas con la escena corregida, aunque la tapa cerrada no deja ver las celdas. `wall`/`og.jpg` sólo muestran la baliza cerrada y no cambian; `tag-board-front/back` tampoco muestran celdas.

## Secuencias paso a paso

`assembly.py` usa una dirección de cámara de estudio por secuencia y luces softbox que siguen a la cámara. El mundo es claro, el fondo transparente y los negros llevan un grafito mínimo para separar aristas. La curva de cada traslación es `1-(1-t)^3` (salida cúbica). Las piezas instaladas no se mueven.

| ID | Pieza móvil | Movimiento comprobado |
| --- | --- | --- |
| tag-reed | SW1, GLB KiCad | Baja en Z sobre PCB con 10 SMD, sin BT1. |
| tag-holder | BT1, GLB KiCad | Baja en Z sobre PCB con SW1 ya montado; SW1 queda estático. |
| tag-board | PCB 10 SMD + SW1 + BT1 | Baja en Z hasta los postes de la base blanca, antena hacia +Y. Sin celdas. |
| tag-cells | Dos AAA de `load_tag_cells` | Bajan juntas en Z; izquierda positiva abajo, derecha positiva arriba. |
| tag-cover | Tapa blanca | Se separa inclinada −9°, se acerca 25 mm a la pestaña del extremo antena y gira sobre el eje X en y=82, z=3,4 hasta asentarse. Los −9° son exageración didáctica; el CAD comprueba el cierre inclinado −3°, que puede cambiarse en `tilt`. |
| tag-screws | Dos M2×10 separados de su malla | Sólo se trasladan en −Z y giran tres vueltas sobre su propio eje Z; la pareja se separa 34 mm porque la cabeza queda 10,4 mm dentro del pozo. |
| receiver-xiao | XIAO nRF52840 | Visto desde la cara inferior, sube desde −Z hasta soldarse a la placa. |
| receiver-motor | Motor plano 1027 | Entra en la cavidad de la tapa frontal nueva y se asienta en el anillo; se ve la cara interior. |
| receiver-battery | LiPo con etiqueta Kapton | Baja en Z dentro de la carcasa trasera redondeada. |
| receiver-board | PCB receptor + XIAO ya unido | Baja en Z sobre la batería; no se mueve la carcasa. |
| receiver-cover | Conjunto botón + motor + frente | Se acerca inclinado y gira −9° sobre X en y=30, z=8; por dentro lleva el motor y el botón braille. El render muestra el icono de encendido, ranura y USB-C del CAD nuevo. |
| receiver-clip | Clip y dos M2×16 | El clip se acerca en Z y se asienta; hasta ese momento los tornillos viajan con él. Después los tornillos avanzan y giran dos vueltas sobre su eje hasta entrar en la tapa trasera. |

Los tornillos se separan por islas conectadas (`bpy.ops.mesh.separate(type='LOOSE')`) y cada uno recibe su propio origen Z. En `receiver-cover` el motor y el botón son parte del subconjunto móvil; `receiver-motor` explica primero cómo instalar el motor en la tapa.

Para renderizar una o varias secuencias:

```powershell
work/render/venv/Scripts/python.exe web/render/assembly.py work/render/models-new work/render/frames tag-reed --frames 0,12,23 --samples 24
work/render/venv/Scripts/python.exe web/render/assembly_pack.py work/render/frames site/assets/assembly tag-reed
```

Sin `--frames` se renderizan los 24. Sin IDs se procesan las 12. El empaquetador usa WebP calidad 78, método 6 en un pool de seis hilos y sólo añade al manifiesto una secuencia con sus 24 PNG. El resultado son 12 secuencias, 288 cuadros, 5,99 MB. Comprobación: todas las series tienen 24 WebP RGBA de 1200 × 900 y alfa no vacío.

## Iconos

`assembly_icons.py` carga una sola pieza con las mismas luces, renderiza 512 × 512 con margen 1,18 y reduce a 128 × 128 RGBA. Icons finales en `site/assets/tutorial/parts/`: sw1, holder, screw10, aaa, cover, tag-board, tag-base, xiao, rxboard, motor, lipo, rxcase, clip y braille-button. El tag-base es el tag-backplate aislado; rxcase combina frente y trasera nuevos sin electrónica.

Además de la animación, `board_stills.py` conserva el encuadre histórico de tag-board-front: 675 × 1500 RGBA, cámara frontal ortográfica, `ortho_scale` 9,6 y las cuatro luces de `shots.studio()`. Producidos `site/assets/tag-board-smd.webp` y `tag-board-bare.webp`, con el mismo bbox alfa que el original.

## Fotografía open-hardware

`open_hardware.py` coloca la baliza completa sin baterías en horizontal (−90° en Z) y la PCB del receptor detrás, girada −18°, con la XIAO debajo. Cámara de 100 mm a 28° de elevación; foco en componentes frontales y f/5,6. La primera pasada es la belleza RGBA con gran angular suave. Las otras dos son sombra y referencia de la mesa; el cociente elimina la iluminación no uniforme y deja la oclusión de contacto. En Pillow/NumPy se compone sobre un degradado analítico cuyo máximo se acerca a #e3e3e5 y cuyos bordes son #f5f5f7. La salida final es `site/assets/open-hardware.webp`, RGB 2400 × 1200, calidad98, 125 KB. La compresión WebP con pérdida redondea ±1 los valores grises de los bordes; visualmente se funden con la página #f5f5f7.

## Spins, pasos y otros recursos históricos

`shots.py` sigue siendo el generador de spins, pasos y tomas de producto. Se ejecuta con `models-new`:

```powershell
work/render/venv/Scripts/python.exe web/render/shots.py work/render/models-new work/render/scroll-new receiver-scroll 0:20
work/render/venv/Scripts/python.exe web/render/shots.py work/render/models-new work/render/scroll-new receiver-scroll 20:40
work/render/venv/Scripts/python.exe web/render/pack.py work/render/scroll-new site/assets receiver-scroll
```

La cámara editable de scroll (near 31/wide44 para receptor, 37/47 para baliza) se conservó tal como estaba antes de este trabajo. El render nuevo del receptor usa las formas redondeadas, la luz nocturna existente y brillos laterales suficientes para leer el cuerpo oscuro sobre negro y sobre gris claro. El empaquetador escribe `site/assets/spin/<device>/<tipo>-XX.webp`. Las secuencias `receiver-scroll`, `tag-scroll`, `receiver-turn` y los stills `boards`, `knoll`, `receiver-step-*` se regeneran con `models-new` y `pack.py`; los recursos que ya no representan el CAD nuevo se sustituyen únicamente si su imagen depende de esa geometría.

Todos los comandos de render deben llevar `PYTHONDONTWRITEBYTECODE=1`. El directorio `web/render/__pycache__` quedó versionado por error; no se añadieron más archivos allí durante esta regeneración.
