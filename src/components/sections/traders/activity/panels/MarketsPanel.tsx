"use client";

import { useMemo } from "react";
import { Bars } from "@/components/socle/charts/Bars";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { ActivityHours, ActivityMostActive, TradersActivity } from "@/services/traders";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { countText, pctText, usdText } from "../../shared/labels";
import { DAY_CHART_HEIGHT, HOURS_OPTIONS, HOURS_TEXT, marketClasses, median } from "../model";
import type { ActivityRead } from "../read";

const pick = (answer: TradersActivity) => answer.mostActive;
const EXPECTED = ["hypedexer"] as const;
const isEmpty = (data: ActivityMostActive) => data.rows.length === 0;

/** Do the busiest wallets trade one market or hundreds: the rows read, in classes of the number of markets they traded in. */
export function MarketsPanel({ read, hours, onHours }: { read: ActivityRead; hours: ActivityHours; onHours: (hours: ActivityHours) => void }) {
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const data = read.data?.mostActive.data ?? null;
  const classes = useMemo(() => (data ? marketClasses(data.rows) : null), [data]);
  const volume = classes?.reduce((sum, row) => sum + row.volume, 0) ?? 0;
  const middle = data ? median(data.rows.map((row) => row.markets)) : null;
  const w = HOURS_TEXT[(data?.hours as ActivityHours) ?? hours] ?? `${hours}h`;
  const part = (from: number, to: number) => {
    const own = classes?.filter((row) => row.min >= from && row.max <= to) ?? [];
    return { addresses: own.reduce((sum, row) => sum + row.addresses, 0), volume: own.reduce((sum, row) => sum + row.volume, 0) };
  };
  const [few, many] = [part(0, 5), part(101, Number.POSITIVE_INFINITY)];

  return (
    <Panel
      id="traders-markets-breadth"
      title="One market, or hundreds?"
      suffix={`most active, ${w}`}
      control={<PanelSegment label="Window" options={HOURS_OPTIONS} value={`${hours}` as `${ActivityHours}`} onChange={(value) => onHours(Number(value) as ActivityHours)} />}
      controlWraps
      capture={{ filename: "traders-markets-breadth" }}
      figures={
        classes && (
          <Figures>
            <Figure label="Median address" value={countText(Math.round(middle ?? 0))} sub="markets traded" />
            <Figure label="Volume of 1 to 5 markets" size="sm" value={pctText(volume > 0 ? few.volume / volume : null)} sub={`${countText(few.addresses)} addresses`} />
            <Figure label="Volume of over 100" size="sm" value={pctText(volume > 0 ? many.volume / volume : null)} sub={`${countText(many.addresses)} addresses`} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `Addresses among the ${countText(data?.rowsRead ?? 0)} with the most fills`, tone: "hip3" }, { label: "By the number of markets traded" }]} />}
      emptyLabel="The data source listed no address for this window"
      skeleton="block"
      reserveHeight={DAY_CHART_HEIGHT}
      {...state}
    >
      {classes && (
        <ChartFill height={DAY_CHART_HEIGHT}>
          {(height) => (
            <Bars
              height={height}
              bars={classes.map((row) => ({ key: row.key, value: row.addresses }))}
              label={`The most active addresses by the number of markets they traded in, ${w}`}
              axisText={countText}
              slotText={(index) => classes[index].mark}
              valueText={countText}
              from="start"
              whole
              tip={(index) => (
                <>
                  <TipTitle>{`${classes[index].label} markets`}</TipTitle>
                  <TipLine>
                    <TipFigure label="Addresses" value={countText(classes[index].addresses)} />
                    <TipFigure label="Fills" value={countText(classes[index].fills)} />
                    <TipFigure label="Volume" value={usdText(classes[index].volume)} />
                  </TipLine>
                </>
              )}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}
