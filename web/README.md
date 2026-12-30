# Website

Source of [openbraillesystem.org](https://openbraillesystem.org/). It is static: no framework, trackers or outside requests. Figtree is served from site/assets.

```powershell
node web/build.mjs
python -m http.server 8000 --bind 127.0.0.1 --directory site
```

- `pages/`: one template per page. `{{English||Español}}` holds both languages, and `@/` is the root of the site.
- `parts.json`: shopping list. `legal.json`: legal pages.
- `build.mjs`: writes `site/*.html` and `site/es/*.html`. Do not edit those by hand, except `site/setup.html`: only its header and footer are generated.
- `site/styles.css`, `site/*.js`: edited directly.
- Names in visible text: "tag" and "clip" in English, "baliza" and "clip" in Spanish. The part that hooks onto clothes is the "belt clip" or "pinza". File names, links and IDs keep `receiver`.

Tests: `node --test "tests/web/*.test.mjs"`.

## Images

They are rendered from the real CAD and KiCad files with Blender's engine (`pip install bpy==5.3.1 pillow`, Python 3.13).

1. `render/export_parts.py <work>/parts`, with the CadQuery environment.
2. Export each board to `<work>/glb/<tag|receiver>-board.glb`:

   ```powershell
   kicad-cli pcb export glb -f --subst-models --no-dnp --include-tracks --include-pads --include-zones --include-silkscreen --include-soldermask --user-origin 100x132mm -o <work>\glb\tag-board.glb hardware\tag\obb-tag.kicad_pcb
   ```

   The receiver uses `--user-origin 112.7x57.5mm`. `xiao.glb` comes from [Seeed's board file](https://github.com/Seeed-Studio/OPL_Kicad_Library), and `parts/usb-c.stl` from KiCad's GCT USB4105 model.
3. `render/shots.py <work> <renders> <shot>`. Shots: `wall`, `boards`, `knoll`, `pair`, `clip`, `button`, and `<device>-turn`, `-scroll`, `-board-front`, `-board-back` or `-step-<n>`.
4. `render/pack.py <renders> site/assets`.

Render again after changing a case or a board.
5. `render/collect.py <renders>` copies everything to `recursos/`.
