// Frame layout for sheet_1_reactions.png (8 cols x 4 rows) and
// sheet_2_actions.png (8 cols x 1 row). Cell = 128px.
export const FRAMES = {
  idle: [
    "reactions",
    [
      [0, 0],
      [0, 1],
    ],
    900,
  ],
  wave: [
    "reactions",
    [
      [0, 2],
      [0, 3],
    ],
    320,
  ],
  pointRight: ["reactions", [[0, 4]], 1000],
  pointLeft: ["reactions", [[0, 5]], 1000],
  sleepy: ["reactions", [[0, 6]], 1000],
  wake: ["reactions", [[0, 7]], 1000],
  happy: ["reactions", [[1, 0]], 1000],
  laugh: [
    "reactions",
    [
      [1, 1],
      [1, 2],
    ],
    150,
  ],
  surprised: ["reactions", [[1, 3]], 1000],
  dance: [
    "reactions",
    [
      [1, 4],
      [1, 5],
    ],
    240,
  ],
  shy: ["reactions", [[1, 6]], 1000],
  angry: ["reactions", [[1, 7]], 1000],
  arms: ["reactions", [[2, 0]], 1000],
  cry: ["reactions", [[2, 1]], 1000],
  thumbs: ["reactions", [[2, 2]], 1000],
  neutral: ["reactions", [[2, 3]], 1000],
  sleep: ["reactions", [[3, 1]], 900],
  walk: [
    "actions",
    [
      [0, 0],
      [0, 1],
      [0, 2],
      [0, 3],
      [0, 4],
      [0, 5],
      [0, 6],
      [0, 7],
    ],
    130,
  ],
};

export const MOOD_ANIMATION = {
  idle: "idle",
  curious: "surprised",
  happy: "happy",
  grumpy: "angry",
  excited: "dance",
  sleepy: "sleepy",
  sleep: "sleep",
};
