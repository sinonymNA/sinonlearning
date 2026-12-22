// How words are said. Names from history are looked up in a list, written the
// way a textbook writes them (toh-koo-GAH-wuh, the loud part in capitals), and
// turned into the sounds the voice is made of. Pure.

const vowels: [string, string, string?][] = [
  // spelling, sound, and the sound when it is not stressed
  ["eye", "aɪ"], ["igh", "aɪ"], ["eer", "ɪɹ"], ["air", "ɛɹ"], ["oor", "ʊɹ"], ["our", "aʊɚ"], ["ar", "ɑːɹ"], ["or", "ɔːɹ"], ["er", "ɜːɹ", "ɚ"], ["ur", "ɜːɹ", "ɚ"], ["ir", "ɜːɹ", "ɚ"],
  ["ah", "ɑː"], ["ay", "eɪ"], ["ai", "eɪ"], ["ey", "eɪ"], ["ee", "iː"], ["ea", "iː"], ["eh", "ɛ"], ["ih", "ɪ"], ["oh", "oʊ"], ["oa", "oʊ"], ["oe", "oʊ"], ["oo", "uː"], ["ew", "uː"], ["ow", "aʊ"], ["ou", "aʊ"], ["oy", "ɔɪ"], ["oi", "ɔɪ"], ["aw", "ɔː"], ["uh", "ʌ", "ə"],
  ["a", "æ"], ["e", "ɛ"], ["i", "ɪ"], ["o", "ɑː"], ["u", "ʌ", "ə"],
];
const consonants: [string, string][] = [
  ["tch", "tʃ"], ["ch", "tʃ"], ["sh", "ʃ"], ["zh", "ʒ"], ["th", "θ"], ["kh", "k"], ["gh", "ɡ"], ["ph", "f"], ["wh", "w"], ["ng", "ŋ"], ["ck", "k"],
  ["b", "b"], ["c", "k"], ["d", "d"], ["f", "f"], ["g", "ɡ"], ["h", "h"], ["j", "dʒ"], ["k", "k"], ["l", "l"], ["m", "m"], ["n", "n"], ["p", "p"], ["q", "k"], ["r", "ɹ"], ["s", "s"], ["t", "t"], ["v", "v"], ["w", "w"], ["x", "ks"], ["y", "j"], ["z", "z"],
];

// The sounds of a respelling, or null when it is not one.
export function soundsOf(respelling: string): string | null {
  const words = respelling.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const said = words.map((w) => {
    const parts = w.split("-").filter(Boolean), loud = parts.findIndex((p) => p === p.toUpperCase() && p !== p.toLowerCase());
    let ok = parts.length > 0;
    const out = parts.map((p, i) => {
      const s = p.toLowerCase().replace(/([bdfgklmnprstz])\1/g, "$1"), strong = i === (loud < 0 ? 0 : loud);
      let at = 0, sound = "", seen = false;
      while (at < s.length) {
        // A y or a w after a vowel belongs to it ("ay", "ow"); before one it is a consonant.
        const v: [string, string, string?] | undefined = seen ? undefined : vowels.find(([x]) => s.startsWith(x, at)), c = consonants.find(([x]) => s.startsWith(x, at));
        if (v) [sound, seen, at] = [sound + (strong ? "ˈ" + v[1] : (v[2] ?? v[1])), true, at + v[0].length];
        else if (c) [sound, at] = [sound + c[1], at + c[0].length];
        else {
          ok = false;
          break;
        }
      }
      if (!seen) ok = false;
      return sound;
    });
    return ok ? out.join("") : null;
  });
  return said.every(Boolean) ? said.join(" ") : null;
}

// Names the voice would otherwise get wrong, as they are usually said in English.
export const names: Record<string, string> = Object.fromEntries(
  `Cannae KAN-ee; Thucydides thoo-SID-ih-deez; Versailles ver-SIGH; Tenochtitlan teh-nohch-TEET-lahn; Moctezuma mok-teh-ZOO-muh; Quetzalcoatl ket-sahl-koh-AH-tul
Robespierre ROHBZ-pyair; Coup d'état koo day-TAH; Coup d'etat koo day-TAH; Laissez-faire leh-say-FAIR; Bourgeoisie boor-zhwah-ZEE; Bourgeois boor-ZHWAH; Qin chin; Qing ching; Zheng He jung HUH; Xiongnu shong-NOO; Mansa Musa MAHN-suh MOO-suh
Timbuktu tim-buk-TOO; Suleiman SOO-lay-mahn; Dien Bien Phu dyen byen FOO; Ho Chi Minh hoh chee MIN; Mao Zedong mow zuh-DOONG; Sun Yat-sen soon yaht-SEN; Bolívar boh-LEE-vahr; Bolivar boh-LEE-vahr
Toussaint Louverture too-SAN loo-vair-TOOR; Machu Picchu MAH-choo PEE-choo; Rousseau roo-SOH; Montesquieu MON-tess-kyoo; Goethe GUR-tuh; Weimar VIGH-mahr; Ypres EE-pruh; Passchendaele PASH-un-dayl; Thermopylae ther-MOP-ih-lee
Aeschylus ESS-kih-lus; Achaemenid uh-KEE-muh-nid; Ptolemy TOL-uh-mee; Hatshepsut hat-SHEP-soot; Cicero SIS-uh-roh; Hagia Sophia HIGH-uh soh-FEE-uh; Medici MED-ih-chee; Hiryu heer-YOO; Edo ED-oh; Shogun SHOH-gun; Shogunate SHOH-gun-ayt; Daimyo DIGH-myoh; Samurai SAM-oo-righ
Tokugawa toh-koo-GAH-wuh; Ieyasu ee-ay-YAH-soo; Hideyoshi hee-deh-YOH-shee; Nobunaga noh-boo-NAH-guh; Sekigahara seh-kee-gah-HAH-rah; Meiji MAY-jee; Zhou joh; Zhou Enlai joh en-LIGH; Chiang Kai-shek chang kigh-SHEK; Kuomintang KWOH-min-tahng; Deng Xiaoping dung show-PING; Taiping tigh-PING; Nanjing nahn-JING; Tiananmen TYEN-ahn-men
Antietam an-TEE-tum; Appomattox ap-uh-MAT-uks; Mughal MOO-gul; Aurangzeb OR-ung-zeb; Gandhi GAHN-dee; Nehru NAY-roo; Khmer kuh-MAIR; Phnom Penh puh-NOM PEN; Songhai song-GIGH; Axum AHK-soom; Tutankhamun too-tahng-KAH-mun; Akhenaten ah-kuh-NAH-tun; Ramses RAM-seez
Hammurabi hah-muh-RAH-bee; Nebuchadnezzar neb-uh-kud-NEZ-er; Darius duh-RIGH-us; Alcibiades al-sih-BIGH-uh-deez; Pericles PAIR-ih-kleez; Euripides yoo-RIP-ih-deez; Sophocles SOF-uh-kleez; Socrates SOK-ruh-teez; Archimedes ar-kih-MEE-deez; Actium AK-tee-um; Diocletian digh-uh-KLEE-shun
Charlemagne SHAR-luh-mayn; Huguenot HYOO-guh-not; Huguenots HYOO-guh-nots; Richelieu REESH-uh-lyoo; Marat muh-RAH; Tuileries TWEE-luh-reez; Bastille bas-TEEL; Metternich MET-er-nik; Realpolitik ray-AHL-poh-lih-teek; Wehrmacht VAIR-mahkt; Luftwaffe LOOFT-vah-fuh; Goebbels GUR-bulz; Göring GUR-ing; Führer FYOOR-er; Anschluss AHN-shloos; Lebensraum LAY-bunz-rowm; Auschwitz OWSH-vits; Sudetenland soo-DAY-tun-land
Tsar zar; Tsars zarz; Bolshevik BOHL-shuh-vik; Bolsheviks BOHL-shuh-viks; Khrushchev KROOSH-chof; Brezhnev BREZH-nef; Glasnost GLAZ-nost; Perestroika pair-uh-STROY-kuh; Pizarro pih-ZAR-oh; Cortés kor-TEZ; Cortes kor-TEZ; Atahualpa ah-tuh-WAHL-puh; Potosí poh-toh-SEE; Encomienda en-koh-mee-EN-duh; Conquistador kon-KEE-stuh-dor; Conquistadors kon-KEE-stuh-dorz
Iroquois EER-uh-kwoy; Cahokia kuh-HOH-kee-uh; Sioux soo; Rochambeau roh-sham-BOH; Kublai Khan KOO-bligh KAHN; Timur tih-MOOR; Seljuk SEL-jook; Reconquista ray-kon-KEE-stuh; Umayyad oo-MIGH-ad; Abbasid uh-BAS-id; Quran kuh-RAHN; Sunni SOO-nee; Ibn Battuta IB-un buh-TOO-tuh; Janissaries JAN-ih-sair-eez; Safavid SAF-uh-vid; Gallipoli guh-LIP-uh-lee; Atatürk AT-uh-turk
Mehmed MEH-med; Gilgamesh GIL-guh-mesh; Pompeii pom-PAY; Agincourt AJ-in-kort; Gaugamela gaw-guh-MEE-luh; Austerlitz AW-ster-lits; Powhatan pow-uh-TAN; Tecumseh tuh-KUM-suh; Sacagawea sak-uh-juh-WEE-uh; Cherokee CHEH-ruh-kee; Benin beh-NEEN; Zimbabwe zim-BAHB-way
Cuneiform kyoo-NEE-uh-form; Phoenician fuh-NEE-shun; Phoenicians fuh-NEE-shunz; Minoan mih-NOH-un; Minoans mih-NOH-unz; Merovingian mair-uh-VIN-jee-un; Carolingian kair-uh-LIN-jee-un; Kyiv KEE-iv; Nero NEER-oh; Engels ENG-gulz; Salamis SAL-uh-mis; Shia SHEE-uh; Babur BAH-bur; Montezuma mon-tuh-ZOO-muh; Lafayette lah-fee-ET`
    .split(/[;\n]/).map((line) => {
      // Everything up to the first respelled word is the name: as many words as there are respelled ones.
      const all = line.trim().split(" "), n = all.length / 2;
      return [all.slice(0, n).join(" "), all.slice(n).join(" ")];
    }),
);

export type SayAs = { word: string; say: string };
const plain = (s: string) => s.replace(/[‘’]/g, "'").toLowerCase();
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/['‘’]/g, "['‘’]");
// Which names in a text have a pronunciation, and which one: the author's own first.
export function knownIn(text: string, own: SayAs[] = []): SayAs[] {
  const list = [...own.filter((o) => o.word.trim() && o.say.trim()), ...Object.entries(names).filter(([w]) => !own.some((o) => plain(o.word.trim()) === plain(w))).map(([word, say]) => ({ word, say }))];
  return list.filter(({ word }) => new RegExp(`(?<![\\p{L}\\p{N}])${escaped(word.trim())}(?![\\p{L}\\p{N}])`, "iu").test(text));
}
// The text with each of those names swapped for a mark the voice passes
// through untouched, and the sounds each mark stands for.
export function marked(text: string, own: SayAs[] = []): { text: string; sounds: string[] } {
  const sounds: string[] = [];
  let out = text;
  for (const { word, say } of knownIn(text, own).sort((a, b) => b.word.length - a.word.length)) {
    const sound = soundsOf(say);
    out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escaped(word.trim())}(['‘’]s)?(?![\\p{L}\\p{N}])`, "giu"), (_, s) => {
      if (!sound) return say.trim() + (s ?? ""); // plain words: said as they are written
      sounds.push(sound + (s ? (/[szʃʒ]$|tʃ$/.test(sound) ? "ᵻz" : /[ptkfθ]$/.test(sound) ? "s" : "z") : ""));
      return `[${"{".repeat(sounds.length)}]`;
    });
  }
  return { text: out, sounds };
}
export const unmarked = (phonemes: string, sounds: string[]) => phonemes.replace(/\[\s*(\{+)\s*\]/g, (_, m: string) => sounds[m.length - 1] ?? "");
