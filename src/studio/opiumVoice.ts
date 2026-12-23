// The narrator's takes for the Opium Wars episode, so that it can be watched
// the moment it is opened. Read by Kokoro (Apache 2.0) from the words in
// opium.ts: change a scene's words and the narrator offers to read it again.
const takes: Record<string, { seconds: number; by: string; speech: [number, number][] }> = {
  hook: { seconds: 2.98, by: "ye7owo.86tgle", speech: [[0.12, 2.84]] },
  canton: { seconds: 13.63, by: "ye7owo.10qk999", speech: [[0.1, 1.46], [1.76, 3.5], [3.88, 5.6], [6.06, 8.3], [8.64, 9.58], [10.02, 13.48]] },
  bowl: { seconds: 7.62, by: "ye7owo.21itfz", speech: [[0.1, 2.82], [3.24, 5.26], [5.58, 7.48]] },
  scale: { seconds: 6.42, by: "ye7owo.1tku1cj", speech: [[0.12, 3.52], [3.94, 6.28]] },
  emperor: { seconds: 8.29, by: "xlab8.mlovf5", speech: [[0.1, 1.44], [1.88, 5.12], [5.5, 8.12]] },
  silver: { seconds: 9.48, by: "ye7owo.5yu4oo", speech: [[0.1, 2.66], [3.04, 4.8], [5.26, 7.02], [7.38, 9.34]] },
  india: { seconds: 17.3, by: "ye7owo.lwr4bz", speech: [[0.1, 3.6], [4.08, 5.2], [5.64, 9.04], [9.5, 10.46], [10.88, 14.44], [14.82, 17.16]] },
  chests: { seconds: 10.74, by: "ye7owo.1ef4vrn", speech: [[0.1, 1.66], [2.02, 3.98], [4.44, 5.7], [6, 7.2], [7.62, 10.62]] },
  den: { seconds: 13.59, by: "ye7owo.u5yhui", speech: [[0.1, 2.22], [2.66, 4.4], [4.62, 6.68], [7.28, 11.02], [11.46, 13.46]] },
  backwards: { seconds: 6.41, by: "ye7owo.173lzid", speech: [[0.12, 2.2], [2.62, 3.88], [4.24, 6.26]] },
  lin: { seconds: 11.83, by: "16ci8nk.uxck8o", speech: [[0.1, 1.34], [1.72, 4.6], [4.96, 6.76], [7.22, 9.9], [10.26, 11.7]] },
  humen: { seconds: 8.62, by: "ye7owo.g68t48", speech: [[0.12, 2.36], [2.8, 7.06], [7.38, 8.46]] },
  letter: { seconds: 9.07, by: "ye7owo.w20t63", speech: [[0.16, 1.88], [2.26, 5.3], [5.76, 6.7], [7.1, 8.92]] },
  vote: { seconds: 12.89, by: "ye7owo.1qbmir2", speech: [[0.12, 2.16], [2.54, 3.94], [4.4, 5.06], [5.4, 9.76], [10.26, 12.72]] },
  nemesis: { seconds: 17.83, by: "ye7owo.7z6hcp", speech: [[0.1, 0.9], [1.36, 4.24], [4.68, 6.44], [6.88, 8.64], [9.06, 12.42], [12.9, 15.02], [15.4, 17.68]] },
  yangzi: { seconds: 11.63, by: "1th2290.n635sv", speech: [[0.12, 0.82], [1.06, 3.22], [3.68, 6.52], [6.92, 9.02], [9.48, 11.48]] },
  treaty: { seconds: 11.65, by: "ye7owo.155c830", speech: [[0.12, 2.48], [2.84, 4.9], [5.34, 7.94], [8.34, 11.46]] },
  heard: { seconds: 13.77, by: "ye7owo.1nd2qvg", speech: [[0.1, 2.9], [3.26, 4.46], [4.9, 7.1], [7.56, 9.24], [9.58, 12.36], [12.7, 13.62]] },
  again: { seconds: 7.18, by: "ye7owo.vgk685", speech: [[0.1, 1.42], [1.64, 3], [3.38, 4.48], [4.82, 7.04]] },
  end: { seconds: 9.03, by: "ye7owo.v0svjx", speech: [[0.1, 0.74], [0.98, 4.2], [4.7, 6.58], [6.94, 8.86]] },
};
export const voiced = <T extends { id: string }>(s: T) => {
  const take = takes[s.id];
  return take ? { ...s, voiceUrl: `/studio/china/voice/${s.id}.mp3`, voiceSeconds: take.seconds, voiceBy: take.by, speech: take.speech } : s;
};
export const takeFiles = Object.keys(takes).map((id) => `china/voice/${id}.mp3`);
