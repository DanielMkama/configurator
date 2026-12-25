import { DEFAULT_DIMS, LIGHT_MAX, METALS, TILES, type Dims } from "@/lib/config";
import { activeProvider, buildPrompt, dataUrlToBlob } from "@/lib/providers";
import type { ApplyInput } from "@/lib/providers/types";

const MAX_BYTES = 25 * 1024 * 1024;

export async function GET() {
  return Response.json({ provider: activeProvider()?.id ?? null });
}

export async function POST(request: Request) {
  const provider = activeProvider();
  if (!provider) {
    return Response.json({ mode: "preview", error: "No image provider configured" }, { status: 501 });
  }

  const raw = await request.text();
  if (raw.length > MAX_BYTES) return Response.json({ error: "Image too large" }, { status: 413 });

  let body: ApplyInput;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const { imageBase64, tile, metal, light, maskDataUrl } = body;
  if (
    typeof imageBase64 !== "string" ||
    !TILES.some((t) => t.id === tile) ||
    !METALS.some((m) => m.id === metal) ||
    typeof light !== "number" ||
    light < 0 ||
    light > LIGHT_MAX ||
    (maskDataUrl !== undefined && typeof maskDataUrl !== "string")
  ) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }
  const dims: Dims = { ...DEFAULT_DIMS };
  for (const k of Object.keys(DEFAULT_DIMS) as (keyof Dims)[]) {
    const v = body.dims?.[k];
    if (typeof v === "number" && Number.isFinite(v)) dims[k] = Math.round(v);
  }

  try {
    const image = dataUrlToBlob(imageBase64);
    const mask = maskDataUrl ? dataUrlToBlob(maskDataUrl) : undefined;
    const prompt = buildPrompt({ imageBase64, tile, metal, light, maskDataUrl, dims });
    const b64 = await provider.edit({ image, mask, prompt });
    return Response.json({ mode: "generated", provider: provider.id, imageBase64: `data:image/png;base64,${b64}` });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Generation failed" }, { status: 502 });
  }
}
