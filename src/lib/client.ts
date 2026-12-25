import type { ApplyInput } from "./providers/types";

export type ApplyResult = { mode: "generated"; imageBase64: string; provider: string } | { mode: "preview" };

export async function applyMaterialConfig(input: ApplyInput): Promise<ApplyResult> {
  const res = await fetch("/api/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 501) return { mode: "preview" };
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

export async function getProvider(): Promise<string | null> {
  try {
    const res = await fetch("/api/apply");
    return (await res.json()).provider ?? null;
  } catch {
    return null;
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image"));
    img.src = src;
  });
}

export function makeCanvas(w: number, h: number) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

export function fitSize(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h));
  return { w: Math.round(w * s), h: Math.round(h * s) };
}

/** Converts a black/white mask image into a white-on-transparent alpha mask canvas. */
export function alphaMaskFromImage(img: HTMLImageElement, w: number, h: number) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < d.data.length; i += 4) {
    d.data[i + 3] = d.data[i];
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 255;
  }
  ctx.putImageData(d, 0, 0);
  return c;
}

/** Edit mask in the image-edit API convention: painted areas transparent, the rest opaque. */
export function editMaskDataUrl(masks: HTMLCanvasElement[]): string | undefined {
  const { width: w, height: h } = masks[0];
  const c = makeCanvas(w, h);
  const ctx = c.getContext("2d")!;
  for (const m of masks) ctx.drawImage(m, 0, 0);
  const d = ctx.getImageData(0, 0, w, h);
  let painted = 0;
  for (let i = 0; i < d.data.length; i += 4) {
    const a = d.data[i + 3];
    if (a > 0) painted++;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = 0;
    d.data[i + 3] = 255 - a;
  }
  if (!painted) return undefined;
  ctx.putImageData(d, 0, 0);
  return c.toDataURL("image/png");
}

export function isMaskEmpty(c: HTMLCanvasElement) {
  const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return false;
  return true;
}

const DB = "shower-configurator";
const STORE = "kv";

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function idbSet(key: string, value: unknown) {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction(STORE).objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}
