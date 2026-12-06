import "./style.css";
import land from "./data/land-110m.json";

// ---------- Telemetry (development only) ----------
// While the lead plays on the dev server, what they do and how it turns out is written to
// telemetry/<session>.jsonl by the server (see vite.config.ts), for agents to read afterwards.
// Nothing is recorded in a built game or in a browser driven by a script.

const TRACKING = import.meta.env.DEV && !navigator.webdriver;
const SESSION = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
const outbox: object[] = [];
function record(type: string, data: object = {}) {
  if (!TRACKING) return;
  outbox.push({ type, real: Math.round(performance.now() / 1000), day: Number((simTime / DAY).toFixed(3)), ...data });
}
if (TRACKING) {
  setInterval(() => {
    if (outbox.length === 0) return;
    const body = JSON.stringify({ session: SESSION, events: outbox.splice(0) });
    fetch("/telemetry", { method: "POST", body, keepalive: true }).catch(() => {});
  }, 5000);
}

// ---------- Physics: circular two-body orbits with J2 nodal precession ----------

const MU = 398600.4418; // km^3/s^2
const RE = 6378.137; // km
const J2 = 1.08263e-3;
const EARTH_RATE = (2 * Math.PI) / 86164.1; // rad/s, sidereal
const DEG = Math.PI / 180;
const DAY = 86400;

const ALT_MIN = 250;
const ALT_MAX = 40000;

// Customers ask for a camera image or a radar image, and only a satellite with that sensor can
// take it. A camera needs daylight. A radar lights the ground itself, so it works at night, and
// the satellite costs more.
type Sensor = "camera" | "radar" | "scanner";
const RADAR_SHARE = 0.3; // share of city requests that want radar
const RADAR_PRICE = 1.3; // radar images sell for this much more
const RADAR_COST = 250; // thousands of dollars on top of a camera satellite

type Orbit = {
  sensor: Sensor;
  altitude: number; // km
  inclination: number; // degrees
  u: number; // argument of latitude, rad
  node: number; // right ascension of the ascending node, rad
};

let earthAngle = Math.PI; // rad. The game starts at midnight in Greenwich, at the March equinox.
let simTime = 0; // s
{
  // The game starts at 12:30 in Greenwich, which is 9 in the morning at the launch site.
  // For testing, `?day=60` in the address starts that many days into the year.
  const day = Number(new URLSearchParams(location.search).get("day") ?? 12.5 / 24);
  simTime = day * DAY;
  earthAngle += EARTH_RATE * simTime;
}
let START = simTime;

function meanMotion(alt: number) {
  const a = RE + alt;
  return Math.sqrt(MU / (a * a * a));
}

function nodeRate(alt: number, incDeg: number) {
  const a = RE + alt;
  return -1.5 * meanMotion(alt) * J2 * (RE / a) ** 2 * Math.cos(incDeg * DEG);
}

const periodOf = (alt: number) => (2 * Math.PI) / meanMotion(alt);

/** Sub-satellite point [lon, lat] in degrees, `ahead` seconds from now. */
function groundPoint(o: Orbit, ahead: number): [number, number] {
  const inc = o.inclination * DEG;
  const u = o.u + meanMotion(o.altitude) * ahead;
  const node = o.node + nodeRate(o.altitude, o.inclination) * ahead;
  const theta = earthAngle + EARTH_RATE * ahead;
  const lat = Math.asin(Math.sin(inc) * Math.sin(u));
  const lon = node + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) - theta;
  return [wrapLon(lon / DEG), lat / DEG];
}

const OBLIQUITY = 23.44 * DEG;
const SUN_RATE = (2 * Math.PI) / (365.25 * DAY); // rad/s along the ecliptic
const MIN_SUN = 10 * DEG; // the sun must be this high over a place for a camera to image it

/** The sun's right ascension and declination, `ahead` seconds from now, in radians. */
function sunDirection(ahead: number): [number, number] {
  const l = SUN_RATE * (simTime + ahead);
  return [
    Math.atan2(Math.cos(OBLIQUITY) * Math.sin(l), Math.cos(l)),
    Math.asin(Math.sin(OBLIQUITY) * Math.sin(l)),
  ];
}

/** Whether this orbit's sensor can image a place `ahead` seconds from now: a camera needs daylight. */
const canSee = (o: Orbit, lon: number, lat: number, ahead: number) =>
  o.sensor === "radar" || daylit(lon, lat, ahead);

/** Whether a place has enough daylight to be imaged, `ahead` seconds from now. */
function daylit(lon: number, lat: number, ahead: number) {
  const [ra, dec] = sunDirection(ahead);
  const sunLon = (ra - earthAngle - EARTH_RATE * ahead) / DEG;
  return angleBetween(lon, lat, sunLon, dec / DEG) <= Math.PI / 2 - MIN_SUN;
}

/** Local solar time, in hours, where an orbit crosses the equator going north. */
function crossingTime(o: Orbit) {
  const h = 12 + (o.node - sunDirection(0)[0]) / DEG / 15;
  return ((h % 24) + 24) % 24;
}

/** Minutes per day by which that local time moves. Zero for a sun-synchronous orbit. */
const crossingDrift = (o: Orbit) => (((nodeRate(o.altitude, o.inclination) - SUN_RATE) * DAY) / DEG) * 4;

function wrapLon(lon: number) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

/** Angle at Earth's center between two points given in degrees. */
function angleBetween(lon1: number, lat1: number, lon2: number, lat2: number) {
  const a = lat1 * DEG;
  const b = lat2 * DEG;
  const cos = Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((lon1 - lon2) * DEG);
  return Math.acos(Math.min(1, Math.max(-1, cos)));
}

/** A circle of angular radius `radius` around a point, as lon/lat points. */
function circle(lonDeg: number, latDeg: number, radius: number): number[][] {
  const lat = latDeg * DEG;
  const points: number[][] = [];
  for (let b = 0; b <= 360; b += 3) {
    const bearing = b * DEG;
    const lat2 = Math.asin(
      Math.sin(lat) * Math.cos(radius) + Math.cos(lat) * Math.sin(radius) * Math.cos(bearing),
    );
    const lon2 =
      lonDeg * DEG +
      Math.atan2(
        Math.sin(bearing) * Math.sin(radius) * Math.cos(lat),
        Math.cos(radius) - Math.sin(lat) * Math.sin(lat2),
      );
    points.push([wrapLon(lon2 / DEG), lat2 / DEG]);
  }
  return points;
}

// Land outlines as [bounding box, rings], for telling land from sea.
const LAND = land.features.flatMap((feature) => {
  const geom = feature.geometry as { type: string; coordinates: unknown };
  const polygons = (geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates) as number[][][][];
  return polygons.map((rings) => {
    const lons = rings[0].map((q) => q[0]);
    const lats = rings[0].map((q) => q[1]);
    return { box: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], rings };
  });
});

function isLand(lon: number, lat: number) {
  const inside = (ring: number[][]) => {
    let odd = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) odd = !odd;
    }
    return odd;
  };
  return LAND.some(
    ({ box, rings }) =>
      lon >= box[0] && lat >= box[1] && lon <= box[2] && lat <= box[3] &&
      inside(rings[0]) && !rings.slice(1).some(inside),
  );
}

// ---------- What an orbit is worth: the numbers shown before launch ----------

const CAMERA_MAX_TILT = 45 * DEG; // how far to the side the camera can point
const EDGE_PAY = 0.6; // share of the price paid for an image taken at the edge of reach
// Data. Everything a satellite images takes room on board, in gigabytes, until a ground
// station has taken it down. Storage and radio are chosen at launch and cost money.
const IMAGE_GB = 10; // one tasked camera or radar image
const STORE_TIERS = [
  { name: "Small", gb: 40, cost: 0 },
  { name: "Medium", gb: 120, cost: 100 },
  { name: "Large", gb: 360, cost: 250 },
];
const RADIO_TIERS = [
  { name: "Slow", rate: 5, cost: 0 },
  { name: "Medium", rate: 15, cost: 150 },
  { name: "Fast", rate: 45, cost: 400 },
]; // rate in GB per minute of contact
/** Size of one scanner scene. The same ground at twice the sharpness is four times the data. */
const sceneGb = (alt: number) => (10 / scanResolution(alt)) ** 2;

// A scanner images all land under it in a wide strip, for regional subscriptions. The higher
// it flies, the wider the strip and the coarser the image.
const scanResolution = (alt: number) => alt / 100; // meters per pixel
const swathAngle = (alt: number) => (0.75 * alt) / RE; // to each side of the track, rad
/** How far to each side of its track a satellite images. */
const reachOf = (o: { sensor: Sensor; altitude: number }) =>
  o.sensor === "scanner" ? swathAngle(o.altitude) : reachAngle(o.altitude);
const sensorNote = (sensor: Sensor) => (sensor === "camera" ? "" : `, ${sensor}`);
const SCAN_COLOR = "#59e0c2";
const LAUNCH_LON = -52.8; // satellites enter orbit over the equator at this longitude

/** Angular radius of the area that can see the satellite above the horizon. */
const viewAngle = (alt: number) => Math.acos(RE / (RE + alt));

/** Angular distance to each side of the track that the camera can reach. */
const reachAngle = (alt: number) =>
  Math.min((alt * Math.tan(CAMERA_MAX_TILT)) / RE, 0.9 * viewAngle(alt));

/** Share of the list price an image earns for its sharpness. Lower orbits see more detail. */
const sharpness = (alt: number) => Math.min(1.5, 500 / alt);

/**
 * Seconds a satellite lasts. Drag brings low orbits down within months, and doubles in
 * strength every 50 km lower; above about 550 km the hardware gives out first, after 5 years.
 */
const lifeOf = (alt: number) => Math.min(HARDWARE_LIFE, 30 * 2 ** ((alt - 250) / 50)) * DAY;
const HARDWARE_LIFE = 5 * 365; // days
const SAT_UPKEEP = 12; // thousands of dollars per day to operate each satellite

/** Thousands of dollars. Higher and more inclined orbits need a bigger rocket. */
const launchCost = (alt: number, inc: number, sensor: Sensor = "camera") =>
  Math.round((500 + 0.2 * alt + 0.5 * inc) / 5) * 5 + (sensor === "radar" ? RADAR_COST : 0);

const TANK = 300; // metres per second of velocity change in a new satellite's tank

/** Velocity change, in m/s, to move between two circular orbits by a two-burn transfer. */
function transferCost(alt1: number, alt2: number) {
  const r1 = RE + alt1;
  const r2 = RE + alt2;
  const first = Math.sqrt(MU / r1) * (Math.sqrt((2 * r2) / (r1 + r2)) - 1);
  const second = Math.sqrt(MU / r2) * (1 - Math.sqrt((2 * r1) / (r1 + r2)));
  return (Math.abs(first) + Math.abs(second)) * 1000;
}

/**
 * To move `degrees` ahead along its orbit (behind if negative) within `days`, a satellite
 * flies a little lower (or higher) for that time and then returns. This gives the altitude
 * to fly at and the velocity change for going there and back.
 */
function shiftPlan(alt: number, degrees: number, days: number) {
  const n = meanMotion(alt);
  const extra = (degrees * DEG) / (days * DAY); // rad/s faster than now
  const a = (RE + alt) * (1 + extra / n) ** (-2 / 3);
  const via = a - RE;
  return { via, cost: 2 * transferCost(alt, via) };
}

/** Highest latitude the camera ever reaches. */
function maxLatitude(alt: number, inc: number) {
  return Math.min(90, Math.min(inc, 180 - inc) + reachAngle(alt) / DEG);
}

// ---------- Company state ----------

type Stats = { images: number; earned: number; list: number; sharp: number; angle: number; fresh: number };
type Sat = Orbit & {
  name: string;
  launchedAt: number;
  cost: number;
  downlinkTimer: number;
  daily: Map<number, number>; // earnings by day number
  fuel: number; // m/s of velocity change left in the tank
  shift: { until: number; backTo: number } | null; // drifting along the orbit until then
  lastDist: Map<Request, number>;
  buffer: [number, number, number][]; // a scanner's scenes on board: [land point, time taken, gigabytes]
  store: number; // gigabytes it can hold
  radio: number; // gigabytes it sends down per minute of contact
  skipped: number; // scenes and images it could not take because it was full
  fullAt: number; // when it last had to skip something
  scanned: Map<number, number>; // when it last imaged each land point
  pass?: { scenes: number; pay: number; lon: number; lat: number }; // scenes sent down in the contact under way
  trail: number[][];
  lastTrail: number;
  stats: Stats;
  // Forecasts, refreshed one satellite at a time to keep frames short.
  fly: Map<Request, number>; // sim time its camera next reaches each open request
  bar: PassBar;
};
type Request = {
  name: string;
  lon: number;
  lat: number;
  payout: number; // list price, thousands of dollars
  deadline: number; // sim time
  issuedAt: number;
  aged: number; // seconds it has been losing value: a camera request waiting for an image does not age at night
  sat: Sat | null; // the satellite holding the image, once taken
  capturedAt: number;
  sharp: number;
  angle: number;
  region: number;
  wants: Sensor;
  event: boolean; // something happening now, anywhere on land: pays well, loses value fast
  decay: number; // share of its value lost per hour
};

// Thousands of dollars. For testing, `?money=5000` in the address sets the starting amount.
let money = Number(new URLSearchParams(location.search).get("money") ?? 1200);
const sats: Sat[] = [];
let satCount = 0;
let selected: Sat | null = null;
// A station's antenna follows one satellite at a time. `user` is the one it is taking images
// from; `busy` and `waited` count the seconds it has spent serving and keeping others waiting.
type Station = { lon: number; lat: number; user: Sat | null; builtAt: number; busy: number; waited: number };
const newStation = (lon: number, lat: number): Station => ({ lon, lat, user: null, builtAt: simTime, busy: 0, waited: 0 });
const stations: Station[] = [newStation(-3.7, 40.4)];
const STATION_PRICE = 400; // thousands of dollars to build
const STATION_UPKEEP = 10; // thousands of dollars per day to run, each
const stationPrice = () => STATION_PRICE;

// Money over time, for the chart. `capex` is the total spent on launches and stations.
let capex = 0;
const history = [{ t: START, money, capex }];
let lastSample = START;

// The books, one entry per day, in thousands of dollars. `wear` spreads each launch's cost
// over the satellite's lifetime, so profit can be compared between days with and without launches.
type Books = { income: number; scans: number; penalties: number; upkeep: number; operations: number; wear: number; launches: number; stations: number };
const ledger: Books[] = [];
const books = () =>
  (ledger[Math.floor(simTime / DAY)] ??= { income: 0, scans: 0, penalties: 0, upkeep: 0, operations: 0, wear: 0, launches: 0, stations: 0 });

// Deliveries by day and region, for the trends in the top bar's tables.
type Sums = { delivered: number; missed: number; wait: number; board: number; earned: number; list: number };
const noSums = (): Sums => ({ delivered: 0, missed: 0, wait: 0, board: 0, earned: 0, list: 0 });
const regionLedger: Sums[][] = [];
const regionBooks = (region: number) =>
  (regionLedger[Math.floor(simTime / DAY)] ??= REGIONS.map(noSums))[region];

type Retired = { sensor: Sensor; name: string; altitude: number; inclination: number; lived: number; cost: number; stats: Stats };
const retired: Retired[] = [];

/** The place under the pointer in a list or card, ringed on the map. */
let hovered: { lon: number; lat: number } | null = null;
/** Where a new station would go, while one is being placed. */
let ghost: { lon: number; lat: number } | null = null;
let placing = false;

// The launch being planned.
let planning = true;
const plan: { altitude: number; inclination: number; sensor: Sensor; store: number; radio: number } =
  { altitude: 550, inclination: 53, sensor: "camera", store: 0, radio: 0 };
/** What the planned satellite's storage and radio add to its launch cost. */
const busCost = () => STORE_TIERS[plan.store].cost + RADIO_TIERS[plan.radio].cost;
/** Gigabytes a satellite is holding. */
const usedGb = (sat: Sat) =>
  requests.filter((r) => r.sat === sat).length * IMAGE_GB + sat.buffer.reduce((sum, scene) => sum + scene[2], 0);
/** Notes that a satellite had no room for something, and says so once per fill. */
function skip(sat: Sat) {
  sat.skipped++;
  if (simTime - sat.fullAt > 3 * 3600) say(`${sat.name} is full and has stopped imaging until it reaches a station`, "loss");
  sat.fullAt = simTime;
}
const planSets: Record<Sensor, { altitude: number; inclination: number }> = {
  camera: { altitude: 550, inclination: 53 },
  radar: { altitude: 550, inclination: 53 },
  scanner: { altitude: 600, inclination: 97 },
};
const planOrbit = (): Orbit => ({ ...plan, u: 0, node: LAUNCH_LON * DEG + earthAngle });

// Regional markets. Demand is a multiplier on how often a region asks for images: it grows
// when its requests are delivered, faster for quick deliveries, and shrinks when they are missed.
type Region = {
  name: string;
  lon: number; // where the label sits on the map
  lat: number;
  demand: number;
  delivered: number;
  missed: number;
  wait: number; // seconds from request to image, summed over deliveries
  board: number; // seconds from image to delivery, summed
  earned: number;
  list: number;
  trend: number; // +1 or -1 for the latest change
  trendAt: number;
};
const REGIONS: Region[] = (
  [
    ["North America", -100, 47],
    ["South America", -58, -13],
    ["Europe", 18, 47],
    ["Africa", 21, 12],
    ["South and West Asia", 62, 30],
    ["East Asia", 112, 38],
    ["Southeast Asia", 112, 5],
    ["Oceania", 134, -25],
  ] as [string, number, number][]
).map(([name, lon, lat]) => ({ name, lon, lat, demand: 1, delivered: 0, missed: 0, wait: 0, board: 0, earned: 0, list: 0, trend: 0, trendAt: 0 }));
const DEMAND_MIN = 0.3;
const DEMAND_MAX = 2;
// ---------- Subscriptions ----------
// Every region has two kinds of subscriber to imagery of all its land. Monitoring customers
// (crops, forests) take coarse scenes and want them daily; mapping customers (cities, roads)
// need sharp scenes and are content with weekly. Land is a grid of points. A scene of a point
// pays each product it is sharp enough for, for the news in it: in full if the product's last
// scene of that point is a whole period old, less if newer, and less the longer the scene
// waited on board.

const PRODUCTS = [
  { name: "Monitoring", need: 10, period: DAY, every: "daily", fee: 0.4 },
  { name: "Mapping", need: 3, period: 7 * DAY, every: "weekly", fee: 2.6 },
]; // need in meters per pixel; fee in $k per point per period
type LandPoint = { lon: number; lat: number; region: number; last: number[] }; // last scene, per product
const POINTS: LandPoint[] = [];
for (let lat = -52.5; lat <= 70; lat += 5) {
  const step = 5 / Math.cos(lat * DEG);
  for (let lon = -180 + step / 2; lon < 180; lon += step) {
    if (!isLand(lon, lat)) continue;
    let region = 0;
    REGIONS.forEach((r, i) => {
      if (angleBetween(lon, lat, r.lon, r.lat) < angleBetween(lon, lat, REGIONS[region].lon, REGIONS[region].lat)) region = i;
    });
    POINTS.push({ lon, lat, region, last: PRODUCTS.map(() => -Infinity) });
  }
}
const pointsOf = (region: number | null) => (region === null ? POINTS : POINTS.filter((q) => q.region === region));
/** Share of a region's land (or of all land) with a scene of this product within its period. */
const coverage = (region: number | null, product: number) => {
  const all = pointsOf(region);
  return all.filter((q) => simTime - q.last[product] < PRODUCTS[product].period).length / Math.max(1, all.length);
};
/** What a product pays per day in a region (or everywhere) when all land is imaged every period. */
const subscriptionWorth = (region: number | null, product: number) =>
  (pointsOf(region).length * PRODUCTS[product].fee * DAY) / PRODUCTS[product].period;

// What scanners have imaged, as strips along their tracks, for painting the map. A strip
// outlives its satellite. Each point is [lon, lat, time, half width in degrees, sharp enough
// for mapping (1 or 0)]; points taken before `sentTo` have reached the ground.
type Stroke = { pts: number[][]; sentTo: number };
const paint = new Map<string, Stroke>();

const totalDemand = () => REGIONS.reduce((sum, r) => sum + r.demand, 0);

function grow(region: number, amount: number) {
  const r = REGIONS[region];
  r.demand = Math.min(DEMAND_MAX, Math.max(DEMAND_MIN, r.demand + amount));
  r.trend = Math.sign(amount);
  r.trendAt = simTime;
}

/** A region picked at random, in proportion to its demand. */
function pickRegion() {
  let x = Math.random() * totalDemand();
  for (let i = 0; i < REGIONS.length; i++) {
    x -= REGIONS[i].demand;
    if (x <= 0) return i;
  }
  return REGIONS.length - 1;
}

// [name, latitude, longitude, region]
const CITIES: [string, number, number, number][] = [
  ["Mexico City", 19.4, -99.1, 0], ["Los Angeles", 34.05, -118.25, 0], ["Houston", 29.8, -95.4, 0],
  ["New York", 40.7, -74.0, 0], ["Chicago", 41.9, -87.6, 0], ["Denver", 39.7, -105.0, 0],
  ["Vancouver", 49.3, -123.1, 0], ["Honolulu", 21.3, -157.9, 0], ["Anchorage", 61.2, -149.9, 0],
  ["Sao Paulo", -23.55, -46.6, 1], ["Buenos Aires", -34.6, -58.4, 1], ["Lima", -12.05, -77.0, 1],
  ["Bogota", 4.7, -74.1, 1], ["Santiago", -33.45, -70.7, 1], ["Manaus", -3.1, -60.0, 1],
  ["London", 51.5, -0.1, 2], ["Paris", 48.85, 2.35, 2], ["Rome", 41.9, 12.5, 2],
  ["Berlin", 52.5, 13.4, 2], ["Stockholm", 59.3, 18.1, 2], ["Moscow", 55.75, 37.6, 2],
  ["Reykjavik", 64.1, -21.9, 2], ["Istanbul", 41.0, 29.0, 2],
  ["Lagos", 6.5, 3.4, 3], ["Nairobi", -1.3, 36.8, 3], ["Cairo", 30.0, 31.2, 3],
  ["Cape Town", -33.9, 18.4, 3], ["Kinshasa", -4.3, 15.3, 3], ["Addis Ababa", 9.0, 38.7, 3],
  ["Dakar", 14.7, -17.5, 3], ["Casablanca", 33.6, -7.6, 3],
  ["Mumbai", 19.1, 72.9, 4], ["Delhi", 28.6, 77.2, 4], ["Dhaka", 23.8, 90.4, 4],
  ["Karachi", 24.9, 67.0, 4], ["Tehran", 35.7, 51.4, 4], ["Riyadh", 24.7, 46.7, 4],
  ["Tokyo", 35.7, 139.7, 5], ["Seoul", 37.6, 127.0, 5], ["Shanghai", 31.2, 121.5, 5],
  ["Chengdu", 30.7, 104.1, 5],
  ["Bangkok", 13.8, 100.5, 6], ["Jakarta", -6.2, 106.8, 6], ["Manila", 14.6, 121.0, 6],
  ["Singapore", 1.35, 103.8, 6],
  ["Sydney", -33.9, 151.2, 7], ["Perth", -31.95, 115.9, 7], ["Auckland", -36.85, 174.8, 7],
];

const MAX_REQUESTS = 8; // one-off requests open at a time
const SPAWN_EVERY = 3 * 3600;
const requests: Request[] = [];
type Kind = "gain" | "loss" | "info";
const messages: { text: string; kind: Kind; t: number }[] = [];
let nextSpawn = SPAWN_EVERY;

/** A city in the region with no open request, if there is one. */
function freeCity(region: number): [string, number, number, number] | undefined {
  const used = new Set(requests.map((r) => r.name));
  const free = CITIES.filter((c) => c[3] === region && !used.has(c[0]));
  return free[Math.floor(Math.random() * free.length)];
}

const lifeLeft = (sat: Sat) => lifeOf(sat.altitude) - (simTime - sat.launchedAt);

/** Add a line to the event log: money in, money or capability lost, or a decision taken. */
function say(text: string, kind: Kind = "info") {
  messages.unshift({ text, kind, t: simTime });
  messages.length = Math.min(messages.length, 6);
}

const CITY_DECAY = 0.01;
const EVENT_DECAY = 0.05;
const EVENT_EVERY = 1.2 * DAY;
const MAX_EVENTS = 2;
const EVENT_COLOR = "#ff8f5a";
// Radar sees through smoke and cloud and measures how the ground has moved.
const EVENTS: [string, Sensor][] = [
  ["Wildfire", "camera"], ["Eruption", "camera"], ["Dam failure", "camera"], ["Storm damage", "camera"],
  ["Flood", "radar"], ["Landslide", "radar"], ["Earthquake", "radar"], ["Oil spill", "radar"],
];
let nextEvent = 0.6 * DAY;

/** An urgent request at a random place on land, as far north or south as people live. */
function spawnEvent() {
  const [name, wants] = EVENTS[Math.floor(Math.random() * EVENTS.length)];
  const atSea = name === "Oil spill";
  let lon = 0;
  let lat = 0;
  for (let tries = 0; tries < 200; tries++) {
    lon = -180 + 360 * Math.random();
    lat = Math.asin(-0.82 + 1.78 * Math.random()) / DEG; // 55 S to 74 N, even by area
    if (isLand(lon, lat) !== atSea) break;
  }
  if (isLand(lon, lat) === atSea) return;
  let region = 0;
  REGIONS.forEach((r, i) => {
    if (angleBetween(lon, lat, r.lon, r.lat) < angleBetween(lon, lat, REGIONS[region].lon, REGIONS[region].lat)) region = i;
  });
  requests.push({
    region,
    wants,
    event: true,
    decay: EVENT_DECAY,
    name,
    lon,
    lat,
    payout: 80 + 10 * Math.floor(Math.random() * 9),
    deadline: simTime + (wants === "camera" ? 1 + 0.5 * Math.random() : 0.5 + 0.5 * Math.random()) * DAY,
    issuedAt: simTime,
    aged: 0,
    sat: null,
    capturedAt: 0,
    sharp: 1,
    angle: 1,
  });
  say(`${name} ${atSea ? "off" : "in"} ${REGIONS[region].name}: images wanted fast`);
  flash(lon, lat, name, EVENT_COLOR);
}

function spawnRequest() {
  const city = freeCity(pickRegion());
  if (!city) return;
  const [name, lat, lon, region] = city;
  const wants: Sensor = Math.random() < RADAR_SHARE ? "radar" : "camera";
  requests.push({
    wants,
    region,
    event: false,
    decay: CITY_DECAY,
    name,
    lon,
    lat,
    payout: Math.round(((20 + 5 * Math.floor(Math.random() * 9)) * (wants === "radar" ? RADAR_PRICE : 1)) / 5) * 5,
    deadline: simTime + (2 + 2 * Math.random()) * DAY,
    issuedAt: simTime,
    aged: 0,
    sat: null,
    capturedAt: 0,
    sharp: 1,
    angle: 1,
  });
}
for (let i = 0; i < 2; i++) spawnRequest();

function removeRequest(r: Request) {
  requests.splice(requests.indexOf(r), 1);
  for (const s of sats) s.lastDist.delete(r);
}

/** Share of its value a request keeps: it loses 1% per hour from the moment it is made, down to 30%. */
function freshness(r: Request) {
  return Math.max(0.3, 1 - (r.decay * r.aged) / 3600);
}

/** What a request pays if delivered right now. An image not yet taken is valued as a perfect one. */
function valueNow(r: Request) {
  return Math.round(r.payout * freshness(r) * (r.sat ? r.sharp * r.angle : 1));
}

function inContact(o: Orbit, ahead: number) {
  const [lon, lat] = groundPoint(o, ahead);
  return stations.some((s) => angleBetween(lon, lat, s.lon, s.lat) <= viewAngle(o.altitude));
}

let planTweaks = 0; // slider and sensor changes since the last launch
function launch() {
  const cost = launchCost(plan.altitude, plan.inclination, plan.sensor) + busCost();
  if (money < cost) return;
  money -= cost;
  capex += cost;
  books().launches += cost;
  const sat: Sat = {
    ...planOrbit(),
    name: `Sat ${++satCount}`,
    launchedAt: simTime,
    cost,
    downlinkTimer: 0,
    store: STORE_TIERS[plan.store].gb,
    radio: RADIO_TIERS[plan.radio].rate,
    skipped: 0,
    fullAt: -Infinity,
    daily: new Map(),
    fuel: TANK,
    shift: null,
    lastDist: new Map(),
    buffer: [],
    scanned: new Map(),
    trail: [],
    lastTrail: -Infinity,
    stats: { images: 0, earned: 0, list: 0, sharp: 0, angle: 0, fresh: 0 },
    fly: new Map(),
    bar: { sat: null!, now: [], added: [] },
  };
  refreshSat(sat);
  sats.push(sat);
  selected = sat;
  planning = false;
  record("launch", {
    name: sat.name, altitude: sat.altitude, inclination: sat.inclination, sensor: sat.sensor, cost,
    moneyAfter: Math.round(money), crossing: Number(crossingTime(sat).toFixed(2)), tweaks: planTweaks,
    otherPlanes: sats.filter((x) => x !== sat).map((x) => Number((planeAhead(x) * 24).toFixed(2))),
  });
  planTweaks = 0;
  say(`Launched ${sat.name} to ${km(sat.altitude)}, ${sat.inclination}°${sensorNote(sat.sensor)}`);
  flash(LAUNCH_LON, 0, "Launch", PLAN_COLOR);
}

/** Reports what a scanner sent down in the contact that just ended, as one message. */
function endPass(sat: Sat) {
  const pass = sat.pass;
  if (!pass) return;
  sat.pass = undefined;
  say(`${sat.name} sent down ${pass.scenes} scenes, +${dollars(pass.pay)}`, "gain");
  flash(pass.lon, pass.lat, `+${dollars(pass.pay)}`, "#5fe08a");
  moneyEl.animate([{ transform: "scale(1.6)" }, { transform: "scale(1)" }], 600);
}

function retire(sat: Sat) {
  sats.splice(sats.indexOf(sat), 1);
  // Scenes still on board are lost with the satellite.
  const stroke = paint.get(sat.name);
  if (stroke) {
    stroke.pts = stroke.pts.filter((q) => q[2] < stroke.sentTo);
    stroke.sentTo = Infinity;
  }
  retired.push({ ...sat, lived: simTime - sat.launchedAt });
  for (const r of requests) if (r.sat === sat) r.sat = null;
  if (selected === sat) selected = null;
  if (maneuvering === sat) maneuvering = null;
}

/** The satellite whose orbit is being changed, and the change being considered. */
let maneuvering: Sat | null = null;
const change: { mode: "altitude" | "shift"; altitude: number; degrees: number; days: number } =
  { mode: "altitude", altitude: 550, degrees: 0, days: 3 };

/** Propellant the change being considered would use, in m/s. */
function pendingCost(sat: Sat) {
  if (sat !== maneuvering || sat.shift) return 0;
  if (change.mode === "altitude") return transferCost(sat.altitude, change.altitude);
  return change.degrees === 0 ? 0 : shiftPlan(sat.altitude, change.degrees, change.days).cost;
}

/** A satellite's tank as a thin bar: what is left, and what a change being considered would use. */
function fuelBar(sat: Sat) {
  const use = pendingCost(sat);
  const kept = Math.max(0, sat.fuel - use) / TANK;
  const used = Math.min(use, sat.fuel) / TANK;
  const tip = `${Math.round(sat.fuel)} of ${TANK} m/s of propellant left` + (use > 0 ? `; this change uses ${Math.round(use)}` : "");
  return `<div class="bar fuel" ${tipAttr(tip)}><i style="left:0;width:${kept * 100}%"></i><i class="${use > sat.fuel ? "over" : "use"}" style="left:${kept * 100}%;width:${used * 100}%"></i></div>`;
}

function setChangeMode(mode: "altitude" | "shift") {
  change.mode = mode;
  // Only one change is considered at a time.
  change.degrees = 0;
  $<HTMLInputElement>("shift-deg").value = "0";
  if (maneuvering) {
    change.altitude = Math.round(maneuvering.altitude / 10) * 10;
    $<HTMLInputElement>("new-alt").value = String(altToSlider(maneuvering.altitude));
  }
}

function changeAltitude() {
  const sat = maneuvering;
  if (!sat || sat.shift) return;
  const cost = transferCost(sat.altitude, change.altitude);
  if (cost > sat.fuel || cost < 0.5) return;
  record("altitude change", { name: sat.name, from: sat.altitude, to: change.altitude, cost: Math.round(cost) });
  say(`${sat.name} moved from ${km(sat.altitude)} to ${km(change.altitude)}`);
  sat.fuel -= cost;
  sat.altitude = change.altitude;
  refreshSat(sat);
}

function startShift() {
  const sat = maneuvering;
  if (!sat || sat.shift || change.degrees === 0) return;
  const { via, cost } = shiftPlan(sat.altitude, change.degrees, change.days);
  if (cost > sat.fuel || via < ALT_MIN - 50) return;
  record("shift", { name: sat.name, degrees: change.degrees, days: change.days, cost: Math.round(cost) });
  say(`${sat.name} is shifting ${Math.abs(change.degrees)}° ${change.degrees > 0 ? "ahead" : "back"} over ${change.days} days`);
  sat.fuel -= cost;
  sat.shift = { until: simTime + change.days * DAY, backTo: sat.altitude };
  sat.altitude = via;
  change.degrees = 0;
  refreshSat(sat);
}

/** The satellite whose Deorbit button was pressed once; a second press brings it down. */
let deorbiting: Sat | null = null;

function deorbit(sat: Sat) {
  record("deorbit", { name: sat.name, age: Math.round((simTime - sat.launchedAt) / DAY), earning: Math.round(earning(sat)) });
  // What is left of its launch cost is written off now.
  books().wear += sat.cost * Math.max(0, 1 - (simTime - sat.launchedAt) / lifeOf(sat.altitude));
  retire(sat);
  say(`Deorbited ${sat.name} after ${Math.round((simTime - sat.launchedAt) / DAY)} days`);
  flash(...groundPoint(sat, 0), `${sat.name} deorbited`, "#8fa3bd");
}

// ---------- Simulation step ----------

function tick(dt: number) {
  earthAngle += EARTH_RATE * dt;
  simTime += dt;
  money -= (stations.length * STATION_UPKEEP * dt) / DAY;
  books().upkeep += (stations.length * STATION_UPKEEP * dt) / DAY;
  for (const sat of sats) books().wear += (sat.cost * dt) / lifeOf(sat.altitude);
  money -= (sats.length * SAT_UPKEEP * dt) / DAY;
  books().operations += (sats.length * SAT_UPKEEP * dt) / DAY;
  if (Math.floor(simTime / DAY) > Math.floor((simTime - dt) / DAY)) {
    record("day", {
      money: Math.round(money), speed, paused, planning, stations: stations.length,
      books: Object.fromEntries(Object.entries(ledger[Math.floor(simTime / DAY) - 1] ?? {}).map(([k, v]) => [k, Math.round(v)])),
      sats: sats.map((x) => ({ name: x.name, altitude: x.altitude, inclination: x.inclination, sensor: x.sensor, earning: Math.round(earning(x)) })),
      demand: REGIONS.map((r) => Number(r.demand.toFixed(2))),
      coverage: PRODUCTS.map((_, k) => REGIONS.map((_, i) => Number(coverage(i, k).toFixed(2)))),
      open: requests.length,
    });
  }
  if (simTime - lastSample >= DAY / 4) {
    history.push({ t: simTime, money, capex });
    lastSample = simTime;
  }

  if (simTime >= nextSpawn) {
    const scale = totalDemand() / REGIONS.length;
    if (requests.filter((r) => !r.event).length < Math.round(MAX_REQUESTS * scale)) spawnRequest();
    nextSpawn = simTime + SPAWN_EVERY / scale;
  }
  if (simTime >= nextEvent) {
    if (sats.length > 0 && requests.filter((r) => r.event).length < MAX_EVENTS) spawnEvent();
    nextEvent = simTime + (EVENT_EVERY * (0.5 + Math.random())) / (totalDemand() / REGIONS.length);
  }

  // A station lets go of a satellite that has nothing left to send or has gone out of view.
  for (const st of stations) {
    const user = st.user;
    if (!user) continue;
    const [ulon, ulat] = groundPoint(user, 0);
    const seen = angleBetween(ulon, ulat, st.lon, st.lat) <= viewAngle(user.altitude);
    if (!seen || !sats.includes(user) || (user.buffer.length === 0 && !requests.some((r) => r.sat === user))) st.user = null;
  }

  for (const sat of [...sats]) {
    if (sat.shift && simTime >= sat.shift.until) {
      sat.altitude = sat.shift.backTo;
      sat.shift = null;
      say(`${sat.name} finished its shift along the orbit`);
    }
    sat.u += meanMotion(sat.altitude) * dt;
    sat.node += nodeRate(sat.altitude, sat.inclination) * dt;
    const [lon, lat] = groundPoint(sat, 0);
    if (simTime - sat.lastTrail >= 10) {
      sat.trail.push([lon, lat]);
      if (sat.trail.length > 400) sat.trail.shift();
      sat.lastTrail = simTime;
    }

    // The camera takes each open request at its closest approach, if that is within reach.
    const reach = reachAngle(sat.altitude);
    const stored = requests.filter((r) => r.sat === sat);
    for (const r of requests) {
      if (r.sat) continue;
      const d = angleBetween(lon, lat, r.lon, r.lat);
      const prev = sat.lastDist.get(r);
      sat.lastDist.set(r, d);
      if (prev === undefined || prev > reach || d <= prev) continue;
      if (r.wants !== sat.sensor || !canSee(sat, r.lon, r.lat, 0)) continue;
      if (usedGb(sat) + IMAGE_GB > sat.store) {
        // Counted once per pass, not once per step of it.
        if (simTime - sat.fullAt > 900) skip(sat);
        continue;
      }
      r.sat = sat;
      r.capturedAt = simTime;
      r.sharp = sharpness(sat.altitude);
      r.angle = 1 - (1 - EDGE_PAY) * (prev / reach);
      stored.push(r);
      flash(r.lon, r.lat, "Imaged", "#6fb6ff");
    }

    // A scanner takes a scene of each land point that comes under its strip in daylight, if
    // the region's customers can use its resolution and there is room on board.
    if (sat.sensor === "scanner") {
      const half = swathAngle(sat.altitude);
      const res = scanResolution(sat.altitude);
      const gb = sceneGb(sat.altitude);
      let room = sat.store - usedGb(sat);
      for (let k = 0; k < POINTS.length; k++) {
        const q = POINTS[k];
        if (Math.abs(q.lat - lat) * DEG > half || res > PRODUCTS[0].need) continue;
        if (simTime - (sat.scanned.get(k) ?? -Infinity) < 3000) continue;
        if (angleBetween(lon, lat, q.lon, q.lat) > half || !daylit(q.lon, q.lat, 0)) continue;
        sat.scanned.set(k, simTime);
        if (gb > room) {
          skip(sat);
          continue;
        }
        room -= gb;
        sat.buffer.push([k, simTime, gb]);
      }
    }

    // In contact with a station that is free, the oldest image goes down first.
    const inView =
      stored.length > 0 || sat.buffer.length > 0
        ? stations.filter((st) => angleBetween(lon, lat, st.lon, st.lat) <= viewAngle(sat.altitude))
        : [];
    const serving = inView.find((st) => st.user === sat) ?? inView.find((st) => st.user === null);
    if (!serving && inView.length > 0) inView[0].waited += dt;
    if (serving) {
      serving.user = sat;
      serving.busy += dt;
      sat.downlinkTimer += dt;
      while (sat.buffer.length > 0 && sat.downlinkTimer >= (sat.buffer[0][2] * 60) / sat.radio) {
        sat.downlinkTimer -= (sat.buffer[0][2] * 60) / sat.radio;
        const [k, t] = sat.buffer.shift()!;
        const q = POINTS[k];
        const res = scanResolution(sat.shift ? sat.shift.backTo : sat.altitude);
        let pay = 0;
        let fee = 0;
        PRODUCTS.forEach((product, i) => {
          if (res > product.need) return;
          const news = Math.max(0, Math.min(1, (t - q.last[i]) / product.period));
          const late = Math.max(0, 1 - (simTime - t) / product.period);
          pay += product.fee * news * late;
          fee += product.fee;
          q.last[i] = Math.max(q.last[i], t);
        });
        money += pay;
        books().scans += pay;
        const st = sat.stats;
        st.images++;
        st.earned += pay;
        st.list += fee;
        const today = Math.floor(simTime / DAY);
        sat.daily.set(today, (sat.daily.get(today) ?? 0) + pay);
        sat.pass ??= { scenes: 0, pay: 0, lon: serving.lon, lat: serving.lat };
        sat.pass.scenes++;
        sat.pass.pay += pay;
        if (sat.buffer.length === 0) endPass(sat);
      }
      if (stored.length > 0 && sat.downlinkTimer >= (IMAGE_GB * 60) / sat.radio) {
        sat.downlinkTimer = 0;
        const r = stored.sort((a, b) => a.capturedAt - b.capturedAt)[0];
        const pay = valueNow(r);
        money += pay;
        const st = sat.stats;
        st.images++;
        st.earned += pay;
        const today = Math.floor(simTime / DAY);
        sat.daily.set(today, (sat.daily.get(today) ?? 0) + pay);
        st.list += r.payout;
        st.sharp += r.sharp;
        st.angle += r.angle;
        st.fresh += freshness(r);
        books().income += pay;
        const region = REGIONS[r.region];
        region.delivered++;
        region.wait += r.capturedAt - r.issuedAt;
        region.board += simTime - r.capturedAt;
        region.earned += pay;
        region.list += r.payout;
        const inDay = regionBooks(r.region);
        inDay.delivered++;
        inDay.wait += r.capturedAt - r.issuedAt;
        inDay.board += simTime - r.capturedAt;
        inDay.earned += pay;
        inDay.list += r.payout;
        grow(r.region, 0.025 * freshness(r));
        record("delivered", {
          name: r.name, wants: r.wants, event: r.event, sat: sat.name, pay, price: r.payout,
          waitHours: Number(((r.capturedAt - r.issuedAt) / 3600).toFixed(1)),
          boardHours: Number(((simTime - r.capturedAt) / 3600).toFixed(1)),
        });
        say(`${sat.name} delivered ${r.name}, +${dollars(pay)}`, "gain");
        flash(serving.lon, serving.lat, `+${dollars(pay)}`, "#5fe08a");
        moneyEl.animate([{ transform: "scale(1.6)" }, { transform: "scale(1)" }], 600);
        removeRequest(r);
      }
    } else {
      sat.downlinkTimer = 0;
      endPass(sat);
    }

    if (sat.sensor === "scanner") {
      // Leave paint where it is imaging: in daylight, sharp enough to sell, with room on board.
      const stroke = paint.get(sat.name) ?? { pts: [], sentTo: simTime };
      paint.set(sat.name, stroke);
      stroke.sentTo = sat.buffer.length > 0 ? sat.buffer[0][1] : simTime;
      const res = scanResolution(sat.altitude);
      const lastAt = stroke.pts.length ? stroke.pts[stroke.pts.length - 1][2] : -Infinity;
      if (simTime - lastAt >= 60 && res <= PRODUCTS[0].need && usedGb(sat) + sceneGb(sat.altitude) <= sat.store && daylit(lon, lat, 0)) {
        stroke.pts.push([lon, lat, simTime, swathAngle(sat.altitude) / DEG, res <= PRODUCTS[1].need ? 1 : 0]);
      }
      while (stroke.pts.length && simTime - stroke.pts[0][2] > PRODUCTS[stroke.pts[0][4]].period) stroke.pts.shift();
    }

    if (simTime - sat.launchedAt >= lifeOf(sat.altitude)) {
      retire(sat);
      record("worn out", { name: sat.name });
      say(`${sat.name} wore out after ${Math.round((simTime - sat.launchedAt) / DAY)} days`, "loss");
      flash(lon, lat, `${sat.name} lost`, "#ff7a6b");
    }
  }

  for (const r of [...requests]) {
    if (simTime > r.deadline) {
      record("missed", {
        name: r.name, wants: r.wants, event: r.event, price: r.payout, lat: Math.round(r.lat),
        onBoard: !!r.sat, haveSensor: sats.some((x) => x.sensor === r.wants),
      });
      say(`Request for ${r.name} expired`, "loss");
      if (sats.some((sat) => sat.sensor === r.wants)) grow(r.region, -0.02);
      REGIONS[r.region].missed++;
      regionBooks(r.region).missed++;
      removeRequest(r);
    }
  }
  for (const r of requests) {
    if (r.sat || r.wants === "radar" || daylit(r.lon, r.lat, 0)) r.aged += dt;
  }
}

/** Run the game forward in small steps, so fast warp does not skip over events. */
function simulate(total: number) {
  while (total > 0) {
    const dt = Math.min(total, 10);
    tick(dt);
    total -= dt;
  }
}

// ---------- Predictions ----------

/** The moment between t0 and t1 where contact starts or ends, found by bisection. */
function contactEdge(o: Orbit, t0: number, t1: number) {
  const atStart = inContact(o, t0);
  for (let i = 0; i < 16; i++) {
    const mid = (t0 + t1) / 2;
    if (inContact(o, mid) === atStart) t0 = mid;
    else t1 = mid;
  }
  return (t0 + t1) / 2;
}

const PASS_STEP = 20;

/** Contact windows in the next 24 hours, as [start, end] in seconds from now. */
function upcomingPasses(o: Orbit): [number, number][] {
  const passes: [number, number][] = [];
  let start: number | null = null;
  for (let t = 0; t <= DAY; t += PASS_STEP) {
    const c = inContact(o, t);
    if (c && start === null) start = t === 0 ? 0 : contactEdge(o, t - PASS_STEP, t);
    if (!c && start !== null) {
      passes.push([start, contactEdge(o, t - PASS_STEP, t)]);
      start = null;
    }
  }
  if (start !== null) passes.push([start, DAY]);
  return passes;
}

const FORECAST_STEP = 30;
/** Seconds to the next fixed sample time, so forecasts do not change as the clock moves. */
const gridStart = () => (FORECAST_STEP - (simTime % FORECAST_STEP)) % FORECAST_STEP;
const FORECAST_SPAN = 2 * DAY;

/** Seconds until this orbit's camera can next reach each open request, within two days. */
function flyovers(o: Orbit): Map<Request, number> {
  const result = new Map<Request, number>();
  const open = requests.filter((r) => !r.sat && r.wants === o.sensor);
  const reach = reachAngle(o.altitude);
  for (let t = gridStart(); t <= FORECAST_SPAN && result.size < open.length; t += FORECAST_STEP) {
    const [lon, lat] = groundPoint(o, t);
    for (const r of open) {
      if (result.has(r) || Math.abs(lat - r.lat) * DEG > reach) continue;
      if (angleBetween(lon, lat, r.lon, r.lat) <= reach && canSee(o, r.lon, r.lat, t)) result.set(r, t);
    }
  }
  return result;
}

// Refreshed a few times a second, since they are the costly part of a frame.
let fleetForecast = new Map<Request, { t: number; sat: Sat }>();
let planForecast = new Map<Request, number>();
let planPasses: [number, number][] = [];
let passes: [number, number][] = [];
let lastForecast = -Infinity;

let lastSatForecast = -Infinity;
let forecastTurn = 0;

function refreshSat(sat: Sat) {
  sat.fly = new Map([...flyovers(sat)].map(([r, t]) => [r, simTime + t]));
  const g = ghost;
  const va = viewAngle(sat.altitude);
  const seen = (lon: number, lat: number) =>
    stations.some((st) => angleBetween(lon, lat, st.lon, st.lat) <= va);
  sat.bar = {
    sat,
    now: windowsWhere(sat, seen),
    added: g
      ? windowsWhere(sat, (lon, lat) => angleBetween(lon, lat, g.lon, g.lat) <= va && !seen(lon, lat))
      : [],
  };
}

function refreshForecasts(now: number) {
  // One satellite at a time, each about five times a second.
  if (sats.length > 0 && now - lastSatForecast >= 200 / sats.length) {
    forecastTurn = (forecastTurn + 1) % sats.length;
    refreshSat(sats[forecastTurn]);
    lastSatForecast = now;
  }
  fleetForecast = new Map();
  for (const sat of sats) {
    for (const [r, at] of sat.fly) {
      if (at < simTime - 300) continue;
      const t = Math.max(0, at - simTime);
      const best = fleetForecast.get(r);
      if (!best || t < best.t) fleetForecast.set(r, { t, sat });
    }
  }
  bars = sats.map((sat) => sat.bar);
  if (now - lastForecast > 200) {
    if (planning) {
      planForecast = flyovers(planOrbit());
      planPasses = upcomingPasses(planOrbit());
    }
    passes = selected ? upcomingPasses(selected) : [];
    lastForecast = now;
  }
}

// What the planned scanner would want to image over the next day, minute by minute, and when
// it could send. From this the planner says how much of it each storage and radio would keep.
let planData = { key: "", want: [] as number[], contact: [] as boolean[], gb: 0, total: 0 };
function forecastData() {
  const o = planOrbit();
  const key = [plan.altitude, plan.inclination, stations.length, Math.floor(simTime / 1800)].join();
  if (key === planData.key) return;
  const gb = sceneGb(plan.altitude);
  const half = swathAngle(plan.altitude);
  const seen = new Map<LandPoint, number>();
  const want: number[] = [];
  const contact: boolean[] = [];
  let total = 0;
  for (let i = 0; i < 1440; i++) {
    const t = i * 60;
    const [lon, lat] = groundPoint(o, t);
    let n = 0;
    for (const q of POINTS) {
      if (Math.abs(q.lat - lat) * DEG > half) continue;
      if (t - (seen.get(q) ?? -Infinity) < 3600) continue;
      if (angleBetween(lon, lat, q.lon, q.lat) > half || !daylit(q.lon, q.lat, t)) continue;
      seen.set(q, t);
      n++;
    }
    want.push(n);
    total += n * gb;
    contact.push(stations.some((st) => angleBetween(lon, lat, st.lon, st.lat) <= viewAngle(o.altitude)));
  }
  planData = { key, want, contact, gb, total };
}
/** Share of the planned scanner's day of imaging that a storage and radio would get to the ground. */
function dataKept(store: number, rate: number) {
  const { want, contact, gb, total } = planData;
  let level = 0;
  let kept = 0;
  for (let i = 0; i < want.length; i++) {
    if (contact[i]) level = Math.max(0, level - rate);
    for (let k = 0; k < want[i]; k++) {
      if (level + gb > store) break;
      level += gb;
      kept += gb;
    }
  }
  return total > 0 ? kept / total : 1;
}

/** Stretches of the next 24 hours where the sub-satellite point passes a test, to the minute. */
function windowsWhere(o: Orbit, test: (lon: number, lat: number) => boolean) {
  const windows: [number, number][] = [];
  let start: number | null = null;
  // Sampled on whole minutes of game time: a pass shorter than a minute is then either always
  // found or never, instead of blinking as the samples slide over it.
  for (let t = (60 - (simTime % 60)) % 60; t <= DAY; t += 60) {
    const ok = test(...groundPoint(o, t));
    if (ok && start === null) start = t;
    if (!ok && start !== null) {
      windows.push([start, t]);
      start = null;
    }
  }
  if (start !== null) windows.push([start, DAY]);
  return windows;
}

type PassBar = { sat: Sat; now: [number, number][]; added: [number, number][] };
let bars: PassBar[] = [];

// ---------- Map ----------

const canvas = document.querySelector<HTMLCanvasElement>("#map")!;
const ctx = canvas.getContext("2d")!;
const landLayer = document.createElement("canvas");
const view = { x: 0, y: 0, w: 0, h: 0 }; // map rectangle in CSS pixels

function px(lon: number, lat: number): [number, number] {
  return [view.x + ((lon + 180) / 360) * view.w, view.y + ((90 - lat) / 180) * view.h];
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const top = document.querySelector<HTMLElement>("#topbar")!.offsetHeight;
  const side = document.querySelector<HTMLElement>("#sidebar")!.offsetWidth;
  const availW = window.innerWidth - side;
  const availH = window.innerHeight - top;
  view.w = Math.min(availW, availH * 2);
  view.h = view.w / 2;
  view.x = side + (availW - view.w) / 2;
  view.y = top + (availH - view.h) / 2;

  for (const c of [canvas, landLayer]) {
    c.width = Math.round(window.innerWidth * dpr);
    c.height = Math.round(window.innerHeight * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawLand(dpr);
}

function drawLand(dpr: number) {
  const g = landLayer.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, window.innerWidth, window.innerHeight);

  g.fillStyle = "#0b1626";
  g.fillRect(view.x, view.y, view.w, view.h);

  g.strokeStyle = "rgba(255,255,255,0.05)";
  g.lineWidth = 1;
  g.beginPath();
  for (let lon = -150; lon <= 150; lon += 30) {
    g.moveTo(...px(lon, 90));
    g.lineTo(...px(lon, -90));
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    g.moveTo(...px(-180, lat));
    g.lineTo(...px(180, lat));
  }
  g.stroke();

  g.fillStyle = "#1f3a33";
  g.strokeStyle = "#3d6b5c";
  g.beginPath();
  for (const feature of land.features) {
    const geom = feature.geometry as { type: string; coordinates: unknown };
    const polygons = (
      geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates
    ) as number[][][][];
    for (const polygon of polygons) {
      for (const ring of polygon) {
        ring.forEach(([lon, lat], i) => {
          const [x, y] = px(lon, lat);
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        });
        g.closePath();
      }
    }
  }
  g.fill();
  g.stroke();

  // Every place a request can come from.
  g.fillStyle = "rgba(255, 200, 90, 0.45)";
  for (const [, lat, lon] of CITIES) {
    const [x, y] = px(lon, lat);
    g.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
}

/** Stroke a lon/lat line. Where it wraps around the map, it runs off one edge and in at the other. */
function strokeLine(points: number[][]) {
  ctx.beginPath();
  let prev: number[] | null = null;
  for (const p of points) {
    const [x, y] = px(p[0], p[1]);
    if (!prev) {
      ctx.moveTo(x, y);
    } else if (Math.abs(p[0] - prev[0]) > 180) {
      const shift = p[0] > prev[0] ? -360 : 360;
      ctx.lineTo(...px(p[0] + shift, p[1]));
      ctx.moveTo(...px(prev[0] - shift, prev[1]));
      ctx.lineTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
    prev = p;
  }
  ctx.stroke();
}

function track(o: Orbit, from: number, to: number, step: number) {
  const points: number[][] = [];
  for (let t = from; t <= to; t += step) points.push(groundPoint(o, t));
  return points;
}

// Short-lived flashes on the map, timed in real seconds.
type Effect = { lon: number; lat: number; text: string; color: string; start: number };
const effects: Effect[] = [];
function flash(lon: number, lat: number, text: string, color: string) {
  effects.push({ lon, lat, text, color, start: performance.now() });
}

const CONTACT_COLOR = "#5fe08a";
const PLAN_COLOR = "#c9a0ff";
const RADAR_COLOR = "#7fe3ff";
const GHOST_COLOR = "#ff6ad5";
const TRACK_COLOR = "rgba(255, 200, 90, 0.8)";

// ---------- Paint: land the scanners have imaged ----------
// Drawn into one layer the size of a half-degree world map and laid over the map. The player
// picks which subscription to look at. Its delivered scenes are painted in its color, fading
// toward the color of bare land as they near the end of their period; scenes still on board
// are blue. A newer strip is drawn over an older one.

const PAINT_W = 720;
const PAINT_H = 360;
const PAINT_BOARD = "111, 182, 255";
const PAINT_DAILY = "89, 224, 194";
const PAINT_WEEKLY = "255, 200, 90";
const paintCanvas = document.createElement("canvas");
paintCanvas.width = PAINT_W;
paintCanvas.height = PAINT_H;
const paintG = paintCanvas.getContext("2d")!;
let lastPaint = -Infinity;
let paintedAt = -Infinity; // game time the layer was last drawn for
let paintProduct = 0; // which subscription the paint shows: an index into PRODUCTS, or -1 for none
const PAINT_COLORS = [PAINT_DAILY, PAINT_WEEKLY];
const PAINT_STALE = [38, 62, 58];
const PAINT_STEPS = 7;
/** A product's color at a freshness from 1 (just taken) to 0 (about to expire). */
const paintShade = (product: number, fresh: number) => {
  const full = PAINT_COLORS[product].split(",").map(Number);
  return full.map((c, i) => Math.round(PAINT_STALE[i] + (c - PAINT_STALE[i]) * fresh)).join(", ");
};

function showPaint(product: number) {
  // Choosing the layer that is showing turns the paint off.
  paintProduct = product === paintProduct ? -1 : product;
  lastPaint = paintedAt = -Infinity;
}

/** Land between the latitudes the subscriptions cover, as a stencil for the paint. */
const landMask = (() => {
  const canvas = document.createElement("canvas");
  canvas.width = PAINT_W;
  canvas.height = PAINT_H;
  const g = canvas.getContext("2d")!;
  g.beginPath();
  for (const { rings } of LAND) {
    for (const ring of rings) {
      ring.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * PAINT_W;
        const y = ((90 - lat) / 180) * PAINT_H;
        if (i) g.lineTo(x, y);
        else g.moveTo(x, y);
      });
      g.closePath();
    }
  }
  g.fill("evenodd");
  g.clearRect(0, 0, PAINT_W, ((90 - 72.5) / 180) * PAINT_H);
  g.clearRect(0, ((90 + 55) / 180) * PAINT_H, PAINT_W, PAINT_H);
  return canvas;
})();

function renderPaint() {
  // One path per color and strip width.
  const paths = new Map<string, { order: number; width: number; color: string; path: Path2D }>();
  const add = (order: number, color: string, width: number, a: number[], b: number[]) => {
    const key = `${order} ${width}`;
    let entry = paths.get(key);
    if (!entry) paths.set(key, (entry = { order, width, color, path: new Path2D() }));
    entry.path.moveTo(((a[0] + 180) / 360) * PAINT_W, ((90 - a[1]) / 180) * PAINT_H);
    entry.path.lineTo(((b[0] + 180) / 360) * PAINT_W, ((90 - b[1]) / 180) * PAINT_H);
  };
  for (const stroke of paint.values()) {
    for (let k = 1; k < stroke.pts.length; k++) {
      const a = stroke.pts[k - 1];
      const b = stroke.pts[k];
      if (b[2] - a[2] > 200 || Math.abs(b[0] - a[0]) > 180) continue;
      const width = Math.max(1, Math.round(2 * b[3] * (PAINT_H / 180)));
      const product = PRODUCTS[paintProduct];
      const age = simTime - b[2];
      if (paintProduct === 1 && !b[4]) continue; // too coarse for mapping
      if (age >= product.period) continue;
      if (b[2] >= stroke.sentTo) {
        add(PAINT_STEPS + 1, PAINT_BOARD, width, a, b);
        continue;
      }
      // Oldest first, so that newer paint lies on top.
      const step = Math.floor((age / product.period) * PAINT_STEPS);
      add(PAINT_STEPS - step, paintShade(paintProduct, 1 - step / PAINT_STEPS), width, a, b);
    }
  }
  const g = paintG;
  g.globalCompositeOperation = "source-over";
  g.clearRect(0, 0, PAINT_W, PAINT_H);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const entry of [...paths.values()].sort((x, y) => x.order - y.order)) {
    g.lineWidth = entry.width;
    g.strokeStyle = `rgb(${entry.color})`;
    g.stroke(entry.path);
  }
  g.globalCompositeOperation = "destination-in";
  g.drawImage(landMask, 0, 0);
}

function drawPlan() {
  const o = planOrbit();
  const period = periodOf(o.altitude);

  // Latitudes this orbit's camera never reaches.
  const top = maxLatitude(o.altitude, o.inclination);
  if (top < 90) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
    const [, yN] = px(0, top);
    const [, yS] = px(0, -top);
    ctx.fillRect(view.x, view.y, view.w, yN - view.y);
    ctx.fillRect(view.x, yS, view.w, view.y + view.h - yS);
    ctx.fillStyle = PLAN_COLOR;
    ctx.font = "11px system-ui, sans-serif";
    if (yN - view.y > 18) ctx.fillText("Out of this orbit's reach", view.x + 8, yN - 6);
  }

  // Ground within the camera's reach over the next day.
  ctx.strokeStyle = "rgba(201, 160, 255, 0.13)";
  ctx.lineWidth = Math.max(2, ((2 * reachOf(o)) / DEG) * (view.h / 180));
  strokeLine(track(o, 0, DAY, period / 120));

  ctx.strokeStyle = PLAN_COLOR;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  strokeLine(track(o, 0, 2 * period, period / 240));
  ctx.setLineDash([]);
  const [x, y] = px(LAUNCH_LON, 0);
  ctx.fillStyle = PLAN_COLOR;
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 2 * Math.PI);
  ctx.fill();
  ctx.fillText("enters orbit here", x + 8, y - 6);
}

function drawSat(sat: Sat) {
  const isSel = sat === selected;
  const period = periodOf(sat.altitude);
  const [lon, lat] = groundPoint(sat, 0);
  const [x, y] = px(lon, lat);

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 200, 90, 0.25)";
  strokeLine(isSel ? sat.trail : sat.trail.slice(-120));
  ctx.strokeStyle = isSel ? TRACK_COLOR : "rgba(255, 200, 90, 0.35)";
  const ahead = (isSel ? 3 : 0.25) * period;
  strokeLine(track(sat, 0, ahead, period / 240));

  if (isSel) {
    // Parts of the coming track where a station can see the satellite.
    const step = period / 240;
    let run: number[][] = [];
    let before = false;
    ctx.strokeStyle = CONTACT_COLOR;
    ctx.lineWidth = 3;
    for (let t = 0; t <= ahead; t += step) {
      const c = inContact(sat, t);
      if (t > 0 && c !== before) run.push(groundPoint(sat, contactEdge(sat, t - step, t)));
      if (c) run.push(groundPoint(sat, t));
      if (run.length && (!c || t + step > ahead)) {
        strokeLine(run);
        run = [];
      }
      before = c;
    }
  }

  const contact = inContact(sat, 0);
  ctx.lineWidth = 1;
  if (isSel) {
    ctx.strokeStyle = contact ? CONTACT_COLOR : "rgba(120, 190, 255, 0.7)";
    strokeLine(circle(lon, lat, viewAngle(sat.altitude)));
  }
  ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
  strokeLine(circle(lon, lat, reachOf(sat)));

  ctx.setLineDash([4, 4]);
  for (const s of stations) {
    if (angleBetween(lon, lat, s.lon, s.lat) > viewAngle(sat.altitude)) continue;
    if (Math.abs(lon - s.lon) > 180) continue;
    ctx.strokeStyle = s.user === sat ? CONTACT_COLOR : s.user ? "#ff7a6b" : "rgba(95, 224, 138, 0.35)";
    ctx.beginPath();
    ctx.moveTo(...px(s.lon, s.lat));
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  ctx.fillStyle = sat.sensor === "radar" ? RADAR_COLOR : sat.sensor === "scanner" ? SCAN_COLOR : "#fff";
  ctx.beginPath();
  ctx.arc(x, y, isSel ? 4.5 : 3, 0, 2 * Math.PI);
  ctx.fill();
  ctx.font = "11px system-ui, sans-serif";
  ctx.fillText(sat.name, x + 8, y - 6);
  if (simTime - sat.fullAt < 600) {
    ctx.fillStyle = "#ff7a6b";
    ctx.fillText("full", x + 12 + ctx.measureText(sat.name).width, y - 6);
  }
}

function draw() {
  ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(landLayer, 0, 0);
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.rect(view.x, view.y, view.w, view.h);
  ctx.clip();

  // Where it is too dark to take an image: everything outside a circle around the point the
  // sun is over. The circle is drawn as one outline, so its edge is a clean curve.
  {
    const [ra, dec] = sunDirection(0);
    const outline = circle((ra - earthAngle) / DEG, dec / DEG, Math.PI / 2 - MIN_SUN);
    // Follow the outline without jumping at the map's edge.
    const points: number[][] = [];
    for (const [lon, lat] of outline) {
      const before = points.length ? points[points.length - 1][0] : lon;
      points.push([before + wrapLon(lon - before), lat]);
    }
    const first = points[0][0];
    const last = points[points.length - 1][0];
    if (Math.abs(last - first) > 180) {
      // The lit area reaches around a pole: close the outline along the top or bottom edge.
      const pole = dec > 0 ? 90 : -90;
      points.push([last, pole], [first, pole]);
    }
    ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
    ctx.beginPath();
    ctx.rect(view.x, view.y, view.w, view.h);
    for (const shift of [-720, -360, 0, 360, 720]) {
      points.forEach(([lon, lat], k) => {
        const x = view.x + ((lon + shift + 180) / 360) * view.w;
        const y = view.y + ((90 - lat) / 180) * view.h;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
    ctx.fill("evenodd");
  }

  // Land that scanners have imaged.
  if (paint.size > 0 && paintProduct >= 0) {
    // Redrawn at most twice a second, and only when game time has moved on.
    if (performance.now() - lastPaint > 500 && simTime !== paintedAt) {
      renderPaint();
      lastPaint = performance.now();
      paintedAt = simTime;
    }
    ctx.globalAlpha = 0.45;
    ctx.drawImage(paintCanvas, view.x, view.y, view.w, view.h);
    ctx.globalAlpha = 1;
  }

  if (planning) drawPlan();
  for (const sat of sats) drawSat(sat);
  {
    const marker = (o: Orbit) => {
      const [gx, gy] = px(...groundPoint(o, 0));
      ctx.strokeStyle = PLAN_COLOR;
      ctx.fillStyle = PLAN_COLOR;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gx, gy, 5, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.font = "11px system-ui, sans-serif";
      ctx.fillText("after the shift", gx + 9, gy + 4);
    };
    const m = maneuvering;
    if (m && !m.shift && change.mode === "shift" && change.degrees !== 0) {
      // Where the shift being considered would put the satellite, relative to where it is now.
      marker({ ...m, u: m.u + change.degrees * DEG });
    }
    if (m && !m.shift && change.mode === "altitude" && transferCost(m.altitude, change.altitude) >= 0.5) {
      // The ground track and camera reach at the altitude being considered.
      const o = { ...m, altitude: change.altitude };
      const period = periodOf(o.altitude);
      ctx.strokeStyle = PLAN_COLOR;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 5]);
      strokeLine(track(o, 0, 3 * period, period / 240));
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
      strokeLine(circle(...groundPoint(o, 0), reachOf(o)));
    }
    if (selected?.shift) {
      // Where a satellite that is shifting will end up: it closes on this mark until it returns.
      const sh = selected.shift;
      const togo = (meanMotion(selected.altitude) - meanMotion(sh.backTo)) * (sh.until - simTime);
      marker({ ...selected, altitude: sh.backTo, u: selected.u + togo });
    }
  }

  ctx.textAlign = "center";
  ctx.font = "10px system-ui, sans-serif";
  for (const region of REGIONS) {
    const recent = simTime - region.trendAt < 2 * DAY ? region.trend : 0;
    ctx.fillStyle =
      recent > 0 ? "rgba(95, 224, 138, 0.8)" : recent < 0 ? "rgba(255, 122, 107, 0.8)" : "rgba(159, 176, 200, 0.6)";
    ctx.fillText(
      `${region.name} x${region.demand.toFixed(1)}${recent > 0 ? " ▲" : recent < 0 ? " ▼" : ""}`,
      ...px(region.lon, region.lat),
    );
  }
  ctx.textAlign = "start";

  ctx.font = "11px system-ui, sans-serif";
  for (const r of requests) {
    const [rx, ry] = px(r.lon, r.lat);
    const next = fleetForecast.get(r);
    const reachable = next !== undefined && simTime + next.t <= r.deadline;
    const color = r.sat
      ? "#6fb6ff"
      : r.wants === "radar"
        ? (reachable ? RADAR_COLOR : "#4f8494")
        : r.event
          ? (reachable ? EVENT_COLOR : "#a8603f")
          : reachable ? "#ffc85a" : "#b0763a";
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    if (r.event) {
      // The outer ring runs down like a clock as the event's time runs out.
      const left = Math.max(0, (r.deadline - simTime) / (r.deadline - r.issuedAt));
      ctx.arc(rx, ry, 5, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.beginPath();
      ctx.arc(rx, ry, 9.5, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 9.5, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * left);
    } else {
      ctx.moveTo(rx, ry - 5);
      ctx.lineTo(rx + 5, ry);
      ctx.lineTo(rx, ry + 5);
      ctx.lineTo(rx - 5, ry);
      ctx.closePath();
    }
    ctx.stroke();
    if (r.sat) ctx.fill();
    ctx.fillText(r.name, rx + (r.event ? 13 : 9), ry + 4);
  }

  if (ghost) {
    const [gx, gy] = px(ghost.lon, ghost.lat);
    ctx.strokeStyle = GHOST_COLOR;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 7);
    ctx.lineTo(gx + 6, gy + 5);
    ctx.lineTo(gx - 6, gy + 5);
    ctx.closePath();
    ctx.stroke();
  }

  for (const s of stations) {
    const [sx, sy] = px(s.lon, s.lat);
    ctx.fillStyle = s.user ? CONTACT_COLOR : "#8fa3bd";
    ctx.beginPath();
    ctx.moveTo(sx, sy - 7);
    ctx.lineTo(sx + 6, sy + 5);
    ctx.lineTo(sx - 6, sy + 5);
    ctx.closePath();
    ctx.fill();
  }

  if (hovered) {
    const [hx, hy] = px(hovered.lon, hovered.lat);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, 14, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.moveTo(view.x, hy);
    ctx.lineTo(view.x + view.w, hy);
    ctx.moveTo(hx, view.y);
    ctx.lineTo(hx, view.y + view.h);
    ctx.stroke();
  }

  const nowMs = performance.now();
  ctx.font = "bold 14px system-ui, sans-serif";
  ctx.textAlign = "center";
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    const age = (nowMs - e.start) / 1800;
    if (age > 1) {
      effects.splice(i, 1);
      continue;
    }
    const [ex, ey] = px(e.lon, e.lat);
    ctx.globalAlpha = 1 - age;
    ctx.strokeStyle = e.color;
    ctx.fillStyle = e.color;
    ctx.lineWidth = e.text ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(ex, ey, e.text ? 6 + 40 * age : 3 + 7 * age, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.fillText(e.text, ex, ey - 14 - 24 * age);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "start";
  ctx.restore();
}

// ---------- Time ----------

const SPEEDS = [1, 10, 100, 1000, 10000];
let speed = 100;
let paused = false;

const speedsEl = document.querySelector<HTMLElement>("#speeds")!;
const pauseButton = document.createElement("button");
pauseButton.textContent = "Pause";
pauseButton.onclick = () => setPaused(!paused);
speedsEl.append(pauseButton);
const speedButtons = SPEEDS.map((s) => {
  const b = document.createElement("button");
  b.textContent = `${s}x`;
  b.onclick = () => setSpeed(s);
  speedsEl.append(b);
  return b;
});

function setSpeed(s: number) {
  record("speed", { speed: s });
  speed = s;
  paused = false;
  updateSpeedButtons();
}

function setPaused(p: boolean) {
  record("pause", { paused: p });
  paused = p;
  updateSpeedButtons();
}

function updateSpeedButtons() {
  pauseButton.classList.toggle("active", paused);
  speedButtons.forEach((b, i) => b.classList.toggle("active", !paused && SPEEDS[i] === speed));
}

// ---------- Controls ----------

// Writing the same text to an element again would drop the player's text selection.
{
  const text = Object.getOwnPropertyDescriptor(Node.prototype, "textContent")!;
  Object.defineProperty(Node.prototype, "textContent", {
    ...text,
    set(this: Node, value: string) {
      if (text.get!.call(this) !== value) text.set!.call(this, value);
    },
  });
}

const $ = <T extends HTMLElement>(id: string) => document.querySelector<T>(`#${id}`)!;
const altInput = $<HTMLInputElement>("alt");
const incInput = $<HTMLInputElement>("inc");
const moneyEl = $("money");
const planLaunch = $<HTMLButtonElement>("plan-launch");
const launchGo = $<HTMLButtonElement>("launch-go");
const launchCancel = $<HTMLButtonElement>("launch-cancel");
const buyButton = $<HTMLButtonElement>("buy");
const fleetList = $("fleet-list");

// The altitude slider is logarithmic, so low orbits get most of its travel.
const sliderToAlt = (s: number) => ALT_MIN * (ALT_MAX / ALT_MIN) ** (s / 1000);
const altToSlider = (alt: number) => (1000 * Math.log(alt / ALT_MIN)) / Math.log(ALT_MAX / ALT_MIN);
altInput.value = String(altToSlider(plan.altitude));
incInput.value = String(plan.inclination);
altInput.oninput = () => {
  const alt = sliderToAlt(Number(altInput.value));
  plan.altitude = alt < 2000 ? Math.round(alt / 10) * 10 : Math.round(alt / 100) * 100;
  planTweaks++;
  lastForecast = -Infinity;
};
incInput.oninput = () => {
  plan.inclination = Number(incInput.value);
  planTweaks++;
  lastForecast = -Infinity;
};

for (const button of document.querySelectorAll<HTMLButtonElement>("#sensor button")) {
  button.onclick = () => {
    // Each kind of satellite remembers the orbit last chosen for it.
    planSets[plan.sensor] = { altitude: plan.altitude, inclination: plan.inclination };
    plan.sensor = button.dataset.sensor as Sensor;
    Object.assign(plan, planSets[plan.sensor]);
    altInput.value = String(altToSlider(plan.altitude));
    incInput.value = String(plan.inclination);
    planTweaks++;
    lastForecast = -Infinity;
  };
}

// Storage and radio buttons, filled in from the tiers.
for (const [part, tiers] of [["store", STORE_TIERS], ["radio", RADIO_TIERS]] as const) {
  const row = $(`bus-${part}`);
  tiers.forEach((tier, k) => {
    const button = document.createElement("button");
    button.dataset.part = part;
    button.dataset.tier = String(k);
    button.innerHTML = `${"gb" in tier ? `${tier.gb} GB` : `${tier.rate} GB/min`}<br><em>${tier.cost ? `+$${tier.cost}k` : "included"}</em>`;
    button.onclick = () => {
      plan[part] = k;
      planTweaks++;
    };
    row.append(button);
  });
}

function setPlanning(p: boolean) {
  planning = p;
  record(p ? "plan opened" : "plan closed");
  lastForecast = -Infinity;
}

planLaunch.onclick = () => setPlanning(true);
launchCancel.onclick = () => setPlanning(false);

$<HTMLInputElement>("new-alt").oninput = (e) => {
  const alt = sliderToAlt(Number((e.target as HTMLInputElement).value));
  change.altitude = alt < 2000 ? Math.round(alt / 10) * 10 : Math.round(alt / 100) * 100;
};
$<HTMLInputElement>("shift-deg").oninput = (e) => (change.degrees = Number((e.target as HTMLInputElement).value));
$<HTMLInputElement>("shift-days").oninput = (e) => (change.days = Number((e.target as HTMLInputElement).value));
for (const button of document.querySelectorAll<HTMLButtonElement>("#maneuver-tabs button")) {
  button.onclick = () => setChangeMode(button.dataset.mode as "altitude" | "shift");
}
$("alt-go").onclick = changeAltitude;
$("shift-go").onclick = startShift;
$("maneuver-close").onclick = () => (maneuvering = null);
launchGo.onclick = launch;

// The list is redrawn often, so select on press instead of on a full click.
fleetList.addEventListener("pointerdown", (e) => {
  const row = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
  if (!row) return;
  const sat = sats[Number(row.dataset.i)];
  const act = (e.target as HTMLElement).closest<HTMLElement>("[data-act]")?.dataset.act;
  if (act === "maneuver") {
    maneuvering = maneuvering === sat ? null : sat;
    setChangeMode(change.mode);
    return;
  }
  if (act === "deorbit") {
    if (deorbiting === sat) deorbit(sat);
    else deorbiting = sat;
    return;
  }
  deorbiting = null;
  selected = sat === selected ? null : sat;
});

function setPlacing(p: boolean) {
  placing = p;
  if (!p) ghost = null;
  canvas.style.cursor = p ? "crosshair" : "";
}
buyButton.onclick = () => setPlacing(!placing);
canvas.addEventListener("click", (e) => {
  if (!placing) {
    // A click on a satellite selects it; a click on empty map deselects.
    selected =
      sats.find((sat) => {
        const [x, y] = px(...groundPoint(sat, 0));
        return Math.hypot(x - e.clientX, y - e.clientY) <= 10;
      }) ?? null;
    return;
  }
  const lon = ((e.clientX - view.x) / view.w) * 360 - 180;
  const lat = 90 - ((e.clientY - view.y) / view.h) * 180;
  if (!placing || Math.abs(lon) > 180 || Math.abs(lat) > 90 || !isLand(lon, lat)) return;
  money -= stationPrice();
  capex += stationPrice();
  books().stations += stationPrice();
  stations.push(newStation(lon, lat));
  record("station", { lon: Math.round(lon), lat: Math.round(lat), stations: stations.length, moneyAfter: Math.round(money) });
  say("Built a ground station");
  flash(lon, lat, "Station built", CONTACT_COLOR);
  setPlacing(false);
  lastForecast = -Infinity;
});

document.addEventListener("pointermove", (e) => {
  const el = (e.target as HTMLElement).closest<HTMLElement>("[data-lon]");
  hovered = el ? { lon: Number(el.dataset.lon), lat: Number(el.dataset.lat) } : null;
  ghost = null;
  if (placing && e.target === canvas) {
    const lon = ((e.clientX - view.x) / view.w) * 360 - 180;
    const lat = 90 - ((e.clientY - view.y) / view.h) * 180;
    const ok = Math.abs(lon) <= 180 && Math.abs(lat) <= 90 && isLand(lon, lat);
    if (ok) ghost = { lon, lat };
    canvas.style.cursor = ok ? "crosshair" : "not-allowed";
  }
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    setPaused(!paused);
  }
  const n = Number(e.key);
  if (n >= 1 && n <= SPEEDS.length) setSpeed(SPEEDS[n - 1]);
  if (e.key === "Escape") {
    if (placing) setPlacing(false);
    else if (planning && sats.length > 0) setPlanning(false);
    else if (maneuvering) maneuvering = null;
    else selected = null;
  }
});
$("help-button").onclick = () => $("help").classList.add("on");
$("help").onclick = () => $("help").classList.remove("on");

// Keep keyboard shortcuts working after using a slider or button.
document.addEventListener("pointerup", () => (document.activeElement as HTMLElement | null)?.blur());

// ---------- Text ----------

const clockTime = (hours: number) =>
  `${String(Math.floor(hours)).padStart(2, "0")}:${String(Math.floor((hours % 1) * 60)).padStart(2, "0")}`;

/** When an orbit crosses the equator, in local time, and how that moves from day to day. */
function describeCrossing(o: Orbit) {
  const drift = crossingDrift(o);
  const north = crossingTime(o);
  return (
    `${clockTime(north)} and ${clockTime((north + 12) % 24)} local time, ` +
    (Math.abs(drift) < 1 ? "the same every day" : `${Math.round(Math.abs(drift))} min ${drift < 0 ? "earlier" : "later"} each day`)
  );
}

const km = (n: number) => `${Math.round(n).toLocaleString("en-US")} km`;
const dollars = (k: number) =>
  Math.abs(k) >= 1000 ? `$${(k / 1000).toFixed(2)}M` : `$${Math.round(k)}k`;
const percent = (x: number) => `${Math.round(x * 100)}%`;

function formatDuration(seconds: number) {
  if (seconds >= 365 * DAY) return `${(seconds / (365 * DAY)).toFixed(1)} years`;
  if (seconds >= 60 * DAY) return `${Math.floor(seconds / DAY)} days`;
  if (seconds >= DAY) {
    return `${Math.floor(seconds / DAY)} d ${String(Math.floor((seconds % DAY) / 3600)).padStart(2, "0")} h`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

// Tooltips appear at once, next to the pointer, for list rows and for things on the map.
const tipAttr = (html: string) => `data-tip="${html.replace(/"/g, "&quot;")}"`;

function requestTip(r: Request) {
  const next = fleetForecast.get(r);
  const status = r.sat
    ? `Image is on ${r.sat.name}, waiting for a station`
    : !next
      ? "No satellite reaches it in daylight in the next 2 days"
      : simTime + next.t > r.deadline
        ? `${next.sat.name} gets there too late`
        : `${next.sat.name} flies over in ${formatDuration(next.t)}`;
  return `<b>${r.name}</b>, ${r.wants} image<br>${r.event ? `in ${REGIONS[r.region].name}, loses ${percent(r.decay)} of its value per hour` : "one-off request"}<br>
    Price ${dollars(r.payout)}, now worth ${dollars(valueNow(r))}${!r.sat && r.wants === "camera" && !daylit(r.lon, r.lat, 0) ? ", holds its value until morning" : ""}<br>
    Due in ${formatDuration(r.deadline - simTime)}<br>${status}`;
}

function regionTip(region: Region) {
  const i = REGIONS.indexOf(region);
  const recent = simTime - region.trendAt < 2 * DAY ? region.trend : 0;
  return `<b>${region.name}</b><br>
    Demand x${region.demand.toFixed(2)}${recent > 0 ? ", growing" : recent < 0 ? ", shrinking" : ""}<br>
    ${region.delivered} delivered, ${region.missed} missed<br>
    ${requests.filter((r) => r.region === i).length} open requests<br>
    ${PRODUCTS.map((product, k) => `${product.name}: ${percent(coverage(i, k))} covered ${product.every}, pays up to ${dollars(subscriptionWorth(i, k))} per day`).join("<br>")}`;
}

/** What a satellite earned per day over the last ten days, before its running cost. */
function earning(sat: Sat) {
  const today = Math.floor(simTime / DAY);
  let sum = 0;
  for (let d = Math.max(0, today - 9); d <= today; d++) sum += sat.daily.get(d) ?? 0;
  const since = Math.max(sat.launchedAt, Math.max(0, today - 9) * DAY);
  return sum / Math.max((simTime - since) / DAY, 0.5);
}

/** Stretches of a 24-hour bar, as page elements. */
function segments(list: [number, number][], cls: string) {
  return list
    .map(
      ([a, b]) =>
        `<i class="${cls}" style="left:${(a / DAY) * 100}%;width:${Math.max(((b - a) / DAY) * 100, 0.6)}%"></i>`,
    )
    .join("");
}

function satTip(sat: Sat) {
  const age = simTime - sat.launchedAt;
  return `<b>${sat.name}</b> ${km(sat.altitude)}, ${sat.inclination}°${sensorNote(sat.sensor)}<br>
    Crosses the equator at ${describeCrossing(sat)}<br>
    Earns ${dollars(earning(sat))} per day, costs ${dollars(SAT_UPKEEP)} per day to operate<br>
    ${sat.stats.images} ${sat.sensor === "scanner" ? "scenes" : "images"} delivered<br>
    ${formatDuration(lifeOf(sat.altitude) - age)} of life left<br>
    ${Math.round(usedGb(sat))} of ${sat.store} GB on board, sends ${sat.radio} GB per minute`;
}

const pointer = { x: -1, y: -1 };
document.addEventListener("pointermove", (e) => Object.assign(pointer, { x: e.clientX, y: e.clientY }));

function mapTip() {
  const near = (lon: number, lat: number) => {
    const [x, y] = px(lon, lat);
    return Math.hypot(x - pointer.x, y - pointer.y) <= 9;
  };
  for (const sat of sats) if (near(...groundPoint(sat, 0))) return satTip(sat);
  for (const r of requests) if (near(r.lon, r.lat)) return requestTip(r);
  for (const st of stations) {
    if (near(st.lon, st.lat)) {
      const age = Math.max(simTime - st.builtAt, 3600);
      return `<b>Ground station</b><br>${st.user ? `Taking images from ${st.user.name}` : "Idle"}<br>
        Busy ${percent(st.busy / age)} of the time<br>
        Kept other satellites waiting ${formatDuration((st.waited / age) * DAY)} per day<br>
        ${dollars(STATION_UPKEEP)} per day to run`;
    }
  }
  for (const region of REGIONS) {
    const [x, y] = px(region.lon, region.lat);
    if (Math.abs(pointer.x - x) < 70 && Math.abs(pointer.y - y + 4) < 9) return regionTip(region);
  }
  return null;
}

function updateTip() {
  const tip = $("tip");
  const over = document.elementFromPoint(pointer.x, pointer.y);
  const html =
    over === canvas
      ? placing
        ? null
        : mapTip()
      : over === planesCanvas
        ? planeTip()
        : (over?.closest<HTMLElement>("[data-tip]")?.dataset.tip ?? null);
  tip.style.display = html ? "block" : "none";
  if (!html) return;
  setHTML(tip, html);
  tip.style.left = `${Math.min(pointer.x + 14, window.innerWidth - tip.offsetWidth - 8)}px`;
  const below = pointer.y + 18;
  tip.style.top = `${below + tip.offsetHeight > window.innerHeight ? pointer.y - tip.offsetHeight - 10 : below}px`;
}

/** Only touch the page when the text changes, so buttons and rows stay clickable. */
const shown = new Map<HTMLElement, string>();
function setHTML(el: HTMLElement, html: string) {
  if (shown.get(el) === html) return;
  shown.set(el, html);
  el.innerHTML = html;
}

function passSummary(list: [number, number][]) {
  const total = list.reduce((sum, [a, b]) => sum + (b - a), 0);
  return `${list.length} passes, ${formatDuration(total)}`;
}

function describeFlyover(r: Request, t: number | undefined) {
  if (t === undefined) return "no flyover in 2 days";
  if (simTime + t > r.deadline) return "flyover is too late";
  return `flyover in ${formatDuration(t)}`;
}

const SENSOR_ORDER: Sensor[] = ["camera", "radar", "scanner"];

/** The subscriptions a scanner at this altitude is sharp enough for, in words. */
const servedBy = (alt: number) =>
  PRODUCTS.filter((product) => scanResolution(alt) <= product.need).map((product) => product.name.toLowerCase()).join(" and ") || "nobody";

function updateText() {
  // The paint's layer switch and legend sit on the bottom edge of the map.
  const layersEl = $("layers");
  layersEl.style.display = paint.size > 0 ? "" : "none";
  layersEl.style.left = `${view.x + 8}px`;
  layersEl.style.top = `${view.y + view.h - 30}px`;
  for (const button of layersEl.querySelectorAll<HTMLButtonElement>("button")) {
    button.classList.toggle("active", Number(button.dataset.product) === paintProduct);
  }
  setHTML(
    $("layers-legend"),
    paintProduct < 0
      ? ""
      : `<i style="background:rgb(${PAINT_BOARD})"></i>on board
     <i style="background:linear-gradient(90deg, rgb(${PAINT_COLORS[paintProduct]}), rgb(${paintShade(paintProduct, 0.15)}))"></i>delivered, fading over a ${paintProduct === 0 ? "day" : "week"}
     ${paintProduct === 1 ? "(scanners at 300 km or lower only)" : ""}`,
  );

  const days = Math.floor(simTime / DAY);
  const rest = new Date((simTime % DAY) * 1000).toISOString().slice(11, 19);
  $("clock").textContent = `Day ${days + 1}, ${rest}`;
  moneyEl.textContent = dollars(money);
  const played = Math.floor(playedMs() / 60000);
  $("timer").textContent = `${Math.floor(played / 60)}:${String(played % 60).padStart(2, "0")}`;

  // Requests
  setHTML(
    $("request-list"),
    [...requests]
      .sort((a, b) => a.deadline - b.deadline)
      .map((r) => {
        const next = fleetForecast.get(r);
        const ok = next !== undefined && simTime + next.t <= r.deadline;
        const status = r.sat
          ? `on ${r.sat.name}`
          : !next
            ? "no flyover"
            : !ok
              ? "too late"
              : `${next.sat.name} in ${formatDuration(next.t)}`;
        const planNext = planForecast.get(r);
        const planNote =
          planning && !r.sat
            ? `<em class="plan">plan ${planNext === undefined ? "none" : formatDuration(planNext)}</em>`
            : "";
        return `<li ${tipAttr(requestTip(r))} data-lon="${r.lon}" data-lat="${r.lat}" class="${r.sat ? "taken" : ok ? "" : "miss"} ${r.event ? "event" : ""} ${r.wants}">
          <span><b>${r.name}${r.event ? " ◎" : ""}</b><em>${r.wants === "radar" ? "radar, " : ""}${status}</em>${planNote}<b>${dollars(valueNow(r))}</b></span></li>`;
      })
      .join(""),
  );
  setHTML(
    $("messages"),
    messages.length === 0
      ? `<li class="info"><em></em>Nothing yet</li>`
      : messages
          .map((m) => {
            const clock = new Date((m.t % DAY) * 1000).toISOString().slice(11, 16);
            return `<li class="${m.kind}"><em>Day ${Math.floor(m.t / DAY) + 1}, ${clock}</em>${m.text}</li>`;
          })
          .join(""),
  );

  // Satellites
  setHTML(
    fleetList,
    sats.length === 0
      ? `<li class="empty">Nothing in orbit. Choose an orbit and launch.</li>`
      : sats
          .map((sat, i) => ({ sat, i }))
          .sort((a, b) =>
            a.sat.sensor === b.sat.sensor
              ? lifeLeft(a.sat) - lifeLeft(b.sat)
              : SENSOR_ORDER.indexOf(a.sat.sensor) - SENSOR_ORDER.indexOf(b.sat.sensor),
          )
          .map(({ sat, i }, k, all) => {
            const left = lifeLeft(sat);
            const mixed = all[0].sat.sensor !== all[all.length - 1].sat.sensor;
            const heading =
              mixed && (k === 0 || all[k - 1].sat.sensor !== sat.sensor)
                ? `<li class="group">${{ camera: "Cameras", radar: "Radar", scanner: "Scanners" }[sat.sensor]}</li>`
                : "";
            const lifeNote =
              left < 60 * DAY ? `, <i class="${left < 15 * DAY ? "low" : ""}">${formatDuration(left)} left</i>` : "";
            const st = sat.stats;
            const scans = sat.sensor === "scanner";
            const stored = scans ? sat.buffer.length : requests.filter((r) => r.sat === sat).length;
            const net = earning(sat) - SAT_UPKEEP;
            const used = usedGb(sat);
            const full = simTime - sat.fullAt < 600 || used + (scans ? sceneGb(sat.altitude) : IMAGE_GB) > sat.store;
            const unit = scans ? "scenes" : "images";
            const facts: [string, string][] = [
              ["Crosses equator", describeCrossing(sat)],
              ["Life left", formatDuration(left)],
              ["On board", `<i class="${full ? "low" : ""}">${Math.round(used)} of ${sat.store} GB${full ? ", full" : ""}</i> (${stored} ${unit})`],
              ["Radio", `${sat.radio} GB per minute of contact`],
              ...((sat.skipped ? [["Skipped", `<i class="low">${sat.skipped} ${unit} for lack of room</i>`]] : []) as [string, string][]),
              ["Delivered", st.images === 0 ? "nothing yet" : `${st.images} ${unit}, ${dollars(st.earned)}`],
              ...((st.images === 0
                ? []
                : scans
                  ? [["Paid", `${percent(st.earned / st.list)} of full value`]]
                  : [["Paid", `${percent(st.earned / st.list)} of price<br>sharpness ${percent(st.sharp / st.images)} x angle ${percent(st.angle / st.images)} x speed ${percent(st.fresh / st.images)}`]]) as [string, string][]),
              ["Earns", `${dollars(earning(sat))}/day, less ${dollars(SAT_UPKEEP)}/day to operate`],
              ["Launch cost", `${dollars(sat.cost)}, ${st.earned >= sat.cost ? "paid back" : `${dollars(sat.cost - st.earned)} to pay back`}`],
              ["Propellant", `${Math.round(sat.fuel)} of ${TANK} m/s${sat.shift ? `<br>shifting, ${formatDuration(sat.shift.until - simTime)} to go` : ""}`],
            ];
            const detail =
              sat !== selected
                ? ""
                : `<table class="facts">${facts.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>
                  ${fuelBar(sat)}
                  <button data-act="maneuver" ${tipAttr("Change this satellite's altitude, or shift it along its orbit. Both use propellant. The orbit's plane cannot be changed.")}>Change orbit</button>
                  <button data-act="deorbit" ${tipAttr("Bring the satellite down now. It stops earning and stops costing money to operate.")}>${deorbiting === sat ? "Press again to deorbit" : "Deorbit"}</button>`;
            return `${heading}<li data-i="${i}" class="${sat === selected ? "sel" : ""}">
              <span><b>${sat.name}</b><em>${km(sat.altitude)}, ${sat.inclination}°${lifeNote}</em><b class="${net >= 0 ? "" : "bad"}" ${tipAttr("Earnings per day over the last 10 days, less the cost of operating the satellite.")}>${signed(net)}/day</b></span>
              <div class="bar" ${tipAttr("Passes over your ground stations in the next 24 hours, on the same scale as the orbit planes above.")}>${segments(sat.bar.now, "")}${segments(sat.bar.added, "add")}</div>
              <div class="bar store ${full ? "full" : ""}" ${tipAttr("Data on board, of what the satellite can hold. When it is full the satellite stops imaging until a ground station has taken some down.")}><i style="left:0;width:${Math.min(100, (used / sat.store) * 100)}%"></i></div>
              ${detail}
            </li>`;
          })
          .join(""),
  );

  $("retired-box").style.display = retired.length ? "" : "none";
  setHTML(
    $("retired"),
    `<tr><td>Satellite</td><td>Lived</td><td>Earned</td><td>Per day</td><td>Net</td><td>Of list</td></tr>` +
      retired
        .map((r) => {
          const net = r.stats.earned - r.cost;
          return `<tr><td>${r.name}<br>${km(r.altitude)}, ${r.inclination}°${sensorNote(r.sensor)}</td>
            <td>${Math.round(r.lived / DAY)} d</td>
            <td>${dollars(r.stats.earned)}</td>
            <td>${dollars(r.stats.earned / (r.lived / DAY))}</td>
            <td class="${net >= 0 ? "good" : "bad"}">${net >= 0 ? "+" : "-"}${dollars(Math.abs(net))}</td>
            <td>${r.stats.list ? percent(r.stats.earned / r.stats.list) : "none"}</td></tr>`;
        })
        .reverse()
        .join(""),
  );

  // Orbit change
  if (maneuvering && maneuvering !== selected) maneuvering = null;
  $("maneuver").style.display = maneuvering ? "" : "none";
  if (maneuvering) {
    const sat = maneuvering;
    const home = sat.shift ? sat.shift.backTo : sat.altitude;
    const busy = sat.shift !== null;
    const altCost = transferCost(sat.altitude, change.altitude);
    const same = altCost < 0.5;
    const shift = shiftPlan(sat.altitude, change.degrees, change.days);
    $("maneuver-title").textContent = `${sat.name}: ${Math.round(sat.fuel)} of ${TANK} m/s of propellant left`;
    setHTML($("maneuver-fuel"), fuelBar(sat));
    for (const button of document.querySelectorAll<HTMLButtonElement>("#maneuver-tabs button")) {
      button.classList.toggle("active", button.dataset.mode === change.mode);
    }
    $("tab-altitude").style.display = change.mode === "altitude" ? "" : "none";
    $("tab-shift").style.display = change.mode === "shift" ? "" : "none";
    $("new-alt-value").textContent = km(change.altitude);
    $("shift-deg-value").textContent =
      change.degrees === 0 ? "none" : `${Math.abs(change.degrees)}° ${change.degrees > 0 ? "ahead" : "back"}`;
    $("shift-days-value").textContent = `${change.days} days`;
    setHTML(
      $("alt-info"),
      [
        ...(sat.sensor === "scanner"
          ? [
              ["Resolution", `${scanResolution(home).toFixed(1)} m to ${scanResolution(change.altitude).toFixed(1)} m`],
              ["Scene size", `${sceneGb(home).toFixed(1)} GB to ${sceneGb(change.altitude).toFixed(1)} GB`],
              ["Sells to", `${servedBy(home)} to ${servedBy(change.altitude)}`],
              ["Strip imaged", `${km(2 * swathAngle(home) * RE)} to ${km(2 * swathAngle(change.altitude) * RE)} wide`],
            ]
          : [
              ["Sharpness", `${percent(sharpness(home))} to ${percent(sharpness(change.altitude))}`],
              ["Camera reach", `${km(reachAngle(home) * RE)} to ${km(reachAngle(change.altitude) * RE)}`],
            ]),
        ["Lifetime", `${formatDuration(lifeOf(home))} to ${formatDuration(lifeOf(change.altitude))}`],
      ]
        .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
        .join(""),
    );
    const altGo = $<HTMLButtonElement>("alt-go");
    altGo.disabled = busy || same || altCost > sat.fuel;
    altGo.textContent = busy
      ? "Busy shifting along its orbit"
      : same
        ? "Move the slider to choose an altitude"
        : `Change altitude (${Math.round(altCost)} m/s${altCost > sat.fuel ? ", not enough" : ""})`;
    const shiftGo = $<HTMLButtonElement>("shift-go");
    const tooLow = shift.via < ALT_MIN - 50;
    shiftGo.disabled = busy || change.degrees === 0 || shift.cost > sat.fuel || tooLow;
    shiftGo.textContent = busy
      ? "Busy shifting along its orbit"
      : change.degrees === 0
        ? "Move the slider to choose a shift"
        : tooLow
          ? "Too fast: it would have to fly too low"
          : `Shift (${Math.round(shift.cost)} m/s${shift.cost > sat.fuel ? ", not enough" : ""}), flying at ${km(shift.via)} meanwhile`;
  }

  // Launch plan
  $("launch").style.display = planning ? "" : "none";
  planLaunch.style.display = planning ? "none" : "";
  launchCancel.style.display = sats.length > 0 ? "" : "none";
  if (planning) {
    const { altitude: alt, inclination: inc } = plan;
    const cost = launchCost(alt, inc, plan.sensor) + busCost();
    const top = maxLatitude(alt, inc);
    const cities = CITIES.filter(([, lat]) => Math.abs(lat) <= top).length;
    const open = requests.filter((r) => !r.sat && r.wants === plan.sensor);
    const reached = open.filter((r) => {
      const t = planForecast.get(r);
      return t !== undefined && simTime + t <= r.deadline;
    }).length;
    const life = lifeOf(alt);
    for (const button of document.querySelectorAll<HTMLButtonElement>("#sensor button")) {
      button.classList.toggle("active", button.dataset.sensor === plan.sensor);
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>("#bus button")) {
      const tier = Number(button.dataset.tier);
      const part = button.dataset.part as "store" | "radio";
      button.classList.toggle("active", plan[part] === tier);
      const spec = part === "store" ? STORE_TIERS[tier] : RADIO_TIERS[tier];
      let html = `${"gb" in spec ? `${spec.gb} GB` : `${spec.rate} GB/min`}<br><em>${spec.cost ? `+${dollars(spec.cost)}` : "included"}</em>`;
      if (plan.sensor === "scanner") {
        forecastData();
        const share = part === "store"
          ? dataKept(STORE_TIERS[tier].gb, RADIO_TIERS[plan.radio].rate)
          : dataKept(STORE_TIERS[plan.store].gb, RADIO_TIERS[tier].rate);
        html += `<br><b class="${share > 0.9 ? "good" : share < 0.5 ? "bad" : ""}">keeps ${percent(share)}</b>`;
      }
      setHTML(button, html);
    }
    const keptNow = plan.sensor === "scanner" ? dataKept(STORE_TIERS[plan.store].gb, RADIO_TIERS[plan.radio].rate) : 1;
    $("alt-value").textContent = km(alt);
    $("inc-value").textContent = `${inc}°`;
    const rows: [string, string][] = [
      ["Launch cost", dollars(cost)],
      ["Lifetime", `${formatDuration(life)}${life >= HARDWARE_LIFE * DAY ? " (hardware limit)" : " (drag)"}`],
      ...((plan.sensor === "scanner"
        ? [
            ["Sensor", "scanner, images all land under it in daylight for subscriptions"],
            ["Resolution", `${scanResolution(alt).toFixed(1)} m: ${PRODUCTS.filter((product) => scanResolution(alt) <= product.need).map((product) => `${product.name.toLowerCase()} (${product.need} m)`).join(" and ") || "too coarse for any subscription"}`],
            ["Strip imaged", `${km(2 * swathAngle(alt) * RE)} wide`],
            ["Scene size", `${sceneGb(alt).toFixed(1)} GB: ${Math.floor(STORE_TIERS[plan.store].gb / sceneGb(alt))} fit on board, ${(RADIO_TIERS[plan.radio].rate / sceneGb(alt)).toFixed(1)} sent per minute of contact`],
            ["Data per day", `${Math.round(planData.total).toLocaleString("en-US")} GB of land in daylight passes under it. With this storage, this radio and today's stations, ${percent(keptNow)} of it reaches the ground${keptNow < 0.995 ? ` and the rest is skipped. ${dataKept(1e9, RADIO_TIERS[plan.radio].rate) - keptNow > dataKept(STORE_TIERS[plan.store].gb, 1e9) - keptNow ? "Storage" : "The radio"} holds it back most` : ""}`],
          ]
        : [
            ["Sensor", plan.sensor === "radar" ? "radar, takes radar requests day and night" : "camera, takes camera requests in daylight"],
            ["Image sharpness", `${percent(sharpness(alt))} of list price`],
            ["Camera reach", `${km(reachAngle(alt) * RE)} each side, edge pays ${percent(EDGE_PAY)}`],
          ]) as [string, string][]),
      ["Latitudes reached", `up to ${Math.round(top)}°, ${cities} of ${CITIES.length} cities`],
      ["Current requests", `${reached} of ${open.length} reached in time`],
      ["Station contact", `${passSummary(planPasses)} per day`],
      ...((plan.sensor === "scanner" ? [] : [["Image size", `${IMAGE_GB} GB: ${Math.floor(STORE_TIERS[plan.store].gb / IMAGE_GB)} fit on board, ${formatDuration((IMAGE_GB * 60) / RADIO_TIERS[plan.radio].rate)} of contact each`]]) as [string, string][]),
      ["Running cost", `${dollars(SAT_UPKEEP)} per day`],
      ["Propellant", `${TANK} m/s, for later changes of altitude or position`],
      ["Orbit period", formatDuration(periodOf(alt))],
      ["Crosses the equator", `${describeCrossing(planOrbit())}, if launched now`],
    ];
    setHTML($("plan-info"), rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join(""));
    launchGo.disabled = money < cost;
    launchGo.textContent =
      money < cost ? `Launch (${dollars(cost)}, not enough money)` : `Launch (${dollars(cost)})`;
  }

  // Ground stations, for the selected satellite
  const now = passes.length > 0 && passes[0][0] === 0;
  const next = passes.find(([start]) => start > 0);
  const contactEl = $("contact");
  contactEl.className = now ? "on" : "";
  contactEl.style.display = selected ? "" : "none";
  contactEl.textContent = !selected
    ? ""
    : now
      ? `${selected.name} in contact, ${formatDuration(passes[0][1])} left`
      : next
        ? `${selected.name}: next pass in ${formatDuration(next[0])}`
        : `${selected.name}: no contact in the next 24 hours`;
  const total = (key: "now" | "added") =>
    bars.reduce((sum, bar) => sum + bar[key].reduce((x, [a, b]) => x + b - a, 0), 0);
  $("pass-summary").textContent =
    sats.length === 0
      ? ""
      : `Contact per day: ${formatDuration(total("now"))}` +
        (ghost ? `, +${formatDuration(total("added"))} with a station here` : "");
  if (placing && money < stationPrice()) setPlacing(false);
  buyButton.disabled = money < stationPrice();
  buyButton.textContent = placing
    ? "Click on land to place it (Esc cancels)"
    : `Build a ground station (${dollars(stationPrice())})`;
  buyButton.classList.toggle("active", placing);

  const broke = sats.length === 0 && money < launchCost(ALT_MIN, 0);
  if (broke && !$("gameover").classList.contains("on")) {
    record("game over");
    localStorage.removeItem(SAVE_KEY);
  }
  $("gameover").classList.toggle("on", broke);
}

// ---------- Money chart ----------

const chart = $<HTMLCanvasElement>("chart");
const cg = chart.getContext("2d")!;
const CW = 230;
const CH = 112;
{
  const dpr = window.devicePixelRatio || 1;
  chart.width = CW * dpr;
  chart.height = CH * dpr;
  chart.style.width = `${CW}px`;
  chart.style.height = `${CH}px`;
  cg.scale(dpr, dpr);
}

/** Thousands of dollars per day earned over the last five days, less upkeep. */
function baseRate() {
  const past = [...history].reverse().find((h) => simTime - h.t >= 5 * DAY) ?? history[0];
  const span = simTime - past.t;
  if (span <= 0) return 0;
  return ((money + capex - (past.money + past.capex)) / span) * DAY;
}

/** The share of list price the fleet has been paid on average. */
function paidShare() {
  let earned = 0;
  let list = 0;
  for (const s of [...sats, ...retired]) {
    earned += s.stats.earned;
    list += s.stats.list;
  }
  return list ? earned / list : 0.6;
}

/**
 * Money over the next ten days if nothing changes.
 * `cost` is spent now and `upkeep` is added per day, to preview a purchase. Only the known
 * costs are shown; what the purchase would earn is not guessed.
 */
function projection(cost = 0, upkeep = 0) {
  const t1 = simTime + 10 * DAY;
  const events: { t: number; add: number; drop: number }[] = [];
  // One-off income is split evenly between satellites, and stops for each as it wears out.
  let rate = baseRate();
  const perSat = sats.length
    ? Math.max(0, rate + stations.length * STATION_UPKEEP + sats.length * SAT_UPKEEP) / sats.length - SAT_UPKEEP
    : 0;
  for (const s of sats) events.push({ t: s.launchedAt + lifeOf(s.altitude), add: 0, drop: perSat });
  events.sort((a, b) => a.t - b.t);
  rate -= upkeep;

  const points = [[simTime, money], [simTime, money - cost]];
  let t = simTime;
  let m = money - cost;
  for (const e of events) {
    if (e.t > t1) break;
    m += (rate * (e.t - t)) / DAY;
    points.push([e.t, m]);
    if (e.add) points.push([e.t, (m += e.add)]);
    rate -= e.drop;
    t = e.t;
  }
  points.push([t1, m + (rate * (t1 - t)) / DAY]);
  return points;
}

function drawChart() {
  const t0 = Math.max(START, simTime - 30 * DAY);
  const t1 = simTime + 10 * DAY;
  const past = history.filter((h) => h.t >= t0).map((h) => [h.t, h.money]);
  past.push([simTime, money]);
  const future = projection();
  // In white: the launch or station being planned.
  const withOffer = placing
    ? projection(stationPrice(), STATION_UPKEEP)
    : planning
      ? projection(launchCost(plan.altitude, plan.inclination, plan.sensor) + busCost(), SAT_UPKEEP)
      : null;

  const values = [...past, ...future, ...(withOffer ?? [])].map((p) => p[1]);
  const lo = Math.min(0, ...values);
  const hi = Math.max(100, ...values);
  const x = (time: number) => ((time - t0) / (t1 - t0)) * CW;
  const y = (v: number) => CH - 14 - ((v - lo) / (hi - lo)) * (CH - 28);
  const line = (points: number[][]) => {
    cg.beginPath();
    points.forEach(([pt, pv], i) => (i ? cg.lineTo(x(pt), y(pv)) : cg.moveTo(x(pt), y(pv))));
    cg.stroke();
  };

  cg.clearRect(0, 0, CW, CH);
  cg.lineWidth = 1;
  cg.strokeStyle = "#2a3547";
  line([[t0, 0], [t1, 0]]);
  line([[simTime, lo], [simTime, hi]]);
  cg.strokeStyle = "#ff7a6b";
  for (const sat of sats) {
    const end = sat.launchedAt + lifeOf(sat.altitude);
    if (end > t1) continue;
    cg.beginPath();
    cg.moveTo(x(end), CH - 14);
    cg.lineTo(x(end), CH - 4);
    cg.stroke();
  }
  cg.lineWidth = 1.5;
  cg.strokeStyle = "#5fe08a";
  line(past);
  cg.setLineDash([4, 4]);
  line(future);
  if (withOffer) {
    cg.strokeStyle = "#fff";
    line(withOffer);
  }
  cg.setLineDash([]);

  const end = (withOffer ?? future).at(-1)![1];
  cg.font = "10px system-ui, sans-serif";
  cg.fillStyle = "#8a99ad";
  cg.fillText(dollars(hi), 2, 10);
  cg.fillText(`day ${Math.floor(t0 / DAY) + 1}`, 2, CH - 2);
  cg.textAlign = "right";
  cg.fillText(`day ${Math.floor(t1 / DAY) + 1}`, CW - 2, CH - 2);
  cg.fillStyle = withOffer ? "#fff" : "#8a99ad";
  cg.fillText(dollars(end), CW - 2, 10);
  cg.textAlign = "center";
  cg.fillStyle = "#8a99ad";
  cg.fillText("now", x(simTime), CH - 2);
  cg.textAlign = "start";

  const r = baseRate();
  $("chart-caption").textContent =
    placing
      ? "White: after building this station"
      : planning
        ? "White: after this launch"
        : `${r >= 0 ? "+" : "-"}${dollars(Math.abs(r))}/d lately`;
}

// ---------- Company figures ----------

const RECENT_DAYS = 10;
const signed = (k: number) =>
  Math.abs(k) < 0.5 ? "$0k" : `${k >= 0 ? "+" : "-"}${dollars(Math.abs(k))}`;

/** Sums of the books over the last ten days (as a rate per day) and over the whole game. */
function figures() {
  const today = Math.floor(simTime / DAY);
  const first = Math.max(0, today - RECENT_DAYS + 1);
  const span = Math.max(simTime - Math.max(first * DAY, START), 3600) / DAY;
  const zero = (): Books => ({ income: 0, scans: 0, penalties: 0, upkeep: 0, operations: 0, wear: 0, launches: 0, stations: 0 });
  const recent = zero();
  const all = zero();
  ledger.forEach((day, d) => {
    for (const key of Object.keys(day) as (keyof Books)[]) {
      all[key] += day[key];
      if (d >= first) recent[key] += day[key] / span;
    }
  });
  return { recent, all };
}
const operating = (b: Books) => b.income + b.scans - b.penalties - b.upkeep - b.operations;
const profit = (b: Books) => operating(b) - b.wear;

/** A small line chart of one value per day; days without a value are skipped. */
function sparkline(values: (number | null)[], withZero = false) {
  const W = 56;
  const H = 13;
  const known = values.filter((v): v is number => v !== null);
  if (known.length < 2) return `<svg width="${W}" height="${H}"></svg>`;
  const lo = Math.min(...known, ...(withZero ? [0] : []));
  const hi = Math.max(...known, ...(withZero ? [0] : []));
  const y = (v: number) => (hi === lo ? H / 2 : H - 1.5 - ((v - lo) / (hi - lo)) * (H - 3));
  const points = values
    .map((v, k) => (v === null ? null : `${((k / (values.length - 1)) * (W - 2) + 1).toFixed(1)},${y(v).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
  const zero = withZero && lo < 0 ? `<line x1="0" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="#3a4a63"/>` : "";
  return `<svg width="${W}" height="${H}">${zero}<polyline points="${points}" fill="none" stroke="#9fb0c8" stroke-width="1.2"/></svg>`;
}

// The small charts cover the last 30 complete days. Each point sums the 5 days up to it,
// because single days mostly show the luck of where requests happened to come up.
const TREND_DAYS = 30;
const TREND_SMOOTH = 5;

/** For each point of a small chart, the complete days it covers, as day numbers. */
function trendWindows() {
  const today = Math.floor(simTime / DAY);
  const start = Math.ceil(START / DAY);
  const first = Math.max(start, today - TREND_DAYS);
  return Array.from({ length: Math.max(0, today - first) }, (_, k) => {
    const d = first + k;
    return Array.from({ length: Math.min(TREND_SMOOTH, d - start + 1) }, (_, j) => d - j);
  });
}

/** From red for the worst region to green for the best. */
const scaleColor = (t: number) => `hsl(${Math.round(5 + 130 * t)}, 70%, 68%)`;

function updateCompany() {
  const { recent, all } = figures();
  const days = Math.max(simTime - START, 3600) / DAY;
  const daily = { ...all };
  for (const key of Object.keys(daily) as (keyof Books)[]) daily[key] /= days;
  const windows = trendWindows();
  const trendNote = `The small charts cover the last ${TREND_DAYS} days, each point averaged over ${TREND_SMOOTH} days.`;

  const moneyTip = (heads: string[], cols: Books[]) => {
    const row = (label: string, pick: (b: Books) => number, cls = "") =>
      `<tr class="${cls}"><td>${label}</td>${cols.map((b) => `<td>${signed(pick(b))}</td>`).join("")}
        <td>${sparkline(windows.map((w) => w.reduce((sum, d) => sum + (ledger[d] ? pick(ledger[d]) : 0), 0) / w.length), true)}</td></tr>`;
    return (
      `<table class="grid"><tr><td></td>${heads.map((h) => `<td>${h}</td>`).join("")}<td></td></tr>` +
      row("Image income", (b) => b.income) +
      row("Subscriptions", (b) => b.scans) +
      row("Running the ground stations", (b) => -b.upkeep) +
      row("Operating the satellites", (b) => -b.operations) +
      row("Operating profit", operating, "sum") +
      row("Satellite wear", (b) => -b.wear) +
      row("Profit", profit, "sum") +
      row("Spent on launches", (b) => -b.launches, "aside") +
      row("Spent on building stations", (b) => -b.stations, "aside") +
      `</table>Satellite wear is each launch's cost spread over the satellite's lifetime.
       Building stations is not counted in profit. ${trendNote}`
    );
  };

  const sum = noSums();
  for (const r of REGIONS) for (const k of Object.keys(sum) as (keyof Sums)[]) sum[k] += r[k];
  /** A table by region of one measure. `better` is +1 if a high value is good, -1 if a low one is. */
  const regionTip = (
    head: string,
    measure: (r: Sums) => number | null,
    show: (v: number) => string,
    better: 1 | -1,
    note: string,
    withMissed = false,
  ) => {
    // Regions with at least three deliveries are colored against each other.
    const judged = REGIONS.filter((r) => r.delivered >= 3).map((r) => measure(r)!);
    const lo = Math.min(...judged);
    const hi = Math.max(...judged);
    const line = (name: string, r: Sums, trend: (number | null)[], cls = "") => {
      const v = measure(r);
      const color =
        cls || v === null || r.delivered < 3 || judged.length < 2 || hi === lo
          ? ""
          : `style="color:${scaleColor(better > 0 ? (v - lo) / (hi - lo) : (hi - v) / (hi - lo))}"`;
      return `<tr class="${cls}"><td>${name}</td><td>${r.delivered}</td>${withMissed ? `<td>${r.missed}</td>` : ""}
        <td ${color}>${v === null ? "" : show(v)}</td><td>${sparkline(trend)}</td></tr>`;
    };
    const total = (day: Sums[]) => {
      const t = noSums();
      for (const r of day) for (const k of Object.keys(t) as (keyof Sums)[]) t[k] += r[k];
      return t;
    };
    // Each point measures all deliveries of its days together, so busy days count for more.
    const trendOf = (pick: (day: Sums[]) => Sums) =>
      windows.map((w) => {
        const t = total(w.filter((d) => regionLedger[d]).map((d) => pick(regionLedger[d])));
        return t.delivered >= 3 ? measure(t) : null;
      });
    return (
      `<table class="grid"><tr><td>Region</td><td>Delivered</td>${withMissed ? "<td>Missed</td>" : ""}<td>${head}</td><td></td></tr>` +
      REGIONS.map((r, k) => line(r.name, r, trendOf((day) => day[k]))).join("") +
      line("All regions", sum, trendOf(total), "sum") +
      `</table>${note} Colors compare regions with at least 3 deliveries. ${trendNote}`
    );
  };
  const per = (total: number, n: number) => (n ? total / n : null);
  const avg = (total: number, n: number) => (n ? formatDuration(total / n) : "");

  const st = { images: 0, sharp: 0, angle: 0, fresh: 0 };
  for (const x of [...sats, ...retired]) {
    for (const k of Object.keys(st) as (keyof typeof st)[]) st[k] += x.stats[k];
  }
  const factors = st.images
    ? `Sharpness ${percent(st.sharp / st.images)} x angle ${percent(st.angle / st.images)} x speed ${percent(st.fresh / st.images)}, on average.`
    : "";

  const stat = (label: string, value: string, tip: string, cls = "") =>
    `<span ${tipAttr(tip)}>${label} <b class="${cls}">${value}</b></span>`;
  const p10 = profit(recent);
  const pAll = profit(daily);
  setHTML(
    $("stats"),
    stat("Profit 10 d", `${signed(p10)}/d`, moneyTip(["Per day, last 10 days"], [recent]), p10 >= 0 ? "good" : "bad") +
      stat("all", `${signed(pAll)}/d`, moneyTip(["Per day", "Total"], [daily, all]), pAll >= 0 ? "good" : "bad") +
      stat(
        "Wait",
        avg(sum.wait, sum.delivered) || "none",
        regionTip("Request to image", (r) => per(r.wait, r.delivered), formatDuration, -1,
          "How long a delivered request waited for a satellite to fly over."),
      ) +
      stat(
        "Downlink",
        avg(sum.board, sum.delivered) || "none",
        regionTip("Image to delivery", (r) => per(r.board, r.delivered), formatDuration, -1,
          "How long an image waited on board for a ground station."),
      ) +
      stat(
        "Paid",
        sum.list ? percent(sum.earned / sum.list) : "none",
        regionTip("Paid, of price", (r) => per(r.earned, r.list), percent, 1, factors, true),
      ) +
      PRODUCTS.map((product, k) =>
        stat(
          `<u data-product="${k}">${product.name === "Monitoring" ? "Monitor" : "Map"}</u>`,
          percent(coverage(null, k)),
          `<table class="grid"><tr><td>Region</td><td>Covered ${product.every}</td><td>Pays up to</td></tr>` +
            REGIONS.map((r, i) => `<tr><td>${r.name}</td><td>${percent(coverage(i, k))}</td><td>${dollars(subscriptionWorth(i, k))}/d</td></tr>`).join("") +
            `<tr class="sum"><td>All regions</td><td>${percent(coverage(null, k))}</td><td>${dollars(subscriptionWorth(null, k))}/d</td></tr></table>
            ${product.name} subscribers want all of a region's land imaged ${product.every} at ${product.need} m or better, by scanner satellites.
            A scene pays in full if this product's last scene of the place is ${product.period === DAY ? "a day" : "a week"} old or more, less if newer, and less the longer it waited on board.
            Click to show this subscription's paint on the map.`,
        ),
      ).join(""),
  );
}

// ---------- Orbit planes diagram ----------
// Each satellite is a dot: across, how long until the launch site passes under its orbit's
// plane (a launch at that moment joins the plane); up, its inclination.

const planesCanvas = $<HTMLCanvasElement>("planes");
const pg = planesCanvas.getContext("2d")!;
const PW = 285;
const PH = 96;
{
  const dpr = window.devicePixelRatio || 1;
  planesCanvas.width = PW * dpr;
  planesCanvas.height = PH * dpr;
  planesCanvas.style.width = `${PW}px`;
  planesCanvas.style.height = `${PH}px`;
  pg.scale(dpr, dpr);
}
let planeDots: { x: number; y: number; sat: Sat }[] = [];

/** How far east of the launch site this orbit's ascending node is, as a share of a full turn. */
function planeAhead(o: Orbit) {
  const d = (o.node - (LAUNCH_LON * DEG + earthAngle)) / (2 * Math.PI);
  return d - Math.floor(d);
}

/** Seconds until the launch site is under this orbit's plane. */
const planeWait = (o: Orbit) =>
  (planeAhead(o) * 2 * Math.PI) / (EARTH_RATE - nodeRate(o.altitude, o.inclination));

function drawPlanes() {
  const incs = sats.map((sat) => sat.inclination);
  if (planning) incs.push(plan.inclination);
  if (incs.length === 0) incs.push(45);
  const lo = Math.max(0, Math.floor((Math.min(...incs) - 8) / 10) * 10);
  const hi = Math.min(180, Math.ceil((Math.max(...incs) + 8) / 10) * 10);
  const x = (share: number) => 9 + share * (PW - 18); // lines up with the pass bars below
  const y = (inc: number) => PH - 18 - ((inc - lo) / (hi - lo)) * (PH - 34);

  pg.clearRect(0, 0, PW, PH);
  pg.font = "10px system-ui, sans-serif";
  pg.lineWidth = 1;
  pg.strokeStyle = "#1c2433";
  pg.fillStyle = "#8a99ad";
  pg.textAlign = "center";
  for (let h = 0; h <= 24; h += 6) {
    pg.beginPath();
    pg.moveTo(x(h / 24), y(hi) - 6);
    pg.lineTo(x(h / 24), y(lo) + 6);
    pg.stroke();
    pg.textAlign = h === 0 ? "left" : h === 24 ? "right" : "center";
    pg.fillText(h === 0 ? "now" : `${h} h`, x(h / 24) + (h === 0 ? -8 : h === 24 ? 8 : 0), PH - 2);
  }
  pg.textAlign = "left";
  for (let inc = lo; inc <= hi; inc += 10) {
    if ((hi - lo) / 10 > 5 && (inc / 10) % 2 === 1) continue;
    pg.beginPath();
    pg.moveTo(x(0), y(inc));
    pg.lineTo(x(1), y(inc));
    pg.stroke();
    pg.fillText(`${inc}°`, x(0) + 3, y(inc) - 2);
  }

  // Planes that cross the equator at local noon and at midnight.
  const noon = (((sunDirection(0)[0] - LAUNCH_LON * DEG - earthAngle) / (2 * Math.PI)) % 1 + 1) % 1;
  pg.textAlign = "center";
  for (const [share, label, color] of [[noon, "noon", "#ffd866"], [(noon + 0.5) % 1, "midnight", "#6f7f96"]] as const) {
    pg.strokeStyle = color;
    pg.fillStyle = color;
    pg.beginPath();
    pg.moveTo(x(share), y(hi) - 2);
    pg.lineTo(x(share), y(lo) + 6);
    pg.stroke();
    pg.fillText(label, Math.min(Math.max(x(share), 22), PW - 22), 8);
  }

  if (planning) {
    pg.strokeStyle = PLAN_COLOR;
    pg.setLineDash([3, 4]);
    pg.beginPath();
    pg.moveTo(x(0), y(plan.inclination));
    pg.lineTo(x(1), y(plan.inclination));
    pg.stroke();
    pg.setLineDash([]);
    pg.fillStyle = PLAN_COLOR;
    pg.beginPath();
    pg.arc(x(0), y(plan.inclination), 4.5, 0, 2 * Math.PI);
    pg.fill();
  }

  planeDots = sats.map((sat) => ({ x: x(planeAhead(sat)), y: y(sat.inclination), sat }));
  pg.textAlign = "center";
  for (const dot of planeDots) {
    const isSel = dot.sat === selected;
    pg.fillStyle = isSel ? "#fff" : "#ffc85a";
    pg.beginPath();
    pg.arc(dot.x, dot.y, isSel ? 4.5 : 3.5, 0, 2 * Math.PI);
    pg.fill();
    pg.fillStyle = isSel ? "#fff" : "#c9d3e2";
    pg.fillText(dot.sat.name.replace("Sat ", ""), dot.x, dot.y - 6);
  }
  pg.textAlign = "start";
}

const dotUnderPointer = () => {
  const box = planesCanvas.getBoundingClientRect();
  return planeDots.find((d) => Math.hypot(d.x - (pointer.x - box.left), d.y - (pointer.y - box.top)) <= 7);
};

function planeTip() {
  const sat = dotUnderPointer()?.sat;
  if (!sat) {
    return `Across: how long until the launch site passes under each satellite's orbit plane.
      A launch at that moment joins the plane.<br>Up: inclination.<br>
      A plane on the noon line crosses the equator at local noon and midnight. Planes halfway
      between the lines fly along the edge of night.`;
  }
  const drift = (nodeRate(sat.altitude, sat.inclination) * DAY) / DEG;
  return `<b>${sat.name}</b> ${km(sat.altitude)}, ${sat.inclination}°${sensorNote(sat.sensor)}<br>
    Launch site is under its plane in ${formatDuration(planeWait(sat))}<br>
    Crosses the equator at ${describeCrossing(sat)}<br>
    Its plane drifts ${Math.abs(drift).toFixed(1)}° ${drift < 0 ? "west" : "east"} per day`;
}

planesCanvas.addEventListener("pointerdown", () => {
  const sat = dotUnderPointer()?.sat;
  if (sat) selected = sat === selected ? null : sat;
});

// ---------- Saving ----------
// The game is kept in the browser every few seconds and picked up again when the page is
// reloaded, so a new build does not cost the lead their company. An address with test
// settings (`?money=`, `?day=`, `?speed=`) neither loads nor saves, unless it also has `save`.

const SAVE_KEY = "ferret-save-1";
const SAVING = !location.search || new URLSearchParams(location.search).has("save");
let playedBefore = 0;
let abandoned = false;
function playedMs() {
  return playedBefore + performance.now();
}

function saveGame() {
  if (!SAVING || abandoned || $("gameover").classList.contains("on")) return;
  const data = {
    simTime, earthAngle, START, money, satCount, capex, history, lastSample, ledger, regionLedger,
    plan, planSets, messages,
    paint: [...paint].map(([name, stroke]) => [name, { sentTo: stroke.sentTo, pts: stroke.pts.map(([lon, lat, t, half, sharp]) => [Number(lon.toFixed(2)), Number(lat.toFixed(2)), Math.round(t), Number(half.toFixed(2)), sharp]) }]), points: POINTS.map((q) => q.last), nextSpawn, nextEvent, speed, planning,
    played: playedMs(),
    regions: REGIONS,
    retired: retired.map(({ sensor, name, altitude, inclination, lived, cost, stats }) => ({ sensor, name, altitude, inclination, lived, cost, stats })),
    requests: requests.map((r) => ({ ...r, sat: r.sat ? sats.indexOf(r.sat) : -1 })),
    sats: sats.map(({ sensor, altitude, inclination, u, node, name, launchedAt, cost, downlinkTimer, daily, fuel, shift, stats, buffer, store, radio, skipped }) => ({
      sensor, altitude, inclination, u, node, name, launchedAt, cost, downlinkTimer, daily: [...daily], fuel, shift, stats, buffer, store, radio, skipped,
    })),
    stations: stations.map((st) => ({ ...st, user: st.user ? sats.indexOf(st.user) : -1 })),
    selected: selected ? sats.indexOf(selected) : -1,
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Storage is full or switched off: play on without saving.
  }
}

/** Puts a saved game back. Returns whether there was one. */
function loadGame() {
  const text = SAVING ? localStorage.getItem(SAVE_KEY) : null;
  if (!text) return false;
  const d = JSON.parse(text);
  const fill = <T>(target: T[], source: (T | null)[]) => {
    target.length = 0;
    source.forEach((x, i) => {
      if (x !== null) target[i] = x;
    });
  };
  ({ simTime, earthAngle, START, money, satCount, capex, lastSample, nextSpawn, nextEvent, speed, planning } = d);
  playedBefore = d.played;
  Object.assign(plan, d.plan);
  Object.assign(planSets, d.planSets);
  fill(history, d.history);
  fill(ledger, d.ledger);
  fill(regionLedger, d.regionLedger);
  for (const day of ledger) if (day) day.scans ??= 0;
  paint.clear();
  for (const [name, stroke] of d.paint ?? []) paint.set(name, { pts: stroke.pts, sentTo: stroke.sentTo ?? Infinity });
  // Earlier saves kept one time per point, for what is now monitoring.
  (d.points ?? []).forEach((last: number | null | (number | null)[], k: number) => {
    if (POINTS[k]) POINTS[k].last = PRODUCTS.map((_, i) => (Array.isArray(last) ? last[i] : i === 0 ? last : null) ?? -Infinity);
  });
  fill(messages, d.messages);
  fill(retired, d.retired);
  REGIONS.forEach((r, i) => Object.assign(r, d.regions[i]));
  sats.length = 0;
  for (const x of d.sats) {
    const sat: Sat = {
      ...x,
      daily: new Map(x.daily),
      // Saves from before data was measured: the smallest storage and radio, 1 GB scenes.
      buffer: (x.buffer ?? []).map(([k, t, gb]: number[]) => [k, t, gb ?? 1]),
      store: x.store ?? STORE_TIERS[0].gb,
      radio: x.radio ?? RADIO_TIERS[0].rate,
      skipped: x.skipped ?? 0,
      fullAt: -Infinity,
      scanned: new Map(),
      lastDist: new Map(),
      trail: [],
      lastTrail: -Infinity,
      fly: new Map(),
      bar: { sat: null!, now: [], added: [] },
    };
    sats.push(sat);
  }
  // Saves from before contracts were removed may hold their requests: those are dropped.
  fill(
    requests,
    d.requests
      .filter((r: { contract?: number }) => r.contract === undefined || r.contract < 0)
      .map((r: { sat: number }) => ({ ...r, sat: sats[r.sat] ?? null })),
  );
  fill(stations, d.stations.map((st: { user: number }) => ({ ...st, user: sats[st.user] ?? null })));
  selected = sats[d.selected] ?? null;
  for (const sat of sats) {
    refreshSat(sat);
  }
  altInput.value = String(altToSlider(plan.altitude));
  incInput.value = String(plan.inclination);
  return true;
}

let resumed = false;
try {
  resumed = loadGame();
} catch (error) {
  // A save from a build that kept the game differently. Leave it in place and say so.
  console.error("Could not load the saved game", error);
  localStorage.setItem(`${SAVE_KEY}-unreadable`, localStorage.getItem(SAVE_KEY) ?? "");
  localStorage.removeItem(SAVE_KEY);
  location.reload();
}
if (resumed) {
  paused = true;
  say("Picked up the saved game, paused");
}
setInterval(saveGame, 3000);
window.addEventListener("pagehide", saveGame);

// Starting over takes two presses.
let newGameArmed = 0;
$("new-game").onclick = () => {
  if (performance.now() - newGameArmed > 4000) {
    newGameArmed = performance.now();
    $("new-game").textContent = "Press again to start over";
    setTimeout(() => ($("new-game").textContent = "New game"), 4000);
    return;
  }
  abandoned = true;
  localStorage.removeItem(SAVE_KEY);
  location.reload();
};

// ---------- Bedtime ----------
// The lead asked for a cutoff at 21:20 on the evening of 2026-12-06 only. From then until 8
// hours later, by the browser's clock, the game is saved and cannot be played.
const BEDTIME = new Date(1796573795000);
BEDTIME.setHours(21, 20, 0, 0);
function pastBedtime() {
  const late = Date.now() - BEDTIME.getTime();
  const over = late >= 0 && late < 8 * 3600 * 1000;
  if (over && !$("bedtime").classList.contains("on")) {
    paused = true;
    saveGame();
    updateSpeedButtons();
  }
  $("bedtime").classList.toggle("on", over);
  return over;
}

for (const button of document.querySelectorAll<HTMLButtonElement>("#layers button")) {
  button.onclick = () => showPaint(Number(button.dataset.product));
}
$("stats").addEventListener("pointerdown", (e) => {
  const product = (e.target as HTMLElement).closest("span")?.querySelector<HTMLElement>("[data-product]")?.dataset.product;
  if (product !== undefined) showPaint(Number(product));
});

// ---------- Main loop ----------

// For testing, `?speed=100000` in the address runs the game faster than the buttons allow.
const TEST_SPEED = Number(new URLSearchParams(location.search).get("speed") ?? 0);
let last = performance.now();
let lastText = -Infinity;
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (pastBedtime()) paused = true;
  if (!paused) simulate(dt * (TEST_SPEED || speed));
  refreshForecasts(now);
  draw();
  // The page's text changes all the time at high warp; ten times a second is plenty.
  if (now - lastText > 100) {
    drawChart();
    drawPlanes();
    updateText();
    updateCompany();
    lastText = now;
  }
  updateTip();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
updateSpeedButtons();
requestAnimationFrame(frame);

record(resumed ? "resumed" : "start", { money, url: location.search });
