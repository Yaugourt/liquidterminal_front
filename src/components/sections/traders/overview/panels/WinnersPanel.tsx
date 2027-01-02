"use client";

import { useMemo } from "react";
import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { SplitBar } from "@/components/socle/SplitBar";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { TradersOverview, TradersWinners, WinnersWindow } from "@/services/traders";
import { CardValue, PhoneCard, PhoneCards } from "../../../perpetuals/shared/checkup/PhoneCards";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { ShareRows } from "../../shared/charts/ShareRows";
import { BAR_FLOOR, countText, pctText, signedUsdText, usdText, WINDOW_TEXT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import type { TradersRead } from "../read";

const pick = (answer: TradersOverview) => answer.winners;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: TradersWinners) => data.windows.length === 0;

/** The split of one window, a part under the floor left out of the drawing (its count stays written). */
const split = (row: WinnersWindow) =>
  [
    { value: row.inGain, tone: "up" as const },
    { value: row.inLoss, tone: "down" as const },
    { value: row.atZero, tone: "muted" as const },
  ].filter((part) => row.traded > 0 && part.value / row.traded >= BAR_FLOOR);

const COLUMNS: DataTableColumn<WinnersWindow>[] = [
  { id: "window", header: "Window", width: "minmax(64px,0.7fr)", cell: (row) => WINDOW_TEXT[row.window] },
  { id: "split", header: "In gain, in loss, at zero, drawn", headerHidden: true, width: "minmax(80px,1.4fr)", cell: (row) => <SplitBar parts={split(row)} className="w-full" /> },
  { id: "traded", header: "Traded", width: "64px", numeric: true, cell: (row) => countText(row.traded) },
  { id: "gain", header: "In gain", width: "64px", numeric: true, cell: (row) => countText(row.inGain) },
  { id: "loss", header: "In loss", width: "64px", numeric: true, cell: (row) => countText(row.inLoss) },
  { id: "net", header: "Net", width: "76px", numeric: true, cell: (row) => signedUsdText(row.net) },
  { id: "zero", header: "At zero", width: "56px", numeric: true, cell: (row) => countText(row.atZero) },
];

/**
 * Winners and losers among the listed accounts that traded in each window: an account with no volume in the window is
 * never counted as a winner, even with a result (a position held, funding); those are given apart in the tip. Of the
 * accounts Hyperliquid lists, never of all traders. The four windows as shares, and in Tables as counts with their net.
 */
export function WinnersPanel({ read }: { read: TradersRead }) {
  const phone = useIsPhone();
  const form = useTwin("chart");
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.winners.data ?? null;
  const rows = useMemo(() => data?.windows ?? [], [data]);
  const week = rows.find((row) => row.window === "week") ?? null;
  const share = (part: number) => (week && week.traded > 0 ? pctText(part / week.traded) : "");
  const claim = week ? `${share(week.inGain)} of the listed accounts that traded in 7 days are in gain over the week.` : undefined;

  const tip = (row: WinnersWindow) => (
    <>
      <TipTitle>{`${WINDOW_TEXT[row.window]}, listed accounts that traded`}</TipTitle>
      <TipLine>
        <TipFigure label="Gains" value={usdText(row.gains)} tone="up" />
        <TipFigure label="Losses" value={usdText(row.losses)} tone="down" />
      </TipLine>
      <TipLine>
        <TipFigure label="No volume, with a result" value={countText(row.noVolume.accounts)} />
        <TipFigure label="Their net" value={signedUsdText(row.noVolume.net)} />
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-winners"
      title={form === "chart" ? "Do more traders win or lose?" : "Winners and losers"}
      suffix={form === "chart" ? "listed accounts" : "listed accounts that traded"}
      capture={{ filename: "traders-winners", claim }}
      figures={
        week && (
          <Figures>
            <Figure label="In gain, 7d" value={share(week.inGain)} sub={`of ${countText(week.traded)} that traded`} tone="up" />
            <Figure label="In loss, 7d" size="sm" value={share(week.inLoss)} sub={`of ${countText(week.traded)} that traded`} tone="down" />
            <Figure label="At zero, 7d" size="sm" value={share(week.atZero)} sub={`of ${countText(week.traded)} that traded`} />
          </Figures>
        )
      }
      legend={
        <Legend
          items={[
            { label: "In gain", tone: "up" },
            { label: "In loss", tone: "down" },
            { label: "At zero", tone: "muted" },
            { label: form === "chart" ? "Dashed: half of the accounts" : "Of the accounts listed, not of all traders" },
          ]}
        />
      }
      door={{ label: "Distribution", href: "/traders/distribution" }}
      emptyLabel="No window was read"
      skeletonSize={4}
      {...state}
    >
      <Twin
        form={form}
        chart={
          <ChartFill height={216}>
            {(height) => (
              <ShareRows
                height={height}
                half
                rows={rows.map((row) => ({
                  id: row.window,
                  label: WINDOW_TEXT[row.window],
                  parts: [
                    { share: row.traded > 0 ? row.inGain / row.traded : 0, className: "bg-up" },
                    { share: row.traded > 0 ? row.atZero / row.traded : 0, className: "bg-series-5" },
                    { share: row.traded > 0 ? row.inLoss / row.traded : 0, className: "bg-down" },
                  ],
                  left: pctText(row.traded > 0 ? row.inGain / row.traded : null),
                  right: pctText(row.traded > 0 ? row.inLoss / row.traded : null),
                }))}
                head={["Window", "In gain", "In loss"]}
                caption="Share of the listed accounts that traded in gain and in loss, in each window"
                tip={({ id }) => {
                  const row = rows.find((one) => one.window === id);
                  return row ? (
                    <>
                      <TipTitle>{`${WINDOW_TEXT[row.window]}, listed accounts that traded`}</TipTitle>
                      <TipLine>
                        <TipFigure label="In gain" value={countText(row.inGain)} tone="up" />
                        <TipFigure label="In loss" value={countText(row.inLoss)} tone="down" />
                        <TipFigure label="At zero" value={countText(row.atZero)} />
                      </TipLine>
                      <TipLine>
                        <TipFigure label="Net" value={signedUsdText(row.net)} />
                      </TipLine>
                    </>
                  ) : null;
                }}
              />
            )}
          </ChartFill>
        }
        table={
          phone ? (
            <PhoneCards
              rows={rows}
              rowId={(row) => row.window}
              title="Winners and losers"
              description="The listed accounts that traded in each window, by result."
              card={(row) => (
                <PhoneCard
                  head={
                    <>
                      <span className="w-16 shrink-0">{WINDOW_TEXT[row.window]}</span>
                      <SplitBar parts={split(row)} className="min-w-0 flex-1" />
                    </>
                  }
                  values={[<CardValue key="g" label="In gain" value={countText(row.inGain)} />, <CardValue key="l" label="In loss" value={countText(row.inLoss)} />, <CardValue key="n" label="Net" value={signedUsdText(row.net)} />]}
                />
              )}
            />
          ) : (
            <DataTable caption="Listed accounts that traded, by result, in each window" columns={COLUMNS} rows={rows} rowId={(row) => row.window} rowHeight={32} rowTip={tip} />
          )
        }
      />
    </Panel>
  );
}
