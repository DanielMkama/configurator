import "server-only";
import { lightName, LIGHT_STOPS, metalById, tileById } from "../config";
import { openaiProvider } from "./openai";
import type { ApplyInput, ImageEditProvider } from "./types";

const PROVIDERS: Record<string, ImageEditProvider> = { openai: openaiProvider };

export function activeProvider(): ImageEditProvider | null {
  const p = PROVIDERS[process.env.IMAGE_PROVIDER || "openai"];
  return p?.isConfigured() ? p : null;
}

export function buildPrompt(input: ApplyInput) {
  const tile = tileById(input.tile);
  const metal = metalById(input.metal);
  const light = LIGHT_STOPS.find((s) => s.name === lightName(input.light))!;
  const d = input.dims;
  return [
    "Photorealistic interior renovation edit of this exact bathroom photo.",
    `Re-tile the ${input.maskDataUrl ? "masked" : "wall and floor tiled"} surfaces with ${tile.prompt}.`,
    `All shower fixtures, trim, niche edging and drain become ${metal.prompt}.`,
    `Lighting: ${light.prompt}.`,
    d ? `The recessed niche is about ${d.nicheW}x${d.nicheH} mm; the linear drain about ${d.drain} mm long.` : "",
    "Keep the camera angle, room geometry, layout, objects and everything outside the edited areas unchanged.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const m = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!m) throw new Error("Invalid data URL");
  return new Blob([Buffer.from(m[2], "base64")], { type: m[1] });
}
