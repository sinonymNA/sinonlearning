// Picking land by hand. The map turns into a plain working copy: it stands
// still, nothing covers it, and moving round it never changes the real shot.
import { held, landNames, type Lands } from "../lands";
import type { Area, SceneOf } from "../schema";

export type Picking = { scene: string; i: number; step: number; whole: boolean; focusCoords: [number, number]; zoom: number };
type MapScene = SceneOf<"map">;

export const NEW = "#F0BE4E";
export function pickScene(s: MapScene, lands: Lands, p: Picking): MapScene {
  const plain = (a: Area, more: Partial<Area>): Area => ({ ...a, points: [], steps: [], at: 0, until: undefined, year: undefined, label: "", ...more });
  const areas = s.areas.flatMap((a, j) => {
    const sets = held(lands, a), now = j === p.i ? p.step + 1 : sets.length - 1, before = sets[now - 1] ?? [], ids = sets[now] ?? [];
    if (j !== p.i) return a.points.length && !ids.length ? [{ ...a, steps: [], at: 0, until: undefined }] : [plain(a, { lands: landNames(lands, ids), style: "claimed" })];
    const was = new Set(before), has = new Set(ids);
    // On a step: what was held already, what it wins, and what it loses.
    return p.step < 0 ? [plain(a, { lands: landNames(lands, ids), style: "held" })] : [
      plain(a, { lands: landNames(lands, ids.filter((i) => was.has(i))), style: "held" }),
      plain(a, { lands: landNames(lands, ids.filter((i) => !was.has(i))), style: "held", color: NEW }),
      plain(a, { lands: landNames(lands, before.filter((i) => !has.has(i))), style: "occupied" }),
    ];
  });
  return { ...s, areas, camera: "still", focusCoords: p.focusCoords, zoom: p.zoom, headline: undefined, subtitle: undefined, layers: [], shots: [], effects: [], clock: false, pins: s.pins.map((x) => ({ ...x, at: 0 })), routes: [], borders: "plain", voiceUrl: undefined, score: "keep" };
}
