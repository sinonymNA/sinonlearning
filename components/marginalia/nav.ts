"use client";
// Where the writer is, kept in the address so Back works. Never location.hash (the router puts the old address back).
import { useSyncExternalStore } from "react";
export type Room = "study" | "desk" | "cabinet" | "library" | "shelf" | "volume" | "book" | "settings" | "awards";
export type Where = { room: Room; id: string };
const ROOMS: Room[] = ["study", "desk", "cabinet", "library", "shelf", "volume", "book", "settings", "awards"], subs = new Set<() => void>();
let raw = "", now: Where = { room: "study", id: "" }; const HOME: Where = { room: "study", id: "" };
const read = () => { if (location.search !== raw || !raw) { raw = location.search; const q = new URLSearchParams(raw), r = q.get("in") as Room; const next = { room: ROOMS.includes(r) ? r : "study", id: q.get("id") ?? "" } as Where; if (next.room !== now.room || next.id !== now.id) now = next; } return now; };
export const useWhere = () => useSyncExternalStore((f) => { subs.add(f); addEventListener("popstate", f); return () => { subs.delete(f); removeEventListener("popstate", f); }; }, read, () => HOME);
export function go(room: Room, id = "") { history.pushState(null, "", room === "study" ? "/marginalia" : `/marginalia?in=${room}${id ? `&id=${encodeURIComponent(id)}` : ""}`); subs.forEach((f) => f()); scrollTo(0, 0); requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-start]")?.focus({ preventScroll: true })); }
