// Draws square pieces of the Rocket field map, off the main thread. Land known well is drawn in
// full: wandering edges, single trees, banks along the water. Land known roughly is drawn plain:
// simpler outlines, flat colors, only the broad shape of the hills.
const N = 640;
const CELL = 25;
const WORLD = 16000;
const TILE = 256;
const WATER = 0;
const MEADOW = 1;
const ROCK = 3;
const KIND_RGB = [[58, 110, 140], [140, 168, 96], [62, 104, 62], [150, 144, 128]];
let kinds = new Uint8Array(0);
let plain = new Uint8Array(0);
let shade = new Float32Array(0);
let broad = new Float32Array(0);

function hash(i: number, j: number) {
  let h = Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function grain(x: number, y: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const fx = x - i;
  const fy = y - j;
  const ax = fx * fx * (3 - 2 * fx);
  const ay = fy * fy * (3 - 2 * fy);
  return (hash(i, j) * (1 - ax) + hash(i + 1, j) * ax) * (1 - ay) + (hash(i, j + 1) * (1 - ax) + hash(i + 1, j + 1) * ax) * ay;
}
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function makeTile(mpp: number, tx: number, ty: number, fine: Uint8Array, i0: number, j0: number, w: number) {
  const data = new Uint8ClampedArray(TILE * TILE * 4);
  const weight = [0, 0, 0, 0];
  const bank = Math.max(1.5 * mpp, 1.5) / CELL;
  const fineAt = (i: number, j: number) => {
    const a = i - i0;
    const b = j - j0;
    return a < 0 || b < 0 || a >= w || b >= w ? 0 : fine[b * w + a];
  };
  for (let py = 0; py < TILE; py++) {
    for (let px = 0; px < TILE; px++) {
      const x = -WORLD / 2 + (tx * TILE + px + 0.5) * mpp;
      const y = WORLD / 2 - (ty * TILE + py + 0.5) * mpp;
      // Edges wander a little, so they do not follow the grid the land is kept on.
      let wx = x + (grain(x / 60 + 9, y / 60) - 0.5) * 24;
      let wy = y + (grain(x / 60, y / 60 + 9) - 0.5) * 24;
      let u = clamp((wx + WORLD / 2) / CELL - 0.5, 0, N - 1.001);
      let v = clamp((WORLD / 2 - wy) / CELL - 0.5, 0, N - 1.001);
      let i = Math.floor(u);
      let j = Math.floor(v);
      let fx = u - i;
      let fy = v - j;
      const well = (fineAt(i, j) * (1 - fx) + fineAt(i + 1, j) * fx) * (1 - fy) + (fineAt(i, j + 1) * (1 - fx) + fineAt(i + 1, j + 1) * fx) * fy > 0.5;
      if (well) {
        wx += (grain(x / 16, y / 16) - 0.5) * 14;
        wy += (grain(x / 16 + 40, y / 16 + 40) - 0.5) * 14;
        u = clamp((wx + WORLD / 2) / CELL - 0.5, 0, N - 1.001);
        v = clamp((WORLD / 2 - wy) / CELL - 0.5, 0, N - 1.001);
        i = Math.floor(u);
        j = Math.floor(v);
        fx = u - i;
        fy = v - j;
      }
      const k = j * N + i;
      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;
      const from = well ? kinds : plain;
      weight[0] = weight[1] = weight[2] = weight[3] = 0;
      weight[from[k]] += w00;
      weight[from[k + 1]] += w10;
      weight[from[k + N]] += w01;
      weight[from[k + N + 1]] += w11;
      weight[WATER] *= 1.2;
      let kind = 0;
      for (let c = 1; c < 4; c++) if (weight[c] > weight[kind]) kind = c;
      let r = KIND_RGB[kind][0];
      let g = KIND_RGB[kind][1];
      let b = KIND_RGB[kind][2];
      const p = (py * TILE + px) * 4;
      data[p + 3] = 255;
      if (!well) {
        // Known roughly: the color of the ground and the broad shape of the hills, a little paler.
        const s = kind === WATER ? 0 : (broad[k] * w00 + broad[k + 1] * w10 + broad[k + N] * w01 + broad[k + N + 1] * w11) * 0.8;
        data[p] = (r + s) * 0.84 + 233 * 0.16;
        data[p + 1] = (g + s) * 0.84 + 225 * 0.16;
        data[p + 2] = (b + s) * 0.84 + 204 * 0.16;
        continue;
      }
      let s = shade[k] * w00 + shade[k + 1] * w10 + shade[k + N] * w01 + shade[k + N + 1] * w11;
      if (kind === WATER) {
        s = (grain(x / 30, y / 6) - 0.5) * 8;
      } else if (mpp <= 2 && weight[WATER] > Math.max(weight[1], weight[2], weight[3]) - bank * 1.6) {
        // A pale bank along the water.
        r = 196;
        g = 188;
        b = 150;
        s *= 0.5;
      } else if (kind === MEADOW) {
        s += (grain(x / 3, y / 3) - 0.5) * 10 + (grain(x / 25, y / 25) - 0.5) * 10 + (hash(x / mpp, y / mpp) - 0.5) * 5;
        // Close up, tufts of grass.
        if (mpp <= 1) s += (grain(x / 0.8, y / 0.8) - 0.5) * 10;
        if (mpp <= 0.5) s += (grain(x / 0.25, y / 0.6) - 0.5) * 12;
      } else if (kind === ROCK) {
        s += (grain(x / 5, y / 5) - 0.5) * 26 + (grain(x / 1.3, y / 1.3) - 0.5) * 10;
      } else if (mpp > 2) {
        s += (hash(x / mpp, y / mpp) - 0.5) * 24;
      } else {
        // Forest: the crowns of single trees, lit from the northwest, over dark ground.
        let tree = -26;
        const a = Math.floor((x - 4) / 8);
        const c = Math.floor((y - 4) / 8);
        for (let q = 0; q < 4; q++) {
          const ci = a + (q & 1);
          const cj = c + (q >> 1);
          const size = 2.2 + hash(ci + 7, cj - 3) * 1.8;
          const dx = x - (ci * 8 + 2 + hash(ci, cj) * 4);
          const dy = y - (cj * 8 + 2 + hash(cj + 91, ci - 17) * 4);
          if (Math.hypot(dx, dy) < size) tree = Math.max(tree, 6 + ((dy - dx) / size) * 16 + (hash(ci - 5, cj + 5) - 0.5) * 14);
        }
        s += tree;
      }
      data[p] = r + s;
      data[p + 1] = g + s;
      data[p + 2] = b + s;
    }
  }
  return data;
}

const scope = self as unknown as { postMessage: (m: unknown, t?: Transferable[]) => void; onmessage: (e: MessageEvent) => void };
scope.onmessage = (e) => {
  const m = e.data;
  if (m.kinds) {
    ({ kinds, plain, shade, broad } = m);
    return;
  }
  const pixels = makeTile(m.mpp, m.tx, m.ty, m.fine, m.i0, m.j0, m.w);
  scope.postMessage({ key: m.key, land: m.land, pixels: pixels.buffer }, [pixels.buffer]);
};
