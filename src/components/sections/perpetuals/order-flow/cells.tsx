import { BAR_TONE_CLASS } from "@/components/socle/tones";
import type { TradeSide } from "@/services/perps";
import { EXECUTED_TAG, EXECUTED_WORDS, SIDE_TONE, SIDE_WORDS, type ExecutedKind } from "./model";

/**
 * A side as the tables write it: a small square (the tone of a side: ink for a buy, the quiet fill for a sell) and
 * the word. The word is always there, so a side never lives in a colour alone. No side (not known) is an empty cell.
 */
export function SideCell({ side }: { side: TradeSide | null }) {
  if (side === null) return null;
  return (
    <span className="inline-flex items-center gap-1.5">
      <i aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 rounded-[2px] ${BAR_TONE_CLASS[SIDE_TONE[side]]}`} />
      {SIDE_WORDS[side]}
    </span>
  );
}

/**
 * The tag after an executed or left figure of a running order that is not measured: `est.` for an estimate (the size
 * at the mid, times the share of the time elapsed), `live, partial` for an amount counted from the live book that does
 * not cover the whole order. A measured figure has none.
 */
export function ExecutedTag({ kind }: { kind: ExecutedKind }) {
  const tag = EXECUTED_TAG[kind];
  if (tag === null) return null;
  return (
    <em title={EXECUTED_WORDS[kind]} className="ml-1.5 whitespace-nowrap rounded-[3px] border border-border-subtle px-1 font-sans text-[12px] font-normal not-italic leading-4 text-text-secondary">
      {tag}
    </em>
  );
}

/** The small label of a trade that was a liquidation. */
export function LiquidationTag() {
  return <span className="inline-flex items-center whitespace-nowrap rounded-[3px] border border-brand/35 bg-brand/10 px-1.5 font-sans text-[12px] font-medium leading-4 text-text-primary">Liquidation</span>;
}
