"use client";

import { Panel } from "@/components/socle/Panel";
import { HL_SECTIONS, menuHref } from "@/lib/sidebar-config";
import type { HlpBook, HlpComposition, HlpGlance } from "@/services/vaults";
import { Fig, Figs, hasNotes, PartsStrip, QuietButton, ReadNotes, Return, Signed, Tile, Tiles } from "../shared/bits";
import { positionColumns } from "../shared/columns";
import { FoldTable } from "../shared/FoldTable";
import { countText, plural, shareText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { partColumns } from "./columns";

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

/** The value of HLP, part by part. */
export function CompositionPanel({ block, state }: PanelOf<HlpComposition>) {
  const d = block?.data ?? null;
  const own = d?.rows.find((row) => row.kind === "own");
  const inner = d ? d.rows.filter((row) => row.kind === "inner") : [];
  const read = d !== null && d.earnUsd !== null && d.otherInnerUsd !== null;
  return (
    <Panel
      id="hlp-composition"
      title="Where the money sits"
      suffix={d ? `${plural(inner.length, "inner vault")} and the parent's account` : undefined}
      {...state}
      skeletonSize={8}
      figures={
        d &&
        read && (
          <Figs>
            <Fig lead label="Lent in Earn" value={usdText(d.earnUsd)} sub={`${shareText(d.earnShare)} of HLP, as USDC`} />
            <Fig label="Other inner vaults" value={usdText(d.otherInnerUsd)} sub={`${shareText(d.otherInnerShare)} of HLP, in perp accounts`} />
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
            {own && own.gainReason && <Key>Since creation the parts do not add up to HLP: its own account has a gain over 30 days only</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={STABLECOINS && !STABLECOINS.hidden ? { label: STABLECOINS.name, href: menuHref(STABLECOINS) } : undefined}
    >
      {d && (
        <>
          {read && (
            <div className="mb-3">
              <PartsStrip parts={[{ value: d.earnUsd ?? 0, ink: "blue" }, { value: d.otherInnerUsd ?? 0, ink: "indigo" }, { value: own?.valueUsd ?? 0, ink: "violet" }]} />
            </div>
          )}
          <FoldTable caption="The parts of the value of HLP" columns={partColumns({ max: Math.max(0, ...d.rows.map((row) => row.valueUsd)), report: false })} rows={d.rows} rowId={(row) => row.address} />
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
            <Fig label="Account value" value={usdText(d.accountValueUsd)} sub={d.leverage === null ? undefined : `gross is ${d.leverage.toFixed(2)}x of it`} />
            <Fig label="Net long" value={usdText(d.netLongUsd)} sub="markets left long after offsets" />
            <Fig label="Net short" value={usdText(Math.abs(d.netShortUsd))} sub="markets left short after offsets" />
            <Fig label="Positions" value={countText(d.total)} sub={`${plural(d.markets, "market")}, ${countText(d.marketsBothWays)} held both ways`} />
          </Figs>
        )
      }
      legend={
        d && (
          <>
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
