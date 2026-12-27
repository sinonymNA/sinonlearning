"""The letters that go inside the PDFs which the print room makes: python3 scripts/apworld-fonts.py
A PDF can't hold the site's own font files (woff2, every weight in one), so each weight the sheets use is written out as a plain font, with a list of its widths. Needs fonttools and brotli."""
import json, os, tempfile
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from fontTools.merge import Merger
from fontTools import subset
root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "fonts"); out = os.path.join(root, "apworld", "pdf"); os.makedirs(out, exist_ok=True)
FACES = {"serif": (["apworld/serif-latin-normal.woff2", "apworld/serif-latin-ext-normal.woff2"], [400, 500, 600, 700]), "sans": (["studio/hanken-latin.woff2", "studio/hanken-latin-ext.woff2"], [400, 600, 650, 700])}
KEEP = list(range(0x20, 0x7F)) + list(range(0xA0, 0x180)) + list(range(0x1E00, 0x1F00)) + [0x218, 0x219, 0x21A, 0x21B, 0x2BB, 0x2BC, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x2032, 0x2033, 0x20AC, 0x2212]
made = {}
for name, (files, weights) in FACES.items():
    for w in weights:
        parts = []
        for f in files:
            t = TTFont(os.path.join(root, f)); axes = {a.axisTag: a.defaultValue for a in t["fvar"].axes}; axes["wght"] = w
            if "opsz" in axes: axes["opsz"] = 11
            t = instantiateVariableFont(t, axes)
            for tag in ("GSUB", "GPOS", "GDEF", "STAT", "DSIG", "gasp", "HVAR", "MVAR", "avar"):
                if tag in t: del t[tag]
            t.flavor = None; p = tempfile.mktemp(".ttf"); t.save(p); parts.append(p)
        t = Merger().merge(parts); s = subset.Subsetter(subset.Options(hinting=False, notdef_outline=True, name_IDs=[1, 2, 13, 14], glyph_names=False)); s.populate(unicodes=KEEP); s.subset(t)
        file = f"{name}-{w}.ttf"; t.save(os.path.join(out, file)); order = t.getGlyphOrder(); up = t["head"].unitsPerEm; h = t["head"]
        made[f"{name}-{w}"] = {"file": file, "up": up, "asc": t["hhea"].ascent, "desc": -t["hhea"].descent, "box": [h.xMin, h.yMin, h.xMax, h.yMax], "wide": [t["hmtx"][g][0] for g in order], "map": {str(c): t.getGlyphID(g) for c, g in sorted(t.getBestCmap().items())}}
        print(file, os.path.getsize(os.path.join(out, file)), len(order))
json.dump(made, open(os.path.join(out, "faces.json"), "w"), separators=(",", ":"))
