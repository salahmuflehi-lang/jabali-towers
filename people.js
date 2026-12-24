// The people in the open air: photographic figures cut out by render360/tools/people.py (artist's impressions, drawn with ChatGPT; they are
// nobody in particular). Each is a flat picture that turns towards the visitor. Walkers step through the drawings of one stride.
// WHO: x, z in metres as in podium.js. `fig` names a figure of the atlas; `path` is walked there and back; `sway` is how much one who stands moves.
export const WHO = {
  plaza: [
    { fig: "swinger", swing: 0, child: true },
    { fig: "walkA", path: [[11.5, 6.2], [20, 5.6], [29, 6.4]], speed: 1.25 },
    { fig: "walkB", path: [[25, 21.6], [15.4, 21.2]], speed: 1.15, from: 0.5 },
    { fig: "walkD", path: [[24.3, 10], [24, 14], [22.6, 19.8]], speed: 1.05, from: 0.3 },
    { fig: "ball", at: [14.6, 31.6], ball: [0.36, 0.5], child: true },
    { fig: "teen", at: [12.2, 29.4], sway: 1.3 },
    { fig: "family", at: [18.9, 19.8], sway: 0.6 },
    { fig: "footballer", at: [21.8, 18.8], child: true },
    { fig: "kidA", at: [16.8, 20.2], child: true, sway: 1.6 },
    { fig: "grandpa", at: [13.4, 20.9], sway: 0.6 },
    { fig: "pairA", at: [22.2, 7.4] },
    { fig: "elder", at: [26.2, 8.5], sway: 0.7 },
  ],
  deck: [
    { fig: "pairB", at: [30.8, -15.6] },
    { fig: "coffee", at: [33.1, -15.5] },
    { fig: "abaya", at: [34.4, -16.2] },
    { fig: "friends", at: [22.1, -19.5] },
    { fig: "walkC", path: [[24, -13.6], [30.6, -13.6]], speed: 1 },
    { fig: "photo", at: [40, -13.9] },
    { fig: "guestA", at: [39.6, -16.2] },
    { fig: "guestB", at: [35.6, -11.6] },
    { fig: "guestC", at: [34.4, -7.6] },
    // the garden between the towers
    { fig: "walkB", path: [[-6, -1.4], [6.4, -1.8]], speed: 1.15 },
    { fig: "walkA", path: [[7, 1.2], [6.6, -7]], speed: 1.1, from: 0.4 },
    { fig: "pairA", at: [4, 1.3] },
    { fig: "family", at: [-5.4, 4.6], sway: 0.6 },
    { fig: "kidA", at: [-3.6, 5], child: true, sway: 1.6 },
    // the west side and the south-east corner
    { fig: "walkD", path: [[-19.6, -7], [-18.6, -1], [-14, 1]], speed: 1.05 },
    { fig: "elder", at: [-25.4, -8.2], sway: 0.7 },
    { fig: "teen", at: [-0.8, 31.4], sway: 1.3 },
  ],
};
export const SHEET = "media/real/people.webp?v=4";
// [left, top, width, height] of each figure in the sheet as parts of the whole, its height in metres, and for a stride the number of steps
// FIGURES-START
export const FIGURES = {
  abaya: {"box": [0.46436, 0.00084, 0.04517, 0.23529], "m": 1.68, "ratio": 0.33},
  ball: {"box": [0.73145, 0.00084, 0.03638, 0.23235], "m": 1.5, "ratio": 0.269},
  coffee: {"box": [0.41919, 0.00084, 0.0437, 0.23529], "m": 1.82, "ratio": 0.32},
  elder: {"box": [0.07788, 0.00084, 0.04395, 0.23529], "m": 1.74, "ratio": 0.321},
  family: {"box": [0.34937, 0.00084, 0.06836, 0.23529], "m": 1.8, "ratio": 0.5},
  footballer: {"box": [0.86206, 0.00084, 0.04712, 0.20672], "m": 1.42, "ratio": 0.392},
  friends: {"box": [0.51099, 0.00084, 0.08203, 0.23529], "m": 1.82, "ratio": 0.6},
  grandpa: {"box": [0.59448, 0.00084, 0.03809, 0.23529], "m": 1.74, "ratio": 0.279},
  guestA: {"box": [0.25439, 0.00084, 0.0415, 0.23529], "m": 1.8, "ratio": 0.304},
  guestB: {"box": [0.20312, 0.00084, 0.0498, 0.23529], "m": 1.78, "ratio": 0.364},
  guestC: {"box": [0.29736, 0.00084, 0.05054, 0.23529], "m": 1.76, "ratio": 0.37},
  kidA: {"box": [0.91064, 0.00084, 0.03345, 0.2042], "m": 1.32, "ratio": 0.282},
  pairA: {"box": [0.00049, 0.00084, 0.07593, 0.23529], "m": 1.8, "ratio": 0.555},
  pairB: {"box": [0.12329, 0.00084, 0.07837, 0.23529], "m": 1.82, "ratio": 0.573},
  photo: {"box": [0.63403, 0.00084, 0.04565, 0.23529], "m": 1.68, "ratio": 0.334},
  swinger: {"box": [0.76929, 0.00084, 0.09131, 0.21176], "m": 1.0, "ratio": 0.742, "seat": [0.5, 0.335]},
  teen: {"box": [0.68115, 0.00084, 0.04883, 0.23403], "m": 1.62, "ratio": 0.359},
  walkA: {"box": [0.00049, 0.23866, 0.44678, 0.18824], "m": 1.68, "ratio": 0.681, "steps": 6},
  walkB: {"box": [0.00049, 0.42941, 0.66602, 0.18824], "m": 1.8, "ratio": 0.761, "steps": 8},
  walkC: {"box": [0.00049, 0.62017, 0.65625, 0.18824], "m": 1.8, "ratio": 0.75, "steps": 8},
  walkD: {"box": [0.00049, 0.81092, 0.58203, 0.18824], "m": 1.7, "ratio": 0.665, "steps": 8},
};
// FIGURES-END
