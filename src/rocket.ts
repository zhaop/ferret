import "./rocket.css";

// A second prototype, separate from the imaging game in main.ts. You have one plot of land.
// You build a small rocket, fly it, and then have to go and find it to learn what happened:
// the wreck, the altimeter's record and the film are only yours if you bring them home.
// The view never leaves the ground: you see the flight from the pad, and the map shows only
// land you have walked over or photographed.

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const DEG = Math.PI / 180;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)];

function mulberry(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- Parts ----------

const MOTORS = [
  { name: "Small", thrust: 28, burn: 1.5, mass: 0.06, cost: 12 },
  { name: "Medium", thrust: 85, burn: 2.4, mass: 0.25, cost: 35 },
  { name: "Large", thrust: 260, burn: 3.2, mass: 0.8, cost: 95 },
]; // thrust in newtons, burn in seconds, mass in kilograms
const FINS = [
  { name: "Small", mass: 0.03, cost: 5, limit: 450, drag: 1 },
  { name: "Large", mass: 0.06, cost: 10, limit: 260, drag: 1.35 },
]; // limit: the airspeed in m/s at which they tear off
const CHUTES = [
  { name: "None", mass: 0, cost: 0, cda: 0 },
  { name: "Streamer", mass: 0.015, cost: 3, cda: 0.04 },
  { name: "Small chute", mass: 0.05, cost: 10, cda: 0.35 },
  { name: "Large chute", mass: 0.09, cost: 18, cda: 0.9 },
]; // cda: drag area in square meters once open
const CARGO = {
  cam: { name: "Camera", mass: 0.15, cost: 90, breaks: 22 },
  alt: { name: "Altimeter", mass: 0.04, cost: 45, breaks: 30 },
  bea: { name: "Radio beacon", mass: 0.06, cost: 35, breaks: 26 },
}; // breaks: the landing speed in m/s that smashes it
type CargoKey = keyof typeof CARGO;
const CARGO_KEYS: CargoKey[] = ["cam", "alt", "bea"];
const KIT_COST = 25;
const COLORS = ["#c7482b", "#2f6fb0", "#e0a526", "#3d8a55", "#7b4fa3", "#2b2a26"];
const NAMES = ["Sparrow", "Thistle", "Lark", "Bramble", "Kestrel", "Juniper", "Wren", "Ember", "Heron", "Sorrel"];

type Parts = { body: string; fins: string; chute: string; cam: string; alt: string; bea: string };
type Rocket = {
  id: number;
  name: string;
  color: string;
  fins: number;
  chute: number;
  cam: boolean;
  alt: boolean;
  bea: boolean;
  ballast: number; // grams in the nose
  flights: number;
  parts: Parts;
  where: "shelf" | "pad" | "out" | "lost" | "scrap";
};
type Draft = Pick<Rocket, "name" | "color" | "fins" | "chute" | "cam" | "alt" | "bea" | "ballast"> & { base: number | null };
type Still = { x: number; y: number; z: number; t: number; label: string };
type Fl = {
  rocket: number;
  motor: number;
  t: number;
  p: number[];
  v: number[];
  dist: number; // meters traveled, for leaving the rail
  rail: number[];
  dry: number;
  wind: number;
  windDir: number;
  veer: number;
  margin: number;
  chute: "none" | "packed" | "open" | "torn";
  finsLost: boolean;
  tumbling: boolean;
  apogee: boolean;
  defects: { eject: boolean; fin: boolean; elec: CargoKey | null };
  samples: number[][]; // [t, x, y, z, speed]
  trail: number[][]; // [azimuth, elevation, seen]
  visible: boolean;
  lastSeen: { az: number; el: number; note: string } | null;
  beacon: number | null;
  said: string[];
  landed: number; // real seconds since it came down, or -1
  land: { x: number; y: number; speed: number; kind: number } | null;
  parts: Parts | null;
  altData: boolean;
  film: boolean;
  inTree: boolean;
  stills: Still[];
};
/** A flight as it is kept afterwards: what was seen, and what was brought back if it was found. */
type Past = Fl & { snap: Rocket; day: number; n: number; found: boolean };
type Hunt = {
  me: number[];
  searched: number[][];
  rays: { x: number; y: number; az: number; label: string; color: string }[];
  target: number[] | null;
  note: string;
};
type State = {
  seed: number;
  money: number;
  clock: number; // minutes since midnight before day 1
  rockets: Rocket[];
  nextId: number;
  launches: number;
  phase: "workshop" | "pad" | "flight" | "hunt" | "report";
  onPad: number | null;
  defects: Fl["defects"];
  tests: { swing: string; eject: string; elec: string; fins: string };
  rail: { az: number; tilt: number };
  motor: number;
  warp: number;
  fl: Fl | null;
  hunt: Hunt | null;
  reveals: number[][];
  pins: { x: number; y: number; color: string; name: string }[];
  wall: Still[];
  flights: Past[];
  firsts: string[];
  best: number;
  draft: Draft;
};

const SAVE_KEY = "rocket-field-1";
const freshDraft = (): Draft => ({
  base: null, name: pick(NAMES), color: pick(COLORS), fins: 1, chute: 2, cam: false, alt: true, bea: false, ballast: 0,
});
function freshState(): State {
  return {
    seed: Math.floor(Math.random() * 1e9),
    money: 700,
    clock: 8 * 60,
    rockets: [],
    nextId: 1,
    launches: 0,
    phase: "workshop",
    onPad: null,
    defects: { eject: false, fin: false, elec: null },
    tests: { swing: "", eject: "", elec: "", fins: "" },
    rail: { az: 0, tilt: 0 },
    motor: 0,
    warp: 1,
    fl: null,
    hunt: null,
    reveals: [[0, 0, 750]],
    pins: [],
    wall: [],
    flights: [],
    firsts: [],
    best: 0,
    draft: freshDraft(),
  };
}
let state: State = freshState();
try {
  const saved = localStorage.getItem(SAVE_KEY);
  if (saved && !new URLSearchParams(location.search).has("new")) state = { ...state, ...(JSON.parse(saved) as State) };
} catch {
  // A broken save starts a new game.
}
const save = () => {
  if (state.phase !== "flight") localStorage.setItem(SAVE_KEY, JSON.stringify(state));
};
const rocketOf = (id: number | null) => state.rockets.find((r) => r.id === id)!;

// ---------- Time, money, wind ----------

const dayOf = (clock: number) => Math.floor(clock / 1440) + 1;
const hourOf = (clock: number) => (clock % 1440) / 60;
const clockText = (clock: number) =>
  `${String(Math.floor(hourOf(clock))).padStart(2, "0")}:${String(Math.floor(clock % 60)).padStart(2, "0")}`;
const duration = (mins: number) =>
  mins < 60 ? `${Math.round(mins)} min` : `${Math.floor(mins / 60)} h ${String(Math.round(mins % 60)).padStart(2, "0")}`;
const dark = () => hourOf(state.clock) >= 20 || hourOf(state.clock) < 6;

function advance(mins: number) {
  const week = Math.floor(state.clock / (7 * 1440));
  state.clock += mins;
  if (Math.floor(state.clock / (7 * 1440)) > week) state.money += 60; // club dues come in weekly
}

/** Wind at the ground: speed in m/s, the compass direction it blows from, and how it turns with height. */
function windAt(clock: number) {
  const day = Math.floor(clock / 1440);
  const r = mulberry(state.seed * 7 + day * 131);
  const base = 1 + r() * 7;
  const dir = r() * 360;
  const veer = (r() - 0.5) * 70; // degrees per kilometer of height
  const h = clock / 60;
  return {
    speed: Math.max(0.3, base * (0.8 + 0.3 * Math.sin(h * 1.3 + day) + 0.12 * Math.sin(h * 3.1))),
    dir: (dir + 25 * Math.sin(h * 0.7 + day * 2) + 360) % 360,
    veer,
  };
}
const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const compass = (az: number) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
const bearing = (x: number, y: number) => ((Math.atan2(x, y) / DEG) + 360) % 360;
const bearingText = (az: number) => `${Math.round(az)}° (${compass(az)})`;
const meters = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km` : `${Math.round(m)} m`);

// ---------- The land ----------

const WORLD = 16000; // meters across
const N = 640;
const CELL = WORLD / N;
const WATER = 0;
const MEADOW = 1;
const FOREST = 2;
const ROCK = 3;
const KIND_NAMES = ["a lake", "open meadow", "forest", "rocky ground"];
const SEARCH_RADIUS = [120, 230, 85, 170]; // how far around you a rocket is found, by ground cover
const kinds = new Uint8Array(N * N);
const terrain = document.createElement("canvas"); // the true land
const known = document.createElement("canvas"); // white where you have been or have a photo
const shown = document.createElement("canvas"); // the land you know, on blank paper
for (const c of [terrain, known, shown]) c.width = c.height = N;
let shownStale = true;

function makeNoise(seed: number) {
  const G = 64;
  const r = mulberry(seed);
  const grid = Float32Array.from({ length: G * G }, () => r());
  const at = (i: number, j: number) => grid[(((j % G) + G) % G) * G + (((i % G) + G) % G)];
  return (x: number, y: number) => {
    const i = Math.floor(x);
    const j = Math.floor(y);
    const fx = x - i;
    const fy = y - j;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy;
  };
}
function makeLand() {
  const high = makeNoise(state.seed);
  const wood = makeNoise(state.seed + 99);
  const fbm = (n: (x: number, y: number) => number, x: number, y: number) =>
    (n(x, y) * 8 + n(x * 2 + 17, y * 2 + 31) * 4 + n(x * 4 + 5, y * 4 + 3) * 2 + n(x * 8 + 9, y * 8 + 1)) / 15;
  const height = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = -WORLD / 2 + (i + 0.5) * CELL;
      const y = WORLD / 2 - (j + 0.5) * CELL;
      const d = Math.hypot(x, y);
      const raw = fbm(high, x / 2600 + 40, y / 2600 + 40);
      const near = Math.exp(-((d / 900) ** 2));
      const h = raw + 0.2 * near; // the plot is on dry ground
      height[j * N + i] = raw;
      const trees = fbm(wood, x / 1500 + 7, y / 1500 + 7);
      kinds[j * N + i] = h < 0.41 ? WATER : raw - 0.3 * near > 0.64 ? ROCK : trees > 0.52 && d > 260 ? FOREST : MEADOW;
    }
  }
  const g = terrain.getContext("2d")!;
  const image = g.createImageData(N, N);
  const speck = mulberry(state.seed + 5);
  const BASE = [[58, 110, 140], [140, 168, 96], [62, 104, 62], [150, 144, 128]];
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const kind = kinds[k];
      const slope = (height[k] - height[j * N + Math.max(0, i - 1)] + height[k] - height[Math.max(0, j - 1) * N + i]) * 900;
      const shade = kind === WATER ? 0 : clamp(slope, -28, 28) + (speck() - 0.5) * (kind === FOREST ? 26 : 10);
      for (let c = 0; c < 3; c++) image.data[k * 4 + c] = clamp(BASE[kind][c] + shade, 0, 255);
      image.data[k * 4 + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  const m = known.getContext("2d")!;
  m.clearRect(0, 0, N, N);
  m.fillStyle = "#fff";
  for (const [x, y, r] of state.reveals) {
    m.beginPath();
    m.arc((x + WORLD / 2) / CELL, (WORLD / 2 - y) / CELL, r / CELL, 0, 7);
    m.fill();
  }
  shownStale = true;
}
const kindAt = (x: number, y: number) =>
  kinds[clamp(Math.floor((WORLD / 2 - y) / CELL), 0, N - 1) * N + clamp(Math.floor((x + WORLD / 2) / CELL), 0, N - 1)];
const knownAt = (x: number, y: number) => state.reveals.some(([a, b, r]) => Math.hypot(x - a, y - b) < r);
function reveal(x: number, y: number, r: number) {
  state.reveals.push([Math.round(x), Math.round(y), Math.round(r)]);
  const m = known.getContext("2d")!;
  m.fillStyle = "#fff";
  m.beginPath();
  m.arc((x + WORLD / 2) / CELL, (WORLD / 2 - y) / CELL, r / CELL, 0, 7);
  m.fill();
  shownStale = true;
}
function refreshShown() {
  const g = shown.getContext("2d")!;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, N, N);
  g.drawImage(known, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.drawImage(terrain, 0, 0);
  g.globalCompositeOperation = "source-over";
  shownStale = false;
}

/** The plot itself, drawn in meters with north up: the mown square, the track, the hut, the antenna, the pad. */
function drawPlot(g: CanvasRenderingContext2D) {
  g.fillStyle = "rgba(190, 205, 130, 0.55)";
  g.fillRect(-45, -40, 90, 80);
  g.strokeStyle = "#7d6f4f";
  g.lineWidth = 0.8;
  g.strokeRect(-45, -40, 90, 80);
  g.strokeStyle = "#b9a577";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(-26, -6);
  g.lineTo(-45, -30);
  g.lineTo(-420, -310);
  g.stroke();
  g.fillStyle = "#7a4f33";
  g.fillRect(-32, 2, 11, 8);
  g.strokeStyle = "#4b2f1d";
  g.lineWidth = 0.5;
  g.strokeRect(-32, 2, 11, 8);
  g.beginPath();
  g.moveTo(-32, 6);
  g.lineTo(-21, 6);
  g.stroke();
  g.strokeStyle = "#444";
  g.lineWidth = 0.7;
  g.beginPath();
  g.arc(-14, 16, 2.2, 0, 7);
  g.moveTo(-17, 16);
  g.lineTo(-11, 16);
  g.moveTo(-14, 13);
  g.lineTo(-14, 19);
  g.stroke();
  const scorch = Math.min(7, 1.5 + state.launches * 0.6);
  g.fillStyle = `rgba(40, 30, 20, ${Math.min(0.75, 0.15 + state.launches * 0.08)})`;
  g.beginPath();
  g.arc(0, 0, state.launches ? scorch : 0, 0, 7);
  g.fill();
  g.fillStyle = "#9a9a94";
  g.beginPath();
  g.arc(0, 0, 1.6, 0, 7);
  g.fill();
}

// ---------- Building ----------

const dryMass = (r: Pick<Rocket, "fins" | "chute" | "cam" | "alt" | "bea" | "ballast">) =>
  0.25 + FINS[r.fins].mass + CHUTES[r.chute].mass + r.ballast / 1000 +
  CARGO_KEYS.reduce((sum, k) => sum + (r[k] ? CARGO[k].mass : 0), 0);
/** How firmly the rocket points into the airflow. Fins at the back help, weight in the nose helps, a heavy motor hurts. */
const marginOf = (r: Rocket, motor: number) =>
  (r.fins ? 1.0 : 0.45) + (r.ballast / 1000 + CARGO_KEYS.reduce((sum, k) => sum + (r[k] ? CARGO[k].mass : 0), 0)) / 0.3 - MOTORS[motor].mass / 0.9;

function draftCost(d: Draft) {
  const base = d.base === null ? null : rocketOf(d.base);
  let cost = base ? (base.parts.body === "cracked" ? 10 : 0) : KIT_COST;
  if (!(base && base.fins === d.fins && base.parts.fins === "ok")) cost += FINS[d.fins].cost;
  if (!(base && base.chute === d.chute && base.parts.chute === "ok")) cost += CHUTES[d.chute].cost;
  for (const k of CARGO_KEYS) if (d[k] && !(base && base[k] && base.parts[k] === "ok")) cost += CARGO[k].cost;
  return cost;
}
const draftTime = (d: Draft) => (d.base === null ? 180 : 60);

function build() {
  const d = state.draft;
  const cost = draftCost(d);
  if (cost > state.money) return;
  state.money -= cost;
  advance(draftTime(d));
  const parts: Parts = {
    body: "ok", fins: "ok", chute: d.chute ? "ok" : "none",
    cam: d.cam ? "ok" : "none", alt: d.alt ? "ok" : "none", bea: d.bea ? "ok" : "none",
  };
  let rocket: Rocket;
  if (d.base === null) {
    rocket = { id: state.nextId++, name: d.name.trim() || "Nameless", color: d.color, fins: d.fins, chute: d.chute, cam: d.cam, alt: d.alt, bea: d.bea, ballast: d.ballast, flights: 0, parts, where: "pad" };
    state.rockets.push(rocket);
  } else {
    rocket = rocketOf(d.base);
    Object.assign(rocket, { name: d.name.trim() || rocket.name, color: d.color, fins: d.fins, chute: d.chute, cam: d.cam, alt: d.alt, bea: d.bea, ballast: d.ballast, parts, where: "pad" });
  }
  state.onPad = rocket.id;
  const carried = CARGO_KEYS.filter((k) => rocket[k]);
  state.defects = {
    eject: rocket.chute > 0 && Math.random() < 0.22,
    fin: Math.random() < 0.15,
    elec: carried.length && Math.random() < 0.2 ? pick(carried) : null,
  };
  state.tests = { swing: "", eject: "", elec: "", fins: "" };
  state.phase = "pad";
  state.draft = freshDraft();
}

function test(which: keyof State["tests"]) {
  const r = rocketOf(state.onPad);
  advance(45);
  if (which === "swing") {
    const m = marginOf(r, state.motor);
    state.tests.swing = `With the ${MOTORS[state.motor].name.toLowerCase()} motor in, swung on a string it ` +
      (m < 0.25 ? "tumbles end over end." : m < 0.45 ? "points forward but wobbles." : "points straight into the air.");
  } else if (which === "eject") {
    state.money -= 2;
    state.tests.eject = state.defects.eject ? "The charge fizzled and nothing came out. Repacked with a fresh one." : "Popped the nose off cleanly. Repacked.";
    state.defects.eject = false;
  } else if (which === "elec") {
    state.tests.elec = state.defects.elec ? `The ${CARGO[state.defects.elec].name.toLowerCase()} was dead: a loose battery clip. Fixed.` : "Everything powers up.";
    state.defects.elec = null;
  } else {
    state.tests.fins = state.defects.fin ? "One fin came away in the hand. Glued again, properly this time." : "All fins hold.";
    state.defects.fin = false;
  }
}

// ---------- Flight ----------

const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);
const WATCH = [-40, -24]; // where you stand during a launch, well back from the pad

function launch() {
  const r = rocketOf(state.onPad);
  const m = MOTORS[state.motor];
  if (state.money < m.cost || dark()) return;
  state.money -= m.cost;
  advance(30);
  const w = windAt(state.clock);
  const tilt = state.rail.tilt * DEG;
  const az = state.rail.az * DEG;
  state.fl = {
    rocket: r.id, motor: state.motor, t: 0, p: [0, 0, 0], v: [0, 0, 0], dist: 0,
    rail: [Math.sin(tilt) * Math.sin(az), Math.sin(tilt) * Math.cos(az), Math.cos(tilt)],
    dry: dryMass(r), wind: w.speed, windDir: w.dir, veer: w.veer, margin: marginOf(r, state.motor),
    chute: r.chute ? "packed" : "none", finsLost: false, tumbling: false, apogee: false,
    defects: { ...state.defects }, samples: [], trail: [], visible: true, lastSeen: null, beacon: null,
    said: ["Ignition."], landed: -1, land: null, parts: null, altData: false, film: false, inTree: false, stills: [],
  };
  state.launches++;
  r.where = "out";
  state.phase = "flight";
  state.warp = 1;
  if (!state.firsts.length) state.firsts.push(`Day ${dayOf(state.clock)}: first launch, ${r.name}`);
  render();
}

function stepFlight(f: Fl, dt: number) {
  const r = rocketOf(f.rocket);
  const m = MOTORS[f.motor];
  const z = f.p[2];
  const rho = 1.225 * Math.exp(-z / 8500);
  const ws = f.wind * Math.min(2.5, (1 + z / 250) ** 0.45);
  const wd = (f.windDir + (f.veer * z) / 1000) * DEG;
  const rel = [f.v[0] + ws * Math.sin(wd), f.v[1] + ws * Math.cos(wd), f.v[2]];
  const speed = len(rel);
  const burning = f.t < m.burn;
  const onRail = f.dist < 2.5;
  const mass = f.dry + m.mass * (burning ? 1 - (0.55 * f.t) / m.burn : 0.45);

  if (!onRail && !f.tumbling && f.margin < 0.25) {
    f.tumbling = true;
    if (f.visible) f.said.push("It is cartwheeling!");
  }
  if (!onRail && !f.finsLost && speed > (f.defects.fin ? 90 : FINS[r.fins].limit)) {
    f.finsLost = true;
    f.tumbling = true;
    if (f.visible) f.said.push("Something came off it!");
  }

  let axis = f.rail;
  if (!onRail) {
    if (f.tumbling) {
      const w = 7 * f.t;
      const a = [Math.cos(w) + f.rail[0] * 0.3, Math.sin(w) + f.rail[1] * 0.3, 0.5 * Math.sin(1.3 * w) + 0.35];
      axis = a.map((c) => c / len(a));
    } else if (speed > 1) axis = rel.map((c) => c / speed);
  }
  const cda =
    f.chute === "open" ? CHUTES[r.chute].cda
    : f.chute === "torn" ? 0.03
    : f.tumbling ? 0.012
    : 0.0012 * FINS[r.fins].drag * (f.margin < 0.45 ? 1.5 : 1);
  const thrust = burning ? m.thrust : 0;
  const acc = [0, 1, 2].map((i) => (thrust * axis[i] - 0.5 * rho * cda * speed * rel[i]) / mass);
  acc[2] -= 9.81;
  if (onRail) {
    const along = Math.max(0, acc[0] * axis[0] + acc[1] * axis[1] + acc[2] * axis[2]);
    for (let i = 0; i < 3; i++) acc[i] = along * axis[i];
  }
  const wasRising = f.v[2] > 0;
  for (let i = 0; i < 3; i++) {
    f.v[i] += acc[i] * dt;
    f.p[i] += f.v[i] * dt;
  }
  f.dist += len(f.v) * dt;
  f.t += dt;

  if (!f.apogee && wasRising && f.v[2] <= 0 && !burning) {
    f.apogee = true;
    if (f.chute === "packed" && !f.defects.eject) {
      f.chute = speed > 50 ? "torn" : "open";
      if (f.visible) f.said.push(f.chute === "open" ? (r.chute === 1 ? "Streamer out." : "Parachute!") : "The parachute opened and tore away.");
    }
  }
  if (Math.abs(f.p[0]) > WORLD / 2 - 60 || Math.abs(f.p[1]) > WORLD / 2 - 60) {
    f.p[0] = clamp(f.p[0], -WORLD / 2 + 60, WORLD / 2 - 60);
    f.p[1] = clamp(f.p[1], -WORLD / 2 + 60, WORLD / 2 - 60);
  }

  // What is recorded on board, and what you can see and hear from the pad.
  if (f.samples.length === 0 || f.t - f.samples[f.samples.length - 1][0] >= 0.2) {
    f.samples.push([f.t, f.p[0], f.p[1], Math.max(0, f.p[2]), len(f.v)]);
    const ground = Math.hypot(f.p[0] - WATCH[0], f.p[1] - WATCH[1]);
    const range = Math.hypot(ground, f.p[2]);
    const el = Math.atan2(f.p[2], Math.max(1, ground)) / DEG;
    const az = bearing(f.p[0] - WATCH[0], f.p[1] - WATCH[1]);
    const far = burning ? 7000 : f.chute === "open" ? (r.chute === 1 ? 1800 : 3500) : f.tumbling ? 1600 : 1300;
    const visible = range < 250 || (el > 2 && range < far);
    if (f.visible && !visible) {
      const doing = f.chute === "open" ? (r.chute === 1 ? "falling under its streamer" : "under its parachute") : f.v[2] > 0 ? "still climbing" : "falling";
      f.lastSeen = { az, el, note: doing };
      f.said.push(el <= 2 ? `Gone behind the trees to the ${compass(az)}, ${doing}.` : `Lost sight of it, ${doing}: too small to see.`);
    }
    if (!f.visible && visible) {
      f.said.push(f.chute === "open" ? `There it is, ${r.chute === 1 ? "under its streamer" : "under its parachute"}, to the ${compass(az)}.` : `There it is again, to the ${compass(az)}.`);
    }
    if (f.visible && burning && f.t + 0.2 >= m.burn) f.said.push("Burnout.");
    f.visible = visible;
    f.trail.push([az, el, visible ? 1 : 0]);
    if (r.bea && f.defects.elec !== "bea" && (el > 0.5 || range < 1500)) f.beacon = (bearing(f.p[0] + 14, f.p[1] - 16) + (Math.random() - 0.5) * 4 + 360) % 360;
  }

  if (f.p[2] <= 0 && f.t > 0.3) {
    f.p[2] = 0;
    f.land = { x: f.p[0], y: f.p[1], speed: len(f.v), kind: kindAt(f.p[0], f.p[1]) };
    f.landed = 0;
    if (f.visible) {
      f.lastSeen = { az: bearing(f.p[0] - WATCH[0], f.p[1] - WATCH[1]), el: 0, note: "coming down" };
      f.said.push(`Down, in plain sight to the ${compass(f.lastSeen.az)}.`);
    }
  }
}

/** What the landing did to each part, and whether the record and the film survived. */
function assess(f: Fl) {
  const r = rocketOf(f.rocket);
  const { speed, kind } = f.land!;
  f.inTree = kind === FOREST && f.chute === "open" && r.chute > 1;
  const hit = f.inTree ? 0 : speed;
  const parts: Parts = {
    body: hit > 35 ? "crushed" : hit > 12 ? "cracked" : "ok",
    fins: f.finsLost ? "missing" : hit > 14 || (hit > 7 && Math.random() < 0.5) ? "cracked" : "ok",
    chute: !r.chute ? "none" : f.chute === "packed" ? "packed" : f.chute === "torn" || f.inTree ? "torn" : "ok",
    cam: "none", alt: "none", bea: "none",
  };
  for (const k of CARGO_KEYS) {
    if (!r[k]) continue;
    parts[k] = f.defects.elec === k ? "dead" : hit > CARGO[k].breaks ? "smashed" : kind === WATER ? "soaked" : "ok";
  }
  f.parts = parts;
  f.altData = parts.alt === "ok";
  f.film = parts.cam === "ok" || (parts.cam === "smashed" && Math.random() < 0.4);
  if (r.cam && f.defects.elec !== "cam") {
    const end = f.samples[f.samples.length - 1][0];
    const top = f.samples.reduce((best, s) => (s[3] > best[3] ? s : best));
    const times = [0.6, top[0] * 0.3, top[0] * 0.6, top[0] * 0.85, top[0], top[0] + (end - top[0]) * 0.25, top[0] + (end - top[0]) * 0.6, top[0] + (end - top[0]) * 0.9];
    f.stills = times.map((t) => {
      const s = f.samples.reduce((best, q) => (Math.abs(q[0] - t) < Math.abs(best[0] - t) ? q : best));
      return { x: s[1], y: s[2], z: s[3], t: s[0], label: `${r.name}, day ${dayOf(state.clock)}` };
    });
  }
}

function endFlight() {
  const f = state.fl!;
  advance(Math.ceil(f.t / 60));
  assess(f);
  const rays: Hunt["rays"] = [];
  if (f.lastSeen) rays.push({ x: WATCH[0], y: WATCH[1], az: f.lastSeen.az, label: `last seen, ${f.lastSeen.note}`, color: "#c7482b" });
  if (f.beacon !== null) rays.push({ x: -14, y: 16, az: f.beacon, label: "last beacon bearing at the antenna", color: "#2f6fb0" });
  state.hunt = { me: [...WATCH], searched: [], rays, target: null, note: "" };
  state.phase = "hunt";
  render();
}

// ---------- The hunt ----------

const WALK = 83; // meters per minute
const beaconAlive = () => state.fl!.parts!.bea === "ok";

function search() {
  const h = state.hunt!;
  const f = state.fl!;
  if (!h.target || dark()) return;
  const [tx, ty] = h.target;
  const d = Math.hypot(tx - h.me[0], ty - h.me[1]);
  for (let s = 0; s <= d; s += 80) reveal(h.me[0] + ((tx - h.me[0]) * s) / Math.max(1, d), h.me[1] + ((ty - h.me[1]) * s) / Math.max(1, d), 120);
  reveal(tx, ty, 260);
  advance(d / WALK + 20);
  h.me = [tx, ty];
  h.target = null;
  const radius = SEARCH_RADIUS[kindAt(tx, ty)];
  const off = Math.hypot(f.land!.x - tx, f.land!.y - ty);
  h.note = `Searched ${KIND_NAMES[kindAt(tx, ty)]}: nothing within ${radius} m.`;
  if (beaconAlive() && off < 900) {
    const az = bearing(f.land!.x - tx, f.land!.y - ty) + (Math.random() - 0.5) * 16;
    h.rays.push({ x: tx, y: ty, az, label: "beacon heard from here", color: "#2f6fb0" });
    h.note += ` The beacon is beeping somewhere to the ${compass(az)}.`;
  }
  if (off < radius || (beaconAlive() && off < 200)) {
    found();
    return;
  }
  h.searched.push([tx, ty, radius]);
  if (dark()) h.note += " It is getting too dark to search.";
}

/** Files the current flight with the others, keeping a thinned copy of its record. */
function file(found: boolean) {
  const f = state.fl!;
  const r = rocketOf(f.rocket);
  const step = Math.ceil(f.samples.length / 200);
  state.flights.push({
    ...f,
    samples: f.samples.filter((_, i) => i % step === 0 || i === f.samples.length - 1),
    trail: [],
    snap: { ...r, parts: f.parts ?? r.parts },
    day: dayOf(state.clock),
    n: state.flights.length + 1,
    found,
    altData: found && f.altData,
    film: found && f.film,
  });
}

function found() {
  const f = state.fl!;
  const r = rocketOf(f.rocket);
  state.pins.push({ x: Math.round(f.land!.x), y: Math.round(f.land!.y), color: r.color, name: r.name });
  if (f.film) for (const s of f.stills) if (s.z > 40) reveal(s.x, s.y, s.z * 0.66);
  state.phase = "report";
}

function goHome(giveUp: boolean) {
  const h = state.hunt!;
  const f = state.fl!;
  advance(Math.hypot(h.me[0], h.me[1]) / WALK);
  h.me = [...WATCH];
  h.target = null;
  if (giveUp) {
    file(false);
    rocketOf(f.rocket).where = "lost";
    state.fl = null;
    state.hunt = null;
    state.onPad = null;
    state.phase = "workshop";
    return;
  }
  sleep();
  h.note = "A new day.";
  if (Math.random() < 0.3) {
    h.note = "It rained in the night.";
    for (const k of CARGO_KEYS) if (f.parts![k] === "ok") f.parts![k] = "soaked";
    f.altData = false;
    f.film = false;
  }
}

function sleep() {
  advance((hourOf(state.clock) < 8 ? 8 * 60 : 32 * 60) - (state.clock % 1440));
}

function carryHome() {
  const f = state.fl!;
  const r = rocketOf(f.rocket);
  advance(Math.hypot(f.land!.x, f.land!.y) / WALK);
  r.parts = f.parts!;
  file(true);
  r.flights++;
  r.where = r.parts.body === "crushed" ? "scrap" : "shelf";
  const day = `Day ${dayOf(state.clock)}`;
  const first = (text: string, key: string) => {
    if (!state.firsts.some((line) => line.includes(key))) state.firsts.push(`${day}: ${text}`);
  };
  first(`first rocket brought home, ${r.name}`, "first rocket brought home,");
  if (r.parts.body === "ok" && r.parts.fins === "ok") first(`first rocket brought home fit to fly again, ${r.name}`, "fit to fly again");
  if (f.altData) {
    const top = Math.max(...f.samples.map((s) => s[3]));
    first(`first measured height, ${meters(top)}`, "first measured height");
    if (top > state.best * 1.02 && state.best > 0) state.firsts.push(`${day}: highest yet measured, ${meters(top)} by ${r.name}`);
    state.best = Math.max(state.best, top);
    if (Math.max(...f.samples.map((s) => s[4])) > 340) first(`first flight measured faster than sound, ${r.name}`, "faster than sound");
  }
  if (f.film) {
    first(`first pictures from the air, ${r.name}`, "first pictures from the air");
    if (f.stills.some((s) => s.z > 1000)) first(`first picture from more than a kilometer up, ${r.name}`, "more than a kilometer up");
  }
  state.fl = null;
  state.hunt = null;
  state.onPad = null;
  state.phase = "workshop";
}

// ---------- Drawing: the map ----------

const map = $<HTMLCanvasElement>("map");
const ctx = map.getContext("2d")!;
const view = { cx: 0, cy: 0, s: 0.22 }; // pixels per meter
let W = 0;
let H = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth - 340;
  H = window.innerHeight;
  map.width = Math.round(W * dpr);
  map.height = Math.round(H * dpr);
  map.style.width = `${W}px`;
  map.style.height = `${H}px`;
}
const sx = (x: number) => W / 2 + (x - view.cx) * view.s;
const sy = (y: number) => H / 2 - (y - view.cy) * view.s;

function drawMap() {
  const dpr = window.devicePixelRatio || 1;
  if (shownStale) refreshShown();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#e9e1cc";
  ctx.fillRect(0, 0, W, H);
  // Blank paper with a kilometer grid where nothing is known.
  ctx.strokeStyle = "rgba(120, 105, 70, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = -8; k <= 8; k++) {
    ctx.moveTo(sx(k * 1000), sy(-8000));
    ctx.lineTo(sx(k * 1000), sy(8000));
    ctx.moveTo(sx(-8000), sy(k * 1000));
    ctx.lineTo(sx(8000), sy(k * 1000));
  }
  ctx.stroke();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(shown, sx(-WORLD / 2), sy(WORLD / 2), WORLD * view.s, WORLD * view.s);

  ctx.setTransform(dpr * view.s, 0, 0, -dpr * view.s, dpr * sx(0), dpr * sy(0));
  drawPlot(ctx);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  ctx.font = "12px system-ui";
  ctx.textAlign = "left";
  if (view.s > 0.9) {
    ctx.fillStyle = "#2b2a26";
    for (const [label, x, y] of [["workshop", -32, 12], ["antenna", -11, 20], ["launch pad", 3, 3], ["track to the road", -150, -105]] as const) {
      ctx.fillText(label, sx(x) + 4, sy(y) - 4);
    }
    if (state.phase === "pad" || state.phase === "flight") ctx.fillText("you watch from here", sx(WATCH[0]) + 6, sy(WATCH[1]) + 14);
  }
  for (const pin of state.pins) {
    ctx.fillStyle = pin.color;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx(pin.x), sy(pin.y), 4.5, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#2b2a26";
    ctx.fillText(pin.name, sx(pin.x) + 8, sy(pin.y) + 4);
  }

  if (state.phase === "pad") {
    const az = state.rail.az * DEG;
    const reach = 30 + state.rail.tilt * 6;
    ctx.strokeStyle = "#c7482b";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx(0), sy(0));
    ctx.lineTo(sx(0) + Math.sin(az) * reach, sy(0) - Math.cos(az) * reach);
    ctx.stroke();
  }

  const h = state.hunt;
  if (h && (state.phase === "hunt" || state.phase === "report")) {
    for (const [x, y, r] of h.searched) {
      ctx.fillStyle = "rgba(255, 250, 235, 0.35)";
      ctx.strokeStyle = "rgba(60, 50, 30, 0.7)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), r * view.s, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
    h.rays.forEach((ray, i) => {
      const a = ray.az * DEG;
      const out = (140 + (i % 3) * 22) / view.s;
      ctx.strokeStyle = ray.color;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx(ray.x), sy(ray.y));
      ctx.lineTo(sx(ray.x + Math.sin(a) * 12000), sy(ray.y + Math.cos(a) * 12000));
      ctx.stroke();
      ctx.fillStyle = ray.color;
      ctx.fillText(ray.label, sx(ray.x + Math.sin(a) * out) + 6, sy(ray.y + Math.cos(a) * out) + (i % 3) * 14);
    });
    ctx.setLineDash([]);
    if (h.target) {
      ctx.strokeStyle = "#2b2a26";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sx(h.me[0]), sy(h.me[1]));
      ctx.lineTo(sx(h.target[0]), sy(h.target[1]));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(sx(h.target[0]), sy(h.target[1]), SEARCH_RADIUS[knownAt(h.target[0], h.target[1]) ? kindAt(h.target[0], h.target[1]) : MEADOW] * view.s, 0, 7);
      ctx.stroke();
      ctx.fillStyle = "#2b2a26";
      ctx.beginPath();
      ctx.arc(sx(h.target[0]), sy(h.target[1]), 3, 0, 7);
      ctx.fill();
      if (state.phase === "hunt" && !dark()) {
        const far = Math.hypot(h.target[0] - h.me[0], h.target[1] - h.me[1]);
        ctx.fillText(`click again to walk here and search (${duration(far / WALK + 20)})`, sx(h.target[0]) + 10, sy(h.target[1]) + 4);
      }
    }
    ctx.fillStyle = "#2b2a26";
    ctx.beginPath();
    ctx.arc(sx(h.me[0]), sy(h.me[1]), 5, 0, 7);
    ctx.fill();
    ctx.fillText("you", sx(h.me[0]) + 8, sy(h.me[1]) - 6);
  }

  // Wind at the pad, and a scale.
  const w = windAt(state.clock);
  const cx = W - 54;
  const cy = 54;
  ctx.fillStyle = "rgba(246, 241, 227, 0.85)";
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, 7);
  ctx.fill();
  ctx.fillStyle = "#7a705a";
  ctx.textAlign = "center";
  ctx.fillText("N", cx, cy - 27);
  const to = (w.dir + 180) * DEG;
  const size = 8 + w.speed * 2.6;
  ctx.strokeStyle = "#2b2a26";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(to) * size, cy + Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to) * size, cy - Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to - 0.5) * (size - 9), cy - Math.cos(to - 0.5) * (size - 9));
  ctx.moveTo(cx + Math.sin(to) * size, cy - Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to + 0.5) * (size - 9), cy - Math.cos(to + 0.5) * (size - 9));
  ctx.stroke();
  ctx.fillStyle = "#2b2a26";
  ctx.fillText(`wind ${w.speed.toFixed(0)} m/s`, cx, cy + 56);
  const bar = [100, 200, 500, 1000, 2000, 5000].find((m) => m * view.s > 70) ?? 5000;
  ctx.strokeStyle = "#2b2a26";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 20 - bar * view.s, H - 18);
  ctx.lineTo(W - 20, H - 18);
  ctx.stroke();
  ctx.fillText(meters(bar), W - 20 - (bar * view.s) / 2, H - 24);
}

// ---------- Drawing: the sky from the pad ----------

const sky = $<HTMLCanvasElement>("sky");
function drawSky(f: Fl) {
  const g = sky.getContext("2d")!;
  const R = 132;
  const c = 150;
  g.clearRect(0, 0, 300, 300);
  const grad = g.createRadialGradient(c, c, 10, c, c, R);
  grad.addColorStop(0, "#7fb2de");
  grad.addColorStop(1, "#cfe3f1");
  g.fillStyle = grad;
  g.beginPath();
  g.arc(c, c, R, 0, 7);
  g.fill();
  g.strokeStyle = "#3f6b3a";
  g.lineWidth = 6;
  g.beginPath();
  g.arc(c, c, R - 3, 0, 7);
  g.stroke();
  g.strokeStyle = "rgba(255,255,255,0.5)";
  g.lineWidth = 1;
  for (const el of [30, 60]) {
    g.beginPath();
    g.arc(c, c, R * (1 - el / 90), 0, 7);
    g.stroke();
  }
  g.fillStyle = "#2b2a26";
  g.font = "12px system-ui";
  g.textAlign = "center";
  g.fillText("N", c, 13);
  g.fillText("S", c, 297);
  g.fillText("E", 293, c + 4);
  g.fillText("W", 8, c + 4);
  const at = (az: number, el: number): [number, number] => {
    const r = R * (1 - clamp(el, 0, 90) / 90);
    return [c + r * Math.sin(az * DEG), c - r * Math.cos(az * DEG)];
  };
  g.strokeStyle = "rgba(255,255,255,0.9)";
  g.lineWidth = 2;
  g.beginPath();
  let pen = false;
  for (const [az, el, seen] of f.trail) {
    if (!seen) {
      pen = false;
      continue;
    }
    const [x, y] = at(az, el);
    if (pen) g.lineTo(x, y);
    else g.moveTo(x, y);
    pen = true;
  }
  g.stroke();
  const last = f.trail[f.trail.length - 1];
  if (last && last[2]) {
    const [x, y] = at(last[0], last[1]);
    const r = rocketOf(f.rocket);
    if (f.t < MOTORS[f.motor].burn) {
      g.fillStyle = "#ffb02e";
      g.beginPath();
      g.arc(x, y, 6, 0, 7);
      g.fill();
    }
    if (f.chute === "open") {
      g.strokeStyle = r.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y - 3, r.chute === 1 ? 4 : 8, Math.PI, 0);
      g.stroke();
    }
    g.fillStyle = r.color;
    g.beginPath();
    g.arc(x, y, 3, 0, 7);
    g.fill();
  }
  if (f.beacon !== null) {
    const [x, y] = at(f.beacon, 0);
    g.fillStyle = "#2f6fb0";
    g.beginPath();
    g.arc(x, y, 5, 0, 7);
    g.fill();
  }
}

// ---------- Drawing: photographs, the trace, the wreck ----------

function drawStill(canvas: HTMLCanvasElement, s: Still) {
  const size = canvas.width;
  const g = canvas.getContext("2d")!;
  const half = Math.max(14, s.z * 0.7);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#aebfc8";
  g.fillRect(0, 0, size, size);
  g.translate(size / 2, size / 2);
  g.rotate(s.t * 1.3);
  const k = size / (2 * half);
  g.scale(k, -k);
  g.translate(-s.x, -s.y);
  g.save();
  g.scale(1, -1);
  g.imageSmoothingEnabled = true;
  g.drawImage(terrain, -WORLD / 2, -WORLD / 2, WORLD, WORLD);
  g.restore();
  drawPlot(g);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = `rgba(205, 220, 230, ${Math.min(0.5, s.z / 9000)})`;
  g.fillRect(0, 0, size, size);
  const shade = g.createRadialGradient(size / 2, size / 2, size * 0.3, size / 2, size / 2, size * 0.75);
  shade.addColorStop(0, "rgba(0,0,0,0)");
  shade.addColorStop(1, "rgba(0,0,0,0.45)");
  g.fillStyle = shade;
  g.fillRect(0, 0, size, size);
}

function drawTrace(canvas: HTMLCanvasElement, f: Fl) {
  const g = canvas.getContext("2d")!;
  const w = canvas.width;
  const h = canvas.height;
  const end = f.samples[f.samples.length - 1][0];
  const top = Math.max(...f.samples.map((s) => s[3]), 10);
  const fast = Math.max(...f.samples.map((s) => s[4]), 10);
  const x = (t: number) => 44 + (t / end) * (w - 92);
  const y = (v: number, max: number) => h - 26 - (v / max) * (h - 44);
  g.clearRect(0, 0, w, h);
  g.font = "11px system-ui";
  g.strokeStyle = "#cfc5ab";
  g.beginPath();
  g.moveTo(44, 14);
  g.lineTo(44, h - 26);
  g.lineTo(w - 48, h - 26);
  g.lineTo(w - 48, 14);
  g.stroke();
  for (const [col, max, color] of [[3, top, "#2b2a26"], [4, fast, "#c7482b"]] as const) {
    g.strokeStyle = color;
    g.lineWidth = col === 3 ? 2 : 1.2;
    g.beginPath();
    f.samples.forEach((s, i) => (i ? g.lineTo(x(s[0]), y(s[col], max)) : g.moveTo(x(s[0]), y(s[col], max))));
    g.stroke();
  }
  g.fillStyle = "#2b2a26";
  g.textAlign = "right";
  g.fillText(meters(top), 40, 20);
  g.fillText("0", 40, h - 26);
  g.textAlign = "left";
  g.fillStyle = "#c7482b";
  g.fillText(`${Math.round(fast)} m/s`, w - 44, 20);
  g.fillStyle = "#2b2a26";
  g.textAlign = "center";
  g.fillText(`height (black) and speed (red) over ${Math.round(end)} seconds`, w / 2, h - 8);
}

function drawWreck(canvas: HTMLCanvasElement, r: Rocket, p: Parts) {
  const g = canvas.getContext("2d")!;
  const cx = 110;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.lineJoin = "round";
  g.lineWidth = 1.5;
  g.strokeStyle = "#2b2a26";
  const crushed = p.body === "crushed";
  const topY = crushed ? 110 : 30;
  // Nose and body.
  g.fillStyle = r.color;
  g.beginPath();
  if (crushed) {
    g.moveTo(cx - 20, 150);
    for (let i = 0; i <= 8; i++) g.lineTo(cx - 20 + i * 5, topY + (i % 2 ? 26 : 0) + ((i * 7) % 11));
    g.lineTo(cx + 20, 150);
  } else {
    g.moveTo(cx - 20, 110);
    g.quadraticCurveTo(cx - 16, 55, cx, topY);
    g.quadraticCurveTo(cx + 16, 55, cx + 20, 110);
  }
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = "#fffaf0";
  g.fillRect(cx - 20, crushed ? 150 : 110, 40, crushed ? 150 : 190);
  g.strokeRect(cx - 20, crushed ? 150 : 110, 40, crushed ? 150 : 190);
  g.fillStyle = r.color;
  g.fillRect(cx - 20, 205, 40, 14);
  // Scorching at the motor end grows with every flight.
  const burn = g.createLinearGradient(0, 300, 0, 240);
  burn.addColorStop(0, `rgba(30, 20, 10, ${Math.min(0.85, 0.25 + r.flights * 0.15)})`);
  burn.addColorStop(1, "rgba(30, 20, 10, 0)");
  g.fillStyle = burn;
  g.fillRect(cx - 20, 240, 40, 60);
  g.fillStyle = "#555";
  g.fillRect(cx - 9, 300, 18, 10);
  if (p.body === "cracked") {
    g.beginPath();
    g.moveTo(cx - 20, 168);
    for (let i = 1; i <= 8; i++) g.lineTo(cx - 20 + i * 5, 168 + (i % 2 ? -7 : 6));
    g.stroke();
  }
  // Fins.
  const span = r.fins ? 44 : 26;
  for (const side of [-1, 1]) {
    const gone = p.fins === "missing" && side === 1;
    g.beginPath();
    g.moveTo(cx + side * 20, 240);
    g.lineTo(cx + side * (20 + span), 300);
    g.lineTo(cx + side * (20 + span), 312);
    g.lineTo(cx + side * 20, 296);
    g.closePath();
    g.setLineDash(gone ? [4, 4] : []);
    g.fillStyle = gone ? "rgba(0,0,0,0)" : r.color;
    g.fill();
    g.stroke();
    g.setLineDash([]);
    if (p.fins === "cracked" && side === -1) {
      g.beginPath();
      g.moveTo(cx - 24, 262);
      g.lineTo(cx - 40, 280);
      g.lineTo(cx - 34, 286);
      g.lineTo(cx - 52, 304);
      g.stroke();
    }
  }
  // What it carried, where it sat.
  g.font = "11px system-ui";
  g.textAlign = "center";
  let slot = crushed ? 165 : 122;
  for (const k of CARGO_KEYS) {
    if (!r[k]) continue;
    const s = p[k];
    g.fillStyle = s === "ok" ? "#e8f1e0" : s === "soaked" ? "#bcd6ea" : s === "dead" ? "#ddd" : "#f0c4b8";
    g.fillRect(cx - 15, slot, 30, 20);
    g.strokeRect(cx - 15, slot, 30, 20);
    g.fillStyle = "#2b2a26";
    g.fillText(CARGO[k].name.split(" ").pop()!.slice(0, 3), cx, slot + 14);
    if (s === "smashed") {
      g.beginPath();
      g.moveTo(cx - 15, slot);
      g.lineTo(cx + 15, slot + 20);
      g.moveTo(cx + 15, slot);
      g.lineTo(cx - 15, slot + 20);
      g.stroke();
    }
    slot += 25;
  }
  // The parachute, beside it.
  const px = 232;
  g.textAlign = "center";
  if (p.chute === "packed") {
    g.fillStyle = "#e8dcc0";
    g.fillRect(px - 14, 150, 28, 40);
    g.strokeRect(px - 14, 150, 28, 40);
    g.fillStyle = "#2b2a26";
    g.fillText("still packed", px, 206);
  } else if (p.chute === "ok" || p.chute === "torn") {
    g.fillStyle = r.color;
    g.beginPath();
    g.arc(px, 150, r.chute === 1 ? 14 : r.chute === 2 ? 34 : 46, Math.PI, 0);
    g.closePath();
    g.fill();
    g.stroke();
    if (p.chute === "torn") {
      g.fillStyle = "#f6f1e3";
      g.beginPath();
      g.moveTo(px - 4, 150);
      g.lineTo(px - 12, 118);
      g.lineTo(px + 2, 128);
      g.lineTo(px + 14, 110);
      g.lineTo(px + 10, 150);
      g.fill();
    }
    g.beginPath();
    for (const dx of [-1, 0, 1]) {
      g.moveTo(px + dx * (r.chute === 1 ? 10 : 30), 150);
      g.lineTo(px, 200);
    }
    g.stroke();
    g.fillStyle = "#2b2a26";
    g.fillText(p.chute === "torn" ? "torn" : "whole", px, 216);
  }
}

// ---------- Panels ----------

function setHTML(el: HTMLElement, html: string) {
  if (el.dataset.html !== html) {
    el.dataset.html = html;
    el.innerHTML = html;
  }
}
const choice = (act: string, value: number | string, label: string, on: boolean, extra = "") =>
  `<button data-act="${act}" data-v="${value}" class="${on ? "on" : ""}">${label}${extra ? `<em>${extra}</em>` : ""}</button>`;
const condition = (r: Rocket, p: Parts) => {
  const bits: string[] = [];
  if (p.body !== "ok") bits.push(`body ${p.body}`);
  if (p.fins !== "ok") bits.push(p.fins === "missing" ? "a fin missing" : "fins cracked");
  if (r.chute && p.chute !== "ok") bits.push(p.chute === "packed" ? "parachute never came out" : `${CHUTES[r.chute].name.toLowerCase()} torn`);
  for (const k of CARGO_KEYS) if (r[k] && p[k] !== "ok") bits.push(`${CARGO[k].name.toLowerCase()} ${p[k]}`);
  return bits.length ? bits.join(", ") : "in good shape";
};

function panelHTML(): string {
  const d = state.draft;
  if (state.phase === "workshop") {
    const fit = state.rockets.filter((r) => r.where === "shelf");
    const cost = draftCost(d);
    return `
      <h2>Workshop</h2>
      <div class="row"><span>Start from</span><div>
        ${choice("base", "new", "A new kit", d.base === null, `$${KIT_COST}`)}
        ${fit.map((r) => choice("base", r.id, r.name, d.base === r.id, "refit")).join("")}
      </div></div>
      <div class="row"><span>Name</span><div><input type="text" id="name" maxlength="18" value="${d.name.replace(/"/g, "")}"></div></div>
      <div class="row"><span>Paint</span><div>
        ${COLORS.map((c) => `<button class="swatch ${d.color === c ? "on" : ""}" style="background:${c}" data-act="color" data-v="${c}"></button>`).join("")}
      </div></div>
      <div class="row"><span>Fins</span><div>${FINS.map((f, i) => choice("fins", i, f.name, d.fins === i, `$${f.cost}`)).join("")}</div></div>
      <div class="row"><span>Recovery</span><div>${CHUTES.map((c, i) => choice("chute", i, c.name, d.chute === i, c.cost ? `$${c.cost}` : "")).join("")}</div></div>
      <div class="row"><span>Carries</span><div>${CARGO_KEYS.map((k) => choice("cargo", k, CARGO[k].name, d[k], `$${CARGO[k].cost}`)).join("")}</div></div>
      <div class="row"><span>Nose weight</span><div>${[0, 100, 200].map((b) => choice("ballast", b, b ? `${b} g` : "None", d.ballast === b)).join("")}</div></div>
      <p class="dim">Weighs ${Math.round(dryMass(d) * 1000)} g without a motor. Parts still good from a refit cost nothing.</p>
      <button class="go" data-act="build" ${cost > state.money ? "disabled" : ""}>${d.base === null ? "Build" : "Refit"} it: $${cost}, ${duration(draftTime(d))}</button>
      <button class="wide" data-act="sleep">Call it a day</button>`;
  }
  if (state.phase === "pad") {
    const r = rocketOf(state.onPad);
    const t = state.tests;
    const testRow = (key: keyof State["tests"], label: string, show: boolean) =>
      !show ? "" : `<li>${t[key] ? `<b>${label}.</b> ${t[key]}` : `<button data-act="test" data-v="${key}">${label}</button> <span class="dim">45 min</span>`}</li>`;
    const m = MOTORS[state.motor];
    return `
      <h2><span class="dot" style="background:${r.color}"></span>${r.name} on the pad</h2>
      <p class="dim">${FINS[r.fins].name} fins, ${CHUTES[r.chute].name.toLowerCase()}, carrying ${CARGO_KEYS.filter((k) => r[k]).map((k) => CARGO[k].name.toLowerCase()).join(", ") || "nothing"}${r.ballast ? `, ${r.ballast} g in the nose` : ""}. ${r.flights ? `Flown ${r.flights} time${r.flights > 1 ? "s" : ""}.` : "Never flown."}</p>
      <div class="row"><span>Motor</span><div>${MOTORS.map((x, i) => choice("motor", i, x.name, state.motor === i, `$${x.cost}`)).join("")}</div></div>
      <h3>Ground tests</h3>
      <ul>
        ${testRow("swing", "Swing it on a string", true)}
        ${testRow("eject", "Fire the ejection charge", r.chute > 0)}
        ${testRow("fins", "Pull on the fins", true)}
        ${testRow("elec", "Switch everything on", CARGO_KEYS.some((k) => r[k]))}
      </ul>
      ${(Object.keys(t) as (keyof State["tests"])[]).filter((k) => !t[k]).length > 1 ? `<button class="wide" data-act="tests">Run all of them</button>` : ""}
      <h3>Launch rail</h3>
      <div class="row"><span>Lean toward</span><div><input type="range" id="rail-az" min="0" max="355" step="5" value="${state.rail.az}"></div></div>
      <div class="row"><span>Lean</span><div><input type="range" id="rail-tilt" min="0" max="15" step="1" value="${state.rail.tilt}"></div></div>
      <p id="rail-text"></p>
      <button class="go" data-act="launch" ${state.money < m.cost || dark() ? "disabled" : ""}>${dark() ? "Too dark to launch" : `Launch: $${m.cost} for the motor`}</button>
      <button class="wide" data-act="sleep">Wait for tomorrow</button>`;
  }
  if (state.phase === "flight") {
    return `<h2>${rocketOf(state.fl!.rocket).name} is flying</h2>
      <div class="row"><span>Watch at</span><div>${[1, 4, 16].map((w) => choice("warp", w, `${w}x`, state.warp === w)).join("")}</div></div>
      <p class="dim">The sky from the pad, north at the top, straight up in the middle.</p>`;
  }
  if (state.phase === "hunt" || state.phase === "report") {
    const h = state.hunt!;
    const f = state.fl!;
    const r = rocketOf(f.rocket);
    let pickText = `<p class="dim">Click the map to choose where to look.</p>`;
    if (h.target) {
      const d2 = Math.hypot(h.target[0] - h.me[0], h.target[1] - h.me[1]);
      const seen = knownAt(h.target[0], h.target[1]);
      pickText = `<p>${meters(d2)} away, ${seen ? KIND_NAMES[kindAt(h.target[0], h.target[1])] : "land you have not seen"}.</p>
        <button class="go" data-act="search" ${dark() ? "disabled" : ""}>Walk there and search: ${duration(d2 / WALK + 20)}</button>`;
    }
    return `
      <h2>Find ${r.name}</h2>
      <h3>What you have to go on</h3>
      <ul>${f.said.map((line) => `<li>${line}</li>`).join("")}
      ${f.beacon !== null ? `<li>The antenna last heard the beacon toward ${bearingText(f.beacon)}.</li>` : ""}
      ${!f.lastSeen && f.beacon === null ? "<li>Nobody saw where it went.</li>" : ""}</ul>
      ${h.note ? `<p>${h.note}</p>` : ""}
      ${dark() ? `<p class="bad">It is too dark to search.</p>` : pickText}
      <button class="wide" data-act="home">Go home, look again tomorrow</button>
      <button class="wide" data-act="giveup">Give ${r.name} up for lost</button>`;
  }
  return "";
}

function historyHTML() {
  const shelf = state.rockets.filter((r) => r.where !== "pad" && r.where !== "out");
  const status = (r: Rocket) =>
    r.where === "lost" ? `<span class="bad">never found</span>` : r.where === "scrap" ? `wreck, kept: ${condition(r, r.parts)}` : condition(r, r.parts);
  return `
    ${shelf.length ? `<h3>On the shelf</h3><ul>${shelf.map((r) => `<li><span class="dot" style="background:${r.color}"></span><b>${r.name}</b>, ${r.flights} flight${r.flights === 1 ? "" : "s"}: ${status(r)}</li>`).join("")}</ul>` : ""}
    ${state.flights.length ? `<h3>Flights</h3><ul>${state.flights.map((f, i) => {
      const top = f.altData ? `, ${meters(Math.max(...f.samples.map((q) => q[3])))} high` : "";
      const where = f.found ? `found ${meters(Math.hypot(f.land!.x, f.land!.y))} to the ${compass(bearing(f.land!.x, f.land!.y))}` : `<span class="bad">never found</span>`;
      return `<li><button data-act="open" data-v="${i}">${f.n}</button> <span class="dot" style="background:${f.snap.color}"></span><b>${f.snap.name}</b>, day ${f.day}${top}, ${where}${f.film && f.found ? ", film" : ""}</li>`;
    }).reverse().join("")}</ul>` : ""}
    ${state.firsts.length ? `<h3>Logbook</h3><ul>${state.firsts.map((line) => `<li>${line}</li>`).join("")}</ul>` : ""}
    ${state.wall.length ? `<h3>On the wall</h3><div class="wall">${state.wall.map((s, i) => `<figure><canvas width="150" height="150" data-wall="${i}"></canvas>${s.label}, ${meters(s.z)} up</figure>`).join("")}</div>` : ""}
    <button class="wide" data-act="new" style="margin-top:18px">${confirmNew ? "Really throw this game away?" : "Start over"}</button>`;
}

function reportHTML(f: Fl | Past) {
  const past = "snap" in f ? f : null;
  const r = past ? past.snap : rocketOf(f.rocket);
  const saw = `<h3>What was seen from the ground</h3><ul>${f.said.map((line) => `<li>${line}</li>`).join("")}</ul>`;
  if (past && !past.found) {
    return `<h1>Flight ${past.n}: ${r.name}, never found</h1>
      <p>Day ${past.day}, on a ${MOTORS[f.motor].name.toLowerCase()} motor.</p>${saw}
      <button class="go" data-act="close">Close</button>`;
  }
  const p = f.parts!;
  const { x, y, kind, speed } = f.land!;
  const top = f.samples.reduce((best, s) => (s[3] > best[3] ? s : best));
  const partLine = (label: string, value: string, bad: boolean) => `<li>${label}: <span class="${bad ? "bad" : "good"}">${value}</span></li>`;
  return `
    <h1>${past ? `Flight ${past.n}: ${r.name}` : `Found ${r.name}`}</h1>
    <p>${past ? `Day ${past.day}, on a ${MOTORS[f.motor].name.toLowerCase()} motor. Found ` : ""}${meters(Math.hypot(x, y))} from the pad toward ${bearingText(bearing(x, y))}, ${f.inTree ? "hanging from a tree by its parachute" : kind === WATER ? "floating at the edge of the lake" : `lying in ${KIND_NAMES[kind]}`}.</p>
    <div class="cols">
      <div>
        <canvas class="diagram" id="wreck" width="300" height="330"></canvas>
        ${saw}
      </div>
      <div>
        <h3>What is left of it</h3>
        <ul>
          ${partLine("Body", p.body === "ok" ? "whole" : p.body, p.body !== "ok")}
          ${partLine("Fins", p.fins === "ok" ? "all there" : p.fins === "missing" ? "one missing, torn off at the root" : "cracked", p.fins !== "ok")}
          ${r.chute ? partLine(CHUTES[r.chute].name, p.chute === "ok" ? "whole" : p.chute === "packed" ? "still packed inside the body" : "torn", p.chute !== "ok") : ""}
          ${CARGO_KEYS.filter((k) => r[k]).map((k) => partLine(CARGO[k].name, p[k] === "ok" ? "working" : p[k] === "dead" ? "dead, battery clip loose" : p[k], p[k] !== "ok")).join("")}
        </ul>
        <h3>What the altimeter recorded</h3>
        ${f.altData
          ? `<canvas class="trace" id="trace" width="520" height="190"></canvas>
             <p>Highest point ${meters(top[3])}, ${Math.round(top[0])} seconds after ignition. Fastest ${Math.round(Math.max(...f.samples.map((s) => s[4])))} m/s. Hit the ground at ${Math.round(speed)} m/s.</p>`
          : `<p class="dim">${r.alt ? "Nothing can be read from it." : "There was no altimeter on board, so nobody knows how high it went."}</p>`}
      </div>
    </div>
    <h3>The film</h3>
    ${f.film && f.stills.length
      ? `<div class="film">${f.stills.map((s, i) => `<figure><canvas width="220" height="220" data-still="${i}"></canvas>${Math.round(s.t)} s, ${meters(s.z)} up<br><button data-act="keep" data-v="${i}" ${state.wall.some((k) => k.t === s.t && k.label === s.label) ? "disabled" : ""}>Pin to the wall</button></figure>`).join("")}</div>
         <p class="dim">The land in these pictures is now on your map.</p>`
      : `<p class="dim">${r.cam ? "The camera gave up nothing." : "There was no camera on board."}</p>`}
    ${past ? `<button class="go" data-act="close">Close</button>` : `<button class="go" data-act="carry">Carry it home: ${duration(Math.hypot(x, y) / WALK)}</button>`}`;
}

let confirmNew = false;
let viewing: number | null = null; // a past flight whose report is open
function render() {
  const w = windAt(state.clock);
  setHTML($("head"), `<b>Day ${dayOf(state.clock)}, ${clockText(state.clock)}</b><span>$${Math.round(state.money)}</span><span>Wind ${w.speed.toFixed(0)} m/s from the ${compass(w.dir)}</span>`);
  setHTML($("panel"), panelHTML());
  sky.style.display = state.phase === "flight" ? "block" : "none";
  if (state.phase !== "flight") setHTML($("flight-text"), "");
  setHTML($("history"), state.phase === "flight" ? "" : historyHTML());
  for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas[data-wall]")) drawStill(c, state.wall[Number(c.dataset.wall)]);
  const report = $("report");
  const f = state.phase === "report" ? state.fl! : viewing !== null ? state.flights[viewing] : null;
  report.style.display = f ? "flex" : "none";
  if (f) {
    const body = $("report-body");
    const before = body.dataset.html;
    setHTML(body, reportHTML(f));
    const wreck = document.getElementById("wreck") as HTMLCanvasElement | null;
    if (before !== body.dataset.html && wreck) {
      report.scrollTop = 0;
      drawWreck(wreck, (f as Past).snap ?? rocketOf(f.rocket), f.parts!);
      if (f.altData) drawTrace($<HTMLCanvasElement>("trace"), f);
      for (const c of body.querySelectorAll<HTMLCanvasElement>("canvas[data-still]")) drawStill(c, f.stills[Number(c.dataset.still)]);
    }
  }
  const rail = document.getElementById("rail-text");
  if (rail) rail.textContent = state.rail.tilt ? `Leaning ${state.rail.tilt}° toward the ${compass(state.rail.az)}.` : "Standing straight up.";
  $("hint").textContent = state.phase === "hunt" ? "Click the map to choose where to look, and click the same spot again to go. Drag to move the map, scroll to zoom." : "Drag to move the map, scroll to zoom.";
  save();
}

// ---------- Input ----------

document.addEventListener("click", (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!button || (button as HTMLButtonElement).disabled) return;
  const act = button.dataset.act!;
  const v = button.dataset.v ?? "";
  const d = state.draft;
  if (act !== "new") confirmNew = false;
  if (act === "base") {
    if (v === "new") state.draft = freshDraft();
    else {
      const r = rocketOf(Number(v));
      state.draft = { base: r.id, name: r.name, color: r.color, fins: r.fins, chute: r.chute, cam: r.cam && r.parts.cam === "ok", alt: r.alt && r.parts.alt === "ok", bea: r.bea && r.parts.bea === "ok", ballast: r.ballast };
    }
  } else if (act === "color") d.color = v;
  else if (act === "fins") d.fins = Number(v);
  else if (act === "chute") d.chute = Number(v);
  else if (act === "cargo") d[v as CargoKey] = !d[v as CargoKey];
  else if (act === "ballast") d.ballast = Number(v);
  else if (act === "build") build();
  else if (act === "sleep") sleep();
  else if (act === "motor") {
    state.motor = Number(v);
    state.tests.swing = "";
  } else if (act === "test") test(v as keyof State["tests"]);
  else if (act === "launch") return launch();
  else if (act === "warp") state.warp = Number(v);
  else if (act === "search") search();
  else if (act === "home") goHome(false);
  else if (act === "giveup") goHome(true);
  else if (act === "keep") state.wall.push((viewing !== null ? state.flights[viewing] : state.fl!).stills[Number(v)]);
  else if (act === "open") viewing = Number(v);
  else if (act === "close") viewing = null;
  else if (act === "tests") {
    for (const b of document.querySelectorAll<HTMLElement>('[data-act="test"]')) test(b.dataset.v as keyof State["tests"]);
  }
  else if (act === "carry") carryHome();
  else if (act === "new") {
    if (confirmNew) {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
      return;
    }
    confirmNew = true;
  }
  render();
});
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "name") state.draft.name = el.value;
  if (el.id === "rail-az") state.rail.az = Number(el.value);
  if (el.id === "rail-tilt") state.rail.tilt = Number(el.value);
  if (el.id.startsWith("rail")) $("rail-text").textContent = state.rail.tilt ? `Leaning ${state.rail.tilt}° toward the ${compass(state.rail.az)}.` : "Standing straight up.";
  save();
});

let drag: { x: number; y: number; moved: number } | null = null;
map.addEventListener("pointerdown", (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  map.setPointerCapture(e.pointerId);
});
map.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 4) {
    view.cx = clamp(view.cx - dx / view.s, -WORLD / 2, WORLD / 2);
    view.cy = clamp(view.cy + dy / view.s, -WORLD / 2, WORLD / 2);
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
});
map.addEventListener("pointerup", (e) => {
  if (drag && drag.moved <= 4 && state.phase === "hunt" && state.hunt) {
    const x = view.cx + (e.clientX - 340 - W / 2) / view.s;
    const y = view.cy - (e.clientY - H / 2) / view.s;
    const t = state.hunt.target;
    if (t && Math.hypot(x - t[0], y - t[1]) * view.s < 16) search();
    else if (Math.abs(x) < WORLD / 2 && Math.abs(y) < WORLD / 2) state.hunt.target = [x, y];
    render();
  }
  drag = null;
});
map.addEventListener("wheel", (e) => {
  e.preventDefault();
  view.s = clamp(view.s * Math.exp(-e.deltaY * 0.0015), 0.04, 6);
}, { passive: false });
window.addEventListener("resize", resize);

// ---------- Main loop ----------

let lastFrame = performance.now();
let shownSaid = 0;
function frame(now: number) {
  const real = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const f = state.fl;
  if (state.phase === "flight" && f) {
    if (f.landed < 0) {
      const steps = Math.ceil((real * state.warp) / 0.01);
      for (let i = 0; i < steps && f.landed < 0; i++) stepFlight(f, 0.01);
    } else {
      f.landed += real;
      if (f.landed > 1.5) endFlight();
    }
    if (state.phase === "flight") {
      drawSky(f);
      const html = `<p><b>${Math.floor(f.t)} s</b>${f.beacon !== null ? `, beacon toward ${bearingText(f.beacon)}` : ""}</p><ul>${f.said.map((line) => `<li>${line}</li>`).join("")}</ul>${f.landed >= 0 && !f.visible ? "<p>It must be down by now.</p>" : ""}`;
      if (f.said.length !== shownSaid || Math.floor(f.t) !== Number($("flight-text").dataset.sec)) {
        shownSaid = f.said.length;
        $("flight-text").dataset.sec = String(Math.floor(f.t));
        setHTML($("flight-text"), html);
      }
    }
  }
  drawMap();
  requestAnimationFrame(frame);
}

// For driving the game from a script: the true landing place, which the player never gets.
(window as unknown as { rocketDebug: () => unknown }).rocketDebug = () => ({ fast: state.fl ? Math.max(0, ...state.fl.samples.map((s) => s[4])) : 0, view, W, H, phase: state.phase, parts: state.fl?.parts, said: state.fl?.said, land: state.fl?.land, t: state.fl?.t, top: state.fl ? Math.max(0, ...state.fl.samples.map((s) => s[3])) : 0 });

makeLand();
resize();
render();
requestAnimationFrame(frame);
