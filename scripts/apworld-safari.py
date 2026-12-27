"""Prints the study guides with WebKit, the engine of Safari, on the page that an iPhone really uses (502 by 655 points of a letter page).
Usage: xvfb-run -a python3 scripts/apworld-safari.py [topics or units,... or all] [out.pdf]
       or with an address of the site instead of topics, and the code to run on it first:  scripts/apworld-safari.py http://localhost:3200/apworld/1.1 out.pdf "document.title"
Needs gir1.2-webkit2-4.1, xvfb and poppler-utils (Ubuntu), and node. It says how many pages came out, which of them are only the spill of the page before, and whether anything runs out of its place."""
import os, re, subprocess, sys, tempfile
import gi
gi.require_version("Gtk", "3.0"); gi.require_version("WebKit2", "4.1")
from gi.repository import GLib, Gtk, WebKit2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ask = sys.argv[1] if len(sys.argv) > 1 else "all"; site = "://" in ask; work = tempfile.mkdtemp(prefix="apworld-safari-")
out = os.path.abspath(sys.argv[2]) if len(sys.argv) > 2 else os.path.join(work, "out.pdf"); first = sys.argv[3] if len(sys.argv) > 3 else "1"
# Only Apple's own builds answer yes to this question, so the rules for Safari are switched on by hand here.
SAFARI = "(font:-apple-system-body) or (-webkit-touch-callout:none)"
MAKE = """
import fs from "node:fs"; const [root, ask, out, safari] = process.argv.slice(1), { guideHtml } = await import(root + "/lib/apworld/paper.mjs"), { topicIds } = await import(root + "/lib/apworld/course.mjs"), want = ask.split(","), ids = topicIds.filter((t) => ask === "all" || want.includes(t) || want.includes(t.split(".")[0]));
const css = fs.readFileSync(root + "/app/apworld/paper.css", "utf8").replaceAll('url("/', `url("file://${root}/public/`); if (!css.includes(safari)) throw new Error("the rules for Safari are gone from paper.css");
const page = (c) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>guide</title><style>${c.replace(safari, "(display:block)")}</style><body style="margin:0"><div class="paper">${guideHtml(ids, true).replaceAll('src="/', `src="file://${root}/public/`)}</div></html>`;
fs.writeFileSync(out + "/print.html", page(css)); fs.writeFileSync(out + "/screen.html", page(css.replaceAll("@media screen", "@media not all").replaceAll("@media print", "@media all"))); console.log(ids.length * 2 + new Set(ids.map((t) => t.split(".")[0])).size);
"""
LOOK = """(() => { const bad = []; document.querySelectorAll('.p-leaf').forEach((l) => { const b = l.getBoundingClientRect(), name = l.querySelector('.p-over').textContent.slice(6, 10).trim() + (l.querySelector('.p-story') ? ' side 1' : ' side 2'), kids = [...l.children].map((c) => c.getBoundingClientRect()); const say = (what, px) => { if (px > 1.5) bad.push(name + ': ' + what + ' ' + Math.round(px)); };
say('too long by', kids.at(-1).bottom - b.bottom); kids.forEach((k, i) => i && say('parts overlap by', kids[i - 1].bottom - k.top)); l.querySelectorAll('.p-main,.p-side').forEach((c) => { const k = [...c.children].map((x) => x.getBoundingClientRect()); k.forEach((x, i) => i && say('text overlaps by', k[i - 1].bottom - x.top)); say('column too long by', k.at(-1).bottom - kids[1].bottom); }); }); return innerWidth + ' wide; ' + (bad.length ? bad.join('; ') : 'nothing runs out of its place'); })()"""
due = 0 if site else int(subprocess.run(["node", "--no-warnings", "--input-type=module", "-e", MAKE, ROOT, ask, work, SAFARI], check=True, capture_output=True, text=True).stdout)
TOP, SIDE, FOOT = 40, 54.9, 96.7  # measured in a PDF that an iPhone made (iOS 27)

def view(wide):
    win = Gtk.OffscreenWindow(); v = WebKit2.WebView.new_with_context(WebKit2.WebContext.new_ephemeral()); v.set_size_request(wide, 900); win.add(v); win.show_all(); return v
def run(v, js, then):
    def got(w, r, *_):
        try: then(w.evaluate_javascript_finish(r).to_string())
        except GLib.Error as e: print("the page stopped with", e.message); Gtk.main_quit()
    v.evaluate_javascript(js, -1, None, None, None, got)
def load(v, url, then):
    v.connect("load-changed", lambda w, e: e == WebKit2.LoadEvent.FINISHED and GLib.timeout_add(1500, lambda: then() and False)); v.load_uri(url)
def paper(v):
    st, ps, size = Gtk.PrintSettings(), Gtk.PageSetup(), Gtk.PaperSize.new("na_letter"); st.set_printer("Print to File"); st.set("output-uri", "file://" + out); st.set("output-file-format", "pdf"); st.set_paper_size(size); ps.set_paper_size(size)
    for put, n in ((ps.set_top_margin, TOP), (ps.set_left_margin, SIDE), (ps.set_right_margin, SIDE), (ps.set_bottom_margin, FOOT)): put(n, Gtk.Unit.POINTS)
    op = WebKit2.PrintOperation.new(v); op.set_print_settings(st); op.set_page_setup(ps); op.connect("finished", lambda *_: Gtk.main_quit()); op.connect("failed", lambda o, e: (print("not printed:", e.message), Gtk.main_quit())); op.print_()
a = view(390); load(a, ask if site else f"file://{work}/print.html", lambda: run(a, first, lambda _: GLib.timeout_add(1500, lambda: paper(a) and False)))
if not site: b = view(548); load(b, f"file://{work}/screen.html", lambda: run(b, LOOK, print))
GLib.timeout_add_seconds(100, lambda: (print("it took too long"), Gtk.main_quit())); Gtk.main()

pages = subprocess.run(["pdftotext", "-layout", out, "-"], check=True, capture_output=True, text=True).stdout.split("\f")[:-1]
spill = [i + 1 for i, t in enumerate(pages) if not re.match(r"\s*(Topic \d\.\d+ ·|Unit \d ·)", t)]
print(f"{len(pages)} pages" + (f", should be {due}" if due else "") + (f"; pages that are only a spill: {spill[:20]}" if spill and not site else "") + f"; {out}")
sys.exit(0 if site or (len(pages) == due and not spill) else 1)
