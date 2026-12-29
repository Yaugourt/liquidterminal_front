import { compactUsd } from "@/lib/formatters/numberFormatting";

// ── Color palette ──────────────────────────────────────────────────────
// SSOT for chart colors. This is the ONLY file in src/components allowed
// to contain hex literals (enforced by ESLint override).
export const chartColors = {
  bg: "transparent",
  // V4: axis/grid aligned on V4 text & border tokens (spec §8.2).
  textMuted: "#6B7280",        // --text-tertiary
  textSecondary: "#9CA3AF",    // --text-secondary
  gridLine: "rgba(30, 37, 53, 0.5)",  // --border-subtle @ 50%
  crosshair: "rgba(255, 255, 255, 0.1)",
  labelBg: "#0F1421",          // --bg-surface

  cyan: "#83e9ff",
  gold: "#f9e370",
  emerald: "#10b981",
  rose: "#f43f5e",

  cyanArea: "rgba(131, 233, 255, 0.30)",
  goldArea: "rgba(249, 227, 112, 0.30)",
} as const;

/**
 * chartPalette — official secondary palette for charts.
 *
 * UI tokens stay brand-accent (cyan) + brand-gold. Charts that need more
 * differentiation (multi-series donut, candlestick up/down, flow charts)
 * MUST source colors from here instead of inlining hex literals.
 *
 * Sync with CSS variables in globals.css (--chart-up-rgb, --chart-down-rgb,
 * --chart-violet-rgb) which are used for dynamic-alpha animations.
 */
export const chartPalette = {
  accent: chartColors.cyan,        // brand-accent
  gold: chartColors.gold,          // brand-gold
  up: chartColors.emerald,         // candlestick green / positive
  down: chartColors.rose,          // candlestick red / negative
  success: "#1FB58E",              // V4 value, kept for existing charts (Tailwind `text-success` is now an alias of --up)
  danger: "#E53E3E",               // V4 value, kept for existing charts (Tailwind `text-danger` is now an alias of --down)
  /**
   * Design tokens v2 (mirror `--series-1..5`, `--up`, `--down` in globals.css).
   * New sections read these. The legacy keys around them keep their V4 colours
   * until the pages that draw them migrate, so `up` / `down` above stay as
   * they are and the v2 pair is `upV2` / `downV2`.
   */
  series: [
    "#6baffa", // series-1
    "#7885f8", // series-2
    "#c369cc", // series-3
    "#f7b900", // series-4
    "#848d98", // series-5
  ] as readonly string[],
  upV2: "#6eefa0",
  downV2: "#e5654d",
  violet: "#a78bfa",
  cyanVariant: "#6bd4f0",          // slightly desaturated cyan (chart-specific)
  emeraldLight: "#4ade80",         // emerald-400 (also covers #34d399 close enough)
  roseLight: "#ff5252",
  roseSoft: "#f87171",             // rose-400 — used by Hip4Prices / TableRow PnL
  amber: "#fbbf24",
  pink: "#ec4899",
  /** JS-side brand background tokens (mirrors tailwind.config.ts `brand.*`). */
  brandMain: "#0B0E14",
  brandSecondary: "#151A25",
  brandTertiary: "#051728",
  brandDark: "#0A0D12",
  white: "rgb(255 255 255)",
  /** V4 multi-series palette for donuts/pies/stacked bars (spec §8.1). */
  multiSeries: [
    "#83E9FF", // 0 brand cyan
    "#1692AD", // 1 cyan deep
    "#F9E370", // 2 gold
    "#A78BFA", // 3 violet
    "#F472B6", // 4 pink
    "#34D399", // 5 emerald
    "#FB923C", // 6 orange
    "#60A5FA", // 7 blue
  ] as readonly string[],
  /** Mono-hue cyan ramp (light→deep) for ranked single-metric segments,
   *  e.g. the validator stake-share DominanceBar. */
  cyanRamp: [
    "#83E9FF", // 0 brand cyan
    "#5FC9E6", // 1
    "#3FA9CC", // 2
    "#2C8CB0", // 3
    "#1F6E8C", // 4
  ] as readonly string[],
} as const;

export type ChartPalette = typeof chartPalette;

// ── Recharts axis / grid shared props ──────────────────────────────────
export const rechartsAxisDefaults = {
  tick: {
    fill: chartColors.textMuted,
    fontSize: 10,
    fontFamily: "var(--font-mono), monospace",
  },
  axisLine: false,
  tickLine: false,
} as const;

export const rechartsGridDefaults = {
  strokeDasharray: "3 3",
  stroke: chartColors.gridLine,
  vertical: false,
} as const;

/**
 * Canonical horizontal gutter for numeric/time X axes. Recharts places the
 * first and last datum on the plot edges when the X scale is `type="number"`
 * or `scale="time"`, so without this padding the edge bars/points sit on top
 * of the Y-axis scale labels. Spread onto the `<XAxis>` of every numeric-time
 * chart. Do NOT apply to band/category axes (they already reserve a half-slot
 * gap at each edge, and this would double-inset them).
 */
export const rechartsXAxisPadding = { left: 20, right: 20 } as const;

/**
 * Canonical Y-axis widths so sibling charts share the same plot-left edge and
 * a card never shifts horizontally when a view toggle swaps its formatter.
 * Pick by the widest tick the formatter can emit:
 *  - compact  → percentages / small counts ("75%", "12")
 *  - standard → compact USD / large counts ("$776.3K", "1.2M")
 *  - wide     → dual-axis or full magnitudes
 */
export const rechartsYAxisWidth = { compact: 40, standard: 52, wide: 60 } as const;

/**
 * Dollar label of a Recharts Y axis: `$1.35M`, `$1.8M`, `$450K`, `$0`.
 * Recharts puts its ticks on multiples of 5% of a power of ten, so two
 * decimals name them exactly; the trailing zeros are dropped. Whole units
 * wrote `$1M` and `$2M` on the gridlines of 1.35M and 1.8M.
 */
export const rechartsUsdTick = (value: number): string =>
  compactUsd(value, { decimals: 2, fallback: "$0" }).replace(/\.00(?=[KMB]?$)|(\.\d)0(?=[KMB]?$)/, "$1");

export const rechartsTooltipContainer =
  "bg-surface border border-border-default rounded-lg px-3 py-2 shadow-md" as const;

// Lightweight Charts options (`lwcDefaults`, `createLwcChartOptions`) live in
// `./lwcTheme` — kept out of this file so importing the palette doesn't pull
// `lightweight-charts` into every bundle that needs a color.
