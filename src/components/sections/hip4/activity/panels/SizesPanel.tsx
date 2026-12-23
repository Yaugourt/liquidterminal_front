"use client";

import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount, formatUsdExact, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip4Activity, Hip4ActivitySizes, Hip4SizeClass } from "@/services/hip4";
import { CardValue, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, type FitColumn } from "../../../hip3/shared/fitColumns";
import { pctText } from "../../../hip3/shared/labels";
import { Dash, WHOLE_IN_IMAGE } from "../../shared/cells";
import { BarValue } from "../cells";
import { durationText, sizeText, WHY } from "../labels";
import { coversADay, partOf, sizeClassId } from "../model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.sizes;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: Hip4ActivitySizes) => data.fills === 0;

const shareCell = (value: number | null, end = true) => (value === null ? <Dash why={WHY.share} end={end} /> : pctText(value));

function tableColumns(data: Hip4ActivitySizes, max: number): Array<FitColumn<Hip4SizeClass>> {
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
        return part === null ? <Dash why={WHY.share} /> : <BarValue text={pctText(part)} value={row.fills} max={max} />;
      },
    },
    { id: "count", header: "Fills", width: "minmax(90px,0.6fr)", need: 90, fold: 2, numeric: true, cell: (row) => formatCount(row.fills) },
    { id: "contracts", header: "Share of contracts", width: "minmax(130px,0.8fr)", need: 130, fold: 0, numeric: true, cell: (row) => shareCell(partOf(row.contracts, data.contracts)) },
    { id: "notional", header: "Share of USDC", width: "minmax(110px,0.8fr)", need: 110, fold: 0, numeric: true, cell: (row) => shareCell(partOf(row.notionalUsdc, data.notionalUsdc)) },
  ];
}

/**
 * How big a fill is: every trade line the live stream delivered over the last 24 hours, in five classes of contracts.
 * A count of what was received, never an estimate of the rest, so it says how much of the 24 hours it covers.
 */
export function SizesPanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.sizes.data ?? null;
  const rows = data?.classes ?? [];
  const max = Math.max(0, ...rows.map((row) => row.fills));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const columns = data ? fitColumns(tableColumns(data, max), boxWidth) : [];
  const whole = data ? coversADay(data.coveredMs) : true;
  const covered = data && !whole ? `covers ${durationText(data.coveredMs)} of the last 24 hours` : null;
  const single = data && data.fills > 0 ? data.classes[0] : null;

  return (
    <Panel
      id="hip4-activity-sizes"
      title="Fill sizes"
      suffix={covered ?? "last 24 hours, in contracts"}
      capture={{
        filename: "hip4-fill-sizes",
        claim: single && data ? `${pctText(partOf(single.fills, data.fills))} of ${formatCount(data.fills)} HIP-4 fills were of ${sizeText(single)} ${single.max === 1 ? "contract" : "contracts"}.` : undefined,
      }}
      figures={
        data && data.fills > 0 && (
          <Figures>
            <Figure label="Fills counted" value={formatCount(data.fills)} sub={covered ?? "over 24 hours"} />
            <Figure label="Average fill, USDC" size="sm" value={formatUsdExact(data.notionalUsdc / data.fills, 2)} sub="notional over fills" />
            <Figure label="Notional counted" size="sm" value={formatUsdFigure(data.notionalUsdc)} sub="USDC, both sides" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Trade lines of the live feed; splits and merges are left out" }, ...(phone && covered ? [{ label: covered }] : [])]} />}
      emptyLabel="No fill counted yet"
      skeletonSize={5}
      reserveHeight={220}
      {...state}
    >
      {data &&
        (phone ? (
          <PhoneCards
            rows={rows}
            rowId={sizeClassId}
            title="Fill sizes"
            description="The trade lines of the last 24 hours in five classes of contracts."
            card={(row) => (
              <li className="border-t border-border-subtle px-4 py-3 first:border-t-0">
                <span className="mono block text-[14px] leading-5">{`${sizeText(row)} ${row.max === 1 ? "contract" : "contracts"}`}</span>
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
            <DataTable caption="Fill sizes of the last 24 hours" columns={columns} rows={rows} rowId={sizeClassId} rowHeight={38} />
          </div>
        ))}
    </Panel>
  );
}
