"use client";

import { useState, type ReactNode } from "react";
import type { DoorTarget } from "@/components/socle/DoorLink";
import { Panel } from "@/components/socle/Panel";
import { PanelSegment } from "@/components/socle/PanelSegment";
import { ChartFill } from "@/components/socle/PanelView";
import { TipFigure, TipLine, TipTitle } from "@/components/socle/RowTip";
import type { DailyHistory } from "@/services/stable";
import { Fig, Figs, ReadNotes } from "../bits";
import { dayChanges } from "../charts-model";
import { changeFacts, type ReadChange } from "../day-change-model";
import { countText, dayYearText, plural, signedUsdText, usdText } from "../format";
import { Key, type InkId } from "../ink";
import type { PanelOf } from "../panel";
import { DayChangeBars } from "./DayChangeBars";

/** One series of the panel: what the switch calls it and what its balances are. */
export interface ChangeChoice {
  id: string;
  label: string;
  /** "USDC in spot balances". */
  measure: string;
  history: DailyHistory | null;
  ink?: InkId;
}

const RANGES = [
  { value: "30", label: "30d" },
  { value: "90", label: "90d" },
  { value: "365", label: "1y" },
] as const;

interface DayChangePanelProps {
  block: PanelOf<unknown>["block"];
  state: PanelOf<unknown>["state"];
  id: string;
  title: string;
  choices: readonly ChangeChoice[];
  door?: DoorTarget;
  height?: number;
  legend?: ReactNode;
}

const figure = (label: string, one: ReadChange | null, none: string, lead = false) => <Fig lead={lead} label={label} value={one ? signedUsdText(one.change) : "none"} sub={one ? dayYearText(one.at) : none} />;

/** How much more or less each day held than the day before, from the daily series of the spot balances the API keeps. */
export function DayChangePanel({ block, state, id, title, choices, door, height = 220, legend }: DayChangePanelProps) {
  const [picked, setPicked] = useState(choices[0]?.id ?? "");
  const [days, setDays] = useState<(typeof RANGES)[number]["value"]>("90");
  const choice = choices.find((one) => one.id === picked) ?? choices[0];
  const history = choice?.history ?? null;
  const changes = history ? dayChanges(history, Number(days)) : [];
  const facts = changeFacts(changes);
  const running = changes.some((one) => one.running && one.change !== null);
  const label = `${choice?.measure ?? "Spot balances"}, change from one day to the next, last ${plural(changes.length, "day")}`;
  return (
    <Panel
      id={id}
      title={title}
      suffix="by UTC day"
      {...state}
      status={block?.data && facts.read === 0 ? "empty" : state.status}
      emptyLabel="No two days in a row were read"
      control={
        <>
          {choices.length > 1 && <PanelSegment label="Stablecoin" options={choices.map((one) => ({ value: one.id, label: one.label }))} value={choice.id} onChange={setPicked} />}
          <PanelSegment label="Window" options={RANGES} value={days} onChange={setDays} />
        </>
      }
      controlWraps
      reserveHeight={height}
      figures={
        facts.read > 0 && (
          <Figs>
            {figure("Last full day", facts.last, "not read", true)}
            {figure("Largest rise", facts.rise, "no day rose")}
            {figure("Largest fall", facts.fall, "no day fell")}
            <Fig label="Days up" value={`${countText(facts.up)} of ${countText(facts.read)}`} sub={`${countText(facts.down)} down`} />
          </Figs>
        )
      }
      legend={
        facts.read > 0 && (
          <>
            <Key ink={choice.ink ?? "white"}>{`${choice.measure}: one day's reading less the day before's`}</Key>
            {running && <Key ink={choice.ink ?? "white"} fill="running">The day in progress</Key>}
            {facts.missing > 0 && <Key ink="dim" fill="gap">{`${plural(facts.missing, "day")} without a change: a reading is missing`}</Key>}
            {legend}
            <ReadNotes block={block} />
          </>
        )
      }
      door={door}
    >
      {facts.read > 0 && (
        <div className="flex min-h-0 flex-1 flex-col">
          <ChartFill height={height}>
            {(tall) => (
              <DayChangeBars
                key={`${choice.id}${days}`}
                changes={changes}
                ink={choice.ink}
                height={tall}
                label={label}
                tip={(one) => (
                  <>
                    <TipTitle>{`${dayYearText(one.at)}${one.running ? ", in progress" : ""}`}</TipTitle>
                    <TipLine>{one.change === null ? "No change: a reading is missing" : <TipFigure label={one.change < 0 ? "Less than the day before" : "More than the day before"} value={usdText(Math.abs(one.change))} />}</TipLine>
                  </>
                )}
              />
            )}
          </ChartFill>
        </div>
      )}
    </Panel>
  );
}
