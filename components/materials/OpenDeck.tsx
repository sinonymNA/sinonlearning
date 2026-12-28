"use client";
import GoogleSlides, { fetched, type Deck } from "./Google";

/** The deck anybody can take: no answer slides and no speaker notes. */
export default function OpenDeck({ unit, name }: { unit: string; name: string }) {
  const get = async (): Promise<[Deck, ArrayBuffer]> => Promise.all([fetched(`/materials/${unit}-deck.json`).then((b) => JSON.parse(new TextDecoder().decode(b)) as Deck), fetched(`/materials/${unit}-slides.pdf`)]);
  return <GoogleSlides name={name} get={get} />;
}
