import { MarketName } from "@/components/socle/DexTag";
import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { PositioningMember } from "@/services/perps";
import { directionTone } from "../shared/cells";
import { marketHref, marketText } from "../shared/labels";
import { Wallet } from "../shared/Wallet";

/** The small label of a wallet that is in the cohort of the last reading. */
export function CohortTag() {
  return <span className="inline-flex items-center whitespace-nowrap rounded-[3px] border border-brand/35 bg-brand/10 px-1.5 font-sans text-[12px] font-medium leading-4 text-text-primary">Cohort</span>;
}

/** A ranked wallet: its address with the door to the tracker, and the Cohort label when it is one of the top traders the page follows. */
export function RankedWallet({ address, inCohort }: { address: string; inCohort: boolean | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      <Wallet address={address} />
      {inCohort === true && <CohortTag />}
    </span>
  );
}

/** A result in dollars, in the colour of its direction: a gain is up, a loss down (a result, not a side). */
export const resultCell = (value: number | null) => {
  if (value === null) return null;
  const tone = directionTone(value);
  return <span className={tone === "up" ? "text-up" : tone === "down" ? "text-down" : undefined}>{formatUsdFigure(value, { signed: true })}</span>;
};

/**
 * The three largest positions of a wallet, as the Long and short legend draws a side: a small square (native tone
 * long, muted tone short) before the coin, which is a link to its market page. The side is also in the square's
 * title and in text for a screen reader, so it never lives in a colour alone.
 */
export function TopPositions({ positions, total }: { positions: PositioningMember["topCoins"]; total: number }) {
  if (positions.length === 0 && total <= 0) return null;
  // The wallet's count of positions is not a column: it shows here only when it holds more than the coins listed.
  const more = total - positions.length;
  return (
    <span className="inline-flex items-center gap-3">
      {positions.map((position) => (
        <span key={`${position.coin}:${position.side}`} className="inline-flex items-center gap-1.5" title={`${marketText(position.coin)}, ${position.side}, ${formatUsdFigure(position.notional)}`}>
          <i aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${BAR_TONE_CLASS[position.side === "long" ? "native" : "muted"]}`} />
          <MarketName id={position.coin} href={marketHref(position.coin)} />
          <span className="sr-only">{position.side}</span>
        </span>
      ))}
      {more > 0 && (
        <span className="mono text-text-secondary" title={`${formatCount(more)} more positions`}>
          +{formatCount(more)}
        </span>
      )}
    </span>
  );
}
