// TVs for the rooms the architect's plans draw without one (at the client's wish: every furnished living room and
// bedroom the walk opens has a TV on a wall). Indicative, like the rest of the furniture. They are kept apart from
// plans.js, which is made from the PDF sheets and is not edited by hand.
// add:  [kind, x, z, w, d, back] as in plans.js: plan metres, back 0 -z, 1 +x, 2 +z, 3 -x
// a 7th value "flat": the screen alone on a thin panel, where the bed stands too close for a console under it
// misread: pieces the sheet reading took for a TV, and what they really are
// drop: the small stools the plan stands against the wall where a TV now hangs [x, z]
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
    ],
    // B-1303: the washer and dryer in the laundry by the front door, read from the sheet as a TV
    misread: [["tv", 5.24, -5.84, ["washer", 5.24, -5.84, 1.38, 0.66, 2]]],
    drop: [[-10.68, -0.79], [-9.66, -0.79], [-10.68, -1.41], [-9.66, -1.41]],
    // two niches of B-1302 that were read from the sheet as doorways: solid wall stands behind them, and the basins belong there
    notDoors: [[-5.72, -3.02], [-8.35, 2.475]],
  },
  1: {
    add: [
      ["tv", -3.6, 11.15, 0.4, 2.1, 3],       // A-806 studio: on the long wall, facing the bed
      ["vanity", 6.45, -3.47, 0.5, 0.9, 3],   // A-807 one bed: the basin of its bathroom, on the end wall
      ["tv", -11.72, -15.15, 0.12, 1.0, 3, "flat"],   // A-803 main bedroom: on the column, facing the bed
      ["tv", -4.4, -13.87, 0.36, 1.45, 1],    // A-803 second bedroom: between the column and the wardrobe, facing the bed
      ["tv", 12.37, -15.15, 0.12, 1.0, 1, "flat"],    // A-805 bedroom: on the column, facing the bed
      ["tv", 12.4, 10.4, 1.2, 0.32, 2],      // A-808 bedroom: on the column, facing the bed
      ["tv", -4.88, 14.08, 0.34, 0.98, 1],     // A-804 second bedroom: on the column, facing the bed
      ["tv", -10.9, 8.72, 2.6, 0.38, 2],      // A-804 living room: facing the armchairs
      ["tv", -8.56, 13.6, 0.34, 1.7, 1],      // A-804 main bedroom: on the wall, as the sheet's own place for it is in front of the glass
    ],
    misread: [["tv", -11.19, 14.98, null]],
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
  return [...right, ...m.add];
};

export const realDoors = (doors, tower) => {
  const no = MORE[tower]?.notDoors;
  return no ? doors.filter(([a, b, c, d]) => !no.some(([x, z]) => Math.hypot((a + c) / 2 - x, (b + d) / 2 - z) < 0.12)) : doors;
};
