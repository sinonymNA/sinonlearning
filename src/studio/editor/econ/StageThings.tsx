// The outlines of what is picked on an economics scene, with handles on a single one.
import { sceneAt } from "../../actions";
import { whereNow, type EScene } from "../../econ/edit";
import { useFrame, useStudio } from "../store";

export function StageThings({ scene, grip }: { scene: EScene; grip: string }) {
  const { sb, player, things, thing } = useStudio(), now = sceneAt(sb, useFrame(player));
  if (sb.scenes[now.index]?.id !== scene.id) return null;
  return (
    <>
      {scene.objects.filter((o) => things.includes(o.id)).map((o) => {
        const p = whereNow(sb, scene, o, now.seconds);
        return (
          <div key={o.id} data-testid="thing" className={`pointer-events-none absolute border-2 ${o.locked ? "border-dashed" : ""} border-[#F0BE4E] shadow-[0_0_0_1px_#2B2119]`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%`, transform: `translate(-50%, -50%) rotate(${p.rotation}deg)` }}>
            {thing && !o.locked && (
              <>
                {["-left-2 -top-2 cursor-nwse-resize", "-right-2 -top-2 cursor-nesw-resize", "-bottom-2 -left-2 cursor-nesw-resize", "-bottom-2 -right-2 cursor-nwse-resize"].map((c) => <span key={c} data-grip="thingSize" className={`pointer-events-auto ${grip} ${c}`} />)}
                {([["w", "-right-1.5 top-1/2 -translate-y-1/2 cursor-ew-resize"], ["h", "-bottom-1.5 left-1/2 -translate-x-1/2 cursor-ns-resize"]] as const).map(([k, c]) => <span key={k} data-grip={`thing-${k}`} className={`pointer-events-auto ${grip} !size-2.5 ${c}`} />)}
                <span data-grip="thingTurn" className={`pointer-events-auto ${grip} -top-8 left-1/2 -translate-x-1/2 cursor-grab !bg-[#F0BE4E]`} />
              </>
            )}
          </div>
        );
      })}
    </>
  );
}
