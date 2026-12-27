// What plain words mean on this stage: who somebody is by how they are
// described, what they do by the verb, where they are by the place. A cheap
// chatbot writes loosely, so nearly everything here is a list of ways to say
// the same thing, and what is not known gets the nearest sensible answer.
import { thingFor } from "../table/things.ts";
import type { BuildId, Deed, FrameId, HatId, Mood, PlaceId, Player } from "./schema.ts";

export const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); return (h ^ (h >>> 13)) >>> 0; };
// The first entry whose words come first in the text wins, so that "farmer in a market" is found in the order it was written.
const first = <T,>(list: [T, RegExp][], text: string): T | null => { let best: T | null = null, at = Infinity; for (const [id, w] of list) { const m = w.exec(text); if (m && m.index < at) [best, at] = [id, m.index]; } return best; };
const any = <T,>(list: [T, RegExp][], text: string): T | null => list.find(([, w]) => w.test(text))?.[0] ?? null;

const placeWords: [PlaceId, RegExp][] = [
  ["harbor", /\b(harbou?rs?|ports?|docks?|piers?|wharf|wharves|waterfront|shore|beach|coast|quay)\b/], ["ship", /\b(ships?|deck|boats?|vessel|aboard|on board|at sea|ocean)\b/],
  ["market", /\b(markets?|marketplace|bazaar|stalls?|square|plaza|forum)\b/], ["palace", /\b(palaces?|throne|royal hall|castles?|great hall|forbidden city)\b/],
  ["school", /\b(school(room|house)?|class(room)?|university|academy|library|study)\b/], ["office", /\b(offices?|headquarters|counting house|desk|meeting room|laborator(y|ies)|lab)\b/],
  ["bank", /\b(banks?|vault|treasury|stock exchange|exchange)\b/], ["shop", /\b(shops?|stores?|bakery|restaurant|tavern|inn|pub|caf[eé]|supermarket|grocery|kitchen|diner|warehouse)\b/],
  ["factory", /\b(factor(y|ies)|mills?|workshop|assembly line|plant|foundry|forge)\b/], ["farm", /\b(farms?|farmland|fields? of|plantation|rice paddy|paddies|orchard|vineyard|barn|countryside|wheat field|cotton field)\b/],
  ["mine", /\b(mines?|mineshaft|tunnel|caves?|cavern|quarry)\b/], ["prison", /\b(prisons?|jail|cell|dungeon)\b/], ["court", /\b(court(room|house)?|trial|parliament|senate|congress|assembly|tribunal|conference|council)\b/],
  ["temple", /\b(temples?|church|cathedral|mosque|shrine|monastery|pagoda|pyramid)\b/], ["camp", /\b(camps?|tents?|battlefield|trench(es)?|front line|fort)\b/],
  ["forest", /\b(forests?|woods|jungle|rainforest|swamp|trees)\b/], ["desert", /\b(deserts?|dunes?|sands?|oasis)\b/], ["field", /\b(fields?|meadow|steppe|plains?|hills?|mountains?|grassland|road|border|island|prairie)\b/],
  ["home", /\b(homes?|houses?|bedroom|living room|room|apartment|hut|cottage|cabin|inside)\b/], ["street", /\b(streets?|town|city|village|alley|neighbou?rhood|downtown|outside|gates?)\b/],
];
export const placeFor = (text: string): PlaceId | null => first(placeWords, text.toLowerCase());

const buildWords: [BuildId, RegExp][] = [
  ["chinese", /\b(china|chinese|canton|guangzhou|beijing|peking|shanghai|nanjing|qing|ming|tang|song dynasty|han dynasty|hong kong|korea|korean|vietnam|vietnamese|mongol\w*|silk road)\b/], ["japanese", /\b(japan|japanese|tokyo|edo|kyoto|osaka|nagasaki|samurai|tokugawa|meiji)\b/],
  ["indian", /\b(india|indian|mughal|delhi|bengal|calcutta|kolkata|bombay|mumbai|madras|calicut|sikh|hindu|maratha)\b/], ["islamic", /\b(ottoman|turk(ey|ish)|istanbul|constantinople|baghdad|persia|persian|iran|iraq|arab\w*|egypt|egyptian|cairo|damascus|mecca|morocco|syria|jerusalem|safavid|abbasid|muslim|samarkand)\b/],
  ["african", /\b(africa|african|mali|ghana|songhai|ethiopia\w*|zulu|kongo|congo|swahili|benin|nigeria|kenya|zimbabwe|asante|kilwa|timbuktu|gao|djenn[eé])\b/], ["mesoamerican", /\b(aztecs?|mayas?|mayan|incas?|tenochtitlan|cusco|cuzco|potos[ií]|olmec|teotihuacan|andes|andean)\b/],
  ["pacific", /\b(pacific|polynesia\w*|micronesia\w*|melanesia\w*|yap|yapese|hawaii\w*|tahiti\w*|samoa\w*|tonga|fiji|maori|easter island|rapa nui|philippines|filipin\w*|manila|indonesia\w*|java|moluccas|spice islands)\b/],
  ["roman", /\b(rome|roman|romans|greece|greek|athens|athenian|sparta\w*|pompeii|byzantine|carthage)\b/], ["medieval", /\b(medieval|middle ages|feudal|vikings?|knights?|crusad\w+|1[0-4]\d\d)\b/],
  ["american", /\b(america|american|usa|u\.s\.|united states|new york|new jersey|jekyll|chicago|boston|california|texas|georgia|atlanta|virginia|kentucky|west virginia|pennsylvania|philadelphia|san francisco|old west|frontier|gold rush|great depression|colonial|detroit|los angeles|hollywood|washington|ohio|michigan|florida|alabama|mississippi|louisiana|new orleans|seattle|las vegas|pittsburgh|wall street|carolina|tennessee|oklahoma|alaska)\b/],
  ["european", /\b(europe\w*|england|english|britain|british|london|manchester|france|french|paris|german\w*|berlin|weimar|prussia\w*|spain|spanish|portug\w+|lisbon|dutch|netherlands|amsterdam|ital\w+|venice|florence|austria\w*|vienna|poland|polish|russia\w*|moscow|ireland|irish|scotland|scottish|sweden|belgium|belgian|hungary)\b/],
  ["modern", /\b(modern|today|20[0-2]\d|suburb|skyscraper\w*|mall|smartphone|present day)\b/],
];
// The first year that is named.
export const yearIn = (text: string): number | null => { const m = /\b(1[0-9]\d\d|20\d\d)\b/.exec(text); return m ? +m[1] : null; };
// Wooden fronts and a well are the old west. From 1890 an American town is brick and lamps, and after the war it is glass and cars, in Europe too.
export const buildFor = (text: string): BuildId | null => { const id = regionFor(text), y = yearIn(text); return y && y >= 1945 && (id === "american" || id === "european") ? "modern" : y && y >= 1890 && id === "american" ? "city" : id; };
export const regionFor = (text: string): BuildId | null => { const t = text.toLowerCase(); if (/\b(20[0-2]\d|today|present day|modern)\b/.test(t) && !/\b(chin|japan|india)/.test(t)) return "modern"; return first(buildWords, t); };

export const hourFor = (t: string) => any([["night", /\b(night|midnight|dark|moonlight)\b/i], ["evening", /\b(evening|sunset|dusk|afternoon)\b/i], ["morning", /\b(morning|dawn|sunrise)\b/i], ["day", /\b(day|noon|midday)\b/i]] as [("night" | "evening" | "morning" | "day"), RegExp][], t);
export const skyFor = (t: string) => any([["rain", /\b(rain\w*|storm\w*|monsoon)\b/i], ["snow", /\b(snow\w*|winter|blizzard|ice)\b/i], ["fog", /\b(fog\w*|mist\w*|smog|smoky)\b/i]] as [("rain" | "snow" | "fog"), RegExp][], t);

const moodWords: [Mood, RegExp][] = [
  ["shocked", /\b(shock\w*|surpris\w*|stun\w*|amazed|astonish\w*|jaw drops?|horrified|disbelief|gasps?|speechless|wide.eyed)\b/], ["scared", /\b(scared|afraid|terrif\w*|nervous\w*|fear\w*|panic\w*|worr\w+|frightened|trembl\w*|anxious\w*|sweat\w*|desperate\w*)\b/],
  ["angry", /\b(angr\w+|furious\w*|mad|rage|raging|annoyed|yells?|stomps?|frustrated|glar\w+|scowl\w*|shouts?)\b/], ["sad", /\b(sad\w*|cr(y|ies|ying)|weeps?|weeping|heartbroken|gloomy|disappoint\w*|miserable|hungry|poor|ruined|defeated|ashamed|sobs?)\b/],
  ["sly", /\b(sly\w*|smug\w*|sneak\w*|grins?|grinning|secret\w*|scheming|smirk\w*|evil|greed\w*|winks?|clever)\b/], ["tired", /\b(tired|exhausted|sleepy|bored|yawns?|weary|sick|weak|sighs?)\b/],
  ["happy", /\b(happ\w+|smil\w+|laugh\w*|proud\w*|excited\w*|cheer\w*|celebrat\w*|delighted|rich|joy\w*|relieved|thrilled)\b/], ["calm", /\b(calm\w*|serious\w*|neutral|quiet\w*|patient\w*)\b/],
];
export const moodFor = (t: string) => any(moodWords, t.toLowerCase());

// Verbs. An entry further up wins when two begin at the same place.
const verbs: [Deed, RegExp][] = [
  ["phone", /\b((grabs?|picks? up|answers?|holds?|dials?|uses?|talks? (on|into)|speaks? (on|into)|shouts? into|is on|on) (a |the |his |her |their )?(tele)?phone|calls? (for )?(the )?(police|cops|_{3,})|makes? a (phone )?call|dials?)\b/],
  ["surrender", /\b((rais\w+|puts?|throws?|holds?) (up )?(his|her|their) (_+|arms)|hands? (go )?up|surrender\w*)/],
  ["peel", /\b(removes?|peels?|pulls?|rips?|takes?|tears?|yanks?)( off| away)? (the |some |a )?((piece|strip) of )?(tapes?|sticker)\b/], ["tape", /\b((re-?)?tap(es|ing) (the |a |it|over)|(puts?|sticks?|places?|adds?) (the |some |new |more |a )*((piece|strip) of )?tape)\b/],
  ["open", /\b((opens?|unlocks?|tries|forces?|kicks? (open|in|down)|pushes open|pulls open) (the |a |his |her )?(\w+ )?(doors?|gates?|latch|lock)|(pulls?|pushes|kicks?) (the |a )?(\w+ )?(doors?|gates?) open)\b/], ["shut", /\b(closes?|shuts?|locks?|slams?|bolts?) (the |a |his |her )?(\w+ )?(doors?|gates?|latch)\b/],
  ["fly", /\b((is|are|gets?) )?(launched|fl(ies|y) (off|away|up|into|through)|blasts? off|rockets?|shoots? (up )?into|(thrown|yeeted) into)\b/], ["spin", /\b(spins? (around|in circles)|twirls?)\b/],
  ["grow", /\b(grows? (huge|giant|enormous|bigger|gigantic|taller)|(gets?|turns?|becomes?) (huge|giant|enormous|gigantic|bigger))\b/], ["shrink", /\b(shrinks?|(gets?|turns?|becomes?) (tiny|smaller))\b/], ["flat", /\b(((is|gets?) )?(squashed|flattened|squished)|melts?)\b/],
  ["shake", /\b(shak\w+ hands?|hug(s|ging)|shak\w+ (his|her|their) _+|handshakes?|makes? a deal|seals? the deal)\b/], ["refuse", /\b(refus\w+|shak\w+ (his|her|their) heads?|says? no|den(y|ies)|reject\w*|crosses (his|her|their) arms|turns? (it |him |her |them )?down|bans?|forbids?)\b/], ["gasp", /\b(gasps?|(is|are|looks?|stands?) (shocked|stunned|amazed|horrified|surprised)|jaw drops?|freez\w+|froze|realiz\w+|discovers?|notic\w+|panics?)\b/],
  ["enter", /\b(burst\w* in\w*|barg\w+ in|rush\w* in|storm\w* in|walk\w* in\w*|enter\w*|arriv\w+|comes? in|step\w* in|appear\w*|show\w* up|march\w* in|sail\w* in|lands?|returns?|comes? back|runs? in)\b/],
  ["leave", /\b(resigns?|quits?|leav\w+|walk\w* (away|off|out)|exits?|storm\w* (off|out)|goes away|depart\w*|sail\w* (away|off)|disappear\w*|flees?|fleeing|escap\w+|runs? (away|off|out)|is (taken|dragged|led) away)\b/],
  ["chase", /\b(chas\w+|pursu\w+|runs? after|hunts?)\b/], ["run", /\b(runs?|running|races?|sprint\w*|dash\w*|hurr\w+|rush\w*|gallop\w*)\b/], ["sneak", /\b(sneak\w*|tiptoe\w*|creep\w*|smuggl\w+|steals?|slips? (past|out|into))\b/],
  ["march", /\b(march\w*|parad\w*|patrol\w*)\b/], ["salute", /\bsalut\w+\b/], ["walk", /\b(paces|pacing|walk\w*|wander\w*|stroll\w*|travel\w*|goes|heads?|approach\w*|cross\w*|steps?|follows?|wheels?|rides?)\b/], ["hide", /\b(hid\w+|duck\w*|crouch\w*|cowers?)\b/],
  ["teach", /\b(teach\w*|explain\w*|lectur\w+|instruct\w*|demonstrat\w*|presents?)\b/], ["whisper", /\b(whisper\w*|leans? in|mutter\w*)\b/], ["shout", /\b(shout\w*|yell\w*|scream\w*|orders?|announc\w+|command\w*|demand\w*|argu\w+|protest\w*|threat\w*|warns?|begs?|accus\w+|roars?)\b/],
  ["trade", /\b(trad\w+|exchang\w+|swaps?|barters?|sells?|selling|buys?|buying|pays?|paying|bribes?)\b/], ["give", /\b(pours?|feeds?|gives?|giving|hands?|handing|offers?|delivers?|serves?|passes|slides?|lends?|donat\w+)\b/], ["take", /\b(gets?|removes?|takes?|taking|picks? up|receiv\w+|collects?|accepts?|grabs? the|confiscat\w+|pockets?)\b/],
  ["grab", /\b(grabs?|arrest\w*|seiz\w+|catch\w*|captur\w+|drags?|holds? (him|her|them) back|pulls?)\b/], ["fight", /\b(fights?|fighting|battles?|attacks?|punch\w*|clash\w*|duels?|wrestl\w+|charges?|fires?|shoots?)\b/], ["push", /\b(push\w*|shov\w+|kicks?)\b/],
  ["throw", /\b(throw\w*|toss\w*|hurls?|dumps?|flings?|burns?)\b/], ["drop", /\b(drops?|dropping|spills?|loses?)\b/], ["fall", /\b(falls?|collaps\w+|faints?|trips?|tumbl\w+|slips?|lies down|dies|is (killed|executed|shot))\b/],
  ["hammer", /\b(hammer\w*|pumps?|cranks?|turns? a|builds?|building|repairs?|fix\w*|forg\w+|makes?|carves?|chops?|mak(es|ing)|operat\w+|works?|working|labou?rs?|cooks?|stirs?|bakes?)\b/], ["weave", /\b(weav\w+|spins?|spinning|sews?|sewing|knits?|types?|typing)\b/], ["dig", /\b(digs?|digging|plants?|planting|harvest\w*|farms?|farming|plows?|mines|mining|shovel\w*|picks (cotton|crops|grapes))\b/], ["sweep", /\b(sweep\w*|wipes?|wash\w*|cleans?|cleaning|mops?|scrubs?)\b/],
  ["write", /\b(writ\w+|signs?|signing|draws?|drawing|sketch\w*|stamps?)\b/], ["read", /\b(reads?|reading|stud(y|ies|ying)|checks?)\b/], ["count", /\b(counts?|counting|sorts?|measures?|weighs?|calculat\w+)\b/], ["show", /\b(shows?|showing|holds? up|reveals?|displays?|raises?|opens?|waves? a)\b/], ["carry", /\b(carr\w+|lifts?|hauls?|lugs?|holds?|holding|brings?|loads?|unloads?|balanc\w+)\b/],
  ["point", /\b(press(es)?|points?|pointing|gestur\w+|blames?|directs?)\b/], ["wave", /\b(wav\w+|greets?|welcom\w+|says? (hello|goodbye|bye))\b/], ["bow", /\b(bows?|bowing|curts\w+)\b/], ["kneel", /\b(kneel\w*|pray\w*|worship\w*|kowtow\w*)\b/],
  ["sleep", /\b(sleep\w*|naps?|dozes?|snor\w+|asleep)\b/], ["sit", /\b(sits?|sitting|seated|waits?|waiting)\b/], ["eat", /\b(eats?|eating|chews?|bites?|feasts?)\b/], ["drink", /\b(drinks?|drinking|sips?|toasts?|tastes?|smokes?|smoking)\b/],
  ["cry", /\b(cr(y|ies|ying)|weeps?|weeping|sobs?|mourns?)\b/], ["laugh", /\b(laugh\w*|giggl\w+|chuckl\w+|jokes?)\b/], ["cheer", /\b(cheer\w*|celebrat\w*|applau\w+|claps?|clapping|wins?|parties)\b/], ["jump", /\b(jump\w*|leaps?|hops?)\b/], ["dance", /\b(danc\w+)\b/], ["tremble", /\b(trembl\w*|shivers?|shivering|shakes|shaking|sweats?|(is|looks?|are) (scared|afraid|terrified|nervous|worried))\b/], ["stomp", /\b(stomps?|slams?|smash\w*|breaks?|bangs?|(is|looks?|are) (angry|furious|mad))\b/],
  ["think", /\b(think\w*|sighs?|frowns?|wonders?|ponders?|scratch\w*|plans?|consider\w*|decid\w+|dreams?|imagin\w+|(is|looks?|are) confused)\b/], ["shrug", /\b(shrug\w*|doesn.?t (know|care)|(is|looks?|are) unsure)\b/], ["nod", /\b(nods?|nodding|agrees?|smiles?|smiling|grins?|winks?)\b/], ["look", /\b(investigat\w+|examin\w+|inspect\w*|search\w*|helps?|helping|looks?|looking|star\w+|watch\w*|sees?|peeks?|searches|spots?|glances?|glares?|listens?)\b/],
  ["talk", /\b(talks?|talking|says?|speaks?|speaking|chats?|asks?|tells?|calls?|negotiat\w+|discuss\w*|answers?|repl(y|ies)|lies|complains?|debates?)\b/], ["stand", /\b(stands?|standing|poses?|is|are)\b/],
];
export function deedFor(text: string): { deed: Deed; at: number; end: number } | null {
  let best: { deed: Deed; at: number; end: number } | null = null;
  const t = text.toLowerCase().replace(/(?<=\b(his|her|their) )hands?\b/g, (x) => "_".repeat(x.length)); // "folds his hands" gives nobody anything
  for (const [deed, w] of verbs) { const m = w.exec(t); if (m && (!best || m.index < best.at || (best.deed === "stand" && m.index <= best.at + 3))) best = { deed, at: m.index, end: m.index + m[0].length }; }
  return best;
}

const toolWords: [string, RegExp][] = [
  ["recorder", /\b(tape recorders?|recorders?|recordings?|(secret|white house|audio) tapes?|cassettes?)\b/], ["tape", /\b(tapes?|sticky tape)\b/], ["door", /\b(doors?|doorways?|latch(es)?|locks?|gates?)\b/], ["flashlight", /\b(flash ?lights?|torchlight)\b/], ["telephone", /\btelephones?\b/],
  ["stone", /\b(rai stones?|stone (money|coins?|dis[ck]s?|wheels?)|giant stones?|big stones?|dis[ck]s?)\b/], ["teacup", /\b(tea ?cups?|cups?|mugs?|bowls?|rice|soup|teapot|tea)\b/], ["letter", /\b(confetti|ticker tape|letters?|papers?|notes?|documents?|contracts?|treat(y|ies)|permits?|licen[cs]es?|laws?|decrees?|posters?|newspapers?|maps?|certificates?|passports?|receipts?|lists?|messages?|petitions?)\b/], ["pen", /\b(pens?|brush(es)?|quills?|pencils?|ink)\b/],
  ["hammer", /\b(hammers?|axes?|tools?|wrench(es)?)\b/], ["hoe", /\b(hoes?|shovels?|pickax\w*|rakes?|spades?|pitchforks?)\b/], ["broom", /\bbrooms?\b/], ["sword", /\b(swords?|daggers?|kni(fe|ves)|spears?|blades?|weapons?)\b/], ["musket", /\b(guns?|muskets?|rifles?|cannons? ball)\b/], ["torch", /\b(torch(es)?|matches|fire)\b/], ["lantern", /\b(lanterns?|lamps?|candles?|light ?bulbs?)\b/],
  ["flower", /\b(flowers?|tulips?|roses?|bulbs?|bouquets?|lil(y|ies)|leaf|leaves|herbs?|seedlings?)\b/], ["picture", /\b(paintings?|pictures?|portraits?|photos?|photographs?|mirrors?|paint)\b/], ["vase", /\b(vases?|porcelain|pots?|jars?|urns?|pottery|jugs?|chinaware)\b/], ["bottle", /\b(bottles?|wine|beer|rum|medicines?|pills?|potions?|poison|perfume|vaccines?|soda|water|oil)\b/],
  ["jewel", /\b(jewels?|jewelry|diamonds?|gems?|rub(y|ies)|emeralds?|pearls?|rings?|necklaces?|jade)\b/], ["hat", /\b(hats?|helmets?|caps?|wigs?|turbans?)\b/], ["laptop", /\b(laptops?|computers?|screens?|tvs?|televisions?|tablets?|keyboards?|monitors?)\b/], ["basket", /\b(baskets?|fruits?|vegetables?|apples|grapes|corn|tomato(es)?|bananas?|crops?|peppers?)\b/], ["plate", /\b(plates?|food|meals?|dinner|lunch|dish(es)?|meat|cheese|noodles?|feast)\b/],
  ["rope", /\b(ropes?|chains?|handcuffs|wires?|cables?|whips?)\b/], ["brick", /\b(bricks?|stones?|rocks?|blocks?|steel|iron|tiles?)\b/], ["trophy", /\b(troph(y|ies)|medals?|awards?|prizes?|cups? of victory|goblets?|chalices?)\b/], ["stick", /\b(sticks?|canes?|staffs?|staves|wands?|poles?|bats?|sceptres?|scepters?|pointers?|rulers?|bow|arrows?|flutes?)\b/], ["microphone", /\b(microphones?|mics?|megaphones?)\b/], ["camera", /\b(cameras?|telescopes?|binoculars|microscopes?)\b/], ["wheel", /\b(wheels?|gears?|machines?|engines?|tires?|parts?)\b/],
  ["flag", /\b(flags?|banners?)\b/], ["sign", /\b(signs?|picket)\b/], ["cloth", /\b(cloths?|cotton|fabrics?|wool|textiles?|threads?|yarn|rugs?|carpets?|blankets?)\b/], ["key", /\bkeys?\b/], ["fish", /\bfish(es)?\b/], ["bag", /\b(bags?|purses?|suitcases?|luggage|bundles?|pouch(es)?)\b/],
];
// What is named in these words, as something that can be held up.
export function heldFor(text: string): string | null {
  const t = text.toLowerCase(), tool = first(toolWords, t);
  if (tool) return tool;
  if (/\b(silver|money|cash|wages?|pay(check)?|coins?|tax(es)?)\b/.test(t)) return /\b(bills?|cash|banknotes?|marks|dollars?|paper money)\b/.test(t) ? "bill" : "coin";
  if (/\bopium|spices?|gr?ain|salt|sugar|potato\w*|wheat|flour|tobacco|coal\b/.test(t)) return "sack";
  const words = t.replace(/[^a-z ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !/^(shows?|showing|event|events|sports|tour|concert|the|and|his|her|their|with|from|into|for|out|person|people|man|woman|men|worker|workers|banker|king|knight|shopper|house|shop|factory|bank|street|castle|buyer|customer|teacher|officials?|guards?|merchant|soldiers?|game|time|market)$/.test(w));
  for (const w of words) { const id = thingFor(w); if (id && !["person", "worker", "banker", "shopper", "king", "knight", "musketeer", "trooper", "house", "shop", "factory", "bank", "castle"].includes(id)) return id; }
  return null;
}
export const frameFor = (t: string): FrameId | null => any([
  ["close", /\b(close|close-?up|face|tight|zoom\w*|reaction)\b/i], ["top", /\b(top|bird.?s.?eye|straight down|overhead)\b/i], ["low", /\b(low|from below|looking up|heroic|giant)\b/i], ["high", /\b(high|from above|looking down)\b/i], ["over", /\b(over.the.shoulder|over (his|her|their)? ?shoulder|behind|pov)\b/i], ["two", /\b(two.?shot|medium|both|mid)\b/i], ["wide", /\b(wide|long shot|full|establishing|everyone|far)\b/i],
] as [FrameId, RegExp][], t);

// --- What somebody looks like -------------------------------------------------
const paint: Record<string, string> = { red: "#C93A32", crimson: "#9E2B34", maroon: "#7A2A33", orange: "#E9812F", yellow: "#EFC13B", gold: "#E3B23C", golden: "#E3B23C", green: "#3E8C5A", olive: "#76803F", teal: "#2B8A8A", blue: "#3D77C2", navy: "#263F73", indigo: "#3B3E86", purple: "#7A4FA6", violet: "#7A4FA6", pink: "#E07F9C", brown: "#7A5236", tan: "#C7A06D", beige: "#D9C5A0", cream: "#EFE4CA", white: "#F1EFE8", gray: "#878C93", grey: "#878C93", black: "#2A2D35", silver: "#B4BAC2" };
const COLOR = new RegExp(`\\b(?:(dark|light|bright|pale)\\s+)?(${Object.keys(paint).join("|")})\\b`, "g");
const shade = (hex: string, k: number) => "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, "0"); }).join("").toUpperCase();
const wears: [string, RegExp][] = [["hair", /hair|\bbun\b|beard|braid|mustache|moustache|queue/], ["hat", /hat|cap|crown|turban|helmet|headscarf|scarf|hood|bonnet|veil/], ["bottom", /pants|trousers|skirt|jeans|shorts|breeches/], ["top", /robe|coat|blazer|shirt|dress|jacket|tunic|suit|uniform|vest|gown|kimono|sari|toga|sweater|hoodie|cloak|cape|clothes|blouse|overalls/]];
// Skins go from 0, the lightest, to 7. Every region has a range, and a name picks inside it.
const regions: [[number, number], RegExp][] = [[[5, 7], /\b(africa\w*|mali\w*|ghana\w*|ethiopia\w*|zulu|kongo|congo\w*|swahili|nigeria\w*|kenya\w*|black (man|woman|boy|girl|american|guard|worker|soldier))\b/], [[0, 1], /\bwhite (man|woman|boy|girl|american)\b/], [[3, 5], /\b(india\w*|mughal|bengal\w*|sikh|sepoy)\b/], [[3, 4], /\b(aztec|maya\w*|inca|mexic\w*|native|andean|indigenous|filipin\w*|indonesia\w*|javanese|polynesia\w*|yap|yapese|micronesia\w*|hawaii\w*|samoa\w*|tahiti\w*|tenochtitlan)\b/], [[2, 4], /\b(arab\w*|egypt\w*|persia\w*|ottoman|turk\w*|moroccan|syrian?|istanbul|constantinople|baghdad|cairo|iran\w*|iraq\w*|mecca)\b/], [[1, 3], /\b(chin\w*|canton\w*|japan\w*|korea\w*|mongol\w*|vietnam\w*|beijing|peking|shanghai|guangzhou|tokyo|edo|kyoto|nagasaki)\b/], [[1, 2], /\b(spanish|ital\w*|greek|roman|portug\w*|spain|rome|venice|florence|athens|greece|lisbon)\b/], [[0, 1], /\b(british|english|german|french|dutch|irish|scottish|russian|swedish|viking|belgian|polish|europe\w*|britain|england|london|manchester|germany|berlin|france|paris|ireland|scotland|russia|moscow|holland|netherlands|amsterdam|sweden|poland|vienna)\b/]];
const jobs: [RegExp, Partial<Player> & { hat?: HatId }][] = [
  [/\bjudge\b/, { top: "#2A2D35", bottom: "#2A2D35", robe: true }], [/\bastronauts?\b/, { top: "#F1EFE8", bottom: "#E4E2DA" }],
  [/\b(king|sultan|shah|emperor|tsar|czar|pharaoh|prince)\b/, { hat: "crown", hatColor: "#E3B23C", top: "#8E2440", robe: true }], [/\b(queen|empress|princess)\b/, { hat: "crown", hatColor: "#E3B23C", top: "#7A4FA6", robe: true, cut: "bun" }], [/\b(burglars?|robbers?|thief|thieves|spy|spies)\b/, { hat: "beanie", hatColor: "#2A2D35", top: "#3B3F4C", bottom: "#2A2D35" }], [/\b(soldiers?|guards?|warriors?|legionar\w+|troops?|sepoys?|police\w*|officer|knights?|samurai|general|captain)\b/, { hat: "helmet", hatColor: "#6E7885", top: "#8E3A34", bottom: "#3A4152" }],
  [/\b(farmers?|peasants?|villagers?|fisher\w*)\b/, { hat: "straw", hatColor: "#E1C06C", top: "#6F8F5A", bottom: "#6B5139" }], [/\b(official|magistrate|governor|viceroy|commissioner|minister|mandarin|bureaucrat|inspector)\b/, { hat: "official", hatColor: "#23262E", top: "#263F73", robe: true }], [/\b(merchants?|traders?|banker|boss|owner|tycoon|landlord|lawyer|president|businessman|investor)\b/, { hat: "top", hatColor: "#2A2D35", top: "#3E5C4A", bottom: "#3A3530" }],
  [/\b(cook|chef|baker)\b/, { hat: "chef", hatColor: "#F4F1E8", top: "#F1EFE8", apron: true }], [/\b(miners?|builders?|construction|engineers?)\b/, { hat: "hard", hatColor: "#EFC13B", top: "#5E6470", bottom: "#46392F" }], [/\b(factory|dock|mill|steel|railroad)\b.*\bworkers?\b/, { top: "#5F7387", bottom: "#3A4152" }], [/\b(workers?|weavers?|laborers?|labourers?|blacksmith|craftsm\w+|mill girl|maid|servant|seamstress|shopkeepers?|sellers?|vendors?)\b/, { apron: true, top: "#A3673F", bottom: "#4A4038" }],
  [/\b(teacher|scholar|professor|scientist|philosopher|monk|priest|doctor|writer|poet)\b/, { top: "#4A5A7D", bottom: "#3B3F4C" }], [/\b(sailors?|pirates?)\b/, { hat: "scarf", hatColor: "#C93A32", top: "#E9E2D0", bottom: "#2F4666" }], [/\b(kid|child|boy|girl|son|daughter|student)\b/, { top: "#EFC13B", bottom: "#3D77C2" }],
];
// Real people are drawn as who they were, whatever the chatbot forgot to say.
const seen: [[number, number], RegExp][] = [[[5, 6], /\b(frank wills|martin luther king|rosa parks|frederick douglass|harriet tubman|sojourner truth|malcolm x|booker t|du bois|ida b|jackie robinson|ruby bridges|thurgood marshall|jesse owens|muhammad ali|madam c|toussaint|mansa musa|nelson mandela)/], [[0, 1], /\b(nixon|james mccord|buzz aldrin|neil armstrong|gene kranz|james blake|howard hunt|gordon liddy|george washington|jefferson|john adams|madison|hamilton|lincoln|ulysses|roosevelt|woodrow wilson|coolidge|hoover|truman|eisenhower|kennedy|lyndon johnson|jimmy carter|reagan|carnegie|rockefeller|j\.? ?p\.? morgan|vanderbilt|henry ford|edison|benjamin franklin|einstein|napoleon|churchill|stalin|lenin|hitler|queen victoria|adam smith|karl marx|keynes|newton|darwin|columbus|cort[eé]s|pizarro|bismarck)\b/]];
const gap = (a: string, b: string) => [1, 3, 5].reduce((n, i) => n + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0), tones = ["#F7D3B5", "#EDBE98", "#E2AC80", "#CD9263", "#B3764A", "#8F5A38", "#6F432A", "#523021"];
const wardrobe = ["#C75B45", "#3D77C2", "#3E8C5A", "#D9A23B", "#7A4FA6", "#2B8A8A", "#B7506E", "#5D6C86"], pants = ["#3A4152", "#4A4038", "#5C4632", "#2F4666"], manes = ["#231A17", "#3B2519", "#5E3B22", "#8A5A2C", "#C98A3A", "#B5492B"];
export function dressedAs(name: string, about: string, place = ""): Player {
  const said = `${name}, ${about}`.toLowerCase(), h = hash(name.toLowerCase()), pick = <T,>(l: readonly T[], k: number) => l[(h >>> k) % l.length];
  const woman = /\b(woman|girl|queen|empress|princess|mother|wife|daughter|sister|lady|grandmother|she|her|female|maid|seamstress|mrs|widow|dress|skirt|bun|bonnet)\b/.test(said), kid = /\b(kid|child|children|boy|girl|son|daughter|little|baby)\b/.test(said) && !/\bmill girl\b/.test(said), old = /\b(old|elderly|aging|ancient|grandfather|grandmother|wise)\b/.test(said);
  const own = seen.find(([, w]) => w.test(name.toLowerCase())) ?? regions.find(([, w]) => w.test(said)), region = own ?? regions.find(([, w]) => w.test(place.toLowerCase())), [lo, hi] = region?.[0] ?? [0, 6], eastern = /\b(chin|canton|japan|korea|mongol|vietnam)/.test(own ? said : `${said} ${place.toLowerCase()}`) && region !== undefined && region[0][0] === 1 && region[0][1] === 3;
  const p: Player = { name, about, joke: "", skin: lo + ((h >>> 3) % (hi - lo + 1)), hair: lo >= 2 || eastern ? manes[0] : pick(manes, 6), cut: woman ? pick(["long", "bun", "long"] as const, 9) : lo >= 5 ? "curly" : pick(["short", "short", "curly"] as const, 9), hat: "none", hatColor: "#30353F", top: pick(wardrobe, 12), bottom: pick(pants, 15), robe: false, beard: false, glasses: /\b(glasses|spectacles)\b/.test(said), apron: /\bapron\b/.test(said), suit: false, badge: false, size: kid ? 0.74 : 1 };
  // A trade gives the whole costume, and what is said about it changes that.
  const job = jobs.find(([w]) => w.test(said)); if (job) Object.assign(p, job[1]);
  if (seen[1][1].test(name.toLowerCase()) && !woman) p.cut = "short";
  // Nobody guards an office in armour, and top hats went out with the twenties.
  const region0 = regionFor(place), west = /^(american|european|modern)$/.test(region0 ?? "") || (region0 === null && place !== ""), y = yearIn(place) ?? (region0 === "modern" ? 2020 : region0 === null ? 0 : 1800), law = /\b(police\w*|cops?|officer|sheriff|detective|security|night guard|watchman|guards?)\b/.test(said);
  if (p.hat === "helmet" && law && y >= (west ? 1850 : 1920)) Object.assign(p, { hat: "police", hatColor: "#22304F", top: "#2F4470", bottom: "#22304F", badge: true });
  else if (p.hat === "helmet" && y >= 1914) Object.assign(p, { hat: "steel", hatColor: "#5F6B4C", top: "#6F7A55", bottom: "#565E42" });
  if (y >= 1925 && p.hat === "top") Object.assign(p, { hat: "none", suit: true, top: "#34405A", bottom: "#34405A" });
  if (p.hat === "beanie" && y < 1880) p.hat = "scarf";
  if ((/\bsuit\b/.test(said) && !/\b(space ?suit|astronaut|diver)\b/.test(said)) || (y >= 1925 && /\b(senator|congressman|congresswoman|politician|reporter|journalist|manager|agent|detective|economist|chairman)\b/.test(said))) { p.suit = true; p.badge = false; if (p.hat === "beanie") p.hat = "none"; }
  // A top hat is for gentlemen, the robe of an official for the east, and nobody in a bank needs an apron.
  if (woman && (p.hat === "top" || p.hat === "bowler")) p.hat = "none";
  if (p.hat === "official" && !eastern) Object.assign(p, { hat: "none", top: "#33415E", bottom: "#2A2F3C", robe: false, glasses: true });
  if (/\b(bank|office)\b/.test(said) || (/\b(coat|jacket|suit)\b/.test(said) && !/\bapron\b/.test(said))) p.apron = false;
  if (woman && p.cut === "short") p.cut = "long";
  if (eastern && !woman && /\b(qing|1[678]\d\d|canton|opium)\b/.test(`${said} ${place.toLowerCase()}`)) { p.cut = "queue"; if (p.hat === "top") Object.assign(p, { hat: "skull", hatColor: "#23262E", robe: true }); }
  if (/\b(chinese|china|canton|vietnam)/.test(own ? said : `${said} ${place}`.toLowerCase()) && eastern && p.hat === "straw") p.hat = "cone";
  if (/\b(old|elderly|gray|grey|white)[- ]?(hair|bearded|beard|man|woman|teacher|scholar|king)?/.test(said) && old) p.hair = "#C9C9C6";
  if (/\b(beard|bearded)\b/.test(said) || (old && !woman && h % 3 > 0)) p.beard = true;
  if (/\b(bald)\b/.test(said)) p.cut = "bald"; if (/\b(long hair)\b/.test(said)) p.cut = "long"; if (/\b(bun|bonnet)\b/.test(said)) p.cut = "bun"; if (/\b(curly|afro)\b/.test(said)) p.cut = "curly"; if (/\b(braid|queue|pigtail|ponytail)\b/.test(said)) p.cut = "queue";
  const hat = any<HatId>([["none", /\b(no hat|bareheaded)\b/], ["police", /\b(police|peaked|officer.?s) (cap|hat)\b/], ["beanie", /\b(beanie|knit(ted)? (cap|hat)|ski mask)\b/], ["crown", /\bcrown\b/], ["top", /\btop hat|tall (black )?hat\b/], ["bowler", /\bbowler\b/], ["cone", /\b(cone|conical) hat\b/], ["straw", /\bstraw hat\b/], ["turban", /\bturban\b|\bfez\b/], ["helmet", /\bhelmet\b/], ["tricorn", /\b(tricorn|three.cornered)/], ["hard", /\bhard hat\b/], ["chef", /\bchef.?s hat\b/], ["scarf", /\b(headscarf|bandana|head ?wrap|hijab|kerchief|veil)\b/], ["skull", /\b(skull ?cap|round cap|(small|little) (black )?cap)\b/], ["official", /\bofficial.?s hat\b/], ["cap", /\b(cap|beret)\b/], ["bowler", /\bhat\b/]], said); if (hat) p.hat = hat;
  if (/\b(robe|gown|kimono|sari|toga|dress|tunic|cloak|hanbok|kaftan|habit)\b/.test(said) || (woman && !/\b(pants|trousers|jeans)\b/.test(said) && place !== "" && !/\b(20[0-2]\d|19[6-9]\d|today|modern)\b/.test(place))) p.robe = true;
  if (/\b(shirt|jacket|suit|coat|uniform|hoodie|trousers|pants|jeans)\b/.test(said) && !/\b(robe|gown|kimono|dress)\b/.test(said)) p.robe = false;
  // A colour goes to the piece of clothing named next.
  for (const m of about.toLowerCase().matchAll(COLOR)) {
    const hex = shade(paint[m[2]], m[1] === "dark" ? -0.32 : m[1] === "light" || m[1] === "pale" ? 0.35 : 0), next = about.toLowerCase().slice(m.index + m[0].length, m.index + m[0].length + 26).split(/[,;.]| and | with /)[0], what = first(wears.map(([k, w]) => [k, w] as [string, RegExp]), next);
    if (what === "hair") p.hair = m[2] === "red" ? "#B5492B" : m[2] === "white" || m[2] === "gray" || m[2] === "grey" ? "#CDCDCA" : hex; else if (what === "hat") p.hatColor = hex; else if (what === "bottom") p.bottom = hex; else if (what === "top" ) p.top = hex;
  }
  // A suit is one cloth from collar to shoe.
  if (p.suit && !/\b(pants|trousers|skirt)\b/.test(said)) p.bottom = p.top;
  // In a shirt of the colour of the skin somebody looks undressed.
  if (gap(p.top, tones[p.skin]) < 62) p.top = [...wardrobe].sort((a, b) => gap(b, tones[p.skin]) - gap(a, tones[p.skin]))[h % 3];
  if (/\bblond\w*\b/.test(said)) p.hair = "#E0B65A";
  return p;
}
// Somebody the chatbot sent on without introducing them.
export const extras = /\b(police officers?|soldiers?|guards?|officials?|police(man|men|woman)?|officers?|crowds?|workers?|farmers?|peasants?|merchants?|traders?|customers?|shoppers?|buyers?|sellers?|shopkeepers?|vendors?|villagers?|townspeople|people|sailors?|students?|kids?|children|bankers?|judge|boss|king|queen|emperor|miners?|baker|teacher|messengers?|servants?|neighbou?rs?|family|mother|father|wife|husband|man|woman|men|women|boy|girl|thief|thieves|spy|spies|burglars?|robbers?|reporters?|journalists?|lawyers?|detectives?|agents?|senators?|president|doctors?|nurses?|scientists?|engineers?|astronauts?|drivers?|cops?|captain|general|landlord|tax collectors?)\b/i;
