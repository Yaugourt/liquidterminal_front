import { GOSSIP_DAILY_REASON, type GossipDaily } from "@/services/priority-fees/gossip-daily";

/* The gossip burn day by day, pure: apart from `model.ts`, whose contract check loads no service. */

/** The chart is drawn from this many whole days recorded: under it, they are said in a line. */
export const GOSSIP_ENOUGH_DAYS = 14;

/** What is said in place of the chart. Null when there is a chart to draw, or when the read itself failed. */
export function gossipDailyLine(answer: GossipDaily | null): string | null {
  if (!answer) return null;
  const { block, collecting } = answer;
  if (block.data === null) {
    if (block.reasons.includes(GOSSIP_DAILY_REASON.OFF)) return "Not collected yet.";
    return block.reasons.includes(GOSSIP_DAILY_REASON.WAITING) ? `No whole day recorded yet. The chart is drawn from ${GOSSIP_ENOUGH_DAYS} days on.` : null;
  }
  const { days } = block.data.summary;
  if (days >= GOSSIP_ENOUGH_DAYS) return null;
  return `${days} whole ${days === 1 ? "day" : "days"} recorded. The chart is drawn from ${GOSSIP_ENOUGH_DAYS} days on.${collecting ? "" : " The record is stopped."}`;
}
