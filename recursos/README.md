# Recursos

Todos los renders y las placas en un solo lugar, para usarlos en el sitio, en presentaciones o para pedir las PCB.

| Carpeta | Qué hay |
| --- | --- |
| `renders/` | Imágenes en alta resolución. Casi todas tienen fondo transparente |
| `ensamble/` | Los pasos para armar el clip y el tag |
| `secuencias/` | Cuadros de las vistas en 3D: girar y desarmar |
| `videos/` | Las mismas vistas en video, sobre negro |
| `pcb/tag/`, `pcb/clip/` | Fotos de cada placa, esquema, modelo 3D, archivos de KiCad y carpeta `fabricacion/` con los Gerbers para pedirla |

**Son copias.** Los originales de las placas están en [`hardware/`](../hardware) y ahí se editan. Los archivos de KiCad de esta carpeta sirven para consultar: les faltan las huellas y los modelos propios del proyecto.

Para actualizar la carpeta después de un cambio, repite los renders como explica [`web/README.md`](../web/README.md) y ejecuta:

```powershell
python web\render\collect.py <carpeta de renders>
```

Nadie ha construido estas placas todavía. Antes de pedirlas, revisa la lista "Check before ordering" de cada README en `hardware/`.

Licencia: CERN-OHL-S-2.0.
