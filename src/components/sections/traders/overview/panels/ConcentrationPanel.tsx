"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { BarCell } from "@/components/socle/RankBar";
import type { ConcentrationRow, TradersConcentration, TradersOverview } from "@/services/traders";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BAR_FLOOR, countText, pctText, usdText } from "../../shared/labels";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.concentration;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: TradersConcentration) => data.traded === 0;

/**
 * How much of the week's volume and gains the largest listed accounts hold: the 10, 100 and 1,000 largest by each
 * measure, among the listed accounts that traded this week. A rank not smaller than that population has no share (it
 * would be all of it): an en dash with the reason.
 */
export function ConcentrationPanel({ read }: { read: TradersRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.concentration.data ?? null;
  const listed = read.data?.accountSize.data?.listed ?? read.data?.winners.data?.listed ?? null;
  const tooFew = (row: ConcentrationRow) => <NoData reason={`Fewer than ${countText(row.top)} listed accounts traded this week`} />;
  const shareCell = (value: number | null, row: ConcentrationRow) => (value === null ? tooFew(row) : pctText(value));
  const barCell = (value: number | null) => (value !== null && value >= BAR_FLOOR ? <BarCell segments={[{ value, tone: "hip3" }]} max={1} /> : null);

  const columns: DataTableColumn<ConcentrationRow>[] = [
    { id: "top", header: "Largest", width: "minmax(64px,0.8fr)", cell: (row) => `Top ${countText(row.top)}` },
    { id: "vbar", header: "Volume", width: "minmax(40px,1fr)", cell: (row) => barCell(row.volumeShare) },
    { id: "vshare", header: "", width: "52px", numeric: true, cell: (row) => shareCell(row.volumeShare, row) },
    { id: "gbar", header: "Gains", width: "minmax(40px,1fr)", cell: (row) => barCell(row.gainsShare) },
    { id: "gshare", header: "", width: "52px", numeric: true, cell: (row) => shareCell(row.gainsShare, row) },
  ];

  return (
    <Panel
      id="traders-concentration"
      title="Concentration"
      suffix="7d"
      capture={{ filename: "traders-concentration" }}
      figures={
        data && (
          <Figures>
            <Figure label="Listed accounts that traded" value={countText(data.traded)} sub={listed !== null ? `of ${countText(listed)} listed` : undefined} />
            <Figure label="In gain" size="sm" value={countText(data.inGain)} sub={`${usdText(data.gains)} of gains`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Each measure ranks the accounts on its own" }, { label: "Of the accounts listed, not of the market" }]} />}
      door={{ label: "Distribution", href: "/traders/distribution" }}
      emptyLabel="No listed account traded this week"
      skeletonSize={3}
      {...state}
    >
      {data && <DataTable caption="Share of the week's volume and gains held by the largest listed accounts" columns={columns} rows={data.rows} rowId={(row) => String(row.top)} rowHeight={32} />}
    </Panel>
  );
}
