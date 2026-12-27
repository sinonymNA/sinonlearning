// Who holds what, when. On a map where land has one holder at a time, whatever
// one side wins another loses in the same moment, so that nothing is held
// twice and nothing goes blank. Pure.
import { areaAt, HIDDEN, stepSpan, stepTimes } from "./clock.ts";
import { held, landIds, landNames, type Lands } from "./lands.ts";
import type { Area, SceneOf } from "./schema.ts";

type MapScene = SceneOf<"map">;
const owns = (a: Area) => a.style === "held" || a.style === "vassal"; // the others lie over somebody's land
export type Hold = { ids: number[]; at: number; span: number; grows: boolean };
const kept = new WeakMap<MapScene, { lands: Lands; list: Hold[][] }>();

export function holdings(s: MapScene, lands: Lands): Hold[][] {
  const had = kept.get(s);
  if (had?.lands === lands) return had.list;
  const own = s.areas.map((a, i): Hold[] => {
    if (!a.lands.length && !a.steps.length) return [];
    const times = [areaAt(s, i), ...stepTimes(s, i)], sets = held(lands, a);
    return sets.map((ids, k) => ({ ids, at: times[k], span: k ? stepSpan(times.slice(1), k - 1) : 1.1, grows: !k || ids.some((x) => !sets[k - 1].includes(x)) }));
  });
  const list = s.oneHolder ? turns(s, lands, own) : own;
  kept.set(s, { lands, list });
  return list;
}

function turns(s: MapScene, lands: Lands, own: Hold[][]): Hold[][] {
  const now = own.map(() => new Set<number>()), lost = own.map(() => new Set<number>()), out: Hold[][] = own.map(() => []);
  const events = own.flatMap((list, i) => list.map((h, k) => ({ i, k, h }))).filter((e) => e.h.at < HIDDEN).sort((a, b) => a.h.at - b.h.at || a.i - b.i);
  for (const { i, k, h } of events) {
    const won = k ? landIds(lands, s.areas[i].steps[k - 1].add) : h.ids;
    won.forEach((x) => lost[i].delete(x));
    const ids = [...new Set([...h.ids, ...won])].filter((x) => !lost[i].has(x)).sort((a, b) => a - b), fresh = ids.filter((x) => !now[i].has(x));
    out[i].push({ ...h, ids, grows: !k || fresh.length > 0 });
    now[i] = new Set(ids);
    if (!owns(s.areas[i])) continue;
    own.forEach((_, j) => {
      const taken = j === i || !owns(s.areas[j]) ? [] : fresh.filter((x) => now[j].has(x));
      if (!taken.length) return;
      taken.forEach((x) => { now[j].delete(x); lost[j].add(x); });
      // It lies under the winner's colour until that has run all the way over it.
      out[j].push({ ids: [...now[j]].sort((a, b) => a - b), at: h.at + h.span, span: 0.5, grows: false });
    });
  }
  return out.map((l) => l.sort((a, b) => a.at - b.at));
}

const bulk = (lands: Lands, ids: number[]) => ids.reduce((n, i) => { const [w, s, e, t] = lands.all[i].box; return n + (e - w) * (t - s) * Math.cos((((s + t) / 2) * Math.PI) / 180); }, 0);
// A state falls apart into the countries of today: one new territory for each,
// the largest first, all on one date.
export function breakUp(s: MapScene, lands: Lands, i: number, when: { year?: number; at?: number }, room = 24): Area[] {
  const last = holdings(s, lands)[i].at(-1)?.ids ?? [], mine = new Map<string, number[]>();
  for (const id of last) mine.set(lands.all[id].country, [...(mine.get(lands.all[id].country) ?? []), id]);
  return [...mine].sort((a, b) => bulk(lands, b[1]) - bulk(lands, a[1])).slice(0, Math.max(0, room - s.areas.length))
    .map(([label, ids]) => ({ label, lands: landNames(lands, ids), points: [], steps: [], style: "held", overSea: false, source: s.areas[i].source, ...when }));
}
