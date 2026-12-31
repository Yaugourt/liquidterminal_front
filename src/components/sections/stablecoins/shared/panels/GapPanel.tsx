"use client";

import { useState } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { Deviation, HistoryRange, SupplySymbol } from "@/services/stable";
import { ReportFigure } from "../../../perpetuals/shared/report-parts";
import { Fig, Figs, ReadNotes } from "../bits";
import { gapBands, type GapBand, type GapBands } from "../charts-model";
import { countText, gapText, plural, RANGE_OPTIONS, RANGE_WORDS, shareText, sizeText, symbolOptions } from "../format";
import { Key } from "../ink";
import type { PanelOf } from "../panel";

/** Under this number of counted closes the bars are too few to read a shape from. */
export const FEW_CLOSES = 100;
const HEIGHT = 220;

const signed = (bp: number) => `${bp > 0 ? "+" : ""}${bp}`;
/** The name of a band under the axis: where it starts; the two end bands say that they have no end. */
const slotText = (band: GapBand) => (band.fromBp === null ? "less" : band.toBp === null ? "more" : signed(band.fromBp));
const bandText = (band: GapBand) => (band.fromBp === null ? `Under ${signed(band.toBp as number)} bp` : band.toBp === null ? `${signed(band.fromBp)} bp and over` : `From ${signed(band.fromBp)} to under ${signed(band.toBp)} bp`);

/** One bar per band of 2 bp: the number of counted closes in it. A dashed line marks one dollar. */
export function GapBandsChart({ facts, symbol, height = HEIGHT }: { facts: GapBands; symbol: string; height?: number }) {
  const zero = facts.bands.findIndex((band) => band.fromBp === 0);
  return (
    <Bars
      bars={facts.bands.map((band) => ({ key: `${band.fromBp}`, value: band.closes }))}
      label={`${symbol}: number of ${facts.step}ly closes in each band of 2 basis points around one dollar`}
      axisText={(value) => countText(value)}
      slotText={(index) => slotText(facts.bands[index])}
      tip={(index) => (
        <>
          <TipTitle>{`${bandText(facts.bands[index])} against $1`}</TipTitle>
          <TipLine>
            <TipFigure label={`${facts.step === "hour" ? "Hours" : "Days"} closed there`} value={countText(facts.bands[index].closes)} />
            <TipFigure label="Of those counted" value={shareText(facts.bands[index].closes / facts.counted)} />
          </TipLine>
        </>
      )}
      marks={zero >= 0 ? [{ index: zero, text: "from $1" }] : []}
      from="start"
      height={height}
      whole
    />
  );
}

/** The same drawing beside a chapter of a Report; null when no close counts. `source`: its numbered source. */
export function GapBandsFigure({ deviation, label, source }: { deviation: Deviation; label: string; source: string }) {
  const facts = gapBands(deviation);
  if (!facts) return null;
  return (
    <ReportFigure
      label={label}
      caption={`${deviation.symbol}: how far from one dollar the ${facts.step}s closed, ${RANGE_WORDS[deviation.series.range]}`}
      note={`${countText(facts.counted)} ${facts.step}ly closes counted, in bands of 2 bp. Median close ${gapText(facts.medianBp)} against $1; ${countText(facts.under)} under it, ${countText(facts.above)} over, ${countText(facts.at)} at it.${facts.counted < FEW_CLOSES ? " Too few to read a shape." : ""} ${source}`}
    >
      <GapBandsChart facts={facts} symbol={deviation.symbol} height={170} />
    </ReportFigure>
  );
}

interface GapPanelProps extends PanelOf<{ rows: readonly Deviation[] }> {
  id: string;
  range: HistoryRange;
  onRange: (range: HistoryRange) => void;
}

/** How often the closes of a pair sat at each gap to one dollar, over the window of the deviation chart. */
export function GapPanel({ block, state, id, range, onRange }: GapPanelProps) {
  const [picked, setPicked] = useState<SupplySymbol | null>(null);
  const rows = block?.data?.rows ?? [];
  const row = rows.find((one) => one.symbol === picked) ?? rows[0] ?? null;
  const facts = row ? gapBands(row) : null;
  const shown = row?.series.range ?? range;
  const step = row?.series.step ?? "hour";
  return (
    <Panel
      id={id}
      title={`How far from $1 did the ${step === "hour" ? "hours" : "days"} close?`}
      suffix={row ? `${row.symbol}, ${RANGE_WORDS[shown]}` : undefined}
      {...state}
      status={row && !facts ? "empty" : state.status}
      emptyLabel="No close counts in this window"
      control={
        <>
          {rows.length > 1 && row && <PanelSegment label="Stablecoin" options={symbolOptions(rows.map((one) => one.symbol))} value={row.symbol} onChange={setPicked} />}
          <PanelSegment label="Window" options={RANGE_OPTIONS} value={range} onChange={onRange} />
        </>
      }
      controlWraps
      reserveHeight={300}
      figures={
        facts &&
        row && (
          <Figs>
            <Fig lead label={`${step === "hour" ? "Hours" : "Days"} counted`} value={countText(facts.counted)} sub={`of ${countText(facts.counted + facts.thin + facts.withoutTrade)} in the window`} />
            <Fig label="Median close" value={gapText(facts.medianBp)} sub="against $1" />
            <Fig label="Under / over $1" value={`${countText(facts.under)} / ${countText(facts.above)}`} sub={`${countText(facts.at)} at $1`} />
          </Figs>
        )
      }
      legend={
        facts &&
        row && (
          <>
            <Key ink="blue">{`Closes of the ${step}s, in bands of 2 bp against $1, named by their lower edge`}</Key>
            <Key>{`Not counted: under ${row.countedFrom.trades} trades or ${sizeText(row.countedFrom.usd)}`}</Key>
            {facts.counted < FEW_CLOSES && <Key>{`Only ${plural(facts.counted, step)} ${facts.counted === 1 ? "counts" : "count"}: too few to read a shape`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {row && facts && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartFill height={HEIGHT}>{(height) => <GapBandsChart key={`${row.symbol}${shown}`} facts={facts} symbol={row.symbol} height={height} />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}
