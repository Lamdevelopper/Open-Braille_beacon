/** Instrucciones que viajan dentro de cada paquete; el español va primero para quien ensambla. */
const T = String.fromCharCode(96);
const code = (value) => T + value + T;
const manualOrder = "C1, C3, R1, R2, L1, L2, D1, C2, Q1, U1, SW1, BT1";
const reedNoteEs = "Suelda SW1 primero y después BT1. Sujeta cada terminal del reed con pinzas finas entre el vidrio y el pliegue, a unos 4 mm del vidrio, y dobla el extremo libre. Los orificios están a 22,86 mm. Si el vidrio se agrieta, descarta la pieza.";
const reedNoteEn = "Solder SW1 first, then BT1. Hold each reed lead with fine pliers between the glass and the bend, about 4 mm from the glass, and bend the free end. The holes are 22.86 mm apart. Discard any reed with a cracked glass body.";
const trimEs = "Recorta los terminales de SW1 y BT1 a 1,5 mm como máximo para que no toquen la carcasa.";
const trimEn = "Trim SW1 and BT1 leads to no more than 1.5 mm so they clear the enclosure.";

export function packagingReadmeEs(mode, source, refs, version) {
  const titles = { full: "Placa completamente soldada", smt: "Montaje de superficie", manual: "PCB desnuda y soldadura manual" };
  const work = {
    full: "No queda nada por soldar en la placa **si el proveedor confirma las 12 referencias**, incluidas BT1 y SW1 de orificio pasante. Pregunta de forma explícita si acepta montaje de tecnología mixta. En la cotización y la vista previa de colocación comprueba U1, BT1 y SW1. Si falta alguna de las dos piezas pasantes, no apruebes ese pedido: solicita el paquete SMT y suelda las dos piezas en casa. La aceptación del proveedor no está confirmada.",
    smt: "La fábrica recibe 10 referencias superficiales: " + code(refs.placedRefs.join(", ")) + ". Quedan fuera de esta BOM y del archivo de posiciones: " + code(refs.remainingRefs.join(", ")) + ". " + reedNoteEs + " Comprueba la huella y la polaridad del Keystone 2468 real antes de colocar BT1. " + trimEs,
    manual: "La fábrica no coloca ningún componente. Compra la PCB desnuda y las 12 piezas de " + code("bom.csv") + ". Compara la huella y la polaridad de BT1 con un Keystone 2468 real. Orden recomendado de soldadura: " + code(manualOrder) + ". Revisa la polaridad del LED, la disposición de patas de Q1 y la marca de pin 1 de U1; evita calentar en exceso el módulo. " + reedNoteEs + " Ajusta BT1 al final. " + trimEs + " Busca puentes y soldaduras frías antes de alimentar.",
  };
  const heading = "# Baliza de pared " + source.revision + " — " + titles[mode] + "\nGenerado con KiCad " + version + " desde los archivos fuente de Open Braille Beacon.\n";
  return heading + `
## Archivos

| Ruta | Contenido |
| --- | --- |
| ${code("gerbers/")} | Nueve capas Gerber y el diario del trabajo. Dos archivos Excellon: perforaciones metalizadas y no metalizadas. |
| ${code("bom.csv")} | Lista de materiales separada por punto y coma para las referencias indicadas abajo. |
| ${code("positions.csv")} | Archivo de posiciones de KiCad en milímetros, solo cuando la fábrica coloca componentes. |
| ${code("assembly-top.pdf")} | Vista superior a escala 1:1 con referencias, contorno de fabricación y courtyard. |
| ${code("assembly-back.pdf")} | Vista posterior reflejada, a escala 1:1, para revisar serigrafía y orientación. |

La placa mide 30 × 82 mm, tiene dos capas de cobre y usa FR4 de 1,6 mm. Cualquier acabado sirve. La zona de antena del borde superior debe quedar libre de cobre por ambas caras. Revisa la vista previa Gerber y la lista de colocación con el proveedor antes de pagar. Esta es una revisión de diseño: no se ha montado ni probado una unidad física.

## Trabajo de ensamble después de recibir

${work[mode]}

## Antes de encender o cerrar la carcasa

- Programa por J1 antes de cerrar la caja. Orden de la serigrafía, de arriba abajo: DIO, CLK, RST, 3V, GND. Corresponden a SWDIO, SWDCLK, RESET, 3V y GND.
- Retira las pilas siempre que alimentes la placa desde un programador. Q1 conduce en ambos sentidos y puede cargar las celdas.
- Usa dos pilas AAA alcalinas o NiMH. No uses AAA de litio nuevas de 1,5 V: dos superan el máximo de 3,6 V del módulo.
- Revisa las soldaduras, la orientación del LED y del transistor, la marca de pin 1 de U1 y la posición de SW1 antes de alimentar.
- Mantén la antena del borde superior libre de metal. Si la primera prueba funcional falla, revisa alimentación, conexión SWD y firmware antes de suponer un fallo de radio.

Diseño de referencia: https://github.com/Lamdevelopper/Open-Braille_beacon/tree/431dd16899752b732e08c6ba69d199b85deb82be/hardware/tag
`;
}

export function packagingReadme(mode, source, refs, version) {
  const titles = { full: "Fully populated board", smt: "Surface-mount assembly", manual: "Bare PCB and manual soldering" };
  const work = {
    full: "Nothing remains to solder on the board **if the supplier confirms all 12 references**, including through-hole BT1 and SW1. Ask explicitly about mixed-technology assembly. Verify U1, BT1 and SW1 in the quotation and placement preview. If either through-hole part is omitted, do not approve that order: request the SMT package and solder the two missing parts locally. Supplier acceptance is unconfirmed.",
    smt: "The factory receives 10 surface-mount references: " + code(refs.placedRefs.join(", ")) + ". Excluded from both this BOM and the placement file are: " + code(refs.remainingRefs.join(", ")) + ". " + reedNoteEn + " Check the actual Keystone 2468 footprint and polarity before fitting BT1. " + trimEn,
    manual: "No components are factory fitted. Buy the bare board and all 12 parts in " + code("bom.csv") + ". Compare the footprint and polarity of BT1 with a real Keystone 2468. Recommended soldering order: " + code(manualOrder) + ". Check LED polarity, Q1 pinout and the pin-1 mark on U1; avoid overheating the module. " + reedNoteEn + " Fit BT1 last. " + trimEn + " Check for bridges and cold joints before powering.",
  };
  const heading = "# Wall Beacon " + source.revision + " — " + titles[mode] + "\nGenerated with KiCad " + version + " from the Open Braille Beacon source files.\n";
  return heading + `
## Files

| Path | Contents |
| --- | --- |
| ${code("gerbers/")} | Nine Gerber layers and the Gerber job file. Two Excellon drill files: plated and non-plated. |
| ${code("bom.csv")} | Semicolon-separated BOM for the components listed below. |
| ${code("positions.csv")} | KiCad centroid file in millimetres, only when components are placed at the factory. |
| ${code("assembly-top.pdf")} | Top view at 1:1 scale with reference designators, fab outlines and courtyard. |
| ${code("assembly-back.pdf")} | Mirrored back view at 1:1 scale for checking silkscreen and orientation. |

The board is 30 × 82 mm, two copper layers, 1.6 mm FR4. Any finish is acceptable. Keep the antenna area at the top edge clear of copper on both sides. Check the Gerber preview and placement list with the supplier before paying. This is a design revision; no physical board has been assembled or tested.

## Assembly work after receipt

${work[mode]}

## Before powering or closing the enclosure

- Program through J1 before closing the housing. Top-to-bottom silkscreen order: DIO, CLK, RST, 3V, GND. These are SWDIO, SWDCLK, RESET, 3V and GND.
- Remove the batteries whenever the board is powered from a programmer. Q1 conducts in both directions and can charge the cells.
- Use two alkaline or NiMH AAA cells. Do not use fresh 1.5 V lithium AAA cells: two exceed the module's 3.6 V maximum.
- Check solder joints, LED and transistor orientation, the pin-1 mark on U1 and the position of SW1 before applying power.
- Keep the antenna at the top edge clear of metal. If the first functional check fails, inspect power, SWD connection and firmware before assuming a radio fault.

Reference design: https://github.com/Lamdevelopper/Open-Braille_beacon/tree/431dd16899752b732e08c6ba69d199b85deb82be/hardware/tag
`;
}
