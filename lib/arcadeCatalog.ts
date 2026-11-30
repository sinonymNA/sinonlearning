// Typed re-exports of the arcade engine's static data for client components.
import { GAME_CATALOG as RAW_CATALOG, GAME_IDS as RAW_IDS, MAX_PLAYERS as RAW_MAX, AVATARS as RAW_AVATARS, TEAMS as RAW_TEAMS } from "../arcade-server/catalog.mjs";
import { CHARACTERS as RAW_CHARS, RARITIES as RAW_RARITIES, STARTER_AVATARS as RAW_STARTERS, packOdds as rawPackOdds, allPackOdds as rawAllPackOdds } from "../arcade-server/characters.mjs";

import { PHRASES as RAW_PHRASES } from "../arcade-server/chat.mjs";
export type ChatPhrase = { id: string; text: string; game: string; tab: string };
export const PHRASES: ChatPhrase[] = RAW_PHRASES;

export type GameInfo = { id: string; name: string; icon: string; color: string; min: number; ref: number; minutes: string; blurb: string; teacherLed?: boolean };
export const GAME_CATALOG: Record<string, GameInfo> = RAW_CATALOG;
export const GAME_IDS: string[] = RAW_IDS;
export const MAX_PLAYERS: number = RAW_MAX;
export const AVATARS: string[] = RAW_AVATARS;
export const TEAMS: { id: number; name: string; color: string }[] = RAW_TEAMS;
export type CharacterLook = { body: string; color: string; eyes: string; mouth: string; acc: string; accColor: string };
export const CHARACTERS: { id: string; name: string; rarity: string; tagline: string; look?: CharacterLook; image?: string; set?: string }[] = RAW_CHARS;
export const RARITIES: Record<string, { label: string; weight: number; color: string }> = RAW_RARITIES;
export const STARTER_AVATARS: { id: string; name: string }[] = RAW_STARTERS;
import { SETS as RAW_SETS } from "../arcade-server/characters.mjs";
export const SETS: Record<string, { id: string; name: string; blurb: string }> = RAW_SETS;
export type PackOdds = { pack: { id: string; name: string; cost: number; color: string; blurb: string }; rarities: { id: string; label: string; percent: number }[]; characters: { id: string; name: string; rarity: string; percent: number }[] };
export const packOdds = rawPackOdds as (id?: string) => PackOdds;
export const allPackOdds = rawAllPackOdds as () => PackOdds[];

import { FISH as RAW_FISH, allAbyssPackOdds as rawAbyssOdds } from "../arcade-server/characters.mjs";
export type FishInfo = { id: string; name: string; rarity: string; tagline: string; streak?: boolean; look: { body: string; color: string; color2: string; pattern: string; fin: string; extra: string } };
export const FISH: FishInfo[] = RAW_FISH;
export const allAbyssPackOdds = rawAbyssOdds as () => PackOdds[];
