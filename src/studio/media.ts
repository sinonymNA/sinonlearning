// Uploaded clips, images and voiceovers live as object URLs in this tab only;
// nothing is sent anywhere. A blob: URL in a saved or pasted storyboard is
// dead once its tab is gone, so only URLs made here count as playable.
const live = new Set<string>();

export function addUpload(file: File): string {
  const url = URL.createObjectURL(file);
  live.add(url);
  return url;
}

export const isMissing = (url: string | undefined) => !!url && url.startsWith("blob:") && !live.has(url);
export const playable = (url: string | undefined) => (url && !isMissing(url) ? url : "");
