"use client";

import { memo, useMemo, useState } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import { formatCount } from "@/lib/formatters/numberFormatting";
import type { SpotBand, SpotBands, SpotCurrency, SpotLaunches } from "@/services/spot";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hypeAmount, shareText } from "../../shared/labels";
import { blockNote } from "../../shared/reasons";
import { CountBar } from "../countBar";
import { bandName } from "../model";
import type { SpotLaunchesRead } from "../read";

const pick = (answer: SpotLaunches) => answer.bands;
const EXPECTED = ["liquidterminal"] as const;
const ERAS: Array<{ value: SpotCurrency; label: string }> = [
  { value: "HYPE", label: "HYPE" },
  { value: "USDC", label: "USDC" },
];

export interface BandRow {
  name: string;
  band: SpotBand;
}

export const bandRows = (bands: readonly SpotBand[], unit: SpotCurrency): BandRow[] => bands.map((band, index) => ({ name: bandName(band, index, unit), band }));

const noSale = <NoData reason="No sale in this band" />;
export const bandShare = (row: BandRow) => (row.band.share === null || row.band.sales === 0 ? noSale : shareText(row.band.share));
export const bandMedian = (row: BandRow) => (row.band.medianPaid === null ? noSale : hypeAmount(row.band.medianPaid));

/** The band with the most sales: the first of equals, the lowest. */
export const commonBand = (rows: readonly BandRow[]): BandRow | null => rows.reduce<BandRow | null>((best, row) => (row.band.sales > (best?.band.sales ?? 0) ? row : best), null);

function BandFigures({ era, unit }: { era: SpotBands["hype"]; unit: SpotCurrency }) {
  const rows = bandRows(era.bands, unit);
  const common = commonBand(rows);
  const lowest = rows[0];
  if (!common || !lowest) return null;
  const share = (sales: number) => (era.sales > 0 ? shareText(sales / era.sales) : "");
  const commonIsLowest = common === lowest;
  // The second figure says what no row of the table says when the lowest band is already the most common one.
  const second = commonIsLowest ? era.sales - lowest.band.sales : lowest.band.sales;
  return (
    <Figures>
      <Figure label="Most common band" word value={common.name} sub={`${formatCount(common.band.sales)} sales, ${share(common.band.sales)}`} />
      <Figure
        label={commonIsLowest ? (unit === "HYPE" ? "Above the floor" : "Paid something") : lowest.name}
        size="sm"
        value={formatCount(second)}
        sub={`${share(second)} of ${unit} sales`}
      />
    </Figures>
  );
}

/** How many sales paid each band of prices, and the median of each. */
export const BandsPanel = memo(function BandsPanel({ read }: { read: SpotLaunchesRead }) {
  const phone = useIsPhone();
  const [currency, setCurrency] = useState<SpotCurrency>("HYPE");
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const block = read.data?.bands ?? null;
  const era = block?.data ? block.data[currency === "HYPE" ? "hype" : "usdc"] : null;
  const rows = useMemo(() => (era ? bandRows(era.bands, currency) : []), [era, currency]);
  const max = Math.max(1, ...rows.map((row) => row.band.sales));
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();
  const note = block ? blockNote(block) : null;
  const common = commonBand(rows);
  const claim = era && common ? `${formatCount(common.band.sales)} of the ${formatCount(era.sales)} sales paid in ${currency}: ${common.name.toLowerCase()}.` : undefined;

  const columns: FitColumn<BandRow>[] = [
    { id: "band", header: `Band, ${currency}`, width: track(136, true), need: 136, fold: 0, cell: (row) => row.name },
    { id: "sales", header: "Sales", width: "minmax(100px,1.2fr)", need: 100, fold: 0, cell: (row) => <CountBar count={row.band.sales} max={max} tone={row.band.kind === "range" ? "muted" : "hip3"} /> },
    { id: "share", header: "Share", width: track(56), need: 56, fold: 2, numeric: true, cell: bandShare },
    { id: "median", header: "Median paid", width: track(84), need: 84, fold: 1, numeric: true, cell: bandMedian },
  ];

  return (
    <Panel
      id="spot-launches-bands"
      title="Price paid by band"
      suffix={currency}
      control={<PanelSegment<SpotCurrency> label="Unit paid" options={ERAS} value={currency} onChange={setCurrency} />}
      controlWraps
      capture={{ filename: "spot-launch-bands", claim }}
      figures={era && <BandFigures era={era} unit={currency} />}
      legend={<Legend className="!whitespace-normal" items={[{ label: currency === "HYPE" ? "The floor is its own band" : "A free sale is its own band" }, { label: "A band holds its lower bound, not its upper one" }, ...(note ? [{ label: note }] : [])]} />}
      skeletonSize={5}
      reserveHeight={220}
      {...state}
    >
      {era &&
        (phone ? (
          <ul className="-mx-4">
            {rows.map((row) => (
              <PhoneCard
                key={row.name}
                head={<span className="font-medium">{`${row.name} ${row.band.kind === "range" ? currency : ""}`}</span>}
                values={[<CardValue key="s" label="Sales" value={formatCount(row.band.sales)} />, <CardValue key="h" label="Share" value={bandShare(row)} />, <CardValue key="m" label="Median paid" value={bandMedian(row)} />]}
              />
            ))}
          </ul>
        ) : (
          <div ref={boxRef} className="flex min-w-0 flex-1 flex-col justify-center">
            <DataTable caption={`Sales by price band, ${currency}`} columns={fitColumns(columns, boxWidth)} rows={rows} rowId={(row) => row.name} rowHeight={32} />
          </div>
        ))}
    </Panel>
  );
});
