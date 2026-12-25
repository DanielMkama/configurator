"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from "react";
import type { Pin, PinKind } from "@/lib/config";
import { makeCanvas } from "@/lib/client";

export type Mode = "view" | "compare" | "paint";
export type PaintTarget = "tile" | "metal";

export const PIN_INFO: Record<PinKind, { title: string; section?: "niche" | "valve" | "drain" }> = {
  niche: { title: "Niche and trim", section: "niche" },
  valve: { title: "Valve and hand shower", section: "valve" },
  drain: { title: "Floor and drain", section: "drain" },
  note: { title: "Note" },
};

type Props = {
  size: { w: number; h: number } | null;
  originalSrc: string | null;
  output: ImageData | null;
  generatedSrc: string | null;
  masks: React.RefObject<{ tile: HTMLCanvasElement; metal: HTMLCanvasElement } | null>;
  maskVersion: number;
  onMaskCommit: () => void;
  mode: Mode;
  setMode: (m: Mode) => void;
  pins: Pin[];
  onOpenSection: (s: "niche" | "valve" | "drain") => void;
  loading: boolean;
  badge: { label: string; tone: "neutral" | "ok" | "warn" };
  photoBar: React.ReactNode;
  onFile: (f: File) => void;
  /** Close-up: centre and visible width as fractions of the photo, plus an optional dedicated photo. */
  closeUp: { cx: number; cy: number; fw: number; photo?: string } | null;
  onBack: () => void;
};

export function Stage(props: Props) {
  const { size, originalSrc, output, generatedSrc, setMode, pins, loading, closeUp } = props;
  const mode: Mode = closeUp ? "view" : props.mode;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [compare, setCompare] = useState(50);
  const [dragging, setDragging] = useState(false);
  const [target, setTarget] = useState<PaintTarget>("tile");
  const [erase, setErase] = useState(false);
  const [brush, setBrush] = useState(48);
  const previewRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = previewRef.current;
    if (!c || !output) return;
    if (c.width !== output.width || c.height !== output.height) {
      c.width = output.width;
      c.height = output.height;
    }
    c.getContext("2d")!.putImageData(output, 0, 0);
  });

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const frame = (() => {
    if (!size || !box.w) return null;
    const cover = Math.max(box.w / size.w, box.h / size.h);
    if (closeUp) {
      const s = Math.max(cover, box.w / (closeUp.fw * size.w));
      const w = size.w * s, h = size.h * s;
      const left = Math.min(0, Math.max(box.w - w, box.w / 2 - closeUp.cx * w));
      const top = Math.min(0, Math.max(box.h - h, box.h / 2 - closeUp.cy * h));
      return { w, h, left, top, scale: s };
    }
    const s = cover;
    const w = size.w * s, h = size.h * s;
    return { w, h, left: (box.w - w) / 2, top: (box.h - h) / 2, scale: s };
  })();


  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f?.type.startsWith("image/")) props.onFile(f);
  };

  const showGenerated = Boolean(generatedSrc);
  const afterClip = mode === "compare" ? `inset(0 0 0 ${compare}%)` : undefined;

  return (
    <div
      className="relative h-full min-h-0 overflow-hidden bg-[#1d1a17] select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragging(false);
      }}
      onDrop={onDrop}
    >
      <div ref={wrapRef} className="absolute inset-0">
        {frame && originalSrc && (
          <div
            className="absolute"
            style={{
              width: frame.w,
              height: frame.h,
              left: frame.left,
              top: frame.top,
              transition: "left .8s cubic-bezier(.65,0,.35,1), top .8s cubic-bezier(.65,0,.35,1), width .8s cubic-bezier(.65,0,.35,1), height .8s cubic-bezier(.65,0,.35,1)",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={originalSrc} alt="Original photo" className="pointer-events-none absolute inset-0 size-full" draggable={false} />
            <div className="pointer-events-none absolute inset-0" style={{ clipPath: afterClip }}>
              <canvas ref={previewRef} className={`absolute inset-0 size-full ${showGenerated ? "invisible" : ""}`} />
              {showGenerated && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={generatedSrc!} alt="Generated result" className="absolute inset-0 size-full object-cover" draggable={false} />
              )}
            </div>

            {mode === "paint" && size && (
              <PaintLayer
                size={size}
                masks={props.masks}
                version={props.maskVersion}
                target={target}
                erase={erase}
                brush={brush}
                scale={frame.scale}
                onCommit={props.onMaskCommit}
              />
            )}

            {mode === "compare" && <CompareHandle value={compare} onChange={setCompare} />}

            {!closeUp &&
              mode === "view" &&
              pins.map((p) => {
                const section = PIN_INFO[p.kind].section;
                return section ? <PinDot key={p.id} pin={p} onClick={() => props.onOpenSection(section)} /> : null;
              })}

            {loading && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="absolute inset-0 animate-pulse bg-white/10" />
                <div className="shimmer absolute inset-y-0 w-1/3" />
              </div>
            )}
          </div>
        )}

        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={closeUp?.photo ?? undefined}
          alt=""
          aria-hidden={!closeUp?.photo}
          className={`pointer-events-none absolute inset-0 size-full object-cover transition-opacity ${
            closeUp?.photo ? "opacity-100 delay-700 duration-500" : "opacity-0 duration-200"
          } ${closeUp?.photo ? "" : "invisible"}`}
        />

        {!originalSrc && (
          <div className="absolute inset-0 grid place-items-center text-[15px] text-white/60">Loading photo…</div>
        )}
      </div>

      {closeUp && (
        <button
          type="button"
          onClick={props.onBack}
          className="absolute top-7 left-6 z-10 h-10 bg-white px-[17px] text-[15px] text-neutral-950 transition hover:bg-neutral-100"
        >
          Back to the shower
        </button>
      )}

      <div className={`absolute top-5 left-5 flex items-center gap-2 ${closeUp ? "hidden" : ""}`}>
        <div className="flex rounded-full bg-white/95 p-1 text-[14px] shadow-sm backdrop-blur">
          {(
            [
              ["view", "View"],
              ["compare", "Compare"],
              // Paint mask is hidden for now; the paint mode itself is kept for later.
            ] as [Mode, string][]
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full px-3.5 py-1.5 transition ${
                mode === m ? "bg-neutral-950 text-white" : "text-neutral-700 hover:text-neutral-950"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Photo bar (samples + upload) is hidden for now. */}

      <div className={`absolute right-5 bottom-5 flex flex-row-reverse items-center gap-2 ${closeUp ? "hidden" : ""}`}>
        <span
          className={`flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[13px] shadow-sm backdrop-blur ${
            props.badge.tone === "warn" ? "text-amber-800" : "text-neutral-700"
          }`}
        >
          <span
            className={`size-1.5 rounded-full ${
              props.badge.tone === "ok" ? "bg-emerald-600" : props.badge.tone === "warn" ? "bg-amber-500" : "bg-neutral-400"
            }`}
          />
          {loading ? "Generating…" : props.badge.label}
        </span>
      </div>

      {mode === "paint" && (
        <PaintToolbar
          target={target}
          setTarget={setTarget}
          erase={erase}
          setErase={setErase}
          brush={brush}
          setBrush={setBrush}
          masks={props.masks}
          onCommit={props.onMaskCommit}
          onDone={() => setMode("view")}
        />
      )}

      {mode === "compare" && (
        <>
          <span className="pointer-events-none absolute top-20 left-5 rounded-full bg-neutral-950/70 px-3 py-1 text-[12px] tracking-wide text-white uppercase">
            Before
          </span>
          <span className="pointer-events-none absolute top-20 right-5 rounded-full bg-neutral-950/70 px-3 py-1 text-[12px] tracking-wide text-white uppercase">
            After
          </span>
        </>
      )}

      {dragging && (
        <div className="pointer-events-none absolute inset-4 grid place-items-center rounded-lg border-2 border-dashed border-white/70 bg-black/40 text-[18px] text-white">
          Drop photo to upload
        </div>
      )}
    </div>
  );
}

function CompareHandle({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (clientX: number) => {
    const r = ref.current!.getBoundingClientRect();
    onChange(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={ref}
      className="absolute inset-0 cursor-ew-resize touch-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e.clientX);
      }}
      onPointerMove={(e) => e.buttons && move(e.clientX)}
    >
      <div className="pointer-events-none absolute inset-y-0 w-px bg-white/90 shadow-[0_0_8px_rgba(0,0,0,.4)]" style={{ left: `${value}%` }} />
      <div
        role="slider"
        tabIndex={0}
        aria-label="Before and after comparison"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={100}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") onChange(Math.max(0, value - 2));
          if (e.key === "ArrowRight") onChange(Math.min(100, value + 2));
        }}
        className="absolute top-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white text-neutral-900 shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-neutral-400"
        style={{ left: `${value}%` }}
      >
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor" aria-hidden>
          <path d="M5 0 0 6l5 6V0Zm8 0v12l5-6-5-6Z" />
        </svg>
      </div>
    </div>
  );
}

function PinDot({ pin, onClick }: { pin: Pin; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={PIN_INFO[pin.kind].title}
      onClick={onClick}
      className="absolute grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-white/35 backdrop-blur-[2px] transition-[background,transform] hover:scale-110 hover:bg-white/50"
      style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
    >
      <span className="size-[18px] rounded-full bg-white shadow-sm" />
    </button>
  );
}

function PaintLayer({
  size,
  masks,
  version,
  target,
  erase,
  brush,
  scale,
  onCommit,
}: {
  size: { w: number; h: number };
  masks: Props["masks"];
  version: number;
  target: PaintTarget;
  erase: boolean;
  brush: number;
  scale: number;
  onCommit: () => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tmp = useRef<HTMLCanvasElement | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);

  const redraw = () => {
    const c = ref.current, m = masks.current;
    if (!c || !m) return;
    if (!tmp.current) tmp.current = makeCanvas(size.w, size.h);
    const t = tmp.current;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    for (const [src, color, alpha] of [
      [m.tile, "#3b82f6", 0.42],
      [m.metal, "#f59e0b", 0.6],
    ] as const) {
      const tc = t.getContext("2d")!;
      tc.globalCompositeOperation = "source-over";
      tc.clearRect(0, 0, t.width, t.height);
      tc.drawImage(src, 0, 0);
      tc.globalCompositeOperation = "source-in";
      tc.fillStyle = color;
      tc.fillRect(0, 0, t.width, t.height);
      ctx.globalAlpha = alpha;
      ctx.drawImage(t, 0, 0);
    }
    ctx.globalAlpha = 1;
  };
  const onVersion = useEffectEvent(redraw);
  useEffect(() => onVersion(), [version]);

  const toImage = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
  };

  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const m = masks.current;
    if (!m) return;
    const ctx = m[target].getContext("2d")!;
    ctx.globalCompositeOperation = erase ? "destination-out" : "source-over";
    ctx.strokeStyle = "#fff";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = brush / scale;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x + 0.01, to.y);
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
    redraw();
  };

  return (
    <>
      <canvas
        ref={ref}
        width={size.w}
        height={size.h}
        className="absolute inset-0 size-full cursor-none touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          const p = toImage(e);
          last.current = p;
          stroke(p, p);
        }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setCursor({ x: e.clientX - r.left, y: e.clientY - r.top });
          if (!last.current) return;
          const p = toImage(e);
          stroke(last.current, p);
          last.current = p;
        }}
        onPointerUp={() => {
          if (last.current) onCommit();
          last.current = null;
        }}
        onPointerLeave={() => setCursor(null)}
      />
      {cursor && (
        <div
          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 ${
            erase ? "border-dashed border-white" : "border-white"
          } shadow-[0_0_0_1px_rgba(0,0,0,.35)]`}
          style={{ left: cursor.x, top: cursor.y, width: brush, height: brush }}
        />
      )}
    </>
  );
}

function PaintToolbar({
  target,
  setTarget,
  erase,
  setErase,
  brush,
  setBrush,
  masks,
  onCommit,
  onDone,
}: {
  target: PaintTarget;
  setTarget: (t: PaintTarget) => void;
  erase: boolean;
  setErase: (e: boolean) => void;
  brush: number;
  setBrush: (n: number) => void;
  masks: Props["masks"];
  onCommit: () => void;
  onDone: () => void;
}) {
  const fill = (clear: boolean) => {
    const c = masks.current?.[target];
    if (!c) return;
    const ctx = c.getContext("2d")!;
    ctx.clearRect(0, 0, c.width, c.height);
    if (!clear) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
    }
    onCommit();
  };
  const seg = (active: boolean) =>
    `rounded-full px-3 py-1.5 transition ${active ? "bg-neutral-950 text-white" : "text-neutral-700 hover:text-neutral-950"}`;
  return (
    <div className="absolute bottom-5 left-1/2 flex -translate-x-1/2 items-center gap-4 rounded-full bg-white/95 py-1.5 pr-2 pl-2 text-[14px] text-neutral-800 shadow-lg backdrop-blur">
      <div className="flex">
        <button type="button" className={seg(target === "tile")} onClick={() => setTarget("tile")}>
          <span className="mr-1.5 inline-block size-2 rounded-full bg-blue-500" />
          Tile
        </button>
        <button type="button" className={seg(target === "metal")} onClick={() => setTarget("metal")}>
          <span className="mr-1.5 inline-block size-2 rounded-full bg-amber-500" />
          Metal
        </button>
      </div>
      <div className="flex">
        <button type="button" className={seg(!erase)} onClick={() => setErase(false)}>
          Brush
        </button>
        <button type="button" className={seg(erase)} onClick={() => setErase(true)}>
          Erase
        </button>
      </div>
      <label className="flex items-center gap-2 text-neutral-500">
        Size
        <input
          type="range"
          min={8}
          max={160}
          value={brush}
          onChange={(e) => setBrush(Number(e.target.value))}
          className="w-24 accent-neutral-950"
        />
      </label>
      <button type="button" className="text-neutral-600 hover:text-neutral-950" onClick={() => fill(false)}>
        Fill
      </button>
      <button type="button" className="text-neutral-600 hover:text-neutral-950" onClick={() => fill(true)}>
        Clear
      </button>
      <button type="button" onClick={onDone} className="rounded-full bg-neutral-950 px-4 py-1.5 text-white">
        Done
      </button>
    </div>
  );
}
