// Out Loud's ear: turns talking into words on this device, off to one side so
// the page never freezes. Whisper base, English (OpenAI, Apache 2.0). Sound
// comes in, words go out, nothing is sent anywhere. Fetched once, about 80 MB.
import { pipeline, env } from '/studio-voice/transformers.js'

env.allowLocalModels = false
env.backends.onnx.wasm.wasmPaths = new URL('/studio-voice/', self.location.origin).href
let ear, turn = Promise.resolve()
async function load() {
  const parts = new Map()
  ear = await pipeline('automatic-speech-recognition', 'onnx-community/whisper-base.en', {
    device: 'wasm', dtype: 'q8',
    progress_callback: (p) => {
      if (p.status !== 'progress' || !p.total) return
      parts.set(p.file, [p.loaded, p.total])
      postMessage({ op: 'progress', loaded: [...parts.values()].reduce((n, x) => n + x[0], 0) })
    },
  })
}
self.onmessage = ({ data }) => {
  turn = turn.then(async () => {
    try {
      if (data.op === 'load') { await load(); return postMessage({ op: 'ready' }) }
      const { text } = await ear(data.samples)
      postMessage({ op: 'heard', id: data.id, text })
    } catch (e) { postMessage({ op: 'failed', id: data.id, message: String(e?.message ?? e) }) }
  })
}
