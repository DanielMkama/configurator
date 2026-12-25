import type { MetalId, Pin, TileId } from "./config";

type Mode = "scene" | "tile" | "metal";

export type Sample = {
  id: string;
  name: string;
  width: number;
  height: number;
  pins: Pin[];
  /** Base photo, used for compare "before" and for tiles without their own photo. */
  image: string;
  /** Pre-shot photos per tile: shown as-is instead of recolouring. */
  variants?: Partial<Record<TileId, string>>;
  /** Metal finish and light value the photos were shot with; these render unmodified. */
  nativeMetal?: MetalId;
  nativeLight?: number;
  sun?: boolean;
  /**
   * Real photos of one tile at each light stop (Morning, Late afternoon, Night). The slider
   * crossfades between them. Tiles without a set are relit from their `variants` photo
   * (shot at Night) using the light change measured on the tiles that have one.
   */
  lightSets?: Partial<Record<TileId, [string, string, string]>>;
  /** Per-channel correction for relit Morning / Late afternoon frames, matched to reference shots. */
  relightGain?: Partial<Record<TileId, [number, number, number]>>;
  /** Close-up framing per detail section: centre and visible width, in image pixels. */
  focus?: Partial<Record<"niche" | "valve" | "drain", { x: number; y: number; w: number }>>;
  /** Dedicated close-up photos per section and tile, shot in the native metal and morning light. */
  closeUps?: Partial<Record<"niche" | "valve" | "drain", Partial<Record<TileId, string>>>>;
  mask: (kind: "tile" | "metal") => string;
};

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function tileGrid(
  x0: number,
  y0: number,
  cols: number,
  rows: number,
  w: number,
  h: number,
  mode: Mode,
  seed: number,
  grout = 3,
) {
  if (mode !== "scene") return `<rect x="${x0}" y="${y0}" width="${cols * w}" height="${rows * h}" fill="${mode === "tile" ? "#fff" : "#000"}"/>`;
  const rand = rng(seed);
  let s = `<rect x="${x0}" y="${y0}" width="${cols * w}" height="${rows * h}" fill="#bdb6ab"/>`;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v = Math.round(226 + (rand() - 0.5) * 14);
      const g = Math.round(v - 4 + rand() * 3);
      const b = Math.round(v - 10 + rand() * 3);
      s += `<rect x="${x0 + c * w + grout / 2}" y="${y0 + r * h + grout / 2}" width="${w - grout}" height="${h - grout}" rx="1.5" fill="rgb(${v},${g},${b})"/>`;
    }
  }
  return s;
}

const metalFill = (mode: Mode, gradient = "url(#metal)") =>
  mode === "scene" ? gradient : mode === "metal" ? "#fff" : "#000";
const shadow = (mode: Mode) => (mode === "scene" ? ` filter="url(#drop)"` : "");

function defs(mode: Mode) {
  if (mode !== "scene") return "";
  return `<defs>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9a9da2"/><stop offset=".45" stop-color="#e4e6e9"/>
      <stop offset=".7" stop-color="#a9acb1"/><stop offset="1" stop-color="#707378"/>
    </linearGradient>
    <linearGradient id="metalV" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#7c7f84"/><stop offset=".5" stop-color="#eceef0"/><stop offset="1" stop-color="#85888d"/>
    </linearGradient>
    <radialGradient id="metalR" cx=".38" cy=".32" r=".75">
      <stop offset="0" stop-color="#f2f3f5"/><stop offset=".55" stop-color="#b2b5ba"/><stop offset="1" stop-color="#6b6e73"/>
    </radialGradient>
    <linearGradient id="nicheShade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity=".42"/><stop offset=".35" stop-color="#000" stop-opacity=".18"/>
      <stop offset="1" stop-color="#000" stop-opacity=".05"/>
    </linearGradient>
    <radialGradient id="room" cx=".55" cy=".45" r=".8">
      <stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/>
    </radialGradient>
    <linearGradient id="cornerL" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".22"/>
    </linearGradient>
    <linearGradient id="cornerR" x1="1" y1="0" x2="0" y2="0">
      <stop offset="0" stop-color="#000" stop-opacity=".02"/><stop offset="1" stop-color="#000" stop-opacity=".16"/>
    </linearGradient>
    <linearGradient id="bottle" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2a1608"/><stop offset=".35" stop-color="#5a3216"/><stop offset="1" stop-color="#1c0e05"/>
    </linearGradient>
    <linearGradient id="porcelain" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbfaf8"/><stop offset="1" stop-color="#d9d6d0"/>
    </linearGradient>
    <filter id="drop" x="-30%" y="-30%" width="160%" height="160%">
      <feDropShadow dx="6" dy="10" stdDeviation="7" flood-color="#000" flood-opacity=".28"/>
    </filter>
  </defs>`;
}

function wrap(w: number, h: number, mode: Mode, body: string) {
  const bg = mode === "scene" ? "#d8d2c8" : "#000";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${defs(mode)}<rect width="${w}" height="${h}" fill="${bg}"/>${body}</svg>`;
}

function niche(x: number, y: number, w: number, h: number, mode: Mode) {
  const fill = (scene: string) => (mode === "scene" ? scene : "#000");
  const items =
    mode === "metal"
      ? ""
      : `<rect x="${x + 36}" y="${y + h - 104}" width="34" height="96" rx="7" fill="${fill("url(#bottle)")}"/>
         <rect x="${x + 45}" y="${y + h - 124}" width="16" height="24" rx="3" fill="${fill("#120904")}"/>
         <rect x="${x + 84}" y="${y + h - 88}" width="30" height="80" rx="6" fill="${fill("url(#bottle)")}"/>
         <rect x="${x + 92}" y="${y + h - 106}" width="14" height="20" rx="3" fill="${fill("#120904")}"/>
         <rect x="${x + 128}" y="${y + h - 22}" width="56" height="16" rx="3" fill="${fill("#e3d6c1")}"/>`;
  const shade = mode === "scene" ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#nicheShade)"/>` : "";
  const trim = `<rect x="${x - 5}" y="${y - 5}" width="${w + 10}" height="${h + 10}" fill="none" stroke="${metalFill(mode)}" stroke-width="9"/>`;
  return shade + items + trim;
}

const WALK_W = 2048;
const WALK_H = 1152;

function walkInMetal(fill: string) {
  return `
    <ellipse cx="529" cy="85" rx="11" ry="21" fill="${fill}"/>
    <path d="M536 85 L772 85 Q791 85 791 104 L791 138" fill="none" stroke="${fill}" stroke-width="16" stroke-linecap="round"/>
    <ellipse cx="788" cy="157" rx="73" ry="24" fill="${fill}"/>
    <rect x="548" y="228" width="16" height="414" rx="6" fill="${fill}"/>
    <rect x="518" y="243" width="52" height="34" rx="10" fill="${fill}"/>
    <rect x="518" y="606" width="52" height="36" rx="10" fill="${fill}"/>
    <rect x="536" y="422" width="52" height="36" rx="8" fill="${fill}"/>
    <path d="M580 434 L618 310" stroke="${fill}" stroke-width="26" stroke-linecap="round"/>
    <path d="M572 455 C 576 600, 594 760, 590 860 C 586 906, 550 916, 538 880 C 528 830, 542 720, 546 640" fill="none" stroke="${fill}" stroke-width="14"/>
    <circle cx="808" cy="584" r="49" fill="${fill}"/>
    <rect x="799" y="590" width="10" height="64" rx="5" fill="${fill}"/>
    <rect x="1026" y="362" width="355" height="209" fill="none" stroke="${fill}" stroke-width="10"/>
    <rect x="1022" y="562" width="364" height="15" fill="${fill}"/>
    <rect x="1681" y="0" width="15" height="${WALK_H}" fill="${fill}"/>
    <polygon points="628,1074 1416,1074 1418,1090 626,1090" fill="${fill}"/>`;
}

const walkInVariants: Record<TileId, string> = {
  terracotta: "/samples/walk-in-terracotta.jpg",
  sage: "/samples/walk-in-sage.jpg",
  ochre: "/samples/walk-in-ochre.jpg",
  terrazzo: "/samples/walk-in-terrazzo.jpg",
};

const walkIn: Sample = {
  id: "walk-in",
  name: "Walk-in shower",
  width: WALK_W,
  height: WALK_H,
  pins: [
    { id: "n", kind: "niche", x: 58.8, y: 40.5 },
    { id: "v", kind: "valve", x: 39.5, y: 52 },
    { id: "d", kind: "drain", x: 49.9, y: 93.9 },
  ],
  image: walkInVariants.terracotta,
  variants: walkInVariants,
  lightSets: {
    terrazzo: ["/samples/walk-in-terrazzo-day.jpg", "/samples/walk-in-terrazzo-golden.jpg", "/samples/walk-in-terrazzo-night.jpg"],
    ochre: ["/samples/walk-in-ochre-day.jpg", "/samples/walk-in-ochre-golden.jpg", "/samples/walk-in-ochre-night.jpg"],
  },
  nativeMetal: "brass",
  nativeLight: 2,
  relightGain: { terracotta: [0.87, 0.87, 0.86], sage: [0.85, 0.77, 0.71] },
  focus: {
    niche: { x: 1204, y: 468, w: 575 },
    valve: { x: 754, y: 555, w: 447 },
    drain: { x: 1022, y: 1060, w: 700 },
  },
  closeUps: {
    niche: { terrazzo: "/samples/closeup-niche-terrazzo.jpg" },
    drain: { terrazzo: "/samples/closeup-drain-terrazzo.jpg" },
  },
  mask(kind) {
    const body =
      kind === "metal"
        ? walkInMetal("#fff")
        : `<rect width="${WALK_W}" height="${WALK_H}" fill="#fff"/>${walkInMetal("#000")}
           <rect x="1058" y="466" width="50" height="104" rx="8" fill="#000"/>
           <rect x="1113" y="478" width="42" height="92" rx="8" fill="#000"/>
           <rect x="1170" y="544" width="62" height="26" rx="3" fill="#000"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WALK_W}" height="${WALK_H}" viewBox="0 0 ${WALK_W} ${WALK_H}"><rect width="${WALK_W}" height="${WALK_H}" fill="#000"/>${body}</svg>`;
  },
};

function tubSvg(mode: Mode) {
  const m = mode;
    const f = (g: string) => metalFill(m, g);
    const wall = tileGrid(0, 0, 20, 10, 80, 80, m, 23);
    const shading =
      m === "scene"
        ? `<rect width="1600" height="720" fill="url(#room)"/>
           <polygon points="1050,0 1600,0 1600,720 700,720" fill="#fff4e0" opacity=".12"/>`
        : "";
    const tubBody =
      m === "scene"
        ? `<rect x="-10" y="700" width="1620" height="44" rx="20" fill="url(#porcelain)"/>
           <rect x="0" y="736" width="1600" height="264" fill="url(#porcelain)"/>
           <rect x="0" y="736" width="1600" height="18" fill="#000" opacity=".08"/>`
        : `<rect x="-10" y="700" width="1620" height="300" fill="#000"/>`;
    const fixtures = `
      <g${shadow(m)}>
        <circle cx="800" cy="40" r="16" fill="${f("url(#metalR)")}"/>
        <rect x="793" y="40" width="14" height="70" rx="7" fill="${f("url(#metalV)")}"/>
        <ellipse cx="800" cy="122" rx="74" ry="18" fill="${f("url(#metal)")}"/>
      </g>
      <g${shadow(m)}>
        <circle cx="800" cy="420" r="48" fill="${f("url(#metalR)")}"/>
        <circle cx="800" cy="412" r="18" fill="${f("url(#metal)")}"/>
        <rect x="793" y="412" width="14" height="72" rx="7" fill="${f("url(#metalV)")}"/>
      </g>
      <g${shadow(m)}>
        <rect x="782" y="575" width="36" height="22" rx="6" fill="${f("url(#metal)")}"/>
        <rect x="790" y="585" width="20" height="70" rx="8" fill="${f("url(#metalV)")}"/>
      </g>
      <g${shadow(m)}>
        <rect x="1180" y="300" width="300" height="11" rx="5" fill="${f("url(#metalV)")}"/>
        <rect x="1176" y="290" width="16" height="30" rx="4" fill="${f("url(#metal)")}"/>
        <rect x="1468" y="290" width="16" height="30" rx="4" fill="${f("url(#metal)")}"/>
      </g>`;
  return wrap(1600, 1000, m, wall + shading + niche(200, 300, 260, 180, m) + tubBody + fixtures);
}

const tub: Sample = {
  id: "tub",
  name: "Tub alcove",
  width: 1600,
  height: 1000,
  pins: [
    { id: "n", kind: "niche", x: 22, y: 38 },
    { id: "v", kind: "valve", x: 50, y: 42 },
  ],
  image: svgUrl(tubSvg("scene")),
  sun: true,
  mask: (kind) => tubSvg(kind),
};

export const SAMPLES: Sample[] = [walkIn, tub];
export const sampleById = (id: string) => SAMPLES.find((s) => s.id === id);

export function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
