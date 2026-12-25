import { metalById, tileById, type Config, type Dims } from "./config";

export type Section = "niche" | "valve" | "drain";

/** A spec value: plain text, or an editable dimension in millimetres. */
export type Segment = string | { dim: keyof Dims };

export type DetailRow = { id: Section; title: string; text: string; specs: { label: string; value: Segment[] }[] };

const GROUT: Record<string, string> = {
  terracotta: "Cream, 2 mm",
  sage: "Pale grey, 2 mm",
  ochre: "Cream, 2 mm",
  terrazzo: "Colour-matched, 1.5 mm",
};

export function detailRows(config: Config): DetailRow[] {
  const metalName = metalById(config.metal).name;
  const metal = metalName.toLowerCase();
  const tile = tileById(config.tile).name.toLowerCase();
  const d = config.dims;
  return [
    {
      id: "niche",
      title: "Niche and trim",
      text: `Recessed ${d.nicheW} × ${d.nicheH} mm niche, ${d.nicheD} mm deep, lined in ${tile} with ${metal} mitered edge trim and a matching vertical profile.`,
      specs: [
        { label: "Edge profile", value: [`${metalName}, 10 mm`] },
        { label: "Opening", value: [{ dim: "nicheW" }, " × ", { dim: "nicheH" }, " mm"] },
        { label: "Grout", value: [GROUT[config.tile]] },
      ],
    },
    {
      id: "valve",
      title: "Valve and hand shower",
      text: `Ø ${d.head} mm rain head on a wall arm, ${d.rail} mm slide bar with hand shower and hose, and a concealed thermostatic valve — all in ${metal}.`,
      specs: [
        { label: "Finish", value: [metalName] },
        { label: "Valve", value: ["Thermostatic, concealed"] },
        { label: "Slide rail", value: [{ dim: "rail" }, " mm"] },
      ],
    },
    {
      id: "drain",
      title: "Floor and drain",
      text: `${d.drain} mm linear drain in ${metal}, set against 50 × 50 mm ${tile} mosaic sloped 1:50 toward the channel.`,
      specs: [
        { label: "Mosaic", value: ["50 × 50 mm"] },
        { label: "Grout", value: [GROUT[config.tile]] },
        { label: "Drain", value: ["Linear, ", { dim: "drain" }, ` mm, ${metal}`] },
      ],
    },
  ];
}
