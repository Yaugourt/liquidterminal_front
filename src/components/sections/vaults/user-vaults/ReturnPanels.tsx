"use client";

import { useMemo, type ReactNode } from "react";
import { Panel } from "@/components/socle/Panel";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { UserVaultTable } from "@/services/vaults";
import { returnAxis } from "../overview/results";
import { SideFig, SpreadKeys } from "../overview/SpreadPanels";
import { Fig, Figs, LeaderText, ReadNotes } from "../shared/bits";
import { DotField, type FieldAxis } from "../shared/DotField";
import { countText, daysText, plural, returnText, shareText, signedUsdText, usdText } from "../shared/format";
import { Key } from "../shared/ink";
import type { PanelOf } from "../shared/panel";
import { sidesOf, spreadOf } from "../shared/spread";
import { readVaults, type ReadVault } from "./read-vaults";

const HEIGHT = 320;

const SHARE_AXIS: FieldAxis = { from: 0, to: 1, ticks: [0, 0.25, 0.5, 0.75, 1], format: (share) => `${share * 100}%`, name: "Leader's share of the vault" };
/** One mark a year, up to the oldest vault. */
export function ageAxis(ages: readonly number[]): FieldAxis {
  const most = Math.max(1, ...ages.map((days) => days / 365.25));
  const ticks = Array.from({ length: Math.floor(most) + 1 }, (_, year) => year * 365.25);
  return { from: 0, to: most * 1.03 * 365.25, ticks, format: (days) => (days === 0 ? "0" : `${Math.round(days / 365.25)}y`), name: "Age of the vault" };
}

interface DotsPanelProps extends PanelOf<UserVaultTable> {
  id: string;
  title: string;
  measure: (row: ReadVault) => number;
  axis: (values: readonly number[]) => FieldAxis;
  /** The question's two groups, for the two medians. */
  isFirst: (row: ReadVault) => boolean;
  sides: { first: string; other: string };
  /** Said beside the return: "leader holds 34.0%". */
  detail: { label: string; text: (row: ReadVault) => string };
  note: ReactNode;
}

/** One dot per vault read, its return of 30 days against another figure of the vault. */
function DotsPanel({ block, state, id, title, measure, axis, isFirst, sides, detail, note }: DotsPanelProps) {
  const d = block?.data ?? null;
  const readAt = block?.readAt ?? 0;
  const { spread, byId } = useMemo(() => {
    const found = d ? spreadOf(readVaults(d, readAt)) : null;
    return { spread: found, byId: new Map((found?.rows ?? []).map((row) => [row.address, row])) };
  }, [d, readAt]);
  const drawing = useMemo(
    () =>
      spread && {
        dots: spread.rows.map((row) => ({ id: row.address, x: measure(row), y: row.return, ink: row.return < 0 ? ("loss" as const) : row.return > 0 ? ("blue" as const) : ("grey" as const) })),
        x: axis(spread.rows.map(measure)),
        y: returnAxis(spread.reach),
      },
    [spread, measure, axis]
  );
  const medians = spread && sidesOf(spread.rows, isFirst);
  return (
    <Panel
      id={id}
      title={title}
      suffix="30 days"
      {...state}
      status={d && !spread ? "empty" : state.status}
      emptyLabel="Too few vaults read one by one"
      skeleton="block"
      reserveHeight={HEIGHT}
      figures={
        medians &&
        spread && (
          <Figs>
            <SideFig lead label={`Median return, ${sides.first}`} side={medians.first} />
            <SideFig label={`Median return, ${sides.other}`} side={medians.other} />
            <Fig label="Ended higher" value={`${countText(spread.up)} of ${countText(spread.rows.length)}`} />
          </Figs>
        )
      }
      legend={
        spread && (
          <>
            <SpreadKeys spread={spread} />
            {note}
            <ReadNotes block={block} />
          </>
        )
      }
    >
      {spread && drawing && (
        <ChartFill height={HEIGHT}>
          {(height) => (
            <DotField
              {...drawing}
              height={height}
              label={`Return over 30 days against the ${drawing.x.name.toLowerCase()}, ${plural(spread.rows.length, "vault")}. Left and right arrows read them one by one`}
              tip={(address) => {
                const row = byId.get(address);
                return row ? (
                  <>
                    <TipTitle>
                      <LeaderText>{row.name}</LeaderText>
                    </TipTitle>
                    <TipLine>
                      <TipFigure label="Return" value={returnText(row.return)} />
                      <TipFigure label={detail.label} value={detail.text(row)} />
                    </TipLine>
                    <TipLine>
                      <TipFigure label="Gain" value={signedUsdText(row.gainUsd)} />
                      <TipFigure label="Value" value={usdText(row.valueUsd)} />
                    </TipLine>
                  </>
                ) : null;
              }}
              describe={(address) => {
                const row = byId.get(address);
                return row ? `${row.name}: return ${returnText(row.return)}, ${detail.label.toLowerCase()} ${detail.text(row)}` : "";
              }}
            />
          )}
        </ChartFill>
      )}
    </Panel>
  );
}

const shareOfLeader = (row: ReadVault) => row.leaderShare;
const ageOf = (row: ReadVault) => row.ageDays;
const shareAxis = () => SHARE_AXIS;
const SHARE_DETAIL = { label: "Leader's share", text: (row: ReadVault) => shareText(row.leaderShare) };
const AGE_DETAIL = { label: "Age", text: (row: ReadVault) => daysText(row.ageDays) };

/** Do leaders with more of their own money in the vault do better? */
export function LeaderReturnPanel(props: PanelOf<UserVaultTable>) {
  return (
    <DotsPanel
      {...props}
      id="user-vaults-leader-return"
      title="Does the leader's own money help?"
      measure={shareOfLeader}
      axis={shareAxis}
      isFirst={(row) => row.leaderShare > 0.5}
      sides={{ first: "leader holds over half", other: "half or less" }}
      detail={SHARE_DETAIL}
      note={<Key>Vaults worth $100K or more, one month: a pattern here is not a proof</Key>}
    />
  );
}

/** Do older vaults do better? Only the ones still open can be asked. */
export function AgeReturnPanel(props: PanelOf<UserVaultTable>) {
  return (
    <DotsPanel
      {...props}
      id="user-vaults-age-return"
      title="Do older vaults do better?"
      measure={ageOf}
      axis={ageAxis}
      isFirst={(row) => row.ageDays >= 365.25}
      sides={{ first: "1 year or more", other: "under 1 year" }}
      detail={AGE_DETAIL}
      note={<Key>Vaults worth $100K or more and still open: those that closed are not here</Key>}
    />
  );
}
