# Stargate theme: how its pictures are drawn

The temple, the gate and the fire are modelled and drawn with Blender 4.5 LTS (Cycles); everything that moves
(ring, clamps, water, film in the water, sparks, flames) is put together live in `public/azure-gate-worker.js`.

- `temple.py`: the scene itself, the gate and its ring, the temple, light and camera.
- `plates.py`: draws one place as separate lights (day, fire, gate, gems), a mask and the unrolled ring.
- `pack.py`: turns those into the small `.webp` files under `public/assets/gate/<place>/` with `info.json`.
- `lut.py`, `flames.py`: the colour table and the sheet of moving flames.
- `all.sh`: every place in turn.

Needed beside the scripts, and not kept here: Blender in its own folder, and `tex/` with these CC0 sets from
Poly Haven (Diffuse, Rough, nor_gl, Displacement): concrete_floor_worn_001, green_metal_rust,
large_sandstone_blocks_01, metal_plate, monastery_stone_floor, old_sandstone_02, rusty_metal_02, rusty_metal_04,
plus the wall and column reliefs `relief_wall.png` and `relief_col.png`, which `relief.html` draws.
