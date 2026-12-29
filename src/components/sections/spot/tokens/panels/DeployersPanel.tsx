"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotDeployerRow, SpotTokensAnswer } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { spotDoor } from "../../shared/doors";
import { deployerLink, lastLaunchValue } from "../deployers";
import type { SpotTokensRead } from "../read";
import { BRIDGED_WAIT, bridgedReady } from "../../shared/figures";

const pick = (answer: SpotTokensAnswer) => answer.deployers;
const EXPECTED = ["hyperliquid"] as const;

function columns(max: number): ReadonlyArray<FitColumn<SpotDeployerRow>> {
  return [
    { id: "deployer", header: "Deployer", width: "minmax(116px,1fr)", need: 116, fold: 0, cell: deployerLink },
    {
      id: "tokens",
      header: "Tokens",
      width: "minmax(104px,1.4fr)",
      need: 104,
      fold: 0,
      numeric: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-1 items-center justify-end gap-3">
          <span className="min-w-0 flex-1">
            <BarCell segments={[{ value: row.tokens, tone: "hip3" }]} max={max} />
          </span>
          <span className="mono w-[28px] shrink-0 text-right">{formatCount(row.tokens)}</span>
        </span>
      ),
    },
    { id: "paired", header: "Base of a pair", width: track(88), need: 88, fold: 2, numeric: true, cell: (row) => formatCount(row.baseTokens) },
    { id: "volume", header: "Volume, 24h", width: track(84), need: 84, fold: 1, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
    { id: "last", header: "Last launch", width: track(84), need: 84, fold: 3, numeric: true, cell: lastLaunchValue },
  ];
}

/** The ten addresses that deployed the most tokens. A known bridge deployer is named. */
export const DeployersPanel = memo(function DeployersPanel({ read }: { read: SpotTokensRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const data = read.data;
  const block = data?.deployers ?? null;
  const deployers = block?.data ?? null;
  const rows = useMemo(() => deployers?.rows ?? [], [deployers]);
  const max = Math.max(0, ...rows.map((row) => row.tokens));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(max), boxWidth), [max, boxWidth]);
  // Those the shares are not of: no details, details not read, or details that name no deployer.
  const glance = data?.glance.data ?? null;
  const uncounted = glance?.deployers ? glance.tokens.total - glance.deployers.tokens : 0;
  const note = block ? blockNote(block) : null;
  const first = rows[0];
  // On a cold start the addresses listed are those read so far: no share of the deployers is given.
  const ready = bridgedReady(data?.bridged.data);
  const claim = ready && first && deployers && deployers.topShare !== null ? `Ten addresses deployed ${shareText(deployers.topShare)} of the Hyperliquid spot tokens that have a known deployer.` : undefined;
  const legend = [
    ...(rows.length > 0 ? [{ label: "Deployer: the address in the token's details, else in its past deploy sale" }] : []),
    ...(ready ? [] : [{ label: `${BRIDGED_WAIT.reason}: the list is not complete` }]),
    ...(uncounted > 0 ? [{ label: `Not counted: ${formatCount(uncounted)} ${uncounted === 1 ? "token" : "tokens"} without a known deployer` }] : []),
    ...(note ? [{ label: note }] : []),
  ];

  return (
    <Panel
      id="spot-tokens-deployers"
      title="Deployers"
      suffix={!ready ? "read so far" : rows.length > 0 ? `top ${formatCount(rows.length)}` : undefined}
      capture={{ filename: "spot-deployers", claim }}
      figures={
        deployers && (
          <Figures>
            {ready ? (
              <Figure label={`Top ${formatCount(rows.length)} share`} value={deployers.topShare === null ? <NoData reason="No token has a known deployer" /> : shareText(deployers.topShare)} sub="of tokens with a deployer" />
            ) : (
              <Figure label="Share of the largest deployers" value={<NoData reason={BRIDGED_WAIT.reason} />} sub={BRIDGED_WAIT.words} />
            )}
          </Figures>
        )
      }
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      skeletonSize={10}
      reserveHeight={360}
      emptyLabel="No deployer read"
      door={spotDoor("Launches")}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Deployers"
          description="The addresses that deployed the most spot tokens."
          card={(row) => (
            <PhoneCard
              head={deployerLink(row)}
              values={[<CardValue key="t" label="Tokens" value={formatCount(row.tokens)} />, <CardValue key="v" label="Volume, 24h" value={formatUsdFigure(row.volume24h)} />, <CardValue key="l" label="Last launch" value={lastLaunchValue(row)} />]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="The addresses that deployed the most spot tokens" columns={table} rows={rows} rowId={(row) => row.address} rowHeight={30} captureRows={10} emptyLabel="No deployer read" />
        </div>
      )}
    </Panel>
  );
});
