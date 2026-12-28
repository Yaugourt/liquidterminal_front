import type { SpotSaleTokenReason, SpotSale, SpotSaleRef, SpotTokenRef, SpotUnpairedRow } from "@/services/spot";
import { AddressLink, Missing, Tag } from "../shared/cells";
import { amountText, hypeAmount, volumeText } from "../shared/labels";
import { TokenLink } from "../shared/TokenLink";
import { spanText } from "../../hip4/settled/labels";
import { SALE_TOKEN_WORDS, SALE_VOLUME_WORDS, SUPPLY_WORDS } from "./model";

/** The cells the panels and the Report of the Launches tab write the same way. */

/** The token of a sale, the door to its page; else why none is named. */
export function SaleToken({ token, reason, number = false }: { token: SpotTokenRef | null; reason: SpotSaleTokenReason | null; number?: boolean }) {
  if (token === null) return <Missing {...SALE_TOKEN_WORDS[reason ?? "unmatched"]} />;
  return (
    <span className="inline-flex min-w-0 items-baseline gap-1.5">
      <TokenLink token={token} className="truncate font-medium" />
      {number && (
        <span title="Token number" className="mono text-[12px] text-text-tertiary">
          #{token.index}
        </span>
      )}
    </span>
  );
}

export const refToken = (ref: SpotSaleRef) => <SaleToken token={ref.token} reason={ref.tokenReason} />;

/** A token's name as plain words, for a tip or a sentence. */
export const saleName = (token: SpotTokenRef | null, reason: SpotSaleTokenReason | null): string => token?.name ?? SALE_TOKEN_WORDS[reason ?? "unmatched"].word;

/** Why a sale does not fit the rule, in figures. */
export const offRuleText = (sale: SpotSale): string =>
  sale.slot ? `Paid ${hypeAmount(sale.paid)} HYPE where the rule of the slots gives ${hypeAmount(sale.slot.ruleHype)} HYPE at that point of the slot` : "";

export const OffRuleTag = ({ sale }: { sale: SpotSale }) => <Tag title={offRuleText(sale)}>Off the rule</Tag>;

/** What a sale paid, marked when it does not fit the rule. The column or the card says the unit. */
export function PaidCell({ sale }: { sale: SpotSale }) {
  return (
    <span className="inline-flex items-center justify-end gap-2 whitespace-nowrap">
      {sale.slot?.offRule && <OffRuleTag sale={sale} />}
      <span className="mono">{hypeAmount(sale.paid)}</span>
    </span>
  );
}

export const startValue = (sale: SpotSale) => {
  if (!sale.slot) return <Missing word="not read" reason="The slots are not computed" />;
  return sale.slot.startHype === null ? <Missing word="off the rule" reason="The sale does not fit the rule: no start price is computed" /> : hypeAmount(sale.slot.startHype);
};

export const afterValue = (sale: SpotSale) => (sale.slot ? spanText(sale.slot.soldAfterMs) : <Missing word="not read" reason="The slots are not computed" />);

export const volumeValue = (sale: SpotSale) => {
  if (sale.volume24h !== null) return volumeText(sale.volume24h);
  return <Missing {...SALE_VOLUME_WORDS[sale.volumeReason ?? "no_context"]} />;
};

export const deployerCell = (sale: SpotSale) => (
  <span className="flex min-w-0 items-center gap-1.5">
    <AddressLink address={sale.deployer} />
    {sale.deployerName !== null && <Tag title={`${sale.deployerName}: deploys bridged assets`}>bridge deployer</Tag>}
  </span>
);

export const supplyCell = (row: SpotUnpairedRow) => (row.maxSupply !== null ? amountText(row.maxSupply) : <Missing {...SUPPLY_WORDS[row.maxSupplyReason ?? "details_unread"]} />);

export const evmCell = (row: SpotUnpairedRow) => {
  if (row.evmLinked === null) return <Missing word="not read" reason="The details of this token are not read" />;
  return row.evmLinked ? "Linked" : "Not linked";
};

export const pairCell = (row: SpotUnpairedRow) => (row.pairs.length > 0 ? <span title={row.pairs.join(", ")}>{row.pairs.join(", ")}</span> : <Missing word="no pair" reason="Hyperliquid lists no pair for this token at the read" />);
