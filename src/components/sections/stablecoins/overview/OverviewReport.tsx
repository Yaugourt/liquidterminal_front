"use client";

import type { DailyHistory, StableOverview } from "@/services/stable";
import { dayChanges } from "../shared/charts-model";
import { changeFacts } from "../shared/day-change-model";
import { countText, dayMs, dayYearText, plural, shareText, signedUsdText, spanText, usdText } from "../shared/format";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { spotFigure } from "../shared/figures";
import { reasonText } from "../shared/labels";
import { ChapterTable, SERIES, StableReport, stableSources, type StableChapter } from "../shared/report";
import { AMOUNT_COLUMNS, paymentColumns, reserveRows, windowColumns, windowRows } from "../shared/report-tables";
import { INFERRED_TEXT, nextSentence } from "../shared/yield-bits";
import { bookColumns, depthWord, roleColumns, stablecoinColumns } from "./columns";
import { SYMBOL_INK } from "../supply/panels";
import { othersName } from "./panels";

/** What the panel of the day-by-day change shows of one series, in one sentence. */
function changeSentence(name: string, history: DailyHistory): string {
  const facts = changeFacts(dayChanges(history, 90));
  if (facts.read === 0) return "";
  const rise = facts.rise ? ` The largest rise was ${signedUsdText(facts.rise.change)}, on ${dayYearText(facts.rise.at)}.` : "";
  const fall = facts.fall ? ` The largest fall was ${signedUsdText(facts.fall.change)}, on ${dayYearText(facts.fall.at)}.` : "";
  return ` From one day to the next over the last 90 days, ${name} rose on ${countText(facts.up)} of the ${plural(facts.read, "full day")} read and fell on ${countText(facts.down)}.${rise}${fall}`;
}

export function OverviewReport({ data, onRetry }: { data: StableOverview; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { counted, history, reserve, table, books, credited, reserveYield, roles } = data;
  let n = 0;

  if (counted.data && table.data) {
    const d = counted.data;
    const usdc = d.parts.find((part) => part.symbol === "USDC");
    chapters.push({
      id: "counted",
      subject: "Dollars on Hyperliquid",
      title: `${usdText(d.totalUsd)} of stablecoins are counted on Hyperliquid, ${shareText(usdc?.shareOfTotal)} of it USDC.`,
      text: `${d.stablecoins.counted} of the ${d.stablecoins.listed} listed stablecoins are counted, one unit for one dollar: USDC by its reserve on HyperEVM, ${othersName(d)} by their real supply on HyperCore, ${usdText(d.others.usd)} together. The other ${d.stablecoins.notCounted} are left out: no reading establishes their amount.`,
      figure: <ChapterTable n={++n} caption="The stablecoins counted" note={`Spot balances and holders come from a stored series; they are not a share of the amount counted. ${sources.cite("table", "supplies, books and stored series", table)}`} columns={stablecoinColumns} rows={table.data.rows} rowId={(row) => row.symbol} twoLines />,
    });
  }
  if (reserve.data) {
    const d = reserve.data;
    const o = d.outsideSpot;
    chapters.push({
      id: "reserve",
      subject: "Where the USDC sits",
      title: `The USDC reserve is ${usdText(d.usd)}: ${shareText(d.treasury.shareOfReserve)} at the treasury and ${shareText(d.linkedContract.shareOfReserve)} at the linked contract.`,
      text: o ? `At the same moment ${usdText(o.spotUsd)} of USDC sat in spot balances. The rest, ${usdText(o.usd)}, is inferred: perp margin, vaults, HIP-3 collateral and transit are in it, and none is read apart.` : `What sits outside the spot balances is not given: ${reasonText(d.outsideSpotReason).toLowerCase()}.`,
      figure: <ChapterTable n={++n} caption="The USDC reserve and the ERC-20 supply on HyperEVM" note={sources.cite("reserve", "balances and supply of USDC on HyperEVM", reserve)} columns={AMOUNT_COLUMNS} rows={reserveRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (history.data) {
    const d90 = history.data.usdc.windows.d90;
    chapters.push({
      id: "history",
      subject: "In spot balances",
      title: d90 ? `USDC in spot balances stands at ${usdText(d90.to.value)}, ${shareText(Math.abs(d90.fromPeakShare))} under the highest day of the last 90 days.` : "USDC in spot balances, day by day.",
      text: `${d90 ? `That day was ${dayYearText(dayMs(d90.peak.day))}, at ${usdText(d90.peak.value)}. ` : ""}A day without a reading is left empty and counted.${changeSentence("USDC", history.data.usdc)}${changeSentence("the others together", history.data.others)}`,
      figure: <ChapterTable n={++n} caption="Spot balances over four windows" note={`One value a UTC day; the peak is the highest day. Others: USDT0 and USDE together. ${sources.cite("history", "spot balances by day", history, SERIES)}`} columns={windowColumns("usd")} rows={[...windowRows("USDC", history.data.usdc), ...windowRows("Others", history.data.others)]} rowId={(row) => row.id} />,
    });
  }
  if (books.data && books.data.rows.length > 0) {
    const deep = books.data.rows.filter((row) => depthWord(row.within20bp) === "deep").length;
    chapters.push({
      id: "books",
      subject: "Order books",
      title: `${deep} of ${plural(books.data.rows.length, "pair")} against USDC ${deep === 1 ? "holds" : "hold"} at least ${usdText(books.data.rows[0].within20bp.requiredUsd)} on each side within 0.2% of one dollar.`,
      text: "That is what the documentation asks of a quote asset. It is one reading of one book, not a verdict.",
      figure: <ChapterTable n={++n} caption="Dollars within 0.2% of one dollar" note={`≥ is a floor: the 20 levels read stop before the edge. ${sources.cite("books", "order books", books)}`} columns={bookColumns} rows={books.data.rows} rowId={(row) => row.symbol} />,
    });
  }
  if (roles.data) {
    const usdc = roles.data.rows.find((row) => row.symbol === "USDC");
    chapters.push({
      id: "roles",
      subject: "What each is used for",
      title: usdc ? `USDC prices ${plural(usdc.pairs, "spot pair")} and ${shareText(usdc.shareOfSpotVolume)} of the spot volume of 24 hours.` : "What each stablecoin is used for.",
      text: usdc?.hip3 ? `It is the collateral of ${plural(usdc.hip3.liveMarkets, "live HIP-3 market")}, which hold ${usdText(usdc.hip3.openInterestUsd)} of open interest. Aligned stablecoins are not marked: no source lists them.` : "The HIP-3 DEXs are not read. Aligned stablecoins are not marked: no source lists them.",
      figure: <ChapterTable n={++n} caption="Quote and collateral" note={sources.cite("roles", "spot pairs, HIP-3 DEXs and interest accounts", roles)} columns={roleColumns} rows={roles.data.rows} rowId={(row) => row.symbol} />,
    });
  }
  if (reserveYield.data) {
    const d = reserveYield.data;
    chapters.push({
      id: "yield",
      subject: "Reserve yield",
      title: `The USDC reserve has paid ${usdText(d.paidInAllUsd)} in ${plural(d.payments.length, "payment")}; the next is ${nextSentence(d.next, reserveYield.readTo)}.`,
      text: `${INFERRED_TEXT(d.next)}. This schedule is not published as such.`,
      figure: <ChapterTable n={++n} caption="The payments" note={sources.cite("yield", "ledger of the USDC interest account", reserveYield)} columns={paymentColumns(true)} rows={d.payments} rowId={(row) => String(row.paidAt)} />,
    });
  }
  const flow = credited.data;
  const figures: HeadFigure[] = [];
  if (counted.data) {
    const d = counted.data;
    figures.push({
      id: "counted",
      caption: `The terms of the total, ${usdText(d.totalUsd)}`,
      note: `One unit counted as one dollar. ${sources.cite("counted", "reserve and supplies counted", counted)}`,
      drawing: <BarRows max={d.totalUsd} heads={{ label: "Stablecoin", value: "Counted", more: "Share" }} rows={d.parts.map((part) => ({ id: part.symbol, label: part.symbol, parts: [{ value: part.usd, ink: SYMBOL_INK[part.symbol] }], value: usdText(part.usd), more: shareText(part.shareOfTotal) }))} />,
    });
  }
  if (history.data) figures.push(...spotFigure("USDC", history.data.usdc, "blue", sources.cite("history", "spot balances by day", history, SERIES), 240));
  return (
    <StableReport
      page={data.page}
      tab="Overview"
      chapters={chapters}
      sources={sources}
      deck="How many dollars sit on Hyperliquid, where the USDC is held, how close the others trade to one dollar, and what each is used for."
      method={[
        "USDC is counted by the balance of its reserve on HyperEVM. USDT0 and USDE are counted by their maximum supply less what never circulated, and that figure must match the balance of the system address of the token on HyperEVM. That check does not exist for USDC.",
        ...(flow ? [`Over ${spanText(flow.window.from, flow.window.to)}, ${usdText(flow.usd)} of USDC was credited to HyperCore in ${plural(flow.credits, "credit")}. That is the way in only: what was sent out and the net are on the Flows tab. ${sources.cite("credited", "ledger of the USDC system address", credited)}`] : []),
      ]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
