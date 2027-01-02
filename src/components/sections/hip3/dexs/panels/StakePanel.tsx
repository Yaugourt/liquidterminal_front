"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { BAR_TONE_CLASS } from "@/components/socle/tones";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import { formatReadTime } from "@/lib/formatters/dateFormatting";
import type { Hip3Dexs } from "@/services/hip3";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { Wallet } from "../../../perpetuals/shared/Wallet";
import { DexTags } from "../../shared/DexTags";
import { fitColumns, track, type FitColumn } from "../../shared/fitColumns";
import { pctText } from "../../shared/labels";
import { hypeText, joinNames } from "../labels";
import { deployerRows, stakeFigures, stakeScale, statusByDex, type DeployerRow } from "../model";
import type { Hip3DexsRead } from "../read";

const pick = (answer: Hip3Dexs) => answer.stake;
const EXPECTED = ["hyperliquid"] as const;
const NOT_READ = "The stake of this deployer is not read yet";

const stakeTitle = (row: DeployerRow) => (row.stake?.stale ? `Read ${formatReadTime(row.stake.readAt, "stamp")}, older than the limit of the registry` : undefined);

/** The delegated HYPE of one deployer against the rule: a bar to a common scale, with the line of the requirement across it. */
function StakeBar({ row, scale, required }: { row: DeployerRow; scale: number; required: number }) {
  if (row.stake === null) return <NoData reason={NOT_READ} />;
  const reached = row.stake.delegatedHype >= required;
  return (
    <span role="img" aria-label={`${hypeText(row.stake.delegatedHype)} of ${hypeText(required)} HYPE required`} className="relative block h-2 w-full overflow-hidden rounded-[1px] bg-surface-3">
      <i data-bar data-value={row.stake.delegatedHype} className={`absolute inset-y-0 left-0 block rounded-[1px] ${reached ? BAR_TONE_CLASS.hip3 : BAR_TONE_CLASS.muted}`} style={{ width: `${row.stake.delegatedHype > 0 ? Math.max(0.5, (row.stake.delegatedHype / scale) * 100) : 0}%` }} />
      <u className="absolute inset-y-0 w-0.5 bg-text-primary no-underline" style={{ left: `${(required / scale) * 100}%` }} />
    </span>
  );
}

/**
 * The stake behind each deployer: a builder must delegate 500K HYPE to open a DEX, and the bar shows each deployer
 * against that line. Each address is listed once (km and mkts share one deployer), the largest stake first. A deployer
 * whose stake was not read has a dash and no bar, never a bar at 0. Where the panel is narrow the address is folded.
 */
export function StakePanel({ read }: { read: Hip3DexsRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const stake = read.data?.stake.data ?? null;
  const status = useMemo(() => statusByDex(read.data?.registry.data?.rows ?? []), [read.data]);
  const rows = useMemo(() => (stake ? deployerRows(stake, status) : []), [stake, status]);
  const figures = useMemo(() => (stake ? stakeFigures(stake, rows) : null), [stake, rows]);
  const scale = stake ? stakeScale(rows, stake.requiredHype) : 1;
  const required = stake?.requiredHype ?? 0;
  const requiredText = hypeText(required);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const stale = rows.filter((row) => row.stake?.stale).length;

  const columns = useMemo(() => {
    const list: FitColumn<DeployerRow>[] = [
      { id: "dexes", header: "Deployer of", width: track(96), need: 96, fold: 0, cell: (row) => <DexTags dexes={row.dexes} /> },
      { id: "address", header: "Address", width: track(176), need: 176, fold: 2, cell: (row) => <Wallet address={row.address} /> },
      { id: "bar", header: `Stake against ${requiredText}`, width: track(120, true), need: 150, fold: 1, cell: (row) => <StakeBar row={row} scale={scale} required={required} /> },
      { id: "hype", header: "HYPE", width: track(64), need: 64, fold: 0, numeric: true, cell: (row) => (row.stake === null ? <NoData reason={NOT_READ} /> : <span title={stakeTitle(row)}>{hypeText(row.stake.delegatedHype)}</span>) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [requiredText, scale, required, phone, boxWidth]);

  const tip = (row: DeployerRow) => (
    <>
      <TipTitle>{joinNames(row.dexes)}</TipTitle>
      {row.stake !== null && (
        <TipLine>
          <TipFigure label="Delegated" value={`${row.stake.delegatedHype.toLocaleString("en-US", { maximumFractionDigits: 2 })} HYPE`} />
        </TipLine>
      )}
      {row.stake !== null && row.stake.pendingWithdrawalHype > 0 && (
        <TipLine>
          <TipFigure label="Leaving" value={`${row.stake.pendingWithdrawalHype.toLocaleString("en-US", { maximumFractionDigits: 1 })} HYPE in ${formatCount(row.stake.nPendingWithdrawals)} withdrawals`} />
        </TipLine>
      )}
      {row.dexes.length > 1 && <TipLine>One stake for {formatCount(row.dexes.length)} DEXs</TipLine>}
    </>
  );

  return (
    <Panel
      id="hip3-dexs-stake"
      title="Stake by deployer"
      suffix="HYPE"
      figures={
        figures && (
          <Figures>
            <Figure label={`At or above ${requiredText}`} value={formatCount(figures.met)} sub={`of ${formatCount(figures.deployers)} deployers${figures.read < figures.deployers ? `, ${formatCount(figures.read)} read` : ""}`} />
            <Figure label="Total delegated" size="sm" value={figures.totalHype === null ? <NoData reason="No deployer's stake is read" /> : hypeText(figures.totalHype, 2)} sub={figures.activeHype === null ? undefined : `${hypeText(figures.activeHype, 2)} under active DEXs`} />
            <Figure label="Leaving" size="sm" value={hypeText(figures.pendingHype)} sub={`${formatCount(figures.pendingCount)} pending withdrawals`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `${requiredText} HYPE to open a DEX` }, { label: "Delegated by the deployer address" }, ...(stale > 0 ? [{ label: `${formatCount(stale)} older than the limit of the registry` }] : [])]} />}
      capture={{ filename: "hip3-stake-by-deployer", claim: figures ? `${formatCount(figures.met)} of ${formatCount(figures.deployers)} deployers hold ${requiredText} HYPE or more: the ones behind ${joinNames(figures.metDexes)}.` : undefined }}
      emptyLabel="No deployer in the registry"
      skeletonSize={6}
      reserveHeight={220}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.address}
          title="Stake by deployer"
          description={`The delegated HYPE of each deployer against the ${requiredText} HYPE a DEX needs.`}
          card={(row) => (
            <PhoneCard
              head={<DexTags dexes={row.dexes} />}
              values={[
                <CardValue key="h" label="Delegated, HYPE" value={row.stake === null ? <NoData reason={NOT_READ} /> : hypeText(row.stake.delegatedHype)} />,
                <CardValue key="r" label={`Of ${requiredText}`} value={row.stake === null ? <NoData reason={NOT_READ} /> : pctText(row.stake.delegatedHype / required)} />,
                <CardValue key="l" label="Leaving" value={row.stake === null ? <NoData reason={NOT_READ} /> : hypeText(row.stake.pendingWithdrawalHype)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Delegated stake by deployer" columns={columns} rows={rows} rowId={(row) => row.address} rowHeight={32} rowTip={tip} captureRows={10} emptyLabel="No deployer" />
        </div>
      )}
    </Panel>
  );
}
