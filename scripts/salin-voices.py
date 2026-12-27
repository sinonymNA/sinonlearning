"""Makes Salin's sounds ahead of time, on this machine. Nothing here runs in the app.

    python3 -m venv env && env/bin/pip install voxcpm transformers soundfile librosa      (ffmpeg and node are needed too)
    env/bin/python scripts/salin-voices.py <folder>

<folder>/vox holds openbmb/VoxCPM2 (Apache 2.0) and <folder>/asr holds sapinsapin/whisper-small-fsc (Apache 2.0), both from huggingface.co.
Raw takes and a log stay in <folder>, so a second run only makes what is missing. The app's files are written to public/salin/voice.
"""
import json, os, re, subprocess, sys
import numpy as np, soundfile as sf, torch, librosa

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(sys.argv[1]); PACK = "--pack" in sys.argv
if not hasattr(torch.jit, "script"): torch.jit.script = lambda f=None, *a, **k: f  # newer torch dropped it and VoxCPM still asks for it
JOBS = r"""
import {WORDS,DAYS,CLIP,GATES,PAIRS,voicesOf,lineVoices,VOICES} from "@@/lib/salin/course.mjs"; import {ROOTS,TIMES,sentence,verbKey} from "@@/lib/salin/verbs.mjs";
const J=[],a=(id,voice,text,kind,say)=>J.push({id,voice,text,kind,say}),cap=(t)=>t[0].toUpperCase()+t.slice(1)+".",all=Object.keys(VOICES);
for(const l of CLIP)a(l.id,l.who,l.tl,"clip"); for(const w of WORDS)for(const v of new Set(voicesOf(w.id)))a("w-"+w.id,v,w.id==="ng"?"Nang.":cap(w.tl),"word",w.say);
for(const d of DAYS){d.lines.forEach((l,i)=>{for(const v of new Set(lineVoices(d.n,i)))a(l.id,v,l.tl,"line")});for(const l of d.story)a(l.id,l.who,l.tl,"story")}
GATES.slice(1).flat().forEach(g=>{a(g.id,g.who,g.tl,"gate");a(g.reply.id,"jun",g.reply.tl,"gate")}); for(const p of PAIRS)for(const v of all)a("p-"+p.id,v,cap(p.id),"pair");
ROOTS.forEach((r,k)=>TIMES.forEach((t,i)=>{for(const about of r.to?["doer","thing"]:["doer"])a(verbKey(r,t,about),all[(k+i)%4],sentence(r,t,about).tl,"verb")})); console.log(JSON.stringify(J.map((j)=>({...j,leg:(()=>{const w=j.id.startsWith("w-")&&WORDS.find((x)=>`w-${x.id}`===j.id),d=/^[ds](\d+)-/.exec(j.id),g=/^g(\d)-/.exec(j.id);return w?Math.ceil(w.day/10):d?Math.ceil(d[1]/10):g?+g[1]:1})()}))));
""".replace("@@", ROOT)
jobs = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", JOBS])); done = {}
if os.path.exists("log.jsonl"):
    for l in open("log.jsonl", encoding="utf8"): d = json.loads(l); done[(d["id"], d["voice"], d["text"])] = d

# ---- the four voices, each invented from a sentence of description, then kept the same by copying its own first take
WHO = {"ana": "(A Filipino woman in her late twenties, clear, warm, friendly, natural Manila accent)", "ben": "(A Filipino man in his thirties, calm, clear, warm low voice, natural Manila accent)", "lola": "(A Filipino grandmother in her seventies, gentle, kind, slightly husky older voice, natural Manila accent)", "jun": "(A young Filipino man, about twenty, bright, lively, natural Manila accent)"}
def trim(w, sr):
    n = int(sr * .01); e = np.array([np.sqrt(np.mean(w[i:i + n] ** 2) + 1e-12) for i in range(0, len(w) - n, n)]); k = np.where(e > e.max() * 10 ** (-42 / 20))[0]
    if not len(k): return w
    w = w[max(0, k[0] * n - int(sr * .05)):min(len(w), k[-1] * n + int(sr * .12))].copy(); w[:n] *= np.linspace(0, 1, n); w[-n:] *= np.linspace(1, 0, n); return w
def off(a, b):  # how far what was heard is from what was asked for: letters wrong, as a share
    a, b = (re.sub(r"[^a-z]", "", s.lower()) for s in (a, b)); p = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        q = [i]
        for j, y in enumerate(b, 1): q.append(min(p[j] + 1, q[-1] + 1, p[j - 1] + (x != y)))
        p = q
    return p[-1] / max(1, len(a))
todo = [j for j in jobs if (j["id"], j["voice"], j["text"]) not in done]; todo.sort(key=lambda j: j["leg"])  # a leg opens in the app when all of its sounds are there
if todo and not PACK:
    from voxcpm import VoxCPM
    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    os.makedirs("raw", exist_ok=True); os.makedirs("ref", exist_ok=True); m = VoxCPM.from_pretrained("vox", load_denoiser=False, optimize=False); sr = m.tts_model.sample_rate; wp = WhisperProcessor.from_pretrained("asr"); wm = WhisperForConditionalGeneration.from_pretrained("asr").eval(); wm.generation_config.forced_decoder_ids = None
    def hear(w):
        y = np.concatenate([np.zeros(4000), librosa.resample(w.astype("float32"), orig_sr=sr, target_sr=16000), np.zeros(6000)]).astype("float32")
        with torch.no_grad(): return wp.batch_decode(wm.generate(wp(y, sampling_rate=16000, return_tensors="pt").input_features, language="tl", task="transcribe", max_new_tokens=60), skip_special_tokens=True)[0]
    for k, d in WHO.items():
        if not os.path.exists(f"ref/{k}.wav"): torch.manual_seed(7); sf.write(f"ref/{k}.wav", trim(m.generate(text=d + "Magandang umaga sa inyong lahat. Kumain na ba kayo? Masarap ang ulam ngayon, kaya halina kayo at kumain tayo.", cfg_value=2.0, inference_timesteps=10), sr), sr)
    for j in todo:
        best = None
        for s in range(3):
            torch.manual_seed(11 + s * 17); w = trim(m.generate(text=j["text"], reference_wav_path=f"ref/{j['voice']}.wav", cfg_value=2.0, inference_timesteps=10, max_len=90), sr); h = hear(w); d = len(w) / sr
            c = off(j["text"], h) + (.5 if d > 1.4 and d / len(re.sub(r"\W", "", j["text"])) > .3 else 0) + (.5 if d < .2 else 0)
            if best is None or c < best[0]: best = (c, w, h, d, s)
            if c <= .13: break
        sf.write(f"raw/{j['id']}.{j['voice']}.wav", best[1], sr); d = {**j, "cer": round(best[0], 3), "heard": best[2], "dur": round(best[3], 2), "seed": best[4]}; done[(j["id"], j["voice"], j["text"])] = d; open("log.jsonl", "a", encoding="utf8").write(json.dumps(d, ensure_ascii=False) + "\n")

# ---- stress. VoxCPM2 says bukas (tomorrow) and bukas (open) alike, so the vowels are held longer or shorter to match the dictionary
def vowels(w, sr):
    h = int(sr * .005); f = int(sr * .02); e = librosa.feature.rms(y=w, frame_length=f, hop_length=h)[0]; z = librosa.feature.zero_crossing_rate(w, frame_length=f, hop_length=h)[0]; v = (e > e.max() * .22) & (z < 7040 / sr); runs = []; i = 0
    while i < len(v):
        j = i
        while j < len(v) and v[j]: j += 1
        if (j - i) * .005 > .035: runs.append((i * h, j * h))
        i = max(j, i + 1)
    return runs
def hold(x, f):  # room at the end, because the stretcher fails on some very short sounds
    n = int(len(x) * f); y = librosa.effects.time_stretch(np.concatenate([x, np.zeros(4096, x.dtype)]), rate=1 / f, n_fft=1024); return y[:n]
def lean(w, sr, run, l1, l2, pitch, loud, most=2.6):
    (a, b), (c, e) = run
    def part(x, sec, n, g): f = np.clip(sec * sr / len(x), 1 / most, most); x = hold(x, f) if abs(f - 1) > .03 and len(x) > 1024 else x; return librosa.effects.pitch_shift(x, sr=sr, n_steps=n) * g
    out = w[:a]; n = int(sr * .006)
    for p in (part(w[a:b], l1, pitch, loud), w[b:c], part(w[c:e], l2, -pitch, 2 - loud), w[e:]):
        if len(out) < n or len(p) < n: out = np.concatenate([out, p]); continue
        r = np.linspace(0, 1, n); out = np.concatenate([out[:-n], out[-n:] * (1 - r) + p[:n] * r, p[n:]])
    return out
OUT = ROOT + "/public/salin/voice/"; os.makedirs(OUT, exist_ok=True); clips = {}; leaned = []
def save(w, sr, name):
    sf.write("p.wav", w / max(1e-6, abs(w).max()) * .85, sr); subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", "p.wav", "-af", "loudnorm=I=-17:TP=-2:LRA=11", "-ar", "24000", "-ac", "1", "-b:a", "56k", OUT + name + ".mp3"], check=True); clips[name] = round(len(w) / sr, 2)
for j in jobs:
    if (j["id"], j["voice"], j["text"]) not in done: continue
    w, sr = sf.read(f"raw/{j['id']}.{j['voice']}.wav"); w = w.astype("float32"); run = vowels(w, sr) if j["kind"] in ("pair", "word") else []; name = f"{j['id']}.{j['voice']}"
    if j["kind"] == "pair":
        run = sorted(sorted(run, key=lambda q: q[0] - q[1])[:2])
        if len(run) != 2: print("no two vowels in", name); continue
        for side, long, short, pitch, loud in (("a", .205, .105, 1.4, 1.12), ("b", .215, .075, -1.4, .82)):  # measured afterwards, and pushed further until one vowel is clearly the longer
            best = None
            for k in (1, 1.2, 1.4, 1.6):
                y = lean(w, sr, run, *((long * k, short / k) if side == "a" else (short / k, long * k)), pitch, loud, 4); got = sorted(sorted(vowels(y, sr), key=lambda q: q[0] - q[1])[:2]); d = [b - a for a, b in got]; r = (d[0] / d[1] if side == "a" else d[1] / d[0]) if len(d) == 2 else 0
                if best is None or r > best[0]: best = (r, y)
                if r >= 1.5: break
            if best[0] < 1.3: print("stress is not clear in", j["id"], side, j["voice"], round(best[0], 2))
            save(best[1], sr, f"{j['id']}-{side}.{j['voice']}")
        continue
    beats = (j.get("say") or "").split("-")
    if len(beats) == 2 and len(run) == 2:
        d1, d2 = ((b - a) / sr for a, b in run); early = beats[0].isupper()
        if early and d1 < d2 * 1.15: w = lean(w, sr, run, max(d1, .185), min(d2, .14), .9, 1.08, 1.9); leaned.append(name)
        elif not early and d1 > d2 * .75: w = lean(w, sr, run, min(d1, .085), max(d2, .18), -.9, .9, 1.9); leaned.append(name)
    save(w, sr, name)
open(ROOT + "/lib/salin/clips.mjs", "w").write("// Made by scripts/salin-voices.py: how long each sound lasts, in seconds. The names are the files in public/salin/voice.\nexport const CLIPS = {\n" + "".join(f'  "{k}": {v},\n' for k, v in sorted(clips.items())) + "};\n")
print(len(clips), "sounds,", len(jobs) - len(done), "missing; stress moved in", " ".join(leaned)); print("worth a listen:", [(d["id"], d["voice"], d["heard"]) for d in done.values() if d["cer"] > .1])
