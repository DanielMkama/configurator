export type TileId = "terracotta" | "sage" | "ochre" | "terrazzo";
export type MetalId = "brass" | "black" | "chrome";
export type PinKind = "niche" | "valve" | "drain" | "note";

export type Tile = {
  id: TileId;
  name: string;
  spec: string;
  base: [number, number, number];
  grout: [number, number, number];
  variation: number;
  speckle?: boolean;
  prompt: string;
};

export type Metal = {
  id: MetalId;
  name: string;
  swatch: string;
  ramp: [number, number, number][];
  prompt: string;
};

export const TILES: Tile[] = [
  {
    id: "terracotta",
    name: "Terracotta",
    spec: "100 × 100 mm, unglazed, matte",
    base: [184, 106, 78],
    grout: [214, 190, 172],
    variation: 0.09,
    prompt: "handmade unglazed matte terracotta tiles, 100x100 mm, warm clay red with subtle tone variation, light grout",
  },
  {
    id: "sage",
    name: "Sage",
    spec: "100 × 100 mm, glazed, satin",
    base: [128, 142, 124],
    grout: [196, 200, 190],
    variation: 0.07,
    prompt: "satin glazed sage green zellige-style tiles, 100x100 mm, soft grey-green with gentle glaze variation, pale grout",
  },
  {
    id: "ochre",
    name: "Ochre",
    spec: "100 × 100 mm, glazed, gloss",
    base: [204, 140, 62],
    grout: [222, 200, 160],
    variation: 0.08,
    prompt: "glossy glazed ochre yellow-orange tiles, 100x100 mm, rich mustard tone with subtle variation, cream grout",
  },
  {
    id: "terrazzo",
    name: "Terrazzo",
    spec: "600 × 600 mm, honed, matte",
    base: [218, 208, 194],
    grout: [200, 190, 178],
    variation: 0.03,
    speckle: true,
    prompt: "honed matte terrazzo tiles, 600x600 mm, warm off-white base with small chips of rust, grey and charcoal stone",
  },
];

export const METALS: Metal[] = [
  {
    id: "brass",
    name: "Brushed brass",
    swatch: "#b8975d",
    ramp: [[52, 36, 14], [128, 96, 48], [184, 151, 93], [236, 214, 160]],
    prompt: "brushed brass",
  },
  {
    id: "black",
    name: "Matte black",
    swatch: "#1d1d1f",
    ramp: [[10, 10, 11], [24, 24, 26], [44, 44, 47], [96, 96, 100]],
    prompt: "matte black",
  },
  {
    id: "chrome",
    name: "Polished chrome",
    swatch: "#d4d8dc",
    ramp: [[44, 45, 47], [124, 126, 129], [204, 206, 209], [255, 255, 255]],
    prompt: "polished chrome",
  },
];

export const LIGHT_STOPS = [
  { value: 0, name: "Morning", prompt: "soft cool morning daylight, bright and even" },
  { value: 1, name: "Late afternoon", prompt: "warm low late-afternoon sun casting long diagonal light across the wall" },
  { value: 2, name: "Night", prompt: "night time, dim warm artificial light, deep shadows" },
] as const;

export const LIGHT_MAX = 2;

export function lightName(v: number) {
  return LIGHT_STOPS.reduce((a, b) => (Math.abs(b.value - v) < Math.abs(a.value - v) ? b : a)).name;
}

export type Pin = { id: string; kind: PinKind; x: number; y: number; note?: string };

export type Dims = {
  nicheW: number;
  nicheH: number;
  nicheD: number;
  rail: number;
  head: number;
  drain: number;
};

export const DEFAULT_DIMS: Dims = { nicheW: 600, nicheH: 300, nicheD: 90, rail: 900, head: 250, drain: 800 };

export type Config = {
  photo: string;
  tile: TileId;
  metal: MetalId;
  light: number;
  pins: Pin[];
  dims: Dims;
};

export const tileById = (id: TileId) => TILES.find((t) => t.id === id)!;
export const metalById = (id: MetalId) => METALS.find((m) => m.id === id)!;

const r1 = (n: number) => Math.round(n * 10) / 10;

export function encodeHash(c: Config): string {
  const p = new URLSearchParams();
  p.set("photo", c.photo);
  p.set("tile", c.tile);
  p.set("metal", c.metal);
  p.set("light", String(Math.round(c.light * 100) / 100));
  if (c.pins.length) {
    p.set("pins", c.pins.map((pin) => `${pin.kind}:${r1(pin.x)},${r1(pin.y)}`).join("|"));
  } else {
    p.set("pins", "none");
  }
  const d = c.dims;
  p.set("niche", `${d.nicheW}x${d.nicheH}x${d.nicheD}`);
  p.set("rail", String(d.rail));
  p.set("head", String(d.head));
  p.set("drain", String(d.drain));
  return p.toString().replace(/%7C/g, "|").replace(/%3A/g, ":").replace(/%2C/g, ",");
}

const num = (s: string | null, lo: number, hi: number) => {
  if (s == null) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined;
};

export type HashState = Partial<Omit<Config, "dims">> & { dims?: Partial<Dims> };

export function decodeHash(hash: string): HashState {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const out: HashState = {};
  const photo = p.get("photo");
  if (photo) out.photo = photo;
  const tile = p.get("tile");
  if (TILES.some((t) => t.id === tile)) out.tile = tile as TileId;
  const metal = p.get("metal");
  if (METALS.some((m) => m.id === metal)) out.metal = metal as MetalId;
  const light = num(p.get("light"), 0, LIGHT_MAX);
  if (light !== undefined) out.light = light;

  const pins = p.get("pins");
  if (pins === "none") out.pins = [];
  else if (pins) {
    out.pins = pins
      .split("|")
      .map((s, i) => {
        const m = s.match(/^(niche|valve|drain|note):([\d.]+),([\d.]+)$/);
        if (!m) return null;
        return { id: `p${i}`, kind: m[1] as PinKind, x: Math.min(100, +m[2]), y: Math.min(100, +m[3]) };
      })
      .filter((x): x is Pin => x !== null);
  }

  const dims: Partial<Dims> = {};
  const niche = p.get("niche")?.split("x");
  if (niche?.length === 3) {
    dims.nicheW = num(niche[0], 100, 3000);
    dims.nicheH = num(niche[1], 100, 3000);
    dims.nicheD = num(niche[2], 40, 300);
  }
  dims.rail = num(p.get("rail"), 300, 2000);
  dims.head = num(p.get("head"), 100, 600);
  dims.drain = num(p.get("drain"), 300, 2400);
  out.dims = Object.fromEntries(Object.entries(dims).filter(([, v]) => v !== undefined));
  return out;
}
