// The sheet on screen, set as large as still fits one page, ready to print or
// save as a PDF.
import { useMemo, useRef, useState } from "react";
import { Printer, X } from "lucide-react";
import { sheetHtml } from "../sheet";
import { ChoiceField, iconButton, lime } from "./fields";
import { useStudio } from "./store";

export function SheetView({ onClose }: { onClose: () => void }) {
  const { sb } = useStudio();
  const [answers, setAnswers] = useState(false);
  const html = useMemo(() => sheetHtml(sb, answers), [sb, answers]);
  const frame = useRef<HTMLIFrameElement>(null);
  const asked = sb.scenes.some((s) => s.type === "question");
  function fit() {
    const doc = frame.current?.contentDocument, page = doc?.querySelector<HTMLElement>(".page");
    if (!doc || !page) return;
    for (let size = 15; size >= 8; size -= 0.5) {
      doc.documentElement.style.fontSize = size + "px";
      if (page.scrollHeight <= 11 * 96) break;
    }
  }
  return (
    <div role="dialog" aria-label="Source sheet" className="absolute inset-0 z-10 flex flex-col bg-[var(--paper)]">
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--line)] p-3">
        {asked && <ChoiceField label="" value={answers ? "yes" : "no"} options={[["no", "For students"], ["yes", "With answers"]]} onChange={(v) => setAnswers(v === "yes")} />}
        <span className="flex-1" />
        <button type="button" className={lime} onClick={() => frame.current?.contentWindow?.print()}><Printer size={15} /> Print or save as PDF</button>
        <button type="button" className={iconButton} aria-label="Close the sheet" onClick={onClose}><X size={18} /></button>
      </div>
      <iframe ref={frame} title="Source sheet" srcDoc={html} onLoad={fit} className="min-h-0 w-full flex-1 bg-[var(--paper)]" />
    </div>
  );
}
