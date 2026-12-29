// The editor's shared state: the storyboard with its undo history, what is
// selected, and the actions panels and shortcuts have in common.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type ReactNode, type RefObject } from "react";
import type { PlayerRef } from "@remotion/player";
import { groundKinds, blankScene, newLayer, sceneFrames, sceneStarts, type Area, type Layer, type Meta, type Scene, type SceneOf, type SceneType, type Storyboard } from "../schema";
import { phaseNow, planned, restOf } from "../battle";
import { insertScenes, moveScene, removeScene, copyScene, popIt, sceneAt, splitScene, withLayer, withMeta, withScene } from "../actions";
import { creditsOf } from "../credits";
import { freshId, laid, putAt } from "../strips";
import { placePiece, type Piece } from "../kit";
import { arrivesAt } from "../econ/stage";
import { isFull } from "../keep";
import { makeRoom, remember } from "../versions";
import { landsNow, loadLands } from "../geo";
import { landInside, withLand } from "../lands";
import { followed } from "../scenes/follow";
import type { Picking } from "./picking";
import { addObject, before, duplicateObjects, isEcon, placed, restTime, removeObjects, whereNow, withEcon, withObject } from "../econ/edit";
import type { Econ, Obj, ObjKind } from "../econ/schema";
import { diveTimes } from "../sound";
import { isNote } from "../type";
import { bringIn, dropSearches, linksOf, swapLinks } from "../links";
import { searchIn } from "../search";
import type { Snipping } from "./Scissors";
import type { Tubing } from "./Tube";
import { tubeId } from "../tube";
import { addMedia, kindOf, playable, refOf, rescue, saveProject, type MediaItem } from "../media";

type History = { past: Storyboard[]; now: Storyboard; next: Storyboard[]; key: string; at: number };
type Action = { do: "set"; sb: Storyboard; key: string; at: number } | { do: "undo" } | { do: "redo" } | { do: "all"; f: (sb: Storyboard) => Storyboard };
function reduce(h: History, a: Action): History {
  if (a.do === "undo") return h.past.length ? { past: h.past.slice(0, -1), now: h.past[h.past.length - 1], next: [h.now, ...h.next], key: "", at: 0 } : h;
  if (a.do === "redo") return h.next.length ? { past: [...h.past, h.now], now: h.next[0], next: h.next.slice(1), key: "", at: 0 } : h;
  // Something true of every version, such as a picture that has arrived: no step of its own.
  if (a.do === "all") return { ...h, past: h.past.map(a.f), now: a.f(h.now), next: h.next.map(a.f) };
  if (a.sb === h.now) return h;
  // Typing in one field, one drag, or one go at tapping along, is one step back.
  const same = a.key !== "" && a.key === h.key && (a.at - h.at < 900 || a.key.startsWith("tap"));
  return { past: same ? h.past : [...h.past.slice(-99), h.now], now: a.sb, next: [], key: a.key, at: a.at };
}

export type Media = { url: string; type: "image" | "video"; name: string; aspect?: number; credit?: string; seconds?: number };
// A line drawn on the map: a journey, a front line or one of its moves, a cut.
export type Sketched = { what: "route" | "front" | "cut" | "ground"; i: number | null; step: number };
export type Notice = { text: string; bad?: boolean; look?: boolean }; // look: with the way to the pictures
type Studio = {
  sb: Storyboard;
  scene: Scene;
  layer: Layer | null;
  player: RefObject<PlayerRef | null>;
  notice: Notice | null;
  saved: boolean;
  picks: object; // a new one every time something is picked
  canUndo: boolean;
  canRedo: boolean;
  pinning: boolean; // the next click on the map drops a pin
  setPinning: (on: boolean) => void;
  aiming: number | null; // the next click is where the camera goes: a new move (-1) or this one
  setAiming: (shot: number | null) => void;
  outline: [number, number][] | null; // the territory being sketched on the map
  setOutline: (points: [number, number][] | null) => void;
  unit: string | null; // the unit picked on a battlefield
  pickUnit: (id: string | null) => void;
  things: string[]; // the objects picked in an economics scene
  thing: Obj | null; // when just one is picked
  pickThings: (ids: string[], seek?: boolean) => void;
  setThing: (p: Partial<Obj> | ((o: Obj) => Obj), key?: string, id?: string) => void;
  addThing: (kind: ObjKind, more?: Record<string, unknown>) => void;
  setEcon: (f: (e: Econ) => Econ, key?: string) => void;
  nudge: (dx: number, dy: number) => void;
  loop: [number, number] | null; // frames played round and round
  toggleLoop: () => void;
  mark: () => void; // a marker at the playhead
  guides: boolean; // thirds and safe edges over the picture
  setGuides: (on: boolean) => void;
  clean: boolean; // only the picture: no panels, no handles
  setClean: (on: boolean) => void;
  place: (p: Piece) => void; // a saved piece, onto this scene or after it
  go: (sb: Storyboard, scene: string, things?: string[], seconds?: number) => void; // a finished edit, and where to look afterwards
  showPhase: (k: number) => void; // the battle at rest in a phase; -1 is the start
  sketch: Sketched | null; // what the outline is for, when it is not land
  startSketch: (what: Sketched["what"], i?: number | null, step?: number) => void;
  dropSketch: () => void;
  closeOutline: (asDrawn?: boolean) => void; // on to real land, or just as it was drawn
  picking: Picking | null; // choosing land on the map, for a territory or one of its changes
  startPicking: (i: number | null, step?: number, draw?: boolean) => void;
  setPicking: (p: Partial<Picking>) => void;
  pickLand: (ids: number[], add: boolean, key?: string) => void;
  stopPicking: () => void;
  snipping: Snipping | null; // the picture under the scissors
  tubing: Tubing | null; // a YouTube clip being chosen
  setTubing: (t: Tubing | null) => void;
  setSnipping: (s: Snipping | null) => void;
  pop: () => void;
  hunt: { words: string } | null; // what to look for in the free pictures
  find: (words: string) => void;
  say: (text: string, bad?: boolean) => void;
  bringLinks: (again?: boolean) => void; // tries the picture links in the episode
  addLink: (link: string) => Promise<void>; // a picture by its address, on this scene
  checking: boolean; // the pictures are being looked over
  setChecking: (on: boolean) => void;
  fetching: number; // how many are on their way
  fresh: boolean; // a film that has just been opened, waiting on its first picture for somebody to press Play
  setFresh: (on: boolean) => void;
  hush: () => void;
  undo: () => void;
  redo: () => void;
  update: (f: (sb: Storyboard) => Storyboard, key?: string) => void;
  setMeta: (p: Partial<Meta>, key?: string) => void;
  setScene: (p: object, key?: string, id?: string) => void;
  setLayer: (p: object, key?: string, id?: string) => void;
  select: (sceneId: string, layerId?: string | null, seek?: boolean) => void;
  addScene: (type: SceneType, more?: object) => void;
  addScenes: (scenes: Scene[]) => void;
  addLayer: (layer: Layer) => void;
  duplicate: () => void;
  remove: () => void;
  split: () => void;
  peek: (from: number, seconds: number) => void; // plays a moment of the selected scene, then stops
  reorder: (id: string, to: number) => void;
  placeMedia: (m: Media, as?: "layer" | "scene" | "main", at?: { x: number; y: number }) => void;
  addFiles: (files: File[], at?: { x: number; y: number }) => Promise<void>;
};
const Ctx = createContext<Studio | null>(null);
export const useStudio = () => {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStudio outside the editor");
  return s;
};

// The names on the last credits card, so that they are typed once.
const MAKERS = "studio:makers";
function makers(): object {
  try {
    const people = JSON.parse(localStorage.getItem(MAKERS) ?? "null");
    return Array.isArray(people) && people.length ? { people } : {};
  } catch {
    return {};
  }
}
export function keepMakers(people: { role: string; name: string }[]) {
  try {
    localStorage.setItem(MAKERS, JSON.stringify(people));
  } catch {} // a private window: they are typed again next time
}

// Scenes with a picture of their own.
export const hasMain = (s: Scene): s is Extract<Scene, { mediaUrl: string }> => "mediaUrl" in s;

export function StudioProvider({ id, first, hello, waiting = false, children }: { id: string; first: Storyboard; hello?: string; waiting?: boolean; children: ReactNode }) {
  const [h, dispatch] = useReducer(reduce, { past: [], now: first, next: [], key: "", at: 0 });
  const [picked, setPicked] = useState<{ scene: string; layer: string | null }>({ scene: first.scenes[0].id, layer: null });
  const [notice, setNotice] = useState<Notice | null>(hello ? { text: hello } : null);
  const [savedAs, setSavedAs] = useState<Storyboard>(first);
  const [pinning, setPinning] = useState(false);
  const [aiming, setAiming] = useState<number | null>(null);
  const [outline, setOutline] = useState<[number, number][] | null>(null);
  const [unit, setUnit] = useState<string | null>(null);
  const [fresh, setFresh] = useState(waiting);
  const [things, setThings] = useState<string[]>([]);
  const [loop, setLoop] = useState<[number, number] | null>(null);
  const [guides, setGuides] = useState(false);
  const [clean, setClean] = useState(false);
  const [sketch, setSketch] = useState<Sketched | null>(null);
  const [landing, setPickedLand] = useState<Picking | null>(null);
  const [snipping, setSnipping] = useState<Snipping | null>(null);
  const [tubing, setTubing] = useState<Tubing | null>(null);
  const [hunt, setHunt] = useState<{ words: string } | null>(null);
  const player = useRef<PlayerRef>(null);
  const freshest = useRef<{ of: Storyboard; now: Storyboard }>({ of: first, now: first });
  const sb = h.now;
  const scene = sb.scenes.find((s) => s.id === picked.scene) ?? sb.scenes[0];
  const layer = scene.layers.find((l) => l.id === picked.layer) ?? null;

  // Kept half a second after the last change, and at once when the app is put
  // away. If it fails it goes on trying, with a copy in the small storage.
  const [failed, setFailed] = useState(0);
  const latest = useRef({ sb, savedAs });
  useEffect(() => {
    latest.current = { sb, savedAs };
  });
  const keepIt = useCallback(async () => {
    const { sb, savedAs } = latest.current, p = { id, updated: Date.now(), storyboard: sb };
    if (sb === savedAs) return;
    try {
      await saveProject(p).catch(async (e) => {
        if (!isFull(e) || !(await makeRoom())) throw e;
        await saveProject(p);
      });
      setSavedAs(sb);
      setFailed((n) => (n && setNotice({ text: "Saved again. Nothing was lost.", bad: false }), 0));
      void remember(id, sb).catch(() => {});
    } catch (e) {
      const safe = rescue(p);
      setFailed((n) => n + 1);
      setNotice({ bad: true, text: isFull(e) ? "This phone or computer is out of space, so the episode is not saving. Delete a few clips, or use Export, then Project file." : safe ? "Saving is not working right now, so your words and scenes are in a spare copy. It keeps trying by itself." : "This browser is not saving. Use Export, then Project file, to keep your work." });
    }
  }, [id]);
  useEffect(() => {
    if (sb === savedAs) return;
    const t = setTimeout(() => void keepIt(), 500 + Math.min(20000, failed * 3000));
    return () => clearTimeout(t);
  }, [sb, savedAs, failed, keepIt]);
  useEffect(() => {
    const away = () => void keepIt();
    document.addEventListener("visibilitychange", away);
    window.addEventListener("pagehide", away);
    return () => {
      document.removeEventListener("visibilitychange", away);
      window.removeEventListener("pagehide", away);
    };
  }, [keepIt]);

  // Links that a chatbot's answer came with, or that were typed in: each is
  // tried once, and the picture takes the link's place in every version.
  const [fetching, setFetching] = useState(0), [checking, setChecking] = useState(false);
  const tried = useRef(new Set<string>());
  const bringLinks = useCallback((again = false) => {
    if (again) tried.current.clear();
    const links = linksOf(latest.current.sb).filter((l) => !tried.current.has(l));
    if (!links.length) return;
    links.forEach((l) => tried.current.add(l));
    setFetching((n) => n + links.length);
    void (async () => {
      let wrong = "", came = 0;
      const missed: string[] = [];
      await Promise.all(links.map(async (l) => {
        try {
          const got = new Map([[l, await bringIn(l)]]);
          came++;
          tried.current.delete(l); // it may come again, in a new version of the file
          dispatch({ do: "all", f: (x) => swapLinks(x, got) });
        } catch (e) {
          if (searchIn(l) && navigator.onLine) missed.push(l); else wrong = (e as Error).message;
        }
        setFetching((n) => n - 1);
      }));
      if (missed.length) dispatch({ do: "all", f: (x) => dropSearches(x, missed) });
      const lost = links.length - came - missed.length, looked = links.filter((l) => searchIn(l)).length;
      if (looked && !lost) return setNotice({ look: true, text: [came && `${came} picture${came > 1 ? "s" : ""} found and put in. A search can bring the wrong one.`, missed.length && `${missed.length} ${missed.length > 1 ? "places are" : "place is"} waiting for you to choose, because nothing found was close enough.`].filter(Boolean).join(" ") });
      setNotice(lost
        ? { bad: true, text: `${came ? `${came} picture${came > 1 ? "s" : ""} came in. ` : ""}${lost} link${lost > 1 ? "s" : ""} could not be copied. ${lost > 1 ? "" : wrong + " "}The Coach says which, and you can drop the picture in by hand.` }
        : { text: `${came} picture${came > 1 ? "s" : ""} came in from ${came > 1 ? "their links" : "its link"}.` });
    })();
  }, []);
  useEffect(() => {
    const t = setTimeout(() => bringLinks(), 700); // not while a link is still being typed
    return () => clearTimeout(t);
  }, [sb, bringLinks]);

  const here = useRef<Studio | null>(null);
  const peeking = useRef<() => void>(() => {});
  useEffect(() => () => peeking.current(), []);
  const say = useCallback((text: string, bad = false) => setNotice({ text, bad }), []);
  useEffect(() => {
    if (!notice || notice.bad || notice.look) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const value = useMemo<Studio>(() => {
    // Two changes in one go build on each other.
    const update: Studio["update"] = (f, key = "") => {
      const next = f(freshest.current.of === sb ? freshest.current.now : sb);
      freshest.current = { of: sb, now: next };
      dispatch({ do: "set", sb: next, key, at: Date.now() });
    };
    const seekTo = (board: Storyboard, sceneId: string, seconds?: number) => {
      const i = board.scenes.findIndex((s) => s.id === sceneId);
      const p = player.current;
      if (i < 0 || !p) return;
      const n = sceneFrames(board.scenes[i], board.meta.fps);
      // Far enough in that the scene's entrance is over.
      p.seekTo(sceneStarts(board)[i] + Math.min(n - 1, Math.round(seconds === undefined ? n * 0.72 : seconds * board.meta.fps)));
    };
    const apply = (next: Storyboard, sceneId: string, layerId: string | null = null, seconds?: number) => {
      dispatch({ do: "set", sb: next, key: "", at: Date.now() });
      setPicked({ scene: sceneId, layer: layerId });
      setTimeout(() => seekTo(next, sceneId, seconds), 60); // once the player knows the new length
    };
    const addScenes: Studio["addScenes"] = (added) => apply(insertScenes(sb, scene.id, added), added[0].id);
    const addLayer: Studio["addLayer"] = (l) => {
      const now = player.current ? sceneAt(sb, player.current.getCurrentFrame()) : null;
      const here = now && sb.scenes[now.index].id === scene.id ? now.seconds : 0;
      const start = l.start !== 0.3 ? l.start : Math.max(0.3, Math.min(Math.round(here * 10) / 10, scene.durationInSeconds * 0.4));
      apply(withScene(sb, scene.id, (s) => ({ ...s, layers: [...s.layers, { ...l, start }] })), scene.id, l.id, Math.min(scene.durationInSeconds - 0.1, start + 1));
    };
    // Each picture gets at least a second and a bit of its own.
    const addPhotos = (list: Media[]) => {
      if (scene.type !== "photos") return;
      const items = [...scene.items, ...list.map((m) => ({ mediaUrl: m.url, mediaType: m.type, mediaName: m.name, aspect: Math.min(5, Math.max(0.2, m.aspect ?? 1.33)), caption: "", credit: m.credit }))];
      if (items.length > 12) say("A photo scene holds twelve. Add another scene for the rest.");
      const kept = items.slice(0, 12);
      apply(withScene(sb, scene.id, (s) => ({ ...s, items: kept, durationInSeconds: Math.max(s.durationInSeconds, Math.round((kept.length * 1.2 + 1.8) * 2) / 2) }) as Scene), scene.id);
    };
    const placeMedia: Studio["placeMedia"] = (m, as, at) => {
      const main = hasMain(scene);
      if (scene.type === "photos" && !as?.match(/layer|scene/)) return addPhotos([m]);
      // Scenes that are waiting for a picture take it; on the others it is added on top.
      const waiting = main && !playable(scene.mediaUrl) && !(scene.type === "framedClip" && scene.tube) && (scene.type === "framedClip" || scene.type === "dive" || scene.type === "document" || scene.type === "quote" || scene.type === "battle" || scene.backdrop === "picture");
      const kind = as ?? (waiting && !at ? "main" : "layer");
      const source = { mediaUrl: m.url, mediaType: m.type, mediaName: m.name };
      if (kind === "main" && main) {
        // A dive needs time to get in, and then for the clip itself.
        const long = scene.type === "dive" && m.type === "video" && m.seconds ? { durationInSeconds: Math.min(120, Math.max(scene.durationInSeconds, Math.round(diveTimes(scene).clear + Math.min(m.seconds, 10)))) } : {};
        const more = scene.type === "document" ? { aspect: Math.min(5, Math.max(0.2, m.aspect ?? 0.77)), ...(isNote(scene.caption) ? { caption: "" } : {}), ...(m.credit && !scene.sourceLabel ? { sourceLabel: m.credit } : {}) } : scene.type === "framedClip" || scene.type === "dive" ? { startFromSeconds: 0, ...(scene.type === "framedClip" ? { aspect: m.aspect } : {}), ...(isNote(scene.caption) ? { caption: "" } : {}), ...long, ...(m.credit ? { sourceLabel: m.credit } : {}) } : scene.type === "title" || scene.type === "canvas" ? { backdrop: "picture" } : {};
        return apply(withScene(sb, scene.id, (s) => ({ ...s, ...source, ...more, ...(s.type === "framedClip" ? { tube: undefined } : {}) }) as Scene), scene.id);
      }
      if (kind === "scene") {
        const seconds = m.type === "video" && m.seconds ? Math.min(12, Math.max(2, Math.round(m.seconds * 2) / 2)) : 5;
        return addScenes([blankScene("framedClip", { ...source, aspect: m.aspect, durationInSeconds: seconds, sourceLabel: m.credit ?? "" })]);
      }
      const aspect = m.aspect ?? 1;
      const [fw, fh] = [sb.meta.width, sb.meta.height];
      const w = Math.min(0.42, (0.55 * fh * aspect) / fw);
      const cut = /\.(png|svg|webp)$/i.test(m.name) || m.url.startsWith("/studio/");
      addLayer(newLayer("image", { ...source, aspect, w, x: at?.x ?? (scene.type === "title" && fw > fh ? 0.78 : 0.5), y: at?.y ?? (scene.type === "title" && fw < fh ? 0.61 : 0.45), // clear of a title's words
        style: cut ? "plain" : "print", rotation: cut ? 0 : -2 }));
    };
    const addFiles: Studio["addFiles"] = async (files, at) => {
      const good = files.filter((f) => kindOf(f.type, f.name));
      if (files.length > good.length) say(`${files.length - good.length} file${files.length - good.length > 1 ? "s were" : " was"} skipped: only pictures, video and sound can be added.`, true);
      const added: MediaItem[] = [];
      for (const f of good) {
        try {
          added.push(await addMedia(f, f.name || "Pasted picture.png"));
        } catch (e) {
          say((e as Error).message, true);
        }
      }
      const seen = added.filter((m) => m.type !== "audio");
      const sound = added.find((m) => m.type === "audio");
      if (sound) {
        update((x) => withMeta(x, { musicUrl: refOf(sound), musicName: sound.name }));
        say(`${sound.name} is now the background music. For a voiceover, use the Sound panel.`);
      }
      const media = seen.map((m): Media => ({ ...m, type: m.type as "image" | "video", url: refOf(m) }));
      if (seen.length && scene.type === "photos") addPhotos(media);
      else if (seen.length === 1) placeMedia(media[0], undefined, at);
      // Several at once become one scene each, in order.
      else if (seen.length > 1)
        addScenes(seen.map((m) => blankScene("framedClip", { mediaUrl: refOf(m), aspect: m.aspect, mediaType: m.type, mediaName: m.name, durationInSeconds: m.type === "video" && m.seconds ? Math.min(12, Math.max(2, Math.round(m.seconds))) : 4 })));
    };
    const addLink: Studio["addLink"] = async (link) => {
      if (tubeId(link)) return setTubing({ link }); // a video is not copied: its times are chosen
      setFetching((n) => n + 1);
      try {
        const got = await bringIn(link);
        (here.current ?? { placeMedia }).placeMedia(got); // on the episode as it is by now
      } catch (e) {
        say(`${(e as Error).message} Save the picture and drop it here instead.`, true);
      } finally {
        setFetching((n) => n - 1);
      }
    };
    const peek: Studio["peek"] = (from, seconds) => {
      peeking.current();
      const begin = sceneStarts(sb)[sb.scenes.indexOf(scene)] + Math.round(from * sb.meta.fps);
      const first = Math.max(0, begin), last = begin + Math.round(seconds * sb.meta.fps);
      // A moment later, once the change being shown has reached the player.
      const wait = setTimeout(() => {
        const p = player.current;
        if (!p) return;
        const stop = () => {
          const now = p.getCurrentFrame();
          if (now >= last || now < first - 2) peeking.current();
        };
        // Pressing pause takes over from here.
        const done = () => {
          p.removeEventListener("frameupdate", stop);
          p.removeEventListener("pause", done);
          peeking.current = () => {};
        };
        peeking.current = () => {
          done();
          p.pause();
        };
        p.seekTo(first);
        p.play();
        p.addEventListener("frameupdate", stop);
        p.addEventListener("pause", done);
      }, 90);
      peeking.current = () => clearTimeout(wait);
    };
    const picking = landing && scene.id === landing.scene && scene.type === "map" && scene.areas[landing.i] && landing.step < scene.areas[landing.i].steps.length ? landing : null;
    const editArea = (i: number, f: (a: Area) => Area, key = "") => update((x) => withScene(x, scene.id, (s) => (s.type === "map" ? { ...s, areas: s.areas.map((a, j) => (j === i ? f(a) : a)) } : s)), key);
    const stopPicking = () => {
      setPickedLand(null);
      setOutline(null);
      setSketch(null);
      // Nothing was picked: there is no territory.
      if (picking) update((x) => withScene(x, scene.id, (s) => (s.type === "map" && s.areas.some((a) => !a.lands.length && !a.points.length && !a.steps.length) ? { ...s, areas: s.areas.filter((a) => a.lands.length || a.points.length || a.steps.length) } : s)));
    };
    const mine = isEcon(scene) ? scene.objects : [], chosen = mine.filter((o) => things.includes(o.id)).map((o) => o.id), secondsIn = () => { const now = player.current && sceneAt(sb, player.current.getCurrentFrame()); return now && sb.scenes[now.index].id === scene.id ? now.seconds : scene.durationInSeconds * 0.72; };
    return {
      things: chosen, thing: chosen.length === 1 ? (mine.find((o) => o.id === chosen[0]) ?? null) : null,
      pickThings: (ids, seek = false) => {
        setPicked({ scene: scene.id, layer: null });
        setFresh(false);
        setThings(ids);
        const o = mine.find((x) => x.id === ids[0]);
        // What is picked has to be on screen, and still, to be moved.
        if (seek && o && isEcon(scene) && !player.current?.isPlaying()) seekTo(sb, scene.id, restTime(sb, scene, o, secondsIn()));
      },
      setThing: (p, key, tid = chosen[0]) => tid && update((x) => withObject(x, scene.id, tid, (o) => (typeof p === "function" ? p(o) : ({ ...o, ...p } as Obj))), tid + (key ?? (typeof p === "function" ? "" : Object.keys(p).join()))),
      addThing: (kind, more) => {
        const base = isEcon(scene) ? sb : insertScenes(sb, scene.id, [blankScene("econ")]), target = isEcon(scene) ? scene.id : base.scenes.find((x) => !sb.scenes.includes(x))!.id, [next, made] = addObject(base, target, kind, more);
        apply(next, target);
        setThings([made]);
      },
      loop, guides, setGuides, clean, setClean,
      toggleLoop: () => {
        if (loop) return setLoop(null);
        // Around what is picked, with a breath before it; otherwise the whole scene.
        const from = sceneStarts(sb)[sb.scenes.indexOf(scene)], max = scene.durationInSeconds, picked = chosen.map((tid) => arrivesAt(scene as never, isEcon(scene) ? before(sb, scene.id) : null, mine.find((o) => o.id === tid)!)), start = layer ? layer.start : picked.length ? Math.min(...picked) : null;
        const [a, b] = start === null ? [0, max] : [Math.max(0, start - 0.6), Math.min(max, (picked.length ? Math.max(...picked) : start) + 2.4)], range: [number, number] = [from + Math.round(a * sb.meta.fps), from + Math.round(b * sb.meta.fps)];
        setLoop(range);
        player.current?.seekTo(range[0]);
        player.current?.play();
      },
      mark: () => {
        const t = (player.current?.getCurrentFrame() ?? 0) / sb.meta.fps;
        if (laid(sb, "markers").some((m) => Math.abs(m.from - t) < 0.02)) return say("There is a marker here already.");
        update((x) => putAt(x, "markers", [{ from: t, it: { id: freshId("m", x.scenes.flatMap((y) => y.markers.map((m) => m.id))), at: t, name: "" } }], true));
        say("Marker set. Click it to give it a name; things on the timeline snap to it.");
      },
      place: (p) => {
        const onto = p.scene || isEcon(scene) ? sb : insertScenes(sb, scene.id, [blankScene("econ")]), target = onto === sb ? scene.id : onto.scenes.find((x) => !sb.scenes.includes(x))!.id, [next, at, ids] = placePiece(onto, target, p);
        apply(next, at);
        setThings(ids);
      },
      setEcon: (f, key) => update((x) => withEcon(x, f), key ? "econ" + key : ""),
      nudge: (dx, dy) => { if (isEcon(scene)) { const t = secondsIn(), tall = sb.meta.height > sb.meta.width; update((x) => chosen.reduce((y, tid) => withObject(y, scene.id, tid, (o) => { if (o.locked) return o; const at = whereNow(sb, scene, o, t); return placed(o, t, tall, { x: at.x + dx, y: at.y + dy }); }), x), "nudge"); } },
      go: (next, sid, ids = [], seconds) => { apply(next, sid, null, seconds); setThings(ids); },
      sb, scene, layer, player, notice, pinning, setPinning, aiming, setAiming, outline, setOutline, snipping, setSnipping, tubing, setTubing, peek,
      closeOutline: (asDrawn) => {
        setOutline(null);
        setSketch(null);
        if (sketch?.what === "ground" && outline && scene.type === "battle") {
          const kind = groundKinds[sketch.step] ?? "river", area = !["river", "road", "wall"].includes(kind), i = sketch.i;
          if (outline.length < (area ? 3 : 2)) return say(area ? "An area needs at least three points." : "A line needs at least two points.");
          return update((x) => withScene(x, scene.id, (s) => (s.type !== "battle" ? s : { ...s, ground: i === null ? [...s.ground, { kind, label: "", points: outline }].slice(0, 40) : s.ground.map((g, k) => (k === i ? { ...g, points: outline } : g)) })));
        }
        if (sketch && outline && scene.type === "map") {
          if (outline.length < 2) return say("A line needs at least two points.");
          const { what, i, step } = sketch, m = scene, put = (p: Partial<typeof m>) => update((x) => withScene(x, m.id, (s) => ({ ...s, ...p }) as Scene));
          if (what === "route") {
            const way = { from: outline[0], via: outline.slice(1, -1).slice(0, 24), to: outline[outline.length - 1] };
            return put({ routes: i === null ? [...m.routes, { ...way, style: "solid", arrow: true, bend: 0.22, traveller: "none" }] : m.routes.map((r, k) => (k === i ? { ...r, ...way } : r)) });
          }
          if (what === "front") {
            if (i === null) return put({ fronts: [...m.fronts, { label: "", points: outline, steps: [], flip: false, ground: true }] });
            const last = [m.fronts[i].year, ...m.fronts[i].steps.map((x) => x.year)].findLast((y) => y !== undefined);
            return put({ fronts: m.fronts.map((x, k) => (k !== i ? x : step < 0 ? { ...x, points: outline } : step < x.steps.length ? { ...x, steps: x.steps.map((y, n) => (n === step ? { ...y, points: outline } : y)) } : { ...x, steps: [...x.steps, { points: outline, ...(last === undefined ? {} : { year: last + 1 }) }] })) });
          }
          const had = landsNow(m.cuts)?.all.length, cuts = [...m.cuts, { line: outline }];
          if (landsNow(cuts)?.all.length === had) return say("That line does not run right across any land. Start and end it outside the land you want to divide.");
          put({ cuts });
          return say("Divided. Each half can be picked on its own now.");
        }
        const lands = landsNow(scene.type === "map" ? scene.cuts : []);
        if (!outline || !picking || !lands) return;
        if (outline.length < 3) return say("Draw round it with at least three points.");
        if (asDrawn) { setPickedLand(null); return editArea(picking.i, (a) => ({ ...a, points: outline, lands: [], steps: [] })); }
        const ids = landInside(lands, outline);
        if (!ids.length) return say("There is no land in there.");
        editArea(picking.i, (a) => withLand(lands, a, picking.step, ids, true));
      },
      picking,
      setPicking: (p) => setPickedLand((x) => x && { ...x, ...p }),
      startPicking: (i, step = -1, draw = false) => {
        if (scene.type !== "map") return;
        const s = scene;
        player.current?.pause();
        setPinning(false);
        loadLands().then(() => {
          const lands = landsNow(s.cuts)!;
          const at = s.durationInSeconds * 0.8, view = followed({ ...s, camera: "follow" }, lands, at, sb.meta.width, sb.meta.height);
          // A new territory starts where the map is; an old one is brought into view.
          const [focusCoords, zoom]: [[number, number], number] = view && i !== null ? [[view.lon, view.lat], view.zoom * 0.8] : [s.focusCoords, s.zoom];
          if (i === null) update((x) => withScene(x, s.id, (m) => (m.type === "map" ? { ...m, areas: [...m.areas, { label: "", lands: [], points: [], steps: [], style: "held", overSea: false, source: "" }] } : m)));
          setPickedLand({ scene: s.id, i: i ?? s.areas.length, step, whole: false, focusCoords, zoom });
          setOutline(draw ? [] : null);
          seekTo(sb, s.id, at);
        }).catch(() => say("The land did not load. Check the connection and try again.", true));
      },
      sketch,
      unit: scene.type === "battle" && scene.units.some((u) => u.id === unit) ? unit : null,
      pickUnit: setUnit,
      showPhase: (k) => { if (scene.type === "battle") { player.current?.pause(); seekTo(sb, scene.id, restOf(scene, k)); } },
      dropSketch: () => { setSketch(null); setOutline(null); },
      startSketch: (what, i = null, step = -1) => {
        player.current?.pause();
        setPinning(false);
        if (scene.type === "battle") {
          // On the field as it lies, not on the way down to it.
          const at = sceneAt(sb, player.current?.getCurrentFrame() ?? 0);
          seekTo(sb, scene.id, restOf(scene, sb.scenes[at.index].id === scene.id ? phaseNow(scene, at.seconds) : -1));
          setSketch({ what, i, step });
          return setOutline([]);
        }
        loadLands().then(() => { setSketch({ what, i, step }); setOutline([]); }).catch(() => say("The land did not load. Check the connection and try again.", true));
      },
      pickLand: (ids, add, key) => { const lands = landsNow(scene.type === "map" ? scene.cuts : []); if (picking && lands) editArea(picking.i, (a) => withLand(lands, { ...a, points: [] }, picking.step, ids, add), key); },
      stopPicking, hunt, find: (words) => setHunt({ words }),
      pop: () => {
        if (layer?.kind !== "image") return;
        update((x) => popIt(x, scene.id, layer.id));
        peek(layer.start - 0.1, 1.9);
      }, say, update, addScenes, addLayer, placeMedia, addFiles, addLink, bringLinks, fetching, checking, setChecking,
      saved: sb === savedAs,
      canUndo: h.past.length > 0,
      canRedo: h.next.length > 0,
      picks: picked, hush: () => setNotice(null), fresh, setFresh,
      undo: () => dispatch({ do: "undo" }),
      redo: () => dispatch({ do: "redo" }),
      setMeta: (p, key) => update((x) => withMeta(x, p), key ?? Object.keys(p).join()),
      setScene: (p, key, sid = scene.id) => update((x) => withScene(x, sid, (s) => ({ ...s, ...p }) as Scene), sid + (key ?? Object.keys(p).join())),
      setLayer: (p, key, lid = layer?.id) => lid && update((x) => withLayer(x, scene.id, lid, p), lid + (key ?? Object.keys(p).join())),
      select: (sceneId, layerId = null, seek = true) => {
        setPicked({ scene: sceneId, layer: layerId });
        setFresh(false);
        setThings([]);
        setPinning(false);
        setAiming(null);
        stopPicking();
        if (!seek || player.current?.isPlaying()) return;
        const l = sb.scenes.find((s) => s.id === sceneId)?.layers.find((x) => x.id === layerId);
        const now = player.current ? sceneAt(sb, player.current.getCurrentFrame()) : null;
        const there = now && sb.scenes[now.index].id === sceneId;
        // A picked layer has to be on screen to be moved.
        if (l) {
          if (!there || now.seconds < l.start + 0.6 || (l.end !== undefined && now.seconds > l.end)) seekTo(sb, sceneId, l.start + 0.8);
        } else if (!there) seekTo(sb, sceneId);
      },
      // A new map keeps the lines that land was already cut along.
      addScene: (type, more) => (type === "credits" ? (added: Scene[]) => apply(insertScenes(sb, null, added), added[0].id) : addScenes)([blankScene(type, more ?? (type === "credits" ? { sources: creditsOf(sb), ...makers() } : type === "battle" ? planned(blankScene("battle") as SceneOf<"battle">, "flank") : type === "map" ? { cuts: sb.scenes.findLast((x): x is SceneOf<"map"> => x.type === "map" && x.cuts.length > 0)?.cuts ?? [] } : {}))]),
      duplicate: () => {
        if (layer) return addLayer({ ...structuredClone(layer), id: newLayer(layer.kind).id, x: Math.min(1, layer.x + 0.04), y: Math.min(1, layer.y + 0.05) });
        if (chosen.length) { const [next, made] = duplicateObjects(sb, scene.id, chosen); update(() => next); return setThings(made); }
        addScenes([copyScene(scene)]);
      },
      remove: () => {
        if (layer) {
          update((x) => withScene(x, scene.id, (s) => ({ ...s, layers: s.layers.filter((l) => l.id !== layer.id) })));
          return setPicked({ scene: scene.id, layer: null });
        }
        if (chosen.length) { update((x) => removeObjects(x, scene.id, chosen)); return setThings([]); }
        if (sb.scenes.length < 2) return say("An episode needs at least one scene.");
        const i = sb.scenes.indexOf(scene);
        const next = removeScene(sb, scene.id);
        apply(next, next.scenes[Math.min(i, next.scenes.length - 1)].id);
        say("Scene deleted. Undo brings it back.");
      },
      split: () => {
        const now = player.current && sceneAt(sb, player.current.getCurrentFrame());
        const target = now && sb.scenes[now.index];
        const next = target ? splitScene(sb, target.id, now.seconds) : sb;
        if (next === sb) return say("Move the playhead at least one second into a scene to split it there.");
        apply(next, next.scenes[now!.index + 1].id, null, 0);
      },
      reorder: (sid, to) => apply(moveScene(sb, sid, to), sid),
    };
  }, [sb, scene, layer, loop, guides, clean, notice, pinning, aiming, outline, sketch, unit, things, fresh, landing, snipping, tubing, hunt, savedAs, h.past.length, h.next.length, say, bringLinks, fetching, checking, picked]);
  useEffect(() => {
    here.current = value;
  });
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

// Follows the player, for the few small parts that need to; nothing else
// redraws while the video plays.
type PlayerEvent = "frameupdate" | "seeked" | "play" | "pause" | "ended";
const moving: PlayerEvent[] = ["frameupdate", "seeked"], running: PlayerEvent[] = ["play", "pause", "ended"];
const frameOf = (p: PlayerRef) => p.getCurrentFrame(), isOn = (p: PlayerRef) => p.isPlaying();
function useFollow<T>(player: RefObject<PlayerRef | null>, events: PlayerEvent[], read: (p: PlayerRef) => T, first: T): T {
  const [value, setValue] = useState(first);
  useEffect(() => {
    const p = player.current;
    if (!p) return;
    const f = () => setValue(read(p));
    const id = requestAnimationFrame(f);
    for (const e of events) p.addEventListener(e, f);
    return () => {
      cancelAnimationFrame(id);
      for (const e of events) p.removeEventListener(e, f);
    };
  }, [player, events, read]);
  return value;
}
export const useFrame = (player: RefObject<PlayerRef | null>) => useFollow(player, moving, frameOf, 0);
export const usePlaying = (player: RefObject<PlayerRef | null>) => useFollow(player, running, isOn, false);
