/** The colours of a drawing, by the token they come from. `gain` and `loss` are the two direction colours. */
export type InkId = "blue" | "indigo" | "violet" | "amber" | "white" | "grey" | "dim" | "gain" | "loss";
export const INK: Record<InkId, { fill: string; stroke: string; bg: string; text: string }> = {
  blue: { fill: "fill-series-1", stroke: "stroke-series-1", bg: "bg-series-1", text: "text-series-1" },
  indigo: { fill: "fill-series-2", stroke: "stroke-series-2", bg: "bg-series-2", text: "text-series-2" },
  violet: { fill: "fill-series-3", stroke: "stroke-series-3", bg: "bg-series-3", text: "text-series-3" },
  amber: { fill: "fill-series-4", stroke: "stroke-series-4", bg: "bg-series-4", text: "text-series-4" },
  white: { fill: "fill-text-primary", stroke: "stroke-text-primary", bg: "bg-text-primary", text: "text-text-primary" },
  grey: { fill: "fill-series-5", stroke: "stroke-series-5", bg: "bg-series-5", text: "text-series-5" },
  gain: { fill: "fill-up", stroke: "stroke-up", bg: "bg-up", text: "text-up" },
  loss: { fill: "fill-down", stroke: "stroke-down", bg: "bg-down", text: "text-down" },
  dim: { fill: "fill-border-strong", stroke: "stroke-border-strong", bg: "bg-border-strong", text: "text-border-strong" },
};
