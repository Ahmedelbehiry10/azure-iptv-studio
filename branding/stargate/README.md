# Stargate theme: where its picture comes from

- `temple.png`: the picture of the temple and the gate, supplied by the owner of the app.
- `layers.py` (with `im.py`): takes it apart for `public/assets/gate/`: a sharper picture at twice the size, a map of how far away
  each part is, the band of signs unrolled so that it can turn, and what stands before the band.
- `flame.webp` (in `public/assets/gate/`): 48 pictures of a fire, drawn with Blender.

Everything that moves is put together live in `public/azure-gate-worker.js`. Run with any Python that has numpy, and ffmpeg on the
path or in `FFMPEG`: `python layers.py temple.png OUT_FOLDER`.
