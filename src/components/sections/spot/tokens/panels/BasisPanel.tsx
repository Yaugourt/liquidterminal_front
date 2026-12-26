"use client";

import { memo, useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { SpotBasisRow, SpotSupplyBasis, SpotTokensAnswer } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BASIS_LABEL, shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { capShown } from "../basis";
import { shareWithoutCap } from "../model";
import type { SpotTokensRead } from "../read";

const pick = (answer: SpotTokensAnswer) => answer.basis;
const EXPECTED = ["hyperliquid"] as const;
/**
 * The rows share the height the panel has left beside the deployers, so both end on one line with no empty space: from
 * `--rh` up, each as tall as the others. A Capture image keeps the plain row height.
 */
const FILL_ROWS =
  "flex min-w-0 flex-1 flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col [&>div>div]:flex [&>div>div]:flex-1 [&>div>div]:flex-col [&_[role=table]]:flex-1 [&_[role=table]]:!items-stretch [&_[role=table]]:[grid-template-rows:auto] [&_[role=table]]:[grid-auto-rows:minmax(var(--rh),1fr)] [&_[role=cell]]:!h-auto [[data-capture-frame]_&_[role=table]]:[grid-auto-rows:var(--rh)]";

const shareValue = (row: SpotBasisRow) => (row.share === null ? <NoData reason="There is no volume to take a share of" /> : shareText(row.share));

type OnBasis = ((basis: SpotSupplyBasis) => void) | null;

/** The words of a basis, as the button that lists its tokens; plain words while there is no list to filter. */
function BasisButton({ row, onBasis }: { row: SpotBasisRow; onBasis: OnBasis }) {
  if (onBasis === null) return <span className="min-w-0 truncate">{BASIS_LABEL[row.basis]}</span>;
  return (
    <button
      type="button"
      data-basis={row.basis}
      title={`List the tokens: ${BASIS_LABEL[row.basis]}`}
      onClick={() => onBasis(row.basis)}
      className="focus-ring min-w-0 truncate rounded-[2px] text-left underline decoration-border-strong underline-offset-4 hover:decoration-text-primary max-[760px]:min-h-11"
    >
      {BASIS_LABEL[row.basis]}
    </button>
  );
}

function columns(onBasis: OnBasis): ReadonlyArray<FitColumn<SpotBasisRow>> {
  return [
    { id: "basis", header: "Supply basis", width: track(168, true), need: 168, fold: 0, cell: (row) => <BasisButton row={row} onBasis={onBasis} /> },
    { id: "tokens", header: "Tokens", width: track(48), need: 48, fold: 0, numeric: true, cell: (row) => formatCount(row.tokens) },
    { id: "volume", header: "Volume, 24h", width: track(84), need: 84, fold: 1, numeric: true, cell: (row) => formatUsdFigure(row.volume24h) },
    {
      id: "share",
      header: "Share of spot volume",
      width: "minmax(124px,1fr)",
      need: 124,
      fold: 0,
      numeric: true,
      cell: (row) => (
        <span className="flex min-w-0 flex-1 items-center justify-end gap-3">
          {/* No bar under a hundredth of the whole: a pixel says nothing. */}
          <span className="min-w-0 flex-1">{row.share !== null && row.share >= 0.01 && <BarCell segments={[{ value: row.share, tone: "hip3" }]} max={1} />}</span>
          <span className="mono w-[48px] shrink-0 text-right">{shareValue(row)}</span>
        </span>
      ),
    },
    { id: "cap", header: "Market cap", width: track(72), need: 72, fold: 2, cell: (row) => <span className={row.basis === "verified" ? undefined : "text-text-secondary"}>{capShown(row)}</span> },
  ];
}

/** The base tokens by what their market cap stands on. A row lists its tokens in the panel of all tokens, when there is one. */
export const BasisPanel = memo(function BasisPanel({ read, onBasis }: { read: SpotTokensRead; onBasis: OnBasis }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty: (data) => data.rows.length === 0 });
  const block = read.data?.basis ?? null;
  const basis = block?.data ?? null;
  const rows = useMemo(() => basis?.rows ?? [], [basis]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const table = useMemo(() => fitColumns(columns(onBasis), boxWidth), [onBasis, boxWidth]);
  const without = basis ? shareWithoutCap(basis) : null;
  const note = block ? blockNote(block) : null;
  const claim = without ? `${shareText(without.share)} of the Hyperliquid spot volume is on tokens without a verified market cap.` : undefined;
  const legend = [...(rows.length > 0 ? [{ label: `Base tokens, each under the first reason that holds${onBasis ? ". Select one to list its tokens" : ""}` }] : []), ...(note ? [{ label: note }] : [])];

  return (
    <Panel
      id="spot-tokens-basis"
      title="Supply basis"
      suffix="24h"
      capture={{ filename: "spot-supply-basis", claim }}
      figures={
        basis && (
          <Figures>
            <Figure label="Without a market cap" value={without ? shareText(without.share) : <NoData reason="There is no volume to take a share of" />} sub={without ? `of spot volume, ${formatUsdFigure(without.volume)}` : "of spot volume"} />
          </Figures>
        )
      }
      legend={legend.length > 0 ? <Legend items={legend} className="!whitespace-normal" /> : undefined}
      skeletonSize={8}
      reserveHeight={360}
      emptyLabel="No base token listed"
      {...state}
    >
      {phone ? (
        <ul className="-mx-4">
          {rows.map((row) => (
            <PhoneCard
              key={row.basis}
              head={
                <>
                  <BasisButton row={row} onBasis={onBasis} />
                  <span className="ml-auto text-[13px] text-text-secondary">{`Market cap ${capShown(row).toLowerCase()}`}</span>
                </>
              }
              values={[<CardValue key="t" label="Tokens" value={formatCount(row.tokens)} />, <CardValue key="v" label="Volume, 24h" value={formatUsdFigure(row.volume24h)} />, <CardValue key="s" label="Share" value={shareValue(row)} />]}
            />
          ))}
        </ul>
      ) : (
        <div ref={boxRef} className={FILL_ROWS}>
          <DataTable caption="The base tokens by supply basis" columns={table} rows={rows} rowId={(row) => row.basis} rowHeight={38} captureRows={10} emptyLabel="No base token listed" />
        </div>
      )}
    </Panel>
  );
});
