"""Shows the screens of "Sign Here" in WebKit, the engine of Safari, at a phone's width.
Usage: node scripts/signhere-sizes.mjs <url> <outDir> states; xvfb-run -a python3.12 scripts/signhere-safari.py <url> <outDir> [width] [height] [car|taxes]
Needs gir1.2-webkit2-4.1, python3-gi-cairo and xvfb (Ubuntu). It is Safari's engine and not Safari itself: no address bar, no notch."""
import json, os, sys
import gi
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2
url, out = sys.argv[1].rstrip("/"), sys.argv[2]; W, H = (int(x) for x in (sys.argv[3:5] or ("393", "760"))); game = (sys.argv[5:] or ["car"])[0]; G = json.load(open(os.path.join(out, "states.json")))[game]; todo = list(G["states"].items())
LOOK = """(() => { const r = (q) => document.querySelector(q)?.getBoundingClientRect(), d = r('dialog[open]'), ph = r('dialog[open] .sg-id svg'), dl = r('dialog[open] .sg-id dl'), desk = r('.sg-desk'), foot = r('.sg-foot:not(.stay)'), bad = []; if (document.documentElement.scrollWidth > innerWidth) bad.push('too wide'); if (d && Math.abs(d.left - (innerWidth - d.right)) > 1) bad.push('folder off centre ' + d.left + ' ' + d.right); if (ph && ph.right > dl.left) bad.push('photo covers the name'); if (!d && innerWidth <= 1000 && desk && desk.height && foot && foot.top < desk.bottom - 1) bad.push('button before the paper'); return bad.join(', ') || 'right'; })()"""
win = Gtk.OffscreenWindow(); v = WebKit2.WebView.new_with_context(WebKit2.WebContext.new_ephemeral()); v.set_size_request(W, H); win.add(v); win.show_all(); at = {"i": -1, "ready": False}
def js(code, then): v.evaluate_javascript(code, -1, None, None, None, lambda w, r, *_: then(w.evaluate_javascript_finish(r).to_string()))
def step():
    at["i"] += 1
    if at["i"] >= len(todo): Gtk.main_quit(); return False
    at["ready"] = True; js("localStorage.setItem('" + G["key"] + "', " + json.dumps(json.dumps(todo[at["i"]][1])) + "); location.reload(); 1", lambda _: None); return False
def shown():
    name = todo[at["i"]][0]
    def snap(said):
        print(name, said); v.get_snapshot(WebKit2.SnapshotRegion.VISIBLE if name == "folder" else WebKit2.SnapshotRegion.FULL_DOCUMENT, WebKit2.SnapshotOptions.NONE, None, lambda w, r: (w.get_snapshot_finish(r).write_to_png(os.path.join(out, f"safari-{game}-{W}-{name}.png")), step()))
    js("document.querySelector('.sg-bar button')?.click(); 1" if name == "folder" else "1", lambda _: GLib.timeout_add(500, lambda: js(LOOK, snap) and False)); return False
def loaded(w, e):
    if e == WebKit2.LoadEvent.FINISHED: GLib.timeout_add(1200, shown if at["ready"] else step)
v.connect("load-changed", loaded); v.load_uri(url + G["at"]); GLib.timeout_add_seconds(75, lambda: (print("ran out of time"), Gtk.main_quit())); Gtk.main()
