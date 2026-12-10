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
  { name: "Small", thrust: 28, burn: 1.5, mass: 0.06, cost: 12, needs: 0, keep: 10 },
  { name: "Medium", thrust: 85, burn: 2.4, mass: 0.25, cost: 35, needs: 100, keep: 20 },
  { name: "Large", thrust: 260, burn: 3.2, mass: 0.8, cost: 95, needs: 300, keep: 40 },
  { name: "Extra large", thrust: 130, burn: 13, mass: 1.4, cost: 220, needs: 1000, keep: 80 },
]; // thrust in newtons, burn in seconds, mass in kilograms; needs: the height in meters you must have measured before the club sells it to you
// The marks to reach: a height counts once an altimeter that measured it is back at the workshop.
const MARKS = [100, 300, 1000, 3000, 5000];
const BALLOON_NEEDS = 3000;
const BALLOON_COST = 8;
const BALLOON_RISE = 5; // meters per second
const BALLOON_BURST = 10000;
// Parts, like motors, are sold once a mark is reached: the height in meters each needs.
const CHUTE_NEEDS = [0, 0, 0, 100, 1000];
const CARGO_NEEDS: Record<string, number> = { alt: 0, bea: 300, cam: 1000 };
const BALLASTS = [[0, 0], [100, 0], [200, 300], [400, 1000]]; // grams, and the height that needs
/** What the club starts selling once a mark is reached. */
function unlocksAt(mark: number) {
  return [
    ...MOTORS.filter((m) => m.needs === mark).map((m) => ({ name: `${m.name} motor`, plain: `${m.name.toLowerCase()} motors`, detail: `${m.thrust} N, ${m.burn} s, $${m.cost}` })),
    ...CHUTES.filter((_, i) => CHUTE_NEEDS[i] === mark).map((c) => ({ name: c.name === "Two-stage" ? "Two-stage parachute" : c.name, plain: c.name === "Two-stage" ? "two-stage parachutes" : `${c.name.toLowerCase()}s`, detail: `$${c.cost}` })),
    ...CARGO_KEYS.filter((k) => CARGO_NEEDS[k] === mark).map((k) => ({ name: CARGO[k].name, plain: `${CARGO[k].name.toLowerCase()}s`, detail: `$${CARGO[k].cost}` })),
    ...BALLASTS.filter(([, n]) => n === mark).map(([g]) => ({ name: `${g} g nose weight`, plain: `${g} g nose weights`, detail: "free" })),
    ...(mark === 300 ? [{ name: `${LONG_WIRE} m launch wire`, plain: "long launch wires", detail: `$${LONG_WIRE_COST}` }] : []),
    ...(mark === BALLOON_NEEDS ? [{ name: "Weather balloon", plain: "weather balloons", detail: `$${BALLOON_COST}` }] : []),
  ];
}
const unlockedAt = (mark: number) => unlocksAt(mark).map((u) => u.plain);
const listText = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);
const MAIN_AT = 250;
// You launch from a controller on a wire run out from the pad, standing at least `keep` meters back for the motor.
const SHORT_WIRE = 30;
const LONG_WIRE = 120;
const LONG_WIRE_COST = 25;
const wireLength = () => state.wire ?? SHORT_WIRE; // meters above the ground at which a two-stage parachute opens its main
const FINS = [
  { name: "Small", mass: 0.03, cost: 5, limit: 450, drag: 1 },
  { name: "Large", mass: 0.06, cost: 10, limit: 260, drag: 1.35 },
]; // limit: the airspeed in m/s at which they tear off
const CHUTES = [
  { name: "None", mass: 0, cost: 0, cda: 0 },
  { name: "Streamer", mass: 0.015, cost: 3, cda: 0.04 },
  { name: "Small chute", mass: 0.05, cost: 10, cda: 0.35 },
  { name: "Large chute", mass: 0.09, cost: 18, cda: 0.9 },
  { name: "Two-stage", mass: 0.13, cost: 40, cda: 0.9 },
]; // cda: drag area in square meters once open. Two-stage: a small drogue at the top, the main chute low down.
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
/** A line on the map toward where a rocket was last seen or heard. */
type Clue = { kind: "seen" | "beacon"; x: number; y: number; az: number; label: string };
type Tests = { swing: string; eject: string; elec: string; fins: string };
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
  where: "shelf" | "carried" | "pad" | "air" | "ground";
  x: number; // where it lies, when on the ground
  y: number;
  known: boolean; // whether you know where it lies
  inTree: boolean;
  ready: boolean; // packed and fit to fly since its last flight
  motor: number;
  defects: { eject: boolean; fin: boolean; elec: CargoKey | null };
  tests: Tests;
  fl: Fl | null; // its flight in progress, or its last one until it is opened up at the workshop
  clues: Clue[];
  homing: number[] | null; // [x, y, bearing]: where you last heard its beacon while walking
  sunk?: boolean; // it went into the sea unseen: still looked for, never to be found
};
type Draft = Pick<Rocket, "name" | "color" | "fins" | "chute" | "cam" | "alt" | "bea" | "ballast" | "motor"> & { base: number | null };
type Speck = { x: number; y: number; color: string; big: boolean };
type Still = { x: number; y: number; z: number; t: number; label: string; specks?: Speck[]; known?: boolean }; // known: its height was measured
type Fl = {
  n: number;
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
  up?: number[]; // the wind high up: speed in m/s and the direction it blows from
  from?: number[]; // where the pad stood for this flight
  margin: number;
  chute: "none" | "packed" | "drogue" | "open" | "torn";
  finsLost: boolean;
  tumbling: boolean;
  apogee: boolean;
  defects: Rocket["defects"];
  samples: number[][]; // [t, x, y, z, speed]
  trail: number[][]; // [azimuth, elevation, seen], from wherever you stood
  visible: boolean;
  beacon: number | null; // bearing from the plot's antenna
  heard: (number | null)[]; // last bearing at each antenna
  said: string[];
  wait?: number; // seconds of countdown left before ignition
  land: { x: number; y: number; speed: number; kind: number } | null;
  pinned?: boolean; // its landing place is marked on the map
  parts: Parts | null;
  altData: boolean;
  film: boolean;
  inTree: boolean;
  stills: Still[];
};
/** A flight as it is kept afterwards: what was seen, and what was brought back if it was found. */
type Past = Fl & { snap: Rocket; day: number; found: boolean };
type State = {
  seed: number;
  money: number;
  clock: number; // minutes since midnight before day 1
  rockets: Rocket[];
  nextId: number;
  launches: number;
  you: { x: number; y: number; to: number[] | null; masts: number; flags: number; fetch?: number | null; path?: number[][] };
  masts: number[][]; // antennas: the one on the plot first, then any you have set up
  flags: { x: number; y: number; label: string }[];
  rail: { az: number; tilt: number };
  warp: number;
  reveals: number[][]; // circles uncovered in games from before the land had height
  know?: string; // how well each cell of the land is known, packed
  pins: { x: number; y: number; color: string; name: string }[];
  wall: Still[];
  wire?: number; // meters of launch wire you own
  coast?: boolean | number; // which shape of the coast this game was played on
  balloon?: { clock: number; x: number; y: number; air: Air } | null; // the last weather balloon let go
  last?: Partial<Draft>; // the last rocket built, which the next kit copies
  fresh?: string[]; // parts unlocked and not yet looked at, as the buttons that choose them
  pad?: number[] | null; // where the launch pad stands; null while you carry it; [0, 0] if never moved
  flights: Past[];
  firsts: string[];
  notes: string[];
  best: number;
  draft: Draft;
};

const SAVE_KEY = "rocket-field-2";
const HUT = [-26.5, 6];
const freshDraft = (): Draft => ({
  base: null, name: pick(NAMES), color: pick(COLORS), fins: 1, chute: 2, cam: false, alt: true, bea: false, ballast: 0, motor: 0,
});
const blankRocket = () => ({
  x: 0, y: 0, known: false, inTree: false, ready: false, motor: 0,
  defects: { eject: false, fin: false, elec: null }, tests: { swing: "", eject: "", elec: "", fins: "" },
  fl: null, clues: [], homing: null,
});
function freshState(): State {
  return {
    seed: Math.floor(Math.random() * 1e9),
    money: 700,
    clock: 8 * 60,
    rockets: [],
    nextId: 1,
    launches: 0,
    you: { x: -24, y: 0, to: null, masts: 0, flags: 0 },
    masts: [[-14, 16]],
    flags: [],
    rail: { az: 0, tilt: 0 },
    warp: 1,
    reveals: [],
    pins: [],
    wall: [],
    flights: [],
    firsts: [],
    notes: [],
    best: 0,
    draft: freshDraft(),
    coast: 2,
  };
}
/** Carries a game from the first version of this prototype into the world version. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function migrate(old: any): State {
  const s = freshState();
  for (const k of ["seed", "money", "clock", "nextId", "launches", "reveals", "pins", "wall", "firsts", "best"] as const) {
    if (old[k] !== undefined) (s as Record<string, unknown>)[k] = old[k];
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const flights: any[] = old.flights ?? [];
  s.flights = flights.map((f) => ({ ...f, n: f.n ?? 0, heard: [], snap: { ...f.snap, ...blankRocket(), where: "shelf" } }));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  s.rockets = (old.rockets ?? []).flatMap((r: any) => {
    const base = { ...r, ...blankRocket() };
    if (r.where !== "lost") return [{ ...base, where: "shelf" }];
    // A rocket given up for lost is still lying where it came down.
    const last = flights.find((f) => !f.found && f.rocket === r.id && f.land);
    return last ? [{ ...base, where: "ground", x: last.land.x, y: last.land.y, parts: last.parts ?? r.parts, inTree: !!last.inTree }] : [];
  });
  return s;
}
let state: State = freshState();
try {
  const fresh = new URLSearchParams(location.search).has("new");
  const saved = localStorage.getItem(SAVE_KEY);
  const old = localStorage.getItem("rocket-field-1");
  if (saved && !fresh) state = { ...state, ...(JSON.parse(saved) as State) };
  else if (old && !fresh) state = migrate(JSON.parse(old));
} catch {
  // A broken save starts a new game.
}
if (state.draft.motor === undefined) state.draft.motor = 0;
if (state.coast !== 2) {
  // The plot has moved to the coast: the land is new, and what lay out on it was brought home.
  state.coast = 2;
  state.balloon = null;
  state.know = undefined;
  state.reveals = [];
  state.pins = [];
  state.flags = [];
  state.masts = state.masts.slice(0, 1);
  state.pad = [0, 0];
  state.you = { ...state.you, x: -24, y: 0, to: null };
  for (const r of state.rockets) {
    if (r.where === "ground" || r.where === "air" || r.where === "carried") {
      r.where = "shelf";
      r.clues = [];
      r.homing = null;
    }
  }
}
const save = () => {
  if (knowStale) {
    state.know = packKnow();
    knowStale = false;
  }
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
};
const rocketOf = (id: number | null) => state.rockets.find((r) => r.id === id)!;
const toasts: { text: string; at: number }[] = [];
function say(text: string) {
  state.notes.unshift(`${clockText(state.clock)} ${text}`);
  state.notes.length = Math.min(state.notes.length, 6);
  toasts.push({ text, at: performance.now() });
  record("say", { text });
}

// ---------- Telemetry (development only) ----------
// While the lead plays on the dev server, what they do and how it turns out is written to
// telemetry/rocket-<session>.jsonl by the server (see vite.config.ts), for agents to read afterwards.
// Nothing is recorded in a built game or in a browser driven by a script.
const TRACKING = import.meta.env.DEV && !navigator.webdriver;
const SESSION = "rocket-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const outbox: object[] = [];
function record(type: string, data: object = {}) {
  if (!TRACKING) return;
  outbox.push({
    type, real: Math.round(performance.now() / 1000), clock: Math.round(state.clock), day: dayOf(state.clock),
    time: clockText(state.clock), money: Math.round(state.money), at: [Math.round(state.you.x), Math.round(state.you.y)], ...data,
  });
}
if (TRACKING) {
  const send = () => {
    if (outbox.length === 0) return;
    const body = JSON.stringify({ session: SESSION, events: outbox.splice(0) });
    fetch("/telemetry", { method: "POST", body, keepalive: true }).catch(() => {});
  };
  setInterval(send, 5000);
  addEventListener("pagehide", send);
}
const r1 = (x: number) => Math.round(x * 10) / 10;
const specOf = (r: Pick<Rocket, "name" | "fins" | "chute" | "cam" | "alt" | "bea" | "ballast">) => ({
  name: r.name, fins: FINS[r.fins].name, chute: CHUTES[r.chute].name, ballast: r.ballast,
  cargo: CARGO_KEYS.filter((k) => r[k]),
});

// ---------- Time, money, wind ----------

const dayOf = (clock: number) => Math.floor(clock / 1440) + 1;
const hourOf = (clock: number) => (clock % 1440) / 60;
const clockText = (clock: number) =>
  `${String(Math.floor(hourOf(clock))).padStart(2, "0")}:${String(Math.floor(clock % 60)).padStart(2, "0")}`;
const duration = (mins: number) =>
  mins < 60 ? `${Math.round(mins)} min` : `${Math.floor(mins / 60)} h ${String(Math.round(mins % 60)).padStart(2, "0")}`;
const dark = () => hourOf(state.clock) >= 20 || hourOf(state.clock) < 6;


function advance(mins: number) {
  const before = state.clock;
  state.clock += mins;
  if (TRACKING && Math.floor(state.clock / 60) > Math.floor(before / 60)) {
    let seen = 0;
    let well = 0;
    for (let k = 0; k < know.length; k++) {
      if (know[k]) seen++;
      if (know[k] >= 4) well++;
    }
    const where: Record<string, number> = {};
    for (const r of state.rockets) where[r.where] = (where[r.where] ?? 0) + 1;
    record("hour", { best: Math.round(state.best), rockets: where, knownPct: r1((100 * seen) / know.length), wellKnownPct: r1((100 * well) / know.length), warp: state.warp });
  }
  if (Math.floor(state.clock / (7 * 1440)) > Math.floor(before / (7 * 1440))) {
    state.money += 60;
    say("The club's dues came in: $60.");
  }
  // Some nights it rains, at three in the morning, on whatever was left lying out.
  if (Math.floor((state.clock - 180) / 1440) > Math.floor((before - 180) / 1440) && Math.random() < 0.3) {
    say("It rained in the night.");
    for (const r of state.rockets) {
      if (r.where !== "ground") continue;
      for (const k of CARGO_KEYS) if (r.parts[k] === "ok") r.parts[k] = "soaked";
      if (r.fl) {
        r.fl.parts = r.parts;
        r.fl.altData = false;
        r.fl.film = false;
      }
    }
  }
}

/** Wind at the ground: speed in m/s, the compass direction it blows from, and how it turns with height. */
function windAt(clock: number) {
  const day = Math.floor(clock / 1440);
  const r = mulberry(state.seed * 7 + day * 131);
  const base = 1 + r() * 7;
  const dir = r() * 360;
  const veer = (r() - 0.5) * 70; // degrees per kilometer of height
  const h = clock / 60;
  // High up the wind has a mind of its own: often stronger, from another quarter, and calm at the ground says little about it.
  const upBase = 4 + r() * r() * 30;
  const upDir = r() * 360;
  return {
    speed: Math.max(0.3, base * (0.8 + 0.3 * Math.sin(h * 1.3 + day) + 0.12 * Math.sin(h * 3.1))),
    dir: (dir + 25 * Math.sin(h * 0.7 + day * 2) + 360) % 360,
    veer,
    upSpeed: Math.max(1, upBase * (0.85 + 0.2 * Math.sin(h * 0.5 + day * 3))),
    upDir: (upDir + 15 * Math.sin(h * 0.4 + day) + 360) % 360,
  };
}
const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];
const compass = (az: number) => COMPASS[Math.round((((az % 360) + 360) % 360) / 45) % 8];
const bearing = (x: number, y: number) => ((Math.atan2(x, y) / DEG) + 360) % 360;
const bearingText = (az: number) => `${Math.round(az)}° (${compass(az)})`;
const meters = (m: number) => (m >= 10000 ? `${Math.floor(m / 1000)} km` : m >= 1000 ? `${(Math.floor(m / 100) / 10).toFixed(1)} km` : `${Math.round(m)} m`);

// ---------- The land ----------

const WORLD = 16000; // meters across
const N = 640;
const CELL = WORLD / N;
const WATER = 0;
const MEADOW = 1;
const FOREST = 2;
const ROCK = 3;
const KIND_NAMES = ["water", "open meadow", "forest", "rocky ground"];
const SEARCH_RADIUS = [120, 230, 85, 170]; // how far around you a rocket is found, by ground cover
const kinds = new Uint8Array(N * N);
const terrain = document.createElement("canvas"); // the true land
// The land you know, on blank paper. Only layers[1] is used.
const layers = [0, 1, 2, 3, 4, 5].map(() => document.createElement("canvas"));
const BLUR = [0, 5, 3, 2, 1, 0]; // cells
const FADE_FROM = 1000; // meters from you where the land starts to pale
const FADE_TO = 4500;
const FADE = 0.5; // how far toward the paper it goes
for (const c of [terrain, ...layers]) c.width = c.height = N;
let shownStale = true;
let dirty = [0, 0, N - 1, N - 1]; // the part of the map picture that is out of date: columns and rows, first and last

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
const elev = new Float32Array(N * N); // meters above the sea
const sea = new Uint8Array(N * N); // open sea, too deep to wade
const COAST = 2000; // meters from the plot to the shore, give or take its bays
// How well you know each cell of the land, from 0 not at all and 1 a far glimpse up to 5 well.
const know = new Uint8Array(N * N);
// Ground you have looked toward and not seen, because something stood in the way of land you did see beyond it.
const hid = new Uint8Array(N * N);
const hiddenLayer = document.createElement("canvas");
hiddenLayer.width = hiddenLayer.height = N;
const HIDDEN = [213, 206, 188];
let knowStale = true; // the saved copy of `know` is out of date
const LEVELS: Uint8ClampedArray[] = []; // the land's picture at each level of knowing
const PAPER = [233, 225, 204];
const TREES = 12; // meters of canopy over forest ground

/**
 * Blurs a grid of numbers: each cell becomes the average of those within `radius` cells.
 * Only the cells in the box given are worked out; the rest of the result is not to be used.
 */
function soften(grid: Float32Array, radius: number, i0 = 0, j0 = 0, i1 = N - 1, j1 = N - 1) {
  if (!radius) return grid;
  const w = 2 * radius + 1;
  const mid = new Float32Array(N * N);
  const out = new Float32Array(N * N);
  const top = Math.max(0, j0 - radius);
  const bottom = Math.min(N - 1, j1 + radius);
  for (let j = top; j <= bottom; j++) {
    const row = j * N;
    let sum = 0;
    for (let o = i0 - radius; o <= i0 + radius; o++) sum += grid[row + (o < 0 ? 0 : o >= N ? N - 1 : o)];
    for (let i = i0; i <= i1; i++) {
      mid[row + i] = sum / w;
      const add = i + radius + 1;
      const drop = i - radius;
      sum += grid[row + (add >= N ? N - 1 : add)] - grid[row + (drop < 0 ? 0 : drop)];
    }
  }
  for (let i = i0; i <= i1; i++) {
    let sum = 0;
    for (let o = j0 - radius; o <= j0 + radius; o++) sum += mid[(o < 0 ? 0 : o >= N ? N - 1 : o) * N + i];
    for (let j = j0; j <= j1; j++) {
      out[j * N + i] = sum / w;
      const add = j + radius + 1;
      const drop = j - radius;
      sum += mid[(add >= N ? N - 1 : add) * N + i] - mid[(drop < 0 ? 0 : drop) * N + i];
    }
  }
  return out;
}

function makeLand() {
  const rnd = mulberry(state.seed + 3);
  const rough = makeNoise(state.seed);
  const wood = makeNoise(state.seed + 99);
  const fbm = (n: (x: number, y: number) => number, x: number, y: number) =>
    (n(x, y) * 8 + n(x * 2 + 17, y * 2 + 31) * 4 + n(x * 4 + 5, y * 4 + 3) * 1.2 + n(x * 8 + 9, y * 8 + 1) * 0.3) / 13.5;

  // The land is shaped by water. One river runs the length of it, past the plot and out to the
  // sea; streams join it from both sides, and smaller ones join those. The ground rises away
  // from each of them, so that ridges stand wherever two valleys meet.
  // Each reach: from x, y to x, y, the water's height at each end, then how the valley side rises:
  // the width of the flat floor, how high the side goes, and over what distance.
  const reaches: number[][] = [];
  const wet: number[][] = []; // reaches drawn as water: ends and half width
  const theta = rnd() * 2 * Math.PI;
  const ux = Math.cos(theta);
  const uy = Math.sin(theta);
  const p1 = rnd() * 7;
  const p2 = rnd() * 7;
  const mainAt = (t: number) => {
    const off = 700 + (Math.sin(t / 1700 + p1) * 750 + Math.sin(t / 800 + p2) * 300) * clamp((Math.abs(t) - 500) / 2500, 0, 1);
    return [ux * t - uy * off, uy * t + ux * off, Math.max(0, (t + COAST) * 0.011)];
  };
  const stream = (x: number, y: number, base: number, length: number, h: number, grade: number, depth: number) => {
    let wander = 0;
    for (let gone = 0; gone < length; gone += 300) {
      wander = clamp(wander + (rnd() - 0.5) * 0.8, -0.9, 0.9);
      const nx = x + Math.cos(base + wander) * 300;
      const ny = y + Math.sin(base + wander) * 300;
      if (Math.hypot(nx, ny) < 450 || Math.abs(nx) > WORLD / 2 + 300 || Math.abs(ny) > WORLD / 2 + 300) break;
      const nh = h + 300 * grade;
      reaches.push(depth === 1 ? [x, y, nx, ny, h, nh, 25, 800, 4500] : [x, y, nx, ny, h, nh, 10, 700, 3200]);
      if (depth === 1) wet.push([x, y, nx, ny, 0]);
      [x, y, h] = [nx, ny, nh];
      if (depth < 3 && gone > 500 && rnd() < (depth === 1 ? 0.4 : 0.25)) {
        stream(x, y, base + wander + (rnd() < 0.5 ? 1 : -1) * (0.8 + rnd() * 0.5), length * 0.5, h, grade * 1.6, depth + 1);
      }
    }
  };
  let side = rnd() < 0.5 ? 1 : -1;
  let next = -COAST + 500 + rnd() * 800;
  for (let t = -COAST - 1500; t < 8600; t += 300) {
    const [ax, ay, ha] = mainAt(t);
    const [bx, by, hb] = mainAt(t + 300);
    reaches.push([ax, ay, bx, by, ha, hb, 140, 700, 4500]);
    wet.push([ax, ay, bx, by, 14]);
    if (t >= next) {
      next = t + 1100 + rnd() * 900;
      side = -side;
      stream(bx, by, Math.atan2(by - ay, bx - ax) + side * (1 + rnd() * 0.4), 3500 + rnd() * 3500, hb, 0.025, 1);
    }
  }
  const shore = (x: number, y: number) => {
    // Meters inland from the shore, below zero out at sea. The coast runs across the river's way, with gentle bays.
    const along = x * ux + y * uy;
    const across = -x * uy + y * ux;
    return along + COAST + (fbm(rough, across / 2600 + 11, 3.7) - 0.5) * 900 + (fbm(rough, across / 700 + 5, 8.1) - 0.5) * 160;
  };
  // Heights are worked out on a coarser grid, then filled in.
  const M = N / 4;
  const half = new Float32Array(M * M);
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) {
      const x = -WORLD / 2 + (i + 0.5) * CELL * 4;
      const y = WORLD / 2 - (j + 0.5) * CELL * 4;
      // A flat strip along the sea, and the hills rising behind it.
      const d = Math.max(0, shore(x, y));
      const foot = d - 2300 - 2000 * fbm(wood, x / 3000 + 3, y / 3000 + 3); // where the hills begin, nearer in some places than others
      let low = 3 + 22 * (1 - Math.exp(-d / 1500)) + 620 * (1 - Math.exp(-Math.max(0, foot) / 3500)) * clamp(foot / 1500, 0, 1);
      for (const [ax, ay, bx, by, ha, hb, floor, rise, run] of reaches) {
        if (ha >= low) continue;
        const t = clamp(((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / 90000, 0, 1);
        const d = Math.hypot(x - ax - (bx - ax) * t, y - ay - (by - ay) * t);
        const h = ha + (hb - ha) * t + rise * (1 - Math.exp(-Math.max(0, d - floor) / run));
        if (h < low) low = h;
      }
      half[j * M + i] = low;
    }
  }
  const smooth = new Float32Array(N * N);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const fi = clamp((i - 1.5) / 4, 0, M - 1.001);
      const fj = clamp((j - 1.5) / 4, 0, M - 1.001);
      const i0 = Math.floor(fi);
      const j0 = Math.floor(fj);
      const ti = fi - i0;
      const tj = fj - j0;
      smooth[j * N + i] =
        (half[j0 * M + i0] * (1 - ti) + half[j0 * M + i0 + 1] * ti) * (1 - tj) + (half[(j0 + 1) * M + i0] * (1 - ti) + half[(j0 + 1) * M + i0 + 1] * ti) * tj;
    }
  }
  const rounded = soften(soften(smooth, 3), 3);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = -WORLD / 2 + (i + 0.5) * CELL;
      const y = WORLD / 2 - (j + 0.5) * CELL;
      const k = j * N + i;
      // A little unevenness, least on the valley floors.
      const bumps = (fbm(rough, x / 1500 + 40, y / 1500 + 40) - 0.5) * 110 * clamp(rounded[k] / 120, 0, 1);
      const d = shore(x, y);
      elev[k] = d < 0 ? 0 : Math.max(1, rounded[k] + bumps);
      sea[k] = d < -60 ? 1 : 0;
    }
  }
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = -WORLD / 2 + (i + 0.5) * CELL;
      const y = WORLD / 2 - (j + 0.5) * CELL;
      const k = j * N + i;
      const steep = Math.hypot(elev[j * N + Math.min(N - 1, i + 1)] - elev[j * N + Math.max(0, i - 1)], elev[Math.min(N - 1, j + 1) * N + i] - elev[Math.max(0, j - 1) * N + i]) / (2 * CELL);
      // Few trees grow in the salt wind near the shore.
      const trees = fbm(wood, x / 1500 + 7, y / 1500 + 7) + clamp((steep - 0.1) * 3, -0.25, 0.2) - 0.3 * clamp(1 - shore(x, y) / 3200, 0, 1);
      // Meadow on the flat valley floors, woods on the slopes, bare rock on the heights.
      kinds[k] =
        elev[k] === 0 ? WATER
        : elev[k] > 470 + (fbm(rough, x / 900, y / 900) - 0.5) * 160 || steep > 0.4 ? ROCK
        : trees > 0.52 && Math.hypot(x, y) > 260 ? FOREST
        : MEADOW;
    }
  }
  for (const [ax, ay, bx, by, width] of wet) {
    for (let t = 0; t <= 1; t += 1 / 30) {
      for (const off of width ? [-width, 0, width] : [0]) {
        const len = Math.hypot(bx - ax, by - ay);
        const k = cellOf(ax + (bx - ax) * t - ((by - ay) / len) * off, ay + (by - ay) * t + ((bx - ax) / len) * off);
        kinds[k] = WATER;
      }
    }
  }
  // The land as a map: lit from the northwest, and a little paler with height.
  const BASE = [[58, 110, 140], [140, 168, 96], [62, 104, 62], [150, 144, 128]];
  const speck = mulberry(state.seed + 5);
  const sharp = new Uint8ClampedArray(N * N * 4);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const kind = kinds[k];
      const lit = elev[k] * 2 - elev[j * N + Math.max(0, i - 2)] - elev[Math.max(0, j - 2) * N + i];
      shadeCell[k] = kind === WATER ? 0 : clamp(lit * 3, -70, 70) + elev[k] / 14;
      const shade = kind === WATER ? 0 : clamp(lit * 3, -70, 70) + elev[k] / 14 + (speck() - 0.5) * (kind === FOREST ? 26 : 10);
      for (let c = 0; c < 3; c++) sharp[k * 4 + c] = clamp(BASE[kind][c] + shade, 0, 255);
      sharp[k * 4 + 3] = 255;
    }
  }
  {
    // For land known roughly: each piece of ground takes the commonest cover around it, and the hills only their broad shape.
    const plain = new Uint8Array(N * N);
    const count = [0, 0, 0, 0];
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const k = j * N + i;
        if (kinds[k] === WATER) continue;
        count[1] = count[2] = count[3] = 0;
        for (let b = Math.max(0, j - 2); b <= Math.min(N - 1, j + 2); b++) {
          for (let a = Math.max(0, i - 2); a <= Math.min(N - 1, i + 2); a++) count[kinds[b * N + a]]++;
        }
        plain[k] = count[2] >= count[1] && count[2] >= count[3] ? FOREST : count[1] >= count[3] ? MEADOW : ROCK;
      }
    }
    newLandTiles(plain, soften(soften(shadeCell, 3), 3));
  }
  // Land known less well is the same picture, out of focus.
  const channels = [0, 1, 2].map((c) => Float32Array.from({ length: N * N }, (_, k) => sharp[k * 4 + c]));
  BLUR.forEach((radius, level) => {
    const rgb = channels.map((ch) => soften(soften(ch, radius), radius));
    const out = new Uint8ClampedArray(N * N * 4);
    for (let k = 0; k < N * N; k++) for (let c = 0; c < 3; c++) out[k * 4 + c] = rgb[c][k];
    for (let k = 0; k < N * N; k++) out[k * 4 + 3] = 255;
    LEVELS[level] = out;
  });
  const g = terrain.getContext("2d")!;
  const image = g.createImageData(N, N);
  image.data.set(LEVELS[5]);
  g.putImageData(image, 0, 0);

  know.fill(0);
  hid.fill(0);
  if (state.know) {
    let k = 0;
    for (const run of state.know.split(".")) {
      const n = parseInt(run.slice(1), 36);
      if (run[0] === "9") hid.fill(1, k, k + n);
      else know.fill(Number(run[0]), k, k + n);
      k += n;
    }
  } else {
    // A game from before the land had height: what was uncovered then is known well.
    for (const [x, y, r] of [...state.reveals, [0, 0, 250]]) {
      for (let j = Math.max(0, Math.floor((WORLD / 2 - y - r) / CELL)); j <= Math.min(N - 1, (WORLD / 2 - y + r) / CELL); j++) {
        for (let i = Math.max(0, Math.floor((x - r + WORLD / 2) / CELL)); i <= Math.min(N - 1, (x + r + WORLD / 2) / CELL); i++) {
          if (Math.hypot(-WORLD / 2 + (i + 0.5) * CELL - x, WORLD / 2 - (j + 0.5) * CELL - y) < r) know[j * N + i] = 5;
        }
      }
    }
  }
  shownStale = knowStale = true;
  dirty = [0, 0, N - 1, N - 1];
}
const cellOf = (x: number, y: number) =>
  clamp(Math.floor((WORLD / 2 - y) / CELL), 0, N - 1) * N + clamp(Math.floor((x + WORLD / 2) / CELL), 0, N - 1);
const kindAt = (x: number, y: number) => kinds[cellOf(x, y)];
const elevAt = (x: number, y: number) => elev[cellOf(x, y)];
const padSpot = (): number[] | null => (state.pad === undefined ? [0, 0] : state.pad);
const padElev = () => elevAt(...((padSpot() ?? [0, 0]) as [number, number]));
/** The height of the ground the flight left from; its heights are counted from there. */
const fromElev = (f: Fl) => elevAt(...((f.from ?? [0, 0]) as [number, number]));
/** How far, in meters, and toward which bearing a point lies from where the flight left. */
const fromLaunch = (f: Fl, x: number, y: number) => [x - (f.from?.[0] ?? 0), y - (f.from?.[1] ?? 0)] as const;
/** Packs what you know of the land into a short string for the saved game. */
function packKnow() {
  const runs: string[] = [];
  let start = 0;
  const mark = (k: number) => know[k] || (hid[k] ? 9 : 0); // 9 stands for hidden ground
  for (let k = 1; k <= know.length; k++) {
    if (k === know.length || mark(k) !== mark(start)) {
      runs.push(mark(start) + (k - start).toString(36));
      start = k;
    }
  }
  return runs.join(".");
}

/**
 * Adds to the map what can be seen from a point `eye` meters above the sea, out to `reach`.
 * Land is seen if nothing nearer along the way stands higher against the eye. The farther off
 * it is, the less well it is known. Eyes look out across the land, so flat ground far away
 * tells little and ground looked down on from a height tells more. A camera looks down.
 */
function see(ox: number, oy: number, eye: number, camera: boolean, reach: number, from = 0, to = 1440) {
  const RAYS = 1440;
  let news = 0; // how far out anything new was seen
  for (let a = from; a < to; a++) {
    const dx = Math.sin((a / RAYS) * 2 * Math.PI);
    const dy = Math.cos((a / RAYS) * 2 * Math.PI);
    let top = -Infinity;
    let before = elevAt(ox, oy);
    let step = 10;
    const passed: number[] = []; // cells along this line that could not be seen
    for (let d = 10; d < reach; d += d < 400 ? 12 : 20) {
      const x = ox + dx * d;
      const y = oy + dy * d;
      if (Math.abs(x) >= WORLD / 2 || Math.abs(y) >= WORLD / 2) break;
      const k = cellOf(x, y);
      const surface = elev[k] + (kinds[k] === FOREST ? TREES : 0);
      const slope = (surface - eye) / d;
      // How squarely the ground faces you: a slope rising toward you shows itself, flat ground far off barely does.
      const facing = (surface - before) / step - slope;
      before = surface;
      step = d < 400 ? 12 : 20;
      if (slope >= top - 0.002 || d < 70) {
        const q = camera ? Math.hypot(d, eye - surface) * 0.5 : d / clamp(0.35 + facing * 5, 0.35, 2);
        const level = d < 70 || q < 250 ? 5 : q < 600 ? 4 : q < 1300 ? 3 : q < 2800 ? 2 : q < 4500 || kinds[k] === WATER ? 1 : 0;
        // Whatever was passed over on the way to this is ground you know is there, hidden.
        if (!level) passed.push(k);
        for (const h of passed) {
          for (const c of d > 900 ? [h, h - 1, h + 1, h - N, h + N] : [h]) {
            if (c >= 0 && c < know.length && !know[c] && !hid[c]) {
              hid[c] = 1;
              news = Math.max(news, d);
            }
          }
        }
        passed.length = 0;
        if (level > know[k]) {
          know[k] = level;
          news = Math.max(news, d);
        }
        // Far off the rays spread apart; what lies between them is seen as well.
        if (d > 900 && level) {
          for (const side of [k - 1, k + 1, k - N, k + N]) {
            if (side >= 0 && side < know.length && know[side] < level) {
              know[side] = level;
              news = Math.max(news, d);
            }
          }
        }
      } else passed.push(k);
      if (d >= 70 && slope > top) top = slope;
    }
  }
  if (news) {
    shownStale = knowStale = true;
    const ci = (ox + WORLD / 2) / CELL;
    const cj = (WORLD / 2 - oy) / CELL;
    const r = news / CELL + 2;
    dirty = [Math.min(dirty[0], Math.floor(ci - r)), Math.min(dirty[1], Math.floor(cj - r)), Math.max(dirty[2], Math.ceil(ci + r)), Math.max(dirty[3], Math.ceil(cj + r))];
  }
}
/** Whether a straight line between two points clears the land and the trees. Heights are above the sea. */
function clear(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 25);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const k = cellOf(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    if (elev[k] + (kinds[k] === FOREST ? TREES : 0) > z0 + (z1 - z0) * t) return false;
  }
  return true;
}
/** Takes in the view from where you stand. Among trees, or in the dark, that is not far. */
const perf = { see: 0, shown: 0, relief: 0, land: 0, worst: { see: 0, shown: 0, relief: 0, land: 0 } };
// Taking in the view is spread over a few frames, so that walking does not stutter.
let looking: { x: number; y: number; eye: number; reach: number; next: number } | null = null;
function lookAround() {
  const { x, y } = state.you;
  looking = { x, y, eye: elevAt(x, y) + 1.7, reach: dark() ? 300 : kindAt(x, y) === FOREST ? 160 : 6000, next: 0 };
}
function keepLooking() {
  if (!looking) return;
  const t0 = performance.now();
  const { x, y, eye, reach, next } = looking;
  const to = Math.min(1440, next + 360);
  see(x, y, eye, false, reach, next, to);
  looking.next = to;
  if (to >= 1440) looking = null;
  perf.see = performance.now() - t0;
}

// Land from a film just developed goes onto the map picture by picture, once the report is closed.
let fresh: number[][] = []; // [x, y, height above the sea, reach] for each picture
let unveiling = false;
let unveilAt = 0;
const flashes: number[][] = []; // [x, y, radius, time]
let viewGoal: { cx: number; cy: number; s: number } | null = null;
function unveil() {
  if (!fresh.length) return;
  unveiling = true;
  unveilAt = performance.now() + 450;
  // Step back far enough to see all of it, as far as the map goes.
  const far = Math.max(...fresh.map(([x, y, , r]) => Math.max(Math.abs(x - state.you.x), Math.abs(y - state.you.y)) + r));
  const fit = Math.max(MIN_SCALE, Math.min(W, H) / (far * 2.4 + 200));
  if (fit < view.s) viewGoal = { cx: 0, cy: 0, s: fit };
}
function unveilStep(now: number) {
  if (viewGoal) {
    view.s += (viewGoal.s - view.s) * 0.12;
    if (Math.abs(viewGoal.s - view.s) < view.s * 0.01) viewGoal = null;
  }
  if (!unveiling || now < unveilAt) return;
  const [x, y, eye, reach] = fresh.shift()!;
  see(x, y, eye, true, reach);
  flashes.push([x, y, reach, now]);
  unveilAt = now + 380;
  unveiling = fresh.length > 0;
}
/** Puts any film still waiting onto the map at once, so that it is not lost when the page closes. */
function flushFilm() {
  for (const [x, y, eye, reach] of fresh) see(x, y, eye, true, reach);
  fresh = [];
  unveiling = false;
}

const maskGrid = new Float32Array(N * N);
const hidGrid = new Float32Array(N * N);
const layerImages: ImageData[] = [];
const cover = document.createElement("canvas"); // blank paper and hidden ground, with holes where you know the land
cover.width = cover.height = N;
let coverImage: ImageData | null = null;
function refreshShown() {
  const t0 = performance.now();
  // Only the part of the picture that changed is redone.
  const i0 = clamp(dirty[0] - 1, 0, N - 1);
  const j0 = clamp(dirty[1] - 1, 0, N - 1);
  const i1 = clamp(dirty[2] + 1, 0, N - 1);
  const j1 = clamp(dirty[3] + 1, 0, N - 1);
  // The edge of what you know is rounded off a little, so it does not show the grid.
  for (let j = Math.max(0, j0 - 2); j <= Math.min(N - 1, j1 + 2); j++) {
    for (let k = j * N + Math.max(0, i0 - 2), end = j * N + Math.min(N - 1, i1 + 2); k <= end; k++) maskGrid[k] = know[k] ? 1 : 0;
  }
  const soft = soften(maskGrid, 1, i0, j0, i1, j1);
  const g = cover.getContext("2d")!;
  coverImage ??= g.createImageData(N, N);
  const data = coverImage.data;
  const better = [N, N, -1, -1]; // where more of the land came to be known well
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const k = j * N + i;
      const p = k * 4;
      const tone = hid[k] ? HIDDEN : PAPER;
      data[p] = tone[0];
      data[p + 1] = tone[1];
      data[p + 2] = tone[2];
      data[p + 3] = 255 * Math.min(1, Math.max(0, (0.6 - soft[k]) / 0.3));
      const fine = know[k] >= 4 ? 1 : 0;
      if (fine !== fineNow[k]) {
        fineNow[k] = fine;
        if (i < better[0]) better[0] = i;
        if (j < better[1]) better[1] = j;
        if (i > better[2]) better[2] = i;
        if (j > better[3]) better[3] = j;
      }
    }
  }
  if (better[2] >= 0) staleTiles(better[0], better[1], better[2], better[3]);
  shownStale = false;
  dirty = [N, N, -1, -1];
  perf.shown = performance.now() - t0;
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
  const spot = padSpot();
  if (spot) {
    const scorch = Math.min(7, 1.5 + state.launches * 0.6);
    g.fillStyle = `rgba(40, 30, 20, ${Math.min(0.75, 0.15 + state.launches * 0.08)})`;
    g.beginPath();
    g.arc(spot[0], spot[1], state.launches ? scorch : 0, 0, 7);
    g.fill();
    g.fillStyle = "#9a9a94";
    g.beginPath();
    g.arc(spot[0], spot[1], 1.6, 0, 7);
    g.fill();
  }
}

// ---------- Building ----------

const dryMass = (r: Pick<Rocket, "fins" | "chute" | "cam" | "alt" | "bea" | "ballast">) =>
  0.25 + FINS[r.fins].mass + CHUTES[r.chute].mass + r.ballast / 1000 +
  CARGO_KEYS.reduce((sum, k) => sum + (r[k] ? CARGO[k].mass : 0), 0);
/** How firmly the rocket points into the airflow. Fins at the back help, weight in the nose helps, a heavy motor hurts. */
const marginOf = (r: Pick<Rocket, "fins" | "ballast" | CargoKey>, motor: number) =>
  (r.fins ? 1.0 : 0.45) + (r.ballast / 1000 + CARGO_KEYS.reduce((sum, k) => sum + (r[k] ? CARGO[k].mass : 0), 0)) / 0.3 - MOTORS[motor].mass / 0.9;

/** Whether the rocket on the bench already has this part, in working order, so that it costs nothing. */
function has(d: Draft, group: string, v: number | string) {
  const base = d.base === null ? null : rocketOf(d.base);
  if (!base) return false;
  if (group === "fins") return base.fins === v && base.parts.fins === "ok";
  if (group === "chute") return base.chute === v && (v === 0 || base.parts.chute === "ok");
  if (group === "cargo") return base[v as CargoKey] && base.parts[v as CargoKey] === "ok";
  if (group === "motor") return base.ready && base.motor === v;
  return false;
}
/** What building or refitting the draft pays for, item by item. */
function bill(d: Draft) {
  const base = d.base === null ? null : rocketOf(d.base);
  const items: [string, number][] = [];
  if (!base) items.push(["kit", KIT_COST]);
  else if (base.parts.body === "cracked") items.push(["body mended", 10]);
  if (!has(d, "motor", d.motor)) items.push([`${MOTORS[d.motor].name.toLowerCase()} motor`, MOTORS[d.motor].cost]);
  if (!has(d, "fins", d.fins)) items.push([`${FINS[d.fins].name.toLowerCase()} fins`, FINS[d.fins].cost]);
  if (d.chute && !has(d, "chute", d.chute)) items.push([CHUTES[d.chute].name.toLowerCase(), CHUTES[d.chute].cost]);
  for (const k of CARGO_KEYS) if (d[k] && !has(d, "cargo", k)) items.push([CARGO[k].name.toLowerCase(), CARGO[k].cost]);
  return items;
}
const draftCost = (d: Draft) => bill(d).reduce((sum, [, c]) => sum + c, 0);
const draftOf = (r: Rocket): Draft => ({ base: r.id, name: r.name, color: r.color, fins: r.fins, chute: r.chute, cam: r.cam && r.parts.cam === "ok", alt: r.alt && r.parts.alt === "ok", bea: r.bea && r.parts.bea === "ok", ballast: r.ballast, motor: state.best >= MOTORS[r.motor].needs ? r.motor : 0 });
const kitDraft = (): Draft => ({ ...freshDraft(), ...(state.last ?? {}), base: null });
/** The rocket on the bench, if it is still here to be worked on. */
function benched() {
  const d = state.draft;
  const r = d.base === null ? null : state.rockets.find((q) => q.id === d.base);
  if (d.base !== null && (!r || (r.where !== "shelf" && r.where !== "carried"))) {
    state.draft = kitDraft();
    return null;
  }
  return r ?? null;
}
const draftTime = (d: Draft) => (d.base === null ? 180 : 60);

function build() {
  const d = state.draft;
  const cost = draftCost(d);
  if (cost > state.money) return;
  state.money -= cost;
  const time = draftTime(d);
  const parts: Parts = {
    body: "ok", fins: "ok", chute: d.chute ? "ok" : "none",
    cam: d.cam ? "ok" : "none", alt: d.alt ? "ok" : "none", bea: d.bea ? "ok" : "none",
  };
  const spec = { name: d.name.trim() || "Nameless", color: d.color, fins: d.fins, chute: d.chute, cam: d.cam, alt: d.alt, bea: d.bea, ballast: d.ballast, motor: d.motor, parts };
  let rocket: Rocket;
  if (d.base !== null && !benched()) return;
  if (d.base === null) {
    rocket = { id: state.nextId++, flights: 0, where: "shelf", ...blankRocket(), ...spec } as Rocket;
    state.rockets.push(rocket);
  } else {
    rocket = rocketOf(d.base);
    Object.assign(rocket, spec);
  }
  const cargo = CARGO_KEYS.filter((k) => rocket[k]);
  void cargo;
  rocket.defects = { eject: false, fin: false, elec: null };
  rocket.tests = { swing: "", eject: "", elec: "", fins: "" };
  rocket.ready = true;
  if (rocket.where !== "carried" && carried().length < 2) rocket.where = "carried";
  record("build", { id: rocket.id, refit: d.base !== null, cost, ...specOf(rocket), dryKg: r1(dryMass(rocket) * 100) / 100,
    margins: MOTORS.map((_, i) => r1(marginOf(rocket, i) * 100) / 100) });
  const numbered = /^(.*?)(?: (\d+))?$/.exec(rocket.name)!;
  state.last = { fins: d.fins, chute: d.chute, cam: d.cam, alt: d.alt, bea: d.bea, ballast: d.ballast, motor: d.motor, color: d.color, name: `${numbered[1]} ${Number(numbered[2] ?? 1) + 1}` };
  state.draft = draftOf(rocket); // it stays on the bench
  skip(time);
  say(`${rocket.name} is ready to fly${rocket.where === "carried" ? ", and under your arm" : ", on the shelf"}.`);
}

function test(r: Rocket, which: keyof Tests) {
  skip(45);
  if (which === "swing") {
    const m = marginOf(r, r.motor);
    r.tests.swing = `With the ${MOTORS[r.motor].name.toLowerCase()} motor in, swung on a string it ` +
      (m < 0.25 ? "tumbles end over end." : m < 0.45 ? "points forward but wobbles." : "points straight into the air.");
  } else if (which === "eject") {
    state.money -= 2;
    r.tests.eject = r.defects.eject ? "The charge fizzled and nothing came out. Repacked with a fresh one." : "Popped the nose off cleanly. Repacked.";
    r.defects.eject = false;
  } else if (which === "elec") {
    r.tests.elec = r.defects.elec ? `The ${CARGO[r.defects.elec].name.toLowerCase()} was dead: a loose battery clip. Fixed.` : "Everything powers up.";
    r.defects.elec = null;
  } else {
    r.tests.fins = r.defects.fin ? "One fin came away in the hand. Glued again, properly this time." : "All fins hold.";
    r.defects.fin = false;
  }
}

// ---------- You, and the things in the world ----------

const WALK = 83; // meters per minute
const carried = () => state.rockets.filter((r) => r.where === "carried");
const flying = () => state.rockets.filter((r) => r.where === "air");
const onPad = () => state.rockets.find((r) => r.where === "pad");
const nearYou = (x: number, y: number, r: number) => Math.hypot(state.you.x - x, state.you.y - y) < r;
const atHut = () => nearYou(HUT[0], HUT[1], 13);
const atPad = () => {
  const p = padSpot();
  return !!p && nearYou(p[0], p[1], 8);
};
const whereText = () => {
  const { x, y } = state.you;
  const lift = Math.round((elevAt(x, y) - padElev()) / 5) * 5;
  if (!atHut() && !atPad() && Math.abs(lift) >= 15) return `${meters(Math.hypot(x - HUT[0], y - HUT[1]))} ${compass(bearing(x - HUT[0], y - HUT[1]))} of the workshop, ${Math.abs(lift)} m ${lift > 0 ? "above" : "below"} it`;
  return atHut() ? "at the workshop" : atPad() ? "at the launch pad" : `${meters(Math.hypot(x - HUT[0], y - HUT[1]))} ${compass(bearing(x - HUT[0], y - HUT[1]))} of the workshop`;
};

/** Lets time pass while you work, wait or sleep. Anything in the air keeps flying. */
function skip(mins: number) {
  let left = mins * 60;
  while (left > 0) {
    const dt = flying().length ? Math.min(left, 1) : left;
    tick(dt, false);
    left -= dt;
  }
}
const sleep = () => skip((hourOf(state.clock) < 8 ? 8 * 60 : 32 * 60) - (state.clock % 1440));

let strolled = 0;
/** Moves the world on by `dt` seconds. */
function tick(dt: number, walk: boolean) {
  advance(dt / 60);
  for (const r of flying()) {
    const f = r.fl!;
    if (f.wait) {
      f.wait = Math.max(0, f.wait - dt);
      if (!f.wait) f.said.push("Ignition.");
      continue;
    }
    let left = dt;
    while (left > 1e-6 && r.where === "air") {
      const h = Math.min(0.01, left);
      stepFlight(r, r.fl!, h);
      left -= h;
    }
  }
  const you = state.you;
  if (walk && you.to) {
    const d = Math.hypot(you.to[0] - you.x, you.to[1] - you.y);
    const ahead = Math.min(d, 25);
    const grade = d > 1 ? (elevAt(you.x + ((you.to[0] - you.x) / d) * ahead, you.y + ((you.to[1] - you.y) / d) * ahead) - elevAt(you.x, you.y)) / Math.max(ahead, 12) : 0;
    const pace = (kindAt(you.x, you.y) === FOREST ? 0.75 : kindAt(you.x, you.y) === WATER ? 0.35 : 1) / (1 + Math.max(0, grade) * 6 + Math.max(0, -grade) * 1.5);
    const step = (WALK / 60) * dt * pace;
    if (d > 1 && sea[cellOf(you.x + ((you.to[0] - you.x) / d) * 8, you.y + ((you.to[1] - you.y) / d) * 8)]) {
      you.to = null;
      say("The water gets deep here.");
      lookAround();
      return;
    }
    if (d <= step) {
      you.x = you.to[0];
      you.y = you.to[1];
      you.to = you.path?.shift() ?? null;
      lookAround();
      const r = state.rockets.find((q) => q.id === you.fetch);
      you.fetch = null;
      if (r && r.where === "ground" && nearYou(r.x, r.y, 14)) {
        r.known = true;
        pickUp(r);
      }
    } else {
      you.x += ((you.to[0] - you.x) / d) * step;
      you.y += ((you.to[1] - you.y) / d) * step;
      strolled += step;
      if (strolled > 40) {
        strolled = 0;
        lookAround();
      }
    }
    look();
  }
}

/** Notices rockets lying near you, and listens for their beacons. */
function look() {
  const you = state.you;
  for (const r of state.rockets) {
    if (r.where !== "ground" || r.known || r.sunk) continue;
    const d = Math.hypot(r.x - you.x, r.y - you.y);
    const kind = kindAt(r.x, r.y);
    const live = r.bea && r.parts.bea === "ok";
    if (d < SEARCH_RADIUS[kind] * (r.inTree ? 1.4 : 1) * (dark() ? 0.3 : 1) || (live && d < 150)) {
      r.known = true;
      r.clues = [];
      r.homing = null;
      flashes.push([r.x, r.y, 160, performance.now()]);
      say(`You spot ${r.name}, ${r.inTree ? "hanging in a tree" : kind === WATER ? "lying in the shallows" : `lying in ${KIND_NAMES[kind]}`}, ${meters(d)} to the ${compass(bearing(r.x - you.x, r.y - you.y))}.`);
    } else if (live && d < 900 && (!r.homing || Math.hypot(you.x - r.homing[0], you.y - r.homing[1]) > 80)) {
      if (!r.homing) say(`You can hear ${r.name}'s beacon.`);
      r.homing = [you.x, you.y, bearing(r.x - you.x, r.y - you.y) + (Math.random() - 0.5) * 16];
    }
  }
}

function pickUp(r: Rocket) {
  if (carried().length >= 2) return;
  if (r.inTree) skip(20);
  say(`Picked up ${r.name}${r.inTree ? " after a climb" : ""}: ${condition(r, r.parts)}.`);
  if (r.fl && !r.fl.pinned) {
    r.fl.pinned = true;
    state.pins.push({ x: Math.round(r.x), y: Math.round(r.y), color: r.color, name: r.name });
  }
  r.where = "carried";
  r.inTree = false;
}

function putDown(r: Rocket) {
  if (atHut()) r.where = "shelf";
  else {
    r.where = "ground";
    r.x = state.you.x;
    r.y = state.you.y;
    r.known = true;
  }
}

/** Files a flight with the others, keeping a thinned copy of its record. */
function file(r: Rocket, f: Fl, found: boolean) {
  const step = Math.ceil(f.samples.length / 200);
  const past: Past = {
    ...f,
    samples: f.samples.filter((_, i) => i % step === 0 || i === f.samples.length - 1),
    trail: [],
    snap: { ...r, fl: null, clues: [], homing: null },
    day: dayOf(state.clock),
    found,
    altData: found && f.altData,
    film: found && f.film,
  };
  const at = state.flights.findIndex((q) => q.n === f.n);
  if (at >= 0) state.flights[at] = past;
  else state.flights.push(past);
  return at >= 0 ? at : state.flights.length - 1;
}

/** At the workshop: read the altimeter, develop the film, and write the flight up. */
let markFlash: { mark: number; at: number } | null = null; // a mark just reached, to be shown off
function openUp(r: Rocket) {
  const f = r.fl!;
  skip(30);
  for (const s of f.stills) s.known = f.altData;
  viewing = file(r, f, true);
  // The land on the film goes onto the map once you look up from the report.
  if (f.film) {
    fresh = f.stills.filter((s) => s.z > 40).map((s) => [s.x, s.y, fromElev(f) + s.z, Math.max(80, (fromElev(f) + s.z - elevAt(s.x, s.y)) * 1.5)]);
  }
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
    for (const mark of MARKS) {
      if (top < mark || state.best >= mark) continue;
      const earned = unlockedAt(mark);
      markFlash = { mark, at: performance.now() };
      state.fresh = [...(state.fresh ?? []),
        ...MOTORS.flatMap((m, i) => (m.needs === mark ? [`motor:${i}`] : [])),
        ...CHUTE_NEEDS.flatMap((n, i) => (n === mark ? [`chute:${i}`] : [])),
        ...CARGO_KEYS.filter((k) => CARGO_NEEDS[k] === mark).map((k) => `cargo:${k}`),
        ...BALLASTS.filter(([, n]) => n === mark).map(([g]) => `ballast:${g}`),
        ...(mark === 300 ? ["buy:wire"] : []), ...(mark === BALLOON_NEEDS ? ["balloon:0"] : [])];
      state.firsts.push(`${day}: reached the ${meters(mark)} mark with ${r.name}`);
      say(`${meters(mark)} reached and proven.${earned.length ? ` The club will now sell you ${listText(earned)}.` : ""}`);
    }
    state.best = Math.max(state.best, top);
    if (Math.max(...f.samples.map((s) => s[4])) > 340) first(`first flight measured faster than sound, ${r.name}`, "faster than sound");
  }
  if (f.film) {
    first(`first pictures from the air, ${r.name}`, "first pictures from the air");
    if (f.stills.some((s) => s.z > 1000)) first(`first picture from more than a kilometer up, ${r.name}`, "more than a kilometer up");
  }
  record("opened", { n: f.n, name: r.name, top: Math.round(Math.max(...f.samples.map((q) => q[3]))), altData: f.altData, film: f.film, best: Math.round(state.best), parts: r.parts });
  r.fl = null;
  r.flights++;
  r.where = "shelf";
}

function stopLooking(r: Rocket) {
  r.clues = [];
  r.homing = null;
  if (r.fl) file(r, r.fl, false);
  if (r.sunk) state.rockets = state.rockets.filter((q) => q !== r);
  say(`Stopped looking for ${r.name}. It is still out there somewhere.`);
}

// ---------- Flight ----------

const len = (v: number[]) => Math.hypot(v[0], v[1], v[2]);

function launch() {
  const r = onPad();
  if (!r) return;
  const m = MOTORS[r.motor];
  const [px, py] = padSpot() ?? [0, 0];
  const d = Math.hypot(state.you.x - px, state.you.y - py);
  if (dark() || d < m.keep || d > wireLength()) return;
  const w = windAt(state.clock);
  const tilt = state.rail.tilt * DEG;
  const az = state.rail.az * DEG;
  state.launches++;
  r.fl = {
    n: state.launches, rocket: r.id, motor: r.motor, t: 0, p: [...(padSpot() ?? [0, 0]), 0], v: [0, 0, 0], dist: 0, from: [...(padSpot() ?? [0, 0])],
    rail: [Math.sin(tilt) * Math.sin(az), Math.sin(tilt) * Math.cos(az), Math.cos(tilt)],
    dry: dryMass(r), wind: w.speed, windDir: w.dir, veer: w.veer, up: [w.upSpeed, w.upDir], margin: marginOf(r, r.motor),
    chute: r.chute ? "packed" : "none", finsLost: false, tumbling: false, apogee: false,
    defects: { ...r.defects }, samples: [], trail: [], visible: true, beacon: null, heard: [],
    said: [], wait: 1.5, land: null, parts: null, altData: false, film: false, inTree: false, stills: [],
  };
  const bl = state.balloon;
  record("launch", {
    n: state.launches, id: r.id, ...specOf(r), motor: m.name, margin: r1(r.fl.margin * 100) / 100,
    lean: state.rail.tilt, leanToward: state.rail.az, pad: (padSpot() ?? [0, 0]).map(Math.round), wireOut: Math.round(d),
    wind: { speed: r1(w.speed), from: Math.round(w.dir), upSpeed: r1(w.upSpeed), upFrom: Math.round(w.upDir) },
    balloonAgeMin: bl && dayOf(bl.clock) === dayOf(state.clock) ? Math.round(state.clock - bl.clock) : null,
    tests: Object.entries(r.tests).filter(([, t]) => t).map(([k]) => k), defects: r.defects,
  });
  r.where = "air";
  r.ready = false;
  r.clues = [];
  r.homing = null;
  state.warp = 1;
  if (!state.firsts.length) state.firsts.push(`Day ${dayOf(state.clock)}: first launch, ${r.name}`);
}

type Air = { wind: number; windDir: number; veer: number; up?: number[] };
const airOf = (clock: number): Air => {
  const w = windAt(clock);
  return { wind: w.speed, windDir: w.dir, veer: w.veer, up: [w.upSpeed, w.upDir] };
};
/**
 * The wind `z` meters above the pad, as the way it pushes on something still: x and y point to where it blows from.
 * Near the ground the wind you feel, turning with height; higher up the wind aloft takes over, and grows toward ten kilometers.
 */
function airAt(a: Air, z: number) {
  const ws = a.wind * Math.min(2.5, (1 + Math.min(z, 1500) / 250) ** 0.45);
  const wd = (a.windDir + (a.veer * Math.min(z, 1500)) / 1000) * DEG;
  const [us, ud] = a.up ?? [ws, a.windDir];
  const high = 1 - Math.exp(-Math.max(0, z) / 900);
  const jet = us * (1 + 0.6 * Math.min(1, Math.max(0, z - 1500) / 8500));
  return [(1 - high) * ws * Math.sin(wd) + high * jet * Math.sin(ud * DEG), (1 - high) * ws * Math.cos(wd) + high * jet * Math.cos(ud * DEG)];
}

/** Where a weather balloon has drifted by each half minute of its climb: [x, y, height]. */
function balloonTrack(b: NonNullable<State["balloon"]>) {
  const out = [[b.x, b.y, 0]];
  let [x, y] = [b.x, b.y];
  for (let z = 0; z < BALLOON_BURST; ) {
    const [wx, wy] = airAt(b.air, z);
    x -= wx * 30;
    y -= wy * 30;
    z += BALLOON_RISE * 30;
    out.push([x, y, z]);
  }
  return out;
}
const balloonHeight = (b: NonNullable<State["balloon"]>) => clamp((state.clock - b.clock) * 60 * BALLOON_RISE, 0, BALLOON_BURST);
const BALLOON_ROWS = [0, 300, 1000, 2000, 3500, 5000, 7500, 10000];

function stepFlight(r: Rocket, f: Fl, dt: number) {
  const m = MOTORS[f.motor];
  const z = f.p[2];
  const rho = 1.225 * Math.exp(-z / 8500);
  // Near the ground the wind you feel, turning with height; higher up the wind aloft takes over, and grows toward ten kilometers.
  const [wx, wy] = airAt(f, z);
  const rel = [f.v[0] + wx, f.v[1] + wy, f.v[2]];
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
    : f.chute === "drogue" ? 0.05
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
      if (r.chute === 4) {
        f.chute = speed > 90 ? "torn" : "drogue";
        if (f.visible) f.said.push(f.chute === "drogue" ? "Drogue out." : "The drogue opened and tore away.");
      } else {
        f.chute = speed > 50 ? "torn" : "open";
        if (f.visible) f.said.push(f.chute === "open" ? (r.chute === 1 ? "Streamer out." : "Parachute!") : "The parachute opened and tore away.");
      }
    }
  }
  // A two-stage parachute falls fast under its drogue and opens the main chute low down, so the wind has less time with it.
  if (f.chute === "drogue" && f.p[2] + fromElev(f) - elevAt(f.p[0], f.p[1]) < MAIN_AT) {
    f.chute = speed > 50 ? "torn" : "open";
    if (f.visible) f.said.push(f.chute === "open" ? "Main parachute!" : "The main parachute opened and tore away.");
  }
  f.p[0] = clamp(f.p[0], -WORLD / 2 + 60, WORLD / 2 - 60);
  f.p[1] = clamp(f.p[1], -WORLD / 2 + 60, WORLD / 2 - 60);

  // What is recorded on board, and what you can see and hear from where you stand.
  if (f.samples.length === 0 || f.t - f.samples[f.samples.length - 1][0] >= 0.2) {
    f.samples.push([f.t, f.p[0], f.p[1], Math.max(0, f.p[2]), len(f.v)]);
    const you = state.you;
    const ground = Math.hypot(f.p[0] - you.x, f.p[1] - you.y);
    const range = Math.hypot(ground, f.p[2]);
    const el = Math.atan2(f.p[2], Math.max(1, ground)) / DEG;
    const az = bearing(f.p[0] - you.x, f.p[1] - you.y);
    const far = burning ? 7000 : f.chute === "open" ? (r.chute === 1 ? 1800 : 3500) : f.tumbling ? 1600 : 1300;
    const up = fromElev(f) + f.p[2];
    const open = clear(you.x, you.y, elevAt(you.x, you.y) + 1.7, f.p[0], f.p[1], up);
    const visible = range < 250 || (open && range < far);
    if (f.visible && !visible) {
      const doing = f.chute === "open" ? (r.chute === 1 ? "falling under its streamer" : "under its parachute") : f.v[2] > 0 ? "still climbing" : "falling";
      r.clues = r.clues.filter((c) => c.kind !== "seen");
      r.clues.push({ kind: "seen", x: you.x, y: you.y, az, label: `${r.name} last seen, ${doing}` });
      f.said.push(!open ? `Gone out of sight to the ${compass(az)}, ${doing}.` : `Lost sight of it, ${doing}: too small to see.`);
    }
    if (!f.visible && visible) {
      f.said.push(f.chute === "open" ? `There it is, ${r.chute === 1 ? "under its streamer" : "under its parachute"}, to the ${compass(az)}.` : `There it is again, to the ${compass(az)}.`);
    }
    if (f.visible && burning && f.t + 0.2 >= m.burn) f.said.push("Burnout.");
    f.visible = visible;
    f.samples[f.samples.length - 1][5] = visible ? 1 : 0;
    if (f.p[2] > 4 || f.trail.length) f.trail.push([az, el, visible ? 1 : 0]);
    if (r.bea && f.defects.elec !== "bea") {
      state.masts.forEach(([mx, my], i) => {
        // An antenna hears the beacon while the land does not stand between them.
        if (clear(mx, my, elevAt(mx, my) + 6, f.p[0], f.p[1], up)) {
          f.heard[i] = (bearing(f.p[0] - mx, f.p[1] - my) + (Math.random() - 0.5) * 4 + 360) % 360;
        }
      });
      f.beacon = f.heard[0] ?? null;
    }
  }

  const ground = elevAt(f.p[0], f.p[1]) - fromElev(f);
  // A rocket still climbing has not landed, unless it has flown well into a hillside: the ground is kept in steps.
  if (f.p[2] <= ground && f.t > 0.3 && (f.v[2] <= 0 || f.p[2] < ground - 15)) {
    f.p[2] = ground;
    f.land = { x: f.p[0], y: f.p[1], speed: len(f.v), kind: kindAt(f.p[0], f.p[1]) };
    {
      const [dx, dy] = fromLaunch(f, f.p[0], f.p[1]);
      record("landed", {
        n: f.n, id: r.id, name: r.name, flightS: Math.round(f.t), top: Math.round(Math.max(...f.samples.map((q) => q[3]))),
        topSpeed: Math.round(Math.max(...f.samples.map((q) => q[4]))), x: Math.round(f.p[0]), y: Math.round(f.p[1]),
        fromPad: Math.round(Math.hypot(dx, dy)), bearing: Math.round(bearing(dx, dy)), kind: KIND_NAMES[f.land.kind],
        sea: !!sea[cellOf(f.p[0], f.p[1])], speed: r1(f.land.speed), chute: f.chute, finsLost: f.finsLost, tumbling: f.tumbling, seen: f.visible,
      });
    }
    if (sea[cellOf(f.p[0], f.p[1])] && !f.visible) {
      // Gone under, and nobody saw: for all you know it is lying out there somewhere.
      f.parts = null;
      r.where = "ground";
      r.x = f.land.x;
      r.y = f.land.y;
      r.known = false;
      r.sunk = true;
      f.heard.forEach((az, i) => {
        if (az !== null && az !== undefined) r.clues.push({ kind: "beacon", x: state.masts[i][0], y: state.masts[i][1], az, label: `${r.name}'s beacon, last heard` });
      });
      say(`${r.name} must be down by now.`);
      return;
    }
    if (sea[cellOf(f.p[0], f.p[1])]) {
      // Out at sea it is gone: the waves take it under.
      f.parts = null;
      r.fl = null;
      file(r, f, false);
      state.rockets = state.rockets.filter((q) => q !== r);
      r.where = "ground";
      if (f.visible) f.said.push("It came down in the sea.");
      say(`${r.name} came down in the sea, ${meters(Math.hypot(...fromLaunch(f, f.p[0], f.p[1])))} from the pad, and sank.`);
      return;
    }
    assess(r, f);
    r.parts = f.parts!;
    r.where = "ground";
    r.x = f.land.x;
    r.y = f.land.y;
    r.inTree = f.inTree;
    r.known = f.visible;
    if (f.visible) {
      r.clues = [];
      f.said.push("Down, in plain sight.");
      say(`${r.name} is down, in plain sight to the ${compass(bearing(r.x - state.you.x, r.y - state.you.y))}.`);
    } else {
      f.heard.forEach((az, i) => {
        if (az !== null && az !== undefined) r.clues.push({ kind: "beacon", x: state.masts[i][0], y: state.masts[i][1], az, label: `${r.name}'s beacon, last heard` });
      });
      say(`${r.name} must be down by now.`);
    }
  }
}

/** What the landing did to each part, and whether the record and the film survived. */
function assess(r: Rocket, f: Fl) {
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
  record("damage", { n: f.n, name: r.name, parts, inTree: f.inTree });
  f.altData = parts.alt === "ok";
  f.film = parts.cam === "ok" || (parts.cam === "smashed" && Math.random() < 0.4);
  if (r.cam && f.defects.elec !== "cam") {
    const end = f.samples[f.samples.length - 1][0];
    const top = f.samples.reduce((best, s) => (s[3] > best[3] ? s : best));
    const times = [0.6, top[0] * 0.3, top[0] * 0.6, top[0] * 0.85, top[0], top[0] + (end - top[0]) * 0.25, top[0] + (end - top[0]) * 0.6, top[0] + (end - top[0]) * 0.9];
    // Anything of yours lying in the open shows up on the film as a speck, a parachute as a larger one.
    const lying = state.rockets.filter((q) => q !== r && q.where === "ground" && (q.inTree || kindAt(q.x, q.y) !== FOREST));
    f.stills = times.map((t) => {
      const s = f.samples.reduce((best, q) => (Math.abs(q[0] - t) < Math.abs(best[0] - t) ? q : best));
      const half = s[3] * 0.7;
      const specks = half > 1600 ? [] : lying
        .filter((q) => Math.hypot(q.x - s[1], q.y - s[2]) < half * 1.4)
        .map((q) => ({ x: q.x, y: q.y, color: q.color, big: q.chute > 1 && q.parts.chute !== "packed" }));
      return { x: s[1], y: s[2], z: s[3], t: s[0], label: `${r.name}, day ${dayOf(state.clock)}`, specks };
    });
  }
}

// ---------- Drawing: the map ----------

const map = $<HTMLCanvasElement>("map");
const ctx = map.getContext("2d")!;
const view = { cx: 0, cy: 0, s: 0.22 }; // pixels per meter
// The land is on a canvas of its own under the map's marks, wider than the screen. It is drawn again
// only when it changes; in between it slides and scales with you, which costs nothing.
const MARGIN = 160; // pixels beyond each edge of the screen
const ground = document.createElement("div");
ground.style.cssText = "position:fixed;inset:0;overflow:hidden;background:#e9e1cc";
const land = document.createElement("canvas");
land.style.cssText = `position:absolute;left:${-MARGIN}px;top:${-MARGIN}px;will-change:transform`;
const veil = document.createElement("div"); // your attention: land far from you pales toward the paper
veil.style.cssText = "position:absolute;inset:0;pointer-events:none";
ground.append(land, veil);
map.before(ground);
const lctx = land.getContext("2d", { alpha: false })!;
const landView = { cx: NaN, cy: NaN, s: NaN }; // where the land was last drawn for
let landStale = true; // the land must be drawn again now
let landWanted = false; // the land should be drawn again soon
let landDrawn = 0;
let landEvery = 160; // milliseconds between drawings of the land that can wait
let veilFor = NaN;
let W = 0;
let H = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  W = window.innerWidth;
  H = window.innerHeight;
  map.width = Math.round(W * dpr);
  map.height = Math.round(H * dpr);
  map.style.width = `${W}px`;
  map.style.height = `${H}px`;
  land.width = Math.round((W + 2 * MARGIN) * dpr);
  land.height = Math.round((H + 2 * MARGIN) * dpr);
  land.style.width = `${W + 2 * MARGIN}px`;
  land.style.height = `${H + 2 * MARGIN}px`;
  land.style.transformOrigin = `${MARGIN + W / 2}px ${MARGIN + H / 2}px`;
  landStale = true;
}
const sx = (x: number) => W / 2 + (x - view.cx) * view.s;
const sy = (y: number) => H / 2 - (y - view.cy) * view.s;


const focus = document.createElement("canvas");

// The land is drawn finer than the grid it is kept on, in square tiles made off the main thread
// when first needed. See rocket-tiles.ts for how well-known and roughly known land differ.
const shadeCell = new Float32Array(N * N);
const TILE = 256; // pixels
const LODS = [8, 4, 2, 1, 0.5, 0.25]; // meters per pixel
type Tile = { canvas: HTMLCanvasElement; lod: number; tx: number; ty: number; stale: boolean };
const tiles = new Map<string, Tile>();
const making = new Map<string, { lod: number; tx: number; ty: number; hit: boolean }>(); // tiles being made
const fineNow = new Uint8Array(N * N); // which cells are known well enough to draw in full
let landId = 0;
const makers = Array.from({ length: clamp((navigator.hardwareConcurrency || 4) - 1, 1, 4) }, () => {
  const maker = { worker: new Worker(new URL("./rocket-tiles.ts", import.meta.url), { type: "module" }), busy: false };
  maker.worker.onmessage = (e) => {
    maker.busy = false;
    const { key, land, pixels } = e.data;
    const made = making.get(key);
    making.delete(key);
    if (land !== landId || !made) return;
    const tile = tiles.get(key) ?? { canvas: document.createElement("canvas"), lod: made.lod, tx: made.tx, ty: made.ty, stale: false };
    tile.canvas.width = tile.canvas.height = TILE;
    tile.canvas.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(pixels), TILE, TILE), 0, 0);
    tile.stale = made.hit;
    landWanted = true;
    tiles.delete(key);
    tiles.set(key, tile);
    if (tiles.size > 320) tiles.delete(tiles.keys().next().value!);
  };
  return maker;
});
/** Hands the new land to the tile makers and forgets every tile of the old one. */
function newLandTiles(plain: Uint8Array, broad: Float32Array) {
  landId++;
  tiles.clear();
  making.clear();
  fineNow.fill(0);
  for (const m of makers) m.worker.postMessage({ kinds, plain, shade: shadeCell, broad });
}
/** Marks the tiles over these cells as out of date: more of the land in them is now known well. */
function staleTiles(i0: number, j0: number, i1: number, j1: number) {
  for (const t of [...tiles.values(), ...making.values()]) {
    const cells = (TILE * LODS[t.lod]) / CELL;
    if (t.tx * cells - 2 <= i1 && (t.tx + 1) * cells + 2 >= i0 && t.ty * cells - 2 <= j1 && (t.ty + 1) * cells + 2 >= j0) {
      if ("hit" in t) t.hit = true;
      else t.stale = true;
    }
  }
}
function askTile(lod: number, tx: number, ty: number) {
  const key = `${lod}/${tx}/${ty}`;
  if (making.has(key)) return true;
  const maker = makers.find((m) => !m.busy);
  if (!maker) return false;
  const cells = (TILE * LODS[lod]) / CELL;
  const i0 = Math.floor(tx * cells) - 3;
  const j0 = Math.floor(ty * cells) - 3;
  const w = Math.ceil(cells) + 7;
  const fine = new Uint8Array(w * w);
  for (let b = 0; b < w; b++) {
    const j = j0 + b;
    if (j < 0 || j >= N) continue;
    for (let a = 0; a < w; a++) {
      const i = i0 + a;
      if (i >= 0 && i < N) fine[b * w + a] = fineNow[j * N + i];
    }
  }
  maker.busy = true;
  making.set(key, { lod, tx, ty, hit: false });
  maker.worker.postMessage({ key, land: landId, mpp: LODS[lod], tx, ty, fine, i0, j0, w }, [fine.buffer]);
  return true;
}
/** Whether you know anything of the land in a tile. */
function tileKnown(lod: number, tx: number, ty: number) {
  const cells = (TILE * LODS[lod]) / CELL;
  const step = cells > 20 ? 2 : 1;
  for (let j = Math.max(0, Math.floor(ty * cells)); j <= Math.min(N - 1, (ty + 1) * cells); j += step) {
    for (let i = Math.max(0, Math.floor(tx * cells)); i <= Math.min(N - 1, (tx + 1) * cells); i += step) if (know[j * N + i]) return true;
  }
  return false;
}
/** Draws the land, and asks for the tiles that are missing or out of date, nearest first. */
function drawLand(dpr: number) {
  const want = 1.4 / (view.s * Math.min(dpr, 2));
  const found = LODS.findIndex((m) => m <= want);
  let lod = found < 0 ? LODS.length - 1 : found;
  const range = (level: number, pad: number) => {
    const size = TILE * LODS[level];
    const count = Math.ceil(WORLD / size);
    return [
      clamp(Math.floor((view.cx - (W / 2 + MARGIN) / view.s + WORLD / 2) / size) - pad, 0, count - 1),
      clamp(Math.floor((view.cx + (W / 2 + MARGIN) / view.s + WORLD / 2) / size) + pad, 0, count - 1),
      clamp(Math.floor((WORLD / 2 - view.cy - (H / 2 + MARGIN) / view.s) / size) - pad, 0, count - 1),
      clamp(Math.floor((WORLD / 2 - view.cy + (H / 2 + MARGIN) / view.s) / size) + pad, 0, count - 1),
    ];
  };
  // On a big screen, coarser tiles, so that there are never too many of them to draw and keep.
  const shown = (level: number) => {
    const [a, b, c, d] = range(level, 0);
    return (b - a + 1) * (d - c + 1);
  };
  while (lod > 0 && shown(lod) > 100) lod--;
  const size = TILE * LODS[lod];
  const [x0, x1, y0, y1] = range(lod, 0);
  const asks: number[][] = []; // [urgency, level, tx, ty]
  const draws: [HTMLCanvasElement, number, number, number, number, number][] = []; // canvas, part of it, tx, ty
  let bare = false;
  const mid = (t: number, o: number) => Math.abs((t + 0.5) * size - o);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!tileKnown(lod, tx, ty)) continue;
      const far = mid(tx, view.cx + WORLD / 2) + mid(ty, WORLD / 2 - view.cy);
      const key = `${lod}/${tx}/${ty}`;
      const tile = tiles.get(key);
      if (tile) {
        tiles.delete(key);
        tiles.set(key, tile);
        draws.push([tile.canvas, 0, 0, TILE, tx, ty]);
        if (tile.stale) asks.push([1e6 + far, lod, tx, ty]);
        continue;
      }
      asks.push([far, lod, tx, ty]);
      // Until it is made, a coarser tile over the same ground stands in.
      let stood = false;
      for (let up = 1; up <= 3 && lod - up >= 0 && !stood; up++) {
        const parent = tiles.get(`${lod - up}/${tx >> up}/${ty >> up}`);
        if (!parent) continue;
        const part = TILE >> up;
        draws.push([parent.canvas, (tx - ((tx >> up) << up)) * part, (ty - ((ty >> up) << up)) * part, part, tx, ty]);
        stood = true;
      }
      if (!stood) bare = true;
    }
  }
  lctx.imageSmoothingEnabled = true;
  if (bare) lctx.drawImage(terrain, sx(-WORLD / 2), sy(WORLD / 2), WORLD * view.s, WORLD * view.s);
  for (const [canvas, px, py, part, tx, ty] of draws) {
    const left = Math.round(sx(-WORLD / 2 + tx * size) * dpr) / dpr;
    const top = Math.round(sy(WORLD / 2 - ty * size) * dpr) / dpr;
    const right = Math.round(sx(-WORLD / 2 + (tx + 1) * size) * dpr) / dpr;
    const bottom = Math.round(sy(WORLD / 2 - (ty + 1) * size) * dpr) / dpr;
    lctx.drawImage(canvas, px, py, part, part, left, top, right - left, bottom - top);
  }
  asks.sort((a, b) => a[0] - b[0]);
  for (const [, level, tx, ty] of asks) if (!askTile(level, tx, ty)) return;
  // With hands free: the tiles just off the screen, then the next coarser and finer ones around you.
  const [a0, a1, b0, b1] = range(lod, 1);
  for (let ty = b0; ty <= b1; ty++) {
    for (let tx = a0; tx <= a1; tx++) {
      if (!tiles.has(`${lod}/${tx}/${ty}`) && tileKnown(lod, tx, ty) && !askTile(lod, tx, ty)) return;
    }
  }
  for (const level of [lod - 1, lod + 1]) {
    if (level < 0 || level >= LODS.length) continue;
    const [c0, c1, d0, d1] = range(level, 0);
    const near = level > lod ? 1 : 9; // of the finer ones, only those right around you
    const cx = Math.floor((view.cx + WORLD / 2) / (TILE * LODS[level]));
    const cy = Math.floor((WORLD / 2 - view.cy) / (TILE * LODS[level]));
    for (let ty = Math.max(d0, cy - near); ty <= Math.min(d1, cy + near); ty++) {
      for (let tx = Math.max(c0, cx - near); tx <= Math.min(c1, cx + near); tx++) {
        if (!tiles.has(`${level}/${tx}/${ty}`) && tileKnown(level, tx, ty) && !askTile(level, tx, ty)) return;
      }
    }
  }
}

// Height relative to you: land above you is tinted lighter, land below you darker.
const relief = document.createElement("canvas");
relief.width = relief.height = N;
let reliefImage: ImageData | null = null;
let reliefAt = NaN; // the height of yours it was last drawn for
function drawRelief(mine: number) {
  const g = relief.getContext("2d")!;
  reliefImage ??= g.createImageData(N, N);
  const data = reliefImage.data;
  for (let k = 0; k < N * N; k++) {
    const p = k * 4;
    // Blank paper and hidden ground go on the same picture, so that the land is covered in one stroke.
    const paper = coverImage!.data;
    if (paper[p + 3]) {
      data[p] = paper[p];
      data[p + 1] = paper[p + 1];
      data[p + 2] = paper[p + 2];
      data[p + 3] = paper[p + 3];
      continue;
    }
    const dh = elev[k] - mine;
    const up = dh > 0;
    data[p] = up ? 255 : 30;
    data[p + 1] = up ? 247 : 42;
    data[p + 2] = up ? 226 : 52;
    data[p + 3] = 120 * (1 - Math.exp(-Math.abs(dh) / 90));
  }
  g.putImageData(reliefImage, 0, 0);
  reliefAt = mine;
}
const MIN_SCALE = 0.09; // zoomed all the way out, about 5 km each way
const LEAN_PX = 6; // pixels on the map for each degree the rail leans
/** Where on the screen the end of the rail's arrow is. */
function leanHandle() {
  const [px, py] = padSpot() ?? [0, 0];
  const az = state.rail.az * DEG;
  return [sx(px) + Math.sin(az) * state.rail.tilt * LEAN_PX, sy(py) - Math.cos(az) * state.rail.tilt * LEAN_PX];
}

// ---------- Things you can act on, shown where they are ----------
type Tag = { key: string; x: number; y: number; up: number; html: string; far?: string; below?: boolean };
const tagEls = new Map<string, { el: HTMLElement; html: string }>();
function worldTags(): Tag[] {
  const you = state.you;
  const tags: Tag[] = [];
  const full = carried().length >= 2;
  const spot = padSpot();
  const waiting = onPad();
  const inAir = flying().length > 0;
  if (!atHut()) tags.push({ key: "hut", x: HUT[0], y: HUT[1], up: 8, html: act("walk", "hut", "Workshop"), far: "Workshop" });
  else if (shopShut && !inAir) tags.push({ key: "hut", x: HUT[0], y: HUT[1], up: 8, html: act("enter", 0, "Go in") });
  if (spot && !atPad() && !inAir && !(waiting && nearYou(spot[0], spot[1], wireLength() + 10))) tags.push({ key: "pad", x: spot[0], y: spot[1], up: 8, html: act("walk", "pad", waiting ? `${dotOf(waiting)}${waiting.name} on the pad` : "Pad"), far: "Pad" });
  for (const r of state.rockets) {
    if (r.where !== "ground" || !r.known || nearYou(r.x, r.y, 14)) continue;
    tags.push({ key: `r${r.id}`, x: r.x, y: r.y, up: 12, html: act("fetch", r.id, `${dotOf(r)}${full ? `${r.name}` : `Fetch ${r.name}`}`), far: r.name });
  }
  // What your hands can do, where you stand.
  const mine: string[] = [];
  if (waiting && spot && !inAir) {
    const m = MOTORS[waiting.motor];
    const d = Math.hypot(you.x - spot[0], you.y - spot[1]);
    if (m.keep >= wireLength()) mine.push(`<span class="note">Your ${wireLength()} m wire ends inside the ${m.keep} m blast area of this motor</span>`);
    else if (d >= m.keep && d <= wireLength() + 0.5) mine.push(dark() ? `<button class="go" disabled>Too dark to launch</button>` : `<button class="go launch" data-act="launch">Launch</button>`);
    if (atPad() && !you.to) mine.push(act("unpad", waiting.id, "Take it off the pad", full ? "disabled" : ""));
  }
  for (const r of state.rockets) {
    if (r.where === "ground" && r.known && nearYou(r.x, r.y, 14)) mine.push(act("pickup", r.id, `${dotOf(r)}${r.inTree ? `Climb for ${r.name} (20 min)` : `Pick up ${r.name}`}`, full ? "disabled" : ""));
  }
  if (atPad() && !waiting && !inAir && !you.to) {
    for (const r of carried()) if (r.ready) mine.push(act("set", r.id, `${dotOf(r)}Set ${r.name} on the pad`));
  }
  if (!you.to && !inAir && !atHut()) {
    if (atPad() && !waiting && !carried().some((r) => r.ready)) mine.push(act("takepad", 0, "Take the pad down (30 min)"));
    if (atPad() && state.best >= BALLOON_NEEDS) {
      const b = state.balloon;
      const climbing = !!b && dayOf(b.clock) === dayOf(state.clock) && balloonHeight(b) < BALLOON_BURST;
      if (!climbing) mine.push(act("balloon", 0, `Let go a weather balloon${state.fresh?.includes("balloon:0") ? `<i class="new"></i>` : ""}<em> $${BALLOON_COST}</em>`, dark() || state.money < BALLOON_COST ? "disabled" : ""));
    }
    state.flags.forEach((flag, i) => {
      if (nearYou(flag.x, flag.y, 14)) mine.push(act("unflag", i, "Take up the flag"));
    });
    state.masts.forEach((m, i) => {
      if (i > 0 && nearYou(m[0], m[1], 14)) mine.push(act("unmast", i, "Take the mast down"));
    });
  }
  if (mine.length) tags.push({ key: "you", x: you.x, y: you.y, up: -12, html: mine.join(""), below: true });
  return tags;
}
let shopShut = false; // you are at the workshop, with its door closed behind you
let wasHere = false;
/** What you carry, with what can be done with each thing where you stand. */
function handsHTML() {
  const you = state.you;
  const still = !you.to && !flying().length;
  const items: string[] = [];
  for (const r of carried()) {
    const can = !still ? "" : atHut() ? act("drop", r.id, "Shelve") : act("drop", r.id, "Put down");
    items.push(`<div class="held"><div class="mini">${rocketSVG(r, { parts: r.parts })}</div><b>${r.name}</b><span class="${r.ready ? "good" : "dim"}">${r.fl ? "flown" : r.ready ? "ready" : "needs a refit"}</span>${can}</div>`);
  }
  if (!padSpot()) {
    const nearHut = Math.hypot(you.x - HUT[0], you.y - HUT[1]) < 40;
    const kind = kindAt(you.x, you.y);
    items.push(`<div class="held"><div class="mini thing pad"></div><b>Launch pad</b>${still ? act("setpad", 0, "Set up here<em>30 min</em>", nearHut || (kind !== MEADOW && kind !== ROCK) ? "disabled" : "") : ""}</div>`);
  }
  if (you.flags) items.push(`<div class="held"><div class="mini thing flag"></div><b>${you.flags} flag${you.flags > 1 ? "s" : ""}</b>${still && !atHut() ? act("flag", 0, "Plant here") : ""}</div>`);
  if (you.masts) items.push(`<div class="held"><div class="mini thing mast"></div><b>${you.masts} mast${you.masts > 1 ? "s" : ""}</b>${still && !atHut() ? act("mast", 0, "Set up here") : ""}</div>`);
  return items.join("");
}

function drawTags() {
  const layer = $("world");
  const seen = new Set<string>();
  for (const t of worldTags()) {
    let x = sx(t.x);
    let y = sy(t.y) - t.up;
    const off = x < 20 || x > W - 20 || y < 20 || y > H - 20;
    if (off && !t.far) continue;
    seen.add(t.key);
    let html = t.html;
    if (off) {
      // Out of view: it waits at the edge of the map, in its direction, with how far it is.
      const d = Math.hypot(t.x - state.you.x, t.y - state.you.y);
      const a = Math.atan2(sx(t.x) - W / 2, -(sy(t.y) - H / 2)) / DEG;
      html = html.replace("</button>", ` <span class="away"><i style="transform:rotate(${Math.round(a)}deg)">&#8593;</i>${meters(d < 1000 ? Math.round(d / 10) * 10 : d)}</span></button>`);
      const k = Math.min((W / 2 - 70) / Math.max(1, Math.abs(x - W / 2)), (H / 2 - 50) / Math.max(1, Math.abs(y - H / 2)));
      x = W / 2 + (x - W / 2) * k;
      y = H / 2 + (y - H / 2) * k + 20;
    }
    let tag = tagEls.get(t.key);
    if (!tag) {
      tag = { el: document.createElement("div"), html: "" };
      tag.el.className = "tag";
      layer.append(tag.el);
      tagEls.set(t.key, tag);
    }
    if (tag.html !== html) {
      tag.el.innerHTML = tag.html = html;
    }
    tag.el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, ${t.below ? "0" : "-100%"})`;
  }
  for (const [key, tag] of tagEls) {
    if (seen.has(key)) continue;
    tag.el.remove();
    tagEls.delete(key);
  }
  // What just happened, said over the map for a few seconds.
  while (toasts.length && performance.now() - toasts[0].at > 7000) toasts.shift();
  const text = toasts.slice(-3).map((t) => `<div>${t.text}</div>`).join("");
  const box = $("toasts");
  if (box.dataset.text !== text) {
    box.innerHTML = text;
    box.dataset.text = text;
  }
}

function drawMap() {
  const dpr = window.devicePixelRatio || 1;
  // The map stays with you.
  view.cx = state.you.x;
  view.cy = state.you.y;
  const mine = elevAt(state.you.x, state.you.y);
  keepLooking();
  if ((shownStale && !looking) || !(Math.abs(mine - reliefAt) < 3)) {
    if (shownStale) refreshShown();
    const r0 = performance.now();
    drawRelief(mine);
    perf.relief = performance.now() - r0;
    landWanted = true;
  }
  // The land is drawn again when it has to be: at once if the screen would show past its edge, otherwise a few times a second.
  const now = performance.now();
  const zoom = view.s / landView.s;
  const dx = (landView.cx - view.cx) * view.s;
  const dy = (view.cy - landView.cy) * view.s;
  const short = (W / 2 + MARGIN) * zoom - Math.abs(dx) < W / 2 + 1 || (H / 2 + MARGIN) * zoom - Math.abs(dy) < H / 2 + 1;
  if (landStale || !(zoom > 0) || short || ((landWanted || zoom !== 1) && now - landDrawn > landEvery)) {
    lctx.setTransform(dpr, 0, 0, dpr, MARGIN * dpr, MARGIN * dpr);
    if (Math.abs(view.cx) + (W / 2 + MARGIN) / view.s > WORLD / 2 || Math.abs(view.cy) + (H / 2 + MARGIN) / view.s > WORLD / 2) {
      lctx.fillStyle = "#e9e1cc";
      lctx.fillRect(-MARGIN, -MARGIN, W + 2 * MARGIN, H + 2 * MARGIN);
    }
    const at = [sx(-WORLD / 2), sy(WORLD / 2), WORLD * view.s, WORLD * view.s] as const;
    // The land, then blank paper over what you do not know, the tint of height, and a kilometer grid.
    drawLand(dpr);
    lctx.drawImage(relief, ...at);
    lctx.strokeStyle = "rgba(120, 105, 70, 0.13)";
    lctx.lineWidth = 1;
    lctx.beginPath();
    for (let k = -8; k <= 8; k++) {
      lctx.moveTo(sx(k * 1000), sy(-8000));
      lctx.lineTo(sx(k * 1000), sy(8000));
      lctx.moveTo(sx(-8000), sy(k * 1000));
      lctx.lineTo(sx(8000), sy(k * 1000));
    }
    lctx.stroke();
    Object.assign(landView, view);
    landStale = landWanted = false;
    landDrawn = performance.now();
    perf.land = landDrawn - now;
    for (const k of ["see", "shown", "relief", "land"] as const) perf.worst[k] = Math.max(perf.worst[k], perf[k]);
    // Where drawing is slow, it is done less often.
    landEvery = clamp((landDrawn - now) * 4, 160, 500);
    land.style.transform = "none";
  } else land.style.transform = `translate(${dx}px, ${dy}px) scale(${zoom})`;
  if (veilFor !== view.s) {
    veilFor = view.s;
    veil.style.background = `radial-gradient(circle at 50% 50%, rgba(233, 225, 204, 0) ${FADE_FROM * view.s}px, rgba(233, 225, 204, ${FADE}) ${FADE_TO * view.s}px)`;
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.setLineDash([]);
  ctx.clearRect(0, 0, W, H);

  ctx.setTransform(dpr * view.s, 0, 0, -dpr * view.s, dpr * sx(0), dpr * sy(0));
  drawPlot(ctx);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (view.s < 0.12) {
    // From far off the plot is too small to see: mark home with a little house.
    const hx = sx(0);
    const hy = sy(0);
    ctx.beginPath();
    ctx.moveTo(hx - 6, hy + 5);
    ctx.lineTo(hx - 6, hy - 1);
    ctx.lineTo(hx, hy - 7);
    ctx.lineTo(hx + 6, hy - 1);
    ctx.lineTo(hx + 6, hy + 5);
    ctx.closePath();
    ctx.fillStyle = "#8a4b2f";
    ctx.fill();
    ctx.strokeStyle = "#fbf6ea";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.font = "12px system-ui";
  ctx.textAlign = "left";
  const ink = "#2b2a26";
  if (view.s > 0.9) {
    ctx.fillStyle = ink;
    for (const [label, x, y] of [...(atHut() ? [["workshop", -32, 12] as const] : []), ["antenna", -11, 20], ["track to the road", -150, -105]] as const) {
      ctx.fillText(label, sx(x) + 4, sy(y) - 4);
    }
  }

  // Where past flights came down.
  for (const pin of state.pins) {
    ctx.fillStyle = pin.color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(sx(pin.x), sy(pin.y), 3, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Things you have put out there.
  state.masts.slice(1).forEach(([x, y]) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), 5, 0, 7);
    ctx.moveTo(sx(x) - 8, sy(y));
    ctx.lineTo(sx(x) + 8, sy(y));
    ctx.moveTo(sx(x), sy(y) - 8);
    ctx.lineTo(sx(x), sy(y) + 8);
    ctx.stroke();
    ctx.fillStyle = ink;
    ctx.fillText("antenna", sx(x) + 10, sy(y) - 6);
  });
  for (const flag of state.flags) {
    const x = sx(flag.x);
    const y = sy(flag.y);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 14);
    ctx.stroke();
    // The flag streams downwind, and hangs when the air is still.
    const air = windAt(state.clock);
    const blow = (air.dir + 180) * DEG + Math.sin(performance.now() / 170 + flag.x) * 0.3 * Math.min(1, air.speed / 3);
    const reach = 3 + Math.min(9, air.speed * 1.6);
    ctx.fillStyle = "#c7482b";
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x + Math.sin(blow) * reach, y - 10.5 - Math.cos(blow) * reach + (air.speed < 1.5 ? 4 : 0));
    ctx.lineTo(x, y - 7);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillText(flag.label, x + 11, y - 6);
  }

  {
    const air = windAt(state.clock);
    if (dark()) {
      ctx.fillStyle = "rgba(18, 26, 58, 0.42)";
      ctx.fillRect(0, 0, W, H);
    } else {
      // Shadows of the high clouds, crossing the land the way the wind up there blows.
      const span = 5200;
      const t = performance.now() / 1000;
      const [vx, vy] = [-Math.sin(air.upDir * DEG) * air.upSpeed * 2.5, -Math.cos(air.upDir * DEG) * air.upSpeed * 2.5];
      const rnd = mulberry(state.seed + 77);
      for (let i = 0; i < 6; i++) {
        const bx = rnd() * span + vx * t;
        const by = rnd() * span + vy * t;
        const size = 500 + rnd() * 700;
        const x = state.you.x + ((((bx - state.you.x) % span) + span * 1.5) % span) - span / 2;
        const y = state.you.y + ((((by - state.you.y) % span) + span * 1.5) % span) - span / 2;
        const r = size * view.s;
        if (sx(x) < -r || sx(x) > W + r || sy(y) < -r || sy(y) > H + r) continue;
        const shade = ctx.createRadialGradient(sx(x), sy(y), r * 0.2, sx(x), sy(y), r);
        shade.addColorStop(0, "rgba(30, 40, 60, 0.07)");
        shade.addColorStop(1, "rgba(30, 40, 60, 0)");
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.ellipse(sx(x), sy(y), r, r * 0.7, 0, 0, 7);
        ctx.fill();
      }
    }
    // The wind at the ground, as streaks in the air around you.
    const now = performance.now() / 1000;
    const [gx, gy] = [-Math.sin(air.dir * DEG), Math.cos(air.dir * DEG)];
    ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const gust = mulberry(9);
    for (let i = 0; i < 46; i++) {
      const life = 2.5 + gust() * 2;
      const age = ((now + gust() * life) % life) / life;
      const px = gust() * W;
      const py = gust() * H;
      const run = air.speed * 26 * life;
      const x = px + gx * run * (age - 0.5);
      const y = py + gy * run * (age - 0.5);
      const tail = 6 + air.speed * 3.5;
      ctx.globalAlpha = Math.sin(age * Math.PI);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - gx * tail, y - gy * tail);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // The weather balloon's drift, marked by height: where the wind at each height would carry anything hanging in it.
  if (state.balloon && dayOf(state.balloon.clock) === dayOf(state.clock)) {
    const b = state.balloon;
    const top = balloonHeight(b);
    const track = balloonTrack(b).filter((q) => q[2] <= top + 1);
    ctx.strokeStyle = "rgba(47, 111, 176, 0.9)";
    ctx.lineWidth = 2;
    ctx.setLineDash([2, 4]);
    ctx.beginPath();
    track.forEach(([x, y], i) => (i ? ctx.lineTo(sx(x), sy(y)) : ctx.moveTo(sx(x), sy(y))));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#2f6fb0";
    for (const z of [300, 1000, 2000, 3500, 5000, 7500, 10000]) {
      const q = track.find((p) => p[2] >= z);
      if (!q) continue;
      // At each height, the wind there: an arrow the way it blows, longer the harder it blows.
      const [wx, wy] = airAt(b.air, z);
      const speed = Math.hypot(wx, wy);
      const [ax, ay] = [sx(q[0]), sy(q[1])];
      const [ux, uy] = [-wx / Math.max(0.1, speed), wy / Math.max(0.1, speed)];
      const long = 8 + speed * 2.2;
      ctx.strokeStyle = "#2f6fb0";
      ctx.lineWidth = 2;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax + ux * long, ay + uy * long);
      ctx.lineTo(ax + ux * long - (ux - uy) * 5, ay + uy * long - (uy + ux) * 5);
      ctx.moveTo(ax + ux * long, ay + uy * long);
      ctx.lineTo(ax + ux * long - (ux + uy) * 5, ay + uy * long - (uy - ux) * 5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ax, ay, 3, 0, 7);
      ctx.fill();
      ctx.fillText(`${meters(z)}, ${speed.toFixed(0)} m/s`, ax + 7, ay + 14);
    }
    const last = track[track.length - 1];
    if (top < BALLOON_BURST) {
      ctx.strokeStyle = "#fff";
      ctx.beginPath();
      ctx.arc(sx(last[0]), sy(last[1]), 5, 0, 7);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Lines toward rockets you have not found, and the rockets you know about.
  let row = 0;
  for (const r of state.rockets) {
    if (r.where === "pad") {
      // The rail's lean, as an arrow from the pad: at the pad you take hold of its end and pull.
      const [hx, hy] = leanHandle();
      const [px, py] = padSpot() ?? [0, 0];
      const hold = atPad() && !flying().length;
      if (hold) {
        ctx.strokeStyle = "rgba(88, 62, 150, 0.4)";
        ctx.lineWidth = 1;
        for (const deg of [5, 10, 15]) {
          ctx.beginPath();
          ctx.arc(sx(px), sy(py), deg * LEAN_PX, 0, 7);
          ctx.stroke();
        }
        ctx.fillStyle = "rgba(70, 48, 125, 0.9)";
        ctx.font = "10px system-ui";
        ctx.fillText("15°", sx(px) + 15 * LEAN_PX + 3, sy(py) + 3);
        ctx.font = "12px system-ui";
      }
      if (state.rail.tilt) {
        ctx.strokeStyle = "#5b3f9c";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sx(px), sy(py));
        ctx.lineTo(hx, hy);
        ctx.stroke();
      }
      if (hold) {
        ctx.fillStyle = "#5b3f9c";
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hx, hy, 7, 0, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#3f2a73";
        ctx.fillText(state.rail.tilt ? `leans ${state.rail.tilt}°` : "pull to lean the rail", hx + 11, hy - 8);
      }
    }
    if (r.where !== "ground" && r.where !== "air") continue;
    const lines = r.known ? [] : [...r.clues, ...(r.homing ? [{ kind: "beacon", x: r.homing[0], y: r.homing[1], az: r.homing[2], label: `${r.name}'s beacon, from here` }] : [])];
    for (const clue of lines) {
      const a = clue.az * DEG;
      const out = (120 + (row++ % 4) * 26) / view.s;
      ctx.strokeStyle = ctx.fillStyle = clue.kind === "seen" ? "#c7482b" : "#2f6fb0";
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(sx(clue.x), sy(clue.y));
      ctx.lineTo(sx(clue.x + Math.sin(a) * 12000), sy(clue.y + Math.cos(a) * 12000));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillText(clue.label, sx(clue.x + Math.sin(a) * out) + 6, sy(clue.y + Math.cos(a) * out) + 4);
    }
    if (r.where === "ground" && r.known) {
      ctx.strokeStyle = "#fff";
      ctx.fillStyle = r.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx(r.x), sy(r.y), 5.5, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = ink;
    }
  }

  for (const [x, y, r, t] of flashes) {
    const age = (performance.now() - t) / 700;
    if (age >= 1) continue;
    ctx.strokeStyle = `rgba(255, 255, 255, ${1 - age})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), r * view.s, 0, 7);
    ctx.stroke();
  }
  while (flashes.length && performance.now() - flashes[0][3] > 700) flashes.shift();

  // You.
  const you = state.you;
  if (you.to) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.moveTo(sx(you.x), sy(you.y));
    for (const q of [you.to, ...(you.path ?? [])]) ctx.lineTo(sx(q[0]), sy(q[1]));
    ctx.stroke();
    ctx.setLineDash([]);
    for (const q of [you.to, ...(you.path ?? [])]) {
      ctx.beginPath();
      ctx.arc(sx(q[0]), sy(q[1]), 3, 0, 7);
      ctx.stroke();
    }
  }
  const onIt = onPad();
  const spot = padSpot();
  if (onIt && spot && !flying().length) {
    const [px, py] = spot;
    const d = Math.hypot(you.x - px, you.y - py);
    const reach = Math.min(d, wireLength());
    const [ex, ey] = d > 0.5 ? [px + ((you.x - px) / d) * reach, py + ((you.y - py) / d) * reach] : [px, py];
    {
      // The launch wire: it lies slack on the grass until you have walked it out, and ends in the controller you hold.
      const slack = clamp(1 - d / wireLength(), 0, 1);
      const [ax, ay, bx, by] = [sx(px), sy(py), sx(ex), sy(ey)];
      const long = Math.hypot(bx - ax, by - ay) || 1;
      const sag = slack * Math.min(40, long * 0.5);
      const [mx, my] = [(ax + bx) / 2 - ((by - ay) / long) * sag, (ay + by) / 2 + ((bx - ax) / long) * sag];
      for (const [color, width, dash] of [["#3a2f25", 3, []], ["#e0a526", 1.4, [5, 5]]] as const) {
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.setLineDash([...dash]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(mx, my, bx, by);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      if (d > 3) {
        ctx.fillStyle = "#e0a526";
        ctx.strokeStyle = "#3a2f25";
        ctx.lineWidth = 1.5;
        ctx.fillRect(bx - 6, by + 5, 12, 8);
        ctx.strokeRect(bx - 6, by + 5, 12, 8);
        ctx.fillStyle = "#c7482b";
        ctx.beginPath();
        ctx.arc(bx, by + 9, 2.2, 0, 7);
        ctx.fill();
      }
    }
    {
      // Where the wire lets you stand, and the blast area inside it: keep out while it fires.
      const keep = MOTORS[onIt.motor].keep;
      if (wireLength() > keep) {
        ctx.fillStyle = d >= keep && d <= wireLength() + 0.5 ? "rgba(61, 138, 85, 0.22)" : "rgba(61, 138, 85, 0.1)";
        ctx.beginPath();
        ctx.arc(sx(px), sy(py), wireLength() * view.s, 0, 2 * Math.PI);
        ctx.moveTo(sx(px) + keep * view.s, sy(py));
        ctx.arc(sx(px), sy(py), keep * view.s, 0, 2 * Math.PI, true);
        ctx.fill("evenodd");
        ctx.strokeStyle = "rgba(61, 138, 85, 0.6)";
        ctx.beginPath();
        ctx.arc(sx(px), sy(py), wireLength() * view.s, 0, 7);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(199, 72, 43, ${d > 3 ? 0.07 + 0.09 * (0.5 + 0.5 * Math.sin(performance.now() / 420)) : 0.07})`;
      ctx.strokeStyle = "rgba(199, 72, 43, 0.5)";
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(sx(px), sy(py), keep * view.s, 0, 7);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      if (keep * view.s > 30) {
        ctx.fillStyle = "rgba(160, 55, 30, 0.8)";
        ctx.font = "11px system-ui";
        ctx.textAlign = "center";
        ctx.fillText("blast area", sx(px), sy(py) - keep * view.s - 5);
        ctx.textAlign = "left";
      }
    }
  }
  if (flying().length && !Number.isNaN(view3.yaw)) {
    // The part of the sky the launch view shows, as a wedge from where you stand.
    const reach = 45 + 110 * Math.cos(view3.pitch * DEG) ** 2;
    const from = (view3.yaw - 50 - 90) * DEG;
    const to = (view3.yaw + 50 - 90) * DEG;
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.strokeStyle = "rgba(43, 42, 38, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx(you.x), sy(you.y));
    ctx.arc(sx(you.x), sy(you.y), reach, from, to);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx(you.x), sy(you.y), 5, 0, 7);
  ctx.fill();
  ctx.stroke();
  for (const r of carried()) {
    ctx.fillStyle = r.color;
    ctx.fillRect(sx(you.x) + 5 + carried().indexOf(r) * 5, sy(you.y) - 9, 3, 12);
  }
  ctx.fillStyle = ink;
  ctx.fillText("you", sx(you.x) + 8, sy(you.y) - 10);

  // Wind where you are, and a scale.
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
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx - Math.sin(to) * size, cy + Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to) * size, cy - Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to - 0.5) * (size - 9), cy - Math.cos(to - 0.5) * (size - 9));
  ctx.moveTo(cx + Math.sin(to) * size, cy - Math.cos(to) * size);
  ctx.lineTo(cx + Math.sin(to + 0.5) * (size - 9), cy - Math.cos(to + 0.5) * (size - 9));
  ctx.stroke();
  if (!dark()) {
    // And the wind high up, read off the clouds: a paler arrow.
    const hi = (w.upDir + 180) * DEG;
    const big = Math.min(38, 8 + w.upSpeed * 1.5);
    ctx.strokeStyle = "rgba(47, 111, 176, 0.75)";
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx - Math.sin(hi) * big, cy + Math.cos(hi) * big);
    ctx.lineTo(cx + Math.sin(hi) * big, cy - Math.cos(hi) * big);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(hi - 0.5) * (big - 8), cy - Math.cos(hi - 0.5) * (big - 8));
    ctx.lineTo(cx + Math.sin(hi) * big, cy - Math.cos(hi) * big);
    ctx.lineTo(cx + Math.sin(hi + 0.5) * (big - 8), cy - Math.cos(hi + 0.5) * (big - 8));
    ctx.stroke();
  }
  ctx.fillStyle = ink;
  ctx.fillText(`${w.speed.toFixed(0)} m/s`, cx, cy + 56);
  if (!dark()) {
    ctx.fillStyle = "#2f6fb0";
    ctx.fillText(`clouds ${w.upSpeed.toFixed(0)} m/s`, cx, cy + 71);
    ctx.fillStyle = ink;
  }
  const bar = [100, 200, 500, 1000, 2000, 5000].find((m) => m * view.s > 70) ?? 5000;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W - 20 - bar * view.s, H - 18);
  ctx.lineTo(W - 20, H - 18);
  ctx.stroke();
  ctx.fillText(meters(bar), W - 20 - (bar * view.s) / 2, H - 24);
  if (dark()) {
    ctx.fillStyle = "rgba(20, 24, 50, 0.35)";
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------- Drawing: the sky from the pad ----------

const sky = $<HTMLCanvasElement>("sky");
// The launch as you see it: you face the rocket, the land's skyline along the bottom, and you turn
// and look up to follow it.
const SKY_W = 450;
const SKY_H = 300;
const view3 = { yaw: NaN, pitch: 0 };
let skyline: { x: number; y: number; rise: Float32Array } | null = null;
/** How high the land and the trees stand against the sky from where you are, in degrees, for each degree of bearing. */
function skylineFrom(x: number, y: number) {
  const eye = elevAt(x, y) + 1.7;
  const rise = new Float32Array(360);
  for (let a = 0; a < 360; a++) {
    const dx = Math.sin(a * DEG);
    const dy = Math.cos(a * DEG);
    let top = -2;
    for (let d = 20; d < 6000; d += d < 300 ? 10 : 30) {
      const k = cellOf(x + dx * d, y + dy * d);
      const h = elev[k] + (kinds[k] === FOREST ? TREES : 0) - eye;
      top = Math.max(top, Math.atan2(h, d) / DEG);
    }
    rise[a] = top;
  }
  return { x, y, rise };
}
function drawSky(f: Fl) {
  const g = sky.getContext("2d")!;
  const you = state.you;
  if (!skyline || Math.hypot(skyline.x - you.x, skyline.y - you.y) > 40) skyline = skylineFrom(you.x, you.y);
  // Turn toward the rocket, and look up at it, without jerking about.
  // Before ignition it stands on the pad, low on the skyline.
  const [fx, fy] = f.from ?? [0, 0];
  // Until it has climbed clear of the pad, it is seen standing on the pad.
  const onThePad = !!f.wait || !f.trail.length;
  const last = onThePad ? [bearing(fx - you.x, fy - you.y), (Math.atan2(fromElev(f) + 1 - elevAt(you.x, you.y) - 1.7, Math.max(1, Math.hypot(fx - you.x, fy - you.y))) / DEG), 1] : f.trail[f.trail.length - 1];
  const wantYaw = last ? last[0] : state.rail.az;
  const el0 = last ? last[1] : 0;
  if (Number.isNaN(view3.yaw) || f.t < 0.2) {
    view3.yaw = wantYaw;
    view3.pitch = 0;
  }
  // You turn toward it, quickly when it is near the edge; high up you look up at it instead,
  // and turn less, since near overhead its bearing swings about while it hardly moves.
  const turn = ((wantYaw - view3.yaw + 540) % 360) - 180;
  const steady = Math.max(0.15, Math.cos(el0 * DEG));
  view3.yaw = (view3.yaw + turn * (Math.abs(turn) > 35 ? 0.3 : 0.12) * steady + 360) % 360;
  view3.pitch += (clamp(el0 - 35, 0, 70) - view3.pitch) * 0.1;
  const yaw = view3.yaw * DEG;
  const pitch = view3.pitch * DEG;
  const fwd = [Math.sin(yaw) * Math.cos(pitch), Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch)];
  const right = [Math.cos(yaw), -Math.sin(yaw), 0];
  const upv = [-Math.sin(yaw) * Math.sin(pitch), -Math.cos(yaw) * Math.sin(pitch), Math.cos(pitch)];
  const focal = SKY_W / 2 / Math.tan(50 * DEG);
  const cy = SKY_H * 0.82; // where the middle of your gaze falls: low, so that more sky shows
  const at = (az: number, el: number): [number, number] | null => {
    const d = [Math.sin(az * DEG) * Math.cos(el * DEG), Math.cos(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG)];
    const ahead = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    if (ahead < 0.1) return null;
    const x = SKY_W / 2 + (focal * (d[0] * right[0] + d[1] * right[1])) / ahead;
    const y = cy - (focal * (d[0] * upv[0] + d[1] * upv[1] + d[2] * upv[2])) / ahead;
    return x < -40 || x > SKY_W + 40 || y < -40 || y > SKY_H + 300 ? null : [x, y];
  };
  const sky0 = g.createLinearGradient(0, 0, 0, SKY_H);
  sky0.addColorStop(0, "#6fa3d2");
  sky0.addColorStop(1, "#d6e7f2");
  g.fillStyle = sky0;
  g.fillRect(0, 0, SKY_W, SKY_H);
  // The skyline, and the compass along it.
  const half = 62;
  g.fillStyle = "#56704c";
  g.beginPath();
  let started = false;
  for (let o = -half; o <= half; o++) {
    const az = (view3.yaw + o + 360) % 360;
    const p = at(az, skyline.rise[Math.round(az) % 360]);
    if (!p) continue;
    if (started) g.lineTo(p[0], p[1]);
    else g.moveTo(p[0], p[1]);
    started = true;
  }
  g.lineTo(SKY_W + 10, SKY_H + 10);
  g.lineTo(-10, SKY_H + 10);
  g.fill();
  g.fillStyle = "#f4f1e8";
  g.font = "11px system-ui";
  g.textAlign = "center";
  for (let c = 0; c < 8; c++) {
    const az = c * 45;
    if (Math.abs(((az - view3.yaw + 540) % 360) - 180) > half) continue;
    const p = at(az, 0);
    if (p && p[1] < SKY_H + 4) g.fillText(["N", "NE", "E", "SE", "S", "SW", "W", "NW"][c], p[0], Math.min(SKY_H - 8, p[1] + 16));
  }
  // Where you have seen it go.
  g.strokeStyle = "rgba(255,255,255,0.9)";
  g.lineWidth = 2;
  g.beginPath();
  let pen = false;
  let lastPt: [number, number] | null = null;
  const eyeZ = elevAt(you.x, you.y) + 1.7 - fromElev(f);
  for (const q of onThePad ? [] : f.samples) {
    const p = q[5] ? at(bearing(q[1] - you.x, q[2] - you.y), Math.atan2(q[3] - eyeZ, Math.max(1, Math.hypot(q[1] - you.x, q[2] - you.y))) / DEG) : null;
    lastPt = p;
    if (!p) {
      pen = false;
      continue;
    }
    if (pen) g.lineTo(p[0], p[1]);
    else g.moveTo(p[0], p[1]);
    pen = true;
  }
  g.stroke();
  const now = onThePad || !last ? last : [bearing(f.p[0] - you.x, f.p[1] - you.y), Math.atan2(f.p[2] + fromElev(f) - elevAt(you.x, you.y) - 1.7, Math.max(1, Math.hypot(f.p[0] - you.x, f.p[1] - you.y))) / DEG, last[2]];
  if (now && !onThePad && now[2]) {
    const q = at(now[0], now[1]);
    if (q && pen) {
      g.beginPath();
      const r0 = lastPt;
      if (r0) {
        g.moveTo(r0[0], r0[1]);
        g.lineTo(q[0], q[1]);
        g.stroke();
      }
    }
  }
  const p = now && now[2] ? at(now[0], now[1]) : null;
  if (p) {
    const [x, y] = p;
    const r = rocketOf(f.rocket);
    if (!f.wait && f.t < MOTORS[f.motor].burn) {
      g.fillStyle = "#ffb02e";
      g.beginPath();
      g.arc(x, y + 5, 5, 0, 7);
      g.fill();
    }
    if (f.chute === "open" || f.chute === "drogue") {
      g.strokeStyle = r.color;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y - 3, f.chute === "drogue" || r.chute === 1 ? 4 : 8, Math.PI, 0);
      g.stroke();
    }
    // Outlined in white, so that a dark or green rocket shows against the trees.
    g.fillStyle = r.color;
    g.strokeStyle = "#fff";
    g.lineWidth = 1.5;
    g.beginPath();
    if (onThePad) g.rect(x - 2, y - 11, 4, 12);
    else g.arc(x, y, 3.5, 0, 7);
    g.fill();
    g.stroke();
    if (onThePad) {
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.font = "11px system-ui";
      g.textAlign = "center";
      g.fillText("on the pad", x, y - 16);
    }
  } else if (last) {
    // Out of view: an arrow at the edge toward where it was last.
    g.font = "16px system-ui";
    const off = ((last[0] - view3.yaw + 540) % 360) - 180;
    g.fillStyle = "#2b2a26";
    g.textAlign = off < 0 ? "left" : "right";
    g.fillText(off < 0 ? "\u2190" : "\u2192", off < 0 ? 6 : SKY_W - 6, 20);
  }
  if (f.wait) {
    g.fillStyle = "rgba(255,255,255,0.95)";
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 3;
    g.font = "bold 64px system-ui";
    g.textAlign = "center";
    g.strokeText(String(Math.ceil(f.wait / 0.5)), SKY_W / 2, SKY_H * 0.42);
    g.fillText(String(Math.ceil(f.wait / 0.5)), SKY_W / 2, SKY_H * 0.42);
  }
  // Straight overhead, marked once you look up far enough to see it.
  const top = at(0, 90);
  if (top && top[1] > 0) {
    g.strokeStyle = "rgba(255,255,255,0.8)";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(top[0] - 7, top[1]);
    g.lineTo(top[0] + 7, top[1]);
    g.moveTo(top[0], top[1] - 7);
    g.lineTo(top[0], top[1] + 7);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.9)";
    g.font = "11px system-ui";
    g.textAlign = "left";
    g.fillText("straight up", top[0] + 9, top[1] + 4);
  }
  if (view3.pitch > 20) {
    g.fillStyle = "rgba(43,42,38,0.7)";
    g.font = "11px system-ui";
    g.textAlign = "left";
    g.fillText("Looking up", 6, SKY_H - 8);
  }
  if (f.beacon !== null) {
    const q = at(f.beacon, 0);
    if (q) {
      g.fillStyle = "#2f6fb0";
      g.beginPath();
      g.arc(q[0], q[1], 5, 0, 7);
      g.fill();
    }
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
  for (const speck of s.specks ?? []) {
    g.fillStyle = speck.big ? "#f4f1e8" : speck.color;
    g.beginPath();
    g.arc(speck.x, speck.y, (speck.big ? 3 : 1.6) / k, 0, 7);
    g.fill();
    g.fillStyle = speck.color;
    g.beginPath();
    g.arc(speck.x, speck.y, 1.2 / k, 0, 7);
    g.fill();
  }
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
  g.fillText(`${Math.round(end)} s`, w - 48, h - 8);
  g.fillText("0 s", 44, h - 8);
  const peak = f.samples.reduce((best, q) => (q[3] > best[3] ? q : best));
  const quick = f.samples.reduce((best, q) => (q[4] > best[4] ? q : best));
  g.beginPath();
  g.arc(x(peak[0]), y(peak[3], top), 4, 0, 7);
  g.fill();
  g.textAlign = x(peak[0]) > w - 150 ? "right" : "left";
  g.fillText(`top, ${Math.round(peak[0])} s`, x(peak[0]) + (g.textAlign === "left" ? 8 : -8), y(peak[3], top) + 4);
  g.fillStyle = "#c7482b";
  g.beginPath();
  g.arc(x(quick[0]), y(quick[4], fast), 3.5, 0, 7);
  g.fill();
  g.textAlign = "left";
  g.fillText(`fastest, ${Math.round(quick[4])} m/s`, x(quick[0]) + 8, y(quick[4], fast) + 30);
  if (f.land) {
    g.textAlign = "right";
    g.fillText(`hit the ground at ${Math.round(f.land.speed)} m/s`, w - 54, h - 34);
  }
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
/** What has to be done at the workbench before a flown rocket can fly again. */
const needs = (r: Rocket) => {
  if (r.ready) return "ready to fly";
  if (r.parts.body === "crushed") return "a wreck";
  const bits = condition(r, r.parts);
  return `needs a refit: a new motor${r.chute ? ", the parachute repacked" : ""}${bits === "in good shape" ? "" : `; ${bits}`}`;
};
const condition = (r: Rocket, p: Parts) => {
  const bits: string[] = [];
  if (p.body !== "ok") bits.push(`body ${p.body}`);
  if (p.fins !== "ok") bits.push(p.fins === "missing" ? "a fin missing" : "fins cracked");
  if (r.chute && p.chute !== "ok") bits.push(p.chute === "packed" ? "parachute never came out" : `${CHUTES[r.chute].name.toLowerCase()} torn`);
  for (const k of CARGO_KEYS) if (r[k] && p[k] !== "ok") bits.push(`${CARGO[k].name.toLowerCase()} ${p[k]}`);
  return bits.length ? bits.join(", ") : "in good shape";
};


const act = (name: string, v: number | string, label: string, more = "") =>
  `<button data-act="${name}" data-v="${v}" ${more}>${label}</button>`;
const dotOf = (r: Rocket) => `<span class="dot" style="background:${r.color}"></span>`;

/** How a rocket will fly, as swinging it on a string shows: the workbench does this for you. */
const steadiness = (m: number) =>
  m < 0.25 ? `<span class="bad">Swung on a string, it tumbles: it will cartwheel.</span>` : m < 0.45 ? "Swung on a string, it wobbles: it will fly, but not quite straight." : "Swung on a string, it points straight.";

// ---------- The workshop, as a place: the shelf, the bench with the rocket on it, the stores ----------

type Spec = Pick<Rocket, "color" | "fins" | "chute" | "cam" | "alt" | "bea" | "ballast" | "motor">;
const INK = "#2b2a26";
/** A rocket standing nose up, as a drawing 200 wide and 470 tall. */
function rocketSVG(d: Spec, opts: { marks?: boolean; parts?: Parts } = {}) {
  const len = [36, 60, 92, 132][d.motor];
  const wide = [14, 18, 24, 26][d.motor];
  const p = opts.parts;
  const crushed = p?.body === "crushed";
  const finPts = d.fins ? "78,326 40,428 78,404" : "78,358 48,424 78,408";
  const fins = p?.fins === "missing" ? `<polygon points="${finPts}" fill="${d.color}" stroke="${INK}" stroke-width="2"/>`
    : `<polygon points="${finPts}" fill="${d.color}" stroke="${INK}" stroke-width="2"/><polygon points="${finPts}" fill="${d.color}" stroke="${INK}" stroke-width="2" transform="translate(200,0) scale(-1,1)"/>`;
  const cargo = [
    d.alt ? `<g><circle cx="100" cy="112" r="9" fill="#f6f1e3" stroke="${INK}" stroke-width="1.5"/><line x1="100" y1="112" x2="105" y2="106" stroke="#c7482b" stroke-width="2"/></g>` : "",
    d.cam ? `<g><rect x="88" y="126" width="24" height="18" rx="2" fill="#3a3a3a" stroke="${INK}"/><circle cx="100" cy="135" r="5.5" fill="#8fb7d6" stroke="#111"/></g>` : "",
    d.bea ? `<g><rect x="92" y="150" width="16" height="12" fill="#2f6fb0" stroke="${INK}"/><path d="M100 150 v-7 M95 145 q5 -6 10 0" fill="none" stroke="${INK}" stroke-width="1.5"/></g>` : "",
  ].join("");
  const chute =
    d.chute === 0 ? ""
    : d.chute === 1 ? `<path d="M88 186 q12 8 0 16 q-12 8 0 16 q12 8 0 16" fill="none" stroke="#e0a526" stroke-width="5" stroke-linecap="round"/>`
    : `<path d="M${100 - 8 - d.chute * 3} 232 a${8 + d.chute * 3} ${22 + d.chute * 5} 0 0 1 ${16 + d.chute * 6} 0 z" fill="#f2efe6" stroke="${INK}" stroke-width="1.5"/>${d.chute === 4 ? `<circle cx="100" cy="186" r="5" fill="#f2efe6" stroke="${INK}"/>` : ""}`;
  const weight = d.ballast ? `<circle cx="100" cy="${78 - d.ballast / 40}" r="${4 + d.ballast / 45}" fill="#4a4a4a" stroke="${INK}"/>` : "";
  // The balance: the weight has to sit ahead of where the air pushes, or it tumbles.
  const m = marginOf(d, d.motor);
  const push = d.fins ? 330 : 300;
  const heavy = clamp(push - m * 85, 70, 415);
  const marks = !opts.marks ? "" : `
    <g font-family="system-ui" font-size="11">
      <line x1="40" y1="${push}" x2="78" y2="${push}" stroke="#2f6fb0" stroke-width="1.5"/><circle cx="34" cy="${push}" r="6" fill="none" stroke="#2f6fb0" stroke-width="2"/>
      <text x="4" y="${push + 18}" fill="#2f6fb0">air</text>
      <line x1="40" y1="${heavy}" x2="78" y2="${heavy}" stroke="${m < 0.25 ? "#c7482b" : INK}" stroke-width="1.5"/>
      <circle cx="34" cy="${heavy}" r="6" fill="${m < 0.25 ? "#c7482b" : INK}"/><path d="M34 ${heavy - 6} v12 M28 ${heavy} h12" stroke="#fff" stroke-width="1.5"/>
      <text x="4" y="${heavy - 10}" fill="${m < 0.25 ? "#c7482b" : INK}">weight</text>
    </g>`;
  return `<svg viewBox="0 0 200 470" xmlns="http://www.w3.org/2000/svg">
    ${fins}
    <path d="M78 90 Q100 -14 122 90 Z" fill="${d.color}" stroke="${INK}" stroke-width="2"/>
    <rect x="78" y="90" width="44" height="330" fill="${d.color}" stroke="${INK}" stroke-width="2"/>
    <rect x="84" y="98" width="32" height="70" rx="3" fill="rgba(255,255,255,0.75)" stroke="${INK}"/>
    <rect x="84" y="176" width="32" height="64" rx="3" fill="rgba(255,255,255,0.45)" stroke="${INK}" stroke-dasharray="3 3"/>
    ${cargo}${chute}${weight}
    <rect x="${100 - wide / 2}" y="${420 - len}" width="${wide}" height="${len}" fill="#5a5750" stroke="${INK}" stroke-width="1.5"/>
    <path d="M${100 - wide / 2 + 2} 420 l-4 ${10 + d.motor * 3} h${wide + 4} l-4 -${10 + d.motor * 3} z" fill="#3a3834" stroke="${INK}"/>
    ${p && p.body !== "ok" ? `<path d="M80 ${crushed ? 150 : 270} l14 10 l-8 12 l16 12 l-10 14 l18 10" fill="none" stroke="${INK}" stroke-width="${crushed ? 4 : 2}"/>` : ""}
    ${marks}
  </svg>`;
}
/** Swung around on a string: a steady rocket points along its path, a poor one wobbles or tumbles. */
function swingSVG(m: number) {
  const kind = m < 0.25 ? "tumble" : m < 0.45 ? "wobble" : "steady";
  return `<svg class="swing" viewBox="-50 -50 100 100"><circle r="36" fill="none" stroke="#b9ae93" stroke-dasharray="2 4"/>
    <g class="around"><line x1="0" y1="0" x2="0" y2="-36" stroke="${INK}" stroke-width="0.8"/>
      <g transform="translate(0,-36)"><g class="${kind}"><path d="M-13 0 h20 l6 0 l-6 -3 h-20 z M-13 -3 l-5 -4 v11 l5 -4" fill="${kind === "tumble" ? "#c7482b" : INK}"/></g></g></g>
    <circle r="2.5" fill="${INK}"/></svg>`;
}

function shopHTML() {
  const base = benched();
  const d = state.draft;
  const items = bill(d);
  const cost = draftCost(d);
  const full = carried().length >= 2;
  const mini = (r: Rocket) => `<div class="mini">${rocketSVG(r, { parts: r.parts })}</div>`;
  const state1 = (r: Rocket) => r.fl ? "flown, not opened" : r.parts.body === "crushed" ? "a wreck" : r.ready ? "ready" : "needs a refit";
  const slot = (r: Rocket) => `<div class="slot pick ${d.base === r.id ? "on" : ""}" data-act="base" data-v="${r.id}">
      ${mini(r)}<b>${r.name}</b><span class="${r.ready ? "good" : "dim"}">${state1(r)}</span></div>`;
  const shelf = state.rockets.filter((r) => r.where === "shelf");
  // A part the rocket already has costs nothing; a part just unlocked carries a small dot.
  const chip = (group: string, v: number | string, label: string, on: boolean, price = "") =>
    choice(group, v, `${label}${state.fresh?.includes(`${group}:${v}`) ? `<i class="new"></i>` : ""}`, on, has(d, group, v) ? (group === "motor" ? "fitted" : "have it") : price);
  const sealed = !!base && (!!base.fl || base.parts.body === "crushed");
  const ready = !!base && base.ready && !cost;
  return `
    <div class="shop-col shelf">
      <h3>In your hands</h3>
      <div class="slots">${carried().map(slot).join("") || `<span class="dim">Nothing</span>`}</div>
      <h3>Shelf</h3>
      <div class="slots">${shelf.map(slot).join("")}
        ${state.rockets.filter((r) => r.where === "ground" && !r.known).map((r) => `<div class="slot lost"><div class="mini">${rocketSVG(r)}</div><b>${r.name}</b><span class="dim">out there, not found</span>${act("stop", r.id, "Give it up")}</div>`).join("")}
        <div class="slot pick ${d.base === null ? "on" : ""}" data-act="base" data-v="new"><div class="mini kit">kit</div><b>New kit</b><span class="dim">$${KIT_COST}</span></div>
      </div>
    </div>
    <div class="shop-col bench">
      <div class="paint"><input type="text" id="name" maxlength="18" ${sealed ? "disabled" : ""}>
        ${sealed ? "" : COLORS.map((c) => `<button class="swatch ${d.color === c ? "on" : ""}" style="background:${c}" data-act="color" data-v="${c}"></button>`).join("")}</div>
      <div class="rocket">${rocketSVG(sealed ? base! : d, { marks: !sealed, parts: base && !base.ready ? base.parts : undefined })}
        ${sealed ? `<div class="chips" style="top:30%"><p class="dim">${base!.fl ? "Back from its flight, and not opened yet. Open it up to read what it recorded and see what the landing did to it." : "A wreck. It will not fly again."}</p></div>` : `
        <div class="chips" style="top:6%">${BALLASTS.map(([b, n]) => state.best >= n || d.ballast === b ? chip("ballast", b, b ? `${b} g` : "No weight", d.ballast === b) : "").join("")}</div>
        <div class="chips" style="top:23%">${CARGO_KEYS.map((k) => state.best >= CARGO_NEEDS[k] || d[k] ? chip("cargo", k, CARGO[k].name, d[k], `$${CARGO[k].cost}`) : "").join("")}</div>
        <div class="chips" style="top:40%">${CHUTES.map((c, i) => state.best >= CHUTE_NEEDS[i] || d.chute === i ? chip("chute", i, c.name, d.chute === i, c.cost ? `$${c.cost}` : "") : "").join("")}</div>
        <div class="chips" style="top:66%">${FINS.map((f, i) => chip("fins", i, `${f.name} fins`, d.fins === i, `$${f.cost}`)).join("")}</div>
        <div class="chips" style="top:82%">${MOTORS.map((x, i) => state.best >= x.needs ? chip("motor", i, x.name, d.motor === i, `${x.thrust} N for ${x.burn} s, $${x.cost}`) : "").join("")}</div>`}
      </div>
    </div>
    <div class="shop-col till">
      ${sealed ? "" : `<div class="swing-box" title="Swung on a string: does it point straight?">${swingSVG(marginOf(d, d.motor))}</div>
      <div class="scale">${Math.round((dryMass(d) + MOTORS[d.motor].mass) * 1000)} g</div>`}
      ${base?.fl ? `<button class="go" data-act="open" data-v="${base.id}">Open it up<em>30 min</em></button>`
        : sealed ? ""
        : ready ? `<button class="go" disabled>Ready to fly</button>`
        : `<button class="go" data-act="build" ${cost > state.money ? "disabled" : ""}>${base ? "Refit" : "Build"}<em>$${cost}, ${duration(draftTime(d))}</em></button>
           <ul class="bill">${items.map(([label, c]) => `<li><span>${label}</span><span>$${c}</span></li>`).join("")}</ul>`}
      ${base ? (base.where === "carried" ? act("drop", base.id, "Put it on the shelf") : act("take", base.id, "Take it with you", full ? "disabled" : "")) : ""}
      <h3>Stores</h3>
      ${act("buy", "flag", "Flag<em>$2</em>", state.money < 2 ? "disabled" : "")}
      ${state.best >= 300 && wireLength() < LONG_WIRE ? act("buy", "wire", `${LONG_WIRE} m launch wire${state.fresh?.includes("buy:wire") ? `<i class="new"></i>` : ""}<em>$${LONG_WIRE_COST}</em>`, state.money < LONG_WIRE_COST ? "disabled" : "") : ""}
      <h3>Bed</h3>
      ${act("sleep", 0, "Sleep until morning")}
    </div>
    <button class="shut" data-act="outside" title="Close (Esc)">&times;</button>
    <div class="shop-log">${historyHTML()}</div>`;
}

function workbenchHTML() {
  const d = state.draft;
  const fit = state.rockets.filter((r) => (r.where === "shelf" || r.where === "carried") && !r.fl && r.parts.body !== "crushed");
  const cost = draftCost(d);
  return `
    <h3>Workbench</h3>
    <div class="row"><span>Start from</span><div class="many">
      ${choice("base", "new", "A new kit", d.base === null, `$${KIT_COST}`)}
      ${fit.map((r) => choice("base", r.id, r.name, d.base === r.id, "refit")).join("")}
    </div></div>
    <div class="row"><span>Name</span><div><input type="text" id="name" maxlength="18"></div></div>
    <div class="row"><span>Paint</span><div>
      ${COLORS.map((c) => `<button class="swatch ${d.color === c ? "on" : ""}" style="background:${c}" data-act="color" data-v="${c}"></button>`).join("")}
    </div></div>
    <div class="row"><span>Motor</span><div class="many">${MOTORS.map((x, i) => state.best >= x.needs ? choice("motor", i, x.name, d.motor === i, `$${x.cost}`) : "").join("")}</div></div>
    <div class="row"><span>Fins</span><div>${FINS.map((f, i) => choice("fins", i, f.name, d.fins === i, `$${f.cost}`)).join("")}</div></div>
    <div class="row"><span>Recovery</span><div>${CHUTES.map((c, i) => state.best >= CHUTE_NEEDS[i] || d.chute === i ? choice("chute", i, c.name, d.chute === i, c.cost ? `$${c.cost}` : "") : "").join("")}</div></div>
    <div class="row"><span>Carries</span><div>${CARGO_KEYS.map((k) => state.best >= CARGO_NEEDS[k] || d[k] ? choice("cargo", k, CARGO[k].name, d[k], `$${CARGO[k].cost}`) : "").join("")}</div></div>
    <div class="row"><span>Nose weight</span><div>${BALLASTS.map(([b, n]) => state.best >= n || d.ballast === b ? choice("ballast", b, b ? `${b} g` : "None", d.ballast === b) : "").join("")}</div></div>
    <p class="dim">Weighs ${Math.round(dryMass(d) * 1000)} g without its motor. ${steadiness(marginOf(d, d.motor))}${d.base !== null ? " Parts still good cost nothing." : ""}</p>
    <button class="go" data-act="build" ${cost > state.money ? "disabled" : ""}>${d.base === null ? "Build" : "Refit"} it: $${cost}, ${duration(draftTime(d))}</button>`;
}

function padHTML(r: Rocket) {
  const m = MOTORS[r.motor];
  return `
    <h3>${dotOf(r)}${r.name} is on the pad</h3>
    <p class="dim">${m.name} motor, ${FINS[r.fins].name.toLowerCase()} fins, ${CHUTES[r.chute].name.toLowerCase()}, carrying ${CARGO_KEYS.filter((k) => r[k]).map((k) => CARGO[k].name.toLowerCase()).join(", ") || "nothing"}${r.ballast ? `, ${r.ballast} g in the nose` : ""}. ${r.flights ? `Flown ${r.flights} time${r.flights > 1 ? "s" : ""}.` : "Never flown."}</p>
`;
}

function panelHTML(): string {
  const you = state.you;
  const hands = carried();
  const full = hands.length >= 2;
  const next = MARKS.find((mark) => state.best < mark);
  const prize = next ? unlocksAt(next) : [];
  let html = `<div class="mark">
      <div class="mark-head"><b>${next ? `Next mark: ${meters(next)}` : "Every mark reached"}</b><span>best ${state.best ? meters(state.best) : "none yet"}</span></div>
      ${next ? `<div class="cards">${prize.length ? prize.map((u) => `<div class="card"><b>${u.name}</b><span>${u.detail}</span></div>`).join("") : `<div class="card none">Nothing new yet</div>`}</div>
      <div class="how">Bring home an altimeter that measured it.</div>` : ""}
    </div>
    `;

  const b = state.balloon;
  if (b && dayOf(b.clock) === dayOf(state.clock)) {
    const top = balloonHeight(b);
    const rows = BALLOON_ROWS.filter((z) => z <= top);
    html += `<h3>Winds aloft</h3><p class="dim">${top < BALLOON_BURST ? `The balloon let go at ${clockText(b.clock)} is ${meters(top)} up and climbing.` : `From the balloon let go at ${clockText(b.clock)}, until it burst at ${meters(BALLOON_BURST)}.`}</p>
      <table class="aloft">${rows.map((z) => {
        const [wx, wy] = airAt(b.air, z);
        const speed = Math.hypot(wx, wy);
        const from = bearing(wx, wy);
        return `<tr><td>${z ? meters(z) : "Ground"}</td><td><span class="arrow" style="transform:rotate(${Math.round(from + 90)}deg)">&#8594;</span></td><td>${speed.toFixed(0)} m/s</td><td>from the ${compass(from)}</td></tr>`;
      }).join("")}</table>`;
  }
  if (state.best >= BALLOON_NEEDS) {
    const up = b && dayOf(b.clock) === dayOf(state.clock) && balloonHeight(b) < BALLOON_BURST;
    html += act("balloon", 0, up ? "A balloon is still climbing" : dark() ? "Too dark to follow a balloon" : `Let go a weather balloon: $${BALLOON_COST}`, `class="wide" ${up || dark() || state.money < BALLOON_COST ? "disabled" : ""}`);
  }

  if (hands.length || you.masts || you.flags || !padSpot()) {
    const nearHut = Math.hypot(you.x - HUT[0], you.y - HUT[1]) < 40;
    html += `<h3>You are carrying</h3><ul>
      ${!padSpot() ? `<li>The launch pad ${act("setpad", 0, nearHut ? "Too near the workshop" : kindAt(you.x, you.y) === WATER ? "Not in the water" : "Set it up here (30 min)", nearHut || kindAt(you.x, you.y) !== MEADOW && kindAt(you.x, you.y) !== ROCK ? "disabled" : "")}</li>` : ""}
      ${hands.map((r) => `<li>${dotOf(r)}<b>${r.name}</b>: ${r.fl ? "not opened since its flight" : needs(r)} ${atPad() && !onPad() && r.ready ? act("set", r.id, "Set on the pad") : act("drop", r.id, atHut() ? "Shelve" : "Put down")}</li>`).join("")}
      ${you.masts ? `<li>${you.masts} antenna mast${you.masts > 1 ? "s" : ""} ${act("mast", 0, "Set one up here")}</li>` : ""}
      ${you.flags ? `<li>${you.flags} flag${you.flags > 1 ? "s" : ""} ${act("flag", 0, "Plant one here")}</li>` : ""}
    </ul>`;
  }

  const flagsHere = state.flags.map((flag, i) => ({ flag, i })).filter(({ flag }) => nearYou(flag.x, flag.y, 14));
  const mastsHere = state.masts.map((m, i) => ({ m, i })).filter(({ m, i }) => i > 0 && nearYou(m[0], m[1], 14));
  if (flagsHere.length || mastsHere.length) {
    html += `<ul>${flagsHere.map(({ flag, i }) => `<li>A flag: ${flag.label} ${act("unflag", i, "Take it up")}</li>`).join("")}
      ${mastsHere.map(({ i }) => `<li>An antenna mast ${act("unmast", i, "Take it down")}</li>`).join("")}</ul>`;
  }

  if (atPad()) {
    const r = onPad();
    if (r) html += padHTML(r);
    else if (!flying().length) html += `<h3>The launch pad</h3>${act("takepad", 0, "Take the pad down and carry it (30 min)")}`;
    else {
      html += `<h3>The launch pad</h3>` + (hands.length
        ? hands.filter((q) => !q.ready).map((q) => `<p class="dim">${q.name} has to go back to the workshop before it can fly again: ${q.fl ? "open it up, then refit it" : needs(q).replace("needs a refit: ", "it needs ")}.</p>`).join("")
        : `<p class="dim">Empty. Bring a rocket from the workshop.</p>`);
    }
  }

  const out = state.rockets.filter((r) => r.where === "ground" && !r.known && (r.clues.length || r.homing));
  if (out.length) {
    html += `<h3>Not found yet</h3><ul>${out.map((r) => `<li>${dotOf(r)}<b>${r.name}</b> ${act("stop", r.id, "Stop looking")}</li>`).join("")}</ul>`;
  }
  html += `<button class="wide" data-act="wait">Wait an hour</button>`;
  return html;
}

function historyHTML() {
  return `
    ${state.flights.length ? `<h3>Flights</h3><ul>${state.flights.map((f, i) => {
      const top = f.altData ? `, ${meters(Math.max(...f.samples.map((q) => q[3])))} high` : "";
      const where = f.found ? `found ${meters(Math.hypot(...fromLaunch(f, f.land!.x, f.land!.y)))} to the ${compass(bearing(...fromLaunch(f, f.land!.x, f.land!.y)))}` : `<span class="bad">never found</span>`;
      return `<li><button data-act="view" data-v="${i}">${f.n || i + 1}</button> ${dotOf(f.snap)}<b>${f.snap.name}</b>, day ${f.day}${top}, ${where}${f.film && f.found ? ", film" : ""}</li>`;
    }).reverse().join("")}</ul>` : ""}
    ${state.firsts.length ? `<h3>Logbook</h3><ul>${state.firsts.map((line) => `<li>${line}</li>`).join("")}</ul>` : ""}
    ${state.wall.length ? `<h3>On the wall</h3><div class="wall">${state.wall.map((s, i) => `<figure><canvas width="150" height="150" data-wall="${i}"></canvas>${s.label}${s.known === false ? "" : `, ${meters(s.z)} up`}</figure>`).join("")}</div>` : ""}
    <button class="wide" data-act="new" style="margin-top:18px">${confirmNew ? "Really throw this game away?" : "Start over"}</button>`;
}

function reportHTML(f: Past) {
  const r = f.snap;
  const saw = `<h3>What was seen from the ground</h3><ul>${f.said.map((line) => `<li>${line}</li>`).join("")}</ul>`;
  const title = `Flight ${f.n || ""}: ${r.name}`;
  if (!f.found) {
    return `<h1>${title}, ${f.land && f.visible && sea[cellOf(f.land.x, f.land.y)] ? "lost at sea" : "never found"}</h1>
      <p>Day ${f.day}, on a ${MOTORS[f.motor].name.toLowerCase()} motor.</p>${saw}
      <button class="go" data-act="close">Close</button>`;
  }
  const p = f.parts!;
  const top = f.samples.reduce((best, q) => (q[3] > best[3] ? q : best));
  const part = (label: string, value: string, bad: boolean) => `<span class="part ${bad ? "bad" : "ok"}">${bad ? "&#10007;" : "&#10003;"} ${label}${bad ? `: ${value}` : ""}</span>`;
  return `
    <button class="shut" data-act="close" title="Close">&times;</button>
    <h1>${dotOf(r)}${r.name}<span class="dim"> flight ${f.n || ""}, day ${f.day}</span></h1>
    <p>What the flight left behind, now that ${r.name} is open on the bench: the state of its parts${r.alt ? ", what the altimeter recorded" : ""}${r.cam ? ", the film from the camera" : ""}, and where it came down.</p>
    <div class="cols">
      <div>
        <h3>What came back</h3>
        <canvas class="diagram" id="wreck" width="300" height="330"></canvas>
        <div class="parts">
          ${part("Body", p.body, p.body !== "ok")}
          ${part("Fins", p.fins === "missing" ? "one torn off" : "cracked", p.fins !== "ok")}
          ${r.chute ? part(CHUTES[r.chute].name, p.chute === "packed" ? "never came out" : "torn", p.chute !== "ok") : ""}
          ${CARGO_KEYS.filter((k) => r[k]).map((k) => part(CARGO[k].name, p[k], p[k] !== "ok")).join("")}
        </div>
        <p class="dim">${Object.entries(p).some(([k, v]) => v !== "ok" && v !== "none" && (k !== "chute" || r.chute)) ? "Broken parts are paid for again at the next refit." : "Nothing broke. A refit needs only a new motor."}</p>
      </div>
      <div>
        <h3>How high</h3>
        <div class="height">
          ${f.altData
            ? `<b>${meters(top[3])}</b><div class="rungs">${MARKS.map((m) => `<span class="${top[3] >= m ? "hit" : ""}">${meters(m)}</span>`).join("")}</div>`
            : `<b class="dim">? m</b><span class="dim">${r.alt ? "the altimeter gave nothing" : "no altimeter on board"}</span>`}
        </div>
        ${f.altData ? `<canvas class="trace" id="trace" width="520" height="210"></canvas>
          <p class="dim">From the altimeter: height in black and speed in red, from ignition to landing. Only a height read back here counts toward a mark.</p>` : `<p class="dim">Without a working altimeter nobody knows how high it went, and it cannot count toward a mark.</p>`}
        <div class="found"><div><h3>Where it came down</h3><canvas id="rose" width="190" height="190"></canvas>
          <p class="dim">Seen from above, the pad in the middle. The dashed arrow is the wind at the ground that day.</p></div>
          <div><h3>What you saw</h3><ul class="seen">${f.said.map((line) => `<li>${line}</li>`).join("")}</ul></div></div>
      </div>
    </div>
    ${f.film && f.stills.length
      ? `<h3>The film</h3><p class="dim">Pictures looking straight down. The land in them goes onto your map.</p><div class="film">${f.stills.map((q, i) => `<figure><canvas width="220" height="220" data-still="${i}"></canvas>${Math.round(q.t)} s${f.altData ? `, ${meters(q.z)} up` : ""}<br><button data-act="keep" data-v="${i}" ${state.wall.some((k) => k.t === q.t && k.label === q.label) ? "disabled" : ""}>Pin to the wall</button></figure>`).join("")}</div>`
      : r.cam ? `<p class="dim">The camera gave up nothing.</p>` : ""}`;
}

/** Where it was found, seen from above the pad: the way and the distance, the wind that day, the ground it lay on. */
function drawRose(canvas: HTMLCanvasElement, f: Past) {
  const g = canvas.getContext("2d")!;
  const c = canvas.width / 2;
  const [dx, dy] = fromLaunch(f, f.land!.x, f.land!.y);
  const d = Math.hypot(dx, dy);
  const ring = [100, 300, 1000, 3000, 10000].find((m) => m >= d) ?? 10000;
  const R = c - 22;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.font = "11px system-ui";
  g.textAlign = "center";
  g.strokeStyle = "#cfc5ab";
  g.fillStyle = "#fffaf0";
  g.beginPath();
  g.arc(c, c, R, 0, 7);
  g.fill();
  g.stroke();
  g.beginPath();
  g.arc(c, c, R / 2, 0, 7);
  g.stroke();
  g.fillStyle = "#7a705a";
  g.fillText("N", c, 14);
  g.textAlign = "left";
  g.fillText(meters(ring), c + R * 0.72, c + R * 0.72 + 12);
  g.textAlign = "center";
  // The wind at the ground when it flew.
  const w = (f.windDir + 180) * DEG;
  g.strokeStyle = "rgba(47, 111, 176, 0.7)";
  g.lineWidth = 2;
  g.setLineDash([4, 3]);
  g.beginPath();
  g.moveTo(c - Math.sin(w) * R * 0.9, c + Math.cos(w) * R * 0.9);
  g.lineTo(c - Math.sin(w) * R * 0.45, c + Math.cos(w) * R * 0.45);
  g.stroke();
  g.setLineDash([]);
  g.beginPath();
  g.moveTo(c - Math.sin(w - 0.25) * R * 0.56, c + Math.cos(w - 0.25) * R * 0.56);
  g.lineTo(c - Math.sin(w) * R * 0.45, c + Math.cos(w) * R * 0.45);
  g.lineTo(c - Math.sin(w + 0.25) * R * 0.56, c + Math.cos(w + 0.25) * R * 0.56);
  g.stroke();
  const [x, y] = [c + (dx / ring) * R, c - (dy / ring) * R];
  g.strokeStyle = "#2b2a26";
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(c, c);
  g.lineTo(x, y);
  g.stroke();
  g.fillStyle = "#9a9a94";
  g.beginPath();
  g.arc(c, c, 4, 0, 7);
  g.fill();
  g.fillStyle = f.snap.color;
  g.strokeStyle = "#fff";
  g.lineWidth = 2;
  g.beginPath();
  g.arc(x, y, 6, 0, 7);
  g.fill();
  g.stroke();
  g.fillStyle = "#2b2a26";
  g.fillText(`${meters(d)} away, ${f.inTree ? "in a tree" : f.land!.kind === WATER ? "in the shallows" : KIND_NAMES[f.land!.kind]}`, c, c + R + 16);
}

let confirmNew = false;
let viewing: number | null = null; // a flight whose report is open
function changed(el: HTMLElement, html: string) {
  const before = el.dataset.html;
  setHTML(el, html);
  return before !== html;
}
function render() {
  const h = hourOf(state.clock);
  const sun = (h - 6) / 14; // 0 at six in the morning, 1 at eight in the evening
  const sunX = 6 + clamp(sun, 0, 1) * 48;
  const sunY = 24 - Math.sin(clamp(sun, 0, 1) * Math.PI) * 18;
  setHTML($("hud"), `<svg viewBox="0 0 60 28" width="60" height="28"><path d="M4 25 h52" stroke="#8c7f62"/>
      ${dark() ? `<circle cx="30" cy="11" r="6" fill="#c9c4b0"/><circle cx="33" cy="9" r="5" fill="#f6f1e3"/>` : `<circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="5" fill="#e0a526" stroke="#b07a10"/>`}</svg>
    <b>Day ${dayOf(state.clock)}, ${clockText(state.clock)}</b><span class="money">$${Math.round(state.money)}</span>
    ${flying().length ? "" : act("wait", 0, "+1 h")}`);
  const next = MARKS.find((mark) => state.best < mark);
  const rung = (m: number) => 100 - ((Math.log(m) - Math.log(60)) / (Math.log(8000) - Math.log(60))) * 100;
  const flash = markFlash && performance.now() - markFlash.at < 12000 ? markFlash.mark : 0;
  setHTML($("ladder"), `<h4>Height marks</h4><div class="pole"><div class="climbed" style="top:${state.best ? clamp(rung(state.best), 0, 100) : 100}%"></div></div>
    ${MARKS.map((m) => `<div class="rung ${state.best >= m ? "done" : m === next ? "next" : ""} ${m === flash ? "flash" : ""}" style="top:${rung(m)}%"><i></i><b>${m === flash ? "reached! " : ""}${meters(m)}</b>
      ${m === next ? `<div class="cards"><span class="for">reach ${meters(m)} to get</span>${unlocksAt(m).map((u) => `<div class="card"><b>${u.name}</b><span>${u.detail}</span></div>`).join("")}</div>` : ""}</div>`).join("")}
    ${state.best ? `<div class="rung best" style="top:${clamp(rung(state.best), 0, 100)}%"><b>${meters(state.best)}</b></div>` : ""}`);

  // The door opens as you arrive, unless a rocket is waiting on the pad: then you are out here to launch it.
  const here = atHut() && !state.you.to;
  if (here && !wasHere) {
    shopShut = !!onPad();
    const back = carried().find((r) => r.fl) ?? carried()[0];
    if (back) state.draft = draftOf(back); // what you bring in goes onto the bench
  }
  wasHere = here;
  const inside = here && !shopShut && viewing === null && !flying().length;
  $("shop").style.display = inside ? "grid" : "none";
  if (inside && changed($("shop"), shopHTML())) {
    const name = document.getElementById("name") as HTMLInputElement | null;
    if (name) name.value = state.draft.name;
    for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas[data-wall]")) drawStill(c, state.wall[Number(c.dataset.wall)]);
  }
  const up = flying()[0];
  const held = inside ? "" : handsHTML();
  $("hands").style.display = held ? "flex" : "none";
  setHTML($("hands"), held);
  $("flight").style.display = up ? "block" : "none";
  if (up) {
    const f = up.fl!;
    drawSky(f);
    setHTML($("flight-text"), `<div class="said">${f.said.slice(-3).map((line) => `<div>${line}</div>`).join("")}</div>
      <div class="warps"><span class="clock">${dotOf(up)}${up.name} ${f.wait ? "" : `${Math.floor(f.t)} s`}</span>${[1, 4, 16, 64].map((x) => choice("warp", x, `${x}x`, state.warp === x)).join("")}</div>`);
  }
  const report = $("report");
  const past = viewing !== null ? state.flights[viewing] : null;
  report.style.display = past ? "flex" : "none";
  if (past && changed($("report-body"), reportHTML(past))) {
    const wreck = document.getElementById("wreck") as HTMLCanvasElement | null;
    if (wreck) {
      drawWreck(wreck, past.snap, past.parts!);
      if (past.altData) drawTrace($<HTMLCanvasElement>("trace"), past);
      drawRose($<HTMLCanvasElement>("rose"), past);
      for (const c of report.querySelectorAll<HTMLCanvasElement>("canvas[data-still]")) drawStill(c, past.stills[Number(c.dataset.still)]);
    }
  }
}

// ---------- Input ----------

document.addEventListener("pointerdown", (e) => {
  const button = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!button || (button as HTMLButtonElement).disabled) return;
  const name = button.dataset.act!;
  const v = button.dataset.v ?? "";
  const d = state.draft;
  const you = state.you;
  const r = rocketOf(Number(v));
  record("act", { act: name, v, ...(r ? { rocket: r.name, rocketAt: r.where === "ground" ? [Math.round(r.x), Math.round(r.y)] : r.where } : {}) });
  if (name !== "new") confirmNew = false;
  if (name === "walk" || name === "fetch" || name === "goto") you.path = [];
  if (state.fresh?.includes(`${name}:${v}`)) state.fresh = state.fresh.filter((k) => k !== `${name}:${v}`);
  if (name === "walk") {
    const spot = padSpot();
    if (v === "hut") you.to = [-24, 0];
    else if (spot) you.to = [spot[0] + 3, spot[1] - 3];
  }
  else if (name === "goto") you.to = [r.x, r.y];
  else if (name === "fetch") {
    you.to = [r.x, r.y];
    you.fetch = r.id;
  }
  else if (name === "drop") putDown(r);
  else if (name === "pickup") pickUp(r);
  else if (name === "take") r.where = "carried";
  else if (name === "outside") shopShut = true;
  else if (name === "enter") shopShut = false;
  else if (name === "set") {
    r.where = "pad";
    // Look closer: the wire and the blast area are a matter of meters.
    viewGoal = { cx: 0, cy: 0, s: clamp(170 / Math.max(wireLength(), MOTORS[r.motor].keep + 10), 0.5, 6) };
  } else if (name === "wireout") {
    // Walk out with the launch wire, away from the way the rail leans, or else toward the workshop.
    const [px, py] = padSpot() ?? [0, 0];
    const m = MOTORS[onPad()!.motor];
    const az = state.rail.tilt ? (state.rail.az + 180) * DEG : Math.atan2(HUT[0] - px, HUT[1] - py - 12);
    const out = Math.min(m.keep + 5, wireLength() - 1);
    you.to = [px + Math.sin(az) * out, py + Math.cos(az) * out];
  }
  else if (name === "unpad") r.where = "carried";
  else if (name === "open") {
    openUp(r);
    state.draft = draftOf(r);
  }
  else if (name === "stop") stopLooking(r);
  else if (name === "takepad" && atPad() && !onPad() && !flying().length) {
    state.pad = null;
    skip(30);
    say("Took the launch pad down. It goes up again wherever you set it.");
  } else if (name === "setpad" && !padSpot()) {
    state.pad = [you.x, you.y];
    skip(30);
    say(`Set up the launch pad ${whereText()}.`);
  } else if (name === "mast") {
    you.masts--;
    state.masts.push([you.x, you.y]);
    say(`Set up an antenna ${whereText()}.`);
  } else if (name === "flag") {
    you.flags--;
    state.flags.push({ x: you.x, y: you.y, label: (window.prompt("What should the flag say?") || "flag").slice(0, 24) });
  } else if (name === "unflag") {
    state.flags.splice(Number(v), 1);
    you.flags++;
  } else if (name === "unmast") {
    state.masts.splice(Number(v), 1);
    you.masts++;
  } else if (name === "buy" && v === "wire") {
    state.money -= LONG_WIRE_COST;
    state.wire = LONG_WIRE;
  } else if (name === "buy") {
    state.money -= v === "mast" ? 60 : 2;
    if (v === "mast") you.masts++;
    else you.flags++;
  } else if (name === "base") {
    if (v === "new") state.draft = kitDraft();
    else state.draft = draftOf(r);
    const input = document.getElementById("name") as HTMLInputElement | null;
    if (input) input.value = state.draft.name;
  } else if (name === "color") d.color = v;
  else if (name === "fins") d.fins = Number(v);
  else if (name === "chute") d.chute = Number(v);
  else if (name === "cargo") d[v as CargoKey] = !d[v as CargoKey];
  else if (name === "ballast") d.ballast = Number(v);
  else if (name === "build") build();
  else if (name === "sleep") sleep();
  else if (name === "wait") skip(60);
  else if (name === "balloon") {
    state.money -= BALLOON_COST;
    state.balloon = { clock: state.clock, x: you.x, y: you.y, air: airOf(state.clock) };
  }
  else if (name === "motor" && state.best >= MOTORS[Number(v)].needs) d.motor = Number(v);
  else if (name === "launch") launch();
  else if (name === "warp") state.warp = Number(v);
  else if (name === "keep") state.wall.push(state.flights[viewing!].stills[Number(v)]);
  else if (name === "view") viewing = Number(v);
  else if (name === "close") {
    viewing = null;
    unveil();
  }
  else if (name === "new") {
    if (confirmNew) {
      localStorage.removeItem(SAVE_KEY);
      localStorage.removeItem("rocket-field-1");
      noSave = true;
      location.reload();
      return;
    }
    confirmNew = true;
  }
  e.preventDefault();
  render();
});
document.addEventListener("change", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "rail-az" || el.id === "rail-tilt") record("rail", { lean: state.rail.tilt, leanToward: state.rail.az });
});
document.addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id === "name") state.draft.name = el.value;
  if (el.id === "rail-az") state.rail.az = Number(el.value);
  if (el.id === "rail-tilt") state.rail.tilt = Number(el.value);
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (viewing !== null) {
    viewing = null;
    unveil();
  } else if (atHut()) shopShut = !shopShut;
});
let drag: { x: number; y: number; moved: number } | null = null;
let leaning = false;
function leanTo(e: PointerEvent) {
  const [px, py] = padSpot() ?? [0, 0];
  const dx = e.clientX - sx(px);
  const dy = e.clientY - sy(py);
  const tilt = clamp(Math.round(Math.hypot(dx, dy) / LEAN_PX), 0, 15);
  state.rail.tilt = tilt;
  if (tilt) state.rail.az = (Math.round(bearing(dx, -dy) / 5) * 5) % 360;
}
map.addEventListener("pointerdown", (e) => {
  const [hx, hy] = leanHandle();
  if (onPad() && atPad() && !flying().length && Math.hypot(e.clientX - hx, e.clientY - hy) < 14) {
    leaning = true;
    map.setPointerCapture(e.pointerId);
    return;
  }
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
  map.setPointerCapture(e.pointerId);
});
map.addEventListener("pointermove", (e) => {
  const px = view.cx + (e.clientX - W / 2) / view.s;
  const py = view.cy - (e.clientY - H / 2) / view.s;
  const inside = Math.abs(px) < WORLD / 2 && Math.abs(py) < WORLD / 2;
  const level = inside ? know[cellOf(px, py)] : 0;
  $("hint").textContent =
    (level >= 2 ? `${KIND_NAMES[kindAt(px, py)]}, about ${Math.round(elevAt(px, py) / 10) * 10} m above the sea${level < 4 ? ", known roughly" : ""}`
    : level === 1 ? "seen only from far off" : inside && hid[cellOf(px, py)] ? "out of sight from where you have stood" : "unknown land") + ". Click to walk there, shift-click to add a stop.";
  if (leaning) leanTo(e);
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  drag.x = e.clientX;
  drag.y = e.clientY;
});
map.addEventListener("pointerup", (e) => {
  if (leaning) {
    leaning = false;
    record("rail", { lean: state.rail.tilt, leanToward: state.rail.az });
    return;
  }
  if (drag && drag.moved <= 4) {
    const x = view.cx + (e.clientX - W / 2) / view.s;
    const y = view.cy - (e.clientY - H / 2) / view.s;
    const edge = WORLD / 2 - 50;
    const stop = [clamp(x, -edge, edge), clamp(y, -edge, edge)];
    if (e.shiftKey && state.you.to) (state.you.path ??= []).push(stop);
    else {
      state.you.to = stop;
      state.you.path = [];
    }
    state.you.fetch = null;
    record("walk", { to: state.you.to.map(Math.round), known: know[cellOf(x, y)], zoom: r1(view.s * 1000) / 1000 });
  }
  drag = null;
});
document.addEventListener("wheel", (e) => {
  if ((e.target as HTMLElement).closest("#shop, #report")) return;
  e.preventDefault();
  viewGoal = null;
  view.s = clamp(view.s * Math.exp(-e.deltaY * 0.0015), MIN_SCALE, 6);
}, { passive: false });
window.addEventListener("resize", resize);
let noSave = false;
window.addEventListener("pagehide", () => {
  flushFilm();
  if (!noSave) save();
});
setInterval(() => {
  if (!noSave) save();
}, 2000);

// ---------- Main loop ----------

let lastFrame = performance.now();
function frame(now: number) {
  const real = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  // Time runs at its own pace while something is in the air, fast while you walk, and slowly otherwise.
  // Time runs at its own pace while something flies; a countdown always at the pace of a clock.
  const counting = flying().some((r) => r.fl!.wait);
  const drifting = flying().every((r) => r.fl!.apogee);
  const following = !!state.balloon && !flying().length && state.clock - state.balloon.clock < BALLOON_BURST / BALLOON_RISE / 60;
  if (following && !state.you.to) tick(real * 149, false);
  tick(real * (flying().length ? (counting ? 1 : drifting && state.you.to ? Math.max(state.warp, 60) : state.warp) : state.you.to ? 150 : 1), true);
  render();
  unveilStep(now);
  drawMap();
  drawTags();
  requestAnimationFrame(frame);
}

// For driving the game from a script: the true places of things, which the player never gets.
(window as unknown as { rocketDebug: () => unknown }).rocketDebug = () => ({
  showAll: () => {
    know.fill(5);
    dirty = [0, 0, N - 1, N - 1];
    shownStale = true;
  },
  perf,
  seaAt: (x: number, y: number) => sea[cellOf(x, y)],
  making: making.size,
  cheat: (best: number) => {
    state.best = best;
    state.money = 9000;
  },
  said: state.rockets.map((r) => r.fl?.said ?? []),
  tiles: tiles.size,
  peak: (() => {
    let best = [0, 0, 0];
    for (let x = -2500; x <= 2500; x += 50) for (let y = -2500; y <= 2500; y += 50) if (elevAt(x, y) > best[2] && kindAt(x, y) !== FOREST) best = [x, y, elevAt(x, y)];
    return best;
  })(),
  view, W, H, pad: padSpot(), rail: state.rail, you: state.you, atHut: atHut(), atPad: atPad(), money: state.money, clock: state.clock,
  rockets: state.rockets.map((r) => ({ id: r.id, name: r.name, where: r.where, x: r.x, y: r.y, known: r.known, parts: r.parts, top: r.fl ? Math.max(0, ...r.fl.samples.map((s) => s[3])) : 0 })),
});

makeLand();
record("start", { fresh: new URLSearchParams(location.search).has("new"), seed: state.seed, best: Math.round(state.best), launches: state.launches,
  rockets: state.rockets.map((r) => `${r.name}: ${r.where}`), screen: [innerWidth, innerHeight] });
resize();
lookAround();
$("hint").textContent = "Click the map to walk there. Scroll to zoom.";
requestAnimationFrame(frame);
