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

/** Sub-satellite point [lon, lat] in degrees, `ahead` seconds from now. */
function groundPoint(ahead: number): [number, number] {
  const inc = orbit.inclination * DEG;
  const u = orbit.u + meanMotion(orbit.altitude) * ahead;
  const node = orbit.node + nodeRate(orbit.altitude, orbit.inclination) * ahead;
  const theta = earthAngle + EARTH_RATE * ahead;
  const lat = Math.asin(Math.sin(inc) * Math.sin(u));
  const lon = node + Math.atan2(Math.cos(inc) * Math.sin(u), Math.cos(u)) - theta;
  return [wrapLon(lon / DEG), lat / DEG];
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
function footprint(lonDeg: number, latDeg: number): [number, number][] {
  const radius = viewAngle();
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

const station = { lon: -3.7, lat: 40.4 };
/** What the player has asked for. It reaches the satellite only during contact. */
const planned = { altitude: orbit.altitude, inclination: orbit.inclination };

function viewAngle() {
  return Math.acos(RE / (RE + orbit.altitude));
}

function inContact(ahead: number) {
  const [lon, lat] = groundPoint(ahead);
  const a = lat * DEG;
  const b = station.lat * DEG;
  const cos =
    Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos((lon - station.lon) * DEG);
  return Math.acos(Math.min(1, Math.max(-1, cos))) <= viewAngle();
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
  const availW = window.innerWidth;
  const availH = window.innerHeight - top;
  view.w = Math.min(availW, availH * 2);
  view.h = view.w / 2;
  view.x = (availW - view.w) / 2;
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
function strokeLine(points: [number, number][]) {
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
const FUTURE_ORBITS = 3;
const PAST_ORBITS = 1;
const SAMPLES_PER_ORBIT = 240;

function track(fromOrbits: number, toOrbits: number) {
  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const points: [number, number][] = [];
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
  strokeLine(track(-PAST_ORBITS, 0));
  ctx.strokeStyle = "rgba(255, 200, 90, 0.8)";
  strokeLine(track(0, FUTURE_ORBITS));

  // Parts of the coming track where the station can see the satellite.
  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const steps = FUTURE_ORBITS * SAMPLES_PER_ORBIT;
  let run: [number, number][] = [];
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

  const [x, y] = px(lon, lat);
  const [sx, sy] = px(station.lon, station.lat);
  if (contact && Math.abs(lon - station.lon) < 180) {
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = contact ? CONTACT_COLOR : "#8fa3bd";
  ctx.beginPath();
  ctx.moveTo(sx, sy - 7);
  ctx.lineTo(sx + 6, sy + 5);
  ctx.lineTo(sx - 6, sy + 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(x, y, 4, 0, 2 * Math.PI);
  ctx.fill();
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
  if (Math.abs(lon) <= 180 && Math.abs(lat) <= 90) Object.assign(station, { lon, lat });
});

const contactEl = document.querySelector<HTMLElement>("#contact")!;
const timelineEl = document.querySelector<HTMLElement>("#timeline")!;
const passSummary = document.querySelector<HTMLElement>("#pass-summary")!;
const skipButton = document.querySelector<HTMLButtonElement>("#skip")!;
let nextContactIn: number | null = null;
function skipToContact() {
  if (nextContactIn) advance(nextContactIn + PASS_STEP);
}
skipButton.onclick = skipToContact;
window.addEventListener("keydown", (e) => {
  if (e.key === "n") skipToContact();
});
// Keep keyboard shortcuts working after using a slider or button.
document.addEventListener("pointerup", () => (document.activeElement as HTMLElement | null)?.blur());

const km = (n: number) => `${Math.round(n).toLocaleString("en-US")} km`;

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, "0")} min` : `${m} min`;
}

function updateText() {
  const days = Math.floor(simTime / 86400);
  const rest = new Date((simTime % 86400) * 1000).toISOString().slice(11, 19);
  clock.textContent = `Day ${days + 1}, ${rest}`;

  altValue.textContent = km(planned.altitude);
  incValue.textContent = `${planned.inclination}°`;
  altValue.classList.toggle("pending", planned.altitude !== orbit.altitude);
  incValue.classList.toggle("pending", planned.inclination !== orbit.inclination);

  const pending =
    planned.altitude !== orbit.altitude || planned.inclination !== orbit.inclination;
  const passes = upcomingPasses();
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
  if (pending) contactEl.textContent += ". Orbit change waits for contact";
  const total = passes.reduce((sum, [a, b]) => sum + (b - a), 0);
  passSummary.textContent = `${passes.length} passes, ${formatDuration(total)} of contact in the next 24 h`;
  timelineEl.innerHTML = passes
    .map(
      ([a, b]) =>
        `<i style="left:${(a / LOOKAHEAD) * 100}%;width:${Math.max(((b - a) / LOOKAHEAD) * 100, 0.6)}%"></i>`,
    )
    .join("");

  const period = (2 * Math.PI) / meanMotion(orbit.altitude);
  const viewRadius = Math.acos(RE / (RE + orbit.altitude)) * RE;
  const drift = (nodeRate(orbit.altitude, orbit.inclination) / DEG) * 86400;
  const [lon, lat] = groundPoint(0);
  const rows: [string, string][] = [
    ["Period", formatDuration(period)],
    ["Orbits per day", (86400 / period).toFixed(1)],
    ["Visible from within", km(viewRadius)],
    ["Orbit plane drift", `${drift.toFixed(2)}° per day`],
    [
      "Over",
      `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? "N" : "S"}, ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? "E" : "W"}`,
    ],
  ];
  readout.innerHTML = rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("");
}

// ---------- Main loop ----------

let last = performance.now();
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  if (!paused) advance(dt * speed);
  if (inContact(0)) {
    orbit.altitude = planned.altitude;
    orbit.inclination = planned.inclination;
  }
  draw();
  updateText();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
updateSpeedButtons();
requestAnimationFrame(frame);
