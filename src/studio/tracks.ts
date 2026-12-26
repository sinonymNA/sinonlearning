// The studio's own music. Every track is written and synthesised by
// scripts/studio-music.mjs, so there is nothing to license. No imports: the
// schema reads the names from here.
export const tracks = {
  curious: { name: "Curious", about: "Plucked strings, one eyebrow up" },
  sneaky: { name: "Sneaky", about: "Walking bass and finger snaps" },
  tense: { name: "Tense", about: "Something is about to go wrong" },
  rush: { name: "Rush", about: "Gold, trains, a market gone mad" },
  frontier: { name: "Frontier", about: "Stomps, strings and open land" },
  wistful: { name: "Wistful", about: "Quiet piano, what was lost" },
  bonkers: { name: "Bonkers", about: "Fast, silly and not sorry" },
  triumph: { name: "Triumph", about: "Drums, brass and a big finish" },
} as const;
export type TrackId = keyof typeof tracks;
export const trackIds = Object.keys(tracks) as [TrackId, ...TrackId[]];
