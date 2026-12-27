// The command box. Everything the studio can do, by typing it: "map of
// Boston", "longer", "tense music", "gold coin", "scene 4".
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { withLook, withScene } from "../actions";
import { score, wishes } from "../ask";
import { plans, planned } from "../battle";
import { mapFor } from "../script";
import { pack, packUrl } from "../pack";
import { effects, groundKinds, iconNames, marks, newLayer, transitions, withAspect, type Scene, type SceneType } from "../schema";
import { fontPairIds, fontPairs, themeIds, themes, type Theme } from "../themes";
import { trackIds, tracks } from "../tracks";
import { iconButton } from "./fields";
import { countryList, effectNames, transitionNames } from "./forms";
import { markNames, markShape } from "./panels";
import { tidyBoard } from "../tidy";
import { kinds, titleOf } from "./Timeline";
import { useStudio } from "./store";

export type Command = { name: string; also?: string; group: string; run: () => void };
export type Outside = { name: string; also?: string; run: () => void }[];

export function Commands({ outside, onClose }: { outside: Outside; onClose: () => void }) {
  const s = useStudio();
  const { sb, scene, layer } = s;
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const all = useMemo<Command[]>(() => {
    const group = (name: string, items: { name: string; also?: string; run: () => void }[]) => items.map((c) => ({ ...c, group: name }));
    const tidy = () => {
      const { board, fixed } = tidyBoard(sb);
      if (!fixed.length) return s.say("Nothing is out of place.");
      s.update(() => board);
      s.say(`${fixed.length} thing${fixed.length > 1 ? "s" : ""} put right: ${[...new Set(fixed.map((f) => f.what))].join(", ")}. Undo puts ${fixed.length > 1 ? "them" : "it"} back.`);
    };
    return [
      ...group("Do", [
        { name: "Play or pause", also: "stop watch space", run: () => s.player.current?.toggle() },
        { name: "Play from the start", also: "beginning watch whole video", run: () => { s.player.current?.seekTo(0); s.player.current?.play(); } },
        { name: "Tidy the whole episode", also: "fix clean align spacing layout design contrast readable", run: tidy },
        { name: "Split the scene here", also: "cut divide playhead", run: s.split },
        { name: layer ? "Duplicate this layer" : "Duplicate this scene", also: "copy again double", run: s.duplicate },
        { name: layer ? "Delete this layer" : "Delete this scene", also: "remove bin trash", run: s.remove },
        { name: "Undo", also: "back oops revert", run: s.undo },
        { name: "Redo", also: "forward again", run: s.redo },
        ...(layer?.kind === "image" ? [{ name: "Pop it", also: "sticker outline cartoon", run: s.pop }] : []),
        { name: sb.meta.captions === "off" ? "Turn captions on" : "Turn captions off", also: "subtitles words", run: () => s.setMeta({ captions: sb.meta.captions === "off" ? "pop" : "off" }) },
        ...(scene.type === "map" ? [{ name: "New territory", also: "borders empire kingdom land country colony pick", run: () => s.startPicking(null) }, { name: "Draw round a territory", also: "borders outline", run: () => s.startPicking(null, -1, true) }, { name: "Draw a route", also: "journey march army trade stops path arrow", run: () => s.startSketch("route") }, { name: "Draw a front line", also: "war trench battle line army", run: () => s.startSketch("front") }, { name: "Divide land along a line", also: "cut partition treaty parallel split border", run: () => s.startSketch("cut") }] : []),
        ...(scene.type === "battle" ? [...Object.entries(plans).map(([id, p]) => ({ name: `Battle plan: ${p.name}`, also: `${p.about} war army`, run: () => s.setScene({ units: planned(scene, id).units, phases: planned(scene, id).phases, ground: planned(scene, id).ground }, "") })), ...groundKinds.map((g, i) => ({ name: `Draw a ${g} on the field`, also: "ground terrain land battle", run: () => s.startSketch("ground", null, i) }))] : []),
        ...(["16:9", "9:16", "1:1"] as const).filter((a) => a !== sb.meta.aspectRatio).map((a) => ({ name: { "16:9": "Make it wide", "9:16": "Make it tall", "1:1": "Make it square" }[a], also: { "16:9": "16:9 youtube landscape", "9:16": "9:16 vertical short reel tiktok phone portrait", "1:1": "1:1 instagram" }[a], run: () => s.update((x) => withAspect(x, a)) })),
        ...outside,
      ]),
      ...group("Add a scene", (Object.keys(kinds) as SceneType[]).map((k) => ({ name: `${kinds[k].name} scene`, also: kinds[k].about, run: () => s.addScene(k) }))),
      ...group("Go to", sb.scenes.map((x, i) => ({ name: `${i + 1}. ${titleOf(x)}`, also: x.narrationText, run: () => s.select(x.id) }))),
      ...group("Look", themeIds.map((id) => ({ name: themes[id].name, also: `theme style look colours world ${(themes[id] as Theme).about ?? ""}`, run: () => s.update((x) => withLook(x, id)) }))),
      ...group("Fonts", fontPairIds.map((id) => ({ name: `${fontPairs[id].name} fonts`, also: "type lettering " + ("era" in fontPairs[id] ? (fontPairs[id] as { era?: string }).era : ""), run: () => s.setMeta({ fonts: id }) }))),
      ...group("Music", [...trackIds.map((id) => ({ name: `${tracks[id].name} music`, also: `soundtrack song ${tracks[id].about}`, run: () => s.setMeta({ score: id, musicUrl: undefined, musicName: undefined }) })), { name: "No music", also: "soundtrack off silence", run: () => s.setMeta({ score: "none", musicUrl: undefined, musicName: undefined }) }]),
      ...group("Atmosphere here", effects.map((e) => ({ name: effectNames[e], also: "effect weather atmosphere", run: () => s.setScene({ effects: scene.effects.includes(e) ? scene.effects.filter((x) => x !== e) : [...scene.effects, e] }) }))),
      ...group("Arrive with", transitions.map((t) => ({ name: transitionNames[t], also: "transition between scenes", run: () => s.setScene({ transition: t }) }))),
      ...group("Cut-outs", pack.map((c) => ({ name: c.name, also: `picture cutout sticker ${c.group}`, run: () => s.placeMedia({ url: packUrl(c), type: "image", name: c.name, aspect: c.aspect, credit: c.credit }, "layer") }))),
      ...group("Marks", marks.map((m) => ({ name: `Draw: ${markNames[m]}`, also: "mark hand-drawn", run: () => s.addLayer(newLayer("mark", { shape: m, aspect: markShape[m], enter: "draw", x: 0.5, y: 0.45, w: 0.2 })) }))),
      ...group("Icons", iconNames.map((n) => ({ name: `${n[0].toUpperCase() + n.slice(1)} icon`, also: "symbol", run: () => s.addLayer(newLayer("icon", { icon: n, x: 0.5, y: 0.45, w: 0.09 })) }))),
    ];
  }, [s, sb, scene, layer, outside]);

  const shown = useMemo<Command[]>(() => {
    if (!query.trim()) return all.filter((c) => c.group === "Do").slice(0, 9);
    const wished = wishes(query, countryList()).flatMap((w): Command[] => {
      const group = "Do";
      if (w.kind === "text") return [{ group, name: `Put “${w.text}” on this scene`, run: () => s.addLayer(newLayer("text", { text: w.text, x: 0.5, y: 0.45, w: 0.6, size: 0.09 })) }];
      if (w.kind === "scene") return sb.scenes[w.n - 1] ? [{ group: "Go to", name: `Scene ${w.n}: ${titleOf(sb.scenes[w.n - 1])}`, run: () => s.select(sb.scenes[w.n - 1].id) }] : [];
      if (w.kind === "map") return [{ group: "Add a scene", name: `Map of ${w.place.name}`, run: () => s.addScenes([mapFor([w.place], "", { headline: w.place.name })]) }];
      if (w.kind === "pin") return scene.type === "map" ? [{ group, name: `Pin ${w.place.name} on this map`, run: () => s.setScene({ pins: [...scene.pins, { label: w.place.name, coords: w.place.coords, style: "dot" }] }, "") }] : [];
      const to = Math.round(Math.min(120, Math.max(1, w.to ?? scene.durationInSeconds + (w.by ?? 0))) * 10) / 10;
      return to === scene.durationInSeconds ? [] : [{ group, name: `Make this scene ${to} seconds long`, also: "", run: () => s.update((x) => withScene(x, scene.id, (y) => ({ ...y, durationInSeconds: to }) as Scene)) }];
    });
    const found = all.map((c) => ({ c, n: score(query, c.name, c.also) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => x.c);
    // A place by itself could be a scene title too, so close matches keep their lead.
    const strong = found.filter((c) => score(query, c.name) >= 3);
    return [...strong, ...wished, ...found.filter((c) => !strong.includes(c))].slice(0, 12);
  }, [all, query, s, sb, scene]);

  const go = (c: Command | undefined) => {
    if (!c) return;
    onClose();
    c.run();
  };
  const move = (by: number) => {
    const next = (at + by + shown.length) % Math.max(1, shown.length);
    setAt(next);
    list.current?.children[next]?.scrollIntoView({ block: "nearest" });
  };
  return (
    <dialog ref={dialog} aria-label="Do anything" onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} className="mx-auto mt-[max(4vh,1rem)] max-h-[80dvh] w-[min(560px,94vw)] overflow-hidden rounded-2xl bg-[var(--paper)] p-0 text-[var(--ink)] shadow-2xl backdrop:bg-[var(--strong)]/40 lg:mt-[12vh]">
      <div className="flex items-center gap-2 border-b border-[var(--line)] px-4">
        <Search size={18} className="shrink-0 text-[var(--act-ink)]" />
        <input
          autoFocus role="combobox" aria-expanded aria-controls="commands" aria-activedescendant={shown.length ? `command-${at}` : undefined} aria-label="What do you want to do?" placeholder="Map of Boston, longer, tense music, gold coin…" value={query}
          onChange={(e) => { setQuery(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") move(1);
            else if (e.key === "ArrowUp") move(-1);
            else if (e.key === "Enter") go(shown[at]);
            else return;
            e.preventDefault();
          }}
          className="min-w-0 flex-1 bg-transparent py-3.5 text-base focus:outline-none"
        />
      </div>
      <ul ref={list} id="commands" role="listbox" aria-label="Commands" className="max-h-[60dvh] overflow-y-auto p-2">
        {shown.map((c, i) => (
          <li key={c.group + c.name + i} id={`command-${i}`} role="option" aria-selected={i === at} onPointerMove={() => setAt(i)} onClick={() => go(c)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 text-[15px] lg:min-h-0 lg:text-sm ${i === at ? "bg-[var(--tint)] font-semibold" : ""}`}>
            <span className="min-w-0 truncate">{c.name}</span> <span className="shrink-0 text-xs font-normal text-[var(--ink-2)]">{c.group}</span>
          </li>
        ))}
        {!shown.length && <li className="px-3 py-4 text-sm text-[var(--ink-2)]">Nothing goes by that name. Try a place, a sound, a look or a thing.</li>}
      </ul>
    </dialog>
  );
}
export const CommandsButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className={iconButton + " lg:!w-auto lg:gap-2 lg:border lg:border-[var(--line)] lg:px-3 lg:text-xs lg:font-semibold"} aria-label="Do anything" title="Do anything (Ctrl+K)" onClick={onClick}>
    <Search size={18} className="lg:size-3.5" /> <span className="hidden lg:inline">Do anything</span> <kbd className="hidden font-sans text-[var(--ink-2)] lg:inline">Ctrl K</kbd>
  </button>
);
