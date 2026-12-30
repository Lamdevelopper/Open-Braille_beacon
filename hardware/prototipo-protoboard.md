# Prototipo con dos XIAO

La primera prueba de la idea: una XIAO nRF52840 hace de tag y la otra de receptor. No necesitas placas propias, programador ni caja. Las piezas están en la [etapa 1 de la lista de compras](lista-de-compras.md).

**Estado:** los dos programas funcionan juntos en simulación. Nadie los ha probado todavía en placas reales.

## 1. Cargar los programas

Descarga los dos archivos de [`site/firmware`](../site/firmware):

| Placa | Archivo |
| --- | --- |
| Tag | `obb-tag-xiao-0.1.0.uf2` |
| Receptor | `obb-receiver-0.1.0.uf2` |

Con cada placa:

1. Conéctala a la computadora con un cable USB-C **de datos**.
2. Pulsa dos veces seguidas su botón pequeño de reset. Aparece una unidad USB.
3. Copia el archivo a esa unidad. La placa se reinicia sola.

La luz roja del tag parpadea dos veces al arrancar. Marca cada placa con cinta para no confundirlas.

## 2. Conectar el receptor

Suelda primero los pines de la XIAO y desconecta el USB mientras armas.

| Desde | Hasta |
| --- | --- |
| `D1` | Botón; la otra pata del botón a `GND` |
| `D2` | Resistencia de 1 kΩ; el otro extremo a la **base** del 2N2222 |
| **Emisor** del 2N2222 | `GND` |
| **Colector** del 2N2222 | Un cable del motor |
| `3V3` | El otro cable del motor |
| Diodo 1N5819 | En paralelo con el motor, con la franja hacia `3V3` |

El orden de las patas del 2N2222 cambia según el fabricante. Búscalo en la hoja de datos del que compraste. No conectes el motor directo a `D2`: puede dañar la placa.

## 3. Conectar el tag

| Desde | Hasta |
| --- | --- |
| `D1` | Reed switch; la otra pata a `GND` |

El reed es de vidrio: dobla las patas sujetándolas cerca del cuerpo. Si se rompe, un botón en su lugar sirve igual. Para funcionar con los ajustes de fábrica, el tag no necesita nada conectado.

## 4. Probar

1. Alimenta el tag y déjalo a la altura de un letrero.
2. Alimenta el receptor. Vibra una vez.
3. Pulsa el botón y espera 7 segundos. Un pulso corto significa que encontró un letrero braille, el tipo de fábrica.
4. Mantén el botón un segundo para elegirlo.
5. Camina hacia el tag. Los pulsos deben acelerarse, y al llegar sentirás tres grupos de tres.

| Si pasa esto | Revisa |
| --- | --- |
| Tres vibraciones largas | No encontró el tag. ¿Está encendido? Acércate y repite |
| Dos largas cada 5 segundos | Perdió la señal |
| No vibra nunca | Las patas del transistor y la resistencia |
| Larga, corta, larga al buscar | Aviso de batería baja. Sin batería conectada puede salir por error |

Algunas baterías externas se apagan solas porque el receptor consume muy poca corriente. Si te pasa, usa una laptop o una batería con modo de baja corriente.

## 5. Cambiar lo que señala el tag

1. En la carpeta `site` del repositorio, ejecuta:

   ```powershell
   python -m http.server 8000 --bind 127.0.0.1
   ```

2. Abre `http://localhost:8000/setup.html` en Chrome o Edge, en una computadora con Bluetooth.
3. Acerca el imán al reed 3 segundos. La luz parpadea 5 veces.
4. Conecta, elige el tipo y guarda.

## 6. Anotar resultados

Hazlo en un pasillo real y repite cada medida tres veces, también con el cuerpo entre el receptor y el tag.

| Prueba | Resultado |
| --- | --- |
| Distancia máxima a la que lo encuentra | |
| Distancia a la que pasa de lento a medio | |
| Distancia a la que pasa de medio a rápido | |
| Distancia a la que avisa que llegaste | |
| ¿Se distinguen los ritmos sin mirar? | |
| ¿Se siente a través de la ropa? | |

Con esas medidas se ajustan los límites en [`guide.h`](../firmware/receiver/src/guide.h). Si pruebas con personas ciegas, acompáñalas todo el tiempo: el prototipo no sustituye el bastón ni avisa de obstáculos.
