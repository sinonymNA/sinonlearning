# Economics looks, made in Blender (experiment)

Ten looks for the same moment, where a $15 burger goes. Not part of the app yet.

The author starred: studio cutaway (`cinema`), toy world (`toys`, moving: `toyact`), clay (`clay`), banknote and torn collage (both begin from `flatpass` and `register`; `post.py` makes the engraving and the halftone, `comp.mjs` sets the type, `lab.mjs` puts the labels on the clip. Their folder paths need changing first). Not starred: `chef`/`act`, `paper`, `xray`, `pixel`, `comic`.

    uv venv -p 3.11 bl && uv pip install -p bl/bin/python bpy==4.5.18 "numpy<2"
    bl/bin/python -I getph.py h:studio_small_09 h:comfy_cafe m:CashRegister_01     # Poly Haven, CC0
    bl/bin/python scenes.py toys 1 4              # look, size (1 = full), threads
    bl/bin/python scenes.py toyact .75 4 x 0-48   # frames 0 to 47, twelve a second

`fonts/bricolage.ttf` (the studio's own font as a ttf) is needed for the coin in `clay`.
A slice is cut to its true share: 36 degrees is $1.50 of $15. The numbers are an invented example.
