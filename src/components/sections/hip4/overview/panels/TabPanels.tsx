"use client";

import { HIP4_MARKETS_DEFAULT_QUERY, useHip4ActivityHistory, useHip4Markets } from "@/services/hip4";
import { useReadState } from "../../../perpetuals/shared/read";
import { HistoryPanel } from "../../activity/panels/HistoryPanel";
import { CollateralPanel } from "../../markets/panels/CollateralPanel";
import { SchedulePanel } from "../../markets/panels/SchedulePanel";
import { useMarketsTabRead } from "../../markets/read";
import { hip4Door } from "../../shared/doors";

/**
 * The charts of the other tabs the Overview shows. Each makes the read of its own tab, at its tab's interval, and only
 * while it is mounted: the board mounts it when its view shows it, and a phone when its fold is first opened. The two
 * charts of the Markets read ask the same address, so one request answers both.
 */

export function ActivityDaysPanel() {
  const read = useReadState(useHip4ActivityHistory());
  return <HistoryPanel read={read} door={hip4Door("Activity")} />;
}

export function ClosingSchedulePanel() {
  const read = useMarketsTabRead(useHip4Markets(HIP4_MARKETS_DEFAULT_QUERY));
  return <SchedulePanel read={read} door={hip4Door("Markets")} />;
}

export function ClosingCollateralPanel() {
  const read = useMarketsTabRead(useHip4Markets(HIP4_MARKETS_DEFAULT_QUERY));
  return <CollateralPanel read={read} door={hip4Door("Markets")} />;
}
