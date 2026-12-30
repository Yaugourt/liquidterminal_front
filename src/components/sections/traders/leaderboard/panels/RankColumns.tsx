"use client";

import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import type { LeaderboardTable } from "@/services/traders";
import { SignedColumns } from "../../shared/charts/SignedColumns";
import { pctSignedText, signedUsdText, usdText, WINDOW_SHORT } from "../../shared/labels";
import { measureOf, SORT_TEXT } from "../model";

/** The rows of the ranking as columns, first at the left: how far the first is from the tenth, which a list of figures hides. */
export function RankColumns({ table }: { table: LeaderboardTable }) {
  const { rows, sort } = table;
  const signed = sort !== "volume" && sort !== "value";
  const text = (value: number) => (sort === "roi" ? pctSignedText(value) : signed ? signedUsdText(value) : usdText(value));
  const w = WINDOW_SHORT[table.window];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ChartFill height={300}>
        {(height) => (
          <SignedColumns
            height={height}
            columns={rows.map((row) => {
              const value = measureOf(row, sort);
              return { key: row.address, value, tone: signed ? (value >= 0 ? "up" : "down") : "accent" };
            })}
            label={`${SORT_TEXT[sort]}, first ${rows.length} rows, ${w}`}
            axisText={(value) => (sort === "roi" ? pctSignedText(value).replace(".0%", "%") : usdText(value))}
            slotText={(index) => `#${rows[index].rank}`}
            valueText={text}
            from="start"
            describe={(index) => `${rows[index].rank}, ${rows[index].name ?? truncateAddress(rows[index].address)}: ${text(measureOf(rows[index], sort))}`}
            tip={(index) => {
              const row = rows[index];
              return (
                <>
                  <TipTitle>{`${row.rank}. ${row.name ?? truncateAddress(row.address)}`}</TipTitle>
                  <TipLine>
                    <TipFigure label={table.source === "listed" ? "Result" : "Net"} value={signedUsdText(row.result)} tone={row.result >= 0 ? "up" : "down"} />
                    <TipFigure label="Volume" value={usdText(row.volume)} />
                  </TipLine>
                  <TipLine>
                    {row.account !== null && <TipFigure label="Account" value={usdText(row.account)} />}
                    {row.roi !== null && <TipFigure label="ROI" value={pctSignedText(row.roi)} />}
                  </TipLine>
                </>
              );
            }}
          />
        )}
      </ChartFill>
    </div>
  );
}
