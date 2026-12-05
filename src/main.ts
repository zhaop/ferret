import "./style.css";
import land from "./data/land-110m.json";

// ---------- Physics: circular two-body orbit with J2 nodal precession ----------

const MU = 398600.4418; // km^3/s^2
const RE = 6378.137; // km
const J2 = 1.08263e-3;
const EARTH_RATE = (2 * Math.PI) / 86164.1; // rad/s, sidereal
const DEG = Math.PI / 180;

const ALT_MIN = 200;
const ALT_MAX = 40000;

const orbit = {
  altitude: 550, // km
  inclination: 53, // degrees
  u: 0, // argument of latitude, rad
  node: -100 * DEG, // right ascension of the ascending node, rad
};
let earthAngle = 0; // rad
let simTime = 0; // s

function meanMotion(alt: number) {
  const a = RE + alt;
  return Math.sqrt(MU / (a * a * a));
}

function nodeRate(alt: number, incDeg: number) {
  const a = RE + alt;
  return -1.5 * meanMotion(alt) * J2 * (RE / a) ** 2 * Math.cos(incDeg * DEG);
}

/** A change of orbit, `at` seconds from now. It happens at an equator crossing. */
type Burn = { at: number; altitude: number; inclination: number } | null;

/** The burn the satellite has been told to make. Predictions of the future include it. */
let pendingBurn: Burn = null;

/** Seconds from now until the first equator crossing at or after `from`. */
function timeToNode(from: number) {
  const n = meanMotion(orbit.altitude);
  const u = orbit.u + n * from;
  return from + (Math.ceil(u / Math.PI - 1e-9) * Math.PI - u) / n;
}

/** Sub-satellite point [lon, lat, altitude], `ahead` seconds from now. */
function groundPoint(ahead: number, burn: Burn = pendingBurn): [number, number, number] {
  let alt = orbit.altitude;
  let incDeg = orbit.inclination;
  let u = orbit.u;
  let node = orbit.node;
  let t = ahead;
  if (burn && ahead >= burn.at) {
    u += meanMotion(alt) * burn.at;
    node += nodeRate(alt, incDeg) * burn.at;
    alt = burn.altitude;
    incDeg = burn.inclination;
    t = ahead - burn.at;
  }
  u += meanMotion(alt) * t;
  node += nodeRate(alt, incDeg) * t;
  const inc = incDeg * DEG;
  const theta = earthAngle + EARTH_RATE * ahead;
  const lat = Math.asin(Math.sin(inc) * Math.sin(u));
  const lon = node + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) - theta;
  return [wrapLon(lon / DEG), lat / DEG, alt];
}

function wrapLon(lon: number) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function advance(dt: number) {
  orbit.u += meanMotion(orbit.altitude) * dt;
  orbit.node += nodeRate(orbit.altitude, orbit.inclination) * dt;
  earthAngle += EARTH_RATE * dt;
  simTime += dt;
}

/** Edge of the area that can see the satellite above the horizon. */
function footprint(lonDeg: number, latDeg: number, radius = viewAngle()): [number, number][] {
  const lat = latDeg * DEG;
  const points: [number, number][] = [];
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

// ---------- Ground station and contact ----------

const stations = [{ lon: -3.7, lat: 40.4 }];
const STATION_BASE_PRICE = 300; // thousands of dollars; doubles with each station bought
const stationPrice = () => STATION_BASE_PRICE * 2 ** (stations.length - 1);
let placing = false;
/** What the player has asked for. It reaches the satellite only during contact. */
const planned = { altitude: orbit.altitude, inclination: orbit.inclination };
/** The plan the satellite has received and will carry out at its next equator crossing. */
let uploaded: { altitude: number; inclination: number } | null = null;

const sameOrbit = (
  a: { altitude: number; inclination: number },
  b: { altitude: number; inclination: number },
) => a.altitude === b.altitude && a.inclination === b.inclination;

/** During contact, the satellite receives the current plan. */
function syncUpload() {
  if (!inContact(0, null)) return;
  uploaded = sameOrbit(planned, orbit) ? null : { ...planned };
}

function viewAngle(alt = orbit.altitude) {
  return Math.acos(RE / (RE + alt));
}

/** Angle at Earth's center between two points given in degrees. */
function angleBetween(lon1: number, lat1: number, lon2: number, lat2: number) {
  const a = lat1 * DEG;
  const b = lat2 * DEG;
  const cos = Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((lon1 - lon2) * DEG);
  return Math.acos(Math.min(1, Math.max(-1, cos)));
}

function inContact(ahead: number, burn: Burn = pendingBurn) {
  const [lon, lat, alt] = groundPoint(ahead, burn);
  return stations.some((s) => angleBetween(lon, lat, s.lon, s.lat) <= viewAngle(alt));
}

/** The moment between t0 and t1 where contact starts or ends, found by bisection. */
function contactEdge(t0: number, t1: number) {
  const atStart = inContact(t0);
  for (let i = 0; i < 16; i++) {
    const mid = (t0 + t1) / 2;
    if (inContact(mid) === atStart) t0 = mid;
    else t1 = mid;
  }
  return (t0 + t1) / 2;
}

const LOOKAHEAD = 86400;
const PASS_STEP = 20;

/** Contact windows in the next 24 hours, as [start, end] in seconds from now. */
function upcomingPasses(): [number, number][] {
  const passes: [number, number][] = [];
  let start: number | null = null;
  for (let t = 0; t <= LOOKAHEAD; t += PASS_STEP) {
    const c = inContact(t);
    if (c && start === null) start = t === 0 ? 0 : contactEdge(t - PASS_STEP, t);
    if (!c && start !== null) {
      passes.push([start, contactEdge(t - PASS_STEP, t)]);
      start = null;
    }
  }
  if (start !== null) passes.push([start, LOOKAHEAD]);
  return passes;
}

// ---------- Imaging requests ----------

// [name, latitude, longitude]
const CITIES: [string, number, number][] = [
  ["Lagos", 6.5, 3.4], ["Nairobi", -1.3, 36.8], ["Cairo", 30.0, 31.2], ["Cape Town", -33.9, 18.4],
  ["Kinshasa", -4.3, 15.3], ["Addis Ababa", 9.0, 38.7], ["Dakar", 14.7, -17.5],
  ["Casablanca", 33.6, -7.6], ["Mumbai", 19.1, 72.9], ["Delhi", 28.6, 77.2], ["Dhaka", 23.8, 90.4],
  ["Karachi", 24.9, 67.0], ["Bangkok", 13.8, 100.5], ["Jakarta", -6.2, 106.8],
  ["Manila", 14.6, 121.0], ["Singapore", 1.35, 103.8], ["Tokyo", 35.7, 139.7],
  ["Seoul", 37.6, 127.0], ["Shanghai", 31.2, 121.5], ["Chengdu", 30.7, 104.1],
  ["Tehran", 35.7, 51.4], ["Riyadh", 24.7, 46.7], ["Istanbul", 41.0, 29.0],
  ["Sydney", -33.9, 151.2], ["Perth", -31.95, 115.9], ["Auckland", -36.85, 174.8],
  ["Sao Paulo", -23.55, -46.6], ["Buenos Aires", -34.6, -58.4], ["Lima", -12.05, -77.0],
  ["Bogota", 4.7, -74.1], ["Santiago", -33.45, -70.7], ["Manaus", -3.1, -60.0],
  ["Mexico City", 19.4, -99.1], ["Los Angeles", 34.05, -118.25], ["Houston", 29.8, -95.4],
  ["New York", 40.7, -74.0], ["Chicago", 41.9, -87.6], ["Denver", 39.7, -105.0],
  ["Vancouver", 49.3, -123.1], ["Honolulu", 21.3, -157.9], ["Anchorage", 61.2, -149.9],
  ["London", 51.5, -0.1], ["Paris", 48.85, 2.35], ["Rome", 41.9, 12.5], ["Berlin", 52.5, 13.4],
  ["Stockholm", 59.3, 18.1], ["Moscow", 55.75, 37.6], ["Reykjavik", 64.1, -21.9],
];

const CAMERA_HALF_ANGLE = 25 * DEG; // how far off straight-down the camera sees
const CAMERA_MAX_ALT = 1000; // km; above this the camera cannot resolve a target
const STORAGE = 4; // images
const MAX_REQUESTS = 6;
const SPAWN_EVERY = 4 * 3600;

type Request = {
  name: string;
  lon: number;
  lat: number;
  payout: number; // thousands of dollars
  deadline: number; // sim time
  capturedAt: number | null; // sim time the image was taken; it is on board from then on
};
const requests: Request[] = [];
const messages: string[] = [];
let nextSpawn = SPAWN_EVERY;

function say(text: string) {
  messages.unshift(text);
  messages.length = Math.min(messages.length, 4);
}

/** Angular radius of the strip of ground the camera sees. */
function swathAngle(alt = orbit.altitude) {
  return (alt * Math.tan(CAMERA_HALF_ANGLE)) / RE;
}

// Short-lived flashes on the map, timed in real seconds.
type Effect = { lon: number; lat: number; text: string; color: string; start: number };
const effects: Effect[] = [];
function flash(lon: number, lat: number, text: string, color: string) {
  effects.push({ lon, lat, text, color, start: performance.now() });
}

// Where the satellite has actually been, for the dim trail behind it.
const trail: number[][] = [];
let lastTrail = -Infinity;

const DOWNLINK_TIME = 120; // seconds of contact to send one image down
let money = 0; // thousands of dollars
let downlinkTimer = 0;

/** What an image is worth now: it loses 5% per hour on board, down to 30%. */
function valueNow(r: Request) {
  if (r.capturedAt === null) return r.payout;
  const hours = (simTime - r.capturedAt) / 3600;
  return Math.round(r.payout * Math.max(0.3, 1 - 0.05 * hours));
}

const onBoard = () => requests.filter((r) => r.capturedAt !== null);

function spawnRequest() {
  const free = CITIES.filter(([name]) => !requests.some((r) => r.name === name));
  const [name, lat, lon] = free[Math.floor(Math.random() * free.length)];
  requests.push({
    name,
    lon,
    lat,
    payout: 20 + 5 * Math.floor(Math.random() * 9),
    deadline: simTime + (2 + 2 * Math.random()) * 86400,
    capturedAt: null,
  });
}
for (let i = 0; i < 4; i++) spawnRequest();

// ---------- Simulation step ----------

function tick(dt: number) {
  const before = orbit.u;
  advance(dt);
  const crossing = Math.floor(orbit.u / Math.PI);
  if (uploaded && crossing > Math.floor(before / Math.PI)) {
    // Burn at the equator crossing, where a change of inclination does not move the satellite.
    const sinceCrossing = (orbit.u - crossing * Math.PI) / meanMotion(orbit.altitude);
    orbit.altitude = uploaded.altitude;
    orbit.inclination = uploaded.inclination;
    orbit.u = crossing * Math.PI + meanMotion(orbit.altitude) * sinceCrossing;
    uploaded = null;
    pendingBurn = null;
    say(`Burn done: now at ${km(orbit.altitude)}, ${orbit.inclination}°`);
    const [bx, by] = groundPoint(0, null);
    flash(bx, by, "Burn", "#ffc85a");
  }
  syncUpload();
  if (simTime - lastTrail >= 10) {
    trail.push(groundPoint(0, null));
    if (trail.length > 570) trail.shift();
    lastTrail = simTime;
  }

  if (simTime >= nextSpawn) {
    if (requests.length < MAX_REQUESTS) spawnRequest();
    nextSpawn = simTime + SPAWN_EVERY;
  }

  const [lon, lat] = groundPoint(0, null);
  if (orbit.altitude <= CAMERA_MAX_ALT) {
    for (const r of requests) {
      if (r.capturedAt !== null || onBoard().length >= STORAGE) continue;
      if (angleBetween(lon, lat, r.lon, r.lat) <= swathAngle()) {
        r.capturedAt = simTime;
        say(`Imaged ${r.name}`);
        flash(r.lon, r.lat, "Imaged", "#6fb6ff");
      }
    }
  }

  const waiting = onBoard().sort((a, b) => a.capturedAt! - b.capturedAt!);
  if (inContact(0, null) && waiting.length > 0) {
    downlinkTimer += dt;
    if (downlinkTimer >= DOWNLINK_TIME) {
      downlinkTimer = 0;
      const r = waiting[0];
      money += valueNow(r);
      say(`Delivered ${r.name}, +$${valueNow(r)}k`);
      const to = stations.find((s) => angleBetween(lon, lat, s.lon, s.lat) <= viewAngle());
      if (to) flash(to.lon, to.lat, `+$${valueNow(r)}k`, "#5fe08a");
      moneyEl.animate([{ transform: "scale(1.6)" }, { transform: "scale(1)" }], 600);
      requests.splice(requests.indexOf(r), 1);
    }
  } else {
    downlinkTimer = 0;
  }

  for (let i = requests.length - 1; i >= 0; i--) {
    if (simTime > requests[i].deadline) {
      say(`Request for ${requests[i].name} expired`);
      requests.splice(i, 1);
    }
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

const FORECAST_STEP = 20;
const FORECAST_SPAN = 2 * 86400;

/** Seconds until the camera next sees each open request, or null if not within two days. */
function flyovers(burn: Burn): Map<Request, number | null> {
  const result = new Map<Request, number | null>();
  const open = requests.filter((r) => r.capturedAt === null);
  for (const r of open) result.set(r, null);
  let left = open.length;
  for (let t = 0; t <= FORECAST_SPAN && left > 0; t += FORECAST_STEP) {
    const [lon, lat, alt] = groundPoint(t, burn);
    if (alt > CAMERA_MAX_ALT) continue;
    for (const r of open) {
      if (result.get(r) === null && angleBetween(lon, lat, r.lon, r.lat) <= swathAngle(alt)) {
        result.set(r, t);
        left--;
      }
    }
  }
  return result;
}
let forecast = new Map<Request, number | null>();
/** The same forecast for the plan that has not been sent yet, when there is one. */
let planForecast: Map<Request, number | null> | null = null;
let previewBurn: Burn = null;
let passes: [number, number][] = [];

/** The burn that the unsent plan would lead to: sent at the next pass, done at the equator. */
function planBurn(): Burn {
  if (sameOrbit(planned, uploaded ?? orbit)) return null;
  const sentAt = passes.length > 0 && passes[0][0] === 0 ? 0 : passes.find(([a]) => a > 0)?.[0];
  if (sentAt === undefined) return null;
  return { at: timeToNode(sentAt), ...planned };
}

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
}

/** Stroke a lon/lat line, breaking it where it wraps around the map edge. */
function strokeLine(points: number[][]) {
  ctx.beginPath();
  let prevLon: number | null = null;
  for (const [lon, lat] of points) {
    const [x, y] = px(lon, lat);
    if (prevLon === null || Math.abs(lon - prevLon) > 180) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    prevLon = lon;
  }
  ctx.stroke();
}

const CONTACT_COLOR = "#5fe08a";
const PLAN_COLOR = "#c9a0ff";
const FUTURE_ORBITS = 3;
const SAMPLES_PER_ORBIT = 240;

function track(fromOrbits: number, toOrbits: number) {
  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const points: number[][] = [];
  const steps = Math.round((toOrbits - fromOrbits) * SAMPLES_PER_ORBIT);
  for (let i = 0; i <= steps; i++) {
    points.push(groundPoint((fromOrbits + (toOrbits - fromOrbits) * (i / steps)) * period));
  }
  return points;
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

  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255, 200, 90, 0.25)";
  strokeLine(trail);
  ctx.strokeStyle = "rgba(255, 200, 90, 0.8)";
  strokeLine(track(0, FUTURE_ORBITS));

  // The unsent plan: where the satellite would go after the burn.
  if (previewBurn) {
    const newPeriod = (2 * Math.PI) / meanMotion(previewBurn.altitude);
    const preview: number[][] = [];
    for (let i = 0; i <= FUTURE_ORBITS * SAMPLES_PER_ORBIT; i++) {
      preview.push(groundPoint(previewBurn.at + (i / SAMPLES_PER_ORBIT) * newPeriod, previewBurn));
    }
    ctx.strokeStyle = PLAN_COLOR;
    ctx.setLineDash([6, 5]);
    strokeLine(preview);
    ctx.setLineDash([]);
  }
  for (const [burn, color] of [
    [pendingBurn, "#ffc85a"],
    [previewBurn, PLAN_COLOR],
  ] as const) {
    if (!burn) continue;
    const [bx, by] = px(...(groundPoint(burn.at, burn).slice(0, 2) as [number, number]));
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx - 5, by - 5);
    ctx.lineTo(bx + 5, by + 5);
    ctx.moveTo(bx + 5, by - 5);
    ctx.lineTo(bx - 5, by + 5);
    ctx.stroke();
    ctx.font = "11px system-ui, sans-serif";
    ctx.fillText("burn", bx + 8, by - 6);
  }

  // Parts of the coming track where the station can see the satellite.
  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const steps = FUTURE_ORBITS * SAMPLES_PER_ORBIT;
  let run: number[][] = [];
  ctx.strokeStyle = CONTACT_COLOR;
  ctx.lineWidth = 3;
  let before = false;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * FUTURE_ORBITS * period;
    const prevT = ((i - 1) / steps) * FUTURE_ORBITS * period;
    const c = inContact(t);
    if (i > 0 && c !== before) run.push(groundPoint(contactEdge(prevT, t)));
    if (c) run.push(groundPoint(t));
    if (run.length && (!c || i === steps)) {
      strokeLine(run);
      run = [];
    }
    before = c;
  }

  const [lon, lat] = groundPoint(0);
  const contact = inContact(0);
  ctx.strokeStyle = contact ? CONTACT_COLOR : "rgba(120, 190, 255, 0.7)";
  ctx.lineWidth = 1;
  strokeLine(footprint(lon, lat));

  if (orbit.altitude <= CAMERA_MAX_ALT) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    strokeLine(footprint(lon, lat, swathAngle()));
  }

  ctx.font = "11px system-ui, sans-serif";
  for (const r of requests) {
    const [rx, ry] = px(r.lon, r.lat);
    const taken = r.capturedAt !== null;
    const next = forecast.get(r);
    const reachable = next != null && simTime + next <= r.deadline;
    const color = taken ? "#6fb6ff" : reachable ? "#ffc85a" : "#b0763a";
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    // A small diamond: the city is a point, not an area.
    ctx.beginPath();
    ctx.moveTo(rx, ry - 5);
    ctx.lineTo(rx + 5, ry);
    ctx.lineTo(rx, ry + 5);
    ctx.lineTo(rx - 5, ry);
    ctx.closePath();
    ctx.stroke();
    if (taken) ctx.fill();
    ctx.fillText(r.name, rx + 9, ry + 4);
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = contact ? CONTACT_COLOR : "rgba(120, 190, 255, 0.7)";

  const [x, y] = px(lon, lat);
  for (const s of stations) {
    const [sx, sy] = px(s.lon, s.lat);
    const linked = angleBetween(lon, lat, s.lon, s.lat) <= viewAngle();
    ctx.strokeStyle = CONTACT_COLOR;
    if (linked && Math.abs(lon - s.lon) < 180) {
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = linked ? CONTACT_COLOR : "#8fa3bd";
    ctx.beginPath();
    ctx.moveTo(sx, sy - 7);
    ctx.lineTo(sx + 6, sy + 5);
    ctx.lineTo(sx - 6, sy + 5);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 2 * Math.PI);
  ctx.fill();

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
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ex, ey, 6 + 40 * age, 0, 2 * Math.PI);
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
  speed = s;
  paused = false;
  updateSpeedButtons();
}

function setPaused(p: boolean) {
  paused = p;
  updateSpeedButtons();
}

function updateSpeedButtons() {
  pauseButton.classList.toggle("active", paused);
  speedButtons.forEach((b, i) => b.classList.toggle("active", !paused && SPEEDS[i] === speed));
}

window.addEventListener("keydown", (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    setPaused(!paused);
  }
  const n = Number(e.key);
  if (n >= 1 && n <= SPEEDS.length) setSpeed(SPEEDS[n - 1]);
});

// ---------- Orbit controls and readouts ----------

const altInput = document.querySelector<HTMLInputElement>("#alt")!;
const incInput = document.querySelector<HTMLInputElement>("#inc")!;
const altValue = document.querySelector<HTMLElement>("#alt-value")!;
const incValue = document.querySelector<HTMLElement>("#inc-value")!;
const readout = document.querySelector<HTMLTableElement>("#readout")!;
const clock = document.querySelector<HTMLElement>("#clock")!;

// The altitude slider is logarithmic, so low orbits get most of its travel.
const sliderToAlt = (s: number) => ALT_MIN * (ALT_MAX / ALT_MIN) ** (s / 1000);
const altToSlider = (alt: number) => (1000 * Math.log(alt / ALT_MIN)) / Math.log(ALT_MAX / ALT_MIN);

altInput.value = String(altToSlider(orbit.altitude));
incInput.value = String(orbit.inclination);
altInput.oninput = () => {
  const alt = sliderToAlt(Number(altInput.value));
  planned.altitude = alt < 2000 ? Math.round(alt / 10) * 10 : Math.round(alt / 100) * 100;
};
incInput.oninput = () => {
  planned.inclination = Number(incInput.value);
};

canvas.addEventListener("click", (e) => {
  const lon = ((e.clientX - view.x) / view.w) * 360 - 180;
  const lat = 90 - ((e.clientY - view.y) / view.h) * 180;
  if (!placing || Math.abs(lon) > 180 || Math.abs(lat) > 90) return;
  money -= stationPrice();
  stations.push({ lon, lat });
  say("Built a ground station");
  setPlacing(false);
});

const buyButton = document.querySelector<HTMLButtonElement>("#buy")!;
function setPlacing(p: boolean) {
  placing = p;
  canvas.style.cursor = p ? "crosshair" : "";
}
buyButton.onclick = () => setPlacing(!placing);
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") setPlacing(false);
});

const planStatus = document.querySelector<HTMLElement>("#plan-status")!;
const clearPlan = document.querySelector<HTMLButtonElement>("#clear-plan")!;
clearPlan.onclick = () => {
  Object.assign(planned, {
    altitude: (uploaded ?? orbit).altitude,
    inclination: (uploaded ?? orbit).inclination,
  });
  altInput.value = String(altToSlider(planned.altitude));
  incInput.value = String(planned.inclination);
};

const contactEl = document.querySelector<HTMLElement>("#contact")!;
const timelineEl = document.querySelector<HTMLElement>("#timeline")!;
const passSummary = document.querySelector<HTMLElement>("#pass-summary")!;
const skipButton = document.querySelector<HTMLButtonElement>("#skip")!;
let nextContactIn: number | null = null;
function skipToContact() {
  if (nextContactIn) simulate(nextContactIn + PASS_STEP);
}
skipButton.onclick = skipToContact;
window.addEventListener("keydown", (e) => {
  if (e.key === "n") skipToContact();
});
// Keep keyboard shortcuts working after using a slider or button.
document.addEventListener("pointerup", () => (document.activeElement as HTMLElement | null)?.blur());

const moneyEl = document.querySelector<HTMLElement>("#money")!;
const storageEl = document.querySelector<HTMLElement>("#storage")!;
const requestList = document.querySelector<HTMLElement>("#request-list")!;
const messagesEl = document.querySelector<HTMLElement>("#messages")!;

const km = (n: number) => `${Math.round(n).toLocaleString("en-US")} km`;

function formatDuration(seconds: number) {
  if (seconds >= 86400) {
    return `${Math.floor(seconds / 86400)} d ${String(Math.floor((seconds % 86400) / 3600)).padStart(2, "0")} h`;
  }
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

function updateText() {
  const days = Math.floor(simTime / 86400);
  const rest = new Date((simTime % 86400) * 1000).toISOString().slice(11, 19);
  clock.textContent = `Day ${days + 1}, ${rest}`;
  if (placing && money < stationPrice()) setPlacing(false);
  buyButton.disabled = money < stationPrice();
  buyButton.textContent = placing
    ? "Click the map to place it (Esc cancels)"
    : `Buy a ground station ($${stationPrice()}k)`;
  buyButton.classList.toggle("active", placing);
  moneyEl.textContent = `$${money.toLocaleString("en-US")}k`;

  altValue.textContent = km(planned.altitude);
  incValue.textContent = `${planned.inclination}°`;
  altValue.classList.toggle("pending", planned.altitude !== orbit.altitude);
  incValue.classList.toggle("pending", planned.inclination !== orbit.inclination);

  const unsent = !sameOrbit(planned, uploaded ?? orbit);
  clearPlan.disabled = !unsent;
  planStatus.className = unsent ? "plan" : uploaded ? "pending" : "";
  planStatus.textContent = previewBurn
    ? `Plan not sent yet. Burn would be in ${formatDuration(previewBurn.at)}, at the first equator crossing after the next pass`
    : unsent
      ? "Plan not sent yet, and there is no pass in the next 24 hours"
      : uploaded && pendingBurn
        ? `Plan sent. Burn at the equator in ${formatDuration(pendingBurn.at)}`
        : "Drag the sliders to plan a new orbit";
  const now = passes.length > 0 && passes[0][0] === 0;
  const next = passes.find(([start]) => start > 0);
  nextContactIn = now ? null : (next?.[0] ?? null);
  skipButton.disabled = nextContactIn === null;
  contactEl.className = now ? "on" : "";
  contactEl.textContent = now
    ? `In contact, ${formatDuration(passes[0][1])} left`
    : next
      ? `No contact. Next pass in ${formatDuration(next[0])}`
      : "No contact in the next 24 hours";
  const total = passes.reduce((sum, [a, b]) => sum + (b - a), 0);
  passSummary.textContent = `${passes.length} passes, ${formatDuration(total)} of contact in the next 24 h`;
  timelineEl.innerHTML = passes
    .map(
      ([a, b]) =>
        `<i style="left:${(a / LOOKAHEAD) * 100}%;width:${Math.max(((b - a) / LOOKAHEAD) * 100, 0.6)}%"></i>`,
    )
    .join("");

  const tooHigh = orbit.altitude > CAMERA_MAX_ALT;
  storageEl.textContent = tooHigh
    ? `Camera cannot resolve targets above ${km(CAMERA_MAX_ALT)}`
    : `Camera sees ${km(swathAngle() * RE)} to each side. On board: ${onBoard().length} of ${STORAGE} images`;
  storageEl.classList.toggle("pending", tooHigh || onBoard().length >= STORAGE);
  requestList.innerHTML = requests
    .map((r) => {
      const describe = (next: number | null | undefined) =>
        next == null
          ? "no flyover in 2 days"
          : simTime + next > r.deadline
            ? "flyover is too late"
            : `flyover in ${formatDuration(next)}`;
      const next = forecast.get(r);
      const late = next != null && simTime + next > r.deadline;
      const status = r.capturedAt !== null ? "On board, losing value" : `Now: ${describe(next)}`;
      const plan =
        planForecast && r.capturedAt === null
          ? `<span class="plan"><em>Plan: ${describe(planForecast.get(r))}</em></span>`
          : "";
      return `<li class="${r.capturedAt !== null ? "taken" : next != null && !late ? "" : "miss"}">
        <span><b>${r.name}</b><b>$${valueNow(r)}k</b></span>
        <span><em>${status}</em><em>due in ${formatDuration(r.deadline - simTime)}</em></span>${plan}</li>`;
    })
    .join("");
  messagesEl.innerHTML = messages.map((m) => `<li>${m}</li>`).join("");

  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const viewRadius = Math.acos(RE / (RE + orbit.altitude)) * RE;
  const rows: [string, string][] = [
    ["Now at", `${km(orbit.altitude)}, ${orbit.inclination}°`],
    ["Period", formatDuration(period)],
    ["Visible from within", km(viewRadius)],
  ];
  readout.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("");
}

// ---------- Main loop ----------

let last = performance.now();
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!paused) simulate(dt * speed);
  syncUpload();
  pendingBurn = uploaded ? { at: timeToNode(0), ...uploaded } : null;
  passes = upcomingPasses();
  previewBurn = planBurn();
  forecast = flyovers(pendingBurn);
  planForecast = previewBurn ? flyovers(previewBurn) : null;
  draw();
  updateText();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
updateSpeedButtons();
requestAnimationFrame(frame);
