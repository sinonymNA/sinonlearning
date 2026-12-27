// Two lists of places, so typing or pasting a name puts it on the map with no
// geocoding service. The short one here holds what history talks about and wins;
// every other city on Earth with 15,000 people comes from map/places.txt
// (`learnPlaces`, fed by geo.ts). Cities are [longitude, latitude]. Several have
// their historical names too, because that is what a history script will say.
export type Place = { name: string; coords: [number, number]; zoom: number; country?: string };

// Name|lon|lat, with other names after commas.
const cities = `Osaka|135.5|34.69
Edo|139.69|35.69
Tokyo|139.69|35.69
Kyoto|135.77|35.01
Nagasaki|129.87|32.75
Hiroshima|132.46|34.39
Beijing,Peking|116.4|39.9
Shanghai|121.47|31.23
Nanjing,Nanking|118.8|32.06
Xi'an,Chang'an,Xian|108.94|34.34
Guangzhou,Canton|113.26|23.13
Hangzhou|120.16|30.27
Wuhan|114.3|30.59
Dunhuang|94.66|40.14
Hong Kong|114.17|22.32
Macau,Macao|113.54|22.2
Taipei|121.56|25.03
Seoul|126.98|37.57
Pyongyang|125.75|39.03
Hanoi|105.85|21.03
Saigon,Ho Chi Minh City|106.66|10.78
Dien Bien Phu|103.02|21.39
Angkor|103.87|13.41
Bangkok|100.5|13.76
Ayutthaya|100.57|14.36
Singapore|103.82|1.35
Malacca,Melaka|102.25|2.19
Batavia,Jakarta|106.85|-6.21
Manila|120.98|14.6
Calcutta,Kolkata|88.36|22.57
Bombay,Mumbai|72.88|19.08
Delhi,New Delhi|77.21|28.61
Agra|78.01|27.18
Madras,Chennai|80.27|13.08
Goa|73.83|15.5
Calicut|75.78|11.26
Lahore|74.34|31.55
Amritsar|74.87|31.63
Kabul|69.17|34.53
Kandahar|65.71|31.61
Samarkand|66.98|39.65
Bukhara|64.42|39.77
Kashgar|75.99|39.47
Karakorum|102.83|47.2
Baghdad|44.36|33.31
Basra|47.78|30.51
Babylon|44.42|32.54
Mosul,Nineveh|43.13|36.34
Tehran|51.39|35.69
Isfahan|51.67|32.65
Persepolis|52.89|29.93
Hormuz|56.46|27.1
Mecca|39.83|21.42
Medina|39.61|24.47
Aden|45.03|12.79
Muscat|58.41|23.59
Dubai|55.27|25.2
Jerusalem|35.21|31.78
Damascus|36.29|33.51
Aleppo|37.16|36.2
Beirut|35.5|33.89
Tyre|35.2|33.27
Constantinople,Istanbul,Byzantium|28.98|41.01
Ankara|32.86|39.93
Troy|26.24|39.96
Gallipoli|26.4|40.2
Athens|23.73|37.98
Sparta|22.43|37.07
Cairo|31.24|30.04
Alexandria|29.92|31.2
Suez|32.55|29.97
Carthage|10.32|36.85
Tunis|10.18|36.81
Algiers|3.06|36.75
Fez|-5.0|34.03
Marrakesh|-7.99|31.63
Timbuktu|-3.0|16.77
Gao|-0.04|16.27
Djenne|-4.55|13.91
Benin City|5.63|6.34
Lagos|3.38|6.52
Elmina|-1.35|5.08
Accra|-0.19|5.6
Luanda|13.23|-8.84
Addis Ababa|38.75|9.03
Adwa|38.9|14.17
Axum,Aksum|38.72|14.13
Mogadishu|45.32|2.05
Mombasa|39.67|-4.04
Zanzibar|39.2|-6.17
Kilwa|39.52|-8.96
Great Zimbabwe|30.93|-20.27
Johannesburg|28.05|-26.2
Cape Town|18.42|-33.92
Rome|12.5|41.9
Venice|12.34|45.44
Florence|11.26|43.77
Genoa|8.93|44.41
Milan|9.19|45.46
Naples|14.27|40.85
Pompeii|14.49|40.75
Syracuse|15.29|37.08
Madrid|-3.7|40.42
Seville|-5.98|37.39
Granada|-3.6|37.18
Barcelona|2.17|41.39
Guernica|-2.68|43.32
Lisbon|-9.14|38.72
Porto|-8.61|41.15
Paris|2.35|48.86
Versailles|2.13|48.8
Marseille|5.37|43.3
Lyon|4.84|45.76
Bordeaux|-0.58|44.84
Verdun|5.38|49.16
Calais|1.86|50.95
Normandy|-0.6|49.3
London|-0.12|51.51
Liverpool|-2.98|53.41
Manchester|-2.24|53.48
Birmingham|-1.9|52.48
Edinburgh|-3.19|55.95
Glasgow|-4.25|55.86
Dublin|-6.26|53.35
Belfast|-5.93|54.6
Amsterdam|4.9|52.37
Rotterdam|4.48|51.92
Antwerp|4.4|51.22
Bruges|3.22|51.21
Brussels|4.35|50.85
Waterloo|4.41|50.68
Hamburg|9.99|53.55
Berlin|13.4|52.52
Munich|11.58|48.14
Frankfurt|8.68|50.11
Nuremberg|11.08|49.45
Dresden|13.74|51.05
Cologne|6.96|50.94
Weimar|11.33|50.98
Wittenberg|12.65|51.87
Augsburg|10.9|48.37
Vienna|16.37|48.21
Prague|14.42|50.08
Budapest|19.04|47.5
Warsaw|21.01|52.23
Gdansk,Danzig|18.65|54.35
Krakow|19.94|50.06
Yalta|34.17|44.5
Kyiv,Kiev|30.52|50.45
Odessa,Odesa|30.72|46.48
Sevastopol|33.52|44.62
Chernobyl|30.1|51.39
Moscow|37.62|55.75
St Petersburg,Saint Petersburg,Petrograd,Leningrad|30.34|59.93
Stalingrad,Volgograd|44.52|48.71
Novgorod|31.28|58.52
Vladivostok|131.89|43.12
Stockholm|18.07|59.33
Copenhagen|12.57|55.68
Oslo|10.75|59.91
Helsinki|24.94|60.17
Reykjavik|-21.94|64.15
Belgrade|20.46|44.79
Sarajevo|18.41|43.86
Bucharest|26.1|44.43
Sofia|23.32|42.7
Geneva|6.14|46.2
Zurich|8.54|47.37
New York,New York City,Wall Street,New Amsterdam|-74.01|40.71
Boston|-71.06|42.36
Philadelphia|-75.17|39.95
Washington DC,Washington, D.C.|-77.04|38.91
Baltimore|-76.61|39.29
Richmond|-77.44|37.54
Gettysburg|-77.23|39.83
Jamestown|-76.78|37.21
Charleston|-79.93|32.78
Savannah|-81.09|32.08
Atlanta|-84.39|33.75
Dacula|-83.9|33.99
Montgomery|-86.3|32.37
Selma|-87.02|32.41
Memphis|-90.05|35.15
Miami|-80.19|25.76
New Orleans|-90.07|29.95
St. Louis,St Louis|-90.2|38.63
Chicago|-87.63|41.88
Detroit|-83.05|42.33
Cleveland|-81.69|41.5
Pittsburgh|-80.0|40.44
Tulsa|-95.99|36.15
Dallas|-96.8|32.78
Houston|-95.37|29.76
Denver|-104.99|39.74
Santa Fe|-105.94|35.69
Las Vegas|-115.14|36.17
Los Angeles|-118.24|34.05
San Francisco|-122.42|37.77
Seattle|-122.33|47.61
Los Alamos|-106.3|35.88
Honolulu|-157.86|21.31
Pearl Harbor|-157.95|21.36
Toronto|-79.38|43.65
Montreal|-73.57|45.5
Quebec City|-71.21|46.81
Mexico City,Tenochtitlan|-99.13|19.43
Veracruz|-96.13|19.17
Havana|-82.37|23.11
Panama City|-79.52|8.98
Port-au-Prince|-72.34|18.54
Kingston|-76.79|17.97
Bogota|-74.07|4.71
Cartagena|-75.51|10.39
Caracas|-66.9|10.48
Quito|-78.47|-0.18
Lima|-77.04|-12.05
Cusco,Cuzco|-71.97|-13.53
Machu Picchu|-72.54|-13.16
Potosi|-65.75|-19.58
La Paz|-68.15|-16.5
Santiago|-70.67|-33.45
Buenos Aires|-58.38|-34.6
Rio de Janeiro|-43.17|-22.91
Sao Paulo|-46.63|-23.55
Salvador|-38.5|-12.97
Brasilia|-47.88|-15.79
Sydney|151.21|-33.87
Melbourne|144.96|-37.81
Auckland|174.76|-36.85
Antioch,Antakya|36.16|36.2
Caffa,Kaffa,Feodosia|35.38|45.03
Quanzhou,Zaitun|118.59|24.87
Ningbo|121.55|29.87
Fuzhou|119.3|26.08
Palos|-6.89|37.23
Cadiz|-6.29|36.53
Trafalgar|-6.03|36.18
Gibraltar|-5.35|36.14
Acapulco|-99.88|16.85
Plymouth|-4.14|50.37
Bristol|-2.59|51.45
Portsmouth|-1.09|50.8
Southampton|-1.4|50.9
Hastings|0.57|50.85
Dover|1.31|51.13
Dunkirk|2.38|51.03
Cherbourg|-1.62|49.64
Queenstown,Cobh|-8.3|51.85
Cape of Good Hope|18.47|-34.36
Cape Horn|-67.27|-55.98
Saint Helena,St Helena|-5.7|-15.96
Santo Domingo|-69.93|18.48
Hispaniola|-71|19
San Salvador Island|-74.5|24.05
Nassau|-77.34|25.06
Port Royal|-76.84|17.94
Barbados|-59.55|13.17
Canary Islands,Canaries|-15.6|28.1
Azores|-25.7|37.75
Madeira|-16.95|32.75
Cape Verde Islands|-23.6|15.1
Sao Tome|6.73|0.34
Messina|15.55|38.19
Palermo|13.36|38.12
Malta|14.5|35.9
Crete|24.9|35.24
Rhodes|28.22|36.44
Acre|35.08|32.93
Jaffa|34.75|32.05
Trebizond,Trabzon|39.72|41
Merv|62.19|37.66
Sarai|47.44|47.2
Balkh|66.9|36.76
Lubeck|10.69|53.87
Bergen|5.32|60.39
Suez Canal|32.3|30.6
Panama Canal|-79.7|9.1
Mocha|43.25|13.32
Siraf|52.34|27.67
Sijilmasa|-4.28|31.28
Malindi|40.12|-3.22
Sofala|34.75|-20.15
Colombo|79.85|6.93
Galle|80.22|6.03
Cochin,Kochi|76.26|9.97
Surat|72.83|21.17
Palembang|104.75|-2.98
Banda Islands|129.9|-4.53
Spice Islands,Moluccas,Maluku,Ternate|127.38|0.79
Botany Bay|151.22|-34
Tahiti|-149.45|-17.65
Easter Island,Rapa Nui|-109.35|-27.12
Guam|144.79|13.44
Midway Atoll,Midway Island|-177.37|28.21
Hawaii|-155.5|19.6
Halifax|-63.57|44.65
Newfoundland|-56|48.5
L'Anse aux Meadows|-55.53|51.6
Nantucket|-70.1|41.28
Provincetown,Cape Cod|-70.18|42.06
Omaha|-95.94|41.26
Promontory Summit|-112.55|41.62
Sacramento|-121.49|38.58
Oregon City|-122.61|45.36
Fort Laramie|-104.56|42.21
Cordoba,Córdoba|-4.78|37.88
Toledo|-4.02|39.86
Taghaza|-5|23.6
Turfan,Turpan|89.19|42.95
Lanzhou|103.83|36.06
Tabriz|46.29|38.08
Fort Vancouver|-122.66|45.62
Dawson City|-139.43|64.06
Port Arthur|121.26|38.81
Tianjin,Tientsin|117.2|39.13
Jeddah|39.19|21.49
Tangier|-5.8|35.77
Dakar|-17.45|14.69
Freetown|-13.23|8.48
Massawa|39.45|15.61
Khartoum|32.53|15.6
Nairobi|36.82|-1.29
Kimberley|24.76|-28.74
Kufa|44.4|32.03
Cambay,Khambhat|72.62|22.31
Pataliputra,Patna|85.14|25.61
Taxila|72.8|33.74
Herat|62.2|34.35
Nishapur|58.8|36.21
Rayy|51.43|35.59
Palmyra|38.27|34.55
Petra|35.44|30.33
Sidon|35.37|33.56
Corinth|22.93|37.94
Luxor|32.64|25.69
Meroe|33.75|16.94
Kumbi Saleh,Koumbi Saleh|-7.97|15.77
Niani|-8.38|11.38
Walata,Oualata|-7.02|17.3
Awdaghust,Aoudaghost|-10.41|17.42
Mbanza Kongo|14.24|-6.27
Gorée|-17.4|14.67
Bodh Gaya|84.99|24.7
Multan|71.47|30.2
Tbilisi|44.79|41.72
Sinope|35.15|42.03
Smyrna,Izmir|27.14|38.42
Ephesus|27.34|37.94
Susa|48.26|32.19
Ctesiphon|44.58|33.09
Ravenna|12.2|44.42
Pisa|10.4|43.72
Ceuta|-5.31|35.89
Oran|-0.64|35.7
Tripoli|13.19|32.89
Mossel Bay|22.14|-34.18
Port Said|32.3|31.26
Rangoon,Yangon|96.16|16.8
Makassar|119.43|-5.14
Cebu|123.89|10.32
Callao|-77.13|-12.05
Valparaiso,Valparaíso|-71.62|-33.05
Montevideo|-56.19|-34.9
Recife,Pernambuco|-34.88|-8.05
Tikal|-89.62|17.22
Cahokia|-90.06|38.65
Chichen Itza,Chichén Itzá|-88.57|20.68
Palenque|-92.05|17.48
Cholula|-98.3|19.06
Panmunjom,Panmunjeom|126.68|37.96
Chosin Reservoir,Chosin,Jangjin|127.25|40.48
Wolmi Island,Wolmido,Wolmi-do|126.6|37.47
Iwo Jima|141.32|24.78
Okinawa|127.8|26.4
Guadalcanal|160.15|-9.6
Omaha Beach|-0.88|49.37
Utah Beach|-1.18|49.42
Somme|2.7|50
Passchendaele|3.02|50.9
Ypres|2.89|50.85
Agincourt|2.14|50.46
Crécy|1.88|50.25
Austerlitz|16.76|49.13
Borodino|35.82|55.52
Khe Sanh|106.73|16.65
Plassey|88.25|23.8
Isandlwana|30.65|-28.35
Thermopylae|22.54|38.8
Actium|20.77|38.95
Cannae|16.15|41.3
Gaugamela|43.25|36.36
Masada|35.35|31.32
Mohenjo-daro,Mohenjo Daro|68.14|27.33
Harappa|72.86|30.63
Little Bighorn|-107.43|45.57
Wounded Knee|-102.36|43.14
Appomattox|-78.8|37.38
Fort Sumter|-79.87|32.75
Antietam|-77.74|39.47
Valley Forge|-75.45|40.1
Bunker Hill|-71.06|42.38
Bay of Pigs|-81.15|22.2
Marathon|23.97|38.15`;

// Words a script uses for a country, to the name in the map data. Former
// states (the USSR, the Ottoman Empire) are left out: their borders were not
// these borders, and a wrong map teaches the wrong thing.
export const countryAliases: Record<string, string> = {
  "united states": "United States of America", america: "United States of America", usa: "United States of America", "u.s.": "United States of America", "the us": "United States of America",
  britain: "United Kingdom", "great britain": "United Kingdom", england: "United Kingdom", uk: "United Kingdom", holland: "Netherlands", "czech republic": "Czechia",
  "ivory coast": "Côte d'Ivoire", burma: "Myanmar", siam: "Thailand", ceylon: "Sri Lanka", swaziland: "eSwatini", "democratic republic of the congo": "Dem. Rep. Congo",
  "dominican republic": "Dominican Rep.", "central african republic": "Central African Rep.", "south sudan": "S. Sudan", "north macedonia": "Macedonia", bosnia: "Bosnia and Herz.",
};

const plain = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’]/g, "'").trim();

const cityIndex = new Map<string, Place>();
for (const row of cities.split("\n")) {
  const [names, lon, lat] = row.split("|");
  const all = names === "Washington DC,Washington, D.C." ? ["Washington DC", "Washington, D.C."] : names.split(",");
  for (const name of all) cityIndex.set(plain(name), { name: name.trim(), coords: [Number(lon), Number(lat)], zoom: 9 });
}
export const cityNames = [...cityIndex.values()].map((p) => p.name);

// --- Every other city -------------------------------------------------------
// Spelled as anybody might: Inch'on, Inchon; Sin-uiju, Sinuiju.
const bare = (s: string) => plain(s).replace(/[^\p{L}\p{N}]/gu, "");
type City = { name: string; coords: [number, number]; people: number };
const world = new Map<string, City[]>();
export function learnPlaces(text: string): void {
  if (world.size) return;
  for (const row of text.split("\n")) {
    const [names, lon, lat, people] = row.split("|");
    if (!lat) continue;
    const all = names.split(";"), coords: [number, number] = [Number(lon), Number(lat)];
    for (const name of all) { const k = bare(name), had = world.get(k); const c = { name, coords, people: Number(people) }; if (!had) world.set(k, [c]); else if (!had.some((x) => x.coords === coords)) had.push(c); }
  }
}
export const placesLearned = () => world.size > 0;
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot((((a[0] - b[0] + 540) % 360) - 180) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]);
// Which Cambridge: the large one, unless the story is happening near the other.
export function cityNamed(text: string, near: readonly (readonly [number, number])[] = []): Place | null {
  const list = world.get(bare(text)) ?? [];
  const score = (c: City) => Math.log10(c.people + 1) + (near.length ? 5 * Math.exp(-Math.min(...near.map((n) => apart(n, c.coords))) / 8) : 0);
  const best = list.reduce<City | null>((a, b) => (!a || score(b) > score(a) ? b : a), null);
  return best && { name: text.trim(), coords: best.coords, zoom: 9 };
}

export type CountryInfo = { name: string; center: [number, number]; zoom: number };

// Exact name first, then names that start with the text.
export function searchPlaces(text: string, countries: CountryInfo[], limit = 6): Place[] {
  const q = plain(text);
  if (q.length < 2) return [];
  const alias = countryAliases[q];
  const pool: Place[] = [...countries.map((c) => ({ name: c.name, coords: c.center, zoom: c.zoom, country: c.name })), ...cityIndex.values()];
  const rank = (p: Place) => (p.name === alias ? -1 : plain(p.name) === q ? 0 : plain(p.name).startsWith(q) ? 1 : plain(p.name).includes(q) ? 2 : 9);
  const best = pool.map((p) => ({ p, r: rank(p) })).filter((x) => x.r < 9).sort((a, b) => a.r - b.r || a.p.name.length - b.p.name.length).slice(0, limit).map((x) => x.p);
  if (best.length >= limit || !world.size) return best;
  // Then the rest of the world, the largest first.
  const k = bare(text), more = new Map<City["coords"], City>();
  for (const [name, list] of world) if (name.startsWith(k)) for (const c of list) if (!more.has(c.coords)) more.set(c.coords, c);
  const extra = [...more.values()].sort((a, b) => Number(bare(b.name) === k) - Number(bare(a.name) === k) || b.people - a.people).map((c): Place => ({ name: c.name, coords: c.coords, zoom: 9 }));
  return [...best, ...extra.filter((c) => !best.some((b) => !b.country && apart(b.coords, c.coords) < 0.4))].slice(0, limit);
}

// The one place a name stands for, or nothing: a name that could be several is not guessed at.
export function placeNamed(text: string, countries: CountryInfo[], near: readonly (readonly [number, number])[] = []): Place | null {
  const q = plain(text), called = countryAliases[q], country = countries.find((c) => plain(c.name) === q || c.name === called);
  const sure = country ? { name: country.name, coords: country.center, zoom: country.zoom, country: country.name } : (cityIndex.get(q) ?? cityNamed(text, near));
  if (sure || q.length < 2) return sure ?? null;
  // A piece of a name, when only one place has it.
  const some = searchPlaces(text, countries, 2);
  return some.length === 1 ? some[0] : null;
}

// A name that can only mean one place on Earth.
export function onlyPlace(text: string, countries: CountryInfo[]): Place | null {
  const p = placeNamed(text, countries);
  return p && (p.country || cityIndex.has(plain(text)) || (world.get(bare(text))?.length ?? 0) === 1) ? p : null;
}

// Common English words that are also places in the lists.
const ambiguous = new Set(["turkey", "chad", "jordan", "georgia", "guinea", "mali", "cuba libre"]);

// Places named in a passage, in order of appearance. Names must be capitalised.
export function placesIn(text: string, countries: CountryInfo[]): Place[] {
  const names = new Map<string, Place>();
  for (const [key, p] of cityIndex) names.set(key, p);
  for (const c of countries) names.set(plain(c.name), { name: c.name, coords: c.center, zoom: c.zoom, country: c.name });
  for (const [alias, real] of Object.entries(countryAliases)) {
    const c = names.get(plain(real));
    if (c) names.set(alias, { ...c, name: alias.length > 4 ? alias.replace(/\b[a-z]/g, (x) => x.toUpperCase()) : real });
  }
  const low = plain(text);
  const same = low.length === text.length; // accents removed one for one
  const found: { at: number; len: number; place: Place }[] = [];
  for (const [key, place] of names) {
    if (key.length < 3 || (ambiguous.has(key) && same && !new RegExp(`\\b${key[0].toUpperCase()}${key.slice(1)}\\b`).test(text))) continue;
    for (let at = low.indexOf(key); at >= 0; at = low.indexOf(key, at + 1)) {
      if (/[a-z0-9]/.test(low[at - 1] ?? " ") || /[a-z0-9]/.test(low[at + key.length] ?? " ")) continue;
      if (same && !/[A-Z]/.test(text.slice(at, at + key.length))) continue;
      found.push({ at, len: key.length, place });
      break;
    }
  }
  // The other cities are too many to look for in prose, and some are common
  // words, so only a large one is found, where a sentence goes to a place.
  if (same) for (const m of text.matchAll(/\b(?:in|at|to|from|near|toward|towards|into|through|around|outside|reached|captured|took)\s+(\p{Lu}[\p{L}'-]+(?:\s\p{Lu}[\p{L}'-]+)?)/gu)) {
    const at = m.index + m[0].length - m[1].length, first = m[1].split(" ")[0];
    for (const name of new Set([m[1], first])) { const c = world.get(bare(name))?.[0]; if (c && c.people >= 100 && !found.some((f) => f.at === at)) { found.push({ at, len: name.length, place: { name, coords: c.coords, zoom: 9 } }); break; } }
  }
  found.sort((a, b) => a.at - b.at || b.len - a.len);
  const out: Place[] = [];
  let end = -1;
  for (const f of found) {
    if (f.at < end) continue; // inside a longer name
    end = f.at + f.len;
    if (!out.some((p) => p.coords[0] === f.place.coords[0] && p.coords[1] === f.place.coords[1])) out.push(f.place);
  }
  return out;
}

// The city closest to a point, for naming a pin dropped by hand.
export function cityNear([lon, lat]: [number, number], degrees: number): Place | null {
  let best: Place | null = null, least = degrees;
  for (const p of cityIndex.values()) {
    const d = Math.hypot((p.coords[0] - lon) * Math.cos((lat * Math.PI) / 180), p.coords[1] - lat);
    if (d < least) [best, least] = [p, d];
  }
  if (best) return best;
  // Nothing history talks about is there: the largest city that is.
  let most = 0;
  for (const list of world.values()) for (const c of list) if (c.people > most && apart(c.coords, [lon, lat]) < degrees) { most = c.people; best = { name: c.name, coords: c.coords, zoom: 9 }; }
  return best;
}
