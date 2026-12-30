"use client";

import { Panel } from "@/components/socle/Panel";
import { ChartFill, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { StatusLine } from "@/components/socle/StatusLine";
import { useQueueHistory, type QueueHistory } from "@/services/validators";
import { useReadState } from "../../perpetuals/shared/read";
import { Fig, Figs, ReadNotes } from "../shared/bits";
import { ENOUGH_DAYS } from "../shared/days";
import { FoldTable } from "../shared/FoldTable";
import { countText, DAY_MS, dayIn, dayText, hypeText, plural, stampText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import { MixedBody } from "../shared/MixedBody";
import { DAYS_SOURCE, panelOf } from "../shared/panel";
import { SeriesChart } from "../shared/SeriesChart";
import { queueByDay } from "./charts-model";
import { queueDayColumns } from "./columns";

export const QUEUE_HISTORY_TITLE = "Is the queue getting longer?";

/** The HYPE waiting to leave, one reading a day; a day without a reading is hatched. */
export function QueueDaysChart({ d, height }: { d: QueueHistory; height: number }) {
  const days = queueByDay(d);
  return (
    <SeriesChart
      from={days.from}
      step={DAY_MS}
      values={days.values}
      kind="line"
      zero
      ink="violet"
      height={height}
      label="HYPE waiting to leave staking, every address, one reading a day"
      tip={(index) => {
        const row = days.at[index];
        return (
          <>
            <TipTitle>{row ? stampText(row.readAt) : dayText(days.from + index * DAY_MS)}</TipTitle>
            <TipLine>{row ? (<><TipFigure label="Waiting" value={hypeText(row.queuedHype)} /><TipFigure label="Withdrawals" value={countText(row.withdrawals)} /></>) : "Not read"}</TipLine>
            {row && <TipLine><TipFigure label="Released within 24 hours" value={hypeText(row.next24hHype)} /></TipLine>}
          </>
        );
      }}
    />
  );
}

/**
 * The unstaking queue of every address day by day, from our own daily record: it starts on the day the record started.
 * Until a week is kept, a sentence says the readings. It has its own read.
 */
export function QueueHistoryPanel() {
  const read = useReadState(useQueueHistory());
  const { block, state } = panelOf(read, read.data, DAYS_SOURCE);
  const pageSize = useViewRows(7, 25);
  const tables = usePanelView() === "tables";
  const d = block?.data ?? null;
  if (block && !d) {
    const [reason] = block.reasons;
    return <StatusLine title="The queue by day" action={reason === "VALIDATORS_QUEUE_HISTORY_OFF" ? undefined : { label: "Retry", onClick: state.onRetry }}>{`${reasonText(reason, "Our daily record is not read")}.`}</StatusLine>;
  }
  if (d && d.days.length < ENOUGH_DAYS) {
    const said = d.days.map((row) => `${hypeText(row.queuedHype)} HYPE on ${dayText(row.readAt)}`).join(", ");
    return <StatusLine title="The queue by day">{`${d.days.length === 0 ? "Our daily record has not kept a day yet." : `${plural(d.days.length, "daily reading")} kept: ${said}.`} The curve is drawn from ${ENOUGH_DAYS} readings on.`}</StatusLine>;
  }
  const first = d?.days[0];
  const last = d?.days[d.days.length - 1];
  const drawn = d && first && last ? { d, first, last } : null;
  const since = drawn ? dayIn(drawn.first.readAt, drawn.last.readAt) : "";
  return (
    <Panel
      id="validators-queue-days"
      title={QUEUE_HISTORY_TITLE}
      suffix={drawn ? `every address, since ${since}` : "every address, by day"}
      {...state}
      reserveHeight={300}
      figures={
        drawn && (
          <Figs>
            <Fig label={`Waiting on ${dayText(drawn.last.readAt)}`} value={hypeText(drawn.last.queuedHype)} sub={`${hypeText(drawn.first.queuedHype)} on ${since}`} />
            <Fig label="Withdrawals" value={countText(drawn.last.withdrawals)} sub={`${countText(drawn.first.withdrawals)} on ${since}`} />
          </Figs>
        )
      }
      legend={
        drawn && (
          <>
            {!tables && <Key ink="violet">HYPE waiting to leave</Key>}
            <Key>The first reading of each UTC day, from our own record. The days before it started cannot be read</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {drawn && (
        <MixedBody
          beside="wideTable"
          chart={<ChartFill height={280}>{(height) => <QueueDaysChart d={drawn.d} height={height} />}</ChartFill>}
          table={<FoldTable caption="The unstaking queue day by day, the latest first" columns={queueDayColumns} rows={[...drawn.d.days].reverse()} rowId={(row) => row.day} pageSize={pageSize} />}
        />
      )}
    </Panel>
  );
}
