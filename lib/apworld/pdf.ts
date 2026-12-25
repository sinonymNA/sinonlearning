import { topicIds } from "./course.mjs";

/** The chosen topics as one PDF, cut out of the finished files of the units (public/apworld/pdf, made by scripts/apworld-files.mjs). In a unit's file the first page is the unit itself, and every topic has the next two. */
export async function guidePdf(topics: string[], covers: boolean): Promise<BlobPart> {
  const units = [...new Set(topics.map((t) => +t.split(".")[0]))].sort((a, b) => a - b), of = (u: number) => topicIds.filter((t) => t.startsWith(`${u}.`));
  const files = await Promise.all(units.map(async (u) => { const r = await fetch(`/apworld/pdf/unit-${u}.pdf`); if (!r.ok) throw new Error(`unit ${u}`); return r.arrayBuffer(); }));
  if (covers && units.length === 1 && of(units[0]).every((t) => topics.includes(t))) return files[0];
  const { PDFDocument } = await import("pdf-lib"), out = await PDFDocument.create();
  for (const [i, u] of units.entries()) {
    const from = await PDFDocument.load(files[i]), pages = of(u).flatMap((t, k) => (topics.includes(t) ? [1 + k * 2, 2 + k * 2] : []));
    for (const p of await out.copyPages(from, covers ? [0, ...pages] : pages)) out.addPage(p);
  }
  return (await out.save()) as BlobPart;
}
