import { cn } from "@/lib/utils";
import type { SpotTokensAnswer, SpotTokensRow } from "@/services/spot";
import { spanText } from "../../hip4/settled/labels";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { AddressLink, Missing } from "../shared/cells";
import { amountText, BASIS_LABEL, LIST_NOT_AVAILABLE, shareText } from "../shared/labels";
import { WRAPS } from "./cells";
import { bridgedRows } from "./model";

/** What the bridged assets panel and the Report write of a bridged token: its bridge, and who holds it. */

export interface BridgedRow {
  token: SpotTokensRow;
  /** The bridge that deployed it; null when the answer does not name it. */
  bridge: { address: string; name: string } | null;
}

/** The bridged tokens, those whose holder list is read first; each half keeps the order of the answer (most traded first). */
export function bridgedList(data: SpotTokensAnswer): BridgedRow[] {
  const named = new Map(data.bridged.data?.deployers.map((deployer) => [deployer.address, deployer.name]) ?? []);
  const rows = bridgedRows(data.tokens.data?.rows ?? []);
  return [...rows.filter((row) => row.holderShare !== null), ...rows.filter((row) => row.holderShare === null)].map((token) => {
    const name = token.deployer === null ? undefined : named.get(token.deployer);
    return { token, bridge: token.deployer !== null && name !== undefined ? { address: token.deployer, name } : null };
  });
}

const NO_LIST = "Its holder list is not read";

export const bridgeValue = ({ bridge }: BridgedRow) => (bridge ? <AddressLink address={bridge.address} name={bridge.name} /> : <Missing word="not named" reason="The bridge of this token is not named" />);

/** The largest holder; without a list, the one cell of the row that says why. */
export function largestHolderValue({ token }: BridgedRow, floor: number | null) {
  if (token.holderAddress !== null) {
    return token.holderIsSystem ? (
      <span title={token.holderAddress} className="text-text-secondary">
        System address
      </span>
    ) : (
      <AddressLink address={token.holderAddress} />
    );
  }
  const over = floor !== null && (token.volume24h ?? 0) >= floor;
  return <span className={cn(WRAPS, "text-text-tertiary")}>{over ? LIST_NOT_AVAILABLE : BASIS_LABEL.holders_unread}</span>;
}

export const holderShareValue = ({ token }: BridgedRow) => (token.holderShare === null ? <NoData reason={NO_LIST} /> : shareText(token.holderShare));

export const heldOutsideValue = ({ token }: BridgedRow) =>
  token.heldOutside === null ? <NoData reason={NO_LIST} /> : <span title={`Held by all the other holders, in ${token.name}`}>{amountText(token.heldOutside)}</span>;

/** How old the list was when the answer was built. */
export const listAgeValue = ({ token }: BridgedRow, asOf: number) => (token.holderListAt === null ? <NoData reason={NO_LIST} /> : spanText(Math.max(0, asOf - token.holderListAt)));

/** The smallest and the largest share of the largest holder, as one figure. */
export const holderRange = ({ min, max }: { min: number; max: number }) => (shareText(min) === shareText(max) ? shareText(max) : `${shareText(min)} to ${shareText(max)}`);
