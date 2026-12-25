import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotTokenRow } from "@/services/spot";
import { Tag } from "./cells";
import { capReason } from "./labels";

/**
 * A token of a volume table: its name and its marks (bridged, or new with its age). With `capColumn` a mark the market
 * cap cell of the same row already says is left out. The page of a token does not exist yet, so the name is text.
 */
export function TokenName({ row, capColumn }: { row: SpotTokenRow; capColumn: boolean }) {
  const said = capColumn ? row.marketCap.reason : null;
  const bridged = row.bridged === true && said !== "bridged";
  const isNew = row.ageDays !== null && said !== "new_token";
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate" title={row.token.name}>
        {row.token.name}
      </span>
      {bridged && <Tag title={capReason({ usd: null, reason: "bridged", largestHolderShare: null })?.long}>bridged</Tag>}
      {isNew && <Tag title={`Deployed ${formatCount(row.ageDays)} days before the read`}>{`new, ${formatCount(row.ageDays)} d`}</Tag>}
    </span>
  );
}
