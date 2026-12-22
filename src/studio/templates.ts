// Starting points: the shape of an episode, with prompts to write over.
import { blankScene, parseStoryboard, type Scene, type Storyboard } from "./schema.ts";

const title = (kicker: string, text: string, more: object = {}): Scene => blankScene("title", { kicker, title: text, ...more });
export const credits = () => blankScene("credits");
const end = () => title("Next time", "What should we *look at* next?", { align: "center" });

export const templates: { id: string; name: string; about: string; scenes: () => Scene[] }[] = [
  {
    id: "explainer", name: "Money mystery", about: "One strange question, the number behind it, and what it meant.",
    scenes: () => [
      title("Place, year", "The question nobody *asked*", { narrationText: "Open with the strangest true thing about this story." }),
      blankScene("map", { narrationText: "Where are we, and who is there?" }),
      blankScene("framedClip", { frameStyle: "torn", caption: "What we are looking at", narrationText: "Show the object, document or picture that proves it." }),
      blankScene("dataCallout", { narrationText: "Give the one number that makes people stop." }),
      blankScene("versus", { layout: "myth", headline: "What people thought", left: { label: "They thought" }, right: { label: "It was really" }, narrationText: "Turn the story around." }),
      end(),
      credits(),
    ],
  },
  {
    id: "rise", name: "Rise and fall", about: "An empire, a company or a craze, from start to crash.",
    scenes: () => [
      title("From nothing", "They had *everything*", { narrationText: "Start at the very top, just before it breaks." }),
      blankScene("map", { headline: "It starts here", narrationText: "Go back to the beginning." }),
      blankScene("timeline", { headline: "The climb", narrationText: "Three steps to the top." }),
      blankScene("dataCallout", { headline: "At its height", narrationText: "How big did it get?" }),
      blankScene("quote", { narrationText: "Who saw it coming?" }),
      blankScene("framedClip", { frameStyle: "newspaper", caption: "The day it broke", narrationText: "The crash." }),
      end(),
      credits(),
    ],
  },
  {
    id: "person", name: "One person", about: "A life told through places, pictures and their own words.",
    scenes: () => [
      title("Born where, when", "The person who *changed it*", { narrationText: "What is different today because of them?" }),
      blankScene("framedClip", { frameStyle: "polaroid", caption: "Name, year", narrationText: "Who were they before anyone knew them?" }),
      blankScene("map", { headline: "The journey", narrationText: "Where did life take them?" }),
      blankScene("quote", { narrationText: "Let them speak for themselves." }),
      blankScene("timeline", { headline: "A life in three dates", narrationText: "The moments that mattered." }),
      end(),
      credits(),
    ],
  },
  {
    id: "clash", name: "Head to head", about: "Two sides, one map, and who came out ahead.",
    scenes: () => [
      title("Year", "One had to *lose*", { narrationText: "What were they fighting over?" }),
      blankScene("versus", { headline: "The two sides", narrationText: "Meet both sides fairly." }),
      blankScene("map", { headline: "Where they met", narrationText: "Show the ground they fought for." }),
      blankScene("dataCallout", { chartType: "bar", headline: "The cost", narrationText: "Count what it cost." }),
      blankScene("framedClip", { frameStyle: "evidenceCard", caption: "What was left", narrationText: "The aftermath." }),
      end(),
      credits(),
    ],
  },
];

export function boardFrom(title: string, scenes: Scene[]): Storyboard {
  const res = parseStoryboard({ meta: { title }, scenes });
  if (!res.ok) throw new Error(res.errors[0]);
  return res.storyboard;
}
