/**
 * The same pictures in a plainer box. A phone writes a film's list of contents at the very end of the file, and some browsers never find it there.
 * This puts the list first and leaves the sound out. The pictures are copied as they are, here on the device.
 */
export async function repack(film: Blob): Promise<Blob> {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output } = await import("mediabunny");
  const input = new Input({ source: new BlobSource(film), formats: ALL_FORMATS }), target = new BufferTarget();
  try {
    const job = await Conversion.init({ input, output: new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target }), audio: { discard: true }, showWarnings: false });
    if (!job.utilizedTracks.some((t) => t.type === "video")) throw new Error("no pictures in it");
    await job.execute(); return new Blob([target.buffer!], { type: "video/mp4" });
  } finally { input.dispose(); }
}
