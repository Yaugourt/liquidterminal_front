import { formatUtcClock } from "@/lib/formatters/dateFormatting";
import type { Hip4SidePrice } from "@/services/hip4";
import { ageText, priceText } from "../deployer/labels";
import { Dash, stack } from "../shared/cells";
import { fullDay, sideWhy } from "./labels";

/** The last trade of a side: its price and, under it, how old it was at the read. A side without one says why. */
export function PriceValue({ price, readAt, end = true }: { price: Hip4SidePrice; readAt: number | null; end?: boolean }) {
  if (price.value === null) return <Dash why={sideWhy(price)} end={end} />;
  const when = price.at === null ? "" : `Traded ${fullDay(price.at)} at ${formatUtcClock(price.at)} UTC`;
  const tip = [when, price.complement ? "taken from the other side: one minus its price" : ""].filter(Boolean).join(", ");
  return (
    <span className={stack(end)} title={tip || undefined}>
      <span className="mono leading-[18px]">{priceText(price.value)}</span>
      {price.at !== null && readAt !== null && <span className="whitespace-nowrap font-sans text-[12px] leading-4 text-text-secondary">{`${ageText(price.at, readAt)} old`}</span>}
    </span>
  );
}

/**
 * Whose book or prices a panel draws, on a line of its own: a panel's head holds one line and would cut a long name,
 * and a name is read whole on a touch screen.
 */
export function PanelSubject({ kind, name }: { kind: "Outcome" | "Side"; name: string }) {
  return (
    <p data-panel-subject className="mb-3 break-words text-[13px] leading-5 text-text-secondary [overflow-wrap:anywhere]">
      {kind} <b className="font-semibold text-text-primary">{name}</b>
    </p>
  );
}
