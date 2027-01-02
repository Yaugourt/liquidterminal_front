"use client";

import type { Stablecoin } from "@/services/stable";
import { depthWord } from "../overview/columns";
import { costText, countText, dayMs, dayYearText, depthText, gapWords, plural, priceText, REQUIREMENT, shareText, sizeText, unitsText, usdText } from "../shared/format";
import { gapBands } from "../shared/charts-model";
import { DEVIATION_COLUMNS, deviationRows } from "../shared/deviation-rows";
import { GapBandsFigure } from "../shared/panels/GapPanel";
import { TradedFigure } from "../shared/panels/TradedPanel";
import { erc20Figure, paymentsFigure, reserveFigure, spotFigure } from "../shared/figures";
import { BarRows, type HeadFigure } from "../shared/HeadFigures";
import { reasonText } from "../shared/labels";
import { ChapterTable, PAIR_COLUMNS, SERIES, StableReport, stableSources, type PairRow, type StableChapter } from "../shared/report";
import { AMOUNT_COLUMNS, paymentColumns, reserveRows, windowColumns, windowRows } from "../shared/report-tables";
import { PROOF_TEXT } from "../shared/SupplyWalk";
import { INFERRED_TEXT, nextSentence } from "../shared/yield-bits";
import { SYMBOL_INK } from "../supply/panels";
import { openInterestSplit } from "./charts-model";
import { dexColumns } from "./panels";
import { Address, Val } from "../shared/bits";
import type { FoldColumn } from "../shared/FoldTable";
import type { TopHolders } from "@/services/stable";

type HolderRow = TopHolders["rows"][number];

export function StablecoinReport({ data, onRetry }: { data: Stablecoin; onRetry: () => void }) {
  const sources = stableSources();
  const chapters: StableChapter[] = [];
  const { identity, reserve, realSupply, market, deviation, spotBalances, holders, topHolders, role, reserveYield } = data;
  const { symbol } = identity;
  let n = 0;
  const pairs = (caption: string, note: string, rows: PairRow[]) => <ChapterTable n={++n} caption={caption} note={note} columns={PAIR_COLUMNS} rows={rows} rowId={(row) => row.label} />;

  if (reserve?.data) {
    const d = reserve.data;
    chapters.push({
      id: "reserve",
      subject: "Reserve",
      title: `${symbol} is counted by its reserve on HyperEVM: ${usdText(d.usd)}, ${shareText(d.treasury.shareOfReserve)} of it at the treasury.`,
      text: "It has no readable supply on HyperCore, and the check by the system address does not exist for it.",
      figure: <ChapterTable n={++n} caption="The reserve and the ERC-20 supply" note={sources.cite("reserve", `balances and supply of ${symbol} on HyperEVM`, reserve)} columns={AMOUNT_COLUMNS} rows={reserveRows(d)} rowId={(row) => row.id} />,
    });
  }
  if (realSupply?.data) {
    const d = realSupply.data;
    chapters.push({
      id: "supply",
      subject: "Real supply",
      title: `${usdText(d.units)} of ${symbol} really exists on HyperCore.`,
      text: `The maximum supply less what never circulated. The balance of the system address on HyperEVM ${d.proof.result === "matches" ? "matches it" : d.proof.result === "matchesWithin" ? `matches it within ${plural(d.proof.withinUnits, "unit")}` : "differs from it by more than the tolerance"}. A further ${unitsText(d.erc20.freeUnits)} is free on HyperEVM and is not counted.`,
      figure: pairs("From the maximum to the real supply", sources.cite("supply", "token details and ERC-20 balances", realSupply), [
        { label: "Declared maximum", value: <Val text={unitsText(d.declaredMaximum)} reason={reasonText(d.declaredMaximumReason)} /> },
        { label: "Accounts taken off", value: countText(d.takenOff.length) },
        { label: "Real supply on HyperCore", value: unitsText(d.units) },
        { label: "System address on HyperEVM", value: `${unitsText(d.proof.onHyperEvmUnits)}, ${PROOF_TEXT(d.proof)}` },
        { label: "ERC-20 total supply", value: unitsText(d.erc20.supplyUnits) },
        { label: "Free on HyperEVM", value: `${unitsText(d.erc20.freeUnits)}, ${shareText(d.erc20.freeShareOfErc20)} of the ERC-20` },
      ]),
    });
  }
  if (market?.data) {
    const d = market.data;
    const both = (band: typeof d.within20bp) => `${depthText(band.bid)} / ${depthText(band.ask)}`;
    const words = (band: typeof d.within20bp) => (band.bid.requirement === band.ask.requirement ? REQUIREMENT[band.bid.requirement] : `${REQUIREMENT[band.bid.requirement]} / ${REQUIREMENT[band.ask.requirement]}`);
    chapters.push({
      id: "market",
      subject: "Price and depth",
      title: d.mid === null ? `${symbol} has no mid against USDC at this reading.` : `${symbol} trades at ${priceText(d.mid)} USDC${d.gapBp === null ? "" : `, ${gapWords(d.gapBp)}`}.`,
      text: `One book at one time. Within 0.2% of one dollar it is ${depthWord(d.within20bp)}. ≥ is a floor: the 20 levels read stop before the edge.`,
      figure: pairs("The book against USDC", sources.cite("market", `order book of ${symbol}`, market), [
        { label: "Spread", value: <Val text={d.spreadBp === null ? "" : `${costText(d.spreadBp)} bp`} reason={reasonText("STABLE_BOOK_ONE_SIDED")} /> },
        { label: "Within 0.2%, bids / asks", value: both(d.within20bp) },
        { label: `$100K a side`, value: words(d.within20bp) },
        { label: "Within 1%, bids / asks", value: both(d.within100bp) },
        { label: `$1M a side`, value: words(d.within100bp) },
        { label: "Traded, 24 hours", value: <Val text={usdText(d.volume24hUsd)} reason="Not read" /> },
        ...(["sell", "buy"] as const).flatMap((side) =>
          d[side].map((order) => ({ label: `${side === "sell" ? "Selling" : "Buying"} ${sizeText(order.orderUsd)}, bp of the mid`, value: <Val text={costText(order.bp)} reason={reasonText(order.reason)} /> }))
        ),
      ]),
    });
  }
  if (deviation?.data) {
    const d = deviation.data;
    const two = d.windows["14d"];
    chapters.push({
      id: "deviation",
      subject: "Deviation from one dollar",
      title: two?.largestCounted ? `Over 14 days its furthest hourly close that counts was ${gapWords(two.largestCounted.gapBp)}.` : "No hourly close counts over 14 days.",
      text: two ? `${countText(two.beyond20bp)} of ${plural(two.counted, "close")} counted ${two.beyond20bp === 1 ? "was" : "were"} beyond 0.2%. ${countText(two.notCounted)} of ${countText(two.slots)} hours do not count: under ${d.countedFrom.trades} trades or ${sizeText(d.countedFrom.usd)}.` : "The hourly candles are not read.",
      figure: <ChapterTable n={++n} caption="The closes, by window" note={`Hourly closes up to 90 days, daily closes over every day. ${sources.cite("deviation", `candles of ${symbol}`, deviation)}`} columns={DEVIATION_COLUMNS} rows={deviationRows(d, false)} rowId={(row) => row.id} />,
    });
  }
  if (role.data) {
    const d = role.data;
    const split = openInterestSplit(d);
    const largest = split ? ` ${split.rows[0].name ?? split.rows[0].dex} holds ${shareText(split.rows[0].openInterestUsd / split.totalUsd)} of the ${usdText(split.totalUsd)} of open interest on them.` : "";
    chapters.push({
      id: "role",
      subject: "Role on Hyperliquid",
      title: `${symbol} prices ${plural(d.pairs, "spot pair")}, ${shareText(d.shareOfSpotVolume) || "an unknown share"} of the spot volume of 24 hours${d.hip3 ? `, and backs ${plural(d.hip3.liveMarkets, "live HIP-3 market")}` : ""}.`,
      text: `${countText(d.activePairs)} of these pairs traded in 24 hours. Whether it is an aligned stablecoin is not said: no source lists them.${largest}`,
      figure:
        d.dexs && d.dexs.length > 0 ? (
          <ChapterTable n={++n} caption="The HIP-3 DEXs that use it as collateral" note={sources.cite("role", "spot pairs and HIP-3 DEXs", role)} columns={dexColumns} rows={d.dexs} rowId={(row) => row.dex} />
        ) : (
          pairs("What it is used for", sources.cite("role", "spot pairs and HIP-3 DEXs", role), [
            { label: "Spot pairs priced in it", value: countText(d.pairs) },
            { label: "Traded in 24 hours", value: countText(d.activePairs) },
          ])
        ),
    });
  }
  if (spotBalances.data) {
    const d90 = spotBalances.data.windows.d90;
    chapters.push({
      id: "balances",
      subject: "Spot balances",
      title: d90 ? `${usdText(d90.to.value)} of ${symbol} sits in spot balances, against ${usdText(d90.peak.value)} on ${dayYearText(dayMs(d90.peak.day))}, the highest day of the last 90.` : `${symbol} in spot balances, day by day.`,
      text: "One value a UTC day from a stored series. It is not a share of the amount counted.",
      figure: <ChapterTable n={++n} caption="Spot balances by window" note={sources.cite("balances", "spot balances by day", spotBalances, SERIES)} columns={windowColumns("usd")} rows={windowRows(symbol, spotBalances.data)} rowId={(row) => row.id} />,
    });
  }
  if (holders.data) {
    const now = holders.data.windows.y1 ?? holders.data.windows.all;
    chapters.push({
      id: "holders",
      subject: "Holders",
      title: now ? `${countText(now.to.value)} addresses hold ${symbol} in spot.` : `How many addresses hold ${symbol}.`,
      text: data.topHoldersReason ? `${reasonText(data.topHoldersReason)}: only their number is known.` : "The number of addresses with a spot balance, one value a UTC day.",
      figure: <ChapterTable n={++n} caption="Number of holders by window" note={sources.cite("holders", "number of holders by day", holders, SERIES)} columns={windowColumns("count")} rows={windowRows(symbol, holders.data)} rowId={(row) => row.id} />,
    });
  }
  if (topHolders?.data) {
    const d = topHolders.data;
    const columns: readonly FoldColumn<HolderRow>[] = [
      { id: "address", header: "Address", width: "minmax(0,1fr)", cell: (row) => <Address address={row.address} /> },
      { id: "units", header: symbol, width: "auto", numeric: true, phone: true, cell: (row) => unitsText(row.units) },
      { id: "share", header: `Of these ${d.rows.length} rows`, width: "auto", numeric: true, cell: (row) => <Val text={shareText(row.shareOfRowsShown)} reason="The rows shown hold nothing" /> },
    ];
    chapters.push({
      id: "top",
      subject: "Top holders",
      title: `The first ${d.rows.length} rows hold ${shareText(d.rowsShareOfSpotBalances) || "an unknown share"} of the ${symbol} in spot balances.`,
      text: "Each share is of the rows shown, not of the supply. Accounts that hold a placeholder are set aside.",
      figure: <ChapterTable n={++n} caption="The first rows of the list" note={sources.cite("top", `list of the holders of ${symbol}`, topHolders, SERIES)} columns={columns} rows={d.rows} rowId={(row) => row.address} />,
    });
  }
  if (reserveYield?.data) {
    const d = reserveYield.data;
    chapters.push({
      id: "yield",
      subject: "Reserve yield",
      title: `Its reserve has paid ${usdText(d.paidInAllUsd)} in ${plural(d.payments.length, "payment")}; the next is ${nextSentence(d.next, reserveYield.readTo)}.`,
      text: `${INFERRED_TEXT(d.next)}.`,
      figure: <ChapterTable n={++n} caption="The payments, in USDC" note={sources.cite("yield", "ledger of the interest account", reserveYield)} columns={paymentColumns(true)} rows={d.payments.slice(-12)} rowId={(row) => String(row.paidAt)} />,
    });
  }
  const figures: HeadFigure[] = [];
  if (reserve?.data) figures.push(reserveFigure(reserve.data, sources.cite("reserve", `balances and supply of ${symbol} on HyperEVM`, reserve)));
  if (realSupply?.data) figures.push(erc20Figure([realSupply.data], SYMBOL_INK, sources.cite("supply", "token details and ERC-20 balances", realSupply)));
  if (market?.data) {
    const { bid, ask, requiredUsd } = market.data.within20bp;
    const side = (label: string, band: typeof bid) => ({ id: label, label, parts: [{ value: band.usd, ink: SYMBOL_INK[symbol] }], value: depthText(band), more: REQUIREMENT[band.requirement] });
    figures.push({
      id: "book",
      caption: "Depth within 0.2% of one dollar, on each side of the book",
      note: `≥ is a floor. The documentation asks ${sizeText(requiredUsd)} on each side. ${sources.cite("market", `order book of ${symbol}`, market)}`,
      drawing: <BarRows rows={[side("Bids", bid), side("Asks", ask)]} />,
    });
  }
  if (reserveYield?.data && reserveYield.data.payments.length > 0) figures.push(paymentsFigure(reserveYield.data.payments, usdText, sources.cite("yield", "ledger of the interest account", reserveYield)));
  if (spotBalances.data) figures.push(...spotFigure(symbol, spotBalances.data, SYMBOL_INK[symbol], sources.cite("balances", "spot balances by day", spotBalances, SERIES)));
  // The drawings of the closes stand beside their table, numbered after the ones of the head.
  const closes = chapters.find((chapter) => chapter.id === "deviation");
  if (closes && deviation?.data) {
    const source = sources.cite("deviation", `candles of ${symbol}`, deviation);
    const bands = gapBands(deviation.data) !== null;
    closes.figure = (
      <div className="grid min-w-0 grid-cols-1 gap-7">
        {closes.figure}
        <GapBandsFigure deviation={deviation.data} label={`Figure ${figures.length + 1}`} source={source} />
        <TradedFigure deviation={deviation.data} label={`Figure ${figures.length + (bands ? 2 : 1)}`} source={source} />
      </div>
    );
  }
  return (
    <StableReport
      page={data.page}
      tab={symbol}
      chapters={chapters}
      sources={sources}
      deck={identity.basis === "reserve" ? "What backs USDC on Hyperliquid, what it is used for, who holds it and what its reserve pays." : `How much ${symbol} really exists on Hyperliquid, how close it trades to one dollar, what it is used for and who holds it.`}
      method={["A figure that is not read is an en dash with its reason, never a zero. Spot balances, supply and reserve are separate readings: none is derived from another."]}
      figures={figures}
      onRetry={onRetry}
    />
  );
}
