// The finished files that go out. A cut that has not changed since it was made
// is not made twice, so a send that failed can be tried again at once.
import { checkSupport, exportVideo, hasSound, slug } from "../exportVideo";
import type { Storyboard } from "../schema";

const kept = new Map<string, File>();
const keyOf = (sb: Storyboard, scale: number) => JSON.stringify([sb.meta, sb.econ, sb.scenes, scale]);
export const alreadyMade = (sb: Storyboard, scale: number) => kept.get(keyOf(sb, scale));
export async function makeFilm(sb: Storyboard, scale: number, signal: AbortSignal, onProgress: (p: number) => void): Promise<File> {
  const key = keyOf(sb, scale), had = kept.get(key);
  if (had) return had;
  const { format, problems } = await checkSupport(sb.meta.width, sb.meta.height, scale, !hasSound(sb));
  if (!format) throw new Error(`This browser cannot make the film. ${problems[0] ?? ""} An up-to-date Chrome or Edge on a computer can.`);
  const blob = await exportVideo(sb, { format, scale, signal, onProgress }), file = new File([blob], `${slug(sb.meta.title)}.${format.container}`, { type: blob.type.split(";")[0] || `video/${format.container}` });
  // Two films at most: they are large.
  if (kept.size > 1) kept.delete(kept.keys().next().value!);
  kept.set(key, file);
  return file;
}
