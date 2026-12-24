"use client";

import { useMemo } from "react";
import { DataTable } from "@/components/socle/DataTable";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { useMeasuredWidth } from "@/components/socle/charts/useMeasuredWidth";
import type { BuilderCodesOverview, BuilderCodesWindowRow, Reasoned } from "@/services/builder-codes";
import { NoData } from "../../../perpetuals/shared/checkup/NoData";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { fitColumns, track, type FitColumn } from "../../../hip3/shared/fitColumns";
import { changeText } from "../../../hip3/shared/labels";
import { countText, fullCountText, reasonText, usdText, WINDOW_TEXT } from "../../shared/labels";
import type { BuilderCodesRead } from "../read";

const pick = (answer: BuilderCodesOverview) => answer.windows;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: { rows: readonly BuilderCodesWindowRow[] }) => data.rows.length === 0;

const reasoned = (figure: Reasoned, text: (value: number) => string) => (figure.value === null ? <NoData reason={reasonText(figure.reason)} /> : text(figure.value));
const builders = (row: BuilderCodesWindowRow) => (row.activeBuilders === null ? <NoData reason="The data source did not give this count" /> : fullCountText(row.activeBuilders));

/**
 * The other rolling windows, one row each: the last hour, 7 days and 30 days (the 24 hours are the ribbon above). Builder
 * fees, their change (withheld over 7 days with its reason), fees per day, volume, fills, active builders, unique users.
 */
export function WindowsPanel({ read }: { read: BuilderCodesRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const rows = useMemo(() => read.data?.windows.data?.rows ?? [], [read.data]);
  const [boxRef, boxWidth] = useMeasuredWidth<HTMLDivElement>();

  const columns = useMemo(() => {
    const list: FitColumn<BuilderCodesWindowRow>[] = [
      { id: "window", header: "Window", width: track(88, true), need: 88, fold: 0, cell: (row) => WINDOW_TEXT[row.window] },
      { id: "fees", header: "Builder fees", width: track(96), need: 96, fold: 0, numeric: true, cell: (row) => usdText(row.builderFees) },
      { id: "change", header: "Change", width: track(72), need: 72, fold: 1, numeric: true, cell: (row) => reasoned(row.builderFeesChange, changeText) },
      { id: "perDay", header: "Per day", width: track(80), need: 80, fold: 3, numeric: true, cell: (row) => reasoned(row.perDay, usdText) },
      { id: "volume", header: "Volume, buyer side", width: track(120), need: 120, fold: 0, numeric: true, cell: (row) => usdText(row.volume) },
      { id: "fills", header: "Fills", width: track(72), need: 72, fold: 4, numeric: true, cell: (row) => countText(row.fills) },
      { id: "builders", header: "Builders", width: track(72), need: 72, fold: 2, numeric: true, cell: builders },
      { id: "users", header: "Users", width: track(80), need: 80, fold: 2, numeric: true, cell: (row) => fullCountText(row.uniqueUsers) },
    ];
    return fitColumns(list, phone ? 0 : boxWidth);
  }, [phone, boxWidth]);

  return (
    <Panel
      id="builder-codes-windows"
      title="Windows"
      suffix="rolling"
      capture={{ filename: "builder-codes-windows" }}
      legend={<Legend items={[{ label: "24 hours are the ribbon above" }, { label: "No change over 7 days: the previous week is not verified" }, { label: "Volume is buyer side" }]} />}
      emptyLabel="No window was read"
      skeletonSize={3}
      {...state}
    >
      {phone ? (
        <PhoneCards
          rows={rows}
          rowId={(row) => row.window}
          title="Rolling windows"
          description="Builder fees, volume and activity over the last hour, 7 days and 30 days."
          card={(row) => (
            <PhoneCard
              head={<span className="font-medium">{WINDOW_TEXT[row.window]}</span>}
              values={[
                <CardValue key="f" label="Builder fees" value={usdText(row.builderFees)} />,
                <CardValue key="c" label="Change" value={reasoned(row.builderFeesChange, changeText)} />,
                <CardValue key="v" label="Volume, buyer side" value={usdText(row.volume)} />,
              ]}
            />
          )}
        />
      ) : (
        <div ref={boxRef} className="min-w-0">
          <DataTable caption="Builder activity over the last hour, 7 days and 30 days" columns={columns} rows={rows} rowId={(row) => row.window} rowHeight={38} captureRows={3} emptyLabel="No window was read" />
        </div>
      )}
    </Panel>
  );
}
