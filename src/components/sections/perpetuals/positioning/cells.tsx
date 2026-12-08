import { directionTone } from "../shared/cells";
import { formatUsdFigure } from "@/lib/formatters/numberFormatting";
import { Wallet } from "../shared/Wallet";

/** The small label of a wallet that is in the cohort of the last reading. */
export function CohortTag() {
  return <span className="inline-flex h-5 items-center whitespace-nowrap rounded-[3px] border border-brand/35 bg-brand/10 px-1.5 font-sans text-[12px] font-medium leading-4 text-text-primary">Cohort</span>;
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
