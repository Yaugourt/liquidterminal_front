"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotDeployRow, SpotOverview } from "@/services/spot";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { spanText } from "../../../hip4/settled/labels";
import { spotDoor } from "../../shared/doors";
import { blockNote } from "../../shared/reasons";
import { deployedCell, deployerCell, paidCell, volumeCell } from "../deployCells";
import { lastDeploy } from "../model";
import type { SpotRead } from "../read";
import { TokenLink } from "../../shared/TokenLink";

const pick = (answer: SpotOverview) => answer.deploys;
const EXPECTED = ["hyperliquid"] as const;
const rowId = (row: SpotDeployRow) => String(row.token.index);

/**
 * The latest tokens deployed (the highest token indexes): what each paid at the auction, when, what it trades and who
 * deployed it. A token Hyperliquid gives no details for reads "not read", never 0. An age counts from the read.
 */
export function DeploysPanel({ read }: { read: SpotRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.deploys ?? null;
  const rows = useMemo(() => block?.data?.rows ?? [], [block]);
  const readAt = block?.readAt ?? null;
  const floorHype = read.data?.auction.data?.floorHype ?? null;
  const last = lastDeploy(rows);
  const readRows = rows.filter((row) => row.paidHype !== null);
  const atFloor = floorHype === null ? null : readRows.filter((row) => row.paidHype === floorHype).length;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const note = block ? blockNote(block) : null;

  const columns = useMemo(() => {
    const list: Array<FitColumn<SpotDeployRow>> = [
      { id: "token", header: "Token", width: track(84, true), need: 84, fold: 0, cell: (row) => <TokenLink token={row.token} className="truncate" /> },
      { id: "paid", header: "Paid, HYPE", width: track(80), need: 80, fold: 0, numeric: true, cell: paidCell },
      { id: "deployed", header: "Deployed", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => deployedCell(row, readAt) },
      { id: "volume", header: "Volume, 24h", width: track(96), need: 96, fold: 1, numeric: true, cell: volumeCell },
      { id: "deployer", header: "Deployer", width: track(104), need: 104, fold: 2, cell: deployerCell },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [readAt, phone, boxWidth]);

  const claim = last && readAt !== null && last.deployedAt !== null ? `The latest token deployed on Hyperliquid spot is ${last.token.name}, ${spanText(readAt - last.deployedAt)} before the read.` : undefined;

  return (
    <Panel
      id="spot-deploys"
      title="Latest deploys"
      suffix={rows.length > 0 ? `${formatCount(rows.length)} newest tokens` : "newest tokens"}
      capture={{ filename: "spot-latest-deploys", claim }}
      figures={
        rows.length > 0 && (
          <Figures>
            {last && readAt !== null && last.deployedAt !== null && <Figure label="Last deploy" value={`${spanText(readAt - last.deployedAt)} ago`} sub={<TokenLink token={last.token} />} />}
            {atFloor !== null && readRows.length > 0 && <Figure label="Paid the floor" size="sm" value={`${formatCount(atFloor)} of ${formatCount(readRows.length)}`} sub="tokens with a price read" />}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Ages counted from the read", captureHide: true }, ...(note ? [{ label: note }] : [])]} className="!whitespace-normal" />}
      door={spotDoor("Launches")}
      skeletonSize={8}
      reserveHeight={360}
      emptyLabel="No deploy to list"
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={rowId}
          title="Latest deploys"
          description="The newest tokens deployed on Hyperliquid spot."
          card={(row) => (
            <PhoneCard
              head={
                <>
                  <TokenLink token={row.token} className="min-w-0 truncate" />
                  <span className="ml-auto shrink-0 text-[13px]">{deployerCell(row)}</span>
                </>
              }
              values={[
                <CardValue key="p" label="Paid, HYPE" value={paidCell(row)} />,
                <CardValue key="d" label="Deployed" value={deployedCell(row, readAt)} />,
                <CardValue key="v" label="Volume, 24h" value={volumeCell(row)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The newest tokens deployed on Hyperliquid spot" columns={columns} rows={rows} rowId={rowId} rowHeight={38} captureRows={8} emptyLabel="No deploy to list" />
        </div>
      )}
    </Panel>
  );
}
