"use client";

import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartPart, TablePart, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdExact, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivitySizes, Hip4SizeClass } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { contractsText, REASON } from "../../shared/labels";
import { TwoShareBars } from "../../shared/TwoShareBars";
import { BarValue } from "../cells";
import { SIZE_FLOOR, sizeShares, type SizeShare } from "../charts-model";
import { durationText, sizesWindowText, sizeText, WHY } from "../labels";
import { coversWindow, partOf, sizeClassId } from "../model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.sizes;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivitySizes) => data.fills === 0;

const shareCell = (value: number | null, end = true) => (value === null ? <Dash why={WHY.share} end={end} /> : pctText(value));

const classText = (size: Hip4SizeClass) => `${sizeText(size)} ${size.max === 1 ? "contract" : "contracts"}`;

/** `mirrored`: the bars of the drawing above already show the fills, so the table writes the figure alone. */
function tableColumns(data: Hip4ActivitySizes, max: number, mirrored: boolean): Array<FitColumn<Hip4SizeClass>> {
  return [
    { id: "size", header: "Contracts in a fill", width: "minmax(140px,1.2fr)", need: 140, fold: 0, cell: (row) => <span className="mono">{sizeText(row)}</span> },
    {
      id: "fills",
      header: "Share of fills",
      width: "minmax(130px,1fr)",
      need: 130,
      fold: 0,
      numeric: true,
      cell: (row) => {
        const part = partOf(row.fills, data.fills);
        if (part === null) return <Dash why={WHY.share} />;
        return mirrored ? pctText(part) : <BarValue text={pctText(part)} value={row.fills} max={max} />;
      },
    },
    { id: "count", header: "Fills", width: "minmax(90px,0.6fr)", need: 90, fold: 2, numeric: true, cell: (row) => formatCount(row.fills) },
    { id: "contracts", header: "Share of contracts", width: "minmax(130px,0.8fr)", need: 130, fold: 0, numeric: true, cell: (row) => shareCell(partOf(row.contracts, data.contracts)) },
    { id: "notional", header: "Share of USDC", width: "minmax(110px,0.8fr)", need: 110, fold: 0, numeric: true, cell: (row) => shareCell(partOf(row.notionalUsdc, data.notionalUsdc)) },
  ];
}

/** Do small or large fills make the volume? Each size class: its part of the fills against its part of the contracts. */
function SharesMirror({ rows }: { rows: readonly SizeShare[] }) {
  const rowOf = new Map(rows.map((row) => [row.id, row]));
  return (
    <TwoShareBars
      rows={rows.map((row) => ({ id: row.id, left: row.fills, right: row.contracts }))}
      caption="Share of the fills and of their contracts, by size of the fill"
      noun="Contracts in a fill"
      left={{ head: "Fills", of: "of the fills" }}
      right={{ head: "Contracts", of: "of the contracts" }}
      missing={REASON.share}
      name={(id) => (
        <span tabIndex={0} className="mono focus-ring rounded-[2px]">
          {rowOf.has(id) ? sizeText(rowOf.get(id)!.size) : id}
        </span>
      )}
      tip={(id) => {
        const row = rowOf.get(id);
        return row ? (
          <>
            <TipTitle>{`${classText(row.size)} in a fill`}</TipTitle>
            <TipLine>
              <TipFigure label="Fills" value={formatCount(row.size.fills)} />
              <TipFigure label="Share" value={pctText(row.fills)} />
            </TipLine>
            <TipLine>
              <TipFigure label="Contracts" value={contractsText(row.size.contracts)} />
              {row.contracts !== null && <TipFigure label="Share" value={pctText(row.contracts)} />}
            </TipLine>
          </>
        ) : null;
      }}
    />
  );
}

/**
 * How big a fill is: every trade line the live stream delivered in the running hour and the 23 before it, in five
 * classes of contracts. A count of what was received, never an estimate of the rest, so it says since when it counts and
 * how much of that window it covers. The drawing sets the fills against their contracts; it needs `SIZE_FLOOR` fills.
 */
export function SizesPanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const view = usePanelView();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.sizes.data ?? null;
  const rows = data?.classes ?? [];
  const shares = data ? sizeShares(data) : [];
  const drawn = shares.length > 0;
  const mirrored = drawn && view === "both";
  const tooFew = view === "charts" && data !== null && data.fills > 0 && !drawn;
  const max = Math.max(0, ...rows.map((row) => row.fills));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = data ? fitColumns(tableColumns(data, max, mirrored), boxWidth) : [];
  const counted = data ? `${coversWindow(data) ? "" : "covers "}${sizesWindowText(data)}` : null;
  const single = data && data.fills > 0 ? data.classes[0] : null;

  return (
    <Panel
      id="hip4-activity-sizes"
      title="Fill sizes"
      suffix={counted ?? "in contracts"}
      capture={{
        filename: "hip4-fill-sizes",
        claim: single && data ? `${pctText(partOf(single.fills, data.fills))} of ${formatCount(data.fills)} HIP-4 fills were of ${classText(single)}.` : undefined,
      }}
      figures={
        data && data.fills > 0 && (
          <Figures>
            <Figure label="Fills counted" value={formatCount(data.fills)} sub="lines received" />
            <Figure label="Average fill, USDC" size="sm" value={formatUsdExact(data.notionalUsdc / data.fills, 2)} sub="notional over fills" />
            <Figure label="Notional counted" size="sm" value={formatUsdFigure(data.notionalUsdc)} sub="USDC, both sides" />
          </Figures>
        )
      }
      legend={
        <>
          {drawn && view !== "tables" && (
            <span data-capture-hide={mirrored || undefined} className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <Legend items={[{ label: "Left: share of the fills", tone: "muted" }, { label: "Right: share of their contracts", tone: "hip3" }]} />
            </span>
          )}
          <Legend items={[{ label: "Trade lines of the live feed; splits and merges are left out" }, ...(phone && counted ? [{ label: counted }] : [])]} />
        </>
      }
      emptyLabel={tooFew ? `Under ${SIZE_FLOOR} fills in the ${durationText(data.coveredMs)} covered` : "No fill counted yet"}
      skeletonSize={5}
      reserveHeight={view === "both" ? 420 : 220}
      {...state}
      status={tooFew && state.status !== "loading" && state.status !== "error" ? "empty" : state.status}
    >
      {data && (
        <div className="flex min-w-0 flex-col gap-4">
          {drawn && (
            <ChartPart>
              {/* The image of All keeps the table: the two do not fit in one. */}
              <div data-capture-hide={mirrored || undefined}>
                <SharesMirror rows={shares} />
              </div>
            </ChartPart>
          )}
          <TablePart>
            {phone ? (
              <PhoneCards
                rows={rows}
                rowId={sizeClassId}
                title="Fill sizes"
                description="The trade lines counted, in five classes of contracts."
                card={(row) => (
                  <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
                    <span className="mono block text-[14px] leading-5">{classText(row)}</span>
                    <div className="mt-1.5 grid grid-cols-3 gap-x-3">
                      <CardValue label="Fills" value={shareCell(partOf(row.fills, data.fills), false)} />
                      <CardValue label="Contracts" value={shareCell(partOf(row.contracts, data.contracts), false)} />
                      <CardValue label="USDC" value={shareCell(partOf(row.notionalUsdc, data.notionalUsdc), false)} />
                    </div>
                  </li>
                )}
              />
            ) : (
              <div ref={boxRef} className={WHOLE_IN_IMAGE}>
                <DataTable caption="Fill sizes, in contracts" columns={columns} rows={rows} rowId={sizeClassId} rowHeight={38} />
              </div>
            )}
          </TablePart>
        </div>
      )}
    </Panel>
  );
}
