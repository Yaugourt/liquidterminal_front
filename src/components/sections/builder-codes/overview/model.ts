import type { Block, BuilderCodesOverview } from "@/services/builder-codes";

const blocks = (data: BuilderCodesOverview): Block<unknown>[] => [data.activity, data.windows, data.topBuilders, data.concentration, data.feeSplit];

/** The newest read time of the answer: the time the page header shows as "updated". */
export function newestReadAt(data: BuilderCodesOverview): number | null {
  const times = blocks(data).map((block) => block.readAt).filter((at): at is number => at !== null);
  return times.length === 0 ? null : Math.max(...times);
}

/** The oldest read time of the answer: the Report is dated by it. */
export function oldestReadAt(data: BuilderCodesOverview): number | null {
  const times = blocks(data).map((block) => block.readAt).filter((at): at is number => at !== null);
  return times.length === 0 ? null : Math.min(...times);
}

/** The three rankings of the Top builders panel, in the order of its switch. */
export type TopMeasure = "builderFees" | "volume" | "users";
export const TOP_MEASURES: ReadonlyArray<{ value: TopMeasure; label: string; words: string }> = [
  { value: "builderFees", label: "Builder fees", words: "builder fees" },
  { value: "volume", label: "Volume", words: "volume" },
  { value: "users", label: "Users", words: "users" },
];
