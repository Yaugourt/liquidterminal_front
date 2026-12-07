import { Stroke, Txt, wavePath } from "./art";
import type { TutorialArtSize } from "./types";

/** A drawing is laid out for a phone under this width: fewer words, stacked blocks. */
const PHONE = 600;

const sideOf = (width: number) => (width < PHONE ? 20 : 56);

/** Step 1: a perpetual keeps going, a dated contract stops at its expiry. */
export function NoEndArt({ width, height }: TutorialArtSize) {
  const pad = sideOf(width);
  const y1 = height * 0.36;
  const y2 = height * 0.72;
  const expiry = pad + (width - 2 * pad) * 0.58;
  return (
    <>
      <Txt x={pad} y={y1 - 28} tone="ink">Perpetual</Txt>
      <Stroke d={wavePath(y1, pad, width - pad - 14)} ink="stroke-text-primary" />
      <Stroke d={`M${width - pad - 12} ${y1 - 6}l10 6-10 6`} ink="stroke-text-primary" width={1.5} />
      <Txt x={width - pad} y={y1 + 32} tone="label" anchor="end">No end date</Txt>
      <Txt x={pad} y={y2 - 28} tone="ink">Dated contract</Txt>
      <Stroke d={wavePath(y2, pad, expiry)} ink="stroke-text-tertiary" />
      <line x1={expiry} x2={expiry} y1={y2 - 22} y2={y2 + 22} className="stroke-down" strokeWidth={2} />
      <Txt x={expiry + 10} y={y2 + 5} className="fill-down">Expiry</Txt>
    </>
  );
}

/** Step 2: 1,000 dollars of margin hold a 10,000 dollar position, and the liquidation comes before the margin is gone. */
export function LeverageArt({ width, height }: TutorialArtSize) {
  const phone = width < PHONE;
  const pad = sideOf(width);
  const cell = phone ? 22 : 24;
  const gap = phone ? 5 : 6;
  const x0 = phone ? pad : 232;
  const marginY = phone ? 34 : 64;
  const positionY = phone ? marginY + 64 : 114;
  const axisY = phone ? height - 34 : 200;
  const axisEnd = width - pad - (phone ? 0 : 80);
  const liquidationX = x0 + (axisEnd - x0) * 0.9;
  const label = (y: number, text: string) => (phone ? <Txt x={pad} y={y - cell - 4} tone="ink">{text}</Txt> : <Txt x={56} y={y - 6} tone="ink">{text}</Txt>);
  const ticks: ReadonlyArray<readonly [number, string]> = [[0, "0%"], [0.5, "5%"], [1, "10%"]];
  return (
    <>
      {label(marginY + 18, "Your margin")}
      <rect x={x0} y={marginY} width={cell} height={cell} rx={3} className="fill-text-primary" />
      <Txt x={x0 + cell + 10} y={marginY + cell - 6} tone="figure">$1,000</Txt>

      {label(positionY + 18, "Your position at 10x")}
      {Array.from({ length: 10 }, (_, k) => (
        <rect key={k} x={x0 + k * (cell + gap)} y={positionY} width={cell} height={cell} rx={3} className={k ? "fill-border-strong" : "fill-text-primary"} />
      ))}
      {phone ? <Txt x={x0} y={positionY + cell + 20} tone="figure">$10,000</Txt> : <Txt x={x0 + 10 * (cell + gap) + 6} y={positionY + cell - 6} tone="figure">$10,000</Txt>}

      <line x1={x0} x2={axisEnd} y1={axisY} y2={axisY} className="stroke-border-strong" strokeWidth={1.5} />
      <line x1={liquidationX} x2={axisEnd} y1={axisY} y2={axisY} className="stroke-down" strokeWidth={3} />
      {ticks.map(([share, text]) => {
        const x = x0 + (axisEnd - x0) * share;
        return (
          <g key={text}>
            <line x1={x} x2={x} y1={axisY} y2={axisY + 6} className="stroke-border-strong" strokeWidth={1.5} />
            <Txt x={x} y={axisY + 22} tone="figure" anchor={share === 0 ? "start" : share === 1 ? "end" : "middle"} className="fill-text-secondary">{text}</Txt>
          </g>
        );
      })}
      <Txt x={liquidationX} y={axisY - 10} anchor="end" className="fill-down font-medium">Liquidation</Txt>
      {!phone && <Txt x={x0} y={axisY - 10} tone="label">Price move against you</Txt>}
    </>
  );
}

/** One half of the funding drawing: the perp above or below its reference, and who pays whom. */
function FundingHalf({ x0, x1, above, y0, phone }: { x0: number; x1: number; above: boolean; y0: number; phone: boolean }) {
  const ref = y0 + 40;
  const perp = above ? ref - 18 : ref + 18;
  const w = x1 - x0;
  const box = Math.min(84, (w - 50) / 2);
  const boxY = ref + 40;
  const title = phone ? (above ? "Perp above" : "Perp below") : above ? "Perp above the reference" : "Perp below the reference";
  return (
    <>
      <Txt x={x0} y={y0} tone="ink">{title}</Txt>
      <line x1={x0} x2={x1} y1={ref} y2={ref} className="stroke-text-tertiary" strokeWidth={1.5} strokeDasharray="4 4" />
      <Stroke d={`M${x0} ${perp + 4} C ${x0 + w * 0.3} ${perp - 8}, ${x0 + w * 0.6} ${perp + 8}, ${x1} ${perp - 2}`} ink="stroke-text-primary" />
      <rect x={x0} y={boxY} width={box} height={30} rx={3} className="fill-surface-2" />
      <Txt x={x0 + box / 2} y={boxY + 20} tone="ink" anchor="middle">{above ? "Longs" : "Shorts"}</Txt>
      <rect x={x1 - box} y={boxY} width={box} height={30} rx={3} className="fill-surface-2" />
      <Txt x={x1 - box / 2} y={boxY + 20} tone="ink" anchor="middle">{above ? "Shorts" : "Longs"}</Txt>
      <Stroke d={`M${x0 + box + 6} ${boxY + 15}H${x1 - box - 6}M${x1 - box - 12} ${boxY + 10}l6 5-6 5`} ink="stroke-text-primary" width={1.5} />
    </>
  );
}

/** Step 3: the perp above its reference, longs pay shorts; below, shorts pay longs. Paid every hour. */
export function FundingArt({ width, height }: TutorialArtSize) {
  const phone = width < PHONE;
  const pad = sideOf(width);
  if (!phone) {
    return (
      <>
        <Txt x={56} y={32} tone="figure">Paid every hour</Txt>
        <FundingHalf x0={56} x1={336} above y0={64} phone={false} />
        <line x1={360} x2={360} y1={50} y2={214} className="stroke-border-subtle" />
        <FundingHalf x0={384} x1={width - 56} above={false} y0={64} phone={false} />
      </>
    );
  }
  const mid = width / 2;
  return (
    <>
      <FundingHalf x0={pad} x1={mid - 10} above y0={34} phone />
      <FundingHalf x0={mid + 10} x1={width - pad} above={false} y0={34} phone />
      <Txt x={pad} y={height - 16} tone="figure">Paid every hour</Txt>
    </>
  );
}

/** Step 4: the price touches the liquidation level, the position is closed on the book or taken by the vault. */
export function LiquidationArt({ width, height }: TutorialArtSize) {
  const phone = width < PHONE;
  const pad = sideOf(width);
  const x1 = width - pad;
  const lineY = height * 0.62;
  const hitX = pad + (x1 - pad) * (phone ? 0.42 : 0.46);
  const boxX = hitX + 22;
  const boxW = Math.min(200, x1 - boxX);
  const bookY = height * (phone ? 0.4 : 0.28);
  const vaultY = height * 0.86;
  return (
    <>
      <line x1={pad} x2={x1} y1={lineY} y2={lineY} className="stroke-down" strokeWidth={1.5} strokeDasharray="5 4" />
      <Txt x={pad} y={lineY + 22} className="fill-down">Liquidation price</Txt>
      <Stroke d={`M${pad} ${height * 0.24} C ${pad + (hitX - pad) * 0.4} ${height * 0.2}, ${pad + (hitX - pad) * 0.6} ${height * 0.5}, ${hitX} ${lineY}`} ink="stroke-text-primary" />
      <circle cx={hitX} cy={lineY} r={5} className="fill-down" />
      <Stroke d={`M${hitX} ${lineY} Q ${boxX - 6} ${bookY} ${boxX} ${bookY}`} ink="stroke-border-strong" width={1.5} />
      <rect x={boxX} y={bookY - 16} width={boxW} height={30} rx={3} className="fill-surface-2" />
      <Txt x={boxX + 10} y={bookY + 4} tone="ink">{phone ? "Order book" : "Closed on the order book"}</Txt>
      <Stroke d={`M${hitX} ${lineY} Q ${boxX - 6} ${vaultY} ${boxX} ${vaultY}`} ink="stroke-border-strong" width={1.5} dash="3 3" />
      <rect x={boxX} y={vaultY - 16} width={boxW} height={30} rx={3} className="fill-surface-2" />
      <Txt x={boxX + 10} y={vaultY + 4} tone="ink">{phone ? "Liquidation vault" : "Taken by the vault"}</Txt>
    </>
  );
}

/** Market names the drawing shows as examples: real markets, no figure about them. */
const NATIVE_EXAMPLES = ["BTC", "ETH", "HYPE", "SOL", "ZEC", "XRP"] as const;
// The first four are short names: a phone draws only those.
const HIP3_EXAMPLES = ["NVDA", "SOXL", "MU", "ANT", "SP500", "GOOGL"] as const;

function Chips({ x, y, width, names, dex }: { x: number; y: number; width: number; names: readonly string[]; dex?: string }) {
  const chip = (width - 8) / 2;
  return (
    <>
      {names.map((name, k) => {
        const cx = x + (k % 2) * (chip + 8);
        const cy = y + Math.floor(k / 2) * 38;
        return (
          <g key={name}>
            <rect x={cx} y={cy} width={chip} height={30} rx={3} className="fill-surface-2" />
            <Txt x={cx + chip / 2} y={cy + 20} tone="name" anchor="middle">
              {name}
              {dex && <tspan dx={6} className="fill-text-secondary text-[12px] font-normal">{dex}</tspan>}
            </Txt>
          </g>
        );
      })}
    </>
  );
}

/** Step 5: native markets listed by Hyperliquid, HIP-3 markets opened by builders who stake HYPE. */
export function TwoKindsArt({ width, height }: TutorialArtSize) {
  const phone = width < PHONE;
  const pad = sideOf(width);
  const gutter = phone ? 16 : 48;
  const column = (width - 2 * pad - gutter) / 2;
  const right = pad + column + gutter;
  const top = phone ? 60 : 52;
  const chipsY = top + (phone ? 18 : 46);
  const rule = pad + column + gutter / 2;
  return (
    <>
      <Txt x={pad} y={top} tone="ink" className="text-[15px] font-semibold">Native</Txt>
      {!phone && <Txt x={pad} y={top + 24}>Listed by Hyperliquid</Txt>}
      <Chips x={pad} y={chipsY} width={column} names={phone ? NATIVE_EXAMPLES.slice(0, 4) : NATIVE_EXAMPLES} />
      <line x1={rule} x2={rule} y1={top - 18} y2={height - 24} className="stroke-border-subtle" />
      <Txt x={right} y={top} tone="ink" className="text-[15px] font-semibold">HIP-3</Txt>
      {!phone && <Txt x={right} y={top + 24}>Opened by builders who stake HYPE</Txt>}
      <Chips x={right} y={chipsY} width={column} names={phone ? HIP3_EXAMPLES.slice(0, 4) : HIP3_EXAMPLES} dex="xyz" />
    </>
  );
}
