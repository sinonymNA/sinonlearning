import { human } from "./human";
// Kept as the game's entry point for people. `sex` is "m" or "f"; the traveller dresses for 1986.
export function person(seed, traveler = false, sex) {
  return human(seed, { traveler, sex: sex ?? (seed % 2 ? "m" : "f") });
}
