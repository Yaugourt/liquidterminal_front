"use client";

import { memo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotLaunches, SpotUnpairedRow } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spotDoor } from "../../shared/doors";
import { hypeAmount } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { TokenLink } from "../../shared/TokenLink";
import { evmCell, pairCell, supplyCell } from "../cells";
import { agoText, minuteText, spanDays } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.unpaired;
const EXPECTED = ["hyperliquid", "liquidterminal"] as const;

const tokenCell = (row: SpotUnpairedRow) => (
  <span className="inline-flex min-w-0 items-baseline gap-1.5">
    <TokenLink token={row.token} className="truncate font-medium" />
    <span title="Token number" className="mono text-[12px] text-text-tertiary">
      #{row.token.index}
    </span>
  </span>
);

/** The columns of the table; `readAt` dates the "ago" of a sale. */
export function unpairedColumns(readAt: number): FitColumn<SpotUnpairedRow>[] {
  return [
    { id: "token", header: "Token", width: track(150, true), need: 150, fold: 0, cell: tokenCell },
    { id: "sold", header: "Sold, ago", width: track(72), need: 72, fold: 0, numeric: true, cell: (row) => <span title={`${minuteText(row.soldAt)} UTC`}>{agoText(readAt, row.soldAt)}</span> },
    { id: "pair", header: "Pair", width: track(120, true), need: 120, fold: 0, cell: pairCell },
    { id: "paid", header: "Paid, HYPE", width: track(84), need: 84, fold: 3, numeric: true, cell: (row) => hypeAmount(row.paidHype) },
    { id: "supply", header: "Maximum supply", width: track(108), need: 108, fold: 2, numeric: true, cell: supplyCell },
    { id: "evm", header: "EVM link", width: track(96), need: 96, fold: 1, cell: evmCell },
  ];
}

/** The tokens bought in the last 30 days, the ones with no pair first, and which of the next steps show. */
export const UnpairedPanel = memo(function UnpairedPanel({ read }: { read: SpotLaunchesRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.unpaired ?? null;
  const data = block?.data ?? null;
  const readAt = block?.readAt ?? read.data?.asOf ?? 0;
  const asOf = read.data?.asOf ?? 0;
  const note = block ? blockNote(block) : null;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const claim = data
    ? `${formatCount(data.withoutPair)} of the ${formatCount(data.sold)} tokens sold at the spot deploy auction in the last 30 days have no pair at the read.`
    : undefined;

  return (
    <Panel
      id="spot-launches-unpaired"
      title="Sold, no pair yet"
      suffix={data ? `sold ${spanDays(data.since, asOf)}` : "last 30 days"}
      capture={data && data.rows.length > 0 ? { filename: "spot-sold-no-pair", claim } : false}
      figures={
        data && (
          <Figures>
            <Figure label="No pair yet" value={formatCount(data.withoutPair)} sub={`of ${formatCount(data.sold)} sold in 30 days`} />
            {data.oldestWithoutPairAt !== null && <Figure label="Waiting longest" size="sm" value={agoText(readAt, data.oldestWithoutPairAt)} sub="since its sale" />}
          </Figures>
        )
      }
      legend={
        <Legend
          className="!whitespace-normal"
          items={[
            { label: "Sold means bought at the auction: nothing says a deploy is still going on" },
            { label: "No pair first" },
            ...(data && data.unmatched > 0 ? [{ label: `${formatCount(data.unmatched)} ${data.unmatched === 1 ? "sale" : "sales"} with no listed token ${data.unmatched === 1 ? "is" : "are"} not in the table` }] : []),
            ...(note ? [{ label: note }] : []),
          ]}
        />
      }
      door={spotDoor("Tokens")}
      skeletonSize={7}
      reserveHeight={260}
      {...state}
    >
      {data &&
        (data.rows.length === 0 ? (
          <p className="text-[13px] leading-5 text-text-secondary">No token was sold in these days</p>
        ) : phone ? (
          <PhoneCards
            rows={data.rows}
            rowId={(row) => String(row.token.index)}
            title="Sold, no pair yet"
            description="The tokens sold in the last 30 days, the ones with no pair first."
            card={(row) => (
              <PhoneCard
                head={
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    {tokenCell(row)}
                    <span className="text-[12px] text-text-secondary">{`${hypeAmount(row.paidHype)} HYPE, ${agoText(readAt, row.soldAt)} ago`}</span>
                  </span>
                }
                values={[<CardValue key="p" label="Pair" value={pairCell(row)} words />, <CardValue key="s" label="Maximum supply" value={supplyCell(row)} />, <CardValue key="e" label="EVM link" value={evmCell(row)} words />]}
              />
            )}
          />
        ) : (
          <div ref={boxRef} className="min-w-0">
            <DataTable caption="The tokens sold in the last 30 days" columns={fitColumns(unpairedColumns(readAt), boxWidth)} rows={data.rows} rowId={(row) => String(row.token.index)} rowHeight={32} />
          </div>
        ))}
    </Panel>
  );
});
