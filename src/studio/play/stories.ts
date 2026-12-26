// Three stories that are ready to open, exactly as a chatbot would send them:
// the text is all there is, and Movy makes the film from it.
import { storyExample } from "./prompt.ts";

export const stories: { id: string; name: string; about: string; text: string }[] = [
  { id: "canton", name: "The word that got you killed", about: "One strange rule, and somebody who runs into it", text: `TITLE: The Town Where Teaching Chinese Was a Crime

CAST
Liu = old man, Chinese teacher, gray beard, dark blue robe, small black cap
James = British trader, red hair, green coat, black tricorn hat, "just wanted tea"
Wen = Chinese official, purple robe, official's hat, "makes up the prices"
Emperor = Chinese emperor, yellow robe, official's hat

PLACE: school in Canton, China, 1759, evening
SAY: In this town, teaching somebody Chinese is a crime.
- Liu secretly teaches James | close
- A guard runs in, Liu is shocked | close
PLACE: harbor in Canton, China, 1759, day
SAY: James came for the tea, because back in Britain everybody was hooked on it.
- James holds up a teacup | close
- James drinks tea happily
- it rains tea
SAY: And this was the only port in all of China where his ships could buy it.
MAP: London to Guangzhou by ship
SAY: So Chinese officials could make up any fee they liked, and nobody could go anywhere else.
- Wen grows huge | low
- Wen points at James, "Pay again!"
- James gives Wen a bag of coins, James looks angry | BIG: One port
- Wen counts money and laughs | close
PLACE: school in Canton, China, 1759, night
SAY: He wanted to complain to the emperor, but a letter in English would never get there.
- James thinks | close
- a giant letter falls on James
- James writes a letter, Liu helps James
SAY: So he had it written in Chinese, and he sailed it north himself.
- James carries a letter, James runs | wide
- James bows and gives a letter to Wen
PAUSE: What do you think the emperor did next?
PLACE: palace in Beijing, China, 1759, day
SAY: The emperor read it, and he fired the official who took the money.
- Emperor reads the letter | wide
- Emperor points at Wen, "Out!" | low
- Wen kneels, Wen is shocked
SAY: Then he locked James up for three years, and he had the teacher put to death.
- Two guards grab James | BIG: 3 years
- Liu kneels, Liu is sad
SAY: Because a foreigner who can write can go around your officials, and that scared him more than any ship.
- Emperor thinks | close
- Emperor refuses the letter | low

SOURCES:
- James Flint and his petition of 1759, in histories of the Canton trade
- The emperor's order of 1759 on Flint and Liu Yabian
CHECK THESE:
- 1757 as the year when the trade was held to one port
- Liu Yabian, the man who was executed for helping with the petition
- the last line is a reading of why it was done, and not a quotation` },
  { id: "yap", name: "Money too big to move", about: "Why money works when nobody can spend it", text: storyExample },
  { id: "marks", name: "Rich by lunch, broke by dinner", about: "You are paid in Berlin, and you have to run", text: `TITLE: You Get Paid Twice a Day and You're Still Broke

CAST
Karl = factory worker, brown cap, gray jacket, "millionaire, cannot afford lunch"
Greta = Karl's wife, blond bun, red dress
Baker = baker, white apron, chef hat, "also confused"

PLACE: street in Berlin, Germany, 1923, day
SAY: You just got paid, and you've got about an hour before it's worthless.
- Karl runs with a bag of money | low
- it rains money
- Karl throws a bag of money to Greta
- Greta runs, Greta is scared
SAY: In January, a loaf of bread in Berlin costs 250 marks.
- the bread | BIG: 250
- Baker gives Greta bread
PLACE: shop in Berlin, Germany, 1923, evening
SAY: But by November that same loaf costs two hundred billion.
- Greta is shocked | BIG: 200 billion
- a giant loaf of bread falls on Greta
- Baker shrugs, Greta shouts, "For bread?!"
PLACE: factory in Berlin, Germany, 1923, day
SAY: So your boss pays you twice a day, and your wife waits at the gate to run to the shops.
- A boss gives Karl money
- Karl counts money, looks tired | close
- Karl gives money to Greta
PLACE: home in Berlin, Germany, 1923, night
SAY: The old lady next door saved all her life, and now it won't buy her a stamp.
- An old woman counts money | close
- the old woman cries
PAUSE: Where was all this money coming from?
PLACE: factory in the Ruhr, Germany, 1923, day
SAY: And here's why: France had marched in to take coal, and Germany told its workers to go on strike.
- Three soldiers march | low
- Karl refuses, "No coal!"
SAY: The government kept paying them anyway, and it got the money by printing it.
- The boss counts money
- it rains money
- the money | BIG: Print more
SAY: There was more and more paper and not one loaf more to buy with it, so every price ran away.
- Karl carries money, Greta carries bread | wide
- Baker shrugs

SOURCES:
- German hyperinflation of 1923, any school history of the Weimar Republic
- Bread prices of 1923 as they are given in textbooks
CHECK THESE:
- the price of bread in January and in November 1923, because books give different figures
- Karl and Greta are made up and stand for many families` },
];
