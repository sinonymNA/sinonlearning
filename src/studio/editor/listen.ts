// Hearing where the talking is in a recording. Done in this browser, once,
// when a take is saved; the result is kept in the storyboard as plain numbers.
import { speechSpans } from "../voice";

export async function hear(blob: Blob): Promise<{ samples: Float32Array; rate: number } | null> {
  try {
    const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await blob.arrayBuffer());
    const all = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));
    return { samples: all.length === 1 ? all[0] : all[0].map((v, i) => (v + all[1][i]) / 2), rate: audio.sampleRate };
  } catch {
    return null; // a format this browser plays but cannot open: captions fall back on the length of the words
  }
}
export async function speechIn(blob: Blob): Promise<[number, number][] | undefined> {
  const heard = await hear(blob), spans = heard && speechSpans(heard.samples, heard.rate);
  return spans?.length ? spans : undefined;
}
