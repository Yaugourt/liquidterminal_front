"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotTokensAnswer } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { spotDoor } from "../../shared/doors";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { bridgedList, bridgeValue, heldOutsideValue, holderRange, holderShareValue, largestHolderValue, listAgeValue, type BridgedRow } from "../bridged";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";
import { TokenCell, volumeValue } from "../cells";
import { listFloor } from "../model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer) => answer.bridged;
const EXPECTED = ["hyperliquid"] as const;
/** Rows before "Show all". */
const PAGE = 10;

/** The holder columns are there when a list was read: off or unread, they would be empty on every row. */
function columns(floor: number | null, asOf: number, withLists: boolean): ReadonlyArray<FitColumn<BridgedRow>> {
  const list: Array<FitColumn<BridgedRow> | false> = [
    { id: "token", header: "Token", width: track(164, true), need: 164, fold: 0, cell: (row) => <TokenCell row={row.token} mark={false} /> },
    { id: "bridge", header: "Bridge", width: "minmax(64px,0.6fr)", need: 64, fold: 2, cell: bridgeValue },
    { id: "volume", header: "Volume, 24h", width: track(96, true), need: 96, fold: 0, numeric: true, cell: (row) => volumeValue(row.token) },
    withLists && { id: "holder", header: "Largest holder", width: "minmax(132px,1.4fr)", need: 132, fold: 0, cell: (row) => largestHolderValue(row, floor) },
    withLists && { id: "share", header: "Its share", width: track(64), need: 64, fold: 0, numeric: true, cell: holderShareValue },
    withLists && { id: "outside", header: "Held outside it", width: track(104), need: 104, fold: 1, numeric: true, cell: heldOutsideValue },
    withLists && { id: "age", header: "List age", width: track(72), need: 72, fold: 3, numeric: true, cell: (row) => listAgeValue(row, asOf) },
  ];
  return list.filter((column): column is FitColumn<BridgedRow> => column !== false);
}

/** The bridged assets: what they trade, and who holds them. Facts only: no market cap and no estimate. */
export const BridgedPanel = memo(function BridgedPanel({ read }: { read: SpotTokensRead }) {
  const phone = useIsPhone();
  // On a cold start the API has counted no deployer yet: that is not an empty list.
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => bridgedReady(data) && data.deployers.length === 0 });
  const data = read.data;
  const block = data?.bridged ?? null;
  const bridged = block?.data ?? null;
  const rows = useMemo(() => (data ? bridgedList(data) : []), [data]);
  const floor = data ? listFloor(data) : null;
  const withLists = rows.some((row) => row.token.holderShare !== null);
  /** False when the holder checks are switched off: the figure about them is then left out. */
  const listsOn = data?.glance.data ? data.glance.data.holderLists !== null : true;
  const asOf = data?.asOf ?? 0;
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(floor, asOf, withLists), boxWidth), [floor, asOf, withLists, boxWidth]);
  const note = block ? blockNote(block) : null;
  const ready = bridgedReady(bridged);
  const wait = <NoData reason={BRIDGED_WAIT.reason} />;
  const claim = ready && bridged && bridged.share !== null ? `Bridged assets carry ${shareText(bridged.share)} of the Hyperliquid spot volume in 24 hours.` : undefined;
  const legend = [
    ...(bridged && ready ? [{ label: `A bridged asset is a token of ${bridged.deployers.map((deployer) => deployer.name).join(" or ")}` }, { label: "Whether a reserve covers it is not checked" }] : []),
    ...(withLists && ready ? [{ label: "Largest holder: its share of all the balances held" }] : []),
    ...(note ? [{ label: note }] : []),
  ];

  return (
    <Panel
      id="spot-tokens-bridged"
      title="Bridged assets"
      suffix="24h"
      capture={{ filename: "spot-bridged-assets", claim }}
      figures={
        bridged && (
          <Figures>
            <Figure label="Share of spot volume" value={!ready ? wait : bridged.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(bridged.share)} sub={ready ? `${formatUsdFigure(bridged.volume24h)} in 24h` : BRIDGED_WAIT.words} />
            {listsOn && (
              <Figure
                label="Largest holder's share"
                size="sm"
                value={!ready ? wait : bridged.holderShare === null ? <NoData reason="No holder list of a bridged token is read" /> : holderRange(bridged.holderShare)}
                sub={!ready ? BRIDGED_WAIT.words : bridged.holderShare === null ? "no list read" : `on ${formatCount(bridged.holderShare.lists)} ${bridged.holderShare.lists === 1 ? "list" : "lists"} read`}
              />
            )}
          </Figures>
        )
      }
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      door={spotDoor("Overview")}
      skeletonSize={6}
      reserveHeight={360}
      emptyLabel="No bridged asset listed"
      {...state}
    >
      {!ready ? (
        <p className="text-[13px] leading-5 text-text-secondary">{`${BRIDGED_WAIT.reason}: the bridged assets are not counted yet.`}</p>
      ) : rows.length === 0 ? (
        <p className="text-[13px] leading-5 text-text-secondary">{data?.tokens.data ? "No bridged asset listed" : "The list of tokens is not read"}</p>
      ) : phone ? (
          <PhoneCards
            rows={rows}
            rowId={(row) => String(row.token.index)}
            title="Bridged assets"
            description="The bridged tokens, their 24 hour volume and their largest holder."
            card={(row) => (
              <PhoneCard
                head={
                  <>
                    <TokenCell row={row.token} mark={false} />
                    <span className="ml-auto text-[13px] text-text-secondary">{bridgeValue(row)}</span>
                  </>
                }
                values={
                  row.token.holderShare !== null
                    ? [<CardValue key="v" label="Volume, 24h" value={volumeValue(row.token)} />, <CardValue key="s" label="Largest holder" value={holderShareValue(row)} />, <CardValue key="o" label="Held outside it" value={heldOutsideValue(row)} />]
                    : withLists
                      ? [<CardValue key="v" label="Volume, 24h" value={volumeValue(row.token)} />, <CardValue key="h" label="Largest holder" value={largestHolderValue(row, floor)} words />]
                      : [<CardValue key="v" label="Volume, 24h" value={volumeValue(row.token)} />]
                }
              />
            )}
          />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The bridged assets and their largest holders" columns={table} rows={rows} rowId={(row) => String(row.token.index)} rowHeight={38} pageSize={PAGE} captureRows={10} emptyLabel="No bridged asset listed" />
        </div>
      )}
    </Panel>
  );
});
