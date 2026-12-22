// The narrator, off to one side so that the page never freezes. Runs the
// Kokoro voice model (Apache 2.0) on this device: words come in, sound goes
// out, and nothing is sent anywhere. The model file is fetched once.
import { KokoroTTS, env } from '/studio-voice/kokoro.js'

const MODEL = 'onnx-community/Kokoro-82M-v1.0-ONNX'
env.wasmPaths = new URL('/studio-voice/', self.location.origin).href
let tts, voices = new Map(), saying = null

const voice = (file) => {
  if (!voices.has(file)) voices.set(file, fetch(`/studio-voice/voices/${file}.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('A voice file is missing')))).then((b) => new Float32Array(b), (e) => { voices.delete(file); throw e }))
  return voices.get(file)
}
async function load({ best }) {
  const parts = new Map()
  const progress_callback = (p) => {
    if (p.status !== 'progress' || !p.total) return
    parts.set(p.file, [p.loaded, p.total])
    const all = [...parts.values()]
    postMessage({ op: 'progress', loaded: all.reduce((n, x) => n + x[0], 0), total: all.reduce((n, x) => n + x[1], 0) })
  }
  tts = await KokoroTTS.from_pretrained(MODEL, best ? { dtype: 'fp32', device: 'webgpu', progress_callback } : { dtype: 'q8', device: 'wasm', progress_callback })
  // Names have their sounds ready: put them where their marks are.
  const read = tts.tokenizer
  tts.tokenizer = (sounds, options) => read(sounds.replace(/\[\s*(\{+)\s*\]/g, (_, m) => saying.sounds[m.length - 1] ?? ''), options)
  // Two voices can be mixed: a voice is only a table of numbers.
  tts.generate_from_ids = async (ids, { speed }) => {
    const Tensor = ids.constructor, at = 256 * Math.min(Math.max(ids.dims.at(-1) - 2, 0), 509), style = new Float32Array(256)
    for (const [file, share] of saying.voices) (await voice(file)).slice(at, at + 256).forEach((v, i) => { style[i] += v * share })
    const { waveform } = await tts.model({ input_ids: ids, style: new Tensor('float32', style, [1, 256]), speed: new Tensor('float32', [speed], [1]) })
    return waveform.data
  }
}
let turn = Promise.resolve()
self.onmessage = ({ data }) => {
  turn = turn.then(async () => {
    try {
      if (data.op === 'load') {
        await load(data)
        return postMessage({ op: 'ready' })
      }
      saying = data
      const raw = await tts.generate(data.text, { voice: data.voices[0][0], speed: data.pace }), samples = new Float32Array(raw)
      postMessage({ op: 'said', id: data.id, samples, rate: 24000 }, [samples.buffer])
    } catch (e) {
      postMessage({ op: 'failed', id: data.id, message: String(e?.message ?? e) })
    }
  })
}
