"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, usePanelView } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { SplitBar } from "@/components/socle/SplitBar";
import type { DistributionResultBySize, DistributionResultClass, FileWindow, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { SignedRows } from "../../shared/charts/SignedRows";
import { countText, pctText, signedUsdText, SIZE_TEXT, usdText, WINDOW_SHORT } from "../../shared/labels";
import { Twin, useTwin } from "../../shared/Twin";
import { CHART_HEIGHT, VALUE_NOW_NOTE, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.resultBySize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionResultBySize) => data.windows.week.traded === 0 && data.windows.allTime.traded === 0;

const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);
const tone = (value: number) => (value > 0 ? "text-up" : value < 0 ? "text-down" : undefined);

/**
 * Per size class, the listed accounts that traded in the window: how many, the shares in gain and in loss, their net and
 * their volume. The chart draws the net alone; in Tables, every figure of the class. The classes are by value now: the precaution is written under the title, not in a tip.
 */
export function ResultBySizePanel({ read, window, onWindow, phone }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void; phone: boolean }) {
  const form = useTwin("chart");
  // Tables keep the figures alone: the split is drawn by the grid beside.
  const plain = usePanelView() === "tables";
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const w = read.data?.resultBySize.data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const inGain = w ? w.classes.reduce((sum, row) => sum + row.inGain, 0) : 0;
  const net = w ? w.classes.reduce((sum, row) => sum + row.net, 0) : 0;
  const volume = w ? w.classes.reduce((sum, row) => sum + row.volume, 0) : 0;

  const columns: DataTableColumn<DistributionResultClass>[] = [
    { id: "class", header: phone ? "Value now" : "Account value now", width: phone ? "minmax(90px,1fr)" : "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "traded", header: "Traded", width: phone ? "52px" : "60px", numeric: true, cell: (row) => countText(row.traded) },
    ...(phone || plain
      ? []
      : [
          {
            id: "split",
            header: "In gain, in loss, at zero, drawn",
            headerHidden: true,
            width: "minmax(80px,2fr)",
            cell: (row: DistributionResultClass) => (
              <SplitBar
                className="w-full"
                parts={[
                  { value: row.inGain, tone: "up" },
                  { value: row.inLoss, tone: "down" },
                  { value: row.traded - row.inGain - row.inLoss, tone: "muted" },
                ]}
              />
            ),
          },
        ]),
    { id: "inGain", header: "In gain", width: phone ? "52px" : "60px", numeric: true, cell: (row) => pctText(share(row.inGain, row.traded)) },
    ...(phone ? [] : [{ id: "inLoss", header: "In loss", width: "60px", numeric: true, cell: (row: DistributionResultClass) => pctText(share(row.inLoss, row.traded)) }]),
    { id: "net", header: "Net", width: "72px", numeric: true, cell: (row) => <span className={tone(row.net)}>{signedUsdText(row.net)}</span> },
    ...(phone ? [] : [{ id: "volume", header: "Volume", width: "72px", numeric: true, cell: (row: DistributionResultClass) => usdText(row.volume) }]),
  ];

  const tip = (row: DistributionResultClass) => (
    <>
      <TipTitle>{SIZE_TEXT[row.key]}</TipTitle>
      <TipLine>
        <TipFigure label="In gain" value={countText(row.inGain)} />
        <TipFigure label="In loss" value={countText(row.inLoss)} />
        <TipFigure label="At zero" value={countText(row.traded - row.inGain - row.inLoss)} />
      </TipLine>
      <TipLine>
        <TipFigure label="Volume" value={usdText(row.volume)} />
      </TipLine>
    </>
  );

  return (
    <Panel
      id="traders-distribution-result-by-size"
      title={form === "chart" ? "Which size of account made the money?" : "Result by size"}
      suffix={form === "chart" ? `net, ${short}` : `accounts that traded, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      controlWraps
      capture={{ filename: "traders-result-by-size" }}
      figures={
        w && (
          <Figures>
            <Figure label={`Net result, ${short}`} value={<span className={tone(net)}>{signedUsdText(net)}</span>} sub="all sizes together" />
            <Figure label="Traded" size="sm" value={countText(w.traded)} sub="listed accounts" />
            <Figure label="In gain" size="sm" value={pctText(share(inGain, w.traded))} sub={`${countText(inGain)} accounts`} />
            <Figure label="Volume" size="sm" value={usdText(volume)} sub="both sides counted" />
          </Figures>
        )
      }
      legend={<Legend items={form === "chart" ? [{ label: "The class gained", tone: "up" }, { label: "It lost", tone: "down" }, { label: "Net of the listed accounts that traded" }] : [...(plain ? [] : [{ label: "In gain", tone: "up" as const }, { label: "In loss", tone: "down" as const }, { label: "At zero", tone: "muted" as const }]), { label: "Of the listed accounts that traded" }, { label: "Value now, not at the start" }]} />}
      door={{ label: "Exposure", href: "/traders/exposure" }}
      emptyLabel="No listed account traded in this window"
      skeletonSize={6}
      {...state}
    >
      {w && (
        <>
          <p className="pb-3 text-[12px] leading-4 text-text-secondary">{VALUE_NOW_NOTE}</p>
          <Twin
            form={form}
            chart={
              <ChartFill height={CHART_HEIGHT - 28}>
                {(height) => (
                  <SignedRows
                    height={height}
                    tallest={56}
                    rows={w.classes.map((row) => ({ id: row.key, label: SIZE_TEXT[row.key], bars: [{ value: row.net, className: row.net >= 0 ? "bg-up" : "bg-down" }], value: <span className={tone(row.net)}>{signedUsdText(row.net)}</span> }))}
                    head={["Value now", "", "Net"]}
                    caption={`Net result of the listed accounts that traded, ${short}, by their value now`}
                    tip={({ id }) => {
                      const row = w.classes.find((c) => c.key === id);
                      return row ? tip(row) : null;
                    }}
                  />
                )}
              </ChartFill>
            }
            table={<DataTable caption={`Listed accounts that traded, ${short}, by their value now`} columns={columns} rows={w.classes} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />}
          />
        </>
      )}
    </Panel>
  );
}
