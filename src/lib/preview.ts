import { LIGHT_MAX, type Metal, type Tile } from "./config";

const clamp = (v: number, lo = 0, hi = 255) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (e0: number, e1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};

function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v) * 2 - 1;
}

const CHIPS: [number, number, number][] = [
  [158, 86, 56],
  [118, 116, 110],
  [52, 50, 48],
  [246, 243, 236],
  [190, 150, 110],
];

function rampAt(ramp: [number, number, number][], t: number): [number, number, number] {
  const s = clamp(t, 0, 1) * (ramp.length - 1);
  const i = Math.min(ramp.length - 2, Math.floor(s));
  const f = s - i;
  return [lerp(ramp[i][0], ramp[i + 1][0], f), lerp(ramp[i][1], ramp[i + 1][1], f), lerp(ramp[i][2], ramp[i + 1][2], f)];
}

export type Masks = { tile: Uint8ClampedArray; metal: Uint8ClampedArray };

export function materialPass(
  src: ImageData,
  masks: Masks,
  tile: Tile | null,
  metal: Metal | null,
): Uint8ClampedArray {
  const { width: W, height: H, data } = src;
  const out = new Uint8ClampedArray(data);
  if (!tile && !metal) return out;

  let sum = 0, n = 0;
  for (let i = 0, p = 0; i < masks.tile.length; i++, p += 4) {
    if (masks.tile[i] > 127) {
      sum += 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
      n++;
    }
  }
  const refL = n ? sum / n : 200;

  // Polished chrome mirrors its surroundings: measure the metal's own brightness and the
  // room's average colour in this frame, so chrome stays bright silver at Night and picks
  // up the warm light around it instead of going dark blue-grey.
  let chromeGain = 1, tint: [number, number, number] = [1, 1, 1];
  if (metal?.id === "chrome") {
    let ms = 0, mn = 0, er = 0, eg = 0, eb = 0, en = 0;
    for (let i = 0, p = 0; i < masks.metal.length; i++, p += 4) {
      const L = 0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2];
      if (masks.metal[i] > 127) {
        ms += L;
        mn++;
      } else if ((i & 7) === 0) {
        er += data[p];
        eg += data[p + 1];
        eb += data[p + 2];
        en++;
      }
    }
    const envL = en ? (0.2126 * er + 0.7152 * eg + 0.0722 * eb) / en : 160;
    const metalL = mn ? ms / mn / 255 : 0.5;
    const target = clamp(0.22 + (envL / 255) * 0.42, 0.3, 0.6);
    chromeGain = Math.min(3, target / Math.max(0.05, metalL));
    if (en && envL > 0) {
      const t = (c: number) => lerp(1, c / en / envL, 0.4);
      tint = [t(er), t(eg), t(eb)];
    }
  }
  const scale = Math.max(W, H) / 60;
  const chipCell = Math.max(2, Math.round(Math.max(W, H) / 420));

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const p = i * 4;
      const tm = tile ? masks.tile[i] / 255 : 0;
      const mm = metal ? masks.metal[i] / 255 : 0;
      if (tm === 0 && mm === 0) continue;
      const r = data[p], g = data[p + 1], b = data[p + 2];
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      let or = r, og = g, ob = b;

      if (tile && tm > 0) {
        const shade = Math.min(1.5, L / refL);
        const vary = 1 + tile.variation * valueNoise(x / scale, y / scale);
        let tr = tile.base[0] * shade * vary;
        let tg = tile.base[1] * shade * vary;
        let tb = tile.base[2] * shade * vary;
        if (tile.speckle) {
          const cx = Math.floor(x / chipCell), cy = Math.floor(y / chipCell);
          const h = hash(cx, cy);
          if (h < 0.075) {
            const chip = CHIPS[Math.floor(hash(cy, cx) * CHIPS.length)];
            tr = chip[0] * shade;
            tg = chip[1] * shade;
            tb = chip[2] * shade;
          }
        }
        or = lerp(or, tr, tm);
        og = lerp(og, tg, tm);
        ob = lerp(ob, tb, tm);
      }

      if (metal && mm > 0) {
        let l = L / 255;
        if (metal.id === "chrome") l = clamp((l * chromeGain - 0.5) * 1.45 + 0.5, 0, 1);
        if (metal.id === "black") l = l * 0.85;
        let [mr, mg, mb] = rampAt(metal.ramp, l);
        if (metal.id === "chrome") {
          mr = Math.min(255, mr * tint[0]);
          mg = Math.min(255, mg * tint[1]);
          mb = Math.min(255, mb * tint[2]);
        }
        or = lerp(or, mr, mm);
        og = lerp(og, mg, mm);
        ob = lerp(ob, mb, mm);
      }

      out[p] = or;
      out[p + 1] = og;
      out[p + 2] = ob;
    }
  }
  return out;
}

type LightKey = { exp: number; mul: [number, number, number]; lift: number; vig: number; sun: number };

const KEYS: LightKey[] = [
  { exp: 1.12, mul: [0.95, 1.0, 1.08], lift: 8, vig: 0.0, sun: 0.05 },
  { exp: 1.0, mul: [1.08, 0.98, 0.88], lift: 0, vig: 0.14, sun: 0.42 },
  { exp: 0.5, mul: [0.88, 0.9, 1.12], lift: 0, vig: 0.55, sun: 0 },
];

const IDENTITY: LightKey = { exp: 1, mul: [1, 1, 1], lift: 0, vig: 0, sun: 0 };

function lightKey(t: number): LightKey {
  const v = Math.min(LIGHT_MAX, Math.max(0, t));
  const i = Math.min(KEYS.length - 2, Math.floor(v));
  const f = v - i;
  const a = KEYS[i], b = KEYS[i + 1];
  return {
    exp: lerp(a.exp, b.exp, f),
    mul: [lerp(a.mul[0], b.mul[0], f), lerp(a.mul[1], b.mul[1], f), lerp(a.mul[2], b.mul[2], f)],
    lift: lerp(a.lift, b.lift, f),
    vig: lerp(a.vig, b.vig, f),
    sun: lerp(a.sun, b.sun, f),
  };
}

/**
 * Applies gain `g` to channel value `v`. Darkening is linear; brightening uses a
 * highlight shoulder so already-bright areas roll off instead of clipping to white.
 */
function tone(v: number, g: number): number {
  if (g <= 1) return v * g;
  return (v * g) / (1 + ((g - 1) * v) / 255);
}

/**
 * Grades the frame for `light`. With `native` set (the light a photo was shot at),
 * grading is relative to it, so `light === native` returns the photo untouched.
 */
export function lightPass(
  material: Uint8ClampedArray,
  W: number,
  H: number,
  light: number,
  opts: { native?: number; sun?: boolean } = {},
): ImageData {
  const t = lightKey(light);
  const b = opts.native === undefined ? IDENTITY : lightKey(opts.native);
  const k: LightKey = {
    exp: t.exp / b.exp,
    mul: [t.mul[0] / b.mul[0], t.mul[1] / b.mul[1], t.mul[2] / b.mul[2]],
    lift: t.lift - b.lift,
    vig: t.vig - b.vig,
    sun: opts.sun ? t.sun : 0,
  };
  const out = new ImageData(W, H);
  const o = out.data;
  const cx = W / 2, cy = H / 2, maxD = Math.hypot(cx, cy);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      const d = Math.hypot(x - cx, y - cy) / maxD;
      let f = k.exp * (1 - k.vig * smooth(0.25, 1, d));
      if (k.sun > 0) {
        const u = (x / W) * 0.9 - (y / H) * 0.55;
        const patch = smooth(0.0, 0.18, u) * (1 - smooth(0.5, 0.72, u));
        const bands = smooth(-0.2, 0.4, Math.sin(u * 46));
        f *= 1 + k.sun * (patch * bands * 0.55 - 0.3);
      }
      o[p] = clamp(tone(material[p], f * k.mul[0]) + k.lift * (1 - material[p] / 255));
      o[p + 1] = clamp(tone(material[p + 1], f * k.mul[1]) + k.lift * (1 - material[p + 1] / 255));
      o[p + 2] = clamp(tone(material[p + 2], f * k.mul[2]) + k.lift * (1 - material[p + 2] / 255));
      o[p + 3] = 255;
    }
  }
  return out;
}

/** Per-channel block averages of an image, `B` px per block. */
function blockMeans(d: Uint8ClampedArray, W: number, H: number, B: number) {
  const bw = Math.ceil(W / B), bh = Math.ceil(H / B);
  const sum = new Float32Array(bw * bh * 3), n = new Float32Array(bw * bh);
  for (let y = 0; y < H; y++) {
    const by = ((y / B) | 0) * bw;
    for (let x = 0; x < W; x++) {
      const b = by + ((x / B) | 0), p = (y * W + x) * 4;
      sum[b * 3] += d[p];
      sum[b * 3 + 1] += d[p + 1];
      sum[b * 3 + 2] += d[p + 2];
      n[b]++;
    }
  }
  for (let b = 0; b < n.length; b++) for (let c = 0; c < 3; c++) sum[b * 3 + c] /= n[b];
  return { sum, bw, bh };
}

/**
 * Relights `base` (shot at one light) to another light, using donor photo pairs of the same
 * scene shot at both lights. The smooth per-channel light change (`to / from`) is measured
 * on the donors and multiplied into `base`, carrying over sunbeams, shadows and the niche glow.
 */
export function relight(
  base: ImageData,
  donors: { from: ImageData; to: ImageData }[],
  opts: { gain?: [number, number, number]; metal?: Uint8ClampedArray } = {},
): ImageData {
  const gain = opts.gain ?? [1, 1, 1];
  const W = base.width, H = base.height, B = 8;
  let num: Float32Array | null = null, den: Float32Array | null = null, bw = 0, bh = 0;
  for (const { from, to } of donors) {
    const f = blockMeans(from.data, W, H, B), t = blockMeans(to.data, W, H, B);
    bw = f.bw;
    bh = f.bh;
    if (!num || !den) {
      num = t.sum;
      den = f.sum;
    } else {
      for (let i = 0; i < num.length; i++) {
        num[i] += t.sum[i];
        den[i] += f.sum[i];
      }
    }
  }
  // Split the light change into brightness and colour. Both are smoothed so the donors' own
  // texture (terrazzo flecks) doesn't print onto the target; colour is smoothed more.
  const nb = bw * bh;
  const lum = new Float32Array(nb), tint = new Float32Array(nb * 3);
  for (let b = 0; b < nb; b++) {
    const L = (v: Float32Array) => 0.3 * v[b * 3] + 0.59 * v[b * 3 + 1] + 0.11 * v[b * 3 + 2];
    lum[b] = Math.min(6, (L(num!) + 1) / (L(den!) + 1));
    for (let c = 0; c < 3; c++) tint[b * 3 + c] = (num![b * 3 + c] + 1) / (den![b * 3 + c] + 1) / lum[b];
  }
  const boxBlur = (src: Float32Array, ch: number, r: number) => {
    const out = new Float32Array(src.length);
    for (let y = 0; y < bh; y++)
      for (let x = 0; x < bw; x++)
        for (let c = 0; c < ch; c++) {
          let s = 0, n = 0;
          for (let dy = -r; dy <= r; dy++)
            for (let dx = -r; dx <= r; dx++) {
              const yy = y + dy, xx = x + dx;
              if (yy < 0 || yy >= bh || xx < 0 || xx >= bw) continue;
              s += src[(yy * bw + xx) * ch + c];
              n++;
            }
          out[(y * bw + x) * ch + c] = s / n;
        }
    return out;
  };
  const lumS = boxBlur(lum, 1, 1), tintS = boxBlur(tint, 3, 3);
  const ratio = new Float32Array(nb * 3);
  for (let b = 0; b < nb; b++) for (let c = 0; c < 3; c++) ratio[b * 3 + c] = lumS[b] * tintS[b * 3 + c];

  const out = new ImageData(W, H);
  const o = out.data, s = base.data;
  for (let y = 0; y < H; y++) {
    const gy = Math.min(bh - 1, Math.max(0, (y + 0.5) / B - 0.5));
    const y0 = gy | 0, y1 = Math.min(bh - 1, y0 + 1), fy = gy - y0;
    for (let x = 0; x < W; x++) {
      const gx = Math.min(bw - 1, Math.max(0, (x + 0.5) / B - 0.5));
      const x0 = gx | 0, x1 = Math.min(bw - 1, x0 + 1), fx = gx - x0;
      const a = (y0 * bw + x0) * 3, b = (y0 * bw + x1) * 3, c = (y1 * bw + x0) * 3, d = (y1 * bw + x1) * 3;
      const p = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) {
        const r = (ratio[a + k] * (1 - fx) + ratio[b + k] * fx) * (1 - fy) + (ratio[c + k] * (1 - fx) + ratio[d + k] * fx) * fy;
        o[p + k] = clamp(s[p + k] * r * gain[k]);
      }
      o[p + 3] = 255;
      // Fixtures are the same objects in every photo: where the metal mask covers pixels that
      // match the donor at the source light, take the donor's real fixture pixels instead.
      const mm = opts.metal ? opts.metal[y * W + x] / 255 : 0;
      if (mm > 0) {
        const df = donors[0].from.data, dt = donors[0].to.data;
        const dist = Math.abs(s[p] - df[p]) + Math.abs(s[p + 1] - df[p + 1]) + Math.abs(s[p + 2] - df[p + 2]);
        const w = mm * (1 - smooth(45, 110, dist));
        if (w > 0) for (let k = 0; k < 3; k++) o[p + k] = o[p + k] + (dt[p + k] - o[p + k]) * w;
      }
    }
  }
  return out;
}

/** Crossfades two same-size frames: `f` = 0 gives `a`, 1 gives `b`. */
export function blend(a: Uint8ClampedArray, b: Uint8ClampedArray, W: number, H: number, f: number): ImageData {
  const out = new ImageData(W, H);
  const o = out.data;
  if (f <= 0) o.set(a);
  else if (f >= 1) o.set(b);
  else for (let i = 0; i < o.length; i++) o[i] = a[i] + (b[i] - a[i]) * f;
  return out;
}

export function maskFromCanvas(c: HTMLCanvasElement): Uint8ClampedArray {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  const m = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3];
  return m;
}
