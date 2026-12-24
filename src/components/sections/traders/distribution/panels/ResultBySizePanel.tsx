"use client";

import { DataTable, type DataTableColumn } from "@/components/socle/DataTable";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { SplitBar } from "@/components/socle/SplitBar";
import type { DistributionResultBySize, DistributionResultClass, FileWindow, TradersDistribution } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, signedUsdText, SIZE_TEXT, usdText, WINDOW_SHORT } from "../../shared/labels";
import { VALUE_NOW_NOTE, WINDOW_OPTIONS } from "../model";
import type { DistributionRead } from "../read";

const pick = (answer: TradersDistribution) => answer.resultBySize;
const EXPECTED = ["hyperliquid"] as const;
const isEmpty = (data: DistributionResultBySize) => data.windows.week.traded === 0 && data.windows.allTime.traded === 0;

const share = (part: number, whole: number) => (whole > 0 ? part / whole : null);
const tone = (value: number) => (value > 0 ? "text-up" : value < 0 ? "text-down" : undefined);

/**
 * Per size class, the listed accounts that traded in the window: how many, the shares in gain and in loss, their net and
 * their volume. The classes are by value now: the precaution is written under the title, not in a tip.
 */
export function ResultBySizePanel({ read, window, onWindow, phone }: { read: DistributionRead; window: FileWindow; onWindow: (window: FileWindow) => void; phone: boolean }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const w = read.data?.resultBySize.data?.windows[window] ?? null;
  const short = WINDOW_SHORT[window];
  const inGain = w ? w.classes.reduce((sum, row) => sum + row.inGain, 0) : 0;
  const net = w ? w.classes.reduce((sum, row) => sum + row.net, 0) : 0;
  const volume = w ? w.classes.reduce((sum, row) => sum + row.volume, 0) : 0;

  const columns: DataTableColumn<DistributionResultClass>[] = [
    { id: "class", header: phone ? "Value now" : "Account value now", width: phone ? "minmax(90px,1fr)" : "minmax(104px,1.1fr)", cell: (row) => SIZE_TEXT[row.key] },
    { id: "traded", header: "Traded", width: phone ? "52px" : "60px", numeric: true, cell: (row) => countText(row.traded) },
    ...(phone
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
      title="Result by size"
      suffix={`accounts that traded, ${short}`}
      control={<PanelSegment label="Window" options={WINDOW_OPTIONS} value={window} onChange={onWindow} />}
      capture={{ filename: "traders-result-by-size" }}
      figures={
        w && (
          <Figures>
            <Figure label={`Listed accounts that traded, ${short}`} value={countText(w.traded)} />
            <Figure label="In gain" size="sm" value={pctText(share(inGain, w.traded))} sub={`${countText(inGain)} accounts`} />
            <Figure label={`Net result, ${short}`} size="sm" value={<span className={tone(net)}>{signedUsdText(net)}</span>} />
            <Figure label={`Volume, ${short}`} size="sm" value={usdText(volume)} sub="both sides counted" />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "In gain", tone: "up" }, { label: "In loss", tone: "down" }, { label: "At zero", tone: "muted" }, { label: "Value now, not at the start" }]} />}
      door={{ label: "Exposure", href: "/traders/exposure", off: true }}
      emptyLabel="No listed account traded in this window"
      skeletonSize={6}
      {...state}
    >
      {w && (
        <>
          <p className="pb-3 text-[12px] leading-4 text-text-secondary">{VALUE_NOW_NOTE}</p>
          <DataTable caption={`Listed accounts that traded, ${short}, by their value now`} columns={columns} rows={w.classes} rowId={(row) => row.key} rowHeight={32} rowTip={tip} />
        </>
      )}
    </Panel>
  );
}
