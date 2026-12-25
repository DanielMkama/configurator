import type { Pin } from "./config";

type Mode = "scene" | "tile" | "metal";

export type Sample = {
  id: string;
  name: string;
  width: number;
  height: number;
  pins: Pin[];
  svg: (mode: Mode) => string;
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

const walkIn: Sample = {
  id: "walk-in",
  name: "Walk-in shower",
  width: 1600,
  height: 1000,
  pins: [
    { id: "n", kind: "niche", x: 57, y: 37 },
    { id: "v", kind: "valve", x: 38.7, y: 52 },
    { id: "d", kind: "drain", x: 50, y: 91 },
  ],
  svg(mode) {
    const m = mode;
    const back = tileGrid(300, 0, 16, 14, 62.5, 62.5, m, 7);
    const left = `<g clip-path="url(#clipL)"><g transform="skewY(-25)">${tileGrid(0, 0, 5, 14, 60, 72, m, 11)}</g></g>`;
    const right = `<g clip-path="url(#clipR)"><g transform="translate(1300 0) skewY(25)">${tileGrid(0, -150, 5, 15, 60, 68, m, 13)}</g></g>`;
    const floor = `<g clip-path="url(#clipF)">${tileGrid(0, 850, 80, 8, 20, 20, m, 17, 2)}</g>`;
    const clips = `<defs>
      <clipPath id="clipL"><polygon points="0,0 300,0 300,860 0,1000"/></clipPath>
      <clipPath id="clipR"><polygon points="1300,0 1600,0 1600,1000 1300,860"/></clipPath>
      <clipPath id="clipF"><polygon points="0,1000 300,860 1300,860 1600,1000"/></clipPath>
    </defs>`;
    const shading =
      m === "scene"
        ? `<polygon points="0,0 300,0 300,860 0,1000" fill="url(#cornerL)"/>
           <polygon points="1300,0 1600,0 1600,1000 1300,860" fill="url(#cornerR)"/>
           <polygon points="0,1000 300,860 1300,860 1600,1000" fill="#000" opacity=".12"/>
           <rect x="300" y="0" width="1000" height="860" fill="url(#room)" opacity=".6"/>`
        : "";
    const f = (g: string) => metalFill(m, g);
    const fixtures = `
      <g${shadow(m)}>
        <circle cx="330" cy="70" r="15" fill="${f("url(#metalR)")}"/>
        <rect x="330" y="63" width="196" height="14" rx="7" fill="${f("url(#metalV)")}"/>
        <rect x="516" y="63" width="14" height="52" rx="7" fill="${f("url(#metalV)")}"/>
        <ellipse cx="523" cy="128" rx="86" ry="22" fill="${f("url(#metal)")}"/>
      </g>
      <g${shadow(m)}>
        <rect x="348" y="250" width="13" height="470" rx="6" fill="${f("url(#metalV)")}"/>
        <rect x="336" y="252" width="36" height="20" rx="6" fill="${f("url(#metal)")}"/>
        <rect x="336" y="698" width="36" height="20" rx="6" fill="${f("url(#metal)")}"/>
        <rect x="342" y="400" width="26" height="30" rx="5" fill="${f("url(#metal)")}"/>
        <path d="M368 412 L410 330" stroke="${f("url(#metalV)")}" stroke-width="14" stroke-linecap="round"/>
        <path d="M404 340 L424 300" stroke="${f("url(#metalV)")}" stroke-width="20" stroke-linecap="round"/>
        <path d="M368 430 C 395 520, 330 600, 330 760 C 330 900, 440 900, 420 760 C 405 650, 370 640, 361 720" fill="none" stroke="${f("url(#metalV)")}" stroke-width="7"/>
      </g>
      <g${shadow(m)}>
        <circle cx="620" cy="520" r="54" fill="${f("url(#metalR)")}"/>
        <circle cx="620" cy="510" r="20" fill="${f("url(#metal)")}"/>
        <rect x="613" y="510" width="14" height="82" rx="7" fill="${f("url(#metalV)")}"/>
      </g>
      <rect x="1296" y="0" width="12" height="862" fill="${f("url(#metalV)")}"/>
      <rect x="500" y="906" width="600" height="13" rx="2" fill="${f("url(#metal)")}"/>`;
    return wrap(
      1600,
      1000,
      m,
      clips + back + left + right + floor + shading + niche(780, 300, 290, 170, m) + fixtures,
    );
  },
};

const tub: Sample = {
  id: "tub",
  name: "Tub alcove",
  width: 1600,
  height: 1000,
  pins: [
    { id: "n", kind: "niche", x: 22, y: 38 },
    { id: "v", kind: "valve", x: 50, y: 42 },
  ],
  svg(mode) {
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
  },
};

export const SAMPLES: Sample[] = [walkIn, tub];
export const sampleById = (id: string) => SAMPLES.find((s) => s.id === id);

export const svgUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
