"use client";

import {
  LIGHT_MAX,
  LIGHT_STOPS,
  METALS,
  TILES,
  lightName,
  tileById,
  type Config,
  type Dims,
  type MetalId,
  type Tile,
  type TileId,
} from "@/lib/config";
import { detailRows, type Section } from "@/lib/details";
import { sampleById } from "@/lib/samples";

type Props = {
  config: Config;
  setTile: (t: TileId) => void;
  setMetal: (m: MetalId) => void;
  setLight: (v: number) => void;
  setDims: (d: Partial<Dims>) => void;
  open: Section[];
  toggle: (s: Section) => void;
  footer: React.ReactNode;
};

const MUTED = "text-[#7a7a7a]";

export function Inspector({ config, setTile, setMetal, setLight, setDims, open, toggle, footer }: Props) {
  const tile = tileById(config.tile);
  const closeUp = open.length > 0;
  return (
    <aside className="flex h-full min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-7 pt-8 pb-4">
        <Group title="Tile" meta={tile.spec}>
          <div className="grid grid-cols-4 gap-2">
            {TILES.map((t) => {
              const active = t.id === config.tile;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTile(t.id)}
                  className="group text-left outline-none"
                >
                  <span
                    className={`block aspect-square outline-offset-[3px] transition-[outline-color] ${
                      active ? "outline-2 outline-neutral-950" : "outline-2 outline-transparent group-hover:outline-neutral-300"
                    } group-focus-visible:outline-neutral-500`}
                  >
                    <TileSwatch tile={t} />
                  </span>
                  <span className={`mt-[11px] block text-[13px] ${active ? "text-neutral-950" : `${MUTED} group-hover:text-neutral-800`}`}>
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="Metal" meta="Fixtures, trim and drain">
          <div className="grid grid-cols-3 gap-2">
            {METALS.map((m) => {
              const active = m.id === config.metal;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMetal(m.id)}
                  className={`flex h-[50px] items-center gap-2.5 px-3 text-left text-[13px] leading-[1.2] outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-400 ${
                    active
                      ? "border-2 border-neutral-950 text-neutral-950"
                      : `border border-[#e3e3e3] p-px ${MUTED} hover:border-neutral-300 hover:text-neutral-800`
                  }`}
                >
                  <span
                    className="size-5 shrink-0 rounded-full"
                    style={{
                      background: m.swatch,
                      boxShadow: m.id === "chrome" ? "inset 0 0 0 1px #b3b8bd" : undefined,
                    }}
                  />
                  <span>
                    {m.name.split(" ").map((w, i) => (
                      <span key={i} className="block">
                        {w}
                      </span>
                    ))}
                  </span>
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="Light" meta={closeUp ? "Close-ups use morning light" : undefined}>
          <LightSlider value={closeUp ? 0 : config.light} onChange={setLight} disabled={closeUp} />
        </Group>

        <section className="pt-[34px]">
          <h2 className="text-[15px] font-semibold text-neutral-950">Details</h2>
          <Details config={config} setDims={setDims} open={open} toggle={toggle} />
        </section>
        <div className="pt-16 pb-4">{footer}</div>
      </div>
    </aside>
  );
}

function Group({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-neutral-950 pt-[34px] pb-[30px] first:pt-0">
      <div className="mb-[18px] flex items-baseline justify-between gap-4">
        <h2 className="text-[15px] font-semibold text-neutral-950">{title}</h2>
        {meta && <span className={`truncate text-[13px] ${MUTED}`}>{meta}</span>}
      </div>
      {children}
    </section>
  );
}

const SWATCH_PHOTOS = sampleById("walk-in")?.variants ?? {};
const SWATCH_CROP: Partial<Record<TileId, { x: number; y: number; size: number; url?: string }>> = {
  terrazzo: { x: 800, y: 5, size: 170, url: "/samples/closeup-niche-terrazzo.jpg" },
};
const PHOTO_W = 2048;
const PHOTO_H = 1152;

export function TileSwatch({ tile }: { tile: Tile }) {
  const crop = SWATCH_CROP[tile.id] ?? { x: 1730, y: 400, size: 150 };
  const url = crop.url ?? SWATCH_PHOTOS[tile.id];
  const { x, y, size: CROP } = crop;
  return (
    <span
      aria-hidden
      className="block size-full bg-no-repeat"
      style={{
        backgroundColor: `rgb(${tile.base.join(",")})`,
        backgroundImage: url ? `url(${url})` : undefined,
        backgroundSize: `${(PHOTO_W / CROP) * 100}% auto`,
        backgroundPosition: `${(x / (PHOTO_W - CROP)) * 100}% ${(y / (PHOTO_H - CROP)) * 100}%`,
      }}
    />
  );
}

function LightSlider({ value, onChange, disabled }: { value: number; onChange: (v: number) => void; disabled: boolean }) {
  const pct = (value / LIGHT_MAX) * 100;
  const current = lightName(value);
  const ink = disabled ? "bg-[#a3a3a3]" : "bg-neutral-950";
  return (
    <div>
      <div className="relative mx-2 h-6">
        <div className={`absolute inset-x-0 top-1/2 h-px -translate-y-1/2 ${ink}`} />
        {LIGHT_STOPS.map((s) => (
          <div
            key={s.name}
            className={`absolute top-1/2 h-2 w-px -translate-y-1/2 ${ink}`}
            style={{ left: `${(s.value / LIGHT_MAX) * 100}%` }}
          />
        ))}
        <input
          type="range"
          min={0}
          max={LIGHT_MAX}
          step={0.01}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Time of day"
          aria-valuetext={current}
          className="light-range peer absolute top-0 left-[-8px] z-10 h-full w-[calc(100%+16px)] cursor-pointer opacity-0 disabled:cursor-default"
        />
        <div
          className={`pointer-events-none absolute top-1/2 size-[15px] -translate-x-1/2 -translate-y-1/2 rounded-full shadow-[0_0_0_5px_white] transition-[left] duration-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[7px] peer-focus-visible:outline-neutral-400 ${ink}`}
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="mt-[9px] flex justify-between">
        {LIGHT_STOPS.map((s) => (
          <button
            key={s.name}
            type="button"
            disabled={disabled}
            onClick={() => onChange(s.value)}
            className={`text-[13px] transition ${
              disabled
                ? "text-[#c4c4c4]"
                : current === s.name
                  ? "text-neutral-950"
                  : `${MUTED} hover:text-neutral-800`
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Details({
  config,
  setDims,
  open,
  toggle,
}: {
  config: Config;
  setDims: (d: Partial<Dims>) => void;
  open: Section[];
  toggle: (s: Section) => void;
}) {
  const rows = detailRows(config);
  return (
    <div className="mt-[10px]">
      {rows.map((r) => {
        const isOpen = open.includes(r.id);
        return (
          <div key={r.id} id={`details-${r.id}`} className="border-t border-[#e8e8e8] first:border-t-0">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(r.id)}
              className="flex h-12 w-full items-center justify-between text-left text-[15px] text-neutral-950"
            >
              {r.title}
              <span className={`relative size-3 shrink-0 ${isOpen ? "text-neutral-950" : "text-[#7a7a7a]"}`} aria-hidden>
                <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-current" />
                <span
                  className={`absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-current transition-transform duration-300 ${
                    isOpen ? "scale-y-0" : ""
                  }`}
                />
              </span>
            </button>
            <div className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
              <dl className={`overflow-hidden ${isOpen ? "pb-4" : ""}`}>
                {r.specs.map((s) => (
                  <div key={s.label} className="flex h-[34px] items-center justify-between border-t border-[#e8e8e8] text-[13px]">
                    <dt className={MUTED}>{s.label}</dt>
                    <dd className="flex items-center text-neutral-950 tabular-nums">
                      {s.value.map((seg, i) =>
                        typeof seg === "string" ? (
                          <span key={i} className="whitespace-pre">
                            {seg}
                          </span>
                        ) : (
                          <input
                            key={i}
                            type="number"
                            inputMode="numeric"
                            aria-label={`${s.label} (mm)`}
                            value={config.dims[seg.dim]}
                            onChange={(e) => {
                              const v = Math.round(Number(e.target.value));
                              if (Number.isFinite(v) && v > 0) setDims({ [seg.dim]: v });
                            }}
                            style={{ width: `${String(config.dims[seg.dim]).length}ch` }}
                            className="bg-transparent text-right outline-none underline-offset-4 hover:underline focus:underline"
                          />
                        ),
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        );
      })}
    </div>
  );
}
