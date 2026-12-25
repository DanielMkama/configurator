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
        if (metal.id === "chrome") l = clamp((l - 0.5) * 1.5 + 0.5, 0, 1);
        if (metal.id === "black") l = l * 0.85;
        const [mr, mg, mb] = rampAt(metal.ramp, l);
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
      o[p] = clamp(material[p] * f * k.mul[0] + k.lift);
      o[p + 1] = clamp(material[p + 1] * f * k.mul[1] + k.lift);
      o[p + 2] = clamp(material[p + 2] * f * k.mul[2] + k.lift);
      o[p + 3] = 255;
    }
  }
  return out;
}

export function maskFromCanvas(c: HTMLCanvasElement): Uint8ClampedArray {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  const m = new Uint8ClampedArray(c.width * c.height);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3];
  return m;
}
