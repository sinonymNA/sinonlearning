// Countries that are no longer there, as the land of today that they roughly
// covered. A chatbot writes "Byzantine Empire", which is on no map of today,
// and the scene used to come out empty. These are outlines made of whole
// countries and provinces, for telling a story and not for measuring: the
// Coach asks the author to check them. Pure; every name is checked against
// the land data in studioDirect.test.mjs.
type Snap = [year: number, lands: string];
const NAF = "Morocco|Algeria|Tunisia", BALKANS = "Bulgaria|Greece|Serbia|Macedonia|Albania|Bosnia and Herz.|Montenegro|Kosovo", LEVANT = "Syria|Lebanon|Israel|Palestine|Jordan";
const STEPPE = "Kazakhstan|Uzbekistan|Turkmenistan|Kyrgyzstan|Tajikistan";
const SOUTH = "Zhejiang, China|Fujian, China|Jiangxi, China|Hubei, China|Hunan, China|Guangdong, China|Guangxi, China|Sichuan, China";
const realms: [names: string, snaps: Snap[]][] = [
  ["roman empire,rome,romans", [[-100, `Italy|Spain|Portugal|Greece|Tunisia|Albania`], [117, `Italy|Spain|Portugal|France|Belgium|Switzerland|Austria|Slovenia|Croatia|${BALKANS}|Romania|Turkey|Cyprus|${LEVANT}|Egypt|Libya|${NAF}|England|Wales`]]],
  ["roman republic", [[-146, "Italy|Spain|Greece|Tunisia"], [-44, "Italy|Spain|Portugal|France|Belgium|Greece|Tunisia|Syria"]]],
  ["western roman empire", [[395, `Italy|Spain|Portugal|France|Belgium|Switzerland|Austria|Croatia|${NAF}|England`]]],
  ["byzantine empire,byzantium,eastern roman empire,byzantines,eastern rome", [[395, `Greece|Turkey|Bulgaria|Macedonia|Serbia|Cyprus|${LEVANT}|Egypt`], [555, `Greece|Turkey|Bulgaria|Macedonia|Serbia|Albania|Italy|Cyprus|${LEVANT}|Egypt|Tunisia|Libya`], [1025, "Greece|Turkey|Bulgaria|Macedonia|Serbia|Albania|Cyprus"], [1180, "Greece|Bulgaria|Macedonia|Albania"], [1450, "Istanbul, Turkey"]]],
  ["ottoman empire,ottomans,ottoman turks", [[1300, "Bilecik, Turkey|Bursa, Turkey|Eskisehir, Turkey"], [1400, "Turkey|Bulgaria|Macedonia|Greece"], [1481, `Turkey|${BALKANS}`], [1566, `Turkey|${BALKANS}|Romania|Hungary|Cyprus|${LEVANT}|Iraq|Egypt|Libya|Tunisia|Algeria`], [1800, `Turkey|${BALKANS}|Romania|Cyprus|${LEVANT}|Iraq|Egypt|Libya|Tunisia`], [1900, `Turkey|Albania|Macedonia|${LEVANT}|Iraq|Libya`]]],
  ["mongol empire,mongols,the mongols", [[1206, "Mongolia"], [1227, `Mongolia|${STEPPE}|Inner Mongolia, China|Gansu, China|Xinjiang, China`], [1279, `Mongolia|China|North Korea|South Korea|${STEPPE}|Afghanistan|Iran|Iraq|Azerbaijan|Armenia|Georgia|Ukraine`]]],
  ["yuan dynasty,yuan china,yuan empire", [[1279, "Mongolia|China|North Korea|South Korea"]]],
  ["golden horde", [[1300, "Kazakhstan|Ukraine|Moldova"]]],
  ["ilkhanate", [[1300, "Iran|Iraq|Azerbaijan|Armenia|Georgia|Turkmenistan"]]],
  ["soviet union,ussr,soviets,u.s.s.r.", [[1930, `Russia|Ukraine|Belarus|Georgia|Armenia|Azerbaijan|${STEPPE}`], [1945, `Russia|Ukraine|Belarus|Moldova|Estonia|Latvia|Lithuania|Georgia|Armenia|Azerbaijan|${STEPPE}`]]],
  ["russian empire,imperial russia", [[1900, `Russia|Ukraine|Belarus|Moldova|Estonia|Latvia|Lithuania|Finland|Georgia|Armenia|Azerbaijan|${STEPPE}`]]],
  ["abbasid caliphate,abbasids,abbasid empire", [[800, `Iraq|Iran|${LEVANT}|Egypt|Saudi Arabia|Yemen|Oman|Kuwait|Libya|Tunisia|Turkmenistan|Uzbekistan|Afghanistan|Azerbaijan|Armenia`]]],
  ["umayyad caliphate,umayyads", [[720, `Iraq|Iran|${LEVANT}|Egypt|Saudi Arabia|Yemen|Oman|Kuwait|Libya|${NAF}|Spain|Portugal|Turkmenistan|Uzbekistan|Afghanistan|Pakistan`]]],
  ["mughal empire,mughals", [[1530, "Punjab, Pakistan|Punjab, India|Haryana, India|Delhi, India|Uttar Pradesh, India|Rajasthan, India|Afghanistan"], [1700, "India|Pakistan|Bangladesh|Afghanistan"]]],
  ["safavid empire,safavids", [[1600, "Iran|Azerbaijan|Armenia|Iraq"], [1700, "Iran|Azerbaijan|Armenia"]]],
  ["achaemenid empire,persian empire,persia,persians", [[-500, `Iran|Iraq|Turkey|${LEVANT}|Egypt|Afghanistan|Pakistan|Turkmenistan|Uzbekistan|Azerbaijan|Armenia|Cyprus`]]],
  ["empire of alexander,alexander's empire,macedonian empire,empire of alexander the great", [[-323, `Greece|Macedonia|Turkey|${LEVANT}|Egypt|Iraq|Iran|Afghanistan|Pakistan|Turkmenistan`]]],
  ["qing dynasty,qing china,qing empire,qing", [[1650, "China"], [1800, "China|Mongolia|Taiwan"]]],
  ["ming dynasty,ming china,ming", [[1400, "Beijing, China|Hebei, China|Shandong, China|Shanxi, China|Shaanxi, China|Henan, China|Jiangsu, China|Anhui, China|Zhejiang, China|Fujian, China|Jiangxi, China|Hubei, China|Hunan, China|Guangdong, China|Guangxi, China|Guizhou, China|Yunnan, China|Sichuan, China"]]],
  ["song dynasty,song china,northern song,northern song dynasty", [[960, "Henan, China|Shaanxi, China|Shandong, China|Hebei, China|Jiangsu, China|Anhui, China"], [979, `Hebei, China|Shandong, China|Shanxi, China|Shaanxi, China|Henan, China|Jiangsu, China|Anhui, China|Shanghai, China|Chongqing, China|${SOUTH}`], [1127, `Jiangsu, China|Anhui, China|Shanghai, China|Chongqing, China|${SOUTH}`]]],
  ["southern song,southern song dynasty", [[1127, `Jiangsu, China|Anhui, China|Shanghai, China|Chongqing, China|${SOUTH}`]]],
  ["jin dynasty,jin empire,jurchen jin,jurchens", [[1127, "Hebei, China|Beijing, China|Tianjin, China|Shandong, China|Shanxi, China|Shaanxi, China|Henan, China|Liaoning, China|Jilin, China|Heilongjiang, China"]]],
  ["mali empire,empire of mali", [[1330, "Mali|Senegal|Gambia|Guinea"]]],
  ["songhai empire,songhai,songhay", [[1500, "Mali|Niger|Senegal|Gambia"]]],
  ["ghana empire,empire of ghana", [[1000, "Kayes, Mali|Koulikoro, Mali"]]],
  ["inca empire,incas,inca", [[1525, "Peru|Ecuador|Bolivia"]]],
  ["aztec empire,aztecs", [[1519, "Puebla, Mexico|Veracruz, Mexico|Morelos, Mexico|Guerrero, Mexico|Hidalgo, Mexico|Oaxaca, Mexico|México, Mexico"]]],
  ["maurya empire,mauryan empire,mauryas", [[-250, "India|Pakistan|Bangladesh|Nepal|Afghanistan"]]],
  ["gupta empire,guptas", [[400, "Uttar Pradesh, India|Bihar, India|West Bengal, India|Madhya Pradesh, India|Rajasthan, India|Gujarat, India|Punjab, India|Haryana, India|Bangladesh"]]],
  ["delhi sultanate", [[1330, "India|Pakistan"]]],
  ["khmer empire,khmer", [[1200, "Cambodia|Laos|Thailand"]]],
  ["austria-hungary,austro-hungarian empire,austria hungary", [[1914, "Austria|Hungary|Czechia|Slovakia|Slovenia|Croatia|Bosnia and Herz."]]],
  ["yugoslavia", [[1950, "Serbia|Croatia|Slovenia|Bosnia and Herz.|Macedonia|Montenegro|Kosovo"]]],
  ["czechoslovakia", [[1920, "Czechia|Slovakia"]]],
  ["prussia,kingdom of prussia", [[1800, "Brandenburg, Germany|Berlin, Germany"]]],
  ["napoleonic empire,napoleon's empire,french empire,napoleonic france", [[1812, "France|Belgium|Netherlands|Italy|Spain|Switzerland"]]],
  ["british india,british raj,the raj", [[1850, "India|Pakistan|Bangladesh"]]],
  ["japanese empire,empire of japan,imperial japan", [[1868, "Japan"], [1895, "Japan|Taiwan"], [1910, "Japan|Taiwan|South Korea|North Korea"], [1932, "Japan|Taiwan|South Korea|North Korea|Heilongjiang, China|Jilin, China|Liaoning, China"], [1942, "Japan|Taiwan|South Korea|North Korea|Heilongjiang, China|Jilin, China|Liaoning, China|Hebei, China|Shandong, China|Jiangsu, China|Philippines|Malaysia|Indonesia|Myanmar|Vietnam|Laos|Cambodia|Singapore"]]],
  ["thirteen colonies,13 colonies,the thirteen colonies", [[1770, ["Massachusetts", "New Hampshire", "Rhode Island", "Connecticut", "New York", "New Jersey", "Pennsylvania", "Delaware", "Maryland", "Virginia", "North Carolina", "South Carolina", "Georgia"].map((x) => `${x}, United States of America`).join("|")]]],
  ["confederacy,confederate states,confederate states of america,the confederacy", [[1861, ["Virginia", "North Carolina", "South Carolina", "Georgia", "Florida", "Alabama", "Mississippi", "Louisiana", "Texas", "Arkansas", "Tennessee"].map((x) => `${x}, United States of America`).join("|")]]],
  // Parts of the world that go by one name.
  ["anatolia,asia minor", [[0, "Turkey"]]], ["mesopotamia", [[0, "Iraq"]]], ["gaul", [[0, "France|Belgium"]]], ["iberia,iberian peninsula", [[0, "Spain|Portugal"]]], ["the levant,levant", [[0, LEVANT]]], ["balkans,the balkans", [[0, BALKANS]]],
  ["scandinavia", [[0, "Norway|Sweden|Denmark"]]], ["central asia", [[0, STEPPE]]], ["korea", [[0, "South Korea|North Korea"]]], ["north africa,maghreb", [[0, NAF]]], ["indochina,french indochina", [[0, "Vietnam|Laos|Cambodia"]]], ["arabia,arabian peninsula", [[0, "Saudi Arabia|Yemen|Oman|United Arab Emirates|Qatar|Kuwait"]]],
];
const key = (s: string) => s.toLowerCase().replace(/^the /, "").replace(/[’]/g, "'").trim();
const index = new Map(realms.flatMap(([names, snaps]) => names.split(",").map((n) => [key(n), snaps] as const)));
// The land under a name in a year: the latest picture of it that is not later.
export function realm(name: string, year?: number): string[] | null {
  const snaps = index.get(key(name));
  if (!snaps) return null;
  const at = year === undefined ? (snaps.length > 1 ? snaps.reduce((a, b) => (b[1].length > a[1].length ? b : a)) : snaps[0]) : (snaps.findLast((s) => s[0] <= year + (year < 1800 ? 5 : 0)) ?? snaps[0]);
  return at[1].split("|");
}
// The years at which its land changed, between two others.
export const turnsOf = (name: string, from: number, to: number) => (index.get(key(name)) ?? []).map((s) => s[0]).filter((y) => y > from + 5 && y < to - 5);
export const realmNames = realms.map(([names]) => names.split(",")[0]);
export const allRealms = realms;
