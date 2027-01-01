"use client";

import { useMemo, useState } from "react";
import { Figure, Figures } from "@/components/socle/Figure";
import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import { formatCount, formatPct, formatUsdAxis, truncateAddress } from "@/lib/formatters/numberFormatting";
import type { PmOverview, PmReserveRow } from "@/services/portfolio-margin";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { BarsFill, DrawnRows, IMAGE_ONLY, MirrorBars } from "../../../vaults/shared/SideBars";
import { Key } from "../../../vaults/shared/ink";
import { FoldTable, type FoldColumn } from "../../../vaults/shared/FoldTable";
import { countedText, coverOf, dailyRows, daysIn, daysPastKink, daySlotsOf, grownDays, movedOver, RATE_CURVE, rateAt, type PmDay } from "../daily";
import { amountText, inRange, pctText, unitsAxis, usdText, type RangeId } from "../model";
import type { PmRead } from "../read";
import { ChangeBars } from "./ChangeBars";
import { asOf, Controls, EXPECTED, isEmpty, pick, useReserveHistory } from "./HistoryPanels";
import { RateCurve } from "./RateCurve";

const HEIGHT = 300;
const NONE = "No sample is kept for this reserve";
const DAY_MS = 86_400_000;
const signedUnits = (value: number, name: string) => `${value > 0 ? "+" : value < 0 ? "-" : ""}${amountText(Math.abs(value), name)}`;
const dayTitle = (day: string, row: PmDay | undefined) => `${formatUtcDay(day)}${row?.partial ? ", in part" : ""}`;
const LIGHTER = "Lighter: a day still running, or with fewer readings";
const signedAxis = (value: number) => (value > 0 ? `+${unitsAxis(value)}` : unitsAxis(value));

/** The history of the reserve a panel shows, its choice and its range: the samples of the range, and its days, each read whole. */
function useChosen(reserves: readonly PmReserveRow[], start: RangeId) {
  const [chosen, setChosen] = useState<number | null>(null);
  const [range, setRange] = useState<RangeId>(start);
  const token = chosen ?? reserves[0]?.token ?? 0;
  const read = useReserveHistory(token);
  const state = useBlockPanel(read, pick, { expected: EXPECTED, isEmpty });
  const all = read.data?.history.data?.points;
  const readAt = read.data?.history.readAt ?? 0;
  const points = useMemo(() => (all ? inRange(all, range) : []), [all, range]);
  const days = useMemo(() => (all ? daysIn(dailyRows(all, readAt), range) : []), [all, readAt, range]);
  const name = reserves.find((row) => row.token === token)?.name ?? read.data?.name ?? "";
  return { token, setChosen, range, setRange, state, answer: read.data, points, days, readAt, name };
}

/** How high can the borrow rate go: the documented curve of the rate, with every reading on it. */
export function RateCurvePanel({ lent }: { lent: readonly PmReserveRow[] }) {
  const { token, setChosen, range, setRange, state, answer, points, days, name } = useChosen(lent, "all");
  const last = points[points.length - 1];
  const peak = last && points.reduce((best, point) => (point.borrowRate > best.borrowRate ? point : best));
  const past = daysPastKink(days);
  return (
    <Panel
      id="pm-rate-curve"
      title="How high can the borrow rate go?"
      suffix={asOf(answer)}
      controlWraps
      control={<Controls reserves={lent} token={token} onToken={setChosen} range={range} onRange={setRange} />}
      figures={
        last &&
        peak && (
          <Figures>
            <Figure label="Now, per year" value={pctText(last.borrowRate)} sub={`${pctText(last.utilization)} borrowed`} />
            <Figure label="Highest read" value={pctText(peak.borrowRate)} sub={formatUtcDay(peak.t)} />
            {past.days > 0 && <Figure label={`Days past ${pctText(RATE_CURVE.kink).replace(".0", "")} borrowed`} value={`${formatCount(past.past)} of ${formatCount(past.days)}`} sub="whole days only" />}
          </Figures>
        )
      }
      legend={<Legend items={[{ label: "Curve: Hyperliquid's documented formula, 5% + 4.75 × utilization above 80%", tone: "muted" }, { label: "Dots: what was read, every 4 hours", tone: "native" }]} />}
      emptyLabel={NONE}
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {last && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <RateCurve
              readings={points.map((point) => [point.utilization, point.borrowRate] as const)}
              now={[last.utilization, last.borrowRate]}
              height={height}
              label={`${name} borrow rate per year against the share borrowed: 5% up to 80%, then up to ${pctText(rateAt(1))} when all is borrowed`}
              tip={(utilization) => (
                <>
                  <TipTitle>{`${pctText(utilization).replace(".0", "")} borrowed`}</TipTitle>
                  <TipLine>
                    <TipFigure label="Borrow rate" value={`${pctText(rateAt(utilization))} a year`} />
                    <TipFigure label="Readings this high or higher" value={formatCount(points.filter((point) => point.utilization >= utilization).length)} />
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

/** How much interest do borrowers pay each day: what they owed at the rate and the debt of each reading. */
export function InterestPanel({ lent }: { lent: readonly PmReserveRow[] }) {
  const { token, setChosen, range, setRange, state, answer, days, name } = useChosen(lent, "all");
  const slots = daySlotsOf(days, (row) => row.interestUsd, days.length + 60);
  const whole = days.filter((row): row is PmDay & { interestUsd: number } => !row.partial && row.interestUsd !== null);
  const top = whole.length > 0 ? whole.reduce((best, row) => (row.interestUsd > best.interestUsd ? row : best)) : null;
  return (
    <Panel
      id="pm-interest"
      title="How much interest do borrowers pay each day?"
      suffix={asOf(answer)}
      controlWraps
      control={<Controls reserves={lent} token={token} onToken={setChosen} range={range} onRange={setRange} />}
      figures={
        top && (
          <Figures>
            <Figure label="Last whole day" value={usdText(whole[whole.length - 1].interestUsd)} sub={formatUtcDay(whole[whole.length - 1].at)} />
            <Figure label="Highest day" value={usdText(top.interestUsd)} sub={`${formatUtcDay(top.at)}, at ${pctText(top.borrowRate)} a year`} />
            <Figure label={`${formatCount(whole.length)} whole days added up`} value={usdText(whole.reduce((sum, row) => sum + row.interestUsd, 0))} />
          </Figures>
        )
      }
      legend={<Legend items={[{ label: `${name || "Reserve"} borrowed × borrow rate ÷ 365, mean of the six readings of a day`, tone: "hip3" }, { label: "An estimate of what is owed, not of payments" }, ...(days.some((row) => row.partial) ? [{ label: LIGHTER }] : [])]} />}
      emptyLabel={NONE}
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {top && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <ChangeBars
              slots={slots}
              height={height}
              axis={(usd) => formatUsdAxis(usd)}
              label={`Interest owed on ${name} by day, an estimate`}
              tip={(index) => {
                const slot = slots[index];
                const row = days.find((entry) => entry.day === slot.day);
                return (
                  <>
                    <TipTitle>{dayTitle(slot.day, row)}</TipTitle>
                    <TipLine>
                      {row && row.interestUsd !== null ? (
                        <>
                          <TipFigure label="Interest" value={usdText(row.interestUsd)} />
                          <TipFigure label="Rate" value={pctText(row.borrowRate)} />
                          <TipFigure label="Borrowed" value={amountText(row.borrowed, name)} />
                        </>
                      ) : (
                        "No reading that day"
                      )}
                    </TipLine>
                  </>
                );
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}

/** Is money coming in, or leaving: the change of what is supplied, and borrowed, day by day, in units of the token. */
export function InOutPanel({ reserves }: { reserves: readonly PmReserveRow[] }) {
  const { token, setChosen, range, setRange, state, answer, days, readAt, name } = useChosen(reserves, "30d");
  const lent = answer?.role === "lent";
  const moved = days.filter((row): row is PmDay & { suppliedChange: number } => row.suppliedChange !== null);
  const [into, out] = [movedOver(days, "supplied"), movedOver(days, "borrowed")];
  const grown = grownDays(days, readAt);
  const running = moved.some((row) => row.at + DAY_MS > readAt);
  const most = days.length + 60;
  const supplied = daySlotsOf(days, (row) => row.suppliedChange, most);
  const borrowed = daySlotsOf(days, (row) => row.borrowedChange, most);
  const tip = (index: number) => {
    const row = days.find((entry) => entry.day === supplied[index].day);
    return (
      <>
        <TipTitle>{dayTitle(supplied[index].day, row)}</TipTitle>
        <TipLine>
          {row?.suppliedChange == null ? (
            row ? "No reading the day before" : "No reading that day"
          ) : (
            <>
              <TipFigure label="Supplied" value={signedUnits(row.suppliedChange, name)} />
              {lent && row.borrowedChange !== null && <TipFigure label="Borrowed" value={signedUnits(row.borrowedChange, name)} />}
            </>
          )}
        </TipLine>
      </>
    );
  };
  return (
    <Panel
      id="pm-in-out"
      title="Is money coming in, or leaving?"
      suffix={asOf(answer)}
      controlWraps
      control={<Controls reserves={reserves} token={token} onToken={setChosen} range={range} onRange={setRange} />}
      figures={
        moved.length > 0 &&
        into &&
        out && (
          <Figures>
            <Figure label="Supplied, in this range" value={signedUnits(into.change, name)} sub={into.from > 0 ? formatPct(into.change / into.from, { decimals: 1, signed: true, fallback: "" }) : undefined} />
            {lent && <Figure label="Borrowed, in this range" value={signedUnits(out.change, name)} sub={out.from > 0 ? formatPct(out.change / out.from, { decimals: 1, signed: true, fallback: "" }) : undefined} />}
            {grown.of > 0 && <Figure label="Days supply grew" value={`${formatCount(grown.grew)} of ${formatCount(grown.of)}`} />}
          </Figures>
        )
      }
      legend={
        <>
          <Key ink="blue">More than the day before</Key>
          <Key ink="indigo">Less than the day before</Key>
          {moved.some((row) => row.partial) && <Key ink="blue" fill="running">{LIGHTER}</Key>}
          {running && grown.of > 0 && <Key>The day still running is not counted in the days that grew</Key>}
          <Key>{`In ${name || "token"} units, so a price move is not counted. Last reading of a day against the one before`}</Key>
        </>
      }
      emptyLabel={NONE}
      skeleton="block"
      reserveHeight={HEIGHT}
      {...state}
    >
      {moved.length > 0 && (
        <ChartFill height={HEIGHT}>
          {(height) => {
            const strip = lent ? Math.floor((height - 48) / 2) : height - 20;
            return (
              <div className="min-w-0">
                <h3 className="mb-1 h-4 text-[12px] font-normal leading-4 text-text-secondary">Supplied, change by day</h3>
                <ChangeBars slots={supplied} height={strip} axis={signedAxis} label={`${name} supplied, change by day`} tip={tip} />
                {lent && (
                  <>
                    <h3 className="mb-1 mt-2 h-4 text-[12px] font-normal leading-4 text-text-secondary">Borrowed, change by day</h3>
                    <ChangeBars slots={borrowed} height={strip} axis={signedAxis} label={`${name} borrowed, change by day`} tip={tip} />
                  </>
                )}
              </div>
            );
          }}
        </ChartFill>
      )}
    </Panel>
  );
}

const ROWS_DRAWN = 10;
const pickAccounts = (answer: PmOverview) => answer.accounts;

/** Are the borrowers betting on the price of their collateral, or covered by a short on the same coin. */
export function CoverPanel({ read, token }: { read: PmRead; token: string }) {
  const state = useBlockPanel(read, pickAccounts, { expected: ["hyperliquid"] });
  const data = read.data?.accounts.data ?? null;
  const cover = useMemo(() => (data ? coverOf(data.borrowers, token) : null), [data, token]);
  const rows = cover?.rows.slice(0, ROWS_DRAWN) ?? [];
  // The answer holds the largest borrowers by debt, not every one: every figure here says which were counted.
  const counted = data?.borrowers.length ?? 0;
  const withDebt = data?.stats.withDebt ?? 0;
  const more = withDebt > counted;
  return (
    <Panel
      id="pm-cover"
      title={`Are the borrowers betting on ${token}, or covered?`}
      suffix={data ? `largest ${countedText(counted, withDebt)}` : "largest by debt"}
      figures={
        cover && (
          <Figures>
            <Figure label={`${token} they posted`} value={usdText(cover.heldUsd)} sub={`${formatCount(cover.rows.length)} of the ${formatCount(counted)} largest by debt`} />
            <Figure label="Covered by a short" value={pctText(cover.coveredUsd / cover.heldUsd)} sub={`${usdText(cover.coveredUsd)} of it`} />
            <Figure label="Without any short" value={`${formatCount(cover.bare)} of ${formatCount(cover.rows.length)}`} sub={`borrowers that post ${token}`} />
          </Figures>
        )
      }
      legend={
        cover && (
          <>
            <Key ink="blue">{`${token} posted as collateral`}</Key>
            <Key ink="grey">{`Short on ${token}, on the same scale`}</Key>
            <Key>{`Covered: a short counts up to what its own account posts${cover.over > 0 ? `; ${formatCount(cover.over)} ${cover.over === 1 ? "is" : "are"} short more than that` : ""}`}</Key>
            <Key>{`Counted: those that post ${token} among the ${formatCount(counted)} largest by debt`}</Key>
            <Key>Shorts on Hyperliquid only: a hedge elsewhere is not seen</Key>
            {data?.stats.coverage != null && <Key>{`${more ? `All ${formatCount(withDebt)} borrowers found, not only these,` : "The accounts found"} hold ${pctText(data.stats.coverage)} of all that is borrowed`}</Key>}
            {/* Said in the image even when the page draws them all: the image may keep fewer. */}
            <span className={cover.rows.length > rows.length ? "inline-flex" : IMAGE_ONLY}>
              <Key>Drawn: the <DrawnRows count={rows.length} /> largest by debt</Key>
            </span>
          </>
        )
      }
      emptyLabel={more ? `None of the ${formatCount(counted)} largest borrowers by debt posts ${token}` : `No borrower found posts ${token}`}
      skeletonSize={10}
      {...state}
      status={data && !cover ? "empty" : state.status}
    >
      {cover && (
        <BarsFill rows={rows.length} height={HEIGHT}>
          {(height) => (
            <MirrorBars
              shared
              height={height}
              caption={`${token} posted as collateral by the largest borrowers, and their short on it`}
              head={{ name: "Account", left: `Short on ${token}`, right: `${token} posted` }}
              rows={rows.map((row) => ({ id: row.address, name: <span title={row.address} className="mono text-text-secondary">{truncateAddress(row.address)}</span>, left: { value: row.shortUsd, text: row.shortUsd > 0 ? usdText(row.shortUsd) : "None" }, right: { value: row.heldUsd, text: usdText(row.heldUsd) } }))}
            />
          )}
        </BarsFill>
      )}
    </Panel>
  );
}

const dayColumns = (name: string, lent: boolean): FoldColumn<PmDay>[] => [
  { id: "day", header: "Day", width: "minmax(0,1fr)", cell: (row) => `${formatUtcDay(row.at)}${row.partial ? ", in part" : ""}` },
  ...(lent
    ? ([
        { id: "utilization", header: "Utilization", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.utilization) },
        { id: "borrowRate", header: "Borrow rate", width: "auto", numeric: true, phone: true, cell: (row) => pctText(row.borrowRate) },
        { id: "supplyRate", header: "Supply rate", width: "auto", numeric: true, cell: (row) => pctText(row.supplyRate) },
      ] satisfies FoldColumn<PmDay>[])
    : []),
  { id: "supplied", header: "Supplied", width: "auto", numeric: true, phone: !lent, cell: (row) => amountText(row.supplied, name) },
  { id: "suppliedChange", header: "Change", width: "auto", numeric: true, phone: !lent, cell: (row) => (row.suppliedChange === null ? "\u2013" : signedUnits(row.suppliedChange, name)) },
  ...(lent
    ? ([
        { id: "borrowed", header: "Borrowed", width: "auto", numeric: true, cell: (row) => amountText(row.borrowed, name) },
        { id: "interest", header: "Interest, estimate", width: "auto", numeric: true, cell: (row) => (row.interestUsd === null ? "\u2013" : usdText(row.interestUsd)) },
      ] satisfies FoldColumn<PmDay>[])
    : []),
];

/** The history of a reserve as figures, one row a day, the newest first: what the lines of the page draw. */
export function DaysTablePanel({ reserves }: { reserves: readonly PmReserveRow[] }) {
  const { token, setChosen, range, setRange, state, answer, days, name } = useChosen(reserves, "all");
  const rows = useMemo(() => [...days].reverse(), [days]);
  return (
    <Panel
      id="pm-days"
      title="Day by day"
      suffix={asOf(answer)}
      controlWraps
      control={<Controls reserves={reserves} token={token} onToken={setChosen} range={range} onRange={setRange} />}
      legend={<Legend items={[{ label: "Rates and utilization: mean of the readings of the day, per year" }, { label: "Amounts: last reading of the day, in units" }, { label: "Interest: an estimate of what is owed" }]} />}
      emptyLabel={NONE}
      skeletonSize={10}
      {...state}
    >
      {rows.length > 0 && <FoldTable caption={`${name} by day`} columns={dayColumns(name, answer?.role === "lent")} rows={rows} rowId={(row) => row.day} pageSize={10} />}
    </Panel>
  );
}
