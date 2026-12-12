// The sprite sheets were re-extracted into clean square cells (one pose per
// cell, no clipping/bleed) under src/assets/pet/clean/. Because every cell is
// square, `cellRatio` (cell height / cell width) is 1 for all sheets.
export const SHEETS = {
  reactions: { cols: 8, rows: 3, cellRatio: 1 },
  actions: { cols: 8, rows: 3, cellRatio: 1 },
};

// Sheet `reactions` (clean/reactions.png) — 8 x 3
//   r0: [0,0] big toothy grin  [0,1] closed smile   [0,2] eyes-closed calm
//       [0,3] warm smile       [0,4] neutral/idle   [0,5] worried grimace
//       [0,6] sad              [0,7] smirk
//   r1: [1,0] open laugh       [1,1] cheer (arms up)[1,2] excited / hooray
//       [1,3] hand on chin     [1,4] angry (red)    [1,5] hands on head
//       [1,6] fist to beard    [1,7] sigh (hand to cheek)
//   r2: [2,0] crying           [2,1] pout           [2,2] hands clasped
//       [2,3] yawn             [2,4] sleepy droop   [2,5] sleep lying 1
//       [2,6] sleep lying 2    [2,7] grumpy
//
// Sheet `actions` (clean/actions.png) — 8 x 3
//   r0: [0,0..0,7] walk cycle
//   r1: [1,0] happy grin       [1,1] hop            [1,2] celebrate
//       [1,3] raise hand       [1,4] cheer (both up)[1,5] dance
//       [1,6] (empty)          [1,7] fists up / flex
//   r2: [2,0] stomp            [2,1] sit            [2,2] sit + wave
//       [2,3] crawl            [2,4] talk           [2,5] hands on hips
//       [2,6] point (right)    [2,7] wave hi
//
export const FRAMES = {
  // reactions
  idle: ["reactions", [[0, 4]], 900],
  smile: ["reactions", [[0, 1]], 900],
  grin: ["reactions", [[0, 0]], 900],
  calm: ["reactions", [[0, 2]], 900],
  smirk: ["reactions", [[0, 7]], 900],
  worried: ["reactions", [[0, 5]], 900],
  sad: ["reactions", [[0, 6]], 900],
  laugh: [
    "reactions",
    [
      [1, 0],
      [0, 0],
    ],
    170,
  ],
  cheer: ["reactions", [[1, 1]], 500],
  surprised: ["reactions", [[1, 2]], 800],
  think: ["reactions", [[1, 3]], 900],
  angry: ["reactions", [[1, 4]], 900],
  stressed: ["reactions", [[1, 5]], 900],
  hmm: ["reactions", [[1, 6]], 900],
  sigh: ["reactions", [[1, 7]], 900],
  cry: ["reactions", [[2, 0]], 700],
  pout: ["reactions", [[2, 1]], 900],
  shy: ["reactions", [[2, 2]], 900],
  yawn: ["reactions", [[2, 3]], 700],
  sleepy: ["reactions", [[2, 4]], 1000],
  sleep: [
    "reactions",
    [
      [2, 5],
      [2, 6],
    ],
    900,
  ],
  grumpy: ["reactions", [[2, 7]], 900],

  // actions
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
  happy2: ["actions", [[1, 0]], 900],
  hop: ["actions", [[1, 1]], 500],
  jump: ["actions", [[1, 1]], 500],
  fall: [
    "actions",
    [
      [1, 7],
      [2, 6],
    ],
    140,
  ],
  land: ["actions", [[2, 0]], 300],
  celebrate: [
    "actions",
    [
      [1, 2],
      [1, 4],
    ],
    220,
  ],
  raiseHand: ["actions", [[1, 3]], 700],
  cheerBig: ["actions", [[1, 4]], 500],
  dance: ["actions", [[1, 5]], 600],
  fist: ["actions", [[1, 7]], 500],
  stomp: ["actions", [[2, 0]], 300],
  sit: ["actions", [[2, 1]], 1000],
  sitWave: ["actions", [[2, 2]], 500],
  crawl: ["actions", [[2, 3]], 400],
  talk: ["actions", [[2, 4]], 700],
  stand: ["actions", [[2, 5]], 1000],
  pointRight: ["actions", [[2, 6]], 1000],
  pointLeft: ["actions", [[2, 6]], 1000],
  waveAlt: ["actions", [[2, 7]], 500],

  // extra (remapped onto clean sheets)
  wake: ["reactions", [[0, 2]], 800],
  hooray: ["actions", [[1, 2]], 500],
  shrug: ["reactions", [[1, 6]], 900],
  happy: ["reactions", [[1, 0]], 900],
  point: ["actions", [[2, 6]], 900],
  pointWalk: ["actions", [[2, 6]], 500],
  wave: ["actions", [[2, 7]], 400],
};

export const MOOD_ANIMATION = {
  idle: "idle",
  curious: "surprised",
  happy: "laugh",
  grumpy: "angry",
  excited: "dance",
  sleepy: "sleepy",
  sleep: "sleep",
};
