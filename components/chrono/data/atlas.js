export const coordinates = [
  [
    ["Hangzhou", 1200],
    ["Delhi", 1250],
    ["Mali Empire", 1324],
    ["Tenochtitlan", 1500],
  ],
  [
    ["Samarkand", 1300],
    ["Kilwa", 1350],
    ["Florence", 1348],
    ["Malacca", 1450],
  ],
  [
    ["Constantinople", 1453],
    ["Agra", 1600],
    ["Isfahan", 1620],
    ["Beijing", 1700],
  ],
  [
    ["Lisbon", 1498],
    ["Tenochtitlan", 1521],
    ["Potosí", 1575],
    ["Manila", 1600],
  ],
  [
    ["Paris", 1789],
    ["Haiti", 1804],
    ["Manchester", 1840],
  ],
  [
    ["Berlin", 1885],
    ["British India", 1890],
    ["Meiji Japan", 1900],
  ],
  [
    ["Western Front", 1916],
    ["Petrograd", 1917],
    ["London", 1940],
  ],
  [
    ["India", 1947],
    ["Berlin", 1961],
    ["Cuba", 1962],
  ],
  [
    ["Shanghai", 2000],
    ["Dubai", 2005],
    ["Tokyo", 2010],
  ],
];
export const destinations = {
  1500: () => import("../historical-worlds/lake-city"),
};
export const question =
  "How did the Mexica Empire sustain a large urban population and maintain political authority?";
export const sites = [
  {
    id: "canal",
    x: 4,
    z: 36,
    name: "Acatl",
    role: "Canoe operator",
    place: "Causeway landing",
    object: "Dugout canoe",
    ask: "Why take the water route?",
    reply:
      "Load these baskets into my canoe. I can carry them along the canal without unloading them onto a porter's back.",
    evidence:
      "Canoes connected lakeside producers with the island city. Causeways carried foot traffic across the lake.",
  },
  {
    id: "farm",
    x: -28,
    z: 12,
    name: "Xochitl",
    role: "Grower",
    place: "Chinampa gardens",
    object: "Raised planting bed",
    ask: "Where is the soil beneath these crops?",
    reply:
      "Here, between the channels. The beds stay in place. We bring up mud and plant again while other plots are still growing.",
    evidence:
      "Raised planting beds in the southern lake basin supplied produce to the capital. Waterways linked fields and markets.",
  },
  {
    id: "market",
    x: 29.8,
    z: 12,
    name: "Citlali",
    role: "Cloth merchant",
    place: "Tlatelolco market",
    object: "Woven mantle",
    ask: "Did you make everything on this mat?",
    reply:
      "I brought the cloth. The cacao came much farther. At market I can exchange what my household makes for goods we cannot grow.",
    evidence:
      "Regional exchange concentrated goods from different environments at Tlatelolco. Market exchange differed from tribute obligations.",
  },
  {
    id: "tribute",
    x: 29,
    z: -25,
    name: "Tochtli",
    role: "Tribute clerk",
    place: "Receiving courtyard",
    object: "Tribute bundle",
    ask: "Who decides what comes here?",
    reply:
      "The bundles are owed by subject communities. My work is to count what arrives. A merchant bargains, but these obligations are imposed.",
    evidence:
      "Tribute moved goods and labor from subject communities to imperial rulers. The flow provisioned the capital and expressed political subordination.",
  },
  {
    id: "temple",
    x: 0,
    z: -46,
    name: "Cuicatl",
    role: "Temple attendant",
    place: "Ceremonial precinct",
    object: "Paired sanctuaries",
    ask: "Why do two stairways rise together?",
    reply:
      "One ascends to Tlaloc, associated with rain, the other to Huitzilopochtli, patron of our city. Look how the whole plaza faces them.",
    evidence:
      "The Templo Mayor paired shrines to Tlaloc and Huitzilopochtli. Public ceremonies linked political authority with divine patronage and agricultural prosperity.",
  },
];
