// The range: a small rocket outfit on a strip of coast. First slice, "up and back":
// customers bring instruments to carry to a height and return, you choose the motor and the
// day by the wind, a truck fetches what comes down on land, and the sea keeps the rest.
// See docs/range-first-hour.md. Distances are in km, wind in m/s, time in days.
import "./range.css";

// ---------- Numbers (all placeholders) ----------
// A rocket is bought whole, in a size. It comes back if it is fetched, and each flight burns
// a load of fuel. "cost" is the fuel for one flight, "price" a new rocket of that size.
const MOTORS = [
  { name: "small", cost: 60, reach: 4.2, price: 120, days: 3, tall: 14 },
  { name: "medium", cost: 110, reach: 6.6, price: 200, days: 3, tall: 17 },
  { name: "large", cost: 190, reach: 9.6, price: 320, days: 3, tall: 20 },
  { name: "extra large", cost: 320, reach: 13.5, price: 500, days: 4, tall: 23 },
  { name: "booster", cost: 600, reach: 32, price: 500, days: 5, tall: 28 },
  { name: "two-stage", cost: 900, reach: 112, price: 1400, days: 8, tall: 34 },
];
const TWO = 5; // a booster with a second rocket on top, which nobody here has flown
const SPACE = 100; // km, the line where space starts
const PRIZE = 12000;
const STAND = { cost: 2500, days: 8 };
const FIX = { cost: 300, days: 5 };
// What is not known about the two-stage rocket, in the order a flight meets it. Each may hide
// a fault. A test on the stand finds it on the ground, and a flight finds it the hard way.
const UNKNOWNS = [
  { key: "joint", name: "the joint between the two stages holding under full thrust", odds: 0.25, cost: 600, days: 5, top: 6, failed: "the joint between the two stages broke under thrust" },
  { key: "part", name: "the two stages coming apart cleanly", odds: 0.3, cost: 250, days: 3, top: 30, failed: "the two stages did not come apart" },
  { key: "light", name: "the upper motor lighting in thin air", odds: 0.35, cost: 400, days: 4, top: 33, failed: "the upper motor did not light" },
];
const BOOSTER = 4; // too big to come down on land: it is aimed out over the sea
const SEAWARD = 10; // km offshore a booster flight is aimed
const DISHES = [{ range: 0, cost: 0, days: 0 }, { range: 20, cost: 1500, days: 5 }, { range: 45, cost: 2500, days: 6 }, { range: 130, cost: 4500, days: 8 }];
const BOAT_COST = 1200, BOAT_WAGE = 15, BOAT_DAYS = 3;
const CALM = 6; // m/s of wind above which the boat stays in
const BURN = 30; // dollars a day for rent and three wages
const DAY_SECONDS = 1.0, IDLE_SECONDS = 0.35; // a day while something is out, and while nothing is
const MORNING = 0.3; // the part of the day when a launch is decided
const GUST = 0.5; // m/s the wind can differ on the day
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
};
type Trip = { id: number; t0: number; dur: number };
type State = {
  seed: number; t: number; money: number; rep: number; jobs: Job[]; nextId: number; nextOffer: number;
  fleet: number[]; // rockets in the shed, by size
  away: number[]; // rockets in the air or waiting to be fetched, by size
  orders: { size: number; day: number }[];
  done: number; lost: number;
  contract: { good: number; auto: boolean; misses: number } | null; contractAsked: boolean; teased: boolean;
  morning: number; lastDay: number; speed: number; over: boolean;
  truck: Trip | null;
  high: boolean; dish: number; boat: boolean; boatOut: Trip | null;
  building: { what: "dish" | "boat" | "stand"; day: number }[];
  space: number; // 0 before the prize is taken on, 1 while working toward it, 2 once won
  stand: boolean;
  unknowns: { key: string; flaw: boolean; state: "untested" | "testing" | "fixing" | "proven"; day: number }[];
  result: string | null; // a test result waiting to be read
};
function fresh(): State {
  return {
    seed: Math.floor(Math.random() * 1000), t: 0.05, money: 2400, rep: 1, jobs: [], nextId: 1, nextOffer: 0,
    fleet: [1, 1, 1, 0, 0, 0], away: [0, 0, 0, 0, 0, 0], orders: [], done: 0, lost: 0, contract: null, contractAsked: false, teased: false,
    morning: -1, lastDay: -1, speed: 1, over: false, truck: null,
    high: false, dish: 0, boat: false, boatOut: null, building: [],
    space: 0, stand: false, unknowns: [], result: null,
  };
}
const SAVE = "range-save-4";
let state: State = fresh();
if (!new URLSearchParams(location.search).has("new")) {
  try {
    const raw = localStorage.getItem(SAVE);
    if (raw) state = { ...fresh(), ...JSON.parse(raw) };
  } catch { /* a broken save starts a new game */ }
}
const save = () => localStorage.setItem(SAVE, JSON.stringify(state));

type Flight = { job: Job; p: number; manual: boolean; seconds: number };
const flights: Flight[] = [];
const floaters: { x: number; y: number; text: string; color: string; age: number }[] = [];
const toasts: { text: string; until: number }[] = [];
let selected: number | null = null;
let hoverDay: number | null = null;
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
function windOn(d: number) {
  const s = state.seed * 17;
  return {
    u: 1.5 + 8 * n1(d * 0.37 + s) + 3 * n1(d * 1.3 + s + 50),
    v: 5 * n1(d * 0.29 + s + 100) + 2 * n1(d * 1.1 + s + 150),
  };
}
function forecast(d: number, today: number) {
  const w = windOn(d), lead = Math.max(0, d - today);
  const r = DRIFT_PER_DAY * Math.sqrt(hash(d * 3.1 + state.seed)), a = 6.283 * hash(d * 7.7 + state.seed + 9);
  return { u: w.u + lead * r * Math.cos(a), v: w.v + lead * r * Math.sin(a), lead };
}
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
const reach = (m: number, job: Job, speed: number) => MOTORS[m].reach * (job.heavy ? 0.88 : 1) * (1 - 0.012 * speed);
const hang = (h: number) => 300 + 40 * Math.min(h, 12); // seconds under the parachute
// Where a flight is at the share p of its time: over which point of the ground, and how high.
function path(apogee: number, at: { x: number; y: number }, high: boolean, p: number) {
  const up = 0.3, lead = high ? 0.45 : 0.06; // a booster flight travels out to sea as it climbs
  if (p < up) {
    const q = p / up, e = 1 - (1 - q) * (1 - q);
    return { x: PAD.x + (at.x - PAD.x) * lead * q, y: PAD.y + (at.y - PAD.y) * lead * q, h: apogee * e, rising: true };
  }
  const q = (p - up) / (1 - up), k = lead + (1 - lead) * Math.pow(q, 1.15);
  return { x: PAD.x + (at.x - PAD.x) * k, y: PAD.y + (at.y - PAD.y) * k, h: apogee * Math.pow(1 - q, 1.2), rising: false };
}
const inRange = (a: { x: number; y: number; h: number }) => Math.hypot(a.x - DISH_AT.x, a.y - DISH_AT.y, a.h) <= DISHES[state.dish].range;
// The greatest height at which the dish hears the flight.
function hears(apogee: number, at: { x: number; y: number }, high: boolean) {
  let top = 0;
  if (state.dish) for (let i = 0; i <= 100; i++) { const a = path(apogee, at, high, i / 100); if (inRange(a)) top = Math.max(top, a.h); }
  return top;
}
function outlook(job: Job, m: number, day: number) {
  const f = forecast(day, today()), high = isHigh(m);
  const h = reach(m, job, speedOf(f)), T = hang(h);
  const cx = PAD.x + (high ? SEAWARD : 0) + (f.u * T) / 1000, cy = PAD.y + (f.v * T) / 1000;
  const r = (T * (GUST + DRIFT_PER_DAY * f.lead)) / 1000;
  let n = 0, sea = 0, hills = 0;
  const dots: { x: number; y: number; g: Ground }[] = [];
  for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) {
    if (i * i + j * j > 36) continue;
    const x = cx + (i / 6) * r, y = cy + (j / 6) * r, g = ground(x, y);
    n++; if (g === "sea") sea++; if (g === "hills") hills++;
    dots.push({ x, y, g });
  }
  return { h, cx, cy, r, sea: sea / n, hills: hills / n, dots, wind: f, high, calm: speedOf(f) < CALM, heard: Math.min(h, hears(h, { x: cx, y: cy }, high)) };
}
const isHigh = (m: number) => m >= BOOSTER; // aimed out over the sea
const shown = (i: number) => i < BOOSTER || (i === BOOSTER ? state.high : state.space > 0);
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
  const fits = MOTORS.map((_, k) => k).filter((k) => reach(k, job, 4) >= job.H);
  return fits.find((k) => owned(k) > 0) ?? fits[0] ?? BOOSTER;
}
// Whether the crew has anything to fly a routine job with.
const crewCan = (job: Job) => MOTORS.some((_, k) => k < BOOSTER && reach(k, job, 4) >= job.H && owned(k) > 0);
const needsYou = (j: Job) => j.status === "open" && j.kind !== "prize" && !j.later && !(j.routine && state.contract?.auto && crewCan(j));
const railTaken = (day: number, but?: Job) => state.jobs.some((j) => j !== but && j.status === "planned" && j.day === day);

function launch(job: Job, manual: boolean) {
  const w = windOn(today());
  const gr = GUST * Math.sqrt(Math.random()), ga = Math.random() * 6.283;
  const u = w.u + gr * Math.cos(ga), v = w.v + gr * Math.sin(ga);
  job.apogee = reach(job.motor, job, Math.hypot(u, v)) * (0.985 + 0.03 * Math.random());
  job.fail = undefined;
  if (job.motor === TWO) {
    for (const t of UNKNOWNS) {
      const k = state.unknowns.find((x) => x.key === t.key);
      if (!k) continue;
      if (k.state !== "proven" && k.flaw) {
        job.fail = t.key; job.apogee = Math.min(job.apogee, t.top * (0.95 + 0.1 * Math.random()));
        k.state = "fixing"; k.day = today() + FIX.days; state.money -= FIX.cost;
        break;
      }
      k.state = "proven"; k.flaw = false; // the flight itself proved it
    }
  }
  const T = hang(job.apogee), high = isHigh(job.motor);
  job.land = { x: PAD.x + (high ? SEAWARD : 0) + (u * T) / 1000, y: PAD.y + (v * T) / 1000 };
  job.heard = Math.min(job.apogee, hears(job.apogee, job.land, high));
  job.sea = ground(job.land.x, job.land.y) === "sea";
  job.status = "flying";
  state.money -= MOTORS[job.motor].cost;
  state.fleet[job.motor]--; state.away[job.motor]++;
  job.blocked = undefined;
  flights.push({ job, p: 0, manual, seconds: high ? 10 : manual ? 7 : 6 });
  record("launch", { job: job.id, who: job.who, want: job.H, motor: MOTORS[job.motor].name, manual, wind: [r1(u), r1(v)], apogee: r1(job.apogee), land: [r1(job.land.x), r1(job.land.y)], sea: job.sea, due: job.due });
  dirty = true;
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
  if (job.heard >= SPACE) {
    state.money += job.pay; state.space = 2; state.done++;
    floaters.push({ x: DISH_AT.x, y: DISH_AT.y, text: `+$${job.pay}`, color: "#1c6b2c", age: 0 });
    state.result = `Space. Your dish heard the rocket at ${job.heard.toFixed(0)} km, above the line at ${SPACE}. Calder Ventures has paid the ${money(PRIZE)}. This is as far as the game goes for now. Next come customers who pay for every second up there.`;
    drop(job, 2);
  } else {
    const t = UNKNOWNS.find((x) => x.key === job.fail);
    job.status = "open"; job.day = null; selected = job.id;
    job.blocked = t ? `The attempt failed: ${t.failed}. It reached ${job.apogee.toFixed(0)} km. The fault is known now. Fixing it costs ${money(FIX.cost)} and is done by ${dayName(today() + FIX.days)}.`
      : job.apogee < SPACE ? `The attempt reached ${job.apogee.toFixed(0)} km, short of the line.`
      : `The rocket reached ${job.apogee.toFixed(0)} km, but your dish only heard it up to ${job.heard.toFixed(0)} km. Without the record there is no prize.`;
  }
  dirty = true;
}
function landed(job: Job) {
  if (job.kind === "prize") { prizeLanded(job); return; }
  const at = job.land!;
  if (job.needs === "data" && state.dish > 0 && !job.paid) {
    const share = job.heard >= job.H ? 1 : job.heard >= job.H * 0.3 ? job.heard / job.H : 0;
    job.paid = true;
    settle(job, share, false, share === 1 ? "" : `${job.who}: the dish heard it up to ${job.heard.toFixed(0)} km of the ${job.H} they wanted. They paid for that much.`);
  }
  if (job.sea && state.boat && speedOf(windOn(today())) < CALM) {
    job.status = "down";
  } else if (job.sea) {
    state.away[job.motor]--;
    floaters.push({ x: at.x, y: at.y, text: job.paid ? "rocket lost" : "lost at sea", color: "#b3261e", age: 0 });
    if (job.paid) {
      say(job.kind === "spent" ? `The ${MOTORS[job.motor].name} rocket is in the sea.` : `${job.who} has the record by radio. The ${MOTORS[job.motor].name} rocket itself is in the sea.`);
      drop(job, 0);
    } else {
      say(`${job.who}'s instrument went into the sea${state.boat ? ", and it is too rough for the boat" : ""}. They are not paying, and the ${MOTORS[job.motor].name} rocket is gone.`);
      drop(job, -1);
      state.lost++;
      if (job.routine && state.contract) missed();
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
function missed() {
  const c = state.contract!;
  c.misses++;
  if (c.misses >= 2) {
    state.contract = null;
    say("The weather service has ended the weekly contract after two missed weeks.");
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
  if (job.routine && state.contract) {
    const c = state.contract;
    if (share === 1) { c.good++; c.misses = 0; } else missed();
    if (c.good === 3 && !c.auto) {
      c.auto = true;
      say("Three good weather flights. The crew knows the routine and will fly these without you from now on.");
    }
  }
  record("deliver", { job: job.id, who: job.who, pay, apogee: r1(job.apogee), heard: r1(job.heard), want: job.H, late, radio: job.paid });
}
// The truck or the boat is back with the rocket.
function deliver(job: Job) {
  state.fleet[job.motor]++; state.away[job.motor]--;
  recall(job.motor, `The ${MOTORS[job.motor].name} rocket is back in the shed.`);
  if (!job.paid) {
    const late = today() > job.due;
    const share = job.apogee >= job.H ? 1 : job.apogee >= job.H * 0.9 ? 0.5 : 0;
    settle(job, share, late, share < 1 ? `${job.who}: it only reached ${job.apogee.toFixed(1)} of ${job.H} km. ${share ? "Half pay." : "No pay."}`
      : late ? `${job.who}: back after the day they needed it. They paid 70%.` : "");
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
    job = { ...base, kind: "contract", who: "Northcape Weather Service", what: "a weather flight every week", H: 3.5, heavy: false, pay: 170, due: d + 6, needs: "data" };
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
      say(`${j.who} waited until ${dayName(j.due)} and has gone elsewhere.`);
      if (j.routine && state.contract) missed();
      drop(j, -1);
      record("expired", { job: j.id });
    }
  }
  for (const j of state.jobs) if (j.later && j.status === "open" && !j.nagged && d >= j.due - 1) { j.later = false; j.nagged = true; j.news = "This is the last chance to fly it in time."; }
  if (state.boat) state.money -= BOAT_WAGE;
  for (const b of state.building.filter((x) => x.day <= d)) {
    if (b.what === "dish") { state.dish++; say(`The ${state.dish > 1 ? "bigger " : ""}dish is up. It hears a rocket's radio up to ${DISHES[state.dish].range} km away.`); }
    else if (b.what === "stand") { state.stand = true; say("The test stand is built."); }
    else { state.boat = true; say("The boat is at the jetty. On calm days it can fetch what comes down in the sea."); }
  }
  state.building = state.building.filter((x) => x.day > d);
  for (const k of state.unknowns) {
    const t = UNKNOWNS.find((x) => x.key === k.key)!;
    if (k.state === "testing" && k.day <= d) {
      if (k.flaw) {
        k.state = "fixing"; k.day = d + FIX.days; state.money -= FIX.cost;
        state.result = `On the stand: ${t.name}. It failed. Better here than in the air. The fix costs ${money(FIX.cost)} and is done by ${dayName(k.day)}.`;
      } else {
        k.state = "proven";
        state.result = `On the stand: ${t.name}. It worked. One unknown fewer.`;
      }
      record("test", { key: k.key, flaw: k.flaw });
    } else if (k.state === "fixing" && k.day <= d) {
      k.state = "proven"; k.flaw = false;
      say(`Fixed and proven: ${t.name}.`);
    }
  }
  for (const o of state.orders.filter((x) => x.day <= d)) { state.fleet[o.size]++; say(`A new ${MOTORS[o.size].name} rocket is in the shed.`); recall(o.size, `The new ${MOTORS[o.size].name} rocket has arrived.`); }
  state.orders = state.orders.filter((x) => x.day > d);
  if (state.contract && d % 7 === 0) {
    state.jobs.push({
      id: state.nextId++, kind: "flight", routine: true, who: "Northcape Weather Service", what: "the weekly weather flight",
      H: 3.5, heavy: false, pay: 170, due: d + 6, status: "open", motor: 0, day: null, apogee: 0, land: null, sea: false, needs: "data", heard: 0, paid: false,
    });
  }
  if (d >= state.nextOffer && !state.jobs.some((j) => j.status === "offer")) offer();
  if (state.money < 0) { state.over = true; record("over", { done: state.done, lost: state.lost }); }
  if (d % 7 === 0) record("week", { done: state.done, lost: state.lost, fleet: state.fleet, jobs: state.jobs.length, contract: state.contract });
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
      due.blocked = `There was no ${MOTORS[due.motor].name} rocket in the shed on ${dayName(d)} morning.`;
      record("blocked", { job: due.id, size: MOTORS[due.motor].name });
    }
    else if (due.routine && state.contract?.auto) launch(due, false);
    else { ask = due.id; selected = due.id; }
  } else if (state.contract?.auto) {
    const j = state.jobs.find((k) => k.routine && k.status === "open");
    const m = j ? MOTORS.findIndex((_, k) => k < BOOSTER && state.fleet[k] > 0 && outlook(j, k, d).h >= j.H * 1.02) : -1;
    if (j && m >= 0) {
      const o = outlook(j, m, d);
      if ((o.sea === 0 && o.hills === 0) || j.due <= d) { j.motor = m; j.day = d; launch(j, false); }
    }
  }
  dirty = true;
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
  if (state.result) return "A result is in.";
  if (state.jobs.some((j) => j.status === "offer")) return "A customer is waiting for an answer.";
  if (ask !== null) return "The crew is waiting for your word.";
  if (planning()) return "The calendar waits while you plan.";
  if (state.jobs.some(needsYou)) return "A job is waiting for a day, or to be left for later.";
  if (state.speed === 0) return "Paused.";
  return "";
}
let wasWaiting = "";
function tick(dt: number) {
  const w = waitingOn();
  if (w !== wasWaiting) { wasWaiting = w; dirty = true; }
  const now = performance.now();
  if (toasts.length && toasts[0].until < now) { toasts.shift(); dirty = true; }
  for (const f of floaters) f.age += dt;
  while (floaters.length && floaters[0].age > 4) floaters.shift();
  for (const f of [...flights]) {
    f.p += dt / f.seconds;
    if (f.p >= 1) { flights.splice(flights.indexOf(f), 1); landed(f.job); }
  }
  if (waitingOn() !== "") return;
  // Days go by quickly when nothing is out, and slower while there is something to watch.
  state.t += dt / (state.truck || state.boatOut || flights.length ? DAY_SECONDS : IDLE_SECONDS);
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
      if (hills) say("It came down in the hills. The crew will be a few days getting to it on foot.");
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
const LIFT = 9; // pixels a thing is drawn above its shadow for each km of height
const flightAt = (f: Flight) => path(f.job.apogee, f.job.land!, isHigh(f.job.motor), f.p);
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
  const day = ask !== null ? today() : hoverDay ?? sel?.day ?? null;
  if (sel && day !== null && !flights.length) {
    const o = outlook(sel, sel.motor, day);
    const radio = sel.needs === "data" && state.dish > 0, fetch = state.boat && o.calm;
    const wet = radio || fetch; // the sea does not cost the job
    for (const d of o.dots) {
      ctx.fillStyle = d.g === "sea" ? (wet ? "rgba(255,255,255,0.55)" : "rgba(179,38,30,0.75)") : d.g === "hills" ? "rgba(120,80,20,0.7)" : "rgba(255,255,255,0.8)";
      ctx.beginPath(); ctx.arc(sx(d.x), sy(d.y), 2.2, 0, 6.283); ctx.fill();
    }
    ctx.strokeStyle = "rgba(40,40,40,0.6)"; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(sx(o.cx), sy(o.cy), o.r * S, 0, 6.283); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(sx(PAD.x), sy(PAD.y)); ctx.lineTo(sx(o.cx), sy(o.cy)); ctx.stroke();
    ctx.setLineDash([]);
    const short = o.h < sel.H, ly = Math.max(175, sy(o.cy) - o.r * S - 5);
    let text = `${dayName(day)}: about ${o.h.toFixed(1)} km`;
    if (short) text += ` (${sel.H} wanted)`;
    label(text, sx(o.cx), ly - 15, short ? "#b3261e" : "#222", 13);
    let risk = "all on open ground", tone = "#1c6b2c";
    if (o.sea > 0.04) { risk = `${Math.round(o.sea * 10) * 10 || 5}% of this is sea`; tone = "#b3261e"; }
    else if (o.hills > 0.04) { risk = `${Math.round(o.hills * 10) * 10 || 5}% of this is hills`; tone = "#7a5a14"; }
    if (o.sea > 0.04 && radio) {
      const all = o.heard >= sel.H;
      risk = all ? "the dish hears all of it" : `the dish only hears it up to ${o.heard.toFixed(0)} km`;
      tone = all ? "#1c6b2c" : "#8a5a00";
    } else if (o.sea > 0.04 && state.boat) {
      risk = o.calm ? `${risk}, calm enough for the boat` : `${risk}, too rough for the boat`;
      tone = o.calm ? "#1c6b2c" : "#b3261e";
    } else if (o.high) {
      risk = sel.needs === "data" ? "out at sea, with no dish to hear it" : "out at sea, with no boat to fetch it";
    }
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
  if (state.dish || state.building.some((b) => b.what === "dish")) {
    const up = state.building.some((b) => b.what === "dish");
    dishIcon(sx(DISH_AT.x), sy(DISH_AT.y), state.dish + (up ? 1 : 0) > 1, state.dish === 0);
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
  if (state.high) {
    const jx = sx(JETTY.x), jy = sy(JETTY.y);
    ctx.strokeStyle = "#7a5c3a"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(jx - 4, jy); ctx.lineTo(jx + 14, jy); ctx.stroke();
    if (state.boat && !state.boatOut) boatIcon(jx + 18, jy + 7, false);
  }
  const px = sx(PAD.x), py = sy(PAD.y);
  ctx.fillStyle = "#9a9a94"; ctx.beginPath(); ctx.ellipse(px, py + 2, 11, 5, 0, 0, 6.283); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = "#444"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px + 4, py + 2); ctx.lineTo(px + 4, py - 24); ctx.stroke();
  const frac = state.t - today();
  const waiting = state.jobs.find((j) => j.status === "planned" && j.day === today());
  if (waiting && frac < 0.5 && state.fleet[waiting.motor] > 0) rocketIcon(px, py + 1, MOTORS[waiting.motor].tall + 2);
  // The crew.
  for (let i = 0; i < 3; i++) {
    const out = waiting && i < 2 ? 1 : 0;
    const cx = hx + 8 + i * 6 + out * (px - hx - 26), cy = hy + 16 + (i % 2) * 4 + out * (py - hy - 10);
    ctx.fillStyle = ["#2b3a67", "#7a2e4d", "#2f6b4a"][i];
    ctx.beginPath(); ctx.arc(cx, cy, 2.6, 0, 6.283); ctx.fill();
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
    const a = flightAt(f), x = sx(a.x), y = sy(a.y), lift = a.h * Math.min(LIFT, 230 / f.job.apogee);
    ctx.fillStyle = `rgba(0,0,0,${0.3 - 0.15 * Math.min(1, a.h / 10)})`;
    ctx.beginPath(); ctx.ellipse(x, y, 6, 3, 0, 0, 6.283); ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = a.rising ? 3 : 1; ctx.setLineDash(a.rising ? [] : [2, 4]);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - lift); ctx.stroke(); ctx.setLineDash([]);
    if (state.dish && f.job.needs === "data" && inRange(a)) {
      ctx.strokeStyle = "rgba(40,150,70,0.9)"; ctx.lineWidth = 1.5; ctx.setLineDash([2, 3]);
      ctx.beginPath(); ctx.moveTo(sx(DISH_AT.x) + 1, sy(DISH_AT.y) - 12); ctx.lineTo(x, y - lift); ctx.stroke(); ctx.setLineDash([]);
    }
    if (a.rising) rocketIcon(x, y - lift, MOTORS[f.job.motor].tall + 2, f.p < 0.12); else chuteIcon(x, y - lift);
    if (f.p > 0.93 && f.job.sea) {
      ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, (f.p - 0.93) * 300, 0, 6.283); ctx.stroke();
    }
  }
  // The height of the flight being watched, against what the customer wants.
  const mf = flights.find((f) => f.manual);
  if (mf) {
    const j = mf.job, a = flightAt(mf), top = Math.max(j.H * 1.3, j.apogee * 1.12), x = W - 120, y0 = H - 90, y1 = 175;
    const yy = (h: number) => y0 + ((y1 - y0) * h) / top;
    ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.fillRect(x - 40, y1 - 28, 150, y0 - y1 + 50);
    ctx.strokeStyle = "#555"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y0); ctx.lineTo(x, y1); ctx.stroke();
    ctx.lineWidth = 1;
    for (let h = 0; h <= top; h += top > 60 ? 20 : top > 20 ? 5 : top > 8 ? 2 : 1) {
      ctx.beginPath(); ctx.moveTo(x - 4, yy(h)); ctx.lineTo(x, yy(h)); ctx.stroke();
      label(`${h}`, x - 8, yy(h) + 4, "#555", 10, "right");
    }
    ctx.strokeStyle = "#1c6b2c"; ctx.lineWidth = 2; ctx.setLineDash([5, 3]);
    ctx.beginPath(); ctx.moveTo(x - 4, yy(j.H)); ctx.lineTo(x + 40, yy(j.H)); ctx.stroke(); ctx.setLineDash([]);
    label(`${j.H} km wanted`, x + 4, yy(j.H) - 5, "#1c6b2c", 11, "left");
    if (state.dish && j.needs === "data") {
      // What the dish has heard so far, as a green bar beside the scale.
      const heard = a.rising ? Math.min(a.h, j.heard) : j.heard;
      ctx.fillStyle = "rgba(40,150,70,0.85)"; ctx.fillRect(x + 3, yy(heard), 5, y0 - yy(heard));
      if (!a.rising && j.heard < Math.min(j.H, j.apogee)) label(`heard to ${j.heard.toFixed(0)}`, x + 12, yy(j.heard) + 4, "#8a5a00", 11, "left");
    }
    ctx.fillStyle = "#c8372d"; ctx.beginPath(); ctx.arc(x, yy(a.h), 5, 0, 6.283); ctx.fill();
    if (!a.rising) {
      const ok = j.apogee >= j.H;
      ctx.strokeStyle = ok ? "#1c6b2c" : "#b3261e"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x - 6, yy(j.apogee)); ctx.lineTo(x + 6, yy(j.apogee)); ctx.stroke();
      label(`reached ${j.apogee.toFixed(1)}`, x + 4, yy(j.apogee) + (ok ? -18 : 14), ok ? "#1c6b2c" : "#b3261e", 11, "left");
    }
    label("km", x, y1 - 12, "#555", 10);
    if (top > SPACE && j.H !== SPACE) { ctx.strokeStyle = "#555"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x - 4, yy(SPACE)); ctx.lineTo(x + 40, yy(SPACE)); ctx.stroke(); label("space", x + 12, yy(SPACE) - 4, "#555", 10, "left"); }
  }
  const sites = el("sites");
  sites.style.left = sx(DISH_AT.x) + "px"; sites.style.top = sy(DISH_AT.y) - 30 + "px";
  const stand = el("stand");
  stand.style.left = sx(STAND_AT.x) + "px"; stand.style.top = sy(STAND_AT.y) + 14 + "px";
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
function render() {
  dirty = false;
  const d = today(), frac = state.t - d;
  const w = waitingOn(), held = w === "over" || w === "flight" ? "" : w;
  el("hud").innerHTML = `
    <div class="date">${dayName(d)}, week ${Math.floor(d / 7) + 1}</div>
    <div class="money">${money(state.money)} <span>${state.money > 0 ? (state.money / (BURN * 30)).toFixed(1) + " months left" : "out of money"}</span></div>
    <div class="row small"><span class="clock${held ? " held" : ""}">${w === "flight" ? "" : held || "Days are passing."}</span>
      ${held === "" || held === "Paused." ? `<button data-act="speed" data-v="${state.speed ? 0 : 1}">${state.speed ? "Pause" : "Go on"}</button>` : ""}</div>
    <div class="shed"><div class="cap2">The shed</div>${MOTORS.map((m, i) => !shown(i) ? "" : `<div class="fleet">
      <span class="nm">${m.name}</span><span class="gl">${glyph("in").repeat(state.fleet[i])}${glyph("away").repeat(state.away[i])}${onOrder(i).map((o) => glyph("due") + `<i>${dayName(o.day)}</i>`).join("")}${owned(i) ? "" : "<i>none</i>"}</span>
      <button data-act="buy" data-v="${i}">Order, ${money(m.price)}, ${m.days} days</button></div>`).join("")}
      <div class="tip">A rocket flies again if it is fetched. One that is lost has to be bought again. Fuel is paid at each launch.</div></div>`;

  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  let strip = "";
  for (let k = 0; k < 8; k++) {
    const day = d + k, f = forecast(day, d);
    const why = !sel ? "" : k === 0 && (frac >= MORNING || state.morning === d) ? "too late" : railTaken(day, sel) ? "pad taken" : !free(sel.motor, day, sel) ? "no rocket" : "";
    const closed = why !== "" || (!sel && k === 0 && (frac >= MORNING || state.morning === d));
    const tint = f.u > 0 ? `rgba(70,140,190,${Math.min(0.5, f.u / 14)})` : `rgba(110,160,70,${Math.min(0.5, -f.u / 14)})`;
    const marks = state.jobs.map((j) =>
      (j.status === "planned" && j.day === day ? `<i class="fly${j.id === selected ? " mine" : ""}" title="${j.who} flies"></i>` : "") +
      ((j.status === "open" || j.status === "planned") && j.due === day ? `<i class="due${j.id === selected ? " mine" : ""}" title="${j.who} needs it back"></i>` : "")).join("");
    strip += `<div class="day${sel && !closed ? " pick" : ""}${closed ? " closed" : ""}${k === 0 ? " today" : ""}" data-act="day" data-v="${day}" data-day="${day}" style="background:linear-gradient(${tint},${tint}),#fff">
      <b>${k === 0 ? "Today" : dayName(day)}</b>${arrow(f)}<span>${speedOf(f).toFixed(0)} m/s</span><div class="marks">${why ? `<em>${why}</em>` : sel && !sure(sel.motor, day, sel) ? `<em class="maybe">if it is back</em>` : marks}</div></div>`;
  }
  el("strip").innerHTML = `<div class="cap">The week's wind. Arrows point where it blows. A gray smudge means the forecast is less sure.</div><div class="days">${strip}</div>`;

  el("jobs").innerHTML = state.jobs.filter((j) => j.status !== "offer").map((j) => {
    const left = j.due - d;
    let status = "";
    if (j.status === "open") status = j.later ? "Left for later" : "Not planned yet";
    if (j.status === "planned") status = `Flies ${j.day === d ? "today" : dayName(j.day!)} on the ${MOTORS[j.motor].name} rocket`;
    if (j.status === "flying") status = "In the air";
    if (j.status === "open" && j.routine && state.contract?.auto) status = crewCan(j) ? "The crew will pick a day" : "The crew has no rocket that reaches this";
    if (j.status === "down") {
      const what = j.paid ? "the rocket" : "it";
      status = (j.paid && j.kind !== "spent" ? "Paid. " : "") + (j.sea ? `The boat is fetching ${what}` : state.truck?.id === j.id ? `The truck is fetching ${what}` : `Waiting for the truck to fetch ${what}`);
    }
    const open = j.id === selected && (j.status === "open" || j.status === "planned");
    const motors = open ? `<div class="sizes">${MOTORS.map((m, i) => {
      if (!shown(i)) return "";
      const still = reach(i, j, 0), due = onOrder(i)[0];
      const have = state.fleet[i] ? `${state.fleet[i]} in the shed` : state.away[i] ? "out, not back yet" : due ? `arrives ${dayName(due.day)}` : "";
      return `<div data-act="motor" data-v="${i}" class="size${j.motor === i ? " on" : ""}${still < j.H ? " short" : ""}">
        <b>${m.name}</b><span class="km">${still.toFixed(1)} km</span><span class="fuel">${money(m.cost)} fuel</span>
        ${have ? `<span class="have">${have}</span>` : `<button data-act="buy" data-v="${i}">Order, ${money(m.price)}, ${m.days} days</button>`}</div>`;
    }).join("")}</div><div class="tip">${isHigh(j.motor) ? "This one is aimed out over the sea. " : ""}Heights are for still air, and wind takes some off. ${owned(j.motor) ? `Pick a day in the wind strip${j.status === "planned" ? " to move it" : ""}.` : `You have no ${MOTORS[j.motor].name} rocket.`}</div>` : "";
    const news = j.news && j.status === "open" ? `<div class="news">${j.news}</div>` : "";
    const leave = open && j.status === "open" && j.kind !== "prize" ? `<div class="row"><button data-act="later">Leave it for now</button><span class="tip">It comes back when its rocket is back, or on the last day it can fly in time.</span></div>` : "";
    const blocked = j.blocked && j.status === "open" ? `<div class="blocked">${j.blocked}${j.kind === "prize" ? "" : " Pick another day or another rocket."}</div>` : "";
    return `<div class="job${j.id === selected ? " sel" : ""}${j.routine ? " routine" : ""}${j.kind === "prize" ? " prize" : ""}" data-act="job" data-v="${j.id}">
      <div class="who">${j.who}</div>
      <div class="what">${j.what}${j.heavy ? " (heavy)" : ""}</div>
      ${j.kind === "prize" ? `<div class="want"><b>${SPACE} km</b>, heard by your own dish. No date. <b class="pay">${money(j.pay)}</b></div>`
        : j.kind === "spent" ? ""
        : `<div class="want"><b>${j.H} km</b>, ${j.needs === "data" ? "the record" : "the instrument"} by <b>${dayName(j.due)}</b> <span class="${left <= 1 ? "soon" : ""}">${left <= 0 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`}</span> <b class="pay">${money(j.pay)}</b></div>`}
      <div class="status">${status}</div>${news}${blocked}${motors}${leave}</div>`;
  }).join("");

  const o = state.jobs.find((j) => j.status === "offer");
  const box = el("offer");
  if (o) {
    box.style.left = sx(SHED.x) + "px"; box.style.top = sy(SHED.y) - 30 + "px";
    const body = o.kind === "contract"
      ? `<p>They want an instrument carried to <b>${o.H} km</b> and brought back <b>every week</b>, for <b>${money(o.pay)}</b> a flight. A new one comes each Monday and must be back by Sunday. Two missed weeks end the contract.</p>
         <div class="row"><button data-act="accept" class="go">Sign</button><button data-act="decline">Not now</button></div>`
      : o.kind === "prize"
        ? `<p>An investor, not a customer. They will pay <b>${money(o.pay)}</b> to the first outfit on this coast whose dish hears its own rocket from above <b>${SPACE} km</b>, where space starts. There is no date.</p>
           <p>Nothing you own reaches a third of that. It takes a rocket of two stages, which nobody here has flown, and a test stand to find what is wrong with it before it flies.</p>
           <div class="row"><button data-act="accept" class="go">Take it on</button><button data-act="decline">Not now</button></div>`
      : o.H > 15
        ? `<p>They want it at <b>${o.H} km</b> by <b>${dayName(o.due)}</b>, ${o.due - d} days from now, and pay <b>${money(o.pay)}</b>. A rocket that big may not come down on land. It is aimed out over the sea, where the truck cannot go.</p>
           <p>${o.needs === "data"
              ? `They only need the record. A radio in the nose can send it down as it flies, to a dish at the range${state.dish ? "" : ". <b>You have no dish yet.</b> One can be built beside the shed"}.`
              : `They need the instrument itself back, so a boat has to fetch it on a calm day${state.boat ? "" : ". <b>You have no boat yet.</b> One can be hired at the jetty"}.`}</p>
           <div class="row"><button data-act="accept" class="go">Take the job</button><button data-act="decline">Turn it down</button></div>`
        : `<p>They want it carried to <b>${o.H} km</b>. ${o.needs === "data" ? "They need what it records" : "They need the instrument itself back"} by <b>${dayName(o.due)}</b>, ${o.due - d} days from now. They pay <b>${money(o.pay)}</b>${o.heavy ? ". It is heavy, which costs height" : ""}.</p>
           <div class="row"><button data-act="accept" class="go">Take the job</button><button data-act="decline">Turn it down</button></div>`;
    box.innerHTML = `<div class="card"><div class="who">${o.who}</div><div class="what">${o.what}</div>${body}</div>`;
  } else box.innerHTML = "";

  const dishUp = state.building.find((b) => b.what === "dish"), boatUp = state.building.find((b) => b.what === "boat");
  const next = DISHES[state.dish + 1];
  el("sites").innerHTML = !state.high || o || flights.some((f) => f.manual) ? "" : dishUp ? `<div class="note">${state.dish ? "Bigger dish" : "Dish"} ready ${dayName(dishUp.day)}</div>`
    : next ? `<button data-act="dish">${state.dish ? "Bigger dish" : "Build a dish"}, ${money(next.cost)}</button><div class="note">hears a rocket's radio up to ${next.range} km away, ${next.days} days to build</div>` : "";
  el("dock").innerHTML = !state.high || state.boat || flights.some((f) => f.manual) ? "" : boatUp ? `<div class="note">Boat arrives ${dayName(boatUp.day)}</div>`
    : `<button data-act="boat">Hire a boat, ${money(BOAT_COST)}</button><div class="note">fetches from the sea on calm days, ${money(BOAT_WAGE)} a day, here in ${BOAT_DAYS} days</div>`;

  const standUp = state.building.find((b) => b.what === "stand"), testing = state.unknowns.some((k) => k.state === "testing");
  const quiet = !!o || flights.some((f) => f.manual); // nothing to buy while a card or a flight has the screen
  el("stand").innerHTML = state.space !== 1 || quiet ? ""
    : state.stand && state.unknowns.every((k) => k.state === "proven") ? `<div class="note">Two-stage rocket: everything proven</div>` : standUp ? `<div class="note">Test stand ready ${dayName(standUp.day)}</div>`
    : !state.stand ? `<button data-act="stand">Build a test stand, ${money(STAND.cost)}, ${STAND.days} days</button><div class="note">runs a rocket bolted to the ground, to find what is wrong before it flies</div>`
    : `<div class="card unknowns"><div class="who">The two-stage rocket: what nobody knows yet</div>${state.unknowns.map((k, i) => {
        const t = UNKNOWNS[i], name = t.name[0].toUpperCase() + t.name.slice(1);
        const how = k.state === "untested" ? `<span class="odds">never tried, fails about 1 time in ${Math.round(1 / t.odds)}</span>${testing ? "" : `<button data-act="test" data-v="${i}">Test, ${money(t.cost)}, ${t.days} days</button>`}`
          : k.state === "testing" ? `<span class="odds">on the stand, result ${dayName(k.day)}</span>`
          : k.state === "fixing" ? `<span class="odds bad">it failed, fixed by ${dayName(k.day)}</span>` : `<span class="odds good">proven</span>`;
        return `<div class="unk"><div>${name}</div><div class="how">${how}</div></div>`;
      }).join("")}<div class="tip">A flight tries all three at once, and loses the rocket if one fails.</div></div>`;

  const a = state.jobs.find((j) => j.id === ask);
  if (a) {
    const out = outlook(a, a.motor, d), m = MOTORS[a.motor];
    const radio = a.needs === "data" && state.dish > 0, fetch = state.boat && out.calm;
    const unsure = a.motor === TWO ? state.unknowns.filter((k) => k.state !== "proven") : [];
    const stake = out.sea <= 0.04 || fetch ? ""
      : radio ? `The record comes down by radio, but nothing can fetch the ${m.name} rocket from the sea. A new one is ${money(m.price)}.`
      : `If it comes down in the sea, the instrument and the ${m.name} rocket are lost. A new one is ${money(m.price)}.`;
    el("ask").innerHTML = `<div class="card"><div class="who">${dayName(d)} morning, ${a.who}</div>
      <p>The wind is ${speedOf(out.wind).toFixed(0)} m/s, ${toward(out.wind)}. The dots on the map show where it could come down.</p>
      ${unsure.length ? `<p class="stake">Not proven: ${unsure.map((k) => { const t = UNKNOWNS.find((x) => x.key === k.key)!; return `${t.name} (${k.state === "fixing" ? "known to fail, still being fixed" : `fails about 1 time in ${Math.round(1 / t.odds)}`})`; }).join("; ")}.</p>` : a.motor === TWO ? "<p>Everything about this rocket has been proven.</p>" : ""}
      ${stake ? `<p class="stake">${stake}</p>` : ""}
      <div class="row"><button data-act="go" class="go">Launch, ${money(m.cost)} of fuel</button><button data-act="wait">Wait a day</button></div></div>`;
  } else el("ask").innerHTML = "";

  if (!a && state.result) el("ask").innerHTML = `<div class="card"><p>${state.result}</p><div class="row"><button data-act="ok" class="go">Carry on</button></div></div>`;
  el("toasts").innerHTML = toasts.slice(-3).map((t) => `<div class="toast">${t.text}</div>`).join("");
  let hint = "";
  if (!o && !a && !flights.length) {
    if (sel && sel.status === "open") hint = "Choose a rocket, then point at days in the wind strip to see where it would come down. Click a day to set the flight.";
    else if (state.jobs.some(needsYou)) hint = "Click a job to give it a day, or to leave it for later. The calendar waits for you.";
  }
  if (flights.some((f) => f.manual)) hint = "Click the map to hurry the flight along.";
  el("hint").textContent = hint;
  el("hint").style.display = hint ? "" : "none";
  el("over").innerHTML = state.over ? `<div class="card"><div class="who">The money ran out in week ${Math.floor(d / 7) + 1}</div>
    <p>The range flew ${state.done} ${state.done === 1 ? "instrument" : "instruments"} back to their owners and lost ${state.lost} to the sea.</p>
    <div class="row"><button data-act="again" class="go">Start again</button></div></div>` : "";
  el("over").style.display = state.over ? "" : "none";
}

// ---------- Input ----------
document.addEventListener("pointerdown", (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
  if (!t) {
    const mf = flights.find((f) => f.manual);
    if (mf && e.target === cv) mf.seconds = Math.min(mf.seconds, 1.2 / Math.max(0.05, 1 - mf.p)); // the rest in about a second
    else if (e.target === cv && ask === null) { selected = null; dirty = true; }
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
  if (act === "later" && leaving) { leaving.later = true; leaving.news = undefined; selected = null; }
  if (act === "accept" && offered) {
    if (offered.kind === "contract") {
      state.contract = { good: 0, auto: false, misses: 0 };
      state.jobs = state.jobs.filter((j) => j !== offered);
      state.jobs.push({ ...offered, id: state.nextId++, kind: "flight", routine: true, what: "the weekly weather flight", status: "open", due: today() + 6 - (today() % 7) });
      say("Signed. The first weather flight is on the list.");
    } else if (offered.kind === "prize") {
      state.space = 1;
      state.unknowns = UNKNOWNS.map((t) => ({ key: t.key, flaw: Math.random() < t.odds, state: "untested" as const, day: 0 }));
      offered.status = "open"; offered.motor = TWO;
    } else {
      offered.status = "open"; offered.motor = cheapest(offered); selected = offered.id;
    }
  }
  if (act === "decline" && offered) state.jobs = state.jobs.filter((j) => j !== offered);
  if (act === "job") selected = v;
  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  if (act === "motor" && sel) sel.motor = v;
  if (act === "day" && sel && ask === null && !t.classList.contains("closed")) {
    sel.day = v; sel.status = "planned"; sel.blocked = undefined; sel.news = undefined; sel.later = false;
    record("plan", { job: sel.id, day: v, motor: MOTORS[sel.motor].name, lead: v - today(), sea: r1(outlook(sel, sel.motor, v).sea) });
    selected = null; hoverDay = null;
  }
  const a = state.jobs.find((j) => j.id === ask);
  if (act === "go" && a) { record("go", { job: a.id, sea: r1(outlook(a, a.motor, today()).sea) }); ask = null; launch(a, true); }
  if (act === "wait" && a) { ask = null; wait(a); selected = null; }
  if (act === "again") { localStorage.removeItem(SAVE); location.href = location.pathname + "?new"; }
  dirty = true;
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
for (const j of [...state.jobs]) if (j.status === "flying") landed(j);
resize();
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  tick(dt);
  const sel = state.jobs.find((j) => j.id === selected && (j.status === "open" || j.status === "planned"));
  const out = (sel && isHigh(sel.motor)) || flights.some((f) => isHigh(f.job.motor)) || state.boatOut !== null;
  if (zoom !== (out ? 1 : 0)) { zoom = Math.max(0, Math.min(1, zoom + (out ? dt : -dt) / 0.9)); setView(); dirty = true; }
  if (dirty) render();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
(window as unknown as { rangeDebug: () => object }).rangeDebug = () => ({ state, flights, ask, selected, sx, sy, outlook, windOn });
