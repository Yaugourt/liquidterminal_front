"use client";

import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import type { BuilderCodesRecent, BuilderCodesRecentRow, BuilderCodesTrends } from "@/services/builder-codes";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { changeText } from "../../../hip3/shared/labels";
import { reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import type { TrendsRead } from "../read";

const pick = (answer: BuilderCodesTrends) => answer.recent;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: BuilderCodesRecent) => data.rows.length === 0;

const change = (row: BuilderCodesRecentRow) => (row.change.value === null ? <span title={reasonText(row.change.reason)}>change not verified</span> : `${changeText(row.change.value)} on the ${WINDOW_TEXT[row.window]} before`);

/**
 * The builder fees of the last 24 hours, 7 days and 30 days, from the data source's rolling windows that end now. They
 * are another source than the daily files below (whole UTC days read from Hyperliquid's files) and are never drawn on
 * their chart or added to them.
 */
export function RecentPanel({ read }: { read: TrendsRead }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = read.data?.recent.data?.rows ?? [];
  const day = rows.find((row) => row.window === "24h");
  const claim = day ? `Builders earned ${usdText(day.builderFees)} in fees over the last 24 hours.` : undefined;
  // The figures are the whole panel: with them the body reserves nothing. Without them (loading, empty, failed) it keeps the
  // kit's own reserve, or the message would run over the title and the legend.
  return (
    <Panel
      id="builder-codes-recent"
      title="Recent windows"
      suffix="builder fees, rolling"
      capture={{ filename: "builder-codes-recent", claim }}
      figures={
        rows.length > 0 && (
          <Figures>
            {rows.map((row) => (
              <Figure key={row.window} label={WINDOW_TEXT[row.window]} value={usdText(row.builderFees)} sub={change(row)} />
            ))}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Another source than the daily files" }, { label: "Windows that end now, not UTC days" }]} />}
      emptyLabel="No recent figure was read"
      reserveHeight={rows.length > 0 ? 0 : undefined}
      {...state}
    />
  );
}
