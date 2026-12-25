import type { ImageEditProvider } from "./types";

export const openaiProvider: ImageEditProvider = {
  id: "openai",
  isConfigured: () => Boolean(process.env.OPENAI_API_KEY),
  async edit({ image, mask, prompt }) {
    const form = new FormData();
    form.set("model", process.env.OPENAI_IMAGE_MODEL || "gpt-image-1");
    form.set("prompt", prompt);
    form.set("size", "auto");
    form.set("image", image, "image.png");
    if (mask) form.set("mask", mask, "mask.png");

    const res = await fetch("https://api.openai.com/v1/images/edits", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      body: form,
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || `OpenAI request failed (${res.status})`);
    const b64 = json?.data?.[0]?.b64_json;
    if (!b64) throw new Error("OpenAI returned no image");
    return b64 as string;
  },
};
