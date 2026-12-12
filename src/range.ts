// The range: a small rocket outfit on a strip of coast. First slice, "up and back":
// customers bring instruments to carry to a height and return, you choose the motor and the
// day by the wind, a truck fetches what comes down on land, and the sea keeps the rest.
// See docs/range-first-hour.md. Distances are in km, wind in m/s, time in days.
import "./range.css";

// ---------- Numbers (all placeholders) ----------
// A rocket is bought whole, in a size. It comes back if it is fetched, and each flight burns
// a load of fuel. "cost" is the fuel for one flight, "price" a new rocket of that size.
type Motor = { name: string; cost: number; reach: number; price: number; days: number; tall: number;
  burn: number; rail: number; tilt: number; hold: number; max: number; burn2?: number; gap?: number;
  acc?: number; up2?: number; burn3?: number; acc3?: number; follow?: boolean };
// "reach" is the height in still air. "burn" is seconds of thrust, "rail" the metres of launcher,
// "tilt" the lean it is given unless the player aims it, "max" the most it can lean, and "hold"
// how firmly it keeps its heading instead of turning into the wind.
const MOTORS: Motor[] = [
  { name: "small", cost: 60, reach: 4.2, price: 120, days: 3, tall: 14, burn: 2.5, rail: 6, tilt: 0, hold: 0, max: 20 },
  { name: "medium", cost: 110, reach: 6.6, price: 200, days: 3, tall: 17, burn: 3, rail: 6, tilt: 0, hold: 0, max: 20 },
  { name: "large", cost: 190, reach: 9.6, price: 320, days: 3, tall: 20, burn: 3.5, rail: 6, tilt: 0, hold: 0, max: 20 },
  { name: "extra large", cost: 320, reach: 13.5, price: 500, days: 4, tall: 23, burn: 4.5, rail: 6, tilt: 0, hold: 0, max: 20 },
  { name: "booster", cost: 600, reach: 32, price: 500, days: 5, tall: 28, burn: 9, rail: 12, tilt: 8, hold: 0.85, max: 16 },
  { name: "two-stage", cost: 900, reach: 112, price: 1400, days: 8, tall: 34, burn: 9, rail: 12, tilt: 1.5, hold: 0.95, max: 4, burn2: 14, gap: 3 },
  // Three stages. It holds its lean for the first 5 km, then thrusts the way it is moving, and
  // the third stage lights at the highest point. Its thrust is given, not fitted to a height.
  { name: "three-stage", cost: 2000, reach: 0, price: 6000, days: 10, tall: 42, burn: 110, rail: 5000, tilt: 4, hold: 0, max: 30,
    burn2: 130, gap: 0, acc: 22, up2: 32 / 22, burn3: 135, acc3: 30, follow: true },
];
const ORB = 6;
const ORBIT_PRIZE = 60000;
const TWO = 5; // a booster with a second rocket on top, which nobody here has flown
const SPACE = 100; // km, the line where space starts
const PRIZE = 12000;
const STAND = { cost: 2500, days: 8 };
const FIX = { cost: 300, days: 5 };
// What is not known about the two-stage rocket, in the order a flight meets it. Each may hide
// a fault. A test on the stand finds it on the ground, and a flight finds it the hard way.
const UNKNOWNS = [
  { key: "joint", short: "Stage joint", odds: 0.25, cost: 600, days: 5, top: 6, failed: "the stage joint broke" },
  { key: "part", short: "Stage separation", odds: 0.3, cost: 250, days: 3, top: 30, failed: "the stages did not separate" },
  { key: "light", short: "Upper-stage ignition", odds: 0.35, cost: 400, days: 4, top: 33, failed: "the upper stage did not ignite" },
];
const BOOSTER = 4; // too big to come down on land: it must be aimed out over the sea
const DISHES = [{ range: 0, cost: 0, days: 0 }, { range: 20, cost: 1000, days: 5 }, { range: 45, cost: 2500, days: 6 }, { range: 130, cost: 4500, days: 8 }];
const HUT = { cost: 500, days: 3 }; // the balloon hut
const BOAT_COST = 1200, BOAT_WAGE = 15, BOAT_DAYS = 3;
const CALM = 6; // m/s of wind above which the boat stays in
const BURN = 30; // dollars a day for rent and three wages
const DAY_SECONDS = 1.0, IDLE_SECONDS = 0.35, FLIGHT_SECONDS = 8; // a day while something is out, while nothing is, and while a rocket is in the air
const MORNING = 0.3; // the part of the day when a launch is decided
const GUST = 0.5; // m/s the wind can differ on the day
const JGUST = 1.5, JDRIFT = 1.2; // the same for the wind high up
const DRIFT_PER_DAY = 0.9; // m/s a forecast can be off for each day ahead
const PAD = { x: 9.6, y: 4.5 };
const SHED = { x: 9.25, y: 4.62 };
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const CUSTOMERS = [
  { who: "Harlow University", what: "air samples", lo: 5, hi: 9, heavy: false, needs: "back" },
  { who: "Brightwater Polytechnic", what: "a temperature record", lo: 3, hi: 7, heavy: false, needs: "data" },
  { who: "Coastal Growers' Cooperative", what: "hailstones caught in a trap", lo: 4, hi: 8, heavy: true, needs: "back" },
  { who: "Tessel Instruments", what: "a pressure gauge on trial", lo: 6, hi: 11, heavy: true, needs: "back" },
  { who: "Marrin Observatory", what: "a cosmic ray count", lo: 9, hi: 12, heavy: false, needs: "data" },
] as const;
const HIGH_CUSTOMERS = [
  { who: "Tessel Instruments", what: "readings from a sensor far above the weather", needs: "data" },
  { who: "Marrin Observatory", what: "the brightness of the sky from high up", needs: "data" },
  { who: "Harlow University", what: "samples of the thin upper air", needs: "back" },
  { who: "Brightwater Polytechnic", what: "a wind record through the whole climb", needs: "data" },
] as const;

// ---------- Noise ----------
const fract = (x: number) => x - Math.floor(x);
const hash = (n: number) => fract(Math.sin(n * 127.1 + 3.7) * 43758.5453);
const hash2 = (i: number, j: number) => fract(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
function n1(x: number) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1;
}
function n2(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hash2(i, j) * (1 - u) + hash2(i + 1, j) * u) * (1 - v) + (hash2(i, j + 1) * (1 - u) + hash2(i + 1, j + 1) * u) * v;
}

// ---------- The land ----------
const STAND_AT = { x: SHED.x - 1.0, y: SHED.y + 1.1 };
const DISH_AT = { x: SHED.x + 0.2, y: SHED.y - 0.55 };
const HUT_AT = { x: SHED.x - 0.55, y: SHED.y - 0.4 };
const coastX = (y: number) => 11.2 + 0.55 * n1(y * 0.45 + 7) + 0.25 * n1(y * 1.7 + 3) + 0.5 * Math.exp(-(((y - 4.5) / 1.6) ** 2));
const hillsX = (y: number) => 5.6 + 0.9 * n1(y * 0.4 + 20) + 0.3 * n1(y * 1.5 + 40);
const JETTY = { x: coastX(5.4), y: 5.4 };
type Ground = "sea" | "beach" | "scrub" | "hills";
function ground(x: number, y: number): Ground {
  const c = coastX(y);
  if (x > c) return "sea";
  if (x > c - 0.1) return "beach";
  if (x < hillsX(y)) return "hills";
  return "scrub";
}

// ---------- State ----------
type Job = {
  id: number; who: string; what: string; H: number; heavy: boolean; pay: number; due: number;
  kind: "flight" | "contract" | "prize" | "spent"; routine: boolean;
  every?: number; // days between flights, on an offer of regular work
  fail?: string; // which unknown failed in the air
  status: "offer" | "open" | "planned" | "flying" | "down";
  motor: number; day: number | null; apogee: number; land: { x: number; y: number } | null; sea: boolean;
  needs: "back" | "data"; // the instrument itself, or only what it recorded
  heard: number; // the greatest height at which the dish heard it
  blocked?: string; // why a planned flight could not go ahead
  later?: boolean; // the player has left it for now, and the calendar does not wait for it
  news?: string; // why it has come back for a decision
  nagged?: boolean;
  paid: boolean; // already paid for a record that came down by radio
  aim?: Aim; // how the launcher is leaned, if the player has set it
  byCrew?: boolean; // the crew chose this day and lean
  orbitJob?: boolean; // the prize for the first thing that stays up
  far?: number; // km away it came down, when that is beyond the range's own waters
};
type Trip = { id: number; t0: number; dur: number };
type Regular = { who: string; what: string; H: number; heavy: boolean; needs: "back" | "data"; pay: number; every: number; next: number; misses: number; good: number; crew: boolean };
type State = {
  seed: number; t: number; money: number; rep: number; jobs: Job[]; nextId: number; nextOffer: number;
  fleet: number[]; // rockets in the shed, by size
  away: number[]; // rockets in the air or waiting to be fetched, by size
  orders: { size: number; day: number }[];
  done: number; lost: number;
  // Customers with a standing order: the same flight again every so many days.
  regulars: Regular[]; contractAsked: boolean; teased: boolean;
  morning: number; lastDay: number; speed: number; over: boolean;
  truck: Trip | null;
  high: boolean; dish: number; boat: boolean; boatOut: Trip | null;
  building: { what: "dish" | "boat" | "stand" | "hut"; day: number }[];
  hut: boolean; // balloons go up each morning, and the forecast is sharper for it
  space: number; // 0 before the prize is taken on, 1 while working toward it, 2 once won
  orbit: number; // the same for the prize for staying up
  stand: boolean;
  unknowns: { key: string; flaw: boolean; state: "untested" | "testing" | "fixing" | "proven"; day: number }[];
  result: string | null; // a test result waiting to be read
};
function fresh(): State {
  return {
    seed: Math.floor(Math.random() * 1000), t: 0.05, money: 2400, rep: 1, jobs: [], nextId: 1, nextOffer: 0,
    fleet: [1, 1, 1, 0, 0, 0, 0], away: [0, 0, 0, 0, 0, 0, 0], orders: [], done: 0, lost: 0, regulars: [], contractAsked: false, teased: false,
    morning: -1, lastDay: -1, speed: 1, over: false, truck: null,
    high: false, dish: 0, boat: false, boatOut: null, building: [], hut: false,
    space: 0, orbit: 0, stand: false, unknowns: [], result: null,
  };
}
const SAVE = "range-save-8";
let state: State = fresh();
if (!new URLSearchParams(location.search).has("new")) {
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) state = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* a broken save starts a new game */ }
}
const save = () => localStorage.setItem(SAVE, JSON.stringify(state));

type Flight = { job: Job; sim: Sim; manual: boolean; up: number; down: number; rate: number; fast: boolean; top: number; pred: Outlook };
const flights: Flight[] = [];
const floaters: { x: number; y: number; text: string; color: string; age: number }[] = [];
const toasts: { text: string; until: number }[] = [];
let selected: number | null = null;
let hoverDay: number | null = null;
let pick: number | null = null; // the launch day being tried, before it is confirmed
let ask: number | null = null;
let dirty = true;

// ---------- Telemetry (development only, see AGENTS.md) ----------
const TRACKING = import.meta.env.DEV && !navigator.webdriver;
const SESSION = "range-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const outbox: object[] = [];
function record(type: string, data: object = {}) {
  if (!TRACKING) return;
  outbox.push({ type, real: Math.round(performance.now() / 1000), day: Math.floor(state.t), money: Math.round(state.money), rep: state.rep, ...data });
}
if (TRACKING) {
  const send = () => {
    if (outbox.length === 0) return;
    fetch("/telemetry", { method: "POST", body: JSON.stringify({ session: SESSION, events: outbox.splice(0) }), keepalive: true }).catch(() => {});
  };
  setInterval(send, 5000);
  addEventListener("pagehide", send);
}

// ---------- Wind ----------
// u blows toward the east (the sea), v toward the south.
// Near the ground the wind is the day's wind. Around 10 km there is a second wind of its own.
type Wind = { u: number; v: number; ju: number; jv: number };
function windOn(d: number): Wind {
  const s = state.seed * 17;
  return {
    u: 1.5 + 8 * n1(d * 0.37 + s) + 3 * n1(d * 1.3 + s + 50),
    v: 5 * n1(d * 0.29 + s + 100) + 2 * n1(d * 1.1 + s + 150),
    ju: 2 + 8 * n1(d * 0.23 + s + 200) + 3 * n1(d * 0.9 + s + 250),
    jv: 6 * n1(d * 0.21 + s + 300),
  };
}
function forecast(d: number, today: number) {
  const w = windOn(d), lead = Math.max(0, d - today) * (state.hut ? 0.5 : 1); // balloons halve how far off it can be
  const r = DRIFT_PER_DAY * Math.sqrt(hash(d * 3.1 + state.seed)), a = 6.283 * hash(d * 7.7 + state.seed + 9);
  const jr = JDRIFT * Math.sqrt(hash(d * 5.3 + state.seed + 4)), ja = 6.283 * hash(d * 9.1 + state.seed + 2);
  return { u: w.u + lead * r * Math.cos(a), v: w.v + lead * r * Math.sin(a), ju: w.ju + lead * jr * Math.cos(ja), jv: w.jv + lead * jr * Math.sin(ja), lead };
}
const jet = (h: number) => Math.exp(-(((h - 10) / 4.5) ** 2));
const low = (h: number) => (1 + 0.3 * Math.min(h, 2)) * (h < 20 ? 1 : Math.exp(-(h - 20) / 15));
const windAt = (w: Wind, h: number) => ({ u: w.u * low(h) + w.ju * jet(h), v: w.v * low(h) + w.jv * jet(h) });
const speedOf = (w: { u: number; v: number }) => Math.hypot(w.u, w.v);
function toward(w: { u: number; v: number }) {
  if (speedOf(w) < 1.5) return "almost still";
  if (w.u > Math.abs(w.v) * 0.6) return "toward the sea";
  if (w.u < -Math.abs(w.v) * 0.6) return "toward the land";
  return "along the coast";
}

// ---------- Flights ----------
const today = () => Math.floor(state.t);
const dayName = (d: number) => WEEKDAYS[((d % 7) + 7) % 7];
// A flight is worked out a moment at a time: thrust along the rocket, drag against the air it
// moves through, gravity, and then a parachute that the wind carries. A light rocket turns its
// nose into the wind as it leaves the launcher, so it climbs upwind and drifts back down.
type Aim = { x: number; y: number }; // degrees the launcher leans toward the east and the south
type Pt = { x: number; y: number; h: number; r: boolean; c: boolean; d: number; z: number }; // r: the dish hears it, c: under the parachute, d and z: km east of the pad and above its level, in a straight line
type Sim = {
  m: number; acc: number; wind: Wind; fail?: string;
  dx: number; dy: number; dz: number; // the way the launcher points
  px: number; py: number; pz: number; vx: number; vy: number; vz: number; // metres from the pad, m/s
  t: number; phase: "rail" | "fly" | "debris" | "chute" | "down"; burning: boolean; near: boolean;
  apogee: number; heard: number; tUp: number; sG: number; sJ: number; trail: Pt[]; last: number;
  t3: number; // when the third stage lit, or -1
  checked: boolean; orbit: boolean; peri: number; apo: number; sweep: number; // how far round the Earth it has gone, once it is staying up
};
const G0 = 9.81, DRAG = 0.00018, CHUTE = 10, STREAMER = 35, MAIN = 5; // the main parachute opens at 5 km
const stillAir = (m: number, heavy: boolean) => MOTORS[m].reach * (heavy ? 0.88 : 1);
const RE = 6371000, MU = G0 * RE * RE; // the Earth: its radius, and how hard it pulls
// Where it is over the ground, measured along the curve of the Earth, and how high.
const at = (s: Sim) => {
  const cz = s.pz + RE, r = Math.hypot(s.px, s.py, cz);
  return { x: PAD.x + (RE * Math.atan2(s.px, cz)) / 1000, y: PAD.y + (RE * Math.atan2(s.py, cz)) / 1000, h: Math.max(0, (r - RE) / 1000) };
};
const heightOf = (s: Sim) => (Math.hypot(s.px, s.py, s.pz + RE) - RE) / 1000;
function newSim(m: number, acc: number, aim: Aim, wind: Wind, fail?: string): Sim {
  const deg = Math.hypot(aim.x, aim.y), th = (deg * Math.PI) / 180, n = deg || 1;
  return { m, acc, wind, fail, dx: (Math.sin(th) * aim.x) / n, dy: (Math.sin(th) * aim.y) / n, dz: Math.cos(th),
    px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, t: 0, phase: "rail", burning: true, near: false,
    apogee: 0, heard: 0, tUp: 0, sG: 0, sJ: 0, trail: [], last: -9,
    t3: -1, checked: false, orbit: false, peri: 0, apo: 0, sweep: 0 };
}
function step(s: Sim, dt: number) {
  const M = MOTORS[s.m];
  const cz = s.pz + RE, r = Math.hypot(s.px, s.py, cz), ux = s.px / r, uy = s.py / r, uz = cz / r; // which way is up, here
  const hk = (r - RE) / 1000, g = MU / (r * r), rho = Math.exp(-hk / 7.5);
  const w = Math.hypot(s.px, s.py) > 150000 ? { u: 0, v: 0 } : windAt(s.wind, hk); // the day's wind is the range's own
  const climb = s.vx * ux + s.vy * uy + s.vz * uz;
  if (s.phase === "chute") {
    s.vx -= g * ux * dt; s.vy -= g * uy * dt; s.vz -= g * uz * dt;
    const rx = s.vx - w.u, ry = s.vy - w.v, rz = s.vz, rs = Math.hypot(rx, ry, rz);
    const v0 = hk > MAIN ? STREAMER : CHUTE, f = 1 / (1 + ((G0 * rho) / (v0 * v0)) * rs * dt);
    s.vx = w.u + rx * f; s.vy = w.v + ry * f; s.vz = rz * f;
    s.sG += low(hk) * dt; s.sJ += jet(hk) * dt;
  } else {
    const rx = s.vx - w.u, ry = s.vy - w.v, rz = s.vz, rs = Math.hypot(rx, ry, rz) || 1e-6;
    const t2 = M.burn + (M.gap ?? 0);
    const second = !!M.burn2 && !s.fail && s.t >= t2 && s.t < t2 + M.burn2;
    if (M.burn3 && s.t3 < 0 && s.t >= t2 + M.burn2! && climb < 0) s.t3 = s.t; // the third stage lights at the highest point
    const third = !!M.burn3 && s.t3 >= 0 && s.t < s.t3 + M.burn3;
    if (s.fail === "joint" && s.phase === "fly" && s.t >= 6) s.phase = "debris";
    s.burning = s.phase !== "debris" && (s.t < M.burn || second || third);
    const a = !s.burning ? 0 : third ? M.acc3! : s.acc * (second ? M.up2 ?? 1.6 : 1);
    if (s.phase === "rail") {
      const push = a - g * s.dz;
      s.vx += s.dx * push * dt; s.vy += s.dy * push * dt; s.vz += s.dz * push * dt;
      if (Math.hypot(s.px, s.py, s.pz) > M.rail) s.phase = "fly";
    } else {
      const k = DRAG * rho * rs * (s.phase === "debris" ? 4 : 1), hold = M.hold, sp = Math.hypot(s.vx, s.vy, s.vz) || 1e-6;
      // A small rocket points into the air it meets. A guided one points the way it is going.
      const ax = M.follow ? s.vx / sp : rx / rs, ay = M.follow ? s.vy / sp : ry / rs, az = M.follow ? s.vz / sp : rz / rs;
      const tx = ax * (1 - hold) + s.dx * hold, ty = ay * (1 - hold) + s.dy * hold, tz = az * (1 - hold) + s.dz * hold;
      const tn = Math.hypot(tx, ty, tz) || 1;
      s.vx += ((a * tx) / tn - k * rx - g * ux) * dt; s.vy += ((a * ty) / tn - k * ry - g * uy) * dt; s.vz += ((a * tz) / tn - k * rz - g * uz) * dt;
      if (M.burn3 && s.t3 >= 0 && !third && !s.checked) {
        // All three stages are spent. Whether it stays up depends on the lowest point of the path it is now on.
        s.checked = true;
        const v2 = s.vx * s.vx + s.vy * s.vy + s.vz * s.vz, e = v2 / 2 - MU / r;
        const hx = s.py * s.vz - cz * s.vy, hy = cz * s.vx - s.px * s.vz, hz = s.px * s.vy - s.py * s.vx, h2 = hx * hx + hy * hy + hz * hz;
        const sma = -MU / (2 * e), ecc = Math.sqrt(Math.max(0, 1 + (2 * e * h2) / (MU * MU)));
        s.peri = e >= 0 ? 1e6 : (sma * (1 - ecc) - RE) / 1000; s.apo = e >= 0 ? 1e6 : (sma * (1 + ecc) - RE) / 1000;
        s.orbit = s.peri > SPACE;
      }
      if (s.phase === "fly" && !s.burning && climb < 0 && !s.orbit && !(M.burn3 && s.t3 < 0)) { s.phase = "chute"; s.tUp = s.t; s.last = -9; }
    }
  }
  if (s.orbit) s.sweep += (Math.hypot(s.vx, s.vy, s.vz) / r) * dt;
  s.px += s.vx * dt; s.py += s.vy * dt; s.pz += s.vz * dt; s.t += dt;
  const p = at(s);
  s.apogee = Math.max(s.apogee, p.h);
  s.near = state.dish > 0 && Math.hypot(p.x - DISH_AT.x, p.y - DISH_AT.y, p.h) <= DISHES[state.dish].range;
  if (s.near) s.heard = Math.max(s.heard, p.h);
  if (Math.hypot(s.px, s.py, s.pz + RE) <= RE && s.t > 1) { s.phase = "down"; s.last = -9; }
  const gap = s.phase === "chute" ? (p.h > 100 ? 30 : 6) : s.burning || p.h < 80 ? 0.5 : 15;
  if (s.t - s.last >= gap) { s.last = s.t; s.trail.push({ ...p, r: s.near, c: s.phase === "chute", d: s.px / 1000, z: s.pz / 1000 }); }
}
function stepSize(s: Sim) {
  const h = heightOf(s);
  return s.phase === "chute" ? (h > 100 ? 2 : 0.25) : s.burning || h < 80 ? 0.05 : 1;
}
const done = (s: Sim) => s.phase === "down" || (s.orbit && s.sweep >= 6.283); // landed, or once round the Earth
function fly(s: Sim) { while (!done(s) && s.t < 60000) step(s, stepSize(s)); return s; }
// The thrust that carries each size to its height in still air, found once by trying.
const accs = new Map<string, number>();
function accel(m: number, heavy: boolean) {
  const key = `${m}${heavy}`;
  let v = MOTORS[m].acc ?? accs.get(key);
  if (v === undefined) {
    let lo = 5, hi = 500;
    for (let i = 0; i < 36; i++) {
      v = (lo + hi) / 2;
      const s = newSim(m, v, { x: MOTORS[m].tilt, y: 0 }, { u: 0, v: 0, ju: 0, jv: 0 });
      while (s.phase !== "chute" && s.phase !== "down" && s.t < 900) step(s, 0.05);
      if (s.apogee < stillAir(m, heavy)) lo = v; else hi = v;
    }
    accs.set(key, v!);
  }
  return v!;
}
const aimOf = (job: Job, m = job.motor): Aim => job.aim ?? { x: MOTORS[m].tilt, y: 0 };
type Outlook = ReturnType<typeof look>;
const looks = new Map<string, Outlook>();
function outlook(job: Job, m: number, day: number, aim = aimOf(job, m)) {
  const key = [job.heavy, m, day, today(), aim.x, aim.y, state.dish].join("|");
  let o = looks.get(key);
  if (!o) { if (looks.size > 400) looks.clear(); o = look(job, m, day, aim); looks.set(key, o); }
  return o;
}
function look(job: Job, m: number, day: number, aim: Aim) {
  const f = forecast(day, today()), high = isHigh(m);
  const s = fly(newSim(m, accel(m, job.heavy), aim, f)), end = at(s);
  const h = s.apogee, cx = end.x, cy = end.y;
  const range = Math.hypot(cx - PAD.x, cy - PAD.y), far = range > 60 || s.orbit; // beyond the range's own waters
  const r = (s.sG * (GUST + DRIFT_PER_DAY * f.lead) + s.sJ * (JGUST + JDRIFT * f.lead)) / 1000;
  let n = 0, sea = 0, hills = 0;
  const dots: { x: number; y: number; g: Ground }[] = [];
  if (!far) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    if (i * i + j * j > 36) continue;
    const x = cx + (i / 6) * r, y = cy + (j / 6) * r, g = ground(x, y);
    n++; if (g === "sea") sea++; if (g === "hills") hills++;
    dots.push({ x, y, g });
  }
  if (far) { n = 1; sea = s.orbit ? 0 : 1; }
  return { h, cx, cy, r, sea: sea / n, hills: hills / n, land: far ? 0 : 1 - sea / n, dots, wind: f, high, calm: speedOf(f) < CALM && !far,
    heard: Math.min(h, s.heard), trail: s.trail, up: s.tUp, total: s.t, far, range, orbit: s.orbit, peri: s.peri, apo: s.apo };
}
// The lean the crew would give the launcher: the one that keeps it off the sea and the hills.
function crewAim(job: Job, m: number, day: number) {
  let best: { aim: Aim; o: Outlook; bad: number } | null = null;
  for (const tilt of [0, 5, 10, 15]) for (let k = 0; k < (tilt ? 8 : 1); k++) {
    const aim = { x: Math.round(tilt * Math.cos(k * 0.7854)), y: Math.round(tilt * Math.sin(k * 0.7854)) };
    const o = outlook(job, m, day, aim), bad = o.sea * 2 + o.hills + tilt * 0.001;
    if (o.h >= job.H * 1.02 && (!best || bad < best.bad)) best = { aim, o, bad };
  }
  return best;
}
const isHigh = (m: number) => m >= BOOSTER; // aimed out over the sea
const shown = (i: number) => i < BOOSTER || (i === BOOSTER ? state.high : i === TWO ? state.space > 0 : state.orbit > 0);
const onOrder = (size: number) => state.orders.filter((o) => o.size === size);
const owned = (size: number) => state.fleet[size] + state.away[size] + onOrder(size).length;
// A rocket is tied up on the day it flies and the day after, while it is fetched. One that is
// out now is not back before the day after tomorrow.
function free(size: number, day: number, but?: Job) {
  const have = state.fleet[size] + state.away[size] + onOrder(size).filter((o) => o.day <= day).length;
  const out = day <= today() + 1 ? state.away[size] : 0;
  const flying = state.jobs.filter((j) => j !== but && j.status === "planned" && j.motor === size && j.day !== null && Math.abs(j.day - day) <= 1).length;
  return have - out - flying >= 1;
}
// Whether that does not count on any rocket coming back from a flight.
function sure(size: number, day: number, but?: Job) {
  const promised = state.jobs.filter((j) => j !== but && j.status === "planned" && j.motor === size).length;
  return state.fleet[size] + onOrder(size).filter((o) => o.day <= day).length - promised >= 1;
}
// A job left for later comes back for a decision when something it was waiting for changes.
function recall(size: number, why: string) {
  for (const j of state.jobs) if (j.later && j.status === "open" && j.motor === size) { j.later = false; j.news = why; }
}
// The smallest size that reaches the height, preferring one the range owns.
function cheapest(job: Job) {
  const fits = MOTORS.map((_, k) => k).filter((k) => stillAir(k, job.heavy) * 0.95 >= job.H);
  return fits.find((k) => owned(k) > 0) ?? fits[0] ?? BOOSTER;
}
// Whether the crew has anything to fly a routine job with.
const crewCan = (job: Job) => MOTORS.some((_, k) => k < BOOSTER && stillAir(k, job.heavy) * 0.95 >= job.H && owned(k) > 0);
const regularOf = (j: Job) => (j.routine ? state.regulars.find((r) => r.who === j.who) : undefined);
const crewOn = (j: Job) => !!regularOf(j)?.crew; // the player has handed this customer's flights to the crew
const needsYou = (j: Job) => j.status === "open" && j.kind !== "prize" && !j.later && !(crewOn(j) && crewCan(j));
const railTaken = (day: number, but?: Job) => state.jobs.some((j) => j !== but && j.status === "planned" && j.day === day);

function launch(job: Job, manual: boolean) {
  job.fail = undefined;
  if (job.motor === TWO) {
    for (const t of UNKNOWNS) {
      const k = state.unknowns.find((x) => x.key === t.key);
      if (!k) continue;
      if (k.state !== "proven" && k.flaw) {
        job.fail = t.key;
        k.state = "fixing"; k.day = today() + FIX.days; state.money -= FIX.cost;
        break;
      }
      k.state = "proven"; k.flaw = false; // the flight itself proved it
    }
  }
  job.status = "flying"; job.apogee = 0; job.heard = 0; job.land = null; job.sea = false;
  state.money -= MOTORS[job.motor].cost;
  state.fleet[job.motor]--; state.away[job.motor]++;
  job.blocked = undefined;
  const f = begin(job, manual);
  record("launch", { job: job.id, who: job.who, want: job.H, motor: MOTORS[job.motor].name, manual, aim: aimOf(job), wind: [r1(f.sim.wind.u), r1(f.sim.wind.v)], high: [r1(f.sim.wind.ju), r1(f.sim.wind.jv)], expect: r1(f.pred.h), due: job.due });
  dirty = true;
}
// Puts the rocket on the launcher in today's real wind, which is never quite the forecast.
function begin(job: Job, manual: boolean) {
  const w = windOn(today()), pred = outlook(job, job.motor, today());
  const gr = GUST * Math.sqrt(Math.random()), ga = Math.random() * 6.283, jr = JGUST * Math.sqrt(Math.random()), ja = Math.random() * 6.283;
  const wind = { u: w.u + gr * Math.cos(ga), v: w.v + gr * Math.sin(ga), ju: w.ju + jr * Math.cos(ja), jv: w.jv + jr * Math.sin(ja) };
  const sim = newSim(job.motor, accel(job.motor, job.heavy) * (0.992 + 0.016 * Math.random()), aimOf(job), wind, job.fail);
  const M = MOTORS[job.motor], climb = M.follow ? M.burn + M.burn2! : pred.up; // a long flight is shown at the pace of its burn, then of its coast
  const up = climb / (M.follow ? 6 : manual ? 3.5 : 2.5), down = (pred.total - climb) / (M.follow ? 9 : manual ? 4.5 : 3);
  const f: Flight = { job, sim, manual, up, down, rate: up, fast: false, top: pred.h, pred };
  flights.push(f);
  return f;
}
// It has gone once round the Earth and is still up.
function inOrbit(f: Flight) {
  const job = f.job, s = f.sim;
  state.away[job.motor]--;
  record("orbit", { job: job.id, peri: Math.round(s.peri), apo: Math.round(s.apo), aim: aimOf(job) });
  if (job.orbitJob) {
    state.money += job.pay; state.orbit = 2; state.done++;
    state.result = `Orbit. It went round the Earth and is still up, between ${Math.round(s.peri)} and ${Math.round(s.apo).toLocaleString("en-US")} km. Prize won: ${money(job.pay)}. This is the end of the prototype so far.`;
    drop(job, 2);
  } else {
    say(`${job.who}: the rocket is in orbit. Nothing came back.`);
    drop(job, -1);
  }
  dirty = true;
}
function touchdown(f: Flight) {
  const s = f.sim, p = at(s), job = f.job;
  job.apogee = s.apogee; job.land = { x: p.x, y: p.y }; job.heard = Math.min(s.apogee, s.heard);
  const far = Math.hypot(p.x - PAD.x, p.y - PAD.y) > 60;
  job.sea = far || ground(p.x, p.y) === "sea";
  if (far) job.far = Math.round(Math.hypot(p.x - PAD.x, p.y - PAD.y));
  record("landing", { job: job.id, apogee: r1(job.apogee), expected: r1(f.pred.h), land: [r1(p.x), r1(p.y)], off: r1(Math.hypot(p.x - f.pred.cx, p.y - f.pred.cy)), sea: job.sea, heard: r1(job.heard), fail: job.fail });
  landed(job);
}
const r1 = (x: number) => Math.round(x * 10) / 10;

// An attempt at the prize. The rocket's own fate is handled like any other rocket's.
function prizeLanded(job: Job) {
  const m = job.motor;
  if (job.fail === "joint") state.away[m]--; // it broke up
  else {
    const rocket: Job = { ...job, id: state.nextId++, kind: "spent", who: "Your own flight", what: `the ${MOTORS[m].name} rocket from the attempt`, paid: true, blocked: undefined };
    state.jobs.push(rocket);
    landed(rocket);
  }
  record("attempt", { fail: job.fail, apogee: r1(job.apogee), heard: r1(job.heard), unknowns: state.unknowns.map((k) => k.state) });
  if (!job.orbitJob && job.heard >= SPACE) {
    state.money += job.pay; state.space = 2; state.done++;
    floaters.push({ x: DISH_AT.x, y: DISH_AT.y, text: `+$${job.pay}`, color: "#1c6b2c", age: 0 });
    state.result = `Space! Tracked to ${job.heard.toFixed(0)} km. Prize won: ${money(PRIZE)}.`;
    drop(job, 2);
  } else {
    const t = UNKNOWNS.find((x) => x.key === job.fail);
    job.status = "open"; job.day = null; selected = job.id;
    job.blocked = job.orbitJob ? `It came down ${(job.far ?? 0).toLocaleString("en-US")} km away, after reaching ${Math.round(job.apogee).toLocaleString("en-US")} km.`
      : t ? `Failed at ${job.apogee.toFixed(0)} km: ${t.failed}. Fix: ${money(FIX.cost)}, ready ${dayName(today() + FIX.days)}.`
      : job.apogee < SPACE ? `Reached ${job.apogee.toFixed(0)} km. Not high enough.`
      : `Reached ${job.apogee.toFixed(0)} km, but the dish lost it at ${job.heard.toFixed(0)} km. No data, no prize.`;
  }
  dirty = true;
}
function landed(job: Job) {
  if (job.kind === "prize") { prizeLanded(job); return; }
  const at = job.land!;
  if (job.needs === "data" && state.dish > 0 && !job.paid) {
    const share = job.heard >= job.H ? 1 : job.heard >= job.H * 0.3 ? job.heard / job.H : 0;
    job.paid = true;
    settle(job, share, false, share === 1 ? "" : `${job.who}: data only up to ${job.heard.toFixed(0)} of ${job.H} km. Partial pay.`);
  }
  if (job.sea && !job.far && state.boat && speedOf(windOn(today())) < CALM) {
    job.status = "down";
  } else if (job.sea) {
    state.away[job.motor]--;
    floaters.push({ x: at.x, y: at.y, text: job.paid ? "rocket lost" : "lost at sea", color: "#b3261e", age: 0 });
    if (job.paid) {
      say(job.kind === "spent" ? `Lost at sea: the ${MOTORS[job.motor].name} rocket.` : `${job.who}: data received. The ${MOTORS[job.motor].name} rocket was lost at sea.`);
      drop(job, 0);
    } else {
      say(`Lost at sea: ${job.who}'s instrument and the ${MOTORS[job.motor].name} rocket.${state.boat && !job.far ? " Too rough for the boat." : ""}`);
      drop(job, -1);
      state.lost++;
      if (job.routine) missed(job);
    }
    record("lost", { job: job.id, paid: job.paid });
  } else {
    job.status = "down";
  }
  dirty = true;
}
function drop(job: Job, rep: number) {
  state.jobs = state.jobs.filter((j) => j !== job);
  state.rep = Math.max(0, Math.min(8, state.rep + rep));
  if (selected === job.id) selected = null;
}
function missed(job: Job) {
  const c = state.regulars.find((r) => r.who === job.who);
  if (!c) return;
  c.misses++;
  if (c.misses >= 2) {
    state.regulars = state.regulars.filter((r) => r !== c);
    say(`${c.who} ended the standing order: 2 missed in a row.`);
  }
}
// Pays for a job and counts it, by the share of what the customer wanted.
function settle(job: Job, share: number, late: boolean, note: string) {
  const pay = Math.round(job.pay * share * (late ? 0.7 : 1));
  state.money += pay;
  state.done++;
  const at = job.paid ? DISH_AT : SHED;
  floaters.push({ x: at.x, y: at.y, text: pay > 0 ? `+$${pay}` : "no pay", color: pay > 0 ? "#1c6b2c" : "#b3261e", age: 0 });
  if (note) say(note);
  state.rep = Math.max(0, Math.min(8, state.rep + (share === 1 && !late ? 1 : 0)));
  if (job.routine) {
    const c = state.regulars.find((r) => r.who === job.who);
    if (share === 1 && c) { c.good++; c.misses = 0; } else if (share < 1) missed(job);
  }
  record("deliver", { job: job.id, who: job.who, pay, apogee: r1(job.apogee), heard: r1(job.heard), want: job.H, late, radio: job.paid });
}
// The truck or the boat is back with the rocket.
function deliver(job: Job) {
  state.fleet[job.motor]++; state.away[job.motor]--;
  recall(job.motor, `The ${MOTORS[job.motor].name} rocket is back.`);
  if (!job.paid) {
    const late = today() > job.due;
    const share = job.apogee >= job.H ? 1 : job.apogee >= job.H * 0.9 ? 0.5 : 0;
    settle(job, share, late, share < 1 ? `${job.who}: reached ${job.apogee.toFixed(1)} of ${job.H} km. ${share ? "Half pay." : "No pay."}`
      : late ? `${job.who}: delivered late. 70% pay.` : "");
  }
  drop(job, 0);
  dirty = true;
}

// ---------- The calendar ----------
function say(text: string) {
  toasts.push({ text, until: performance.now() + 9000 });
  record("say", { text });
  dirty = true;
}
function offer() {
  const d = today();
  let job: Job;
  const base = { id: state.nextId++, routine: false, status: "offer" as const, motor: 0, day: null, apogee: 0, land: null, sea: false, heard: 0, paid: false, kind: "flight" as const };
  if (state.done >= 2 && !state.contractAsked) {
    state.contractAsked = true;
    job = { ...base, kind: "contract", who: "Northcape Weather Service", what: "a weather flight", every: 7, H: 3.5, heavy: false, pay: 170, due: d + 6, needs: "data" };
  } else if (state.regulars.length >= 1 && state.done >= 4 && state.regulars.length < 4 && Math.random() < 0.45 && CUSTOMERS.some((c) => !state.regulars.some((r) => r.who === c.who))) {
    // A customer who wants the same flight again and again.
    const pool = CUSTOMERS.filter((c) => !state.regulars.some((r) => r.who === c.who) && c.lo <= 5 + state.rep);
    const c = pool[Math.floor(Math.random() * pool.length)] ?? CUSTOMERS[0];
    const H = c.lo + Math.floor(Math.random() * 3), every = [7, 10, 14][Math.floor(Math.random() * 3)];
    job = { ...base, kind: "contract", who: c.who, what: c.what, every, H, heavy: c.heavy, pay: Math.round((120 + 45 * H + (c.heavy ? 50 : 0)) / 5) * 5, due: d + every - 1, needs: c.needs };
  } else if (state.space === 2 && state.orbit === 0) {
    job = { ...base, kind: "prize", orbitJob: true, who: "Calder Ventures", what: "a prize for the first thing put in orbit", needs: "data", H: SPACE, heavy: false, pay: ORBIT_PRIZE, due: 99999 };
  } else if (state.high && state.dish > 0 && state.done >= 6 && state.space === 0) {
    job = { ...base, kind: "prize", who: "Calder Ventures", what: "a prize for the first record from space", needs: "data", H: SPACE, heavy: false, pay: PRIZE, due: 99999 };
  } else if (state.done >= 5 && (!state.high || Math.random() < 0.4)) {
    const first = !state.high;
    state.high = true;
    const c = first ? HIGH_CUSTOMERS[0] : HIGH_CUSTOMERS[Math.floor(Math.random() * HIGH_CUSTOMERS.length)];
    const H = first ? 25 : [18, 20, 22, 25, 28, 30][Math.floor(Math.random() * 6)];
    job = { ...base, who: c.who, what: c.what, needs: c.needs, H, heavy: false, pay: 900 + 60 * H, due: d + (first ? 14 : 8 + Math.floor(Math.random() * 6)) };
  } else {
    const pool = CUSTOMERS.filter((c) => c.lo <= 5 + state.rep);
    const c = pool[Math.floor(Math.random() * pool.length)];
    const H = Math.min(c.lo + Math.floor(Math.random() * (c.hi - c.lo + 1)), 6 + state.rep);
    job = { ...base, who: c.who, what: c.what, needs: c.needs, H, heavy: c.heavy, pay: 150 + 55 * H + (c.heavy ? 60 : 0), due: d + 5 + Math.floor(Math.random() * 5) };
  }
  state.jobs.push(job);
  state.nextOffer = d + Math.max(3, 9 - state.rep) + Math.floor(Math.random() * 4);
  record("offer", { job: job.id, who: job.who, kind: job.kind, want: job.H, pay: job.pay, due: job.due });
}
function newDay(d: number) {
  state.money -= BURN;
  for (const j of [...state.jobs]) {
    if ((j.status === "open" || j.status === "planned") && j.due < d) {
      say(`${j.who}: deadline missed. Job lost.`);
      if (j.routine) missed(j);
      drop(j, -1);
      record("expired", { job: j.id });
    }
  }
  for (const j of state.jobs) if (j.later && j.status === "open" && !j.nagged && d >= j.due - 1) { j.later = false; j.nagged = true; j.news = "Last day to fly it in time."; }
  if (state.boat) state.money -= BOAT_WAGE;
  for (const b of state.building.filter((x) => x.day <= d)) {
    if (b.what === "dish") { state.dish++; say(`Dish built. Radio range ${DISHES[state.dish].range} km.`); }
    else if (b.what === "stand") { state.stand = true; say("Test stand built."); }
    else if (b.what === "hut") { state.hut = true; say("Balloon hut built."); }
    else { state.boat = true; say("Boat hired."); }
  }
  state.building = state.building.filter((x) => x.day > d);
  for (const k of state.unknowns) {
    const t = UNKNOWNS.find((x) => x.key === k.key)!;
    if (k.state === "testing" && k.day <= d) {
      if (k.flaw) {
        k.state = "fixing"; k.day = d + FIX.days; state.money -= FIX.cost;
        state.result = `${t.short}: failed on the stand. Fix: ${money(FIX.cost)}, ready ${dayName(k.day)}.`;
      } else {
        k.state = "proven";
        state.result = `${t.short}: passed.`;
      }
      record("test", { key: k.key, flaw: k.flaw });
    } else if (k.state === "fixing" && k.day <= d) {
      k.state = "proven"; k.flaw = false;
      say(`Fixed: ${t.short}.`);
    }
  }
  for (const o of state.orders.filter((x) => x.day <= d)) { state.fleet[o.size]++; say(`New ${MOTORS[o.size].name} rocket delivered.`); recall(o.size, `Your new ${MOTORS[o.size].name} rocket is here.`); }
  state.orders = state.orders.filter((x) => x.day > d);
  for (const r of state.regulars) if (d >= r.next) {
    r.next = d + r.every;
    state.jobs.push({
      id: state.nextId++, kind: "flight", routine: true, who: r.who, what: r.what, H: r.H, heavy: r.heavy, pay: r.pay, due: d + Math.min(6, r.every - 1),
      status: "open", motor: 0, day: null, apogee: 0, land: null, sea: false, needs: r.needs, heard: 0, paid: false,
    });
    const j = state.jobs[state.jobs.length - 1];
    j.motor = cheapest(j);
  }
  if (state.hut && !balloon) release(d);
  crewPlan(d);
  if (d >= state.nextOffer && !state.jobs.some((j) => j.status === "offer")) offer();
  if (state.money < 0) { state.over = true; record("over", { done: state.done, lost: state.lost }); }
  if (d % 7 === 0) record("week", { done: state.done, lost: state.lost, fleet: state.fleet, jobs: state.jobs.length, regulars: state.regulars.map((r) => r.who), crew: state.regulars.filter((r) => r.crew).length });
  save();
  dirty = true;
}
function morning(d: number) {
  const due = state.jobs.find((j) => j.status === "planned" && j.day === d);
  if (due) {
    if (state.fleet[due.motor] < 1) {
      // The plan cannot go ahead. It goes back to the player as an open job that says why,
      // which holds the calendar like any other job without a day.
      due.status = "open"; due.day = null; selected = due.id;
      due.blocked = `No ${MOTORS[due.motor].name} rocket was ready on ${dayName(d)}.`;
      record("blocked", { job: due.id, size: MOTORS[due.motor].name });
    }
    else if (due.byCrew) launch(due, false);
    else { ask = due.id; selected = due.id; }
  }
  dirty = true;
}
// The crew plans the flights handed to it: the first day that looks safe, or failing that the
// least bad one, with the cheapest rocket that reaches. It looks again each day as the forecast firms up.
function crewPlan(d: number) {
  for (const j of state.jobs) {
    if (!crewOn(j) || !(j.status === "open" || (j.status === "planned" && j.byCrew))) continue;
    if (j.status === "planned" && j.day === d && state.morning === d) continue; // already on the pad
    let best: { m: number; day: number; aim: Aim; bad: number } | null = null;
    for (let m = 0; m < BOOSTER && !best; m++) {
      if (stillAir(m, j.heavy) * 0.95 < j.H || owned(m) < 1) continue;
      for (let day = state.morning === d ? d + 1 : d; day <= j.due; day++) {
        if (railTaken(day, j) || !free(m, day, j)) continue;
        const c = crewAim(j, m, day);
        if (c && (!best || c.bad < best.bad - 0.001)) best = { m, day, aim: c.aim, bad: c.bad };
        if (best && best.bad < 0.02) break;
      }
    }
    if (best) { j.motor = best.m; j.day = best.day; j.aim = best.aim; j.status = "planned"; j.byCrew = true; j.blocked = undefined; }
    else if (j.byCrew) { j.status = "open"; j.day = null; j.byCrew = false; }
  }
}
function wait(job: Job) {
  let d = today() + 1;
  while (railTaken(d, job)) d++;
  job.day = d;
}
// The calendar only moves when nothing is waiting for the player. Returns what it waits for.
const planning = () => state.jobs.some((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
function waitingOn(): string {
  if (state.over) return "over";
  if (flights.some((f) => f.manual)) return "flight";
  if (state.result) return "Test result";
  if (state.jobs.some((j) => j.status === "offer")) return "New offer";
  if (ask !== null) return "Launch decision";
  if (planning()) return "Planning";
  if (state.jobs.some(needsYou)) return "A job needs a plan";
  if (state.speed === 0) return "Paused";
  return "";
}
// Each morning the crew lets a balloon go. It rises through the day's real wind.
type Balloon = { x: number; y: number; h: number; wind: Wind; trail: { x: number; y: number; h: number }[] };
let balloon: Balloon | null = null;
const BALLOON_TOP = 16, BALLOON_SECONDS = 12;
function release(d: number) {
  balloon = { x: HUT_AT.x, y: HUT_AT.y, h: 0, wind: windOn(d), trail: [] };
}
function floatUp(dt: number) {
  const b = balloon;
  if (!b) return;
  let left = (dt * (BALLOON_TOP * 1000)) / 5 / BALLOON_SECONDS; // seconds of rising at 5 m/s
  while (left > 0) {
    const h = Math.min(left, 20), w = windAt(b.wind, b.h);
    b.x += (w.u * h) / 1000; b.y += (w.v * h) / 1000; b.h += (5 * h) / 1000; left -= h;
  }
  if (!b.trail.length || b.h - b.trail[b.trail.length - 1].h > 0.4) b.trail.push({ x: b.x, y: b.y, h: b.h });
  if (b.h >= BALLOON_TOP || Math.abs(b.x - PAD.x) > 9 || Math.abs(b.y - PAD.y) > 7) balloon = null; // burst, or out of sight
}
// Three people, who walk to wherever the work is.
const crew = [0, 1, 2].map(() => ({ x: SHED.x, y: SHED.y, hidden: false }));
function crewMove(dt: number) {
  const d = today(), frac = state.t - d;
  const onPad = state.jobs.some((j) => j.status === "planned" && j.day === d) && frac < 0.5;
  const up = flights.some((f) => f.sim.phase !== "chute" && f.sim.t < 30);
  const goal = crew.map(() => ({ x: SHED.x, y: SHED.y }));
  if (balloon && balloon.h < 2) goal[0] = { x: HUT_AT.x + 0.1, y: HUT_AT.y };
  if (onPad || up) goal[0] = { x: PAD.x - 0.14, y: PAD.y + 0.02 };
  if (onPad || up) goal[1] = { x: PAD.x - 0.2, y: PAD.y + 0.08 };
  if (state.unknowns.some((k) => k.state === "testing" || k.state === "fixing")) goal[2] = { x: STAND_AT.x + 0.18, y: STAND_AT.y };
  if (state.building.length) goal[2] = state.building[0].what === "dish" ? { x: DISH_AT.x - 0.12, y: DISH_AT.y } : state.building[0].what === "stand" ? { x: STAND_AT.x + 0.18, y: STAND_AT.y } : state.building[0].what === "hut" ? { x: HUT_AT.x + 0.12, y: HUT_AT.y } : { x: JETTY.x - 0.1, y: JETTY.y };
  if (state.dish && flights.some((f) => f.job.needs === "data")) goal[2] = { x: DISH_AT.x - 0.12, y: DISH_AT.y };
  crew[1].hidden = !!state.truck && !onPad; // driving the truck
  for (let i = 0; i < 3; i++) {
    const c = crew[i], dx = goal[i].x - c.x, dy = goal[i].y - c.y, n = Math.hypot(dx, dy), stepKm = 0.35 * dt;
    if (n <= stepKm) { c.x = goal[i].x; c.y = goal[i].y; } else { c.x += (dx / n) * stepKm; c.y += (dy / n) * stepKm; }
  }
}
let wasWaiting = "";
function tick(dt: number) {
  const w = waitingOn();
  if (w !== wasWaiting) { wasWaiting = w; dirty = true; }
  const now = performance.now();
  if (toasts.length && toasts[0].until < now) { toasts.shift(); dirty = true; }
  for (const f of floaters) f.age += dt;
  floatUp(dt); crewMove(dt);
  while (floaters.length && floaters[0].age > 4) floaters.shift();
  for (const f of [...flights]) {
    const s = f.sim;
    // The long fall is shown faster than the short climb. The change is eased in, so it does not look like a kick.
    const M = MOTORS[s.m];
    const want = s.phase === "chute" || s.phase === "debris" || (M.follow && !s.burning && s.t > M.burn) ? f.down : f.up;
    f.rate += (want - f.rate) * Math.min(1, dt * 1.6);
    let left = dt * f.rate * (f.fast ? 8 : 1);
    while (left > 0 && !done(s)) { const h = Math.min(left, stepSize(s)); step(s, h); left -= h; }
    if (done(s)) { flights.splice(flights.indexOf(f), 1); if (s.phase === "down") touchdown(f); else inOrbit(f); }
  }
  if (waitingOn() !== "") return;
  // Days go by quickly when nothing is out, and slower while there is something to watch.
  state.t += dt / (flights.length ? FLIGHT_SECONDS : state.truck || state.boatOut ? DAY_SECONDS : IDLE_SECONDS);
  const d = today();
  if (d !== state.lastDay) { state.lastDay = d; newDay(d); }
  if (state.t - d >= MORNING && state.morning !== d) { state.morning = d; morning(d); }
  const tr = state.truck;
  if (tr && state.t >= tr.t0 + tr.dur) {
    state.truck = null;
    const j = state.jobs.find((k) => k.id === tr.id);
    if (j) deliver(j);
  }
  const bo = state.boatOut;
  if (bo && state.t >= bo.t0 + bo.dur) {
    state.boatOut = null;
    const j = state.jobs.find((k) => k.id === bo.id);
    if (j) deliver(j);
  }
  if (!state.boatOut && state.boat) {
    const j = state.jobs.find((k) => k.status === "down" && k.sea);
    if (j && j.land) state.boatOut = { id: j.id, t0: state.t, dur: 0.6 + Math.hypot(j.land.x - JETTY.x, j.land.y - JETTY.y) * 0.12 };
  }
  if (!state.truck) {
    const j = state.jobs.find((k) => k.status === "down" && !k.sea);
    if (j && j.land) {
      const dist = Math.hypot(j.land.x - SHED.x, j.land.y - SHED.y);
      const hills = ground(j.land.x, j.land.y) === "hills";
      state.truck = { id: j.id, t0: state.t, dur: 0.5 + dist * 0.2 + (hills ? 2.5 : 0) };
      if (hills) say("Landed in the hills. Recovery takes a few days.");
    }
  }
}

// ---------- Drawing the map ----------
const cv = document.getElementById("map") as HTMLCanvasElement;
const ctx = cv.getContext("2d")!;
let W = 0, H = 0, S = 1, ox = 0, oy = 0;
type Land = { img: HTMLCanvasElement; x0: number; y0: number; w: number; h: number };
let near: Land | null = null, far: Land | null = null;
let zoom = 0; // 0 shows the range, 1 the sea beyond it
const sx = (x: number) => (x - ox) * S;
const sy = (y: number) => (y - oy) * S;
const views = () => [
  { s: Math.min(W / 14, H / 10.5), cx: 8.6, cy: 4.3 },
  { s: Math.min(W / 27, H / 17), cx: 14.5, cy: 4.3 },
];
function setView() {
  const [a, b] = views(), k = zoom * zoom * (3 - 2 * zoom);
  S = a.s * Math.pow(b.s / a.s, k);
  ox = a.cx + (b.cx - a.cx) * k - W / 2 / S; oy = a.cy + (b.cy - a.cy) * k - H / 2 / S;
}
function paint(v: { s: number; cx: number; cy: number }): Land {
  const x0 = v.cx - W / 2 / v.s, y0 = v.cy - H / 2 / v.s;
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2);
  const img = document.createElement("canvas");
  img.width = w; img.height = h;
  const lc = img.getContext("2d")!, data = lc.createImageData(w, h), px = data.data;
  for (let j = 0; j < h; j++) {
    const y = y0 + (j * 2) / v.s, c = coastX(y), hx = hillsX(y);
    for (let i = 0; i < w; i++) {
      const x = x0 + (i * 2) / v.s;
      let r: number, g: number, b: number;
      if (x > c) {
        const d = x - c, t = Math.min(1, d / 2.5), wave = 0.04 * n2(x * 6, y * 14);
        r = 126 - 74 * t; g = 196 - 76 * t; b = 206 - 46 * t;
        const swell = 1 + 0.05 * (n2(x * 0.9, y * 2.2) - 0.5) * t;
        r *= swell; g *= swell; b *= swell;
        if (d < 0.05 + wave) { r = 236; g = 244; b = 240; }
      } else if (x > c - 0.1) {
        r = 232; g = 220; b = 176;
      } else if (x < hx) {
        const e = Math.min(1, (hx - x) / 3);
        const shade = n2(x * 1.6, y * 1.6) - n2(x * 1.6 + 0.2, y * 1.6 - 0.2) + 0.5 * (n2(x * 5, y * 5) - n2(x * 5 + 0.3, y * 5 - 0.3));
        const k = (1 - 0.18 * e) * (1 + shade * 0.9);
        r = 138 * k; g = 158 * k; b = 108 * k;
      } else {
        const k = 0.93 + 0.12 * n2(x * 3, y * 3) + 0.06 * n2(x * 12, y * 12);
        r = 184 * k; g = 196 * k; b = 132 * k;
        if (n2(x * 45, y * 45) > 0.82) { r *= 0.86; g *= 0.9; b *= 0.8; }
      }
      const o = (j * w + i) * 4;
      px[o] = r; px[o + 1] = g; px[o + 2] = b; px[o + 3] = 255;
    }
  }
  lc.putImageData(data, 0, 0);
  return { img, x0, y0, w: W / v.s, h: H / v.s };
}
function resize() {
  const dpr = devicePixelRatio || 1;
  W = innerWidth; H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr;
  cv.style.width = W + "px"; cv.style.height = H + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [a, b] = views();
  near = paint(a); far = paint(b);
  setView();
  dirty = true;
}
addEventListener("resize", resize);

function label(text: string, x: number, y: number, color = "#222", size = 12, align: CanvasTextAlign = "center") {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,255,255,0.85)"; ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function rocketIcon(x: number, y: number, h: number, flame = false) {
  ctx.fillStyle = "#fff"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.rect(x - h * 0.11, y - h * 0.75, h * 0.22, h * 0.75); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c8372d";
  ctx.beginPath(); ctx.moveTo(x - h * 0.11, y - h * 0.75); ctx.lineTo(x, y - h); ctx.lineTo(x + h * 0.11, y - h * 0.75); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x - h * 0.11, y); ctx.lineTo(x - h * 0.26, y + 1); ctx.lineTo(x - h * 0.11, y - h * 0.25); ctx.fill();
  ctx.beginPath(); ctx.moveTo(x + h * 0.11, y); ctx.lineTo(x + h * 0.26, y + 1); ctx.lineTo(x + h * 0.11, y - h * 0.25); ctx.fill();
  if (flame) {
    ctx.fillStyle = "#f7a531";
    ctx.beginPath(); ctx.moveTo(x - h * 0.09, y); ctx.lineTo(x, y + h * (0.45 + 0.2 * Math.random())); ctx.lineTo(x + h * 0.09, y); ctx.fill();
  }
}
// Before the main parachute opens, it falls fast under a small streamer.
function streamerIcon(x: number, y: number) {
  ctx.strokeStyle = "#f08a24"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, y - 2); ctx.quadraticCurveTo(x + 4, y - 8, x - 1, y - 12); ctx.quadraticCurveTo(x - 5, y - 16, x + 1, y - 20); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1; ctx.fillRect(x - 1.5, y - 2, 3, 7); ctx.strokeRect(x - 1.5, y - 2, 3, 7);
}
const fallIcon = (x: number, y: number, h: number) => (h > MAIN ? streamerIcon(x, y) : chuteIcon(x, y));
function chuteIcon(x: number, y: number) {
  ctx.fillStyle = "#f08a24"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(x, y - 12, 9, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 9, y - 12); ctx.lineTo(x, y); ctx.lineTo(x + 9, y - 12); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.fillRect(x - 1.5, y - 2, 3, 7); ctx.strokeRect(x - 1.5, y - 2, 3, 7);
}
// A pickup seen from the side, with the rocket in the bed on the way home.
function truckIcon(x: number, y: number, right: boolean, loaded: boolean) {
  const f = right ? 1 : -1;
  ctx.strokeStyle = "#2a2a2a"; ctx.lineWidth = 1;
  ctx.fillStyle = "#5c7a3a";
  ctx.beginPath(); ctx.rect(x - 11, y - 6, 22, 6); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.rect(x + (f > 0 ? 2 : -9), y - 12, 7, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#cfe3f2"; ctx.fillRect(x + (f > 0 ? 4 : -7), y - 11, 4, 4);
  if (loaded) { ctx.fillStyle = "#fff"; ctx.fillRect(x + (f > 0 ? -10 : 0), y - 9, 10, 3); ctx.strokeRect(x + (f > 0 ? -10 : 0), y - 9, 10, 3); }
  ctx.fillStyle = "#222";
  ctx.beginPath(); ctx.arc(x - 6, y + 1, 3, 0, 6.283); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 6, y + 1, 3, 0, 6.283); ctx.fill();
}
// Pixels a thing is drawn above its shadow for each km of height, for a flight that tops out at "top" km.
const liftOf = (top: number) => Math.min(S * 0.45, 260 / Math.max(1, top));
const AIM_R = 44; // pixels from the pad to the edge of the aiming ring
function dishIcon(x: number, y: number, big: boolean, ghost: boolean) {
  const r = big ? 11 : 7;
  ctx.globalAlpha = ghost ? 0.45 : 1;
  ctx.strokeStyle = "#333"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - r); ctx.moveTo(x - 5, y); ctx.lineTo(x + 5, y); ctx.stroke();
  ctx.fillStyle = "#f4f1e8";
  ctx.beginPath(); ctx.ellipse(x + 1, y - r - 2, r, r * 0.5, -0.6, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 1, y - r - 2); ctx.lineTo(x + 1 + r * 0.6, y - r - 2 - r * 0.8); ctx.stroke();
  ctx.globalAlpha = 1;
}
function boatIcon(x: number, y: number, loaded: boolean) {
  ctx.fillStyle = "#f4f1e8"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(x - 10, y - 3); ctx.lineTo(x + 11, y - 3); ctx.lineTo(x + 7, y + 3); ctx.lineTo(x - 8, y + 3); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c8372d"; ctx.fillRect(x - 3, y - 8, 6, 5); ctx.strokeRect(x - 3, y - 8, 6, 5);
  if (loaded) { ctx.fillStyle = "#f08a24"; ctx.fillRect(x - 9, y - 5, 5, 2); }
}

// The flight seen from the south: the land on the left, the sea on the right, and height to scale.
// A long flight seen from far to the south: the curve of the Earth, and the path over it.
// The view pulls back as far as the path goes, until the whole Earth is in it.
function farView(job: Job, o: Outlook, f?: Flight) {
  const w = 340, x0 = 12, y0 = H - 38 - w, R = RE / 1000;
  const pts = [...o.trail, ...(f ? f.sim.trail : [])];
  let lo = -40, hi = 40, bot = -20, top = 60;
  for (const p of pts) { lo = Math.min(lo, p.d); hi = Math.max(hi, p.d); bot = Math.min(bot, p.z); top = Math.max(top, p.z); }
  if (hi - lo > 0.9 * R || top - bot > 0.9 * R) { lo = Math.min(lo, -R); hi = Math.max(hi, R); bot = Math.min(bot, -2 * R); top = Math.max(top, 0); } // the whole Earth
  const pad = 0.12 * Math.max(hi - lo, top - bot);
  lo -= pad; hi += pad; bot -= pad; top += pad;
  const sc = Math.min(w / (hi - lo), w / (top - bot));
  const X = (d: number) => x0 + w / 2 + (d - (lo + hi) / 2) * sc, Y = (z: number) => y0 + w / 2 - (z - (bot + top) / 2) * sc;
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0, w, w); ctx.clip();
  ctx.fillStyle = "#0e1a2b"; ctx.fillRect(x0, y0, w, w);
  // The Earth, the air around it, and the line where space starts.
  const ex = X(0), ey = Y(-R);
  ctx.fillStyle = "rgba(120,170,220,0.18)"; ctx.beginPath(); ctx.arc(ex, ey, (R + 60) * sc, 0, 6.283); ctx.fill();
  ctx.fillStyle = "#2f76a3"; ctx.beginPath(); ctx.arc(ex, ey, R * sc, 0, 6.283); ctx.fill();
  ctx.strokeStyle = "#8fb56a"; ctx.lineWidth = 3; // the coast the range stands on
  ctx.beginPath(); ctx.arc(ex, ey, R * sc - 1, -Math.PI / 2 - 0.12, -Math.PI / 2); ctx.stroke();
  ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
  ctx.beginPath(); ctx.arc(ex, ey, (R + SPACE) * sc, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
  // Where it is expected to go.
  ctx.strokeStyle = o.orbit ? "rgba(140,230,150,0.9)" : "rgba(255,255,255,0.75)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(X(0), Y(0));
  for (const p of o.trail) ctx.lineTo(X(p.d), Y(p.z));
  ctx.stroke(); ctx.setLineDash([]);
  const last = o.trail[o.trail.length - 1];
  if (last && !o.orbit) {
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X(last.d) - 4, Y(last.z) - 4); ctx.lineTo(X(last.d) + 4, Y(last.z) + 4); ctx.moveTo(X(last.d) + 4, Y(last.z) - 4); ctx.lineTo(X(last.d) - 4, Y(last.z) + 4); ctx.stroke();
  }
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(0), Y(0), 3, 0, 6.283); ctx.fill();
  if (f) {
    const s = f.sim;
    ctx.strokeStyle = "#f7a531"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(X(0), Y(0));
    for (const p of s.trail) ctx.lineTo(X(p.d), Y(p.z));
    ctx.lineTo(X(s.px / 1000), Y(s.pz / 1000)); ctx.stroke();
    ctx.save(); ctx.translate(X(s.px / 1000), Y(s.pz / 1000)); ctx.rotate(Math.atan2(s.vx, s.vz));
    if (s.phase === "chute") { ctx.fillStyle = "#f08a24"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 6.283); ctx.fill(); } else rocketIcon(0, 7, 15, s.burning);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = "rgba(255,255,255,0.5)"; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, w, w);
  const km = (n: number) => Math.round(n).toLocaleString("en-US");
  const white = (text: string, y: number, color = "#fff") => { ctx.font = "600 12px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.fillStyle = color; ctx.fillText(text, x0 + 10, y); };
  const s = f?.sim;
  if (s ? s.orbit : o.orbit) white(`Stays up: ${km(s ? s.peri : o.peri)} to ${km(s ? s.apo : o.apo)} km`, y0 + 20, "#9be8a4");
  else if (s) white(`${km(heightOf(s))} km up, ${km(Math.hypot(s.vx, s.vy, s.vz) / 1000 * 3600)} km/h`, y0 + 20);
  else { white(`Highest ${km(o.h)} km`, y0 + 20); white(`Comes down ${km(o.range)} km away`, y0 + 38); }
}

function sideView(job: Job, o: Outlook, f?: Flight) {
  const x0 = 12, w = 252, base = H - 38;
  let y1 = 300;
  const pts = f ? f.sim.trail : [], now = f ? at(f.sim) : null;
  let lo = Math.min(PAD.x - 0.8, o.cx - o.r - 0.3), hi = Math.max(PAD.x + 0.8, o.cx + o.r + 0.3);
  for (const p of o.trail) { lo = Math.min(lo, p.x - 0.3); hi = Math.max(hi, p.x + 0.3); }
  for (const p of pts) { lo = Math.min(lo, p.x - 0.3); hi = Math.max(hi, p.x + 0.3); }
  const top = Math.max(job.H * 1.2, o.h * 1.12, f ? f.sim.apogee * 1.06 : 0);
  const sc = Math.min((w - 64) / (hi - lo), (base - y1 - 30) / top);
  y1 = Math.max(y1, base - top * sc - 34); // no taller than the flight needs
  const left = x0 + 40 + (w - 64 - (hi - lo) * sc) / 2;
  const X = (x: number) => left + (x - lo) * sc, Y = (h: number) => base - h * sc;
  ctx.fillStyle = "rgba(255,255,255,0.88)"; ctx.fillRect(x0, y1, w, base - y1 + 26);
  ctx.strokeStyle = "rgba(0,0,0,0.25)"; ctx.lineWidth = 1; ctx.strokeRect(x0 + 0.5, y1 + 0.5, w, base - y1 + 26);
  // The ground under the flight.
  for (let i = x0 + 1; i < x0 + w; i += 3) {
    const g = ground(lo + (i - left) / sc, o.cy);
    ctx.fillStyle = g === "sea" ? "#3f86b0" : g === "beach" ? "#e8dcb0" : g === "hills" ? "#7f9462" : "#b8c484";
    ctx.fillRect(i, base - (g === "hills" ? 5 : 0), 3, 9 + (g === "hills" ? 5 : 0));
  }
  // Heights.
  const stepH = top > 60 ? 20 : top > 20 ? 5 : top > 8 ? 2 : 1;
  for (let h = stepH; h <= top; h += stepH) {
    ctx.strokeStyle = "rgba(0,0,0,0.1)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 + 30, Y(h)); ctx.lineTo(x0 + w - 6, Y(h)); ctx.stroke();
    label(`${h}`, x0 + 26, Y(h) + 4, "#555", 10, "right");
  }
  label("km", x0 + 20, y1 + 16, "#555", 10);
  ctx.strokeStyle = "#1c6b2c"; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
  ctx.beginPath(); ctx.moveTo(x0 + 30, Y(job.H)); ctx.lineTo(x0 + w - 6, Y(job.H)); ctx.stroke(); ctx.setLineDash([]);
  label(`${job.H} km wanted`, x0 + w - 10, Y(job.H) - 5, "#1c6b2c", 11, "right");
  if (top > SPACE && job.H !== SPACE) label("space", x0 + w - 10, Y(SPACE) - 4, "#555", 10, "right");
  // The wind at each height, as far as it blows toward the sea or the land.
  const wind = f ? f.sim.wind : o.wind;
  ctx.strokeStyle = ctx.fillStyle = "rgba(40,90,140,0.75)"; ctx.lineWidth = 1.5;
  for (let i = 0; i < 9; i++) {
    const h = (top * (i + 0.5)) / 9, u = windAt(wind, h).u, len = Math.max(-34, Math.min(34, u * 2.2)), ax = x0 + 62, ay = Y(h);
    if (Math.abs(len) < 2) { ctx.beginPath(); ctx.arc(ax, ay, 1.5, 0, 6.283); ctx.fill(); continue; }
    const d = Math.sign(len);
    ctx.beginPath(); ctx.moveTo(ax - len / 2, ay); ctx.lineTo(ax + len / 2, ay); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax + len / 2 + d * 2, ay); ctx.lineTo(ax + len / 2 - d * 4, ay - 3.5); ctx.lineTo(ax + len / 2 - d * 4, ay + 3.5); ctx.fill();
  }
  label("wind", x0 + 62, y1 + 16, "rgba(40,90,140,1)", 10);
  // Where it is expected to go, and how far off it may land.
  ctx.strokeStyle = "rgba(40,40,40,0.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(X(PAD.x), Y(0));
  for (const p of o.trail) ctx.lineTo(X(p.x), Y(p.h));
  ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(30,30,30,0.7)"; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(X(o.cx - o.r), base + 1); ctx.lineTo(X(o.cx + o.r), base + 1); ctx.stroke();
  ctx.fillStyle = "#555"; ctx.fillRect(X(PAD.x) - 5, base - 2, 10, 3);
  if (!f || !now) {
    const a = aimOf(job);
    ctx.save(); ctx.translate(X(PAD.x), base - 2); ctx.rotate((a.x * Math.PI) / 180); rocketIcon(0, 0, 18); ctx.restore();
    const short = o.h < job.H;
    label(`about ${o.h.toFixed(1)} km`, x0 + w - 10, Y(o.h) + (short ? 14 : -5) + (Math.abs(o.h - job.H) * sc < 14 && !short ? -14 : 0), short ? "#b3261e" : "#222", 11, "right");
    return;
  }
  // Where it has been: green while the dish hears it.
  const s = f.sim, data = state.dish > 0 && job.needs === "data";
  let prev = { x: PAD.x, h: 0 };
  for (const p of [...pts, { ...now, r: s.near, c: s.phase === "chute" }]) {
    ctx.strokeStyle = data && p.r ? "#2a9646" : p.c ? "#b0722a" : "#c8372d"; ctx.lineWidth = p.c ? 1.5 : 2.5;
    ctx.beginPath(); ctx.moveTo(X(prev.x), Y(prev.h)); ctx.lineTo(X(p.x), Y(p.h)); ctx.stroke();
    prev = p;
  }
  const x = X(now.x), y = Y(now.h);
  if (s.phase === "chute") fallIcon(x, y, now.h);
  else if (s.phase === "debris") { ctx.fillStyle = "#555"; for (let i = 0; i < 4; i++) ctx.fillRect(x - 6 + i * 4, y - (i % 2) * 5, 3, 3); }
  else { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(s.vx, Math.max(1, s.vz) + 0.001)); rocketIcon(0, 6, 16, s.burning); ctx.restore(); }
  if (s.phase === "chute" || s.phase === "debris") {
    const ok = s.apogee >= job.H;
    label(`reached ${s.apogee.toFixed(1)} km`, x0 + w - 10, Y(s.apogee) + (ok ? -18 : 14), ok ? "#1c6b2c" : "#b3261e", 11, "right");
    if (data && s.heard < Math.min(job.H, s.apogee)) label(`dish lost it at ${s.heard.toFixed(0)} km`, x0 + w - 10, Y(s.heard) + 14, "#8a5a00", 11, "right");
  }
}

function draw() {
  const pic = zoom < 0.01 ? near : far;
  ctx.fillStyle = "#3478a0"; ctx.fillRect(0, 0, W, H);
  if (pic) ctx.drawImage(pic.img, sx(pic.x0), sy(pic.y0), pic.w * S, pic.h * S);
  // The road inland and the track to the pad.
  ctx.strokeStyle = "#d9c89a"; ctx.lineWidth = 4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(sx(SHED.x), sy(SHED.y) + 10);
  for (let x = SHED.x; x > ox - 0.5; x -= 0.25) ctx.lineTo(sx(x), sy(SHED.y + 0.5 * n1(x * 0.7 + 11) * Math.min(1, (SHED.x - x) / 1.5)) + 10);
  ctx.stroke();
  ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(sx(SHED.x), sy(SHED.y) + 10); ctx.lineTo(sx(PAD.x), sy(PAD.y) + 2); ctx.stroke();

  // Where the selected flight would come down.
  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  const day = ask !== null ? today() : hoverDay ?? pick ?? sel?.day ?? null;
  let pred: Outlook | null = null;
  if (sel && day !== null && !flights.some((f) => f.manual)) {
    const o = (pred = outlook(sel, sel.motor, day));
    const radio = sel.needs === "data" && state.dish > 0, fetch = state.boat && o.calm;
    const wet = radio || fetch; // the sea does not cost the job
    for (const d of o.dots) {
      ctx.fillStyle = d.g === "sea" ? (wet ? "rgba(255,255,255,0.55)" : "rgba(179,38,30,0.75)") : o.high ? "rgba(179,38,30,0.75)" : d.g === "hills" ? "rgba(120,80,20,0.7)" : "rgba(255,255,255,0.8)";
      ctx.beginPath(); ctx.arc(sx(d.x), sy(d.y), 2.2, 0, 6.283); ctx.fill();
    }
    ctx.strokeStyle = "rgba(40,40,40,0.6)"; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(sx(o.cx), sy(o.cy), o.r * S, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx(PAD.x), sy(PAD.y));
    for (const p of o.trail) { if (Math.abs(p.d) > 80) break; ctx.lineTo(sx(p.x), sy(p.y)); } // only as far as the range's own map
    ctx.stroke();
    ctx.setLineDash([]);
    const short = o.h < sel.H, ly = Math.max(175, sy(o.cy) - o.r * S - 5);
    let text = `${dayName(day)}: about ${o.h.toFixed(1)} km`;
    if (short) text += ` (${sel.H} wanted)`;
    label(text, sx(o.cx), ly - 15, short ? "#b3261e" : "#222", 13);
    let risk = "open ground", tone = "#1c6b2c";
    if (o.sea > 0.04) { risk = `${Math.round(o.sea * 10) * 10 || 5}% sea`; tone = "#b3261e"; }
    else if (o.hills > 0.04) { risk = `${Math.round(o.hills * 10) * 10 || 5}% hills`; tone = "#7a5a14"; }
    if (o.sea > 0.04 && radio) {
      const all = o.heard >= sel.H;
      risk = all ? "dish tracks it all the way" : `dish loses it at ${o.heard.toFixed(0)} km`;
      tone = all ? "#1c6b2c" : "#8a5a00";
    } else if (o.sea > 0.04 && state.boat) {
      risk = o.calm ? `${risk}, boat can recover it` : `${risk}, too rough for the boat`;
      tone = o.calm ? "#1c6b2c" : "#b3261e";
    } else if (o.high) {
      risk = sel.needs === "data" ? "no dish to receive the data" : "no boat to recover it";
    }
    if (o.high && o.land > 0.04) { risk = "could come down on land"; tone = "#b3261e"; }
    label(risk, sx(o.cx), ly, tone, 12);
  }

  // The shed, its rockets, the pad.
  const hx = sx(SHED.x), hy = sy(SHED.y);
  ctx.fillStyle = "#8d6e4f"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
  ctx.fillRect(hx - 18, hy - 8, 36, 18); ctx.strokeRect(hx - 18, hy - 8, 36, 18);
  ctx.fillStyle = "#b24a35"; ctx.beginPath(); ctx.moveTo(hx - 21, hy - 8); ctx.lineTo(hx, hy - 20); ctx.lineTo(hx + 21, hy - 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  let slot = 0;
  for (let k = 0; k < MOTORS.length; k++) for (let i = 0; i < state.fleet[k]; i++) rocketIcon(hx - 28 - slot++ * 9, hy + 10, MOTORS[k].tall);
  if (state.jobs.some((j) => j.status === "offer")) {
    ctx.fillStyle = "#2c5d8a"; ctx.fillRect(hx - 12, hy + 18, 16, 8); ctx.strokeRect(hx - 12, hy + 18, 16, 8);
    ctx.fillStyle = "#cfe3f2"; ctx.fillRect(hx - 2, hy + 19, 5, 4);
  }
  const plus = (x: number, y: number) => {
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = "#1c6b2c"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y); ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3); ctx.stroke();
  };
  const busy = (w: string) => state.building.some((b) => b.what === w);
  {
    const x = sx(DISH_AT.x), y = sy(DISH_AT.y);
    dishIcon(x, y, state.dish + (busy("dish") ? 1 : 0) > 1, state.dish === 0);
    if (!busy("dish") && DISHES[state.dish + 1]) plus(x + 13, y - 2);
    const hx2 = sx(HUT_AT.x), hy2 = sy(HUT_AT.y);
    ctx.globalAlpha = state.hut ? 1 : 0.45;
    ctx.fillStyle = "#e9e4d4"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
    ctx.fillRect(hx2 - 7, hy2 - 6, 14, 10); ctx.strokeRect(hx2 - 7, hy2 - 6, 14, 10);
    ctx.fillStyle = "#d8443a"; ctx.beginPath(); ctx.arc(hx2 + 9, hy2 - 9, 4, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx2 + 9, hy2 - 5); ctx.lineTo(hx2 + 6, hy2 + 3); ctx.stroke();
    ctx.globalAlpha = 1;
    if (!state.hut && !busy("hut")) plus(hx2 - 11, hy2 - 2);
  }
  if (state.stand || state.building.some((b) => b.what === "stand")) {
    const x = sx(STAND_AT.x), y = sy(STAND_AT.y);
    ctx.globalAlpha = state.stand ? 1 : 0.45;
    ctx.strokeStyle = "#333"; ctx.lineWidth = 2; ctx.fillStyle = "#8a8a84";
    ctx.fillRect(x - 12, y, 24, 5); ctx.strokeRect(x - 12, y, 24, 5);
    ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x - 4, y - 16); ctx.lineTo(x + 4, y - 16); ctx.lineTo(x + 8, y); ctx.stroke();
    ctx.globalAlpha = 1;
    if (state.unknowns.some((k) => k.state === "testing")) {
      rocketIcon(x, y - 1, 16);
      ctx.fillStyle = "#f7a531"; ctx.beginPath(); ctx.moveTo(x - 3, y); ctx.lineTo(x + 14 + 8 * Math.random(), y + 3); ctx.lineTo(x + 3, y + 5); ctx.fill();
    }
  }
  {
    const jx = sx(JETTY.x), jy = sy(JETTY.y);
    ctx.strokeStyle = "#7a5c3a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(jx - 4, jy); ctx.lineTo(jx + 14, jy); ctx.stroke();
    if (!state.boat) { ctx.globalAlpha = 0.45; boatIcon(jx + 18, jy + 7, false); ctx.globalAlpha = 1; if (!busy("boat")) plus(jx + 33, jy + 4); }
    else if (!state.boatOut) boatIcon(jx + 18, jy + 7, false);
  }
  const px = sx(PAD.x), py = sy(PAD.y);
  ctx.fillStyle = "#9a9a94"; ctx.beginPath(); ctx.ellipse(px, py + 2, 11, 5, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#444"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 4, py + 2); ctx.lineTo(px + 4, py - 24); ctx.stroke();
  const frac = state.t - today();
  const waiting = state.jobs.find((j) => j.status === "planned" && j.day === today());
  if (waiting && frac < 0.5 && state.fleet[waiting.motor] > 0) {
    // On the launcher, leaning the way it will fly on this map.
    const a = aimOf(waiting), th = (Math.hypot(a.x, a.y) * Math.PI) / 180, n = Math.hypot(a.x, a.y) || 1;
    const k = liftOf(stillAir(waiting.motor, waiting.heavy));
    ctx.save(); ctx.translate(px, py + 1);
    ctx.rotate(Math.atan2((Math.sin(th) * a.x * S) / n, Math.cos(th) * k - (Math.sin(th) * a.y * S) / n));
    rocketIcon(0, 0, MOTORS[waiting.motor].tall + 2); ctx.restore();
  }
  // The crew.
  for (let i = 0; i < 3; i++) {
    if (crew[i].hidden) continue;
    const home = crew[i].x === SHED.x && crew[i].y === SHED.y;
    const cx = sx(crew[i].x) + (home ? 8 + i * 6 : i * 3), cy = sy(crew[i].y) + (home ? 16 + (i % 2) * 4 : 6 + (i % 2) * 3);
    ctx.fillStyle = ["#2b3a67", "#7a2e4d", "#2f6b4a"][i];
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, 6.283); ctx.fill();
  }
  // The morning balloon, lifted by its height like everything else in the air.
  if (balloon) {
    const k = liftOf(BALLOON_TOP), bx = sx(balloon.x), by = sy(balloon.y) - balloon.h * k;
    ctx.strokeStyle = "rgba(200,55,45,0.45)"; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
    ctx.beginPath();
    for (const q of balloon.trail.slice(-5)) ctx.lineTo(sx(q.x), sy(q.y) - q.h * k);
    ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = `rgba(0,0,0,${0.22 - 0.12 * Math.min(1, balloon.h / 8)})`;
    ctx.beginPath(); ctx.ellipse(sx(balloon.x), sy(balloon.y), 4, 2, 0, 0, 6.283); ctx.fill();
    ctx.fillStyle = "#d8443a"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(bx, by - 5, 4 + Math.min(3, balloon.h / 5), 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(bx, by - 1); ctx.lineTo(bx, by + 5); ctx.stroke();
  }

  const aj = aimJob();
  if (aj && !flights.some((f) => f.manual)) {
    const a = aimOf(aj), M = MOTORS[aj.motor], kx = px + (a.x / M.max) * AIM_R, ky = py + (a.y / M.max) * AIM_R;
    ctx.strokeStyle = "rgba(30,30,30,0.55)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(px, py, AIM_R, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = "#c8372d"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.fillStyle = "#f7a531"; ctx.strokeStyle = "#333"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(kx, ky, 7, 0, 6.283); ctx.fill(); ctx.stroke();
    const deg = Math.hypot(a.x, a.y);
    label(aiming || aj.aim ? `${deg.toFixed(deg < 5 && M.max < 10 ? 1 : 0)}\u00b0 lean` : "Aim", px, py - AIM_R - 6, "#222", 12);
  }

  // Rockets lying where they came down, and the truck.
  for (const j of state.jobs) {
    if (j.status !== "down" || !j.land) continue;
    const trip = state.truck?.id === j.id ? state.truck : state.boatOut?.id === j.id ? state.boatOut : null;
    if (trip && (state.t - trip.t0) / trip.dur >= 0.5) continue; // picked up
    const x = sx(j.land.x), y = sy(j.land.y);
    ctx.fillStyle = "#f08a24"; ctx.beginPath(); ctx.ellipse(x + 7, y - 1, 7, 4, 0.4, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "#333"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.fillRect(x - 8, y, 12, 3); ctx.strokeRect(x - 8, y, 12, 3);
  }
  const bo = state.boatOut, bj = bo && state.jobs.find((j) => j.id === bo.id);
  if (bo && bj?.land) {
    const q = Math.min(1, (state.t - bo.t0) / bo.dur), k = q < 0.45 ? q / 0.45 : q < 0.55 ? 1 : (1 - q) / 0.45;
    boatIcon(sx(JETTY.x + (bj.land.x - JETTY.x) * k) + 18, sy(JETTY.y + (bj.land.y - JETTY.y) * k) + 7, q >= 0.5);
  }
  const tr = state.truck, tj = tr && state.jobs.find((j) => j.id === tr.id);
  if (tr && tj?.land) {
    const q = Math.min(1, (state.t - tr.t0) / tr.dur), k = q < 0.45 ? q / 0.45 : q < 0.55 ? 1 : (1 - q) / 0.45;
    const x = sx(SHED.x + (tj.land.x - SHED.x) * k), y = sy(SHED.y + (tj.land.y - SHED.y) * k);
    ctx.strokeStyle = "rgba(60,60,60,0.45)"; ctx.lineWidth = 1.5; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(hx, hy + 10); ctx.lineTo(sx(tj.land.x), sy(tj.land.y)); ctx.stroke(); ctx.setLineDash([]);
    truckIcon(x, y, (q < 0.5) === (tj.land.x > SHED.x), q >= 0.5);
    if (tr.dur > 1.5) label(`back ${dayName(Math.floor(tr.t0 + tr.dur))}`, x, y - 10, "#444", 11);
  }

  // Flights: a shadow on the ground, and the rocket or parachute lifted above it by its height.
  for (const f of flights) {
    if (!f.manual) { const q = at(f.sim); label(f.job.who, sx(q.x), sy(q.y) + 16, "#333", 10); }
    const s = f.sim, a = at(s), x = sx(a.x), y = sy(a.y), k = liftOf(Math.max(f.top, s.apogee)), lift = a.h * k;
    const rising = s.phase !== "chute";
    // Its shadow and the track of the shadow over the ground.
    ctx.strokeStyle = "rgba(0,0,0,0.22)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(sx(PAD.x), sy(PAD.y));
    for (const p of s.trail) ctx.lineTo(sx(p.x), sy(p.y));
    ctx.lineTo(x, y); ctx.stroke();
    ctx.fillStyle = `rgba(0,0,0,${0.3 - 0.15 * Math.min(1, a.h / 10)})`;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 3, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 1; ctx.setLineDash([2, 4]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - lift); ctx.stroke(); ctx.setLineDash([]);
    // The path it has flown, lifted by its height, so a leaning rocket is seen to lean.
    let px0 = sx(PAD.x), py0 = sy(PAD.y);
    for (const p of [...s.trail, { ...a, c: !rising }]) {
      const qx = sx(p.x), qy = sy(p.y) - p.h * k;
      ctx.strokeStyle = p.c ? "rgba(255,255,255,0.5)" : "rgba(255,255,255,0.85)"; ctx.lineWidth = p.c ? 1 : 3;
      ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(qx, qy); ctx.stroke();
      px0 = qx; py0 = qy;
    }
    if (state.dish && f.job.needs === "data" && s.near) {
      ctx.strokeStyle = "rgba(40,150,70,0.9)"; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(sx(DISH_AT.x) + 1, sy(DISH_AT.y) - 12); ctx.lineTo(x, y - lift); ctx.stroke(); ctx.setLineDash([]);
    }
    if (s.phase === "debris") { ctx.fillStyle = "#555"; for (let i = 0; i < 4; i++) ctx.fillRect(x - 6 + i * 4, y - lift - (i % 2) * 5, 3, 3); }
    else if (rising) {
      // Pointing the way it moves on the map.
      ctx.save(); ctx.translate(x, y - lift);
      ctx.rotate(Math.atan2((s.vx * S) / 1000, (s.vz * k) / 1000 - (s.vy * S) / 1000));
      rocketIcon(0, 6, MOTORS[f.job.motor].tall + 2, s.burning); ctx.restore();
    } else fallIcon(x, y - lift, a.h);
  }
  // From the side: the flight being watched, or the one being planned.
  const mf = flights.find((f) => f.manual);
  const long = (o: Outlook, j: Job) => o.far || !!MOTORS[j.motor].follow;
  if (mf) (long(mf.pred, mf.job) ? farView : sideView)(mf.job, mf.pred, mf);
  else if (sel && pred) (long(pred, sel) ? farView : sideView)(sel, pred);
  const sites = el("sites");
  sites.style.left = sx(DISH_AT.x) + "px"; sites.style.top = sy(DISH_AT.y) - 30 + "px";
  const stand = el("stand");
  stand.style.left = sx(STAND_AT.x) + "px"; stand.style.top = sy(STAND_AT.y) + 14 + "px";
  const hut = el("hut");
  hut.style.left = sx(HUT_AT.x) + "px"; hut.style.top = sy(HUT_AT.y) - 34 + "px"; hut.style.transform = "translate(-100%, 0)";
  const dock = el("dock");
  dock.style.left = sx(JETTY.x) + 30 + "px"; dock.style.top = sy(JETTY.y) + 16 + "px";
  for (const f of floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 4);
    label(f.text, sx(f.x), sy(f.y) - 26 - f.age * 12, f.color, 16);
    ctx.globalAlpha = 1;
  }
}

// ---------- Panels ----------
const el = (id: string) => document.getElementById(id)!;
const money = (n: number) => (n < 0 ? "-$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
function arrow(w: { u: number; v: number; lead: number }) {
  const k = 2.4, cx = 28, cy = 20, dx = w.u * k, dy = w.v * k, len = Math.hypot(dx, dy) || 1;
  const x0 = cx - dx / 2, y0 = cy - dy / 2, x1 = cx + dx / 2, y1 = cy + dy / 2;
  const ux = dx / len, uy = dy / len, h = Math.min(6, len * 0.6);
  const head = `${x1},${y1} ${x1 - ux * h - uy * h * 0.6},${y1 - uy * h + ux * h * 0.6} ${x1 - ux * h + uy * h * 0.6},${y1 - uy * h - ux * h * 0.6}`;
  const blur = w.lead > 0 ? `<circle cx="${x1}" cy="${y1}" r="${w.lead * DRIFT_PER_DAY * k}" fill="rgba(0,0,0,0.13)"/>` : "";
  return `<svg width="56" height="40" viewBox="0 0 56 40">${blur}<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}" stroke="#222" stroke-width="2.2" stroke-linecap="round"/><polygon points="${head}" fill="#222"/></svg>`;
}
function glyph(kind: "in" | "away" | "due") {
  const fill = kind === "in" ? "#fff" : "none", dash = kind === "due" ? ' stroke-dasharray="2 1.5"' : "", op = kind === "in" ? 1 : 0.6;
  const title = kind === "in" ? "in the shed" : kind === "away" ? "out, not back yet" : "on order";
  return `<svg width="9" height="18" viewBox="0 0 9 18" opacity="${op}"><title>${title}</title><path d="M4.5 1 L7 5 V15 L8.5 17 H0.5 L2 15 V5 Z" fill="${fill}" stroke="#333" stroke-width="1"${dash}/><path d="M4.5 1 L7 5 H2 Z" fill="${kind === "in" ? "#c8372d" : "none"}"/></svg>`;
}
// What a job asks for, in one line.
function want(j: Job, d: number) {
  if (j.kind === "spent") return "";
  const left = j.due - d;
  const due = j.kind === "prize" ? "no deadline" : `due ${dayName(j.due)} <span class="${left <= 1 ? "soon" : ""}">(${left <= 0 ? "today" : left === 1 ? "tomorrow" : `${left} days`})</span>`;
  if (j.orbitJob) return `<div class="want"><b>Orbit</b> <span class="due">no deadline</span> <b class="pay">${money(j.pay)}</b></div>`;
  return `<div class="want"><b>${j.H} km</b>, ${j.needs === "data" ? "data" : "instrument"}${j.heavy ? ", heavy" : ""} <span class="due">${due}</span> <b class="pay">${money(j.pay)}</b></div>`;
}
const MOUSE = `<svg width="14" height="20" viewBox="0 0 14 20"><rect x="1" y="1" width="12" height="18" rx="6" fill="#fff" stroke="#fff" stroke-width="1.5"/><path d="M7 1 H6 A5 5 0 0 0 1 7 V8 H7 Z" fill="#f7a531"/><path d="M7 1 V8 M1 8 H13" stroke="#333" stroke-width="1"/></svg>`;
function render() {
  dirty = false;
  const d = today(), frac = state.t - d;
  const w = waitingOn(), held = w === "over" || w === "flight" ? "" : w;
  el("hud").innerHTML = `
    <div class="date">${dayName(d)}, week ${Math.floor(d / 7) + 1}
      ${w === "flight" ? "" : held && held !== "Paused" ? `<span class="clock held">${held}</span>` : `<button class="clock" data-act="speed" data-v="${state.speed ? 0 : 1}">${state.speed ? "Pause" : "Resume"}</button>`}</div>
    <div class="money">${money(state.money)} <span>${state.money > 0 ? (state.money / (BURN * 30)).toFixed(1) + " months left" : "out of money"}</span></div>
    <div class="shed"><div class="cap2">Rockets</div>${MOTORS.map((m, i) => !shown(i) ? "" : `<div class="fleet">
      <span class="nm">${m.name}</span><span class="gl">${glyph("in").repeat(state.fleet[i])}${glyph("away").repeat(state.away[i])}${onOrder(i).map((o) => glyph("due") + `<i>${dayName(o.day)}</i>`).join("")}</span>
      <button data-act="buy" data-v="${i}">Buy ${money(m.price)}, ${m.days} days</button></div>`).join("")}</div>`;

  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  let strip = "";
  for (let k = 0; k < 8; k++) {
    const day = d + k, f = forecast(day, d);
    const why = !sel ? "" : k === 0 && (frac >= MORNING || state.morning === d) ? "past" : railTaken(day, sel) ? "pad busy" : !free(sel.motor, day, sel) ? "no rocket" : "";
    const closed = why !== "" || (!sel && k === 0 && (frac >= MORNING || state.morning === d));
    const tint = f.u > 0 ? `rgba(70,140,190,${Math.min(0.5, f.u / 14)})` : `rgba(110,160,70,${Math.min(0.5, -f.u / 14)})`;
    const marks = state.jobs.map((j) =>
      (j.status === "planned" && j.day === day ? `<i class="fly${j.id === selected ? " mine" : ""}" title="${j.who}: launch"></i>` : "") +
      ((j.status === "open" || j.status === "planned") && j.due === day ? `<i class="due${j.id === selected ? " mine" : ""}" title="${j.who}: due"></i>` : "")).join("");
    strip += `<div class="day${sel && !closed ? " pick" : ""}${closed ? " closed" : ""}${k === 0 ? " today" : ""}${sel && pick === day ? " picked" : ""}" data-act="day" data-v="${day}" data-day="${day}" style="background:linear-gradient(${tint},${tint}),#fff">
      <b>${k === 0 ? "Today" : dayName(day)}</b>${arrow(f)}<span>${speedOf(f).toFixed(0)} m/s</span><div class="marks">${why ? `<em>${why}</em>` : sel && !sure(sel.motor, day, sel) ? `<em class="maybe">if back</em>` : marks}</div></div>`;
  }
  el("strip").innerHTML = `<div class="cap${sel && ask === null ? " cue" : ""}">${sel && ask === null ? "Pick a launch day" : "Wind forecast"}</div><div class="days">${strip}</div>`;

  el("jobs").innerHTML = state.jobs.filter((j) => j.status !== "offer").map((j) => {
    let status = "", cue = false;
    if (j.status === "open") { status = j.later ? "Later" : "Plan flight"; cue = !j.later && j.id !== selected; }
    if (j.kind === "prize" && j.status === "open") { status = "Your project"; cue = false; }
    if (j.status === "planned") status = `${j.byCrew ? "Crew launches" : "Launch"} ${j.day === d ? "today" : dayName(j.day!)}`;
    if (j.status === "flying") status = "In flight";
    if (j.status === "open" && crewOn(j)) { status = crewCan(j) ? "Crew is looking for a day" : "Crew has no rocket for it"; cue = !crewCan(j) && j.id !== selected; }
    if (j.status === "down") status = (j.paid && j.kind !== "spent" ? "Paid. " : "") + (j.sea ? "Boat recovering" : state.truck?.id === j.id ? "Truck recovering" : "Waiting for the truck");
    const open = j.id === selected && ask === null && (j.status === "open" || j.status === "planned");
    const motors = open ? `<div class="sizes">${MOTORS.map((m, i) => {
      if (!shown(i)) return "";
      const still = stillAir(i, j.heavy), due = onOrder(i)[0];
      const have = state.fleet[i] ? (state.fleet[i] > 1 ? `x${state.fleet[i]}` : "") : state.away[i] ? "away" : due ? `here ${dayName(due.day)}` : null;
      return `<div data-act="motor" data-v="${i}" class="size${j.motor === i ? " on" : ""}${still < j.H && !m.follow ? " short" : ""}${have === null ? " none" : ""}">
        <b>${m.name}</b><span class="km">${m.follow ? "to orbit" : `up to ${still.toFixed(1)} km`}</span><span class="fuel">${money(m.cost)} fuel</span>
        <span class="have">${have ?? "not owned"}</span></div>`;
    }).join("")}</div>` : "";
    const news = j.news && j.status === "open" ? `<div class="news">${j.news}</div>` : "";
    const set = open && pick !== null && pick !== j.day ? `<button data-act="plan" class="go">${j.status === "planned" ? "Move launch to" : "Set launch:"} ${pick === d ? "today" : dayName(pick)}</button>` : "";
    const later = open && j.status === "open" && j.kind !== "prize" ? `<button data-act="later">Decide later</button>` : "";
    const reg = regularOf(j), ri = reg ? state.regulars.indexOf(reg) : -1;
    const hand = reg && (reg.good >= 1 || reg.crew) && (j.status === "open" || j.status === "planned") ? `<button data-act="crew" data-v="${ri}">${reg.crew ? "Fly it myself" : "Give to the crew"}</button>` : "";
    const leave = set || later || hand ? `<div class="row">${set}${later}${hand}</div>` : "";
    const blocked = j.blocked && j.status === "open" ? `<div class="blocked">${j.blocked}</div>` : "";
    return `<div class="job${j.id === selected ? " sel" : ""}${j.routine ? " routine" : ""}${j.kind === "prize" ? " prize" : ""}" data-act="job" data-v="${j.id}">
      <div class="who">${j.who} <span class="status${cue ? " cue" : ""}">${status}</span></div>
      <div class="what">${j.what}</div>
      ${want(j, d)}${news}${blocked}${motors}${leave}</div>`;
  }).join("") + state.regulars.map((r, i) => state.jobs.some((j) => j.routine && j.who === r.who) ? "" : `<div class="job routine idle">
      <div class="who">${r.who} <span class="status">${r.crew ? "Crew, next" : "Next"} ${dayName(r.next)}</span></div>
      <div class="what">${r.what}, ${r.every === 7 ? "every week" : `every ${r.every} days`}</div>
      <div class="want"><b>${r.H} km</b>, ${r.needs === "data" ? "data" : "instrument"}${r.heavy ? ", heavy" : ""} <b class="pay">${money(r.pay)}</b></div>
      ${r.good >= 1 || r.crew ? `<div class="row"><button data-act="crew" data-v="${i}">${r.crew ? "Fly them myself" : "Give to the crew"}</button></div>` : ""}</div>`).join("");

  const o = state.jobs.find((j) => j.status === "offer");
  const box = el("offer");
  if (o) {
    box.style.left = sx(SHED.x) + "px"; box.style.top = sy(SHED.y) - 30 + "px";
    // What the range lacks for this job, so the player knows before saying yes.
    const lack: string[] = [];
    if (o.orbitJob) { if (!owned(ORB)) lack.push("a three-stage rocket"); }
    else if (o.kind === "prize") { lack.push("a two-stage rocket"); if (state.dish < 3) lack.push(`a dish with ${DISHES[3].range} km range`); }
    else if (!MOTORS.some((_, k) => stillAir(k, o.heavy) * 0.95 >= o.H && owned(k) > 0)) lack.push(o.H > 15 ? "a booster rocket" : "a bigger rocket");
    if (o.kind !== "prize" && o.H > 15 && o.needs === "data" && !state.dish) lack.push("a dish to receive the data");
    if (o.H > 15 && o.needs === "back" && !state.boat) lack.push("a boat to recover it from the sea");
    const left = o.due - d;
    const rows = `<dl class="spec">
      ${o.orbitJob ? `<dt>Goal</dt><dd>once round the Earth, never below ${SPACE} km</dd>` : `<dt>Height</dt><dd>${o.H} km${o.heavy ? ", heavy load" : ""}</dd>
      <dt>Deliver</dt><dd>${o.kind === "prize" ? "tracking data from your own dish" : o.needs === "data" ? "the data" : "the instrument, recovered"}</dd>
      `}<dt>Due</dt><dd>${o.kind === "prize" ? "no deadline" : o.kind === "contract" ? (o.every === 7 ? "every week" : `every ${o.every} days`) : `${dayName(o.due)} (${left} days)`}</dd>
      <dt>${o.kind === "prize" ? "Prize" : "Pays"}</dt><dd class="pay">${money(o.pay)}${o.kind === "contract" ? " per flight" : ""}</dd></dl>`;
    box.innerHTML = `<div class="card"><div class="who">${o.who}</div><div class="what">${o.what}</div>${rows}
      ${lack.length ? `<div class="need">You still need ${lack.join(" and ")}.</div>` : ""}
      <div class="row"><button data-act="accept" class="go">Accept</button><button data-act="decline">Decline</button></div></div>`;
  } else box.innerHTML = "";

  const quiet = !!o || flights.some((f) => f.manual); // nothing to buy while a card or a flight has the screen
  const dishUp = state.building.find((b) => b.what === "dish"), boatUp = state.building.find((b) => b.what === "boat");
  const next = DISHES[state.dish + 1];
  const hutUp = state.building.find((b) => b.what === "hut");
  el("sites").innerHTML = quiet ? "" : dishUp ? `<div class="note">Dish ready ${dayName(dishUp.day)}</div>`
    : next && site === "dish" ? `<button data-act="dish">${state.dish ? "Upgrade dish" : "Build dish"}: ${money(next.cost)}, ${next.days} days</button><div class="note">receives data during a flight, up to ${next.range} km away</div>` : "";
  el("dock").innerHTML = state.boat || quiet ? "" : boatUp ? `<div class="note">Boat here ${dayName(boatUp.day)}</div>`
    : site === "boat" ? `<button data-act="boat">Hire boat: ${money(BOAT_COST)}, ${BOAT_DAYS} days</button><div class="note">recovers sea landings in calm wind, ${money(BOAT_WAGE)}/day</div>` : "";
  el("hut").innerHTML = state.hut || quiet ? "" : hutUp ? `<div class="note">Balloon hut ready ${dayName(hutUp.day)}</div>`
    : site === "hut" ? `<button data-act="hut">Build balloon hut: ${money(HUT.cost)}, ${HUT.days} days</button><div class="note">a balloon every morning, for a sharper wind forecast</div>` : "";

  const standUp = state.building.find((b) => b.what === "stand"), testing = state.unknowns.some((k) => k.state === "testing");
  el("stand").innerHTML = state.space !== 1 || quiet ? ""
    : state.stand && state.unknowns.every((k) => k.state === "proven") ? `<div class="note">Two-stage rocket: all tests passed</div>` : standUp ? `<div class="note">Test stand ready ${dayName(standUp.day)}</div>`
    : !state.stand ? `<button data-act="stand">Build test stand: ${money(STAND.cost)}, ${STAND.days} days</button><div class="note">finds faults before they fly</div>`
    : `<div class="card unknowns"><div class="who">Two-stage rocket tests</div>${state.unknowns.map((k, i) => {
        const t = UNKNOWNS[i];
        const how = k.state === "untested" ? `<span class="odds">fails 1 in ${Math.round(1 / t.odds)}</span>${testing ? "" : `<button data-act="test" data-v="${i}">Test: ${money(t.cost)}, ${t.days} days</button>`}`
          : k.state === "testing" ? `<span class="odds">testing, result ${dayName(k.day)}</span>`
          : k.state === "fixing" ? `<span class="odds bad">failed, fixed ${dayName(k.day)}</span>` : `<span class="odds good">passed</span>`;
        return `<div class="unk"><b>${t.short}</b>${how}</div>`;
      }).join("")}</div>`;

  const a = state.jobs.find((j) => j.id === ask);
  if (a) {
    const out = outlook(a, a.motor, d), m = MOTORS[a.motor];
    const radio = a.needs === "data" && state.dish > 0, fetch = state.boat && out.calm;
    const unsure = a.motor === TWO ? state.unknowns.filter((k) => k.state !== "proven") : [];
    const over = out.high && out.land > 0.04; // a big rocket may not come down on land
    const low = out.h < a.H;
    const stake = out.orbit ? "" : out.far ? `It comes down ${Math.round(out.range).toLocaleString("en-US")} km away. The ${m.name} rocket (${money(m.price)}) will not come back.` : over ? "It could come down on land. Lean the launcher toward the sea." : out.sea <= 0.04 || fetch ? "" : `A sea landing loses the ${m.name} rocket (${money(m.price)})${radio ? "" : " and the instrument"}.`;
    el("ask").innerHTML = `<div class="card"><div class="who">Launch today?</div>
      <div class="what">${a.who}, ${a.H} km. Wind ${speedOf(out.wind).toFixed(0)} m/s ${toward(out.wind)}.</div>
      ${low && !a.orbitJob ? `<div class="need">Expected height ${out.h.toFixed(1)} km.</div>` : ""}
      ${unsure.length ? `<div class="need">Untested: ${unsure.map((k) => { const t = UNKNOWNS.find((x) => x.key === k.key)!; return `${t.short} (${k.state === "fixing" ? "known fault" : `fails 1 in ${Math.round(1 / t.odds)}`})`; }).join(", ")}.</div>` : ""}
      ${stake ? `<div class="need">${stake}</div>` : ""}
      <div class="row"><button data-act="go" class="go"${over ? " disabled" : ""}>Launch (${money(m.cost)} fuel)</button><button data-act="wait">Wait a day</button></div></div>`;
  } else el("ask").innerHTML = "";

  if (!a && state.result) el("ask").innerHTML = `<div class="card"><div class="who">${state.result}</div><div class="row"><button data-act="ok" class="go">OK</button></div></div>`;
  el("toasts").innerHTML = toasts.slice(-3).map((t) => `<div class="toast">${t.text}</div>`).join("");
  const hint = flights.some((f) => f.manual) ? `${MOUSE}<span>fast-forward</span>` : "";
  el("hint").innerHTML = hint;
  el("hint").style.display = hint ? "" : "none";
  el("over").innerHTML = state.over ? `<div class="card"><div class="who">Out of money in week ${Math.floor(d / 7) + 1}</div>
    <div class="what">${state.done} delivered, ${state.lost} lost at sea.</div>
    <div class="row"><button data-act="again" class="go">Start again</button></div></div>` : "";
  el("over").style.display = state.over ? "" : "none";
}

// ---------- Input ----------
document.addEventListener("pointerdown", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!t) {
    if (e.target !== cv) return;
    const aj = aimJob();
    if (flights.length) { for (const f of flights) f.fast = true; record("hurry"); }
    else if (aj && Math.hypot(e.clientX - sx(PAD.x), e.clientY - sy(PAD.y)) < AIM_R + 14) { aiming = aj; setAim(e); }
    else {
      // The plots on the base: the dish, the balloon hut and the boat.
      const spots: [string, number, number][] = [["dish", sx(DISH_AT.x), sy(DISH_AT.y) - 8], ["hut", sx(HUT_AT.x), sy(HUT_AT.y) - 4], ["boat", sx(JETTY.x) + 20, sy(JETTY.y) + 6]];
      const hit = spots.find(([, x, y]) => Math.hypot(e.clientX - x, e.clientY - y) < 24);
      site = hit && site !== hit[0] ? hit[0] : null;
      if (hit) record("site", { site: hit[0] });
      if (ask === null && !hit) { selected = null; pick = null; }
      dirty = true;
    }
    return;
  }
  const act = t.dataset.act!, v = Number(t.dataset.v);
  record("press", { act, v: t.dataset.v });
  const offered = state.jobs.find((j) => j.status === "offer");
  if (act === "speed") state.speed = v;
  if (act === "buy" && state.money >= MOTORS[v].price) {
    state.money -= MOTORS[v].price; state.orders.push({ size: v, day: today() + MOTORS[v].days });
    const picking = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
    if (picking && t.closest(".job")) picking.motor = v;
  }
  const nextDish = DISHES[state.dish + 1];
  if (act === "dish" && nextDish && state.money >= nextDish.cost && !state.building.some((b) => b.what === "dish")) {
    state.money -= nextDish.cost; state.building.push({ what: "dish", day: today() + nextDish.days });
  }
  if (act === "hut" && !state.hut && state.money >= HUT.cost && !state.building.some((b) => b.what === "hut")) {
    state.money -= HUT.cost; state.building.push({ what: "hut", day: today() + HUT.days });
  }
  const reg = state.regulars[v];
  if (act === "crew" && reg) {
    reg.crew = !reg.crew;
    for (const j of state.jobs) if (j.routine && j.who === reg.who && j.status === "planned" && (j.byCrew || reg.crew) && ask !== j.id) { j.status = "open"; j.day = null; j.byCrew = false; }
    if (reg.crew) { crewPlan(today()); if (state.jobs.some((j) => j.id === selected && j.who === reg.who)) { selected = null; pick = null; } }
  }
  if (act === "boat" && !state.boat && state.money >= BOAT_COST && !state.building.some((b) => b.what === "boat")) {
    state.money -= BOAT_COST; state.building.push({ what: "boat", day: today() + BOAT_DAYS });
  }
  if (act === "stand" && !state.stand && state.money >= STAND.cost && !state.building.some((b) => b.what === "stand")) {
    state.money -= STAND.cost; state.building.push({ what: "stand", day: today() + STAND.days });
  }
  const unk = state.unknowns[v];
  if (act === "test" && unk && unk.state === "untested" && state.stand && state.money >= UNKNOWNS[v].cost && !state.unknowns.some((k) => k.state === "testing")) {
    state.money -= UNKNOWNS[v].cost; unk.state = "testing"; unk.day = today() + UNKNOWNS[v].days;
  }
  if (act === "ok") state.result = null;
  const leaving = state.jobs.find((j) => j.id === selected && j.status === "open");
  if (act === "later" && leaving) { leaving.later = true; leaving.news = undefined; selected = null; pick = null; }
  if (act === "accept" && offered) {
    if (offered.kind === "contract") {
      const every = offered.every ?? 7;
      state.regulars.push({ who: offered.who, what: offered.what, H: offered.H, heavy: offered.heavy, needs: offered.needs, pay: offered.pay, every, next: today() + every, misses: 0, good: 0, crew: false });
      state.jobs = state.jobs.filter((j) => j !== offered);
      const first: Job = { ...offered, id: state.nextId++, kind: "flight", routine: true, status: "open", due: today() + Math.min(6, every - 1) };
      first.motor = cheapest(first);
      state.jobs.push(first);
      selected = first.id;
    } else if (offered.orbitJob) {
      state.orbit = 1; offered.status = "open"; offered.motor = ORB; selected = offered.id;
    } else if (offered.kind === "prize") {
      state.space = 1;
      state.unknowns = UNKNOWNS.map((t) => ({ key: t.key, flaw: Math.random() < t.odds, state: "untested" as const, day: 0 }));
      offered.status = "open"; offered.motor = TWO;
    } else {
      offered.status = "open"; offered.motor = cheapest(offered); selected = offered.id;
    }
  }
  if (act === "decline" && offered) state.jobs = state.jobs.filter((j) => j !== offered);
  if (act === "job" && selected !== v) { selected = v; pick = null; }
  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  if (act === "motor" && sel && sel.motor !== v) { sel.motor = v; sel.aim = undefined; pick = null; }
  if (act === "day" && sel && ask === null && !t.classList.contains("closed")) pick = v;
  if (act === "plan" && sel && ask === null && pick !== null) {
    const v = pick;
    pick = null;
    sel.day = v; sel.status = "planned"; sel.blocked = undefined; sel.news = undefined; sel.later = false; sel.byCrew = false;
    record("plan", { job: sel.id, day: v, motor: MOTORS[sel.motor].name, lead: v - today(), sea: r1(outlook(sel, sel.motor, v).sea) });
    selected = null; hoverDay = null;
  }
  const a = state.jobs.find((j) => j.id === ask);
  const o2 = a ? outlook(a, a.motor, today()) : null;
  if (act === "go" && a && !(o2!.high && o2!.land > 0.04)) { record("go", { job: a.id, sea: r1(outlook(a, a.motor, today()).sea) }); ask = null; launch(a, true); }
  if (act === "wait" && a) { ask = null; wait(a); selected = null; }
  if (act === "again") { localStorage.removeItem(SAVE); location.href = location.pathname + "?new"; }
  dirty = true;
});
// Leaning the launcher: drag the knob at the pad.
let aiming: Job | null = null;
let site: string | null = null; // the plot whose card is open
function aimJob() {
  return state.jobs.find((j) => j.id === (ask ?? selected) && (j.status === "open" || j.status === "planned")) ?? null;
}
function setAim(e: PointerEvent) {
  if (!aiming) return;
  const M = MOTORS[aiming.motor], grain = M.max < 10 ? 0.1 : 0.5;
  let x = ((e.clientX - sx(PAD.x)) / AIM_R) * M.max, y = ((e.clientY - sy(PAD.y)) / AIM_R) * M.max;
  const n = Math.hypot(x, y);
  if (n > M.max) { x *= M.max / n; y *= M.max / n; }
  aiming.aim = { x: Math.round(x / grain) * grain, y: Math.round(y / grain) * grain };
  dirty = true;
}
document.addEventListener("pointermove", setAim);
document.addEventListener("pointerup", () => {
  if (aiming) record("aim", { job: aiming.id, aim: aiming.aim });
  aiming = null; dirty = true;
});
el("strip").addEventListener("mouseover", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-day]");
  hoverDay = t && !t.classList.contains("closed") ? Number(t.dataset.day) : null;
});
el("strip").addEventListener("mouseleave", () => (hoverDay = null));
addEventListener("keydown", (e) => {
  if (e.key === " ") { state.speed = state.speed === 0 ? 1 : 0; dirty = true; e.preventDefault(); }
});

// ---------- Go ----------
// A flight that was in the air when the page closed has come down by now.
for (const j of [...state.jobs]) if (j.status === "flying") { const f = begin(j, false); flights.pop(); fly(f.sim); if (f.sim.phase === "down") touchdown(f); else inOrbit(f); }
resize();
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tick(dt);
  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  const out = (sel && isHigh(sel.motor)) || flights.some((f) => isHigh(f.job.motor) || at(f.sim).x > 14.8) || state.boatOut !== null;
  if (zoom !== (out ? 1 : 0)) { zoom = Math.max(0, Math.min(1, zoom + (out ? dt : -dt) / 0.9)); setView(); dirty = true; }
  if (dirty) render();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as unknown as { rangeDebug: () => object }).rangeDebug = () => ({ state, newSim, fly, at, crew, balloon: () => balloon, flights, ask, selected, sx, sy, outlook, windOn, crewAim, MOTORS, PAD });
