"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  DEFAULT_DIMS,
  LIGHT_MAX,
  decodeHash,
  encodeHash,
  metalById,
  tileById,
  type Config,
  type Dims,
} from "@/lib/config";
import type { Section } from "@/lib/details";
import { blend, lightPass, maskFromCanvas, materialPass, relight } from "@/lib/preview";
import { SAMPLES, sampleById, svgUrl, type Sample } from "@/lib/samples";
import {
  alphaMaskFromImage,
  applyMaterialConfig,
  editMaskDataUrl,
  fitSize,
  getProvider,
  idbGet,
  idbSet,
  loadImage,
  makeCanvas,
} from "@/lib/client";
import { Inspector } from "./Inspector";
import { Stage, PIN_INFO, type Mode } from "./Stage";

const WORK_MAX = 2048;
const DEFAULTS: Omit<Config, "photo" | "pins"> = { tile: "terracotta", metal: "brass", light: 1.44, dims: DEFAULT_DIMS };

type Photo = { id: string; name: string; src: string };
type Stored = { blob: Blob; name: string; tile?: string; metal?: string };

export function Configurator() {
  const [config, setConfig] = useState<Config>({ ...DEFAULTS, photo: SAMPLES[0].id, pins: SAMPLES[0].pins });
  const [ready, setReady] = useState(false);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [maskVersion, setMaskVersion] = useState(0);
  const [output, setOutput] = useState<ImageData | null>(null);
  const [mode, setMode] = useState<Mode>("view");
  const [open, setOpen] = useState<Section[]>([]);
  const [provider, setProvider] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState<{ src: string; key: string; provider: string } | null>(null);
  const [note, setNote] = useState<{ text: string; tone: "info" | "error" } | null>(null);
  const [copied, setCopied] = useState(false);

  const srcCanvas = useRef<HTMLCanvasElement | null>(null);
  const srcData = useRef<ImageData | null>(null);
  const masks = useRef<{ tile: HTMLCanvasElement; metal: HTMLCanvasElement } | null>(null);
  const material = useRef<{ key: string; data: Uint8ClampedArray } | null>(null);
  /** Per-light-stop frames after the metal pass, for samples with light photo sets. */
  const stopMaterial = useRef<{ key: string; frames: Uint8ClampedArray[] } | null>(null);
  /** Morning / Late afternoon / Night frames per tile (real or relit). */
  const stopFrames = useRef(new Map<string, ImageData[]>());
  const uploadBlob = useRef<Blob | null>(null);
  const variants = useRef(new Map<string, ImageData>());
  const [variantVersion, setVariantVersion] = useState(0);
  const loadToken = useRef(0);

  /**
   * Morning, Late afternoon and Night frames for a tile: its own photos when the sample has
   * them, else its Night photo relit with the light change measured on the tiles that do.
   * Null until the needed photos have loaded.
   */
  const lightStops = (sample: Sample, tile: string): ImageData[] | null => {
    const cacheKey = `${sample.id}|${tile}`;
    const hit = stopFrames.current.get(cacheKey);
    if (hit) return hit;
    const sets = sample.lightSets;
    if (!sets) return null;
    const get = (urls: readonly string[]) => {
      const frames = urls.map((u) => variants.current.get(u));
      return frames.every(Boolean) ? (frames as ImageData[]) : null;
    };
    const own = sets[tile as keyof typeof sets];
    let frames = own ? get(own) : null;
    if (!own) {
      const nightUrl = sample.variants?.[tile as keyof typeof sets];
      const night = nightUrl ? variants.current.get(nightUrl) : undefined;
      const donors = Object.values(sets).map((u) => get(u!));
      if (!night || donors.some((d) => !d)) return null;
      const metal = masks.current ? maskFromCanvas(masks.current.metal) : undefined;
      const gain = sample.relightGain?.[tile as keyof typeof sets];
      const to = (i: number) => relight(night, donors.map((d) => ({ from: d![2], to: d![i] })), { gain, metal });
      frames = [to(0), to(1), night];
    }
    if (frames) stopFrames.current.set(cacheKey, frames);
    return frames;
  };
  const fileInput = useRef<HTMLInputElement>(null);

  const loadPhoto = useCallback(async (id: string, stored?: Stored) => {
    const token = ++loadToken.current;
    const sample = sampleById(id);
    let src: string, name: string;
    if (sample) {
      src = sample.image;
      name = sample.name;
    } else if (stored) {
      src = URL.createObjectURL(stored.blob);
      name = stored.name;
      uploadBlob.current = stored.blob;
    } else return false;

    const img = await loadImage(src);
    if (token !== loadToken.current) return false;
    const { w, h } = fitSize(img.naturalWidth || img.width, img.naturalHeight || img.height, WORK_MAX);
    const c = makeCanvas(w, h);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);

    let tile: HTMLCanvasElement, metal: HTMLCanvasElement;
    if (sample) {
      const [ti, mi] = await Promise.all([loadImage(svgUrl(sample.mask("tile"))), loadImage(svgUrl(sample.mask("metal")))]);
      tile = alphaMaskFromImage(ti, w, h);
      metal = alphaMaskFromImage(mi, w, h);
    } else {
      tile = makeCanvas(w, h);
      metal = makeCanvas(w, h);
      for (const [canvas, url] of [
        [tile, stored?.tile],
        [metal, stored?.metal],
      ] as const) {
        if (url) canvas.getContext("2d")!.drawImage(await loadImage(url), 0, 0, w, h);
      }
    }
    if (token !== loadToken.current) return false;

    srcCanvas.current = c;
    srcData.current = ctx.getImageData(0, 0, w, h);
    masks.current = { tile, metal };
    material.current = null;
    stopMaterial.current = null;
    setPhoto((prev) => {
      if (prev?.src.startsWith("blob:") && prev.src !== src) URL.revokeObjectURL(prev.src);
      return { id: sample ? sample.id : "upload", name, src };
    });
    setSize({ w, h });
    setPhotoVersion((v) => v + 1);
    setMaskVersion((v) => v + 1);
    setGenerated(null);

    const urls = [...Object.values(sample?.variants ?? {}), ...Object.values(sample?.lightSets ?? {}).flat()];
    for (const url of urls) {
      if (variants.current.has(url)) continue;
      loadImage(url).then((v) => {
        const vc = makeCanvas(w, h);
        const vctx = vc.getContext("2d", { willReadFrequently: true })!;
        vctx.drawImage(v, 0, 0, w, h);
        variants.current.set(url, vctx.getImageData(0, 0, w, h));
        setVariantVersion((n) => n + 1);
      });
    }
    return true;
  }, []);

  // Initial load from the URL hash; runs once even under StrictMode so a pending upload restore isn't cancelled.
  const didInit = useRef(false);
  useEffect(() => {
    if (didInit.current) return;
    didInit.current = true;
    (async () => {
      const h = decodeHash(location.hash);
      let photoId = h.photo && (sampleById(h.photo) || h.photo === "upload") ? h.photo : SAMPLES[0].id;
      let ok = false;
      if (photoId === "upload") {
        const stored = await idbGet<Stored>("upload").catch(() => undefined);
        ok = stored ? await loadPhoto("upload", stored) : false;
        if (!ok) {
          setNote({ text: "The shared link used an uploaded photo that isn't on this device — showing a sample instead.", tone: "info" });
          photoId = SAMPLES[0].id;
        }
      }
      if (!ok) await loadPhoto(photoId);
      const defaultPins = sampleById(photoId)?.pins ?? [];
      setConfig((c) => ({
        ...c,
        ...h,
        photo: photoId,
        pins: h.pins ?? defaultPins,
        dims: { ...DEFAULT_DIMS, ...h.dims },
      }));
      setReady(true);
    })();
    getProvider().then(setProvider);
  }, [loadPhoto]);

  // Keep the hash in sync, and follow hash edits (pasted links, back/forward).
  useEffect(() => {
    if (!ready) return;
    const next = `#${encodeHash(config)}`;
    if (location.hash !== next) history.replaceState(null, "", next);
  }, [config, ready]);

  useEffect(() => {
    const onHash = () => {
      const h = decodeHash(location.hash);
      setConfig((c) => {
        if (`#${encodeHash(c)}` === location.hash) return c;
        if (h.photo && h.photo !== c.photo && sampleById(h.photo)) loadPhoto(h.photo);
        return { ...c, ...h, photo: h.photo && sampleById(h.photo) ? h.photo : c.photo, pins: h.pins ?? c.pins, dims: { ...c.dims, ...h.dims } };
      });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [loadPhoto]);

  // Close-ups frame one detail at the current light; a dedicated close-up photo is
  // used when one exists for this tile in the photo's native metal.
  const section = open[0];
  // Zooming keeps the current light; only the framing changes.
  const effectiveLight = config.light;
  const closeUp = (() => {
    if (!section || !size) return null;
    const sample = photo ? sampleById(photo.id) : undefined;
    let f = sample?.focus?.[section];
    if (!f) {
      const pin = config.pins.find((p) => PIN_INFO[p.kind].section === section);
      if (!pin) return null;
      f = { x: (pin.x / 100) * (sample?.width ?? size.w), y: (pin.y / 100) * (sample?.height ?? size.h), w: (sample?.width ?? size.w) * 0.4 };
    }
    const W = sample?.width ?? size.w, H = sample?.height ?? size.h;
    // Close-up photos were shot in morning light, so they only stand in for the zoom at Morning.
    const photoUrl = config.metal === sample?.nativeMetal && config.light < 0.05 ? sample?.closeUps?.[section]?.[config.tile] : undefined;
    return { cx: f.x / W, cy: f.y / H, fw: f.w / W, photo: photoUrl };
  })();

  // Preview render: a sample's own per-tile photo is used as-is when it has one; otherwise
  // tile/metal are recoloured. The material pass is cached; the light pass reruns on slider moves.
  const photoId = photo?.id;
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const m = masks.current;
      const sample = photoId ? sampleById(photoId) : undefined;
      const stops = sample && m ? lightStops(sample, config.tile) : null;
      if (stops && m && stops[0].width === m.tile.width) {
        const W = stops[0].width, H = stops[0].height;
        const key = `${photoVersion}|${maskVersion}|${config.tile}|${config.metal}`;
        if (stopMaterial.current?.key !== key) stopMaterial.current = { key, frames: [] };
        const frames = stopMaterial.current.frames;
        const frame = (i: number) =>
          (frames[i] ??=
            config.metal === sample!.nativeMetal
              ? stops[i].data
              : materialPass(stops[i], { tile: maskFromCanvas(m.tile), metal: maskFromCanvas(m.metal) }, null, metalById(config.metal)));
        const t = Math.min(LIGHT_MAX, Math.max(0, effectiveLight));
        const i = Math.min(LIGHT_MAX - 1, Math.floor(t));
        const f = t - i;
        setOutput(blend(frame(i), f > 0 ? frame(i + 1) : frame(i), W, H, f));
        return;
      }
      const variantUrl = sample?.variants?.[config.tile];
      const src = variantUrl ? variants.current.get(variantUrl) : srcData.current;
      if (!src || !m || src.width !== m.tile.width) return;
      const key = `${photoVersion}|${maskVersion}|${config.tile}|${config.metal}|${variantUrl ?? ""}`;
      if (material.current?.key !== key) {
        material.current = {
          key,
          data: materialPass(
            src,
            { tile: maskFromCanvas(m.tile), metal: maskFromCanvas(m.metal) },
            variantUrl ? null : tileById(config.tile),
            config.metal === sample?.nativeMetal ? null : metalById(config.metal),
          ),
        };
      }
      setOutput(
        lightPass(material.current.data, src.width, src.height, effectiveLight, {
          native: sample?.nativeLight,
          sun: sample?.sun,
        }),
      );
    });
    return () => cancelAnimationFrame(id);
  }, [photoId, photoVersion, maskVersion, variantVersion, config.tile, config.metal, effectiveLight]);

  // Persist uploaded photo masks locally so a reload keeps the painting.
  useEffect(() => {
    if (photo?.id !== "upload" || !masks.current || !uploadBlob.current) return;
    const t = setTimeout(() => {
      const m = masks.current!;
      idbSet("upload", {
        blob: uploadBlob.current!,
        name: photo.name,
        tile: m.tile.toDataURL("image/png"),
        metal: m.metal.toDataURL("image/png"),
      } satisfies Stored).catch(() => {});
    }, 600);
    return () => clearTimeout(t);
  }, [maskVersion, photo]);

  const update = (patch: Partial<Config>) => setConfig((c) => ({ ...c, ...patch }));
  const setDims = (d: Partial<Dims>) => setConfig((c) => ({ ...c, dims: { ...c.dims, ...d } }));

  const pickSample = async (id: string) => {
    if (id === config.photo) return;
    await loadPhoto(id);
    update({ photo: id, pins: sampleById(id)!.pins });
    setMode("view");
  };

  const onFile = async (file: File) => {
    const stored: Stored = { blob: file, name: file.name };
    if (await loadPhoto("upload", stored)) {
      idbSet("upload", stored).catch(() => {});
      update({ photo: "upload", pins: [] });
      setMode("view");
    }
  };

  const genKey = `${photoVersion}|${maskVersion}|${config.tile}|${config.metal}|${config.light.toFixed(2)}|${JSON.stringify(config.dims)}`;
  const fresh = generated?.key === genKey ? generated : null;

  const generate = async () => {
    if (!srcCanvas.current || !masks.current) return;
    setLoading(true);
    setNote(null);
    try {
      const result = !provider
        ? ({ mode: "preview" } as const)
        : await applyMaterialConfig({
        imageBase64: srcCanvas.current.toDataURL("image/png"),
        tile: config.tile,
        metal: config.metal,
        light: config.light,
        maskDataUrl: editMaskDataUrl([masks.current.tile, masks.current.metal]),
        dims: config.dims,
      });
      if (result.mode === "preview") {
        setGenerated(null);
        setNote({
          text: "Preview mode — no image provider is configured on the server, so you're seeing the instant on-device preview. Add OPENAI_API_KEY to .env.local for photoreal results.",
          tone: "info",
        });
      } else {
        setGenerated({ src: result.imageBase64, key: genKey, provider: result.provider });
      }
    } catch (e) {
      setNote({ text: e instanceof Error ? e.message : "Generation failed", tone: "error" });
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    setConfig((c) => ({ ...c, ...DEFAULTS, pins: sampleById(c.photo)?.pins ?? [] }));
    setGenerated(null);
    setNote(null);
    setMode("view");
    if (photo?.id === "upload" && masks.current) {
      for (const m of [masks.current.tile, masks.current.metal]) m.getContext("2d")!.clearRect(0, 0, m.width, m.height);
      setMaskVersion((v) => v + 1);
    } else if (photo) {
      await loadPhoto(photo.id);
    }
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    if (photo?.id === "upload")
      setNote({ text: "Link copied. It carries your settings and pins — the uploaded photo itself stays on this device.", tone: "info" });
  };

  const download = () => {
    let href: string;
    if (fresh) href = fresh.src;
    else if (output) {
      const c = makeCanvas(output.width, output.height);
      c.getContext("2d")!.putImageData(output, 0, 0);
      href = c.toDataURL("image/png");
    } else return;
    const a = document.createElement("a");
    a.href = href;
    a.download = `spec-configure-${config.tile}-${config.metal}.png`;
    a.click();
  };

  const openSection = (s: Section) => {
    setOpen([s]);
    requestAnimationFrame(() => document.getElementById(`details-${s}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };


  const badge = fresh
    ? { label: `Generated · ${fresh.provider}`, tone: "ok" as const }
    : generated
      ? { label: "Settings changed — showing preview", tone: "warn" as const }
      : { label: provider ? "Live preview" : "Preview mode", tone: "neutral" as const };

  const photoBar = (
    <div className="flex items-center gap-2 rounded-full bg-white/95 p-1 pl-1 shadow-sm backdrop-blur">
      {SAMPLES.map((s) => (
        <button
          key={s.id}
          type="button"
          title={s.name}
          aria-label={`Use sample photo: ${s.name}`}
          aria-pressed={photo?.id === s.id}
          onClick={() => pickSample(s.id)}
          className={`h-8 w-12 overflow-hidden rounded-full ring-2 transition ${
            photo?.id === s.id ? "ring-neutral-950" : "ring-transparent hover:ring-neutral-300"
          }`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image} alt="" className="size-full object-cover" />
        </button>
      ))}
      <button
        type="button"
        onClick={() => fileInput.current?.click()}
        className={`flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[14px] transition ${
          photo?.id === "upload" ? "bg-neutral-950 text-white" : "text-neutral-800 hover:text-neutral-950"
        }`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <path d="M7 10V1.5M3.5 5 7 1.5 10.5 5M1 9.5v3h12v-3" />
        </svg>
        {photo?.id === "upload" ? "Replace photo" : "Upload photo"}
      </button>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );

  const footer = (
    <div>
      <button
        type="button"
        onClick={generate}
        disabled={loading || !size}
        className="flex h-11 w-full items-center justify-center gap-2.5 bg-neutral-950 text-[15px] text-white transition hover:bg-neutral-800 disabled:cursor-wait disabled:bg-neutral-700"
      >
        {loading && <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />}
        {loading ? "Generating…" : fresh ? "Regenerate" : "Generate"}
        {!loading && !provider && <span className="text-[12px] text-white/50">Preview mode</span>}
      </button>
      <div className="mt-2 flex items-center justify-between text-[13px] text-[#7a7a7a]">
        <button type="button" onClick={reset} className="py-1 hover:text-neutral-950">
          Reset
        </button>
        <div className="flex items-center gap-5">
          <button type="button" onClick={copyLink} className="py-1 hover:text-neutral-950">
            {copied ? "Link copied" : "Copy link"}
          </button>
          <button type="button" onClick={download} className="py-1 hover:text-neutral-950">
            Download
          </button>
        </div>
      </div>
      {note && (
        <p className={`mt-2 text-[12px] leading-snug ${note.tone === "error" ? "text-red-700" : "text-neutral-500"}`}>
          {note.text}
          <button type="button" onClick={() => setNote(null)} className="ml-2 underline underline-offset-2 hover:text-neutral-900">
            Dismiss
          </button>
        </p>
      )}
    </div>
  );

  return (
    <main className="grid min-h-dvh grid-cols-1 lg:fixed lg:inset-0 lg:min-h-0 lg:grid-cols-[minmax(0,1fr)_clamp(360px,30vw,440px)] lg:overflow-hidden">
      <div className="h-[62vh] min-h-[420px] lg:h-full">
        <Stage
          size={size}
          originalSrc={photo?.src ?? null}
          output={output}
          generatedSrc={fresh?.src ?? null}
          masks={masks}
          maskVersion={maskVersion}
          onMaskCommit={() => setMaskVersion((v) => v + 1)}
          mode={mode}
          setMode={setMode}
          pins={config.pins}
          onOpenSection={openSection}
          loading={loading}
          badge={badge}
          photoBar={photoBar}
          onFile={onFile}
          closeUp={closeUp}
          onBack={() => setOpen([])}
        />
      </div>
      <div className="min-h-0 lg:h-full">
        <Inspector
          config={config}
          setTile={(tile) => update({ tile })}
          setMetal={(metal) => update({ metal })}
          setLight={(light) => update({ light })}
          setDims={setDims}
          open={open}
          toggle={(s) => setOpen((o) => (o[0] === s ? [] : [s]))}
          footer={footer}
        />
      </div>
    </main>
  );
}
