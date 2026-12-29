"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { PanelStatus } from "@/components/socle/panel-state";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { TokenHolderRow } from "@/services/market/spot/types";
import type { SpotHoldersRead, SpotTokenHead } from "@/services/spot";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { AddressLink, Tag } from "../../shared/cells";
import { amountText } from "../../shared/labels";
import { unitHead } from "../format";
import { HOLDERS_SHOWN, holderShare } from "../model";

/** The holder lists are the back's aggregate of a third party's snapshot, so the panel names our own service. */
const SOURCE = "liquidterminal" as const;
const ROW_HEIGHT = 38;

export const isSystemAddress = (address: string, head: SpotTokenHead): boolean => address.toLowerCase() === head.systemAddress.toLowerCase();

interface Ranked extends TokenHolderRow {
  rank: number;
}

/** The largest holders of the token. The page mounts it only with a list to draw or one on its way: see `HoldersLine`. */
export function HoldersPanel({ head, holders: read }: { head: SpotTokenHead; holders: SpotHoldersRead }) {
  const phone = useIsPhone();
  const { list, isLoading, isStale, refetch } = read;
  const rows = useMemo<Ranked[]>(() => (list?.holders ?? []).map((row, index) => ({ ...row, rank: index + 1 })), [list]);
  const holdersCount = list?.holdersCount ?? 0;
  const totalBalance = list?.totalBalance ?? 0;
  const lastUpdate = list?.lastUpdate ?? 0;
  const unit = head.token.name;

  const columns = useMemo(() => {
    const share = (row: Ranked) => holderShare(row.amount, totalBalance);
    const address = (row: Ranked) => (
      <span className="flex min-w-0 flex-col">
        <span className="flex min-w-0 items-center gap-1.5 leading-[18px]">
          <AddressLink address={row.address} />
          {isSystemAddress(row.address, head) && <Tag title="Where the token crosses to HyperEVM: a balance held there is kept for that crossing">system address</Tag>}
        </span>
        {phone && <span className="mono text-[12px] leading-4 text-text-secondary">{`${amountText(row.amount)} ${unit}`}</span>}
      </span>
    );
    const list: Array<DataTableColumn<Ranked>> = [
      { id: "rank", header: "#", width: "24px", cell: (row) => <span className="mono text-text-secondary">{row.rank}</span> },
      { id: "address", header: "Address", width: "minmax(0,1fr)", cell: address },
      { id: "share", header: "Share", width: "minmax(52px,auto)", numeric: true, cell: share },
    ];
    if (!phone) list.push({ id: "balance", header: unitHead("Balance", unit), width: "minmax(72px,auto)", numeric: true, cell: (row) => amountText(row.amount) });
    return list;
  }, [phone, totalBalance, unit, head]);

  let status: PanelStatus = "ready";
  if (isLoading) status = "loading";
  else if (isStale) status = "stale";
  const first = rows[0];
  const claim = first && totalBalance > 0 ? `The largest holder of ${unit} has ${holderShare(first.amount, totalBalance)} of the balances held.` : undefined;

  return (
    <Panel
      id="spot-token-holders"
      title="Holders"
      suffix={rows.length > 0 ? `first ${formatCount(rows.length)} of ${formatCount(holdersCount)}` : undefined}
      capture={{ filename: "spot-token-holders", claim }}
      figures={
        first && (
          <Figures>
            <Figure label="Holders" value={formatCount(holdersCount)} sub="addresses" />
            <Figure label="Largest holder" value={holderShare(first.amount, totalBalance)} sub={isSystemAddress(first.address, head) ? "the system address" : "of the balances held"} />
            <Figure label="Balances held" size="sm" value={amountText(totalBalance)} sub={`${unit}, staked included`} />
          </Figures>
        )
      }
      // An image says it in its claim already, and keeps the line for the tenth holder.
      legend={
        first && (
          <div data-capture-hide>
            <Legend className="!whitespace-normal" items={[{ label: "Shares of the balances held, staked included" }]} />
          </div>
        )
      }
      door={{ label: "Wallet tracker", href: "/market/tracker" }}
      source={SOURCE}
      readAt={lastUpdate > 0 ? lastUpdate * 1000 : null}
      status={status}
      onRetry={refetch}
      emptyLabel="No holder"
      skeletonSize={HOLDERS_SHOWN}
      reserveHeight={HOLDERS_SHOWN * ROW_HEIGHT + 28}
    >
      {rows.length > 0 && <DataTable caption={`The largest holders of ${unit}`} columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={ROW_HEIGHT} />}
    </Panel>
  );
}

/**
 * Why there is no holder list, as one line; null when the panel has one to draw, or one on its way. When two listed
 * tokens share the name, no list is asked: it could be the other one's.
 */
export function holdersLine(head: SpotTokenHead, holders: SpotHoldersRead): { title: string; text: string; retry: boolean } | null {
  if (head.holdersName === null) return { title: "Holders are not read", text: `Two listed tokens carry the name ${head.token.name}.`, retry: false };
  if (holders.missing) return { title: "No holder list for this token", text: "It is not read yet.", retry: false };
  if (holders.list === null && holders.error !== null) return { title: "Holders could not be read", text: "The list did not come back.", retry: true };
  if (holders.list !== null && holders.list.holders.length === 0) return { title: "No holder", text: "The list read is empty.", retry: false };
  return null;
}
