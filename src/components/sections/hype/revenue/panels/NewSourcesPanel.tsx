"use client";

import { Panel } from "@/components/socle/Panel";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { HypeBlock, RevenueDaily } from "@/services/hype";
import { Fig, Figs, ReadNotes } from "../../shared/bits";
import { countText, dayYearText, plural, usdText } from "../../shared/format";
import { Key } from "../../shared/ink";
import { ORIGIN_INK, ORIGIN_LABEL, originNames } from "../../shared/labels";
import { LinesChart } from "../../shared/LinesChart";
import type { HypePanelProps } from "../../shared/panel";
import { RowFill } from "../../shared/RowFill";
import { atSameAge, newSourcesNotRead, SOURCE_NEEDS, sourceStarts, whyNoNewSources } from "../trends";

const HEIGHT = 280;

/** Which of the newer sources grew fastest? Their running totals, each from its own first day. */
export function NewSourcesPanel({ block, state }: { block: HypeBlock<RevenueDaily> | null; state: HypePanelProps }) {
  const data = block?.data;
  const starts = data ? sourceStarts(data) : [];
  const longest = starts.length > 0 ? Math.max(...starts.map((source) => source.running.length)) : 0;
  const days = Array.from({ length: longest }, (_, i) => String(i));
  const none = data != null && (starts.length === 0 || longest < SOURCE_NEEDS);
  const even = atSameAge(starts);
  const notRead = data ? newSourcesNotRead(data) : [];
  return (
    <Panel
      id="revenue-new-sources"
      title="Which new source of income grew fastest?"
      {...state}
      status={none ? "empty" : state.status}
      emptyLabel={data && none ? whyNoNewSources(data) : undefined}
      capture={{ filename: "hype-new-sources-of-income" }}
      figures={
        even ? (
          <Figs>
            {even.rows.map(({ source, usd }, i) => (
              <Fig key={source.id} lead={i === 0} label={ORIGIN_LABEL[source.id]} value={usdText(usd)} sub={`in its first ${plural(even.age, "day")}${source.running.length > even.age ? `, ${usdText(source.totalUsd)} in ${countText(source.running.length)}` : ""}`} />
            ))}
          </Figs>
        ) : null
      }
      legend={
        <>
          {starts.map((source) => <Key key={source.id} ink={ORIGIN_INK[source.id].ink}>{`${ORIGIN_LABEL[source.id]}, from ${dayYearText(source.firstDay)}`}</Key>)}
          {!none && notRead.length > 0 && <Key>{`Never read, so not drawn: ${originNames(notRead)}`}</Key>}
          <Key>Running totals, each from its first day. Amounts paid in HYPE at the close of their day</Key>
          <ReadNotes block={block} />
        </>
      }
      skeleton="block"
      reserveHeight={HEIGHT}
    >
      {!none && starts.length > 0 && (
        <RowFill height={HEIGHT}>
          {(height) => (
            <LinesChart
              days={days}
              slotText={(i) => (i === 0 ? "start" : `day ${i + 1}`)}
              height={height}
              scale="zero"
              series={starts.map((source) => ({ id: source.id, ink: ORIGIN_INK[source.id].ink, values: days.map((_, i) => source.running[i] ?? null) }))}
              label="What each newer source of income brought in since its first day, added up day after day"
              axisText={formatUsdAxis}
              describe={(i) => `Day ${i + 1}: ${starts.filter((source) => source.running[i] != null).map((source) => `${ORIGIN_LABEL[source.id]} ${usdText(source.running[i])}`).join(", ")}`}
              tip={(i) => (
                <>
                  <TipTitle>{`Day ${i + 1}`}</TipTitle>
                  {starts.map((source) => <TipLine key={source.id}><TipFigure label={ORIGIN_LABEL[source.id]} value={i >= source.running.length ? "not that old" : usdText(source.running[i]) || "not read"} /></TipLine>)}
                </>
              )}
            />
          )}
        </RowFill>
      )}
    </Panel>
  );
}
