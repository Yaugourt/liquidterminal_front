/**
 * The tokens shown on the demo page. Only names and Tailwind classes live
 * here: the values are read from the page at runtime (see TokenSwatch), so
 * they cannot drift from `globals.css`.
 */

export interface DemoToken {
  /** Tailwind token name, shown under the swatch. */
  name: string;
  /** Literal background class that paints the token (literal so Tailwind keeps it). */
  swatchClass: string;
}

export interface DemoTokenGroup {
  title: string;
  tokens: readonly DemoToken[];
}

export const TOKEN_GROUPS: readonly DemoTokenGroup[] = [
  {
    title: "Backgrounds",
    tokens: [
      { name: "base", swatchClass: "bg-base" },
      { name: "surface", swatchClass: "bg-surface" },
      { name: "surface-2", swatchClass: "bg-surface-2" },
      { name: "surface-3", swatchClass: "bg-surface-3" },
    ],
  },
  {
    title: "Borders",
    tokens: [
      { name: "border-subtle", swatchClass: "bg-border-subtle" },
      { name: "border-strong", swatchClass: "bg-border-strong" },
    ],
  },
  {
    title: "Text",
    tokens: [
      { name: "text-primary", swatchClass: "bg-text-primary" },
      { name: "text-secondary", swatchClass: "bg-text-secondary" },
      { name: "text-tertiary", swatchClass: "bg-text-tertiary" },
      { name: "text-disabled", swatchClass: "bg-[--text-disabled]" },
    ],
  },
  {
    title: "Brand",
    tokens: [
      { name: "brand", swatchClass: "bg-brand" },
      { name: "brand-deep", swatchClass: "bg-brand-deep" },
      { name: "on-brand", swatchClass: "bg-on-brand" },
    ],
  },
  {
    title: "Primary button",
    tokens: [
      { name: "primary-btn", swatchClass: "bg-primary-btn" },
      { name: "primary-btn-fg", swatchClass: "bg-primary-btn-fg" },
      { name: "primary-btn-hover", swatchClass: "bg-primary-btn-hover" },
    ],
  },
  {
    title: "Status",
    tokens: [
      { name: "up", swatchClass: "bg-up" },
      { name: "down", swatchClass: "bg-down" },
      { name: "warning", swatchClass: "bg-warning" },
      { name: "error", swatchClass: "bg-error" },
    ],
  },
  {
    title: "Series",
    tokens: [
      { name: "series-1", swatchClass: "bg-series-1" },
      { name: "series-2", swatchClass: "bg-series-2" },
      { name: "series-3", swatchClass: "bg-series-3" },
      { name: "series-4", swatchClass: "bg-series-4" },
      { name: "series-5", swatchClass: "bg-series-5" },
    ],
  },
  {
    title: "Legacy aliases",
    tokens: [
      { name: "border-default", swatchClass: "bg-border-default" },
      { name: "gold", swatchClass: "bg-gold" },
      { name: "success", swatchClass: "bg-success" },
      { name: "danger", swatchClass: "bg-danger" },
      { name: "brand-text-on", swatchClass: "bg-brand-text-on" },
    ],
  },
];

export interface TypeStep {
  px: number;
  /** Literal class (literal so Tailwind keeps it). */
  className: string;
}

/** The type scale of the new folders: nothing under 12 px. */
export const TYPE_SCALE: readonly TypeStep[] = [
  { px: 12, className: "text-[12px]" },
  { px: 13, className: "text-[13px]" },
  { px: 14, className: "text-[14px]" },
  { px: 16, className: "text-[16px]" },
  { px: 18, className: "text-[18px]" },
  { px: 22, className: "text-[22px]" },
  { px: 28, className: "text-[28px]" },
  { px: 34, className: "text-[34px]" },
];

export interface RadiusStep {
  name: string;
  px: number;
  /** Literal class (literal so Tailwind keeps it). */
  className: string;
}

export const RADII: readonly RadiusStep[] = [
  { name: "rounded-panel", px: 4, className: "rounded-panel" },
  { name: "rounded-control", px: 3, className: "rounded-control" },
];
