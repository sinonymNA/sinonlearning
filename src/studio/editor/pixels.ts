// A small copy of a picture's pixels, for reading its colours. Nothing is sent anywhere.
export async function pixelsOf(url: string, most = 160): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  await img.decode();
  const k = Math.min(1, most / Math.max(img.naturalWidth || most, img.naturalHeight || most)), c = document.createElement("canvas");
  c.width = Math.max(1, Math.round((img.naturalWidth || most) * k));
  c.height = Math.max(1, Math.round((img.naturalHeight || most) * k));
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height).data;
}
