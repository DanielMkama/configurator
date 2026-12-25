import { metalById, tileById, type Config, type Dims } from "./config";

export type Section = "niche" | "valve" | "drain";

export type DetailRow = { id: Section; title: string; text: string; fields: { key: keyof Dims; label: string }[] };

export function detailRows(config: Config): DetailRow[] {
  const metal = metalById(config.metal).name.toLowerCase();
  const tile = tileById(config.tile).name.toLowerCase();
  const d = config.dims;
  return [
    {
      id: "niche",
      title: "Niche and trim",
      text: `Recessed ${d.nicheW} × ${d.nicheH} mm niche, ${d.nicheD} mm deep, lined in ${tile} with ${metal} mitered edge trim and a matching vertical profile.`,
      fields: [
        { key: "nicheW", label: "Width" },
        { key: "nicheH", label: "Height" },
        { key: "nicheD", label: "Depth" },
      ],
    },
    {
      id: "valve",
      title: "Valve and hand shower",
      text: `Ø ${d.head} mm rain head on a wall arm, ${d.rail} mm slide bar with hand shower and hose, and a concealed thermostatic valve — all in ${metal}.`,
      fields: [
        { key: "head", label: "Rain head Ø" },
        { key: "rail", label: "Slide bar" },
      ],
    },
    {
      id: "drain",
      title: "Floor and drain",
      text: `${d.drain} mm linear drain in ${metal}, set against 25 × 25 mm ${tile} mosaic sloped 1:50 toward the channel.`,
      fields: [{ key: "drain", label: "Drain length" }],
    },
  ];
}
