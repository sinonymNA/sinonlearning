#!/usr/bin/env python3
"""Pictures of works in the Metropolitan Museum's open collection (CC0), from the museum's own dataset on Hugging Face.
   python3 scripts/apworld-met.py <outDir> <index folder> <object id> ...     (needs: pip install pyarrow requests)
The index folder is made on the first run: the words about every work, about 200 MB of reading, no pictures."""
import sys, io, os, json, glob, time, requests, pyarrow.parquet as pq, concurrent.futures as cf
BASE = "https://huggingface.co/datasets/metmuseum/openaccess/resolve/main/default/train/%05d.parquet"; SHARDS = 48
WORDS = ["Object ID", "Is Highlight", "Is Public Domain", "Object Name", "Title", "Culture", "Period", "Artist Display Name", "Object Date", "Object Begin Date", "Object End Date", "Medium", "Country", "Region", "Classification", "Tags", "status"]
class Far(io.RawIOBase):  # a file far away, read in stretches
    def __init__(s, url): s.s = requests.Session(); s.u = url; r = s.s.head(url, allow_redirects=True, timeout=60); r.raise_for_status(); s.n = int(r.headers.get("x-linked-size") or r.headers["content-length"]); s.p = s.lo = s.hi = 0; s.buf = b""
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.p
    def seek(s, o, w=0): s.p = o if w == 0 else s.p + o if w == 1 else s.n + o; return s.p
    def far(s, a, n):
        for k in range(6):
            try:
                r = s.s.get(s.u, headers={"Range": f"bytes={a}-{a + n - 1}"}, timeout=90)
                if r.status_code == 206: return r.content
            except requests.RequestException: pass
            time.sleep(1.5 * (k + 1))
        raise IOError(s.u)
    def keep(s, a, b): s.buf = s.far(a, b - a); s.lo, s.hi = a, b
    def read(s, n=-1):
        n = s.n - s.p if n < 0 else n
        d = b"" if n == 0 else s.buf[s.p - s.lo:s.p - s.lo + n] if s.lo <= s.p and s.p + n <= s.hi else s.far(s.p, n); s.p += len(d); return d
start = lambda c: c.dictionary_page_offset or c.data_page_offset
def index(i, to):
    if os.path.exists(f"{to}/{i:05d}.json"): return
    f = Far(BASE % i); p = pq.ParquetFile(f); m = p.metadata; j = [c for c in range(m.num_columns) if m.row_group(0).column(c).path_in_schema == "jpg"][0]; out = []
    for g in range(m.num_row_groups):
        cs = [m.row_group(g).column(c) for c in range(j)]; f.keep(min(map(start, cs)), max(start(c) + c.total_compressed_size for c in cs))
        out += [{**{a: b for a, b in r.items() if b not in ("", None)}, "at": [i, g, k]} for k, r in enumerate(p.read_row_group(g, columns=WORDS).to_pylist()) if r["Is Public Domain"] and r["status"] == "success"]
    json.dump(out, open(f"{to}/{i:05d}.json", "w"))
def picture(i, at, out):
    if os.path.exists(f"{out}/met-{i}.jpg"): return
    s, g, k = at; f = Far(BASE % s); p = pq.ParquetFile(f); r = p.metadata.row_group(g); c = next(r.column(j) for j in range(r.num_columns) if r.column(j).path_in_schema == "jpg"); f.keep(start(c), start(c) + c.total_compressed_size)
    open(f"{out}/met-{i}.jpg", "wb").write(p.read_row_group(g, columns=["jpg"]).column(0)[k].as_py())
if __name__ == "__main__":
    out, words, ids = sys.argv[1], sys.argv[2], [int(x) for x in sys.argv[3:]]; os.makedirs(out, exist_ok=True); os.makedirs(words, exist_ok=True)
    with cf.ThreadPoolExecutor(12) as ex: list(ex.map(lambda i: index(i, words), range(SHARDS)))
    where = {r["Object ID"]: r["at"] for f in glob.glob(f"{words}/*.json") for r in json.load(open(f))}
    with cf.ThreadPoolExecutor(6) as ex: list(ex.map(lambda i: picture(i, where[i], out), ids))
