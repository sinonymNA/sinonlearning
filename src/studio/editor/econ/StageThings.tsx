// The outlines of what is picked on an economics scene, with handles on a single one.
import { sceneAt } from "../../actions";
import { econOf, whereNow, type EScene } from "../../econ/edit";
import { booksOf } from "../../econ/model";
import { solve, type Graph, type Run } from "../../econ/graph";
import { graphRoom } from "../../scenes/econ/Graph";
import { fontPairs } from "../../themes";
import type { Place } from "../../econ/stage";
import type { Meta } from "../../schema";
import { useFrame, useStudio } from "../store";

// Where a graph stands in the picture, so that a curve can be taken hold of.
export const graphSpace = (g: Graph, p: Place, meta: Meta) => {
  const W = p.w * meta.width, H = p.h * meta.height, r = graphRoom(g, W, H, Math.min(meta.width, meta.height) / 1080, meta.height > meta.width, fontPairs[meta.fonts]);
  return { ...r, W, H, perX: (g.across.hi - g.across.lo) / (r.x1 - r.x0), perY: (g.up.hi - g.up.lo) / (r.y1 - r.y0) };
};
const holdAt = (r: Run | undefined, g: Graph) => { const seen = r?.pts.filter(([x, y]) => x >= g.across.lo && x <= g.across.hi && y >= g.up.lo && y <= g.up.hi) ?? []; return seen[Math.round((seen.length - 1) * 0.24)]; };

export function StageThings({ scene, grip }: { scene: EScene; grip: string }) {
  const { sb, player, things, thing } = useStudio(), now = sceneAt(sb, useFrame(player));
  if (sb.scenes[now.index]?.id !== scene.id) return null;
  return (
    <>
      {scene.objects.filter((o) => things.includes(o.id)).map((o) => {
        const p = whereNow(sb, scene, o, now.seconds);
        return (
          <div key={o.id} data-testid="thing" className={`pointer-events-none absolute border-2 ${o.locked ? "border-dashed" : ""} border-[var(--accent)] shadow-[0_0_0_1px_#2B2119]`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%`, transform: `translate(-50%, -50%) rotate(${p.rotation}deg)` }}>
            {thing && !o.locked && (
              <>
                {["-left-2 -top-2 cursor-nwse-resize", "-right-2 -top-2 cursor-nesw-resize", "-bottom-2 -left-2 cursor-nesw-resize", "-bottom-2 -right-2 cursor-nwse-resize"].map((c) => <span key={c} data-grip="thingSize" className={`pointer-events-auto ${grip} ${c}`} />)}
                {([["w", "-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize"], ["h", "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize"]] as const).map(([k, c]) => <span key={k} data-grip={`thing-${k}`} className={`pointer-events-auto ${grip} !size-2.5 ${c}`} />)}
                {o.kind === "graph" && !p.rotation && (() => {
                  const g = o, sp = graphSpace(g, p, sb.meta), s = solve(g, booksOf(econOf(sb)), g.scenario ?? scene.scenario);
                  return g.curves.filter((c) => !c.hidden).map((c) => { const q = holdAt(s.runs.get(c.id), g); return q && <span key={c.id} data-grip={`thing-curve:${c.id}`} data-testid={`curve-${c.id}`} title={`Drag to shift ${c.name || "the curve"}`} className={`pointer-events-auto ${grip} -translate-x-1/2 -translate-y-1/2 !rounded-full !bg-[var(--strong)] ${c.of === "y" ? "cursor-ew-resize" : "cursor-ns-resize"}`} style={{ left: `${((sp.x0 + (q[0] - g.across.lo) / sp.perX) / sp.W) * 100}%`, top: `${((sp.y1 - (q[1] - g.up.lo) / sp.perY) / sp.H) * 100}%` }} />; });
                })()}
                <span data-grip="thingTurn" className={`pointer-events-auto ${grip} -top-8 left-1/2 -translate-x-1/2 cursor-grab !bg-[var(--accent)]`} />
              </>
            )}
          </div>
        );
      })}
    </>
  );
}
