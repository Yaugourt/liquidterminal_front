"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart, usePanelShows } from "@/components/socle/PanelView";
import { HL_SECTIONS, menuHref } from "@/lib/sidebar-config";
import type { HlpBook, HlpComposition, HlpGlance, HlpPart } from "@/services/vaults";
import { cn } from "@/lib/utils";
import { NoData } from "../../perpetuals/shared/checkup/NoData";
import { Fig, Figs, hasNotes, PartsStrip, QuietButton, ReadNotes, Return, Signed, Tile, Tiles } from "../shared/bits";
import { positionColumns } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { Key, type InkId } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { BarsFill, ZeroBars } from "../shared/SideBars";
import { PART_INK, partColumns } from "./columns";
import { partKind } from "./labels";
import { ownGainNote, partGains, type PartGains } from "./money";

const STABLECOINS = HL_SECTIONS.find((section) => section.id === "stablecoins");

export function HlpGlancePanel({ block, state }: PanelOf<HlpGlance>) {
  const d = block?.data ?? null;
  return (
    <Panel id="hlp-glance" title="HLP at a glance" suffix={d ? `${plural(d.innerVaults, "inner vault")} included` : undefined} {...state} flush skeleton="kpis" skeletonSize={3} reserveHeight={140} legend={d && hasNotes(block) ? <ReadNotes block={block} /> : undefined}>
      {d && (
        <Tiles columns={3}>
          <Tile
            label="HLP value"
            value={usdText(d.valueUsd)}
            lines={[
              { label: "Deposits", value: d.depositsOpen ? "On" : "Off" },
              { label: "Lock-up after the last deposit", value: plural(d.lockupDays, "day") },
            ]}
          />
          <Tile label="Net flow, 30d" value={<Signed value={d.netFlow30dUsd} reason={reasonText("VAULTS_LEDGER_NO_DATA")} />} note="Deposits minus withdrawals, event by event in the ledger" />
          <Tile label="Return, 30d" value={<Return value={d.return30d} reason={block?.reasons[0] ?? null} />} note="Time weighted, deposits left out, not annualised" />
        </Tiles>
      )}
    </Panel>
  );
}

const BARS_HEIGHT = 280;
const NO_PART_GAINS = "The gain of the parts is not read";

/** What each part made over 30 days, as bars from one zero. A gain takes the colour of its part, when the parts are told apart. */
function PartGainBars({ gains, told }: { gains: PartGains; told: boolean }) {
  const ink = (row: HlpPart): InkId => ((row.gain30dUsd ?? 0) < 0 ? "loss" : told ? PART_INK[partKind(row) ?? "inner"] : "blue");
  return (
    <BarsFill rows={gains.rows.length} height={BARS_HEIGHT}>
      {(height) => (
        <ZeroBars
          height={height}
          caption="Gain of each part of HLP over 30 days"
          head={{ name: "Part", value: "Gain, 30d" }}
          rows={gains.rows.map((row) => ({
            id: row.address,
            name: <span className="truncate">{row.name}</span>,
            value: row.gain30dUsd,
            text: row.gain30dUsd === null ? <NoData reason="Not read" /> : signedUsdText(row.gain30dUsd),
            ink: ink(row),
          }))}
        />
      )}
    </BarsFill>
  );
}

/** The value of HLP part by part and what each part made over 30 days: the bars in Charts, the table in Tables, both in All. */
export function CompositionPanel({ block, state, hlpGainUsd }: PanelOf<HlpComposition> & { hlpGainUsd: number | null }) {
  const chart = usePanelShows("chart");
  const table = usePanelShows("table");
  const d = block?.data ?? null;
  const own = d?.rows.find((row) => row.kind === "own");
  const inner = d ? d.rows.filter((row) => row.kind === "inner") : [];
  const read = d !== null && d.earnUsd !== null && d.otherInnerUsd !== null;
  const gains = d ? partGains(d) : null;
  const ownNote = d ? ownGainNote(d) : null;
  return (
    <Panel
      id="hlp-composition"
      title={table ? "Where the money sits" : "Which part of HLP earned?"}
      suffix={!table ? "30 days" : d ? `${plural(inner.length, "inner vault")} and the parent's account` : undefined}
      {...state}
      skeletonSize={8}
      figures={
        ((table && read) || (chart && gains)) && (
          <Figs>
            {table && d && read && (
              <>
                <Fig lead label="Lent in Earn" value={usdText(d.earnUsd)} sub={`${shareText(d.earnShare)} of HLP, as USDC`} />
                <Fig label="Other inner vaults" value={usdText(d.otherInnerUsd)} sub={`${shareText(d.otherInnerShare)} of HLP, in perp accounts`} />
              </>
            )}
            {chart && gains && (
              <>
                {hlpGainUsd !== null && <Fig lead={!table} label="Gain of HLP, 30d" value={signedUsdText(hlpGainUsd)} sub="deposits left out" />}
                {gains.sumUsd !== null && <Fig label="The parts added up, 30d" value={signedUsdText(gains.sumUsd)} sub="read minutes apart" />}
                <Fig label="Parts that gained, 30d" value={`${countText(gains.up)} of ${countText(gains.read)}`} sub={gains.read < gains.rows.length ? `${countText(gains.rows.length - gains.read)} not read` : undefined} />
              </>
            )}
          </Figs>
        )
      }
      legend={
        d && (
          <>
            {read && (
              <>
                <Key ink="blue">Lent in Earn</Key>
                <Key ink="indigo">Other inner vaults</Key>
                <Key ink="violet">{"HLP's own account"}</Key>
              </>
            )}
            {chart && gains && (
              <>
                {!read && <Key ink="blue">Gained</Key>}
                <Key ink="loss">Lost</Key>
              </>
            )}
            {table && ownNote ? <Key>{ownNote}</Key> : chart && gains && <Key>30 days only: since creation the parts do not add up to HLP</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={STABLECOINS && !STABLECOINS.hidden ? { label: STABLECOINS.name, href: menuHref(STABLECOINS) } : undefined}
    >
      {d && (
        <>
          <ChartPart>{gains ? <PartGainBars gains={gains} told={read} /> : <p className="text-[13px] leading-5 text-text-secondary">{`${NO_PART_GAINS}.`}</p>}</ChartPart>
          <TablePart>
            <div className={cn(chart && "mt-4")}>
              {read && (
                <div className="mb-3">
                  <PartsStrip parts={[{ value: d.earnUsd ?? 0, ink: "blue" }, { value: d.otherInnerUsd ?? 0, ink: "indigo" }, { value: own?.valueUsd ?? 0, ink: "violet" }]} />
                </div>
              )}
              <FoldTable caption="The parts of the value of HLP" columns={partColumns({ max: Math.max(0, ...d.rows.map((row) => row.valueUsd)), report: false })} rows={d.rows} rowId={(row) => row.address} />
            </div>
          </TablePart>
        </>
      )}
    </Panel>
  );
}

interface HlpPositionsProps extends PanelOf<HlpBook> {
  nameOf: (address: string) => string;
  /** Every position was asked for: a second request of the page, on demand only. */
  all: boolean;
  /** Every position was asked for and is not there yet. */
  loadingAll: boolean;
  onAll: (all: boolean) => void;
}
const FIRST = 10;

export function HlpPositionsPanel({ block, state, nameOf, all, loadingAll, onAll }: HlpPositionsProps) {
  const d = block?.data ?? null;
  const shown = d ? (all && !loadingAll ? d.rows : d.rows.slice(0, FIRST)) : [];
  return (
    <Panel
      id="hlp-positions"
      title="Positions held"
      suffix="a snapshot, not live"
      {...state}
      status={d && d.total === 0 ? "empty" : state.status}
      emptyLabel="No position held"
      skeletonSize={10}
      figures={
        d &&
        d.total > 0 && (
          <Figs>
            <Fig lead label="Gross" value={usdText(d.grossUsd)} sub={`long ${usdText(d.longUsd)}, short ${usdText(d.shortUsd)}`} />
            <Fig label="Value of these accounts" value={usdText(d.accountValueUsd)} sub={d.leverage === null ? undefined : `gross is ${d.leverage.toFixed(2)}x of it`} />
            <Fig label="Net long" value={usdText(d.netLongUsd)} sub="markets left long after offsets" />
            <Fig label="Net short" value={usdText(Math.abs(d.netShortUsd))} sub="markets left short after offsets" />
            <Fig label="Positions" value={countText(d.total)} sub={`${plural(d.markets, "market")}, ${countText(d.marketsBothWays)} held both ways`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
            <Key>These accounts: the ones of HLP that hold a position, not the whole of HLP</Key>
            <Key>Size at the mark price. Net: per market, the accounts added with their sign</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && d.total > 0 && (
        <>
          <FoldTable caption="Positions of HLP and its inner vaults" columns={positionColumns({ accountName: nameOf, withLiquidation: false })} rows={shown} rowId={(row) => `${row.account}-${row.market}-${row.side}`} />
          {d.total > FIRST && (
            <p data-capture-hide className="mt-3 flex flex-wrap items-center gap-3 text-[12px] leading-4 text-text-secondary">
              <span aria-live="polite">{loadingAll ? `Loading ${countText(d.total)} positions` : `Showing ${countText(shown.length)} of ${countText(d.total)}`}</span>
              <QuietButton disabled={loadingAll} onClick={() => onAll(!all)}>
                {all && !loadingAll ? `Show ${FIRST}` : `Show all ${countText(d.total)}`}
              </QuietButton>
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
