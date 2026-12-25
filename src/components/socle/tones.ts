/**
 * The few colours a bar or a figure may take, as the DS gives them meaning:
 * `up` / `down` are the direction of a price, buys and sells, shorts and longs
 * liquidated (never funding); `native` / `hip3` split a total between native
 * and HIP-3 markets; `muted` is the quiet fill of a share that is neither.
 */
export type BarTone = "native" | "hip3" | "up" | "down" | "muted";

/** Background class of a bar of each tone. */
export const BAR_TONE_CLASS: Record<BarTone, string> = {
  native: "bg-text-primary",
  hip3: "bg-series-1",
  up: "bg-up",
  down: "bg-down",
  muted: "bg-border-strong",
};

/** Text colour of a figure that carries a direction. `neutral` keeps the ink. */
export type FigureTone = "up" | "down" | "neutral";

export const FIGURE_TONE_CLASS: Record<FigureTone, string> = {
  up: "text-up",
  down: "text-down",
  neutral: "",
};
