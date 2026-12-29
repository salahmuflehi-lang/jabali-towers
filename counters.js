// Which way a kitchen counter faces, and whether a wall stands behind it. The plan reading gives a side for each, but not always the
// right one: only a counter with a wall along its back gets tiles and wall cupboards. 0 towards -z, 1 +x, 2 +z, 3 -x.
const SIDE = [[0, -1], [1, 0], [0, 1], [-1, 0]], ALONG = 0.55;
// how much of a side has a wall close behind it, 0 to 1
export function wallAlong([, x, z, w, d], k, inWall) {
  const [dx, dz] = SIDE[k], n = 12; let c = 0;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n - 0.5; if ([0.02, 0.09, 0.16, 0.24].some((r) => inWall(x + dx * (w / 2 + r) + (dz ? u * w : 0), z + dz * (d / 2 + r) + (dx ? u * d : 0)))) c++; }
  return c / n;
}
export function backOf(pieces, index, inWall) {
  const me = pieces[index], [, x, z, w, d, given] = me, near = (k, kinds, far) => { const [dx, dz] = SIDE[k]; return pieces.filter((q, i) => i !== index && kinds.includes(q[0]) && (() => { const ax = Math.abs(q[1] - x) - (q[3] + w) / 2, az = Math.abs(q[2] - z) - (q[4] + d) / 2; return dx ? (q[1] - x) * dx > 0 && ax < far && az < -0.1 : (q[2] - z) * dz > 0 && az < far && ax < -0.1; })()).length; };
  // a long counter, or one that stands in a row, has its back along the row, never at its end; one in a corner can go either way
  const long = Math.max(w, d) / Math.min(w, d) > 1.45 && Math.max(w, d) > 0.95, row = (along) => pieces.some((q, i) => { if (i === index || q[0] !== "counter") return false; const ax = Math.abs(q[1] - x), az = Math.abs(q[2] - z); return along ? az < 0.17 && Math.abs(q[4] - d) < 0.25 && ax - (q[3] + w) / 2 < 0.3 : ax < 0.17 && Math.abs(q[3] - w) < 0.25 && az - (q[4] + d) / 2 < 0.3; });
  const inX = long ? w >= d : row(true), inZ = long ? w < d : row(false), may = [0, 1, 2, 3].filter((k) => inX === inZ || (k % 2 === 0) === inX);
  const run = (k) => near((k + 1) % 4, ["counter"], 0.12) + near((k + 3) % 4, ["counter"], 0.12), inFront = (k) => near((k + 2) % 4, ["counter"], 0.12);
  const cov = [0, 1, 2, 3].map((k) => wallAlong(me, k, inWall)), score = (k) => cov[k] + 0.35 * Math.min(run(k), 2) - 0.6 * Math.min(inFront(k), 1) + (given === k && given ? 0.3 : 0) - 0.001 * k;
  const good = may.filter((k) => cov[k] >= ALONG).sort((a, b) => score(b) - score(a));
  if (good.length) return { back: good[0], wall: true };
  // no wall: a counter to sit at has its back to the stools; else it faces the rest of the kitchen
  const stool = may.find((k) => near(k, ["stool"], 0.6)); if (stool !== undefined) return { back: stool, wall: false };
  if (me[6] === "tall" || (given && may.includes(given))) return { back: given, wall: false };
  const rest = pieces.filter((q, i) => i !== index && q[0] === "counter" && Math.hypot(q[1] - x, q[2] - z) < 3.5), side = (k) => -Math.sign(rest.reduce((t, q) => t + (q[1] - x) * SIDE[k][0] + (q[2] - z) * SIDE[k][1], 0)) * 0.5;
  const to = may.map((k) => [k, near((k + 2) % 4, ["counter"], 1.9) - near(k, ["counter"], 1.9) + side(k)]).sort((a, b) => b[1] - a[1]); return { back: to[0][0], wall: false };
}
// A run is one worktop: the reading gives the cooker and the sink by their symbols, a few centimetres deeper than the cupboards beside
// them and lapping over their ends. Each counter is brought to the front line of its own run and meets its neighbours edge to edge.
export function flush(pieces, index, turn) {
  const alongX = turn(index).back % 2 === 0, sg = turn(index).back === 0 || turn(index).back === 3 ? 1 : -1;
  const as = (i) => { const [, x, z, w, d, , e] = pieces[i], [u, v, l, t] = alongX ? [x, z, w, d] : [z, x, d, w]; return { i, a: u - l / 2, b: u + l / 2, front: (v + (sg * t) / 2) * sg, rear: (v - (sg * t) / 2) * sg, e }; };
  const me = as(index), all = []; pieces.forEach((q, i) => { if (q[0] === "counter" && i !== index && turn(i).back === turn(index).back && turn(i).wall === turn(index).wall) all.push(as(i)); });
  const run = [me], beside = (p, q) => Math.max(p.a, q.a) - Math.min(p.b, q.b) < 0.12 && Math.max(p.a, q.a) - Math.min(p.b, q.b) > -0.3 && Math.abs(p.front - q.front) < 0.16 && Math.abs(p.rear - q.rear) < 0.2;
  for (let n = 0; n < run.length; n++) for (const q of all) if (!run.includes(q) && beside(run[n], q)) run.push(q);
  if (run.length < 2) return pieces[index].slice(1, 5);
  let { a, b, front, rear } = me;
  if (me.e !== "tall") {   // the line most of the run's cupboards share, in front and behind
    const plain = run.filter((q) => !q.e), from = plain.length ? plain : run.filter((q) => q.e !== "tall"), half = from.reduce((s, q) => s + q.b - q.a, 0) / 2;
    const line = (key) => { let s = 0; for (const q of [...from].sort((p, r) => p[key] - r[key])) { s += q.b - q.a; if (s >= half) return q[key]; } return me[key]; };
    front = line("front"); rear = line("rear");
  }
  for (const q of run) if (q !== me && beside(me, q)) {   // the cooker, the sink and the fridge keep their places; a cupboard gives way to them
    if (me.e && !q.e) continue;
    const after = q.a + q.b > me.a + me.b, edge = after ? (q.e && !me.e ? q.a : (q.a + me.b) / 2) : q.e && !me.e ? q.b : (q.b + me.a) / 2;
    if (after) b = edge; else a = edge;
  }
  const u = (a + b) / 2, v = ((front + rear) / 2) * sg, l = b - a, t = front - rear;
  return alongX ? [u, v, l, t] : [v, u, t, l];
}
