import { showPieces } from "./showhome.js?v=4";
// What the reading of the architect's sheets got wrong about the furniture, and the TVs for the rooms the plans draw without one (at the client's wish: every furnished living room and
// bedroom the walk opens has a TV on a wall). Indicative, like the rest of the furniture. They are kept apart from
// plans.js, which is made from the PDF sheets and is not edited by hand.
// add:  [kind, x, z, w, d, back] as in plans.js: plan metres, back 0 -z, 1 +x, 2 +z, 3 -x
// a 7th value "flat": the screen alone on a thin panel, where the bed stands too close for a console under it
// misread: pieces the sheet reading took for a TV, and what they really are
// drop: the small stools the plan stands against the wall where a TV now hangs [x, z]
// showers: where the sheet draws the shower head of a bathroom [x, z, the wall it is on]. The bathrooms that are not
// listed have a realistic picture, and keep the shower of that picture.
// A chair may stand cornerwise at a round table: 0.5 is between 0 and 1.
const round = (x, z, r = 0.45) => [["table", x, z, 2 * r, 2 * r, 0, "oval"], ...[0.5, 1.5, 2.5, 3.5].map((b) => { const a = (b * Math.PI) / 2, k = r + 0.17; return ["chair", x + Math.sin(a) * k, z - Math.cos(a) * k, 0.44, 0.44, b]; })];
const pair = (x, z, along) => [["table", x, z, 0.86, 0.86, 0, "oval"], ...(along ? [["chair", x, z - 0.53, 0.44, 0.44, 0], ["chair", x, z + 0.53, 0.44, 0.44, 2]] : [["chair", x - 0.53, z, 0.44, 0.44, 3], ["chair", x + 0.53, z, 0.44, 0.44, 1]])];
// a long oval table, its length along z, with a chair at each end and two on each side
const six = (x, z) => [["table", x, z, 0.92, 1.8, 0, "oval"], ["chair", x, z - 1.0, 0.44, 0.44, 0], ["chair", x, z + 1.0, 0.44, 0.44, 2], ...[-0.42, 0.42].flatMap((k) => [["chair", x - 0.55, z + k, 0.44, 0.44, 3], ["chair", x + 0.55, z + k, 0.44, 0.44, 1]])];
const MORE = {
  0: {
    add: [
      ["tv", -10.66, 2.95, 2.9, 0.38, 0],     // B-1302 two bed, living room: opposite the armchairs
      ["tv", -9.95, -0.72, 1.8, 0.36, 0],     // B-1302 main bedroom: opposite the bed
      ["tv", -9.95, -1.43, 1.8, 0.36, 2],     // B-1302 second bedroom: the other side of that wall
      ["tv", -8.18, -14.2, 0.36, 2.2, 1],     // B-1301 three bed, main bedroom
      ["tv", -5.07, -15.58, 0.34, 1.24, 1],   // B-1301 second bedroom: beside the wardrobe, facing the bed
      ["tv", -3.83, -13.9, 0.34, 1.9, 3],     // B-1301 third bedroom: facing the bed
      // the three homes round the corridor that have no realistic picture yet
      ["tv", 7.66, -12.0, 0.36, 1.9, 1],      // B-1303 second bedroom: facing the bed
      ["tv", 4.31, -11.75, 0.38, 2.6, 1], // B-1303 living room: facing the sofa
      ["tv", 12.35, -11.83, 1.5, 0.36, 0],    // B-1303 main bedroom: on the column, facing the bed
      ["tv", 11.6, -5.86, 1.9, 0.12, 2, "flat"],   // B-1303 third bedroom: facing the bed
      ["tv", 11.0, 4.28, 2.6, 0.38, 0],       // B-1306 living room: facing the sofa
      ["tv", -7.58, 12.35, 0.34, 1.1, 1],     // B-1304 second bedroom
      ["tv", -4.33, 12.32, 0.34, 1.25, 3],    // B-1304 bedroom: between the wardrobe and the column, facing the bed
      ["tv", -0.5, 11.96, 0.38, 2.8, 3],      // B-1304 living room: facing the sofa
      // the basins the sheets leave out: every bathroom of the homes the walk opens has one
      ["vanity", -8.2, 2.475, 0.5, 0.72, 3],   // B-1302 main bathroom: in its niche beside the toilet
      ["vanity", -10.43, -11.1, 0.8, 0.46, 2],  // B-1301 main bathroom: beside the toilet
      ["vanity", -1.28, -9.48, 0.46, 0.8, 1],   // B-1301 second bathroom: in the recess by the door
      ...six(0.42, -12.35), ["vanity", 6.42, -6.38, 0.5, 1.28, 3], ["vanity", 8.4, -11.35, 0.5, 0.92, 3],   // B-1303: dining table, two basins
      ["toilet", 6.66, -2.2, 0.62, 0.47, 3], ["toilet", 9.02, 2.97, 0.62, 0.47, 1], ["vanity", 9.12, 2.13, 0.5, 0.8, 1],   // B-1306 bathrooms
      ["counter", 9.42, 8.11, 0.82, 0.6, 2, "cook"], ...round(8.2, 5.85),
      // B-1304: the main bed, read from the sheet as a kitchen, with its tables and TV; the dining table; basins and a toilet
      ["bed", 8.24, 12.7, 1.92, 1.5, 3], ["side", 7.55, 11.7, 0.34, 0.34, 0, "lamp"], ["side", 7.55, 13.7, 0.34, 0.34, 0, "lamp"], ["tv", 12.0, 13.7, 0.12, 1.0, 1, "flat"],
      ...six(3.6, 11.7), ["side", 0.95, 11.95, 0.44, 0.44, 0],
      ["toilet", 11.92, 9.05, 0.48, 0.6, 0], ["vanity", -11.6, 10.8, 1.25, 0.5, 2], ["vanity", -5.3, 10.5, 0.5, 0.8, 1],
      ["vanity", -6.54, -9.02, 0.8, 0.5, 2],   // B-1301 third bathroom
    ],
    misread: [
      ["tv", 5.24, -5.84, ["washer", 5.24, -5.84, 1.38, 0.66, 2]],   // B-1303: the washer and dryer in the laundry by the front door
      ["low", 6.44, -6.94, null], ["counter", -0.46, -9.1, ["counter", -0.46, -9.1, 0.62, 0.7, 3, "cook"]], ["low", 6.44, -5.83, null], ["counter", 0.76, -7.7, ["counter", 0.76, -7.7, 0.68, 0.6, 0, "sink"]],
      ["vanity", 6.55, -1.69, ["vanity", 6.42, -1.4, 0.5, 0.8, 3]], ["side", 8.2, 5.85, null], ["counter", 10.99, 8.11, ["counter", 10.99, 8.11, 0.67, 0.62, 2, "sink"]], ["counter", 10.25, 8.11, ["counter", 10.25, 8.11, 0.86, 0.58, 2]], ["counter", 8.69, 8.14, ["counter", 8.7, 8.12, 0.62, 0.58, 2, "tall"]],
      ...[[7.59, 11.69], [7.59, 13.69], [7.59, 13.4], [7.6, 12.3], [7.6, 13.07], [8.15, 12.7]].map(([x, z]) => ["counter", x, z, null]),
      ["counter", 6.84, 12.96, ["counter", 6.84, 13.04, 0.62, 0.86, 1, "sink"]], ["counter", 6.86, 13.81, ["counter", 6.84, 13.79, 0.6, 0.64, 1, "tall"]], ["vanity", 11.37, 9.01, ["vanity", 11.02, 8.9, 0.84, 0.54, 0]],
      ["counter", -9.49, 8.11, ["counter", -9.49, 8.11, 0.68, 0.62, 2, "sink"]], ["counter", -8, 8.11, ["counter", -8, 8.11, 0.7, 0.62, 2, "cook"]],   // B-1302: the sink and the cooker, as their symbols are drawn
      ["counter", -4.06, -9.76, ["counter", -4.06, -9.76, 1.2, 0.62, 0, "cook"]], ["counter", -3.16, -7.7, ["counter", -3.16, -7.7, 0.62, 0.75, 1, "sink"]],   // B-1301: the cooker fills its niche
      ["counter", -6.54, -9.04, null], ["stool", -7.34, -9.27, ["toilet", -7.34, -9.22, 0.46, 0.6, 2]],
    ],
    showers: [[-8.45, -9.25, 2], [6.65, -4.2, 3], [8.1, -13.2, 3], [12.75, -3.8, 2], [6.65, -3.05, 3], [8.65, 3.9, 1], [-12.15, 8.7, 0], [-6.9, 11.45, 3], [12.7, 8.65, 0]],
    drop: [[-10.68, -0.79], [-9.66, -0.79], [-10.68, -1.41], [-9.66, -1.41]],
    // two niches of B-1302 that were read from the sheet as doorways: solid wall stands behind them, and the basins belong there
    notDoors: [[-5.72, -3.02], [-8.35, 2.475]],
  },
  1: {
    add: [
      ["tv", -3.6, 11.15, 0.4, 2.1, 3],       // A-806 studio: on the long wall, facing the bed
      // A-806 studio, off its own floor sheet: the sink part of the worktop, sofa, table for two, dressing table with its stool; the
      // free-form mirror by the table is on the designer's elevation (ID-ELV-450.8, view 4)
      ["counter", -3.57, 8.64, 0.62, 0.88, 3, "sink"], ["sofa", 0.2, 12.43, 0.82, 1.65, 1], ...pair(-3.12, 12.6, true), ["dresser", -1.36, 8.13, 0.92, 0.5, 0], ["side", -1.36, 8.5, 0.42, 0.42, 0], ["blob", -3.78, 12.95, 0.04, 0.95, 3],
      ["vanity", 8.4, -2.48, 0.9, 0.52, 2],   // A-807 one bed: the basin beside the toilet, where its sheet and the show home have it
      ["tv", -11.72, -15.15, 0.12, 1.0, 3, "flat"],   // A-803 main bedroom: on the column, facing the bed
      ["tv", -4.4, -13.87, 0.36, 1.45, 1],    // A-803 second bedroom: between the column and the wardrobe, facing the bed
      ["tv", 12.37, -15.15, 0.12, 1.0, 1, "flat"],    // A-805 bedroom: on the column, facing the bed
      ["tv", 12.4, 10.4, 1.2, 0.32, 2],      // A-808 bedroom: on the column, facing the bed
      ["tv", -4.88, 14.08, 0.34, 0.98, 1],     // A-804 second bedroom: on the column, facing the bed
      ["tv", -10.9, 8.72, 2.6, 0.38, 2],      // A-804 living room: facing the armchairs
      ["tv", -8.56, 13.6, 0.34, 1.7, 1],      // A-804 main bedroom: on the wall, as the sheet's own place for it is in front of the glass
      // A-803: the sofa, read from the sheet as a kitchen; the kitchen itself, in the corner by the front door; both bathrooms
      ["sofa", -0.5, -14.2, 0.85, 2.38, 1], ["side", -1.32, -14.04, 0.46, 0.46, 0], ["side", -1.25, -14.5, 0.34, 0.34, 0], ["tv", -3.88, -13.45, 0.36, 2.2, 3], ...pair(-1.68, -12.3),
      ["counter", -0.12, -12.3, 0.6, 1.4, 1], ["counter", -0.12, -11.2, 0.6, 0.8, 1, "cook"],
      ["vanity", -10.44, -12.05, 0.8, 0.52, 0], ["toilet", -7.3, -12.52, 0.48, 0.6, 0],
      // A-805: the second bedroom's bed, the table for two, the sink and the worktop to the cooker, the shared bathroom
      ["bed", 1.44, -13.25, 1.98, 1.24, 3], ["side", 0.68, -14.1, 0.4, 0.38, 0, "lamp"], ["side", 0.68, -12.42, 0.4, 0.38, 0, "lamp"], ...pair(8.4, -13.99, true),
      ["counter", 6.82, -10.43, 1.02, 0.6, 2, "sink"], ["toilet", 1.75, -10.52, 0.48, 0.6, 2],
      // A-808: sofa, table for four, kitchen, the second bedroom, basins
      ["sofa", 1.3, 10.72, 0.88, 2.38, 3], ...round(3.15, 8.16), ["counter", 3.1, 6.2, 0.6, 0.62, 0],
      ["counter", 1.16, 7.08, 0.62, 0.7, 3, "cook"], ["counter", 1.16, 6.58, 0.62, 0.3, 3], ["counter", 1.16, 8.04, 0.62, 1.22, 3],
      ["bed", 8.2, 10.9, 1.96, 1.24, 1], ["side", 8.97, 10.06, 0.4, 0.38, 0, "lamp"], ["side", 8.97, 11.74, 0.4, 0.38, 0, "lamp"], ["tv", 6.3, 10.9, 0.34, 1.6, 3],
      ["vanity", 6.55, 6.2, 0.86, 0.54, 0], ["vanity", 10.36, 6.18, 1.26, 0.52, 0],
      // A-804: one long sofa, the table for two, the fridge, the main bathroom
      ["sofa", -10.8, 6.36, 2.9, 0.91, 0], ...pair(-8.45, 6.93, true), ["counter", -4.52, 8.23, 0.6, 0.6, 1, "tall"], ["vanity", -10.3, 9.86, 0.86, 0.54, 0],
      // the other three one-bedroom homes mirror A-807: its basin, and the small table by the window
      ["vanity", -7.82, -2.48, 0.9, 0.52, 2], ["vanity", -7.82, -1.72, 0.9, 0.52, 0], ["vanity", 8.4, -1.72, 0.9, 0.52, 0], ["table", -10.21, 5.25, 0.83, 0.86, 0], ["table", 10.79, 5.23, 0.83, 0.88, 0],
    ],
    misread: [
      // A-806 studio: one run of worktop from the shaft to the fridge; the coffee table; the round table is a dining table, not a side table
      ["counter", -3.56, 7.18, ["counter", -3.57, 7.09, 0.62, 0.52, 3]], ["counter", -3.56, 7.67, ["counter", -3.57, 7.64, 0.62, 0.58, 3, "cook"]], ["counter", -3.56, 8.09, ["counter", -3.57, 8.065, 0.62, 0.27, 3]],
      ["counter", -3.55, 9.43, ["counter", -3.55, 9.4, 0.58, 0.64, 3, "tall"]], ["side", -0.58, 12.42, ["low", -0.58, 12.42, 0.64, 0.64, 0]], ["side", -3.11, 12.63, null],
      ["tv", -11.19, 14.98, null], ["counter", -1.16, -14.04, null], ["counter", -0.4, -14.83, null], ["counter", -0.4, -13.62, null], ["counter", -0.11, -12.3, null],
      ["counter", -2.11, -10.45, ["counter", -2.11, -10.45, 0.61, 0.6, 2]], ["counter", 7.47, -10.43, ["counter", 7.47, -10.43, 0.31, 0.58, 2]], ["counter", 8.45, -10.43, ["counter", 8.45, -10.43, 0.31, 0.58, 2]], ["counter", 6.01, -10.45, ["counter", 6.01, -10.45, 0.61, 0.6, 2]],
      ["counter", -1.29, -10.43, ["counter", -1.28, -10.43, 1.04, 0.62, 2, "sink"]], ["vanity", -6.73, -12.57, ["vanity", -6.45, -12.68, 0.82, 0.54, 0]],
      ["vanity", 2.34, -10.49, ["vanity", 2.6, -10.41, 0.86, 0.54, 2]], ["low", 8.41, -13.99, null], ["side", 5.94, -13.68, ["side", 5.94, -13.68, 0.44, 0.44, 0]],
      ["low", 9.85, 6.15, null], ["low", 10.92, 6.15, null], ["side", 3.15, 8.16, null], ["counter", 2.31, 6.19, ["counter", 2.28, 6.2, 1.04, 0.62, 0, "sink"]],
      ["armchair", -11.71, 6.36, null], ["armchair", -9.91, 6.36, null], ["low", -10.81, 6.52, null], ["low", -8.46, 6.93, null], ["stool", -4.43, 8.23, null], ["counter", -5.34, 8.84, ["counter", -5.34, 8.84, 1.05, 0.62, 2, "cook"]],
      ["counter", -6.25, 7.49, ["counter", -6.37, 7.46, 0.8, 0.92, 3, "sink"]], ["counter", -6.26, 8.27, ["counter", -6.37, 8.23, 0.8, 0.62, 3]], ["side", -11.26, 10.11, ["toilet", -11.26, 10.05, 0.46, 0.6, 0]],
    ],
    showers: [[-12.2, -10.2, 2], [-8.2, -12.5, 0], [0.9, -10.65, 2], [12.65, -10.2, 2], [-12.15, 9.7, 0], [-4.6, 10.1, 0], [8.55, 6.1, 0], [12.75, 6.15, 0],
      [6.6, -2.92, 2], [-6.02, -2.92, 2], [-6.02, -1.28, 0], [6.6, -1.28, 0]],   // the one-bedroom homes: in the niche at the far end, past the toilet
    drop: [],
  },
};

export const withTVs = (pieces, tower) => {
  const m = MORE[tower];
  if (!m) return pieces;
  const near = (a, b, x, z) => Math.hypot(a - x, b - z) < 0.05, right = [];
  for (const p of pieces) {
    const w = m.misread?.find(([k, a, b]) => k === p[0] && near(a, b, p[1], p[2]));
    if (w) { if (w[3]) right.push(w[3]); } else if (!(p[0] === "side" && m.drop.some(([a, b]) => near(a, b, p[1], p[2])))) right.push(p);
  }
  return showPieces([...right, ...m.add], tower);
};

export const showersOf = (tower) => MORE[tower]?.showers || [];

export const realDoors = (doors, tower) => {
  const no = MORE[tower]?.notDoors;
  return no ? doors.filter(([a, b, c, d]) => !no.some(([x, z]) => Math.hypot((a + c) / 2 - x, (b + d) / 2 - z) < 0.12)) : doors;
};
