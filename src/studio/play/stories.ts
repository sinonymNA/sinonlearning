// Three stories and one whole lesson that are ready to open, exactly as a chatbot would send them:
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
  { id: "fed", name: "The secret duck hunt", about: "A class lesson: what the Federal Reserve is for", text: `TITLE: The Secret Duck Hunt That Runs Your Money

CAST
Aldrich = old senator, gray hair, black top hat, black suit, "has never met a duck"
Rosa = young bakery owner, black bun, red dress, white apron, "trusts her bank (mistake)"
Morgan = old rich banker, gray hair, dark blue suit, black top hat, "the entire backup plan"
Mia = teenage girl, curly black hair, yellow shirt, blue jeans, "wants to sell donuts"
Banker = banker, brown suit, bowler hat, glasses, "lent out your savings"
Warburg = banker, blue suit, brown hair, no hat, "actually has a plan"
Dana = young woman, banker, purple shirt, black pants, long brown hair

PLACE: street in New Jersey, 1910, night
SAY: One night in 1910, six powerful men sneak onto a train and pretend they're going duck hunting.
- Aldrich sneaks | wide
- Aldrich whispers to Warburg, "Act normal."
- Two men in bowler hats sneak, look scared
SAY: Not one duck is in danger, because what they're really after is a plan for all the money in America.
- Aldrich shows Warburg a map | close
- it rains money
SAY: And whenever you borrow money for a car or a house, you're still living with what came out of that trip.
- Mia looks at a car
- Mia gives money to Dana

CHAPTER: The Day the Money Ran Out
PLACE: shop in New York, 1907, morning
SAY: To see why they did it, meet Rosa, who has a bakery in New York in 1907 and keeps her savings in a bank.
- Rosa carries bread, is happy
- Rosa gives a bag of coins to Banker
PLACE: bank in New York, 1907, day
SAY: She thinks the money is sitting there with her name on it, but the bank has lent most of it to other people.
- Rosa points at a chest
- Banker gives money to a man in a bowler hat
- Banker shrugs | close
SAY: The bit it keeps ready is called its reserves, and on a normal day that's plenty, because nobody comes for everything at once.
WORD: reserves = the money a bank keeps ready to pay people back
- Banker counts money
- Banker gives Rosa money, Rosa is happy
PLACE: street outside a bank in New York, 1907, day
SAY: But this October a rumor goes around that a big one is in trouble, so everybody comes for everything at once.
- Rosa whispers to an old woman
- the old woman is shocked | close
- the crowd runs, Rosa runs | wide
SAY: That's a bank run, and even a healthy bank can't pay everybody on the same day.
WORD: bank run = when everybody wants their money back at once
- Rosa shouts at Banker
- Banker is scared, Banker trembles
SAY: One big trust company, which is a kind of bank, pays out almost eight million dollars, and then it has to close.
- Banker gives a man in a red hat money | BIG: $8 million
- a giant sack falls on Banker
- Banker refuses, "We're closed!"
SAY: Now people get scared about the next bank too, so the fear does the damage all by itself.
STEPS: a rumor > everybody wants cash > the bank runs out > the next bank panics
- Rosa is scared | wide
- the crowd runs
- Banker falls
PAUSE: Rosa's bank did nothing wrong. Why can it still run out of money? | A: Somebody stole it | B: Most of it is lent out | C: Money goes bad after a week | ANSWER: B

CHAPTER: One Man With a Key
PLACE: library in New York, 1907, night
SAY: America has no central bank in 1907, so stopping this is nobody's job.
- Rosa shrugs
- Banker shrugs | close
SAY: What it does have is J. P. Morgan, who is seventy, extremely rich, and the owner of a very nice library.
- Morgan reads a book | wide
- Morgan counts gold | close
SAY: He invites the heads of the trust companies over one night, and once they're all inside, he quietly locks the doors.
- Two bankers walk in, Morgan waves
- Morgan holds up a key and grins | close
- Two bankers are shocked
SAY: They can go home when they've agreed to put in twenty-five million dollars to save the weak ones.
- Morgan points at a letter
- Banker cries, Banker signs a letter | BIG: $25 million
- Morgan sleeps
SAY: It works, and that should worry you, because the whole country has just been rescued by one old man who felt like it.
- the crowd cheers | wide
- Morgan grows huge | low
SAY: And if he's sick next time, or on a boat, then Rosa is on her own.
- Rosa thinks | close
- Rosa is scared
PAUSE: What is the problem with letting one rich person save the banks? | A: He might not be there, or not want to | B: He would run out of keys | C: Rich people cannot count | ANSWER: A

CHAPTER: The Worst Duck Hunt in History
PLACE: island on the coast of Georgia, 1910, morning
SAY: So Senator Aldrich takes five men to Jekyll Island in Georgia, and for days they argue about how to fix the banks.
- Aldrich walks in, Warburg walks in | wide
- Warburg teaches Aldrich
- Warburg shouts at Aldrich
SAY: They keep it secret, because people would be furious to hear that bankers are helping to write the rules for banks.
- Aldrich whispers to Warburg, "No last names."
- Warburg hides
SAY: And they really do keep quiet about it for around twenty years, which is a long time to lie about ducks.
- Warburg shrugs | close
- it rains flowers
PLACE: court in Washington, America, 1913, day
SAY: Congress fights over the plan and changes a lot of it, and in December 1913 it creates the Federal Reserve.
WORD: Federal Reserve = the central bank of the United States: a bank for banks
- a man in a black hat shouts at Aldrich
- a man in a black hat writes a letter
SAY: Everybody calls it the Fed, and it has twelve banks around the country, but you can't open an account there.
- Rosa gives a bag of coins to an official
- the official refuses, "Banks only!" | BIG: 12 banks
PLACE: bank in New York, America, 1914, day
SAY: When a healthy bank runs short in a panic, the Fed can lend it cash, so Rosa gets paid and the rumor dies.
STEPS: everybody wants cash > the Fed lends to the bank > the bank pays Rosa > the panic stops
- Banker is scared
- the official gives Banker a sack
- Banker gives Rosa money, Rosa is happy
- the crowd cheers
PAUSE: Why does lending to a healthy bank stop a panic? | A: The Fed gives everybody free money | B: People who can get their money stop rushing for it | C: It makes banks illegal | ANSWER: B

CHAPTER: The Gas and the Brake
PLACE: shop in Georgia, today, day
SAY: Now meet Mia, from Rosa's family, more than a hundred years later, and she wants to borrow money for a donut shop.
- Mia shows Dana a picture, is happy
- it rains cake
SAY: The bank says yes, and the price it asks for the loan is called interest.
WORD: interest = what you pay for using somebody else's money
- Dana gives Mia money
- Mia gives Dana a coin
SAY: The Fed doesn't pick Mia's rate, but it steers the rate banks use with each other, and most other rates follow along.
- the official points at Dana
- Dana nods, Dana points at Mia
SAY: Congress gave it two jobs: keep prices steady, and help as many people as possible to have work.
- the official holds up a sign | BIG: Prices + jobs
- Mia hammers
SAY: When prices climb too fast, the Fed raises rates, so loans cost more, people spend less, and prices slow down.
STEPS: the Fed raises rates > loans cost more > people spend less > prices slow down
- the official points up
- Mia is shocked
- Mia refuses
- Mia looks at bread, looks calm
SAY: So Mia looks at the new price of her loan and decides she can live without the giant donut machine.
- Mia reads a letter | close
- a giant wheel falls on Mia
- Mia shrugs
SAY: When people are losing their jobs, it does the opposite, so loans get cheaper, shops grow, and they start hiring.
STEPS: the Fed lowers rates > loans cost less > people spend more > shops hire
- the official points
- Mia takes money from Dana
- the crowd cheers
- Mia shakes hands with a man in a red hat
SAY: It's a gas pedal and a brake for a whole country, and it takes months before anybody feels the pedal.
- Mia looks at a car
- Mia sits, Mia sleeps
SAY: Too much brake and people lose their jobs, and too much gas and a donut costs nine dollars.
- a man in a red hat is sad
- a man in a red hat holds up cake | BIG: $9 donut
- Mia is shocked | close
PAUSE: Prices are rising too fast. What can the Fed do? | A: Lower rates, so people spend more | B: Raise rates, so people spend less | C: Tell Mia what a donut costs | ANSWER: B
PLACE: bank in New York, America, 1914, day
SAY: So the Fed lends to banks when everybody panics, which is what Rosa needed.
- Rosa takes money from the official
- Rosa is happy | close
PLACE: shop in Georgia, today, day
SAY: And it makes borrowing cheaper or more expensive to keep prices and jobs on track, which is what Mia feels.
- Mia thinks
- Mia gives a man in a red hat bread
PLACE: street in New Jersey, 1910, night
SAY: And it all goes back to six men on a train with a lot of luggage and not a single duck.
- Aldrich walks, Warburg carries a bag | wide
- Aldrich shrugs | close
PAUSE: Who should decide what borrowing costs: people we vote for, or experts who don't have to win votes? Why?

SOURCES:
- Federal Reserve History, essays on the Panic of 1907 and on the meeting at Jekyll Island
- The Morgan Library and Museum, on the night Morgan locked the doors
- Board of Governors of the Federal Reserve, on the goals of monetary policy and how it works
CHECK THESE:
- almost 8 million dollars paid out by the Knickerbocker Trust in October 1907
- 25 million dollars and the locked library in November 1907
- the men of 1910 using first names only, which is how it is usually told
- Rosa, Mia, Dana and Rosa's banker are made up` },
];
