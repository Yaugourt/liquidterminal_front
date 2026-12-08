"use client";

import type { ReactNode } from "react";
import { marketText } from "../../shared/labels";
import { MarketHistoryProvider } from "../../shared/history/MarketHistory";
import { HistoryPanel } from "./HistoryPanel";

const buttonLabel = (market: string) => `Funding history of ${marketText(market)}`;
const description = (market: string) => `The hourly funding rate of ${marketText(market)} over 7 to 90 days, annualized.`;
const panel = (market: string) => <HistoryPanel key={market} market={market} />;

/** The window of the Funding tab that shows a market's hourly funding history, opened from any market row. */
export function FundingHistoryProvider({ children }: { children: ReactNode }) {
  return (
    <MarketHistoryProvider buttonLabel={buttonLabel} description={description} panel={panel}>
      {children}
    </MarketHistoryProvider>
  );
}
