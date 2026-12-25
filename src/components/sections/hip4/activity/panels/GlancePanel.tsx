"use client";

import { Legend } from "@/components/socle/Legend";
import { Panel } from "@/components/socle/Panel";
import { Ribbon, RibbonCell } from "@/components/socle/Ribbon";
import { formatUtcDay } from "@/lib/formatters/dateFormatting";
import type { Hip4Activity, Hip4ActivityGlance, Hip4DayValue } from "@/services/hip4";
import { useIsPhone } from "../../../perpetuals/shared/checkup/PhoneFold";
import { useBlockPanel } from "../../../perpetuals/shared/useBlockPanel";
import { hip4Door } from "../../shared/doors";
import { MEASURES } from "../labels";
import { measureOf, type Measure } from "../model";
import type { Hip4ActivityRead } from "../read";

const pick = (answer: Hip4Activity) => answer.glance;
const EXPECTED = ["hypedexer"] as const;

/** The peak of each measure that has one (users have a highest and a lowest day instead). */
const peakOf = (g: Hip4ActivityGlance, measure: Exclude<Measure, "users">): Hip4DayValue => (measure === "fills" ? g.peak.fills : measure === "buy" ? g.peak.buyNotionalUsdc : g.peak.feesUsdc);

/**
 * The last complete UTC day in four figures, each with the last 30 complete days around it. The two definitions the whole
 * page counts by (a fill, a contract) are written here, once.
 */
export function GlancePanel({ read }: { read: Hip4ActivityRead }) {
  const phone = useIsPhone();
  const state = useBlockPanel(read, pick, { expected: EXPECTED });
  const g = read.data?.glance.data ?? null;
  // A phone's cell is too narrow for long labels beside a figure and a day.
  const word = (long: string, short: string) => (phone ? short : long);

  return (
    <Panel
      id="hip4-activity-glance"
      title="Activity at a glance"
      // A phone's head has no room for the words beside the title: the day says it, the ribbon's own window is under each figure.
      suffix={g ? (phone ? formatUtcDay(g.day.at) : `${formatUtcDay(g.day.at)}, the last full UTC day`) : "the last full UTC day"}
      flush
      skeleton="kpis"
      skeletonSize={4}
      capture={{
        filename: "hip4-activity-at-a-glance",
        claim: g ? `${MEASURES[0].text(g.day.fills)} fills and ${MEASURES[1].text(g.day.buyNotionalUsdc)} of buy notional on HIP-4 on ${formatUtcDay(g.day.at)}.` : undefined,
      }}
      legend={
        <Legend
          items={[
            { label: "A fill is one user's side of a trade: two per trade" },
            { label: "A contract is a share of an outcome, not a dollar" },
            { label: "Notional and fees in USDC" },
          ]}
        />
      }
      door={hip4Door("Overview")}
      {...state}
    >
      {/* The rules between the cells stop short of the notes under them. */}
      {g && (
        <div className="pb-3">
          <Ribbon count={4}>
            {MEASURES.map(({ value: measure, head, text }) => (
              <RibbonCell
                key={measure}
                label={head}
                value={text(measureOf(g.day, measure))}
                lines={
                  measure === "users"
                    ? [
                        { label: word("Highest day", "High"), value: text(g.users.highest.value), share: formatUtcDay(g.users.highest.at) },
                        { label: word("Lowest day", "Low"), value: text(g.users.lowest.value), share: formatUtcDay(g.users.lowest.at) },
                      ]
                    : [
                        { label: word(`Last ${g.window.days} days`, `${g.window.days} days`), value: text(measureOf({ ...g.sums, users: 0 }, measure)) },
                        { label: word("Peak day", "Peak"), value: text(peakOf(g, measure).value), share: formatUtcDay(peakOf(g, measure).at) },
                      ]
                }
              />
            ))}
          </Ribbon>
        </div>
      )}
    </Panel>
  );
}
