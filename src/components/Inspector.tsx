"use client";

import { useMemo } from "react";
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

export function Inspector({ config, setTile, setMetal, setLight, setDims, open, toggle, footer }: Props) {
  const tile = tileById(config.tile);
  return (
    <aside className="flex h-full min-h-0 flex-col bg-white">
      <div className="min-h-0 flex-1 overflow-y-auto px-10 pt-11 pb-6">
        <Group title="Tile" meta={tile.spec}>
          <div className="grid grid-cols-4 gap-2.5">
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
                    className={`block aspect-square p-[3px] ring-inset transition ${
                      active ? "ring-2 ring-neutral-950" : "ring-0 group-hover:ring-1 group-hover:ring-neutral-300"
                    } group-focus-visible:ring-2 group-focus-visible:ring-neutral-500`}
                  >
                    <TileSwatch tile={t} />
                  </span>
                  <span
                    className={`mt-2.5 block text-[17px] tracking-[-0.01em] ${
                      active ? "text-neutral-950" : "text-neutral-500 group-hover:text-neutral-800"
                    }`}
                  >
                    {t.name}
                  </span>
                </button>
              );
            })}
          </div>
        </Group>

        <Group title="Metal" meta="Fixtures, trim and drain">
          <div className="grid grid-cols-3 gap-3">
            {METALS.map((m) => {
              const active = m.id === config.metal;
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMetal(m.id)}
                  className={`flex min-h-[72px] items-center gap-3 px-4 py-3 text-left text-[17px] leading-[1.2] tracking-[-0.01em] outline-none transition focus-visible:ring-2 focus-visible:ring-neutral-500 ${
                    active
                      ? "text-neutral-950 ring-2 ring-neutral-950 ring-inset"
                      : "text-neutral-500 ring-1 ring-neutral-200 ring-inset hover:text-neutral-800 hover:ring-neutral-300"
                  }`}
                >
                  <span
                    className="size-7 shrink-0 rounded-full"
                    style={{
                      background:
                        m.id === "chrome"
                          ? "radial-gradient(circle at 35% 30%, #fff, #c9ced3 60%, #a7adb3)"
                          : m.id === "brass"
                            ? "radial-gradient(circle at 35% 30%, #d9bd84, #b8975d 60%, #957543)"
                            : m.swatch,
                      boxShadow: m.id === "chrome" ? "inset 0 0 0 1px #b8bdc3" : undefined,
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

        <Group title="Light">
          <LightSlider value={config.light} onChange={setLight} />
        </Group>

        <section className="pt-10">
          <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-neutral-950">Details</h2>
          <Details config={config} setDims={setDims} open={open} toggle={toggle} />
        </section>
      </div>
      <div className="border-t border-neutral-200 bg-white px-10 py-5">{footer}</div>
    </aside>
  );
}

function Group({ title, meta, children }: { title: string; meta?: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-neutral-400/70 pt-10 pb-10 first:pt-0">
      <div className="mb-6 flex items-baseline justify-between gap-4">
        <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-neutral-950">{title}</h2>
        {meta && <span className="truncate text-[17px] tracking-[-0.01em] text-neutral-500">{meta}</span>}
      </div>
      {children}
    </section>
  );
}

function shade([r, g, b]: [number, number, number], f: number) {
  return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
}

export function TileSwatch({ tile }: { tile: Tile }) {
  const cells = useMemo(() => {
    let s = tile.id.length * 97;
    const rand = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const n = tile.speckle ? 2 : 3;
    const size = 100 / n;
    const tiles = [];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        tiles.push({ x: x * size, y: y * size, size, f: 1 + (rand() - 0.5) * tile.variation * 3 });
    const chips = tile.speckle
      ? Array.from({ length: 70 }, () => ({
          x: rand() * 100,
          y: rand() * 100,
          r: 0.6 + rand() * 1.8,
          c: ["#9e5638", "#76746e", "#34322f", "#c49a6c"][Math.floor(rand() * 4)],
        }))
      : [];
    return { tiles, chips };
  }, [tile]);

  return (
    <svg viewBox="0 0 100 100" className="block size-full" aria-hidden>
      <rect width="100" height="100" fill={shade(tile.grout, 1)} />
      {cells.tiles.map((t, i) => (
        <rect key={i} x={t.x + 0.9} y={t.y + 0.9} width={t.size - 1.8} height={t.size - 1.8} fill={shade(tile.base, t.f)} />
      ))}
      {cells.chips.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={c.r} fill={c.c} />
      ))}
    </svg>
  );
}

function LightSlider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const pct = (value / LIGHT_MAX) * 100;
  const current = lightName(value);
  return (
    <div>
      <div className="relative mx-3 h-8">
        <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-neutral-900" />
        {LIGHT_STOPS.map((s) => (
          <div
            key={s.name}
            className="absolute top-1/2 h-3 w-px -translate-y-1/2 bg-neutral-900"
            style={{ left: `${(s.value / LIGHT_MAX) * 100}%` }}
          />
        ))}
        <input
          type="range"
          min={0}
          max={LIGHT_MAX}
          step={0.01}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label="Time of day"
          aria-valuetext={current}
          className="light-range peer absolute top-0 left-[-11px] z-10 h-full w-[calc(100%+22px)] cursor-pointer opacity-0"
        />
        <div
          className="pointer-events-none absolute top-1/2 size-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-neutral-950 shadow-[0_0_0_8px_white] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-[10px] peer-focus-visible:outline-neutral-400"
          style={{ left: `${pct}%` }}
        />
      </div>
      <div className="mt-4 flex justify-between">
        {LIGHT_STOPS.map((s) => (
          <button
            key={s.name}
            type="button"
            onClick={() => onChange(s.value)}
            className={`text-[17px] tracking-[-0.01em] transition ${
              current === s.name ? "text-neutral-950" : "text-neutral-500 hover:text-neutral-800"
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
  const d = config.dims;
  const rows = detailRows(config);

  return (
    <div className="mt-7 border-b border-neutral-200">
      {rows.map((r) => {
        const isOpen = open.includes(r.id);
        return (
          <div key={r.id} id={`details-${r.id}`} className="border-t border-neutral-200 first:border-t-0">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => toggle(r.id)}
              className="flex w-full items-center justify-between py-5 text-left text-[21px] tracking-[-0.015em] text-neutral-950"
            >
              {r.title}
              <span
                className={`relative size-4 shrink-0 text-neutral-700 transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}
                aria-hidden
              >
                <span className="absolute inset-x-0 top-1/2 h-[1.5px] -translate-y-1/2 bg-current" />
                <span className="absolute inset-y-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-current" />
              </span>
            </button>
            <div className={`grid transition-[grid-template-rows] duration-300 ${isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
              <div className="overflow-hidden">
                <p className="pb-4 text-[16px] leading-relaxed text-neutral-600">{r.text}</p>
                <div className="flex flex-wrap gap-3 pb-6">
                  {r.fields.map((f) => (
                    <label key={f.key} className="flex flex-col gap-1.5 text-[13px] text-neutral-500">
                      {f.label}
                      <span className="flex items-center gap-1.5 border-b border-neutral-300 focus-within:border-neutral-950">
                        <input
                          type="number"
                          inputMode="numeric"
                          value={d[f.key]}
                          onChange={(e) => {
                            const v = Math.round(Number(e.target.value));
                            if (Number.isFinite(v) && v > 0) setDims({ [f.key]: v });
                          }}
                          className="w-20 bg-transparent py-1 text-[16px] text-neutral-950 tabular-nums outline-none"
                        />
                        <span>mm</span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
