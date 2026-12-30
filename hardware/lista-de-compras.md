# Lista de compras

Precios consultados el 29 de diciembre de 2026, a 19.91 MXN por dólar. Cambian seguido: confirma precio y existencias antes de pagar.

**Compra por etapas.** Con unos 600 MXN puedes comprobar si la idea funciona. No pidas placas hasta haberlo probado.

| Etapa | Qué consigues | Costo aproximado |
| --- | --- | --- |
| 1 | Un tag y un receptor en protoboard | 606 MXN más envío |
| 2 | Un receptor terminado, con su caja | 110 a 135 MXN, más placas, envío y tornillos |
| 3 | Tags para instalar | 220 a 270 MXN por tag |

## Etapa 1: probar la idea

Todo sale de [UNIT Electronics](https://uelectronics.com), en un solo envío. No hace falta importar nada ni comprar programador: las dos XIAO se cargan por USB-C.

| Pieza | Cant. | Precio | Total |
| --- | --- | --- | --- |
| [XIAO nRF52840 BLE](https://uelectronics.com/producto/xiao-nrf52840-ble/) (no la Sense) | 2 | 248 | 496 |
| [Motor de vibración plano 8 mm](https://uelectronics.com/producto/motor-vibracion-5v/) | 1 | 16 | 16 |
| [Transistor 2N2222](https://uelectronics.com/producto/2n2222-transistor-bjt-npn-40v-to-92/) | 1 | 1 | 1 |
| [Diodo 1N5819](https://uelectronics.com/producto/1n5819-diodo-schottky-1a-40v/) | 1 | 2 | 2 |
| [Botón de 4 pines](https://uelectronics.com/producto/push-button-4-pines-microswitch/) | 2 | 1 | 2 |
| [Reed switch 2 x 14 mm](https://uelectronics.com/producto/reed-switch-no-2x14mm-interruptor-magnetico/) | 2 | 6 | 12 |
| [Imán de neodimio](https://uelectronics.com/producto/iman-de-neodimio-circular/) | 2 | 2 | 4 |
| [Protoboard de 400 puntos](https://uelectronics.com/producto/protoboard-de-400pts-y-830pts-blanco-o-transparente/) | 1 | 18 | 18 |
| [Cable dupont](https://uelectronics.com/producto/cable-dupont-20cm-h-h-o-m-m-1pcs/) | 10 | 3 | 30 |
| [Soldadura, tubo de 16 g](https://uelectronics.com/producto/tubo-de-soldadura-16g/) | 1 | 25 | 25 |
| **Total** | | | **606** |

- Falta una resistencia de 1 kΩ para la base del transistor. No la encontré en su buscador; cuesta alrededor de un peso en cualquier tienda de electrónica.
- El total pasa de 599 MXN a propósito: según su [página de envíos](https://uelectronics.com/metodos-de-envio/), desde ahí el envío baja. Sus páginas dan tarifas distintas (de 89 a 150 MXN), así que revisa el carrito.
- El motor es de 5 V y aquí trabajará a 3.3 V. Vibrará menos que el definitivo.
- Alimenta las dos placas por USB o con una batería externa. Todavía no compres la LiPo.
- Necesitas cautín, para soldar los pines de las XIAO, y dos cables USB-C de datos.

Las conexiones y la carga de los programas están en la [guía del prototipo](prototipo-protoboard.md).

**Pasa a la etapa 2 solo si** el receptor encuentra el tag, distingue lejos de cerca en un pasillo real y la vibración se entiende sin mirar.

## Etapa 2: receptor terminado

Reutilizas una XIAO de la etapa 1.

| Pieza | Dónde | Precio por receptor |
| --- | --- | --- |
| Batería LiPo 502030 de 250 mAh, **con protección** | [Tecneu](https://www.tecneu.com/products/250mah-bateria-recargable-energia-502030-3-7v-30x20x5mm); en [UNIT](https://uelectronics.com/producto/bateria-lipo-3-7v-250mah-502030/) está agotada | 41 a 64 MXN |
| Motor de moneda 1027, 3 V | [MV Electrónica](https://mvelectronica.com/producto/mini-motor-vibrador-1027-3-5v-10mm) o [Teknomovo](https://teknomovo.com.mx/producto/mini-motor-vibracion-metal-3v/) | 12 a 15 MXN |
| Componentes SMD de [bom.csv](receiver/fabrication/bom.csv) | LCSC o JLCPCB | 1.79 USD |
| Placa, mínimo 5 piezas | JLCPCB | Unos 2 USD por las 5, sin envío |
| Filamento PETG | [UNIT, 1 kg por 199 MXN](https://uelectronics.com/producto/petg-high-speed-1kg-1-75mm-filamento-kingroon/), o un servicio de impresión | Unos 6 MXN de material |
| 2 tornillos M2 x 16 avellanados | Ferretería o kit | Sin cotizar |

Algunas publicaciones de la 502030 dicen que no tiene protección. Pregunta antes de comprar y no uses una sin ella.

## Etapa 3: tags

La placa actual no siempre es la opción barata. Hay costos que pagas aunque hagas un solo tag: el programador (una [Pico 2](https://uelectronics.com/producto/raspberry-pi-pico-2-rp2350/) cuesta 160 MXN) y el envío internacional. DigiKey cobra [30 USD por pedidos menores de 100 USD](https://www.digikey.com.mx/es/help-support/delivery-information/delivery-time-and-cost).

| Cantidad de tags | Con XIAO | Con placa propia |
| --- | --- | --- |
| 1 | 270 MXN | 950 MXN |
| 5 | 1,340 MXN | 1,720 MXN |
| 10 | 2,500 MXN | 2,440 MXN |
| 25 | 5,500 MXN | 4,970 MXN |
| 50 | 10,990 MXN | 9,180 MXN |

**Hasta unos 10 tags, conviene la XIAO.** Se consigue en México, se carga por USB-C y no necesita programador ni piezas importadas. A partir de ahí, la placa propia ahorra entre 10 y 17 %.

Un tag con XIAO lleva la placa (248 MXN, o 199.89 desde 25 piezas), un [portapilas 2xAAA](https://sandorobotics.com.mx/producto/hr0309-20a/) de 10 MXN, un reed de 6 y unos 4 de material. Le faltan una caja a su medida, probar la conexión a pilas y medir su consumo.

## Dónde se puede ahorrar

| Cambio | Ahorro | Qué cuesta |
| --- | --- | --- |
| Hacer los primeros tags con XIAO | Unos 680 MXN en el primero, 380 en cinco | Diseñar otra caja y probar con pilas |
| Cambiar el interruptor PCM12 del receptor por un MSK12C02 | De 1.27 a 0.06 USD | Cambiar su huella y revisar la caja |
| Pedir las placas del tag y del receptor juntas | Un envío internacional | Esperar a tener las dos probadas |
| Comprar componentes y placas en JLCPCB y LCSC | Evita los 30 USD de envío de DigiKey | No tienen existencias del módulo Raytac; habría que usar otro |

El reed del tag ya es de vidrio común, de 6 MXN. Sustituye al Coto CT05, que costaba 2.46 USD y está descatalogado.

No ahorres en la batería con protección ni en las pruebas de la etapa 1. Un error ahí cuesta más que todo lo anterior.

## Cómo se calculó

- Precios de UNIT, Sandorobotics y Teknomovo: leídos de sus tiendas en línea el mismo día; confirma en el carrito si incluyen IVA. Los de Tecneu, MV Electrónica y DigiKey vienen de resultados de búsqueda y pueden estar atrasados.
- Componentes SMD: precio de catálogo de JLCPCB. En la práctica se compran en mínimos de 5 a 100 piezas.
- Tag con placa propia: 7.01 USD en piezas importadas hasta 9 unidades, y 6.11 USD desde 10, con el módulo a [precio por volumen de TME](https://www.tme.com/us/en-us/katalog/semiconductors_112140/p,raytac_2026/). Se suman el reed local, 30 USD de envío y la Pico 2.
- Impuestos: se aplicó 33.5 % a las piezas importadas, la tasa que [varias guías](https://jtlgo.com/es/blog/mexico-import-tax-parcels-from-china/) dan para mensajería desde China. No es un dato confirmado con el SAT.
- No incluye herramientas, envíos nacionales, tornillos ni tu tiempo.
