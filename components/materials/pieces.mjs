// The museum pieces: which scan stands where. `turn` and `tip` (radians) pick its best side.
export const PIECES = Object.fromEntries(`chess_set vintage_microscope CashRegister_01 treasure_chest kite_shield magnifying_glass_01 ship_pinnace dutch_ship_medium antique_ceramic_vase_01 brass_vase_01 lion_head marble_bust_01 spinning_wheel_01 vintage_binocular seadogs_compass vintage_pocket_watch gothic_statue horse_statue_01 cannon_01 carved_wooden_elephant brass_pot_01 ceramic_vase_01 book_encyclopedia_set_01 vintage_radio_transceiver Megaphone_01 wooden_crate_01 mantel_clock_01 brass_goblets`.split(" ").map((id) => [id, {}]));
Object.assign(PIECES, {
  chess_set: { turn: 0.6, tip: 0.66 }, vintage_microscope: { turn: 0.9 }, CashRegister_01: { turn: -0.5, tip: 0.26 }, treasure_chest: { turn: 0.55, tip: 0.3 }, kite_shield: { turn: -0.45 },
  magnifying_glass_01: { turn: 0.35, roll: -0.55, glow: 2.2 }, ship_pinnace: { turn: 1.15, tip: 0.1 }, lion_head: { turn: -0.35 }, gothic_statue: { turn: -0.25 }, antique_ceramic_vase_01: { tip: 0.12, large: false },
  spinning_wheel_01: { turn: 1.15 }, vintage_radio_transceiver: { turn: 0.35, tip: 0.24 }, marble_bust_01: { turn: -0.32, tip: 0.04, large: true }, seadogs_compass: { turn: 0.5, tip: 0.42, glow: 2, lift: 2.4 }, vintage_pocket_watch: { turn: -0.35 }, Megaphone_01: { turn: -0.7, tip: 0.12 }, wooden_crate_01: { turn: 0.6, tip: 0.3 }, cannon_01: { turn: -0.9, tip: 0.18 }, book_encyclopedia_set_01: { turn: 0.5, tip: 0.1 }, dutch_ship_medium: { turn: 1.1, tip: 0.08 },
});

/** The case for each unit on /materials, and the object's plain name for its label. */
export const ART = {
  "econ-1": "chess_set", "econ-2": "vintage_microscope", "econ-3": "CashRegister_01", "econ-4": "treasure_chest", "econ-5": "kite_shield", "econ-6": "magnifying_glass_01", "econ-7": "ship_pinnace",
  "apwh-0": "lion_head", "apwh-1": "gothic_statue", "apwh-2": "antique_ceramic_vase_01", "apwh-3": "cannon_01", "apwh-4": "dutch_ship_medium", "apwh-5": "book_encyclopedia_set_01", "apwh-6": "spinning_wheel_01", "apwh-7": "vintage_radio_transceiver", "apwh-8": "Megaphone_01", "apwh-9": "wooden_crate_01",
};
export const NAMES = {
  chess_set: "Chess set", vintage_microscope: "Microscope", CashRegister_01: "Cash register", treasure_chest: "Strongbox", kite_shield: "Kite shield", magnifying_glass_01: "Magnifying glass", ship_pinnace: "Sailing ship",
  lion_head: "Lion\u2019s head", gothic_statue: "Crowned figure", antique_ceramic_vase_01: "Blue and white vase", spinning_wheel_01: "Spinning wheel", vintage_radio_transceiver: "Field radio", Megaphone_01: "Megaphone", wooden_crate_01: "Shipping crate", cannon_01: "Cannon", book_encyclopedia_set_01: "Encyclopedia set", dutch_ship_medium: "Sailing ship",
  marble_bust_01: "Marble bust", seadogs_compass: "Mariner\u2019s compass", vintage_pocket_watch: "Pocket watch",
};
/** The pieces that float and turn at the entrance, large one first. `wide` and `tall` are [across, down, size, depth] in the
 *  case, for a computer and for a phone: across and down are shares of the case, size is a share of its shorter side. */
export const PLACES = [
  { id: "marble_bust_01", wide: [0.5, 0.52, 0.74, 0], tall: [0.5, 0.52, 0.84, 0] },
  { id: "antique_ceramic_vase_01", wide: [0.86, 0.27, 0.3, -1.4], tall: [0.86, 0.26, 0.28, -1.4] },
  { id: "seadogs_compass", wide: [0.14, 0.74, 0.27, 0.7], tall: [0.15, 0.8, 0.27, 0.7] },
  { id: "vintage_pocket_watch", wide: [0.14, 0.25, 0.23, -0.5], tall: [0.13, 0.22, 0.24, -0.5] },
  { id: "CashRegister_01", wide: [0.85, 0.75, 0.31, 0.5], tall: [0.85, 0.8, 0.3, 0.5] },
];
export const HERO = PLACES.map((p) => p.id);
