"use client";
// The page a writer writes on: paragraphs, quotations, small headings, breaks, italics, and notes that number themselves (the numbers are CSS counters, so they are always in reading order).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { baseKeymap, setBlockType, toggleMark, lift, wrapIn } from "prosemirror-commands";
import { closeHistory, history, redo, undo } from "prosemirror-history";
import { InputRule, ellipsis, emDash, inputRules, smartQuotes, textblockTypeInputRule, wrappingInputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import { Fragment, Schema, Slice, type Node as PMNode } from "prosemirror-model";
import { EditorState, Plugin, PluginKey, TextSelection, type Command } from "prosemirror-state";
import { Decoration, DecorationSet, EditorView } from "prosemirror-view";
import { MOST, NOTE, mends } from "@/lib/marginalia/dictation";
import { newId } from "@/lib/marginalia/store";
import { countWords, wordsIn, type Cite, type Node } from "@/lib/marginalia/model";

const attr = { default: "" };
export const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: { group: "block", content: "inline*", parseDOM: [{ tag: "p" }], toDOM: () => ["p", 0] },
    heading: { group: "block", content: "inline*", defining: true, parseDOM: [1, 2, 3, 4, 5, 6].map((n) => ({ tag: `h${n}` })), toDOM: () => ["h3", 0] },
    blockquote: { group: "block", content: "paragraph+", defining: true, parseDOM: [{ tag: "blockquote" }], toDOM: () => ["blockquote", 0] },
    horizontal_rule: { group: "block", parseDOM: [{ tag: "hr" }], toDOM: () => ["hr"] },
    text: { group: "inline" },
    hard_break: { group: "inline", inline: true, selectable: false, parseDOM: [{ tag: "br" }], toDOM: () => ["br"] },
    cite: { group: "inline", inline: true, atom: true, attrs: { id: attr, src: attr, page: attr, say: attr, claim: attr }, parseDOM: [{ tag: "sup[data-cite]", getAttrs: (d) => { try { const a = JSON.parse((d as HTMLElement).dataset.cite!); return { id: String(a.id ?? ""), src: String(a.src ?? ""), page: String(a.page ?? ""), say: String(a.say ?? ""), claim: String(a.claim ?? "") }; } catch { return false; } } }], toDOM: (n) => ["sup", { "data-cite": JSON.stringify(n.attrs), class: "mg-note", role: "button", "aria-label": "Note" }] },
  },
  marks: { em: { parseDOM: [{ tag: "i" }, { tag: "em" }, { style: "font-style=italic" }], toDOM: () => ["em", 0] }, strong: { parseDOM: [{ tag: "strong" }, { tag: "b", getAttrs: (d) => (/normal|400/.test((d as HTMLElement).style.fontWeight) ? false : null) }, { style: "font-weight", getAttrs: (v) => (/^(bold|[6-9]00)$/.test(String(v)) ? null : false) }], toDOM: () => ["strong", 0] } },
});
const { paragraph, heading, blockquote, horizontal_rule, hard_break, cite } = schema.nodes, { em, strong } = schema.marks;
const rules = inputRules({ rules: [...smartQuotes, ellipsis, emDash, wrappingInputRule(/^>\s$/, blockquote), textblockTypeInputRule(/^#{1,3}\s$/, heading), new InputRule(/^(?:\*\*\*|---|—-)$/, (s, _m, from, to) => { const $f = s.doc.resolve(from); return $f.parent.type === paragraph && $f.depth === 1 ? s.tr.replaceWith($f.before(), $f.after(), [horizontal_rule.create(), paragraph.create()]).setSelection(TextSelection.create(s.tr.replaceWith($f.before(), $f.after(), [horizontal_rule.create(), paragraph.create()]).doc, $f.before() + 2)) : (void to, null); })] });
const quote: Command = (s, d, v) => (s.selection.$from.node(-1)?.type === blockquote ? lift(s, d) : wrapIn(blockquote)(s, d, v)), head: Command = (s, d) => (s.selection.$from.parent.type === heading ? setBlockType(paragraph)(s, d) : setBlockType(heading)(s, d));
const breakLine: Command = (s, d) => { d?.(s.tr.replaceSelectionWith(hard_break.create()).scrollIntoView()); return true; }, rule: Command = (s, d) => { if (s.selection.$from.depth !== 1) return false; const at = s.selection.$from.after(), tr = s.tr.insert(at, [horizontal_rule.create(), paragraph.create()]); d?.(tr.setSelection(TextSelection.create(tr.doc, at + 2)).scrollIntoView()); return true; };

/** What came in since the last time dictation was put right, and the words that were changed then (each remembers what stood there). */
type Said = { fresh: [number, number][]; fixed: DecorationSet }; const said = new PluginKey<Said>("said"), join = (r: [number, number][]) => r.filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]).reduce<[number, number][]>((o, x) => { const l = o[o.length - 1]; if (l && x[0] <= l[1] + 1) l[1] = Math.max(l[1], x[1]); else o.push([x[0], x[1]]); return o; }, []);
const listen = () => new Plugin<Said>({ key: said, state: { init: () => ({ fresh: [], fixed: DecorationSet.empty }), apply: (tr, v) => {
  const m = tr.getMeta(said) as { heard?: [number, number][]; add?: Decoration[]; drop?: Decoration[]; clear?: boolean } | undefined; if (!tr.docChanged && !m) return v; if (tr.getMeta("outside")) return { fresh: [], fixed: DecorationSet.empty };
  let fresh = v.fresh.map(([a, b]) => [tr.mapping.map(a, -1), tr.mapping.map(b, 1)] as [number, number]), fixed = m?.clear ? DecorationSet.empty : v.fixed.map(tr.mapping, tr.doc);
  if (!m && !tr.getMeta("paste") && !tr.getMeta("brought") && !tr.getMeta("history$") && tr.getMeta("uiEvent") !== "drop") tr.mapping.maps.forEach((map, i) => map.forEach((_a, _b, from, to) => { const rest = tr.mapping.slice(i + 1); fresh.push([rest.map(from, -1), rest.map(to, 1)]); }));
  if (m?.heard) fresh = fresh.filter(([a, b]) => !m.heard!.some(([x, y]) => a < y && b > x)); if (m?.drop) fixed = fixed.remove(m.drop); if (m?.add) fixed = fixed.add(tr.doc, m.add); return { fresh: join(fresh), fixed };
} }, props: { decorations: (s) => said.getState(s)?.fixed } });
export type Fixed = { id: string; old: string; text: string };
export type Hold = { claim: string };
export type PageRef = { heard: () => { paras: string[]; before: string }; mend: (mine: string[], right: string[]) => number; fixed: () => Fixed[]; putBack: (id: string) => void; leave: () => void; focus: () => void; hold: () => Hold; insert: (c: Omit<Cite, "id" | "claim">, claim: string) => void; quote: (text: string, c: Omit<Cite, "id" | "claim">) => void; change: (id: string, more: Partial<Cite> | null) => void; run: (what: "em" | "strong" | "quote" | "head" | "rule" | "undo" | "redo") => void; show: (text: string) => boolean };
type Props = { doc: Node; label: string; hint: string; onChange: (doc: Node, typed: number) => void; onCite: () => void; onNote: (c: Cite) => void; onFocus?: () => void; bubble?: boolean };
const make = (doc: Node) => { try { const d = schema.nodeFromJSON(doc); d.check(); return d; } catch { return schema.nodeFromJSON({ type: "doc", content: [{ type: "paragraph" }] }); } };
const say = (n: PMNode, a: number, b: number) => n.textBetween(a, b, " ", "").replace(/\s+/g, " ").trim();

const Page = forwardRef<PageRef, Props>(function Page(props, ref) {
  const box = useRef<HTMLDivElement>(null), view = useRef<EditorView | null>(null), live = useRef(props), sent = useRef<Node>(props.doc), held = useRef<{ at: number; claim: string } | null>(null), [tip, setTip] = useState<{ x: number; y: number } | null>(null); useEffect(() => { live.current = props; });
  useEffect(() => {
    const ghost = new Plugin({ props: { decorations: (s) => { const d = s.doc; return d.childCount === 1 && d.firstChild!.type === paragraph && !d.firstChild!.content.size ? DecorationSet.create(d, [Decoration.node(0, d.firstChild!.nodeSize, { class: "mg-ghost", "data-hint": live.current.hint })]) : null; } } });
    const plugins = [rules, keymap({ "Mod-z": undo, "Mod-y": redo, "Shift-Mod-z": redo, "Mod-i": toggleMark(em), "Mod-b": toggleMark(strong), "Shift-Enter": breakLine, "Mod-k": () => { live.current.onCite(); return true; }, "Shift-Mod-.": quote, Backspace: (s, d) => { const { $cursor } = s.selection as TextSelection; return !!$cursor && $cursor.parentOffset === 0 && $cursor.parent.type === heading ? setBlockType(paragraph)(s, d) : false; } }), keymap(baseKeymap), history({ newGroupDelay: 700 }), ghost, listen()];
    const v = new EditorView(box.current!, {
      state: EditorState.create({ doc: make(live.current.doc), plugins }), attributes: { class: "mg-prose", role: "textbox", "aria-multiline": "true", "aria-label": live.current.label, spellcheck: "true", autocapitalize: "sentences" },
      dispatchTransaction(tr) {
        const old = v.state.doc, next = v.state.apply(tr); v.updateState(next); place(); if (!tr.docChanged || tr.getMeta("outside")) return; const doc = next.doc.toJSON() as Node; sent.current = doc; const grew = countWords(next.doc.textBetween(0, next.doc.content.size, "\n", "")) - countWords(old.textBetween(0, old.content.size, "\n", "")), brought = tr.getMeta("paste") || tr.getMeta("brought") || tr.getMeta("uiEvent") === "drop"; live.current.onChange(doc, tr.getMeta(said) || (brought && grew > 0) ? 0 : grew); if (v.hasFocus() && !brought) requestAnimationFrame(clear);
      },
      transformPasted: (sl) => { const walk = (f: Fragment): Fragment => { const out: PMNode[] = []; f.forEach((n) => out.push(n.type === cite ? cite.create({ ...n.attrs, id: newId() }) : n.isText ? n : n.copy(walk(n.content)))); return Fragment.from(out); }; return new Slice(walk(sl.content), sl.openStart, sl.openEnd); },
      handleClickOn: (_v, _p, n) => { if (n.type !== cite) return false; live.current.onNote(n.attrs as Cite); return true; },
      handleDOMEvents: { focus: () => { live.current.onFocus?.(); return false; }, blur: () => { setTimeout(() => setTip(null), 180); return false; } },
      handleScrollToSelection: () => false,
    });
    // The line being written never hides behind the bar, or behind the bar and a phone's keyboard.
    const clear = () => { const bar = document.querySelector(".mg-tray")?.getBoundingClientRect(); if (!bar || view.current !== v) return; const under = v.coordsAtPos(v.state.selection.head).bottom + 18 - bar.top; if (under > 0 && bar.top > 120) (scroller() ?? window).scrollBy(0, under); };
    const scroller = () => { const m = box.current?.closest<HTMLElement>(".mg-sheet"); return m && getComputedStyle(m).overflowY === "auto" ? m : null; };
    const place = () => { const s = v.state.selection; if (s.empty || !v.hasFocus() || live.current.bubble === false || !say(v.state.doc, s.from, s.to)) return setTip(null); const a = v.coordsAtPos(s.to), b = box.current!.getBoundingClientRect(); setTip({ x: Math.max(70, Math.min(b.width - 70, a.left - b.left)), y: a.bottom - b.top + 8 }); };
    view.current = v; return () => { v.destroy(); view.current = null; };
  }, []);
  useEffect(() => { const v = view.current; if (!v || props.doc === sent.current) return; sent.current = props.doc; const d = make(props.doc); if (d.eq(v.state.doc)) return; const tr = v.state.tr.replaceWith(0, v.state.doc.content.size, d.content).setMeta("outside", true).setMeta("addToHistory", false); v.dispatch(tr); }, [props.doc]);
  useImperativeHandle(ref, () => ({
    /** The paragraphs to put right: the ones selected, or else what came in since last time, or else the one with the cursor. Somebody else's words in a long quotation are left alone. */
    heard: () => {
      const v = view.current!, { from, to, empty } = v.state.selection, d = v.state.doc, fresh = said.getState(v.state)!.fresh, take = (want: [number, number][]) => { const got: { t: string; at: number }[] = []; d.descendants((n, pos, up) => { if (!n.isTextblock) return true; if (up?.type !== blockquote && n.textContent.trim() && want.some(([a, b]) => (a === b ? a <= pos + n.nodeSize - 1 && b >= pos + 1 : a < pos + n.nodeSize - 1 && b > pos + 1))) got.push({ t: n.textBetween(0, n.content.size, "", NOTE), at: pos }); return false; }); return got; };
      let list = take(!empty ? [[from, to]] : fresh.length ? fresh : [[from, to]]), size = 0; list = list.reverse().filter((x) => (size += x.t.length) <= MOST).slice(0, 60).reverse(); return { paras: list.map((x) => x.t), before: list.length ? say(d, 0, list[0].at).slice(-900) : "" };
    },
    /** Puts the corrections in, each only where the paragraph still reads as it did when it was sent. */
    mend: (mine, right) => {
      const v = view.current!, d = v.state.doc, tr = v.state.tr, add: { from: number; to: number; old: string; text: string }[] = [], done: [number, number][] = [], left = mine.map((m, i) => ({ m, r: right[i] }));
      d.descendants((n, pos, up) => { if (!n.isTextblock) return true; if (up?.type === blockquote) return false; const k = left.findIndex((x) => x.m === n.textBetween(0, n.content.size, "", NOTE)); if (k < 0) return false; const [{ m, r }] = left.splice(k, 1); done.push([pos, pos + n.nodeSize]); for (const x of mends(m, r)) add.push({ ...x, from: pos + 1 + x.from, to: pos + 1 + x.to }); return false; });
      for (const x of [...add].reverse()) if (x.text) tr.insertText(x.text, x.from, x.to); else tr.delete(x.from, x.to);
      const deco = add.filter((x) => x.text).map((x) => { const a = tr.mapping.map(x.from, -1); return Decoration.inline(a, a + x.text.length, { class: "mg-mended" }, { id: newId(), old: x.old, text: x.text }); });
      const f = tr.mapping; v.dispatch(closeHistory(tr).setMeta(said, { clear: true, add: deco, heard: done.map(([a, b]) => [f.map(a), f.map(b)]) })); return add.length;
    },
    fixed: () => said.getState(view.current!.state)!.fixed.find().sort((a, b) => a.from - b.from).map((x) => ({ id: x.spec.id, old: x.spec.old, text: view.current!.state.doc.textBetween(x.from, x.to, " ", "") })),
    putBack: (id) => { const v = view.current!, x = said.getState(v.state)!.fixed.find(undefined, undefined, (s) => s.id === id)[0]; if (x) v.dispatch(v.state.tr.insertText(x.spec.old, x.from, x.to).setMeta(said, { drop: [x] })); },
    leave: () => { const v = view.current; if (v) v.dispatch(v.state.tr.setMeta(said, { clear: true })); },
    focus: () => view.current?.focus(),
    /** Remembers where the note goes and what it stands behind, before the citation box takes the keyboard. */
    hold: () => {
      const v = view.current!, { from, to, empty, $to } = v.state.selection, d = v.state.doc, p = $to.parent, start = $to.start(); let at = to; const text = (a: number, b: number) => d.textBetween(a, b, "", "\u0001");
      if (!empty) while (at > from && /\s/.test(text(at - 1, at))) at--; while (at < start + p.content.size && /[.,;:!?”’"')\]\u0001]/.test(text(at, at + 1))) at++;
      const before = say(d, start, at), claim = empty ? before.split(/(?<=[.!?]["”’)]*)\s+/).pop() ?? "" : say(d, from, to); held.current = { at, claim: claim.slice(0, 1500) }; return { claim: held.current.claim };
    },
    insert: (c, claim) => { const v = view.current!, at = Math.min(held.current?.at ?? v.state.selection.to, v.state.doc.content.size), $p = v.state.doc.resolve(at), pos = $p.parent.inlineContent ? at : TextSelection.near($p, -1).to; const tr = v.state.tr.insert(pos, cite.create({ ...c, id: newId(), claim })); v.dispatch(tr.setSelection(TextSelection.create(tr.doc, pos + 1)).scrollIntoView()); v.focus(); held.current = null; },
    quote: (text, c) => { const v = view.current!, note = cite.create({ ...c, id: newId(), claim: text.slice(0, 1500) }), long = countWords(text) >= 80; if (long) { const $f = v.state.selection.$from, at = $f.after(1), tr = v.state.tr.insert(at, blockquote.create(null, text.split(/\n+/).filter(Boolean).map((t, i, a) => paragraph.create(null, i === a.length - 1 ? [schema.text(t), note] : [schema.text(t)])))); v.dispatch(tr.setMeta("brought", true).scrollIntoView()); } else { const to = v.state.selection.to; v.dispatch(v.state.tr.insert(to, [schema.text(`“${text.replace(/\s+/g, " ").trim().replace(/[“"]([^”"]*)[”"]/g, "‘$1’")}”`), note]).setMeta("brought", true).scrollIntoView()); } v.focus(); },
    change: (id, more) => { const v = view.current; if (!v) return; let done = false; v.state.doc.descendants((n, pos) => { if (!done && n.type === cite && n.attrs.id === id) { done = true; v.dispatch(more ? v.state.tr.setNodeMarkup(pos, null, { ...n.attrs, ...more }) : v.state.tr.delete(pos, pos + 1)); } return !done; }); },
    run: (what) => { const v = view.current!; const c: Record<string, Command> = { em: toggleMark(em), strong: toggleMark(strong), quote, head, rule, undo, redo }; c[what](v.state, v.dispatch, v); v.focus(); },
    show: (text) => { const v = view.current!, want = text.replace(/\s+/g, " ").trim(); let hit: [number, number] | null = null; v.state.doc.descendants((n, pos) => { if (hit || !n.isTextblock) return !hit; let s = ""; const at: number[] = []; n.forEach((c, off) => { if (c.isText) for (let i = 0; i < c.text!.length; i++) { s += c.text![i]; at.push(pos + 1 + off + i); } }); const k = s.indexOf(want); if (k >= 0) hit = [at[k], at[k + want.length - 1] + 1]; return false; }); if (!hit) return false; v.dispatch(v.state.tr.setSelection(TextSelection.create(v.state.doc, hit[0], hit[1]))); v.focus(); const y = v.coordsAtPos(hit[0]).top, m = box.current!.closest<HTMLElement>(".mg-sheet"), inner = m && getComputedStyle(m).overflowY === "auto" ? m : null; (inner ?? window).scrollTo({ top: (inner ? inner.scrollTop : scrollY) + y - innerHeight * 0.35, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); return true; },
  }), []);
  return <div className="mg-page" ref={box}>{tip && <button type="button" className="mg-tip" style={{ left: tip.x, top: tip.y }} onPointerDown={(e) => e.preventDefault()} onClick={() => { setTip(null); live.current.onCite(); }}>Cite this <kbd>Ctrl K</kbd></button>}</div>;
});
export default Page;
export const emptyPage = (d: Node) => !wordsIn(d);
