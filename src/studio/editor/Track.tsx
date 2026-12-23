// The way a film is made, as a board game: six stones, and you on the one you
// have reached.
import { BookOpen, Check, Clapperboard, Images, MessageCircle, Mic, Send, type LucideIcon } from "lucide-react";
import type { Host, Pose } from "../host";
import { stepIds, steps, type StepId, type Walk } from "../path";
import { You } from "./You";

export const stepIcons: Record<StepId, LucideIcon> = { learn: BookOpen, tell: MessageCircle, choose: Images, build: Clapperboard, voice: Mic, publish: Send };
export const stepColour = (id: StepId) => `var(--${id})`;
const across = (i: number) => ((i + 0.5) / stepIds.length) * 100, down = [64, 40, 62, 42, 64, 38];

// A round wooden piece seen from a little above.
function Stone({ id, done, here, size }: { id: StepId; done: boolean; here: boolean; size: number }) {
  const Icon = done ? Check : stepIcons[id], on = done || here;
  return (
    <svg viewBox="0 0 100 66" width={size} height={size * 0.66} aria-hidden className="block overflow-visible">
      <ellipse cx={50} cy={46} rx={49} ry={22} fill="rgba(10,40,38,.16)" />
      <path d="M2 27v10a48 23 0 0 0 96 0V27z" fill={on ? stepColour(id) : "var(--line)"} />
      <path d="M2 27v10a48 23 0 0 0 96 0V27z" fill="#0B2524" opacity={on ? 0.28 : 0.1} />
      <ellipse cx={50} cy={26} rx={48} ry={23} fill={on ? stepColour(id) : "var(--paper)"} />
      <ellipse cx={50} cy={25} rx={38} ry={17.4} fill="none" stroke={on ? "#fff" : stepColour(id)} strokeOpacity={on ? 0.45 : 0.75} strokeWidth={2.4} />
      <g transform="translate(50 25) scale(1 .66)"><Icon x={-14} y={-14} width={28} height={28} strokeWidth={done ? 4 : 2.6} color={on ? "#fff" : stepColour(id)} style={on ? { filter: "drop-shadow(0 1px 0 rgba(0,0,0,.25))" } : undefined} /></g>
    </svg>
  );
}

export function Track({ walk, at, onGo, host, pose, wide, locked }: { walk?: Walk; at: StepId; onGo?: (id: StepId) => void; host?: Host | null; pose?: Pose; wide: boolean; locked?: (id: StepId) => boolean }) {
  const size = wide ? 104 : 54, tall = wide ? 236 : 158, me = stepIds.indexOf(at), top = (i: number) => (wide ? down[i] : 62) + (wide ? 12 : 6);
  const line = (to: number) => Array.from({ length: to + 1 }, (_, i) => i).map((i) => (i === 0 ? `M${across(0)} ${top(0)}` : `C${across(i) - 8} ${top(i - 1)} ${across(i - 1) + 8} ${top(i)} ${across(i)} ${top(i)}`)).join("");
  return (
    <nav aria-label="Steps" className="relative w-full select-none" style={{ height: tall }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 size-full">
        <path d={line(5)} fill="none" stroke="var(--strong)" strokeOpacity={0.22} strokeWidth={wide ? 7 : 4} strokeLinecap="round" strokeDasharray={wide ? "1 15" : "1 9"} vectorEffect="non-scaling-stroke" />
        {me > 0 && <path d={line(me)} fill="none" stroke="var(--strong)" strokeOpacity={0.75} strokeWidth={wide ? 7 : 4} strokeLinecap="round" strokeDasharray={wide ? "1 15" : "1 9"} vectorEffect="non-scaling-stroke" />}
      </svg>
      <ol>
        {stepIds.map((id, i) => {
          const here = id === at, done = !!walk?.done[id], shut = !onGo || !!locked?.(id);
          return (
            <li key={id} className="st-drop absolute" style={{ left: `${across(i)}%`, top: `${top(i)}%`, width: 0, height: 0, ["--i" as string]: i }}>
              <button type="button" disabled={shut} aria-current={here ? "step" : undefined} title={steps[id].ask} onClick={() => onGo?.(id)}
                className="group absolute flex -translate-x-1/2 flex-col items-center rounded-2xl enabled:cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--act)]" style={{ top: -size * 0.27 }}>
                <span className="block transition-transform duration-200 group-enabled:group-hover:-translate-y-1"><Stone id={id} done={done && !here} here={here} size={size} /></span>
                <span className={`display -mt-0.5 whitespace-nowrap leading-tight ${wide ? "text-[19px]" : "text-[13px]"} ${here || done ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>{steps[id].name}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <div key={at} aria-hidden className="st-piece pointer-events-none absolute" style={{ left: `${across(me)}%`, top: `${top(me)}%` }}>
        <span className="absolute bottom-0 block -translate-x-1/2" style={{ bottom: wide ? -10 : -5 }}><You host={host} pose={pose ?? steps[at].pose} size={wide ? 186 : 104} /></span>
      </div>
    </nav>
  );
}

// The same way as a strip, for the top of a room.
export function TrackBar({ walk, at, onGo, small }: { walk: Walk; at: StepId; onGo: (id: StepId) => void; small?: boolean }) {
  return (
    <nav aria-label="Steps" className="min-w-0">
      <ol className="flex items-center rounded-full bg-[var(--sunk)] p-1">
        {stepIds.map((id) => {
          const here = id === at, done = walk.done[id], Icon = done && !here ? Check : stepIcons[id];
          return (
            <li key={id}>
              <button type="button" aria-label={steps[id].name} aria-current={here ? "step" : undefined} title={`${steps[id].name}: ${steps[id].ask.toLowerCase()}`} onClick={() => onGo(id)}
                className={`flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-2 text-[12px] font-bold focus-visible:outline-2 focus-visible:outline-[var(--act)] ${here ? "bg-[var(--paper)] pr-3 text-[var(--ink)] shadow-sm" : "text-[var(--ink-2)] hover:bg-[var(--sunk-2)] hover:text-[var(--ink)]"}`}>
                <span className="flex size-[22px] items-center justify-center rounded-full" style={{ background: here || done ? stepColour(id) : "transparent", color: here || done ? "#fff" : "currentColor", boxShadow: here || done ? undefined : "inset 0 0 0 1.5px var(--line)" }}><Icon size={13} strokeWidth={done && !here ? 3.4 : 2.4} /></span>
                {!small && (here || !done) && <span className={here ? "" : "max-[1700px]:hidden"}>{steps[id].name}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
