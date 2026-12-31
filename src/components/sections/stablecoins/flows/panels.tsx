"use client";

import { useState } from "react";
import { LineChart } from "@/components/socle/charts/LineChart";
import { KeptMounted } from "@/components/socle/KeptMounted";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill, ChartPart, TablePart, usePanelView, useViewRows } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUsdAxis } from "@/lib/formatters/numberFormatting";
import type { FlowHour, FlowsGlance, LargestCredits } from "@/services/stable";
import { StatusLine } from "../../perpetuals/shared/checkup/StatusLine";
import { Fig, Figs, PartsStrip, ReadNotes, SUPPLY_DOOR, Tile, Tiles } from "../shared/bits";
import { FoldTable } from "../shared/FoldTable";
import { clockText, countText, DAY_MS, dayText, HOUR_MS, plural, shareText, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import { reasonText } from "../shared/labels";
import type { PanelOf } from "../shared/panel";
import { largeCredits, receiverRows, runningNet } from "./charts-model";
import { creditBarColumns, HOUR_SCREEN_COLUMNS, hourRows, netHours, RECEIVER_COLUMNS } from "./columns";
import { CreditDots } from "./CreditDots";
import { HourFlow, NetKey } from "./HourFlow";

export function FlowsGlancePanel({ block, state }: PanelOf<FlowsGlance>) {
  const d = block?.data ?? null;
  const [linked, rest] = d ? receiverRows(d) : [];
  return (
    <Panel id="flows-glance" title="USDC over the HyperEVM route" suffix={d ? `${d.window.hours}h` : undefined} {...state} flush skeleton="kpis" skeletonSize={4} reserveHeight={150} legend={d && block?.reasons.length ? <ReadNotes block={block} /> : undefined}>
      {d && linked && rest && (
        <Tiles columns={4}>
          <Tile label="Net, in less out" value={signedUsdText(d.netUsd)} lines={[{ label: "From", value: `${dayText(d.window.from)} ${clockText(d.window.from)} UTC` }, { label: "To", value: `${dayText(d.window.to)} ${clockText(d.window.to)} UTC` }]} />
          <Tile label="In: credited to HyperCore" value={usdText(d.usd)} lines={[{ label: "Credits", value: countText(d.credits) }, { label: "Accounts credited", value: countText(d.receivingAccounts) }]} />
          <Tile label="Out: sent to HyperEVM" value={usdText(d.out.usd)} lines={[{ label: "Sends", value: countText(d.out.sends) }]} />
          <Tile label="In, to the linked contract" value={usdText(linked.usd)} bar={<PartsStrip parts={[{ value: linked.usd, ink: "amber" }, { value: rest.usd, ink: "blue" }]} />} lines={[{ label: "Of what came in", value: shareText(linked.share) }, { label: "Credits", value: countText(linked.credits) }]} />
        </Tiles>
      )}
    </Panel>
  );
}

/** What the page does not read, said once and with its reason. */
export function NotReadLine({ block }: PanelOf<FlowsGlance>) {
  const d = block?.data;
  if (!d) return null;
  return (
    <StatusLine title="One route only, HyperEVM">
      {`${reasonText(d.notRead.netFlow)}. ${reasonText(d.notRead.withdrawals)}. ${reasonText(d.notRead.mintsAndBurns)}.`}
    </StatusLine>
  );
}

const HOURS_HEIGHT = 280;
const SIDE_HEIGHT = 220;

export function HoursPanel({ block, state }: PanelOf<{ rows: FlowHour[] }>) {
  const rows = block?.data?.rows ?? [];
  const { mostIn, mostOut, out } = netHours(rows);
  const view = usePanelView();
  const pageSize = 24;
  return (
    <Panel
      id="flows-hours"
      title={view === "tables" ? "The 24 hours, one by one" : "Is USDC entering or leaving HyperCore?"}
      suffix="By hour, UTC"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No hour read"
      reserveHeight={300}
      figures={
        rows.length > 0 && (
          <Figs>
            <Fig label="Hours where more left" value={`${countText(out)} of ${countText(rows.length)}`} />
            {mostIn && <Fig label="Largest net in" value={signedUsdText(mostIn.netUsd)} sub={`${dayText(mostIn.at)} ${clockText(mostIn.at)}`} />}
            {mostOut && <Fig label="Largest net out" value={signedUsdText(mostOut.netUsd)} sub={`${dayText(mostOut.at)} ${clockText(mostOut.at)}`} />}
          </Figs>
        )
      }
      legend={
        rows.length > 0 && (
          <>
            {view !== "tables" && (
              <>
                <Key ink="blue">In, to accounts</Key>
                <Key ink="amber">In, to the linked contract</Key>
                <Key ink="violet">Out</Key>
                <NetKey />
              </>
            )}
            <Key>HyperEVM route only, the hour in progress is not counted</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          <ChartPart>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <ChartFill height={HOURS_HEIGHT}>{(height) => <HourFlow rows={rows} height={height} />}</ChartFill>
            </div>
          </ChartPart>
          {/* The drawings of the page say the hours in All: their table stands in Tables only. */}
          <KeptMounted shown={view === "tables"}>
            <div className="min-w-0">
              <FoldTable caption="USDC in and out, hour by hour, the latest first" columns={HOUR_SCREEN_COLUMNS} rows={hourRows(rows)} rowId={(row) => String(row.at)} pageSize={pageSize} />
            </div>
          </KeptMounted>
        </div>
      )}
    </Panel>
  );
}

/** The points of the running net: zero at the start of the window, then one at the end of each hour. */
function netSeries(rows: readonly FlowHour[]) {
  const from = rows[0]?.at ?? 0;
  const values = [0, ...runningNet(rows).map((point) => point.netUsd)];
  return { values, at: (index: number) => from + index * HOUR_MS };
}

/** The net of the route added up hour after hour, from zero: the panel and the Report draw the same line. */
export function NetChart({ rows, height }: { rows: readonly FlowHour[]; height: number }) {
  const { values, at } = netSeries(rows);
  const marks = values.flatMap((_, index) => (new Date(at(index)).getUTCHours() % 6 === 0 ? [{ index, label: at(index) % DAY_MS === 0 ? dayText(at(index)) : clockText(at(index)) }] : []));
  const words = (index: number) => `${dayText(at(index))} ${clockText(at(index))} UTC: ${signedUsdText(values[index])} since the start`;
  return (
    <LineChart
      values={values}
      marks={marks}
      formatValue={(value) => formatUsdAxis(value)}
      height={height}
      label="Net of the HyperEVM route added up since the start of the window"
      describe={words}
      tip={(index) => (
        <>
          <TipTitle>{`${dayText(at(index))} ${clockText(at(index))} UTC`}</TipTitle>
          <TipLine>
            <TipFigure label="Net since the start" value={signedUsdText(values[index])} />
          </TipLine>
        </>
      )}
    />
  );
}

export function NetPanel({ block, state }: PanelOf<{ rows: FlowHour[] }>) {
  const rows = block?.data?.rows ?? [];
  const { values, at } = netSeries(rows);
  const top = values.length > 1 ? Math.max(...values) : 0;
  const last = values[values.length - 1];
  return (
    <Panel
      id="flows-net"
      title="Did the net build up steadily?"
      suffix="added up, hour by hour"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No hour read"
      reserveHeight={300}
      figures={
        rows.length > 0 && (
          <Figs>
            <Fig label="At the end" value={signedUsdText(last)} sub={`after ${plural(rows.length, "hour")}`} />
            <Fig label="Highest on the way" value={signedUsdText(top)} sub={`${dayText(at(values.indexOf(top)))} ${clockText(at(values.indexOf(top)))} UTC`} />
          </Figs>
        )
      }
      legend={
        rows.length > 0 && (
          <>
            <Key>Starts at zero at the start of the window: a sum of the route, not a balance</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartFill height={SIDE_HEIGHT}>{(height) => <NetChart rows={rows} height={height} />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}

export function CountsPanel({ block, state }: PanelOf<{ rows: FlowHour[] }>) {
  const rows = block?.data?.rows ?? [];
  const credits = rows.reduce((sum, row) => sum + row.credits, 0);
  const sends = rows.reduce((sum, row) => sum + row.sends, 0);
  return (
    <Panel
      id="flows-counts"
      title="How many transfers an hour?"
      suffix="in and out"
      {...state}
      status={block?.data && rows.length === 0 ? "empty" : state.status}
      emptyLabel="No hour read"
      reserveHeight={300}
      figures={
        rows.length > 0 && (
          <Figs>
            <Fig label="Credits in" value={countText(credits)} sub={`in ${plural(rows.length, "hour")}`} />
            <Fig label="Sends out" value={countText(sends)} sub={`in ${plural(rows.length, "hour")}`} />
          </Figs>
        )
      }
      legend={
        rows.length > 0 && (
          <>
            <Key ink="blue">Credits to HyperCore accounts, above</Key>
            <Key ink="violet">Sends to HyperEVM, under</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {rows.length > 0 && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <ChartFill height={SIDE_HEIGHT}>{(height) => <HourFlow rows={rows} height={height} measure="count" />}</ChartFill>
        </div>
      )}
    </Panel>
  );
}

export function ReceiversPanel({ block, state, largest }: PanelOf<FlowsGlance> & { largest: LargestCredits | null }) {
  const d = block?.data ?? null;
  return (
    <Panel
      id="flows-receivers"
      title="Who was credited?"
      suffix={d ? `${d.window.hours}h` : undefined}
      {...state}
      skeletonSize={2}
      reserveHeight={110}
      legend={
        d && (
          <>
            {largest && <Key>{`Large credits: ${usdText(largest.fromUsd)} or more`}</Key>}
            <Key>The linked contract is an account of its own, not a user</Key>
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {d && <FoldTable caption="The linked contract against the other accounts" columns={RECEIVER_COLUMNS} rows={receiverRows(d, largest)} rowId={(row) => row.id} />}
    </Panel>
  );
}

const MILLION = 1_000_000;
export function LargestPanel({ block, state, period }: PanelOf<LargestCredits> & { period: { from: number; to: number } | null }) {
  const [floor, setFloor] = useState<"all" | "1m">("all");
  const view = usePanelView();
  const pageSize = useViewRows(10, 25);
  const d = block?.data ?? null;
  const picked = d && floor === "1m" && d.from1m.count > 0 ? "1m" : "all";
  const rows = d ? (picked === "1m" ? d.rows.filter((row) => row.usd >= MILLION) : d.rows) : [];
  const times = rows.map((row) => row.at);
  const span = period ?? { from: Math.min(...times), to: Math.max(...times) };
  const lanes = d ? largeCredits({ ...d, total: rows.length, rows }).lanes : [];
  return (
    <Panel
      id="flows-largest"
      title={view === "charts" ? "When did the large credits arrive?" : "Largest credits"}
      suffix={d ? `${usdText(d.fromUsd)} or more` : undefined}
      {...state}
      status={d && d.total === 0 ? "empty" : state.status}
      emptyLabel="No credit of this size in the window"
      control={
        d && d.from1m.count > 0 ? (
          <PanelSegment
            label="Size"
            options={[
              { value: "all" as const, label: `${usdText(d.fromUsd)}+ ${countText(d.total)}` },
              { value: "1m" as const, label: `$1M+ ${countText(d.from1m.count)}` },
            ]}
            value={picked}
            onChange={setFloor}
          />
        ) : undefined
      }
      skeletonSize={10}
      legend={
        d && (
          <>
            {view !== "tables" &&
              lanes.map((lane) => (
                <Key key={lane.id} ink={lane.id === "linked" ? "amber" : "blue"}>
                  {`${lane.id === "linked" ? "Linked contract" : "Other accounts"}: ${countText(lane.rows.length)}${lane.medianUsd === null ? "" : `, median ${usdText(lane.medianUsd)}`}`}
                </Key>
              ))}
            {view !== "tables" && <Key>Each step of the scale up is a round amount, spaced by powers of ten</Key>}
            <Key>{`${plural(picked === "1m" ? d.from1m.count : d.total, "credit")}, ${usdText(picked === "1m" ? d.from1m.usd : d.usd)} together`}</Key>
            {d.rows.length < d.total && <Key>{`The ${countText(d.rows.length)} largest are listed`}</Key>}
            <ReadNotes block={block} />
          </>
        )
      }
      door={SUPPLY_DOOR}
    >
      {d && rows.length > 0 && (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
          <ChartPart>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col">
              <ChartFill height={SCATTER_HEIGHT}>{(height) => <CreditDots rows={rows} from={span.from} to={span.to} floorUsd={picked === "1m" ? MILLION : d.fromUsd} height={height} />}</ChartFill>
            </div>
          </ChartPart>
          <TablePart>
            <div className="min-w-0">
              <FoldTable key={`${picked}${pageSize}`} caption="The largest credits" columns={creditBarColumns(Math.max(1, ...rows.map((row) => row.usd)))} rows={rows} rowId={(row) => `${row.at}-${row.address}-${row.usd}`} pageSize={pageSize} />
            </div>
          </TablePart>
        </div>
      )}
    </Panel>
  );
}
const SCATTER_HEIGHT = 240;
