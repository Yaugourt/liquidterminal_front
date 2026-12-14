import { formatCount, formatUsdFigure } from "@/lib/formatters/numberFormatting";
import type { Hip3Dexs } from "@/services/hip3";
import type { ChapterText } from "../../../perpetuals/shared/report-parts";
import { dateText, pctText } from "../../shared/labels";
import { hypeText, joinNames } from "../labels";
import { activeDexes, deployerRows, growthFigures, sharedGroups, sharedRows, stakeFigures, statusByDex } from "../model";

/** The chapters of the Report, in the order of the screen: which DEXs, how full, how set, who stands behind them. */
export type DexsChapterId = "registry" | "cap" | "growth" | "stake" | "addresses";

export type DexsChapter = ChapterText<DexsChapterId>;

export interface DexsReportModel {
  title: string;
  deck: string;
  chapters: DexsChapter[];
  method: string[];
}

/** The oldest read time among the blocks that have figures: a sheet is as old as its oldest figure. */
export function reportReadAt(data: Hip3Dexs): number | null {
  const times = [data.ribbon, data.registry, data.growth, data.addresses, data.stake].flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.min(...times);
}

/** The newest read time among the blocks that were read: what the top bar shows, so it is never older than a panel. */
export function newestReadAt(data: Hip3Dexs): number | null {
  const times = [data.ribbon, data.registry, data.growth, data.addresses, data.stake].flatMap((block) => (block.data !== null && block.readAt !== null ? [block.readAt] : []));
  return times.length === 0 ? null : Math.max(...times);
}

/** The active DEXs that have a cap and its use, the fullest first. */
export function capRanking(data: Hip3Dexs) {
  const rows = activeDexes(data.registry.data?.rows ?? []);
  return rows.filter((row) => row.cap !== null && row.cap.usedPct !== null).sort((a, b) => (b.cap?.usedPct ?? 0) - (a.cap?.usedPct ?? 0));
}

/**
 * The Report of the DEXs tab as text: one chapter per block that was read, each with its finding (also its title and a
 * line of the contents) and a sentence of prose, then the method. A block that was not read leaves its chapter
 * unwritten. Tables and figures are drawn by the component from the same data.
 */
export function buildDexsReport(data: Hip3Dexs): DexsReportModel {
  const chapters: DexsChapter[] = [];
  const rows = data.registry.data?.rows ?? [];
  const active = activeDexes(rows);
  const halted = rows.length - active.length;
  const listed = rows.reduce((sum, row) => sum + row.markets.listed, 0);
  const haltedMarkets = rows.filter((row) => row.status === "halted").reduce((sum, row) => sum + row.markets.listed, 0);
  const caps = capRanking(data);
  const top = caps[0] ?? null;

  if (rows.length > 0) {
    const oldest = rows.filter((row) => row.firstRegisteredAt !== null).sort((a, b) => (a.firstRegisteredAt ?? 0) - (b.firstRegisteredAt ?? 0))[0];
    chapters.push({
      id: "registry",
      subject: "The registry",
      title: halted > 0 ? `${formatCount(active.length)} of the ${formatCount(rows.length)} HIP-3 DEXs trade; the other ${formatCount(halted)} are halted and hold ${formatCount(haltedMarkets)} of the ${formatCount(listed)} markets ever listed.` : `All ${formatCount(rows.length)} HIP-3 DEXs trade, with ${formatCount(listed)} markets listed.`,
      text: `${halted > 0 ? `The ${formatCount(halted)} halted DEXs keep their settings, their stake and their address. ` : ""}${oldest?.firstRegisteredAt != null ? `The oldest, ${oldest.dex}, registered its first market on ${dateText(oldest.firstRegisteredAt)}.` : "The date of the first market of each DEX is not on record."}`,
    });
  }
  if (top && top.cap && top.cap.usedPct !== null && top.oiUsd !== null) {
    const second = caps[1];
    chapters.push({
      id: "cap",
      subject: "Open interest cap",
      title: `${top.dex} has used ${pctText(top.cap.usedPct / 100)} of its open interest cap, ${formatUsdFigure(top.oiUsd)} of ${formatUsdFigure(top.cap.totalUsd)}${second?.cap?.usedPct != null ? `; ${second.dex} has used ${pctText(second.cap.usedPct / 100)}` : ""}.`,
      text: `The cap is set by the builder for the whole DEX; each market has a cap of its own.${top.fullestMarket ? ` The fullest market of ${top.dex} is ${top.fullestMarket.market.slice(top.fullestMarket.market.indexOf(":") + 1)}, at ${pctText(top.fullestMarket.usedPct / 100)} of its own cap.` : ""}`,
    });
  }
  const growth = data.growth.data ? growthFigures(data.growth.data) : null;
  if (growth && growth.liveMarkets > 0) {
    chapters.push({
      id: "growth",
      subject: "Growth mode and fee scale",
      title: `${formatCount(growth.growthMarkets)} of the ${formatCount(growth.liveMarkets)} live markets are in growth mode${growth.volumeShare !== null ? ` and carry ${pctText(growth.volumeShare)} of the volume` : ""}${growth.atOne !== null ? `; the fee scale is 1.0 on ${formatCount(growth.atOne)} of them` : ""}.`,
      text: "Growth mode cuts the fees of a market by at least 90% while the builder develops it. The tab shows no builder revenue.",
    });
  }
  const deployers = data.stake.data ? deployerRows(data.stake.data, statusByDex(rows)) : [];
  const stake = data.stake.data ? stakeFigures(data.stake.data, deployers) : null;
  if (stake && stake.read > 0) {
    const below = deployers.filter((row) => row.stake !== null && row.stake.delegatedHype < stake.required);
    const belowHype = below.reduce((sum, row) => sum + (row.stake?.delegatedHype ?? 0), 0);
    const requirement = hypeText(stake.required);
    const shared = deployers.find((row) => row.dexes.length > 1);
    chapters.push({
      id: "stake",
      subject: "Stake",
      title:
        below.length === 0
          ? `All ${formatCount(stake.read)} deployers hold ${requirement} HYPE or more.`
          : `${formatCount(stake.met)} ${stake.met === 1 ? "deployer holds" : "deployers hold"} ${requirement} HYPE or more${stake.metDexes.length > 0 ? `, behind ${joinNames(stake.metDexes)}` : ""}; the ${formatCount(below.length)} ${stake.met === 0 ? "deployers" : "others"} hold ${hypeText(belowHype)} HYPE together.`,
      text: `A builder delegates ${requirement} HYPE to open a DEX.${shared ? ` ${joinNames(shared.dexes)} share one deployer, so one stake stands behind ${shared.dexes.length === 2 ? "both" : "all"}.` : ""}`,
    });
  }
  const shared = data.addresses.data ? sharedRows(data.addresses.data) : [];
  const groups = sharedGroups(shared);
  if (data.addresses.data && groups[0]) {
    const withDeployer = shared.filter((row) => row.dexes.join() === groups[0].dexes.join() && row.roles.includes("deployer")).length > 0;
    chapters.push({
      id: "addresses",
      subject: "Shared addresses",
      title: `${formatCount(shared.length)} ${shared.length === 1 ? "address serves" : "addresses serve"} more than one DEX; ${joinNames(groups[0].dexes)} share ${formatCount(groups[0].count)} of them${withDeployer ? ", including the deployer" : ""}.`,
      text: "An address that appears under more than one DEX points to one operator.",
    });
  }

  const lead = active[0] ?? null;
  const title =
    rows.length > 0 && top?.cap?.usedPct != null
      ? `${formatCount(active.length)} of ${formatCount(rows.length)} HIP-3 DEXs trade, and ${top.dex} has used ${pctText(top.cap.usedPct / 100)} of its open interest cap`
      : rows.length > 0 && lead?.volumeShare != null
        ? `${formatCount(active.length)} of ${formatCount(rows.length)} HIP-3 DEXs trade, and ${lead.dex} carries ${pctText(lead.volumeShare)} of the volume`
        : "HIP-3 DEXs";
  return {
    title,
    deck: "Who runs each DEX and with what settings: which are active, how full each cap is, where growth mode applies, how much HYPE stands behind each deployer, and which addresses serve more than one DEX.",
    chapters,
    method: [
      "Volume is the sum of the 24 hour volume of the live markets of a DEX; open interest is the size of each market times its mark price. A DEX is active when it has a tradable market and halted when it has none. Collateral, fee scale, growth mode, caps and addresses are read from Hyperliquid itself.",
      "Cap used is the open interest of the DEX over its total cap. Growth mode is counted among the live markets and the fee scale among all the listed markets of the DEX. Since is the date of the first market registered on the DEX, from the service's own record of registrations.",
      "Stake is the HYPE delegated by the deployer address when it was read; the undelegated balance is not counted. A dash is a figure the service could not read, a zero is a real zero. Not shown: the revenue of a builder.",
    ],
  };
}
