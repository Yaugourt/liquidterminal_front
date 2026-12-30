"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DrawdownFigures, SameLeader, ValueHistory, VaultBook, VaultIdentity, VaultLedger, VaultTerms } from "@/services/vaults";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { MarketName } from "@/components/socle/DexTag";
import { Fig, Figs, hasNotes, ReadNotes, Return, Signed, Tile, Tiles } from "../shared/bits";
import { positionColumns } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { ageText, countText, dayYearText, plural, pointText, returnText, shareText, stampText, usdText, WINDOW_LABEL } from "../shared/format";
import { historyRows, WINDOW_COLUMNS } from "../shared/history-rows";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { BarsFill, ZeroBars } from "../shared/SideBars";
import { TimeChart } from "../shared/TimeChart";
import { Twin, useTwinPart } from "../shared/Twin";
import { ledgerColumns, ledgerLines, MOVED_COLUMNS, otherVaultColumns } from "./columns";
import { MovedChart } from "./MovedChart";

/** The head figures. Before the first reading, or once closed, they are the ones the identity has. */
export function NowPanel({ block, state, history }: PanelOf<VaultIdentity> & { history: ValueHistory | null }) {
  const d = block?.data ?? null;
  const week = history?.windows.week ?? null;
  const since = d && <Signed value={d.gains.sinceCreationUsd} reason="Not read yet" />;
  return (
    <Panel id="vault-now" title="The vault now" suffix={d ? (d.closed ? "closed, in no total" : "open") : undefined} {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={130} legend={d && history && hasNotes(block) ? <ReadNotes block={block} /> : undefined}>
      {d &&
        (d.closed ? (
          <Tiles columns={3}>
            <Tile label="Value left" value={usdText(d.valueUsd)} note="Closed: it takes no deposit" />
            <Tile label="Gain since creation" value={since} note="Past gain in dollars, deposits left out" />
            <Tile label="Created" value={dayYearText(d.createdAt)} note={`${ageText(d.createdAt, block?.readAt ?? null)} before this reading`} />
          </Tiles>
        ) : history ? (
          <Tiles columns={3}>
            <Tile label="Value" value={usdText(d.valueUsd)} lines={d.depositsOpen === null ? undefined : [{ label: "Deposits", value: d.depositsOpen ? "On" : "Off" }]} />
            <Tile label="Net flow, 7d" value={<Signed value={week?.netFlowUsd} reason={reasonText(week?.netFlowReason, "The vault has no point in this window")} />} note="Deposits minus withdrawals" />
            <Tile label="Return, 7d" value={<Return value={week?.return ?? null} reason={week ? week.returnReason : "VAULTS_NO_SERIES"} />} note="Time weighted, deposits left out" />
          </Tiles>
        ) : (
          <Tiles columns={3}>
            <Tile label="Value" value={usdText(d.valueUsd)} note={d.from === "list" ? "From the list of all vaults" : undefined} />
            <Tile label="Gain, 30d" value={<Signed value={d.gains.monthUsd} reason="Not read yet" />} note="Past gain in dollars, deposits left out" />
            <Tile label="Gain since creation" value={since} note={`Created ${dayYearText(d.createdAt)}`} />
          </Tiles>
        ))}
    </Panel>
  );
}

/** The largest fall of the gain, in dollars and in percent, and where it stands now. */
function FallFigs({ d }: { d: DrawdownFigures }) {
  return (
    <Figs>
      <Fig lead label="Largest fall" value={usdText(d.largestFallUsd)} sub={d.peakAt !== null && d.troughAt !== null ? `${dayYearText(d.peakAt)} to ${dayYearText(d.troughAt)}` : "of the gain from a peak"} />
      {d.largestFallUsd !== 0 && (
        <Fig
          label="Largest fall in percent"
          value={d.lostEverything ? "Not measurable" : returnText(d.fallShare)}
          sub={d.lostEverything ? `all of its ${usdText(d.lostEverything.heldUsd)} lost by ${dayYearText(d.lostEverything.at)}` : d.sharePeakAt !== null && d.shareTroughAt !== null && (d.sharePeakAt !== d.peakAt || d.shareTroughAt !== d.troughAt) ? `${dayYearText(d.sharePeakAt)} to ${dayYearText(d.shareTroughAt)}` : "of the compounded return"}
        />
      )}
      <Fig label="Now" value={usdText(d.nowUsd)} sub="under the last peak" />
    </Figs>
  );
}
const FallGap = ({ d }: { d: DrawdownFigures }) => <Key>{`At least this much: up to ${d.largestGapDays.toFixed(1)} days between two points`}</Key>;

export function DrawdownPanel({ block, state }: PanelOf<DrawdownFigures>) {
  const d = block?.data ?? null;
  const none = d !== null && d.largestFallUsd === 0;
  return (
    <Panel
      id="vault-drawdown"
      title="Drawdown"
      suffix="falls of the gain, in dollars"
      {...state}
      skeleton="block"
      reserveHeight={330}
      figures={
        d && (
          <FallFigs d={d} />
        )
      }
      legend={
        d && (
          <>
            <Key ink="loss">Gain under its last peak</Key>
            <FallGap d={d} />
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d &&
        (none || d.curve.length < 2 ? (
          <p className="text-[13px] leading-5 text-text-secondary">The points show no fall of the gain.</p>
        ) : (
          <ChartFill height={260}>
            {(height) => (
          <TimeChart
            points={d.curve}
            label="Gain under its last peak, in dollars"
            ink="loss"
            height={height}
            zero
            tip={(index) => (
              <>
                <TipTitle>{pointText(d.curve[index][0], block?.readAt ?? null)}</TipTitle>
                <TipLine>
                  <TipFigure label="Under the last peak" value={usdText(d.curve[index][1])} />
                </TipLine>
              </>
            )}
          />
            )}
          </ChartFill>
        ))}
    </Panel>
  );
}

/** What moved the value over each window: the bars in Charts, the figures in Tables, the two together in Both. In Tables the drawdown has no panel of its own: its figures stand over the windows. */
export function MovedPanel({ block, state, drawdown }: PanelOf<ValueHistory> & { drawdown: DrawdownFigures | null }) {
  const view = usePanelView();
  const rows = block?.data ? historyRows(block.data) : [];
  const groups = rows.filter((row) => row.window !== "allTime").map((row) => ({ label: WINDOW_LABEL[row.window], figures: row.figures }));
  const still = groups.every(({ figures }) => Math.abs(figures.gainUsd) < 1 && Math.abs(figures.netFlowUsd ?? 0) < 1);
  return (
    <Panel
      id="vault-moved"
      title="What moved the value"
      suffix="net flow and gain"
      {...state}
      figures={view === "tables" && drawdown ? <FallFigs d={drawdown} /> : undefined}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No point in any window"
      skeletonSize={8}
      legend={
        rows.length > 0 && (
          <>
            {!still && view !== "tables" && (
              <>
                <Key ink="indigo">Net flow</Key>
                <Key ink="blue">Gain</Key>
                <Key>Outlined: change of value, the two added</Key>
              </>
            )}
            {view !== "charts" && <Key>Return time weighted, not annualised</Key>}
            {view === "tables" && drawdown && <FallGap d={drawdown} />}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <div className="flex min-w-0 flex-1 flex-col gap-5">
          {view !== "tables" && (still ? <p className="text-[13px] leading-5 text-text-secondary">Neither deposits nor gains moved the value over 30 days.</p> : <MovedChart groups={groups} tall={view === "charts"} label="Net flow, gain and change of value by window" />)}
          {view !== "charts" && <FoldTable caption="Net flow, gain and return by window" columns={view === "tables" ? WINDOW_COLUMNS : MOVED_COLUMNS} rows={rows} rowId={(row) => row.window} rowHeight={view === "tables" ? 38 : 32} />}
        </div>
      )}
    </Panel>
  );
}

/** The leader's text, folded, exactly as written: plain text with its line breaks, no link made of it. */
function Description({ text, cut }: { text: string; cut: boolean }) {
  return (
    <details className="border-t border-border-subtle py-2.5 text-[13px] leading-5">
      <summary className="focus-ring cursor-pointer rounded-[2px] text-text-secondary hover:text-text-primary">Description, written by the leader</summary>
      <p data-leader-text className="mt-2 max-w-[72ch] whitespace-pre-line text-text-primary [overflow-wrap:anywhere]">
        <bdi>{text}</bdi>
        {cut && <span className="text-text-secondary">{" (cut here, the text is longer)"}</span>}
      </p>
    </details>
  );
}

export function TermsPanel({ block, state, identity }: PanelOf<VaultTerms> & { identity: VaultIdentity | null }) {
  const d = block?.data ?? null;
  const rows = d
    ? [
        ...(identity && !identity.closed ? [{ label: "Created", value: dayYearText(identity.createdAt), note: `${ageText(identity.createdAt, block?.readAt ?? null)} ago` }] : []),
        { label: "Leader share", value: shareText(d.leaderShare), note: identity?.closed ? "" : "minimum 5%" },
        { label: "Profit share of the leader", value: shareText(d.profitShare), note: "" },
        { label: "Lock-up", value: plural(d.lockupDays, "day"), note: "after the last deposit" },
        { label: "On a withdrawal", value: d.closesOnWithdraw ? "Positions close in proportion" : "Closes what the margin needs", note: "" },
      ]
    : [];
  return (
    <Panel
      id="vault-terms"
      title="Terms"
      suffix="what a depositor should know"
      {...state}
      skeletonSize={5}
      legend={
        d && (
          <>
            <Key>Lock-up from the documentation of Hyperliquid</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <>
          <dl className="text-[13px] leading-5">
            {rows.map((row, index) => (
              <div key={row.label} className={index === 0 ? "flex flex-wrap items-baseline justify-between gap-x-4 py-2.5" : "flex flex-wrap items-baseline justify-between gap-x-4 border-t border-border-subtle py-2.5"}>
                <dt className="text-text-secondary">{row.label}</dt>
                <dd className="mono text-right text-text-primary">
                  {row.value}
                  {row.note && <span className="text-text-secondary">{` ${row.note}`}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {d.description && <Description text={d.description} cut={d.descriptionCut} />}
        </>
      )}
    </Panel>
  );
}

/** Positions drawn, the largest first: past this the bars are slivers. The table has them all. */
const POSITIONS_DRAWN = 12;
export const POSITIONS_TITLE = { chart: "What is this vault betting on?", table: "Positions held" } as const;

/** What the vault holds: in Charts, its largest positions as bars from one zero (long right, short left); else the table. */
export function VaultPositionsPanel({ block, state }: PanelOf<VaultBook>) {
  const d = block?.data ?? null;
  const part = useTwinPart("table");
  const drawn = [...(d?.rows ?? [])].sort((a, b) => b.valueUsd - a.valueUsd).slice(0, POSITIONS_DRAWN);
  const noted = d !== null && (part === "chart" || !d.anyLiquidationPrice || d.gapWithVaultUsd !== null || d.rows.length < d.total || hasNotes(block));
  if (d && d.total === 0) {
    return (
      <StatusLine title="Positions held: none">
        {`The perps account holds no position, read ${stampText(block?.readAt ?? 0)}.`}
      </StatusLine>
    );
  }
  return (
    <Panel
      id="vault-positions"
      title={POSITIONS_TITLE[part]}
      suffix="a snapshot, not live"
      {...state}
      skeletonSize={10}
      figures={
        d && (
          <Figs>
            <Fig lead label="Gross" value={usdText(d.grossUsd)} sub={`long ${usdText(d.longUsd)}, short ${usdText(d.shortUsd)}`} />
            <Fig label="Leverage" value={d.leverage === null ? "None" : `${d.leverage.toFixed(2)}x`} sub="gross over the perps account" />
            <Fig label="Margin used" value={usdText(d.marginUsedUsd)} sub={d.marginShare === null ? undefined : `${shareText(d.marginShare)} of the perps account`} />
            <Fig label="Positions" value={countText(d.total)} />
          </Figs>
        )
      }
      legend={
        d && noted && (
          <>
            {part === "chart" && (
              <>
                <Key ink="blue">Long</Key>
                <Key ink="loss">Short</Key>
                {d.total > drawn.length && <Key>{`The ${countText(drawn.length)} largest of ${countText(d.total)}`}</Key>}
              </>
            )}
            {part === "table" && !d.anyLiquidationPrice && <Key>No liquidation price: Hyperliquid gives none, the margin is wide enough</Key>}
            {d.gapWithVaultUsd !== null && <Key>{`The perps account is worth ${usdText(d.accountValueUsd)}, ${usdText(Math.abs(d.gapWithVaultUsd))} ${d.gapWithVaultUsd > 0 ? "less" : "more"} than the vault: two readings`}</Key>}
            {part === "table" && d.rows.length < d.total && <Key>{`The ${countText(d.rows.length)} largest of ${countText(d.total)}`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <Twin
          part={part}
          table={<FoldTable caption="Positions of the vault" columns={positionColumns({ withLiquidation: d.anyLiquidationPrice })} rows={d.rows} rowId={(row) => `${row.account}-${row.market}-${row.side}`} pageSize={10} />}
          chart={
            <BarsFill rows={drawn.length} height={300}>
              {(height) => (
                <ZeroBars
                  height={height}
                  caption="Largest positions of the vault: shorts left, longs right"
                  head={{ name: "Market", value: "Size" }}
                  rows={drawn.map((row) => ({ id: `${row.account}-${row.market}-${row.side}`, name: <MarketName id={row.market} />, value: row.side === "long" ? row.valueUsd : -row.valueUsd, text: usdText(row.valueUsd), ink: row.side === "long" ? "blue" : "loss" }))}
                />
              )}
            </BarsFill>
          }
        />
      )}
    </Panel>
  );
}

/** `shown`: the entries before "Show all". */
export function LedgerPanel({ block, state, shown = 10 }: PanelOf<VaultLedger> & { shown?: number }) {
  const events = block?.data?.events ?? null;
  return (
    <Panel
      id="vault-ledger"
      title="Ledger"
      suffix={events ? `${countText(events.total)} entries since ${events.since > 0 ? dayYearText(events.since) : "creation"}, newest first` : undefined}
      {...state}
      status={events && events.rows.length === 0 ? "empty" : state.status}
      emptyLabel="No entry"
      skeletonSize={10}
      legend={
        events && (
          <>
            <Key>The ledger names who withdraws, not who deposits</Key>
            {events.rows.length < events.total && <Key>{`The ${countText(events.rows.length)} newest entries`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {events && <FoldTable caption="Ledger of the vault" columns={ledgerColumns(block?.readAt ?? 0)} rows={ledgerLines(events.rows)} rowId={(row) => row.id} pageSize={shown} />}
    </Panel>
  );
}

/** The other vaults of the leader address. None is one line, not an empty panel. */
export function SameLeaderPanel({ block, state }: PanelOf<SameLeader>) {
  const d = block?.data ?? null;
  const at = block?.readAt ?? 0;
  if (d && d.open.vaults + d.closed.vaults === 0) return <StatusLine title="Same leader">This address leads no other vault.</StatusLine>;
  return (
    <Panel
      id="vault-same-leader"
      title="Same leader"
      suffix="other vaults of this address"
      {...state}
      skeletonSize={3}
      figures={
        d &&
        d.open.vaults > 0 && (
          <Figs>
            <Fig lead label="Other open vaults" value={countText(d.open.vaults)} sub={`${usdText(d.open.usd)} held`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            {d.closed.vaults > 0 && <Key>Closed vaults are in no total</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && (
        <div className="flex flex-col gap-3">
          {d.open.rows.length > 0 ? <FoldTable caption="Other open vaults of the leader" columns={otherVaultColumns(at, false)} rows={d.open.rows} rowId={(row) => row.address} pageSize={5} /> : <p className="text-[13px] leading-5 text-text-secondary">No other open vault.</p>}
          {d.closed.vaults > 0 && (
            <details className="border-t border-border-subtle pt-2.5 text-[13px] leading-5">
              <summary className="focus-ring cursor-pointer rounded-[2px] text-text-secondary hover:text-text-primary">{plural(d.closed.vaults, "closed vault")}</summary>
              <div className="mt-3">
                <FoldTable caption="Closed vaults of the leader" columns={otherVaultColumns(at, true)} rows={d.closed.rows} rowId={(row) => row.address} pageSize={5} />
              </div>
            </details>
          )}
        </div>
      )}
    </Panel>
  );
}
