// Jabali Towers: the photoreal film. Real drone frames of the site with the finished towers placed on them.
// Scroll moves a virtual camera over the pictures and fades from one to the next.
// The pictures are made by photoreal/make-web-images.py.

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const seg = (v, a, b) => clamp((v - a) / (b - a));
const ease = (t) => t * t * (3 - 2 * t);
const NS = "http://www.w3.org/2000/svg";

// Where things are in the pictures, in percent of the picture (x from the left, y from the top).
// Measured on k1.jpg (today.jpg and k2.jpg are the same shot) and on k4.jpg. Measure again if a picture is replaced.
export const GEO = {
  towers: [
    { x0: 45.2, x1: 57.8, base: 53.5, top: 7.5, crown: [1, 6.5], floors: 31 },
    { x0: 67.8, x1: 81.8, base: 63, top: 26, crown: [23.5, 20], floors: 20 },
  ],
  plot: [[32.3, 50.5], [60, 40], [88.5, 48.5], [71.5, 93.5]],
  window: [51.5, 27.5],          // the 18th-floor home the camera flies to
  room: [62, 52],                // the living room in the balcony picture
  hub: [52.5, 51],               // the towers in the high, wide picture
  // where each travel-time line ends in the wide picture; stylised, not compass directions
  // (placed so the labels clear the panel, the header and the chapter list at the side)
  ends: { kasarani: [40, 41], un: [40.5, 23], westlands: [57.5, 14], cbd: [67, 23], jkia: [68.4, 57.6] },
};

// Camera over the first shot, one entry per chapter boundary: [zoom, focus x, focus y]
const CAM = [
  [1.16, 55, 58],
  [1.04, 52, 50],
  [1.04, 56, 50],
  [1.07, 60, 42],
  [1.1, 62, 44],
  [1.16, 63.5, 40],
  [2.7, GEO.window[0], GEO.window[1]],
];

const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  parent?.appendChild(n);
  return n;
};
const P = ([x, y]) => `${(x * 16).toFixed(1)},${(y * 9).toFixed(1)}`;   // percent to the 1600 x 900 drawing space

export function createPhoto(root) {
  root.innerHTML = `
    <div class="grp" data-g="a">
      <img src="media/photo/today.jpg" alt="">
      <img class="k1" src="media/photo/k1.jpg" alt="">
      <img class="k2" src="media/photo/k2.jpg" alt="">
      <svg viewBox="0 0 1600 900" preserveAspectRatio="none"></svg>
      <div class="tag t0"></div><div class="tag t1"></div><div class="tag pickTag"></div>
    </div>
    <div class="grp" data-g="b"><img src="media/photo/k3.jpg" alt=""></div>
    <div class="grp" data-g="c"><img src="media/photo/k4.jpg" alt=""><svg viewBox="0 0 1600 900" preserveAspectRatio="none"></svg></div>`;
  const [gA, gB, gC] = root.querySelectorAll(".grp");
  const k1 = gA.querySelector(".k1"), k2 = gA.querySelector(".k2");
  const svgA = gA.querySelector("svg"), svgC = gC.querySelector("svg");
  const tags = [gA.querySelector(".t0"), gA.querySelector(".t1")], pickTag = gA.querySelector(".pickTag");

  // blueprint: the plot and the outline of both towers, drawn over the real photograph
  const blue = el("g", { class: "blue" }, svgA);
  // a wash over the photograph, like tracing paper, so the drawing reads clearly
  const wash = el("rect", { x: 0, y: 0, width: 1600, height: 900, fill: "#140b08", opacity: 0 }, blue);
  const lines = [el("path", { d: `M${GEO.plot.map(P).join(" L")} Z`, pathLength: 1 }, blue)];
  const floorLines = [], dims = [];
  GEO.towers.forEach((t, i) => {
    lines.push(el("path", { d: `M${P([t.x0, t.base])} L${P([t.x0, t.crown[0]])} L${P([t.x1, t.crown[1]])} L${P([t.x1, t.base])}`, pathLength: 1 }, blue));
    lines.push(el("path", { d: `M${P([t.x0, t.top])} L${P([t.x1, t.top])}`, pathLength: 1, class: "thin" }, blue));
    // every storey as a line on the elevation, every fifth one heavier
    let d1 = "", d5 = "";
    for (let f = 1; f < t.floors; f++) {
      const y = lerp(t.base, t.top, f / t.floors), seg1 = `M${P([t.x0, y])} L${P([t.x1, y])} `;
      if (f % 5 === 0) d5 += seg1; else d1 += seg1;
    }
    floorLines.push(el("path", { d: d1, class: "floors" }, blue), el("path", { d: d5, class: "floors5" }, blue));
    // a dimension line beside each tower, from the ground to the top floor, with the storey count written along it
    const side = i === 0 ? -1 : 1, x = (side < 0 ? t.x0 : t.x1) + side * 1.5, k = 0.55;
    dims.push(el("path", { d: `M${P([x - k, t.base])} L${P([x + k, t.base])} M${P([x, t.base])} L${P([x, t.top])} M${P([x - k, t.top])} L${P([x + k, t.top])}`, pathLength: 1, class: "dim" }, blue));
    tags[i].classList.add("dimTag");
    tags[i].style.left = x + side * 1.15 + "%"; tags[i].style.top = (t.base + t.top) / 2 + "%";
  });
  // the level the structure has reached, and the floor the visitor picked
  const level = el("path", { class: "level", d: "M0,0" }, svgA);
  const band = el("rect", { class: "band", rx: 3 }, svgA);

  // travel-time lines over the wide picture
  let places = [], arcEls = {}, last = {};
  function setPlaces(list) {
    places = list;
    svgC.innerHTML = ""; arcEls = {}; last.dir = 0;
    for (const p of list) arcEls[p.id] = { path: el("path", { class: "arc", pathLength: 1 }, svgC), dot: el("circle", { class: "dot", r: 5 }, svgC) };
  }
  // the fan of lines is mirrored for Arabic and squeezed on narrow or very wide windows so the labels stay on screen
  let fanX = 1, fanY = 1;
  const endOf = (id, dir) => {
    const e = GEO.ends[id] || GEO.hub, h = GEO.hub;
    return [h[0] + (e[0] - h[0]) * fanX * (dir < 0 ? -1 : 1), h[1] + (e[1] - h[1]) * fanY];
  };

  let vw = 1, vh = 1, W = 1, H = 1;
  function resize() {
    vw = root.clientWidth || innerWidth; vh = root.clientHeight || innerHeight;
    const s = Math.max(vw / 16, vh / 9);
    W = 16 * s; H = 9 * s;
    fanX = Math.min(1, (1.111 * vw) / W); fanY = Math.min(1, vh / H); last.dir = 0;
    for (const g of [gA, gB, gC]) { g.style.width = W + "px"; g.style.height = H + "px"; }
  }
  resize();

  // put picture point (fx, fy) at screen point (ax, ay) with zoom z, never showing past the picture's edge
  // (slack lets the picture ride up behind the bottom sheet on phones)
  function place(g, z, fx, fy, ax, ay, slack = 0) {
    const tx = clamp(ax * vw - (fx / 100) * W * z, vw - W * z, 0);
    const ty = clamp(ay * vh - (fy / 100) * H * z, vh - H * z - slack, 0);
    g.style.transform = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${z.toFixed(4)})`;
    g._t = [tx, ty, z];
  }

  const riseY = (s) => (s < 0.14 ? lerp(97, GEO.towers[0].base, s / 0.14) : s < 0.93 ? lerp(GEO.towers[0].base, GEO.towers[0].top, (s - 0.14) / 0.79) : lerp(GEO.towers[0].top, -6, (s - 0.93) / 0.07));
  const floorAt = (s) => { const t = GEO.towers[0]; return Math.round(clamp((t.base - riseY(s)) / (t.base - t.top)) * t.floors); };
  const floorY = (ti, f) => { const t = GEO.towers[ti]; return lerp(t.base, t.top, (f - 0.5) / t.floors); };

  function set(s) {
    const u = s.u, narrow = vw < 820, dir = s.dir || 1;
    const px = -s.mx * 14, py = -s.my * 10;                       // the picture leans a little with the pointer

    // first shot: plot today, then the towers by day, then at dusk
    const i = Math.min(CAM.length - 2, Math.floor(s.cam)), f = s.cam - i, a = CAM[i], b = CAM[i + 1];
    let z = a[0] * Math.pow(b[0] / a[0], f), fx = lerp(a[1], b[1], f), fy = lerp(a[2], b[2], f);
    let ax = 0.5 + (narrow ? 0 : s.shift * 0.16 * dir), ay = 0.5, slack = 0;
    if (narrow && s.shift > 0 && u < 5.2) {                       // phone: follow the picked floor above the bottom sheet
      const k = ease(s.shift), t = GEO.towers[s.pick ? s.pick.tower : 0], pf = s.pick ? s.pick.floor : 18;
      fx = lerp(fx, (t.x0 + t.x1) / 2, k); fy = lerp(fy, floorY(s.pick ? s.pick.tower : 0, pf), k);
      ay = lerp(0.5, 0.2, k); slack = vh * 0.3 * k;
    }
    place(gA, z, fx, fy, ax + px / vw, ay + py / vh, slack);

    const y = riseY(s.struct);
    if (s.sect) {                                                  // the 3D section model shows the rise; the finished picture waits underneath
      k1.style.opacity = seg(s.struct, 0.84, 0.97);
      if (last.m !== "none") { k1.style.maskImage = k1.style.webkitMaskImage = "none"; last.m = "none"; }
    } else if (s.struct <= 0) k1.style.opacity = 0;
    else {
      k1.style.opacity = 1;
      const m = s.struct >= 1 ? "none" : `linear-gradient(to top,#000 ${(100 - y - 1).toFixed(2)}%,transparent ${(100 - y + 4).toFixed(2)}%)`;
      if (m !== last.m) { k1.style.maskImage = m; k1.style.webkitMaskImage = m; last.m = m; }
    }
    k2.style.opacity = s.dusk;

    blue.style.opacity = Math.min(seg(s.blue, 0, 0.08), 1 - seg(s.struct, 0.72, 0.98));
    lines.forEach((l, n) => { l.style.strokeDasharray = 1; l.style.strokeDashoffset = 1 - ease(seg(s.blue, n === 0 ? 0 : 0.3 + n * 0.06, n === 0 ? 0.45 : 0.75 + n * 0.05)); });
    wash.setAttribute("opacity", (0.5 * seg(s.blue, 0.22, 0.46)).toFixed(3));
    floorLines.forEach((l, n) => (l.style.opacity = seg(s.blue, 0.66 + (n >> 1) * 0.08, 0.86 + (n >> 1) * 0.08) * (n % 2 ? 1 : 0.6)));
    dims.forEach((l, n) => { l.style.strokeDasharray = 1; l.style.strokeDashoffset = 1 - ease(seg(s.blue, 0.72 + n * 0.06, 0.92 + n * 0.06)); });
    const tagOn = Math.min(seg(s.blue, 0.9, 1), 1 - seg(s.struct, 0.02, 0.2));
    tags.forEach((t) => (t.style.opacity = tagOn));

    const rising = !s.sect && s.struct > 0.005 && s.struct < 0.995;
    level.style.opacity = rising ? 1 : 0;
    if (rising) level.setAttribute("d", `M${P([y > GEO.towers[0].base ? 30 : 43.5, y])} L${P([y > GEO.towers[0].base ? 90 : 83.5, y])}`);

    if (s.pick) {
      const t = GEO.towers[s.pick.tower], fh = (t.base - t.top) / t.floors, yc = floorY(s.pick.tower, s.pick.floor);
      band.setAttribute("x", (t.x0 - 0.5) * 16); band.setAttribute("width", (t.x1 - t.x0 + 1) * 16);
      band.setAttribute("y", (yc - fh * 0.62) * 9); band.setAttribute("height", fh * 1.24 * 9);
      pickTag.classList.toggle("mid", narrow);                   // phone: the label sits on the tower, above the floor
      pickTag.style.left = (narrow ? (t.x0 + t.x1) / 2 : t.x1 + 1.2) + "%"; pickTag.style.top = yc + "%";
      if (pickTag.textContent !== s.pick.label) pickTag.textContent = s.pick.label;
    }
    band.style.opacity = pickTag.style.opacity = s.pick ? 1 : 0;

    // second shot: close on the balcony, pushing in towards the living room
    const bOn = seg(u, 5.28, 5.5) * (u < 6.2 ? 1 : 0);
    gB.style.opacity = bOn;
    if (bOn > 0) place(gB, lerp(1.02, 1.5, ease(seg(u, 5.25, 5.8))), GEO.room[0], GEO.room[1], 0.5 + px / vw, 0.5 + py / vh);

    // third shot: high and wide over Tatu City, with the travel-time lines
    const cOn = u > 5.85;
    gC.style.opacity = cOn ? 1 : 0;
    if (cOn) {
      const pull = ease(seg(u, 5.95, 6.9));
      if (narrow) place(gC, lerp(1.12, 1.02, pull), GEO.hub[0], 34, 0.5, lerp(0.5, 0.27, ease(s.shift)), vh * 0.25);
      else place(gC, lerp(1.42, 1.27, pull), GEO.hub[0], 45, 0.5 + s.shift * 0.16 * dir + px / vw, 0.56 + py / vh);
      places.forEach((p, n) => {
        const e = endOf(p.id, dir), h = GEO.hub, c = [(h[0] + e[0]) / 2 + (e[0] - h[0]) * 0.12, Math.min(h[1], e[1]) - 13];
        const k = narrow ? 0 : ease(seg(s.arcs, n * 0.12, 0.5 + n * 0.12)), A = arcEls[p.id];
        if (last.dir !== dir) { A.path.setAttribute("d", `M${P(h)} Q${P(c)} ${P(e)}`); A.dot.setAttribute("cx", e[0] * 16); A.dot.setAttribute("cy", e[1] * 9); }
        A.path.style.strokeDasharray = 1; A.path.style.strokeDashoffset = 1 - k;
        A.dot.style.opacity = k > 0.97 ? 1 : 0;
        p._on = k > 0.97;
      });
      last.dir = dir;
    }
  }

  // screen position of the end of each travel-time line, for the labels drawn by the page
  function arcScreen(out) {
    const t = gC._t;
    if (!t) return;
    for (const p of places) {
      const e = endOf(p.id, last.dir || 1);
      out[p.id] = { x: t[0] + (e[0] / 100) * W * t[2], y: t[1] + (e[1] / 100) * H * t[2], on: !!p._on };
    }
  }
  function setText(names) { tags.forEach((t, i) => (t.textContent = names[i])); }

  return { set, resize, setPlaces, arcScreen, setText, floorAt };
}
