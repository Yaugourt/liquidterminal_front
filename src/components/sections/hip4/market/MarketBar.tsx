import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { Hip4MarketHead } from "@/services/hip4";
import { DeployerName } from "../shared/DeployerName";
import { categoryText } from "../shared/labels";
import { marketNumber, marketTitle, outcomesText, STATE_TEXT } from "./labels";

const TAG = "inline-flex items-center gap-1 rounded-[3px] border border-border-subtle px-1.5 text-[12px] font-normal not-italic leading-5 text-text-secondary";

/**
 * The strip above the figures: the way back to the Markets tab, the market's title (third-party data, verbatim, whole),
 * its category, who deployed it, the state the back judged, and its number. Before an answer only the way back and the
 * number of the address are drawn.
 */
export function MarketBar({ head, number }: { head: Hip4MarketHead | null; number: string | null }) {
  const deployer = head?.deployer ?? null;
  return (
    <div data-market-bar className="px-[var(--page-px)] pt-[var(--page-gut)]">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link href="/hip4/markets" className="focus-ring inline-flex h-7 items-center gap-1 rounded-control text-[13px] text-text-secondary hover:text-text-primary max-[760px]:h-11">
          <ChevronLeft aria-hidden size={16} />
          Markets
        </Link>
        {head && (
          <h2 data-market-title className="min-w-0 max-w-full break-words text-[22px] font-semibold leading-8 tracking-[-0.02em] max-[760px]:basis-full max-[760px]:text-[20px] max-[760px]:leading-7">
            {marketTitle(head)}
          </h2>
        )}
        {head && (
          <span className="flex flex-wrap items-center gap-2">
            {head.category !== null && <em className={TAG}>{categoryText(head.category)}</em>}
            {deployer?.name != null && (
              <em className={TAG}>
                <DeployerName deployer={deployer.name} listed={deployer.address !== null} />
              </em>
            )}
            <em data-market-state={head.state} className={`${TAG} ${head.state === "live" ? "text-text-primary" : ""}`}>
              {STATE_TEXT[head.state]}
            </em>
          </span>
        )}
      </div>
      {(head || number) && (
        <p className="mt-1 text-[13px] leading-5 text-text-secondary">
          <span className="mono">{head ? marketNumber(head) : number}</span>
          {head && (
            <span>
              {head.kind === "question" ? ` · question${head.namedOutcomes === null ? "" : ` of ${outcomesText(head.namedOutcomes)}, and Other`}` : " · isolated outcome"}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
